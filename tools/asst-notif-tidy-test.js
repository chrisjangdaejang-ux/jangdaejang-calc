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
function run(L) {
  const C = { log: () => L, sortByTime() { L.sort((a, b) => a.at - b.at); }, repaint() { C.rp = (C.rp || 0) + 1; }, push(rows) { rows.forEach(r => L.push(r)); } };
  const f = new Function('CHAT', 'TODAY', 'dk', 'A', wkSrc + '\n' + tidySrc + '\nreturn { tidyToday, wkWord };')(C, TODAY, dk, require('../assets/assistant-core.js'));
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
ok(order.indexOf('hello@' + TODAY) < order.indexOf('p:hot-zz') && order.indexOf('p:hot-zz') < order.indexOf('q@x'), '알림 소식은 인사 아래·질문 앞: ' + order.join(' '));
ok(/주말·오늘 눈여겨볼/.test(L.find(r => r.hello).t), '월요일 오후 인사 주말·오늘');
ok(R.f.wkWord(Date.parse('2026-12-06T03:00:00Z')) === '주말에', '일요일은 주말에');
ok(run(L).r === false, '두 번째엔 바꿀 것 없음');
// ⑤ 예전 판이 7개를 다 펼쳐 저장 → 3개 + 더 보기 1개
L = [{ who: 'bot', hello: 1, v: 2, n: 7, id: 'hello@' + TODAY, t: '좋은 아침이에요 오늘 눈여겨볼 소식 7가지 골라 왔어요', at: t0 }]
  .concat([1, 2, 3, 4, 5, 6, 7].map(i => ({ who: 'bot', id: 'p:k' + i, at: t0 + i, am: { kind: 'hot', head: 'H' + i, short: 'H' + i } })));
run(L);
const vis = L.filter(r => !r.gone && (r.am || r.more));
ok(/소식 3가지 골라 왔어요 · 더 보기 4$/.test(L.find(r => r.hello).t), '첫인사 숫자 = 보이는 3 · 더 보기 4: ' + L.find(r => r.hello).t);
ok(vis.length === 4 && vis[3].more && vis[3].more.length === 4 && vis[3].ids.length === 4, '3개 + 소식 4개 더 보기');
const L5 = L;
// 같은 이야기 다른 기사('3만4천건'·'3.4만건', 같은 지역) → 하나
L = [{ who: 'bot', hello: 1, v: 2, n: 2, id: 'hello@' + TODAY, t: '좋은 오후예요 오늘 눈여겨볼 소식 2가지 골라 왔어요', at: t0 },
  { who: 'bot', id: 'p:s1', at: t0 + 1, am: { kind: 'hot', head: '서울 아파트 전세 갱신분 3만4천건', short: 'x', num: '3만4천건' } },
  { who: 'bot', id: 'p:s2', at: t0 + 2, am: { kind: 'hot', head: '서울 전세 갱신 3.4만건', short: 'y', num: '3.4만건' } }];
{ const C = { log: () => L, sortByTime() {}, repaint() {}, push(rows) { rows.forEach(r => L.push(r)); } };
  new Function('CHAT', 'TODAY', 'dk', 'A', wkSrc + '\n' + tidySrc + '\nreturn tidyToday;')(C, TODAY, dk, require('../assets/assistant-core.js'))(); }
ok(L[2].gone === 1 && !L[1].gone && /소식 1가지 골라 왔어요$/.test(L[0].t), '같은 이야기 하나로: ' + L[0].t);
// 오늘 톡 수: 숨긴 줄 빼고 같은 제목은 한 번
const teSrc = cut('  function todayEntries(', '  function updateTodayTalk(');
const te = new Function('dk', teSrc + '\nreturn todayEntries;')(dk);
ok(te(L5, TODAY).count === 7, '오늘 톡 7개(숨긴 줄 중복 없이)');
// 서비스 워커: 알림 클릭은 n=시각을 붙여 진짜 새로 불러오기
ok(/searchParams\.set\('n'/.test(sw) && /function asstOpen\(/.test(sw) && /e\.waitUntil\(asstOpen\(/.test(sw), 'sw asstOpen n=');
ok(/name="jdj-asst-v" content="3"/.test(h) && /visibilitychange/.test(h), '오래 둔 탭 새 판 확인');
const AC = require('../assets/assistant-core.js');
ok(AC.sdTag('경기도 “아파트 전세 매물 1년 새 33% 감소') === '경기' && AC.sdTag('서울 집값, 95주 만에') === '서울' && AC.sdTag('전세 갱신 늘어') === '', '꼬리표는 지역 이름만');
ok(!/'다른 지역'\)/.test(fs.readFileSync(path.join(__dirname, '../assets/assistant-core.js'), 'utf8')), '다른 지역 꼬리표 없음');
console.log('asst-notif-tidy: ' + n + ' checks passed');
