/* 실패한 실제 AI 턴 → 영구 회귀 등록부 사례(tools/ai-live/regress/*.json)
   node tools/ai-live/regress-add.js --res=out/result.json[,다른.json] [--only=S012-P05#7,S030-P11#3] [--run=Actions번호] [--date=2026-12-15] [--status=open|fixed] [--must="정규식||정규식"] [--mustnot="정규식"] [--max=20] [--dry=1]
   - --only 없으면 결과 안의 '실제 AI 답이 나온 실패 턴' 전부(서버 오류·시간 초과 제외)
   - 새 사례는 status 기본 open(아직 못 고침) — 고친 뒤 'fixed' 로 바꾸면 그때부터 다시 깨지면 '기존 기능 오류 발생'
   - 같은 id 는 덮어쓰지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./regress.js');
function args(a) { const o = {}; a.forEach(x => { const m = /^--([A-Za-z]+)=(.*)$/.exec(x); if (m) o[m[1].toLowerCase()] = m[2]; }); return o; }
function main(argv) {
  const o = args(argv); if (!o.res) { console.log('사용: node tools/ai-live/regress-add.js --res=out/result.json [--only=sid#i,…] [--status=open|fixed]'); return 2; }
  let rows = [], meta = {}; String(o.res).split(',').forEach(f => { const j = JSON.parse(fs.readFileSync(f.trim(), 'utf8')); rows = rows.concat(j.rows || []); meta = j.meta || meta; });
  const cases = R.fromRows(rows, { run: o.run || String(meta.run || '').replace(/^Actions /, ''), date: o.date || String(meta.at || '').slice(0, 10), only: o.only, status: o.status, must: o.must, mustNot: o.mustnot, max: o.max });
  if (o.dry === '1') { console.log(JSON.stringify(cases, null, 1)); return 0; }
  const added = R.writeCases(cases, o.dir ? path.resolve(o.dir) : undefined);
  console.log(`회귀 등록: 실패 턴 ${cases.length}개 중 새로 ${added.length}개 추가 · 이미 있음 ${cases.length - added.length}개${added.length ? '\n' + added.map(x => '  + ' + x).join('\n') : ''}`);
  return 0;
}
module.exports = { main, args };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
