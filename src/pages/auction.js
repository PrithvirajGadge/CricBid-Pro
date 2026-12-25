import {app} from "../utils/dom.js";
import {baseOf} from "../config/modes.js";
import {cr, dash} from "../utils/format.js";
import {esc} from "../utils/text.js";
import {IPL, tn} from "../data/teams.js";
import {PLAYERS} from "../data/players.js";
import {logo} from "../components/team-logo.js";
import {photoHTML} from "../components/photo.js";
import {winnerHTML} from "../components/winner-screen.js";
import {registerAction} from "../ui/actions.js";
import {REACTIONS, net, rt, subscribe} from "../services/realtime.js";

let A=null,ME=-1,tick=null,tab="upcoming",unsub=null,openTeams=null,openKey=null;
const TABS=[["upcoming","Upcoming sets"],["sold","Sold"],["unsold","Unsold"],["history","History"]];
const setOf=i=>Math.floor(i/5)+1;
const pct=t=>Math.max(0,t/A.cfg.timer*100)+"%";
const clock=()=>"00:"+String(Math.max(A.t,0)).padStart(2,"0");
const row=(p,right,sub)=>`<div class="item"><div class="th">${photoHTML(p)}</div><div><b>${p.displayName}</b><div class="tag">${sub}</div></div><div class="r num">${right}</div></div>`;
const none=t=>`<div class="note">${t}</div>`;

export function stopAuction(){clearInterval(tick);if(unsub)unsub();unsub=null}
const secs=()=>Math.ceil(Math.max(0,(A.endAt-Date.now())/1000));
// Convert the server snapshot into the shape the page renders.
function adapt(){
  const r=net.room,s=r&&r.auction;
  if(!s){A=null;return}
  const by=id=>PLAYERS.find(p=>p.id===id);
  ME=r.me??-1;
  A={cfg:s.cfg,pool:s.pool.map(by),i:s.i,bid:s.bid,lead:s.lead,next:s.nextBid,purse:s.purse,owners:r.seats,active:s.active,reasons:s.reasons,
    sq:s.squads.map(l=>l.map(x=>({p:by(x.id),price:x.price}))),unsold:s.unsold.map(by),hist:s.hist.map(h=>({...h,p:by(h.id)})),
    endAt:Date.now()+s.remaining,busy:s.phase!=="bidding",done:s.phase==="done",
    v:s.verdict?[s.verdict,s.verdict==="SOLD"?"var(--ok)":"var(--mu)"]:null};
  A.t=secs();
}
const WHY={quota:"Role quota full",overseas:"Overseas limit reached",purse:"Keep purse for your squad"};
function canBid(){return ME>=0&&!A.busy&&A.reasons[ME]===null}
export function auction(){
  stopAuction();
  const sync=()=>{adapt();if(!A){location.hash="#lobby";return}paint()};
  unsub=subscribe(sync);adapt();
  if(!A){location.hash="#lobby";return}
  paint();tick=setInterval(tickUI,250);
}
function tickUI(){ // updates only the timer, so buttons are never replaced while being pressed
  if(!A||A.done||A.busy)return;
  const t=secs();if(t===A.t)return;A.t=t;
  const tm=document.getElementById("tm"),b=document.getElementById("tbi");
  if(!tm||!b)return;
  tm.textContent=clock();tm.classList.toggle("low",t<=4);
  const n=b.cloneNode();n.style.setProperty("--a",pct(t));n.style.setProperty("--b",pct(t-1));b.replaceWith(n);
}
function myTeam(){
  if(ME<0)return '<div class="glass"><div class="tag">Spectating</div><div class="note">You are watching this auction.</div></div>';
  const sq=A.sq[ME],ov=sq.filter(x=>x.p.overseas).length;
  return `<div class="glass"><div class="tag">My team · ${tn(ME)}</div>
<div class="kv"><span>Purse left</span><b class="num">${cr(A.purse[ME])}</b></div><div class="kv"><span>Spent</span><span class="num">${cr(A.cfg.purse-A.purse[ME])}</span></div><div class="kv"><span>Players</span><span class="num">${sq.length}/${A.cfg.perTeam} · ${ov}/${A.cfg.overseasMax} overseas</span></div>
<div class="chips" style="margin:10px 0">${Object.entries(A.cfg.roles).map(([r,n])=>`<span class="chip">${r} ${sq.filter(x=>(x.p.role==="Wicketkeeper"&&!A.cfg.roles.Wicketkeeper?"Batter":x.p.role)===r).length}/${n}</span>`).join("")}</div>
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
// Four career stats per player, matched to the role: batting for batters and keepers, bowling for bowlers, both for all-rounders.
const BATTING=s=>[["Runs",s.runs,"#FFB020"],["Average",s.average,"#27C88A"],["Strike rate",s.strikeRate,"#38BDF8"],["Highest",s.highestScore,"#F472B6"]];
const BOWLING=s=>[["Wickets",s.wickets,"#FF6B6B"],["Economy",s.economy,"#FACC15"],["Bowl avg",s.bowlingAverage,"#34D399"],["Best wkts",s.bestWickets,"#22D3EE"]];
const statCells=p=>p.role==="Bowler"?BOWLING(p.stats):p.role==="All-rounder"?[...BATTING(p.stats).filter((_,i)=>i===0||i===2),...BOWLING(p.stats).slice(0,2)]:BATTING(p.stats);
const statTitle=p=>p.role==="Bowler"?"bowling":p.role==="All-rounder"?"batting and bowling":"batting";

function paint(){
  if(location.hash!=="#auction")return;
  if(A.done){
    clearInterval(tick);
    const res=net.room.results;
    const bar=net.room.isHost?'<div class="row" style="margin:18px 0"><button class="btn ac" data-act="play-again">New round</button><a class="btn" href="#players">Players</a></div>':'<div class="note" style="margin:18px 0">Waiting for the host to start a new round.</div>';
    if(res&&!res.error){
      if(openKey!==res.computedAt){openKey=res.computedAt;openTeams=new Set([res.winners[0]??res.ranking[0].team])}
      app.innerHTML=winnerHTML(res,ME,openTeams)+bar;
    }else{
      const m=A.sq[ME]||[];
      app.innerHTML=`<div class="glass" style="padding:28px;margin-top:20px"><h2>Auction complete</h2><p class="sub">${res?"Results could not be calculated.":"Calculating results…"}</p>${m.length?m.map(x=>row(x.p,cr(x.price),x.p.role)).join(""):none("You did not win anyone this time.")}</div>`+bar;
    }
    return;
  }
  const p=A.pool[A.i],can=canBid(p);
  const lbl=ME<0?"Watching":A.lead===ME?"You lead":can||A.busy?"Bid "+cr(A.next):(WHY[A.reasons[ME]]||"Bid "+cr(A.next));
  const s=p.stats;
  app.innerHTML=`<div class="aucx"><div class="lot glass">
<div class="tag" style="display:flex;justify-content:space-between"><span>Lot ${A.i+1} of ${A.pool.length} · Set ${setOf(A.i)}</span><b id="tm" class="num ${A.t<=4?"low":""}" style="font-size:16px">${clock()}</b></div>
<div class="tbar" style="max-width:none"><i id="tbi" style="--a:${pct(A.t)};--b:${pct(A.t-1)}"></i></div>
${photoHTML(p)}
<div><h2 class="disp">${p.displayName}</h2><div class="tag" style="margin-top:2px">${p.role} · ${p.nationality}${p.overseas?" · Overseas":""}</div></div>
<div><div class="kv"><span>Batting</span><span>${p.battingStyle}</span></div><div class="kv"><span>Bowling</span><span style="text-align:right">${p.bowlingStyle}</span></div></div>
<div><div class="tag" style="margin-bottom:6px">IPL career · ${statTitle(p)}</div><div class="sg">${statCells(p).map(([l,v,c])=>`<div><b class="num" style="color:${c}">${dash(v)}</b><span>${l}</span></div>`).join("")}</div></div>
<div class="lotbid"><div class="tag">${A.lead===null?"Base price":"Current bid"}</div><div class="bid num">${cr(A.bid)}</div><div class="tag">${A.lead===null?"No bids yet":"Leading: "+tn(A.lead)}</div></div>
<button class="btn ac bidbtn" ${can?"":"disabled"} data-act="bid">${lbl}</button>
<div class="verdict ${A.v?"show":""}"><h2 class="disp" style="color:${A.v?A.v[1]:""}">${A.v?A.v[0]:""}</h2></div></div>
<div class="side">${myTeam()}${tracker()}
<div class="glass"><div class="tag" style="margin-bottom:4px">Franchises</div>${IPL.map((t,i)=>!A.active[i]?"":`<div class="fr ${A.lead===i?"lead":""}"><div class="tw">${logo(t)}<div>${t}${i===ME?" (You)":""}<small>${A.owners[i]?esc(A.owners[i])+" · ":"AI · "}${A.sq[i].length} players</small></div></div><div class="num">${cr(A.purse[i])}</div></div>`).join("")}</div>
<div class="glass"><div class="tag" style="margin-bottom:8px">Reactions</div><div class="react">${REACTIONS.map(e=>`<button class="btn" data-act="react" data-arg="${e}" aria-label="React ${e}">${e}</button>`).join("")}</div>
<div class="note">${net.room.feed.length?net.room.feed.slice(-4).map(m=>`${esc(m.name||"Guest")} ${m.emoji}`).join(" · "):"Reactions are shared with everyone in your room."}</div></div></div></div>`;
}
registerAction("bid",()=>rt.bid());
registerAction("tab",k=>{tab=k;paint()});
registerAction("react",e=>rt.react(e));
registerAction("play-again",()=>rt.reset());
registerAction("toggle-team",k=>{k=+k;if(!openTeams)return;openTeams.has(k)?openTeams.delete(k):openTeams.add(k);paint()});
