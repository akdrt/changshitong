"""Mobile interaction checks for the 10 kV on-site retest."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, locale='zh-CN')
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(os.environ.get('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate

    def field(key, area='#stage'):
        return page.locator(f'{area} [data-key="{key}"]')

    def click(title):
        page.get_by_role('button', name=title, exact=True).first.click()

    for kind in ['ct', 'pt']:
        ev("""type=>{page();create(type,'ratio'); Object.assign(cur.v,{count:'1',ratio1:'100/1',noA:'T1',noC:'T2',
          unit:'模拟站',location:'模拟柜',tester:'试验员',date:'2026-04-20',system:'10',layout:'金华组合版'});
          cur.tools=[{tool:'模拟表',number:'T0',due:'2027-01-01'}];goto(2)}""",kind)
        click('试验条件')
        assert field('ctptPhases','#modal').input_value()=='ABC'
        field('ctptPhases','#modal').select_option('AC')
        click('保存条件')
        assert ev("trialProgress(cur).total===2 && !reportChecks(cur).some(x=>x.key==='noB')")
        assert ev("JSON.parse(localStorage.getItem(storeKey)).records.find(r=>r.id===cur.id).v.ctptPhases==='AC'")
        ev('resumeEntry(cur.id)')
        assert ev("$('#padCount').textContent.includes('1 / 2')")
        ev('modal.close();goto(2)')
        for key,value in [('actual0_0','100'),('actual1_0','/'),('actual2_0','100')]:
            field(key).fill(value)
        ev("Object.assign(cur.v,{review:'审核人',reviewDate:'2026-04-21'});goto(3)")
        assert ev("""!passBlockers(cur).length && trialProgress(cur).done===2 &&
          !JSON.stringify(series(cur)).includes('B相 ') && rawCSV([cur]).includes('AC')""")
        field('verdict').select_option('合格')
        assert ev("cur.v.verdict==='合格'")
        ev('goto(2)')
        field('actual1_0').fill('100')
        assert ev("inspect(cur).required.some(x=>x.includes('B相已有实测'))")
    print('PASS AC CT and PT phase selection, resume, report, completion and stray B readings')

    ev("""page();create('ct','w');cur.v.count='1';goto(2)""")
    for k,x in [('w0u','42'),('w0f','50'),('w0t','1')]:
        field(k).fill(x)
    assert ev("inspect(cur).required.some(x=>x.includes('实测耐压'))")
    field('w0testU').fill('32')
    page.locator('#use_factory').uncheck()
    assert ev("""!$('[data-key=w0u]') && !inspect(cur).required.length &&
      JSON.stringify(series(cur)).includes('实测耐压') && rawCSV([cur]).includes('32')""")
    ev("""page();create('tr','dc');Object.assign(cur.v,{connection:'其他',windings:'D,yn',tap:'Ⅰ,Ⅱ'});
      window.low=active(cur)[0].rows.at(-1)[3];cur.v[low]='1.28';
      cur.v[active(cur)[0].rows[0][3]]='12';save();goto(1)""")
    windings=field('windings')
    windings.press('End')
    windings.press_sequentially(',y')
    assert windings.input_value()=='D,yn,y' and ev("cur.v.windings==='D,yn'")
    windings.press_sequentially('n')
    windings.blur()
    assert ev("cur.v.windings==='D,yn,yn' && cur.v[low]==='1.28' && !unmappedReadings(cur).length")
    windings.fill('D,y')
    windings.blur()
    assert windings.input_value()=='D,yn,yn'
    tap=field('tap')
    tap.fill('Ⅱ')
    assert tap.input_value()=='Ⅱ' and ev("cur.v.tap==='Ⅰ,Ⅱ'")
    tap.fill('Ⅰ,Ⅱ,Ⅲ')
    tap.blur()
    assert ev("cur.v.tap==='Ⅰ,Ⅱ,Ⅲ' && cur.v[low]==='1.28'")
    print('PASS CT measured vs factory withstand, structural edits commit on change')

    def sign(step):
        ev("""step=>{Object.assign(cur.v,{review:'测试审核',reviewReason:'复核意见',reviewDate:localDate(),verdict:'合格'});goto(step)}""",step)

    def recover():
        assert ev("""cur.v.verdict==='待复核' && !cur.v.review && !cur.v.reviewDate &&
          !cur.v.reviewReason && reviewDrafts.has(cur)""")
        ev('goto(3)')
        click('恢复复核草稿')
        assert ev("""cur.v.review==='测试审核' && cur.v.reviewReason==='复核意见' &&
          cur.v.verdict==='待复核' && !cur.v.reviewDate""")

    ev("""page();create('moa','ir');cur.tools=[{}];db.records[1].tools=[{tool:'主兆欧表',number:'T-02',due:'2030-01-01'}]""")
    for key in ['noA','noB','noC','modA','modB','modC','madeA','madeB','madeC']:
        sign(1)
        field(key).fill('2025-01-01' if key.startswith('made') else key+'123')
        recover()
    sign(2)
    click('常用仪器')
    page.locator('#modal label').filter(has_text='T-02').locator('input').check()
    click('加入记录')
    recover()
    ev("page();create('cable','main');cur.tools=[{}]")
    for key in ['tool','spec','number','due']:
        sign(2)
        field(key).fill('2030-01-02' if key=='due' else '测试'+key)
        recover()
    sign(2)
    field('number').fill('T-02')
    field('number').blur()
    recover()
    sign(0)
    field('code').fill('SIM01')
    recover()
    ev("page();create('tr','dc')")
    for key in ['serial','maker','model','made']:
        sign(1)
        field(key).fill('2025-01-01' if key=='made' else '测试'+key)
        recover()
    sign(1)
    field('kva').fill('1600')
    assert ev("!reviewDrafts.has(cur) && !cur.v.review")
    print('PASS metadata and saved tools retain only draft text, criteria invalidate it')
    ev("""page();create('ct','w');cur.projectStaff={w:'甲'};
      cur.projectConditions={w:{temp:'19',rh:'53',megger:'2500'}};goto(2)""")
    click('试验条件')
    assert '见下方分项试验条件' in page.locator('#modal').inner_text()
    assert not field('temp','#modal').count() and not field('megger','#modal').count()
    click('取消')
    ev('delete cur.projectConditions;goto(2)')
    click('试验条件')
    assert '见下方分项试验条件' not in page.locator('#modal').inner_text()
    assert not errors, errors
    print('PASS merged and independent condition dialogs')
    browser.close()
