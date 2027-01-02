/* 대화 순서(대표 12/20 09:42 'PC 에서 질문을 하니 질문이 맨 위로 올라가고 오늘 온 뉴스 소식이 중간에 끼어 있네') — 실행: node tools/asst-order-test.js
   원인: 길잡이가 보낸 질문 줄(meM)에 시각(at)이 없고 저장할 때 붙음 → 답을 기다리는 사이 늦게 온 아침 원고(omApply)가 시간순 정렬(sortByTime)을 하면
   시각 0 인 질문이 오늘 맨 위로, 원고가 질문과 답 사이에 끼었음. 규칙: 실제 시간순 · 질문 바로 아래 그 답 · 쓰는 중 표시는 맨 아래 */
const fs = require('fs'), path = require('path');
const G = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, JSON.stringify(got)); } };
check('보낸 질문 줄에 바로 시각·번호', /meM = \{ who: 'me', t: qlabel \|\| t, id: uid\(\), at: Date\.now\(\) \}/.test(G));
const src = (/sortByTime\(\) \{([\s\S]*?)save\(\); \} \};/.exec(G) || [])[1];
check('sortByTime 원문 찾음', !!src);
const sortBy = LOG => { new Function('LOG', src)(LOG); return LOG; };
const ids = L => L.map(m => m.id).join(',');
const T = 1000;
// 예전 기록(시각 있음) · 질문(시각 없음 — 예전 판이 남긴 줄) · 쓰는 중 표시 · 늦게 온 원고(시각 = 지금)
let L = [{ id: 'y1', at: T }, { id: 'q', who: 'me' }, { id: 'typ', typing: 1 }, { id: 'om', at: T + 50 }];
const same = L; sortBy(L);
check('시각 없는 질문은 앞 줄 시각을 이어받아 제자리(맨 위로 안 감) · 쓰는 중 표시는 맨 아래', ids(L) === 'y1,q,om,typ', ids(L));
check('같은 배열을 제자리에서 정렬(다른 곳이 쥔 참조 유지)', L === same);
L = [{ id: 'om', at: T + 10 }, { id: 'q', who: 'me', at: T + 20 }, { id: 'a', at: T + 30 }]; sortBy(L);
check('원고 → 질문 → 답(실제 시간순)', ids(L) === 'om,q,a', ids(L));
L = [{ id: 'q', who: 'me', at: T + 20 }, { id: 'a', at: T + 30 }, { id: 'om', at: T + 25 }]; sortBy(L);
check('늦게 온 원고가 질문과 답 사이 시각이면 omApply 가 질문 앞 시각을 줌(아래 화면 규칙) — 정렬 자체는 시각대로', ids(L) === 'q,om,a', ids(L));
L = [{ id: 'a1', at: T }, { id: 'a2', at: T }, { id: 'a3', at: T }]; sortBy(L);
check('같은 시각은 원래 순서', ids(L) === 'a1,a2,a3', ids(L));
const P = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
check('화면: 늦게 온 원고는 오늘 첫 질문보다 앞 시각(omApply · dyApply)', (P.match(/if \(me0 && me0 <= at\) at = me0 - 1;/g) || []).length >= 2);
check('화면: 소식 더 보기 줄도 원고 바로 뒤 시각 → 시간순 정렬(오늘 질문·답 뒤로 밀리지 않게)', /at: \+om\.at \+ 0\.5 \}\], true\); if \(CHAT\.sortByTime\) \{ CHAT\.sortByTime\(\); CHAT\.repaint\(true\); \}/.test(P));
/* 1/1 실제 화면 시험 C10 '신사동 상가 시세' — 질문 뒤에 원고가 오면 '소식 6개 더 보기'가 질문과 답 사이에 끼던 것: 화면의 시각 계산식을 그대로 꺼내 정렬 */
{ const omAt = new Function('me0', 'at', (/if \(me0 && me0 <= at\) at = me0 - 1;/.exec(P) || [''])[0] + ' return at;'), mrAt = new Function('om', 'return ' + ((/id: 'more:' \+ TODAY \+ ':om', at: ([^}]+) \}/.exec(P) || [])[1] || 'NaN'));
  const om = { id: 'om', at: omAt(T + 20, T + 25) };
  L = [{ id: 'q', who: 'me', at: T + 20 }, { id: 'a', at: T + 30 }, om, { id: 'mr', at: mrAt(om) }]; sortBy(L);
  check('늦게 온 원고 + 소식 묶음 → 원고 · 소식 · 질문 · 답(소식이 질문과 답 사이에 끼지 않음)', ids(L) === 'om,mr,q,a', ids(L));
  L = [{ id: 'q', who: 'me', at: T + 20 }, { typing: 1, id: 'typ' }, om, { id: 'mr', at: mrAt(om) }]; sortBy(L);
  check('답을 쓰는 중에 와도 같은 순서', ids(L) === 'om,mr,q,typ', ids(L)); }
console.log(`asst-order(대화 순서): ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
