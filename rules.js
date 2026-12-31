'use strict';
// Convert only the keypad's full-width characters. NFKC would also turn
// superscripts and circled numbers into ordinary digits. Keep the source intact.
function numberText(value) {
  return String(value ?? '').trim().replace(/[０-９＋－．＝＜＞]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
    .replace(/−/g,'-').replace(/≥/g,'>=').replace(/≤/g,'<=');
}
function numeric(value) {
  const text=numberText(value);
  return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) && Number.isFinite(+text) ? +text : null;
}
function meterReading(raw) {
  const text=numberText(raw), op=text.match(/^(?:>=|<=|<|>)/)?.[0] || '';
  const value=numeric(text.slice(op.length));
  return value===null ? null : {op,value};
}
const trimNum = (n, d = 3) => (Number.isFinite(n) ? String(+n.toFixed(d)) : '');
const pct = (x, y) => (x / y - 1) * 100;
function validDay(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value||'') && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0,10)===value;
}
const recorded=value=>filled(value) && !/^[／/]$/.test(value.trim());
function signatureChecks(v) {
  const errors=[];
  if(!validDay(v.date))errors.push(['date','填写有效试验日期']);
  if(!recorded(v.review))errors.push(['review','填写审核人员']);
  if(!validDay(v.reviewDate))errors.push(['reviewDate','填写有效审核日期']);
  else if(validDay(v.date) && v.reviewDate<v.date)errors.push(['reviewDate','审核日期不能早于试验日期']);
  return errors;
}
// Positive recognition is intentionally narrow. Do not treat "未发生击穿"
// as "击穿", or accept a failure simply because it also contains "合格".
// “未放电” indicates a missing action. “未见放电” negates a defect.
// Do not consume the start of a separate result such as “无异常，放电正常”.
const defectTerm='(?:击穿|闪络|异常(?!放电)|放电(?!正常|合格|通过|成功|符合要求|声)|(?:绝缘)?损坏)';
const negatedDefects=new RegExp('(?:无|不存在|未见(?:有|存在)?|未伴随|未发生|未出现|未(?!放电))'+
  '(?:(?:局部|沿面|火花|电晕|异常)有?放电(?:声)?|放电声|'+defectTerm+')(?:(?:、|,|和|及|或)'+defectTerm+')*(?:现象)?','g');
const testPrefix=/^(?:(?:交流|工频|直流)?耐压(?:试验)?|试验|\d+(?:\.\d+)?(?:kV|V|千伏|分钟|分|秒|min|s|h))+:?/i;
function outcome(value) {
  const text=String(value||'').normalize('NFKC').replace(/\s/g,'').replace(/[。.、,]+$/,'');
  if(!text || text==='/')return 'missing';
  // Check the entire result for residual defects before accepting any clause.
  const rest=text.replace(negatedDefects,'无缺陷');
  if(/不合格|未合格|未通过|不通过|不符合|未符合|不满足|未满足|不成功|未成功|不正常|击穿|闪络|失败|异常|损坏|不一致|拒动|误动|^否$|FAIL/i.test(rest) ||
     /(?:(?:局部|沿面|火花|电晕)有?|发生|出现|存在|伴随|未)放电|放电声/.test(rest))return 'fail';
  if(/未试验|未进行|未做|未测(?:试|量)?$|未完成|待复核|待确认|待测|待试验|未检(?:查|验)?$|未验证|未执行|未开展|未判定|待定/.test(rest))return 'pending';
  const parts=rest.replace(/\(([^()]+)\)/g,',$1,').split(/[,、;。及和]+/);
  let confirmed=false;
  for(const part of parts){
    const result=part.replace(testPrefix,'');
    if(!result)continue; // Conditions alone never confirm a successful test.
    if(!/^(?:(?:运行|(?:充|自)?放电)?(?:合格|通过|正常|成功|符合要求)|(?:无缺陷)+|OK|PASS)$/i.test(result))return 'unknown';
    confirmed=true;
  }
  return confirmed?'pass':'unknown';
}
// Map only the voltage, frequency and duration belonging to this result.
// A resistance measurement alone does not imply a withstand test.
const withstandPhases = {
  ac: ['result','volt','freq','time'],
  freq: ['result','testU'],
  sheath: ['coverOk','coverU','coverT'],
  basic: ['acOk','acU','acF','acT'],
};
function withstandInputs(id,row,key) {
  const spec=withstandPhases[id];
  if(spec && key===spec[0]+key.slice(-1))return spec.slice(1).map(prefix=>prefix+key.slice(-1));
  // Both switchgear grids end in voltage, duration and result.
  if((id==='break'||id==='ringIR') && key===row[row.length-1])return row.slice(-3,-1);
}
// Both sides must use the same unit system. More complex/multi-ratio
// nameplates are left for review rather than guessed from a partial match.
function nominalRatio(value,type) {
  const text=String(value||'').normalize('NFKC').replace(/\s/g,'').toUpperCase();
  const pair=text.match(/^(\d+(?:\.\d+)?)(KV|V|A)?[/:](\d+(?:\.\d+)?)(KV|V|A)?$/);
  if(!pair)return numeric(text)>0?numeric(text):null;
  const [,a,ua,b,ub]=pair, units=type==='ct'?['A']:['KV','V'];
  if(!(a>0 && b>0) || [ua,ub].some(u=>u&&!units.includes(u)))return null;
  if(type==='pt' && Boolean(ua)!==Boolean(ub))return null;
  const scale=u=>u==='KV'?1000:1;
  const ratio=a*scale(ua)/(b*scale(ub));
  return Number.isFinite(ratio) && ratio>0?ratio:null;
}
// Entries are weakly held and never persisted. Check all nested fields,
// including tools and per-project overrides, even on direct edits/imports.
const inspectionCache=new WeakMap();
function inspect(r) {
  const snapshot=JSON.stringify(r);
  const hit=inspectionCache.get(r);
  if(hit?.snapshot===snapshot)return hit.result;
  const result=inspectRecord(r);
  inspectionCache.set(r,{snapshot,result});
  return result;
}
function inspectRecord(r) {
  const { v, raw: rows } = recordView(r),
    k = r.type,
    gb = v.nature === '交接试验',
    calc = {},
    items = [],
    byKey = {};
  const on = (id) => rows.some((g) => g.id === id),
    n = (id) => numeric(v[id]),
    yes = (id) => recorded(v[id]);
  const selected = voltageNumber(v.system);
  const outOfScope = selected>750 || (filled(v.system) && !selected);
  const u = outOfScope ? null : selected, rated = voltageNumber(v.kv);
  // Collect applicable limits alongside the checks. Never derive a requirement
  // from a pass/fail message or persist it on an editable record.
  const requirements = Object.create(null);
  function specify(key, text) {
    if (outOfScope || !choices.nature.includes(v.nature) || !text) return;
    const list=requirements[key] || (requirements[key]=[]);
    if (!list.includes(text)) list.push(text);
  }
  function emit(key, text, level = 'review', consistency = false) {
    if (outOfScope && !consistency) return;
    const obj = { key, text, level };
    items.push(obj);
    if (!byKey[key] || level === 'warn') byKey[key] = obj;
  }
  function limit(key, name, lo, hi, ref, strict = false) {
    if (!yes(key)) return;
    const unit = name.match(/\(([^()]+)\)$/)?.[1] ||
      (name.endsWith(' MΩ')?'MΩ':name.endsWith('动作次数')?'次':'');
    const bound = lo!=null && hi!=null && lo!==0 ? lo+'～'+hi :
      hi!=null && (lo===0 || lo==null) ? '≤'+hi : (strict?'>':'≥')+lo;
    const prefix = ref.includes('另核实厂家要求') ? '按出厂值核对 ' :
      /厂家|录入/.test(ref) ? '录入限值 ' : ref.includes('注意值')?'注意值 ':
      ref.includes('一般值')?'一般值 ':ref.includes('推荐值')?'推荐值 ':'';
    // Some rows cover several distinct quantities. Identify the constrained one.
    const quantity = key.startsWith('coil') ? (key.endsWith('_0')?'绝缘 ':'直阻 ') :
      key.startsWith('core')?'接地电流 ':key.startsWith('absorb')?'R60 ':
      key.startsWith('x_oilGas')?'乙炔 ':key.startsWith('x_acbR')?'接触电阻 ':'';
    const product=ref.includes('同时核实产品条件') ? (u===750?' 且符合产品条件':' 或按产品条件') : '';
    if (!/^w\d+[ABC][01]$/.test(key) || numeric(conditionValue(r,'w',meterKey(r,'w',key)))===2500)
      specify(key,quantity+prefix+bound+(unit==='%'?'%':unit?' '+unit:'')+product);
    const reading=meterReading(v[key]);
    const {value,op}=reading || {},
      min = lo ?? -Infinity,
      max = hi ?? Infinity;
    const lower = op?.startsWith('>'),
      upper = op?.startsWith('<');
    const fail = lower
      ? value > max || (op === '>' && value === max)
      : upper
        ? value < min || (value === min && (op === '<' || strict))
        : value < min || (strict && value === min) || value > max;
    const ok = lower
      ? max === Infinity && (value > min || (value === min && (!strict || op === '>')))
      : upper
        ? min === -Infinity && value <= max
        : true;
    const target = (lo != null ? (strict ? '>' : '≥') + lo : '') + (hi != null ? ' ≤' + hi : '');
    emit(
      key,
      `${name} ${v[key]}，要求 ${target} · ${ref}`,
      !reading ? 'review' : fail ? 'warn' : ok ? 'ok' : 'review',
    );
  }
  function compare(key, name, meas, ref, bound, source) {
    if (meas === null || !(ref > 0)) {
      emit(key, name + '缺少可比的数值或基准 · ' + source);
      return;
    }
    const d = pct(meas, ref);
    emit(
      key,
      name + '变化 ' + trimNum(d, 4) + '%，允许 ±' + bound + '% · ' + source,
      Math.abs(d) > bound + 1e-9 ? 'warn' : 'ok',
    );
  }
  if (on('w') && k !== 'box') {
    const ct = k === 'ct',
      sf = ct && v.medium === 'SF₆',
      cast = ct ? v.medium === '浇注式' : v.ptMedium === '电磁式（固态绝缘）';
    const meterNotices=new Map();
    for (const row of rows.find((g) => g.id === 'w').rows) {
      for (const key of row.slice(4,10))
        if (yes(key)) {
          let name =
            row[0].split(' 对 ')[0] +
            ' ' +
            key.slice(-2, -1) +
            '相' +
            (key.endsWith('0') ? '试前' : '试后') +
            ' MΩ';
          const meter=conditionValue(r,'w',meterKey(r,'w',key));
          if(filled(meter) && numeric(meter)!==2500){
            const voltage=numeric(meter)??meter;
            if(!meterNotices.has(voltage)){
              emit(key,'使用 '+voltage+' V 兆欧表的绕组绝缘读数不套用 2500 V 限值，请人工复核。');
              meterNotices.set(voltage,byKey[key]);
            }else if(meterNotices.get(voltage))byKey[key]={...meterNotices.get(voltage),key};
            continue;
          }
          if (gb || cast || sf || (ct && v.medium==='油浸式'))
            limit(
              key,
              name,
              sf && !gb && key.startsWith('w0') ? 10000 : 1000,
              null,
              gb ? 'GB 10.0.3（推荐值）' : ct && v.medium==='油浸式' ? 'DL 表11' : sf ? 'DL 表12' : ct ? 'DL 表14' : 'DL 表18',
              sf && !gb,
            );
          else emit(key, name + '，需核实绝缘结构及相应条款');
        }
    }
    if (!filled(conditionValue(r,'w','megger'))) emit('megger', '核实兆欧表电压及适用条件，以上互感器参考值对应 2500 V。');
  }
  if (on('dc')) {
    const baseline=rows.find(g=>g.id==='dc').rows.some(row=>yes(row[2]));
    const compareDC = gb ? useReference(v,'factory') : baseline && useReference(v,'previous');
    const src = gb ? 'GB 8.0.4' : { 干式: 'DL 表6', 油浸式: 'DL 表5', 'SF₆': 'DL 表7' }[v.cooltype];
    for (const p of parts(v,true))
      for (const tap of p.taps) {
        const id = 'd_' + p.i + '_' + p.code + '_' + encodeURIComponent(tap) + '_',
          name = p.label + ' ' + tap,
          vals = [];
        for (let j = 0; j < 3; j++) {
          const base = id + j,
            key = 'R' + base,
            m = n(key),
            ref = n((gb ? 'F' : 'P') + base),
            t = n('tempR'),
            t0 = n(gb ? 'tempF' : 'tempP'),
            T = { 铜: 235, 铝: 225 }[v.metal];
          if (!yes(key)) continue;
          if (!(m > 0)) {
            emit(key, name + ' 直阻应为正数，核对单位与读数');
            continue;
          }
          vals.push(m);
          if (!compareDC) continue;
          if (t !== null && t0 !== null && T && T + t > 0 && T + t0 > 0) {
            const adj = (m * (T + t0)) / (T + t);
            calc['=T' + base] = trimNum(adj, 6);
            if (ref > 0) {
              calc['=E' + base] = trimNum(pct(adj, ref));
              if (src) compare(key, name + ' ' + ABC[j] + ' 相', adj, ref, 2, src);
            } else emit(key, name + ' ' + ABC[j] + ' 相缺少' + (gb ? '出厂' : '上次') + '电阻');
          } else emit(key, name + ' ' + ABC[j] + ' 相缺少绕组温度或材质，未作同温比较');
        }
        const bound = (n('kva') > 1600 ? 1 : 2) * (p.neutral ? 2 : 1);
        const applicable=src && n('kva')>0 && v.phase!=='单相';
        if (applicable) for (let j=0;j<3;j++)
          specify('=D'+id+j,(p.neutral?'相间':'线间')+' ≤'+bound+'%');
        if (vals.length === 3) {
          const diff = ((Math.max(...vals) - Math.min(...vals)) * 300) / vals.reduce((a, b) => a + b, 0);
          for (let j = 0; j < 3; j++) calc['=D' + id + j] = trimNum(diff);
          if (applicable)
            emit(
              'R' + id + '0',
              name +
                ' ' +
                (p.neutral ? '相' : '线') +
                '间差 ' +
                trimNum(diff, 4) +
                '%，要求 ≤' +
                bound +
                '% · ' +
                src +
                '（结构例外需复核）',
              diff > bound + 1e-9 ? 'warn' : 'ok',
            );
          else emit('kva', name + ' 核实容量和变压器类型后判断相间差');
        } else if (vals.length) emit('R' + id + '0', name + ' 缺少三相完整读数');
      }
  }
  if (on('absorb'))
    parts(v).forEach((p, i) => {
      const id = 'absorb' + i + '_',
        a = n(id + 0),
        b = n(id + 1),
        c = n(id + 2),
        ref = n(id + 5);
      if (a > 0 && b > 0) calc[id + 3] = trimNum(b / a);
      if (b > 0 && c > 0) calc[id + 4] = trimNum(c / b);
      if (!gb && v.cooltype === '干式' && ref > 0)
        limit(id + 1, p.label + ' R60s (MΩ)', +trimNum(ref * 0.7, 8), null, 'DL 表6，同温上次值的 70%');
    });
  if (!gb && on('core') && ['油浸式', 'SF₆'].includes(v.cooltype))
    for (let i = 1; i <= 2; i++) limit('core' + i + '_1', '铁心或夹件接地电流 (mA)', 0, 100, 'DL 表5、表7');
  // Consistency checks are independent of equipment acceptance limits.
  const issues = [], required = [];
  // Conditions needed before signing off a passing result. Drafts stay exportable.
  const requireForPass = msg => { if(!required.includes(msg)) required.push(msg); };
  function issue(key, text, level = 'review') {
    if (outOfScope && key!=='system') return;
    emit(key, text, level, true);
    issues.push(text);
  }
  const unmapped=unmappedReadings(r);
  if(unmapped.length){
    const msg='有 '+unmapped.length+' 个数据未对应当前铭牌，请恢复绕组、接线或档位后核对';
    issue(k==='tr'?'tap':'count',msg,'warn');
    requireForPass(msg);
  }
  // The CT factory voltage is optional reference data. The separate freq
  // table is per phase and cannot supply a per-winding measured voltage.
  for(const g of rows){
    if(g.id!=='w' && !(k==='tr' && g.id==='withstand'))continue;
    for(const row of g.rows){
      const inputs=g.id==='withstand'?row.slice(4,7):k==='ct'?[row[10],row[2],row[3]]:row.slice(1,4);
      if(!inputs.some(yes))continue;
      const missing=inputs.filter(key=>!(n(key)>0));
      if(!missing.length)continue;
      const msg=row[0]+' · '+missing.map(key=>g.heads[row.indexOf(key)]).join('、')+'须填写有效正数';
      issue(missing[0],msg);
      requireForPass(msg);
    }
  }
  for(const g of rows){
    if(!g.phaseScope || g.phaseScope==='ABC')continue;
    const conflicts=new Set();
    for(const row of g.rows)for(const [j,key] of row.entries()){
      if(!j || key.startsWith('=') || !yes(key))continue;
      const phase=excludedPhase(g,row,j);
      if(!phase || conflicts.has(phase))continue;
      if(g.id==='hv' && !/^(u1|leak|u3|ripple)[ABC]$/.test(key))continue;
      if(g.id==='ir' && !/^(body|base)[ABC]$/.test(key))continue;
      if(g.id==='loss' && /^(tan0|cap0)/.test(key))continue;
      conflicts.add(phase);
      const msg=g.title+' · '+phase+'相已有实测，请核对本次试验相别';
      issue(key,msg);
      requireForPass(msg);
    }
  }
  if (on('ratio')) {
    let complexRatio=false;
    const group=rows.find(g=>g.id==='ratio');
    for (const row of group.rows) {
      if(excludedPhase(group,row,4))continue;
      const [pos,ref,input,output,actual]=row;
      const plateValue=v[ratioPlateKey(ref)]?.trim(), legacy=v[ref.slice(1)]?.trim();
      calc[ref]=legacy || plateValue || '';
      if (legacy && plateValue && legacy!==plateValue)
        issue(ref,pos+' 原填额定变比 '+legacy+' 与铭牌 '+plateValue+' 不同，请核对。');
      if (![input,output,actual].some(yes)) {
        requireForPass('补全各相、各绕组的实测变比或一次和二次读数');
        continue;
      }
      if (!filled(calc[ref])) issue(ref,pos+' 请在铭牌中填写对应绕组的额定变比。');
      if (n(input)>0 && n(output)>0) {
        calc[actual]=trimNum(n(input)/n(output),5);
        if (yes(actual) && n(actual)!==numeric(calc[actual]))
          issue(actual,pos+' 仪器示值与一次÷二次计算值 '+calc[actual]+' 不同，请核对精度和单位。');
      } else if (yes(input) || yes(output)) {
        issue(n(input)>0?output:input,pos+' 一次和二次实测值应成对填写且大于零。');
      }
      if (yes(actual) && !(n(actual)>0)) issue(actual,pos+' 实测变比请填正数，例如 60。');
      const measured=n(input)>0 && n(output)>0?n(input)/n(output):null;
      if (((yes(input)||yes(output)) && !(measured>0 && Number.isFinite(measured))) ||
          (yes(actual) && !(n(actual)>0)))requireForPass('核对变比正数及成对的实测值');
      const ratedRatio=nominalRatio(plateValue||legacy,k);
      if(!ratedRatio){
        if(!recorded(calc[ref]))requireForPass('填写对应绕组的额定变比');
        else if(!complexRatio){
          issue(actual,'额定变比含单侧单位、多档或复杂写法，请逐绕组对照铭牌人工复核。');
          complexRatio=true;
        }
      }else{
        // A factor of two is a transcription check, not an accuracy-class limit.
        for(const [key,value] of [[actual,n(actual)],[input,measured]]){
          if(value>0 && (value>=2*ratedRatio || value<=ratedRatio/2))
            issue(key,pos+' 实测变比 '+trimNum(value,5)+' 与铭牌折算值 '+trimNum(ratedRatio,5)+
              ' 相差至少两倍，请核对小数点、单位和分接。此项为录入检查。','warn');
        }
      }
    }
  }
  // Never substitute the system class for the nameplate rating or test voltage.
  const voltageNotes = [];
  const note = s=>voltageNotes.push(s);
  if (outOfScope) {
    const msg='系统电压无效或超出两份标准的 750 kV 交流适用范围，请另行核对依据。';
    issue('system',msg,'warn');
    note(msg);
  }
  if (k==='tr' && on('dc')) note('绕组直阻的相间差按容量及绕组接法核对，不能仅凭电压等级选限值。');
  const isSwitch=['vcb','iso','sf','load','rmu','gis','box'].includes(k);
  const switchPair={3:3.6,6:7.2,10:12,20:24,35:40.5,66:72.5,110:126,220:252,330:363,500:550,750:800}[u];
  if (isSwitch && switchPair) {
    note('系统 '+u+' kV，常见设备额定电压 '+switchPair+' kV。核查以实际铭牌为准。');
    if(rated && rated!==switchPair)issue('kv','系统 '+u+' kV 与铭牌 '+rated+' kV 不属于常见配对，请核实设备及安装位置。');
  }
  if (k==='moa' && gb && on('ir')) {
    note(u ? 'GB 50150 第 20.0.3 条 · '+u+' kV 本体绝缘 ≥'+(u<1?2:u<=35?1000:2500)+' MΩ，兆欧表 '+(u<1?500:u<=35?2500:5000)+' V。'
      : '请填系统电压等级，才能选择避雷器本体绝缘下限。');
  }
  if (gb && on('rod') && ['iso','load'].includes(k)) {
    const band = [[3.6,12,1200],[24,40.5,3000],[72.5,252,6000],[363,800,10000]]
      .find(([a,b])=>rated>=a && rated<=b);
    note(band ? 'GB 50150 表 14.0.2 · 额定 '+rated+' kV，有机传动杆常温绝缘 ≥'+band[2]+' MΩ。'
      : 'GB 50150 表 14.0.2 需填写表内的设备额定电压，不能用系统电压代替。');
    for(const c of ABC) if(yes('rod'+c)){
      if (band) limit('rod'+c,c+'相 有机传动杆常温绝缘 (MΩ)',band[2],null,'GB 表14.0.2，额定 '+rated+' kV');
      else issue('rod'+c,c+'相 传动杆缺少表内额定电压，请复核 GB 表14.0.2。');
    }
  }
  if (gb && k==='vcb' && on('timing')) {
    note('GB 50150 第 11.0.5 条 · 按额定电压核查合闸弹跳。40.5 kV 以下 ≤2 ms，40.5 kV 及以上 ≤3 ms。10 kV 大电流例外需核实产品文件。');
  }
  if (['ct','pt'].includes(k) && on('loss') && gb) {
    const oil = k==='ct' ? v.medium==='油浸式' : v.ptMedium==='电磁式（油浸）';
    // Accept the nominal class and its equipment maximum, never the system
    // voltage in place of a missing nameplate. No overall PT limit at 330+.
    const band=[
      [[35,40.5],2.5,3],
      [[66,72.5,110,126],.8,2.5],
      [[220,252],.6,2.5],
      [[330,363,500,550,750,800],.5,null],
    ].find(([ratings])=>ratings.includes(rated));
    const max=oil && band?.[k==='ct'?1:2];
    const applies=max && n('lossTemp')===20 && n('lossVoltage')===10;
    const ref='GB 表10.0.4，油浸式'+(k==='ct'?'电流互感器绕组':'电压互感器整体');
    note(applies ? ref+'，额定 '+rated+' kV，20℃、10 kV 测量时 tanδ ≤'+max+'%。'
      : 'GB 表10.0.4 · 核对油浸结构、额定电压、20℃及 10 kV 测量条件。未满足时不套用表值。');
    for(const c of ABC) if(yes('tan'+c)){
      if(applies)limit('tan'+c,c+'相 tanδ (%)',0,max,ref+'，额定 '+rated+' kV');
      else issue('tan'+c,c+'相 介损测量条件不全或超出已核对范围，需人工复核 GB 表10.0.4。');
    }
  }
  if (k==='tr' && on('absorb') && v.cooltype==='油浸式') {
    const ref=gb?'GB 8.0.10':'DL 表5 第7项';
    const kva=n('kva');
    const enabled=u>=35 && kva>=4000;
    const pi=u>=220 || kva>=120000;
    note(ref+' · 吸收比按 ≥35 kV 且 ≥4000 kVA 核对，极化指数按 ≥220 kV 或 ≥120 MVA 核对。仅自动比较油温 20℃ 的读数，仍须与出厂值对照。');
    for(const [name,r15,r60,r600,ar,pol] of rows.find(g=>g.id==='absorb').rows){
      if (![r15,r60,r600].some(yes)) continue;
      if (!u || !(kva>0)) {issue(r60,name+' 请补全高压侧等级和容量。');continue;}
      for (const [enabledHere,den,num,key,label,bound,exception] of [
        [enabled,r15,r60,ar,'吸收比',1.3,3000],[pi,r60,r600,pol,'极化指数',1.5,10000]
      ]) {
        if (!enabledHere) continue;
        if (n('absTemp')!==20 || !(n(r60)>0)) {issue(r60,name+' '+label+' 需核实油温、R60 和折算条件 · '+ref);continue;}
        if(n(r60)>exception){emit(r60,name+' R60(20℃) >'+exception+' MΩ，'+label+'可不作考核 · '+ref);continue;}
        if(!(n(den)>0 && n(num)>0)){issue(num,name+' 缺少计算'+label+'的有效读数 · '+ref);continue;}
        specify(key,label+' ≥'+bound);
        emit(key,name+' '+label+' '+trimNum(n(num)/n(den),6)+'，要求 ≥'+bound+' · '+ref,n(num)/n(den)<bound?'warn':'ok');
      }
    }
  }
  if (['tr','oilTest'].includes(k) && (on('oilBreak') || on('oilLab') || on('oilGas'))) {
    const running=v.oilStage==='变压器运行油', before=v.oilStage==='变压器投运前油';
    const valid=(k==='oilTest'||v.cooltype==='油浸式') && (gb?before:running||before);
    const idx = [[0,35],[66,220],[330,330],[500,500],[750,750]]
      .findIndex(([lo,hi])=>u!==null && u>=lo && u<=hi);
    const breakdown=valid && idx>=0 ? (gb?[35,40,50,60,70]:running?[35,40,50,55,65]:[40,45,55,65,70])[idx] : null;
    const water=valid && u ? (u<=110 ? (running?35:20) : u===220 ? (running?25:15) :
      u>=330 && u<=750 ? (running?15:10) : null) : null;
    const ref=(gb?'GB 表19.0.1':'DL 表48')+' · '+(v.oilStage||'油样状态未填')+' · '+voltageText(r);
    if (on('oilBreak')) {
      const electrode=v.oilElectrode==='GB/T 507 平板电极' || (!gb && v.oilElectrode==='GB/T 507 其他电极');
      const applicable=breakdown && electrode;
      const missing = [];
      if (!u) missing.push('所属设备电压等级');
      else if (idx<0) missing.push('表内电压档');
      if (k==='tr' && !v.cooltype) missing.push('变压器类型');
      if (!v.oilStage) missing.push('油样状态');
      if (!v.oilElectrode) missing.push('试验电极');
      if (missing.length) note('击穿电压缺少'+missing.join('、')+'，可先记录读数。');
      note(applicable ? ref+'，六次击穿电压算术均值 ≥'+breakdown+' kV。'
        : '击穿电压请核对所属设备等级、变压器油状态及 GB/T 507 试验电极。GB 表19.0.1 仅按投运前平板电极比较。');
      for(const [label,...keys] of rows.find(g=>g.id==='oilBreak').rows) {
        const values=keys.slice(0,6).map(n);
        if (!keys.slice(0,6).some(yes))continue;
        if (applicable) specify(keys[6],'均值 ≥'+breakdown+' kV');
        if (missing.length) requireForPass('请补全'+missing.join('、'));
        if (!values.every(x=>x>0)) requireForPass(label+'需六次有效的击穿电压读数');
        if (!applicable)issue(keys[6],label+' 未匹配击穿电压判据，请核对电压、油样和电极。');
        else if (values.every(x=>x>0)) {
          const mean=values.reduce((a,b)=>a+b,0)/6;
          emit(keys[6],label+' 击穿均值 '+trimNum(mean,6)+' kV，要求 ≥'+breakdown+' kV · '+ref,mean+1e-10<breakdown?'warn':'ok');
        }
      }
    }
    if (on('oilLab')) {
      const key='x_oilLab_1_0';
      note(water ? ref+'，水分 ≤'+water+' mg/L。':'水分需核对油样状态和所属设备等级，不能跨电压档套用。');
      if (yes(key)) {
        if(water)limit(key,'变压器油水分 (mg/L)',0,water,ref);
        else issue(key,'油样状态或电压等级未匹配水分判据。');
      }
    }
    if (on('oilGas') && !gb && running && valid && u>=35 && u<=750 && (u<=220 || u>=330)) {
      const key='x_oilGas_0_4', max=u<=220?5:1;
      note('DL 表5 第2项 · 运行中变压器本体油乙炔超过 '+max+' μL/L 应引起注意，需结合历次数据和产气速率分析。');
      if(yes(key))limit(key,'本体油乙炔 (μL/L)',0,max,'DL 表5 注意值，'+voltageText(r));
    }
  }
  if(k==='cable' && on('ac')){
    if(!choices.insType.includes(v.insType))requireForPass('补全电缆绝缘类型');
    else if(!['橡塑','挤包橡塑'].includes(v.insType)){
      issue('insType','本绝缘类型无自动耐压判据，请按适用方案复核。');
      if(!yes('basis'))requireForPass('补充该绝缘类型的交流耐压试验依据');
    }
    if(!u || !yes('rating'))requireForPass('核对电缆系统电压和铭牌 U₀/U');
  }
  const vlf=k==='cable' && on('ac') ? ABC.filter(c=>n('freq'+c)===0.1) : [];
  if(vlf.length){
    note('0.1 Hz 超低频耐压需另核专项依据，不适用 20～300 Hz 对照值。');
    if(!yes('basis') || /^(?:DL\/?T596(?:-2021)?|GB50150(?:-2016)?)$/i.test(v.basis.replace(/\s/g,'')))
      requireForPass('补充超低频耐压试验依据');
    for(const c of vlf){
      issue('freq'+c,c+'相 0.1 Hz 超低频耐压，请按专项依据复核方法、电压、时间和结果。');
      if(!(n('volt'+c)>0 && n('time'+c)>0 && yes('result'+c)))requireForPass('补全超低频耐压电压、时间及结果');
    }
  }
  if(k==='cable' && ['橡塑','挤包橡塑'].includes(v.insType)) {
    const rating=String(v.rating||'').normalize('NFKC').replace(/\s/g,'').replace(/kV$/i,'').match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    const U0=Number(rating?.[1]), U=Number(rating?.[2]);
    // Only evaluate recognized nameplate pairs. A plausible-looking ratio is not enough.
    const supported=['0.6/1','1.8/3','3.6/6','6/6','6/10','8.7/10','8.7/15','12/20','18/20','18/30',
      '21/35','26/35','36/66','64/110','127/220','190/330','290/500'];
    const pair=U0+'/'+U;
    const lv=u && u<=1;
    const lvRating=lv && pair==='0.6/1';
    // These are comparison cases, not approval of an insulation selection.
    const higherRated=({6:'6/10',10:'8.7/15',20:'18/30'})[u]===pair;
    const match=rating && (U===u || higherRated || lvRating) && supported.includes(pair);
    if(higherRated)issue('rating',u+' kV 系统使用 '+pair+' kV 电缆，按铭牌 U₀ 对照，请复核接地方式和绝缘选型适用性。');
    else if(rating && u && !match)issue('rating','电缆铭牌 U 为 '+U+' kV，系统为 '+u+' kV，请核实适用档位。');
    if(lv && (on('main') || on('ac'))){
      const msg='低压电缆请核对用途、试验依据和仪表条件，可使用“低压电缆”模板。'+
        (!gb && lvRating?'DL 表42 提及 0.6/1 kV 电缆，主绝缘一般值的适用性须人工复核。':'');
      note(msg);
      issue('rating',msg);
    }
    if (!gb && on('main')) {
      const general=u>=3 && u<=35;
      if(general)note('DL 表42 · 3～35 kV 橡塑电缆，主绝缘一般不小于 1000 MΩ。');
      else if (u>=66) note('DL 表43 · 66 kV 及以上挤包绝缘电缆需与上次比较，未套用 1000 MΩ。');
      else if(!lv)note('请核对系统电压等级及绝缘类型，未匹配电缆主绝缘判据。');
      for(const c of ABC)for(const prefix of ['pre','post']) {
        const key=prefix+c;
        if(!yes(key))continue;
        if(general)limit(key,c+'相 主绝缘 (MΩ)',1000,null,'DL 表42，一般值，'+voltageText(r));
        else if(lv){
          const raw=meterReading(v[key]);
          if(raw && raw.value<=0 && !raw.op.startsWith('>'))emit(key,c+'相 主绝缘阻值须为正数。','warn');
          else emit(key,c+'相 低压电缆主绝缘请按现场适用依据人工复核。');
        }
        else if(u>=66)emit(key,c+'相 主绝缘按 DL 表43 与上次比较，需确认挤包绝缘及变化情况。');
        else issue(key,c+'相 主绝缘请核对系统电压和适用表。');
      }
    }
    if(on('ac')) {
      // Compare recorded values only. Do not fill in any test settings.
      const low=U<=30 && U0<=18;
      const manualLV=lvRating && u<1;
      const multiple= !match || manualLV ? [] : gb ?
        (low || ['21/35','26/35','36/66','64/110'].includes(pair) ? [2] :
          ({'127/220':[1.7,1.4],'190/330':[1.7,1.3],'290/500':[1.7,1.1]}[pair]||[])) :
        u<=35 ? [1.7] : v.insType!=='挤包橡塑' ? [] : [66,110].includes(u) ? [1.6] : [220,330,500].includes(u) ? [1.36] : [];
      const duration=gb && low?[15,60]:[60];
      const ref=gb?'GB 表17.0.5':u<=35?'DL 表42':'DL 表43';
      const values=multiple.map(m=>+trimNum(m*U0,8));
      if(!match)requireForPass('核对电缆铭牌 U₀/U 和系统电压的匹配关系');
      const rounded=[];
      if(!manualLV && (!vlf.length || ABC.some(c=>!vlf.includes(c) && yes('freq'+c))))note(values.length ? ref+' · 交流耐压记录对照 '+pair+' kV，'+multiple.join(' 或 ')+' 倍 U₀，'+duration.join(' 或 ')+' min，20～300 Hz。仅复核记录，具体方案需另行确认。'
        : '核实电缆 U₀/U 与系统电压。66 kV 及以上预试须确认挤包橡塑结构。未匹配时请人工复核。');
      for (const c of ABC) {
        if(!['volt','time','freq'].some(p=>yes(p+c)))continue;
        if(vlf.includes(c) || manualLV)continue;
        if(!values.length){issue('volt'+c,c+'相 交流耐压未匹配 U₀/U、系统等级及标准条款。');continue;}
        for (const [p,name,allowed,unit] of [['volt','电压',values,'kV'],['time','时间',duration,'min']]){
          if (yes(p+c)) specify(p+c,allowed.join(' 或 ')+' '+unit);
          const val=n(p+c);
          const same=val!==null && allowed.some(a=>Math.abs(a-val)<1e-8);
          const message=c+'相 '+name+' '+(v[p+c]||'未填')+'，表列 '+allowed.join(' 或 ')+' '+unit+' · '+ref;
          if(same)emit(p+c,message,'ok');
          else if(p==='volt' && !gb && u===10 && U0===8.7 && allowed[0]===14.79 && numberText(v[p+c])==='14.8')
            rounded.push(c);
          else issue(p+c,message+'，核对试验方案。');
        }
        if(yes('freq'+c))limit('freq'+c,c+'相 频率 (Hz)',20,300,ref);
        else issue('freq'+c,c+'相 未记录频率，请核对 '+ref+' 的适用范围。');
      }
      if(rounded.length)issue('volt'+rounded[0],rounded.join('、')+'相记录 14.8 kV，与表列 14.79 kV 保留一位小数一致，需核实仪表分辨率。');
    }
  }
  if(k==='moa' && (on('ir')||on('hv'))){
    const scope=moaScope(v);
    for(const c of ABC){
      if(!scope.includes(c))continue;
      if(on('ir')){
        const raw=v['body'+c];
        if(!meterSymbol(raw) && !meterReading(raw))
          requireForPass(c+'相请填本体绝缘实测值');
      }
      if(on('hv') && !(n('u1'+c)>0 && n('leak'+c)!==null && n('leak'+c)>=0))
        requireForPass(c+'相请补全直流参考电压和泄漏电流实测值');
    }
  }
  for (const c of ABC) {
    const check = (prefix, name, ...rest) => limit(prefix + c, c + '相 ' + name, ...rest);
    if (on('ir')) {
      if (n('irMin' + c) > 0) check('body', '本体 (MΩ)', n('irMin' + c), null, '厂家下限');
      if (gb) {
        if (u > 0) check('body', '本体 (MΩ)', u < 1 ? 2 : u <= 35 ? 1000 : 2500, null, 'GB 20.0.3，'+voltageText(r));
        else if (yes('body' + c)) issue('body'+c, c+'相 缺少系统电压，无法选择本体绝缘下限');
        check('base', '基座 (MΩ)', 5, null, 'GB 20.0.3');
      } else {
        if(yes('body'+c) && !(n('irMin'+c)>0))emit('body'+c,c+'相 本体绝缘请核对厂家下限和现场规定');
        if(yes('base'+c))emit('base'+c,c+'相 基座绝缘请核对现场规定');
      }
    }
    if (on('hv')) {
      const m = n('u1' + c),
        a = n('refU' + c),
        i = n('leak' + c),
        b = n('i0' + c),
        app = gb ? v.moatype === '无串联间隙' : ['无串联间隙', '线路带串联间隙'].includes(v.moatype);
      const src = gb ? 'GB 20.0.5' : v.moatype === '无串联间隙' ? 'DL 表51' : 'DL 表53';
      if (yes('u1' + c) && m !== null && m <= 0) emit('u1' + c, c + '相 直流参考电压应为正数', 'warn');
      if (m > 0) calc['=u75' + c] = trimNum(0.75 * m, 5);
      if (m > 0 && a > 0) calc['=dev' + c] = trimNum(pct(m, a));
      if (i !== null && b > 0) calc['=deltaI' + c] = trimNum(pct(i, b));
      if (app && yes('u1'+c)) {
        if (!(n('minU'+c)>0)) specify('u1'+c,'不低于 GB 11032 规定值');
        if (gb) specify('u1'+c,'相对厂家实测值 ±5%');
      }
      if (app && m>0) specify('=u75'+c,'本相实测参考电压 × 0.75');
      if (app && !gb && yes('leak'+c)) specify('leak'+c,'初值差≤30%或≤50 μA（注意值）');
      if (app && gb && u===750 && yes('u3'+c)) specify('u3'+c,'符合产品技术条件');
      if (app && gb && yes('ripple'+c)) specify('ripple'+c,'>1.5% 时应加装滤波电容器');
      if (yes('leak'+c) && !(m>0)) issue('u1'+c,c+'相 缺少有效直流参考电压，无法核实泄漏电流测量条件。');
      if (yes('u1'+c) && !yes('leak'+c)) issue('leak'+c,c+'相 缺少 0.75 倍参考电压下的泄漏电流。');
      if (yes('u1' + c)) {
        if (n('minU' + c) > 0) check('u1', '直流参考电压 (kV)', n('minU' + c), null, '录入的标准 / 产品下限');
        else emit('minU' + c, c + '相 缺少 GB 11032 或产品下限');
        if (app && (!gb || useReference(v, 'factory'))) compare('u1' + c, c + '相 U1mA ', m, a, 5, src);
      }
      if (!app && (yes('leak' + c) || yes('u1' + c)))
        emit('moatype', c + '相 核实避雷器结构及直流试验适用条件');
      if (yes('leak' + c) && app) {
        if (i !== null && i < 0) emit('leak' + c, c + '相 请核对泄漏电流符号', 'warn');
        else if (gb && u > 0) check('leak', '泄漏 (μA)', 0, u === 750 ? 65 : 50, src + '，同时核实产品条件');
        else if (gb) issue('leak'+c, c+'相 缺少系统电压，请核对 750 kV 例外');
        else {
          const pass = i !== null && i >= 0 && (i <= 50 || (b > 0 && Math.abs(pct(i, b)) <= 30 + 1e-9));
          emit(
            'leak' + c,
            c + '相 泄漏 ' + v['leak' + c] + ' μA，初值差 ≤30% 或 ≤50 μA（注意值） · ' + src,
            pass ? 'ok' : i !== null && b > 0 ? 'warn' : 'review',
          );
        }
      }
      if (gb && u === 750 && yes('u1' + c) && !yes('u3' + c))
        emit('u3' + c, c + '相 750 kV 需核对 3 mA 参考电压');
      if (gb && n('ripple' + c) > 1.5)
        emit('ripple' + c, c + '相 波纹系数 >1.5%，复核滤波及测量条件 · GB 20.0.5');
    }
    if (on('counter') && gb && v.moatype==='无串联间隙') {
      specify('ok'+c,'动作可靠');
      specify('meter'+c,'指示良好');
    }
    if (on('counter') && !gb && ['无串联间隙','线路带串联间隙','GIS 用'].includes(v.moatype)) {
      const counterSource={'无串联间隙':'DL 表51','线路带串联间隙':'DL 表53','GIS 用':'DL 表52'}[v.moatype];
      check('times', '动作次数', 3, 5, counterSource);
      specify('ok'+c,'每次均应正常动作');
      if (
        ['old', 'new', 'times'].every((a) => n(a + c) !== null) &&
        n('new' + c) - n('old' + c) !== n('times' + c)
      )
        emit('new' + c, c + '相 计数器增量与试验次数不一致');
    }
    if (on('loop')) {
      if (n('max' + c) > 0) check('loop', '回路电阻 (μΩ)', 0, n('max' + c), '厂家上限');
      if (k === 'vcb' || (!gb && k==='sf')) {
        const source=gb ? 'GB 11.0.3' : k==='sf' ? 'DL 表24' : 'DL 表26';
        check('current', '试验电流 (A)', 100, null, source);
        if (!gb && n('factory' + c) > 0)
          check('loop', '回路电阻 (μΩ)', 0, +trimNum(n('factory' + c) * 1.1, 8), source+'，另核实厂家要求');
      }
    }
    if (on('timing')) {
      if (n('limitBounce' + c) > 0) check('bounce', '弹跳 (ms)', 0, n('limitBounce' + c), '厂家上限');
      if (k === 'vcb' && gb && yes('bounce' + c)) {
        if (!(rated > 0) || ((u===10 || (!u && rated<=12)) && (!(n('amps') > 0) || n('amps') >= 3000)))
          emit('bounce' + c, c + '相 请核实电压、电流及 10 kV 大电流例外 · GB 11.0.5');
        else check('bounce', '弹跳 (ms)', 0, rated < 40.5 ? 2 : 3, 'GB 11.0.5');
      }
    }
    if (k === 'cable' && ['橡塑','挤包橡塑'].includes(v.insType)) {
      if (on('sheath') && (gb || (u > 0 && u <= 35)))
        for (const key of gb ? ['sheath', 'liner'] : ['sheath'])
          check(key, '护层 (MΩ/km)', 0.5, null, gb ? 'GB 17.0.3' : 'DL 表42');
    }
  }
  if (on('ir') && gb && u > 0 && numeric(conditionValue(r,'ir','megger')) !== (u < 1 ? 500 : u <= 35 ? 2500 : 5000))
    emit('megger', '核对兆欧表电压，GB 20.0.3 对应 ' + (u < 1 ? 500 : u <= 35 ? 2500 : 5000) + ' V');
  if (k==='moa' && on('sectionU')) {
    const applicable=gb?v.moatype==='无串联间隙':['无串联间隙','线路带串联间隙'].includes(v.moatype);
    const src=gb?'GB 20.0.5':v.moatype==='无串联间隙'?'DL 表51':'DL 表53';
    for(const [name,initial,measured,change,voltage,leak] of rows.find(g=>g.id==='sectionU').rows) {
      if(!yes(measured) && !yes(leak)) continue;
      if(!applicable) {issue(measured,name+' 请核对分节试验适用条件。');continue;}
      if(yes(measured)) {
        specify(measured,'电压按产品技术条件核对');
        if(!gb) compare(measured,name+' 参考电压 ',n(measured),n(initial),5,src);
        if(!(n(measured)>0)) issue(measured,name+' 分节参考电压应为正数。','warn');
      }
      if(!yes(leak)) continue;
      if(!(n(measured)>0)) issue(measured,name+' 请填写分节参考电压。');
      if(gb && u) limit(leak,name+' 泄漏 (μA)',0,u===750?65:50,src+'，同时核实产品条件');
      else if(!gb) {
        specify(leak,'泄漏初值差≤30%或≤50 μA（注意值）');
        if(n(leak)===null || n(leak)>50) issue(leak,name+' 需复核泄漏电流及其初值。');
        else if(n(leak)<0) issue(leak,name+' 请核对泄漏电流符号。','warn');
      }
    }
  }
  if (on('wholeTime')) {
    for (const [name,key] of rows.find(g=>g.id==='wholeTime').rows) {
      if (!yes(key)) continue;
      const value=n(key);
      if (value===null || value<0 || (!key.endsWith('Diff') && value===0))
        issue(key,name+'读数无效，请按 ms 核对。','warn');
    }
    if (yes('wholeUnknownDiff'))
      issue('wholeUnknownDiff','同期性未注明分合闸，保留原值，不参与分相计算。');
  }
  if (on('timing'))
    for (const [p,label,reported] of [['cl','合闸','wholeCloseDiff'],['op','分闸','wholeOpenDiff']]) {
      const keys=ABC.map(c=>p+c);
      const present=keys.filter(yes);
      if (!present.length) continue;
      const invalid=present.filter(key=>!(n(key)>0));
      for (const key of invalid) issue(key,label+'时间应为正数 (ms)','warn');
      if (present.length!==3) issue(present[0],label+'缺少分相读数，无法计算同期差。原件只列整机时间时请使用整机项目。');
      if (invalid.length || present.length!==3) continue;
      const a=keys.map(n);
      const diff=trimNum(Math.max(...a)-Math.min(...a));
      calc[p+'Diff']=diff;
      if (on('wholeTime') && yes(reported) && n(reported)!==null && n(reported)!==Number(diff))
        issue(reported,label+'同期差原始读数 '+v[reported]+' ms，与三相计算值 '+diff+' ms 不同，请核实精度和试验次数。');
    }
  if (on('coil'))
    for (let i = 0; i < 3; i++) {
      const a = 'coil' + i + '_';
      if (k === 'vcb')
        limit(
          a + 0,
          ['分闸', '合闸', '接触器'][i] + '线圈 (MΩ)',
          gb ? 10 : 2,
          null,
          gb ? 'GB 11.0.6' : 'DL 表26',
        );
      if (n(a + 3) > 0) limit(a + 2, '线圈直阻 (Ω)', 0, n(a + 3), '厂家上限');
    }
  for (const g of rows)
    for (const row of g.rows) {
      const [name,key,...rest]=row;
      if (g.id.startsWith('extra') || ['ground', 'bond'].includes(g.id)) {
        const lo = g.id.startsWith('extra') ? n(rest[1]) : null,
          hi = n(g.id.startsWith('extra') ? rest[2] : rest[0]);
        if (lo !== null && hi !== null && lo > hi) emit(key, name + ' 上下限倒置', 'warn');
        else if (lo !== null || hi !== null) limit(key, name, lo, hi, '自定义限值');
      }
      for (const [i,a] of row.entries()){
        if(!i || a.startsWith('='))continue;
        const inputs=withstandInputs(g.id,row,a);
        const label=name+' · '+g.heads[i];
        const resultField=inputs || /结果|结论|是否正常|动作情况|一致性/.test(g.heads[i]) ||
          /^(?:ok|match)[ABC]$/.test(a);
        if(!resultField){
          if(yes(a) && /^(不合格|未通过|不通过|异常|否|不正常|击穿|闪络|不一致)$/.test(v[a].trim()))
            emit(a,label+' · '+v[a],'warn');
          continue;
        }
        if(!yes(a) && !(inputs && (g.id==='ac' || inputs.some(yes))))continue;
        const status=outcome(v[a]);
        if(status==='fail'){
          emit(a,label+' · '+v[a],'warn');
          continue;
        }
        if(status==='pending' || (inputs && status!=='pass')){
          const msg=label+(status==='missing'?'未填':'未确认通过')+'，请核对试验结果';
          issue(a,msg);
          requireForPass(msg);
        }
        const invalid=inputs?.find(k=>!(n(k)>0));
        if(invalid){
          const msg=label+'，请补全有效的耐压'+(inputs.length===1?'电压':inputs.length===2?'电压和时间':'电压、频率和时间');
          issue(invalid,msg);
          requireForPass(msg);
        }
      }
    }
  if (on('meterLog')) {
    for (const [name, , , value, , , state] of rows.find(g => g.id === 'meterLog').rows) {
      if (v[state] && v[state] !== 'NORMAL')
        emit(state, name + ' 仪器状态 ' + v[state] + '，请复测或核实量程。', 'warn');
      else if (yes(value) && !yes(state)) emit(value, name + ' 未记录仪器状态，请复核。');
    }
  }
  extendCalc(rows, v, calc, emit, limit);
  if (k === 'tr' && v.cooltype === '干式' &&
      rows.some(g => ['oilBreak','oilLab','oilGas','gasOther'].includes(g.id) && g.rows.some(row => hasRow(v,row))))
    issue('cooltype','干式变压器有油样数据，请核对取样设备或另建油样记录。','warn');
  for (const g of rows) {
    const populated = g.rows.filter(row => row.slice(1).some(key => !key.startsWith('=') && yes(key)));
    const branch = ['stringTest','pvCurve'].includes(g.id);
    const cell = ['battery','cellDetail'].includes(g.id);
    if (branch || cell) {
      const key = branch ? 'branches' : 'cells', declared = n(key);
      const pattern = new RegExp('^' + (g.id === 'battery' ? 'battery' : 'x_' + g.id + '_') + '(\\d+)_');
      if (Object.keys(v).some(a => yes(a) && +(pattern.exec(a)?.[1] ?? -1) >= g.rows.length))
        issue(key, g.title + '存在超出当前数量的历史读数，已隐藏，请恢复原数量核对。','warn');
      if (populated.length && (!Number.isInteger(declared) || declared < 1 || declared > (branch ? 48 : 500)))
        issue(key, g.title + '请核对铭牌数量，当前有记录 ' + populated.length + ' 行。');
      else if (branch && populated.length && populated.length < declared)
        issue(key, g.title + '已记录 ' + populated.length + '/' + declared + ' 路，请补齐或在备注说明抽测范围。');
    }
    for (const [label,...keys] of populated) {
      const val = j => n(keys[j]);
      if (g.id === 'discharge' && ['battery','storage'].includes(k) && yes(keys[3])) {
        const id = v[keys[3]].trim().replace(/^[#＃]/,'');
        if (!Number.isInteger(n('cells')) || n('cells') < 1 || n('cells') > 500) {
          if (!issues.some(s=>s.includes('请填写单体数量'))) issue('cells','请填写单体数量以核对放电记录。');
        } else if (!/^\d+$/.test(id)) issue(keys[3],label + ' 单体编号非顺序号，请对照台账。');
        else if (+id < 1 || +id > n('cells'))
          issue(keys[3],label + ' 最低单体编号 ' + id + ' 超出 1 至 ' + v.cells + '，请核对。','warn');
      }
      if (g.formula === 'thermal' && val(2) !== null && val(3) !== null && val(2) < val(3))
        issue(keys[2],label + ' 热点低于参照点，温差 ' + calc[keys[4]] + ' ℃，请复核部位和负荷。');
      if (g.formula === 'power' && ((val(2) !== null && val(4) !== null && val(4) > val(2)) || (val(3) !== null && val(5) !== null && val(5) > val(3))))
        issue(keys[4],label + ' 请核对 Vmp、Imp 与同一工况的 Voc、Isc。');
      if (g.formula === 'capacity') {
        if (!yes(keys[5]) || !yes(keys[6])) issue(keys[5],label + ' 请记录放电终止条件与实际停止原因，放出占比不代表容量鉴定。');
        if (!filled(calc[keys[4]])) issue(keys[0],label + ' 请核对恒流、时长和额定容量，均需为正数。');
        const rated = numberText(v.capacity).match(/^(\d+(?:\.\d+)?)\s*Ah$/i);
        if (rated && val(2) > 0 && +rated[1] !== val(2))
          issue(keys[2],label + ' 额定容量与铭牌不一致，请核对倍率与规格。');
      }
      if (g.id === 'oilBreak' && populated.length > 1 && !yes(keys[7]))
        issue(keys[7],label + ' 请填写对应的样品编号。');
      if (g.id === 'multiBreak' && n('poleCount') > 0 && keys.some((key,i)=>i>=n('poleCount') && yes(key)))
        issue(keys[0],label + ' 记录的断口超出铭牌串联断口数。','warn');
      if (g.id === 'divider' && (yes(keys[1]) || yes(keys[2])) && !(val(1)>0 && val(2)>0))
        issue(keys[2],label + ' 计算电容变化率需要同一单元的正初值和正实测值。');
    }
  }
  const missingRanges=new Set();
  for (const g of rows) for (const row of g.rows) {
    row.forEach((key,i)=>{
      if (!isIRCell(g,row,i) || !meterSymbol(v[key])) return;
      const range=meterKey(r,g.id,key,true);
      if(!(numeric(conditionValue(r,g.id,range))>0))missingRanges.add(range);
      emit(key,row[0]+' · '+g.heads[i]+' 原示值 '+v[key]+'，请核对接线、量程和仪表说明。不能作为精确阻值。');
    });
  }
  for(const key of missingRanges){
    issue(key,'请在试验条件补录'+labels[key]+'。');
    requireForPass('补录'+labels[key]);
  }
  if(hasIRFields(r))for(const key of meterFields){
    if(rows.some(g=>{
      const value=conditionValue(r,g.id,key);
      return filled(value) && !(numeric(value)>0);
    }))issue(key,labels[key]+'应为正数。','warn');
  }
  for (const t of r.tools.filter(t=>Object.values(t).some(filled))){
    if(!recorded(t.tool)||!recorded(t.number))requireForPass('补全试验仪器名称和编号');
    if(!validDay(t.due))requireForPass('填写有效的仪器有效期');
    else if (validDay(v.date) && t.due<v.date) emit('due', (t.tool || '试验设备') + ' 已超过有效期', 'warn');
  }
  if(outOfScope) voltageNotes.length=1;
  return { calc, items, byKey, issues, required, requirements, voltageNotes, warnings: items.filter((o) => o.level === 'warn') };
}

function passBlockers(r, result=inspect(r)) {
  const v=r.v, missing=[...result.required];
  if (![v.unit,v.location,v.tester].every(recorded))
    missing.push('补全场站、安装部位和试验人员');
  for(const [,message] of signatureChecks(v))missing.push(message);
  if (specialist[r.type] && !recorded(v.basis)) missing.push('填写专项试验依据');
  const projects=active(r);
  if (r.on.some(id=>!projects.some(g=>g.id===id)))missing.push('核对无法识别的项目');
  if (!projects.length || projects.some(g=>!hasTestData(g,v)))missing.push('填写实测数据或取消空白项目');
  if (projects.some(g=>['ac','ir','hv','ratio','dc','oilBreak'].includes(g.id)) &&
      !r.tools.some(t=>Object.values(t).some(filled)))missing.push('填写试验仪器及有效期');
  if (result.warnings.length) missing.push('有异常读数，请先处理');
  if (result.items.some(i=>i.level==='review') && !recorded(v.reviewReason))
    missing.push('填写复核依据与处理意见');
  return missing;
}
