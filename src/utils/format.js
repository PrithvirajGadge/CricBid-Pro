export const cr=v=>"₹"+v.toFixed(2)+" Cr";
export const dash=v=>v==null?"—":v;
export const rolesLabel=r=>["Batter","Wicketkeeper","All-rounder","Bowler"].filter(k=>r[k]).map(k=>`${r[k]} ${k}${r[k]>1?"s":""}`).join(" · ");
