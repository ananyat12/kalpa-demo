// LocalStorage database management for KALPA Inc. Portal
class KalpaDB {
  static get(key) {
    const data = localStorage.getItem(`kalpa_${key}`);
    return data ? JSON.parse(data) : [];
  }

  static save(key, data) {
    localStorage.setItem(`kalpa_${key}`, JSON.stringify(data));
  }

  static findById(key, id) {
    const items = this.get(key);
    return items.find(item => item.id === id);
  }

  static insert(key, item) {
    const items = this.get(key);
    items.push(item);
    this.save(key, items);
    return item;
  }

  static update(key, id, updates) {
    const items = this.get(key);
    const index = items.findIndex(item => item.id === id);
    if (index !== -1) {
      items[index] = { ...items[index], ...updates };
      this.save(key, items);
      return items[index];
    }
    return null;
  }

  static delete(key, id) {
    let items = this.get(key);
    items = items.filter(item => item.id !== id);
    this.save(key, items);
  }

  static init() {
    // Clear cache if reset parameter exists (optional)
    if (!localStorage.getItem('kalpa_seeded_v2')) {
      // 1. Users registry
      this.save('users', [
        { id: 'usr-1', name: 'Atlas Robotics', role: 'seller', company: 'Atlas Inc.', balance: 250000 },
        { id: 'usr-6', name: 'Orion Industrial Systems', role: 'seller', company: 'Orion Systems', balance: 180000 },
        { id: 'usr-2', name: 'Global Logistics Corp', role: 'buyer', company: 'GLC Ltd.', balance: 500000 },
        { id: 'usr-7', name: 'Prime Warehousing Group', role: 'buyer', company: 'Prime Ltd.', balance: 420000 },
        { id: 'usr-3', name: 'Bank A', role: 'lender', company: 'Bank A Group', balance: 5000000 },
        { id: 'usr-4', name: 'Fund B', role: 'lender', company: 'Fund B Capital', balance: 2000000 },
        { id: 'usr-5', name: 'Investor C', role: 'lender', company: 'Investor C Partners', balance: 1000000 }
      ]);

      // 2. Equipment Catalog
      this.save('catalog', [
        {
          id: 'cat-1',
          sellerId: 'usr-1',
          name: 'Warehouse Autonomous Mobile Robot (AMR)',
          basePrice: 45000,
          partsCost: 14000,
          laborCost: 8000,
          overheadCost: 4000,
          shippingCost: 1500,
          warrantyReserve: 2000,
          stdCapacity: 2,
          overtimeCapacity: 4,
          overtimePremium: 5000,
          description: 'Autonomous logistics carrier for pallet and shelf hauling.'
        },
        {
          id: 'cat-2',
          sellerId: 'usr-1',
          name: 'Heavy Payload Assembly Arm',
          basePrice: 85000,
          partsCost: 28000,
          laborCost: 15000,
          overheadCost: 8000,
          shippingCost: 3000,
          warrantyReserve: 4000,
          stdCapacity: 1,
          overtimeCapacity: 2,
          overtimePremium: 10000,
          description: 'High-precision manufacturing articulated robotic arm.'
        },
        {
          id: 'cat-3',
          sellerId: 'usr-6',
          name: 'Precision Welding Cobot',
          basePrice: 62000,
          partsCost: 20000,
          laborCost: 11000,
          overheadCost: 6000,
          shippingCost: 2000,
          warrantyReserve: 3000,
          stdCapacity: 3,
          overtimeCapacity: 5,
          overtimePremium: 6000,
          description: 'Collaborative robot for automotive welding and assembly.'
        }
      ]);

      // 3. Initial Contracts
      this.save('contracts', [
        {
          id: 'con-1',
          sellerId: 'usr-1',
          buyerId: 'usr-2',
          catalogId: 'cat-1',
          quantity: 40,
          structure: 'opex',
          paymentTerms: 90,
          leaseMarkup: 15,
          warrantyReserve: 2000,
          supportRate: 250,
          deliveryRate: 10,
          status: 'Offered',
          createdAt: '2026-07-03'
        },
        {
          id: 'con-2',
          sellerId: 'usr-6',
          buyerId: 'usr-7',
          catalogId: 'cat-3',
          quantity: 15,
          structure: 'capex',
          paymentTerms: 60,
          leaseMarkup: 15,
          warrantyReserve: 3000,
          supportRate: 250,
          deliveryRate: 5,
          status: 'Offered',
          createdAt: '2026-07-03'
        }
      ]);

      // 4. Initial Lender Bids
      this.save('bids', [
        {
          id: 'bid-1',
          contractId: 'con-1',
          lenderId: 'usr-3',
          lenderName: 'Bank A',
          maxParticipation: 500000,
          rate: 10.0,
          revShare: 0,
          term: 36,
          repayment: 'Quarterly',
          seniority: 'Senior',
          status: 'Pending',
          allocation: 500000
        },
        {
          id: 'bid-2',
          contractId: 'con-1',
          lenderId: 'usr-4',
          lenderName: 'Fund B',
          maxParticipation: 250000,
          rate: 20.0,
          revShare: 0,
          term: 12,
          repayment: 'Balloon',
          seniority: 'Mezzanine',
          status: 'Pending',
          allocation: 250000
        },
        {
          id: 'bid-3',
          contractId: 'con-1',
          lenderId: 'usr-5',
          lenderName: 'Investor C',
          maxParticipation: 250000,
          rate: 5.0,
          revShare: 5.0,
          term: 60,
          repayment: 'Revenue Linked',
          seniority: 'Subordinated',
          status: 'Pending',
          allocation: 250000
        }
      ]);

      // 5. Transaction log
      this.save('transactions', []);

      localStorage.setItem('kalpa_seeded_v2', 'true');
    }
  }
}

// Auto init on import
KalpaDB.init();
