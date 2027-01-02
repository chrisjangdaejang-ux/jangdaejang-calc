/* 답변 파이프라인 v2 시험(대표 12/24 08:49) — node tools/assistant-v2-test.js
   ① 한 경로: 화면 → llm-gateway chat(mode v2) → 서버 지시문 LLM_SYS_V2 · 사용자 메시지(오늘·대화·새 문장만 — 조건표·기억한 조건·참고 후보 없음)
   ② 도구는 그대로 실행 · 필수 입력이 비면 계산하지 않고 need(빠진 항목·이유) — 되묻기는 도구 계약으로
   ③ 후처리 4가지만(숫자 출처·개인정보·경쟁 서비스 이름·집예보 가격 예측) · AI 장애 때만 v1 대체 · 켜기 스위치(기본 꺼짐) */
'use strict';
require('./cond-obey.js').wire(require('../assets/llm-gateway.js'));   // 돌려준 호출은 안내대로 고쳐 다시 부르는 가짜 AI
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const E = { T, ADJ, today: '2026-12-24' };
/* 가짜 서버: 첫 왕복은 도구 호출, 둘째는 최종 답(도구 결과 숫자를 그대로) — 보낸 본문을 기록 */
function fakeGw(calls, finalOf) {
  const sent = [];
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
    if (b.action === 'llmStatus') return { ok: true, live: true };
    sent.push(JSON.parse(JSON.stringify(b)));
    const outs = (b.items || []).filter(i => i && i.type === 'function_call_output');
    if (!outs.length && calls.length) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: calls.map((c, i) => ({ call_id: 'c' + i, name: c[0], arguments: JSON.stringify(c[1]) })) };
    const vs = outs.map(x => { try { return JSON.parse(x.output); } catch (e) { return {}; } });
    return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: finalOf(vs) };
  } });
  return { gw, sent };
}
(async () => {
  /* ① 한 경로·보내는 것 */
  { const F = fakeGw([['acq_tax', { price: 120000, kind: 'comm' }]], vs => `서울 강남구 상가를 12억 원에 사면 취득세 등은 ${AT.won(vs[0].value.total)}이에요.`);
    const H = V2.create({ gw: F.gw, E, TL: AT }), r = await H.handle('서울 강남구 상가 12억 사면 취득세?', null, { turns: [{ r: 'u', t: '상가 건물 월세 150만원 임차할까?' }, { r: 'b', t: '월세만으로 판단하기 어려워요.' }] });
    const b0 = F.sent[0];
    check('① mode v2 로 서버에 보냄(모든 왕복) · 시작 정보에 조건표·기억한 조건·참고 후보·상태 없음 · 대화 원문은 그대로', F.sent.every(b => b.mode === 'v2') && b0.start.mode === 'v2' && !b0.start.ctab && !b0.start.known && !b0.start.cand && !b0.start.pending && b0.start.turns.length === 2, b0.start);
    check('① 답: AI 본문 그대로(5,520만 원) · 도구 그대로 실행(acq_tax 주택 외 4.6%) · trace.v2', r && r.msgs[0].hy.kind === 'ai' && r.msgs[0].hy.v2 === 1 && /5,520만 원/.test(r.msgs[0].hy.t) && r.trace.v2 === 1 && r.trace.tools.join() === 'acq_tax', r && r.msgs[0].hy); }
  /* ② 도구 계약 — 빠진 입력은 계산하지 않고 need */
  { const c1 = V2.contract('acq_tax', { price: 60000, houses: 2 }), c2 = V2.contract('acq_tax', { price: 60000, houses: 2, gu: '마포구' }), c3 = V2.contract('acq_tax', { price: 30000, kind: 'offi' }), c4 = V2.contract('loan_limit', { price: 60000, income: 6000 }), c5 = V2.contract('loan_limit', { price: 60000, assume: '무주택·서울 가정' }), c6 = V2.contract('transfer_tax', { acq: '2017', acqp: 60000, salep: 120000 }), c7 = V2.contract('acq_tax', { price: 60000 });
    check('② 계약: 2주택 취득세 지역 없음 → need region · 지역 있으면 계산 · 주택 외는 집 수·지역 안 물음 · 대출 집 보유·지역 없음 → need · 대충(assume)이면 계산 · 양도세 집 수 없음 → need hh · 취득세 집 수 없음 → need houses',
      c1 && c1.need.join() === 'region' && /조정대상지역/.test(c1.ask.why) && c2 == null && c3 == null && c4 && c4.need.join() === 'own,region' && c5 == null && c6 && c6.need.join() === 'hh' && c7 && c7.need.join() === 'houses', [c1, c2, c3, c4 && c4.need, c5, c6 && c6.need, c7 && c7.need]);
    const F = fakeGw([['loan_limit', { price: 60000, income: 6000 }]], vs => vs[0].ok === false ? '정확히 계산하려면 지금 가진 집과 살 집의 지역을 알려 주세요.' : '한도는 …');
    const r = await V2.create({ gw: F.gw, E, TL: AT }).handle('연봉 6천인데 6억 집 대출 얼마나 돼?', null, {});
    const out = JSON.parse(F.sent[1].items.find(i => i.type === 'function_call_output').output);
    check('② AI 가 받은 도구 결과 = need(own·region)·이유 → AI 가 되물음(규칙으로 답을 바꾸지 않음)', out.ok === false && out.need.join() === 'own,region' && /가진 집/.test(r.msgs[0].hy.t), [out, r.msgs[0].hy.t]); }
  /* ③ 후처리 4가지 */
  { const t0 = '강남 상가 취득세는 5,520만 원이에요. 호갱노노에서도 비슷하게 나와요. 집예보는 내년에 이 동네 집값이 3억 원 오를 것으로 예측해요.\n\n| 항목 | 금액 |\n|---|---|\n| 취득세 | 4,800만 원 |';
    const t1 = V2.tidy(t0);
    check('③ 경쟁 서비스 이름 문장·집예보 가격 예측 문장만 빼고 나머지(숫자·표)는 그대로', /5,520만 원이에요/.test(t1) && !/호갱노노/.test(t1) && !/예측/.test(t1) && /\| 취득세 \| 4,800만 원 \|/.test(t1), t1);
    check('③ 개인정보 가림(전화·주민번호·이메일) — 화면 쪽에서도', V2.mask('제 번호 010-1234-5678, 주민 900101-1234567, a@b.com') === '제 번호 010-****-****, 주민 ******-*******, (이메일)');
    const LG = fs.readFileSync(path.join(__dirname, '..', 'assets', 'llm-gateway.js'), 'utf8');
    check('③ 숫자 출처 검사는 그대로(numGuard·한 번 재작성) · v2 에선 규칙 후처리(금액 역할·결론 앞당기기·표 정렬 고치기·분양권 머리말) 안 함', /const V2 = !!\(req && req\.mode === 'v2'\)/.test(LG) && /const amounts = V2 \? null/.test(LG) && /if \(!V2\) G\.text = sortFix\(leadFirst/.test(LG) && /numGuard\(r\.text/.test(LG)); }
  /* ④ AI 장애 때만 v1 대체 */
  { const gw = { chat: async () => ({ ok: false, why: 'timeout' }) }, legacy = { handle: async () => ({ msgs: [{ who: 'bot', hy: { kind: 'card', head: 'v1' } }], trace: {} }) };
    const r = await V2.create({ gw, E, TL: AT, legacy }).handle('마포 아파트 시세', null, {});
    check('④ AI 시간 초과 → v1 규칙 답 없이 \'AI 답을 만들지 못했어요\' + [다시 시도] + 같은 자료 화면 바로가기 · trace.v2fail(대표 12/26 질문 가로채기 완전 제거)', r && r.msgs.length === 1 && r.msgs[0].hy.fail === 1 && /AI 답을 만들지 못했어요/.test(r.msgs[0].hy.t) && r.msgs[0].hy.quick && /^\^ai:/.test(r.msgs[0].hy.quick[0][0]) && (r.msgs[0].hy.links || []).some(l => /^(mine|map)\//.test(l.href)) && !JSON.stringify(r.msgs).includes('v1') && r.trace.v2fail === 'timeout', r); }
  /* ⑤ 서버·화면 연결 */
  { const SRV = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), WK = fs.readFileSync(path.join(__dirname, '..', 'worker', 'src', 'index.js'), 'utf8'), BLD = fs.readFileSync(path.join(__dirname, '..', 'worker', 'build.js'), 'utf8');
    check('⑤ 서버: LLM_SYS_V2(지시문 한 장 — 이해·도구·되묻기·숫자·답 모양·판단·금지) · mode v2 만 · 사용자 메시지 v2(오늘·대화·새 문장) · 구글 서버·새 서버 같게',
      /const LLM_SYS_V2 = \[/.test(SRV) && /instructions: base \? LLM_SYS_BASE : v2 \? LLM_SYS_V2 : LLM_SYS/.test(SRV) && /const base = v2 && !\(tools && tools.length\)/.test(SRV) && /'LLM_SYS_BASE'/.test(BLD) && /if \(s\.mode === 'v2'\)/.test(SRV) && /llmPayload\(kind, tier, input, tools, round, devKey, b\.mode === 'v2'/.test(SRV) && /b\.mode === 'v2' \? 'v2' : ''/.test(WK) && /'LLM_SYS_V2'/.test(BLD));
    const IX = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), GD = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
    check('⑤ 화면: 기본 v2(V2_DEFAULT) · ?v2=0·설정 ASST_V2 === false 로 끔 · 켜면 길잡이의 낱말 규칙 경로를 건너뛰고 바로 AI 한 경로', /function v2On\(\)/.test(IX) && /var V2_DEFAULT = true/.test(IX) && /CFG\.ASST_V2 === false/.test(IX) && /jdj_v2'\) === '0'\) return false/.test(IX) && /\(v2On\(\) \? HYV2 : HY\)\.handle/.test(IX) && /assistant-v2\.js\?v=/.test(IX) && /if \(aiOn && o\.hybrid && o\.v2On && o\.v2On\(\)\)/.test(GD)); }
  /* ⑥ 규칙이 AI 인자를 덮지 않음(도구 층 발견 12/24: v1 은 사용자 글에 면적이 없으면 AI 가 넣은 over85='y' 를 지워 늘 85㎡ 이하로 계산) */
  { const F = fakeGw([['acq_tax', { price: 150000, houses: 1, gu: '서초구', over85: 'y' }]], vs => `취득세 등은 ${AT.won(vs[0].value.total)}이에요.`);
    const r = await V2.create({ gw: F.gw, E, TL: AT }).handle('서초 래미안 15억 1주택 취득세?', null, { turns: [{ r: 'u', t: '그 집 전용 114' }, { r: 'b', t: '네' }] });
    const tr = (r.trace && r.trace.tools) || r.msgs[0].hy.tools || [];
    const out = JSON.parse(F.sent[1].items.find(i => i.type === 'function_call_output').output);
    check('⑥ v2: 지금 글에 면적이 없어도 AI 가 고른 over85=y 그대로 도구에 감(85㎡ 초과 세율·농특세 포함)', out.ok && /85㎡ 초과 0\.2%/.test((out.basis || []).join(' ')), out); }
  /* ⑦ 도구 결과 줄이기: 글자 수로 자르지 않고 구조로(JSON 안 깨짐) · need·ask 늘 전달 */
  { const big = { ok: false, why: 'need', need: ['nohome_years'], ask: { q: '무주택 기간이 몇 년이세요?', why: '가점 32점 중 무주택 기간' }, value: { rows: Array.from({ length: 400 }, (_, i) => ['가점제 구간 ' + i, '설명 '.repeat(30)]) }, basis: ['b'.repeat(9000)] };
    const s1 = LLM.slimJSON(big, 6000), s2 = LLM.slimJSON(big, 200); let o1 = null, o2 = null; try { o1 = JSON.parse(s1); o2 = JSON.parse(s2); } catch (e) {}
    const it = [{ type: 'function_call_output', output: JSON.stringify(big) }, { type: 'function_call_output', output: JSON.stringify(big) }]; LLM.fitItems(it); let o3 = null; try { o3 = JSON.parse(it[0].output); } catch (e) {}
    check('⑦ 6,000자 넘는 결과·아주 좁은 칸·요청 크기 맞추기 모두 올바른 JSON · need·ask 그대로 · trimmed 표시', o1 && o2 && o3 && s1.length <= 6000 && o1.ask.q && o2.ask.q && o3.ask.q && o1.need[0] === 'nohome_years' && o1.trimmed === 1 && o1.value.rows.length >= 1, [s1.length, s2]); }
  /* ⑧ v2 도구 환경: expAskFirst=1(필요경비 먼저 묻기 — #589) · 화면 E 는 그대로 읽고 바꾸지 않음 */
  { const seen = []; const E0 = { T, ADJ, today: '2026-12-24', mark: 'screen' };
    const TLf = { NAMES: ['transfer_tax'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async (c, e) => { seen.push({ ask: e.expAskFirst, mark: e.mark, T: !!e.T }); return { ok: false, why: 'need', need: ['exp'], ask: { t: '필요경비(수리·중개보수 등)를 아세요?', why: '양도차익이 달라져요' } }; } };
    const F = fakeGw([['transfer_tax', { acq: '2018-03', acqp: 60000, salep: 90000, hh: 1 }]], vs => vs[0].need ? '필요경비를 알려 주세요. 모르시면 추정값으로 계산해 드릴게요.' : '');
    const r = await V2.create({ gw: F.gw, E: E0, TL: TLf }).handle('마포 아파트 9억에 팔면 양도세?', null, {});
    const out = JSON.parse(F.sent[1].items.find(i => i.type === 'function_call_output').output);
    check('⑧ v2 는 E.expAskFirst=1 로 도구를 부름 · 화면 E 의 값은 그대로 읽힘 · 화면 E 자체엔 표시가 안 붙음 · need·ask 가 AI 에 감', seen.length === 1 && seen[0].ask === 1 && seen[0].mark === 'screen' && seen[0].T && E0.expAskFirst === undefined && out.need[0] === 'exp' && out.ask.t, { seen, out }); }
  /* ⑨ 가정(assume)은 사용자가 '대충'을 원할 때만 — 12/24 상계동: 소득을 안 말했는데 'AI 가정 연소득 6,500만' 대출 한도·집값 상한이 붙던 것 */
  { const F = fakeGw([['afford', { cash: 50000, own: 'none', region: '노원구', assume: '연소득 6,500만 원·기존 대출 없음 가정' }]], vs => vs[0].ok === false ? '소득을 알려 주시면 대출 포함 상한을 계산해 드릴게요.' : '상한은 …');
    const r = await V2.create({ gw: F.gw, E, TL: AT }).handle('현금 5억이야', null, { turns: [{ r: 'u', t: '상계동에서 5억원으로 투자하면 좋을 아파트는?' }, { r: 'b', t: '후보 5곳 …' }] });
    const out = JSON.parse(F.sent[1].items.find(i => i.type === 'function_call_output').output);
    const F2 = fakeGw([['afford', { cash: 50000, own: 'none', region: '노원구', assume: '연소득 6,000만 원 가정' }]], vs => '가정하면 …');
    await V2.create({ gw: F2.gw, E, TL: AT }).handle('대충 연봉 평균으로 가정해서 얼마까지 살 수 있어?', null, {});
    const out2 = JSON.parse(F2.sent[1].items.find(i => i.type === 'function_call_output').output);
    check('⑨ 사용자가 대충을 원하지 않으면 AI 의 assume 을 빼고 되묻기(need income) · 대충이면 가정대로 계산', out.ok === false && out.need.indexOf('income') >= 0 && /소득을 알려/.test(r.msgs[0].hy.t) && out2.why !== 'need', [out, out2.why]); }
  /* ⑩ 주소 번지는 서버가 가려 AI 에 ○로 감 → 조회는 이 기기에서 원래 주소로(v1 과 같은 방식) */
  { const seen = []; const TLp = { NAMES: ['parcel_info'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(c.args.addr); return { ok: true, value: { head: '필지' }, basis: ['필지'] }; } };
    const F = fakeGw([['parcel_info', { addr: '전남 화순군 회진리 산 ○번지' }]], () => '공시지가는 …');
    await V2.create({ gw: F.gw, E, TL: TLp }).handle('전남 화순군 회진리 산 23번지 시세 얼마야?', null, {});
    check('⑩ parcel_info: AI 가 넣은 가린 주소(○) 대신 사용자가 쓴 원래 주소로 조회', seen[0] === '전남 화순군 회진리 산 23', seen); }
  /* ⑪ 대화 상태(ChatGPT 18:33 반례): 직전 답의 도구·조건·후보가 다음 턴 AI 요청에 그대로(유형 아파트 유지) · 최근 비서 답은 길게(f:1) · 가점 범위는 대충일 때만 */
  { const seen = [];
    const TLb = { NAMES: ['budget_search', 'chungyak'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(c); return c.tool === 'budget_search' ? { ok: true, value: { head: '부산 해운대구 좌동 아파트 매매 4억 원 이하 — 후보 4곳 중 4곳', items: [{ dong: '좌동', apt: '벽산2', area: 59.7, price: 32500, jr_pct: 67, jeonse_est: 21775, gap_est: 10725 }] }, basis: ['b'] } : { ok: false, why: 'need', need: ['nohome_years'] }; } };
    const F = fakeGw([['budget_search', { deal: 'sale', region: '좌동', max: 40000, kind: 'apt' }]], () => '좌동 4억 이하 아파트 후보는 벽산2 등이에요.');
    const H = V2.create({ gw: F.gw, E, TL: TLb });
    const r1 = await H.handle('부산 해운대 좌동 4억 투자용 아파트 추천해줘', null, {});
    const n1 = F.sent.length;
    await H.handle('전세 끼고 사면 실제로 얼마 필요해?', null, { turns: [{ r: 'u', t: '부산 해운대 좌동 4억 투자용 아파트 추천해줘' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const st = F.sent.slice(n1).find(b => b.start).start, st1 = F.sent.find(b => b.start).start;
    check('⑪ 이어 묻기: 직전 답의 도구·조건·후보(아파트 벽산2·갭 어림)를 ctx 로 · 직전 비서 답 f:1 · 첫 턴엔 ctx 없음', /budget_search/.test(st.ctx || '') && /"kind":"apt"/.test(st.ctx) && /벽산2/.test(st.ctx) && /gap_est/.test(st.ctx) && st.turns.filter(x => x.r === 'b').every(x => x.f === 1) && (!st1.ctx || /^<숫자 묶기 — 꼭 지킴>[^\n]*$/.test(st1.ctx)), [st1.ctx, st]);   // 첫 턴엔 직전 자료 없음(사실표 규칙 한 줄만 — 12/27)
    seen.length = 0;
    const F3 = fakeGw([['chungyak', { birth: '1990', rough: 'y' }]], () => '무주택 기간을 알려 주세요.');
    await V2.create({ gw: F3.gw, E, TL: TLb }).handle('분당 청약 가점 몇 점이야?', null, {});
    const seen3 = seen.slice(); seen.length = 0;
    const F4 = fakeGw([['chungyak', { birth: '1990', rough: 'y' }]], () => '대략 …');
    await V2.create({ gw: F4.gw, E, TL: TLb }).handle('대충 몇 점인지 범위로 알려줘', null, {});
    check('⑪ 가점 범위(rough)는 사용자가 대충을 원할 때만 도구에 감', seen3.length === 1 && seen3[0].args.rough === undefined && seen.length === 1 && seen[0].args.rough === 'y', [seen3, seen]); }
  /* ⑫ 취득세에서 빠진 것이 집 수뿐이면 1·2·3주택 경우별 계산을 함께(한 가지 가정으로 결론 내지 않고 되묻되 쓸모 있는 답 먼저) */
  { const F = fakeGw([['acq_tax', { price: 20000, kind: 'villa', gu: '수성구' }]], vs => '1주택이면 220만 원, 3주택이면 1,680만 원이에요. 몇 주택이 되시나요?');
    const r = await V2.create({ gw: F.gw, E, TL: AT }).handle('대구 수성구 빌라 2억 사면 취득세?', null, {});
    const out = JSON.parse(F.sent[1].items.find(i => i.type === 'function_call_output').output);
    const cs = (out.value && out.value.cases) || [];
    check('⑫ 경우별: need houses + 1·2·3주택 계산(같은 세금 엔진) · 답 숫자 검사 통과', out.why === 'need' && cs.map(x => x.houses).join() === '1,2,3' && cs[0].total === 220 && cs[2].total === 1680 && /1,680만 원/.test(r.msgs[0].hy.t), out); }
  /* ⑬ 필요경비 '모름'(exp_unknown)은 사용자가 모른다고 했을 때만 도구에 감(먼저 묻기 — 대표 12/24 10:50) */
  { const seen = []; const TLx = { NAMES: ['transfer_tax'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(c.args.exp_unknown); return { ok: false, why: 'need', need: ['exp'] }; } };
    const a = { acq: '2021-03', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', exp_unknown: 'y' };
    await V2.create({ gw: fakeGw([['transfer_tax', a]], () => '필요경비를 알려 주세요.').gw, E, TL: TLx }).handle('부산 수영구 상가 5억에 사서 6억에 팔면 양도세?', null, {});
    await V2.create({ gw: fakeGw([['transfer_tax', a]], () => '추정으로 …').gw, E, TL: TLx }).handle('필요경비는 몰라요', null, { turns: [{ r: 'u', t: '부산 수영구 상가 5억에 사서 6억에 팔면 양도세?' }, { r: 'b', t: '필요경비를 알려 주세요.' }] });
    check('⑬ exp_unknown: 사용자가 모른다고 하기 전엔 빼고(먼저 묻기) · "몰라요" 뒤에는 그대로(추정 계산)', seen.length === 2 && seen[0] === undefined && seen[1] === 'y', seen); }
  /* ⑭ 개인 조건 근거: 사용자가 말하지 않은 무주택 기간·부양가족을 AI 가 넣으면 빼고 되묻기(CEO-CEO#1 '가점 16점') · 말한 값은 그대로 */
  { const seen = []; const TLc = { NAMES: ['chungyak'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(Object.assign({}, c.args)); return { ok: false, why: 'need', need: ['nohome_years', 'deps'] }; } };
    const a = { married: '2024-12', acc_months: 86, nohome_years: 2, deps: 0 };
    await V2.create({ gw: fakeGw([['chungyak', a]], () => '무주택 기간과 부양가족을 알려 주세요.').gw, E, TL: TLc }).handle('결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', null, {});
    await V2.create({ gw: fakeGw([['chungyak', Object.assign({}, a, { nohome_years: 3, deps: 1 })]], () => '27점이에요.').gw, E, TL: TLc }).handle('무주택 3년이고 부양가족은 아내 1명이야', null, { turns: [{ r: 'u', t: '결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?' }, { r: 'b', t: '무주택 기간과 부양가족을 알려 주세요.' }] });
    check('⑭ 말하지 않은 무주택·부양가족은 빼고(결혼·통장은 그대로) · 말한 뒤에는 그대로', seen.length === 2 && seen[0].nohome_years === undefined && seen[0].deps === undefined && seen[0].married === '2024-12' && seen[0].acc_months === 86 && seen[1].nohome_years === 3 && seen[1].deps === 1, seen); }
  /* ⑮ 지역 글 정리: 동 이름만 온 region → 시·도 시·군·구 + dong(도구에 칸이 있으면) · 여러 곳에 있는 동은 그대로(도구가 되물음) */
  { const seen = []; const TLr = { NAMES: ['region_lease', 'comm_market'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push([c.tool, c.args.region, c.args.dong]); return { ok: true, value: { head: 'x' }, basis: ['x'] }; } };
    await V2.create({ gw: fakeGw([['region_lease', { kind: 'villa', region: '주엽동' }], ['comm_market', { region: '불광동' }]], () => '…').gw, E, TL: TLr }).handle('주엽동 빌라 전세가율이랑 불광동 상가 공실률', null, {});
    await V2.create({ gw: fakeGw([['region_lease', { kind: 'villa', region: '신사동' }]], () => '…').gw, E, TL: TLr }).handle('신사동 빌라 전세가율', null, {});
    check('⑮ 주엽동 → 경기도 고양시 일산서구 + dong 주엽동 · 불광동(dong 칸 없는 도구) → 서울특별시 은평구 불광동 · 신사동(여러 곳)은 그대로', JSON.stringify(seen) === JSON.stringify([['region_lease', '경기도 고양시 일산서구', '주엽동'], ['comm_market', '서울특별시 은평구 불광동', undefined], ['region_lease', '신사동', undefined]]), seen); }
  /* ⑯ 도구 화면 재료(표·접기·단추·최근 거래 표)를 v1 과 같은 칸으로 — v2 기본 켜기 전 필수(기간표 #606) · 표 숫자는 도구 그대로 */
  { const tb = { cap: '노원구 상계동 아파트 매매 5억 원 이하', head: ['단지', '매매'], rows: [['청암2단지', '4억 8,600만 원']], fold: 1, foldLabel: '최근 3개월·1년' };
    const TLv = { NAMES: ['budget_search'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { head: '후보 1곳', items: [{ apt: '청암2단지', price: 48600 }] }, basis: ['청암2단지 4억 8,600만 원'], tbl: tb, quick: [['~넓은 면적순', '넓은 면적순']], tradeTables: [{ cap: '최근 계약', rows: [['2026.11.20', '4억 8,600만 원']] }] }) };
    const r = await V2.create({ gw: fakeGw([['budget_search', { deal: 'sale', region: '상계동', max: 50000 }]], () => '청암2단지가 4억 8,600만 원이에요.').gw, E, TL: TLv }).handle('상계동 5억 아파트', null, {});
    const hy = r.msgs[0].hy;
    check('⑯ v2 답에 도구 표(접기 fold 그대로)·후속 단추·최근 거래 표 · 표 숫자 = 도구 숫자 = AI 글 숫자', hy.tbl && hy.tbl.fold === 1 && hy.tbl.foldLabel === '최근 3개월·1년' && hy.tbl.rows[0][1] === '4억 8,600만 원' && hy.quick && hy.quick.length === 1 && Array.isArray(hy.tradeTables) && /4억 8,600만 원/.test(hy.t), hy); }
  /* ⑰ 개인정보: 원래 주소(번지)로 조회해도 다음 턴 AI 요청(ctx)에는 주소가 들어가지 않음(독립 검토 P0) */
  { const TLp = { NAMES: ['parcel_info'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { head: '전남 장흥군 회진면 회진리 23 공시지가' }, basis: ['b'] }) };
    const F = fakeGw([['parcel_info', { addr: '전남 장흥군 회진면 회진리 ○번지' }]], () => '공시지가는 …');
    const H = V2.create({ gw: F.gw, E, TL: TLp });
    const r1 = await H.handle('전남 장흥군 회진면 회진리 23번지 시세 얼마야?', null, {}); const n1 = F.sent.length;
    await H.handle('주변 거래는?', null, { turns: [{ r: 'u', t: '전남 장흥군 회진면 회진리 23번지 시세 얼마야?' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const st = F.sent.slice(n1).find(b => b.start).start;
    check('⑰ ctx 에 원래 주소·번지 없음(parcel_info 는 도구 이름만)', st.ctx && /parcel_info/.test(st.ctx) && !/23/.test(st.ctx) && !/회진리/.test(st.ctx), st.ctx); }
  /* ⑱ 독립 검토 반례: (가) ctx 허용 목록 — 단지 객체 안의 지번·호수, 머리말의 번지·동호수가 남지 않음
     (나) 개인 조건 값 대조 — '부양가족 1명'인데 2 → 뺌 · '부모님과 따로 살아요' → 뺌 · 다른 항목의 '없어요'는 필요경비 모름 아님 · '아까는 대충, 지금은 정확하게' → 정확 */
  { const TLd = { NAMES: ['recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { head: '상계동 101동 1203호 · 산 23-4번지 최근 거래', items: [{ apt: 'A', price: 1, jibun: '123-4' }] }, basis: ['b'] }) };
    const F = fakeGw([['recent_trades', { danji: { code: '11350', apt: '테스트아파트', jibun: '123-4', unit: '101동 1203호' }, region: '노원구 상계동 123-4' }]], () => '최근 거래는 …');
    const H = V2.create({ gw: F.gw, E, TL: TLd }); const r1 = await H.handle('테스트아파트 최근 거래', null, {}); const n1 = F.sent.length;
    await H.handle('더 보여줘', null, { turns: [{ r: 'u', t: '테스트아파트 최근 거래' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const cx = (F.sent.slice(n1).find(b => b.start) || {}).start.ctx || '';
    check('⑱(가) ctx: 단지 이름만 · 지번·호수·번지 없음', /테스트아파트/.test(cx) && !/123-4|1203|23-4|unit|jibun/.test(cx), cx);
    const seen = []; const TLc = { NAMES: ['chungyak', 'transfer_tax'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push([c.tool, Object.assign({}, c.args)]); return { ok: false, why: 'need', need: ['x'] }; } };
    const go = async (txt, calls) => { seen.length = 0; await V2.create({ gw: fakeGw(calls, () => '…').gw, E, TL: TLc }).handle(txt, null, {}); return seen[0] && seen[0][1]; };
    const g1 = await go('부양가족은 1명이야. 내 청약 가점 계산해줘', [['chungyak', { deps: 2 }]]);
    const g1b = await go('부양가족은 1명이야. 내 청약 가점 계산해줘', [['chungyak', { deps: 1 }]]);
    const g2 = await go('부모님과는 따로 살아요. 청약 가점은?', [['chungyak', { deps: 2 }]]);
    const g3 = await go('다른 대출은 없어요. 부산 상가 양도세 계산해줘', [['transfer_tax', { acq: '2021-03', acqp: 50000, salep: 60000, hh: 1, kind: 'comm', exp_unknown: 'y' }]]);
    const g4 = await go('아까는 대충 계산해줘. 지금은 정확하게 계산해줘', [['chungyak', { deps: 1, rough: 'y' }]]);
    const g5 = await go('아 무주택 3년이 아니라 4년이야', [['chungyak', { nohome_years: 4 }]]);
    check('⑱(나) 값 대조(AI 2명 → 사용자 말 1명)·부정·다른 항목·최신 뜻 · 정정(3년이 아니라 4년 → 4)', g5.nohome_years === 4 && g1.deps === 1 && g1b.deps === 1 && g2.deps === undefined && g3.exp_unknown === undefined && g4.rough === undefined, { g1, g1b, g2, g3, g4, g5 }); }
  /* ⑲ 4차: 대화 지역을 이어 씀(20턴 대화에서 앞 지역을 잃던 것) · 직전 두 답의 자료 · 후보 단지는 code·dong·apt 로(지번 없이 recent_trades 바로) */
  { const TLs = { NAMES: ['budget_search', 'comm_market'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => (c.tool === 'budget_search' ? { ok: true, value: { head: '해운대구 후보', items: [{ code: '26350', dong: '우동', apt: 'B아파트', jibun: '1-1', price: 50000 }] }, basis: ['b'] } : { ok: true, value: { head: '상권' }, basis: ['c'] }) };
    const F = fakeGw([['budget_search', { deal: 'sale', region: '부산 해운대구', max: 40000 }]], () => '후보는 B아파트예요.');
    const H = V2.create({ gw: F.gw, E, TL: TLs });
    const r1 = await H.handle('부산 해운대 4억 아파트', null, {});
    const F2s = F.sent.length; const r2 = await H.handle('결론적으로 뭐가 나아?', null, { turns: [{ r: 'u', t: '부산 해운대 4억 아파트' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    await H.handle('오피스텔은?', null, { turns: [{ r: 'u', t: '부산 해운대 4억 아파트' }, { r: 'b', t: r1.msgs[0].hy.t }, { r: 'u', t: '결론적으로 뭐가 나아?' }, { r: 'b', t: r2.msgs[0].hy.t }] });
    const st = F.sent.filter(b => b.start).pop().start;
    check('⑲ 대화 지역 이어 씀 · 그 전 답 자료 · 후보 code·dong·apt(지번 없음)', /대화 지역\(가장 최근 도구 지역\): 부산 해운대구/.test(st.ctx || '') && /"code":"26350"/.test(st.ctx) && !/1-1/.test(st.ctx), st.ctx); }
  /* ⑳ 운영 반례(5차 뒤 J1·J6): 답에 **굵게**·줄바꿈이 있어도 다음 턴에 직전 답 자료(ctx)가 빠지지 않음 — 화면 대화 줄은 asst-card turnsOf 그대로(굵게 지움·긴 답은 앞 140자 + 끝) */
  { const TLs = { NAMES: ['budget_search'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { head: '수완동 후보', items: [{ code: '29200', dong: '수완동', apt: 'C아파트', price: 46700, jeonse_med: 30000 }] }, basis: ['b'] }) };
    const F = fakeGw([['budget_search', { deal: 'sale', region: '광주 광산구', dong: '수완동', max: 50000 }]], () => '수완동에서 **매매가 5억 원 이하**로 확인되는 아파트 후보는\n\n**C아파트**예요. ' + '설명 '.repeat(80));
    const H = V2.create({ gw: F.gw, E, TL: TLs });
    const r1 = await H.handle('광주 수완동 5억 아파트', null, {}); const n1 = F.sent.length;
    const card = require('../assets/asst-card.js');
    const turns = card.turnsOf([{ who: 'me', t: '광주 수완동 5억 아파트' }, { who: 'bot', hy: r1.msgs[0].hy }], '전세 끼고 사면 얼마?');
    await H.handle('전세 끼고 사면 얼마?', null, { turns });
    const cx = (F.sent.slice(n1).find(b => b.start) || {}).start.ctx || '';
    check('⑳ 굵게·줄바꿈 있는 답 뒤에도 직전 답 자료(후보·전세 중간값)가 다음 턴에', /"code":"29200"/.test(cx) && /jeonse_med/.test(cx), { cx, turns }); }
  /* ㉑ 같은 계산 카드 3장 이상(후보마다 취득세) → 첫 장만 카드 + 한 표(카드 값 그대로) · 2장은 그대로 */
  { const mk = (p, tax) => ({ ok: true, value: {}, calcView: { title: '취득세 계산', inputs: [{ label: '매매가', value: p }, { label: '취득 뒤 주택 수', value: '1채' }], result: { label: '취득세 합계', value: tax }, rows: [{ label: '취득세(1%)', value: tax }] }, basis: ['b'] });
    const run3 = async k => { const P = [['4억', '440만 원'], ['5억', '550만 원'], ['6억', '660만 원']].slice(0, k); let i = 0;
      const TLq = { NAMES: ['acq_tax'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => { const x = P[i++ % P.length]; return mk(x[0], x[1]); } };
      const F = fakeGw(P.map((x, j) => ['acq_tax', { price: 40000 + j * 10000, houses: 1 }]), () => '후보별 취득세예요.');
      return (await V2.create({ gw: F.gw, E, TL: TLq }).handle('집 한 채만 갖게 되는 1주택 기준으로 후보마다 취득세까지 포함하면?', null, {})).msgs[0].hy; };
    const h3 = await run3(3), h2 = await run3(2);
    check('㉑ 같은 계산 3장 → 첫 장 카드 + 한 표(매매가·결과 그대로) · 2장은 카드 그대로', h3.calcViews && h3.calcViews.length === 1 && h3.tbl && h3.tbl.rows.length === 3 && h3.tbl.rows[2][0] === '6억' && h3.tbl.rows[2][1] === '660만 원' && h3.tbl.head.join('|') === '매매가|취득세 합계' && h2.calcViews && h2.calcViews.length === 2, { h3: { cv: h3.calcViews, tbl: h3.tbl }, h2: h2.calcViews && h2.calcViews.length }); }
  /* ㉒ 단지 하나 결과의 핵심 값(매매 중간값·같은 평형 전세·전세가율)이 다음 턴 자료에 — 지번·호수는 여전히 없음 */
  { const TLr = { NAMES: ['recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { band: '84㎡대', area: 84.7, price: 35000, at: '202611', jeonse: 27500, jeonseAt: '202612', jeonseRatio: { pct: 78.6 }, jibun: '692-1' }, basis: ['b'] }) };
    const F = fakeGw([['recent_trades', { danji: { code: '41150', dong: '민락동', apt: '산들마을(서광)', jibun: '692-1' }, area: 84 }]], () => '산들마을(서광) 84㎡대는 3억 5,000만 원이에요.');
    const H = V2.create({ gw: F.gw, E, TL: TLr }); const r1 = await H.handle('산들마을 서광 시세', null, {}); const n1 = F.sent.length;
    await H.handle('취득세까지 포함하면?', null, { turns: [{ r: 'u', t: '산들마을 서광 시세' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const cx = (F.sent.slice(n1).find(b => b.start) || {}).start.ctx || '';
    check('㉒ 단지 결과 값(price·jeonse·jr_pct) 다음 턴 자료에 · 지번 없음', /"price":35000/.test(cx) && /"jeonse":27500/.test(cx) && /"jr_pct":78.6/.test(cx) && !/692/.test(cx), cx); }
  /* ㉓ 사람별 통장(ChatGPT 4차 CEO-CEO#4 P0 '배우자 통장은 없어요' → 본인 7년 2개월 0점) · 대화 전체 사용자 말(5차 MX-L1#20 무주택 7년·부양가족 2명 다시 묻기) */
  { const seen = []; const TLc = { NAMES: ['chungyak'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(Object.assign({}, c.args)); return { ok: false, why: 'need', need: ['x'] }; } };
    const go = async (txt, users, args) => { seen.length = 0; await V2.create({ gw: fakeGw([['chungyak', args]], () => '…').gw, E, TL: TLc }).handle(txt, null, { users, turns: users.slice(-2).map(u => ({ r: 'u', t: u })) }); return seen[0] || {}; };
    const U = ['결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약?', '무주택 3년이고 부양가족은 아내 1명이야', '아 무주택 3년이 아니라 4년이야'];
    const a1 = await go('배우자 통장은 없어요', U, { nohome_years: 4, deps: 1, no_acc: 'y', spouse_none: 'y' });
    const a2 = await go('배우자 통장은 없어요', U, { nohome_years: 4, deps: 1, acc_months: 86, spouse_none: 'y' });
    const a3 = await go('제 통장은 없어요', ['결혼 2년, 성남 분당', '무주택 4년, 부양가족 1명'], { nohome_years: 4, deps: 1, no_acc: 'y' });
    const a4 = await go('아내 통장은 3년 됐어요', U, { nohome_years: 4, deps: 1, acc_months: 36, spouse_acc_months: 36 });
    const a6 = await go('무주택 3년이고 부양가족은 아내 1명이야', ['결혼 2년, 청약저축 본인 7년2개월'], { nohome_years: 3, deps: 2, acc_months: 86 });   // 6차 사전 시험: '아내'의 '아'가 숫자 찾기를 끊어 AI 의 2명을 통과시키던 것
    const a7 = await go('부양가족은 아이 두 명이에요', ['무주택 5년, 통장 10년'], { nohome_years: 5, deps: 2, acc_years: 10 });
    check('㉓-2 부양가족 값 대조: \'아내 1명\'에 AI 2명 → 사용자 말 1명 · \'아이 두 명\' 2명은 그대로', a6.deps === 1 && a7.deps === 2, { a6, a7 });
    const long = ['무주택 7년이고 부양가족 2명이에요'].concat(Array.from({ length: 12 }, (_, i) => `질문 ${i + 1}: 근처 시세는?`));
    const a5 = await go('그럼 내 청약 가점은?', long, { nohome_years: 7, deps: 2 });
    check('㉓ 배우자 통장 없음 → 본인 7년 2개월(86달) 유지·본인 없음 아님 · 본인 없음은 그대로 · 배우자 기간은 본인 기간 아님 · 20턴 앞 말 유지',
      a1.acc_months === 86 && a1.no_acc === undefined && a2.acc_months === 86 && a3.no_acc === 'y' && a4.acc_months === 86 && a4.spouse_acc_months === 36 && a5.nohome_years === 7 && a5.deps === 2, { a1, a2, a3, a4, a5 }); }
  /* ㉔ 개인정보 합성 검사(ChatGPT 5차 판정 — ctx 후보 no·apt·name·danji 문자열 경로): 사용자 글·AI 인자·도구 결과 글자 어디에 전화·메일·동호수·번지가 섞여도
     다음 턴 실제 요청 본문 전체(화면 → 서버로 나가는 JSON)에 그 값이 없음 */
  { const TLp2 = { NAMES: ['budget_search', 'recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => c.tool === 'budget_search'
      ? { ok: true, value: { head: '후보 · 연락 010-9876-5432', items: [{ code: '11350', dong: '상계동', apt: '테스트 hong@test.com 101동 1203호', name: '산 12-3번지 집', no: '2026000123', price: 40000 }] }, basis: ['b'] }
      : { ok: true, value: { band: '84㎡대', price: 40000, jeonse: 30000, note: '010-9876-5432' }, basis: ['b'] } };
    const F = fakeGw([['budget_search', { deal: 'sale', region: '노원구 상계동 12-3', max: 40000 }], ['recent_trades', { danji: { code: '11350', dong: '상계동', apt: '우리집 101동 1203호 010-1234-5678', jibun: '12-3' }, area: 84 }]], () => '후보를 찾았어요.');
    const H = V2.create({ gw: F.gw, E, TL: TLp2 });
    const r1 = await H.handle('노원구 상계동 12-3번지 101동 1203호 사는데 연락처 010-1234-5678, hong@test.com 4억 아파트', null, {}); const n1 = F.sent.length;
    await H.handle('전세 끼고 사면?', null, { turns: [{ r: 'u', t: '노원구 상계동 4억 아파트' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const out = JSON.stringify((F.sent.slice(n1).find(b => b.start) || {}).start);   // 첫 요청(대화·직전 답 자료 — 이번 턴 도구 결과는 그 뒤 왕복)
    const leak = ['1234-5678', '9876-5432', 'hong@', '1203', '101동', '12-3'].filter(x => out.indexOf(x) >= 0);
    check('㉔ 다음 턴 요청 본문 전체에 전화·메일·동호수·번지 없음(단지 동·값은 남음)', !leak.length && /상계동/.test(out) && /40000/.test(out), { leak, ctx: (F.sent.slice(n1).find(b => b.start) || {}).start }); }
  /* ㉕ 수익률: 예시 계산(보여 준 입력으로 도구가 계산)과 같은 건물 짝 통계를 다른 칸으로(ChatGPT 5차 M3-L20-2#16 — 2.7억·3천·월 90만인데 5.8%) */
  { const HB = require('../assets/asst-view.js'), keep = HB.leaseStats;   // 전월세 짝 통계는 공용 asst-view.js(12/26 v2·v1 분리)
    HB.leaseStats = async () => ({ mode: 'stat', where: '해운대구 반여동', basis: '최근 1년 실거래', o: { sale: 27000, jeonse: 24500, wdep: 3000, wmon: 90, n: 27, jn: 79, wn: 47, ratio: 90.3, rb: 2, yld: 5.8, yb: 2 }, tbl: { cap: 'c', rows: [['a', 'b']] } });
    let r; try { r = await AT.TOOLS.region_lease.run({ kind: 'offi', region: '부산 해운대구', dong: '반여동' }, E); } finally { HB.leaseStats = keep; }
    const v = r.value, cv = v.calcView;
    check('㉕ 예시 계산 4.5%(1,080만 ÷ 2억 4,000만)·총수익률 4.0% · 짝 통계 5.8%(짝 2곳·정의)는 따로 · 카드 결과 = 예시 값', v.example && v.example.net_yld === 4.5 && v.example.gross_yld === 4 && v.stat && v.stat.yield === 5.8 && v.stat.pairs === 2 && /중간값/.test(v.stat.def) && cv.result.value === '4.5%' && cv.rows.some(x => /짝 통계/.test(x.label) && x.value === '5.8%'), v); }
  /* ㉖ 6차 CEO-CEO#4: 배우자 통장 없음(spouse_none y·spouse_acc_months 0) → 배우자 점수 0(30점 아님 29점) · 배우자 3년 → +3(합쳐 17점 한도) */
  { const g = async a => (await AT.TOOLS.chungyak.run(a, E)).value || {};
    const n0 = await g({ nohome_years: 4, deps: 1, acc_months: 86, homeown: 'n', spouse_none: 'y', spouse_acc_months: 0, married: '2024-12-01' });
    const n1 = await g({ nohome_years: 4, deps: 1, acc_months: 86, homeown: 'n', spouse_acc_months: 0, married: '2024-12-01' });
    const n3 = await g({ nohome_years: 6, deps: 2, acc_months: 108, homeown: 'n', spouse_acc_months: 36, married: '2020-01-01' });
    check('㉖ 배우자 통장 없음·0개월 → 29점 · 배우자 3년 → 43점(+3)', n0.total === 29 && n1.total === 29 && n3.total === 43, { n0: n0.total, n1: n1.total, n3: n3.total }); }
  /* ㉗ 6차 J5#3 '2주택이 돼'(노원구): closing_costs own one 은 일시적 2주택 1% 라는 조건을 밝히고, 기존 집을 계속 가질 때(8% 중과) 값도 같은 엔진으로 */
  { const CC = require('../assets/asst-tool-costs.js'), r = CC.closingCosts({ price: 37400, own: 'one', code: '11350', over85: 'n' }, E), r0 = CC.closingCosts({ price: 37400, own: 'none', code: '11350' }, E);
    const k = T.acqTax({ price: 374000000, houses: 2, adj: true });
    check('㉗ 1채 있음: 일시적 2주택 조건 명시 + 계속 보유 시 취득세(엔진 값 그대로·8% 중과) · 무주택은 없음', r.ok && r.value.acq_rate === 0.01 && r.value.keep && r.value.keep.acq_total_won === k.total && r.value.keep.rate === 0.08 && /일시적 2주택/.test(r.assume[0]) && !r0.value.keep, { v: r.value.keep, a: r.assume[0] }); }
  /* ㉘ 6차 V-R1: 전세가율 질문에 수익률 예시 카드 없음 · 수익률 질문에는 있음 */
  { const HB = require('../assets/asst-view.js'), keep = HB.leaseStats;   // 전월세 짝 통계는 공용 asst-view.js(12/26 v2·v1 분리)
    HB.leaseStats = async () => ({ mode: 'stat', where: '송파구', basis: '최근 1년 실거래', o: { sale: 183000, jeonse: 80000, wdep: 20000, wmon: 115, n: 9, jn: 9, wn: 9, ratio: 42.8, rb: 507, yld: 2.1, yb: 300 }, tbl: { cap: 'c', rows: [['a', 'b']] } });
    const TLr = { NAMES: ['region_lease'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: c => AT.TOOLS.region_lease.run(c.args, E) };
    const go = async q => (await V2.create({ gw: fakeGw([['region_lease', { kind: 'apt', region: '서울 송파구' }]], () => '송파구 전세가율은 42.8%예요.').gw, E, TL: TLr }).handle(q, null, {})).msgs[0].hy;
    let h1, h2; try { h1 = await go('송파구 아파트 전세가율 몇 %야?'); h2 = await go('송파구 아파트 월세 수익률 몇 %야?'); } finally { HB.leaseStats = keep; }
    check('㉘ 전세가율 질문 → 수익률 카드 없음 · 수익률 질문 → 카드', !(h1.calcViews && h1.calcViews.length) && h2.calcViews && h2.calcViews.length === 1, { h1: h1.calcViews, h2: h2.calcViews && h2.calcViews.length }); }
  /* ㉙ 6차 M3-10-apt#2: 한 턴 recent_trades 는 5번까지(그 뒤는 limit — 직전 자료 값 쓰기) */
  { let k = 0; const TLk = { NAMES: ['recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => { k++; return { ok: true, value: { price: 1 }, basis: ['b'] }; } };
    const calls = Array.from({ length: 7 }, (_, i) => ['recent_trades', { danji: { code: '28185', dong: '송도동', apt: 'A' + i }, area: 84 }]);
    const F = fakeGw(calls, vs => `확인했어요 ${vs.filter(v => v.why === 'limit').length}`); const r = await V2.create({ gw: F.gw, E, TL: TLk }).handle('전세 끼고 사면?', null, {});
    const lim = (JSON.stringify(F.sent).match(/한 번에 5곳까지만/g) || []).length;
    check('㉙ recent_trades 7번 요청 → 실행 5번 · 나머지는 limit 안내', k === 5 && lim >= 1, { k, lim }); }
  /* ㉜ 독립 검증 12/25 05:33 P0(덮어쓰기 위험): 느슨한 숫자 찾기로 AI 값을 덮어쓰지 않음 — 바로 붙은 명시값만 사용자 말 그대로, 애매하면 빼고 물음 (사람·항목 순서 변형 포함) */
  { const seen = []; const TLc = { NAMES: ['chungyak'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async c => { seen.push(Object.assign({}, c.args)); return { ok: false, why: 'need', need: ['x'] }; } };
    const go = async (txt, args) => { seen.length = 0; await V2.create({ gw: fakeGw([['chungyak', args]], () => '…').gw, E, TL: TLc }).handle(txt, null, {}); return seen[0] || {}; };
    const c1 = await go('자녀는 2명이지만 부양가족은 1명이야. 가점 계산해줘', { deps: 1 });
    const c1b = await go('부양가족은 1명이고 자녀는 2명이야. 가점 계산해줘', { deps: 1 });
    const c2 = await go('무주택 3년이고 청약통장 7년이야. 가점 계산해줘', { nohome_years: 3, acc_years: 7 });
    const c2b = await go('청약통장 7년이고 무주택 3년이야. 가점 계산해줘', { nohome_years: 3, acc_years: 7 });
    const c3 = await go('부양가족은 한 명도 없어요. 가점 계산해줘', { deps: 1 });
    const c4 = await go('무주택 3년이고 부양가족은 아내 1명이야', { nohome_years: 3, deps: 2 });
    const c5 = await go('아 무주택 3년이 아니라 4년이야', { nohome_years: 3 });
    check('㉜ 자녀 2·부양 1 → 1 · 무주택 3·통장 7 → 3·7(순서 바꿔도) · 한 명도 없음 → 0 · 아내 1명에 AI 2 → 1 · 3년이 아니라 4년 → 4',
      c1.deps === 1 && c1b.deps === 1 && c2.nohome_years === 3 && c2.acc_years === 7 && c2b.nohome_years === 3 && c2b.acc_years === 7 && c3.deps === 0 && c4.deps === 1 && c5.nohome_years === 4, { c1, c1b, c2, c2b, c3, c4, c5 }); }
  /* ㉝ 독립 검증 05:33 ctx: 번호(no) 칸 없음 · 값 칸(band 등) 글자도 가림 · 날짜는 그대로 */
  { const TLq = { NAMES: ['recent_trades'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { band: '가상 12-3번지', at: '2026-11-21', price: 35000 }, basis: ['b'] }) };
    const F = fakeGw([['recent_trades', { danji: { code: '41150', dong: '민락동', apt: 'A' }, area: 84, no: 2026000123 }]], () => 'A 는 3억 5,000만 원이에요.');
    const H = V2.create({ gw: F.gw, E, TL: TLq }); const r1 = await H.handle('A 시세', null, {}); const n1 = F.sent.length;
    await H.handle('더 알려줘', null, { turns: [{ r: 'u', t: 'A 시세' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const cx = (F.sent.slice(n1).find(b => b.start) || {}).start.ctx || '';
    check('㉝ ctx: no 없음 · band 지번 가림 · 날짜 2026-11-21 그대로', !/"no"/.test(cx) && !/12-3/.test(cx) && /2026-11-21/.test(cx), cx); }
  /* ㉚ 계산 카드 관련성(6차 J4#2): 질문 주제도 아니고 답에도 숫자가 안 쓰인 카드는 붙이지 않음 · 답이 그 숫자를 쓰거나 질문이 그 주제면 붙임 */
  { const card = (title, val) => ({ ok: true, value: {}, calcView: { title, inputs: [], result: { label: title, value: val }, rows: [{ label: '과정', value: val }] }, basis: ['b'] });
    const go = async (q, title, val, txt) => { const TLc = { NAMES: ['calc_card'], TOOLS: AT.TOOLS, checkCall: () => null, run: async () => card(title, val) };
      const F = fakeGw([['calc_card', { id: 'x' }]], () => txt); return ((await V2.create({ gw: F.gw, E, TL: TLc }).handle(q, null, {})).msgs[0].hy.calcViews || []).length; };
    const a1 = await go('전세 끼고 사면 얼마 필요해?', '조건에 맞는 단지', '183곳', '매매가에서 전세를 뺀 금액이 필요해요.');
    const a2 = await go('전세 끼고 사면 얼마 필요해?', '조건에 맞는 단지', '183곳', '조건에 맞는 단지는 183곳이에요.');
    const a3 = await go('취득세는 얼마야?', '취득세 계산', '4,950만 원', '아래 계산과 같아요.');
    const a4 = await go('전세 끼고 사면 얼마 필요해?', '집 살 때 집값 말고 드는 돈', '539만 원', '부대비용 539만 원을 더하면 돼요.');
    check('㉚ 무관 카드 없음 · 답이 숫자를 쓰면 붙임 · 질문 주제면 붙임', a1 === 0 && a2 === 1 && a3 === 1 && a4 === 1, { a1, a2, a3, a4 }); }
  /* ㉛ 6차 재확인 J5#3: 같은 주제 카드 2장(5억 기준·3억 7,400만 원 기준) 중 답이 숫자를 쓴 카드만 */
  { let i = 0; const C2 = [{ ok: true, value: { head: '취득세 4,000만 원' }, calcView: { title: '취득세는 얼마 나와요?', inputs: [], result: { label: '취득세', value: '4,000만 원' }, rows: [] }, basis: ['b'] }, { ok: true, value: { head: '매매가 3억 7,400만 원 취득세 합계 3,142만 원' }, calcView: { title: '취득세 계산', inputs: [{ label: '매매가', value: '3억 7,400만 원' }], result: { label: '취득세 합계', value: '3,142만 원' }, rows: [] }, basis: ['b'] }];
    const TLc = { NAMES: ['calc_card'], TOOLS: AT.TOOLS, checkCall: () => null, run: async () => C2[i++ % 2] };
    const F = fakeGw([['calc_card', { id: 'acq' }], ['calc_card', { id: 'acq2' }]], () => '취득 뒤 2주택이면 취득세는 3,142만 원이에요.');
    const rr = await V2.create({ gw: F.gw, E, TL: TLc }).handle('취득세까지 포함하면? 2주택이 돼', null, {}); if (!rr.msgs) console.log(JSON.stringify(rr).slice(0, 600)); const cv = (rr.msgs && rr.msgs[0].hy.calcViews) || [];
    check('㉛ 같은 주제 카드 중 답이 쓴 카드(3,142만 원)만', cv.length === 1 && cv[0].result.value === '3,142만 원', cv.map(v => v.result.value)); }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
