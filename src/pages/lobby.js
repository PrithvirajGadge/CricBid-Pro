import {state} from "../state.js";
import {app} from "../utils/dom.js";
import {capacity} from "../config/pool.js";
import {MODES} from "../config/modes.js";
import {cr, rolesLabel} from "../utils/format.js";
import {esc} from "../utils/text.js";
import {IPL, TM} from "../data/teams.js";
import {logo} from "../components/team-logo.js";
import {registerAction} from "../ui/actions.js";
import {REACTIONS, net, rt, subscribe} from "../services/realtime.js";

let unsub=null,shown=null;
const $=i=>document.getElementById(i);
const time=t=>new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const savedName=()=>{try{return localStorage.getItem("cb_name")||""}catch(e){return""}};

// A format card. With `act` it is selectable (host), without it it is read-only.
function modeCard(k,sel,act){
  const m=MODES[k];
  const body=`<b>${m.name}</b><p>${m.desc}</p><span class="tag num">${m.perTeam} players per team · ${cr(m.purse)} purse · ${m.timer}s timer</span><span class="roles">Compulsory roles per team: ${rolesLabel(m.roles)}</span><span class="tag">${capacity(k)>=10?"All 10 franchises":"Up to "+capacity(k)+" franchises"}</span>`;
  return act?`<button class="mc ${sel?"sel":""}" data-act="${act}" data-arg="${k}" aria-pressed="${sel}">${body}</button>`:`<div class="mc ${sel?"sel":""}">${body}</div>`;
}
const modeCards=(sel,act)=>Object.keys(MODES).map(k=>modeCard(k,k===sel,act)).join("");

export function stopLobby(){if(unsub)unsub();unsub=null;shown=null}
export function lobby(){stopLobby();unsub=subscribe(update);update()}

function outView(){return `<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub">Create a room and share its code, or join a friend's room. Everyone in a room sees bids, chat and reactions live.</p>
<div class="lobby out"><div class="glass" style="padding:20px"><label class="tag" for="nm">Your name</label><input id="nm" maxlength="20" autocomplete="nickname" placeholder="Enter your name" value="${esc(savedName())}" style="margin:6px 0 4px"><div class="note" id="srv" role="status"></div>
<div class="tag" style="margin:16px 0 8px">Choose a format</div><div class="mcards" id="mc">${modeCards(state.mode,"pick-format")}</div>
<div class="tag" style="margin:16px 0 6px">Your franchise</div><select id="mt" aria-label="Your franchise">${IPL.map((t,i)=>`<option value="${i}">${t}</option>`).join("")}</select>
<button class="btn ac" id="mk" style="width:100%;margin-top:16px;min-height:50px">Create lobby</button></div>
<div class="glass" style="padding:20px"><div class="tag">Join with a code</div><input id="jc" maxlength="6" placeholder="6-character code" aria-label="Room code" style="text-transform:uppercase;margin-top:6px"><button class="btn" id="jb" style="width:100%;margin-top:12px">Join lobby</button><div class="note" id="jm" role="status"></div></div></div>`}
function inView(){return `<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub" id="st"></p>
<div class="glass" style="padding:20px"><div class="tag">Pick your franchise</div><div class="tgrid" id="tg"></div></div>
<div class="lobby" style="margin-top:14px"><div class="glass" style="padding:20px"><div class="tag">Room code</div><div class="disp num" id="rc" style="font-size:40px;letter-spacing:.14em;margin:4px 0 12px"></div>
<div class="row"><button class="btn" id="cp">Copy code</button><button class="btn" data-act="leave">Leave lobby</button></div>
<div class="tag" style="margin:18px 0 4px">Players in this room · <span id="pc"></span></div><div id="ppl"></div></div>
<div class="glass" style="padding:20px"><div class="tag" style="margin-bottom:8px">Format</div><div id="fmt"></div><div id="act" style="margin-top:14px"></div><div class="note" id="err" role="status"></div></div></div>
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
    $("mk").onclick=()=>{const n=name();if(n)rt.create(n,state.mode,+$("mt").value)};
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
  $("st").textContent=r.isHost?"You are the host. Pick a franchise and a format, then start when everyone has joined.":"Pick a franchise. The host starts the auction.";
  $("rc").textContent=r.code;
  $("tg").innerHTML=IPL.map((t,i)=>{
    const owner=r.seats[i],mine=r.me===i;
    const st=mine?"You":owner?esc(owner):"Take";
    const inner=`${logo(t)}<b>${t}</b><span class="st">${st}</span>`;
    return owner===null?`<button class="tcard free" data-act="seat" data-arg="${i}" aria-label="Take ${t}">${inner}</button>`:`<div class="tcard ${mine?"me":"taken"}">${inner}</div>`}).join("");
  $("pc").textContent=r.members.length;
  $("ppl").innerHTML=r.members.map(m=>`<div class="item"><span class="av">${esc((m.name[0]||"?").toUpperCase())}</span><div><b>${esc(m.name)}</b><div class="tag">${m.team!=null?IPL[m.team]:"Spectator"}</div></div><div class="r">${m.team!=null?logo(IPL[m.team]):""}${m.host?'<span class="chip">host</span> ':""}${m.online?"":'<span class="chip">offline</span>'}</div></div>`).join("");
  $("fmt").innerHTML=r.isHost?`<div class="mcards two">${modeCards(r.mode,"room-format")}</div>`:`<div class="mcards one">${modeCard(r.mode,true,null)}</div>`;
  $("act").innerHTML=r.isHost?'<button class="btn ac" data-act="start" style="width:100%;min-height:50px">Start auction</button>':'<div class="note">Waiting for the host to start the auction.</div>';
  $("cht").innerHTML=r.chat.map(m=>`<div><small>${time(m.t)}</small> <b>${esc(m.name)}</b>: ${esc(m.text)}</div>`).join("")||'<div class="note">No messages yet.</div>';
  if(net.error){$("err").textContent=net.error;net.error=""}
  $("cht").scrollTop=1e9;
  $("fd").textContent=r.feed.slice(-4).map(m=>`${m.name} ${m.emoji}`).join(" · ");
}
registerAction("seat",t=>rt.seat(+t));
registerAction("start",()=>rt.start());
registerAction("leave",()=>rt.leave());
registerAction("room-format",k=>rt.mode(k));
registerAction("pick-format",k=>{state.mode=k;document.querySelectorAll('[data-act="pick-format"]').forEach(b=>{const on=b.dataset.arg===k;b.classList.toggle("sel",on);b.setAttribute("aria-pressed",on)})});
