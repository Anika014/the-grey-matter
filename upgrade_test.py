"""Real upgrade path: V61 (with its own service worker + single-blob IndexedDB state) -> V62 on the SAME origin and browser profile.
Also: restoring a V61 backup file into V62. Simulated server only (localhost); no Supabase."""
import os,json,threading,http.server,socketserver,sys,time
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOTS={'dir':os.path.join(HERE,'v61')};PORT=8866
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=ROOTS['dir'],**k)
    def log_message(s,*a):pass
    def end_headers(s):s.send_header('Cache-Control','no-store');super().end_headers()
socketserver.TCPServer.allow_reuse_address=True;srv=socketserver.TCPServer(('',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://localhost:{PORT}/';R=[];errs=[]
def ok(n,c,d=''):R.append(bool(c));print(('PASS ' if c else 'FAIL ')+n,d if not c else '')
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None);ctx=br.new_context(viewport={'width':390,'height':800});ctx.route('**/cdn.jsdelivr.net/**',lambda r:r.abort());ctx.route('**/supabase.js',lambda r:r.abort())
    p=ctx.new_page();p.on('dialog',lambda d:d.accept());p.on('pageerror',lambda e:errs.append(str(e)))
    p.goto(URL);p.wait_for_selector('#nav button');p.evaluate("navigator.serviceWorker.ready.then(()=>1)");p.reload();p.wait_for_selector('#nav button');p.wait_for_timeout(500)
    ok('V61 running with its own service worker cache',p.evaluate("caches.keys().then(k=>k.join())")=='gm61-final-2' and p.evaluate("typeof __BUILD")=='undefined')
    # realistic V61 user state
    p.evaluate("""(()=>{
      for(let i=0;i<40;i++)put(db,'cards',{id:ids.card('ENT','q'+i),s:'ENT',t:'Ear',q:'V61 card '+i,a:'ans'+i,due:i%3?Date.now()+864e5*i:0,reps:i%5,iv:i,ef:2.3,fr:i%2?'2026-11-20':''});
      for(let i=0;i<30;i++)put(db,'qs',{id:ids.q('ENT','mq'+i),s:'ENT',t:'Ear',q:'V61 mcq '+i,o:['a','b','c','d'],a:i%4,e:'e',src:'QBank'});
      let q=Object.values(db.qs).filter(x=>!x._d);for(let i=0;i<20;i++)put(db,'hist',{q:q[i].id,ok:i%2===0,s:'ENT',t:'Ear',d:'2026-11-2'+(i%9),ts:1700000000000+i,why:i%2?'Forgot':''});
      let ls=Object.values(db.lec).filter(l=>l.s==='Surgery').slice(0,12);ls.forEach((l,i)=>{l.st[0]=true;l.rev=Date.now()-864e5*(i%4);l.u=Date.now()});
      put(db,'notes',{text:'my V61 note'});put(db,'sticky',{text:'sticky',col:1,pin:1});put(db,'letters',{title:'L',text:'t',date:'2027-01-01'});put(db,'diary',{title:'d',text:'t',date:'2026-11-01'});put(db,'tests',{date:'2026-11-06',score:410,max:800,right:1,wrong:0,skip:0,subs:{}});put(db,'marks',{name:'GT1',score:300,max:800,date:'2026-11-05'});
      GM.setKv(db,'profile',{name:'Asha',plate:'Dr. A',exam:'2027-03-01',hours:5,newCards:25,theme:'dark',tulips:true});put(db,'tasks',{name:'old target',date:'2026-11-30',done:false,cd:'',od:'',ls:'',lid:''});save();return flush()})()""")
    p.wait_for_timeout(600)
    pre=p.evaluate("(async()=>({cards:GM.live(db,'cards').length,qs:GM.live(db,'qs').length,hist:GM.live(db,'hist').length,done:GM.live(db,'lec').filter(l=>l.st[0]).length,lec:GM.live(db,'lec').length,tasks:GM.live(db,'tasks').length,notes:GM.live(db,'notes').length,main61:JSON.stringify((await G('state','main61')).db).length}))()")
    bk=p.evaluate("JSON.stringify({...db,_img:{}})");open('/tmp/v61_backup.json','w').write(bk)
    # "deploy" V62 to the same origin
    ROOTS['dir']=os.path.join(HERE,'..','deploy');p.reload();p.wait_for_timeout(1500)
    ok('old app is served from its cache, then offers the update',p.evaluate("typeof __BUILD")=='undefined' and p.locator('#upd').count()==1)
    p.click('#upd');p.wait_for_function("typeof __BUILD!=='undefined'",timeout=15000);p.wait_for_selector('#nav button');p.wait_for_timeout(1200)
    ok('V62 running; V61 cache replaced by exactly one V62 cache',p.evaluate("caches.keys().then(k=>k.length===1&&/^gm62-/.test(k[0]))"))
    post=p.evaluate("(async()=>({cards:GM.live(db,'cards').length,qs:GM.live(db,'qs').length,hist:GM.live(db,'hist').length,done:GM.live(db,'lec').filter(l=>l.st[0]).length,lec:GM.live(db,'lec').length,tasks:GM.live(db,'tasks').length,notes:GM.live(db,'notes').length,main61:JSON.stringify((await G('state','main61')).db).length,flag:!!(await G('state','store3')),theme:document.documentElement.dataset.t,name:P().name,hours:P().hours}))()")
    ok('every record carried over (cards, questions, history, progress, tasks, notes, profile)',all(post[k]==pre[k] for k in ['cards','qs','hist','done','lec','tasks','notes']) and post['name']=='Asha' and post['hours']==5 and post['theme']=='dark',(pre,post))
    ok('V61 snapshot left byte-for-byte intact for rollback',post['main61']==pre['main61'] and post['flag'])
    due=p.evaluate("GM.revDue(db).length");ok('V61 lectures with due revisions appear in the new Revise Now queue',due>=6,due)
    ok('legacy cards keep scheduling state (reps/iv/ease) and schedule with the new engine',p.evaluate("(()=>{let c=GM.live(db,'cards').find(x=>x.q==='V61 card 7');let n=GM.rate(c,2,Date.now(),GM.cfgOf(db));return c.reps===2&&n.iv>c.iv&&n.reps===3})()"))
    # restore a V61 backup file into V62 (idempotent merge)
    p.evaluate("A.go('settings')");p.set_input_files('#rsf','/tmp/v61_backup.json');p.wait_for_timeout(1500)
    after=p.evaluate("({cards:GM.live(db,'cards').length,qs:GM.live(db,'qs').length,hist:GM.live(db,'hist').length,tasks:GM.live(db,'tasks').length,notes:GM.live(db,'notes').length})")
    ok('restoring the V61 backup file merges without duplicates',after['cards']==pre['cards'] and after['qs']==pre['qs'] and after['hist']==pre['hist'] and after['notes']==pre['notes'],after)
    p.wait_for_timeout(3000)
    try:p.goto(URL)
    except Exception:p.wait_for_timeout(1500);p.goto(URL)
    p.wait_for_selector('#nav button');p.wait_for_timeout(800)
    ok('data survives a restart after the upgrade + restore',p.evaluate("GM.live(db,'cards').length")==pre['cards'] and p.evaluate("!!document.querySelector('.hero')"))
    ok('no page errors',not errs,errs[:3]);br.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
