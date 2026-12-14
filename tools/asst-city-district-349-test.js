/* engine #349 PR #357 (ChatGPT) 시험 원본 — 시만 말하면 그 시의 구를 고르게 함 */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const G = require(path.join(root, 'assets/guide-core.js'));
const { D, ctx: fixture } = require(path.join(root, 'tools/assistant-eval/run.js'));
const districts = [['41111', '장안구'], ['41113', '권선구'], ['41115', '팔달구'], ['41117', '영통구']];
const ctx = { ...fixture, sgg: fixture.sgg.filter(row => !row.name.startsWith('수원시 ')).concat(
  districts.map(([code, name]) => ({ code, name: '수원시 ' + name, sido: '경기도', short: '경기' })),
  [{ code: '48121', name: '창원시 의창구', sido: '경상남도' }, { code: '48123', name: '창원시 성산구', sido: '경상남도' }]
) };
const start = (text, mem) => G.chatStart(text, D, ctx, mem);
const ask = st => {
  const next = G.chatNext(st, D, null);
  st.asked = { key: next.key };
  return next;
};
const prompt = (st, city = '수원시', rows = districts) => {
  const next = ask(st);
  assert.equal(next.key, 'region');
  assert.match(next.q.t, new RegExp(city + '.*어느 구'));
  assert.deepEqual(next.quick, rows.map(([code, name]) => ['region:' + code, name]));
  assert.equal(st.a.region, undefined);
};
const cases = {
  '첫 질문': () => prompt(start('수원시 지금 사도 돼요?')),
  '지역 답변과 버튼 선택': () => {
    const st = start('지금 사도 돼요?');
    assert.equal(ask(st).key, 'region');
    assert.equal(G.chatTry(st, '수원', D, ctx).fit, true);
    assert.equal(G.chatAnswer(st, '수원', D, ctx).ok, true);
    prompt(st);
    assert.equal(G.chatAnswer(st, '', D, ctx, 'region:41570').ok, false);
    assert.equal(G.chatAnswer(st, '', D, ctx, 'region:41115').ok, true);
    assert.equal(st.id, 'buy_when');
    assert.equal(st.a.region.code, '41115');
    assert.equal(st.cityChoice, undefined);
  },
  '다른 시와 텍스트 선택': () => {
    const st = start('수원시 8억 아파트 대출 한도 얼마야?');
    prompt(st);
    assert.equal(G.chatAnswer(st, '창원시', D, ctx).ok, true);
    prompt(st, '창원시', [['48121', '의창구'], ['48123', '성산구']]);
    assert.equal(G.chatAnswer(st, '성산구', D, ctx).ok, true);
    assert.equal(st.a.region.code, '48123');
    assert.equal(st.a.price, 80000);
  },
  '이전 지역보다 새 시 우선': () => {
    const region = G.extract('김포시', ctx).region;
    prompt(start('수원시 지금 사도 돼요?', { m: { region }, from: {} }));
  },
  '시와 구를 함께 입력': () => assert.equal(start('수원시 영통구 지금 사도 돼요?').a.region.name, '수원시 영통구'),
  '구 없는 김포시': () => assert.equal(start('김포시 지금 사도 돼요?').a.region.name, '김포시'),
  '부산 중구': () => assert.equal(G.extract('부산 중구', ctx).region.sido, '부산광역시'),
  '지명과 비슷한 단어': () => assert.equal(G.extract('용수원 시설', ctx).cityChoice, undefined)
};
let passed = 0;
for (const [name, run] of Object.entries(cases)) {
  try { run(); passed++; console.log('PASS', name); }
  catch (error) { console.log('FAIL', name, error.message); }
}
console.log(`통과 ${passed} / 실패 ${Object.keys(cases).length - passed}`);
process.exitCode = passed === Object.keys(cases).length ? 0 : 1;
