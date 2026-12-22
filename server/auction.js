// Authoritative auction logic. It runs on the server so every participant sees the same state.
import {PLAYERS} from "../src/data/players.js";
import {IPL} from "../src/data/teams.js";
import {MODES, baseOf} from "../src/config/modes.js";

const N=IPL.length,OVERSEAS=3,EXTEND_MS=8000,VERDICT_MS=2200;
const NEED={Batter:2,Bowler:2,"All-rounder":1,Wicketkeeper:1},MULT={1:1.7,2:3,3:5.5};
const BY=new Map(PLAYERS.map(p=>[p.id,p]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const inc=b=>b>=5?0.5:0.25;
const cur=a=>BY.get(a.pool[a.i]);
const remaining=a=>Math.max(0,a.endsAt-Date.now());
export const nextBid=a=>a.lead===null?a.bid:+(a.bid+inc(a.bid)).toFixed(2);

export function create(modeKey){
  const m=MODES[modeKey]||MODES.mini;
  const pool=shuffle(PLAYERS.filter(p=>p.eligible&&m.tiers.includes(p.tier))).slice(0,m.lots).map(p=>p.id);
  const a={cfg:{purse:m.purse,timer:m.timer,overseasMax:OVERSEAS,lots:pool.length},pool,i:0,bid:0,lead:null,endsAt:0,phase:"bidding",verdict:null,nextAt:0,
    purse:Array(N).fill(m.purse),squads:Array.from({length:N},()=>[]),unsold:[],hist:[],
    greed:Array.from({length:N},(_,i)=>0.8+((i*37)%40)/100)};
  startLot(a);return a;
}
function startLot(a){const p=cur(a);a.bid=baseOf(p);a.lead=null;a.phase="bidding";a.verdict=null;a.endsAt=Date.now()+a.cfg.timer*1000}
export function canBid(a,t){
  if(a.phase!=="bidding"||a.lead===t||remaining(a)<=0)return false;
  const p=cur(a);
  return a.purse[t]>=nextBid(a)&&!(p.overseas&&a.squads[t].filter(x=>BY.get(x.id).overseas).length>=a.cfg.overseasMax);
}
export function place(a,t){if(!canBid(a,t))return false;a.bid=nextBid(a);a.lead=t;a.endsAt=Math.max(a.endsAt,Date.now()+EXTEND_MS);return true}
// AI valuation: player tier x role need x remaining purse, scaled by each franchise's own appetite.
function maxBid(a,t,p){
  const own=a.squads[t].map(x=>BY.get(x.id)),have=own.filter(x=>x.role===p.role).length;
  const roleF=have>=NEED[p.role]?0.4:1.2-0.1*have,reserve=Math.max(0,a.cfg.lots/N-own.length-1);
  return Math.min(baseOf(p)*MULT[p.tier]*roleF*a.greed[t],a.purse[t]-reserve);
}
function close(a){
  const p=cur(a);a.phase="verdict";a.nextAt=Date.now()+VERDICT_MS;
  if(a.lead===null){a.unsold.push(p.id);a.verdict="UNSOLD";return}
  a.purse[a.lead]=+(a.purse[a.lead]-a.bid).toFixed(2);
  a.squads[a.lead].push({id:p.id,price:a.bid});
  a.hist.push({lot:a.i+1,id:p.id,team:a.lead,price:a.bid,base:baseOf(p)});a.verdict="SOLD";
}
// Called once per second. Returns true when the state changed and should be broadcast.
export function tick(a,isAI){
  if(a.phase==="bidding"){
    const secs=Math.ceil(remaining(a)/1000);
    if(secs>2&&secs<11&&Math.random()<.55){
      const p=cur(a),n=nextBid(a);
      const c=[...Array(N).keys()].filter(t=>isAI(t)&&canBid(a,t)&&n<=maxBid(a,t,p));
      if(c.length){c.sort((x,y)=>maxBid(a,y,p)-maxBid(a,x,p));place(a,c[Math.random()<.7?0:c.length-1]);return true}
    }
    if(remaining(a)<=0){close(a);return true}
  }else if(a.phase==="verdict"&&Date.now()>=a.nextAt){
    a.i++;if(a.i>=a.pool.length)a.phase="done";else startLot(a);return true;
  }
  return false;
}
export const snapshot=a=>({cfg:a.cfg,pool:a.pool,i:a.i,bid:a.bid,lead:a.lead,
  nextBid:a.phase==="bidding"?nextBid(a):a.bid,remaining:a.phase==="bidding"?remaining(a):0,
  phase:a.phase,verdict:a.verdict,purse:a.purse,squads:a.squads,unsold:a.unsold,hist:a.hist});
