const GM=(()=>{
const COLS=['lec','cards','qs','tasks','hist','logs','sess','tests','marks','notes','sticky','letters','diary','misc','imgs','kv'];
const stable=o=>o===null||typeof o!=='object'?JSON.stringify(o):Array.isArray(o)?'['+o.map(stable).join(',')+']':'{'+Object.keys(o).filter(k=>o[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(o[k])).join(',')+'}';
const fnv=(s,x)=>{let h=x>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(16).padStart(8,'0')};
const h=s=>fnv(s,2166136261)+fnv(s,0x9e3779b1);
const norm=s=>String(s??'').toLowerCase().replace(/\s+/g,' ').trim();
const uid=()=>globalThis.crypto?.randomUUID?crypto.randomUUID():h(Math.random()+':'+Date.now());
const ids={lec:(s,n)=>'l'+h(s+'|'+norm(n)),card:(s,q)=>'c'+h(s+'|'+norm(q)),q:(s,q)=>'q'+h(s+'|'+norm(q))};
const empty=()=>{let d={v:61};COLS.forEach(c=>d[c]={});return d};
const put=(d,c,r,u)=>{r.id=r.id||uid();r.u=u??Date.now();delete r._d;d[c][r.id]=r;return r};
const rm=(d,c,id)=>{d[c][id]={id,_d:1,u:Date.now()}};
const live=(d,c)=>Object.values(d[c]).filter(x=>!x._d);
const kv=(d,k,def)=>d.kv[k]&&!d.kv[k]._d?d.kv[k].val:def;
const setKv=(d,k,val)=>put(d,'kv',{id:k,val});
const day=(t=Date.now())=>new Date(t).toLocaleDateString('en-CA');
const shift=(s,n)=>{let x=new Date(s+'T12:00:00');x.setDate(x.getDate()+n);return day(x)};

const ex=(o,k)=>{let r={};for(let y of Object.keys(o||{}))if(!k.includes(y))r[y]=o[y];return Object.keys(r).length?r:undefined};
function migrate(o,now=1){
 if(o&&o.v===61)return o;
 let d=empty(),A=x=>Array.isArray(x)?x:[],add=(c,r,k)=>{let id=r.id;while(d[c][id])id+='~';r.id=id;r.u=now;d[c][id]=r};
 let ix=0;
 for(let[s,a]of Object.entries(o.modules||{}))for(let m of A(a)){let id=ids.lec(s,m.n),st=(Array.isArray(m.steps)?m.steps:[m.done,0,0,0,0,0]).slice(0,6).map(Boolean);while(st.length<6)st.push(false);let e=d.lec[id];
  if(e){e.st=e.st.map((v,i)=>v||st[i]);e.min=e.min||m.minutes||0;continue}
  d.lec[id]={id,u:now,s,n:m.n,min:m.minutes||0,cat:m.category||'',st,rev:m.revision||0,ri:m.revIndex||0,pat:m.revPattern||'',res:m.resume||'',rs:0,ix:ix++,x:ex(m,['n','done','steps','minutes','category','revision','revIndex','revPattern','lectureId','resume'])}}
 let qm={};
 for(let q of A(o.questions)){let id=ids.q(q.s,q.q);qm[q.id]=id;if(!d.qs[id])d.qs[id]={id,u:now,s:q.s,t:q.t||'General',q:q.q,o:q.o,a:q.a,e:q.e||'',src:q.src||'',x:ex(q,['id','s','t','q','o','a','e','src'])}}
 for(let b of A(o.bookmarks))if(d.qs[qm[b]])d.qs[qm[b]].bm=1;
 for(let c of A(o.cards)){let id=ids.card(c.s,c.q),n={id,u:now,s:c.s,t:c.t||'General',q:c.q,a:c.a,due:c.due||0,reps:c.reps||c.level||0,iv:c.interval||0,ef:c.ease||2.5,fr:c.firstReviewed||'',x:ex(c,['id','s','t','q','a','due','reps','level','interval','ease','firstReviewed'])},e=d.cards[id];if(!e||n.reps>e.reps)d.cards[id]=n}
 A(o.history).forEach((x,i)=>add('hist',{id:'h'+h(stable(x)+i),q:qm[x.id]||ids.q(x.s,x.q),ok:!!x.ok,s:x.s,t:x.t||'',d:x.d||'',ts:0,why:x.reason&&x.reason!=='Unclassified'?x.reason:''}));
 A(o.tasks).forEach((t,i)=>add('tasks',{id:'t'+h([t.name,t.date,t.lectureSubject,t.lectureTitle].join('|')),name:t.name,date:t.date||'',done:!!t.done,cd:t.completedDate||'',od:t.originalDate||'',ls:t.lectureSubject||'',lid:t.lectureSubject&&t.lectureTitle?ids.lec(t.lectureSubject,t.lectureTitle):''}));
 for(let l of A(o.studyLog)){let id='g'+h(l.date+'|'+l.text),e=d.logs[id];if(e)e.n++;else d.logs[id]={id,u:now,d:l.date,x:l.text,n:1}}
 A(o.sessions).forEach((x,i)=>add('sess',{id:'z'+h(x.d+'|'+x.m+'|'+i),d:x.d,m:x.m,s:''}));
 A(o.marks).forEach(x=>add('marks',{id:'m'+h(stable(x)),...x}));
 A(o.examResults).forEach(x=>add('tests',{id:'x'+h(stable(x)),...x,id2:x.id}));
 A(o.notes).forEach((x,i)=>add('notes',{id:'n'+h((x.text||x)+i),text:x.text??String(x),x:ex(typeof x==='object'?x:{},['text','id'])}));
 A(o.sticky).forEach((x,i)=>add('sticky',{id:'s'+h((x.text||x)+i),text:x.text??String(x),col:i%5,x:ex(typeof x==='object'?x:{},['text','id'])}));
 A(o.letters).forEach(x=>add('letters',{id:'p'+h(stable(x)),...x}));
 A(o.clinical).forEach(x=>add('diary',{id:'k'+h(stable(x)),...x}));
 for(let k of['events','milestones','dumps','doubts','resources','resume','vault','annotations','importRejected'])A(o[k]).forEach(x=>add('misc',{id:'o'+h(k+stable(x)),kind:k,...(typeof x==='object'?x:{text:String(x)})}));
 A(o.energy).forEach(x=>add('misc',{id:'oe'+x.date,kind:'energy',...x}));
 put(d,'kv',{id:'profile',val:{name:'',exam:'',hours:4,newCards:20,theme:'auto',tulips:true,...(o.profile||{})}},now);
 return d}

function seed(d,inv){let n=0;for(let[s,a]of Object.entries(inv))a.forEach((l,i)=>{let id=ids.lec(s,l.title),e=d.lec[id];if(e){if(!e._d&&!e.min){e.min=l.minutes;e.cat=e.cat||l.category;e.u=Date.now();n++}return}d.lec[id]={id,u:1,s,n:l.title,min:l.minutes,cat:l.category,st:[0,0,0,0,0,0].map(Boolean),rev:0,ri:0,pat:'',res:'',ix:1000+i};n++});return n}

const sm2=(c,i,now=Date.now())=>{let q=[1,3,4,5][i],ef=c.ef||2.5,n=c.reps||0,iv=c.iv||0,p=c.iv||1;
 if(q<3){n=0;iv=0}else{n++;iv=n===1?1:n===2?6:Math.max(1,Math.round(iv*ef));if(i===1)iv=Math.max(1,Math.min(iv,Math.round(p*1.2)))}
 ef=Math.max(1.3,ef+.1-(5-q)*(.08+(5-q)*.02));
 return{...c,ef,reps:n,iv,due:now+(q<3?600000:iv*86400000),fr:c.fr||day(now)}};
const dueCards=(d,now,today,f=()=>true)=>{let cs=live(d,'cards'),cap=Math.max(0,Number(kv(d,'profile',{}).newCards??20)),left=Math.max(0,cap-cs.filter(c=>c.fr===today).length);
 return[...cs.filter(c=>f(c)&&c.due<=now&&(c.fr||c.reps)).sort((a,b)=>a.due-b.due),...cs.filter(c=>f(c)&&c.due<=now&&!c.fr&&!c.reps).slice(0,left)]};
const REV=[1,3,7,14,30,60,90,180];
const reviewed=(l,now=Date.now())=>{let ri=(l.ri||0)+1,st=l.st.slice();if(ri>=1)st[3]=true;if(ri>=3)st[4]=true;if(ri>=5)st[5]=true;return{...l,ri,st,rev:l.pat==='Once'?0:now+(l.pat==='Weekly'?7:REV[Math.min(ri,REV.length-1)])*864e5}};

const K=(c,i)=>c+'\u0001'+i;
const flat=d=>{let m=new Map();for(let c of COLS)for(let r of Object.values(d[c]||{}))m.set(K(c,r.id),[c,r]);return m};
const hr=r=>h(stable(r));
function reconcile(d,base,rows,skip=new Set()){let L=flat(d),apply=[],conf=[],push=[],seen=new Set();
 for(let r of rows){if(!COLS.includes(r.c))continue;let k=K(r.c,r.i),b=base[k],l=L.get(k)?.[1],lh=l?hr(l):null,lc=b?lh!==b.h:!!l;if(b&&r.v===b.v)continue;seen.add(k);let rh=hr(r.p);
  if(!lc){apply.push(r);base[k]={v:r.v,h:rh}}else if(lh===rh)base[k]={v:r.v,h:rh};else conf.push({k,c:r.c,i:r.i,remote:r.p,v:r.v})}
 let cs=new Set(conf.map(x=>x.k));
 for(let[k,[c,l]]of L){if(seen.has(k)||cs.has(k)||skip.has(k))continue;let b=base[k];if(!b||hr(l)!==b.h)push.push({c,i:l.id,p:l,bv:b?b.v:0})}
 return{apply,conf,push}}
const applyRow=(d,r)=>{if(COLS.includes(r.c))d[r.c][r.i]=r.p};

const RULES={lec:r=>typeof r.s==='string'&&typeof r.n==='string'&&Array.isArray(r.st)&&r.st.length===6,cards:r=>typeof r.q==='string'&&typeof r.a==='string'&&typeof r.s==='string',qs:r=>typeof r.q==='string'&&Array.isArray(r.o)&&r.o.length===4&&Number.isInteger(r.a)&&r.a>=0&&r.a<4,tasks:r=>typeof r.name==='string',hist:r=>typeof r.q==='string'&&typeof r.ok==='boolean',imgs:r=>typeof r.id==='string'};
const badRec=(c,r)=>!r||typeof r!=='object'||Array.isArray(r)||typeof r.id!=='string'||r.id.length>200||(r.u!==undefined&&typeof r.u!=='number')||(!r._d&&RULES[c]&&!RULES[c](r));
const validBackup=o=>{if(!o||typeof o!=='object'||Array.isArray(o))return false;if(o.v===61)return COLS.every(c=>o[c]===undefined||(typeof o[c]==='object'&&o[c]!==null&&!Array.isArray(o[c])))&&COLS.reduce((n,c)=>n+Object.keys(o[c]||{}).length,0)<500000;return['cards','questions','tasks'].every(k=>Array.isArray(o[k]))&&(o.modules===undefined||typeof o.modules==='object')};
function mergeBackup(d,bk){let n=0,bad=[];if(bk.v!==61)bk=migrate(bk,1);for(let c of COLS)for(let[k,r]of Object.entries(bk[c]||{})){if(badRec(c,r)){bad.push(c+':'+String(k).slice(0,24)+' invalid');continue}let e=d[c][r.id];
 if(c==='lec'&&e&&!e._d&&!r._d){e.st=e.st.map((v,i)=>v||r.st[i]);e.ri=Math.max(e.ri||0,r.ri||0);e.rev=Math.max(e.rev||0,r.rev||0);e.rs=Math.max(e.rs||0,r.rs||0);e.min=e.min||r.min||0;if((r.u||0)>(e.u||0)){e.res=r.res||e.res;e.img=r.img||e.img;e.u=r.u}n++;continue}
 if(!e||(r.u||0)>(e.u||0)){d[c][r.id]=r;n++}}return{n,bad}}
function progress(d){let ls=live(d,'lec'),by={},T={min:0,done:0,n:0,w:0},ch={done:0,n:0};
 for(let l of ls){let b=by[l.s]||=(by[l.s]={min:0,done:0,n:0,dn:0,cn:0,cd:0,w:0});if(l.min>0){b.min+=l.min;b.n++;{b.done+=l.st[0]?l.min:Math.min(l.rs||0,l.min);if(l.st[0])b.dn++}b.w+=l.st.filter(Boolean).length;T.min+=l.min;T.n++;T.done+=l.st[0]?l.min:Math.min(l.rs||0,l.min);if(l.st[3])T.rv=(T.rv||0)+1;T.w+=l.st.filter(Boolean).length}else{b.cn++;if(l.st[0])b.cd++;ch.n++;if(l.st[0])ch.done++}}
 return{by,min:T.min,done:T.done,pct:T.min?Math.round(100*T.done/T.min):0,mastery:T.n?Math.round(100*T.w/(6*T.n)):0,chapters:ch,lectures:T.n,rev:T.rv||0,revPct:T.n?Math.round(100*(T.rv||0)/T.n):0}}

function planner(d,o){let q=o.subjects.map(s=>live(d,'lec').filter(l=>l.s===s&&l.min>0&&!l.st[0]&&!live(d,'tasks').some(t=>!t.done&&t.lid===l.id)).sort((a,b)=>a.ix-b.ix)),B=o.blocks||[],tasks=[],missed=[],date=o.start,n=0;
 while(q.some(x=>x.length)&&date<=o.end&&n++<900){let wd=new Date(date+'T12:00:00').getDay(),bl=B.filter(b=>b.t!=='phase'&&b.from<=date&&date<=b.to),cap=o.cap-bl.filter(b=>b.t==='posting').reduce((s,b)=>s+(+b.h||0)*60,0);
  if(!o.rest.includes(wd)&&!(o.catchup||[]).includes(wd)&&!bl.some(b=>b.t==='leave')&&cap>=30){let used=0,full=q.map(()=>false);
   for(let p=0;full.some(f=>!f)&&q.some(x=>x.length);p=(p+1)%q.length){if(full[p]||!q[p].length){full[p]=true;continue}let l=q[p][0],c=Math.ceil(l.min/o.speed+o.extra);if(c>cap&&used===0){missed.push(l.n);q[p].shift();continue}if(used+c>cap){full[p]=true;continue}used+=c;q[p].shift();tasks.push({name:l.s+' · '+l.n,date,done:false,lid:l.id,ls:l.s,pm:c})}}
  date=shift(date,1)}
 q.forEach(x=>x.forEach(l=>missed.push(l.n)));return{tasks,missed}}

function audit(d,today){let a=shift(today,-6),T=live(d,'tasks').filter(t=>(t.od||t.date)>=a&&(t.od||t.date)<=today),min={},acc={};
 live(d,'sess').filter(x=>x.d>=a).forEach(x=>min[x.s||'Untagged']=(min[x.s||'Untagged']||0)+x.m);
 live(d,'hist').filter(x=>x.d>=a).forEach(x=>{let b=acc[x.s]||={r:0,n:0};b.n++;if(x.ok)b.r++});
 let en=live(d,'misc').filter(x=>x.kind==='energy'&&x.date>=a);
 return{planned:T.length,done:T.filter(t=>t.done).length,late:T.filter(t=>t.done&&t.cd>(t.od||t.date)).length,moved:T.filter(t=>t.od&&t.od!==t.date).length,min,acc,sleep:en.length?en.reduce((n,x)=>n+x.sleep,0)/en.length:null,energy:en.length?en.reduce((n,x)=>n+x.energy,0)/en.length:null}}

const journal=d=>[...live(d,'tests').map(t=>({date:t.date,name:'In-app grand test',pct:Math.round(100*t.score/t.max),ext:0})),...live(d,'marks').map(m=>({date:m.date,name:m.name,pct:Math.round(100*m.score/m.max),ext:1}))].sort((a,b)=>a.date.localeCompare(b.date));
const daily5=(d,td)=>{let last=new Map();live(d,'hist').sort((a,b)=>(a.d+String(a.ts).padStart(14,'0')).localeCompare(b.d+String(b.ts).padStart(14,'0'))).forEach(x=>last.set(x.q,x.ok));return live(d,'qs').sort((a,b)=>(last.get(a.id)===false?0:1)-(last.get(b.id)===false?0:1)||(h(td+a.id)<h(td+b.id)?-1:1)).slice(0,5).map(q=>q.id)};
const heat=(d,n=84)=>{let c={};live(d,'hist').forEach(x=>c[x.d]=(c[x.d]||0)+1);live(d,'logs').forEach(x=>c[x.d]=(c[x.d]||0)+Math.min(x.n,50));live(d,'sess').forEach(x=>c[x.d]=(c[x.d]||0)+Math.ceil(x.m/5));return c};
const level=n=>n<1?0:n<6?1:n<20?2:n<50?3:4;
return{COLS,stable,h,norm,uid,ids,empty,put,rm,live,kv,setKv,day,shift,migrate,seed,sm2,dueCards,reviewed,reconcile,applyRow,hr,K,validBackup,mergeBackup,progress,planner,audit,heat,level,journal,daily5,badRec}})();
if(typeof module!=='undefined')module.exports=GM;
