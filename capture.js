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
function captureRow(groupIndex, rowIndex) {
  const target=cur, group=active(target)[groupIndex], row=group.rows[rowIndex];
  const cols=group.heads.map((_,i)=>i).filter(i=>numericTarget(group,row,i));
  if(!cols.length)return;
  const first=defaultColumn(group,row,target.v);
  const start=cols.map(i=>`<option value="${i}">${esc(group.heads[i])}</option>`).join('');
  pop('核对测点读数', `
    <div class="captureMode"><button id="singlePhoto">仪器单值</button><button id="sheetPhoto">手抄记录</button></div>
    <strong>${esc(group.title)} · ${esc(row[0])}</strong>
    <div class="actions mt">${btn('拍照', '', 'tint', 'camera')}${btn('相册', '', 'tint')}</div>
    <p id="modeHelp"></p>
    <div id="photoArea" hidden><canvas></canvas><div class="actions">${btn('识别选区', '', 'tint')}${btn('恢复整图', '')}</div></div>
    <p id="readStatus" role="status"></p>
    <label><span id="candidateLabel"></span><textarea rows="1" id="sourceText" maxlength="500"></textarea></label>
    <div class="photoPrefs"><label>填写栏<select id="photoCol">${start}</select></label>
    <label id="directionLabel">填写方向<select id="photoDir"><option value="row">同一行向右</option><option value="col">同一列向下</option></select></label></div>
    <div id="paperCount"><label>原表格数（含空格）<input type="number" min="1" max="60" id="photoCount" inputmode="numeric"></label><button id="byHand">对照原图逐格填</button></div>
    <div class="actions">${btn('按顺序分配', '', 'tint')}</div>
    <div id="proofPhoto" hidden><canvas></canvas><button type="button" id="reframe">重新框选</button></div><div id="pendingReadings"></div>
    <div class="spread modalfoot">${btn('取消', 'modal.close()')}${btn('确认填入', '', 'primary')}</div>`, 'capturePanel');
  const status=$('#readStatus'),source=$('#sourceText'),area=$('#photoArea');
  const pick=$('#photoCol'), direction=$('#photoDir'), preview=$('#pendingReadings');
  const [camera,album,scan,reset,distribute,apply]=all('#modal .actions button, #modal .primary');
  const alive=()=>modal.open && status.isConnected && cur===target;
  const say=text=>{status.textContent=text;};
  let photoSession=0, changes=[], revision=0, crop=null, paper=false;
  const count=$('#photoCount');
  const single=$('#singlePhoto'),sheet=$('#sheetPhoto');
  pick.value=String(first);
  if(['dc','acbR','withstand'].includes(group.id))direction.value='col';
  if(group.id==='w'){
    direction.add(new Option('同一时段按相别','phase'));
    direction.value='phase';
  }
  function clearPlan() {
    revision++;
    changes=[];
    if(!$('#proofPhoto').hidden)area.hidden=false;
    $('#proofPhoto').hidden=true;
    preview.replaceChildren();
    apply.disabled=true;
  }
  function targets(){
    const j=Number(pick.value);
    if(!paper)return [[row,j]];
    const phase=direction.value==='phase';
    if(phase && !/^[ABC]相/.test(group.heads[j]))return [];
    return direction.value==='col' ?
      group.rows.slice(rowIndex).filter(r=>!r[j].startsWith('=')).map(r=>[r,j]) :
      cols.filter(c=>c>=j && (!phase || group.heads[j].slice(1)===group.heads[c].slice(1))).map(c=>[row,c]);
  }
  function resetCount(){
    const n=targets().length;
    count.max=Math.min(60,n);
    count.value=Math.min(n,direction.value==='col'?3:60);
  }
  function mode(next){
    clearPlan();
    paper=next;
    single.setAttribute('aria-pressed',String(!paper));
    sheet.setAttribute('aria-pressed',String(paper));
    $('#paperCount').hidden=$('#directionLabel').hidden=!paper;
    $('.photoPrefs').classList.toggle('one',!paper);
    $('#modeHelp').textContent=paper?
      '框选同一行，先核对格数。建议对照原图逐格填，空格保留原值。':
      '每张图只填一个测点。框选主读数，避开量程和副屏，核对时看图复输一次。';
    $('#candidateLabel').textContent=paper?'候选读数 · 用空格分开，缺测位置用 / 占位':'主读数 · 可手动改正';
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
  source.oninput=count.oninput=()=>{clearPlan();say('请重新核对。');};
  pick.onchange=direction.onchange=e=>{
    clearPlan();
    if(group.id==='w' && e.target===pick && direction.value!=='col')
      direction.value=/^[ABC]相/.test(group.heads[Number(pick.value)])?'phase':'row';
    resetCount();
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
    const values=manual?Array(size).fill(''):source.value.trim().split(/[ \t]+/);
    if(values.length!==size)return say(paper?'识别到 '+values.length+' 个值，原表 '+size+' 格。请核对空格，或逐格填。':'仪器单值只接受一个数，请重新框选主读数。');
    if(!manual && values.some(v=>v.length>80 || !(paper && v==='/') && !/^[<>+-]?\d+(?:\.\d+)?$/.test(v)))
      return say('请核对符号和小数点，读数中不要包含单位。');
    changes=values.map((v,i)=>{
      const [r,c]=fields[i];
      return {key:r[c],label:r[0]+' · '+group.heads[c],v:v==='/'?'':v};
    });
    if(crop){
      const proof=$('#proofPhoto canvas');
      const scale=Math.min(1,1000/crop.width);
      proof.width=Math.max(1,Math.round(crop.width*scale)); proof.height=Math.max(1,Math.round(crop.height*scale));
      proof.getContext('2d').drawImage(crop,0,0,proof.width,proof.height);
      area.hidden=true; $('#proofPhoto').hidden=false;
    }
    preview.innerHTML=changes.map(({key,label,v})=>`<label>${esc(label)}${filled(target.v[key])?'<small>原值 '+esc(target.v[key])+'</small>':''}<input value="${esc(v)}" maxlength="80" placeholder="${paper?'跳过':'必填'}" aria-label="${esc(label)}"></label>`).join('')+
      (!paper && crop ? '<label class="mt">看原图复输一次<input id="photoRepeat" inputmode="decimal" autocomplete="off" maxlength="80" placeholder="按原图保留小数位"></label><small id="repeatResult" aria-live="polite"></small>' : '')+
      '<label class="chooser"><input id="photoChecked" type="checkbox">已对照照片核对测点、正负号、小数点和单位</label>';
    const checked=$('#photoChecked');
    const repeat=$('#photoRepeat'), reading=preview.querySelector('input');
    function syncCheck() {
      if (repeat) {
        const same=!!reading.value.trim() && reading.value.trim()===repeat.value.trim();
        checked.disabled=!same;
        if(!same) checked.checked=false;
        const feedback=$('#repeatResult');
        feedback.textContent=same?'两次一致，请核对测点和单位。':repeat.value.trim()?'两次不一致，请对照原图检查上方读数和复输值。':'复输一致后可确认填入。';
        feedback.className=repeat.value && !same?'warn':'';
      }
      apply.disabled=!checked.checked;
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
  apply.onclick=()=>{
    if(!alive()||!$('#photoChecked')?.checked)return;
    const inputs=all('#pendingReadings input:not([type=checkbox]):not(#photoRepeat)');
    const repeat=$('#photoRepeat');
    if(!paper && crop && (!repeat || repeat.value.trim()!==inputs[0].value.trim()))
      return say('请对照原图重新复输。');
    const pairs=changes.map(({key},i)=>[key,inputs[i].value.trim()]).filter(([,v])=>!paper || v);
    if(pairs.some(([,v])=>!/^[-+<>]?\d+(?:\.\d+)?$/.test(v)))return say('请检查下方数字，不能留空或包含单位。');
    const edits=pairs.filter(([key,v])=>v!==target.v[key]);
    if(!edits.length)return say('读数未发生变化。');
    if(edits.some(([key])=>filled(target.v[key])) && !confirm('将覆盖已有读数，确认已核对原始记录？'))return;
    const patch=Object.fromEntries(edits);
    Object.assign(target.v,patch);
    invalidate();save();modal.close();
    for(const el of all('#stage .measure input'))if(Object.hasOwn(patch,el.dataset.key))el.value=patch[el.dataset.key];
    refresh();
    if(!storageError)toast('已填入 '+edits.length+' 格');
  };
  function receive(text) {
    if (!alive()) return;
    clearPlan();
    if(!paper && /\s/.test(text.trim())){
      source.value='';
      return say('检测到多个读数。请缩小到一个读数，或对照仪器手填。');
    }
    source.value = text.trim();
    say(source.value ? '请核对读数和填写栏，特别检查小数点。' : '读数不清，未填入。请避开反光和表格线，或对照照片输入。');
  }
  camera.onclick = () => choose(true);
  album.onclick = () => choose(false);
  function choose(takePhoto) {
    pickFile('image/*', async (file) => {
      const session = ++photoSession;
      clearPlan(); crop=null; source.value=""; area.hidden=true;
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
        source.value = '';
        let start, rect;
        const point = (e) => {
          const b = canvas.getBoundingClientRect();
          return [[e.clientX - b.left,b.width,canvas.width],[e.clientY - b.top,b.height,canvas.height]]
            .map(([v, size, max]) => Math.round(max * Math.min(1, Math.max(0, v / size))));
        };
        reset.onclick = () => {
          clearPlan(); crop=original; source.value=''; start = rect = null;
          ctx.drawImage(original, 0, 0);
          say(paper?'框选一行数字，或直接对照照片填。':'请只框选一个读数。');
        };
        reset.onclick();
        canvas.onpointerdown = (e) => {
          if (!e.isPrimary) return;
          clearPlan(); crop=original; source.value=''; rect=null; ctx.drawImage(original,0,0); canvas.setPointerCapture(e.pointerId);
          start = point(e);
        };
        canvas.onpointermove = (e) => {
          if (!start || !e.isPrimary) return;
          const [x,y] = point(e), [a,b] = start;
          rect = [Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)];
          ctx.drawImage(original, 0, 0);
          ctx.fillStyle = 'rgba(18,40,68,.55)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          if (rect[2] && rect[3]) ctx.drawImage(original, ...rect, ...rect);
        };
        canvas.onpointerup = canvas.onpointercancel = () => {
          start=null;
          if(rect && rect[2] && rect[3]){
            crop=document.createElement('canvas');
            crop.width=rect[2];crop.height=rect[3];
            crop.getContext('2d').drawImage(original,...rect,0,0,crop.width,crop.height);
          }
        };
        scan.onclick = async () => {
          const [x,y,w,h] = rect || [0,0,canvas.width,canvas.height];
          if (w < 10 || h < 8) return say('选区太小，请重新框选。');
          const clip = document.createElement('canvas');
          clip.width = w;
          clip.height = h;
          clip.getContext('2d').drawImage(original, x,y,w,h,0,0,w,h);
          clearPlan(); crop=clip; const job=revision; source.value=''; say('正在离线识别…');
          scan.disabled = true;
          try {
            const file = await new Promise((resolve) => clip.toBlob(resolve));
            const result = await recognize(file, (p) => valid() && say('正在识别 ' + p + '%'), true);
            if (valid() && job===revision) receive(result);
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
    <p>可直接在表格里输入，回车跳到下一格。也可点选起始格，再粘贴 Excel 数据。自动计算项已跳过。</p>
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

// Numeric entry uses the same projected rows as the editable form, so hidden
// comparisons and derived values cannot become targets when advancing.
function keypad(groupIndex, startRow) {
  const target = cur, allRows = active(target)[groupIndex];
  const group = { ...allRows, rows: editableRows(allRows) };
  startRow = group.rows.indexOf(allRows.rows[startRow]);
  if (startRow < 0) return;
  const columns = group.heads.map((_, j) => j)
    .filter(j => numericTarget(group,group.rows[startRow],j));
  const preferred = ['dc','acbR','withstand'].includes(group.id);
  // CT/PT screens interleave before/after. For the keypad, visit each three-phase set together.
  if(group.id==='w'){
    const priority=j=>group.heads[j].includes('相前')?1:group.heads[j].includes('相后')?2:0;
    columns.sort((a,b)=>priority(a)-priority(b));
  }
  let row = startRow, col = defaultColumn(group,group.rows[row],target.v);
  let typed = '', first = null, previous = '', undo = null;
  const keys = ['7','8','9','⌫','4','5','6','清空','1','2','3','±','.','0','>','<'];
  pop('读数快填', `
    <div class="padMeta"><span>${esc(group.title)}</span><span id="padCount"></span></div>
    <div id="padRow"></div>
    <label class="padColumn"><span>填写栏</span>
      <select id="padCol">${columns.map(j => `<option value="${j}">${esc(group.heads[j])}</option>`).join('')}</select>
    </label>
    <div class="padPrefs">
      <label><input id="downColumn" type="checkbox" ${preferred ? 'checked' : ''}>沿同列填写</label>
      <label><input id="repeatRead" type="checkbox">复输核对</label>
    </div>
    <div class="readout"><small id="padHint"></small><output id="padValue"></output></div>
    <div role="status" id="padStatus"></div>
    <div id="padMeter" hidden><button>∞</button><button>OL</button><button>超量程</button></div>
    <div class="keyGrid">${keys.map((s,i) => btn(s,'', i%4===3 || i>=14 ? 'symbol' : '')).join('')}</div>
    <div class="padActions"><button id="undoRead" hidden>撤销</button>${btn('跳过','')}${btn('保存并下一格','','primary')}</div>`, 'padPanel');
  const pick = $('#padCol'), down = $('#downColumn'), repeat = $('#repeatRead');
  const [skip, submit] = all('.padActions button:not(#undoRead)');
  for (const button of [skip, submit]) button.removeAttribute('aria-label');
  const key = () => group.rows[row][col];
  const next = () => {
    const j = columns.indexOf(col);
    if (!down.checked && j+1 < columns.length) return [row,columns[j+1]];
    if (row+1 < group.rows.length) return [row+1,down.checked ? col : group.id==='w' ? defaultColumn(group,group.rows[row+1],target.v) : columns[0]];
    return null;
  };
  function show(message = '') {
    const old = target.v[key()];
    $('#padMeter').hidden=!isIRCell(group,group.rows[row],col);
    $('#undoRead').hidden = !undo || !!typed || first!==null;
    pick.value = String(col);
    pick.disabled = repeat.disabled = Boolean(typed) || first !== null;
    $('#padRow').textContent = group.rows[row][0];
    $('#padCount').textContent = (row+1) + ' / ' + group.rows.length;
    $('#padHint').textContent = first !== null ? '请重新读表，再输一次' :
      filled(old) ? '原值 ' + old : repeat.checked ? '首次输入' : '本次读数';
    $('#padValue').textContent = typed || '—';
    $('#padStatus').textContent = message || previous || '核对测点、单位和小数点后保存。';
    $('#padStatus').classList.toggle('mismatch', Boolean(message));
    skip.textContent = first !== null || typed ? '重填' : next() ? '跳过' : '完成';
    submit.textContent = first !== null ? '核对并保存' :
      repeat.checked ? '再次输入' : next() ? '保存并下一格' : '保存并完成';
    submit.disabled = !(!$('#padMeter').hidden && meterSymbol(typed)) && !/^(?:[<>]|-)?\d+(?:\.\d+)?$/.test(typed);
  }
  function advance() {
    const pos = next();
    typed = ''; first = null;
    if (!pos) {
      modal.close();
      if (previous) toast(previous);
      return;
    }
    [row,col] = pos;
    show();
  }
  function press(s) {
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
    if(!undo || typed || first!==null || target!==cur)return;
    const {k,old,r,c}=undo;
    if(old===undefined)delete target.v[k];else target.v[k]=old;
    row=r;col=c;undo=null;
    invalidate();save();
    for(const el of all('#stage .measure input'))if(el.dataset.key===k)el.value=old??'';
    refresh(); previous='已撤销上一笔，请核对后重填。';show();
  };
  pick.onchange = () => { col=Number(pick.value); show(); };
  repeat.onchange = down.onchange = () => show();
  all('#padMeter button').forEach(el=>el.onclick=()=>press(el.textContent));
  all('.keyGrid button').forEach((el,i) => { el.onclick = () => press(keys[i]); });
  skip.onclick = () => {
    if (!typed && first===null) return advance();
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
    if (filled(old) && old!==typed && !confirm('将原值 '+old+' 改为 '+typed+'？')) return;
    if (old!==typed) {
      undo={k,old,r:row,c:col};
      target.v[k]=typed;
      invalidate();
      save();
      for (const el of all('#stage .measure input')) if (el.dataset.key===k) el.value=typed;
      refresh();
    }
    if (storageError) return show('本机保存失败，请先备份。');
    previous='已保存　'+group.rows[row][0]+' · '+group.heads[col]+'　'+typed;
    advance();
  };
  show();
}
