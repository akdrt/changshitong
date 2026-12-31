"""Exercise the real mobile controls and recomputation after changing voltage classes."""
import os,csv,io
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':380,'height':845},locale='zh-CN')
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.getenv('APP_URL','http://127.0.0.1:8288/FieldTest-3.0.html'))
 page.context.set_offline(True)
 page.set_default_timeout(5000)
 ev=page.evaluate
 def pick(v):
  q=page.locator('[data-level="'+v+'"]')
  q.click()
  assert q.get_attribute('aria-pressed')=='true'
  assert ev('cur.v.system')==v
 def field(k):return page.locator('[data-key="'+k+'"]')
 ev("create('moa','ir')")
 field('nature').select_option('交接试验')
 field('unit').fill('模拟站')
 field('location').fill('避雷器')
 pick('35')
 for w in (320,360,390,420):
  page.set_viewport_size({'width':w,'height':845})
  assert ev("document.documentElement.scrollWidth<=innerWidth+1")
 page.screenshot(path='dist/Voltage.png')
 ev('goto(1)')
 assert field('system').input_value()=='35'
 field('kv').fill('51')
 field('megger').fill('2500')
 ev('goto(2)')
 field('bodyA').fill('1500')
 assert ev("inspect(cur).byKey.bodyA.level")=='ok'
 assert '1000 MΩ' in page.locator('#stage').inner_text()
 ev("cur.v.verdict='合格';goto(0)")
 pick('110')
 assert ev("cur.v.verdict")== '待复核'
 ev('goto(2)')
 assert ev("inspect(cur).byKey.bodyA.level")=='warn'
 assert '2500 MΩ' in page.locator('#stage').inner_text()
 assert ev("cur.v.kv==='51' && cur.v.bodyA==='1500' && cur.v.megger==='2500'")
 page.screenshot(path='dist/VoltageCheck.png')
 rows=list(csv.reader(io.StringIO(ev('rawCSV([cur])'))))
 assert rows[0][-1]=='判据与核查' and all(len(row)==14 for row in rows)
 assert any(r[4]=='110' and '2500' in r[-1] and '20.0.3' in r[-1] for r in rows)
 ev("page();duplicate(db.records[0].id)")
 assert ev("cur.v.system==='110' && !cur.v.bodyA")
 pick('10')
 ev("page();records('10kV')")
 assert page.locator('#records .record').count()==1
 ev("records('110 kV')")
 assert page.locator('#records .record').count()==1
 ev("edit(db.records[0].id);goto(1)")
 field('system').fill('6.3')
 assert ev("voltageText(cur)")=='6.3 kV'
 suggested=ev("suggestions('系统电压 35 kV\\n额定电压 51 kV')")
 assert suggested["system"]=="35" and suggested["kv"]=="51",suggested
 assert not ev("suggestions('额定电压 35kV').system")
 ev("page();create('oilTest','oilBreak')")
 pick('110')
 ev('goto(1)')
 field('oilStage').select_option('变压器运行油')
 field('oilElectrode').select_option('GB/T 507 平板电极')
 ev('goto(2)')
 for i in range(6):field('x_oilBreak_0_'+str(i)).fill('39')
 assert '≥40 kV' in page.locator('#resultsoilBreak').inner_text()
 ev('goto(0)')
 pick('35')
 ev('goto(2)')
 assert '≥35 kV' in page.locator('#resultsoilBreak').inner_text()
 assert ev("inspect(cur).byKey['=x_oilBreak_0_6'].level")=='ok'
 assert not errors,errors
 print('PASS mobile voltage switching, preservation, search, CSV, OCR fields and oil calculation')
 b.close()
