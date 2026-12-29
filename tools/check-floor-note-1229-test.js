/* 매물 가격 확인 '층' 칸 문구 — 12/29 화면 실사용 시험: 대전 대덕구 '덕암동 원창주택 전용 60㎡ 13층' 결과에
   거래 2건이 보이는데 '같은 층대 거래가 적어(0건, 전체 0건)'이라 앞뒤가 안 맞아 보였음.  실행: node tools/check-floor-note-1229-test.js */
const assert = require('assert'), path = require('path'), fs = require('fs');
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
const T = (ym, floor, amt) => ({ ym, floor, amt, area: 59.68 });
// ① 거래 2건(층끼리 견줄 무리 없음) → 0건 숫자를 내보이지 않음
let ff = CK.floorFactor([T('2026-03', 5, 7600), T('2026-09', 13, 7600)], { floor: 13 });
let s = CK.floorNote(ff);
assert.strictEqual(ff.reason, 'thin');
assert(!/0건/.test(s), '0건을 보이면 안 됨: ' + s);
assert(/모이지 않았어요/.test(s), s);
// ② 전체가 15건 안 됨 → 전체 건수와 필요한 건수
const few = []; for (let i = 0; i < 8; i++) few.push(T('2026-0' + (1 + (i % 6)), 2 + i, 7000 + i * 10));
ff = CK.floorFactor(few, { floor: 5 }); s = CK.floorNote(ff);
assert(ff.nAll > 0 && ff.nAll < 15, 'nAll ' + ff.nAll);
assert(new RegExp(ff.nAll + '건뿐이라\\(15건 필요\\)').test(s), s);
// ③ 전체는 넉넉한데 그 층 무리만 적음 → 층 무리 이름과 건수
const many = []; for (let i = 0; i < 30; i++) many.push(T('2026-0' + (1 + (i % 6)), 5 + (i % 6), 7000 + i));
many.push(T('2026-03', 20, 8000));
ff = CK.floorFactor(many, { floor: 20 }); s = CK.floorNote(ff);
assert(ff.nAll >= 15 && ff.n < 5, JSON.stringify(ff));
assert(/같은 층대\(고층\) 거래가 \d건뿐이라\(전체 \d+건 중\)/.test(s), s);
// ④ 층을 안 넣음 · 보정됨 문구는 그대로
assert.strictEqual(CK.floorNote(CK.floorFactor(many, {})), '층을 넣지 않아 층 보정 없이 계산했어요');
assert.strictEqual(CK.floorNote(null), '');
assert(/보정 [\d.]+배 — 이 평형 최근 3년 거래 \d+건 중 같은 층대 \d+건으로 구했어요/.test(CK.floorNote({ ok: true, factor: 1.02, groupKo: '중층', n: 9, nAll: 30 })));
// ⑤ 화면이 이 함수를 씀(옛 문구가 다시 들어오면 실패)
const html = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
assert(/const ffLine = ff => CK\.floorNote\(ff\)/.test(html), 'check 화면이 CK.floorNote 를 써야 함');
assert(!/같은 층대 거래가 적어\(\$\{ff\.n\}건, 전체 \$\{ff\.nAll\}건\)/.test(html), '옛 문구');
console.log('check-floor-note-1229: 통과');
