// Exercise projected numeric routes independently of the browser.
const fs=require('fs'), vm=require('vm'), assert=require('assert/strict');
const code=['checks','catalog','templates','rules','capture'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n');
vm.runInNewContext(code+'\n('+verify.toString()+')()', {assert,console});
function verify(){
  const coverage=new Set(),projectIds=new Set();
  let plans=0,points=0;
  for(const type of Object.keys(kinds)){
    for(const nature of choices.nature){
      const record={type,id:'1',tools:[],extra:[],on:[],v:{count:'5',nature,connection:'Dyn11n11',tap:'Ⅰ,Ⅲ'}};
      record.on=groups(record).map(g=>g.id);
      const reference=new Set();
      for(const g of groups(record)){
        for(const spec of Object.values(referenceFields(record,g.id))){
          g.rows.forEach((r,i)=>r.forEach((k,j)=>{
            if(j && (spec.rows?.includes(i) || spec.cols?.includes(j)))reference.add(k);
          }));
        }
      }
      const expected=new Map();
      for(const factory of ['0','1'])for(const previous of ['0','1']){
        Object.assign(record.v,{omit_factory:factory,omit_previous:previous});
        for(const g of active(record)){
          const visited=new Set();
          for(const period of fieldPeriods(g)){
            const route=fieldPoints(g,period);
            const keys=route.map(([i,j])=>{
              const row=g.rows[i],key=row[j];
              assert.ok(!key.startsWith('=') && !reference.has(key) && !visited.has(key),type+' '+g.id+' '+key);
              assert.doesNotMatch(g.heads[j],/出厂|上次|厂家|备注|结论|判定|编号|计算/);
              visited.add(key);
              return key;
            });
            const id=g.id+period;
            if(expected.has(id))assert.deepEqual(keys,expected.get(id),type+' '+id);
            else expected.set(id,keys);
            if(keys.length){
              coverage.add(type);projectIds.add(g.id);plans++;points+=keys.length;
            }
          }
        }
      }
    }
  }
  for(const type of ['ct','pt'])for(let n=1;n<=5;n++){
    const g=active({type,on:['w'],extra:[],v:{count:String(n)}})[0];
    for(const [i,period] of ['前','后'].entries()){
      const keys=fieldPoints(g,period).map(([r,j])=>g.rows[r][j]);
      assert.deepEqual(keys,Array.from({length:n+1},(_,idx)=>ABC.map(c=>'w'+idx+c+i)).flat());
    }
  }
  for(const connection of ['Dy11','Dyn11','Dyn11n11'])for(const dcOrder of ['AC','CA']){
    const tr={type:'tr',on:['dc'],extra:[],v:{connection,dcOrder,tap:'Ⅰ,Ⅱ,Ⅲ'}};
    const g=active(tr)[0], route=fieldPoints(g);
    assert.equal(route.length,connection==='Dyn11n11'?15:12);
    assert.ok(route.every(([i,j])=>g.rows[i][j].startsWith('Rd_')));
    assert.deepEqual(route.slice(0,3).map(([i,j])=>g.rows[i][j].slice(-1)),dcOrder==='AC'?['0','2','1']:['0','1','2']);
  }
  const record={type:'battery',on:['battery'],extra:[],v:{cells:'500'}};
  assert.equal(fieldPoints(active(record)[0]).length,1500);
  console.log('PASS',coverage.size,'device types,',projectIds.size,'group IDs,',plans,'projected routes,',points,'positions');
  console.log('PASS CT/PT 1–5 windings, Dy11/Dyn11/Dyn11n11 × AC/CA, 500 battery cells');
}
