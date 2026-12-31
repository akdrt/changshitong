from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
out=Path('dist')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.dismiss())
 page.goto(os.getenv('APP_URL','http://127.0.0.1:8296/FieldTest-2.6.html'))
 page.context.set_offline(True);page.set_default_timeout(6500)
 ev=page.evaluate
 def click(n):page.get_by_role('button',name=n,exact=True).first.click()
 def enter(s):page.locator('#sourceText').fill(s)
 def check():page.locator('#photoChecked').check()
 def values():return ev("['A','B','C'].map(c=>cur.v['w0'+c+'0'])")
 def upload(name):
  with page.expect_file_chooser() as fc:click('相册')
  fc.value.set_files(str(out/'expanded'/name))
  page.wait_for_function("!$('#photoArea').hidden")
 def scan():
  click('识别选区')
  page.wait_for_function("!$('#photoArea button').disabled")
 ev("create('ct','w');goto(2)")
 click('拍照')
 assert ev("$('#singlePhoto').ariaPressed==='true' && $('#directionLabel').hidden")
 enter('1100 1200');click('核对单值')
 assert not ev("!!$('#photoChecked')")
 enter('OL');click('核对单值')
 assert not ev("!!$('#photoChecked')")
 enter('1500');click('核对单值');check();click('确认填入')
 assert values()==['1500',None,None]
 click('拍照');click('手抄记录')
 assert ev("$('#photoCount').value==='3'")
 enter('1110 1330');click('按顺序分配')
 assert not ev("!!$('#photoChecked')")
 enter('1110 / 1330');click('按顺序分配');check();click('确认填入')
 assert values()==['1500',None,None] # confirmation was dismissed
 enter('/ 1220 1330');click('按顺序分配');check();click('确认填入')
 assert values()==['1500','1220','1330']
 click('拍照');click('手抄记录')
 upload('sheet_blank/S200.jpg')
 click('对照原图逐格填')
 assert len(page.locator('#pendingReadings input:not([type=checkbox])').all())==3
 check();click('仪器单值')
 assert not ev("!!$('#photoChecked')") and values()==['1500','1220','1330']
 ev("modal.close();page();create('oilTest','oilBreak');goto(2)")
 click('拍照');upload('row/row-700.jpg');scan()
 assert not ev("$('#sourceText').value")
 click('手抄记录');page.locator('#photoCount').fill('3');scan()
 click('按顺序分配')
 assert ev("!!$('#photoChecked')")
 check();page.locator('#photoCount').fill('2')
 assert not ev("!!$('#photoChecked')")
 ev("modal.close();page();create('ct','w');goto(2)")
 click('拍照');click('手抄记录')
 upload('sheet_blank/S200.jpg')
 click('对照原图逐格填')
 fields=page.locator('#pendingReadings input:not([type=checkbox])')
 expected=json.loads((out/'expanded/sheets.json').read_text())[200]['want'].split()
 for i in [0,2]:fields.nth(i).fill(expected[i])
 check()
 for width in [320,360,390,420]:
  page.set_viewport_size({'width':width,'height':820})
  assert ev('modal.scrollWidth<=modal.clientWidth+1')
 page.screenshot(path='dist/paper26.png')
 click('确认填入')
 assert values()==[expected[0],None,expected[2]]
 ev("page();create('other');cur.extra=[{title:'仪表主读数',points:['测点 1','测点 2']}];cur.on=['extra0'];goto(2)")
 click('拍照');upload('videoD/D001.png');scan()
 print('D001',page.locator('#sourceText').input_value(),flush=True)
 assert page.locator('#sourceText').input_value()=='2.75'
 click('核对单值')
 assert page.locator('#photoChecked').is_disabled()
 page.locator('#photoRepeat').fill('2.57')
 assert page.locator('#photoChecked').is_disabled()
 page.locator('#photoRepeat').fill('2.75')
 check()
 page.screenshot(path='dist/meter26.png')
 assert not ev("cur.v.extra00_0")
 click('确认填入')
 assert ev("cur.v.extra00_0==='2.75' && !cur.v.extra01_0")
 assert not errors,errors
 print('PASS single, multiple, OL, photo, switch, three-phase skipped B, manual proof, overwrite cancel and resize')
 b.close()
