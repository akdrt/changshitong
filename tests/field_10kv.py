"""Offline regression for the 10 kV switch room workflow in a phone viewport."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, locale='zh-CN')
    page.set_default_timeout(5500)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.getenv('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate
    def click(title):
        page.get_by_role('button', name=title, exact=True).click()

    ev("window.Native={keepScreenOn:on=>window.keep=on};create('cable');resumeEntry(cur.id)")
    assert ev("keep && trialProgress(cur).total===27 && $('#padCount').innerText.includes('1 / 6')")
    for i, key in enumerate(['preA', 'preB', 'preC', 'postA', 'postB', 'postC']):
        page.locator('.keyGrid').get_by_text(str(i+1), exact=True).click()
        page.locator('.padActions .primary').click()
        assert ev('([k,n])=>+cur.v[k]===n && trialProgress(cur).total===27',[key,i+1])
    ev("modal.close();page();filterTasks($('[data-scope=todo]'));$('#taskSearch').value='电缆';records('电缆');resumeEntry(db.records[0].id)")
    assert ev("$('.locate').dataset.key==='startA'")
    ev("page()")
    assert ev("!keep && taskFilter==='todo' && $('#taskSearch').value==='电缆'")
    ev("picker()")
    page.locator('#findForm').fill('开关柜')
    assert ev("$('.chooseDevice b').innerText==='开关柜'")
    ev("modal.close();create('box');cur.v.w0A0='3000';goto(2)")
    assert ev("!$('#stage summary').innerText.includes('绕组') && !JSON.stringify(series(cur)).includes('绕组')")
    print('PASS six readings, stable plan, phase resume, task filter, screen flag and switchgear terminology')

    ev("page('library');configureDefaults()")
    page.locator('#modal [data-bind=ct][data-key=count]').select_option('2')
    click('保存默认值')
    ev("""page('assets');create('ct');Object.assign(cur.v,{unit:'模拟站',location:'一号柜',code:'01',model:'LZZBJ9',
        noA:'AA',system:'10',megger:'2500',irRange:'9999',medium:'浇注式'});chooseTests()""")
    page.locator('#modal input[value=ratio]').check()
    click('完成')
    click('返回台账')
    page.locator('#assetList button').first.click()
    click('复制为同型新设备')
    assert ev("""cur.v.count==='2' && cur.v.model==='LZZBJ9' && cur.v.unit==='模拟站' && !cur.v.code &&
        !cur.v.location && !cur.v.noA && cur.on.includes('ratio') && !cur.assetId""")
    ev("cur.v.location='二号柜';cur.v.code='02';scheduleTrials([cur])")
    click('创建任务')
    ev("edit(db.records[0].id);goto(2)")
    assert ev("cur.v.megger==='2500' && cur.v.irRange==='9999' && cur.on.includes('ratio')")
    click('试验条件')
    page.locator('#modal [data-key=secondaryMegger]').fill('500')
    click('保存条件')
    ev("Object.assign(cur.v,{w0A0:'3000',w1A0:'OL'});goto(2)")
    assert ev("""inspect(cur).requirements.w0A0 && !inspect(cur).requirements.w1A0 &&
        inspect(cur).byKey.w1A0.level==='review' && inspect(cur).byKey.secondaryRange &&
        !copyTrial(cur,true).v.secondaryMegger""")
    ev("db.records[1].tools=[{tool:'模拟表',number:'T-01',due:'2030-01-01'}];goto(2)")
    assert ev("$('#instrumentNumbers option').innerText==='T-01'")
    click('常用仪器')
    page.locator('#modal input').check()
    click('加入记录')
    assert ev("cur.tools.length===1 && cur.tools[0].number==='T-01'")
    ev("""Object.assign(cur.v,{review:'张工',reviewReason:'原意见',reviewDate:localDate(),verdict:'合格'});goto(2)""")
    page.locator('[data-key=due]').fill('2030-01-02')
    ev('goto(3)')
    assert ev("!cur.v.review && !cur.v.reviewDate && !cur.v.reviewReason && cur.v.verdict==='待复核'")
    click('恢复复核草稿')
    assert ev("cur.v.reviewReason==='原意见' && !cur.v.reviewDate && cur.v.verdict==='待复核'")
    ev("goto(2)")
    page.locator('[data-key=w0A0]').fill('4000')
    assert ev("!cur.v.review && !reviewDrafts.has(cur)")
    ev("page('assets');create('box')")
    assert ev("cur.v.unit==='模拟站'")
    print('PASS device defaults, duplication, schedule, split meters, tool reuse and draft isolation')

    ev("""page();create('tr','dc');Object.assign(cur.v,{system:'110',connection:'Dyn11',kva:'1000',cooltype:'干式'});goto(2)""")
    page.locator('#dcTap').select_option('Ⅲ')
    assert ev("""()=>{
      const rows=active(cur)[0].rows;
      rows.forEach(row=>cur.v[row[3]]='100');
      return trialProgress(cur).total===6 && parts(cur.v)[0].taps.length===5 &&
        !inspect(cur).items.some(i=>i.text.includes('未作同温')) && JSON.stringify(series(cur)).includes('Ⅲ');
    }""")
    page.locator('#dcTap').select_option('Ⅰ')
    assert ev("cur.v.dcTap==='Ⅲ'")
    ev("page('reports');filterBook('10 kV')")
    assert ev("all('#bookList .record:not([hidden])').length===1")
    print('PASS independent DC tap, measured data protection and exact voltage filter')
    assert ev("""async ()=>{
      const a=fresh('ct');a.on=['w'];
      Object.assign(a.v,{unit:'模拟站',code:'01',location:'1柜',temp:'18',rh:'45',tester:'王工',megger:'2500',
        medium:'浇注式',w0A0:'3000',system:'10'});
      const b=copyTrial(a,true);b.on=['ratio'];
      Object.assign(b.v,{temp:'20',rh:'42',tester:'李工',actual0_0:'200',ratio1:'200/1',layout:'金华组合版'});
      const m=combineTrials([a,b]);
      if(m.v.temp || m.v.rh || !inspect(m).requirements.w0A0 || m.v.layout!==undefined)return false;
      const pkg={format:handoffFormat,version:1,meta:{},records:[m]};
      const {records:[r]}=await readRecordFile(new File([JSON.stringify(pkg)],'test.json'));
      const csv=rawCSV([r]);
      const text=[];
      await dynamicPages(r,async canvas=>text.push(...canvas.printedText.map(t=>t.text)));
      const output=text.join('').replace(/\\s/g,'');
      return !output.includes('交流耐压') && csv.includes('分项试验条件') && r.projectConditions.w.rh==='45' && r.projectConditions.ratio.rh==='42'
        && ['王工','李工','18','45','20','42','2500'].every(s=>output.includes(s));
    }""")
    assert not errors, errors
    print('PASS project conditions in handoff JSON, CSV and rendered report')
    browser.close()
