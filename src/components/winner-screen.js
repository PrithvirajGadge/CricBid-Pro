import {esc} from "../utils/text.js";
import {cr} from "../utils/format.js";
import {logo} from "./team-logo.js";

const CATS=[["batting","Batting strength"],["bowling","Bowling strength"],["allRounder","All-rounder strength"],["balance","Squad balance"],["quality","Player quality & experience"],["efficiency","Auction efficiency"]];
const label=k=>(CATS.find(c=>c[0]===k)||[k,k])[1];
const who=r=>r.owner?esc(r.owner):"AI";

function detail(res,r){
  return `<div class="cbk">${CATS.map(([k,l])=>`<div class="cbr"><span>${l}<small class="tag"> ${res.weights[k]}%</small></span><div class="bar"><i style="--w:${r.categories[k]}%"></i></div><b class="num">${r.categories[k].toFixed(1)}</b><span class="num pts">+${r.points[k].toFixed(2)}</span></div>`).join("")}
<div class="note">${r.players} players · spent ${cr(r.spent)} · purse left ${cr(r.purseLeft)}${r.players?` · ratings: ${r.basis.stats} from statistics, ${r.basis.tier} from curator tiers`:""}</div>
${r.tieBreak?`<div class="note">Ranked above the next franchise on the ${label(r.tieBreak)} tie-break.</div>`:""}</div>`;
}
export function winnerHTML(res,me,open){
  const win=res.ranking.filter(r=>res.winners.includes(r.team));
  const hero=win.length
    ?`<div class="tag">${res.joint?"Joint champions":"Champions"}</div><div class="wlist">${win.map(r=>`<div class="wn">${logo(r.name)}<div class="disp wname">${r.name}</div><div class="tag">${who(r)}${r.team===me?" · you":""}</div><div class="wscore num">${r.total.toFixed(2)}<span> / 100</span></div></div>`).join("")}</div>`
    :`<div class="tag">Result</div><div class="disp wname">No winner</div>`;
  return `<div class="win"><div class="glass winhero">${hero}</div>
<div class="glass" style="padding:8px 16px;margin-top:14px"><div class="tag" style="padding:10px 0 4px">Final rankings · tap a franchise for its breakdown</div>
${res.ranking.map(r=>`<div class="rkw ${r.team===me?"me":""}"><button class="rk" data-act="toggle-team" data-arg="${r.team}" aria-expanded="${open.has(r.team)}"><span class="rn num">${r.rank}</span><span class="tw">${logo(r.name)}<span><b>${r.name}</b>${r.team===me?" (You)":""}<small>${who(r)} · ${r.players} players</small></span></span><span class="rs num">${r.total.toFixed(2)}</span></button>${open.has(r.team)?detail(res,r):""}</div>`).join("")}</div>
<div class="glass" style="padding:16px;margin-top:14px"><div class="tag" style="margin-bottom:6px">How the score works</div>
<div class="note">Weights: ${CATS.map(([k,l])=>`${l} ${res.weights[k]}%`).join(", ")}. Equal totals are separated by ${res.tieBreakers.map(label).join(", then ")}. If everything is equal, franchises share the rank.</div>
${res.notes.map(n=>`<div class="note">${esc(n)}</div>`).join("")}</div></div>`;
}
