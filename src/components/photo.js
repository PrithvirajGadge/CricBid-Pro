import {photoSrc} from "../services/image-store.js";
export function photoHTML(p){const s=photoSrc(p);return`<div class="ph">${p.displayName.split(" ").map(w=>w[0]).slice(0,2).join("")}${s?`<img src="${s}" alt="${p.displayName}" onerror="this.remove()">`:""}</div>`}
