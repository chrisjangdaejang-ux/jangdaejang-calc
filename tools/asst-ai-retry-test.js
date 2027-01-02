/* AI 장애 때 [다시 시도] 화면 시험 — engine docs/collab/58 2순위(대표 12/12 14:24 '장애·시간 초과 때 몰래 규칙 답으로 바꾸지 말고 상태 안내와 [다시 시도]').
   재현했던 것: 12/12 실제 화면 시험 48936195816 — 부산 '왜 이렇게 비싸요?'가 40초 안에 AI 답을 못 받자 장애 문구 + 규칙 되묻기로 바뀜(불합격).
   Playwright 412×900, 서버 모의: llm 첫 번째는 실패(why fail), 두 번째는 정상 답. 실행: node tools/asst-ai-retry-test.js */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'owner-seq');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.startsWith('/jangdaejang-calc/')) p = p.slice('/jangdaejang-calc'.length);
  let f = path.join(ROOT, p); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const RULE = /바로 계산하지 못해요|정확히 못 알아들었어요|집예보 자료로 먼저 안내|어느 지역을 말씀하시는지/;
const AI_TEXT = '전세 계약 전에는 등기부등본으로 선순위 채권과 소유자를 먼저 확인하세요.';

srv.listen(0, async () => {
  const port = srv.address().port, br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const posts = []; let llmN = 0, mode = 'fail';
  await ctx.route(/script\.google\.com|workers\.dev/, async route => {
    const req = route.request(); let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const act = b.action || (/action=(\w+)/.exec(req.url()) || [])[1] || '';
    posts.push(act);
    let out = { ok: true, v: 'v124' };
    if (act === 'llmStatus') await new Promise(r => setTimeout(r, 3000));   // 실제처럼 늦은 상태 확인 — 그래도 접수 표시는 곧바로
    if (act === 'llmStatus') out = { ok: true, live: true, pub: 1, why: '', left: 99, models: { luna: 'gpt-6-luna', sol: 'gpt-6.2-sol' }, tools: [] };
    if (act === 'llm') { llmN++; out = mode === 'fail' ? { ok: false, why: 'fail' } : mode === 'budget' ? { ok: false, why: 'pubcap' } : { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 1, pct: 11, round: 1, step: 'final', text: AI_TEXT }; }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
  });
  await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-data\//, async r => {
    const rel = r.request().url().split('?')[0].split('/jangdaejang-data/data/')[1] || '', f = path.join(FX, rel);
    if (rel && !rel.includes('/') && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) });
    return r.fulfill({ status: 404, body: '' });
  });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)(?!script\.google)(?![^/]*workers\.dev)(?!chrisjangdaejang-ux\.github\.io\/jangdaejang-data)/, r => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); } catch (e) {} });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load' });
  await pg.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 });
  await pg.waitForTimeout(300);
  const settle = async (n0, re) => { if (re) { for (let i = 0; i < 80; i++) { await pg.waitForTimeout(250); const tx = await pg.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(b => b.innerText).join(' '), n0); if (re.test(tx)) break; } await pg.waitForTimeout(600); return; } for (let i = 0; i < 60; i++) { await pg.waitForTimeout(250); const st = await pg.evaluate(() => ({ n: document.querySelectorAll('#chat .gb.bot').length, typing: !!document.querySelector('#chat .atyp, #chat .typing, #chat [data-typing]') })); if (st.n > n0 && !st.typing && i > 6) break; } await pg.waitForTimeout(400); };
  const botsFrom = n0 => pg.evaluate(n => Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n).map(b => b.innerText.replace(/\s+/g, ' ')).join(' / '), n0);
  const nBots = () => pg.evaluate(() => document.querySelectorAll('#chat .gb.bot').length);

  /* ① 장애: 규칙 답 없이 상태 안내 + [다시 시도] */
  let n0 = await nBots(), l0 = llmN;
  const inp = await pg.$('#chat textarea, #chat input[type="text"]'); await inp.fill('전세 계약 전에 뭘 확인해야 해?');
  const ackP = pg.evaluate(() => new Promise(res => { const t0 = performance.now(), chk = () => { const me = Array.from(document.querySelectorAll('#chat .gb.me')).pop(); if (me && /전세 계약 전에/.test(me.innerText) && document.querySelector('#chat .atyp')) return res(Math.round(performance.now() - t0)); if (performance.now() - t0 > 8000) return res(-1); requestAnimationFrame(chk); }; requestAnimationFrame(chk); }));
  await inp.press('Enter');
  const ack = await ackP;
  check('접수 표시: 열자마자(상태 확인 3초 걸림) 물어도 보낸 말 + 답 준비 표시가 0.3초 안에', ack >= 0 && ack <= 300, ack);
  await settle(n0, /다시 시도|바로 계산하지|먼저 안내/);
  let txt = await botsFrom(n0);
  const btn = await pg.$('#chat button[data-qv^="^ai:"]');
  check('장애: 실제 AI 에 보냄', llmN > l0, posts);
  check('장애: 상태 안내 한 줄("답을 받지 못했어요" · 12/26 부터 "답을 만들지 못했어요") — 먼저 보여 준 자료 카드가 있으면 그렇다고 밝힘', /AI 연결이 잠시 원활하지 않아 답을 받지 못했어요|AI 답을 만들지 못했어요\. AI 연결이 잠시 원활하지 않았어요/.test(txt) && (!/먼저 찾은 안내/.test(txt) || /집예보 자료로 먼저 찾은 것/.test(txt)), txt);
  check('장애: 규칙 답으로 몰래 바꾸지 않음(규칙 폴백·되묻기·"자료로 먼저 안내" 없음)', !RULE.test(txt), txt);
  check('장애: [다시 시도] 단추', !!btn);
  await pg.screenshot({ path: '/tmp/asst-ai-retry-1.png' });
  /* ② [다시 시도] → 같은 질문을 실제 AI 로 다시 → AI 답 */
  mode = 'ok'; n0 = await nBots(); l0 = llmN;
  if (btn) { await pg.locator('#chat input, #chat textarea').first().evaluate(e => e.blur()); await pg.locator('#chat button[data-qv^="^ai:"]').last().tap(); }
  await settle(n0, new RegExp(AI_TEXT.slice(0, 10)));
  txt = await botsFrom(n0);
  check('다시 시도: 같은 질문을 실제 AI 로 다시 보냄', llmN > l0, { llmN, l0 });
  check('다시 시도: AI 답이 화면에', txt.indexOf(AI_TEXT.slice(0, 20)) >= 0, txt);
  await pg.screenshot({ path: '/tmp/asst-ai-retry-2.png' });
  /* ③ 예산·한도(다시 보내도 같은 결과)는 기존처럼 안내 + 집예보 자료 답 — [다시 시도] 없음 */
  mode = 'budget'; n0 = await nBots();
  await inp.fill('양도세 비과세 요건 알려줘'); await inp.press('Enter');
  await settle(n0, /먼저 안내|다시 시도|바로 계산하지|비과세/); await pg.waitForTimeout(2500);
  txt = await pg.evaluate(q => { const all = Array.from(document.querySelectorAll('#chat .gb')); let k = -1; all.forEach((e, i) => { if (e.classList.contains('me') && e.innerText.indexOf(q) >= 0) k = i; }); return all.slice(k + 1).map(e => e.innerText.replace(/\s+/g, ' ')).join(' / '); }, '양도세 비과세 요건');
  const btn2 = await pg.$$eval('#chat button[data-qv^="^ai:양도세"]', els => els.length);
  check('한도(pubcap): [다시 시도] 대신 안내 + 집예보 자료 답', !/답을 받지 못했어요/.test(txt) && btn2 === 0 && txt.length > 20, { txt, btn2 });
  /* 화면 넘침 없음 */
  const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
  check('412px: 가로 넘침 없음', sw <= 412, sw);
  check('화면 오류 없음', !errs.length, errs);
  await br.close(); srv.close();
  console.log(`AI 장애 [다시 시도] 화면 시험: ${ok}개 통과, ${bad}개 실패`);
  process.exit(bad ? 1 : 0);
});
