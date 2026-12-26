import http from 'node:http'; import { DatabaseSync } from 'node:sqlite'; import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { return s === 'cloudflare:sockets' ? { url: 'data:text/javascript,export const connect=()=>{throw new Error("no sockets here")}', shortCircuit: true } : n(s, c); } });
const api = await import((process.env.OUT || '/tmp') + '/d1-api.mjs'), { hashPassword } = await import(process.env.ONLINE + '/server/auth.js');
const db=new DatabaseSync(process.env.DBF||':memory:'); let batches=0;
const run=s=>{const st=db.prepare(s.q);const a=s.p; return /^\s*(select|with)/i.test(s.q)?{results:st.all(...a)}:(st.run(...a),{results:[]})};
const mk=(q,p=[])=>({q,p,bind:(...x)=>mk(q,x),first:async()=>run({q,p}).results[0]??null,run:async()=>run({q,p}),all:async()=>run({q,p})});
const DB={prepare:q=>mk(q),batch:async l=>{batches++;db.exec('BEGIN');try{const r=l.map(run);db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
const call=async(m,p,b,h={})=>api.onRequest({request:new Request('http://x'+p,{method:m,body:b,headers:h}),env:{DB},waitUntil(){},params:{},next(){},data:{}});
await call('GET','/api/catalog');
const row=k=>db.prepare("SELECT k,data FROM docs WHERE coll='users'").all().map(r=>({k:r.k,u:JSON.parse(r.data)}));
for(const r of row()) if(r.u.username==='admin') db.prepare("UPDATE docs SET data=? WHERE coll='users' AND k=?").run(JSON.stringify({...r.u,...await hashPassword('Tulip-Satin-9821'),mustChange:false}),r.k);
let i=5;for(const [u,role] of [['mona','sales'],['hoda','staff'],['acc','accountant']]){const x={id:'U-20'+i,username:u,name:u,role,active:true,mustChange:false,createdAt:new Date().toISOString(),...await hashPassword('Tulip-Satin-9821')};db.prepare("INSERT INTO docs(coll,k,data,pos) VALUES('users',?,?,?)").run('id:'+x.id,JSON.stringify(x),i++)}
http.createServer(async(q,s)=>{const c=[];for await(const x of q)c.push(x);const h={};for(const[k,v]of Object.entries(q.headers))h[k]=String(v);const r=await call(q.method,q.url,['GET','HEAD'].includes(q.method)?undefined:Buffer.concat(c),h);s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()))}).listen(8796,()=>console.log('d1 up'));
