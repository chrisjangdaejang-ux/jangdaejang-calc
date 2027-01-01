/* 아파트 순위 ↔ 원본 거래 전수 대조(시·도 16곳 × 비싼 순·3.3㎡당·싼 순 × 1~5위·6~10위 · 시·군·구)
   규칙과 상관없이: 표의 마지막 줄보다 더 비싼(싼) 실제 거래가 하나라도 있으면, 그 단지가 표나 '순위에 넣지 않은 거래'에 같거나 더 비싼(싼) 값으로 나와야 함.
   (대구: 힐스테이트범어 118.88㎡ 23억 원이 '6개월 1건'이라 사라지고 같은 단지 84㎡ 18억 3,500만 원이 4위로만 나가던 것)
   실행: node tools/rank-national-test.js — 기본은 시·도마다 만든 거래(규칙에 걸리는 모양을 모두 섞음), PRICE_DIR=공개 자료 price 폴더를 주면 실제 원본 전부로 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = f => require(path.join(ROOT, 'assets', f)), R = A('asst-rank.js'), M = A('mine-core.js'), F = A('asst-facts.js'), AT = A('assistant-tools.js'), DIR = process.env.PRICE_DIR || '';
const IX0 = JSON.parse(fs.readFileSync(DIR && fs.existsSync(path.join(DIR, 'index.json')) ? path.join(DIR, 'index.json') : path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
let ok = 0, bad = 0, nDeal = 0, nOver = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; if (bad <= 12) console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 420)); } };
const MS = DIR ? IX0.months : Array.from({ length: 36 }, (x, i) => { const t = 2026 * 12 + 11 - 35 + i; return `${Math.floor(t / 12)}${String(t % 12 + 1).padStart(2, '0')}`; }), IX = Object.assign({}, IX0, { months: MS }), PY = 400 / 121;
let seed = 20270102; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
/* 만든 거래: 보통 평형 · 6개월 1건 평형 · 신고 오류 같은 값 · 최근에 거래 없는 평형 · 같은 단지 여러 평형 */
function fake(code) { const U = []; for (let i = 0; i < 9; i++) { const base = 1500 + rnd() * 5000; for (const area of [59.9, 84.9, 118.8].slice(0, 1 + Math.floor(rnd() * 3))) { const kind = pick(['n', 'n', 'n', 'one', 'odd', 'old', 'two']), L = [], put = (ym, d, f) => L.push([+`${ym}${String(d).padStart(2, '0')}`, area, 1 + Math.floor(rnd() * 30), Math.round(base * f * area / PY / 100) * 100, rnd() < 0.2 ? 1 : 0, 0]);
      const n = { n: 14, one: 0, odd: 12, old: 8, two: 1 }[kind]; for (let j = 0; j < n; j++) put(MS[(kind === 'old' ? 5 : 20) + Math.floor(rnd() * (kind === 'old' ? 20 : 16))], 1 + Math.floor(rnd() * 28), 0.9 + rnd() * 0.2);
      if (kind !== 'old') put(pick(MS.slice(-3)), 1 + Math.floor(rnd() * 28), kind === 'odd' ? pick([0.3, 2.5]) : 0.9 + rnd() * 0.3);
      const c = Array(36).fill(0), s = Array(36).fill(0); MS.forEach((m, q) => { const v = L.filter(t => String(t[0]).slice(0, 6) === m); c[q] = v.length; if (v.length) { const p = v.map(t => t[3] * PY / t[1]).sort((a, b) => a - b); s[q] = Math.round(p[p.length >> 1]); } else if (q) s[q] = s[q - 1]; });
      U.push([code, '가동', '단지' + i, Math.round(area) + '㎡대', area, 0, s, c.map(x => String.fromCharCode(48 + x)).join(''), String(i), null, null, L.sort((a, b) => b[0] - a[0])]); } } return U; }
const unitsOf = c => { if (!DIR) return fake(c); try { return JSON.parse(fs.readFileSync(path.join(DIR, c + '.json'), 'utf8')).units || []; } catch (e) { return []; } };
const gp = c => { const v = ((IX.sgg[c] || {}).s || []).filter(x => x > 0); return v.length ? v[v.length - 1] : 0; }, key = x => [x.code, x.dong, x.jibun, x.apt].join('|'), val = (m, a, p) => (m === 'pp' ? p * PY / a : m === 'lo' ? -p : p);
function one(name, U, codes, m, off) {
  const r = R.rank(U, MS, M, { metric: m, n: 5, off, codes, guPpy: gp }); if (!r.rows.length) return;
  check(`${name}: 줄마다 실제 계약`, r.rows.every(d => d.real && U.some(u => u[0] === d.code && u[1] === d.dong && u[2] === d.apt && u[11].some(t => String(t[0]) === d.date && t[3] === d.price && t[1] === d.area))), r.rows);
  const V = r.rows.map(d => val(m, d.area, d.price)); check(`${name}: 순서`, V.every((v, i) => !i || v <= V[i - 1] * (v < 0 ? 0.999999 : 1.000001)), V);
  if (off) return;
  const last = V[V.length - 1], shown = new Map(); r.rows.concat(r.over || []).forEach(d => { const k = key(d), v = val(m, d.area, d.price); if (!shown.has(k) || v > shown.get(k)) shown.set(k, v); });
  const lost = []; for (const u of U) for (const t of u[11] || []) { if (String(t[0]) < r.f8 || String(t[0]) > r.t8 || !(t[3] > 0) || !(t[1] > 0) || (m === 'lo' && t[1] < 40)) continue; nDeal++; const v = val(m, t[1], t[3]); if (r.rows.length === 5 && v <= last + Math.abs(last) * 1e-9) continue; const s = shown.get([u[0], u[1], u[8] || '', u[2]].join('|')); if (s == null || s < v - Math.abs(v) * 1e-9) lost.push([u[1], u[2], t]); }
  check(`${name}: 더 ${m === 'lo' ? '싼' : '비싼'} 실제 거래가 말없이 빠지지 않음`, !lost.length, { n: lost.length, lost: lost.slice(0, 3), last }); nOver += (r.over || []).length;
  const C = R.card(r, { name }, m, c => IX.sgg[c].name); check(`${name}: 카드에 모두`, (C.notRanked || []).length === (r.over || []).length && (!(r.over || []).length || /순위에 넣지 않은/.test(C.ex)), C.ex);
}
(async () => {
  for (const s of IX.sido) { const cs = Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === s.name), by = Object.fromEntries(cs.map(c => [c, unitsOf(c).filter(u => Array.isArray(u[11]))])), U = [].concat(...Object.values(by));
    for (const m of ['hi', 'pp', 'lo']) { for (const off of [0, 5]) one(`${s.short} ${m} ${off}`, U, null, m, off); for (const c of cs) one(`${s.short} ${IX.sgg[c].name} ${m}`, by[c], [c], m, 0); } }
  /* 비서 도구·사실표까지 */
  const L = (area, days) => days.map(d => [d[0], area, 7, d[1], 0, 0]), mk = (apt, area, days) => { const c = Array(36).fill(0), v = Array(36).fill(0); days.forEach(d => { const i = MS.indexOf(String(d[0]).slice(0, 6)); if (i >= 0) { c[i]++; v[i] = Math.round(d[1] * PY / area); } }); return ['27260', '범어동', apt, Math.round(area) + '㎡대', area, 0, v, c.map(x => String.fromCharCode(48 + x)).join(''), apt, null, null, L(area, days)]; };
  /* 비서 도구는 후보 80곳을 받지만 5줄만 보여 줌: 경계는 보이는 줄로 · 6위부터 보기에서 되풀이하지 않음 · 아홉 건 넘어도 사실표에 모두 */
  if (!DIR) { const g = '27260', n6 = (a, p) => [[20261105, p], [20261020, p - 1000], [20261012, p - 2000], [20261007, p - 2000]], T10 = Array.from({ length: 10 }, (x, i) => mk('단지' + i, 120, n6(120, 200000 - i * 10000))), E = U => ({ ix: IX, M, today: '2027-01-02', loadSido: async () => U, loadAux: async p => (p === 'price/' + g ? { units: U } : null) }), run = (U, args) => AT.run({ tool: 'region_rank', args: Object.assign({ region: '대구 수성구', metric: 'hi' }, args) }, E(U));
    const U1 = T10.concat([mk('한건', 110, [[20261021, 145000]])]), a = await run(U1, {}), b = await run(U1, { offset: 5 }); check('보이는 5줄보다 싼 거래는 첫 쪽에 밝히지 않음', a.ok && !a.value.not_ranked, a.value.not_ranked); check('6위부터 보기에서 한 번만 밝힘', b.ok && b.value.not_ranked && b.value.not_ranked.n === 1 && /한건/.test(b.value.not_ranked.rows[0]), b.value && b.value.not_ranked);
    for (const metric of ['hi', 'pp']) { const U2 = T10.concat(Array.from({ length: 14 }, (x, i) => mk('빠짐' + i, 118, [[20261021, 220000 + i * 1000]]))), c = await run(U2, { metric }), f = F.factsOf('region_rank', c).filter(x => /^순위 밖/.test(x.t)); check(`${metric} 순위 밖 14건이 사실표에 모두`, c.value.not_ranked.n === 14 && new Set(f.map(x => x.kind)).size === 14, { n: c.value.not_ranked.n, f: f.length }); } }
  if (!DIR) { const g = '27260', U = [mk('힐스테이트범어', 118.88, [[20261021, 230000]]), mk('힐스테이트범어', 84.92, [[20261103, 183500], [20261012, 178000], [20261007, 172000], [20260923, 176000], [20260910, 175000]]), mk('가단지', 171, [[20261015, 267000], [20261110, 260000]])], E = { ix: IX, M, today: '2027-01-02', loadSido: async () => U, loadAux: async p => (p === 'price/' + g ? { units: U } : null) };
    const r = await AT.run({ tool: 'region_rank', args: { region: '대구 수성구', metric: 'hi' } }, E), N = r.ok && r.value.not_ranked, f = F.factsOf('region_rank', r); check('비서: 힐스테이트범어 118.88㎡ 23억 원을 까닭과 함께', N && N.n === 1 && /힐스테이트범어 전용 118\.88㎡ 23억 원\(2026\.10\.21 계약 7층\) — 최근 6개월 거래가 1건뿐/.test(N.rows[0]), r.value || r); check('사실표에도', f.some(x => /순위 밖 .*118\.88/.test(x.t) && x.v === '23억 원'), f); }
  console.log(`rank-national: ${ok} 통과 · ${bad} 실패 · 견준 거래 ${nDeal.toLocaleString('ko-KR')}건 · 순위 밖이라고 밝힌 거래 ${nOver.toLocaleString('ko-KR')}건${DIR ? ' (실제 원본)' : ''}`); if (bad) process.exitCode = 1;
})();
