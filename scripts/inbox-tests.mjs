import { build } from 'esbuild';
import vm from 'node:vm';
import assert from 'node:assert/strict';
let held=[];
let handler, profile, sent, records, stamps, lookups, problem;
const {outputFiles}=await build({entryPoints:['supabase/functions/sync-outreach-replies/index.ts'],bundle:true,platform:'neutral',target:'es2022',format:'esm',external:['@supabase/supabase-js'],write:false});
let js=outputFiles[0].text.replace(/^import .*$/gm,'').replace(/export \{[\s\S]*$/,'');
const expected={opportunity_id:"first",recipient:"person@example.org",subject:"Test scope",sent_at:'2026-09-10T08:00:00Z',checked_at:"2026-12-01T00:00:00Z",spam_checked_at:null,gmail_thread:null};
const mock={
  rpc:async(name,args)=>{
    if(name==='verify_acquisition_cron_token')return {data:args._token==='cron'};
    if(name==='c4_queue_spam'){held.push(args);return {data:true}}
    assert.equal(name,'apply_outreach_reply');records.push(args);return {data:true};
  },
  from(table){
    return {update(patch){if(patch.checked_at){assert.equal(patch.spam_checked_at,patch.checked_at);stamps++}if(patch.problem)problem=patch.problem;return this},eq(){return this},lt(){return this},order(){return this},select(){return this},
      maybeSingle:async()=>({data:{singleton:true}}),limit:async()=>({data:[expected]}), in:async()=>({data:(table==="outreach_spam_review"?held:records).map(r=>({event_key:r._event}))})}
  }
};
const env={SUPABASE_URL:'mock',SUPABASE_SERVICE_ROLE_KEY:'mock'};
const fetch=async (url,options)=>{
 const u=new URL(url);lookups.push(u.pathname);
 assert.equal(options.method??"GET","GET");
 assert.equal(options.redirect,"manual");
 if(u.pathname.endsWith("/profile"))return Response.json({emailAddress:profile});
 if(u.pathname.endsWith("/messages")){
   assert(u.searchParams.get("q").includes("from:person@example.org"));
   assert.equal(u.searchParams.get("includeSpamTrash"),"true");
   assert(u.searchParams.get("q").includes("-in:trash"));
   assert(u.searchParams.get("q").includes("after:"+(Date.parse(expected.sent_at)/1000-1)));
   return Response.json(u.searchParams.get("pageToken")?{messages:["other","spam","trash","both","moved"].map(id=>({id}))}:{messages:[{id:"yes"}],nextPageToken:"more"});
 }
 const id=u.pathname.split('/').pop();const payload={mimeType:"text/plain",headers:[{name:'From',value:expected.recipient},{name:'Subject',value:id==="other"?"Other subject":"Re: Test scope"}]};
 const full=u.searchParams.get("format")==="full";
 if(full){assert(["yes","moved"].includes(id));payload.body={data:btoa("What are your rates?")}}
 const labelIds=id==="spam"?["SPAM"]:id==="both"?["SPAM","TRASH"]:id==="trash"||id==="moved"&&full?["TRASH"]:["INBOX"];
 return Response.json({id,labelIds,threadId:"th",internalDate:"1791000000000",payload});
};
vm.runInNewContext(js+"\nsetHandler(syncReplies);",{fetch,console,Error,createClient:()=>mock,Response,crypto,URLSearchParams,AbortSignal,atob,TextDecoder,URL,setHandler:h=>handler=h});
let sync=async(token='cron')=>handler(new Request('https://example.org',{method:'POST',headers:{'x-c4-cron-token':token}}),env,async()=>{if(!env.connected)throw Error('NOT_CONNECTED');return 'test'});
lookups=[];records=[];stamps=0;
assert.equal((await sync('bad')).status,401);assert(!lookups.length);
assert.equal((await (await sync()).json()).problem,"NOT_CONNECTED");assert(!lookups.length);
env.connected=true;profile="other@example.org";
assert.equal((await (await sync()).json()).problem,"WRONG_MAILBOX");assert.equal(lookups.length,1);assert(!stamps);
profile="chris@consultc4.com";
assert.deepEqual(await(await sync()).json(),{checked:1,matched:1,spam:1,problem:null});
assert.deepEqual(held.map(h=>h._event),["gmail:spam"]);assert.equal(records.length,1);
assert.equal(records[0]._decision,"INTERESTED");
assert.equal(records[0]._id,"first");
assert(!JSON.stringify(records).includes("rates"));
assert.equal((await(await sync()).json()).matched,0);
assert.equal(stamps,2);assert.equal(held.length,1);assert.equal(records.length,1);
console.log("Mocked read-only Gmail sync passed (auth, identity, pagination, filtering, matching, deduplication, privacy).");
