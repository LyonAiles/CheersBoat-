import {validate,identity} from "./protocol.mjs";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
async function rpc(name:string,args:Record<string,unknown>){
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)throw Error("configuration");
 const r=await fetch(url+"/rest/v1/rpc/cheersboat_community_"+name,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(args)});
 if(!r.ok)throw Error("database");
 return r.status===204?null:await r.json();
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method"},405);
 try{
  // Reject huge bodies before parsing. No logging of coordinates or capabilities.
  const reader=req.body?.getReader();if(!reader)return reply({error:"body"},400);
  const decoder=new TextDecoder();let size=0,raw="";
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:"size"},413);}raw+=decoder.decode(value,{stream:true});}
  raw+=decoder.decode();
  let parsed;try{parsed=JSON.parse(raw);}catch{return reply({error:"body"},400);}
  const v=validate(parsed);if(!v)return reply({error:"invalid"},400);
  if(v.action==="nearby")return reply({boats:v.radius===undefined?await rpc("nearby",{p_lat:v.lat,p_lon:v.lon}):await rpc("range",{p_lat:v.lat,p_lon:v.lon,p_radius_km:v.radius})});
  const id=await identity(v.token);
  if(v.action==="stop"){const ok=await rpc("stop",{p_id:id});return reply({ok},ok?200:409);}
  const ok=await rpc("write",{p_id:id,p_boat:v.boat});
  return reply({ok,id},ok?200:409);
 }catch{return reply({error:"unavailable"},503);}
});
