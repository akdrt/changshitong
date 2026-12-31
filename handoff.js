'use strict';
const handoffFormat = 'cn.changshitong.handoff';

// Handovers carry only the chosen records. Version 2 backups can also be
// reviewed here, without replacing the receiving phone's report metadata.
async function readRecordFile(file) {
  if (file.size > 24e6) throw Error('文件超过 24 MB');
  const data = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  const strings = o => o && o.constructor === Object &&
    Object.entries(o).every(([k,v]) => !(k in Object.prototype) && typeof v==='string' && v.length<=1000);
  const strList = a => Array.isArray(a) && a.every(s=>typeof s==='string' && s.length<=1000);
  const transfer = data.format===handoffFormat && data.version===1;
  if (!(transfer || (!data.format && data.version===2)) || !strings(data.meta) || !Array.isArray(data.records))
    throw Error('无法识别文件格式');
  // Older exports can contain non-UI-safe IDs. Keep their references
  // together even when both sides need a fresh local identifier.
  const safeId=id=>typeof id==='string' && /^[a-z0-9]{1,80}$/.test(id);
  const repaired=new Map();
  const validate = r=>{
    const {id,type,v,on,extra,tools}=r;
    if (!Object.prototype.hasOwnProperty.call(kinds,type) || typeof type!=='string' || !strings(v) ||
        !Array.isArray(tools) || !tools.every(strings) || !strList(on) ||
        !Array.isArray(extra) || !extra.every(x=>x && typeof x.title==='string' && strList(x.points)) ||
        (['ct','pt'].includes(type) && !choices.count.includes(v.count))) throw Error('记录字段无效');
    if(!safeId(id)){
      r.id=uid();
      if(typeof id==='string' && id)repaired.set(id,r.id);
    }
    if (typeof r.planDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.planDate))delete r.planDate;
    if (r.projectStaff && !strings(r.projectStaff))throw Error('分项试验人员格式无效');
    if (r.projectConditions && (r.projectConditions.constructor!==Object ||
        Object.entries(r.projectConditions).some(([id,obj])=>id in Object.prototype || !strings(obj) ||
          Object.keys(obj).some(k=>![...climateKeys,...meterFields].includes(k)))))
      throw Error('分项试验条件格式无效');
    if (typeof r.completed!=='boolean') delete r.completed;
    const valid=new Set(groups(r).map(g=>g.id));
    if (transfer && on.some(k=>!valid.has(k))) throw Error('包含无法识别的试验项目');
    inspect(r);
    return r;
  };
  const records=data.records.map(validate);
  const devices=!transfer && data.devices ? data.devices.map(validate) : [];
  for(const r of [...devices,...records]){
    if(repaired.has(r.assetId))r.assetId=repaired.get(r.assetId);
    else if(!safeId(r.assetId))delete r.assetId;
  }
  return {format:data.format, records, devices, meta:data.meta, file:file.name};
}
function handoffName(records) {
  const label=(key,many,missing)=>{
    const values=[...new Set(records.map(r=>r.v[key]?.trim()).filter(Boolean))];
    return (values.length>1?many:values[0]||missing).slice(0,24);
  };
  return ['场试通交接',label('unit','多场站','未填场站'),label('tester','多人','未填人员'),
    localDate().replaceAll('-','')].join('-')+'.json';
}
function exportHandoff() {
  const records=chosen().map(rid);
  if(!records.length) return toast('请先勾选要交接的分项记录');
  const file=handoffName(records);
  const pkg={format:handoffFormat,version:1,meta:{project:db.meta.project||''},records};
  pop('导出交接文件',`<p class="mt">${esc(file)}</p>
    <p class="mt">只含下列设备的完整记录和项目号。JSON 为明文，请妥善传递。</p>
    ${records.map(r=>`<div class="transferItem">${recordSummary(r)}</div>`).join('')}
    <div class="spread modalfoot">${btn('取消','modal.close()')}${btn('导出 '+records.length+' 份','','primary','save')}</div>`);
  $('#modal .primary').onclick=async()=>{
    try {
      await saveFile(file,'application/json',new TextEncoder().encode(JSON.stringify(pkg)));
      modal.close();
    } catch(e) { alert(e.message); }
  };
}
function receiveHandoff() {
  pickFile('.json,application/json',async files=>{
    if (files.reduce((n,f)=>n+f.size,0)>24e6) return alert('合计超过 24 MB，请分批接收。');
    const packets=[];
    for(const f of files) {
      try { packets.push(await readRecordFile(f)); }
      catch(e) { return alert(f.name+' 无法读取。本批未导入，请核对文件及版本。'); }
    }
    const profiles=packets.reduce((n,p)=>n+p.devices.length,0);
    if(profiles){
      alert((packets.length===1?'本文件':'本批文件')+'含 '+profiles+' 份设备档案。接收汇总仅导入试验记录，如需恢复设备档案请前往“我的 → 备份与恢复”导入。');
      if(!packets.some(p=>p.records.length))return;
    }
    reviewHandoffs(packets);
  },false,true);
}
function recordSummary({v,type,planDate}) {
  return `<b>${esc([v.location || v.code,kinds[type]].filter(filled).join(' · '))}</b>
    <small>${esc([v.unit,v.code,v.nature,v.date||(planDate && "计划 "+planDate),v.tester||'未填试验人员'].filter(filled).join(' · '))}</small>`;
}
// Compare data independently of local IDs, input order of object fields,
// and phone-specific default hints. Preserve zeroes, signs and precision.
function comparableRecord(r) {
  const clean=obj=>Object.fromEntries(Object.entries(obj||{}).filter(([k,v])=>!k.startsWith('preset_') && filled(v)));
  const v=clean(r.v);
  delete v.layout;
  const tools=r.tools.map(clean).filter(t=>Object.keys(t).length);
  // In a merged record an explicit empty measurement condition can suppress
  // a non-empty shared default. Keep those overrides significant.
  const projectConditions={};
  for(const [id,values] of Object.entries(r.projectConditions||{})){
    const fields=Object.entries(values).filter(([k,value])=>filled(value)||filled(v[k]));
    if(fields.length)projectConditions[id]=Object.fromEntries(fields);
  }
  return {type:r.type,v,tools,on:r.on,extra:r.extra,planDate:r.planDate,
    projectStaff:clean(r.projectStaff),projectConditions};
}
function recordContent(r) {
  return JSON.stringify(comparableRecord(r),(_,o)=>o && o.constructor===Object ?
    Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])) : o);
}
// Resolve profiles before trials, so a collision in the receiving database
// cannot attach an incoming trial to an unrelated unnumbered device.
function backupPlan(imported,local) {
  const devices=[], records=[], remap=new Map();
  const existing=local.devices||[];
  const used=new Set([...existing,...local.records].map(r=>r.id));
  function allocate(id){
    while(used.has(id))id=uid();
    used.add(id);
    return id;
  }
  const byKey=new Map(), byContent=new Map();
  let skippedDevices=0, skippedRecords=0, conflicts=0;
  // Keep the first local profile, just as the device list does. Collapse
  // exact legacy duplicates and redirect references to their surviving ID.
  const aliases=new Map(), retained=[];
  for(const r of existing){
    const key=deviceKey(r), content=recordContent(r), prior=byKey.get(key);
    if(prior && recordContent(prior)===content){
      aliases.set(r.id,prior.id);
      continue;
    }
    retained.push(r);
    if(!prior)byKey.set(key,r);
    byContent.set(content,r);
  }
  for(const r of imported.devices){
    const content=recordContent(r);
    const match=byContent.get(content) || byKey.get(deviceKey(r));
    // A key anchored only by ID may collide across phones. It is not a
    // hardware match unless all factory numbers and the site are known.
    if(match && (recordContent(match)===content || (filled(r.v.unit)&&hardwareNumbers(r).every(usableTag)))){
      remap.set(r.id,match.id);
      if(recordContent(match)===content)skippedDevices++;
      else conflicts++;
      continue;
    }
    const id=allocate(r.id), device={...r,id};
    if(r.assetId===r.id)device.assetId=id;
    remap.set(r.id,id);
    devices.push(device);
    byKey.set(deviceKey(device),device);
    byContent.set(content,device);
  }
  const kept=local.records.map(r=>aliases.has(r.assetId)?{...r,assetId:aliases.get(r.assetId)}:r);
  // Identical readings on two explicitly linked devices are distinct trials.
  const profileIds=new Set([...retained,...devices].map(r=>r.id));
  const trialKey=r=>JSON.stringify([recordContent(r),r.completed,r.started,profileIds.has(r.assetId)?r.assetId:null]);
  const trials=new Map(kept.map(r=>[trialKey(r),r]));
  const links=new Map();
  for(const r of imported.records){
    const linked=remap.has(r.assetId)?{...r,assetId:remap.get(r.assetId)}:r;
    const key=trialKey(linked), prior=trials.get(key);
    if(prior){
      links.set(r.id,prior.id);
      skippedRecords++;
      continue;
    }
    const trial={...r,id:allocate(r.id)};
    records.push(trial);
    links.set(r.id,trial.id);
    trials.set(key,trial);
  }
  // A repeat test may also reference an older trial as its original asset.
  for(const r of records)if(r.assetId)r.assetId=remap.get(r.assetId)||links.get(r.assetId)||r.assetId;
  const meta={...imported.meta};
  for(const [key,value] of Object.entries(local.meta))if(filled(value))meta[key]=value;
  return {result:{...local,devices:devices.concat(retained),records:records.concat(kept),meta},
    records:records.length,devices:devices.length,skippedDevices,skippedRecords,conflicts,collapsed:aliases.size};
}
function handoffPlan(packets, local, current, project) {
  const clean=s=>String(s||'').normalize('NFKC').replace(/\s/g,'').toUpperCase();
  const byId=new Map(), byDevice=new Map(), byContent=new Map(), entries=[];
  let repeats=0;
  function add(r, packet) {
    const v=r.v, content=recordContent(r), existing=byContent.get(content);
    if(packet && existing) {
      repeats++;
      existing.repeated=true;
      return;
    }
    const item={r,local:!packet, project:packet?.meta.project, file:packet?.file, matches:new Set()};
    const link=(map,key)=>{
      const earlier=map.get(key)||[];
      for(const other of earlier) {
        if(!packet && other.local) continue;
        item.matches.add(other);
        other.matches.add(item);
      }
      earlier.push(item);
      map.set(key,earlier);
    };
    link(byId,r.id);
    const matchDevice=(key,value)=>link(byDevice,JSON.stringify([r.type,clean(v.unit),v.date||r.planDate,clean(v.nature),key,value]));
    const numbers=hardwareNumbers(r);
    if(numbers.every(usableTag))matchDevice('hardware',[['ct','pt'].includes(r.type)?ctptScope(v):'',...numbers]);
    for(const key of ['code','location','serial']) {
      if(clean(v[key]) && !['/','—','-'].includes(clean(v[key])))
        matchDevice(key,clean(v[key]));
    }
    entries.push(item);
    if(!existing || !current.has(existing.r.id))byContent.set(content,item);
  }
  local.forEach(r=>add(r,null));
  for(const packet of packets) packet.records.forEach(r=>add(r,packet));
  const batch=entries.filter(e=>!e.local || e.matches.size || e.repeated);
  const stations=new Set(entries.filter(e=>!e.local || current.has(e.r.id)).map(e=>clean(e.r.v.unit)).filter(Boolean));
  const projects=new Set([project,...packets.map(p=>p.meta.project)].map(clean).filter(Boolean));
  const mixed=stations.size>1 || projects.size>1;
  for(const e of batch) {
    const {unit,location,date,code}=e.r.v;
    e.incomplete=!recorded(unit) || !filled(date||e.r.planDate) ||
      !(recorded(location)||recorded(code)||hardwareNumbers(e.r).every(usableTag));
    e.pick=e.local?current.has(e.r.id):!mixed && !e.incomplete && !e.matches.size;
  }
  // Place incoming versions next to their matching original, without
  // changing the order of the other devices in the file.
  const ordered=new Set();
  for (const item of batch) {
    ordered.add(item);
    for(const other of item.matches) ordered.add(other);
  }
  return {batch:[...ordered],repeats,mixed};
}
const toolLabels={tool:'名称',spec:'规格型号',number:'编号',due:'有效期'};
function handoffDifferences(a,b){
  const left=comparableRecord(a), right=comparableRecord(b), changes=[];
  const keys=(x,y)=>new Set([...Object.keys(x),...Object.keys(y)]);
  const groupNames=new Map(), points=new Map();
  for(const r of [a,b])for(const g of groups(r)){
    groupNames.set(g.id,g.title);
    for(const row of g.rows)row.slice(1).forEach((k,i)=>points.set(k,g.title+' · '+row[0]+' · '+g.heads[i+1]));
  }
  const label=k=>labels[k]||({date:'试验日期',review:'审核人员',reviewReason:'复核意见'})[k]||
    (/^no[ABC]$/.test(k)?k.slice(-1)+'相出厂编号':k);
  const add=(name,x,y)=>{
    if(x!==y)changes.push([name,x??'未填',y??'未填']);
  };
  add('设备类型',kinds[a.type],kinds[b.type]);
  add('计划日期',a.planDate,b.planDate);
  const names=r=>r.on.map(id=>groupNames.get(id)||id).join('、');
  add('勾选项目',names(a),names(b));
  for(const k of keys(left.v,right.v))add(points.get(k)||label(k),left.v[k],right.v[k]);
  for(let i=0;i<Math.max(left.tools.length,right.tools.length);i++){
    const x=left.tools[i]||{},y=right.tools[i]||{};
    for(const k of keys(x,y))add('仪器 '+(i+1)+' · '+(toolLabels[k]||k),x[k],y[k]);
  }
  for(const id of keys(left.projectStaff,right.projectStaff))
    add((groupNames.get(id)||id)+' · 试验人员',left.projectStaff[id],right.projectStaff[id]);
  for(const id of keys(left.projectConditions,right.projectConditions)){
    const x=left.projectConditions[id]||{},y=right.projectConditions[id]||{};
    for(const k of keys(x,y))add((groupNames.get(id)||id)+' · '+label(k),x[k],y[k]);
  }
  const extra=r=>r.extra.map(g=>[g.title,...g.points].join('、')).join('；');
  add('自定义项目',extra(a),extra(b));
  return changes;
}
function handoffDetails(item) {
  const {r}=item;
  const preview=active(r).flatMap(g=>g.rows.filter(row=>hasRow(r.v,row)).map(row=>
    row[0]+' · '+row.slice(1).map((k,i)=>!k.startsWith('=') && filled(r.v[k])?
      g.heads[i+1]+' '+r.v[k]:'').filter(Boolean).join('，')));
  const comparisons=[...item.matches].map(other=>{
    const [a,b]=item.local?[item,other]:[other,item];
    const changes=handoffDifferences(a.r,b.r);
    const from=a.local?'本机':'接收 · '+a.file;
    return `<div class="transferDiff"><b>差异项 · ${changes.length}</b>
      <small>${esc(from)} → 接收 · ${esc(b.file)}</small>${changes.map(([key,x,y])=>
        `<p>${esc(key)}<br><span>${esc(x)}</span> → <mark>${esc(y)}</mark></p>`).join('')}</div>`;
  }).join('');
  return comparisons+'<b>完整读数</b><small>'+esc(item.file||'本机记录')+'</small>'+
    (preview.map(s=>'<p>'+esc(s)+'</p>').join('') || '<p>未填读数</p>');
}
function reviewHandoffs(packets) {
  const {batch,repeats,mixed}=handoffPlan(packets,db.records,selected,db.meta.project);
  if(!batch.length) return toast('文件中没有分项记录');
  const projects=[...new Set(packets.map(p=>p.meta.project?.trim()).filter(Boolean))];
  const adoptProject=!filled(db.meta.project) && projects.length===1 ? projects[0] : '';
  const conflicts=batch.filter(e=>!e.local && e.matches.size).length;
  const itemHTML=(item,i)=>{
    const {r,local,matches,project,incomplete}=item;
    if(local && !matches.size){
      const text=item.pick?'已在当前汇编中，无需重复导入':'本机已有，跳过重复导入。可在报告页勾选。';
      return `<div class="transferItem">${recordSummary(r)}<small>${text}</small></div>`;
    }
    const note=[local?'本机':'接收',project,incomplete?'设备信息不全':'',matches.size?'可能同一设备':'',
      item.repeated?'重复已跳过':''].filter(Boolean).join(' · ');
    return `<div class="transferItem"><label class="transferChoice">
      <input type="checkbox" data-item="${i}" ${item.pick?'checked':''}>
      <span>${recordSummary(r)}<small class="${matches.size||incomplete?'review':''}">${esc(note)}</small></span></label>
      ${matches.size?'<details data-diff="'+i+'"><summary>核对读数与差异</summary></details>':''}</div>`;
  };
  pop('接收汇总',`<p class="mt">${packets.length} 个文件 · 重复 ${repeats} 份 · 待比对 ${conflicts} 份</p>
    ${mixed?'<p class="notice">场站或项目号不同，请核对汇编范围。</p>':''}
    <div class="actions"><button type="button" id="pickNew">全选无冲突新增</button><button type="button" id="clearNew">清空新增</button></div>
    ${adoptProject?`<label class="chooser"><input id="adoptProject" type="checkbox" checked>采用项目号 ${esc(adoptProject)}</label>`:''}
    <p class="mt">勾选加入本次汇编的记录。本机原件始终保留。</p>
    ${batch.map(itemHTML).join('')}
    <div class="spread modalfoot">${btn('取消','modal.close()')}${btn('确认汇总','','primary')}</div>`,'transferPanel');
  // A packet can contain hundreds of large sheets. Build the full reading
  // list and comparisons only for the card opened by the reviewer.
  for(const el of all('#modal [data-diff]'))el.ontoggle=()=>{
    if(!el.open)return;
    el.insertAdjacentHTML('beforeend',handoffDetails(batch[+el.dataset.diff]));
    el.ontoggle=null;
  };
  const submit=$('#modal .primary');
  const update=()=>{
    const n=batch.filter(e=>e.pick && !e.local).length;
    submit.textContent='确认汇总 · 新增 '+n+' 份';
  };
  for(const el of all('#modal [data-item]')) el.onchange=()=>{batch[+el.dataset.item].pick=el.checked;update();};
  function selectIncoming(on){
    for(const el of all('#modal [data-item]')){
      const item=batch[+el.dataset.item];
      if(!item.local && (!on || (!item.matches.size && !item.incomplete)))item.pick=el.checked=on;
    }
    update();
  }
  $('#pickNew').onclick=()=>selectIncoming(true);
  $('#clearNew').onclick=()=>selectIncoming(false);
  update();
  submit.onclick=()=>{
    if(batch.some(e=>e.pick && [...e.matches].some(m=>m.pick)) &&
        !confirm('同一设备勾选了多份记录，将分开列入报告。确定保留多份？')) return;
    const ids=new Set(chosen()), used=new Set([...db.records,...(db.devices||[])].map(r=>r.id)), incoming=[];
    for(const {r,local,pick} of batch) {
      if(local) {
        if(pick) ids.add(r.id); else ids.delete(r.id);
      } else if(pick) {
        let id=r.id;
        while(used.has(id)) id=uid();
        used.add(id); ids.add(id); incoming.push({...r,id});
      }
    }
    const meta={...db.meta};
    if (adoptProject && $('#adoptProject').checked && batch.some(e=>!e.local && e.pick && e.project?.trim()===adoptProject))
      meta.project=adoptProject;
    const result={...db,records:incoming.concat(db.records),meta};
    try { storeBook(result,ids); }
    catch { return alert('本机存储不足，本批未导入。请先备份并检查可用空间。'); }
    db=result;
    selected=ids;
    storageError=false;
    page('reports');
    toast('新增 '+incoming.length+' 份，汇编已选 '+ids.size+' 份');
  };
}

// Combine disjoint projects only. Never modify source records or select an
// arbitrary winner for conflicting conditions, identifiers or measurements.
function combineTrials(records){
  if(records.length<2)throw Error('请勾选同一设备的至少两份记录');
  const first=records[0];
  const same=['unit','location','date','nature','code'];
  const present=k=>filled(first.v[k]) && first.v[k].trim()!=='/';
  if(!same.slice(0,4).every(present) ||
     !(usableTag(first.v.code)||hardwareNumbers(first).every(usableTag)))
    throw Error('请核对场站、位置、日期、试验性质，并填写设备编号或完整出厂编号');
  const combined={id:uid(),assetId:first.assetId||first.id,type:first.type,v:{},tools:[],on:[],extra:[],completed:false,projectStaff:{}};
  const conditions=[...climateKeys,...meterFields];
  const skip=new Set(['note','tester','review','reviewDate','reviewReason','verdict','layout',...conditions]);
  const sources=new Map();
  const toolMap=new Map();
  for(const r of records){
    if(['ct','pt'].includes(r.type) && ctptScope(first.v)!==ctptScope(r.v))
      throw Error('互感器试验相别不一致，请核对原始记录');
    if(!usableTag(first.v.code) && JSON.stringify(hardwareNumbers(first))!==JSON.stringify(hardwareNumbers(r)))
      throw Error('请核对各份记录的出厂编号');
    if(r.type!==first.type || same.some(k=>normalizeAsset(r.v[k])!==normalizeAsset(first.v[k])))
      throw Error('设备、场站、安装位置、编号、日期和试验性质须一致');
    if(r.on.some(id=>id.startsWith('extra')) || r.type==='instrument')
      throw Error('请选择有标准模板项目的记录，自定义项目和仪器日志请分别保留');
    const allGroups=groups(r);
    if(new Set(r.on).size!==r.on.length || r.on.some(id=>!allGroups.some(g=>g.id===id)))throw Error('包含无法识别的试验项目，请先核对原始记录');
    const measured=active(r).filter(g=>hasTestData(g,r.v));
    if(!measured.length)throw Error((r.v.tester||'有一份记录')+' 未填写实测数据，无法合并');
    const fields=new Set(),used=new Set();
    for(const g of allGroups){
      const include=measured.some(m=>m.id===g.id);
      for(const row of g.rows)for(const k of row.slice(1)){
        fields.add(k);
        if(include)used.add(k);
      }
    }
    for(const g of measured){
      if(combined.on.includes(g.id))throw Error('两份记录均含“'+g.title+'”，请分别保留或核实项目');
      combined.on.push(g.id);
      sources.set(g.id,r);
      combined.projectStaff[g.id]=r.projectStaff?.[g.id]||r.v.tester||'未填试验人';
    }
    for(const [key,value] of Object.entries(r.v)){
      if(/^preset_/.test(key)||skip.has(key)||!filled(value)||(fields.has(key)&&!used.has(key)))continue;
      if(filled(combined.v[key]) && normalizeAsset(combined.v[key])!==normalizeAsset(value))
        throw Error((labels[key]||'数据项 '+key)+' 不一致，请核对原始记录');
      combined.v[key]=value;
    }
    for(const t of toolsUsed(r)){
      const tool=Object.fromEntries(Object.entries(t).filter(([,v])=>filled(v)).map(([k,v])=>[k,v.trim()]));
      const key=tool.number?'id:'+tool.number:'values:'+JSON.stringify(Object.keys(toolLabels).map(k=>tool[k]||''));
      const merged=toolMap.get(key)||{};
      for(const [k,value] of Object.entries(tool)){
        if(!value)continue;
        if(merged[k] && merged[k]!==value)
          throw Error('仪器 '+tool.number+' 的'+(toolLabels[k]||k)+'不一致，请核对原始记录');
        merged[k]=value;
      }
      toolMap.set(key,merged);
    }
  }
  // Keep different ambient conditions and instrument ranges attached to the
  // project that recorded them. Never average values or inherit a missing range.
  for(const key of conditions){
    const entries=[...sources].map(([id,r])=>[id,conditionValue(r,id,key)?.trim()||'']);
    const values=new Set(entries.map(([,value])=>value));
    if(values.size===1){
      const [value]=values;
      if(value)combined.v[key]=value;
      continue;
    }
    for(const [id,value] of entries){
      const reading=numeric(value);
      if(value && ((key==='temp' && reading===null) ||
         (key==='rh' && (reading===null || reading<0 || reading>100))))
        throw Error('请核对分项温湿度');
      combined.projectConditions??={};
      combined.projectConditions[id]??={};
      combined.projectConditions[id][key]=value;
    }
  }
  combined.v.tester=[...new Set(records.flatMap(r=>(r.v.tester||'').split(/[、,，;；\n]/)).map(s=>s.trim()).filter(Boolean))].join('、');
  combined.v.note=records.filter(r=>filled(r.v.note)).map(r=>(r.v.tester||'未填试验人')+' · '+r.v.note).join('\n');
  if(combined.v.note.length>480||combined.v.tester.length>120)throw Error('合并后人员或备注过长，请分开出具');
  combined.v.verdict='待复核';
  combined.tools=toolMap.size?[...toolMap.values()]:[{}];
  const mergedGroups=active(combined);
  for(const [id,r] of sources){
    const g=active(r).find(x=>x.id===id),dest=mergedGroups.find(x=>x.id===id);
    if(!dest||JSON.stringify(dest.rows)!==JSON.stringify(g.rows))
      throw Error('合并将改变项目的测点或对比设置，请核对铭牌和项目配置');
  }
  return combined;
}
function mergeTrials(){
  const records=chosen().map(rid);
  let combined;
  try{combined=combineTrials(records);}
  catch(e){return pop('无法合并','<p class="mt">'+esc(e.message)+'</p>');}
  pop('合并试验项目','<p class="mt">'+esc(deviceTitle(combined)+' · '+combined.v.nature+' · '+combined.v.date)+'</p>'+
    records.map(r=>'<div class="transferItem">'+esc(r.v.tester||'未填试验人')+'<small>'+esc(active(r).filter(g=>hasTestData(g,r.v)).map(g=>g.title).join('、'))+'</small></div>').join('')+
    (combined.projectConditions?'<p>不同试验条件按项目保留在报告中，修改时请编辑原件后重新合并。</p>':'')+
    '<p>忽略空白项目，保留原件，仅勾选合并后的新记录。结论与签审需重新填写。</p><div class="spread modalfoot">'+
    btn('取消','modal.close()')+btn('合并为一份','','primary')+'</div>');
  $('#modal .primary').onclick=()=>{
    const next={...db,records:[combined,...db.records]}, ids=new Set([combined.id]);
    try{storeBook(next,ids);}catch{return toast('存储不足，未合并');}
    db=next;selected=ids;storageError=false;page('reports');
  };
}
