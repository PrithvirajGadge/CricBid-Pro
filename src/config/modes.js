// Each format fixes how many players every franchise must buy, by role (compulsory roles per team).
const perTeam=roles=>Object.values(roles).reduce((a,b)=>a+b,0);
const mode=m=>({...m,perTeam:perTeam(m.roles)});
export const MODES={
quick:mode({name:"Quick Auction",desc:"Five players per team and a short timer.",roles:{Batter:2,"All-rounder":1,Bowler:2},purse:60,timer:10,tiers:[1,2,3]}),
mini:mode({name:"Mini Auction",desc:"Eleven players per team: a full XI with a keeper.",roles:{Batter:3,Wicketkeeper:1,"All-rounder":3,Bowler:4},purse:100,timer:12,tiers:[1,2,3]}),
mega:mode({name:"Mega Auction",desc:"Fifteen players per team and a bigger purse.",roles:{Batter:4,Wicketkeeper:1,"All-rounder":4,Bowler:6},purse:140,timer:12,tiers:[1,2,3]}),
marquee:mode({name:"Marquee Rush",desc:"Three top-tier players per team, a fast timer and big prices.",roles:{Batter:1,"All-rounder":1,Bowler:1},purse:60,timer:8,tiers:[3]})};
export const CFG={lots:12,purse:100,baseByTier:{1:1,2:1.5,3:2},overseasMax:3,timer:12};
export const baseOf=p=>p.basePrice??CFG.baseByTier[p.tier];
