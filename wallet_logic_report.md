# Complete Wallet & Dispute Logic (Plain English Narrative)

---

## 1. The Core Wallets and Balances
The system maintains five distinct types of wallets: Farmer, Seller, Buyer, Transporter, and Platform. 

For Farmers, Sellers, and Transporters, the wallet acts as a full accounting ledger. It tracks their available balance (money they can withdraw right now), their locked balance (money held in escrow for safety), their total lifetime earnings, and their total lifetime withdrawals. 

The Buyer’s wallet is unique. Buyers do not earn money through sales; their wallet only holds credits. It is used to receive refunds when they win a dispute, or to receive small participation rewards when they bid in auctions. Because of this, the buyer wallet does not track lifetime earnings or locked balances.

Finally, the Platform wallet acts as the central treasury. It collects all the platform commissions, GST, logistics fees, and profit margins from every successful order.

---

## 2. The Journey of Money and Escrow
When an order takes place, the money does not flow directly from the buyer to the seller's available balance. It goes through a strict holding phase called **Escrow**.

There are five specific moments when money is officially credited to a seller and transporter's escrow:
1. When a buyer accepts an order in the marketplace.
2. When a delivery is manually marked as confirmed.
3. When a transporter marks a package as successfully delivered.
4. When the system's automatic background timer confirms an order.
5. When an admin forcefully resolves a dispute, which pushes the order to a confirmed state.

When one of these triggers happens, the system calculates the payment split. It subtracts the platform's commission from the seller's share, subtracts the platform's commission from the transporter's delivery fee, and deposits those exact amounts into their respective "Locked" balances. At the same time, the platform's cut goes into the Platform wallet. 

The money sits in the locked escrow balance, meaning the seller and transporter can see it on their dashboard and know it is safe, but they cannot withdraw it yet.

---

## 3. The Dispute Window and Automatic Timers
The money stays locked in escrow to give the buyer a chance to inspect their delivery and raise a dispute if something is wrong. 

By default, a standard buyer has 12 hours after delivery to raise a dispute. However, if the buyer has a high trust score (80 or above) and the order is a high-value purchase (over ₹20,000), the system grants them a "Premium" dispute window of 24 hours.

If the buyer does not raise a dispute within their allotted window, a silent background worker—which runs every 15 minutes—will detect that the time has expired. This worker automatically marks the order as fully confirmed and releases the money from the locked escrow into the seller's and transporter's available balances. 

There is also a second background worker that runs every 30 minutes. Its sole job is to act as a "sweeper." Sometimes, if a dispute is resolved in an unusual way, a few rupees might get stuck in a seller's locked balance forever. This sweeper constantly checks for resolved cases and forces any stuck, locked money out into the available balance so no one loses their earnings. **This sweeper now uses advanced double-credit prevention logic, subtracting any amounts already refunded during the dispute to guarantee users are never paid twice for the same stranded escrow.**

---

## 4. What Happens During a Dispute
If a buyer is unhappy with the delivery (for example, missing items or bad quality), they can raise a dispute through their dashboard. They must provide a written summary and can upload up to five pieces of evidence (images or videos). 

**The Freeze:** 
The exact second a dispute is raised, the system intervenes to protect the money. If the funds are still sitting in escrow, the system simply leaves them there. However, if the funds had already been released to the seller's available balance, the system instantly snatches that specific amount back out of their available balance and throws it back into the locked escrow balance. **To prevent wallets from going into negative debt, the freeze is strictly capped to whatever actual money is left in the available balance.** The seller is completely prevented from withdrawing those disputed funds.

**The Admin Review:**
The system never makes automated judgments on disputes. Every dispute is reviewed by a human Mediation Admin. The admin looks at the buyer's evidence, allows the seller to upload counter-evidence, and facilitates a chat between both parties. If the order is very high value (over ₹10,000), it requires a Senior Admin to review it. The admins have a strict deadline (usually 24 to 72 hours) to resolve the issue.

**The Judgment:**
When the admin makes a final decision, they must write down their official reasoning, and then choose one of three outcomes:
1. **Rejected:** The admin decides the buyer is wrong. The frozen money in the seller's locked balance is instantly unfrozen and returned to their available balance. The case is closed.
2. **Full Refund:** The admin decides the buyer is completely right. The system performs a "Clawback." **The new logic now determines who is at fault (Seller vs. Transporter). The innocent party gets their escrow safely released to their available balance. The guilty party has their escrow permanently clawed back, AND they are penalized from their available balance to cover the cost of the innocent party's share. (For example, a guilty transporter must pay the cost of the ruined product out of their own pocket, and a guilty seller must pay for the wasted delivery fee out of theirs).** It then deposits the full amount into the Buyer's wallet as a refund credit. The guilty party will see a red alert on their dashboard stating that a "Dispute Clawback" occurred.
3. **Partial Refund:** The admin decides to split the difference. A specific portion of the locked money is clawed back and given to the buyer, and the remaining portion is safely released back into the seller's available balance.

If the buyer or seller is unhappy with a Rejected or Partial Refund decision, they have the right to file exactly one Appeal, which escalates the case to a Senior Admin for a second look.

---

## 5. The User Dashboard Experience
When a user logs into their dashboard, their wallet tab looks different depending on their role.

- **Farmers, Sellers, and Transporters** see four main cards: their currently available withdrawable cash, the money currently locked in escrow, their lifetime total earnings, and their lifetime total withdrawals. Below that, they see a full, filterable history of every single transaction (credits and debits) with detailed descriptions of what the money was for.
- **Transporters** have an extra security layer. If a transporter has not completed their identity verification (KYC), their entire Disputes and Wallet tabs are completely locked and unusable until they are approved.
- **Buyers** see a much simpler wallet. They only see their current credit balance, the total they've received, and the total they've spent. They also see their transaction history.

**Auction Rewards:**
Buyers have one special way to get wallet credits outside of refunds. If the admin turns the feature on, buyers who participate in an auction by placing a bid can receive a small "participation reward" credited directly to their wallet after the auction ends. To prevent abuse, the system strictly limits this so no buyer can earn more than ₹500 per day in rewards. **(A recent fix ensures this money is now physically added to their wallet balance, rather than just generating a receipt).**

---

## 6. Known Oddities and Future Fixes
During the deep dive, a few quirks in the system's design were noted:

1. **Simulated Withdrawals:** Right now, when any user clicks "Withdraw Funds," the system successfully subtracts the money from their wallet and says the withdrawal was successful. However, the system is not yet physically wired up to the real bank transfer API. It is simply simulating the withdrawal for now.
2. **The Balance Repair Tool:** Occasionally, technical glitches can cause a wallet's total balance to fall out of sync with its actual transaction history. There is a "Repair Balance" button that recalculates the entire wallet from scratch to fix it. However, currently, this button only exists on the Farmer's dashboard. Sellers and Transporters cannot fix their own balances if they break.
3. **Buyer Withdrawals:** By design, buyers are not supposed to be able to withdraw their refund credits to a bank account. However, the backend code actually allows buyers to withdraw money if an admin manually goes in and marks their bank account as "verified."
4. **Multi-Role Confusion:** The code that handles withdrawal requests on the frontend occasionally forgets to specify whether the user is withdrawing from their "Seller" wallet or their "Farmer" wallet. If a single user is acting as both a Farmer and a Seller at the same time, this could accidentally pull money from the wrong wallet.

---

## 7. Planned Architecture: The Loss Review System
To protect contractors (like transporters) from massive financial ruin due to acts of God (e.g., floods, severe accidents) while keeping marketplace accounting pristine, a new **Loss Review** system will be introduced.

**Core Philosophy: The Dispute is Final**
A Loss Review is *not* an appeal of the dispute. When a buyer receives a Full Refund because a transporter's truck was destroyed in a flood:
1. The dispute is instantly closed as `DISPUTE_RESOLVED_FULL_REFUND`.
2. The buyer gets their money immediately.
3. The transporter is still penalized for the lost cargo to balance the marketplace ledger.

**The Loss Review Ticket**
If the transporter feels the loss was completely out of their control, they can open a separate **Loss Review** ticket. This is strictly a conversation between the Transporter and the Platform.

- **Status Flow:** `LOSS_REVIEW_PENDING` → `UNDER_REVIEW` → `APPROVED` / `PARTIAL` / `REJECTED`
- **Admin Review:** Admins will review external evidence (police reports, weather data). The platform asks one question: *"Should we subsidize this contractor's loss to maintain their goodwill?"*
- **The Payout:** If approved, the platform acts as an insurer. Money is sent directly from the **Platform Wallet** to the **Transporter Wallet**. This does not alter or re-open the original dispute. 

This architecture maintains perfect separation of concerns: Disputes handle the buyer's delivery failure, while Loss Reviews handle the platform's contractor insurance/subsidies.
