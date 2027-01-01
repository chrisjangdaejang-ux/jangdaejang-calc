/* 실제 화면 시험 도구(tools/ai-live/ui.js·fit.js)가 고객 화면을 제대로 재는지 — 2027-01-01 · 실행: node tools/ai-ui-fit-test.js
   진짜 대화창(assistant/)을 띄우고 서버 답만 가짜로(유료 AI 0회). 아침 원고가 질문 뒤에 늦게 오는 상황을 일부러 만듦.
   ① 보낸 질문의 답만 저장(소식 안 섞임)·전문 저장 ② 고객 화면 순서: 원고 → 소식 묶음 → 질문 → 답
   ③ 밀어 보는 표는 통과 ④ 일부러 만든 진짜 넘침·잘림은 반드시 실패 ⑤ 글이 긴 칸·PC 표는 칸 안 줄바꿈 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), crypto = require('crypto');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
const FIT = require('./ai-live/fit.js'), UI = require('./ai-live/ui.js'), ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) { ok++; console.log('✓ ' + n); } else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(ROOT, u); if (u.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const DAY = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), OMT = '아침 원고 첫 줄이에요.\n\n**시험용 소식 제목**\n시험용 소식 본문이에요. 확인해 보세요. 이 글은 시험에서만 쓰는 원고예요.', OM = { v: 2, id: `owner-${DAY.replace(/-/g, '')}-v1`, date: DAY, from: DAY, to: DAY, send: true, text: OMT, sha256: crypto.createHash('sha256').update(OMT).digest('hex') };
const BR = f => fs.readFileSync(path.join(__dirname, 'fixtures', 'ui-late', f), 'utf8').split('2027-01-01').join(DAY);
const LONG = Array.from({ length: 90 }, (_, i) => `${i + 1}번째 설명 문장이에요. 지역과 기간을 나누어 보시면 이해하기 쉬워요.`).join('\n\n');
const WIDE = '신사동은 두 곳이에요. 어느 곳인지 알려 주세요.\n\n| 기간(계약일) | 거래 수 | 거래가 중간값 | 평형(공급) 기준 3.3㎡당 중간값 | 전용 기준 3.3㎡당 중간값 |\n|---|---|---|---|---|\n| 최근 3개월 | 직거래 포함 가건 | 가나다라마바사 원 | 가나다라마바사 원 | 가나다라마바사 원 |\n| 최근 1년 | 직거래 포함 나건 | 가나다라마바사 원 | 가나다라마바사 원 | 가나다라마바사 원 |\n\n' + LONG + '\n\n답의 맨 끝 문장이에요.';
const TGT = { fatal: '', page: async () => false, turn: () => false, basis: () => ({ score: false, cohort: '시험' }), say: () => '', exit: () => {} };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port, br = await pw.chromium.launch();
  const prep = (o, omMs, css) => br.newContext(o).then(async ctx => {
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.route(/\/assistant\/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(OM) }));
    await ctx.route(/script\.google(usercontent)?\.com|workers\.dev/, async rt => { let b = {}; try { b = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} let o2 = { ok: true, v: 'v121' };
      if (b.action === 'llmStatus') o2 = { ok: true, live: true, pub: 1, left: 99, models: { luna: 'gpt-6-luna' }, tools: [] };
      if (b.action === 'ownerToday') { await new Promise(z => setTimeout(z, omMs)); o2 = { ok: true, fresh: true, day: DAY, mid: OM.id, msha: OM.sha256 }; }
      if (b.action === 'llm') { await new Promise(z => setTimeout(z, 2500)); o2 = { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0, step: 'final', text: WIDE }; }
      await rt.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o2) }).catch(() => {}); });
    /* 공개 자료: 지역 목록은 기존 시험 자료(owner-seq), 소식 카드는 2027-01-01 브리핑을 오늘 날짜로 */
    await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-data\//, r => { const rel = r.request().url().split('?')[0].split('/jangdaejang-data/data/')[1] || '', f = path.join(__dirname, 'fixtures', 'owner-seq', rel), h = { 'access-control-allow-origin': '*' };
      if (/^brief\/(market|index)\.json$/.test(rel)) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: BR(rel.slice(6)) });
      if (rel && !rel.includes('/') && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, headers: h, body: '' }); });
    if (css) await ctx.addInitScript(c => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = c; document.head.appendChild(s); }); }, css);
    return ctx;
  });
  const run = async (omMs, css) => { const out = fs.mkdtempSync(path.join(os.tmpdir(), 'uifit-')), log = console.log; let ord = null; console.log = () => {};
    const b2 = { newContext: async o => { const c = await prep(o, omMs, css), cl = c.close.bind(c); c.close = async () => { const p = c.pages()[0]; ord = await p.evaluate(() => Array.from(document.querySelectorAll('#chat .gb')).filter(x => !x.parentElement.closest('.gb')).map(x => x.matches('.om') ? '원고' : x.matches('.mr') ? '소식' : x.matches('.nb') ? '소식카드' : x.matches('.me') ? '질문' : x.matches('.hy') ? '답' : '기타')).catch(() => null); await cl(); }; return c; } };
    try { await UI.runUi({}, { browser: b2, port, out, meta: { at: 't', run: 't', ref: 't', set: 't' }, items: [{ id: 'C10', turns: [{ t: '신사동 상가 시세 알려줘', checks: [{ k: 'has', re: '두 곳', cause: '두 곳' }, { k: 'not', re: '[0-9][0-9,.]*\\s*(억|만)', cause: '짐작한 값' }] }] }], TOKEN: '', KEY: '', budget: 0, TGT }); } finally { console.log = log; }
    return { r: JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')).rows[0], ord }; };
  /* runUi 는 첫 항목에서 원고를 기다리므로 늦은 도착은 아래 ②에서 직접 만듦 */
  const a = await run(300, '');
  check('① 답만 저장(원고·소식 글 없음)', a.r && /^신사동은 두 곳이에요/.test(a.r.text) && !/아침 원고|시험용 소식|더 보기/.test(a.r.text), a.r && a.r.text.slice(0, 120));
  check('① 전문 저장(2,500자에서 자르지 않음 — 맨 끝 문장까지)', a.r && a.r.text.length > 3000 && /답의 맨 끝 문장이에요\./.test(a.r.text) && a.r.len === a.r.text.length, a.r && [a.r.len, a.r.text.slice(-40)]);
  check('③ 옆으로 밀어 보는 표가 있는 답은 넘침 아님', a.r && !a.r.fails.some(f => /넘침|볼 수 없는/.test(f)), a.r && [a.r.fails, a.r.cut]);
  for (const [n, css] of [['표 상자가 밀리지 않음(overflow hidden)', '#chat .hy-tw{overflow:hidden!important}'], ['표 상자 자체가 화면 밖', '#chat .hy-tw{max-width:none!important;width:900px!important;overflow:visible!important}'], ['답 글이 한 줄로 화면 밖', '#chat .hy-ai p{white-space:nowrap!important}#chat .gb.hy{overflow:visible!important}'], ['손가락 옆 밀기를 막음(touch-action)', '#chat .hy-tw{touch-action:pan-y!important}'], ['답이 왼쪽 밖', '#chat .gb.hy{transform:translateX(-60px)}']]) { const z = await run(300, css); check('④ 일부러 만든 넘침은 불합격: ' + n, z.r && z.r.fails.includes('볼 수 없는 내용'), z.r && z.r.fails); }
  /* ② 질문 뒤에 원고와 소식이 늦게 옴 */
  const late = async W => { const ctx = await prep({ viewport: { width: W, height: 900 }, isMobile: W < 800, hasTouch: W < 800, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' }, 4500, ''); await ctx.addInitScript(FIT.helper);
    await ctx.addInitScript(([d]) => { try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_ai_runner', '1'); } catch (e) {} }, [DAY]);
    const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load' }); await pg.waitForSelector('#gcIn'); await pg.waitForTimeout(1800);
    const nb0 = await pg.evaluate(() => document.querySelectorAll('#chat .om').length); await pg.fill('#gcIn', '신사동 상가 시세 알려줘'); await pg.press('#gcIn', 'Enter');
    await pg.waitForSelector('#chat .gb.om', { timeout: 20000 }).catch(() => null); await pg.waitForSelector('#chat .gb.hy', { timeout: 20000 }).catch(() => null); await pg.waitForTimeout(1500);
    const v = await pg.evaluate(() => { const A = window.__aiAns(0, '신사동 상가 시세 알려줘'); return { late: A.late, t: A.a.map(x => x.innerText).join('\n'), ord: Array.from(document.querySelectorAll('#chat .gb')).filter(x => !x.parentElement.closest('.gb')).map(x => x.matches('.om') ? '원고' : x.matches('.mr') ? '소식' : x.matches('.nb') ? '소식카드' : x.matches('.me') ? '질문' : x.matches('.hy') ? '답' : '기타').join('>') }; });
    const fit = await pg.evaluate(FIT.measure, W), tb = await pg.evaluate(() => { const t = document.querySelector('#chat .hy-tw'); return t ? [t.clientWidth, t.scrollWidth] : null; }); await ctx.close(); return { nb0, v, fit, tb }; };
  for (const W of [412, 1366]) { const z = await late(W);
    check(`② ${W}px 늦은 원고: 질문할 때 원고가 없었고 뒤에 원고·소식이 옴(시험 조건)`, z.nb0 === 0 && /원고/.test(z.v.ord) && /소식/.test(z.v.ord), [z.nb0, z.v.ord]);
    check(`② ${W}px 원고 → 소식 → 질문 → 답(질문과 답 사이에 아무것도 없음)`, /원고>소식>질문>답/.test(z.v.ord) && z.v.late === 0, z.v);
    check(`② ${W}px 답 고르기: 소식 글이 안 섞임`, /^신사동은 두 곳이에요/.test(z.v.t) && !/더 보기|시험용/.test(z.v.t), z.v.t.slice(0, 100));
    check(`③ ${W}px 볼 수 없는 내용 0`, FIT.verdict(z.fit) === '', z.fit.cut.slice(0, 5));
    if (W > 1000) check('⑤ PC: 5칸 표가 밀지 않아도 보임', z.tb && z.tb[1] <= z.tb[0] + 1, z.tb); }
  check('잰 것이 없으면 통과가 아님', FIT.verdict(null) && FIT.verdict({ cut: [], n: 0 }));
  await br.close(); srv.close(); console.log(`ai-ui-fit(화면 시험 도구): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
