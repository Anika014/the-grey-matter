(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Rendering, event wiring and start-up. Pages are plain functions returning HTML: render() calls Pg[page]() directly, with no wrappers. */
function render(){
 const n=['today','lib','recall','practice','more'],ic=['☀','▤','◇','✓','⋯'],lb=['Home','Library','Recall','Quiz','More'];
 $('nav').innerHTML=n.map((k,i)=>`<button class="${S.page===k||(k==='more'&&!n.includes(S.page))?'on':''}" data-a="go" data-x="${k}"><b>${ic[i]}</b>${lb[i]}</button>`).join('');
 const a=$('app');a.innerHTML=(Pg[S.page]||Pg.today)();
 if(S.err&&S.page==='today')a.insertAdjacentHTML('afterbegin',`<div class="c bad">${esc(S.err)}</div>`);
 hydrate();bind();fabState()}
function bind(){
 const s=$('sq');if(s){let t;s.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{S.q=s.value;S.srn=50;$('sr').innerHTML=search(S.q)},200)};if(S.q)$('sr').innerHTML=search(S.q)}
 const m=$('mq');if(m){let t;m.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{S.mg.q=m.value;S.mg.page=0;$('mgl').innerHTML=mgList()},150)}}
 $('wpf')&&($('wpf').onchange=async e=>{const f=e.target.files[0];if(!f)return;const{blob}=await squash(f,1400,.8),id=uid(),r=new FileReader();r.onload=async()=>{wp.items.push({id,data:r.result});wp.selected=id;await Pt('state','wallpapers',wp);wall();render()};r.readAsDataURL(blob)});
 $('wpo')&&($('wpo').oninput=e=>{wp.opacity=+e.target.value;wall()},$('wpo').onchange=()=>Pt('state','wallpapers',wp));
 $('wps')&&($('wps').oninput=e=>{wp.scrim=+e.target.value;wall()},$('wps').onchange=()=>Pt('state','wallpapers',wp));
 $('rsf')&&($('rsf').onchange=async e=>{try{const o=JSON.parse(await e.target.files[0].text());if(!GM.validBackup(o))throw 0;await snap('Before restore');const r=GM.mergeBackup(db,o);
  for(const[id,u]of Object.entries(o._img||{}))if(/^data:image\/jpeg;base64,/.test(u)&&!(await G('blobs',id).catch(()=>null))){await Pt('blobs',id,await(await fetch(u)).blob());if(!meta.upq.includes(id))meta.upq.push(id)}
  save();toast('Restored '+r.n+' records'+(r.bad.length?' · skipped '+r.bad.length+' invalid ('+r.bad.slice(0,2).join('; ')+')':''));render()}catch{toast('Invalid backup — nothing changed')}});
 if(S.page==='today'||S.page==='practice')tick()}
function tick(){
 const fo=kv(db,'focus',null),f=$('fc'),e=$('ec');
 if(f&&fo?.end){const n=Math.max(0,Math.ceil((fo.end-Date.now())/1000));f.textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');if(!n)A.focus()}
 if(E&&!E.done){const n=Math.max(0,Math.ceil((E.end-Date.now())/1000));if(e)e.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' left';if(!n)A.esubmit(1)}}
setInterval(tick,1000);
document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(t&&A[t.dataset.a])A[t.dataset.a](t.dataset.x)});
document.addEventListener('change',e=>{const k=e.target.dataset.s;if(!k)return;const v=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(k==='mgstate'){S.mg.state=v;S.mg.page=0}else{S[k]=v;if(k==='sub'){S.mg.page=0;S.topic=''}}S.card=null;render()});

/* ---- start-up ---- */
const bootError=e=>{$('app').innerHTML='<div class="c bad"><h2>Storage could not open</h2><p>Your data has not been touched. '+esc(e.message)+'</p><button onclick="location.reload()">Retry</button></div>'};
async function boot(){
 try{
  const builds=new Set(globalThis.__B);
  if(builds.size!==1||!builds.has(window.__BUILD)){                                // mixed-version assets: never run
   let tried=0;try{tried=+sessionStorage.getItem('gmreload')||0;sessionStorage.setItem('gmreload',tried+1)}catch{}
   if(tried<2){(await caches?.keys?.().catch(()=>[]))?.filter(k=>k.startsWith('gm62-')&&!k.endsWith(window.__BUILD)).forEach(k=>caches.delete(k));return location.reload()}
   throw Error('App files are from two different versions. Close the app, reopen it while online, and it will repair itself.')}
  await Store.open();
  const flag=await G('state','store3').catch(()=>null);
  if(flag){
   db=await Store.loadAll();const m=await G('state','meta62')||{};meta={base:{},cur:'',conf:{},upq:[],...m.meta};meta.base=await Store.loadBase();lastBackup=m.lastBackup||0;Store.attach(()=>db);meta.base=Store.trackBase(meta.base);
  }else{                                                                            // first run on this version: migrate, never destroy
   const s=await G('state','main61');
   if(s){db=s.db;meta={base:{},cur:'',conf:{},upq:[],...s.meta};lastBackup=s.lastBackup||0}
   else{let old=(await G('state','main'))?.db||JSON.parse(localStorage.getItem('greyMatterV1')||'null');
    if(old){await Pt('recovery','premigration',{at:new Date().toISOString(),db:old});db=GM.migrate(old);await Pt('state','main61',{db,meta,lastBackup:0})}else db=GM.migrate({})}
   await Store.writeAll(db,meta);await Pt('state','store3',{at:Date.now(),from:s?'v61':'older'});Store.attach(()=>db);meta.base=Store.trackBase(meta.base||{});
  }
  const w=await G('state','wallpapers').catch(()=>null);if(w)wp={items:w.items||[],selected:w.selected||'default',opacity:w.opacity??1,scrim:w.scrim??.35};
  E=await G('state','exam').catch(()=>null);Q=await G('state','quiz').catch(()=>null);
  if(Q&&!(Array.isArray(Q.list)&&Q.list.every(id=>db.qs[id]&&!db.qs[id]._d)))Q=null;if(Q)Q.t0=Date.now();
  try{GM.seed(db,await(await fetch('inventory.json?v='+window.__BUILD)).json())}catch{}
  if(!kv(db,'profile',null))GM.setKv(db,'profile',{name:'',exam:'',hours:4,newCards:20,theme:'auto',tulips:true});
  await flush();navigator.storage?.persist?.().catch(()=>{});
  S.page=(E&&!E.done)||(Q&&Q.i<Q.list.length)?'practice':'today';Nav.init();theme();render();
  setTimeout(()=>{if(GM.detailCount(db)>30000){GM.compactHist(db,day(),120);save()}},8000);
  window.sbReady.then(()=>{if(mkClient())client.auth.getSession().then(async r=>{if(r.data.session){user=r.data.session.user;if(meta.owner&&meta.owner!==user.id){await client.auth.signOut();user=null;S.err='Account mismatch. Export backup before switching.';render();return}sync(1)}})});
 }catch(e){bootError(e)}}
boot();

/* ---- service worker: one cache generation per build; updates apply only when you tap Reload ---- */
if('serviceWorker' in navigator){
 const had=!!navigator.serviceWorker.controller;let rl=0;
 const ask=w=>{if(w&&had){const b=document.createElement('div');b.className='c';b.style.cssText='position:fixed;top:8px;left:8px;right:8px;z-index:40';b.innerHTML='Update ready <button class="s p" id="upd">Reload</button>';document.body.append(b);$('upd').onclick=()=>w.postMessage('skip')}};
 navigator.serviceWorker.register('sw.js').then(r=>{if(r.waiting)ask(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')ask(w)})});r.update()}).catch(()=>{});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!rl){rl=1;location.reload()}})}
