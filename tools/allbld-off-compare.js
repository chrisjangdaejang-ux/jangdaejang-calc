/* 전국 건물 스위치가 꺼져 있을 때 지도 화면이 예전과 같은지 비교(사진·글자·저장·요청 목록)
   실행: node tools/allbld-off-compare.js <예전 소스 폴더> <새 소스 폴더>   (폴더는 git archive 로 푼 것. K=pc|ph 로 나눠 돌릴 수 있음)
   예전 두 번·새 두 번을 열어, 예전끼리의 차이(지도 화면의 원래 흔들림)와 나란히 적음. 끝 줄 '끝'이 없으면 중간에 멈춘 것이므로 통과로 세지 않음 */
'use strict';
const F = require('./allbld-fixture.js'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'), sleep = ms => new Promise(r => setTimeout(r, ms));
const [OLD, NEW] = process.argv.slice(2); if (!OLD || !NEW) { console.log('쓰는 법: node tools/allbld-off-compare.js <예전 폴더> <새 폴더>'); process.exit(2); }
const VP = { pc: { viewport: { width: 1366, height: 768 } }, ph: { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
const calm = x => x.replace(/\d{13}|[a-z0-9]{12,}/g, '#');      // 시각(13자리)과 무작위 번호는 열 때마다 달라서 가림
async function run(br, k, q0, root) {
  const s = await F.serve({ root, data: q0 ? F.BM : undefined }), ctx = await br.newContext(Object.assign({ serviceWorkers: 'block' }, VP[k])); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage(); await p.addInitScript(() => localStorage.setItem('jdj_fb_hint', '1')); const pics = [], txt = [], sto = [];
  const snap = async () => { pics.push((await p.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')); txt.push(await p.evaluate(() => document.body.innerText));
    sto.push(await p.evaluate(async () => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort(), (await caches.keys()).sort(), (await indexedDB.databases()).map(d => d.name).sort(), document.cookie]))); };
  await p.goto(s.url + `?${q0}lat=${F.AT.lat}&lng=${F.AT.lng}&z=18`, { waitUntil: 'load' }); await sleep(5000); await snap();
  for (const q of ['청담동 9003', '가짜아파트', '청담동 9002-3']) { await p.fill('#q', ''); await p.fill('#q', q); await sleep(4000); await snap(); }
  await p.fill('#q', ''); await sleep(400); await p.mouse.click(...(k === 'pc' ? [933, 505] : [206, 500])); await sleep(1200); await snap(); await p.evaluate(() => { const x = document.querySelector('#lotTap'); if (x) x.remove(); });
  await p.evaluate(() => { const b = document.querySelector('.jm-b.dj'); if (b) b.click(); }); await sleep(2000); await snap();
  await p.evaluate(() => { const x = document.querySelector('#sheet .x'); if (x) x.click(); }); await sleep(600); await p.fill('#q', '청담동 9999'); await p.press('#q', 'Enter'); await sleep(4000);
  const o = { pics, txt, sto: sto.map(calm), url: new URL(p.url()).pathname, hits: s.hits.slice().sort().join('\n'), n: s.hits.length }; await ctx.close(); s.close(); return o;
}
const diff = (pg, x, y) => x === y ? 0 : pg.evaluate(async ([x, y]) => { const f = async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const a = await f(x), b = await f(y); let n = 0, m = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d) { n++; m = Math.max(m, d); } } return `${n}점/${m}단계`; }, [x, y]);
(async () => {
  const br = await pw.chromium.launch(); let bad = 0;
  for (const k of (process.env.K || 'pc,ph').split(',')) for (const q0 of ['', 'k=bld&', 'k=land&']) {
    const R = []; for (const root of [OLD, OLD, NEW, NEW]) R.push(await run(br, k, q0, root)); const c2 = await br.newContext(), pg = await c2.newPage(), same = (a, b) => a.every((x, i) => x === b[i]);
    for (const [nm, u, v] of [['예전↔예전', 0, 1], ['예전↔새것', 0, 2], ['예전↔새것', 1, 3], ['새것↔새것', 2, 3]]) { const A = R[u], B = R[v], d = []; for (let i = 0; i < A.pics.length; i++) d.push(await diff(pg, A.pics[i], B.pics[i]));
      const r = [same(A.txt, B.txt), same(A.sto, B.sto), A.hits === B.hits, A.url === B.url]; if (nm === '예전↔새것' && r.includes(false)) bad++;
      console.log(k, q0 || '기본', nm, '| 글자', r[0], '저장', r[1], `요청(${A.n}·${B.n}건)`, r[2], '주소', r[3], '| 사진 차이', d.join(' ')); }
    await c2.close();
  }
  await br.close(); console.log('끝: 예전과 다른 묶음 ' + bad); process.exit(bad ? 1 : 0);
})();
