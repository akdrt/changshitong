"""Create synthetic files with realistic column layouts. No readings come from a site."""
from pathlib import Path
import csv, io, zipfile, openpyxl, xlsxwriter
from openpyxl.styles import Alignment, Font, PatternFill

cases=Path('dist/import-cases')
cases.mkdir(parents=True,exist_ok=True)
def csv_data(name,data,encoding='utf-8-sig',sep=','):
    with (cases/name).open('w',encoding=encoding,newline='') as f:
        csv.writer(f,delimiter=sep).writerows(data)
def workbook(name,sections):
    book=openpyxl.Workbook()
    book.remove(book.active)
    for title,rows in sections:
        sheet=book.create_sheet(title)
        sheet.freeze_panes='B2'
        for i,line in enumerate(rows,1):
            sheet.append(line)
            for c in sheet[i]:
                sheet.column_dimensions[c.column_letter].width=26
                c.alignment=Alignment(vertical='center',horizontal='center')
                c.font=Font(name='Microsoft YaHei',size=11,color='FFFFFF' if i==1 else '183C61',bold=i==1)
                c.fill=PatternFill('solid',fgColor='165B91' if i==1 else 'F0F6FD' if i%2==0 else 'FFFFFF')
            sheet.row_dimensions[i].height=28
    book.save(cases/name)
def generate():
    csv_data('01-Open289.csv',[
        'pc_time,local_time,value,unit,display,state,function,attribute,secondary_value,secondary_unit,secondary_display'.split(','),
        ['1776701065.921','2026-04-21 00:04:25.921','2.104','V DC','2.1040 V DC','NORMAL','VDC','','','',''],
        ['1776701066.921','2026-04-21 00:04:26.921','','V DC','OL','OL','VDC','','','',''],
        ['1776701067.921','2026-04-21 00:04:27.921','0','V DC','0.0000 V DC','NORMAL','VDC','','','','']])
    csv_data('02-XDM0310.csv',[
        ['测量时间','模块地址','电压','内阻','备注'],
        ['2026-04-21 11:15','0x01','2.124V','1.25mΩ','模拟电池 A,1'],
        ['2026-04-21 11:16','0x02','2.135V','0.00128Ω','模拟电池 "B"'],
        ['2026-04-21 11:17','0x03','2.141V','1.32mΩ','模拟电池 C']])
    x=xlsxwriter.Workbook(cases/'03-BT4560.xlsx')
    sh=x.add_worksheet('扫频模拟数据')
    sh.set_column('A:F',20)
    sh.write_row(0,0,['Frequency (Hz)','R (Ohm)','X (Ohm)','V (V)','T (degC)','Range (Ohm)'],x.add_format({'bg_color':'#165B91','font_color':'#FFFFFF','bold':True}))
    sh.write_row(1,0,[10,0.0123,-0.0006,2.12,23,0.1])
    sh.write_row(2,0,[100,0.0116,-0.0004,2.14,None,0.1])
    x.close()
    csv_data('04-RC3563.csv',[[1.25,2.1],[1.45,2.14],[1.62,2.12]])
    oils=[['油样']+['第%d次 (kV)'%n for n in [3,1,2,6,5,4]],['油样 2',49,47,48,52,51,50],['油样 1',43,41,42,46,45,44]]
    cb=[['极别','厂家上限 (μΩ)','实测 (Ω)','电流 (A)'],['C',50,0.000048,100],['B',50,0.000055,100],['A',50,0.00005,100]]
    tr=[['绕组 / 分接 / 相别','实测 (mΩ)'],['低压侧Ⅰ — a-o',2.51],['低压侧Ⅱ — a-o',2.61],['高压侧 Ⅰ A-B',12.35],['高压侧 Ⅰ B-C',12.36],['高压侧 Ⅰ C-A',12.34]]
    workbook('05-Projects.xlsx',[('绝缘油击穿',oils),('框架断路器',cb),('变压器直阻',tr)])
    csv_data('06-CT-GB18030.csv',[['测试绕组','C相前 (MΩ)','A相前 (MΩ)','B相前 (MΩ)'],['一次绕组对二次及地','>10000','1000','999']],encoding='gb18030')
    csv_data('07-Oil.tsv',oils,sep='\t')
    csv_data('08-Arrester.csv',[['测量项目','C相','A相','B相'],['U₁ₘₐ (kV)','25.3','25.4','25.5'],['0.75 U₁ₘₐ 泄漏 (μA)','46','49','51']])
    workbook('09-Rejections.xlsx',[
        ('测点重复',[*cb,cb[1]]),
        ('单位错误',[['极别','实测 (kV)'],['A',10]]),
        ('禁止公式',[cb[0],['A',50,'=50/1000000',100]]),
        ('未知测点',[cb[0],['D',50,0.00005,100]]),
        ('重复列',[['极别','实测 (μΩ)','实测 (Ω)'],['A',50,0.00005]]),
        ('列数超限',[cb[0],cb[1]+[9]]),
        ('无法解析',[cb[0],['A',50,'1.2.3',100]])])
    csv_data('10-Empty.csv',[['极别','实测 (μΩ)','厂家上限 (μΩ)'],['B','',60],['A',45,'']])
    (cases/'使用说明.txt').write_text('''场试通 2.5 测试包 ｜ 全部为模拟值，仅供软件验证，不能指导现场试验。
建议单独建演示记录，切勿在正式报告中试填。导入前先备份 JSON。

首页 → 导入仪器日志
01  Open289 主读数中第 2 条超量程，第 3 条为真实零值，核查应有 1 项异常。
02  XDM0310 电池日志，第二条 0.00128 Ω 换算为 1.28 mΩ，含逗号与引号的备注应完整。
03  BT4560 扫频，两行是同一被测对象的不同频率。第二行温度空白，量程不得错位。
04  手选 RC3563 无表头模式，先内阻再电压。自动识别时应拒绝。

对应设备 → 试验项目 → 展开分项 → 导入数据
05  三张独立工作表，分别进入对应项再选工作表。
    绝缘油 → 绝缘油击穿电压。行列已打乱，油样 1 均值 43.5，油样 2 均值 49.5。
    低压框架断路器 → 主触头接触电阻。A、B、C 应为 50、55、48 μΩ，只有 B 超出本例录入的 50 μΩ 上限。
    电力变压器 → 先选 Dyn11n11 和默认分接位置 → 绕组直流电阻测量。低压侧Ⅰ和Ⅱ的 a-o 分别为 2.51 和 2.61 mΩ。
06  电流互感器 → 铭牌选浇注式、2500 V 兆欧表 → 绕组的绝缘电阻及交流耐压试验。B 相试前 999 MΩ 会提示异常。
07  绝缘油 → 绝缘油击穿电压。与 05 第一张表相同，另建记录试填。
08  氧化锌避雷器 → 直流高压发生器试验。A 相 25.4 kV，0.75 倍计算值为 19.05 kV。未提供完整比较判据。
09  低压框架断路器 → 主触头接触电阻。逐个切换七张异常工作表，均应无法确认，原记录保持不变。
10  在 05 框架断路器的结果上导入。取消覆盖应保持不变，确认后 A 相改为 45，B 相原读数 55 不变，上限改为 60。
''',encoding='utf-8-sig')
    with zipfile.ZipFile('dist/Import-Cases.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
        for f in sorted(cases.iterdir()):z.write(f,f.name)
if __name__=='__main__':generate()
