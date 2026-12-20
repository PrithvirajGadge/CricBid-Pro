// Central click delegation: elements use data-act="name" data-arg="value" instead of inline onclick.
const registry=new Map();
export const registerAction=(name,fn)=>registry.set(name,fn);
document.addEventListener("click",e=>{const el=e.target.closest("[data-act]");if(!el)return;const fn=registry.get(el.dataset.act);if(fn)fn(el.dataset.arg,el)});
