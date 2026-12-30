/* 12/29 전국 조합 시험(engine #367 8173891362 ③) — '분양권은?'으로 종류를 바꾼 뒤 되돌아가던 것
   RE-MX003 울산 토지→분양권→'예산은 10억' 이 토지 건축비로 · RE-MX024 목포 다가구→분양권→'분담금' 이 다가구 추정으로 · RE-MX025 구미 토지→분양권→경주시→'취득세' 가 토지 230만 원으로
   원인: 분양권·입주권이 종류 낱말 목록(TYPE_W)에 없어 '가장 최근에 말한 종류'가 앞 종류로 남고, 이어 묻기 조건 줄도 '종류 토지'로 AI 에 감
   고침(12/30 ChatGPT #986 HOLD 6회 뒤 범위 줄임): 종류 대조·도구 막기는 main 그대로 두고, 이어 묻기 조건 줄에만 '권리 분양권/입주권(가장 최근에 말함)'을 기초 자산 종류와 따로 넣음
   확인: ① 조건 줄 ② 기초 자산 종류 보존 ③ 도구 호출은 main 과 같음(막지도 새로 허용하지도 않음 — ChatGPT 반례 대조) ④ 부정 · 실행: node tools/v2-presale-kind-test.js (유료 호출 없음) */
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
  const COND = r => (r.all.match(/말한 조건\(가장 최근 값\):[^\n]*/) || [''])[0];
  /* ① 조건 줄 */
  let r = await go('아 예산은 10억이야 ㅇㅇ', ['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?', '분양권은?'], [['region_rank', { region: '울산 북구' }]]);
  t(/권리 분양권 \(가장 최근에 말함/.test(COND(r)) && /토지 매매의 값/.test(COND(r)), "MX003 '분양권은?' 뒤 → 조건 줄 '권리 분양권(가장 최근)'·앞 토지 값 쓰지 않음", COND(r));
  r = await go('분담금은 얼마쯤 나올까요?', ['전라남도 목포시 다가구 2억 5천에 사서 재개발 기다리면 어때요?', '분양권으로 바꾸면요?'], [['region_rank', { region: '목포시' }]]);
  t(/권리 분양권 \(가장 최근에 말함/.test(COND(r)) && /종류 단독·다가구/.test(COND(r)), "MX024 → 권리 분양권 + 기초 자산 다가구 보존", COND(r));
  r = await go('럼그 취득세는?', ['경상북도 구미시에 5천짜리 땅 매매하면 몇 년 엔뒤 어떨까여?', '분양권은?', '경상북도 경주시는 때어여?'], [['region_rank', { region: '경주시' }]]);
  t(/권리 분양권 \(가장 최근에 말함/.test(COND(r)) && /먼저 확인/.test(COND(r)), "MX025 → 권리 분양권 · 종류 필요한 계산은 확인", COND(r));
  /* ② 같은 문장에 종류 있으면 그 종류의 권리(가장 최근 표시 없음) */
  r = await go('취득세는?', ['경주시 오피스텔 분양권 시세'], [['region_rank', { region: '경주시' }]]);
  t(/종류 오피스텔/.test(COND(r)) && /권리 분양권/.test(COND(r)) && !/가장 최근에 말함/.test(COND(r)), "'오피스텔 분양권' → 종류 오피스텔 + 권리 분양권", COND(r));
  /* ③ 도구 호출은 main 그대로(ChatGPT #986 8206551177 반례) */
  r = await go('완공 후 5억 원 기준 취득세는? 전용 59㎡, 한 채 기준으로 계산해줘', ['경주시 오피스텔 매매 시세 알려줘', '분양권은?'], [['acq_tax', { price: 50000, kind: 'apt', houses: 1, area: 59, over85: 'n' }]]);
  t(!ran(r, 'acq_tax').length && r.out.some(o => o.why === 'kind_conflict'), '오피스텔 → 분양권은? → 아파트 취득세는 main 처럼 막음', r.out);
  r = await go('완공 후 5억 원 기준 취득세는? 전용 59㎡, 한 채 기준으로 계산해줘', ['경주시 오피스텔 매매 시세 알려줘', '분양권은?'], [['acq_tax', { price: 50000, kind: 'offi', houses: 1 }]]);
  t(!r.out.some(o => o.why === 'kind_conflict'), '오피스텔 취득세는 main 처럼 통과', r.out);
  r = await go('일반 분양권 말고 한남3 입주권 매수가 3억원 분담금은?', [], [['redev_value', { zones: '한남3', known: 'n', price: 30000, price_said: 'y' }]]);
  t(ran(r, 'redev_value').length === 1, '입주권 분담금은 막지 않음', r.out);
  r = await go('집 짓는 비용부터 계산해줘', ['울산 북구 토지 200평에 30평 집 짓는 비용과 아파트 분양권 가격 비교'], [['build_cost', { region: '울산 북구', land_py: 200, house_py: 30 }]]);
  t(ran(r, 'build_cost').length === 1, '비교 뒤 땅 짓기 비용은 막지 않음', r.out);
  /* ④ 부정·분양권 없는 대화 */
  r = await go('아 예산은 10억이야 ㅇㅇ', ['울산 북구에 2억 원짜리 토지 매매 나왔는데 비싼 편이야?'], [['region_rank', { region: '울산 북구' }]]);
  t(/종류 토지/.test(COND(r)) && !/권리/.test(COND(r)), '분양권 없는 토지 대화 → 조건 줄 그대로', COND(r));
  r = await go('그럼 예산은 5억', ['분양권 말고 빌라 매매 수성구'], [['region_rank', { region: '대구 수성구' }]]);
  t(!/권리 분양권/.test(COND(r)), "'분양권 말고' → 권리로 잡지 않음", COND(r));
  r = await go('분양권 말고 빌라 매매 수성구', [], [['budget_search', { region: '대구 수성구', kind: 'apt', deal: 'sale' }]]);
  t(!ran(r, 'budget_search').length, "'분양권 말고 빌라' → 아파트 검색 막음(main 그대로)", r.out);
  console.log(`v2 분양권 조건 줄: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})();
