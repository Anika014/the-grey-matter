(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Actions: navigation, study flow, lectures, revision, tasks, flashcards, personal features. */
const logAct=(s,suffix)=>{const id='g'+GM.h(day()+'|'+s+' · '+suffix);put(db,'logs',{id,d:day(),x:s+' · '+suffix,n:(db.logs[id]?.n||0)+1})};
const lecF=l=>[F('n','Title',l.n),F('min','Minutes',l.min,'number'),F('cat','Module',l.cat),F('res','Resume at (platform / timestamp)',l.res),F('lk','Link',l.lk),F('rs','Minutes watched so far (resume point)',l.rs||0,'number'),F('img','Images / diagrams',l.img,'img'),F('rev','Next revision',l.rev?day(l.rev):'','date'),...['Lecture watched','Notes completed','MCQs attempted','First revision','Second revision','Final revision'].map((t,i)=>F('s'+i,t,l.st[i],'chk'))];
const cardF=c=>[F('s','Subject',c.s,'sel',SUBJ),F('t','Chapter',c.t),F('q','Question',c.q,'area'),F('a','Answer',c.a,'area'),F('ref','Source reference (book, page, URL)',c.ref||''),F('ver','Verified against a reliable source',GM.isVer(c),'chk'),F('img','Images',c.img,'img')];
const qF=q=>[F('s','Subject',q.s,'sel',SUBJ),F('t','Chapter',q.t),F('q','Question',q.q,'area'),...[0,1,2,3].map(i=>F('o'+i,'Option '+'ABCD'[i],q.o[i])),F('a','Correct (A–D)','ABCD'[q.a],'sel',['A','B','C','D']),F('e','Explanation',q.e,'area'),F('src','Source type',q.src||SRC[0],'sel',SRC),F('ref','Source reference (book, page, URL)',q.ref||''),F('ver','Verified against a reliable source',GM.isVer(q),'chk'),F('img','Images',q.img||[],'img')];
const saveQ=(o,id)=>{const op=[o.o0,o.o1,o.o2,o.o3];if(!o.q.trim()||op.some(x=>!x.trim()))return false;const nid=id||ids.q(o.s,o.q);
 if(!id&&db.qs[nid]&&!db.qs[nid]._d){toast('Question already exists');return false}
 put(db,'qs',{...(db.qs[id]||{}),id:nid,s:o.s,t:o.t||'General',q:o.q,o:op,a:'ABCD'.indexOf(o.a),e:o.e,src:o.src,ref:o.ref.trim(),ver:o.ver?1:0,img:o.img,bm:db.qs[id]?.bm||0})};
function mistake(q){const id=ids.card(q.s,q.q);if(!db.cards[id]||db.cards[id]._d)put(db,'cards',{id,s:q.s,t:q.t,q:q.q,a:q.o[q.a]+' — '+(q.e||''),img:q.img||[],due:Date.now(),reps:0,iv:0,ef:2.5,fr:'',src:q.id,ref:q.ref||'',ver:GM.isVer(q)?1:0})}

Object.assign(A,{
 go(x){if(x==='lib')S.lib=null;const changed=S.page!==x||(x==='lib'&&S.lib);S.page=x;S.flip=0;S.plan=null;if(changed)Nav.push();render();scrollTo(0,0)},
 open(x){S.lib=x||null;Nav.push();render()},
 /* Start Studying: do the first step that has work left; after each step "Continue studying" calls flowNext */
 start(){const s=nextStep();if(!s){A.go('practice');return}A.stepGo(s)},
 flowNext(){const s=nextStep();if(!s){toast('All caught up 🎉');A.go('today');return}A.stepGo(s)},
 stepGo(s){if(s.a==='go')A.go(s.x);else if(s.a==='daily5')A.daily5();else{A.go('today');setTimeout(()=>$('tasks')?.scrollIntoView({behavior:'smooth'}),50)}},
 toTasks(){$('tasks')?.scrollIntoView({behavior:'smooth'})},
 tall(){S.tall=1;render()},
 heatday(d){const rows=[...live(db,"tasks").filter(t=>t.done&&t.cd===d).map(t=>t.name),...live(db,"logs").filter(t=>t.d===d).map(t=>t.x),...live(db,"sess").filter(t=>t.d===d).map(t=>`${t.s||"Focus"}: ${t.m} min`)];const A_=GM.aggregate(db).day[d]||{n:0};form(d,[F("details","Study activity",[...new Set(rows),`${A_.n} MCQs attempted`].join("\n"),"area")],()=>{});$("f_details").readOnly=true},
 /* lectures & revision */
 watch(id){touch('lec',id,l=>{l.st[0]=!l.st[0];if(l.st[0]){GM.onWatched(l);logAct(l.s+' · '+l.n,'lecture')}});for(const t of live(db,'tasks').filter(t=>t.lid===id))touch('tasks',t.id,r=>{r.done=db.lec[id].st[0];r.cd=r.done?day():''});save();render()},
 editLec(id){const l=db.lec[id];form('Lecture',lecF(l),o=>{touch('lec',id,r=>{Object.assign(r,{n:o.n,min:o.min,cat:o.cat,res:o.res,lk:o.lk,rs:o.rs,img:o.img});r.st=[0,1,2,3,4,5].map(i=>o['s'+i]);r.rev=o.rev?new Date(o.rev+'T06:00').getTime():0})},()=>rm(db,'lec',id))},
 addLec(){form('Add lecture / chapter',[F('n','Title'),F('min','Minutes (0 for checklist-only)',0,'number'),F('cat','Module')],o=>{if(!o.n.trim())return false;const id=ids.lec(S.lib,o.n);if(db.lec[id]&&!db.lec[id]._d){toast('Lecture already exists');return false}put(db,'lec',{id,s:S.lib,n:o.n.trim(),min:o.min||0,cat:o.cat,st:[0,0,0,0,0,0].map(Boolean),rev:0,ri:0,pat:'',res:'',ix:5000+Object.keys(db.lec).length})})},
 bulk(){form('Paste lectures (Title | minutes | module, one per line)',[F('t','Lines','','area')],o=>{let n=0;o.t.split('\n').forEach(line=>{const[p,m,c]=line.split('|').map(x=>x.trim());if(!p)return;const id=ids.lec(S.lib,p);if(db.lec[id]&&!db.lec[id]._d)return;put(db,'lec',{id,s:S.lib,n:p,min:+m||0,cat:c||'',st:[0,0,0,0,0,0].map(Boolean),rev:0,ri:0,pat:'',res:'',rs:0,ix:5000+Object.keys(db.lec).length});n++});toast(n+' added')})},
 revDone(x){const[id,how]=x.split('|'),l=db.lec[id];if(!l||l._d)return;const n=GM.completeRevision(l,Date.now(),how);put(db,'lec',n);
  if(how==='ok')logAct(l.s+' · '+l.n,'revision');
  toast(how==='ok'?(n.rev?`Done. Next revision in ${Math.round((n.rev-GM.sod(Date.now()))/864e5)} days (${lecDue(n)})`:'Done. No further revisions scheduled'):how==='weak'?'Back tomorrow for another pass':'Moved to tomorrow');save();render()},
 rvall(){S.rvall=1;render()},
 /* tasks */
 tick(id){touch('tasks',id,t=>{t.done=!t.done;t.cd=t.done?day():''});const t=db.tasks[id];if(t.lid)touch('lec',t.lid,l=>{l.st[0]=t.done;if(t.done)GM.onWatched(l)});save();render()},
 doTask(id){const t=db.tasks[id];if(!t)return;if(t.k==='rev'||t.k==='rvs')A.go('revise');else if(t.k==='mock'){S.mkn=Math.min(200,+(t.name.match(/(\d+) questions/)||[])[1]||200);A.go('practice')}else{if(t.ls)S.sub=t.ls;A.go('practice')}},
 addTask(){form('Study target',[F('name','Target'),F('date','Date',day(),'date')],o=>{if(!o.name.trim())return false;put(db,'tasks',{name:o.name,date:o.date,done:false,cd:'',od:'',ls:'',lid:''})})},
 editTask(id){const t=db.tasks[id];form('Edit target',[F('name','Target',t.name),F('date','Date',t.date,'date')],o=>touch('tasks',id,r=>Object.assign(r,o)),()=>rm(db,'tasks',id))},
 energy(){put(db,'misc',{id:'oe'+day(),kind:'energy',date:day(),sleep:+$('sl').value,energy:+$('en').value});save();toast('Logged')},
 focus(){const fo=kv(db,'focus',null);if(fo&&fo.end){const m=Math.max(1,Math.round((Math.min(Date.now(),fo.end)-fo.start)/6e4));put(db,'sess',{d:day(),m,s:fo.s==='Untagged'?'':fo.s});GM.setKv(db,'focus',null)}else GM.setKv(db,'focus',{start:Date.now(),end:Date.now()+(+$('fm').value)*6e4,s:$('fs').value});save();render()},
 /* flashcards */
 flip(){S.flip=!S.flip;render()},
 rate(i){const c=db.cards[S.card];if(S.viva){S.card=null;S.flip=0;return render()}
  const n=GM.rate(c,+i,Date.now(),GM.cfgOf(db));put(db,'cards',n);logAct(c.s,'flashcard');if(n.leech&&!c.leech)toast('🩸 Leech: this card was suspended after repeated lapses. Rewrite it in Manage cards, then unsuspend.');S.card=null;S.flip=0;save();render()},
 suspend(id){const c=db.cards[id];if(!c)return;put(db,'cards',{...c,susp:c.susp?0:1});S.card=null;save();render()},
 cverify(id){const c=db.cards[id];if(!c)return;put(db,'cards',{...c,ver:GM.isVer(c)?0:1});save();$('mgl')?($('mgl').innerHTML=mgList()):render()},
 addCard(){form('New card',cardF({s:S.sub==='All'?SUBJ[0]:S.sub,t:'',q:'',a:'',img:[]}),o=>{if(!o.q.trim()||!o.a.trim())return false;const id=ids.card(o.s,o.q);if(db.cards[id]&&!db.cards[id]._d){toast('Card already exists');return false}put(db,'cards',{id,s:o.s,t:o.t||'General',q:o.q,a:o.a,ref:o.ref.trim(),ver:o.ver?1:0,src:'Own notes',img:o.img,due:0,reps:0,iv:0,ef:2.5,fr:''})})},
 editCard(id){const c=db.cards[id];form('Edit card',cardF(c),o=>touch('cards',id,r=>Object.assign(r,{s:o.s,t:o.t,q:o.q,a:o.a,ref:o.ref.trim(),ver:o.ver?1:0,img:o.img})),()=>rm(db,'cards',id))},
 mgpage(x){S.mg.page=Math.max(0,S.mg.page+ +x);$('mgl').innerHTML=mgList()},
 /* misc records */
 addMisc(k){form('Add '+k,[F('title','Title'),F('text','Link / notes','','area')],o=>{put(db,'misc',{kind:k,subject:S.lib,title:o.title,text:o.text})})},
 editMisc(id){const x=db.misc[id];form('Edit',[F('title','Title',x.title),F('text','Notes',x.text,'area')],o=>touch('misc',id,r=>Object.assign(r,o)),()=>rm(db,'misc',id))},
 qc(){form('Quick capture',[F('k','Type','Doubt','sel',['Doubt','Note','Task','Sticky']),F('text','What?','','area')],o=>{if(!o.text.trim())return false;const t=o.text.trim();if(o.k==='Doubt')put(db,'misc',{kind:'doubts',subject:S.lib||'',title:t.slice(0,60),text:t});else if(o.k==='Note')put(db,'notes',{text:t});else if(o.k==='Sticky')put(db,'sticky',{text:t,col:Math.floor(Math.random()*5)});else put(db,'tasks',{name:t,date:day(),done:false,cd:'',od:'',ls:'',lid:''})})},
 zoom(id){const d=document.createElement('div');d.id='dlg';d.innerHTML=`<form><div style="overflow:auto;max-height:60vh;touch-action:pan-x pan-y pinch-zoom"><img data-img="${id}" id="zi" style="width:100%" alt=""></div><label>Caption<input id="zc" value="${esc(db.imgs[id]?.cap||'')}"></label><div class="r"><button type="button" id="zz">Zoom ×2</button><button class="p" type="submit">Save caption</button><button type="button" id="x">Close</button></div></form>`;document.body.append(d);Nav.dlgOpen();fabState();hydrate();let z=0;$('zz').onclick=()=>{z=!z;$('zi').style.width=z?'200%':'100%'};$('x').onclick=closeDlg;d.querySelector('form').onsubmit=e=>{e.preventDefault();touch('imgs',id,r=>r.cap=$('zc').value);closeDlg();save();render()}},
 async gcImg(){const used=new Set();for(const c of['cards','qs','notes','diary','lec'])live(db,c).forEach(r=>(r.img||[]).forEach(i=>used.add(i)));let n=0;for(const i of live(db,'imgs')){if(used.has(i.id))continue;rm(db,'imgs',i.id);idb.transaction('blobs','readwrite').objectStore('blobs').delete(i.id);meta.upq=meta.upq.filter(x=>x!==i.id);delete urls[i.id];if(user)client.storage.from('grey-matter-images').remove([user.id+'/'+i.id+'.jpg']).catch(()=>{});n++}save();toast(n+' unused images removed');render()},
 /* search */
 sres(x){const[k,id]=x.split('|'),a=SEARCH_ACT[k];if(a)A[a](id);else if(db.misc[id]){const m=db.misc[id];m.kind==='block'?A.editBlock(id):A.editMisc(id)}},
 openLec(id){const l=db.lec[id];if(!l)return;S.lib=l.s;S.hl=id;A.go('lib');setTimeout(()=>{$('l_'+id)?.scrollIntoView({block:'center'});S.hl=''},80)},
 srmore(){S.srn+=50;$('sr').innerHTML=search(S.q)},
 /* personal corner */
 addSt(){form('Sticky note',[F('text','Note','','area'),F('col','Colour 1–5',1,'number'),F('pin','Pin to top',false,'chk')],o=>{put(db,'sticky',{text:o.text,pin:o.pin,col:((o.col||1)-1+5)%5})})},
 editSt(id){const s=db.sticky[id];form('Sticky note',[F('text','Note',s.text,'area'),F('col','Colour 1–5',s.col+1,'number'),F('pin','Pin to top',s.pin,'chk')],o=>touch('sticky',id,r=>{r.pin=o.pin;r.text=o.text;r.col=((o.col||1)-1+5)%5}),()=>rm(db,'sticky',id))},
 addLetter(){form('Letter to future me',[F('title','Title'),F('date','Opens on',day(),'date'),F('text','Letter','','area')],o=>{put(db,'letters',o)})},
 editLetter(id){const l=db.letters[id];form('Letter',[F('title','Title',l.title),F('date','Opens on',l.date,'date'),F('text','Letter',l.text,'area')],o=>touch('letters',id,r=>Object.assign(r,o)),()=>rm(db,'letters',id))},
 addNote(){form('Note',[F('text','Note','','area'),F('img','Images',[],'img')],o=>{put(db,'notes',o)})},
 editNote(id){const n=db.notes[id];form('Note',[F('text','Note',n.text,'area'),F('img','Images',n.img,'img')],o=>touch('notes',id,r=>Object.assign(r,o)),()=>rm(db,'notes',id))},
 addDiary(){form('Diary entry',[F('title','Title'),F('date','Date',day(),'date'),F('text','Anonymised case, findings, viva points','','area'),F('img','Images',[],'img')],o=>{put(db,'diary',o)})},
 editDiary(id){const x=db.diary[id];form('Diary entry',[F('title','Title',x.title),F('date','Date',x.date,'date'),F('text','Text',x.text,'area'),F('img','Images',x.img,'img')],o=>touch('diary',id,r=>Object.assign(r,o)),()=>rm(db,'diary',id))},
 addMark(){form('Score',[F('name','Test name'),F('date','Date',day(),'date'),F('score','Marks',0,'number'),F('max','Maximum',800,'number')],o=>{if(!o.name||!(o.max>0))return false;put(db,'marks',o)})},
 editMark(id){const m=db.marks[id];form('Score',[F('name','Test name',m.name),F('date','Date',m.date,'date'),F('score','Marks',m.score,'number'),F('max','Maximum',m.max,'number')],o=>touch('marks',id,r=>Object.assign(r,o)),()=>rm(db,'marks',id))},
 prio(){const p=kv(db,'prio',{});form('Subject priorities',SUBJ.map(x=>F(x,x,p[x]||0,'number')),o=>{GM.setKv(db,'prio',o)})},
 profile(){const p=P();form('Profile',[F('name','Name',p.name),F('plate','Nameplate (e.g. Dr. A · future MS)',p.plate),F('exam','Exam date',p.exam,'date'),F('hours','Daily study hours',p.hours,'number'),F('newCards','New cards per day',p.newCards,'number'),F('steps','Learning steps in minutes (new cards)',p.steps??'1 10'),F('relearn','Relearning steps in minutes (after a lapse)',p.relearn??'10'),F('leech','Leech threshold (lapses before suspending)',p.leech||8,'number'),F('theme','Theme',p.theme||'auto','sel',THEMES),F('tulips','Show tulip garden',p.tulips,'chk'),F('fab','Show floating quick-add button',p.fab!==false,'chk')],o=>{GM.setKv(db,'profile',{...p,...o});theme()})},
 wp(id){wp.selected=id;Pt('state','wallpapers',wp);wall();render()},wpdel(){wp.items=wp.items.filter(x=>x.id!==wp.selected);wp.selected='default';Pt('state','wallpapers',wp);wall();render()}
});
