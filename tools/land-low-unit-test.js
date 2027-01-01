/* 땅 3.3㎡당 값: 5천 원이 안 되는 거래를 말없이 빼지 않음 — 거래 목록(trade-list)·지도(bldmap-core)·비서(area_trades·nonres_rank)가 같은 값
   (2026-12-20 첫 코드가 거래마다 만 원으로 반올림해 0이 된 거래를 가운데값에서 뺌: 포항 남구 최근 6개월 25만 원이 28만 원으로) — node tools/land-low-unit-test.js */
const path = require('path'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = f => require(path.join(ROOT, 'assets', f)), TL = A('trade-list.js'), BC = A('bldmap-core.js'), NR = A('asst-nonres.js'), PY = 400 / 121;
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패', n, JSON.stringify(d || '').slice(0, 300)); } };
const med = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const row = (d, per, o) => Object.assign({ date: d, dong: '가동', sub: '임야', jibun: '1*', name: '', area: 1000, amt: per * 1000 / PY, direct: 0, share: 0 }, o || {});
/* 싼 거래 비율을 0~100%로 바꿔 가며: 목록 = 지도 = 직접 계산 */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let c = 0; c < 400; c++) { const n = 5 + Math.floor(rnd() * 30), q = rnd(), L = []; for (let i = 0; i < n; i++) L.push(row('202612' + String(1 + Math.floor(rnd() * 28)).padStart(2, '0'), rnd() < q ? 0.01 + rnd() * 0.48 : 0.5 + rnd() * 60, { share: rnd() < 0.2 ? 1 : 0, direct: rnd() < 0.3 ? 1 : 0 }));
  const w = med(L.map(r => r.amt / r.area * PY)), s = TL.summary('land', L), m = BC.landRecent(L, { jimok: '임야', byJimok: true }).rows[0];
  t(`${n}건 중 싼 거래 ${Math.round(q * 100)}%`, s.un === n && m.n === n && TL.won(s.umed) === BC.won(m.v) && TL.won(s.umed) === NR.won(m.v) && Math.abs(s.umed - w) <= 0.5 && s.umed > 0, { w, s: s.umed, un: s.un, m: m.v }); }
/* 글자: 1만 원이 안 되는 값을 0원·0만 원으로 쓰지 않음 */
for (const [v, w] of [[0.3, '3천 원'], [0.94, '9천 원'], [0.02, '200원'], [0.96, '1만 원'], [25.02, '25만 원'], [12345, '1억 2,345만 원']]) for (const [nm, f] of [['목록', TL.won], ['지도', BC.won], ['비서', NR.won]]) t(`${nm} ${v}`, f(v) === w, f(v));
t('지도 말풍선', BC.shortWon(0.3) === '3천' && BC.shortWon(25) === '25만', BC.shortWon(0.3));
/* 거래 줄 칸에도 값이 보임 · 빼지 않은 낮은 값은 몇 건인지 밝힘 */
const L = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => row('2026120' + i, 20 + i)).concat([row('20261210', 0.3), row('20261211', 0.2)]), tb = TL.table('land', L.slice().reverse(), { g: '47111' }), st = TL.statsTable('land', L, { to: '20261211' });
t('거래 줄 3.3㎡당 3천 원', JSON.stringify(tb.rows).indexOf('3천 원') > 0, tb.rows); t('낮은 값 2건을 넣었다고 밝힘', /10분의 1도 안 되는 2건도 빼지 않고/.test(JSON.stringify(st)), st); t('낮은 값이 없으면 말하지 않음', !/10분의 1/.test(JSON.stringify(TL.statsTable('land', L.slice(0, 9), { to: '20261209' }))));
/* '10분의 1' 은 반올림 전 가운데값으로(25로 올려 2.47 을 낮다고 하지 않음) · 지도 거래 줄도 같은 글자 */
t('경계: 2.47 은 24.6 의 10분의 1보다 높음', TL.summary('land', [2.47, 24.6, 24.6, 24.6, 30].map((v, i) => row('2026120' + (i + 1), v))).ulow === 0); t('경계: 2.45 는 낮음', TL.summary('land', [2.45, 24.6, 24.6, 24.6, 30].map((v, i) => row('2026120' + (i + 1), v))).ulow === 1);
{ const MB = A('map-bld.js'), R = MB.landList ? MB.landList([row('20261201', 0.2975)], '가동', 1, 20261231) : [], h = R.length ? MB.rowHtml('land', R[0]) : ''; t('지도 거래 줄 3천 원', /3\.3㎡당 3천/.test(h) && !/당 0/.test(h), h); }
/* 면적·금액이 없는 줄만 값 없음 */
t('면적 없는 줄은 값 없음', TL.summary('land', [row('20261201', 3, { area: null })]).umed === null);
console.log(`land-low-unit: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
