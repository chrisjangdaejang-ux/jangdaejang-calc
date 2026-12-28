/* 보내기 전 관문 — 내 단지 줄을 '보이는 화면 글자'로 읽는지(12/28 ChatGPT 독립 QA #900 차단 2 반례) + 묶음 줄 단지·평형·링크(차단 1 반례)
   실행: node tools/owner-gate-dom-test.js — 실제 화면 그리기 함수(assistant/index.html mydjItems)와 관문 읽기(owner-gate-oracle liRead)를 크로미움에서 그대로 돌림 */
'use strict';
const fs = require('fs'), path = require('path'), A = require('../assets/assistant-core.js'), O = require('./owner-gate-oracle.js'), TL = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
const grab = name => { const i = page.indexOf('  function ' + name + '('); let j = page.indexOf('\n  }\n', i); return page.slice(i, j + 4); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fuWonSrc = page.slice(page.indexOf('  function fuWon('), page.indexOf('\n', page.indexOf('  function fuWon(')));
const R = new Function('esc', 'ATL', 'SITE', 'A', grab('mydjItems') + grab('djLink') + fuWonSrc + '; return mydjItems;')(esc, TL, '/', A);
const CSS = (page.match(/<style>([\s\S]*?)<\/style>/g) || []).join('');
const today = '2026-12-28', d8 = '20261228';
/* 차단 1 반례: 같은 리센츠 84㎡·59㎡ 관심, 84㎡만 거래 2건 + 다른 동 같은 이름 + 예전 평형 글자 '84' */
const L = [{ code: '11710', dong: '잠실동', apt: '리센츠', band: '84㎡대' }, { code: '11710', dong: '잠실동', apt: '리센츠', band: '59㎡대' }, { code: '11650', dong: '서초동', apt: '디팰리스', band: '114㎡대' },
  { code: '41135', dong: '정자동', apt: '푸른마을', band: '84' }, { code: '11440', dong: '창전동', apt: '푸른마을', band: '84㎡대' }];
const S = { '11710': { g: '11710', date: today, trades: [], rents: [{ a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261227', dep: 163000, mo: 0, ty: '신규' }, { a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261225', dep: 135000, mo: 0, ty: '갱신', pre: 129000, up: 4.7 }] },
  '11650': { g: '11650', date: today, trades: [], rents: [] }, '41135': { g: '41135', date: today, trades: [], rents: [] }, '11440': { g: '11440', date: today, trades: [], rents: [] } };
const W = A.myWeek(L, S, {}, today).card;
check('84㎡ 거래 줄 + 거래 없는 단지는 이름·평형 그대로 묶음', W.list[0].indexOf('리센츠 84㎡(25평)대 · 전월세 2건') === 0 && W.list[1] === '리센츠 59㎡(18평)대, 디팰리스 114㎡(34평)대, 푸른마을(정자동) 84㎡(25평)대, 푸른마을(창전동) 84㎡(25평)대 — 이번 주 새 거래 없음', W.list);
check('묶음 줄에도 단지마다 단지 정보(평형 포함)', W.rows[1].ds.length === 4 && W.rows[1].ds[0].band === '59㎡대' && W.rows[1].ds[2].code === '41135');
const twin = d => L.some(x => x !== d && x.apt === d.apt && (x.code !== d.code || x.dong !== d.dong));
const exp = O.groupLines(L.map(d => Object.assign(O.expectLine(d, S[d.code], null, today, twin(d)), { d })));
check('독립 계산기 기대 줄 = 화면 줄', exp.map(e => e.text).join('|') === W.list.join('|'), { exp: exp.map(e => e.text), got: W.list });
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 부분 건너뜀'); console.log(`owner-gate-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0); }
  const br = await pw.chromium.launch(), pg = await br.newPage({ viewport: { width: 412, height: 900 } });
  const html = CSS + '<div id="chat"><div class="gb bot om" style="white-space:pre-line;max-width:100%"><div class="omdj"><b class="omdj-h">내 단지 시세 변화</b><ul>' + R(W, []) + '</ul></div></div></div>';
  const read = async (h, mut) => { await pg.setContent(h); if (mut) await pg.evaluate(mut); return pg.evaluate(LR => { const f = new Function('return ' + LR)(); return Array.from(document.querySelectorAll('.omdj li')).map(f); }, O.liRead.toString()); };
  let v = await read(html);
  check('정상: 보이는 글자로 읽은 줄 = 기대 줄(2/2)', v.length === 2 && v.every((x, k) => O.compareLine(exp[k], x.t).ok), v);
  check('정상: data-line = 보이는 글자', v.every(x => x.dl === x.t), v);
  check('정상: 거래 줄 링크 1 · 묶음 줄 링크 4(이름마다)', v[0].links === 1 && v[1].links === 4, v.map(x => x.links));
  check('묶음 줄: 접힌 제목 "나머지 관심 단지 4곳 · 새 거래 소식 없음"이 보이고 기대와 같음', v[1].sum === exp[1].sum && v[1].sum === '나머지 관심 단지 4곳 · 새 거래 소식 없음' && v[1].sumVis, v[1]);
  check('카드: 큰 가격·비교 기준 글자를 써도 관문이 읽는 줄은 계산된 줄 그대로', v[0].t === W.list[0], v[0]);
  /* 차단 2 반례: 보이는 가격만 바꿈 / 가격 칸 삭제(data-line 은 그대로) / 숨김 */
  v = await read(html, () => { document.querySelector('li.mdc .mdc-v').textContent = '9억 3,000만 원'; });
  check('오류 주입 — 보이는 가격만 9억 3,000만: 관문 실패', !O.compareLine(exp[0], v[0].t).ok && v[0].t !== v[0].dl, v[0]);
  v = await read(html, () => { document.querySelector('li.mdc .omdj-n').remove(); });
  check('오류 주입 — 가격 칸 삭제: 관문 실패', !O.compareLine(exp[0], v[0].t).ok && v[0].t !== v[0].dl, v[0]);
  v = await read(html, () => { document.querySelector('li.mdc .mdc-v').style.visibility = 'hidden'; });
  check('오류 주입 — 큰 가격만 숨김: 관문 실패', !O.compareLine(exp[0], v[0].t).ok, v[0]);
  v = await read(html, () => { document.querySelector('li.mdc .mdc-v').style.fontSize = '1px'; });
  check('오류 주입 — 큰 가격 글자를 1px 로: 관문 실패', !O.compareLine(exp[0], v[0].t).ok, v[0]);
  v = await read(html, () => { document.querySelector('li.omdj-none summary').textContent = '관심 단지 새 거래 소식 없음'; });
  check('오류 주입 — 묶음 줄 제목 단지 수 빠짐: 기대 제목과 다름', v[1].sum !== exp[1].sum, v[1]);
  v = await read(html.replace(/<a class="omdj-na"[^>]*>(리센츠 59㎡\(18평\)대)<\/a>/, '$1'));
  check('오류 주입 — 묶음 줄 단지 링크 하나 빠짐: 링크 수로 잡힘', v[1].links === 3, v[1]);
  v = await read(html.replace('>리센츠 59㎡(18평)대</a>', '>리센츠</a>'));
  check('오류 주입 — 묶음 줄 평형 빠짐: 관문 실패', !O.compareLine(exp[1], v[1].t).ok, v[1]);
  await br.close();
  console.log(`owner-gate-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
