// Independent boundary examples. Run with --json to audit all cases.
const fs = require('fs'), assert = require('assert/strict'), vm = require('vm');
const code = ['checks','catalog','templates','rules','report'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n');
const results = vm.runInNewContext(code+'\n('+test.toString()+')()', {assert});
if(process.argv.includes('--json'))console.log(JSON.stringify(results));
else console.log('PASS',results.length,'voltage thresholds and applicability checks');
function test() {
  const results=[];
  function expect(type,g,gb,v,key,level,title) {
    const r={type,on:[g],v:{nature:gb?'交接试验':'预防性试验',count:'3',...v},tools:[],extra:[]};
    const a=inspect(r), actual=a.byKey[key];
    assert.equal(actual?.level,level,JSON.stringify({v,key,actual,level}));
    const {system,kv,...params}=v;
    results.push([kinds[type],title,r.v.nature,system||'',kv||'',JSON.stringify(params),level,actual.level,actual.text]);
  }
  for(const [system,min] of [['0.4',2],['1',1000],['10',1000],['35',1000],['66',2500],['110',2500],['220',2500],['500',2500],['750',2500]]) {
    for(const d of [-1,0,1]) expect('moa','ir',true,{system,bodyA:String(min+d)},'bodyA',d<0?'warn':'ok','本体绝缘');
  }
  expect('moa','ir',true,{kv:'126',bodyA:'1500'},'bodyA','review','无系统等级');
  expect('moa','ir',true,{system:'1000',bodyA:'9000'},'system','warn','超范围');
  for(const [kv,min] of [['3.6',1200],['12',1200],['24',3000],['40.5',3000],['72.5',6000],['126',6000],['252',6000],['363',10000],['550',10000],['800',10000]]) {
    for(const d of [-1,0,1])expect('iso','rod',true,{kv,rodB:String(min+d)},'rodB',d<0?'warn':'ok','传动杆绝缘');
  }
  for(const kv of ['','17.5','50','300'])expect('load','rod',true,{kv,system:'10',rodB:'5000'},'rodB','review','未匹配额定电压');
  for(const [system,kv,max] of [['10','12',2],['35','40.5',3]]) {
    for(const d of [-.01,0,.01])expect('vcb','timing',true,{system,kv,amps:'1250',bounceA:String(max+d)},'bounceA',d>0?'warn':'ok','触头弹跳');
  }
  expect('vcb','timing',true,{system:'10',kv:'12',amps:'3150',bounceA:'2.5'},'bounceA','review','大电流例外');
  for(const [kv,max] of [['35',2.5],['66',.8],['110',.8],['220',.6],['330',.5],['750',.5]]) {
    for(const d of [-.001,0,.001])expect('ct','loss',true,{kv,medium:'油浸式',lossTemp:'20',lossVoltage:'10',tanB:String(max+d)},'tanB',d>0?'warn':'ok','绕组介损');
  }
  expect('ct','loss',true,{kv:'110',medium:'油浸式',lossTemp:'25',lossVoltage:'10',tanA:'1'},'tanA','review','温度不匹配');
  expect('pt','loss',true,{kv:'110',ptMedium:'电磁式（油浸）',lossTemp:'20',lossVoltage:'10',tanA:'2.51'},'tanA','warn','整体介损');
  for(const [system,run,before,gbMin,wetRun,wetBefore] of [
    ['10',35,40,35,35,20],['35',35,40,35,35,20],['66',40,45,40,35,20],['110',40,45,40,35,20],
    ['220',40,45,40,25,15],['330',50,55,50,15,10],['500',55,65,60,15,10],['750',65,70,70,15,10]]) {
    for(const [gb,oilStage,min,wet] of [[false,'变压器运行油',run,wetRun],[false,'变压器投运前油',before,wetBefore],[true,'变压器投运前油',gbMin,wetBefore]]){
      for(const d of [-.01,0,.01]){
        const v={system,oilStage,oilElectrode:'GB/T 507 平板电极'};
        for(let i=0;i<6;i++)v['x_oilBreak_0_'+i]=String(i?min:min+d);
        expect('oilTest','oilBreak',gb,v,'=x_oilBreak_0_6',d<0?'warn':'ok','击穿均值');
        expect('oilTest','oilLab',gb,{system,oilStage,x_oilLab_1_0:String(wet+d)},'x_oilLab_1_0',d>0?'warn':'ok','油中水分');
      }
    }
  }
  for (const [system,x,level] of [['35',5,'ok'],['110',5.1,'warn'],['220',5,'ok'],['330',1.1,'warn'],['500',1,'ok']])
    expect('oilTest','oilGas',false,{system,oilStage:'变压器运行油',x_oilGas_0_4:String(x)},'x_oilGas_0_4',level,'运行中本体油乙炔注意值');
  const sample=Object.fromEntries(Array.from({length:6},(_,i)=>['x_oilBreak_0_'+i,'45']));
  for(const [system,oilStage,oilElectrode] of [['110','',''],['110','变压器运行油','GB/T 507 平板电极'],['110','变压器投运前油','其他'],['50','变压器投运前油','GB/T 507 平板电极']])
    expect('oilTest','oilBreak',true,{...sample,system,oilStage,oilElectrode},'=x_oilBreak_0_6','review','未匹配油样或电极');
  for(const [system,rating,dl,gb] of [['10','8.7/10',14.79,17.4],['35','26/35',44.2,52],['110','64/110',102.4,128],['220','127/220',172.72,215.9]]){
    const v={system,rating,insType:'挤包橡塑',freqA:'50',timeA:'60'};
    for(const handover of [true,false]){
      expect('cable','ac',handover,{...v,voltA:String(handover?gb:dl)},'voltA','ok','耐压记录对照');
      expect('cable','ac',handover,{...v,voltA:String(handover?dl:gb)},'voltA','review','试验性质交叉核对');
      expect('cable','ac',handover,{...v,voltA:String(gb),freqA:'301'},'freqA','warn','频率越界');
    }
    expect('cable','main',false,{...v,preA:'999'},'preA',+system>35?'review':'warn','主绝缘分段');
  }
  expect('cable','ac',false,{insType:'橡塑',system:'110',rating:'26/35',voltA:'44.2'},'voltA','review','系统与铭牌不符');
  for(const gb of [false,true]) {
    const v={connection:'Dyn11',system:'35',kva:'4000',cooltype:'油浸式',absTemp:'20',absorb0_0:'1000',absorb0_1:'1299'};
    expect('tr','absorb',gb,v,'absorb0_3','warn','吸收比');
    expect('tr','absorb',gb,{...v,absorb0_1:'1300'},'absorb0_3','ok','吸收比边界');
    expect('tr','absorb',gb,{...v,absorb0_1:'3001'},'absorb0_1','review','高绝缘例外');
    expect('tr','absorb',gb,{...v,system:'220',absorb0_1:'1500',absorb0_2:'2249'},'absorb0_4','warn','极化指数');
  }
  return results;
}
