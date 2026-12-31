"""Run recorded OCR responses through the real crop dialog, without pressing confirm."""
import os,json
from prepare import dest
from playwright.sync_api import sync_playwright

def replay():
 cases=[]
 for kind in ('frames','hand','meter','sheets','generated'):
  raw={r['id']:r['raw'] for r in map(json.loads,(dest/'2.6'/(kind+'.jsonl')).read_text().splitlines())}
  for row in json.loads((dest/(kind+'.json')).read_text()):
   cases.append(dict(id=row['id'],raw=raw[row['id']],paper=kind in ('sheets','hand') or row['group'] in ('row','hand','paper'),size=len(row['want'].split()) or 1))
 assert len(cases)==2167
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':390,'height':844})
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(os.getenv('APP_URL','http://127.0.0.1:8296/FieldTest-2.6.html'))
  page.context.set_offline(True)
  page.evaluate("create('oilTest','oilBreak');goto(2);captureRow(0,0)")
  with page.expect_file_chooser() as fc: page.get_by_role('button',name='相册',exact=True).click()
  fc.value.set_files(str(dest/'print/print-700.jpg'))
  page.wait_for_function("!$('#photoArea').hidden")
  got=page.evaluate("""async cases=>{
   const prior=JSON.stringify(cur), result={};
   for(const {id,raw,paper,size} of cases){
    $(paper?'#sheetPhoto':'#singlePhoto').click();
    if(paper){
     if(+$('#photoCount').max<size)throw Error('Too few fields for '+id);
     $('#photoCount').value=size;
     $('#photoCount').dispatchEvent(new Event('input'));
    }
    recognize=async()=>raw;
    await $('#photoArea button').onclick();
    all('#modal .actions button').at(-1).click();
    const values=all('#pendingReadings input:not([type=checkbox]):not(#photoRepeat)').map(x=>x.value);
    if(!paper && values.length && (!$('#photoRepeat') || $('#photoRepeat').value || !$('#photoChecked').disabled))
      throw Error('Missing independent re-entry '+id);
    if((values.length && values.length!==size) || !$('.capturePanel .primary').disabled || JSON.stringify(cur)!==prior)
      throw Error('Unsafe staging '+id);
    result[id]=values.join(' ');
   }
   return result;
  }""",cases)
  assert len(got)==len(cases) and not errors,errors
  blank=[r['id'] for r in cases if r['id'].startswith('S2') and got[r['id']]]
  print('Staged blank middle',blank)
  assert not blank
  (dest/'guard.json').write_text(json.dumps(got))
  print('PASS',len(got),'dialog checks, unchanged record')
  browser.close()
if __name__=='__main__':replay()
