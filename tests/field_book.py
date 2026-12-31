"""Build a full synthetic station book from browser.py and templates_browser.py fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,os,json
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-3.0.html')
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
     system:'35',rating:'26/35',size:'3×240',len:'650',insType:'橡塑',ends:'1号箱变至集电一线环网柜',
     temp:'22',rh:'56',note:'模拟数据，仅演示选项与分相填写。',
     preA:'>10000',preB:'9600',preC:'9800',startA:'A',startB:'B',startC:'C',
     finishA:'A',finishB:'B',finishC:'C',matchA:'一致',matchB:'一致',matchC:'一致'});
   cable.tools=[rs[0].tools[0]];
   rs.splice(3,0,cable);
   const main=fresh('tr');
   main.on=['dc','withstand','core'];
   Object.assign(main.v,{location:'1号主变',date:'2026-04-20',tester:'演示',connection:'YNd11',
     model:'SZ-50000/110',cooltype:'油浸式',kva:'50000',volts:'110/35 kV',metal:'铜',tempR:'25',tap:'Ⅲ',
     withstand0_0:'26300',withstand1_0:'22500',core1_0:'8800',core2_0:'9600',
     note:'主变本体油样另见绝缘油分项。'});
   main.tools=rs[1].tools;
   const winding=active(main).find(g=>g.id==='dc');
   winding.rows.forEach((row,i)=>main.v[row[3]]=['129.51','129.47','129.53','33.20','33.23','33.21'][i]);
   rs.splice(4,0,main);
   const codes=['CT-01','BT-01','MOA-01','CBL-01','T-01','OIL-01','RMU-01','ACB-01','CVT-01','PR-01','QF-01','PV-01','IR-01','DC-01'];
   rs.forEach((r,i)=>{r.v.unit='示例光伏电站';r.v.code=codes[i]});
   const classes=['35','35','35','35','110','110','35','0.4','110','35','110','','',''];
   rs.forEach((r,i)=>{if(classes[i])r.v.system=classes[i]});
   Object.assign(rs[5].v,{oilStage:'变压器运行油',oilElectrode:'GB/T 507 平板电极'});
   const backup=fresh('cable');
   backup.on=['main','phase'];
   Object.assign(backup.v,{code:'CBL-02',unit:'示例光伏电站',location:'站用备用电缆',system:'10',
     date:'2026-04-21',tester:'示例',rating:'8.7/10',size:'3×95',model:'YJY22',len:'120',insType:'橡塑',
     temp:'23',rh:'55',ends:'站用备用进线至站用变',preA:'6800',preB:'7100',preC:'6950',
     startA:'A',startB:'B',startC:'C',finishA:'A',finishB:'B',finishC:'C',matchA:'一致',matchB:'一致',matchC:'一致'});
   backup.tools=cable.tools;rs.push(backup);
   if(ledgerIssues(rs).length)throw Error('台账冲突');
   if(rs.some(r=>inspect(r).issues.length))throw Error(JSON.stringify(rs.map(r=>inspect(r).issues)));

   db.records=rs;
   db.meta={title:'示例光伏电站电气设备预防性试验报告',number:'DEMO-2026-01',project:'DEMO-PV',place:'示例光伏电站升压站及光伏区',
     org:'排版演示 · 全部数据为模拟值',date:'2026-04-22',keys:'预防性试验、模拟记录',
     topology:'光伏组串 → 汇流箱 → 逆变器 → 1号箱变（0.8/35 kV）\\n35 kV 集电一线 → 1号主变（35/110 kV）→ 110 kV 并网断路器',
     summary:'本册包含十五份模拟记录，含独立 10 kV 站用备用进线，未经签审。'};
   save();page();
 }""",cases)
 with page.expect_download() as f:ev('exportBackup()')
 f.value.save_as(out/'Station-Demo.json')
 ev('db.records=[];db.meta={};save();page()')
 with page.expect_file_chooser() as f:ev('importBackup()')
 f.value.set_files(str(out/'Station-Demo.json'))
 page.wait_for_function('db.records.length===15')
 plan=ev("bookPlan(db.records,db.meta)")
 assert ev('''async()=>{const r=structuredClone(db.records[0]);delete r.v.code;
    const count=await dynamicPages(r,null);
    for (const layout of ['自动选版','长兴原版','金华组合版']){
      r.v.layout=layout;
      const part=(await bookPlan([r],db.meta)).parts[0];
      if (part.count!==count || part.fixed) return false;
    }
    return true;}''')
 assert not ev("JSON.stringify(series(db.records[3])).includes('主绝缘交流耐压')")
 ev("page('reports');selectAll()")
 with page.expect_download(timeout=60000) as f:
  page.get_by_role('button',name='导出 PDF',exact=True).click()
 f.value.save_as(out/'Station.pdf')
 pdf=fitz.open(out/'Station.pdf')
 assert len(pdf)==plan['total']==int(plan['spans'][-1].split('–')[-1])
 for i,pg in enumerate(pdf):
  assert len(pg.get_images())==1
  if i in (2,3,6,7,8):pg.get_pixmap().save(out/f'station{i}.png')
 # Read back actual PDF text. The JSON still carries private comparison readings.
 texts=[pg.get_text() for pg in pdf]
 for i,s in enumerate(texts[1:],2):
  assert f'第 {i} 页 / 共 {len(pdf)} 页' in s,(i,s[-60:])
 records=json.loads((out/'Station-Demo.json').read_text())['records']
 for record,span in zip(records,plan['spans']):
  start=int(span.split('–')[0])-1
  assert record['v']['code'] in texts[start] and record['v']['code'] in texts[plan['front']]
  assert record['v']['date'] in texts[start]
  for tool in record['tools']:
   assert tool['number'] in texts[start] and tool['number'] in texts[2]
 assert 'MΩ' in texts[4] and '一次绕组对二次及地' in texts[4] and '交流耐压' not in texts[4]
 assert all(s in texts[5] for s in ('高压侧 Ⅲ','648.6','1.365','实测 (mΩ)','0.031','0.146'))
 assert not any(s in texts[5] for s in ('参考温度','上次 (mΩ)','出厂 (mΩ)','偏差 (%)','折算','647'))
 assert any(k.startswith('Pd_') and v=='647' for k,v in records[1]['v'].items())
 assert 'U₁mA' in texts[6] and 'μL/L' in texts[9] and 'S-02' in texts[9]
 assert all(s in texts[12] for s in ('1.0002','0.9998','1.0001','0.2','0.12'))
 assert all(s in texts[14] for s in ('SF₆','直阻 (Ω)','分闸Ⅱ','回路电阻','μΩ'))
 assert '6742.5' in texts[15] and texts[15].count('支路 3')==2
 assert all(s in texts[17] for s in ('110','96','80','放出占比','停止原因','不作容量鉴定'))
 for j in (0,1,2,3,4,5,6,7,8,9,10,14):
  level=records[j]['v']['system']
  assert '等级：'+level+' kV' in texts[int(plan['spans'][j].split('–')[0])-1]
 assert '等级 (kV)' in texts[plan['front']]
 assert '8.7/10' in texts[-1] and '26/35' in texts[7]
 assert not errors,errors
 print('PASS 15 records, JSON reimport, legacy CT layouts and complete PDF',len(pdf),plan['spans'])
 b.close()
