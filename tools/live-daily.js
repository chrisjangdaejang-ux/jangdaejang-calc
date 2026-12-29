/* 매일 운영 화면 점검(대표 12/30 01:20 '실제 운영 환경 전체를 자동으로 검증') — 배포된 사이트를 휴대폰·PC 크기 실제 브라우저로 염. AI 호출·로그인·글쓰기 없음(비용 0).
   보는 것: 주소가 열리는지 · 화면 오류(JS 예외) · 사이트 안 파일을 못 받은 것 · 본문이 비었는지 · '불러오지 못했어요' 류 실패 문구 · 가로로 넘치는지 · 통계 바로 보기 전부(지역 셋) · 화면 안 링크가 모두 열리는지
   실행: node tools/live-daily.js [--site=https://…/] [--out=결과.json] [--only=map,stats]   끝 값 1 = 고칠 것 있음 */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const A = Object.fromEntries(process.argv.slice(2).map(a => /^--([a-z]+)=(.*)$/.exec(a)).filter(Boolean).map(m => [m[1], m[2]])), SITE = A.site || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', only = (A.only || '').split(',').filter(Boolean);
const SKIP = /^(home-draft|404)$/, FAIL = /(불러오지 못했|열지 못했|문제가 생겼|오류가 발생|undefined|NaN|\[object Object\])/;
const pages = [''].concat(fs.readdirSync(path.join(__dirname, '..'), { withFileTypes: true }).filter(d => d.isDirectory() && !SKIP.test(d.name) && fs.existsSync(path.join(__dirname, '..', d.name, 'index.html'))).map(d => d.name + '/')).concat(['mine/?t=v', 'mine/?t=o', 'mine/?t=c', 'map/?kd=bld', 'map/?kd=land', 'map/?m=reg&ri=price', 'jeonse/?k=d', 'jeonse/safety/', 'tax/cost/']).filter(p => !only.length || only.some(o => p.split('/')[0] === o));
const bad = [], add = (where, what, x) => bad.push({ where, what, x: String(x || '').slice(0, 240) }), links = new Map();
(async () => {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy, b = await chromium.launch({ proxy: px ? { server: px } : undefined, executablePath: process.env.CHROMIUM || undefined });
  for (const [vn, vp] of [['휴대폰', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['PC', { width: 1366, height: 860 }]]) {
    const c = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const one = async p => { const w = `${vn} /${p}`, g = await c.newPage(), er = [];
      g.on('pageerror', e => er.push(e.message)); g.on('response', r => { if (r.status() >= 400 && r.url().startsWith(SITE)) add(w, '파일을 못 받음 ' + r.status(), r.url().slice(SITE.length)); });
      try { const r = await g.goto(SITE + p, { waitUntil: 'domcontentloaded', timeout: 45000 }); if (!r || r.status() >= 400) add(w, '열리지 않음', r && r.status()); await g.waitForTimeout(3500);
        const o = await g.evaluate(() => { const t = (document.body.innerText || '').trim(), vis = e => !!(e.offsetWidth || e.offsetHeight); return { n: t.length, t, over: document.documentElement.scrollWidth - innerWidth, raw: (document.body.textContent || '').length, L: [...document.querySelectorAll('a[href]')].filter(vis).map(a => a.href) }; });
        if (o.n < 40) add(w, '본문이 비어 있음', o.t); const m = FAIL.exec(o.t); if (m) add(w, '실패 문구가 보임', o.t.slice(Math.max(0, m.index - 60), m.index + 80).replace(/\s+/g, ' ')); if (o.over > 3) add(w, '가로로 넘침', o.over + 'px');
        o.L.forEach(h => { const u = h.split('#')[0]; if (u.startsWith(SITE) && !links.has(u)) links.set(u, w); });
        er.filter(e => !/(ResizeObserver|Script error)/.test(e)).slice(0, 3).forEach(e => add(w, '화면 오류', e)); } catch (e) { add(w, '열리지 않음', e.message); } await g.close(); };
    const Q = pages.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await one(Q.shift()); }));
    /* 통계 '바로 보기' 전부 — 자료가 없는 항목은 까닭이 나오면 정상(지역마다 달라 따로 셈) */
    if (!only.length || only.includes('stats')) { const g = await c.newPage(); g.on('pageerror', e => add(`${vn} /stats/ 바로 보기`, '화면 오류', e.message)); await g.goto(SITE + 'stats/', { waitUntil: 'domcontentloaded' }); await g.waitForTimeout(3500);
      for (const [code, nm] of [['11680', '강남구'], ['26350', '해운대구'], ['48720', '의령군']]) { const ids = await g.evaluate(c0 => { const H = window.JDJ_STATS_HUB; if (!H) return []; H.state.code = c0; H.state.st = '강남'; return window.JDJ_STATS_CAT.ITEMS.filter(x => x.v).map(x => [x.id, x.t]); }, code); let v = 0; const no = [];
        if (!ids.length) add(`${vn} /stats/`, '통계 목록 없음'); for (const [id, t] of ids) { await g.evaluate(i => window.JDJ_STATS_HUB.openView(i, false), id); let s = ''; for (let k = 0; k < 50; k++) { await g.waitForTimeout(400); s = await g.evaluate(() => { const r = document.querySelector('.hv-res'), q = document.querySelector('.hv-st'); return r ? 'V' + r.innerText : q ? 'S' + q.innerText : ''; }); if (s && !/불러와 계산/.test(s)) break; }
          if (s[0] === 'V' && !FAIL.test(s)) v++; else { no.push(t); if (!s || FAIL.test(s) || /불러와 계산/.test(s)) add(`${vn} 통계 ${nm} · ${t}`, '바로 보기가 안 됨', s || '응답 없음'); } }
        console.log(`${vn} 통계 바로 보기 ${nm}: 값 ${v}/${ids.length}${no.length ? ' · 자료 없음 안내: ' + no.join(', ') : ''}`); } await g.close(); }
    await c.close(); }
  /* 화면에 보이는 사이트 안 링크 — 같은 화면은 한 번, 많은 상세 화면은 묶음마다 3개씩 */
  { const grp = {}, L = []; [...links].forEach(([u, w]) => { const k = u.slice(SITE.length).replace(/[?].*/, '?').split('/').slice(0, 2).join('/'); (grp[k] = grp[k] || []).push([u, w]); }); Object.values(grp).forEach(a => L.push(...a.slice(0, 3))); const c = await b.newContext(), N = L.length;
    await Promise.all(Array.from({ length: 6 }, async () => { while (L.length) { const [u, w] = L.shift(); try { const r = await c.request.get(u, { timeout: 30000 }); if (r.status() >= 400) add(w, '끊긴 링크 ' + r.status(), u.slice(SITE.length)); } catch (e) { add(w, '링크가 열리지 않음', u.slice(SITE.length)); } } })); console.log(`링크 ${links.size}개 중 ${N}개 확인`); }
  await b.close(); const by = {}; bad.forEach(x => { by[x.what] = (by[x.what] || 0) + 1; });
  console.log(`화면 ${pages.length}개 × 휴대폰·PC · 고칠 것 ${bad.length}건`, by); bad.forEach(x => console.log(' -', x.where, '|', x.what, '|', x.x)); if (A.out) fs.writeFileSync(A.out, JSON.stringify({ at: new Date().toISOString(), site: SITE, pages: pages.length, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
