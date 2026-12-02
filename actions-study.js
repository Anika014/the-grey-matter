(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Actions: quizzes, grand tests, import, planner, backup/restore, compaction, sync conflicts. */
const saveQuiz=()=>Pt('state','quiz',Q);
const saveE=()=>Pt('state','exam',E);
const startQuiz=(list,mode)=>{if(!list.length){toast('No matching questions');return false}Q={list,i:0,ans:null,right:0,hid:null,cf:0,mode,t0:Date.now()};saveQuiz();S.page='practice';Nav.push();render();return true};
const dl=(t,n,m)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:m}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};

Object.assign(A,{
 /* ---- practice ---- */
 startQ(){startQuiz(GM.pickPractice(db,{mode:S.mode,sub:S.sub,topic:S.topic,n:+$('qn').value||10,verifiedOnly:!!S.vo}),S.mode)},
 daily5(){const l=GM.daily5(db,day());if(!l.length)return toast('Import questions first');startQuiz(l,'daily5')},
 drill(x){if(x==='sw'){S.mode='sw';S.sub='All';S.topic='';startQuiz(GM.pickPractice(db,{mode:'sw',n:20}),'sw');return}const[s,t]=x.split('|');S.sub=s;S.topic=t;startQuiz(GM.pickPractice(db,{sub:s,topic:t,n:15}),'topic')},
 conf(k){if(Q.ans!=null)return;Q.cf=Q.cf==k?0:+k;saveQuiz();render()},
 pick(i){if(Q.ans!=null)return;const q=db.qs[Q.list[Q.i]],ok=+i===q.a;Q.ans=+i;Q.ms=Math.min(6e5,Date.now()-(Q.t0||Date.now()));if(ok)Q.right++;else mistake(q);
  const rec={q:q.id,ok,s:q.s,t:q.t,d:day(),ts:Date.now(),why:'',sel:+i,ms:Q.ms};if(Q.cf)rec.cf=Q.cf;Q.hid=put(db,'hist',rec).id;saveQuiz();save();render()},
 why(w){Q.why=w;touch('hist',Q.hid,h=>h.why=w);saveQuiz();save();render()},
 bm(){const q=db.qs[Q.list[Q.i]];touch('qs',q.id,r=>r.bm=r.bm?0:1);save();render()},
 next(){Q.i++;Q.ans=null;Q.why=null;Q.cf=0;Q.ms=0;Q.t0=Date.now();saveQuiz();render()},
 endQ(){Q=null;Pt('state','quiz',null);render()},
 editQ(id){form('Edit MCQ',qF(db.qs[id]),o=>saveQ(o,id),()=>rm(db,'qs',id))},
 addQ(){form('New MCQ',qF({s:'Anatomy',t:'',q:'',o:['','','',''],a:0,e:'',src:SRC[0],img:[]}),o=>saveQ(o))},
 /* ---- grand test ---- */
 mockw(){const w=kv(db,'mockw',{});form('Mock subject weights (relative; 0 = skip)',SUBJ.map(s=>F(s,s,w[s]||0,'number')),o=>{GM.setKv(db,'mockw',o)})},
 startExam(){
  const n=Math.max(5,Math.min(200,+($('mn')?.value||S.mkn||200))),vo=!!$('mvo')?.checked,uf=$('muf')?!!$('muf').checked:true;S.mkvo=vo;S.mkuf=uf;S.mkn=n;
  const pm=GM.pickMock(db,{n,weights:GM.mockWeights(db,S.mkw,SUBJ),verifiedOnly:vo,unseenFirst:uf}),m=pm.ids.length;
  if(m<5)return toast('Import more questions first');
  if(m<n&&!confirm(`Only ${m} questions available with these settings. Run a ${m}-question test?`))return;
  E={q:pm.ids,snap:Object.fromEntries(pm.ids.map(id=>[id,structuredClone(db.qs[id])])),alloc:pm.alloc,a:{},f:{},t:{},i:0,ent:Date.now(),end:Date.now()+Math.round(m*1.05)*6e4,done:0};saveE();fabState();render()},
 epick(i){E.a[E.i]=+i;saveE();render()},eclear(){delete E.a[E.i];saveE();render()},eflag(){E.f[E.i]=!E.f[E.i];saveE();render()},
 emove(i){i=+i;if(i<0||i>=E.q.length)return;E.t[E.i]=(E.t[E.i]||0)+Date.now()-E.ent;E.ent=Date.now();E.i=i;saveE();render()},
 esubmit(auto){if(!auto&&!confirm('Submit test?'))return;E.t[E.i]=(E.t[E.i]||0)+Math.max(0,Math.min(Date.now(),E.end)-E.ent);
  const r={date:day(),right:0,wrong:0,skip:0,subs:{}};
  E.q.forEach((id,i)=>{const q=E.snap?.[id]||db.qs[id],v=r.subs[q.s]||={r:0,w:0,k:0,ms:0},k=E.a[i]==null?'k':E.a[i]===q.a?'r':'w';v[k]++;v.ms+=E.t[i]||0;r[k==='k'?'skip':k==='r'?'right':'wrong']++;
   if(k!=='k'){put(db,'hist',{q:id,ok:k==='r',s:q.s,t:q.t,d:day(),ts:Date.now()+i,why:'',sel:E.a[i],ms:Math.min(6e5,E.t[i]||0),ex:1});if(k==='w')mistake(q)}});
  r.score=4*r.right-r.wrong;r.max=4*E.q.length;put(db,'tests',r);E.done=1;E.res=r;saveE();save();fabState();render()},
 erev(){E.rv=!E.rv;saveE();render()},
 closeExam(){E=null;Pt('state','exam',null);fabState();render()},
 /* ---- import: JSON, CSV/TSV, Anki plain text, Anki .apkg ---- */
 copyPrompt(){const p='From my notes create N MCQs/flashcards. Return only a JSON array. Flashcard {"s":"<exact subject>","t":"chapter","q":"question","a":"answer","ref":"book + page"}; MCQ {"s":"<exact subject>","t":"chapter","q":"question","o":["A","B","C","D"],"a":0,"e":"explanation","ref":"book + page"} where a is the 0-based correct option. Subjects: '+SUBJ.join(', ')+'. Source-grounded, no invented PYQs.';navigator.clipboard?.writeText(p).then(()=>toast('Prompt copied'),()=>prompt('Copy',p))},
 async import(){
  const f=$('impf').files[0],fb=$('isub').value||'',trust=$('itv').checked;let raw=$('imp').value,items,kind='json',note='';
  try{
   if(f&&/\.(apkg|zip)$/i.test(f.name)){kind='anki';const r=await GM.ankiParse(new Uint8Array(await f.arrayBuffer()));items=r.items;note=`${r.notes} Anki notes read`+(r.images?`; ${r.images} image reference${r.images>1?'s':''} not imported (add pictures from the card editor)`:'')+(r.skipped?`; ${r.skipped} empty/stub notes skipped`:'')+'. Scheduling history is not imported.'}
   else{if(f)raw=await f.text();const t=raw.trim();
    if(/^[\[{]/.test(t)){let a=JSON.parse(t);if(!Array.isArray(a))a=[...(a.cards||[]),...(a.questions||[])];items=a}
    else{kind='csv';const r=GM.textToItems(raw);items=r.items;note=r.header?'':'No header row found: used first two columns as question and answer.'}}
  }catch(e){return toast(kind==='json'?'Invalid JSON — nothing imported':'Could not read file: '+(e.message||e))}
  const ctx={subjects:SUBJ,fallback:fb||(kind==='anki'||kind==='csv'?'':''),srcAllowed:kind==='json'?SRC_IMPORT:[...SRC_IMPORT,'Imported (unverified)'],srcDefault:kind==='json'?SRC[2]:SRC[4],trustVer:trust};
  let n=0,d=0,bad=0,errs=[];
  for(const[i,x]of items.entries()){
   const r=GM.classifyItem(x,ctx);
   if(r.why){bad++;if(errs.length<5)errs.push('#'+(i+1)+': '+r.why);if(bad<=50)put(db,'misc',{kind:'importRejected',raw:x,why:r.why});continue}
   const c=r.kind==='mcq'?'qs':'cards',id=r.kind==='mcq'?ids.q(r.rec.s,r.rec.q):ids.card(r.rec.s,r.rec.q);
   if(db[c][id]&&!db[c][id]._d){d++;continue}
   put(db,c,r.kind==='mcq'?{id,...r.rec}:{id,...r.rec,due:0,reps:0,iv:0,ef:2.5,fr:''});n++}
  S.imp={n,d,bad,errs,note};save();render();toast(`${n} imported · ${d} duplicates · ${bad} rejected`+(errs.length?' — '+errs.slice(0,3).join('; '):''))},
 /* ---- planner ---- */
 preview(){
  const sj=[...document.querySelectorAll('.ps:checked')].map(e=>e.value),p=P(),list=s=>s.split(',').map(x=>x.trim()).filter(Boolean).map(Number);
  if(!sj.length||!$('en').value)return toast('Pick subjects and a last study day');
  S.plan=GM.planAll(db,{subjects:sj,cap:Math.max(30,(p.hours-+$('po').value)*60),speed:+$('sp').value||1,extra:+$('ex').value||0,start:day(),end:$('en').value,rest:list($('rs').value),catchup:list($('cu').value),blocks:live(db,'misc').filter(x=>x.kind==='block'),
   revMin:Math.max(0,+$('rvm').value||0),qbQ:Math.max(0,+$('qbq').value||0),mockDays:list($('mkd').value),mockQ:Math.max(20,+$('mkq').value||200)});render()},
 commit(){S.plan.tasks.forEach(t=>put(db,'tasks',{...t,cd:'',od:''}));S.plan=null;save();A.go('today')},
 rescue(){const cap=Math.max(1,+$('rc').value||3),per={},td=day();live(db,'tasks').filter(t=>!t.done&&t.date>=td).forEach(t=>per[t.date]=(per[t.date]||0)+1);let d=td;
  live(db,'tasks').filter(t=>!t.done&&t.date<td).slice().sort((a,b)=>a.date.localeCompare(b.date)).forEach(t=>{while((per[d]||0)>=cap)d=GM.shift(d,1);per[d]=(per[d]||0)+1;touch('tasks',t.id,r=>{r.od=r.od||r.date;r.date=d})});save();toast('Redistributed');render()},
 ics(){const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//The Grey Matter//EN'],e=s=>String(s).replace(/[\;,]/g,m=>'\\'+m).replace(/\n/g,' ');live(db,'tasks').filter(t=>!t.done&&t.date).forEach(t=>L.push('BEGIN:VEVENT','UID:'+t.id+'@greymatter','DTSTAMP:20260101T000000Z','DTSTART;VALUE=DATE:'+t.date.replace(/-/g,''),'SUMMARY:'+e(t.name),'END:VEVENT'));L.push('END:VCALENDAR');dl(L.join('\r\n'),'grey-matter-plan.ics','text/calendar')},
 addBlock(){form('Posting / leave / phase',[F('t','Type','phase','sel',['phase','posting','leave']),F('label','Label (e.g. Surgery posting, Phase 2)'),F('mode','Phase mode (phases only)','lectures','sel',PHASE_MODES),F('from','From',day(),'date'),F('to','To',day(),'date'),F('h','Hours/day lost (postings)',0,'number')],o=>{if(o.to<o.from)return false;put(db,'misc',{kind:'block',...o})})},
 editBlock(id){const b=db.misc[id];form('Block',[F('t','Type',b.t,'sel',['phase','posting','leave']),F('label','Label',b.label),F('mode','Phase mode (phases only)',b.mode||'lectures','sel',PHASE_MODES),F('from','From',b.from,'date'),F('to','To',b.to,'date'),F('h','Hours/day lost',b.h,'number')],o=>touch('misc',id,r=>Object.assign(r,o)),()=>rm(db,'misc',id))},
 /* ---- backup / compaction ---- */
 async backup(){const o={...db,_img:{}};for(const i of live(db,'imgs')){const b=await G('blobs',i.id).catch(()=>null);if(b)o._img[i.id]=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}dl(JSON.stringify(o),'grey-matter-backup-'+day()+'.json','application/json');lastBackup=Date.now();flush();render()},
 async snap(){await snap('Manual');toast('Checkpoint saved')},
 compact(){const r=GM.compactHist(db,day(),120);save();toast(r.removed?`Folded ${r.removed} old attempts into ${r.summaries} daily summaries`:'Nothing older than 120 days to compact');render()},
 /* ---- account & sync conflicts ---- */
 async login(){if(S.busy)return toast('Wait for sync to finish');if(!mkClient())return toast('Cloud library unavailable offline');const r=await client.auth.signInWithPassword({email:$('em').value,password:$('pw').value});if(r.error)return toast(r.error.message);user=r.data.user;
  if(meta.owner&&meta.owner!==user.id){await client.auth.signOut();user=null;return toast('This device holds another account’s data. Export a backup, clear site data, then sign in.')}await snap('Before first cloud sync');render();sync()},
 async logout(){if(S.busy)return toast('Wait for sync to finish before signing out');await flush();await client.auth.signOut();user=null;render()},
 sync(){sync(1)},
 mine(k){const c=meta.conf[k];meta.base[k]={v:c.v,h:GM.hr(c.remote),u:c.remote?.u};delete meta.conf[k];save();render()},
 theirs(k){const c=meta.conf[k];GM.applyRow(db,{c:c.c,i:c.i,p:c.remote});meta.base[k]={v:c.v,h:GM.hr(c.remote),u:c.remote?.u};delete meta.conf[k];save();render()},
 newest(){for(const k of Object.keys(meta.conf)){const c=meta.conf[k],l=db[c.c]?.[c.i];(l&&(l.u||0)>(c.remote.u||0)?A.mine:A.theirs)(k)}}
});
