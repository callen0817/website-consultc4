import { locate } from "../supabase/functions/_shared/project-site.mjs";

const limits=new Map<string,number[]>();
export async function projectLocation(req: Request, routingURL?:string){
  const send=(payload:object,status=200)=>Response.json(payload,{status,headers:{"Cache-Control":"private, no-store"}});
  if(req.method!=="POST")return send({},405);
  if(req.headers.get("origin") && req.headers.get("origin")!==new URL(req.url).origin)return send({},403);
  const ip=req.headers.get("cf-connecting-ip")||"local",now=Date.now();
  const hits=(limits.get(ip)||[]).filter(t=>now-t<60000);
  if(hits.length>=24)return send({error:"Wait a minute before retrying."},429);
  if(limits.size>=4096)limits.clear();
  limits.set(ip,[...hits,now]);
  const raw=await req.text();
  if(raw.length>1300)return send({},413);
  let address;
  try{address=JSON.parse(raw).address}catch{return send({},400)}
  try{return send(await locate(address,routingURL))}
  catch(error){return send({error:error instanceof Error?error.message:"Check the address."},422)}
}
