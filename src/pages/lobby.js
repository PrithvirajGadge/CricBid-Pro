import {state} from "../state.js";
import {app} from "../utils/dom.js";
import {MODES} from "../config/modes.js";
import {cr} from "../utils/format.js";
import {esc} from "../utils/text.js";
import {IPL, TM} from "../data/teams.js";
import {logo} from "../components/team-logo.js";
import {registerAction} from "../ui/actions.js";
import {REACTIONS, net, rt, subscribe} from "../services/realtime.js";

let unsub=null,shown=null;
const $=i=>document.getElementById(i);
const time=t=>new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const modeOpts=sel=>Object.entries(MODES).map(([k,v])=>`<option value="${k}" ${k===sel?"selected":""}>${v.name}</option>`).join("");
const savedName=()=>{try{return localStorage.getItem("cb_name")||""}catch(e){return""}};

export function stopLobby(){if(unsub)unsub();unsub=null;shown=null}
export function lobby(){stopLobby();unsub=subscribe(update);update()}

function outView(){return `<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub">Create a room and share its code, or join a friend's room. Everyone in a room sees bids, chat and reactions live.</p>
<div class="lobby"><div class="glass" style="padding:20px"><label class="tag" for="nm">Your name</label><input id="nm" maxlength="20" autocomplete="nickname" placeholder="Enter your name" value="${esc(savedName())}" style="margin:6px 0 4px"><div class="note" id="srv" role="status"></div>
<div class="tag" style="margin-top:14px">Format</div><select id="md2" aria-label="Auction format" style="margin-top:6px">${modeOpts(state.mode)}</select>
<div class="tag" style="margin-top:14px">Your franchise</div><select id="mt" aria-label="Your franchise" style="margin-top:6px">${IPL.map((t,i)=>`<option value="${i}">${t}</option>`).join("")}</select>
<button class="btn ac" id="mk" style="width:100%;margin-top:16px;min-height:50px">Create lobby</button></div>
<div class="glass" style="padding:20px"><div class="tag">Join with a code</div><input id="jc" maxlength="6" placeholder="6-character code" aria-label="Room code" style="text-transform:uppercase;margin-top:6px"><button class="btn" id="jb" style="width:100%;margin-top:12px">Join lobby</button><div class="note" id="jm" role="status"></div></div></div>`}
function inView(){return `<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub" id="st"></p>
<div class="lobby"><div class="glass" style="padding:20px"><div class="tag">Room code</div><div class="disp num" id="rc" style="font-size:40px;letter-spacing:.14em;margin:4px 0 12px"></div>
<div class="row"><button class="btn" id="cp">Copy code</button><button class="btn" data-act="leave">Leave lobby</button></div>
<div class="tag" style="margin:18px 0 6px">In this room</div><div class="chips" id="ppl"></div><div id="fmt" style="margin-top:16px"></div></div>
<div class="glass" style="padding:20px"><div class="tag">Franchises</div><div id="tl"></div><div id="act" style="margin-top:14px"></div></div></div>
<div class="glass" style="padding:20px;margin-top:14px"><div class="tag">Room chat</div><div class="chat" id="cht" aria-live="polite"></div>
<div class="row" style="flex-wrap:nowrap;margin-top:8px"><input id="cm" maxlength="200" placeholder="Message" aria-label="Chat message"><button class="btn" id="cs">Send</button></div>
<div class="react" style="margin-top:12px">${REACTIONS.map(e=>`<button class="btn" data-act="react" data-arg="${e}" aria-label="React ${e}">${e}</button>`).join("")}</div><div class="note" id="fd"></div></div>`}

function name(){
  const v=$("nm").value.trim();
  if(!v){$("srv").textContent="Enter your name to continue.";$("nm").focus();return null}
  try{localStorage.setItem("cb_name",v)}catch(e){}
  return v;
}
function bind(mode){
  if(mode==="out"){
    $("md2").onchange=e=>{state.mode=e.target.value};
    $("mk").onclick=()=>{const n=name();if(n)rt.create(n,$("md2").value,+$("mt").value)};
    $("jb").onclick=()=>{
      const n=name();if(!n)return;
      const c=$("jc").value.trim().toUpperCase();
      if(!/^[A-Z0-9]{6}$/.test(c)){$("jm").textContent="Codes are 6 letters or numbers.";return}
      $("jm").textContent="Joining…";rt.join(c,n);
    };
    if(state.focusJoin){state.focusJoin=false;$("jc").focus()}else if(!$("nm").value)$("nm").focus();
  }else{
    $("cp").onclick=e=>{try{navigator.clipboard.writeText(net.room.code).catch(()=>{})}catch(x){}e.currentTarget.textContent="Copied"};
    const chat=()=>{const v=$("cm").value.trim();if(!v)return;rt.chat(v);$("cm").value=""};
    $("cs").onclick=chat;$("cm").onkeydown=e=>{if(e.key==="Enter")chat()};
  }
}
function update(){
  if(location.hash!=="#lobby")return;
  const r=net.room;
  if(r&&r.status==="live"){location.hash="#auction";return}
  const mode=r?"in":"out";
  if(shown!==mode){app.innerHTML=r?inView():outView();shown=mode;bind(mode)}
  if(!r){
    const msg=!net.connected?"Connecting to the server… If this stays, start it with npm run server.":net.error;
    if($("srv"))$("srv").textContent=msg&&!$("nm").value.trim()?msg:(net.error||"");
    if($("jm")&&net.error)$("jm").textContent=net.error;
    if(net.error&&net.connected)net.error="";
    return;
  }
  $("st").textContent=r.isHost?"You are the host. Pick a format and start when everyone has joined.":"Waiting for the host to start the auction.";
  $("rc").textContent=r.code;
  $("ppl").innerHTML=r.members.map(m=>`<span class="chip">${esc(m.name)}${m.team!=null?" · "+TM[m.team][0]:""}${m.host?" · host":""}${m.online?"":" · offline"}</span>`).join("");
  if(document.activeElement!==$("md3")){
    $("fmt").innerHTML=r.isHost?`<div class="tag" style="margin-bottom:6px">Format</div><select id="md3" aria-label="Auction format">${modeOpts(r.mode)}</select><div class="note">${MODES[r.mode].desc} ${MODES[r.mode].lots} lots · ${cr(MODES[r.mode].purse)} purse · ${MODES[r.mode].timer}s timer.</div>`
      :`<div class="tag">Format</div><div>${MODES[r.mode].name}</div><div class="note">${MODES[r.mode].lots} lots · ${cr(MODES[r.mode].purse)} purse · ${MODES[r.mode].timer}s timer.</div>`;
    if($("md3"))$("md3").onchange=e=>rt.mode(e.target.value);
  }
  $("tl").innerHTML=IPL.map((t,i)=>{
    const owner=r.seats[i];
    const btn=owner===null&&r.me!==i?`<button class="btn" data-act="seat" data-arg="${i}" style="min-height:36px;padding:4px 12px;font-size:13px">Take</button>`:"";
    return `<div class="fr"><div class="tw">${logo(t)}<div>${t}<small>${i===r.me?"You":owner?esc(owner):"AI-controlled"}</small></div></div>${btn}</div>`}).join("");
  $("act").innerHTML=r.isHost?'<button class="btn ac" data-act="start" style="width:100%;min-height:50px">Start auction</button>':"";
  $("cht").innerHTML=r.chat.map(m=>`<div><small>${time(m.t)}</small> <b>${esc(m.name)}</b>: ${esc(m.text)}</div>`).join("")||'<div class="note">No messages yet.</div>';
  $("cht").scrollTop=1e9;
  $("fd").textContent=r.feed.slice(-4).map(m=>`${m.name} ${m.emoji}`).join(" · ");
}
registerAction("seat",t=>rt.seat(+t));
registerAction("start",()=>rt.start());
registerAction("leave",()=>rt.leave());
