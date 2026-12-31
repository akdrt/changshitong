'use strict';
const ABC = ['A', 'B', 'C'],
  phases = ABC.map((c) => c + '相'),
  range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const kinds = {
  ct: '电流互感器',
  pt: '电压互感器',
  tr: '电力变压器',
  moa: '氧化锌避雷器',
  cable: '电力电缆',
  vcb: '真空断路器',
  iso: '隔离开关',
  fuse: '熔断器',
  box: '开关柜',
  sf: 'SF₆ 断路器',
  load: '负荷开关',
  gis: 'GIS 组合电器',
  relay: '保护屏柜',
  battery: '直流屏及蓄电池',
  care: '配电柜维护保养',
  ground: '接地装置',
  cap: '并联电容器',
  react: '电抗器',
  bus: '母线',
  bush: '套管',
  ins: '绝缘子',
  motor: '交流电动机',
  gen: '发电机',
  pv: '光伏组串',
  inv: '逆变器',
  storage: '储能电池簇',
  other: '其他设备',
};
const choices = {
  oilStage: ['变压器运行油','变压器投运前油','其他'],
  oilElectrode: ['GB/T 507 平板电极','GB/T 507 其他电极','其他'],
  nature: ['预防性试验', '交接试验'],
  count: ['1', '2', '3', '4', '5'],
  medium: ['浇注式', '油浸式', 'SF₆', '复合薄膜', '其他'],
  ptMedium: ['电磁式（固态绝缘）', '电磁式（油浸）', '电容式', '其他'],
  connection: ['Dy11', 'Dyn11', 'Dyn11yn11', 'Dyn11n11', 'Yyn0', 'YNd11', 'YNyn0d11', 'Yd11', 'Dd0', '其他'],
  cooltype: ['干式', '油浸式', 'SF₆', '其他'],
  metal: ['铜', '铝'],
  ctptPhases: ['ABC','AC','AB','BC','A','B','C'],
  moaPhases: ['ABC','A','B','C','AB','BC','AC'],
  moatype: ['无串联间隙', '线路带串联间隙', 'GIS 用', '其他'],
  insType: ['橡塑','挤包橡塑', '纸绝缘', '充油', '其他'],
  verdict: ['待复核', '合格', '不合格', '需进一步检查'],
};
const labels = {
  model: '型号',
  maker: '制造商',
  serial: '产品编号',
  made: '出厂日期',
  kv: '额定电压 (kV)',
  amps: '额定电流 (A)',
  hz: '额定频率 (Hz)',
  level: '额定绝缘水平',
  capacity: '额定容量 / 规格',
  heat: '短时热电流',
  dynamic: '额定动稳定电流',
  medium: '绝缘形式',
  ptMedium: '结构类型',
  count: '二次绕组组数',
  connection: '接线组别',
  cooltype: '变压器类型',
  kva: '额定容量 (kVA)',
  volts: '额定电压比',
  cool: '冷却方式',
  imp: '短路阻抗 (%)',
  idle: '空载电流 (%)',
  phase: '相别',
  tap: '高压可选分接档位（逗号分隔）',
  metal: '绕组材质',
  tempR: '实测绕组温度 (℃)',
  tempF: '出厂参考温度 (℃)',
  tempP: '上次参考温度 (℃)',
  taps: '调压范围',
  moatype: '结构类型',
  ctptPhases: '互感器试验相别',
  moaPhases: '绝缘、直高发及计数器试验相别',
  uc: '持续运行电压 (kV)',
  in: '标称放电电流 (kA)',
  system: '系统电压等级 (kV)',
  oilStage: '油样用途与状态',
  oilElectrode: '击穿试验电极',
  absTemp: '绝缘测量油温 (℃)',
  lossTemp: '介损对应温度 (℃)',
  lossVoltage: '介损测量电压 (kV)',
  insType: '绝缘类型',
  len: '长度 (m)',
  size: '芯数及截面 (mm²)',
  ends: '起止位置',
  rating: 'U₀/U (kV)',
  close: '合闸操作电压',
  open: '分闸操作电压',
  ka: '额定短路开断电流',
  make: '额定短路关合电流',
  short: '额定短时耐受电流',
  mechanism: '操动机构',
  version: '软件版本',
  sum: '校验码',
  ctRatio: 'CT 变比',
  ptRatio: 'PT 变比',
  cells: '单体数量',
  power: '额定功率',
  rpm: '转速 (r/min)',
  gas: '额定气压 (MPa)',
  fault: '额定开断能力',
  l: '电感 (mH)',
  c: '电容 (μF)',
  construction: '结构 / 材质',
  scope: '设备类型',
  plateNote: '其他铭牌信息',
  unit: '运行单位',
  location: '安装部位 / 设备名称',
  code: '系统编号',
  nature: '试验性质',
  date: '试验日期',
  temp: '环境温度 (℃)',
  rh: '相对湿度 (%)',
  weather: '天气',
  tester: '试验人员',
  reviewReason: '复核依据与处理意见',
  irRange: '绝缘电阻量程上限 (MΩ)',
  review: '审核人员',
  reviewDate: '审核日期',
  cycle: '要求试验周期',
  last: '上次试验日期',
  basis: '补充试验依据',
  note: '备注',
  verdict: '试验结论',
  tool: '设备名称',
  spec: '规格型号',
  number: '设备编号',
  due: '有效日期',
  customGroup: '实际接线组别',
  windings: '各侧标记（如 D,yn,yn）',
  megger: '兆欧表电压 (V)',
  secondaryMegger: '二次或铁心兆欧表电压 (V)',
  secondaryRange: '二次或铁心量程上限 (MΩ)',
};
const codes = 'model maker serial made kv amps hz level',
  sw = codes + ' short close open ka make mechanism',
  commonPlate = {
    tr: 'model maker cooltype kva volts amps connection cool imp idle hz phase serial made taps tap metal tempR tempF tempP',
    ct: 'model maker medium heat dynamic level kv hz made',
    pt: 'model maker ptMedium kv hz level',
    moa: 'model maker moatype system kv uc in',
    cable: 'model maker serial made rating system size len ends insType',
    vcb: sw,
    sf: sw + ' gas',
    iso: codes + ' capacity short mechanism',
    load: sw,
    fuse: 'model maker capacity kv amps fault serial made',
    box: 'model maker serial made kv',
    gis: sw + ' gas',
    relay: 'model maker serial made amps kv version sum ctRatio ptRatio',
    battery: 'model maker serial made capacity kv cells',
    ground: 'model maker construction',
    cap: codes + ' capacity c',
    react: codes + ' l capacity',
    motor: codes + ' power rpm',
    gen: codes + ' power rpm',
    pv: 'model maker serial made power amps kv cells',
    storage: 'model maker serial made cells capacity kv',
    inv: codes + ' power',
    other: 'scope ' + codes,
  };
const instruments = [
  '绝缘电阻表',
  '直流高压发生器',
  '变压器直流电阻测试仪',
  '回路电阻测试仪',
  '断路器特性测试仪',
  '微机继电保护测试仪',
  '万用表',
  '避雷器放电计数器校验仪',
  '交流耐压试验装置',
  '变比测试仪',
  '接地电阻测试仪',
  '数字式双钳相位伏安表',
];
const defaultGroups = {
  ct: 'w',
  pt: 'w',
  box: 'w',
  tr: 'dc withstand core aux',
  moa: 'ir hv counter',
  vcb: 'break timing coil loop motor operate secondary',
  sf: 'break timing coil loop gas',
  iso: 'iso secR secondary',
  fuse: 'fuse',
  cable: 'main phase ac',
  relay: 'look insulate supply setting fiber sample logic relay',
  battery: 'battery monitor',
  care: 'care',
  ground: 'ground bond',
  pv: 'pv',
  inv: 'inv',
  storage: 'battery',
};
const climateDefaults = {temp:'23',rh:'56'};
const windingCount = type => type==='ct' ? '5' : '3';
const initialTaps = 'Ⅰ,Ⅱ,Ⅲ,Ⅳ,Ⅴ';
function fresh(type) {
  const v = {
    nature: choices.nature[0],
    date: localDate(),
    ...climateDefaults,
    count: windingCount(type),
    tap: initialTaps,
    cells: '',
    verdict: '待复核',
  };
  const r = { type, id: uid(), v, extra: [], tools: [{}], on: [] };
  r.on = (defaultGroups[type] || groups(r)[0].id).split(' ');
  return r;
}
function terminals(r) {
  return range(Number(r.v.count)).map((i) => r.v['term' + i] || defaultTerminal(r, i));
}
// Ratio keys contain a zero-based phase followed by a zero-based winding.
const ratioPlateKey = key => 'ratio'+(Number(key.split('_')[1])+1);
function defaultTerminal(r, i) {
  return r.type === 'ct'
    ? i + 'S1—' + i + 'S2'
    : i === Number(r.v.count) && i > 1
      ? 'da—dn'
      : i + 'a—' + i + 'n';
}
const systemTypes = new Set(('ct pt cvt tr moa cable vcb iso load fuse sf gis box rmu bus bush ins arc neutral cap react oltc gen motor wind inv svg other relay feeder differential oilTest sfTest pdSurvey thermal acb lvBoard lvCable rcd care ground').split(' '));
const systemLevels = ['0.4','0.69','0.8','1','3','6','10','20','35','66','110','220','330','500','750'];
function systemLabel(r) {
  return ({tr:'高压侧电压等级 (kV)',oilTest:'所属设备电压等级 (kV)',feeder:'一次系统电压等级 (kV)',
    differential:'一次系统电压等级 (kV)',relay:'一次系统电压等级 (kV)'})[r.type] || labels.system;
}
function voltageNumber(value) {
  const match=String(value??'').normalize('NFKC').trim().match(/^(\d+(?:\.\d+)?|\.\d+)\s*(?:kV)?$/i);
  return match && +match[1]>0 && Number.isFinite(+match[1]) ? +match[1] : null;
}
function voltageText(r) {
  const level=voltageNumber(r.v.system);
  return level ? level+' kV' : '';
}
function plate(r) {
  const keys = (commonPlate[r.type] || codes).split(' ');
  if (systemTypes.has(r.type) && !keys.includes('system')) keys.unshift('system');
  if (r.type==='tr' && r.on.includes('absorb') && r.v.cooltype==='油浸式') keys.push('absTemp');
  if (['ct','pt'].includes(r.type) && r.on.includes('loss')) keys.push('lossTemp','lossVoltage');
  if (['oilTest','tr'].includes(r.type) && r.on.some(id=>['oilBreak','oilLab','oilGas'].includes(id))) {
    keys.push('oilStage');
    if (r.on.includes('oilBreak')) keys.push('oilElectrode');
  }
  if(['ct','pt'].includes(r.type))keys.push('ctptPhases');
  if(r.type==='moa' && r.on.some(id=>moaPhaseGroups.includes(id)))keys.push('moaPhases');
  if (r.type === 'tr' && r.v.connection === '其他') keys.push('customGroup', 'windings');
  if (['ct','pt','tr','iso'].includes(r.type)) keys.push('secondaryMegger','secondaryRange');
  return sharedFields(r,[...keys, 'megger', ...(hasIRFields(r)?['irRange']:[]), 'plateNote']).filter(
    (key) => (key !== 'tempF' || useReference(r.v, 'factory')) &&
      (key !== 'tempP' || useReference(r.v, 'previous')),
  );
}
const normalizeAsset = x => String(x||'').normalize('NFKC').trim().toUpperCase();
const usableTag = x => /[A-Z0-9]/.test(normalizeAsset(x)) && !/^(0+|N\/?A|NONE|UNKNOWN|NULL|TBD)$/.test(normalizeAsset(x));
function hardwareNumbers(r) {
  if(!phasesPlate(r).length)return [normalizeAsset(r.v.serial)];
  const scope=['ct','pt'].includes(r.type)?ctptScope(r.v):'ABC';
  return [...scope].map(c=>normalizeAsset(r.v['no'+c]));
}
function deviceKey(r) {
  const {v,type}=r, numbers=hardwareNumbers(r);
  // Bay names and switch numbers can survive a physical replacement.
  const anchor=filled(v.unit) && numbers.every(usableTag) ? '' : r.assetId||r.id;
  return JSON.stringify([type,normalizeAsset(v.unit),normalizeAsset(v.code||v.location),numbers,anchor,...(numbers.length<3 && ['ct','pt'].includes(type)?[ctptScope(v)]:[])]);
}
function phasesPlate(r) {
  if (!['ct', 'pt', 'moa'].includes(r.type)) return [];
  const props = r.type === 'ct' ? ['no'] : r.type === 'moa' ? ['mod', 'no', 'made'] : ['no', 'made'];
  return props.map((p) => [
    { no: '产品编号', mod: '分相型号', made: '出厂日期' }[p],
    ...ABC.map((c) => p + c),
  ]);
}
function dcTaps(v) {
  return [...new Set((v.tap || '').split(/[,，、\s]+/).filter(Boolean))];
}
function parts(v,dc=false) {
  const conn =
    v.connection === 'Dyn11n11'
      ? ['D', 'yn', 'yn']
      : v.connection === '其他'
        ? (v.windings || '')
            .split(/[,，]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : v.connection?.match(/YN?|D|yn?|d/g) || [];
  const available=dcTaps(v);
  const taps=dc && available.includes(v.dcTap)?[v.dcTap]:available;
  return conn.map((code, i) => ({
    code,
    neutral: /n/i.test(code),
    label:
      i === 0
        ? '高压侧'
        : i === 1 && conn[2]
          ? conn[1] === conn[2]
            ? '低压侧Ⅰ'
            : '中压侧'
          : i === 2
            ? conn[1] === conn[2]
              ? '低压侧Ⅱ'
              : '低压侧'
            : '低压侧',
    taps: i === 0 ? taps : ['—'],
    i,
  }));
}
// Terminal IDs follow the original AB/BC/CA storage order, including historical readings.
function dcPairs(v,side) {
  if (side.neutral) return [['A-O',0],['B-O',1],['C-O',2]];
  return v.dcOrder==='AC' ? [['A-B',0],['A-C',2],['B-C',1]] : [['A-B',0],['B-C',1],['C-A',2]];
}
// Only differing conditions are stored per project on a merged record.
const climateKeys=['temp','rh','weather'];
const meterFields=['megger','irRange','secondaryMegger','secondaryRange'];
function conditionValue(r,id,key){
  return r.projectConditions?.[id]?.[key] ?? r.v[key];
}
function sharedFields(r,keys){
  return keys.filter(k=>!Object.values(r.projectConditions||{}).some(obj=>Object.hasOwn(obj,k)));
}
function meterKey(r,group,key,range=false) {
  const secondary=(group==='w' && /^w[1-5]/.test(key)) || group==='core' || group==='secR';
  const separate=secondary && filled(conditionValue(r,group,'secondaryMegger'));
  if(range && secondary && (separate || filled(conditionValue(r,group,'secondaryRange'))))return 'secondaryRange';
  return separate?'secondaryMegger':range?'irRange':'megger';
}
// On screen and in print, place the appended CT reading before Hz and min.
function windingColumns(g,indices){
  if(g.id!=='w' || !g.heads.at(-1).startsWith('实测耐压'))return indices;
  const measured=g.heads.length-1;
  if(!indices.includes(measured))return indices;
  const cols=indices.filter(i=>i!==measured);
  const first=cols.findIndex(i=>i>0 && !g.heads[i].startsWith('出厂'));
  cols.splice(first<0?cols.length:first,0,measured);
  return cols;
}
function isIRCell(g,row,i) {
  return i>0 && !row[i].startsWith('=') && /MΩ(?!\s*\/)/.test(g.heads[i]+' '+row[0]);
}
function hasIRFields(r) {
  return active(r).some(g=>g.rows.some(row=>row.some((_,i)=>isIRCell(g,row,i))));
}
const meterSymbol = value => /^(?:∞|OL|O\.L\.?|超量程)$/i.test(String(value||'').trim());
function groups(r) {
  const { type: k, v } = r,
    out = [];
  const group = (id, title, heads, rows, hint = '') => out.push({ id, title, heads, rows, hint });
  const grid = (id, title, h, rs, hint) =>
    group(
      id,
      title,
      h.split('|'),
      rs.map((label, i) => [
        label,
        ...h
          .split('|')
          .slice(1)
          .map((_, j) => id + i + '_' + j),
      ]),
      hint,
    );
  const tri = (id, title, rs, hint) =>
    group(
      id,
      title,
      ['测量项目', ...phases],
      rs.map(([key, label]) => [label, ...ABC.map((c) => key + c)]),
      hint,
    );
  const list = (id, title, rs = checks[id]) => grid(id, title, '检查项目|结果|备注', rs);
  const secondary = () =>
    group(
      'secondary',
      '二次回路检查',
      ['功能检查', '是否正常'],
      checks.secondary.map((s, i) => [s, 'check' + i]),
    );
  const phaseTiming = () =>
      tri('timing', '分相动作时间、弹跳及同期性', [
        ['cl', '合闸 (ms)'],
        ['bounce', '弹跳 (ms)'],
        ['op', '分闸 (ms)'],
        ['clSpeed', '合闸速度 (m/s)'],
        ['opSpeed', '分闸速度 (m/s)'],
        ['limitBounce', '厂家弹跳上限 (ms)'],
      ]);
  const loop = () =>
    tri('loop', '导电回路电阻', [
      ['current', '试验电流 (A)'],
      ['factory', '出厂值 (μΩ)'],
      ['loop', '实测值 (μΩ)'],
      ['max', '厂家上限 (μΩ)'],
    ]);
  const ir = () =>
    tri('basic', '绝缘电阻与交流耐压', [
      ['before', '试前 (MΩ)'],
      ['after', '试后 (MΩ)'],
      ['acU', '电压 (kV)'],
      ['acF', '频率 (Hz)'],
      ['acT', '时间 (min)'],
      ['acOk', '结果'],
    ]);
  const loss = () =>
    tri('loss', '介质损耗及电容量', [
      ['tan', 'tanδ (%)'],
      ['cap', '电容量 (pF)'],
      ['tan0', '出厂 tanδ (%)'],
      ['cap0', '出厂电容量 (pF)'],
    ]);
  const pd = () =>
    tri('pd', '局部放电测量', [
      ['pdU', '测量电压 (kV)'],
      ['pdQ', '放电量 (pC)'],
      ['pdB', '背景 (pC)'],
    ]);
  const gas = () =>
    grid('gas', 'SF₆ 气体及密度继电器', '气室|压力 (MPa)|微水 (μL/L)|泄漏率 (%)|报警值|闭锁值', phases);
  if (specialist[k]) {
    extensionGroups(r, out);
  } else if (['ct', 'pt', 'box'].includes(k)) {
    const ct = k === 'ct',
      ts = k === 'box' ? [] : terminals(r);
    const positions =
      k === 'box'
        ? ['开关下触头盒']
        : [
            '一次绕组对二次及地',
            ...ts.map((t, i) => t + ' 对 ' + [...ts.filter((_, j) => j !== i), '一次及地'].join('、')),
          ];
    group(
      'w',
      k==='box'?'开关下触头盒绝缘电阻及交流耐压试验':'绕组的绝缘电阻及交流耐压试验',
      [
        k==='box'?'测试部位':'测试绕组',
        ct ? '出厂耐压 (kV)' : '耐压 (kV)',
        '频率 (Hz)',
        '时间 (min)',
        ...phases.flatMap((c) => [c + '前 (MΩ)', c + '后 (MΩ)']),
        // Keep legacy batch-entry and import column indices stable.
        ...(ct?['实测耐压 (kV)']:[]),
      ],
      positions.map((p, i) => [
        p,
        ...['u', 'f', 't', 'A0', 'A1', 'B0', 'B1', 'C0', 'C1', ...(ct?['testU']:[])].map((a) => 'w' + i + a),
      ]),
      '前、后分别填写耐压前后绝缘电阻，允许输入 >10000 等仪表示值。',
    );
    if (ct)
      tri('freq', '交流耐压电压及结果', [
        ['testU', '试验电压 (kV)'],
        ['result', '结果'],
      ]);
    if (ts.length) {
      group(
        'ratio',
        '互感器的变比检查',
        ['相别 / 绕组', '额定变比', ct ? '一次 (A)' : '一次 (V)', ct ? '二次 (A)' : '二次 (V)', '实测变比'],
        phases.flatMap((p, n) =>
          ts.map((t, i) => [p + ' ' + t, ...['=ref', 'in', 'out', 'actual'].map((a) => a + n + '_' + i)]),
        ),
      );
      grid('res', '绕组直流电阻', '绕组|A相 (Ω)|B相 (Ω)|C相 (Ω)', ['一次', ...ts]);
      grid('pol', '极性及接线检查', '绕组|A相|B相|C相', ts);
      grid(
        'excite',
        '励磁特性',
        '绕组|电压 (V)|A相 (mA)|B相 (mA)|C相 (mA)',
        ts.flatMap((t) => [t + ' ①', t + ' ②', t + ' ③']),
      );
      tri('end', '末屏或接地端绝缘', [
        ['end', '对地绝缘 (MΩ)'],
        ['endT', 'tanδ (%)'],
      ]);
      loss();
      pd();
      gas();
    }
  } else if (k === 'tr') {
    const sides = parts(v),
      rows = [];
    for (const p of parts(v,true))
      for (const tap of p.taps) {
        const prefix = 'd_' + p.i + '_' + p.code + '_' + encodeURIComponent(tap) + '_';
        dcPairs(v,p).forEach(([c,i]) =>
          rows.push([
            p.label + ' ' + tap + ' ' + (p.i ? c.toLowerCase() : c),
            ...['F', 'P', 'R', '=T', '=E', '=D'].map((a) => a + prefix + i),
          ]),
        );
      }
    group(
      'dc',
      '绕组直流电阻测量',
      ['绕组 / 分接 / 相别', '出厂 (mΩ)', '上次 (mΩ)', '实测 (mΩ)', '折算 (mΩ)', '偏差 (%)', '相间差 (%)'],
      rows,
      useReference(v, v.nature === '交接试验' ? 'factory' : 'previous')
        ? '按三相平均值计算相间差。' + (v.nature === '交接试验' ? '交接对比出厂值。' : '预试对比上次值。') + '折算需填写材质和两次绕组温度。'
        : '本次只计算相间差，未作同温折算与偏差比较。',
    );
    const coils = sides.map(
      (p) =>
        p.label +
        '对' +
        sides
          .filter((q) => q !== p)
          .map((q) => q.label)
          .join('、') +
        '及地',
    );
    grid(
      'withstand',
      '绕组连同套管的绝缘电阻及交流耐压',
      '测试绕组|试前 (MΩ)|试后 (MΩ)|出厂 (kV)|电压 (kV)|频率 (Hz)|时间 (min)',
      coils,
    );
    grid(
      'absorb',
      '绝缘电阻、吸收比及极化指数',
      '测试绕组|R15s (MΩ)|R60s (MΩ)|R600s (MΩ)|吸收比|极化指数|上次同温 R60s',
      coils,
    );
    grid('core', '铁心、夹件及紧固件绝缘', '测试位置|绝缘 (MΩ)|接地电流 (mA)', [
      '紧固件对铁心及外壳',
      '铁心对外壳',
      '夹件对外壳',
    ]);
    list('aux', '辅助设备功能检查', [
      '测温装置及显示',
      '风机、温控及报警',
      '有载调压及闭锁',
      '气体继电器及保护',
    ]);
    grid(
      'trRatio',
      '电压比及接线组别',
      '绕组及分接|额定变比|AB/ab|BC/bc|CA/ca|实测组别',
      sides.slice(1).flatMap((p) => sides[0].taps.map((t) => p.label + ' ' + t)),
    );
    grid('oil', '绝缘油及溶解气体分析', '取样位置|击穿 (kV)|水分 (mg/L)|总烃 (μL/L)|H₂ (μL/L)|C₂H₂ (μL/L)', [
      '本体',
      '分接开关',
    ]);
    grid(
      'z',
      '短路阻抗及绕组变形',
      '组合|出厂 (%)|实测 (%)|频响分析|结论',
      sides.slice(1).map((p) => '高压侧 / ' + p.label),
    );
    loss();
    pd();
    gas();
  } else if (k === 'moa') {
    tri('ir', '绝缘电阻测量', [
      ['body', '本体对地 (MΩ)'],
      ['base', '底座对地 (MΩ)'],
      ['irMin', '本体厂家下限 (MΩ)'],
    ]);
    tri(
      'hv',
      '直流参考电压及 0.75 倍直流参考电压下的泄漏电流',
      [
        ['minU', '标准 / 产品下限 (kV)'],
        ['refU', v.nature === '交接试验' ? '厂家实测 (kV)' : '初值或技术值 (kV)'],
        ['u1', 'U1mA (kV)'],
        ['=dev', '偏差 (%)'],
        ['=u75', '0.75 U1mA (kV)'],
        ['i0', '泄漏电流初值 (μA)'],
        ['leak', '0.75 U1mA 泄漏 (μA)'],
        ['=deltaI', '泄漏变化 (%)'],
        ['u3', 'U3mA (kV)'],
        ['ripple', '波纹系数 (%)'],
      ],
      '整支、分节分别记录。初值用于核查，不列入报告。',
    );
    tri('counter', '放电计数器动作检查', [
      ['old', '动作前读数'],
      ['times', '试验次数'],
      ['new', '动作后读数'],
      ['ok', '动作情况'],
      ['meter', '监视电流表指示'],
    ]);
    tri('live', '运行电压下全电流及阻性电流', [
      ['vol', '运行电压 (kV)'],
      ['total', '全电流 (μA)'],
      ['resist', '阻性电流 (μA)'],
      ['refI', '阻性电流初值 (μA)'],
    ]);
    tri('power', '工频参考电压及放电试验', [
      ['hzU', '工频参考电压 (kV)'],
      ['cont', '持续电流 (μA)'],
      ['flash', '放电电压 (kV)'],
      ['cut', '切断时间 (s)'],
    ]);
    gas();
  } else if (k === 'cable') {
    tri('main', '主绝缘电阻 · 各相对其余两相及地', [
      ['pre', '耐压前 60s (MΩ)'],
      ['post', '耐压后 60s (MΩ)'],
    ]);
    tri('phase', '线路两端相位检查', [
      ['start', '首端'],
      ['finish', '末端'],
      ['match', '与电网相位一致性'],
    ]);
    tri('ac', '主绝缘交流耐压', [
      ['volt', '电压 (kV)'],
      ['freq', '试验频率 (Hz)'],
      ['time', '时间 (min)'],
      ['result', '结果'],
    ]);
    tri(
      'cabledc',
      '直流耐压及泄漏电流',
      [
        ['ut', 'Ut (kV)'],
        ...['0.25', '0.5', '0.75', '1'].map((f, i) => ['step' + i, f + ' Ut 1min (μA)']),
        ['end15', '1 Ut 15min (μA)'],
      ],
      '请先核实电缆类型及适用条件，直流耐压并非所有电缆的默认项目。',
    );
    tri('sheath', '护套及内衬层试验', [
      ['sheath', '外护套 (MΩ/km)'],
      ['liner', '内衬层 (MΩ/km)'],
      ['coverU', '直流耐压 (kV)'],
      ['coverT', '时间 (min)'],
      ['coverOk', '结果'],
    ]);
    tri('screen', '屏蔽层及交叉互联', [
      ['cu', '屏蔽层电阻 (mΩ)'],
      ['wire', '导体电阻 (mΩ)'],
      ['cross', '交叉互联检查'],
    ]);
    pd();
  } else if (['vcb', 'sf', 'iso', 'load', 'gis', 'fuse'].includes(k)) {
    if (k === 'fuse') tri('fuse', '直流电阻', [['fuse', '直流电阻 (Ω)']]);
    if (k === 'iso') {
      tri('iso', '主回路绝缘电阻', [['iso', '绝缘电阻 (MΩ)']]);
      group('secR', '二次回路绝缘电阻', ['试验项目', '实测值 (MΩ)'], [['二次回路', 'secR']]);
    }
    grid('break', '绝缘电阻及交流耐压试验', '试验位置|试前 (MΩ)|试后 (MΩ)|电压 (kV)|时间 (min)|结果', [
      'A相/B、C相及地',
      'B相/C、A相及地',
      'C相/A、B相及地',
      'A相断口',
      'B相断口',
      'C相断口',
    ]);
    if (k !== 'fuse') {
      phaseTiming();
      grid('coil', '线圈绝缘电阻及直流电阻', '项目|绝缘 (MΩ)|出厂 (Ω)|实测 (Ω)|厂家上限 (Ω)', [
        '分闸线圈',
        '合闸线圈',
        '合闸接触器',
      ]);
      loop();
      grid('motor', '储能电机操作试验', '项目|电压 (V)|储能时间 (s)|动作情况', ['储能电机']);
      grid('operate', '分合闸操作试验', '项目|额定 (V)|最低动作 (V)|可靠不动作 (V)|动作情况', [
        '合闸线圈',
        '分闸线圈',
      ]);
      secondary();
      tri('rod', '有机材料传动杆绝缘', [['rod', '常温绝缘 (MΩ)']]);
      if (['sf', 'gis'].includes(k)) {
        gas();
        pd();
        loss();
      }
    }
  } else if (k === 'relay') {
    list('look', '外观及接线检查');
    grid('insulate', '绝缘试验', '试验项目|绝缘电阻 (MΩ)|结论', [
      '交流电压回路对地',
      '交流电流回路对地',
      '直流回路对地',
      '跳合闸回路及接点之间',
    ]);
    list('supply', '上电检查');
    list('setting', '定值修改、开入、开出量检查');
    list('fiber', '光纤通道检查');
    grid('sample', '采样特性检查', '检查通道|输入值|A相|B相|C相|结论', [
      '电流 1',
      '电流 2',
      '电流 3',
      '电压 1',
      '电压 2',
      '电压 3',
    ]);
    grid('logic', '动作逻辑和动作值校验', '保护名称|保护定值|动作时间|实测动作值|实测时间|结论', [
      '过流Ⅰ段',
      '过流Ⅱ段',
      '过流Ⅲ段',
      '分相差动',
      '零序保护',
      '过压保护',
      '低压保护',
      '频率保护',
    ]);
    list('relay', '整组传动试验');
  } else if (k === 'battery' || k === 'storage') {
    grid(
      'battery',
      '单体电池检查',
      '电池编号|电压 (V)|内阻 (mΩ)|温度 (℃)',
      range(Math.max(1, Math.min(500, Math.floor(numeric(v.cells)) || 9))).map((n) => '#' + n),
    );
    grid('monitor', '电池组及监控', '检测位置|电压 (V)|电流 (A)|检查结果', [
      '电池组端',
      '浮充',
      '均充',
      '放电',
    ]);
    list('alarm', '信号及报警', [
      '闪光系统',
      '绝缘监察系统',
      '电压监视系统',
      '光字牌',
      '声响',
      '电池管理系统',
    ]);
  } else if (k === 'care') list('care', '配电柜维护保养记录');
  else if (k === 'ground') {
    grid(
      'ground',
      '接地装置试验',
      '测点|接地阻抗 (Ω)|设计上限 (Ω)|接触电压 (V)|跨步电压 (V)',
      range(6).map((i) => '测点 ' + i),
    );
    grid(
      'bond',
      '电气完整性',
      '测点|导通电阻 (mΩ)|设计上限 (mΩ)',
      range(10).map((i) => '测点 ' + i),
    );
  } else if (k === 'pv' || k === 'inv') {
    grid(
      k,
      k === 'pv' ? '组串电气测量' : '逆变器直流侧测量',
      '回路|开路电压 (V)|电流 (A)|正对地 (MΩ)|负对地 (MΩ)|极性',
      range(10).map((i) => '回路 ' + i),
    );
    list('safety', '并网保护检查', ['绝缘监测', '防孤岛', '过欠压', '过欠频', '急停及联锁']);
  } else {
    ir();
    if (['react', 'motor', 'gen', 'bus'].includes(k))
      tri('res', '直流电阻', [
        ['r', '实测 (mΩ)'],
        ['ref', '出厂 (mΩ)'],
      ]);
    if (['cap', 'react', 'bush', 'ins'].includes(k)) loss();
    if (k === 'cap')
      tri('capacitance', '电容量与放电', [
        ['uf', '电容量 (μF)'],
        ['dis', '放电时间 (s)'],
      ]);
    if (k === 'react')
      tri('reactance', '电抗值', [
        ['xl', '电抗 (Ω)'],
        ['ind', '电感 (mH)'],
      ]);
    if (k === 'motor' || k === 'gen')
      tri('rotate', '旋转电机试验', [
        ['stator', '定子绝缘 (MΩ)'],
        ['rotor', '转子绝缘 (MΩ)'],
        ['load', '空载电流 (A)'],
        ['vib', '振动 (μm)'],
      ]);
    if (k === 'bus') loop();
    pd();
  }
  if (k==='box') loop();
  if (['box','rmu'].includes(k)) phaseTiming();
  if (['vcb','sf','load','iso','gis','box','rmu'].includes(k)) {
    group('wholeTime','整机分合闸时间与同期性',['测量项目','原始读数 (ms)'],[
      ['整机合闸时间','wholeClose'],['整机分闸时间','wholeOpen'],
      ['合闸同期差','wholeCloseDiff'],['分闸同期差','wholeOpenDiff'],
      ['同期性（未注明分合）','wholeUnknownDiff'],
    ],'按原始记录填写。未区分分合闸的同期性只填最后一项，不能推算各相时间。');
  }
  if (!specialist[k]) extensionGroups(r, out);
  list('visual', '外观与红外测温', ['外观、接线与接地', '红外测温及异常点', '附件及标识']);
  r.extra.forEach((x, i) => grid('extra' + i, x.title, '测点|实测值|单位|下限|上限|依据 / 备注', x.points));
  // Carry the scope with the group. Do not renumber or hide existing readings.
  if(k==='ct'||k==='pt'){
    for(const g of out)g.phaseScope=ctptScope(v);
  }else if(k==='moa'){
    for(const g of out)if(moaPhaseGroups.includes(g.id))g.phaseScope=moaScope(v);
  }
  return out;
}
// Row and column indices include the label column. Never infer a reference
// from user-entered text such as a terminal name or custom measurement point.
const referenceLabels = { factory: '出厂值', previous: '上次值' };
const useReference = (v, kind) => v['omit_' + kind] !== '1';
function referenceFields(r, id) {
  const gb = r.v.nature === '交接试验';
  switch (id) {
    case 'dc':
      return {
        factory: { cols: gb ? [1, 4, 5] : [1] },
        previous: { cols: gb ? [2] : [2, 4, 5] },
      };
    case 'w':
      return r.type === 'ct' ? { factory: { cols: [1] } } : {};
    case 'hv':
      return gb ? { factory: { rows: [1, 3] } } : {};
    case 'res':
      if (['ct', 'pt'].includes(r.type)) return {};
      return { factory: { rows: [1] } };
    case 'loop':
      return { factory: { rows: [1] } };
    case 'loss':
      return { factory: { rows: [2, 3] } };
    case 'withstand':
      return { factory: { cols: [3] } };
    case 'z':
      return { factory: { cols: [1] } };
    case 'coil':
    case 'acbR':
      return { factory: { cols: [2] } };
    case 'secondaryCompare':
      return { factory: { cols: [1, 2, 3] } };
    case 'absorb':
      return { previous: { cols: [6] } };
    case 'excitation':
    case 'arcR':
      return { previous: { cols: [3] } };
    case 'oilLab':
      return { previous: { cols: [2] } };
    case 'emptyLoss':
      return { previous: { rows: [1] }, factory: { rows: [2] } };
    case 'oilGas':
      return { previous: { rows: [1, 3] } };
    case 'capacityRun':
      return { previous: { rows: [1] } };
    default:
      return {};
  }
}
function recordView(r) {
  const raw = groups(r).filter((g) => r.on.includes(g.id));
  const v = { ...r.v };
  if (!useReference(v, 'factory')) delete v.tempF;
  if (!useReference(v, 'previous')) delete v.tempP;
  const visible = raw.map((g) => {
    const hiddenRows = new Set(), hiddenCols = new Set();
    for (const [kind, spec] of Object.entries(referenceFields(r, g.id))) {
      if (useReference(v, kind)) continue;
      for (const j of spec.cols || []) hiddenCols.add(j);
      for (const i of spec.rows || []) hiddenRows.add(i);
    }
    if (!hiddenRows.size && !hiddenCols.size) return g;
    const rows = [];
    g.rows.forEach((row, i) => {
      const cells = row.filter((key, j) => {
        if (!j || (!hiddenRows.has(i) && !hiddenCols.has(j))) return true;
        delete v[key];
        return false;
      });
      if (!hiddenRows.has(i)) rows.push(cells);
    });
    return { ...g, heads: g.heads.filter((_, j) => !hiddenCols.has(j)), rows };
  });
  // Formulas depend on original column positions. Mask the values, not the indices.
  return { v, raw, visible };
}
function active(r) {
  return recordView(r).visible;
}
function filled(v) {
  return v != null && String(v).trim() !== '';
}
function hasRow(v, row) {
  return row.slice(1).some((k) => !k.startsWith('=') && filled(v[k]));
}

const moaPhaseGroups=['ir','hv','counter'];
function ctptScope(v) {
  return choices.ctptPhases.includes(v.ctptPhases)?v.ctptPhases:'ABC';
}
function excludedPhase(g,row,j) {
  if(!g.phaseScope || g.phaseScope==='ABC')return '';
  let phase;
  if(['ratio','gas','ctStep'].includes(g.id))phase=row[0][0];
  else if(g.id==='knee')phase=row[0].slice(-1);
  else phase=/^([ABC])相/.exec(g.heads[j])?.[1];
  return phase && !g.phaseScope.includes(phase)?phase:'';
}
function moaScope(v) {
  return choices.moaPhases.includes(v.moaPhases)?v.moaPhases:'ABC';
}
// Reference fields by themselves are not evidence of a performed test.
function hasTestData(g,v) {
  return g.rows.some(row=>hasTestReading(g,row,v));
}
function hasTestReading(g,row,v) {
  return row.slice(1).some((key,j)=>{
    if (key.startsWith('=') || !recorded(v[key])) return false;
    if (g.id==='ir') return /^(body|base)[ABC]$/.test(key);
    if (g.id==='loop') return /^loop[ABC]$/.test(key);
    if (g.id==='dc') return key.startsWith('Rd_');
    if (g.id==='hv') return /^(u1|leak|u3)[ABC]$/.test(key);
    if (g.id==='sectionU') return j===1 || j===4;
    if (/出厂|厂家|初值|上次|下限|上限|额定变比|备注/.test(g.heads[j+1]))return false;
    if (g.heads.slice(1).every(h=>/^[ABC]相$/.test(h)) &&
        /出厂|厂家|初值|上次|下限|上限/.test(row[0]))return false;
    return true;
  });
}

// Structural edits must not silently remove measured cells or reassign an
// indexed value to a different transformer tap. Check unselected groups too.
function structuralConflict(r,patch) {
  const keys=r.type==='tr'?['connection','windings','tap']:['ct','pt'].includes(r.type)?['count']:[];
  if(!keys.some(k=>Object.hasOwn(patch,k) && patch[k]!==r.v[k]))return '';
  const next={...r,v:{...r.v,...patch}};
  if('tap' in patch)delete next.v.dcTap;
  // Appending an identical low-voltage winding only adds the Ⅰ suffix to
  // existing low-side rows. Never allow a change of side, tap or test circuit.
  const oldSides=parts(r.v), newSides=parts(next.v);
  const twin='windings' in patch && oldSides.length===2 && newSides.length===3 &&
    oldSides.every((p,i)=>p.code===newSides[i].code) && newSides[1].code===newSides[2].code;
  const destinations=new Map();
  for(const g of groups(next))for(const row of g.rows)
    for(const key of row.slice(1))destinations.set(key,row[0]);
  for(const g of groups(r))for(const row of g.rows)for(const key of row.slice(1)){
    if(key.startsWith('=') || !filled(r.v[key]) || r.v[key].trim()==='/')continue;
    const destination=destinations.get(key);
    if(twin && destination===row[0].replace('低压侧','低压侧Ⅰ'))continue;
    if(!destinations.has(key) || (r.type==='tr' && destination!==row[0]))
      return g.title+' · '+row[0]+' 已有数据。请先核对原记录，或另建试验。';
  }
  return '';
}
// Old backups may already contain values left out of the current layout.
function unmappedReadings(r) {
  if(!['ct','pt','tr'].includes(r.type))return [];
  const known=new Set(groups(r).flatMap(g=>g.rows.flatMap(row=>row.slice(1))));
  const pattern=r.type==='tr'?/^(?:Rd_|trRatio\d+_|withstand\d+_|absorb\d+_)/:
    /^(?:w\d+(?:[ABC][01]|testU|[uft])$|(?:in|out|actual|res|pol|excite)\d+_\d+$)/;
  return Object.keys(r.v).filter(key=>pattern.test(key) && !known.has(key) &&
    filled(r.v[key]) && r.v[key].trim()!=='/');
}
