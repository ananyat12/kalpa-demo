# Project Walkthrough - Multi-Entity Marketplace & Portal

This walkthrough documents the completed implementation of the **KALPA Inc. Multi-User Marketplace & Portal**. The application has been scaled to support multi-tenancy where multiple Sellers, Buyers, and Lenders can interact in a shared simulated sandbox, storing all state inside the browser's `localStorage` cache.

---

## 1. Components Modified

* **[storage.js](file:///c:/Users/User/OneDrive/Documents/Ananya/kalpa/storage.js)**: Upgraded with new seed structures:
  * Seeded multiple entities per role:
    * **Sellers**: `usr-1` (Atlas Robotics) and `usr-6` (Orion Industrial Systems).
    * **Buyers**: `usr-2` (Global Logistics Corp) and `usr-7` (Prime Warehousing Group).
    * **Lenders**: `usr-3` (Bank A), `usr-4` (Fund B), and `usr-5` (Investor C).
  * Associated a `sellerId` field with all equipment catalog items to isolate manufacturer catalog listings.
  * Incremented database seed namespace to `kalpa_seeded_v2` to force cache reset and update client databases instantly.
* **[index.html](file:///c:/Users/User/OneDrive/Documents/Ananya/kalpa/index.html)**:
  * Replaced the static `#role-selector` dropdown with a dynamically populated `#user-selector` dropdown.
  * Added an active user profile widget showing the selected company's name and its current clearing account balance.
* **[style.css](file:///c:/Users/User/OneDrive/Documents/Ananya/kalpa/style.css)**:
  * Added styling for the top bar's active user profile card to match the premium, dark-glassmorphism aesthetic.
* **[app.js](file:///c:/Users/User/OneDrive/Documents/Ananya/kalpa/app.js)**:
  * Introduced tenant-aware logic. When a user switches:
    * `ctx.activeUserId` updates to the selected user's ID.
    * Navigation links, body class, and dashboard tabs adjust automatically.
    * Table outputs are filtered:
      * **Seller Portal**: Catalog items, contracts list, and target buyers are filtered to only show items belonging to the active seller.
      * **Buyer Portal**: Browse catalog annotates manufacturer names; contract creation automatically routes to the item's seller; proposals/leases lists filter by `buyerId === ctx.activeUserId`.
      * **Lender Portal**: Bidding logs the active lender ID; active facilities portfolio and asset return distribution chart update to show only the active lender's investments.
      * **Admin Portal**: Creating new users dynamically updates the topbar dropdown instantly.

---

## 2. Interactive Testing Walkthrough

Follow these steps in your browser to experience the multi-entity flow:

1. **Open the Site**: Open **[index.html](file:///c:/Users/User/OneDrive/Documents/Ananya/kalpa/index.html)** in your browser. Click **Reset Portal** to load the clean multi-user database seed.
2. **Observe Seller Catalog Isolation**:
   * Switch to **Seller: Orion Industrial Systems** (via topbar dropdown). Note the topbar balance widget updates to Orion's balance (`$180,000`).
   * Go to **Manage Catalog**. Observe only Orion's product (*Precision Welding Cobot*) is shown.
   * Switch to **Seller: Atlas Robotics**. Observe their catalog lists *Warehouse Autonomous Mobile Robot (AMR)* and *Heavy Payload Assembly Arm*.
3. **Trigger a Deal Proposal**:
   * Switch to **Buyer: Prime Warehousing Group**. Go to **Browse Catalog**. You will see all catalog items labeled with their respective manufacturers.
   * Click **Request Deal Proposal** on the *Precision Welding Cobot* (manufactured by Orion Industrial Systems).
   * Note the page redirects you to **Pending Proposals**.
4. **Configure Economics as Seller**:
   * Switch to **Seller: Orion Industrial Systems**. Go to **Deals & Syndicates**.
   * You will see the new contract proposed by Prime Warehousing. Click **Select** (arrow icon).
   * Go to **Deal Economics**, change the quantity to `20`, and click **Apply Parameters**.
5. **Sign contract as Buyer**:
   * Switch to **Buyer: Prime Warehousing Group**. Go to **Pending Proposals** and click **Review**.
   * Review terms, toggle between Capex/Opex to compare cash outlays, and click **Sign and Approve Contract**.
6. **Lender Bidding**:
   * Switch to **Lender: Bank A**. Go to **Bid Opportunities**.
   * Note the deal signed by Prime Warehousing is seeking funding. Click **Struct Bids**, enter target terms, and click **Submit Financing Offer**.
   * Switch to **Lender: Fund B** and do the same, submitting different parameters.
7. **Close Syndicate as Seller**:
   * Switch back to **Seller: Orion Industrial Systems**. Go to **Deals & Syndicates**.
   * Click **Select** on the contract. Note the Syndicate Manager lists bids from both *Bank A* and *Fund B*.
   * Click **Auto-Optimize Stack** or enter custom allocations, and click **Fund Syndicate & Execute Deal**.
8. **Verify Portfolio Isolation**:
   * Switch to **Lender: Bank A** and go to **My Portfolio**. Observe Bank A's allocated funding portion, loan term, and repayment distribution graph.
   * Switch to **Lender: Fund B**. Observe Fund B's portfolio dashboard, displaying only *their* credit facility metrics and assets.
9. **Admin registration**:
   * Switch to **Platform Admin**. Go to **User Registry** and register a new Buyer named *Titan Storage*.
   * Select the dropdown: *Titan Storage* is now immediately selectable from the top switcher!
