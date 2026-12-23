import {logo} from "../components/team-logo.js";
import {MODES} from "../config/modes.js";
import {PLAYERS} from "../data/players.js";
import {IPL} from "../data/teams.js";
import {state} from "../state.js";
import {registerAction} from "../ui/actions.js";
import {app} from "../utils/dom.js";
import {capacity} from "../config/pool.js";
import {cr, rolesLabel} from "../utils/format.js";
function modeCards(){return Object.entries(MODES).map(([k,m])=>`<div class="mode glass"><h3>${m.name}</h3><p>${m.desc}</p><div class="tag num">${m.perTeam} players per team · ${cr(m.purse)} · ${m.timer}s</div><div class="roles">Compulsory roles per team: ${rolesLabel(m.roles)}</div><div class="tag">${capacity(k)>=10?"All 10 franchises":"Up to "+capacity(k)+" franchises"}</div><button class="btn ac" data-act="pick-mode" data-arg="${k}">Play now</button></div>`).join("")}
export function home(){app.innerHTML=`
<div class="hero"><div><div class="tag">Cricket auction simulator</div><h1>Build Your <em>Dream Team.</em></h1>
<p>Experience the thrill of cricket auctions. Compete against AI, challenge your friends and build the ultimate squad.</p>
<div class="row"><a class="btn pri" href="#lobby">Start an Auction</a><button class="btn" data-act="join-lobby">Join Lobby</button><a class="btn" href="#players">Explore Players</a></div><div class="strip">${IPL.map(n=>logo(n)).join("")}</div></div>
<div class="hm">${modeCards()}</div></div>
<p class="note">All formats use ${PLAYERS.length} players, all ${IPL.length} IPL franchises and an overseas limit.</p>`}


registerAction("pick-mode",k=>{state.mode=k;location.hash="#lobby"});
registerAction("join-lobby",()=>{state.focusJoin=true;location.hash="#lobby"});
