// Room messaging for chat, presence and reactions.
// Transport: BroadcastChannel, which syncs tabs of the SAME browser only.
// For people on different devices, replace post()/channel setup with a WebSocket client; the rest of the app stays the same.
import {state} from "../state.js";

export const REACTIONS=["❤️","😂","🔥","👍","👏"];
export const room={code:null,people:new Map(),chat:[],feed:[]};
const me=Math.random().toString(36).slice(2,9);
const subs=new Set();
let ch=null;
const emit=()=>subs.forEach(f=>f());
const raw=m=>{if(ch)ch.postMessage({...m,from:me,name:state.name,t:Date.now()})};

function handle(m){
  if(m.type==="ping"){raw({type:"here"});return}
  if(m.type==="hello"||m.type==="here"){room.people.set(m.from,m.name);if(m.type==="hello")raw({type:"here"})}
  else if(m.type==="bye")room.people.delete(m.from);
  else if(m.type==="chat")room.chat.push(m);
  else if(m.type==="react")room.feed=[...room.feed,m].slice(-6);
  emit();
}
export function joinRoom(code){
  if(room.code===code&&ch){room.people.set(me,state.name);raw({type:"hello"});emit();return}
  leaveRoom();
  Object.assign(room,{code,people:new Map([[me,state.name]]),chat:[],feed:[]});
  if(typeof BroadcastChannel==="undefined")return;
  ch=new BroadcastChannel("cricbid-"+code);
  ch.onmessage=e=>handle(e.data);
  raw({type:"hello"});emit();
}
export function leaveRoom(){if(ch){raw({type:"bye"});ch.close()}ch=null;room.code=null;room.people=new Map()}
export function send(m){const msg={...m,from:me,name:state.name,t:Date.now()};if(ch)ch.postMessage(msg);handle(msg)}
export const subscribe=f=>{subs.add(f);return()=>subs.delete(f)};
export function probeRoom(code){return new Promise(res=>{
  if(typeof BroadcastChannel==="undefined")return res(false);
  const t=new BroadcastChannel("cricbid-"+code);
  const done=v=>{t.close();res(v)};
  t.onmessage=e=>{if(e.data.type==="here")done(true)};
  t.postMessage({type:"ping",from:me+"p",t:Date.now()});
  setTimeout(()=>done(false),900);
})}
