'use strict';
const numeric = (s) => (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(s).trim()) && isFinite(+s) ? +s : null);
const trimNum = (n, d = 3) => (Number.isFinite(n) ? String(+n.toFixed(d)) : '');
const pct = (x, y) => (x / y - 1) * 100;
function inspect(r) {
  const { v, raw: rows } = recordView(r),
    k = r.type,
    gb = v.nature === '交接试验',
    calc = {},
    items = [],
    byKey = {};
  const on = (id) => rows.some((g) => g.id === id),
    n = (id) => numeric(v[id]),
    yes = (id) => filled(v[id]) && v[id].trim() !== '/';
  function emit(key, text, level = 'review') {
    const obj = { key, text, level };
    items.push(obj);
    if (!byKey[key] || level === 'warn') byKey[key] = obj;
  }
  function limit(key, name, lo, hi, ref, strict = false) {
    if (!yes(key)) return;
    const raw = v[key].trim().replace(/＞/g, '>').replace(/＜/g, '<').replace(/≥/g, '>=').replace(/≤/g, '<=');
    const match = raw.match(/^(>=|<=|<|>)?\s*([+-]?(?:\d+\.?\d*|\.\d+))$/);
    const value = match ? +match[2] : NaN,
      op = match?.[1],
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
      !match ? 'review' : fail ? 'warn' : ok ? 'ok' : 'review',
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
    for (const row of rows.find((g) => g.id === 'w').rows) {
      for (const key of row.slice(4))
        if (yes(key)) {
          let name =
            row[0].split(' 对 ')[0] +
            ' ' +
            key.slice(-2, -1) +
            '相' +
            (key.endsWith('0') ? '试前' : '试后') +
            ' MΩ';
          if (gb || cast || sf)
            limit(
              key,
              name,
              sf && !gb && key.startsWith('w0') ? 10000 : 1000,
              null,
              gb ? 'GB 10.0.3（推荐值）' : sf ? 'DL 表12' : ct ? 'DL 表14' : 'DL 表18',
              sf && !gb,
            );
          else emit(key, name + '，需核实绝缘结构及相应条款');
        }
    }
    if (n('megger') !== 2500) emit('megger', '核实兆欧表电压及适用条件，以上互感器参考值对应 2500 V。');
  }
  if (on('ratio'))
    phases.forEach((_, i) =>
      terminals(r).forEach((t, j) => {
        const a = i + '_' + j;
        if (n('out' + a) > 0 && n('in' + a) > 0) calc['actual' + a] = trimNum(n('in' + a) / n('out' + a), 5);
        calc['ref' + a] = v['ratio' + (j + 1)] || '';
      }),
    );
  if (on('dc')) {
    const compareDC = useReference(v, gb ? 'factory' : 'previous');
    const src = gb ? 'GB 8.0.4' : { 干式: 'DL 表6', 油浸式: 'DL 表5', 'SF₆': 'DL 表7' }[v.cooltype];
    for (const p of parts(v))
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
        if (vals.length === 3) {
          const diff = ((Math.max(...vals) - Math.min(...vals)) * 300) / vals.reduce((a, b) => a + b, 0);
          for (let j = 0; j < 3; j++) calc['=D' + id + j] = trimNum(diff);
          const bound = (n('kva') > 1600 ? 1 : 2) * (p.neutral ? 2 : 1);
          if (src && n('kva') > 0)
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
  const u = n('system'),
    rated = n('kv');
  for (const c of ABC) {
    const check = (prefix, name, ...rest) => limit(prefix + c, c + '相 ' + name, ...rest);
    if (on('ir')) {
      if (n('irMin' + c) > 0) check('body', '本体 (MΩ)', n('irMin' + c), null, '厂家下限');
      if (gb) {
        if (u > 0) check('body', '本体 (MΩ)', u < 1 ? 2 : u <= 35 ? 1000 : 2500, null, 'GB 20.0.3');
        else if (yes('body' + c)) emit('system', '缺少系统电压，无法选择本体绝缘下限');
        check('base', '基座 (MΩ)', 5, null, 'GB 20.0.3');
      } else if (yes('body' + c) || yes('base' + c))
        emit('body' + c, c + '相 本体及底座绝缘需核对现场规定，DL 表51 未统一给出下限');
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
        else if (gb) emit('system', '缺少系统电压，请核对 750 kV 例外');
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
    if (on('counter') && !gb && v.moatype === '无串联间隙') {
      check('times', '动作次数', 3, 5, 'DL 表51');
      if (
        ['old', 'new', 'times'].every((a) => n(a + c) !== null) &&
        n('new' + c) - n('old' + c) !== n('times' + c)
      )
        emit('new' + c, c + '相 计数器增量与试验次数不一致');
    }
    if (on('loop')) {
      if (n('max' + c) > 0) check('loop', '回路电阻 (μΩ)', 0, n('max' + c), '厂家上限');
      if (k === 'vcb') {
        check('current', '试验电流 (A)', 100, null, gb ? 'GB 11.0.3' : 'DL 表26');
        if (!gb && n('factory' + c) > 0)
          check('loop', '回路电阻 (μΩ)', 0, +trimNum(n('factory' + c) * 1.1, 8), 'DL 表26，另核实厂家要求');
      }
    }
    if (on('timing')) {
      if (n('limitBounce' + c) > 0) check('bounce', '弹跳 (ms)', 0, n('limitBounce' + c), '厂家上限');
      if (k === 'vcb' && gb && yes('bounce' + c)) {
        if (!(rated > 0) || (rated < 40.5 && (!(n('amps') > 0) || n('amps') >= 3000)))
          emit('bounce' + c, c + '相 请核实电压、电流及 10 kV 大电流例外 · GB 11.0.5');
        else check('bounce', '弹跳 (ms)', 0, rated < 40.5 ? 2 : 3, 'GB 11.0.5');
      }
    }
    if (on('rod') && gb && ['iso', 'load'].includes(k)) {
      const min = [
        [3.6, 12, 1200],
        [24, 40.5, 3000],
        [72.5, 252, 6000],
        [363, 800, 10000],
      ].find(([a, b]) => rated >= a && rated <= b)?.[2];
      if (min) check('rod', '有机传动杆 (MΩ)', min, null, 'GB 表14.0.2');
    }
    if (k === 'cable' && v.insType === '橡塑') {
      if (!gb && u > 0 && u <= 35 && on('main'))
        for (const s of ['pre', 'post']) check(s, '主绝缘 (MΩ)', 1000, null, 'DL 表42，一般值');
      if (on('sheath') && (gb || (u > 0 && u <= 35)))
        for (const key of gb ? ['sheath', 'liner'] : ['sheath'])
          check(key, '护层 (MΩ/km)', 0.5, null, gb ? 'GB 17.0.3' : 'DL 表42');
    }
  }
  if (on('ir') && gb && u > 0 && n('megger') !== (u < 1 ? 500 : u <= 35 ? 2500 : 5000))
    emit('megger', '核对兆欧表电压，GB 20.0.3 对应 ' + (u < 1 ? 500 : u <= 35 ? 2500 : 5000) + ' V');
  if (on('timing'))
    for (const p of ['cl', 'op']) {
      const a = ABC.map((c) => n(p + c));
      if (a.every((x) => x !== null)) calc[p + 'Diff'] = trimNum(Math.max(...a) - Math.min(...a));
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
    for (const [name, key, ...rest] of g.rows) {
      if (g.id.startsWith('extra') || ['ground', 'bond'].includes(g.id)) {
        const lo = g.id.startsWith('extra') ? n(rest[1]) : null,
          hi = n(g.id.startsWith('extra') ? rest[2] : rest[0]);
        if (lo !== null && hi !== null && lo > hi) emit(key, name + ' 上下限倒置', 'warn');
        else if (lo !== null || hi !== null) limit(key, name, lo, hi, '自定义限值');
      }
      for (const a of [key, ...rest])
        if (/^(不合格|未通过|不通过|异常|否|不正常|击穿|不一致)$/.test(v[a]?.trim()))
          emit(a, name + ' · ' + v[a], 'warn');
    }
  if (on('meterLog')) {
    for (const [name, , , value, , , state] of rows.find(g => g.id === 'meterLog').rows) {
      if (v[state] && v[state] !== 'NORMAL')
        emit(state, name + ' 仪器状态 ' + v[state] + '，请复测或核实量程。', 'warn');
      else if (yes(value) && !yes(state)) emit(value, name + ' 未记录仪器状态，请复核。');
    }
  }
  extendCalc(rows, v, calc, emit, limit);
  for (const t of r.tools)
    if (t.due && v.date && t.due < v.date) emit('due', (t.tool || '试验设备') + ' 已超过有效期', 'warn');
  return { calc, items, byKey, warnings: items.filter((o) => o.level === 'warn') };
}
