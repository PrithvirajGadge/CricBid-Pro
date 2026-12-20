import {IPL, TM} from "../data/teams.js";
import {logoKey} from "../services/image-store.js";
import {slug} from "../utils/text.js";
export function logo(n){const m=TM[IPL.indexOf(n)];let s=import.meta.env.BASE_URL+"teams/"+slug(n)+".png";try{s=localStorage.getItem(logoKey(n))||s}catch(e){}return`<span class="tl" style="background:${m[1]};color:${m[2]}">${m[0]}${s?`<img src="${s}" alt="${n} logo" onerror="this.remove()">`:""}</span>`}
