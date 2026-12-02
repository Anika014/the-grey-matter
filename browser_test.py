"""Real-Chromium tests: legacy migration, all pages, offline start, two-device sync against a mock Supabase, uploads, conflicts."""
import os,json,threading,http.server,socketserver,functools,time,sys,os,base64,io
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','deploy');PORT=8765;URL=f'http://localhost:{PORT}/'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
socketserver.TCPServer.allow_reuse_address=True
srv=socketserver.TCPServer(('',PORT),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
SV={'rec':{},'seq':0,'files':{},'fail_up':0,'legacy_data':[],'legacy_recs':[]}
def push(rows):
    ok=[];cf=[]
    for r in rows:
        k=(r['c'],r['i']);cur=SV['rec'].get(k)
        def w(v):
            SV['seq']+=1;SV['rec'][k]={'collection':r['c'],'record_id':r['i'],'payload':r['p'],'version':v,'seq':SV['seq']};ok.append({'c':r['c'],'i':r['i'],'v':v})
        if r['bv']==0 and not cur:w(1)
        elif not cur:cf.append({'c':r['c'],'i':r['i'],'p':{},'v':0})
        elif cur['version']==r['bv']:w(r['bv']+1)
        elif cur['payload']==r['p']:ok.append({'c':r['c'],'i':r['i'],'v':cur['version']})
        else:cf.append({'c':r['c'],'i':r['i'],'p':cur['payload'],'v':cur['version']})
    return {'ok':ok,'conf':cf}
def call(s):
    m,a=json.loads(s)
    if m=='select':
        t=a['t']
        if t=='grey_matter_data':return json.dumps({'data':SV['legacy_data'],'error':None})
        if t=='grey_matter_records':return json.dumps({'data':SV['legacy_recs'],'error':None})
        rows=sorted([v for v in SV['rec'].values() if v['seq']>(a['gt'] or 0)],key=lambda x:x['seq'])[:a['lim']]
        return json.dumps({'data':rows,'error':None})
    if m=='rpc':return json.dumps({'data':push(a['rows']),'error':None})
    if m=='up':
        if SV['fail_up']:SV['fail_up']-=1;return json.dumps({'error':{'message':'network down'}})
        if a['p'] in SV['files']:return json.dumps({'error':{'message':'The resource already exists'}})
        SV['files'][a['p']]=a['data'];return json.dumps({'error':None})
    if m=='down':return json.dumps({'data':SV['files'].get(a['p']),'error':None if a['p'] in SV['files'] else {'message':'nf'}})
MOCK="""window.supabase={createClient:()=>{const call=(m,a)=>window.gmCall(JSON.stringify([m,a])).then(JSON.parse);const q=t=>{let st={t,gt:0,lim:1000};const o={select(){return o},gt(k,v){st.gt=v;return o},order(){return o},limit(n){st.lim=n;return o},then(a,b){call('select',st).then(a,b)}};return o};
const b64=b=>new Promise(r=>{let f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
return{auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'a@b.c'}}}}),signOut:async()=>({}),signInWithPassword:async()=>({data:{user:{id:'u1',email:'a@b.c'}}})},from:q,rpc:(n,a)=>call('rpc',a),storage:{from:()=>({upload:async(p,b)=>call('up',{p,data:await b64(b)}),download:async p=>{let r=await call('down',{p});return r.error?r:{data:await (await fetch(r.data)).blob()}},remove:async()=>({})})}}}};"""
LEGACY={'cards':[{'id':1,'s':'ENT','t':'Ear','q':'Which nerve supplies the stapedius?','a':'Facial','due':0,'level':3,'interval':4}],'questions':[{'id':.5,'s':'ENT','q':'Q?','o':['a','b','c','d'],'a':1,'e':'x'}],'bookmarks':[.5],'history':[{'q':'Q?','s':'ENT','ok':False,'d':'2026-11-01','reason':'Forgot'}],'tasks':[{'name':'ENT · Anatomy','date':'2026-11-02','done':True,'lectureSubject':'ENT','lectureTitle':'x'}],'studyLog':[{'date':'2026-11-01','text':'a'}],'modules':{'ENT':[{'n':'Legacy chapter','done':True,'steps':[True,True,False,False,False,False],'minutes':0}]},'notes':[{'text':'old note'}],'sticky':[{'text':'old sticky'}],'letters':[{'title':'L','text':'t','date':'2027-01-01'}],'clinical':[{'title':'c','text':'t','date':'2026-11-01'}],'sessions':[{'d':'2026-11-01','m':25}],'marks':[{'name':'GT1','score':300,'max':800,'date':'2026-11-05'}],'events':[{'title':'Exam','date':'2027-03-01'}],'examResults':[{'date':'2026-11-06','score':410,'max':800,'right':1,'wrong':0,'skip':0,'subs':{}}]}
R=[];errs=[]
def ok(n,c,d=''):R.append((n,bool(c)));print(('PASS ' if c else 'FAIL ')+n,d)
def dev(br,legacy=None,sess=True):
    ctx=br.new_context(viewport={'width':390,'height':800});ctx.expose_function('gmCall',call)
    if sess:ctx.route('**/supabase.js',lambda r:r.fulfill(body=MOCK,content_type='application/javascript'))
    else:ctx.route('**/supabase.js',lambda r:r.abort());ctx.route('**/cdn.jsdelivr.net/**',lambda r:r.abort())
    p=ctx.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    if legacy:
        p.goto(URL+'manifest.webmanifest');p.evaluate("""l=>new Promise((a,b)=>{let r=indexedDB.open('GreyMatter55',1);r.onupgradeneeded=()=>{r.result.createObjectStore('state');r.result.createObjectStore('recovery')};r.onsuccess=()=>{let t=r.result.transaction('state','readwrite');t.objectStore('state').put({db:l,meta:{},lastBackup:0},'main');t.oncomplete=()=>{r.result.close();a()}}})""",legacy)
    p.goto(URL);p.wait_for_selector('#nav button');return ctx,p
def wait(f,t=15):
    s=time.time()
    while time.time()-s<t:
        if f():return True
        time.sleep(.2)
    return False
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    # --- legacy migration + UI
    ca,A=dev(br,LEGACY)
    ok('boots with legacy data',A.inner_text('#app').find('cards due')>=0)
    st=A.evaluate("(async()=>{let g=(s,k)=>new Promise(r=>{let q=idb.transaction(s).objectStore(s).get(k);q.onsuccess=()=>r(q.result)});let m=await g('state','main'),n=await g('state','main61'),p=await g('recovery','premigration');return{old:!!m&&m.db.cards.length===1,n:!!n,pre:!!p,cards:GM.live(db,'cards').length,card:GM.live(db,'cards')[0].reps,lec:GM.live(db,'lec').length,notes:GM.live(db,'notes').length,stk:GM.live(db,'sticky').length,let:GM.live(db,'letters').length,dia:GM.live(db,'diary').length,tests:GM.live(db,'tests').length,marks:GM.live(db,'marks').length,ev:GM.live(db,'misc').length,bm:GM.live(db,'qs')[0].bm}})()")
    ok('old state kept + premigration snapshot',st['old'] and st['n'] and st['pre'],st)
    ok('legacy content migrated',st['cards']==1 and st['card']==3 and st['notes']==1 and st['stk']==1 and st['let']==1 and st['dia']==1 and st['tests']==1 and st['marks']==1 and st['bm']==1 and st['lec']==346,st)
    pages=['today','lib','recall','practice','more','plan','audit','me','diary','search','settings','manage']
    for pg in pages:
        A.evaluate(f"A.go('{pg}')");A.wait_for_timeout(80)
    A.evaluate("A.go('lib');A.open('ENT')");A.wait_for_timeout(80)
    ok('all pages render without errors',not errs,errs[:3])
    m=A.evaluate("""()=>{let bad=[];document.querySelectorAll('input:not([type=checkbox]):not([type=range]):not([type=file]),select,textarea').forEach(e=>{if(parseFloat(getComputedStyle(e).fontSize)<16)bad.push('font')});document.querySelectorAll('button').forEach(e=>{if(e.offsetParent&&e.getBoundingClientRect().height<43.5)bad.push('h:'+e.textContent.slice(0,10))});return bad}""")
    ok('16px inputs and ~44px buttons',not m,m[:5])
    A.evaluate("A.go('settings')");A.evaluate("document.documentElement.dataset.t='dark'");bg=A.evaluate("getComputedStyle(document.body).backgroundColor");ok('dark mode applies',bg!='rgb(245, 239, 231)',bg);A.evaluate("document.documentElement.dataset.t='light'")
    # --- pattern wallpaper
    A.evaluate("A.wp('pat:Hearts')");ok('pattern background',A.evaluate("getComputedStyle(document.body).getPropertyValue('--wp')").startswith('url("data:image/svg'))
    A.evaluate("A.wp('default')");ok('embroidered wallpaper default',A.evaluate("getComputedStyle(document.body).getPropertyValue('--wp')").strip()=='url(wallpaper.jpg)')
    # --- images
    try:
        from PIL import Image;import random
        im=Image.new('RGB',(3200,2400));px=im.load()
        random.seed(1);im.putdata([(random.randrange(256),random.randrange(256),random.randrange(256)) for _ in range(3200*2400)])
        ex=Image.Exif();ex[0x010F]='SecretCam';ex[0x8825]={1:'N',2:(12,0,0)};b=io.BytesIO();im.save(b,'JPEG',quality=95,exif=ex);open('/tmp/big.jpg','wb').write(b.getvalue())
        A.evaluate("A.go('recall');A.addCard()");A.fill('#f_q','Spot diagnosis?');A.fill('#f_a','Cholesteatoma');A.set_input_files('#f_imgf','/tmp/big.jpg');A.wait_for_selector('#f_img img');A.click('form button[type=submit]')
        info=A.evaluate("""(async()=>{let c=GM.live(db,'cards').find(x=>x.q==='Spot diagnosis?'),id=c.img[0],b=await G('blobs',id),u=new Uint8Array(await b.arrayBuffer());let s=new TextDecoder('latin1').decode(u.slice(0,4000));return{size:b.size,exif:s.includes('Exif')||s.includes('SecretCam'),type:b.type,up:meta.upq.includes(id),id}})()""")
        ok('image JPEG ≤3MB, EXIF stripped',info['size']<=3145728 and not info['exif'] and info['type']=='image/jpeg',info)
    except ImportError:ok('image test (PIL missing)',False)
    A.wait_for_timeout(700);A.evaluate("navigator.serviceWorker.ready.then(()=>1)");A.reload();A.wait_for_selector('#nav button');A.wait_for_timeout(800)
    # --- two-device sync
    ok('device A pushed to mock server',wait(lambda:len(SV['rec'])>300),len(SV['rec']))
    cb,B=dev(br)
    ok('device B pulled without duplicate lectures',wait(lambda:B.evaluate("GM.live(db,'lec').length")>=346) and B.evaluate("GM.live(db,'lec').length")==346 and sum(1 for k in SV['rec'] if k[0]=='lec')==346,B.evaluate("GM.live(db,'lec').length"))
    A.evaluate("sync(1)");A.wait_for_timeout(1500)
    def bsync():
        B.evaluate("sync(1)");B.wait_for_timeout(500);return B.evaluate("GM.live(db,'notes').length")==1 and B.evaluate("GM.live(db,'cards').length")>=2
    ok('B received legacy cards/notes/images',wait(bsync))
    lid=A.evaluate("GM.live(db,'lec').find(x=>x.s==='Surgery').id")
    A.evaluate(f"touch('lec','{lid}',r=>r.res='from A');save()");B.evaluate(f"touch('lec','{lid}',r=>r.res='from B');save()")
    A.evaluate("sync(1)");A.wait_for_timeout(700);B.evaluate("sync(1)");B.wait_for_timeout(900)
    ok('simultaneous edit raises conflict',B.evaluate("Object.keys(meta.conf).length")==1 or A.evaluate("Object.keys(meta.conf).length")==1)
    X=B if B.evaluate("Object.keys(meta.conf).length") else A
    X.evaluate("A.go('settings')");ok('conflict UI shown',X.inner_text('#app').find('conflicts')>=0)
    X.evaluate("A.theirs(Object.keys(meta.conf)[0])");X.evaluate("sync(1)");A.evaluate("sync(1)");B.evaluate("sync(1)");A.wait_for_timeout(800)
    ok('conflict resolved & converged',A.evaluate(f"db.lec['{lid}'].res")==B.evaluate(f"db.lec['{lid}'].res") and not A.evaluate("Object.keys(meta.conf).length") and not B.evaluate("Object.keys(meta.conf).length"))
    # interrupted upload
    SV['fail_up']=5;A.evaluate("A.go('recall');A.addCard()");A.fill('#f_q','Second image card');A.fill('#f_a','x');A.set_input_files('#f_imgf','/tmp/big.jpg');A.wait_for_selector('#f_img img');A.click('form button[type=submit]');A.evaluate("sync(1)");A.wait_for_timeout(800)
    n1=A.evaluate("meta.upq.length");print('  dbg files',list(SV['files']),'upq',A.evaluate("meta.upq"),'err',A.evaluate("S.err"));ok('failed upload stays queued',n1>=1,n1)
    SV['fail_up']=0;A.evaluate("sync(1)");A.wait_for_timeout(1200);print('  dbg files',list(SV['files']),'upq',A.evaluate("meta.upq"),'err',A.evaluate("S.err"));ok('queue drains after reconnect',A.evaluate("meta.upq.length")==0 and len(SV['files'])>=2,len(SV['files']))
    B.evaluate("sync(1)");B.wait_for_timeout(800)
    got=B.evaluate("""(async()=>{let c=GM.live(db,'cards').find(x=>x.q==='Spot diagnosis?');if(!c)return 0;return (await imgUrl(c.img[0])).length>0})()""");ok('device B downloads & caches image',got)
    cb.set_offline(True);B.evaluate("urls={}");got=B.evaluate("""(async()=>{let c=GM.live(db,'cards').find(x=>x.q==='Spot diagnosis?');return (await imgUrl(c.img[0])).length>0})()""");ok('cached image viewable offline',got);cb.set_offline(False)
    # account isolation
    B.evaluate("meta.owner='someone-else'");B.evaluate("sync(1)");ok('other-account data blocked',B.evaluate("S.err").find('another account')>=0)
    # backup round trip with images
    A.evaluate("window.__d=null");bk=A.evaluate("""(async()=>{let o={...db,_img:{}};for(let i of live(db,'imgs')){let b=await G('blobs',i.id);if(b)o._img[i.id]=await new Promise(r=>{let f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}return JSON.stringify(o)})()""")
    ok('backup includes images',len(json.loads(bk)['_img'])>=2)
    cc,C=dev(br,None,sess=False);open('/tmp/bk.json','w').write(bk);C.evaluate("A.go('settings')");C.set_input_files('#rsf','/tmp/bk.json');C.wait_for_timeout(1500)
    ok('restore (offline device) merges cards+images',C.evaluate("GM.live(db,'cards').length")>=2 and C.evaluate("(async()=>{let c=GM.live(db,'cards').find(x=>x.q==='Spot diagnosis?');return !!(await G('blobs',c.img[0]))})()"))
    C.set_input_files('#rsf',{'name':'bad.json','mimeType':'application/json','buffer':b'{"v":61,"cards":[1,2]}'});C.wait_for_timeout(300);ok('malformed backup rejected',C.evaluate("GM.live(db,'cards').length")>=2)
    # legacy cloud import (idempotent, non-destructive) on a fresh signed-in device
    cd,D=dev(br);D.wait_for_timeout(1500);SV['legacy_data']=[{'data':LEGACY,'updated_at':'2026-11-30'}];before=D.evaluate("GM.live(db,'lec').length")
    D.evaluate("A.legacy()");D.wait_for_timeout(900);mid=D.evaluate("GM.live(db,'lec').length");c1=D.evaluate("GM.live(db,'cards').length");D.evaluate("A.legacy()");D.wait_for_timeout(900)
    after=D.evaluate("GM.live(db,'lec').length");ok('legacy import idempotent, no lecture duplication',mid==before and after==mid and D.evaluate("GM.live(db,'cards').length")==c1,(before,mid,after))
    ok('legacy progress preserved after import',D.evaluate("GM.live(db,'lec').find(x=>x.n==='Legacy chapter').st.slice(0,2).join()")=='true,true')
    # offline startup
    ca.set_offline(True);A.reload();A.wait_for_selector('#nav button',timeout=8000);ok('offline cold start works',A.inner_text('#app').find('cards due')>=0)
    sw=A.evaluate("caches.keys().then(k=>k)");import re as _re;ok('single versioned cache (name = build hash)',len(sw)==1 and _re.fullmatch(r'gm62-[0-9a-f]{8}',sw[0]),sw)
    ok('no console/page errors overall',not errs,errs[:4])
    br.close()
p=sum(1 for _,c in R if c);print(f'\n{p}/{len(R)} browser checks passed');sys.exit(0 if p==len(R) else 1)
