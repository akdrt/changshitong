// Offline checks for reference projection and team import decisions.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=['checks','catalog','templates','rules','report','capture','readings','handoff']
  .map(n=>fs.readFileSync(n+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+check.toString()+')()', {assert,console,uid:()=> 'r1',localDate:()=>'2026-04-12'});
function check(){
  let cells=0;
  for(const type of ['ct','pt'])for(let n=1;n<=5;n++){
    const r=fresh(type);
    r.on=['ratio'];r.v.count=String(n);
    for(let i=1;i<=n;i++)r.v['ratio'+i]=type==='ct'?i+'00/5':i+'0/0.1';
    const g=active(r)[0],initial=inspect(r);
    assert(!series(r).some(part=>part.name===g.title));
    assert(!blankReadings(g).includes('额定变比'));
    for(let phase=0;phase<3;phase++)for(let i=0;i<n;i++){
      const row=g.rows[phase*n+i];
      assert.equal(initial.calc[row[1]],r.v['ratio'+(i+1)]);
      assert(!numericTarget(g,row,1));
      assert.equal(defaultColumn(g,row,r.v),4);
      cells++;
    }
    r.v.in0_0='30';r.v.out0_0='0.5';
    const part=()=>series(r).find(s=>s.name===g.title);
    assert.equal(part().rows.length,1);
    assert.equal(part().rows[0].at(-1),'60');
    r.v.ratio1='300/5';
    assert.equal(part().rows[0][1],'300/5');
    r.v.ref0_0='200/5';
    assert.equal(part().rows[0][1],'200/5');
    assert.equal(inspect(r).byKey['=ref0_0'].level,'review');
    r.v.actual0_0='61';
    assert.equal(inspect(r).byKey.actual0_0.level,'review');
    r.v.out0_0='0';
    assert.equal(inspect(r).calc.actual0_0,undefined);
    assert.equal(inspect(r).byKey.out0_0.level,'review');
  }
  console.log('PASS',cells,'three-phase CT/PT nameplate values, 1–5 windings, legacy, direct and calculated readings');
  const a=fresh('ct');
  Object.assign(a.v,{unit:'示例站',code:'CT-1',location:'一号柜',tester:'张工',w0A0:'2500'});
  const packet=(records,project='X')=>({records,meta:{project},file:'test.json'});
  const copy=JSON.parse(JSON.stringify(a));copy.id='r2';
  let plan=handoffPlan([packet([copy])],[a],new Set([a.id]),'X');
  assert.equal(plan.repeats,1);assert.equal(plan.batch.length,1);
  copy.v.w0A0='2400';
  plan=handoffPlan([packet([a]),packet([copy])],[],new Set(),'X');
  assert.equal(plan.batch.length,2);
  assert(plan.batch.every(e=>e.matches.size===1 && !e.pick));
  copy.v.unit='二号站';
  plan=handoffPlan([packet([copy])],[a],new Set([a.id]),'X');
  assert(plan.mixed && !plan.batch[0].pick);
  assert(!handoffPlan([packet([copy],'Y')],[],new Set(),'X').batch[0].pick);
  assert(handoffPlan([packet([a])],[],new Set(),'X').batch[0].pick);
  console.log('PASS exact-copy detection, two incoming versions, mixed project/site safeguards');
}
