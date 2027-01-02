/* 매매-전세 차이·전세가율·월세 수익률의 따로 센 정답 — 전국 대조(gap-nation)와 실제 화면 시험(name-links-screen-test)이 함께 씀. 제품 파일을 하나도 부르지 않음 */
'use strict';
/* 따로 센 정답(제품의 계산 함수를 쓰지 않음): 거래 묶음과 끝 날·면적 범위만 받아 날짜 → 가운데값 → 차이·비율·수익률. 못 내면 null */
const back = (d, n) => { const y = +d.slice(0, 4), m = +d.slice(4, 6), da = +d.slice(6), L = (Y, M) => new Date(Date.UTC(Y, M, 0)).getUTCDate(), t = y * 12 + m - 1 - n, Y = Math.floor(t / 12), M = t % 12 + 1, z = new Date(Date.UTC(Y, M - 1, da === L(y, m) ? L(Y, M) : Math.min(da, L(Y, M))) + 864e5); return z.toISOString().slice(0, 10).replace(/-/g, ''); };
const md = a => { const b = a.slice().sort((x, y) => x - y), n = b.length, h = n >> 1; return n % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
function own(sale, rent, to, lo, hi) {
  const A = a => a >= lo && a < hi, S = sale.filter(t => +t[3] > 0 && A(+t[1])).map(t => [String(t[0]), +t[3], +t[1]]), N2 = rent.filter(t => t[5] !== 1 && A(+t[1])).map(t => [String(t[0]), +t[3] || 0, +t[4] || 0, +t[1]]);
  const two = Q => { for (const m of [3, 12]) { const f = back(to, m), s = S.filter(t => t[0] >= f && t[0] <= to), q = Q.filter(t => t[0] >= f && t[0] <= to); if (m === 3 && (s.length < 5 || q.length < 5)) continue; if (!s.length || !q.length) return null; const a = md(s.map(t => t[2])), b = md(q.map(t => t[3])); return Math.abs(Math.round(a * 100) / 100 - Math.round(b * 100) / 100) > Math.max(3, Math.round(a * 100) / 100 * .06) ? null : [m, s.length, q.length, Math.round(md(s.map(t => t[1]))), Math.round(md(q.map(t => t[1]))), md(q.map(t => t[2]))]; } };
  const g = two(N2.filter(t => !t[2] && t[1] > 0)), y = two(N2.filter(t => t[2] > 0)); return { g: g && [g[0], g[1], g[2], g[3] - g[4], +(g[4] / g[3]).toFixed(6)], y: y && y[3] > y[4] ? [y[0], y[1], y[2], +(y[5] * 12 / (y[3] - y[4])).toFixed(6)] : null };
}
/* 화면에 나와야 할 것: 공개 원자료에서 그 부동산의 매매·전월세만 모아 면적대마다 → { bands: [{ band, g, y }] } · why 면 값을 내면 안 되는 까닭 · null 대상 아님. T = 이름 누르기 시험의 대상, J(경로) = 공개 JSON */
const BANDS = [[0, 45, '45㎡ 미만'], [45, 55, '49㎡대'], [55, 65, '59㎡대'], [65, 80, '74㎡대'], [80, 90, '84㎡대'], [90, 105, '99㎡대'], [105, 125, '114㎡대'], [125, 150, '135㎡대'], [150, 1e9, '150㎡ 이상']];
const jb = x => String(x || '').trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, ''), eom = m => { m = String(m || ''); return /^\d{6}$/.test(m) ? m + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(4), 0)).getUTCDate()).padStart(2, '0') : ''; };
async function want(T, J, X) {
  const g = T.g, k = ({ '#res': 'a', '#ofRes': 'o', '#vlRes': 'v' })[T.sec]; if (T.p !== 'mine' || !k || !X) return null;
  const RD = await J('rent/' + (k === 'a' ? '' : k + '/') + g); if (!RD) return null;
  if (k === 'a') { const r = RD.units.filter(u => u[0] === T.d && u[1] === T.n && u[2] === T.b && String(u[3]) === T.j), z = own(X.deals.map(t => [t[0], t[1], 0, t[2]]), r.length === 1 ? r[0][10] || [] : [], X.end, 0, 1e9); return { bands: [Object.assign({ band: T.b.replace('40㎡ 이하', '45㎡ 미만') }, z)] }; }
  if (!/^(산\s*)?\d+(-\d+)?$/.test(jb(T.j))) return { bands: [], why: 1 };
  let sale = []; if (k === 'o') ((await J('offi/' + g)) || { units: [] }).units.forEach(u => { if (u.d === T.d && jb(u.j) === jb(T.j)) sale = sale.concat(u.t || []); });
  else { const ta = ((await J('villa/h/' + g)) || {}).ta; if (ta && Object.keys(ta).length) { for (const q in ta) { const z = q.split('|'); if (z[0] === T.d && jb(z[1]) === jb(T.j) && z.slice(2).join('|') === (T.n || '')) sale = sale.concat(ta[q]); } } else sale = X.deals.map(t => [t[0], t[1], 0, t[2]]); }
  const rent = RD.units.filter(u => u[0] === T.d && jb(u[3]) === jb(T.j) && (k === 'o' || (u[1] || '') === (T.n || ''))).flatMap(u => u[10] || []), E = eom(RD.to), L = X.last, end = L && L >= back(E > L ? E : L, 3) ? L : E, f = back(end, 12);
  return { bands: BANDS.map(b => Object.assign({ band: b[2], any: sale.concat(rent.filter(t => t[5] !== 1)).some(t => String(t[0]) >= f && String(t[0]) <= end && +t[1] >= b[0] && +t[1] < b[1]) }, own(sale, rent, end, b[0], b[1]))).filter(b => b.any) };
}
module.exports = { own, want, back };
