"""Exercise separate MOA trials on the packaged mobile UI, including old records."""
import os
from pathlib import Path
import fitz
from playwright.sync_api import sync_playwright

url=os.getenv('APP_URL','http://127.0.0.1:8399/FieldTest-3.0.html')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':780},locale='zh-CN')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
    page.goto(url)
    page.context.set_offline(True)
    page.set_default_timeout(8000)
    ev=page.evaluate
    def field(k):
        return page.locator('#root [data-key="'+k+'"]')
    def click(name):
        page.get_by_role('button',name=name,exact=True).click()
    def reopen():
        page.context.set_offline(False)
        page.reload()
        page.context.set_offline(True)
    def pdf(nature):
        ev('goto(3)')
        with page.expect_download(timeout=35000) as download:
            click('导出 PDF')
        assert nature in download.value.suggested_filename
        path=Path('dist')/('moa-'+('gb' if nature=='交接试验' else 'dl')+'.pdf')
        download.value.save_as(path)
        with fitz.open(path) as doc:
            assert len(doc)==1
            return doc[0].get_text()

    ev("create('moa','hv')")
    field('nature').select_option('交接试验')
    field('nature').select_option('预防性试验')
    assert ev("db.records.length===1 && !modal.open")
    ev("""Object.assign(cur.v,{unit:'模拟电站',location:'1号柜',code:'MOA01',system:'35',kv:'51',
        moatype:'无串联间隙',maker:'模拟厂家',noA:'A1',noB:'B1',noC:'C1',modA:'YH',madeB:'2024',
        basis:'预试专用',cycle:'3',last:'2025-04-01',tester:'测试',review:'校核',note:'模拟值',
        refUA:'74.83',refUB:'75.62',refUC:'74.19',minUA:'73',i0A:'4.32',u1A:'75.4',leakA:'6',bodyA:'2900'});
        cur.tools=[{tool:'仪器1'}];selected.add(cur.id);save()""")
    old=ev('cur')
    reopen()
    ev('edit(db.records[0].id)')
    field('nature').select_option('交接试验')
    assert ev('modal.open') and field('nature').input_value()=='预防性试验'
    page.screenshot(path='dist/moa-confirm.png')
    click('取消')
    assert ev('db.records')==[old]
    text=pdf('预防性试验')
    assert '74.83' not in text and '56.55' in text
    ev('goto(0)')
    field('nature').select_option('交接试验')
    click('另建交接试验')
    assert ev("db.records.length===2 && cur.id!==db.records[1].id && chosen().length===1 && chosen()[0]===db.records[1].id")
    assert ev('db.records[1]')==old
    new=ev('cur')
    assert new['v']['nature']=='交接试验' and new['on']==old['on']
    for key in ['unit','location','code','system','kv','moatype','maker','noA','noB','noC','modA','madeB']:
        assert new['v'][key]==old['v'][key],key
    for key in ['refUA','refUB','refUC','minUA','i0A','u1A','leakA','bodyA','review','note','last','cycle','basis']:
        assert not new['v'].get(key),key
    assert new['tools']==[{}] and new['v']['verdict']=='待复核'
    assert 'GB 50150' in page.locator('#ref').inner_text()
    ev('goto(2)')
    for k,v in dict(minUA='73',u1A='76.1',leakA='5').items():
        field(k).fill(v)
    text=pdf('交接试验')
    assert '74.83' not in text and '厂家实测 (kV)' not in text and '≥73 kV' in text
    ev('goto(2)')
    field('refUA').fill('75.88')
    text=pdf('交接试验')
    assert '75.88' in text and '74.83' not in text and '≥73 kV' in text
    newer=ev('cur')
    reopen()
    assert ev('db.records')==[newer,old]
    print('PASS fresh trial, cancel, archived source unchanged, separate readings, both PDFs and unit grouping')
    assert ev("""async()=>{
        const pkg={format:handoffFormat,version:1,meta:{},records:db.records};
        const packet=await readRecordFile(new File([JSON.stringify(pkg)],'trial.json'));
        const plan=handoffPlan([packet],[],new Set(),'');
        return plan.batch.length===2 && plan.batch.every(e=>e.pick && !e.matches.size)
         && packet.records[0].v.refUA==='75.88' && packet.records[1].v.refUA==='74.83';
    }""")
    ev("records('预试')")
    assert page.locator('#records .trialLabel').all_text_contents()==['预试']
    ev("records('交接试验')")
    assert page.locator('#records .trialLabel').all_text_contents()==['交接']
    assert page.locator('#records .record').count()==1
    ev("page('reports');selectAll();filterBook('预防性试验')")
    assert page.locator('#bookList .record:visible').count()==1
    status=page.locator('#bookStatus').inner_text()
    assert '同时包含预试和交接' in status and '请核对是否重复' not in status
    ev("filterBook('')")
    page.screenshot(path='dist/moa-records.png')
    assert ev("directorySections(db.records,[5,6])[0].rows.map(r=>r[1])")==['氧化锌避雷器（交接）','氧化锌避雷器（预试）']
    print('PASS reload, offline handoff, search, selection, mixed book warning and directory')
    ev('page();menu(db.records[0].id)')
    click('另建预防性试验')
    click('另建预防性试验')
    assert ev("db.records.length===3 && cur.v.nature==='预防性试验' && !cur.v.refUA && !cur.v.u1A")
    assert ev('db.records.slice(1)')==[newer,old]
    assert not errors,errors
    print('PASS reverse creation via menu, all previous records preserved')
    browser.close()
