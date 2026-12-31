from pathlib import Path
import base64,json,re,os,hashlib,sys
root=Path(__file__).resolve().parents[1]
os.chdir(root)
dep=Path('node_modules')
std=Path(os.environ.get('STANDARDS','../scratch/standards'))
dst=Path('dist')
dst.mkdir(exist_ok=True)
v=Path('vendor')
v.mkdir(exist_ok=True)
def b64(path):return base64.b64encode(path.read_bytes()).decode()
if '--reuse' not in sys.argv and os.environ.get('REUSE_ASSETS')!='1':
 for lib,path in [('tess','tesseract.js/dist/tesseract.min.js'),('pdf','pdf-lib/dist/pdf-lib.min.js')]:
  (v/(lib+'.js')).write_bytes((dep/path).read_bytes())
 assets={k:b64(dep/f'@tesseract.js-data/{n}/4.0.0_best_int/{n}.traineddata.gz') for k,n in [('chi','chi_sim'),('eng','eng')]}
 assets.update(worker=b64(dep/'tesseract.js/dist/worker.min.js'),core=b64(dep/'tesseract.js-core/tesseract-core-lstm.wasm.js'))
 for name,checksum in [('dl','022dcec1c31dfa5c121b15b411570df301ea41e3a77bbc07ac682bed99d3fc08'),('gb','0484f556ed14e202c8e1c46d1cd2701afa3f0c1b5acbbaba32692bac13040b75')]:
  path=std/(name+'.pdf')
  assert hashlib.sha256(path.read_bytes()).hexdigest()==checksum
  assets[name]=b64(path)
 Path('assets.js').write_text('const assets='+json.dumps(assets)+';')
html=Path('index.html').read_text().replace('href="icon.svg"','href="data:image/svg+xml;base64,'+b64(Path('icon.svg'))+'"')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+Path('style.css').read_text()+'</style>')
for name,mime in [('institute.jpeg','image/jpeg'),('cgn.png','image/png')]:
 path=Path('report-assets')/name
 html=html.replace('src="'+path.as_posix()+'"','src="data:'+mime+';base64,'+b64(path)+'"')
def inline(m):
 s=Path(m[1]).read_text().replace('</script','<\\/script')
 return '<script>\n'+s+'\n</script>'
html=re.sub(r'<script src="(.*?)"></script>',inline,html)
notes=Path('NOTICE.txt').read_text().replace('--','—')
html=html.replace('</body>','<!--'+notes+'--></body>')
(dst/'FieldTest-3.0.html').write_text(html)
