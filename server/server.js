// خادم مركز الدار — Node 22+ بدون أي مكتبات خارجية
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const seed=require('./seed.js');
const PORT=+process.env.PORT||3000, DATA=process.env.DATA_DIR||path.join(__dirname,'data'), DEMO=process.env.SEED_DEMO==='1';
fs.mkdirSync(DATA,{recursive:true});
const db=new DatabaseSync(path.join(DATA,'aldar.sqlite'));
db.exec('PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL);CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY,u TEXT NOT NULL,exp INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,t TEXT,u TEXT,m TEXT);');
const getKV=k=>{const r=db.prepare('SELECT v FROM kv WHERE k=?').get(k);return r?JSON.parse(r.v):undefined};
const setKV=(k,v)=>db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k,JSON.stringify(v));
const COLS=['settings','services','areas','staff','accounts','patients','delegates','exercises','assigned','appts','waitlist','invoices','expenses','transfers','codes','faq','inventory','custody','insurance','orgs','reviews','requests'];
const iso=d=>d.toISOString().slice(0,10),TODAY=()=>iso(new Date());
const uid=p=>p+crypto.randomBytes(3).toString('hex').toUpperCase();
/* ---- passwords (scrypt) ---- */
const hashPw=(pw)=>{const s=crypto.randomBytes(16);return 's:'+s.toString('hex')+':'+crypto.scryptSync(pw,s,32).toString('hex')};
const checkPw=(pw,h)=>{try{const[,s,x]=h.split(':');const y=crypto.scryptSync(pw,Buffer.from(s,'hex'),32);return crypto.timingSafeEqual(y,Buffer.from(x,'hex'))}catch{return false}};
const genPw=()=>{const c='abcdefghjkmnpqrstuvwxyz23456789';return [...crypto.randomBytes(10)].map(x=>c[x%c.length]).join('')};
/* ---- first run ---- */
if(!getKV('init')){
  const S=seed.build(DEMO);const creds=[];
  S.accounts=S.accounts.filter(a=>DEMO||a.u==='admin').map(a=>{const pw=genPw();creds.push(`${a.role}\t${a.u}\t${pw}`);const{h,p,...r}=a;return{...r,h:hashPw(pw)}});
  COLS.forEach(k=>setKV(k,S[k]));setKV('seq',S.seq);setKV('init',1);
  fs.writeFileSync(path.join(DATA,'FIRST-RUN-CREDENTIALS.txt'),'الدور\tاسم المستخدم\tكلمة المرور (غيّرها بعد أول دخول واحذف هذا الملف)\n'+creds.join('\n')+'\n',{mode:0o600});
  console.log('\n== أول تشغيل: بيانات الدخول في',path.join(DATA,'FIRST-RUN-CREDENTIALS.txt'),'==\n'+creds.join('\n')+'\n');
}
const D={};COLS.forEach(k=>D[k]=getKV(k));D.seq=getKV('seq');
const persist=(...ks)=>ks.forEach(k=>setKV(k,D[k]));
const audit=(u,m)=>db.prepare('INSERT INTO audit(t,u,m) VALUES(?,?,?)').run(new Date().toISOString(),u,String(m).slice(0,300));
/* ---- scheduling (same rules as the client) ---- */
const svcOf=id=>D.services.find(s=>s.id===id),stOf=id=>D.staff.find(s=>s.id===id),areaOf=id=>D.areas.find(a=>a.id===id);
const toMin=t=>{const[a,b]=t.split(':');return +a*60+ +b},fromMin=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const liveA=a=>!['cancelled','noshow'].includes(a.status);
function slotOk(sid,date,time,svc,ignore){const s=stOf(sid);if(!s||!s.approved)return false;const d=new Date(date+'T12:00').getDay();if(!s.days.includes(d))return false;
  const m=toMin(time);if(m<s.from*60||m+svc.dur>s.to*60||m%30)return false;const dur=svc.dur+(svc.home?30:0);
  if(date<TODAY())return false;if(date===TODAY()){const n=new Date(Date.now()+3*3600e3);if(m<=n.getUTCHours()*60+n.getUTCMinutes())return false}
  return !D.appts.some(a=>a.t===sid&&a.date===date&&a.id!==ignore&&liveA(a)&&(()=>{const sv=svcOf(a.svc)||{dur:60};const st=toMin(a.time),en=st+sv.dur+(sv.home?30:0);return m<en&&m+dur>st})())}
function price(svc,areaId,code){const base=svc.price,fee=svc.home&&areaId?(areaOf(areaId)?.fee||0):0;let disc=0,c=null;
  if(code){c=D.codes.find(x=>x.code===String(code).trim().toUpperCase());if(!c||c.until<TODAY()||(c.svc&&c.svc!==svc.id)||c.uses>=c.max)return{err:'code'};disc=c.type==='pct'?(base+fee)*c.val/100:c.val}
  disc=Math.min(disc,base+fee);return{base,fee,disc,total:+(base+fee-disc).toFixed(3),c}}
/* ---- roles & visibility ---- */
const STAFF_R=['reception','therapist','accounts','branch','admin','org'];
function me(req){const sid=(/(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie||'')||[])[1];if(!sid)return null;const r=db.prepare('SELECT u,exp FROM sessions WHERE sid=?').get(sid);if(!r||r.exp<Date.now()){return null}
  const a=D.accounts.find(x=>x.u===r.u);if(!a)return null;db.prepare('UPDATE sessions SET exp=? WHERE sid=?').run(Date.now()+(a.role==='patient'?7*864e5:15*60e3),sid);return a}
const strip=a=>{const{h,...r}=a;return r};
const stripAppt=a=>({id:a.id,t:a.t,date:a.date,time:a.time,svc:a.svc,status:a.status,type:a.type});
function view(u){
  const out={settings:D.settings,services:D.services,areas:D.areas,staff:D.staff.filter(s=>s.approved||(u&&u.role==='admin')),faq:D.faq,exercises:[],seq:0};
  const R=u?u.role:'public';
  const ownAppts=()=>D.appts.filter(a=>a.pid===u.pid);
  if(R==='public'){out.appts=D.appts.map(stripAppt);return out}
  if(R==='patient'){const own=ownAppts().map(a=>a),ids=new Set(own.map(a=>a.id));out.appts=[...own,...D.appts.filter(a=>!ids.has(a.id)).map(stripAppt)];out.patients=D.patients.filter(p=>p.id===u.pid);
    out.invoices=D.invoices.filter(i=>i.pid===u.pid);out.delegates=D.delegates.filter(d=>d.pid===u.pid);out.assigned=D.assigned.filter(x=>x.pid===u.pid);out.exercises=D.exercises.filter(e=>e.status==='approved');out.reviews=D.reviews.filter(r=>r.pid===u.pid);out.requests=D.requests.filter(r=>r.pid===u.pid);out.account={u:u.u,role:u.role,pid:u.pid,ar:u.ar,en:u.en};return out}
  const base={...out,account:strip(u)};
  if(R==='therapist'){const mine=D.appts.filter(a=>a.t===u.staff);const pids=new Set(mine.map(a=>a.pid));const ids=new Set(mine.map(a=>a.id));
    return{...base,appts:[...mine,...D.appts.filter(a=>!ids.has(a.id)).map(stripAppt)],patients:D.patients.filter(p=>pids.has(p.id)),assigned:D.assigned.filter(x=>pids.has(x.pid)),exercises:D.exercises,custody:D.custody.filter(c=>c.who===u.staff),expenses:D.expenses.filter(e=>e.who===u.u),waitlist:[],invoices:[],inventory:[]}}
  if(R==='reception')return{...base,appts:D.appts,patients:D.patients,waitlist:D.waitlist,insurance:D.insurance,invoices:D.invoices,assigned:[],exercises:[],accounts:D.accounts.filter(a=>a.role==='patient').map(a=>({u:a.u,role:a.role,pid:a.pid,ar:a.ar,en:a.en}))};
  if(R==='accounts')return{...base,appts:D.appts,patients:D.patients.map(p=>({id:p.id,name:p.name,phone:p.phone,pkg:p.pkg})),invoices:D.invoices,expenses:D.expenses,transfers:D.transfers,orgs:D.orgs};
  if(R==='branch')return{...base,appts:D.appts,patients:D.patients.map(p=>({id:p.id,name:p.name,pkg:p.pkg})),invoices:D.invoices};
  if(R==='org'){const o=D.orgs.filter(o=>o.id===u.org);const pids=new Set(o.flatMap(x=>x.items.map(i=>i.pid)));return{...base,orgs:o,patients:D.patients.filter(p=>pids.has(p.id)).map(p=>({id:p.id,name:p.name}))}}
  if(R==='admin'){const o={...base};COLS.forEach(k=>{if(!(k in o))o[k]=D[k]});o.accounts=D.accounts.map(strip);o.staff=D.staff;o.exercises=D.exercises;o.audit=db.prepare('SELECT t,u,m FROM audit ORDER BY id DESC LIMIT 300').all();return o}
}
/* ---- write rules: collection -> role -> allowed changed fields on existing rows / may create / may delete ---- */
const W={
 appts:{patient:{f:['status','date','time'],c:0,d:0,own:a=>a},therapist:{f:['status','paid','t'],c:0,d:0},reception:{f:['status','date','time','t','sent','paid','area','addr','note'],c:1,d:0},admin:{f:'*',c:1,d:1},accounts:{f:['paid'],c:0,d:0}},
 patients:{patient:{f:['intake','pain'],c:0,d:0},therapist:{f:['notes','goals'],c:0,d:0},reception:{f:['name','phone','area','addr','hasAcct'],c:1,d:0},admin:{f:'*',c:1,d:1},accounts:{f:['pkg'],c:0,d:0}},
 delegates:{patient:{f:['active'],c:1,d:0},admin:{f:'*',c:1,d:1}},
 assigned:{patient:{f:['log'],c:0,d:0},therapist:{f:['log','reps','days'],c:1,d:1},admin:{f:'*',c:1,d:1}},
 exercises:{therapist:{f:[],c:1,d:0},admin:{f:'*',c:1,d:1}},
 waitlist:{therapist:{f:[],c:1,d:0},reception:{f:'*',c:1,d:1},admin:{f:'*',c:1,d:1}},
 invoices:{reception:{f:[],c:1,d:0},accounts:{f:['paid','method'],c:0,d:0},therapist:{f:['paid','method'],c:0,d:0},admin:{f:'*',c:1,d:1}},
 expenses:{therapist:{f:[],c:1,d:0},accounts:{f:['st'],c:0,d:0},admin:{f:'*',c:1,d:1}},
 transfers:{accounts:{f:[],c:1,d:0}},
 reviews:{patient:{f:'*',c:1,d:1}},requests:{patient:{f:'*',c:1,d:0},admin:{f:'*',c:1,d:1}},
 insurance:{reception:{f:['st'],c:1,d:0},admin:{f:'*',c:1,d:1}},
 custody:{admin:{f:'*',c:1,d:1}},inventory:{admin:{f:'*',c:1,d:1}},
 staff:{admin:{f:'*',c:1,d:1}},services:{admin:{f:'*',c:1,d:1}},areas:{admin:{f:'*',c:1,d:1}},codes:{admin:{f:'*',c:1,d:1}},faq:{admin:{f:'*',c:1,d:1}},settings:{admin:{f:'*',c:0,d:0}}
};
const rowOwn=(col,u,row)=>{if(u.role==='patient'){if(col==='appts'||col==='patients'||col==='invoices')return(col==='patients'?row.id:row.pid)===u.pid;return row.pid===u.pid}
  if(u.role==='therapist'){if(col==='appts')return row.t===u.staff;if(col==='expenses')return row.who===u.u;if(col==='assigned'||col==='patients')return D.appts.some(a=>a.t===u.staff&&a.pid===(col==='patients'?row.id:row.pid));return true}return true};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function sync(u,changes){
  const done=[],bad=[],extra=new Set();
  for(const col of Object.keys(changes||{})){
    const rule=(W[col]||{})[u.role];if(!rule){bad.push(col);continue}
    if(col==='settings'){if(u.role!=='admin'){bad.push(col);continue}const s=changes.settings;['wa','phone','insta','maps','hours_ar','hours_en'].forEach(k=>{if(typeof s[k]==='string')D.settings[k]=s[k].slice(0,300)});D.settings.cancelHours=Math.max(0,Math.min(72,+s.cancelHours||6));done.push(col);continue}
    const inc=changes[col];if(!Array.isArray(inc)){bad.push(col);continue}
    const cur=D[col];const byId=new Map(cur.map(r=>[r.id,r]));const key=r=>r.id??r.code;const curBy=new Map(cur.map(r=>[key(r),r]));
    const next=[];const seen=new Set();
    for(const row of inc){const old=curBy.get(key(row));seen.add(key(row));
      if(!old){if(!rule.c){continue}let nr={...row};
        if(u.role==='patient'&&(col==='delegates'||col==='reviews'||col==='requests'))nr.pid=u.pid;
        if(col==='appts'){nr.ref='DAR-'+(++D.seq);persist('seq')}if(col==='expenses'&&u.role==='therapist'){nr.who=u.u;nr.st='pending'}
        if(col==='appts'){const sv=svcOf(nr.svc);if(!sv||!slotOk(nr.t,nr.date,nr.time,sv))continue}
        next.push(nr);continue}
      // existing row
      if(!rowOwn(col,u,old)||eq(old,row)){next.push(old);continue}
      const keys=new Set([...Object.keys(old),...Object.keys(row)]);const ch=[...keys].filter(k=>!eq(old[k],row[k]));
      if(rule.f!=='*'&&ch.some(k=>!rule.f.includes(k))){next.push(old);bad.push(col+':'+ch.join());continue}
      if(col==='appts'&&(ch.includes('date')||ch.includes('time')||ch.includes('t'))){const sv=svcOf(old.svc);const nd=row.date??old.date,nt=row.time??old.time,nt2=row.t??old.t;if(!slotOk(nt2,nd,nt,sv,old.id)){next.push(old);bad.push('slot');continue}}
      if(col==='appts'&&u.role==='patient'&&!(row.status==='cancelled'||row.status===old.status)){next.push(old);bad.push('status');continue}
      if(col==='appts'&&u.role==='patient'&&new Date(old.date+'T'+old.time+':00+03:00')-Date.now()<D.settings.cancelHours*3600e3){next.push(old);bad.push('late');continue}
      if(col==='appts'&&ch.includes('status')&&row.status==='done'&&old.status!=='done'){const p=D.patients.find(x=>x.id===old.pid);if(p&&p.pkg&&p.pkg.left>0){p.pkg.left--;extra.add('patients')}}
      next.push({...old,...Object.fromEntries(ch.map(k=>[k,row[k]]))});
    }
    // rows the client could not see (or didn't send) stay; visible rows missing from payload are deletions if allowed
    for(const old of cur){if(seen.has(key(old)))continue;if(rowOwn(col,u,old)&&visibleTo(col,u,old)&&rule.d)continue;next.push(old)}
    D[col]=next;done.push(col);
  }
  persist(...done,...extra);if(done.length)audit(u.u,'sync '+done.join(','));return{done,bad};
}
const visibleTo=(col,u,row)=>{const v=view(u)[col];return Array.isArray(v)&&v.some(r=>r.id===row.id&&(col!=='appts'||r.pid!==undefined||u.role==='admin'||u.role==='reception'||u.role==='accounts'||u.role==='branch'))};
/* ---- booking by visitor ---- */
const rate=new Map();const hit=(k,max,ms)=>{const n=Date.now(),a=(rate.get(k)||[]).filter(t=>n-t<ms);a.push(n);rate.set(k,a);return a.length>max};
function book(b,ip){
  if(hit('b'+ip,10,3600e3))return{err:'rate'};
  const svc=svcOf(b.svc);if(!svc||!svc.active)return{err:'svc'};const name=String(b.name||'').trim().slice(0,80),phone=String(b.phone||'').replace(/\s/g,'');
  if(!name||!/^\d{8}$/.test(phone))return{err:'contact'};if(svc.home&&!String(b.addr||'').trim())return{err:'addr'};
  const sids=b.t?[b.t]:D.staff.filter(s=>s.approved).map(s=>s.id);const t=sids.find(id=>slotOk(id,b.date,b.time,svc));if(!t)return{err:'slot'};
  const pr=price(svc,b.area,b.code);if(pr.err)return{err:'code'};
  let p=D.patients.find(x=>x.phone===phone);if(!p){p={id:uid('p').toLowerCase(),name,phone,area:b.area||'',addr:String(b.addr||'').slice(0,200),pkg:{total:0,left:0,paid:false},hasAcct:false,notes:'',goals:''};D.patients.push(p)}
  if(pr.c)pr.c.uses++;const ref='DAR-'+(++D.seq);
  const a={id:uid('A'),ref,pid:p.id,name,phone,svc:svc.id,t,date:b.date,time:b.time,area:svc.home?(b.area||''):'',addr:String(b.addr||'').slice(0,200),type:svc.home?'home':'clinic',status:'pending',pay:'cash',paid:0,src:'web',price:pr.total,note:String((b.acc||'')+' '+(b.zoneTxt||'')).slice(0,200),code:pr.c?pr.c.code:''};
  D.appts.push(a);D.invoices.push({id:'I-'+(2000+D.invoices.length+1),pid:p.id,appt:a.id,amt:pr.total,paid:0,method:'',date:TODAY()});
  persist('appts','patients','invoices','codes');setKV('seq',D.seq);audit('guest','booking '+ref);return{ok:true,appt:{ref,svc:a.svc,t,date:a.date,time:a.time,price:a.price}}}
/* ---- accounts ---- */
function accountOp(u,b){
  if(b.op==='issue'&&(u.role==='reception'||u.role==='admin')){const p=D.patients.find(x=>x.id===b.pid);if(!p||b.verified!==true)return{err:'verify'};const un='p'+p.phone.slice(-4)+uid('').slice(0,2).toLowerCase(),pw=genPw();
    D.accounts=D.accounts.filter(a=>a.pid!==p.id);D.accounts.push({u:un,h:hashPw(pw),role:'patient',pid:p.id,ar:p.name,en:p.name});p.hasAcct=true;db.prepare('DELETE FROM sessions WHERE u IN (SELECT u FROM sessions WHERE 0)').run();persist('accounts','patients');audit(u.u,'issue account '+un);return{ok:true,u:un,pw}}
  if(u.role!=='admin')return{err:'forbidden'};
  if(b.op==='create'){const un=String(b.u||'').trim();if(!/^[a-z0-9._-]{3,32}$/i.test(un)||D.accounts.some(a=>a.u===un))return{err:'username'};if(!['reception','therapist','accounts','branch','admin','org'].includes(b.role))return{err:'role'};
    const pw=genPw();const acc={u:un,h:hashPw(pw),role:b.role,ar:String(b.name).slice(0,80),en:String(b.name).slice(0,80)};if(b.role==='therapist')acc.staff=b.staff;if(b.role==='org')acc.org=b.org;D.accounts.push(acc);persist('accounts');audit(u.u,'create account '+un);return{ok:true,u:un,pw}}
  if(b.op==='reset'){const a=D.accounts.find(x=>x.u===b.u);if(!a)return{err:'nf'};const pw=genPw();a.h=hashPw(pw);db.prepare('DELETE FROM sessions WHERE u=?').run(a.u);persist('accounts');audit(u.u,'reset password '+a.u);return{ok:true,u:a.u,pw}}
  if(b.op==='addstaff'){const s={id:uid('t').toLowerCase(),nar:String(b.nar).slice(0,80),nen:String(b.nar).slice(0,80),sar:String(b.sar||'').slice(0,80),sen:String(b.sar||'').slice(0,80),days:[0,1,2,3,4],from:+b.from||9,to:+b.to||19,approved:false};D.staff.push(s);persist('staff');audit(u.u,'add staff '+s.nar);return{ok:true,id:s.id}}
  return{err:'op'}}
/* ---- http ---- */
const send=(res,code,obj,h={})=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...h});res.end(JSON.stringify(obj))};
const body=req=>new Promise((ok,no)=>{let b='';req.on('data',c=>{b+=c;if(b.length>2e6){no(new Error('big'));req.destroy()}});req.on('end',()=>{try{ok(b?clean(JSON.parse(b)):{})}catch(e){no(e)}})});
const html=fs.readFileSync(path.join(__dirname,'public','index.html'),'utf8');
const lock=new Map();
const clean=v=>typeof v==='string'?v.replace(/[<>"`]/g,'').slice(0,2000):Array.isArray(v)?v.map(clean):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clean(x)])):v;
const SW=`const C='aldar-v1';self.addEventListener('install',e=>{self.skipWaiting()});self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname==='/staff')return;e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(m=>m||(e.request.mode==='navigate'?caches.match('/'):Response.error()))))});`;
const SEC={'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'};
http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://x'),ip=req.headers['x-forwarded-for']?.split(',')[0].trim()||req.socket.remoteAddress,secure=req.headers['x-forwarded-proto']==='https';
    if(!url.pathname.startsWith('/api/')){const host=(req.headers.host||'').toLowerCase();const staff=url.pathname==='/staff'||host.startsWith('staff.');
      const STATIC={'/manifest.webmanifest':['application/manifest+json',()=>JSON.stringify({name:'مركز الدار للعلاج الطبيعي',short_name:'الدار',lang:'ar',dir:'rtl',start_url:'/',scope:'/',display:'standalone',background_color:'#F6FAF8',theme_color:'#062E23',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any maskable'},{src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]})],'/sw.js':['text/javascript',()=>SW],'/icon-192.png':['image/png',()=>fs.readFileSync(path.join(__dirname,'public','icon-192.png'))],'/icon-512.png':['image/png',()=>fs.readFileSync(path.join(__dirname,'public','icon-512.png'))],'/og.png':['image/png',()=>fs.readFileSync(path.join(__dirname,'public','og.png'))],'/robots.txt':['text/plain',()=>'User-agent: *\nAllow: /\nDisallow: /staff\nDisallow: /api/\n']};
      if(STATIC[url.pathname]){const [ct,f]=STATIC[url.pathname];res.writeHead(200,{'Content-Type':ct,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'});return res.end(f())}
      if(url.pathname!=='/'&&url.pathname!=='/staff'&&url.pathname!=='/index.html'){res.writeHead(404);return res.end('not found')}
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',...SEC});return res.end(html.replace('<!--MODE-->',`<script>window.__MODE='${staff?'staff':'public'}'</script>`))}
    const u=me(req);
    if(url.pathname==='/api/state'&&req.method==='GET')return send(res,200,view(u));
    if(req.method!=='POST')return send(res,405,{err:'method'});
    const b=await body(req);
    if(url.pathname==='/api/login'){
      const k=ip+'|'+String(b.u).toLowerCase(),L=lock.get(k)||{n:0,t:0};if(Date.now()<L.t)return send(res,429,{err:'locked'});
      const a=D.accounts.find(x=>x.u===String(b.u||'').trim());const staffLogin=!!b.role;
      const ok=a&&checkPw(String(b.p||''),a.h)&&(staffLogin?a.role===b.role&&a.role!=='patient':a.role==='patient');
      if(!ok){L.n++;if(L.n>=5){L.t=Date.now()+30000;L.n=0}lock.set(k,L);audit(String(b.u).slice(0,40),'failed login');return send(res,401,{err:'bad'})}
      lock.delete(k);const sid=crypto.randomBytes(24).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sid,a.u,Date.now()+(a.role==='patient'?7*864e5:15*60e3));audit(a.u,'login');
      return send(res,200,{ok:true},{'Set-Cookie':`sid=${sid}; HttpOnly; SameSite=Lax; Path=/${secure?'; Secure':''}`})}
    if(url.pathname==='/api/logout'){if(u){db.prepare('DELETE FROM sessions WHERE u=?').run(u.u);audit(u.u,'logout')}return send(res,200,{ok:true},{'Set-Cookie':'sid=; Max-Age=0; Path=/'})}
    if(url.pathname==='/api/price'){const sv=svcOf(b.svc);if(!sv)return send(res,200,{err:'svc'});const p=price(sv,b.area,b.code);return send(res,200,p.err?{err:p.err}:{total:p.total,disc:p.disc,fee:p.fee})}
    if(url.pathname==='/api/waitlist'){if(hit('w'+ip,10,3600e3))return send(res,429,{err:'rate'});const n=String(b.name||'').trim().slice(0,80),ph=String(b.phone||'').replace(/\s/g,'');if(!n||!/^\d{8}$/.test(ph)||!svcOf(b.svc))return send(res,200,{err:'bad'});D.waitlist.push({id:uid('W'),name:n,phone:ph,svc:b.svc,date:String(b.date).slice(0,10),area:String(b.area||'')});persist('waitlist');audit('guest','waitlist');return send(res,200,{ok:true})}
    if(url.pathname==='/api/book')return send(res,200,book(b,ip));
    if(!u)return send(res,401,{err:'auth'});
    if(url.pathname==='/api/sync')return send(res,200,sync(u,b.changes));
    if(url.pathname==='/api/account')return send(res,200,accountOp(u,b));
    if(url.pathname==='/api/audit'){if(b.m)audit(u.u,String(b.m).slice(0,200));return send(res,200,{ok:true})}
    send(res,404,{err:'nf'});
  }catch(e){console.error(e);send(res,500,{err:'server'})}
}).listen(PORT,()=>console.log('Al-Dar server on http://localhost:'+PORT+'  (staff: /staff)'));
