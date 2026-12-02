const {execSync}=require('child_process'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');let bad=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)bad++};
const build=()=>execSync('node tools/build.js',{cwd:root}).toString().match(/built (\w{8})/)[1];
const a=build(),b=build();ok('same sources -> same hash ('+a+')',a===b);
const f=path.join(root,'app/styles.css'),o=fs.readFileSync(f,'utf8');fs.appendFileSync(f,'\n/*t*/');const c=build();fs.writeFileSync(f,o);
ok('changed file -> new hash',c!==a);const d=build();ok('restored -> original hash',d===a);
const dep=path.join(root,'deploy');let ph=0;for(const x of fs.readdirSync(dep))if(/\.(html|js|css)$/.test(x)&&/\{\{\w+\}\}/.test(fs.readFileSync(path.join(dep,x),'utf8')))ph++;
ok('no unreplaced {{placeholders}}',ph===0);ok('sw cache name matches hash',fs.readFileSync(path.join(dep,'sw.js'),'utf8').includes('gm62-'+a));
process.exit(bad?1:0)
