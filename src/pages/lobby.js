import {state} from "../state.js";
import {app} from "../utils/dom.js";
import {MODES} from "../config/modes.js";
import {cr} from "../utils/format.js";
import {esc} from "../utils/text.js";
import {IPL, setTeams} from "../data/teams.js";
import {logo} from "../components/team-logo.js";
import {resetAuction} from "./auction.js";
import {REACTIONS, room, send, subscribe, joinRoom, leaveRoom, probeRoom} from "../services/realtime.js";

let ROOM=null,SEATS=null,unsub=null;
const CODE="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const mkCode=()=>Array.from({length:6},()=>CODE[Math.floor(Math.random()*CODE.length)]).join("");
const time=t=>new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const $=i=>document.getElementById(i);

export function stopLobby(){if(unsub)unsub();unsub=null}
function ensureName(){
  const v=($("nm").value||"").trim();
  if(!v){$("nmm").textContent="Enter your name to continue.";$("nm").focus();return false}
  if(v!==state.name||room.code!==ROOM){state.name=v;try{localStorage.setItem("cb_name",v)}catch(e){}joinRoom(ROOM)}
  $("nmm").textContent="";return true;
}
function refresh(){
  if(!$("ppl"))return;
  $("ppl").innerHTML=[...room.people.values()].map(n=>`<span class="chip">${esc(n)}</span>`).join("")||'<span class="note">Enter your name to join this room.</span>';
  $("cht").innerHTML=room.chat.map(m=>`<div><small>${time(m.t)}</small> <b>${esc(m.name||"Guest")}</b>: ${esc(m.text)}</div>`).join("")||'<div class="note">No messages yet.</div>';
  $("cht").scrollTop=1e9;
  $("fd").textContent=room.feed.slice(-4).map(m=>`${m.name||"Guest"} ${m.emoji}`).join(" · ");
}
export function lobby(){
  stopLobby();ROOM=ROOM||mkCode();SEATS=SEATS||IPL.map(()=>"open");
  try{state.name=state.name||localStorage.getItem("cb_name")||""}catch(e){}
  if(state.name&&room.code!==ROOM)joinRoom(ROOM);
  const m=MODES[state.mode];
  app.innerHTML=`<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub">Chat and reactions sync between tabs of this browser. Playing with friends on other devices needs a backend.</p>
<div class="lobby"><div class="glass" style="padding:20px">
<label class="tag" for="nm">Your name</label><input id="nm" maxlength="20" autocomplete="nickname" placeholder="Enter your name" value="${esc(state.name||"")}" style="margin:6px 0 4px"><div class="note" id="nmm" role="status"></div>
<div class="tag" style="margin-top:14px">Room code</div><div class="disp num" style="font-size:40px;letter-spacing:.14em;margin:4px 0 12px">${ROOM}</div>
<div class="row"><button class="btn" id="cp">Copy code</button><button class="btn" id="nc">New code</button></div>
<div class="tag" style="margin:22px 0 6px">Join with a code</div><div class="row" style="flex-wrap:nowrap"><input id="jc" maxlength="6" placeholder="6-character code" aria-label="Room code" style="text-transform:uppercase"><button class="btn" id="jb">Join</button></div><div class="note" id="jm" role="status"></div>
<div class="tag" style="margin:18px 0 6px">In this room</div><div class="chips" id="ppl"></div></div>
<div class="glass" style="padding:20px"><div class="tag">Format</div><select id="md2" aria-label="Auction format" style="margin:6px 0 4px">${Object.entries(MODES).map(([k,v])=>`<option value="${k}" ${k===state.mode?"selected":""}>${v.name}</option>`).join("")}</select><div class="note" style="margin-bottom:12px">${m.desc} ${m.lots} lots · ${cr(m.purse)} purse · ${m.timer}s timer.</div>
<div class="tag" style="margin:12px 0 4px">Your franchise</div><select id="mt" aria-label="Your franchise">${IPL.map((t,i)=>`<option value="${i}" ${i===state.myTeam?"selected":""}>${t}</option>`).join("")}</select>
<div class="tag" style="margin:14px 0 4px">Franchises (${IPL.length})</div>${IPL.map((t,i)=>`<div class="fr"><div class="tw">${logo(t)}<div>${t}<small>${i===state.myTeam?"Host (you)":SEATS[i]==="open"?"Open for a friend. AI fills if empty":"AI"}</small></div></div>${i!==state.myTeam?`<button class="btn" data-s="${i}" style="min-height:36px;padding:4px 12px;font-size:13px">${SEATS[i]==="open"?"Set AI":"Reopen"}</button>`:""}</div>`).join("")}
<button class="btn ac" id="go" style="width:100%;margin-top:16px;min-height:50px">Start auction</button></div></div>
<div class="glass" style="padding:20px;margin-top:14px"><div class="tag">Room chat</div><div class="chat" id="cht" aria-live="polite"></div>
<div class="row" style="flex-wrap:nowrap;margin-top:8px"><input id="cm" maxlength="200" placeholder="Message" aria-label="Chat message"><button class="btn" id="cs">Send</button></div>
<div class="react" style="margin-top:12px">${REACTIONS.map(e=>`<button class="btn" data-act="react" data-arg="${e}" aria-label="React ${e}">${e}</button>`).join("")}</div><div class="note" id="fd"></div></div>`;
  $("nm").onchange=ensureName;
  $("cp").onclick=e=>{if(!ensureName())return;try{navigator.clipboard.writeText(ROOM).catch(()=>{})}catch(x){}e.currentTarget.textContent="Copied"};
  $("nc").onclick=()=>{leaveRoom();ROOM=mkCode();lobby()};
  $("md2").onchange=e=>{state.mode=e.target.value;lobby()};
  $("mt").onchange=e=>{state.myTeam=+e.target.value;setTeams();lobby()};
  $("jb").onclick=async()=>{
    if(!ensureName())return;
    const v=$("jc").value.trim().toUpperCase(),o=$("jm");
    if(!/^[A-Z0-9]{6}$/.test(v)){o.textContent="Codes are 6 letters or numbers.";return}
    if(v===ROOM){o.textContent="That is your own room.";return}
    o.textContent="Looking for room…";
    if(await probeRoom(v)){ROOM=v;joinRoom(v);lobby()}else o.textContent="No room found. Rooms only sync between tabs of this browser until a backend exists.";
  };
  app.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const i=+b.dataset.s;SEATS[i]=SEATS[i]==="open"?"ai":"open";lobby()});
  const chat=()=>{if(!ensureName())return;const v=$("cm").value.trim();if(!v)return;send({type:"chat",text:v.slice(0,200)});$("cm").value=""};
  $("cs").onclick=chat;$("cm").onkeydown=e=>{if(e.key==="Enter")chat()};
  $("go").onclick=()=>{if(!ensureName())return;resetAuction();location.hash="#auction"};
  unsub=subscribe(refresh);refresh();
  if(state.focusJoin){state.focusJoin=false;$("jc").focus()}else if(!state.name)$("nm").focus();
}
