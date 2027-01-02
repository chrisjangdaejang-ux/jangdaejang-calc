/* 매매-전세 차이·전세가율·월세 수익률 전국 대조(대표 2027-01-02) — 실제 공개 자료로 지도 카드·내 집·내 비서가 쓰는 길을 각각 돌려 같은 값인지 셈. 시험 이름(-test)이 아니라서 자동 시험에는 들어가지 않음
   node tools/gap-nation.js [--skip=N] [--sec=280] [--only=11680,50110]
   · 아파트: 내 집·지도(price-sheet gapCalc) ↔ 내 비서(recent_trades 도구를 실제로 실행) · 오피스텔·빌라: 지도 카드(pmap 항목) ↔ 내 집(건물 자료) ↔ 내 비서(villa_gap 은 같은 함수·같은 파일)
   · 값에 쓴 거래 건수를 지도 카드 '실거래 한 건씩' 목록(map-kinds)에서 따로 센 건수와 대조 */
'use strict';
const path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), arg = (k, d) => (process.argv.find(a => a.startsWith('--' + k + '=')) || '=' + d).split('=')[1];
const P = A('price-sheet.js'), R = A('rep-core.js'), K = A('map-kinds.js'), AT = A('assistant-tools.js'), M = A('mine-core.js'), CORE = A('ask-core.js'), B = process.env.DATA_URL || 'https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-data/gh-pages/data/', T0 = Date.now(), SEC = +arg('sec', '280');
const J = async (p, opt) => { for (let k = 0; ; k++) try { const r = await fetch(B + p + '.json', { signal: AbortSignal.timeout(40000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (k > 2) throw new Error(p + ' ' + e.message); await new Promise(z => setTimeout(z, 800 * (k + 1))); } };
const N = {}, inc = (k, n) => { N[k] = (N[k] || 0) + (n === undefined ? 1 : n); }, ex = [], bad = (k, x) => { inc('다름 · ' + k); if (ex.length < 25) ex.push([k].concat(x)); }, why = v => (v.ok ? (v.few ? '값(참고)' : '값') : v.why.replace(/\(.*\)/g, '').trim());
(async () => {
  const ix = await J('index'), G = (arg('only', '') ? arg('only', '').split(',') : Object.keys(ix.sgg)).slice(+arg('skip', '0')); let done = 0; const lost = [];
  for (const g of G) { if (Date.now() - T0 > (SEC - 14) * 1000) break;
    try {
      const [pr, pc, rt, of, ro, po, vh, vd, rv, pv] = await Promise.all(['price/', 'price_recent/', 'rent/', 'offi/', 'rent/o/', 'pmap/o/', 'villa/h/', 'villa/', 'rent/v/', 'pmap/v/'].map(x => J(x + g)));
      if (pr) { P.RECX[g] = pc || { u: {} }; P.PTO[g] = pr.hist && pr.hist.to ? String(pr.hist.to) : '';
        const RM = new Map(((rt && rt.units) || []).map(u => [[u[0], u[1], u[2], String(u[3])].join('|'), u]));
        const E = { M, A: CORE, ix, months: pr.months || ix.months, today: new Date().toISOString().slice(0, 10), loadUnits: async () => pr.units, loadRent: async () => rt, loadAux: async p => (p === 'price_recent/' + g ? pc : null), loadNR: async () => null, sggList: [], sidoList: [] };
        for (const u of pr.units) { const r = RM.get([u[1], u[2], u[3], String(u[8])].join('|')), v = P.gapCalc(u, pr.units, r ? r[10] : []); inc('아파트 평형'); inc('아파트 · ' + why(v)); if (v.yld != null) inc('아파트 · 수익률 있음');
          if (v.ok) { const rp = P.bandRep(u, pr.units); if (rp && rp.m === v.m && rp.med !== v.sale) bad('아파트 매매값 ↔ 대표값', [g, u[1], u[2], u[3], v.sale, rp.med]); }
          const a = await AT.TOOLS.recent_trades.run({ danji: { code: g, dong: u[1], jibun: String(u[8] || ''), apt: u[2], sd: '' }, area: u[4] }, E).catch(e => ({ ok: false, why: e.message })); if (!a.ok || !a.value || a.value.band !== u[3]) { inc('아파트 · 내 비서가 그 평형을 답하지 않음'); continue; }
          inc('아파트 지도·내 집 ↔ 내 비서 대조'); const q = a.value.gap; if (!q) { bad('아파트 내 비서에 차이 칸 없음', [g, u[1], u[2], u[3]]); continue; }
          if (q.ok !== v.ok || q.gap !== v.gap || (v.ok && a.value.jeonseRatio && a.value.jeonseRatio.pct !== Math.round(v.r * 100)) || q.yld !== (v.yld != null ? Math.round(v.yld * 1000) / 10 : null)) bad('아파트 지도·내 집 ↔ 내 비서', [g, u[1], u[2], u[3], v.gap, q.gap, v.yld, q.yld]); } }
      const cmp = (kn, mine, card) => { const a = JSON.stringify(mine.bands), b = JSON.stringify(card.bands); inc(kn + ' 지도 카드 ↔ 내 집 대조(건물)'); if (a !== b) return false; return true; };
      const count = (kn, res) => { inc(kn + ' 건물'); if (res.bands.some(v => v.ok)) inc(kn + ' 건물 가운데 차이 값 있음'); for (const v of res.bands) { inc(kn + ' 면적대'); inc(kn + ' · ' + why(v)); if (v.yld != null) inc(kn + ' · 수익률 있음'); } };
      const listN = (kn, res, sale, jeon, id) => { for (const v of res.bands) { const s = sale.filter(t => R.areaBand(t.area) === v.band && String(t.d) >= v.from && String(t.d) <= v.to).length, j = jeon.filter(t => R.areaBand(t.area) === v.band && t.ct !== '갱신' && String(t.d) >= v.from && String(t.d) <= v.to).length; inc(kn + ' 카드 목록과 건수 대조(면적대)'); if (s !== v.ns || j !== v.nj) bad(kn + ' 카드 목록 건수', [g].concat(id, v.band, s, v.ns, j, v.nj)); } };
      if (of) { const D = { offi: of, rent: ro }, C = new Map(((po && po.b) || []).map(r => K.offiItem(r, po, g)).map(it => [it.okey, it])); for (const u of of.units || []) { const res = P.gapBands('o', D, { dong: u.d, jibun: u.j, name: u.n }); count('오피스텔', res); const it = C.get(`${u.d}|${u.j || '#' + u.n}`); if (!it) { inc('오피스텔 · 지도에 없는 건물'); continue; } if (!cmp('오피스텔', res, P.gapBands('o', D, { dong: it.dong, jibun: it.jibun, name: it.jibun ? it.name : u.n }))) bad('오피스텔 지도 ↔ 내 집', [g, u.d, u.j, u.n]); listN('오피스텔', res, K.offiDeals(it, of, ro, 's'), K.offiDeals(it, of, ro, 'j'), [u.d, u.j]); } }
      if (vd) { const D = { vh, villa: vd, rent: rv }, C = new Map(((pv && pv.b) || []).map(r => K.villaBld(r, pv, g)).map(it => [it.vkey, it])); for (const b of vd.b || []) { const res = P.gapBands('v', D, { dong: b.d, jibun: b.j, name: b.n || '' }); count('빌라', res); const it = C.get(`${b.d}|${b.j}|${b.n || ''}`); if (!it) { inc('빌라 · 지도에 건물별로 없음(동 요약만)'); continue; } if (!cmp('빌라', res, P.gapBands('v', D, { dong: it.dong, jibun: it.jibun, name: it.bname }))) bad('빌라 지도 ↔ 내 집', [g, b.d, b.j, b.n]); } }
      delete P.RECX[g]; done++; inc('시·군·구'); for (const [k, x] of [['아파트', pr], ['오피스텔', of], ['빌라', vd]]) if (!x) inc(k + ' 자료 없는 시·군·구');
    } catch (e) { lost.push(g + ' ' + String(e.message).slice(0, 60)); done++; } }
  console.log('갭 전국 대조 ' + JSON.stringify(N)); ex.forEach(x => console.log('다름 ' + JSON.stringify(x))); if (lost.length) console.log('자료 못 받음 ' + lost.join(' · '));
  console.log(`갭 전국 대조: 계획 ${G.length} 가운데 ${done} · 다름 ${Object.keys(N).filter(k => /^다름/.test(k)).reduce((s, k) => s + N[k], 0)} · 자료 못 받은 곳 ${lost.length}` + (done < G.length ? ` · 못 돌린 것 ${G.length - done}` : '')); process.exit(lost.length || done < G.length || ex.length ? 1 : 0);
})();
