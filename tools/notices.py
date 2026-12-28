from pathlib import Path
out=['本地离线组件许可声明','Tesseract.js, Tesseract.js-core, tessdata (Simplified Chinese and English), PDF-lib.']
for file in ['tesseract.js/LICENSE.md','tesseract.js/dist/tesseract.min.js.LICENSE.txt','tesseract.js/dist/worker.min.js.LICENSE.txt','tesseract.js-core/LICENSE','pdf-lib/LICENSE.md']:
 out.extend([file,(Path('node_modules')/file).read_text()])
Path('NOTICE.txt').write_text('\n\n'.join(out))
