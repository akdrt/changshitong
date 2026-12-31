"""Replay misread crops from a private benchmark folder (results.csv and inputs/*.png)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,csv
src=Path(sys.argv[1])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.getenv('APP_URL','http://127.0.0.1:8291/FieldTest-3.0.html'))
 page.context.set_offline(True)
 page.set_default_timeout(8000)
 ev=page.evaluate
 def click(n):page.get_by_role('button',name=n,exact=True).first.click()
 rows=list(csv.reader((src/'results.csv').open(encoding='utf-8-sig')))[1:]
 n=0
 for key,typ,gt,pred,result,ids in rows:
  if result!='错误候选':continue
  ev("page();create('moa','ir');goto(2)")
  click('拍照')
  before=ev('JSON.stringify(cur.v)')
  with page.expect_file_chooser() as fc:click('相册')
  fc.value.set_files(str(src/'inputs'/(key+'.png')))
  page.wait_for_function("!$('#photoArea').hidden")
  click('识别选区')
  page.wait_for_function("!$('#photoArea button').disabled")
  assert ev("$('#sourceText').value")==pred
  click('核对单值')
  repeat=page.locator('#photoRepeat')
  candidate=page.locator('#pendingReadings input').first
  check=page.locator('#photoChecked')
  save=page.locator('.capturePanel .primary')
  assert check.is_disabled() and save.is_disabled()
  repeat.fill(gt)
  assert check.is_disabled() and save.is_disabled() and ev("JSON.stringify(cur.v)")==before
  if gt=='2100':page.screenshot(path='dist/PhotoRecheck.png')
  candidate.fill(gt)
  assert repeat.input_value()=='' and check.is_disabled()
  repeat.fill(gt)
  check.check()
  repeat.fill(pred)
  assert not check.is_checked() and save.is_disabled()
  repeat.fill(gt)
  check.check()
  click('确认填入')
  assert ev("cur.v.bodyA")==gt and not ev("cur.v.bodyB")
  n+=1
 assert n>0 and not errors,errors
 print('PASS',n,'mismatches blocked, edits reset confirmation, corrected strings preserved')
 b.close()
