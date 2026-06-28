# 🛒 Buyer API Response & Network Optimization Audit

This document explicitly details which API calls must be REMOVED (due to severe global fetching anti-patterns) and which must be KEPT (essential for core buyer functionality). 

The audit reveals a critical frontend architecture flaw: Data-heavy hooks (`listings`, `transactions`, `shipments`) are mounted at the root global level, causing them to execute on every single page navigation (e.g., fetching marketplace listings while the user is trying to view their Wallet or a Dispute).

---

## 🚫 WHAT TO REMOVE (Action Required)

These APIs are currently being fetched globally or pre-fetched unnecessarily. They are causing devastating database load and must be **removed from the global scope** and stripped from unrelated screens.

### 1. Global Pre-fetching of Heavy Data Arrays
* **Remove From:** ALL unrelated dashboard screens (Wallet, Disputes Center, Feedback, Requirements, Won Bids, Intelligence, Profile, Notifications).
* **APIs to Strip from Global/Unrelated Views:**
  * `listings?status=ACTIVE` and `listings?status=UPCOMING`
  * `categories`
  * `my-bids` and `bids-categorized`
  * `my-purchases`
  * `my-shipments`
  * `transactions?role=buyer`
  * `wishlist`
* **Rationale:** Fetching active marketplace listings while a buyer is viewing a Dispute or their Wallet crashes the database at scale. These are route-specific arrays, not global state.

### 2. Pre-fetching Delivery Calculations (`calculate-delivery`)
* **Remove From:** Automatic page load executions on **Product Details**, **My Orders**, and **Order Details**.
* **Remove Specific Anti-pattern:** Calling `?quantity=1`, `?quantity=2`, `?quantity=3` simultaneously on page mount.
* **Rationale:** Delivery calculation is an expensive 3rd-party logistics operation. It should never fire automatically. It must be triggered strictly on-demand (when a user explicitly changes quantity or clicks "Estimate Delivery").

### 3. Duplicate User Profile Endpoints (`me` vs `profile`)
* **Remove From:** Simultaneous calls on **Order Details**, **Product Details**, **Update Profile**, and **Checkout**.
* **Rationale:** The frontend is firing both `/me?role=buyer` and `/profile` at the same time. This is a redundant double-query to the database. Pick one endpoint to populate the user session and remove the other.

### 4. Repeated Payment Verification (`verify-payment`)
* **Remove From:** Continuous or repeated polling during the **Checkout** flow.
* **Rationale:** Razorpay verification must execute exactly **ONCE** after the payment gateway returns a success callback. Repeated calls risk double-settlement bugs or rate-limiting.

---

## ✅ WHAT TO KEEP (Do Not Remove)

These APIs are critical for the Buyer application's core functionality and must be preserved strictly under the correct, route-bound conditions.

### 1. Marketplace Listings & Categories (Active View Only)
* **Keep For:** The `listings` and `categories` APIs must be allowed to execute **ONLY** when the user is actively rendering the **Browse Products / Marketplace** page.
* **Rationale:** Essential for product discovery. Must be strictly bound to the Marketplace component lifecycle.

### 2. Platform Config & Notifications (Single Boot Fetch)
* **Keep For:** Application initialization.
* **Rationale:** Keep the `platform-config` and `notifications` API calls, but execute them exactly **ONCE** upon app boot and cache the result globally (Redux / Context API). Notifications can use a slow background poll (e.g., 60s) but should never trigger on route changes.

### 3. User Session Profile (`me?role=buyer`)
* **Keep For:** Initial login boot and immediately after a successful profile update.
* **Rationale:** Required to populate the header (avatar, tier, permissions). Cache this globally and stop re-fetching it when browsing products or viewing orders.

### 4. Single-Entity Detail Endpoints
* **Keep For:** Specific detail views (e.g., viewing a specific Order, Bid, or Product).
* **Rationale:** Detail pages should fetch only the specific ID requested (e.g., `GET /orders/{id}`). They should *not* refetch the entire array of orders or active listings.

---

## 💻 Frontend Developer Action Items
1. **Remove God-Components:** Audit `App.tsx` or `DashboardLayout.tsx`. Remove all `useQuery` or `useEffect` blocks that fetch `listings`, `transactions`, `shipments`, or `bids`.
2. **Implement Lazy Loading:** Move API calls directly into the components that need them (e.g., fetch `transactions` *only* inside `Wallet.tsx`).
3. **Fix Delivery Hook:** Change the delivery calculation from a `useQuery` (which runs on mount) to a `useMutation` or lazy-fetch that only runs on an explicit user action.
