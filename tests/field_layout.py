"""Exercise the packaged forms, including optional columns and period grouping."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(locale='zh-CN')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.getenv('APP_URL', 'http://127.0.0.1:8295/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate
    for width in (320, 360, 412, 1024):
        page.set_viewport_size({'width':width, 'height':760})
        result = ev("""() => {
          const problems=[];
          function check(name) {
            if (document.documentElement.scrollWidth > innerWidth+1) problems.push(name+' overflow');
            for (const el of all('[data-bind]')) {
              if (!el.closest('label')?.innerText.trim()) problems.push(name+' unlabeled '+el.dataset.key);
            }
          }
          let count=0;
          for (const type of Object.keys(kinds)) {
            cur=fresh(type);
            cur.on=groups(cur).map(g=>g.id);
            for (let i=0;i<4;i++) {
              goto(i);
              if(i===2) {
                all('#stage details').forEach(d=>d.open=true);
                const expected = active(cur).flatMap(g=>g.rows.flatMap(row=>row.slice(1))).sort();
                const inputs=all('.measure input[data-key]');
                if (JSON.stringify(inputs.map(e=>e.dataset.key).sort())!==JSON.stringify(expected))
                  problems.push(type+' changed measurement keys');
                if(inputs.some(e=>!e.ariaLabel || e.readOnly!==e.dataset.key.startsWith('=')))
                  problems.push(type+' bad label or editing mode');
                count+=inputs.length;
              }
              check(type+' '+i);
            }
          }
          page('reports');check('reports');
          return {categories:Object.keys(kinds).length, count, problems};
        }""")
        assert not result['problems'], (width, result['problems'][:30])
        print('PASS', width, result)
    page.set_viewport_size({'width':375, 'height':812})
    for kind in ('ct', 'pt'):
        ev("k=>{cur=fresh(k);cur.on=['w'];goto(2)}",kind)
        assert ev("""all('.measure label[data-field="reading"] input').slice(0,6).map(e=>e.dataset.key)""")==[
            'w0A0','w0B0','w0C0','w0A1','w0B1','w0C1']
        assert ev("document.querySelector('[data-key=w0C1]').getBoundingClientRect().bottom < document.querySelector('.foot').getBoundingClientRect().top")
        if kind=='ct':
            page.locator('[data-key=w0A1]').fill('2700')
            page.locator('#use_factory').uncheck()
            assert ev("!$('[data-key=w0u]') && $('[data-key=w0A1]').value==='2700' && !cur.v.w0A0")
    ev("cur=fresh('tr');cur.on=['dc'];cur.v.connection='Dyn11';goto(2)")
    for ref in ('factory', 'previous'):
        page.locator('#use_'+ref).uncheck()
        assert ev("all('.measure')[0].querySelectorAll('[data-field=reading]').length===1")
    assert ev("!$('[data-field=reference]') && $('[data-field=computed] input').readOnly")
    page.get_by_role('button',name='填写说明').click()
    assert '相间差' in page.locator('#modal').inner_text()
    assert not errors, errors
    print('PASS grouped CT/PT labels, value binding, optional comparisons, read-only cells and help')
    browser.close()
