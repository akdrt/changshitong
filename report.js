'use strict';
const std = (v) => (v.nature === '交接试验' ? 'GB 50150-2016' : 'DL/T596-2021');
const reportBasis = (r) => (specialist[r.type] ? r.v.basis?.trim() || '待核实' : std(r.v));
const climate = (v) => [v.temp && v.temp + '℃', v.rh && v.rh + '%'].filter(Boolean).join(' ');
const titleOf = (r) =>
  ((r.type === 'other' && r.v.scope) || kinds[r.type]) + (r.type === 'care' ? '记录' : '试验报告');
const toolsUsed = (r) => r.tools.filter((t) => Object.values(t).some(filled));
const fieldValue = (v, calc, key) => (key.startsWith('=') ? '' : v[key]) || calc[key] || '';
function fixedReason(r) {
  const { v, type: k } = r,
    form = forms[k];
  if (v.layout === '金华组合版') return '手动选择';
  if (!form) return '按所选设备组合';
  if (v.nature !== '预防性试验') return '试验依据发生变化';
  const base = defaultGroups[k].split(' ');
  if (base.some((id) => !r.on.includes(id)) || r.on.some((id) => !base.includes(id))) return '试验项目已调整';
  if (
    ['ct', 'pt'].includes(k) &&
    (v.count !== (k === 'ct' ? '5' : '3') || terminals(r).some((t, i) => t !== defaultTerminal(r, i + 1)))
  )
    return '绕组配置已调整';
  if (toolsUsed(r).length !== 1) return '原版需要一行试验设备';
  const allowed = new Set(form.flatMap(([fields]) => Object.keys(fields)));
  if (
    [...plate(r), 'last', 'cycle', 'weather', 'code', 'basis', 'note', 'tester', 'review', 'reviewDate'].some(
      (key) => filled(v[key]) && !allowed.has(key) && !['medium', 'ptMedium', 'megger'].includes(key),
    )
  )
    return '有原版未设的字段';
  if (active(r).some((g) => !g.rows.some((row) => hasRow(v, row)))) return '空白项目已省略';
  return '';
}
function canvasPage() {
  const el = document.createElement('canvas');
  el.width = 1786;
  el.height = 2526;
  const c = el.getContext('2d', { alpha: false });
  c.scale(el.width / 595.3, el.height / 841.9);
  c.fillStyle = 'white';
  c.fillRect(0, 0, 596, 842);
  c.fillStyle = '#111';
  c.lineWidth = 0.48;
  c.strokeStyle = '#111';
  return c;
}
function font(c, size = 10.5, bold = false) {
  c.font = (bold ? 'bold ' : '') + size + 'px "Times New Roman","Noto Serif CJK SC",SimSun,serif';
}
function lines(c, s, width) {
  let arr = [],
    line = '';
  for (const char of String(s ?? '')) {
    if (char === '\n' || (line && c.measureText(line + char).width > width)) {
      arr.push(line);
      line = char === '\n' ? '' : char;
    } else line += char;
  }
  arr.push(line);
  return arr;
}
function textBox(c, x, y, w, h, s, size = 10.5, align = 'center', bold = false, wrap = true) {
  if (!filled(s)) return;
  font(c, size, bold);
  let a = wrap ? lines(c, s, w - 4) : [s];
  while (a.length * size * 1.18 > h && size > 7) {
    size -= 0.25;
    font(c, size, bold);
    a = wrap ? lines(c, s, w - 4) : [s];
  }
  if (a.length * size * 1.1 > h || (!wrap && c.measureText(s).width > w * 1.55))
    throw Error('文字过长，请改用金华组合版或缩短内容：' + String(s).slice(0, 22));
  const dy = Math.min(h / a.length, size * 1.36);
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  a.forEach((line, i) =>
    c.fillText(
      line,
      x + (align === 'left' ? 3 : w / 2),
      y + (h - a.length * dy) / 2 + dy * (i + 0.5) + size * 0.33,
      w - 2,
    ),
  );
}
async function fixedPages(r, push) {
  const { v } = recordView(r), k = r.type;
  const fields = { ...v, ...toolsUsed(r)[0], std: std(v), climate: climate(v), maker2: v.maker };
  for (const key of ['date', 'due', 'reviewDate']) fields[key] = fields[key]?.replaceAll('-', '.');
  for (const [map, bg] of forms[k]) {
    const im = new Image();
    im.src = 'data:image/png;base64,' + bg;
    await im.decode();
    const c = canvasPage();
    c.drawImage(im, 0, 0, 595.3, 841.9);
    for (const [key, [l, t, x, b]] of Object.entries(map)) {
      const header =
        t < 145 && b <= 148 && ['unit', 'maker', 'nature', 'location', 'std', 'climate'].includes(key);
      const data = fields[key] || (/^(w\d|check|iso[A-C]|secR|fuse[A-C])/.test(key) ? '/' : '');
      textBox(
        c,
        l,
        t,
        x - l,
        b - t,
        data,
        header || k === 'pt' || k === 'iso' ? 10.5 : 11,
        'center',
        false,
        !header && b - t > 23,
      );
    }
    await push(c.canvas);
  }
}
function printedGroupTitle(g,cols) {
  const titles=cols.slice(1).map(j=>g.heads[j]);
  if(['w','withstand'].includes(g.id) && titles.every(t=>t.includes('MΩ')))
    return g.id==='w'?'绕组绝缘电阻测量':'绕组连同套管的绝缘电阻';
  if(g.id==='absorb' && titles.every(t=>t.includes('MΩ')))return '绕组绝缘电阻测量';
  if(g.id==='core' && titles.length===1 && titles[0].includes('mA'))return '铁心、夹件接地电流';
  return g.title;
}
function series(r) {
  const { v } = recordView(r), k = r.type,
    { calc } = inspect(r),
    sections = [];
  const add = (name, heads, rows, widths) => {
    if (rows.length) sections.push({ name, heads, rows, widths });
  };
  function pairs(name, list) {
    const data = list.filter(([a, b]) => filled(b)),
      rows = [];
    for (let i = 0; i < data.length; i += 2) rows.push([...data[i], ...(data[i + 1] || ['', ''])]);
    add(name, null, rows, [22, 28, 22, 28]);
  }
  pairs(
    '设备参数',
    plate(r).map((a) => [a === 'tap' ? '高压分接位置' : labels[a], v[a]]),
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
  add(
    '分相铭牌',
    ['相别', ...phases],
    phasesPlate(r)
      .map(([a, ...b]) => [a, ...b.map((key) => v[key])])
      .filter((row) => row.slice(1).some(filled)),
  );
  add('试验依据', null, [
    [
      specialist[k]
        ? reportBasis(r)
        : std(v) +
          (v.nature === '预防性试验' ? ' 电力设备预防性试验规程' : ' 电气装置安装工程电气设备交接试验标准') +
          (v.basis ? '，' + v.basis : ''),
    ],
  ]);
  for (const g of active(r)) {
    const data = g.rows
      .filter((row) => hasRow(v, row) || row.slice(1).some((key) => key.startsWith('=') && filled(calc[key])))
      .map(([name, ...keys]) => [name, ...keys.map((key) => fieldValue(v, calc, key))]);
    if (!data.length) continue;
    if (g.extended || ['w', 'dc', 'withstand', 'core', 'absorb', 'coil', 'z'].includes(g.id) || g.heads.some((_,j)=>j && !data.some(a=>filled(a[j])))) {
      const cols = g.heads.map((_, i) => i).filter((i) => !i || data.some((a) => filled(a[i])));
      const logWidths = {
        meterLog: [35, 92, 54, 60, 54, 98, 75],
        batteryLog: [38, 96, 74, 65, 74, 121],
        impedanceLog: [38, 70, 73, 73, 70, 72, 72],
      }[g.id];
      if (g.id === 'meterLog' || g.id === 'batteryLog') {
        for (const a of data) a[1] = String(a[1] ?? '').replace(/^(\d{4}-\d{2}-\d{2}) /, '$1\n');
      }
      add(
        printedGroupTitle(g,cols),
        cols.map((i) => g.heads[i]),
        data.map((a) => cols.map((i) => a[i])),
        cols.map((i) =>
          logWidths ? logWidths[i] : i ? 1 : g.heads[0] === '检查项目' ? 3.4 : Math.min(2.45, cols.length * 0.37 + 0.55),
        ),
      );
    } else {
      let widths = g.heads.map((_, j) => (j ? 1 : g.heads.length >= 6 ? 1.85 : 1.5));
      if (g.heads[0] === '检查项目') widths = [65, 14, 21];
      if (g.id === 'hv') widths = [1.9, 1, 1, 1];
      add(g.title, g.heads, data, widths);
    }
    if (g.id === 'timing' && (calc.clDiff || calc.opDiff))
      add('同期性', ['合闸同期差 (ms)', '分闸同期差 (ms)'], [[calc.clDiff, calc.opDiff]]);
  }
  pairs('试验记录', [
    ['试验环境', [v.weather, climate(v)].filter(Boolean).join(' ')],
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
  const { v } = r,
    sections = custom || series(r),
    x = 64,
    w = 467,
    bottom = 783;
  let c,
    y,
    page = 0,
    density = 1;
  const start = () => {
    page++;
    if (push) c=canvasPage();
    else if (!c) c=document.createElement('canvas').getContext('2d');
    y = 57;
    textBox(
      c,
      x,
      y,
      w,
      31,
      (custom ? headingTitle : titleOf(r)) + (page > 1 ? '（续）' : ''),
      16,
      'center',
      true,
    );
    y += 37;
    if (!custom) {
      for (const [a, b] of [
        ['场站名称：' + (v.unit || ''), '试验性质：' + v.nature],
        ['设备名称：' + (v.location || ''), '系统编号：' + (v.code || '/')],
      ]) {
        textBox(c, x, y, 281, 20, a, 10.5, 'left', false, false);
        textBox(c, x + 281, y, 186, 20, b, 10.5, 'left', false, false);
        y += 20;
      }
    }
  };
  start();
  const next = async () => {
    if(push)await push(c.canvas);
    start();
  };
  function row(data, weights, y, draw, head = false, section = false) {
    const widths = weights || data.map(() => 1),
      total = widths.reduce((a, b) => a + b, 0);
    const size = (data.length > 7 ? 9 : 10.5) * (density < 0.91 ? 0.93 : 1);
    font(c, size, head);
    const h = Math.max(
      20 * density,
      ...data.map(
        (s, i) =>
          lines(c, s, (w * widths[i]) / total - 6).length * (size * 1.25) + Math.max(2, 7 * density - 1),
      ),
    );
    if (h > 630) throw Error('单行过长，请缩短文字或拆为多行');
    if (draw && push) {
      let l = x;
      data.forEach((s, i) => {
        const ww = (w * widths[i]) / total;
        c.strokeRect(l, y, ww, h);
        textBox(
          c,
          l,
          y,
          ww,
          h,
          s,
          size,
          section || data.length === 1 || String(s || '').length > 26 ? 'left' : 'center',
          head,
        );
        l += ww;
      });
    }
    return h;
  }
  function estimate(g, i) {
    return (
      row([i + 1 + '. ' + g.name], null, 0, false) +
      (g.heads ? row(g.heads, g.widths, 0, false, true) : 0) +
      g.rows.reduce((sum, r) => sum + row(r, g.widths, 0, false), 0)
    );
  }
  const measure = () => sections.map(estimate).reduce((a, b) => a + b, 0);
  const space = bottom - y,
    goal = Math.ceil(measure() / space);
  if (goal > 1) {
    for (const d of [0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79]) {
      density = d;
      if (measure() <= (goal - 1) * space) break;
      density = 1;
    }
  }
  for (const [i, g] of sections.entries()) {
    const label = i + 1 + '. ' + g.name;
    function heading(show, cont = false) {
      let h = row([label + (cont ? '（续）' : '')], null, y, show, false, true);
      if (g.heads) h += row(g.heads, g.widths, y + h, show, true);
      return h;
    }
    const heights = g.rows.map((a) => row(a, g.widths, y, false)),
      need = heading(false);
    const tail = sections.slice(i).reduce((s, group, j) => s + estimate(group, i + j), 0);
    if (
      (['试验设备', '试验记录'].includes(g.name) && tail < space * 0.48 && y + tail > bottom) ||
      y + need + heights[0] > bottom ||
      (y + need + heights.reduce((a, b) => a + b, 0) > bottom &&
        need + heights.reduce((a, b) => a + b, 0) < 300)
    )
      await next();
    if (y + need + heights[0] > bottom) throw Error('单个项目过长，请拆分记录');
    y += heading(true);
    for (const [j, a] of g.rows.entries()) {
      if (y + heights[j] > bottom) {
        await next();
        y += heading(true, true);
        if (y + heights[j] > bottom) throw Error('行过长，请拆分记录');
      }
      y += row(a, g.widths, y, true);
    }
  }
  if(push)await push(c.canvas);
  return page;
}
function projectSections(rs,meta,name) {
  const unique=a=>[...new Set(a.filter(filled))];
  const join=(a,otherwise='未填写')=>unique(a).join('、')||otherwise;
  const dates=unique(rs.map(r=>r.v.date)).sort();
  const weather=unique(rs.map(({v})=>[v.weather,climate(v)].filter(Boolean).join(' ')));
  const bases=unique(rs.flatMap(r=>specialist[r.type]?[reportBasis(r)]:[std(r.v),r.v.basis?.trim()]));
  const tools=new Map();
  for(const t of rs.flatMap(toolsUsed)){
    const row=['tool','spec','number','due'].map(k=>t[k]?.trim()||'');
    tools.set(JSON.stringify(row),row);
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
    ['检测日期',(dates.length>1?dates[0]+' 至 '+dates[dates.length-1]:dates[0]||'未填写')+
      (dates.length && rs.some(r=>!r.v.date)?'（部分记录未填写日期）':'')],
    ['环境条件',weather.length>1 || (weather.length && rs.some(({v})=>!v.weather && !climate(v)))?'各设备试验条件见分项记录':weather[0]||'未填写'],
    ['试验性质',join(rs.map(r=>r.v.nature))],
    ['试验人员',join(rs.map(r=>r.v.tester))],
  ]}];
  if(tools.size)sections.push({name:'主要检测仪器',heads:['名称','规格型号','编号','有效日期'],rows:[...tools.values()]});
  sections.push({name:'检测依据及结果',widths:[1,3],rows:[
    ...bases.map((v,i)=>[bases.length>1?'检测依据 '+(i+1):'检测依据',v]),
    ['分项结论统计','共 '+rs.length+' 份，'+counts],
    ['检测结果简述',meta.summary||'详见各分项报告'],
  ]});
  return sections;
}
function directorySections(rs,spans){
  return [{name:'分项试验报告',heads:['序号','设备类型','安装部位 / 编号','试验日期','结论','页码'],
    widths:[35,95,125,80,67,65],
    rows:rs.map((r,i)=>[i+1,kinds[r.type],[r.v.location,r.v.code].filter(filled).join(' / '),r.v.date,r.v.verdict||'待复核',spans[i]])}];
}
// Plan physical pages before printing the directory. The fixed backgrounds remain unchanged.
async function bookPlan(rs,meta){
  const stations=[...new Set(rs.map(r=>r.v.unit).filter(filled))];
  const unit=stations.length===1?stations[0]:'';
  const name=meta.title||unit+'电气设备试验报告';
  const overview=projectSections(rs,meta,name);
  const front=2+await dynamicPages(rs[0],null,overview,'检测概况');
  const parts=[];
  for(const r of rs){
    if(!fixedReason(r)){
      try{
        let count=0;
        await fixedPages(r,async c=>{count++;c.width=1;});
        parts.push({fixed:true,count});
        continue;
      }catch(e){if(r.v.layout==='长兴原版')throw e;}
    }
    parts.push({fixed:false,count:await dynamicPages(r,null)});
  }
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
  const c = canvasPage(), {unit,name}=plan;
  textBox(c, 70, 70, 455, 30, meta.number ? '文件编码  ' + meta.number : '', 11, 'left');
  textBox(c, 73, 195, 449, 120, name, 23, 'center', true);
  textBox(c, 70, 617, 455, 66, meta.org || unit, 15);
  textBox(c, 70, 690, 455, 40, meta.date || localDate(), 13);
  await push(c.canvas);
  const a = canvasPage();
  textBox(a, 60, 75, 475, 38, '技术报告  Technical Report', 17, 'center', true);
  textBox(a, 65, 138, 465, 85, name, 15);
  textBox(a,65,201,465,30,'报告共 '+plan.total+' 页（含封面、签审及目录）',10.5,'right');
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
  table.forEach((row, i) =>
    row.forEach((s, j) => {
      a.strokeRect(65 + j * 116, 235 + i * 42, 116, 42);
      textBox(a, 65 + j * 116, 235 + i * 42, 116, 42, s, 11);
    }),
  );
  [meta.lead, meta.tech, meta.people].forEach((s, i) =>
    textBox(
      a,
      65,
      608 + i * 44,
      465,
      44,
      ['项目负责人', '项目技术负责人', '项目参加人员'][i] + '：' + (s || ''),
      11,
      'left',
    ),
  );
  await push(a.canvas);
  await dynamicPages(rs[0], push, plan.overview, '检测概况');
  await dynamicPages(rs[0], push, plan.directory);
}
async function renderReports(rs, meta, push) {
  if(meta) {
    const plan=await bookPlan(rs,meta);
    let page=0;
    const emit=async (canvas,fixed=false)=>{
      page++;
      if(!fixed && page>1)textBox(canvas.getContext('2d'),64,792,467,20,'第 '+page+' 页 / 共 '+plan.total+' 页',10,'center');
      await push(canvas);
    };
    await bookPages(rs,meta,emit,plan);
    for(const [i,r] of rs.entries()){
      const from=page;
      if(plan.parts[i].fixed)await fixedPages(r,c=>emit(c,true));
      else await dynamicPages(r,emit);
      if(page-from!==plan.parts[i].count)throw Error('分页发生变化，请重新生成。');
    }
    if(page!==plan.total)throw Error('页码不一致，请重新生成。');
    return;
  }
  for (const r of rs) {
    if (fixedReason(r)) await dynamicPages(r, push);
    else {
      const ready = [];
      try {
        await fixedPages(r, async (c) => ready.push(c));
      } catch (e) {
        if (r.v.layout === '长兴原版') throw e;
        await dynamicPages(r, push);
        continue;
      }
      for (const c of ready) await push(c);
    }
  }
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
    await image.embed();
    canvas.width = 1;
  });
  return pdf.save();
}
