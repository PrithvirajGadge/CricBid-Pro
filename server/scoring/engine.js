// Scoring engine: pure functions, no database, no network. Input in, results out.
//
// input = {
//   auction: {mode, lots, purse},
//   franchises: [{team, name, owner, purse, squad: [{player, price, base}]}]
// }
import {DEFAULT_CONFIG} from "./config.js";
import {defaultRatingProvider} from "./ratings.js";

export const CATEGORIES=["batting","bowling","allRounder","balance","quality","efficiency"];
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const sum=a=>a.reduce((s,x)=>s+x,0);

export function validateConfig(c){
  for(const k of CATEGORIES)if(typeof c.weights[k]!=="number")throw new Error("Missing weight: "+k);
  const w=sum(Object.values(c.weights));
  if(Math.abs(w-100)>1e-9)throw new Error("Scoring weights must add up to 100, got "+w);
  for(const k of c.tieBreakers)if(!CATEGORIES.includes(k))throw new Error("Unknown tie-breaker: "+k);
}

export function createScorer({config=DEFAULT_CONFIG,ratingProvider=defaultRatingProvider}={}){
  validateConfig(config);
  const C=config,r2=x=>Math.round(x*10**C.decimals)/10**C.decimals;
  const targetSize=(lots,teams)=>Math.round(clamp(lots/teams*C.squadTarget.perFranchiseFactor,C.squadTarget.min,C.squadTarget.max));
  // With compulsory roles (auction.roles) the needs are exactly those roles; otherwise they are estimated from the squad size.
  const needs=(t,roles)=>roles?{bat:(roles.Batter||0)+(roles.Wicketkeeper||0),bowl:roles.Bowler||0,ar:roles["All-rounder"]||0,batters:roles.Batter||0,wk:roles.Wicketkeeper||0}
    :{bat:Math.ceil(t*C.roleShare.batting),bowl:Math.ceil(t*C.roleShare.bowling),ar:Math.ceil(t*C.roleShare.allRounder),batters:Math.ceil(t*C.roleShare.pureBatters),wk:t>=5?1:0};
  // Average of the best n values out of n slots; empty slots count as zero.
  const top=(vals,n)=>n<=0?0:sum([...vals].sort((a,b)=>b-a).slice(0,n))/(n*100);

  function scoreFranchise(f,t,roles){
    const n=needs(t,roles),basis={stats:0,tier:0,unrated:0},rated=[];
    for(const e of f.squad){
      const r=ratingProvider(e.player,C);
      if(r.rating==null){basis.unrated++;continue}
      basis[r.basis]++;rated.push({...e,rating:r.rating});
    }
    const eff=(fac,key)=>rated.map(e=>(e[key]??e.rating)*(fac[e.player.role]??0)); // role-specific rating when the provider has one
    const raw={};
    raw.batting=top(eff(C.battingFactor,"batting"),n.bat)*100;
    raw.bowling=top(eff(C.bowlingFactor,"bowling"),n.bowl)*100;
    raw.allRounder=top(rated.filter(e=>e.player.role==="All-rounder").map(e=>e.rating),n.ar)*100;
    const slot=p=>roles&&!roles.Wicketkeeper&&p.role==="Wicketkeeper"?"Batter":p.role;
    const have=role=>rated.filter(e=>slot(e.player)===role).length;
    const parts=[["Batter",n.batters],["Bowler",n.bowl],["All-rounder",n.ar],["Wicketkeeper",n.wk]].filter(([,k])=>k>0).map(([role,k])=>clamp(have(role)/k));
    raw.balance=sum(parts)/parts.length*100;
    const q=top(rated.map(e=>e.rating),t)*100;
    // Experience = matches played; when only innings are known (as in the supplied data) the larger innings count is used.
    const games=e=>e.player.stats?.matches??(Math.max(e.player.stats?.innings??0,e.player.stats?.bowlingInnings??0)||null);
    const withM=rated.filter(e=>e.player.verified&&games(e)!=null);
    const expKnown=rated.length>0&&withM.length===rated.length;
    const exp=expKnown?sum(withM.map(e=>clamp(games(e)/C.experienceMatchesCap)).sort((a,b)=>b-a).slice(0,t))/t*100:null;
    raw.quality=expKnown?0.5*q+0.5*exp:q;
    const paid=sum(rated.map(e=>e.price)),fair=sum(rated.map(e=>(e.base??0)*(C.fairValueMultiplier[e.player.tier]??1)));
    raw.efficiency=paid>0?clamp(fair/paid,0,C.efficiencyCap)/C.efficiencyCap*100:0;
    const categories={},points={};let total=0;
    for(const k of CATEGORIES){categories[k]=r2(raw[k]);points[k]=r2(C.weights[k]*raw[k]/100);total+=C.weights[k]*raw[k]/100}
    return {categories,points,total:r2(total),basis,experience:expKnown?"stats":"unavailable"};
  }

  function compute({auction,franchises}){
    const t=auction.perTeam??targetSize(auction.lots,franchises.length);
    const rows=franchises.map(f=>({team:f.team,name:f.name,owner:f.owner??null,isAI:f.owner==null,players:f.squad.length,
      spent:r2(sum(f.squad.map(e=>e.price))),purseLeft:r2(f.purse),...scoreFranchise(f,t,auction.roles)}));
    const key=r=>[r.total,...C.tieBreakers.map(k=>r.categories[k])];
    const cmp=(a,b)=>{const x=key(a),y=key(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return y[i]-x[i];return 0};
    rows.sort((a,b)=>cmp(a,b)||a.team-b.team);
    rows.forEach((r,i)=>{r.rank=i>0&&cmp(rows[i-1],r)===0?rows[i-1].rank:i+1});
    rows.forEach((r,i)=>{ // which tie-breaker (if any) separated this franchise from the next one on equal total
      const nx=rows[i+1];r.tieBreak=null;
      if(nx&&nx.total===r.total&&cmp(r,nx)!==0){const a=key(r),b=key(nx);r.tieBreak=C.tieBreakers[a.findIndex((v,j)=>v!==b[j])-1]}
    });
    const winners=rows.length&&rows[0].total>0?rows.filter(r=>r.rank===1).map(r=>r.team):[];
    const dq={players:0,fromStats:0,fromTier:0,unrated:0};
    for(const r of rows){dq.players+=r.players;dq.fromStats+=r.basis.stats;dq.fromTier+=r.basis.tier;dq.unrated+=r.basis.unrated}
    const notes=[];
    if(dq.fromTier)notes.push(`${dq.fromTier} of ${dq.players} purchased players were rated from curator tiers because verified IPL statistics are not available. These tiers are rankings, not statistics.`);
    if(dq.fromStats)notes.push(`${dq.fromStats} players were rated from verified statistics.`);
    if(dq.unrated)notes.push(`${dq.unrated} players had no usable rating and were left out of the scoring.`);
    if(rows.some(r=>r.players&&r.experience==="unavailable"))notes.push("Experience (matches or innings played) is unavailable for some squads, so quality uses player ratings only.");
    if(!winners.length)notes.push("No winner: no franchise bought a rated player.");
    if(winners.length>1)notes.push("Joint winners: every tie-breaker was equal.");
    return {version:1,computedAt:new Date().toISOString(),mode:auction.mode,squadTarget:t,weights:C.weights,tieBreakers:C.tieBreakers,
      winners,joint:winners.length>1,ranking:rows,dataQuality:dq,notes};
  }
  return {compute,scoreFranchise,config:C};
}
