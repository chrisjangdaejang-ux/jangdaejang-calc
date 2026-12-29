/* 매일 운영 화면 점검(대표 12/30 01:20 '실제 운영 환경 전체를 자동으로 검증') — 배포된 사이트를 휴대폰·PC 크기 실제 브라우저로 염. AI 호출·로그인·글쓰기 없음(비용 0).
   보는 것: 주소가 열리는지 · 화면 오류(JS 예외) · 사이트 안 파일을 못 받은 것 · 본문이 비었는지 · '불러오지 못했어요' 류 실패 문구 · 가로로 넘치는지 · 통계 바로 보기 전부(지역 셋) · 화면 안 링크가 모두 열리는지
   '자료가 없어요'(정상)와 '못 불러옴·도구 고장'(장애)은 글이 아니라 도구가 돌려준 상태로 나눔(ChatGPT #983). 확인하지 못한 것은 정상으로 세지 않음
   장애를 일부러 내서 잡는지 확인: --fault=js(파일 끊김)|data(자료 503)|regions(지역 목록 없음)|throw(도구 고장)|missing(도구 없음) — 끝 값 1 이어야 함
   실행: node tools/live-daily.js [--site=https://…/] [--out=결과.json] [--only=map,stats]   끝 값 1 = 고칠 것 있음 */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const A = Object.fromEntries(process.argv.slice(2).map(a => /^--([a-z]+)=(.*)$/.exec(a)).filter(Boolean).map(m => [m[1], m[2]])), SITE = A.site || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', only = (A.only || '').split(',').filter(Boolean);
const SKIP = /^(home-draft|404)$/, FAIL = /(불러오지 못했|열지 못했|문제가 생겼|오류가 발생|undefined|NaN|\[object Object\])/;
const pages = [''].concat(fs.readdirSync(path.join(__dirname, '..'), { withFileTypes: true }).filter(d => d.isDirectory() && !SKIP.test(d.name) && fs.existsSync(path.join(__dirname, '..', d.name, 'index.html'))).map(d => d.name + '/')).concat(['mine/?t=v', 'mine/?t=o', 'mine/?t=c', 'map/?kd=bld', 'map/?kd=land', 'map/?m=reg&ri=price', 'jeonse/?k=d', 'jeonse/safety/', 'tax/cost/']).filter(p => !only.length || only.some(o => p.split('/')[0] === o));
const HOST = new URL(SITE).origin, NODATA = /^(nodata|none|notfound|nomatch|need)$/, tally = { value: 0, nodata: 0, fail: 0 };
const bad = [], add = (where, what, x) => bad.push({ where, what, x: String(x || '').slice(0, 240) }), links = new Map();
/** 우리 주소(사이트·공개 자료)에서 못 받은 것. 자료 404 는 '그 지역 파일 없음'일 수 있어 장애로 세지 않고(화면 결과로 판단), 끊김·5xx 는 장애. 화면을 옮겨 취소된 요청은 제외 */
const netBad = (url, status, err) => { if (!url.startsWith(HOST)) return ''; const own = url.startsWith(SITE); if (err) return /ERR_ABORTED/.test(err) ? '' : '연결 끊김 ' + err; return status >= 500 || (status >= 400 && own) ? '파일을 못 받음 ' + status : ''; };
const watch = (g, w) => { g.on('response', r => { const m = netBad(r.url(), r.status()); if (m) add(w, m, r.url().slice(HOST.length)); }); g.on('requestfailed', q => { const m = netBad(q.url(), 0, (q.failure() || {}).errorText || '알 수 없음'); if (m) add(w, m, q.url().slice(HOST.length)); }); };
const fault = async g => { if (A.fault === 'js') await g.route(/assets\/(config|stats-catalog)\.js/, x => x.abort('connectionreset')); if (A.fault === 'data') await g.route(/jangdaejang-data\/data\//, x => x.fulfill({ status: 503, body: '' })); if (A.fault === 'regions') await g.route(/data\/land\/index\.json/, x => x.fulfill({ status: 200, contentType: 'application/json', body: '{}' })); };
/** 바로 보기 한 칸의 상태: s 화면 상태({v 값 글, q 안내 글}), run 도구가 돌려준 것({called, threw, ok, why}) → value | nodata | fail */
const viewState = (s, run) => !run || !run.called || run.threw ? 'fail' : s.v && run.ok && !FAIL.test(s.v) ? 'value' : !run.ok && NODATA.test(run.why || '') && s.q && !FAIL.test(s.q) ? 'nodata' : 'fail';
(async () => {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy, b = await chromium.launch({ proxy: px ? { server: px } : undefined, executablePath: process.env.CHROMIUM || undefined });
  for (const [vn, vp] of [['휴대폰', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['PC', { width: 1366, height: 860 }]]) {
    const c = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const one = async p => { const w = `${vn} /${p}`, g = await c.newPage(), er = [];
      g.on('pageerror', e => er.push(e.message)); watch(g, w); await fault(g);
      try { const r = await g.goto(SITE + p, { waitUntil: 'domcontentloaded', timeout: 45000 }); if (!r || r.status() >= 400) add(w, '열리지 않음', r && r.status()); await g.waitForTimeout(3500);
        const o = await g.evaluate(() => { const t = (document.body.innerText || '').trim(), vis = e => !!(e.offsetWidth || e.offsetHeight); return { n: t.length, t, over: document.documentElement.scrollWidth - innerWidth, raw: (document.body.textContent || '').length, L: [...document.querySelectorAll('a[href]')].filter(vis).map(a => a.href) }; });
        if (o.n < 40) add(w, '본문이 비어 있음', o.t); const m = FAIL.exec(o.t); if (m) add(w, '실패 문구가 보임', o.t.slice(Math.max(0, m.index - 60), m.index + 80).replace(/\s+/g, ' ')); if (o.over > 3) add(w, '가로로 넘침', o.over + 'px');
        o.L.forEach(h => { const u = h.split('#')[0]; if (u.startsWith(SITE) && !links.has(u)) links.set(u, w); });
        er.filter(e => !/(ResizeObserver|Script error)/.test(e)).slice(0, 3).forEach(e => add(w, '화면 오류', e)); } catch (e) { add(w, '열리지 않음', e.message); } await g.close(); };
    const Q = pages.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await one(Q.shift()); }));
    /* 통계 '바로 보기' 전부 — 자료가 없는 항목은 까닭이 나오면 정상(지역마다 달라 따로 셈) */
    if (!only.length || only.includes('stats')) { const w = `${vn} /stats/ 바로 보기`, g = await c.newPage(); g.on('pageerror', e => add(w, '화면 오류', e.message)); watch(g, w); await fault(g); await g.goto(SITE + 'stats/', { waitUntil: 'domcontentloaded' }); await g.waitForTimeout(3500);
      for (const [code, nm] of [['11680', '강남구'], ['26350', '해운대구'], ['48720', '의령군']]) { const T = { value: 0, nodata: 0, fail: 0 }, no = [];
        const ids = await g.evaluate(c0 => { const H = window.JDJ_STATS_HUB, C = window.JDJ_STATS_CAT; if (!H || !C) return []; H.state.code = c0; H.state.st = '강남'; return C.ITEMS.filter(x => x.v).map(x => [x.id, x.t]); }, code); if (!ids.length) add(w, '통계 목록 없음', nm);
        for (const [id, t] of ids) { let s = {}, run = null; for (let k = 0; k < 60; k++) {
            const o = await g.evaluate(([i, k, ft]) => { const T = window.JDJ_ATOOLS; if (T && !T.__w) { T.__w = 1; if (ft === 'missing') Object.keys(T.TOOLS).forEach(n => { delete T.TOOLS[n]; }); const r0 = T.run; T.run = async function () { const R = window.__r = { called: true }; try { if (ft === 'throw') throw Error('시험 고장'); const x = await r0.apply(this, arguments); R.ok = !!(x && x.ok); R.why = x && x.why; return x; } catch (e) { R.threw = true; throw e; } }; window.__again = 1; }
              if (k === 0 || window.__again) { window.__again = 0; window.__r = null; window.JDJ_STATS_HUB.openView(i, false); return null; } const r = document.querySelector('.hv-res'), q = document.querySelector('.hv-st'); return { v: r ? r.innerText : '', q: q ? q.innerText : '', run: window.__r }; }, [id, k, A.fault || '']);
            if (o) { s = o; run = o.run; if (o.v || (o.q && !/불러와 계산/.test(o.q))) break; } await g.waitForTimeout(300); }
          const st = viewState(s, run); T[st]++; tally[st]++; if (st === 'nodata') no.push(t); if (st === 'fail') add(`${vn} 통계 ${nm} · ${t}`, '바로 보기가 안 됨', JSON.stringify(run) + ' ' + (s.q || s.v || '응답 없음')); }
        console.log(`${vn} 통계 바로 보기 ${nm}: 값 ${T.value} · 자료 없음(정상) ${T.nodata} · 안 됨 ${T.fail}${no.length ? ' — 자료 없음: ' + no.join(', ') : ''}`); } await g.close(); }
    await c.close(); }
  /* 화면에 보이는 사이트 안 링크 — 같은 화면은 한 번, 많은 상세 화면은 묶음마다 3개씩 */
  { const grp = {}, L = []; [...links].forEach(([u, w]) => { const k = u.slice(SITE.length).replace(/[?].*/, '?').split('/').slice(0, 2).join('/'); (grp[k] = grp[k] || []).push([u, w]); }); Object.values(grp).forEach(a => L.push(...a.slice(0, 3))); const c = await b.newContext(), N = L.length;
    await Promise.all(Array.from({ length: 6 }, async () => { while (L.length) { const [u, w] = L.shift(); try { const r = await c.request.get(u, { timeout: 30000 }); if (r.status() >= 400) add(w, '끊긴 링크 ' + r.status(), u.slice(SITE.length)); } catch (e) { add(w, '링크가 열리지 않음', u.slice(SITE.length)); } } })); console.log(`링크: 화면에서 찾은 ${links.size}개 가운데 묶음마다 3개씩 골라 ${N}개 확인(나머지 ${links.size - N}개는 확인하지 않음)`); A.nl = [links.size, N]; }
  await b.close(); const by = {}; bad.forEach(x => { by[x.what] = (by[x.what] || 0) + 1; });
  console.log(`화면 ${pages.length}개 × 휴대폰·PC · 고칠 것 ${bad.length}건`, by); bad.forEach(x => console.log(' -', x.where, '|', x.what, '|', x.x)); if (A.out) fs.writeFileSync(A.out, JSON.stringify({ at: new Date().toISOString(), site: SITE, pages: pages.length, views: tally, links: A.nl, notChecked: ['버튼 누르기', '실제 휴대폰', '비서톡 도착', 'AI 질문'], bad }, null, 1)); process.exit(bad.length || (!only.length && !tally.value) ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
