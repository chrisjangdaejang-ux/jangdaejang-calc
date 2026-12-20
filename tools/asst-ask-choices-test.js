/* 답 끝 되묻는 질문 → 바로 누르는 선택 단추(대표 12/20 09:42 '굵은 글씨 「실거주 목적이신가요, 투자 목적이신가요?」를 바로 클릭할 수 있게,
   클릭하면 다음 설명으로 자연스럽게') — 실행: node tools/asst-ask-choices-test.js </dev/null
   ① 뽑기(순수 함수): 'A이신가요, B이신가요?' · 'A인가요 B인가요?' · 'A, B, C 중 어느…' · 'A와 B 중에서…' · 열린 질문은 단추 없음
   ② 화면(360·390·412·1280): 답 바로 아래 [실거주 목적] [투자 목적] · 굵은 글자 속 같은 말도 눌림 · 누르면 '투자 목적이에요'가 내 말로 · 고른 것 ✓ 표시(다시 그려도) · 화면 밖으로 안 넘침 */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const P = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
const a = P.indexOf("  var AQK = 'jdj_aq_pick';"), b = P.indexOf('  var aqBusy = false;');
const F = new Function('LSO', 'esc', P.slice(a, b) + '; return { aqOpts, aqSay };')(null, x => x);
const eq = (q, w) => check('① ' + q + ' → ' + JSON.stringify(w), JSON.stringify(F.aqOpts(q).slice()) === JSON.stringify(w), F.aqOpts(q));
eq('대전 재개발은 단계별로 달라요. **실거주 목적이신가요, 투자 목적이신가요?**', ['실거주 목적', '투자 목적']);
eq('실거주인가요 투자인가요?', ['실거주', '투자']);
eq('매수 시점은 6개월 안, 1년 안, 2년 뒤 중 어느 쪽이세요?', ['6개월 안', '1년 안', '2년 뒤']);
eq('아파트와 빌라 중에서 어떤 걸 보세요?', ['아파트', '빌라']);
eq('혹시 1주택자이신가요, 아니면 무주택자이신가요?', ['1주택자', '무주택자']);
eq('전세로 가실 건가요, 매수하실 건가요?', ['전세', '매수']);
eq('예산은 얼마인가요?', []);
eq('어느 지역을 보고 계세요?', []);
eq('실거주 목적이신가요, 투자 목적이신가요? 알려 주시면 더 정확히 골라 드릴게요.', ['실거주 목적', '투자 목적']);
check('① 보낼 말: 받침에 맞게(투자 목적이에요 · 실거주예요)', F.aqSay('투자 목적') === '투자 목적이에요' && F.aqSay('실거주') === '실거주예요');
check('① 화면 글에 서비스 이름 없음(주석 밖)', !/집예보/.test(P.slice(a, P.indexOf('window.JDJ_AQ'))));

let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log(`asst-ask-choices: ${pass}개 통과, ${fail}개 실패(화면 건너뜀)`); process.exit(fail ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
function seed() {
  if (sessionStorage.getItem('aqseed')) return; sessionStorage.setItem('aqseed', '1');
  const now = Date.now();
  localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, st: null, meta: {}, log: [
    { who: 'me', t: '대전에서 제일 투자유망한 재개발 지역은?', id: 'q1', at: now - 60e3 },
    { who: 'bot', t: '대전은 구역마다 단계와 분담금이 크게 달라요. 목적에 따라 볼 곳이 달라져요.\n\n실거주 목적이신가요, 투자 목적이신가요?', id: 'a0', at: now - 55e3 },
    { who: 'bot', hy: { kind: 'ai', t: '대전은 구역마다 단계와 분담금이 크게 달라요. 목적에 따라 볼 곳이 달라져요.\n\n**실거주 목적이신가요, 투자 목적이신가요?**' }, id: 'a1', at: now - 50e3 }] }));
}
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/assistant/`, OUT = process.env.AQ_SHOTS || '';
  const br = await pw.chromium.launch();
  try {
    for (const W of [360, 390, 412, 1280]) {
      const mob = W < 900;
      const ctx = await br.newContext({ viewport: { width: W, height: 820 }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await ctx.addInitScript(seed);
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(2500);
      const v = await p.evaluate(() => {
        const row = document.querySelector('#chat [data-mid="a1"]'); if (!row) return { none: 1 };
        const g = row.querySelector('.aq'), qq = g && g.querySelector('.aq-q'), bs = g ? [...g.querySelectorAll('button')] : [], ins = [...row.querySelectorAll('.aq-in')];
        const R = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(innerWidth - r.right)]; };
        return { q: qq ? qq.textContent : '', btns: bs.map(x => x.textContent), ins: ins.map(x => x.textContent), out: bs.some(x => R(x)[1] < 0 || R(x)[0] < 0), after: g ? g.previousElementSibling && g.previousElementSibling.classList.contains('gb') : false, a0: (document.querySelector('#chat [data-mid="a0"] .aq') || {}).textContent || '' };
      });
      check(`② ${W}px 답 바로 아래 선택 단추 [실거주 목적] [투자 목적]`, !v.none && JSON.stringify(v.btns) === '["실거주 목적","투자 목적"]' && v.after, v);
      check(`② ${W}px AI 답: 질문이 접힌 '설명 더 보기' 안이면 질문 글도 단추 위에 보임`, /실거주 목적이신가요, 투자 목적이신가요\?/.test(v.q), v);
      check(`② ${W}px 규칙 답(글 그대로)도 같은 단추`, /실거주 목적/.test(v.a0) && /투자 목적/.test(v.a0), v);
      await p.evaluate(() => { const d = document.querySelector('#chat [data-mid="a1"] details'); if (d) d.open = true; });
      const ins = await p.evaluate(() => [...document.querySelectorAll('#chat [data-mid="a1"] .aq-in')].map(x => x.textContent));
      check(`② ${W}px 굵은 글자 속 같은 말도 눌림(펼쳤을 때)`, JSON.stringify(ins) === '["실거주 목적","투자 목적"]', ins);
      check(`② ${W}px 단추가 화면 밖으로 안 넘침`, !v.out, v);
      if (OUT) { await p.evaluate(() => { const r = document.querySelector('#chat [data-mid="a1"]'); if (r) { r.scrollIntoView({ block: 'center' }); } }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `aq-${W}.png`) }); }
      if (W === 412 || W === 1280) {
        await p.click(W === 412 ? '#chat [data-mid="a1"] .aq button[data-aq="투자 목적"]' : '#chat [data-mid="a1"] .aq-in[data-aq="투자 목적"]'); await p.waitForTimeout(1500);
        const s = await p.evaluate(() => { const me = [...document.querySelectorAll('#chat .gb.me')].map(x => x.textContent); const on = document.querySelector('#chat [data-mid="a1"] .aq button.on'); return { me, on: on ? on.textContent : '', pick: localStorage.getItem('jdj_aq_pick') }; });
        check(`② ${W}px 누르면 '투자 목적이에요'가 내 말로(앞 대화 이어서)`, s.me[s.me.length - 1] === '투자 목적이에요' && s.me.length === 2, s);
        check(`② ${W}px 고른 것 ✓ 표시(다시 그려도 남음)`, /✓\s*투자 목적/.test(s.on) && /"a1":"투자 목적"/.test(s.pick || ''), s);
      }
      check(`② ${W}px 페이지 오류 없음`, !errs.length, errs);
      await ctx.close();
    }
  } finally { await br.close(); srv.close(); }
  console.log(`asst-ask-choices(답 끝 선택 단추): ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
});
