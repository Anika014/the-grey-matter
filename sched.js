(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Scheduling: flashcards (learning steps, local-day boundaries, ease recovery, leeches), revision queue, shuffling, mock allocation. */
(function(G){
const isVer=q=>!!q.ver||/verified by me/i.test(q.src||'');
const DAY=864e5,LEARN=[1,10],RELEARN=[10],LEECH=8;
const sod=t=>{const x=new Date(t);x.setHours(0,0,0,0);return x.getTime()};                 // local midnight
const addDays=(t,n)=>{const x=new Date(sod(t));x.setDate(x.getDate()+n);return x.getTime()}; // DST-safe
const steps=(v,def)=>v===undefined||v===null?def:String(v).split(/[\s,]+/).map(Number).filter(x=>x>0);
const cfgOf=d=>{const p=G.kv(d,'profile',{});return{learn:steps(p.steps,LEARN),relearn:steps(p.relearn,RELEARN),leech:+p.leech||LEECH}};
const fmt=ms=>ms<6e4?'<1m':ms<36e5?Math.round(ms/6e4)+'m':ms<DAY?Math.round(ms/36e5)+'h':Math.round(ms/DAY)+'d';

/* rating i: 0 Again, 1 Hard, 2 Good, 3 Easy. Learning cards move through minute steps; reviews are scheduled
   for the start of a local day, so a card rated at 11 pm is available the next morning. */
function rate(c,i,now=Date.now(),cf={learn:LEARN,relearn:RELEARN,leech:LEECH}){
 const n={...c};n.fr=c.fr||G.day(now);
 let ef=c.ef||2.5,iv=c.iv||0,reps=c.reps||0,lp=c.lp||0,due;
 const inLearn=c.ls!=null,isNew=!inLearn&&reps===0;
 if(inLearn||isNew){
  const relearn=!!c.rl,st=relearn?cf.relearn:cf.learn;let idx=inLearn?c.ls:0;
  if(i===0)idx=0;else if(i===2)idx++;
  let grad=i===3||(st.length&&idx>=st.length)||(!st.length&&i>0);
  if(!st.length&&i===0){n.ls=0;n.rl=c.rl||0;due=now+6e4}            // no steps configured: retry in a minute
  else if(grad){
   delete n.ls;n.rl=0;
   if(relearn){iv=Math.max(1,iv);if(i===3)iv=Math.max(iv+1,Math.round(iv*1.3))}else{reps=1;iv=i===3?4:1}
   due=addDays(now,iv);
  }else{n.ls=idx;n.rl=c.rl||0;due=now+(i===1?Math.max(1,Math.round(st[idx]*1.5)):st[idx])*6e4}
 }else{
  if(i===0){
   lp++;ef=Math.max(1.3,ef-.2);iv=Math.max(1,Math.round(iv*.4));
   if(cf.relearn.length){n.ls=0;n.rl=1;due=now+cf.relearn[0]*6e4}else due=addDays(now,iv);
   if(lp>=cf.leech){n.leech=1;n.susp=1}
  }else{
   if(i===1){ef=Math.max(1.3,ef-.15);iv=Math.max(iv+1,Math.round(iv*1.2))}
   else if(i===2){iv=Math.max(iv+1,Math.round(iv*ef));if(ef<2.5)ef=Math.min(2.5,ef+.05)}      // ease recovery
   else{iv=Math.max(iv+2,Math.round(iv*ef*1.3));ef=Math.min(3.5,ef+.15)}
   reps++;due=addDays(now,iv);
  }
 }
 return{...n,ef:Math.round(ef*100)/100,iv,reps,lp,due}}
const preview=(c,now,cf)=>[0,1,2,3].map(i=>fmt(rate(c,i,now,cf).due-now));

function dueCards(d,now,today,f=()=>true){
 const cs=G.live(d,'cards'),cap=Math.max(0,Number(G.kv(d,'profile',{}).newCards??20)),left=Math.max(0,cap-cs.filter(c=>c.fr===today).length);
 const ok=c=>!c.susp&&f(c),learning=c=>c.ls!=null?0:1;
 return[...cs.filter(c=>ok(c)&&c.due<=now&&(c.fr||c.reps)).sort((a,b)=>learning(a)-learning(b)||a.due-b.due),
        ...cs.filter(c=>ok(c)&&c.due<=now&&!c.fr&&!c.reps).slice(0,left)]}

/* ---- revision queue: watched lecture -> 1, 3, 7, 14, 30 (then 60, 90, 180) days ---- */
const onWatched=(l,now=Date.now())=>{if(!l.rev)l.rev=addDays(now,1);return l};
function revDue(d,now=Date.now(),sub='All'){
 const tmr=addDays(now,1);
 return G.live(d,'lec').filter(l=>l.st[0]&&l.rev&&l.rev<tmr&&(sub==='All'||l.s===sub))
  .map(l=>({l,od:Math.max(0,Math.round((sod(now)-sod(l.rev))/DAY)),n:(l.ri||0)+1}))
  .sort((a,b)=>b.od-a.od||a.l.rev-b.l.rev||a.l.ix-b.l.ix)}
function completeRevision(l,now=Date.now(),how='ok'){
 const n={...l,st:l.st.slice()},ri=l.ri||0;n.rh=[...(l.rh||[]),[G.day(now),how[0]]].slice(-30);
 if(how==='defer'){n.rev=addDays(now,1);return n}
 if(how==='weak'){n.ri=Math.max(0,ri-1);n.rev=addDays(now,1);return n}
 n.ri=ri+1;if(n.ri>=1)n.st[3]=true;if(n.ri>=3)n.st[4]=true;if(n.ri>=5)n.st[5]=true;
 n.rev=n.pat==='Once'?0:addDays(now,n.pat==='Weekly'?7:G.REV[Math.min(n.ri,G.REV.length-1)]);
 return n}
const revUpcoming=(d,now=Date.now(),days=7)=>{const a=addDays(now,1),b=addDays(now,days+1);return G.live(d,'lec').filter(l=>l.st[0]&&l.rev>=a&&l.rev<b).length};

/* ---- Fisher–Yates ---- */
function shuffle(a,rng=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* Largest-remainder allocation of n questions across subjects by weight, capped by availability. Zero-weight subjects get none. */
function allocate(n,weights,avail){
 const subs=Object.keys(avail).filter(s=>avail[s]>0),res={};subs.forEach(s=>res[s]=0);
 n=Math.min(n,subs.reduce((x,s)=>x+avail[s],0));let act=subs.slice();
 const sum=()=>subs.reduce((x,s)=>x+res[s],0);
 while(sum()<n&&act.length){
  const rem=n-sum(),w=s=>Math.max(0,+weights[s]||0);let W=act.reduce((x,s)=>x+w(s),0);if(W<=0)return res;
  const q=act.map(s=>{const x=rem*w(s)/W,f=Math.floor(x+1e-9);return{s,f,fr:x-f,k:Math.min(f,avail[s]-res[s])}});
  q.forEach(o=>res[o.s]+=o.k);let left=n-sum();
  for(const o of q.slice().sort((a,b)=>b.fr-a.fr||a.s.localeCompare(b.s))){if(left<=0)break;if(res[o.s]<avail[o.s]){res[o.s]++;left--}}
  act=act.filter(s=>res[s]<avail[s]);
 }
 return res}

function pickMock(d,{n=200,weights={},verifiedOnly=false,unseenFirst=true,rng=Math.random}={}){
 const last=G.qlast(d),by={};
 for(const q of G.live(d,'qs'))if(!verifiedOnly||G.isVer(q))(by[q.s]||=[]).push(q);
 const avail={};for(const s in by)avail[s]=by[s].length;
 const alloc=allocate(n,weights,avail),ids=[];
 for(const s in alloc){
  const un=shuffle(by[s].filter(q=>!last.has(q.id)),rng),sn=shuffle(by[s].filter(q=>last.has(q.id)),rng).sort((a,b)=>last.get(a.id).ts-last.get(b.id).ts);
  ids.push(...(unseenFirst?[...un,...sn]:shuffle(by[s],rng)).slice(0,alloc[s]).map(q=>q.id));
 }
 return{ids:shuffle(ids,rng),alloc,avail}}
const mockWeights=(d,mode,subs)=>{const w={};if(mode==='custom'){const k=G.kv(d,'mockw',{});for(const s of subs)w[s]=+k[s]||0}
 else if(mode==='bank'){for(const s of subs)w[s]=G.live(d,'qs').filter(q=>q.s===s).length}else for(const s of subs)w[s]=1;return w};

Object.assign(G,{isVer,DAY,sod,addDays,cfgOf,rate,preview,dueCards,onWatched,revDue,completeRevision,revUpcoming,shuffle,allocate,pickMock,mockWeights,fmtIn:fmt});
if(typeof module!=='undefined')module.exports=G;
})(typeof module!=='undefined'?require('./core.js'):GM);
