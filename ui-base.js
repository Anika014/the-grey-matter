(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Shared UI state, helpers, dialogs, theme/wallpaper, images and browser-history navigation. Pages/actions live in their own files. */
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const{put,rm,live,kv,day,ids,uid}=GM;
const SUBJ=['Anatomy','Physiology','Biochemistry','Pathology','Pharmacology','Microbiology','ENT','Ophthalmology','Community Medicine','Forensic Medicine','Medicine','Surgery','Obstetrics & Gynaecology','Paediatrics','Orthopaedics','Dermatology','Psychiatry','Radiology','Anaesthesia'];
const COL=['#f9dce8','#fde9c9','#e3f1e3','#dfe8fb','#eadcf8'],WHY=['Concept','Forgot','Confused','Careless','Guess'],CONF=[['1','Guess'],['2','Unsure'],['3','Sure']];
const SRC=['Own notes','QBank','AI-generated (unverified)','PYQ (verified by me)','Imported (unverified)'],SRC_IMPORT=SRC.slice(0,3);
const THEMES=[['auto','Auto (pink, follows phone)'],['light','Pink · light'],['dark','Pink · dark'],['academia','Dark academia · forest, cream & gold']];
const PAT={
 Polka:['#fde9f1',"<circle cx='10' cy='10' r='3' fill='#f3b6cf'/><circle cx='30' cy='30' r='3' fill='#f3b6cf'/>",40],
 Gingham:['#fff5f8',"<rect width='20' height='40' fill='#f9d3e2' opacity='.6'/><rect width='40' height='20' fill='#f9d3e2' opacity='.6'/>",40],
 Blossom:['#fff3ec',"<circle cx='20' cy='20' r='4' fill='#f2a9c4'/><circle cx='20' cy='11' r='3' fill='#f9d0df'/><circle cx='20' cy='29' r='3' fill='#f9d0df'/><circle cx='11' cy='20' r='3' fill='#f9d0df'/><circle cx='29' cy='20' r='3' fill='#f9d0df'/>",40],
 Stripes:['#fff8f3',"<rect width='10' height='40' fill='#f7d4e1'/>",20],
 Lattice:['#fdf0f5',"<path d='M0 0L40 40M40 0L0 40' stroke='#f0bfd3' stroke-width='1.5'/>",40],
 Hearts:['#fff2f6',"<path d='M20 30C8 21 10 11 16 12 19 12 20 15 20 15 20 15 21 12 24 12 30 11 32 21 20 30Z' fill='#f4b3cb'/>",40],
 Library:['#16281f',"<path d='M20 2 38 20 20 38 2 20Z' fill='none' stroke='#c9a24a' stroke-opacity='.22' stroke-width='1'/><circle cx='20' cy='20' r='1.8' fill='#c9a24a' fill-opacity='.35'/><circle cx='0' cy='0' r='1' fill='#c9a24a' fill-opacity='.2'/><circle cx='40' cy='40' r='1' fill='#c9a24a' fill-opacity='.2'/>",40],
 Ledger:['#1b2f24',"<path d='M0 10H40M0 30H40' stroke='#c9a24a' stroke-opacity='.16'/><path d='M8 0V40' stroke='#8a3b3b' stroke-opacity='.25'/>",40]};
const patUrl=n=>{const[b,t,z]=PAT[n];return`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${z}' height='${z}'><rect width='100%' height='100%' fill='${b}'/>${t}</svg>`)}")`};

let db=GM.empty(),meta={base:{},cur:'',conf:{},upq:[]},lastBackup=0,user,client,E=null,Q=null,wp={items:[],selected:'default',opacity:1,scrim:.35},sv,sy,urls={};
const S={page:'today',lib:null,sub:'All',topic:'',viva:0,flip:0,card:null,busy:0,err:'',mode:'practice',q:'',plan:null,
 mg:{q:'',state:'all',page:0},rvsub:'All',rvall:0,srn:50,stsub:'All',stmin:3,mkw:'even',imp:null,hl:'',vo:0};
const A={};                        // actions, filled by actions-*.js
const Pg={};                       // pages, filled by pages-*.js
const P=()=>kv(db,'profile',{});

/* ---- persistence glue ---- */
const flush=()=>Store.flush(db,meta,lastBackup).catch(()=>{S.err='Storage error: export a backup now';render()});
function save(){clearTimeout(sv);sv=setTimeout(flush,150);clearTimeout(sy);sy=setTimeout(sync,2500)}
function snap(why){return G('recovery','snaps').then(a=>Pt('recovery','snaps',[{at:new Date().toISOString(),why,db:structuredClone(db)},...(a||[])].slice(0,3)))}
const touch=(c,id,f)=>{const r=db[c][id];if(r&&!r._d){f(r);r.u=Date.now();GM.mark(db,c,id)}};
function toast(m){const e=document.createElement('div');e.className='c';e.setAttribute('role','status');e.style.cssText='position:fixed;bottom:96px;left:12px;right:12px;z-index:30';e.textContent=m;document.body.append(e);setTimeout(()=>e.remove(),3500)}

/* ---- theme & wallpaper ---- */
const themeName=()=>{const t=P().theme||'auto';return t==='auto'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):t};
function theme(){const t=themeName();document.documentElement.dataset.t=t;document.querySelector('meta[name=theme-color]')?.setAttribute('content',{light:'#fff2f6',dark:'#1d1519',academia:'#16281f'}[t]||'#fff2f6');wall();fabState()}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);
function wall(){
 const sel=wp.selected,x=wp.items.find(i=>i.id===sel);let v;
 if(sel==='plain')v='none';else if(sel.startsWith('pat:')&&PAT[sel.slice(4)])v=patUrl(sel.slice(4));else if(x)v=`url("${x.data}")`;
 else v=themeName()==='academia'?patUrl('Library'):'url(wallpaper.jpg)';
 document.body.style.setProperty('--wp',v);document.body.style.setProperty('--wo',wp.opacity);document.body.style.setProperty('--so',wp.scrim??.35)}

/* ---- quick-add button: hides while scrolling down, in quizzes/exams and dialogs, and can be switched off ---- */
let lastY=0;
function fabState(){const f=$('fab');if(!f)return;const busy=$('dlg')||E&&!E.done||(Q&&S.page==='practice'&&Q.i<Q.list.length);f.hidden=P().fab===false||!!busy}
addEventListener('scroll',()=>{const f=$('fab');if(!f)return;const y=scrollY;f.classList.toggle('away',y>lastY+6&&y>120);if(y<lastY-6||y<120)f.classList.remove('away');lastY=y},{passive:true});

/* ---- images: canvas re-encode strips EXIF; blobs cached offline in IDB; cloud copy private ---- */
async function squash(f,max=1600,q=.8,cap=0){const b=await createImageBitmap(f),k=Math.min(1,max/Math.max(b.width,b.height));let w=Math.round(b.width*k),h=Math.round(b.height*k),out;
 for(let i=0;i<9;i++){const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(b,0,0,w,h);out=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(!cap||out.size<=cap)break;q=Math.max(.4,q-.1);if(q<=.4){w=Math.round(w*.8);h=Math.round(h*.8)}}
 return{blob:out,w,h}}
async function imgAdd(f){if(!f||!/^image\//.test(f.type)||f.size>25e6){toast('Choose an image under 25 MB');return null}
 const{blob,w,h}=await squash(f,1600,.8,3145728),id=uid();if(blob.size>3145728){toast('Image is still over 3 MB after compression');return null}
 await Pt('blobs',id,blob);put(db,'imgs',{id,w,h,b:blob.size,cap:''});meta.upq.push(id);save();return id}
async function imgUrl(id){if(urls[id])return urls[id];let b=await G('blobs',id).catch(()=>null);
 if(!b&&user&&navigator.onLine){const r=await client.storage.from('grey-matter-images').download(user.id+'/'+id+'.jpg');if(!r.error){b=r.data;await Pt('blobs',id,b)}}
 return b?urls[id]=URL.createObjectURL(b):''}
const hydrate=()=>document.querySelectorAll('img[data-img]').forEach(async e=>{const u=await imgUrl(e.dataset.img);if(u)e.src=u;else{e.alt='Image not cached on this device';e.style.minHeight='44px'}});
const thumbs=a=>(a||[]).map(i=>`<img class="th" data-img="${esc(i)}" data-a="zoom" data-x="${esc(i)}" alt="${esc(db.imgs[i]?.cap||'attached image')}">`).join('');
async function imgSync(){if(!user)return;for(const id of[...meta.upq]){const b=await G('blobs',id).catch(()=>null);if(!b){meta.upq=meta.upq.filter(x=>x!==id);continue}
 const r=await client.storage.from('grey-matter-images').upload(user.id+'/'+id+'.jpg',b,{upsert:false,contentType:'image/jpeg'});if(!r.error||/exist|Duplicate/i.test(r.error.message))meta.upq=meta.upq.filter(x=>x!==id)}}

/* ---- browser Back: every page/library change is a history entry; an open dialog is closed first ---- */
const Nav={depth:0,skip:0,st:()=>({p:S.page,lib:S.lib||null}),
 init(){history.replaceState(Nav.st(),'');addEventListener('popstate',Nav.pop)},
 push(){history.pushState(Nav.st(),'')},
 dlgOpen(){history.pushState({...Nav.st(),dlg:1},'');Nav.depth++},
 dlgClosed(){if(Nav.depth>0){Nav.depth--;Nav.skip=1;history.back()}},
 pop(e){if(Nav.skip){Nav.skip=0;return}
  const d=$('dlg');if(d){d.remove();Nav.depth=Math.max(0,Nav.depth-1);fabState();return}
  const s=e.state||{p:'today',lib:null};S.page=Pg[s.p]?s.p:'today';S.lib=s.lib??null;S.flip=0;S.plan=null;render();scrollTo(0,0)}};
const closeDlg=()=>{const d=$('dlg');if(d){d.remove();Nav.dlgClosed();fabState()}};

/* ---- generic in-app form ---- */
function form(title,fields,onSave,onDel){
 const d=document.createElement('div'),im={};d.id='dlg';
 const fh=f=>{const v=f.v??'',i='f_'+f.k;
  if(f.t==='area')return`<label>${f.l}<textarea id="${i}">${esc(v)}</textarea></label>`;
  if(f.t==='sel')return`<label>${f.l}<select id="${i}">${f.o.map(o=>{const[val,lab]=Array.isArray(o)?o:[o,o];return`<option value="${esc(val)}" ${val===v?'selected':''}>${esc(lab)}</option>`}).join('')}</select></label>`;
  if(f.t==='chk')return`<label><input type="checkbox" id="${i}" ${v?'checked':''}>${f.l}</label>`;
  if(f.t==='img'){im[f.k]=[...(v||[])];return`<div>${f.l}<div id="${i}"></div><input type="file" accept="image/*" id="${i}f"><small>⚠ No patient photographs or identifiable images (faces, names, hospital numbers, tattoos). Textbook, self-made or fully de-identified only. EXIF/location is stripped; max 3 MB; stored privately.</small></div>`}
  return`<label>${f.l}<input id="${i}" type="${f.t||'text'}" value="${esc(v)}" ${f.t==='number'?'step="any"':''}></label>`};
 d.innerHTML=`<form><h2>${esc(title)}</h2>${fields.map(fh).join('')}<div class="r"><button class="p" type="submit">Save</button><button type="button" id="x">Cancel</button>${onDel?'<button type="button" id="dl">Delete</button>':''}</div></form>`;
 document.body.append(d);Nav.dlgOpen();fabState();
 const paint=k=>{const e=$('f_'+k);if(e)e.innerHTML=im[k].map((i,n)=>`<img class="th" data-img="${i}" style="max-height:90px"><button type="button" data-rm="${k}:${n}" class="s" aria-label="Remove image">×</button>`).join('');hydrate()};
 Object.keys(im).forEach(k=>{paint(k);$('f_'+k+'f').onchange=async e=>{const i=await imgAdd(e.target.files[0]);if(i){im[k].push(i);paint(k)}}});
 d.onclick=e=>{const r=e.target.dataset.rm;if(r){const[k,n]=r.split(':');im[k].splice(+n,1);paint(k)}};
 $('x').onclick=closeDlg;
 if(onDel)$('dl').onclick=()=>{if(confirm('Delete this item? You can restore from a backup.')){onDel();closeDlg();save();render()}};
 d.querySelector('form').onsubmit=e=>{e.preventDefault();const o={};
  for(const f of fields)o[f.k]=f.t==='img'?im[f.k]:f.t==='chk'?$('f_'+f.k).checked:f.t==='number'?+$('f_'+f.k).value:$('f_'+f.k).value;
  if(onSave(o)===false)return;closeDlg();save();render()}}
const F=(k,l,v,t,o)=>({k,l,v,t,o});
const bar=(v,m)=>`<progress max="${m||1}" value="${v}"></progress>`;
const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
const verBadge=r=>GM.isVer(r)?'<span class="badge ok">✓ verified</span>':'<span class="badge warn">⚠ unverified</span>';
const refLine=r=>r.ref?`<small>📖 ${esc(r.ref)}</small>`:'';
const lecDue=l=>l.rev?new Date(l.rev).toLocaleDateString('en-CA'):'';
