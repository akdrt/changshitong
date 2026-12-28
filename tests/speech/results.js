const fs = require('fs'),vm=require('vm'),assert = require('assert/strict');
const parse=vm.runInNewContext(fs.readFileSync('capture.js','utf8')+';readingTokens');
const out=[];
for(const [file,title,expected] of [
  ['retest-normal','复测 · 原模型',[[26,6,28],[26,8,26]]],
  ['retest-digits','复测 · 数字词表',[[30,24,6],[30,20,10]]],
  ['retest-tuned','复测 · 调整空白符',[[32,22,6],[31,21,8]]],
  ['verify','直接报数',[[19,11,30],[23,10,27]]],
  ['context','带提示语',[[30,8,22],[41,3,16]]],
]){
  const data=fs.readFileSync('tests/speech/'+file+'.jsonl','utf8').trim().split('\n').map(JSON.parse);
  assert.equal(data.length,60);
  for(const idx of [3,4]){
    const condition=idx===3?'无附加噪声':'10 dB 模拟白噪声';
    const totals=[0,0,0];
    for(const row of data){
      const decoded=parse(row[idx]).join(' ');
      const result=decoded===row[1]?0:decoded?1:2;
      totals[result]++;
      out.push([title,condition,row[0],row[1],row[2],row[idx],decoded,['正确','错误候选','无有效候选'][result]]);
    }
    assert.deepEqual(totals,expected[idx-3]);
    console.log(title,condition,totals);
  }
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out));
