import {IPL_STATS} from "./ipl-stats.js";
import {IPL} from "./teams.js";
import {RAW} from "./roster.js";
// Identity data only. All statistics stay null until verified against a reliable source.
const PHOTO_PATH=(import.meta.env?.BASE_URL??"/")+"players/"; // put <player-id>.webp in public/players/
export const BAT={R:"Right-handed",L:"Left-handed"};
export const BOWL={RF:"Right-arm fast",RFM:"Right-arm fast-medium",RM:"Right-arm medium",LF:"Left-arm fast",LFM:"Left-arm fast-medium",OB:"Right-arm off spin",LB:"Right-arm leg spin",SLA:"Left-arm orthodox",LWS:"Left-arm wrist spin","-":"Does not bowl regularly"};
export const STAT_KEYS=["matches","innings","notOuts","runs","ballsFaced","average","strikeRate","highestScore","hundreds","fifties","fours","sixes","bowlingInnings","ballsBowled","runsConceded","wickets","bowlingAverage","economy","bowlingStrikeRate","bestWickets","threeWicketHauls","fourWicketHauls","fiveWicketHauls","bestBowling"];
export const PLAYERS=RAW.split("\n").filter(l=>l.trim()).map(l=>{const[n,role,nat,b,w,t,rt]=l.split("|");const id=n.toLowerCase().replace(/[^a-z]+/g,"-");
 return{id,name:n,displayName:n,role,nationality:nat,overseas:nat!=="India",dob:null,battingStyle:BAT[b],bowlingStyle:BOWL[w],
 image:PHOTO_PATH+id+".webp",imageCredit:null,
 stats:Object.fromEntries(STAT_KEYS.map(k=>[k,null])),statsScope:"IPL career",statsSeason:null,statsSource:null,lastUpdated:null,verified:false,
 basePrice:null,previousPrice:null,previousTeams:null,eligible:true,retired:rt==="R",tier:+t}});

for(const p of PLAYERS){const s=IPL_STATS[p.id];if(!s)continue;Object.assign(p.stats,s.stats);p.previousTeams=s.previousTeams??null;p.statsSource=s.source??null;p.statsSeason=s.asOf??null;p.lastUpdated=s.checkedOn??null;p.verified=!!s.source}
