'use strict';
// Profiles are stored separately. Old trials are indexed without rewriting them.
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
function equipmentIndex() {
  const map=new Map();
  for (const r of [...(db.devices||[]),...db.records]) {
    if (r.type==='instrument') continue;
    const key=deviceKey(r);
    if (!map.has(key)) map.set(key,{source:r,history:[]});
    const item=map.get(key);
    if (db.devices?.includes(r)) item.profile=r;
    else {
      item.history.push(r);
      if (!item.profile && (item.source.v.date||'')<(r.v.date||'')) item.source=r;
    }
  }
  return [...map.values()].map(item=>{
    item.history.sort((a,b)=>(b.v.date||'').localeCompare(a.v.date||''));
    return item;
  });
}
function isProfile() {
  return cur && db.devices?.includes(cur);
}
function copyProfile(source) {
  const r=copyTrial(source,false);
  r.tools=[{}];
  for (const k of ['made','plateNote','gasTemp','ops','sampleNo','sampleTime','oilTemp','tempF',...meterFields]){
    delete r.v[k];
    delete r.v['preset_'+k];
  }
  if(db.devices?.includes(source)) carryMeters(source,r);
  registerDevice(r,true);
}
function carryMeters(source,r) {
  for(const k of meterFields)if(filled(source.v[k]))r.v[k]=r.v['preset_'+k]=source.v[k];
}
function registerDevice(r,copied=false) {
  if (r.type==='instrument') return toast('仪器日志请在任务页导入');
  if (!db.devices) db.devices=[];
  applyDefaults(r,copied);
  const last=db.devices.find(d=>filled(d.v.unit)) || rid(localEntry.id);
  const unit=$('#station')?.value || last?.v.unit;
  if(!copied && filled(unit))r.v.unit=r.v.preset_unit=unit;
  for (const k of ['date','tester','temp','rh','weather']) {
    delete r.v[k]; delete r.v['preset_'+k];
  }
  db.devices.unshift(r);
  save();
  editProfile(r);
}
function editProfile(r) {
  commitActiveStructure();
  modal.close();
  cur=r;
  goto(1);
}
function profilePage() {
  step=1;
  dom.innerHTML='<div class="editor"><div class="edithead"><div class="bar">'+
    btn('设备台账',"page('assets')",'icon','left')+'<h2 class="grow">'+esc(kinds[cur.type])+'</h2><small id="saved">'+
    (storageError?'保存失败':'已保存到本机')+'</small></div></div><div id="stage">'+
    panel('设备档案',fields(['unit','location','code'])+btn('默认试验项目 · '+cur.on.length+' 项','chooseTests()','tint mt'))+nameplate()+
    '<div class="actions mt">'+btn('移除档案','removeProfile()','danger')+'</div></div><div class="foot"><div class="spread">'+
    btn('返回台账',"page('assets')")+btn('安排试验','scheduleTrials([cur])','primary','plus')+'</div></div></div>';
  window.scrollTo(0,0);
}
function removeProfile() {
  if (!isProfile() || !confirm('移除这份设备档案？原试验记录会保留在台账中。')) return;
  db.devices=db.devices.filter(r=>r!==cur);
  save(); page('assets');
}
function deviceTitle(r) {
  return r.v.location || r.v.code || kinds[r.type];
}
function deviceDescription(r) {
  const v=r.v;
  return [v.unit||'未填场站',kinds[r.type],v.code,voltageText(r),v.model,hardwareNumbers(r).filter(usableTag).join(' / ')].filter(filled).join(' · ');
}
function assetPage(){
  const list=equipmentIndex(), chosenAssets=new Set();
  const units=[...new Set(list.map(({source:r})=>r.v.unit).filter(filled))];
  $('#content').innerHTML='<div class="bar intro"><h1>设备台账</h1>'+btn('新增设备','picker()','primary','plus')+'</div>'+
    '<div class="search">'+icon('find')+'<input type="search" id="assetQuery" placeholder="搜索间隔、设备或出厂编号"></div>'+
    '<div class="assetTools"><select id="station" aria-label="按场站筛选"><option value="">全部场站</option>'+
    units.map(u=>'<option>'+esc(u)+'</option>').join('')+'</select><button id="schedule" class="tint" disabled>安排试验</button></div>'+
    '<div class="spread section"><h2 id="assetCount"></h2><button id="pickAssets">全选 / 清空</button></div><div id="assetList" class="stack"></div>';
  let visible=[];
  function update(){
    $('#schedule').disabled=!chosenAssets.size;
    $('#schedule').textContent='安排试验'+(chosenAssets.size?' ('+chosenAssets.size+')':'');
  }
  function render(){
    const q=normalizeAsset($('#assetQuery').value), unit=$('#station').value;
    visible=list.filter(({source:r})=>(!unit || r.v.unit===unit) &&
      normalizeAsset(deviceTitle(r)+' '+deviceDescription(r)).includes(q));
    $('#assetCount').textContent='共 '+visible.length+' 台';
    $('#assetList').innerHTML=visible.map(({source:r,history})=>
      '<div class="record"><input type="checkbox" aria-label="选择设备" '+(chosenAssets.has(r)?'checked':'')+'>'+
      '<button class="grow">'+esc(deviceTitle(r))+'<small>'+esc(deviceDescription(r))+'</small></button>'+
      '<small>'+history.length+' 次</small>'+icon('right')+'</div>').join('')||
      '<div class="empty"><h3>'+(list.length?'无匹配设备':'还没有设备')+'</h3><p>可新增铭牌，或从已有试验记录归档。</p></div>';
    all('#assetList .record').forEach((el,i)=>{
      const item=visible[i];
      el.querySelector('button').onclick=()=>assetHistory(item);
      el.querySelector('input').onchange=e=>{
        if(e.target.checked)chosenAssets.add(item.source); else chosenAssets.delete(item.source);
        update();
      };
    });
    update();
  }
  $('#assetQuery').oninput=render;
  $('#station').onchange=()=>{chosenAssets.clear();render();};
  $('#pickAssets').onclick=()=>{
    const add=visible.some(x=>!chosenAssets.has(x.source));
    for (const {source:r} of visible) if(add)chosenAssets.add(r);else chosenAssets.delete(r);
    render();
  };
  $('#schedule').onclick=()=>scheduleTrials([...chosenAssets]);
  render();
}
function trendRows(history) {
  const current=history.find(r=>active(r).some(g=>hasTestData(g,r.v)));
  if(!current)return '';
  const comparisons=[];
  for(const g of active(current)){
    const old=previousReadings(current,g,history);
    if(!old)continue;
    for (const row of g.rows) row.slice(1).forEach((k,j)=>{
      const a=numeric(old.values.get(k)),b=numeric(current.v[k]);
      if (a===null || b===null || !a) return;
      comparisons.push('<p>'+esc(row[0]+' · '+g.heads[j+1])+'<small>'+esc(old.date+'　'+a+' → '+current.v.date+'　'+b+'　('+trimNum(pct(b,a),2)+'%)')+'</small></p>');
    });
  }
  return comparisons.length?'<details class="trend"><summary>上次与本次读数 · '+comparisons.length+' 个测点</summary><p>仅供比对，未校正环境及试验条件。</p>'+comparisons.join('')+'</details>':'';
}
function assetHistory({source:r,history,profile}){
  pop(deviceTitle(r),'<p class="mt">'+esc(deviceDescription(r))+'</p><div class="actions mt">'+
    (profile?btn('编辑铭牌','','tint'):'')+btn('安排试验','','primary','plus')+btn('复制为同型新设备','','copyProfile')+'</div>'+
    '<details><summary>设备铭牌</summary>'+plate(r).filter(k=>filled(r.v[k])).map(k=>'<p>'+esc((labels[k]||k)+'　'+r.v[k])+'</p>').join('')+
    phasesPlate(r).map(([label,...ks])=>'<p>'+esc(label+'　'+ks.map(k=>r.v[k]||'/').join(' / '))+'</p>').join('')+'</details>'+
    trendRows(history)+'<h3 class="mt">试验历史</h3>'+history.map(x=>
      '<button class="pointLink"><span>'+esc((x.v.date||'未填日期')+' · '+x.v.nature)+'</span><small>'+esc(x.v.tester||'')+'</small>'+icon('right')+'</button>').join(''));
  $('#modal .copyProfile').onclick=()=>copyProfile(r);
  if(profile)$('#modal .actions .tint').onclick=()=>editProfile(profile);
  $('#modal .actions .primary').onclick=()=>scheduleTrials([r]);
  all('#modal .pointLink').forEach((el,i)=>el.onclick=()=>{edit(history[i].id);goto(3);});
}
function scheduleTrials(sources) {
  if(!sources.length)return;
  const first=sources[0], nature=localDefaults.shared?.nature||choices.nature[0];
  const cfg={date:localDate(),nature,tester:localDefaults.shared?.tester||''};
  pop('安排试验', '<p class="mt">'+esc(deviceTitle(first))+' · '+sources.length+' 台</p>'+
    fields(['date','nature','tester'],cfg,'schedule').replace('试验日期','计划日期')+
    '<label class="mt">试验项目<select id="scheduleSet"><option value="same">沿用各设备已选项目</option><option value="default">各设备常用项目</option></select></label>'+
    '<div id="scheduleNote" class="notice" hidden></div><div class="spread modalfoot">'+btn('取消','modal.close()')+btn('创建任务','','primary')+'</div>');
  const field=k=>$('#modal [data-key="'+k+'"]').value;
  $('#modal .primary').onclick=()=>{
    const date=field('date'), nature=field('nature'), tester=field('tester').trim();
    const note=text=>{const el=$('#scheduleNote');el.textContent=text;el.hidden=false;};
    if(!date)return note('请填写计划日期');
    if(sources.some(s=>!filled(s.v.unit)||!filled(s.v.location)))return note('请先为所选设备补全场站和安装部位');
    const planned=sources.map(src=>{
      const r=copyTrial(src,true);
      if(db.devices?.includes(src))carryMeters(src,r);
      applyDefaults(r,true);
      if(src.v.nature!==nature) {
        for(const k of ['basis','cycle','last','omit_factory','omit_previous'])delete r.v[k];
      }
      if(r.v.last>=date)delete r.v.last;
      delete r.v.preset_nature;delete r.v.preset_tester;
      r.planDate=date;
      Object.assign(r.v,{date:'',nature,tester});
      if($('#scheduleSet').value==='default'||!r.on.length) r.on=fresh(src.type).on;
      return r;
    });
    const collision=planned.some(t=>db.records.some(r=>(r.planDate||r.v.date)===date && r.v.nature===nature && deviceKey(r)===deviceKey(t)));
    if(collision && !confirm('同设备当天已有同性质任务。继续另建并保留原记录？'))return;
    const next={...db,records:planned.concat(db.records)};
    try {storeBook(next,selected);}catch {return note('本机存储不足，未创建任务');}
    db=next;storageError=false;taskFilter='all';taskQuery='';
    page();toast('已创建 '+planned.length+' 条任务');
  };
}

// Coverage reports missing planned readings. Optional comparison columns,
// computed fields and unused sample rows never count as measured points.
function measurementPlan(r,g) {
  const v=r.v, tasks=[];
  const present=k=>recorded(v[k]);
  function add(row,j,done=present(row[j])){
    if(excludedPhase(g,row,j))return;
    tasks.push({key:row[j],label:row[0]+' · '+g.heads[j],done});
  }
  const columns=(row,pattern)=>row.slice(1).forEach((k,i)=>{
    if(pattern.test(k))add(row,i+1);
  });
  if(g.id==='ratio'){
    for(const row of g.rows){
      const [,,a,b,c]=row;
      if(present(a)||present(b)){
        add(row,2,numeric(v[a])>0);add(row,3,numeric(v[b])>0);
      }else add(row,4,numeric(v[c])>0);
    }
  }else if(g.id==='trRatio'){
    for(const row of g.rows)for(const j of [2,3,4])add(row,j);
  }else if(['stringTest','pvCurve'].includes(g.id)&&numeric(v.branches)>0){
    for(const row of g.rows)for(const j of (g.id==='stringTest'?[2,3,4,5]:[5,6]))add(row,j);
  }else if(g.id==='dc'){
    for(const row of g.rows) columns(row,/^Rd_/);
  }else if(g.id==='w'){
    const after=g.rows.some(row=>row.some((k,j)=>/^w\d+[ABC]1$/.test(k)&&!excludedPhase(g,row,j)&&present(k)));
    for(const row of g.rows)columns(row,after?/^w\d+[ABC][01]$/:/^w\d+[ABC]0$/);
  }else if(g.id==='hv' && r.type==='moa'){
    for(const row of g.rows)columns(row,/^(u1|leak)[ABC]$/);
  }else if(g.id==='oilBreak'){
    for(const [i,row] of g.rows.entries()){
      if(i && !hasRow(v,row)) continue;
      for(let j=1;j<=6;j++)add(row,j);
    }
  }else if(g.id==='phase'){
    for(const row of g.rows)columns(row,/^(start|finish|match)[ABC]$/);
  }else {
    const points=fieldPeriods(g).flatMap(period=>fieldPoints(g,period));
    const prefixes={ir:/^body[ABC]$/,timing:/^(cl|op)[ABC]$/,basic:/^before[ABC]$/};
    for(const [i,j] of points){
      const row=g.rows[i];
      if(prefixes[g.id]&&!prefixes[g.id].test(row[j])&&!hasRow(v,row))continue;
      if(['withstand','break'].includes(g.id)&&g.heads[j].startsWith('试后') &&
         !points.some(([a,b])=>g.heads[b].startsWith('试后')&&present(g.rows[a][b])))continue;
      add(row,j);
    }
    if(g.id==='ac')for(const row of g.rows)columns(row,/^result[ABC]$/);
    if(g.id==='pol'||g.id==='counter')for(const row of g.rows)
      columns(row,g.id==='pol'?/^pol\d+_\d+$/:/^ok[ABC]$/);
  }
  if(!tasks.length && g.rows.length && g.heads.slice(1).every(h=>/^[ABC]相/.test(h))){
    for(const row of g.rows)if(!/出厂|上次|下限|上限|初值|厂家/.test(row[0]) && hasRow(v,row))
      row.slice(1).forEach((key,j)=>{if(!key.startsWith('='))add(row,j+1);});
  }
  if(!tasks.length){
    const first=g.rows.flatMap(row=>row.slice(1)).find(k=>!k.startsWith('='));
    tasks.push({key:first,label:g.title,done:hasTestData(g,v)});
  }
  return tasks;
}
function trialProgress(r){
  const projects=active(r).map(g=>({g,points:measurementPlan(r,g)}));
  const points=projects.flatMap(p=>p.points),total=points.length;
  const done=points.filter(x=>x.done).length;
  return {projects,total,done};
}
function taskFinished(r) {
  return (r.completed===true && active(r).some(g=>hasTestData(g,r.v))) || (r.completed==null && choices.verdict.includes(r.v.verdict) &&
    r.v.verdict!=='待复核' && filled(r.v.review) && filled(r.v.reviewDate) &&
    active(r).some(g=>hasTestData(g,r.v)) && (r.v.verdict!=='合格'||!passBlockers(r).length));
}
function setTaskState(){
  const finish=!taskFinished(cur);
  if(finish){
    if(!active(cur).some(g=>hasTestData(g,cur.v)))return toast('请先填写实测数据');
    const {done,total}=trialProgress(cur);
    if(!done)return toast('请先录入本次测点');
    if(done<total && !confirm('还有 '+(total-done)+' 个计划测点未填。确认它们不在本次范围内，并结束填报？试验结论不变。'))return;
  }
  cur.completed=finish;
  save();goto(3,true);
  if(!storageError)toast(finish?'已完成填报，试验结论保持原样':'已恢复为待完成');
}
let taskFilter='all', taskQuery='';
function taskTabs(){
  const total=db.records.length,finished=db.records.filter(taskFinished).length;
  const today=db.records.filter(r=>(r.planDate||r.v.date)===localDate()).length;
  return '<div class="taskTabs">'+[['all','全部',total],['today','今日',today],['todo','待完成',total-finished],['done','已完成',finished]].map(([id,title,n])=>
    '<button data-scope="'+id+'" aria-pressed="'+(taskFilter===id)+'" onclick="filterTasks(this)">'+title+' '+n+'</button>').join('')+'</div>';
}
function filterTasks(el){
  taskFilter=el.dataset.scope;
  all('.taskTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  records($('#taskSearch').value);
}
function taskVisible(r){
  if(taskFilter==='today')return (r.planDate||r.v.date)===localDate();
  if(taskFilter==='all')return true;
  return taskFinished(r)===(taskFilter==='done');
}
function taskLink(r){
  const {done,total}=trialProgress(r);
  const complete=taskFinished(r);
  return '<div class="taskTrack"><progress max="'+(total||1)+'" value="'+done+'"></progress><small>'+done+' / '+total+' 测点</small>'+
    btn(complete?'查看核查':done===total?'核查':'继续填写',complete||done===total?"edit('"+r.id+"');goto(3)":"resumeEntry('"+r.id+"')",'tint')+'</div>';
}
function resumeEntry(id) {
  edit(id);
  const progress=trialProgress(cur);
  for(const [i,{g,points}] of progress.projects.entries()){
    const missing=points.find(p=>!p.done);
    if(!missing)continue;
    goto(2);
    for(const period of fieldPeriods(g)){
      const route=fieldPoints(g,period);
      if(!filled(cur.v[missing.key]) && route.some(([row,col])=>g.rows[row][col]===missing.key)){
        const keys=new Set(points.filter(p=>!p.done).map(p=>p.key));
        return keypad(i,route[0][0],period,keys);
      }
    }
    return locateCheck(cur.id,2,missing.key,i);
  }
  goto(3);
}

function reportChecks(r, result=inspect(r)){
  const rows=[],v=r.v;
  const add=(kind,text,tab,key,index)=>rows.push({kind,text,tab,key,index});
  for(const k of ['unit','location','date','tester',...(systemTypes.has(r.type)?['system']:[])])
    if(!filled(v[k])||v[k].trim()==='/')add('缺少数据',labels[k]||'系统电压等级',0,k);
  const plateKeys=plate(r);
  for(const k of ['model','maker','serial','kv','connection','kva','moatype','medium','ptMedium'])
    if(plateKeys.includes(k)&&(!filled(v[k])||v[k].trim()==='/'))add('缺少数据','铭牌 · '+labels[k],1,k);
  if(phasesPlate(r).length)for(const c of (r.type==='moa'?moaScope(v):ctptScope(v)))if(!usableTag(v['no'+c]))add('缺少数据',c+' 相出厂编号',1,'no'+c);
  const tools=toolsUsed(r);
  if(!tools.length)add('缺少数据','试验仪器及有效期',2,'tool');
  for(const t of tools){
    const idx=r.tools.indexOf(t);
    for(const key of ['tool','number','due'])if(!filled(t[key]))
      add('缺少数据','仪器 '+(idx+1)+' · '+formLabels[key],2,key,'tool'+idx);
    if(t.due && !validDay(t.due))add('超限或异常','仪器 '+(idx+1)+' · 有效日期无效',2,'due','tool'+idx);
    else if(t.due && t.due<v.date)add('超限或异常',(t.tool||'仪器')+' 已超过有效期',2,'due','tool'+idx);
  }
  if(r.type==='cable' && r.on.includes('ac')){
    if(!choices.insType.includes(v.insType))add('缺少数据',labels.insType,1,'insType');
    if(!recorded(v.rating))add('缺少数据',labels.rating,1,'rating');
  }
  if(specialist[r.type]&&!filled(v.basis))add('缺少判据','专项试验依据',0,'basis');
  if (['ct','pt'].includes(r.type) && r.on.includes('ratio'))
    for(const i of range(Number(v.count)))if(!filled(v['ratio'+i]))add('缺少数据','第 '+i+' 组额定变比',1,'ratio'+i);
  const {projects}=trialProgress(r);
  if(!projects.length)add('缺少数据','尚未选择试验项目',2);
  const manual=[];
  for(const [i,{g,points}] of projects.entries()){
    const missing=points.filter(p=>!p.done);
    if(missing.length)add('缺少数据',g.title+' · 缺 '+missing.length+' 项'+
      (missing[0].label===g.title?'':'，'+missing[0].label),2,missing[0].key,i);
    const keys=g.rows.flatMap(row=>row.slice(1));
    if(hasTestData(g,v) && !keys.some(k=>result.requirements[k]||result.byKey[k]))
      manual.push({title:g.title,index:i});
  }
  if(manual.length)add('人工复核','无自动限值，请按适用依据核对 · '+manual.map(m=>m.title).join('、'),2,undefined,manual[0].index);
  for(const item of result.items){
    if(item.level==='ok'||item.key==='due')continue;
    const index=projects.findIndex(({g})=>g.rows.some(row=>row.slice(1).includes(item.key)));
    const tab=index>=0?2:plateKeys.includes(item.key)?1:0;
    add(item.level==='warn'?'超限或异常':/未匹配|缺少.*(限|依据|判据)/.test(item.text)?'缺少判据':'人工复核',item.text,tab,item.key,index);
  }
  if(v.verdict==='待复核'||!v.verdict)add('人工复核','试验结论待确认',3,'verdict');
  for(const [key,message] of signatureChecks(v))
    add('人工复核',message,key==='date'?0:3,key);
  if(v.layout==='长兴原版'&&fixedReason(r))add('超限或异常','版式不适用 · '+fixedReason(r),3,'layout');
  return rows;
}
function locateCheck(id,tab,key,index){
  edit(id);goto(tab);
  const section=tab===2 && typeof index==='number' && index>=0 ? $('#status'+active(cur)[index].id)?.closest('details'):null;
  if(section)section.open=true;
  const target=[...(section||$('#stage')).querySelectorAll('[data-key]')].find(el=>
    el.dataset.key===key && (typeof index!=='string'||el.dataset.bind===index))||section||$('#stage');
  target.classList.add('locate');
  target.scrollIntoView({block:'center'});
}
function checkList(ids,book=false){
  const records=ids.map(rid).filter(Boolean);
  if(!records.length)return toast('请先选择分项报告');
  const issues=records.flatMap(r=>reportChecks(r).map(x=>({...x,r})));
  const summary=book?ledgerIssues(records):[];
  if(book && ['author','check','review','approve'].some(k=>!filled(db.meta[k])))summary.push('汇编签审信息未填写完整');
  const links=[];
  const body=['超限或异常','缺少数据','缺少判据','人工复核'].map((kind,i)=>{
    const items=issues.filter(x=>x.kind===kind);
    if(!items.length)return '';
    return '<details '+(i<2?'open':'')+'><summary>'+kind+' · '+items.length+'</summary>'+items.map(x=>{
      links.push(x);
      return '<button class="pointLink"><span>'+esc((book?deviceTitle(x.r)+' · ':'')+x.text)+'</span>'+icon('right')+'</button>';
    }).join('')+'</details>';
  }).join('');
  pop('报告质检','<p class="mt">'+records.length+' 份记录 · '+issues.length+' 项提示</p>'+
    (summary.length?'<p class="notice">'+summary.map(esc).join('<br>')+'</p>':'')+
    '<p id="printCheck" class="info">正在检查表格与分页…</p>'+body+
    '<p class="mt">按已选项目提示漏项，未测项及适用条件请人工核对。</p>');
  all('#modal .pointLink').forEach((el,i)=>el.onclick=()=>{
    const x=links[i];locateCheck(x.r.id,x.tab,x.key,x.index);
  });
  verifyLayout(records,book,$('#printCheck'));
}
async function verifyLayout(records,book,el){
  try{
    for(const r of records)for(const s of series(r)){
      if(s.heads && s.rows.some(row=>row.length!==s.heads.length))throw Error('表头列数与数据不符');
      if(s.widths && s.rows.some(row=>row.length!==s.widths.length))throw Error('表格列宽与数据不符');
    }
    let pages=0;
    if(book)pages=(await bookPlan(records,db.meta)).total;
    else if(fixedReason(records[0]))pages=await dynamicPages(records[0],null);
    else pages=forms[records[0].type].length;
    el.textContent='列数已核对 · 预计 '+pages+' 页，请预览';
  }catch(e){el.textContent='请复核排版 · '+e.message;el.className='notice';}
}

// Local recovery only. Trash and the reminder are excluded from team packets.
function showTrash(){
  pop('最近删除','<p class="mt">本机保留最近 10 条已删任务。恢复后请重新勾选汇编。</p>'+
    deletedTrials.map(r=>'<div class="record"><span class="grow">'+esc(deviceTitle(r))+'<small>'+
      esc([r.v.unit,kinds[r.type],r.v.nature,r.v.date].filter(filled).join(' · '))+'</small></span><button>恢复</button></div>').join('')+
    (deletedTrials.length?btn('清空最近删除','emptyTrash()','danger'):''));
  all('#modal .record button').forEach((el,i)=>el.onclick=()=>{
    const restored={...deletedTrials[i]};
    if(rid(restored.id))restored.id=uid();
    const next={...db,records:[restored,...db.records]};
    const remaining=deletedTrials.filter((_,j)=>j!==i);
    try{storeBook(next,selected,remaining);}catch{return toast('本机存储不足，未恢复');}
    deletedTrials=remaining;db=next;page();toast('已恢复任务');
  });
}
function emptyTrash(){
  if(!confirm('永久删除已移除的任务？此操作无法撤销。'))return;
  try{storeBook(db,selected,[]);}catch{return toast('存储不可用');}
  deletedTrials=[];page('library');
}
function backupDue(){
  return (db.records.length||db.devices?.length) &&
    (!lastBackup || Date.parse(localDate())-Date.parse(lastBackup)>=7*86400000);
}
function confirmBackup(){
  if(!confirm('已在文件管理器中确认最新备份文件保存成功？'))return;
  lastBackup=localDate();save();page('library');
}
