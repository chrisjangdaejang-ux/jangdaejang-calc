/* 매물 가격 확인 '층' 칸 문구 — 12/29 화면 실사용 시험: 대전 대덕구 '덕암동 원창주택 전용 60㎡ 13층' 결과에
   거래 2건이 보이는데 '같은 층대 거래가 적어(0건, 전체 0건)'이라 앞뒤가 안 맞아 보였음.  실행: node tools/check-floor-note-1229-test.js */
const assert = require('assert'), path = require('path'), fs = require('fs');
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
const T = (ym, floor, amt) => ({ ym, floor, amt, area: 59.68 });
// ① 거래 2건(층끼리 견줄 무리 없음) → 0건 숫자를 내보이지 않음
let ff = CK.floorFactor([T('202603', 5, 7600), T('202609', 13, 7600)], { floor: 13 });
let s = CK.floorNote(ff);
assert.strictEqual(ff.reason, 'thin');
assert(!/0건/.test(s), '0건을 보이면 안 됨: ' + s);
assert(/모이지 않았어요/.test(s), s);
// ② 전체가 15건 안 됨 → 전체 건수와 필요한 건수
const few = []; for (let i = 0; i < 8; i++) few.push(T('20260' + (1 + (i % 6)), 2 + i, 7000 + i * 10));
ff = CK.floorFactor(few, { floor: 5 }); s = CK.floorNote(ff);
assert(ff.nAll > 0 && ff.nAll < 15, 'nAll ' + ff.nAll);
assert(new RegExp(ff.nAll + '건뿐이라\\(15건 필요\\)').test(s), s);
// ③ 전체는 넉넉한데 그 층 무리만 적음 → 층 무리 이름과 건수
const many = []; for (let i = 0; i < 30; i++) many.push(T('20260' + (1 + (i % 6)), 5 + (i % 6), 7000 + i));
many.push(T('202603', 20, 8000));
ff = CK.floorFactor(many, { floor: 20 }); s = CK.floorNote(ff);
assert(ff.nAll >= 15 && ff.n < 5, JSON.stringify(ff));
assert(new RegExp('층 보정에 쓸 수 있는 거래 ' + ff.nAll + '건 중 같은 층대\\(고층\\)가 ' + ff.n + '건뿐이라\\(5건 필요\\)').test(s), s);
// ④ 층을 안 넣음 · 보정됨 문구는 그대로
assert.strictEqual(CK.floorNote(CK.floorFactor(many, {})), '층을 넣지 않아 층 보정 없이 계산했어요');
assert.strictEqual(CK.floorNote(null), '');
assert(/보정 [\d.]+배 — 층 보정에 쓸 수 있는 거래 \d+건 중 같은 층대 \d+건으로 구했어요/.test(CK.floorNote({ ok: true, factor: 1.02, groupKo: '중층', n: 9, nAll: 30 })));
/* ⑥ 12/29 ChatGPT 검증(#962) 반례 — 자료의 모든 거래 19건 중 보정에 쓸 수 있는 것은 15건뿐: '전체 15건'·'이 평형 거래 15건'이라고 하면 틀림 */
const mk = hi => { const a = []; for (let i = 0; i < 15; i++) a.push(T('202607', i < hi ? 13 : 5, 7000 + i * 10)); return a.concat([['202601', 6800], ['202602', 6900], ['202611', 8000], ['202612', 8200]].map(x => T(x[0], 13, x[1]))); };
ff = CK.floorFactor(mk(4), { floor: 13 }); s = CK.floorNote(ff);
assert.deepStrictEqual([ff.nAll, ff.n, ff.ok], [15, 4, false]);
assert(/층 보정에 쓸 수 있는 거래 15건 중 같은 층대\(고층\)가 4건뿐이라\(5건 필요\)/.test(s), s);
ff = CK.floorFactor(mk(5), { floor: 13 }); s = CK.floorNote(ff);
assert.deepStrictEqual([ff.nAll, ff.n, ff.ok], [15, 5, true]);
assert(/층 보정에 쓸 수 있는 거래 15건 중 같은 층대 5건으로 구했어요/.test(s), s);
/* ⑦ 빌라·오피스텔: 매물은 60㎡인데 거래는 30㎡ 3건뿐 → '이 평형 거래 3건'이라고 하면 안 됨 */
ff = CK.floorFactor([[5, 5000], [13, 5200], [5, 5100]].map(x => ({ ym: '202607', floor: x[0], amt: x[1], area: 30 })), { floor: 13 }); s = CK.floorNote(ff);
assert.strictEqual(ff.nAll, 3); assert(/층 보정에 쓸 수 있는 거래가 3건뿐이라\(15건 필요\)/.test(s), s);
/* 어느 갈래도 평형을 단정하지 않음 */
for (const f of [{ ok: true, factor: 1, groupKo: '중층', n: 9, nAll: 30 }, { reason: 'thin', nAll: 0, n: 0 }, { reason: 'thin', nAll: 3, n: 1 }, { reason: 'thin', nAll: 20, n: 1, groupKo: '고층' }]) assert(!/이 평형|전체 \d/.test(CK.floorNote(f)), CK.floorNote(f));
// ⑤ 화면이 이 함수를 씀(옛 문구가 다시 들어오면 실패)
const html = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
assert(/const ffLine = ff => CK\.floorNote\(ff\)/.test(html), 'check 화면이 CK.floorNote 를 써야 함');
assert(!/같은 층대 거래가 적어\(\$\{ff\.n\}건, 전체 \$\{ff\.nAll\}건\)/.test(html), '옛 문구');
console.log('check-floor-note-1229: 통과');
