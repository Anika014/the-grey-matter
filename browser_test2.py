import os,json,threading,http.server,socketserver,functools,sys
from playwright.sync_api import sync_playwright
socketserver.TCPServer.allow_reuse_address=True;PORT=8801;srv=socketserver.TCPServer(('',PORT),functools.partial(type('H',(http.server.SimpleHTTPRequestHandler,),{'log_message':lambda *a:None}),directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','deploy')));threading.Thread(target=srv.serve_forever,daemon=True).start()
R=[];errs=[]
def ok(n,c,d=''):R.append(bool(c));print(('PASS ' if c else 'FAIL ')+n,d)
Qs=[{"s":"ENT","t":"Ear","q":f"Question {i}?","o":["a","b","c","d"],"a":i%4,"e":f"expl {i}"} for i in range(8)]+[{"s":"Nope","q":"bad","o":["a"],"a":9},{"s":"ENT","t":"x","q":"card q","a":"card a"}]
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None);ctx=br.new_context(viewport={'width':390,'height':800});ctx.route('**/cdn.jsdelivr.net/**',lambda r:r.abort())
    p=ctx.new_page();p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
    p.goto(f'http://localhost:{PORT}/');p.wait_for_selector('#nav button')
    p.evaluate("A.go('practice')");p.fill('#imp',json.dumps(Qs));p.click('[data-a=import]');p.wait_for_timeout(300)
    ok('import: 8 MCQ + 1 card, 1 specific rejection',p.evaluate("[GM.live(db,'qs').length,GM.live(db,'cards').length,GM.live(db,'misc').filter(x=>x.kind==='importRejected'&&x.why).length]")==[8,1,1])
    ok('imported MCQs not labelled PYQ',p.evaluate("GM.live(db,'qs').every(q=>q.src==='AI-generated (unverified)')"))
    # practice with reason chip
    p.evaluate("S.mode='practice';A.go('practice')");p.evaluate("document.getElementById('qn').value=3");p.click('[data-a=startQ]')
    q=p.evaluate("db.qs[Q.list[0]].a");wrong=(q+1)%4
    p.click(f'[data-a=pick][data-x="{wrong}"]');p.click('[data-a=why][data-x=Forgot]')
    ok('wrong answer: reason chip stored + mistake card created',p.evaluate("[GM.live(db,'hist').slice(-1)[0].why,GM.live(db,'cards').length]")==['Forgot',2])
    p.click('[data-a=next]');p.evaluate("A.endQ()")
    # retry mistakes + daily five
    p.evaluate("S.mode='retry';A.go('practice')");p.click('[data-a=startQ]');ok('retry mistakes serves the missed question',p.evaluate("Q&&Q.list.length===1"));p.evaluate("A.endQ()")
    p.evaluate("A.go('today')");p.click('[data-a=daily5]');ok('Daily Five opens 5 questions',p.evaluate("Q.list.length===5"));p.evaluate("A.endQ()")
    # grand test: persistence, palette, flag, review
    p.evaluate("A.go('practice')");p.click('[data-a=startExam]');ok('grand test starts (8 q)',p.evaluate("E&&E.q.length===8"))
    p.click('[data-a=epick][data-x="0"]');p.click('[data-a=eflag]');p.click('[data-a=emove][data-x="3"]');p.click('[data-a=epick][data-x="1"]')
    p.wait_for_timeout(400);p.reload();p.wait_for_selector('#nav button');p.wait_for_timeout(300)
    print('  dbg',p.evaluate("JSON.stringify({i:E&&E.i,a:E&&E.a,f:E&&E.f,page:S.page})"),p.inner_text('#app')[:60].replace('\n',' '))
    ok('exam survives reload (answers, flag, position)',p.evaluate("E&&E.i===3&&E.a[0]===0&&E.f[0]===true&&E.a[3]===1")  and 'Q 4/8' in p.inner_text('#app'))
    p.click('[data-a=esubmit]');p.wait_for_timeout(200)
    ok('scoring +4/-1 with subject breakdown',p.evaluate("(()=>{let r=E.res;return r.score===4*r.right-r.wrong&&r.right+r.wrong+r.skip===8&&r.subs.ENT})()"))
    p.click('[data-a=erev]');ok('answer review shows explanations','expl' in p.inner_text('#app'));p.click('[data-a=closeExam]')
    ok('test saved to performance journal',p.evaluate("GM.journal(db).length===1"))
    # recall + viva
    p.evaluate("A.go('recall')");ok('recall due card shown',p.evaluate("!!S.card"))
    p.click('[data-a=flip]');p.click('[data-a=rate][data-x="2"]');ok('rating a new card enters learning steps (Good -> step 2, first-reviewed recorded)',p.evaluate("GM.live(db,'cards').some(c=>c.ls===1&&c.fr&&c.due>Date.now())"))
    p.check('[data-s=viva]');ok('viva mode lists cards without scheduling',p.evaluate("!!S.viva"))
    # focus timer subject-tagged
    p.evaluate("S.viva=0;A.go('today')");p.select_option('#fs','ENT');p.click('[data-a=focus]');p.wait_for_timeout(300);ok('focus running',p.evaluate("!!kv(db,'focus',null)?.end"))
    p.click('[data-a=focus]');ok('focus logs subject-tagged session',p.evaluate("GM.live(db,'sess').slice(-1)[0].s==='ENT'"))
    # backlog rescue + tasks
    p.evaluate("for(let i=0;i<5;i++)put(db,'tasks',{name:'old'+i,date:'2026-01-0'+(i+1),done:false,cd:'',od:'',ls:'',lid:''});save()");p.evaluate("A.go('plan')");p.fill('#rc','2');p.click('[data-a=rescue]')
    ok('backlog rescue spreads tasks & keeps original date',p.evaluate("(()=>{let t=GM.live(db,'tasks').filter(x=>x.name.startsWith('old'));let per={};t.forEach(x=>per[x.date]=(per[x.date]||0)+1);return t.every(x=>x.od&&x.date>=day())&&Math.max(...Object.values(per))<=2})()"))
    # planner
    p.evaluate("A.go('plan')");p.fill('#en','2027-06-30');p.click('[data-a=preview]');p.wait_for_timeout(200);ok('planner preview',p.evaluate("S.plan&&S.plan.tasks.length>100"))
    p.click('[data-a=commit]');ok('planner commits to checklist',p.evaluate("S.page==='today'&&GM.live(db,'tasks').length>100"))
    # personal corner + tulips + nameplate + quick capture + search
    p.evaluate("A.profile()");p.fill('#f_plate','Dr. Test · future MS');p.fill('#f_exam','2027-03-01');p.click('form button[type=submit]');ok('nameplate + exam countdown','Dr. Test' in p.inner_text('#app') and 'days to exam' in p.inner_text('#app'))
    p.evaluate("A.addSt()");p.fill('#f_text','pinned sticky');p.check('#f_pin');p.click('form button[type=submit]');p.evaluate("A.qc()");p.select_option('#f_k','Doubt');p.fill('#f_text','why is X so');p.click('form button[type=submit]')
    p.evaluate("A.go('me')");t=p.inner_text('#app');ok('pinned sticky, letters section and doubt parking lot','📌' in t and 'Letter' in t and 'why is X so' in t)
    p.evaluate("A.go('search')");p.fill('#sq','cholest');p.wait_for_timeout(400);p.fill('#sq','question 3');p.wait_for_timeout(400);ok('universal search',('Question 3' in p.inner_text('#sr')) or ('question 3' in p.inner_text('#sr').lower()))
    p.evaluate("A.go('diary');A.addDiary()");p.fill('#f_title','Case');p.click('form button[type=submit]');ok('clinical diary entry',p.evaluate("GM.live(db,'diary').length===1"))
    p.evaluate("A.go('lib');A.open('Surgery')");p.click('[data-a=bulk]');p.fill('#f_t','New lec | 40 | Mod\nSecond | 20');p.click('form button[type=submit]');ok('bulk lecture list (no fabrication of inventory)',p.evaluate("GM.live(db,'lec').filter(l=>l.n==='New lec'||l.n==='Second').length===2"))
    ok('no page errors',not errs,errs[:3]);br.close()
print(sum(R),'/',len(R));sys.exit(0 if all(R) else 1)
