"""External files stay in the local QA directory, always outside version control."""
import hashlib, json, os,zipfile,re
from pathlib import Path
src=Path(os.getenv('WEB_DATA','../scratch/fieldweb'))
dest=Path(os.getenv('BENCH_DIR','dist/expanded'))
def add(rows,group,name,expected,source,data,fmt='png'):
 sha=hashlib.sha256(data).hexdigest()
 folder=dest/group
 folder.mkdir(parents=True,exist_ok=True)
 path=folder/(name+'.'+fmt)
 if not path.exists() or path.read_bytes()!=data:path.write_bytes(data)
 rows.append(dict(id=name,group=group,want=expected,source=source,sha256=sha,file=str(path.relative_to(dest))))
def save(name,rows):
 assert len({r['sha256'] for r in rows})==len(rows)
 print(name,len(rows))
 (dest/(name+'.json')).write_text(json.dumps(rows,ensure_ascii=False))
def readings():
 rows=[]
 with zipfile.ZipFile(next(src.glob('renjithsasidharan*.zip'))) as z:
  base=next(p for p in z.namelist() if p.endswith('/data/ocr_training_data/gt.txt')).removesuffix('gt.txt')
  for i,line in enumerate(z.read(base+'gt.txt').decode().splitlines()):
   file,text=line.split()
   assert re.fullmatch(r'\d+(\.\d+)?',text)
   add(rows,'meter',f'R{i+1:03}',text,file,z.read(base+file))
 assert len(rows)==319
 save('meter',rows)
def writing():
 rows=[]
 with zipfile.ZipFile(next(src.glob('Fzkuji*.zip'))) as z:
  p=next(x for x in z.namelist() if x.endswith('annotations/instances_val2017.json'))
  a=json.loads(z.read(p))
  labels={v['id']:v['name'] for v in a['categories']}
  for im in a['images']:
   letters=[r for r in a['annotations'] if r['image_id']==im['id']]
   text=''.join(labels[c['category_id']] for c in sorted(letters,key=lambda c:c['bbox'][0]+.5*c['bbox'][2]))
   f=im['file_name']
   add(rows,'hand',f"W{im['id']:03}",text,f,z.read(p.split('annotations/')[0]+'images/val2017/'+f),'jpg')
 assert len(rows)==128
 save('hand',rows)
if __name__=='__main__':readings();writing()
