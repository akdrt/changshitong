"""Mobile field workflow, offline ledger, report review, multi-user trials and restore."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url=os.getenv('APP_URL','http://127.0.0.1:8300/FieldTest-3.0.html')
out=Path('dist')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page(viewport={'width':360,'height':780},locale='zh-CN',timezone_id='Asia/Shanghai')
    page.set_default_timeout(25000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda e:e.accept() if e.type=='confirm' else (errors.append(e.message),e.dismiss()))
    page.goto(url)
    page.context.set_offline(True)
    ev=page.evaluate
    def click(name):
        page.get_by_role('button',name=name,exact=True).click()
    def field(key,value):
        page.locator('#root [data-key="'+key+'"]').fill(value)
    def image(name):
        page.screenshot(path=out/('v3-'+name+'.png'))
    def reload():
        page.context.set_offline(False)
        page.reload()
        page.context.set_offline(True)
    def check_widths():
        for w in [320,360,412,1040]:
            page.set_viewport_size({'width':w,'height':780})
            assert ev('document.documentElement.scrollWidth<=innerWidth+1 && (!modal.open||modal.scrollWidth<=modal.clientWidth+1)'),w
        page.set_viewport_size({'width':360,'height':780})
    click('设备')
    click('新增设备')
    page.locator('#findForm').fill('氧化锌避雷器')
    page.locator('.chooseDevice').first.click()
    for key,value in dict(unit='模拟光伏电站',location='集电一线 301 柜',code='MOA-01',system='35',model='YH5WZ',maker='模拟厂家',
                          kv='51',noA='A001',noB='B002',noC='C003').items():
        field(key,value)
    page.locator('[data-key=moatype]').select_option('无串联间隙')
    click('返回台账')
    ev("""create('ct','ratio');Object.assign(cur.v,{unit:'模拟光伏电站',location:'集电一线 302 柜',code:'CT-02',system:'35',
      noA:'A01',noB:'B01',noC:'C01',model:'LZZBJ9',count:'2',ratio1:'300/5',ratio2:'300/1'});save();page('assets')""")
    assert ev('db.devices.length===2 && !db.records.length')
    click('全选 / 清空')
    image('devices')
    check_widths()
    click('安排试验 (2)')
    page.locator('#modal [data-key=date]').fill('2031-06-21')
    page.locator('#modal [data-key=tester]').fill('张工')
    click('创建任务')
    assert ev("db.records.length===2 && db.records.every(r=>r.planDate==='2031-06-21' && !r.v.date && r.v.tester==='张工') && equipmentIndex().length===2")
    reload()
    page.locator('[data-scope=today]').click()
    assert not page.locator('#records .record').count()
    page.locator('[data-scope=todo]').click()
    assert page.locator('#records .record').count()==2
    image('tasks')
    check_widths()
    page.locator('.taskItem').filter(has_text='302 柜').get_by_role('button',name='继续填写').click()
    assert ev("cur.type==='ct' && cur.v.date===localDate() && $('#padCol').value==='4'")
    for n in ('60','300'):
        for s in n: page.locator('.keyGrid').get_by_text(s,exact=True).click()
        click('保存并下一格')
    assert ev("cur.v.actual0_0==='60'&&cur.v.actual0_1==='300'&&!cur.v.in0_0")
    click('撤销')
    click('撤销')
    assert ev("!cur.v.actual0_0 && !cur.v.actual0_1 && cur.v.ratio1==='300/5'")
    ev("""window.oldPick=pickFile;pickFile=(accept,handler,camera)=>window.photoCall=camera""")
    click('拍当前测点')
    assert ev("photoCall && $('#photoCol').value==='4'")
    ev("pickFile=window.oldPick;modal.close();goto(2)")
    field('in0_0','300')
    field('out0_0','5')
    ev('page();resumeEntry(db.records[0].id)')
    assert ev("$('#padRow').innerText.includes('2S1')")
    image('keypad')
    ev("modal.close();goto(3)")
    click('报告质检')
    page.wait_for_function("!$('#printCheck').innerText.includes('正在')")
    assert ev("$('#printCheck').innerText.includes('预计')"),ev("$('#printCheck').innerText")
    image('checks')
    check_widths()
    page.locator('#modal .pointLink').filter(has_text='变比检查 · 缺').click()
    assert ev("step===2 && $('.locate').dataset.key==='actual0_1'")
    print('PASS device registration, batch planning, independent dates, filter, CT ratio resume, multi-undo, camera dispatch and exact issue location')
    ev("""for(const row of active(cur)[0].rows.slice(1))cur.v[row[4]]='60';save();goto(3)""")
    click('标记填报完成')
    assert ev("cur.completed && cur.v.verdict==='待复核'")
    ev("page()")
    page.locator('[data-scope=done]').click()
    assert page.locator('#records .record').count()==1
    ev("edit(db.records[0].id);goto(2)")
    field('actual0_1','300')
    assert ev('!taskFinished(cur)')
    ev("page();removeRecord(db.records[0].id)")
    reload()
    click('我的')
    click('最近删除 (1)')
    click('恢复')
    assert ev("db.records.length===2 && !deletedTrials.length && db.records[0].v.actual0_1==='300'")
    print('PASS completion independent of verdict, reopening on changes, recovery after restart')
    ev("""const a=db.records[1];a.on=['hv'];Object.assign(a.v,{date:'2026-04-12',u1A:'75.4',refUA:'74.83',leakA:'5',tester:'张工'});
        const other=copyTrial(a,true);other.on=['ir'];Object.assign(other.v,{date:a.v.date,bodyA:'2000',tester:'李工'});
        db.records.unshift(other);selected=new Set([a.id,other.id]);save();page('reports')""")
    assert ev("""()=>{
      const rs=chosen().map(rid);
      for(const key of ['nature','date','unit','code','system','noC','rh']){
        const alt=structuredClone(rs);alt[1].v[key]='不一致';
        try{combineTrials(alt);return false;}catch{}
      }
      try{combineTrials([rs[0],rs[0]]);return false;}catch{}
      return true;
    }""")
    click('合并项目')
    image('merge')
    click('合并为一份')
    assert ev("""db.records.length===4 && chosen().length===1 && db.records[0].on.join()==='hv,ir' &&
      db.records[0].v.verdict==='待复核' && db.records[0].v.u1A==='75.4' && db.records[0].v.bodyA==='2000' &&
      !db.records[1].v.u1A && db.records[0].v.tester==='张工、李工' && db.devices.length===2""")
    assert ev("db.records[0].projectStaff.hv==='张工' && db.records[0].projectStaff.ir==='李工' && rawCSV([db.records[0]]).includes('合并时的项目分工')")
    ev("page('assets')")
    assert ev("equipmentIndex().length===2")
    ev("""const replacement=copyTrial(db.records[0],true);replacement.v.noB='NEW123';db.records.unshift(replacement);save();""")
    assert ev('equipmentIndex().length===3')
    ev("page('library');backup()")
    with page.expect_download() as dl:
        click('导出备份')
    dl.value.save_as(out/'workspace-test.json')
    ev("db={records:[],meta:{}};save();page();backup()")
    with page.expect_file_chooser() as chooser:
        click('导入 JSON')
    chooser.value.set_files(out/'workspace-test.json')
    page.wait_for_function('db.records.length===5')
    assert ev("db.devices.length===2 && equipmentIndex().length===3")
    print('PASS disjoint merge, seven conflict checks, device replacement, JSON backup and restore')
    stats=ev("""()=>{
      let total=0;
      for(const t of Object.keys(kinds)){
        const r=fresh(t);r.on=groups(r).map(g=>g.id);
        const progress=trialProgress(r);reportChecks(r);
        for(const {g,points} of progress.projects){
          if(points.some(p=>p.key?.startsWith('=')))throw Error(t+' computed');
          total++;
        }
      }
      const tr=fresh('tr');Object.assign(tr.v,{connection:'Dyn11n11',tap:'Ⅰ,Ⅱ,Ⅲ'});tr.on=['dc'];
      if(trialProgress(tr).total!==15)throw Error('tap plan');
      const m=fresh('moa');m.on=['hv'];m.v.refUA='71';m.v.minUA='73';
      if(trialProgress(m).done || trialProgress(m).total!==6)throw Error('MOA');
      return total;
    }""")
    assert not errors,errors
    print('PASS all 49 template families,',stats,'projects, tap checks and reference exclusion')
    b.close()
