(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Whole-preparation planner: lectures (core planner) + revision queue + QBank + mocks, with preparation phases. */
(function(G){
const RANK={mock:0,rev:1,rvs:2,qb:3,lec:4};
/* o: subjects, cap, speed, extra, start, end, rest[], catchup[], blocks[] (+ phase blocks with mode)
      revMin (minutes/day for the revision queue), qbQ (questions/day), mockDays[] (weekdays), mockQ (mock size) */
function planAll(d,o){
 const subj=o.subjects.length?o.subjects:['General'],extra=[],cfg={revMin:o.revMin??30,qbQ:o.qbQ??20,mockDays:o.mockDays||[],mockQ:o.mockQ||200};
 let rot=0;const nextSub=()=>subj[rot++%subj.length];
 const add=(date,name,pm,k,ls='')=>extra.push({name,date,done:false,cd:'',od:'',ls,lid:'',pm,k});
 const dayIdx=date=>Math.round((Date.parse(date)-Date.parse(o.start))/864e5);
 const day=({date,wd,cap,mode})=>{
  let used=0;const take=m=>{m=Math.min(Math.round(m),cap-used);if(m<10)return 0;used+=m;return m};
  const revQ=m=>{const t=take(m??cfg.revMin);if(t)add(date,'Revision queue · Revise Now',t,'rev')};
  const qb=(m)=>{const t=Math.min(m,cap-used),n=Math.min(cfg.qbQ*(mode==='qbank'?3:1),Math.floor(t/1.5));if(n>=5){const s=nextSub();take(n*1.5);add(date,`QBank · ${s} · ${n} questions`,Math.round(n*1.5),'qb',s)}};
  const mock=()=>{const n=Math.min(cfg.mockQ,Math.floor((cap-45)/1.05));if(n<20)return false;const t=take(n*1.05);add(date,`Mock test · ${n} questions (+4/−1)`,t,'mock');const a=take(60);if(a)add(date,'Review mock mistakes',a,'mock');return true};
  const mockToday=mode==='mocks'?(cfg.mockDays.length?cfg.mockDays.includes(wd):dayIdx(date)%2===0):cfg.mockDays.includes(wd);
  if(mockToday&&mock())return used;
  if(mode==='revision'){revQ(Math.max(cfg.revMin,45));qb(cap*.25);while(cap-used>=45){const s=nextSub(),t=take(60);if(!t)break;add(date,`Revise · ${s}`,t,'rvs',s)}return cap}
  if(mode==='qbank'){revQ(Math.min(cfg.revMin,30));qb(cap-used);return cap}
  if(mode==='mocks'){revQ();return cap}                                   // non-mock day of a mock phase: revise, no new lectures
  revQ();if(cfg.qbQ>0)qb(cfg.qbQ*1.5);return used};
 const res=G.planner(d,{...o,untilEnd:true,day});
 const tasks=[...res.tasks.map(t=>({...t,k:'lec'})),...extra].map((t,i)=>({t,i})).sort((a,b)=>a.t.date.localeCompare(b.t.date)||RANK[a.t.k]-RANK[b.t.k]||a.i-b.i).map(x=>x.t);
 const counts={};tasks.forEach(t=>counts[t.k]=(counts[t.k]||0)+1);
 return{tasks,missed:res.missed,counts}}
Object.assign(G,{planAll});
if(typeof module!=='undefined')module.exports=G;
})(typeof module!=='undefined'?(require('./core.js'),require('./sched.js')):GM);
