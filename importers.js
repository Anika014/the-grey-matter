(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Import: CSV / TSV / Anki plain-text export / Anki .apkg (legacy collection.anki2 / anki21 SQLite) -> items for classifyItem(). Pure functions, no DOM. */
(function(G){
const N=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');

/* ---------- delimited text ---------- */
function parseDelimited(text,delim){
 text=String(text).replace(/^﻿/,'');
 if(!delim){const first=text.split(/\r?\n/).find(l=>l&&!l.startsWith('#'))||'';
  delim=[',','\t',';','|'].map(c=>[c,first.split(c).length-1]).sort((a,b)=>b[1]-a[1])[0];delim=delim[1]?delim[0]:','}
 const rows=[];let row=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"'&&f==='')q=true;
  else if(c===delim){row.push(f);f=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[]}
  else f+=c}
 row.push(f);if(row.some(x=>x.trim()!==''))rows.push(row);return rows}

const KEYS={s:['subject','sub','s','subj'],t:['topic','chapter','t','chap','deck'],q:['question','q','front','stem','prompt'],a:['answer','a','back','ans','correct','correctoption','key','answerkey'],
 e:['explanation','e','extra','rationale','notes'],src:['source','src','sourcetype'],ref:['reference','ref','sourceref','page','citation'],ver:['verified','ver'],
 o:[['optiona','opta','option1','opt1','a1'],['optionb','optb','option2','opt2','b1'],['optionc','optc','option3','opt3','c1'],['optiond','optd','option4','opt4','d1']]};
function rowsToItems(rows,o={}){
 let hdr=null,start=0;const norm0=rows[0]?.map(N)||[];
 const known=new Set([...Object.entries(KEYS).filter(([k])=>k!=='o').flatMap(([,v])=>v),...KEYS.o.flat()]);
 if(norm0.filter(x=>known.has(x)).length>=2){hdr=norm0;start=1}
 const col=k=>hdr?hdr.findIndex(h=>KEYS[k].includes(h)):-1,oc=KEYS.o.map(al=>hdr?hdr.findIndex(h=>al.includes(h)):-1);
 const isMcq=oc.every(i=>i>=0),ci={};for(const k of['s','t','q','e','src','ref','ver'])ci[k]=col(k);
 // 'answer' may be the card answer or the MCQ key: pick the first matching header column
 ci.a=hdr?hdr.findIndex(h=>KEYS.a.includes(h)):1;if(!hdr){ci.q=0;ci.a=1}
 const items=[],errs=[];
 for(let r=start;r<rows.length;r++){const R=rows[r],g=i=>i>=0&&i<R.length?R[i].trim():'';
  const sh=x=>o.html?stripHtml(x):x,it={q:sh(g(ci.q)),s:g(ci.s),t:g(ci.t),e:sh(g(ci.e)),src:g(ci.src),ref:g(ci.ref),ver:/^(1|y|yes|true|verified)$/i.test(g(ci.ver))};
  if(isMcq){it.o=oc.map(i=>sh(g(i)));const k=g(ci.a);let idx=/^[A-Da-d]$/.test(k)?'ABCD'.indexOf(k.toUpperCase()):/^[1-4]$/.test(k)?+k-1:it.o.findIndex(x=>x&&x===k);it.a=idx}
  else it.a=sh(g(ci.a));
  if(!it.q&&!(isMcq?it.o.some(Boolean):it.a)){continue}
  items.push(it)}
 return{items,errs,mcq:isMcq,header:!!hdr}}
function textToItems(text,o={}){
 let delim,tagsCol=-1;const dir={};
 text.split(/\r?\n/).filter(l=>l.startsWith('#')).forEach(l=>{const m=l.match(/^#([\w ]+):(.*)$/);if(m)dir[m[1].trim()]=m[2].trim()});
 if(dir.separator)delim={tab:'\t',comma:',',semicolon:';',space:' ',pipe:'|'}[dir.separator]||dir.separator;
 if(dir['tags column'])tagsCol=+dir['tags column']-1;
 const body=text.split(/\r?\n/).filter(l=>!l.startsWith('#')).join('\n');
 const res=rowsToItems(parseDelimited(body,delim),{...o,html:dir.html==='true'});
 if(tagsCol>=0&&!res.header){const rows=parseDelimited(body,delim);res.items.forEach((it,i)=>{it.tags=rows[i]?.[tagsCol]||''})}
 return res}

/* ---------- html / cloze helpers ---------- */
const ENT={'&nbsp;':' ','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&amp;':'&'};
const stripHtml=h=>String(h??'').replace(/<br\s*\/?>/gi,'\n').replace(/<\/(div|p|li|tr)>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(nbsp|lt|gt|quot|#39|amp);/g,m=>ENT[m]).replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const clozeQ=t=>t.replace(/\{\{c\d+::(.*?)(?:::(.*?))?\}\}/gs,(m,a,hint)=>'[' + (hint?hint:'…') + ']'),clozeA=t=>t.replace(/\{\{c\d+::(.*?)(?:::.*?)?\}\}/gs,'$1');

/* ---------- zip (stored + deflate) ---------- */
async function inflateRaw(u8){
 if(typeof DecompressionStream==='undefined')throw Error('This browser cannot unzip files (needs iOS 16.4+/modern Chrome). Export your deck as Notes in Plain Text instead.');
 const ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter();w.write(u8);w.close();
 return new Uint8Array(await new Response(ds.readable).arrayBuffer())}
function zipEntries(u8){
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);let e=-1;
 for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw Error('Not a zip file');
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out=new Map();
 for(let i=0;i<n;i++){if(dv.getUint32(p,true)!==0x02014b50)throw Error('Corrupt zip');
  const method=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true),name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));
  out.set(name,async()=>{const lnl=dv.getUint16(lo+26,true),lxl=dv.getUint16(lo+28,true),s=lo+30+lnl+lxl,raw=u8.subarray(s,s+cs);return method===0?raw:method===8?inflateRaw(raw):Promise.reject(Error('Unsupported zip method '+method))});
  p+=46+nl+xl+cl}
 return out}

/* ---------- minimal read-only SQLite table reader (enough for Anki collections) ---------- */
function sqliteTables(u8){
 const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
 if(new TextDecoder().decode(u8.subarray(0,15))!=='SQLite format 3')throw Error('Not an SQLite database');
 let ps=dv.getUint16(16);if(ps===1)ps=65536;const U=ps-u8[20],td=new TextDecoder();
 const varint=o=>{let v=0;for(let i=0;i<8;i++){const b=u8[o+i];v=v*128+(b&127);if(!(b&128))return[v,i+1]}return[v*256+u8[o+8],9]};
 const payload=(o,P)=>{const X=U-35;if(P<=X)return u8.subarray(o,o+P);const M=((U-12)*32/255|0)-23,K=M+((P-M)%(U-4)),loc=K<=X?K:M,out=new Uint8Array(P);out.set(u8.subarray(o,o+loc));let got=loc,nx=dv.getUint32(o+loc);
  while(got<P&&nx){const pb=(nx-1)*ps,t=Math.min(U-4,P-got);out.set(u8.subarray(pb+4,pb+4+t),got);got+=t;nx=dv.getUint32(pb)}return out};
 const decode=rec=>{const rd=new DataView(rec.buffer,rec.byteOffset,rec.byteLength),[hs,hl]=varint2(rec,0),types=[];let p=hl;while(p<hs){const[t,l]=varint2(rec,p);types.push(t);p+=l}
  const row=[];let o=hs;for(const t of types){
   if(t===0)row.push(null);else if(t>=1&&t<=6){const L=[0,1,2,3,4,6,8][t];let v=0n;for(let i=0;i<L;i++)v=(v<<8n)|BigInt(rec[o+i]);if(rec[o]&128)v-=1n<<BigInt(8*L);row.push(Number(v));o+=L}
   else if(t===7){row.push(rd.getFloat64(o));o+=8}else if(t===8)row.push(0);else if(t===9)row.push(1)
   else{const L=t%2?(t-13)/2:(t-12)/2;row.push(t%2?td.decode(rec.subarray(o,o+L)):rec.slice(o,o+L));o+=L}}
  return row};
 const varint2=(b,o)=>{let v=0;for(let i=0;i<8;i++){const x=b[o+i];v=v*128+(x&127);if(!(x&128))return[v,i+1]}return[v*256+b[o+8],9]};
 const walk=(pg,cb)=>{const base=(pg-1)*ps,hb=base+(pg===1?100:0),t=u8[hb],n=dv.getUint16(hb+3);
  if(t===0x05){for(let i=0;i<n;i++)walk(dv.getUint32(base+dv.getUint16(hb+12+2*i)),cb);walk(dv.getUint32(hb+8),cb)}
  else if(t===0x0d){for(let i=0;i<n;i++){const c=base+dv.getUint16(hb+8+2*i),[P,l1]=varint(c),[rid,l2]=varint(c+l1);cb(rid,decode(payload(c+l1+l2,P)))}}
  else throw Error('Unsupported SQLite page type '+t)};
 const rows=name=>{const master=[];walk(1,(id,r)=>master.push(r));const m=master.find(r=>r[0]==='table'&&r[1]===name);if(!m)return[];const out=[];walk(m[3],(id,r)=>{if(r[0]===null)r[0]=id;out.push(r)});return out};
 return{rows}}

async function ankiParse(buf,o={}){
 const z=zipEntries(buf instanceof Uint8Array?buf:new Uint8Array(buf)),name=z.has('collection.anki21')?'collection.anki21':z.has('collection.anki2')?'collection.anki2':null;
 if(!name)throw Error(z.has('collection.anki21b')?'This deck uses the newest Anki format. In Anki: File ▸ Export ▸ tick “Support older Anki versions”, or export as “Notes in Plain Text”.':'No Anki collection found in this file.');
 const T=sqliteTables(await z.get(name)()),col=T.rows('col')[0];if(!col)throw Error('Empty Anki collection');
 const models=JSON.parse(col[9]||'{}'),decks=JSON.parse(col[10]||'{}'),notes=T.rows('notes'),deckOf={};
 for(const c of T.rows('cards'))if(!(c[1]in deckOf))deckOf[c[1]]=c[2];
 const items=[];let images=0,skipped=0;
 for(const n of notes){const flds=String(n[6]).split('\x1f'),m=models[n[2]]||{},cloze=m.type===1,deck=decks[deckOf[n[0]]]?.name||'';
  images+=(String(n[6]).match(/<img /gi)||[]).length;
  let q,a;if(cloze){const t=flds[0];q=stripHtml(clozeQ(t));a=stripHtml(clozeA(t))+(flds[1]?'\n'+stripHtml(flds[1]):'')}else{q=stripHtml(flds[0]);a=flds.slice(1).map(stripHtml).filter(Boolean).join('\n')}
  if(!q||!a){skipped++;continue}
  if(/please update to the latest anki/i.test(q+a)){skipped++;continue}
  items.push({q,a,deck,tags:String(n[5]||'').trim(),t:'',s:'',e:'',src:'',ref:'',ver:false})}
 return{items,images,skipped,notes:notes.length}}

/* ---------- item -> validated record ---------- */
const L='ABCD';
/* ctx: {subjects, fallback (default subject for csv/anki), srcDefault, srcAllowed[], trustVer} */
function classifyItem(x,ctx){
 if(!x||typeof x!=='object')return{why:'not an object'};
 if(typeof x.a==='string'&&x.a.length===1&&L.includes(x.a.trim().toUpperCase())&&Array.isArray(x.o))x={...x,a:L.indexOf(x.a.trim().toUpperCase())};
 const hay=[x.s,x.deck,x.tags].filter(Boolean).join(' / ');
 let sub=ctx.subjects.find(s=>G.norm(s)===G.norm(x.s));
 if(!sub){sub=ctx.subjects.find(s=>String(hay).split(/[:\/\s]+::?|::|\/|\s{2,}/).some(p=>G.norm(p)===G.norm(s)))||ctx.subjects.find(s=>G.norm(hay).includes(G.norm(s)))||ctx.fallback||undefined}
 const mcq=Number.isInteger(x.a)&&x.a>=0&&x.a<4&&Array.isArray(x.o)&&x.o.length===4&&x.o.every(o=>typeof o==='string'&&o.trim()),crd=typeof x.a==='string'&&x.a.trim();
 const why=!sub?'unknown subject "'+x.s+'"':typeof x.q!=='string'||!x.q.trim()?'missing question text':!(mcq||crd)?(Array.isArray(x.o)?'MCQ needs 4 text options and a (0-3 or A-D)':'card needs a text answer'):'';
 if(why)return{why};
 const base={s:sub,t:String(x.t||(x.deck&&String(x.deck).split('::').pop())||'General').slice(0,120),q:x.q,ref:String(x.ref||'').slice(0,200),ver:ctx.trustVer&&x.ver?1:0};
 const src=(ctx.srcAllowed||[]).includes(x.src)?x.src:ctx.srcDefault;
 return mcq?{kind:'mcq',rec:{...base,o:x.o,a:x.a,e:String(x.e||''),src}}:{kind:'card',rec:{...base,a:x.a,src}}}

Object.assign(G,{parseDelimited,rowsToItems,textToItems,stripHtml,clozeQ,clozeA,zipEntries,sqliteTables,ankiParse,classifyItem});
if(typeof module!=='undefined')module.exports=G;
})(typeof module!=='undefined'?require('./core.js'):GM);
