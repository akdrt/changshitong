"""Re-create offline payload and vendor assets from a previously exported HTML."""
from pathlib import Path
import sys,re,json,base64,hashlib
doc=Path(sys.argv[1]).read_text()
parts=re.findall(r'<script>\n(.*?)\n</script>',doc,re.S)
if len(parts) not in (9,10,11,12,14,15,16) or not parts[2].startswith('const assets='):
 raise ValueError('Expected a FieldTest standalone HTML file')
assets=json.loads(parts[2].split('=',1)[1][:-1])
for key in ('dl','gb'):
 raw=base64.b64decode(assets[key],validate=True)
 assert raw.startswith(b'%PDF')
 print(key,hashlib.sha256(raw).hexdigest())
Path('vendor').mkdir(exist_ok=True)
for n,file in enumerate(['vendor/pdf.js','vendor/tess.js','assets.js']):
 p=Path(file)
 if not p.exists():p.write_text(parts[n])
