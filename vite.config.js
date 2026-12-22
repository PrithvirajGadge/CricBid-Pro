// In development the Vite dev server forwards /ws to the CricBid server (npm run server).
export default {base:"./",server:{proxy:{"/ws":{target:"ws://localhost:8080",ws:true}}}};
