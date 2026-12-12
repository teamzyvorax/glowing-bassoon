const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"}});
const cors=()=>new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"}});
async function hash(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function makeKey(){const a=new Uint8Array(12);crypto.getRandomValues(a);const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";const s=[...a].map(x=>alphabet[x%alphabet.length]).join("");return "ZYVORA-"+s.slice(0,4)+"-"+s.slice(4,8)+"-"+s.slice(8,12)}
function admin(req,env){return !!env.ADMIN_SECRET&&req.headers.get("Authorization")==="Bearer "+env.ADMIN_SECRET}
export default {async fetch(req,env){if(req.method==="OPTIONS")return cors();const u=new URL(req.url);try{
if(u.pathname==="/api/health")return json({ok:true,service:"ZYVORA License API"});
if(u.pathname==="/api/request-key"&&req.method==="POST"){
const b=await req.json();const rid=String(b.robloxUserId||"").trim(),rn=String(b.robloxUsername||"").trim(),did=String(b.discordUserId||"").trim(),dn=String(b.discordUsername||"").trim();
if(!/^\d{1,20}$/.test(rid)||!/^\d{17,20}$/.test(did)||rn.length<3||rn.length>20||dn.length<2||dn.length>40)return json({error:"Please enter valid Roblox and Discord IDs and usernames."},400);
const ip=req.headers.get("CF-Connecting-IP")||"unknown";const ipHash=await hash(ip);const since=new Date(Date.now()-86400000).toISOString();
const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM key_request_details WHERE ip_hash=? AND created_at>?").bind(ipHash,since).first();
if(recent&&recent.n>=3)return json({error:"Request limit reached. Try again after 24 hours."},429);
const key=makeKey(),id=crypto.randomUUID(),now=new Date().toISOString(),expires=new Date(Date.now()+86400000).toISOString();
await env.DB.prepare("INSERT INTO licenses(id,key_hash,key_hint,roblox_user_id,first_use_binding,expires_at,created_at) VALUES(?,?,?,?,?,?,?)").bind(id,await hash(key),key.slice(0,11)+"••••",rid,0,expires,now).run();
await env.DB.prepare("INSERT INTO key_request_details(license_id,roblox_username,discord_user_id,discord_username,ip_hash,created_at) VALUES(?,?,?,?,?,?)").bind(id,rn,did,dn,ipHash,now).run();
return json({ok:true,key,expires_at:expires,message:"Your 24-hour key is ready."});
}
if(u.pathname==="/api/redeem"&&req.method==="POST"){const {key,robloxUserId=""}=await req.json();if(typeof key!=="string"||!/^ZYVORA-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/i.test(key))return json({error:"Invalid key format."},400);const h=await hash(key.toUpperCase());const row=await env.DB.prepare("SELECT * FROM licenses WHERE key_hash=?").bind(h).first();if(!row||row.revoked)return json({error:"Key is invalid or revoked."},403);if(row.expires_at&&Date.now()>Date.parse(row.expires_at))return json({error:"This key has expired."},403);if(!/^\d{1,20}$/.test(String(robloxUserId))||row.roblox_user_id!==String(robloxUserId))return json({error:"This key is bound to another Roblox account."},403);if(!row.used_at)await env.DB.prepare("UPDATE licenses SET used_at=? WHERE id=?").bind(new Date().toISOString(),row.id).run();return json({ok:true,message:"License verified. Access approved."})}
if(u.pathname.startsWith("/api/admin/")&&!admin(req,env))return json({error:"Unauthorized."},401);
if(u.pathname==="/api/admin/keys"&&req.method==="GET"){const {results}=await env.DB.prepare("SELECT id,key_hint,roblox_user_id,used_at,expires_at,revoked,created_at FROM licenses ORDER BY created_at DESC LIMIT 250").all();return json({keys:results})}
if(u.pathname==="/api/admin/keys"&&req.method==="POST"){const body=await req.json();const days=Number(body.days);if(![0,1,7,30,365].includes(days))return json({error:"Invalid duration."},400);const key=makeKey(),id=crypto.randomUUID(),now=new Date().toISOString(),expires=days?new Date(Date.now()+days*86400000).toISOString():null;await env.DB.prepare("INSERT INTO licenses(id,key_hash,key_hint,roblox_user_id,first_use_binding,expires_at,created_at) VALUES(?,?,?,?,?,?,?)").bind(id,await hash(key),key.slice(0,11)+"••••",body.robloxUserId?String(body.robloxUserId):null,1,expires,now).run();return json({ok:true,key,id,expires_at:expires})}
const m=u.pathname.match(/^\/api\/admin\/keys\/([a-f0-9-]+)$/i);if(m&&req.method==="DELETE"){await env.DB.prepare("UPDATE licenses SET revoked=1 WHERE id=?").bind(m[1]).run();return json({ok:true})}
return json({error:"Not found."},404)
}catch(e){return json({error:"Server error.",detail:env.ENVIRONMENT==="development"?String(e):undefined},500)}}};
