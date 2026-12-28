"""Generate new samples, separated from the earlier benchmark. No training."""
from pathlib import Path
import sys,io,gzip,hashlib,random,os
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from prepare import src,dest,add,save
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['SUFFIX']='stress'
from photo_bench import write_samples,out
def make():
 samples=[];seen=set()
 for file,kind,text in write_samples(100,700):
  if kind=='negative':continue
  b=(out/file).read_bytes()
  if b in seen:continue
  seen.add(b);add(samples,kind,file[:-4],text,'local-render',b,'jpg')
 save('generated',samples)
 # Independent UCI 8x8 digits remixed into sample logbook lines.
 b=(src/'optdigits.gz').read_bytes()
 assert hashlib.sha256(b).hexdigest()=='09f66e6debdee2cd2b5ae59e0d6abbb73fc2b0e0185d2e1957e9ebb51e23aa22'
 a=np.loadtxt(io.BytesIO(gzip.decompress(b)),delimiter=',').astype('uint8')
 by={d:np.flatnonzero(a[:,64]==d).tolist() for d in range(10)}
 sheets=[]
 for i in range(400):
  rnd=random.Random(112384+i)
  kind=['one','three','blank','six'][i//100]
  cols=[1,3,3,6][i//100]
  im=Image.new('L',(132*cols+12,62),250); d=ImageDraw.Draw(im)
  values=[];idx=[]
  for j in range(cols):
   if cols>1:d.rectangle((6+j*132,5,6+(j+1)*132,56),outline=105,width=1)
   if kind=='blank' and j==1:values.append('/');continue
   num=str(rnd.randint(310,598) if cols==6 else rnd.randint(110,899))
   text=num[:2]+'.'+num[2:] if i%3 else num[0]+'.'+num[1:]
   values.append(text);x=20+132*j
   for c in text:
    if c=='.':d.ellipse((x,41,x+4,45),20);x+=9;continue
    n=rnd.choice(by[int(c)]);idx.append(n)
    patch=Image.fromarray(250-14*a[n,:64].reshape(8,8)).resize((29,34),Image.Resampling.BICUBIC)
    im.paste(patch,(x,rnd.randint(12,15)));x+=31
  if i%2:im=im.rotate(rnd.uniform(-3,3),Image.Resampling.BICUBIC,expand=True,fillcolor=250)
  buf=io.BytesIO();im.save(buf,format='JPEG',quality=rnd.randint(70,96))
  add(sheets,'sheet_'+kind,'S%03d'%i,' '.join(values),'UCI '+' '.join(map(str,idx)),buf.getvalue(),'jpg')
 save('sheets',sheets)
if __name__=='__main__':make()
