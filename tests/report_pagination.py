"""Offline A4 layout regression. Run with APP_URL pointing to the packaged page."""
import os
from pathlib import Path

import fitz
from playwright.sync_api import sync_playwright

out = Path('dist')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':360, 'height':780}, locale='zh-CN')
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
    page.goto(os.getenv('APP_URL','http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate
    ev(r"""()=>{
      window.check=(ok,why)=>{if(!ok)throw Error(why)};
      const c=canvasPage(true);
      font(c,10.5);
      const good=(s,w)=>{
        const rows=lines(c,s,w);
        check(rows.join('')===s,'lost text '+rows);
        for(const t of rows)check(!/^[、，。；：！？）》】」』.,;:!?)\]]|[（《【「『(\[]$/.test(t),'bad break '+rows);
        return rows;
      };
      for (const sign of ['>','<','≥','≤','±','+','-','>=','<=']){
        const s=sign+'10000.5';
        check(good(s,24).length===1,s);
      }
      for (const t of ['（预试）','（交接）','(MΩ)','(kV)'])
        check(good('氧化锌避雷器'+t,74).at(-1).endsWith(t),t);
      for(const mark of '、，。；：！？）》】」』.,;:!?)]')good('甲乙丙丁'+mark+'戊己',43);
      for(const mark of '（《【「『([')good('甲乙丙'+mark+'丁戊己',43);
      check(good('（绕组对二次及地）',33).length>1,'overwide brackets');
      check(lines(c,'甲\n\n乙',30).join('|')==='甲||乙','explicit breaks');
      window.collect=async render=>{
        const pages=[];
        await render(async canvas=>{
          pages.push(canvas.printedText);
          canvas.width=1;
        });
        return pages;
      };
      window.sample=(type,ids)=>{
        const r=fresh(type);
        r.on=ids.split(' ');
        Object.assign(r.v,{unit:'示例光伏电站（模拟数据）',location:'模拟避雷器',system:'10',
          code:'01',date:'2026-04-20',tester:'测试员',verdict:'待复核'});
        return r;
      };
      window.arrester=sample('moa','ir');
      arrester.v.bodyA='5000';
      window.batch=Array.from({length:150},(_,i)=>({...arrester,v:{...arrester.v,
        nature:i%2?'交接试验':'预防性试验'},tools:[{tool:'模拟仪器'+i%2}]}));
    }""")
    print('PASS punctuation, brackets, signed and comparator readings')
    stats = ev("""async()=>{
      const result={};
      for(let n=100;n<=150;n++){
        const rs=batch.slice(0,n);
        const directory=directorySections(rs,rs.map((_,i)=>String(i+10)));
        const dry=await dynamicPages(rs[0],null,directory);
        const pages=await collect(push=>dynamicPages(rs[0],push,directory));
        check(pages.length===dry,'directory page drift');
        const rows=pages.map((p,i)=>{
          check(p.some(t=>t.text==='序号')&&p.some(t=>t.text==='1. 分项试验报告'+(i?'（续）':'')),'continued header');
          const locations=p.filter(t=>t.text==='模拟避雷器');
          check(locations.length && p.every(t=>t.py<783),'overflow');
          check(p.filter(t=>/^（(交接|预试)）$/.test(t.text)).length===locations.length,'split parentheses');
          // With this 8-column, two-line fixture, base rows are 28.5 pt,
          // 22 fit normally and at most 25 fit with the smallest density.
          if(pages.length===Math.ceil(n/22)){
            check(locations.every(t=>t.size===9),'needless font compression '+n);
            if(locations.length>1)
              check(Math.abs(locations[1].py-locations[0].py-28.5)<0.01,'needless row compression '+n);
          }
          return locations.length;
        });
        check(rows.reduce((a,b)=>a+b,0)===n,'missing row '+n);
        check(pages.length<=Math.ceil(n/22),'extra page '+n);
        if(Math.ceil(n/25)<Math.ceil(n/22))
          check(pages.length<Math.ceil(n/22),'missed page saving '+n);
        if([110,115,130,150].includes(n))result[n]=rows;
      }
      const rs=batch.slice(0,60), overview=projectSections(rs,{},'模拟演示');
      const pages=await collect(push=>dynamicPages(rs[0],push,overview,'检测概况'));
      const ids=pages.flat().filter(t=>t.left>410 && /^[、0-9]+$/.test(t.text));
      check(ids.length>4 && ids.every(t=>!t.text.startsWith('、')),'punctuation in instrument list');
      check(ids.map(t=>t.text).join('')===overview[1].rows.map(r=>r.at(-1)).join(''),'instrument index lost');
      return result;
    }""")
    assert stats == {'110':[22]*5, '115':[23]*5, '130':[22]*5+[20], '150':[25]*6},stats
    print('PASS 51 directory lengths from 100 to 150, continued headers and instrument lists',stats)

    ev(r"""async()=>{
      const original=CanvasRenderingContext2D.prototype.measureText, scales=new Set();
      CanvasRenderingContext2D.prototype.measureText=function(t){
        const m=this.getTransform();
        if (this.canvas.width===1 || this.canvas.width===1786) {
          scales.add(this.canvas.width);
          check(Math.abs(m.a-1786/595.3)<1e-5 && Math.abs(m.d-2526/841.9)<1e-5,'different scales');
        }
        return original.call(this,t);
      };
      window.ct=sample('ct','w');
      Object.assign(ct.v,{count:'5',layout:'长兴原版',unit:'站'.repeat(45),location:'柜'.repeat(28),code:'号'.repeat(120)});
      for(const row of active(ct)[0].rows){
        for(const key of row.slice(1))ct.v[key]=/^w\d[ABC]/.test(key)?'>10000':'30';
      }
      const cols=series(ct).find(g=>g.heads?.length===12);
      check(cols.rows.length===6,'full CT table missing');
      const count=await dynamicPages(ct,null);
      const pages=await collect(push=>renderReports([ct],null,push));
      CanvasRenderingContext2D.prototype.measureText=original;
      check(scales.size===2 && count===pages.length,'dry vs real');
      check(pages.flat().filter(t=>t.text==='>10000').length===36,'split reading');
      for(const p of pages){
        const fields=p.slice(3,p.findIndex(t=>t.text.startsWith('1. ')));
        const left=fields.filter(t=>t.left<340),right=fields.filter(t=>t.left>=340);
        check(left.map(t=>t.text).join('')==='场站名称：'+ct.v.unit+'设备名称：'+ct.v.location,'left');
        check(right.map(t=>t.text).join('').endsWith('系统编号：'+ct.v.code),'right');
        check(Math.max(...left.map(t=>t.left+t.width))+10<=Math.min(...right.map(t=>t.left)),'no gutter');
        check(fields.every(t=>t.size===10.5),'squashed metadata');
      }
      window.bat=sample('battery','cellDetail');
      Object.assign(bat.v,{cells:'75',system:'',location:'模拟直流屏',code:'DC-01',layout:'金华组合版'});
      for(const row of active(bat)[0].rows)bat.v[row[1]]='2.15';
      db.records=[ct,bat,arrester];
      edit(ct.id);goto(3);
      check(!document.querySelector('[data-key=layout]') && !choices.layout && !fresh('ct').v.layout,'old picker');
      check(validSet([ct.id],false)?.length===1,'old layout blocked');
      const previous=JSON.stringify(ct);
      const info=document.createElement('p');
      await verifyLayout([ct],false,info);
      check(info.textContent.includes('预计 '+count+' 页') && previous===JSON.stringify(ct),'preflight');
      const single=await collect(push=>renderReports([arrester],null,push));
      check(single.length===1 && !single[0].some(t=>t.py>783),'single-page footer');
      const multi=await collect(push=>renderReports([bat],null,push));
      check(multi.length>=3,'short battery record');
      multi.forEach((p,i)=>check(p.at(-1).text==='第 '+(i+1)+' 页 / 共 '+multi.length+' 页','preview footer'));
      window.sampleMeta={title:'光伏电站电气设备试验报告（模拟数据）',keys:'测'.repeat(110),
        lead:'甲'.repeat(120),tech:'乙'.repeat(120),people:'丙'.repeat(120),date:'2026-04-20'};
      const allLong={...sampleMeta,keys:'测'.repeat(120)};
      for (const k of ['number','project','author','check','review','approve'])allLong[k]='编'.repeat(120);
      const stress=await collect(push=>renderReports([ct],allLong,push));
      const approval=stress[1].filter(t=>t.py<792);
      for(const ch of '测甲乙丙')check(approval.map(t=>t.text).join('').includes(ch.repeat(120)),ch);
      check(approval.every(t=>t.py<783),'approval overflow');
      check(approval.filter(t=>t.text==='签字').length===4,'missing signature fields');
      let msg='';
      try{ textBox(canvasPage(true),0,0,10,10,'字'.repeat(100)); }catch(e){msg=e.message;}
      check(msg && !/金华|长兴/.test(msg),'wrong error message');
    }""")
    print('PASS 12-column CT, 120-character fields, legacy records, scales and footers')

    def pdf(name, args):
        with page.expect_download(timeout=60000) as dl:
            ev("async()=>saveFile('test.pdf','application/pdf',await pdfBytes("+args+"))")
        path = out/name
        dl.value.save_as(path)
        with fitz.open(path) as doc:
            assert all(abs(p.rect.width-595.3)<0.1 and abs(p.rect.height-841.9)<0.1 for p in doc)
            return [p.get_text() for p in doc]

    ev("preview([bat.id],null)")
    assert page.locator('#sheets img').count() == 3
    ev("modal.close()")
    battery = pdf('Pagination-Single.pdf','[bat],null')
    assert len(battery)>=3 and sum(t.count('2.15') for t in battery)==75
    book = pdf('Pagination-Book.pdf','[ct,bat],sampleMeta')
    assert len(book)==ev("bookPlan([ct,bat],sampleMeta).then(p=>p.total)")
    assert '第 1 页' not in book[0] and ''.join(book).count('>10000')==36
    assert all(book[1].count(ch)==n for ch,n in [('测',110),('甲',120),('乙',120),('丙',120)])
    for texts,start in [(battery,1),(book,2)]:
        for i,t in enumerate(texts[start-1:],start):
            assert t.count('页 / 共')==1 and f'第 {i} 页 / 共 {len(texts)} 页' in t,t[-100:]
    assert not errors,errors
    print('PASS A4 PDF text layer, one footer per page, device pages',len(battery),'book pages',len(book))
    browser.close()
