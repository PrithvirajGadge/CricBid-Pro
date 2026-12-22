# CricBid

Multiplayer cricket auction. Create a lobby, share the room code, pick an IPL franchise and bid live for real players. Unclaimed franchises are run by AI. Built with Vite and plain JavaScript on the front end and a Node WebSocket server on the back end.

> Unofficial fan project. Not affiliated with or endorsed by the IPL, the BCCI or any franchise or player.

## Run it
Needs Node 18 or newer.

```bash
npm install
npm run server    # terminal 1: WebSocket server on http://localhost:8080
npm run dev       # terminal 2: Vite dev server (forwards /ws to the server)
```

Open the Vite address, choose Create lobby, then open the same address in another browser or on another device and join with the code.

### Production
```bash
npm run build
npm start         # serves dist/ and the WebSocket endpoint from one process
```
Environment variables are listed in `.env.example`: `PORT`, `ALLOWED_ORIGINS` (restrict which sites may connect) and `VITE_WS_URL` (only if the frontend is hosted separately from the server).

Hosting needs a platform that keeps a Node process running and supports WebSockets, for example Render, Railway or Fly.io. Static hosts such as GitHub Pages, Netlify or Vercel cannot run the server. You can still host the frontend there and point `VITE_WS_URL` at the server.

## How it works
The server owns all state. Clients send small JSON messages and receive a full room snapshot after every change, so everyone sees the same auction.

| Client message | Who | Effect |
|---|---|---|
| `create`, `join`, `leave` | anyone | enter or leave a room (rejoining with the same client id resumes) |
| `seat`, `mode` | player, host | take a free franchise; host picks the format |
| `start`, `reset` | host | start the auction; return to the lobby after it ends |
| `bid` | player | bid for your franchise (validated on the server) |
| `chat`, `react` | anyone | chat message or reaction |

The server checks every bid (purse, overseas limit, timer), rate-limits chat and reactions, limits message size, and runs the AI franchises. If a human disconnects, AI bids for that franchise until they return.

## Structure
```
server/
  index.js          HTTP + WebSocket bootstrap, static hosting of dist/
  rooms.js          rooms, seats, chat, reactions, message handling
  auction.js        authoritative auction logic and AI bidding
  scoring/          winner calculation: config, ratings, engine, tests
src/
  main.js           entry point
  config/           auction formats, purse, base prices
  data/             player roster, player records, IPL teams, verified stats
  services/         WebSocket client
  pages/            home, lobby, auction, players
  components/       player photo, team logo
  router/ ui/ utils/ styles/
public/
  players/          photos named <player-id>.webp
  teams/            logos named <team-slug>.png
```

## Winner calculation
When the last lot ends, the server scores every franchise out of 100, ranks them, stores the result on the room (`room.results`) and sends the same snapshot to every client. The winner screen renders that result; the browser never calculates scores.

| Category | Weight | Based on |
|---|---|---|
| Batting strength | 30% | best batting-capable players (batters, keepers, all-rounders) against the slots a squad should fill |
| Bowling strength | 25% | best bowling-capable players (bowlers, all-rounders) |
| All-rounder strength | 15% | all-rounders in the squad |
| Squad balance | 15% | coverage of batters, bowlers, all-rounders and a keeper for the squad size |
| Player quality and experience | 10% | average player rating, blended with matches played when verified data exists |
| Auction efficiency | 5% | value for money: fair price (base price x tier multiplier) against price paid |

- Expected squad size scales with the auction size, so small auctions are not unfairly punished. Empty slots score zero.
- Ties are broken by Batting, Bowling, All-rounder, Balance, Quality, then Efficiency. If every value is equal, franchises share the rank and are joint winners. If nobody bought a rated player there is no winner.
- **Missing statistics:** a player is rated from statistics only if the record is marked verified and has the needed numbers (`src/data/ipl-stats.js`). Otherwise the engine uses the curator tier (3, 2 or 1) from `src/data/roster.js`. Tiers are rankings, not statistics, and the results screen says how many players were rated each way.
- **Configuration:** weights, rating tiers, role factors, tie-breakers and squad sizing live in `server/scoring/config.js`. The engine (`server/scoring/engine.js`) is pure and takes a rating provider, so ratings can later come from a database: `createScorer({config, ratingProvider})`.

## Tests
```bash
npm test
```
Covers the scoring engine (weights, ranking, tie-breakers, joint winners, missing data, custom rating provider) and a full two-client auction on a virtual clock that checks both clients receive identical results.

## Data notes
- Player identity data is filled in. IPL statistics, previous teams, previous prices and dates of birth are empty until verified. Add them in `src/data/ipl-stats.js` (format in the file). The UI shows missing values as "—".
- Base prices are tier-based auction defaults, not official figures.
- Missing photos fall back to initials, and missing logos to a colour badge.

## Limitations
- Rooms live in server memory: a restart ends all rooms, and one server instance only.
- No accounts. Players are identified by a name and a per-tab client id.
- Not built yet: login, dashboard, auction setup wizard, analytics, leaderboard, host and admin dashboards, verified statistics.
