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

## Auction formats
Every franchise must buy a fixed number of players by role. The pool holds exactly that many players for each franchise in play, in random order, and the server stops a franchise from bidding on a role it has already filled or from spending the purse it needs for its remaining slots. Formats are defined in `src/config/modes.js`. Purses were set from simulated all-AI auctions so that an average squad uses roughly 60 to 65 percent of the purse, which leaves room for a few expensive stars.

| Format | Players per team | Compulsory roles per team | Purse | Timer | Franchises (current 203 players) |
|---|---|---|---|---|---|
| Quick Auction | 5 | 2 Batters, 1 All-rounder, 2 Bowlers | ₹25 Cr | 10s | up to 10 (50 players) |
| Mini Auction | 11 | 3 Batters, 1 Wicketkeeper, 3 All-rounders, 4 Bowlers | ₹50 Cr | 12s | up to 10 (110 players) |
| Mega Auction | 15 | 4 Batters, 1 Wicketkeeper, 4 All-rounders, 6 Bowlers | ₹75 Cr | 12s | up to 10 (150 players) |
| Marquee Rush | 3 | 1 Batter, 1 All-rounder, 1 Bowler (top-tier players only) | ₹35 Cr | 8s | up to 4 |

- Wicketkeepers count as batsmen in formats without a separate keeper slot (Quick and Marquee). Marquee Rush uses only the 22 top-tier (tier 3) players, which limits it to 4 franchises.
- The number of franchises a format can support depends on how many players the list holds for each role (`src/config/pool.js`). Claimed franchises always play; AI franchises fill the rest up to that limit. If more people have claimed franchises than the format supports, the host cannot start and is told why. Adding more players to `src/data/roster.js` raises the limits.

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
- **Ratings:** a player is rated from statistics when the record has a source and the needed numbers (`src/data/ipl-stats.js`): batters from average and strike rate, bowlers from wickets per bowling innings and economy, all-rounders use their batting rating for batting strength and their bowling rating for bowling strength. Players without usable numbers fall back to the curator tier (3, 2 or 1). The results screen says how many players were rated each way. Experience uses innings played, because the supplied file has no matches column.
- **Configuration:** weights, rating tiers, role factors, tie-breakers and squad sizing live in `server/scoring/config.js`. The engine (`server/scoring/engine.js`) is pure and takes a rating provider, so ratings can later come from a database: `createScorer({config, ratingProvider})`.

## Tests
```bash
npm test
```
Covers the scoring engine (weights, ranking, tie-breakers, joint winners, missing data, custom rating provider) and a full two-client auction on a virtual clock that checks both clients receive identical results.

## Data notes
- The roster holds 203 real players who have played in the IPL. 20 are retired and marked "Retired" (an `R` at the end of the line in `src/data/roster.js`; MS Dhoni is marked retired because the supplied statistics file says so).
- **IPL statistics** come from `IPL_PLAYER_STATS.pdf`, supplied by the project owner, and are in `src/data/ipl-stats.js` for 202 players (Aaron Hardie has no data). They were imported as given and **not independently checked**; the profile says so. Innings, runs, average, strike rate, highest score, hundreds, fifties, fours, sixes, wickets, economy, bowling average, bowling strike rate and 3, 4 and 5-wicket hauls are included.
- The file has no matches column, so `matches` stays empty. Batting innings are shown instead. "Best wkts" is only the best wickets in an innings, so full best figures are unavailable.
- Previous teams are every franchise a player appeared for from 2008 to 2025, taken from the season tables. The source labels Deccan Chargers seasons (to 2012) as Sunrisers Hyderabad and Gujarat Lions seasons (2016, 2017) as Gujarat Titans; they are shown under their real names.
- Dates of birth and previous auction prices are still empty.
- Base prices are tier-based auction defaults, not official figures. Tiers are a curator ranking, not a statistic.
- Missing photos fall back to initials, and missing logos to a colour badge with the team abbreviation.

## Limitations
- Rooms live in server memory: a restart ends all rooms, and one server instance only.
- No accounts. Players are identified by a name and a per-tab client id.
- Not built yet: login, dashboard, auction setup wizard, analytics, leaderboard, host and admin dashboards, verified statistics.
