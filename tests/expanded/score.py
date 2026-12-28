"""Compare matched images. Regenerate scores from immutable predictions and reviewed labels."""
import hashlib,json,zipfile
from collections import defaultdict
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter
from prepare import dest
from fetch import urls
names=dict(videoA='万用表 A',videoB='万用表 B',videoC='万用表 C',videoD='万用表 D · 调整用',
 controls='空屏或 OL',meter='低清七段屏裁图',hand='票据手写数字串',sheet_one='手抄单格',sheet_three='手抄三格',
 sheet_blank='三格中间缺测',sheet_six='手抄六格',print='印刷',dim='暗光',tilt='倾斜',row='印刷三格',
 sign='带符号',lcd='液晶',led='发光屏',digits='手写单值',glare='反光',tiny='低分辨率',paper='纸上手写单值')
groups=defaultdict(list)
book=Workbook()
summary=book.active
summary.title='分场景统计'
detail=book.create_sheet('逐图结果')
note=book.create_sheet('方法及来源')
def start(ws,title,headers,widths):
 ws.sheet_view.showGridLines=False
 for i,w in enumerate(widths,1):ws.column_dimensions[get_column_letter(i)].width=w
 ws.append([title])
 ws.merge_cells(start_row=1,end_row=1,start_column=1,end_column=len(headers))
 ws.row_dimensions[1].height=34
 ws.append(headers)
 ws.row_dimensions[2].height=27
 ws.freeze_panes='C3'
def finish(ws):
 ws.auto_filter.ref='A2:'+get_column_letter(ws.max_column)+str(ws.max_row)
 for i,row in enumerate(ws.rows,1):
  for c in row:
   clr='143658' if i==1 else '17685F' if i==2 else 'EFF6FA' if i%2 else 'FFFFFF'
   if i>2 and c.value in ('误读','误报','错误候选'):clr='FFD9D4'
   c.fill=PatternFill('solid',fgColor=clr)
   c.font=Font(name='Microsoft YaHei',size=13 if i==1 else 10,bold=i<3,color='FFFFFF' if i<3 else '18364A')
   c.alignment=Alignment(vertical='center',wrap_text=ws==note)
   if c.data_type=='f':c.data_type='s'
start(summary,'场试通 2.6   /   拍照录入复测     ·     公开图片与合成样本分列，空屏与缺测只统计误报',
 ['来源','场景','样本','2.4 正确','2.5 正确','2.5 错误','2.6 正确','2.6 错误','2.6 无值','整串正确率','核对区正确','核对区错误','核对区无值'],[16,24,10,13,13,13,13,13,13,15,15,15,15])
start(detail,'逐图复查   /   所有值按文本保留原始精度。空白表示未读出或未进入核对区。2.4 仅测公开样本。',
 ['样本','场景','标注','2.4 候选','2.5 候选','2.6 候选','识别结果','2.6 核对区','核对结果','差异提示','文件或抽帧序号','图片 SHA-256','2.6 原始返回'],[16,22,36,24,36,36,14,36,16,24,54,70,36])
start(note,'测试说明   /   公开来源仅列索引。手机实拍表现须另测。',
 ['项目','适用范围','说明或数据链接'],[22,28,105])
guards=json.loads((dest/'guard.json').read_text())
seen=set()
def outcome(value):
 if negative:return '误报' if value else '无候选'
 return '正确' if value==want else '误读' if value else '无候选'
with zipfile.ZipFile(dest/'FieldTest-2.6-Cases.zip','w',zipfile.ZIP_DEFLATED) as z:
 key=['文件\t场景\t预期读数']
 for f in ('frames','meter','hand','sheets','generated'):
  public=f in ('frames','meter','hand')
  rows=json.loads((dest/(f+'.json')).read_text())
  logs={}
  for v in (['2.4'] if public else [])+['2.5','2.6']:
   data=(dest/v/(f+'.jsonl')).read_text().splitlines()
   logs[v]={r['id']:r for r in map(json.loads,data)}
   assert len(rows)==len(logs[v])==len(data)
  for r in rows:
   group='digits' if f=='generated' and r['group']=='hand' else r['group']
   negative=group in ('controls','sheet_blank')
   idx,want=r['id'],r['want']
   file=dest/r['file']
   assert r['sha256'] not in seen and hashlib.sha256(file.read_bytes()).hexdigest()==r['sha256']
   seen.add(r['sha256'])
   assert all(s[idx]['sha256']==r['sha256'] for s in logs.values())
   old,base,got=[logs[v][idx]['got'] if v in logs else '未测' for v in ('2.4','2.5','2.6')]
   check=guards[idx]
   groups[group].append([outcome(x) for x in [old,base,got,check]])
   issue=''
   if got and got!=want:
    issue='缺测未定位' if negative else '数量不同' if len(got.split())!=len(want.split()) else '小数点数量不同' if got.count('.')!=want.count('.') else '符号不同' if got[:1] in '-+<>' or want[:1] in '-+<>' else '数字或顺序不同'
   detail.append([idx,names[group],want or '空屏或 OL',old,base,got,outcome(got),check,outcome(check),issue,r['source'],r['sha256'],logs['2.6'][idx]['raw']])
   if not public:
    z.write(file,r['file'])
    key.append('\t'.join([r['file'],names[group],want]))
 z.writestr('答案.tsv',('\n'.join(key)+'\n').encode('utf-8-sig'))
 z.writestr('使用说明.txt','1500 张模拟图，仅用于练习。答案.tsv 请按文本打开，保留符号和末尾零。\n单个读数使用仪器单值。多格请选手抄记录，设为 3 格或 6 格。sheet_blank 中第二格缺测，建议对照原图逐格填，跳过中间格。\n字形来源为 UCI Optical Recognition of Handwritten Digits 和 MNIST。图片为重组模拟图。请勿用于正式报告。')
assert len(seen)==len(guards)==2167
for i,g in enumerate(names):
 a=groups[g]
 negative=g in ('controls','sheet_blank')
 total=len(a)
 line=['公开视频' if i<4 else '对照' if negative else '公开图片' if i<7 else '合成',names[g],total]
 for j,col in enumerate(zip(*a)):
  n=col.count('正确')
  line.append('—' if negative or j==0 and i>=7 else n)
  if j:line.append(col.count('误报' if negative else '误读'))
  if j>=2:line.append(col.count('无候选'))
  if j==2:line.append(None if negative else n/total)
 summary.append(line)
 summary.cell(i+3,10).number_format='0.0%'
 print(*line)
for row in [
 ['评分','离线 Chromium','按顺序解析整串，包含正负号、小数点、前导零和末尾零。未读出计入分母。未使用人工修正值。2.4 仅测 667 个公开样本。'],
 ['分配','按照片实际格数回放','在界面回放 2.6 识别原文，单值只允许一个数。手抄记录由人指定格数。核对区仅供复核，全部 2167 次均未点击确认，原记录不变。'],
 ['独立性','视频 A、B、C、D','每路固定画面连续取帧。A/B/C 每秒一帧，D 每五秒一帧，跳过 6 帧切换画面。D 用于调整小数点检测，不能推算其他仪器效果。'],
 ['标注修正','D015、D016','人工复看放大图，末位上横段未亮，初标 2.77 修订为 2.71。沿用原候选，D 组 2.5 由 5 到 6，2.6 由 86 到 88。未独立双人标注。'],
 ['公开图','R、W','R 为 gt.txt 的七段显示裁图。W 是 ORAND-CAR-A 验证集票据数字，按标注框中心横坐标排序。无现场电气手抄原表。'],
 ['对照','空屏或 OL、三格中间缺测','空屏和 OL 不应给数字。中间一格缺测应拒绝直接分配。错误列统计非空候选，核对区错误列统计实际进入核对区的误报。'],
 ['合成','S、其他场景','S 为 UCI 手写字形合成的模拟行，其余为程序渲染，含 MNIST 手写字形。无手机相机、压缩传输或电气仪表现场验证。']
]:note.append(row)
for name,url in urls.items():
 note.append(['原始来源',name,url])
 note.cell(note.max_row,3).hyperlink=url
for i in range(3,note.max_row+1):note.row_dimensions[i].height=44
for ws in book:finish(ws)
book.save(dest/'FieldTest-2.6-Scores.xlsx')
