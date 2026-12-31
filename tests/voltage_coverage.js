// Keep nameplate voltage, system voltage and applied test voltage independent.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=['checks','catalog','templates','rules','report'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n');
vm.runInNewContext(src+'\n('+run.toString()+')()', {assert,console,uid:()=> 'test',localDate:()=> '2026-05-18'});
function run(){
  const sample=(type,group,v)=>{
    const r=fresh(type);
    r.on=[group];
    Object.assign(r.v,{unit:'模拟站',location:'测试间隔',tester:'试验员',review:'复核员',reviewDate:r.v.date,
      nature:'预防性试验',insType:'橡塑',megger:'1000'},v);
    r.tools=[{tool:'试验仪器',number:'T01',due:r.v.date}];
    return r;
  };
  for(const system of ['0.4','0.69','0.8','1']){
    for(const rating of ['0.6/1 kV','０．６／１']){
      const r=sample('cable','main',{system,rating,preA:'500',postC:'650'});
      const a=inspect(r);
      assert.equal(a.byKey.preA.level,'review');
      assert.equal(a.byKey.postC.level,'review');
      assert(!a.warnings.length && !a.requirements.preA && !a.requirements.postC);
      assert(a.voltageNotes.some(s=>s.includes('低压电缆')));
      assert(!a.items.some(x=>x.text.includes('电缆铭牌 U 为')));
      assert(passBlockers(r).some(x=>x.includes('复核依据')));
      r.v.reviewReason='人工核实适用依据及条件';
      assert(!passBlockers(r).length);
      assert.equal(r.v.verdict,'待复核');
      r.v.postC='0';
      assert.equal(inspect(r).byKey.postC.level,'warn');
    }
  }
  for(const system of ['3','6','10','20','35']){
    const r=sample('cable','main',{system,preA:'999',postC:'1000'});
    assert.equal(inspect(r).byKey.preA.level,'warn');
    assert.equal(inspect(r).byKey.postC.level,'ok');
  }
  for(const system of ['66','110','220','330','500','750']){
    const r=sample('cable','main',{system,preA:'999'});
    assert.equal(inspect(r).byKey.preA.level,'review');
    assert(!inspect(r).requirements.preA);
  }
  for(const [system,rating,gb,dl] of [['6','6/10',12,10.2],['10','8.7/15',17.4,14.79],['20','18/30',36,30.6]]){
    for(const [nature,volts] of [['交接试验',gb],['预防性试验',dl]]){
      const r=sample('cable','ac',{system,nature,rating});
      for(const c of ABC)for(const [key,value] of Object.entries({volt:String(volts),freq:'50',time:'60',result:'通过'}))
        r.v[key+c]=value;
      const a=inspect(r);
      assert.equal(a.byKey.rating.level,'review');
      assert.equal(a.byKey.voltA.level,'ok');
      assert.equal(a.requirements.voltA[0],volts+' kV');
      assert(!a.required.some(s=>s.includes('匹配关系')));
      assert(passBlockers(r).some(s=>s.includes('复核依据')));
      r.v.reviewReason='人工核实选型和接地方式';
      assert(!passBlockers(r).length);
      r.v.freqA='301';
      assert.equal(inspect(r).byKey.freqA.level,'warn');
      r.v.freqA='0.1';
      assert(!inspect(r).requirements.voltA && inspect(r).required.some(x=>x.includes('依据')));
      r.v.freqA='50';r.v.rating='26/35';
      assert(!inspect(r).requirements.voltA && inspect(r).required.some(x=>x.includes('匹配关系')));
    }
  }
  const one=sample('cable','ac',{system:'1',rating:'0.6/1',freqA:'301',voltA:'1.2',timeA:'15',nature:'交接试验'});
  assert.equal(inspect(one).byKey.freqA.level,'warn');
  assert.equal(inspect(one).requirements.voltA[0],'1.2 kV');
  let checks=0;
  for(const [system,highest,ct,pt] of [
    [35,40.5,2.5,3],[66,72.5,.8,2.5],[110,126,.8,2.5],[220,252,.6,2.5],
    [330,363,.5,null],[500,550,.5,null],[750,800,.5,null]
  ])for(const kv of [system,highest])for(const [type,max] of [['ct',ct],['pt',pt]]){
    const r=sample(type,'loss',{system:String(system),kv:kv+' kV',nature:'交接试验',medium:'油浸式',
      ptMedium:'电磁式（油浸）',lossTemp:'20',lossVoltage:'10'});
    for(const delta of [-.001,0,.001]){
      r.v.tanA=String((max??1)+delta);
      const a=inspect(r);
      assert.equal(a.byKey.tanA.level,max===null?'review':delta>0?'warn':'ok',type+' '+kv);
      assert.equal(a.requirements.tanA?.[0],max===null?undefined:'≤'+max+'%');
      checks++;
    }
    for(const patch of [{kv:''},{kv:'250'},{lossTemp:'21'},{lossVoltage:'5'},{nature:'预防性试验'},
      {medium:'浇注式',ptMedium:'电磁式（固态绝缘）'},{system:'800'}]){
      const a=inspect({...r,v:{...r.v,...patch}});
      assert(!a.requirements.tanA);
    }
  }
  for(const word of ['通过（局部有放电）','有局部放电','存在放电','伴随放电','放电声','无异常，放电声','不存在放电，但局部有闪络','未见放电声，存在放电']){
    assert.equal(outcome(word),'fail');
    const r=sample('battery','monitor',{monitor3_2:word});
    assert.equal(inspect(r).byKey.monitor3_2.level,'warn');
  }
  for(const word of ['放电正常','未见局部放电','无放电声','未见局部有放电','不存在放电','未见有局部放电','未伴随放电'])assert.equal(outcome(word),'pass');
  console.log('PASS 0.4–750 kV cable checks, '+checks+' CT/PT loss thresholds and ordinary discharge result fields');
}
