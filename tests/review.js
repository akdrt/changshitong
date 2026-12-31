const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const code=['checks','catalog','templates','rules','report'].map(k=>fs.readFileSync(k+'.js','utf8')).join('\n');
vm.runInNewContext(code+'\n('+run.toString()+')()', {assert,console});
function run(){
  function record(type,ids,v) {
    return {type,on:ids.split(' '),tools:[{tool:'模拟仪器',number:'T1',due:'2027-01-01'}],extra:[],v:{unit:'站',location:'部位',tester:'测试',date:'2026-04-20',
      nature:'预防性试验',...v}};
  }
  for(const type of ['box','vcb','sf','load','iso','gis','rmu']){
    const r=record(type,'wholeTime timing',{wholeOpen:'45',wholeClose:'70',wholeCloseDiff:'1.2',clA:'70'});
    assert.equal(active(r).length,2);
    assert.equal(inspect(r).byKey.clA.level,'review');
    assert.equal(inspect(r).calc.clDiff,undefined);
    Object.assign(r.v,{clB:'70.2',clC:'71.2'});
    assert.equal(inspect(r).calc.clDiff,'1.2');
    assert.equal(inspect(r).byKey.wholeCloseDiff,undefined);
    r.v.wholeCloseDiff='1.1';
    assert.equal(inspect(r).byKey.wholeCloseDiff.level,'review');
    r.v.wholeCloseDiff='-1';
    assert.equal(inspect(r).byKey.wholeCloseDiff.level,'warn');
    r.on=['timing'];
    assert.equal(inspect(r).byKey.wholeCloseDiff,undefined);
    assert(!JSON.stringify(series(r)).includes('整机'));
    r.on=['wholeTime'];
    assert.equal(inspect(r).calc.clDiff,undefined);
    assert(!JSON.stringify(series(r)).includes('A相'));
  }
  for(const connection of ['Dyn11','Dy11','Dyn11yn11','YNd11']){
    const tr=record('tr','dc',{connection,tap:'Ⅰ,Ⅴ'});
    const initial=active(tr)[0].rows;
    for(const [i,row] of initial.entries()) for(const [j,key] of row.slice(1,4).entries())
      tr.v[key]=String(100*(j+1)+i);
    const old=JSON.stringify(inspect(tr).calc);
    tr.v.dcOrder='AC';
    active(tr)[0].rows.forEach((row,i)=>{
      const j=row[0].endsWith('-O')||row[0].endsWith('-o')?i:i-i%3+[0,2,1][i%3];
      assert.deepEqual(row.slice(1),initial[j].slice(1));
    });
    assert.equal(JSON.stringify(inspect(tr).calc),old);
    delete tr.v.dcOrder;
    assert.deepEqual(active(tr)[0].rows,initial);
  }
  const signed={review:'审核',reviewDate:'2026-04-22',reviewReason:'已核对仪器量程及接线'};
  const r=record('moa','ir',{...signed,system:'10',nature:'交接试验',moaPhases:'A',bodyA:'∞',megger:'2500'});
  assert(passBlockers(r).length>0);
  r.v.irRange='10000';
  assert.equal(passBlockers(r).length,0);
  assert.equal(inspect(r).byKey.bodyA.level,'review');
  for(const [k,v] of [['bodyA','1'],['irRange','0'],['review','  '],['reviewDate','2026-04-31'],['reviewReason','/']]){
    const test={...r,v:{...r.v,[k]:v}};
    assert(passBlockers(test).length>0);
  }
  const oil=record('oilTest','oilBreak',{...signed,system:'110',basis:'DL/T 596-2021',oilStage:'变压器运行油',oilElectrode:'GB/T 507 平板电极'});
  for(let i=0;i<6;i++){
    oil.v['x_oilBreak_0_'+i]='45';
    assert.equal(!passBlockers(oil).length,i===5);
  }
  for(const key of ['system','oilStage','oilElectrode']){
    const test={...oil,v:{...oil.v,[key]:''}};
    assert(passBlockers(test).length>0);
    assert.equal(inspect(test).calc['=x_oilBreak_0_6'],'45');
  }
  console.log('PASS 7 switch types, 4 winding configurations, sign-off and oil eligibility');
}
