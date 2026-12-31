// Exercise the same catalog, plans and signing rules as the offline app.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=['checks','catalog','templates','rules','report','capture','workspace']
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
vm.runInNewContext(source+'\n('+run.toString()+')()', {assert,console,localDate:()=> '2026-04-20',uid:()=> 'mock'});
function run(){
  const sample=(type,id,v={})=>{
    const r=fresh(type);
    r.on=id.split(' ');
    Object.assign(r.v,{unit:'模拟站',location:'测试间隔',tester:'模拟试验',system:'10',count:'1',megger:'2500',
      review:'模拟复核',reviewDate:r.v.date,reviewReason:'人工确认'},v);
    r.tools=[{tool:'模拟仪器',number:'T',due:r.v.date}];
    return r;
  };
  function canSign(r,want){
    const blocks=passBlockers(r);
    assert.equal(!blocks.length,want,JSON.stringify([r.type,r.on,r.v,blocks]));
    assert.equal(r.v.verdict,'待复核');
  }
  const words={
    pass:['通过（无击穿）','合格(无异常)','耐压1min，无击穿','42kV，1min，通过','42kV、1min无击穿',
      '正常，','1min无击穿，','运行正常，无异常','４２ｋＶ，１ｍｉｎ，通过（无击穿）、',
      '无放电','未见局部放电','未发生放电','未出现沿面放电','1min无击穿','42kV 1min无击穿','耐压1min无闪络无击穿','通过，无异常','合格，未见异常',
      '未发生击穿，通过','无异常，合格','耐压通过，无击穿','无击穿、闪络及放电','无异常和损坏','未出现闪络，未见异常','４２ｋＶ １分钟未发生击穿'],
    fail:['通过（发生击穿）','无击穿，但局部有闪络','无异常，局部放电','无击穿，异常放电','击穿','发生击穿','通过但局部有闪络','局部放电异常','不合格','未通过','无异常，但发生击穿','无闪络，发生放电','未发生击穿，局部有损坏','不合格，无异常'],
    pending:['通过（待复核）','42kV，1min，未试验，','未试验','待复核','未试验，无异常','通过，待复核'],
    unknown:['42kV，1min，','耐压1min、42kV','通过（无击穿','42kV，无法判断','放电','1min','42kV','不确定','大概无异常']
  };
  for(const [state,values] of Object.entries(words))for(const value of values){
    assert.equal(outcome(value),state,value);
    const r=sample('ct','freq',{testUA:'42',resultA:value,reviewReason:''});
    canSign(r,state==='pass');
  }
  const discharge={
    pass:['放电正常','充放电正常','自放电正常','放电合格','放电正常，无异常','无异常，放电正常','无放电','未见局部放电'],
    fail:['局部放电','局放异常','沿面放电','火花放电','电晕放电','异常放电','放电异常','放电失败','未放电',
      '放电正常，但局部放电','充放电正常（放电失败）','自放电异常','放电未通过','无异常，未放电']
  };
  for(const type of ['battery','storage']){
    const r=sample(type,'monitor');
    const key=active(r)[0].rows.find(row=>row[0]==='放电').at(-1);
    for(const [state,values] of Object.entries(discharge))for(const value of values){
      r.v[key]=value;
      assert.equal(outcome(value),state,value);
      assert.equal(inspect(r).warnings.some(item=>item.key===key),state==='fail',type+' '+value);
      canSign(r,state==='pass');
    }
  }
  console.log('PASS discharge results on battery and storage, compound conclusions and conditions');
  for(const text of ['10/100V','10kV/100','10/√3 / 0.1/√3','10/√3:0.1/√3','10/√3/0.1/3']){
    assert.equal(nominalRatio(text,'pt'),null);
    const r=sample('pt','ratio',{count:'3',ratio1:text,ratio2:text,ratio3:text,reviewReason:''});
    for(const row of active(r)[0].rows)r.v[row[4]]='100';
    const a=inspect(r);
    assert.equal(a.warnings.length,0);
    assert.equal(a.items.filter(x=>x.level==='review').length,1);
    canSign(r,false);r.v.reviewReason='人工核对铭牌';canSign(r,true);
  }
  for(const text of ['10/0.1','10kV/100V','10kV/0.1kV'])assert.equal(nominalRatio(text,'pt'),100);
  assert.equal(nominalRatio('200/5A','ct'),40);
  for(const [type,id,keys,base] of [
    ['ct','w',['w0testU','w0f','w0t'],{w0u:'42',w0A0:'3000',medium:'浇注式'}],
    ['pt','w',['w0u','w0f','w0t'],{w0A0:'3000'}],
    ['box','w',['w0u','w0f','w0t'],{w0A0:'3000'}],
    ['tr','withstand',['withstand0_3','withstand0_4','withstand0_5'],{connection:'Dyn11',withstand0_0:'3000',withstand0_2:'42'}]
  ]){
    const r=sample(type,id,base);
    canSign(r,true);
    for(const key of keys){
      r.v[key]='1';canSign(r,false);delete r.v[key];
    }
    keys.forEach((k,i)=>r.v[k]=['４２','５０','１'][i]);
    canSign(r,true);
    for(const key of keys)for(const bad of ['','0','-5','/','OL']){
      const t={...r,v:{...r.v,[key]:bad}};
      canSign(t,false);
      assert(inspect(t).byKey[key]);
    }
  }
  const ctRow=active(sample('ct','w'))[0].rows[0];
  assert.equal(ctRow[4],'w0A0');
  assert.equal(ctRow[10],'w0testU');
  const cable=sample('cable','ac',{rating:'8.7/10',insType:'橡塑',voltA:'１４．８',freqA:'50',timeA:'60'});
  assert.equal(inspect(cable).items.filter(x=>x.text.includes('分辨率')).length,1);
  for(const type of ['ct','pt']){
    const r=sample(type,'w',{count:'3',secondaryMegger:'1000',w0A0:'3000',medium:'浇注式',ptMedium:'电磁式（固态绝缘）',reviewReason:''});
    for(const row of active(r)[0].rows.slice(1))for(const key of row.slice(4,10))r.v[key]='1500';
    const a=inspect(r);
    assert.equal(a.items.filter(x=>x.level==='review'&&x.text.includes('1000 V')).length,1);
    assert(a.requirements.w0A0&&!a.requirements.w1B1);
    assert.equal(a.byKey.w3C1.level,'review');
    canSign(r,false);
  }
  console.log('PASS Chinese outcomes, PT units, winding tests, full-width resolution and meter notices');
  for(const type of ['ct','pt'])for(const scope of ['ABC','AC','AB','BC','A','B','C']){
    const r=sample(type,'ratio',{count:'2',ctptPhases:scope,ratio1:'100/1',ratio2:'200/1',reviewReason:''});
    for(const [i,c] of ABC.entries()){
      if(scope.includes(c)){
        r.v['no'+c]='T-'+c;
        r.v['actual'+i+'_0']='100';
        r.v['in'+i+'_1']='20';
        r.v['out'+i+'_1']='0.1';
      }else r.v['actual'+i+'_0']='/';
    }
    const g=active(r)[0];
    assert.equal(fieldPoints(g).length,scope.length*2);
    for(const [i,j] of fieldPoints(g))assert(scope.includes(g.rows[i][0][0]) && j===4);
    assert.equal(trialProgress(r).total,scope.length*3);
    assert.equal(trialProgress(r).done,trialProgress(r).total);
    assert(!reportChecks(r).some(item=>item.text.includes('相出厂编号')));
    canSign(r,true);
    const missing=ABC.findIndex(c=>!scope.includes(c));
    if(missing>=0){
      r.v['actual'+missing+'_0']='100';
      canSign(r,false);
      assert(inspect(r).required.some(x=>x.includes('试验相别')));
    }
    const w=sample(type,'w',{ctptPhases:scope});
    const wg=active(w)[0];
    for(const period of fieldPeriods(wg)){
      const points=fieldPoints(wg,period);
      assert.equal(points.length,scope.length*2);
      for(const [,j] of points)assert(scope.includes(wg.heads[j][0]));
    }
    assert.equal(measurementPlan(w,wg).length,scope.length*2);
  }
  const abc=sample('ct','ratio',{actual0_0:'100',actual2_0:'100',ratio1:'100/1'});
  canSign(abc,false);
  const ac=sample('ct','w',{ctptPhases:'AC',w0A0:'3000',w0B1:'1000'});
  canSign(ac,false);
  assert.equal(trialProgress(ac).total,4);
  for(const scope of ['A','AC']){
    const r=sample('moa','ir hv counter',{moaPhases:scope,moatype:'无串联间隙'});
    for(const c of scope)Object.assign(r.v,{['body'+c]:'3000',['u1'+c]:'28',['leak'+c]:'10',['ok'+c]:'正常'});
    const progress=trialProgress(r);
    assert.equal(progress.done,4*scope.length);
    assert.equal(progress.total,progress.done);
    assert(!reportChecks(r).some(x=>x.text.includes('放电计数器动作检查 · 缺')));
    canSign(r,true);
    for(const p of ['old','times','new','ok','meter']){
      r.v[p+'B']='1';canSign(r,false);delete r.v[p+'B'];
    }
  }
  const tr=sample('tr','dc',{connection:'其他',windings:'D,yn',tap:'Ⅰ'});
  const key=active(tr)[0].rows[3][3];
  tr.v[key]='2.06';
  assert.equal(structuralConflict(tr,{windings:'D,yn,yn'}),'');
  assert(structuralConflict(tr,{windings:'D,y'}));
  console.log('PASS seven CT/PT phase scopes, MOA counter progress and custom winding protection');
}
