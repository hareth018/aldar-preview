// بيانات البداية (seed) — تُنفَّذ مرة واحدة عند أول تشغيل
const iso=d=>d.toISOString().slice(0,10);
const addDays=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
const TODAY=addDays(0);
const uid=(p)=>p+Math.random().toString(36).slice(2,7).toUpperCase();
function build(demo){
const DB={
 settings:{wa:'97300000000',insta:'https://instagram.com/',maps:'https://maps.google.com/',phone:'+973 0000 0000',hours_ar:'السبت – الخميس: ٨ص – ١٠م',hours_en:'Sat – Thu: 8am – 10pm',cancelHours:6,reminders:true},
 services:[
  {id:'s1',ic:'🏠',ar:'جلسة علاج طبيعي منزلية',en:'Home physiotherapy session',dur:60,price:15,home:true,active:true,da:'أخصائي يصلك إلى بيتك بكامل المعدات لجلسة تقييم وعلاج.',de:'A therapist comes to your home with full equipment for assessment and treatment.'},
  {id:'s2',ic:'🦴',ar:'علاج آلام الظهر والرقبة',en:'Back & neck pain therapy',dur:60,price:18,home:true,active:true,da:'علاج يدوي وتمارين تقوية لآلام الفقرات والعضلات.',de:'Manual therapy and strengthening for spine and muscle pain.'},
  {id:'s3',ic:'🦵',ar:'تأهيل إصابات الركبة والمفاصل',en:'Knee & joint rehabilitation',dur:60,price:18,home:true,active:true,da:'برنامج تأهيل بعد الإصابات والعمليات.',de:'Rehabilitation program after injury or surgery.'},
  {id:'s4',ic:'🧠',ar:'تأهيل ما بعد الجلطات',en:'Post-stroke rehabilitation',dur:75,price:22,home:true,active:true,da:'تدريب على الحركة والتوازن واستعادة الاستقلالية.',de:'Movement, balance and independence training.'},
  {id:'s5',ic:'👴',ar:'رعاية كبار السن',en:'Elderly mobility care',dur:60,price:16,home:true,active:true,da:'تمارين توازن ووقاية من السقوط في بيئة آمنة.',de:'Balance and fall-prevention exercises in a safe setting.'},
  {id:'s6',ic:'🏥',ar:'جلسة داخل المركز',en:'In-clinic session',dur:45,price:12,home:false,active:true,da:'جلسة في المركز بأجهزة العلاج الكهربائي والمائي.',de:'In-clinic session with electrotherapy equipment.'},
  {id:'s7',ic:'📋',ar:'تقييم أولي',en:'Initial assessment',dur:45,price:10,home:true,active:true,da:'فحص شامل وخطة علاج مكتوبة.',de:'Full examination and a written treatment plan.'}],
 areas:[{id:'a1',ar:'المنامة',en:'Manama',fee:0},{id:'a2',ar:'المحرق',en:'Muharraq',fee:1},{id:'a3',ar:'الرفاع',en:'Riffa',fee:2},{id:'a4',ar:'مدينة عيسى',en:'Isa Town',fee:1.5},{id:'a5',ar:'مدينة حمد',en:'Hamad Town',fee:2},{id:'a6',ar:'سترة',en:'Sitra',fee:1.5},{id:'a7',ar:'البديع',en:'Budaiya',fee:2},{id:'a8',ar:'سار',en:'Saar',fee:2}],
 staff:[
  {id:'t1',nar:'د. سارة المحمود',nen:'Dr. Sara Al-Mahmood',sar:'علاج العمود الفقري',sen:'Spine therapy',bio:'ar',days:[0,1,2,3,4],from:9,to:19,approved:true},
  {id:'t2',nar:'أ. خالد العلي',nen:'Khalid Al-Ali',sar:'تأهيل الإصابات الرياضية',sen:'Sports injury rehab',days:[0,1,2,3,4],from:10,to:20,approved:true},
  {id:'t3',nar:'د. مريم الجاسم',nen:'Dr. Maryam Al-Jasim',sar:'تأهيل الأعصاب وكبار السن',sen:'Neuro & geriatric rehab',days:[0,1,2,3,6],from:8,to:16,approved:true},
  {id:'t4',nar:'أ. يوسف حسن',nen:'Yousif Hasan',sar:'العلاج المنزلي العام',sen:'General home therapy',days:[0,1,2,3,4],from:12,to:21,approved:false}],
 accounts:[
  {"u": "reception", "h": "bbe74eb73372498fdb45f28a5a82691763b0335b4aa4a81a498fe22789d55a85", "role": "reception", "ar": "نور — الاستقبال", "en": "Noor — Reception"},
  {"u": "sara", "h": "e46656dc92fa29b782d92da31ec17cf501ee4ffc089003eb0bb97b90ff8c2799", "role": "therapist", "ar": "د. سارة المحمود", "en": "Dr. Sara", "staff": "t1"},
  {"u": "khalid", "h": "65658b7fd71796db7c95a628bdf60bd89572aad5fc6140d50177fd62a9ab4ab1", "role": "therapist", "ar": "أ. خالد العلي", "en": "Khalid", "staff": "t2"},
  {"u": "admin", "h": "e9de3dc7c11fd701e756f64747eb018cf6e39cb2cc106dca7f6f27265a7b704d", "role": "admin", "ar": "مدير النظام", "en": "System admin"},
  {"u": "accounts", "h": "57233b598588bf911867ab9a1b6c8f54dabb9818a6a6a4c1a9bce32b37613743", "role": "accounts", "ar": "الحسابات", "en": "Accounts"},
  {"u": "branch", "h": "9fec7b123d938aadfd025414d7097154a85aed479923c401e379da064a0f7bfe", "role": "branch", "ar": "مدير الفرع", "en": "Branch manager"},
  {"u": "ahmed", "h": "6ea927f7123da3977da0746cfe7142ec78fc1106aba403f329f330b484f1ca4e", "role": "patient", "ar": "أحمد الكوهجي", "en": "Ahmed Al-Kooheji", "pid": "p1"},
  {"u": "fatema", "h": "3c214fa307e16bd3afbfac99a3ab799b503ab14a68b756ce9fb2926593cc0818", "role": "patient", "ar": "فاطمة العبدالله", "en": "Fatema Al-Abdulla", "pid": "p2"},
  {"u": "bapco", "h": "9cf724c60a010f595ff98b9442f725245563688db714862fafe5ef1ce18feb19", "role": "org", "ar": "شركة بتلكو — جهة متعاقدة", "en": "Corporate client", "org": "o1"},
 ],
 patients:[
  {id:'p1',name:'أحمد الكوهجي',phone:'39000001',area:'a1',addr:'مبنى ١٢، طريق ٣٣٠٠، المنامة',pkg:{total:10,left:6,paid:true},hasAcct:true,notes:'آلام أسفل الظهر منذ ٣ أشهر. يتجنب رفع الأحمال.',goals:'العودة للمشي ٣٠ دقيقة دون ألم'},
  {id:'p2',name:'فاطمة العبدالله',phone:'39000002',area:'a3',addr:'منزل ٤٥، شارع ٧٠، الرفاع',pkg:{total:12,left:9,paid:true},hasAcct:true,notes:'بعد استبدال مفصل الركبة اليمنى.',goals:'صعود الدرج بدون عكاز'},
  {id:'p3',name:'جاسم الخياط',phone:'39000003',area:'a2',addr:'مبنى ٨، المحرق',pkg:{total:0,left:0,paid:false},hasAcct:false,notes:'',goals:''}],
 delegates:[{id:'d1',pid:'p1',name:'نورة الكوهجي (الابنة)',scope:'appointments',until:addDays(60),active:true}],
 exercises:[
  {id:'e1',ar:'إطالة أسفل الظهر (وضع الطفل)',en:'Child’s pose stretch',how:'ثبّت ٣٠ ثانية مع تنفس بطيء.',status:'approved',vid:'MP4 · ٠:٤٥'},
  {id:'e2',ar:'رفع الحوض (جسر)',en:'Glute bridge',how:'ارفع الحوض ببطء وثبّت ٣ ثوان.',status:'approved',vid:'MP4 · ١:١٠'},
  {id:'e3',ar:'تقوية عضلة الفخذ الأمامية',en:'Quad sets',how:'اضغط الركبة على الأرض ٥ ثوان.',status:'approved',vid:'MP4 · ٠:٥٠'},
  {id:'e4',ar:'دوران الرقبة اللطيف',en:'Gentle neck rotations',how:'دوّر الرقبة ببطء دون ألم.',status:'pending',vid:'رابط خارجي'}],
 assigned:[
  {id:'x1',pid:'p1',ex:'e1',reps:'٣ × ٣٠ ثانية',days:'يومياً',log:[{d:addDays(-1),done:true,diff:'سهل',note:''}]},
  {id:'x2',pid:'p1',ex:'e2',reps:'٣ × ١٢',days:'سبت، اثنين، أربعاء',log:[{d:addDays(-2),done:true,diff:'متوسط',note:'شعرت بشد في الأرداف'}]},
  {id:'x3',pid:'p2',ex:'e3',reps:'٣ × ١٠',days:'يومياً',log:[]}],
 appts:[],waitlist:[
  {id:'w1',name:'سلمان الناصر',phone:'39000009',svc:'s2',date:addDays(1),area:'a1'}],
 invoices:[],expenses:[
  {id:'x1',who:'sara',vendor:'صيدلية الشفاء',cat:'مستهلكات',amt:8.5,date:addDays(-1),src:'نقد',st:'pending'},
  {id:'x2',who:'khalid',vendor:'مورد المعدات الطبية',cat:'معدات',amt:42,date:addDays(-3),src:'تحويل',st:'approved'}],
 transfers:[],codes:[{code:'DAR10',type:'pct',val:10,until:addDays(120),svc:'',uses:0,max:100},{code:'WELCOME2',type:'fix',val:2,until:addDays(60),svc:'s1',uses:0,max:50}],
 faq:[
  {q:'ar',id:'f1',qa:'هل الأخصائي يحضر بكامل المعدات؟',qe:'Does the therapist bring all equipment?',aa:'نعم، يحضر الأخصائي الأجهزة والمستلزمات اللازمة للجلسة.',ae:'Yes, the therapist brings the equipment needed for your session.'},
  {id:'f2',qa:'كيف أدفع؟',qe:'How do I pay?',aa:'الدفع نقداً عند الزيارة، ويسجّله موظف مخوّل في النظام.',ae:'Pay in cash at the visit; an authorised staff member records it.'},
  {id:'f3',qa:'هل أستطيع إلغاء أو تغيير الموعد؟',qe:'Can I cancel or reschedule?',aa:'يمكنك ذلك من حسابك حتى قبل الموعد بعدد ساعات تحدده سياسة المركز.',ae:'Yes, from your account up to the number of hours set by center policy.'},
  {id:'f4',qa:'هل يمكن لأحد أفراد العائلة متابعة موعدي؟',qe:'Can a family member follow my appointment?',aa:'نعم عبر التفويض المحدود من حسابك، ويمكنك إلغاؤه في أي وقت.',ae:'Yes, via limited delegation from your account, revocable anytime.'},
  {id:'f5',qa:'ماذا لو لم يتوفر موعد مناسب؟',qe:'What if no suitable slot is available?',aa:'انضم لقائمة الانتظار وسنتواصل معك فور توفر وقت.',ae:'Join the waitlist and we will contact you when a slot opens.'}],
 inventory:[{id:'i1',ar:'جل علاجي',en:'Therapy gel',qty:24,min:10},{id:'i2',ar:'أشرطة مطاطية',en:'Resistance bands',qty:6,min:8},{id:'i3',ar:'شريط لاصق رياضي',en:'Kinesio tape',qty:15,min:6}],
 custody:[{id:'c1',item:'جهاز TENS محمول',who:'t1',out:addDays(-4)},{id:'c2',item:'جهاز موجات فوق صوتية',who:'t2',out:addDays(-1)}],
 insurance:[{id:'n1',pid:'p1',co:'بحرين للتأمين',no:'INS-4421',st:'قيد المراجعة'}],
 orgs:[{id:'o1',ar:'شركة بتلكو',en:'Corporate client',items:[{pid:'p3',desc:'٣ جلسات منزلية',amt:45,st:'مفوتر'}]}],
 audit:[],reviews:[],requests:[],seq:1040};
function mkAppt(o){DB.appts.push(Object.assign({id:uid('A'),ref:'DAR-'+(++DB.seq),status:'confirmed',pay:'cash',paid:0,src:'web',type:'home',note:''},o))}
mkAppt({pid:'p1',name:'أحمد الكوهجي',phone:'39000001',svc:'s2',t:'t1',date:TODAY,time:'10:00',area:'a1',addr:'مبنى ١٢، طريق ٣٣٠٠، المنامة',status:'enroute',price:18});
mkAppt({pid:'p2',name:'فاطمة العبدالله',phone:'39000002',svc:'s3',t:'t1',date:TODAY,time:'12:00',area:'a3',addr:'منزل ٤٥، الرفاع',status:'confirmed',price:20});
mkAppt({pid:'p3',name:'جاسم الخياط',phone:'39000003',svc:'s1',t:'t2',date:TODAY,time:'11:00',area:'a2',addr:'مبنى ٨، المحرق',status:'pending',price:16,src:'web'});
mkAppt({pid:'p1',name:'أحمد الكوهجي',phone:'39000001',svc:'s2',t:'t1',date:addDays(2),time:'10:00',area:'a1',addr:'مبنى ١٢، المنامة',price:18});
mkAppt({pid:'p1',name:'أحمد الكوهجي',phone:'39000001',svc:'s2',t:'t1',date:addDays(-5),time:'10:00',area:'a1',status:'done',price:18,paid:18});
mkAppt({pid:'p2',name:'فاطمة العبدالله',phone:'39000002',svc:'s6',t:'t3',date:addDays(1),time:'09:00',type:'clinic',area:'',status:'confirmed',price:12});
mkAppt({pid:'p2',name:'فاطمة العبدالله',phone:'39000002',svc:'s3',t:'t1',date:TODAY,time:'12:00',area:'a3',addr:'الرفاع',status:'confirmed',price:20});
DB.appts.pop();
DB.invoices.push({id:'I-2001',pid:'p1',appt:DB.appts[4].id,amt:18,paid:18,method:'cash',date:addDays(-5)},{id:'I-2002',pid:'p1',appt:DB.appts[0].id,amt:18,paid:0,method:'',date:TODAY},{id:'I-2003',pid:'p2',appt:DB.appts[1].id,amt:20,paid:10,method:'cash',date:TODAY});
DB.patients[0].pain=[{d:addDays(-28),v:8},{d:addDays(-21),v:7},{d:addDays(-14),v:6},{d:addDays(-7),v:4},{d:addDays(-1),v:3}];DB.patients[1].pain=[{d:addDays(-20),v:7},{d:addDays(-10),v:5},{d:addDays(-2),v:4}];DB.patients[0].intake={pain:'أسفل الظهر',meds:'لا يوجد',surg:'لا يوجد',allergy:'لا يوجد',goal:'العودة للمشي دون ألم'};

 if(!demo){['patients','delegates','assigned','appts','waitlist','invoices','expenses','transfers','custody','insurance','audit','reviews','requests'].forEach(k=>DB[k]=[]);DB.orgs=[];DB.codes=[];DB.accounts=[];DB.seq=1000}
 return DB}
module.exports={build};
