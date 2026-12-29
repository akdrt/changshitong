const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const code=['checks','catalog','templates','rules','report','readings']
  .map(f=>fs.readFileSync(f+'.js','utf8')).join('\n');
vm.runInNewContext(code+String.raw`
const uid=()=>1,localDate=()=>'2026-01-01';
const ir=fresh('moa');
ir.on=['ir'];
const irTable=active(ir)[0];
const symbols=mapTable(irTable,[[irTable.heads[0],...irTable.heads.slice(1)],[irTable.rows[0][0],'∞','OL','超量程']],ir.v);
Object.assign(ir.v,Object.fromEntries(symbols.changes));
assert.equal(ir.v.bodyA,'∞');
assert.equal(ir.v.bodyB,'OL');
assert.equal(ir.v.bodyC,'超量程');
assert.ok(inspect(ir).required.length);
let count=0;
for (const type of Object.keys(kinds)) {
  const r=fresh(type);
  r.v.connection='Dyn11n11';
  r.on=groups(r).map(g=>g.id);
  for(const group of active(r)){
    if(!group.rows.length)continue;
    const blank=parseReadings(blankReadings(group));
    const names=group.rows[0].map((key,j)=>j&&!key.startsWith('=')?key:'').filter(Boolean);
    if(!names.length)continue;
    for(let i=1;i<blank.length;i++) if(blank[i].length>1){
      blank[i]=blank[i].map((s,j)=>j?String(1000*i+j):s);
    }
    const mapped=mapTable(group,blank,r.v);
    assert.equal(mapped.changes.length,group.rows.reduce((n,r)=>n+r.slice(1).filter(k=>!k.startsWith('=')).length,0),type+' '+group.id);
    assert(mapped.changes.every(([key])=>!key.startsWith('=')));
    count++;
  }
}
console.log('PASS round trips for',count,'device and test combinations across',Object.keys(kinds).length,'categories');
for (const [raw,a,b,y] of [['0.0012','Ω','mΩ','1.2'],['-0.020','V','mV','-20'],['>1.01','GΩ','MΩ','>1010'],['3.8e-5','Ω','μΩ','38'],['4.20V','','V','4.20'],['0','mΩ','Ω','0.000']])assert.equal(convertValue(raw,a,b),y);
for (const v of ['1mΩ','1e300','OL','NaN','5V','1,000','=1+1','0.0.1'])assert.throws(()=>convertValue(v,'Ω','mΩ'));
assert.throws(()=>parseReadings('"abc'));
assert.equal(parseReadings('a;b;c\r\n"one;two";"A""B";"two\nlines"')[1][1],'A"B');
const cb=fresh('acb');cb.on=['acbR'];
const g=active(cb)[0];
const grid=[['极别','实测 (Ω)','厂家上限 (μΩ)'],['B','0.000055','50'],['A','0.00004','50']];
const mapped=mapTable(g,grid,cb.v);
Object.assign(cb.v,Object.fromEntries(mapped.changes));
assert.equal(inspect(cb).warnings.length,1);
assert.equal(cb.v[g.rows[0][3]],'40');
for(const invalid of [
 [...grid,grid[1]],[grid[0],['C','0.5','50'],['X','1','50']],
 [['极别','实测 (MΩ)','实测 (μΩ)'],['A','1','5']],
 [['极别','实测 (kV)'],['B','1']],
 [['极别','实测'],['C','20']],
 [grid[0],['C','0.2','50','40']]
]) assert.throws(()=>mapTable(g,invalid,cb.v));
assert.throws(()=>instrumentPlan([['1.2','2.4']],false));
assert.throws(()=>instrumentPlan([['3','4','5']],true));
console.log('PASS unit conversions, numeric syntax, duplicate rows, invalid units, quotes, manual profile and limits');
`,{assert,console});
