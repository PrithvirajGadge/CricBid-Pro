import {photoHTML} from "../components/photo.js";
import {logo} from "../components/team-logo.js";
import {CFG, applyMode, baseOf} from "../config/modes.js";
import {IPL, tn} from "../data/teams.js";
import {Engine} from "../engine/auction-engine.js";
import {state} from "../state.js";
import {registerAction} from "../ui/actions.js";
import {app} from "../utils/dom.js";
import {cr, dash} from "../utils/format.js";
let A=null,tick=null;
export function auction(){if(!A||A.done){applyMode();A=Engine.init()}announce(true);paint();tick=setInterval(step,1000)}
function announce(){const p=A.pool[A.i];A.bid=baseOf(p);A.log.unshift(`Lot ${A.i+1}: ${p.displayName} up at ${cr(A.bid)}`)}
function bid(t){if(A.busy||A.done||!Engine.canBid(A,t))return;const nb=Engine.next(A);A.bid=nb;A.lead=t;A.t=Math.max(A.t,8);A.log.unshift(`${tn(t)} bids ${cr(nb)}`);paint()}
function step(){if(A.busy||A.done)return;A.t--;if(A.t>2&&A.t<11){const m=Engine.aiMove(A);if(m!==null){bid(m);return}}if(A.t<=0)close();paint()}
function close(){A.busy=true;const p=A.pool[A.i];
 if(A.lead===null){A.log.unshift(`${p.displayName} goes UNSOLD`);A.v=["UNSOLD","var(--mu)"]}
 else{A.purse[A.lead]=+(A.purse[A.lead]-A.bid).toFixed(2);A.sq[A.lead].push({p,price:A.bid});A.log.unshift(`SOLD: ${p.displayName} to ${tn(A.lead)} for ${cr(A.bid)}`);A.v=["SOLD","var(--ok)"]}
 paint();setTimeout(()=>{A.v=null;A.i++;if(A.i>=A.pool.length){A.done=true;paint();return}Object.assign(A,Engine.lot());announce();A.busy=false;paint()},2200)}
function paint(){if(location.hash!=="#auction")return;
 if(A.done){clearInterval(tick);const m=A.sq[0];app.innerHTML=`<div class="glass" style="padding:28px;margin-top:20px"><h2>Auction complete</h2><p class="sub">You bought ${m.length} of ${A.pool.length} players. Purse left: ${cr(A.purse[0])}.</p>${m.length?m.map(x=>`<div class="kv"><span>${x.p.displayName} · ${x.p.role}</span><span class="num">${cr(x.price)}</span></div>`).join(""):'<div class="empty">You did not win anyone this time.</div>'}<div class="row" style="margin-top:18px"><button class="btn ac" data-act="play-again">Play again</button><a class="btn" href="#players">Players</a></div></div>`;return}
 const p=A.pool[A.i],can=!A.busy&&Engine.canBid(A,0),lbl=A.lead===0?"You lead":(!can&&!A.busy&&A.purse[0]>=Engine.next(A)?"Overseas limit":"Bid "+cr(Engine.next(A)));
 const ov=A.sq[0].filter(x=>x.p.overseas).length;
 app.innerHTML=`<div class="top glass"><div><b class="disp">Solo Auction</b> <span class="tag" style="margin-left:8px">Lot ${A.i+1} of ${A.pool.length}</span></div><div class="tag"><span style="color:var(--ok)">●</span> Simulated vs AI</div></div>
<div class="auc"><div class="glass">${photoHTML(p)}<h3 style="font-size:19px;margin:12px 0 2px">${p.displayName}</h3><div class="tag" style="margin-bottom:10px">${p.role} · ${p.nationality}${p.overseas?" · Overseas":""}</div>
<div class="kv"><span>Batting</span><span>${p.battingStyle}</span></div><div class="kv"><span>Bowling</span><span style="text-align:right">${p.bowlingStyle}</span></div><div class="kv"><span>IPL runs</span><span>${dash(p.stats.runs)}</span></div><div class="kv"><span>IPL wickets</span><span>${dash(p.stats.wickets)}</span></div><div class="note">Stats pending verification.</div></div>
<div class="glass center"><div class="tag">${A.lead===null?"Base price":"Current bid"}</div><div class="bid num">${cr(A.bid)}</div><div class="tag">${A.lead===null?"No bids yet":"Leading: "+tn(A.lead)}</div>
<div class="timer num ${A.t<=4?"low":""}">00:${String(Math.max(A.t,0)).padStart(2,"0")}</div><div class="tbar"><i style="--a:${Math.max(0,A.t/CFG.timer*100)}%;--b:${Math.max(0,(A.t-1)/CFG.timer*100)}%"></i></div>
<button class="btn ac" ${can?"":"disabled"} data-act="bid" style="min-width:240px;min-height:52px;font-size:16px">${lbl}</button>
<div class="note">Base prices are auction defaults, not official. Bids are simulated, not multiplayer.</div>
<div class="verdict ${A.v?"show":""}"><h2 class="disp" style="color:${A.v?A.v[1]:""}">${A.v?A.v[0]:""}</h2></div></div>
<div class="glass"><div class="tag" style="margin-bottom:6px">Franchises</div>${state.teams.map((t,i)=>`<div class="fr ${A.lead===i?"lead":""}"><div class="tw">${logo(t)}<div>${t}${i===0?" (You)":""}<small>${A.sq[i].length} players · ${A.sq[i].filter(x=>x.p.overseas).length}/${CFG.overseasMax} overseas</small></div></div><div class="num">${cr(A.purse[i])}</div></div>`).join("")}</div></div>
<div class="glass log">${A.log.slice(0,12).map(l=>`<div>${l}</div>`).join("")}</div>
<div class="sticky"><button class="btn ac" ${can?"":"disabled"} data-act="bid">${lbl}</button></div>`}

export function stopAuction(){clearInterval(tick)}
export function resetAuction(){A=null}
registerAction("bid",()=>bid(0));
registerAction("play-again",()=>{A=null;auction()});
