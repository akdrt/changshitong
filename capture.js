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
let captureVoice;
function voiceResult(id, text, error = '') {
  if (captureVoice?.id === id) captureVoice.accept(text, error);
}
function captureRow(groupIndex, rowIndex) {
  const target = cur, group = active(target)[groupIndex];
  const [name, ...keys] = group.rows[rowIndex];
  const fields = keys.map((key, i) => ({ key, title: group.heads[i + 1] })).filter((f) => !f.key.startsWith('='));
  pop('核对测点读数', `
    <strong>${esc(group.title)} · ${esc(name)}</strong>
    <div class="actions mt">${btn('拍照', '', 'tint', 'camera')}${btn('相册', '', 'tint')}${btn('语音输入', '', 'tint')}</div>
    <p>拍一行数字，可拖动框选。手写识别容易出错，请逐项核对符号、小数点和单位。</p>
    <small>${window.Native?.dictate ? '中文离线识别（试用）。一次说一个读数，如“测量结果是二十五点四，结束”。' : '浏览器语音可能联网，也可使用输入法语音。'}负号和小数点可能漏识，务必与原件核对。</small>
    <div id="photoArea" hidden><canvas></canvas><div class="actions">${btn('识别选区', '', 'tint')}${btn('恢复整图', '')}</div></div>
    <p id="readStatus" role="status"></p>
    <label>识别原文 · 可修正，多个值用空格分开<textarea rows="2" id="sourceText"></textarea></label>
    <div id="voiceCheck" hidden><small></small><button type="button">再读核对</button></div>
    <div class="actions">${btn('按顺序分配', '', 'tint')}${btn('原文填到选中格', '')}</div>
    <p>点选下方起始格。按顺序分配会跳过自动计算项，确认前不会修改记录。</p>
    <div class="fields">${fields.map(({key,title}) =>
      `<label>${esc(title)}<input maxlength="80" value="${esc(target.v[key])}"></label>`).join('')}</div>
    <div class="spread modalfoot">${btn('取消', 'modal.close()')}${btn('确认填入', '', 'primary')}</div>`, 'capturePanel');
  const status = $('#readStatus'), source = $('#sourceText'), area = $('#photoArea');
  const inputs = all('#modal .fields input');
  const [camera, album, voice, scan, reset, distribute, paste, apply] = all('#modal .actions button, #modal .primary');
  const alive = () => modal.open && status.isConnected && cur === target;
  let selected = 0, recognizer, photoSession = 0;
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
    distribute.disabled = paste.disabled = false;
    source.value = text.trim();
    say(source.value ? '请先核对原文，再选择分配方式。' : '没有识别到文字。可重新框选、语音输入或对照照片手填。');
  }
  const verify = $('#voiceCheck button');
  function listen(again) {
    const before = again ? source.value : '';
    const id = uid();
    const done = (text, error) => {
      if (captureVoice?.id !== id) return;
      captureVoice = null;
      voice.disabled = verify.disabled = false;
      if (!alive()) return;
      if (!text) return say(error || '没有识别到读数，请检查权限或重新录音。');
      const values = readingTokens(text);
      const first = readingTokens(before);
      $('#voiceCheck').hidden = false;
      const result = $('#voiceCheck small');
      if (again) {
        distribute.disabled = paste.disabled = false;
        const same = first.length === 1 && values.length === 1 && first[0] === values[0];
        result.textContent = '复读原文　' + text;
        if (!same) {
          distribute.disabled = paste.disabled = true;
          source.oninput = () => {
            distribute.disabled = paste.disabled = false;
            $('#voiceCheck').hidden = true;
          };
        }
        say(same ? '两次均识别为 ' + values[0] + '，仍请对照仪器。' :
          '两次读数未能确认一致。保留首次原文，请手动核对。');
      } else {
        receive(text);
        result.textContent = values.length ? '候选读数　' + values.join('、') : '请手动修正原文。';
      }
    };
    if (!again) {
      distribute.disabled = paste.disabled = false;
      source.value = '';
      $('#voiceCheck').hidden = true;
    }
    captureVoice = { id, accept: done };
    voice.disabled = verify.disabled = true;
    say('请说出读数…');
    try {
      if (window.Native?.dictate) return Native.dictate(id);
      const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Speech) return done('');
      recognizer = new Speech();
      recognizer.lang = 'zh-CN';
      recognizer.onresult = (e) => done(e.results[0][0].transcript);
      recognizer.onerror = recognizer.onend = () => done('');
      recognizer.start();
    } catch { done(''); }
  };
  voice.onclick = () => listen(false);
  verify.onclick = () => listen(true);
  source.oninput = () => { $('#voiceCheck').hidden = true; };
  modal.addEventListener('close', () => {
    if (captureVoice && !status.isConnected) captureVoice = null;
    recognizer?.abort();
  }, { once: true });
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
        $('#voiceCheck').hidden = true;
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

function batchEntry(index) {
  const target = cur, group = active(cur)[index];
  const cols = group.heads.map((_, j) => j).filter((j) => j && !group.rows[0][j].startsWith('='));
  const rows = group.rows.map((row) => cols.map((j) => row[j]));
  pop('批量录入', `
    <strong>${esc(group.title)}</strong>
    <p>可直接在表格里输入，回车跳到下一格。也可点选起始格，再粘贴 Excel 数据。自动计算列已跳过。</p>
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
