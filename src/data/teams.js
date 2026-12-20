import {state} from "../state.js";
export const IPL=["Chennai Super Kings","Delhi Capitals","Gujarat Titans","Kolkata Knight Riders","Lucknow Super Giants","Mumbai Indians","Punjab Kings","Rajasthan Royals","Royal Challengers Bengaluru","Sunrisers Hyderabad"];
// [abbreviation, colour, text colour] used for logo badges until official logo files are added
export const TM=[["CSK","#F9CD1C","#111"],["DC","#17479E","#fff"],["GT","#1C2C5B","#fff"],["KKR","#3A225D","#F0C14B"],["LSG","#00A9E0","#fff"],["MI","#004BA0","#fff"],["PBKS","#D71920","#fff"],["RR","#EA1A85","#fff"],["RCB","#D1171F","#fff"],["SRH","#F26522","#fff"]];
export const tn=t=>state.teams[t];
export function setTeams(){state.teams=[IPL[state.myTeam],...IPL.filter((_,i)=>i!==state.myTeam)]}
setTeams();
