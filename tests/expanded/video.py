"""Manual transcriptions from fixed sequential frames, with D015 / D016 corrected on magnified review (see README).
? excludes unstable LCD transitions. OL and blank are negative controls.
"""
import subprocess,io
from PIL import Image
from prepare import src,add,save
labels={
'A':'''_ _ _ _ -1.000 0.192 0.041 0.064
0.056 0.062 0.062 ? 0.137 0.002 0.000 1.658
OL 0.162 0.157 0.006 0.001 0.005 0.038 0.005
0.007 0.016 0.594 0.089 -0.003 0.053 0.005 0.007
0.002 -0.000 -0.001 -0.000 -0.000 -0.000 -0.000 1.113
0.407 1.451 1.982 1.469 1.503 0.038 0.000 1.324
1.060 0.086 -0.000 0.001 -0.799 -0.539 -0.092 -0.002
-0.000 -0.000 -1.436 -1.446 -0.048 -0.008 -0.000 0.000''',
'B':'''OL OL OL 7.02 2.41 OL OL OL
OL OL OL OL OL -0.22 OL OL
OL OL 0.00 0.00 OL 0.00 0.51 ?
OL OL 0.10 OL OL 0.00 OL OL
0.00 OL -0.00 0.00 OL 0.11 OL OL
OL 6.54 OL''',
'C':'''0.047 -0.007 -0.003 1.294 1.299 ? -0.001 -0.000
-0.002 -0.013 -1.507 -0.001 ? ? 0.083 0.000
-0.005 -0.000 0.000 0.000 ? 1.310 0.009 0.002
1.065 0.003 -0.001''',
'D':'''75 75 75 75 75 75 75 75
75 75 67 73 75 74 71 71
73 73 72 74 73 74 74 73
74 74 73 73 74 73 73 74
74 74 74 74 73 72 73 72
73 73 73 73 73 73 73 72
72 73 68 73 73 72 73 56
60 57 59 61 58 30 41 47
48 48 51 53 52 54 53 55
51 51 51 54 55 42 35 37
35 31 32 34 35 34 34 35
33 33 34 34'''}
filters={'A':'crop=236:380:658:40,transpose=cclock','B':'crop=90:166:450:151,transpose=cclock',
 'C':'crop=178:314:690:56,transpose=cclock','D':'crop=101:57:89:98'}
def frames():
 rows=[]
 (src/'crops').mkdir(exist_ok=True)
 for k,answers in labels.items():
  video=src/('meter.mp4' if k=='D' else k+'.avi')
  files=sorted((src/'crops').glob(k+'???.png'))
  if not files:
   rate='1/5' if k=='D' else '1'
   subprocess.run(['ffmpeg','-loglevel','error','-threads','1','-i',str(video),'-vf','fps='+rate+','+filters[k],'-threads','1',str(src/'crops'/(k+'%03d.png'))],check=True)
   files=sorted((src/'crops').glob(k+'???.png'))
  assert len(files)==len(answers.split()),(k,len(files),len(answers.split()))
  for i,(p,text) in enumerate(zip(files,answers.split()),1):
   if text=='?':continue
   if k=='D':text='2.'+text
   image=Image.open(p)
   box={'A':(67,38,345,159) if i>=21 else (42,26,301,165) if i<12 else (42,15,362,224),
        'B':(13,15,151,79),'C':(24,20,280,137),'D':(0,0,image.width,image.height)}[k]
   s=io.BytesIO()
   image.crop(box).save(s,format='PNG')
   add(rows,'controls' if text in ('OL','_') else 'video'+k,p.stem,'' if text in ('OL','_') else text,video.name+' #'+str(i)+' '+str(box),s.getvalue())
 save('frames',rows)
if __name__=='__main__':frames()
