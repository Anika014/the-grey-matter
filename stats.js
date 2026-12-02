(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Analytics over question attempts (detail records + compact daily summaries), practice selection, history compaction. */
(function(G){
const live=G.live;
const blank=()=>({n:0,r:0});
const add=(o,k,n,r)=>{const b=o[k]||(o[k]=blank());b.n+=n;b.r+=r};

/* One pass over attempts. Detail record: {q,ok,s,t,d,ts,sel,ms,cf}. Summary record (sum:1): counts for one day+subject+topic. */
function aggregate(d,from=''){
 return G.memo(d,'agg:'+from,['hist'],()=>{
  const A={n:0,r:0,subj:{},topic:{},day:{},conf:{},time:{},swn:0};
  for(const x of live(d,'hist')){
   if(from&&x.d<from)continue;
   const n=x.sum?x.n:1,r=x.sum?x.r:(x.ok?1:0);
   A.n+=n;A.r+=r;add(A.subj,x.s||'?',n,r);
   const tk=(x.s||'?')+'\u0001'+(x.t||'General'),tb=A.topic[tk]||(A.topic[tk]={s:x.s||'?',t:x.t||'General',n:0,r:0});tb.n+=n;tb.r+=r;
   add(A.day,x.d||'',n,r);
   if(x.sum){for(const c in x.cn||{}){add(A.conf,c,x.cn[c][0],x.cn[c][1])}if(x.mn){const b=A.time[x.s]||(A.time[x.s]={n:0,ms:0});b.n+=x.mn;b.ms+=x.ms||0}A.swn+=x.sw||0}
   else{if(x.cf)add(A.conf,String(x.cf),1,x.ok?1:0);if(x.ms>0){const b=A.time[x.s]||(A.time[x.s]={n:0,ms:0});b.n++;b.ms+=x.ms}if(x.cf===3&&!x.ok)A.swn++}
  }
  return A})}

const topicRows=(d,{minN=3,from='',sub='All'}={})=>Object.values(aggregate(d,from).topic).filter(t=>t.n>=minN&&(sub==='All'||t.s===sub)).map(t=>({...t,acc:t.r/t.n})).sort((a,b)=>a.acc-b.acc||b.n-a.n);

const weekStart=ds=>{const dow=(new Date(ds+'T12:00:00').getDay()+6)%7;return G.shift(ds,-dow)};
function weekly(d,weeks=12,today=G.day()){
 const first=G.shift(weekStart(today),-7*(weeks-1)),W={};
 for(const[ds,v]of Object.entries(aggregate(d).day)){if(!ds||ds<first)continue;const k=weekStart(ds),b=W[k]||(W[k]=blank());b.n+=v.n;b.r+=v.r}
 const out=[];for(let i=0;i<weeks;i++){const k=G.shift(first,7*i),b=W[k]||blank();out.push({wk:k,n:b.n,r:b.r,acc:b.n?b.r/b.n:null})}
 return out}

const sureWrongSet=d=>G.memo(d,'sw',['hist'],()=>new Set(live(d,'hist').filter(x=>!x.sum&&x.cf===3&&!x.ok).map(x=>x.q)));
function sureWrong(d,limit=30){
 const seen=new Set(),out=[];
 for(const x of live(d,'hist').filter(x=>!x.sum&&x.cf===3&&!x.ok).slice().sort((a,b)=>G.tsv(b)-G.tsv(a))){if(seen.has(x.q))continue;seen.add(x.q);out.push(x);if(out.length>=limit)break}
 return out}
const calibration=d=>{const c=aggregate(d).conf;return[1,2,3].map(k=>({k,n:c[k]?.n||0,acc:c[k]?.n?c[k].r/c[k].n:null}))};
const overall=d=>{const A=aggregate(d);return{n:A.n,r:A.r,acc:A.n?A.r/A.n:null}};

function pickPractice(d,{mode='practice',sub='All',topic='',n=10,verifiedOnly=false,rng=Math.random}={}){
 const last=G.qlast(d),l=live(d,'qs').filter(q=>(sub==='All'||q.s===sub)&&(!topic||q.t===topic)&&(!verifiedOnly||G.isVer(q))),seen=q=>last.has(q.id);
 let pool;
 if(mode==='retry')pool=G.shuffle(l.filter(q=>last.get(q.id)?.ok===false),rng);
 else if(mode==='bm')pool=G.shuffle(l.filter(q=>q.bm),rng);
 else if(mode==='unseen')pool=G.shuffle(l.filter(q=>!seen(q)),rng);
 else if(mode==='sw'){const sw=sureWrongSet(d);pool=G.shuffle(l.filter(q=>sw.has(q.id)),rng)}
 else if(mode==='weak'){const w=new Set(topicRows(d,{minN:3,sub}).slice(0,8).map(t=>t.s+'\u0001'+t.t));pool=G.shuffle(l.filter(q=>w.has(q.s+'\u0001'+q.t)),rng)}
 else pool=[...G.shuffle(l.filter(q=>!seen(q)),rng),...G.shuffle(l.filter(seen),rng).sort((a,b)=>last.get(a.id).ts-last.get(b.id).ts)];   // unseen first, then least recently seen
 return pool.slice(0,n).map(q=>q.id)}

/* Fold attempts older than keepDays into one summary per day+subject+topic. Each question's latest attempt is always kept,
   so "last result" (mistakes, unseen, daily five) and every aggregate above remain exact. */
function compactHist(d,today,keepDays=120){
 const cut=G.shift(today,-keepDays),last=G.qlast(d),groups=new Map(),old=[];
 for(const x of live(d,'hist')){
  if(x.sum||!x.d||x.d>=cut)continue;
  const L=last.get(x.q);if(L&&L.ts===G.tsv(x))continue;
  old.push(x);const k=x.d+'|'+(x.s||'')+'|'+(x.t||''),g=groups.get(k)||groups.set(k,{d:x.d,s:x.s||'',t:x.t||'',n:0,r:0,sw:0,cn:{},ms:0,mn:0}).get(k);
  g.n++;if(x.ok)g.r++;if(x.cf){const c=g.cn[x.cf]||(g.cn[x.cf]=[0,0]);c[0]++;if(x.ok)c[1]++;if(x.cf===3&&!x.ok)g.sw++}
  if(x.ms>0){g.ms+=x.ms;g.mn++}
 }
 for(const[k,g]of groups){
  const id='hs'+G.h(k),e=d.hist[id];
  if(e&&!e._d&&e.sum){e.n+=g.n;e.r+=g.r;e.sw=(e.sw||0)+g.sw;e.ms=(e.ms||0)+g.ms;e.mn=(e.mn||0)+g.mn;for(const c in g.cn){const t=e.cn[c]||(e.cn[c]=[0,0]);t[0]+=g.cn[c][0];t[1]+=g.cn[c][1]}G.put(d,'hist',e)}
  else G.put(d,'hist',{id,q:'',ok:true,sum:1,...g});
 }
 for(const x of old)G.rm(d,'hist',x.id);
 return{removed:old.length,summaries:groups.size}}
const detailCount=d=>live(d,'hist').reduce((n,x)=>n+(x.sum?0:1),0);

Object.assign(G,{aggregate,topicRows,weekly,weekStart,sureWrongSet,sureWrong,calibration,overall,pickPractice,compactHist,detailCount});
if(typeof module!=='undefined')module.exports=G;
})(typeof module!=='undefined'?(require('./core.js'),require('./sched.js')):GM);
