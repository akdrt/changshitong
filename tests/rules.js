const vm = require('vm'),
  fs = require('fs'),
  assert = require('assert/strict');
const code = ['checks', 'catalog', 'templates', 'rules', 'report']
  .map((k) => fs.readFileSync(k + '.js', 'utf8'))
  .join('\n');
vm.runInNewContext(
  code +
    `
const uid=()=>1,localDate=()=>'2026-01-01';
function run(k,v,gb=false){
 const r=fresh(k);Object.assign(r.v,v);if(gb)r.v.nature='交接试验';
 r.on=groups(r).map(g=>g.id);return inspect(r)
}
let total=0;
function check(key,kind,v,gb,level){
 const a=run(kind,v,gb);assert.equal(a.byKey[key]?.level,level,JSON.stringify(a));total++
}
for(const k of Object.keys(kinds)){
 const r=fresh(k);const gs=groups(r);
 assert.equal(new Set(gs.map(g=>g.id)).size,gs.length,k);
 for(const g of gs)for(const row of g.rows)assert.equal(row.length,g.heads.length,g.id);
 assert(r.on.every(id=>gs.find(g=>g.id===id)));
}
for(let i=1;i<=5;i++)for(const k of ['ct','pt']){
 const a=fresh(k);a.v.count=String(i);const g=groups(a);
 assert.equal(g[0].rows.length,i+1);assert.equal(g.find(x=>x.id==='ratio').rows.length,3*i);
 check('w'+i+'A0',k,{count:String(i),['w'+i+'A0']:'999'},true,'warn')
}
for(const [m,level] of [['999','warn'],['1000','ok'],['>1000','ok'],['≥1000','ok'],['<1000','warn'],['＞900','review'],['/ ',undefined],['10G','review']])check('w0A0','ct',{medium:'浇注式',w0A0:m},false,level)
check('w0A0','ct',{medium:'SF₆',w0A0:'10000'},false,'warn');
check('w0A0','ct',{medium:'SF₆',w0A0:'>10000'},false,'ok');
for(const [kv,a] of [[.4,2],[1,1000],[35,1000],[110,2500]]){
 for(const j of [0,-1])check('bodyB','moa',{system:String(kv),bodyB:String(a+j)},true,j?'warn':'ok')
}
for(const [m,ref,l] of [[50,0,'ok'],[51,0,'review'],[65,50,'ok'],[65.1,50,'warn'],[61,30,'warn']])check('leakA','moa',{moatype:'无串联间隙',leakA:String(m),i0A:String(ref)},false,l);
for(const [m,l] of [[21,'ok'],[21.01,'warn'],[19,'ok'],[18.9,'warn']])check('u1A','moa',{moatype:'无串联间隙',u1A:String(m),refUA:'20'},false,l);
check('leakC','moa',{moatype:'无串联间隙',system:'750',leakC:'65'},true,'ok');
check('leakC','moa',{moatype:'无串联间隙',system:'110',leakC:'65'},true,'warn');
check('preA','cable',{system:'35',insType:'橡塑',preA:'999'},false,'warn');
check('preA','cable',{system:'66',insType:'橡塑',preA:'999'},false,undefined);
check('coil0_0','vcb',{coil0_0:'2'},false,'ok');
check('coil0_0','vcb',{coil0_0:'2'},true,'warn');
check('bounceA','vcb',{kv:'12',amps:'630',bounceA:'2.1'},true,'warn');
check('bounceA','vcb',{kv:'40.5',amps:'630',bounceA:'3'},true,'ok');
for(const conn of ['Dy11','Dyn11','Dyn11n11']){
 const a=fresh('tr');a.v.connection=conn;const rows=groups(a)[0].rows;
 assert.equal(rows.length,conn==='Dyn11n11'?21:18);
 assert(rows[15][0].includes(conn==='Dy11'?'a-b':'a-o'));
 const data={connection:conn,kva:'1600',metal:'铜',tempR:'20',tempF:'30'};
 for(const [i,val] of ['100','101','103'].entries())data[rows[15+i][3]]=val;
 const result=run('tr',data,true);
 assert.equal(result.warnings.length,conn==='Dy11'?1:0);
 assert.equal(result.calc[rows[15][4]],'103.921569')
}
console.log('PASS',total,'rule checks, 48 catalogs, winding cardinalities, vector groups and temperature corrections')
`,
  { assert, console },
);
