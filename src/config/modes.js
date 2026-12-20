import {state} from "../state.js";
export const MODES={
quick:{name:"Quick Auction",desc:"Ten lots and a short timer. The fastest way to learn the room.",lots:10,purse:60,timer:10,tiers:[1,2,3]},
mini:{name:"Mini Auction",desc:"A balanced mid-size pool with a standard purse.",lots:20,purse:100,timer:12,tiers:[1,2,3]},
mega:{name:"Mega Auction",desc:"Forty lots and a bigger purse. Squad planning matters.",lots:40,purse:140,timer:12,tiers:[1,2,3]},
marquee:{name:"Marquee Rush",desc:"Only top-tier names. Few lots, a fast timer and big prices.",lots:12,purse:100,timer:8,tiers:[3]}};
export const CFG={lots:12,purse:100,baseByTier:{1:1,2:1.5,3:2},overseasMax:3,timer:12};
export function applyMode(){const m=MODES[state.mode];Object.assign(CFG,{lots:m.lots,purse:m.purse,timer:m.timer})}
export const baseOf=p=>p.basePrice??CFG.baseByTier[p.tier];
