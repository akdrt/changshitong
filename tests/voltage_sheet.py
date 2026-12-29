"""Export the actual results of node tests/voltage.js for manual review (openpyxl)."""
import json
import subprocess
from pathlib import Path
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

rows = json.loads(subprocess.check_output(['node', 'tests/voltage.js', '--json']))
labels = {
    'absTemp': '油温 ℃', 'absorb0_0': 'R15 MΩ', 'absorb0_1': 'R60 MΩ', 'absorb0_2': 'R600 MΩ',
    'amps': '额定电流 A', 'bodyA': 'A 相本体 MΩ', 'bounceA': 'A 相弹跳 ms', 'connection': '接线',
    'cooltype': '类型', 'freqA': '频率 Hz', 'insType': '绝缘', 'kva': '容量 kVA', 'lossTemp': '温度 ℃',
    'lossVoltage': '介损试验电压 kV', 'medium': '介质', 'oilElectrode': '电极', 'oilStage': '油样',
    'preA': 'A 相试前 MΩ', 'ptMedium': '类型', 'rating': 'U₀/U kV', 'rodB': 'B 相传动杆 MΩ',
    'tanA': 'A 相介损 %', 'tanB': 'B 相介损 %', 'timeA': '时间 min', 'voltA': '试验电压 kV',
    'x_oilGas_0_4': '乙炔 μL/L', 'x_oilLab_1_0': '水分 mg/L'
}
status = {'ok': '符合本项', 'warn': '告警', 'review': '待复核'}
colors = {'符合本项': ('D9F1E6','0B6847'), '告警': ('FFE1DB','AD311D'), '待复核': ('FFF0CD','835300')}

def inputs(data):
    values = json.loads(data)
    lines = []
    if 'x_oilBreak_0_0' in values:
        lines.append('击穿电压 kV  ' + ' / '.join(values.pop('x_oilBreak_0_'+str(i)) for i in range(6)))
    pairs = [labels[k]+'  '+(v or '未填') for k, v in values.items()]
    return '\n'.join(lines + ['   '.join(pairs[i:i+2]) for i in range(0,len(pairs),2)]) or '—'

book = Workbook()
sheet = book.active
sheet.title = '分档核查'
sheet.sheet_view.showGridLines = False
sheet.sheet_view.zoomScale = 85
sheet.freeze_panes = 'C5'
sheet.auto_filter.ref = f'A4:J{4+len(rows)}'
for i, width in enumerate([9,19,24,15,15,15,59,15,15,68], 1):
    sheet.column_dimensions[get_column_letter(i)].width = width

def write(r, c, value, bg, fg, size=11, bold=False, left=False):
    cell = sheet.cell(r,c,value)
    cell.fill = PatternFill('solid',fgColor=bg)
    cell.font = Font(name='微软雅黑',size=size,color=fg,bold=bold)
    cell.alignment = Alignment(horizontal='left' if left else 'center', vertical='center',wrap_text=True,indent=int(left))

for r, title in enumerate([
    f'场试通 2.9   /   电压分档核查   ·   {len(rows)} 组模拟输入，软件输出均与测试预期相符',
    'DL/T 596—2021 预防性试验   ·   GB 50150—2016 交接试验   |   筛选设备和项目可对比不同等级的边界。空白电压表示该例未提供该字段。',
    '每行只核对一个测点或条件。告警和待复核均可能是预期结果。模拟值仅用于软件测试，现场须核对标准原文、设备资料及试验条件。'
],1):
    sheet.merge_cells(start_row=r,end_row=r,start_column=1,end_column=10)
    sheet.row_dimensions[r].height = 38 if r==1 else 25
    write(r,1,title,'14365B' if r==1 else 'E4EFFB','FFFFFF' if r==1 else '1B406B',15 if r==1 else 11,r==1,True)
sheet.row_dimensions[4].height=38
for c, label in enumerate(['序号','设备','核查项目','试验性质','系统电压\n(kV)','额定电压\n(kV)','模拟输入及条件','预期','实际','软件核查说明'],1):
    write(4,c,label,'215792','FFFFFF',bold=True)
for r,(device,project,nature,system,rating,data,expected,actual,note) in enumerate(rows,5):
    params = inputs(data)
    sheet.row_dimensions[r].height=max(57,24*(1+params.count('\n')))
    for c,value in enumerate([r-4,device,project,nature,float(system) if system else None,
                              float(rating) if rating else None,params,status[expected],status[actual],note],1):
        bg,fg = colors.get(value,('F0F5FA' if r%2==0 else 'FFFFFF','1D3248'))
        write(r,c,value,bg,fg,bold=c==9,left=c in (7,10))
sheet.print_title_rows='1:4'
sheet.page_setup.orientation='landscape'
sheet.sheet_properties.pageSetUpPr.fitToPage=True
sheet.page_setup.fitToWidth=1
sheet.page_setup.fitToHeight=0
path = Path('dist/Voltage.xlsx')
path.parent.mkdir(exist_ok=True)
book.save(path)
verify = list(load_workbook(path,read_only=True).active.values)[4:]
assert len(verify)==len(rows) and all(t[7]==t[8] and t[9] for t in verify)
print(path, len(verify))
