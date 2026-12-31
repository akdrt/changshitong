'use strict';
// Field layouts contain only labels and units. No site readings or acceptance limits are imported.
const families = {
  primary: '一次设备',
  distribution: '配电与电缆',
  protection: '保护与直流',
  generation: '新能源与旋转电机',
  diagnostic: '专项检测',
};
const familyOf = {
  primary: 'tr ct pt cvt moa vcb sf gis iso load bush ins bus cap react arc neutral oltc',
  distribution: 'cable lvCable rmu acb lvBoard rcd fuse box care ground',
  protection: 'relay feeder differential battery charger ups',
  generation: 'pv combiner inv storage wind motor gen svg',
  diagnostic: 'oilTest sfTest thermal pdSurvey earthSoil instrument other',
};
const specialist = {
  instrument: ['仪器原始数据', 'host sourceFile sourceSheet model maker serial', 'meterLog'],
  rcd: [
    '剩余电流保护器',
    'model maker serial made voltsLV amps poles tripType residual',
    'rcdTrip rcdButton',
  ],
  rmu: [
    '环网柜',
    'model maker serial made kv amps short level gas mechanism feederCount ctRatio',
    'ringCheck ringIR ringTrip',
  ],
  acb: ['低压框架断路器', 'model maker serial made voltsLV amps poles ka release supply', 'rack acbIR acbR'],
  lvCable: ['低压电缆', 'model maker made serial rating size len ends parallel', 'lowIR continuity'],
  lvBoard: [
    '低压配电柜',
    'model maker serial made voltsLV amps short busType poles',
    'boardCheck lowIR bondPanel',
  ],
  oilTest: ['绝缘油', 'host sampleNo oilType sampling sampleTime oilTemp gap', 'oilBreak oilLab'],
  sfTest: ['SF₆ 气体及密度继电器', 'host model maker serial made chamber gas gasTemp', 'gasQuality density'],
  oltc: [
    '有载分接开关',
    'host model maker serial made kv amps taps transition ops',
    'tapRun tapWave transitionR',
  ],
  cvt: [
    '电容式电压互感器',
    'model maker serial made kv hz ptRatio c1 c2 ratedVA accuracy damping',
    'cvtIR divider cvtRatio',
  ],
  arc: ['消弧线圈', 'model maker serial made kv amps capacity hz taps control', 'arcR arcL arcAuto'],
  neutral: [
    '中性点接地电阻柜',
    'model maker serial made kv amps ohms duration ctRatio',
    'neutralR neutralIR neutralTrip',
  ],
  feeder: [
    '线路保护装置',
    'model maker serial made version sum ctRatio ptRatio amps supply curve',
    'ocInject earthInject tripChain',
  ],
  differential: [
    '差动保护装置',
    'model maker serial made version sum ctRatio host supply',
    'diffPickup diffSlope diffTrip',
  ],
  charger: [
    '直流充电装置',
    'model maker serial made supply dcVolt amps modules capacity',
    'chargerReg chargerRipple chargerAlarm',
  ],
  ups: [
    '不间断电源',
    'model maker serial made capacity supply voltsLV hz dcVolt',
    'upsLoad upsSwitch upsReserve',
  ],
  combiner: [
    '光伏汇流箱',
    'model maker serial made dcVolt amps branches fuseSpec',
    'stringTest combineCheck',
  ],
  wind: ['风力发电机组', 'model maker serial made power kv rpm hub lightning', 'bladeBond towerBond pitch'],
  svg: ['静止无功发生器', 'model maker serial made kv capacity amps hz modules cool', 'svgIR svgUnit svgRun'],
  thermal: ['红外测温', 'host weather windSpeed emissivity distance loadRate', 'infrared'],
  pdSurvey: ['开关柜局部放电检测', 'host model maker serial kv sensor loadRate', 'pdBackground pdPoints'],
  earthSoil: ['土壤电阻率及接地极', 'host soil weather testMethod', 'soilRun rodRun'],
};
const templateAliases = {
  box: '10kV 35kV 开关 触头盒',
  tr: '主变 箱变 干式 油浸式 站用变 变比 直阻',
  ct: 'TA 电流互感器',
  pt: 'TV VT 电压互感器',
  cvt: 'CVT 电容分压器',
  oilTest: '油样 击穿 BDV 色谱 DGA',
  moa: '避雷器 直高发 MOA 直流高压发生器',
  acb: '万能式 低压空气开关 抽屉式',
  rmu: 'RMU 环网箱',
  feeder: '继电保护 过流 零序 二次注入',
  relay: '继保 综保',
  differential: '主变保护 差动',
  thermal: '热成像 红外诊断',
  pdSurvey: '局放 TEV 超声波',
  earthSoil: '接地网 地阻',
  oltc: '有载调压',
  svg: '无功补偿 SVG',
  ups: 'UPS',
  charger: '高频开关电源 充电模块',
  lvBoard: '低压开关柜',
  lvCable: '0.4kV',
  sfTest: '六氟化硫 微水 SF6',
  sf: '六氟化硫 SF6',
  combiner: '光伏直流汇流箱',
};
Object.assign(labels, {
  unitNo: '设备位号',
  residual: '额定剩余动作电流 (mA)',
  tripType: '动作型式',
  poleCount: '串联断口数',
  host: '所属设备 / 区域',
  feederCount: '间隔配置',
  voltsLV: '额定电压 (V)',
  poles: '极数',
  release: '脱扣器型号',
  supply: '辅助 / 输入电源',
  busType: '母排规格',
  parallel: '并联回路标识',
  sourceFile: '来源文件',
  sourceSheet: '工作表',
  sampleNo: '油样编号',
  sampling: '取样部位',
  sampleTime: '取样时间',
  oilType: '绝缘油牌号',
  oilTemp: '油温 (℃)',
  gap: '油杯电极间距 (mm)',
  chamber: '气室编号',
  gasTemp: '气体温度 (℃)',
  transition: '过渡电阻标称值 (Ω)',
  ops: '累计操作次数',
  c1: 'C₁ 额定电容 (pF)',
  c2: 'C₂ 额定电容 (pF)',
  ratedVA: '额定负荷 (VA)',
  accuracy: '准确级',
  damping: '阻尼器型式',
  control: '控制器及调节方式',
  ohms: '额定电阻 (Ω)',
  duration: '允许通流时间 (s)',
  curve: '保护曲线类型',
  dcVolt: '直流额定电压 (V)',
  modules: '模块配置',
  branches: '组串路数',
  fuseSpec: '熔芯规格',
  hub: '轮毂高度 (m)',
  lightning: '防雷系统型式',
  windSpeed: '风速 (m/s)',
  emissivity: '发射率',
  distance: '测距 (m)',
  loadRate: '负载率 (%)',
  sensor: '传感器及频段',
  soil: '土壤状况',
  testMethod: '测量方法',
  tapModel: '分接开关型号',
  oilMass: '油重 (kg)',
  um: '设备最高电压 (kV)',
  relayModel: '保护装置型号',
  motorV: '储能电机电压 (V)',
  batteryType: '电池类型',
  cellModel: '单体型号',
  modulesPV: '组件型号',
});
for (const [k, [name, keys, ids]] of Object.entries(specialist)) {
  kinds[k] = name;
  commonPlate[k] = keys;
  defaultGroups[k] = ids;
}
for (const [k, keys] of Object.entries({
  tr: 'tapModel oilType oilMass um',
  vcb: 'motorV relayModel',
  sf: 'motorV relayModel poleCount',
  gis: 'chamber',
  battery: 'batteryType dcVolt cellModel',
  storage: 'batteryType dcVolt cellModel',
  cable: 'parallel',
  pv: 'modulesPV branches',
}))
  commonPlate[k] += ' ' + keys;
instruments.push(
  '绝缘油介电强度测试仪',
  '变压器绕组变形测试仪',
  '介质损耗测试仪',
  '互感器综合测试仪',
  '有载分接开关测试仪',
  'SF₆ 微水测试仪',
  'SF₆ 密度继电器校验仪',
  '电池内阻测试仪',
  '红外热像仪',
  '局部放电检测仪',
  '直流系统综合测试仪',
  '光伏组串测试仪',
);
const templateSets = {
  box: [['整机时间与回路电阻','wholeTime loop'],['分相时间与回路电阻','timing loop']],
  tr: [
    ['分接变比与联结组别', 'tapVolt vector'],
    ['磁平衡与短路测量', 'balance shortTest'],
    ['油浸变压器及油样', 'dc withstand core oilBreak oilLab oilGas tank'],
    ['干式变压器', 'dc withstand core aux tempControl'],
    ['绕组绝缘与介损', 'pairIR absorb windingPF'],
    ['空载与短路参数', 'excitation emptyLoss loadLoss'],
    ['绕组变形分析', 'fra z'],
  ],
  ct: [
    ['二次绕组特性', 'ratio pol excite knee burden'],
    ['绝缘与末屏', 'w end ctStep'],
    ['保护铁心及分析仪', 'coreData analyzer secondaryCompare'],
  ],
  pt: [
    ['电压比与二次负荷', 'ratio pol burden'],
    ['绝缘与直流电阻', 'w res'],
  ],
  vcb: [
    ['机械特性与线圈', 'timing contactTravel driveCoil coil'],
    ['主回路与传动', 'break loop secondary'],
  ],
  sf: [
    ['多断口与双分闸线圈', 'multiBreak fastTrip dcrm'],
    ['气室与密度继电器', 'gasQuality density gasLeak'],
    ['动作特性与回路', 'timing contactTravel driveCoil loop'],
  ],
  gis: [
    ['气室专项', 'gasQuality density gasLeak'],
    ['间隔试验', 'break loop gisBay'],
  ],
  cable: [
    ['主绝缘与护层', 'main phase ac sheath'],
    ['相间及对地绝缘', 'sixIR phase'],
    ['直流泄漏分时记录', 'sixIR fiveLeak'],
  ],
  moa: [
    ['直高发专项', 'ir hv counter'],
    ['运行中带电检测', 'live harmonic'],
  ],
  relay: [
    ['过流及零序保护', 'ocInject earthInject tripChain'],
    ['采样及动作校验', 'sample logic relay'],
    ['差动保护', 'diffPickup diffSlope diffTrip'],
  ],
  battery: [
    ['核对性放电', 'battery discharge capacityRun'],
    ['浮充与单体巡检', 'battery monitor cellDetail'],
  ],
  storage: [['电池簇温升与一致性', 'battery packState bms']],
  ground: [
    ['接地网与引下线', 'ground bond gridTest'],
    ['接地极及土壤', 'soilRun rodRun'],
  ],
  motor: [
    ['绝缘和绕组', 'basic res rotPI'],
    ['试运行与轴承', 'machineRun bearing'],
  ],
  gen: [
    ['定转子绝缘与试验', 'basic res rotPI generatorLeak'],
    ['振动及轴承', 'machineRun bearing'],
  ],
  pv: [['组串运行与比对', 'stringTest pvCurve']],
  inv: [['交流输出和保护', 'inverterAC safety']],
  cap: [['单元电容与放电', 'capacitance capBank basic']],
  bush: [['电容型套管', 'loss bushScreen']],
  bus: [['母线接头与耐压', 'joint basic loop']],
};
// Each new group owns its key namespace. The legacy record keys remain unchanged.
function extensionGroups(r, out) {
  const k = r.type,
    v = r.v;
  const add = (id, title, head, positions, hint = '', formula = null) => {
    const heads = head.split('|'),
      names = typeof positions === 'string' ? positions.split('|') : positions;
    const rows = names.map((name, i) => {
      const [label, code] = Array.isArray(name) ? name : [name, i];
      return [
        label,
        ...heads
          .slice(1)
          .map((h, j) => (h.startsWith('计算·') ? '=' : '') + 'x_' + id + '_' + code + '_' + j),
      ];
    });
    out.push({
      id,
      title,
      heads: heads.map((h) => h.replace(/^计算·/, '')),
      rows,
      hint,
      formula,
      extended: true,
    });
  };
  const many = (label, n = 6) => range(n).map((i) => label + i);
  const tri = (id, title, pos, hint) => add(id, title, '试验项目|A 相|B 相|C 相', pos, hint);
  const check = (id, title, pos) => add(id, title, '检查项目|结果|备注', pos);
  if (k === 'instrument') {
    const points = id => many('#', Math.max(1, Math.min(300, Math.floor(numeric(v['count_' + id])) || 10)));
    add('meterLog', '万用表主读数', '序号|采集时间|功能|读数|单位|显示值|状态', points('meterLog'),
        '保留主读数与单位，超量程不作零值处理。核对时间、量程及测点。');
    add('batteryLog', '电池电压与内阻', '序号|测量时间|模块地址|电压 (V)|内阻 (mΩ)|备注', points('batteryLog'),
        '按原文件顺序记录，序号不代表现场电池编号。');
    add('impedanceLog', '电池阻抗扫频', '序号|频率 (Hz)|R (Ω)|X (Ω)|电压 (V)|温度 (℃)|量程 (Ω)', points('impedanceLog'),
        '同一电池可对应多个频率，按原顺序记录。');
  }
  const phasePairs = 'A–地|B–地|C–地|A–B|B–C|C–A';
  const fourWire = 'A–PE|B–PE|C–PE|N–PE|A–N|B–N|C–N|A–B|B–C|C–A';
  const sides = () => parts(v).slice(1);
  const tapRows = () =>
    sides().flatMap((p) =>
      parts(v)[0].taps.map((t) => [p.label + ' ' + t, p.i + '_' + p.code + '_' + encodeURIComponent(t)]),
    );
  if (k === 'tr') {
    add(
      'balance',
      '分接磁平衡试验',
      '分接 / 励磁相|AB (V)|BC (V)|CA (V)|a–n (V)|b–n (V)|c–n (V)',
      tapRows().flatMap(([s, id]) => ABC.map((c) => [s + ' ' + c, id + c])),
      '只填写实际可引出的测量端子。',
    );
    add(
      'shortTest',
      '短路试验电流记录',
      '分接|一次 A (A)|一次 B (A)|一次 C (A)|二次 a (A)|二次 b (A)|二次 c (A)|中性线 (A)',
      tapRows(),
    );
  }
  if (['acb', 'lvBoard', 'rcd'].includes(k)) {
    add(
      'rcdTrip',
      '剩余电流动作特性',
      '回路|相别|测试倍率|动作电流 (mA)|动作时间 (ms)|复位状态',
      many('测次 ', 6),
    );
    check('rcdButton', '试验按钮与复位检查', '试验按钮动作|分断及位置指示|复位与恢复供电');
  }
  if (['ct', 'pt', 'cvt'].includes(k)) {
    const ids = k === 'cvt' ? ['测量', '保护', '剩余电压'] : terminals(r);
    add(
      'secondaryCompare',
      '二次绕组直阻对比',
      '绕组|出厂 A (Ω)|出厂 B (Ω)|出厂 C (Ω)|实测 A (Ω)|实测 B (Ω)|实测 C (Ω)',
      ids,
      '请注明比较温度及折算口径。',
    );
    add(
      'windingContinuity',
      '二次绕组导通与极性',
      '绕组 / 相别|实际端子|导通情况|铭牌极性|实测极性|备注',
      ids.flatMap((t) => ABC.map((c) => t + ' ' + c)),
    );
    if (k === 'ct') {
      add(
        'coreData',
        '铁心保护参数',
        '绕组|保护类型|额定二次电阻 (Ω)|额定拐点 (V)|励磁电流 (mA)|准确限值系数',
        ids,
      );
      add(
        'analyzer',
        '互感器分析仪报告索引',
        '绕组 / 相别|文件编号|测量项目|复核人员|备注',
        ids.flatMap((t) => ABC.map((c) => t + ' ' + c)),
      );
    }
  }
  if (['sf', 'gis', 'vcb'].includes(k)) {
    add('multiBreak', '分断口绝缘电阻', '相别|断口1 (MΩ)|断口2 (MΩ)|断口3 (MΩ)|断口4 (MΩ)', phases);
    add(
      'fastTrip',
      '双分闸线圈动作时间',
      '相别|合闸 (ms)|分闸Ⅰ (ms)|分闸Ⅱ (ms)|合分Ⅰ (ms)|合分Ⅱ (ms)',
      phases,
    );
    add('dcrm', '动态接触电阻记录', '相别|曲线编号|试验电流 (A)|结果描述|见证人', phases);
  }
  if (k === 'iso') tri('earthBlade', '主刀与接地刀闸回路', '主刀 (μΩ)|接地刀闸 (μΩ)|试验电流 (A)');
  if (k === 'moa')
    add('arresterTD', '避雷器介损及电容', '相别|测量模式|试验电压 (kV)|电容 (pF)|tanδ (%)', phases);
  if (k === 'tr') {
    add(
      'tapVolt',
      '分接电压与实测线电压比',
      '绕组 / 分接|一次线电压 (V)|二次线电压 (V)|铭牌比|计算·实测比|计算·偏差 (%)',
      tapRows().flatMap(([name, key]) =>
        ['AB/ab', 'BC/bc', 'CA/ca'].map((s, i) => [name + ' ' + s, key + '_' + i]),
      ),
      '按对应线电压计算。铭牌比填同一分接、同一电压口径的数值。',
      'ratio',
    );
    add(
      'vector',
      '联结组别实测记录',
      '对应端子|U 端 (V)|V 端 (V)|W 端 (V)|实测组别|备注',
      sides().flatMap((p) =>
        ['u', 'v', 'w', ...(p.neutral ? ['n'] : [])].map((z) => [
          p.label + ' ' + z,
          p.i + '_' + p.code + '_' + z,
        ]),
      ),
      '以实际端子接线及厂家图纸为准。',
    );
    add(
      'pairIR',
      '绕组对地及绕组间绝缘',
      '测量部位|兆欧表 (V)|30 s (MΩ)|60 s (MΩ)|600 s (MΩ)|计算·极化指数',
      parts(v).flatMap((p, i) => [
        [p.label + '对地', i + 'g'],
        ...parts(v)
          .slice(i + 1)
          .map((q) => [p.label + '对' + q.label, i + 's' + q.i]),
      ]),
      '按 600 s 与 60 s 电阻之比计算。',
      'pi',
    );
    add(
      'windingPF',
      '绕组介质损耗与电容量',
      '部位|接线方式|电压 (kV)|频率 (Hz)|电容 (pF)|tanδ (%)|损耗 (W)',
      parts(v).flatMap((p, i) => [
        [p.label + '对地', i + 'g'],
        ...parts(v)
          .slice(i + 1)
          .map((q) => [p.label + '对' + q.label, i + 's' + q.i]),
      ]),
    );
    add(
      'excitation',
      '分相励磁测量',
      '分接 / 相别|施加电压 (V)|励磁电流 (mA)|历史值 (mA)|备注',
      tapRows().flatMap(([s, id]) => ABC.map((c) => [s + ' ' + c, id + c])),
    );
    add(
      'emptyLoss',
      '空载损耗与电流',
      '工况|分接位置|电压 (V)|频率 (Hz)|空载电流 (A)|损耗 (W)',
      '本次|上次|出厂',
    );
    add(
      'loadLoss',
      '负载损耗与短路阻抗',
      '测量组合|绕组温度 (℃)|试验电流 (A)|电压 (V)|负载损耗 (W)|阻抗 (%)',
      tapRows(),
    );
    add(
      'fra',
      '绕组频率响应对比',
      '侧别 / 相别|基准曲线编号|低频相关系数|中频相关系数|高频相关系数|复核意见',
      parts(v).flatMap((p) => ABC.map((c) => [p.label + ' ' + c, p.i + c])),
      '记录仪器分析结果，频段和判据在备注中注明。',
    );
    check(
      'tank',
      '油箱、冷却及保护附件',
      '本体及密封件渗漏|储油柜、油位指示|呼吸器及吸湿剂|风机、油泵与散热器|气体继电器|压力释放装置|铁心引出及接地',
    );
    add(
      'tempControl',
      '温控及风机联动',
      '项目|整定值 (℃)|动作值 (℃)|返回值 (℃)|联动结果',
      '启动风机|停止风机|超温告警|超温跳闸|传感器故障',
    );
  }
  if (['tr', 'oilTest'].includes(k)) {
    add(
      'oilBreak',
      '绝缘油击穿电压',
      '油样|第1次 (kV)|第2次 (kV)|第3次 (kV)|第4次 (kV)|第5次 (kV)|第6次 (kV)|计算·均值 (kV)|样品编号',
      many('油样 ', 5),
      '多份油样请逐行填样品编号。同一行记录同一样品，六次均有正数读数时计算算术平均值。请核对取样位置和电极间距。',
      'oilMean',
    );
    add(
      'oilLab',
      '绝缘油理化性能',
      '指标|本次|上次|检测方法 / 温度|结论',
      '外观及颜色|水分 (mg/L)|酸值 (mg KOH/g)|闭口闪点 (℃)|界面张力 (mN/m)|介质损耗因数 (%)|体积电阻率 (Ω·m)|含气量 (%)|糠醛 (mg/L)',
    );
    add(
      'oilGas',
      '油中溶解气体色谱',
      '样品|H₂|CH₄|C₂H₆|C₂H₄|C₂H₂|计算·总烃',
      '本体本次|本体上次|分接开关本次|分接开关上次',
      '单位 μL/L。总烃按甲烷、乙烷、乙烯、乙炔四项相加，未检出项不自动视为零。',
      'hydro',
    );
    add(
      'gasOther',
      '其他气体及产气速率',
      '样品|CO (μL/L)|CO₂ (μL/L)|相隔天数|总烃产气速率 (mL/d)|说明',
      '本体|分接开关',
    );
  }
  if (k === 'oltc' || k === 'tr') {
    check(
      'tapRun',
      '分接机构与位置核对',
      '就地升降与位置指示|远方升降与位置反馈|机械限位及电气闭锁|手动与电动联锁|驱动机构与计数器|油位与密封',
    );
    add(
      'tapWave',
      '分接切换波形',
      '相别 / 方向|起止档位|切换时间 (ms)|过渡时间 (ms)|波形编号|异常描述',
      ABC.flatMap((c) => [c + '相升档', c + '相降档']),
    );
    add('transitionR', '过渡电阻实测', '相别|标称 (Ω)|过渡电阻1 (Ω)|过渡电阻2 (Ω)|厂家要求|结论', phases);
  }
  if (['rmu', 'cable', 'bus', 'box'].includes(k)) {
    add(
      'sixIR',
      '相对地及相间绝缘',
      '测量回路|测试电压 (V)|时长 (s)|耐压前 (MΩ)|耐压后 (MΩ)|结果',
      phasePairs,
    );
    add(
      'fiveLeak',
      '分时泄漏电流',
      '测量回路|电压 (kV)|1 min|2 min|3 min|4 min|5 min',
      'A 对 BC 及地|B 对 CA 及地|C 对 AB 及地',
      '电流单位 μA。只记录经批准试验方案规定的时间点，表格不指定耐压方式及持续时间。',
    );
  }
  if (k === 'rmu') {
    check(
      'ringCheck',
      '环网柜操作与联锁',
      '负荷开关操作|断路器分合|接地开关与闭锁|就地及远方控制|气压指示|带电显示|故障指示器与复归|电缆室门联锁',
    );
    add(
      'ringIR',
      '间隔绝缘及耐压',
      '间隔|回路名称|试前 (MΩ)|试后 (MΩ)|试验电压 (kV)|时间 (s)|结果',
      many('间隔 ', 6),
    );
    add(
      'ringTrip',
      '间隔保护传动',
      '间隔|保护功能|注入电流 (A)|动作时间 (ms)|断路器位置|信号',
      many('间隔 ', 6),
    );
  }
  if (k === 'acb') {
    check(
      'rack',
      '框架断路器机械检查',
      '手动分合|储能及指示|抽屉摇进摇出|工作、试验及隔离位置|防误闭锁|辅助触点',
    );
    add(
      'acbIR',
      '断口与合闸绝缘',
      '极别|试验电压 (V)|时间 (s)|断口 (MΩ)|合闸对余极及地 (MΩ)',
      'A|B|C|N',
      '无中性极时留空 N 行。',
    );
    add(
      'acbR',
      '主触头接触电阻',
      '极别|电流 (A)|出厂 (μΩ)|实测 (μΩ)|厂家上限 (μΩ)',
      'A|B|C|N',
      '限值按本台设备的产品文件录入。',
      'ceiling',
    );
    add(
      'releaseTest',
      '电子脱扣器校验',
      '功能|整定值 (A)|延时 (s)|注入电流 (A)|实测时间 (s)|动作结果',
      '长延时 L|短延时 S|瞬时 I|接地 G',
    );
  }
  if (k === 'lvCable' || k === 'lvBoard') {
    add(
      'lowIR',
      '低压回路绝缘电阻',
      '测量回路|测试电压 (V)|时间 (s)|回路一 (MΩ)|回路二 (MΩ)|备注',
      fourWire,
      '请在铭牌中填写两回路对应编号。没有 N 线或第二回路时请留空。',
    );
    add('continuity', '导体连续性与相序', '导体|始端标识|末端标识|导通电阻 (Ω)|核对结果', 'A|B|C|N|PE');
  }
  if (k === 'lvBoard') {
    check(
      'boardCheck',
      '低压柜功能检查',
      '进线及母联互锁|自动转换|绝缘隔板|柜体接地|指示灯及仪表|N 与 PE 标识',
    );
    add(
      'bondPanel',
      '保护导体连续性',
      '位置|参考接地点|试验电流 (A)|实测 (mΩ)|结果',
      '柜门|柜架|安装板|PE 排|电缆铠装',
    );
  }
  if (['ct', 'pt'].includes(k)) {
    add('burden', '二次负荷与回路检查', '绕组|用途|额定 (VA)|实际 (VA)|功率因数|一点接地检查', terminals(r));
    if (k === 'ct') {
      add(
        'knee',
        '保护绕组拐点及励磁',
        '绕组 / 相别|拐点电压 (V)|励磁电流 (mA)|二次电阻 (Ω)|曲线编号',
        terminals(r).flatMap((t) => ABC.map((c) => t + ' ' + c)),
      );
      add('ctStep', '分相绝缘测量明细', '位置|试验电压 (V)|时间 (s)|泄漏电流 (nA)|实测绝缘 (MΩ)', phases);
    }
  }
  if (k === 'cvt') {
    add(
      'cvtIR',
      '分部绝缘电阻',
      '回路|测试电压 (V)|A (MΩ)|B (MΩ)|C (MΩ)',
      '电容分压器|中间变压器|二次绕组|阻尼回路|载波端子',
    );
    add(
      'divider',
      '电容分压器介损与电容',
      '相别 / 单元|电压 (kV)|初值 (pF)|实测 (pF)|计算·变化 (%)|tanδ (%)',
      ABC.flatMap((c) => [c + ' C₁', c + ' C₂']),
      '初值与实测值需对应同一单元。',
      'change',
    );
    add(
      'cvtRatio',
      '二次电压及相位',
      '相别|一次电压 (V)|二次端子|二次电压 (V)|相位差 (′)|极性',
      ABC.flatMap((c) => [c + ' 测量', c + ' 保护', c + ' 剩余电压']),
    );
    check('dampingTest', '阻尼与补偿装置', '阻尼器接线|补偿电抗器|阻尼回路电阻|载波耦合连接');
  }
  if (['vcb', 'sf', 'gis', 'load', 'iso'].includes(k)) {
    add(
      'contactTravel',
      '行程及机构特性',
      '相别|开距 (mm)|超行程 (mm)|总行程 (mm)|合闸速度 (m/s)|分闸速度 (m/s)|反弹 (mm)',
      phases,
    );
    add(
      'driveCoil',
      '操作线圈与驱动回路',
      '回路|操作电压 (V)|峰值电流 (A)|时间 (ms)|直阻 (Ω)|绝缘 (MΩ)',
      '合闸|分闸Ⅰ|分闸Ⅱ|储能电机',
    );
    add('stepIR', '分级电压绝缘测量', '记录点|电压 (V)|A (MΩ)|B (MΩ)|C (MΩ)|持续 (s)', many('测点 ', 5));
  }
  if (['sf', 'gis', 'sfTest', 'rmu'].includes(k)) {
    add(
      'gasQuality',
      '气体质量与微水',
      '气室|气室编号|温度 (℃)|压力 (MPa)|露点 (℃)|微水 (μL/L)|纯度 (%)',
      many('气室 ', 6),
    );
    add(
      'density',
      '密度继电器动作及返回',
      '触点|设定 (MPa)|动作 (MPa)|返回 (MPa)|换算至20℃ (MPa)|信号',
      '报警Ⅰ|报警Ⅱ|闭锁Ⅰ|闭锁Ⅱ',
    );
    add(
      'gasLeak',
      '检漏及分解产物',
      '位置|测点|泄漏率 (%/年)|SO₂ (μL/L)|H₂S (μL/L)|CO (μL/L)|检漏结果',
      many('测点 ', 6),
    );
  }
  if (k === 'gis')
    check(
      'gisBay',
      'GIS 间隔联动',
      '断路器与隔离开关|隔离开关与接地开关|快速接地开关|汇控柜信号|气室监控及闭锁|伸缩节及接地',
    );
  if (k === 'moa') {
    tri(
      'harmonic',
      '带电检测与谐波分量',
      '系统电压 (kV)|全电流有效值 (μA)|阻性基波峰值 (μA)|三次谐波 (μA)|五次谐波 (μA)|相位角 (°)',
    );
    add(
      'sectionU',
      '分节直流参考电压',
      '相别 / 节位|初值 (kV)|实测 (kV)|计算·变化 (%)|计算·0.75 倍 (kV)|泄漏 (μA)',
      ABC.flatMap((c) => [c + ' 上节', c + ' 中节', c + ' 下节']),
      '每节按本节初值计算变化率，核对产品技术文件。',
      'segment',
    );
  }
  if (['feeder', 'relay', 'rmu'].includes(k)) {
    add(
      'ocInject',
      '相过流二次注入',
      '保护段 / 测次|定值 (A)|时间倍率|注入 (A)|A (s)|B (s)|C (s)',
      ['Ⅰ', 'Ⅱ', 'Ⅲ'].flatMap((s) => [s + '段 ①', s + '段 ②']),
      '动作时间单位为秒，按实际曲线输入。',
    );
    add(
      'earthInject',
      '零序过流保护',
      '保护段|整定 (A)|起动 (A)|返回 (A)|整定 (s)|实测 (s)|方向',
      'Ⅰ段|Ⅱ段|Ⅲ段',
    );
    add(
      'tripChain',
      '出口及整组传动',
      '功能|出口压板|动作开关|动作时间 (ms)|后台信号|复归',
      '主保护|后备保护|重合闸|闭锁重合闸|失灵启动',
    );
  }
  if (['differential', 'relay'].includes(k)) {
    add(
      'diffPickup',
      '差动起动与速断',
      '相别|起动定值 (A)|起动实测 (A)|速断定值 (A)|速断实测 (A)|时间 (ms)',
      phases,
    );
    add(
      'diffSlope',
      '比率制动特性',
      '测点|制动电流 (A)|理论差流 (A)|实测差流 (A)|计算·偏差 (%)',
      ABC.flatMap((c) => [c + ' ①', c + ' ②', c + ' ③']),
      '按装置定义记录制动量及差流。',
      'change',
    );
    check(
      'diffTrip',
      '闭锁与传动',
      '二次谐波制动|CT 断线告警|CT 断线闭锁|区内故障出口|区外穿越稳定性|跳闸矩阵及反馈',
    );
  }

  if (k === 'arc' || k === 'neutral') {
    add(
      'neutralIR',
      '主回路与控制回路绝缘',
      '回路|兆欧表 (V)|试前 (MΩ)|试后 (MΩ)|备注',
      '主回路对地|辅助绕组|控制回路|电流互感器',
    );
    if (k === 'arc') {
      add('arcR', '线圈直流电阻', '档位|实际档位|绕组温度 (℃)|上次同温 (Ω)|本次 (Ω)|备注', many('记录 ', 8));
      add('arcL', '分档电感与补偿电流', '档位|实测档位|电感 (mH)|电压 (V)|电流 (A)|备注', many('记录 ', 8));
      add(
        'arcAuto',
        '自动跟踪与调谐',
        '工况|电容电流 (A)|补偿电流 (A)|残流 (A)|脱谐度 (%)|信号',
        '补偿前|补偿后',
      );
    } else {
      add(
        'neutralR',
        '接地电阻元件测量',
        '位置|温度 (℃)|参考值 (Ω)|实测值 (Ω)|计算·变化 (%)',
        '整组|分段一|分段二|分段三',
        '以同温参考值比较。',
        'change',
      );
      check('neutralTrip', '监测及保护', '温度监测|开路告警|零序电流信号|保护出口|后台反馈');
    }
  }
  if (['battery', 'storage', 'charger', 'ups'].includes(k)) {
    add(
      'discharge',
      '放电过程记录',
      '测次|记录时刻|组端 (V)|电流 (A)|最低单体编号|最低电压 (V)|温度 (℃)',
      many('记录 ', 12),
    );
    add(
      'capacityRun',
      '恒流放电容量',
      '阶段|恒流 (A)|时长 (h)|额定 (Ah)|计算·放出 (Ah)|计算·放出占比 (%)|终止条件|停止原因',
      '本次|上次',
      '仅适用于恒流且单一电流值的记录。放出占比为放出电量除以额定容量，未经温度、倍率修正，不作容量鉴定。',
      'capacity',
    );
    if (k === 'battery' || k === 'storage')
      add(
        'cellDetail',
        '单体浮充及维护',
        '电池编号|浮充电压 (V)|内阻 (mΩ)|温度 (℃)|电解液密度 (g/cm³)|端子状态',
        many('#', Math.max(1, Math.min(500, Math.floor(numeric(v.cells)) || 9))),
      );
    if (k === 'storage') {
      add(
        'packState',
        '簇电压与温差',
        '状态|最高 (V)|最低 (V)|计算·压差 (mV)|最高 (℃)|最低 (℃)|计算·温差 (℃)',
        '静置|充电|放电',
        '最高、最低值须来自同一采样时间。',
        'spread',
      );
      check('bms', '电池管理系统联动', '采集与通信|过欠压告警|温度告警|绝缘监测|高压互锁|急停与消防联动');
    }
  }
  if (k === 'charger') {
    add(
      'chargerReg',
      '稳压与稳流',
      '工况|交流输入 (V)|设定 (V)|实测 (V)|设定 (A)|实测 (A)|均流记录',
      '空载|轻载|半载|额定负载',
    );
    add(
      'chargerRipple',
      '直流母线输出与纹波',
      '母线|直流电压 (V)|纹波峰峰值 (mV)|交流有效值 (mV)|仪表模式',
      '控制母线Ⅰ|控制母线Ⅱ|合闸母线Ⅰ|合闸母线Ⅱ',
    );
    check('chargerAlarm', '告警与监控', '交流失电|直流过欠压|母线绝缘监察|模块故障|浮充均充转换|后台信号');
  }
  if (k === 'ups') {
    add('upsLoad', '输入输出特性', '工况|输入 (V)|输出 (V)|输出 (Hz)|负载率 (%)|功率 (kW)', '市电|电池|旁路');
    add(
      'upsSwitch',
      '供电切换与恢复',
      '方向|切换时间 (ms)|最低电压 (V)|负载情况|告警及恢复',
      '市电至电池|电池至市电|逆变至旁路|旁路至逆变',
    );
    add('upsReserve', '后备供电记录', '时点|时间|电池组 (V)|负载 (kW)|已供电 (min)|状态', '开始|中间|结束');
  }
  if (k === 'pv' || k === 'combiner') {
    const n = Math.max(1, Math.min(48, Math.floor(numeric(v.branches)) || 12));
    add(
      'stringTest',
      '组串巡检与绝缘',
      '输入|组串号|开路 (V)|运行 (A)|正对地 (MΩ)|负对地 (MΩ)|极性',
      many('支路 ', n),
    );
    add(
      'pvCurve',
      '组串 I–V 特性',
      '输入|辐照度 (W/m²)|组件温度 (℃)|Voc (V)|Isc (A)|Vmp (V)|Imp (A)|计算·Pmp (W)',
      many('支路 ', n),
      '按同一测量点的 Vmp × Imp 计算，未经标准测试条件修正。',
      'power',
    );
    check(
      'combineCheck',
      '汇流及直流保护',
      '组串标识与接线|熔芯及底座|防雷模块及遥信|直流隔离开关|接地及密封|端子发热|通信与采样',
    );
  }
  if (k === 'inv' || k === 'svg') {
    tri('inverterAC', '交流侧采样与比对', '仪表电压 (V)|装置电压 (V)|仪表电流 (A)|装置电流 (A)|端子温度 (℃)');
    if (k === 'inv')
      add('mppt', 'MPPT 通道记录', '通道|输入 (V)|输入 (A)|绝缘 (MΩ)|对应组串|状态', many('MPPT ', 12));
    else {
      tri('svgIR', '主回路绝缘检查', '启动回路 (MΩ)|连接电抗器 (MΩ)|功率单元 (MΩ)');
      add(
        'svgUnit',
        '功率单元及冷却',
        '相别|单元编号|直流电压 (V)|温度 (℃)|旁路状态|告警',
        ABC.flatMap((c) => many(c + ' 相 ', 4)),
      );
      add(
        'svgRun',
        '无功调节及响应',
        '工况|母线电压 (kV)|指令 (Mvar)|实测 (Mvar)|响应 (ms)|说明',
        '感性|容性|零输出',
      );
    }
  }
  if (k === 'wind') {
    add(
      'bladeBond',
      '叶片防雷通道',
      '叶片|接闪器编号|测量终点|电阻 (Ω)|外观|备注',
      ABC.flatMap((c) => many(c + ' 叶片 ', 3)),
    );
    add(
      'towerBond',
      '机舱及塔筒等电位连接',
      '位置|连接点|电流 (A)|导通电阻 (mΩ)|紧固状态',
      '机舱|轮毂|偏航平台|塔筒上段|塔筒中段|塔底|基础地网',
    );
    add('pitch', '变桨后备电源', '叶片|静置电压 (V)|最低电压 (V)|后备时间 (s)|告警', '叶片 A|叶片 B|叶片 C');
  }
  if (k === 'motor' || k === 'gen' || k === 'wind') {
    add(
      'rotPI',
      '绕组绝缘及极化指数',
      '位置|温度 (℃)|R15s (MΩ)|R60s (MΩ)|R600s (MΩ)|计算·极化指数',
      '定子 A|定子 B|定子 C|转子|励磁绕组',
      '按 R600s / R60s 计算。',
      'machinePI',
    );
    add(
      'machineRun',
      '旋转电机运行记录',
      '工况|转速 (r/min)|线电压 (V)|A (A)|B (A)|C (A)|相序',
      '空载|负载|额定工况',
    );
    add(
      'bearing',
      '轴承温度与振动',
      '轴承|温度 (℃)|水平 (mm/s)|垂直 (mm/s)|轴向 (mm/s)|绝缘 (MΩ)',
      '驱动端|非驱动端|上导|下导|推力',
    );
    if (k === 'gen') {
      add(
        'generatorLeak',
        '定子绕组泄漏电流',
        '记录点|电压 (kV)|时间 (s)|A (μA)|B (μA)|C (μA)',
        many('测点 ', 6),
      );
      add(
        'avr',
        '励磁及调压系统',
        '工况|励磁电流 (A)|AVR 电压 (V)|建压频率 (Hz)|电压偏差 (%)|备注',
        '空载|负载|甩负载',
      );
      add(
        'exciterR',
        '励磁机绕组电阻',
        '绕组|温度 (℃)|直阻 (Ω)|折算值 (Ω)|备注',
        '主转子|励磁机定子|励磁机转子',
      );
    }
  }
  if (k === 'ground' || k === 'earthSoil') {
    add(
      'soilRun',
      '四极法土壤电阻率记录',
      '测线|方向|极距 (m)|埋深 (m)|实测 (Ω)|电阻率 (Ω·m)',
      many('测次 ', 6),
      '按仪器及测量布置录入结果，不预设几何修正系数。',
    );
    add(
      'rodRun',
      '工作与保护接地',
      '接地点|测点编号|测量方法|实测 (Ω)|设计值 (Ω)|备注',
      '中性点|站用电源|变压器外壳|开关柜|避雷器|独立接地极',
    );
    add(
      'gridTest',
      '接地网异频测量',
      '测次|频率 (Hz)|试验电流 (A)|电位差 (V)|阻抗 (Ω)|布极说明',
      many('记录 ', 4),
    );
  }
  if (k === 'thermal' || ['tr', 'vcb', 'iso', 'bus', 'cable', 'moa', 'lvBoard', 'combiner', 'pv'].includes(k))
    add(
      'infrared',
      '红外热像与同类测点对比',
      '测点|部位与相别|负荷 (A)|热点 (℃)|参照点 (℃)|计算·温差 (℃)|图像编号',
      many('点 ', 8),
      '温差按热点减同类参照点计算，需结合环境、发射率与负荷复核。',
      'thermal',
    );
  if (['pdSurvey', 'gis', 'rmu', 'care', 'cable'].includes(k)) {
    add(
      'pdBackground',
      '局放背景与传感器',
      '方法|传感器|频段|背景值|单位|校准信息',
      '暂态地电压|超声波|特高频|高频电流',
    );
    add('pdPoints', '局放测点巡测', '测点|位置|方法|读数|单位|图谱编号|复核意见', many('点 ', 8));
  }
  if (k === 'cap')
    add(
      'capBank',
      '电容器组单元检查',
      '相别|单元号|额定 (μF)|实测 (μF)|计算·变化 (%)|放电回路',
      ABC.flatMap((c) => many(c + ' 相 ', 4)),
      '以对应单元额定值作比较。',
      'change',
    );
  if (k === 'react')
    add('reactPhase', '电抗器分相测量', '相别|试验电压 (V)|电流 (A)|频率 (Hz)|电抗 (Ω)|相间复核', phases);
  if (k === 'bush' || k === 'tr')
    add(
      'bushScreen',
      '套管主绝缘及末屏',
      '套管|试验电压 (kV)|C₁ (pF)|tanδ₁ (%)|C₂ (pF)|tanδ₂ (%)|末屏 (MΩ)',
      '高压 A|高压 B|高压 C|高压 N|中压 A|中压 B|中压 C|中压 N|低压 a|低压 b|低压 c',
    );
  if (k === 'bus' || k === 'iso')
    add('joint', '母排及连接部位', '测点|接头位置|电流 (A)|压降 (mV)|实测 (μΩ)|紧固复核', many('接头 ', 8));
  if (k === 'ins')
    add('insString', '绝缘子串逐片记录', '片号|杆塔及相别|绝缘 (MΩ)|电压分布 (kV)|表面状况', many('片 ', 16));
}
function extendCalc(rows, v, calc, emit, limit) {
  for (const g of rows) {
    if (!g.formula) continue;
    for (const [label, ...keys] of g.rows) {
      const a = keys.map((key) => numeric(v[key]));
      const ready = (...idx) => idx.every((j) => a[j] !== null);
      const put = (i, x) => {
        if (Number.isFinite(x)) calc[keys[i]] = trimNum(x, 5);
      };
      const div = (j, dest) => {
        if (ready(j, j + 1) && a[j] > 0) put(dest, a[j + 1] / a[j]);
      };
      switch (g.formula) {
        case 'pi':
          div(2, 4);
          break;
        case 'machinePI':
          div(2, 4);
          break;
        case 'oilMean':
          if (a.slice(0, 6).every((n) => n > 0)) put(6, a.slice(0, 6).reduce((x, y) => x + y, 0) / 6);
          else if (keys.slice(0, 6).some((key) => filled(v[key])))
            emit(keys[0], label + ' 需六次有效读数才计算均值');
          break;
        case 'hydro':
          if (a.slice(1, 5).every((n) => n !== null && n >= 0))
            put(
              5,
              a.slice(1, 5).reduce((x, y) => x + y, 0),
            );
          break;
        case 'ratio':
          if (a[0] > 0 && a[1] > 0) {
            put(3, a[0] / a[1]);
            if (a[2] > 0) put(4, pct(a[0] / a[1], a[2]));
          }
          break;
        case 'change':
          if (a[1] > 0 && a[2] !== null && (g.id !== 'divider' || a[2] > 0)) put(3, pct(a[2], a[1]));
          break;
        case 'segment':
          if (a[1] > 0) {
            put(3, a[1] * 0.75);
            if (a[0] > 0) put(2, pct(a[1], a[0]));
          }
          break;
        case 'capacity':
          if (a[0] > 0 && a[1] > 0) {
            put(3, a[0] * a[1]);
            if (a[2] > 0) put(4, ((a[0] * a[1]) / a[2]) * 100);
          }
          break;
        case 'spread':
          if (ready(0, 1)) put(2, (a[0] - a[1]) * 1000);
          if (ready(3, 4)) put(5, a[3] - a[4]);
          if ((ready(0, 1) && a[0] < a[1]) || (ready(3, 4) && a[3] < a[4]))
            emit(keys[0], label + ' 最高值低于最低值，请核对', 'warn');
          break;
        case 'power':
          if (ready(4, 5) && a[4] >= 0 && a[5] >= 0) put(6, a[4] * a[5]);
          break;
        case 'thermal':
          if (ready(2, 3)) put(4, a[2] - a[3]);
          break;
        case 'ceiling':
          if (a[3] > 0) limit(keys[2], label + ' 极接触电阻 (μΩ)', 0, a[3], '录入的厂家上限');
          break;
      }
    }
  }
}
