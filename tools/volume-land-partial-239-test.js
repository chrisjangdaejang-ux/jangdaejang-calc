/* engine #239·#358 (ChatGPT 재현 12/14 01:35Z) — 토지 거래량 여러 시군구 합계의 부분 실패 막기
   ① 서울 25곳 중 일부 파일을 못 받으면 '서울특별시 n건'으로 답하지 않음(why: partial) ② 파일 끝 달이 다르면 더하지 않음
   ③ 전부 받으면 합계 = 파일별 합 ④ 없는 읍·면·동은 시군구 전체 숫자라고 밝힘(dongMiss) ⑤ 한 곳만 받았을 때 지역 이름이 그 구로 바뀌지 않음 */
'use strict';
const V = require('../assets/volume-core.js');
let ok = 0, n = 0;
const t = (name, pass, x) => { n++; ok += pass ? 1 : 0; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + name + (pass ? '' : ' ' + JSON.stringify(x).slice(0, 300))); };
const TO = '202611', S = k => Array.from({ length: 24 }, (_, i) => k + (i % 5));
const GU = Array.from({ length: 25 }, (_, i) => ({ c: String(11110 + i * 10), n: '구' + i }));
const IDX = { to: TO, v: '2026-12-14', sido: [{ n: '서울특별시', g: GU }, { n: '세종특별자치시', g: [{ c: '36110', n: '세종특별자치시' }] }] };
const FILE = (c, to) => ({ c, n: (GU.find(g => g.c === c) || { n: '세종특별자치시' }).n, to: to || TO, v: '2026-12-14', s: { n: S(10) }, e: { 조치원읍: { n: S(2) } } });
const mock = (drop, oddTo) => V.setFetch(u => {
  const m = /land\/(index|\d{5})\.json/.exec(u); if (!m) return Promise.resolve(null);
  if (m[1] === 'index') return Promise.resolve(IDX);
  if (drop.includes(m[1])) return Promise.resolve(null);
  return Promise.resolve(FILE(m[1], oddTo && oddTo.includes(m[1]) ? '202610' : TO));
});
(async () => {
  const all = GU.map(g => g.c);
  for (const keep of [25, 2, 1, 0]) {
    mock(all.slice(keep));
    const r = await V.query({ kind: 'land', code: 's00', months: 3 });
    if (keep === 25) t('서울 25/25 받음 → 합계', r.ok && r.value.area === '서울특별시' && r.value.nFiles === 25, r);
    else if (keep === 0) t('서울 0/25 → 자료 없음', !r.ok && r.why === 'nodata', r);
    else t(`서울 ${keep}/25 받음 → 합계 내지 않음`, !r.ok && r.why === 'partial' && r.value.got === keep && r.value.need === 25 && r.value.area === '서울특별시', r);
  }
  mock([], [all[3]]);
  const odd = await V.query({ kind: 'land', code: 's00', months: 3 });
  t('끝 달이 다른 파일 섞임 → 더하지 않음', !odd.ok && odd.why === 'partial', odd);
  mock([]);
  const one = await V.query({ kind: 'land', code: 's00', months: 3 }), sum = one.value && one.value.now;
  const solo = await V.query({ kind: 'land', code: all[0], months: 3 });
  t('합계 = 구별 합(25배)', one.ok && solo.ok && sum === solo.value.now * 25, { sum, solo: solo.value && solo.value.now });
  const d1 = await V.query({ kind: 'land', code: '36110', dong: '조치원읍', months: 3 });
  t('있는 읍 → 읍 숫자', d1.ok && d1.value.dongSum && d1.value.dongSum.dong === '조치원읍' && !d1.value.dongMiss, d1.value);
  const d2 = await V.query({ kind: 'land', code: '36110', dong: '없는읍', months: 3 });
  t('없는 읍 → 시 전체라고 밝힘', d2.ok && d2.value.dongMiss === '없는읍' && d2.assume.some(x => /없는읍.*찾지 못해.*전체/.test(x)), d2);
  console.log(`volume-land-partial-239: ${ok}/${n}`);
  process.exitCode = ok === n ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
