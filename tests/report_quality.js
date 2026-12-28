const fs = require('fs'), assert = require('assert/strict'), vm = require('vm');
const code = ['checks','catalog','templates','rules','report'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n');
vm.runInNewContext(code+'\n('+test.toString()+')()', {assert,console});
function test(){
  function sample(type,ids,values={}){
    return {type,on:ids.split(' '),v:{nature:'预防性试验',...values},tools:[],extra:[]};
  }
  for(const nature of ['预防性试验','交接试验']){
    for(const connection of ['Dy11','Dyn11','Dyn11n11','Dyn11yn11','YNd11']){
      const r=sample('tr','dc',{nature,connection,metal:'铜',tempF:'24',tempR:'20',tempP:'26',tap:'Ⅰ,Ⅱ,Ⅲ',kva:'1000',cooltype:'干式'});
      const dc=active(r)[0];
      for(const row of dc.rows){
        r.v[row[1]]='680.11';
        r.v[row[2]]='675.55';
      }
      assert(!series(r).some(s=>s.name===dc.title));
      for(const [i,value] of ['648.6','648.7','648.8'].entries()) r.v[dc.rows[i+6][3]]=value;
      assert(inspect(r).calc[dc.rows[6][5]]);
      for(const factory of ['1','0']) for(const previous of ['1','0']){
        Object.assign(r.v,{omit_factory:factory,omit_previous:previous});
        const report=series(r), result=report.find(s=>s.name===dc.title);
        assert.equal(result.rows.length,1);
        assert.equal(result.rows[0][0],'高压侧 Ⅲ');
        assert.equal(result.rows[0][2],'648.6');
        assert.equal(result.rows[0][7],'0.031');
        assert(!/680\.11|675\.55|折算|偏差|参考温度|Ⅰ,Ⅱ/.test(JSON.stringify(report)));
      }
      assert.equal(r.v[dc.rows[6][2]],'675.55');
      delete r.v[dc.rows[7][3]];
      const partial=series(r).find(s=>s.name===dc.title);
      assert.equal(partial.rows[0][4],'');
      assert.equal(partial.rows[0][6],'648.8');
      assert(!partial.heads.includes('相间差 (%)'));
    }
  }
  const b=sample('battery','discharge capacityRun',{cells:'9',capacity:'120 Ah',x_discharge_0_3:'13',x_capacityRun_0_0:'12',x_capacityRun_0_1:'8',x_capacityRun_0_2:'120'});
  assert(inspect(b).warnings.some(w=>w.key==='x_discharge_0_3'));
  assert(inspect(b).issues.some(s=>s.includes('终止条件')));
  assert.equal(inspect(b).calc['=x_capacityRun_0_3'],'96');
  assert.equal(inspect(b).calc['=x_capacityRun_0_4'],'80');
  Object.assign(b.v,{cells:'110',x_capacityRun_0_5:'8h',x_capacityRun_0_6:'定时'});
  assert.equal(inspect(b).issues.length,0);
  const pv=sample('combiner','pvCurve',{branches:'3',x_pvCurve_0_4:'725',x_pvCurve_0_5:'9.3',x_pvCurve_1_4:'730'});
  assert(inspect(pv).issues.some(s=>s.includes('2/3')));
  pv.v.branches='1';
  assert(inspect(pv).warnings.length);
  const cvt=sample('cvt','divider',{x_divider_0_1:'5010',x_divider_0_2:'5000'});
  assert.equal(inspect(cvt).calc['=x_divider_0_3'],'-0.1996');
  cvt.v.x_divider_0_1='0';
  assert(!inspect(cvt).calc['=x_divider_0_3'] && inspect(cvt).issues.length);
  const ir=sample('thermal','infrared',{x_infrared_0_2:'46',x_infrared_0_3:'47'});
  assert(inspect(ir).issues.some(s=>s.includes('-1')));
  const t=sample('tr','oilBreak',{location:'1号箱变',cooltype:'干式',x_oilBreak_0_0:'51'});
  assert(inspect(t).warnings.length);
  const oil=sample('oilTest','oilBreak',{host:'1 号箱变',x_oilBreak_1_0:'51'});
  [51,49,49,50,50,50].forEach((x,i)=>oil.v['x_oilBreak_0_'+i]=String(x));
  assert.equal(inspect(oil).calc['=x_oilBreak_0_6'],'49.83333');
  assert(inspect(oil).issues.some(s=>s.includes('样品编号')));
  t.tools=[{tool:'绝缘电阻表',number:'M1'}];
  oil.tools=[{tool:'气相色谱仪',number:'M1'}];
  assert.equal(ledgerIssues([t,oil]).length,2);
  console.log('PASS transformer report projections, comparison controls, missing phases, battery, CVT, PV, thermal, oil and instrument reconciliation');
}
