const vm = require('vm'),
  fs = require('fs'),
  assert = require('assert/strict');
const files = ['checks', 'catalog', 'templates', 'rules', 'report'];
const code = files.map((n) => fs.readFileSync(n + '.js', 'utf8')).join('\n');
vm.runInNewContext(
  code +
    `
function localDate(){return '2026-01-01'}
function uid(){return 'id'}
const categories=Object.values(familyOf).flatMap(s=>s.split(' '));
assert.deepEqual(categories.slice().sort(),Object.keys(kinds).sort());
const fields=new Map();
let combinations=0;
for(const k of categories){
 const r=fresh(k);r.v.connection='Dyn11n11';
 const all=groups(r);
 for(const key of plate(r))assert(labels[key],key);
 for(const g of all)if(g.extended){
  assert(g.rows.length,k+' '+g.id);
  assert(!g.heads.some(h=>!h),g.id)
  const keys=g.rows.flatMap(a=>a.slice(1));
  assert.equal(new Set(keys).size,keys.length,k+g.id);
  fields.set(g.id,g.title);
  r.on=[g.id];r.v[g.rows[0][1]]='1';
  if(g.id==='sectionU'){
    assert(!series(r).some(x=>x.name===g.title)); // A baseline alone is not a reading.
    r.v[g.rows[0][2]]='25';
  }
  assert(series(r).some(x=>x.name===(g.id==='ringIR'?'间隔绝缘电阻':g.title)),k+' '+g.id);
  r.on=[];assert(!series(r).some(x=>x.name===(g.id==='ringIR'?'间隔绝缘电阻':g.title)))
 }
 for(const [title,ids] of templateSets[k]||[]){
  combinations++;
  r.on=ids.split(' ');
  assert.equal(active(r).length,r.on.length,k+' '+title);
 }
}
assert.equal(fields.size,113);assert.equal(combinations,43);
function check(type,id,input,output,warn=false){
 const r=fresh(type);r.v.connection='Dyn11n11';r.on=[id];
 const g=active(r)[0],keys=g.rows[0].slice(1);
 input.forEach((x,j)=>{if(x!=null)r.v[keys[j]]=String(x)});
 const result=inspect(r);
 for(const [j,x] of Object.entries(output))assert.equal(result.calc[keys[j]],x==null?undefined:String(x),id+' #'+j);
 assert.equal(result.warnings.length>0,warn,id)
}
check('oilTest','oilBreak',[45,46,44,44,46,45],{6:45});
check('oilTest','oilBreak',[45,46,44,44,46],{6:null});
check('oilTest','oilGas',[90,1,2,3,4],{5:10});
check('tr','pairIR',[2500,400,800,1600],{4:2});
check('tr','tapVolt',[100,5,20],{3:20,4:0});
check('tr','tapVolt',[100,0,20],{3:null});
check('gen','rotPI',[16,600,1200,1800],{4:1.5});
check('cvt','divider',[1,500,510],{3:2});
check('moa','sectionU',[25,24],{2:-4,3:18});
check('battery','capacityRun',[12,8,120],{3:96,4:80});
check('storage','packState',[3.53,3.51,null,26,23],{2:20,5:3});
check('storage','packState',[3.5,3.6],{2:-100},true);
check('combiner','pvCurve',[830,46,900,11,800,10],{6:8000});
check('thermal','infrared',['端子',209,50.5,32.5],{4:18});
check('acb','acbR',[100,43,51,50],{},true);
console.log('PASS',fields.size,'unique new forms,',combinations,'combinations, 15 calculation/boundary scenarios');
`,
  { assert, console },
);
