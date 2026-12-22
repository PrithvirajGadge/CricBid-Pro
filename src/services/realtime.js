// WebSocket client. The server owns all room and auction state; this module mirrors it in `net.room`.
export const REACTIONS=["❤️","😂","🔥","👍","👏"];
const clientId=(()=>{try{let v=sessionStorage.getItem("cb_cid");if(!v){v=crypto.randomUUID().replace(/-/g,"");sessionStorage.setItem("cb_cid",v)}return v}catch(e){return Math.random().toString(36).slice(2)+Date.now().toString(36)}})();
export const net={connected:false,room:null,error:""};
const subs=new Set(),emit=()=>subs.forEach(f=>f());
export const subscribe=f=>{subs.add(f);return()=>subs.delete(f)};
const url=import.meta.env?.VITE_WS_URL||`${location.protocol==="https:"?"wss":"ws"}://${location.host}/ws`;
let ws=null,tries=0;
const store=(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}};

function raw(m){
  if(ws&&ws.readyState===1)ws.send(JSON.stringify({...m,clientId}));
  else{net.error="Not connected to the server.";emit()}
}
export function connect(){
  if(ws&&ws.readyState<2)return;
  ws=new WebSocket(url);
  ws.onopen=()=>{ // resume a room after a refresh or dropped connection
    net.connected=true;tries=0;net.error="";
    let room=null,name=null;try{room=sessionStorage.getItem("cb_room");name=localStorage.getItem("cb_name")}catch(e){}
    if(room&&name)raw({t:"join",code:room,name});
    emit();
  };
  ws.onmessage=e=>{
    let m;try{m=JSON.parse(e.data)}catch{return}
    if(m.t==="room"){net.room=m.room;store("cb_room",m.room.code)}
    else if(m.t==="left"){net.room=null;store("cb_room",null)}
    else if(m.t==="error"){net.error=m.msg;if(m.code==="NOROOM"){net.room=null;store("cb_room",null)}}
    emit();
  };
  ws.onclose=()=>{net.connected=false;emit();setTimeout(connect,Math.min(5000,500*2**tries++))};
}
export const rt={
  create:(name,mode,team)=>raw({t:"create",name,mode,team}),
  join:(code,name)=>raw({t:"join",code,name}),
  seat:team=>raw({t:"seat",team}),mode:mode=>raw({t:"mode",mode}),
  start:()=>raw({t:"start"}),bid:()=>raw({t:"bid"}),reset:()=>raw({t:"reset"}),
  chat:text=>raw({t:"chat",text}),react:emoji=>raw({t:"react",emoji}),leave:()=>raw({t:"leave"})
};
