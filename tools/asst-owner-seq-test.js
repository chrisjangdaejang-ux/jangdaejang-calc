/* 대표 휴대폰 순서 그대로 화면 시험(대표 12/12 10:42·10:45 "같은 오류가 나지 않게 확실히 결과까지 테스트") — 실행: node tools/asst-owner-seq-test.js
   재현했던 두 오류: ① 미리 보기 기기(대표 휴대폰)에 시험 코드가 없으면 실제 AI 상태를 한 번도 묻지 않아 모든 질문이 규칙 답('이 고민은 아직 제가 바로 계산하지 못해요')
                     ② 지역 순위 카드 값 칸이 412px 화면 밖으로 넘침·'5곳인데 4줄'·이어 묻기('3.3㎡당 가장 비싼 순으로')가 기본 답
   Playwright 412×900(휴대폰) — 이 저장소 화면 그대로, 공개 자료는 tools/fixtures/owner-seq(국토교통부 실거래 집계 일부: 대구·대전·서울·부산), 서버(구글·새 AI 서버)는 실제 응답 모양으로 모의.
   기기 두 가지: 처음 연 기기(빈 저장소) · 대표 휴대폰(미리 보기 켜짐 · 시험 코드 없음 · 알림 꺼짐).
   순서(도시 4곳): 'X에서 가장 비싼 아파트는?' → '3.3㎡당 가장 비싼 순으로' → '84㎡만' → '{구}만' → '왜 이렇게 비싸요?'
   검사: 화면보다 넓은 요소 없음(가로 스크롤 없음) · 카드가 규칙 폴백 문구 아님 · 제목 곳 수 = 줄 수 · 총액/3.3㎡당 순서가 기준대로(내림차순) · 84㎡만 = 전용 76~92㎡ · 구만 = 그 구 단지만 ·
         순위 카드로 답할 수 없는 말('왜 이렇게 비싸요?')은 실제 AI 요청(action=llm)으로. 화면 사진: /tmp/owner-seq/*.png */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'owner-seq');
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.startsWith('/jangdaejang-calc/')) p = p.slice('/jangdaejang-calc'.length);
  let f = path.join(ROOT, p); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const FALLBACK = /바로 계산하지 못해요|정확히 못 알아들었어요/;
const SEQ = [['대구', '수성구'], ['대전', '유성구'], ['서울', '강남구'], ['부산', '해운대구']];
const OUT = '/tmp/owner-seq'; try { fs.mkdirSync(OUT, { recursive: true }); } catch (e) {}

srv.listen(0, async () => {
  const port = srv.address().port, br = await pw.chromium.launch();
  for (const prof of ['fresh', 'owner']) {
    const ctx = await br.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const posts = [];
    /* 서버 모의(실제 응답 모양): 상태 → 실제 AI 연결됨(일반 공개) · llm → 짧은 답 */
    await ctx.route(/script\.google\.com|workers\.dev/, async route => {
      const req = route.request(); let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      const act = b.action || (/action=(\w+)/.exec(req.url()) || [])[1] || '';
      posts.push({ act, code: !!b.code });
      let out = { ok: true, v: 'v121' };
      if (act === 'llmStatus') await new Promise(r => setTimeout(r, 3000));   // 실제 구글 서버처럼 늦게(2~4초) — 열자마자 물어도 실제 AI 로(12/12 실제 화면 시험)
      if (act === 'llmStatus') out = { ok: true, live: true, pub: 1, why: '', left: 99, models: { luna: 'gpt-6-luna', sol: 'gpt-6.2-sol' }, tools: [] };
      if (act === 'llm') out = { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 1.2, pct: 11, round: 1, step: 'final', text: '수성구 범어동은 학군·업무지구가 가까워 최근 거래가가 높게 형성돼 있어요. 실거래는 지난 거래라 지금 매물 가격은 중개사무소에서 확인해야 해요.' };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
    });
    await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-data\//, async r => {
      const rel = r.request().url().split('?')[0].split('/jangdaejang-data/data/')[1] || '', f = path.join(FX, rel);
      if (rel && !rel.includes('/') && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, body: '' });
    });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)(?!script\.google)(?![^/]*workers\.dev)(?!chrisjangdaejang-ux\.github\.io\/jangdaejang-data)/, r => r.abort());
    if (prof === 'owner') await ctx.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); } catch (e) {} });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
    await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load' });
    await pg.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 });
    await pg.waitForTimeout(300);
    check(`${prof}: 열 때 실제 AI 상태를 물음(llmStatus — 대표 휴대폰 원인 ①)`, posts.some(p => p.act === 'llmStatus'), posts);
    check(`${prof}: 입력창 아래 외부 AI 고지 한 줄`, await pg.$('#aiNote') !== null);
    const ask = async q => {
      const n0 = await pg.evaluate(() => document.querySelectorAll('#chat .gb.bot').length), p0 = posts.length;
      const inp = await pg.$('#chat textarea, #chat input[type="text"]'); await inp.fill(q); await inp.press('Enter');
      for (let i = 0; i < 40; i++) { await pg.waitForTimeout(250); const st = await pg.evaluate(n => { const b = document.querySelectorAll('#chat .gb.bot'); return { n: b.length, typing: !!document.querySelector('#chat .atyp, #chat .typing, #chat [data-typing]') }; }, n0); if (st.n > n0 && !st.typing && i > 6) break; }
      await pg.waitForTimeout(400);
      return pg.evaluate(([n0, vw]) => {
        const bots = Array.from(document.querySelectorAll('#chat .gb.bot')).slice(n0), card = bots.reverse().find(b => b.classList.contains('card')) || null;
        let over = 0; document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') over++; });
        const h3 = card && card.querySelector('h3') ? card.querySelector('h3').innerText : '';
        const rows = card ? Array.from(card.querySelectorAll('li')).map(li => li.innerText.replace(/\s+/g, ' ')) : [];
        return { h3, rows, text: bots.map(b => b.innerText).join(' / ').slice(0, 600), over, sw: document.documentElement.scrollWidth };
      }, [n0, 412]).then(r => Object.assign(r, { llm: posts.slice(p0).some(p => p.act === 'llm') }));
    };
    const eok = s => { const m = /약 (\d+)억(?: ([\d,]+)만)? 원/.exec(s) || /약 ([\d,]+)만 원/.exec(s); if (!m) return null; return /억/.test(m[0]) ? +m[1] * 10000 + (m[2] ? +m[2].replace(/,/g, '') : 0) : +m[1].replace(/,/g, ''); };
    const ppy = s => { const m = /전용 3\.3㎡당 (?:(\d+)억 )?([\d,]+)만 원/.exec(s); return m ? (m[1] ? +m[1] * 10000 : 0) + +m[2].replace(/,/g, '') : null; };
    const area = s => { const m = /전용 ([\d.]+)㎡/.exec(s); return m ? +m[1] : null; };
    const mono = a => a.every((v, i) => i === 0 || (a[i - 1] != null && v != null && a[i - 1] >= v));
    const cnt = h => { const m = /(\d+)곳$/.exec(h); return m ? +m[1] : null; };
    { const r0 = await ask('서울 제일 비싼 상가는?'); check(`${prof}: 열자마자(상태 확인 3초 전) 물어도 실제 AI — 규칙 주제 카드로 안 빠짐`, r0.llm && !/임대료와 땅으로 따져요/.test(r0.text), r0); }
    for (const [city, gu] of (prof === 'owner' ? SEQ : SEQ.slice(0, 1))) {
      const t = `${prof} ${city}`;
      /* engine #333(12/23): 실제 AI 가 켜진 기기면 순위 질문도 AI 가 먼저(region_rank 도구) — 로컬 순위 카드가 AI 앞에 나오면 실패. AI 꺼짐(미리 보기·시험 코드 없음)이면 예전 규칙 카드 검사 그대로 */
      const aiTurn = async (q, n) => { const r = await ask(q); if (!r.llm) return r; check(`${t} ${n}: AI 켜짐 → 실제 AI 먼저(action=llm)·로컬 순위 카드 없음·폴백 문구 없음`, !r.h3 && !r.rows.length && !FALLBACK.test(r.text), r); check(`${t} ${n}: 넘침 없음`, r.over === 0 && r.sw <= 412, { over: r.over, sw: r.sw }); return null; };
      let r = await aiTurn(`${city}에서 가장 비싼 아파트는?`, '①');
      if (!r) { for (const [q, n] of [['3.3㎡당 가장 비싼 순으로', '②'], ['84㎡만', '③'], [`${gu}만`, '④'], ['왜 이렇게 비싸요?', '⑤']]) { const rr = await aiTurn(q, n); if (rr) check(`${t} ${n}: 앞 차례가 AI 였으면 이어 묻기도 AI 먼저`, false, rr); } continue; }
      await pg.screenshot({ path: `${OUT}/${prof}-${city}-1.png`, fullPage: false });
      check(`${t} ①: 순위 카드(폴백 아님)`, /가장|높은/.test(r.h3) && !FALLBACK.test(r.text), r);
      check(`${t} ①: 제목 곳 수 = 줄 수(1~5)`, cnt(r.h3) === r.rows.length && r.rows.length >= 1 && r.rows.length <= 5, { h3: r.h3, n: r.rows.length });
      check(`${t} ①: 총액 순(내림차순)`, mono(r.rows.map(eok)), r.rows.map(eok));
      check(`${t} ①: 412px 넘침 없음·가로 스크롤 없음`, r.over === 0 && r.sw <= 412, { over: r.over, sw: r.sw });
      r = await ask('3.3㎡당 가장 비싼 순으로');
      await pg.screenshot({ path: `${OUT}/${prof}-${city}-2.png` });
      check(`${t} ②: 3.3㎡당 순 카드(폴백 아님 — 대표 09:56·10:42)`, /3\.3㎡당/.test(r.h3) && !FALLBACK.test(r.text), r);
      check(`${t} ②: 전용 3.3㎡당 내림차순·곳 수 = 줄 수`, mono(r.rows.map(ppy)) && cnt(r.h3) === r.rows.length, { v: r.rows.map(ppy), h3: r.h3 });
      check(`${t} ②: 넘침 없음`, r.over === 0 && r.sw <= 412, { over: r.over, sw: r.sw });
      r = await ask('84㎡만');
      check(`${t} ③: 84㎡만 = 전용 76~92㎡ 줄만`, r.rows.length >= 1 && r.rows.every(x => { const a = area(x); return a >= 76 && a <= 92; }) && !FALLBACK.test(r.text), r.rows);
      check(`${t} ③: 3.3㎡당 기준 유지(내림차순)`, mono(r.rows.map(ppy)), r.rows.map(ppy));
      r = await ask(`${gu}만`);
      await pg.screenshot({ path: `${OUT}/${prof}-${city}-4.png` });
      check(`${t} ④: ${gu}만 = 그 구 단지만·84㎡ 조건 유지`, r.rows.length >= 1 && r.rows.every(x => x.indexOf(gu) >= 0 && (area(x) >= 76 && area(x) <= 92)) && !FALLBACK.test(r.text), r.rows);
      check(`${t} ④: 넘침 없음`, r.over === 0 && r.sw <= 412, { over: r.over, sw: r.sw });
      r = await ask('왜 이렇게 비싸요?');
      check(`${t} ⑤: 순위 카드로 못 하는 말은 실제 AI(action=llm)·폴백 문구 없음`, r.llm && !FALLBACK.test(r.text), r);
    }
    /* 규칙 가로채기 0건(대표 12/12 13:13 '서울에서 제일 비싼 건물은?' → 규칙 '신고가·급매' 시나리오 '어느 아파트인가요?'): 규칙 낱말은 있지만 의도가 다른 말은 실제 AI 로 */
    if (prof === 'owner') {
      const HJ = ['서울에서 제일 비싼 건물은?', '강남에서 가장 비싼 빌딩 어디야', '서울 제일 비싼 상가는?', '부산에서 제일 비싼 오피스텔', '경기도 가장 비싼 땅은 어디예요', '제주 제일 비싼 토지',
        '마포 제일 비싼 빌라', '대구 가장 싼 상가', '서울에서 급매 많은 동네는?', '요즘 신고가 많이 나온 곳 어디야', '비싼 동네가 왜 계속 비싸요?', '꼬마빌딩 제일 비싼 데 어디',
        '성수동 건물 중에 제일 비싼 건?', '청담동 명품거리 건물 얼마예요', '강남 오피스텔 급매 있어요?', '서울에서 제일 비싼 단독주택은?', '분당 제일 비싼 상가 건물', '여의도 가장 비싼 빌딩은 뭐예요',
        '대전에서 제일 비싼 땅', '인천 송도 가장 비싼 오피스텔'];
      let hj = 0, bad = [];
      for (const q of HJ) { const r = await ask(q); const scen = /어느 아파트인가요|단지 이름을 알려|이 가격, 신고가인가요/.test(r.text); if (r.llm && !scen && !FALLBACK.test(r.text)) hj++; else bad.push({ q, llm: r.llm, t: r.text.slice(0, 80) }); }
      check(`${prof}: 규칙 가로채기 0건 — 건물·상가·땅·급매·신고가 말 ${HJ.length}개 모두 실제 AI(action=llm)`, hj === HJ.length, bad);
      await pg.screenshot({ path: `${OUT}/${prof}-hijack.png` });
    }
    check(`${prof}: 화면 스크립트 오류 없음`, !errs.length, errs);
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`asst-owner-seq(대표 휴대폰 순서·412px): ${ok} 통과 · ${bad} 실패 · 화면 사진 ${OUT}`);
  if (bad) process.exitCode = 1;
});
