import {logo} from "../components/team-logo.js";
import {MODES} from "../config/modes.js";
import {IPL, setTeams} from "../data/teams.js";
import {resetAuction} from "./auction.js";
import {state} from "../state.js";
import {app} from "../utils/dom.js";
import {cr} from "../utils/format.js";
/* ===== LOBBY ===== */
let ROOM=null,SEATS=null;
const mkCode=()=>Array.from({length:6},()=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random()*32)]).join("");
export function lobby(){ROOM=ROOM||mkCode();SEATS=SEATS||IPL.map(()=>"open");const m=MODES[state.mode],$=i=>document.getElementById(i);
 app.innerHTML=`<h1 style="font-size:30px;margin-top:22px">Lobby</h1><p class="sub">Set up your room. Friends can't actually join yet because that needs a backend.</p>
<div class="lobby"><div class="glass" style="padding:20px"><div class="tag">Room code</div><div class="disp num" style="font-size:40px;letter-spacing:.14em;margin:4px 0 12px">${ROOM}</div>
<div class="row"><button class="btn" id="cp">Copy code</button><button class="btn" id="nc">New code</button></div>
<div class="tag" style="margin:22px 0 6px">Join with a code</div><div class="row" style="flex-wrap:nowrap"><input id="jc" maxlength="6" placeholder="6-character code" aria-label="Room code" style="text-transform:uppercase"><button class="btn" id="jb">Join</button></div><div class="note" id="jm" role="status"></div></div>
<div class="glass" style="padding:20px"><div class="tag">Format</div><select id="md2" aria-label="Auction format" style="margin:6px 0 4px">${Object.entries(MODES).map(([k,v])=>`<option value="${k}" ${k===state.mode?"selected":""}>${v.name}</option>`).join("")}</select><div class="note" style="margin-bottom:12px">${m.desc} ${m.lots} lots · ${cr(m.purse)} purse · ${m.timer}s timer.</div>
<div class="tag" style="margin:12px 0 4px">Your franchise</div><select id="mt" aria-label="Your franchise">${IPL.map((t,i)=>`<option value="${i}" ${i===state.myTeam?"selected":""}>${t}</option>`).join("")}</select>
<div class="tag" style="margin:14px 0 4px">Franchises (${IPL.length})</div>${IPL.map((t,i)=>`<div class="fr"><div class="tw">${logo(t)}<div>${t}<small>${i===state.myTeam?"Host (you)":SEATS[i]==="open"?"Open for a friend. AI fills if empty":"AI"}</small></div></div>${i!==state.myTeam?`<button class="btn" data-s="${i}" style="min-height:36px;padding:4px 12px;font-size:13px">${SEATS[i]==="open"?"Set AI":"Reopen"}</button>`:""}</div>`).join("")}
<button class="btn ac" id="go" style="width:100%;margin-top:16px;min-height:50px">Start auction</button></div></div>`;
 $("cp").onclick=e=>{try{navigator.clipboard.writeText(ROOM).catch(()=>{})}catch(x){}e.currentTarget.textContent="Copied"};
 $("nc").onclick=()=>{ROOM=mkCode();lobby()};
 $("mt").onchange=e=>{state.myTeam=+e.target.value;setTeams();lobby()};
 $("md2").onchange=e=>{state.mode=e.target.value;lobby()};
 $("jb").onclick=()=>{const v=$("jc").value.trim().toUpperCase();$("jm").textContent=!/^[A-Z0-9]{6}$/.test(v)?"Codes are 6 letters or numbers.":v===ROOM?"That is your own room.":"No room found. Joining friends' rooms needs a backend."};
 app.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const i=+b.dataset.s;SEATS[i]=SEATS[i]==="open"?"ai":"open";lobby()});
 $("go").onclick=()=>{resetAuction();location.hash="#auction"};if(state.focusJoin){state.focusJoin=false;$("jc").focus()}}
