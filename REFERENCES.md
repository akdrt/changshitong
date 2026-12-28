# 2.1 版扩展模板参考资料

以下 34 个公开文件来自 17 个 GitHub 项目。总表与分表、示例与生成模板有重合。部分资料是境外维护、投运、例行试验或模拟记录。各表仅参考字段与结构，试验条件和判据需按适用的标准、设备资料和现场方案复核。国内文库等来源受访问限制。其他新增项目为扩展设计。

|编号|公开资料|类型|参考内容|对应分项举例|
|---|---|---|---|---|
|R01|[变电站成套记录](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/9372%20FB%2C%20BLK%20%E2%80%93%20228%2C%20RD%20-2849.docx)|Word 成套资料|核对环网柜、变压器、电缆及开关分节。下列单表与本文件存在重合。|环网柜操作与联锁、框架断路器机械检查、相对地及相间绝缘、绝缘油击穿电压|
|R02|[低压框架断路器](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/ACB.docx)|Word 分项表|摇入摇出、主触头、分合状态及中性极绝缘|框架断路器机械检查、主触头接触电阻、断口与合闸绝缘|
|R03|[高压电缆](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/HV_CABLE.docx)|Word 分项表|相间与相地六个组合、耐压前后、分时泄漏。源表 mA，录入时请按应用所示 μA 换算。|相对地及相间绝缘、分时泄漏电流|
|R04|[低压电缆](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/LV_CABLE.docx)|Word 分项表|含 N、PE 的十组测点|低压回路绝缘电阻|
|R05|[环网柜](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/RMU.docx)|Word 分项表|机械与电气闭锁、绝缘、跳闸联动|环网柜操作与联锁、间隔绝缘及耐压、间隔保护传动|
|R06|[环网柜继保已填示例](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/RMU_RELAY.docx)|Word 分项表|动作曲线、时间倍率、注入电流及三相动作时间|相过流二次注入|
|R07|[变压器油击穿](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/TX_BDV.docx)|Word 分项表|油样、六次测量、平均值|绝缘油击穿电压|
|R08|[变压器绝缘电阻](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/TX_IR.docx)|Word 分项表|高压对地、低压对地、高低压间|绕组对地及绕组间绝缘|
|R09|[分接变比](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/TX_RATIO.docx)|Word 分项表|分接位置、两侧电压及变比|分接电压与实测线电压比|
|R10|[接线组别](https://github.com/shobinja/substation/blob/239f6e8781b2a18d2f6929e91f1ad40366f3a106/Template/TX_VECTOR.docx)|Word 分项表|高低压端子间的交叉电压|联结组别实测记录|
|R11|[全密封变压器](https://github.com/efilsude/BTS_Elektrik_TrafoReport/blob/49c330d9719db07f6b686cdd5631010baf41470d/backend/templates/HERMET%C4%B0K%20TRAFO%20BAKIM%20RAPORU%20H%C4%B0LM%C4%B0.xlsx)|Excel 维护表|绝缘、变比、高低压功率因数|绕组对地及绕组间绝缘、分接电压与实测线电压比、绕组介质损耗与电容量|
|R12|[干式变压器](https://github.com/efilsude/BTS_Elektrik_TrafoReport/blob/49c330d9719db07f6b686cdd5631010baf41470d/backend/templates/KURU%20T%C4%B0P%20H%C4%B0LM%C4%B0.xlsx)|Excel 维护表|绕组、分接与接地分类|分接电压与实测线电压比、工作与保护接地|
|R13|[带储油柜变压器](https://github.com/efilsude/BTS_Elektrik_TrafoReport/blob/49c330d9719db07f6b686cdd5631010baf41470d/backend/templates/TR%20BAKIM%20RAPORU%20GT%20H%C4%B0LM%C4%B0.xlsx)|Excel 维护表|接地、油试验与配套开关检查|工作与保护接地、绝缘油击穿电压、操作线圈与驱动回路|
|R14|[配变试验模板](https://github.com/Balaji-india/PowernextAI/blob/87c66b297cd9e75fff1de1bc8b1e52ba4cf97b26/templates/report/dtr/v1/template.docx)|Word 模板|额定参数、空载及负载分节|空载损耗与电流、负载损耗与短路阻抗|
|R15|[配变试验输出样本](https://github.com/Balaji-india/PowernextAI/blob/87c66b297cd9e75fff1de1bc8b1e52ba4cf97b26/docs/output_report.pdf)|PDF 样本|对照同项目报告结构，部分内容为扫描页|空载损耗与电流、负载损耗与短路阻抗|
|R16|[变压器投运前示例](https://github.com/anyabhatia5/PDFReader/blob/5cfd4cf1ca526c6e016ade17a9a1e8976d08331d/samples/10-transformer-test-report.pdf)|PDF 模拟|对地绝缘、极化指数和变比项目排列|绕组对地及绕组间绝缘、分接电压与实测线电压比|
|R17|[交流发电机例试 · 通过](https://github.com/chad416/alternator-routine-test-station/blob/5e687c3005832ddbac9a0c4b7946d5213f172b79/docs/examples/EX-0001-PASS.pdf)|PDF 示例|绕组、励磁电流与调压记录。两份使用同一格式。|励磁机绕组电阻、励磁及调压系统|
|R18|[交流发电机例试 · 未通过](https://github.com/chad416/alternator-routine-test-station/blob/5e687c3005832ddbac9a0c4b7946d5213f172b79/docs/examples/EX-0002-FAIL.pdf)|PDF 示例|绕组、励磁电流与调压记录。两份使用同一格式。|励磁机绕组电阻、励磁及调压系统|
|R19|[现场验收输入记录](https://github.com/SelimHalabi/commissioning-report-automator/blob/a062b724a692037fe073eab819bb836c9c08e8cf/sample_sat_log.xlsx)|Excel 模拟|UPS 负载切换、剩余电流保护器动作时间|供电切换与恢复、剩余电流动作特性|
|R20|[现场验收输出](https://github.com/SelimHalabi/commissioning-report-automator/blob/a062b724a692037fe073eab819bb836c9c08e8cf/sample_commissioning_report.pdf)|PDF 模拟|对应上条，核对动作时间、告警与结论排列|供电切换与恢复、剩余电流动作特性|
|R21|[设备试验字段定义](https://github.com/Parakh20/optimus-testing/blob/16a117256cd2c03ae1a9837541e5c1ebfea3c8a7/frontend/src/lib/templateFallbacks.ts)|软件字段|含别名、设备铭牌和子项目，详见字段索引|互感器分析仪报告索引、铁心保护参数、电容分压器介损与电容、避雷器介损及电容、双分闸线圈动作时间|
|R22|[CT 与变压器](https://github.com/Parakh20/optimus-testing/blob/16a117256cd2c03ae1a9837541e5c1ebfea3c8a7/supabase/migrations/20260411000001_comprehensive_oct_ptr_templates.sql)|软件字段|铁芯参数、拐点、励磁、磁平衡与短路|铁心保护参数、保护绕组拐点及励磁、分相励磁测量、分接磁平衡试验、短路试验电流记录|
|R23|[CVT、隔离开关、避雷器与 SF₆ 开关](https://github.com/Parakh20/optimus-testing/blob/16a117256cd2c03ae1a9837541e5c1ebfea3c8a7/supabase/migrations/20260411000003_cvt_isolator_la_sf6_templates.sql)|软件字段|分压电容、接地刀、谐波、双跳闸、多断口及动态电阻|电容分压器介损与电容、主刀与接地刀闸回路、带电检测与谐波分量、避雷器介损及电容、双分闸线圈动作时间、分断口绝缘电阻、动态接触电阻记录|
|R24|[电压互感器](https://github.com/Parakh20/optimus-testing/blob/16a117256cd2c03ae1a9837541e5c1ebfea3c8a7/supabase/migrations/20260414000001_fix_vt_templates_to_match_excel.sql)|软件字段|二次绕组电压及电阻对比|二次绕组直阻对比、二次绕组导通与极性|
|R25|[变压器试验报告页](https://github.com/SWARNAJIT-SAHOO/Transformer-Test-Project/blob/6d63b08d47dd460bf43d8ca9acefc129e4cd7404/Transformer%20Test%20Project/code.html)|网页表单|空载、耐压和变比栏目|空载损耗与电流、分接电压与实测线电压比|
|R26|[变压器报告生成页](https://github.com/deborahafiakurue-dev/transformer-test-report/blob/0317b7aaa35a951c74731d9c997ba530a8ecdcc0/index.html)|网页表单|励磁电流、变比和绝缘项目|分相励磁测量、分接电压与实测线电压比|
|R27|[变压器现场试验项目说明](https://github.com/quantrong77/SiteTest/blob/1040a0516e9ca820057d5f2bbc9a4a72008ef8b2/README.md)|项目说明|分相比较、项目分组|分接电压与实测线电压比|
|R28|[扫频响应报告逻辑](https://github.com/KavyaNagariya/FRA-analysis/blob/4d4aa83d1d9366a57ae7286d3c8b854d541e5453/src/report.py)|软件字段|频段划分与参照对比|绕组频率响应对比|
|R29|[红外巡检记录](https://github.com/anubhavjindal/thermal-scanning/blob/88ece26405e8d80bcec7cb15d23bf076ea5e0d6d/app/src/main/java/com/tpddl/thermalscanning/ThermalScanning.java)|软件字段|馈线、相别与温度测点|红外热像与同类测点对比|
|R30|[真空断路器电气试验](https://github.com/PAMARCHANA88/VCB-MCP-server/blob/70a3f8f398eb19d61954c1bf7987c7df2a22af5b/GHA_FRONTEND/src/pages/ElectricalTest.jsx)|软件字段|合闸线圈、分闸线圈及附加分闸线圈|操作线圈与驱动回路|
|R31|[低压电气试验单生成逻辑](https://github.com/Nick891770/electrical-test-sheet/blob/7f497f4550e70dc2ebbd911ae76b6bd6a39d5fd0/generate.js)|软件字段|连续性、保护导体与剩余电流动作时间|导体连续性与相序、剩余电流动作特性|
|R32|[变电站维护清单](https://github.com/sumant-kumar-eee/substation-maintenance-checklist/blob/8cd32d297935baad54c8f710c0efbeaf6d8bf400/README.md)|维护清单|油箱、蓄电池、互感器拐点、接地和气体露点|油箱、冷却及保护附件、单体浮充及维护、保护绕组拐点及励磁、工作与保护接地、气体质量与微水|
|R33|[光伏运维手册](https://github.com/joshuahamsa/Photovoltaic-Operations-and-Maintenance/blob/702ccd077ab3fa31899e27f2c8b8d3883532288b/README.md)|运维资料|组串绝缘、I-V 曲线、辐照度及温度|组串巡检与绝缘、组串 I–V 特性、汇流及直流保护|
|R34|[数据中心调试场景](https://github.com/hardybahroz9-png/datacenter-commissioning-templates/blob/157d08f49c0301140a0a2f069b881c2c8c5e954a/README.md)|场景说明|电源失电时 UPS 切换|供电切换与恢复|

## 2.4 数据导入参考

下列链接固定到查看过的代码版本。仅参照公开记录程序的文件结构和边界情况，用自编数据测试。不同固件、厂商配套软件或其他语言版本可能使用不同格式。未连接实物仪器，未采用这些程序中的判断阈值。

|来源|核对内容|场试通处理|
|---|---|---|
|[Open289 日志](https://github.com/FrostFlops/open289/blob/f2b6b8a164aba0e592ad5cbc44b2e83321f72f27/open289/logger.py) 和 [说明](https://github.com/FrostFlops/open289/blob/f2b6b8a164aba0e592ad5cbc44b2e83321f72f27/README.md)|十一列含主副读数和显示字符串|保留当地时间、功能、主读数、单位、显示值、状态。OL 保持空读数并提示核查。不导入副读数、PC 时间戳和属性。|
|[XDM0310 导出](https://github.com/kbzero888/XDM0310-BLE-Meter/blob/9421ebbb8c46112e1190128e0b216935e2443d98/app/src/main/java/com/xdm0310/meter/MainViewModel.kt#L382-L398) 和 [单位处理](https://github.com/kbzero888/XDM0310-BLE-Meter/blob/9421ebbb8c46112e1190128e0b216935e2443d98/app/src/main/java/com/xdm0310/meter/BleProtocol.kt)|测量时间、模块地址、电压、内阻、备注|按行保留，换算至 V、mΩ。测试带 BOM、引号和逗号的记录。|
|[BT4560 数据适配器](https://github.com/shiyunliu-battery/Battery-Data-Steward/blob/5bc3a91f7f0125c368c8ded7c740c274d55a49e0/src/battery_data_steward/adapters/hioki.py)|外部记录软件导出的频率、R、X、V、温度、量程六列|各频率独立一行，可留空温度，保留电抗正负号和 Ω 单位。|
|[RC3563 采集脚本](https://github.com/CalSol/cell-characterization-dashboard/blob/a9ac7d4e5640e3605aa783aca86e495cac6b8249/rc3563reader.py#L121-L140)|无表头，内阻 mΩ 在前、电压 V 在后|需人工指定格式，无法自动确认列顺序和电池编号。|
|[Papa Parse 测试案例](https://github.com/mholt/PapaParse/blob/c2a4dc1d00b894c362dc4687db11f28a6253df93/tests/test-cases.js)|转义双引号、字段内换行和多种分隔符|用于设计解析测试，应用使用自有解析代码。|

## 2.5 版拍照识别

[MNIST 数据镜像](https://github.com/fgnt/mnist) 用于独立手写数字分类训练和模拟单行拼接测试。训练与测试分区分开使用。测试脚本、模型来源、样例限制和各类型结果见 [拍照及报告回归测试](tests/PHOTO.md)。

## 2.6 仪器读数与手抄记录复测

公开原始素材、固定版本、标注方式和局限见[扩大测试](tests/expanded/README.md)。这些样本只用于评估数字识别和防止错填，没有用于设定试验限值。仓库不附公开数据集、视频和现场原件。
