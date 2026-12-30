/* 12/29 전국 조합 시험(engine #367 8173891362 ③) — '분양권은?'으로 종류를 바꾼 뒤 되돌아가던 것
   RE-MX003 울산 토지→분양권→'예산은 10억' 이 토지 건축비로 · RE-MX024 목포 다가구→분양권→'분담금' 이 다가구 추정으로 · RE-MX025 구미 토지→분양권→경주시→'취득세' 가 토지 230만 원으로
   원인: 분양권·입주권이 종류 낱말 목록(TYPE_W)에 없어 '가장 최근에 말한 종류'가 앞 종류로 남고, 이어 묻기 조건 줄도 '종류 토지'로 AI 에 감
   확인: ① 이어 묻기 조건 줄이 '종류 분양권·입주권' ② 분양권 뒤 토지 취득세(acq_tax kind land) 호출은 막고 다시 고르게 ③ 분양권 + 아파트 자료(acq_tax apt·region_rank)는 통과
   ④ 분양권을 말하지 않은 대화(토지→예산)는 그대로 토지 ⑤ '분양권 말고 빌라' 부정은 그대로 · 실행: node tools/v2-presale-kind-test.js (유료 호출 없음) */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c]; return { code: c, name: g.name, sido: g.sido, short: '' }; })
  .concat([{ code: '31200', name: '북구', sido: '울산광역시', short: '울산' }, { code: '47190', name: '구미시', sido: '경상북도', short: '경북' }, { code: '47130', name: '경주시', sido: '경상북도', short: '경북' }, { code: '46110', name: '목포시', sido: '전라남도', short: '전남' }]);
const TODO = []; const todo = (c, m) => { if (!c) TODO.push(m); };   // 입주권 가격 출처(대상·역할·정정)는 공통 조건 출처 계약(#982·#980)으로 넘김 — 여기서는 기록만(ChatGPT #986 8206333074)
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
async function go(q, prior, calls) { const seen = [], bodies = []; let k = 0, out = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return { ok: true, value: { head: 'ok', rows: ['1. 가'] } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; bodies.push(JSON.stringify(b));
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '확인했어요.' }; } });
  const E = { G, sggList, sidoList: IX.sido, findDanji: async () => null };
  const turns = [].concat(...prior.map(u => [{ r: 'u', t: u }, { r: 'b', t: '앞 답이에요.' }]));
  await V2.create({ gw, E, TL }).handle(q, null, { turns }); return { seen, out, all: bodies.join('\n') }; }
const ran = (r, tool) => r.seen.filter(x => x[0] === tool);
(async () => {
  /* ① 조건 줄 */
  let r = await go('아 예산은 10억이야 ㅇㅇ', ['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?', '분양권은?'], [['build_cost', { region: '울산 북구' }]]);
  t(/종류 분양권·입주권/.test(r.all) && !/조건\(가장 최근 값\):[^\n]*종류 토지/.test(r.all), "MX003 '분양권은?' 뒤 → 조건 줄 '종류 분양권·입주권'", r.all.match(/말한 조건[^\n]{0,120}/));
  r = await go('분담금은 얼마쯤 나올까요?', ['전라남도 목포시 다가구 2억 5천에 사서 재개발 기다리면 어때요?', '분양권으로 바꾸면요?'], [['redev_value', { zones: '용해3', known: 'n', price: 25000 }]]);
  t(/종류 분양권·입주권/.test(r.all), "MX024 '분양권으로 바꾸면요?' 뒤 → 조건 줄 분양권", r.all.match(/말한 조건[^\n]{0,120}/));
  /* ② 토지 취득세 막음 */
  r = await go('럼그 취득세는?', ['경상북도 구미시에 5천짜리 땅 매매하면 몇 년 엔뒤 어떨까여?', '분양권은?', '경상북도 경주시는 때어여?'], [['acq_tax', { price: 5000, kind: 'land' }]]);
  t(!ran(r, 'acq_tax').length && r.out.some(o => o.why === 'kind_conflict' && /분양권/.test(o.value.said) && /acq_tax kind 'apt'/.test(o.value.msg)), "MX025 분양권 뒤 '취득세' → 토지 취득세 막고 다시 고르게", r.out);
  /* ③ 분양권 + 아파트 자료 통과 */
  r = await go('럼그 취득세는?', ['경상북도 구미시에 5천짜리 땅 매매하면 몇 년 엔뒤 어떨까여?', '분양권은?'], [['acq_tax', { price: 50000, kind: 'apt' }]]);
  t(!r.out.some(o => o.why === 'kind_conflict'), '분양권 뒤 주택 취득세(apt)는 종류로 막지 않음', r.out);
  r = await go('대구 수성구 아파트 분양권 시세 어때?', [], [['region_rank', { region: '대구 수성구' }]]);
  t(ran(r, 'region_rank').length === 1, '아파트 분양권 질문의 아파트 순위는 통과', r.out);
  /* ③-2 ChatGPT #986 HOLD 8205184873 반례: 권리(분양권)와 기초 자산은 따로 */
  for (const [k0, nm] of [['offi', '오피스텔'], ['comm', '상가']]) {
    r = await go(`${nm} 분양권 취득세는?`, [`경주시 ${nm} 분양권`], [['acq_tax', { price: 50000, kind: 'apt', houses: 1 }]]);
    t(!ran(r, 'acq_tax').length && r.out.some(o => o.why === 'kind_conflict'), `'${nm} 분양권' → 아파트 취득세 막음`, r.out);
    r = await go(`${nm} 분양권 취득세는?`, [`경주시 ${nm} 분양권`], [['acq_tax', { price: 50000, kind: k0 }]]);
    t(!r.out.some(o => o.why === 'kind_conflict'), `'${nm} 분양권' → ${nm} 취득세는 통과`, r.out); }
  r = await go('아 예산은 10억이야 ㅇㅇ', ['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?', '분양권은?'], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(!ran(r, 'build_cost').length && r.out.some(o => o.why === 'kind_conflict'), 'MX003 분양권 뒤 땅 짓기 비용(build_cost) 막음', r.out);
  r = await go('분담금은 얼마쯤 나올까요?', ['전라남도 목포시 다가구 2억 5천에 사서 재개발 기다리면 어때요?', '분양권으로 바꾸면요?'], [['redev_value', { zones: '용해3', known: 'n', price: 25000 }]]);
  t(!ran(r, 'redev_value').length && r.out.some(o => o.why === 'kind_conflict' && /분담금이 없/.test(o.value.msg)), 'MX024 분양권 뒤 앞 다가구 매입가 분담금 막음', r.out);
  r = await go('입주권 분담금은?', ['목포 용해3 재개발 다가구 2억 5천'], [['redev_value', { zones: '용해3', known: 'n', price: 25000 }]]);
  t(ran(r, 'redev_value').length === 1, '입주권 분담금은 통과', r.out);
  r = await go('그럼 땅은?', ['경주시 분양권 시세'], [['presale_deal', { region: '경주시', kind: 'b' }]]);
  t(!ran(r, 'presale_deal').length && r.out.some(o => o.why === 'kind_conflict'), '분양권→토지로 바꾼 뒤 분양권 조회 막음', r.out);
  r = await go('경주시 분양권 시세 어때?', [], [['presale_deal', { region: '경주시', kind: 'b' }]]);
  t(ran(r, 'presale_deal').length === 1, '분양권 조회는 통과', r.out);
  r = await go('래미안 아파트 웃돈 얼마야?', [], [['presale_deal', { region: '서울 서초구', name: '래미안', kind: 'b' }]]);
  t(ran(r, 'presale_deal').length === 1, '아파트 대화의 분양권 거래 조회는 통과', r.out);
  /* ChatGPT #986 8205386302 확장 반례: 기초 자산을 함께 말해도 같은 방어 */
  r = await go('아 예산은 10억이야', ['울산 북구에 2억 토지 매매', '아파트 분양권으로 바꾸면요?'], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(!ran(r, 'build_cost').length, "'아파트 분양권으로 바꾸면' 뒤 땅 짓기 비용 막음", r.out);
  r = await go('아 예산은 10억이야', ['울산 북구에 2억 토지 매매', '오피스텔 분양권으로 바꾸면요?'], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(!ran(r, 'build_cost').length, "'오피스텔 분양권으로 바꾸면' 뒤 땅 짓기 비용 막음", r.out);
  r = await go('분담금은 얼마쯤 나올까요?', ['목포시 다가구 2억 5천에 사서 재개발 기다리면 어때요?', '아파트 분양권으로 바꾸면요?'], [['redev_value', { zones: '용해3', known: 'n', price: 25000 }]]);
  t(!ran(r, 'redev_value').length, "'아파트 분양권' 뒤 앞 다가구 매입가 분담금 막음", r.out);
  r = await go('입주권 분담금은?', ['목포시 다가구 2억 5천'], [['redev_value', { zones: '용해3', known: 'n', price: 25000 }]]);
  todo(!ran(r, 'redev_value').length && r.out.some(o => o.why === 'kind_conflict' && /입주권 가격/.test(o.value.msg)), '정비사업 말이 없는 앞 물건 값 → 입주권 가격으로 안 씀', r.out);
  r = await go('그럼 땅은?', ['경주시 분양권 시세'], [['area_trades', { region: '경주시', kind: 'presale', deal: 'sale' }]]);
  t(!ran(r, 'area_trades').length, '토지로 바꾼 뒤 area_trades kind=presale 막음', r.out);
  /* ChatGPT #986 8205567582 반례: 이번 말의 새 금액·명시 비교는 통과, 다른 구역·다른 물건에 앞 금액은 막음 */
  const RV = (z, p) => [['redev_value', { zones: z, known: 'n', price: p, price_said: 'y' }]];
  r = await go('목포 용해3 입주권 3억원에 사면 분담금은?', [], RV('용해3', 30000));
  t(ran(r, 'redev_value').length === 1, '이번 말에 입주권 가격(3억) → 통과', r.out);
  r = await go('목포 용해3 입주권 3억원이면 분담금은?', ['광주 북구 빌라 2억 매매'], RV('용해3', 30000));
  t(ran(r, 'redev_value').length === 1, '앞 대화가 달라도 이번 말 가격 → 통과', r.out);
  r = await go('울산 북구 토지 200평에 30평 집 짓는 비용과 아파트 분양권 가격 비교해줘', [], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(ran(r, 'build_cost').length === 1, '이번 말에 땅·짓기 비교 요청 → build_cost 통과', r.out);
  r = await go('서울 한남3 입주권 분담금은?', ['목포 용해3 재개발 다가구 2억 5천'], RV('한남3', 25000));
  todo(!ran(r, 'redev_value').length, '다른 구역(한남3)에 앞 용해3 매입가 → 막음', r.out);
  r = await go('같은 구역 다른 입주권 분담금은?', ['목포 용해3 재개발 다가구 2억 5천'], RV('용해3', 25000));
  todo(!ran(r, 'redev_value').length, "'다른 입주권'에 앞 매입가 → 막음", r.out);
  r = await go('용해3 입주권 2억 5천이면 분담금은? 재개발이요', [], RV('용해3', 25000));
  t(ran(r, 'redev_value').length === 1, '이번 말 가격 + 재개발 → 통과', r.out);
  /* ChatGPT #986 8205795091 반례: 금액 역할·일반 분양권·빼는 말 */
  r = await go('한남3 입주권 가격 3억원, 지금 보증금 2억원이면 분담금은?', [], RV('한남3', 20000));
  todo(!ran(r, 'redev_value').length && r.out.some(o => o.why === 'kind_conflict' && /보증금/.test(o.value.got)), '보증금 2억을 입주권 가격으로 → 막음', r.out);
  r = await go('한남3 입주권 가격 3억원, 지금 보증금 2억원이면 분담금은?', [], RV('한남3', 30000));
  t(ran(r, 'redev_value').length === 1, '같은 말의 입주권 가격 3억 → 통과', r.out);
  r = await go('목포 용해3 일반 분양권 3억원에 사면 분담금은?', [], RV('용해3', 30000));
  t(!ran(r, 'redev_value').length, '일반 분양권 분담금 → 막음', r.out);
  r = await go('건축비 말고 분양권 가격만 알려줘', ['울산 북구 토지 200평에 30평 집 짓는 비용'], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(!ran(r, 'build_cost').length, "'건축비 말고 분양권' → build_cost 막음", r.out);
  r = await go('분담금은?', ['목포 용해3 다가구 2억 5천', '분양권으로 바꾸면요?'], [['redev_value', { zones: '용해3', known: 'n', prices: '용해3 2억 5천' }]]);
  t(!ran(r, 'redev_value').length, '일반 분양권 전환 뒤 prices 로 우회 → 막음', r.out);
  r = await go('서울 한남3 입주권 분담금은? 예산은 3억이야', [], RV('한남3', 30000));
  todo(!ran(r, 'redev_value').length, '예산 3억을 입주권 가격으로 → 막음', r.out);
  r = await go('입주권 분담금은?', ['목포 용해3 재개발 다가구 2억 5천'], [['redev_value', { zones: '용해3', known: 'n', prices: '25000' }]]);
  t(ran(r, 'redev_value').length === 1, '같은 구역 앞 매수가(prices) → 통과', r.out);
  /* ChatGPT #986 8206057766 반례: 구역별 가격 묶기 · 말하지 않은 가격 */
  const RP = (z, ps) => [['redev_value', { zones: z, known: 'n', prices: ps }]];
  r = await go('두 입주권 분담금 비교해줘', ['한남3 입주권 매수가 3억원', '성수1 입주권 가격 4억원'], RP('한남3, 성수1', '한남3 3억, 성수1 4억'));
  t(ran(r, 'redev_value').length === 1, '구역마다 다른 말의 가격 비교 → 통과', r.out);
  r = await go('두 입주권 분담금 비교해줘', ['한남3 입주권 가격 3억, 성수1 입주권 가격 4억'], RP('한남3, 성수1', '한남3 4억, 성수1 3억'));
  todo(!ran(r, 'redev_value').length, '한 말의 두 구역 가격을 뒤바꿈 → 막음', r.out);
  r = await go('두 입주권 분담금 비교해줘', ['한남3 입주권 가격 3억, 성수1 입주권 가격 4억'], RP('한남3, 성수1', '한남3 3억, 성수1 4억'));
  t(ran(r, 'redev_value').length === 1, '한 말의 두 구역 가격 바르게 → 통과', r.out);
  r = await go('한남3 입주권 가격 3억, 성수1 입주권 가격 4억인데 한남3 분담금은?', [], RV('한남3', 40000));
  todo(!ran(r, 'redev_value').length, '한남3 에 성수1 가격 4억 → 막음', r.out);
  r = await go('한남3 입주권 가격 3억, 성수1 입주권 가격 4억인데 한남3 분담금은?', [], RV('한남3', 30000));
  t(ran(r, 'redev_value').length === 1, '한남3 가격 3억 → 통과', r.out);
  r = await go('한남3 입주권 분담금은?', ['한남3 입주권 가격 3억'], RV('한남3', 50000));
  todo(!ran(r, 'redev_value').length, '말하지 않은 5억(price_said y) → 막음', r.out);
  r = await go('한남3 입주권 분담금은?', ['한남3 입주권 가격 3억'], RV('한남3', 30000));
  t(ran(r, 'redev_value').length === 1, '앞 말의 같은 구역 가격 3억 → 통과', r.out);
  r = await go('땅 취득세는?', ['구미 분양권'], [['acq_tax', { price: 5000, kind: 'land' }]]);
  t(!r.out.some(o => o.why === 'kind_conflict'), '분양권→토지로 바꾼 뒤 토지 취득세는 통과', r.out);
  /* ④ 분양권 없는 대화는 그대로 */
  r = await go('아 예산은 10억이야 ㅇㅇ', ['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?'], [['build_cost', { region: '울산 북구' }]]);
  t(/조건\(가장 최근 값\):[^\n]*종류 토지/.test(r.all), '분양권 없는 토지 대화 → 조건 줄 그대로 토지', r.all.match(/말한 조건[^\n]{0,120}/));
  r = await go('취득세는?', ['경주시 5천짜리 땅'], [['acq_tax', { price: 5000, kind: 'land' }]]);
  t(ran(r, 'acq_tax').length === 1, '토지 대화의 토지 취득세는 그대로', r.out);
  /* ⑤ 부정 */
  r = await go('분양권 말고 빌라 매매 수성구', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(!ran(r, 'budget_search').length, "'분양권 말고 빌라' → 아파트 검색 막음(빌라)", r.out);
  /* ChatGPT #986 8206333074: 가격 정정·가정 변경은 막지 않음(이 PR 은 입주권 가격 출처를 판정하지 않음) */
  r = await go('그럼 4억원에 사면 분담금은?', ['한남3 입주권 매수가 3억원'], RV('한남3', 40000));
  t(ran(r, 'redev_value').length === 1, "가정 변경 '그럼 4억에 사면' → 통과", r.out);
  r = await go('한남3 입주권 매수가 3억이 아니라 4억입니다. 분담금은?', [], RV('한남3', 40000));
  t(ran(r, 'redev_value').length === 1, "정정 '3억이 아니라 4억' → 4억 통과", r.out);
  if (TODO.length) console.log(`공통 계약(#982·#980)으로 넘긴 입주권 가격 출처 사례 ${TODO.length}건: ${TODO.join(' / ')}`);
  console.log(`v2 분양권 종류 전환: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})();
