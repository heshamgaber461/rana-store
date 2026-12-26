const { hashPassword } = await import(process.env.ONLINE + '/server/auth.js');
import fs from 'node:fs';
const f=process.env.ONLINE + '/server/data/rana-gaber.json'; const d=JSON.parse(fs.readFileSync(f));
const a=d.users.find(u=>u.username==='admin'); Object.assign(a, await hashPassword('Tulip-Satin-9821'), {mustChange:false});
for (const [u,role] of [['mona','sales'],['hoda','staff'],['acc','accountant']]) if(!d.users.some(x=>x.username===u)) d.users.push({id:'U-'+(2000+d.users.length),username:u,name:u,role,active:true,mustChange:false,createdAt:new Date().toISOString(),...await hashPassword('Tulip-Satin-9821')});
fs.writeFileSync(f, JSON.stringify(d)); console.log('set');
