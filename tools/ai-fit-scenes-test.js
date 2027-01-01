/* 실제 화면 시험 도구의 판정 셋을 따로 시험(1/2 ChatGPT #1033 HOLD) — 실행: node tools/ai-fit-scenes-test.js
   Ⓐ 볼 수 있나(fit.measure) 가로·세로 같은 원리: 못 보는 장면은 반드시 잡고, 밀거나 펼쳐 볼 수 있는 장면은 잡지 않음
   Ⓑ 답 고르기(__aiAns) Ⓒ 소식 자리(__aiNews) Ⓓ 전문 저장(splitAnswers) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
const FIT = require('./ai-live/fit.js'), UI = require('./ai-live/ui.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
/* Ⓓ */
{ const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ans-')), mk = () => [{ sid: 'a', i: 0, q: '가', text: '답'.repeat(4000) + '끝' }, { sid: 'b', i: 1, q: '나', text: '짧은 답' }], m1 = {}, r1 = mk(), m2 = {}, r2 = mk();
  check('Ⓓ 한도 안: 그대로 전문', UI.splitAnswers(r1, out, m1, 5000) === false && r1[0].text.length === 4001 && !m1.answers && !fs.existsSync(path.join(out, 'answers.json')));
  const did = UI.splitAnswers(r2, out, m2, 4000), F = JSON.parse(fs.readFileSync(path.join(out, 'answers.json'), 'utf8')); check('Ⓓ 한도 넘음: 전문은 answers.json, 결과엔 앞부분 + 표시', did && m2.answers === 'answers.json' && F[0].text === mk()[0].text && F[1].text === '짧은 답' && r2[0].text.length === 2500 && r2[0].textCut === 1 && !r2[1].textCut); }
if (!pw) { console.log('playwright 없음 — 화면 장면 건너뜀'); process.exit(bad ? 1 : 0); }
const P = n => Array.from({ length: n }, (_, i) => `<div>${i + 1}번째 줄이에요</div>`).join(''), TB = s => `<table ${s || ''}><tr>${'<td style="white-space:nowrap;padding:10px">긴 칸 값 12억 3,000만 원</td>'.repeat(6)}</tr></table>`;
const TG = (id, t, h) => `<button aria-controls="${id}" aria-expanded="false" onclick="var b=document.getElementById('${id}'),o=this.getAttribute('aria-expanded')==='true';if(!o)b.dataset.h=b.style.height;b.style.height=o?b.dataset.h:'${h || 'auto'}';this.setAttribute('aria-expanded',String(!o))">${t}</button>`;
/* [이름, 본문, 못 보는 내용이 있나] */
const S = [
  ['보통 글', '<p>안녕하세요. 보통 문장이에요.</p>', 0],
  ['세로: 22px 상자에 세 줄', `<div style="height:22px;overflow:hidden;line-height:20px">${P(3)}</div>`, 1],
  ['세로: 고정 높이 상자 아래로 밀려난 단추', '<div style="height:40px;overflow:hidden"><div style="height:55px">설명</div><button>신청하기</button></div>', 1],
  ['세로: clip 으로 잘린 단추', '<div style="height:40px;overflow:clip"><div style="height:55px">설명</div><button>신청하기</button></div>', 1],
  ['세로: 위로 밀려 올라간 글', '<div style="height:60px;overflow:hidden"><p style="margin-top:-50px;height:20px">첫 줄</p><p>둘째 줄</p></div>', 1],
  ['세로: 두 줄까지만 보이는 말줄임', '<div style="width:200px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">아주 긴 글이 이어져서 두 줄을 훌쩍 넘기는 설명이에요. 뒤쪽의 중요한 금액 12억 원은 화면에서 볼 수 없어요. 정말로요.</div>', 1],
  ['세로: 밀어 보는 상자', `<div style="height:80px;overflow-y:auto">${P(12)}<button>맨 아래 단추</button></div>`, 0],
  ['세로: 밀어 보는 상자 안의 잘린 상자', `<div style="height:200px;overflow-y:auto">${P(12)}<div style="height:22px;overflow:hidden;line-height:20px">${P(3)}</div></div>`, 1],
  ['세로: 잘린 상자 안의 밀어 보는 상자(반만 보임)', `<div style="height:60px;overflow:hidden"><div style="height:200px;overflow-y:auto">${P(30)}</div></div>`, 1],
  ['세로: 손가락 세로 밀기를 막은 상자', `<div style="height:80px;overflow-y:auto;touch-action:none">${P(12)}</div>`, 1],
  ['세로: 긴 페이지의 맨 아래 단추', '<div style="height:3000px">긴 글</div><button>맨 아래</button>', 0],
  ['세로: 페이지가 안 밀리게 잠김', '<style>html,body{overflow:hidden;height:100%}</style><div style="height:3000px">긴 글</div><button>맨 아래</button>', 1],
  ['세로: 화면에 고정된 창이 화면보다 김', `<div style="position:fixed;top:0;left:0"><div style="height:1200px">설명</div><button>확인</button></div>`, 1],
  ['세로: 화면에 고정됐지만 안에서 밀림', `<div style="position:fixed;inset:0;overflow-y:auto"><div style="height:1200px">설명</div><button>확인</button></div>`, 0],
  ['접힌 칸(details)', `<details><summary>더 보기</summary>${P(5)}</details>`, 0],
  ['접힌 칸(details 바로 아래 글 — PC 옆 칸 안내)', '<div style="height:60px;overflow-y:auto"><div style="height:70px">설명</div><details><summary>숫자 출처</summary>숫자는 모두 공개 자료예요. 길게 이어지는 안내 글이라 여러 줄이 되고 펼쳐야 보여요.</details></div>', 0],
  ['펼친 details 바로 아래 글이 잘림', '<div style="height:40px;overflow:hidden"><details open><summary>숫자 출처</summary>숫자는 모두 공개 자료예요. 길게 이어지는 안내 글이라 여러 줄이 되고 펼쳐야 보여요. 더 이어져요.</details></div>', 1],
  ['접힌 칸(높이 0 + 이 칸을 펼치는 단추)', `${TG('f1', '주의할 점')}<div id="f1" style="height:0;overflow:hidden">${P(5)}</div>`, 0],
  ['접힌 칸(일부만 보임 + 이 칸을 펼치는 [더 보기])', `<div><div id="f1" style="height:50px;overflow:hidden;transition:height .5s">${P(8)}</div>${TG('f1', '더 보기')}</div>`, 0],
  ['눌러도 안 펼쳐지는 [더 보기](가리킴 없음)', `<div><div style="height:22px;overflow:hidden;line-height:20px">${P(3)}</div><button onclick="void 0">더 보기</button></div>`, 1],
  ['눌러도 안 펼쳐지는 [더 보기](가리킴은 있음)', `<div id="f1" style="height:22px;overflow:hidden;line-height:20px">${P(3)}</div><button aria-controls="f1" aria-expanded="false" onclick="this.setAttribute('aria-expanded','true')">더 보기</button>`, 1],
  ['옆에 다른 칸을 펼치는 단추만', `<div><div id="f1" style="height:22px;overflow:hidden;line-height:20px">${P(3)}</div><button aria-expanded="false" aria-controls="other">메뉴</button><div id="other" hidden>별도 내용</div></div>`, 1],
  ['펼쳐도 여전히 일부가 잘림', `<div id="f1" style="height:22px;overflow:hidden;line-height:20px">${P(6)}</div>${TG('f1', '더 보기', '50px')}`, 1],
  ['이미 펼쳤는데도 잘림', `<button aria-expanded="true" aria-controls="f2">접기</button><div id="f2" style="height:50px;overflow:hidden">${P(8)}</div>`, 1],
  ['상자 높이 0 인데 펼칠 단추 없음', `<div style="height:0;overflow:hidden">${P(2)}</div><p>다른 글</p>`, 1],
  ['옆에 상관없는 단추만 있음', `<div><div style="height:50px;overflow:hidden">${P(8)}</div><button>공유</button></div>`, 1],
  ['줄 높이가 좁은 정상 한 줄', '<div style="height:18px;line-height:18px;font-size:16px;overflow:hidden">한 줄 제목</div>', 0],
  ['가로: 밀어 보는 표', `<div style="overflow-x:auto;width:300px">${TB()}</div>`, 0],
  ['가로: 밀리지 않는 표', `<div style="overflow:hidden;width:300px">${TB()}</div>`, 1],
  ['가로: 표 자체에 옆 밀기 막음(P2 지적)', `<div style="overflow-x:auto;width:300px">${TB('style="touch-action:pan-y"')}</div>`, 1],
['가로: 좁은 칸 하나만 막음(보이는 다른 칸에서 밀 수 있음)', '<div style="overflow-x:auto;width:300px"><div style="display:flex;width:900px">' + Array.from({ length: 9 }, (_, i) => `<div style="width:100px;flex:none${i ? '' : ';touch-action:pan-y'}">칸 ${i}</div>`).join('') + '</div></div>', 0],
  ['가로: 보이는 칸이 모두 막힘(허락된 칸은 상자 밖)', '<div style="overflow-x:auto;width:300px"><div style="display:flex;width:1800px">' + Array.from({ length: 6 }, (_, i) => `<div style="width:300px;flex:none${i ? '' : ';touch-action:pan-y'}">칸 ${i}</div>`).join('') + '</div></div>', 1],
  ['가로: 밀어 보는 상자가 화면 밖', `<div style="overflow-x:auto;width:900px">${TB()}</div>`, 1],
  ['가로: 한 줄 글이 화면 밖', `<p style="white-space:nowrap">${'길게 이어지는 글 '.repeat(20)}</p>`, 1],
  ['가로: 확대(zoom 1.125)된 정상 상자', '<div style="zoom:1.125;width:300px;overflow:hidden"><p>확대된 상자 안 글이 오른쪽 끝까지 가득 이어져요 정말로 이어져요</p></div>', 0],
  ['일부러 숨긴 것(읽어 주기 전용·display none)', '<p>글</p><label style="position:absolute;left:-9999px">이름표</label><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">읽기 전용</span><div style="display:none">숨김</div>', 0]
];
const B = c => `<div class="gb ${c}</div>`, Q = '신사동 상가 시세 알려줘', ME = B(`me">${Q}`), AN = B('bot hy">답이에요'), MR = B('bot am mr">소식 6개 더 보기<div class="gb bot am nb">동탄 10억</div>'), OMG = B('bot om">아침 원고');
/* [이름, 순서, 보내기 전 질문 수, 고른 답, between, after] */
const O = [['소식 없음', [ME, AN], 0, ['답이에요'], 0, 0], ['원고·소식 → 질문 → 답', [OMG, MR, ME, AN], 0, ['답이에요'], 0, 0], ['질문 → 소식 → 답', [ME, MR, AN], 0, ['답이에요'], 1, 0], ['질문 → 답 → 소식(정상)', [ME, AN, MR], 0, ['답이에요'], 0, 1],
  ['질문 → 원고 → 소식 → 답', [ME, OMG, MR, AN], 0, ['답이에요'], 2, 0], ['답 두 말풍선 사이에 낌', [ME, AN, MR, B('bot hy">이어진 답')], 0, ['답이에요', '이어진 답'], 1, 0], ['답을 아직 기다림 + 소식', [ME, MR], 0, [], 0, 0],
  ['새 질문이 아직 안 그려짐', [ME, AN], 1, [], 0, 0], ['둘째 질문의 답만', [B('me">처음 물음'), B('bot hy">처음 답'), MR, ME, AN], 1, ['답이에요'], 0, 0], ['다른 질문이 맨 아래', [B('me">다른 물음'), AN], 0, [], 0, 0]];
(async () => {
  const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true }), pg = await ctx.newPage(), HEAD = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:8px;font:16px/1.5 sans-serif}html,body{overflow-x:clip}</style>';
  for (const [n, h, want] of S) { await pg.setContent(HEAD + h); const f = await pg.evaluate(FIT.measure, 412); check(`Ⓐ ${want ? '잡아야 함' : '통과해야 함'} — ${n}`, (FIT.verdict(f) === '볼 수 없는 내용') === !!want && f.n > 0, f); if (/펼치는/.test(n) && !want) check('Ⓐ 재고 나서 접힌 상태로 되돌림 — ' + n, await pg.evaluate(() => { const e = document.querySelector('[aria-controls=f1]'); return e.getAttribute('aria-expanded') === 'false' && document.getElementById('f1').clientHeight <= 50; })); }
  for (const [n, L, b0, ans, bt, af] of O) { await pg.setContent(HEAD + '<div id="chat">' + L.join('') + '</div>'); await pg.evaluate(FIT.helper);
    const a = await pg.evaluate(([b, q]) => window.__aiAns(b, q).map(x => x.textContent), [b0, Q]), w = await pg.evaluate(([b, q]) => window.__aiNews(b, q), [b0, Q]);
    check('Ⓑ 답 고르기 — ' + n, JSON.stringify(a) === JSON.stringify(ans), a); check('Ⓒ 소식 자리 — ' + n, w.between === bt && w.after === af, w); }
  check('잰 것이 없으면 통과가 아님', FIT.verdict(null) && FIT.verdict({ cut: [], n: 0 }));
  await br.close(); console.log(`ai-fit-scenes(보이는지·답·소식 자리·저장 따로): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
