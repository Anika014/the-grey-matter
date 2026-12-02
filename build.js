#!/usr/bin/env node
/* Build: app/ -> deploy/.  Version = hash of every shipped file; it is stamped into index.html (?v= on every asset),
   each script (mixed-version guard) and sw.js (cache name + precache list). Same sources => same build, any change => new cache. */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),src=path.join(root,'app'),out=path.join(root,'deploy');
const JS=['core','sched','stats','plan','importers','store','ui-base','pages-today','pages-study','pages-more','actions-core','actions-study','sync','boot'].map(n=>n+'.js');
const STATIC=['inventory.json','wallpaper.jpg','manifest.webmanifest','icon-192.png','icon-512.png'];
const TEXT=['index.html','styles.css','sw.js',...JS];
const read=f=>fs.readFileSync(path.join(src,f));
const h=crypto.createHash('sha256');for(const f of[...TEXT,...STATIC].sort()){h.update(f);h.update(read(f))}
const V=h.digest('hex').slice(0,8);
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const ESSENTIAL=['./','index.html','styles.css?v='+V,...JS.map(f=>f+'?v='+V),'inventory.json?v='+V,'wallpaper.jpg','manifest.webmanifest','icon-192.png','icon-512.png'];
for(const f of TEXT){let t=read(f).toString();
 t=t.replace(/\{\{V\}\}/g,V).replace('{{SCRIPTS}}',JS.map(j=>`<script src="${j}?v=${V}"></script>`).join('\n')).replace('{{ESSENTIAL}}',JSON.stringify(ESSENTIAL));
 if(/\{\{[A-Z]+\}\}/.test(t))throw Error('unreplaced placeholder in '+f);fs.writeFileSync(path.join(out,f),t)}
for(const f of STATIC)fs.copyFileSync(path.join(src,f),path.join(out,f));
console.log('built',V,fs.readdirSync(out).length,'files ->',out);
