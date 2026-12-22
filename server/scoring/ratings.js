// Player rating providers. A provider is (player, config) => {rating: 0-100 | null, basis: "stats" | "tier" | "none"}.
// To read ratings from a database later, write another provider with the same shape and pass it to createScorer().
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const has=(...v)=>v.every(x=>typeof x==="number"&&Number.isFinite(x));

export function statsRating(p,cfg){
  const s=p.stats||{},c=cfg.statsRating;
  if(!p.verified)return null; // unverified numbers are never used
  const bat=has(s.average,s.strikeRate)?0.6*clamp(s.average/c.averageCap)+0.4*clamp(s.strikeRate/c.strikeRateCap):null;
  const bowl=has(s.wickets,s.matches,s.economy)&&s.matches>0
    ?0.6*clamp(s.wickets/s.matches/c.wicketsPerMatchCap)+0.4*clamp((c.economyWorst-s.economy)/(c.economyWorst-c.economyBest)):null;
  const v=p.role==="Bowler"?bowl:p.role==="All-rounder"?(bat!=null&&bowl!=null?(bat+bowl)/2:null):bat;
  return v==null?null:Math.round(v*1000)/10;
}
export function defaultRatingProvider(p,cfg){
  const s=statsRating(p,cfg);
  if(s!=null)return {rating:s,basis:"stats"};
  const t=cfg.tierRating[p.tier];
  return t!=null?{rating:t,basis:"tier"}:{rating:null,basis:"none"};
}
