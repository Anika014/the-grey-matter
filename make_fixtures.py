"""Builds a synthetic .apkg using Anki's documented legacy schema (col/notes/cards, collection.anki21 + stub collection.anki2).
NOT exported from the real Anki app - it exercises the same file structure."""
import sqlite3,zipfile,json,os,io,tempfile
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'fixtures')
def build(path,n=300,stub=False):
    f=tempfile.mktemp(suffix='.db');c=sqlite3.connect(f)
    c.execute("create table col(id integer primary key,crt integer,mod integer,scm integer,ver integer,dty integer,usn integer,ls integer,conf text,models text,decks text,dconf text,tags text)")
    c.execute("create table notes(id integer primary key,guid text,mid integer,mod integer,usn integer,tags text,flds text,sfld text,csum integer,flags integer,data text)")
    c.execute("create table cards(id integer primary key,nid integer,did integer,ord integer,mod integer,usn integer,type integer,queue integer,due integer,ivl integer,factor integer,reps integer,lapses integer,left integer,odue integer,odid integer,flags integer,data text)")
    models={"1":{"name":"Basic","type":0,"flds":[{"name":"Front"},{"name":"Back"}]},"2":{"name":"Cloze","type":1,"flds":[{"name":"Text"},{"name":"Extra"}]}}
    decks={"1":{"name":"Default"},"7":{"name":"NEET PG::Surgery::Breast"},"8":{"name":"NEET PG::Forensic Medicine::Toxicology"}}
    c.execute("insert into col values(1,0,0,0,11,0,0,0,'{}',?,?,'{}','')",(json.dumps(models),json.dumps(decks)))
    notes=[]
    if stub:
        notes.append((1,'g',1,0,0,'', 'Please update to the latest Anki version\x1fto import this deck','',0,0,''))
    else:
        for i in range(n):
            if i%5==4:notes.append((i+1,f'g{i}',2,0,0,' hy ',f'The most common benign breast tumour in young women is {{{{c1::fibroadenoma}}}} (case {i})\x1f<b>Extra</b> pearl','',0,0,''))
            else:
                back=f'Answer {i} <img src="x.jpg"> '+('long text '*600 if i==3 else 'short')+'<br>line2 &amp; more'
                notes.append((i+1,f'g{i}',1,0,0,'',f'What is <b>item {i}</b>?\x1f{back}','',0,0,''))
        for k,nid in enumerate([1,2,3]):pass
    for n_ in notes:
        c.execute("insert into notes values(?,?,?,?,?,?,?,?,?,?,?)",n_)
        did=7 if n_[0]%2 else 8
        c.execute("insert into cards values(?,?,?,0,0,0,0,0,0,0,0,0,0,0,0,0,0,'')",(n_[0],n_[0],did))
    c.commit();c.close()
    z=zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED)
    data=open(f,'rb').read()
    if stub:z.writestr('collection.anki2',data)
    else:
        z.writestr('collection.anki21',data)
        # stub anki2 like real "support older versions" exports
        s=tempfile.mktemp();cc=sqlite3.connect(s);cc.execute("create table x(a)");cc.commit();cc.close();z.writestr('collection.anki2',open(s,'rb').read())
    z.writestr('media','{"0":"x.jpg"}');z.writestr('0',b'\xff\xd8')
    z.close();os.remove(f)
build(os.path.join(out,'synthetic.apkg'))
# newest-format deck (zstd .anki21b) - must be refused with guidance
z=zipfile.ZipFile(os.path.join(out,'newformat.apkg'),'w');z.writestr('collection.anki21b',b'\x28\xb5\x2f\xfd');z.writestr('meta',b'\x08\x03');z.close()
open(os.path.join(out,'cards.csv'),'w',encoding='utf-8').write('subject,topic,question,answer,source,reference,verified\nSurgery,Breast,"Most common breast cancer type, worldwide?","Invasive ductal carcinoma (NST)",Own notes,"Bailey & Love 28e p.123",yes\nENT,Ear,"Rinne negative means?",Conductive loss,,,\nFakeSubject,x,y,z,,,\n')
open(os.path.join(out,'mcq.csv'),'w',encoding='utf-8').write('Subject;Topic;Question;Option A;Option B;Option C;Option D;Answer;Explanation;Reference\nENT;Ear;"Weber lateralises to the worse ear in?";Sensorineural;Conductive;Normal;None;B;"Conductive loss lateralises to the affected ear";\n')
open(os.path.join(out,'anki_notes.txt'),'w',encoding='utf-8').write('#separator:tab\n#html:true\n#tags column:3\nWhat is <b>x</b>?\tAnswer <i>y</i>\tSurgery\nSecond?\tSecond answer\tENT\n')
print('fixtures ok')
