"""Mobile Chromium, offline. Use a fresh isolated origin and its real localStorage quota."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('dist')
out.mkdir(exist_ok=True)
url = os.environ.get('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':360,'height':780}, locale='zh-CN', is_mobile=True, has_touch=True)
    ev = page.evaluate
    errors, dialogs = [], []
    approve = True
    def dialog(d):
        dialogs.append(d.message)
        if d.type=='confirm' and not approve:
            d.dismiss()
        else:
            d.accept()
    page.on('dialog',dialog)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(12000)
    def reopen():
        page.context.set_offline(False)
        page.goto(url)
        page.context.set_offline(True)
    def upload(data,fn='importBackup'):
        with page.expect_file_chooser() as fc:
            ev(fn+'()')
        assert '.json' in fc.value.element.get_attribute('accept')
        fc.value.set_files(dict(name='team.json',mimeType='application/json',buffer=json.dumps(data).encode()))
        page.wait_for_function("!modal.open || modal.classList.contains('transferPanel')")
    def shot(name):
        page.screenshot(path=out/('team-'+name+'.png'))
    reopen()
    backup=ev("""()=>{
      const d=fresh('ct');d.id='device';
      Object.assign(d.v,{unit:'甲站',location:'1号柜',code:'CT01'});
      const t=structuredClone(d);t.id='trial';t.assetId=d.id;t.v.w0A0='2500';
      const other=structuredClone(d);other.v.unit='乙站';
      db={devices:[other],records:[],meta:{title:' ',project:'',author:'本机作者'}};
      save();page('library');backup();
      return {version:2,devices:[d],records:[t],meta:{title:'备份名称',project:'P01',author:'他人'}};
    }""")
    upload(backup)
    assert '新增 1 条记录、1 份设备档案' in dialogs[-1]
    assert ev("""db.devices.length===2 && db.devices[0].id!=='device' &&
      db.records[0].assetId===db.devices[0].id && equipmentIndex().length===2 &&
      db.meta.title==='备份名称' && db.meta.project==='P01' && db.meta.author==='本机作者'""")
    original=ev('db')
    ev("page('library');backup()")
    upload(backup)
    assert '跳过重复 1 条记录、1 份设备档案' in dialogs[-1]
    reopen()
    assert ev('db')==original
    ev("page('library');backup()")
    legacy=json.loads(json.dumps(backup))
    legacy['devices'][0]['id']=legacy['records'][0]['assetId']='legacy-profile'
    legacy['devices'][0]['v']['code']=legacy['records'][0]['v']['code']='CT02'
    upload(legacy)
    assert ev('db.devices.length===3 && db.records[0].assetId===db.devices[0].id')
    ev("page('reports')")
    upload({**backup,'records':[]},'receiveHandoff')
    page.wait_for_function("document.querySelector('#toast').textContent===''")
    assert '含 1 份设备档案' in dialogs[-1] and '备份与恢复' in dialogs[-1]
    assert ev('!modal.open && db.devices.length===3')
    print('PASS backup chooser, replay after restart, filled metadata, repaired IDs, profile-only handoff notice')

    packet=ev("""()=>{
      const r=fresh('ct');
      Object.assign(r.v,{unit:'东站',location:'一号柜',code:'CT1',tester:'张工',noA:'11',noB:'12',noC:'13',w0A0:'2500'});
      const t=structuredClone(r);t.id='planned';t.planDate='2026-04-20';t.v.date='';
      delete t.v.code;delete t.v.location;delete t.v.w0A0;
      const x=structuredClone(t);x.id='incoming';
      Object.assign(x.v,{date:t.planDate,model:'LZZ',w0A0:'5000',rh:'45',temp:'31',review:'李工',
        note:'<b>复查</b>',verdict:'需进一步检查'});
      x.tools=[{tool:'绝缘电阻表',number:'T02'}];
      const y=fresh('pt');y.id='newpt';Object.assign(y.v,{unit:'西站',location:'模拟设备'});
      const z=fresh('moa');z.id='newmoa';Object.assign(z.v,{unit:'南站',location:'另一台'});
      const empty=fresh('ct');empty.id='unassigned';
      db={records:[r,t],devices:[],meta:{}};
      selected=new Set([r.id,t.id]);save();page('reports');
      return {format:handoffFormat,version:1,meta:{},records:[r,x,y,z,empty]};
    }""")
    with page.expect_file_chooser() as fc:
        ev('receiveHandoff()')
    fc.value.set_files(dict(name='dispatch.json',mimeType='application/json',buffer=json.dumps(packet).encode()))
    page.locator('#pickNew').wait_for()
    assert '已在当前汇编中，无需重复导入' in page.locator('#modal').inner_text()
    assert page.locator('[data-item]').count()==5
    assert page.locator('[data-item]:checked').count()==1
    page.locator('#pickNew').tap()
    assert page.locator('[data-item]:checked').count()==3
    page.locator('#clearNew').tap()
    assert page.locator('[data-item]:checked').count()==1
    page.locator('.transferItem summary').first.tap()
    details=page.locator('.transferItem details').first
    details.locator('.transferDiff').wait_for()
    text=details.inner_text()
    for word in ['本机','接收','差异项','5000','LZZ','李工','需进一步检查','<b>复查</b>','绝缘电阻表','31','45','完整读数']:
        assert word in text,(word,text)
    assert text.index('差异项')<text.index('完整读数') and details.locator('mark').count()>=8
    assert not details.locator('mark b').count()
    assert ev("modal.scrollWidth<=modal.clientWidth+1")
    shot('differences')
    page.locator('[data-item]').first.uncheck()
    page.locator('[data-item]').nth(1).check()
    page.locator('#modal .primary').tap()
    reopen()
    assert ev("db.records.length===3 && !!rid('planned') && !selected.has('planned') && selected.has('incoming') && selected.size===2")
    print('PASS planned assignment, mixed stations, protected selection, escaped differences and replacement in book')

    ev("""()=>{
      const a=fresh('ct'),b=fresh('ct');
      Object.assign(a.v,{unit:'光伏站',location:'待清理设备',note:'甲'.repeat(300)});
      Object.assign(b.v,{unit:'光伏站',location:'保留设备'});
      db={devices:[],records:[a,b],meta:{}};
      selected=new Set([a.id,b.id]);localEntry={id:b.id,carried:[]};
      deletedTrials=[];save();
      // Determine the browser's actual remaining capacity without assuming a byte model.
      let low=0,high=8*1024*1024;
      while(low+1<high){
        const n=Math.floor((low+high)/2);
        try{localStorage.setItem('filler','x'.repeat(n));low=n}
        catch(e){if(e.name!=='QuotaExceededError')throw e;high=n}
      }
      page('library');
    }""")
    assert '5 MB' in page.locator('#storageUsage').inner_text() and '空间即将用完' in page.locator('#content').inner_text()
    shot('quota')
    before=ev('JSON.stringify([db,localEntry,localStorage.getItem(storeKey)])')
    ev("create('ct');registerDevice(fresh('ct'))")
    assert all('未新建' in msg for msg in dialogs[-2:])
    assert before==ev('JSON.stringify([db,localEntry,localStorage.getItem(storeKey)])')
    ev("edit(db.records[1].id)")
    page.locator('#stage input[data-key=location]').fill('未保存的修改'*8)
    assert ev('storageError && cur.v.location.length>20')
    approve=False
    ev('page();removeRecord(db.records[0].id)')
    assert '永久删除' in dialogs[-1] and ev('db.records.length===2')
    approve=True
    ev('removeRecord(db.records[0].id)')
    assert ev('!storageError && db.records.length===1 && selected.size===1 && !deletedTrials.length')
    reopen()
    assert ev("db.records.length===1 && db.records[0].v.location==='未保存的修改'.repeat(8) && selected.size===1")
    print('PASS real QuotaExceededError, no phantom task/profile, confirmed deletion persisted pending edit after reload')

    ev("""()=>{
      localStorage.removeItem('filler');
      const a=fresh('ct'),b=fresh('ct');
      db.records=[a,b];selected=new Set([a.id,b.id]);deletedTrials=[fresh('ct')];save();
      b.v.note='超'.repeat(5300000);save();
      page('library');emptyTrash();
    }""")
    assert ev("storageError && !deletedTrials.length && !JSON.parse(localStorage.getItem(storeKey)).deletedTrials.length")
    ev('removeRecord(db.records[0].id)')
    assert ev("""storageError && db.records.length===1 && db.records[0].v.note.length===5300000 &&
      JSON.parse(localStorage.getItem(storeKey)).records.length===1 && JSON.parse(localStorage.getItem(storeKey)).bookIds.length===1""")
    ev('removeRecord(db.records[0].id)')
    reopen()
    assert ev('!storageError && !db.records.length && !deletedTrials.length')
    ev("""()=>{
      const a=fresh('ct');db.records=[a];save();
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,s){
        if(k===storeKey && JSON.parse(s).deletedTrials?.length)throw new DOMException('full','QuotaExceededError');
        return write.call(this,k,s);
      };
      removeRecord(a.id);Storage.prototype.setItem=write;
    }""")
    assert '移到最近删除' in dialogs[-2] and '永久删除' in dialogs[-1]
    assert ev('!db.records.length && !deletedTrials.length && !storageError')
    print('PASS disk-only trash cleanup, oversized pending edit, retry after recycle failure')
    counts=ev("""()=>{
      const original=inspectRecord;
      let calls=0;
      inspectRecord=r=>{calls++;return original(r)};
      try {
        db.records=Array.from({length:500},(_,i)=>{
          const r=fresh('ct');
          r.on=['w','ratio'];
          Object.assign(r.v,{unit:'模拟站',location:'间隔'+i,system:'10',ratio1:'200/5',actual0_0:'40',w0A0:'3000'});
          return r;
        });
        page();
        const cold=calls;
        const sizes=['间隔1','间隔12','35kV','10kV'].map(q=>{
          records(q);
          return all('#records .record').length;
        });
        page('reports');selectAll();
        choose(db.records[0].id,false);
        choose(db.records[0].id,true);
        const repeated=calls;
        const first=db.records[0];
        first.v.actual0_0='4000';
        count();
        const flagged=$('#bookStatus').textContent.includes('1 份有异常');
        page();records('间隔0');
        const updated=!!$('#records .warn');
        return {cold,sizes,repeated,changed:calls,flagged,updated};
      } finally {inspectRecord=original;}
    }""")
    assert counts==dict(cold=500,sizes=[111,11,0,500],repeated=500,changed=501,flagged=True,updated=True),counts
    print('PASS 500-record task search and report selection, changed reading invalidates one inspection')
    assert not errors,errors
    browser.close()
