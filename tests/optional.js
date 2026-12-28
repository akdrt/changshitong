const vm = require('vm'), fs = require('fs'), assert = require('assert/strict');
const code = ['checks', 'catalog', 'templates', 'rules', 'report', 'capture']
  .map((k) => fs.readFileSync(k + '.js', 'utf8')).join('\n');
vm.runInNewContext(code + `
const uid=()=>1,localDate=()=>'2026-01-01';
for(const [input,expected] of [
 ['负二十五点零四','-25.04'], ['大于一万','>10000'], ['一千零三','1003'],
 ['测量结果是二十五点四，结束','25.4'],['二五点四、二五点六','25.4 25.6'],
 ['一百二',''],['1,000',''],['一亿',''],['一点点二',''],['零点零零二','0.002']
]) assert.equal(readingTokens(input).join(' '),expected);
assert.equal(readingBlock('1\\t\\t3\\n4\\t5\\t6')[0][1],'');
assert.throws(()=>readingBlock('1 2\\n3'));
for(const type of Object.keys(kinds)) for(const nature of choices.nature){
 const r=fresh(type);
 Object.assign(r.v,{nature,connection:'Dyn11n11'});
 r.on=groups(r).map(g=>g.id);
 const orig=active(r);
 for(const g of orig)for(const row of g.rows)for(const k of row.slice(1))if(!k.startsWith('='))r.v[k]='55';
 for(const a of ['1','0']) for (const b of ['1','0']){
  r.v.omit_factory=a;r.v.omit_previous=b;
  const {visible,v}=recordView(r);
  for(const g of visible) {
   for(const row of g.rows) {
    assert.equal(row.length,g.heads.length,g.id);
    if(!g.id.startsWith('extra')) {
     const txt=g.heads.join(' ')+row[0];
     if(a==='1')assert(!/出厂|厂家实测/.test(txt),txt);
     if(b==='1')assert(!/上次|历史值/.test(txt),txt);
    }
    for(const k of row.slice(1))if(!k.startsWith('='))assert.equal(v[k],'55');
   }
  }
  if(['ct','pt'].includes(type)) assert.equal(visible.find(g=>g.id==='res').rows.length,orig.find(g=>g.id==='res').rows.length);
  inspect(r);series(r);
 }
}
const cb=fresh('vcb');
cb.on=['loop'];Object.assign(cb.v,{loopA:'115',factoryA:'100',maxA:'120'});
assert(inspect(cb).warnings.length);
cb.v.omit_factory='1';assert(!inspect(cb).warnings.length);
cb.v.maxA='110';assert(inspect(cb).warnings.length);
const m=fresh('moa');m.on=['hv'];
Object.assign(m.v,{nature:'交接试验',moatype:'无串联间隙',u1A:'25',refUA:'20',minUA:'24',omit_factory:'1'});
assert.equal(inspect(m).calc['=devA'],undefined);
assert.equal(inspect(m).calc['=u75A'],'18.75');
console.log('PASS reference switches for all categories, independent limits, transcription parsing');
`,{assert,console});
