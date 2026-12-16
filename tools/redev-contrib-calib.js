/* 구조 어림(redev_value 분담금) ↔ 공개 분담금 견주기 — docs/redev-contrib-calibration.md 의 표를 만드는 스크립트(대표 12/16 21:04 '모든 재건축·재개발에 어떻게 적용할지')
   실행: node tools/redev-contrib-calib.js <jangdaejang-data gh-pages 폴더>   (data/redev/zones.json · data/price/<구 코드>.json 필요)
   보정 계수 없이(RV.k = 1) 구조 어림 중간값을 구하고, 공개값 ÷ 어림 의 중앙값을 보정 계수 후보로, 보정 뒤 |오차| 중앙값을 남는 오차로 출력.
   견줄 곳(CASES): 공개 자료(assets/redev-contrib-data.js)에서 '평균 조합원이 84㎡ 안팎을 받을 때'와 가장 가까운 값 — 가장 흔한 기존 평형 → 84㎡, 또는 평균 분담금 */
'use strict';
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
if (!dir) { console.log('사용법: node tools/redev-contrib-calib.js <jangdaejang-data 폴더>'); process.exit(1); }
global.JDJ_REDEV = require(path.join(__dirname, '../assets/redev-core.js'));
const X = require(path.join(__dirname, '../assets/asst-data-tools.js'));
const M = require(path.join(__dirname, '../assets/mine-core.js'));
const T = require(path.join(__dirname, '../tax/tax-engine.js'));
const RC = require(path.join(__dirname, '../assets/redev-contrib-data.js'));
const Z = JSON.parse(fs.readFileSync(path.join(dir, 'data/redev/zones.json'), 'utf8'));
const PC = {}; const units = c => { if (!(c in PC)) { const f = path.join(dir, 'data/price', c + '.json'); PC[c] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; } return PC[c]; };
const CASES = [
  { id: '11680은마아파트', key: '76>84', new_area: 84, why: '가장 흔한 31평(76㎡) → 84㎡' },
  { id: '11680개포주공67단지', key: '73>84', new_area: 84, why: '73㎡ → 84㎡' },
  { id: '11710잠실주공5단지', key: '76>84', new_area: 84, why: '34평(76㎡) → 84㎡(환급)' },
  { id: '11680압구정아파트지구특별계획구역4', key: '101>84', new_area: 84, why: '101㎡ → 84㎡' },
  { id: '11680압구정아파트지구특별계획구역2', key: '152>128', new_area: 128, why: '152㎡ → 128㎡' },
  { id: '11290정릉골', key: 'avg', new_area: 84, why: '평균 분담금(보도)' }
];
(async () => {
  const RB0 = X.RV.rb; X.RV.rb = null;   // 보정 전 구조 어림을 보려고 잠시 끔(끝나면 되돌림)
  const rows = [];
  for (const c of CASES) {
    const e = RC.zones[c.id], z = Z.z.find(q => q.id === c.id);
    const act = c.key === 'avg' ? e.avg : e.map && e.map[c.key] != null ? e.map[c.key] : e.refund && e.refund[c.key] != null ? -e.refund[c.key] : null;
    const P0 = units(z.g);
    const E = { M, T, today: '2026-12-16', months: P0 ? P0.months : [], loadAux: async p => (p === 'redev/zones' ? Z : null),
      loadUnits: async g => { const p = units(g); return p ? p.units : []; }, future: { xyOf: async () => null } };
    /* 시세는 분담금 어림에 쓰지 않으므로 아무 값(10억) — 구조 어림만 보려고 known 'n' */
    const r = await X.redevValue({ zones: z.n, price: 100000, known: 'n', new_area: c.new_area }, E);
    const it = r.ok ? r.value.items[0] : null;
    const est = it && it.contrib ? it.contrib.mid : null;
    rows.push({ name: e.name, type: z.t, why: c.why, act, est, lo: it && it.contrib.lo, hi: it && it.contrib.hi, comps: it && it.comps ? it.comps.map(q => q.name).join('·') : (r.value && r.value.note) || '' });
  }
  const eok = v => v == null ? '계산 불가' : (Math.round(v / 1000) / 10) + '억';
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };
  const pct = (e, a) => e != null && a > 0 ? Math.round((e / a - 1) * 100) + '%' : '비교 불가';
  /* 재건축(rb)만 맞춤 — 재개발은 견줄 곳이 1곳뿐이라 보정하지 않음(표에만) */
  const RB = rows.filter(r => r.type === 'rb' && r.act > 0 && r.est > 0 && r.hi > 0);
  const kA = Math.round(med(RB.map(r => r.act / r.est)) * 10) / 10;                 // A: 중간 가정 × k
  const cB = Math.round(med(RB.map(r => r.act / r.hi)) * 100) / 100;                // B: 높음 가정 × c (기본값을 높음 쪽으로)
  const eA = med(RB.map(r => Math.abs(r.est * kA / r.act - 1))), eB = med(RB.map(r => Math.abs(r.hi * cB / r.act - 1))), e0 = med(RB.map(r => Math.abs(r.est / r.act - 1)));
  console.log(`| 구역 | 유형 | 비교 기준 | 공개값 | 구조 어림 중간(낮음~높음) | 오차(보정 전) | A 중간×${kA} | 오차 | B 높음×${cB} | 오차 |`);
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  rows.forEach(r => console.log(`| ${r.name} | ${r.type} | ${r.why} | ${r.act < 0 ? '환급 ' + eok(-r.act) : eok(r.act)} | ${eok(r.est)} (${eok(r.lo)}~${eok(r.hi)}) | ${pct(r.est, r.act)} | ${r.est != null ? eok(r.est * kA) : '-'} | ${pct(r.est != null ? r.est * kA : null, r.act)} | ${r.hi != null ? eok(r.hi * cB) : '-'} | ${pct(r.hi != null ? r.hi * cB : null, r.act)} |`));
  console.log(`\n재건축 견준 곳 ${RB.length}곳(환급 사례는 비율을 못 구해 제외)`);
  console.log(`|오차| 중앙값: 보정 전(중간 가정) ${Math.round(e0 * 100)}% · A(중간×${kA}) ${Math.round(eA * 100)}% · B(높음×${cB}) ${Math.round(eB * 100)}%`);
  rows.forEach(r => console.log(`  ${r.name}: 비교 신축 ${r.comps}`));
  X.RV.rb = RB0;
  console.log(`\n지금 코드에 넣은 값(assets/asst-data-tools.js RV.rb): c ${RB0.c} · err ±${RB0.err}% · n ${RB0.n} — 위 B 와 ${RB0.c === cB && RB0.err === Math.round(eB * 100) && RB0.n === RB.length ? '같음' : '다름(고쳐야 함)'}`);
})();
