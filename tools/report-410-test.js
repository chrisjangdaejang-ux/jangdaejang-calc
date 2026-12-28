/* 오류·의견 보내기 새 창(12/28 대표 승인 #410) — 실제 화면(크로미움, 412 안드로이드·390 아이폰+카카오톡 글자): node tools/report-410-test.js
   두세 번 터치(유형 칩 → [의견 보내기]) · 질문·답 전문 함께 보내기(기본 켬, 가림) · 사진 10장(장별 크게 보기·삭제, 합치지 않고 한 장씩 rptShot)
   · 실패한 사진만 다시 · 접수번호와 실제 저장된 사진 수 · 첫 접수 실패 때 글·사진·유형 그대로 [다시 보내기] · 회신 표시 rp:talk */
'use strict';
const fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'report.js'), 'utf8');
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 건너뜀'); console.log(`report-410: ${ok} 통과 · ${bad} 실패`); return; }
  const br = await pw.chromium.launch();
  for (const D of [{ n: 'android412', viewport: { width: 412, height: 915 } }, { n: 'iphone390', viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0' }]) {
    const ctx = await br.newContext({ viewport: D.viewport, isMobile: true, hasTouch: true, userAgent: D.userAgent }), pg = await ctx.newPage(), got = [];
    let addFail = 1, shotFail = { 3: 1 };
    await pg.route('https://script.google.com/**', r => { const b = JSON.parse(r.request().postData() || '{}'); got.push(b);
      if (b.action === 'rptAdd') { if (addFail-- > 0) return r.abort(); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'r0123456789abcd', rk: 'a'.repeat(32) }) }); }
      if (b.action === 'rptShot') { if (shotFail[b.k]) { shotFail[b.k]--; return r.abort(); } const n = new Set(got.filter(x => x.action === 'rptShot' && !(x === b && false)).map(x => x.k)).size; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, n: Math.min(n, 10) }) }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, items: [{ id: 'r0123456789abcd', st: 'new', re: '' }] }) }); });
    await pg.route('https://jdj.test/**', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>내 비서</title></head><body><div id="chat"></div></body></html>' }));
    await pg.goto('https://jdj.test/jangdaejang-calc/assistant/');
    await pg.addScriptTag({ content: SRC });
    await pg.evaluate(() => { localStorage.setItem('jdj_v2', '1'); window.JDJ_APPV = 'jdj-v999'; JDJ_REPORT.answer({ mid: 'm1', q: 'q1', qt: '잠실엘스 84㎡ 시세 알려줘', ans: '최근 3개월 30억 원이에요.', full: '최근 3개월 30억 원이에요.\n구분 | 값 |\n매매 | 30억 원 |\n문의 010-1234-5678' }); });
    const t0 = await pg.evaluate(() => ({ h: document.getElementById('jrp-h').textContent, k: [...document.querySelectorAll('[data-k5]')].map(b => b.textContent), with: !!document.querySelector('.atc:checked'), go: document.querySelector('#jrp .go').disabled, note: document.querySelector('#jrp .note').textContent }));
    check(`${D.n}: 제목·질문·유형 칩 5개·함께 보내기 기본 켬·유형 고르기 전 [의견 보내기] 잠김·회신 안내`, t0.h.indexOf('오류·의견 보내기') === 0 && t0.k.join('|') === '정보·수치 오류|지역·단지 오류|답변이 이상해요|화면이 불편해요|개선 제안' && t0.with && t0.go && /접수 후 처리 결과를 비서톡에서 알려드려요/.test(t0.note), t0);
    /* 사진 12장 → 10장, 한 장 크게 보기 → 삭제 */
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'r410-')), png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const files = Array.from({ length: 12 }, (x, i) => { const f = path.join(dir, 's' + i + '.png'); fs.writeFileSync(f, png); return f; });
    await pg.setInputFiles('#jrp input[type=file]', files); await pg.waitForTimeout(1200);
    check(`${D.n}: 사진 12장 골라도 10장만·안내`, await pg.locator('#jrp .pv .th').count() === 10 && /10장까지/.test(await pg.innerText('#jrp .msg')));
    await pg.click('#jrp .pv .th .big >> nth=0'); await pg.waitForTimeout(200);
    check(`${D.n}: 장별 크게 보기`, await pg.locator('#jrp-zoom img').count() === 1);
    await pg.click('#jrp-zoom .zd'); await pg.waitForTimeout(200);
    check(`${D.n}: 크게 보기에서 삭제 → 9장`, await pg.locator('#jrp .pv .th').count() === 9 && await pg.locator('#jrp-zoom').count() === 0);
    if (process.env.SHOTS) { await pg.click('[data-k5="num"]'); await pg.screenshot({ path: path.join(process.env.SHOTS, `r410-${D.n}.png`), fullPage: true }); }
    /* 두 번 터치: 유형 → 보내기(첫 접수는 끊김 → 그대로 유지·다시 보내기) */
    await pg.click('[data-k5="num"]'); await pg.click('#jrp .go'); await pg.waitForTimeout(800);
    const f1 = await pg.evaluate(() => ({ go: document.querySelector('#jrp .go').textContent, msg: document.querySelector('#jrp .msg').textContent, n: document.querySelectorAll('#jrp .pv .th').length, sel: (document.querySelector('[data-k5][aria-checked=true]') || {}).dataset }));
    check(`${D.n}: 첫 접수 실패 → 이유·[다시 보내기]·사진 9장·고른 유형 그대로`, f1.go === '다시 보내기' && /다시 보내기/.test(f1.msg) && f1.n === 9 && f1.sel && f1.sel.k5 === 'num', f1);
    await pg.click('#jrp .go'); await pg.waitForTimeout(2500);
    const add = got.filter(x => x.action === 'rptAdd').pop() || {};
    check(`${D.n}: 접수 몸통 — 유형만으로 접수·회신 표시·질문·답 전문·화면·판 v2(전화 가림)·사진은 따로`, add.cat === 'wrong' && add.rs === 'num' && /^\[유형\] 정보·수치 오류/.test(add.t) && add.ctx.src.indexOf('rp:talk') >= 0 && /\[질문\] 잠실엘스 84㎡ 시세/.test(add.att) && /매매 \| 30억 원/.test(add.att) && /판 v2 · jdj-v999/.test(add.att) && !/1234-5678/.test(add.att) && !add.img && !add.imgs, add);
    const shots = got.filter(x => x.action === 'rptShot');
    check(`${D.n}: 사진은 접수번호로 한 장씩(장 번호 1~9, 합치지 않음)`, shots.length >= 9 && shots.every(x => x.id === 'r0123456789abcd' && x.rk.length === 32 && x.img && x.k >= 1 && x.k <= 9), shots.map(x => x.k));
    if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, `r410-${D.n}-fail.png`) });
    const v1 = await pg.evaluate(() => ({ t: document.getElementById('jrp').innerText, bad: document.querySelectorAll('#jrp .th.bad').length }));
    check(`${D.n}: 3번째 사진 실패 → 접수번호·저장 수·실패 1장 표시·[실패한 사진만 다시 보내기]`, /접수번호 r0123456789abcd/.test(v1.t) && /사진 \d+장 저장됨/.test(v1.t) && v1.bad === 1 && /실패한 사진만 다시 보내기/.test(v1.t), v1);
    const before = got.filter(x => x.action === 'rptShot').length;
    await pg.click('#jrp .go'); await pg.waitForTimeout(1500);
    const re = got.filter(x => x.action === 'rptShot').slice(before);
    const v2 = await pg.evaluate(() => document.getElementById('jrp').innerText);
    check(`${D.n}: 다시 보내기는 실패한 3번째만 · 끝나면 사진 9장 저장됨·서버 확인`, re.length === 1 && re[0].k === 3 && /사진 9장 저장됨/.test(v2) && /서버에 접수된 것을 확인했어요/.test(v2), { re: re.map(x => x.k), v2 });
    await ctx.close();
  }
  await br.close();
  console.log(`report-410: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
