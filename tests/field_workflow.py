"""Drive actual mobile controls, then check local values and physical report pages."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-3.0.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':360,'height':760},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 ev=page.evaluate
 page.goto(url)
 page.context.set_offline(True)
 page.set_default_timeout(7000)
 def tap(s):page.get_by_role('button',name=s,exact=True).first.click()
 ev("create('tr','dc');Object.assign(cur.v,{connection:'Dyn11n11',tap:'1',tester:'模拟试验员',unit:'演示场站',location:'1号箱变'});goto(2)")
 tap('拍照');tap('手抄记录')
 def fill(s):
  page.locator('#sourceText').fill(s);tap('按顺序分配')
 fill('36 .0')
 assert not page.locator('#photoChecked').count()
 assert ev("$('#photoDir').value==='col' && $('#photoCol').value==='3'")
 fill('12.01 12.00 12.10')
 assert ev("!cur.v[active(cur)[0].rows[0][3]]")
 page.locator('#photoChecked').check()
 page.locator('#pendingReadings input').first.fill('12.02')
 assert not page.locator('#photoChecked').is_checked()
 page.locator('#photoChecked').check()
 tap('确认填入')
 assert ev("active(cur)[0].rows.slice(0,3).map(a=>cur.v[a[3]])")==['12.02','12.00','12.10']
 assert ev("active(cur)[0].rows.slice(0,3).every(a=>!cur.v[a[2]]&&!cur.v[a[1]])")
 for device in ('ct','pt'):
  ev("page();create('"+device+"','w');goto(2)")
  if device=='ct':page.locator('#use_factory').uncheck()
  tap('拍照');tap('手抄记录')
  assert page.locator('#photoDir').input_value()=='phase'
  fill('12000 13000 14000')
  page.locator('#photoChecked').check()
  tap('确认填入')
  assert ev("ABC.map(c=>cur.v['w0'+c+'0'])")==['12000','13000','14000']
  assert ev("ABC.every(c=>!cur.v['w0'+c+'1']) && !JSON.stringify(series(cur)).includes('交流耐压试验')")
  tap('快填')
  assert 'A相前' in page.locator('#padCol option:checked').inner_text()
  tap('跳过')
  assert 'B相前' in page.locator('#padCol option:checked').inner_text()
  ev("modal.close()")
 ev("page();create('oilTest','oilBreak');goto(2)")
 tap('快填')
 def put(value):
  for ch in value:page.locator('.keyGrid').get_by_role('button',name=ch,exact=True).click()
  tap('保存并下一格')
 put('43.1');tap('撤销')
 assert ev("!cur.v[active(cur)[0].rows[0][1]]")
 for value in ['40','41','42','43','44','45']:put(value)
 assert ev("inspect(cur).calc['=x_oilBreak_0_6']")=='42.5'
 ev("modal.close();page();create('acb','acbR');goto(2)")
 ev("""()=>{const g=active(cur)[0]; for(let i=0;i<3;i++)cur.v[g.rows[i][4]]='50';goto(2)}""")
 tap('快填')
 for value in ('49','55'):put(value)
 ev("modal.close();goto(3)")
 page.locator('.pointLink').first.click()
 assert ev("document.querySelector('.locate').value")=='55'
 ev("page('reports');selectAll();orderDialog()")
 before=ev('chosen()')
 page.locator('#orderList button').nth(1).click()
 page.locator('#modal .primary').click()
 assert ev('chosen()')==[before[1],before[0],*before[2:]]
 assert ev('db.records.map(r=>r.id)')==before
 assert '份有异常' in page.locator('#bookStatus').inner_text()
 print('PASS photo mapping, recheck, undo, calculation, locating warning, ordering')
 # Exercise actual input events at phone widths. Each field gets a different string.
 result=ev("""()=>{
  const sample=['tr','ct','pt','moa','vcb','acb','oilTest','cable','battery','combiner','sf','thermal'];
  let n=0, groups=0;
  for(const k of sample){
   page();create(k);
   if(k==='tr')cur.v.connection='Dyn11n11';
   cur.on=[...cur.on].filter(id=>id!=='visual');
   goto(2);
   const cells=all('.measure input:not([readonly])');
   if(!cells.length)throw Error(k);
   const expected=new Map();
   for(const el of cells.slice(0,24)){
    n++; el.value=String(n)+'.0'+(n%10);
    expected.set(el.dataset.key,el.value);
    el.dispatchEvent(new Event('input',{bubbles:true}));
   }
   const saved=JSON.parse(localStorage.getItem(storeKey)).records.find(r=>r.id===cur.id);
   const rows=series(cur).flatMap(g=>g.rows.flat());
   for(const [key,value] of expected){
    const ref=(k==='tr' && /^[FP]d_/.test(key)) || (k==='moa' && /^(refU|i0|minU)[ABC]$/.test(key));
    if(k==='moa' && key.startsWith('minU') && !rows.some(s=>String(s).includes('≥'+Number(value)+' kV')))
      throw Error('missing phase-specific lower bound '+value);
    if(saved.v[key]!==value || rows.includes(value)===ref)throw Error(k+' '+key+' '+value);
   }
   groups+=active(cur).length;
  }
  return [sample.length,n,groups]
 }""")
 print('PASS manual input, saved and included in reports',result)
 # Multi-page contents and multiple pages within the same device.
 ev("""()=>{
  const records=Array.from({length:64},(_,i)=>{
   const a=fresh('oilTest');a.on=['oilBreak'];
   Object.assign(a.v,{unit:'模拟场站',location:'10 kV 配电室 '+(i+1)+' 号设备',date:'2026-04-01',tester:'测试人员',basis:'模拟数据',x_oilBreak_0_0:'35.2'});
   return a;
  });
  const log=fresh('instrument');log.on=['meterLog'];
  Object.assign(log.v,{count_meterLog:'100',unit:'模拟场站',location:'100条模拟日志',basis:'记录程序说明',date:'2026-04-01'});
  for(const [i,r] of active(log)[0].rows.entries())log.v[r[3]]=String(i)+'.25';
  db.records=[log,...records];db.meta={title:'分页压力测试',org:'模拟数据'};
 }""")
 info=ev("""async()=>{
  const plan=await bookPlan(db.records,db.meta);
  const overview=JSON.stringify(plan.overview);
  if(overview.includes('DL/T 596')||!overview.includes('记录程序说明'))throw Error('依据');
  const continuation=[];
  await dynamicPages(db.records[0],async canvas=>{
    const lines=canvas.printedText.map(a=>a.text);
    if(lines.some(a=>/^#\\d+$/.test(a))){
      if(!lines.includes('序号') || !lines.includes('读数')) throw Error('跨页缺表头');
      continuation.push(lines.filter(a=>/^#\\d+$/.test(a)));
    }
    canvas.width=1;
  });
  if(continuation.length<2 || continuation.flat().some((s,i)=>s!=='#'+(i+1)) || continuation.flat().length!==100)throw Error('跨页行号');
  let physical=0;
  await renderReports(db.records,db.meta,async canvas=>{physical++;canvas.width=1});
  return {physical,total:plan.total,first:plan.spans[0],last:plan.spans.at(-1),pages:plan.directoryCount};
 }""")
 assert info['physical']==info['total']==int(info['last']) and info['pages']>=2 and '–' in info['first'],info
 print('PASS multipage directory, 100 reading rows and physical page counts',info)
 assert not errors,errors
 b.close()
