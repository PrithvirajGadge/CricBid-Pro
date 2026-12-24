// Integration test: two fake clients play a whole auction on a virtual clock and must receive identical results.
import test from "node:test";
import assert from "node:assert/strict";

const timers=[];
globalThis.setInterval=f=>{timers.push(f);return timers.length};
globalThis.clearInterval=()=>{};
globalThis.setTimeout=()=>0;
let now=1_700_000_000_000;Date.now=()=>now;
const {handle}=await import("./rooms.js");
const {PLAYERS}=await import("../src/data/players.js");
const {slotOf}=await import("../src/config/pool.js");
const await_by=()=>new Map(PLAYERS.map(p=>[p.id,p]));

const fake=()=>({readyState:1,msgs:[],room:null,cid:null,send(s){this.msgs.push(JSON.parse(s))},get last(){return [...this.msgs].reverse().find(m=>m.t==="room")?.room}});
const tx=(ws,id,m)=>handle(ws,{...m,clientId:id});

test("results are computed once at the end, stored on the room and identical for all clients",()=>{
  const a=fake(),b=fake();
  tx(a,"clienta0001",{t:"create",name:"Asha",mode:"quick",team:5});
  tx(b,"clientb0002",{t:"join",code:a.last.code,name:"Ben"});
  tx(a,"clienta0001",{t:"start"});
  assert.equal(a.last.results,null);
  let guard=0;
  while(a.last.auction.phase!=="done"&&guard++<2000){
    now+=1000;timers.slice().forEach(f=>f());
    if(guard===3)tx(b,"clientb0002",{t:"bid"});
  }
  assert.equal(a.last.auction.phase,"done");
  const ra=a.last.results,rb=b.last.results;
  assert.ok(ra&&!ra.error,"results exist");
  assert.deepEqual(ra,rb,"identical results for every client");
  assert.equal(ra.ranking.length,10);
  const roles=a.last.auction.cfg.roles,players=await_by();
  for(const sq of a.last.auction.squads){
    assert.ok(sq.length<=a.last.auction.cfg.perTeam,"never more players than the squad size");
    for(const [role,n] of Object.entries(roles))assert.ok(sq.filter(x=>slotOf(roles,players.get(x.id))===role).length<=n,"role quota respected");
  }
  assert.equal(a.last.auction.pool.length,50,"Quick auction: 5 players x 10 teams");
  assert.deepEqual(ra.ranking.map(r=>r.rank).slice(0,1),[1]);
  assert.ok(ra.ranking.every((r,i,all)=>i===0||all[i-1].total>=r.total),"sorted by score");
  assert.ok(ra.dataQuality.fromStats>0,"supplied statistics are used and reported");
  assert.equal(ra.dataQuality.fromStats+ra.dataQuality.fromTier+ra.dataQuality.unrated,ra.dataQuality.players);
  assert.equal(ra.ranking.find(r=>r.team===5).owner,"Asha");
  assert.equal(ra.ranking.find(r=>r.team===0).owner,"Ben");
  // calling a tick again must not recompute
  const stamp=ra.computedAt;now+=5000;timers.slice().forEach(f=>f());
  assert.equal(a.last.results.computedAt,stamp);
  // only the host can reset; reset clears results
  tx(b,"clientb0002",{t:"reset"});assert.ok(b.last.results);
  tx(a,"clienta0001",{t:"reset"});assert.equal(a.last.results,null);assert.equal(b.last.status,"lobby");
});
