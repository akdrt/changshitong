"""Check the selector, export validation and persisted readings in the packaged UI."""
import os
import fitz
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, locale='zh-CN')
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(os.getenv('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate
    ev("""create('cable','ac');
      cur.tools=[{tool:'模拟仪器',number:'T1',due:'2027-01-01'}];
      Object.assign(cur.v,{unit:'模拟站',location:'试验间隔',date:'2026-04-20',tester:'试验员',
        system:'10',insType:'橡塑',rating:'8.7/10'});
      for(const c of ABC)Object.assign(cur.v,{['volt'+c]:'14.79',['freq'+c]:'50',
        ['time'+c]:'60',['result'+c]:'通过'});
      goto(2)""")
    for text, allowed in [('发生击穿', False), ('未发生击穿', True), ('耐压不合格', False), ('/', False)]:
        page.locator('[data-key=resultA]').fill(text)
        ev('goto(3)')
        page.locator('[data-key=review]').fill('模拟审核')
        page.locator('[data-key=reviewDate]').fill('2026-04-21')
        assert ev("""!$('[data-key=verdict] option[value=合格]').disabled""") == allowed
        # Simulate a saved 3.0.1 verdict. Both single and combined reports must recheck.
        assert ev("""()=>{
          cur.v.verdict='合格';
          const second=structuredClone(cur);
          second.id=uid();second.v.verdict='待复核';db.records.push(second);
          const results=[!!validSet([cur.id],false),!!validSet([cur.id],true),!!validSet([second.id,cur.id],true)];
          db.records.pop();cur.v.verdict='待复核';goto(2);return results;
        }""") == [allowed]*3
    # Imported records retain the signed source until the reviewer chooses a new verdict.
    for kind, group, key, values in [
        ('ct','freq','resultA',dict(testUA='22',resultA='不满足要求')),
        ('cable','sheath','coverOkB',dict(coverUB='10',coverTB='1',coverOkB='未试验')),
        ('vcb','break','break0_4',dict(break0_2='32',break0_3='1',break0_4='')),
        ('moa','ir','bodyA',dict(nature='交接试验',moaPhases='A',system='１１０',megger='５０００',bodyA='２４９９')),
    ]:
        ev("""([type,group,fields])=>{
            const r=fresh(type);r.on=[group];r.tools=[{tool:'模拟仪器',number:'T1',due:'2027-01-01'}];
            Object.assign(r.v,{unit:'软件自测模拟样本 禁止签发',location:'模拟间隔',tester:'模拟试验',
              date:'2026-04-20',system:'10',layout:'金华组合版',review:'模拟审核',reviewDate:'2026-04-21',
              reviewReason:'模拟复核',verdict:'合格'},fields);
            db.records.unshift(r);save();edit(r.id);goto(2);
        }""",[kind,group,values])
        control=page.locator('#stage [data-key="'+key+'"]')
        assert control.input_value()==values[key]
        if kind!='moa':
            assert control.get_attribute('list')=='acResults'
        ev('goto(3)')
        assert ev("""()=>{
            const verdict=$('#stage [data-key=verdict]');
            const peer=structuredClone(cur);
            peer.id=uid();peer.v.verdict='待复核';db.records.push(peer);
            const ok=verdict.selectedOptions[0].textContent==='待重新确认' &&
              verdict.querySelector('option[value=合格]').disabled && cur.v.verdict==='合格' &&
              rawCSV([cur]).includes('待复核') && !validSet([cur.id],false) &&
              !validSet([cur.id],true) && !validSet([peer.id,cur.id],true);
            db.records.pop();return ok;
        }"""), (kind,key)
        page.locator('#stage [data-key=verdict]').select_option('待复核')
        assert ev("cur.v.verdict==='待复核' && !!validSet([cur.id],true)")
        if kind in ['ct','moa']:
            with page.expect_download(timeout=30000) as download:
                page.get_by_role('button',name='导出 PDF',exact=True).click()
            with fitz.open(download.value.path(),filetype='pdf') as doc:
                text=''.join(''.join(pg.get_text().split()) for pg in doc)
                assert values[key] in text and '结论待复核' in text and '结论合格' not in text
    ev("""page();create('ct','ratio');Object.assign(cur.v,{count:'2',ratio2:'300/1',actual0_1:'300.257'});goto(1)""")
    page.locator('[data-key=count]').select_option('1')
    assert ev("""cur.v.count==='2' && $('[data-key=count]').value==='2' &&
        rawCSV([cur]).includes('300.257') && JSON.stringify(series(cur)).includes('300.257')""")
    ev("""page();create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',tap:'Ⅰ,Ⅱ,Ⅲ'});
      cur.v[active(cur)[0].rows[0][3]]='13.2467';goto(1)""")
    page.locator('[data-key=tap]').fill('Ⅱ,Ⅲ')
    assert ev("cur.v.tap==='Ⅰ,Ⅱ,Ⅲ' && $('[data-key=tap]').value==='Ⅱ,Ⅲ'")
    page.locator('[data-key=tap]').blur()
    assert ev("""cur.v.tap==='Ⅰ,Ⅱ,Ⅲ' && $('[data-key=tap]').value===cur.v.tap &&
        rawCSV([cur]).includes('13.2467') && JSON.stringify(series(cur)).includes('13.2467')""")
    ev("""page();create('moa','ir');goto(2);editConditions()""")
    page.locator('#modal [data-key=moaPhases]').select_option('B')
    page.get_by_role('button', name='保存条件').click()
    ev('resumeEntry(cur.id)')
    assert ev("""trialProgress(cur).total===1 && $('#padCol').value==='2'""")
    assert not errors, errors
    print('PASS legacy verdicts, preview, single and merged PDF gates, CT/TR protection, single-phase entry')
    browser.close()
