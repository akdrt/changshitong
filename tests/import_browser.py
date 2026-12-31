from pathlib import Path
from playwright.sync_api import sync_playwright
from import_cases import cases,generate
import fitz,os,json
generate()
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-3.0.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 approve=True
 def dialog(d):
  if d.type=='confirm': d.accept() if approve else d.dismiss()
  else: errors.append(d.message);d.dismiss()
 page.on('dialog',dialog)
 page.set_default_timeout(8000)
 ev=page.evaluate
 page.goto(url)
 page.context.set_offline(True)
 def click(title):page.get_by_role('button',name=title,exact=True).first.click()
 def wait():
  page.wait_for_function("document.querySelector('#loadMsg')?.classList.contains('notice') || !!document.querySelector('#checkedImport')")
 def load(n,log=False):
  if log:page.locator('.importLauncher').click()
  else:click('导入数据')
  with page.expect_file_chooser() as fc:click('选择文件')
  fc.value.set_files(str(next(cases.glob('%02d-*'%n))))
  wait()
 def sheet(idx):
  page.locator('#sheetPick').select_option(str(idx))
  wait()
 def submit():
  assert page.locator('#checkedImport').count(),page.locator('#loadMsg').inner_text()
  assert page.locator('.filePanel .primary').is_disabled()
  page.locator('#checkedImport').check()
  click('确认导入')
 def rejected():
  assert page.locator('.filePanel .primary').is_disabled()
  assert not page.locator('#checkedImport').count()
  print('Rejected',page.locator('#loadMsg').inner_text()[:45])
 def saved():
  ev("""()=>{Object.assign(cur.v,{location:'模拟设备 '+db.records.length,unit:'示例光伏场站',date:'2026-04-21',basis:'演示数据，仅作软件测试',tester:'模拟人员',note:'非正式报告，不作现场依据',temp:'23',rh:'62'});
  cur.tools=[{tool:'模拟仪器',spec:'演示',number:'T01',due:'2027-04-20'}];save();page()}""")
 def vals(i):return ev(f'active(cur)[0].rows[{i}].slice(1).map(k=>cur.v[k]||inspect(cur).calc[k]||"")')
 for i in range(1,5):
  load(i,True)
  if i==4:
   rejected()
   page.locator('#logFormat').select_option('rc');wait()
  assert ev('db.records.length')==i-1
  submit()
  if i==1:
   assert vals(1)[2]=='' and vals(1)[5]=='OL' and vals(2)[2]=='0'
   assert ev('inspect(cur).warnings.length')==1
  if i==2:
   assert vals(1)[3]=='1.28' and vals(0)[4]=='模拟电池 A,1' and vals(1)[4]=='模拟电池 "B"'
  if i==3:assert vals(0)[2]=='-0.0006' and vals(1)==['100','0.0116','-0.0004','2.14','','0.1'],vals(1)
  if i==4:assert vals(2)[2:4]==['2.12','1.62']
  print('Log',i,vals(0))
  saved()
 ev("create('oilTest','oilBreak');goto(2)")
 click('导入数据')
 with page.expect_download() as dl:click('下载空表')
 assert '第1次' in dl.value.path().read_text(encoding='utf-8-sig')
 click('取消')
 load(5);submit()
 assert vals(0)==['41','42','43','44','45','46','43.5',''] and vals(1)[6]=='49.5'
 saved()
 ev("create('acb','acbR');goto(2)")
 load(5);rejected();sheet(1)
 page.screenshot(path='dist/proposal.png')
 assert not ev('cur.v.x_acbR_1_2')
 submit()
 assert ev('inspect(cur).warnings.length')==1
 assert [float(vals(i)[2]) for i in range(3)]==[50,55,48]
 saved()
 ev("create('tr','dc');cur.v.connection='Dyn11n11';goto(2)")
 load(5);sheet(2);submit()
 assert vals(15)[2]=='2.51' and vals(18)[2]=='2.61'
 saved()
 ev("create('ct','w');cur.v.medium='浇注式';cur.v.megger='2500';goto(2)")
 load(6);submit()
 # Legacy imports must leave all other cells, including the new measured voltage, blank.
 assert vals(0)==['','','','1000','','999','','>10000','',''],vals(0)
 assert ev("inspect(cur).byKey.w0B0.level")=='warn'
 saved()
 ev("create('oilTest','oilBreak');goto(2)")
 load(7);submit();assert vals(1)[6]=='49.5'
 ev("db.records.shift();save();page();create('moa','hv');goto(2)")
 assert ev("!document.querySelector('[data-key=\"=devA\"]').closest('.measure').querySelector('button')")
 click('批量录入')
 assert '偏差' not in page.locator('.readGrid').inner_text()
 click('取消')
 ev("keypad(0,2)")
 page.locator('#downColumn').check()
 click('跳过')
 assert '泄漏电流初值' in page.locator('#padRow').inner_text()
 ev('modal.close()')
 load(8);submit();assert ev("inspect(cur).calc['=u75A']")=='19.05'
 saved()
 ev("edit(db.records.find(r=>r.type==='acb').id);goto(2)")
 old=ev('JSON.stringify(cur)')
 load(9)
 for i in range(7):
  if i:sheet(i)
  rejected();assert ev('JSON.stringify(cur)')==old
 click('取消')
 load(10);approve=False;submit()
 assert ev('JSON.stringify(cur)')==old
 approve=True;click('确认导入')
 assert float(vals(0)[2])==45 and float(vals(1)[2])==55 and vals(1)[3]=='60'
 assert ev('inspect(cur).warnings.length')==0
 ev("""old=>{cur.v=JSON.parse(old).v;
 db.records.reverse();db.meta={title:'仪器日志及分项试验导入示例',org:'示例光伏场站',date:'2026-04-21',summary:'九份模拟记录，包含超量程、超限和缺少基准的示例，仅供验证数据录入与排版。'};save()}""",old)
 with page.expect_download(timeout=60000) as result:ev('exportPDF(db.records.map(r=>r.id),db.meta)')
 result.value.save_as(out/'Import-Sample.pdf')
 pdf=fitz.open(out/'Import-Sample.pdf')
 assert len(pdf)>=12
 for i,pg in enumerate(pdf):
  assert pg.get_images()
  pg.get_pixmap().save(out/('import%d.png'%i))
 with page.expect_download() as csv:ev('exportRaw(db.records.map(r=>r.id))')
 csv.value.save_as(out/'Import-Raw.csv')
 raw=(out/'Import-Raw.csv').read_text(encoding='utf-8-sig')
 assert '19.05' in raw and 'OL' in raw and ('超量程' in raw or '仪器状态 OL' in raw)
 with page.expect_download() as data:ev('exportBackup()')
 data.value.save_as(out/'Import-Demo.json')
 assert len(json.loads((out/'Import-Demo.json').read_text())['records'])==9
 # Load the exact demo as a user would, then check both the log and protection limits.
 ev("db.records=[];save();page()")
 with page.expect_file_chooser() as fc:ev('importBackup()')
 fc.value.set_files(str(out/'Import-Demo.json'))
 page.wait_for_function("db.records.length===9")
 assert ev("inspect(db.records[0]).warnings.length===1 && inspect(db.records[5]).warnings.length===1")
 assert not errors,errors
 print('PASS four instrument profiles, five projects, 7 rejections, blank and overwrite behavior, CSV, JSON and PDF pages',len(pdf))
