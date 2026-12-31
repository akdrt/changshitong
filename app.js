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
  assets: 'M3 4h18v5H3zM5 9v12h14V9M10 13h4',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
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
  newMoa = null,
  step = 0,
  view = 'home',
  selected = new Set(),
  localEntry = {id:null, carried:[]},
  localDefaults = {},
  deletedTrials=[], lastBackup="",
  timer,
  storageError = false;
try {
  const stored = JSON.parse(localStorage.getItem(storeKey));
  if (stored) {
    db = {records:stored.records, meta:stored.meta, devices:stored.devices||[]};
    if(Array.isArray(stored.deletedTrials))deletedTrials=stored.deletedTrials.slice(0,10);
    lastBackup=stored.lastBackup||'';
    if (stored.localDefaults?.constructor===Object) localDefaults=stored.localDefaults;
    if (Array.isArray(stored.localEntry?.carried)) localEntry=stored.localEntry;
    if (Array.isArray(stored.bookIds)) selected = new Set(stored.bookIds.filter(id=>db.records.some(r=>r.id===id)));
  }
} catch {
  storageError = true;
}
function toast(text) {
  clearTimeout(timer);
  $('#toast').textContent = text;
  timer = setTimeout(() => ($('#toast').textContent = ''), text.length>24?3500:1800);
}
function storeBook(data, ids, trash=deletedTrials, entry=localEntry) {
  localStorage.setItem(storeKey, JSON.stringify({...data, bookIds:[...ids],localEntry:entry,localDefaults,deletedTrials:trash,lastBackup}));
}
function storageUsage() {
  try {
    // Chromium localStorage charges key and value lengths. Other WebViews
    // may use different quotas, so this estimate never gates a write.
    let used=0;
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      used+=key.length+(localStorage.getItem(key)?.length||0);
    }
    const ratio=used/(5*1024*1024);
    return '<p id="storageUsage">本机存储约 '+Math.ceil(used/1024)+' KB / 5 MB（估算 '+(ratio*100).toFixed(1)+'%）</p>'+
      (ratio>=.8?'<p class="notice">空间即将用完，请先导出备份，再清理历史记录和最近删除。</p>':'');
  } catch {return '<p class="notice">无法读取本机存储，请先导出备份。</p>';}
}
// Do not publish a new task/profile or change field carry-over until the
// complete book is on disk. Existing unsaved readings stay available to export.
function saveNew(next,entry=localEntry) {
  try {storeBook(next,selected,deletedTrials,entry);}
  catch {
    alert('本机存储不足或不可用，未新建。请先备份并清理历史记录。');
    return false;
  }
  db=next;
  localEntry=entry;
  storageError=false;
  return true;
}
function save() {
  try {
    storeBook(db, selected);
    storageError = false;
  } catch {
    storageError = true;
    toast('更改未保存，离开前请导出备份并清理空间');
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
  ['home', '任务', 'form'],
  ['assets', '设备', 'assets'],
  ['reports', '报告', 'report'],
  ['library', '我的', 'person'],
];
const brand = `<div class="brand"><img src="${$('link[rel=icon]').href}" alt="">场试通</div>`;
function page(which = 'home') {
  commitActiveStructure();
  window.Native?.keepScreenOn?.(false);
  newMoa = null;
  cur = null;
  view = which;
  modal.close();
  const nav =
    '<nav>' +
    navs.map(([id, title, s]) => btn(title, `page('${id}')`, id === which ? 'sel' : '', s)).join('') +
    '</nav>';
  dom.innerHTML = `<aside class="side">${brand}${nav}<small>离线版 3.0.8 · 数据保存在本机</small></aside><div class="outer"><main><div class="bar phone">${brand}${btn('备份与恢复', 'backup()', 'icon', 'save')}</div>${storageError ? '<div class="notice">有更改未保存或存储不可用，请在离开前导出备份。</div>' : ''}<div id="content"></div></main></div><div class="foot phone">${nav}</div>`;
  ({ home, assets:assetPage, reports, library })[view]();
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
    const exact=k=>Number(normalize(kinds[k])===q);
    for (const k of familyOf[id].split(' ').sort((a,b)=>exact(b)-exact(a))) {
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
 <p class="mt">切换组合会重选项目，已填数据保留。</p>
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
  if(!count){taskFilter='all';taskQuery='';}
  $('#content').innerHTML =
    `<div class="bar intro"><h1>试验任务</h1>${btn('新建记录', 'picker()', 'primary', 'plus')}</div>
 ${count ? `${taskTabs()}<div class="search">${icon('find')}<input id="taskSearch" type="search" placeholder="搜索设备、场站或试验性质" oninput="records(this.value)"></div>` : ''}
 ${count?'<div id="records"></div>':''}
 <div class="spread section"><h2>常用设备</h2>${btn('全部模板', 'picker()', '', 'right')}</div><div class="types">${devices(Object.keys(quick))}</div>
 <button type="button" class="importLauncher" onclick="importReadings()">${icon('save')}<span>导入仪器日志<small>CSV、TSV、XLSX</small></span>${icon('right')}</button>
 ${count?'':'<div id="records" hidden></div>'}`;
  if(count)$('#taskSearch').value=taskQuery;
  records(taskQuery);
}
function trialLabel(v) {
  return v.nature==='预防性试验' ? '预试' : v.nature==='交接试验' ? '交接' : '';
}
function records(q) {
  taskQuery=q;
  const level = q.trim().match(/^(\d+(?:\.\d+)?)\s*kv$/i);
  const records = db.records.filter(taskVisible).filter((r) => level ? voltageNumber(r.v.system)===+level[1] :
    [r.v.unit, r.v.code, ...hardwareNumbers(r), r.v.nature, trialLabel(r.v), voltageText(r), kinds[r.type], r.v.location, r.v.model, r.type]
      .join(' ')
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  const list=$('#records');
  if(!records.length){
    list.innerHTML=`<div class="empty">${icon('form')}<h3>${q ? '没有匹配的记录' : '此分类暂无任务'}</h3><p>${q ? '请更换关键词' : '选择设备开始填写'}</p></div>`;
    return;
  }
  // Reuse the unchanged cards while typing. A new inspection snapshot
  // invalidates the card, including its progress and completion state.
  list.cards??=new WeakMap();
  const cards=records.map(r=>{
    const result=inspect(r);
    let card=list.cards.get(result);
    if(!card){
      card=document.createElement('div');
      card.className='taskItem';
      card.innerHTML=recordLine(r,false,result)+taskLink(r);
      list.cards.set(result,card);
    }
    return card;
  });
  let stack=list.firstElementChild;
  if(!stack?.classList.contains('stack')){
    stack=document.createElement('div');
    stack.className='stack';
    list.replaceChildren(stack);
  }
  if(stack.childElementCount!==cards.length || cards.some((card,i)=>card!==stack.children[i]))
    stack.replaceChildren(...cards);
}
const rid = (id) => db.records.find((r) => r.id === id);
function recordLine(r, select = false, result = inspect(r)) {
  const id = r.id,
    { v } = r,
    n = result.warnings.length,
    status = v.verdict==='合格' && passBlockers(r,result).length ? '待复核' : v.verdict;
  return `<div class="record">${select ? `<input aria-label="选择记录" type="checkbox" ${selected.has(id) ? 'checked' : ''} onchange="choose('${id}',this.checked)">` : glyph(r.type)}<button class="grow" onclick="${select ? 'this.previousElementSibling.click()' : `edit('${id}')`}">${esc(v.location || kinds[r.type])}${trialLabel(v)?'<span class="trialLabel">'+trialLabel(v)+'</span>':''}<small>${select?'<span class="bookIndex" data-id="'+id+'"></span>':''}${[v.unit, v.location ? kinds[r.type] : '', voltageText(r), v.date || (r.planDate && '计划 '+r.planDate), select && v.code, v.tester].filter(Boolean).map(x=>'<span class="entryText">'+esc(x)+'</span>').join(' · ')}</small></button><small class="${n ? 'warn' : ''}">${n ? n + ' 项异常' : esc(status)}</small>${select ? '' : btn('更多', `menu('${id}')`, 'icon', 'more')}</div>`;
}
function menu(id) {
  const r=rid(id), repeatable=canRetest(r);
  const other=r.type==='moa' ? choices.nature.find(n=>n!==r.v.nature) : '';
  const separate=other ? btn('另建'+other, `confirmMoaArchive('${id}')`, 'tint') : '';
  pop(
    '管理记录',
    `<div class="actions mt">${btn('编辑', `edit('${id}')`)}${separate}${repeatable?btn('同设备新试验',`duplicate('${id}',true)`,'tint'):''}${btn('复制为新设备', `duplicate('${id}')`)}${btn('预览报告', `preview(['${id}'])`)}${btn('删除', `removeRecord('${id}')`, 'danger')}</div><p class="mt">${repeatable?'同设备新试验沿用安装位置、设备编号、铭牌和项目，请重新核对试验条件及仪器。<br>':''}复制为新设备保留规格及仪器，清空编号。新记录不带入实测值和结论。</p>`,
  );
}
// A different trial needs a new ID. Copy device details, never readings,
// comparison values, conditions, instruments or sign-off, even for hidden groups.
function confirmMoaArchive(id) {
  const source=rid(id);
  if (source?.type!=='moa') return;
  const nature=choices.nature.find(n=>n!==source.v.nature);
  pop('另建'+nature+'？',
    '<p class="mt">保留原'+esc(source.v.nature)+'记录。新档沿用设备信息、铭牌和项目，读数及对比值留空。</p>'+
    '<div class="spread modalfoot">'+btn('取消','modal.close()')+btn('另建'+nature,'','primary')+'</div>');
  $('#modal .primary').onclick=()=>{
    const next=fresh('moa');
    next.assetId=source.assetId||source.id;
    next.v.nature=nature;
    next.on=[...source.on];
    next.extra=JSON.parse(JSON.stringify(source.extra));
    for (const key of ['unit','location','code','serial',...commonPlate.moa.split(' '),
      ...phasesPlate(source).flatMap(row=>row.slice(1))]) {
      if (filled(source.v[key])) next.v[key]=source.v[key];
    }
    if (start(next,true)) toast('已另建'+nature+'，原记录已保留');
  };
}
// If a pending edit has outgrown the entire freed space, also try the
// deletion against the last saved book. Keep all other live edits in memory
// with the failed-save warning until they fit, or the user backs them up.
function persistCleanup(next,ids,trash,removeId) {
  try {
    storeBook(next,ids,trash);
    storageError=false;
  } catch {
    try {
      const saved=JSON.parse(localStorage.getItem(storeKey));
      if(!saved || !Array.isArray(saved.records))return false;
      if(removeId){
        saved.records=saved.records.filter(r=>r.id!==removeId);
        if(saved.bookIds)saved.bookIds=saved.bookIds.filter(id=>id!==removeId);
      }
      if(!trash.length && saved.deletedTrials)saved.deletedTrials=[];
      localStorage.setItem(storeKey,JSON.stringify(saved));
      storageError=true;
    } catch {return false;}
  }
  db=next;selected=ids;deletedTrials=trash;
  return true;
}
function removeRecord(id) {
  const record=rid(id);
  if(!record)return;
  const next={...db,records:db.records.filter(r=>r.id!==id)}, ids=new Set(selected);
  ids.delete(id);
  if(!storageError){
    if(!confirm('移到最近删除？本机可恢复最近 10 条任务。'))return;
    const trash=[record,...deletedTrials].slice(0,10);
    try {
      storeBook(next,ids,trash);
      db=next;selected=ids;deletedTrials=trash;
      return page();
    } catch { /* Request explicit permission before bypassing recovery. */ }
  }
  if(!confirm('本机空间不足，改为永久删除此记录（不进最近删除）？\n'+deviceTitle(record)+'\n此操作无法撤销，请先备份。'))return;
  if(!persistCleanup(next,ids,deletedTrials,id))return alert('存储不可用，未删除。请先导出备份。');
  if(storageError && deletedTrials.length &&
      confirm('记录已删除，仍有更改未保存。是否永久清空最近删除的 '+deletedTrials.length+' 条记录以腾出空间？')){
    if(!persistCleanup(next,ids,[],id))alert('未能清空最近删除，请导出备份。');
  }
  page();
}
function canRetest(r){
  return r.type!=='instrument' && (plate(r).includes('serial') || phasesPlate(r).length>0);
}
function duplicate(id, same=false) {
  start(copyTrial(rid(id),same),true);
}
function copyTrial(r,same) {
  const a = fresh(r.type);
  if(same) a.assetId=r.assetId||r.id;
  if (!same) a.tools = JSON.parse(JSON.stringify(r.tools));
  a.extra = JSON.parse(JSON.stringify(r.extra));
  a.on = [...r.on];
  for (const k of [
    ...plate(r),
    'dcOrder',
    'omit_factory',
    'omit_previous',
    'unit',
    'nature',
    'basis',
    'count',
    ...range(5).flatMap((i) => ['term', 'ratio', 'va', 'class'].map((p) => p + i)),
  ])
    if (r.v[k] && ![...meterFields,'moaPhases','serial', 'tempR', 'tempP', 'irRange','oilStage','oilElectrode','absTemp','lossTemp','lossVoltage'].includes(k)) {
      a.v[k] = r.v[k];
      if(isPreset(r.v,k)) a.v['preset_'+k]=r.v[k];
    }
  if(same){
    if (filled(r.v.cycle)) a.v.cycle=r.v.cycle;
    if (r.v.date && r.v.date<a.v.date && r.v.review && r.v.reviewDate && r.v.verdict==='合格' &&
        !passBlockers(r).length) a.v.last=r.v.date;
    for(const k of ['location','code','serial',...phasesPlate(r).flatMap(row=>row.slice(1))])
      if(filled(r.v[k]))a.v[k]=r.v[k];
    for(const k of [...meterFields,'plateNote','gasTemp','ops','sampleNo','sampleTime','oilTemp','tempF'])delete a.v[k];
  }
  return a;
}
function create(type, ids) {
  const r = fresh(type);
  if (ids) r.on = ids.split(' ');
  if(view==='assets')return registerDevice(r);
  start(r);
}
// Only configurable defaults live on this phone. Never copy readings, ratings
// that determine limits, or signatures into a new device.
function defaultFields(r) {
  const shared = {...climateDefaults, tester:'', nature:choices.nature[0]};
  const device = {};
  if (plate(r).includes('hz') && r.type!=='other') device.hz='50';
  if (['ct','pt'].includes(r.type)) device.count=windingCount(r.type);
  if (r.type==='tr') Object.assign(device,{phase:'三相',tap:initialTaps});
  return {shared,[r.type]:device};
}
function defaultSections() {
  return cur?defaultFields(cur):Object.assign({},...['ct','pt','tr'].map(type=>defaultFields(fresh(type))));
}
function configureDefaults(reset=false) {
  const sections=defaultSections();
  const body=Object.entries(sections).map(([scope,base])=>{
    if (!Object.keys(base).length) return '';
    const values=reset?base:{...base,...localDefaults[scope]};
    return panel(scope==='shared'?'所有设备':kinds[scope],fields(Object.keys(base),values,scope));
  }).join('');
  pop('新建默认值','<p class="mt">仅在本机生效。保存后用于新记录，已有记录保持原样。</p>'+body+
    '<div class="spread modalfoot">'+btn('恢复初始值','configureDefaults(true)')+btn('保存默认值','saveDefaults()','primary')+'</div>');
}
function saveDefaults() {
  const sections=defaultSections(), next={...localDefaults};
  for(const [scope,base] of Object.entries(sections)){
    next[scope]={};
    for(const [key,initial] of Object.entries(base)){
      const el=$('#modal [data-bind="'+scope+'"][data-key="'+key+'"]'), value=el.value.trim();
      if (value && (['temp','rh','hz'].includes(key) && !/^-?\d+(?:\.\d+)?$/.test(value) ||
        key==='rh' && (+value<0 || +value>100) || key==='hz' && +value<=0)) {
        el.setCustomValidity(key==='rh'?'请输入 0 到 100 之间的湿度':key==='hz'?'请输入正数':'请输入数字');
        el.reportValidity();
        el.oninput=()=>el.setCustomValidity('');
        return;
      }
      if(value!==initial) next[scope][key]=value;
    }
  }
  const previous=localDefaults;
  localDefaults=next;
  save();
  if(storageError) {localDefaults=previous;return;}
  modal.close();
  toast('已保存，下次新建时生效');
}
function applyDefaults(r,copied) {
  for(const [scope,base] of Object.entries(defaultFields(r))) {
    for(const [key,initial] of Object.entries(base)){
      if(copied && !['tester','temp','rh'].includes(key)) continue;
      const value=localDefaults[scope]?.[key] ?? initial;
      if(!value && !initial) continue;
      r.v[key]=value;
      if(value && (['temp','rh','hz','phase','count','tap','tester'].includes(key) || value!==initial))
        r.v['preset_'+key]=value;
    }
  }
}
// Keep the last locally started entry separate from received records.
// Neither the pointer nor the carried-field flags leave this phone.
function start(r, copied=false) {
  const last=rid(localEntry.id)?.v;
  const entry={id:r.id,carried:[]};
  applyDefaults(r,copied);
  const carry=k=>{
    if (filled(last?.[k]) && !isPreset(last,k)) {
      r.v[k]=last[k];
      entry.carried.push(k);
    }
  };
  if (!copied && !filled(r.v.unit)) carry('unit');
  if (filled(r.v.unit) && r.v.unit===last?.unit && r.v.date===last.date && r.v.date===localDate()) {
    // Nature selects DL/T 596 or GB 50150. Only an explicit preference or
    // a deliberate duplicate may change the default for a new record.
    if (!r.v.preset_tester) carry('tester');
    carry('weather');
  }
  if(!saveNew({...db,records:[r,...db.records]},entry))return false;
  edit(r.id, !copied);
  return true;
}
function edit(id, creating=false) {
  commitActiveStructure();
  modal.close();
  cur = rid(id);
  if(cur.planDate && !cur.v.date && !cur.started){
    cur.v.date=localDate();cur.started=true;save();
  }
  newMoa = creating && cur.type==='moa' ? cur : null;
  goto(0);
}
function panel(title, body) {
  return `<section class="panel"><h3>${esc(title)}</h3>${body}</section>`;
}
// Display units separately without changing the catalog, imports or report headers.
function fieldCaption(title) {
  const m = title.match(/^(.+?)\s+\(([^()]{1,16})\)$/);
  return m ? esc(m[1]) + ' <span class="fieldUnit">' + esc(m[2]) + '</span>' : esc(title);
}
function isPreset(v,key) {
  return filled(v[key]) && v['preset_'+key]===v[key];
}
function input(k, obj = cur.v, label = labels[k], bind = 'v', wide = false, placeholder = '') {
  const terminal = bind==='v' && /^term[1-5]$/.test(k) && !filled(obj[k]);
  const v = esc(terminal ? placeholder : obj[k]),
    attrs = `data-key="${esc(k)}" data-bind="${bind}"`;
  const control = choices[k]
    ? `<select ${attrs}>${['nature', 'count', 'verdict','moaPhases','ctptPhases'].includes(k) ? '' : '<option value="">请选择</option>'}${choices[k].map((s) => `<option value="${esc(s)}" ${s === obj[k] ? 'selected' : ''}>${s}</option>`).join('')}</select>`
    : ['note', 'summary', 'plateNote', 'reviewReason'].includes(k)
      ? `<textarea ${attrs} rows="2" maxlength="480">${v}</textarea>`
      : `<input ${attrs} type="${['date', 'reviewDate', 'due', 'last'].includes(k) ? 'date' : 'text'}" maxlength="120" value="${v}" placeholder="${esc(placeholder)}">`;
  const inherited = bind==='v' && localEntry.id===cur.id && localEntry.carried.includes(k);
  return `<label class="${wide ? 'wide' : ''}"${(bind==='v'||bind==='trial') && (terminal || isPreset(obj,k))?' data-auto="预设"':inherited?' data-auto="带入"':''}>${fieldCaption(label || k)}${control}</label>`;
}
const formLabels = { tap: '高压分接档位（逗号分隔）', tool: '仪器名称', number: '仪器编号', due: '有效期至' };
const fields = (keys, obj = cur.v, bind = 'v') =>
  `<div class="fields">${keys.map((key) => input(key, obj, formLabels[key] || labels[key], bind, ['unit', 'location', 'note', 'reviewReason', 'basis', 'plateNote', 'tap'].includes(key))).join('')}</div>`;
function goto(i, keep = false) {
  commitActiveStructure();
  window.Native?.keepScreenOn?.(i===2 && !isProfile());
  if(isProfile())return profilePage();
  const pos = window.scrollY;
  step = i;
  if (i!==0) newMoa=null;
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
    <label>${fieldCaption(systemLabel(r))}<input data-key="system" data-bind="v" inputmode="decimal" maxlength="16" placeholder="输入或选择" value="${esc(value)}" list="voltageOptions"></label>
    <datalist id="voltageOptions">${systemLevels.map(n=>`<option value="${n}">${n} kV</option>`).join('')}</datalist>
    <div class="levelChoices">${['10','35','110','220'].map(n=>`<button type="button" aria-pressed="${voltageNumber(value)===+n}" onclick="chooseLevel(this)" data-level="${n}">${n} kV</button>`).join('')}</div>
    <small id="voltageHint">${voltageHint(value)}</small></div>`;
}
function voltageHint(value) {
  return filled(value) && !voltageNumber(value) ? '请以 kV 填正数，例如 0.4、10 或 35。' :
    '';
}
function chooseLevel(button) {
  const field=$('.voltageField input');
  field.value=button.dataset.level;
  field.dispatchEvent(new Event('input',{bubbles:true}));
}
function basic() {
  return (
    (cur.planDate?'<small>计划日期　'+esc(cur.planDate)+'</small>':'') + panel(
      '场站与设备',
      fields(['unit', 'location', 'code', 'date', 'nature', 'tester']) + voltageField(cur) +
        '<div class="info" id="ref">' +
        reference() +
        '</div>',
    ) +
    panel(
      '现场条件与周期',
      fields(sharedFields(cur,[...climateKeys, 'cycle', 'last'])) +
        input(
          'basis',
          cur.v,
          specialist[cur.type] ? '试验依据（标准或文件编号）' : labels.basis,
          'v',
          true,
        ) + '<div class="actions mt">'+btn('新建默认值','configureDefaults()','tint')+'</div>',
    )
  );
}
function reference() {
  return specialist[cur.type] ? '请填写专项依据，留空将标为待核实。' : '试验依据　' + std(cur.v);
}
function trialConditions(r) {
  const keys=plate(r);
  return ['ctptPhases','moaPhases','megger','irRange','secondaryMegger','secondaryRange','tempR','tempP','tempF','absTemp',
    'lossTemp','lossVoltage','oilStage','oilElectrode','oilTemp','gasTemp'].filter(k=>keys.includes(k));
}
function conditionInputs(r,keys,bind='v') {
  return fields(keys,r.v,bind)+(keys.includes('secondaryMegger')?
    '<small>二次回路、二次绕组或铁心另用仪表时，请单填电压和量程。留空沿用主表。</small>':'');
}
function editConditions() {
  const keys=sharedFields(cur,climateKeys).concat(trialConditions(cur));
  const split=cur.projectConditions && ['temp','rh','megger','irRange'].some(key=>
    Object.values(cur.projectConditions).some(obj=>Object.hasOwn(obj,key)));
  pop('试验条件',(split?'<p class="levelNote">温湿度或主兆欧表已按分项保存，见下方分项试验条件。</p>':'')+
    conditionInputs(cur,keys,'trial')+projectDetails(cur)+
    '<div class="spread modalfoot">'+btn('取消','modal.close()')+btn('保存条件','','primary')+'</div>');
  $('#modal .primary').onclick=()=>{
    let changed=false;
    for(const k of keys){
      const value=$('#modal [data-key="'+k+'"]').value.trim();
      if(value===(k==='moaPhases'?moaScope(cur.v):k==='ctptPhases'?ctptScope(cur.v):cur.v[k]||''))continue;
      cur.v[k]=value;
      delete cur.v['preset_'+k];
      changed=true;
    }
    modal.close();
    if(changed){invalidate();save();goto(2,true);}
  };
}
function nameplate() {
  const r = cur,
    v = r.v,
    isCT = ['ct', 'pt'].includes(r.type);
  let s = `<div class="actions mt">${btn('拍照识别', 'pickPhoto(true)', 'tint', 'camera')}${btn('从相册识别', 'pickPhoto(false)')}</div>`;
  if (isCT)
    s += panel(
      '绕组配置',
      fields(['count']) +
        terminals(r)
          .map(
            (a, i) =>
              `<div class="measure two"><strong>第 ${i + 1} 组</strong>${input('term' + (i + 1), v, '端子', 'v', false, defaultTerminal(r, i + 1))}${input('ratio' + (i + 1), v, r.type === 'ct' ? '额定电流比 (A)' : '额定电压比 (kV)', 'v', false, r.type === 'ct' ? '如 300/5' : '如 10/0.1')}${input('class' + (i + 1), v, '准确等级')}${input('va' + (i + 1), v, '额定容量 (VA)')}</div>`,
          )
          .join(''),
    );
  const conditions=trialConditions(r);
  s += panel(
    '铭牌参数',
    (r.type === 'tr' ? comparisonOptions(['factory', 'previous']) : '') +
    voltageField(r) + fields(plate(r).filter(k=>k!=='system' && !conditions.includes(k))),
  );
  if(conditions.length)s+=panel(isProfile()?'预设试验条件':'试验条件',conditionInputs(r,conditions));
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
    `<label>项目名称<input id="customTitle" maxlength="45"></label><label class="mt">测点名称（用逗号分隔）<textarea id="points" maxlength="500">A相,B相,C相</textarea></label><p>限值仅适用于本次记录。</p><div class="actions mt">${btn('添加', 'commitCustom()', 'primary')}${btn('取消', 'chooseTests()')}</div>`,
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
  return `<div class="comparison"><div class="filterBar"><strong>对比选填</strong>${kinds.map((k) =>
    `<label><input type="checkbox" id="use_${k}" ${useReference(cur.v, k) ? 'checked' : ''} onchange="toggleReference('${k}',this.checked)">${referenceLabels[k]}</label>`
  ).join('')}</div></div>`;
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
  const action=step===2?btn('试验条件','editConditions()','tint'):btn('核对铭牌','goto(1)');
  if(!info.length && !systemTypes.has(r.type))return step===2?action:'';
  const level = voltageText(r) || (filled(r.v.system) ? '电压等级无效' : '电压等级未填');
  // The transformer reminder is also in entryHelp. Keep all limits and warnings inline.
  const notes = info.filter(t=>step===3 || !t.startsWith('绕组直阻的相间差'));
  return `<div class="voltageLine spread"><strong>${esc(r.v.nature)} · ${esc(level)}</strong>${action}</div>` +
    notes.map(t=>'<p class="levelNote">'+esc(t)+'</p>').join('');
}
function entryHelp() {
  const hints = ['连填跳过已填读数。修改单个测点可用快填或拍照。空白项目不导出。'];
  if (hasIRFields(cur)) hints.push('绝缘电阻可填 ∞、OL、超量程或 >10000 等示值。量程上限在试验条件中填写。');
  if (referenceKinds(cur).length) hints.push('关闭对比后保留已填值，核查和报告将略去这些值。');
  if (cur.type==='tr' && cur.on.includes('dc')) {
    hints.push('直阻按容量和接法核查相间差。报告只列本次实测和相间差。切换端子顺序会保留对应读数。');
    const dc = active(cur).find(g=>g.id==='dc');
    if (dc?.hint) hints.push(dc.hint);
  }
  pop('填写说明', hints.map(t=>'<p class="mt">'+esc(t)+'</p>').join(''));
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
function usePlateRatios() {
  const keys=active(cur).find(g=>g.id==='ratio').rows.map(row=>row[1].slice(1))
    .filter(k=>filled(cur.v[k]) && filled(cur.v[ratioPlateKey(k)]));
  if (!keys.length || !confirm('将清除 '+keys.length+' 个原填额定变比，改用对应绕组的铭牌值。实测读数保留，确定继续？')) return;
  for (const key of keys) delete cur.v[key];
  invalidate();
  const opened=all('#stage details').map(el=>el.open);
  save(); goto(2,true);
  all('#stage details').forEach((el,i)=>el.open=opened[i]);
}
function projectOptions(g) {
  if(g.id==='ac' && cur.type==='cable')
    return '<p class="levelNote">逐相填写结果。合格时填“通过”，其他情况如实记录，说明写入备注。</p>';
  if (g.id==='ratio') {
    const legacy=g.rows.some(row=>filled(cur.v[row[1].slice(1)]));
    return '<p class="levelNote">直接填仪器显示的变比，或填两侧实测值，自动计算一次 ÷ 二次。</p>'+
      (legacy?btn('原填值改用铭牌','usePlateRatios()','tint'):'');
  }
  if (g.id==='timing' && !cur.on.includes('wholeTime'))
    return '<p>整机数据请单独记录，勿填入 A 相。</p>'+btn('录入整机时间与同期性','addWholeTime()','tint');
  if(g.id==='dc'){
    const taps=dcTaps(cur.v);
    const scope=taps.length>1?`<label class="terminalOrder">本次直阻档位<select id="dcTap" onchange="setDcTap(this)"><option value="">全部档位</option>${taps.map(t=>`<option value="${esc(t)}" ${t===cur.v.dcTap?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`:'';
    if(!parts(cur.v).some(p=>!p.neutral))return scope;
    return scope+`<label class="terminalOrder">线间端子顺序<select id="dcOrder" onchange="setDcOrder(this.value)"><option value="CA">AB、BC、CA</option><option value="AC" ${cur.v.dcOrder==='AC'?'selected':''}>AB、AC、BC</option></select></label>`;
  }
  return '';
}
function setDcTap(el) {
  const tap=el.value;
  const allRows=groups({...cur,v:{...cur.v,dcTap:''}}).find(g=>g.id==='dc').rows;
  const selected=groups({...cur,v:{...cur.v,dcTap:tap}}).find(g=>g.id==='dc').rows;
  const keep=new Set(selected.map(row=>row[3]));
  if(tap && allRows.some(row=>!keep.has(row[3]) && filled(cur.v[row[3]]))){
    el.value=cur.v.dcTap||'';
    return toast('其他档位已有实测，请先核对读数');
  }
  cur.v.dcTap=tap;
  invalidate();save();goto(2,true);
}
// Reference indices refer to the original group, before optional columns are removed.
function comparisonKeys(raw) {
  const keys = new Set();
  for (const g of raw) {
    if (g.id==='hv') for(const c of ABC) {
      keys.add('refU'+c);
      keys.add('i0'+c);
    }
    if (g.id==='sectionU') for(const row of g.rows) keys.add(row[1]);
    for (const spec of Object.values(referenceFields(cur, g.id))) {
      g.rows.forEach((row,i) => row.forEach((key,j) => {
        if (j && (spec.rows?.includes(i) || spec.cols?.includes(j))) keys.add(key);
      }));
    }
  }
  return keys;
}
function measurementFields(g, row, refs) {
  function cell(j, caption = g.heads[j]) {
    const key = row[j], auto = key.startsWith('=');
    const kind = auto ? 'computed' : refs.has(key) ? 'reference' : 'reading';
    if (g.id==='ratio') {
      const ct=cur.type==='ct';
      caption=['',filled(cur.v[key.slice(1)])?'额定变比（原填）':'额定变比（铭牌）',
        ct?'一次电流 (A)':'一次电压 (V)',ct?'二次电流 (A)':'二次电压 (V)','实测变比'][j];
    }
    const outside = excludedPhase(g,row,j);
    return `<label data-field="${kind}"${outside?' data-excluded':''}>${fieldCaption(caption)}<input data-bind="v" data-key="${esc(key)}"
      aria-label="${esc(row[0]+' '+(g.id==='ratio'?caption:g.heads[j]))}" ${isIRCell(g,row,j)?'list="meterSymbols"':withstandInputs(g.id,row,key)?'list="acResults"':''}
      maxlength="80" ${auto ? 'readonly placeholder="自动"' : ''} value="${esc(cur.v[key])}"></label>`;
  }
  const columns = row.slice(1).map((_,i)=>i+1);
  if (g.id === 'ratio') return [1,4,2,3].map(j=>cell(j)).join('');
  if (g.id !== 'w') return columns.map(j=>cell(j)).join('');
  // Group by test period on screen only. The paper form alternates before/after per phase.
  const phases = columns.filter(j=>/^[ABC]相[前后] /.test(g.heads[j]));
  const setup = windingColumns(g,columns.filter(j=>!phases.includes(j)));
  return ['前','后'].map(period=>
    `<div class="period">耐压${period}绝缘电阻 <span class="fieldUnit">MΩ</span></div>` +
    phases.filter(j=>g.heads[j].includes('相'+period)).map(j=>cell(j,g.heads[j].slice(0,2))).join('')
  ).join('') + `<div class="conditions ${setup.length===3?'':'two'}">${setup.map(j=>cell(j)).join('')}</div>`;
}
function tests() {
  const {raw, visible:gs} = recordView(cur), refs = comparisonKeys(raw);
  return (
    `<div class="spread testBar"><h2>已选 ${gs.length} 项</h2><div class="actions">${btn('填写说明','entryHelp()')}${btn('选择项目', 'chooseTests()', 'tint', 'plus')}</div></div>` +
    voltageSummary(cur) + comparisonOptions(referenceKinds(cur)) +
    '<datalist id="acResults"><option>通过</option><option>未通过</option><option>未试验</option><option>待复核</option></datalist>'+
    (hasIRFields(cur)?'<datalist id="meterSymbols"><option value="∞"></option><option value="OL"></option><option value="超量程"></option></datalist>':'') +
    gs.map((g,i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="grow">${g.id === 'w' && cur.type!=='box' ? '绕组绝缘电阻与交流耐压' : esc(g.title)}</span><small id="status${g.id}"></small></summary>
 ${g.phaseScope && g.phaseScope!=='ABC'?'<p class="levelNote">试验相别 · '+g.phaseScope+'　可在试验条件修改</p>':''}${projectOptions(g)}${g.hint && !['w','dc'].includes(g.id) ? `<p class="levelNote">${esc(g.hint)}</p>` : ''}${!g.rows.length ? btn('请先补全铭牌', 'goto(1)') : `<div class="actions fieldActions">${fieldButtons(g,i)}${btn('批量录入', 'batchEntry('+i+')', 'tint')}${btn('导入数据', 'importReadings('+i+')', '')}</div>`}
 ${g.rows.map(([label, ...cols], jRow) => `<div class="measure ${cols.length === 1 ? 'single' : cols.length === 2 || cols.length === 4 ? 'two' : ''}"><strong class="spread"><span>${esc(label)}</span>${cols.every(key => key.startsWith('=')) ? '<small>自动计算</small>' : `<span class="rowTools">${btn('拍照', `captureRow(${i},${jRow})`, 'capture')}${btn('快填', `keypad(${i},${jRow})`, 'capture tint')}</span>`}</strong>${measurementFields(g, g.rows[jRow], refs)}</div>`).join('')}<div id="results${g.id}"></div></details>`,
      )
      .join('') +
    panel(
      '试验仪器',
      cur.tools
        .map(
          (t, i) =>
            `<div class="spread"><small>仪器 ${i + 1}</small>${btn('移除', `removeTool(${i})`)}</div>${fields(['tool', 'spec', 'number', 'due'], t, 'tool' + i)}`,
        )
        .join('') +
        btn('常用仪器','pickTools()','tint')+
        btn('添加仪器', 'cur.tools.push({});save();goto(2,true)', '', 'plus') +
        `<datalist id="instrumentNumbers">${[...new Set(savedTools().map(t=>t.number))].map(n=>`<option>${esc(n)}</option>`).join('')}</datalist><datalist id="instruments">${instruments.map((s) => `<option>${s}</option>`).join('')}</datalist>`,
    )
  );
}
function savedTools() {
  const entries=new Map();
  for(const r of db.records)if(r!==cur)for(const t of r.tools)if(filled(t.number)&&filled(t.tool)){
    const key=JSON.stringify([t.number.trim(),t.tool,t.spec,t.due]);
    entries.set(key,t);
  }
  return [...entries.values()];
}
function pickTools(){
  const items=savedTools().filter(t=>!cur.tools.some(x=>x.number?.trim()===t.number.trim()));
  if(!items.length)return toast('暂无其他已记录名称和编号的仪器');
  pop('常用仪器',items.map((t,i)=>'<label class="chooser"><input type="checkbox" value="'+i+'"><span>'+
    esc(t.tool+' · '+t.number)+'<br><small>'+esc([t.spec,t.due?'有效期至 '+t.due:'有效期未填'].filter(Boolean).join(' · '))+
    (t.due && t.due<cur.v.date?' · 已过期':'')+'</small></span></label>').join('')+
    '<p id="toolNotice"></p><div class="spread modalfoot">'+btn('取消','modal.close()')+btn('加入记录','','primary')+'</div>');
  $('#modal .primary').onclick=()=>{
    const selected=all('#modal input:checked').map(el=>items[el.value]);
    if(new Set(selected.map(t=>t.number.trim())).size!==selected.length){
      $('#toolNotice').textContent='同一编号请选择一条校准记录';
      return;
    }
    modal.close();
    if(!selected.length)return;
    cur.tools=toolsUsed(cur).concat(selected.map(t=>({...t})));
    invalidate(true);save();goto(2,true);
  };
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
      if (key === 'number') el.setAttribute('list','instrumentNumbers');
      if (el.readOnly) el.value = a.calc[key] ?? '';
      if (el.closest('.measure')) {
        const label = el.parentElement;
        const muted = label.hasAttribute('data-excluded') && !filled(el.value) && !filled(a.calc[key]);
        label.classList.toggle('unselectedPhase',muted);
        if (muted) el.placeholder = '未选相';
        else if (el.readOnly) el.placeholder = key?.startsWith('=ref') ? '请填铭牌' : '自动';
        else el.placeholder = a.calc[key] ?? '';
      }
      if (!key) return;
      if (key.startsWith('actual')) el.parentElement.classList.toggle('ratioCalculated',!filled(el.value) && filled(a.calc[key]));
      for (const level of ['warn','ok','review']) el.parentElement.classList.toggle(level, a.byKey[key]?.level===level);
    });
  }
  if (step === 3) {
    const done=taskFinished(cur), action=$('.taskReview button:last-child');
    action.textContent=done?'恢复待完成':'标记填报完成';
    action.setAttribute('aria-label',action.textContent);
    const blocked=passBlockers(cur,a);
    const status=$('#passStatus'), verdict=$('[data-key="verdict"]');
    verdict.querySelector('option[value="合格"]').disabled=blocked.length>0;
    // Preserve imported evidence. A separate placeholder lets the reviewer
    // explicitly choose 待复核 before exporting a draft.
    const stale=blocked.length && cur.v.verdict==='合格';
    const placeholder=verdict.querySelector('option[value=""]');
    if(stale && !placeholder){
      const option=new Option('待重新确认','',false,true);
      option.disabled=true;
      verdict.prepend(option);
      verdict.value='';
    }else if(!stale && placeholder){
      placeholder.remove();
      verdict.value=cur.v.verdict;
    }
    status.hidden=!blocked.length;
    status.textContent=blocked.length?(stale?'原合格结论需重新审核。选“待复核”可导出草稿。':'暂不能选合格。')+blocked.join('。')+'。':'';
  }
  return a;
}
function goToPoint(index) {
  const g = active(cur)[index];
  goto(2);
  const section = $('#status'+g.id).closest('details');
  section.open = true;
  const inputs = [...section.querySelectorAll('.measure input[data-key]')];
  // Use the same measurement targets as continuous entry, in the order shown on screen.
  const targets = new Set(fieldPeriods(g).flatMap(period =>
    fieldPoints(g,period).map(([i,j]) => g.rows[i][j])));
  const readings = inputs.filter(el => el.parentElement.dataset.field === 'reading');
  const primary = readings.filter(el => targets.has(el.dataset.key));
  const empty = el => !filled(el.value);
  const el = section.querySelector('.measure .warn input') ||
    section.querySelector('.measure .review input') ||
    primary.find(empty) || readings.find(empty) || primary[0] || readings[0] ||
    inputs.find(el => !el.readOnly);
  (el||section).scrollIntoView({block:'center'});
  if (el) el.classList.add('locate');
}
function projectCheck(result) {
  return active(cur).map((g,i)=>{
    const rows=editableRows(g);
    const used=rows.filter(r=>hasRow(cur.v,r)).length;
    const ids=new Set(g.rows.flatMap(r=>r.slice(1)));
    const warnings=result.warnings.filter(x=>ids.has(x.key)).length;
    const label=used?used+'/'+rows.length+' 行有记录':'空白';
    return `<button class="pointLink" onclick="goToPoint(${i})"><span>${esc(g.title)}</span><small class="${warnings?'warn':''}">${warnings?warnings+' 异常 · ':''}${label}</small>${icon('right')}</button>`;
  }).join('');
}
function projectDetails(r) {
  if(!r.projectStaff && !r.projectConditions)return '';
  return panel(r.projectConditions?'分项试验条件':'合并时的项目分工',projectRows(r).map(([name,tester,detail])=>
    '<p>'+esc(name+' · '+tester)+(detail==='/'?'':'<br>'+esc(detail))+'</p>').join('')+
    (r.projectConditions?'<small>分项条件如需修改，请编辑原件后重新合并。</small>':''));
}
function reviewPage() {
  const a = inspect(cur),
    ok = a.items.filter((i) => i.level === 'ok'),
    rest = a.items.filter((i) => i.level !== 'ok');
  const skipped = referenceKinds(cur).filter((k) => !useReference(cur.v, k)).map((k) => referenceLabels[k]);
  return (
    '<div class="spread taskReview">'+btn('报告质检','checkList([cur.id])','tint')+
      btn(taskFinished(cur)?'恢复待完成':'标记填报完成','setTaskState()')+'</div>'+
    voltageSummary(cur) + panel(
      '数据核查',
      `<div class="checkStats">${[[a.warnings.length,'异常','warn'],[rest.length-a.warnings.length,'需复核','review'],[ok.length,'范围内','ok']].map(([n,text,cls])=>
        `<span class="${n?cls:''}"><b>${n}</b>${text}</span>`).join('')}</div>
      <p>${skipped.length ? skipped.join('、') + '未参与对比。' : ''}仅核查部分限值。试验条件、项目完整性和合格结论须人工复核。</p>${rulesHTML(rest)}${ok.length ? `<details><summary>查看范围内的核查项</summary>${rulesHTML(ok)}</details>` : ''}`,
    ) +
    panel('分项记录', '<p>点击返回测点，空白项目不导出。</p>'+projectCheck(a)) +
    projectDetails(cur)+
    panel('结论与审核', (reviewDrafts.has(cur)?btn('恢复复核草稿','restoreReview()','tint'):'')+'<p id="passStatus" class="notice" role="status"></p>'+
      fields(['review','reviewDate',...(rest.some(x=>x.level==='review') || cur.v.reviewReason ? ['reviewReason'] : []),'verdict','note'])) +
    btn('导出原始记录 CSV', "exportRaw(['" + cur.id + "'])", 'tint mt', 'save')
  );
}
// Android WebView resizes its layout for the keyboard. Mobile browsers may
// only resize the visual viewport. Keep the active control and its label together.
let fieldFrame;
function revealActiveField() {
  cancelAnimationFrame(fieldFrame);
  fieldFrame = requestAnimationFrame(() => {
    const el = document.activeElement;
    if (!el?.matches('input:not([type=checkbox]), textarea, select') || el.closest('.readGrid')) return;
    const dialog = el.closest('dialog');
    const view = window.visualViewport;
    const top = Math.max(view?.offsetTop || 0,
      (dialog ? dialog.querySelector('.closebar') : $('.edithead'))?.getBoundingClientRect().bottom || 0) + 6;
    const bottom = Math.min(view ? view.offsetTop + view.height : innerHeight,
      (dialog ? dialog.querySelector('.modalfoot') : $('.foot'))?.getBoundingClientRect().top ?? innerHeight) - 6;
    const rect = el.getBoundingClientRect();
    let start = el.closest('label')?.getBoundingClientRect().top ?? rect.top;
    // A, B and C share one heading with the test period and unit.
    const row = el.closest('.measure');
    if (row && !el.closest('.conditions')) {
      for (const heading of row.querySelectorAll('.period')) {
        const y = heading.getBoundingClientRect().top;
        if (y <= rect.top && rect.bottom-y <= bottom-top) start = y;
      }
    }
    if (rect.bottom-start > bottom-top) start = rect.top;
    if (bottom <= top || (start >= top && rect.bottom <= bottom)) return;
    const delta = (start + rect.bottom - top - bottom) / 2;
    if (dialog) dialog.scrollTop += delta;
    else window.scrollBy(0, delta);
  });
}
document.addEventListener('focusin', revealActiveField);
window.addEventListener('resize', revealActiveField);
window.visualViewport?.addEventListener('resize', revealActiveField);

// A single instrument number may have several calibration dates in the ledger.
// Only fill fields on which all matching entries agree.
const autoTool = new WeakMap();
dom.addEventListener('change', e=>{
  const el=e.target, bind=el.dataset.bind;
  if (!cur || step!==2 || !bind?.startsWith('tool') || el.dataset.key!=='number' || !filled(el.value)) return;
  const t=cur.tools[+bind.slice(4)];
  if (!t || t.number!==el.value) return;
  const matches=db.records.flatMap(r=>r.tools).filter(x=>x!==t && x.number?.trim()===el.value.trim());
  if (!matches.length || ['tool','spec'].some(k=>new Set([t,...matches].map(x=>x[k]?.trim()).filter(filled)).size>1)) return;
  const inherited=[];
  for (const k of ['tool','spec','due']) {
    const values=new Set(matches.map(x=>x[k]?.trim()).filter(filled));
    if (values.size!==1 || filled(t[k])) continue;
    const control=el.closest('.fields').querySelector('[data-key="'+k+'"]');
    control.value=[...values][0];
    if (!control.value) continue;
    t[k]=control.value;
    control.parentElement.dataset.auto='带入';
    inherited.push(k);
  }
  if (inherited.length) {
    autoTool.set(t,inherited);
    invalidate(true); save(); refresh();
  }
});

const reviewMetadata=new Set([
  'model','maker','serial','code','made','tool','spec','number','due',
  ...ABC.flatMap(c=>['no'+c,'mod'+c,'made'+c]),
]);
// Do not persist half-typed winding codes or tap lists. Selects commit immediately.
function deferredStructure(el){
  return el?.dataset?.bind==='v' && ['tap','windings'].includes(el.dataset.key);
}
// Android back can remove the focused input before the browser emits change.
// Finish the edit while the old record still owns the field, then release focus.
function commitActiveStructure(){
  const el=document.activeElement;
  if(!deferredStructure(el) || !dom.contains(el))return;
  commitField(el);
  el.blur();
}
dom.addEventListener('change',e=>{
  if(deferredStructure(e.target))commitField(e.target);
});
dom.addEventListener('input',e=>{
  if(!deferredStructure(e.target))commitField(e.target);
});
function commitField(el){
  const k = el.dataset.key,
    b = el.dataset.bind;
  if (!k || !b || (b !== 'meta' && !cur)) return;
  const dest = b === 'meta' ? db.meta : b === 'v' ? cur.v : cur.tools[+b.slice(4)];
  // A subsequent change on blur must not invalidate the review a second time.
  if(deferredStructure(el) && el.value===(dest[k]??''))return;
  if(b==='v' && ['count','tap','connection','windings'].includes(k)){
    const conflict=structuralConflict(cur,{[k]:el.value});
    if(conflict){
      el.value=dest[k]||'';
      toast(conflict);
      return;
    }
  }
  if (b==='v' && k==='nature' && cur.type==='moa' && dest.nature!==el.value) {
    // Only a new blank form can change type in place on its first screen.
    if (cur!==newMoa || filled(dest.basis) || filled(dest.last) || filled(dest.cycle) ||
        groups(cur).some(g=>g.rows.some(row=>hasRow(dest,row)))) {
      el.value=dest.nature;
      confirmMoaArchive(cur.id);
      return;
    }
  }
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
  if (b==='v' && !isProfile()) cur.completed=false;
  delete el.parentElement.dataset.auto;
  if (b==='v') delete dest['preset_'+k];
  if (b==='v' && localEntry.id===cur.id) {
    localEntry.carried=localEntry.carried.filter(key=>key!==k);
    if (['unit','date'].includes(k) && dest[k]!==el.value) {
      for (const key of localEntry.carried.filter(key=>key!=='unit')) {
        dest[key]='';
        const control=$('[data-bind="v"][data-key="'+key+'"]');
        if (control) { control.value=dest[key]; delete control.parentElement.dataset.auto; }
      }
      localEntry.carried=localEntry.carried.filter(key=>key==='unit');
      $('#ref').textContent=reference();
    }
  }
  if (b.startsWith('tool') && autoTool.has(dest)) {
    const carried=autoTool.get(dest);
    if (k==='number') {
      for (const key of carried) {
        const control=el.closest('.fields').querySelector('[data-key="'+key+'"]');
        dest[key]=control.value='';
        delete control.parentElement.dataset.auto;
      }
      autoTool.delete(dest);
    } else autoTool.set(dest,carried.filter(key=>key!==k));
  }
  if(b==='v' && k==='tap' && el.value!==dest.tap)delete dest.dcTap;
  dest[k] = el.value;
  if (b !== 'meta' && !['verdict','review','reviewDate','reviewReason','note'].includes(k)) invalidate(reviewMetadata.has(k));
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
}

function orderDialog() {
  const ids=chosen();
  pop('调整装订顺序','<p>仅调整本次汇编，首页顺序不变。</p><div id="orderList"></div><div class="spread modalfoot">'+btn('取消','modal.close()')+btn('完成','','primary')+'</div>');
  function render(){
    $('#orderList').innerHTML=ids.map((id,i)=>{
      const r=rid(id);
      return `<div class="spread orderItem"><span class="grow">${i+1}. ${esc(r.v.location||kinds[r.type])}<small>${esc(kinds[r.type]+' · '+r.v.nature+' · '+(r.v.code||r.v.date||''))}</small></span><button aria-label="上移" ${i?'':'disabled'}>↑</button><button aria-label="下移" ${i+1<ids.length?'':'disabled'}>↓</button></div>`;
    }).join('');
    all('#orderList button').forEach((b,j)=>b.onclick=()=>{
      const i=Math.floor(j/2),to=i+(j%2?1:-1);
      [ids[i],ids[to]]=[ids[to],ids[i]];
      render();
      all('#orderList .orderItem')[to].scrollIntoView({block:'nearest'});
    });
  }
  render();
  $('#modal .primary').onclick=()=>{selected=new Set(ids);save();modal.close();count();};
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
 <div class="transferBar">${btn('导出交接文件','exportHandoff()','tint')}${btn('接收汇总','receiveHandoff()','tint')}</div>
 <details ${db.records.length?'':'open'}><summary>报告信息<small>${esc(m.project||'')}</small></summary><div class="fields">${fields.map(([k, label]) =>
   (k==='author'?'<h3 class="wide subheading">签审与参与人员</h3>':'') +
   input(k, m, label, 'meta', ['title','org','place','summary','topology','keys','people'].includes(k), k==='org'?instituteName:'')).join('')}</div></details>
 <div class="spread section"><h2>选择分项报告</h2>${btn('全选 / 清空', 'selectAll()')}</div>${db.records.length?'<div class="search">'+icon('find')+'<input type="search" id="bookSearch" placeholder="筛选设备、人员或试验性质" oninput="filterBook(this.value)"></div>':''}<div class="stack" id="bookList">${db.records.map((r) => recordLine(r, true)).join('') || '<div class="empty">请先填写试验记录</div>'}</div>
 <div id="bookStatus"></div><div class="actions mt">${btn('报告质检','checkList(chosen(),true)','tint')}${btn('合并项目','mergeTrials()','tint')}${btn('调整装订顺序','orderDialog()','tint')}${btn('预览汇编', 'preview(chosen(),db.meta)', 'tint')}${btn('导出 PDF', 'exportPDF(chosen(),db.meta)', 'primary', 'save')}${btn('原始记录 CSV', 'exportRaw(chosen())', 'tint')}<small id="count"></small></div>`;
  count();
}
function count() {
  const byId=new Map(db.records.map(r=>[r.id,r]));
  const rs=[...selected].map(id=>byId.get(id)).filter(Boolean), ids=rs.map(r=>r.id);
  const defaults=bookDefaults(rs);
  for (const [key,value] of Object.entries(defaults)) {
    const control=$('[data-bind="meta"][data-key="'+key+'"]');
    if (!control || filled(db.meta[key])) continue;
    control.value=value;
    if (value) control.parentElement.dataset.auto='自动';
    else delete control.parentElement.dataset.auto;
  }
  $('#count').textContent = '已选 ' + ids.length + ' 项';
  $('.transferBar button').textContent = '导出交接文件' + (ids.length?' ('+ids.length+')':'');
  const warnings=ledgerIssues(rs).map(esc);
  const equipment=rs.filter(r=>filled(r.v.location)||filled(r.v.code))
    .map(({type,v})=>JSON.stringify([type,v.unit,v.date,v.nature,v.code||v.location].map(s=>s?.trim())));
  if (new Set(equipment).size<equipment.length) warnings.push('同一天同一设备有多份记录，请核对是否重复');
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
  const order=new Map(ids.map((id,i)=>[id,'第 '+(i+1)+' 份 · ']));
  for(const el of all('.bookIndex')){
    const label=order.get(el.dataset.id)||'';
    if(el.textContent!==label)el.textContent=label;
  }
}
function choose(id, on) {
  if (on) selected.add(id);
  else selected.delete(id);
  save();
  count();
}
function chosen() {
  return [...selected].filter(id=>rid(id));
}
function filterBook(q) {
  const level=q.trim().match(/^(\d+(?:\.\d+)?)\s*kv$/i);
  all('#bookList .record').forEach((line,i)=>{
    const {type,v} = db.records[i];
    line.hidden = level ? voltageNumber(v.system)!==+level[1] : ![v.unit,v.location,v.code,v.tester,v.date,v.nature,trialLabel(v),voltageText(db.records[i]),kinds[type]].join(' ').toLowerCase().includes(q.trim().toLowerCase());
  });
}
function selectAll() {
  const visible = all('#bookList .record:not([hidden]) input');
  const add = visible.some(el=>!el.checked);
  for (const el of visible) {
    el.checked=add;
    const id=el.closest('.record').querySelector('.bookIndex').dataset.id;
    if(add) selected.add(id); else selected.delete(id);
  }
  save();
  count();
}
function library() {
  $('#content').innerHTML = `<div class="bar intro"><h1>我的</h1>${btn('新建默认值','configureDefaults()','tint')}</div>
 <div class="section"><h2>试验标准</h2></div>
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
 ${panel('本机数据', `${storageUsage()}<p>${db.records.length} 条任务 · ${equipmentIndex().length} 台设备</p>
 ${backupDue()?'<p class="notice">建议每周备份，换机或卸载前请先导出。</p>':''}
 <div class="actions">${btn('备份与恢复', 'backup()', 'tint', 'save')}${btn('最近删除 ('+deletedTrials.length+')','showTrash()')}</div>
 <small>${lastBackup?'上次确认备份 '+esc(lastBackup):'尚未确认备份'}</small>${btn('已核实备份文件','confirmBackup()')}`)}
 <details><summary>模板与适用条件</summary><p>49 类设备和专项记录。测点、档位和次数请按试验方案核实。其他标准可在基本信息中补充。</p></details> <p>场试通 3.0.8 · 离线版</p>`;
}
function backup() {
  pop(
    '备份与恢复',
    `<p class="mt">备份含设备档案与试验记录，不含照片和最近删除。导入时跳过重复记录和档案。</p><div class="actions mt">${btn('导出备份', 'exportBackup()', 'primary', 'save')}${btn('导入 JSON', 'importBackup()', 'tint')}</div>`,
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
function pickFile(accept, callback, camera = false, multiple = false) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.multiple = multiple;
  if (camera) input.setAttribute('capture', 'environment');
  input.onchange = () => {
    if (input.files[0]) callback(multiple ? Array.from(input.files) : input.files[0]);
  };
  input.click();
}
function importBackup() {
  pickFile('.json,application/json', async f=>{
    try {
      const imported=await readRecordFile(f);
      if(imported.format===handoffFormat)return reviewHandoffs([imported]);
      const plan=backupPlan(imported,db);
      const message=[
        '新增 '+plan.records+' 条记录、'+plan.devices+' 份设备档案。',
        '跳过重复 '+plan.skippedRecords+' 条记录、'+plan.skippedDevices+' 份设备档案。',
        plan.conflicts?'同一设备有 '+plan.conflicts+' 份档案内容不同，将保留本机档案。':'',
        plan.collapsed?'合并本机完全重复的设备档案 '+plan.collapsed+' 份。':'',
        '保留本机已填报告信息，空白项从备份补齐。继续？'
      ].filter(Boolean).join('\n');
      if(!confirm(message))return;
      storeBook(plan.result,selected);
      db=plan.result;
      storageError=false;
      page();
      toast('恢复完成，新增记录 '+plan.records+' 条、设备档案 '+plan.devices+' 份');
    } catch {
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
    if (!active(r).some(g=>hasTestData(g,r.v))) {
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
    if(filled(r.v.verdict) && !choices.verdict.includes(r.v.verdict)){
      alert('试验结论无效，请在核查导出页重新选择。');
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
  if(exporting){
    const checks=rs.flatMap(r=>reportChecks(r));
    const counts=['超限或异常','缺少数据','缺少判据','人工复核'].map(k=>k+' '+checks.filter(x=>x.kind===k).length);
    if(checks.length)issues.unshift('报告质检 · '+counts.join('，')+'。可取消并打开报告质检定位。');
  }
  const presetCount=rs.filter(r=>['temp','rh','hz','phase','count','tap','tester','nature'].some(k=>isPreset(r.v,k))).length;
  if (presetCount) issues.unshift(presetCount+' 份记录含预设值，请核对温湿度、试验信息和铭牌。');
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
    if (meta) meta=bookMetadata(rs,meta);
    const data = await pdfBytes(rs, meta, toast);
    await saveFile(
      (meta ? meta.title || '电气设备试验汇编' : (rs[0].v.location || '') + titleOf(rs[0]) + (rs[0].type==='moa' ? '-'+rs[0].v.nature : '')) + '.pdf',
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
          `<p>核对编号、单位和小数点，空项不填入。</p><textarea rows="5" readonly>${esc(text || '未检测到文字，请使用清晰、正对铭牌的照片。')}</textarea>${phasesPlate(cur).length ? '<label>铭牌所属相别<select id="scanPhase"><option value="A">A 相</option><option value="B">B 相</option><option value="C">C 相</option></select></label>' : ''}<div class="fields mt">${Object.entries(
            suggestions(text),
          )
            .filter(([, val]) => val)
            .map(
              ([key, val]) => `<label>${fieldCaption(labels[key] || key)}<input data-scan="${key}" value="${esc(val)}"></label>`,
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
  const patch={};
  for (const el of all('[data-scan]'))
    if (el.value.trim()) {
      let key = el.dataset.scan,
        phase = $('#scanPhase')?.value;
      if (phase && key === 'serial') key = 'no' + phase;
      if (phase && key === 'made' && cur.type !== 'ct') key = 'made' + phase;
      if (phase && key === 'model' && cur.type === 'moa') key = 'mod' + phase;
      patch[key]=el.value.trim();
    }
  const conflict=structuralConflict(cur,patch);
  if(conflict)return alert(conflict);
  for(const [key,value] of Object.entries(patch)){
    delete cur.v['preset_'+key];
    cur.v[key]=value;
  }
  invalidate(Object.keys(patch).every(key=>reviewMetadata.has(key)));
  save();
  modal.close();
  goto(1);
}
function back() {
  commitActiveStructure();
  if (modal.open) modal.close();
  else if (isProfile()) page('assets');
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
    for(const key of unmappedReadings(r))row('未对应当前铭牌','待核对',key,v[key]);
    if(r.projectStaff)for(const g of active(r))
      if(r.projectStaff[g.id])row('合并时的项目分工',g.title,'试验人员',r.projectStaff[g.id]);
    if(r.projectConditions)for(const g of active(r))
      for(const [key,value] of Object.entries(r.projectConditions[g.id]||{})) row('分项试验条件',g.title,labels[key],value||'/');
    for (const text of voltageNotes) row('电压等级核查', '', '', '', '', text);
    for (const key of ['nature', 'weather', 'temp', 'rh', 'basis', 'cycle', 'last', ...plate(r)])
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
      for (const [pos, ...keys] of g.rows.filter(row=>g.id!=='ratio'||hasRow(v,row)))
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
    for (const key of ['note', 'verdict', 'review', 'reviewDate', ...(v.reviewReason?['reviewReason']:[])])
      row('试验结论', '', labels[key],key==='verdict' && v.verdict==='合格' && passBlockers(r).length?'待复核':v[key]);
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
// A metadata edit can keep text for explicit reuse in this session only.
const reviewDrafts=new WeakMap();
function restoreReview(){
  const draft=reviewDrafts.get(cur);
  if(!draft)return;
  if(!filled(cur.v.review))cur.v.review=draft.review;
  if(!filled(cur.v.reviewReason))cur.v.reviewReason=draft.reviewReason;
  cur.v.verdict='待复核';
  cur.v.reviewDate='';
  reviewDrafts.delete(cur);
  save();goto(3,true);
  toast('请重新审核并填写日期');
}
function invalidate(keepDraft=false) {
  if(isProfile())return;
  if(!keepDraft)reviewDrafts.delete(cur);
  else if(cur.v.review || cur.v.reviewReason)
    reviewDrafts.set(cur,{review:cur.v.review||'',reviewReason:cur.v.reviewReason||''});
  cur.completed=false;
  if (cur.v.verdict !== '待复核' || cur.v.review || cur.v.reviewDate || cur.v.reviewReason) {
    cur.v.verdict = '待复核';
    cur.v.review = '';
    cur.v.reviewDate = '';
    cur.v.reviewReason = '';
    toast('记录已变更，请重新核查结论');
  }
}
