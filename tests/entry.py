from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,os
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-2.2.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 page.set_default_timeout(12000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d: d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 ev=page.evaluate
 page.goto(url)
 page.context.set_offline(True)
 def click(title):
  page.get_by_role('button',name=title,exact=True).first.click()
 ev("""()=>{create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',tap:'1',tempP:'20',tempF:'75',metal:'铜',tempR:'20',kva:'2000',cooltype:'干式'});
 const r=active(cur)[0].rows;
 r.slice(0,3).forEach((a,i)=>{cur.v[a[1]]='121.12';cur.v[a[2]]='116.29';cur.v[a[3]]='100'});
 goto(2)}""")
 assert ev("inspect(cur).warnings.length")==3
 page.locator('#use_factory').uncheck()
 page.locator('#use_previous').uncheck()
 assert ev("inspect(cur).warnings.length")==0
 assert ev("Object.keys(inspect(cur).calc).every(k=>k.startsWith('=D')) && Object.keys(inspect(cur).calc).length===3")
 assert ev("!(/121.12|116.29|出厂|上次/.test(rawCSV([cur])+JSON.stringify(series(cur))))")
 assert ev("!plate(cur).includes('tempP') && !plate(cur).includes('tempF')")
 page.screenshot(path=out/'comparison.png')
 ev("goto(1)")
 page.locator('#use_previous').check()
 ev("goto(2)")
 assert ev("inspect(cur).warnings.length")==3
 assert ev("active(cur)[0].heads.length")==6
 ev("page();create('oilTest','oilBreak');goto(2)")
 click('拍照 / 语音')
 doc=fitz.open()
 pg=doc.new_page(width=480,height=86)
 pg.insert_text((24,56),'41   42   43   44   45   46',fontname='helv',fontsize=38)
 pg.get_pixmap(matrix=fitz.Matrix(2,2)).save(out/'readings.png')
 with page.expect_file_chooser() as fc:click('相册')
 fc.value.set_files(str(out/'readings.png'))
 click('识别选区')
 page.wait_for_function("!document.querySelector('#sourceText').disabled && document.querySelector('#sourceText').value.length>0")
 print('OCR readings',page.locator('#sourceText').input_value())
 assert ev("readingTokens($('#sourceText').value).join(' ')")=='41 42 43 44 45 46'
 click('按顺序分配')
 assert ev("!cur.v.x_oilBreak_0_0")
 page.screenshot(path=out/'entry.png')
 click('确认填入')
 assert ev("inspect(cur).calc['=x_oilBreak_0_6']")=='43.5'
 click('拍照 / 语音')
 ev("window.Native={dictate(id){voiceResult(id,'四一点二 五一')}}")
 click('语音输入'); click('按顺序分配')
 assert page.locator('#modal .fields input').first.input_value()=='41.2'
 ev("window.Native={dictate(id){voiceResult(id,'测量结果是四十二点五，结束')}}")
 click('再读核对')
 assert page.get_by_role('button',name='按顺序分配').is_disabled()
 click('取消')
 assert ev("cur.v.x_oilBreak_0_0")=='41'
 ev("delete window.Native;window.webkitSpeechRecognition=window.SpeechRecognition=class {start(){this.onresult({results:[[{transcript:'四七点五'}]]})} abort(){}};void 0")
 click('拍照 / 语音');click('语音输入');click('按顺序分配');click('确认填入')
 assert ev("cur.v.x_oilBreak_0_0")=='47.5'
 assert not errors,errors
 print('PASS optional references, real printed photo OCR, simulated Android/browser speech, confirmation and cancel')
 ev("page();create('tr','dc');cur.v.connection='Dyn11';cur.v.tap='1';goto(2)")
 click('批量录入')
 page.locator('.readGrid input').nth(2).focus()
 page.locator('#blockValues').fill('1\t2')
 click('预填到表格')
 assert '超出' in page.locator('#batchMsg').inner_text()
 page.locator('#blockValues').fill('101.51\n102.45\n100.25')
 click('预填到表格')
 assert not ev('cur.v[active(cur)[0].rows[0][3]]')
 page.screenshot(path=out/'batch.png')
 click('确认填入')
 assert ev("active(cur)[0].rows.slice(0,3).map(a=>cur.v[a[3]])")==['101.51','102.45','100.25']
 assert ev("inspect(cur).calc[active(cur)[0].rows[0][6]]")
 click('批量录入')
 page.locator('#blockValues').fill('100\t\t\n102\t99\t')
 click('预填到表格')
 click('确认填入')
 assert ev("cur.v[active(cur)[0].rows[1][3]]")=='102.45'
 assert ev("cur.v[active(cur)[0].rows[1][2]]")=='99'
 assert not errors,errors
 print('PASS batch preview, bounds, blanks and derived results')
