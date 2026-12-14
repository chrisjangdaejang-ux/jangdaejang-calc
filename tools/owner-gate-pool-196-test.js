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
