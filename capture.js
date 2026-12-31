'use strict';
// Recognize explicit Chinese place values only. Ambiguous shorthand such as
// “一百二” stays in the original transcript for manual correction.
function spokenInteger(text) {
  if (/^\d+$/.test(text)) return text;
  const units = { 万: 10000, 千: 1000, 百: 100, 十: 10 };
  let total = 0, last = 100000, digit = null, zero = false;
  for (const c of text) {
    if (c === '0') {
      if (!total || zero || digit !== null) return '';
      zero = true;
    } else if (/^[1-9]$/.test(c)) {
      if (digit !== null) return '';
      digit = Number(c);
    } else {
      const u = units[c];
      if (!u || u >= last || (total && (last > u * 10) !== zero)) return '';
      if (digit === null && (total || u !== 10)) return '';
      total += (digit ?? 1) * u;
      digit = null;
      zero = false;
      last = u;
    }
  }
  if (digit === null ? zero : (last > 10) !== zero) return '';
  return String(total + (digit || 0));
}
function readingTokens(text) {
  // Only a single spoken reading can have a lead-in. Keep the transcript intact in the UI.
  text = text.trim().replace(/^[^0-9零一二三四五六七八九负点正<>≤≥+-]{0,8}结果是/, '').replace(/结束[。.]?$/, '');
  const digits = '零一二三四五六七八九';
  const cleaned = text.replace(/，/g, ' ').normalize('NFKC').trim()
    .replace(/大于等于|不小于/g, '≥').replace(/小于等于|不大于/g, '≤')
    .replace(/大于/g, '>').replace(/小于/g, '<').replace(/[负−]/g, '-')
    .replace(/点/g, '.').replace(/[〇幺两]/g, (d) => ({ 〇: '0', 幺: '1', 两: '2' })[d])
    .replace(/[零一二三四五六七八九]/g, (d) => digits.indexOf(d))
    .replace(/([><≥≤+-]=?)\s+(?=[\d.])/g, '$1');
  if (!cleaned || /\d,\d/.test(cleaned)) return [];
  const values = [];
  for (const raw of cleaned.split(/[\s,、;；]+/).filter(Boolean)) {
    const m = raw.match(/^((?:[<>]=?|[≥≤])?[+-]?)([\d十百千万]*)(\.\d+)?$/);
    if (!m || (!m[2] && !m[3])) return [];
    const whole = m[2] ? spokenInteger(m[2]) : '0';
    if (!whole) return [];
    values.push(m[1] + whole + (m[3] || ''));
  }
  return values;
}
function numericTarget(group, row, index) {
  return index > 0 && !row[index].startsWith('=') &&
    !(group.id === 'oilBreak' && index > 6) && !(group.id === 'capacityRun' && index > 3);
}
function defaultColumn(group,row,v) {
  const cols=group.heads.map((_,i)=>i).filter(i=>numericTarget(group,row,i));
  if(group.id==='w')return cols.find(i=>group.heads[i].startsWith('A相前'))||cols[0];
  if(group.id==='withstand')return cols.find(i=>group.heads[i].startsWith('试前'))||cols[0];
  return cols.find(i=>/^实测/.test(group.heads[i])) || cols.find(i=>!filled(v[row[i]])) || cols[0];
}
function photoText(value) {
  return numberText(value).replace(/／/g,'/');
}
function photoReading(value,ir) {
  return value.length<=80 && (/^(?:[<>]=?|[+-])?\d+(?:\.\d+)?$/.test(value) || (ir && meterSymbol(value)));
}
function captureRow(groupIndex, rowIndex, continuation=null) {
  const target=cur, group=active(target)[groupIndex], row=group.rows[rowIndex];
  const eligible=(r,j)=>numericTarget(group,r,j) && !excludedPhase(group,r,j);
  const cols=group.heads.map((_,i)=>i).filter(j=>eligible(row,j));
  if(!cols.length)return toast('本行没有本次试验的拍照测点，请核对相别。');
  const preferred=continuation?.col ?? defaultColumn(group,row,target.v);
  // If A is absent, start on the first selected phase in the same test period.
  const first=cols.includes(preferred) ? preferred :
    cols.find(j=>group.heads[j].slice(1)===group.heads[preferred]?.slice(1)) ?? cols[0];
  const start=cols.map(i=>`<option value="${i}">${esc(group.heads[i])}</option>`).join('');
  pop('核对测点读数', `
    <div class="captureMode"><button id="singlePhoto">仪器单值</button><button id="sheetPhoto">手抄记录</button></div>
    <strong>${esc(group.title)} · ${esc(row[0])}</strong>
    <div class="actions mt">${btn('拍照', '', 'tint', 'camera')}${btn('相册', '', 'tint')}</div>
    <p id="modeHelp"></p>
    <div id="photoArea" hidden><canvas></canvas><div class="actions">${btn('识别选区', '', 'tint')}<button type="button" id="zoomPhoto" disabled>放大选区</button>${btn('恢复整图', '')}</div></div>
    <p id="readStatus" role="status"></p>
    <label><span id="candidateLabel"></span><textarea rows="1" id="sourceText" maxlength="500"></textarea></label>
    <div class="photoPrefs"><label>填写栏<select id="photoCol">${start}</select></label>
    <label id="directionLabel">填写方向<select id="photoDir"><option value="row">同一行向右</option><option value="col">同一列向下</option></select></label></div>
    <div id="paperCount"><label>原表格数（含空格）<input type="number" min="1" max="60" id="photoCount" inputmode="numeric"></label><button id="byHand">对照原图逐格填</button></div>
    <div class="actions">${btn('按顺序分配', '', 'tint')}</div>
    <div id="proofPhoto" hidden><canvas></canvas><button type="button" id="reframe">重新框选</button></div><div id="pendingReadings"></div>
    <button id="nextPhoto" type="button" class="tint" hidden></button>
    <div class="spread modalfoot">${btn('取消', 'modal.close()')}${btn('确认填入', '', 'primary')}</div>`, 'capturePanel');
  const status=$('#readStatus'),source=$('#sourceText'),area=$('#photoArea');
  const pick=$('#photoCol'), direction=$('#photoDir'), preview=$('#pendingReadings');
  const [camera,album,scan,zoom,reset,distribute,apply]=all('#modal .actions button, #modal .primary');
  const nextPhoto=$('#nextPhoto');
  const alive=()=>modal.open && status.isConnected && cur===target;
  const say=text=>{status.textContent=text;};
  let photoSession=0, changes=[], revision=0, crop=null, paper=false, cells=null;
  const count=$('#photoCount');
  const single=$('#singlePhoto'),sheet=$('#sheetPhoto');
  pick.value=String(first);
  if(['dc','acbR','withstand','ratio'].includes(group.id))direction.value='col';
  if(group.id==='w'){
    direction.options[0].text='原表列序（各相前后交替）';
    direction.add(new Option('同一时段按相别','phase'));
    direction.value='phase';
  }
  if(continuation?.direction)direction.value=continuation.direction;
  function clearPlan() {
    nextPhoto.hidden=true;
    revision++;
    changes=[];
    if(!$('#proofPhoto').hidden)area.hidden=false;
    $('#proofPhoto').hidden=true;
    preview.replaceChildren();
    apply.disabled=true;
  }
  function targets(sequence=false){
    const j=Number(pick.value);
    if(!cols.includes(j))return [];
    if(!paper && !sequence)return [[row,j]];
    const phase=direction.value==='phase';
    if(phase && !/^[ABC]相/.test(group.heads[j]))return [];
    return direction.value==='col' ?
      group.rows.slice(rowIndex).filter(r=>eligible(r,j)).map(r=>[r,j]) :
      cols.filter(c=>c>=j && (!phase || group.heads[j].slice(1)===group.heads[c].slice(1))).map(c=>[row,c]);
  }
  function resetCount(){
    const n=targets().length;
    count.max=Math.min(60,n);
    count.value=Math.min(n,direction.value==='col'?3:60);
  }
  function mode(next){
    clearPlan();
    cells=null;
    paper=next;
    single.setAttribute('aria-pressed',String(!paper));
    sheet.setAttribute('aria-pressed',String(paper));
    $('#paperCount').hidden=!paper;
    $('#directionLabel').hidden=!paper && !crop;
    $('.photoPrefs').classList.toggle('one',!paper && !crop);
    $('#modeHelp').textContent=paper?
      '框选整行并保留四边，核对格数。':
      '一图一数，避开量程和副屏。';
    $('#candidateLabel').textContent=paper?'读数（空格分隔，缺测填 /）':'仪器读数';
    distribute.textContent=paper?'按顺序分配':'核对单值';
    distribute.setAttribute('aria-label',distribute.textContent);
    resetCount();
    source.value='';say('');
  }
  single.onclick=()=>{if(paper)mode(false);};
  sheet.onclick=()=>{if(!paper)mode(true);};
  mode(false);
  $('#reframe').onclick=()=>{
    clearPlan(); source.value='';
    area.scrollIntoView({block:'center'});
    say('请重新框选读数。');
  };
  source.oninput=()=>{clearPlan();say('请重新核对。');};
  count.oninput=()=>{clearPlan();cells=null;if(crop)source.value='';say('格数已变，请重新识别或逐格填。');};
  pick.onchange=direction.onchange=e=>{
    clearPlan();
    if(group.id==='w' && e.target===pick && direction.value!=='col')
      direction.value=/^[ABC]相/.test(group.heads[Number(pick.value)])?'phase':'row';
    resetCount();
    if(paper && crop)source.value='';
    say('请重新核对测点和单位。');
  };
  distribute.onclick=()=>stage(false);
  $('#byHand').onclick=()=>stage(true);
  function stage(manual){
    clearPlan();
    const fields=targets(), size=paper?Number(count.value):1;
    if(!fields.length)return say('请先选择试前或试后的起始相。');
    if(!Number.isInteger(size)||size<1||size>Math.min(60,fields.length))
      return say('当前方向可填 1 至 '+Math.min(60,fields.length)+' 格，请核对原表。');
    const values=manual?Array(size).fill(''):source.value.trim().split(/[ \t　]+/).map(photoText);
    if(values.length!==size)return say(paper?'识别到 '+values.length+' 个值，原表 '+size+' 格。请核对空格，或逐格填。':'仪器单值只接受一个数，请重新框选主读数。');
    if(!manual && values.some((v,i)=>!(paper && (v==='/' || v==='?')) &&
      !photoReading(v,isIRCell(group,...fields[i]))))
      return say('请核对符号和小数点，读数中不要包含单位。');
    changes=values.map((v,i)=>{
      const [r,c]=fields[i];
      return {key:r[c],ir:isIRCell(group,r,c),label:r[0]+' · '+group.heads[c],v:v==='/'?'':v};
    });
    if(crop){
      const proof=$('#proofPhoto canvas');
      const scale=Math.min(1,1000/crop.width);
      proof.width=Math.max(1,Math.round(crop.width*scale)); proof.height=Math.max(1,Math.round(crop.height*scale));
      proof.getContext('2d').drawImage(crop,0,0,proof.width,proof.height);
      area.hidden=true; $('#proofPhoto').hidden=false;
    }
    preview.innerHTML=changes.map(({key,label,v,ir},i)=>`<label>${paper?(i+1)+'. ':''}${esc(label)}${v==='?'?'<small class="warn">未识别，请补填 <button type="button" class="skipPhotoCell">/ 跳过</button></small>':''}${filled(target.v[key])?'<small>原值 '+esc(target.v[key])+'</small>':''}<input ${ir?'list="meterSymbols"':'inputmode="decimal"'} value="${esc(v)}" maxlength="80" placeholder="${paper?'跳过':'必填'}" aria-label="${esc(label)}"></label>`).join('')+
      (!paper && crop ? '<label class="mt">看原图复输一次<input id="photoRepeat" inputmode="decimal" autocomplete="off" maxlength="80" placeholder="按原图保留小数位"></label><small id="repeatResult" aria-live="polite"></small>' : '')+
      '<label class="chooser"><input id="photoChecked" type="checkbox">已对照照片核对测点、正负号、小数点和单位</label>';
    if(paper && cells?.length===size){
      preview.querySelectorAll('label:not(.chooser)').forEach((label,i)=>{
        cells[i].className='paperCell';
        label.append(cells[i]);
      });
    }
    for(const button of preview.querySelectorAll('.skipPhotoCell')){
      button.onclick=()=>{
        const input=button.closest('label').querySelector('input');
        input.value='/';
        input.dispatchEvent(new Event('input',{bubbles:true}));
      };
    }
    const checked=$('#photoChecked');
    const next=!paper && crop && targets(true).slice(1).find(([r,c])=>
      r[c]!==changes[0].key && !filled(target.v[r[c]]) &&
      !(group.id==='ratio' && c===4 && (filled(target.v[r[2]]) || filled(target.v[r[3]]))));
    if(next){
      const [r,c]=next;
      nextPhoto.hidden=false;
      nextPhoto.textContent='保存并拍下一格 · '+r[0]+' · '+group.heads[c];
      nextPhoto.onclick=()=>commit({index:group.rows.indexOf(r),col:c,direction:direction.value});
    }
    const repeat=$('#photoRepeat'), reading=preview.querySelector('input');
    function syncCheck() {
      if (repeat) {
        repeat.inputMode=meterSymbol(reading.value)?'text':'decimal';
        const same=!!reading.value.trim() && photoText(reading.value)===photoText(repeat.value);
        checked.disabled=!same;
        if(!same) checked.checked=false;
        const feedback=$('#repeatResult');
        feedback.textContent=same?'两次一致，请核对测点和单位。':repeat.value.trim()?'两次不一致，请对照原图检查上方读数和复输值。':'复输一致后可确认填入。';
        feedback.className=repeat.value && !same?'warn':'';
      }
      if(paper){
        checked.disabled=all('#pendingReadings input:not([type=checkbox])').some((el,i)=>{
          const v=el.value.trim();
          return v==='?' || (!v && changes[i].v==='?');
        });
        if(checked.disabled)checked.checked=false;
      }
      apply.disabled=nextPhoto.disabled=!checked.checked;
    }
    checked.onchange=syncCheck;
    preview.oninput=e=>{
      if(e.target===checked)return;
      checked.checked=false;
      if(repeat && e.target===reading)repeat.value='';
      syncCheck();
    };
    syncCheck();
    say('待核对 '+changes.length+' 格。请逐项检查下方对应关系。');
    if(manual)preview.scrollIntoView({block:'center'});else modal.scrollTop=modal.scrollHeight;
  };
  apply.onclick=()=>commit(null);
  function commit(next){
    if(!alive()||apply.disabled||!$('#photoChecked')?.checked)return;
    const inputs=all('#pendingReadings input:not([type=checkbox]):not(#photoRepeat)');
    const repeat=$('#photoRepeat');
    if(!paper && crop && (!repeat || photoText(repeat.value)!==photoText(inputs[0].value)))
      return say('请对照原图重新复输。');
    const pairs=[];
    for(const [i,{key,ir,v}] of changes.entries()){
      const value=photoText(inputs[i].value);
      if(paper && (value==='/' || (!value && v!=='?')))continue;
      if(!photoReading(value,ir))return say('请检查下方读数。仅绝缘电阻允许 ∞、OL 或超量程。');
      pairs.push([key,value]);
    }
    const edits=pairs.filter(([key,v])=>v!==target.v[key]);
    if(!edits.length)return say('读数未发生变化。');
    if(edits.some(([key])=>filled(target.v[key])) && !confirm('将覆盖已有读数，确认已核对原始记录？'))return;
    const patch=Object.fromEntries(edits);
    Object.assign(target.v,patch);
    invalidate();save();
    for(const el of all('#stage .measure input'))if(Object.hasOwn(patch,el.dataset.key))el.value=patch[el.dataset.key];
    refresh();
    if(storageError){
      modal.close();
      return;
    }
    if(next){
      captureRow(groupIndex,next.index,next);
      return;
    }
    modal.close();
    toast('已填入 '+edits.length+' 格');
  }
  function receive(text, quality) {
    if (!alive()) return;
    clearPlan();
    if(!paper && /\s/.test(text.trim())){
      source.value='';
      return say('检测到多个读数。请缩小到一个读数，或对照仪器手填。');
    }
    source.value = text.trim();
    if(quality.reflection){
      if(!source.value)return say('选区有强反光，未给出读数。请关闭闪光灯，稍微改变拍摄角度后重拍。');
      return say('反光区域已增强。请对照原图核实数字和小数点，看不清时请重拍。');
    }
    say(source.value ? '请核对读数和填写栏，特别检查小数点。' : '读数不清，未填入。请避开反光和表格线，或对照照片输入。');
  }
  camera.onclick = () => choose(true);
  album.onclick = () => choose(false);
  if(continuation){
    say((continuation.direct?'请拍摄 ':'上一格已保存。请拍摄 ')+row[0]+' · '+group.heads[first]+'。');
    choose(true);
  }
  function choose(takePhoto) {
    pickFile('image/*', async (file) => {
      if(!alive())return;
      const session = ++photoSession;
      clearPlan(); cells=null; crop=null; source.value=""; area.hidden=true;
      const valid = () => alive() && session === photoSession;
      try {
        if (!valid()) return;
        const image = await createImageBitmap(file);
        if (!valid()) { image.close(); return; }
        const canvas = area.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        const scale = Math.min(1, 3000 / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        image.close();
        const original = document.createElement('canvas');
        original.width = canvas.width;
        original.height = canvas.height;
        original.getContext('2d').drawImage(canvas, 0, 0);
        area.hidden = false;
        $('#directionLabel').hidden=false;
        $('.photoPrefs').classList.remove('one');
        source.value = '';
        let start, rect, view;
        const point = (e) => {
          const b = canvas.getBoundingClientRect();
          return [[e.clientX - b.left,b.width,canvas.width],[e.clientY - b.top,b.height,canvas.height]]
            .map(([v, size, max]) => Math.round(max * Math.min(1, Math.max(0, v / size))));
        };
        // Keep each view at source resolution. Never scan the darkened overlay.
        function showView(image) {
          clearPlan(); cells=null; view=crop=image; source.value=''; start=rect=null;
          zoom.disabled=true;
          canvas.width=view.width;canvas.height=view.height;
          canvas.style.width='min(100%, '+(38*view.width/view.height)+'vh)';
          ctx.drawImage(view,0,0);
        }
        reset.onclick = () => {
          showView(original);
          say(paper?'先粗框目标行，放大后再精框四边。':'请只框选一个读数。');
        };
        zoom.onclick=()=>{
          if(!rect || zoom.disabled)return;
          showView(crop);
          say(paper?'请精框一行，保留四边。':'请精框一个读数。');
        };
        reset.onclick();
        canvas.onpointerdown = (e) => {
          if (!e.isPrimary) return;
          clearPlan(); cells=null; crop=view; source.value=''; rect=null; zoom.disabled=true;
          ctx.drawImage(view,0,0); canvas.setPointerCapture(e.pointerId);
          start = point(e);
        };
        canvas.onpointermove = (e) => {
          if (!start || !e.isPrimary) return;
          const [x,y] = point(e), [a,b] = start;
          rect = [Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)];
          ctx.drawImage(view, 0, 0);
          ctx.fillStyle = 'rgba(18,40,68,.55)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          if (rect[2] && rect[3]) ctx.drawImage(view, ...rect, ...rect);
        };
        canvas.onpointercancel=()=>showView(view);
        canvas.onpointerup = e => {
          if(!start || !e.isPrimary)return;
          start=null;
          if(rect && rect[2] && rect[3]){
            crop=document.createElement('canvas');
            crop.width=rect[2];crop.height=rect[3];
            crop.getContext('2d').drawImage(view,...rect,0,0,crop.width,crop.height);
            zoom.disabled=crop.width<10 || crop.height<8;
            say(zoom.disabled?'选区太小，请重新框选。':'');
          }
        };
        scan.onclick = async () => {
          if(start || (rect && (rect[2]<10 || rect[3]<8)))return say('选区太小，请重新框选。');
          const clip=crop;
          clearPlan(); cells=null; const job=revision; source.value=''; say('正在离线识别…');
          scan.disabled = true;
          try {
            await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
            if(!valid() || job!==revision)return;
            if(paper){
              const n=Number(count.value);
              if(!Number.isInteger(n) || n<1 || n>Math.min(60,targets().length))
                return say('请先核对原表格数和填写方向。');
              const result=readRuledRow(clip,n);
              if(result?.error)return say(result.error);
              if(result){
                cells=result.cells;
                source.value=result.values.join(' ');
                const missing=result.values.filter(v=>v==='?').length;
                return say('已按表格线定位 '+n+' 格。/ 表示空格。'+(missing?missing+' 格未识别，分配后请补填或输入 / 跳过。':'请逐格核实。'));
              }
            }
            const quality={};
            const value=readNumericLine(clip,quality);
            if(paper && value && value.split(' ').length!==Number(count.value))
              return say('读数个数与原表格数不符，请保留表格四边重选或逐格填。');
            receive(value,quality);
          } catch {
            if (valid()) say('识别失败，请重新框选或对照照片手填。');
          } finally { scan.disabled = false; }
        };
      } catch { if (valid()) say('无法读取照片，请换用清晰的 JPG 或 PNG 图片。'); }
      finally { window.Native?.clearPhoto(); }
    }, takePhoto);
  }
}

// Keep empty Excel cells in position, including leading tabs. Reject ragged
// blocks and never truncate a paste that crosses a form boundary.
function readingBlock(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const tabs = raw.includes('\t');
  const block = lines.map((line) => {
    if (tabs) return line.split('\t').map((x) => x.trim());
    const values = readingTokens(line);
    if (!values.length) throw Error('请用空格分隔数字，或复制 Excel 单元格。请勿包含表头。');
    return values;
  });
  if (block.some((row) => row.length !== block[0].length || row.some((x) => x.length > 80)))
    throw Error('各行列数应相同，每格最多 80 字。');
  return block;
}

const editableRows = g => g.rows.filter(row => row.slice(1).some(key => !key.startsWith('=')));
function batchEntry(index) {
  const target = cur, sourceGroup = active(cur)[index];
  const group = { ...sourceGroup, rows: editableRows(sourceGroup) };
  const cols = group.heads.map((_, j) => j).filter((j) => j && !group.rows[0][j].startsWith('='));
  const rows = group.rows.map((row) => cols.map((j) => row[j]));
  pop('批量录入', `
    <strong>${esc(group.title)}</strong>
    <p>回车换格，点选起始格可粘贴 Excel 数据。</p>
    <div class="actions">${btn('对照照片', '', 'tint', 'camera')}${btn('从相册选择', '')}</div>
    <div id="paper" hidden><img alt="原始记录对照图"></div>
    <div class="readGrid"><table><thead><tr><th>${esc(group.heads[0])}</th>${cols.map((j) => `<th>${esc(group.heads[j])}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row, i) => `<tr><th>${esc(group.rows[i][0])}</th>${row.map((key, j) =>
      `<td><input data-row="${i}" data-col="${j}" aria-label="${esc(group.rows[i][0] + ' ' + group.heads[cols[j]])}" maxlength="80" value="${esc(target.v[key])}" enterkeyhint="next"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="info" id="batchPos"></p>
    <label>粘贴读数 · 空白格保留原值<textarea id="blockValues" rows="3" placeholder="每行一个测点，列之间用制表符或空格分开"></textarea></label>
    ${btn('预填到表格', '', 'tint mt')}
    <div id="batchMsg" role="status"></div>
    <div class="spread modalfoot">${btn('取消', 'modal.close()')}${btn('确认填入', '', 'primary')}</div>`, 'batchPanel');
  const paper = $('#paper'), img = $('#paper img'), msg = $('#batchMsg');
  const inputs = all('.readGrid input'), box = $('#blockValues');
  const [camera, album, fill, apply] = all('#modal .actions button, #modal .tint.mt, #modal .primary');
  let x = 0, y = 0, photoURL;
  function photo(useCamera) {
    pickFile('image/*', (file) => {
      if (!paper.isConnected) return;
      if (photoURL) URL.revokeObjectURL(photoURL);
      img.onload = img.onerror = () => window.Native?.clearPhoto();
      img.src = photoURL = URL.createObjectURL(file);
      paper.hidden = false;
    }, useCamera);
  }
  modal.addEventListener('close', () => {
    if (photoURL) URL.revokeObjectURL(photoURL);
  }, { once: true });
  camera.onclick = () => photo(true);
  album.onclick = () => photo(false);
  function position(el) {
    inputs[y * cols.length + x].classList.remove('startCell');
    x = +el.dataset.col;
    y = +el.dataset.row;
    el.classList.add('startCell');
    $('#batchPos').textContent = '起始格　' + group.rows[y][0] + ' · ' + group.heads[cols[x]];
  }
  position(inputs[0]);
  inputs.forEach((el, i) => {
    el.onfocus = () => position(el);
    el.onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        inputs[i + 1]?.focus();
      }
    };
    el.onpaste = (event) => {
      const data = event.clipboardData?.getData('text');
      if (!/[\t\r\n]/.test(data || '')) return;
      event.preventDefault();
      box.value = data;
      fill.click();
    };
  });
  fill.onclick = () => {
    try {
      const block = readingBlock(box.value);
      if (y + block.length > rows.length || x + block[0].length > cols.length)
        throw Error('读数超出表格范围，请调整起始格或复制范围。');
      block.forEach((row, i) => row.forEach((val, j) => {
        if (val) inputs[(y + i) * cols.length + x + j].value = val;
      }));
      box.value = '';
      msg.textContent = '已预填 ' + block.length + ' 行 × ' + block[0].length + ' 列，请核对测点和单位。';
    } catch (e) { msg.textContent = e.message; }
  };
  apply.onclick = () => {
    if (target !== cur) return;
    if (box.value.trim()) { msg.textContent = '请先预填或清空粘贴区。'; return; }
    const changes = new Map();
    for (const el of inputs) {
      const key = rows[el.dataset.row][el.dataset.col], val = el.value.trim();
      if (val && val !== target.v[key]) changes.set(key, val);
    }
    if (!changes.size) { msg.textContent = '没有变更，空白格会保留原值。'; return; }
    const count = [...changes.keys()].filter((k) => filled(target.v[k])).length;
    if (count && !confirm('将覆盖已有的 ' + count + ' 个读数，确认已核对？')) return;
    changes.forEach((value, key) => { target.v[key] = value; });
    invalidate();
    save();
    modal.close();
    for (const el of all('#stage .measure input')) {
      if (changes.has(el.dataset.key)) el.value = changes.get(el.dataset.key);
    }
    refresh();
    toast('已填入 ' + changes.size + ' 个读数');
  };
}

// Only visit known measurement fields. The visible group already respects
// reference switches, winding count, tap selection and terminal order.
function fieldPoints(g, period='') {
  const points=[];
  const phaseKeys={
    ir:['body','base'], hv:['u1','leak','u3','ripple'], timing:['cl','bounce','op','clSpeed','opSpeed'],
    loss:['tan','cap'], loop:['loop'], live:['vol','total','resist'], end:['end','endT'],
    ac:['volt','freq','time'], cabledc:['ut','step0','step1','step2','step3','end15'],
    power:['hzU','cont','flash','cut'], main:['pre','post'], basic:['before','after'], res:['r'], pd:['pdU','pdQ'],
    screen:['cu','wire'], sheath:['sheath','liner'], iso:['iso'], fuse:['fuse'],
    capacitance:['uf','dis'], reactance:['xl','ind'], rotate:['stator','rotor','load','vib'],
  };
  const select=(row,j)=>{
    const key=row[j], head=g.heads[j];
    if(!numericTarget(g,row,j)||excludedPhase(g,row,j))return false;
    if(g.id==='ratio')return j===4;
    if(g.id==='w')return /^[ABC]相/.test(head) && head.includes('相'+period);
    if(['withstand','break'].includes(g.id))return head.startsWith('试'+period+' ');
    if(g.id==='dc'||g.id==='acbR')return head.startsWith('实测 ');
    if(g.id==='res' && head.includes('Ω'))return /^[ABC]相/.test(head);
    if(g.id==='oilBreak')return j<=6;
    if(g.id==='battery')return j<=3;
    if(g.id==='ground')return [1,3,4].includes(j);
    if(g.id==='bond')return j===1;
    if(g.id==='core')return j<=2;
    if(g.id==='absorb')return j<=3;
    if(['pv','inv'].includes(g.id))return j<=4;
    if(g.id==='coil')return /^(绝缘|实测) /.test(head);
    if(g.id==='gas')return j<=3;
    return phaseKeys[g.id]?.some(prefix=>ABC.some(c=>key===prefix+c));
  };
  g.rows.forEach((r,i)=>{
    for(let j=1;j<r.length;j++)if(select(r,j))points.push([i,j]);
  });
  return points;
}
const fieldPeriods=group=>['w','withstand','break'].includes(group.id)?['前','后']:[''];
function fieldButtons(group,index){
  return fieldPeriods(group).map(p=>fieldPoints(group,p).length?
    btn(p?'试'+p+'连填':'现场连填',"keypad("+index+",0,'"+p+"')",'tint'):'').join('');
}

// History is a read-only lookup. A site name or bay alone cannot identify
// hardware after replacement. Ambiguous dates and placeholder IDs are ignored.
function previousReadings(target, group, records){
  const v=target.v, clean=x=>String(x??'').trim();
  const serial=x=>/[0-9a-z]/i.test(clean(x)) && !/^(?:0+|N\/?A|NONE|UNKNOWN|NULL|TBD)$/i.test(clean(x));
  const dateOK=d=>/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0,10)===d;
  const phaseIds=phasesPlate(target).length>0;
  if(!useReference(v,'previous') || ['dc','oilBreak'].includes(group.id) ||
     !filled(v.unit) || !filled(v.location) || !dateOK(v.date) ||
     !(phaseIds?ABC.some(c=>serial(v['no'+c])):serial(v.serial)))return null;
  const matchKeys=['nature','unit','location','code','model','maker','serial','system','kv','connection','customGroup','windings','kva','volts','cells','rating','ends','cooltype',
    'medium','ptMedium','moatype','noA','noB','noC','modA','modB','modC'];
  if(['ct','pt'].includes(target.type)){
    matchKeys.push('count',...range(Number(v.count)).flatMap(i=>['term'+i,'ratio'+i]));
  }
  let best=null, duplicate=false;
  for(const r of records){
    if(r.id===target.id || r.type!==target.type || !dateOK(r.v.date) || r.v.date>=v.date ||
       matchKeys.some(k=>clean(v[k])!==clean(r.v[k])))continue;
    if(!best || r.v.date>best.v.date){best=r;duplicate=false;}
    else if(r.v.date===best.v.date)duplicate=true;
  }
  if(!best || duplicate)return null;
  const old=active(best).find(g=>g.id===group.id && g.title===group.title);
  if(!old)return null;
  const values=new Map(), oldFields=new Map();
  for(const row of old.rows)for(let j=1;j<row.length;j++)
    oldFields.set(row[j],[row[0],old.heads[j]]);
  for(const period of fieldPeriods(group)){
    for(const [i,j] of fieldPoints(group,period)){
      const row=group.rows[i], key=row[j],value=best.v[key];
      if(!filled(value) || key.startsWith('='))continue;
      const phase=group.heads[j].match(/^([ABC])相/)?.[1];
      if(phaseIds && !(phase?serial(v['no'+phase]):ABC.every(c=>serial(v['no'+c]))))continue;
      const field=oldFields.get(key);
      if(!field || field[0]!==row[0] || field[1]!==group.heads[j])continue;
      values.set(key,value);
    }
  }
  return {date:best.v.date,values};
}

// Evaluate a draft without mutating the record or invalidating sign-off.
// Multi-phase checks can be attached to the first phase even when entering C.
function keypadFeedback(record,g,row,col,value,baseline){
  const key=row[col];
  const check=inspect({...record,v:{...record.v,[key]:value}});
  const fingerprint=a=>JSON.stringify([a.key,a.level,a.text]);
  const prior=new Set(baseline.items.map(fingerprint));
  const related=check.items.filter(a=>a.key===key || !prior.has(fingerprint(a)));
  const issue=related.find(a=>a.level==='warn') || related.find(a=>a.level==='review');
  const calc=[];
  for(const r of g.rows){
    for(let j=1;j<r.length;j++){
      const k=r[j];
      if(!k.startsWith('=') || !filled(check.calc[k]) || check.calc[k]===baseline.calc[k])continue;
      if(g.id==='dc' && k.startsWith('=D') && related.some(a=>a.text.includes('间差 ')))continue;
      if(g.id==='oilBreak' && related.some(a=>a.key===k && a.text.includes('击穿均值')))continue;
      const name=g.heads[j].match(/^[ABC]相$/)?r[0]:g.heads[j];
      const text=name.replace(/^计算·/,'')+' '+check.calc[k];
      if(!calc.includes(text))calc.push(text);
    }
  }
  if(g.id==='timing'){
    const p=key.slice(0,-1);
    if(filled(check.calc[p+'Diff']))calc.push('同期差 '+check.calc[p+'Diff']+' ms');
  }
  const result=issue || related.find(a=>a.level==='ok');
  const text=result?({warn:'异常',review:'复核',ok:'范围内'}[result.level]+' · '+result.text):'';
  return {level:result?.level||'',text:[text,...calc].filter(Boolean).join('　')};
}

// Numeric entry uses the same projected rows as the editable form, so hidden
// comparisons and derived values cannot become targets when advancing.
function keypad(groupIndex, startRow, period=null, planned=null) {
  const target = cur, allRows = active(target)[groupIndex];
  const group = { ...allRows, rows: editableRows(allRows) };
  startRow = group.rows.indexOf(allRows.rows[startRow]);
  if (startRow < 0) return;
  const route=period===null?null:fieldPoints(group,period).filter(([i,j])=>{
    const row=group.rows[i], k=row[j];
    if(group.id==='ratio' && (recorded(target.v[row[2]]) || recorded(target.v[row[3]])))return false;
    return (!planned||planned.has(k)) && !filled(target.v[k]);
  });
  if(route && !route.length)return toast('本组实测格已填完。修改已有值请点对应行的快填。');
  const history=previousReadings(target,group,db.records);
  let position=0, baseline=inspect(target), finished=false, previousLevel='';
  const columns = group.heads.map((_, j) => j)
    .filter(j => numericTarget(group,group.rows[startRow],j));
  const preferred = ['dc','acbR','withstand','ratio'].includes(group.id);
  // CT/PT screens interleave before/after. For the keypad, visit each three-phase set together.
  if(group.id==='w'){
    const priority=j=>group.heads[j].includes('相前')?1:group.heads[j].includes('相后')?2:0;
    columns.sort((a,b)=>priority(a)-priority(b));
  }
  let row = startRow, col = defaultColumn(group,group.rows[row],target.v);
  if(route)[row,col]=route[0];
  let typed = '', first = null, previous = '';
  const undo=[];
  const keys = ['7','8','9','⌫','4','5','6','清空','1','2','3','±','.','0','>','<'];
  pop(route?(period?'试'+period+'连填':'现场连填'):'读数快填', `
    <div class="padMeta"><span>${esc(group.title)}</span><span id="padCount"></span></div>
    <div class="spread"><div id="padRow"></div><button class="icon" id="padPhoto" aria-label="拍当前测点">${icon('camera')}</button></div>
    <label class="padColumn"><span>填写栏</span>
      <select id="padCol">${columns.map(j => `<option value="${j}">${esc(group.heads[j])}</option>`).join('')}</select>
    </label>
    <div class="padPrefs">
      <span id="routeHint" hidden></span>
      <label><input id="downColumn" type="checkbox" ${preferred ? 'checked' : ''}>沿同列填写</label>
      <label><input id="repeatRead" type="checkbox">复输核对</label>
    </div>
    <div class="readout"><div class="padContext"><small id="padHint"></small><button id="padHistory" hidden></button></div><output id="padValue"></output></div>
    <div role="status" id="padStatus"></div>
    <div id="padMeter" hidden><button>∞</button><button>OL</button><button>超量程</button></div>
    <div class="keyGrid">${keys.map((s,i) => btn(s,'', i%4===3 || i>=14 ? 'symbol' : '')).join('')}</div>
    <div class="padActions"><button id="undoRead" hidden>撤销</button>${btn('跳过','')}${btn('保存并下一格','','primary')}</div>`, 'padPanel');
  const pick = $('#padCol'), down = $('#downColumn'), repeat = $('#repeatRead');
  const [skip, submit] = all('.padActions button:not(#undoRead)');
  for (const button of [skip, submit]) button.removeAttribute('aria-label');
  const historyButton=$('#padHistory');
  let showHistory=false;
  historyButton.onclick=()=>{showHistory=!showHistory;show();};
  if(route){
    modal.classList.add('fieldPad');
    down.parentElement.hidden=true;
    $('#routeHint').hidden=false;
    pick.disabled=true;
  }
  const key = () => group.rows[row][col];
  const next = () => {
    if(route)return route[position+1];
    const j = columns.indexOf(col);
    if (!down.checked && j+1 < columns.length) return [row,columns[j+1]];
    if (row+1 < group.rows.length) return [row+1,down.checked ? col : group.id==='w' ? defaultColumn(group,group.rows[row+1],target.v) : columns[0]];
    return null;
  };
  function show(message = '') {
    const old = target.v[key()];
    $('#padMeter').hidden=!isIRCell(group,group.rows[row],col);
    $('#undoRead').hidden = !undo.length || !!typed || first!==null;
    $('#padPhoto').disabled=!!typed || first!==null || finished;
    pick.value = String(col);
    repeat.disabled = Boolean(typed) || first !== null || finished;
    pick.disabled = Boolean(route) || repeat.disabled;
    if(route){
      const remaining=finished?route.filter(([i,j])=>!filled(target.v[group.rows[i][j]])).length:0;
      $('#routeHint').textContent=finished?(remaining?'本轮跳过 '+remaining+' 格':'本轮已填完'):
        next()?'下一格 · '+(row===next()[0]?group.heads[next()[1]]:group.rows[next()[0]][0]):'最后一格';
      $('#routeHint').title=next()?group.rows[next()[0]][0]:'';
      $('.keyGrid').inert=finished;
      if(finished)$('#padMeter').hidden=true;
    }
    const past=history?.values.get(key());
    historyButton.hidden=!past || first!==null || finished || repeat.checked;
    if(!historyButton.hidden){
      historyButton.textContent=showHistory?'上次 '+history.date+'　'+past:'查看上次读数';
    }
    $('#padRow').textContent = group.rows[row][0];
    $('#padCount').textContent = route?'第 '+(position+1)+' / '+route.length+' 格':(row+1) + ' / ' + group.rows.length;
    $('#padHint').textContent = finished?'本轮连填已结束':first !== null ? '请重新读表，再输一次' :
      filled(old) ? '原值 ' + old : repeat.checked ? '首次输入' : '本次读数';
    $('#padValue').textContent = finished?'':typed || '—';
    const draft=!finished && !message && (!repeat.checked || typed===first) && validReading()?
      keypadFeedback(target,group,group.rows[row],col,typed,baseline):null;
    const meter=conditionValue(target,group.id,meterKey(target,group.id,key()));
    const meterHint=$('#padMeter').hidden?'':meter?'兆欧表 '+meter+' V':'请在试验条件核对兆欧表电压';
    $('#padStatus').textContent = message || draft?.text || (typed?'请核对测点、单位和小数点。':previous) || meterHint ||
      (route?'连填自动跳过已有读数。':'请核对测点、单位和小数点。');
    $('#padStatus').className=message?'mismatch':typed?draft?.level||'':previousLevel;
    $('#padStatus').scrollTop=0;
    skip.textContent = first !== null || typed ? '重填' : next() ? '跳过' : '完成';
    submit.textContent = first !== null ? '核对并保存' :
      repeat.checked ? '再次输入' : next() ? '保存并下一格' : '保存并完成';
    submit.disabled = finished || !validReading();
    submit.hidden=finished;
    if(finished)skip.textContent='完成';
  }
  function validReading(){
    return (!$('#padMeter').hidden && meterSymbol(typed)) || /^(?:[<>]|-)?\d+(?:\.\d+)?$/.test(typed);
  }
  function advance() {
    const pos = next();
    typed = ''; first = null;
    showHistory=false;
    if (!pos) {
      if(route && !finished && undo.length){
        finished=true;
        show();
        return;
      }
      modal.close();
      if (previous) toast(previous);
      return;
    }
    if(route)position++;
    [row,col] = pos;
    show();
  }
  function press(s) {
    if(finished)return;
    if (meterSymbol(s)) typed=s;
    else if (s==='清空') typed='';
    else if (meterSymbol(typed)) typed=s==='⌫'?'':/^[0-9]$/.test(s)?s:'';
    else if (s==='⌫') typed=typed.slice(0,-1);
    else if (['>','<','±'].includes(s)) {
      const sign=s==='±'?'-':s;
      typed=(typed.startsWith(sign)?'':sign)+typed.replace(/^[<>-]/,'');
    } else if (s==='.') {
      if (!typed.includes('.')) typed+=(/\d$/.test(typed)?'':'0')+'.';
    } else if (typed.length<24) typed+=s;
    show();
  }
  $('#undoRead').onclick=()=>{
    if(!undo.length || typed || first!==null || target!==cur)return;
    const {k,old,r,c,position:prior}=undo.pop();
    if(old===undefined)delete target.v[k];else target.v[k]=old;
    row=r;col=c;position=prior;finished=false;showHistory=false;
    invalidate();save();
    for(const el of all('#stage .measure input'))if(el.dataset.key===k)el.value=old??'';
    baseline=refresh(); previousLevel='';previous='已撤销上一笔，请核对后重填。';show();
  };
  $('#padPhoto').onclick=()=>{
    if(target===cur && !typed && first===null && !finished)
      captureRow(groupIndex,allRows.rows.indexOf(group.rows[row]),{col,direct:true});
  };
  pick.onchange = () => { if(route)return;showHistory=false;col=Number(pick.value); show(); };
  repeat.onchange = down.onchange = () => show();
  all('#padMeter button').forEach(el=>el.onclick=()=>press(el.textContent));
  all('.keyGrid button').forEach((el,i) => { el.onclick = () => press(keys[i]); });
  skip.onclick = () => {
    if (!typed && first===null) {
      if(route && !next())return modal.close();
      return advance();
    }
    typed=''; first=null; show();
  };
  submit.onclick = () => {
    if (submit.disabled || target!==cur) return;
    if (repeat.checked && first===null) {
      first=typed; typed=''; show(); return;
    }
    if (first!==null && typed!==first) {
      first=null; typed=''; show('两次输入不一致，未保存。请重新读表。'); return;
    }
    const k=key(), old=target.v[k];
    const feedback=keypadFeedback(target,group,group.rows[row],col,typed,baseline);
    if (filled(old) && old!==typed && !confirm('将原值 '+old+' 改为 '+typed+'？')) return;
    if (old!==typed) {
      undo.push({k,old,r:row,c:col,position});
      target.v[k]=typed;
      invalidate();
      save();
      for (const el of all('#stage .measure input')) if (el.dataset.key===k) el.value=typed;
      baseline=refresh();
    }else if(storageError)save();
    if (storageError) return show('本机保存失败，请先备份。');
    previousLevel=feedback.level;
    previous='已保存　'+group.rows[row][0]+' · '+group.heads[col]+'　'+typed;
    if(feedback.text)previous='已保存 · '+feedback.text;
    advance();
  };
  show();
}
