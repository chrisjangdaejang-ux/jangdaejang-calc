/* 보내기 전 관문 — 내 단지 줄을 '보이는 화면 글자'로 읽는지(12/28 ChatGPT 독립 QA #900 차단 2 반례) + 묶음 줄 단지·평형·링크(차단 1 반례)
   실행: node tools/owner-gate-dom-test.js — 실제 화면 그리기 함수(assistant/index.html mydjItems)와 관문 읽기(owner-gate-oracle liRead)를 크로미움에서 그대로 돌림 */
'use strict';
const fs = require('fs'), path = require('path'), A = require('../assets/assistant-core.js'), O = require('./owner-gate-oracle.js'), TL = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 500) : ''); } };
const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
const grab = name => { const i = page.indexOf('  function ' + name + '('); let j = page.indexOf('\n  }\n', i); return page.slice(i, j + 4); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fuWonSrc = page.slice(page.indexOf('  function fuWon('), page.indexOf('\n', page.indexOf('  function fuWon(')));
const R = new Function('esc', 'ATL', 'SITE', 'A', grab('mydjItems') + grab('djBand') + grab('djLink') + fuWonSrc + '; return mydjItems;')(esc, TL, '/', A);
const omSrc = page.slice(page.indexOf('  var NEWS_TAG'), page.indexOf('  function omBody(')) + grab('omBody');
const fuSrc = grab('fuOne') + page.slice(page.indexOf('  var OMFOOT'), page.indexOf('  function fuHtml('));
const OMB = (MY, F) => new Function('esc', 'ATL', 'SITE', 'A', 'MYDJ', 'FU', 'OMX', 'TODAY', 'dk', grab('mydjItems') + grab('djBand') + grab('djLink') + fuWonSrc + fuSrc + omSrc + '; return omBody;')(esc, TL, '/', A, MY, F, null, '2026-12-28', x => new Date(+x + 9 * 3600e3).toISOString().slice(0, 10));
const CSS = (page.match(/<style>([\s\S]*?)<\/style>/g) || []).join('');
const PAGE = 'http://127.0.0.1:8080/assistant/', CL = (e, hs, pg) => O.checkLinks(e, hs, pg === undefined ? PAGE : pg);
const today = '2026-12-28', d8 = '20261228';
/* 차단 1 반례: 같은 리센츠 84㎡·59㎡ 관심, 84㎡만 거래 2건 + 다른 동 같은 이름 + 예전 평형 글자 '84' */
const L = [{ code: '11710', dong: '잠실동', apt: '리센츠', band: '84㎡대' }, { code: '11710', dong: '잠실동', apt: '리센츠', band: '59㎡대' }, { code: '11650', dong: '서초동', apt: '디팰리스', band: '114㎡대' },
  { code: '41135', dong: '정자동', apt: '푸른마을', band: '84' }, { code: '11440', dong: '창전동', apt: '푸른마을', band: '84㎡대' }];
const S = { '11710': { g: '11710', date: today, trades: [], rents: [{ j: '7-1', a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261227', dep: 163000, mo: 0, ty: '신규' }, { j: '7-1', a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261225', dep: 135000, mo: 0, ty: '갱신', pre: 129000, up: 4.7 }] },
  '11650': { g: '11650', date: today, trades: [], rents: [] }, '41135': { g: '41135', date: today, trades: [], rents: [] }, '11440': { g: '11440', date: today, trades: [], rents: [] } };
const W = A.myWeek(L, S, {}, today).card;
check('84㎡ 거래 줄 + 거래 없는 단지는 이름·평형 그대로 묶음', W.list[0].indexOf('리센츠 전용 84㎡대 · 전월세 2건') === 0 && W.list[1] === '리센츠 전용 59㎡대, 디팰리스 전용 114㎡대, 푸른마을(정자동) 전용 84㎡대, 푸른마을(창전동) 전용 84㎡대 — 이번 주 새 거래 없음', W.list);
check('묶음 줄에도 단지마다 단지 정보(평형 포함)', W.rows[1].ds.length === 4 && W.rows[1].ds[0].band === '59㎡대' && W.rows[1].ds[2].code === '41135');
const twin = d => L.some(x => x !== d && x.apt === d.apt && (x.code !== d.code || x.dong !== d.dong));
const exp = O.groupLines(L.map(d => Object.assign(O.expectLine(d, S[d.code], null, today, twin(d)), { d })));
check('독립 계산기 기대 줄 = 화면 줄', exp.map(e => e.text).join('|') === W.list.join('|'), { exp: exp.map(e => e.text), got: W.list });
/* 12/28 독립 QA #908 ① 같은 구·같은 이름·같은 평형, 다른 동의 갱신 계약이 섞이지 않음 */
const L2 = [{ code: '11710', dong: '잠실동', apt: '푸른마을', band: '84㎡대' }, { code: '11710', dong: '신천동', apt: '푸른마을', band: '84㎡대' }];
const S2 = { '11710': { g: '11710', date: today, trades: [], rents: [{ j: '7-1', a: '푸른마을', b: '84㎡대', d: '잠실동', dt: '20261225', dep: 135000, mo: 0, ty: '갱신', pre: 129000, up: 4.7 }, { j: '7-1', a: '푸른마을', b: '84㎡대', d: '신천동', dt: '20261224', dep: 250000, mo: 0, ty: '갱신', pre: 230000, up: 8.7 }] } };
const W2 = A.myWeek(L2, S2, {}, today), F2 = A.morningAsks({ list: L2, hist: W2.hist, plans: [], today });
const H2 = R(W2.card, F2), aux2 = (H2.match(/data-from="\d+" data-to="\d+"/g) || []);
check('반례 — 잠실동 12.9→13.5억 · 신천동 23→25억이 각자 카드에', aux2.join('|') === 'data-from="129000" data-to="135000"|data-from="230000" data-to="250000"', aux2);
const exp2 = L2.map(d => O.expectLine(d, S2[d.code], null, today, true));
{ const w = O.auxTexts(exp2[1])[0], o = O.auxTexts(exp2[0])[0], ax = x => [{ from: x.from, to: x.to, dir: 1, t: x.t }];
  check('관문 보조 줄 대조: 맞는 단지는 통과 · 다른 동 값이면 실패 · 근거 글이 빠져도 실패', !O.checkAux(exp2[1], ax(w)).length && O.checkAux(exp2[1], ax(o)).length > 0 && O.checkAux(exp2[1], [{ from: 230000, to: 250000, dir: 1, t: o.t }]).length > 0 && O.checkAux(exp2[1], [{ from: 230000, to: 250000, dir: 1, t: '전세 갱신 계약 23억 → 25억 · 2억 (8.7%)' }]).length > 0); }
/* ② 첫 줄: 자료 확인 중을 '거래 없음'으로 단정하지 않음 — 모두 확인 중 / 섞임 / 거래 없음 / 거래 있음 */
const lead = (L, S) => { const w = A.myWeek(L, S, {}, today).card; return /<p class="omt-lead">([^<]*)<\/p>/.exec(OMB(w, [])({ t: '인사\n\n**제목**\n본문', at: Date.parse(today + 'T08:00:00+09:00'), om: 1 }) || '')[1]; };
const dA = { code: '11710', dong: '잠실동', apt: '가', band: '84㎡대' }, dB = { code: '11650', dong: '서초동', apt: '나', band: '84㎡대' }, emp = { g: '11710', date: today, trades: [], rents: [] }, tr1 = { g: '11710', date: today, trades: [{ j: '7-1', a: '가', b: '84㎡대', d: '잠실동', dt: '20261226', p: 300000, f: 9 }], rents: [] };
check('첫 줄 — 모두 자료 확인 중', lead([dA, dB], {}) === '관심 단지의 오늘 자료를 확인하고 있어요', lead([dA, dB], {}));
check('첫 줄 — 거래 없음 + 확인 중', lead([dA, dB], { 11710: emp }) === '관심 단지에 이번 주 새 거래 소식은 없어요 · 일부 단지는 오늘 자료를 확인하고 있어요', lead([dA, dB], { 11710: emp }));
check('첫 줄 — 모두 거래 없음', lead([dA], { 11710: emp }) === '관심 단지에 이번 주 새 거래 소식은 없어요');
check('첫 줄 — 거래 있음 + 확인 중', lead([dA, dB], { 11710: tr1 }) === '관심 단지에 새 거래 소식이 있어요 · 일부 단지는 오늘 자료를 확인하고 있어요', lead([dA, dB], { 11710: tr1 }));
/* 출처·기준일은 맨 아래: 맞춤 제안이 있으면 말풍선에서 빼고(제안 뒤에 그림) */
{ const w = A.myWeek([dA], { 11710: tr1 }, {}, today).card, ob = OMB(w, [{ k: 'plan', t: '일정', q: 'q', c: null }])({ t: '인사\n\n**제목**\n본문\n\n출처: 어디', at: Date.parse(today + 'T08:00:00+09:00'), om: 1 });
  check('맞춤 제안이 있으면 출처는 말풍선 안에 없음(제안 뒤로)', !/omt-src/.test(ob)); }
/* 12/28 독립 QA #900 재검증 차단 1: 화면 글자 평형 = 링크가 여는 평형. 단지 정보 화면(mine/index.html showDanji)과 같은 규칙으로 실제 고르는 평형을 확인 */
const MC = require('../assets/mine-core.js'), bandsOf = ks => ks.map(([k, n]) => ['', '', '', k, 0, n]);
const opens = (href, bands) => { const b = new URL(href, 'https://x.invalid/').searchParams.get('b'); const hit = b && bands.some(u => u[3] === b); return { miss: b && !hit ? b : '', band: hit ? b : MC.defaultBand(bands) }; };
const BN = bandsOf([['59㎡대', 10], ['84㎡대', 20], ['114㎡대', 6]]);
['59', '59㎡', '59㎡대', '59㎡(18평)대', '84', '114', '114㎡(34평)대'].forEach(b => {
  const want = b.match(/^\d+/)[0] + '㎡대', d = { code: '41135', dong: '정자동', jibun: '9-9', apt: '푸른마을', band: b };
  const Wb = A.myWeek([d], { '41135': { g: '41135', date: today, trades: [], rents: [] } }, {}, today).card, hr = (R(Wb).match(/href="([^"]+)"/) || [])[1] || '', o = opens(hr.replace(/&amp;/g, '&'), BN);
  check(`평형 '${b}' → 링크가 ${want}를 엶(없는 평형 안내 없음)`, o.band === want && !o.miss && CL(O.groupLines([Object.assign(O.expectLine(d, { g: '41135', date: today, trades: [], rents: [] }, null, today, false), { d })])[0], [hr.replace(/&amp;/g, '&')]).length === 0, { hr, o });
});
{ const d = { code: '41135', dong: '정자동', jibun: '9-9', apt: '푸른마을', band: '59' }, e = O.groupLines([Object.assign(O.expectLine(d, null, null, today, false), { d })])[0];
  const hr = ((R(A.myWeek([d], {}, {}, today).card).match(/href="([^"]+)"/) || [])[1] || '').replace(/&amp;/g, '&');
  check('자료 확인 중 묶음 줄도 링크 단지·평형(지번 포함) 일치', e.state === 'wait' && /오늘 자료 확인 중/.test(e.text) && CL(e, [hr]).length === 0 && /9-9/.test(decodeURIComponent(hr)), { hr, e: e.text }); }
/* 12/28 독립 QA #900 3차: 이름·가격·쿼리는 그대로, 도착 주소만 틀린 링크 — 실제 연 화면 주소 기준으로 대조 */
{ const GH = 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/assistant/';
  const e = { d: { code: '11710', dong: '잠실동', apt: '리센츠', band: '84㎡대' } }, Q = '?d=' + encodeURIComponent('11710|잠실동||리센츠') + '&b=' + encodeURIComponent('84㎡대') + '&from=asst';
  [['로컬', PAGE, '/mine/'], ['로컬 상대', PAGE, '../mine/'], ['Pages', GH, '/jangdaejang-calc/mine/'], ['Pages 상대', GH, '../mine/'], ['Pages 전체 주소', GH, 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/mine/'], ['Pages index.html 로 연 화면', GH + 'index.html', '/jangdaejang-calc/mine/']].forEach(([n, pg, base]) => check('정상 링크 통과 — ' + n, CL(e, [base + Q], pg).length === 0, CL(e, [base + Q], pg)));
  [['외부 사이트', 'https://example.invalid/jangdaejang-calc/mine/'], ['다른 프로젝트', '/wrong-project/mine/'], ['상대 mine/(assistant/mine/ 로 감)', 'mine/'], ['프로젝트 빠짐', '/mine/'], ['프로토콜 생략 외부', '//example.invalid/jangdaejang-calc/mine/'], ['http 로 내려감', 'http://chrisjangdaejang-ux.github.io/jangdaejang-calc/mine/'], ['계정 끼움', 'https://a@chrisjangdaejang-ux.github.io/jangdaejang-calc/mine/'], ['mine/ 아래 다른 화면', '/jangdaejang-calc/mine/calendar/']].forEach(([n, base]) => check('오류 주입 — ' + n + ': 관문 실패', CL(e, [base + Q], GH).length > 0));
  check('오류 주입 — d 가 두 번', CL(e, ['/jangdaejang-calc/mine/' + Q + '&d=x'], GH).length > 0);
  check('기준 주소 없으면 통과시키지 않음', CL(e, ['/mine/' + Q], null).length > 0 && CL(e, ['/mine/' + Q], 'https://x.invalid/').length > 0);
  const c = { combo: true, ds: [e.d, { code: '11710', dong: '잠실동', apt: '리센츠', band: '59㎡대' }] }, hs = ['/jangdaejang-calc/mine/' + Q, '/jangdaejang-calc/mine/' + Q.replace('&b=84', '&b=59')];
  check('묶음 줄: 정상 통과·둘째만 외부면 실패', CL(c, hs, GH).length === 0 && CL(c, [hs[0], 'https://example.invalid' + hs[1]], GH).length === 1);
  check("평형 '59㎡' 표시 — 화면·독립 계산기 같은 글자", O.bandPy('59㎡') === '전용 59㎡대' && A.bandPy('59㎡') === '전용 59㎡대'); }
check('원고 출처 변수 OMSRC(표시 기록 pv 판단)를 출처 줄이 덮어쓰지 않음', !/OMSRC\s*=/.test(grab('omBody')) && (page.match(/OMSRC = ''/g) || []).length === 1);   // 12/28 관문 ⑦ c·g 에서 잡힌 이름 겹침
/* 12/29 ChatGPT #908: 수집 실패·지연·다시 확인하지 않음을 '이번 주 새 거래 없음'으로 단정하지 않음 */
{ const D0 = '2026-12-29', d = { code: '11710', dong: '잠실동', apt: 'QA아파트', jibun: '22', band: '84㎡대' }, L0 = 'QA아파트 전용 84㎡대', OKT = { st: 'ok', from: '2026-12-28', to: D0 }, tr1 = { j: '22', a: 'QA아파트', b: '84㎡대', d: '잠실동', dt: '20261227', p: 300000, f: 7 };
  const mk = (t, r, o) => Object.assign({ g: '11710', date: D0, trades: [], rents: [], win: { t, r } }, o || {}), W0 = ' — 오늘 자료 확인 중', N0 = ' — 이번 주 새 거래 없음';
  for (const [nm, S0, want] of [['둘 다 정상·빈 자료', mk(OKT, OKT), L0 + N0], ['파일 없음', null, L0 + W0], ['매매 실패', mk({ st: 'fail', none: true, to: '2026-12-26' }, OKT), L0 + W0], ['전월세만 실패', mk(OKT, { st: 'fail', none: true, to: '2026-12-26' }), L0 + W0], ['둘 다 실패', mk({ st: 'fail', none: true }, { st: 'fail', none: true }), L0 + W0],
    ['매매 지연', mk({ st: 'ok', none: true, to: '2026-12-26' }, OKT), L0 + W0], ['일부만 받음', mk({ st: 'part', to: D0 }, OKT), L0 + W0], ['오래된 파일', mk(OKT, OKT, { date: '2026-12-21' }), L0 + W0], ['날짜 없음', mk(OKT, OKT, { date: '' }), L0 + W0],
    ['다시 확인하지 않음(오늘 실제 자료 모양)', mk({ st: 'none', none: true, from: '2026-12-28', to: '2026-12-28' }, { st: 'none', none: true, from: '2026-12-26', to: '2026-12-26' }), L0 + N0 + '(매매 12/28·전월세 12/26까지 확인)'], ['전월세만 다시 확인하지 않음', mk(OKT, { st: 'none', none: true, to: '2026-12-26' }), L0 + N0 + '(전월세 12/26까지 확인)'], ['확인한 지 일주일 넘음', mk(OKT, { st: 'none', none: true, to: '2026-12-20' }), L0 + W0],
    ['매매 있음·전월세 실패', mk(OKT, { st: 'fail', none: true }, { trades: [tr1] }), L0 + ' · 매매 1건 · 최근 30억 원(12/27 7층) / 전월세 자료 확인 중'], ['매매 있음·전월세 정상', mk(OKT, OKT, { trades: [tr1] }), L0 + ' · 매매 1건 · 최근 30억 원(12/27 7층)']]) {
    const c = A.myWeek([d], { 11710: S0 }, {}, D0).card, e = O.groupLines([Object.assign(O.expectLine(d, S0, null, D0, false), { d })]); check(`자료 상태 — ${nm}: 화면·독립 계산기 모두 '${want.slice(L0.length + 1)}'`, c.list[0] === want && e[0].text === want && O.compareLine(e[0], c.list[0]).ok, [c.list, e[0].text]); }
  const d2 = { ...d, code: '11680', apt: '둘째' }, two = A.myWeek([d, d2], { 11710: mk(OKT, { st: 'none', none: true, to: '2026-12-26' }), 11680: mk({ st: 'none', none: true, to: '2026-12-25' }, { st: 'none', none: true, to: '2026-12-28' }, { g: '11680' }) }, {}, D0).card.list[0]; check('여러 단지면 가장 이른 확인 날', / — 이번 주 새 거래 없음\(매매 12\/25·전월세 12\/26까지 확인\)$/.test(two), two); }
/* 12/28 독립 QA #908 2차: 같은 구·동·이름·평형, 지번만 다른 두 단지 */
{ const D = j => ({ code: '11710', dong: '잠실동', apt: '푸른마을', band: '84㎡대', ...(j ? { jibun: j } : {}) }), r = (j, dt, dep, pre, up) => ({ a: '푸른마을', d: '잠실동', j, b: '84㎡대', dt, dep, mo: 0, pre, ty: '갱신', rr: 1, up });
  const S3 = { '11710': { g: '11710', date: today, trades: [], rents: [r('10-1', '20261227', 135000, 129000, 4.7), r('20-1', '20261227', 250000, 230000, 8.7)] } };
  const run = ds => { const w = A.myWeek(ds, S3, {}, today), e = O.groupLines(ds.map(d => Object.assign(O.expectLine(d, S3['11710'], null, today, O.twinOf(d, ds)), { d }))); return { w, e, same: e.map(x => x.text).join('|') === w.card.list.join('|') }; };
  let q = run([D('10-1'), D('20-1')]);
  check('지번만 다른 두 단지: 각 1건·각자 값·이름에 지번', q.same && q.w.card.list.length === 2 && /^푸른마을\(잠실동 10-1\) .*전월세 1건 · 최근 전세 13억 5,000만 원/.test(q.w.card.list[0]) && /^푸른마을\(잠실동 20-1\) .*전월세 1건 · 최근 전세 25억 원/.test(q.w.card.list[1]) && q.w.card.rows[0].ren.from === 129000 && q.w.card.rows[1].ren.from === 230000, q.w.card.list);
  check('기기 기록 열쇠도 지번별', Object.keys(q.w.hist).length === 2 && Object.values(q.w.hist).every(h => h.rt.length === 1), q.w.hist);
  q = run([D('0020-0001')]); check('지번 표기 차이(0020-0001 = 20-1)는 같은 단지', q.same && /25억 원/.test(q.w.card.list[0]), q.w.card.list);
  q = run([D('30-1')]); check('저장된 지번과 다른 거래만 있으면 넣지 않음', q.same && /새 거래 없음/.test(q.w.card.list[0]), q.w.card.list);
  q = run([D('')]); check('지번을 모르고 같은 이름이 둘이면 섞지 않고 확인 중', q.same && /확인 중/.test(q.w.card.list[0]) && !Object.values(q.w.hist).some(h => h.rt.length), q.w.card.list);
  /* 2차 반례: 화면 입구(목록 만들기)·지번 없는 거래·날마다 다른 지번 */
  const two = [D('10-1'), D('20-1')], L9 = A.djList(two), O9 = O.listOf({ watch: two });
  check('목록 입구: 지번만 다른 두 단지가 둘 다 남음(화면·관문)', L9.length === 2 && O9.length === 2 && L9.map(d => d.jibun).join() === '10-1,20-1', { L9, O9 });
  check('목록 입구: 같은 단지는 한 번(지번 표기 차이·지번 빈 항목은 지번을 채움)', A.djList([D(''), D('0010-01'), D('10-1')]).length === 1 && A.djList([D(''), D('10-1')])[0].jibun === '10-1' && O.listOf({ watch: [D(''), D('10-1')] })[0].jibun === '10-1');
  check('목록 입구: 두 단지가 있을 때 지번 없는 항목은 따로 만들지 않음 · 평형 없는 항목 정리 · 5곳', A.djList(two.concat([D('')])).length === 2 && A.djList([D('10-1'), { ...D('10-1'), band: '' }]).length === 1 && A.djList([1, 2, 3, 4, 5, 6].map(n => ({ code: '11710', apt: 'a' + n, band: '84㎡대' }))).length === 5);
  check('화면이 이 목록 함수를 씀', /MYL = A\.djList\(MYL\)/.test(page) && !/myk\[/.test(page));
  S3['11710'].rents.unshift(r('', '20261228', 990000, 985000, 0.5));
  q = run(two); check('지번 없는 거래(99억)는 어느 단지에도 넣지 않음', q.same && q.w.card.list.length === 2 && !/99억/.test(q.w.card.list.join()) && q.w.card.list.every(x => /전월세 1건/.test(x)), q.w.card.list);
  S3['11710'].rents.shift();
  { const day = (dt, j, dep) => ({ '11710': { g: '11710', date: dt, trades: [], rents: [r(j, dt.replace(/-/g, ''), dep, dep - 5000, 3)] } });
    const w1 = A.myWeek([D('')], day('2026-12-27', '10-1', 135000), {}, '2026-12-27'), S22 = day('2026-12-28', '20-1', 250000), w2 = A.myWeek([D('')], S22, JSON.parse(JSON.stringify(w1.hist)), today);
    const e2 = O.groupLines([Object.assign(O.expectLine(D(''), S22['11710'], JSON.parse(JSON.stringify(w1.hist))[O.idOf(D(''))], today, false), { d: D('') })]);
    check('지번 모르는 단지: 어제 10-1, 오늘 20-1 → 섞지 않고 확인 중(기록도 비움)', /전월세 1건/.test(w1.card.list[0]) && /확인 중/.test(w2.card.list[0]) && e2[0].text === w2.card.list[0] && !Object.values(w2.hist).some(h => h.rt.length), { a: w1.card.list, b: w2.card.list, e: e2[0].text });
    const w3 = A.myWeek([D('')], day('2026-12-28', '10-1', 140000), JSON.parse(JSON.stringify(w1.hist)), today); check('대조: 같은 지번이 이어지면 7일 기록이 쌓임', /전월세 2건/.test(w3.card.list[0]), w3.card.list); }
  /* 3차 반례: 동 누락·동명 다른 동·7일 경계·예전 기록 */
  { const rr = (d, j, dt, dep) => Object.assign(r(j, dt, dep, dep - 5000, 1), { d }), E = (dong, j) => ({ code: '11710', dong, apt: '푸른마을', band: '84㎡대', ...(j ? { jibun: j } : {}) });
    const go = (ds, rents, hist, day) => { day = day || today; const S = { '11710': { g: '11710', date: day, trades: [], rents } }, h0 = JSON.parse(JSON.stringify(hist || {})), w = A.myWeek(ds, S, h0, day), e = O.groupLines(ds.map(d => Object.assign(O.expectLine(d, S['11710'], (hist || {})[O.idOf(d)], day, O.twinOf(d, ds)), { d }))); return { l: w.card.list, h: w.hist, same: e.map(x => x.text).join('|') === w.card.list.join('|') }; };
    const R3 = [rr('잠실동', '10-1', '20261227', 135000), rr('신천동', '10-1', '20261226', 250000), rr('', '10-1', '20261228', 990000)];
    let g = go([E('잠실동', '10-1'), E('신천동', '10-1')], R3); check('동 빈 거래(99억)는 같은 지번 두 동 어디에도 안 들어감', g.same && !/99억/.test(g.l.join()) && g.l.length === 2 && g.l.every(x => /전월세 1건/.test(x)), g.l);
    g = go([E('', '10-1')], R3.slice(0, 2)); check('동을 모르고 지번이 같은 두 동 → 확인 중', g.same && /확인 중/.test(g.l[0]), g.l);
    const a1 = go([E('잠실동')], [rr('잠실동', '10-1', '20261221', 135000)], {}, '2026-12-21'), a2 = go([E('잠실동')], [rr('잠실동', '10-1', '20261227', 140000)], a1.h, '2026-12-27'), a3 = go([E('잠실동')], [rr('잠실동', '20-1', '20261228', 250000)], a2.h);
    check('7일 경계: 12/21·27 같은 지번, 12/28 다른 지번 → 확인 중(다시 본 날짜를 새로 적음)', a2.same && a3.same && /전월세 2건/.test(a2.l[0]) && /확인 중/.test(a3.l[0]), [a2.l, a3.l]);
    const old = { [O.idOf(E('잠실동'))]: { tr: [], rt: [['2026-12-27', '20261227', 990000, 0, 985000, '갱신', 1]] } }; g = go([E('잠실동')], [rr('잠실동', '10-1', '20261228', 135000)], old);
    check('자리 기록 없는 예전 기록(99억)은 쓰지 않음', g.same && /전월세 1건 · 최근 전세 13억 5,000만/.test(g.l[0]), g.l);
    g = go([E('잠실동')], [rr('잠실동', '10-1', '20261228', 135000)], a1.h && go([E('잠실동')], [rr('잠실동', '10-1', '20261227', 140000)], {}, '2026-12-27').h); check('대조: 자리 기록이 있는 기록은 이어 씀', g.same && /전월세 2건/.test(g.l[0]), g.l);
    g = go([E('', '')], [rr('잠실동', '10-1', '20261228', 135000)]); check('대조: 동·지번을 몰라도 한 곳뿐이면 표시', g.same && /13억 5,000만/.test(g.l[0]), g.l); }
  /* 4차 반례: 매매·전월세 자리 합쳐 보기(알림 포함) · 관문의 7일 경계 · 지번 없는 내 집 */
  { const d = { code: '11710', dong: '잠실동', apt: '푸른마을', band: '84㎡대' }, F = j => ({ ...d, jibun: j }), rent = Object.assign(r('20-1', '20261226', 250000, 245000, 2), { d: '잠실동' }), sale = { a: '푸른마을', d: '잠실동', j: '10-1', b: '84㎡대', dt: '20261227', p: 300000, f: 3 };
    const S = (tr, rt) => ({ '11710': { g: '11710', name: '송파구', date: today, state: 'ok', trades: tr, rents: rt } }), dj = (c) => A.proactive(Object.assign({ today, now: Date.parse(today + 'T09:00:00+09:00') }, c)).filter(m => /푸른마을/.test(m.head));
    check('대조: 매매 한 곳뿐이면 알림이 뜸', dj({ watch: [d], briefs: S([sale], []) }).length >= 1, dj({ watch: [d], briefs: S([sale], []) }));
    check('매매 10-1 · 전세 20-1, 지번 모름 → 단지 알림 0', dj({ watch: [d], briefs: S([sale], [rent]) }).length === 0, dj({ watch: [d], briefs: S([sale], [rent]) }));
    const seen = { [O.idOf(d)]: { tr: [], rt: [], j: [['2026-12-27', '잠실동|20-1']] } }, late = { [O.idOf(d)]: { tr: [], rt: [], j: [['2026-12-21', '잠실동|20-1']] } };
    check('어제 다른 자리를 봤으면 알림 0 · 8일째 기록은 안 셈', dj({ watch: [d], briefs: S([sale], []), seen }).length === 0 && dj({ watch: [d], briefs: S([sale], []), seen: late }).length >= 1);
    for (const [h, n] of [[late, 1], [seen, 0]]) { const X = S([sale], []), w = A.myWeek([d], X, JSON.parse(JSON.stringify(h)), today), e = O.groupLines([Object.assign(O.expectLine(d, X['11710'], h[O.idOf(d)], today, false), { d })]); check('관문도 7일 지난 자리는 안 셈(화면 = 관문) ' + n, e[0].text === w.card.list[0] && /매매 1건/.test(w.card.list[0]) === !!n, [e[0].text, w.card.list]); }
    const own = Object.assign({ own: 1 }, d), seq = [[F('10-1'), F('20-1')], [F('20-1'), F('10-1')]];
    const outs = seq.map(w => { const a = A.djList([own].concat(w)), o = O.listOf({ consent: 'on', myhome: [d], watch: w }); return { a, o, k: a.map(x => [x.jibun || '', !!x.own, !!x.amb].join()).sort().join('/'), ok: o.map(x => [x.jibun || '', !!x.own, !!x.amb].join()).sort().join('/') }; });
    check('지번 없는 내 집 + 관심 두 곳: 어느 쪽에도 내 집 표시를 안 붙이고 따로 확인 중 · 차례 무관 · 화면 = 관문', outs[0].k === outs[1].k && outs.every(x => x.k === x.ok) && outs[0].k === ',true,true/10-1,false,false/20-1,false,false', outs.map(x => [x.k, x.ok]));
    { const X = S([sale], []), L = outs[0].a, w = A.myWeek(L, X, {}, today), e = O.groupLines(outs[0].o.map(x => Object.assign(O.expectLine(x, X['11710'], null, today, O.twinOf(x, outs[0].o)), { d: x }))).map(x => x.text); check('그 내 집 줄은 거래가 한 곳뿐이어도 확인 중(화면 = 관문)', e.join('|') === w.card.list.join('|') && w.card.list.filter(x => /30억/.test(x)).length === 1 && /확인 중/.test(w.card.list.join()), [e, w.card.list]); }
    check('그 내 집으로는 알림도 0(관심 10-1 은 그대로)', dj({ homes: [d], watch: seq[0], briefs: S([sale], []) }).every(m => !/내 집인/.test(m.body)) && dj({ homes: [d], watch: seq[0], briefs: S([sale], []) }).length === 1);
    for (const [dn, jb] of [['', ''], ['잠실동', ''], ['', '10-1']]) { const x = { code: '11710', apt: '푸른마을', band: '84㎡대', dong: dn, ...(jb ? { jibun: jb } : {}) }, X = S([], [Object.assign(r(jb, '20261228', 990000, 985000, 0.5), { d: dn })]), w = A.myWeek([x], X, {}, today), e = O.groupLines([Object.assign(O.expectLine(x, X['11710'], null, today, false), { d: x })]);
      check(`5차 반례: 저장도 거래도 '${dn || '동 없음'}·${jb || '지번 없음'}' → 확인 중 · 알림 0(화면 = 관문)`, e[0].text === w.card.list[0] && /확인 중/.test(w.card.list[0]) && !/99억/.test(JSON.stringify(w)) && dj({ watch: [x], briefs: X }).length === 0, [e[0].text, w.card.list]); }
    { const r1 = Object.assign(r('10-1', '20261227', 135000, 130000, 3.8), { d: '잠실동' }), r2 = Object.assign(r('20-1', '20261226', 90000, 85000, 5.9), { d: '잠실동', b: '59㎡대' }), s2 = { ...sale, j: '20-1', b: '59㎡대', p: 250000 }, same = { ...r2, j: '10-1' };
      const go = (X, h, x) => { const h0 = JSON.parse(JSON.stringify(h || {})), w = A.myWeek([x || d], X, h0, today), e = O.groupLines([Object.assign(O.expectLine(x || d, X['11710'], (h || {})[O.idOf(x || d)], today, false), { d: x || d })]); return { l: w.card.list[0], same: e[0].text === w.card.list[0], n: dj({ watch: [x || d], briefs: X, seen: h }).length }; };
      for (const [nm, X] of [['전세 59㎡', S([], [r1, r2])], ['매매 59㎡', S([s2], [r1])]]) { const q = go(X); check('6차 반례: 다른 평형이 다른 지번(' + nm + ') → 확인 중 · 알림 0', q.same && /확인 중/.test(q.l) && q.n === 0, q); }
      const h1 = A.myWeek([d], { '11710': { g: '11710', date: '2026-12-27', trades: [], rents: [r2] } }, {}, '2026-12-27').hist, q = go(S([], [r1]), h1); check('6차 반례: 어제 59㎡ 20-1, 오늘 84㎡ 10-1 → 확인 중 · 알림 0', q.same && /확인 중/.test(q.l) && q.n === 0, [q, h1]);
      const k = go(S([], [r1, same])); check('대조: 같은 지번의 다른 평형은 섞지 않고 84㎡ 1건만', k.same && /전월세 1건 · 최근 전세 13억 5,000만/.test(k.l) && k.n === 1, k);
      const f = go(S([], [r1, r2]), {}, F('10-1')); check('대조: 지번을 알면 그대로 표시', f.same && /13억 5,000만/.test(f.l) && f.n === 1, f); }
    { const r1 = Object.assign(r('10-1', '20261227', 135000, 130000, 3.8), { d: '잠실동' }), X = S([], [r1]);
      for (const [b, n] of [['84', 1], ['84㎡', 1], ['84㎡(25평)대', 1], ['84㎡대', 1], ['59', 0], ['8', 0], ['84.5', 0]]) { const x = { ...F('10-1'), band: b }, w = A.myWeek([x], X, {}, today), e = O.groupLines([Object.assign(O.expectLine(x, X['11710'], null, today, false), { d: x })]);
        check(`7차 반례: 저장 평형 '${b}' → 84㎡대 거래 ${n}건(화면 = 관문 = 알림)`, e[0].text === w.card.list[0] && /13억 5,000만/.test(w.card.list[0]) === !!n && dj({ watch: [x], briefs: X }).length === n, [e[0].text, w.card.list]); }
      for (const [b, tb, n] of [['45㎡ 미만', '40㎡ 이하', 1], ['40㎡ 이하', '45㎡ 미만', 1], ['40㎡ 이하', '40㎡ 이하', 1], ['45㎡대', '40㎡ 이하', 0]]) { const x = { ...F('10-1'), band: b }, Y = S([], [{ ...r1, b: tb }]), w = A.myWeek([x], Y, {}, today), e = O.groupLines([Object.assign(O.expectLine(x, Y['11710'], null, today, false), { d: x })]);
        check(`8차 반례: 저장 '${b}' ↔ 자료 '${tb}' → ${n}건(화면 = 관문 = 알림)`, e[0].text === w.card.list[0] && /13억 5,000만/.test(w.card.list[0]) === !!n && dj({ watch: [x], briefs: Y }).length === n, [e[0].text, w.card.list]); }
      /* 9차 반례: 평형 이름을 바꿔 저장해도 7일 기록·자리 증거·알림·링크가 이어짐 */
      { const K = '40㎡ 이하', V = '45㎡ 미만', day = '2026-12-27', Y = rents => ({ '11710': { g: '11710', name: '송파구', date: today, state: 'ok', trades: [], rents } }), Y0 = rents => ({ '11710': { g: '11710', date: day, trades: [], rents } }), a1 = { ...r1, b: K }, a2 = { ...r1, b: K, j: '20-1', dt: '20261228', dep: 250000, pre: 240000 };
        const see = (x, X, h) => { const w = A.myWeek([x], X, JSON.parse(JSON.stringify(h)), today), e = O.groupLines([Object.assign(O.expectLine(x, X['11710'], O.histOf(h, x), today, false), { d: x })]); return { l: w.card.list[0], same: e[0].text === w.card.list[0], n: A.proactive({ today, now: Date.parse(today + 'T09:00:00+09:00'), watch: [x], briefs: X, seen: h }).filter(m => /푸른마을/.test(m.head)).length, h: w.hist }; };
        const legacy = (h, b) => Object.fromEntries(Object.entries(h).map(([k, v]) => { const p = k.split('|'); p[3] = b; return [p.join('|'), v]; }));   // 예전 판이 원래 글자로 남긴 칸
        for (const [b0, b1] of [[K, V], [V, K], ['84', '84㎡대'], ['84㎡(25평)대', '84']]) { const tb = b0 === K || b0 === V ? K : '84㎡대', t1 = { ...a1, b: tb }, t2 = { ...a2, b: tb }, hF = A.myWeek([{ ...F('10-1'), band: b0 }], Y0([t1]), {}, day).hist, hP = A.myWeek([{ ...d, band: b0 }], Y0([t1]), {}, day).hist;
          for (const f of [h => h, h => legacy(h, b0)]) { const q1 = see({ ...F('10-1'), band: b1 }, Y([]), f(hF)), q2 = see({ ...d, band: b1 }, Y([t2]), f(hP));
            check(`9차 반례: '${b0}' 기록이 '${b1}'로 이어짐 · 자리 둘이면 확인 중·알림 0`, q1.same && /전월세 1건 · 최근 전세 13억 5,000만/.test(q1.l) && q2.same && /확인 중/.test(q2.l) && q2.n === 0, [q1, q2]); } }
        const z = see({ ...F('10-1'), band: '45㎡대' }, Y([]), A.myWeek([{ ...F('10-1'), band: K }], Y0([a1]), {}, day).hist); check("대조: 진짜 '45㎡대'로는 이어지지 않음", z.same && /새 거래 없음/.test(z.l), z);
        const both = A.proactive({ today, now: Date.parse(today + 'T09:00:00+09:00'), homes: [{ ...F('10-1'), band: K }], watch: [{ ...F('10-1'), band: V }], briefs: Y([a1]) }).filter(m => /푸른마을/.test(m.head)); check('9차 반례: 이름만 다른 두 저장은 알림 하나', both.length === 1, both.map(m => m.id));
        const lk = A.proactive({ today, now: Date.parse(today + 'T09:00:00+09:00'), watch: [{ ...F('10-1'), band: V }], briefs: Y([a1]) }).filter(m => /푸른마을/.test(m.head))[0].links.map(l => l.href).join(' '); check('9차 반례: 알림 링크 평형 = 자료 열쇠', lk.indexOf('b=' + encodeURIComponent(K)) >= 0 && lk.indexOf(encodeURIComponent(V)) < 0, lk);
        /* 10차 반례: 옛 칸 둘에 같은 거래 — 본 날·자세한 정도가 달라도 칸 차례와 상관없이 늦게 본 날·자세한 줄 */
        { const k1 = '11710|잠실동|푸른마을|40㎡ 이하|10-1', k2 = '11710|잠실동|푸른마을|45㎡ 미만|10-1', Lg = d0 => [d0, '20261220', 135000, 0, 130000, '갱신', 3.8, 1, '', '', ''], Sh = d0 => [d0, '20261220', 135000, 0, 130000], x = { ...F('10-1'), band: V }, two = (r3, r4, rev) => { const e = [[k1, { tr: [], rt: [r3] }], [k2, { tr: [], rt: [r4] }]]; return Object.fromEntries(rev ? e.reverse() : e); };
          for (const [nm, r3, r4] of [['본 날만 다름', Lg('2026-12-21'), Lg('2026-12-22')], ['짧은 줄·자세한 줄', Sh('2026-12-23'), Lg('2026-12-24')], ['자세한 줄이 먼저 본 날', Lg('2026-12-23'), Sh('2026-12-24')]]) { const p1 = see(x, Y([]), two(r3, r4)), p2 = see(x, Y([]), two(r3, r4, 1)); check('10차 반례(' + nm + '): 차례 무관 1건·갱신 전 13억', p1.same && p2.same && p1.l === p2.l && /전월세 1건/.test(p1.l) && /갱신 전 13억/.test(p1.l) && JSON.stringify(p1.h) === JSON.stringify(p2.h), [p1, p2]); }
          const tA = '11710|잠실동|푸른마을|84|10-1', tB = '11710|잠실동|푸른마을|84㎡대|10-1', qB = "11710|잠실동|푸른마을'|84㎡대|10-1", T = d0 => [d0, '20261220', 300000, 7, -25, 400000];
          for (const [a0, b0] of [[tA, tB], [tB, tA], [qB, tB], [tB, qB]]) { const h = { [a0]: { tr: [T('2026-12-21')], rt: [] }, [b0]: { tr: [T('2026-12-22')], rt: [] } }, z = see(F('10-1'), Y([]), h); check('10차 반례: 옛 매매 기록 ' + a0.split('|').slice(2, 4) + ' + ' + b0.split('|').slice(2, 4), z.same && /매매 1건 · 최근 30억/.test(z.l), z); }
          /* 11차 반례: 옛 칸 셋 — 권리 사용 여부가 다르거나 비어도 저장 차례 6가지 모두 같은 답(가장 늦게 적힌 값, 같은 날 다르면 모름) */
          { const KS = ['84', '84㎡', '84㎡대'].map(b => '11710|잠실동|푸른마을|' + b + '|10-1'), W = (d0, rr) => [d0, '20261220', 135000, 0, 130000, '갱신', 3.8, rr, '', '', ''], pm = a => a.length < 2 ? [a] : a.flatMap((q, i) => pm(a.slice(0, i).concat(a.slice(i + 1))).map(y => [q].concat(y)));
            const ask = R => pm([0, 1, 2]).map(o => { const h = Object.fromEntries(o.map(i => [KS[i], { tr: [], rt: [R[i]] }])), w = A.myWeek([F('10-1')], Y([]), JSON.parse(JSON.stringify(h)), today), e = O.expectLine(F('10-1'), Y([])['11710'], O.histOf(h, F('10-1')), today, false), id = Object.keys(w.hist)[0]; return JSON.stringify([w.card.list, w.hist[id].rt, O.histOf(h, F('10-1')).rt, e.text === w.card.list[0], JSON.stringify(w.card).match(/계약갱신요구권 (미사용|사용)/g)]); });
            for (const [nm, R, want] of [['사용 23일·미사용 24일·빈칸 25일', [W('2026-12-23', 1), W('2026-12-24', 0), W('2026-12-25', '')], 0], ['미사용·사용·빈칸', [W('2026-12-23', 0), W('2026-12-24', 1), W('2026-12-25', '')], 1], ['모두 사용', [W('2026-12-23', 1), W('2026-12-24', 1), W('2026-12-25', '')], 1], ['같은 날 상충', [W('2026-12-24', 1), W('2026-12-24', 0), W('2026-12-25', '')], ''], ['짧은 줄이 가장 늦음', [W('2026-12-23', 1), W('2026-12-24', 0), ['2026-12-25', '20261220', 135000, 0, 130000]], 0]]) {
              const r = [...new Set(ask(R))], z = JSON.parse(r[0]); check('11차 반례(' + nm + '): 6가지 차례 같은 답 · 화면 = 관문', r.length === 1 && z[3] === true && z[1].length === 1 && z[1][0][0] === '2026-12-25' && z[1][0][7] === want && z[2][0][7] === want && JSON.stringify(z[1]) === JSON.stringify(z[2]) && (want === '' ? !z[4] : (z[4] || []).every(q => q === '계약갱신요구권 ' + (want ? '사용' : '미사용'))), r.length > 1 ? r : z); } }
          /* 12차 반례: 종전이 반전세(보증금 30억 + 월세)인 갱신 — 같은 날 환산 근거가 다르면 비교를 하지 않고, 절대 순수 전세 비교(7.3%)로 바뀌지 않음 */
          { const KS = ['84', '84㎡', '84㎡대'].map(b => '11710|잠실동|푸른마을|' + b + '|10-1'), W = (d0, prem, pe, rr, up) => [d0, '20261220', 322000, 0, 300000, '갱신', up == null ? 3.6 : up, rr == null ? 1 : rr, prem, pe, prem ? 4.5 : ''], pm = a => a.length < 2 ? [a] : a.flatMap((q, i) => pm(a.slice(0, i).concat(a.slice(i + 1))).map(y => [q].concat(y)));
            const ask = R => [...new Set(pm(R.map((_, i) => i)).map(o => { const h = Object.fromEntries(o.map(i => [KS[i], { tr: [], rt: [R[i]] }])), w = A.myWeek([F('10-1')], Y([]), JSON.parse(JSON.stringify(h)), today), e = O.expectLine(F('10-1'), Y([])['11710'], O.histOf(h, F('10-1')), today, false), id = Object.keys(w.hist)[0], fu = A.morningAsks({ list: [F('10-1')], hist: w.hist, today }); return JSON.stringify({ l: w.card.list, r: w.hist[id].rt, o: O.histOf(h, F('10-1')).rt, same: e.text === w.card.list[0], all: JSON.stringify([w.card, fu]) }); }))];
            for (const [nm, R, cmp] of [['같은 날 월세 40·41만 상충', [W('2026-12-25', 40, 310667), W('2026-12-25', 41, 310933)], 0], ['상충 + 더 이른 온전한 줄', [W('2026-12-25', 40, 310667), W('2026-12-25', 41, 310933), W('2026-12-23', 40, 310667)], 0], ['같은 날 한쪽만 월세 없음', [W('2026-12-25', 40, 310667), W('2026-12-25', '', '')], 0], ['더 늦은 온전한 줄', [W('2026-12-24', 40, 310667), W('2026-12-25', 41, 310933)], 1], ['같은 값 세 줄', [W('2026-12-23', 40, 310667), W('2026-12-24', 40, 310667), W('2026-12-25', 40, 310667)], 1], ['옛 모양(8칸) 줄이 더 늦음 · 증감률 같음', [W('2026-12-24', 40, 310667), W('2026-12-25', 40, 310667).slice(0, 8)], 1], ['옛 모양 줄이 더 늦음 · 증감률 다름', [W('2026-12-24', 40, 310667), W('2026-12-25', 40, 310667, 1, 7.3).slice(0, 8)], 0]]) {
              const r = ask(R), z = JSON.parse(r[0]); check('12차 반례(' + nm + '): 차례 무관 · 화면 = 관문 · ' + (cmp ? '환산 기준으로 3.6%' : '비교 보류'), r.length === 1 && z.same && JSON.stringify(z.r) === JSON.stringify(z.o) && /전월세 1건 · 최근 전세 32억 2,000만/.test(z.l[0]) && !/7\.3|5%를 넘어|종전 보증금과 비교/.test(z.all) && (cmp ? /환산 31억/.test(z.l[0]) : !/갱신 전|계약갱신요구권|3\.6/.test(z.all)), r.length > 1 ? r : z); } }
          /* 13차 반례: 더 늦거나 같은 날의 줄(길이 무관)에 적힌 신규/갱신·증감률·권리가 다르면 갱신 비교·권리·제안을 하지 않음. 덜 적힌 줄(모르는 칸)은 상충 아님 */
          { const KS = ['84', '84㎡'].map(b => '11710|잠실동|푸른마을|' + b + '|10-1'), A0 = d0 => [d0, '20261220', 322000, 0, 300000, '갱신', 3.6, 1, 40, 310667, 4.5], S8 = (d0, kd, up, rr) => [d0, '20261220', 322000, 0, 300000, kd, up, rr], E11 = (d0) => S8(d0, '신규', '', '').concat('', '', '');
            for (const [nm, a, b, cmp] of [['늦은 옛 줄이 신규', A0('2026-12-24'), S8('2026-12-25', '신규', '', ''), 0], ['같은 날 옛 줄이 신규', A0('2026-12-25'), S8('2026-12-25', '신규', '', ''), 0], ['늦은 온전한 줄이 신규', A0('2026-12-24'), E11('2026-12-25'), 0], ['같은 날 온전한 줄이 신규', A0('2026-12-25'), E11('2026-12-25'), 0], ['같은 날 옛 줄 증감률 7.3', A0('2026-12-25'), S8('2026-12-25', '갱신', 7.3, 1), 0], ['같은 날 옛 줄 권리 미사용', A0('2026-12-25'), S8('2026-12-25', '갱신', 3.6, 0), 0], ['더 이른 옛 줄이 신규', A0('2026-12-25'), S8('2026-12-24', '신규', '', ''), 1], ['같은 날 옛 줄 같은 값', A0('2026-12-25'), S8('2026-12-25', '갱신', 3.6, 1), 1], ['같은 날 옛 줄 권리 모름', A0('2026-12-25'), S8('2026-12-25', '갱신', 3.6, ''), 1], ['늦은 5칸 줄', A0('2026-12-24'), ['2026-12-25', '20261220', 322000, 0, 300000], 1]]) {
              const r = [...new Set([[a, b], [b, a]].map(R => { const h = { [KS[0]]: { tr: [], rt: [R[0]] }, [KS[1]]: { tr: [], rt: [R[1]] } }, w = A.myWeek([F('10-1')], Y([]), JSON.parse(JSON.stringify(h)), today), o = O.histOf(h, F('10-1')), e = O.expectLine(F('10-1'), Y([])['11710'], o, today, false), id = Object.keys(w.hist)[0]; return JSON.stringify({ l: w.card.list, r: w.hist[id].rt, o: o.rt, same: e.text === w.card.list[0], all: JSON.stringify([w.card, A.morningAsks({ list: [F('10-1')], hist: w.hist, today })]) }); }))], z = JSON.parse(r[0]);
              check('13차 반례(' + nm + '): 차례 무관 · 화면 = 관문 · ' + (cmp ? '환산 기준 비교 유지' : '비교·권리 보류'), r.length === 1 && z.same && JSON.stringify(z.r) === JSON.stringify(z.o) && /전월세 1건 · 최근 전세 32억 2,000만/.test(z.l[0]) && (cmp ? /환산 31억/.test(z.l[0]) && /계약갱신요구권 사용/.test(z.all) : !/갱신 전|계약갱신요구권|3\.6|7\.3|31억/.test(z.all)), r.length > 1 ? r : z); } }
          /* 14차 반례: 별칭 칸을 합친 뒤 오늘 공개자료가 같은 거래의 구분·권리·종전 월세를 정정 — 늦은 자료가 이기고, 같은 날 다르면 보류. 한 번 더·다음 날 다시 읽어도 같은 답 */
          { const KS = ['84', '84㎡'].map(b => '11710|잠실동|푸른마을|' + b + '|10-1'), A1 = ['2026-12-24', '20261220', 322000, 0, 300000, '갱신', 3.6, 1, 40, 310667, 4.5], B1 = ['2026-12-25', '20261220', 322000, 0, 300000, '갱신', 3.6, 1], base = { a: '푸른마을', d: '잠실동', j: '10-1', b: '84㎡대', dt: '20261220', dep: 322000, mo: 0, pre: 300000, ty: '갱신', up: 3.6, rr: 1, prem: 40, pe: 310667, cr: 4.5 };
            const Sx = (date, o) => { const z = Object.assign({}, base, o); Object.keys(z).forEach(q => { if (z[q] === undefined) delete z[q]; }); return { 11710: { g: '11710', date, trades: [], rents: [z] } }; }, NEW = { ty: '신규', up: undefined, rr: undefined, prem: undefined, pe: undefined, cr: undefined }, HOLD = z => !/갱신 전|계약갱신요구권|3\.6|3\.5|31억/.test(z);
            for (const [nm, date, o, want] of [['12/27 권리 미사용으로 정정', '2026-12-27', { rr: 0 }, z => /환산 31억/.test(z) && /미사용/.test(z) && !/계약갱신요구권 사용/.test(z)], ['같은 날 권리 상충', '2026-12-25', { rr: 0 }, HOLD], ['12/27 신규로 정정', '2026-12-27', NEW, HOLD], ['같은 날 신규', '2026-12-25', NEW, HOLD], ['12/27 종전 월세 41만', '2026-12-27', { prem: 41, pe: 310933 }, z => /41만/.test(z) && !/40만|310,?667/.test(z)], ['같은 날 종전 월세 41만', '2026-12-25', { prem: 41, pe: 310933 }, HOLD], ['12/27 같은 값', '2026-12-27', {}, z => /환산 31억/.test(z) && /계약갱신요구권 사용/.test(z)], ['같은 날 같은 값', '2026-12-25', {}, z => /환산 31억/.test(z) && /계약갱신요구권 사용/.test(z)]]) {
              const r = [...new Set([[A1, B1], [B1, A1]].map(R => { const h0 = { [KS[0]]: { tr: [], rt: [R[0]] }, [KS[1]]: { tr: [], rt: [R[1]] } }, S = Sx(date, o), out = []; let h = h0;
                for (const [Sq, dq] of [[S, date], [S, date], [Y([]), '2026-12-28']]) { const oh = O.histOf(h, F('10-1')), w = A.myWeek([F('10-1')], Sq, JSON.parse(JSON.stringify(h)), dq), e = O.expectLine(F('10-1'), Sq['11710'], oh, dq, false); out.push({ l: w.card.list[0], same: e.text === w.card.list[0], rr: e.ren.map(q => q.rr), all: JSON.stringify([w.card, A.morningAsks({ list: [F('10-1')], hist: w.hist, today: dq })]) }); h = w.hist; }
                return JSON.stringify(out); }))], z = JSON.parse(r[0]);
              check('14차 반례(' + nm + '): 키 순서 무관 · 다시 읽어도 같음 · 화면 = 관문', r.length === 1 && z.every(q => q.same && /전월세 1건 · 최근 전세 32억 2,000만/.test(q.l) && want(q.all)), r.length > 1 ? r : z); } }
          /* 15차 반례: 하루치 원자료 안에 같은 거래가 둘(값이 다름)·같은 날 새 스냅샷·다음 날 회복 — 자료 차례와 상관없이 같은 답, 화면 = 관문, 처음 본 날은 그대로 */
          { const r0 = { a: '푸른마을', d: '잠실동', j: '10-1', b: '84㎡대', dt: '20261220', dep: 322000, mo: 0, pre: 300000, ty: '갱신', up: 3.6, rr: 1, prem: 40, pe: 310667, cr: 4.5 }, nw = { a: '푸른마을', d: '잠실동', j: '10-1', b: '84㎡대', dt: '20261220', dep: 322000, mo: 0, pre: 300000, ty: '신규' }, Bx = (date, rents) => ({ 11710: { g: '11710', date, rents, trades: [] } }), HOLD = z => !/갱신 전|계약갱신요구권|3\.6|31억/.test(z), OK1 = z => /환산 31억 667만/.test(z) && /계약갱신요구권 사용/.test(z), OK0 = z => /미사용/.test(z) && !/계약갱신요구권 사용/.test(z);
            const go = steps => { let h = {}; const out = []; steps.forEach(([date, rents]) => { const S = Bx(date, rents), oh = O.histOf(h, F('10-1')), w = A.myWeek([F('10-1')], S, JSON.parse(JSON.stringify(h)), date), e = O.expectLine(F('10-1'), S['11710'], oh, date, false); out.push({ l: w.card.list[0], same: e.text === w.card.list[0], rr: e.ren.map(q => q.rr).join(), first: Object.values(w.hist)[0].rt[0][0], all: JSON.stringify([w.card, A.morningAsks({ list: [F('10-1')], hist: w.hist, today: date })]) }); h = JSON.parse(JSON.stringify(w.hist)); }); return out; };
            const D4 = '2026-12-24', D5 = '2026-12-25', D6 = '2026-12-26';
            for (const [nm, x] of [['권리', { ...r0, rr: 0 }], ['종전 월세', { ...r0, prem: 41, pe: 310933 }], ['신규', nw]]) {
              for (const [w1, pre] of [['기록 있음', [[D4, [r0]]]], ['기록 없음', []]]) for (const R of [[r0, x], [x, r0], [r0, x, r0]]) { const z = go(pre.concat([[D5, R], [D5, R], [D5, [r0]], [D6, [r0]]])), q = z.slice(-4); check(`15차 반례(${nm} · ${w1} · 자료 ${R.map(v => (v === r0 ? 'r' : 'x')).join('')}): 같은 날 보류, 다음 날 회복`, q.every(v => v.same && /전월세 1건/.test(v.l)) && q.slice(0, 3).every(v => HOLD(v.all) && !v.rr) && OK1(q[3].all) && q[3].rr === '1' && z.every(v => v.first === (pre.length ? D4 : D5)), z); }
              const c = go([[D4, [r0]], [D5, [r0]], [D5, [x]], [D5, [r0]]]); check(`15차 반례(${nm}): 같은 날 새 스냅샷이 다르면 보류`, c.every(v => v.same) && OK1(c[1].all) && HOLD(c[2].all) && HOLD(c[3].all), c); }
            const goT = steps => { let h = {}; const out = []; steps.forEach(([date, rents, today]) => { const S = Bx(date, rents), oh = O.histOf(h, F('10-1')), w = A.myWeek([F('10-1')], S, JSON.parse(JSON.stringify(h)), today), e = O.expectLine(F('10-1'), S['11710'], oh, today, false); out.push({ l: w.card.list[0], same: e.text === w.card.list[0], rt: Object.values(w.hist)[0].rt[0], all: JSON.stringify([w.card, A.morningAsks({ list: [F('10-1')], hist: w.hist, today })]) }); h = JSON.parse(JSON.stringify(w.hist)); }); return out; };
            for (const [nm, x] of [['신규', nw], ['권리', { ...r0, rr: 0 }], ['종전 월세', { ...r0, prem: 41, pe: 310933 }]]) for (const R of [[r0, x], [x, r0]]) { const z = goT([[D4, [r0], D4], [D5, R, D5], [D4, [r0], D5], [D4, [r0], D6], [D6, [r0], D6]]); check(`16차 반례(${nm} · ${R[0] === r0 ? 'rx' : 'xr'}): 오래된 캐시가 보류를 풀지 않음 · 새 자료면 회복`, z.every(v => v.same && v.rt[0] === D4 && /전월세 1건/.test(v.l)) && z.slice(1, 4).every(v => HOLD(v.all) && v.rt[7] === '' && v.rt[11] === D5) && OK1(z[4].all), z); }
            { const z = goT([[D5, [nw], D5], [D4, [r0], D5]]), y = goT([[D5, [{ ...r0, rr: undefined }], D5], [D4, [r0], D5]]); check('16차 반례: 신규로 확인한 뒤 옛 갱신 자료 · 권리 모름인데 옛 권리 자료 → 바뀌지 않음', z.every(v => v.same && HOLD(v.all)) && y.every(v => v.same && !/계약갱신요구권 사용/.test(v.all)), [z, y]); }
            /* 17차 반례: 구분이 안 적힌 자료가 사이에 와도 보류가 지워지지 않음(직렬화 저장 포함) · 엇갈린 날보다 늦은 자료면 회복 · 한 번도 엇갈리지 않은 줄은 같은 날 처음 분류 가능 */
            { const u = { ...nw, ty: undefined }, D7 = '2026-12-27'; for (const [nm, x] of [['신규', nw], ['권리', { ...r0, rr: 0 }], ['종전 월세', { ...r0, prem: 41, pe: 310933 }]]) for (const R of [[r0, x], [x, r0]]) {
                const z = goT([[D4, [r0], D4], [D5, R, D5], [D5, [u], D5], [D5, [r0], D5], [D5, [u, r0], D5], [D6, [u], D6], [D6, [r0], D6]]); check(`17차 반례(${nm} · ${R[0] === r0 ? 'rx' : 'xr'}): 구분 모르는 자료 뒤에도 보류 유지, 다음 날 회복`, z.every(v => v.same && v.rt[0] === D4 && /전월세 1건/.test(v.l)) && z.slice(1, 6).every(v => HOLD(v.all) && v.rt[12] === D5) && OK1(z[6].all) && !z[6].rt[12], z);
                const y = goT([[D5, R, D5], [D6, [u], D6], [D6, [x], D6], [D7, [r0], D7]]); check(`17차 반례(${nm} · ${R[0] === r0 ? 'rx' : 'xr'}): 늦은 자료가 하나면 그 값`, y.every(v => v.same) && HOLD(y[1].all) && !y[2].rt[12] && (nm === '신규' ? HOLD(y[2].all) : nm === '권리' ? OK0(y[2].all) : /41만/.test(y[2].all) && !/40만/.test(y[2].all)) && OK1(y[3].all), y); }
              const c = goT([[D5, [u], D5], [D5, [r0], D5], [D5, [u], D5], [D5, [u, r0], D5]]); check('17차 대조: 구분 모르던 줄은 같은 날 처음 분류됨', c.every(v => v.same && !v.rt[12]) && HOLD(c[0].all) && c.slice(1).every(v => OK1(v.all)), c); }
            { const K2 = ['84', '84㎡'].map(b => '11710|잠실동|푸른마을|' + b + '|10-1'), a8 = [D5, '20261220', 322000, 0, 300000, '갱신', 3.6, 1], b8 = [D5, '20261220', 322000, 0, 300000, '신규', '', '']; for (const [p1, p2] of [[a8, b8], [b8, a8]]) { const h = { [K2[0]]: { tr: [], rt: [p1] }, [K2[1]]: { tr: [], rt: [p2] } }, S = Bx(D5, [r0]), w = A.myWeek([F('10-1')], S, JSON.parse(JSON.stringify(h)), D5), e = O.expectLine(F('10-1'), S['11710'], O.histOf(h, F('10-1')), D5, false); check('16차 반례: 옛 짧은 줄끼리 엇갈린 날 같은 날 자료가 와도 보류', e.text === w.card.list[0] && HOLD(JSON.stringify([w.card, A.morningAsks({ list: [F('10-1')], hist: w.hist, today: D5 })])), [w.card.list, e.text]); } }
            const n1 = go([[D4, [r0]], [D5, [r0, { ...r0 }]], [D6, [{ ...r0, rr: 0 }]], ['2026-12-28', []]]); check('15차 대조: 같은 값 중복은 그대로, 다음 날 정정은 새 값', n1.every(v => v.same && v.first === D4) && OK1(n1[1].all) && OK0(n1[2].all) && OK0(n1[3].all), n1); }
          const two2 = see(x, Y([]), two(Lg('2026-12-23'), ['2026-12-24', '20261221', 140000, 0, 135000, '갱신', 3.7, 1, '', '', ''])); check('대조: 서로 다른 거래는 2건', two2.same && /전월세 2건/.test(two2.l), two2); }
        const dup = { ...legacy(A.myWeek([{ ...F('10-1'), band: K }], Y0([a1]), {}, day).hist, K), ...legacy(A.myWeek([{ ...F('10-1'), band: K }], Y0([a1]), {}, day).hist, V) }, zz = see({ ...F('10-1'), band: K }, Y([]), dup); check('9차 반례: 옛 칸 둘에 같은 거래가 있으면 한 번만 셈', zz.same && /전월세 1건/.test(zz.l) && Object.keys(zz.h).length === 1, [zz, Object.keys(dup)]); }
      check('7차 반례: 저장 평형 글자만 다른 같은 단지는 한 줄', A.djList([{ ...F('10-1'), band: '84' }, F('10-1')]).length === 1 && O.listOf({ watch: [{ ...F('10-1'), band: '84' }, F('10-1')] }).length === 1);
      const N = "루원시티SKLeaders", q1 = { ...d, apt: N, own: 1 }, w2 = [{ ...F('10-1'), apt: N + "'" }, { ...F('20-1'), apt: N + "'", band: '59㎡대' }], XQ = S([], [{ ...r1, a: N + "'" }]), L = A.djList([q1].concat(w2)), OL = O.listOf({ consent: 'on', myhome: [{ ...d, apt: N }], watch: w2 }), W = A.myWeek(L, XQ, {}, today), E = O.groupLines(OL.map(x => Object.assign(O.expectLine(x, XQ['11710'], null, today, O.twinOf(x, OL)), { d: x }))).map(x => x.text);
      const al = A.proactive({ today, now: Date.parse(today + 'T09:00:00+09:00'), homes: [{ ...d, apt: N }], watch: w2, briefs: XQ }).filter(m => /루원시티/.test(m.head));
      check('7차 반례: 이름 따옴표만 달라도 같은 단지로 보고 내 집은 확인 중 · 알림은 주소 분명한 한 곳만', L.filter(x => x.amb).length === 1 && OL.filter(x => x.amb).length === 1 && W.card.list.join('|') === E.join('|') && W.card.list.filter(x => /13억 5,000만/.test(x)).length === 1 && al.length === 1, [W.card.list, E, al.map(m => m.head)]); }
    check('대조: 내 집과 맞는 관심 단지가 하나뿐이면 한 줄(내 집)', A.djList([own, F('10-1')]).length === 1 && !!A.djList([own, F('10-1')])[0].own && O.listOf({ consent: 'on', myhome: [d], watch: [F('10-1')] }).length === 1);
    check('여러 차례로 섞어도 같은 결과(동·지번 일부만 적은 5개, 120가지)', (() => { const it = [d, F('10-1'), { ...d, dong: '' }, { ...d, dong: '신천동', jibun: '10-1' }, { ...d, dong: '', jibun: '20-1' }], pm = a => a.length < 2 ? [a] : a.flatMap((x, i) => pm(a.slice(0, i).concat(a.slice(i + 1))).map(y => [x].concat(y))), ks = f => new Set(pm(it).map(a => f(a).map(x => [x.dong, x.jibun || '', !!x.amb].join()).sort().join('/'))); const a = ks(x => A.djList(x)), o = ks(x => O.listOf({ watch: x })); return a.size === 1 && o.size === 1 && [...a][0] === [...o][0] || console.log([...a], [...o]); })());
  }
  S3['11710'].rents.pop(); q = run([D('')]); check('지번을 몰라도 그 이름이 한 곳뿐이면 그대로 표시', q.same && /13억 5,000만 원/.test(q.w.card.list[0]), q.w.card.list); }
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 부분 건너뜀'); console.log(`owner-gate-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0); }
  const br = await pw.chromium.launch(), pg = await br.newPage({ viewport: { width: 412, height: 900 } });
  const html = CSS + '<div id="chat"><div class="gb bot om" style="white-space:pre-line;max-width:100%"><div class="omdj"><b class="omdj-h">내 단지 시세 변화</b><ul>' + R(W, []) + '</ul></div></div></div>';
  const read = async (h, mut) => { await pg.setContent(h); if (mut) await pg.evaluate(mut); return pg.evaluate(LR => { const f = new Function('return ' + LR)(); return Array.from(document.querySelectorAll('.omdj li')).map(f); }, O.liRead.toString()); };
  let v = await read(html); const v0 = v;
  check('정상: 보이는 글자로 읽은 줄 = 기대 줄(2/2)', v.length === 2 && v.every((x, k) => O.compareLine(exp[k], x.t).ok), v);
  check('정상: data-line = 보이는 글자', v.every(x => x.dl === x.t), v);
  check('정상: 거래 줄 링크 1 · 묶음 줄 링크 4(이름마다)', v[0].links === 1 && v[1].links === 4, v.map(x => x.links));
  check('묶음 줄: 접힌 제목 "나머지 관심 단지 4곳 · 새 거래 소식 없음"이 보이고 기대와 같음', v[1].sum === exp[1].sum && v[1].sum === '나머지 관심 단지 4곳 · 새 거래 소식 없음' && v[1].sumVis, v[1]);
  check('카드: 큰 가격·비교 기준 글자를 써도 관문이 읽는 줄은 계산된 줄 그대로', v[0].t === W.list[0], v[0]);
  /* 12/29 ChatGPT #908: 평형 앞에 CSS 로 '전용 '이 한 번 더 붙던 것 — 실제 CSS 로 그려 눈에 보이는 글자 전체를 기대 줄과 대조(공급면적 확인 3 · 미확인 2) */
  { const T = require('../assets/trade-list.js'), sup = { u: { '잠실동|22|QA아파트': [[84.99, 109.34], [59.96, 82.64], [114.5, 158.68]] } }, day = today.replace(/-/g, ''); T.setSupply('11711', sup); O.setSupply('11711', sup);
    for (const [apt, j, b, w] of [['QA아파트', '22', '84㎡대', '33평형(전용 84㎡대)'], ['QA아파트', '22', '59㎡대', '25평형(전용 59㎡대)'], ['QA아파트', '22', '114㎡대', '48평형(전용 114㎡대)'], ['미확인단지', '23', '84㎡대', '전용 84㎡대'], ['QA아파트', '', '84㎡대', '전용 84㎡대']]) {
      const d = { code: '11711', dong: '잠실동', apt, band: b, jibun: j }, S9 = { '11711': { g: '11711', date: today, trades: [{ j: j || '22', a: apt, b, d: '잠실동', dt: '20261227', p: 300000, f: 7 }], rents: [] } }, c = A.myWeek([d], S9, {}, today).card, e = O.groupLines([Object.assign(O.expectLine(d, S9['11711'], null, today, false), { d })]);
      const h9 = CSS + '<div id="chat"><div class="gb bot om"><div class="omdj"><ul>' + R(c, []) + '</ul></div></div></div>'; let x = await read(h9);
      check(`화면 평형 글자: ${apt} ${j || '지번 모름'} ${b} → ${w}`, O.compareLine(e[0], x[0].t).ok && x[0].t.indexOf(apt + ' ' + w + ' ·') === 0, x[0]);
      x = await read(h9 + '<style>.gb.om .omdj .mdc-b::before{content:"전용 "}</style>'); check(`오류 주입 — CSS 로 '전용 '을 더 붙임(${b}·${w}): 관문 실패`, !O.compareLine(e[0], x[0].t).ok, x[0]); } }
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
  v = await read(html.replace(/<a class="omdj-na"[^>]*>(리센츠 전용 59㎡대)<\/a>/, '$1'));
  check('오류 주입 — 묶음 줄 단지 링크 하나 빠짐: 링크 수로 잡힘', v[1].links === 3, v[1]);
  v = await read(html.replace('>리센츠 전용 59㎡대</a>', '>리센츠</a>'));
  check('오류 주입 — 묶음 줄 평형 빠짐: 관문 실패', !O.compareLine(exp[1], v[1].t).ok, v[1]);
  /* 차단 2 반례: 보이는 글자·data-line 은 그대로, 링크 대상만 틀림 → 링크 대조가 잡아야 함 */
  check('정상: 링크 대상 대조 통과(거래 줄·묶음 줄)', !CL(exp[0], v0[0].hrefs).length && !CL(exp[1], v0[1].hrefs).length, v0.map(x => x.hrefs));
  v = await read(html.replace(/(<a class="omdj-a" href=")[^"]*"/, '$1/mine/?d=99999&b=59"'));
  check('오류 주입 — 거래 줄 링크 d=99999&b=59(글자 그대로): 관문 실패', O.compareLine(exp[0], v[0].t).ok && CL(exp[0], v[0].hrefs).length > 0, CL(exp[0], v[0].hrefs));
  v = await read(html.replace(/(<a class="omdj-na" href="[^"]*?)59%E3%8E%A1%EB%8C%80/, '$184%E3%8E%A1%EB%8C%80'));
  check('오류 주입 — 묶음 줄 리센츠 59㎡ 링크가 84㎡대를 엶: 관문 실패', CL(exp[1], v[1].hrefs).some(f => /평형/.test(f)), CL(exp[1], v[1].hrefs));
  { const hs = v0[1].hrefs.slice(); [hs[2], hs[3]] = [hs[3], hs[2]];
    check('오류 주입 — 같은 이름 다른 동(정자동·창전동) 링크 서로 바뀜: 관문 실패', CL(exp[1], hs).filter(f => /다른 단지/.test(f)).length === 2, CL(exp[1], hs)); }
  check('오류 주입 — 묶음 줄 링크 하나 빠짐: 링크 대조 실패', CL(exp[1], v0[1].hrefs.slice(0, 3)).length > 0);
  check('오류 주입 — 단지 정보가 아닌 주소: 관문 실패', CL(exp[0], ['/map/?d=x']).length > 0);
  /* 12/28 독립 QA #908: 갱신 보조 줄 — 금액 두 개뿐 아니라 차액·비율·방향·갱신요구권·건수까지, 그리고 5곳 모두 */
  { const mk = (n, o) => ({ j: '7-1', a: '가상' + n + '단지', b: '84㎡대', d: '시험동', dt: '2026122' + (n % 7), dep: 100000 + n * 5000, mo: 0, ty: '갱신', pre: 100000, up: n * 5, ...o });
    const run = async (L5, rents, mut) => { const S5 = { '11710': { g: '11710', date: today, trades: [], rents } }, w = A.myWeek(L5, S5, {}, today).card;
      const x = O.groupLines(L5.map(d => Object.assign(O.expectLine(d, S5['11710'], null, today, false), { d }))), r = await read(CSS + '<div class="gb bot om"><div class="omdj"><ul>' + R(w) + '</ul></div></div>', mut);
      return { x, r, f: x.map((e, i) => e.state === 'rows' ? O.checkAux(e, r[i].aux) : []) }; };
    const D = n => ({ code: '11710', dong: '시험동', apt: '가상' + n + '단지', band: '84㎡대' }), one = [D(1)], base = mk(1, { pre: 129000, dep: 135000, up: 4.7, rr: 1 });
    let q = await run(one, [base]); check('갱신 보조 줄 정상(차액 6,000만·4.7%·갱신요구권 사용)', !q.f[0].length && /6,000만 \(4\.7%\)/.test(q.r[0].aux[0].t) && /계약갱신요구권 사용/.test(q.r[0].aux[0].t), q);
    q = await run(one, [base], () => { document.querySelector('.mdc-aux em').textContent = '9,000만 (9.9%)'; }); check('오류 주입 — 차액·비율만 9,000만(9.9%): 관문 실패', q.f[0].length > 0);
    q = await run(one, [base], () => { document.querySelector('.mdc-aux em').textContent = '6,000만 (47%)'; }); check('오류 주입 — 비율만 47%: 관문 실패', q.f[0].length > 0);
    q = await run(one, [base], () => { const e = document.querySelector('.mdc-aux small'); e.textContent = e.textContent.replace('계약갱신요구권 사용', '계약갱신요구권 미사용(합의 재계약)'); }); check('오류 주입 — 갱신요구권 미사용으로 바뀜: 관문 실패', q.f[0].length > 0);
    q = await run(one, [base], () => { document.querySelector('.mdc-aux em').className = 'dn'; }); check('오류 주입 — 오름을 내림 표시로: 관문 실패', q.f[0].length > 0);
    q = await run(one, [base], () => { document.querySelector('.mdc-aux').remove(); }); check('오류 주입 — 갱신 줄이 빠짐: 관문 실패', q.f[0].length > 0);
    q = await run(one, [base], () => { document.querySelector('.mdc-aux small').style.display = 'none'; }); check('오류 주입 — 근거 글 숨김: 관문 실패', q.f[0].length > 0);
    for (const [n, o] of [['미사용', { rr: 0 }], ['요구권 미기재 5% 안', { rr: undefined }], ['미기재 5% 초과', { rr: undefined, dep: 150000, up: 16.3 }], ['사용 신고인데 5% 초과', { rr: 1, dep: 150000, up: 16.3 }], ['종전 반전세 환산', { rr: 1, pre: 95900, prem: 40, pe: 106567, cr: 4.5, dep: 110000, up: 3.2 }]]) { q = await run(one, [Object.assign({}, base, o)]); check('정상 — ' + n, q.r[0].aux.length === 1 && !q.f[0].length, q); }
    q = await run(one, [Object.assign({}, base, { dep: 120000, up: -7 })]); check('내린 갱신은 보조 줄 없음(기본 줄의 갱신 전 값으로 표시)·관문 통과', q.r[0].aux.length === 0 && !q.f[0].length, q);
    q = await run(one, [base, Object.assign({}, base, { dt: '20261227', dep: 150000, up: 16.3, rr: 0 })]); check('갱신 2건: 최근 계약 + 건수 근거', !q.f[0].length && /이번 주 갱신 2건 중 5% 넘은 계약 1건/.test(q.r[0].aux[0].t), q);
    q = await run([1, 2, 3, 4, 5].map(D), [1, 2, 3, 4, 5].map(n => mk(n))); check('5단지 모두 갱신 → 보조 줄 5개(제안 3개 제한과 무관)', q.r.length === 5 && q.r.every(x => x.aux.length === 1) && q.f.every(f => !f.length), q.r.map(x => x.aux)); }
  await br.close();
  console.log(`owner-gate-dom: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
