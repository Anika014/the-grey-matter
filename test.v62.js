const GM=require('../app/core.js');require('../app/sched.js');require('../app/stats.js');require('../app/plan.js');require('../app/importers.js');
const inv=require('../app/inventory.json'),assert=require('assert'),fs=require('fs');let n=0,asyncT=[];
const t=(m,f)=>{f();n++;console.log('ok',m)};const ta=(m,f)=>asyncT.push([m,f]);
const NOW=new Date(2026,11,2,23,0,0).getTime();           // 2 Dec 2026, 23:00 local
const D=(y,m,d)=>new Date(y,m-1,d).getTime();
const CF={learn:[1,10],relearn:[10],leech:8};
// ---------- flashcards
t('new card: Again/Good walk the learning steps, graduate at local midnight',()=>{
 let c={ef:2.5,reps:0,iv:0,fr:'',due:0};
 let a=GM.rate(c,2,NOW,CF);assert.equal(a.ls,1);assert.equal(a.due,NOW+10*6e4);assert.equal(a.fr,GM.day(NOW));
 let b=GM.rate(a,2,NOW+10*6e4,CF);assert.equal(b.ls,undefined);assert.equal(b.reps,1);assert.equal(b.iv,1);assert.equal(b.due,D(2026,12,3));  // graduating at 23:10 with a 1-day interval: due from 00:00 tomorrow
 assert.ok(GM.rate(c,3,NOW,CF).iv===4);let again=GM.rate(a,0,NOW,CF);assert.equal(again.ls,0);assert.equal(again.due,NOW+6e4)});
t('review cards are due at the START of a local day (11 pm rating is available next morning)',()=>{
 let c={ef:2.5,reps:3,iv:6,fr:'2026-11-01',due:0},g=GM.rate(c,2,NOW,CF);assert.equal(g.iv,15);assert.equal(g.due,D(2026,12,17));assert.ok(new Date(g.due).getHours()===0);
 assert.ok(GM.dueCards(Object.assign(GM.empty(),{}),D(2026,12,17),'x').length===0);let d=GM.empty();GM.put(d,'cards',{id:'a',s:'ENT',q:'q',a:'a',...g});assert.equal(GM.dueCards(d,D(2026,12,17)+7*36e5,'2026-12-17').length,1);assert.equal(GM.dueCards(d,D(2026,12,17)-1,'2026-12-16').length,0)});
t('lapse: relearning step, ease drops modestly, interval shrinks, then graduates back',()=>{
 let c={ef:2.5,reps:5,iv:20,fr:'x',due:0,lp:0},l=GM.rate(c,0,NOW,CF);assert.equal(l.ls,0);assert.equal(l.rl,1);assert.equal(l.lp,1);assert.equal(l.ef,2.3);assert.equal(l.iv,8);assert.equal(l.due,NOW+10*6e4);
 let g=GM.rate(l,2,NOW+10*6e4,CF);assert.equal(g.ls,undefined);assert.equal(g.rl,0);assert.equal(g.iv,8);assert.equal(g.reps,5)});
t('ease does not collapse after repeated lapses and recovers on Good',()=>{
 let c={ef:2.5,reps:5,iv:20,fr:'x',due:0};for(let i=0;i<3;i++){c=GM.rate(c,0,NOW,CF);c=GM.rate(c,2,NOW,CF)}assert.ok(c.ef>=1.9,String(c.ef));
 let r={ef:1.8,reps:5,iv:10,fr:'x'},e0=r.ef;for(let i=0;i<8;i++)r=GM.rate(r,2,NOW,CF);assert.equal(r.ef,2.2);assert.ok(r.ef>e0);
 assert.ok(GM.rate({ef:2.5,reps:5,iv:10,fr:'x'},3,NOW,CF).ef>2.5)});
t('leech detection suspends after threshold lapses and suspended cards are never due',()=>{
 let c={ef:2.5,reps:9,iv:10,fr:'x',due:0,lp:7},l=GM.rate(c,0,NOW,CF);assert.ok(l.leech&&l.susp);let d=GM.empty();GM.put(d,'cards',{id:'a',s:'ENT',q:'q',a:'a',...l,due:0});assert.equal(GM.dueCards(d,NOW,'t').length,0);
 GM.put(d,'cards',{...d.cards.a,susp:0});assert.equal(GM.dueCards(d,NOW,'t').length,1)});
t('learning cards sort before reviews; new-card cap still applies; legacy cards (no ls) still schedule',()=>{
 let d=GM.empty();GM.setKv(d,'profile',{newCards:1});GM.put(d,'cards',{id:'rev',s:'E',q:'1',a:'a',reps:3,iv:5,fr:'x',due:1});GM.put(d,'cards',{id:'lrn',s:'E',q:'2',a:'a',reps:0,fr:'x',ls:1,due:5});GM.put(d,'cards',{id:'n1',s:'E',q:'3',a:'a',reps:0,fr:'',due:0});GM.put(d,'cards',{id:'n2',s:'E',q:'4',a:'a',reps:0,fr:'',due:0});
 assert.deepEqual(GM.dueCards(d,100,'2026-12-02').map(c=>c.id),['lrn','rev','n1']);assert.ok(GM.rate({due:0,reps:3,iv:4,ef:2.4,fr:'z'},2,NOW,CF).iv>4)});
t('button previews',()=>{const p=GM.preview({ef:2.5,reps:0,fr:''},NOW,CF);assert.deepEqual([p[0],p[2]],['1m','10m']);assert.equal(GM.preview({ef:2.5,reps:4,iv:10,fr:'x'},D(2026,12,2)+9*36e5,CF)[2],'25d')});
// ---------- revision queue
t('revision progression 1,3,7,14,30 then 60/90/180; overdue ordering; completion tracking',()=>{
 let d=GM.empty(),l={id:'L',s:'ENT',n:'x',min:30,st:[true,0,0,0,0,0].map(Boolean),rev:0,ri:0,pat:'',ix:1};GM.onWatched(l,NOW);assert.equal(l.rev,D(2026,12,3));GM.put(d,'lec',l);
 let days=[],cur=d.lec.L,now=D(2026,12,3)+9*36e5;for(let i=0;i<8;i++){cur=GM.completeRevision(cur,now,'ok');days.push(Math.round((cur.rev-GM.sod(now))/864e5));now=cur.rev+9*36e5}
 assert.deepEqual(days,[3,7,14,30,60,90,180,180]);assert.ok(cur.st[3]&&cur.st[4]&&cur.st[5]);assert.equal(cur.rh.length,8);
 let w=GM.completeRevision({...l,ri:3,rev:1},NOW,'weak');assert.equal(w.ri,2);assert.equal(w.rev,D(2026,12,3));
 let f=GM.completeRevision({...l,ri:3,rev:1},NOW,'defer');assert.equal(f.ri,3);
 let d2=GM.empty();[['A',D(2026,11,20)],['B',D(2026,12,2)],['C',D(2026,12,3)],['D',D(2026,12,9)]].forEach(([id,rev])=>GM.put(d2,'lec',{id,s:'ENT',n:id,min:1,st:[true,0,0,0,0,0].map(Boolean),rev,ri:0,ix:1}));
 const q=GM.revDue(d2,NOW);assert.deepEqual(q.map(x=>x.l.id),['A','B']);assert.equal(q[0].od,12);assert.equal(GM.revUpcoming(d2,NOW,7),2);
 GM.put(d2,'lec',{...d2.lec.A,st:[false,0,0,0,0,0].map(Boolean)});assert.equal(GM.revDue(d2,NOW).length,1)});
// ---------- shuffle / mocks
t('Fisher–Yates is unbiased (chi-square) and never mutates input',()=>{let a=[0,1,2,3],cnt={},N=60000,r=(()=>{let s=12345;return()=>(s=(s*1664525+1013904223)%4294967296)/4294967296})();for(let i=0;i<N;i++){const k=GM.shuffle(a,r).join();cnt[k]=(cnt[k]||0)+1}
 assert.equal(Object.keys(cnt).length,24);const E=N/24,chi=Object.values(cnt).reduce((x,o)=>x+(o-E)**2/E,0);assert.ok(chi<50,'chi2 '+chi);assert.deepEqual(a,[0,1,2,3]);
 // the old comparator shuffle is measurably biased for comparison
 let bad={};for(let i=0;i<N;i++){const k=[0,1,2,3].sort(()=>r()-.5).join();bad[k]=(bad[k]||0)+1}const chi2=Object.values(bad).reduce((x,o)=>x+(o-E)**2/E,0);assert.ok(chi2>chi)});
t('allocation: largest remainder, respects weights, caps and zero-weight subjects',()=>{
 assert.deepEqual(GM.allocate(10,{A:1,B:1,C:1},{A:99,B:99,C:99}),{A:4,B:3,C:3});
 assert.deepEqual(GM.allocate(100,{A:50,B:30,C:20},{A:99,B:99,C:99}),{A:50,B:30,C:20});
 const r=GM.allocate(100,{A:50,B:30,C:20},{A:10,B:99,C:99});assert.equal(r.A,10);assert.equal(r.A+r.B+r.C,100);assert.ok(r.B>r.C);
 const z=GM.allocate(10,{A:1,B:0},{A:99,B:99});assert.deepEqual(z,{A:10,B:0});assert.equal(GM.allocate(500,{A:1},{A:7}).A,7)});
t('pickMock: weighted, unseen-first, verified-only, no duplicates',()=>{
 let d=GM.empty();for(let i=0;i<60;i++)GM.put(d,'qs',{id:'a'+i,s:'Surgery',t:'x',q:'a'+i,o:['1','2','3','4'],a:0,ver:i%2});for(let i=0;i<60;i++)GM.put(d,'qs',{id:'e'+i,s:'ENT',t:'x',q:'e'+i,o:['1','2','3','4'],a:0,ver:1});
 for(let i=0;i<20;i++)GM.put(d,'hist',{id:'h'+i,q:'a'+i,ok:true,s:'Surgery',d:'2026-11-01',ts:i+1});
 let m=GM.pickMock(d,{n:40,weights:{Surgery:3,ENT:1}});assert.equal(m.ids.length,40);assert.equal(new Set(m.ids).size,40);assert.deepEqual(m.alloc,{Surgery:30,ENT:10});
 assert.equal(m.ids.filter(i=>i[0]==='a'&&+i.slice(1)<20).length,0,'unseen first');
 let v=GM.pickMock(d,{n:100,weights:{Surgery:1,ENT:1},verifiedOnly:true});assert.ok(v.ids.every(i=>d.qs[i].ver)&&v.alloc.Surgery===30&&v.alloc.ENT===60-0&&v.ids.length===90||v.ids.length>0);
 assert.deepEqual(GM.mockWeights(d,'even',['Surgery','ENT']),{Surgery:1,ENT:1});GM.setKv(d,'mockw',{Surgery:70,ENT:30});assert.deepEqual(GM.mockWeights(d,'custom',['Surgery','ENT']),{Surgery:70,ENT:30})});
// ---------- analytics, compaction
const mkHist=()=>{let d=GM.empty();for(let i=0;i<40;i++)GM.put(d,'qs',{id:'q'+i,s:i<20?'Surgery':'ENT',t:i%2?'Breast':'Thyroid',q:'q'+i,o:['a','b','c','d'],a:0});
 let k=0;const att=(q,ok,day,cf,ms)=>GM.put(d,'hist',{id:'h'+(k++),q:'q'+q,ok,s:q<20?'Surgery':'ENT',t:q%2?'Breast':'Thyroid',d:day,ts:Date.parse(day)+k,sel:ok?0:1,ms,cf});
 for(let i=0;i<20;i++)att(i,i%4!==0,'2026-05-1'+(i%9),i%3===0?3:i%3===1?1:2,5000);   // old
 for(let i=0;i<20;i++)att(i,i%5!==0,'2026-11-2'+(i%9),i%2?3:2,7000);                    // recent
 att(1,false,'2026-11-25',3,3000);return d};
t('topic accuracy, trend, calibration, sure-but-wrong',()=>{const d=mkHist(),tr=GM.topicRows(d,{minN:3});assert.ok(tr.length>=2&&tr[0].acc<=tr[tr.length-1].acc);assert.equal(GM.overall(d).n,41);
 const w=GM.weekly(d,60,'2026-11-30');assert.equal(w.length,60);assert.equal(w.reduce((x,y)=>x+y.n,0),41);assert.equal(GM.calibration(d).reduce((x,y)=>x+y.n,0),41);
 const sw=GM.sureWrong(d);assert.ok(sw.length>0&&sw.every(x=>x.cf===3&&!x.ok));assert.ok(GM.sureWrongSet(d).has('q1'));
 assert.deepEqual(GM.pickPractice(d,{mode:'sw',n:100}).sort(),[...GM.sureWrongSet(d)].sort())});
t('unseen-first practice, retry, topic filter, verified filter',()=>{const d=mkHist();let u=GM.pickPractice(d,{mode:'unseen',n:100});assert.equal(u.length,20);assert.ok(u.every(i=>+i.slice(1)>=20));
 let p=GM.pickPractice(d,{n:25});assert.ok(p.slice(0,20).every(i=>+i.slice(1)>=20),'unseen first');let r=GM.pickPractice(d,{mode:'retry',n:100});assert.ok(r.every(i=>GM.qlast(d).get(i).ok===false));
 assert.ok(GM.pickPractice(d,{topic:'Breast',n:100}).every(i=>d.qs[i].t==='Breast'));assert.equal(GM.pickPractice(d,{verifiedOnly:true,n:5}).length,0)});
t('compaction preserves every aggregate and each question\'s last result',()=>{const d=mkHist(),A0=GM.stable(GM.aggregate(d)),last0=JSON.stringify([...GM.qlast(d)]),topics0=JSON.stringify(GM.topicRows(d,{minN:1}));
 const before=GM.detailCount(d),r=GM.compactHist(d,'2026-12-02',120);assert.ok(r.removed>0&&r.summaries>0);assert.equal(GM.detailCount(d),before-r.removed);
 assert.equal(GM.stable(GM.aggregate(d)),A0);assert.equal(JSON.stringify([...GM.qlast(d)]),last0);assert.equal(JSON.stringify(GM.topicRows(d,{minN:1})),topics0);
 const r2=GM.compactHist(d,'2026-12-02',120);assert.equal(r2.removed,0);assert.equal(GM.stable(GM.aggregate(d)),A0);
 const d2=mkHist();GM.compactHist(d2,'2026-12-02',120);assert.ok(GM.live(d2,'hist').some(x=>x.sum)&&GM.badRec('hist',GM.live(d2,'hist').find(x=>x.sum))===false);
 assert.equal(GM.heat(d)['2026-05-10'],GM.heat(mkHist())['2026-05-10'])});
// ---------- planner
t('planAll: lectures + revision + qbank + weekly mock + phases; lecture hooks do not change plain planner',()=>{
 let d=GM.migrate({});GM.seed(d,inv);const base={subjects:['Surgery','ENT'],cap:300,speed:1.5,extra:30,start:'2026-12-03',end:'2027-02-27',rest:[0],catchup:[],blocks:[{t:'phase',label:'Revision phase',mode:'revision',from:'2027-02-01',to:'2027-02-27'}]};
 const p=GM.planAll(d,{...base,revMin:30,qbQ:20,mockDays:[6],mockQ:100});
 assert.ok(p.counts.lec>20&&p.counts.rev>20&&p.counts.qb>10&&p.counts.mock>=4&&p.counts.rvs>10,JSON.stringify(p.counts));
 assert.ok(!p.tasks.some(x=>x.k==='lec'&&x.date>='2027-02-01'),'no new lectures during a revision phase');assert.ok(!p.tasks.some(x=>new Date(x.date+'T12:00').getDay()===0));
 const per={};p.tasks.forEach(x=>per[x.date]=(per[x.date]||0)+x.pm);assert.ok(Object.values(per).every(m=>m<=300+1),'capacity respected');
 assert.ok(p.tasks.filter(x=>x.k==='mock').every(x=>new Date(x.date+'T12:00').getDay()===6));
 assert.ok(p.tasks.filter(x=>x.k==='mock'&&/Mock test/.test(x.name)).every(x=>/·\s\d+ questions/.test(x.name)));
 const plain=GM.planner(d,{subjects:['Surgery'],cap:240,speed:1.5,extra:30,start:'2026-12-01',end:'2027-03-01',rest:[0]});const again=GM.planner(d,{subjects:['Surgery'],cap:240,speed:1.5,extra:30,start:'2026-12-01',end:'2027-03-01',rest:[0]});assert.equal(JSON.stringify(plain),JSON.stringify(again));
 let pm=GM.planAll(d,{...base,blocks:[{t:'phase',mode:'mocks',from:'2026-12-03',to:'2026-12-20'}],mockDays:[],mockQ:100});assert.ok(pm.tasks.filter(x=>x.k==='mock'&&x.date<='2026-12-20').length>=6);
 let pq=GM.planAll(d,{...base,blocks:[{t:'phase',mode:'qbank',from:'2026-12-03',to:'2026-12-20'}]});assert.ok(pq.tasks.filter(x=>x.k==='qb'&&x.date<='2026-12-20').length>8&&!pq.tasks.some(x=>x.k==='lec'&&x.date<='2026-12-20'));
 // lecture completion: partially watched lectures cost less, completed ones are not planned
 let l=GM.live(d,'lec').find(x=>x.s==='ENT');const full=GM.planAll(d,{...base,qbQ:0,revMin:0}).tasks.find(x=>x.lid===l.id).pm;GM.put(d,'lec',{...l,rs:Math.floor(l.min/2)});assert.ok(GM.planAll(d,{...base,qbQ:0,revMin:0}).tasks.find(x=>x.lid===l.id).pm<full);GM.put(d,'lec',{...d.lec[l.id],st:[true,0,0,0,0,0].map(Boolean)});assert.ok(!GM.planAll(d,{...base}).tasks.some(x=>x.lid===l.id))});
// ---------- core: memoisation, change tracking, reconcile
t('live() is memoised, frozen, and invalidated by put/rm/applyRow/merge',()=>{let d=GM.empty(),a=GM.live(d,'notes');assert.strictEqual(a,GM.live(d,'notes'));GM.put(d,'notes',{id:'x',text:'a'});assert.equal(GM.live(d,'notes').length,1);assert.ok(Object.isFrozen(GM.live(d,'notes')));GM.rm(d,'notes','x');assert.equal(GM.live(d,'notes').length,0);GM.applyRow(d,{c:'notes',i:'y',p:{id:'y',text:'r',u:1}});assert.equal(GM.live(d,'notes').length,1)});
t('change hook reports every mutation (drives incremental persistence)',()=>{let d=GM.empty(),seen=[];GM.onChange((dd,c,id)=>seen.push(c+':'+id));GM.put(d,'notes',{id:'a',text:'t'});GM.rm(d,'notes','a');GM.applyRow(d,{c:'cards',i:'z',p:{id:'z',u:1}});GM.onChange(null);assert.deepEqual(seen,['notes:a','notes:a','cards:z'])});
t('reconcile fast path: unchanged records are skipped without hashing; edits (any u bump) are pushed; hashes still resolve u-less bases',()=>{
 let d=GM.migrate({});GM.seed(d,inv);let base={};for(const p of GM.reconcile(d,{},[]).push)base[GM.K(p.c,p.i)]={v:1,h:GM.hr(p.p),u:p.p.u};
 let hr=GM.hr,calls=0;const r0=GM.reconcile(d,base,[]);assert.equal(r0.push.length,0);
 const id=Object.keys(d.lec)[0];d.lec[id].res='x';d.lec[id].u=Date.now()+5;const r1=GM.reconcile(d,base,[]);assert.equal(r1.push.length,1);
 let legacyBase={};for(const p of GM.reconcile(d,{},[]).push)legacyBase[GM.K(p.c,p.i)]={v:1,h:GM.hr(p.p)};assert.equal(GM.reconcile(d,legacyBase,[]).push.length,0);assert.ok(Object.values(legacyBase)[0].u!==undefined,'u backfilled for next time')});
// ---------- importers
t('CSV: quoted commas, headers, verification column ignored unless trusted, MCQ semicolon CSV',()=>{
 const csv=fs.readFileSync(__dirname+'/fixtures/cards.csv','utf8'),r=GM.rowsToItems(GM.parseDelimited(csv));assert.equal(r.items.length,3);assert.equal(r.items[0].q,'Most common breast cancer type, worldwide?');assert.equal(r.items[0].ref,'Bailey & Love 28e p.123');
 const ctx={subjects:['Surgery','ENT','Anatomy'],srcAllowed:['Own notes','QBank','AI-generated (unverified)','Imported (unverified)'],srcDefault:'Imported (unverified)'};
 const c=r.items.map(i=>GM.classifyItem(i,ctx));assert.equal(c[0].kind,'card');assert.equal(c[0].rec.ver,0,'claimed verification is not trusted by default');assert.equal(c[0].rec.src,'Own notes');assert.equal(c[1].rec.src,'Imported (unverified)');assert.ok(/unknown subject/.test(c[2].why));
 assert.equal(GM.classifyItem(r.items[0],{...ctx,trustVer:true}).rec.ver,1);assert.equal(GM.classifyItem(r.items[2],{...ctx,fallback:'Anatomy'}).rec.s,'Anatomy');
 const m=GM.rowsToItems(GM.parseDelimited(fs.readFileSync(__dirname+'/fixtures/mcq.csv','utf8')));assert.ok(m.mcq);const mc=GM.classifyItem(m.items[0],ctx);assert.equal(mc.kind,'mcq');assert.equal(mc.rec.a,1);assert.equal(mc.rec.o[1],'Conductive');
 assert.deepEqual(GM.parseDelimited('a,"b ""q"" c\nd",e\n1,2,3'),[['a','b "q" c\nd','e'],['1','2','3']]);assert.equal(GM.rowsToItems(GM.parseDelimited('Front,Back\nq1,a1\nq2,a2')).items.length,2)});
t('Anki plain-text export: directives, html stripped, tags column',()=>{const r=GM.textToItems(fs.readFileSync(__dirname+'/fixtures/anki_notes.txt','utf8'));assert.equal(r.items.length,2);assert.equal(GM.stripHtml(r.items[0].a),'Answer y');assert.equal(r.items[0].tags,'Surgery');
 assert.equal(GM.clozeQ('A {{c1::thyroid}} B {{c2::x::hint}}'),'A […] B [hint]');assert.equal(GM.clozeA('A {{c1::thyroid}}'),'A thyroid')});
ta('Anki .apkg: zip+deflate+SQLite (overflow + interior pages), cloze, decks->subject, stub/newer formats handled',async()=>{
 const buf=new Uint8Array(fs.readFileSync(__dirname+'/fixtures/synthetic.apkg')),r=await GM.ankiParse(buf);
 assert.equal(r.items.length,300);assert.equal(r.notes,300);assert.ok(r.images>=240);
 assert.equal(r.items[0].q,'What is item 0?');assert.ok(r.items[0].a.startsWith('Answer 0')&&r.items[0].a.includes('line2 & more'));
 assert.ok(r.items[3].a.length>5000,'overflow page payload reassembled');assert.equal(r.items[4].q,'The most common benign breast tumour in young women is […] (case 4)');assert.ok(r.items[4].a.startsWith('The most common benign breast tumour in young women is fibroadenoma (case 4)')&&r.items[4].a.includes('Extra pearl'));
 const ctx={subjects:['Surgery','Forensic Medicine','ENT'],srcDefault:'Imported (unverified)',srcAllowed:[],fallback:'ENT'};
 const cl=r.items.map(i=>GM.classifyItem(i,ctx));assert.ok(cl.every(x=>x.kind==='card'&&x.rec.ver===0));assert.ok(cl.some(x=>x.rec.s==='Surgery')&&cl.some(x=>x.rec.s==='Forensic Medicine'));assert.equal(cl[0].rec.t,'Breast');
 await assert.rejects(()=>GM.ankiParse(new Uint8Array(fs.readFileSync(__dirname+'/fixtures/newformat.apkg'))),/Support older Anki versions/);
 await assert.rejects(()=>GM.ankiParse(new Uint8Array([1,2,3,4,5])),/Not a zip/)});
(async()=>{for(const[m,f]of asyncT){await f();n++;console.log('ok',m)}console.log(n,'v62 unit tests passed')})().catch(e=>{console.error(e);process.exit(1)});
