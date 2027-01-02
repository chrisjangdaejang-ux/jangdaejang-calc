/* '원룸·투룸' 끝까지 시험 — 대표 2026-12-19 21:20 '1차 출시 전에 원룸·투룸 만들어'(engine #381)
   홈 '어떤 부동산인가요'의 [원룸·투룸] → 지역 고르기 → 결과 숫자가 원자료와 맞는지(틀린 계산과는 달라야 함) → 그래프 → 지도를
   지역 4곳(서울 관악구·경기 수원시·부산 해운대구·전남 해남군) × 휴대폰 3크기(360·390·412)·PC(1280)로 사람이 누르는 순서대로 확인한다.

   실행: node tools/oneroom-e2e-test.js </dev/null
         OR_BASE=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/ node tools/oneroom-e2e-test.js   (운영 사이트를 직접)
         --views=390,1280   --regions=관악,해남
   OR_BASE 가 없으면 이 저장소 파일 + 실제 공개 데이터(gh-pages 지금 판)를 tools/e2e/server.js 로 띄워 시험한다.
   결과: 지역 × 화면 크기 표 + /tmp/oneroom-e2e/result.json · 화면 사진 /tmp/oneroom-e2e/*.png. 실패가 있으면 종료 코드 1.

   정답 계산은 이 파일 안에서 원자료(JSON)를 직접 읽어 따로 한다(화면 코드 assets/oneroom-core.js 를 쓰지 않음):
     원룸 = 전용 33㎡ 이하 · 기간 = 자료가 덮는 마지막 계약일(= min(자료 끝 달 말일, 파일의 실제 마지막 계약일 last, 자료를 받은 날 — 파일 판 표시 'YYYY-MM-DD/…'))까지 최근 12개월, 날짜 단위
       (대표 2026-12-20 08:02 '통계가 있는 날짜로 표기' — 신고가 아직 들어오는 마지막 달도 넣고, 화면에 실제 날짜 '…년 …월 …일 ~ …년 …월 …일 계약 · …월 …일까지 신고된 거래 기준'과 최근 달 안내)
       · 갱신(구분 1) 뺌 · 월세 = 월세 > 0 계약의 월세 중간값 · 전세 = 월세 0 계약 보증금 중간값
     매매 = 빌라(villa/h)·오피스텔(offi) 같은 크기·같은 날짜 기간 직거래 포함 금액 중간값(대표 12/21)
   틀린 계산(갱신 포함·투룸 크기·전체 기간·예전 '신고 끝난 달까지(달 단위)')으로 나온 값과 화면 값이 같으면 실패(그 값들이 정답과 다를 때만). */
'use strict';
/* 합치기 전 전체 시험(CI)에서는 건너뜀 — 브라우저 16번·바깥 자료를 받는 긴 시험이라 직접 실행(또는 OR_E2E=1)으로만 */
if (process.env.CI && process.env.OR_E2E !== '1') { require('./verdict.js').unknown('browser', 'CI 에서는 안 돌림 — 직접: node tools/oneroom-e2e-test.js'); process.exit(0); }
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const L = require('./e2e/lib');

const OUT = process.env.OR_OUT || '/tmp/oneroom-e2e';
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3).split(',').filter(Boolean);
const VONLY = arg('views'), RONLY = arg('regions');
const VIEWS = [{ w: 360, h: 800, m: true }, { w: 390, h: 844, m: true }, { w: 412, h: 915, m: true }, { w: 1280, h: 800, m: false }].filter(v => !VONLY.length || VONLY.includes(String(v.w)));
const REGIONS = [
  { n: '서울 관악구', sd: /서울/, g: /^관악구/ },
  { n: '경기 수원시', sd: /경기/, g: /수원/ },
  { n: '부산 해운대구', sd: /부산/, g: /해운대/ },
  { n: '전남 해남군', sd: /전남|전라남/, g: /해남/ },
  /* 가장자리 경우: 계약이 아주 적은 군(범위·그래프를 숨기는지), 빌라만 조금·다가구 위주인 섬 군 */
  { n: '전남 신안군(표본 적음)', sd: /전남|전라남/, g: /신안/ },
  { n: '경북 울릉군(다가구 위주)', sd: /경북|경상북/, g: /울릉/ }
].filter(r => !RONLY.length || RONLY.some(x => r.n.includes(x)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 정답(원자료에서 따로 계산) ---------- */
function median(a) { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), k = (s.length - 1) / 2; return (s[Math.floor(k)] + s[Math.ceil(k)]) / 2; }
const ymShift = (ym, n) => { const t = +String(ym).slice(0, 4) * 12 + +String(ym).slice(4, 6) - 1 + n; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); };
/* 완결월은 시험이 따로 셈(화면 코드 period-core 를 쓰지 않음): 자료 끝 달의 전달 */
const closedOf = to => ymShift(to, -1);
/* 날짜 창은 시험이 따로 셈(화면 코드 period-core 를 쓰지 않음) */
const D8 = d => Number(String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'));
const dOf = n => { const s = String(n); return new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8))); };
/** 파일들(to 'YYYYMM', v 'YYYY-MM-DD/…') → { lo, end, got } : end = min(각 파일 끝 달 말일, 받은 날)의 가장 이른 값, lo = end 의 12개월 전 다음 날 */
function windowOf(fs) {
  let got = 0; const ends = [];
  for (const f of fs) { if (!f || !/^\d{6}$/.test(String(f.to))) continue; const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(f.v || '')); const g = m ? Number(m[1] + m[2] + m[3]) : 0; if (g && !got) got = g;
    /* 12/26 메인 기준 '공개 자료 마지막 계약일부터 거꾸로': 파일에 실제 마지막 계약일(last, 엔진 rent_site.cur_end)이 있으면 그 날(같은 달·더 이를 때) — 화면 period-core coverEnd 와 같은 규칙.
       예전에는 받은 날(12/26)까지로 셌는데 자료에는 12/24 계약까지만 있어 하루씩 어긋났음 */
    let me = D8(new Date(Date.UTC(+String(f.to).slice(0, 4), +String(f.to).slice(4, 6), 0))); const l = +f.last || 0;
    if (l && l < me && String(l).slice(0, 6) === String(f.to)) me = l;
    ends.push(g && g < me ? g : me); }
  if (!ends.length) return null; const end = Math.min(...ends), e = dOf(end);
  const back = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth() - 12, 1)); const last = new Date(Date.UTC(back.getUTCFullYear(), back.getUTCMonth() + 1, 0)).getUTCDate();
  back.setUTCDate(Math.min(e.getUTCDate(), last)); back.setUTCDate(back.getUTCDate() + 1);
  return { lo: D8(back), end, got };
}
const korDay = n => { const s = String(n); return `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일`; };
function oracle(files, o) {
  const WN = files.win, nx = n => { const d = dOf(n); d.setUTCDate(d.getUTCDate() + 1); return D8(d); };
  const lo = o.all ? 0 : o.oldMonth ? Number(ymShift(closedOf(files.to), -11) + '01') : WN.lo, hi = o.all ? 1e9 : o.oldMonth ? Number(ymShift(closedOf(files.to), 1) + '01') : nx(WN.end), inBand = a => o.big ? a > 33 && a <= 60 : a > 0 && a <= 33;
  const W = [], J = [], rows = [];
  for (const f of [files.v, files.o]) for (const u of (f && f.units) || []) for (const t of (o.dong && u[0] !== o.dong ? [] : u[10] || [])) {
    if (!inBand(t[1])) continue; rows.push(t);
    if (t[0] < lo || t[0] >= hi || (t[5] === 1 && !o.renew)) continue;
    if (t[4] > 0) W.push(t[4]); else if (t[3] > 0) J.push(t[3]);
  }
  return { rent: median(W), jeon: median(J), nW: W.length, nJ: J.length, rows };
}
function saleOracle(vh, of, to, o, W) {
  o = o || {}; const end = closedOf(to), dn = n => { const d = dOf(n); d.setUTCDate(d.getUTCDate() + 1); return D8(d); };
  const lo = o.oldMonth ? Number(ymShift(end, -11) + '01') : W.lo, hi = o.oldMonth ? Number(ymShift(end, 1) + '01') : dn(W.end), A = [];
  if (vh && vh.ta) for (const k of Object.keys(vh.ta)) for (const t of vh.ta[k]) if (t[0] >= lo && t[0] < hi && t[1] > 0 && t[1] <= 33 && (!o.noDirect || t[4] !== 1)) A.push(t[3]);
  if (of && of.units) for (const u of of.units) for (const t of u.t || []) if (t[0] >= lo && t[0] < hi && t[1] > 0 && t[1] <= 33 && (!o.noDirect || t[5] !== 1)) A.push(t[3]);
  return { med: median(A), n: A.length };
}
/** 화면 글 → 숫자(만 원): '월 55만 원' → 55 · '1억 8,630만 원' → 18630 · '2억 원' → 20000 · '57.5만 원' → 57.5 */
function manOf(s) {
  const m = /(?:(\d[\d,]*)\s*억)?\s*(?:([\d,]+(?:\.\d+)?)\s*만)?/.exec(String(s).replace(/^월\s*/, '')); if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
/** 화면 표시 규칙(월세 소수 첫째 자리, 보증금 만 원 반올림)으로 같다고 볼 수 있는지 */
const sameRent = (shown, want) => shown != null && want != null && Math.abs(shown - Math.round(want * 10) / 10) < 0.051;
const sameMan = (shown, want) => shown != null && want != null && shown === Math.round(want);

async function getJSON(base, rel) {
  const u = new URL('../jangdaejang-data/data/' + rel, base).href;
  const r = await fetch(u).catch(() => null); return r && r.ok ? r.json() : null;
}

/* ---------- 지도 확인 ---------- */
async function readMap(p, expect) {
  await p.waitForFunction(() => document.querySelector('.leaflet-container, #map'), null, { timeout: 20000 }).catch(() => {});
  await sleep(1500);
  /* 운영(실제 카카오맵)은 SDK 를 받아 오는 동안 '지도를 준비하고 있어요…' — 그 글이 사라지고 표시(핀·묶음)가 뜰 때까지 기다림(최대 40초) */
  await p.waitForFunction(() => !/불러오는 중|준비하고 있어요/.test((document.querySelector('.leaflet-container, #map') || document.body).parentElement.innerText) && (document.documentElement.dataset.mapEngine || !document.getElementById('map')), null, { timeout: 40000 }).catch(() => {});
  await sleep(1000);
  return p.evaluate(expect => {
    const m = document.querySelector('.leaflet-container') || document.querySelector('#map'); if (!m) return { ok: false, why: '지도 칸 없음' };
    const b = m.getBoundingClientRect(), inView = e => { const r = e.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom; };
    let marks = [...document.querySelectorAll('.leaflet-marker-pane > *, .leaflet-overlay-pane path, .leaflet-overlay-pane canvas')].filter(inView).length;
    if (!marks && !document.querySelector('.leaflet-container')) marks = [...m.querySelectorAll('div,span,button')].filter(e => !e.children.length && e.textContent.trim() && inView(e) && !/카카오|Kakao|©|\+|−|-/.test(e.textContent.trim())).length;
    const txt = document.body.innerText, hit = expect.find(x => txt.includes(x));
    const ok = b.width >= 250 && b.height >= 200 && marks > 0 && !!hit;
    return { ok, marks, why: ok ? '' : b.width < 250 || b.height < 200 ? '지도 칸이 너무 작음' : !marks ? '지도에 표시(핀·묶음)가 없음' : `지도에 고른 곳(${expect.join('·')}) 이름이 안 보임` };
  }, expect);
}

/* ---------- 지역 하나 × 화면 하나 ---------- */
async function runFlow(browser, base, R, v) {
  const r = { region: R.n, view: `${v.w}×${v.h}`, ok: true, steps: {}, why: [], nums: {} };
  const pass = k => { if (!(k in r.steps)) r.steps[k] = '○'; }, fail = (k, why) => { r.steps[k] = '✗'; r.ok = false; r.why.push(`${k}: ${why}`); };
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
  if (!process.env.OR_BASE) { await L.blockOutside(ctx); await L.makeMock().install(ctx); } else await L.prodGuard(ctx);   // 운영: 읽기만 진짜, 쓰기·유료 AI·방문 집계는 막음
  const p = await ctx.newPage(), errs = [], host = new URL(base).host;
  p.on('pageerror', e => errs.push('스크립트 오류: ' + String(e.message).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errs.push('콘솔 오류: ' + m.text().slice(0, 160)); });
  p.on('response', x => { const u = x.url(); if (new URL(u).host === host && x.status() >= 400 && !/\/jangdaejang-data\/|favicon/.test(u)) errs.push(`같은 사이트 ${x.status()}: ${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 100)}`); });
  try {
    /* ① 홈 → [원룸·투룸] */
    await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('[data-cats] nav a', { timeout: 20000 }).catch(() => {});
    const home = await p.evaluate(() => {
      const a = [...document.querySelectorAll('[data-cats] nav a')].find(x => /원룸·투룸/.test(x.innerText)); if (!a) return { ok: false, why: "홈 '어떤 부동산인가요'에 원룸·투룸 단추가 없음" };
      const b = a.getBoundingClientRect(), W = document.documentElement.clientWidth, sibs = [...a.parentElement.children].map(e => e.getBoundingClientRect());
      const overlap = sibs.some(s => s !== b && !(s.right <= b.left + 1 || s.left >= b.right - 1 || s.bottom <= b.top + 1 || s.top >= b.bottom - 1) && s.top !== b.top);
      /* 줄 맞춤: 마지막 줄 오른쪽 끝이 다른 줄 오른쪽 끝과 같은지(빈칸 없이) */
      const rights = [...new Set(sibs.map(s => Math.round(s.top)))].map(t => Math.max(...sibs.filter(s => Math.round(s.top) === t).map(s => Math.round(s.right))));
      a.setAttribute('data-or', '1');
      return { ok: b.width > 40 && b.right <= W + 1 && b.left >= 0 && !overlap && Math.max(...rights) - Math.min(...rights) <= 2, n: sibs.length, rights, why: b.right > W + 1 ? '원룸·투룸 단추가 화면 밖으로 잘림' : overlap ? '단추가 겹침' : `줄 끝이 맞지 않음(빈칸) ${rights.join(',')}` };
    });
    if (!home.ok) fail('홈', home.why); else {
      await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), p.click('[data-or="1"]')]);
      /\/oneroom\/(\?|$)/.test(p.url()) ? pass('홈') : fail('홈', '다른 화면으로 감: ' + p.url());
      r.steps['홈 칸 수'] = home.n === 11 ? '○' : '✗'; if (home.n !== 11) { r.ok = false; r.why.push(`홈 종류 단추 ${home.n}개(11개여야)`); }
    }
    if (!/\/oneroom\//.test(p.url())) await p.goto(new URL('oneroom/', base).href, { waitUntil: 'domcontentloaded' });
    /* ② 지역 고르기 */
    await p.waitForFunction(() => document.querySelector('#sido') && document.querySelector('#sido').options.length > 3, null, { timeout: 30000 });
    const sdv = await p.$eval('#sido', (s, re) => { const o = [...s.options].find(x => new RegExp(re).test(x.textContent)); return o ? o.value : ''; }, R.sd.source);
    if (!sdv) throw new Error('시·도 칸에 ' + R.n + ' 없음');
    await p.selectOption('#sido', sdv);
    await p.waitForFunction(() => !document.querySelector('#sgg').disabled && document.querySelector('#sgg').options.length > 1, null, { timeout: 25000 });
    const g = await p.$eval('#sgg', (s, re) => { const o = [...s.options].find(x => new RegExp(re).test(x.textContent)); return o ? { v: o.value, t: o.textContent } : null; }, R.g.source);
    if (!g) { fail('지역', '시·군·구 칸에 없음'); throw new Error('stop'); }
    r.pick = g.t; await p.selectOption('#sgg', g.v);
    await p.waitForFunction(() => document.querySelector('#res .dhead h2'), null, { timeout: 60000 });
    await p.waitForFunction(() => !document.querySelector('#sale .loading'), null, { timeout: 60000 }).catch(() => {});
    await sleep(600);
    pass('지역');
    /* ③ 숫자 ↔ 원자료 */
    const rx = await getJSON(base, 'rent/index.json'), k = (rx.sgg[g.v] || {}).k || {};
    const files = { v: k.v ? await getJSON(base, `rent/v/${g.v}.json`) : null, o: k.o ? await getJSON(base, `rent/o/${g.v}.json`) : null };
    files.to = (files.v || files.o || {}).to;
    const dsrc = k.d ? await getJSON(base, `rent/d/${g.v}.json`) : null;
    files.win = windowOf([files.v, files.o, dsrc]);
    if (!files.win) { fail('기간', '자료 끝 달·받은 날을 읽지 못함'); throw new Error('stop'); }
    /** 화면 숫자 ↔ 정답 (o: {big 투룸, dong}) — 이름표 lab 으로 기록 */
    const checkNums = async (lab, o) => {
    const shown = await p.evaluate(() => { const t = s => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; };
      return { per: t('[data-n="period"]'), ptxt: document.querySelector('[data-n="periodText"]') ? document.querySelector('[data-n="periodText"]').innerText.replace(/\s+/g, ' ').trim() : null, basis: t('#res .basis'), wr: t('[data-n="wr"]'), jd: t('[data-n="jd"]'), sa: t('[data-n="sa"]'), empty: !!document.querySelector('#noDeals'), wrr: t('[data-n="wrr"]'),
        rows: [...document.querySelectorAll('#deals tbody tr')].slice(0, 8).map(e => [+e.dataset.ymd, +e.dataset.dep, +e.dataset.rent]) }; });
    const want = oracle(files, o), wrongs = { '갱신 포함': oracle(files, Object.assign({ renew: 1 }, o)), [o.big ? '원룸 크기' : '투룸 크기']: oracle(files, Object.assign({}, o, { big: !o.big })), '전체 기간': oracle(files, Object.assign({ all: 1 }, o)), '예전 신고 끝난 달까지(달 단위)': oracle(files, Object.assign({ oldMonth: 1 }, o)) };
    if (o.dong) wrongs['동 전체'] = oracle(files, { big: o.big });
    r.nums[lab] = `월세 ${shown.wr || '—'}(정답 ${want.rent ?? '—'}) · 전세 ${shown.jd || '—'}(정답 ${want.jeon ?? '—'})`;
    /* 기간: 자료가 덮는 마지막 계약일까지 최근 12개월(날짜) — 화면 숨은 값·보이는 글이 정확히 그 날짜인지 + 받은 날 + 최근 달 안내 */
    const W = files.win, wantPer = `${W.lo}-${W.end}`, gs = String(W.got), sameY = gs.slice(0, 4) === String(W.end).slice(0, 4);
    const wantTxt = `${korDay(W.lo)} ~ ${korDay(W.end)} 계약 · ${sameY ? `${+gs.slice(4, 6)}월 ${+gs.slice(6, 8)}일` : korDay(gs)}까지 신고된 거래 기준`;
    if (shown.per !== wantPer) fail(lab, `기간 숨은 값 ${shown.per} ≠ 날짜 창 ${wantPer}`);
    if (shown.ptxt !== wantTxt) fail(lab, `기간 글 '${shown.ptxt}' ≠ '${wantTxt}'`);
    if (/^\d{4}년 \d{1,2}월 ~ /.test(shown.ptxt || '')) fail(lab, '기간이 아직 달 이름만(예전 표기)');
    r.ptxt = shown.ptxt;
    r.nums[lab] += ` · 기간 ${shown.ptxt || shown.per}`;
    if (!want.nW && !want.nJ) { shown.empty ? pass(lab) : fail(lab, '원자료에 계약이 없는데 숫자를 보여 줌'); r.note = (r.note ? r.note + ' · ' : '') + lab + ' 최근 1년 계약 없음 — 안내 문구 확인'; return shown; }
    if (shown.empty) { fail(lab, '계약이 있는데 없다고 함'); return shown; }
    { const e30 = dOf(W.end); e30.setUTCDate(e30.getUTCDate() + 30); const needNote = D8(e30) > W.got;
      const note = `가장 최근 달(${+String(W.end).slice(4, 6)}월) 계약은 신고 기한(계약 뒤 30일)이 남아 있어 앞으로 더 들어올 수 있어요.`;
      if (needNote !== (shown.basis || '').includes(note)) fail(lab, needNote ? '최근 달(신고 중) 안내가 없음' : '신고 기한이 지났는데 최근 달 안내가 있음');
      if (/시세 계산에서 뺐어요/.test(shown.basis || '')) fail(lab, "예전 '신고 중인 달은 뺐어요' 글이 남음"); }
    const sw = manOf(shown.wr), sj = manOf(shown.jd);
    if (want.nW && !sameRent(sw, want.rent)) fail(lab, `월세 화면 ${shown.wr} ≠ 정답 ${want.rent}`);
    if (want.nJ && !sameMan(sj, want.jeon)) fail(lab, `전세 화면 ${shown.jd} ≠ 정답 ${want.jeon}`);
    if (!want.nW && shown.wr !== '—') fail(lab, '월세 계약이 없는데 값이 보임');
    if (!want.nJ && shown.jd !== '—') fail(lab, '전세 계약이 없는데 값이 보임');
    if (want.nW && want.nW < 4 && shown.wrr !== '—') fail(lab, `계약 ${want.nW}건뿐인데 범위를 보여 줌`);
    for (const [nm, x] of Object.entries(wrongs)) {
      if (x.rent != null && want.rent != null && Math.round(x.rent * 10) !== Math.round(want.rent * 10) && sameRent(sw, x.rent)) fail(lab, `월세가 '${nm}' 계산과 같음`);
      if (x.jeon != null && want.jeon != null && Math.round(x.jeon) !== Math.round(want.jeon) && sameMan(sj, x.jeon)) fail(lab, `전세가 '${nm}' 계산과 같음`);
    }
    if (want.nW && sameRent(Math.round(want.rent * 10) / 10 + 1, want.rent)) fail(lab, '비교 도구 오류');
    const has = row => want.rows.some(t => t[0] === row[0] && t[3] === row[1] && (+t[4] || 0) === row[2]);
    const missing = shown.rows.filter(x => !has(x));
    if (!shown.rows.length) fail(lab, '최근 계약 목록이 비어 있음');
    else if (missing.length) fail(lab, `원자료에 없는 계약 줄 ${JSON.stringify(missing[0])}`);
    else if (has([shown.rows[0][0], shown.rows[0][1] + 1, shown.rows[0][2] + 7777])) fail(lab, '가짜 줄도 찾아짐(비교가 느슨함)');
    if (shown.rows.some((x, i) => i && x[0] > shown.rows[i - 1][0])) fail(lab, '최근 계약이 최신순이 아님');
    pass(lab); return shown;
    };
    const shown = await checkNums('원룸 숫자', {});
    shown.srows = [];
    
    /* 단독·다가구: 화면 줄(동마다 최근 값)이 rent/d 원자료의 '30㎡ 미만' 행 마지막 값과 같은지(다른 면적대 값과는 달라야) */
    const dfile = k.d ? await getJSON(base, `rent/d/${g.v}.json`) : null;
    const hrows = await p.$$eval('#house tbody tr', ts => ts.slice(0, 6).map(t => ({ dong: t.dataset.dong, wr: t.dataset.wr, wd: t.dataset.wd, j: t.dataset.j, txt: t.innerText })));
    if (dfile) {
      const lastv = a => { if (!Array.isArray(a)) return ''; for (let i = a.length - 1; i >= 1; i--) if (a[i] > 0) return String(a[i]); return ''; };
      const rowOf = (dong, band) => dfile.units.find(u => u[0] === dong && u[1] === band);
      const wantN = dfile.units.filter(u => u[1] === '30㎡ 미만').length;
      if (Math.min(wantN, 15) !== (await p.$$eval('#house tbody tr', t => t.length))) fail('다가구', `줄 수 ${wantN}개여야`);
      let bad = 0;
      for (const h of hrows) { const u = rowOf(h.dong, '30㎡ 미만'); if (!u || lastv(u[6]) !== h.wr || lastv(u[5]) !== h.wd || lastv(u[4]) !== h.j) bad++;
        if (h.wr && !h.txt.includes('월 ' + (+h.wr).toLocaleString('ko-KR') + '만 원')) bad++;
        const u2 = rowOf(h.dong, '30~50㎡'); if (u2 && lastv(u2[6]) !== lastv(u[6]) && lastv(u2[6]) === h.wr && lastv(u2[4]) === h.j) bad++; }
      bad ? fail('다가구', `원자료와 다른 줄 ${bad}개`) : pass('다가구');
      r.nums['다가구 원룸 첫 줄'] = hrows[0] ? `${hrows[0].dong} 월세 ${hrows[0].wr}·전세 ${hrows[0].j || '—'}(원자료 대조)` : '없음';
    } else if (hrows.length) fail('다가구', '원자료가 없는데 줄이 있음'); else pass('다가구');
    /* 매매 */
    const vh = k.v ? await getJSON(base, `villa/h/${g.v}.json`) : null, of = k.o ? await getJSON(base, `offi/${g.v}.json`) : null;
    const so = saleOracle(vh, of, files.to, {}, files.win), sbad = saleOracle(vh, of, files.to, { noDirect: 1 }, files.win), spend = saleOracle(vh, of, files.to, { oldMonth: 1 }, files.win);
    r.nums['원룸 매매'] = `${shown.sa || '—'}(정답 ${so.med ?? '—'})`;
    if (so.n) {
      const sv = manOf(shown.sa);
      if (!sameMan(sv, so.med)) fail('매매', `화면 ${shown.sa} ≠ 정답 ${so.med}`);
      else if (Math.round(sbad.med) !== Math.round(so.med) && sameMan(sv, sbad.med)) fail('매매', '직거래를 뺀 예전 계산과 같음');
      else if (spend.med != null && Math.round(spend.med) !== Math.round(so.med) && sameMan(sv, spend.med)) fail('매매', "예전 '신고 끝난 달까지(달 단위)' 계산과 같음");
      else pass('매매');

    } else { shown.sa ? fail('매매', '매매 자료가 없는데 값이 보임') : pass('매매'); }
    /* ④ 그래프 */
    if (!shown.empty) {
      const ch = await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        return ['#chW', '#chJ'].map(id => {
          const box = document.querySelector(id); if (!box) return { id, why: '그래프 칸 없음' };
          const s = box.querySelector('svg'); if (!s) return { id, none: !!box.querySelector('.none') };
          s.scrollIntoView({ block: 'center' });
          const b = s.getBoundingClientRect(), pth = s.querySelector('path'), len = pth ? pth.getTotalLength() : 0;
          const texts = [...s.querySelectorAll('text')].map(t => t.getBoundingClientRect());
          const cutText = texts.some(t => t.left < -1 || t.right > W + 1);
          const ov = texts.some((a, i) => texts.some((c, j) => j > i && !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top)));
          let covered = 0; if (pth) for (let k = 1; k <= 5; k++) { const pt = pth.getPointAtLength(len * k / 6), m = s.getScreenCTM(); const x = m.a * pt.x + m.e, y = m.d * pt.y + m.f; const e = document.elementFromPoint(x, y); if (e && !(e === s || s.contains(e)) && !(e.closest && e.closest('.chart'))) covered++; }
          return { id, w: Math.round(b.width), h: Math.round(b.height), len: Math.round(len), out: b.left < -1 || b.right > W + 1, cutText, ov, covered };
        });
      });
      for (const c of ch) {
        if (c.why) fail('그래프', c.why);
        else if (c.none) { r.note = (r.note ? r.note + ' · ' : '') + `${c.id === '#chW' ? '월세' : '전세'} 흐름: 계약이 적어 그리지 않음(안내 문구)`; }
        else if (c.w < 250 || c.h < 150 || c.len < 30) fail('그래프', `${c.id} 크기·선이 너무 작음 ${c.w}×${c.h} 선 ${c.len}`);
        else if (c.out || c.cutText) fail('그래프', `${c.id} 화면 밖으로 잘림`);
        else if (c.ov) fail('그래프', `${c.id} 눈금 글자가 겹침`);
        else if (c.covered > 1) fail('그래프', `${c.id} 다른 칸에 가려짐(${c.covered}/5)`);
      }
      if (ch.every(c => c.none)) fail('그래프', '두 그래프 모두 없음');
      pass('그래프');
    }
    /* 화면 점검(가로 넘침·잘린 글·작은 단추·이상한 글·경쟁사 이름) */
    const ins = await L.inspect(p);
    if (ins.hscroll > 1) fail('화면', `가로로 ${ins.hscroll}px 넘침`);
    if (ins.overflow.length) fail('화면', '넘친 칸: ' + ins.overflow[0]);
    if (ins.small.length) fail('화면', '작은 단추: ' + ins.small[0]);
    if (ins.text.length) fail('화면', ins.text[0]);
    if (ins.rival.length) fail('화면', '경쟁사 이름: ' + ins.rival[0]);
    if (/실시간/.test(await p.evaluate(() => document.querySelector('main').innerText))) fail('화면', "'실시간' 표현");
    pass('화면');
    await p.screenshot({ path: path.join(OUT, `${R.n.replace(/\s/g, '_')}_${v.w}.png`), fullPage: true }).catch(() => {});
    /* 투룸으로 바꿔도 맞는지 · 동 하나를 골라도 맞는지 */
    await p.click('#band [data-b="2"]'); await sleep(500);
    await checkNums('투룸 숫자', { big: 1 });
    const dn = await p.$eval('#dong', s => { const o = [...s.options].filter(x => x.value); return o.length ? o[Math.floor(o.length / 2)].value : ''; });
    if (dn) { await p.selectOption('#dong', dn); await sleep(500); await checkNums('동(' + dn + ') 투룸', { big: 1, dong: dn });
      const h2 = await p.$eval('#res .dhead h2', e => e.textContent); if (!h2.includes(dn)) fail('동(' + dn + ') 투룸', '제목에 고른 동이 없음');
      await p.selectOption('#dong', ''); await sleep(300); }
    await p.click('#band [data-b="1"]'); await sleep(500);
    /* ⑤ 지도 */
    const mj = await p.$('#res a.mapj');   // 지도 위치는 모든 시·군·구에 있음(tools/map-geo-test.js) — 군도 단추가 있어야 함
    if (!mj) fail('지도', "결과에 '지도에서 보기'가 없음");
    else {
      await mj.scrollIntoViewIfNeeded();
      await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), mj.click()]);
      if (!/\/map\//.test(p.url())) fail('지도', '지도 화면이 열리지 않음');
      else { const m = await readMap(p, [g.t.split(' ').pop(), g.t]); m.ok ? pass('지도') : fail('지도', m.why); r.marks = m.marks; }
      await p.screenshot({ path: path.join(OUT, `${R.n.replace(/\s/g, '_')}_${v.w}_map.png`) }).catch(() => {});
    }
  } catch (e) { if (e.message !== 'stop') fail('진행', String(e.message).slice(0, 140)); }
  if (errs.length) fail('오류', [...new Set(errs)].slice(0, 2).join(' / ')); else pass('오류');
  await ctx.close();
  return r;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let base = process.env.OR_BASE, srv = null;
  if (!base) { const S = require('./e2e/server'); const port = +(process.env.OR_PORT || 8797); srv = await S.start(port); base = `http://127.0.0.1:${port}${L.SITE}`; console.log('시험 대상: 이 저장소 파일 + 공개 데이터 ' + (S.snapshot().sha || '').slice(0, 12)); }
  else console.log('시험 대상: ' + base);
  const browser = await chromium.launch();
  const tasks = []; for (const v of VIEWS) for (const R of REGIONS) tasks.push({ v, R });
  const all = [];
  async function worker() { while (tasks.length) { const { v, R } = tasks.shift(); const r = await runFlow(browser, base, R, v); all.push(r);
    console.log(`${r.ok ? '통과' : '실패'} ${r.region} · ${r.view}${r.pick ? ' · ' + r.pick : ''}\n   ` + Object.entries(r.nums).map(([k, v]) => k + ': ' + v).join('\n   ') + `${r.note ? '\n   참고: ' + r.note : ''}${r.why.length ? '\n   ✗ ' + r.why.join('\n   ✗ ') : ''}`); } }
  await Promise.all(Array.from({ length: +(process.env.OR_PAR || 4) }, worker));
  await browser.close(); if (srv) srv.close();
  const views = [...new Set(all.map(r => r.view))];
  const lines = ['| 지역 | ' + views.join(' | ') + ' |', '|---|' + views.map(() => '---').join('|') + '|'];
  for (const R of REGIONS) lines.push(`| ${R.n} | ` + views.map(v => { const r = all.find(x => x.region === R.n && x.view === v); return r ? (r.ok ? '○' : '✗') : '·'; }).join(' | ') + ' |');
  console.log('\n' + lines.join('\n'));
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ base, at: new Date().toISOString(), all }, null, 1));
  const bad = all.filter(r => !r.ok).length;
  console.log(`\n${all.length}개 중 실패 ${bad}개 · 화면 사진 ${OUT}`);
  process.exit(bad ? 1 : 0);
})();
