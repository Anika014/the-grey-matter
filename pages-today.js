(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Today (Start Studying flow) and Revise Now. */
const dd=(s,td=day())=>Math.ceil((new Date(s+'T00:00')-new Date(td+'T00:00'))/864e5);
const openTasks=(td=day())=>live(db,'tasks').filter(t=>!t.done&&t.date<=GM.shift(td,3));
const d5Done=td=>live(db,'hist').filter(x=>x.d===td&&!x.sum).length>=5;
const TK={lec:'🎬',rev:'↻',rvs:'↻',qb:'✎',mock:'🧪'};

/* Ordered study steps with what is pending. The first step with work left is the "next up". */
function studySteps(){
 const now=Date.now(),td=day(),rv=GM.revDue(db,now),od=rv.filter(x=>x.od>0).length,cards=GM.dueCards(db,now,td),tasks=live(db,'tasks').filter(t=>!t.done&&t.date<=td),hasQ=live(db,'qs').length>0;
 return[
  {k:'rev',ic:'↻',txt:`${rv.length} lecture${rv.length===1?'':'s'} to revise`,sub:od?`${od} overdue`:'',n:rv.length,a:'go',x:'revise',title:'Revise Now'},
  {k:'cards',ic:'◇',txt:`${cards.length} cards due`,sub:'',n:cards.length,a:'go',x:'recall',title:'Flashcards'},
  {k:'tasks',ic:'☑',txt:`${tasks.length} target${tasks.length===1?'':'s'} for today`,sub:'',n:tasks.length,a:'toTasks',x:'',title:"Today's targets"},
  {k:'d5',ic:'✦',txt:d5Done(td)?'Daily Five done':'Daily Five · 5 questions',sub:'',n:hasQ&&!d5Done(td)?1:0,a:'daily5',x:'',title:'Daily Five'}]}
const nextStep=()=>studySteps().find(s=>s.n>0);

Pg.today=()=>{
 const p=P(),now=Date.now(),td=day(),cut=GM.shift(td,3),pr=GM.progress(db),jr=GM.journal(db),ov=GM.overall(db),steps=studySteps(),nx=steps.find(s=>s.n>0);
 const allT=live(db,'tasks').filter(t=>!t.done&&t.date<=cut||t.done&&t.cd===td).sort((a,b)=>a.done-b.done||a.date.localeCompare(b.date)),shown=S.tall?allT:allT.slice(0,8);
 const ev=live(db,'misc').filter(x=>x.kind==='events'&&x.date>=td).sort((a,b)=>a.date.localeCompare(b.date)),fo=kv(db,'focus',null),hc=GM.heat(db),tp=jr.length?Math.round(jr.slice(-5).reduce((x,y)=>x+y.pct,0)/Math.min(5,jr.length))+'%':'—';
 const cells=[];for(let i=83;i>=0;i--){const k=GM.shift(td,-i);cells.push(`<button class="heatday" data-a="heatday" data-x="${k}" aria-label="${k}: ${hc[k]||0} activities" style="background:var(--h${GM.level(hc[k]||0)})" title="${k}"></button>`)}
 const doneToday=live(db,'tasks').filter(t=>t.done&&t.cd===td).length;
 return`<h2>${esc(p.plate||p.name||'Today')} ${p.tulips?'🌷'.repeat(Math.min(12,doneToday)):''}</h2>${Object.keys(meta.conf).length?'<div class="c bad">Sync conflicts need a choice. <button class="s" data-a="go" data-x="settings">Resolve</button></div>':''}${now-lastBackup>7*864e5?'<div class="c">Weekly backup due. <button class="s" data-a="backup">Download backup</button></div>':''}
<div class="c hero"><small>${nx?'Next up':'All caught up'}</small><h3>${nx?esc(nx.title)+' · '+esc(nx.txt)+(nx.sub?' ('+esc(nx.sub)+')':''):'Nothing is due right now'}</h3>
<button class="p go" data-a="start">▶ ${nx?'Start studying':'Free practice'}</button>
${steps.map(s=>`<button class="step ${s.n?'':'zero'}" data-a="${s.a}" data-x="${s.x}"><b>${s.ic}</b><span>${esc(s.txt)}${s.sub?' <small>· '+esc(s.sub)+'</small>':''}</span><span class="n">${s.n?'›':'✓'}</span></button>`).join('')}</div>
<div class="c"><div class="r"><div class="f">${p.exam?`<span class="big">${dd(p.exam)}</span> days to exam`:'Set exam date in Settings'}</div><div class="f"><span class="big">${pr.pct}%</span> lectures watched</div></div>${bar(pr.done,pr.min)}<small>Chapters ${pr.chapters.done}/${pr.chapters.n} · revised ${pr.revPct}% · tests ${tp} · accuracy ${ov.acc==null?'—':Math.round(ov.acc*100)+'%'} · mastery ${pr.mastery}%</small></div>
<h3 id="tasks">Study checklist</h3><div class="r"><button class="s" data-a="addTask">+ Target</button><button class="s" data-a="go" data-x="plan">Backlog rescue</button><button class="s" data-a="go" data-x="plan">Planner</button></div>
${shown.map(t=>`<div class="c r"><label class="f ${t.done?'done':''}"><input type="checkbox" ${t.done?'checked':''} data-a="tick" data-x="${t.id}">${TK[t.k]?TK[t.k]+' ':''}${esc(t.name)} <small>${esc(t.date)}${t.date<td&&!t.done?' · overdue':''}${t.pm?' · '+t.pm+'m':''}</small></label>${!t.done&&['rev','rvs','qb','mock'].includes(t.k)?`<button class="s" data-a="doTask" data-x="${t.id}">Go</button>`:''}<button class="s" data-a="editTask" data-x="${t.id}">Edit</button></div>`).join('')||'<p class="mu">Nothing due. Add a target or plan lectures.</p>'}
${allT.length>8&&!S.tall?`<button class="s" data-a="tall">Show ${allT.length-8} more</button>`:''}
${ev.length?'<h3>Exams &amp; events</h3>'+ev.slice(0,4).map(e=>`<div class="c">${esc(e.title)} · ${dd(e.date)} days · ${esc(e.date)}</div>`).join(''):''}
<h3>Focus</h3><div class="c">${fo&&fo.end?`<div class="big" id="fc"></div><small>${esc(fo.s||'Untagged')}</small>`:''}<div class="r"><select id="fs" class="f">${['Untagged',...SUBJ].map(s=>`<option ${s===(fo?.s)?'selected':''}>${s}</option>`).join('')}</select><select id="fm" class="f">${[25,50,90,15].map(m=>`<option>${m}</option>`).join('')}</select></div><div class="r"><button class="p f" data-a="focus">${fo&&fo.end?'Finish & log':'Start'}</button></div></div>
<h3>Consistency</h3><div class="c"><div class="heat">${cells.join('')}</div><small>Intensity = questions, cards, lectures and focus time</small></div>
<details class="c"><summary>Sleep &amp; energy</summary><label>Sleep hours<input id="sl" type="number" value="8" step=".5"></label><label>Energy 1–5<input id="en" type="number" value="3" min="1" max="5"></label><button data-a="energy">Log today</button></details>
<div class="r"><button class="s" data-a="go" data-x="stats">Study analytics</button><button class="s" data-a="qc">+ Quick capture</button></div>`};

/* ---- Revise Now ---- */
Pg.revise=()=>{
 const list=GM.revDue(db,Date.now(),S.rvsub),shown=S.rvall?list:list.slice(0,10),up=GM.revUpcoming(db),od=list.filter(x=>x.od>0).length,subs=[...new Set(live(db,'lec').filter(l=>l.st[0]&&l.rev).map(l=>l.s))].sort();
 return`<button class="s" data-a="go" data-x="today">‹ Today</button><h2>Revise Now</h2>
<div class="c"><span class="big">${list.length}</span> due · ${od} overdue · ${up} in the next 7 days<br><small>Each lecture comes back after 1, 3, 7, 14 and 30 days, then 60, 90 and 180. “Done” moves it to the next gap automatically.</small>
<select data-s="rvsub"><option>All</option>${subs.map(s=>`<option ${s===S.rvsub?'selected':''}>${esc(s)}</option>`).join('')}</select></div>
${shown.map(({l,od:o,n})=>`<div class="c"><small>${esc(l.s)}${l.cat?' · '+esc(l.cat):''}</small><h3>${esc(l.n)}</h3><span class="badge ${o>7?'bad':o?'warn':''}">Revision ${n}</span><span class="badge">due ${esc(lecDue(l))}</span>${o?`<span class="badge warn">${o} day${o>1?'s':''} overdue</span>`:''}${l.res?`<br><small>▶ ${esc(l.res)}</small>`:''}${(l.img||[]).length?'<br>'+thumbs(l.img):''}
<div class="r" style="margin-top:8px"><button class="p f" data-a="revDone" data-x="${l.id}|ok">Done ✓</button><button class="f" data-a="revDone" data-x="${l.id}|weak">Need another pass</button><button class="s" data-a="revDone" data-x="${l.id}|defer">Tomorrow</button></div></div>`).join('')}
${list.length>shown.length?`<button data-a="rvall">Show all ${list.length}</button>`:''}
${list.length?'':`<div class="c"><h3>Nothing to revise 🎉</h3><p class="mu">Watch lectures in the Library and they join this queue the next day.</p><button class="p" data-a="flowNext">Continue studying →</button></div>`}`};
