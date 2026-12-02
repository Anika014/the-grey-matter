(globalThis.__B=globalThis.__B||[]).push('2db1d736');
/* IndexedDB persistence.
   - one object store per collection (c_<name>), keyed by record id; 'base' holds the sync base per record; 'state' small blobs.
   - writes are incremental: GM.onChange marks the touched records, flush() writes only those in one transaction.
   - 'state/main61' (the V61 single-blob snapshot) is never modified after upgrade, so V61 stays available for rollback. */
let idb;
const idbReq=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const G=(s,k)=>idbReq(idb.transaction(s).objectStore(s).get(k));
const Pt=(s,k,v)=>new Promise((a,b)=>{const t=idb.transaction(s,'readwrite');t.objectStore(s).put(v,k);t.oncomplete=a;t.onerror=()=>b(t.error);t.onabort=()=>b(t.error)});
const Store={
 VERSION:3,dirty:new Map(),dirtyBase:new Set(),
 stores:()=>['state','recovery','blobs','base',...GM.COLS.map(c=>'c_'+c)],
 async open(){
  idb=await new Promise((a,b)=>{const r=indexedDB.open('GreyMatter55',Store.VERSION);
   r.onupgradeneeded=()=>{for(const s of Store.stores())if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s)};
   r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error);r.onblocked=()=>b(Error('Close other tabs of this app and retry'))});
  idb.onversionchange=()=>idb.close();return idb},
 attach(getDb){GM.onChange((d,c,id)=>{if(d===getDb())Store.mark(c,id)})},
 mark(c,id){if(id===undefined){this.dirty.set(c,'all');return}let s=this.dirty.get(c);if(s==='all')return;if(!s)this.dirty.set(c,s=new Set());s.add(id)},
 trackBase(o){return new Proxy(o,{set(t,k,v){t[k]=v;Store.dirtyBase.add(k);return true},deleteProperty(t,k){delete t[k];Store.dirtyBase.add(k);return true}})},
 async loadAll(){const d=GM.empty();for(const c of GM.COLS){for(const r of await idbReq(idb.transaction('c_'+c).objectStore('c_'+c).getAll()))d[c][r.id]=r}
  GM.COLS.forEach(c=>GM.mark(d,c));return d},
 async loadBase(){const st=idb.transaction('base').objectStore('base'),[k,v]=await Promise.all([idbReq(st.getAllKeys()),idbReq(st.getAll())]),o={};k.forEach((x,i)=>o[x]=v[i]);return o},
 async writeAll(d,meta){
  for(const c of GM.COLS){await new Promise((ok,bad)=>{const tx=idb.transaction('c_'+c,'readwrite'),st=tx.objectStore('c_'+c);st.clear();for(const id in d[c])st.put(d[c][id],id);tx.oncomplete=ok;tx.onerror=tx.onabort=()=>bad(tx.error)})}
  await new Promise((ok,bad)=>{const tx=idb.transaction('base','readwrite'),st=tx.objectStore('base');st.clear();for(const k in meta.base)st.put(meta.base[k],k);tx.oncomplete=ok;tx.onerror=tx.onabort=()=>bad(tx.error)})},
 async flush(d,meta,lastBackup){
  const dirty=this.dirty,dbase=this.dirtyBase;this.dirty=new Map();this.dirtyBase=new Set();
  const names=[...dirty.keys()].map(c=>'c_'+c);if(dbase.size)names.push('base');names.push('state');
  try{await new Promise((ok,bad)=>{
   const tx=idb.transaction(names,'readwrite');tx.oncomplete=ok;tx.onerror=tx.onabort=()=>bad(tx.error||Error('transaction aborted'));
   for(const[c,v]of dirty){const st=tx.objectStore('c_'+c);if(v==='all'){st.clear();for(const id in d[c])st.put(d[c][id],id)}else for(const id of v){const r=d[c][id];if(r)st.put(r,id);else st.delete(id)}}
   if(dbase.size){const bs=tx.objectStore('base');for(const k of dbase){const v=meta.base[k];if(v===undefined)bs.delete(k);else bs.put(v,k)}}
   const{base,...m}=meta;tx.objectStore('state').put({meta:m,lastBackup},'meta62');
  })}catch(e){for(const[c,v]of dirty){if(v==='all')this.dirty.set(c,'all');else v.forEach(id=>this.mark(c,id))}dbase.forEach(k=>this.dirtyBase.add(k));throw e}},
 stats(){return{dirty:[...this.dirty.values()].reduce((n,v)=>n+(v==='all'?1e6:v.size),0),dirtyBase:this.dirtyBase.size}}
};
