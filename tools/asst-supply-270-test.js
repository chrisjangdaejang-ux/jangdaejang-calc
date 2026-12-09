// 내 비서 입주 일정 질문 인식(engine PR #270 ChatGPT 패치 + Claude 교차 검증 보강)
// ① '○○구 새 아파트 언제 들어와'·'입주 일정'·'입주 많은 곳' → 입주 예정 상담(topic:supply)
// ② '이사 입주 일정 잡는 법'은 이사 준비 길잡이로(입주 물량 카드로 빼앗지 않음)
// ③ 단지 이름 + 입주 언제 → 청약홈 공고 카드, 물은 '입주 예정'을 맨 앞(공고 날짜 그대로)
const runner = require('./assistant-eval/run.js'), T = require('../assets/asst-topics.js');
const N = require('../assets/asst-notice.js'), J = require('./fixtures/asst-notice/notices.json');
const fs = require('fs'), path = require('path');
let ok = 0, n = 0;
const check = (name, c, got) => { n++; if (c) ok++; else console.log('FAIL', name, JSON.stringify(got).slice(0, 300)); };
(async () => {
  for (const [q, want] of [['서초구 새 아파트 언제 들어와', '286세대'], ['마포구 새 아파트 입주 일정', '748세대']]) {
    const r = await runner.converse([q], runner.envOf(), null);
    check(q, /topic:supply/.test(r.route) && r.text.includes(want), [r.route, r.text.slice(0, 120)]);
  }
  for (const q of ['내년 입주 많은 곳', '우리 구 새 아파트 언제 들어와']) check(q + ' → 입주 상담', T.topicOf(q) === 'supply', T.topicOf(q));
  check('이사 입주 일정 → 입주 물량 아님', T.topicOf('이사 입주 일정 잡는 법') !== 'supply', T.topicOf('이사 입주 일정 잡는 법'));
  check('이사 + 입주 물량은 그대로 입주 상담', T.topicOf('이사 갈 동네 입주 물량') === 'supply', T.topicOf('이사 갈 동네 입주 물량'));
  const row = (J.rows || J).find(r => r.mv && N.answer(`${String(r.n).replace(/\(.*\)/, '').trim()} 입주 언제야`, J, '2026-12-10'));
  const a = row && N.answer(`${String(row.n).replace(/\(.*\)/, '').trim()} 입주 언제야`, J, '2026-12-10');
  check('단지 이름 + 입주 언제 → 공고 카드 머리에 입주 달', a && a.card && /입주는 \d{4}년 \d+월 예정이에요$/.test(a.card.head), a && a.card);
  check('물은 입주 예정이 첫 칸', a && a.card && a.card.nums[0].k === '입주 예정', a && a.card && a.card.nums);
  const b = N.answer('서초 롯데캐슬 아트팰리스 청약 일정 언제야?', J, '2026-12-10');
  check('청약 일정 질문은 기존 머리 그대로', b && b.card && b.card.head === '서초 롯데캐슬 아트팰리스 청약 일정' && !b.card.nums.some(x => x.k === '입주 예정'), b && b.card);
  const g = fs.readFileSync(path.join(__dirname, '..', 'assets/guide.js'), 'utf8');
  check('화면 경로: 공고 카드 관문에 입주 포함', /공고\|접수\|입주\)\/\.test\(t\)/.test(g), null);
  for (const q of ['서초구 입주 일정', '마포구 새 아파트 입주 일정', '이사 입주 일정 잡는 법', '래미안 입주 언제']) check(q + ' → 공고 카드로 빼앗지 않음', N.answer(q, J, '2026-12-10') === null, N.answer(q, J, '2026-12-10'));
  console.log(`asst-supply-270: ${ok}/${n}`);
  if (ok !== n) process.exit(1);
})().catch(e => { console.error(e); process.exit(2); });
