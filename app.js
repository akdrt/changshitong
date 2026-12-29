'use strict';
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const localDate = () => {
  let d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const path = {
  form: 'M5 4h4m6 0h4v17H5V4M9 3h6v4H9zM9 12h6m-6 4h5',
  report: 'M5 3h10l4 4v14H5zM14 3v6h5M9 16v-2m3 2v-5m3 5v-3',
  book: 'M12 6C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 2v14',
  plus: 'M12 5v14M5 12h14',
  left: 'M20 12H4l7-7m-7 7 7 7',
  right: 'M5 12h14l-7-7m7 7-7 7',
  close: 'M5 5l14 14M19 5 5 19',
  find: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  save: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  ct: 'M6 18V9a6 6 0 0 1 12 0v9M4 18h16v3H4ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 15h6',
  pt: 'M7 18V9h10v9M4 18h16v3H4ZM7 6h10M8 3h8M10 3v6m4-6v6M9 13l3 3 3-3',
  tr: 'M3 8h18v11H3zM2 8h20M5 19v2m14-2v2M6 8V3m6 5V3m6 5V3M4 5h4m2 0h4m2 0h4M7 11v5m3-5v5m4-5v5m3-5v5',
  moa: 'M5 21h14M10 21v-4m4 4v-4M12 3V1M8 4h8l2 3H6zm0 4h8l2 3H6zm0 4h8l2 3H6zm0 5h8',
  cable: 'M3 8a5 5 0 1 0 10 0A5 5 0 0 0 3 8M5 8h.5M8 6h.5M9 10h.5M4 11l8 9a5 5 0 0 0 8-7l-8-8M13 14l4 4',
  vcb: 'M4 10h16v10H4zM6 10V3h2v7m3 0V3h2v7m3 0V3h2v7M7 14h4v3H7zm8 0h2m-2 3h2',
  iso: 'M3 20h18M6 20V9m12 11V9M4 12h4m8 0h4M4 16h4m8 0h4M6 9l10-6m1 6h3',
  ground: 'M12 2v12m-9 0h18M6 18h12m-9 4h6',
  battery: 'M2 6h20v14H2zM6 6V3h3v3m6 0V3h3v3M5 13h4m-2-2v4m8-2h4',
  pv: 'M5 4h14l3 12H2zm4 0L8 16m7-12 1 12M4 10h16M12 16v5m-4 0h8',
  other: 'M4 3h16v18H4zM7 6h10v6H7zM8 16h1m5 0h2',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === 'more' ? 4 : path[name] && kinds[name] ? 1.3 : 1.8}" aria-hidden="true"><path d="${path[name] || path.other}"/></svg>`;
const glyph = (k) => `<span class="glyph">${icon(k)}</span>`;
const btn = (title, action, cls = '', sym = '') =>
  `<button type="button" class="${cls}" onclick="${esc(action)}" aria-label="${esc(title)}">${sym ? icon(sym) : ''}${cls === 'icon' ? '' : esc(title)}</button>`;
const closeBtn = () => btn('关闭', 'modal.close()', 'icon', 'close');
const dom = $('#root'),
  modal = $('#modal'),
  storeKey = 'changshitong-2';
let db = { records: [], meta: {} },
  cur = null,
  step = 0,
  view = 'home',
  selected = new Set(),
  timer,
  storageError = false;
try {
  db = JSON.parse(localStorage.getItem(storeKey)) || db;
} catch {
  storageError = true;
}
function toast(text) {
  clearTimeout(timer);
  $('#toast').textContent = text;
  timer = setTimeout(() => ($('#toast').textContent = ''), 3500);
}
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(db));
    storageError = false;
  } catch {
    storageError = true;
    toast('本机存储不可用，请立即导出备份');
  }
  if ($('#saved')) $('#saved').textContent = storageError ? '保存失败，请备份' : '已保存到本机';
}
function pop(title, body, cls = '') {
  modal.className = cls;
  modal.innerHTML = `<div class="spread closebar"><h2>${esc(title)}</h2>${closeBtn()}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.onclose = () => {
  if (!modal.open) modal.replaceChildren();
};
const navs = [
  ['home', '记录', 'form'],
  ['reports', '报告', 'report'],
  ['library', '资料', 'book'],
];
const brand = `<div class="brand"><img src="${$('link[rel=icon]').href}" alt="">场试通</div>`;
function page(which = 'home') {
  cur = null;
  view = which;
  modal.close();
  const nav =
    '<nav>' +
    navs.map(([id, title, s]) => btn(title, `page('${id}')`, id === which ? 'sel' : '', s)).join('') +
    '</nav>';
  dom.innerHTML = `<aside class="side">${brand}${nav}<small>离线版 2.9 · 数据保存在本机</small></aside><div class="outer"><main><div class="bar phone">${brand}${btn('备份与恢复', 'backup()', 'icon', 'save')}</div>${storageError ? '<div class="notice">存储不可用。请在离开前导出备份。</div>' : ''}<div id="content"></div></main></div><div class="foot phone">${nav}</div>`;
  ({ home, reports, library })[view]();
  window.scrollTo(0, 0);
}
const quick = {
  ct: '绝缘电阻、变比',
  pt: '绕组绝缘、极性',
  tr: '直流电阻、交流耐压',
  moa: '直高发、泄漏电流',
  cable: '主绝缘、护套、相位',
  vcb: '回路电阻、机械特性',
};
function devices(keys) {
  return keys
    .map(
      (k) =>
        `<button class="device" onclick="create('${k}')">${glyph(k)}<span><b>${kinds[k]}</b><small>${quick[k] || ''}</small></span></button>`,
    )
    .join('');
}
const templateIndex = Object.keys(kinds).map((k) => {
  const r = fresh(k);
  const projectList = groups(r);
  return {
    k,
    name: kinds[k],
    projects: projectList,
    defaultIds: r.on,
    extra: !!specialist[k],
    alias: templateAliases[k] || '',
  };
});
function picker() {
  pop(
    '设备与试验模板',
    `<div class="search">${icon('find')}<input id="findForm" type="search" placeholder="输入设备或试验，如油击穿、局放" oninput="filterKinds()"></div>
 <div class="filterBar"><select aria-label="设备分类" id="category" onchange="filterKinds()"><option value="">全部类别</option>${Object.entries(
   families,
 )
   .map(([k, s]) => `<option value="${k}">${s}</option>`)
   .join(
     '',
   )}</select><label><input id="onlyNew" onchange="filterKinds()" type="checkbox">仅新增类别</label></div><div id="choices"></div>`,
  );
  filterKinds();
}
function filterKinds() {
  const normalize = (s) =>
    s
      .toLowerCase()
      .replace(/[\s·–\-]/g, '')
      .replaceAll('₆', '6');
  const q = normalize($('#findForm').value);
  const type = $('#category').value;
  const index = templateIndex.filter((t) => !$('#onlyNew').checked || t.extra);
  let found = '';
  for (const [id, heading] of Object.entries(families)) {
    if (type && type !== id) continue;
    let lines = '';
    for (const k of familyOf[id].split(' ')) {
      const t = index.find((x) => x.k === k);
      if (!t) continue;
      const primary = normalize(t.name + ' ' + k + ' ' + t.alias).includes(q);
      const matched = t.projects.filter((g) => q && normalize(g.title + ' ' + g.heads.join(' ')).includes(q));
      const sets = (templateSets[k] || []).filter(([title]) => q && normalize(title).includes(q));
      if (!primary && !matched.length && !sets.length) continue;
      const summary = t.projects
        .filter((g) => t.defaultIds.includes(g.id))
        .map((g) => g.title)
        .join('、');
      lines += `<div class="formResult"><button class="chooseDevice" onclick="create('${k}')">${glyph(k)}<span class="grow"><b>${esc(t.name)}</b><small>${esc(summary)}</small></span><small>${t.projects.length} 项</small>${icon('right')}</button>
   ${matched.length || sets.length ? `<div class="actions">${[...sets, ...matched.map((g) => [g.title, g.id])].map(([a, b]) => btn(a, `create('${k}','${b}')`, 'tint')).join('')}</div>` : ''}</div>`;
    }
    if (lines) found += `<h3 class="mt">${heading}</h3>${lines}`;
  }
  $('#choices').innerHTML = found || '<p class="mt">没有匹配的模板。试试其他关键词或切换至全部类别。</p>';
}
function presets() {
  const base = fresh(cur.type).on.join(' ');
  const options = [['常用项目', base], ...(templateSets[cur.type] || [])];
  return `<label class="mt">项目组合<select id="preset" onchange="choosePreset(this.value)"><option value="">自选项目</option>${options.map(([title, ids]) => `<option value="${ids}">${title}</option>`).join('')}</select></label>
 <p class="mt">选择组合将替换当前勾选，可继续增减项目。已填数据保留在原记录中。</p>
 <div class="search">${icon('find')}<input id="groupQuery" placeholder="筛选试验项目" oninput="filterTests(this.value)"></div>`;
}
function filterTests(query) {
  for (const node of all('#modal .chooser'))
    node.style.display = node.textContent.toLowerCase().includes(query.trim().toLowerCase()) ? '' : 'none';
}
function choosePreset(value) {
  if (!value) return;
  $('#groupQuery').value = '';
  filterTests('');
  for (const box of all('#modal .chooser input')) box.checked = value.split(' ').includes(box.value);
}
function home() {
  const count = db.records.length;
  $('#content').innerHTML =
    `<div class="bar intro"><h1>试验记录</h1>${btn('新建记录', 'picker()', 'primary', 'plus')}</div>
 ${count ? `<div class="search">${icon('find')}<input type="search" placeholder="搜索场站、设备、编号或电压等级" oninput="records(this.value)"></div>` : ''}
 <div class="spread section"><h2>常用设备</h2>${btn('全部模板', 'picker()', '', 'right')}</div><div class="types">${devices(Object.keys(quick))}</div>
 <button type="button" class="importLauncher" onclick="importReadings()">${icon('save')}<span>导入仪器日志<small>CSV、TSV、XLSX</small></span>${icon('right')}</button>
 <div class="spread section"><h2>最近记录</h2><small>共 ${count} 条</small></div><div id="records"></div>`;
  records('');
}
function records(q) {
  const level = q.trim().match(/^(\d+(?:\.\d+)?)\s*kv$/i);
  const records = db.records.filter((r) => level ? voltageNumber(r.v.system)===+level[1] :
    [r.v.unit, r.v.code, r.v.serial, voltageText(r), kinds[r.type], r.v.location, r.v.model, r.type]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  $('#records').innerHTML = records.length
    ? '<div class="stack">' + records.map((r) => recordLine(r)).join('') + '</div>'
    : `<div class="empty">${icon('form')}<h3>${q ? '没有匹配的记录' : '还没有试验记录'}</h3><p>${q ? '请更换关键词' : '选择上方设备开始填写，记录会自动保存在本机。'}</p></div>`;
}
const rid = (id) => db.records.find((r) => r.id === id);
function recordLine(r, select = false) {
  const id = r.id,
    { v } = r,
    result = inspect(r),
    n = result.warnings.length,
    status = v.verdict==='合格' && passBlockers(r,result).length ? '待复核' : v.verdict;
  return `<div class="record">${select ? `<input aria-label="选择记录" type="checkbox" ${selected.has(id) ? 'checked' : ''} onchange="choose('${id}',this.checked)">` : glyph(r.type)}<button class="grow" onclick="${select ? 'this.previousElementSibling.click()' : `edit('${id}')`}">${esc(v.location || kinds[r.type])}<small>${select?'<span class="bookIndex" data-id="'+id+'"></span>':''}${esc([v.unit, v.location ? kinds[r.type] : '', voltageText(r), v.date].filter(Boolean).join(' · '))}</small></button><small class="${n ? 'warn' : ''}">${n ? n + ' 项异常' : esc(status)}</small>${select ? '' : btn('更多', `menu('${id}')`, 'icon', 'more')}</div>`;
}
function menu(id) {
  pop(
    '管理记录',
    `<div class="actions mt">${btn('编辑', `edit('${id}')`)}${btn('复制为新设备', `duplicate('${id}')`)}${btn('预览报告', `preview(['${id}'])`)}${btn('删除', `removeRecord('${id}')`, 'danger')}</div><p class="mt">复制时保留场站、铭牌规格、项目和仪器，清空编号、实测值和结论。</p>`,
  );
}
function removeRecord(id) {
  if (!confirm('永久删除这条记录？')) return;
  db.records = db.records.filter((r) => r.id !== id);
  selected.delete(id);
  save();
  page();
}
function duplicate(id) {
  const r = rid(id),
    a = fresh(r.type);
  a.tools = JSON.parse(JSON.stringify(r.tools));
  a.extra = JSON.parse(JSON.stringify(r.extra));
  a.on = [...r.on];
  for (const k of [
    ...plate(r),
    'dcOrder',
    'omit_factory',
    'omit_previous',
    'unit',
    'nature',
    'layout',
    'basis',
    'count',
    ...range(5).flatMap((i) => ['term', 'ratio', 'va', 'class'].map((p) => p + i)),
  ])
    if (r.v[k] && !['serial', 'tempR', 'tempP', 'irRange','oilStage','oilElectrode','absTemp','lossTemp','lossVoltage'].includes(k)) a.v[k] = r.v[k];
  start(a);
}
function create(type, ids) {
  const r = fresh(type),
    prev = db.records[0]?.v;
  if (prev) r.v.unit = prev.unit || '';
  if (ids) r.on = ids.split(' ');
  start(r);
}
function start(r) {
  db.records.unshift(r);
  save();
  edit(r.id);
}
function edit(id) {
  modal.close();
  cur = rid(id);
  goto(0);
}
function panel(title, body) {
  return `<section class="panel"><h3>${esc(title)}</h3>${body}</section>`;
}
function input(k, obj = cur.v, label = labels[k], bind = 'v', wide = false, placeholder = '') {
  const v = esc(obj[k]),
    attrs = `data-key="${esc(k)}" data-bind="${bind}"`;
  const control = choices[k]
    ? `<select ${attrs}>${['nature', 'layout', 'count', 'verdict'].includes(k) ? '' : '<option value="">请选择</option>'}${choices[k].map((s) => `<option value="${esc(s)}" ${s === obj[k] ? 'selected' : ''}>${s}</option>`).join('')}</select>`
    : ['note', 'summary', 'plateNote', 'reviewReason'].includes(k)
      ? `<textarea ${attrs} rows="2" maxlength="480">${v}</textarea>`
      : `<input ${attrs} type="${['date', 'reviewDate', 'due', 'last'].includes(k) ? 'date' : 'text'}" maxlength="120" value="${v}" placeholder="${esc(placeholder)}">`;
  return `<label class="${wide ? 'wide' : ''}">${esc(label || k)}${control}</label>`;
}
const fields = (keys, obj = cur.v, bind = 'v') =>
  `<div class="fields">${keys.map((key) => input(key, obj, labels[key], bind, ['unit', 'location', 'note', 'reviewReason', 'basis', 'plateNote', 'tap'].includes(key))).join('')}</div>`;
function goto(i, keep = false) {
  const pos = window.scrollY;
  step = i;
  const pages = ['基本信息', '设备铭牌', '试验项目', '核查导出'];
  dom.innerHTML = `<div class="editor"><div class="edithead"><div class="bar">${btn('返回记录', 'page()', 'icon', 'left')}<h2 class="grow">${kinds[cur.type]}</h2><small id="saved">${storageError ? '保存失败' : '已保存到本机'}</small>${btn('更多', `menu('${cur.id}')`, 'icon', 'more')}</div>
 <div class="steps">${pages.map((s, n) => btn(s, `goto(${n})`, n === i ? 'sel' : '')).join('')}</div></div>
 <div id="stage">${[basic, nameplate, tests, reviewPage][step]()}</div>
 <div class="foot"><div class="spread">${i ? btn('上一步', `goto(${i - 1})`) : btn('保存返回', 'page()')}${i === 2 ? '<small id="warnCount"></small>' : ''}${i === 3 ? `<div class="actions">${btn('预览', `preview(['${cur.id}'])`, 'tint')}${btn('导出 PDF', `exportPDF(['${cur.id}'])`, 'primary', 'save')}</div>` : btn('下一步', `goto(${i + 1})`, 'primary', 'right')}</div></div></div>`;
  if (i === 2 || i === 3) refresh();
  window.scrollTo(0, keep ? pos : 0);
}
function voltageField(r) {
  if(!systemTypes.has(r.type))return '';
  const value=r.v.system || '';
  return `<div class="voltageField wide">
    <label>${systemLabel(r)}<input data-key="system" data-bind="v" inputmode="decimal" maxlength="16" placeholder="可直接输入其他等级" value="${esc(value)}" list="voltageOptions"></label>
    <datalist id="voltageOptions">${systemLevels.map(n=>`<option value="${n}">${n} kV</option>`).join('')}</datalist>
    <div class="levelChoices">${['10','35','110','220'].map(n=>`<button type="button" aria-pressed="${voltageNumber(value)===+n}" onclick="chooseLevel(this)" data-level="${n}">${n} kV</button>`).join('')}</div>
    <small id="voltageHint">${voltageHint(value)}</small></div>`;
}
function voltageHint(value) {
  return filled(value) && !voltageNumber(value) ? '请以 kV 填正数，例如 0.4、10 或 35。' :
    '按所接系统填写。额定电压按铭牌另填，试验电压按实际记录。';
}
function chooseLevel(button) {
  const field=$('.voltageField input');
  field.value=button.dataset.level;
  field.dispatchEvent(new Event('input',{bubbles:true}));
}
function basic() {
  return (
    panel(
      '场站与设备',
      fields(['unit', 'location', 'code', 'nature', 'date']) + voltageField(cur) +
        '<div class="info" id="ref">' +
        reference() +
        '</div>',
    ) +
    panel(
      '现场环境',
      fields(['temp', 'rh', 'weather', 'tester', 'cycle', 'last']) +
        input(
          'basis',
          cur.v,
          specialist[cur.type] ? '本项试验依据（标准、方案或文件编号）' : labels.basis,
          'v',
          true,
        ),
    )
  );
}
function reference() {
  if (specialist[cur.type]) return '该专项由现场人员确认适用标准。请在下方填写依据，未填时报告标为“待核实”。';
  return (
    '试验依据　' +
    std(cur.v) +
    ' · ' +
    (cur.v.nature === '预防性试验' ? '预防性试验规程' : '电气设备交接试验标准')
  );
}
function nameplate() {
  const r = cur,
    v = r.v,
    isCT = ['ct', 'pt'].includes(r.type);
  let s = `<div class="actions mt">${btn('拍照识别', 'pickPhoto(true)', 'tint', 'camera')}${btn('从相册识别', 'pickPhoto(false)')}</div><p class="mt">本机离线识别。请核实单位、编号和小数点后再采用。</p>`;
  if (isCT)
    s += panel(
      '绕组配置',
      fields(['count']) +
        terminals(r)
          .map(
            (a, i) =>
              `<div class="measure two"><strong>第 ${i + 1} 组</strong>${input('term' + (i + 1), v, '端子', 'v', false, defaultTerminal(r, i + 1))}${input('ratio' + (i + 1), v, r.type === 'ct' ? '变比' : '额定电压比 (kV)')}${input('class' + (i + 1), v, '准确等级')}${input('va' + (i + 1), v, '额定容量 (VA)')}</div>`,
          )
          .join(''),
    );
  s += panel(
    '铭牌参数',
    (r.type === 'tr' ? comparisonOptions(['factory', 'previous']) : '') +
    voltageField(r) + fields(plate(r).filter(k=>k!=='system')) +
      (r.type === 'tr'
        ? '<p>分接位置用逗号分隔。无中性点引出的绕组按线间记录，带 n 的绕组按相对中性点记录。</p>'
        : ''),
  );
  const rows = phasesPlate(r);
  if (rows.length)
    s += panel(
      '分相铭牌',
      rows
        .map(
          ([label, ...cols]) =>
            `<div class="measure"><strong>${label}</strong>${cols.map((key, i) => input(key, v, phases[i])).join('')}</div>`,
        )
        .join(''),
    );
  return s;
}
function chooseTests() {
  pop(
    '选择试验项目',
    presets() +
      groups(cur)
        .map(
          (g) =>
            `<label class="chooser"><input type="checkbox" onchange="document.getElementById('preset').value=''" value="${g.id}" ${cur.on.includes(g.id) ? 'checked' : ''}>${esc(g.title)}</label>`,
        )
        .join('') +
      `<div class="spread modalfoot">${btn('自定义项目', 'addCustom()', '', 'plus')}${btn('完成', 'applyTests()', 'primary')}</div>`,
  );
}
function applyTests() {
  cur.on = all('#modal input:checked').map((x) => x.value);
  invalidate();
  save();
  modal.close();
  goto(2);
}
function addCustom() {
  cur.on = all('#modal input:checked').map((x) => x.value);
  invalidate();
  save();
  pop(
    '自定义试验项目',
    `<label>项目名称<input id="customTitle" maxlength="45"></label><label class="mt">测点名称（用逗号分隔）<textarea id="points" maxlength="500">A相,B相,C相</textarea></label><p>每个测点可以填写单位、上下限及依据。限值仅用于该记录。</p><div class="actions mt">${btn('添加', 'commitCustom()', 'primary')}${btn('取消', 'chooseTests()')}</div>`,
  );
}
function commitCustom() {
  const title = $('#customTitle').value.trim(),
    points = $('#points')
      .value.split(/[,，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  if (!title || !points.length) return alert('请填写项目和测点');
  cur.on.push('extra' + cur.extra.length);
  cur.extra.push({ title, points });
  save();
  modal.close();
  goto(2);
}
function referenceKinds(r) {
  return Object.keys(referenceLabels).filter((key) =>
    r.on.some((id) => referenceFields(r, id)[key]),
  );
}
function comparisonOptions(kinds) {
  if (!kinds.length) return '';
  return `<div class="comparison"><div class="filterBar"><strong>对比数据</strong>${kinds.map((k) =>
    `<label><input type="checkbox" id="use_${k}" ${useReference(cur.v, k) ? 'checked' : ''} onchange="toggleReference('${k}',this.checked)">${referenceLabels[k]}</label>`
  ).join('')}</div><small>可留空。取消勾选后，已填值仍保存在本机和备份中，不参与核查和报告。${cur.type==='tr' && cur.on.includes('dc')?'直阻报告仅列本次实测与相间差，对比值仅供核查。':''}</small></div>`;
}
function toggleReference(kind, enabled) {
  const opened = all('#stage details').map((s) => s.open);
  if (enabled) delete cur.v['omit_' + kind];
  else cur.v['omit_' + kind] = '1';
  invalidate();
  save();
  goto(step, true);
  all('#stage details').forEach((s, i) => (s.open = opened[i]));
}
function voltageSummary(r) {
  const info=inspect(r).voltageNotes;
  if(!info.length && !systemTypes.has(r.type))return '';
  return `<div class="info"><div class="spread"><b>${esc([r.v.nature,voltageText(r)||'电压等级未填'].join(' · '))}</b>${btn('核对铭牌','goto(1)','tint')}</div>${info.map(s=>'<p>'+esc(s)+'</p>').join('')}</div>`;
}
function setDcOrder(value) {
  cur.v.dcOrder=value;
  const open=all('#stage details').map(el=>el.open);
  save();
  goto(2,true);
  all('#stage details').forEach((el,i)=>el.open=open[i]);
}
function addWholeTime() {
  const phase=active(cur).find(g=>g.id==='timing');
  if (phase && !phase.rows.some(row=>hasRow(cur.v,row))) cur.on=cur.on.filter(id=>id!=='timing');
  if (!cur.on.includes('wholeTime')) cur.on.push('wholeTime');
  invalidate();
  save();
  goto(2);
  const detail=$('#statuswholeTime').closest('details');
  detail.open=true;
  detail.scrollIntoView({block:'start'});
}
function projectOptions(g) {
  if (g.id==='timing' && !cur.on.includes('wholeTime'))
    return '<p>只有整机数据时，请单独记录，勿填入 A 相。</p>'+btn('录入整机时间与同期性','addWholeTime()','tint');
  if (g.id==='dc' && parts(cur.v).some(p=>!p.neutral))
    return `<label class="mt">线间端子顺序<select id="dcOrder" onchange="setDcOrder(this.value)"><option value="CA">AB、BC、CA</option><option value="AC" ${cur.v.dcOrder==='AC'?'selected':''}>AB、AC、BC</option></select></label>
      <small>切换顺序时，已有读数跟随端子。相对中性点的顺序保持不变。</small>`;
  return '';
}
function tests() {
  let gs = active(cur);
  const rowInput = (key, title, ir) =>
    `<label>${esc(title)}<input data-bind="v" data-key="${esc(key)}" ${ir?'list="meterSymbols"':''} maxlength="80" ${key.startsWith('=') ? 'readonly placeholder="自动"' : ''} value="${esc(cur.v[key])}"></label>`;
  return (
    `<div class="spread section"><h2>已选 ${gs.length} 项</h2>${btn('选择项目', 'chooseTests()', 'tint', 'plus')}</div><p>可从“选择项目”切换组合或增减项目。空白项目不导出。</p>` +
    voltageSummary(cur) + comparisonOptions(referenceKinds(cur)) +
    (hasIRFields(cur)?'<datalist id="meterSymbols"><option value="∞"></option><option value="OL"></option><option value="超量程"></option></datalist><small>绝缘电阻可按仪表原样填写 ∞、OL 或超量程。量程上限在设备铭牌中填写。</small>':'') +
    gs
      .map(
        (
          g,
          i,
        ) => `<details ${i === 0 ? 'open' : ''}><summary><span class="grow">${esc(g.title)}</span><small id="status${g.id}"></small></summary>
 ${projectOptions(g)}${g.hint ? `<p class="info">${esc(g.hint)}</p>` : ''}${!g.rows.length ? btn('请先补全铭牌', 'goto(1)') : `<div class="actions">${btn('批量录入', 'batchEntry('+i+')', 'tint')}${btn('导入数据', 'importReadings('+i+')', '')}</div>`}
 ${g.rows.map(([label, ...cols], jRow) => `<div class="measure ${cols.length === 1 ? 'single' : cols.length === 2 || cols.length === 4 ? 'two' : ''}"><strong class="spread"><span>${esc(label)}</span>${cols.every(key => key.startsWith('=')) ? '<small>自动计算</small>' : `<span class="rowTools">${btn('拍照', `captureRow(${i},${jRow})`, 'capture')}${btn('快填', `keypad(${i},${jRow})`, 'capture tint')}</span>`}</strong>${cols.map((key, j) => rowInput(key, g.heads[j + 1], isIRCell(g,g.rows[jRow],j+1))).join('')}</div>`).join('')}<div id="results${g.id}"></div></details>`,
      )
      .join('') +
    panel(
      '试验设备',
      cur.tools
        .map(
          (t, i) =>
            `<div class="spread"><small>仪器 ${i + 1}</small>${btn('移除', `removeTool(${i})`)}</div>${fields(['tool', 'spec', 'number', 'due'], t, 'tool' + i)}`,
        )
        .join('') +
        btn('添加仪器', 'cur.tools.push({});save();goto(2,true)', '', 'plus') +
        `<datalist id="instruments">${instruments.map((s) => `<option>${s}</option>`).join('')}</datalist>`,
    )
  );
}
function removeTool(i) {
  if (!Object.values(cur.tools[i]).some(filled) || confirm('移除这台仪器？')) {
    cur.tools.splice(i, 1);
    invalidate();
    save();
    goto(2, true);
  }
}
const rulesHTML = (items) =>
  items
    .map(
      (a) =>
        `<div class="rule ${a.level}">${{ warn: '异常', review: '复核', ok: '范围内' }[a.level]}　${esc(a.text)}</div>`,
    )
    .join('');
function refresh() {
  const a = inspect(cur);
  if (step === 2) {
    $('#warnCount').textContent = a.warnings.length ? a.warnings.length + ' 项异常' : '';
    for (const g of active(cur)) {
      const keys = new Set(g.rows.flatMap((row) => row.slice(1))),
        items = a.items.filter((a) => keys.has(a.key));
      const n = items.filter((i) => i.level === 'warn').length;
      $('#status' + g.id).innerHTML = n
        ? `<span class="warn">${n} 异常</span>`
        : editableRows(g).filter((row) => hasRow(cur.v, row)).length + '/' + editableRows(g).length + ' 行';
      $('#results' + g.id).innerHTML =
        (g.id === 'timing'
          ? `<p>同期差　合闸 ${a.calc.clDiff ?? '—'} ms　分闸 ${a.calc.opDiff ?? '—'} ms</p>`
          : '') + rulesHTML(items);
    }
    all('#stage input').forEach((el) => {
      const key = el.dataset.key;
      if (key === 'tool') el.setAttribute('list', 'instruments');
      if (el.readOnly) el.value = a.calc[key] || '';
      if (key in a.calc && !el.readOnly) el.placeholder = a.calc[key];
      el.parentElement.className = a.byKey[key]?.level || '';
    });
  }
  if (step === 3) {
    const blocked=passBlockers(cur,a);
    const status=$('#passStatus'), verdict=$('[data-key="verdict"]');
    verdict.querySelector('option[value="合格"]').disabled=blocked.length>0;
    status.hidden=!blocked.length;
    status.textContent=blocked.length?'选择合格前，请'+blocked.join('、')+'。':'';
    const reason = fixedReason(cur);
    $('#mode').textContent = reason
      ? '金华组合版 · ' + reason
      : '长兴原版 · ' + forms[cur.type].length + ' 页';
    $('#mode').className = reason && cur.v.layout === '长兴原版' ? 'notice' : 'info';
  }
}
function goToPoint(index) {
  const g=active(cur)[index], result=inspect(cur);
  const keys=editableRows(g).flatMap(row=>row.slice(1).filter(k=>!k.startsWith('=')));
  const key=keys.find(k=>result.byKey[k]?.level==='warn') ||
    keys.find(k=>result.byKey[k]?.level==='review') || keys.find(k=>!filled(cur.v[k])) || keys[0];
  goto(2);
  const section=$('#status'+g.id).closest('details');
  section.open=true;
  const el=Array.from(section.querySelectorAll('input')).find(input=>input.dataset.key===key);
  (el||section).scrollIntoView({block:'center'});
  if(el)el.classList.add('locate');
}
function projectCheck(result) {
  return active(cur).map((g,i)=>{
    const rows=editableRows(g);
    const used=rows.filter(r=>hasRow(cur.v,r)).length;
    const ids=new Set(rows.flatMap(r=>r.slice(1)));
    const warnings=result.warnings.filter(x=>ids.has(x.key)).length;
    const label=used?used+'/'+rows.length+' 行有记录':'空白';
    return `<button class="pointLink" onclick="goToPoint(${i})"><span>${esc(g.title)}</span><small class="${warnings?'warn':''}">${warnings?warnings+' 异常 · ':''}${label}</small>${icon('right')}</button>`;
  }).join('');
}
function reviewPage() {
  const a = inspect(cur),
    ok = a.items.filter((i) => i.level === 'ok'),
    rest = a.items.filter((i) => i.level !== 'ok');
  const skipped = referenceKinds(cur).filter((k) => !useReference(cur.v, k)).map((k) => referenceLabels[k]);
  const missing = active(cur)
    .filter((g) => !g.rows.some((row) => hasRow(cur.v, row)))
    .map((g) => g.title);
  return (
    voltageSummary(cur) + panel(
      '数据核查',
      `<p>${a.warnings.length} 项异常　${rest.length - a.warnings.length} 项需复核　${ok.length} 项在范围内</p><div class="notice">${skipped.length ? skipped.join('、') + '已关闭，相关比较未执行。' : ''}仅核对部分数值条件。未列出的读数、厂家要求、试验条件和项目完整性需人工复核。范围内不代表设备合格。</div>${missing.length ? `<p>空白项目将略去：${esc(missing.join('、'))}</p>` : ''}${rulesHTML(rest)}${ok.length ? `<details><summary>查看范围内的核查项</summary>${rulesHTML(ok)}</details>` : ''}`,
    ) +
    panel('分项记录', '<p>点选项目回到异常或未填测点。行数只统计有记录的行，不代表项目已完成。</p>'+projectCheck(a)) +
    panel('结论与审核', '<p id="passStatus" class="notice" role="status"></p>'+
      fields(['review','reviewDate',...(rest.some(x=>x.level==='review') || cur.v.reviewReason ? ['reviewReason'] : []),'verdict','note'])) +
    panel(
      '报告格式',
      fields(['layout']) +
        '<div id="mode"></div><small>长兴原版适用于与原件匹配的项目和一行仪器，保留原表头与分页。组合版会按实填内容排版。结论由试验及审核人员确认。</small>' +
        btn('导出原始记录 CSV', "exportRaw(['" + cur.id + "'])", 'tint mt', 'save'),
    )
  );
}
dom.addEventListener('input', (e) => {
  const el = e.target,
    k = el.dataset.key,
    b = el.dataset.bind;
  if (!k || !b) return;
  const dest = b === 'meta' ? db.meta : b === 'v' ? cur.v : cur.tools[+b.slice(4)];
  if (k === 'branches' && el.value && (!Number.isInteger(+el.value) || +el.value < 1 || +el.value > 48)) {
    toast('单份记录支持 1 至 48 路组串，请分批建档');
    el.value = dest[k] || '';
    return;
  }
  if (
    k === 'cells' &&
    ['battery', 'storage'].includes(cur?.type) &&
    el.value &&
    (!Number.isInteger(+el.value) || +el.value < 1 || +el.value > 500)
  ) {
    toast('单份记录支持 1 到 500 个单体，请分批建档');
    el.value = dest[k] || '';
    return;
  }
  if (k==='system') {
    for(const button of all('.levelChoices button'))button.setAttribute('aria-pressed',String(voltageNumber(el.value)===+button.dataset.level));
    $('#voltageHint').textContent=voltageHint(el.value);
  }
  dest[k] = el.value;
  if (b !== 'meta' && !['verdict','review','reviewDate','reviewReason','note','layout'].includes(k)) invalidate();
  if (b==='v' && dest.verdict==='合格' && ['review','reviewDate','reviewReason','verdict'].includes(k) && passBlockers(cur).length) {
    dest.verdict='待复核';
    if (step===3) $('[data-key="verdict"]').value=dest.verdict;
    toast('请补全复核信息后重新确认结论');
  }
  save();
  if (b === 'meta') return;
  if (k === 'nature') $('#ref').textContent = reference();

  if (['count', 'connection','cooltype'].includes(k)) goto(1, true);
  if (step >= 2) refresh();
});

function orderDialog() {
  const ids=chosen();
  pop('调整装订顺序','<p>仅调整本次汇编，首页顺序不变。</p><div id="orderList"></div><div class="spread modalfoot">'+btn('取消','modal.close()')+btn('完成','','primary')+'</div>');
  function render(){
    $('#orderList').innerHTML=ids.map((id,i)=>{
      const r=rid(id);
      return `<div class="spread orderItem"><span class="grow">${i+1}. ${esc(r.v.location||kinds[r.type])}<small>${esc(kinds[r.type]+' · '+(r.v.code||r.v.date||''))}</small></span><button aria-label="上移" ${i?'':'disabled'}>↑</button><button aria-label="下移" ${i+1<ids.length?'':'disabled'}>↓</button></div>`;
    }).join('');
    all('#orderList button').forEach((b,j)=>b.onclick=()=>{
      const i=Math.floor(j/2),to=i+(j%2?1:-1);
      [ids[i],ids[to]]=[ids[to],ids[i]];
      render();
      all('#orderList .orderItem')[to].scrollIntoView({block:'nearest'});
    });
  }
  render();
  $('#modal .primary').onclick=()=>{selected=new Set(ids);modal.close();count();};
}
function reports() {
  const m = db.meta;
  const fields = [
    ['title', '报告名称'],
    ['org', '出具单位'],
    ['date', '报告日期'],
    ['number', '文件编码'],
    ['project', '项目号'],
    ['place', '检测地址'],
    ['topology', '主接线与检测范围'],
    ['keys', '关键词'],
    ['author', '编写'],
    ['check', '校核'],
    ['review', '审查'],
    ['approve', '批准'],
    ['lead', '项目负责人'],
    ['tech', '项目技术负责人'],
    ['people', '参加人员'],
    ['summary', '检测概述'],
  ];
  $('#content').innerHTML =
    `<div class="bar intro"><h1>报告汇编</h1>${btn('新建记录', 'picker()', 'primary', 'plus')}</div>
 <p>勾选同一项目的记录，可调整装订顺序。汇编自动选版统一表头与页脚。如需保留底版，请在分项中指定长兴原版。</p>
 <details open><summary>报告信息</summary><div class="fields">${fields.map(([k, label]) => input(k, m, label, 'meta', ['title', 'summary', 'topology'].includes(k))).join('')}</div></details>
 <div class="spread section"><h2>分项报告</h2>${btn('全选 / 清空', 'selectAll()')}</div><div class="stack">${db.records.map((r) => recordLine(r, true)).join('') || '<div class="empty">请先填写试验记录</div>'}</div>
 <div id="bookStatus"></div><div class="actions mt">${btn('调整装订顺序','orderDialog()','tint')}${btn('预览汇编', 'preview(chosen(),db.meta)', 'tint')}${btn('导出 PDF', 'exportPDF(chosen(),db.meta)', 'primary', 'save')}${btn('原始记录 CSV', 'exportRaw(chosen())', 'tint')}<small id="count"></small></div>`;
  count();
}
function count() {
  const ids=chosen(), rs=ids.map(rid);
  $('#count').textContent = '已选 ' + ids.length + ' 项';
  const warnings=ledgerIssues(rs).map(esc);
  if(new Set(rs.map(r=>r.v.unit?.trim()).filter(Boolean)).size>1)warnings.push('包含不同场站，请核对汇编范围');
  if(new Set(rs.map(r=>r.v.nature)).size>1)warnings.push('同时包含预试和交接');
  const incomplete=rs.filter(r=>!r.v.unit?.trim() || !r.v.location?.trim() || !r.v.date || !r.v.tester?.trim());
  if(incomplete.length)warnings.push(incomplete.length+' 份缺少场站、安装部位、日期或试验人员');
  const results=rs.map(inspect);
  const n=results.filter(a=>a.warnings.length).length;
  const pending=results.filter(a=>a.issues.length).length;
  if(rs.some((r,i)=>r.v.verdict==='合格' && passBlockers(r,results[i]).length))warnings.push('原合格结论需要重新复核，请先打开分项记录处理');
  if(pending)warnings.push(pending+' 份有数据一致性提示，请在核查页确认');
  if(rs.some(r=>r.v.verdict==='待复核'))warnings.push('含待复核分项，汇编标记为草稿');
  if(n)warnings.push(n+' 份有异常');
  $('#bookStatus').innerHTML=ids.length?'<div class="'+(warnings.length?'notice':'info')+'">封面 → 签审 → 检测概况 → 目录 → '+ids.length+' 份分项报告'+(warnings.length?'<br>'+warnings.join('，'):'')+'</div>':'';
  all('.bookIndex').forEach(el=>{const i=ids.indexOf(el.dataset.id);el.textContent=i>=0?'第 '+(i+1)+' 份 · ':'';});
}
function choose(id, on) {
  if (on) selected.add(id);
  else selected.delete(id);
  count();
}
function chosen() {
  return [...selected].filter(id=>rid(id));
}
function selectAll() {
  selected = new Set(selected.size === db.records.length ? [] : db.records.map((r) => r.id));
  reports();
}
function library() {
  $('#content').innerHTML = `<div class="bar intro"><h1>资料与备份</h1></div>
 <div class="section"><h2>试验标准</h2><p>原文已内置。保存到本机后使用 PDF 阅读器查阅。</p></div>
 ${[
   ['dl', 'DL/T 596—2021', '电力设备预防性试验规程 · 92 页'],
   ['gb', 'GB 50150—2016', '电气装置安装工程电气设备交接试验标准 · 177 页'],
 ]
   .map(
     ([k, n, s]) =>
       `<div class="panel book">${glyph('book')}<div class="grow"><h3>${n}</h3><p>${s}</p></div>${btn('保存原文', `saveFile('${n.replace('/', '')}.pdf','application/pdf',bytes(assets.${k}))`, 'tint')}</div>`,
   )
   .join('')}
 <details><summary>自动核查的适用范围</summary><p>按设备及试验性质核对电压等级。额定电压、系统电压和电缆 U₀/U 分开取值。变压器油需确认油样状态及电极，介损需核对温度、结构及测量电压。具体条件和条款见试验项目页。</p><p>预试（DL）包括浇注式与 SF₆ 电流互感器、固态电磁式电压互感器绝缘，变压器直阻，真空断路器回路及线圈，35 kV 及以下橡塑电缆，部分无间隙及线路带串联间隙避雷器等数值条件。见表 5–7、12、14、18、26、42、51、53。</p><p class="mt">交接（GB）包括变压器直阻、互感器绝缘、真空断路器弹跳与线圈绝缘、传动杆绝缘、橡塑电缆护层、金属氧化物避雷器等。参见 8.0.4、10.0.3、11.0.5–6、14.0.2、17.0.3、20.0.3–5。</p><p class="mt">核查仅供辅助，非全条文判定。请依据有效标准、厂家文件及具体设备条件人工审核。样表中的限值不自动用作通用标准。铭牌电压、容量等请按标注单位仅填数字。</p></details>
 ${panel('本机数据', `<p>已保存 ${db.records.length} 条记录。清除应用数据、卸载或移动 HTML 可能造成记录丢失。定期导出 JSON，妥善保管含现场信息的文件。</p>${btn('备份与恢复', 'backup()', 'tint', 'save')}`)}
 <details><summary>新版模板与适用条件</summary><p>2.9 版收录 49 类设备和专项记录。公开试验表单用于参考列名、测点和组合，扩展项目请按本单位试验方案、仪器说明和产品文件核实。表中的时间点、档位和次数仅供记录，自动计算结果不代表合格。对未覆盖或需要其他标准的项目，请在基本信息中填写补充依据。</p></details> <p>场试通 2.9　离线运行 · Tesseract.js / PDF-lib</p>`;
}
function backup() {
  pop(
    '备份与恢复',
    `<p class="mt">备份包含原始记录、仪器、结论及汇编信息，不包含照片。可在 APK 和 HTML 之间迁移。导入会追加记录，编号相同的记录将以副本保留。</p><div class="actions mt">${btn('导出备份', 'exportBackup()', 'primary', 'save')}${btn('导入 JSON', 'importBackup()', 'tint')}</div>`,
  );
}
function exportBackup() {
  modal.close();
  saveFile(
    '场试通备份-' + localDate() + '.json',
    'application/json',
    new TextEncoder().encode(JSON.stringify({ version: 2, ...db })),
  );
}
function pickFile(accept, callback, camera = false) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  if (camera) input.setAttribute('capture', 'environment');
  input.onchange = () => {
    if (input.files[0]) callback(input.files[0]);
  };
  input.click();
}
function importBackup() {
  pickFile('application/json', async (f) => {
    try {
      if (f.size > 24e6) throw Error('备份过大');
      const imported = JSON.parse(await f.text()),
        ids = new Set(db.records.map((r) => r.id));
      const obj = (o) =>
        o &&
        o.constructor === Object &&
        Object.entries(o).every(
          ([k, v]) => !(k in Object.prototype) && typeof v === 'string' && v.length <= 1000,
        );
      if (imported.version !== 2 || !obj(imported.meta) || !Array.isArray(imported.records)) throw Error();
      for (const r of imported.records) {
        if (
          !Object.prototype.hasOwnProperty.call(kinds, r.type) ||
          !obj(r.v) ||
          !r.tools.every(obj) ||
          !r.on.every((x) => typeof x === 'string') ||
          !r.extra.every((x) => typeof x.title === 'string' && x.points.every((p) => typeof p === 'string'))
        )
          throw Error();
        if (['ct', 'pt'].includes(r.type) && !choices.count.includes(r.v.count)) throw Error();
        if (typeof r.id !== 'string' || !/^[a-z0-9]+$/.test(r.id) || ids.has(r.id)) r.id = uid();
        ids.add(r.id);
        inspect(r);
      }
      if (!confirm('将追加 ' + imported.records.length + ' 条记录，保留本机已有数据。继续？')) return;
      const result = { records: imported.records.concat(db.records), meta: { ...imported.meta, ...db.meta } };
      localStorage.setItem(storeKey, JSON.stringify(result));
      db = result;
      storageError = false;
      page();
      toast('导入完成');
    } catch (e) {
      alert('未导入。请检查备份格式及本机剩余空间。');
    }
  });
}
function bytes(data) {
  const s = atob(data),
    a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
async function saveFile(name, type, data) {
  const clean = name.replace(/[\\/:*?"<>|]/g, '_');
  if (window.Native) {
    const b64 = await new Promise((resolve, reject) => {
      const f = new FileReader();
      f.onload = () => resolve(f.result.split(',')[1]);
      f.onerror = reject;
      f.readAsDataURL(new Blob([data]));
    });
    if (!Native.begin(clean, type)) throw Error('请先完成上一次保存');
    for (let i = 0; i < b64.length; i += 196608)
      if (!Native.chunk(b64.slice(i, i + 196608))) throw Error('写入失败，请检查本机空间');
    Native.finish();
  } else {
    const a = document.createElement('a');
    a.download = clean;
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
}
function validSet(ids, exporting) {
  if (!ids.length) {
    alert('请选择记录');
    return;
  }
  const rs = ids.map(rid);
  for (const r of rs) {
    if(filled(r.v.system) && !voltageNumber(r.v.system)){
      alert((r.v.location||kinds[r.type])+' 的系统电压等级无效，请按 kV 填写正数。');
      return;
    }
    if (
      !active(r).some((g) =>
        g.rows.some((row) => g.id==='dc' ? row.some(key=>key.startsWith('Rd_') && filled(r.v[key]) && r.v[key].trim()!=='/') :
          row.slice(1).some((key) => !key.startsWith('=') && filled(r.v[key]) && r.v[key].trim() !== '/'),
        ),
      )
    ) {
      alert((r.v.location || kinds[r.type]) + ' 尚未填写试验项目。');
      return;
    }
    if (
      r.type === 'tr' &&
      r.on.some((id) => ['dc', 'withstand', 'absorb', 'trRatio', 'z'].includes(id)) &&
      (parts(r.v).length < 2 || !parts(r.v)[0]?.taps?.length)
    ) {
      alert('请补全变压器接线组别与分接位置');
      return;
    }
    if (r.v.layout === '长兴原版' && fixedReason(r)) {
      alert('无法按长兴原版导出：' + fixedReason(r) + '。请调整数据或选择自动选版。');
      return;
    }
    if (r.v.verdict==='合格') {
      const blocked=passBlockers(r);
      if (blocked.length) {
        alert((r.v.location||kinds[r.type])+' 请先复核。'+blocked.join('。')+'。可改为待复核后导出草稿。');
        return;
      }
    }
  }
  const issues = exporting ? ledgerIssues(rs).concat(
    rs.flatMap(r => inspect(r).issues.map(s => (r.v.location || kinds[r.type]) + ' · ' + s))
  ) : [];
  const summary = issues.length ? '数据一致性待核对 ' + issues.length + ' 项\n' + issues.slice(0,5).join('\n') + '\n' : '';
  if (
    exporting &&
    !confirm(
      summary + '请确认已核对铭牌、试验条件、数据及结论。自动核查只覆盖部分条款，未签审的 PDF 仅作草稿。继续导出？',
    )
  )
    return;
  return rs;
}
async function preview(ids, meta) {
  const rs = validSet(ids, false);
  if (!rs) return;
  pop(
    '报告预览',
    `<div class="actions">${btn('放大 / 还原', `$('#sheets').classList.toggle('zoom')`)}<small id="progress">排版中…</small></div><div id="sheets"></div>`,
    'preview',
  );
  const sheets = $('#sheets');
  try {
    let n = 0;
    await renderReports(rs, meta, async (c) => {
      if (!sheets.isConnected) throw Error('取消');
      const img = new Image();
      img.src = c.toDataURL('image/jpeg', 0.93);
      img.alt = '第 ' + ++n + ' 页';
      sheets.append(img);
      c.width = 1;
      $('#progress').textContent = n + ' 页';
      await new Promise((ok) => setTimeout(ok, 0));
    });
  } catch (e) {
    if (sheets.isConnected) {
      modal.close();
      alert(e.message);
    }
  }
}
async function exportPDF(ids, meta) {
  const rs = validSet(ids, true);
  if (!rs) return;
  try {
    const data = await pdfBytes(rs, meta, toast);
    await saveFile(
      (meta ? meta.title || '电气设备试验汇编' : (rs[0].v.location || '') + titleOf(rs[0])) + '.pdf',
      'application/pdf',
      data,
    );
    toast('PDF 已生成，请保存文件');
  } catch (e) {
    alert(e.message);
  }
}
function suggestions(text) {
  const data = {},
    lines = text.split(/\n/).map((s) => s.replace(/\s+/g, ''));
  const patterns = {
    model: /^(?:产品|设备)?(?:型号|型式|Model)[:：]?([A-Z][A-Za-z0-9._/()×+-]*)/i,
    serial: /(?:出厂编号|产品编号|出厂序号|编号|S\/N)[:：]?([a-z0-9.-]+)/i,
    made: /(?:制造日期|出厂日期|生产日期)[:：]?([\d./年月-]+)/,
    system: /^(?:系统标称电压|系统电压等级|系统电压)[:：]?(\d+(?:\.\d+)?)kV(?!A)/i,
    kv: /额定电压[:：]?([\d.]+)kV(?!A)/i,
    amps: /额定电流[:：]?([\d.]+)A/i,
    kva: /额定容量[:：]?([\d.]+)kVA/i,
    hz: /频率[:：]?([\d.]+)/,
    maker: /(.{2,25}公司)/,
    connection: /(Dyn11yn11|Dyn11n11|Dyn11|Dy11|Yyn0|YNd11|YNyn0d11|Yd11|Dd0)/,
  };
  for (const l of lines)
    for (const [key, re] of Object.entries(patterns)) {
      const match = l.match(re);
      if (
        match &&
        (plate(cur).includes(key) || (phasesPlate(cur).length && ['serial', 'made'].includes(key))) &&
        !data[key]
      )
        data[key] = match[1].replace(/^.*?(?:制造商|生产厂家|制造厂)[:：]?/, '');
    }
  if (!data.model) data.model = text.match(/\b[A-Z]{2,}[A-Z0-9]*[-/][\w./-]+/i)?.[0];
  return data;
}
let scanSession = 0;
async function recognize(file, progress, singleLine = false) {
  if(singleLine){
    const bitmap=await createImageBitmap(file);
    try {return readNumericLine(bitmap);} finally {bitmap.close();}
  }
  const pic = await createImageBitmap(file),
    scale = Math.min(1.8, 2100 / Math.max(pic.width, pic.height));
  const canvas = document.createElement('canvas');
  canvas.width = pic.width * scale;
  canvas.height = pic.height * scale;
  const c = canvas.getContext('2d');
  c.fillStyle = 'white';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(pic, 0, 0, canvas.width, canvas.height);
  pic.close();
  const fetchLocal = `const localData=${JSON.stringify({ chi_sim: assets.chi, eng: assets.eng })};
 self.fetch=async function(url){const a=localData[String(url).split('/').pop().split('.')[0]];if(!a)throw Error('offline');const s=atob(a),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return new Response(b)};`;
  const url = URL.createObjectURL(
    new Blob([fetchLocal, bytes(assets.core), '\n;', bytes(assets.worker)], {
      type: 'application/javascript',
    }),
  );
  let worker;
  try {
    worker = await Tesseract.createWorker('chi_sim+eng', 1, {
      workerPath: url,
      workerBlobURL: false,
      corePath: 'offline.js',
      langPath: 'https://offline.invalid/',
      cacheMethod: 'none',
      logger: (m) => {
        if (m.status === 'recognizing text') progress(Math.round(m.progress * 100));
      },
    });
    await worker.setParameters({ tessedit_pageseg_mode: '6' });
    return (await worker.recognize(canvas)).data.text;
  } finally {
    await worker?.terminate();
    URL.revokeObjectURL(url);
  }
}
function pickPhoto(camera) {
  pickFile(
    'image/*',
    async (file) => {
      const run = ++scanSession,
        target = cur;
      pop('铭牌识别', '<p id="scan">正在加载离线中文字库…</p>');
      const panel = $('#scan');
      try {
        const text = await recognize(file, (p) => (panel.textContent = '正在识别 ' + p + '%')).finally(() =>
          window.Native?.clearPhoto(),
        );
        if (run !== scanSession || cur !== target || !panel.isConnected) return;
        pop(
          '核对铭牌信息',
          `<p>识别结果可能有误。只会填入下方非空参数，请先核对。</p><textarea rows="5" readonly>${esc(text || '未检测到文字，请使用清晰、正对铭牌的照片。')}</textarea>${phasesPlate(cur).length ? '<label>铭牌所属相别<select id="scanPhase"><option value="A">A 相</option><option value="B">B 相</option><option value="C">C 相</option></select></label>' : ''}<div class="fields mt">${Object.entries(
            suggestions(text),
          )
            .filter(([, val]) => val)
            .map(
              ([key, val]) => `<label>${labels[key]}<input data-scan="${key}" value="${esc(val)}"></label>`,
            )
            .join('')}</div><div class="modalfoot">${btn('确认填入', 'applyScan()', 'primary')}</div>`,
        );
      } catch (e) {
        panel.textContent = '识别失败，请使用新版浏览器或系统 WebView，换一张清晰的照片重试。';
        console.error(e);
      }
    },
    camera,
  );
}
function applyScan() {
  for (const el of all('[data-scan]'))
    if (el.value.trim()) {
      let key = el.dataset.scan,
        phase = $('#scanPhase')?.value;
      if (phase && key === 'serial') key = 'no' + phase;
      if (phase && key === 'made' && cur.type !== 'ct') key = 'made' + phase;
      if (phase && key === 'model' && cur.type === 'moa') key = 'mod' + phase;
      cur.v[key] = el.value.trim();
    }
  invalidate();
  save();
  modal.close();
  goto(1);
}
function back() {
  if (modal.open) modal.close();
  else if (cur) page();
  else if (view !== 'home') page();
  else if (window.Native) Native.home();
}
page();

function rawCSV(rs) {
  const table = [
    [
      '运行单位',
      '安装部位',
      '设备类型',
      '系统编号',
      '电压等级 (kV)',
      '试验日期',
      '试验依据',
      '试验人员',
      '项目',
      '测点',
      '字段',
      '原始值',
      '计算值',
      '判据与核查',
    ],
  ];
  for (const r of rs) {
    const { v } = r,
      { calc, items, voltageNotes } = inspect(r);
    function row(...cells) {
      table.push([v.unit, v.location, kinds[r.type], v.code, voltageNumber(v.system)??'', v.date, reportBasis(r), v.tester, ...cells]);
    }
    for (const text of voltageNotes) row('电压等级核查', '', '', '', '', text);
    for (const key of ['weather', 'temp', 'rh', 'basis', 'cycle', 'last', ...plate(r)])
      if (filled(v[key])) row('基本信息', '', key==='system'?systemLabel(r):labels[key], v[key]);
    if (['ct', 'pt'].includes(r.type))
      terminals(r).forEach((t, i) =>
        ['ratio', 'class', 'va'].forEach((p, j) =>
          row('二次绕组', t, ['额定变比', '准确等级', '额定容量（VA）'][j], v[p + (i + 1)]),
        ),
      );
    for (const [name, ...keys] of phasesPlate(r))
      keys.forEach((key, i) => row('分相铭牌', phases[i], name, v[key]));
    for (const g of active(r))
      for (const [pos, ...keys] of g.rows)
        keys.forEach((key, i) => {
          if (filled(v[key]) || filled(calc[key]))
            row(
              g.title,
              pos,
              g.heads[i + 1],
              v[key],
              calc[key],
              items
                .filter((x) => x.key === key)
                .map((x) => ({ review: '复核', ok: '范围内', warn: '异常' })[x.level] + ' ' + x.text)
                .join(' / '),
            );
        });
    for (const [key,name] of [['clDiff','合闸同期差'],['opDiff','分闸同期差']])
      if (filled(calc[key])) row('同期性（三相计算）',name,'ms','',calc[key]);
    toolsUsed(r).forEach((t, i) =>
      Object.entries(t).forEach(([key, val]) => row('试验设备', i + 1, labels[key], val)),
    );
    for (const key of ['note', 'verdict', 'review', 'reviewDate', ...(v.reviewReason?['reviewReason']:[])]) row('试验结论', '', labels[key], v[key]);
  }
  const quote = (x) => {
    let s = String(x ?? '');
    if (/^[\s]*[=@+-]/.test(s) && numeric(s) === null) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    '\ufeff' + table.map((a) => Array.from({ length: table[0].length }, (_, i) => quote(a[i])).join(',')).join('\r\n')
  );
}
function exportRaw(ids) {
  if (!ids.length) return alert('请先选择记录');
  saveFile(
    '现场原始记录-' + localDate() + '.csv',
    'text/csv',
    new TextEncoder().encode(rawCSV(ids.map(rid))),
  ).catch((e) => alert(e.message));
}
function invalidate() {
  if (cur.v.verdict !== '待复核' || cur.v.review || cur.v.reviewDate || cur.v.reviewReason) {
    cur.v.verdict = '待复核';
    cur.v.review = '';
    cur.v.reviewDate = '';
    cur.v.reviewReason = '';
    toast('记录已变更，请重新核查结论');
  }
}
