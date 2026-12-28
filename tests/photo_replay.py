"""Replay the same crops through the photo dialog, without camera hardware."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
folder=Path('dist/photos'+os.getenv('SUFFIX',''))
cases=json.loads(next(folder.glob('2.5-100*.json')).read_text())
assert len(cases)==360
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844})
 page.goto(os.getenv('BASELINE_URL','http://127.0.0.1:8188/FieldTest-2.5.html'))
 page.context.set_offline(True)
 page.set_default_timeout(5000)
 ev=page.evaluate
 ev("create('oilTest','oilBreak');goto(2);captureRow(0,0)")
 before=ev('JSON.stringify(cur)')
 # Trigger the same change callback as the device picker. Inspect the proposed edits.
 ev("""()=>{window.pickFile=(_,fn)=>fn(window.sample);document.body.appendChild(Object.assign(document.createElement('input'),{type:'file',multiple:true,id:'again'}));}""")
 page.locator('#again').set_input_files([str(folder/c['name']) for c in cases])
 for i,c in enumerate(cases):
  got=ev("""async i=>{
   window.sample=$('#again').files[i];
   const find=t=>all('#modal button').find(b=>b.textContent===t);
   const old=$('#readStatus');old.textContent='';
   find('相册').click();
   while(!old.textContent)await new Promise(r=>setTimeout(r,5));
   await find('识别选区').onclick();
   find('按顺序分配').click();
   if(!$('.capturePanel .primary').disabled)throw Error('staged without review');
   return all('#pendingReadings input:not([type=checkbox])').map(a=>a.value).join(' ');
  }""",i)
  assert got==c['got'],(c,got)
  if c['name']=='row-101.jpg':
   page.locator('#photoChecked').scroll_into_view_if_needed()
   page.screenshot(path='dist/staged.png')
 assert ev('JSON.stringify(cur)')==before
 print('PASS 360 file callbacks through the real crop, recognition and assignment dialogs with zero unconfirmed changes')
 b.close()
