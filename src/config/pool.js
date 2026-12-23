// Which players can fill which role slot, and how many franchises a format can support with the current player list.
import {MODES} from "./modes.js";
import {PLAYERS} from "../data/players.js";

// Wicketkeepers count as batsmen in formats that have no separate keeper slot.
export const slotOf=(roles,p)=>p.role==="Wicketkeeper"&&!roles.Wicketkeeper?"Batter":p.role;
export const candidates=(m,role)=>PLAYERS.filter(p=>p.eligible&&m.tiers.includes(p.tier)&&slotOf(m.roles,p)===role);
// Every franchise needs its full set of role slots, so the pool can only fill as many franchises as the scarcest role allows.
export const capacity=(key,franchises=10)=>{
  const m=MODES[key];
  return Math.min(franchises,...Object.entries(m.roles).map(([role,n])=>Math.floor(candidates(m,role).length/n)));
};
