from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz,hashlib,os
out=Path('dist')
url=os.environ.get('APP_URL','http://127.0.0.1:8188/FieldTest-3.0.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d: d.accept() if d.type=='confirm' else (print('dialog',d.message),d.dismiss()))
 page.goto(url); page.context.set_offline(True)
 ev=page.evaluate
 page.locator('.device').first.click()
 page.locator('input[data-key=unit]').fill('示例光伏电站')
 page.locator('input[data-key=location]').fill('35 kV 集电一线开关')
 ev("goto(1)")
 doc=fitz.open();pg=doc.new_page(width=560,height=140)
 pg.insert_text((20,50),'型号 LZZBJ9-35D1',fontname='china-s',fontsize=26)
 pg.insert_text((20,100),'出厂编号 12345678',fontname='china-s',fontsize=26)
 pg.get_pixmap(matrix=fitz.Matrix(2,2)).save(out/'plate.png')
 with page.expect_file_chooser() as c:page.get_by_text('从相册识别').click()
 c.value.set_files(str(out/'plate.png'))
 page.locator('#scanPhase').select_option('B')
 page.get_by_text('确认填入').click()
 assert ev("cur.v.noB")=='12345678'
 print('OCR:',ev("cur.v.model"),ev("cur.v.noB"))
 ev("goto(2)");page.locator('[data-key=w0A0]').fill('12000')
 ev("goto(3)");assert ev("cur.v.w0A0")=='12000'
 ev("""() => {
  const a=cur;
  Object.assign(a.v,{date:'2026-04-12',medium:'浇注式',megger:'2500',model:'LZZBJ9-35D1',maker:'示例电器有限公司',temp:'24.5',rh:'65',made:'2024年5月',heat:'15kA/S',dynamic:'37.5kA',level:'40.5/95/185kV',noA:'00001',noB:'00002',noC:'00003',note:'模拟数据',tester:'示例'});
  a.tools=[{tool:'绝缘电阻表',spec:'M-01',number:'TEST01',due:'2027-04-01'}];
  for(let i=1;i<=5;i++){
   Object.assign(a.v,{['class'+i]:i>2?'5P30':'0.5',['va'+i]:'20',['ratio'+i]:'300/5'});
   for(const c of ABC)a.v['w'+i+c+0]=String(3100+i*10+c.charCodeAt(0))
  }
  for(const c of ABC)a.v['w0'+c+0]='12000';
  const tr=fresh('tr');
  Object.assign(tr.v,{unit:a.v.unit,location:'1号箱变',date:a.v.date,connection:'Dyn11yn11',model:'SCB13-1000/35',cooltype:'干式',kva:'1000',metal:'铜',tempR:'20',tempP:'20',temp:'20',tester:'示例',volts:'35±2×2.5%/0.8/0.8 kV'});
  const rows=groups(tr)[0].rows;
  [6,7,8,15,16,17,18,19,20].forEach(i=>{tr.v[rows[i][3]]=String(i<10?648+i/10:1.35+i/1000);tr.v[rows[i][2]]=i<10?'647':'1.36'});
  tr.v.withstand0_0='100000';tr.v.withstand1_0='86200';tr.v.withstand2_0='85900';tr.v.core1_0='81000';tr.v.aux0_0='正常';
  const moa=fresh('moa');
  Object.assign(moa.v,{unit:a.v.unit,date:a.v.date,location:'35 kV 集电一线避雷器',moatype:'无串联间隙',model:'HY5WZ-51/134',system:'35',megger:'2500',tester:'示例'});
  for(const c of ABC)for(const [k,v] of Object.entries({body:'23000',base:'22000',u1:'75.4',refU:'75',i0:'5',leak:'6',minU:'73',old:'1',times:'3',new:'4',ok:'正常',no:'01'+c}))moa.v[k+c]=v;
  moa.tools=[a.tools[0],{tool:'直流高压发生器',spec:'ZGF-120',number:'TEST02',due:'2027-02-01'}];moa.tools.push({tool:'放电计数器校验仪',spec:'JC-1',number:'TEST03',due:'2027-04-01'});
  tr.tools=[a.tools[0],{tool:'绕组直流电阻测试仪',spec:'ZZ-10',number:'TEST04',due:'2027-04-01'}];
  db.records=[a,tr,moa];db.meta={title:'示例光伏电站电气设备预防性试验报告',org:'排版演示 · 全部数据为模拟值',date:'2026-04-18',summary:'仅供检查排版，不作为现场试验依据。'};save()
 }""")
 assert ev("!choices.layout && !cur.v.layout")
 with page.expect_download(timeout=45000) as download:
  ev("exportPDF(db.records.map(r=>r.id),db.meta)")
 download.value.save_as(out/'Sample.pdf')
 d=fitz.open(out/'Sample.pdf');assert len(d)==ev("bookPlan(db.records,db.meta)")["total"]
 assert ev("series(db.records[2]).some(g=>g.rows.some(a=>a.includes('56.55')))")
 with page.expect_download() as raw:ev('exportRaw(db.records.map(r=>r.id))')
 csv=raw.value.path().read_text(encoding='utf-8-sig')
 assert '56.55' in csv and '模拟数据' in csv and '12000' in csv
 for i,pg in enumerate(d):pg.get_pixmap().save(out/('page%d.png'%i))
 print('Report pages',len(d))
 with page.expect_download() as download:ev("exportBackup()")
 download.value.save_as(out/'test.json')
 ev("db.records=[];page();backup()")
 with page.expect_file_chooser() as c:page.get_by_text('导入 JSON').click()
 c.value.set_files(str(out/'test.json'))
 page.wait_for_function("db.records.length===3")
 assert ev("db.records[0].v.w0A0")=='12000'
 for k in ['dl','gb']:
  with page.expect_download() as download:ev("saveFile('test.pdf','application/pdf',bytes(assets."+k+"))")
  assert hashlib.sha256(download.value.path().read_bytes()).digest()==hashlib.sha256(Path(os.getenv('STANDARDS','../scratch/standards'),k+'.pdf').read_bytes()).digest()
 print('Backup and standards OK')
 ev("edit(db.records[2].id);goto(2);chooseTests()")
 page.locator('#modal [value=counter]').uncheck()
 page.get_by_text('完成',exact=True).click()
 assert not ev("series(cur).some(g=>g.name.includes('计数器'))")
 ev('chooseTests();addCustom()')
 page.locator('#customTitle').fill('自定义设备检查')
 page.get_by_text('添加',exact=True).click()
 ev("cur.v.extra00_0='101';cur.v.extra00_3='100'")
 assert ev("inspect(cur).warnings.length")>0
 print(ev("""async()=>{
  let n=0;
  for(const k of Object.keys(kinds)){
    let r=fresh(k);
    if(k==='tr')r.v.connection='Dyn11n11';
    r.on=groups(r).map(g=>g.id);
    for(const g of active(r))for(const row of g.rows)for(const key of row.slice(1))if(!key.startsWith('='))r.v[key]='123';
    inspect(r);
    await dynamicPages(r,async c=>{c.width=1;n++});
    if(['ct','pt','iso','fuse','box'].includes(k)){
     r.on=defaultGroups[k].split(' ');r.tools=[{tool:'测试'}];
     r.v.layout='长兴原版';
     const count=await dynamicPages(r,null);
     let rendered=0;
     await renderReports([r],null,async c=>{c.width=1;rendered++});
     if(rendered!==count)throw Error('旧记录分页不一致 '+k);
    }
  }
  return 'Full catalog pages '+n
 }"""))
 for width in [320,360,412,1366]:
  page.set_viewport_size({'width':width,'height':844})
  for s in ["page()","page('library')","page('reports')","edit(db.records[1].id)","goto(1)","goto(2)","goto(3)"]:
   ev(s)
   assert ev("document.documentElement.scrollWidth<=innerWidth"),(s,width)
 assert not errors,errors
 print('All browser tests passed')
 b.close()
