const LEVELS=405,lvOK=l=>l<LEVELS&&!(l>=200&&l<205),MIN=3,MAX=1e6,TOP=100;
const H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,PUT,POST,DELETE','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400','Cache-Control':'no-store'};
const out=(b,status=200)=>Response.json(b,{status,headers:H});
const hex=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const UUID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const cleanName=s=>typeof s==='string'?s.normalize('NFKC').replace(/[\p{C}]/gu,'').replace(/\s+/g,' ').trim():'';

export default {async fetch(req,env){
  try{return await route(req,env)}catch(e){console.error(e);return out({error:'server'},500)}
}};

async function route(req,env){
  const path=new URL(req.url).pathname,db=env.DB,m=req.method;
  if(m==='OPTIONS')return new Response(null,{status:204,headers:H});
  if(m==='GET'){
    const l=path.match(/^\/level\/(\d{1,3})$/);
    if(l){if(!lvOK(+l[1]))return out({error:'level'},400);
      return out((await db.prepare('SELECT p.name,s.time,s.miss FROM scores s JOIN players p ON p.id=s.player WHERE s.level=? ORDER BY s.time,s.miss,s.at LIMIT ?').bind(+l[1],TOP).all()).results)}
    if(path==='/top')return out((await db.prepare('SELECT p.name,COUNT(*) solved,CAST(ROUND(AVG(s.time)) AS INTEGER) avg,SUM(s.miss) miss FROM scores s JOIN players p ON p.id=s.player GROUP BY p.id ORDER BY solved DESC,AVG(s.time) LIMIT ?').bind(TOP).all()).results);
    return out({error:'not found'},404)}
  if(!(m==='PUT'&&path==='/me'||m==='DELETE'&&path==='/me'||m==='POST'&&path==='/scores'))return out({error:'not found'},404);
  if(!(await env.RL.limit({key:req.headers.get('CF-Connecting-IP')||'local'})).success)return out({error:'slow down'},429);
  const raw=await req.text();let b;if(raw.length>8000)return out({error:'too big'},413);
  try{b=JSON.parse(raw)}catch(e){}
  if(!b||!UUID.test(b.id)||!UUID.test(b.key))return out({error:'bad request'},400);
  const key=await hex(b.key),me=await db.prepare('SELECT key FROM players WHERE id=?').bind(b.id).first();
  if(me&&me.key!==key)return out({error:'forbidden'},403);
  if(m==='PUT'){
    const name=cleanName(b.name),len=[...name].length;if(len<1||len>16)return out({error:'name'},400);
    try{await db.prepare('INSERT INTO players(id,key,name,lname,at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,lname=excluded.lname').bind(b.id,key,name,name.toLowerCase(),Date.now()).run()}
    catch(e){if(/UNIQUE/.test(String(e)))return out({error:'taken'},409);throw e}
    return out({name})}
  if(m==='DELETE'){
    if(me)await db.batch([db.prepare('DELETE FROM scores WHERE player=?').bind(b.id),db.prepare('DELETE FROM players WHERE id=?').bind(b.id)]);
    return out({ok:true})}
  if(!me)return out({error:'unknown player'},403);
  const ok=Object.entries(b.scores||{}).filter(([l,t])=>/^\d{1,3}$/.test(l)&&lvOK(+l)&&Array.isArray(t)&&Number.isInteger(t[0])&&t[0]>=MIN&&t[0]<=MAX&&Number.isInteger(t[1])&&t[1]>=0&&t[1]<=999);
  if(ok.length)await db.prepare(`INSERT OR IGNORE INTO scores(player,level,time,miss,at) SELECT ?1,CAST(key AS INTEGER),json_extract(value,'$[0]'),json_extract(value,'$[1]'),?2 FROM json_each(?3)`).bind(b.id,Date.now(),JSON.stringify(Object.fromEntries(ok))).run();
  return out({ok:true})}
