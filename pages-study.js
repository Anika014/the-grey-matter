(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Library, Recall, card management, Practice and the grand test. */
const lecsOf=s=>GM.idx(db,'lec','s',l=>l.s).get(s)||[];
Pg.lib=()=>{
 const pr=GM.progress(db);
 if(!S.lib)return`<h2>Library</h2><div class="g">${SUBJ.map(s=>{const b=pr.by[s]||{min:0,done:0,cn:0,cd:0};return`<button data-a="open" data-x="${esc(s)}">${esc(s)}<br><small>${b.min?Math.round(b.done/b.min*100)+'% · '+Math.round((b.min-b.done)/60)+'h left':b.cn?b.cd+'/'+b.cn+' chapters':'no lectures yet'}</small>${bar(b.min?b.done:b.cd,b.min||b.cn)}</button>`}).join('')}</div>`;
 const s=S.lib,ls=lecsOf(s).slice().sort((a,b)=>a.ix-b.ix),gr={};ls.forEach(l=>(gr[l.cat||'Chapters']||=[]).push(l));
 const b=pr.by[s]||{min:0,done:0},mi=live(db,'misc').filter(x=>x.subject===s&&['resources','doubts'].includes(x.kind)),now=Date.now();
 const row=l=>`<div class="r ${S.hl===l.id?'hl':''}" id="l_${esc(l.id)}"><label class="f ${l.st[0]?'done':''}"><input type="checkbox" ${l.st[0]?'checked':''} data-a="watch" data-x="${l.id}">${esc(l.n)} <small>${l.min?l.min+'m'+(l.rs&&!l.st[0]?' · '+Math.max(0,l.min-l.rs)+'m left':''):''}${l.res?' · ▶ '+esc(l.res):''}${l.img?.length?' · 🖼'+l.img.length:''}${l.st[0]&&l.rev?` · ↻ R${(l.ri||0)+1} ${l.rev<=now?'due':esc(lecDue(l))}`:''}</small></label><button class="s" data-a="editLec" data-x="${l.id}" aria-label="Edit ${esc(l.n)}">⋯</button></div>`;
 return`<button class="s" data-a="open" data-x="">‹ Subjects</button><h2>${esc(s)}</h2><div class="c">${b.min?Math.round(b.done/60)+'h of '+Math.round(b.min/60)+'h watched':'No lecture durations imported for this subject.'}${bar(b.done,b.min)}<div class="r"><button class="s" data-a="addLec">+ Lecture / chapter</button><button class="s" data-a="bulk">Paste list</button><button class="s" data-a="go" data-x="plan">Plan</button></div></div>`
 +Object.entries(gr).map(([k,v])=>`<details class="c" ${v.some(l=>l.id===S.hl)?'open':''}><summary>${esc(k)} · ${v.filter(l=>l.st[0]).length}/${v.length}</summary>${v.map(row).join('')}</details>`).join('')
 +`<h3>Resources &amp; doubts</h3><div class="r"><button class="s" data-a="addMisc" data-x="resources">+ Resource</button><button class="s" data-a="addMisc" data-x="doubts">+ Doubt</button></div>${mi.map(x=>`<div class="c"><small>${x.kind}</small><br>${esc(x.title)}<p>${esc(x.text)}</p><button class="s" data-a="editMisc" data-x="${x.id}">Edit</button></div>`).join('')}`};

/* ---- cards ---- */
const cardState=c=>c.susp?'suspended':c.ls!=null?'learning':(!c.fr&&!c.reps)?'new':'review';
const cardBadges=c=>`${verBadge(c)}${c.leech?'<span class="badge bad">🩸 leech</span>':''}${c.susp?'<span class="badge">⏸ suspended</span>':''}${c.src&&typeof c.src==='string'&&c.src.length<40&&!c.src.startsWith('q')?`<span class="badge">${esc(c.src)}</span>`:''}`;
const cardBox=(c,rev)=>`<div class="c"><small>${esc(c.s)} · ${esc(c.t)}</small> ${cardBadges(c)}<h3>${esc(c.q)}</h3>${thumbs(c.img)}${rev?`<hr><p>${esc(c.a)}</p>${refLine(c)}`:''}</div>`;
Pg.recall=()=>{
 const f=c=>S.sub==='All'||c.s===S.sub,all=live(db,'cards').filter(f),L=S.viva?all.filter(c=>!c.susp):GM.dueCards(db,Date.now(),day(),f);
 if(!S.card||!L.some(c=>c.id===S.card))S.card=S.viva?L[Math.floor(Math.random()*L.length)]?.id:L[0]?.id;
 const c=db.cards[S.card],pv=c&&!S.viva?GM.preview(c,Date.now(),GM.cfgOf(db)):[],learning=L.filter(x=>x.ls!=null).length;
 return`<h2>Recall room</h2><select data-s="sub">${['All',...SUBJ].map(s=>`<option ${s===S.sub?'selected':''}>${esc(s)}</option>`).join('')}</select><div class="r"><label class="f"><input type="checkbox" data-s="viva" ${S.viva?'checked':''}>Viva mode (random, no scheduling)</label></div><p class="mu">${S.viva?all.length+' cards':L.length+' due today'+(learning?' ('+learning+' learning)':'')+' · new-card limit applied'}</p>`
 +(c&&!c._d?cardBox(c,S.flip)+`<button class="p" data-a="flip">${S.flip?'Hide':'Reveal'}</button>`+(S.flip?`<div class="r">${(S.viva?['Next']:['Again','Hard','Good','Easy']).map((x,i)=>`<button class="f" data-a="rate" data-x="${i}">${x}${pv[i]?`<br><small>${pv[i]}</small>`:''}</button>`).join('')}</div><div class="r"><button class="s" data-a="suspend" data-x="${c.id}">⏸ Suspend</button><button class="s" data-a="editCard" data-x="${c.id}">Edit</button></div>`:''):`<div class="c"><h3>No cards due 🎉</h3><button class="p" data-a="flowNext">Continue studying →</button></div>`)
 +`<div class="r"><button class="s" data-a="addCard">+ Card</button><button class="s" data-a="go" data-x="manage">Manage</button><button class="s" data-a="go" data-x="practice">Import…</button></div>`};

/* searchable, paginated card management */
const MG_STATES=[['all','All'],['new','New'],['learning','Learning'],['review','Review'],['due','Due now'],['susp','Suspended'],['leech','Leeches'],['unver','Unverified'],['ver','Verified']];
function mgFilter(){
 const m=S.mg,q=GM.norm(m.q),now=Date.now();
 return live(db,'cards').filter(c=>(S.sub==='All'||c.s===S.sub)&&(m.state==='all'||(m.state==='due'?(!c.susp&&c.due<=now&&(c.fr||c.reps)):m.state==='leech'?c.leech:m.state==='susp'?c.susp:m.state==='unver'?!GM.isVer(c):m.state==='ver'?GM.isVer(c):cardState(c)===m.state))&&(!q||GM.norm(c.q+' '+c.a+' '+(c.t||'')+' '+(c.ref||'')).includes(q)))}
const MG_SIZE=25;
function mgList(){
 const l=mgFilter(),pages=Math.max(1,Math.ceil(l.length/MG_SIZE));S.mg.page=Math.min(S.mg.page,pages-1);const a=S.mg.page*MG_SIZE;
 return`<p class="mu">${l.length} card${l.length===1?'':'s'}</p>${l.slice(a,a+MG_SIZE).map(c=>`<div class="c"><small>${esc(c.s)} · ${esc(c.t)}</small> ${cardBadges(c)}<br>${esc(c.q.slice(0,200))}<div class="r" style="margin-top:6px"><button class="s" data-a="editCard" data-x="${c.id}">Edit</button><button class="s" data-a="suspend" data-x="${c.id}">${c.susp?'▶ Unsuspend':'⏸ Suspend'}</button><button class="s" data-a="cverify" data-x="${c.id}">${GM.isVer(c)?'Mark unverified':'Mark verified'}</button></div></div>`).join('')}
<div class="pager"><button class="s" data-a="mgpage" data-x="-1" ${S.mg.page<=0?'disabled':''}>‹ Prev</button><span>Page ${S.mg.page+1} / ${pages}</span><button class="s" data-a="mgpage" data-x="1" ${S.mg.page>=pages-1?'disabled':''}>Next ›</button></div>`}
Pg.manage=()=>`<button class="s" data-a="go" data-x="recall">‹ Recall</button><h2>Cards</h2>
<input id="mq" type="search" placeholder="Search question, answer, topic, reference" value="${esc(S.mg.q)}" aria-label="Search cards">
<div class="r"><select class="f" data-s="sub">${['All',...SUBJ].map(s=>`<option ${s===S.sub?'selected':''}>${esc(s)}</option>`).join('')}</select><select class="f" data-s="mgstate">${MG_STATES.map(([k,l])=>`<option value="${k}" ${S.mg.state===k?'selected':''}>${l}</option>`).join('')}</select></div>
<div id="mgl">${mgList()}</div>`;

/* ---- questions & practice ---- */
const MODES=[['practice','Practice · unseen first'],['unseen','Unseen only'],['retry','Retry mistakes'],['sw','Sure but wrong'],['weak','Weakest topics'],['bm','Bookmarked']];
function qBox(q,o={}){
 const{ans=null,act='pick',sel=null}=o;
 return`<div class="c"><small>${esc(q.s)} · ${esc(q.t)}${q.src?' · '+esc(q.src):''}</small> ${verBadge(q)}${q.ref?'<br>'+refLine(q):''}<h3>${esc(q.q)}</h3>${thumbs(q.img)}${q.o.map((x,i)=>`<button class="opt ${ans!=null?(i===q.a?'p':i===ans?'bad':''):''}" ${ans!=null?'disabled':''} ${sel===i?'aria-pressed="true" style="outline:3px solid var(--ac)"':''} data-a="${act}" data-x="${i}">${esc(x)}</button>`).join('')}</div>`}
function quizUI(){
 const q=db.qs[Q.list[Q.i]];
 return`<small>${Q.i+1}/${Q.list.length}</small>`
 +(Q.ans==null?`<div class="c"><small>How sure are you? (optional)</small><div class="chips">${CONF.map(([k,l])=>`<button class="s ${Q.cf==k?'on':''}" data-a="conf" data-x="${k}">${l}</button>`).join('')}</div></div>`:'')
 +qBox(q,{ans:Q.ans})
 +(Q.ans!=null?`<div class="c"><b>${Q.ans===q.a?'Correct':'Incorrect'}</b> <small>· ${Math.round((Q.ms||0)/1000)}s${Q.cf?' · '+CONF[Q.cf-1][1]:''}</small>${Q.cf==3&&Q.ans!==q.a?'<br><span class="badge bad">⚠ sure but wrong — worth a second look</span>':''}<p>${esc(q.e)}</p>${Q.ans!==q.a?'<small>Why wrong?</small><div class="chips">'+WHY.map(w=>`<button class="s ${Q.why===w?'p':''}" data-a="why" data-x="${w}">${w}</button>`).join('')+'</div>':''}<div class="r"><button class="s" data-a="bm">${q.bm?'★ Saved':'☆ Bookmark'}</button><button class="s" data-a="editQ" data-x="${q.id}">Edit</button><button class="p" data-a="next">${Q.i===Q.list.length-1?'Finish':'Next'}</button></div></div>`:'')}
function mockPlan(){
 const subs=SUBJ,w=GM.mockWeights(db,S.mkw,subs),avail={};live(db,'qs').filter(q=>!S.mkvo||GM.isVer(q)).forEach(q=>avail[q.s]=(avail[q.s]||0)+1);
 const n=Math.max(5,+S.mkn||200),al=GM.allocate(n,w,avail);return{al,total:Object.values(al).reduce((a,b)=>a+b,0)}}
Pg.practice=()=>{
 if(E)return examUI();
 const tl=live(db,'tests').slice().sort((a,b)=>b.date.localeCompare(a.date)),last=GM.qlast(db),mk=live(db,'qs').filter(q=>last.get(q.id)?.ok===false),bk=live(db,'qs').filter(q=>q.bm);
 if(Q&&Q.i<Q.list.length)return quizUI();
 if(Q){const pc=Q.list.length?Math.round(100*Q.right/Q.list.length):0;return`<h2>${Q.right}/${Q.list.length}</h2><p class="mu">${pc}% correct</p><div class="r"><button class="p" data-a="endQ">Done</button><button data-a="flowNext">Continue studying →</button></div>`}
 const topics=S.sub==='All'?[]:[...new Set(live(db,'qs').filter(q=>q.s===S.sub).map(q=>q.t))].sort(),mp=mockPlan(),bankN=live(db,'qs').length;
 return`<h2>Practice</h2><select data-s="mode" aria-label="Mode">${MODES.map(([k,l])=>`<option value="${k}" ${S.mode===k?'selected':''}>${l}</option>`).join('')}</select><select data-s="sub" aria-label="Subject">${['All',...SUBJ].map(s=>`<option ${s===S.sub?'selected':''}>${esc(s)}</option>`).join('')}</select>${topics.length?`<select data-s="topic" aria-label="Topic"><option value="">All topics</option>${topics.map(t=>`<option ${t===S.topic?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}
<label><input type="checkbox" data-s="vo" ${S.vo?'checked':''}>Verified questions only</label><label>Questions<input id="qn" type="number" value="10" min="1"></label><p class="mu">${bankN} questions in bank · ${live(db,'qs').filter(q=>!last.has(q.id)).length} unseen · ${live(db,'qs').filter(GM.isVer).length} verified</p><button class="p" data-a="startQ">Start</button>
<div class="c"><h3>Grand test</h3>+4 / −1 · 1.05 min per question · survives app restarts<label>Questions<input id="mn" type="number" value="${S.mkn||200}" min="5" max="200"></label>
<label>Subject weighting<select data-s="mkw"><option value="even" ${S.mkw==='even'?'selected':''}>Even across subjects</option><option value="bank" ${S.mkw==='bank'?'selected':''}>Proportional to my bank</option><option value="custom" ${S.mkw==='custom'?'selected':''}>Custom weights</option></select></label>${S.mkw==='custom'?'<button class="s" data-a="mockw">Edit weights</button>':''}
<label><input type="checkbox" id="mvo" ${S.mkvo?'checked':''}>Verified questions only</label><label><input type="checkbox" id="muf" ${S.mkuf===false?'':'checked'}>Unseen questions first</label>
<small>This test would use ${mp.total} question${mp.total===1?'':'s'}: ${Object.entries(mp.al).filter(([,v])=>v).map(([k,v])=>esc(k)+' '+v).join(' · ')||'none yet'}</small><br><button class="p" data-a="startExam">Start grand test</button></div>
<div class="c"><h3>Add questions &amp; cards</h3><div class="r"><button class="s" data-a="addQ">+ MCQ</button><button class="s" data-a="copyPrompt">Copy ChatGPT prompt</button></div>
<small>Paste JSON, or choose a .json, .csv, .tsv, Anki “Notes in Plain Text” (.txt) or Anki .apkg file. Imported content is always marked <b>unverified</b> until you verify it.</small>
<textarea id="imp" placeholder="Paste JSON array (cards or MCQs)"></textarea><input type="file" id="impf" accept=".json,.csv,.tsv,.txt,.apkg,.zip">
<label>Default subject (for files without one)<select id="isub"><option value="">None — reject unknown subjects</option>${SUBJ.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><label><input type="checkbox" id="itv">Trust a “verified” column in my file</label><button data-a="import">Import</button>${S.imp?`<div class="c"><b>${S.imp.n} imported</b> · ${S.imp.d} duplicates · ${S.imp.bad} rejected${S.imp.note?'<br><small>'+esc(S.imp.note)+'</small>':''}${S.imp.errs.length?'<br><small>'+S.imp.errs.map(esc).join('<br>')+'</small>':''}</div>`:''}</div>
<h3>Mistake notebook (${mk.length}) &amp; bookmarks (${bk.length})</h3>${[...mk,...bk.filter(q=>!mk.includes(q))].slice(0,20).map(q=>`<div class="c"><small>${esc(q.s)}${q.src?' · '+esc(q.src):''}${last.get(q.id)?.why?' · '+esc(last.get(q.id).why):''}${q.bm?' · ★':''}</small><br>${esc(q.q.slice(0,140))} ${thumbs(q.img)}<button class="s" data-a="editQ" data-x="${q.id}">Edit</button></div>`).join('')}
<h3>Grand test results</h3>${tl.map(t=>`<div class="c">${esc(t.date)} · <b>${t.score}/${t.max}</b> · ${t.right}✓ ${t.wrong}✗ ${t.skip}– ${bar(Math.max(0,t.score),t.max)}${Object.entries(t.subs||{}).map(([s,v])=>`<br><small>${esc(s)}: ${v.r}/${v.r+v.w+v.k} · ${Math.round(v.ms/60000)}m</small>`).join('')}</div>`).join('')||'<p class="mu">No tests yet.</p>'}`};

function examUI(){
 const snapQ=i=>E.snap?.[i]||db.qs[i];
 if(E.done){const r=E.res;return`<h2>${r.score}/${r.max}</h2><p>${r.right} correct · ${r.wrong} wrong · ${r.skip} skipped</p>${Object.entries(r.subs).map(([s,v])=>`<div class="c">${esc(s)}: ${v.r} right, ${v.w} wrong, ${v.k} skipped · ${Math.round(v.ms/60000)}m</div>`).join('')}<button data-a="erev">${E.rv?'Hide':'Show'} answer review</button>${E.rv?E.q.map((id,i)=>{const q=snapQ(id);return`<div class="c ${E.a[i]===q.a?'':'bad'}"><small>${i+1}. ${E.a[i]==null?'Skipped':E.a[i]===q.a?'Correct':'Wrong'}</small><br>${esc(q.q)}${thumbs(q.img)}<br>Your answer: ${E.a[i]==null?'—':esc(q.o[E.a[i]])}<br>Correct: ${esc(q.o[q.a])}<p>${esc(q.e)}</p></div>`}).join(''):''}<button class="p" data-a="closeExam">Close</button>`}
 const q=snapQ(E.q[E.i]);
 return`<div class="r"><b>Q ${E.i+1}/${E.q.length}</b><span id="ec"></span></div>${qBox(q,{act:'epick',sel:E.a[E.i]??null})}<div class="r"><button data-a="eclear">Clear</button><button data-a="eflag">${E.f[E.i]?'Unflag':'Mark review'}</button><button data-a="emove" data-x="${E.i-1}">‹</button><button data-a="emove" data-x="${E.i+1}">›</button></div><div class="c r">${E.q.map((_,i)=>`<button class="s ${E.a[i]!=null?'p':''}" data-a="emove" data-x="${i}">${i+1}${E.f[i]?'*':''}</button>`).join('')}</div><button data-a="esubmit">Submit test</button>`}
