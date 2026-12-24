/* 알림 메시지 정리(대표 12/7 14:01·14:03): 인사 위 알림 말풍선 → 인사 아래 묶음, 같은 소식 하나로, 숫자 없는 '한 줄' 알림 숨김,
   평일 '주말에' → '주말·오늘', 예전 판이 다 펼친 아침 소식은 3개 + '더 보기', 알림 클릭은 진짜 새로 불러오기(sw n=). node tools/asst-notif-tidy-test.js */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const h = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const cut = (a, b) => h.slice(h.indexOf(a), h.indexOf(b));
const wkSrc = cut('  function wkWord(', '  var ASKQ ='), tidySrc = cut('  function tidyToday(', '  function addInbox(');
const dk = t => new Date(+t + 9 * 3600e3).toISOString().slice(0, 10);
const TODAY = '2026-12-07', t0 = Date.parse('2026-12-07T05:00:00Z');   // 월요일 14:00 KST
// 정상 자료가 도착한 뒤의 정리 동작을 검사한다. 화면에서 쓰는 검증 함수까지 함께 가져온다.
const gateSrc = cut('  var morningGate =', '  function updateTodayTalk(');
const readySrc = "\nmorningGate.ready = marketReady({date:TODAY}, {date:TODAY, mode:'normal'}, {date:TODAY, status:'ok'}, TODAY);\n";
const todaySrc = cut('  function todayEntries(', '  function updateTodayTalk(') + readySrc;
function run(L, BASE) {
  const C = { log: () => L, sortByTime() { L.sort((a, b) => a.at - b.at); }, repaint() { C.rp = (C.rp || 0) + 1; }, push(rows) { rows.forEach(r => L.push(r)); } };
  const f = new Function('CHAT', 'TODAY', 'dk', 'A', 'BASE', 'mineAsks', wkSrc + '\n' + gateSrc + readySrc + tidySrc + '\nreturn { tidyToday, wkWord };')(C, TODAY, dk, require('../assets/assistant-core.js'), BASE || null, () => [['~엘스 비교', '엘스 vs 리센츠 비교'], ['~엘스 세금', '엘스 지금 팔면 세금은?']]);
  return { r: f.tidyToday(), f, C };
}
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// ① 아침 알림 '송파구 오늘의 한 줄'(숫자 없음)이 오후 첫인사보다 위 → 숨김. 다른 알림(숫자 있음)은 인사 아래·질문 앞으로
let L = [
  { who: 'bot', push: 1, id: 'p:today-11710@2026-12-07', at: t0 - 4 * 3600e3, am: { kind: 'today', head: '송파구 오늘의 한 줄', short: '송파구 오늘의 한 줄', num: '', nums: [] } },
  { who: 'bot', push: 1, id: 'p:hot-zz', at: t0 - 3 * 3600e3, am: { kind: 'hot', head: '금리 동결', short: '금리 동결', num: '2.50%' } },
  { who: 'bot', hello: 1, v: 2, n: 3, id: 'hello@' + TODAY, t: '좋은 오후예요 주말에 눈여겨볼 소식 3가지 골라 왔어요', at: t0 },
  { who: 'bot', id: 'p:a', at: t0 + 1, am: { kind: 'hot', head: '서울 집값, 95주 만에 하락 전환', short: '서울 집값, 95주 만에 하락 전환' } },
  { who: 'bot', id: 'p:b', at: t0 + 2, am: { kind: 'deal', head: 'B', short: 'B', num: '1억' } },
  { who: 'bot', id: 'q@x', qrow: [['a', 'b']], at: t0 + 3 },
  { who: 'bot', push: 1, id: 'p:hot:서울 집값@2026-12-07', at: t0 + 9e5, am: { kind: 'hot', head: '서울 집값, 95주 만에 하락 전환', short: '서울 집값, 95주 만에 하락 전환' } }
];
let R = run(L);
ok(R.r && R.C.rp === 1, '바뀌면 다시 그림');
ok(L.find(r => r.id === 'p:today-11710@2026-12-07').gone === 1, '숫자 없는 한 줄 알림 숨김');
ok(L.find(r => r.id === 'p:hot:서울 집값@2026-12-07').gone === 1, '같은 제목 알림은 하나로');
const order = L.filter(r => !r.gone).map(r => r.id);
ok(order.indexOf('hello@' + TODAY) === 0 && order.indexOf('p:hot-zz') > 0 && L.find(r => r.id === 'q@x').gone === 1, '알림 소식은 인사 아래 한 묶음: ' + order.join(' '));
ok(/주말·오늘 눈여겨볼/.test(L.find(r => r.hello).t), '월요일 오후 인사 주말·오늘');
ok(R.f.wkWord(Date.parse('2026-12-06T03:00:00Z')) === '주말에', '일요일은 주말에');
ok(run(L).r === false, '두 번째엔 바꿀 것 없음');
// ⑤ 예전 판이 7개를 다 펼쳐 저장 → 3개 + 더 보기 1개
L = [{ who: 'bot', hello: 1, v: 2, n: 7, id: 'hello@' + TODAY, t: '좋은 아침이에요 오늘 눈여겨볼 소식 7가지 골라 왔어요', at: t0 }]
  .concat([1, 2, 3, 4, 5, 6, 7].map(i => ({ who: 'bot', id: 'p:k' + i, at: t0 + i, am: { kind: 'hot', head: '아파트 소식 H' + i, short: '아파트 소식 H' + i } })));
run(L);
const vis = L.filter(r => !r.gone && (r.am || r.more));
ok(/소식 3가지 골라 왔어요 · 더 보기 4$/.test(L.find(r => r.hello).t), '첫인사 숫자 = 보이는 3 · 더 보기 4: ' + L.find(r => r.hello).t);
ok(vis.length === 4 && vis[3].more && vis[3].more.length === 4 && vis[3].ids.length === 4, '3개 + 소식 4개 더 보기');
const L5 = L;
// 같은 이야기 다른 기사('3만4천건'·'3.4만건', 같은 지역) → 하나
L = [{ who: 'bot', hello: 1, v: 2, n: 2, id: 'hello@' + TODAY, t: '좋은 오후예요 오늘 눈여겨볼 소식 2가지 골라 왔어요', at: t0 },
  { who: 'bot', id: 'p:s1', at: t0 + 1, am: { kind: 'hot', head: '서울 아파트 전세 갱신분 3만4천건', short: 'x', num: '3만4천건' } },
  { who: 'bot', id: 'p:s2', at: t0 + 2, am: { kind: 'hot', head: '서울 전세 갱신 3.4만건', short: 'y', num: '3.4만건' } }];
run(L);
ok(L.find(r => r.id === 'p:s2').gone === 1 && !L.find(r => r.id === 'p:s1').gone && /소식 1가지 골라 왔어요$/.test(L[0].t), '같은 이야기 하나로: ' + L.find(r => r.hello).t);
// 관심 단지 있음: ① 자체 분석 ② 비슷한 가격대 ③ 세금 → 더 보기(이슈·지난주) → 질문(관심 단지 기준), 나중에 온 소식도 묶음 안으로
const mk = () => [{ who: 'bot', hello: 1, v: 2, n: 3, id: 'hello@' + TODAY, t: '좋은 오후예요 주말·오늘 눈여겨볼 소식 3가지 골라 왔어요', at: t0 },
  { who: 'bot', id: 'p:hot1', at: t0 + 1, am: { kind: 'hot', head: '서울 집값, 95주 만에 하락 전환', short: '서울 집값', tag: '서울' } },
  { who: 'bot', id: 'p:hot2', at: t0 + 2, am: { kind: 'hot', head: '경기 전세 33%', short: '경기 전세', num: '33%', tag: '경기' } },
  { who: 'bot', id: 'p:wk', at: t0 + 3, am: { kind: 'deal', ty: 'wk', head: '지난주', short: '지난주 많이 움직인 지역', num: '+2.38%' } },
  { who: 'bot', id: 'q@old', qrow: [['a', 'b']], qt: 'x', at: t0 + 50 },
  { who: 'bot', id: 'p:own', at: t0 + 9e5, am: { kind: 'insight', head: '송파구 실제 거래 비교', short: '송파구 실제 거래 비교', num: '−0.7%', tag: '자체 분석' } },
  { who: 'bot', id: 'p:sim', at: t0 + 9e5 + 1, am: { kind: 'deal', ty: 'sim', apt: '리센츠', head: '비슷한 값', short: '엘스와 비슷한 값', num: '28억' } },
  { who: 'bot', id: 'p:tax', at: t0 + 9e5 + 2, am: { kind: 'tax', apt: '잠실엘스', head: '잠실엘스 종부세', short: '엘스 종부세(1주택)', num: '약 512만 원' } },
  { who: 'bot', id: 'q@new', qrow: [['c', 'd']], qt: 'x', at: t0 + 9e5 + 50 }];
L = mk(); run(L, { apt: '잠실엘스' });
let V = L.filter(r => !r.gone).sort((a, b) => a.at - b.at);
ok(V.map(r => r.id).slice(0, 4).join(',') === 'hello@' + TODAY + ',p:own,p:sim,p:tax', '관심 단지: 자체 분석·비슷한 가격대·세금 먼저: ' + V.map(r => r.id).join(','));
ok(V[4].more && V[4].ids.join(',') === 'p:hot1,p:hot2,p:wk' && V[5].qrow && /엘스/.test(V[5].qrow[0][1]) && V.length === 6, '더 보기 3 → 질문(관심 단지 기준) 하나로 끝');
ok(/소식 3가지 골라 왔어요 · 더 보기 3$/.test(V[0].t), '첫인사 3 · 더 보기 3');
const te0 = new Function('dk', 'TODAY', todaySrc + '\nreturn todayEntries;')(dk, TODAY);
ok(te0(L, TODAY).count === 6, '오늘 톡 6 = 3 + 더 보기 3');
ok(run(L, { apt: '잠실엘스' }).r === false, '다시 돌려도 그대로');
L = mk(); run(L, null);
V = L.filter(r => !r.gone).sort((a, b) => a.at - b.at);
ok(V.map(r => r.id).slice(1, 4).join(',') === 'p:hot1,p:own,p:wk', '관심 단지 없음: 1위 이슈·자체 분석·지난주: ' + V.map(r => r.id).join(','));
// 오늘 톡 수: 숨긴 줄 빼고 같은 제목은 한 번
const te = new Function('dk', 'TODAY', todaySrc + '\nreturn todayEntries;')(dk, TODAY);
ok(te(L5, TODAY).count === 7, '오늘 톡 7개(숨긴 줄 중복 없이)');
// 서비스 워커: 알림 클릭은 n=시각을 붙여 진짜 새로 불러오기
ok(/searchParams\.set\('n'/.test(sw) && /function asstOpen\(/.test(sw) && /e\.waitUntil\(asstOpen\(/.test(sw), 'sw asstOpen n=');
ok(+(/name="jdj-asst-v" content="(\d+)"/.exec(h) || [])[1] >= 6 && /visibilitychange/.test(h), '오래 둔 탭 새 판 확인');
const AC = require('../assets/assistant-core.js');
ok(AC.sdTag('경기도 “아파트 전세 매물 1년 새 33% 감소') === '경기' && AC.sdTag('서울 집값, 95주 만에') === '서울' && AC.sdTag('전세 갱신 늘어') === '', '꼬리표는 지역 이름만');
ok(!/'다른 지역'\)/.test(fs.readFileSync(path.join(__dirname, '../assets/assistant-core.js'), 'utf8')), '다른 지역 꼬리표 없음');
console.log('asst-notif-tidy: ' + n + ' checks passed');
