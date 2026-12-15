/* 홈 질문창 확인(대표 12/15 13:16 '크롬·카카오 앱 안 브라우저·설치 앱·PC에서 입력창이 하나만 보이고, 모두 동일한 실제 AI 비서로 연결되는지 확인'):
   공개 손님 상태(미리 보기 끔)로 홈을 열어 ① 보이는 질문 입력창이 정확히 하나인지 ② 문구·보조 문구 ③ 옛 '부동산, 무엇이든 물어보세요'·'내 비서에게 물어보기' 띠·길잡이 질문창이 안 보이는지
   ④ 배치 순서(질문창 → 오늘 나에게 중요한 것 → 최근 상담/비서 소식 → 바로가기 → 주간 브리핑) ⑤ 질문을 넣으면 내 비서(assistant/?q=)로 가서 실제 AI 답이 오는지.
   네 가지 환경: 크롬(휴대폰) · 카카오톡 앱 안 브라우저(같은 휴대폰 화면, 카카오 UA) · 설치 앱(display-mode standalone) · PC(1280). 비용: 환경당 AI 답 1번(약 4원 어림). */
'use strict';
const PROFILES = [
  { id: 'chrome', ko: '크롬(휴대폰)', vp: { width: 390, height: 844 }, ua: 'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' },
  { id: 'kakao', ko: '카카오톡 앱 안 브라우저(안드로이드는 크롬으로 자동 전환 — 전환 못 할 때 화면 ?ext=1)', path: '?ext=1', vp: { width: 390, height: 844 }, ua: 'Mozilla/5.0 (Linux; Android 14; SM-S928N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410230' },
  { id: 'app', ko: '설치 앱(홈 화면 아이콘)', path: '?source=pwa', vp: { width: 390, height: 844 }, ua: 'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', standalone: true },
  { id: 'pc', ko: 'PC', vp: { width: 1280, height: 860 }, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' }
];
const Q = '홈 질문창 확인: 전세가율이 뭐예요? 한 문장으로';

/** 브라우저 안에서 홈 상태 읽기(보이는 것만) */
function readHome() {
  const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden]'); };
  const inputs = [...document.querySelectorAll('input[type=search], input[type=text], input:not([type]), textarea')].filter(vis);
  const text = document.body.innerText || '';
  const order = ['.h2-ask', '#h2Today', '#h2Cont', '.h2-go', '#h2Wk'].map(q => { const box = document.querySelector(q); return box && vis(box) ? Math.round(box.getBoundingClientRect().top + scrollY) : null; });
  return { inputs: inputs.length, ph: inputs.map(i => i.placeholder || '').slice(0, 3), h1: (document.getElementById('h2T') || {}).textContent || '', sub: (document.querySelector('.h2-sub') || {}).textContent || '',
    old: ['부동산, 무엇이든 물어보세요', '내 비서에게 물어보기', '무엇이 고민이세요?'].filter(s => text.indexOf(s) >= 0), order, home2: document.documentElement.classList.contains('home2'),
    standalone: matchMedia('(display-mode: standalone)').matches };
}

async function runHomeCheck({ browser, port, TOKEN, EP, WK, log }) {
  const out = [];
  for (const P of PROFILES) {
    const r = { id: P.id, ko: P.ko, ok: false, fails: [] };
    let ctx = null;
    try {
      ctx = await browser.newContext({ viewport: P.vp, userAgent: P.ua, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul', isMobile: P.vp.width < 600, hasTouch: P.vp.width < 600 });
      const dev = ('homechk' + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, '').slice(0, 24);
      /* 공개 손님 상태: 미리 보기 끔. 실제 AI 비용을 시험 예산으로 잡도록 시험 코드만 넣음(손님 화면에는 영향 없음) */
      await ctx.addInitScript(([tok, dv, ep, wk, sa]) => { try { localStorage.removeItem('jdj_assistant_preview'); localStorage.removeItem('jdj_home2_preview'); localStorage.setItem('jdj_llm_code', tok); localStorage.setItem('jdj_llm_dev', dv); localStorage.setItem('jdj_ai_runner', '1'); if (ep) localStorage.setItem('jdj_ai_ep', ep); if (wk) localStorage.setItem('jdj_ai_wk', wk); } catch (e) {}
        if (sa) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, onchange: null } : mm(q); try { Object.defineProperty(navigator, 'standalone', { get: () => true }); } catch (e) {} } }, [TOKEN, dev, EP || '', WK || '', !!P.standalone]);
      const pg = await ctx.newPage();
      const errs = []; pg.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
      await pg.goto(`http://127.0.0.1:${port}/${P.path || ''}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await pg.waitForSelector('#h2Q', { timeout: 20000 }).catch(() => null);
      await pg.waitForTimeout(1500);
      const h = await pg.evaluate(readHome);
      Object.assign(r, { home: h });
      if (!h.home2) r.fails.push('새 홈이 아님');
      if (h.inputs !== 1) r.fails.push(`보이는 입력창 ${h.inputs}개`);
      if (h.h1 !== '집예보 비서에게 무엇이든 물어보세요') r.fails.push('질문창 문구 다름: ' + h.h1);
      if (h.sub.indexOf('아파트·상가·건물·토지·전월세·세금·청약까지') < 0) r.fails.push('보조 문구 없음');
      if (h.old.length) r.fails.push('옛 질문창·띠 보임: ' + h.old.join('·'));
      const ord = h.order.filter(x => x != null); if (ord.some((y, i) => i && y < ord[i - 1])) r.fails.push('배치 순서 다름: ' + JSON.stringify(h.order));
      /* 질문 → 내 비서로 이동 → 실제 AI 답 */
      await pg.fill('#h2Q', Q);
      await pg.press('#h2Q', 'Enter'); await pg.waitForURL(/\/assistant\//, { timeout: 20000 }).catch(() => {}); if (!/\/assistant\//.test(pg.url())) r.fails.push('내 비서로 이동 안 함');
      const asked = await pg.waitForFunction(q => (document.body.innerText || '').indexOf(q) >= 0, Q, { timeout: 20000 }).then(() => true).catch(() => false);
      if (!asked) r.fails.push('내 비서에 질문이 안 넘어감');
      r.url = pg.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, '');
      const t0 = Date.now();
      await pg.waitForFunction(() => !!window.JDJ_LAST_TRACE, null, { timeout: 90000 }).catch(() => {});
      const ans = await pg.waitForFunction(() => { const b = [...document.querySelectorAll('.gb.bot.hy')].pop(); const t = b ? b.innerText : ''; return t && t.length > 20 && !/답을 만드는 중|생각하는 중/.test(t) ? t : null; }, null, { timeout: 90000 }).then(x => x.jsonValue()).catch(() => '');
      r.ms = Date.now() - t0; r.ans = String(ans || '').replace(/\s+/g, ' ').slice(0, 220);
      const tr = await pg.evaluate(() => window.JDJ_LAST_TRACE || null).catch(() => null);
      r.live = !!(tr && tr.live); r.tools = tr && tr.tools || [];
      if (!ans) r.fails.push('답 없음');
      else if (!r.live) r.fails.push('실제 AI 답 아님(규칙 답)');
      if (errs.length) r.fails.push('화면 오류: ' + errs[0]);
      r.ok = !r.fails.length;
    } catch (e) { r.fails.push('확인 실패: ' + String(e && e.message || e).slice(0, 160)); }
    finally { if (ctx) await ctx.close().catch(() => {}); }
    out.push(r);
    (log || console.log)(`홈 확인 ${r.ko}: ${r.ok ? '통과' : '실패'} — 입력창 ${r.home ? r.home.inputs : '?'}개 · 문구 '${r.home ? r.home.h1 : ''}' · 이동 ${r.url || '-'} · 실제 AI ${r.live ? '예' : '아니오'}${r.ms ? ' · ' + (r.ms / 1000).toFixed(1) + '초' : ''}${r.fails.length ? ' · ' + r.fails.join(' | ') : ''}\n    답: ${r.ans || '(없음)'}`);
  }
  return out;
}

module.exports = { runHomeCheck, PROFILES, readHome, Q };
