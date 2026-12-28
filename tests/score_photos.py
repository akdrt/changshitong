"""Create a Chinese workbook with all predictions, including errors and rejections."""
import json,zipfile,xlsxwriter
from pathlib import Path
from PIL import Image
out=Path('dist'); src=out/'photos'
labels=dict(print='清晰印刷',dim='暗光渐变',tilt='倾斜印刷',row='三栏带表格线',sign='带符号印刷',lcd='七段液晶模拟',led='红色数码管模拟',hand='手写数字拼接',glare='液晶强反光模拟',tiny='低分辨率印刷',paper='模糊手写带边框',negative='非纯读数组')
def load(v):return json.loads((src/(v+'-100.json')).read_text())
old,new=load('2.4'),load('2.5')
assert len(old)==len(new)==360
book=xlsxwriter.Workbook(str(out/'Photo-Scores.xlsx'),{'strings_to_formulas':False,'strings_to_urls':False})
def fmt(**kw):
 return book.add_format(dict({'font_name':'Microsoft YaHei','font_size':10,'font_color':'#223247','valign':'vcenter','align':'center'},**kw))
heading=fmt(bg_color='#183C65',font_color='white',bold=True)
title=fmt(bg_color='#12375D',font_color='white',align='left',font_size=15,bold=True,indent=1)
note=fmt(bg_color='#EEF5FE',align='left',indent=1,text_wrap=True)
stat=fmt(bg_color='#DAEAFD',bold=True)
styles=[fmt(bg_color=s,text_wrap=True) for s in ['#FFFFFF','#F2F6FB']]
pct=fmt(num_format='0.0%',bg_color='#E5F1FF',bold=True)
flag={k:fmt(bg_color=s,bold=True) for k,s in [('wrong','#FFDAD6'),('empty','#FFF1CE'),('exact','#DBF3E6')]}
a=book.add_worksheet('整行结果'); d=book.add_worksheet('逐张核对')
for sh in (a,d):
 sh.hide_gridlines(2);sh.set_landscape();sh.fit_to_pages(1,0);sh.set_paper(9)
a.set_column(0,0,23);a.set_column(1,9,13)
a.merge_range('A1:J1','场试通    /    离线拍照读数测试     2.4 与 2.5',title);a.set_row(0,40)
a.merge_range('A2:J2','330 张有读数的测试图，另有 30 张非纯数字对照图。测试对象为已框选的单行图片，不代表实拍、整页手写表或铭牌识别准确率。',note);a.set_row(1,36)
a.write_row(3,0,['图片类型','样本数','旧版正确','旧版误读','旧版未分配','旧版正确率','新版正确','新版误读','新版未分配','新版正确率'],heading);a.set_row(3,28)
def count(rows,key):
 sample=[r for r in rows if r['kind']==key or key=='all' and r['kind']!='negative']
 return [sum(r['status']==status for r in sample) for status in ['exact','wrong','empty']]
for i,k in enumerate([*list(labels)[:-1],'all'],4):
 o,n=count(old,k),count(new,k);total=sum(o)
 style=stat if k=='all' else styles[i%2]
 a.write_row(i,0,[labels.get(k,'读数合计'),total,*o],style);a.write(i,5,o[0]/total,pct)
 a.write_row(i,6,n,style);a.write(i,9,n[0]/total,pct);a.set_row(i,25)
notes=[
 '判分方式    每张图的所有数字、符号、小数点、末尾零、个数及顺序均一致才算正确。错一位即整张误读。未分配包括空结果和无法解析的识别文字。',
 '对照组    空白、OL、0L、横线、ERROR、带 V 单位的样例各 5 张。旧版有 %d 张产生数字候选，新版有 %d 张。对照组不计入读数合计。'%(count(old,'negative')[1],count(new,'negative')[1]),
 '测试方法    在断网 Chromium 中运行两个版本的离线识别代码。图片由字体渲染、七段图形和 MNIST 测试集独立数字拼接生成。模型训练使用另一批数字，测试图的部分字体和字形风格与训练相同。',
 '现场建议    手写、反光和小图优先对照原图快填，关键数据可开启复输核对。模型只给候选值，请另行检查相别、测点、单位以及计算所需的基准值。',
 '查看明细    在“逐张核对”筛选“新版判定”为“误读”，可定位两条错误样本。测试图片不含现场数据，读数不作为设备限值或合格依据。']
for i,t in enumerate(notes,17):a.merge_range(i,0,i,9,t,note);a.set_row(i,37)
a.freeze_panes(4,1)
d.write_row(0,0,['文件名','图片类型','测试原图','预期读数','旧版数字候选','旧版判定','新版数字候选','新版判定','旧版原文','新版原文'],heading)
d.set_row(0,30);d.freeze_panes(1,2);d.autofilter('A1:J361')
for i,w in enumerate([22,21,39,25,25,14,25,14,31,26]):d.set_column(i,i,w)
def label(r):
 if r['kind']=='negative':return '拒绝' if not r['got'] else '误识'
 return {'wrong':'误读','empty':'未分配','exact':'正确'}[r['status']]
with zipfile.ZipFile(out/'Photo-Cases.zip','w',zipfile.ZIP_DEFLATED) as z:
 for i,(o,n) in enumerate(zip(old,new),1):
  assert o['name']==n['name'] and o['want']==n['want']
  f=src/n['name']; z.write(f,n['name'])
  d.set_row(i,60)
  d.write_row(i,0,[n['name'],labels[n['kind']],'',n['want'] or '应拒绝',o['got'],label(o),n['got'],label(n),o['raw'],n['raw']],styles[i%2])
  for col,r in [(5,o),(7,n)]:d.write(i,col,label(r),flag[r['status']])
  with Image.open(f) as img:
   scale=min(238/img.width,68/img.height)
   d.insert_image(i,2,str(f),dict(x_scale=scale,y_scale=scale,x_offset=5,y_offset=5,object_position=1))
 book.close()
 z.write(out/'Photo-Scores.xlsx','逐张识别结果.xlsx')
