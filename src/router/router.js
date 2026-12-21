import {auction, stopAuction} from "../pages/auction.js";
import {home} from "../pages/home.js";
import {lobby, stopLobby} from "../pages/lobby.js";
import {closeModal, players} from "../pages/players.js";
const app=document.getElementById("app");
function nav(r){document.querySelectorAll("[data-r]").forEach(a=>a.classList.toggle("on",a.dataset.r===r));document.body.classList.toggle("inauc",r==="auction")}
export function route(){stopAuction();stopLobby();const r=(location.hash||"#home").slice(1);nav(r);scrollTo(0,0);closeModal();r==="auction"?auction():r==="players"?players():r==="lobby"?lobby():home();app.classList.remove("in");void app.offsetWidth;app.classList.add("in")}
addEventListener("hashchange",route);
