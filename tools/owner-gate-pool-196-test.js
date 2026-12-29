'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const U = require('./owner-gate-users.js');
const today = '2026-12-15', ix = {areas:[{g:'11110',sd:'서울',name:'종로구'}]};
async function test() {
  for (const n of [0,1,2,3]) {
    const trades = Array.from({length:n}, (_,i) => ({a:'검증단지'+i,b:'84㎡대',d:'예시동'}));
    const briefs = {'11110':{g:'11110',trades,rents:[]}};
    const users = U.makeUsers(ix, briefs, today, 50);
    assert.equal(users.length, 50);
    assert.equal(users[44].fail.length, n < 3 ? 1 : 0);
    assert.equal(users[45].fail.length, n < 2 ? 1 : 0);
    if (n === 3) assert.equal(users[44].spec.watchOps[0].op,'del');
    if (n >= 2) assert.equal(users[45].store.watch[1].band,'999');
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-small-'));
    const rows = await U.usersCheck({date:today}, '', out, {ix,briefs});
    assert.equal(rows[0].ok, false);
    assert.match(rows[0].why, new RegExp('후보 '+n+'곳'));
    const report = JSON.parse(fs.readFileSync(path.join(out,'users.json'),'utf8'));
    assert.equal(report.skipped,50);
    assert.equal(report.pass,0);
  }
  console.log('후보 0~3곳 · 삭제·수정·50명 미검증 보류 확인');
}
test().catch(e=>{console.error(e);process.exitCode=1;});

// 새 신고가 없는 날에도 저장할 이름만 선택한다. 과거 가격·건수는 화면과 정답에 주입하지 않는다.
const index = { ...ix, date:today };
const gap = Array.from({length:9}, (_,i) => ({a:'실험단지'+i, d:'예시동', b:'84㎡대', ns:3, nj:4, to:'2026-12-11'}));
const current = {g:'11110',date:today,win:{t:{st:'ok'},r:{st:'none',to:today}},gap,trades:[],rents:[]};
const set = {'11110':current};
const snapshot = JSON.stringify(set);
assert.equal(U.pool(index,set).length,0);
assert.equal(U.pool(index,set,true).length,9);
const saved=U.makeUsers(index,set,today,50,true);
assert.equal(saved.length,50);
assert.ok(saved.every(u=>!u.fail.length));
assert.ok(U.expectedFor(saved[0],set,today).every(e=>e.state==='none'));
assert.equal(JSON.stringify(set),snapshot);
for(const change of [{date:'2026-12-14'},{win:{t:{st:'fail'},r:{st:'ok'}}},{trades:null},{gap:gap.map(v=>({...v,to:'2026-12-16'}))}]) {
  assert.equal(U.pool(index,{'11110':{...current,...change}},true).length,0);
}
const areas = Array.from({length:20},(_,i)=>({g:String(11000+i), sd:'지역'+i}));
for (const n of [0,1,2,3,4,5]) {
  const daily = Object.fromEntries(areas.map((a,i)=>[a.g,{...current,g:a.g,gap:[],trades:i<n?[{a:'단지'+i,d:'동',b:'59㎡대'}]:[]}]));
  const us=U.makeUsers({date:today,areas},daily,today,50,true);
  assert.equal(us.length,50);
  assert.ok(us.every(u=>!u.fail.length), '신규 '+n+'곳');
  assert.equal(us[44].spec.watchOps.length,1);
  assert.equal(us[45].spec.watch.length,2);
  if (!n) {
    delete daily[areas[0].g];
    assert.ok(U.makeUsers({date:today,areas},daily,today,50,true).some(u=>u.fail.length));
  }
}
