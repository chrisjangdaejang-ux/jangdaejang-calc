/* 거래 파일을 마구 깨뜨려, 깨진 자료가 '계약 0건'으로 둔갑하거나 일부만 남은 채 정상으로 보이는지 봄(map-kinds loadDeals)
   실행: NODE_USE_ENV_PROXY=1 N=200 node tools/map-deals-fuzz.js [구코드,…]   공개 자료 GET 만. 씨앗 고정(SEED)
   깨뜨리기: 실제 파일에서 그 건물과 이어진 자리를 골라 지우기·null·글자·숫자글자·음수·소수·무한대·없는 날짜·빈 객체·줄 자르기·줄 빼기·줄 비우기·참거짓. 약속 안의 다른 값으로 바뀐 것은 모양으로 알 수 없어 따로 셈 */
'use strict';
const K = require('../assets/map-kinds.js'), B = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/', N = +process.env.N || 200; let seed = +process.env.SEED || 20270102;
const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return Math.floor(seed / 0x7fffffff * n) % n; }, J = async p => { for (let i = 0; i < 4; i++) { try { const r = await fetch(B + p); if (r.ok) return r.json(); if (r.status === 404) return null; } catch (e) { /* 다시 */ } await new Promise(z => setTimeout(z, 800)); } throw new Error(p); };
const jb = x => String(x == null ? '' : x).trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, '');
/** 이 건물과 이어진 자리 [담은 것, 열쇠, 이름] 모두(계약 줄·줄 안의 칸·배열·머리) */
function spots(p, j, it, dl) {
  const o = [], add = (c, k, n) => o.push([c, k, n]), rows = (c, k, w) => { const L = c[k]; add(c, k, 'arr'); if (!Array.isArray(L)) return; for (let q = 0; q < Math.min(6, L.length); q++) { const i = rnd(L.length); add(L, i, 'row'); for (let z = 0; z < w; z++) add(L[i], z, 'cell'); } };
  if (/^rent/.test(p)) { add(j, 'units', 'top'); j.units.forEach((u, i) => { if (u[0] !== it.dong || (it.kind === 'o' || it.bld) && jb(u[3]) !== jb(it.jibun) || it.bld && u[1] !== it.bname) return; add(j.units, i, 'unit'); for (const h of [0, 1, 2, 3, 4]) add(u, h, 'head'); rows(u, 10, 6); }); }
  else if (/^offi/.test(p)) { add(j, 'units', 'top'); const i = j.units.findIndex(u => u.d === it.dong && jb(u.j) === jb(it.jibun)); if (i >= 0) { const u = j.units[i]; add(j.units, i, 'unit'); for (const h of ['d', 'j', 'n']) add(u, h, 'head'); if (dl === 's') rows(u, 't', 6); } }
  else if (/^villa\/h/.test(p)) { add(j, 'ta', 'top'); for (const k in j.ta) { const [d, q, n] = k.split('|'); if (d === it.dong && (!it.bld || jb(q) === jb(it.jibun) && n === it.bname)) rows(j.ta, k, 5); } }
  else { const e = j.e[it.dong]; add(j, 'e', 'top'); if (dl === 's') { add(j, 'ta', 'top'); j.ta.forEach((x, i) => { if (x[1] === it.dong && o.length < 60) { add(j.ta, i, 'row'); for (let z = 0; z < 9; z++) add(x, z, 'cell'); } }); } if (e) { add(j.e, it.dong, 'unit'); rows(e, dl === 's' ? 'sold' : 'rl', dl === 's' ? 9 : 6); } }
  return o;
}
const MUT = [['줄 빼기', (c, k) => { if (Array.isArray(c[k]) && Array.isArray(c[k][0])) c[k].splice(rnd(c[k].length), 1); else c[k] = null; }], ['줄 비우기', (c, k) => { c[k] = Array.isArray(c[k]) ? [] : null; }], ['지움', (c, k) => Array.isArray(c) ? c.splice(k, 1, undefined) : delete c[k]], ['null', (c, k) => c[k] = null], ['글자', (c, k) => c[k] = 'BAD'], ['빈 객체', (c, k) => c[k] = {}], ['숫자', (c, k) => c[k] = 7], ['음수', (c, k) => c[k] = -5.5], ['소수', (c, k) => c[k] = 1.25], ['무한대', (c, k) => c[k] = Infinity], ['NaN', (c, k) => c[k] = NaN],
  ['없는 날짜', (c, k) => c[k] = 20261399], ['숫자글자', (c, k) => c[k] = String(c[k])], ['참', (c, k) => c[k] = true], ['겹배열', (c, k) => c[k] = [[c[k]]]], ['자름', (c, k) => { if (Array.isArray(c[k])) c[k] = c[k].length && Array.isArray(c[k][0]) ? c[k].map(r => r.slice(0, 2)) : c[k].slice(0, 2); else c[k] = null; }]];
(async () => {
  const gs = (process.argv[2] || '11680,26350,41570,48121,50110,36110').split(','), T = {}, bad = []; let n = 0, same = 0;
  for (const g of gs) { const C = {}, get0 = async p => p in C ? C[p] : (C[p] = JSON.stringify(await J(p))), items = [];
    for (const k of ['o', 'v', 'd']) { const j = await J('pmap/' + k + '/' + g + '.json'); if (!j) continue; const mk = { o: [j.b, K.offiItem], v: [j.b || [], K.villaBld], d: [j.dn, K.houseDong] }[k]; for (let i = 0; i < 12 && mk[0].length; i++) items.push(mk[1](mk[0][rnd(mk[0].length)], j, g)); if (k === 'v') for (let i = 0; i < 3; i++) items.push(K.villaDong(j.dn[rnd(j.dn.length)], j, g)); }
    const W = []; for (const it of items) for (const dl of ['s', 'j', 'w']) { let used = ''; const r = await K.loadDeals(it, dl, async p => { const t = await get0(p), x = JSON.parse(t); if (x) used = p; return x; }); if (r.st === 'ok') W.push([it, dl, used, r.list.length, JSON.stringify(r.list)]); }
    for (let i = 0; i < N && W.length; i++) { const [it, dl, p, cnt, txt] = W[rnd(W.length)], j = JSON.parse(C[p]), S = spots(p, j, it, dl), [c, k, kind] = S[rnd(S.length)], [nm, f] = MUT[rnd(MUT.length)], before = JSON.stringify(c[k]); f(c, k); if (JSON.stringify(c[k]) === before && nm !== '무한대' && nm !== 'NaN') { same++; continue; }
      const again = async q => q === p ? j : JSON.parse(await get0(q)), r = await K.loadDeals(it, dl, again), swap = kind === 'cell' && dl !== 's' && r.st !== 'no' && r.list.length === cnt - 1 && (await K.loadDeals(it, dl === 'j' ? 'w' : 'j', again)).st === 'ok';   // 월세 0 ↔ 약속 안의 금액: 전세가 월세로 옮겨 감(모양으로는 알 수 없음)
      const out = swap ? '약속 안의 다른 값' : r.st === 'no' ? '못 읽음' : r.st === 'zero' ? '0건으로 둔갑' : r.list.length < cnt ? '줄이 줄었는데 정상' : JSON.stringify(r.list) === txt ? '값 그대로' : '약속 안의 다른 값'; n++; const q = kind + ' ' + out; T[q] = (T[q] || 0) + 1;
      if (/둔갑|줄었/.test(out)) bad.push([g, it.kind, it.dong, dl, p, kind, String(k), nm, before && before.slice(0, 60), out]); } }
  console.log(`깨뜨린 것 ${n}(바뀐 것이 없어 뺀 것 ${same}) · 둔갑하거나 줄어든 것 ${bad.length}`); for (const k of Object.keys(T).sort()) console.log(' ', k, T[k]); bad.slice(0, 15).forEach(b => console.log(' ', b.join(' | '))); process.exit(!n || bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
