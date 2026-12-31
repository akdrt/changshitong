const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const code=['checks','catalog','templates','rules','report'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n');
vm.runInNewContext(code+'\n('+run.toString()+')()', {console,assert,localDate:()=> '2026-05-11',uid:()=> 'mock'});
function run(){
  const make=(type,test,fields)=>{
    const r=fresh(type);
    r.on=[test];
    Object.assign(r.v,fields);
    return r;
  };
  let n=0;
  function expect(r,label,target) {
    const data=series(r).find(g=>g.heads?.at(-1)==='要求值 / 说明' && g.rows.some(a=>a[0].includes(label)));
    assert(data,label);
    const row=data.rows.find(a=>a[0].includes(label));
    assert.equal(row.length,data.heads.length);
    assert.equal(row.at(-1),target,JSON.stringify([r.type,label,row,target]));
    n++;
  }
  const ir=make('moa','ir',{nature:'交接试验',bodyA:'1512',baseA:'20'});
  for(const [system,val] of [['','/'],['0.4','≥2 MΩ'],['10','≥1000 MΩ'],['35','≥1000 MΩ'],['110','≥2500 MΩ'],['1000','/']]){
    ir.v.system=system;expect(ir,'本体',val);
  }
  ir.v.system='35';expect(ir,'底座','≥5 MΩ');
  ir.v.nature='预防性试验';expect(ir,'本体','/');expect(ir,'底座','/');
  const h=make('moa','hv',{system:'35',moatype:'无串联间隙',refUA:'77.12',i0A:'3.57',minUA:'73'});
  assert(!hasTestData(active(h)[0],h.v));
  assert(!series(h).some(s=>s.name===active(h)[0].title));
  Object.assign(h.v,{u1A:'75.4',leakA:'6',u1B:'75.1',leakB:'7',minUB:'72'});
  const saved=JSON.stringify(h);
  expect(h,'直流参考电压','A相 录入限值 ≥73 kV\nB相 录入限值 ≥72 kV');
  expect(h,'泄漏电流','初值差≤30%或≤50 μA（注意值）');
  assert(JSON.stringify(series(h)).includes('56.55'));
  assert(!/77\.12|3\.57|变化率|偏差|电流初值/.test(JSON.stringify(series(h))));
  assert(inspect(h).calc['=devA'] && inspect(h).calc['=deltaIA']);
  assert.equal(JSON.stringify(h),saved);
  h.v.refUA='37';assert(inspect(h).warnings.some(item=>item.key==='u1A'));
  delete h.v.minUA;delete h.v.minUB;
  h.v.moatype='GIS 用';expect(h,'泄漏电流','/');expect(h,'直流参考电压','/');
  h.v.moatype='无串联间隙';h.v.nature='交接试验';
  for(const [system,val] of [['','/'],['110','≤50 μA 或按产品条件'],['750','≤65 μA 且符合产品条件']]){
    h.v.system=system;expect(h,'泄漏电流',val);
  }
  const seg=make('moa','sectionU',{moatype:'无串联间隙',x_sectionU_0_0:'21.05',x_sectionU_0_1:'25',x_sectionU_0_4:'9'});
  assert(!JSON.stringify(series(seg)).includes('21.05'));
  assert(JSON.stringify(series(seg)).includes('18.75'));
  assert(inspect(seg).warnings.some(a=>a.key==='x_sectionU_0_1'));
  const t=make('tr','dc',{cooltype:'油浸式',connection:'Dyn11',tap:'Ⅲ',system:'35'});
  for(const row of active(t)[0].rows)t.v[row[3]]='10.58';
  for(const [kva,lo,hi] of [['','/','/'],['1000','相间 ≤4%','线间 ≤2%'],['1600','相间 ≤4%','线间 ≤2%'],['1601','相间 ≤2%','线间 ≤1%'],['50000','相间 ≤2%','线间 ≤1%']]){
    t.v.kva=kva;expect(t,'高压侧',hi);expect(t,'低压侧',lo);
  }
  t.v.cooltype='';expect(t,'高压侧','/');
  const oil=make('oilTest','oilBreak',{oilStage:'变压器运行油',oilElectrode:'GB/T 507 平板电极'});
  for(let i=0;i<6;i++)oil.v['x_oilBreak_0_'+i]='42';
  for(const [system,value] of [['10',35],['35',35],['110',40],['330',50],['500',55],['750',65]]){
    oil.v.system=system;expect(oil,'油样 1','均值 ≥'+value+' kV');
  }
  oil.v.oilElectrode='';expect(oil,'油样 1','/');
  const sw=make('vcb','timing',{nature:'交接试验',system:'10',kv:'12',amps:'3150',bounceA:'1.4'});
  expect(sw,'弹跳','/');sw.v.amps='630';expect(sw,'弹跳','≤2 ms');
  sw.v.system='35';sw.v.kv='40.5';expect(sw,'弹跳','≤3 ms');
  const cable=make('cable','ac',{system:'35',insType:'挤包橡塑',rating:'26/35',voltA:'45'});
  expect(cable,'电压','44.2 kV');cable.v.system='110';expect(cable,'电压','/');
  const ct=make('ct','loss',{nature:'交接试验',medium:'油浸式',kv:'110',tanA:'0.8',lossVoltage:'10'});
  expect(ct,'tanδ','/');ct.v.lossTemp='20';expect(ct,'tanδ','≤0.8%');
  console.log('PASS',n,'printed requirement cases, parameter changes, baseline isolation and warning retention');
}
