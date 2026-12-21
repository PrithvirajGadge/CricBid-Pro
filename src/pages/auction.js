import {state} from "../state.js";
import {app} from "../utils/dom.js";
import {applyMode, baseOf, CFG} from "../config/modes.js";
import {cr, dash} from "../utils/format.js";
import {esc} from "../utils/text.js";
import {Engine} from "../engine/auction-engine.js";
import {tn} from "../data/teams.js";
import {logo} from "../components/team-logo.js";
import {photoHTML} from "../components/photo.js";
import {registerAction} from "../ui/actions.js";
import {REACTIONS, room, send, subscribe} from "../services/realtime.js";

let A=null,tick=null,tab="upcoming",unsub=null;
const ROLES=["Batter","Bowler","All-rounder","Wicketkeeper"];
const TABS=[["upcoming","Upcoming sets"],["sold","Sold"],["unsold","Unsold"],["history","History"]];
const setOf=i=>Math.floor(i/5)+1;
const pct=t=>Math.max(0,t/CFG.timer*100)+"%";
const clock=()=>"00:"+String(Math.max(A.t,0)).padStart(2,"0");
const row=(p,right,sub)=>`<div class="item"><div class="th">${photoHTML(p)}</div><div><b>${p.displayName}</b><div class="tag">${sub}</div></div><div class="r num">${right}</div></div>`;
const none=t=>`<div class="note">${t}</div>`;

export function stopAuction(){clearInterval(tick);if(unsub)unsub();unsub=null}
export function resetAuction(){A=null}
export function auction(){
  if(!A||A.done){applyMode();A=Engine.init();A.unsold=[];A.hist=[];announce()}
  unsub=subscribe(paint);paint();tick=setInterval(step,1000);
}
function announce(){A.bid=baseOf(A.pool[A.i])}
function bid(t){if(A.busy||A.done||!Engine.canBid(A,t))return;A.bid=Engine.next(A);A.lead=t;A.t=Math.max(A.t,8);paint()}
function step(){
  if(A.busy||A.done)return;A.t--;
  if(A.t>2&&A.t<11){const m=Engine.aiMove(A);if(m!==null){bid(m);return}}
  if(A.t<=0){close();return}
  tickUI();
}
function tickUI(){ // update only the timer so buttons are never replaced mid-click
  const tm=document.getElementById("tm"),b=document.getElementById("tbi");
  if(!tm||!b)return;
  tm.textContent=clock();tm.classList.toggle("low",A.t<=4);
  const n=b.cloneNode();n.style.setProperty("--a",pct(A.t));n.style.setProperty("--b",pct(A.t-1));b.replaceWith(n);
}
function close(){
  A.busy=true;const p=A.pool[A.i],cur=A;
  if(A.lead===null){A.unsold.push(p);A.v=["UNSOLD","var(--mu)"]}
  else{A.purse[A.lead]=+(A.purse[A.lead]-A.bid).toFixed(2);A.sq[A.lead].push({p,price:A.bid});A.hist.push({lot:A.i+1,p,team:A.lead,price:A.bid,base:baseOf(p)});A.v=["SOLD","var(--ok)"]}
  paint();
  setTimeout(()=>{
    if(A!==cur)return;
    A.v=null;A.i++;
    if(A.i>=A.pool.length){A.done=true;paint();return}
    Object.assign(A,Engine.lot());announce();A.busy=false;paint();
  },2200);
}
function myTeam(){
  const sq=A.sq[0],ov=sq.filter(x=>x.p.overseas).length;
  return `<div class="glass"><div class="tag">My team · ${tn(0)}</div>
<div class="kv"><span>Purse left</span><b class="num">${cr(A.purse[0])}</b></div><div class="kv"><span>Spent</span><span class="num">${cr(CFG.purse-A.purse[0])}</span></div><div class="kv"><span>Players</span><span class="num">${sq.length} · ${ov}/${CFG.overseasMax} overseas</span></div>
<div class="chips" style="margin:10px 0">${ROLES.map(r=>`<span class="chip">${r} ${sq.filter(x=>x.p.role===r).length}</span>`).join("")}</div>
${sq.length?sq.map(x=>row(x.p,cr(x.price),x.p.role)).join(""):none("No players yet. Win a bid to build your squad.")}</div>`;
}
function tracker(){
  let h;
  if(tab==="upcoming"){
    const n=A.pool.slice(A.i+1,A.i+11);
    h=n.length?n.map((p,k)=>{const i=A.i+1+k;return(k===0||setOf(i)!==setOf(i-1)?`<div class="tag" style="margin:10px 0 2px">Set ${setOf(i)}</div>`:"")+row(p,cr(baseOf(p)),p.role+" · "+p.nationality)}).join(""):none("No more lots.");
  }else if(tab==="sold")h=A.hist.length?[...A.hist].reverse().map(x=>row(x.p,cr(x.price),tn(x.team))).join(""):none("Nobody sold yet.");
  else if(tab==="unsold")h=A.unsold.length?[...A.unsold].reverse().map(p=>row(p,cr(baseOf(p)),p.role+" · base price")).join(""):none("No unsold players yet.");
  else h=A.hist.length?[...A.hist].reverse().map(x=>row(x.p,`${cr(x.base)} → ${cr(x.price)}`,`Lot ${x.lot} · ${tn(x.team)}`)).join(""):none("History appears as players are sold.");
  return `<div class="glass"><div class="tabsx">${TABS.map(([k,l])=>`<button class="btn ${tab===k?"on":""}" data-act="tab" data-arg="${k}">${l}</button>`).join("")}</div>${h}</div>`;
}
function paint(){
  if(location.hash!=="#auction")return;
  if(A.done){
    const m=A.sq[0];
    app.innerHTML=`<div class="glass" style="padding:28px;margin-top:20px"><h2>Auction complete</h2><p class="sub">You bought ${m.length} of ${A.pool.length} players. Purse left: ${cr(A.purse[0])}.</p>${m.length?m.map(x=>row(x.p,cr(x.price),x.p.role)).join(""):none("You did not win anyone this time.")}<div class="row" style="margin-top:18px"><button class="btn ac" data-act="play-again">Play again</button><a class="btn" href="#players">Players</a></div></div>`;
    clearInterval(tick);return;
  }
  const p=A.pool[A.i],can=!A.busy&&Engine.canBid(A,0);
  const lbl=A.lead===0?"You lead":(!can&&!A.busy&&A.purse[0]>=Engine.next(A)?"Overseas limit reached":"Bid "+cr(Engine.next(A)));
  const s=p.stats;
  app.innerHTML=`<div class="aucx"><div class="lot glass">
<div class="tag" style="display:flex;justify-content:space-between"><span>Lot ${A.i+1} of ${A.pool.length} · Set ${setOf(A.i)}</span><b id="tm" class="num ${A.t<=4?"low":""}" style="font-size:16px">${clock()}</b></div>
<div class="tbar" style="max-width:none"><i id="tbi" style="--a:${pct(A.t)};--b:${pct(A.t-1)}"></i></div>
${photoHTML(p)}
<div><h2 class="disp">${p.displayName}</h2><div class="tag" style="margin-top:2px">${p.role} · ${p.nationality}${p.overseas?" · Overseas":""}</div></div>
<div><div class="kv"><span>Batting</span><span>${p.battingStyle}</span></div><div class="kv"><span>Bowling</span><span style="text-align:right">${p.bowlingStyle}</span></div></div>
<div><div class="tag" style="margin-bottom:6px">IPL career</div><div class="sg">${[["Matches",s.matches],["Runs",s.runs],["Average",s.average],["Strike rate",s.strikeRate],["Wickets",s.wickets],["Economy",s.economy]].map(([l,v])=>`<div><b class="num">${dash(v)}</b><span>${l}</span></div>`).join("")}</div></div>
<div class="lotbid"><div class="tag">${A.lead===null?"Base price":"Current bid"}</div><div class="bid num">${cr(A.bid)}</div><div class="tag">${A.lead===null?"No bids yet":"Leading: "+tn(A.lead)}</div></div>
<button class="btn ac bidbtn" ${can?"":"disabled"} data-act="bid">${lbl}</button>
<div class="verdict ${A.v?"show":""}"><h2 class="disp" style="color:${A.v?A.v[1]:""}">${A.v?A.v[0]:""}</h2></div></div>
<div class="side">${myTeam()}${tracker()}
<div class="glass"><div class="tag" style="margin-bottom:4px">Franchises</div>${state.teams.map((t,i)=>`<div class="fr ${A.lead===i?"lead":""}"><div class="tw">${logo(t)}<div>${t}${i===0?" (You)":""}<small>${A.sq[i].length} players</small></div></div><div class="num">${cr(A.purse[i])}</div></div>`).join("")}</div>
<div class="glass"><div class="tag" style="margin-bottom:8px">Reactions</div><div class="react">${REACTIONS.map(e=>`<button class="btn" data-act="react" data-arg="${e}" aria-label="React ${e}">${e}</button>`).join("")}</div>
<div class="note">${room.feed.length?room.feed.slice(-4).map(m=>`${esc(m.name||"Guest")} ${m.emoji}`).join(" · "):"Reactions are shared with everyone in your room (same browser only for now)."}</div></div></div></div>`;
}
registerAction("bid",()=>bid(0));
registerAction("tab",k=>{tab=k;paint()});
registerAction("react",e=>send({type:"react",emoji:e}));
registerAction("play-again",()=>{A=null;auction()});
