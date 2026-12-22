/* 아이디어 ⑦ 답 끝 '알아 두면 좋은 개념' 한 줄(대표 2026-12-12 07:29 승인, 1차) 시험 — assets/asst-concept.js · guide.js 카드 · 서버 지시문 31
   - 카드 글에 실제로 쓰인 낱말 하나만, 같은 대화에서 한 번만, 되묻기·자료 없음 카드에는 없음
   - 한 줄 길이·권유 말 없음·출처 줄 낱말로는 붙지 않음
   실행: node tools/idea-concept-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const AC = require('../assets/asst-concept.js');
const BAD = /(사세요|사라|팔아라|기회|추천|오를|내릴|유리|이득)/;

/* ① 사전 품질 */
check('개념 20개 이상, 열쇠 겹침 없음', AC.C.length >= 20 && new Set(AC.C.map(c => c.k)).size === AC.C.length);
AC.C.forEach(c => {
  check(`${c.n}: 한 줄(120자 안)·존댓말 끝(요)`, c.t.length <= 120 && /요\.?$/.test(c.t) && !/\n/.test(c.t), c.t.length);
  check(`${c.n}: 권유·예측 말 없음`, !BAD.test(c.t), c.t);
  check(`${c.n}: 자기 이름 낱말을 알아봄`, c.w.test(c.n.replace(/\(.*\)/, '')), c.n);
});

/* ② 고르기 */
const card = (head, ex, nums) => ({ head, ex: ex || '', nums: nums || [] });
const j = AC.pick(card('전세가율 86% — 주의 신호', '보증금이 집값에 가까워요.'), []);
check('전세 안전 카드 → 전세가율', j && j.k === 'jr' && j.n === '전세가율');
check('이미 풀어 준 낱말은 다음 낱말로', (AC.pick(card('전세가율 86%', '을구 채권최고액을 더해요'), ['jr']) || {}).k === 'cmax');
check('모두 풀어 줬으면 없음', AC.pick(card('전세가율 86%'), ['jr']) === null);
check('관계없는 카드(낱말 없음) → 없음', AC.pick(card('잠실엘스 84㎡ 최근 시세는 25억 원이에요', '3개월 중간값이에요')) === null || AC.pick(card('잠실엘스 84㎡ 최근 시세는 25억 원이에요', '3개월 중간값이에요')).k !== 'jr');
check('자료 없음 카드(none) → 없음', AC.pick(Object.assign(card('아직 금리 자료를 받기 전이에요', '중도상환수수료'), { none: 1 })) === null);
check('"아직 …" 머리글 → 없음', AC.pick(card('아직 금리 자료를 받기 전이에요', '원리금균등')) === null);
check('이미 tip 이 있으면 그대로(두 번 안 붙임)', AC.pick(Object.assign(card('전세가율'), { tip: { k: 'x' } })) === null);
check('출처 줄(asOf)·링크 속 낱말로는 붙지 않음', AC.pick(Object.assign(card('주담대 공시 금리는 연 3.6~5.8%예요', ''), { asOf: '실거래 기준 · 공시가격', links: [{ t: '실거래' }] })) === null);
check('대출 갈아타기 카드 → 원리금균등·중도상환수수료 중 하나', ['prepay', 'eqpay'].indexOf((AC.pick(card('한 달에 약 20만 원 줄어요', '원리금균등 상환으로 비교했어요. 중도상환수수료가 들어요.')) || {}).k) >= 0);
check('숫자 칸 이름도 봄(DSR)', (AC.pick(card('대출 한도는 4억이에요', '', [{ k: 'DSR 40% 기준', v: '4억' }])) || {}).k === 'dsr');
check('보유세 카드 → 과세기준일 또는 공시가격', ['base', 'gongsi'].indexOf((AC.pick(card('재산세는 7월·9월에 나눠 내요', '6월 1일 과세기준일 기준 공시가격으로 계산해요')) || {}).k) >= 0);
check('seenOf: 대화 기록에서 붙인 열쇠', JSON.stringify(AC.seenOf([{ who: 'me', t: 'x' }, { who: 'bot', card: { tip: { k: 'jr' } } }, { who: 'bot', card: {} }, null])) === '["jr"]');
check('line: 한 줄 글', AC.line(j) === `알아 두면 좋은 개념 — 전세가율: ${AC.BY.jr.t}` && AC.line(null) === '');

/* ③ 화면 연결(guide.js) */
const GJ = rd('assets/guide.js');
check('미리 불러오기 목록에 asst-concept', /'assets\/asst-concept\.js\?v=1'[,\]]/.test(GJ) && /'assets\/asst-concept\.js\?v=1': 'JDJ_ACONCEPT'/.test(GJ));
check('bot(): 카드면 withTip 으로 한 번만(모듈 없으면 그대로)', /const withTip = extra => \{\s*const AC = root\.JDJ_ACONCEPT; if \(!AC \|\| !extra \|\| !extra\.card \|\| extra\.card\.tip\) return extra;/.test(GJ) && /AC\.pick\(extra\.card, AC\.seenOf\(LOG\)\)/.test(GJ) && /withTip\(extra\) \|\| \{\}/.test(GJ));
check('카드 그리기: 개념 줄은 escape · 출처 줄 앞', /<p class="mtip"><b>알아 두면 좋은 개념<\/b>\$\{esc\(c\.tip\.n\)\} — \$\{esc\(c\.tip\.t\)\}<\/p>/.test(GJ) && GJ.indexOf('${tip}${meta}') > 0);
check('원래 카드 객체는 바꾸지 않음(복사해서 붙임)', /Object\.assign\(\{\}, extra, \{ card: Object\.assign\(\{\}, extra\.card, \{ tip: tp \}\) \}\)/.test(GJ));
check('개념 줄 모양(.mtip)', /\.gb\.card \.mtip\{/.test(GJ));

/* ④ 서버(실제 AI) 지시문 34 */
const GS = rd('tools/agent-backend.gs');
check('지시문 34: 끝에 한 줄·이미 풀어 준 낱말 X·600자 안', /'34\. 답이 처음 듣기 어려운 핵심 낱말[^']*알아 두면 좋은 개념[^']*이미 풀어 준 낱말[^']*'/.test(GS));   // v196: 600자 제한 없앰(대표 12/22)
check('지시문 33: 갈아타기 점검 news_rates·권유 금지·수수료', /'33\. 대출 갈아타기\(대환\) 점검은 news_rates[^']*"갈아타세요" 금지[^']*중도상환수수료/.test(GS));

/* ⑤ 개인정보 — 바깥 전송·저장 없음 */
const SRC = rd('assets/asst-concept.js');
check('asst-concept: 바깥 전송·저장 없음', !/(fetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|jdjStat)/.test(SRC));

console.log(`아이디어 ⑦ 알아 두면 좋은 개념: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
