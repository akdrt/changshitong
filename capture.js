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
function captureRow(groupIndex, rowIndex) {
  const target = cur, group = active(target)[groupIndex];
  const [name, ...keys] = group.rows[rowIndex];
  const fields = keys.map((key, i) => ({ key, title: group.heads[i + 1] })).filter((f) => !f.key.startsWith('='));
  pop('核对测点读数', `
    <strong>${esc(group.title)} · ${esc(name)}</strong>
    <div class="actions mt">${btn('拍照', '', 'tint', 'camera')}${btn('相册', '', 'tint')}</div>
    <p>拍一行数字，可拖动框选。手写识别容易出错，请逐项核对符号、小数点和单位。</p>
    <div id="photoArea" hidden><canvas></canvas><div class="actions">${btn('识别选区', '', 'tint')}${btn('恢复整图', '')}</div></div>
    <p id="readStatus" role="status"></p>
    <label>识别原文 · 可修正，多个值用空格分开<textarea rows="2" id="sourceText"></textarea></label>
    <div class="actions">${btn('按顺序分配', '', 'tint')}${btn('原文填到选中格', '')}</div>
    <p>点选下方起始格。按顺序分配会跳过自动计算项，确认前不会修改记录。</p>
    <div class="fields">${fields.map(({key,title}) =>
      `<label>${esc(title)}<input maxlength="80" value="${esc(target.v[key])}"></label>`).join('')}</div>
    <div class="spread modalfoot">${btn('取消', 'modal.close()')}${btn('确认填入', '', 'primary')}</div>`, 'capturePanel');
  const status = $('#readStatus'), source = $('#sourceText'), area = $('#photoArea');
  const inputs = all('#modal .fields input');
  const [camera, album, scan, reset, distribute, paste, apply] = all('#modal .actions button, #modal .primary');
  const alive = () => modal.open && status.isConnected && cur === target;
  let selected = 0, photoSession = 0;
  const say = (text) => { status.textContent = text; };
  function select(i) {
    selected = i;
    inputs.forEach((el, j) => el.parentNode.classList.toggle('selected', i === j));
  }
  inputs.forEach((el, i) => { el.onfocus = () => select(i); });
  select(0);
  function assign(values) {
    if (!values.length || values.length > inputs.length - selected || values.some((x) => x.length > 80))
      return say('请核对原文和剩余格数。按顺序分配仅接受空格分隔的数字，不含单位。');
    values.forEach((x, i) => { inputs[selected + i].value = x; });
    say('已暂填 ' + values.length + ' 格，请核对后确认。');
    select(Math.min(inputs.length - 1, selected + values.length));
  }
  distribute.onclick = () => assign(readingTokens(source.value));
  paste.onclick = () => assign(source.value.trim() ? [source.value.trim()] : []);
  apply.onclick = () => {
    if (!alive()) return;
    const changes = fields.map(({key}, i) => [key, inputs[i].value.trim()])
      .filter(([key, x]) => x && x !== target.v[key]);
    if (!changes.length) return say('没有新增或修改的读数。空格不会清除已有数据。');
    if (changes.some(([key]) => filled(target.v[key])) && !confirm('将覆盖此测点已有的读数，确认已核对原始记录？')) return;
    for (const [key, x] of changes) target.v[key] = x;
    invalidate();
    save();
    modal.close();
    for (const el of all('#stage .measure input')) {
      if (keys.includes(el.dataset.key)) el.value = target.v[el.dataset.key] || '';
    }
    refresh();
  };
  function receive(text) {
    if (!alive()) return;
    source.value = text.trim();
    say(source.value ? '请先核对原文，再选择分配方式。' : '没有识别到文字。可重新框选或对照照片手填。');
  }
  camera.onclick = () => choose(true);
  album.onclick = () => choose(false);
  function choose(takePhoto) {
    pickFile('image/*', async (file) => {
      const session = ++photoSession;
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
          start = rect = null;
          ctx.drawImage(original, 0, 0);
          say('拖动框选一行，或直接识别整张单行照片。');
        };
        reset.onclick();
        canvas.onpointerdown = (e) => {
          if (!e.isPrimary) return;
          canvas.setPointerCapture(e.pointerId);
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
        canvas.onpointerup = canvas.onpointercancel = () => { start = null; };
        scan.onclick = async () => {
          const [x,y,w,h] = rect || [0,0,canvas.width,canvas.height];
          if (w < 10 || h < 8) return say('选区太小，请重新框选。');
          const clip = document.createElement('canvas');
          clip.width = w;
          clip.height = h;
          clip.getContext('2d').drawImage(original, x,y,w,h,0,0,w,h);
          say('正在离线识别…');
          scan.disabled = true;
          try {
            const file = await new Promise((resolve) => clip.toBlob(resolve));
            const result = await recognize(file, (p) => valid() && say('正在识别 ' + p + '%'), true);
            if (valid()) receive(result);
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
    .filter(j => j > 0 && !group.rows[startRow][j].startsWith('='));
  const preferred = group.id === 'dc' ? columns.find(j => group.heads[j].startsWith('实测')) : null;
  let row = startRow, col = preferred || columns.find(j => !filled(target.v[group.rows[row][j]])) || columns[0];
  let typed = '', first = null, previous = '';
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
    <div class="keyGrid">${keys.map((s,i) => btn(s,'', i%4===3 || i>=14 ? 'symbol' : '')).join('')}</div>
    <div class="padActions">${btn('跳过','')}${btn('保存并下一格','','primary')}</div>`, 'padPanel');
  const pick = $('#padCol'), down = $('#downColumn'), repeat = $('#repeatRead');
  const [skip, submit] = all('.padActions button');
  for (const button of [skip, submit]) button.removeAttribute('aria-label');
  const key = () => group.rows[row][col];
  const next = () => {
    const j = columns.indexOf(col);
    if (!down.checked && j+1 < columns.length) return [row,columns[j+1]];
    if (row+1 < group.rows.length) return [row+1,down.checked ? col : columns[0]];
    return null;
  };
  function show(message = '') {
    const old = target.v[key()];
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
    submit.disabled = !/^(?:[<>]|-)?\d+(?:\.\d+)?$/.test(typed);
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
    if (s==='清空') typed='';
    else if (s==='⌫') typed=typed.slice(0,-1);
    else if (['>','<','±'].includes(s)) {
      const sign=s==='±'?'-':s;
      typed=(typed.startsWith(sign)?'':sign)+typed.replace(/^[<>-]/,'');
    } else if (s==='.') {
      if (!typed.includes('.')) typed+=(/\d$/.test(typed)?'':'0')+'.';
    } else if (typed.length<24) typed+=s;
    show();
  }
  pick.onchange = () => { col=Number(pick.value); show(); };
  repeat.onchange = down.onchange = () => show();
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
