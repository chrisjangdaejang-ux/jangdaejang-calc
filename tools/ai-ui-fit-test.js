/* 실제 화면 시험 도구(tools/ai-live/ui.js·fit.js)가 고객 화면을 제대로 재는지 — 2027-01-01 · 실행: node tools/ai-ui-fit-test.js
   진짜 대화창(assistant/)을 띄우고 서버 답만 가짜로(유료 AI 0회).
   ① 보낸 질문의 답만·전문 저장 ② 아침 원고·소식이 질문 뒤에 늦게 와도 답만 고름 ③ 밀어 보는 표는 통과 ④ 일부러 만든 진짜 넘침·잘림은 반드시 실패 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
const FIT = require('./ai-live/fit.js'), UI = require('./ai-live/ui.js'), FX = require('./ai-live/ui-fixture.js'), srv = FX.srv;
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) { ok++; console.log('✓ ' + n); } else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const TGT = { fatal: '', page: async () => false, turn: () => false, basis: () => ({ score: false, cohort: '시험' }), say: () => '', exit: () => {} };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port, br = await pw.chromium.launch();
  const prep = FX.prepOf(br);
  const run = async (omMs, css) => { const out = fs.mkdtempSync(path.join(os.tmpdir(), 'uifit-')), log = console.log; let ord = null; console.log = () => {};
    const b2 = { newContext: async o => { const c = await prep(o, omMs, css), cl = c.close.bind(c); c.close = async () => { const p = c.pages()[0]; ord = await p.evaluate(() => Array.from(document.querySelectorAll('#chat .gb')).filter(x => !x.parentElement.closest('.gb')).map(x => x.matches('.om') ? '원고' : x.matches('.mr') ? '소식' : x.matches('.nb') ? '소식카드' : x.matches('.me') ? '질문' : x.matches('.hy') ? '답' : '기타')).catch(() => null); await cl(); }; return c; } };
    try { await UI.runUi({}, { browser: b2, port, out, meta: { at: 't', run: 't', ref: 't', set: 't' }, items: [{ id: 'C10', turns: [{ t: '신사동 상가 시세 알려줘', checks: [{ k: 'has', re: '두 곳', cause: '두 곳' }, { k: 'not', re: '[0-9][0-9,.]*\\s*(억|만)', cause: '짐작한 값' }] }] }], TOKEN: '', KEY: '', budget: 0, TGT }); } finally { console.log = log; }
    return { r: JSON.parse(fs.readFileSync(path.join(out, 'result.json'), 'utf8')).rows[0], ord }; };
  const a = await run(300, '');
  check('① 답만 저장(원고·소식 글 없음)', a.r && /^신사동은 두 곳이에요/.test(a.r.text) && !/아침 원고|시험용 소식|더 보기/.test(a.r.text), a.r && a.r.text.slice(0, 120));
  check('① 전문 저장(2,500자에서 자르지 않음 — 맨 끝 문장까지)', a.r && a.r.text.length > 3000 && /답의 맨 끝 문장이에요\./.test(a.r.text) && a.r.len === a.r.text.length, a.r && [a.r.len, a.r.text.slice(-40)]);
  check('③ 옆으로 밀어 보는 표가 있는 답은 넘침 아님', a.r && !a.r.fails.some(f => /넘침|볼 수 없는/.test(f)), a.r && [a.r.fails, a.r.cut]);
  for (const [n, css] of [['표 상자가 밀리지 않음(overflow hidden)', '#chat .hy-tw{overflow:hidden!important}'], ['표 상자 자체가 화면 밖', '#chat .hy-tw{max-width:none!important;width:900px!important;overflow:visible!important}'], ['답 글이 한 줄로 화면 밖', '#chat .hy-ai p{white-space:nowrap!important}#chat .gb.hy{overflow:visible!important}'], ['손가락 옆 밀기를 막음(touch-action)', '#chat .hy-tw{touch-action:pan-y!important}'], ['답이 왼쪽 밖', '#chat .gb.hy{transform:translateX(-60px)}']]) { const z = await run(300, css); check('④ 일부러 만든 넘침은 불합격: ' + n, z.r && z.r.fails.includes('볼 수 없는 내용'), z.r && z.r.fails); }
  /* ② 질문 뒤에 원고·소식이 늦게 옴: 소식이 어디에 놓이든 답만 고르고, 질문과 답 사이에 끼면 그 사실을 알림 */
  { const z = await FX.late(br, port, 412, FIT.measure, FIT.helper);
    check('② 시험 조건: 질문할 때 원고가 없었고 뒤에 원고·소식이 옴', z.om0 === 0 && /원고/.test(z.ord) && /소식/.test(z.ord), [z.om0, z.ord]);
    check('② 늦게 온 소식이 답에 안 섞임(첫 질문 108개 중 43개가 소식으로 저장되던 것)', /^신사동은 두 곳이에요/.test(z.v.t) && !/더 보기|시험용|동탄/.test(z.v.t), z.v.t.slice(0, 100));
    check('② 소식이 질문과 답 사이에 끼면 표시(late) · 아니면 0', (z.v.late > 0) === /질문>(소식|소식카드|원고)/.test(z.ord), [z.v.late, z.ord]); }
  { const pg = await br.newPage(); await pg.setContent('<div id="chat"><div class="gb me">신사동 상가 시세 알려줘</div><div class="gb bot am mr">소식 6개 더 보기<div class="gb bot nb">동탄</div></div><div class="gb bot hy">답이에요</div></div>'); await pg.evaluate(FIT.helper); const z = await pg.evaluate(() => { const A = window.__aiAns(0, '신사동 상가 시세 알려줘'), B = window.__aiAns(1, '신사동 상가 시세 알려줘'); return [A.a.map(x => x.textContent), A.late, B.a.length]; }); await pg.close();
    check('② 끼어든 소식 1개를 세고 답 1개만 · 새 질문이 아직 안 그려졌으면 답 0', JSON.stringify(z) === JSON.stringify([['답이에요'], 1, 0]), z); }
  check('잰 것이 없으면 통과가 아님', FIT.verdict(null) && FIT.verdict({ cut: [], n: 0 }));
  await br.close(); srv.close(); console.log(`ai-ui-fit(화면 시험 도구): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
