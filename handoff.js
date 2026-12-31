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
  const validate = r=>{
    const {id,type,v,on,extra,tools}=r;
    if (!Object.prototype.hasOwnProperty.call(kinds,type) || typeof type!=='string' || !strings(v) ||
        !Array.isArray(tools) || !tools.every(strings) || !strList(on) ||
        !Array.isArray(extra) || !extra.every(x=>x && typeof x.title==='string' && strList(x.points)) ||
        (['ct','pt'].includes(type) && !choices.count.includes(v.count))) throw Error('记录字段无效');
    if (typeof id!=='string' || !/^[a-z0-9]{1,80}$/.test(id)) r.id=uid();
    if (typeof r.assetId!=='string' || !/^[a-z0-9]{1,80}$/.test(r.assetId)) delete r.assetId;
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
    reviewHandoffs(packets);
  },false,true);
}
function recordSummary({v,type}) {
  return `<b>${esc([v.location || v.code,kinds[type]].filter(filled).join(' · '))}</b>
    <small>${esc([v.unit,v.code,v.nature,v.date,v.tester||'未填试验人员'].filter(filled).join(' · '))}</small>`;
}
// Ignore the local identifier and JSON property order when comparing copies.
// Different readings or different instruments always remain separate versions.
function recordContent({type,v,tools,on,extra,projectStaff,projectConditions}) {
  return JSON.stringify({type,v,tools,on,extra,projectStaff,projectConditions},(_,o)=>o && o.constructor===Object ?
    Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])) : o);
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
    for(const key of ['code','location','serial']) {
      if(clean(v[key]) && !['/','—','-'].includes(clean(v[key])))
        link(byDevice,JSON.stringify([r.type,clean(v.unit),v.date,clean(v.nature),key,clean(v[key])]));
    }
    entries.push(item);
    byContent.set(content,item);
  }
  local.forEach(r=>add(r,null));
  for(const packet of packets) packet.records.forEach(r=>add(r,packet));
  const batch=entries.filter(e=>!e.local || e.matches.size || e.repeated);
  const stations=new Set(entries.filter(e=>!e.local || current.has(e.r.id)).map(e=>clean(e.r.v.unit)).filter(Boolean));
  const projects=new Set([project,...packets.map(p=>p.meta.project)].map(clean).filter(Boolean));
  const mixed=stations.size>1 || projects.size>1;
  for(const e of batch) {
    const {unit,location,date,code}=e.r.v;
    e.incomplete=!filled(unit) || !filled(date) || !(filled(location)||filled(code));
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
function handoffDetails(item) {
  const {r}=item;
  const preview=active(r).flatMap(g=>g.rows.filter(row=>hasRow(r.v,row)).map(row=>
    row[0]+' · '+row.slice(1).map((k,i)=>!k.startsWith('=') && filled(r.v[k])?
      g.heads[i+1]+' '+r.v[k]:'').filter(Boolean).join('，')));
  return `<details><summary>核对读数</summary><small>${esc(item.file||'本机记录')}</small>
    ${preview.map(s=>'<p>'+esc(s)+'</p>').join('') || '<p>未填读数</p>'}</details>`;
}
function reviewHandoffs(packets) {
  const {batch,repeats,mixed}=handoffPlan(packets,db.records,selected,db.meta.project);
  if(!batch.length) return toast('文件中没有分项记录');
  const projects=[...new Set(packets.map(p=>p.meta.project?.trim()).filter(Boolean))];
  const adoptProject=!filled(db.meta.project) && projects.length===1 ? projects[0] : '';
  const conflicts=batch.filter(e=>!e.local && e.matches.size).length;
  const itemHTML=(item,i)=>{
    const {r,local,matches,project,incomplete}=item;
    const note=[local?'本机':'接收',project,incomplete?'设备信息不全':'',matches.size?'可能同一设备':'',
      item.repeated?'重复已跳过':''].filter(Boolean).join(' · ');
    return `<div class="transferItem"><label class="transferChoice">
      <input type="checkbox" data-item="${i}" ${item.pick?'checked':''}>
      <span>${recordSummary(r)}<small class="${matches.size||incomplete?'review':''}">${esc(note)}</small></span></label>
      ${matches.size?handoffDetails(item):''}</div>`;
  };
  pop('接收汇总',`<p class="mt">${packets.length} 个文件 · 重复 ${repeats} 份 · 待比对 ${conflicts} 份</p>
    ${mixed?'<p class="notice">场站或项目号不同，请逐份勾选。</p>':''}
    ${adoptProject?`<label class="chooser"><input id="adoptProject" type="checkbox" checked>采用项目号 ${esc(adoptProject)}</label>`:''}
    <p class="mt">勾选加入本次汇编的记录。本机原件始终保留。</p>
    ${batch.map(itemHTML).join('')}
    <div class="spread modalfoot">${btn('取消','modal.close()')}${btn('确认汇总','','primary')}</div>`,'transferPanel');
  const submit=$('#modal .primary');
  const update=()=>{
    const n=batch.filter(e=>e.pick && !e.local).length;
    submit.textContent='确认汇总 · 新增 '+n+' 份';
  };
  for(const el of all('#modal [data-item]')) el.onchange=()=>{batch[+el.dataset.item].pick=el.checked;update();};
  update();
  submit.onclick=()=>{
    if(batch.some(e=>e.pick && [...e.matches].some(m=>m.pick)) &&
        !confirm('同一设备勾选了多份记录，将分开列入报告。确定保留多份？')) return;
    const ids=new Set(chosen()), used=new Set(db.records.map(r=>r.id)), incoming=[];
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
  const skip=new Set(['note','tester','review','reviewDate','reviewReason','verdict','layout','preset_layout',
    ...conditions,...conditions.map(k=>'preset_'+k)]);
  const sources=new Map();
  const toolMap=new Map();
  for(const r of records){
    if(['ct','pt'].includes(r.type) && ctptScope(first.v)!==ctptScope(r.v))
      throw Error('互感器试验相别不一致，请核对原始记录');
    if(!usableTag(first.v.code) && JSON.stringify(hardwareNumbers(first))!==JSON.stringify(hardwareNumbers(r)))
      throw Error('请核对各份记录的出厂编号');
    if(r.type!==first.type || same.some(k=>normalizeAsset(r.v[k])!==normalizeAsset(first.v[k])))
      throw Error('设备、场站、安装位置、编号、日期和试验性质须一致');
    if(r.on.some(id=>id.startsWith('extra')) || !r.on.length || r.type==='instrument')
      throw Error('请选择有标准模板项目的记录，自定义项目和仪器日志请分别保留');
    const used=new Set();
    const fields=new Set();
    for(const g of groups(r)){
      for(const row of g.rows)for(const k of row.slice(1)){
        fields.add(k);
        if(r.on.includes(g.id))used.add(k);
      }
    }
    for(const g of active(r)){
      if(combined.on.includes(g.id))throw Error('两份记录均含“'+g.title+'”，请分别保留或核实项目');
      if(!hasTestData(g,r.v))throw Error('“'+g.title+'”未填写实测数据，请先取消空白项目');
      combined.on.push(g.id);
      sources.set(g.id,r);
      combined.projectStaff[g.id]=r.projectStaff?.[g.id]||r.v.tester||'未填试验人';
    }
    for(const [key,value] of Object.entries(r.v)){
      if(skip.has(key)||!filled(value)||(fields.has(key)&&!used.has(key)))continue;
      if(filled(combined.v[key]) && normalizeAsset(combined.v[key])!==normalizeAsset(value))
        throw Error((labels[key]||'数据项 '+key)+' 不一致，请核对原始记录');
      combined.v[key]=value;
    }
    for(const t of toolsUsed(r)){
      const key=t.number?.trim()||JSON.stringify(t);
      if(toolMap.has(key) && ['tool','spec','number','due'].some(k=>(toolMap.get(key)[k]||'')!==(t[k]||'')))
        throw Error('同编号仪器的信息不一致');
      toolMap.set(key,{...t});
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
  combined.v.layout=combined.projectConditions || records.some(r=>r.v.layout!==first.v.layout)?'金华组合版':first.v.layout;
  combined.v.tester=[...new Set(records.map(r=>r.v.tester).filter(filled))].join('、');
  combined.v.note=records.filter(r=>filled(r.v.note)).map(r=>(r.v.tester||'未填试验人')+' · '+r.v.note).join('\n');
  if(combined.v.note.length>480||combined.v.tester.length>120)throw Error('合并后人员或备注过长，请分开出具');
  combined.v.verdict='待复核';
  combined.tools=toolMap.size?[...toolMap.values()]:[{}];
  for(const r of records){
    for(const g of active(r)){
      const dest=active(combined).find(x=>x.id===g.id);
      if(!dest||JSON.stringify(dest.rows)!==JSON.stringify(g.rows))
        throw Error('合并将改变项目的测点或对比设置，请核对铭牌和项目配置');
    }
  }
  return combined;
}
function mergeTrials(){
  const records=chosen().map(rid);
  let combined;
  try{combined=combineTrials(records);}
  catch(e){return pop('无法合并','<p class="mt">'+esc(e.message)+'</p>');}
  pop('合并试验项目','<p class="mt">'+esc(deviceTitle(combined)+' · '+combined.v.nature+' · '+combined.v.date)+'</p>'+
    records.map(r=>'<div class="transferItem">'+esc(r.v.tester||'未填试验人')+'<small>'+esc(active(r).map(g=>g.title).join('、'))+'</small></div>').join('')+
    (combined.projectConditions?'<p>不同试验条件按项目保留在组合版，修改时请编辑原件后重新合并。</p>':'')+
    '<p>保留原件，仅勾选合并后的新记录。结论与签审需重新填写。</p><div class="spread modalfoot">'+
    btn('取消','modal.close()')+btn('合并为一份','','primary')+'</div>');
  $('#modal .primary').onclick=()=>{
    const next={...db,records:[combined,...db.records]}, ids=new Set([combined.id]);
    try{storeBook(next,ids);}catch{return toast('存储不足，未合并');}
    db=next;selected=ids;storageError=false;page('reports');
  };
}
