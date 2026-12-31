"""Extract checklist text from the supplied reports."""
from pathlib import Path
import json,docx
src=Path('../attachments')
cx=docx.Document(next(src.glob('*/*长兴*.docx')))
jh=docx.Document(next(src.glob('*/*金华*.docx')))
assert (len(cx.tables),len(jh.tables))==(15,81)
checks={}
for k,t,a,b in [('look',69,11,23),('supply',69,31,34),('setting',69,36,39),('fiber',69,41,45),('relay',69,62,69),('care',80,3,10),('secondary',8,10,15)]:
 table=(cx if k=='secondary' else jh).tables[t]
 checks[k]=[c.text.strip() for row in table.rows[a:b] for c in ([row.cells[0],row.cells[4]] if k=='secondary' else [row.cells[1]]) if c.text.strip() not in ('/','')]
Path('checks.js').write_text('const checks='+json.dumps(checks,ensure_ascii=False)+';\n')
