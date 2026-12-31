"""Offline exchange across three independent profiles plus nameplate and PDF checks."""
import json,os,fitz
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8297/FieldTest-3.0.html')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    def phone():
        page=b.new_page(viewport={'width':360,'height':780},locale='zh-CN',has_touch=True,is_mobile=True)
        page.set_default_timeout(12000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
        page.goto(url)
        page.context.set_offline(True)
        return page
    def field(page,k):
        return page.locator('[data-key="'+k+'"]')
    def button(page,name):
        return page.get_by_role('button',name=name,exact=True)
    def export(page,n,label):
        button(page,'导出交接文件').tap()
        with page.expect_download() as dl:
            button(page,'导出 '+str(n)+' 份').tap()
        f=out/('handoff-'+label+'.json')
        dl.value.save_as(f)
        data=json.loads(f.read_text())
        assert len(data['records'])==n and data['version']==1
        assert '私有' not in f.read_text() and list(data['meta'])==['project']
        return f
    def receive(page,files):
        with page.expect_file_chooser() as fc:
            button(page,'接收汇总').tap()
        assert fc.value.is_multiple()
        fc.value.set_files([str(f) for f in files])
        page.locator('.transferPanel .primary').wait_for()
        assert page.evaluate("$('#modal').scrollWidth<=$('#modal').clientWidth+1")
    a,other=phone(),phone()
    files=[]
    for page,kind,name,ratio,first,second,answer in [
        (a,'ct','张工','300/5','30','0.5','60'),(other,'pt','李工','10/0.1','100','1','100')]:
        ev=page.evaluate
        ev("""([kind,name])=>{create('fuse');cur.v.unit='私有';page();create(kind,'ratio');
          db.meta={project:'PV2026',title:'私有标题'};
          Object.assign(cur.v,{count:'2',date:'2026-04-12',unit:'示例光伏电站',location:kind.toUpperCase()+'-01',
             tester:name,system:'10',note:'全部数据为模拟值'});
          cur.tools=[{tool:'变比测试仪',number:kind.toUpperCase()+'-DEMO',spec:'模拟',due:'2027-01-01'}];
          save();goto(1)}""",[kind,name])
        field(page,'ratio1').fill(ratio)
        field(page,'ratio2').fill('200/5' if kind=='ct' else '10/0.2')
        ev('goto(2)')
        assert ev('!series(cur).some(x=>x.name==="互感器的变比检查")')
        for phase in range(3):
            ref=field(page,'=ref'+str(phase)+'_0')
            assert ref.is_editable()==False and ref.input_value()==ratio
            assert field(page,'=ref'+str(phase)+'_1').input_value()!=ratio
        field(page,'in0_0').fill(first)
        field(page,'out0_0').fill(second)
        assert field(page,'actual0_0').get_attribute('placeholder')==answer
        field(page,'actual1_0').fill(answer)
        assert ev("series(cur).find(g=>g.name==='互感器的变比检查').rows.length")==2
        ev('scrollTo(0,0);document.activeElement.blur()')
        page.screenshot(path=out/('ratio-'+kind+'.png'))
        ev("page('reports')")
        page.locator('#bookSearch').fill(name)
        button(page,'全选 / 清空').tap()
        assert ev('chosen().length')==1
        files.append(export(page,1,kind))
    print('PASS CT and PT two-winding plate propagation, computed and direct ratios, filtered selective export')
    receiver=phone()
    ev=receiver.evaluate
    ev("db.meta={project:'PV2026',title:'模拟场站电气设备预防性试验报告',summary:'排版演示，全部为模拟数据。'};save();page('reports')")
    receive(receiver,files)
    receiver.screenshot(path=out/'receive.png')
    receiver.locator('.transferPanel .primary').tap()
    assert ev('db.records.length===2 && chosen().length===2 && db.meta.title.startsWith("模拟")')
    receiver.context.set_offline(False)
    receiver.reload()
    receiver.context.set_offline(True)
    assert ev('chosen().map(id=>rid(id).v.tester)')==['张工','李工']
    ev("page('reports')")
    receiver.screenshot(path=out/'book-team.png')
    receive(receiver,files)
    assert '重复 2 份' in receiver.locator('#modal').inner_text()
    receiver.locator('.transferPanel .primary').tap()
    assert ev('db.records.length===2 && chosen().length===2')
    with receiver.expect_download(timeout=45000) as dl:
        button(receiver,'导出 PDF').tap()
    dl.value.save_as(out/'Team.pdf')
    doc=fitz.open(out/'Team.pdf')
    texts=[pg.get_text() for pg in doc]
    assert len(doc)==6 and all('苏州热工研究院有限公司' in t and '中广核' in t for t in texts)
    assert '张工' in texts[2] and '李工' in texts[2]
    assert '300/5' in texts[4] and '60' in texts[4] and '10/0.1' in texts[5] and '100' in texts[5]
    print('PASS two-file exchange, reload, deduplication, staff list, six-page branded PDF')
    complete=export(receiver,2,'all')
    receive(a,[complete])
    a.locator('.transferPanel .primary').tap()
    assert a.evaluate("db.records.length===3 && chosen().length===2")
    modified=json.loads(files[0].read_text())
    modified['records'][0]['v']['actual1_0']='59.98'
    replacement=out/'revision.json'
    replacement.write_text(json.dumps(modified))
    receive(receiver,[replacement])
    assert '待比对 1 份' in receiver.locator('#modal').inner_text()
    assert receiver.locator('[data-item]:checked').count()==1
    receiver.locator('[data-item]').first.uncheck()
    receiver.locator('[data-item]').last.check()
    receiver.locator('.transferPanel .primary').tap()
    assert ev("db.records.length===3 && chosen().length===2 && new Set(db.records.map(r=>r.id)).size===3")
    assert ev("chosen().map(rid).find(r=>r.type==='ct').v.actual1_0")== '59.98'
    assert ev("db.records.some(r=>r.v.actual1_0==='60')")
    receive(receiver,[replacement])
    assert '重复 1 份' in receiver.locator('#modal').inner_text()
    receiver.locator('.transferPanel .primary').tap()
    assert ev('db.records.length===3')
    print('PASS return trip and conflicting revision, original preserved and no duplicate on replay')
    assert not errors,errors
    b.close()
