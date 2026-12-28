from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz, os
out=Path('dist')
url=os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-2.1.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d: d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 ev=page.evaluate
 if (out/'FieldTest-2.0.html').exists():
  page.goto(url.replace('2.1','2.0'))
  ev("create('ct');cur.v.unit='旧版测试';cur.v.w0A0='1510';save()")
 page.goto(url);page.context.set_offline(True)
 if (out/'FieldTest-2.0.html').exists():assert ev("db.records[0].v.w0A0")== '1510'
 page.get_by_text('全部模板',exact=True).first.click()
 assert page.locator('.chooseDevice').count()==48
 page.locator('#onlyNew').check()
 assert page.locator('.chooseDevice').count()==21
 page.locator('#category').select_option('diagnostic')
 page.screenshot(path=out/'picker.png')
 page.locator('#findForm').fill('油击穿')
 page.get_by_role('button',name='绝缘油击穿电压',exact=True).click()
 assert ev('cur.on')==['oilBreak']
 ev('goto(2)')
 for i in range(6):page.locator('[data-key=x_oilBreak_0_'+str(i)+']').fill(str(45+i))
 assert page.locator('[data-key="=x_oilBreak_0_6"]').input_value()=='47.5'
 ev("page();create('tr');cur.v.connection='Dyn11n11';goto(2);chooseTests()")
 page.locator('#preset').select_option('tapVolt vector')
 page.get_by_text('完成',exact=True).click()
 assert ev('cur.on')==['tapVolt','vector']
 page.screenshot(path=out/'presets.png')
 assert ev("document.documentElement.scrollWidth<=innerWidth")
 ev("""()=>{
  const examples=[
   ['oilTest','1 号主变','oilBreak oilLab oilGas',{sampleNo:'S-01',sampling:'本体下部',gap:'2.5',oilTemp:'32',oilType:'示例油样'}, {
    oilBreak:[[48,46,47,49,47,48],[51,49,50,49,50,51]],oilLab:[['透明','透明','目测'],[8,9,'示例方法']],oilGas:[[19,8,5,9,0.2],[16,6,4,8,0.1]]}],
   ['rmu','集电一线环网柜','ringCheck ringIR ringTrip',{kv:'12',amps:'630',feederCount:'2 进 1 出'}, {
    ringCheck:[['灵活'],['正常'],['闭锁正常'],['正常']],ringIR:[['进线一','12000','11800'],['进线二','11600','11500']],ringTrip:[['过流','3.0','301','分','正确']]}],
   ['acb','配电室低压进线柜','rack acbIR acbR',{poles:'4P',voltsLV:'400',amps:'1600'}, {
    rack:[['正常'],['正常'],['顺畅']],acbIR:[[500,60,2010,1920],[500,60,1980,1980],[500,60,2020,2000],[500,60,2100,2090]],acbR:[[100,35,36],[100,35,35],[100,36,37],[100,35,36]]}],
   ['cvt','母线电压互感器','cvtIR divider cvtRatio',{kv:'110',c1:'5000',c2:'12000'},{
    cvtIR:[[2500,'>10000','>10000','>10000']],divider:[[2,5000,5010,,'0.12'],[2,12000,12012,,'0.11']],cvtRatio:[[50,'1a–1n',0.05,'1','同极性']]}],
   ['feeder','集电线保护屏','ocInject earthInject tripChain',{ctRatio:'400/1',curve:'示例曲线'},{
    ocInject:[[1,0.1,2,1.007,1.008,1.006],[1,0.1,5,0.423,0.422,0.429]],earthInject:[[0.5,0.51,0.48,0.3,0.302,'正向']],tripChain:[['投入','QF1','312','正确','正常']]}],
   ['sf','并网断路器','multiBreak fastTrip driveCoil gasQuality',{kv:'126',poleCount:'2'},{
    multiBreak:[[9000,9200],[8900,9100],[9500,9300]],fastTrip:[[50.1,30.2,30.1,41.1,41.2],[50.3,30.5,30.2,41.3,41.5],[50.5,30.3,30.2,41.2,41.1]],driveCoil:[[110,2.1,50.1,52,1200],[110,2,30.2,55,1100]],gasQuality:[['A01',21,0.55,-42,100,99.8]]}],
   ['combiner','光伏区 1 号汇流箱','stringTest pvCurve combineCheck',{dcVolt:1000,branches:3},{
    stringTest:[['P01',836,9.3,650,640,'正确'],['P02',841,9.5,620,655,'正确']],pvCurve:[[830,36,836,10.3,725,9.3],[831,36,841,10.4,730,9.5]],combineCheck:[['清晰'],['完好'],['正常']]}],
   ['thermal','升压站设备巡测','infrared',{emissivity:'0.95',windSpeed:1.5,loadRate:68},{
    infrared:[['进线 A 相',102,52,46,,'IMG-01'],['进线 B 相',105,46,47,,'IMG-02'],['进线 C 相',103,47,46,,'IMG-03']]}],
   ['battery','站用直流屏','discharge capacityRun',{dcVolt:220,capacity:'120 Ah'},{
    discharge:[['09:00',235,12,'13',2.11,24],['10:00',231,12,'13',2.08,25],['17:00',221,12,'06',2,26]],capacityRun:[[12,8,120]]}]
  ];
  db.records=examples.map(([k,location,ids,info,proj])=>{
    let r=fresh(k);r.on=ids.split(' ');
    Object.assign(r.v,{unit:'示例新能源场站',location,tester:'演示',basis:'排版演示，非现场判据',date:'2026-04-20',note:'模拟数据，不作试验依据',temp:'24',rh:'61'},Object.fromEntries(Object.entries(info).map(([key,val])=>[key,String(val)])));
    r.tools=[{tool:'示例仪器',spec:'TEST',number:'DEMO-01',due:'2027-06-30'}];
    for(const [id,values] of Object.entries(proj)){
     const g=active(r).find(a=>a.id===id);
     values.forEach((row,i)=>row.forEach((val,j)=>r.v[g.rows[i][j+1]]=String(val)))
    }
    return r
  });db.meta={title:'新能源场站扩展试验表单示例',org:'模拟数据 · 仅供核对排版',date:'2026-04-20',summary:'九份分项报告均使用模拟值，仪器、数据、结论不作现场依据。'};save();
 }""")
 assert ev("inspect(db.records[6]).calc['=x_pvCurve_0_6']")=='6742.5'
 with page.expect_download(timeout=60000) as dl:ev("exportPDF(db.records.map(r=>r.id),db.meta)")
 dl.value.save_as(out/'Extensions.pdf')
 d=fitz.open(out/'Extensions.pdf')
 assert len(d)>=12
 for i,pg in enumerate(d):
  assert len(pg.get_images())==1
  pg.get_pixmap().save(out/('ext%d.png'%i))
 with page.expect_download() as dl:ev("exportBackup()")
 dl.value.save_as(out/'Examples.json')
 assert not errors,errors
 print('Search, categories, version compatibility, calculations, presets and',len(d),'pages passed')
 b.close()
