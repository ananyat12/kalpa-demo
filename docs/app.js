// Core Javascript logic for KALPA Inc. Multi-Entity Portal

// Global Chart References
let cashflowChart = null;
let capitalStackChart = null;
let lenderPortfolioChart = null;

// Global Context
const ctx = {
  activeUserId: 'usr-1',      // Currently active user ID
  activeRole: 'seller',       // 'seller', 'buyer', 'lender', 'admin'
  activeDealId: 'con-1',      // Currently selected contract ID
  activeTab: 'seller-dashboard',
  
  // Risk Stress Factors (linked globally to seller-risks tab)
  riskSupplierDelay: 0,
  riskLaborOverrun: 0,
  riskPaymentDelay: 0,
  riskWarrantyClaims: 0
};

// Initial Load Binding
document.addEventListener('DOMContentLoaded', () => {
  initUserSwitcher();
  initLandingEntrypoints();
  initTabs();
  initForms();
  initSliders();
  
  // Set initial default deal
  setDefaultActiveDealForUser();
  
  // Initial database sync & calculation
  syncActiveDealFields();
  runCalculations();
  
  // Roadmap Demo Initializer
  initRoadmapDemo();
});

function initLandingEntrypoints() {
  document.querySelectorAll('[data-entry-role]').forEach((button) => {
    button.addEventListener('click', () => {
      enterPortalAsRole(button.getAttribute('data-entry-role'));
    });
  });

  const backButton = document.getElementById('btn-back-landing');
  if (backButton) {
    backButton.addEventListener('click', () => {
      document.body.className = `landing-mode role-${ctx.activeRole}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

function enterPortalAsRole(role) {
  const users = KalpaDB.get('users');
  const user = users.find(u => u.role === role);
  if (!user) return;

  ctx.activeUserId = user.id;
  ctx.activeRole = role;
  document.body.className = `role-${role}`;

  const selector = document.getElementById('user-selector');
  if (selector) selector.value = user.id;

  updateTopbarProfile();
  setDefaultActiveDealForUser();

  let defaultTab = 'seller-dashboard';
  if (role === 'buyer') defaultTab = 'buyer-browse';
  if (role === 'lender') defaultTab = 'lender-opportunities';

  switchTab(defaultTab);
  runCalculations();
}

// Helper: Format currencies beautifully
function fmt(value, format = 'standard') {
  if (value === null || value === undefined) return '$0';
  if (format === 'short') {
    if (value >= 1000000) return `$${(value / 1000000).toFixed(2)}M`;
    if (value >= 1000) return `$${(value / 1000).toFixed(0)}k`;
    return `$${value.toFixed(0)}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(value);
}

// 1. User Switcher Logic
function initUserSwitcher() {
  const selector = document.getElementById('user-selector');
  if (!selector) return;
  
  populateUserSelector();
  
  selector.addEventListener('change', (e) => {
    const userId = e.target.value;
    
    if (userId === 'admin') {
      ctx.activeUserId = 'admin';
      ctx.activeRole = 'admin';
    } else {
      const user = KalpaDB.findById('users', userId);
      if (!user) return;
      ctx.activeUserId = user.id;
      ctx.activeRole = user.role;
    }
    
    // Update Body Class to trigger CSS sidebar visibility
    document.body.className = `role-${ctx.activeRole}`;
    
    // Update profile topbar details
    updateTopbarProfile();
    
    // Switch to the default tab of that role
    let defaultTab = 'seller-dashboard';
    if (ctx.activeRole === 'buyer') defaultTab = 'buyer-browse';
    if (ctx.activeRole === 'lender') defaultTab = 'lender-opportunities';
    if (ctx.activeRole === 'admin') defaultTab = 'admin-registry';
    
    // Sync default active deal
    setDefaultActiveDealForUser();
    
    // Switch navigation and tab panel
    switchTab(defaultTab);
    
    // Re-run calculations/renders
    runCalculations();
  });

  updateTopbarProfile();
}

function populateUserSelector() {
  const selector = document.getElementById('user-selector');
  if (!selector) return;
  
  const users = KalpaDB.get('users');
  const sellers = users.filter(u => u.role === 'seller');
  const buyers = users.filter(u => u.role === 'buyer');
  const lenders = users.filter(u => u.role === 'lender');
  
  let html = '';
  
  if (sellers.length > 0) {
    html += `<optgroup label="Sellers (Manufacturers)">`;
    sellers.forEach(u => {
      html += `<option value="${u.id}" ${ctx.activeUserId === u.id ? 'selected' : ''}>${u.name}</option>`;
    });
    html += `</optgroup>`;
  }
  
  if (buyers.length > 0) {
    html += `<optgroup label="Buyers (Customers)">`;
    buyers.forEach(u => {
      html += `<option value="${u.id}" ${ctx.activeUserId === u.id ? 'selected' : ''}>${u.name}</option>`;
    });
    html += `</optgroup>`;
  }
  
  if (lenders.length > 0) {
    html += `<optgroup label="Lenders (Financiers)">`;
    lenders.forEach(u => {
      html += `<option value="${u.id}" ${ctx.activeUserId === u.id ? 'selected' : ''}>${u.name}</option>`;
    });
    html += `</optgroup>`;
  }
  
  html += `<optgroup label="System">`;
  html += `<option value="admin" ${ctx.activeUserId === 'admin' ? 'selected' : ''}>Platform Admin</option>`;
  html += `</optgroup>`;
  
  selector.innerHTML = html;
}

function updateTopbarProfile() {
  const companyLabel = document.getElementById('lbl-active-user-company');
  const balanceLabel = document.getElementById('lbl-active-user-balance');
  
  if (!companyLabel || !balanceLabel) return;
  
  if (ctx.activeUserId === 'admin') {
    companyLabel.innerText = 'Platform Administrator';
    balanceLabel.innerText = 'N/A';
    balanceLabel.style.color = 'var(--text-muted)';
  } else {
    const user = KalpaDB.findById('users', ctx.activeUserId);
    if (user) {
      companyLabel.innerText = `${user.name} (${user.role.toUpperCase()})`;
      balanceLabel.innerText = fmt(user.balance);
      balanceLabel.style.color = 'var(--success)';
    }
  }
}

function setDefaultActiveDealForUser() {
  const contracts = KalpaDB.get('contracts');
  let relevantDeals = [];
  if (ctx.activeRole === 'seller') {
    relevantDeals = contracts.filter(c => c.sellerId === ctx.activeUserId);
  } else if (ctx.activeRole === 'buyer') {
    relevantDeals = contracts.filter(c => c.buyerId === ctx.activeUserId);
  } else if (ctx.activeRole === 'lender') {
    relevantDeals = contracts.filter(c => c.status === 'Buyer_Signed');
  }
  
  if (relevantDeals.length > 0) {
    ctx.activeDealId = relevantDeals[0].id;
  } else {
    ctx.activeDealId = null;
  }
  syncActiveDealFields();
}

// 2. Tab Navigation
function initTabs() {
  document.body.addEventListener('click', (e) => {
    const tabLink = e.target.closest('[data-tab]');
    if (tabLink) {
      e.preventDefault();
      const tabId = tabLink.getAttribute('data-tab');
      switchTab(tabId);
    }
  });
}

function switchTab(tabId) {
  ctx.activeTab = tabId;
  
  // Highlight active link
  document.querySelectorAll('[data-tab]').forEach(link => {
    if (link.getAttribute('data-tab') === tabId) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
  
  // Show active tab panel
  document.querySelectorAll('.tab-content').forEach(panel => {
    if (panel.id === tabId) {
      panel.classList.add('active');
    } else {
      panel.classList.remove('active');
    }
  });
  
  // Update Topbar page title
  const activeLink = document.querySelector(`[data-tab="${tabId}"]`);
  if (activeLink) {
    document.getElementById('page-title').innerText = activeLink.innerText.trim();
  }
  
  // Specific view rendering triggers
  renderCurrentTabContent();
}

function renderCurrentTabContent() {
  if (ctx.activeTab === 'seller-catalog') renderSellerCatalog();
  if (ctx.activeTab === 'seller-deals') renderSellerDeals();
  if (ctx.activeTab === 'buyer-browse') renderBuyerBrowse();
  if (ctx.activeTab === 'buyer-proposals') renderBuyerProposals();
  if (ctx.activeTab === 'buyer-leases') renderBuyerLeases();
  if (ctx.activeTab === 'lender-opportunities') renderLenderOpportunities();
  if (ctx.activeTab === 'lender-portfolio') renderLenderPortfolio();
  if (ctx.activeTab === 'admin-registry') renderAdminRegistry();
  if (ctx.activeTab === 'admin-ledger') renderAdminLedger();
  if (ctx.activeTab === 'roadmap-demo') renderRoadmapDemo();
}

// 3. Forms binding & submissions
function initForms() {
  // Reset demo
  document.getElementById('btn-reset-data').addEventListener('click', () => {
    localStorage.removeItem('kalpa_seeded_v2');
    localStorage.removeItem('kalpa_users');
    localStorage.removeItem('kalpa_catalog');
    localStorage.removeItem('kalpa_contracts');
    localStorage.removeItem('kalpa_bids');
    localStorage.removeItem('kalpa_transactions');
    
    // Auto-reload to apply seeds
    window.location.reload();
  });
  
  // Seller Add Catalog Item
  document.getElementById('form-catalog-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('catalog-name').value;
    const desc = document.getElementById('catalog-desc').value;
    const price = parseFloat(document.getElementById('catalog-price').value) || 50000;
    const parts = parseFloat(document.getElementById('catalog-parts').value) || 15000;
    const labor = parseFloat(document.getElementById('catalog-labor').value) || 9000;
    const overhead = parseFloat(document.getElementById('catalog-overhead').value) || 5000;
    
    const newItem = {
      id: 'cat-' + Date.now(),
      sellerId: ctx.activeUserId,
      name,
      basePrice: price,
      partsCost: parts,
      laborCost: labor,
      overheadCost: overhead,
      shippingCost: price * 0.03, // proxy
      warrantyReserve: price * 0.04, // proxy
      stdCapacity: 2,
      overtimeCapacity: 4,
      overtimePremium: 5000,
      description: desc
    };
    
    KalpaDB.insert('catalog', newItem);
    document.getElementById('form-catalog-add').reset();
    renderSellerCatalog();
    showToast('Catalog item added successfully!');
  });
  
  // Seller Send Deal Offer
  document.getElementById('form-create-deal').addEventListener('submit', (e) => {
    e.preventDefault();
    const buyerId = document.getElementById('deal-buyer-select').value;
    const catalogId = document.getElementById('deal-catalog-select').value;
    const qty = parseInt(document.getElementById('deal-qty').value) || 10;
    const rate = parseInt(document.getElementById('deal-delivery-rate').value) || 5;
    const structure = document.getElementById('deal-structure-select').value;
    
    const catalog = KalpaDB.findById('catalog', catalogId);
    
    const newContract = {
      id: 'con-' + Date.now(),
      sellerId: ctx.activeUserId,
      buyerId,
      catalogId,
      quantity: qty,
      structure,
      paymentTerms: 90,
      leaseMarkup: 15,
      warrantyReserve: catalog.warrantyReserve || 2000,
      supportRate: 250,
      deliveryRate: rate,
      status: 'Offered',
      createdAt: new Date().toISOString().split('T')[0]
    };
    
    KalpaDB.insert('contracts', newContract);
    ctx.activeDealId = newContract.id;
    
    renderSellerDeals();
    showToast('Deal proposal dispatched to buyer!');
  });
  
  // Apply Economics Form (Seller config tab)
  document.getElementById('btn-save-economics').addEventListener('click', () => {
    const contract = KalpaDB.findById('contracts', ctx.activeDealId);
    if (!contract) return;
    
    contract.quantity = parseInt(document.getElementById('input-robots').value) || 40;
    // We update price inside catalog model or override
    const catalog = KalpaDB.findById('catalog', contract.catalogId);
    if (catalog) {
      catalog.basePrice = parseFloat(document.getElementById('input-unit-price').value) || 45000;
      catalog.partsCost = parseFloat(document.getElementById('input-parts-cost').value) || 14000;
      catalog.laborCost = parseFloat(document.getElementById('input-labor-cost').value) || 8000;
      catalog.overheadCost = parseFloat(document.getElementById('input-overhead').value) || 4000;
      catalog.shippingCost = parseFloat(document.getElementById('input-shipping').value) || 1500;
      catalog.stdCapacity = parseFloat(document.getElementById('input-std-capacity').value) || 2;
      catalog.overtimeCapacity = parseFloat(document.getElementById('input-overtime-capacity').value) || 4;
      catalog.overtimePremium = parseFloat(document.getElementById('input-overtime-premium').value) || 5000;
      KalpaDB.update('catalog', catalog.id, catalog);
    }
    
    contract.deliveryRate = parseInt(document.getElementById('input-delivery-rate').value) || 10;
    contract.paymentTerms = parseInt(document.getElementById('input-payment-terms').value) || 90;
    contract.leaseMarkup = parseFloat(document.getElementById('input-lease-markup').value) || 15;
    contract.warrantyReserve = parseFloat(document.getElementById('input-warranty-reserve').value) || 2000;
    contract.supportRate = parseFloat(document.getElementById('input-support-rate').value) || 250;
    
    KalpaDB.update('contracts', contract.id, contract);
    runCalculations();
    showToast('Deal economics applied successfully!');
  });
  
  // Comm structure toggle in seller config
  const toggles = document.querySelectorAll('#toggle-comm-structure .toggle-option');
  toggles.forEach(opt => {
    opt.addEventListener('click', () => {
      toggles.forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      const val = opt.getAttribute('data-value');
      
      const contract = KalpaDB.findById('contracts', ctx.activeDealId);
      if (contract) {
        contract.structure = val;
        KalpaDB.update('contracts', contract.id, contract);
        
        const leaseGroup = document.getElementById('input-lease-markup').parentElement;
        if (val === 'capex') {
          leaseGroup.style.opacity = '0.4';
          document.getElementById('input-lease-markup').disabled = true;
        } else {
          leaseGroup.style.opacity = '1';
          document.getElementById('input-lease-markup').disabled = false;
        }
        
        runCalculations();
      }
    });
  });
  
  // Buyer Signature Approval
  document.getElementById('btn-buyer-approve').addEventListener('click', () => {
    const contract = KalpaDB.findById('contracts', ctx.activeDealId);
    if (contract) {
      contract.status = 'Buyer_Signed';
      KalpaDB.update('contracts', contract.id, contract);
      
      const buyerUser = KalpaDB.findById('users', contract.buyerId);
      
      // Add platform log
      KalpaDB.insert('transactions', {
        id: 'tx-' + Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        category: 'Signature',
        source: `${buyerUser ? buyerUser.name : 'Buyer'} (Buyer)`,
        recipient: 'KALPA Platform',
        amount: 0,
        memo: `Signed contract for ${contract.quantity} units (ID: ${contract.id})`
      });
      
      renderBuyerProposals();
      renderProposalReviewPanel(contract.id);
      showToast('Contract signed! Pending syndication.');
    }
  });
  
  // Lender Submit bid form
  document.getElementById('form-lender-marketplace-bid').addEventListener('submit', (e) => {
    e.preventDefault();
    const contract = KalpaDB.findById('contracts', ctx.activeDealId);
    if (!contract) return;
    
    const bidAmount = parseFloat(document.getElementById('market-bid-max').value);
    const rate = parseFloat(document.getElementById('market-bid-rate').value);
    const revShare = parseFloat(document.getElementById('market-bid-revshare').value) || 0;
    const term = parseInt(document.getElementById('market-bid-term').value);
    const repayment = document.getElementById('market-bid-repayment').value;
    const seniority = document.getElementById('market-bid-seniority').value;
    
    const activeLender = KalpaDB.findById('users', ctx.activeUserId);
    
    // Add bid
    const newBid = {
      id: 'bid-' + Date.now(),
      contractId: contract.id,
      lenderId: ctx.activeUserId,
      lenderName: activeLender ? activeLender.name : 'Unknown Lender',
      maxParticipation: bidAmount,
      allocation: bidAmount,
      rate,
      revShare,
      term,
      repayment,
      seniority,
      status: 'Pending'
    };
    
    KalpaDB.insert('bids', newBid);
    document.getElementById('form-lender-marketplace-bid').reset();
    renderLenderOpportunities();
    showToast('Proposal submitted to syndicate board!');
  });
  
  // Admin add corporate user
  document.getElementById('form-admin-user-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const company = document.getElementById('reg-company').value;
    const role = document.getElementById('reg-role').value;
    const balance = parseFloat(document.getElementById('reg-balance').value) || 0;
    
    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      role,
      company,
      balance
    };
    
    KalpaDB.insert('users', newUser);
    document.getElementById('form-admin-user-add').reset();
    renderAdminRegistry();
    populateUserSelector();
    showToast('Corporate registration completed!');
  });
}

// 4. Sliders binding (Seller risks tab)
function initSliders() {
  const sliders = [
    { id: 'risk-supplier-delay', prop: 'riskSupplierDelay', suffix: ' Weeks' },
    { id: 'risk-labor-overrun', prop: 'riskLaborOverrun', prefix: '+$', suffix: ' / Robot' },
    { id: 'risk-payment-delay', prop: 'riskPaymentDelay', suffix: ' Days' },
    { id: 'risk-warranty-claims', prop: 'riskWarrantyClaims', suffix: '%' }
  ];
  
  sliders.forEach(s => {
    const slider = document.getElementById(s.id);
    slider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      ctx[s.prop] = val;
      
      // Update label text
      let labelText = '';
      if (s.prefix) labelText += s.prefix;
      if (s.prop === 'riskLaborOverrun') {
        labelText += val.toLocaleString();
      } else {
        labelText += val;
      }
      labelText += s.suffix;
      document.getElementById('val-' + s.id.replace('risk-', '')).innerText = labelText;
      
      // Live Recalculate
      runCalculations();
    });
  });
}

// Sync Deal Form inputs in Economics config tab to current selected deal
function syncActiveDealFields() {
  const contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) return;
  
  const catalog = KalpaDB.findById('catalog', contract.catalogId);
  if (!catalog) return;
  
  document.getElementById('input-robots').value = contract.quantity;
  document.getElementById('input-unit-price').value = catalog.basePrice;
  document.getElementById('input-delivery-rate').value = contract.deliveryRate;
  document.getElementById('input-payment-terms').value = contract.paymentTerms;
  document.getElementById('input-lease-markup').value = contract.leaseMarkup;
  document.getElementById('input-warranty-reserve').value = contract.warrantyReserve;
  document.getElementById('input-support-rate').value = contract.supportRate;
  
  document.getElementById('input-parts-cost').value = catalog.partsCost;
  document.getElementById('input-labor-cost').value = catalog.laborCost;
  document.getElementById('input-overhead').value = catalog.overheadCost;
  document.getElementById('input-shipping').value = catalog.shippingCost;
  document.getElementById('input-std-capacity').value = catalog.stdCapacity;
  document.getElementById('input-overtime-capacity').value = catalog.overtimeCapacity;
  document.getElementById('input-overtime-premium').value = catalog.overtimePremium;
  
  // Set toggle structure active option
  const toggles = document.querySelectorAll('#toggle-comm-structure .toggle-option');
  toggles.forEach(o => {
    if (o.getAttribute('data-value') === contract.structure) {
      o.classList.add('active');
    } else {
      o.classList.remove('active');
    }
  });
}

// ==============================================
// CORE PROJECTION SIMULATOR ENGINE
// ==============================================
function runModel(contract, catalog, bids, applyFinancing = true) {
  const months = 60;
  
  // Setup schedules
  const deliverySchedule = new Array(months + 1).fill(0);
  const qtyOrdered = contract.quantity;
  const deliveryRate = contract.deliveryRate;
  
  let robotsScheduled = 0;
  for (let m = 1; m <= months; m++) {
    let targetMonth = m;
    if (ctx.riskSupplierDelay > 0) {
      const monthLag = Math.ceil(ctx.riskSupplierDelay / 4.33);
      targetMonth = m + monthLag;
    }
    if (m % 3 === 0 && robotsScheduled < qtyOrdered) {
      const deliverAmount = Math.min(deliveryRate, qtyOrdered - robotsScheduled);
      if (targetMonth <= months) {
        deliverySchedule[targetMonth] += deliverAmount;
      }
      robotsScheduled += deliverAmount;
    }
  }
  
  const stdMonthlyCap = (catalog.stdCapacity || 2) * 4.33;
  const maxMonthlyCap = (catalog.overtimeCapacity || 4) * 4.33;
  
  const productionCostSchedule = new Array(months + 1).fill(0);
  const partsCostSchedule = new Array(months + 1).fill(0);
  const laborCostSchedule = new Array(months + 1).fill(0);
  const overheadCostSchedule = new Array(months + 1).fill(0);
  const shippingCostSchedule = new Array(months + 1).fill(0);
  const warrantyReserveSchedule = new Array(months + 1).fill(0);
  const penaltyCostSchedule = new Array(months + 1).fill(0);
  
  let cumulativeDelivered = 0;
  const activeRobots = new Array(months + 1).fill(0);
  
  for (let m = 1; m <= months; m++) {
    const unitsDelivered = deliverySchedule[m];
    cumulativeDelivered += unitsDelivered;
    activeRobots[m] = cumulativeDelivered;
    
    if (unitsDelivered > 0) {
      const prodUnits = unitsDelivered;
      let overtimeUnits = 0;
      if (prodUnits > stdMonthlyCap) {
        overtimeUnits = Math.min(prodUnits - stdMonthlyCap, maxMonthlyCap - stdMonthlyCap);
      }
      const standardUnits = prodUnits - overtimeUnits;
      
      const currentLaborCost = catalog.laborCost + ctx.riskLaborOverrun;
      const otPremium = catalog.overtimePremium || 5000;
      
      const totalLabor = (standardUnits * currentLaborCost) + 
                         (overtimeUnits * (currentLaborCost + otPremium));
                         
      const totalParts = prodUnits * catalog.partsCost;
      const totalOverhead = prodUnits * catalog.overheadCost;
      const totalShipping = prodUnits * catalog.shippingCost;
      const totalWarranty = prodUnits * contract.warrantyReserve;
      
      const partsMonth = Math.max(1, m - 1);
      partsCostSchedule[partsMonth] += totalParts;
      
      laborCostSchedule[m] += totalLabor;
      overheadCostSchedule[m] += totalOverhead;
      shippingCostSchedule[m] += totalShipping;
      warrantyReserveSchedule[m] += totalWarranty;
      
      if (ctx.riskSupplierDelay > 0) {
        const weeklyPenalty = 0.10 * catalog.basePrice;
        const penalty = unitsDelivered * weeklyPenalty * ctx.riskSupplierDelay;
        penaltyCostSchedule[m] += penalty;
      }
    }
  }
  
  const customerCollections = new Array(months + 1).fill(0);
  const supportCollections = new Array(months + 1).fill(0);
  const totalCollections = new Array(months + 1).fill(0);
  
  const termDelayMonths = Math.ceil(contract.paymentTerms / 30);
  const stressDelayMonths = Math.ceil(ctx.riskPaymentDelay / 30);
  const totalPaymentLag = termDelayMonths + stressDelayMonths;
  
  const totalContractVal = contract.quantity * catalog.basePrice;
  
  for (let m = 1; m <= months; m++) {
    const unitsDelivered = deliverySchedule[m];
    if (unitsDelivered > 0) {
      if (contract.structure === 'capex') {
        const paymentMonth = m + totalPaymentLag;
        if (paymentMonth <= months) {
          customerCollections[paymentMonth] += unitsDelivered * catalog.basePrice;
        }
      } 
      else {
        const leaseTerm = 60;
        const markupCoeff = 1 + (contract.leaseMarkup / 100);
        const monthlyLeasePerRobot = (catalog.basePrice * markupCoeff) / leaseTerm;
        
        for (let lm = 0; lm < leaseTerm; lm++) {
          const billingMonth = m + lm + stressDelayMonths;
          if (billingMonth <= months) {
            customerCollections[billingMonth] += unitsDelivered * monthlyLeasePerRobot;
          }
        }
      }
    }
    if (m >= 13) {
      supportCollections[m] = activeRobots[m] * contract.supportRate;
    }
    totalCollections[m] = customerCollections[m] + supportCollections[m];
  }
  
  const monthlyCashflow = [];
  let openingCash = 50000;
  let peakFundingNeed = 0;
  
  // Financing tracking
  const activeBids = bids.filter(b => b.allocation > 0);
  const totalAllocated = activeBids.reduce((sum, b) => sum + b.allocation, 0);
  
  const lenderBalances = {};
  activeBids.forEach(b => {
    lenderBalances[b.id] = 0;
  });
  
  let warrantyReserveBalance = 0;
  
  // Charts tracking log
  const chartLabels = [];
  const chartNetFlows = [];
  const chartCumulativeCash = [];
  const chartDebtRepayments = [];
  
  for (let m = 1; m <= months; m++) {
    const partsOut = partsCostSchedule[m];
    const laborOut = laborCostSchedule[m];
    const overheadOut = overheadCostSchedule[m];
    const shippingOut = shippingCostSchedule[m];
    const penaltyOut = penaltyCostSchedule[m];
    
    const warrantyClaimsOut = activeRobots[m] * (contract.warrantyReserve * (ctx.riskWarrantyClaims / 100)) / 12;
    const totalOutflows = partsOut + laborOut + overheadOut + shippingOut + penaltyOut + warrantyClaimsOut;
    const collectionsIn = totalCollections[m];
    
    let netOperatingFlow = collectionsIn - totalOutflows;
    let cashBeforeFinancing = openingCash + netOperatingFlow;
    
    let drawsThisMonth = 0;
    let debtPrincipalPaid = 0;
    let debtInterestPaid = 0;
    let revSharePaid = 0;
    let warrantySweep = 0;
    
    if (applyFinancing) {
      const targetBuffer = 50000;
      if (cashBeforeFinancing < targetBuffer) {
        const fundingDeficit = targetBuffer - cashBeforeFinancing;
        
        if (totalAllocated > 0) {
          activeBids.forEach(b => {
            const currentBalance = lenderBalances[b.id];
            const maxCapacity = b.allocation;
            const availableDraw = maxCapacity - currentBalance;
            
            if (availableDraw > 0 && fundingDeficit > 0) {
              const share = b.allocation / totalAllocated;
              const drawAmount = Math.min(availableDraw, fundingDeficit * share);
              
              lenderBalances[b.id] += drawAmount;
              drawsThisMonth += drawAmount;
            }
          });
        }
      }
      
      cashBeforeFinancing += drawsThisMonth;
      
      // Waterfall
      const sortedBids = [...activeBids].sort((x, y) => {
        const priorityScore = (seniority) => {
          if (seniority === 'Senior') return 1;
          if (seniority === 'Mezzanine') return 2;
          return 3;
        };
        return priorityScore(x.seniority) - priorityScore(y.seniority);
      });
      
      sortedBids.forEach(b => {
        const currentBalance = lenderBalances[b.id];
        if (currentBalance > 0) {
          const monthlyInterestRate = (b.rate / 100) / 12;
          const interestDue = currentBalance * monthlyInterestRate;
          
          let principalDue = 0;
          if (b.repayment === 'Monthly') {
            principalDue = b.allocation / b.term;
          } 
          else if (b.repayment === 'Quarterly') {
            if (m % 3 === 0) {
              principalDue = (b.allocation / b.term) * 3;
            }
          } 
          else if (b.repayment === 'Balloon') {
            if (m === b.term) {
              principalDue = currentBalance;
            }
          }
          principalDue = Math.min(principalDue, currentBalance);
          const totalLenderDue = interestDue + principalDue;
          
          if (cashBeforeFinancing > 10000) {
            const availableCash = cashBeforeFinancing - 10000;
            const actualPaid = Math.min(totalLenderDue, availableCash);
            
            if (actualPaid >= interestDue) {
              debtInterestPaid += interestDue;
              const principalPaid = actualPaid - interestDue;
              debtPrincipalPaid += principalPaid;
              lenderBalances[b.id] -= principalPaid;
              cashBeforeFinancing -= actualPaid;
            } else {
              debtInterestPaid += actualPaid;
              cashBeforeFinancing -= actualPaid;
            }
          }
        }
        
        if (b.repayment === 'Revenue Linked' && b.revShare > 0) {
          const revShareDue = collectionsIn * (b.revShare / 100);
          const availableCash = Math.max(0, cashBeforeFinancing - 10000);
          const actualRevShare = Math.min(revShareDue, availableCash);
          
          revSharePaid += actualRevShare;
          cashBeforeFinancing -= actualRevShare;
        }
      });
      
      if (warrantyReserveSchedule[m] > 0) {
        const availableCash = Math.max(0, cashBeforeFinancing - 10000);
        warrantySweep = Math.min(warrantyReserveSchedule[m], availableCash);
        warrantyReserveBalance += warrantySweep;
        cashBeforeFinancing -= warrantySweep;
      }
    }
    
    // Unfinanced Peak deficit calculation
    const currentDeficit = 50000 - (openingCash + netOperatingFlow);
    if (currentDeficit > peakFundingNeed) {
      peakFundingNeed = currentDeficit;
    }
    
    const endingCash = cashBeforeFinancing;
    
    monthlyCashflow.push({
      month: m,
      openingCash,
      productionCost: totalOutflows,
      collections: collectionsIn,
      draws: drawsThisMonth,
      debtService: debtPrincipalPaid + debtInterestPaid + revSharePaid,
      waterfallSweep: warrantySweep,
      endingCash
    });
    
    chartLabels.push('Month ' + m);
    chartNetFlows.push(Math.round(netOperatingFlow / 1000));
    chartCumulativeCash.push(Math.round(endingCash / 1000));
    chartDebtRepayments.push(Math.round((debtPrincipalPaid + debtInterestPaid + revSharePaid) / 1000));
    
    openingCash = endingCash;
  }
  
  return {
    monthlyCashflow,
    peakFundingNeed,
    chartLabels,
    chartNetFlows,
    chartCumulativeCash,
    chartDebtRepayments,
    totalProductionCost: productionCostSchedule.reduce((a,b)=>a+b, 0) + 
                         partsCostSchedule.reduce((a,b)=>a+b, 0) + 
                         laborCostSchedule.reduce((a,b)=>a+b, 0) + 
                         overheadCostSchedule.reduce((a,b)=>a+b, 0) + 
                         shippingCostSchedule.reduce((a,b)=>a+b, 0) + 
                         penaltyCostSchedule.reduce((a,b)=>a+b, 0),
    totalContractVal,
    totalFinancingCost: monthlyCashflow.reduce((sum, item) => sum + item.debtService, 0) - totalAllocated,
    totalRepaid: monthlyCashflow.reduce((sum, item) => sum + item.debtService, 0)
  };
}

// 5. Global Calculations Orchestration
function runCalculations() {
  const contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) {
    document.getElementById('val-contract-value').innerText = '$0';
    document.getElementById('val-production-cost').innerText = '$0';
    document.getElementById('val-peak-funding').innerText = '$0';
    document.getElementById('val-secured-funding').innerText = '$0';
    
    const gapContainer = document.getElementById('val-funding-gap');
    if (gapContainer) {
      gapContainer.innerText = '$0';
      gapContainer.style.color = 'var(--success)';
    }
    
    document.getElementById('lbl-payment-model').innerText = 'No Active Deal Selected';
    document.getElementById('val-wacc').innerText = '0.00%';
    
    // Clear forecast table
    const tbody = document.getElementById('tbody-cashflow-forecast');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--text-muted)">No active deal selected.</td></tr>';
    }
    
    // Destroy charts safely
    if (cashflowChart) {
      cashflowChart.destroy();
      cashflowChart = null;
    }
    if (capitalStackChart) {
      capitalStackChart.destroy();
      capitalStackChart = null;
    }
    
    // Render tabs context (keeps form tables refreshed)
    renderCurrentTabContent();
    return;
  }
  
  const catalog = KalpaDB.findById('catalog', contract.catalogId);
  const bids = KalpaDB.get('bids').filter(b => b.contractId === contract.id);
  
  // Dry run for unfinanced peak funding need
  const dryRun = runModel(contract, catalog, bids, false);
  const calculatedPeak = dryRun.peakFundingNeed;
  
  // Financed run
  const results = runModel(contract, catalog, bids, true);
  
  // Display numbers in Seller Dashboard
  const totalFundingSecured = bids.reduce((sum, b) => sum + b.allocation, 0);
  const fundingGap = Math.max(0, calculatedPeak - totalFundingSecured);
  
  let blendedWacc = 0;
  if (totalFundingSecured > 0) {
    let waccSum = 0;
    bids.forEach(b => {
      const eff = b.rate + (b.revShare ? b.revShare * 1.5 : 0);
      waccSum += b.allocation * eff;
    });
    blendedWacc = waccSum / totalFundingSecured;
  }
  
  // Seller metrics cards update
  document.getElementById('val-contract-value').innerText = fmt(results.totalContractVal, 'short');
  document.getElementById('val-production-cost').innerText = fmt(results.totalProductionCost, 'short');
  document.getElementById('val-peak-funding').innerText = fmt(calculatedPeak, 'short');
  document.getElementById('val-secured-funding').innerText = fmt(totalFundingSecured, 'short');
  
  const gapContainer = document.getElementById('val-funding-gap');
  if (gapContainer) {
    if (fundingGap > 0) {
      gapContainer.innerText = fmt(fundingGap, 'short');
      gapContainer.style.color = 'var(--danger)';
    } else {
      gapContainer.innerText = '$0';
      gapContainer.style.color = 'var(--success)';
    }
  }
  
  document.getElementById('lbl-payment-model').innerText = contract.structure === 'capex'
    ? `CapEx - Net ${contract.paymentTerms} terms`
    : `OpEx - 60 mo lease (${contract.leaseMarkup}% markup)`;
  document.getElementById('val-wacc').innerText = blendedWacc > 0 ? `${blendedWacc.toFixed(2)}%` : '0.00%';
  
  // Populate monthly table
  populateCashflowTable(results.monthlyCashflow);
  
  // Draw Charts
  updateSellerCharts(results, bids, fundingGap);
  
  // Update Stressed Risk dashboard panel (Seller risk tab)
  updateRiskStressedUI(calculatedPeak, results);
  
  // Render tabs context (keeps form tables refreshed)
  renderCurrentTabContent();
}

function populateCashflowTable(schedule) {
  const tbody = document.getElementById('tbody-cashflow-forecast');
  tbody.innerHTML = '';
  
  const limit = Math.min(12, schedule.length);
  for (let i = 0; i < limit; i++) {
    const item = schedule[i];
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>Month ${item.month}</td>
      <td>${fmt(item.productionCost)}</td>
      <td>${fmt(item.collections)}</td>
      <td>${fmt(item.draws)}</td>
      <td>${fmt(item.debtService)}</td>
      <td>${fmt(item.waterfallSweep)}</td>
      <td style="font-weight:600; color:${item.endingCash < 15000 ? 'var(--warning)' : 'var(--text-primary)'}">
        ${fmt(item.endingCash)}
      </td>
    `;
    tbody.appendChild(tr);
  }
}

function updateRiskStressedUI(calculatedPeak, results) {
  document.getElementById('lbl-base-peak').innerText = fmt(calculatedPeak);
  document.getElementById('lbl-stressed-peak').innerText = fmt(results.peakFundingNeed);
  
  const basePercent = Math.min(100, (calculatedPeak / 1500000) * 100);
  const stressedPercent = Math.min(100, (results.peakFundingNeed / 1500000) * 100);
  
  document.getElementById('bar-base-peak').style.width = `${basePercent}%`;
  const diff = Math.max(0, stressedPercent - basePercent);
  document.getElementById('bar-stressed-peak-diff').style.width = `${diff}%`;
  
  const catalog = KalpaDB.findById('catalog', 'cat-1');
  const baseMargin = ((45000 - 29500) / 45000) * 100;
  const stressedMargin = ((results.totalContractVal - results.totalProductionCost - results.totalFinancingCost) / results.totalContractVal) * 100;
  
  document.getElementById('lbl-base-margin').innerText = `${baseMargin.toFixed(1)}%`;
  const stressedMarginLabel = document.getElementById('lbl-stressed-margin');
  stressedMarginLabel.innerText = `${stressedMargin.toFixed(1)}%`;
  
  if (stressedMargin < 20) {
    stressedMarginLabel.style.color = 'var(--danger)';
  } else if (stressedMargin < 30) {
    stressedMarginLabel.style.color = 'var(--warning)';
  } else {
    stressedMarginLabel.style.color = 'var(--success)';
  }
  
  // Badges update
  const totalFundingSecured = KalpaDB.get('bids')
    .filter(b => b.contractId === ctx.activeDealId)
    .reduce((s, b) => s + b.allocation, 0);
  const gap = Math.max(0, results.peakFundingNeed - totalFundingSecured);
  
  const insBadge = document.getElementById('badge-insolvency-risk');
  if (gap > 200000) {
    insBadge.innerText = 'High'; insBadge.className = 'risk-indicator risk-high';
  } else if (gap > 0 || stressedMargin < 15) {
    insBadge.innerText = 'Medium'; insBadge.className = 'risk-indicator risk-med';
  } else {
    insBadge.innerText = 'Low'; insBadge.className = 'risk-indicator risk-low';
  }
  
  const penBadge = document.getElementById('badge-penalty-risk');
  if (ctx.riskSupplierDelay > 4) {
    penBadge.innerText = 'High'; penBadge.className = 'risk-indicator risk-high';
  } else if (ctx.riskSupplierDelay > 0) {
    penBadge.innerText = 'Medium'; penBadge.className = 'risk-indicator risk-med';
  } else {
    penBadge.innerText = 'None'; penBadge.className = 'risk-indicator risk-low';
  }
  
  const covBadge = document.getElementById('badge-covenant-risk');
  if (stressedMargin < 10) {
    covBadge.innerText = 'Breach'; covBadge.className = 'risk-indicator risk-high';
  } else if (stressedMargin < 20) {
    covBadge.innerText = 'Tight'; covBadge.className = 'risk-indicator risk-med';
  } else {
    covBadge.innerText = 'Safe'; covBadge.className = 'risk-indicator risk-low';
  }
}

function updateSellerCharts(results, bids, gap) {
  const cfCtx = document.getElementById('cashflowChart').getContext('2d');
  if (cashflowChart) cashflowChart.destroy();
  cashflowChart = new Chart(cfCtx, {
    type: 'bar',
    data: {
      labels: results.chartLabels,
      datasets: [
        {
          label: 'Ending Cash ($k)',
          type: 'line',
          data: results.chartCumulativeCash,
          borderColor: '#00f2fe',
          borderWidth: 3,
          fill: false,
          tension: 0.3,
          yAxisID: 'y'
        },
        {
          label: 'Net cashflow ($k)',
          data: results.chartNetFlows,
          backgroundColor: 'rgba(127, 0, 255, 0.4)',
          borderColor: 'rgba(127, 0, 255, 0.8)',
          borderWidth: 1,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { color: 'rgba(15, 23, 42, 0.05)' }, ticks: { color: '#64748b' } },
        y: { grid: { color: 'rgba(15, 23, 42, 0.05)' }, ticks: { color: '#64748b' } }
      },
      plugins: { legend: { labels: { color: '#0f172a' } } }
    }
  });
  
  const csCtx = document.getElementById('capitalStackChart').getContext('2d');
  if (capitalStackChart) capitalStackChart.destroy();
  
  const labels = bids.filter(b => b.allocation > 0).map(b => b.lenderName);
  const data = bids.filter(b => b.allocation > 0).map(b => b.allocation);
  const bgColors = ['rgba(79, 172, 254, 0.7)', 'rgba(127, 0, 255, 0.7)', 'rgba(225, 0, 255, 0.7)'];
  if (gap > 0) {
    labels.push('Unfunded Gap');
    data.push(gap);
    bgColors.push('rgba(239, 68, 68, 0.7)');
  }
  
  capitalStackChart = new Chart(csCtx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: bgColors,
        borderColor: '#ffffff',
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { color: '#0f172a' } } }
    }
  });
}

// ==============================================
// ROLE PORTAL RENDER ROUTINES
// ==============================================

// 1. Seller Portal Catalog View
function renderSellerCatalog() {
  const tbody = document.getElementById('tbody-seller-catalog');
  tbody.innerHTML = '';
  
  const catalog = KalpaDB.get('catalog').filter(item => item.sellerId === ctx.activeUserId);
  catalog.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${item.name}</strong></td>
      <td>${fmt(item.basePrice)}</td>
      <td>${fmt(item.partsCost)}</td>
      <td>${fmt(item.laborCost)}</td>
      <td>${item.stdCapacity} / week</td>
    `;
    tbody.appendChild(tr);
  });
}

// 2. Seller Portal Deals & Syndicates View
function renderSellerDeals() {
  // Sync options in Deal Creator forms
  const buyerSelect = document.getElementById('deal-buyer-select');
  const catalogSelect = document.getElementById('deal-catalog-select');
  
  if (buyerSelect) {
    buyerSelect.innerHTML = KalpaDB.get('users')
      .filter(u => u.role === 'buyer')
      .map(u => `<option value="${u.id}">${u.name} (${u.company})</option>`).join('');
  }
  
  if (catalogSelect) {
    catalogSelect.innerHTML = KalpaDB.get('catalog')
      .filter(c => c.sellerId === ctx.activeUserId)
      .map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }

  // Draw deals table
  const tbody = document.getElementById('tbody-seller-deals');
  if (tbody) {
    tbody.innerHTML = '';
    
    const contracts = KalpaDB.get('contracts').filter(con => con.sellerId === ctx.activeUserId);
    contracts.forEach(con => {
      const buyerObj = KalpaDB.findById('users', con.buyerId);
      const catalogObj = KalpaDB.findById('catalog', con.catalogId);
      const activeClass = ctx.activeDealId === con.id ? 'style="background:rgba(0, 242, 254, 0.08);"' : '';
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td ${activeClass}><strong>${con.id}</strong></td>
        <td ${activeClass}>${buyerObj ? buyerObj.name : 'Unknown'}</td>
        <td ${activeClass}>${catalogObj ? catalogObj.name : 'Unknown'}</td>
        <td ${activeClass}>${con.quantity}</td>
        <td ${activeClass}>${con.structure.toUpperCase()}</td>
        <td ${activeClass}>
          <span class="risk-indicator ${con.status === 'Syndicate_Funded' ? 'risk-low' : con.status === 'Buyer_Signed' ? 'risk-med' : 'risk-high'}">
            ${con.status.replace('_', ' ')}
          </span>
        </td>
        <td ${activeClass}>
          <button class="btn btn-primary btn-icon btn-select-deal" data-id="${con.id}"><i class="fa-solid fa-arrow-pointer"></i></button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    
    // Attach select click listeners
    document.querySelectorAll('.btn-select-deal').forEach(btn => {
      btn.onclick = () => {
        ctx.activeDealId = btn.getAttribute('data-id');
        syncActiveDealFields();
        runCalculations();
        showToast(`Selected contract: ${ctx.activeDealId}`);
      };
    });
  }

  // Render Syndicate management panel for selected deal
  const activeContract = KalpaDB.findById('contracts', ctx.activeDealId);
  const syndicatePanel = document.getElementById('panel-deal-syndicate');
  
  if (syndicatePanel) {
    if (activeContract && activeContract.sellerId === ctx.activeUserId) {
      syndicatePanel.style.display = 'block';
      document.getElementById('lbl-syndicate-title').innerHTML = `<i class="fa-solid fa-people-group"></i> Syndicate Manager: Contract ${activeContract.id}`;
      document.getElementById('lbl-syndicate-status').innerText = `Status: ${activeContract.status.replace('_', ' ')}`;
      
      // Draw bids table for this deal
      const bidsTable = document.getElementById('tbody-deal-bids');
      bidsTable.innerHTML = '';
      
      const bids = KalpaDB.get('bids').filter(b => b.contractId === activeContract.id);
      
      // Calculate dry run peak funding need
      const activeCatalog = KalpaDB.findById('catalog', activeContract.catalogId);
      const dryRun = runModel(activeContract, activeCatalog, bids, false);
      const peakNeed = dryRun.peakFundingNeed;
      const safetyBuffer = 50000;
      const requiredFunding = peakNeed + safetyBuffer;
      
      const committedCapital = bids.reduce((s, b) => s + b.allocation, 0);
      const coverage = requiredFunding > 0 ? (committedCapital / requiredFunding) * 100 : 100;
      
      let wacc = 0;
      if (committedCapital > 0) {
        let sum = 0;
        bids.forEach(b => {
          sum += b.allocation * (b.rate + (b.revShare ? b.revShare * 1.5 : 0));
        });
        wacc = sum / committedCapital;
      }
      
      document.getElementById('lbl-syn-deficit').innerText = fmt(requiredFunding);
      document.getElementById('lbl-syn-committed').innerText = fmt(committedCapital);
      document.getElementById('lbl-syn-wacc').innerText = `${wacc.toFixed(2)}%`;
      document.getElementById('lbl-syn-coverage').innerText = `${coverage.toFixed(0)}%`;
      
      bids.forEach(b => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${b.lenderName}</strong></td>
          <td>${b.type || 'Debt Credit'}</td>
          <td>${fmt(b.maxParticipation)}</td>
          <td>${b.rate}% ${b.revShare > 0 ? `+ ${b.revShare}% rev` : ''}</td>
          <td>${b.seniority}</td>
          <td>
            <input type="number" class="bid-allocation-input" data-id="${b.id}" value="${b.allocation}" max="${b.maxParticipation}" min="0" style="width:100px;">
          </td>
          <td>
            <span class="risk-indicator ${b.status === 'Accepted' ? 'risk-low' : 'risk-med'}">${b.status}</span>
          </td>
        `;
        bidsTable.appendChild(tr);
      });
      
      // Auto optimize button
      document.getElementById('btn-auto-optimize').onclick = () => {
        let allocated = 0;
        // Sort bids by rate ascending
        const sortedBids = [...bids].sort((a,b) => a.rate - b.rate);
        sortedBids.forEach(b => {
          if (allocated < requiredFunding) {
            const alloc = Math.min(b.maxParticipation, requiredFunding - allocated);
            b.allocation = alloc;
            b.status = 'Accepted';
            allocated += alloc;
          } else {
            b.allocation = 0;
            b.status = 'Pending';
          }
          KalpaDB.update('bids', b.id, b);
        });
        runCalculations();
        showToast('Allocations optimized for lowest interest cost!');
      };
      
      // Close syndicate button
      document.getElementById('btn-close-syndicate').onclick = () => {
        if (coverage < 100) {
          showToast('Error: Capital Stack coverage is below 100%!', 'danger');
          return;
        }
        
        activeContract.status = 'Syndicate_Funded';
        KalpaDB.update('contracts', activeContract.id, activeContract);
        
        // Update bid statuses
        bids.forEach(b => {
          if (b.allocation > 0) {
            b.status = 'Accepted';
          } else {
            b.status = 'Rejected';
          }
          KalpaDB.update('bids', b.id, b);
        });
        
        const sellerUser = KalpaDB.findById('users', activeContract.sellerId);
        
        // Add platform logs
        KalpaDB.insert('transactions', {
          id: 'tx-' + Date.now(),
          timestamp: new Date().toLocaleTimeString(),
          category: 'Syndicate Closed',
          source: 'KALPA Syndicate Board',
          recipient: sellerUser ? sellerUser.name : 'Seller',
          amount: committedCapital,
          memo: `Secured financing for contract ${activeContract.id}`
        });
        
        runCalculations();
        showToast('Syndicate closed and funded! Contract is now active.');
      };
      
      // Bind inline input allocation listeners
      document.querySelectorAll('.bid-allocation-input').forEach(input => {
        input.addEventListener('change', (e) => {
          const id = e.target.getAttribute('data-id');
          const val = parseFloat(e.target.value) || 0;
          const bidObj = bids.find(b => b.id === id);
          if (bidObj) {
            bidObj.allocation = Math.min(bidObj.maxParticipation, Math.max(0, val));
            bidObj.status = bidObj.allocation > 0 ? 'Accepted' : 'Pending';
            KalpaDB.update('bids', bidObj.id, bidObj);
            runCalculations();
          }
        });
      });
    } else {
      syndicatePanel.style.display = 'none';
    }
  }
}

// 3. Buyer Portal Browse View
function renderBuyerBrowse() {
  const container = document.getElementById('catalog-grid-buyer');
  if (!container) return;
  container.innerHTML = '';
  
  const catalog = KalpaDB.get('catalog');
  catalog.forEach(item => {
    const sellerObj = KalpaDB.findById('users', item.sellerId);
    const sellerName = sellerObj ? sellerObj.name : 'Unknown Seller';
    
    const card = document.createElement('div');
    card.className = 'catalog-card';
    card.innerHTML = `
      <div>
        <h4 class="catalog-card-title">${item.name}</h4>
        <div style="font-size:0.8rem; color:var(--accent-cyan); margin-bottom:8px; font-weight:600;"><i class="fa-solid fa-industry"></i> Mfg: ${sellerName}</div>
        <p class="catalog-card-desc">${item.description}</p>
        <div class="catalog-card-price">${fmt(item.basePrice)}</div>
      </div>
      <div>
        <ul style="margin: 0 0 16px 16px; font-size:0.8rem; color:var(--text-secondary)">
          <li>Mfg standard lead time: 12 weeks</li>
          <li>Est. monthly lease: ${fmt((item.basePrice * 1.15) / 60)}/mo</li>
        </ul>
        <button class="btn btn-primary btn-buyer-request" data-id="${item.id}" style="width:100%;">
          <i class="fa-solid fa-file-invoice"></i> Request Deal Proposal
        </button>
      </div>
    `;
    container.appendChild(card);
  });
  
  document.querySelectorAll('.btn-buyer-request').forEach(btn => {
    btn.addEventListener('click', () => {
      const catId = btn.getAttribute('data-id');
      const catalogObj = KalpaDB.findById('catalog', catId);
      
      const newContract = {
        id: 'con-' + Date.now(),
        sellerId: catalogObj.sellerId || 'usr-1',
        buyerId: ctx.activeUserId,
        catalogId: catId,
        quantity: 10,
        structure: 'opex',
        paymentTerms: 90,
        leaseMarkup: 15,
        warrantyReserve: catalogObj.warrantyReserve || 2000,
        supportRate: 250,
        deliveryRate: 5,
        status: 'Offered',
        createdAt: new Date().toISOString().split('T')[0]
      };
      
      KalpaDB.insert('contracts', newContract);
      ctx.activeDealId = newContract.id;
      switchTab('buyer-proposals');
      showToast('Request submitted! Seller will outline details.');
    });
  });
}

// 4. Buyer Portal Proposals View
function renderBuyerProposals() {
  const tbody = document.getElementById('tbody-buyer-proposals');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  const contracts = KalpaDB.get('contracts').filter(c => c.buyerId === ctx.activeUserId && (c.status === 'Offered' || c.status === 'Buyer_Signed'));
  contracts.forEach(con => {
    const seller = KalpaDB.findById('users', con.sellerId);
    const catalog = KalpaDB.findById('catalog', con.catalogId);
    const totalVal = con.quantity * catalog.basePrice;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${con.id}</strong></td>
      <td>${seller ? seller.name : 'Unknown'}</td>
      <td>${catalog ? catalog.name : 'Unknown'}</td>
      <td>${con.quantity} units</td>
      <td>${fmt(totalVal)}</td>
      <td>
        <button class="btn btn-primary btn-review-proposal" data-id="${con.id}">
          <i class="fa-solid fa-file-signature"></i> Review
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  document.querySelectorAll('.btn-review-proposal').forEach(btn => {
    btn.addEventListener('click', () => {
      const conId = btn.getAttribute('data-id');
      ctx.activeDealId = conId;
      renderProposalReviewPanel(conId);
    });
  });
}

function renderProposalReviewPanel(conId) {
  const con = KalpaDB.findById('contracts', conId);
  if (!con) return;
  const catalog = KalpaDB.findById('catalog', con.catalogId);
  const panel = document.getElementById('panel-proposal-review');
  if (!panel) return;
  
  panel.style.display = 'block';
  document.getElementById('lbl-proposal-review-title').innerText = `Review Terms: Proposal ${con.id}`;
  
  // Render structure comparative elements
  const updatePrices = () => {
    const markupCoeff = 1 + (con.leaseMarkup / 100);
    const totalVal = con.quantity * catalog.basePrice;
    
    if (con.structure === 'capex') {
      document.getElementById('lbl-buyer-upfront').innerText = fmt(totalVal);
      document.getElementById('lbl-buyer-monthly').innerText = '$0';
      document.getElementById('lbl-buyer-support').innerText = '$0';
    } else {
      document.getElementById('lbl-buyer-upfront').innerText = '$50,000 (Refundable Security)';
      document.getElementById('lbl-buyer-monthly').innerText = `${fmt((totalVal * markupCoeff) / 60)} / month`;
      document.getElementById('lbl-buyer-support').innerText = `${fmt(con.quantity * con.supportRate)} / month`;
    }
  };
  
  updatePrices();
  
  // Bind buyer opex/capex toggle click
  const toggles = document.querySelectorAll('#buyer-comm-toggle .toggle-option');
  toggles.forEach(o => {
    if (o.getAttribute('data-value') === con.structure) {
      o.classList.add('active');
    } else {
      o.classList.remove('active');
    }
    
    o.onclick = () => {
      toggles.forEach(x => x.classList.remove('active'));
      o.classList.add('active');
      con.structure = o.getAttribute('data-value');
      KalpaDB.update('contracts', con.id, con);
      updatePrices();
    };
  });
  
  // If already signed, disable sign button
  const approveBtn = document.getElementById('btn-buyer-approve');
  if (con.status === 'Buyer_Signed') {
    approveBtn.innerText = 'Contract Signed & Awaiting Syndicate';
    approveBtn.disabled = true;
  } else {
    approveBtn.innerText = 'Sign and Approve Contract';
    approveBtn.disabled = false;
  }
}

// 5. Buyer Portal Active Leases View
function renderBuyerLeases() {
  const tbody = document.getElementById('tbody-buyer-leases');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  const contracts = KalpaDB.get('contracts').filter(c => c.buyerId === ctx.activeUserId && c.status === 'Syndicate_Funded');
  contracts.forEach(con => {
    const seller = KalpaDB.findById('users', con.sellerId);
    const catalog = KalpaDB.findById('catalog', con.catalogId);
    const markupCoeff = 1 + (con.leaseMarkup / 100);
    const monthlyAmt = con.structure === 'opex' ? (catalog.basePrice * con.quantity * markupCoeff) / 60 : 0;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${con.id}</strong></td>
      <td>${seller ? seller.name : 'Unknown'}</td>
      <td>${catalog ? catalog.name : 'Unknown'}</td>
      <td>${con.quantity} units</td>
      <td>${con.structure.toUpperCase()}</td>
      <td>${monthlyAmt > 0 ? fmt(monthlyAmt) + '/mo' : 'Fully Paid'}</td>
      <td><span class="risk-indicator risk-low">Active</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// 6. Lender Portal Bidding Opportunities View
function renderLenderOpportunities() {
  const tbody = document.getElementById('tbody-lender-opportunities');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  const contracts = KalpaDB.get('contracts').filter(c => c.status === 'Buyer_Signed');
  contracts.forEach(con => {
    const buyer = KalpaDB.findById('users', con.buyerId);
    const catalog = KalpaDB.findById('catalog', con.catalogId);
    const valuation = con.quantity * catalog.basePrice;
    
    // Dry run peak funding need
    const bids = KalpaDB.get('bids').filter(b => b.contractId === con.id);
    const dryRun = runModel(con, catalog, bids, false);
    const deficitNeeded = dryRun.peakFundingNeed + 50000;
    
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${con.id}</strong></td>
      <td>${buyer ? buyer.name : 'Unknown'}</td>
      <td>${catalog ? catalog.name : 'Unknown'}</td>
      <td>${fmt(valuation)}</td>
      <td>${fmt(deficitNeeded)}</td>
      <td>
        <button class="btn btn-primary btn-lender-bid-select" data-id="${con.id}">
          <i class="fa-solid fa-gavel"></i> Struct Bids
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  
  document.querySelectorAll('.btn-lender-bid-select').forEach(btn => {
    btn.onclick = () => {
      const conId = btn.getAttribute('data-id');
      ctx.activeDealId = conId;
      
      const panel = document.getElementById('panel-lender-bid-submit');
      if (panel) {
        panel.style.display = 'block';
        document.getElementById('lbl-bid-submit-title').innerText = `Finance Proposal: Contract ${conId}`;
      }
    };
  });
}

// 7. Lender Portfolio View
function renderLenderPortfolio() {
  const tbody = document.getElementById('tbody-lender-portfolio');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  const bids = KalpaDB.get('bids').filter(b => b.lenderId === ctx.activeUserId && b.status === 'Accepted');
  
  let totalInvested = 0;
  bids.forEach(b => {
    const con = KalpaDB.findById('contracts', b.contractId);
    if (con && con.status === 'Syndicate_Funded') {
      const borrower = KalpaDB.findById('users', con.buyerId);
      totalInvested += b.allocation;
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${b.contractId}</strong></td>
        <td>${borrower ? borrower.name : 'Unknown'}</td>
        <td>${fmt(b.allocation)}</td>
        <td>${b.rate}%</td>
        <td>${b.repayment}</td>
        <td><span class="risk-indicator risk-low">${b.seniority}</span></td>
      `;
      tbody.appendChild(tr);
    }
  });
  
  // Render lender Portfolio donut allocation chart
  const lpCtxEl = document.getElementById('lenderPortfolioChart');
  if (lpCtxEl) {
    const lpCtx = lpCtxEl.getContext('2d');
    if (lenderPortfolioChart) lenderPortfolioChart.destroy();
    
    const labels = bids.map(b => `Deal: ${b.contractId}`);
    const data = bids.map(b => b.allocation);
    const colors = ['rgba(0, 242, 254, 0.7)', 'rgba(127, 0, 255, 0.7)', 'rgba(225, 0, 255, 0.7)'];
    
    if (labels.length === 0) {
      labels.push('No Active Placements');
      data.push(1);
      colors.push('rgba(15, 23, 42, 0.05)');
    }
    
    lenderPortfolioChart = new Chart(lpCtx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          backgroundColor: colors,
          borderColor: '#ffffff',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#0f172a' } } }
      }
    });
  }
}

// 8. Admin Registry View
function renderAdminRegistry() {
  const tbody = document.getElementById('tbody-admin-registry');
  tbody.innerHTML = '';
  
  const users = KalpaDB.get('users');
  users.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${u.name}</strong></td>
      <td><span class="risk-indicator ${u.role === 'admin' ? 'risk-high' : u.role === 'lender' ? 'risk-med' : 'risk-low'}">${u.role.toUpperCase()}</span></td>
      <td>${u.company}</td>
      <td>${fmt(u.balance)}</td>
    `;
    tbody.appendChild(tr);
  });
}

// 9. Admin Transaction Ledger Log View
function renderAdminLedger() {
  const tbody = document.getElementById('tbody-admin-ledger');
  tbody.innerHTML = '';
  
  const txs = KalpaDB.get('transactions');
  
  if (txs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted)">No clearing transactions recorded yet.</td></tr>`;
    return;
  }
  
  txs.reverse().forEach(tx => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${tx.timestamp}</td>
      <td><strong>${tx.id}</strong></td>
      <td>${tx.category}</td>
      <td>${tx.source}</td>
      <td>${tx.recipient}</td>
      <td>${tx.amount > 0 ? fmt(tx.amount) : '-'}</td>
    `;
    tbody.appendChild(tr);
  });
}

// Helper Toast Notifications
function showToast(msg, type = 'success') {
  const toast = document.createElement('div');
  toast.innerText = msg;
  toast.style.position = 'fixed';
  toast.style.bottom = '30px';
  toast.style.right = '30px';
  toast.style.background = type === 'danger' ? 'var(--danger)' : 'var(--gradient-primary)';
  toast.style.color = '#080c14';
  toast.style.padding = '12px 24px';
  toast.style.borderRadius = '8px';
  toast.style.boxShadow = '0 10px 25px rgba(0, 0, 0, 0.5)';
  toast.style.fontSize = '0.9rem';
  toast.style.fontWeight = '600';
  toast.style.zIndex = '1000';
  toast.style.transition = 'opacity 0.3s ease';
  
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ==============================================
// ROADMAP FUTURE PHASES INTERACTIVE PROTOYPES
// ==============================================

function initRoadmapDemo() {
  const slider = document.getElementById('slider-telemetry-usage');
  if (slider) {
    slider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      updateTelemetryUI(val);
    });
  }

  // Bind legal document reviewer buttons
  document.body.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-view-doc');
    if (btn) {
      e.preventDefault();
      const docType = btn.getAttribute('data-doc');
      openLegalDocModal(docType);
    }
  });

  // Modal close trigger
  const btnCloseModal = document.getElementById('btn-close-doc-modal');
  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', () => {
      const modal = document.getElementById('modal-legal-doc');
      if (modal) modal.style.display = 'none';
    });
  }

  // Outside click to close modal
  const modal = document.getElementById('modal-legal-doc');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.style.display = 'none';
      }
    });
  }

  // Download PDF Mock button
  const btnDownloadPdf = document.getElementById('btn-download-doc-mock');
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener('click', () => {
      showToast('Downloading dynamically compiled PDF template...');
    });
  }

  // Smart Contract sign button
  const btnSignDoc = document.getElementById('btn-sign-doc-mock');
  if (btnSignDoc) {
    btnSignDoc.addEventListener('click', () => {
      showToast('Smart contract signed and validated on ledger!', 'success');
      const modal = document.getElementById('modal-legal-doc');
      if (modal) modal.style.display = 'none';
    });
  }

  // Escrow simulation collection trigger
  const btnSimulateEscrow = document.getElementById('btn-simulate-escrow');
  if (btnSimulateEscrow) {
    btnSimulateEscrow.addEventListener('click', () => {
      runEscrowPaymentSimulation();
    });
  }
}

function updateTelemetryUI(val) {
  const lblValue = document.getElementById('lbl-telemetry-usage-value');
  const valFailure = document.getElementById('val-telemetry-failure-risk');
  const valResidual = document.getElementById('val-telemetry-residual-value');
  
  const valOdo = document.getElementById('val-telemetry-odometer');
  const valBat = document.getElementById('val-telemetry-battery');
  const valTemp = document.getElementById('val-telemetry-temp');

  if (!lblValue || !valFailure || !valResidual) return;

  // Text label update
  if (val < 40) {
    lblValue.innerText = `Low Workload (${val}%)`;
    lblValue.style.color = 'var(--success)';
  } else if (val < 80) {
    lblValue.innerText = `Standard Usage (${val}%)`;
    lblValue.style.color = 'var(--accent-cyan)';
  } else {
    lblValue.innerText = `Heavy Workload (${val}%)`;
    lblValue.style.color = 'var(--warning)';
  }

  // Math models
  const failurePct = (val * val / 2000);
  const failureRisk = failurePct.toFixed(1) + '%';
  let failureColor = 'var(--success)';
  let failureStatus = ' (Safe)';
  if (failurePct > 3) {
    failureColor = 'var(--warning)';
    failureStatus = ' (Caution)';
  }
  if (failurePct > 6) {
    failureColor = 'var(--danger)';
    failureStatus = ' (Critical)';
  }
  valFailure.innerHTML = `<span style="color:${failureColor}">${failureRisk}</span><span style="font-size:0.8rem; font-weight: normal; color:var(--text-secondary)">${failureStatus}</span>`;

  // Residual Value
  let contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) {
    const contracts = KalpaDB.get('contracts');
    if (contracts.length > 0) contract = contracts[0];
  }
  const catalog = contract ? KalpaDB.findById('catalog', contract.catalogId) : null;
  const basePrice = catalog ? catalog.basePrice : 45000;
  
  const residualPercent = 95 - (val * 0.22);
  const residualVal = basePrice * (residualPercent / 100);
  
  valResidual.innerHTML = `${fmt(residualVal)} <span style="font-size:0.8rem; font-weight: normal; color:var(--text-secondary)">(${residualPercent.toFixed(1)}% base)</span>`;

  // Sensors mock
  if (valOdo) valOdo.innerText = `${Math.round(1482 * (val / 60)).toLocaleString()} km`;
  if (valBat) valBat.innerText = `${Math.round(100 - (val / 10))}% Health`;
  if (valTemp) {
    const tempNum = Math.round(32 + (val * 0.22));
    valTemp.innerText = `${tempNum}°C`;
    valTemp.style.color = tempNum > 50 ? 'var(--danger)' : tempNum > 43 ? 'var(--warning)' : 'var(--success)';
  }
}

function renderRoadmapDemo() {
  let contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) {
    const contracts = KalpaDB.get('contracts');
    if (contracts.length > 0) {
      contract = contracts[0];
      ctx.activeDealId = contract.id;
    }
  }

  const lblDealId = document.getElementById('lbl-roadmap-active-deal-id');
  if (lblDealId && contract) {
    lblDealId.innerText = contract.id;
  }

  if (!contract) {
    const flowsContainer = document.getElementById('container-split-flows');
    if (flowsContainer) {
      flowsContainer.innerHTML = '<div style="color:var(--text-muted); font-size:0.85rem;">No active deal to clear.</div>';
    }
    return;
  }

  const buyerUser = KalpaDB.findById('users', contract.buyerId);
  const sellerUser = KalpaDB.findById('users', contract.sellerId);
  const catalog = KalpaDB.findById('catalog', contract.catalogId);
  const bids = KalpaDB.get('bids').filter(b => b.contractId === contract.id && b.allocation > 0);

  const buyerName = buyerUser ? buyerUser.name : 'Unknown Buyer';
  const sellerName = sellerUser ? sellerUser.name : 'Unknown Seller';
  const catalogName = catalog ? catalog.name : 'Equipment';
  const basePrice = catalog ? catalog.basePrice : 50000;
  const quantity = contract.quantity;
  const totalVal = quantity * basePrice;
  
  // Model payments
  const leaseMarkup = contract.leaseMarkup || 15;
  const monthlyLease = (totalVal * (1 + leaseMarkup/100)) / 60;
  const monthlySupport = (contract.supportRate || 250) * quantity;
  const rentDue = monthlyLease + monthlySupport;

  // Set Rent invoicing labels
  const valPayer = document.getElementById('val-roadmap-payer');
  const valRent = document.getElementById('val-roadmap-rent');
  const valSupport = document.getElementById('val-roadmap-support');

  if (valPayer) valPayer.innerText = buyerName;
  if (valRent) valRent.innerText = fmt(monthlyLease);
  if (valSupport) valSupport.innerText = fmt(monthlySupport);

  // Compute waterfall splits
  const splits = [];
  let remainingRent = monthlyLease;

  // 1. Kalpa Fee (1%)
  const kalpaFee = monthlyLease * 0.01;
  remainingRent -= kalpaFee;
  splits.push({
    name: 'KALPA Platform Fee (1%)',
    role: 'platform',
    amount: kalpaFee,
    targetId: 'admin'
  });

  // 2. Debt Service Splits by seniority
  const sortedBids = [...bids].sort((x, y) => {
    const priority = (s) => s === 'Senior' ? 1 : s === 'Mezzanine' ? 2 : 3;
    return priority(x.seniority) - priority(y.seniority);
  });

  sortedBids.forEach(b => {
    const monthlyRate = (b.rate / 100) / 12;
    const interest = b.allocation * monthlyRate;
    let principal = b.repayment === 'Balloon' ? 0 : (b.allocation / b.term);
    if (b.repayment === 'Quarterly') principal = (b.allocation / b.term); // monthly share proxy
    
    let due = interest + principal;
    if (b.repayment === 'Revenue Linked') {
      due = rentDue * (b.revShare / 100);
    }
    
    const payout = Math.min(remainingRent, due);
    remainingRent -= payout;
    
    splits.push({
      name: `${b.lenderName} (${b.seniority} Repayment)`,
      role: 'lender',
      amount: payout,
      targetId: b.lenderId
    });
  });

  // 3. Seller Residual Payout (Remaining lease cash + support surcharge)
  const sellerPayout = remainingRent + monthlySupport;
  splits.push({
    name: `${sellerName} (Manufacturer residual + support)`,
    role: 'seller',
    amount: sellerPayout,
    targetId: contract.sellerId
  });

  // Render splits
  const flowsContainer = document.getElementById('container-split-flows');
  if (flowsContainer) {
    flowsContainer.innerHTML = '';
    splits.forEach(s => {
      if (s.amount > 0) {
        const item = document.createElement('div');
        item.className = 'split-flow-item';
        item.innerHTML = `
          <span><i class="fa-solid fa-arrow-right" style="color:var(--accent-cyan); margin-right:8px;"></i> ${s.name}</span>
          <strong style="color:var(--success);">${fmt(s.amount)}</strong>
        `;
        flowsContainer.appendChild(item);
      }
    });
  }

  // Update slider sensors based on current slider setting
  const slider = document.getElementById('slider-telemetry-usage');
  if (slider) {
    updateTelemetryUI(parseFloat(slider.value));
  }
}

function openLegalDocModal(docType) {
  let contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) {
    const contracts = KalpaDB.get('contracts');
    if (contracts.length > 0) contract = contracts[0];
  }

  if (!contract) {
    showToast('No active deal selected to compile document.', 'danger');
    return;
  }

  const buyerUser = KalpaDB.findById('users', contract.buyerId);
  const sellerUser = KalpaDB.findById('users', contract.sellerId);
  const catalog = KalpaDB.findById('catalog', contract.catalogId);
  const bids = KalpaDB.get('bids').filter(b => b.contractId === contract.id && b.allocation > 0);

  const buyerName = buyerUser ? buyerUser.name : 'Unknown Buyer';
  const buyerCompany = buyerUser ? buyerUser.company : 'Buyer Corp';
  const sellerName = sellerUser ? sellerUser.name : 'Unknown Seller';
  const sellerCompany = sellerUser ? sellerUser.company : 'Seller Corp';
  const catalogName = catalog ? catalog.name : 'Equipment';
  const basePrice = catalog ? catalog.basePrice : 50000;
  const qty = contract.quantity;
  const totalVal = qty * basePrice;
  const markup = contract.leaseMarkup || 15;
  const monthlyLease = (totalVal * (1 + markup/100)) / 60;
  const monthlySupport = (contract.supportRate || 250) * qty;

  const modal = document.getElementById('modal-legal-doc');
  const title = document.getElementById('lbl-modal-doc-title');
  const body = document.getElementById('txt-modal-doc-body');

  if (!modal || !title || !body) return;

  let docTitle = '';
  let docBody = '';

  if (docType === 'lease') {
    docTitle = 'Master Lease Agreement (Dynamic Template)';
    docBody = `MASTER LEASE AGREEMENT
======================
This Master Lease Agreement ("Agreement") is dated as of 2026-07-04, by and between:

LESSOR: ${sellerName} (Brand: ${sellerCompany})
LESSEE: ${buyerName} (Brand: ${buyerCompany})

1. LEASED EQUIPMENT
Lessor hereby leases to Lessee, and Lessee hereby leases from Lessor, the following equipment:
Asset Type: ${catalogName}
Quantity: ${qty} Units
Base Unit Price: ${fmt(basePrice)}
Total Base Asset Valuation: ${fmt(totalVal)}

2. COMMERCIAL TERMS
Payment Structure: OPEX - Lease Operations
Lease Markup Rate: ${markup}%
Monthly Rent Payout: ${fmt(monthlyLease)} / month
Monthly Support Surcharge: ${fmt(monthlySupport)} / month
Repayment terms: Net ${contract.paymentTerms} days

3. COMPLIANCE & TELEMETRY
Lessee agrees to maintain active telematics connectivity on all leased assets. Live operational data including cycle rates, battery status, and operating temperature will be routed directly to the Kalpa Platform for underwriting and preventive maintenance risk monitoring.

IN WITNESS WHEREOF, the parties hereto have executed this Agreement as of the date first written.

Lessor Representative: _______________________
Lessee Representative: _______________________
`;
  } 
  else if (docType === 'credit') {
    docTitle = 'Syndicate Credit Agreement (Dynamic Template)';
    
    let lendersList = bids.map(b => `- ${b.lenderName}: ${fmt(b.allocation)} (Rate: ${b.rate}%, Priority: ${b.seniority})`).join('\n');
    if (bids.length === 0) lendersList = '- No Lenders Allocated (Project is fully unfinanced / self-funded)';

    // Compute WACC
    const totalCommitted = bids.reduce((s,b) => s + b.allocation, 0);
    let wacc = 0;
    if (totalCommitted > 0) {
      let sum = 0;
      bids.forEach(b => {
        sum += b.allocation * (b.rate + (b.revShare ? b.revShare * 1.5 : 0));
      });
      wacc = sum / totalCommitted;
    }

    docTitle = 'Syndicate Credit Agreement (Dynamic Template)';
    docBody = `SYNDICATE CREDIT AGREEMENT
==========================
This Credit Facility Agreement is entered into as of 2026-07-04, by and among:

BORROWER: ${sellerName}
LENDERS:
${lendersList}
ARRANGER & AGENT: KALPA Inc.

1. THE FACILITY
The Lenders agree to extend credit in the form of a Project Financing Stack to Borrower to finance the manufacture and deployment of ${qty} units of ${catalogName} under contract with ${buyerName}.

Total Project Asset Valuation: ${fmt(totalVal)}
Total Syndicate Capital Outlay: ${fmt(totalCommitted)}
Blended Weighted Average Cost of Capital (WACC): ${wacc.toFixed(2)}%

2. SECURITY & REPAYMENT WATERFALL
All rental cash flows collected from the Lessee shall be routed directly to the Kalpa Platform Escrow clearing account and distributed according to the Waterfall rules:
- First Priority: Senior Lenders (interest + principal repayments)
- Second Priority: Mezzanine Lenders
- Third Priority: Subordinated / Revenue-Share Investors
- Fourth Priority: Borrower (Residual cash sweep)

Arranger Signature: KALPA Inc.
Lenders Signatures: [Multi-Signature Cryptographic Ledger Certified]
`;
  } 
  else if (docType === 'intercreditor') {
    const seniorLenders = bids.filter(b => b.seniority === 'Senior').map(b => b.lenderName).join(', ') || 'None';
    const mezzLenders = bids.filter(b => b.seniority === 'Mezzanine').map(b => b.lenderName).join(', ') || 'None';
    const subLenders = bids.filter(b => b.seniority === 'Subordinated' || b.repayment === 'Revenue Linked').map(b => b.lenderName).join(', ') || 'None';

    docTitle = 'Intercreditor Deed (Dynamic Template)';
    docBody = `INTERCREDITOR DEED
==================
This Intercreditor Deed is dated as of 2026-07-04, by and among:

SENIOR CREDITOR(S): ${seniorLenders}
MEZZANINE CREDITOR(S): ${mezzLenders}
SUBORDINATED CREDITOR(S): ${subLenders}
DEBTOR / BORROWER: ${sellerName}
SECURITY AGENT: KALPA Inc.

1. PRIORITY OF DEBT
The Creditors agree that the Debt owed by the Debtor under the Syndicate Credit Agreement shall rank in priority and security in the following order:
- FIRST: Senior Creditor debt up to its full facility limit plus accrued interest.
- SECOND: Mezzanine Creditor debt.
- THIRD: Subordinated / Revenue-Linked debt.

2. WATERFALL CLEARING RULE
The Security Agent (Kalpa) is authorized to collect all project revenues and clear payments in compliance with the priority ranking. No payment shall be made to junior creditors if a default or interest breach exists on senior facilities.

3. ENFORCEMENT & ASSET RECOVERY
In the event of Debtor insolvency or Buyer contract default, the Security Agent shall coordinate repossession and redeployment. Senior Creditors shall have first priority claim over all asset liquidation and re-lease proceeds.

Security Agent: KALPA Inc.
`;
  }

  title.innerText = docTitle;
  body.innerText = docBody;
  modal.style.display = 'flex';
}

function runEscrowPaymentSimulation() {
  let contract = KalpaDB.findById('contracts', ctx.activeDealId);
  if (!contract) {
    const contracts = KalpaDB.get('contracts');
    if (contracts.length > 0) contract = contracts[0];
  }

  if (!contract) {
    showToast('No active deal selected to clear payment.', 'danger');
    return;
  }

  const buyerUser = KalpaDB.findById('users', contract.buyerId);
  const sellerUser = KalpaDB.findById('users', contract.sellerId);
  const catalog = KalpaDB.findById('catalog', contract.catalogId);
  const bids = KalpaDB.get('bids').filter(b => b.contractId === contract.id && b.allocation > 0);

  if (!buyerUser || !sellerUser || !catalog) {
    showToast('Error loading deal counterparties from database.', 'danger');
    return;
  }

  const basePrice = catalog.basePrice;
  const qty = contract.quantity;
  const totalVal = qty * basePrice;
  const markup = contract.leaseMarkup || 15;
  const monthlyLease = (totalVal * (1 + markup/100)) / 60;
  const monthlySupport = (contract.supportRate || 250) * qty;
  const rentDue = monthlyLease + monthlySupport;

  if (buyerUser.balance < rentDue) {
    showToast(`Insufficient balance! ${buyerUser.name} clearing account has ${fmt(buyerUser.balance)}, rent is ${fmt(rentDue)}.`, 'danger');
    return;
  }

  // Deduct from Buyer
  buyerUser.balance -= rentDue;
  KalpaDB.update('users', buyerUser.id, buyerUser);

  // Compute splits
  const splits = [];
  let remainingRent = monthlyLease;

  // 1. Kalpa Fee (1%)
  const kalpaFee = monthlyLease * 0.01;
  remainingRent -= kalpaFee;
  splits.push({
    name: 'KALPA Platform Fee (1%)',
    amount: kalpaFee,
    targetId: 'admin'
  });

  // 2. Debt Service Splits by seniority
  const sortedBids = [...bids].sort((x, y) => {
    const priority = (s) => s === 'Senior' ? 1 : s === 'Mezzanine' ? 2 : 3;
    return priority(x.seniority) - priority(y.seniority);
  });

  sortedBids.forEach(b => {
    const monthlyRate = (b.rate / 100) / 12;
    const interest = b.allocation * monthlyRate;
    let principal = b.repayment === 'Balloon' ? 0 : (b.allocation / b.term);
    if (b.repayment === 'Quarterly') principal = (b.allocation / b.term); // monthly share proxy
    
    let due = interest + principal;
    if (b.repayment === 'Revenue Linked') {
      due = rentDue * (b.revShare / 100);
    }
    
    const payout = Math.min(remainingRent, due);
    remainingRent -= payout;
    
    splits.push({
      name: b.lenderName,
      amount: payout,
      targetId: b.lenderId
    });
  });

  // 3. Seller Residual Payout
  const sellerPayout = remainingRent + monthlySupport;
  splits.push({
    name: sellerUser.name,
    amount: sellerPayout,
    targetId: contract.sellerId
  });

  // Pay counterparties
  splits.forEach(s => {
    if (s.amount > 0 && s.targetId !== 'admin') {
      const receiver = KalpaDB.findById('users', s.targetId);
      if (receiver) {
        receiver.balance += s.amount;
        KalpaDB.update('users', receiver.id, receiver);
      }
    }
  });

  // Insert ledger transaction details
  // 1. Buyer payment outflow
  const escrowTxId = 'tx-' + Date.now();
  KalpaDB.insert('transactions', {
    id: escrowTxId,
    timestamp: new Date().toLocaleTimeString(),
    category: 'Rent Collection',
    source: buyerUser.name,
    recipient: 'KALPA Escrow Account',
    amount: rentDue,
    memo: `Collected monthly lease payment on contract ${contract.id}`
  });

  // 2. Waterfall outflows
  splits.forEach((s, idx) => {
    if (s.amount > 0) {
      KalpaDB.insert('transactions', {
        id: 'tx-' + (Date.now() + idx + 1),
        timestamp: new Date().toLocaleTimeString(),
        category: 'Waterfall Outflow',
        source: 'KALPA Escrow Account',
        recipient: s.name,
        amount: s.amount,
        memo: `Waterfall distribution on contract ${contract.id}`
      });
    }
  });

  // Refresh UI
  updateTopbarProfile();
  renderRoadmapDemo();
  showToast(`Lease payment cleared. Split distributions processed!`, 'success');
}
