/* 비서 예산 찾기의 '매매-전세 차이'가 지도 카드·내 집과 같은지 — 실제 공개 자료로 시·군·구마다 도구를 실제로 실행해 따로 센 정답(gap-own)과 견줌. 시험 이름(-test)이 아니라 자동 시험에는 들어가지 않음
   node tools/gap-budget-nation.js [--only=11680,50110] [--skip=N] [--sec=280] */
'use strict';
const path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), arg = (k, d) => (process.argv.find(a => a.startsWith('--' + k + '=')) || '=' + d).split('=')[1];
const P = A('price-sheet.js'), M = A('mine-core.js'), TL = A('trade-list.js'); Object.assign(globalThis, { JDJ_PRICE: P, JDJ_REP: A('rep-core.js'), JDJ_MINE: M, JDJ_TLIST: TL }); const B = A('asst-budget-search.js'), { own } = require('./gap-own.js');
const U0 = process.env.DATA_URL || 'https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-data/gh-pages/data/', T0 = Date.now(), SEC = +arg('sec', '280'), C = new Map();
const J = p => { if (!C.has(p)) { if (C.size > 60) C.delete(C.keys().next().value); C.set(p, (async () => { for (let k = 0; ; k++) try { const r = await fetch(U0 + p + '.json', { signal: AbortSignal.timeout(40000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (k > 2) throw new Error(p + ' ' + e.message); await new Promise(z => setTimeout(z, 800 * (k + 1))); } })()); } return C.get(p); };
const N = {}, inc = k => { N[k] = (N[k] || 0) + 1; }, ex = [], bad = (k, x) => { inc('다름 · ' + k); if (ex.length < 20) ex.push([k].concat(x)); }, okJ = j => /^(산\s*)?\d+(-\d+)?$/.test(String(j || ''));
(async () => {
  const ix = await J('index'), G = (arg('only', '') ? arg('only', '').split(',') : Object.keys(ix.sgg)).slice(+arg('skip', '0')), lost = []; let done = 0;
  const E = { ix, M, loadSido: async s => ((await J(s)) || {}).units, loadNR: async (f, c) => J(f + '/' + c), loadAux: async p => J(p), loadUnits: async c => ((await J('price/' + c)) || {}).units || [] }, eAll = await P.endAll('apt', p => J(p));
  for (const g of G) { if (Date.now() - T0 > (SEC - 20) * 1000) break; const x = ix.sgg[g]; if (!x) { lost.push(g + ' 공개 이름표에 없음'); done++; continue; } const sh = (ix.sido.find(s => s.name === x.sido) || {}).short; try {
    const pr = await J('price/' + g), rc = await J('price_recent/' + g), rt = await J('rent/' + g); P.RECX[g] = rc && rc.u ? rc : { u: {} }; P.PTO[g] = pr && pr.hist && pr.hist.to ? String(pr.hist.to) : '';
    for (const a of [{ n: 'all' }, { sort: 'gap', n: '10' }, { gap_max: 20000, n: '10' }, { jr_min: 60, jr_max: 90, n: '10' }]) { const q = await B.run(Object.assign({ deal: 'sale', region: sh + ' ' + x.name, wait_ms: 90000 }, a), E); inc('도구 실행'); if (!q.ok) { inc('답 없음(조건에 맞는 곳 없음·되물음) ' + q.why); continue; }
      const txt = JSON.stringify(q); if (/gap_est|jeonse_est|전세 어림/.test(txt)) bad('어림 갭이 남음', [g]);
      for (const it of q.value.items) { inc('후보'); inc('후보 상태 ' + it.jeonse_status); if (/fail|pending/.test(it.jeonse_status)) continue; if (it.jeonse_status === 'nounit') { if (it.gap_real !== undefined) bad('확인 못 한 곳에 숫자', [g, it.dong, it.apt]); continue; }
        const u = pr.units.find(b => b[1] === it.dong && b[2] === it.apt && String(b[8] || '') === it.jibun && b[3] === it.band), r = (rt.units || []).filter(z => z[0] === it.dong && z[1] === it.apt && z[2] === it.band && String(z[3]) === it.jibun), o = okJ(it.jibun) ? own(P.withRecent(u)[11] || [], r.length === 1 ? r[0][10] : [], P.sggLast(g, pr.units, eAll), 0, 1e9).g : null;
        inc('정답과 대조'); const w = o && [o[3], Math.round(o[4] * 100), o[5], o[2], o[9], o[10]], h = it.gap_real === undefined ? null : [it.gap_real, it.jr_pct, it.sale_med, it.jeonse_n, it.jeonse_from, it.jeonse_to]; if (JSON.stringify(w) !== JSON.stringify(h)) bad('정답과 다름', [g, it.dong, it.apt, it.band, w, h]);
        if (a.gap_max && !(it.gap_real <= a.gap_max)) bad('갭 조건 밖', [g, it.apt, it.gap_real]); if (a.jr_min && !(it.jr_pct >= a.jr_min && it.jr_pct <= a.jr_max)) bad('전세가율 조건 밖', [g, it.apt, it.jr_pct]); } }
    done++; } catch (e) { lost.push(g + ' ' + e.message.slice(0, 80)); done++; } }
  console.log('예산 찾기 갭 대조 ' + JSON.stringify(N)); ex.forEach(z => console.log('다름 ' + JSON.stringify(z))); if (lost.length) console.log('멈춘 곳 ' + lost.join(' · '));
  console.log(`예산 찾기 갭 대조: 계획 ${G.length} 가운데 ${done} · 다름 ${Object.keys(N).filter(k => /^다름/.test(k)).reduce((s, k) => s + N[k], 0)} · 멈춘 곳 ${lost.length}`); process.exit(lost.length || done < G.length || ex.length ? 1 : 0);
})();
