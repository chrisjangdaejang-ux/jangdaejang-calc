/* 매매-전세 차이·전세가율·월세 수익률의 따로 센 정답 — 전국 대조(gap-nation)와 실제 화면 시험(name-links-screen-test)이 함께 씀. 제품 파일을 하나도 부르지 않음 */
'use strict';
/* 따로 센 정답(제품의 계산 함수를 쓰지 않음): 거래 묶음과 끝 날·면적 범위만 받아 날짜 → 가운데값 → 차이·비율·수익률. 못 내면 null */
const back = (d, n) => { const y = +d.slice(0, 4), m = +d.slice(4, 6), da = +d.slice(6), L = (Y, M) => new Date(Date.UTC(Y, M, 0)).getUTCDate(), t = y * 12 + m - 1 - n, Y = Math.floor(t / 12), M = t % 12 + 1, z = new Date(Date.UTC(Y, M - 1, da === L(y, m) ? L(Y, M) : Math.min(da, L(Y, M))) + 864e5); return z.toISOString().slice(0, 10).replace(/-/g, ''); };
const md = a => { const b = a.slice().sort((x, y) => x - y), n = b.length, h = n >> 1; return n % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
const r2 = x => Math.round(x * 100) / 100;
/* → { g: [기간, 매매 건수, 전세 건수, 차이, 비율, 매매값, 전세값, 매매 전용, 전세 전용, 첫날, 끝날] | null, y: [기간, 매매 건수, 월세 건수, 수익률, 매매값, 보증금, 월세, 월세 전용, 첫날, 끝날] | null } — '신규'(0)라고 적힌 전월세만(갱신 1·미기재 2 는 뺌) */
function own(sale, rent, to, lo, hi) {
  const A = a => a >= lo && a < hi, S = sale.filter(t => +t[3] > 0 && A(+t[1])).map(t => ({ d: String(t[0]), v: +t[3], a: +t[1] })), N2 = rent.filter(t => t[5] === 0 && A(+t[1])).map(t => ({ d: String(t[0]), dep: +t[3] || 0, mon: +t[4] || 0, a: +t[1] }));
  const two = Q => { for (const m of [3, 12]) { const f = back(to, m), s = S.filter(t => t.d >= f && t.d <= to), q = Q.filter(t => t.d >= f && t.d <= to); if (m === 3 && (s.length < 5 || q.length < 5)) continue; if (!s.length || !q.length) return null;
    const sa = r2(md(s.map(t => t.a))), qa = r2(md(q.map(t => t.a))); return Math.abs(sa - qa) > Math.max(3, sa * .06) ? null : { m, f, ns: s.length, nq: q.length, sale: Math.round(md(s.map(t => t.v))), dep: Math.round(md(q.map(t => t.dep))), mon: md(q.map(t => t.mon)), sa, qa }; } };
  const g = two(N2.filter(t => !t.mon && t.dep > 0)), y = two(N2.filter(t => t.mon > 0));
  return { g: g && [g.m, g.ns, g.nq, g.sale - g.dep, +(g.dep / g.sale).toFixed(6), g.sale, g.dep, g.sa, g.qa, g.f, to], y: y && y.sale > y.dep ? [y.m, y.ns, y.nq, +(y.mon * 12 / (y.sale - y.dep)).toFixed(6), y.sale, y.dep, y.mon, y.qa, y.f, to] : null };
}
/* 값을 못 내는 까닭(1년 창·그 면적대): [차이, 수익률] — '매매 없음' · '신규 전세 없음(갱신·미기재만 있음)' · … · '크기가 달라 견주지 않음' · 값이 나오면 '' */
function cause(sale, rent, to, lo, hi) {
  const f = back(to, 12), I = t => String(t[0]) >= f && String(t[0]) <= to && +t[1] >= lo && +t[1] < hi, s = sale.filter(t => +t[3] > 0 && I(t)).length, o = own(sale, rent, to, lo, hi), Q = rent.filter(I);
  const one = (nm, ok, is) => { if (ok) return ''; const q = Q.filter(is), n = q.filter(t => t[5] === 0).length, x = q.length - n ? '(갱신·미기재만 있음)' : ''; return !s && !n ? `매매·신규 ${nm} 모두 없음` : !s ? '매매 없음' : !n ? `신규 ${nm} 없음${x}` : nm === '월세' && !tooFar(sale, rent, to, lo, hi, is) ? '보증금이 매매가 이상' : '크기가 달라 견주지 않음'; };
  return [one('전세', o.g, t => !(+t[4] > 0) && +t[3] > 0), one('월세', o.y, t => +t[4] > 0)];
}
function tooFar(sale, rent, to, lo, hi, is) { for (const m of [3, 12]) { const f = back(to, m), I = t => String(t[0]) >= f && String(t[0]) <= to && +t[1] >= lo && +t[1] < hi, s = sale.filter(t => +t[3] > 0 && I(t)), q = rent.filter(t => t[5] === 0 && is(t) && I(t)); if (m === 3 && (s.length < 5 || q.length < 5)) continue; if (!s.length || !q.length) return false; const a = r2(md(s.map(t => +t[1]))), b = r2(md(q.map(t => +t[1]))); return Math.abs(a - b) > Math.max(3, a * .06); } return false; }
/* 국토교통부 연도별 원자료(tx, 해제 제외)에서 같은 건물 거래를 다시 찾음 → 공개 파일에 빠진 것이 있는지. T 대상 · W = want 결과 · RAW(종류, 구, 연도) → 줄[] | null(못 받음)
   → { st: '원자료도 같음' | '공개 파일에 빠짐' | '확인 못 함', miss } */
const RAWR = { orent: 1, vrent: 1, rent: 1 };
async function rawCheck(T, W, RAW) {
  const R = W && W.raw; if (!R || !R.end) return { st: '확인 못 함', miss: 0 }; const f = back(R.end, 12), ys = []; for (let y = +f.slice(0, 4); y <= +R.end.slice(0, 4); y++) ys.push(y); let miss = 0, ex = '';
  for (const k of R.kind) { const L = []; for (const y of ys) { const z = await RAW(k, T.g, y); if (!z) return { st: '확인 못 함', miss: 0 }; L.push(...z); }
    const isR = !!RAWR[k], pub = (isR ? R.rent : R.sale).filter(t => String(t[0]) >= f && String(t[0]) <= R.end), key = (d, a, v, m) => [d, (+a).toFixed(2), v, m || 0].join('|'), P = new Map(); pub.forEach(t => { const q = key(t[0], t[1], +t[3], isR ? +t[4] || 0 : 0); P.set(q, (P.get(q) || 0) + 1); });
    for (const t of L) { if (String(t[0]) < f || String(t[0]) > R.end || t[1] !== T.d || jb(t[2]) !== jb(T.j)) continue; if (k !== 'offi' && k !== 'orent' ? bare(t[3]) !== bare(T.n) : T.nm && bare(t[3]) !== bare(T.nm)) continue; if ((k === 'apt' || k === 'rent') && T.b && bandOf(+t[4]) !== T.b) continue;
      const vi = k === 'villa' ? [t[7], 0] : isR ? [t[6], t[7] || 0] : [t[6], 0], q = key(t[0], t[4], +vi[0], +vi[1]), n = P.get(q) || 0; if (n) P.set(q, n - 1); else { miss++; ex = ex || k + ' ' + t[0]; } } }
  return { st: miss ? '공개 파일에 빠짐' : '원자료도 같음', miss, ex };
}
const bandOf = a => { const b = BANDS.find(x => a >= x[0] && a < x[1]); return b ? b[2].replace('45㎡ 미만', '40㎡ 이하') : ''; };
/* 화면에 나와야 할 것: 공개 원자료에서 그 부동산의 매매·전월세만 모아 면적대마다 → { bands: [{ band, g, y }] } · why 면 값을 내면 안 되는 까닭 · null 대상 아님. T = 이름 누르기 시험의 대상, J(경로) = 공개 JSON */
const BANDS = [[0, 45, '45㎡ 미만'], [45, 55, '49㎡대'], [55, 65, '59㎡대'], [65, 80, '74㎡대'], [80, 90, '84㎡대'], [90, 105, '99㎡대'], [105, 125, '114㎡대'], [125, 150, '135㎡대'], [150, 1e9, '150㎡ 이상']];
const jb = x => String(x || '').trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, ''), eom = m => { m = String(m || ''); return /^\d{6}$/.test(m) ? m + String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(4), 0)).getUTCDate()).padStart(2, '0') : ''; };
/* 건물 이름의 알맹이: 빈칸, 끝에 붙은 (지번), 끝의 '아파트'·'오피스텔' 을 뗀 것 */
function bare(n) { let x = String(n || '').split(/\s+/).join(''); const m = /^(.*)\((산?[0-9-]+)\)$/.exec(x); if (m) x = m[1]; for (const t of ['아파트', '오피스텔']) if (x.endsWith(t)) { x = x.slice(0, -t.length); break; } return x; }
async function want(T, J, X) {
  const g = T.g, k = ({ '#res': 'a', '#ofRes': 'o', '#vlRes': 'v' })[T.sec]; if (T.p !== 'mine' || !k || !X) return null;
  const RD = await J('rent/' + (k === 'a' ? '' : k + '/') + g); if (!RD) return null;
  if (k === 'a') { const r = RD.units.filter(u => u[0] === T.d && u[1] === T.n && u[2] === T.b && String(u[3]) === T.j), ok = /^(산\s*)?\d+(-\d+)?$/.test(jb(T.j)), z = ok ? own(X.deals.map(t => [t[0], t[1], 0, t[2]]), r.length === 1 ? r[0][10] || [] : [], X.end, 0, 1e9) : { g: null, y: null }, cs = ok ? cause(X.deals.map(t => [t[0], t[1], 0, t[2]]), r.length === 1 ? r[0][10] || [] : [], X.end, 0, 1e9) : null; return { bands: [Object.assign({ band: T.b.replace('40㎡ 이하', '45㎡ 미만'), why: cs }, z)], raw: { kind: ['apt', 'rent'], sale: X.deals.map(t => [t[0], t[1], 0, t[2]]), rent: r.length === 1 ? r[0][10] || [] : [], end: X.end } }; }
  if (!/^(산\s*)?\d+(-\d+)?$/.test(jb(T.j))) return { bands: [], why: 1 };
  let sale = [], nm = null; if (k === 'o') { const L = ((await J('offi/' + g)) || { units: [] }).units.filter(u => u.d === T.d && jb(u.j) === jb(T.j)); nm = L.length ? bare(L[0].n) : null; sale = L.filter(u => bare(u.n) === nm).flatMap(u => u.t || []); }
  else { const ta = ((await J('villa/h/' + g)) || {}).ta; if (ta && Object.keys(ta).length) { for (const q in ta) { const z = q.split('|'); if (z[0] === T.d && jb(z[1]) === jb(T.j) && z.slice(2).join('|') === (T.n || '')) sale = sale.concat(ta[q]); } } else sale = X.deals.map(t => [t[0], t[1], 0, t[2]]); }
  const rent = RD.units.filter(u => u[0] === T.d && jb(u[3]) === jb(T.j) && (k === 'o' ? nm === null || bare(u[1]) === nm : (u[1] || '') === (T.n || ''))).flatMap(u => u[10] || []), TX = await J('tx/index'), E = String((((TX || {}).kinds || {})[k === 'o' ? 'offi' : 'villa'] || {}).last || '') || eom(RD.to), L = X.last, end = L && L >= back(E > L ? E : L, 3) ? L : E, f = back(end, 12);
  return { bands: BANDS.map(b => Object.assign({ band: b[2], any: sale.concat(rent.filter(t => t[5] === 0)).some(t => String(t[0]) >= f && String(t[0]) <= end && +t[1] >= b[0] && +t[1] < b[1]) }, own(sale, rent, end, b[0], b[1]), { why: cause(sale, rent, end, b[0], b[1]) })).filter(b => b.any), raw: { kind: k === 'o' ? ['offi', 'orent'] : ['villa', 'vrent'], sale, rent, end } };
}
module.exports = { cause, rawCheck, bare, own, want, back };
