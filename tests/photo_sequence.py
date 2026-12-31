"""Exercise the mobile photo dialog with local fixtures from tests/expanded."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = Path('dist/expanded')
url = os.getenv('APP_URL', 'http://127.0.0.1:8293/FieldTest-3.0.html')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':360,'height':800},locale='zh-CN')
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(url)
    page.context.set_offline(True)
    page.set_default_timeout(12000)
    ev = page.evaluate

    def tap(text):
        page.get_by_role('button',name=text,exact=True).first.click()

    def upload(path):
        with page.expect_file_chooser() as picker:
            tap('相册')
        picker.value.set_files(fixtures/path)
        page.wait_for_function("!$('#photoArea').hidden")

    def scan():
        tap('识别选区')
        page.wait_for_function("!$('#photoArea button').disabled")
        return page.locator('#sourceText').input_value()

    def values():
        return ev("ABC.map(c=>cur.v['w0'+c+'0'])")

    ev("create('ct','w');cur.v.w0B0='1200';goto(2)")
    tap('拍照')
    tap('手抄记录')
    upload('sheet_blank/S200.jpg')
    page.locator('#photoCount').fill('2')
    assert scan()=='' and '检测到 3 格' in page.locator('#readStatus').inner_text()
    page.locator('#photoCount').fill('3')
    candidate=scan().split()
    assert len(candidate)==3 and candidate[1]=='/' and '?' in candidate
    tap('按顺序分配')
    assert page.locator('.paperCell').count()==3
    assert page.locator('#photoChecked').is_disabled()
    fields=page.locator('#pendingReadings input:not([type=checkbox])')
    assert fields.nth(1).input_value()==''
    for width in (320,360,390,420):
        page.set_viewport_size({'width':width,'height':800})
        assert ev('modal.scrollWidth<=modal.clientWidth+1')
    page.screenshot(path='dist/check-paper.png')
    fields.nth(0).fill('50.1')
    fields.nth(2).fill('43.0')
    page.locator('#photoChecked').check()
    fields.nth(2).fill('/')
    assert not page.locator('#photoChecked').is_checked()
    assert values()==[None,'1200',None]
    fields.nth(2).fill('43.0')
    page.locator('#photoChecked').check()
    tap('确认填入')
    assert values()==['50.1','1200','43.0']
    print('PASS grid positions, count conflict, missing reads, explicit skip, edits, 320-420 px')
    ev("page();create('ct','w');cur.v.w0B0='1200';goto(2)")
    tap('拍照')
    upload('glare/glare-702.jpg')
    assert scan()=='' and '强反光' in page.locator('#readStatus').inner_text()
    assert values()==[None,'1200',None]
    tap('取消')
    tap('拍照')
    upload('glare/glare-700.jpg')
    assert scan()=='853.11' and '反光' in page.locator('#readStatus').inner_text()
    tap('核对单值')
    nxt=page.locator('#nextPhoto')
    assert 'C相前' in nxt.inner_text()
    page.locator('#photoRepeat').fill('853.1')
    assert nxt.is_disabled()
    page.locator('#photoRepeat').fill('853.11')
    page.locator('#photoChecked').check()
    assert nxt.is_enabled()
    page.screenshot(path='dist/check-next.png')
    with page.expect_file_chooser() as picker:
        nxt.click()
    assert picker.value.element.get_attribute('capture')=='environment'
    assert ev("$('#photoCol').selectedOptions[0].text.startsWith('C相前')")
    assert ev("$('#photoArea').hidden && !$('#sourceText').value && !$('#photoChecked')")
    assert values()==['853.11','1200',None]
    picker.value.set_files(fixtures/'videoD/D001.png')
    page.wait_for_function("!$('#photoArea').hidden")
    assert scan()=='2.75'
    tap('核对单值')
    assert nxt.is_hidden()
    page.locator('#photoRepeat').fill('2.75')
    page.locator('#photoChecked').check()
    tap('确认填入')
    assert values()==['853.11','1200','2.75']
    assert ev("ABC.every(c=>!cur.v['w0'+c+'1'])")
    print('PASS glare, re-entry, next camera, skip B, last C, no after-test writes')
    ev("page();create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',tap:'Ⅰ'});goto(2)")
    tap('拍照')
    upload('videoD/D001.png')
    assert scan()=='2.75'
    tap('核对单值')
    page.locator('#photoRepeat').fill('2.75')
    page.locator('#photoChecked').check()
    with page.expect_file_chooser() as picker:
        nxt.click()
    picker.value.set_files([])
    assert ev("$('#photoDir').value==='col' && $('#photoCol').value==='3'")
    assert ev("$('#photoArea').hidden && !$('#sourceText').value")
    assert ev("active(cur)[0].rows.slice(0,3).map(r=>cur.v[r[3]])")==['2.75',None,None]
    tap('取消')
    assert ev("JSON.parse(localStorage.getItem(storeKey)).records.find(a=>a.id===cur.id).v[active(cur)[0].rows[0][3]]==='2.75'")
    assert not errors,errors
    print('PASS transformer down-column capture, cancel second photo, first persists')
    browser.close()
