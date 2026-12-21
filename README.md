# CricBid

Cricket auction frontend built with Vite and plain JavaScript (ES modules). No framework.

## Run it
```bash
npm install
npm run dev       # development server
npm run build     # production build into dist/
npm run preview   # serve the production build
```
Needs Node 18 or newer.

## Structure
```
public/
  players/         player photos, named <player-id>.webp (example: virat-kohli.webp)
  teams/           team logos, named <team-slug>.png (example: chennai-super-kings.png)
src/
  main.js          entry point
  state.js         shared app state (selected format, your franchise)
  config/          auction formats, purse, base prices
  data/            player roster, player records, IPL teams
  engine/          auction and AI bidding logic (no DOM code)
  services/        image storage and bulk image import
  components/      player photo and team logo markup
  pages/           home, lobby, auction, players
  router/          hash routing
  ui/              click action registry
  utils/           formatting, text and DOM helpers
  styles/          main.css
```

## Data notes
- Player identity data is filled in. All statistics, previous prices and dates of birth are `null` until verified, and the UI shows them as "—".
- Base prices are auction defaults, not official figures.
- Missing photos fall back to initials and missing logos to a colour badge. The Import images button on the Players page also works, storing images in your browser only.

## Real-time rooms
Chat, presence and reactions use `src/services/realtime.js` over BroadcastChannel, which only syncs tabs of the same browser. To support people on different devices, replace that transport with a WebSocket client; the pages do not need to change. The auction itself still runs locally against AI.

## Adding verified statistics
Add entries to `src/data/ipl-stats.js` (format shown in the file). Only add numbers checked against a reliable source. Players without an entry show "—".

## Not built yet
- Cross-device multiplayer and a shared auction: need a backend.
- Login, dashboard, auction wizard, analytics, leaderboard, host and admin pages.
