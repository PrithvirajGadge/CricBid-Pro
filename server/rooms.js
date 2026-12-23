// Rooms: membership, franchise seats, chat, reactions and the live auction.
import {IPL} from "../src/data/teams.js";
import {MODES} from "../src/config/modes.js";
import * as Auction from "./auction.js";
import {computeResults} from "./scoring/index.js";
import {PLAYERS} from "../src/data/players.js";

const rooms=new Map();
const CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",REACTIONS=new Set(["❤️","😂","🔥","👍","👏"]);
const MAX_ROOMS=500,MAX_MEMBERS=20,EXPIRE_MS=5*60*1000;
const newCode=()=>{let c;do c=Array.from({length:6},()=>CHARS[Math.random()*CHARS.length|0]).join("");while(rooms.has(c));return c};
const clean=(s,n)=>String(s??"").replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,n);
const online=m=>!!m.ws&&m.ws.readyState===1;
const list=r=>[...r.members.values()];
const owned=(r,t)=>list(r).some(m=>m.team===t&&online(m));
const send=(ws,o)=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
const err=(ws,msg,code)=>send(ws,{t:"error",msg,code});

function snapshot(r,me){
  return {code:r.code,status:r.auction?"live":"lobby",mode:r.mode,isHost:r.host===me.id,me:me.team,
    members:list(r).map(x=>({name:x.name,team:x.team,online:online(x),host:x.id===r.host})),
    seats:IPL.map((_,t)=>list(r).find(x=>x.team===t)?.name??null),results:r.results,
    chat:r.chat,feed:r.feed,auction:r.auction?Auction.snapshot(r.auction):null};
}
function broadcast(r){for(const m of list(r))send(m.ws,{t:"room",room:snapshot(r,m)})}
function destroy(r){clearInterval(r.timer);clearTimeout(r.expire);rooms.delete(r.code)}
// Final results are calculated once, stored on the room and sent to everyone in the same snapshot.
function finalize(r){
  const a=r.auction,by=new Map(PLAYERS.map(p=>[p.id,p])),base=new Map(a.hist.map(h=>[h.id,h.base]));
  const franchises=IPL.map((name,team)=>({team,name,owner:list(r).find(m=>m.team===team)?.name??null,purse:a.purse[team],
    squad:a.squads[team].map(x=>({player:by.get(x.id),price:x.price,base:base.get(x.id)}))})).filter(f=>a.active[f.team]);
  try{return computeResults({auction:{mode:r.mode,lots:a.cfg.lots,perTeam:a.cfg.perTeam,roles:a.cfg.roles,purse:a.cfg.purse},franchises})}
  catch(e){console.error("Scoring failed:",e);return {error:"Scoring failed"}}
}
function startLoop(r){
  r.timer=setInterval(()=>{
    const changed=Auction.tick(r.auction,t=>!owned(r,t));
    if(r.auction.phase==="done"&&!r.results){r.results=finalize(r);clearInterval(r.timer);r.timer=null;return broadcast(r)}
    if(changed)broadcast(r);
  },1000);
}
function leave(ws){
  const r=rooms.get(ws.room);ws.room=null;if(!r)return;
  r.members.delete(ws.cid);
  if(!r.members.size)return destroy(r);
  if(r.host===ws.cid)r.host=(list(r).find(online)||list(r)[0]).id;
  broadcast(r);
}
export function disconnect(ws){
  const r=rooms.get(ws.room),m=r?.members.get(ws.cid);
  if(!m||m.ws!==ws)return;
  m.ws=null;broadcast(r);
  if(!list(r).some(online))r.expire=setTimeout(()=>destroy(r),EXPIRE_MS);
}
export function handle(ws,msg){
  const id=msg.clientId;
  if(typeof id!=="string"||!/^[a-z0-9]{8,40}$/i.test(id))return err(ws,"Invalid client id.");
  ws.cid=id;
  const r=rooms.get(ws.room),m=r?.members.get(id);
  switch(msg.t){
    case "create":{
      const name=clean(msg.name,20);
      if(!name)return err(ws,"Enter your name.");
      if(rooms.size>=MAX_ROOMS)return err(ws,"Server is busy. Try again later.");
      leave(ws);
      const room={code:newCode(),host:id,mode:MODES[msg.mode]?msg.mode:"mini",members:new Map(),chat:[],feed:[],auction:null,results:null,timer:null,expire:null};
      const team=Number.isInteger(msg.team)&&msg.team>=0&&msg.team<IPL.length?msg.team:0;
      room.members.set(id,{id,name,ws,team,lastChat:0,lastReact:0});
      rooms.set(room.code,room);ws.room=room.code;broadcast(room);return;
    }
    case "join":{
      const code=clean(msg.code,6).toUpperCase(),name=clean(msg.name,20),target=rooms.get(code);
      if(!target)return err(ws,"Room not found.","NOROOM");
      if(!name)return err(ws,"Enter your name.");
      if(ws.room&&ws.room!==code)leave(ws);
      let mem=target.members.get(id);
      if(mem){mem.ws=ws;mem.name=name}
      else{
        if(target.members.size>=MAX_MEMBERS)return err(ws,"Room is full.");
        const free=target.auction?-1:IPL.findIndex((_,t)=>!list(target).some(x=>x.team===t));
        target.members.set(id,{id,name,ws,team:free>=0?free:null,lastChat:0,lastReact:0});
      }
      clearTimeout(target.expire);ws.room=code;broadcast(target);return;
    }
    case "leave":leave(ws);return send(ws,{t:"left"});
  }
  if(!r||!m)return;
  switch(msg.t){
    case "seat":{
      const t=msg.team;
      if(r.auction||!Number.isInteger(t)||t<0||t>=IPL.length||list(r).some(x=>x.team===t&&x!==m))return;
      m.team=t;return broadcast(r);
    }
    case "mode":if(r.host===id&&!r.auction&&MODES[msg.mode]){r.mode=msg.mode;broadcast(r)}return;
    case "start":{
      if(r.host!==id||r.auction||m.team===null)return;
      // Franchises in play: every claimed franchise, then AI franchises, up to what the player list can fill.
      const cap=Auction.capacity(r.mode),humans=[...new Set(list(r).map(x=>x.team).filter(t=>t!==null))];
      if(humans.length>cap)return err(ws,`${MODES[r.mode].name} supports up to ${cap} franchises with the current player list. Pick another format or ask players to leave.`);
      const ai=IPL.map((_,t)=>t).filter(t=>!humans.includes(t)).slice(0,cap-humans.length);
      r.auction=Auction.create(r.mode,[...humans,...ai].sort((x,y)=>x-y));startLoop(r);broadcast(r);return;
    }
    case "reset":if(r.host===id&&r.auction?.phase==="done"){r.auction=null;r.results=null;broadcast(r)}return;
    case "bid":if(r.auction&&m.team!==null&&Auction.place(r.auction,m.team))broadcast(r);return;
    case "chat":{
      const text=clean(msg.text,200),now=Date.now();
      if(!text||now-m.lastChat<300)return;
      m.lastChat=now;r.chat=[...r.chat,{name:m.name,text,t:now}].slice(-100);return broadcast(r);
    }
    case "react":{
      const now=Date.now();
      if(!REACTIONS.has(msg.emoji)||now-m.lastReact<150)return;
      m.lastReact=now;r.feed=[...r.feed,{name:m.name,emoji:msg.emoji,t:now}].slice(-6);return broadcast(r);
    }
  }
}
