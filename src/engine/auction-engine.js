import {CFG, MODES, baseOf} from "../config/modes.js";
import {PLAYERS} from "../data/players.js";
import {state} from "../state.js";
/* ===== AUCTION ENGINE (no DOM) ===== */
export const Engine={
 need:{Batter:2,Bowler:2,"All-rounder":1,Wicketkeeper:1},
 mult:{1:1.7,2:3,3:5.5},
 shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a},
 init(){return{pool:this.shuffle(PLAYERS.filter(p=>MODES[state.mode].tiers.includes(p.tier))).slice(0,CFG.lots),i:0,purse:state.teams.map(()=>CFG.purse),sq:state.teams.map(()=>[]),
  greed:state.teams.map((_,i)=>i?0.8+((i*37)%40)/100:0),log:[],done:false,busy:false,v:null,...this.lot(0,[])}},
 lot(){return{bid:0,lead:null,t:CFG.timer}},
 inc(b){return b>=5?0.5:0.25},
 next(A){return A.lead===null?A.bid:+(A.bid+this.inc(A.bid)).toFixed(2)},
 canBid(A,t){const p=A.pool[A.i],n=this.next(A);return A.lead!==t&&A.purse[t]>=n&&!(p.overseas&&A.sq[t].filter(x=>x.p.overseas).length>=CFG.overseasMax)},
 maxBid(A,t,p){const own=A.sq[t],have=own.filter(x=>x.p.role===p.role).length,tgt=this.need[p.role];
  const roleF=have>=tgt?0.4:1.2-0.1*have;const slots=CFG.lots/state.teams.length-own.length;const reserve=Math.max(0,slots-1)*1;
  return Math.min(baseOf(p)*this.mult[p.tier]*roleF*A.greed[t],A.purse[t]-reserve)},
 aiMove(A){const p=A.pool[A.i],n=this.next(A);
  const c=state.teams.map((_,i)=>i).filter(t=>t>0&&this.canBid(A,t)&&n<=this.maxBid(A,t,p)); if(!c.length||Math.random()>.55)return null;
  return c.sort((a,b)=>this.maxBid(A,b,p)-this.maxBid(A,a,p))[Math.random()<.7?0:c.length-1]}
};
