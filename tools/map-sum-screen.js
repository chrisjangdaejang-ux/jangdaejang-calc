/* 지도 말풍선이 고른 거래·종류·평형을 실제로 따르는지 화면으로 확인 — 단계 4 × 종류 5 × 거래 3 × 평형 4 = 240조합
   실행: NODE_USE_ENV_PROXY=1 node tools/map-sum-screen.js 요약폴더(엔진 pmap/sum) [결과.json]   W=390|1280 · SITE_DIR=견줄 화면 코드 폴더
   공개 자료는 GET 으로만 받고, pmap/sum 만 받은 폴더의 것을 끼워 넣음. 정답은 그 폴더의 칸에서 이 파일이 따로 고름(3개월 5건부터, 아니면 1년) */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const SUM = process.argv[2], OUT = process.argv[3], ROOT = process.env.SITE_DIR || path.join(__dirname, '..'), W = +process.env.W || 1280, PUB = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' }, C0 = new Map();
const srv = http.createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), send = (c, t, b) => { r.writeHead(c, { 'content-type': t }); r.end(b); };
  try {
    if (u.startsWith('/jangdaejang-calc/')) { let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); return fs.existsSync(f) && fs.statSync(f).isFile() ? send(200, TY[path.extname(f)] || 'application/octet-stream', /map\/index\.html$/.test(f) ? fs.readFileSync(f, 'utf8').replace('function after(){', 'window.__ev = c => eval(c);\nfunction after(){') : fs.readFileSync(f)) : send(404, 'text/plain', ''); }
    const p = u.replace('/jangdaejang-data/data/', ''); if (p.startsWith('pmap/sum/')) { const f = path.join(SUM, path.basename(p)); return fs.existsSync(f) ? send(200, TY['.json'], fs.readFileSync(f)) : send(404, 'text/plain', ''); }
    if (!C0.has(p)) C0.set(p, fetch(PUB + p).then(async x => [x.status, Buffer.from(await x.arrayBuffer())])); const [c, b] = await C0.get(p); send(c, TY[path.extname(p)] || 'application/octet-stream', b);
  } catch (e) { send(502, 'text/plain', ''); }
});
const IDX = JSON.parse(fs.readFileSync(path.join(SUM, 'index.json'), 'utf8')), cellOf = (b, kd, d, z) => { const q = b && b.c && b.c[kd + d] && b.c[kd + d][z]; if (!q) return null; const i = q[0] >= 5 ? 0 : 1; return q[i] ? { v: q[2 + i], dep: q[4 + i] } : null; };
const say = (d, c) => { if (!c) return ''; const n = v => Math.round(v).toLocaleString('ko-KR'), e = Math.floor(c.v / 10000), r = c.v % 10000, eok = m => m <= 0 ? '0' : m < 10000 ? n(Math.round(m / 100) * 100) + '만' : (m / 10000 >= 100 ? Math.round(m / 10000) : Math.round(m / 1000) / 10) + '억'; return d === 'w' ? `월세 ${eok(c.dep) === '0만' ? '0만' : eok(c.dep)}/${n(c.v)}만` : (d === 'j' ? '전세 ' : '') + '3.3㎡당 ' + (e ? `${e.toLocaleString('ko-KR')}억${r ? ' ' + n(r) + '만' : ''}` : n(c.v) + '만'); };
(async () => {
  await new Promise(k => srv.listen(0, '127.0.0.1', k)); const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: W, height: 850 }, isMobile: W < 700, hasTouch: W < 700, locale: 'ko-KR', serviceWorkers: 'block' });
  if (process.env.SHOT) fs.mkdirSync(process.env.SHOT, { recursive: true });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); const R = [];
  const LV = [['시·도', 37.5, 127.2, 7], ['구', 37.5, 127.03, 11], ['동', 37.505, 127.05, 13], ['단지·건물', 37.5005, 127.045, 15]];
  for (const [lv, la, ln, z] of LV) {
    await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/?lat=${la}&lng=${ln}&z=${z}`, { waitUntil: 'load' }); p.on('console', m => process.env.DBG && console.log(m.type(), m.text().slice(0, 200))); await p.waitForFunction('window.__ev && __ev("!!(MAP && IX)")', null, { timeout: +process.env.TW || 60000 });
    for (const kd of ['all', 'a', 'o', 'v', 'd']) for (const d of ['s', 'j', 'w']) for (const s of ['', 's', 'm', 'l']) {
      await p.evaluate(([k, x, y]) => { window.__ev(`S.mode='price';S.kd=${JSON.stringify(k)};S.dl=${JSON.stringify(x)};S.size=${JSON.stringify(y)};after();`); }, [kd, d, s]);
      let prev = '', same = 0; for (let i = 0; i < 90 && same < 4; i++) { await p.waitForTimeout(z >= 13 ? 250 : 60); const t = await p.evaluate(() => { const m = document.querySelector('#status'); return JSON.stringify((window.__ev('LROWS') || []).map(r => [r.k, r.v, r.name])) + (m ? m.innerText : ''); }); if (t === prev && !/불러오는 중/.test(t)) same++; else same = 0; prev = t; }
      const g = await p.evaluate(() => ({ rows: window.__ev('LROWS').map(r => [r.k, String(r.v || ''), r.sub || '', r.at || '']), dom: [...document.querySelectorAll('.gp,.dj,.pin')].filter(e => e.offsetWidth).length, body: document.body.innerText.replace(/\s+/g, ' ') }));
      if (process.env.SHOT && kd === 'a' && d === 'j' && !s) await p.screenshot({ path: path.join(process.env.SHOT, `${W}_${z}.png`) });
      let ok = 0, bad = 0, empty = 0, ex = '';
      for (const [k, v, sub] of g.rows) {
        if (lv === '시·도' || lv === '구' || (lv === '동' && k[0] === 'D')) {
          let b; if (lv === '시·도') b = IDX.s[k.slice(1)]; else if (lv === '구') b = IDX.g[k.slice(1)]; else { const [c, dn] = k.slice(1).split('|'), f = path.join(SUM, c + '.json'), j = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; b = j && { c: j.d[dn] }; }
          const w = say(d, cellOf(b, kd === 'all' || lv === '동' ? 'a' : kd, d, s)); if (!v) { if (w) { bad++; ex = ex || `${k} 빈칸, 정답 ${w}`; } else empty++; } else if (v === w) ok++; else { bad++; ex = ex || `${k} 화면 ${v} · 정답 ${w || '없음'}`; }
        } else { /* 단지·건물과 동 요약 점선: 거래 글자가 고른 거래와 맞는지, 고른 종류만 있는지 */
          const kk = k.replace(/^K/, '').split('|')[0], kind = /^(o|v|vb|d)$/.test(kk) ? kk[0] : /^(bld|land|cb|est|eb)/.test(kk) ? 'x' : 'a', jw = /^전세 /.test(v) ? 'j' : /\/[\d,]+만/.test(v) ? 'w' : 's';
          if (!v) { empty++; continue; } if ((kd !== 'all' && kind !== kd) || (kind !== 'x' && jw !== d) || (kind === 'x' && (d !== 's' || s))) { bad++; ex = ex || `${kind} ${v}`; } else ok++; }
      }
      R.push({ lv, kd, d, s, n: g.rows.length, ok, bad, empty, dom: g.dom, ex });
    }
  }
  await br.close(); srv.close(); const KN = { all: '전체', a: '아파트', o: '오피스텔', v: '빌라', d: '단독·다가구' }, DN = { s: '매매', j: '전세', w: '월세' };
  for (const l of LV) { console.log(`\n[${l[0]}] 종류·거래 | 전체 | 소형 | 중형 | 대형 (맞음/틀림/빈칸)`); for (const k in KN) for (const d in DN) console.log(`${KN[k]} ${DN[d]} | ` + ['', 's', 'm', 'l'].map(s => { const r = R.find(x => x.lv === l[0] && x.kd === k && x.d === d && x.s === s); return `${r.ok}/${r.bad}/${r.empty}`; }).join(' | ')); }
  const b = R.filter(r => r.bad); console.log(`\n조합 ${R.length} · 틀린 조합 ${b.length} · 말풍선 ${R.reduce((a, r) => a + r.ok + r.bad + r.empty, 0)}개(맞음 ${R.reduce((a, r) => a + r.ok, 0)}, 틀림 ${R.reduce((a, r) => a + r.bad, 0)}, 빈칸 ${R.reduce((a, r) => a + r.empty, 0)}) · 화면 오류 ${errs.length}`, [...new Set(errs)].slice(0, 3)); b.slice(0, 12).forEach(r => console.log(r.lv, r.kd, r.d, r.s, r.ex));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(R)); process.exit(b.length || errs.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(2); });
