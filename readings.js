'use strict';
// Keep source row numbers and strings intact. Match the entire schema before
// proposing edits. No spreadsheet code, macros, external links or formulas run.
function requireReading(ok, message) {
  if (!ok) throw Error(message);
}
function parseReadings(text, delimiter) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  requireReading(!text.includes('\0'), '请另存为 UTF-8 或 GB18030 格式的文本。');
  if (!delimiter) {
    const first = text.split('\n').find(s => s.trim()) || '';
    const counts = [',',';','\t'].map(c => [c,first.replace(/"(?:[^"]|"")*"/g,'').split(c).length]);
    delimiter = counts.sort((a,b)=>b[1]-a[1])[0][0];
  }
  const grid = [];
  let row = [], value = '', quoted = false, after = false;
  for (let i=0; i<=text.length; i++) {
    const c = text[i] ?? '\n';
    if (quoted) {
      if (c !== '"') value+=c;
      else if (text[i+1]==='"') { value+='"'; i++; }
      else { quoted=false; after=true; }
    } else if (c===delimiter || c==='\n') {
      row.push(value.trim());
      value=''; after=false;
      requireReading(row.length<=64,'表格超过 64 列，请截取当前试验项目。');
      if (c==='\n') { grid.push(row); row=[]; }
      requireReading(grid.length<=1002,'超过 1000 行，请拆分数据文件。');
    } else if (c==='"' && !value && !after) quoted=true;
    else if (after || c==='"') requireReading(c===' ', '第 '+(grid.length+1)+' 行引号格式错误。');
    else value+=c;
    requireReading(value.length<=4096,'单元格内容过长。');
  }
  requireReading(!quoted, '引号未闭合，请检查源文件。');
  return grid;
}
const cleanName = s => String(s??'').normalize('NFKC').replace(/\s+/g,'').replace(/[–—]/g,'-');
function decodeTable(buffer) {
  try { return new TextDecoder('utf-8',{fatal:true}).decode(buffer); }
  catch { return new TextDecoder('gb18030',{fatal:true}).decode(buffer); }
}
function zipCRC(data) {
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for(let i=0;i<8;i++) crc=(crc>>>1) ^ (crc&1 ? 0xedb88320 : 0);
  }
  return (~crc)>>>0;
}
function spreadsheetFiles(buffer) {
  const data = new DataView(buffer), n = buffer.byteLength;
  const u16 = i => data.getUint16(i,true), u32 = i => data.getUint32(i,true);
  const check = ok => requireReading(ok,'工作簿损坏、加密或格式不支持，请另存为普通 XLSX 或 CSV。');
  let pos=n-22;
  while(pos>=Math.max(0,n-65557) && u32(pos)!==0x06054b50) pos--;
  check(pos>=0 && u32(pos)===0x06054b50 && u16(pos+10)<=500);
  const count=u16(pos+10), files=new Map();
  pos=u32(pos+16);
  for(let i=0;i<count;i++) {
    check(u32(pos)===0x02014b50 && !(u16(pos+8)&1));
    const len=u16(pos+28), path=new TextDecoder().decode(new Uint8Array(buffer,pos+46,len));
    check(!files.has(path));
    requireReading(!/vbaProject|^xl\/externalLinks\//i.test(path),'请移除宏和外部链接，另存为纯数值工作簿。');
    files.set(path,{zip:u16(pos+10),crc:u32(pos+16),size:u32(pos+20),raw:u32(pos+24),start:u32(pos+42)});
    pos+=46+len+u16(pos+30)+u16(pos+32);
  }
  return async function xml(path, optional=false) {
    const file=files.get(path);
    if (!file && optional) return null;
    check(file && [0,8].includes(file.zip) && u32(file.start)===0x04034b50);
    requireReading(file.raw<=6*1024*1024, '单张工作表或共享文本超过 6 MB，请拆分后导入。');
    const start=file.start+30+u16(file.start+26)+u16(file.start+28);
    let bytes=new Uint8Array(buffer,start,file.size);
    if(file.zip===8) {
      let unzip;
      try { unzip=new DecompressionStream('deflate-raw'); }
      catch { throw Error('当前系统不支持 XLSX 解压，请更新 WebView 或改用 CSV。'); }
      const reader=new Blob([bytes]).stream().pipeThrough(unzip).getReader();
      const dest=new Uint8Array(file.raw);
      let used=0;
      try {
        while(true) {
          const {value,done}=await reader.read();
          if(done) break;
          check(used+value.length<=file.raw);
          dest.set(value,used); used+=value.length;
        }
      } finally { await reader.cancel(); }
      check(used===file.raw);
      bytes=dest;
    }
    check(bytes.length===file.raw && zipCRC(bytes)===file.crc);
    const str=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    check(!/<!DOCTYPE|<!ENTITY/i.test(str));
    const doc=new DOMParser().parseFromString(str,'application/xml');
    check(!doc.getElementsByTagName('parsererror').length);
    return doc;
  };
}
const nodes = (el,name) => el ? Array.from(el.getElementsByTagNameNS('*',name)) : [];
async function readWorkbook(buffer) {
  const xml=spreadsheetFiles(buffer);
  const wb=await xml('xl/workbook.xml'), rels=await xml('xl/_rels/workbook.xml.rels');
  const paths=new Map(nodes(rels,'Relationship').map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));
  const sheets=nodes(wb,'sheet').filter(el=>!['hidden','veryHidden'].includes(el.getAttribute('state')));
  const rich=el=>nodes(el,'t').map(t=>t.textContent).join('');
  const strings=nodes(await xml('xl/sharedStrings.xml',true),'si').map(rich);
  return sheets.map(sheet=>({
    name:sheet.getAttribute('name'),
    async load() {
      const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
      const path=(paths.get(id)||'').replace(/^\/?xl\//,'');
      requireReading(/^worksheets\/[\w.-]+\.xml$/.test(path),'仅支持普通数据工作表。');
      const doc=await xml('xl/'+path), grid=[];
      requireReading(!nodes(doc,'col').some(c=>['1','true'].includes(c.getAttribute('hidden'))),'请确认并取消隐藏列。');
      for (const row of nodes(doc,'row')) {
        const i=Number(row.getAttribute('r')||grid.length+1)-1;
        requireReading(Number.isInteger(i)&&i>=0&&i<=1000&&!grid[i],'工作表行号异常或超过 1000 行。');
        const line=grid[i]=[];
        for(const c of nodes(row,'c')) {
          const ref=c.getAttribute('r')||'', col=ref.match(/^[A-Z]+/);
          const j=col?[...col[0]].reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1:line.length;
          requireReading(j<64 && line[j]===undefined,'列号重复或超过 64 列。');
          requireReading(!nodes(c,'f').length, ref+' 包含公式，请复制并粘贴为值后导入。');
          const type=c.getAttribute('t')||'n';
          requireReading(['s','n','str','inlineStr'].includes(type),ref+' 包含错误或不支持的值。');
          let value=nodes(c,'v')[0]?.textContent??'';
          if(type==='inlineStr') value=rich(c);
          if(type==='s') value=strings[value];
          // Remove tiny serialization errors in Excel decimals. Preserve text and integer IDs.
          if(type==='n' && value) {
            const x=Number(value);
            requireReading(Number.isFinite(x),ref+' 不是有效数字。');
            if(value.includes('.') && !Number.isInteger(x) && value.replace(/[^0-9]/g,'').length>15) {
              const rounded=Number(x.toPrecision(15));
              if(Math.abs(rounded-x)<=Math.abs(x)*Number.EPSILON) value=String(rounded);
            }
          }
          requireReading(typeof value==='string' && value.length<=4096,ref+' 文本缺失或过长。');
          line[j]=value.trim();
        }
        requireReading(!['1','true'].includes(row.getAttribute('hidden'))||!line.some(Boolean),'第 '+(i+1)+' 行已隐藏，请先确认并取消隐藏。');
      }
      return Array.from(grid,r=>r||[]);
    }
  }));
}
async function readTables(file) {
  requireReading(file.size>0 && file.size<=5*1024*1024,'文件为空或超过 5 MB，请拆分后重试。');
  const data=await file.arrayBuffer();
  if (/\.xlsx$/i.test(file.name)) return readWorkbook(data);
  requireReading(/\.(csv|tsv|txt)$/i.test(file.name),'支持 CSV、TSV、分隔文本和 XLSX。旧版 XLS 请另存。');
  return [{name:'数据表',load:async()=>parseReadings(decodeTable(data),/\.tsv$/i.test(file.name)?'\t':null)}];
}
const instrumentLayouts = {
  open289: {
    label:'Open289 主读数', id:'meterLog',
    headers:'pc_time,local_time,value,unit,display,state,function,attribute,secondary_value,secondary_unit,secondary_display',
    map(a) {
      const [,time,value,unit,display,state,mode]=a;
      requireReading(time && mode && state,'缺少时间、功能或仪器状态。');
      requireReading(state!=='NORMAL' || value && unit,'正常状态下缺少主读数或单位。');
      requireReading(state!=='OL' || !value,'超量程 OL 的读数应留空。');
      return [time,mode,value ? convertValue(value) : '',unit,display,state];
    },
    note:'只导入主读数、当地时间、功能、单位、显示值和状态。副读数不导入。'
  },
  xdm: {
    label:'XDM0310 测量记录', id:'batteryLog', headers:'测量时间,模块地址,电压,内阻,备注',
    map([time,address,v,r,note]) {
      requireReading(time && address && /V$/.test(v) && /Ω$/.test(r),'缺少时间、模块地址或数值单位。');
      return [time,address,convertValue(v,'','V'),convertValue(r,'','mΩ'),note];
    },
    note:'按模块和时间原样记录。内阻统一换算成 mΩ。'
  },
  bt: {
    label:'BT4560 阻抗日志',id:'impedanceLog',headers:'frequency(hz),r(ohm),x(ohm),v(v),t(degc),range(ohm)',
    map(a) { return a.map((s,i)=>!s && i===4?'':convertValue(s)); },
    note:'使用公开记录软件的六列表头，R、X 及量程保留 Ω。'
  },
  rc: {
    label:'RC3563 无表头两列',id:'batteryLog',
    map([r,v]) {return ['','',convertValue(v),convertValue(r),''];},
    note:'仅在确认第一列是内阻 (mΩ)、第二列是电压 (V) 时使用。没有时间和电池编号。'
  }
};
const unitScale = {
  'Ω':['R',0], 'mΩ':['R',-3], 'μΩ':['R',-6], 'kΩ':['R',3], 'MΩ':['R',6], 'GΩ':['R',9],
  'V':['V',0], 'mV':['V',-3], 'kV':['V',3], 'A':['I',0], 'mA':['I',-3], 'μA':['I',-6],
  's':['t',0], 'ms':['t',-3], 'pF':['C',-12], 'nF':['C',-9], 'μF':['C',-6],
  'Hz':['f',0], 'kHz':['f',3], '°C':['temp',0], '%':['pct',0]
};
function unitName(s) {
  return cleanName(s).replace(/ohm$/i,'Ω').replace(/^u(?=Ω|A|F)/,'μ');
}
// Decimal shifts are performed on strings, avoiding binary rounding and loss of trailing zeros.
function convertValue(raw, from='', to='') {
  const text=raw.normalize('NFKC').trim().replace(/−/g,'-');
  const m=text.match(/^([<>]=?|[≤≥])?([+-]?)(\d*\.?\d+)(?:[eE]([+-]?\d+))?\s*([^\d\s]*)$/);
  requireReading(m,'读数无法解析，请检查单位、小数点和分隔符。');
  const inline=unitName(m[5]);
  requireReading(!inline || !from || inline===from,'表头与读数的单位冲突。');
  const src=inline||from;
  let shift=Number(m[4]||0);
  if (src!==to) {
    requireReading(Object.hasOwn(unitScale,src) && Object.hasOwn(unitScale,to) &&
      unitScale[src][0]===unitScale[to][0],'单位无法对应，请核实 '+(src||'未标单位')+' 与 '+(to||'目标单位')+'。');
    shift+=unitScale[src][1]-unitScale[to][1];
  }
  requireReading(Math.abs(shift)<=24,'指数超出可录入范围。');
  const [whole,frac='']=m[3].split('.'), digits=whole+frac, split=whole.length+shift;
  let value=split<=0?'0.'+'0'.repeat(-split)+digits:split>=digits.length?
    digits+'0'.repeat(split-digits.length):digits.slice(0,split)+'.'+digits.slice(split);
  value=value.replace(/^0+(?=\d)/,'');
  return (m[1]||'')+m[2]+value;
}
function tableLines(grid) {
  const rows=grid.map((cells,i)=>({n:i+1,cells:Array.from(cells,v=>(v??'').trim())}))
    .filter(row=>row.cells.some(Boolean));
  requireReading(rows.length,'数据表是空的。');
  return rows;
}
function validReadingCell(s) {
  requireReading(s.length<=80 && !/[\u0000-\u0008]/.test(s),'内容过长或包含无效字符。');
  requireReading(!/^\s*[=@]/.test(s) && !/^[+-][A-Za-z]+\(/.test(s),'请先把公式转成读数。');
  return s;
}
function instrumentPlan(grid,manualRC) {
  const lines=tableLines(grid);
  let profile;
  if(manualRC) profile=instrumentLayouts.rc;
  else {
    const key=lines[0].cells.map(s=>cleanName(s).toLowerCase());
    profile=Object.values(instrumentLayouts).find(p=>p.headers && JSON.stringify(cleanName(p.headers).toLowerCase().split(','))===JSON.stringify(key));
    requireReading(profile,'日志表头不匹配。普通试验表请进入对应试验项目点“导入数据”。');
    lines.shift();
  }
  requireReading(lines.length && lines.length<=300,'单次可导入 1 至 300 条日志，请分批处理。');
  const rec=fresh('instrument'), id=profile.id;
  rec.on=[id];
  rec.v['count_'+id]=String(lines.length);
  const g=active(rec)[0];
  const records=lines.map(({cells,n},i)=>{
    try {
      const width=manualRC?2:profile.headers.split(',').length;
      requireReading(cells.length<=width && (!manualRC || cells.length===2),'日志列数不符。');
      const values=profile.map(Array.from({length:width},(_,j)=>cells[j]||'')).map(validReadingCell);
      values.forEach((v,j)=>{if(v)rec.v[g.rows[i][j+1]]=v;});
      return [String(n),...values];
    } catch(e) { throw Error('第 '+n+' 行，'+e.message); }
  });
  return {rec,head:['源行',...g.heads.slice(1)],records,notice:profile.note,title:profile.label};
}
function headInfo(s) {
  const name=cleanName(s), m=name.match(/^(.*)\(([^()]+)\)$/);
  const unit=m && unitName(m[2]);
  return unit && Object.hasOwn(unitScale,unit) ? [m[1],unit] : [name,''];
}
// Keep the boundary between winding and tap. Ⅰ Ⅱ and Ⅱ Ⅰ are different points.
const pointName = s => String(s??'').replace(/U([₁₃])ₘₐ/g,'U$1mA').normalize('NFKC').trim().replace(/\s+/g,' ');
function mapTable(g,grid,v) {
  const lines=tableLines(grid), head=lines.shift().cells, indexes=new Set(), seen=new Set();
  requireReading(head.length>1 && cleanName(head[0])===cleanName(g.heads[0]),
    '首列应为“'+g.heads[0]+'”。请下载空表，按表头和测点填写。');
  const columns=head.slice(1).map(title=>{
    const [name,from]=headInfo(title);
    const candidates=g.heads.map((h,i)=>[i,...headInfo(h)]).filter(([i,label,to])=>
      i && label===name && (!from || !to || from===to || unitScale[from][0]===unitScale[to][0]));
    requireReading(candidates.length===1 && name,'无法匹配列“'+title+'”，请检查名称、单位及隐藏列。');
    const [j,,to]=candidates[0];
    requireReading(!!to===!!from,'请核实“'+title+'”的单位。');
    requireReading(!indexes.has(j),'列名重复，无法确定测点。');
    requireReading(!g.rows.every(row=>row[j].startsWith('=')),'请去掉自动计算列“'+title+'”。');
    indexes.add(j);
    return {j,from,to};
  });
  const changes=[], records=[];
  let overwrites=0;
  for (const {n,cells} of lines) {
    const matches=g.rows.filter(row=>pointName(row[0])===pointName(cells[0]));
    requireReading(matches.length===1,'第 '+n+' 行测点“'+cells[0]+'”未知或不唯一。');
    const row=matches[0];
    requireReading(!seen.has(row),'第 '+n+' 行测点重复，请先核实。');
    seen.add(row);
    requireReading(cells.length<=head.length,'第 '+n+' 行数据超出表头范围。');
    columns.forEach(({j,from,to},k)=>{
      const raw=cells[k+1];
      if(!raw) return;
      const key=row[j], old=v[key]||'';
      requireReading(!key.startsWith('='),'第 '+n+' 行含自动计算项，请留空。');
      try {
        const rowUnit = !to && /^[ABC]相$/.test(cleanName(g.heads[j])) ? headInfo(row[0])[1] : '';
        const value=validReadingCell(isIRCell(g,row,j) && meterSymbol(raw) ? raw :
          to||rowUnit ? convertValue(raw,from||rowUnit,to||rowUnit) : raw);
        if(old===value) return;
        if(filled(old)) overwrites++;
        changes.push([key,value]);
        records.push([String(n),row[0],g.heads[j],old,raw+(from && /[0-9]$/.test(raw)?' '+from:''),value]);
      } catch(e) {throw Error('第 '+n+' 行“'+head[k+1]+'”，'+e.message);}
    });
  }
  requireReading(changes.length,'没有需要更新的读数。空白格保留原值。');
  return {head:['源行','测点','填写栏','原值','来源','拟填值'],title:g.title,changes,records,overwrites,
    notice:'按测点名称和表头匹配，空格保留原值。共 '+changes.length+' 格，其中 '+overwrites+' 格将覆盖已有数据。'};
}
function blankReadings(group) {
  const include=group.heads.map((_,i)=>i).filter(i=>!i || !group.rows.every(row=>row[i].startsWith('=')));
  const quote=s=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  return '\uFEFF'+[group.heads,...group.rows.filter(r=>r.slice(1).some(k=>!k.startsWith('=')))].map((row,i)=>
    include.map(j=>quote(i && j?'':row[j])).join(',')).join('\r\n');
}
function importReadings(index) {
  const target=cur, group=target && active(target)[index];
  pop(group?'导入试验数据':'导入仪器日志',`
    <p>${group?esc(group.title)+'。请使用空表的测点和列名，可调整顺序或省略不填的列。':
    '支持 Open289 主读数、XDM0310 电池记录、BT4560 六列扫频日志和 RC3563 两列读数。导入后生成一份待复核记录。'}</p>
    <p class="mt">CSV、TSV、分隔文本或 XLSX，最大 5 MB。首行填表头，公式请先粘贴为值。数据仅在本机读取。</p>
    ${group?'':'<label class="mt">文件格式<select id="logFormat"><option value="auto">按表头自动识别</option><option value="rc">RC3563 无表头，内阻 mΩ 在前、电压 V 在后</option></select></label>'}
    <div class="actions mt">${btn('选择文件','','tint')}${group?btn('下载空表',''):''}</div>
    <p id="fileName"></p><div id="workSheets"></div>
    <div role="status" id="loadMsg"></div><div id="filePlan"></div>
    <div class="spread modalfoot">${btn('取消','modal.close()')}${btn('确认导入','','primary')}</div>`, 'filePanel');
  const [open,blank]=all('.filePanel .actions button');
  const msg=$('#loadMsg'), preview=$('#filePlan'), sheets=$('#workSheets'), mode=$('#logFormat');
  const commit=$('.filePanel .primary');
  let token=0, file, tables, plan;
  function reset(text) {
    commit.disabled=true;
    plan=null;
    preview.replaceChildren();
    msg.className=text?'info':'';
    msg.textContent=text;
    return ++token;
  }
  function alive(t) {return token===t && modal.open && msg.isConnected && target===cur;}
  function failed(e) {
    msg.className='notice';
    msg.textContent=e.message||'无法解析，请检查文件。';
  }
  async function show() {
    if(!tables) return;
    const t=reset('正在匹配表格…');
    try {
      const sheet=tables[Number($('#sheetPick')?.value||0)];
      const grid=await sheet.load();
      if(!alive(t))return;
      const p=group?mapTable(group,grid,target.v):instrumentPlan(grid,mode.value==='rc');
      const trial=p.rec||{...target,v:{...target.v,...Object.fromEntries(p.changes)}};
      if(p.rec) {
        p.rec.v.sourceFile=file.name.slice(0,120);
        p.rec.v.sourceSheet=sheet.name;
      }
      const result=inspect(trial);
      msg.className=result.warnings.length?'notice':'info';
      msg.textContent=p.title+(group?'。':' · '+p.records.length+' 条。')+p.notice+
        ' 预计整份记录有 '+result.warnings.length+' 项异常、'+result.items.filter(x=>x.level==='review').length+' 项需复核。';
      const cells=(r,tag)=>'<tr>'+r.map((v,i)=>'<'+tag+' data-label="'+esc(p.head[i])+'">'+esc(v)+'</'+tag+'>').join('')+'</tr>';
      preview.innerHTML='<div class="readGrid"><table><thead>'+cells(p.head,'th')+'</thead><tbody>'+
        p.records.map(r=>cells(r,'td')).join('')+'</tbody></table></div>'+
        '<label class="chooser"><input id="checkedImport" type="checkbox">已核对测点顺序、单位和拟填数据</label>';
      plan=p;
      $('#checkedImport').onchange=e=>{commit.disabled=!e.target.checked;};
    } catch(e) { if(alive(t))failed(e); }
  }
  reset('');
  if(mode)mode.onchange=show;
  if(blank)blank.onclick=()=>saveFile(group.title+'-录入空表.csv','text/csv',
    new TextEncoder().encode(blankReadings(group))).catch(failed);
  open.onclick=()=>pickFile('.xlsx,.csv,.tsv,.txt',async chosen=>{
    if(!msg.isConnected)return;
    file=chosen;
    tables=null;
    sheets.replaceChildren();
    $('#fileName').textContent=file.name;
    const t=reset('正在读取文件…');
    try {
      const items=await readTables(file);
      if(!alive(t))return;
      requireReading(items.length,'没有可见的数据工作表。');
      tables=items;
      if(items.length>1) {
        sheets.innerHTML='<label>选择工作表<select id="sheetPick">'+
          items.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('')+'</select></label>';
        $('#sheetPick').onchange=show;
      }
      await show();
    } catch(e) { if(alive(t))failed(e); }
  });
  commit.onclick=()=>{
    if(!plan || target!==cur || !$('#checkedImport')?.checked)return;
    if(plan.overwrites && !confirm('将覆盖 '+plan.overwrites+' 个原读数，继续导入？'))return;
    if(plan.rec) {
      if(!start(plan.rec))return;
      goto(2);
    } else {
      Object.assign(target.v,Object.fromEntries(plan.changes));
      invalidate();save();modal.close();
      const keys=new Set(plan.changes.map(([key])=>key));
      for(const el of all('#stage .measure input'))if(keys.has(el.dataset.key))el.value=target.v[el.dataset.key];
      refresh();
    }
    if(!storageError)toast('已导入，请复核试验数据和依据。');
  };
}
