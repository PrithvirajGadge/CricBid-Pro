import {PLAYERS} from "../data/players.js";
import {IPL, TM} from "../data/teams.js";
import {slug} from "../utils/text.js";
export const photoKey=id=>"cb_photo_"+id;
export const logoKey=n=>"cb_logo_"+slug(n);
export function photoSrc(p){try{return localStorage.getItem(photoKey(p.id))||p.image}catch(e){return p.image}}
// Resize images to <=480px tall and store them in this browser. Filenames match player ids or team slugs/abbreviations.
export function shrink(f){return new Promise(r=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{const s=Math.min(1,480/im.height),c=document.createElement("canvas");c.width=im.width*s;c.height=im.height*s;c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);r(c.toDataURL("image/jpeg",.82))};im.onerror=()=>r(null);im.src=u})}
export async function importImgs(fs){let ok=0,miss=0;for(const f of fs){const k=slug(f.name),p=PLAYERS.find(x=>x.id===k),ti=IPL.findIndex((n,i)=>slug(n)===k||TM[i][0].toLowerCase()===k);const d=(p||ti>=0)?await shrink(f):null;if(!d){miss++;continue}try{localStorage.setItem(p?photoKey(p.id):logoKey(IPL[ti]),d);ok++}catch(e){miss++}}
 return{ok,miss}}
