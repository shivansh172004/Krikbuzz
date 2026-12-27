# 🏏 Krikbuzz Live
### A Real-Time Cricket Match Centre Powered by AI

Krikbuzz Live is a full-stack, real-time cricket match centre designed to bring the experience of following a live cricket match into one place.

The idea behind this project was simple: a cricket fan should not have to refresh a page to follow a match. Scores should update instantly, missed deliveries should be recovered after reconnecting, and match-related features such as predictions, chat and AI commentary should work together.

I built this project as an individual full-stack development project, covering the frontend, backend, database, real-time communication, AI integrations, testing and deployment.

**Live Application:** https://krikbuzz-seven-flax.vercel.app  
**Backend API:** https://krikbuzz-live-api-cffv.onrender.com  
**GitHub Repository:** https://github.com/shivansh172004/Krikbuzz

---

## 1. Project Highlights

- **Live Cricket Scoreboard:** Updates runs, wickets, overs and run rate as deliveries arrive.
- **Ball-by-Ball Feed:** Every delivery is stored persistently with an increasing sequence number.
- **Real-Time Communication:** WebSocket connections distribute new deliveries to connected fans.
- **Reconnect and Replay:** Clients can recover missed deliveries using their last received sequence number.
- **Match Predictions:** Fans predict the run bucket for the upcoming over and earn points based on accuracy.
- **Live Leaderboard:** Displays prediction performance.
- **Fan Chat:** Match-specific chat with rate limiting and AI-based moderation.
- **AI Commentary:** Every ball gets an instant template line; AI rewrites recent balls in batches while fans are watching.
- **Ask the Match:** Answers match-related questions using stored match statistics.
- **AI Innings Summary:** Generates a summary with key highlights.
- **Scalable Messaging:** Redis Pub/Sub supports message distribution across backend instances.

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Real-time communication | WebSockets (`ws`) |
| Distributed messaging | Redis Pub/Sub |
| Authentication | JWT, bcrypt |
| AI integration | Gemini, Groq, Cloudflare Workers AI |
| API testing | Postman |
| Automated testing | Node.js test runner |
| Deployment | Vercel, Render |

## 3. System Architecture

The application follows a client-server architecture.

1. The React frontend communicates with the Express backend through REST APIs.
2. PostgreSQL stores users, matches, deliveries, predictions and chat messages.
3. The match simulator generates deliveries for the demo match.
4. Each delivery is persisted and assigned a monotonically increasing sequence number.
5. The WebSocket server distributes delivery events to connected clients.
6. Redis Pub/Sub helps distribute events between backend instances.
7. AI services process commentary, moderation, match questions and innings summaries independently of the live scoring flow.

### High-Level Architecture

```text
                  React Frontend
                       |
             REST API + WebSocket
                       |
                Express Backend
                       |
       +---------------+----------------+
       |               |                |
   PostgreSQL       WebSocket         AI Services
       |              Hub          Gemini / Groq /
       |               |            Cloudflare
       |             Redis
       |
   Match Simulator
       |
   Ball Persistence
```

## 4. Real-Time Match Engine

Real-time delivery updates are one of the central parts of Krikbuzz Live.

Every delivery receives an increasing sequence number. This sequence is used to maintain ordering, identify missed deliveries and recover client state after a network interruption.

### Delivery flow

1. The simulator generates a delivery.
2. The backend calculates the updated match state.
3. The delivery is saved in PostgreSQL.
4. The saved delivery is broadcast through the WebSocket hub.
5. Connected clients update their scoreboards and ball-by-ball feeds.

### Reconnection and replay

A client connects using:

```text
/ws?matchId=demo&since=<last_received_seq>
```

The server uses the last received sequence number to retrieve missed deliveries.

The client receives the missing events in sequence order before continuing with live updates. This helps prevent gaps and duplicate deliveries when a fan temporarily loses network connectivity.

## 5. Predictions and Leaderboard

Krikbuzz Live allows fans to predict the total runs scored in the upcoming over.

Available prediction buckets:

- `0-5`
- `6-10`
- `11+`

The prediction system follows these rules:

- Predictions are accepted before the over begins.
- Predictions are locked when the over starts.
- A fan can submit only one prediction per over.
- Correct predictions receive 10 points.
- Adjacent bucket predictions receive 3 points.
- Incorrect predictions receive 0 points.

The leaderboard reflects the accumulated prediction scores.

## 6. AI Integration

AI is integrated into multiple parts of the application. Each AI feature has a separate responsibility.

### AI Commentary

Every delivery is saved with a template commentary line built from the ball data. While at least one fan is connected, a background worker asks AI to rewrite recent balls, at most 3 calls a minute with up to 12 balls each. Balls that nobody watched keep the template line. This protects free-tier quota and never delays scoring.

### Ask the Match

Fans can ask questions about the ongoing match, such as:

- Who is the top scorer?
- How many wickets have fallen?
- What is the current run rate?
- How many runs has a particular batter scored?

Top scorer, best wicket-taker and current score are answered directly from the database without AI. Other questions are answered by AI using data from the current innings. Answers are grounded in stored match information. The system should not invent statistics when the required information is unavailable.

### AI Chat Moderation

Chat messages are checked before being stored and broadcast.

If moderation identifies abusive content, the request is rejected with HTTP 422. If the moderation service is unavailable, the application returns an appropriate service-unavailable response rather than bypassing moderation.

### AI Provider Fallback

The application integrates multiple AI providers:

1. Gemini
2. Groq
3. Cloudflare Workers AI

The fallback mechanism helps the application handle provider failures and temporary availability or quota limitations.

### AI Innings Summary

At the end of an innings, the system can generate a summary containing three key highlights based on the available match data.

## 7. Authentication and Security

- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Protected API endpoints.
- Fan and admin role separation.
- Server-side role enforcement for administrative operations.
- Rate limiting for chat messages.
- AI moderation before chat messages are accepted.

The administrative simulation endpoint is restricted to authorized administrators.

## 8. API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health check |
| POST | `/api/auth/signup` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/matches` | Get available matches |
| GET | `/api/auth/me` | Current user |
| GET | `/api/matches/:id/balls/recent?limit=10` | Latest deliveries |
| GET | `/api/matches/:id/predictions/me` | My prediction |
| GET | `/api/matches/:id/chat` | Recent chat messages |
| GET | `/api/matches/:id/balls?since=:seq` | Retrieve deliveries after a sequence |
| POST | `/api/matches/:id/predictions` | Submit a prediction |
| GET | `/api/matches/:id/leaderboard` | Retrieve leaderboard |
| POST | `/api/matches/:id/chat` | Send a chat message |
| POST | `/api/matches/:id/ask` | Ask a match-related question |
| POST | `/api/matches/:id/simulate` | Administrative simulation operation |
| GET | `/api/matches/:id/summary` | Retrieve innings summary |

### WebSocket

```text
/ws?matchId=demo&since=<seq>
```

Delivery events contain:

```json
{
  "type": "ball",
  "seq": 123
}
```

The sequence shown above is illustrative. Actual events contain the delivery data as well.

## 9. Database and Persistence

PostgreSQL is used as the primary persistent database.

The database stores the information required for the application's core functionality, including:

- Users and authentication-related information.
- Match information.
- Ball-by-ball delivery records.
- Prediction records and scores.
- Chat messages.
- AI commentary jobs and generated commentary.

Persistent delivery records allow the backend to reconstruct match state and replay missed events.

## 10. Testing and Validation

Testing was an important part of developing this project.

The project includes automated tests for backend functionality, API behaviour, real-time delivery and AI integration logic.

Reported validation results:

| Test | Result |
|---|---|
| Automated test suite | 53 tests (without AI keys: 52 pass, 1 AI test skipped) |
| WebSocket multi-client test | 50/50 clients connected |
| Duplicate deliveries in multi-client test | 0 |
| Incomplete deliveries in multi-client test | 0 |
| Maximum client arrival spread | 815 ms |
| Average client arrival spread | 75.13 ms |
| Reconnection replay | 5/5 missed deliveries recovered |
| Replay ordering | Correct |
| Duplicate sequences during replay | 0 |

The multi-client arrival spread measures the difference between client arrival times for an observed delivery; it is not a measurement of absolute server-to-client latency.

These results represent the tests performed during development, not a guarantee of performance under every production workload.

## 11. Local Setup

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Redis, if testing distributed messaging locally

### Clone the repository

```bash
git clone https://github.com/shivansh172004/Krikbuzz.git
cd Krikbuzz
```

### Backend setup

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env` and fill in the values.

Create an empty PostgreSQL database, then apply every file in `server/migrations/` in numeric order:

```bash
psql "<your database URL>" -f migrations/001_initial_schema.sql
# repeat for 002 to 006
```

Start the backend:

```bash
npm run dev
```

Run the tests (with the backend running, in a second terminal inside `server`):

```bash
npm test
```

### Frontend setup

```bash
cd client
npm install
```

Copy `client/.env.example` to `client/.env`, then run `npm run dev`.

## 12. Environment Configuration

The application uses environment variables for configuration and external services.

Backend configuration includes:

- `NODE_ENV`
- `DATABASE_URL`
- `JWT_SECRET`
- `CLIENT_URL`
- `SIMULATOR_ENABLED`
- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `GROQ_MODEL`
- `REDIS_URL`
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_MODEL`

Frontend configuration:

- `VITE_API_URL`

Never commit actual API keys, database credentials, JWT secrets or `.env` files to GitHub.

## 13. Engineering Decisions

Some of the important decisions behind this project were:

**Why PostgreSQL?**  
Match deliveries, predictions and chat messages are structured records with relationships. PostgreSQL provides transactions and persistent storage for these operations.

**Why sequence numbers?**  
A sequence number gives every delivery a stable ordering reference. It makes replay and duplicate detection easier when a client reconnects.

**Why WebSockets?**  
Repeated polling would create unnecessary requests. WebSockets allow the backend to push delivery updates to connected clients.

**Why Redis?**  
A process-local WebSocket hub is insufficient when clients are connected to different backend instances. Redis Pub/Sub provides a mechanism for distributing events between instances.

**Why asynchronous AI processing?**  
Live scoring should not depend on how quickly an external AI provider responds. Commentary and other AI tasks should run independently of the delivery pipeline.

**Why multiple AI providers?**  
External model services can experience rate limits, quota exhaustion and temporary failures. A fallback strategy improves resilience.

## 14. Current Scope and Future Improvements

Krikbuzz Live is built around a simulated live match and a real-time fan experience.

Potential future improvements include:

- More realistic cricket data ingestion from official live-score feeds.
- More extensive load testing under larger concurrent workloads.
- Improved observability and distributed tracing.
- Stronger production-grade session and browser security.
- More advanced match analytics and prediction models.

## 15. Test Logins

| Role | Email | Password |
|---|---|---|
| Fan | judge.fan@krikbuzz.test | Judgefan |
| Admin | judge.admin@krikbuzz.test | Judgeadmin |

## 16. Feature Status

| Requirement | Status |
|---|---|
| M1 Auth and roles | Working (sign up and login tested on live link) |
| M2 Live feed and scoreboard | Working (tested on live link) |
| M3 Realtime and replay | Working (reconnect tested on live link) |
| M4 Predictions and leaderboard | Working (tested on live link) |
| M5 Chat, rate limit, moderation | Working (moderation tested on live link) |
| M6 AI commentary and Ask | Partial: AI rewrites recent balls only while fans watch; other balls use templates |
| M7 Responsive UI and accessibility | Partial: phone layout checked in browser emulation |
| G1 Redis scaling | Implemented, not tested with 2 instances |
| G2 Innings summary | Working (tested on live link) |
| Bonus features | Not implemented |

## 17. AI Usage Log

| Tool | Used for |
|---|---|
| Claude | Code review; fixes for deployment, WebSocket score updates, lighter page load, innings summary, AI quota handling and database answers in Ask; env example files; documentation drafts |
| Gemini API (inside the app) | Commentary, Ask answers, chat moderation and innings summaries |
| Groq and Cloudflare Workers AI (inside the app) | Fallback providers for the same AI features |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the diagram, data model and trade-offs.

## 18. Author

Developed independently as a full-stack project.

**Krikbuzz Live — Every ball. Every update. Every fan.**