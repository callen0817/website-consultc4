import test from "node:test";
import assert from "node:assert/strict";
import { quote, offices, travel, examples, travelCharge } from "../public/c4/pricing.mjs";
import { locate, prepareQuote } from "../supabase/functions/_shared/project-site.mjs";
const site = (city,scope=["lidar"],days=1,sf=2000)=>quote({scope,days,sf},{xy:examples[city]});

test("Travel is one tier, one way, regardless of transportation",()=>{
  assert.deepEqual([0,50,50.001,100,100.001,425].map(travelCharge),[0,0,50000,50000,100000,100000]);
  assert.equal(offices.length,6);
  for(const office of offices){
    const t=travel(office.xy);
    assert.equal(t.office,office.name);
    assert.equal(t.mode,"drive");
  }
  assert.equal(travel(examples.Philadelphia,119.999).mode,"drive");
  assert.equal(travel(examples.Philadelphia,120).mode,"train");
});
test("Remote jobs have no travel or field time, even for distant sites",()=>{
  const q=site("Chicago",["model"],0,2001);
  assert.equal(q.trip,null);assert.equal(q.fieldDays,0);assert.equal(q.weeks,2);
  assert.equal(q.subtotal,150075);assert.equal(q.admin,22511);assert.equal(q.total,172586);
  assert.equal(q.deposit,25888);assert.equal(q.balance+q.deposit,q.total);
});
test("One crew, half-day minimum and one hosting allowance",()=>{
  const q=site("Miami",["matterport","drone","lidar"],.5);
  assert.equal(q.subtotal,100000);assert.equal(q.total,115000);assert.equal(q.deposit,17250);
  assert.equal(q.lines.filter(l=>!l.cents).length,1);
  assert.throws(()=>site("Miami",["lidar"],.25));
  assert.throws(()=>site("Miami",["model"],1,-1));
  assert.throws(()=>site("Miami",[]));assert.throws(()=>site("Miami",["drone","drone"]));
  assert.throws(()=>site("Miami",["constructor"]));
});
test("Confirm flight, train, overnight and sample pricing",()=>{
  const sf=site("San Francisco"),chicago=site("Chicago"),train=site("Philadelphia");
  assert.deepEqual(sf.trip.legs.map(x=>x.to[0]),["LAX","SFO","Site"]);
  assert.equal(sf.calendarDays,1);assert.equal(sf.total,345000);assert.equal(sf.deposit,51750);
  assert.equal(chicago.trip.office,"Washington, DC");assert.equal(chicago.trip.overnight,true);
  assert.equal(chicago.calendarDays,2);assert.equal(chicago.total,575000);assert.equal(chicago.deposit,86250);
  assert.equal(train.trip.mode,"train");assert.equal(train.total,287500);
  assert.equal(site("Miami",["lidar","model"],1,4000).total,575000);
});
test("The backend ignores the submitted office and totals, rejects stale prices",async()=>{
  const input={address:"San Francisco",scope:["drone"],days:1,sf:0,office:"Miami",xy:[0,0],expectedCents:345000};
  const {calculated}=await prepareQuote(input);
  assert.equal(calculated.pricing_calculated,3450);
  assert.equal(calculated.answers.office,"Los Angeles");
  assert.equal(calculated.estimate_breakdown.reduce((s,l)=>s+l.amount,0),3450);
  await assert.rejects(prepareQuote({...input,expectedCents:100}));
  await assert.rejects(locate("91, -80"));
  assert.deepEqual((await locate("25.71, -80.20")).xy,[-80.2,25.71]);
});
test("Lookup handles ambiguous matches, optional driving time and routing errors",async()=>{
  const orig=globalThis.fetch;
  try {
    globalThis.fetch=async()=>Response.json({result:{addressMatches:[]}});
    await assert.rejects(locate("Unknown place"));
    globalThis.fetch=async url=>url.hostname==="routing.example"?Response.json({routes:[{duration:7300}]}):
      Response.json({result:{addressMatches:[{coordinates:{x:-75.17,y:39.95},matchedAddress:"Test site"}]}});
    assert.equal((await locate("Test site","https://routing.example")).minutes,7300/60);
    globalThis.fetch=async()=>{throw Error("Unavailable")};
    assert.equal((await locate("25.74, -80.19","https://routing.example")).minutes,undefined);
  }finally{globalThis.fetch=orig}
});
