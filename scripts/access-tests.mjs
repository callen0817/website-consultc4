import {build} from "esbuild";
import assert from "node:assert/strict";

const id=crypto.randomUUID(), entry={address:"tester@example.org",request_id:id};
let delivered=[], marked=[], batch=[], status=200;
globalThis.testDb={
  async rpc(name,args){
    if(name==="verify_acquisition_cron_token")return {data:args._token==="scheduler"};
    assert.equal(name,"claim_access_notices");
    return {data:batch};
  },
  from(table){
    assert.equal(table,"access_reviews");
    return {update(patch){
      assert(Date.parse(patch.notified_at));
      return {eq(key,val){assert.equal(key,"request_id");marked.push(val);return {}}};
    }};
  }
};
const {outputFiles}=await build({entryPoints:["worker/access.ts"],bundle:true,format:"esm",write:false,
  plugins:[{name:"db",setup(b){
    b.onResolve({filter:/^@supabase\/supabase-js$/},({path})=>({path,namespace:"db"}));
    b.onLoad({namespace:"db",filter:/.*/},()=>({contents:"export const createClient=()=>globalThis.testDb"}));
  }}]});
const {accessNotices}=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
globalThis.fetch=async(url,req)=>{
  assert.equal(url,"https://api.resend.com/emails");assert.equal(req.redirect,"manual");
  delivered.push({key:req.headers["Idempotency-Key"],...JSON.parse(req.body)});
  return new Response(null,{status});
};
const send=(token,env={RESEND_API_KEY:"test"})=>accessNotices(new Request("https://example.org",{
  method:"POST",headers:{"x-c4-cron-token":token},body:JSON.stringify({to:"other@example.org",role:"admin"})}),env);
assert.equal((await send("")).status,401);
assert.equal((await send("wrong")).status,401);
assert.equal((await send("scheduler",{})).status,503);
assert.deepEqual(await(await send("scheduler")).json(),{sent:0,failed:0});
assert.equal(delivered.length,0);
batch=[entry];status=503;
assert.equal((await send("scheduler")).status,503);
assert.equal(marked.length,0);
status=200;
assert.deepEqual(await(await send("scheduler")).json(),{sent:1,failed:0});
assert.deepEqual(marked,[id]);assert.equal(delivered.length,2);
for(const m of delivered){
  assert.deepEqual(m.to,["chris@consultc4.com"]);
  assert(m.text.includes("https://consultc4.com/admin/users?request="+id));
  assert(m.text.includes(entry.address));assert(!m.text.includes("other@example.org"));
  assert.equal(m.key,"c4-access-"+id);
}
console.log("Access notifications passed authorization, destination, retry, review link and deduplication checks.");
