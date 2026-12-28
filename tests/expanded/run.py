"""Replay local files on the original offline HTML versions. Do not submit any fields."""
import asyncio,json,os,sys,time
from pathlib import Path
from playwright.async_api import async_playwright
root=Path(os.environ.get('BENCH_DIR','dist/expanded'))
async def run(version,group,workers):
 rows=json.loads((root/(group+'.json')).read_text())
 version_dir=root/version
 version_dir.mkdir(exist_ok=True)
 out=version_dir/(group+'.jsonl')
 seen={}
 if out.exists():
  for line in out.read_text().splitlines():
   r=json.loads(line)
   seen[r['id']]=r['sha256']
 for row in rows:
  if row['id'] in seen:assert row['sha256']==seen[row['id']]
 assert len(set(r['id'] for r in rows))==len(rows)
 jobs=iter([r for r in rows if r['id'] not in seen])
 total=len(seen);start=time.time()
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  async def worker():
   nonlocal total
   while True:
    todo=[]
    for _ in range(48):
     item=next(jobs,None)
     if item:todo.append(item)
    if not todo:break
    page=await b.new_page(viewport={'width':390,'height':844})
    await page.goto(os.getenv('ORIGIN','http://127.0.0.1:8296')+'/FieldTest-'+version+'.html')
    await page.context.set_offline(True)
    await page.evaluate("document.body.appendChild(Object.assign(document.createElement('input'),{type:'file',multiple:true,id:'bench'}));0")
    await page.locator('#bench').set_input_files([str(root/t['file']) for t in todo])
    for i,r in enumerate(todo):
     raw,got,ms=await page.evaluate("""async i=>{
      const start=performance.now();
      const raw=await recognize($('#bench').files[i],()=>{},true);
      return [raw.trim(),readingTokens(raw).join(' '),Math.round(performance.now()-start)]
     }""",i)
     with out.open('a') as o:
      print(json.dumps(dict(id=r['id'],sha256=r['sha256'],raw=raw,got=got,ms=ms),ensure_ascii=False),file=o)
     total+=1
     if total%50==0 or total==len(rows):print(version,group,total,len(rows),round(time.time()-start),'s',flush=True)
    await page.close()
  await asyncio.gather(*(worker() for _ in range(workers)))
  await b.close()
if __name__=='__main__':
 for group in sys.argv[2:]:asyncio.run(run(sys.argv[1],group,int(os.getenv('WORKERS','2'))))
