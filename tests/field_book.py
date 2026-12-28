"""Build a full synthetic station book from browser.py and templates_browser.py fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,os,json
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-2.6.html')
cases=[r for file in ('test.json','Examples.json') for r in json.loads((out/file).read_text())['records']]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 page.goto(url)
 page.context.set_offline(True)
 ev=page.evaluate
 ev("""rs=>{
   const cable=fresh('cable');
   cable.on=['main','phase'];
   Object.assign(cable.v,{location:'集电一线电缆',date:'2026-04-15',tester:'示例',model:'YJY22',
     system:'35',rating:'26/35',size:'3×240',len:'650',insType:'橡塑',ends:'1 号箱变至升压站集电柜',
     temp:'22',rh:'56',note:'模拟数据，仅演示选项与分相填写。',
     preA:'>10000',preB:'9600',preC:'9800',startA:'A',startB:'B',startC:'C',
     finishA:'A',finishB:'B',finishC:'C',matchA:'一致',matchB:'一致',matchC:'一致'});
   cable.tools=[rs[0].tools[0]];
   rs.splice(3,0,cable);
   for(const r of rs)r.v.unit='示例光伏电站';
   db.records=rs;
   db.meta={title:'示例光伏电站电气设备预防性试验报告',number:'DEMO-2026-01',project:'DEMO-PV',place:'示例光伏电站升压站及光伏区',
     org:'排版演示 · 全部数据为模拟值',date:'2026-04-22',keys:'预防性试验、模拟记录',
     summary:'本册包含十三份设备与专项记录。所有试验数据均为模拟值，未签审，仅供核对软件录入和分页效果。'};
   save();page();
 }""",cases)
 with page.expect_download() as f:ev('exportBackup()')
 f.value.save_as(out/'Station-Demo.json')
 ev('db.records=[];db.meta={};save();page()')
 with page.expect_file_chooser() as f:ev('importBackup()')
 f.value.set_files(str(out/'Station-Demo.json'))
 page.wait_for_function('db.records.length===13')
 plan=ev("bookPlan(db.records,db.meta)")
 assert plan['parts'][0]['fixed'] and plan['parts'][0]['count']==2
 assert not ev("JSON.stringify(series(db.records[3])).includes('主绝缘交流耐压')")
 with page.expect_download(timeout=60000) as f:ev('exportPDF(db.records.map(r=>r.id),db.meta)')
 f.value.save_as(out/'Station.pdf')
 pdf=fitz.open(out/'Station.pdf')
 assert len(pdf)==plan['total']==int(plan['spans'][-1].split('–')[-1])
 for i,pg in enumerate(pdf):
  assert len(pg.get_images())==1
  if i in (2,3,6,7,8):pg.get_pixmap().save(out/f'station{i}.png')
 assert not errors,errors
 print('PASS 13 records, JSON reimport, fixed CT pages and complete PDF',len(pdf),plan['spans'])
 b.close()
