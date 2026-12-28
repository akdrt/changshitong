"""Extract blank fixed A4 forms and checklist text from the supplied reports."""
from pathlib import Path
import json,fitz,docx,base64
src=Path('../attachments')
pdf=fitz.open(next(src.glob('*/*长兴*.pdf')))
cx=docx.Document(next(src.glob('*/*长兴*.docx')))
jh=docx.Document(next(src.glob('*/*金华*.docx')))
assert (len(pdf),len(cx.tables),len(jh.tables))==(22,15,81)
checks={}
for k,t,a,b in [('look',69,11,23),('supply',69,31,34),('setting',69,36,39),('fiber',69,41,45),('relay',69,62,69),('care',80,3,10),('secondary',8,10,15)]:
 table=(cx if k=='secondary' else jh).tables[t]
 checks[k]=[c.text.strip() for row in table.rows[a:b] for c in ([row.cells[0],row.cells[4]] if k=='secondary' else [row.cells[1]]) if c.text.strip() not in ('/','')]
Path('checks.js').write_text('const checks='+json.dumps(checks,ensure_ascii=False)+';\n')
forms={}
abc='ABC'
for index,kind,footer in [(0,'ct',None),(1,'ct',3),(14,'pt',19),(15,'iso',None),(16,'fuse',None),(17,'box',6)]:
 page=pdf[index]
 rows=page.find_tables().tables[0].rows
 scale=3
 pix=page.get_pixmap(matrix=fitz.Matrix(scale,scale),colorspace=fitz.csGRAY)
 fields={}
 def clear(rect):
  pix.set_rect(fitz.IRect(*(round(x*scale) for x in rect)),[255])
 def cells(row,keys,offset=0):
  for i,key in enumerate(keys,offset):
   if not key:continue
   l,t,r,b=rows[row].cells[i] if len(rows[row].cells)==len(keys) else [c for c in rows[row].cells if c][i]
   clear((l+.46,t+.46,r-.46,b-.46))
   fields[key]=[round(x,2) for x in (l,t,r,b)]
 if index!=1:
  lines=[s['rect'] for s in page.get_drawings()[:6]]
  for key,(l,t,r,b) in zip(['unit','nature','maker','location','std','climate'],lines):
   clear((l-.2,t-12,r+1,t-.45))
   if key=='maker' and r-l<10:
    r=l+146
    pix.set_rect(fitz.IRect(round(l*scale),round(t*scale),round(r*scale),round(t*scale)+1),[15])
   fields[key]=[round(x,2) for x in (l,t-13,r,t)]
 def alternating(row,a,b): cells(row,[None,a,None,b])
 def insulation(row,k):
  cells(row,[None,k+'u',k+'f',k+'t']+[k+c+s for c in abc for s in '01'])
 if index in (0,14):
  alternating(1,'model','heat' if index==0 else 'kv')
  alternating(2,'dynamic' if index==0 else 'maker2','level' if index==0 else 'hz')
  if index==0:
   for n,key in enumerate(['class','va','ratio']):cells(4+n,[None]+[key+str(i) for i in range(1,6)])
   alternating(9,'maker2','made')
  else:
   for i in range(1,4):cells(3+i,[None,'ratio'+str(i),'class'+str(i),'va'+str(i)])
   cells(9,[None,'madeA','madeB','madeC'])
  cells(8,[None,'noA','noB','noC'])
  for i in range(4): insulation(15+i,'w'+str(i))
 if index==1:
  for i in range(1,3):insulation(i,'w'+str(i+3))
 if index==17:insulation(5,'w0')
 if index==15:
  alternating(1,'model','capacity')
  alternating(2,'amps','serial')
  cells(3,[None,'made'])
  cells(6,[None,'isoA','isoB','isoC'])
  cells(7,[None,'secR'])
  for i in range(5):alternating(i+10,'check'+str(i*2),'check'+str(i*2+1))
 if index==16:
  alternating(1,'model','capacity')
  cells(4,[None,'fuseA','fuseB','fuseC'])
 if footer:
  cells(footer,[None,'note'])
  alternating(footer+1,'tester','date')
 if index!=0:
  if index==15:alternating(15,'tester','date')
  cells(len(rows)-4,['tool','spec','number','due'])
  cells(len(rows)-2,[None,'verdict'])
  alternating(len(rows)-1,'review','reviewDate')
 pix.save('../scratch/blank%d.png'%index)
 forms.setdefault(kind,[]).append([fields,base64.b64encode(pix.tobytes()).decode()])
Path('forms.js').write_text('const forms='+json.dumps(forms,separators=(',',':'))+';\n')
