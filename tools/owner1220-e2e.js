/* 대표 2026-12-20 08:02 결정 두 가지 실제 브라우저 확인 — 실행: node tools/owner1220-e2e.js </dev/null
   (화면 크기 360·390·412·1280, 이 저장소 파일 + 공개 데이터 gh-pages 지금 판을 tools/e2e/server.js 로 띄움. OWN_BASE=운영 주소 로 운영 사이트도 가능)
   ① 미래가치 상세 리포트(9,900원)·비교 패키지 숨김: 상품 안내 premium/ · 주소로 바로(?p=single&k=…) · 결제 화면 checkout/?p=single · 예시 sample/?p=single
      · 홈 · 내 집 마련 buy/ · 전체 기능 all/ · 소개 about/ 에서 보이는 글·단추에 미래가치 상세 리포트 결제 길이 없음 · 청약 당첨 플랜 결제 화면은 그대로
      · 이 기기 미리 보기(?preview=fv)면 다시 보임(켜는 날 확인)
   ② 기간 실제 날짜: 지도 구별 거래량(강남구) · 통계(강남구 아파트 12개월) 글이 원자료(index.json months·updated)로 따로 계산한 날짜와 같음
   결과는 화면에 보인 글 그대로 출력(대표 보고용). 실패가 있으면 종료 코드 1. */
'use strict';
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); }
const OUT = '/tmp/owner1220-e2e';
const VIEWS = [{ w: 360, h: 800, m: true }, { w: 390, h: 844, m: true }, { w: 412, h: 915, m: true }, { w: 1280, h: 800, m: false }];
let ok = 0, bad = 0; const shown = {};
const check = (n, c, got) => { if (c) { ok++; console.log('ok   ' + n); } else { bad++; console.log('FAIL ' + n + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 500) : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEY = encodeURIComponent(['s00', '11710', '가락동', '헬리오시티', '84㎡대'].map(v => encodeURIComponent(v)).join('~'));
const KO = n => { const s = String(n); return `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일`; };
const mEnd = ym => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)); return ym + String(d.getUTCDate()).padStart(2, '0'); };
const ymBack = (ym, n) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(4, 6) - 1 - n; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let base = process.env.OWN_BASE, srv = null;
  if (!base) { const S = require('./e2e/server'); const port = +(process.env.OWN_PORT || 8798); srv = await S.start(port); base = `http://127.0.0.1:${port}/jangdaejang-calc/`; }
  console.log('시험 대상: ' + base);
  const br = await chromium.launch();
  const blocked = /googletagmanager|google-analytics|clarity\.ms|kakaocdn|dapi\.kakao|tile\.openstreetmap|script\.google|workers\.dev/;
  async function page(v, url, wait) {
    const ctx = await br.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, deviceScaleFactor: 1 });
    await ctx.route('**/*', r => blocked.test(r.request().url()) ? r.abort() : r.continue());
    await ctx.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await p.goto(base + url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (wait) await p.waitForFunction(wait, null, { timeout: 60000 }).catch(() => {});
    await sleep(900);
    return { p, ctx, errs };
  }
  const vis = p => p.evaluate(() => document.body.innerText.replace(/[ \t]+/g, ' '));
  /* 보이는 결제 단추·링크(미래가치 상품으로 가는 것) */
  const fvLinks = p => p.evaluate(() => [...document.querySelectorAll('a[href],button')].filter(e => e.offsetParent !== null && e.getClientRects().length)
    .map(e => (e.getAttribute('href') || '') + ' | ' + e.textContent.trim().slice(0, 40)).filter(t => /p=(single|pack)\b|data-plan|단지 리포트 선택|비교 패키지 선택|미래가치 상세 리포트|#freepaid/.test(t)));

  for (const v of VIEWS) {
    const tag = v.w + '';
    /* ① 상품 안내 */
    let { p, ctx, errs } = await page(v, 'premium/');
    let t = await vis(p);
    check(`① ${tag} 상품 안내: '2차 출시 때 열려요' 안내 보임`, /미래가치 상세 리포트·비교 패키지는 2차 출시 때 열려요/.test(t));
    check(`① ${tag} 상품 안내: 9,900원 단지 리포트·29,000원 비교 패키지 칸·선택 단추 안 보임`, !/단지 리포트 선택|비교 패키지 선택|29,000원/.test(t) && !(await p.evaluate(() => [...document.querySelectorAll('[data-plan]')].some(e => e.offsetParent !== null))));
    check(`① ${tag} 상품 안내: 다른 유료 상품(등기 바로 확인 1,500원·청약 당첨 플랜)은 표에 그대로`, /등기 바로 확인/.test(t) && /1,500원/.test(t) && /청약 당첨 플랜/.test(t));
    check(`① ${tag} 상품 안내: 미래가치 점수 문구 없음`, !/미래가치 점수/.test(t), (t.match(/.{0,20}미래가치 점수.{0,20}/g) || []));
    check(`① ${tag} 상품 안내: 화면 오류 없음`, !errs.length, errs);
    if (tag === '390') { shown.premium = (t.match(/미래가치 상세 리포트·비교 패키지는 2차 출시 때 열려요[^\n]*/) || [''])[0]; await p.screenshot({ path: path.join(OUT, 'premium_390.png'), fullPage: false }); }
    await ctx.close();
    /* 주소로 바로 */
    ({ p, ctx, errs } = await page(v, `premium/?p=single&k=${KEY}`));
    t = await vis(p);
    check(`① ${tag} 주소 ?p=single&k=… : 단지 고르기·결제 단추 없이 안내`, /2차 출시 때 열려요/.test(t) && !(await p.evaluate(() => { const b = document.getElementById('pick'); return b && !b.hidden; })) && !(await p.evaluate(() => [...document.querySelectorAll('button')].some(b => b.offsetParent !== null && /결제하기|선택$/.test(b.textContent.trim())))));
    check(`① ${tag} 주소 ?p=single: 주소에서 상품 키 지움`, !/p=single/.test(p.url()), p.url());
    await ctx.close();
    ({ p, ctx, errs } = await page(v, `premium/checkout/?p=single&k=${KEY}`));
    t = await vis(p);
    check(`① ${tag} 결제 화면 ?p=single: '2차 출시 때 열려요' · 결제 단추·연락처 칸 없음`, /2차 출시 때 열려요/.test(t) && !(await p.$('#payBtn')) && !(await p.$('#contact')), t.slice(0, 200));
    if (tag === '390') { shown.checkout = (t.match(/2차 출시 때 열려요[^\n]*/) || [''])[0]; await p.screenshot({ path: path.join(OUT, 'checkout_390.png') }); }
    await ctx.close();
    ({ p, ctx, errs } = await page(v, `premium/checkout/?p=pack&k=${KEY}!${encodeURIComponent(['s00', '11680', '대치동', '은마', '84㎡대'].map(encodeURIComponent).join('~'))}`));
    check(`① ${tag} 결제 화면 ?p=pack: 안내만`, /2차 출시 때 열려요/.test(await vis(p)) && !(await p.$('#payBtn')));
    await ctx.close();
    const cyKey = encodeURIComponent(['s00', '11680', '개포동', '예시 공고', 'cy2026000123'].map(encodeURIComponent).join('~'));
    ({ p, ctx, errs } = await page(v, `premium/checkout/?p=cy&k=${cyKey}`));
    check(`① ${tag} 결제 화면 ?p=cy(청약 당첨 플랜): 그대로 결제 화면(단추 있음)`, !!(await p.$('#payBtn')) && !/2차 출시 때 열려요/.test(await vis(p)));
    await ctx.close();
    ({ p, ctx, errs } = await page(v, 'premium/sample/?p=single'));
    t = await vis(p);
    check(`① ${tag} 예시 ?p=single: 예시 대신 안내`, /2차 출시 때 열려요/.test(t) && !/9,900원/.test(t));
    await ctx.close();
    ({ p, ctx, errs } = await page(v, 'premium/sample/'));
    t = await vis(p);
    check(`① ${tag} 예시(상품 없이): 오류 없이 첫 공개 상품 예시`, !errs.length && /예시/.test(t) && !/미래가치 상세 리포트 예시/.test(t), errs);
    await ctx.close();
    /* 들어오는 길 */
    for (const [u, nm, w] of [['all/', '전체 기능'], ['buy/', '내 집 마련'], ['about/', '소개'], ['value/', '미래가치'], ['', '홈', () => document.querySelector('#h2Dash:not([hidden]) .h2-ts, #h2Dash[hidden]')]]) {
      ({ p, ctx, errs } = await page(v, u, w));
      const L = await fvLinks(p);
      check(`① ${tag} ${nm}: 미래가치 상세 리포트·무료/유료 안내 링크가 화면에 없음`, !L.length, L);
      if (u === '' ) {
        t = await vis(p);
        const ts = await p.evaluate(() => { const e = document.querySelector('#h2Dash .h2-ts'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; });
        if (tag === '390') shown.home = ts;
        check(`② ${tag} 홈 오늘의 통계: 공개 자료 문장 그대로(지금 공개본은 이 변경 전 생성 — 다음 정시 생성부터 날짜 글)`, !ts || /오늘의 통계/.test(ts), ts);
      }
      await ctx.close();
    }
    /* 켜는 날(이 기기 미리 보기) */
    if (tag === '1280') {
      ({ p, ctx, errs } = await page(v, 'premium/?preview=fv'));
      t = await vis(p);
      check(`① ${tag} 미리 보기(?preview=fv)면 두 상품 칸·단추가 다시 보임(켜는 날 확인)`, /단지 리포트 선택/.test(t) && /29,000원/.test(t) && !/2차 출시 때 열려요/.test(t));
      await ctx.close();
    }
  }

  /* ② 지도 강남구 거래량 · 통계 강남구 아파트 12개월 */
  const ix = await (await fetch(new URL('../jangdaejang-data/data/index.json', base).href)).json();
  const vt = String(ix.months[ix.months.length - 1]), ok_ = ymBack(vt, 1), got = String(ix.updated).replace(/-/g, '');
  const sameY = got.slice(0, 4) === mEnd(ok_).slice(0, 4), gotTxt = sameY ? `${+got.slice(4, 6)}월 ${+got.slice(6, 8)}일` : KO(got);
  const nx = ymBack(ok_, -1);
  const wantVol = `${KO(ymBack(ok_, 11) + '01')} ~ ${KO(mEnd(ok_))} 계약 비교 · ${gotTxt}까지 신고분 · ${+nx.slice(4, 6)}월 이후 계약은 신고 기한(계약 뒤 30일)이 남아 비교에서 뺐어요`;
  for (const v of [VIEWS[1], VIEWS[3]]) {
    const { p, ctx, errs } = await page(v, 'map/?m=reg&ri=vol&rg=11680&lng=127.05&lat=37.49&z=12', () => document.querySelector('[data-n="volPeriod"]'));
    const vp = await p.evaluate(() => { const e = document.querySelector('[data-n="volPeriod"]'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; });
    check(`② ${v.w} 지도 강남구 거래량 기간 글 = 원자료로 따로 계산한 날짜`, vp === wantVol + ' — 통계 화면과 같은 기준이에요.', { vp, wantVol });
    const head = await p.evaluate(() => { const e = document.querySelector('.rp-rank h4'); return e ? e.textContent : ''; });
    check(`② ${v.w} 지도 구별 순위 머리 = 날짜`, head === `구별 거래량 증감(${KO(ymBack(ok_, 11) + '01')} ~ ${KO(mEnd(ok_))} 계약)`, head);
    const kv = await p.evaluate(() => { const e = document.querySelector('[data-n="volPeriod"]'); const box = e && e.parentElement; return box ? box.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) : ''; });
    if (v.w === 390) { shown.mapVol = kv; await p.screenshot({ path: path.join(OUT, 'map_vol_390.png') }); }
    /* 건수도 원자료(index.json sgg[11680].c — 끝 칸 = 신고 중인 달)에서 따로: 최근 신고 끝난 12칸 · 그 전 12칸 */
    const c = (ix.sgg['11680'] || {}).c || [], sum = a => a.reduce((x, y) => x + (y > 0 ? y : 0), 0), y1 = sum(c.slice(-13, -1)), y0 = sum(c.slice(-25, -13)), bad1 = sum(c.slice(-12));
    /* 휴대폰은 지역 칸이 접혀 있어 [펼치기]를 눌러야 건수 줄이 보여요(사람이 누르는 순서대로) */
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent !== null && x.textContent.trim() === '펼치기'); if (b) b.click(); });
    await sleep(600);
    const kvt = await p.evaluate(() => { const e = document.querySelector('[data-n="volPeriod"]'); const box = e && (e.closest('section,div.rp,aside') || e.parentElement.parentElement); return box ? box.innerText.replace(/\s+/g, ' ') : ''; });
    check(`② ${v.w} 지도 강남구 건수 = 원자료(${y1.toLocaleString('ko-KR')}건 · 그 전 ${y0.toLocaleString('ko-KR')}건)이고 신고 중인 달 넣은 값(${bad1.toLocaleString('ko-KR')})이 아님`, kvt.includes(`${KO(ymBack(ok_, 11) + '01')} ~ ${KO(mEnd(ok_))} ${y1.toLocaleString('ko-KR')}건`) && kvt.includes(`${y0.toLocaleString('ko-KR')}건`) && (bad1 === y1 || !kvt.includes(`${bad1.toLocaleString('ko-KR')}건 그 전`)), kvt.slice(0, 300));
    if (v.w === 1280) shown.mapVolCounts = (kvt.match(/\d{4}년 \d+월 1일 ~ [^건]*건 그 전 12개월\([^)]*\) [\d,]+건/) || [''])[0];
    check(`② ${v.w} 지도: 예전 달 이름 글 없음`, !/신고 끝난 최근 12개월\)/.test(head) && !/은 신고\(계약 뒤 30일 안\)가 아직 들어오는 중이라 비교에서 뺐어요/.test(kv), kv);
    await ctx.close();
  }
  for (const v of [VIEWS[1], VIEWS[3]]) {
    const { p, ctx, errs } = await page(v, 'stats/?kind=apt&code=11680&months=12&run=1', () => document.querySelector('#periodText') || /확인하지 못했어요/.test(document.body.innerText));
    let pt = await p.evaluate(() => { const e = document.querySelector('#periodText'); return e ? e.textContent : ''; });
    if (!pt) {
      /* 주소 바로 열기가 안 되면 칸을 골라서 */
      await p.waitForFunction(() => !document.querySelector('#sido').disabled, null, { timeout: 30000 }).catch(() => {});
      await p.selectOption('#sido', { label: '서울특별시' }).catch(() => {});
      await p.selectOption('#district', '11680').catch(() => {});
      await p.selectOption('#months', '12').catch(() => {});
      await p.click('[data-kind="apt"]').catch(() => {});
      await p.click('#run').catch(() => {});
      await p.waitForFunction(() => document.querySelector('#periodText'), null, { timeout: 60000 }).catch(() => {});
      pt = await p.evaluate(() => { const e = document.querySelector('#periodText'); return e ? e.textContent : ''; });
    }
    check(`② ${v.w} 통계 강남구 아파트 12개월 기간 글 = 원자료로 따로 계산한 날짜`, pt === wantVol, { pt, wantVol });
    if (v.w === 390) { shown.stats = pt; await p.screenshot({ path: path.join(OUT, 'stats_390.png') }); }
    check(`② ${v.w} 통계: 화면 오류 없음`, !errs.length, errs);
    await ctx.close();
  }
  await br.close(); if (srv) srv.close();
  fs.writeFileSync(path.join(OUT, 'shown.json'), JSON.stringify(shown, null, 1));
  console.log('\n화면에 보인 글:\n' + Object.entries(shown).map(([k, v]) => `  ${k}: ${v}`).join('\n'));
  console.log(`\nowner1220-e2e: ${ok} 통과, ${bad} 실패 · 화면 사진 ${OUT}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
