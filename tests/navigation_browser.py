"""Focused transformer edits must survive WebView navigation without losing readings."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, locale='zh-CN')
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.goto(os.environ.get('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev = page.evaluate

    def field(key):
        return page.locator(f'#stage [data-key="{key}"]')

    def transformer():
        ev("""()=>{page();create('tr','dc');Object.assign(cur.v,{connection:'其他',windings:'D,yn',
          tap:'Ⅰ,Ⅱ',verdict:'合格',review:'测试审核',reviewDate:localDate()});
          window.original=cur;
          window.high=active(cur)[0].rows[0][3];window.low=active(cur)[0].rows.at(-1)[3];
          cur.v[high]='12.36';cur.v[low]='1.28';save();goto(1)}""")

    def focus_edit(key, value):
        field(key).fill(value)
        assert ev('key=>document.activeElement.dataset.key===key && cur.v[key]!==document.activeElement.value', key)

    def stored():
        return ev("JSON.parse(localStorage.getItem(storeKey)).records.find(r=>r.id===original.id).v")

    for key, value in [('tap', 'Ⅰ,Ⅱ,Ⅲ'), ('windings', 'D,yn,yn')]:
        for route in ['back()', 'page()', 'goto(2)']:
            transformer()
            focus_edit(key, value)
            ev(route)
            v = stored()
            assert v[key] == value and v['verdict'] == '待复核' and not v['reviewDate'], (route, v)
            assert ev("original.v[high]==='12.36' && original.v[low]==='1.28' && !unmappedReadings(original).length")
            ev("edit(original.id);goto(1)")
            assert field(key).input_value() == value
    print('PASS tap and windings persist before back, page and goto with readings intact')

    for key, bad, initial in [('tap', 'Ⅱ', 'Ⅰ,Ⅱ'), ('windings', 'D,y', 'D,yn')]:
        transformer()
        before = stored()
        focus_edit(key, bad)
        ev("window.detached=document.activeElement;back()")
        assert ev("cur===null && $('#toast').textContent.includes('已有数据')")
        assert ev('detached.value') == initial and stored() == before
        ev("detached.value='late';commitField(detached)")
        assert stored() == before
    transformer()
    field('tap').focus()
    ev("back()")
    assert stored()['verdict'] == '合格'
    transformer()
    focus_edit('tap', 'Ⅰ,Ⅱ,Ⅲ')
    ev("window.other=fresh('tr');other.v.tap='I';db.records.unshift(other);edit(other.id)")
    assert stored()['tap'] == 'Ⅰ,Ⅱ,Ⅲ' and ev("cur===other && cur.v.tap==='I'")
    ev("page();registerDevice(fresh('tr'));cur.v.tap='Ⅰ,Ⅱ';save();goto(1)")
    focus_edit('tap', 'Ⅰ,Ⅱ,Ⅲ')
    ev('back()')
    assert ev("view==='assets' && JSON.parse(localStorage.getItem(storeKey)).devices[0].v.tap==='Ⅰ,Ⅱ,Ⅲ'")
    print('PASS conflict rollback and toast, late change, unchanged focus, switching records, device profiles')

    def muted(key):
        return field(key).evaluate("""el=>el.placeholder==='未选相' && el.parentElement.classList.contains('unselectedPhase')
          && getComputedStyle(el).borderTopStyle==='dashed' && !el.disabled && !el.readOnly""")

    for kind, group, selected, outside in [('ct','w','w0A0','w0B0'), ('ct','ratio','actual0_0','actual1_0'),
                                            ('pt','ratio','actual2_0','actual1_0'), ('moa','counter','okA','okB')]:
        ev("""([kind,group])=>{page();create(kind,group);
          Object.assign(cur.v,{count:'1',ctptPhases:'AC',moaPhases:'AC',ratio1:'100/1'});goto(2)}""", [kind,group])
        assert muted(outside) and not muted(selected), (kind, group)
        if group == 'ratio':
            reference = field(outside).locator('xpath=ancestor::div[contains(@class,"measure")][1]').locator('input[readonly]')
            assert reference.input_value() or reference.get_attribute('placeholder') == '未选相'
        field(outside).fill('123')
        assert not muted(outside) and ev("inspect(cur).required.some(x=>x.includes('B相已有实测'))")
        ev("goto(2)")
        assert field(outside).input_value() == '123' and not muted(outside)
        field(outside).fill('')
        assert muted(outside)
        ev("cur.v.ctptPhases=cur.v.moaPhases='ABC';goto(2)")
        assert not muted(outside)
    print('PASS unselected phase hint, editable prior readings and conflict protection')
    assert not errors, errors
    browser.close()
