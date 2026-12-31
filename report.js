'use strict';
const std = (v) => (v.nature === '交接试验' ? 'GB 50150-2016' : 'DL/T 596-2021');
const reportBasis = (r) => (specialist[r.type] ? r.v.basis?.trim() || '待核实' : std(r.v));
const climate = (v) => [v.temp && v.temp + '℃', v.rh && v.rh + '%'].filter(Boolean).join(' ');
const titleOf = (r) =>
  ((r.type === 'other' && r.v.scope) || kinds[r.type]) + (r.type === 'care' ? '记录' : '试验报告');
const toolsUsed = (r) => r.tools.filter((t) => Object.values(t).some(filled));
const fieldValue = (v, calc, key) => (key.startsWith('=') ? '' : v[key]) || calc[key] || '';
function canvasPage(measureOnly = false) {
  const el = document.createElement('canvas');
  const width = 1786, height = 2526;
  el.width = measureOnly ? 1 : width;
  el.height = measureOnly ? 1 : height;
  const c = el.getContext('2d', { alpha: false });
  c.scale(width / 595.3, height / 841.9);
  if (measureOnly) return c;
  c.fillStyle = 'white';
  c.fillRect(0, 0, 596, 842);
  c.fillStyle = '#111';
  c.lineWidth = 0.48;
  c.strokeStyle = '#111';
  el.printedText = [];
  return c;
}
function font(c, size = 10.5, bold = false) {
  c.font = (bold ? 'bold ' : '') + size + 'px "Times New Roman","Noto Serif CJK SC",SimSun,serif';
}
const readingToken = /^(?:[<>]=?|[≥≤±+-])\d+(?:\.\d+)?$/;
const noLineStart = /^[、，。；：！？）》】」』.,;:!?)\]]/;
const noLineEnd = /[（《【「『(\[]\s*$/;
function lines(c, s, width) {
  const result = [];
  for (const paragraph of String(s ?? '').split('\n')) {
    const tokens = paragraph.match(/（[^（）]{1,14}）|\([^()]{1,14}\)|(?:[<>]=?|[≥≤±+-])?\d+(?:\.\d+)? (?:kVA|kV|V|MΩ|μΩ|mΩ|Ω|μA|mA|A|ms|Hz|mg\/L|μL\/L)(?![A-Za-z/])|(?:[<>]=?|[≥≤±+-])\d+(?:\.\d+)?|[A-Za-z0-9₀-₉Ωμ℃]+(?:[.\/—-][A-Za-z0-9₀-₉Ωμ℃]+)*|./gu) || [];
    // Bind punctuation before wrapping so a closing mark moves with its word.
    const chunks = [];
    function append(t) {
      if (noLineStart.test(t) && chunks.length>1 && !chunks.at(-1).trim()) {
        while (chunks.length>1 && !chunks.at(-1).trim()) t=chunks.pop()+t;
        chunks[chunks.length-1]+=t;
      } else if (chunks.length && (noLineStart.test(t) || noLineEnd.test(chunks.at(-1))))
        chunks[chunks.length - 1] += t;
      else chunks.push(t);
    }
    for (const t of tokens) {
      if (t.length === 1 || c.measureText(t).width <= width || readingToken.test(t)) append(t);
      else if (t.includes(' ') && /^(?:[<>]=?|[≥≤±+-])?\d/.test(t)) {
        const [value,unit] = t.split(' ');
        append(value); append(' '); append(unit);
      } else for (const ch of t) append(ch);
    }
    let line = '';
    for (const chunk of chunks) {
      if (line.trim() && c.measureText(line + chunk).width > width) {
        result.push(line.trimEnd());
        line = '';
      }
      line += chunk;
    }
    result.push(line.trimEnd());
  }
  return result;
}
function textBox(c, x, y, w, h, s, size = 10.5, align = 'center', bold = false) {
  if (!filled(s)) return;
  font(c, size, bold);
  let a = lines(c, s, w - 4);
  while (size > 7 && (a.length * size * 1.18 > h || a.some(t=>c.measureText(t).width > w - 4))) {
    size = Math.max(7, size - 0.25);
    font(c, size, bold);
    a = lines(c, s, w - 4);
  }
  if (a.length * size * 1.1 > h || a.some(t=>c.measureText(t).width > w * 1.55))
    throw Error('报告栏位空间不足，请缩短或拆分以下内容：' + String(s).slice(0, 22));
  const dy = Math.min(h / a.length, size * 1.36);
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  a.forEach((line, i) => {
    const px = x + (align === 'left' ? 3 : align === 'right' ? w - 3 : w / 2);
    const py = y + (h - a.length * dy) / 2 + dy * (i + 0.5) + size * 0.33;
    c.fillText(line, px, py, w - 2);
    if (c.canvas.printedText && filled(line)) {
      const width = Math.min(w - 2,c.measureText(line).width);
      const left = px - (align === 'left' ? 0 : align === 'right' ? width : width / 2);
      c.canvas.printedText.push({text:String(line), left, py, width, size});
    }
  });
}
// Keep the original institution artwork on all generated reports.
const instituteName = '苏州热工研究院有限公司';
async function reportMark(id) {
  const img = document.getElementById(id);
  try {
    await img.decode();
    return img;
  } catch {
    throw Error('报告标识加载失败，请重新打开应用。');
  }
}
function drawMark(c, img, x, y, w) {
  const h = w * img.naturalHeight / img.naturalWidth;
  c.drawImage(img, x, y, w, h);
  // Retain searchable names at the positions of the lettering in the artwork.
  const caption = (text, left, baseline, width, size) => c.canvas.printedText.push({
    text, left:x+left*w, py:y+baseline*h, width:width*w, size:size*h,
  });
  if (img.id === 'instituteMark') {
    caption('中广核 CGN', .217, .41, .555, .22);
    caption(instituteName, .042, .73, .92, .21);
  } else caption('中广核 CGN', .062, .76, .876, .36);
}
function reportHeader(c, logo, x, width) {
  c.save();
  drawMark(c, logo, x-6, 20, 100);
  c.fillStyle = '#003e65';
  textBox(c, x, 21, width+3, 24, instituteName, 12, 'right');
  c.fillRect(x, 50, width, .65);
  c.restore();
}
function printedGroupTitle(g,cols) {
  const titles=cols.slice(1).map(j=>g.heads[j]);
  if(g.id==='w' && g.heads[0]==='测试部位' && titles.every(t=>t.includes('MΩ')))return '开关下触头盒绝缘电阻测量';
  if(g.id==='ringIR' && !titles.some(t=>/试验电压|时间/.test(t)))return '间隔绝缘电阻';
  if(['w','withstand'].includes(g.id) && titles.every(t=>t.includes('MΩ')))
    return g.id==='w'?'绕组绝缘电阻测量':'绕组连同套管的绝缘电阻';
  if(g.id==='absorb' && titles.every(t=>t.includes('MΩ')))return '绕组绝缘电阻测量';
  if(g.id==='core' && titles.length===1 && titles[0].includes('mA'))return '铁心、夹件接地电流';
  return g.title;
}
// A shared phase limit is printed once. For different limits keep the
// association with the measured phase, including unmatched phases.
function requirementText(g,row,v,requirements) {
  const cells=row.slice(1).map((key,j)=>({
    key, head:g.heads[j+1], rule:(requirements[key] || []).join('；')
  }));
  if (g.heads.slice(1).every(h=>/^[ABC]相$/.test(h))) {
    const used=cells.filter(({key})=>(filled(v[key]) && v[key].trim()!=='/') || requirements[key]);
    const rules=new Set(used.map(cell=>cell.rule));
    if (rules.size>1) return used.map(c=>c.head+' '+(c.rule||'/')).join('\n');
  }
  return [...new Set(cells.map(c=>c.rule).filter(Boolean))].join('；') || '/';
}
function projectRows(r) {
  const units={temp:'℃',rh:'%',megger:' V',secondaryMegger:' V',irRange:' MΩ',secondaryRange:' MΩ'};
  return active(r).map(g=>{
    const cols=g.heads.map((_,j)=>j).filter(j=>!j || g.rows.some(row=>filled(r.v[row[j]])));
    const title=cols.length>1?printedGroupTitle(g,cols):g.title;
    const details=Object.entries(r.projectConditions?.[g.id]||{}).filter(([key,value])=>
      value || !meterFields.includes(key) || g.rows.some(row=>row.some((_,i)=>isIRCell(g,row,i))));
    const text=details.map(([key,value])=>labels[key].split(' (')[0]+' '+(value?value+(units[key]||''):'/')).join('，');
    return [title,r.projectStaff?.[g.id]||'/',text||'/'];
  });
}
function series(r) {
  const { v } = recordView(r), k = r.type,
    { calc, requirements } = inspect(r),
    sections = [];
  const add = (name, heads, rows, widths) => {
    if (rows.length) sections.push({ name, heads, rows, widths });
  };
  function measured(name,heads,rows,widths,limits,wide=110) {
    if (!rows.length) return;
    const scale=(467-wide)/widths.reduce((sum,w)=>sum+w,0);
    add(name,[...heads,'要求值 / 说明'],rows.map((row,i)=>[...row,limits[i]||'/']),
      [...widths.map(w=>w*scale),wide]);
  }
  function pairs(name, list) {
    const data = list.filter(([a, b]) => filled(b)),
      rows = [];
    for (let i = 0; i < data.length; i += 2) rows.push([...data[i], ...(data[i + 1] || ['', ''])]);
    add(name, null, rows, [22, 28, 22, 28]);
  }
  pairs(
    '设备参数',
    plate(r).filter(a=>a!=='system').filter(a => k !== 'tr' || !['tap','tempP','tempF'].includes(a))
      .map(a => [labels[a], v[a]]),
  );
  if (['ct', 'pt'].includes(k)) {
    add(
      '二次绕组',
      ['二次绕组', k === 'ct' ? '变比' : '额定电压比 (kV)', '准确等级', '额定容量 (VA)'],
      terminals(r)
        .map((t, i) => [t, ...['ratio', 'class', 'va'].map((a) => v[a + (i + 1)])])
        .filter((row,i) => row.slice(1).some(filled) || filled(v['term'+(i+1)])),
    );
  }
  const platePhases=['ct','pt'].includes(k)?[...ctptScope(v)]:ABC;
  add(
    '分相铭牌',
    ['相别', ...platePhases.map(c=>c+'相')],
    phasesPlate(r)
      .map(([a, ...b]) => [a, ...platePhases.map(c=>v[b[ABC.indexOf(c)]])])
      .filter((row) => row.slice(1).some(filled)),
  );
  add('试验依据', null, [
    [
      specialist[k]
        ? reportBasis(r)
        : std(v) +
          (v.nature === '预防性试验' ? ' 电力设备预防性试验规程' : ' 电气装置安装工程电气设备交接试验标准') +
          (v.basis && v.basis.trim() !== std(v) ? '，' + v.basis : ''),
    ],
  ]);
  for (const g of active(r)) {
    if (k==='moa' && g.id==='hv') {
      if (!hasTestData(g,v)) continue;
      const gb=v.nature==='交接试验';
      const labels={u1:'直流参考电压 U₁mA (kV)', '=u75':'0.75 U₁mA 计算值 (kV)',
        leak:'0.75 U₁mA 下泄漏电流 (μA)', u3:'直流参考电压 U₃mA (kV)',ripple:'波纹系数 (%)'};
      if (gb) Object.assign(labels,{refU:'厂家实测 (kV)','=dev':'与厂家实测值偏差 (%)'});
      const readings=[],limits=[];
      for (const [prefix,label] of Object.entries(labels)) {
        const keys=ABC.map(c=>prefix+c);
        const values=keys.map(key=>fieldValue(v,calc,key));
        if(!values.some(x=>filled(x) && x.trim()!=='/')) continue;
        readings.push([label,...values]);
        limits.push(requirementText(g,[label,...keys],v,requirements));
      }
      measured(g.title,g.heads,readings,[144,50,50,50],limits,173);
      continue;
    }
    if (k==='moa' && g.id==='sectionU') {
      const used=g.rows.filter(row=>hasTestReading(g,row,v));
      const readings=used.map(row=>[row[0],v[row[2]],calc[row[4]],v[row[5]]]);
      measured(g.title,['相别 / 节位','实测 (kV)','0.75 倍计算值 (kV)','泄漏 (μA)'],
        readings,[82,75,107,78],used.map(row=>requirementText(g,row,v,requirements)),151);
      continue;
    }
    if (g.id === 'dc' && k === 'tr') {
      // Keep original comparison data available to inspect() and the raw backup only.
      const readings = [], limits=[];
      for (let i=0; i<g.rows.length; i+=3) {
        const triple = g.rows.slice(i,i+3);
        const values = triple.map(row=>v[row.find(key=>key.startsWith('Rd_'))]);
        if (!values.some(filled)) continue;
        const name = triple[0][0].replace(/\s+\S+$/, '').replace(/\s+—$/, '');
        const cells = triple.flatMap((row,j)=>[row[0].split(' ').pop(), values[j] || '']);
        const diffKey=triple[0].find(key=>key.startsWith('=Dd_'));
        readings.push([name,...cells,calc[diffKey] || '']);
        limits.push(requirements[diffKey]?.[0]);
      }
      const diff = readings.some(row=>filled(row[7]));
      const heads = ['绕组 / 分接','端子','实测 (mΩ)','端子','实测 (mΩ)','端子','实测 (mΩ)','相间差 (%)'];
      measured(g.title,heads.slice(0,diff?8:7),readings.map(row=>row.slice(0,diff?8:7)),
        [85,37,65,37,65,37,65,60].slice(0,diff?8:7),limits,78);
      continue;
    }
    const included = g.rows
      .filter(row=>!excludedPhase(g,row,1)||row.slice(1).some(key=>!key.startsWith('=')&&recorded(v[key])))
      .filter((row) => hasRow(v, row) || (g.id !== 'ratio' && row.slice(1).some((key) => key.startsWith('=') && filled(calc[key]))));
    const limits=included.map(row=>requirementText(g,row,v,requirements));
    const data = included.map(([name, ...keys]) => [name, ...keys.map((key) => fieldValue(v, calc, key))]);
    if(g.id==='w' && ['ct','pt'].includes(k) && Number(v.count)>1) {
      const winding=terminals(r);
      included.forEach((row,j)=>{
        const index=g.rows.indexOf(row)-1;
        if(index>=0) data[j][0]=winding[index]+' 对其余绕组及地';
      });
    }
    if (!data.length) continue;
    const addTest=(title,heads,records,weights)=>{
      if (g.id==='meterLog' || g.id==='ratio' || (heads.length>7 && !['w','oilBreak','oilGas'].includes(g.id) && limits.every(l=>l==='/'))) {
        // Keep the original column widths of wide records and instrument logs.
        add(title,heads,records,weights);
        if (g.id!=='meterLog') sections.at(-1).note='要求值 / 说明　/';
      } else {
        if(g.id==='w') weights[0]=Math.max(weights[0],2.75);
        const width=heads.length>7 || g.id==='w' ? 80 : heads.length>5 || g.id==='oilLab' ? 92 : k==='moa'?151:114;
        measured(title,heads,records,weights,limits,width);
      }
    };
    if (g.extended || ['w', 'dc', 'withstand', 'core', 'absorb', 'coil', 'z'].includes(g.id) || g.heads.some((_,j)=>j && !data.some(a=>filled(a[j])))) {
      const cols = windingColumns(g,g.heads.map((_, i) => i).filter((i) => !i || data.some((a) => filled(a[i]))));
      const logWidths = {
        oilBreak: [49,48,48,48,48,48,48,51,79],
        oilLab: [132,70,70,121,74],
        driveCoil: [71,86,86,74,74,76],
        gasQuality: [55,67,67,72,64,79,63],
        discharge: [55,67,65,65,76,76,63],
        pvCurve: [48,83,80,49,47,52,52,56],
        capacityRun: [35,47,46,49,49,65,88,88],
        divider: [90,75,75,75,78,74],
        cvtRatio: [83,77,77,86,77,67],
        oilGas: [105,56,60,60,60,60,66],
        infrared: [42,103,58,58,75,65,66],
        multiBreak: [80,90,90,90,90],
        fastTrip: [55,76,84,84,84,84],
        ringIR: [55,83,68,68,74,54,65],
        stringTest: [50,57,64,60,84,84,68],
        meterLog: [35, 92, 54, 60, 54, 98, 75],
        batteryLog: [38, 96, 74, 65, 74, 121],
        impedanceLog: [38, 70, 73, 73, 70, 72, 72],
      }[g.id];
      if (g.id === 'meterLog' || g.id === 'batteryLog') {
        for (const a of data) a[1] = String(a[1] ?? '').replace(/^(\d{4}-\d{2}-\d{2}) /, '$1\n');
      }
      addTest(
        printedGroupTitle(g,cols),
        cols.map((i) => {
          const title = g.heads[i];
          if (g.id==='w' && !cols.some(j=>/后|耐压|频率|时间/.test(g.heads[j]))) return title.replace('相前','相');
          if (g.id==='withstand' && cols.length===2 && title==='试前 (MΩ)') return '绝缘电阻 (MΩ)';
          if (g.id==='ringIR' && cols.length===3 && title==='试前 (MΩ)') return '绝缘电阻 (MΩ)';
          return title;
        }),
        data.map((a) => cols.map((i) => a[i])),
        cols.map((i) =>
          logWidths ? logWidths[i] : i ? 1 : g.heads[0] === '检查项目' ? 3.4 : Math.min(2.45, cols.length * 0.37 + 0.55),
        ),
      );
    } else {
      let widths = g.heads.map((_, j) => (j ? 1 : g.heads.length >= 6 ? 1.85 : 1.5));
      if (g.heads[0] === '检查项目') widths = [65, 14, 21];
      if (g.id==='main' && !r.on.includes('ac') && !data.some(a=>a[0].includes('耐压后')))
        data.forEach(a=>{a[0]=a[0].replace('耐压前 60s','绝缘电阻 60s');});
      addTest(g.title, g.heads, data, widths);
    }
    const notes = {
      oilGas:'单位 μL/L。总烃 = CH₄ + C₂H₆ + C₂H₄ + C₂H₂，不含 H₂。',
      capacityRun:'放出占比 = 恒流 × 时长 ÷ 额定容量 × 100%，不作容量鉴定。',
      pvCurve:'Pmp = Vmp × Imp，未按标准测试条件修正。',
      divider:'电容变化率 =（实测值 − 初值）÷ 初值 × 100%。tanδ 为实测介质损耗因数。',
    };
    if (notes[g.id]) sections.at(-1).note = [sections.at(-1).note,notes[g.id]].filter(Boolean).join('　');
    if (g.id === 'timing' && (calc.clDiff || calc.opDiff))
      {
        const diffs=[['合闸同期差 (ms)',calc.clDiff],['分闸同期差 (ms)',calc.opDiff]].filter(a=>filled(a[1]));
        add('同期性（三相计算）',diffs.map(a=>a[0]),[diffs.map(a=>a[1])]);
      }
  }
  if(r.projectConditions)add('分项试验条件',['试验项目','试验人员','现场条件'],projectRows(r),[30,18,52]);
  pairs('试验记录', [
    ['试验环境', [v.weather, k==='moa' && r.on.some(id=>['hv','sectionU'].includes(id))
      ? '温度 '+(filled(v.temp)?v.temp+'℃':'/')+'　湿度 '+(filled(v.rh)?v.rh+'%':'/') : climate(v)].filter(Boolean).join(' ')],
    ['本次试验日期', v.date],
    ['试验人员', v.tester],
    ['要求试验周期', v.cycle],
    ['上次试验日期', v.last],
    ['备注', v.note],
  ]);
  add(
    '试验设备',
    ['设备名称', '规格型号', '设备编号', '有效日期'],
    toolsUsed(r).map((a) => ['tool', 'spec', 'number', 'due'].map((key) => a[key])),
  );
  if (v.reviewReason?.trim()) add('复核依据与处理意见',null,[[v.reviewReason]]);
  add(
    '试验结论',
    null,
    [
      ['结论', v.verdict || '待复核', '审核人员', v.review],
      ...(v.reviewDate ? [['审核日期', v.reviewDate, '', '']] : []),
    ],
    [16, 34, 16, 34],
  );
  return sections;
}
async function dynamicPages(r, push, custom, headingTitle = '分项报告目录') {
  const { v } = r, sections = custom || series(r);
  const x = 64, w = 467, bottom = 783;
  const measure = canvasPage(true);
  const title = custom ? headingTitle : titleOf(r);
  // Reserve a 10 pt gutter. Both columns start at the same baseline.
  let top = 94;
  const metadata = [];
  if (!custom) {
    const right = 191, left = w - right - 10;
    font(measure, 10.5);
    for (const [a,b] of [
      ['场站名称：' + (v.unit || ''), '试验性质：' + v.nature + (voltageText(r)?'　等级：'+voltageText(r):'')],
      ['设备名称：' + (v.location || ''), '系统编号：' + (v.code || '/')],
    ]) {
      let height = 0;
      for (const [offset,width,text] of [[0,left,a],[left+10,right,b]]) {
        const h = 6 + 14 * lines(measure,text,width-4).length;
        metadata.push([x+offset,top,width,h,text]);
        height = Math.max(height,h);
      }
      top += height;
    }
  }
  const space = bottom - top;
  // Measure each row once per candidate. The winning page plan is also the
  // drawing order, including repeated titles, notes, headers and kept tails.
  function paginate(density) {
    function row(data, weights, head = false, section = false) {
      const ratios = weights || data.map(()=>1);
      const total = ratios.reduce((a,b)=>a+b,0);
      const widths = ratios.map(n=>w*n/total);
      const size = (data.length > 7 ? 9 : 10.5) * (density < 0.91 ? 0.93 : 1);
      font(measure,size,head);
      const height = Math.max(20*density, ...data.map((s,i)=>
        lines(measure,s,widths[i]-6).length * size*1.25 + Math.max(2,7*density-1)));
      return {data,widths,size,head,section,height};
    }
    const sum = rows=>rows.reduce((h,r)=>h+r.height,0);
    const groups = sections.map((g,i)=>{
      const label = (i+1)+'. '+g.name;
      const headers = [];
      if (g.note) headers.push(row([g.note]));
      if (g.heads) headers.push(row(g.heads,g.widths,true));
      const heading = [row([label],null,false,true),...headers];
      const continued = [row([label+'（续）'],null,false,true),...headers];
      const body = g.rows.map(data=>row(data,g.widths));
      return {name:g.name,heading,continued,body,height:sum(heading)+sum(body)};
    });
    const pages = [[]];
    let remaining = space, tail = groups.reduce((s,g)=>s+g.height,0);
    function next() {
      pages.push([]);
      remaining = space;
    }
    function add(rows) {
      for (const item of rows) {
        if (item.height > remaining) return false;
        pages.at(-1).push(item);
        remaining -= item.height;
      }
      return true;
    }
    for (const g of groups) {
      const keepTail = ['试验设备','试验记录'].includes(g.name) && tail < space*0.48 && tail > remaining;
      const first = sum(g.heading)+(g.body[0]?.height||0);
      if (first > space) return null;
      if (pages.at(-1).length && (keepTail || first > remaining ||
          (g.height < 300 && g.height > remaining))) next();
      if (!add(g.heading)) return null;
      for (const item of g.body) {
        if (item.height > remaining) {
          next();
          if (!add(g.continued)) return null;
        }
        if (!add([item])) return null;
      }
      tail -= g.height;
    }
    return pages;
  }
  let pages = paginate(1);
  if (!pages || pages.length > 1) {
    for (const density of [0.97,0.94,0.91,0.88,0.85,0.82,0.79]) {
      const candidate = paginate(density);
      if (candidate && (!pages || candidate.length < pages.length)) {
        pages = candidate;
        break;
      }
    }
  }
  if (!pages) throw Error('单个项目过长，请缩短文字或拆分记录');
  if (!push) return pages.length;
  const logo = await reportMark('cgnMark');
  for (const [index,rows] of pages.entries()) {
    const c = canvasPage();
    reportHeader(c,logo,x,w);
    textBox(c,x,57,w,31,title+(index?'（续）':''),16,'center',true);
    for (const cell of metadata) textBox(c,...cell,10.5,'left');
    let y = top;
    for (const {data,widths,height,size,head,section} of rows) {
      let l = x;
      data.forEach((s,i)=>{
        c.strokeRect(l,y,widths[i],height);
        const align = section || data.length === 1 || String(s||'').length > 26 ? 'left' : 'center';
        textBox(c,l,y,widths[i],height,s,size,align,head);
        l += widths[i];
      });
      y += height;
    }
    await push(c.canvas,index+1,pages.length);
  }
  return pages.length;
}
function projectSections(rs,meta,name) {
  const unique=a=>[...new Set(a.filter(filled))];
  const join=(a,otherwise='未填写')=>unique(a).join('、')||otherwise;
  const dates=unique(rs.map(r=>r.v.date)).sort();
  const weather=unique(rs.map(({v})=>[v.weather,climate(v)].filter(Boolean).join(' ')));
  const bases=unique(rs.flatMap(r=>specialist[r.type]?[reportBasis(r)]:[std(r.v),r.v.basis?.trim()]));
  const tools=new Map();
  for(const [i,r] of rs.entries()) for(const t of toolsUsed(r)){
    const row=['tool','spec','number','due'].map(k=>t[k]?.trim()||'');
    const key=JSON.stringify(row);
    if(!tools.has(key)) tools.set(key,{row,ids:new Set()});
    tools.get(key).ids.add(i+1);
  }
  const verdicts=new Map();
  for(const r of rs){
    const key=r.v.verdict||'待复核';
    verdicts.set(key,(verdicts.get(key)||0)+1);
  }
  const counts=Array.from(verdicts,([key,n])=>key+' '+n+' 份').join('，');
  const sections=[{name:'检测信息',widths:[1,3],rows:[
    ['项目名称',name],['场站名称',join(rs.map(r=>r.v.unit))],
    ['检测地址',meta.place||join(rs.map(r=>r.v.unit))],
    ...(filled(meta.topology)?[['主接线与检测范围',meta.topology]]:[]),
    ['检测日期',(dates.length>1?dates[0]+' 至 '+dates[dates.length-1]:dates[0]||'未填写')+
      (dates.length && rs.some(r=>!r.v.date)?'（部分记录未填写日期）':'')],
    ['环境条件',weather.length>1 || (weather.length && rs.some(({v})=>!v.weather && !climate(v)))?'各设备试验条件见分项记录':weather[0]||'未填写'],
    ['试验性质',join(rs.map(r=>r.v.nature))],
    ['试验人员',join(rs.map(r=>r.v.tester))],
  ]}];
  function indexList(ids) {
    const ranges=[];
    for(const id of ids){
      const last=ranges[ranges.length-1];
      if(last && last[1]+1===id)last[1]=id;
      else ranges.push([id,id]);
    }
    return ranges.map(([a,b])=>a===b?String(a):a+'–'+b).join('、');
  }
  if(tools.size)sections.push({name:'主要检测仪器',heads:['名称','规格型号','编号','有效日期','目录序号'],widths:[132,70,70,79,116],
    rows:Array.from(tools.values(),({row,ids})=>[...row,indexList(ids)])});
  sections.push({name:'检测依据及结果',widths:[1,3],rows:[
    ...bases.map((v,i)=>[bases.length>1?'检测依据 '+(i+1):'检测依据',v]),
    ['分项结论统计','共 '+rs.length+' 份，'+counts],
    ['检测结果简述',meta.summary||'详见各分项报告'],
  ]});
  return sections;
}
function ledgerIssues(rs) {
  const problems = new Set(), tools = new Map(), dry = new Set();
  const clean = s=>String(s||'').replace(/\s/g,'');
  const key = (r,id)=>JSON.stringify([clean(r.v.unit),clean(id)]);
  for (const r of rs) {
    if (r.type==='tr' && r.v.cooltype==='干式')
      for (const id of [r.v.location,r.v.code].filter(filled)) dry.add(key(r,id));
    for (const t of toolsUsed(r)) {
      const id = clean(t.number);
      if(!id) continue;
      const name=JSON.stringify([clean(t.tool),clean(t.spec)]);
      if(tools.has(id) && tools.get(id)!==name) problems.add('仪器编号 '+id+' 对应不同名称或型号');
      tools.set(id,name);
    }
  }
  for(const r of rs) {
    if(r.type==='oilTest' && dry.has(key(r,r.v.host || r.v.location)))
      problems.add('绝缘油所属设备与干式变压器相同，请核对油样来源');
  }
  return [...problems];
}
function directorySections(rs,spans){
  const mixed=new Set(rs.map(r=>r.v.nature)).size>1;
  const showCode=rs.some(r=>filled(r.v.code));
  const levels=rs.some(r=>voltageText(r));
  return [{name:'分项试验报告',heads:['序号','设备类型',...(levels?['等级 (kV)']:[]),'安装部位',...(showCode?['编号']:[]),'试验日期','结论','页码'],
    widths:levels?[30,86,49,showCode?99:149,...(showCode?[50]:[]),63,46,44]:showCode?[32,94,115,58,68,52,48]:[35,95,145,76,61,55],
    rows:rs.map((r,i)=>[i+1,kinds[r.type]+(mixed?'（'+(r.v.nature==='交接试验'?'交接':'预试')+'）':''),...(levels?[voltageNumber(r.v.system)??'—']:[]),r.v.location,...(showCode?[r.v.code]:[]),r.v.date,r.v.verdict||'待复核',spans[i]])}];
}
// Recompute suggested report fields from the selection. Never persist a
// suggestion as a user edit or turn a participant into a signatory.
function bookDefaults(rs) {
  const values=key=>[...new Set(rs.map(r=>r.v[key]?.trim()).filter(filled))];
  const stations=values('unit'), types=values('nature');
  const site=stations.length===1?stations[0]:'';
  const people=[...new Set(values('tester').flatMap(s=>s.split(/[、,，;；\n]/)).map(s=>s.trim()).filter(filled))];
  return {
    date:localDate(), org:instituteName, place:site, people:people.join('、'),
    title:rs.length?site+'电气设备'+(types.length===1?types[0]:'试验')+'报告':'',
  };
}
function bookMetadata(rs,meta) {
  const result={...meta};
  for (const [key,value] of Object.entries(bookDefaults(rs))) if(!filled(result[key])) result[key]=value;
  return result;
}
// Plan physical pages before printing the directory.
async function bookPlan(rs,meta){
  meta=bookMetadata(rs,meta);
  const stations=[...new Set(rs.map(r=>r.v.unit).filter(filled))];
  const unit=stations.length===1?stations[0]:'';
  const name=meta.title||unit+'电气设备试验报告';
  const overview=projectSections(rs,meta,name);
  const front=2+await dynamicPages(rs[0],null,overview,'检测概况');
  const parts=[];
  for (const r of rs) parts.push({count:await dynamicPages(r,null)});
  let directoryCount=1;
  for(let i=0;i<10;i++){
    let total=front+directoryCount;
    const spans=parts.map(({count})=>{
      const first=total+1; total+=count;
      return count===1?String(first):first+'–'+total;
    });
    const directory=directorySections(rs,spans);
    const pages=await dynamicPages(rs[0],null,directory);
    if(pages===directoryCount)return {unit,name,overview,directory,parts,total,spans,front,directoryCount};
    directoryCount=pages;
  }
  throw Error('目录页数未稳定，请拆分汇编。');
}
async function bookPages(rs, meta, push, plan) {
  const c = canvasPage(), {name}=plan;
  // Word stores the original mark widths in EMUs (12,700 per point).
  drawMark(c, await reportMark('instituteMark'), 85, 72, 2582545/12700);
  if (meta.number) textBox(c, 91, 140, 420, 45, '报告编号：'+meta.number, 11, 'left');
  if (meta.project) textBox(c, 91, 185, 420, 45, '项目号：'+meta.project, 11, 'left');
  const draft=rs.some(r=>!r.v.verdict || r.v.verdict==='待复核' || !r.v.review || !r.v.reviewDate)
    || ['author','check','review','approve'].some(key=>!filled(meta[key]));
  const title = name.length>19 ? name.replace(/(.+)(电气设备[^\n]{0,14}报告)$/, '$1\n$2') : name;
  textBox(c, 73, 245, 449, 140, title, 22, 'center', true);
  if(draft)textBox(c,70,395,455,30,'草稿 · 待签审',13);
  c.fillRect(83, 620, 429, .8);
  c.fillRect(83, 623, 429, 2);
  textBox(c, 70, 636, 455, 50, meta.org?.trim() || instituteName, 15);
  textBox(c, 70, 687, 455, 40, meta.date || localDate(), 13);
  await push(c.canvas);
  const a = canvasPage();
  drawMark(a, await reportMark('cgnMark'), 75, 23, 2140585/12700);
  textBox(a, 65, 68, 465, 23, instituteName, 16, 'center', true);
  textBox(a, 65, 92, 465, 20, 'Suzhou Nuclear Power Research Institute Co., Ltd.', 13);
  textBox(a, 60, 116, 475, 30, '技术报告  Technical Report', 17, 'center', true);
  textBox(a, 65, 148, 465, 58, name, 15);
  textBox(a,65,206,465,26,'报告共 '+plan.total+' 页（含封面、签审、概况及目录）',10.5,'right');
  const table = [
    ['文件编码', meta.number, '项目号', meta.project],
    ['关键词', meta.keys, '报告日期', meta.date || localDate()],
    ['编写', '校核', '审查', '批准'],
    [meta.author, meta.check, meta.review, meta.approve],
    ['签字', '签字', '签字', '签字'],
    ['', '', '', ''],
    ['日期', '日期', '日期', '日期'],
    ['', '', '', ''],
  ];
  // Wider value cells on the first two rows leave the four signature columns equal.
  const widths = table.map((_,i)=>i<2 ? [76,156,76,156] : [116,116,116,116]);
  const staff = ['项目负责人','项目技术负责人','项目参加人员'].map((role,i)=>
    role+'：'+([meta.lead,meta.tech,meta.people][i] || ''));
  // Prefer normal type and generous signature spaces. Tighten blank padding
  // before scaling the text, always reserving the footer below 783 pt.
  let layout;
  for (const size of [11,10.5,10,9.5,9,8.5,8]) {
    font(a,size);
    const needed = (s,w)=>lines(a,s,w-4).length*size*1.3+7;
    for (const compact of [false,true]) {
      const min = compact ? [30,30,24,30,24,40,24,32] : table.map(()=>42);
      const heights = table.map((row,i)=>Math.max(min[i],...row.map((s,j)=>needed(s,widths[i][j]))));
      const roles = staff.map(s=>Math.max(compact?25:44,needed(s,465)));
      const gap = compact ? 12 : 37;
      if (235+gap+[...heights,...roles].reduce((a,b)=>a+b,0) <= 783) {
        layout = {size,heights,roles,gap};
        break;
      }
    }
    if (layout) break;
  }
  if (!layout) throw Error('签审页内容过长，请精简文件编码、关键词或人员名单');
  let y = 235;
  table.forEach((row,i)=>{
    const h = layout.heights[i];
    let x = 65;
    row.forEach((s,j)=>{
      const w = widths[i][j];
      a.strokeRect(x,y,w,h);
      textBox(a,x,y,w,h,s,layout.size);
      x += w;
    });
    y += h;
  });
  y += layout.gap;
  staff.forEach((s,i)=>{
    textBox(a,65,y,465,layout.roles[i],s,layout.size,'left');
    y += layout.roles[i];
  });
  await push(a.canvas);
  await dynamicPages(rs[0], push, plan.overview, '检测概况');
  await dynamicPages(rs[0], push, plan.directory);
}
function pageNumber(canvas,page,total) {
  textBox(canvas.getContext('2d'),64,792,467,20,'第 '+page+' 页 / 共 '+total+' 页',10);
}
async function renderReports(rs, meta, push) {
  if (meta) {
    meta=bookMetadata(rs,meta);
    const plan=await bookPlan(rs,meta);
    let page=0;
    const emit=async canvas=>{
      page++;
      if (page>1) pageNumber(canvas,page,plan.total);
      await push(canvas);
    };
    await bookPages(rs,meta,emit,plan);
    for (const [i,r] of rs.entries()) {
      const count=await dynamicPages(r,emit);
      if (count!==plan.parts[i].count) throw Error('分页发生变化，请重新生成。');
    }
    if (page!==plan.total) throw Error('页码不一致，请重新生成。');
    return;
  }
  for (const r of rs) {
    await dynamicPages(r,async (canvas,page,total)=>{
      if (total>1) pageNumber(canvas,page,total);
      await push(canvas);
    });
  }
}
// The bitmap stays the authoritative print surface. A zero-ink Type 3 font
// carries a ToUnicode map for search and copy, based on the same canvas lines.
function addTextLayer(pdf, page, lines) {
  const { PDFName, PDFOperator, PDFNumber, PDFHexString } = PDFLib;
  const ctx = pdf.context, ref = value => ctx.register(ctx.obj(value));
  const chars = [...new Set(lines.flatMap(line=>[...line.text]))];
  const empty = ctx.register(ctx.stream('1000 0 d0\n'));
  const lookup = new Map();
  const hex = (n,d=2) => n.toString(16).toUpperCase().padStart(d,'0');
  for(let from=0; from<chars.length; from+=96) {
    const subset = chars.slice(from,from+96);
    const font = PDFName.of('Record'+from);
    const names = subset.map((_,i)=>'g'+(i+1));
    const entries = subset.map((ch,i)=>{
      lookup.set(ch,{font,code:hex(i+1)});
      let utf16='';
      for(let j=0;j<ch.length;j++)utf16+=hex(ch.charCodeAt(j),4);
      return '<'+hex(i+1)+'> <'+utf16+'>';
    });
    const cmap = [
      '/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
      '/CMapName /FieldRecord def','/CMapType 2 def','1 begincodespacerange','<00> <FF>','endcodespacerange',
      entries.length+' beginbfchar',...entries,'endbfchar','endcmap',
      'CMapName currentdict /CMap defineresource pop','end','end',
    ].join('\n');
    const dict = ref({
      Type:'Font',Subtype:'Type3',FontBBox:[0,-200,1000,800],FontMatrix:[.001,0,0,.001,0,0],
      CharProcs:Object.fromEntries(names.map(n=>[n,empty])),
      Encoding:{Type:'Encoding',Differences:[1,...names]},FirstChar:1,LastChar:names.length,
      Widths:subset.map(()=>1000),Resources:{},ToUnicode:ctx.register(ctx.flateStream(cmap)),
    });
    page.node.setFontDictionary(font,dict);
  }
  const ops=[];
  const op=(name,...args)=>ops.push(PDFOperator.of(name,args.map(a=>typeof a==='number'?PDFNumber.of(+a.toFixed(5)):a)));
  op('q');op('BT');op('Tr',3);
  for(const {text,left,py,width,size} of lines) {
    const letters=[...text];
    op('Tm',width/letters.length,0,0,size,left,841.9-py);
    for(let i=0;i<letters.length;) {
      const {font}=lookup.get(letters[i]);
      let codes='';
      do {codes+=lookup.get(letters[i++]).code;} while(i<letters.length && lookup.get(letters[i]).font===font);
      op('Tf',font,1);
      op('Tj',PDFHexString.of(codes));
    }
  }
  op('ET');op('Q');
  page.pushOperators(...ops);
}
async function pdfBytes(rs, meta, status) {
  const pdf = await PDFLib.PDFDocument.create();
  pdf.setTitle(meta?.title || titleOf(rs[0]));
  let n = 0;
  await renderReports(rs, meta, async (canvas) => {
    status?.('正在生成第 ' + ++n + ' 页');
    const jpg = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.97));
    const image = await pdf.embedJpg(await jpg.arrayBuffer());
    const page = pdf.addPage([595.3, 841.9]);
    page.drawImage(image, { width: 595.3, height: 841.9 });
    addTextLayer(pdf,page,canvas.printedText);
    await image.embed();
    canvas.width = 1;
  });
  return pdf.save();
}
