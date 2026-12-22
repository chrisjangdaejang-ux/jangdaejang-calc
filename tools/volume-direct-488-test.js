/* calc #488 — 고객에게 보이는 아파트 거래량은 직거래 포함(대표 12/21 21:30 '바꿔').
   ① 비서 거래량(volume-core queryX apt): 시군구는 단지 시세 파일(price/{구}.json)의 개별 거래(직거래 포함, 해제 제외)를 셈 → 'N건(직거래 M건 포함)'
   ② 엔진 화면용 칸 ca·cd(engine PR — index.json sgg)가 있으면 그것, 없고 넓은 지역이면 예전 c(직거래 제외)로 하되 그렇다고 밝힘
   ③ 지도 거래량(region-core stat 'vol'): ca 가 있으면 직거래 포함 건수 + 직거래 건수, 없으면 c
   점수 계산(c·features)은 건드리지 않음. 표본: tools/sparse-488-fixture.json(영양군·서울 종로구 일부). 실행: node tools/volume-direct-488-test.js */
const V = require('../assets/volume-core.js');
const RC = require('../assets/region-core.js');
const FX = require('./sparse-488-fixture.json');
let ok = 0, bad = 0;
const t = (name, c, why) => { if (c) ok++; else { bad++; console.log('실패:', name, why === undefined ? '' : JSON.stringify(why).slice(0, 400)); } };
const months = []; for (let y = 2023, m = 12; months.length < 36; m++) { if (m > 12) { m = 1; y++; } months.push(`${y}${String(m).padStart(2, '0')}`); }
const cnt = (g, dirOnly, exclDir) => { const a = new Array(36).fill(0); for (const u of FX['price/' + g].units) for (const r of u[11] || []) { const i = months.indexOf(String(r[0]).slice(0, 6)); if (i < 0) continue; if (dirOnly && r[4] !== 1) continue; if (exclDir && r[4] === 1) continue; a[i]++; } return a; };
const LI = { sido: [{ n: '서울특별시', g: [{ c: '11110', n: '종로구' }] }, { n: '경상북도', g: [{ c: '47760', n: '영양군' }] }] };
const mk = withCa => ({ updated: '2026-12-21', months, dataTo: '202611', sgg: { '11110': Object.assign({ sido: '서울특별시', name: '종로구', c: cnt('11110', 0, 1) }, withCa ? { ca: cnt('11110'), cd: cnt('11110', 1) } : {}) } });
let IX = mk(false), noPrice = false;
V.setFetch(async u => { if (/land\/index\.json$/.test(u)) return LI; if (/data\/index\.json$/.test(u)) return IX; const m = /price\/(\d{5})\.json$/.exec(u); if (m && !noPrice) return FX['price/' + m[1]] || null; return null; });
V.setToday('202612');
const sum = (a, i, j) => a.slice(i, j + 1).reduce((x, y) => x + y, 0);
(async () => {
  /* ① 영양군 — index 에 없는 군도 단지 파일로 직거래 포함 건수 */
  let r = await V.query({ kind: 'apt', code: '47760', months: 12 });
  const A = cnt('47760'), D = cnt('47760', 1);
  const i2 = months.indexOf(r.value && r.value.to), i1 = months.indexOf(r.value && r.value.from);
  t('영양군 아파트 거래량: 직거래 포함 건수 = 표본', r.ok && r.value.now === sum(A, i1, i2) && r.value.nDir === sum(D, i1, i2) && r.value.direct === true, r);
  t('영양군: 근거 문장 "N건(직거래 M건 포함)"', r.ok && r.basis[0].includes(`${sum(A, i1, i2)}건(직거래 ${sum(D, i1, i2)}건 포함)`) && /아파트 매매 /.test(r.basis[0]) && !/직거래 제외/.test(r.basis[0]), r.basis);
  t('영양군: 안내에 "직거래도 빼지 않고"', r.assume.some(x => /직거래도 빼지 않고/.test(x)), r.assume);
  /* ② 서울 종로구 — 같은 방식(전체 − 직거래 = 예전 c 와 맞음) */
  r = await V.query({ kind: 'apt', code: '11110', months: 3 });
  const B = cnt('11110'), BD = cnt('11110', 1), C0 = cnt('11110', 0, 1);
  const j2 = months.indexOf(r.value.to), j1 = months.indexOf(r.value.from);
  t('종로구: 직거래 포함 = 예전 c + 직거래', r.ok && r.value.now === sum(B, j1, j2) && sum(B, j1, j2) === sum(C0, j1, j2) + sum(BD, j1, j2), [r.value.now, sum(B, j1, j2)]);
  /* ③ 엔진 화면용 칸 ca 가 있으면 그 칸 */
  IX = mk(true); V.setFetch(async u => { if (/land\/index\.json$/.test(u)) return LI; if (/data\/index\.json$/.test(u)) return IX; return null; });
  r = await V.query({ kind: 'apt', code: '11110', months: 3 });
  t('엔진 칸 ca: 단지 파일 안 받고 ca·cd 그대로', r.ok && r.value.now === sum(B, j1, j2) && r.value.nDir === sum(BD, j1, j2), r);
  /* ④ ca 도 단지 파일도 없으면 예전 c — '직거래 제외'라고 밝힘 */
  IX = mk(false); V.setFetch(async u => { if (/land\/index\.json$/.test(u)) return LI; if (/data\/index\.json$/.test(u)) return IX; return null; });   // 받아 둔 파일 비우기
  r = await V.query({ kind: 'apt', code: '11110', months: 3 });
  t('자료 없으면 예전 c + 직거래 제외라고 밝힘', r.ok && r.value.now === sum(C0, j1, j2) && /직거래 제외/.test(r.value.kindKo) && r.assume.some(x => /직거래를 따로 나눠 세지 못해/.test(x)), r);
  /* ⑤ 지도 거래량(region-core) */
  const x1 = { c: C0, ca: B, cd: BD }, s1 = RC.stat('vol', {}, x1, {}), s0 = RC.stat('vol', {}, { c: C0 }, {});
  const v1 = RC.vol(B), d1 = RC.vol(BD);
  t('지도 거래량: ca 가 있으면 직거래 포함 건수 + "(직거래 M건 포함)"', s1.y1 === v1.y1 && s1.direct === true && (d1.y1 ? s1.sub.includes(`(직거래 ${d1.y1}건 포함)`) : true), s1);
  t('지도 거래량: ca 가 없으면 예전 c', s0.y1 === RC.vol(C0).y1 && !s0.direct, s0);
  t('지도 화면: 출처 문구가 자료에 맞춰 직거래 포함/제외', /DIR = Object\.values\(IX\.sgg/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'map', 'index.html'), 'utf8')));
  console.log(`volume-direct-488: ${ok}/${ok + bad}`);
  if (bad) process.exit(1);
})();
