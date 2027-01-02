/* v2 P0 재시험 남은 공통 문제 3가지(대표 12/27 개발 순서 1 — AI 담당 #612) — 모든 유형 공통 규칙
   (가) 한 답 안의 같은 기간은 한 표기: nonres_rank 기간 이름에 달 묶음('최근 24개월(2024년 12월~2026년 11월)') 없음 · area_trades 기준 줄 = 맨 위 기간 줄 · 화면에서 뺀 표의 기준 줄은 뺌
   (나) 이어 묻기 조건(지역·종류·금액)을 AI 자료(ctx 맨 앞)에 · 같은 턴 같은 호출은 한 번만
   (다) 순위 결과에 '첫 문단에 핵심 숫자' 안내(lead) */
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js'), NR = require('../assets/asst-nonres.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '28177', name: '미추홀구', sido: '인천광역시', short: '인천' }, { code: '26380', name: '사하구', sido: '부산광역시', short: '부산' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
/** 가짜 서버: calls 를 차례로(한 왕복에 여러 개도) 돌려주고 마지막에 final. 보낸 본문(start)·도구 결과를 기록 */
async function go(q, info, rounds, res, final, final2) { const seen = [], bodies = []; let k = 0, outs = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return res ? res(c) : { ok: true, value: { head: 'ok', rows: ['1. 가'] } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; bodies.push(b);
    if (k < rounds.length) { const cs = rounds[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: cs.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) }; }
    outs = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: (b.fix && final2) || final || '답이에요.' }; } });
  const E = { G, sggList, sidoList: IX.sido, today: '2026-12-27' };
  const r = await V2.create({ gw, E, TL }).handle(q, null, info || {}); return { seen, outs, bodies, r, hy: r && r.msgs && r.msgs[0] && r.msgs[0].hy, trace: r && r.trace }; }
(async () => {
  /* (가) 기간 이름 — 달 묶음 없음, 말한 그대로 */
  { const P = NR.periodKey ? null : null; }
  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-nonres.js'), 'utf8');
  t(/label: \/\^\(y\|ym\)\\d\/\.test\(key\) \? sp : said, span: sp/.test(src), "nonres 기간 이름 = '최근 2년'(달 묶음은 span 에만)");
  t(/n % 12 === 0 \? n \/ 12 \+ '년'/.test(src), "24개월 → '최근 2년'");
  /* (가) area_trades 기준 줄 = 맨 위 기간 줄(같은 해 끝 날짜는 연도까지 붙여) */
  { const AV = require('../assets/asst-view.js'), keep = AV.tradesFor;
    AV.tradesFor = async () => [{ cap: '서구 · 빌라(연립·다세대) 기간별 거래 수·중간값', months: [3, 1, 6, 12], fold: 1, rows: [['최근 3개월\n2026.08.24~11.23', '10건', '7,500만 원\n10건 기준', '832만 원']] }, { cap: '최근 계약 5건', rows: [['2026.11.23', '가']], note: '2026.08.24~2026.11.23 계약 공개 실거래 10건 기준' }];
    try { const rr = await AT.TOOLS.area_trades.run({ kind: 'apt', region: '광주 서구' }, { G });
      t(rr.ok && rr.asOf === '최근 3개월 2026.08.24~2026.11.23 계약', 'area_trades asOf = 맨 위 기간 줄 이름·날짜', rr.asOf); } finally { AV.tradesFor = keep; } }
  /* (가) 화면에서 뺀 순위표(시세 질문)의 기준 줄은 빼고, 보이는 표의 기준 줄만 */
  { const res = c => c.tool === 'nonres_rank' ? { ok: true, value: { head: '광주 서구 빌라 거래가 높은 거래 5건', rows: ['1. 서구 광천동 가빌라 — 2억 원 — 2026.11.23 계약'], total: 40 }, tbl: { cap: '순위', head: ['순위', '값'], rows: [['1. 서구 광천동 가빌라', '2억 원']] }, asOf: '최근 1년 2025.12.01~2026.11.23 계약' }
      : { ok: true, value: { head: '서구 · 빌라 기간별 거래 수·중간값', rows: ['최근 3개월 2026.08.24~11.23 · 10건'] }, tradeTables: [{ cap: '서구 · 빌라 기간별', head: ['기간', '거래 수'], rows: [['최근 3개월\n2026.08.24~11.23', '10건']], months: [3] }], asOf: '최근 3개월 2026.08.24~2026.11.23 계약' };
    const x = await go('광주 서구 빌라 시세 어때?', {}, [[['nonres_rank', { kind: 'villa', region: '광주 서구', metric: 'hi', n: 5 }], ['area_trades', { kind: 'villa', deal: 'sale', region: '광주 서구' }]]], res, '광주 서구 빌라는 최근 3개월 10건 거래됐어요.');
    if (process.env.DBG) console.log(JSON.stringify(x.trace).slice(0,800), JSON.stringify(x.hy).slice(0,1500));
    t(x.hy && JSON.stringify(x.hy.asOf) === JSON.stringify(['최근 3개월 2026.08.24~2026.11.23 계약']), '시세 질문: 뺀 순위표의 최근 1년 기준 줄 빠짐 — 기준 줄 하나', x.hy && x.hy.asOf);
    t(x.hy && !('_dropT' in x.hy), '임시 칸(_dropT)은 화면 자료에 남지 않음'); }
  /* (나) 같은 턴 같은 호출은 한 번만 — 다른 왕복·같은 왕복 모두, 키 순서 달라도 */
  { const x = await go('제천시 장락동 지목 대 토지 최근 3년 매매', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '제천시', dong: '장락동', months: 36, jimok: '대' }]], [['area_trades', { jimok: '대', months: 36, dong: '장락동', region: '제천시', deal: 'sale', kind: 'land' }]], [['area_trades', { kind: 'land', deal: 'sale', region: '제천시', dong: '장락동', months: 36, jimok: '대' }], ['area_trades', { kind: 'land', deal: 'sale', region: '제천시', dong: '장락동', months: 36, jimok: '대' }]]]);
    t(x.seen.filter(s => s[0] === 'area_trades').length === 1, '같은 인자 area_trades 4번 → 실제 실행 1번(qa1007)', x.seen.length);
    t((x.trace.tools || []).filter(n => n === 'area_trades').length === 1, '결과 목록(trace)에도 1번', x.trace.tools);
    t(x.outs.filter(o => o.value && /이미 불렀어요/.test(o.value.msg || '')).length >= 1, "되풀이 호출엔 '이미 불렀어요 — 앞 결과로 답'", x.outs); }
  { const A = ['nonres_rank', { kind: 'building', region: '부산 사하구', dong: '다대동', metric: 'hi', period: '최근 2년', n: 10 }];
    const x = await go('부산 사하구 다대동 통건물 매매 최근 2년', {}, [[A], [A]]);
    const rs = x.bodies.filter(b => b.kind === 'chat').map(b => b.round);
    t(rs.length === 3 && rs[1] === 2 && rs[2] === 4, "앞 차례 호출이 모두 되풀이면 다음 차례는 마지막 차례 번호(서버 tool_choice none — 도구 없이 답)", rs); }
  { const x = await go('달서구 월성동 공장 최근 3년과 최근 1년 비교', {}, [[['area_trades', { kind: 'factory', region: '달서구', dong: '월성동', months: 36 }]], [['area_trades', { kind: 'factory', region: '달서구', dong: '월성동', months: 12 }]]]);
    t(x.seen.filter(s => s[0] === 'area_trades').length === 2, '인자가 다르면 따로 실행', x.seen); }
  { let n = 0; const x = await go('달서구 월성동 공장 최근 3년', {}, [[['area_trades', { kind: 'factory', region: '달서구', dong: '월성동', months: 36 }]], [['area_trades', { kind: 'factory', region: '달서구', dong: '월성동', months: 36 }]]], c => (++n === 1 ? { ok: false, why: 'fail' } : { ok: true, value: { head: 'ok', rows: ['1'] } }));
    t(x.seen.length === 2, '앞 호출이 실패(fail)면 같은 인자라도 다시 실행', x.seen); }
  /* (나) 이어 묻기 조건 — 앞 턴의 지역·종류·금액(역할별)과 보증금÷매매가 */
  { const turns = [{ r: 'b', t: '안녕하세요' }, { r: 'u', t: '미추홀구 주안동 빌라 매매 2억 전세 1억 9천이면 위험해?' }, { r: 'b', t: '매매가 2억 원, 전세보증금 1억 9천만 원이면 위험도가 높아요.' }];
    const x = await go('보증보험 들 수 있어?', { turns, users: ['미추홀구 주안동 빌라 매매 2억 전세 1억 9천이면 위험해?', '보증보험 들 수 있어?'] }, [], null, '전세가율 95%라 90% 기준을 넘어요.');
    const st = x.bodies.find(b => b.start) || {}, s0 = st.start || {};
    const ctx = String(s0.ctx || ''), kn = String(s0.known || '');
    t(/사용자가 이 대화에서 말한 조건/.test(ctx) && /종류 빌라/.test(ctx) && /매매가 2억 원/.test(ctx) && /전세 보증금 1억 9,000만 원/.test(ctx) && /보증금 ÷ 매매가 95%/.test(ctx), 'x06 2턴: ctx 에 종류·매매가·전세 보증금·95%', ctx);
    t(/주안동/.test(ctx), 'x06 2턴: ctx 에 지역(동)', ctx);
    t(/90% 이하/.test(ctx) && /결론부터/.test(ctx), '기준선과 비교한 결론부터 — 안내', ctx);
    t(!kn, 'v1 칸(기억한 조건 known)은 쓰지 않음 — ctx 에만', kn);
    t(x.hy && /95%/.test(x.hy.t), "답의 '95%'가 숫자 검사에서 빠지지 않음", x.hy && x.hy.t); }
  { const x = await go('광주 서구 빌라 시세 어때?', { turns: [{ r: 'b', t: '안녕하세요' }] }, []);
    const s0 = (x.bodies.find(b => b.start) || {}).start || {}; t(!/사용자가 이 대화에서 말한 조건/.test(String(s0.ctx || '')) && !s0.known, '첫 질문에는 조건 줄 없음', s0); }
  /* (다) 순위 결과 lead 안내 */
  { const x = await go('부산 사하구 다대동 통건물 매매 최근 2년', {}, [[['nonres_rank', { kind: 'building', region: '부산 사하구', dong: '다대동', metric: 'hi', period: '최근 2년', n: 10 }]]], () => ({ ok: true, value: { head: '부산 사하구 다대동 최근 2년 건물 거래가 높은 거래 10건', rows: ['1. 사하구 다대동 — 72억 원 — 2024.12.26 계약'], total: 14 } }));
    const o = x.outs.find(z => z.value && z.value.lead); t(o && /total 14건/.test(o.value.lead) && /1위의 금액·계약일/.test(o.value.lead) && /첫 문단/.test(o.value.lead), 'nonres_rank 결과에 첫 문단 핵심 숫자 안내(qa0106)', x.outs); }
  /* 숫자 검사: 도구 '2023.12.24~2026.12.23'(JSON 글 안 '\\n' 뒤 날짜 포함)과 답의 같은 날짜는 근거 있음 — 재작성 왕복 없음(qa0807) · 없는 날짜는 그대로 걸림 */
  { const src = JSON.stringify({ ok: true, value: { rows: ['평택시 비전동 · 토지 기간별 거래 수·중간값\n최근 3년 2023.12.24~2026.12.23 · 21건', '최근 계약\n2026.07.12 · 228.2㎡ · 2억 7,600만 원'] } });
    const g1 = LLM.numGuard('국토교통부 실거래 2023.12.24~2026.12.23에 21건이고 2026.07.12 계약은 2억 7,600만 원이에요.', [src], []);
    const g2 = LLM.numGuard('국토교통부 실거래 2026.11.30 계약 21건이에요.', [src], []);
    t(!g1.dropped.length && g2.dropped.length === 1, '숫자 검사: 기간 날짜 짝 근거 인정 · 없는 날짜는 뺌', [g1.dropped, g2.dropped]); }
  /* 7회차 qa0402-1: '가장 넓은' 비교는 화면이 표 전체로(fit 줄은 계약 적은 후보를 빼고 고른 것 — '(1366-4)가 가장 넓다'는 틀림, 1366-2 공동주택 63.6㎡) */
  { const IT = [['(1366-4)', 47.9, 500, 43, 2, false], ['(1347-7)', 25.5, 300, 38, 16, false], ['대연빌딩', 25.4, 200, 35, 2, false], ['용봉동 1366-2 공동주택', 63.6, 500, 65, 1, true]].map(([name, area, dep, rent, n12, thin]) => ({ gu: '북구', dong: '용봉동', name, kind: '오피스텔', area, dep, price: dep, rent, n12, thin }));
    const x = await go('광주광역시 북구 용봉동 오피스텔 보증금 2천 이하 월세 65 이하', {}, [[['budget_search', { kind: 'offi', deal: 'wolse', region: '광주광역시 북구', dong: '용봉동', dep_max: 2000, rent_max: 65 }]]], () => ({ ok: true, value: { head: '용봉동 오피스텔 월세', rows: ['1. (1366-4)'], fit: ['1. (1366-4) — 이런 경우에 적합: 조금이라도 넓은 집이 필요할 때'], items: IT, total: 4 } }));
    const o = x.outs.find(z => z.value && z.value.extremes), L = o ? o.value.extremes.list : [];
    t(L.some(l => /^가장 넓은 곳: 표 4번째 용봉동 ○ 공동주택 전용 63\.6㎡ — 계약 1건이라 참고용$/.test(l)) && L.some(l => /^월세가 가장 낮은 곳: 표 3번째 대연빌딩 월 35만 원$/.test(l)) && L.some(l => /^계약이 가장 많은 곳: 표 2번째 \(○\) 16건$/.test(l)), "목록 '가장 ○○' = 표 전체 기준(가장 넓은 63.6㎡·월세 최저 35만·계약 최다 16건)", L); }
  /* 바로가기: 보증보험·깡통 이어 묻기는 전월세 주제 + 전세 안전 점검(x06 2턴) */
  { const AV = require('../assets/asst-view.js'), sc = AV.shortcuts([{ tool: 'lease_calc', args: { calc: 'jeonse_safety', region: '미추홀구' }, r: { ok: true } }], '보증보험 들 수 있어?', { G, sggList, sidoList: IX.sido, ctxAll: '미추홀구 주안동 빌라 매매 2억 전세 1억 9천이면 위험해?' }), sc0 = AV.shortcuts([{ tool: 'lease_calc', args: { calc: 'jeonse_safety', region: '미추홀구' }, r: { ok: true } }], '보증보험 들 수 있어?', { G, sggList, sidoList: IX.sido });
    t(sc.some(l => l.href === 'jeonse/safety/') && sc.some(l => /^jeonse\/\?k=v/.test(l.href)), "'보증보험 들 수 있어?'(앞 말 빌라) → 전세 안전 점검·빌라 전월세 시세 바로가기", sc);
    t(sc0.some(l => l.href === 'jeonse/safety/') && !sc0.some(l => /^jeonse\/\?/.test(l.href)), '종류를 모르면 전세 안전 점검만(아파트 전월세로 단정하지 않음 — #926)', sc0); }
  /* 8회차 l133 LOCAL: 가격 판단 질문에 AI 가 다른 도구(building_price)를 먼저 부르면 화면이 price_check 를 사용자 말(종류·지역·면적·금액)로 보장 */
  { const x = await go('순천시 빌라 전용 50㎡ 2억 5천에 나왔는데 적당한 가격이야?', {}, [[['nonres_rank', { region: '순천시', kind: 'villa' }]]], c => c.tool === 'price_check' ? { ok: true, value: { head: '이 매물 2억 5,000만 원은 순천시 같은 종류 최근 3개월 가운데값보다 높은 편이에요' } } : { ok: true, value: { head: '건물 시세' } });
    const pc = x.seen.find(s0 => s0[0] === 'price_check'), o = x.outs.find(z => z.value && z.value.price_ref);
    t(pc && pc[1].kind === 'villa' && /순천/.test(pc[1].region) && pc[1].price === 25000 && pc[1].area === 50, '가격 판단: price_check 를 사용자 말로 보장(빌라·순천·2억 5천·50㎡)', x.seen);
    t(o && /높은 편/.test(o.value.price_ref.head), '다른 도구 결과에 price_ref(결론 첫 문장)', x.outs);
    const y = await go('순천시 빌라 시세 알려줘', {}, [[['area_trades', { region: '순천시', kind: 'villa' }]]], () => ({ ok: true, value: { head: 'h' } }));
    t(!y.seen.some(s0 => s0[0] === 'price_check'), '가격 판단이 아닌 시세 질문에는 부르지 않음', y.seen); }
  /* 9회차 DQ5 한계: '참고값'·'판단할 수는 없고'만 있는 숫자 답에도 한계 한 줄(대화 품질 기준과 같은 낱말) · 주택 수별 경우 계산(cases)도 */
  { const x = await go('두산위브지웰시티2차 전세는 얼마야?', {}, [[['area_trades', { kind: 'apt', deal: 'rent', region: '창원시' }]]], () => ({ ok: true, value: { head: 'h', rows: ['r'] } }), '전세 신규 계약 가운데값은 5억 5,000만 원이에요. 갱신 포함 참고값은 5억 3,000만 원이에요.');
    t(x.hy && /매물 호가와는 다를 수 있어요/.test(x.hy.t), "'참고값'만 있는 답에도 한계 한 줄", x.hy && x.hy.t);
    const y = await go('살 때 취득세는 얼마야?', {}, [[['acq_tax', { price: 39000 }]]], () => ({ ok: true, value: { total: 429, head: '취득세 429만 원' } }), '1주택이면 429만 원이에요.');
    t(y.hy && /신고 전에 확인이 필요해요/.test(y.hy.t), '주택 수별 경우 계산(need+cases) 답에도 세금 한계 한 줄', y.hy && y.hy.t); }
  /* 독립 QA #903 8134930418 반례 ①~③: 문서 이름(등기·등기부등본·건축물대장)만 나온 숫자 답에도 도구별 한계 한 줄 · 빈 cases 는 대상 아님 */
  { const A1 = await go('취득세 얼마?', {}, [[['acq_tax', { price: 39000, own: 'none' }]]], () => ({ ok: true, value: { total: 429, fee: 10, head: '취득세 429만 원 · 등기 수수료 10만 원' } }), '취득세는 429만 원, 등기 수수료는 10만 원이에요.');
    t(A1.hy && /신고 전에 확인이 필요해요/.test(A1.hy.t), "① '등기 수수료' → 세금 한계 줄 유지", A1.hy && A1.hy.t);
    const A2 = await go('서울 강남구 5억 아파트 무주택 연봉 6천이면 대출은?', {}, [[['loan_limit', { price: 50000, income: 6000, own: 'none', region: '강남구' }]]], () => ({ ok: true, value: { max: 30000, head: '대출 한도 3억 원' } }), '대출 한도는 3억 원이고 등기부등본을 제출해요.');
    t(A2.hy && /은행 심사로 정해져요/.test(A2.hy.t), "② '등기부등본을 제출해요' → 대출 한계 줄 유지", A2.hy && A2.hy.t);
    const A3 = await go('시세는?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '최근 3개월 가운데값 5억 원', med: 50000, rows: ['r'] } }), '실거래 가운데값은 5억 원이고 건축물대장은 아파트예요.');
    t(A3.hy && /매물 호가와는 다를 수 있어요/.test(A3.hy.t), "③ '건축물대장은 아파트예요' → 시세 한계 줄 유지", A3.hy && A3.hy.t);
    const A4 = await go('시세는?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '최근 3개월 가운데값 5억 원', med: 50000, rows: ['r'] } }), '실거래 가운데값은 5억 원이에요. 신고된 과거 거래라 지금 매물 가격과 다를 수 있어요.');
    t(A4.hy && !/매물 호가와는 다를 수 있어요/.test(A4.hy.t), '같은 종류 한계(과거 신고·매물 가격 차이)가 이미 있으면 붙이지 않음', A4.hy && A4.hy.t);
    /* 독립 QA #903 8135681434 확장 반례 5건: 범위 설명 낱말('기준이며'·'별도로'·'포함하지 않')은 한계가 아님 → 도구별 한계 줄 */
    const C1 = await go('취득세 얼마?', {}, [[['acq_tax', { price: 39000, own: 'none' }]]], () => ({ ok: true, value: { total: 429, head: '취득세 429만 원' } }), '1주택 기준이며 취득세는 429만 원이에요.');
    t(C1.hy && /신고 전에 확인이 필요해요/.test(C1.hy.t), "'1주택 기준이며' → 세금 한계 줄", C1.hy && C1.hy.t);
    const C2 = await go('서울 강남구 5억 아파트 무주택 연봉 6천이면 대출은?', {}, [[['loan_limit', { price: 50000, income: 6000, own: 'none', region: '강남구' }]]], () => ({ ok: true, value: { max: 30000, dep: 1000, head: '대출 한도 3억 원 · 보증금 1,000만 원' } }), '대출 한도는 3억 원이고 보증금은 별도로 1,000만 원이에요.');
    t(C2.hy && /은행 심사로 정해져요/.test(C2.hy.t), "'보증금은 별도로' → 대출 한계 줄", C2.hy && C2.hy.t);
    const C3 = await go('시세는?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '최근 3개월 전용 84㎡ 가운데값 5억 원', med: 50000, rows: ['r'] } }), '전용 84㎡ 기준이며 실거래 가운데값은 5억 원이에요.');
    t(C3.hy && /매물 호가와는 다를 수 있어요/.test(C3.hy.t), "'전용 84㎡ 기준이며' → 시세 한계 줄", C3.hy && C3.hy.t);
    const C4 = await go('거래량은?', {}, [[['trade_volume', { kind: 'apt', region: '강남구' }]]], () => ({ ok: true, value: { now: 24, yago: 12, head: '거래량 24건 · 1년 전 12건' } }), '거래량은 지난해 12건을 기준으로 비교했으며 올해는 24건, 전월세는 별도로 집계했어요.');
    t(C4.hy && /단정하긴 어려워요/.test(C4.hy.t), "'기준으로 비교했으며·별도로 집계' → 거래량 한계 줄", C4.hy && C4.hy.t);
    const C5 = await go('취득세 얼마?', {}, [[['acq_tax', { price: 39000, own: 'none' }]]], () => ({ ok: true, value: { total: 429, head: '취득세 429만 원' } }), '취득세는 429만 원이고 대출금에는 취득세를 포함하지 않아요.');
    t(C5.hy && /신고 전에 확인이 필요해요/.test(C5.hy.t), "'포함하지 않아요' → 세금 한계 줄", C5.hy && C5.hy.t);
    const C6 = await go('서울 강남구 5억 아파트 무주택 연봉 6천이면 대출은?', {}, [[['loan_limit', { price: 50000, income: 6000, own: 'none', region: '강남구' }]]], () => ({ ok: true, value: { max: 30000, head: '대출 한도 3억 원' } }), '대출 한도는 3억 원이에요. 실제 한도는 은행 심사에 따라 달라요.');
    t(C6.hy && !/은행 심사로 정해져요/.test(C6.hy.t), '이미 있는 은행 심사 안내는 그대로(겹쳐 붙이지 않음)', C6.hy && C6.hy.t); }
  /* 독립 QA #903 8136286214: 대상 낱말만('매물 가격은 …', '관리비는 … 달라질 수 있어요')은 한계가 아님 · 세금+대출 혼합은 둘 다 */
  { const D1 = await go('시세 얼마?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '최근 3개월 가운데값 5억 원 · 매물 5억 5,000만 원', med: 50000, ask: 55000, rows: ['r'] } }), '실거래 가운데값은 5억 원이며 매물 가격은 5억 5,000만 원이에요.');
    t(D1.hy && /매물 호가와는 다를 수 있어요/.test(D1.hy.t), "'매물 가격은 …'만 있으면 시세 한계 줄", D1.hy && D1.hy.t);
    const D2 = await go('서울 강남구 5억 아파트 무주택 연봉 6천이면 취득세랑 대출은?', {}, [[['acq_tax', { price: 50000, own: 'none' }], ['loan_limit', { price: 50000, income: 6000, own: 'none', region: '강남구' }]]], c => c.tool === 'acq_tax' ? { ok: true, value: { total: 429, head: '취득세 429만 원' } } : { ok: true, value: { max: 30000, head: '대출 한도 3억 원' } }, '취득세 429만 원, 대출 3억 원이에요. 관리비는 층에 따라 달라질 수 있어요.');
    t(D2.hy && /신고 전에 확인이 필요해요/.test(D2.hy.t) && /은행 심사로 정해져요/.test(D2.hy.t), "'관리비는 … 달라질 수 있어요'는 세금·대출 한계가 아님 → 둘 다 붙임", D2.hy && D2.hy.t); }
  /* 독립 QA #911 8136968543 반례 3건: 같은 문장 안 '…이고 관리비는 층에 따라 달라질 수 있어요'는 시세·세금·대출 한계가 아님 · 같은 절의 실제 한계는 그대로 인정 */
  { const E1 = await go('시세 얼마?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '매물 5억 원', med: 50000, rows: ['r'] } }), '매물 가격은 5억 원이고 관리비는 층에 따라 달라질 수 있어요.');
    t(E1.hy && /매물 호가와는 다를 수 있어요/.test(E1.hy.t), "① '매물 가격은 …이고 관리비는 … 달라질' → 시세 한계 줄", E1.hy && E1.hy.t);
    const E2 = await go('취득세 얼마?', {}, [[['acq_tax', { price: 39000, own: 'none' }]]], () => ({ ok: true, value: { total: 429, head: '취득세 429만 원' } }), '취득세는 429만 원이고 관리비는 층에 따라 달라질 수 있어요.');
    t(E2.hy && /신고 전에 확인이 필요해요/.test(E2.hy.t), "② '취득세는 …이고 관리비는 … 달라질' → 세금 한계 줄", E2.hy && E2.hy.t);
    const E3 = await go('서울 강남구 5억 아파트 무주택 연봉 6천이면 대출 얼마?', {}, [[['loan_limit', { price: 50000, income: 6000, own: 'none', region: '강남구' }]]], () => ({ ok: true, value: { max: 30000, head: '대출 한도 3억 원' } }), '대출 한도는 3억 원이고 관리비는 층에 따라 달라질 수 있어요.');
    t(E3.hy && /은행 심사로 정해져요/.test(E3.hy.t), "③ '대출 한도는 …이고 관리비는 … 달라질' → 대출 한계 줄", E3.hy && E3.hy.t);
    const E4 = await go('취득세 얼마?', {}, [[['acq_tax', { price: 39000, own: 'none' }]]], () => ({ ok: true, value: { total: 429, head: '취득세 429만 원' } }), '취득세는 429만 원이고, 세액은 주택 수에 따라 달라질 수 있어요.');
    t(E4.hy && !/신고 전에 확인이 필요해요/.test(E4.hy.t), '같은 절에 세금 한계가 있으면 겹쳐 붙이지 않음', E4.hy && E4.hy.t); }
  /* 매물 가격 판단: 건물을 특정 못 하면(why:args·notfound·need) 같은 지역·같은 종류 실거래 가운데값과 견줌(4회차 s083·s001·s120) */
  { const res = c => c.tool === 'price_check' ? { ok: false, why: 'args' } : c.tool === 'area_trades' ? { ok: true, value: { head: '영통구 · 단독·다가구', rows: ['최근 3개월 2026.09.25~12.24 · 12건'] }, asOf: '최근 3개월 2026.09.25~2026.12.24 계약', tradeTables: [{ cap: '기간별', head: ['기간(계약일)', '거래 수', '거래가 중간값', '대지면적 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.09.25~12.24', '12건']], months: [3, 1, 6, 12] }, { cap: '최근 계약', rows: [], sum: { n: 12, mn: 12, med: 50000, umed: 0 } }] } : { ok: true, value: {} };
    const x = await go('수원시 영통구 단독주택 사 억에 나왔는데 싼 거야?', {}, [[['price_check', { kind: 'house', region: '수원시 영통구', price: 40000 }]]], res, '이 매물 4억 원은 가운데값 5억 원(12건)보다 20% 낮아요.');
    const o = x.outs.find(z => z.value && z.value.fallback === 'area');
    t(o && o.value.cmp.med === 50000 && o.value.cmp.diff_pct === -20 && /최근 3개월 2026\.09\.25~2026\.12\.24 계약/.test(o.value.head) && /12건/.test(o.value.head) && /낮은 편/.test(o.value.head), '단독 4억: 같은 지역 단독 가운데값 5억과 비교(-20%·기간·건수)', x.outs);
    t(x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].kind === 'house' && s0[1].deal === 'sale'), 'area_trades kind house 매매로 조회', x.seen); }
  /* 9회차 DQ1·DQ4: 열린 질문 후보 답에 고른 기준 한 문장·목적별 두 줄(표 값 그대로)이 없으면 붙임 · 이미 있으면 그대로 */
  { const IT = [['가빌라', 40.1, 9000, 0, 5], ['나빌라', 59.8, 9800, 0, 2], ['다빌라', 33.2, 7500, 0, 9]].map(([name, area, price, rent, n12]) => ({ gu: '부평구', dong: '부평동', name, kind: '빌라', area, price, dep: price, n12 }));
    const R0 = () => ({ ok: true, value: { head: '인천 부평구 빌라 전세 1억 원 이하 — 실제 계약된 곳 3곳', rows: ['1. 가빌라'], items: IT, total: 3 } });
    const x = await go('그럼 일억 정도면 어디를 볼 수 있어?', {}, [[['budget_search', { deal: 'jeonse', region: '인천 부평구', kind: 'villa', max: 10000 }]]], R0, '부평구에서 전세 1억 원 안쪽 빌라는 3곳이 확인돼요.');
    t(x.hy && /인천 부평구 빌라 전세 1억 원 이하 조건을 기준으로 골랐어요\./.test(x.hy.t) && /\*\*목적별로 보면\*\*/.test(x.hy.t) && /실거주라면 면적·통근·학교 거리와 관리비를 먼저 보세요/.test(x.hy.t) && /예산을 아끼려면 같은 면적끼리 금액을 비교하고/.test(x.hy.t) && !/표 \d번째/.test(x.hy.t), '열린 질문: 고른 기준 한 문장 + 목적별 두 줄(표 값)', x.hy && x.hy.t);
    const y = await go('그럼 일억 정도면 어디를 볼 수 있어?', {}, [[['budget_search', { deal: 'jeonse', region: '인천 부평구', kind: 'villa', max: 10000 }]]], R0, '전세 1억 원 이하 기준으로 골랐어요. 실거주라면 가빌라가 맞아요. 투자라면 다빌라가 맞아요.');
    t(y.hy && !/조건을 기준으로 골랐어요/.test(y.hy.t) && !/목적별로 보면/.test(y.hy.t), '이미 기준·목적별이 있으면 붙이지 않음', y.hy && y.hy.t); }
  /* 독립 QA #904 8135217854 반례 4건: 질문 지표와 다른 후보를 추천하지 않음 · 상업용 임대료(kind rent)는 임대수익 갈래 · 소제목만 있고 1갈래면 빠진 갈래 보탬 */
  { const B = (items, extra) => () => ({ ok: true, value: Object.assign({ head: '후보 목록 — 2곳', rows: ['1. 가', '2. 나'], items, total: 2 }, extra || {}) });
    /* ① 갭투자 자기자금: A 4억−3억=1억, B 3억−1억=2억 → 가격 최저(B)가 아니라 자기자금 최소(A) */
    const IA = [{ gu: '부평구', dong: '부평동', apt: '합성A', name: '합성A', price: 40000, area: 84, n12: 3 }, { gu: '부평구', dong: '산곡동', apt: '합성B', name: '합성B', price: 30000, area: 84, n12: 3 }];
    let x = await go('인천 부평구 아파트 갭투자 2억 이하 어디가 자기자금 적게 들어?', {}, [[['budget_search', { deal: 'sale', region: '인천 부평구', kind: 'apt', max: 20000 }]]], B(IA, { gap_rank: { ranked_n: 2, min: { apt: '합성A', gap: 10000 }, top: [{ apt: '합성A', gap: 10000 }, { apt: '합성B', gap: 20000 }] } }), '인천 부평구 갭투자 후보 2곳을 봤어요.');
    t(x.hy && !/합성B/.test(x.hy.t) && !/금액이 가장 낮은 곳/.test(x.hy.t) && /자기자금을 줄이려면 후보마다 매매가와 같은 평형 신규 전세의 차이를 비교/.test(x.hy.t), '① 갭투자 질문 → 가격 최저(합성B) 추천 없이 자기자금 비교 방법', x.hy && x.hy.t);
    /* ② 상업용 임대료(nonres_rank kind rent) → 실거주 갈래 없이 임대수익 갈래, 낮은 금액 후보 추천 없음 */
    const IR = [{ name: '합성상권A', kind: '중대형상가', price: 8.26, area: 0 }, { name: '합성상권B', kind: '중대형상가', price: 5.95, area: 0 }];
    x = await go('대전 유성구에서 임대료 높은 상권 어디야?', {}, [[['nonres_rank', { kind: 'rent', metric: 'pp', region: '대전 유성구' }]]], B(IR), '유성구 상권 임대료를 비교했어요. 임대료가 높은 곳은 공실도 함께 보세요.');
    t(x.hy && !/실거주라면/.test(x.hy.t) && !/가장 낮은 곳/.test(x.hy.t) && /임대수익이 목적이라면/.test(x.hy.t), '② 상업용 임대료 질문 → 실거주·최저가 추천 없이 임대수익 갈래', x.hy && x.hy.t);
    /* ③ 보증금을 아끼고 싶은 월세: A 보증금 1000/월 60, B 보증금 100/월 70 → B */
    const IW = [{ gu: '부평구', dong: '부평동', apt: '합성월세A', name: '합성월세A', price: 1000, dep: 1000, rent: 60, area: 30, n12: 2 }, { gu: '부평구', dong: '부평동', apt: '합성월세B', name: '합성월세B', price: 100, dep: 100, rent: 70, area: 30, n12: 2 }];
    x = await go('인천 부평구 빌라 월세 80만 원 이하에서 보증금이 제일 적은 곳 어디야? 보증금을 아끼고 싶어.', {}, [[['budget_search', { deal: 'wolse', region: '인천 부평구', kind: 'villa', rent_max: 80 }]]], B(IW), '부평구 월세 빌라 후보 2곳이에요.');
    t(x.hy && /보증금을 아끼려면 같은 면적끼리 보증금을 비교/.test(x.hy.t) && !/합성월세A/.test(x.hy.t), '③ 보증금 질문 → 보증금 비교 방법(월세 최저 A 추천 안 함)', x.hy && x.hy.t);
    /* ④ 소제목만 있고 1갈래('실거주라면') → 그 소제목 아래에 빠진 갈래 보탬(소제목 하나) */
    x = await go('그럼 일억 정도면 어디를 볼 수 있어?', {}, [[['budget_search', { deal: 'jeonse', region: '인천 부평구', kind: 'villa', max: 10000 }]]], B([{ gu: '부평구', dong: '부평동', apt: '가빌라', name: '가빌라', price: 9000, area: 40, n12: 5 }, { gu: '부평구', dong: '부평동', apt: '나빌라', name: '나빌라', price: 7500, area: 33, n12: 2 }]), '전세 1억 원 이하 기준으로 골랐어요.\n\n**목적별로 보면**\n- 실거주라면 역을 확인하세요.');
    { const y = await go('그럼 일억 정도면 어디를 볼 수 있어?', {}, [[['budget_search', { deal: 'sale', region: '부산 해운대구', kind: 'offi', max: 10000 }]]], B([{ apt: '갑', name: '갑' }, { apt: '을', name: '을' }]), '해운대구 오피스텔 후보예요. 실거주라면 관리비를 보세요.');
      t(y.hy && /예산을 아끼려면 같은 면적끼리 금액을 비교하고, 같은 건물 최근 거래로 시세를 확인해 보세요\./.test(y.hy.t), '후보 값이 없어도 목적별 문장이 끝까지(LOCAL m01-3)', y.hy && y.hy.t); }
    t(x.hy && (x.hy.t.match(/목적별로 보면/g) || []).length === 1 && /실거주라면 역을 확인하세요\.\n- 예산을 아끼려면 같은 면적끼리/.test(x.hy.t) && !/실거주라면 넓은 곳/.test(x.hy.t), '④ 소제목+1갈래 → 같은 소제목 아래 빠진 갈래(예산)만 보탬', x.hy && x.hy.t); }
  /* 독립 QA #904 8135681693 확장 반례 3건: kind jeonse 는 주거 · 위험 낮은 곳 질문은 결론을 뒤집는 추천 없이 위험 점검 · 월세를 줄이려는 질문은 월세 갈래 */
  { const B = (items, extra) => () => ({ ok: true, value: Object.assign({ head: '후보 목록 — 2곳', rows: ['1. 가', '2. 나'], items, total: 2 }, extra || {}) });
    let x = await go(AT.TOOLS.nonres_rank.args.house_type ? '인천 부평구 아파트 전세 저렴한 곳 추천해줘' : '인천 부평구 전세 저렴한 곳 추천해줘', {}, [[['nonres_rank', Object.assign({ kind: 'jeonse', metric: 'lo', region: '인천 부평구' }, AT.TOOLS.nonres_rank.args.house_type ? { house_type: 'apt' } : {})]]], B([{ name: '합성전세B', area: 59, price: 9000 }, { name: '합성전세A', area: 84, price: 11000 }]), '부평구 아파트 전세 후보 2곳이에요.');
    t(x.hy && !/임대수익이 목적이라면|시세차익·개발/.test(x.hy.t) && /실거주라면/.test(x.hy.t), "N1 nonres_rank kind 'jeonse'(주거 전세) → 상업용 갈래 아님", x.hy && x.hy.t);
    x = await go('인천 부평구 아파트 갭투자 2억 이하에서 보증금 반환 위험 낮은 곳 어디야?', {}, [[['budget_search', { deal: 'sale', region: '인천 부평구', kind: 'apt', max: 20000 }]]], B([{ apt: '위험합성A', name: '위험합성A', price: 30000, area: 84 }, { apt: '합성B', name: '합성B', price: 40000, area: 84 }], { gap_rank: { min: { apt: '위험합성A', gap_real: -2000 }, top: [{ apt: '위험합성A', gap_real: -2000 }] } }), '위험합성A는 전세가 매매가보다 높아 제외하고, 합성B를 추가로 점검해 보세요.');
    t(x.hy && /위험합성A는 전세가 매매가보다 높아 제외/.test(x.hy.t) && !/위험합성A부터/.test(x.hy.t) && !/자기자금을 줄이려면/.test(x.hy.t) && /보증금을 지키는 게 먼저라면/.test(x.hy.t), 'N2 위험 낮은 곳 질문 → AI 결론 유지·위험 점검 갈래', x.hy && x.hy.t);
    x = await go('보증금 1000만 원 이하에서 월세가 제일 낮은 곳 어디야? 월세를 줄이고 싶어.', {}, [[['budget_search', { deal: 'wolse', region: '인천 부평구', kind: 'villa', max: 1000 }]]], B([{ apt: 'A', name: 'A', price: 1000, dep: 1000, rent: 60, area: 30 }, { apt: 'B', name: 'B', price: 100, dep: 100, rent: 70, area: 30 }]), '월세가 가장 낮은 곳은 A예요.');
    t(x.hy && /월세 부담을 줄이려면/.test(x.hy.t) && !/보증금을 아끼려면/.test(x.hy.t), 'N3 월세를 줄이려는 질문 → 월세 갈래(보증금 절약 권유 없음)', x.hy && x.hy.t); }
  /* 10회차 s061 등: 거래량 답 첫 문단에 기간 공통 규칙의 최근 3개월 거래 수(실제 날짜) */
  { const AT0 = { ok: true, value: { head: 'h', rows: ['r'] }, asOf: '최근 3개월 2026.09.23~2026.12.22 계약', tradeTables: [{ cap: '남구 · 빌라(연립·다세대) 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 3개월\n2026.09.23~12.22', '22건', '1억 9,600만 원\n22건 기준']], months: [3] }] };
    const x = await go('울산 남구 빌라 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'villa', region: '울산 남구' }]]], c => c.tool === 'area_trades' ? AT0 : { ok: true, value: { now: 33, yago: 46, pct: -28 } }, '울산 남구 빌라 매매 거래량은 신고가 마감된 최근 3개월 기준 33건이고, 1년 전보다 -28%예요.');
    t(x.hy && /^남구 빌라\(연립·다세대\) 최근 3개월\(2026\.09\.23~2026\.12\.22 계약\) 거래는 22건이에요\. 울산 남구/.test(x.hy.t.replace(/^[^가-힣]*/, '')), '거래량: 첫 문장에 기간 공통 규칙 거래 수(22건·실제 날짜)', x.hy && x.hy.t); }
  /* 10회차 c4-1·s082-1·l101-1: 시세·가격 판단 질문에 기간표가 없는 도구(market_lookup·순위)로 답하면 화면이 같은 지역·종류 area_trades 맨 위 줄을 한 문장으로 */
  { const AT5 = { ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: '대전 유성구 · 오피스텔 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 3개월\n2026.09.25~12.24', '120건', '1억 5,000만 원\n120건 기준']], months: [3] }] };
    const x = await go('대전 유성구 오피스텔 시세 알려줘', {}, [[['public_stats', { topic: 'price', region: '대전 유성구' }]]], c => c.tool === 'area_trades' ? AT5 : { ok: true, value: { head: '유성구 오피스텔 시세 흐름' } }, '유성구 오피스텔은 역 가까운 곳이 비싼 편이에요.');
    t(x.hy && /최근 3개월\(2026\.09\.25~2026\.12\.24 계약\) 거래는 120건이고, 거래가 가운데값은 1억 5,000만 원이에요/.test(x.hy.t) && x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].kind === 'offi'), '시세 질문에 기간표 없는 자료(public_stats)를 받아 답함 → area_trades 맨 위 줄(120건·1억 5,000만 원)', x.hy && x.hy.t); }
  /* ChatGPT #914 HOLD 04:18Z ② 조건 보존 · 원래 반례(상가·통건물·가운데값만) */
  { const AT5 = { ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: '대전 유성구 · 오피스텔 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 3개월\n2026.09.25~12.24', '120건', '1억 5,000만 원\n120건 기준']], months: [3] }] };
    const R5 = c => c.tool === 'area_trades' ? AT5 : { ok: true, value: { head: '시세 흐름' } };
    let x = await go('대전 유성구 오피스텔 전세 시세 얼마야?', {}, [[['market_lookup', { q: '대전 유성구 오피스텔 전세 시세' }]]], R5, '전세 시세는 확인이 필요해요.');
    t(!x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].deal === 'sale') && x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].deal === 'rent'), "전세 시세 질문 → 전월세(deal rent)로, 매매(sale) 대표값은 부르지 않음", x.seen);
    x = await go('대전 유성구 오피스텔 취득세 얼마야? 가격은?', {}, [[['market_lookup', { q: '대전 유성구 오피스텔' }]]], R5, '취득세는 매매가에 따라 달라요.');
    t(!x.seen.some(s0 => s0[0] === 'area_trades'), '세금 질문에는 매매 대표값을 붙이지 않음', x.seen);
    x = await go('대전 유성구 전용 84㎡ 오피스텔 시세 얼마야?', {}, [[['market_lookup', { q: '대전 유성구 오피스텔' }]]], R5, '84㎡는 확인이 필요해요.');
    t(!x.seen.some(s0 => s0[0] === 'area_trades'), '면적을 말했으면 지역 전체 대표값을 붙이지 않음', x.seen);
    x = await go('대전 유성구 상가 시세 어때?', {}, [[['market_lookup', { q: '대전 유성구 상가' }]]], R5, '상가 시세는 위치마다 달라요.');
    t(x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].kind === 'shop'), "상가 시세 질문(낱말 '상가' = comm) → area_trades kind shop", x.seen);
    x = await go('대전 유성구 통건물 시세 어때?', {}, [[['market_lookup', { q: '대전 유성구 통건물' }]]], R5, '통건물 시세는 위치마다 달라요.');
    t(x.seen.some(s0 => s0[0] === 'area_trades' && s0[1].kind === 'building'), "통건물 시세 질문 → area_trades kind building", x.seen);
    x = await go('대전 유성구 오피스텔 시세 알려줘', {}, [[['area_trades', { kind: 'offi', deal: 'sale', region: '대전 유성구' }]]], R5, '유성구 오피스텔 거래가 가운데값은 1억 5,000만 원이에요.');
    t(x.hy && /이 가운데값 1억 5,000만 원은 최근 3개월\(2026\.09\.25~2026\.12\.24 계약\) 거래 120건 기준이에요/.test(x.hy.t), '가운데값만 말하고 건수·기간이 없으면 같은 묶음의 기간·건수 한 문장', x.hy && x.hy.t); }
  /* ChatGPT #914 HOLD: noTools(일반 AI 비교)에는 화면 자료를 부르지 않음 */
  { const seen = []; const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push(c.tool); return { ok: true, value: { head: 'h' }, tradeTables: [{ cap: 'c', months: [3], rows: [['최근 3개월\n2026.09.25~12.24', '120건', '1억 5,000만 원\n120건 기준']] }] }; } };
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => b.action === 'llmStatus' ? { ok: true, live: true } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '유성구 오피스텔은 역세권이 비싸요.' } });
    await V2.create({ gw, E: { G, sggList, sidoList: IX.sido, today: '2026-12-27' }, TL, noTools: () => true }).handle('대전 유성구 오피스텔 시세 알려줘', null, {});
    t(!seen.length, 'noTools 비교 모드: 화면이 area_trades 를 부르지 않음', seen); }
  /* 10회차 r2-3: 답 글의 '기준일은 (오늘)' → 자료의 가장 최근 계약일 */
  { const x = await go('은마 전세가율은?', {}, [[['area_trades', { kind: 'apt', deal: 'sale', region: '강남구' }]]], () => ({ ok: true, value: { head: '최근 3개월 가운데값 5억 원', rows: ['r'] }, asOf: '최근 3개월 2026.09.24~2026.12.23 계약' }), '전세가율은 22%예요. 기준일은 2026년 12월 27일이며, 실거래 기준이에요.');
    t(x.hy && /기준일은 2026년 12월 23일\(자료에 들어온 가장 최근 계약일\)이며/.test(x.hy.t) && !/2026년 12월 27일/.test(x.hy.t), "'기준일은 오늘' → 가장 최근 계약일(2026.12.23)", x.hy && x.hy.t); }
  /* 10회차 c2-3·m05-3·m11-3: 'N억이면 몇 평?' → 예산 ÷ 3.3㎡당 대표값 = 약 N평(표 값 그대로, 나눗셈만 화면) · 계산 못 한다는 문장은 뺌 */
  { const TL3 = [{ cap: '천안시 서북구 · 토지(전) 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '토지면적 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.09.24~12.23', '148건', '5,865만 원\n126건 기준', '35만 원']], months: [3, 12], cn: [[null, 148, 126, 148]] }];
    let x = await go('이 억면 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구', jimok: '전' }]]], () => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: TL3 }), '2억 원으로 살 수 있는 면적은 지금은 계산 결과를 확인할 자료가 없어 평수를 단정해 말씀드리기 어려워요.');
    t(x.hy && /^2억 원을 최근 3개월 토지면적 3\.3㎡당 가운데값 35만 원\(2026\.09\.24~2026\.12\.23 계약 · 148건\)으로 나누면 약 571평\(약 1,889㎡\)이에요\./.test(x.hy.t.replace(/^[^0-9]*/, '')) && !/단정해 말씀드리기 어려/.test(x.hy.t), "'이 억면 몇 평' → 2억 ÷ 3.3㎡당 35만 = 약 571평", x.hy && x.hy.t);
    x = await go('삼 억이면 몇 평 살 수 있어?', {}, [[['nonres_rank', { kind: 'land', region: '양평군', jimok: '전', metric: 'pp' }]]], () => ({ ok: true, value: { head: '양평군 땅(전) 3.3㎡당 높은 동', rows: ['1. 양평군 강상면 — 3.3㎡당 100만 원 · 최근 3개월 2026.09.29~2026.12.28 계약 7건', '2. 양평군 서종면 — 3.3㎡당 98만 원 · 최근 3개월 2026.09.29~2026.12.28 계약 5건', '3. 양평군 양서면 — 3.3㎡당 60만 원 · 최근 3개월 2026.09.29~2026.12.28 계약 4건'] } }), '이 자료만으로는 대표 단가를 하나로 정해 3억 원으로 살 수 있는 면적을 계산할 수 없어요.');
    t(x.hy && /3억 원을 앞서 본 곳들의 3\.3㎡당 60만 원~100만 원으로 나누면 약 300~500평/.test(x.hy.t) && !/계산할 수 없어요/.test(x.hy.t), "'삼 억이면 몇 평'(동별 순위만) → 약 300~500평 범위", x.hy && x.hy.t);
    x = await go('삼 억이면 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], () => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: TL3 }), '3억 원이면 약 857평이에요.');
    t(x.hy && !/나누면 약/.test(x.hy.t), '이미 평수를 말했으면 붙이지 않음', x.hy && x.hy.t); }
  /* ChatGPT #914 HOLD 04:18Z ① 금액 역할·지역 일치 */
  { const TL3 = [{ cap: '천안시 서북구 · 토지(전) 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '토지면적 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.09.24~12.23', '148건', '5,865만 원\n126건 기준', '35만 원']], months: [3, 12], cn: [[null, 148, 126, 148]] }], R3 = () => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: TL3 });
    let x = await go('대출은 2억이고 토지 매입 예산은 3억인데 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.');
    t(x.hy && !/나누면 약/.test(x.hy.t), "'대출 2억, 예산 3억' → 금액 표현이 둘이면 화면이 고르지 않음(AI 몫)", x.hy && x.hy.t);
    for (const q of ['토지 매입 예산 3억에서 대출 2억을 빼면 몇 평 살 수 있어?', '토지 매입 예산은 3억이고 대출 2억 추가하면 몇 평 살 수 있어?']) { x = await go(q, {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.');
      t(x.hy && !/나누면 약/.test(x.hy.t), `금액을 더하고 빼는 질문은 한 금액으로 계산 문장을 붙이지 않음: ${q}`, x.hy && x.hy.t); }
    /* 12/28 ChatGPT HOLD #914 재검증 반례 12개 + 같은 계열 변형: 금액끼리 관계(합산·얹기·포함·공제·제한 …)가 있으면 한 금액(3억)으로 강제 계산하지 않음 */
    for (const q of ['토지 매입 예산 3억에 대출 이억을 합산하면 몇 평 살 수 있어?', '예산 3억에 대출 이억 얹으면 몇 평 살 수 있어?', '예산 3억이랑 대출 이억 합하면 몇 평 살 수 있어?', '예산 3억에 대출 이억 포함하면 몇 평 살 수 있어?',
      '예산 3억에서 대출 이억을 제하면 몇 평 살 수 있어?', '예산 3억에서 대출 이억 공제하면 몇 평 살 수 있어?', '예산 3억에서 대출 이억 제한 금액으로 몇 평 살 수 있어?',
      '예산 3억에서 대출 이억 빼면 몇 평 살 수 있어?', '예산 3억에 대출 이억 추가하면 몇 평 살 수 있어?', '예산 3억에서 대출 이억 빼고 몇 평 살 수 있어?', '예산 3억에 대출 이억 더하면 몇 평 살 수 있어?', '예산 3억에서 대출 이억 뺀 나머지로 몇 평 살 수 있어?',
      /* 변형 — 단어 목록에 없는 관계 말 */
      '예산 3억에 대출 2억 보태면 몇 평?', '예산 3억에 대출 2억 끼면 몇 평?', '예산 3억에 대출 2억 감안하면 몇 평?', '예산 3억, 대출 2억 반영해서 몇 평?', '3억에 대출 2억 받으면 몇 평?', '3억으로 대출 2억 받아서 몇 평?',
      '예산 3억에 대출 2억 끌어오면 몇 평?', '예산 3억 대출 2억 총 몇 평?', '예산 3억에 대출 더 받으면 몇 평 살 수 있어?', '3억에 대출 끼고 몇 평 살 수 있어?', '예산 3억에 보증금 1억 더 얹으면 몇 평?', '3억과 2억을 합치면 몇 평?', '대출 2억을 3억에 더한 금액으로 몇 평?']) {
      x = await go(q, {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.');
      t(x.hy && !/나누면 약/.test(x.hy.t) && !/약 857평/.test(x.hy.t), `금액 관계가 있으면 3억 한 금액으로 강제 계산 안 함: ${q}`, x.hy && x.hy.t); }
    /* 금액 표현이 정확히 하나면 계산(유지) · 둘이면 화면은 계산하지 않고 AI 에 한 번 다시 쓰게(ChatGPT HOLD 09:18Z — 관계를 화면이 추정하지 않음) */
    for (const q of ['삼 억이면 몇 평 살 수 있어?', '토지 3억으로 몇 평 살 수 있어?', '3억 가지고 몇 평 살 수 있어?', '천안시 서북구 땅 3억이면 대략 몇 평 살 수 있을까요?', '그럼 예산 3억 정도면 몇 평이나 살 수 있어?']) {
      x = await go(q, {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.');
      t(x.hy && /약 857평/.test(x.hy.t) && /천안시 서북구 자료 기준/.test(x.hy.t), `금액 하나 → 3억 ÷ 35만 = 약 857평(어느 자료인지 밝힘): ${q}`, x.hy && x.hy.t); }
    for (const [q, a2, n0] of [['대출은 2억이고 토지 매입 예산은 3억인데 몇 평 살 수 있어?', '토지 매입에 쓸 돈은 3억 원이고, 35만 원으로 나누면 약 857평이에요.', '857'], ['대출 2억 있고 예산은 3억이면 몇 평 살 수 있어?', '두 돈을 모두 쓰면 5억 원이라 약 1,429평이에요.', '1,429'], ['보증금 1억 있는데 토지 예산 3억으로 몇 평 살 수 있어?', '예산 3억 원만 쓰면 약 857평이에요.', '857']]) {
      x = await go(q, {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.', a2);
      t(x.hy && x.bodies.filter(b => b.fix).length === 1 && x.hy.t.indexOf('약 ' + n0 + '평') >= 0 && !/나누면 약[^.]*자료 기준/.test(x.hy.t), `금액 둘 → AI 가 관계를 정해 계산(화면 삽입 없음): ${q}`, x.hy && x.hy.t); }
    x = await go('2억이나 3억이면 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '면적은 단가에 따라 달라요.');
    t(x.hy && !/나누면 약/.test(x.hy.t), '역할 모를 금액이 둘이면 계산하지 않음', x.hy && x.hy.t);
    x = await go('제주 제주시 토지 3억이면 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '제주시 자료가 없어 계산할 수 없어요.');
    t(x.hy && !/나누면 약/.test(x.hy.t) && /계산할 수 없어요/.test(x.hy.t), '질문 지역(제주시)과 다른 지역 자료로는 계산하지 않고 보류 문장 유지', x.hy && x.hy.t);
    x = await go('천안시 서북구 토지 3억이면 몇 평 살 수 있어?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }]]], R3, '예를 들어 전용 30평 집을 지으려면 땅이 더 필요해요.');
    t(x.hy && !/나누면 약/.test(x.hy.t) && /전용 30평/.test(x.hy.t), "AI 답에 이미 평수가 있으면('30평') 화면이 덧붙이지 않음", x.hy && x.hy.t);
    /* 직전 자료(양평) 뒤 제주 질문 — 이번 제주 자료 실패면 직전 값으로 계산하지 않음 */
    const RS = c => c.tool === 'nonres_rank' ? { ok: true, value: { head: '양평군 땅(전) 3.3㎡당 높은 동', rows: ['1. 양평군 강상면 — 3.3㎡당 100만 원 · 최근 3개월 2026.09.29~2026.12.28 계약 7건', '2. 양평군 양서면 — 3.3㎡당 60만 원 · 최근 3개월 2026.09.29~2026.12.28 계약 4건'] } } : { ok: false, why: 'empty' };
    const seen = []; let k = 0; const SC = [[['nonres_rank', { kind: 'land', region: '양평군', jimok: '전', metric: 'pp' }]], 'F', [['area_trades', { kind: 'land', deal: 'sale', region: '제주 제주시' }]], 'F'], FT = ['양평군 전 3.3㎡당은 강상면 100만 원, 양서면 60만 원이에요.', '제주시 자료가 없어 계산할 수 없어요.'];
    let fi = 0; const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push(c.tool); return RS(c); } };
    const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; const st = SC[k++];
      if (st === 'F') return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: FT[fi++] };
      return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: st.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) }; } });
    const A = V2.create({ gw, E: { G, sggList, sidoList: IX.sido, today: '2026-12-27' }, TL, retryMs: 0 });
    const r1 = await A.handle('양평군 전 3.3㎡당 시세 높은 동', null, {}), a1 = r1.msgs[0].hy.t;
    const r2 = await A.handle('제주 제주시 토지 3억이면 몇 평 살 수 있어?', null, { turns: [{ r: 'u', t: '양평군 전 3.3㎡당 시세 높은 동' }, { r: 'b', t: a1 }] }), a2 = r2.msgs[0].hy.t;
    t(!/300~500평|나누면 약/.test(a2) && /계산할 수 없어요|조회한 자료가 없어/.test(a2), '직전 양평 자료로 제주 질문을 계산하지 않음(보류 유지)', a2); }
  /* ChatGPT #914 HOLD 12/28 18:18 — 10건 전부 + 변형 */
  { const mk = (cap, lab, v) => () => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: cap || '천안시 서북구 · 토지 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '토지면적 3.3㎡당 중간값'], rows: [[(lab || '최근 3개월\n2026.09.24~12.23'), '148건', '5,865만 원\n126건 기준', v || '35만 원']], months: [3, 12] }] });
    const AR = o => [[['area_trades', Object.assign({ kind: 'land', deal: 'sale', region: '천안시 서북구' }, o || {})]]], F0 = '면적은 단가에 따라 달라요.', none = x => x.hy && !/나누면 약|857평|571평/.test(x.hy.t);
    let x;
    for (const [q, good] of [['토지 예산 3억과 3억을 합치면 몇 평 살 수 있어?', '총 6억 원으로 계산하면 약 1,714평이에요.'], ['토지 예산 2억에서 2억을 빼면 몇 평 살 수 있어?', '남은 금액 0원이라 살 수 있는 면적은 0평이에요.'], ['대출 2억 있고 이 돈과 예산 3억으로 몇 평 살 수 있어?', '합계 5억 원 기준 약 1,429평이에요.'], ['대출 2억 있고, 그 돈에 예산 3억을 보태면 몇 평 살 수 있어?', '합계 5억 원 기준 약 1,429평이에요.']]) {
      x = await go(q, {}, AR(), mk(), F0); t(none(x), `HOLD 다중 금액 → 화면 계산 없음: ${q}`, x.hy && x.hy.t);
      x = await go(q, {}, AR(), mk(), good); t(none(x) && x.hy.t.indexOf(good) >= 0 && !x.bodies.some(b => b.fix), `HOLD AI 정답 변형 → 오답을 덧붙이지 않고 그대로: ${q}`, x.hy && x.hy.t); }
    for (const [q, bad, good, sub] of [['천안시 서북구 성성동 지목 답 토지 3억이면 몇 평 살 수 있어?', { dong: '두정동', jimok: '전' }, { dong: '성성동', jimok: '답' }, '천안시 서북구 성성동 · 토지(답) 기간별 거래 수·중간값'], ['천안시 서북구 지목 답 토지 3억이면 몇 평 살 수 있어?', { jimok: '전' }, { jimok: '답' }, '천안시 서북구 · 토지(답) 기간별 거래 수·중간값'], ['천안시 서북구 토지 최근 1년 기준 3억이면 몇 평 살 수 있어?', { months: 3 }, { months: 12 }, '']]) {
      x = await go(q, {}, AR(bad), mk(), F0);
      /* 기간은 다시 부르게 막지 않고 말한 값으로 고쳐 실행(두 PR 원칙 통일 — 사용자에게 틀린 기간의 숫자가 나가지 않는다는 뜻은 그대로) · 동·지목은 지금처럼 막음 */
      if (bad.months) t(none(x) && x.seen.length === 1 && x.seen[0][1].months === good.months && x.outs.some(o => o.value && /최근 1년/.test(o.value.period_applied || '')), `HOLD 조건 다른 기간 → 말한 기간으로 다시 부르게·표 기간이 다르면 계산 없음: ${q}`, [x.hy && x.hy.t, x.seen, x.outs]);
      else t(none(x) && !x.seen.length && x.outs.some(o => o.why === 'cond_conflict' || /조건과 다른 자료/.test(JSON.stringify(o))), `HOLD 조건 다른 인자 → 조회 안 하고 다시 부르게·계산 없음: ${q}`, [x.hy && x.hy.t, x.seen, x.outs]);
      x = await go(q, {}, AR(bad).concat(AR(good)), mk(sub, good.months ? '최근 1년\n2025.12.24~2026.12.23' : ''), F0); t(x.hy && /약 857평/.test(x.hy.t) && x.seen.length === 1, `대조: 조건을 고쳐 부르면 계산: ${q}`, [x.hy && x.hy.t, x.seen]);
      x = await go(q, {}, AR(), mk(), F0); t(none(x), `변형: 조건을 빠뜨린 자료로도 계산하지 않음: ${q}`, x.hy && x.hy.t); }
    /* 변형 */
    x = await go('천안시 서북구 성성동 토지 3억이면 몇 평 살 수 있어?', {}, AR({ dong: '성성동' }), mk('천안시 서북구 · 토지 기간별 거래 수·중간값'), F0); t(none(x), '동 거래가 없어 구 전체로 넓힌 표 → 계산 없음', x.hy && x.hy.t);
    x = await go('천안시 서북구 토지 최근 1년 기준 3억이면 몇 평 살 수 있어?', {}, AR({ months: 12 }), mk(), F0); t(none(x), '표의 맨 위 기간이 물은 기간과 다르면 계산 없음', x.hy && x.hy.t);
    x = await go('천안시 서북구 토지 3억이면 몇 평 살 수 있어?', {}, AR({ dong: '두정동' }), mk(), F0); t(none(x), '묻지 않은 동으로 좁힌 자료 → 계산 없음', x.hy && x.hy.t);
    x = await go('3억이면 몇 평 살 수 있어?', { users: ['천안시 서북구 성성동 땅 시세'], turns: [{ r: 'u', t: '천안시 서북구 성성동 땅 시세' }, { r: 'b', t: '성성동 자료예요.' }] }, AR(), mk(), F0); t(none(x), '이어 묻기: 앞에서 말한 동(성성동)과 다른 범위 자료 → 계산 없음', x.hy && x.hy.t);
    x = await go('3억이면 몇 평 살 수 있어?', { users: ['천안시 서북구 성성동 땅 시세'], turns: [{ r: 'u', t: '천안시 서북구 성성동 땅 시세' }, { r: 'b', t: '성성동 자료예요.' }] }, AR({ dong: '성성동' }), mk('천안시 서북구 성성동 · 토지 기간별 거래 수·중간값'), F0); t(x.hy && /약 857평/.test(x.hy.t), '대조: 이어 묻기 같은 동이면 계산', x.hy && x.hy.t);
    x = await go('천안시 서북구 아파트 3억이면 몇 평 살 수 있어?', {}, AR(), mk(), F0); t(none(x), '종류(아파트 ↔ 토지)가 다르면 계산 없음', x.hy && x.hy.t);
    x = await go('천안시 서북구 토지 3억이면 몇 평 살 수 있어?', {}, AR(), mk(), '세금 1,400만 원을 빼고 2억 8,600만 원으로 봐야 해요.'); t(none(x), 'AI 가 다른 금액을 셈했으면 덧붙이지 않음', x.hy && x.hy.t);
    for (const q of ['3억의 절반이면 몇 평 살 수 있어?', '3억 절반으로 몇 평 살 수 있어?', '둘이 3억씩 모으면 몇 평 살 수 있어?', '세금 내고 남은 3억이면 몇 평 살 수 있어?', '이 돈과 3억이면 몇 평 살 수 있어?', '전세 3억이면 몇 평 살 수 있어?', '3억이면 세금 빼고 몇 평 살 수 있어?', '3억에서 세금 떼면 몇 평?', '집 팔아 3억 더하면 몇 평?', '토지 3억 3억이면 몇 평 살 수 있어?']) { x = await go(q, {}, AR(), mk(), F0); t(none(x), `금액 하나라도 다른 관계 말이 있으면 화면 계산 없음: ${q}`, x.hy && x.hy.t); }
    const F = require('../assets/asst-facts.js'), BJ = require('../assets/bjd.json');
    t(!F.argConflict('area_trades', { region: '천안시 서북구', dong: '두정동' }, '가격 변동 알려줘', BJ, '44133') && !F.argConflict('area_trades', { region: '대전 서구', dong: '둔산동' }, '가격 변동 알려줘', BJ, '30170') && !!F.argConflict('area_trades', { region: '대전 서구', dong: '둔산동' }, '대전 서구 변동 땅값', BJ, '30170') && !F.argConflict('area_trades', { region: '천안시 서북구', dong: '두정동' }, '성성동 말고 두정동 땅', BJ, '44133') && !F.argConflict('area_trades', { region: '천안시 서북구', months: 12 }, '5년 보유하면 어때', BJ, '44133') && !F.argConflict('nonres_rank', { region: '천안시 서북구', jimok: '대' }, '대지지분 큰 곳', BJ, '44133') && !F.argConflict('trade_volume', { jimok: 'farm' }, '천안 논 거래량', BJ, '44133'), '대조: 낱말이 비슷할 뿐이거나 조건이 맞으면 조회를 막지 않음'); }
  /* ChatGPT #914 HOLD 12/28 22:00 — 뺀 기간·못 읽은 수사를 조건으로 읽어 AI 의 맞는 조회를 막음. 실제 handle: 막지 않고 그 인자 그대로 조회 */
  { const mk = () => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: '천안시 서북구 · 토지 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 3개월\n2026.09.24~12.23', '148건', '5,865만 원\n126건 기준']], months: [3] }] });
    const seenA = [], go1 = async (q, a) => { seenA.length = 0; const x = await go(q, {}, [[['area_trades', Object.assign({ kind: 'land', deal: 'sale', region: '천안시 서북구' }, a)]]], c => { seenA.push(c.args); return mk(); }, '거래 자료예요.'); return x; }, P = '천안시 서북구 토지 ';
    for (const [q, a] of [['최근 3개월 말고 최근 열두 달 거래 알려줘', { months: 12 }], ['최근 3개월이 아니라 최근 일곱 달 거래 알려줘', { months: 7 }], ['최근 1년 말고 최근 석 달 거래 알려줘', { months: 3 }], ['최근 1년 거래 알려줘', { months: 12 }],
      /* 변형: 전환·범위·다른 뜻의 기간·조건이 둘 */
      ['최근 3개월 대신 1년 거래 알려줘', { months: 12 }], ['최근 3개월에서 1년으로 늘려줘', { months: 12 }], ['최근 3개월은 너무 짧아 길게 보여줘', { months: 12, cond_said: '너무 짧아 길게' }], ['최근 3개월 거래가 적으면 넓혀줘', { months: 12, cond_said: '적으면 넓혀줘' }], ['최근 1년 반 거래 알려줘', { months: 18 }], ['최근 1년 6개월 거래 알려줘', { months: 18 }], ['최근 2년 3개월 거래 알려줘', { months: 27 }], ['최근 1년 6개월 거래 내역을 표로 보여줘', { months: 18 }], ['최근 2~3년 거래 알려줘', { months: 36 }], ['최근 서너 달 거래 알려줘', { months: 4 }], ['최근 3개월 전 거래 알려줘', { months: 12 }], ['최근 이 달 거래 알려줘', { months: 1 }], ['최근 세 달과 작년 거래 알려줘', { months: 12 }], ['최근 스물네 달 거래 알려줘', { months: 24 }], ['최근 이십사 개월 거래 알려줘', { months: 24 }],
      ['지목 답 말고 전 시세 알려줘', { jimok: '전' }], ['지목 전과 답 시세 알려줘', { jimok: '답' }], ['논이랑 밭 시세 알려줘', { jimok: '전' }], ['성성동 말고 두정동 시세 알려줘', { dong: '두정동' }], ['성성동 근처 시세 알려줘', { dong: '두정동', cond_said: '성성동 근처' }], ['성성동이 아닌 옆 동네 시세 알려줘', { dong: '두정동', cond_said: '옆 동네' }]]) {
      const x = await go1(P + q, a), k = Object.keys(a)[0]; t(seenA.length === 1 && seenA[0][k] === a[k] && !x.outs.some(o => o.why === 'cond_conflict'), `HOLD·변형: AI 인자(${k}=${a[k]}) 그대로 조회: ${q}`, [seenA, x.outs]); }
    /* 대조: 조건이 하나로 확실하면 틀린 조건의 자료가 나가지 않음 — 동·지목은 막고 다시 부르게, 기간은 말한 값으로 고쳐 한 번만 실행하고 적용 기간을 알림 */
    const SAID = { '최근 3개월 거래 알려줘': 3, '최근 3개월': 3, '최근 1년 거래 알려줘': 12, '최근 석 달 시세 보여줘': 3, '최근 열두 달 거래 알려줘': 12, '최근 일곱 달 거래 알려줘': 7, '최근 반년 시세 어때?': 6, '최근 1년간 실거래가 알려주세요': 12, '최근 육 개월 동안 거래 좀 보여줘': 6 };
    for (const [q, a] of [['최근 3개월 거래 알려줘', { months: 12 }], ['최근 3개월', { months: 12 }], ['최근 1년 거래 알려줘', { months: 3 }], ['최근 석 달 시세 보여줘', { months: 12 }], ['최근 열두 달 거래 알려줘', { months: 3 }], ['최근 일곱 달 거래 알려줘', { months: 12 }], ['최근 반년 시세 어때?', { months: 12 }], ['최근 1년간 실거래가 알려주세요', { months: 3 }], ['최근 육 개월 동안 거래 좀 보여줘', { months: 12 }], ['지목 답 시세 알려줘', { jimok: '전' }], ['임야 시세 알려줘', { jimok: '대' }], ['용봉동 시세 알려줘', { region: '광주 북구', dong: '두암동' }]]) {
      const x = await go1((a.region ? '광주 북구 토지 ' : P) + q, a);
      if (a.months) t(seenA.length === 1 && seenA[0].months === SAID[q], `대조: 확실히 다른 기간으로는 조회하지 않고 말한 기간으로 다시 부르게: ${q} ↔ ${JSON.stringify(a)}`, [seenA, x.outs]);
      else t(!seenA.some(z => Object.keys(a).some(k => k !== 'region' && z[k] === a[k])) && x.outs.some(o => o.why === 'cond_conflict' || /조건과 다른 자료/.test(JSON.stringify(o))), `대조: 확실히 다른 조건은 막음: ${q} ↔ ${JSON.stringify(a)}`, [seenA, x.outs]); } }
  /* ChatGPT #914 4차 HOLD — 끝말이 달라도(표로·정리해서) 하나뿐인 기간은 지킴 · 맞는 인자·정정·비교는 그대로 · 이미 받은 뒤 다른 기간 비교는 허용 */
  { const TB = n => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: '천안시 서북구 · 토지 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [[n === 12 ? '최근 1년\n2025.12.24~2026.12.23' : '최근 3개월\n2026.09.24~2026.12.23', n === 12 ? '120건' : '30건', '5,865만 원']], months: [n || 3] }] });
    const P = '천안시 서북구 토지 ', C = m => ['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구', months: m }], go2 = (q, sc) => go(P + q, {}, sc, c => TB(c.args.months), '거래 자료예요.');
    for (const [q, w] of [['최근 3개월 거래 내역을 표로 보여줘', 3], ['최근 3개월만 거래 내역을 정리해서 보여줘', 3], ['최근 석 달 거래 내역을 표로 보여줘', 3], ['최근 3개월 거래 내역을 자세하게 알려줘', 3], ['최근 3개월 실거래를 그래프로 보여줘', 3], ['최근 1년 거래를 한눈에 정리해줘', 12]]) for (const m of [3, 12]) {
      const x = await go2(q, [[C(m)]]), T0 = JSON.stringify((x.hy || {}).tradeTables || []);
      t(x.seen.length === 1 && x.seen[0][1].months === w && T0.indexOf(w === 3 ? '120건' : '30건') < 0, `HOLD 4차: 말한 기간 자료만(${w}개월 ← ${m}): ${q}`, [x.seen, T0]); }
    let x = await go2('최근 3개월 거래 알려줘', [[C(3)], [C(12)]]); t(x.seen.map(z => z[1].months).join() === '3,12', '말한 기간을 받은 뒤 AI 가 견주려고 더 부른 기간은 그대로', x.seen);
    x = await go2('최근 3개월과 1년 비교해줘', [[C(3), C(12)]]); t(x.seen.map(z => z[1].months).join() === '3,12', '두 기간 비교는 둘 다 그대로', x.seen);
    x = await go2('최근 1년 거래 알려줘', [[C(3)], [C(12)]]); t(x.seen.length === 1 && x.seen[0][1].months === 12, '고친 조회와 같은 조회는 다시 하지 않음', x.seen);
    /* 핵심 숫자 보장: AI 가 자료를 못 받았거나 확인 못 했다고 답하면 화면이 대신 조회하지 않음 */
    for (const [res, say] of [[{ ok: false, why: 'nodata' }, '확인할 수 없어요.'], [{ ok: false, why: 'timeout' }, '지금은 자료를 못 받았어요.']]) { const y = await go('대전 유성구 오피스텔 시세 어때?', {}, [[['market_lookup', { q: '유성구 오피스텔' }]]], c => c.tool === 'market_lookup' ? res : TB(3), say);
      t(!y.seen.some(z => z[0] === 'area_trades'), `AI 조회 실패(${res.why})면 화면이 대신 조회하지 않음`, y.seen); } }
  /* ChatGPT #914 HOLD ③ 기준일: 대상마다 다르면 덮지 않음 · 세금 기준일은 그대로 */
  { const R2 = c => c.args.region === '양평군' ? { ok: true, value: { head: 'h', rows: ['r'] }, asOf: '최근 3개월 2026.09.26~2026.12.25 계약' } : { ok: true, value: { head: 'h', rows: ['r'] }, asOf: '최근 3개월 2026.09.24~2026.12.23 계약' };
    let x = await go('천안시와 양평군 토지 실거래 기준일은?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }], ['area_trades', { kind: 'land', deal: 'sale', region: '양평군' }]]], R2, '천안 기준일은 2026년 12월 27일이고, 양평 기준일은 2026년 12월 27일이에요.');
    t(x.hy && !/2026년 12월 25일\(자료에 들어온/.test(x.hy.t), '대상마다 계약일이 다르면 한 날짜(가장 최근)로 덮지 않음', x.hy && x.hy.t);
    x = await go('천안 토지 거래와 오늘 적용되는 세금 기준일은?', {}, [[['area_trades', { kind: 'land', deal: 'sale', region: '천안시 서북구' }], ['acq_tax', { kind: 'land', price: 20000 }]]], c => c.tool === 'acq_tax' ? { ok: true, value: { total: 920 }, asOf: '2026-12-27 규정 확인' } : R2(c), '실거래 기준일은 2026년 12월 23일이고, 세금 기준일은 2026년 12월 27일이에요.');
    t(x.hy && /세금 기준일은 2026년 12월 27일/.test(x.hy.t), '세금 기준일(오늘)은 계약일로 바꾸지 않음', x.hy && x.hy.t); }
  /* ChatGPT #914 HOLD 미해결: 거래량 '122건' 안의 '22건'을 같은 값으로 보지 않음 · 다른 기간(8~10월 22건)이면 기간 줄을 넣음 */
  { const TV = c => c.tool === 'area_trades' ? { ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: [{ cap: '울산 남구 · 빌라 기간별 거래 수·중간값', head: ['기간', '거래 수'], rows: [['최근 3개월\n2026.09.23~12.22', '22건', '1억 원\n22건 기준']], months: [3] }] } : { ok: true, value: { now: 122, yago: 100 } };
    let x = await go('울산 남구 빌라 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'villa', region: '울산 남구' }]]], TV, '울산 남구 빌라 거래는 122건으로 1년 전보다 늘었어요.');
    t(x.hy && /최근 3개월\(2026\.09\.23~2026\.12\.22 계약\) 거래는 22건이에요/.test(x.hy.t), "'122건'만 있으면 최근 3개월 22건 줄을 넣음", x.hy && x.hy.t);
    x = await go('울산 남구 빌라 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'villa', region: '울산 남구' }]]], TV, '울산 남구 빌라는 신고가 끝난 달 기준 22건이에요.');
    t(x.hy && /최근 3개월\(2026\.09\.23~2026\.12\.22 계약\) 거래는 22건이에요/.test(x.hy.t), "다른 기간의 '22건'(신고 끝난 달)이면 기간 줄을 넣음", x.hy && x.hy.t);
    x = await go('울산 남구 빌라 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'villa', region: '울산 남구' }]]], TV, '울산 남구 빌라는 최근 3개월(2026.09.23~12.22) 22건이에요.');
    t(x.hy && !/거래는 22건이에요\. 울산/.test(x.hy.t), '같은 기간·건수가 이미 있으면 그대로', x.hy && x.hy.t); }
  /* 투자 질문 지역 대표값 · 거래량 질문 최근 3개월 건수 — 같은 지역·종류 area_trades 맨 위 기간 줄 */
  { const AT0 = { ok: true, value: { head: 'h', rows: ['r'] }, asOf: '최근 3개월 2026.09.20~2026.12.19 계약', tradeTables: [{ cap: '수성구 · 빌라 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [['최근 3개월\n2026.09.20~12.19', '34건', '1억 7,250만 원\n34건 기준']], months: [3] }] };
    let x = await go('2억으로 포항시 남구 빌라 투자하면 괜찮을까?', {}, [[['nonres_rank', { kind: 'villa', region: '포항시 남구', price_max: 20000 }]]], c => c.tool === 'area_trades' ? AT0 : { ok: true, value: { head: '후보', rows: ['1. 가빌라 — 1억 9,000만 원'], total: 30 } });
    let o = x.outs.find(z => z.value && z.value.region_rep); t(o && /34건/.test(o.value.region_rep.line) && /1억 7,250만 원/.test(o.value.region_rep.line), '투자 질문: 후보 결과에 지역 대표값(맨 위 기간 줄)', x.outs);
    x = await go('대구 수성구 아파트 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'apt', region: '대구 수성구' }]]], c => c.tool === 'area_trades' ? AT0 : { ok: true, value: { now: 321, yago: 410 } });
    o = x.outs.find(z => z.value && z.value.recent_n); t(o && /최근 3개월 2026\.09\.20~12\.19 · 34건/.test(o.value.recent_n.line), '거래량 질문: 최근 3개월 거래 수(실제 날짜) 함께', x.outs);
    x = await go('대구 수성구 아파트 최근 6개월 거래량', {}, [[['trade_volume', { kind: 'apt', region: '대구 수성구', months: 6 }]]], c => c.tool === 'area_trades' ? AT0 : { ok: true, value: { now: 321 } });
    t(!x.outs.some(z => z.value && z.value.recent_n), '기간을 말했으면 붙이지 않음', x.outs); }
  { const x = await go('대구 수성구 아파트 거래량 요즘 어때?', {}, [[['trade_volume', { kind: 'apt', region: '대구 수성구', months: 1 }]]], () => ({ ok: true, value: { now: 881 } }));
    const c0 = x.seen.find(s0 => s0[0] === 'trade_volume'); t(c0 && c0[1].months == null, "거래량: 기간을 말하지 않으면 AI 의 months 를 빼서 기본(신고 끝난 최근 3개월)으로(s020)", x.seen); }
  /* 8회차 c0-1: '노원구 아파트 시세 어때?'(흐름 도구) — 지역 대표값을 사실 묶음(facts '지역 대표값 …')으로, 첫 문장 지시 */
  { const AT1 = { ok: true, value: { head: 'h', rows: ['r'] }, asOf: '최근 3개월 2026.09.23~2026.12.22 계약', tradeTables: [{ cap: '노원구 · 아파트 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '평형(공급) 기준 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.09.23~12.22', '1,191건', '6억 9,000만 원\n1,191건 기준', '2,821만 원'], ['최근 1년\n2025.12.23~2026.12.22', '4,000건', '6억 5,000만 원\n4,000건 기준', '2,700만 원']], months: [3, 12] }] };
    const x = await go('서울 노원구 아파트 시세 어때?', {}, [[['price_trend', { region: '노원구' }]]], c => c.tool === 'area_trades' ? AT1 : { ok: true, value: { head: '노원구 아파트 최근 30일 같은 집 비교 +1.8%' } });
    const o = x.outs.find(z => z.value && z.value.region_rep), fs = (o && o.facts) || [];
    t(fs.some(f => /^지역 대표값 최근 3개월 거래가 가운데값/.test(f.t) && f.v === '6억 9,000만 원' && /2026\.09\.23~2026\.12\.22 계약 · 1,191건/.test(f.s)) && fs.some(f => /거래 수/.test(f.t) && f.v === '1,191건') && !fs.some(f => /최근 1년/.test(f.t)), '시세 질문 흐름 결과: 지역 대표값(맨 위 기간 줄만) 사실 묶음', fs);
    t(/첫 문장은 이 지역 대표값/.test(o.value.region_rep.use), '시세 질문: 첫 문장 = 지역 대표값', o && o.value.region_rep);
    t(x.hy && /노원구 아파트 최근 3개월\(2026\.09\.23~2026\.12\.22 계약\) 거래는 1,191건이고, 거래가 가운데값은 6억 9,000만 원이에요/.test(x.hy.t), 'AI 가 흐름만 쓰면 첫 문단 뒤에 지역 대표값 한 문장', x.hy && x.hy.t); }
  /* 8회차 숫자 결합(s161·s120): 가격 판단 지역 비교 답 첫 문단에 맨 위 기간 줄(거래 수·거래가 가운데값)이 없으면 그 줄을 한 문장으로 · 이미 있으면 그대로 */
  { const TT = [{ cap: '제주시 · 빌라(연립·다세대) 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값', '전용면적 3.3㎡당 중간값'], rows: [['최근 3개월\n2026.09.24~12.23', '287건\n직거래 78건 포함', '2억 2,000만 원\n287건 기준', '1,071만 원']], months: [3, 1, 6, 12] }];
    const PC = c => c.tool === 'price_check' ? { ok: true, value: { fallback: 'area', kind: 'villa', price: 18000, area: 50, cmp: { basis: '전용면적 3.3㎡당', mine: 1190, med: 1071, n: 287, diff_pct: 11.1, diff_amt: 119, period: '최근 3개월 2026.09.24~2026.12.23 계약' }, head: 'h', rows: ['r'] }, tradeTables: TT } : { ok: false, why: 'nomatch' };
    const x = await go('제주시 빌라 전용 50㎡ 1억 8천에 나왔는데 적당한 가격이야?', {}, [[['price_check', { kind: 'villa', region: '제주시', area: 50, price: 18000 }]]], PC, '이 매물은 전용면적 3.3㎡당 1,190만 원으로 비교 기준보다 11.1% 높아요.\n\n다만 건물마다 달라요.');
    t(x.hy && /제주시 빌라\(연립·다세대\) 최근 3개월\(2026\.09\.24~2026\.12\.23 계약\) 거래는 287건이고, 거래가 가운데값은 2억 2,000만 원이에요\./.test(x.hy.t), '가격 판단: 첫 문단 뒤에 맨 위 기간 줄(거래 수·가운데값·실제 날짜)', x.hy && x.hy.t);
    const y = await go('제주시 빌라 전용 50㎡ 1억 8천에 나왔는데 적당한 가격이야?', {}, [[['price_check', { kind: 'villa', region: '제주시', area: 50, price: 18000 }]]], PC, '제주시 빌라 최근 3개월 거래가 가운데값은 2억 2,000만 원(287건)이에요.');
    t(y.hy && !/거래는 287건이고/.test(y.hy.t), '첫 문단에 이미 있으면 붙이지 않음', y.hy && y.hy.t);
    const z = await go('제주시 빌라 전용 50㎡ 1억 8천에 나왔는데 적당한 가격이야?', {}, [[['area_trades', { kind: 'villa', region: '제주시' }]]], c => ({ ok: true, value: { head: 'h', rows: ['r'] }, tradeTables: TT }), '제주시 빌라는 지역 기준보다 높은 편이에요.');
    t(z.hy && /거래는 287건이고, 거래가 가운데값은 2억 2,000만 원이에요/.test(z.hy.t), 'area_trades 로 답한 가격 판단도 같은 한 문장', z.hy && z.hy.t); }
  /* 열린 질문 답 모양 — 이번 후보 이름·후보별 이유·1위 심층·목적별(상가·건물은 임대수익·시세차익) */
  { const x = await go('삼억으로 부산 해운대구 상가 투자하면 괜찮을까?', {}, [[['nonres_rank', { kind: 'shop', region: '부산 해운대구', price_max: 30000 }]]], c => c.tool === 'area_trades' ? { ok: false, why: 'nomatch' } : { ok: true, value: { head: '후보', rows: ['1. 해운대구 우동 — 2억 9,000만 원', '2. 해운대구 중동 — 2억 8,000만 원', '3. 해운대구 좌동 — 2억 5,000만 원'], total: 30 } });
    const o = x.outs.find(z => z.value && z.value.answer_plan); t(o && /'해운대구 우동'·'해운대구 중동'·'해운대구 좌동'/.test(o.value.answer_plan) && /1위 자세히/.test(o.value.answer_plan) && /임대수익이 목적이라면/.test(o.value.answer_plan), '열린 질문: 답 모양(후보 이름·1위 심층·목적별)', o && o.value.answer_plan);
    const y = await go('부산 해운대구 상가 거래가 높은 순 보여줘', {}, [[['nonres_rank', { kind: 'shop', region: '부산 해운대구' }]]], () => ({ ok: true, value: { head: '후보', rows: ['1. 가 — 1억', '2. 나 — 2억'], total: 3 } }));
    t(!y.outs.some(z => z.value && z.value.answer_plan), '닫힌 질문(정렬해 보여줘)에는 붙이지 않음'); }
  /* 8회차 g01-1: 기준(가격대·정렬)을 말하지 않은 순위 질문 → 기본값임을 첫 문장에 밝히라고 · 금액을 말했으면 붙이지 않음 */
  { const R0 = c => c.tool === 'area_trades' ? { ok: false, why: 'nomatch' } : { ok: true, value: { head: '후보', rows: ['1. 중구 장충동1가 — 28억 원', '2. 중구 신당동 — 30억 원', '3. 중구 을지로 — 40억 원'], total: 10 } };
    const x = await go('서울 중구 꼬마빌딩 순위 알려줘', {}, [[['nonres_rank', { kind: 'building', region: '서울 중구', kkoma: 'y', n: 10 }]]], R0), o = x.outs.find(z => z.value && z.value.answer_plan);
    t(o && /말씀하지 않으셔서 기본으로/.test(o.value.answer_plan), "기준 없는 순위 질문: '기본으로 … 기준으로 골랐어요'", o && o.value.answer_plan);
    const y = await go('20억~100억원 사이 꼬마빌딩 투자가치 순위 10개 알려줘', {}, [[['nonres_rank', { kind: 'building', region: '서울 중구', kkoma: 'y', n: 10, price_min: 200000, price_max: 1000000 }]]], R0), o2 = y.outs.find(z => z.value && z.value.answer_plan);
    t(o2 && !/말씀하지 않으셔서 기본으로/.test(o2.value.answer_plan), '금액을 말했으면 기본값 문구 없음', o2 && o2.value.answer_plan); }
  { const AV = require('../assets/asst-view.js'); t(AV.topicOf([{ tool: 'budget_search', args: { deal: 'jeonse' } }], '그럼 삼억 오천 정도면 어디를 볼 수 있어?') === 'rent', '전세 예산 후보 → 전월세 바로가기 주제'); }
  /* 서버 지시문(답 구성 14-1-2·14-6)에도 같은 규칙 */
  { const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'); t(/한 답에서 같은 기간은 한 표기/.test(GS) && /순위·목록 답의 첫 문단에는 그 결과의 핵심 숫자 2개 이상/.test(GS), '서버 지시문에 기간 하나·순위 첫 문단 규칙'); }
  console.log(`v2-p0-r4: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
