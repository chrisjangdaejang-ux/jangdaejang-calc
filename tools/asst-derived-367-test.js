/* engine #367 12/19 1차 재시험: 코드가 만든 납부 예시(잔금·합계)·사용자 금액 구분('칠천'→7,000만)이 결과(results)에 없어
   채점(numGuard 같은 검사)이 '숫자 근거 없음'으로 봄 → 결과에 derived 근거를 남기는지. 실행: node tools/asst-derived-367-test.js */
'use strict';
const assert = require('node:assert/strict');
const gateway = require('../assets/llm-gateway');
async function replay(say, tool, args, result, answer) {
  let first = true;
  const client = gateway.create({ on: true, provider: 'server', dev: 'mock', pub: 1, limits: { msLive: 50 }, post: async () => {
    if (first && tool) { first = false; return { ok: true, step: 'tools', items: [], calls: [{ name: tool, arguments: JSON.stringify(args), call_id: 'c' }] }; }
    return { ok: true, step: 'final', text: answer || '공고를 확인해 주세요.' }; } });
  return client.chat({ text: say.at(-1), turns: say.slice(0, -1).map(t => ({ r: 'u', t })) }, async () => result || { ok: true });
}
const info = { ok: true, value: { nums: [{ k: '계약금', v: '보통 분양가의 10~20%' }, { k: '중도금', v: '보통 분양가의 60% 안팎' }] } };
(async () => {
  const sub = ['경기도 성남시 분당구 아파트 분양 6억 원리짜 청약하려면 부뭐터 준비해야 해?', '당첨되면 계약금이랑 중도그믄 얼마 필요해여?', '금액은 3억으로 바게꿀여'];
  const t = await replay(sub, 'rule_info', {}, info);
  assert.match(t.text, /계약금과 합쳐 입주 전 2억 1,000만/); assert.match(t.text, /집단대출/);
  const d = (t.results || []).filter(x => x.derived);
  assert.ok(d.some(x => /납부 예시/.test(x.args.q)), '납부 예시 근거 남김');
  const left = gateway.numGuard(t.text, (t.results || []).map(x => x.r).concat(sub)).dropped;
  assert.equal(left.length, 0, '납부 예시 숫자가 근거 있음: ' + JSON.stringify(left));
  const lease = ['전북특별자치도 군산시 단독주택 전세 시장 내년엔 어떻게 될 것 같아요? 칠천 생각해요', '보증보험 가입되는 금액이야?'];
  const t2 = await replay(lease, null, null, null, '네, 7,000만 원은 금액 기준 안에 들어요.');
  assert.ok((t2.results || []).some(x => x.derived && /7,000만/.test(JSON.stringify(x.r))), '사용자 금액 구분 근거 남김');
  assert.equal(gateway.numGuard('7,000만 원은 금액 기준 안에 들어요.', (t2.results || []).map(x => x.r).concat(lease)).dropped.length, 0);
  console.log('코드 계산 근거(derived) 남기기 시험 통과');
})().catch(e => { console.error(e); process.exitCode = 1; });
