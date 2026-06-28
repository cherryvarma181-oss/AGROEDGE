# VAMAN: Decision Intelligence Engine Blueprint

## 🎯 Goal
Create a production-grade, scalable microservice that provides farmers with actionable "Sell vs Hold" market intelligence by synthesizing official data, AI forecasts, and community-driven field reports.

---

## 🏗️ System Architecture
The system is built as a specialized microservice within the `crop_price_preduction` directory, communicating with the main `cropmanagemnt` ecosystem via REST APIs.

- **Frontend**: Market Intelligence Tab (React / Framer Motion).
- **Backend**: FastAPI (Python).
- **Database**: PostgreSQL (Neon DB). **Note**: This is isolated from the main `cropmanagemnt` database to ensure independent scaling and data integrity.
- **Cache & Concurrency**: Redis.
- **Brain**: Gemini 1.5 Flash / Groq LLMs.

---

## 📊 The 5-Layer Intelligence Model

### Layer 0: "The Ground Truth" (Community Input)
- Farmers can report real-time market prices from their local Mandi.
- **Trust Logic**: Multi-report consensus (min 3 reports) or High Reputation reporter required to override Govt data.

### Layer 1: "The Official Pulse" (Govt API)
- Real-time data from `data.gov.in`.
- Used as the primary benchmark for validation.

### Layer 2: "Intelligent Fallback" (Neighbor Approximation)
- If a specific district is missing, the system uses LLM geography knowledge to identify neighboring districts.
- Fetches all state-wide records and calculates a weighted average of neighbors.

### Layer 3: "The Future Horizon" (AI Forecast)
- Predictive modeling for the next 10-30 days.
- Identifies "Upcoming Peaks" to prevent farmers from selling too early.

---

## 🛡️ Data Integrity & Anti-Spam
To prevent market manipulation or user error:
1. **Govt Sanity Check**: Reports deviating >25% from official ranges are auto-flagged.
2. **Median Filtering**: Uses Median instead of Average to eliminate extreme outliers.
3. **Cross-Service Reputation**: Integrates with `cropmanagemnt` to fetch user **Credit Scores**. High-score users have 3x influence on the market price.
4. **Shadow Banning**: Users who spam incorrect data are automatically excluded from the intelligence engine.

---

## 🛠️ API & Database Schema

### Database: PostgreSQL
- `recommendations`: Stores historical advice and whether the farmer followed it.
- `user_reports`: Stores community-submitted market prices.
- `market_nodes`: Geographic map of Indian districts.

### Endpoints:
- `POST /analyze`: The main engine trigger. Returns Advice + Reason + Urgency.
- `POST /report`: For farmers to submit "Today's Price".
- `PATCH /feedback`: Records if the advice was followed (completes the machine learning loop).

---

## 📅 Implementation Roadmap
1. [x] **Infrastructure**: FastAPI + Postgres + Redis setup.
2. [/] **Service Layer**: Decision Engine & LLM Reasoner.
3. [ ] **Geographic Layer**: Neighbor Discovery (GeoHelper).
4. [ ] **Cross-Service**: Farmer Reputation Client (link to cropmanagemnt).
5. [ ] **UI Layer**: "Market Intelligence" tab in Farmer Dashboard.
