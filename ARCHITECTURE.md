# Krikbuzz Live: Architecture

## Diagram

```mermaid
flowchart TD
  C[React client on Vercel] -->|REST| API[Express API on Render]
  C <-->|WebSocket /ws| HUB[WebSocket hub]
  SIM[Match simulator] -->|one transaction| DB[(PostgreSQL)]
  SIM --> HUB
  HUB <-.->|optional pub/sub| R[(Redis)]
  API --> DB
  W[Commentary and scoring workers] --> DB
  W --> AI[Gemini, Groq, Cloudflare]
  API -->|moderation, Ask| AI
  W --> HUB
```

## Flow of one ball

1. The simulator creates a delivery.
2. In one transaction it saves the ball with a template commentary line, updates the score, and queues the commentary job (plus a scoring job when an over or innings ends).
3. After commit, the ball and the new score are broadcast over WebSocket.
4. Workers handle AI commentary and prediction scoring separately, so they never delay the feed.

## Reconnect and replay

The client remembers the last `seq` it received. On reconnect it asks for everything after it. The server sends missed balls in order, holds back live ones until replay finishes, and the client ignores any `seq` it has already seen.

## Data model

| Table | Purpose | Key constraint |
|---|---|---|
| `users` | Accounts and role (`fan`, `admin`) | unique email |
| `matches` | Current score, innings, cycle | primary key `id` |
| `balls` | Every delivery and its commentary | unique `(match_id, seq)` |
| `predictions` | Bucket and points | unique per user, match, cycle, innings, over |
| `chat_messages` | Approved messages | |
| `over_scoring_jobs` | Overs waiting to be scored | unique per over |
| `commentary_jobs` | AI commentary queue | unique `ball_id` |
| `innings_summaries` | Three highlights per innings | per match, cycle, innings |

## Stopping invented numbers

- Top scorer, best bowler and current score are computed in SQL with no AI.
- Other questions are sent to AI with only the stored data for the current innings and instructions to say when something is unavailable. This relies on the prompt and is not verified afterwards.
- Innings summaries are computed in SQL; an AI rewrite is rejected if its numbers differ.

## Trade-offs and known limitations

- **Commentary:** AI rewrites only recent balls while fans are watching, to stay within free quota.
- **Moderation:** if every AI provider is unavailable, sending chat fails rather than letting unchecked messages through.
- **Simulator:** batters and bowlers are picked at random; strike rotation is not modelled.
- **Replay:** not paginated, so a very long absence returns a large result.
- **Tokens:** JWT is stored in `localStorage`, which is exposed if the site has an XSS flaw.
- **Per-instance state:** chat rate limits and AI cooldowns are held in memory, not in Redis.

## At 100,000 fans

Expected to break first (not load tested at this scale):

1. One WebSocket process: memory and broadcast time. Run several instances behind a load balancer with Redis pub/sub.
2. Database reads from polling and reconnects. Cache the score and recent balls, and use connection pooling.
3. Chat moderation quota. Use a paid tier, a queue and a local pre-filter.
