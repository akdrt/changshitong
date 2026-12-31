"""Mobile regression for mixed reporting conventions, legacy readings and signed review checks."""
from pathlib import Path
import os,csv,io,fitz
from playwright.sync_api import sync_playwright
out=Path('dist')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 alerts=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (alerts.append(d.message),d.dismiss()))
 page.goto(os.getenv('APP_URL','http://127.0.0.1:8291/FieldTest-3.0.html'))
 page.context.set_offline(True)
 page.set_default_timeout(7000)
 ev=page.evaluate
 def field(name):return page.locator('[data-key="'+name+'"]')
 def blocked():return page.locator('[data-key="verdict"] option[value="合格"]').evaluate('e=>e.disabled')
 def mobile():
  for w in (320,360,390,412):
   page.set_viewport_size({'width':w,'height':844})
   assert ev('document.documentElement.scrollWidth<=innerWidth+1'),w
 def record(kind,projects,values):
  ev("""([k,ids,v])=>{page();create(k,ids);
    const instruments={box:['导电回路电阻测试仪','开关机械特性测试仪'],moa:['绝缘电阻表'],tr:['变压器直流电阻测试仪'],oilTest:['绝缘油介电强度测试仪']};
    cur.tools=(instruments[k]||[]).map((tool,i)=>({tool,spec:'模拟型号',number:k.toUpperCase()+'-SIM-'+(i+1),due:'2027-01-01'}));
    Object.assign(cur.v,{date:'2026-04-20',unit:'示例光伏电站',
    system:'10',tester:'演示',weather:'晴',temp:'20',rh:'48'},v);goto(2)}""",[kind,projects,values])
 record('vcb','timing',{})
 page.get_by_role('button',name='录入整机时间与同期性').click()
 assert ev('cur.on')==['wholeTime']
 ev("cur.on.push('timing');goto(2)")
 field('clA').fill('70')
 assert '整机' in page.locator('#resultstiming').inner_text()
 for k,v in [('clB','71.2'),('clC','70.6')]:field(k).fill(v)
 assert ev('inspect(cur).calc.clDiff')=='1.2'
 ev("cur.v.wholeCloseDiff='1.4';refresh()")
 assert ev("inspect(cur).byKey.wholeCloseDiff.level")=='review'
 assert '三相计算' in ev('rawCSV([cur])')
 ev('db.records=[];save();page()')
 record('box','wholeTime loop',dict(code='SW-01',model='XGN15-12',kv='12',location='10 kV 站用进线柜',
     note='整机时间按原记录列示，原记录未区分同期性方向。'))
 page.locator('#statusloop').click()
 page.locator('#statuswholeTime').click()
 for k,v in [('wholeClose','70'),('wholeOpen','45'),('wholeUnknownDiff','1.2')]:field(k).fill(v)
 mobile()
 page.screenshot(path=out/'WholeTime.png')
 page.locator('#statusloop').click()
 for k,v in zip('ABC',['82','75','76']):field('loop'+k).fill(v)
 assert ev('!cur.v.clA && !cur.v.opA && !inspect(cur).calc.clDiff')
 assert '1.2' in ev('rawCSV([cur])')
 record('tr','dc',dict(code='T-01',location='站用变压器',model='S11-M-250/10',connection='Dyn11',
     kva='250',tempR='13',cooltype='油浸式',tap='Ⅰ,Ⅴ',omit_factory='1',omit_previous='1'))
 order=page.locator('#dcOrder')
 order.select_option('AC')
 mobile()
 vals=['4330.4','4299.6','4324.9','3860.6','3835.4','3856.5','3.0088','2.9956','3.0374']
 for i,v in enumerate(vals):page.locator('.measure input:not([readonly])').nth(i).fill(v)
 order.select_option('CA')
 assert ev('active(cur)[0].rows.map(row=>cur.v[row[1]])')==[vals[i] for i in (0,2,1,3,5,4,6,7,8)]
 order.select_option('AC')
 assert ev('active(cur)[0].rows.map(row=>cur.v[row[1]])')==vals
 assert ev('active(cur)[0].rows.map(row=>inspect(cur).calc[row[2]])')==['0.713']*3+['0.654']*3+['1.387']*3
 assert 'A-C' in ev('rawCSV([cur])')
 record('moa','ir',dict(code='MOA-01',location='10 kV 进线避雷器',moatype='无串联间隙',megger='2500'))
 page.get_by_role('button',name='快填',exact=True).first.click()
 page.locator('#padMeter').get_by_text('∞',exact=True).click()
 page.get_by_role('button',name='保存并下一格',exact=True).click()
 assert ev("cur.v.bodyA")== '∞'
 ev("modal.close()")
 field('bodyB').fill('OL')
 field('bodyC').fill('超量程')
 ev('goto(3)')
 assert blocked() and '量程上限' in page.locator('#passStatus').inner_text()
 ev("cur.v.verdict='合格';validSet([cur.id],true)")
 assert len(alerts)==1 and '量程上限' in alerts.pop()
 ev("cur.v.verdict='待复核';goto(1)")
 field('irRange').fill('10000')
 ev('goto(3)')
 assert blocked()
 field('review').fill('测试审核')
 field('reviewDate').fill('2026-04-19')
 field('reviewReason').fill('模拟复核意见')
 assert blocked()
 field('reviewDate').fill('2026-04-21')
 assert not blocked()
 field('verdict').select_option('合格')
 assert ev('!!validSet([cur.id],false)')
 field('reviewReason').fill('')
 assert blocked() and ev('cur.v.verdict')=='待复核'
 field('reviewReason').fill('已核实量程')
 field('verdict').select_option('合格')
 ev('goto(2)')
 field('bodyC').fill('>10000')
 assert ev("!cur.v.reviewReason && !cur.v.review && !cur.v.reviewDate && cur.v.verdict==='待复核'")
 ev('goto(3)')
 field('reviewReason').fill('A、B 相保留仪表原示值，待现场复核接线和量程。')
 assert '原示值' in ev('rawCSV([cur])')
 mobile()
 record('oilTest','oilBreak',dict(code='OIL-01',basis='DL/T 596-2021 表 48',location='主变本体油',host='主变',system='110',sampleNo='YL-01'))
 for i,v in enumerate(['59.6','68.8','61.9','72.1','67.6','52.1']):field('x_oilBreak_0_'+str(i)).fill(v)
 assert ev("inspect(cur).calc['=x_oilBreak_0_6']")=='63.68333'
 ev('goto(3)')
 assert blocked() and '油样状态、试验电极' in page.locator('#passStatus').inner_text()
 ev('goto(1)')
 field('oilStage').select_option('变压器运行油')
 field('oilElectrode').select_option('GB/T 507 平板电极')
 ev('goto(3)')
 assert blocked()
 field('review').fill('模拟审核')
 field('reviewDate').fill('2026-04-21')
 assert not blocked()
 ev("""db.records.reverse();db.meta={title:'电气设备试验记录示例',number:'DEMO-2.9',date:'2026-04-21',
   org:'功能演示 · 全部为测试记录',summary:'整机时间、端子顺序、仪表示值与油样条件专项演示，未经签审，严禁用于现场验收。'};save();page()""")
 with page.expect_download() as d:ev('exportBackup()')
 d.value.save_as(out/'ReviewDemo.json')
 before=ev('JSON.stringify(db.records)')
 ev('db.records=[];db.meta={};page()')
 with page.expect_file_chooser() as fc:ev('importBackup()')
 fc.value.set_files(str(out/'ReviewDemo.json'))
 page.wait_for_function('db.records.length===4')
 assert ev('JSON.stringify(db.records)')==before
 raw=ev('rawCSV(db.records)')
 assert all(len(row)==14 for row in csv.reader(io.StringIO(raw)))
 (out/'ReviewDemo.csv').write_text(raw)
 ev('preview(db.records.map(r=>r.id),db.meta)')
 count=page.locator('#sheets img').count()
 ev('modal.close()')
 # Exercise the visible export button. A second script-only download can be blocked after the backup.
 ev("page('reports');selectAll()")
 assert ev("chosen().join()==db.records.map(r=>r.id).join()")
 with page.expect_download(timeout=30000) as d:
  page.get_by_role('button',name='导出 PDF',exact=True).click()
 d.value.save_as(out/'ReviewDemo.pdf')
 pdf=fitz.open(out/'ReviewDemo.pdf')
 assert count==len(pdf)==8,(count,len(pdf))
 text=[pg.get_text() for pg in pdf]
 sw=text[4].split('整机分合闸时间与同期性')[1].split('试验记录')[0]
 assert all(v in sw for v in ('70','45','1.2','未注明分合')) and 'A相' not in sw,sw
 assert 'A-B\n4330.4\nA-C\n4299.6\nB-C\n4324.9' in text[5]
 assert all(v in text[6] for v in ('∞','OL','>10000','复核依据与处理意见','10000'))
 assert '63.68333' in text[7] and '平板电极' in text[7]
 assert not errors and not alerts,(errors,alerts)
 print('PASS switch reporting, terminal mapping, review gating, oil, mobile, backup, CSV and 8-page PDF')
 b.close()
