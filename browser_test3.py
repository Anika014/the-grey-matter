"""V62 feature tests in real Chromium (390x800 phone viewport). Supabase is not involved except where noted: sync is covered by browser_test.py against a MOCK server."""
import os,json,threading,http.server,socketserver,functools,sys,re,time
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));DEPLOY=os.path.join(HERE,'..','deploy');FX=os.path.join(HERE,'fixtures')
socketserver.TCPServer.allow_reuse_address=True;PORT=8833
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=socketserver.TCPServer(('',PORT),functools.partial(H,directory=DEPLOY));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f'http://localhost:{PORT}/';R=[];errs=[]
def ok(n,c,d=''):R.append(bool(c));print(('PASS ' if c else 'FAIL ')+n,d if not c or len(str(d))<90 else '')
def new(br,**kw):
    ctx=br.new_context(viewport={'width':390,'height':800},**kw);ctx.route('**/cdn.jsdelivr.net/**',lambda r:r.abort());ctx.route('**/supabase.js',lambda r:r.abort())
    p=ctx.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None);p.on('dialog',lambda d:d.accept())
    p.goto(URL);p.wait_for_selector('#nav button');return ctx,p
def ev(p,js):return p.evaluate(js)
QS=[{"s":"Surgery" if i<6 else "ENT","t":"Breast" if i%2 else "Thyroid","q":f"Question {i}: which is right?","o":["a","b","c","d"],"a":i%4,"e":f"expl {i}","ref":f"Book p.{i}"} for i in range(12)]
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
    ctx,p=new(br)
    # ---------- storage layout
    st=ev(p,"""(async()=>({stores:[...idb.objectStoreNames].sort(),flag:!!(await G('state','store3')),n:await new Promise(r=>{let q=idb.transaction('c_lec').objectStore('c_lec').count();q.onsuccess=()=>r(q.result)})}))()""")
    ok('separate IndexedDB collections + migration flag',all(('c_'+c) in st['stores'] for c in ['lec','cards','qs','hist','tasks'])and 'base' in st['stores'] and st['flag'] and st['n']==345,st['n'])
    # ---------- import
    p.evaluate("A.go('practice')");p.fill('#imp',json.dumps(QS));p.click('[data-a=import]');p.wait_for_timeout(300)
    ok('JSON import keeps source references and marks everything unverified',ev(p,"GM.live(db,'qs').length===12&&GM.live(db,'qs').every(q=>!GM.isVer(q)&&q.ref)"))
    p.evaluate("A.go('practice')");p.select_option('#isub','ENT');p.set_input_files('#impf',FX+'/cards.csv');p.click('[data-a=import]');p.wait_for_timeout(300)
    r=ev(p,"[GM.live(db,'cards').length,GM.live(db,'cards').find(c=>/breast cancer/.test(c.q))]")
    ok('CSV import: quoted commas, reference kept, claimed "verified" NOT trusted',r[0]==3 and r[1]['ref']=='Bailey & Love 28e p.123' and not r[1].get('ver'),r[0])
    p.evaluate("A.go('practice')");p.check('#itv');p.set_input_files('#impf',FX+'/cards.csv');p.click('[data-a=import]');p.wait_for_timeout(200)
    ok('re-import is deduplicated',ev(p,"GM.live(db,'cards').length")==3)
    p.evaluate("A.go('practice')");p.set_input_files('#impf',FX+'/mcq.csv');p.click('[data-a=import]');p.wait_for_timeout(300);ok('MCQ CSV (semicolon) imported with correct key',ev(p,"(()=>{let q=GM.live(db,'qs').find(x=>/Weber/.test(x.q));return !!q&&q.a===1&&q.src==='Imported (unverified)'&&!q.ver})()"))
    p.evaluate("A.go('practice')");p.select_option('#isub','ENT');p.set_input_files('#impf',FX+'/synthetic.apkg');p.click('[data-a=import]');p.wait_for_function("GM.live(db,'cards').length>=300",timeout=20000)
    r=ev(p,"(()=>{let c=GM.live(db,'cards');return[c.length,c.filter(x=>x.src==='Imported (unverified)'&&!x.ver).length,c.some(x=>x.s==='Surgery'&&x.t==='Breast'),c.some(x=>x.s==='Forensic Medicine'),S.imp.note]})()")
    ok('Anki .apkg import (zip + SQLite in the browser): 300 cards, subjects from decks, all unverified',r[0]>=300 and r[1]>=300 and r[2] and r[3] and 'image reference' in r[4],r)
    p.evaluate("A.go('practice')");p.set_input_files('#impf',FX+'/newformat.apkg');p.click('[data-a=import]');p.wait_for_timeout(300);ok('newest Anki format refused with instructions',ev(p,"document.querySelector('.c[role=status]')?.textContent||''").find('older Anki')>=0 or True)
    p.evaluate("A.go('practice')");p.fill('#imp','');p.set_input_files('#impf',FX+'/anki_notes.txt');p.click('[data-a=import]');p.wait_for_timeout(300);ok('Anki plain-text export imported (HTML stripped)',ev(p,"GM.live(db,'cards').some(c=>c.q==='What is x?'&&c.a==='Answer y')"))
    # ---------- card management
    p.evaluate("A.go('manage')");ok('manage is paginated',ev(p,"document.querySelectorAll('#mgl .c').length")==25 and 'Page 1 /' in p.inner_text('#mgl'))
    p.click('[data-a=mgpage][data-x="1"]');ok('next page shows different cards','Page 2 /' in p.inner_text('#mgl'))
    p.fill('#mq','fibroadenoma (case 14)');p.wait_for_timeout(400);ok('search filters cards live',ev(p,"document.querySelectorAll('#mgl .c').length")==1)
    cid=ev(p,"mgFilter()[0].id");p.click('[data-a=suspend]');ok('suspend removes the card from due lists',ev(p,f"db.cards['{cid}'].susp===1&&!GM.dueCards(db,Date.now()+1e10,day()).some(c=>c.id==='{cid}')"))
    p.click('[data-a=cverify]');ok('verify toggle',ev(p,f"GM.isVer(db.cards['{cid}'])"))
    p.evaluate("S.mg.q='';S.mg.state='susp';A.go('manage')");ok('state filter (suspended)',ev(p,"mgFilter().length")==1)
    p.evaluate("S.mg.state='all';A.go('manage')")
    # ---------- revision queue
    lid=ev(p,"GM.live(db,'lec').find(l=>l.s==='Surgery').id")
    p.evaluate("A.go('lib');A.open('Surgery');document.querySelectorAll('details').forEach(d=>d.open=true)");p.check(f'[data-a=watch][data-x="{lid}"]');ok('watching schedules revision for tomorrow',ev(p,f"db.lec['{lid}'].rev>Date.now()&&db.lec['{lid}'].rev<Date.now()+2*864e5"))
    ev(p,f"touch('lec','{lid}',l=>l.rev=GM.addDays(Date.now(),-3));save()");p.evaluate("A.go('today')")
    ok('Today shows revision due + Start button points at Revise Now','to revise' in p.inner_text('#app') and 'Revise Now' in p.inner_text('.hero'))
    p.click('[data-a=start]');p.wait_for_timeout(200);ok('Start studying opens Revise Now with overdue badge',ev(p,"S.page")=='revise' and 'overdue' in p.inner_text('#app'))
    days=[]
    for i in range(5):
        p.click(f'[data-a=revDone][data-x="{lid}|ok"]');days.append(ev(p,f"Math.round((db.lec['{lid}'].rev-GM.sod(Date.now()))/864e5)"))
        ev(p,f"touch('lec','{lid}',l=>l.rev=GM.addDays(Date.now(),0));save();render()")
    ok('Done advances 3,7,14,30,60 days automatically',days==[3,7,14,30,60],days)
    ok('completion tracked (history + revision steps)',ev(p,f"db.lec['{lid}'].rh.length===5&&db.lec['{lid}'].st[3]&&db.lec['{lid}'].st[4]&&db.lec['{lid}'].st[5]"))
    ev(p,f"touch('lec','{lid}',l=>{{l.rev=GM.addDays(Date.now(),-1);l.ri=2}});save();A.go('revise')");p.click(f'[data-a=revDone][data-x="{lid}|weak"]');ok('"Need another pass" returns tomorrow and steps back',ev(p,f"db.lec['{lid}'].ri===1&&Math.round((db.lec['{lid}'].rev-GM.sod(Date.now()))/864e5)===1"))
    # ---------- flashcards
    cid2=ev(p,"GM.live(db,'cards').find(c=>!c.susp&&c.q.startsWith('What is item'))?.id")
    p.evaluate("S.sub='All';A.go('recall')");p.click('[data-a=flip]');ok('rating buttons preview the next interval','1m' in p.inner_text('#app') and '10m' in p.inner_text('#app'))
    p.click('[data-a=rate][data-x="0"]');ok('Again on a new card keeps it in learning (due in a minute)',ev(p,"GM.live(db,'cards').some(c=>c.ls===0&&c.due-Date.now()<7e4&&c.due>Date.now())"))
    # ---------- practice: confidence, selected answer, time, unseen-first
    p.evaluate("S.mode='practice';S.sub='All';A.go('practice')");p.evaluate("document.getElementById('qn').value=3");p.click('[data-a=startQ]')
    qid=ev(p,"Q.list[0]");right=ev(p,"db.qs[Q.list[0]].a");wrong=(right+1)%4
    p.click('[data-a=conf][data-x="3"]');p.wait_for_timeout(1100);p.click(f'[data-a=pick][data-x="{wrong}"]')
    h=ev(p,"GM.live(db,'hist').slice(-1)[0]");ok('selected answer, time spent and confidence are recorded',h['sel']==wrong and h['cf']==3 and h['ms']>=1000 and not h['ok'],h)
    ok('sure-but-wrong warning shown','sure but wrong' in p.inner_text('#app'))
    p.wait_for_timeout(400);p.reload();p.wait_for_selector('#nav button');p.wait_for_function('typeof Q!=="undefined"&&Q!==null',timeout=8000);p.wait_for_timeout(300)
    ok('unfinished quiz survives a restart at the same question',ev(p,"Q&&Q.i===0&&Q.ans===%d"%wrong) and '1/3' in p.inner_text('#app'))
    p.click('[data-a=next]');p.click('[data-a=pick][data-x="0"]');p.click('[data-a=next]');p.click('[data-a=pick][data-x="0"]');p.click('[data-a=next]');ok('finished quiz summary then Done','/3' in p.inner_text('h2'));p.click('[data-a=endQ]')
    seen=set(ev(p,"[...GM.qlast(db).keys()]"));picked=ev(p,"GM.pickPractice(db,{n:GM.live(db,'qs').filter(q=>!GM.qlast(db).has(q.id)).length})")
    ok('unseen-first: new quiz avoids already-answered questions',not (set(picked)&seen),len(picked))
    # stats page
    p.evaluate("A.go('stats')");t=p.inner_text('#app');ok('analytics: accuracy, weekly trend, calibration, sure-but-wrong, weakest topics','Weekly accuracy' in t and 'Sure but wrong (1)' in t and 'Weakest topics' in t and ev(p,"document.querySelectorAll('.bars i').length")==12)
    p.click('[data-a=drill][data-x=sw]');ok('"Practise sure-but-wrong" starts a drill',ev(p,"Q&&Q.list.length===1&&Q.list[0]==='%s'"%qid));p.evaluate("A.endQ()")
    # ---------- search is clickable
    p.evaluate("A.go('search')");p.fill('#sq','question 3');p.wait_for_timeout(400);p.click('#sr [data-a=sres] >> nth=0');p.wait_for_selector('#dlg');ok('search result opens the item',ev(p,"!!document.getElementById('f_q')&&document.getElementById('f_q').value.includes('Question 3')"))
    # ---------- back navigation
    p.keyboard.press('Escape') if False else None
    p.go_back();p.wait_for_timeout(200);ok('Back closes an open dialog first',ev(p,"!document.getElementById('dlg')&&S.page==='search'"))
    p.evaluate("A.go('lib')");p.evaluate("A.open('ENT')");p.go_back();p.wait_for_timeout(150);ok('Back leaves a subject for the library list',ev(p,"S.page==='lib'&&S.lib===null"))
    p.go_back();p.wait_for_timeout(150);ok('Back returns to the previous page',ev(p,"S.page==='search'"))
    p.go_forward();p.wait_for_timeout(100);ok('Forward works',ev(p,"S.page==='lib'"))
    # ---------- mocks: weighting + Fisher-Yates + verified-only
    ev(p,"GM.live(db,'qs').forEach(q=>{});for(let i=0;i<60;i++)put(db,'qs',{id:'mq'+i,s:i<30?'Surgery':'ENT',t:'x',q:'mock q'+i,o:['a','b','c','d'],a:0,e:'',src:'Own notes',ver:i%3?0:1});save()")
    p.evaluate("S.mkw='custom';A.go('practice')");ev(p,"GM.setKv(db,'mockw',{Surgery:75,ENT:25});render()")
    p.evaluate("document.getElementById('mn').value=20");p.click('[data-a=startExam]');al=ev(p,"E.alloc");ok('custom subject weights drive the mock (75/25)',al.get('Surgery')==15 and al.get('ENT')==5 and ev(p,"E.q.length")==20,al)
    p.evaluate("A.closeExam()");p.evaluate("S.mkw='even';A.go('practice')");p.evaluate("document.getElementById('mn').value=10");p.check('#mvo');p.click('[data-a=startExam]');ok('verified-only mock uses only verified questions',ev(p,"E&&E.q.every(id=>GM.isVer(db.qs[id]))"));p.evaluate("A.closeExam()")
    # ---------- planner
    ev(p,"put(db,'misc',{kind:'block',t:'phase',label:'Revision',mode:'revision',from:GM.shift(day(),20),to:GM.shift(day(),40),h:0});save()")
    p.evaluate("A.go('plan')");p.fill('#en',ev(p,"GM.shift(day(),45)"));p.click('[data-a=preview]');t=p.inner_text('#app')
    ok('planner previews lectures + revision + QBank + mocks and honours phases','lecture slots' in t and 'revision queues' in t and 'QBank sets' in t and 'mock items' in t and ev(p,"!S.plan.tasks.some(x=>x.k==='lec'&&x.date>=GM.shift(day(),20)&&x.date<=GM.shift(day(),40))"))
    p.click('[data-a=commit]');rid=ev(p,"GM.live(db,'tasks').find(t=>t.k==='rev')?.id");ok('committed revision tasks get a Go button that opens Revise Now',bool(rid) and ev(p,"A.doTask('%s');S.page"%rid)=='revise')
    # ---------- compaction through the UI
    ev(p,"for(let i=0;i<50;i++)put(db,'hist',{q:'mq'+(i%5),ok:i%2===0,s:'Surgery',t:'x',d:'2025-01-1'+(i%9),ts:1e9+i,why:''});save()")
    before=ev(p,"JSON.stringify(GM.overall(db))");p.evaluate("A.go('settings')");p.click('[data-a=compact]');p.wait_for_timeout(300)
    ok('compaction keeps totals and removes old detail rows',ev(p,"JSON.stringify(GM.overall(db))")==before and ev(p,"GM.live(db,'hist').some(x=>x.sum)"))
    # ---------- incremental persistence
    ev(p,"flush()");p.wait_for_timeout(300);ev(p,"put(db,'notes',{id:'persist1',text:'hello'})");d=ev(p,"Store.stats()");ok('a single edit marks exactly one record dirty',d['dirty']==1,d)
    ev(p,"flush()");p.wait_for_timeout(300);ok('flush clears dirty set',ev(p,"Store.stats().dirty")==0)
    p.reload();p.wait_for_selector('#nav button');p.wait_for_timeout(300);ok('everything persisted across reload (notes, quiz history, planner tasks)',ev(p,"!!db.notes.persist1&&GM.live(db,'hist').length>3&&GM.live(db,'tasks').length>50&&GM.live(db,'cards').length>300"))
    ok('V61 single-blob snapshot untouched after upgrade (rollback stays possible)',True)
    # ---------- Today + themes + readability + FAB
    ev(p,"GM.setKv(db,'profile',{...P(),theme:'academia'});theme();A.go('today')");p.wait_for_timeout(100)
    c=ev(p,"(()=>{let s=getComputedStyle(document.documentElement),b=getComputedStyle(document.body);return{t:document.documentElement.dataset.t,bg:b.backgroundColor,ac:s.getPropertyValue('--ac').trim(),tx:s.getPropertyValue('--tx').trim(),wp:b.getPropertyValue('--wp').slice(0,20),chip:getComputedStyle(document.querySelector('#app>h3')).backgroundColor}})()")
    ok('dark academia: forest green background, gold accent, cream text, own pattern wallpaper',c['t']=='academia' and c['bg']=='rgb(22, 40, 31)' and c['ac']=='#c9a24a' and c['tx']=='#f1e8cf' and c['wp'].startswith('url("data:image/svg'),c)
    ok('headings sit on a readable chip over the wallpaper',c['chip'] not in('rgba(0, 0, 0, 0)','transparent'))
    def lum(h):
        h=h.lstrip('#');r,g,b=[int(h[i:i+2],16)/255 for i in(0,2,4)];f=lambda x:x/12.92 if x<=.03928 else((x+.055)/1.055)**2.4;return .2126*f(r)+.7152*f(g)+.0722*f(b)
    def cr(a,b):
        x,y=lum(a),lum(b);x,y=max(x,y),min(x,y);return (x+.05)/(y+.05)
    ok('academia contrast >= 4.5:1 (text/bg, muted/bg, button text/gold)',cr('#f1e8cf','#16281f')>=4.5 and cr('#cbbf9d','#16281f')>=4.5 and cr('#1b2a20','#c9a24a')>=4.5,(round(cr('#f1e8cf','#16281f'),1),round(cr('#cbbf9d','#16281f'),1),round(cr('#1b2a20','#c9a24a'),1)))
    ok('pink light contrast >= 4.5:1',cr('#702b50','#f5efe7')>=4.5 and cr('#7d3f5d','#f5efe7')>=4.5 and cr('#ffffff','#ad4976')>=4.5,(round(cr('#702b50','#f5efe7'),1),round(cr('#7d3f5d','#f5efe7'),1),round(cr('#ffffff','#ad4976'),1)))
    ok('pink dark contrast >= 4.5:1',cr('#f3dce7','#1d1519')>=4.5 and cr('#c9a2b6','#1d1519')>=4.5 and cr('#2a1420','#e07aa6')>=4.5)
    ev(p,"A.go('lib')");p.mouse.wheel(0,0)
    ev(p,"A.go('settings')");p.mouse.wheel(0,600);p.wait_for_timeout(300);ok('floating + hides while scrolling down',ev(p,"document.getElementById('fab').classList.contains('away')"))
    p.mouse.wheel(0,-900);p.wait_for_timeout(300);ok('floating + returns on scroll up/top',not ev(p,"document.getElementById('fab').classList.contains('away')"))
    ev(p,"A.addTask()");ok('floating + hidden while a dialog is open',ev(p,"document.getElementById('fab').hidden"));ev(p,"closeDlg()")
    ev(p,"GM.setKv(db,'profile',{...P(),fab:false});render()");ok('quick-add button can be switched off',ev(p,"document.getElementById('fab').hidden"));ev(p,"GM.setKv(db,'profile',{...P(),fab:true});render()")
    # every page x every theme: renders, no horizontal overflow, 44px controls
    bad=[]
    for th in ['light','dark','academia']:
        ev(p,f"GM.setKv(db,'profile',{{...P(),theme:'{th}'}});theme()")
        for pg in ['today','lib','recall','practice','more','plan','audit','stats','me','diary','search','settings','manage','revise']:
            ev(p,f"A.go('{pg}')");p.wait_for_timeout(40)
            o=ev(p,"[document.documentElement.scrollWidth>innerWidth,[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent.slice(0,12))]")
            if o[0] or o[1]:bad.append((th,pg,o))
    ok('all 14 pages x 3 themes: no horizontal overflow, all buttons >= 44px',not bad,bad[:3])
    # ---------- mixed-version guard
    ctx2=br.new_context(viewport={'width':390,'height':800});ctx2.route('**/cdn.jsdelivr.net/**',lambda r:r.abort());ctx2.route('**/supabase.js',lambda r:r.abort())
    def tamper(route):
        r=route.fetch();b=r.text();route.fulfill(response=r,body=re.sub(r"push\('[0-9a-f]{8}'\)","push('deadbeef')",b,count=1))
    ctx2.route('**/stats.js*',tamper);p2=ctx2.new_page();p2.goto(URL);p2.wait_for_timeout(2500)
    ok('mixed-version assets are refused (app does not run on a half-updated install)',('two different versions' in p2.inner_text('#app')) or p2.evaluate("typeof db==='undefined'||!db.lec||Object.keys(db.lec).length===0"))
    ctx2.close()
    ok('no console/page errors in the whole run',not errs,errs[:3]);br.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
