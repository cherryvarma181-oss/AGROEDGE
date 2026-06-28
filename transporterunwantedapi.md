# 🚚 Transporter API Response & Network Optimization Audit

This document explicitly details which API calls must be REMOVED (due to redundant polling and poor architecture) and which must be KEPT (essential for core functionality).

---

## 🚫 WHAT TO REMOVE (Action Required)

These APIs are currently being polled globally or unnecessarily across unrelated pages. They cause severe database load and must be stopped or removed from the global scope.

### 1. Platform Config API (`market.js:7`)
* **Remove From:** Continuous background polling on ALL pages (Home, Missions, History, Jobs, Load Board, Wallet, Disputes, Profile, Update Profile).
* **Rationale:** Platform configuration is static data. Hitting the database continuously for config keys wastes server connection pools.

### 2. Heavy Logistics APIs (`available-jobs`, `suggested-pooling`, `jobs`)
* **Remove From:** Global polling scope and unrelated pages (**Wallet**, **Disputes Center**, **Profile**, **Update Profile**).
* **Rationale:** These are complex queries involving geolocation matching and haversine distance calculations. Running them continuously while a user is just checking their wallet will crash the database at scale.

### 3. Location API (`logistics.js:59`)
* **Remove From:** Background syncing when the user is idle or on static pages (**Disputes Center**, **Profile**, **Update Profile**).
* **Rationale:** Broadcasting GPS coordinates to the server while the transporter is just editing a profile or viewing a dispute is a massive waste of battery and server compute.

### 4. Notifications API
* **Remove From:** Continuous background polling on the **History** and **Load Board** pages.
* **Rationale:** Triggers unnecessarily when no notification functionality is actively being used.

### 5. Profile API
* **Remove From:** Repeated fetching on page loads and during page usage for **History** and **Load Board**.
* **Rationale:** Profile info is already available within the user session. Repeated requests to the database are redundant.

---

## ✅ WHAT TO KEEP (Do Not Remove)

These APIs and specific polling behaviors are critical for the Transporter application's core functionality and must be preserved strictly under the correct conditions.

### 1. Live Location Tracking (Active Missions Only)
* **Keep For:** The `location` API must be allowed to actively push coordinates **ONLY** when a transporter is actively on a mission (`IN_TRANSIT`).
* **Rationale:** Essential for buyer and farmer real-time tracking of their shipments.

### 2. Real-time Jobs Board (Active View Only)
* **Keep For:** The `available-jobs` and `suggested-pooling` APIs must be allowed to poll or refresh frequently **ONLY** when the user is actively rendering the **Available Jobs** or **Load Board** pages.
* **Rationale:** Freight moves quickly, and transporters need real-time data to bid on or accept available loads.

### 3. Platform Config (Single Boot Fetch)
* **Keep For:** Application initialization.
* **Rationale:** Keep the API call, but execute it exactly **once** upon app boot and cache the result globally (Redux / Context API / sessionStorage).

### 4. Profile API (On Auth / Mutation)
* **Keep For:** Initial login and immediately after a successful profile update.
* **Rationale:** Needed to populate the initial session state and to sync data after the user saves edits in the Update Profile section.

---

## 💻 Frontend Developer Action Items
1. **Audit `logistics.js`:** Inspect lines 35, 43, 59, and 67. Remove global `setInterval` blocks that aren't strictly scoped to their respective route views.
2. **Audit `market.js`:** Inspect line 7. Wrap the config fetch in a singleton pattern or `useEffect` with an empty dependency array `[]`.
