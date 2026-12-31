"""Run against a built offline page. Canvas fixtures contain simulated readings only."""
import base64
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 360, 'height': 780}, locale='zh-CN')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.set_default_timeout(10000)
    page.goto(os.getenv('APP_URL', 'http://127.0.0.1:8188/FieldTest-3.0.html'))
    page.context.set_offline(True)
    ev, locator = page.evaluate, page.locator
    cases = ev("""()=>{
      window.sampleRow=({light=0,angle=0,pad=16,partial=false,multi=false}={})=>{
        const c=document.createElement('canvas'),w=c.width=720+2*pad,h=c.height=multi?220:angle?166:120;
        const ctx=c.getContext('2d'),bg=ctx.createLinearGradient(0,0,w,0);
        const colors=[['#fafafa'],['#b9b7b2'],['#a5a091'],['#dcdcdc','#a5a5a5']][light];
        bg.addColorStop(0,colors[0]);bg.addColorStop(1,colors.at(-1));
        ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
        ctx.translate(w/2,h/2);ctx.rotate(angle*Math.PI/180);
        ctx.lineWidth=3;ctx.fillStyle=ctx.strokeStyle='#202124';
        const half=multi?100:50;
        ctx.strokeRect(-360,-half,720,2*half);
        for(const x of [-120,120]){
          ctx.beginPath();ctx.moveTo(x,-half);ctx.lineTo(x,half);ctx.stroke();
        }
        if(multi){ctx.beginPath();ctx.moveTo(-360,0);ctx.lineTo(360,0);ctx.stroke();}
        if(partial)ctx.clearRect(-365,-half-5,10,2*half+10);
        ctx.font='48px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText('50.1',-240,0);ctx.fillText('43.0',240,0);
        return c;
      };
      const cases=[];
      for(const light of [0,1,2,3])for(const angle of [-4,0,4])for(const pad of [16,210]){
        const result=readRuledRow(sampleRow({light,angle,pad}),3);
        cases.push({light,angle,pad,values:result?.values,error:result?.error});
      }
      return cases;
    }""")
    assert len(cases) == 24
    for case in cases:
        assert case.get('values') == ['50.1','/','43.0'], case
    assert ev("""[readRuledRow(sampleRow({partial:true}),2),readRuledRow(sampleRow({multi:true}),3),
      readRuledRow(sampleRow({light:2}),2)].every(x=>!!x?.error)""")
    print('PASS 24 lighting/tilt/margin cases, reject partial frame, multiple rows and wrong count')

    def button(text):
        return locator('#modal').get_by_role('button', name=text, exact=True).first

    def start(kind='ct', group='w', scope='AC', index=0):
        ev("""([type,group,scope,index])=>{modal.close();page();create(type,group);
          Object.assign(cur.v,{ctptPhases:scope,moaPhases:scope,count:'1'});goto(2);captureRow(0,index)}""",
           [kind, group, scope, index])

    def upload(image):
        with page.expect_file_chooser() as fc:
            button('相册').click()
        fc.value.set_files({'name':'sample.png','mimeType':'image/png','buffer':base64.b64decode(image.split(',')[1])})
        page.wait_for_function("!$('#photoArea').hidden")

    def stage(text, paper=True):
        locator('#sourceText').fill(text)
        button('按顺序分配' if paper else '核对单值').click()

    def confirm():
        locator('#photoChecked').check()
        button('确认填入').click()

    fields = locator('#pendingReadings input:not([type=checkbox]):not(#photoRepeat)')
    for kind in ['ct','pt','moa']:
        for scope in ['A','B','C','AB','AC','BC','ABC']:
            start(kind, 'ir' if kind=='moa' else 'w', scope)
            button('手抄记录').click()
            assert locator('#photoCount').input_value()==str(len(scope))
            assert ev("$('#photoCol').selectedOptions[0].text[0]")==scope[0]
            assert ev("scope=>Array.from($('#photoCol').options).every(o=>!(/^[ABC]相/.test(o.text)) || scope.includes(o.text[0]))",scope)
    start('ct','ratio')
    button('手抄记录').click()
    assert locator('#photoCount').input_value()=='2'
    stage('100 200')
    assert [f.get_attribute('aria-label')[0] for f in fields.all()]==['A','C']
    assert fields.first.get_attribute('inputmode')=='decimal'
    confirm()
    assert ev("cur.v.actual0_0==='100' && cur.v.actual2_0==='200' && !cur.v.actual1_0")
    print('PASS seven phase scopes and down-column ratio assignment')

    for value, expected in [('５０００　５２００','5200'),('5000 ∞','∞'),('5000 OL','OL'),('5000 超量程','超量程')]:
        start()
        button('手抄记录').click()
        stage(value)
        assert fields.count()==2 and fields.nth(1).get_attribute('aria-label').endswith('C相前 (MΩ)')
        assert ev("!cur.v.w0A0 && !cur.v.w0C0 && !$('#photoChecked').checked")
        confirm()
        assert ev("cur.v.w0A0==='5000' && !cur.v.w0B0 && cur.v.w0C0") == expected
        if expected!='5200':
            assert ev("inspect(cur).required.some(msg=>msg.includes('量程'))")
    start()
    button('手抄记录').click()
    button('对照原图逐格填').click()
    fields.first.fill('＞５０００')
    fields.nth(1).fill('OL')
    confirm()
    assert ev("cur.v.w0A0==='>5000' && !cur.v.w0B0 && cur.v.w0C0==='OL'")
    start()
    button('手抄记录').click()
    stage('? 5000')
    assert locator('#photoChecked').is_disabled()
    locator('.skipPhotoCell').click()
    assert fields.first.input_value()=='/'
    confirm()
    assert ev("!cur.v.w0A0 && !cur.v.w0B0 && cur.v.w0C0==='5000'")
    start()
    locator('#photoCol').select_option(label='频率 (Hz)')
    for word in ['OL','∞','超量程','１２Ｖ','②','1.2.3']:
        stage(word,False)
        assert not fields.count()
    stage('５０',False)
    fields.first.fill('OL')
    confirm()
    assert ev("modal.open && !cur.v.w0f")
    print('PASS full-width readings and IR symbols, range review and non-IR guards at stage and commit')

    start()
    upload(ev("sampleRow().toDataURL()"))
    stage('５０００．０',False)
    assert 'C相前' in locator('#nextPhoto').inner_text()
    locator('#photoRepeat').fill('5000')
    assert locator('#nextPhoto').is_disabled()
    locator('#photoRepeat').fill('5000.0')
    locator('#photoChecked').check()
    with page.expect_file_chooser() as picker:
        locator('#nextPhoto').click()
    picker.value.set_files({'name':'sample.png','mimeType':'image/png',
                            'buffer':base64.b64decode(ev("sampleRow().toDataURL()").split(',')[1])})
    page.wait_for_function("!$('#photoArea').hidden")
    assert ev("$('#photoCol').selectedOptions[0].text.startsWith('C相前')")
    stage('∞',False)
    locator('#photoRepeat').fill('OL')
    assert locator('#photoChecked').is_disabled()
    locator('#photoRepeat').fill('∞')
    confirm()
    assert ev("cur.v.w0A0==='5000.0' && !cur.v.w0B0 && cur.v.w0C0==='∞'")
    print('PASS single-photo re-entry, precision mismatch, A directly to C and symbol confirmation')

    start(scope='ABC')
    button('手抄记录').click()
    upload(ev("""()=>{
      const c=document.createElement('canvas');c.width=1500;c.height=2100;
      const x=c.getContext('2d');x.fillStyle='#a5a091';x.fillRect(0,0,1500,2100);
      for(const y of [840,960,1080])x.drawImage(sampleRow({light:2}),374,y);
      return c.toDataURL();
    }"""))
    canvas=locator('#photoArea canvas')

    def drag(x,y,w,h):
        canvas.scroll_into_view_if_needed()
        rect=canvas.bounding_box()
        sx,sy=ev("[$('#photoArea canvas').width,$('#photoArea canvas').height]")
        def move(a,b):
            page.mouse.move(rect['x']+a*rect['width']/sx,rect['y']+b*rect['height']/sy,steps=4)
        move(x,y)
        page.mouse.down()
        move(x+w,y+h)
        page.mouse.up()

    def scan():
        button('识别选区').click()
        page.wait_for_function("!$('#photoArea button').disabled")

    before=canvas.bounding_box()['width']/1500
    drag(300,760,900,520)
    button('放大选区').click()
    assert not locator('#sourceText').input_value() and not fields.count()
    assert canvas.bounding_box()['width']/900 > before*1.8
    scan()
    assert not locator('#sourceText').input_value()
    drag(68,199,764,122)
    assert not locator('#readStatus').inner_text()
    scan()
    assert locator('#sourceText').input_value()=='50.1 / 43.0', locator('#readStatus').inner_text()
    button('按顺序分配').click()
    locator('#photoChecked').check()
    button('重新框选').click()
    button('恢复整图').click()
    assert ev("$('#photoArea canvas').width===1500 && $('#photoArea canvas').height===2100 && !$('#sourceText').value")
    assert not fields.count() and button('确认填入').is_disabled()
    assert ev("!cur.v.w0A0 && !cur.v.w0B0 && !cur.v.w0C0")
    assert not errors, errors
    print('PASS 360px A4 selection, zoom, multi-row rejection, fine selection and original reset')
    browser.close()
