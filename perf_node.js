/* Scale test of the logic layer at ~3-year size (Node, desktop CPU; phones are several times slower). */
const GM=require('../app/core.js');require('../app/sched.js');require('../app/stats.js');
const S=['Anatomy','Surgery','Medicine','ENT'];let d=GM.empty();const T=(l,f)=>{const t=process.hrtime.bigint();const r=f();console.log(l.padEnd(52),(Number(process.hrtime.bigint()-t)/1e6).toFixed(1).padStart(8),'ms');return r};
T('build 112k records',()=>{for(let i=0;i<100000;i++)GM.put(d,'hist',{id:'h'+i,q:'q'+(i%6000),ok:i%3>0,s:S[i%4],t:'t'+(i%40),d:GM.shift('2026-12-01',-(i%1000)),ts:i,why:'',sel:1,ms:5000,cf:1+(i%3)});
 for(let i=0;i<6000;i++)GM.put(d,'cards',{id:'c'+i,s:S[i%4],t:'x',q:'question '+i+' lorem ipsum dolor sit amet',a:'answer '+i,due:0,reps:2,iv:6,ef:2.5,fr:'2027-01-01'});
 for(let i=0;i<6000;i++)GM.put(d,'qs',{id:'q'+i,s:S[i%4],t:'t'+(i%40),q:'stem '+i+' lorem ipsum',o:['a','b','c','d'],a:1,e:'expl '.repeat(30),src:''})});
const base={};T('initial sync base (all records)',()=>{for(const p of GM.reconcile(d,{},[]).push)base[GM.K(p.c,p.i)]={v:1,h:GM.hr(p.p),u:p.p.u}});
T('sync check, nothing changed (was 476 ms in V61)',()=>GM.reconcile(d,base,[]));
T('sync check after editing one card',()=>{d.cards.c5.q='edited';d.cards.c5.u=Date.now();const r=GM.reconcile(d,base,[]);if(r.push.length!==1)throw Error('push '+r.push.length)});
T('live(hist) first call',()=>GM.live(d,'hist'));T('live(hist) memoised call',()=>{for(let i=0;i<1000;i++)GM.live(d,'hist')});
T('qlast (last attempt per question)',()=>GM.qlast(d));T('aggregate (all-time accuracy, topics, days, confidence)',()=>GM.aggregate(d));
T('Today compute: heat+progress+dueCards+overall',()=>{GM.heat(d);GM.progress(d);GM.dueCards(d,Date.now(),'2027-01-01');GM.overall(d)});
T('record one new attempt then recompute qlast+aggregate',()=>{GM.put(d,'hist',{id:'new',q:'q1',ok:true,s:'ENT',t:'t1',d:'2026-12-02',ts:9e9});GM.qlast(d);GM.aggregate(d)});
const before=GM.live(d,'hist').length,agg=GM.stable(GM.aggregate(d));
const r=T('compaction of 100k attempts (120-day cutoff)',()=>GM.compactHist(d,'2026-12-02',120));
console.log('  detail rows',before,'->',GM.live(d,'hist').length,'| removed',r.removed,'summaries',r.summaries,'| totals identical:',GM.stable(GM.aggregate(d))===agg);
