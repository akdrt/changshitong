// Regressions from the 3.0.2 Android / offline sign-off audit.
const fs=require('fs'), vm=require('vm'), assert=require('node:assert/strict');
const src=['checks','catalog','templates','rules','report'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+run.toString()+')()', {assert,console,localDate:()=> '2026-04-20',uid:()=> 'mock'});
function run(){
  let checks=0;
  function sample(type,project,values){
    const r=fresh(type);
    r.on=[project];
    Object.assign(r.v,{unit:'模拟站',location:'测试间隔',tester:'模拟试验',system:'10',basis:'模拟专项依据',
      review:'模拟复核',reviewDate:r.v.date,reviewReason:'人工确认',verdict:'合格'},values);
    r.tools=[{tool:'模拟仪器',number:'T1',due:r.v.date}];
    return r;
  }
  function expect(r,ok,key,level){
    const a=inspect(r), blocks=passBlockers(r,a);
    assert.equal(!blocks.length,ok,JSON.stringify([r.type,r.on,key,r.v[key],blocks]));
    if(level)assert.equal(a.byKey[key]?.level,level,JSON.stringify([key,r.v[key],a.byKey[key]]));
    checks++;
  }
  const bad=['不满足要求','未合格','试验失败','绝缘损坏','拒动','不成功','未通过','发生击穿','不满足标准','无击穿，但有闪络'];
  const pending=['未试验','待复核','未完成','未做','不详','/','','　／　'];
  for(const [type,group,key,data] of [
    ['ct','freq','resultA',{testUA:'22'}],
    ['cable','sheath','coverOkB',{coverUB:'10',coverTB:'1'}],
    ['cap','basic','acOkC',{acUC:'21',acFC:'50',acTC:'1'}],
    ['rmu','ringIR','x_ringIR_2_5',{x_ringIR_2_3:'42',x_ringIR_2_4:'60'}],
    ...['vcb','sf','iso','load','gis','fuse'].map(type=>[type,'break','break3_4',{break3_2:'32',break3_3:'1'}])
  ]){
    const r=sample(type,group,data);
    for(const value of [...bad,...pending,'通过','未发生击穿','无击穿、无闪络','PASS']){
      r.v[key]=value;
      expect(r,!bad.includes(value)&&!pending.includes(value),key,bad.includes(value)?'warn':pending.includes(value)?'review':undefined);
    }
    r.v[key]='通过';
    r.v[Object.keys(data)[0]]='0';
    expect(r,false,key);
  }
  // Insulation-only records and unused positions must stay independent of a withstand test.
  expect(sample('vcb','break',{break0_0:'2000',break0_1:'2100'}),true);
  expect(sample('cable','sheath',{sheathB:'2000'}),true);
  expect(sample('ct','freq',{resultA:'通过'}),false);
  expect(sample('ct','freq',{testUA:'22',resultA:'通过',testUB:'22'}),false);
  for(const [type,project,key] of [['moa','counter','okA'],['ct','visual','visual0_0'],['cable','phase','matchB'],
    ['vcb','secondary','check1'],['relay','logic','logic0_4'],['rmu','ringCheck','x_ringCheck_0_0']]){
    for(const value of bad)expect(sample(type,project,{[key]:value}),false,key,'warn');
    for(const value of ['未试验','待复核'])expect(sample(type,project,{[key]:value}),false,key,'review');
  }
  expect(sample('ct','visual',{visual0_0:'正常',visual0_1:'上次不满足要求，本次已复测'}),true);
  for(const [system,megger,low,min] of [['10','2500','９９９','１０００'],['35','2500','９９９','１０００'],['１１０','５０００','２４９９','２５００']]){
    for(const bodyA of [low,low+'．９９','＜'+min,'＜＝'+low,'≤'+low,'－１']){
      const r=sample('moa','ir',{system,nature:'交接试验',megger,moaPhases:'A',bodyA});
      expect(r,false,'bodyA','warn');
      assert.equal(r.v.bodyA,bodyA);
    }
    for(const bodyA of [min,'＞＝'+min,'≥'+min,'＞'+min]){
      expect(sample('moa','ir',{system,nature:'交接试验',megger,moaPhases:'A',bodyA,reviewReason:''}),true,'bodyA','ok');
    }
  }
  expect(sample('moa','ir',{moaPhases:'A',bodyA:'９９９',irMinA:'１０００'}),false,'bodyA','warn');
  expect(sample('moa','hv',{nature:'交接试验',moatype:'无串联间隙',moaPhases:'A',u1A:'４１．８',leakA:'５０．０１'}),false,'leakA','warn');
  assert.equal(numeric('−１．２５'),-1.25);
  for(const val of ['1²','①','２ ５','１．２．３','1e4','＞５'])assert.equal(numeric(val),null);
  for(const [type,project,params,length] of [
    ['battery','battery',{cells:'１２'},12],
    ['pv','stringTest',{branches:'３'},3],
    ['ct','ratio',{count:'1',ratio1:'２００／１',in0_0:'２０',out0_0:'０．１'},3]
  ]){
    const r=sample(type,project,params);
    assert.equal(active(r)[0].rows.length,length);
    if(project==='ratio')assert.equal(inspect(r).calc.actual0_0,'200');
  }
  // Walk the actual catalog, independently of the key naming used by inspect().
  // Check both layouts: a result column and a result row under A/B/C phases.
  let fields=0;
  for(const type of Object.keys(kinds)){
    const r=sample(type,'visual',{connection:'Dyn11',tap:'III'});
    for(const g of groups(r)){
      const keys=g.rows.flatMap(row=>row.slice(1).filter((k,j)=>
        /结果|结论|是否正常|动作情况|一致性/.test(g.heads[j+1]) ||
        /^(结果|动作情况|与电网相位一致性)$/.test(row[0])));
      if(!keys.length)continue;
      r.on=[g.id];
      for(const value of ['不满足要求','待复核']){
        for(const key of keys)r.v[key]=value;
        const result=inspect(r);
        for(const key of keys)assert.equal(result.byKey[key]?.level,value==='待复核'?'review':'warn',type+'/'+g.id+'/'+key);
        assert(passBlockers(r,result).length);
      }
      for(const key of keys)delete r.v[key];
      fields+=keys.length;
    }
  }
  assert(fields>0);
  console.log('PASS',fields,'result fields across',Object.keys(kinds).length,'templates scanned');
  console.log('PASS',checks,'outcome, partial withstand and numeric checks');
}
