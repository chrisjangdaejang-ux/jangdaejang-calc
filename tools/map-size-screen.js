/* 지도 카드: 고른 평형이 말풍선·요약 줄·목록·그래프에 똑같은지 화면으로 확인(오피스텔·빌라·단독 × 매매·전세·월세 × 전체·소형·중형·대형)
   실행: NODE_USE_ENV_PROXY=1 node tools/map-size-screen.js [구코드,…]   PER=구마다 건물 수(기본 3) · W=390|1280 · SITE_DIR=견줄 화면 코드 폴더 · OUT=결과.json
   공개 자료(github.io)만 GET, 다른 호스트는 막음(운영 서버를 부르지 않음). 정답은 공개 계약 파일에서 이 파일이 따로 셈(화면의 고르기 함수를 부르지 않음) */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const ROOT = process.env.SITE_DIR || path.join(__dirname, '..'), W = +process.env.W || 1280, PER = +process.env.PER || 3, PUB = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }, C0 = new Map();
const pub = p => { if (!C0.has(p)) { if (C0.size > 400) C0.delete(C0.keys().next().value); C0.set(p, fetch(PUB + p).then(async x => [x.status, Buffer.from(await x.arrayBuffer())]).catch(e => { C0.delete(p); throw e; })); } return C0.get(p); };
const js = async p => { for (let i = 0; i < 4; i++) { const [s, b] = await pub(p).catch(() => [0]); if (s === 200) return JSON.parse(b); if (s === 404) return null; C0.delete(p); await new Promise(k => setTimeout(k, 1000)); } throw new Error('못 받음 ' + p); };
const srv = http.createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), send = (c, t, b) => { r.writeHead(c, { 'content-type': t }); r.end(b); };
  try { if (u.startsWith('/jangdaejang-calc/')) { let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); return fs.existsSync(f) && fs.statSync(f).isFile() ? send(200, TY[path.extname(f)] || 'application/octet-stream', /map\/index\.html$/.test(f) ? fs.readFileSync(f, 'utf8').replace('function after(){', 'window.__ev = c => eval(c);\nfunction after(){') : fs.readFileSync(f)) : send(404, 'text/plain', ''); }
    const p = u.replace('/jangdaejang-data/data/', ''), [c, b] = await pub(p); send(c, TY[path.extname(p)] || 'application/octet-stream', b); } catch (e) { send(502, 'text/plain', ''); } });
const jb = x => String(x == null ? '' : x).trim().replace(/^0+(?=\d)/, '').replace(/-0*$/, ''), so = a => !(+a > 0) ? '' : +a < 60 ? 's' : +a <= 85 ? 'm' : 'l', med = a => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2; };
/** 정답 계약 줄 [{d, area, band, dep, rent, amt}] — 공개 파일에서 바로 */
async function truth(x, g, dl) {
  if (x.k === 'o') { if (dl === 's') { const u = ((await js('offi/' + g + '.json')) || { units: [] }).units.find(y => y.d === x.dong && jb(y.j) === jb(x.jibun) && (jb(x.jibun) || y.n === x.name)); return ((u && u.t) || []).filter(t => +t[3] > 0).map(t => ({ d: t[0], area: t[1], amt: +t[3] })); }
    return rent(await js('rent/o/' + g + '.json'), u => u[0] === x.dong && jb(u[3]) === jb(x.jibun), dl); }
  const inB = (d, j, n) => x.bld ? d === x.dong && jb(j) === jb(x.jibun) && (n || '') === x.name : d === x.dong;
  if (dl === 's') { const h = await js('villa/h/' + g + '.json'), o = []; for (const k in (h && h.ta) || {}) { const [d, j, n] = k.split('|'); if (inB(d, j, n)) for (const t of h.ta[k]) if (+t[3] > 0) o.push({ d: t[0], area: t[1], amt: +t[3] }); } return o; }
  return rent(await js('rent/v/' + g + '.json'), u => inB(u[0], u[3], u[1]), dl);
}
const rent = (doc, f, dl) => ((doc || {}).units || []).filter(f).flatMap(u => (u[10] || []).map(t => ({ d: t[0], area: t[1], band: u[2], dep: +t[3] || 0, rent: +t[4] || 0 }))).filter(t => dl === 'j' ? t.rent === 0 && t.dep > 0 : t.rent > 0);
(async () => {
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); const IX = await js('index.json'), by = {}; for (const g in IX.sgg) (by[IX.sgg[g].sido] = by[IX.sgg[g].sido] || []).push(g);
  const gs = process.argv[2] ? process.argv[2].split(',') : Object.values(by).flatMap(L => { L.sort(); return [L[0], L[Math.floor(L.length / 2)]].filter((g, i, a) => a.indexOf(g) === i); });
  const T = { 본것: 0, 맞음: 0, 틀림: 0, 거래없음: 0, 빈카드: 0 }, bad = [], R = {}; let i = 0, ran = 0;
  await Promise.all([0, 1, 2].map(async w => { await new Promise(k => setTimeout(k, w * 1000)); const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: W, height: 850 }, isMobile: W < 700, hasTouch: W < 700, locale: 'ko-KR', serviceWorkers: 'block' }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    while (i < gs.length) { const g = gs[i++], po = await js('pmap/o/' + g + '.json'), pv = await js('pmap/v/' + g + '.json'), pd = await js('pmap/d/' + g + '.json'), pick = (L, n) => { L = L || []; const o = []; for (let k = 0; k < Math.min(n, L.length); k++) o.push(L[Math.floor(k * L.length / n)]); return o; };
      const multi = ((po && po.b) || []).filter(b => new Set((b[9] || []).map(r => so(r[1]))).size > 1).sort((a, b) => b[8] - a[8]), X = [];
      for (const r of pick(multi, PER).concat(pick((po && po.b) || [], 1))) X.push({ k: 'o', r, f: 'offiItem', dong: r[0], jibun: r[1], name: r[2], bands: (r[9] || []).map(b => [b[0], b[1]]) });
      for (const r of pick((pv && pv.b) || [], PER)) X.push({ k: 'v', bld: 1, r, f: 'villaBld', dong: r[0], jibun: r[1], name: r[2] || '' });
      for (const r of pick((pv && pv.dn) || [], 1)) X.push({ k: 'v', r, f: 'villaDong', dong: r[0], name: '' });
      const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
      await pg.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/?f=1`, { waitUntil: 'load', timeout: 60000 }); await pg.waitForFunction(() => window.__ev && window.__ev('!!(MAP && IX)') && window.JDJ_MAPK, null, { timeout: 30000 });
      for (const x of X) for (const dl of ['s', 'j', 'w']) { const all = await truth(x, g, dl); for (const sz of ['', 's', 'm', 'l']) {
        const v = await pg.evaluate(async ([x, dl, sz, g, head]) => { const e = window.__ev; window.__x = JDJ_MAPK[x.f](x.r, head, g); e(`S.dl = ${JSON.stringify(dl)}; S.size = ${JSON.stringify(sz)}; openKindCard(window.__x)`); const t0 = Date.now(); while (Date.now() - t0 < 20000 && !/거래|계약|자료/.test((document.getElementById('kdB') || {}).innerText || '')) await new Promise(k => setTimeout(k, 15));
          const nm = { s: '매매', j: '전세', w: '월세' }[dl], dt = [...document.querySelectorAll('#sheet dl.kv dt')].find(d => d.textContent === nm), rows = e('KG.list').map(t => [t.d, t.area, t.amt || 0, t.dep || 0, t.rent || 0]), sr = e(`kindSeries(KG.list, KG.deal, ${JSON.stringify(x.k)}, '')`), b = JDJ_MAPK.valueOf(window.__x, dl, sz);
          return { head: (document.querySelector('#kdB .kdl-c') || {}).innerText || '', note: (document.getElementById('kdB') || {}).innerText.slice(0, 120), sum: dt ? dt.nextElementSibling.innerText.replace(/\s+/g, ' ') : '', rows, gh: (document.querySelector('#kgV h3') || {}).innerText || '', gv: sr && sr.a.length ? sr.a[sr.a.length - 1] : 0, gm: sr && sr.months.length ? sr.months[sr.months.length - 1] : '', bub: b.main || b.old, bband: b.band || '', over: document.documentElement.scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('#kdSz button')].filter(b => b.getBoundingClientRect().height < 32).length }; }, [x, dl, sz, g, Object.assign({}, x.k === 'o' ? po : pv, { b: 0, dn: 0, nx: 0 })]);
        for (const k of ['head', 'note', 'sum', 'gh']) v[k] = String(v[k]).replace(/[\u2060\u200b\ufeff]/g, '');   // 줄바꿈을 막는 보이지 않는 글자
        ran++; T.본것++; const why = [], band = sz && x.k === 'o' && dl !== 's' ? v.bband : '', want = !sz ? all : all.filter(t => band ? t.band === band : so(t.area) === sz), key = t => [t.d, t.area].join(), A = want.map(key).sort().join(';'), B = v.rows.map(t => [t[0], t[1]].join()).sort().join(';');
        if (A !== B) why.push(`목록 ${v.rows.length}건, 정답 ${want.length}건`);
        if (want.length) { const lab = !sz ? '전체 평형' : band || { s: '소형', m: '중형', l: '대형' }[sz]; if (!v.head.includes(lab)) why.push('목록 이름 ' + v.head.slice(0, 30)); if (!v.gh.includes(lab)) why.push('그래프 이름 ' + v.gh);
          const ok = want.filter(t => dl === 'w' || t.area > 0), lm = ok.map(t => String(t.d).slice(0, 6)).sort().pop(), y = lm ? +lm.slice(0, 4) * 12 + +lm.slice(4) : 0, q = ok.filter(t => { const s = String(t.d), z = +s.slice(0, 4) * 12 + +s.slice(4, 6); return z > y - 3 && z <= y; }).map(t => dl === 'w' ? t.rent : (dl === 'j' ? t.dep : t.amt) / t.area * 3.305785); if (q.length && v.gm === lm && Math.abs(v.gv - Math.round(med(q))) > 1) why.push(`그래프 끝 값 ${v.gv}, 정답 ${Math.round(med(q))}`); }
        else { T.거래없음++; if (!v.note) T.빈카드++; }
        if (sz && band && !v.sum.includes(band)) why.push('요약이 다른 평형 ' + v.sum.slice(0, 60)); if (sz && x.k === 'o' && dl !== 's' && !band && /^보증금|^\d/.test(v.sum)) why.push('고른 평형 계약이 없는데 요약에 값 ' + v.sum.slice(0, 50));
        if (v.over) why.push('가로 넘침'); if (v.small) why.push('작은 단추'); const q0 = [x.k + (x.bld ? '건물' : x.k === 'v' ? '동' : ''), dl, sz || '전체'].join(' '); R[q0] = R[q0] || [0, 0]; R[q0][why.length ? 1 : 0]++; if (why.length) { T.틀림++; bad.push([g, x.k, x.dong, x.jibun || '', x.name, dl, sz || '전체', why.join(' / ')]); } else T.맞음++; } }
      if (errs.length) bad.push([g, '화면 오류', errs[0]]); await pg.close(); } await br.close(); }));
  console.log(`너비 ${W} · 시군구 ${gs.length}곳`, T); for (const k of Object.keys(R).sort()) console.log(' ', k, '맞음', R[k][0], '틀림', R[k][1]); bad.slice(0, +process.env.SHOW || 12).forEach(b => console.log(' ', b.join(' | '))); if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify({ T, R, bad })); srv.close(); process.exit(!ran || bad.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(2); });
