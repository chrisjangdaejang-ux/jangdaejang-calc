/* 내 비서 화면 정리(assets/asst-tidy.js) — 실제 화면(크로미움)에서 반례 확인: node tools/asst-tidy-dom-test.js
   12/28 ChatGPT 독립 QA #899 HOLD(8134199916) 반례: 한 질문에 답 2개(오류 줄 2개·도움 줄 1개) → 답마다 [오류·의견]이 각자 답 번호로 열려야 함.
   그 밖에: 답 1개(⚑ 로 합침·같은 답 번호) · 아침 원고(도움 줄 없음 → 오류 줄 그대로) · 의견 보낸 뒤(done) · 펼친 도움 줄(open) · 도움 줄 다시 그림(동적 교체) ·
   외부 AI 안내(외부 전달·개인정보처리방침 링크 늘 보임) · PC 1440 은 공유 단추를 설정 칸에 넣지 않음 */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-tidy.js'), 'utf8');
const erl = m => `<div class="erl" data-erm="${m}"><span>틀린 내용이 있나요?</span><button type="button" class="erb" onclick="window.__hit.push('${m}')">오류·의견 ›</button></div>`;
const afb = (k, cls) => `<div class="afb${cls ? ' ' + cls : ''}" data-fbk="${k}"><span>이 답, 도움이 됐나요?</span><button type="button" data-fbv="1">👍</button><button type="button" data-fbv="-1">👎</button></div>`;
const HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body>
<header class="top"><a class="brand" href="#">집예보</a><button type="button" class="jsh-btn">공유</button><button id="setJump">⚙</button></header>
<aside id="side"><button id="setbar">맞춤 소식: 꺼져 있어요</button><div id="sbody"></div></aside>
<div id="chat"><div class="gch-log">
  <div class="gb me" data-mid="q1">질문 하나</div>
  <div class="arow" data-mid="a0"><div class="gb bot">답 하나${erl('a0')}</div></div>${afb('k0')}
  <div class="gb me" data-mid="q2">질문 둘</div>
  <div class="arow" data-mid="a1"><div class="gb bot">첫 답${erl('a1')}</div></div>
  <div class="arow" data-mid="a2"><div class="gb bot">둘째 답${erl('a2')}</div></div>${afb('k2')}
  <div class="arow" data-mid="om"><div class="gb bot om">아침 원고${erl('om')}</div></div>
  <div class="gb me" data-mid="q3">질문 셋</div>
  <div class="gb bot" data-mid="a3">겉 줄 없는 답${erl('a3')}</div><div class="afb done" data-fbk="k3" role="status">👍 의견 고마워요.</div>
  <div class="gb me" data-mid="q4">질문 넷</div>
  <div class="arow" data-mid="a4"><div class="gb bot">펼친 도움 줄${erl('a4')}</div></div>${afb('k4', 'open')}
</div><div class="gch-in"><div class="tb-qb"><button>오늘 브리핑</button></div><input id="gcIn"></div><p id="aiNote" class="ainote">질문·앞 대화·계산 결과는 답을 만들기 위해 외부 AI(OpenAI, 미국)로 전달돼요(사진·PDF 첨부는 이 기기에서만 읽어요) · <a href="/privacy/#asstai">개인정보처리방침</a></p></div>
<script>window.__hit = [];</script></body></html>`;
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 건너뜀'); console.log(`asst-tidy-dom: ${ok} 통과 · ${bad} 실패`); return; }
  const br = await pw.chromium.launch();
  for (const W of [412, 1440]) {
    const pg = await br.newPage({ viewport: { width: W, height: 900 } });
    await pg.setContent(HTML); await pg.addScriptTag({ content: src }); await pg.waitForTimeout(300);
    const st = () => pg.evaluate(() => ({ hid: [...document.querySelectorAll('.erl')].reduce((o, e) => (o[e.dataset.erm] = getComputedStyle(e).display === 'none', o), {}),
      flags: [...document.querySelectorAll('.afb')].map(a => a.dataset.fbk + ':' + (a.querySelector('.tdy-er') ? a.querySelector('.tdy-er').dataset.erm : '-')) }));
    let s = await st();
    if (W === 412) {
      check('답 1개: 오류 줄 숨기고 ⚑ 하나(같은 답 번호)', s.hid.a0 === true && s.flags.indexOf('k0:a0') >= 0, s);
      check('반례 — 답 2개·도움 줄 1개: 두 오류 줄 모두 보임·⚑ 없음', s.hid.a1 === false && s.hid.a2 === false && s.flags.indexOf('k2:-') >= 0, s);
      await pg.click('.erl[data-erm="a1"] .erb'); await pg.click('.erl[data-erm="a2"] .erb');
      check('반례 — 첫 답·둘째 답 [오류·의견]이 각자 답 번호로 열림', JSON.stringify(await pg.evaluate(() => window.__hit)) === '["a1","a2"]', await pg.evaluate(() => window.__hit));
      check('아침 원고(도움 줄 없음): 오류 줄 그대로', s.hid.om === false, s);
      check('겉 줄 없는 답 + 의견 보낸 뒤(done): ⚑ 로 합침', s.hid.a3 === true && s.flags.indexOf('k3:a3') >= 0, s);
      check('펼친 도움 줄(open): 오류 줄 그대로·⚑ 없음', s.hid.a4 === false && s.flags.indexOf('k4:-') >= 0, s);
      await pg.evaluate(() => window.__hit.length = 0); await pg.click('.afb[data-fbk="k0"] .tdy-er');
      check('⚑ 누름 → 그 답(a0)의 [오류·의견]', JSON.stringify(await pg.evaluate(() => window.__hit)) === '["a0"]', await pg.evaluate(() => window.__hit));
      await pg.evaluate(() => { const a = document.querySelector('.afb[data-fbk="k0"]'); a.outerHTML = '<div class="afb done" data-fbk="k0" role="status">👍 의견 고마워요.</div>'; }); await pg.waitForTimeout(300);
      s = await st(); check('도움 줄 다시 그림(동적 교체): ⚑ 다시 붙음', s.flags.indexOf('k0:a0') >= 0 && s.hid.a0 === true, s);
      await pg.evaluate(() => window.__hit.length = 0); await pg.click('.afb[data-fbk="k0"] .tdy-er');
      check('다시 그린 뒤 ⚑ 도 같은 답(a0)', JSON.stringify(await pg.evaluate(() => window.__hit)) === '["a0"]');
      const n = await pg.evaluate(() => { const p = document.getElementById('aiNote'), s0 = p.querySelector('.tdy-short'), a = s0 && s0.querySelector('a'); return { t: s0 ? s0.innerText : '', link: a ? a.getAttribute('href') : '', vis: !!(a && a.getBoundingClientRect().width) }; });
      check('외부 AI 안내: 외부 전달 문구·개인정보처리방침 링크가 늘 보임', /외부 AI\(OpenAI, 미국\)로 전달/.test(n.t) && n.link === '/privacy/#asstai' && n.vis, n);
      await pg.click('#aiNote .tdy-more');
      const f = await pg.evaluate(() => document.getElementById('aiNote').innerText);
      check('[자세히]: 원래 문구 전체(사진·PDF·개인정보처리방침)', /사진·PDF 첨부는 이 기기에서만/.test(f) && /개인정보처리방침/.test(f), f);
      check('휴대폰: 공유 단추는 설정 칸으로', await pg.evaluate(() => !!document.querySelector('#tdyShare button')));
      check('휴대폰: 대화가 있으면 빠른 질문 줄 접힘', await pg.evaluate(() => getComputedStyle(document.querySelector('.tb-qb')).display === 'none'));
      await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(300);
      check('412→1440 창 넓힘: 설정 칸 공유 사본 지움(머리줄과 중복 없음)', await pg.evaluate(() => !document.getElementById('tdyShare')));
      check('412→1440: 빠른 질문 줄 다시 보임(PC 는 접지 않음)', await pg.evaluate(() => getComputedStyle(document.querySelector('.tb-qb')).display !== 'none'));
      await pg.setViewportSize({ width: 412, height: 900 }); await pg.waitForTimeout(300);
      check('1440→412 다시 좁힘: 설정 칸 공유 다시 생김(1개)', await pg.evaluate(() => document.querySelectorAll('#tdyShare button').length === 1));
      await pg.evaluate(() => document.querySelector('#tdyShare button').click());
    } else {
      check('PC 1440: 공유 단추를 설정 칸에 넣지 않음(머리줄 그대로)', await pg.evaluate(() => !document.getElementById('tdyShare')));
      await pg.waitForTimeout(4300);   // 처음 다시 그리기 타이머(1.5·4초)가 끝난 뒤에 바꿔도 맞는지
      check('PC 1440: 대화가 있어도 빠른 질문 줄 그대로', await pg.evaluate(() => getComputedStyle(document.querySelector('.tb-qb')).display !== 'none'));
      await pg.setViewportSize({ width: 412, height: 900 }); await pg.waitForTimeout(300);
      check('1440→412 창 좁힘(타이머 끝난 뒤): 설정 칸 공유 1개 생김', await pg.evaluate(() => document.querySelectorAll('#tdyShare button').length === 1));
      check('1440→412: 빠른 질문 줄 접힘', await pg.evaluate(() => getComputedStyle(document.querySelector('.tb-qb')).display === 'none'));
      await pg.setViewportSize({ width: 1440, height: 900 }); await pg.waitForTimeout(300);
      check('412→1440 다시: 공유 사본 없음', await pg.evaluate(() => !document.getElementById('tdyShare')));
      check('PC 1440: 반례(답 2개) 규칙 같음', s.hid.a1 === false && s.hid.a2 === false, s);
    }
    await pg.close();
  }
  await br.close();
  console.log(`asst-tidy-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
