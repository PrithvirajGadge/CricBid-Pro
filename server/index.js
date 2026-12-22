// CricBid server: WebSocket rooms + static hosting of the built frontend (dist/).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {WebSocketServer} from "ws";
import {handle, disconnect} from "./rooms.js";

const PORT=process.env.PORT||8080;
const ORIGINS=(process.env.ALLOWED_ORIGINS||"").split(",").map(s=>s.trim()).filter(Boolean);
const DIST=path.resolve("dist");
const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".svg":"image/svg+xml",".json":"application/json",".ico":"image/x-icon"};

const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://x");
  if(url.pathname==="/health"){res.end("ok");return}
  let file=path.join(DIST,path.normalize(decodeURIComponent(url.pathname)));
  if(!file.startsWith(DIST)||!fs.existsSync(file)||fs.statSync(file).isDirectory())file=path.join(DIST,"index.html");
  if(!fs.existsSync(file)){res.statusCode=404;res.end("Run npm run build first, or use npm run dev for development.");return}
  res.setHeader("Content-Type",TYPES[path.extname(file)]||"application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
const wss=new WebSocketServer({server,path:"/ws",maxPayload:4096,
  verifyClient:({origin})=>!ORIGINS.length||ORIGINS.includes(origin)});
wss.on("connection",ws=>{
  ws.alive=true;ws.hits=0;
  ws.on("pong",()=>{ws.alive=true});
  ws.on("message",raw=>{
    if(++ws.hits>40)return; // simple flood guard: 40 messages per second
    let m;try{m=JSON.parse(raw)}catch{return}
    if(m&&typeof m.t==="string")handle(ws,m);
  });
  ws.on("close",()=>disconnect(ws));
});
setInterval(()=>wss.clients.forEach(ws=>{ws.hits=0}),1000);
setInterval(()=>wss.clients.forEach(ws=>{if(!ws.alive)return ws.terminate();ws.alive=false;ws.ping()}),30000);
server.listen(PORT,()=>console.log(`CricBid server on http://localhost:${PORT}`));
