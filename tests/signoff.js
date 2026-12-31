// Regressions from the independent 3.0.1 sign-off audit.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=['checks','catalog','templates','rules','report'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n');
vm.runInNewContext(source+'\n('+run.toString()+')()', {assert,console,localDate:()=> '2026-04-20',uid:()=> 'mock'});
function run(){
  let checks=0;
  function sample(type,on,values){
    const r=fresh(type);
    r.on=on.split(' ');
    r.tools=[{tool:'模拟表',number:'T1',due:'2026-04-20'}];
    Object.assign(r.v,{system:'10',unit:'模拟站',location:'模拟间隔',tester:'测试',review:'模拟审核',
      reviewDate:r.v.date,reviewReason:'模拟复核'},values);
    return r;
  }
  function expect(r,ok){
    const missing=passBlockers(r);
    assert.equal(!missing.length,ok,JSON.stringify([r.v,missing]));
    checks++;
  }
  const ac=sample('cable','ac',{rating:'8.7/10',insType:'橡塑'});
  for(const c of ABC)for(const [p,value] of Object.entries({volt:'14.79',freq:'50',time:'60',result:'通过'}))
    ac.v[p+c]=value;
  const patch=(r,v)=>({...r,v:{...r.v,...v}});
  for(const resultA of ['通过','合格','无击穿','未发生击穿','无击穿、无闪络','未出现击穿或闪络'])
    expect(patch(ac,{resultA}),true);
  for(const resultC of ['未通过','发生击穿','耐压不合格','有闪络','无击穿，但发生闪络','待复核','未试验','/','','未知'])
    expect(patch(ac,{resultC}),false);
  for(const v of [{reviewDate:''},{review:'/'},{date:'2026-02-30'},{reviewDate:'2026-04-19'},
    {reviewDate:'2026-04-31'},{insType:'',freqA:'301'},{voltB:'0'},{timeA:''},{freqC:'301'},
    {freqA:'0.1'},{freqA:'0.1',basis:'DL/T 596-2021'},{freqA:'0.1',basis:'专项方案',reviewReason:''}])
    expect(patch(ac,v),false);
  expect(patch(ac,{freqA:'0.1',basis:'模拟专项依据'}),true);
  for(const due of ['','2026-04-19','2027-02-29'])
    expect({...ac,tools:[{...ac.tools[0],due}]},false);
  const ir=sample('moa','ir',{irMinA:'1000',irMinB:'1000',irMinC:'1000'});
  assert(!hasTestData(active(ir)[0],ir.v));
  expect(ir,false);
  expect(patch(ir,{bodyA:'1200'}),false);
  expect(patch(ir,{bodyA:'1200',moaPhases:'A'}),true);
  expect(patch(ir,{bodyA:'1200',moaPhases:'A',bodyB:'1200'}),false);
  const measured=patch(ir,{bodyA:'1000',bodyB:'1200',bodyC:'1200'});
  expect(measured,true);
  expect(patch(measured,{bodyA:'999'}),false);
  expect({...patch(measured,{minUA:'25',refUA:'27'}),on:['ir','hv']},false);
  const ct=sample('ct','ratio',{count:'1',ratio1:'200/1',actual0_0:'200',actual1_0:'200',actual2_0:'200'});
  expect(ct,true);
  for(const v of [{actual0_0:'20'},{actual1_0:'-20'},{actual1_0:'2000'},{out2_0:'1'},
    {actual2_0:'',in2_0:'20',out2_0:'1'},{actual0_1:'320'}])expect(patch(ct,v),false);
  expect(patch(ct,{actual2_0:'',in2_0:'20',out2_0:'0.1'}),true);
  assert.equal(nominalRatio('10 kV/100 V','pt'),100);
  assert.equal(nominalRatio('200/5 A','ct'),40);
  assert.equal(nominalRatio('10/√3 / 0.1/√3','pt'),null);
  assert(structuralConflict(patch(ct,{count:'2',actual0_1:'320'}),{count:'1'}));
  const tr=sample('tr','dc',{connection:'Dyn11',tap:'Ⅰ,Ⅱ,Ⅲ'});
  const key=active(tr)[0].rows[0][3];
  tr.v[key]='13.2467';
  assert(structuralConflict(tr,{tap:'Ⅱ,Ⅲ'}));
  assert(structuralConflict(tr,{connection:'Yyn0'}));
  assert.equal(structuralConflict(tr,{tap:'Ⅰ,Ⅱ,Ⅲ,Ⅳ'}),'');
  assert(unmappedReadings(patch(tr,{tap:'Ⅱ'})).includes(key));
  console.log('PASS',checks,'sign-off cases, ratio parsing and structural guards');
}
