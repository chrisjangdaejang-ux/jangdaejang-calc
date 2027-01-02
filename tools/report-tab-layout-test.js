/* '의견 보내기' 단추 화면 시험 (대표 12/20 09:26 — 오른쪽 세로 '알려주세요' 손잡이는 뜻이 안 읽혀서 오른쪽 아래 둥근 단추로 바꿈)
   ① 코드: 자리 계산(fabBottom) · 문구('의견 보내기', 좁으면 '의견') · 처음 방문 한 번 안내 · 두 가지 고르기 · 👎 연결 · 보던 답은 미리 보여 주고 고르게
   ② 화면(Playwright): 홈·매물 확인·지도·내 비서 × 360·390·412·1280px — 단추가 화면 오른쪽 아래·화면 안, 하단 탭·입력줄·'맨 아래로' 등 고정된 것과 안 겹침,
      누르면 '틀린 정보 알리기'·'원하는 기능 요청' 두 가지, 처음 한 번만 안내 말풍선. 내 비서: 👎 → 그 답이 붙은 '틀린 정보 알리기'.
   실행: node tools/report-tab-layout-test.js  (화면 사진: RPT_TAB_SHOTS=폴더) */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };

(async () => {
  /* ---------- ① 코드 ---------- */
  const store = {};
  const win = { localStorage: { getItem: k => store[k] == null ? null : store[k], setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, location: { pathname: '/assistant/' } };
  new Function('window', rd('assets/report.js').replace(/\(typeof window !== 'undefined' \? window : this\)\);\s*$/, '(window));'))(win);
  const T = win.JDJ_REPORT._t;
  check('① 고정된 것이 없으면 아래 16px', T.fabBottom(new Array(40).fill(false), 6, 52, 16) === 16);
  const b1 = new Array(60).fill(false); for (let i = 0; i < 20; i++) b1[i] = true;   // 아래 120px 하단 탭·입력줄
  check('① 하단 탭·입력줄 위 8px', T.fabBottom(b1, 6, 52, 16) === 20 * 6 + 8);
  const b2 = b1.slice(); for (let i = 22; i < 28; i++) b2[i] = true;                  // 작은 틈 위 '맨 아래로' 단추
  check('① 틈이 단추 높이보다 작으면 그 위 고정 단추까지 건너뜀', T.fabBottom(b2, 6, 52, 16) === 28 * 6 + 8);
  store.jdj_asst_thread = JSON.stringify({ log: [{ who: 'me', t: '대전 재개발' }, { who: 'bot', hy: { kind: 'ai', t: '대전은 **구역마다** 단계가 달라요. 실거주 목적이신가요?' } }, { who: 'bot', om: 1, t: '아침 원고는 빼요' }] });
  check('① 보던 답: 내 비서 마지막 비서 답(아침 원고 제외)', /^대전은 \*\*구역마다/.test(T.lastAns()) && T.ansCut('a **b**  c') === 'a b c', T.lastAns());
  const rjs = rd('assets/report.js');
  check('① 문구: 의견 보내기(좁으면 의견) · 두 가지 · 처음 한 번 안내 · 받는 쪽 문구 쉬운 말', /<span>의견 보내기<\/span>/.test(rjs) && /vw < 400 \? '의견' : '의견 보내기'/.test(rjs) && /틀린 정보 알리기/.test(rjs) && /원하는 기능 요청/.test(rjs) && /틀린 내용이나 원하는 기능을 알려 주시면 고쳐서 답장 드려요/.test(rjs) && /jdj_fb_hint/.test(rjs));
  check('① 보던 답은 미리 보이고 체크로 고름(자동으로 몰래 보내지 않음) · 서버가 한 번 더 가림', /class="atc" checked/.test(rjs) && /이 답도 함께 보내기/.test(rjs) && /if \(withAns\) t = t \+ '\\n\\n\[보던 답\] ' \+ ans;/.test(rjs));
  check('① 세로 손잡이 흔적 없음(writing-mode)', !/writing-mode/.test(rjs));
  check('① 내 비서 👎 → 그 답 붙여 틀린 정보 알리기', /fbWrong\(key\); \} return; \}/.test(rd('assistant/index.html')) && /R\.open\(\{ cat: 'wrong', ans: txt \}\)/.test(rd('assistant/index.html')));

  /* ---------- ② 화면 ---------- */
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); console.log(`의견 보내기 단추: ${pass}개 통과, ${fail}개 실패`); process.exitCode = fail ? 1 : 0; return; }
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
    let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/`;
  let br;
  try { br = await pw.chromium.launch(); } catch (e) { console.log('브라우저 실행 불가 — 화면 확인 건너뜀'); srv.close(); console.log(`의견 보내기 단추: ${pass}개 통과, ${fail}개 실패`); process.exitCode = fail ? 1 : 0; return; }
  const SHOTS = process.env.RPT_TAB_SHOTS || '';
  for (const pg of ['', 'check/', 'map/', 'assistant/', 'jeonse/']) for (const w of [360, 390, 412, 1280]) {
    const ctx = await br.newContext({ viewport: { width: w, height: w > 700 ? 900 : 820 }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700, serviceWorkers: 'block' });
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.addInitScript(asst => { try { localStorage.setItem('jdj_nick_ask', '1'); if (asst && !sessionStorage.getItem('s')) { sessionStorage.setItem('s', 1); const now = Date.now(); localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, st: null, meta: {}, log: Array.from({ length: 6 }, (_, i) => [{ who: 'me', t: '질문 ' + i, id: 'q' + i, at: now - 9e5 + i * 6e4 }, { who: 'bot', t: '답 ' + i + ' — 전세가와 매매가 차이가 줄어드는 단지는 보증금 안전을 먼저 살펴보는 게 좋아요. '.repeat(3), id: 'a' + i, at: now - 9e5 + i * 6e4 + 3e4 }]).flat().concat([{ who: 'bot', offer: 1, dj: 0, djs: [], areas: [], id: 'offer:t1', at: now - 9e5 + 6 * 6e4 }, { who: 'bot', care: { d: '2027-01-05', k: 'cy', t: '청약 접수 마감' }, id: 'care:2027-01-05:cy', at: now - 9e5 + 6 * 6e4 + 1e3 }]) })); } } catch (e) {} }, pg === 'assistant/');
    await p.goto(base + pg, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3200);
    const tag = `${pg || '홈'} ${w}px`;
    /* 전체 점검 12/25 P1: 한 번에 하나만 — 첫 방문 안내 말풍선이 떠 있는 동안 '의견' 단추는 숨김, 지도에는 말풍선 없음. 말풍선을 닫은 뒤 단추 자리를 잼 */
    const h0 = await p.evaluate(() => { const h = document.getElementById('jrp-hint'), b = document.getElementById('jrp-tab'); return { on: !!h, tabShown: !!(b && getComputedStyle(b).display !== 'none' && b.getClientRects().length) }; });
    if (pg === 'map/') check(`${tag}: 지도에는 첫 방문 안내 말풍선 없음`, !h0.on, h0);
    else if (pg !== 'assistant/') check(`${tag}: 안내 말풍선이 떠 있으면 '의견' 단추는 숨김(한 번에 하나)`, !h0.on || !h0.tabShown, h0);
    if (h0.on) { await p.evaluate(() => { const x = document.querySelector('#jrp-hint button'); if (x) x.click(); }); await p.waitForTimeout(300); }
    for (const sc of [0, 0.5]) {
      await p.evaluate(f => window.scrollTo(0, Math.round(Math.max(document.documentElement.scrollHeight - innerHeight, 0) * f)), sc); await p.waitForTimeout(600);
      if (pg === 'assistant/') {   /* 12/22 대표 09:05: 내 비서는 떠 있는 단추 없이 비서 답마다 아래 '틀린 내용이 있나요? [오류·의견 ›]' 줄 */
        const a = await p.evaluate(() => { const f = document.getElementById('jrp-tab'), log = document.querySelector('#chat .gch-log');
          const bots = [...log.children].filter(e => e.classList.contains('arow') && !/^more:/.test(e.getAttribute('data-mid') || '') && !e.querySelector('.atyp') && !/저는 AI 비서예요/.test(e.textContent) && !/^(offer|care):/.test(e.getAttribute('data-mid') || ''));   // 첫인사·제안 말풍선 빼고
          const ls = [...log.querySelectorAll('.erl')].map(e => { const b = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect(), t = e.querySelector('.erb').getBoundingClientRect(); return { inBub: r.left >= b.left && r.right <= b.right + 1 && r.bottom <= b.bottom + 1, h: Math.round(r.height), bh: Math.round(t.height), mid: e.getAttribute('data-erm'), txt: e.textContent }; });
          const nudge = [...log.querySelectorAll('[data-mid^="offer:"],[data-mid^="care:"]')], nudgeErl = nudge.filter(e => e.querySelector('.erl')).length;
          return { float: !!(f && !f.hidden && f.getClientRects().length), nBot: bots.length, ls, nNudge: nudge.length, nudgeErl }; });
        check(`${tag} 스크롤${sc * 100}%: 제안·권유 말풍선(맞춤 소식 제안·챙겨 줘)에는 '오류·의견' 줄 없음`, a.nNudge >= 1 && a.nudgeErl === 0, { nNudge: a.nNudge, nudgeErl: a.nudgeErl });
        check(`${tag} 스크롤${sc * 100}%: 떠 있는 '의견' 단추 없음`, !a.float, a.float);
        check(`${tag} 스크롤${sc * 100}%: 비서 답마다 아래 '틀린 내용이 있나요? 오류·의견 ›' 줄(말풍선 안·높이 36~48px·답 번호)`, a.ls.length === a.nBot && a.nBot >= 6 && a.ls.filter(l => /^a\d$/.test(l.mid)).length === 6 && a.ls.every(l => l.inBub && l.h >= 36 && l.h <= 48 && l.bh >= 28 && l.mid && l.txt === '틀린 내용이 있나요?오류·의견 ›'), a);
        continue;
      }
      const m = await p.evaluate(() => {
        const b = document.getElementById('jrp-tab'); if (!b || b.hidden) return { none: 1 };
        const R = b.getBoundingClientRect(), hit = [];
        document.querySelectorAll('body *').forEach(e => {
          if (e === b || b.contains(e) || e.id === 'jrp-hint' || e.closest('#jrp-hint')) return;
          const cs = getComputedStyle(e); if (cs.position !== 'fixed' && cs.position !== 'sticky') return; if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
          const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) return;
          if (q.height >= innerHeight * 0.5) return;   // 화면 전체 덮개·PC 옆 칸(아래 막대가 아님 — 떠 있는 단추가 위에 놓여도 됨)
          if (q.right > R.left + 1 && q.left < R.right - 1 && q.bottom > R.top + 1 && q.top < R.bottom - 1) hit.push((e.id || e.className || e.tagName).toString().slice(0, 30));
        });
        return { r: [Math.round(R.left), Math.round(R.top), Math.round(R.right), Math.round(R.bottom)], vw: document.documentElement.clientWidth, vh: innerHeight, hit, lab: b.textContent };
      });
      if (m.none) { check(tag + ': 의견 보내기 단추 있음', false, m); continue; }
      check(`${tag} 스크롤${sc * 100}%: 오른쪽 아래·화면 안`, m.r[2] <= m.vw && m.r[2] >= m.vw - 30 && m.r[1] >= m.vh * 0.4 && m.r[3] <= m.vh, m);
      check(`${tag} 스크롤${sc * 100}%: 하단 탭·입력줄·맨 아래로 등 고정된 것과 안 겹침`, !m.hit.length, m);
      check(`${tag}: 문구(${w < 400 ? '의견' : '의견 보내기'})`, m.lab === (w < 400 ? '의견' : '의견 보내기'), m.lab);
    }
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `fab-${(pg || 'home').replace(/\W/g, '')}-${w}.png`) }); }
    if (w === 412 || (w === 1280 && pg === '')) {
      const hint1 = await p.evaluate(() => !!document.getElementById('jrp-hint') || localStorage.getItem('jdj_fb_hint') === '1');
      if (pg !== 'assistant/' && pg !== 'map/') check(`${tag}: 처음 방문 안내 한 번(표시·기록)`, hint1);   // 내 비서는 떠 있는 단추가 없어 안내 말풍선도 없음
      if (pg === 'assistant/') {   /* 답의 '오류·의견 ›' → 이유 4가지 → 고르면 그 답이 붙은 글 칸 */
        await p.evaluate(() => { const b = [...document.querySelectorAll('#chat .erl .erb')].pop(); b.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(200);
        await p.evaluate(() => [...document.querySelectorAll('#chat .erl .erb')].pop().click()); await p.waitForTimeout(400);
        const rs = await p.evaluate(() => [...document.querySelectorAll('#jrp [data-rs] b')].map(x => x.textContent));
        check(`${tag}: 오류·의견 → 이유 4가지 먼저`, JSON.stringify(rs) === '["숫자·가격이 틀려요","단지·지역이 달라요","설명이 헷갈려요","기타 의견"]', rs);
        await p.click('#jrp [data-rs="num"]'); await p.waitForTimeout(200);
        const f2 = await p.evaluate(() => ({ h: (document.querySelector('#jrp-h') || {}).textContent || '', q: (document.querySelector('#jrp .att q') || {}).textContent || '', ta: !!document.getElementById('jrp-t') }));
        check(`${tag}: 이유 고르면 (선택) 글 칸 + 그 답 미리 보기`, /^숫자·가격이 틀려요/.test(f2.h) && f2.ta && /^답 5 — 전세가와/.test(f2.q), f2);
        await p.evaluate(() => { const x = document.querySelector('#jrp .x'); if (x) x.click(); }); await p.waitForTimeout(200);
        await p.evaluate(() => { const b = document.getElementById('rpOpen'); if (b) b.click(); }); await p.waitForTimeout(300);   // ⚙ 설정 안 '의견 보내기'(일반 의견)
      } else { await p.click('#jrp-tab'); await p.waitForTimeout(300); }
      const c = await p.evaluate(() => [...document.querySelectorAll('#jrp .pick2 button b')].map(x => x.textContent));
      check(`${tag}: 누르면 두 가지(틀린 정보 알리기·원하는 기능 요청)`, JSON.stringify(c) === '["틀린 정보 알리기","원하는 기능 요청"]', c);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `fab-pick-${(pg || 'home').replace(/\W/g, '')}-${w}.png`) });
      await p.click('#jrp .pick2 button[data-cat="wrong"]'); await p.waitForTimeout(200);
      const f = await p.evaluate(() => ({ cat: (document.querySelector('#jrp input[name=jrp-cat]:checked') || {}).value, att: (document.querySelector('#jrp .att') || {}).textContent || '', ans: !!document.querySelector('#jrp .atc') }));
      check(`${tag}: 틀린 정보 알리기 → 유형 선택됨·지금 보던 화면 표시${pg === 'assistant/' ? '·보던 답 미리 보기(체크)' : ''}`, f.cat === 'wrong' && /지금 보던 화면/.test(f.att) && f.ans === (pg === 'assistant/'), f);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `fab-form-${(pg || 'home').replace(/\W/g, '')}-${w}.png`) });
      await p.evaluate(() => { const x = document.querySelector('#jrp .x'); if (x) x.click(); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3200);
      check(`${tag}: 다시 열면 안내 말풍선 안 나옴`, !(await p.evaluate(() => !!document.getElementById('jrp-hint'))));
      if (pg === 'assistant/') {
        await p.evaluate(() => { const b = [...document.querySelectorAll('#chat .afb [data-fbv="-1"]')].pop(); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } }); await p.waitForTimeout(400);
        const g = await p.evaluate(() => ({ h: (document.querySelector('#jrp-h') || {}).textContent || '', q: (document.querySelector('#jrp .att q') || {}).textContent || '', cat: (document.querySelector('#jrp input[name=jrp-cat]:checked') || {}).value }));
        check(`${tag}: 👎 → 그 답이 붙은 틀린 정보 알리기`, g.cat === 'wrong' && /^답 5 — 전세가와/.test(g.q), g);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `fab-down-${w}.png`) });
      }
    }
    check(`${tag}: 페이지 오류 없음`, !errs.length, errs.slice(0, 2));
    await ctx.close();
  }
  await br.close(); srv.close();
  console.log(`의견 보내기 단추: ${pass}개 통과, ${fail}개 실패`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('오류', e && e.stack || e); process.exitCode = 1; });
