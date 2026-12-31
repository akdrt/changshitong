"""Run against the APK's extracted index.html. Viewport resizing simulates adjustResize."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':320,'height':568}, locale='zh-CN', is_mobile=True, has_touch=True)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(7000)
    page.goto(os.getenv('APP_URL','http://127.0.0.1:8295/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev=page.evaluate

    def field(key):
        return page.locator('[data-key="'+key+'"]')

    def jump():
        ev('goto(3)')
        page.locator('.pointLink').first.tap()
        return ev("$('.locate')?.dataset.key")

    def simulate_keyboard(key, height):
        q=field(key)
        q.evaluate("e=>e.scrollIntoView({block:'center'})")
        q.tap()
        page.set_viewport_size({'width':320,'height':height})
        page.wait_for_function("""k=>{
          const el=document.activeElement;
          if(el.dataset.key!==k) return false;
          const r=el.closest('label').getBoundingClientRect();
          const top=Math.max(0,$('.edithead')?.getBoundingClientRect().bottom||0);
          return r.top>=top && r.bottom<=$('.foot').getBoundingClientRect().top;
        }""",arg=key)
        if key.startswith('w0'):
            assert ev("""() => {
              const periods=all('.measure')[0].querySelectorAll('.period');
              return periods[Number(document.activeElement.dataset.key.slice(-1))].getBoundingClientRect().top>=0;
            }""")
        q.blur()
        page.set_viewport_size({'width':320,'height':568})

    ev("create('ct','w');goto(2)")
    assert ev("$('[data-key=w0C0]').getBoundingClientRect().bottom<=$('.foot').getBoundingClientRect().top")
    assert jump()=='w0A0'
    for key,h in [('w0C0',300),('w0A1',350),('w1B1',275)]:
        simulate_keyboard(key,h)
    ev("goto(0)")
    simulate_keyboard('tester',300)
    ev("goto(1)")
    simulate_keyboard('ratio2',270)
    ev("goto(3)")
    simulate_keyboard('note',320)
    print('PASS 320x568 first row and six focused fields in 270–350 px simulated keyboard viewports')

    for k in ('ct','pt'):
        ev("k=>{page();create(k,'w');Object.assign(cur.v,{medium:'浇注式',megger:'2500',count:'1',system:'35'})}",k)
        assert jump()=='w0A0'
        for index,key in enumerate(('w0A0','w0B0','w0C0','w0A1','w0B1','w0C1')):
            field(key).fill(str(3500+index))
        assert ev("['A','B','C'].map(p=>[cur.v['w0'+p+'0'],cur.v['w0'+p+'1']])")==[
            ['3500','3503'],['3501','3504'],['3502','3505']]
    ev("page();create('tr','dc');Object.assign(cur.v,{connection:'Dyn11',tap:'Ⅲ'})")
    assert jump().startswith('Rd_')
    ev("page();create('moa','hv')")
    assert jump()=='u1A'
    ev("page();create('moa','ir');Object.assign(cur.v,{nature:'交接试验',system:'110',megger:'5000',bodyB:'1500'})")
    assert jump()=='bodyB'
    print('PASS CT/PT phase and period mapping, actual readings before references, warning before blanks')

    ev("page();create('ct','ratio');goto(2)")
    field('in0_0').fill('300')
    field('out0_0').fill('5')
    ratio=field('actual0_0')
    assert ratio.get_attribute('placeholder')=='60'
    field('out0_0').fill('')
    assert not ratio.get_attribute('placeholder')
    ratio.fill('59.8')
    field('in0_0').fill('')
    assert ratio.input_value()=='59.8'
    assert not errors, errors
    print('PASS recalculation, stale hint removal and manual value preservation')
    browser.close()
