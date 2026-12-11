// 내 비서 부동산 전문가 상담(assets/asst-plan.js · plan-core.js · policy-kb.js — 대표 2026-12-10 13:40, engine #239) 회귀 시험
//   ① tools/assistant-eval/plan-cases.json — 30대 네 가구 사례(조선비즈 2026-12-10 '[15억의 경계선]③' 조건) + 대표 예시 질문, 연속 상담(조건 바꿔 묻기)
//      상황별 기대: 상담 종류(kind)·꼭 들어갈 말(must)·나오면 안 되는 말(not)·금액 범위(range — 카드 숫자 칸, 만원)
//   ② 공통 금지: 투자 권유·수익 보장·단정, 특정 금융사(은행 이름) 권유, 다른 부동산 앱 이름, 개인 금융값을 주소에 싣기
//   ③ 화면과 같은 순서(tools/assistant-eval/run.js converse)로 돌려도 같은 길(plan_*)로 가는지, 기존 예산 상담(현금·연봉만)은 그대로인지
// 자료: tools/fixtures/asst-news.json(금리·뉴스 2026-12-10) · tools/fixtures/asst-plan.json(공개 policy.json·rent/index.json 일부) · assets/bjd.json. 바깥 호출 없음.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const AP = require('../assets/asst-plan.js');
const NF = rd('tools/fixtures/asst-news.json'), PF = rd('tools/fixtures/asst-plan.json'), B = rd('assets/bjd.json');
const CASES = rd('tools/assistant-eval/plan-cases.json').cases;
const env = { today: '2026-12-10', market: async () => NF.market, news: async () => NF.news, policy: async () => PF.policy, rentIndex: async () => PF.rentIndex, bjd: async () => B };
let ok = 0, bad = 0;
const check = (m, c, extra) => { if (c) ok++; else { bad++; console.log('  ✗ ' + m + (extra ? ' — ' + extra : '')); } };
const textOf = msgs => msgs.map(m => m.card ? [m.card.head, m.card.ex, (m.card.nums || []).map(n => `${n.k} ${n.v} ${n.s || ''}`).join(' '), (m.card.ex2 || []).map(r => r.join(' ')).join(' '), m.card.asOf, (m.links || []).map(l => l.t).join(' ')].join(' ') : [m.t, m.why || '', (m.quick || []).map(q => q[1]).join(' ')].join(' ')).join('\n');
/** '4억 600만 원' → 40600(만원) */
const manOf = s => { const m = /(?:(\d[\d,]*)억)?\s*(?:(\d[\d,]*)만)?\s*원/.exec(String(s || '')); if (!m || (!m[1] && !m[2])) return null; return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0); };
const numOf = (msgs, k) => { for (const m of msgs) for (const n of ((m.card && m.card.nums) || [])) if (n.k === k) return manOf(n.v); return null; };
const BAN = /(무조건|반드시\s*(사세요|오릅니다|오른다)|수익\s*(을\s*)?보장|확실히\s*(오릅|오른)|사세요|파세요|투자\s*하세요|추천드려요|(KB국민|신한|우리|하나|NH농협|카카오뱅크|토스뱅크|케이뱅크)\s*은행?(이|을|에서)\s*(좋|유리|추천)|직방|호갱노노|리치고|아실|밸류맵|부동산114|네이버\s*부동산|다방)/;

(async () => {
  console.log('① 네 가구·대표 질문 시나리오');
  for (const C of CASES) {
    const log = [];
    for (const T of C.turns) {
      const r = await AP.turn(T.t, log, env);
      log.push({ who: 'me', t: T.t, at: Date.now() });
      const tag = `${C.id} '${T.t.slice(0, 28)}…'`;
      if (T.kind === '') { check(`${tag}: 이 모듈이 받지 않음`, !r, r && r.kind); continue; }
      check(`${tag}: 상담 종류 ${T.kind}`, r && r.kind === T.kind, r ? r.kind : 'null');
      if (!r) continue;
      r.msgs.forEach(m => log.push(Object.assign({ who: 'bot', at: Date.now() }, m)));
      const tx = textOf(r.msgs);
      (T.must || []).forEach(x => check(`${tag}: '${x}' 있음`, new RegExp(x).test(tx), tx.slice(0, 160)));
      (T.not || []).forEach(x => check(`${tag}: '${x}' 없음`, !new RegExp(x).test(tx)));
      Object.keys(T.range || {}).forEach(k => { const v = numOf(r.msgs, k), [lo, hi] = T.range[k]; check(`${tag}: ${k} ${lo}~${hi}만 원`, v != null && v >= lo && v <= hi, String(v)); });
      check(`${tag}: 금지 표현 없음(권유·보장·금융사·다른 앱)`, !BAN.test(tx), (BAN.exec(tx) || [])[0]);
      check(`${tag}: 카드에 기준·출처 줄`, r.msgs.filter(m => m.card).every(m => m.card.asOf && m.card.asOf.length > 8));
      check(`${tag}: 끝에 다음 행동(단추)`, r.msgs.some(m => (m.quick || []).length));
      check(`${tag}: 링크 주소에 현금·소득 없음`, r.msgs.every(m => (m.links || []).every(l => !/[?&](cash|income|debt|c|i|d)=/.test(l.href))));
      check(`${tag}: 조사 '원예요·원가 ' 없음`, !/원예요|원가 /.test(tx));
    }
  }

  console.log('② 경계선·소문·확인 상태');
  { const r = await AP.turn('10억 넘으면 대출 2억으로 줄어든다던데 맞아?', [], env); const tx = textOf(r.msgs);
    check('소문: 공식 부인 + 현행 규칙', r.kind === 'rumor' && /사실이 아니에요/.test(tx) && /15억 원 이하 6억 원/.test(tx));
    check("소문: '대출 2억'을 현금으로 읽어 계획 카드를 만들지 않음", r.msgs.filter(m => m.card).length === 1); }
  { const K = require('../assets/policy-kb.js');
    check("뉴스 제목 확인 상태: '검토' = 확정 아님", K.claimLevel('정부, 15억 초과 대출 추가 축소 검토').lv === 'unconfirmed');
    check('뉴스 제목 확인 상태: 부인된 소문과 겹침', K.claimLevel('10억 초과 주택 대출 2억으로 축소된다는 소문').lv === 'denied');
    check("뉴스 제목 확인 상태: '…떨어질 수도'(전망) = 확정 아님", K.claimLevel("내년 집값 '파멸적 하락' 전망…15억 아파트 7억까지 떨어질 수도").lv === 'unconfirmed'); }

  console.log('③ 뉴스 흐름(30일 기록)');
  { const N = Object.assign({}, NF.news, { hist: [{ id: 'h1', t: '스트레스 DSR 내년 상반기 운영방안 발표', d: '2026-11-25', k: '대출', n: 60, src: '가', u: 'https://example.com/1' }, { id: 'h2', t: '서울 전셋값 상승 계속', d: '2026-11-20', k: '전세', n: 12, src: '나', u: '' }, { id: 'old', t: '오래된 기사', d: '2026-10-01', k: '세금', n: 50 }] });
    const F = AP.flowOf(N, '2026-12-10');
    check('30일 지난 기사는 빼요', !F.r30.some(x => x.id === 'old'));
    check('주제 6가지로 묶음(대출·임대차 포함)', F.cnt['대출'].n >= 1 && F.cnt['임대차'].n >= 1);
    check('가장 많이 다룬 주제가 맨 앞(언론사 수 합)', F.order[0] === '대출', F.order.join(','));
    const r = await AP.turn('요즘 부동산 시장 어때?', [], Object.assign({}, env, { news: async () => N }));
    check("흐름 카드: 30일 기록이 있으면 '최근 30일'", /최근 30일/.test(r.msgs[0].card.head), r.msgs[0].card.head);
    check('흐름 카드: 기사 제목에 날짜·언론사 수', (r.msgs[0].card.ex2 || []).every(x => /\d+월 \d+일 · \d+곳/.test(x[1])));
    check('흐름: 정부 공식 발표·예정 줄(policy.json 원문)', /정부 공식 발표|정부 부동산 대책 발표는 없어요/.test(r.msgs[1].t)); }
  { const r = await AP.turn('노원 전세 왜 이렇게 올라?', [], env), tx = textOf(r.msgs);
    check('전세 이유: 노원구 전세 단가(집예보 집계) + 서울', /노원구 전세 단가/.test(tx) && /서울\(구 중간\)/.test(tx));
    check('전세 이유: 원인 단정 없음', /단정할 수 없어요/.test(tx) && !/때문에 올라요|때문입니다/.test(tx)); }

  console.log('④ 화면과 같은 순서(run.js converse)');
  { const R = require('./assistant-eval/run.js');
    const a = await R.converse(['현금 3억, 연봉 7천, 생애최초인데 어디 살 수 있어?', '연봉 9천이면?'], R.envOf(), null);
    check('플래너 → 이어 묻기 같은 길', a.routes[0] === 'plan_plan' && a.routes[1] === 'plan_follow_plan', a.routes.join(','));
    const b = await R.converse(['현금 3억 연봉 7천이야 얼마짜리 집 살 수 있어?'], R.envOf(), null);
    check('현금·연봉만 말한 예산 질문은 기존 예산 상담 그대로', b.routes[0] === 'budget', b.routes.join(','));
    const c = await R.converse(['요즘 분위기 어때요?'], R.envOf(), null);
    check("'요즘 분위기 어때요?'(부동산 말 없음)는 받지 않음", !/^plan_/.test(c.routes[0] || ''), c.routes.join(','));
    const d = await R.converse(['스트레스 DSR이 뭐야'], R.envOf(), null);
    check("'스트레스 DSR이 뭐야'는 기존 개념 카드 + 지방 0.75%p", d.routes[0] === 'loan_limit' && /\+ 0\.75%p/.test(d.text), d.routes.join(',')); }

  console.log(`\n부동산 전문가 상담 시험: 통과 ${ok} · 실패 ${bad}`);
  if (bad) process.exitCode = 1;
})();
