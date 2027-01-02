/* 내 비서 고객 화면(2027-01-01 실제 AI 시험에서 찾음) — 실행: node tools/asst-late-news-test.js (유료 AI 0회)
   ① 아침 원고·소식이 질문 뒤에 늦게 와도 '원고 → 소식 → 질문 → 답'(소식이 질문과 답 사이에 끼던 것)
   ② PC 는 5칸 표가 밀지 않아도 다 보임(대표 12/26 지시가 #chat 한 줄 규칙에 져서 안 먹던 것) ③ 순위 표의 긴 글 칸은 줄바꿈 — 휴대폰에서 금액이 화면 밖 끝에 있던 것
   ④ 넓은 표는 PC 에서도 '옆으로 밀면 더 보여요' 안내 */
'use strict';
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 시험 건너뜀'); process.exit(0); }
const FX = require('./ai-live/ui-fixture.js'), FIT = require('./ai-live/fit.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) { ok++; console.log('✓ ' + n); } else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
(async () => {
  await new Promise(r => FX.srv.listen(0, '127.0.0.1', r)); const port = FX.srv.address().port, br = await pw.chromium.launch();
  for (const W of [360, 412, 1366]) { const z = await FX.late(br, port, W, FIT.measure, FIT.helper);
    check(`① ${W}px 원고 → 소식 → 질문 → 답`, z.om0 === 0 && /원고>소식>질문>답/.test(z.ord) && z.v.news.between === 0, [z.ord, z.v.news]);
    check(`① ${W}px 볼 수 없는 내용 0`, FIT.verdict(z.fit) === '', z.fit.cut.slice(0, 4));
    if (W > 1000) check('② PC 5칸 표가 밀지 않아도 보임', z.tb && z.tb[1] <= z.tb[0] + 1, z.tb); else check(`② ${W}px 넓은 표는 상자 안에서 밀어 봄(화면은 안 밀림)`, z.tb && z.tb[1] > z.tb[0] && z.fit.sw <= W, [z.tb, z.fit.sw]); }
  const long = '업무 · 용도지역 준공업 — 대지 1,444.2㎡ · 건물(연면적) 1,831.1㎡ — 129억 원 (대지 3.3㎡당 2,953만 원) — 2026.07.09 계약';
  for (const W of [360, 1366]) { const ctx = await FX.prepOf(br)({ viewport: { width: W, height: 900 }, isMobile: W < 800, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' }, 300, ''), pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load' }); await pg.waitForSelector('#chat .gch-log'); await pg.waitForTimeout(1500);
    const z = await pg.evaluate(async t => { const lg = document.querySelector('#chat .gch-log'); const mk = (id, head, rows) => { const d = document.createElement('div'); d.className = 'arow'; d.innerHTML = '<div class="gb bot hy hy-a" id="' + id + '"><div class="hy-tw' + (head.length >= 3 ? ' hy-tw-x' : '') + '"><table class="hy-t hy-t2"><thead><tr>' + head.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((c, i) => i ? '<td>' + c + '</td>' : '<th scope="row">' + c + '</th>').join('') + '</tr>').join('') + '</tbody></table></div></div>'; lg.appendChild(d); return d.querySelector('.hy-tw'); };
      const a = mk('tA', ['순위·대상', '값·기준'], [['1. 청주시 흥덕구 외북동', t], ['2. 청주시 흥덕구 송절동', t]]), b = mk('tB', ['계약일', '단지·동·층', '평형·전용', '거래가', '평형 3.3㎡당', '전용 3.3㎡당', '비고'], [['2026.12.29', '<span style="white-space:nowrap">아주긴이름의아파트단지 · 중계동 · 13층</span>', '20평형', '6억 500만 원', '2,825만 원', '3,971만 원', '직거래']]);
      await new Promise(r => setTimeout(r, 900)); return { a: [a.clientWidth, a.scrollWidth], b: [b.clientWidth, b.scrollWidth], hint: getComputedStyle(b, '::before').content }; }, long);
    check(`③ ${W}px 순위 표: 긴 글이 칸 안에서 줄바꿈되어 밀지 않아도 금액이 보임`, z.a[1] <= z.a[0] + 1, z.a); check(`④ ${W}px 그래도 넓은 표는 안내 글이 보임`, z.b[1] <= z.b[0] + 1 || /옆으로 밀면 더 보여요/.test(z.hint), z); await ctx.close(); }
  await br.close(); FX.srv.close(); console.log(`asst-late-news(늦은 소식·답 표): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
