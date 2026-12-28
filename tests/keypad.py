from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-2.7.html')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.dismiss())
 page.set_default_timeout(5000)
 ev=page.evaluate
 page.goto(url)
 page.context.set_offline(True)
 ev("create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',tap:'1',cooltype:'干式',kva:'2000'});goto(2)")
 assert not page.get_by_text('语音输入').count()
 def tap(s):page.get_by_role('button',name=s,exact=True).first.click()
 def put(s):
  for x in s:page.locator('.keyGrid').get_by_role('button',name=x,exact=True).click()
 def current(i=0):return ev(f'cur.v[active(cur)[0].rows[{i}][3]]')
 tap('快填')
 assert ev("document.querySelector('#padCol').value")=='3'
 assert page.locator('#downColumn').is_checked()
 page.locator('#repeatRead').check()
 put('12.25')
 page.screenshot(path='dist/pad.png')
 tap('再次输入')
 assert page.locator('#padValue').inner_text()=='—' and current() is None
 put('122.5')
 tap('核对并保存')
 assert current() is None
 assert '不一致' in page.locator('#padStatus').inner_text()
 for n in ('12.25','12.27','12.25'):
  put(n);tap('再次输入');put(n);tap('核对并保存')
 assert [current(i) for i in range(3)]==['12.25','12.27','12.25']
 assert ev('inspect(cur).calc[active(cur)[0].rows[0][6]]')
 assert page.locator('#padCol').input_value()=='3'
 ev('modal.close()')
 tap('快填')
 put('50');tap('保存并下一格')
 assert current()=='12.25'
 ev("modal.close();page();create('oilTest','oilBreak');goto(2)")
 tap('快填')
 for n in ('41','42','43','44','45','46'):
  put(n);tap('保存并下一格')
 assert ev("inspect(cur).calc['=x_oilBreak_0_6']")=='43.5'
 assert page.locator('#padCol').input_value()=='1'
 assert '油样 2' in page.locator('#padRow').inner_text()
 ev("modal.close();page();create('ct','w');goto(2)")
 page.locator('#use_factory').uncheck()
 tap('快填')
 assert ev("!$('#padCol').innerText.includes('出厂')")
 put('>10000')
 for w,h in [(320,568),(360,740),(412,880)]:
  page.set_viewport_size({'width':w,'height':h})
  assert ev('modal.scrollWidth<=modal.clientWidth+1')
  page.screenshot(path='dist/pad'+str(w)+'.png')
 tap('重填');put('±.75')
 assert page.locator('#padValue').inner_text()=='-0.75'
 assert not errors,errors
 print('PASS double entry mismatch, overwrite, same-column, hidden references, calculations, signs, mobile layout')
