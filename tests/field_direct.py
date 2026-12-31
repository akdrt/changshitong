"""Offline mobile tests for the packaged app. Serve dist on 8294 first."""
import os
from playwright.sync_api import sync_playwright
url=os.getenv('APP_URL','http://127.0.0.1:8294/FieldTest-3.0.html')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page(viewport={'width':360,'height':760},locale='zh-CN')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(10000)
    page.goto(url)
    page.context.set_offline(True)
    ev=page.evaluate
    def tap(text):
        page.get_by_role('button',name=text,exact=True).first.click()
    def enter(text):
        for char in text:
            page.locator('.keyGrid').get_by_role('button',name=char,exact=True).click()
    def status():
        return page.locator('#padStatus').inner_text()
    def column():
        return page.locator('#padCol option:checked').inner_text()
    ev("""create('ct','w');Object.assign(cur.v,{unit:'模拟站',location:'1号柜',code:'101',noA:'A001',noB:'B001',noC:'C001',system:'35',medium:'浇注式',count:'1',w0A0:'2560',w0B0:'2777',date:'2024-03-12',tester:'旧记录',review:'旧审核',verdict:'合格'});cur.tools=[{tool:'原仪器'}];save();menu(cur.id)""")
    tap('同设备新试验')
    assert ev("cur.v.noB==='B001' && cur.v.code==='101' && cur.v.unit==='模拟站' && !cur.v.last && !cur.v.w0A0 && !cur.v.tester && !cur.v.review && cur.v.verdict==='待复核' && !cur.tools[0].tool")
    ev("cur.v.w0B0='1200';save();goto(2)")
    tap('试前连填')
    assert column().startswith('A相前')
    tap('查看上次读数')
    assert '2560' in page.locator('#padHistory').inner_text()
    assert not ev("cur.v.w0A0")
    enter('950')
    assert '异常' in status() and '1000' in status()
    assert not ev("cur.v.w0A0 || JSON.parse(localStorage.getItem(storeKey)).records[0].v.w0A0")
    page.screenshot(path='dist/direct-warn.png')
    tap('保存并下一格')
    assert column().startswith('C相前') and ev("cur.v.w0A0==='950' && cur.v.w0B0==='1200' && !cur.v.w0A1")
    tap('关闭')
    tap('试前连填')
    assert column().startswith('C相前')
    enter('3500')
    tap('保存并下一格')
    assert column().startswith('A相前') and '1S1' in page.locator('#padRow').inner_text()
    tap('撤销')
    assert not ev('cur.v.w0C0')
    tap('关闭')
    tap('试后连填')
    assert column().startswith('A相后') and ev("$('#padHistory').hidden")
    tap('关闭')
    assert not ev("rawCSV([cur]).includes('2560') || JSON.stringify(series(cur)).includes('2560')")
    print('PASS same-device retest, read-only history, draft warning, skip B, resume C, undo, before/after and export isolation')
    assert ev("""()=>{
      const old=db.records[1], g=active(cur)[0];
      const lookup=(records,key='w0A0')=>previousReadings(cur,g,records)?.values.get(key);
      if(lookup([old])!=='2560')return false;
      if(lookup([old,{...old,id:'twin'}]))return false;
      for(const [key,v] of Object.entries({unit:'其他站',location:'另一个柜',code:'102',system:'110',count:'3',term1:'2S1',noA:'NEW',date:'2099-01-01'})){
        if(lookup([{...old,v:{...old.v,[key]:v}}]))return false;
      }
      const copy={...old,id:'other',v:{...old.v,date:'2023-03-12',w0A0:'2222'}};
      if(lookup([copy,old])!=='2560')return false;
      cur.v.noA=old.v.noA='';
      return !lookup([old]) && lookup([old],'w0B0')==='2777';
    }""")
    print('PASS ambiguous dates, future tests, missing or replaced IDs, winding and site mismatches')
    ev("""page();create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',dcOrder:'AC',tap:'Ⅰ',cooltype:'干式',kva:'2000',omit_previous:'1',omit_factory:'1'});goto(2)""")
    tap('现场连填')
    for pair in ['A-B','A-C']:
        assert pair in page.locator('#padRow').inner_text()
        enter('10')
        tap('保存并下一格')
    assert 'B-C' in page.locator('#padRow').inner_text()
    enter('12')
    assert '间差' in status() and '异常' in status(),status()
    assert not ev("cur.v[active(cur)[0].rows[2][1]]")
    page.screenshot(path='dist/direct-tr.png')
    tap('保存并下一格')
    assert ev("active(cur)[0].rows.slice(0,3).map(r=>cur.v[r[1]])")==['10','10','12']
    tap('关闭')
    ev("page();create('oilTest','oilBreak');goto(2)")
    tap('现场连填')
    for value in ['51','49','49','50','50']:
        enter(value);tap('保存并下一格')
    enter('50')
    assert '49.83' in status(),status()
    tap('保存并下一格')
    assert '油样 2' in page.locator('#padRow').inner_text() and '第1次' in column()
    tap('关闭')
    print('PASS terminal order, live phase difference, oil mean and skipping sample ID')
    ev("page();create('vcb','loop');Object.assign(cur.v,{serial:'VCB001',loopB:'88',loopC:'80'});goto(2)")
    tap('现场连填')
    assert ev("$('#padRow').innerText.includes('实测')")
    enter('90')
    tap('保存并完成')
    assert ev("cur.v.loopA==='90' && !cur.v.factoryA && !cur.v.maxA && !cur.v.currentA")
    tap('撤销')
    assert not ev('cur.v.loopA')
    enter('89');tap('保存并完成');tap('完成')
    assert not ev('modal.open')
    ev("page();create('moa','ir');Object.assign(cur.v,{nature:'交接试验',system:'110',megger:'5000'});goto(2)")
    tap('现场连填')
    enter('1500')
    assert '异常' in status(),status()
    for width,height in [(320,568),(360,760),(412,890)]:
        page.set_viewport_size({'width':width,'height':height})
        assert ev('modal.scrollWidth<=modal.clientWidth+1')
        page.screenshot(path='dist/direct-'+str(width)+'.png')
    tap('关闭')
    ev("cur.v.system='35';goto(2)")
    tap('现场连填');enter('1500')
    assert '范围内' in status(),status()
    assert not errors,errors
    print('PASS last undo, no reference writes, voltage thresholds and 320 to 412 px')
    b.close()
