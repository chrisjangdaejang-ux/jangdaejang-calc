/* engine #357 Claude 교차 검증: 운영 지역 사전(tools/fixtures/city-gu-ctx.json — 공개 data/index.json 에서 시 안의 구만 뽑음)으로
   시만 말한 상담 → 그 시의 구 선택지 → 구 이름만 답해도 그 시의 구로 받음. 다른 시·도에도 있는 구 이름(남구·중구)을
   다른 지역으로 바꿔 넣지 않음(포항 '남구'가 광주 남구로 들어가던 것). */
'use strict';
const path = require('node:path'), fs = require('node:fs');
const G = require(path.join(__dirname, '../assets/guide-core.js'));
const { D } = require(path.join(__dirname, 'assistant-eval/run.js'));
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/city-gu-ctx.json'), 'utf8'));
const ctx = { sgg: F.sgg, sido: F.sido.map(s => ({ name: s.name, short: s.short, id: s.id })), today: '2026-12-14' };
const C = [
  // [첫 질문, 구 선택지(앞부분), 답, 기대 지역 이름(null=받지 않음)]
  ['고양시 아파트 지금 사도 돼요?', ['덕양구', '일산동구', '일산서구'], '일산동구', '고양시 일산동구'],
  ['고양 8억 아파트 대출 한도 얼마야?', ['덕양구'], '덕양구요', '고양시 덕양구'],
  ['창원 아파트 사도 될까', ['의창구'], '마산회원구', '창원시 마산회원구'],
  ['용인시 아파트 사도 돼요?', ['처인구'], '수지구', '용인시 수지구'],
  ['포항시 집 사도 돼요?', ['남구', '북구'], '남구', '포항시 남구'],
  ['포항시 집 사도 돼요?', ['남구', '북구'], '북구예요', '포항시 북구'],
  ['포항시 집 사도 돼요?', ['남구', '북구'], '중구요', null],
];
let ok = 0, n = 0;
const t = (name, pass, extra) => { n++; ok += pass ? 1 : 0; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + name + (pass ? '' : ' ' + (extra || ''))); };
for (const [q, opts, ans, want] of C) {
  const st = G.chatStart(q, D, ctx, { m: {}, from: {} }), nx = G.chatNext(st, D, null);
  st.asked = { key: nx && nx.key };
  const labels = ((nx && nx.quick) || []).map(x => x[1]);
  const asked = nx && nx.key === 'region' && opts.every(o => labels.includes(o)) && !st.a.region;
  G.chatAnswer(st, ans, D, ctx);
  const got = st.a.region ? st.a.region.name : null;
  t(`${q} → '${ans}'`, asked && got === want, JSON.stringify({ labels, got }));
}
for (const [q, want] of [['청주시 흥덕구 아파트 지금 사도 돼?', '청주시 흥덕구'], ['수원 영통구 아파트 지금 사도 돼?', '수원시 영통구'], ['김포시 아파트 사도 돼요?', '김포시']]) {
  const st = G.chatStart(q, D, ctx, { m: {}, from: {} }), nx = G.chatNext(st, D, null);
  t(`${q} (바로 지역)`, st.a.region && st.a.region.name === want && !(nx && nx.key === 'region'), JSON.stringify(st.a.region));
}
/* 시·도 없이 여러 곳에 있는 구 이름(남구·강서구·동구) → 어느 곳인지 단추로 물음, '부산'·'포항시'·단추로 답하면 그곳 */
for (const [q, ans, btn, want, wantSido] of [
  ['남구 아파트 지금 사도 돼?', '부산', '', '남구', '부산광역시'],
  ['남구 아파트 지금 사도 돼?', '포항시', '', '포항시 남구', '경상북도'],
  ['남구 아파트 지금 사도 돼?', '', '대구 남구', '남구', '대구광역시'],
  ['강서구 아파트 대출 한도 얼마야?', '서울', '', '강서구', '서울특별시'],
  ['동구 집 사도 돼?', '울산이요', '', '동구', '울산광역시'],
  ['중구 아파트 사도 돼?', '인천이요', '', null, null]]) {
  const st = G.chatStart(q, D, ctx, { m: {}, from: {} }), nx = G.chatNext(st, D, null);
  st.asked = { key: nx && nx.key };
  const asked = nx && nx.key === 'region' && /어느 지역의/.test(nx.q.t) && !st.a.region && nx.quick.length >= 2;
  if (btn) { const b = nx.quick.find(x => x[1] === btn); G.chatAnswer(st, '', D, ctx, b && b[0]); } else G.chatAnswer(st, ans, D, ctx);
  const r = st.a.region;
  t(`${q} → '${btn || ans}'`, asked && (want === null ? !r : r && r.name === want && r.sido === wantSido), JSON.stringify({ q: nx && nx.q.t, r }));
}
for (const [q, want] of [['부산 남구 아파트 사도 돼?', '부산광역시'], ['서울 강서구 아파트 사도 돼?', '서울특별시']]) {
  const st = G.chatStart(q, D, ctx, { m: {}, from: {} });
  t(`${q} (시·도 함께 → 바로)`, st.a.region && st.a.region.sido === want, JSON.stringify(st.a.region));
}
console.log(`asst-city-district-prod: ${ok}/${n}`);
process.exitCode = ok === n ? 0 : 1;
