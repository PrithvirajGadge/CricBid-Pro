import {photoHTML} from "../components/photo.js";
import {baseOf} from "../config/modes.js";
import {BAT, BOWL, PLAYERS, STAT_KEYS} from "../data/players.js";
import {importImgs, photoKey} from "../services/image-store.js";
import {registerAction} from "../ui/actions.js";
import {app} from "../utils/dom.js";
import {cr, dash} from "../utils/format.js";
/* ===== DIRECTORY ===== */
const uniq=k=>[...new Set(PLAYERS.map(p=>p[k]))].sort();
export function players(){const opt=(l,a)=>`<option value="">${l}</option>`+a.map(x=>`<option>${x}</option>`).join("");
 app.innerHTML=`<h1 style="font-size:32px;margin-top:24px">Players</h1><p class="sub">${PLAYERS.length} players. Identity data only; career statistics are pending verification and shown as "—".</p><div class="row" style="align-items:center"><label class="btn">Import images<input type="file" multiple accept="image/*" class="hide" id="bi"></label><span class="note" id="bm">Name files like virat-kohli.jpg or csk.png to match players and team logos.</span></div>
<div class="tools"><input id="q" placeholder="Search by name" aria-label="Search players">
<select id="fr" aria-label="Role">${opt("All roles",uniq("role"))}</select><select id="fn" aria-label="Nationality">${opt("All nationalities",uniq("nationality"))}</select>
<select id="fb" aria-label="Batting style">${opt("Batting style",Object.values(BAT))}</select><select id="fw" aria-label="Bowling style">${opt("Bowling style",Object.values(BOWL))}</select>
<select id="so" aria-label="Sort"><option value="name">Sort: Name</option><option value="stats.runs">Runs</option><option value="stats.wickets">Wickets</option><option value="stats.strikeRate">Strike rate</option><option value="base">Base price</option></select></div>
<div class="grid" id="g"></div><div id="em" class="empty hide">No players match these filters.</div>`;
 const ids=["q","fr","fn","fb","fw","so"],E=Object.fromEntries(ids.map(i=>[i,document.getElementById(i)]));
 const val=(p,k)=>k==="base"?baseOf(p):k.startsWith("stats.")?p.stats[k.slice(6)]:p.name;
 const draw=()=>{let l=PLAYERS.filter(p=>p.name.toLowerCase().includes(E.q.value.toLowerCase())&&(!E.fr.value||p.role===E.fr.value)&&(!E.fn.value||p.nationality===E.fn.value)&&(!E.fb.value||p.battingStyle===E.fb.value)&&(!E.fw.value||p.bowlingStyle===E.fw.value));
  const k=E.so.value;l.sort((a,b)=>{const x=val(a,k),y=val(b,k);if(k==="name")return x.localeCompare(y);if(x==null&&y==null)return a.name.localeCompare(b.name);if(x==null)return 1;if(y==null)return -1;return y-x});
  document.getElementById("g").innerHTML=l.map(p=>`<button class="pc card" data-act="open-player" data-arg="${p.id}">${photoHTML(p)}<h3>${p.displayName}</h3><div class="m">${p.role} · ${p.nationality}</div><div class="k"><span>Runs ${dash(p.stats.runs)} · Wkts ${dash(p.stats.wickets)}</span><span class="num">${cr(baseOf(p))}</span></div></button>`).join("");
  document.getElementById("em").classList.toggle("hide",l.length>0)};
 ids.forEach(i=>E[i].oninput=draw);draw();document.getElementById("bi").onchange=async e=>{const r=await importImgs([...e.target.files]);document.getElementById("bm").textContent=r.ok+" imported"+(r.miss?", "+r.miss+" not matched or too large":"");if(r.ok)setTimeout(players,700)}}
function openP(id){const p=PLAYERS.find(x=>x.id===id);closeModal();const d=document.createElement("div");d.className="modal";d.id="md";d.onclick=e=>{if(e.target===d)closeModal()};
 d.innerHTML=`<div class="mbox glass" role="dialog" aria-label="${p.displayName}"><div>${photoHTML(p)}<label class="btn" style="width:100%;margin-top:10px;font-size:13px">Replace photo<input type="file" accept="image/*" class="hide" id="up"></label>${p.imageCredit?`<div class="note">${p.imageCredit}</div>`:""}</div>
<div><div style="display:flex;justify-content:space-between;gap:8px"><h2>${p.name}</h2><button class="btn" data-act="close-modal" aria-label="Close">✕</button></div><div class="tag" style="margin:4px 0 12px">${p.role} · ${p.nationality} · ${p.overseas?"Overseas":"Domestic"}</div>
<div class="kv"><span>Batting style</span><span>${p.battingStyle}</span></div><div class="kv"><span>Bowling style</span><span>${p.bowlingStyle}</span></div><div class="kv"><span>Date of birth</span><span>${dash(p.dob)}</span></div>
<div class="kv"><span>Auction base (default)</span><span class="num">${cr(baseOf(p))}</span></div><div class="kv"><span>Previous price</span><span>${dash(p.previousPrice)}</span></div>
<div class="tag" style="margin:14px 0 4px">${p.statsScope} statistics</div>${STAT_KEYS.map(k=>`<div class="kv"><span>${k.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase())}</span><span class="num">${dash(p.stats[k])}</span></div>`).join("")}
<div class="note">Source: ${dash(p.statsSource)} · Verification: ${p.verified?"verified":"not verified"}</div></div></div>`;
 document.body.appendChild(d);d.querySelector("#up").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{localStorage.setItem(photoKey(id),r.result)}catch(x){}players();openP(id)};r.readAsDataURL(f)}}
export function closeModal(){const m=document.getElementById("md");if(m)m.remove()}
addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});

registerAction("open-player",id=>openP(id));
registerAction("close-modal",closeModal);
