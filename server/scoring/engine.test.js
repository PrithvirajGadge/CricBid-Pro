import test from "node:test";
import assert from "node:assert/strict";
import {createScorer,DEFAULT_CONFIG,validateConfig,computeResults} from "./index.js";

const P=(id,role,tier,extra={})=>({id,name:id,role,tier,overseas:false,verified:false,stats:{},...extra});
const E=(player,price,base=1)=>({player,price,base});
const F=(team,squad,purse=100,owner=null)=>({team,name:"T"+team,owner,purse,squad});
const A={mode:"mini",lots:20,purse:100};

test("weights add up to 100 and invalid configs are rejected",()=>{
  validateConfig(DEFAULT_CONFIG);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,weights:{...DEFAULT_CONFIG.weights,batting:31}}),/add up to 100/);
  assert.throws(()=>validateConfig({...DEFAULT_CONFIG,tieBreakers:["nope"]}),/Unknown tie-breaker/);
});
test("better squads score higher; an empty squad scores 0",()=>{
  const strong=F(0,[E(P("a","Batter",3),5),E(P("b","Bowler",3),5),E(P("c","All-rounder",3),5)]);
  const weak=F(1,[E(P("d","Bowler",1),5)]);
  const none=F(2,[]);
  const r=computeResults({auction:A,franchises:[none,weak,strong]});
  assert.deepEqual(r.ranking.map(x=>x.team),[0,1,2]);
  assert.equal(r.ranking[2].total,0);assert.deepEqual(r.winners,[0]);
  for(const x of r.ranking){assert.ok(x.total>=0&&x.total<=100);for(const v of Object.values(x.categories))assert.ok(v>=0&&v<=100)}
});
test("total equals the weighted sum of the category scores",()=>{
  const r=computeResults({auction:A,franchises:[F(0,[E(P("a","Batter",2),4),E(P("b","Bowler",2),4),E(P("c","All-rounder",2),4)])]});
  const x=r.ranking[0],w=DEFAULT_CONFIG.weights;
  const sum=Object.keys(w).reduce((s,k)=>s+w[k]*x.categories[k]/100,0);
  assert.ok(Math.abs(sum-x.total)<0.05);
});
test("identical squads share the rank and are joint winners",()=>{
  const mk=t=>F(t,[E(P("x"+t,"Batter",3),5),E(P("y"+t,"Bowler",3),5),E(P("z"+t,"All-rounder",3),5)]);
  const r=computeResults({auction:A,franchises:[mk(0),mk(1),F(2,[])]});
  assert.deepEqual(r.winners.sort(),[0,1]);assert.equal(r.joint,true);
  assert.deepEqual(r.ranking.map(x=>x.rank),[1,1,3]);
});
test("tie-breakers decide equal totals in the configured order",()=>{
  // Same total by construction, different batting: force it with a custom scorer where all weights are equal-ish
  const cfg={...DEFAULT_CONFIG,weights:{batting:50,bowling:50,allRounder:0,balance:0,quality:0,efficiency:0},tieBreakers:["bowling","batting","allRounder","balance","quality","efficiency"]};
  const s=createScorer({config:cfg});
  // franchise 0: batting 100 / bowling 0 ; franchise 1: batting 0 / bowling 100 -> both total 50, bowling wins first
  const f0=[1,2,3,4].map(i=>E(P("b"+i,"Batter",3),1)); // fills all 4 batting slots
  const f1=[1,2,3].map(i=>E(P("w"+i,"Bowler",3),1));   // fills all 3 bowling slots
  const fr=[F(0,f0),F(1,f1)];
  const r=s.compute({auction:{mode:"x",lots:10,purse:100},franchises:fr});
  assert.equal(r.ranking[0].total,r.ranking[1].total);
  assert.equal(r.ranking[0].team,1);assert.equal(r.ranking[0].tieBreak,"bowling");assert.equal(r.joint,false);
});
test("missing statistics fall back to tiers and are reported, never invented",()=>{
  const r=computeResults({auction:A,franchises:[F(0,[E(P("a","Batter",3,{stats:{runs:9999,average:99,strikeRate:999},verified:false}),5)])]});
  assert.equal(r.dataQuality.fromStats,0);assert.equal(r.dataQuality.fromTier,1);
  assert.match(r.notes.join(" "),/curator tiers/);
  assert.equal(r.ranking[0].experience,"unavailable");
});
test("verified statistics are used when present",()=>{
  const stats={matches:150,average:50,strikeRate:180,wickets:null,economy:null};
  const r=computeResults({auction:A,franchises:[F(0,[E(P("a","Batter",1,{verified:true,stats}),5)])]});
  assert.equal(r.dataQuality.fromStats,1);assert.equal(r.ranking[0].experience,"stats");
});
test("a custom rating provider can replace the default (database-ready)",()=>{
  const s=createScorer({ratingProvider:()=>({rating:100,basis:"stats"})});
  const r=s.compute({auction:A,franchises:[F(0,[E(P("a","Batter",1),5)])]});
  assert.equal(r.dataQuality.fromStats,1);
});
test("no purchases means no winner",()=>{
  const r=computeResults({auction:A,franchises:[F(0,[]),F(1,[])]});
  assert.deepEqual(r.winners,[]);assert.match(r.notes.join(" "),/No winner/);
});
test("same input gives the same ranking (deterministic)",()=>{
  const input={auction:A,franchises:[F(0,[E(P("a","Batter",3),5)]),F(1,[E(P("b","Bowler",2),3)])]};
  const a=computeResults(input),b=computeResults(input);
  assert.deepEqual(a.ranking,b.ranking);
});

test("with compulsory roles the squad needs are exactly those roles",()=>{
  const roles={Batter:2,"All-rounder":1,Bowler:2};
  const full=F(0,[E(P("a","Batter",2),3),E(P("b","Wicketkeeper",2),3),E(P("c","All-rounder",2),3),E(P("d","Bowler",2),3),E(P("e","Bowler",2),3)]);
  const lacking=F(1,[E(P("f","Batter",2),3),E(P("g","Batter",2),3),E(P("h","Batter",2),3),E(P("i","Batter",2),3),E(P("j","Batter",2),3)]);
  const r=computeResults({auction:{mode:"quick",lots:10,perTeam:5,roles,purse:60},franchises:[full,lacking]});
  assert.equal(r.ranking[0].team,0);assert.equal(r.ranking[0].categories.balance,100);
  assert.ok(r.ranking[1].categories.balance<100);
});

test("statistics without a matches column still work: bowlers use bowling innings, experience uses innings",()=>{
  const bowler=P("b","Bowler",1,{verified:true,stats:{bowlingInnings:150,wickets:180,economy:7,innings:20}});
  const r=computeResults({auction:A,franchises:[F(0,[E(bowler,5)])]});
  assert.equal(r.dataQuality.fromStats,1);
  assert.equal(r.ranking[0].experience,"stats");
  assert.ok(r.ranking[0].categories.bowling>0);
});
test("an all-rounder's batting and bowling use their own statistics",()=>{
  const ar=P("ar","All-rounder",1,{verified:true,stats:{average:40,strikeRate:150,bowlingInnings:50,wickets:60,economy:7.5}});
  const s=createScorer();
  const out=s.compute({auction:{mode:"x",lots:10,perTeam:3,roles:{Batter:1,"All-rounder":1,Bowler:1},purse:100},franchises:[F(0,[E(ar,5)])]});
  assert.ok(out.ranking[0].categories.batting>0&&out.ranking[0].categories.bowling>0);
});
