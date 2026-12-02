(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* Supabase: incremental pull by cursor, 3-way reconcile, batched push through the existing gm_push RPC (schema unchanged). */
function mkClient(){if(!client&&window.supabase)try{client=supabase.createClient('https://ajibgvxeqscsxatsmgsp.supabase.co','sb_publishable_vvsO00vfJDhT_gfZQaJ0gw_86j8Htbu')}catch{}return client}
async function sync(force){
 if(!user||!client||S.busy||!navigator.onLine||(!force&&document.hidden))return;
 if(meta.owner&&meta.owner!==user.id){S.err='This device holds another account’s data';return}
 meta.owner=user.id;S.busy=1;S.err='';
 try{
  const rows=[];let cur=Math.max(0,(meta.seq||0)-100);
  for(;;){const r=await client.from('gm_records').select('collection,record_id,payload,version,seq').gt('seq',cur).order('seq').limit(1000);if(r.error)throw r.error;rows.push(...r.data.map(x=>({c:x.collection,i:x.record_id,p:x.payload,v:x.version,t:+x.seq})));if(r.data.length<1000)break;cur=+r.data.at(-1).seq}
  const res=GM.reconcile(db,meta.base,rows,new Set(Object.keys(meta.conf)));
  res.apply.forEach(r=>GM.applyRow(db,r));res.conf.forEach(c=>meta.conf[c.k]=c);
  if(rows.length)meta.seq=rows.reduce((m,r)=>r.t>m?r.t:m,meta.seq||0);
  for(let i=0;i<res.push.length;i+=200){
   const b=structuredClone(res.push.slice(i,i+200)),r=await client.rpc('gm_push',{rows:b});if(r.error)throw r.error;
   for(const o of r.data.ok){const rec=b.find(x=>x.c===o.c&&x.i===o.i).p;meta.base[GM.K(o.c,o.i)]={v:o.v,h:GM.hr(rec),u:rec.u}}
   for(const c of r.data.conf)meta.conf[GM.K(c.c,c.i)]={k:GM.K(c.c,c.i),c:c.c,i:c.i,remote:c.p,v:c.v}}
  await imgSync();meta.last=Date.now();
 }catch(e){S.err=e.message||String(e)}
 finally{S.busy=0;flush();if(['today','settings'].includes(S.page)&&!document.getElementById('dlg'))render()}}
setInterval(()=>sync(),90000);addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else sync()});addEventListener('pagehide',flush);

/* one-time, non-destructive import of the pre-V61 cloud tables */
A.legacy=async function(){
 if(!user)return toast('Sign in first');let old={},o2={};
 const a=await client.from('grey_matter_data').select('*');
 if(a.data?.length){const row=[...a.data].sort((x,y)=>String(y.updated_at||'').localeCompare(String(x.updated_at||'')))[0];if(row.data&&typeof row.data==='object')old=row.data}
 if(a.error)return toast('Legacy data read failed: '+a.error.message);
 const b=await client.from('grey_matter_records').select('*').limit(1000);
 if(b.error)return toast('Legacy records read failed: '+b.error.message);
 if(b.data?.length===1000)return toast('Legacy records may be truncated. Restore your exported V60 backup instead.');
 for(const r of b.data||[]){if(r.deleted)continue;const p=r.payload;if(r.collection==='@settings')o2[r.record_id]=p;else if(p!==undefined&&p!==null){if(p&&typeof p==='object')delete p._syncId;(o2[r.collection]||=[]).push(p)}}
 for(const k of['cards','questions','tasks']){old[k]||=[];o2[k]||=[]}
 const m1=GM.migrate(old),m2=GM.migrate({...o2,modules:old.modules||{}});
 if(!GM.validBackup(old)||!(a.data?.length||(b.data||[]).length))return toast('No legacy cloud data found');
 await snap('Before legacy import');const r1=GM.mergeBackup(db,m1),r2=GM.mergeBackup(db,m2);save();render();
 toast('Legacy import: '+(r1.n+r2.n)+' records merged, '+(r1.bad.length+r2.bad.length)+' skipped. Old tables untouched.')};
