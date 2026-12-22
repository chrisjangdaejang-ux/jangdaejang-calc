/* 대표 비서톡 보내기 전 검증 관문(대표 12/13 08:41·08:55 — 원고 06:30 → 자동 검증 06:30~07:40 → 모두 통과해야 08:00 발송, 실패면 보내지 않고 경보).
   engine docs/collab/58 8-12 ③. 검사(하나라도 실패 = 보내지 않음):
   ① 화면: 운영 사이트(github.io) 412px·PC × 브라우저 탭·앱 모드에서 오늘 원고가 접히지 않고 펼쳐져 보이는지(사진 4장). 서버 접수는 흉내만(표시 확인 ACK 는 보내지 않음)
   ② 소식: 굵은 제목(소식) 3건 이하 · 같은 날 제목 중복 없음 · 어제 원고 제목과 겹치지 않음
   ③ 숫자·날짜: 첫 줄 날짜·요일이 오늘 · 'A보다 B 낮/높/늘/줄' 차액 계산이 맞음 · 공개·발표일이 오늘보다 뒤가 아님
   ④ 내 단지 블록: 원고에 '내 단지' 블록이 있으면 숫자 모양·출처 줄 확인(기기 안 계산 — 서버는 관심 단지를 모름), 없으면 해당 없음
   ⑥ 가상 사용자 50명(tools/owner-gate-users.js): 412px 원고 펼침·사람마다 단지 블록 숫자 대조·빈 사람 어색한 문장·금지 문구·표시 시간
   ⑤ 금지 문구: assets/owner-msg.js check(투자 권유·다른 앱 이름·빈칸·숫자 모양·광고) + 광고·홍보 문구
   ⑦ 대표 실제 화면 경로(tools/owner-gate-paths.js, P0 #132 12/14): 운영 사이트 + 오늘 원고 + 실제 서버 함수(agent-backend.gs)로 만든 답으로, 대표가 원고를 여는 모든 길
      (설치 앱 알림·홈 아이콘·브라우저 탭(다른 알림 번호·구독 없음)·접수 전에 연 탭·다른 기기 먼저 표시·서버 늦음/오류·서비스 워커에 남은 어제 파일)에서
      오늘 원고가 제한 시간 안에 보이고 대체 카드가 없고 표시 기록(ACK)을 보내는지. 하나라도 실패면 보내지 않음
   실행: node tools/owner-gate.js [--site=https://…/jangdaejang-calc/] [--out=gate-out] [--no-ui]  → gate-out/gate.json·gate.md·shots/*.png, 실패면 종료 코드 1
   순수 함수(시험): textChecks(c, today, prev) · moneyOf · weekdayKo */
'use strict';
const fs = require('fs'), path = require('path');
const OM = require('../assets/owner-msg.js');

const WD = ['일', '월', '화', '수', '목', '금', '토'];
function weekdayKo(ymd) { const [y, m, d] = String(ymd).split('-').map(Number); return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
/** '41억원'·'45억 5,000만원'·'2,700만원'·'5억 8,200만 원' → 만 원 정수(없으면 null) */
function moneyOf(s) {
  const m = /^(?:(\d[\d,]*)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*원?$/.exec(String(s).replace(/\s+/g, ' ').trim());
  if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
const MONEY = '(?:\\d[\\d,]*\\s*억(?:\\s*\\d[\\d,]*\\s*만)?|\\d[\\d,]*\\s*만)\\s*원';
const AD = [/분양\s*(문의|상담|홍보)/, /선착순/, /특별\s*분양/, /지금\s*(바로\s*)?(사세요|계약하세요|신청하세요)/, /(광고)/, /할인\s*분양/, /프리미엄\s*보장/];
function heads(t) { const a = []; String(t || '').replace(/\*\*([^*\n]{2,80})\*\*/g, (_, h) => { a.push(h.trim()); return _; }); return a; }
function norm(h) { return String(h).replace(/[^가-힣A-Za-z0-9]/g, ''); }
/** 두 제목이 같은 소식인지(낱말 2글자 묶음 겹침 0.6 이상) */
function same(a, b) {
  const g = s => { const x = norm(s), o = new Set(); for (let i = 0; i < x.length - 1; i++) o.add(x.slice(i, i + 2)); return o; };
  const A = g(a), B = g(b); if (!A.size || !B.size) return false;
  let n = 0; A.forEach(x => { if (B.has(x)) n++; });
  return n / Math.min(A.size, B.size) >= 0.6;
}
/** 글만 보는 검사 → [{id, ok, why}] — c 오늘 원고, today 'YYYY-MM-DD', prev 어제(가장 최근 다른 날) 원고 또는 null */
function textChecks(c, today, prev) {
  const out = [], add = (id, ok, why) => out.push({ id, ok: !!ok, why: why || '' });
  const base = OM.check(c, today, { send: true });
  const t = c && typeof c.text === 'string' ? c.text : '';
  const ad = AD.map(re => re.exec(t)).filter(Boolean).map(k => k[0]);
  add('⑤ 금지 문구·모양', !base.length && !ad.length, base.concat(ad.map(x => 'ad:' + x)).join(','));
  /* ⑤ 내부 메모(작성 과정 설명) 문장 없음 — 대표 12/13 14:17 '앱 내 보유 목록도 미확인으로 … 사례로 안내했어요'가 그대로 보임. 맞춤 부분은 화면(기기 블록) 몫 */
  const META = /(보유\s*목록|관심\s*목록|앱\s*내|기기\s*(정보|목록)|미확인으로|확인되지\s*않아[^.\n]{0,40}(사용|대신)|자료를\s*사용했|사례로\s*안내했|안내했어요|원고|작성했|작성 기준|내부\s*메모)/;
  const memo = t.split(/(?<=[.!?。])\s+|\n/).filter(x => META.test(x)).map(x => x.trim().slice(0, 60));
  add('⑤ 내부 메모 문장 없음', !memo.length, memo.join(' / '));
  /* ② 소식 */
  const H = heads(t), dup = H.filter((h, i) => H.some((g, j) => j < i && same(g, h)));
  const PH = prev ? heads(prev.text) : [], old = H.filter(h => PH.some(g => same(g, h)));
  add('② 소식 1~3건', H.length >= 1 && H.length <= 3, H.length + '건' + (H.length ? '' : ' — 굵은 제목(소식)이 하나도 없음'));
  add('② 같은 날 중복 없음', !dup.length, dup.join(' / '));
  add('② 어제와 겹침 없음', !old.length, old.join(' / '));
  /* ③ 날짜·요일 */
  const [, mm, dd] = today.split('-').map(Number);
  const first = t.split('\n')[0] || '', fm = /(\d{1,2})월\s*(\d{1,2})일\s*([일월화수목금토])요일/.exec(first);
  add('③ 첫 줄 날짜·요일', !!fm && +fm[1] === mm && +fm[2] === dd && fm[3] === weekdayKo(today), fm ? fm[0] : '첫 줄에 날짜·요일 없음');
  /* 공개·발표·집계 날짜가 오늘보다 뒤면 안 됨(예정 일정은 제외) */
  const late = [];
  t.replace(/(?:(\d{1,2})월\s*)?(\d{1,2})일\s*(?:에\s*)?(발표|공개|집계|계약)/g, (w, m1, d1) => { const m2 = m1 ? +m1 : mm, d2 = +d1; if (m2 === mm && d2 > dd) late.push(w); return w; });
  add('③ 공개·발표일이 오늘 이후 아님', !late.length, late.join(' / '));
  /* 차액: '… A …(보다) B 낮/높/늘/줄/많/적' — 같은 문장 안 바로 앞 금액 두 개와 차액 */
  const bad = [];
  /* 앞 금액은 같은 문단 안 바로 앞 200자에서(앞 문장 '41억원에 계약' + 다음 문장 '45억 5,000만원보다 4억 5,000만원 낮아요') */
  t.split(/\n{2,}/).forEach(par => {
    const re = new RegExp(`(${MONEY})(보다|에서)\\s*(${MONEY})\\s*(낮|높|늘|줄|많|적|올|내|오르|떨어)`, 'g'); let m;
    while ((m = re.exec(par))) {
      const b = moneyOf(m[1]), d = moneyOf(m[3]);
      const before = par.slice(Math.max(0, m.index - 200), m.index).match(new RegExp(MONEY, 'g')) || [];
      const a = before.length ? moneyOf(before[before.length - 1]) : null;
      /* 방향까지(대표 12/13 15:57 — 예전엔 Math.abs 로 부호를 무시해 '낮아요'가 실제로는 높은 경우도 통과): 앞 금액 a 가 b 보다 낮다고 쓰면 a < b, 높다고 쓰면 a > b 이고 차이는 d */
      if (a != null && b != null && d != null) {
        const down = /^(낮|적|줄|내|떨어)/.test(m[4]), diff = a - b;
        if (Math.abs(diff) !== d) bad.push(`${before[before.length - 1]} ↔ ${m[1]} 차이 ${m[3]}(계산 ${Math.abs(diff).toLocaleString('ko-KR')}만)`);
        else if (m[2] === '보다' && diff !== 0 && (diff < 0) !== down) bad.push(`${before[before.length - 1]} ↔ ${m[1]} 방향 반대('${m[4]}' 인데 실제로는 ${diff < 0 ? '낮음' : '높음'})`);
        else if (m[2] === '보다' && diff === 0) bad.push(`${before[before.length - 1]} ↔ ${m[1]} 같은 금액인데 '${m[4]}'`);
      }
    }
  });
  add('③ 차액 계산', !bad.length, bad.join(' / '));
  /* ④ 내 단지 블록(있을 때만) */
  const my = /\*\*[^*\n]*내 단지[^*\n]*\*\*([\s\S]*?)(?=\n\*\*|\n\n출처|$)/.exec(t);
  add('④ 내 단지 블록', !my || (/(실거래|거래|새 거래 없음)/.test(my[1]) && !/NaN|undefined/.test(my[1])), my ? '' : '해당 없음(원고에 블록 없음 — 화면이 기기 안에서 계산)');
  return out;
}

/** ② 뉴스 선정 점수 반영(대표 12/13 14:17 — #189 점수 기준이 원고에 실제로 적용되는지): data/news.json 점수(sc) 상위 3개 중 원고 소식(굵은 제목+문단)에 들어간 것.
    news 에 sc 가 없으면(점수 전 자료) '해당 없음'. 막지 않고 '주의'로 보고(원고 소식은 집예보 자체 자료일 수도 있어서) */
function newsChecks(c, news) {
  const it = news && Array.isArray(news.items) ? news.items.filter(x => x && x.t && typeof x.sc === 'number') : [];
  if (!it.length) return [{ id: '② 점수 상위 소식 반영', ok: true, warn: true, why: '해당 없음(news.json 에 점수 없음)' }];
  const top = it.slice().sort((a, b) => b.sc - a.sc).slice(0, 3), paras = String(c.text || '').split(/\n{2,}/).filter(p => /\*\*/.test(p));
  const bg = s => { const x = norm(s), o = new Set(); for (let i = 0; i < x.length - 1; i++) o.add(x.slice(i, i + 2)); return o; };
  const hit = top.filter(n => { const A = bg(n.t); return paras.some(p => { const B = bg(p); let k = 0; A.forEach(x => { if (B.has(x)) k++; }); return A.size && k / A.size >= 0.45; }); });
  return [{ id: '② 점수 상위 소식 반영', ok: true, warn: !hit.length, why: `상위 3개 중 ${hit.length}개 반영` + (hit.length ? '' : ' — 상위: ' + top.map(n => n.t.slice(0, 24) + '(' + n.sc + ')').join(' / ')) }];
}

/* ---------- ① 운영 화면(412px·PC × 탭·앱) ---------- */
async function uiChecks(c, site, outDir) {
  let pw; try { pw = require('playwright'); } catch (e) { return [{ id: '① 화면', ok: false, why: 'playwright 없음' }]; }
  const br = await pw.chromium.launch(launchOpt()), out = [];
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  try {
    for (const [vw, vh, lab] of [[412, 900, '412px'], [1280, 900, 'PC']]) for (const app of [false, true]) {
      const name = `${lab}-${app ? '앱' : '탭'}`;
      const ctx = await br.newContext({ viewport: { width: vw, height: vh }, isMobile: vw < 600, hasTouch: vw < 600, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await pinClock(ctx, c.date);
      await ctx.addInitScript(isApp => {
        try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_ai_runner', '1'); } catch (e) {}
        if (isApp) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : mm(q); try { Object.defineProperty(navigator, 'standalone', { get: () => true }); } catch (e) {} }
      }, app);
      /* 서버 접수만 흉내(오늘 원고 id·해시). 표시 확인(pushTestShown) 등 다른 서버 쓰기는 보내지 않음 */
      await ctx.route(/script\.google\.com|workers\.dev/, r => {
        const b = r.request().postData() || '';
        if (/"action":"ownerToday"/.test(b)) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, fresh: true, mid: c.id, msha: c.sha256, day: c.date }) });
        if (r.request().method() === 'POST') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
        return r.continue();
      });
      /* 사이트의 원고 파일은 아직 main 과 같은지 모를 수 있어 오늘 원고로 고정(글자 그대로) */
      await ctx.route(/\/assistant\/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(c) }));
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', e => errs.push(String(e && e.message).slice(0, 120)));
      let ok = false, why = '';
      try {
        await pg.goto(site.replace(/\/?$/, '/') + 'assistant/', { waitUntil: 'load', timeout: 60000 });
        /* 대표 원고 말풍선만(data-mid 'om:owner-…') — 같은 모양의 공용 아침 원고('dy:daily-…')를 대표 원고로 세지 않음(12/22) */
        const OWN = '#chat [data-mid^="om:owner-"] .gb.bot.om, #chat .gb.bot.om[data-mid^="om:owner-"]';
        ok = await pg.waitForSelector(OWN, { timeout: 30000 }).then(() => true).catch(() => false);
        const v = await pg.evaluate(([first, OWN]) => {
          const e = document.querySelector(OWN); if (!e) return { why: '오늘 원고 말풍선 없음' };
          e.scrollIntoView({ block: 'start' });
          const closed = e.closest('details:not([open])'), r = e.getBoundingClientRect(), txt = e.innerText || '';
          return { closed: !!closed, h: r.height, wide: document.documentElement.scrollWidth > window.innerWidth + 1, starts: txt.replace(/\s+/g, ' ').indexOf(first.replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 20)) >= 0 };
        }, [c.text.split('\n')[0], OWN]);
        await pg.waitForTimeout(400);
        await pg.screenshot({ path: path.join(outDir, 'shots', `${name}.png`) });
        if (!ok) why = '30초 안에 오늘 원고가 안 보임';
        else if (v.why) { ok = false; why = v.why; }
        else if (v.closed) { ok = false; why = '접힌 채(details) 안에 있음'; }
        else if (!v.starts) { ok = false; why = '원고 첫 줄이 보이지 않음'; }
        else if (v.wide) { ok = false; why = '가로로 넘침'; }
        else if (v.h < 120) { ok = false; why = '말풍선이 너무 작음(펼쳐지지 않음)'; }
      } catch (e) { ok = false; why = String(e && e.message || e).slice(0, 120); }
      out.push({ id: `① 화면 ${name}`, ok, why: why || (errs.length ? '화면 오류 ' + errs[0] : ''), shot: `shots/${name}.png` });
      await ctx.close();
    }
  } finally { await br.close(); }
  return out;
}

/** 합성 원고(대표 12/13 15:57 5번) — 가상 사용자 50명 시험용. 형식(id·해시)은 정상이고 글은 내부 메모 없는 깨끗한 글. memo=true 면 일부러 메모 문장을 넣은 것(감지기 시험용).
    발송 경로가 없음: assistant/owner-msg.json 을 바꾸지 않고, 화면 시험이 서버 접수만 흉내(보내기·표시 확인 ACK 없음) */
async function synthMsg(today, memo) {
  const [, m, d] = today.split('-').map(Number);
  const text = `좋은 아침이에요, 대표님! ${m}월 ${d}일 ${weekdayKo(today)}요일입니다. 이번 주 흐름을 정리했어요.\n\n**강남권 매매 조정**\nA단지 거래를 정리했어요. 계약 사례이지 매물은 아니에요.\n\n**전세 갱신 소식**\n갱신 계약 소식도 함께 정리했어요.`
    + (memo ? '\n\n13일 신규 실거래 집계는 아직 확인되지 않아 12일 공개 자료를 사용했어요. 대표님의 앱 내 보유 목록도 미확인으로, 강남권 거래는 관심 생활권 사례로 안내했어요.' : '') + '\n\n출처: 집예보 국토교통부 실거래.';
  const c = { v: 2, id: `owner-${today.replace(/-/g, '')}-v99`, date: today, from: today, to: today, send: true, text, choices: [], src: 'engine#132 comment 0' };
  c.sha256 = await OM.sha(text); return c;
}
/** 내부 메모 감지기 자체 시험: 깨끗한 합성 원고는 통과·메모 든 합성 원고는 실패해야 감지기가 살아 있는 것 */
async function memoSelfTest(today) {
  const clean = textChecks(await synthMsg(today, false), today, null), memo = textChecks(await synthMsg(today, true), today, null);
  const f = (rows, k) => rows.find(r => r.id.indexOf(k) >= 0) || {};
  const a = clean.filter(r => !r.ok).map(r => r.id), b = f(memo, '내부 메모');
  return [{ id: '⑤ 깨끗한 합성 원고 글 검사 통과', ok: !a.length, why: a.join(',') },
    { id: '⑤ 메모 감지기 자체 시험(메모 든 합성 원고는 실패해야 함)', ok: b.ok === false && /보유 목록/.test(b.why || ''), why: b.ok === false ? '메모를 잡음: ' + String(b.why).slice(0, 50) : '메모를 못 잡음(감지기 고장)' }];
}

/** 예행연습(--today 가 실제 오늘과 다를 때, 예: 12/14 에 12/15 원고로 연습)만: 화면 시계를 그날 07:45 KST 로 맞춤(실제 시간처럼 흐름).
    실제 06:35·07:45 실행은 오늘 = 실제 날짜라 시계를 건드리지 않아요(예전과 같음). 12/14 예행연습에서 ①·⑥ 이 '원고 안 보임'으로 실패한 원인(화면은 12/14, 원고는 12/15) */
async function pinClock(ctx, today) { if (today && today !== todayKST()) await ctx.clock.install({ time: new Date(Date.parse(today + 'T07:45:00+09:00')) }); }
/** 브라우저 실행 옵션 — 환경변수 GATE_CHROME 이 있으면 그 크롬을 씀(브라우저 내려받기가 막힌 시험 환경용, 없으면 기본) */
function launchOpt() { return process.env.GATE_CHROME ? { executablePath: process.env.GATE_CHROME, args: ['--no-sandbox'] } : {}; }
/** 원고 고르기(--manuscript=파일): 기본은 assistant/owner-msg.json. 시험 원고 파일은 글 안의 {월}·{일}·{요일} 을 오늘로 채우고 날짜가 '{오늘}' 이면 id·날짜·sha256 도 만듦(읽기만 — 보내기와 무관) */
async function loadMsg(file, today) {
  if (!file) return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assistant', 'owner-msg.json'), 'utf8'));
  const c = JSON.parse(fs.readFileSync(file, 'utf8')), [, m, d] = today.split('-').map(Number);
  c.text = c.text.replace(/\{월\}/g, m).replace(/\{일\}/g, d).replace(/\{요일\}/g, weekdayKo(today));
  if (c.date === '{오늘}') { c.date = c.from = c.to = today; c.id = 'owner-' + today.replace(/-/g, '') + '-v1'; }
  c.sha256 = await OM.sha(c.text); return c;
}
function todayKST() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
/** 어제(오늘과 다른 날짜의 가장 최근) 원고 — git 기록에서 */
function prevMsg(today) {
  try {
    const cp = require('child_process'), file = 'assistant/owner-msg.json';
    const hs = cp.execSync(`git log -n 30 --format=%H -- ${file}`, { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    for (const h of hs) { try { const c = JSON.parse(cp.execSync(`git show ${h}:${file}`, { encoding: 'utf8' })); if (c && c.date && c.date < today && typeof c.text === 'string') return c; } catch (e) {} }
  } catch (e) {}
  return null;
}

async function run(o) {
  o = o || {};
  const today = o.today || todayKST(), outDir = o.out || 'gate-out';
  fs.mkdirSync(outDir, { recursive: true });
  const c = o.msg || await loadMsg(o.manuscript, today);
  const rows = textChecks(c, today, o.prev !== undefined ? o.prev : prevMsg(today));
  let news = o.news; if (news === undefined) { try { const r = await fetch(o.newsUrl || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/news.json?gate=' + Date.now(), { signal: AbortSignal.timeout(15000) }); news = r.ok ? await r.json() : null; } catch (e) { news = null; } }
  newsChecks(c, news).forEach(r => rows.push(r));
  if (!o.noUi) (await uiChecks(c, o.site || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', outDir)).forEach(r => rows.push(r));
  /* ⑦ 대표 실제 화면 경로(P0 #132 — 12/12~12/14 사흘 연속 '서버 접수됐는데 대표 화면에 안 보임'인데 관문은 통과): 접수 뒤 대표가 여는 모든 길을 실제 서버 함수 답으로 */
  if (!o.noUi && !o.noPaths) (await require('./owner-gate-paths.js').pathsCheck(c, o.site || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', outDir, { dataDir: o.dataDir, today })).forEach(r => rows.push(r));
  /* ⑥ 가상 사용자 50명(대표 12/13 14:21) — 사람마다 다른 기기 저장 상태로 412px 화면 확인, 한 명이라도 실패면 보내지 않음 */
  (await memoSelfTest(today)).forEach(r => rows.push(r));
  /* 50명은 합성 원고(깨끗한 글·정상 id/해시·발송 경로 없음)로 — 오늘 원고의 글(메모 문장 등)과 섞이지 않고 막는 화면·맞춤 블록만 가림. 진짜 원고는 ①·② ~ ⑤ 가 따로 검사 */
  if (!o.noUi && !o.noUsers) (await require('./owner-gate-users.js').usersCheck(o.synth || await synthMsg(today, false), o.site || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/', outDir, { n: o.users || 50, dataDir: o.dataDir })).forEach(r => rows.push(r));
  const ok = rows.every(r => r.ok), fails = rows.filter(r => !r.ok).map(r => r.id + (r.why ? ': ' + r.why : ''));
  const md = [`# 대표 비서톡 보내기 전 검증 — ${today} ${c.id || ''}`, '', `결과: **${ok ? '통과(08:00 발송 가능)' : '실패(보내지 않음)'}**`, '', '| 검사 | 결과 | 내용 |', '|---|---|---|']
    .concat(rows.map(r => `| ${r.id} | ${r.ok ? (r.warn ? '주의' : '통과') : '실패'} | ${String(r.why || '').replace(/\|/g, '/')}${r.shot ? ' · ' + r.shot : ''} |`)).join('\n');
  fs.writeFileSync(path.join(outDir, 'gate.json'), JSON.stringify({ today, id: c.id, ok, rows }, null, 1));
  fs.writeFileSync(path.join(outDir, 'gate.md'), md + '\n');
  return { ok, rows, fails, md };
}
module.exports = { run, loadMsg, launchOpt, pinClock, synthMsg, memoSelfTest, textChecks, newsChecks, moneyOf, weekdayKo, heads, same, uiChecks };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
  run({ site: arg('site') || undefined, out: arg('out') || 'gate-out', noUi: process.argv.includes('--no-ui'), noUsers: process.argv.includes('--no-users'), noPaths: process.argv.includes('--no-paths'), users: +arg('users') || undefined, manuscript: arg('manuscript') || undefined, dataDir: arg('data-dir') || undefined, today: arg('today') || undefined }).then(r => {
    console.log(r.md);
    if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, r.md + '\n'); } catch (e) {}
    if (!r.ok) { console.log('검증 실패: ' + r.fails.join(' · ')); r.fails.slice(0, 8).forEach(f => console.log('::error title=검증 관문 실패::' + String(f).replace(/[\r\n%]/g, ' ').slice(0, 300))); process.exitCode = 1; }   // 12/22 실행 화면 맨 위에 실패 검사 이름·이유(경보 이슈 주소로 바로 보임)
  }).catch(e => { console.log('검증 오류: ' + (e && e.message)); process.exitCode = 1; });
}
