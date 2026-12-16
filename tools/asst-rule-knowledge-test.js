/* 내 비서 규칙 도구 지식 넓히기(12/16 실제 AI 시험 — 같은 질문에 일반 AI 보다 막연했던 것)
   A. calc_card '증여세랑 취득세 같이 계산해줘 5억 아파트 자녀 증여' — 취득세를 매매 세율(550만 원)이 아니라 증여(무상취득) 3.5% + 지방교육세 0.3%로, 증여세와 합계까지
   B. rule_info 일반 제도 질문 7가지 — nomatch 가 아니고 법령 숫자·출처(URL)·기준일
   node tools/asst-rule-knowledge-test.js — 바깥 호출 없음, 비용 0원 */
'use strict';
const R = require('./assistant-eval/run.js'), TL = require('../assets/assistant-tools.js'), GC = require('../assets/guide-core.js');
let ok = 0, bad = 0;
const check = (name, cond, info) => { if (cond) ok++; else { bad++; console.log('  실패:', name, info !== undefined ? JSON.stringify(info).slice(0, 500) : ''); } };
const J = x => JSON.stringify(x || {});

(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  const T = (tool, q) => TL.run({ tool, args: { q } }, E);

  /* A. 증여 취득세 + 증여세 */
  const a = await T('calc_card', '증여세랑 취득세 같이 계산해줘 5억 아파트 자녀 증여');
  check('A: 결과 있음(calc gift_acq)', a.ok && a.value.calc === 'gift_acq', a);
  check('A: 매매 세율 550만 원이 아님', !/550만 원/.test(J(a.value)), a.value && a.value.head);
  check('A: 증여 취득세 1,900만 원(3.5% 1,750만 + 지방교육세 0.3% 150만)', /증여 취득세 1,900만 원/.test(a.value.head) && /1,750만 원/.test(J(a.value.nums)) && /150만 원/.test(J(a.value.nums)), a.value);
  check('A: 증여세 7,760만 원(공제 5,000만 → 과세표준 4억 5,000만 × 20% − 1,000만 = 8,000만, 신고공제 3% 240만)', /증여세 7,760만 원/.test(a.value.head) && /8,000만 원/.test(J(a.value.nums)) && /240만 원/.test(J(a.value.nums)), a.value);
  check('A: 합계 9,660만 원', /합계 9,660만 원/.test(a.value.head), a.value.head);
  check('A: 조정대상지역 12% 중과 경우(6,200만 원)도 조건과 함께', /6,200만 원/.test(J(a.value.nums)) && /1세대1주택/.test(J(a.value.nums)), a.value.nums);
  check('A: 가정(성년·10년 합산 없음·비조정)을 assume 에', Array.isArray(a.assume) && /성년/.test(a.assume.join(' ')) && /10년/.test(a.assume.join(' ')) && /조정대상지역/.test(a.assume.join(' ')), a.assume);
  check('A: 출처 — 지방세법 제11조·제13조의2 · 상증법 제53조(URL)', ['제11조', '제13조의2', '제53조'].every(k => a.src.some(s => s.t.includes(k) && /^https:\/\//.test(s.url))), a.src);
  const a2 = await T('calc_card', '미성년 자녀에게 5억 아파트 증여하면 취득세 얼마');
  check('A: 미성년이면 공제 2,000만 원 → 증여세 8,342만 원', a2.ok && /2,000만 원/.test(J(a2.value.nums)) && /증여세 8,342만 원/.test(a2.value.head), a2.value && a2.value.head);
  const a3 = await T('calc_card', '취득세 10억 아파트 1주택');
  check('A: 증여 말이 없으면 매매 취득세 그대로(3,300만 원)', a3.ok && /3,300만 원/.test(a3.value.head), a3.value && a3.value.head);
  const a4 = await T('calc_card', '증여세 10억 아파트 성년 자녀 한 명');
  check('A: 취득세 말이 없는 증여세는 기존 증여 계산기 그대로(2억 1,825만 원)', a4.ok && /2억 1,825만 원/.test(a4.value.head) && a4.value.calc === 'gift_when', a4.value && a4.value.head);

  /* B. 일반 제도 질문 7가지 */
  const B = [
    ['일시적 2주택 비과세 조건', 'kb_temp2', [/1년/, /3년/, /2년/, /12억/]],
    ['전세가율 몇 %면 위험해요', 'kb_jratio', [/90%/, /126%/, /60%/, /참고/]],
    ['재개발 분담금 계산 방법', 'kb_redev_share', [/비례율/, /권리가액/, /분양가/]],
    ['재건축 초과이익 환수제가 뭐야', 'kb_rrc', [/8,000만/, /50%/, /2024\.3\.27/, /70%/]],
    ['신혼부부 특별공급 자격', 'kb_cy_newly', [/7년/, /무주택/, /140%/, /공고/]],
    ['전세 만기 3개월 전에 뭐 해야 해', 'kb_lease_3m', [/6개월/, /2개월/, /묵시적/, /임차권등기명령/, /5%/]],
    ['DSR 40% 넘으면 어떻게 돼', 'kb_dsr_over', [/40%/, /50%/, /전세대출/, /중도금/]]
  ];
  for (const [q, id, keys] of B) {
    const x = await T('rule_info', q), body = J(x.value);
    check(`B: '${q}' nomatch 아님`, x.ok, x);
    if (!x.ok) continue;
    check(`B: '${q}' 핵심 숫자 ${keys.map(String).join(' ')}`, keys.every(k => k.test(body)), x.value);
    check(`B: '${q}' 출처 URL·기준일(2026년 12월 16일)`, x.src.length && x.src.every(s => s.t && s.url) && /2026년 12월 16일/.test(x.asOf), { src: x.src, asOf: x.asOf });
    check(`B: '${q}' 안내 id ${id}`, (GC.infoAnswer(q, { tool: true }) || {}).id === id, (GC.infoAnswer(q, { tool: true }) || {}).id);
  }
  /* 말한 숫자로 계산 */
  let x = await T('rule_info', '감정가 3억 비례율 105% 조합원 분양가 6억 2천만 원이면 분담금');
  check('B 재개발: 권리가액 3억 1,500만 · 분담금 3억 500만', x.ok && /3억 1,500만 원/.test(x.value.head) && /분담금 3억 500만 원/.test(x.value.head), x.value && x.value.head);
  x = await T('rule_info', '재초환 1인당 초과이익 2억이면 부담금');
  check('B 재초환: 1인당 2억 → 1,500만 + (2억 − 1억 8,000만) × 30% = 2,100만', x.ok && /2,100만 원/.test(x.value.head), x.value && x.value.head);
  x = await T('rule_info', '재건축 초과이익 1인당 7천만 원이면 부담금 있어?');
  check('B 재초환: 8,000만 이하 면제', x.ok && /면제/.test(x.value.head), x.value && x.value.head);
  /* 기존 안내는 그대로 */
  check('기존: 만기 반환 늦어짐은 lease_end', (GC.infoAnswer('전세 만기 3개월 남았는데 보증금 반환이 늦어질 때 준비할 절차', { tool: true }) || {}).id === 'lease_end');
  check('기존: 일시적 2주택 몇 년 기한은 temp2_rule', (GC.infoAnswer('일시적 2주택 몇년 안에 팔아야 해', { tool: true }) || {}).id === 'temp2_rule');
  check('기존: 전세가율 계산(시세·보증금)은 jeonse_ratio', (GC.infoAnswer('매매 시세 5억 전세 4억 5천 전세가율 위험해?', { tool: true }) || {}).id === 'jeonse_ratio');
  check('기존: 스트레스 DSR 은 stress_dsr', (GC.infoAnswer('스트레스 DSR 넘으면 한도', { tool: true }) || {}).id === 'stress_dsr');
  check('새 안내는 실제 AI 도구에서만(규칙 경로 그대로)', ['일시적 2주택 비과세 조건', '재개발 분담금 계산 방법', 'DSR 40% 넘으면 어떻게 돼'].every(q => !/^kb_/.test((GC.infoAnswer(q) || {}).id || '')));

  console.log(`asst-rule-knowledge-test: 통과 ${ok} · 실패 ${bad}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
