"""New local records, midnight, amendments, handoff isolation and editable report defaults."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.getenv('APP_URL','http://127.0.0.1:8297/FieldTest-3.0.html')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':780},locale='zh-CN',timezone_id='Asia/Shanghai')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(6000)
    page.clock.set_fixed_time('2026-06-30T16:03:00Z')
    page.goto(url)
    page.context.set_offline(True)
    ev=page.evaluate
    def field(k):
        return page.locator('#root [data-key="'+k+'"]')
    def value(k):
        return field(k).input_value()
    ev("create('ct','w')")
    assert value('date')=='2026-07-01'
    for k,v in dict(unit='示例光伏电站',tester='张工',weather='晴',temp='22',rh='60',location='1号柜',code='A1',system='35').items():
        field(k).fill(v)
    field('nature').select_option('交接试验')
    ev("""Object.assign(cur.v,{w0A0:'4567',review:'审核人员',reviewDate:'2026-07-01'});
      cur.tools=[{tool:'绝缘电阻表',spec:'M-01',number:'TEST01',due:'2027-05-01'}];save();page();create('pt','ratio')""")
    assert [value(k) for k in ('unit','tester','weather','nature','date')]==['示例光伏电站','张工','晴','预防性试验','2026-07-01']
    assert value('temp')=='23' and value('rh')=='56'
    assert field('temp').evaluate("e=>e.parentElement.dataset.auto")=='预设'
    assert ev("['code','system','location','review','reviewDate','w0A0'].every(k=>!cur.v[k])")
    page.screenshot(path=Path('dist')/'auto-basic.png')
    field('temp').evaluate("e=>e.closest('.panel').scrollIntoView({block:'start'})")
    page.screenshot(path=Path('dist')/'auto-weather.png')
    field('temp').fill('24.6')
    field('rh').fill('68')
    assert ev("climate(cur.v)==='24.6℃ 68%' && !cur.v.preset_temp && !cur.v.preset_rh")
    field('tester').fill('李工')
    field('date').fill('2026-06-22')
    assert value('tester')=='李工' and value('weather')=='' and value('nature')=='预防性试验'
    ev("goto(2)")
    field('number').fill('TEST01')
    field('number').blur()
    assert [value(k) for k in ['tool','spec','due']]==['绝缘电阻表','M-01','2027-05-01']
    field('spec').fill('M-03')
    field('number').fill('TEST02')
    assert not value('due') and not value('tool') and value('spec')=='M-03'
    print('PASS local date in UTC+8, same-day defaults, manual overrides, instrument lookup and isolation')
    ev("""page('reports');selectAll()""")
    assert value('date')=='2026-07-01' and value('org')=='苏州热工研究院有限公司'
    assert value('people')=='李工、张工' and '示例光伏电站' in value('title')
    ev("$('#content details').open=true")
    field('title').fill('手填标题')
    field('date').fill('2026-07-08')
    ev('choose(db.records[1].id,false);reports()')
    assert value('title')=='手填标题' and value('date')=='2026-07-08' and value('people')=='李工'
    assert not value('review') and not value('approve')
    print('PASS editable report defaults, changing selection and manual title/date precedence')
    page.clock.set_fixed_time('2026-07-01T16:01:00Z')
    page.context.set_offline(False)
    page.reload()
    page.context.set_offline(True)
    ev("edit(db.records[0].id)")
    assert value('date')=='2026-06-22' and value('temp')=='24.6' and value('rh')=='68'
    ev("""page();const incoming=fresh('moa');Object.assign(incoming.v,{unit:'外站',tester:'其他人',weather:'多云'});
      db.records.unshift(incoming);save();create('ct','w')""")
    assert value('unit')=='示例光伏电站' and value('date')=='2026-07-02'
    assert all(not value(k) for k in ('tester','weather','location','system'))
    assert value('temp')=='23' and value('rh')=='56'
    ev("const id=db.records.find(r=>r.v.tester==='李工').id;page();duplicate(id,true)")
    assert value('temp')=='23' and value('rh')=='56' and value('date')=='2026-07-02'
    print('PASS new and repeat climate presets, editable, no overwrite of previous measurements')
    print('PASS overnight date rollover, original date preserved, received record excluded')
    ev("page();create('pt');goto(1)")
    assert [value(k) for k in ('hz','count','term1','term2','term3')]==['50','3','1a—1n','2a—2n','da—dn']
    field('term1').fill('自定端子')
    field('count').select_option('4')
    assert [value(k) for k in ('term1','term3','term4')]==['自定端子','3a—3n','da—dn']
    field('hz').fill('60')
    assert ev("!cur.v.preset_hz && cur.v.hz==='60' && !cur.v.preset_count")
    ev("goto(0)")
    def click(name):
        page.get_by_role('button',name=name,exact=True).click()
    def pref(k):
        return page.locator('#modal [data-key="'+k+'"]')
    click('新建默认值')
    page.screenshot(path=Path('dist')/'defaults.png')
    pref('rh').fill('101')
    click('保存默认值')
    assert ev('modal.open')
    pref('rh').fill('65')
    pref('temp').fill('20.5')
    pref('tester').fill('本机人员')
    pref('nature').select_option('交接试验')
    pref('count').select_option('2')
    pref('hz').fill('60')
    click('保存默认值')
    assert not ev('modal.open')
    assert value('temp')=='23' and value('rh')=='56'
    ev('page()')
    page.context.set_offline(False)
    page.reload()
    page.context.set_offline(True)
    ev("create('pt')")
    assert [value(k) for k in ('temp','rh','tester','nature')]==['20.5','65','本机人员','交接试验']
    field('date').fill('2026-07-01')
    assert value('nature')=='交接试验'
    ev('goto(1)')
    assert value('count')=='2' and value('hz')=='60' and value('term2')=='da—dn'
    ev("page();create('ct');goto(1)")
    assert value('count')=='5' and value('hz')=='50' and value('term5')=='5S1—5S2'
    ev("page();create('tr');goto(1)")
    assert value('phase')=='三相' and value('hz')=='50'
    assert ev("!cur.v.system && !cur.v.tempR && !cur.v.kva && !cur.v.connection && !cur.v.review")
    ev("page();create('pt')")
    click('新建默认值')
    click('恢复初始值')
    click('保存默认值')
    ev("page();create('pt')")
    assert value('temp')=='23' and value('rh')=='56' and value('tester')=='' and value('nature')=='预防性试验'
    ev("goto(1)")
    assert value('count')=='3' and value('hz')=='50'
    print('PASS local preset persistence, validation, reset, device isolation, winding edits, 50 Hz and phase')
    assert not errors,errors
    browser.close()
