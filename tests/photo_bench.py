"""Generate reproducible reading crops and score the built app offline, no correction."""
from pathlib import Path
import hashlib, gzip, os, random, sys, json, collections
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
from playwright.sync_api import sync_playwright
out=Path('dist/photos'+os.getenv('SUFFIX',''))
out.mkdir(exist_ok=True,parents=True)
def mnist(file,checksum):
 b=(Path(os.environ.get('MNIST','../scratch/mnist'))/('t10k-'+file+'.gz')).read_bytes()
 assert hashlib.sha256(b).hexdigest()==checksum
 return gzip.decompress(b)
def write_samples(n,start):
 images=np.frombuffer(mnist('images-idx3-ubyte','8d422c7b0a1c1c79245a5bcf07fe86e33eeafee792b84584aec276f5a2dbc4e6'),dtype=np.uint8,offset=16).reshape(-1,28,28)
 labels=mnist('labels-idx1-ubyte','f7ae60f92e00ec6debd23a6088c31dbd2371eca3ffa0defaefb259924204aec6')[8:]
 fonts=list(Path('/usr/share/fonts/truetype').glob('liberation/Liberation*-Regular.ttf'))+list(Path('/usr/share/fonts/truetype').glob('dejavu/DejaVu*.ttf'))
 fonts=sorted(f for f in fonts if f.stem in ('LiberationMono-Regular','LiberationSans-Regular','LiberationSerif-Regular','DejaVuSans','DejaVuSansMono','DejaVuSerif'))
 assert len(fonts)==6
 for k,kind in enumerate(('print','dim','tilt','row','sign','lcd','led','hand','glare','tiny','paper','negative')):
  for i in range(start,start+n):
   seed=k*10000+i+586
   rng=random.Random(seed)
   digits=lambda: str(rng.randint(10,999))+'.'+str(rng.randint(0,99)).zfill(2)
   s=[digits(),str(rng.randint(1,9999)),f'{rng.random():.3f}',str(rng.randint(12,46))+'.0'][i%4]
   if kind=='sign':s=['-','>','<','+'][i%4]+digits()
   if kind=='row':s='   '.join(digits() for j in range(3))
   if kind in ('lcd','led','glare'):
    bg,fg=((179,195,158),(25,35,32)) if kind!='led' else ((28,20,26),(245,46,35))
    w=rng.randint(32,48); h=rng.randint(66,85); t=rng.randint(5,9)
    im=Image.new('RGB',(len(s)*(w+10)+14-(w-4)*s.count('.'),h+34),bg)
    d=ImageDraw.Draw(im)
    x=12
    for a in s:
     if a=='.':
      d.ellipse((x,16+h-t,x+t,16+h),fg);x+=14;continue
     for j,(xa,ya,xb,yb) in enumerate([(3,0,w-3,t),(w-t,4,w,h//2-1),(w-t,h//2+1,w,h-4),(3,h-t,w-3,h),(0,h//2+1,t,h-4),(0,4,t,h//2-1),(3,(h-t)//2,w-3,(h+t)//2)]):
      if 'abcdefg'[j] in ('abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg')[int(a)]:
       d.rounded_rectangle((x+xa,16+ya,x+xb,16+yb),radius=t//2,fill=fg)
     x+=w+10
    im=im.rotate(rng.uniform(-2,2),Image.Resampling.BICUBIC,expand=True,fillcolor=bg).filter(ImageFilter.GaussianBlur(rng.uniform(.4,1.4)))
    if kind=='glare':
     x=np.linspace(0,1,im.width)
     glow=np.exp(-((x-rng.uniform(.2,.8))/.15)**2)*rng.uniform(.45,.95)
     im=Image.fromarray((np.asarray(im)*(1-glow[None,:,None])+255*glow[None,:,None]).astype(np.uint8))
   elif kind in ('hand','paper'):
    if kind=='paper':i+=400
    s=''.join(str(v) for v in labels[i*5:i*5+5]);s=s[:2]+'.'+s[2:]
    im=Image.new('L',(160,52),255);x=10
    for j,char in enumerate(s):
     if char=='.':
      ImageDraw.Draw(im).ellipse((x,36,x+3,39),0);x+=7
     else:
      idx=i*5+j-int(j>2)
      im.paste(Image.fromarray(255-images[idx]),(x,12+rng.randrange(-2,3)));x+=26
    if kind=='paper':
     d=ImageDraw.Draw(im)
     d.rectangle((2,3,157,48),outline=85)
     im=im.rotate(rng.uniform(-6,6),Image.Resampling.BICUBIC,expand=True,fillcolor=255).filter(ImageFilter.GaussianBlur(.85))
     i-=400
    im=im.resize((480,156)).convert('RGB')
   else:
    if kind=='negative':s=['OL','---','ERROR','12.3V','', '0L'][i%6]
    font=ImageFont.truetype(str(fonts[i%len(fonts)]),rng.randint(30,52))
    box=font.getbbox(s); width=box[2]+48
    im=Image.new('L',(width,90),245)
    d=ImageDraw.Draw(im)
    d.text((22,44),s,fill=20,anchor='lm',font=font)
    if kind=='row':
     d.rectangle((3,6,width-4,82),outline=80,width=2)
     for x in range(1,3): d.line((width*x/3,6,width*x/3,82),fill=80,width=2)
    if kind=='tilt': im=im.rotate(rng.choice([-1,1])*rng.uniform(3,10),Image.Resampling.BICUBIC,expand=True,fillcolor=245)
    if kind=='dim':
     light=np.linspace(0,65,width)
     a=45+np.asarray(im.filter(ImageFilter.GaussianBlur(rng.uniform(.7,1.6))))*.36+light+np.random.default_rng(seed).normal(0,4,(90,width))
     im=Image.fromarray(a.clip(0,255).astype(np.uint8))
    im=im.convert('RGB')
   if kind=='tiny': im=im.resize((im.width//3,30)).filter(ImageFilter.GaussianBlur(.8))
   if kind=='negative':s=''
   name=f'{kind}-{i:03}.jpg'
   im.save(out/name,quality=rng.randint(66,94))
   yield name,kind,' '.join(s.split())
def run(version,start,n):
 cases=list(write_samples(n,start))
 results=[]
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  page=b.new_page()
  page.goto(os.getenv('APP_URL','http://127.0.0.1:8295/FieldTest-'+version+'.html'))
  page.context.set_offline(True)
  page.evaluate("document.body.appendChild(Object.assign(document.createElement('input'),{type:'file',multiple:true,id:'bench'}));0")
  page.locator('#bench').set_input_files([str(out/a) for a,_,_ in cases])
  for idx,(name,kind,want) in enumerate(cases):
   result=page.evaluate("""async i=>{
    const f=$('#bench').files[i], t=performance.now();
    const raw=await recognize(f,()=>{},true);
    return [raw.trim(),readingTokens(raw).join(' '),Math.round(performance.now()-t)]
   }""",idx)
   raw,got,ms=result
   status='exact' if got==want else 'wrong' if got else 'empty'
   results.append(dict(name=name,kind=kind,want=want,raw=raw,got=got,status=status,ms=ms))
   if (idx+1)%n==0:
    print(version,kind,dict(collections.Counter(r['status'] for r in results[-n:])),flush=True)
    (out/f'{version}-{start}{os.getenv("SUFFIX","")}.json').write_text(json.dumps(results,ensure_ascii=False,indent=1))
  b.close()
if __name__=='__main__':run(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))
