/* v2 10회차 대화 품질: DQ3 기준 문장·1위 심층(l002·l102·l152·l043·l120·r1-3) · DQ6 이어 묻기 단추(앞 말 종류) · DQ7 '전세 끼고' 전월세 바로가기(r3-3) */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '28177', name: '미추홀구', sido: '인천광역시', short: '인천' }, { code: '27290', name: '달서구', sido: '대구광역시', short: '대구' }, { code: '30200', name: '유성구', sido: '대전광역시', short: '대전' }, { code: '50130', name: '서귀포시', sido: '제주특별자치도', short: '제주' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
/** 가짜 서버: script = 차례마다 { calls:[[이름, 인자]] } 또는 { final:'글' } 또는 { fail:'why' } */
function mkGw(script, log) { let k = 0;
  return LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; log.push(b);
    const s = script[Math.min(k++, script.length - 1)];
    if (s.fail) return { ok: false, why: s.fail };
    if (s.calls) return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: s.calls.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) };
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: s.final || '답이에요.' }; } }); }
function mk(script, res, o) { const seen = [], bodies = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return res ? res(c) : { ok: true, value: { head: 'ok', rows: ['1. 가'] } }; } };
  const E = { G, sggList, sidoList: IX.sido, today: '2026-12-28' };
  const A = V2.create(Object.assign({ gw: mkGw(script, bodies), E, TL, retryMs: 0 }, o || {}));
  return { A, seen, bodies, ask: async (q, info) => { const r = await A.handle(q, null, info || {}); return { r, hy: r && r.msgs && r.msgs[0] && r.msgs[0].hy, trace: r && r.trace }; } }; }
const AS = require('../assets/asst-style.js'), AV = require('../assets/asst-view.js');
(async () => {
  const ROW = '1. 강남구 자곡동 — 공장 · 용도지역 준주거 — 건물 90.8㎡ · 8층 — 8억 3,000만 원 (건물 3.3㎡당 3,020만 원) — 2026.11.05 계약 · 2017년 준공';
  const res = () => ({ ok: true, value: { head: '서울 강남구 ~40억 원 공장·창고 건물 3.3㎡당 가격 낮은 거래 5건', rows: [ROW, '2. 강남구 자곡동 — 공장 — 건물 62.8㎡ — 6억 3,500만 원 (건물 3.3㎡당 3,344만 원) — 2026.08.14 계약', '3. 강남구 신사동 — 창고시설 — 건물 108.9㎡ — 11억 1,635만 원 (건물 3.3㎡당 3,389만 원) — 2026.04.17 계약'], total: 5 } });
  { const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000, metric: 'value', n: 5 }]] }, { final: '강남구 공장·창고 최근 1년 거래는 5건이었어요.\n\n**1위 자세히**\n\n자곡동 첫 후보는 2017년 준공 공장이에요.' }], res);
    const x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?'), p0 = String(x.hy.t).split(/\n\s*\n/)[0];
    t(/3\.3㎡당 가격 낮은 순 기준으로 골랐어요/.test(p0) && !/낮은 거래 5건 조건/.test(x.hy.t), "기준 문장: '… 낮은 거래 5건 조건' → '… 낮은 순 기준으로 골랐어요'", p0);
    t(/특히 1위\(강남구 자곡동\)는 건물 90\.8㎡ · 8층 · 8억 3,000만 원 \(건물 3\.3㎡당 3,020만 원\) · 2026\.11\.05 계약 · 2017년 준공이에요\./.test(p0), '1위 심층 한 문장(도구 줄 값 그대로)을 첫 문단에', p0); }
  { const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000 }]] }, { final: '강남구 공장 거래는 5건이에요. 특히 1위 자곡동은 8억 3,000만 원, 건물 90.8㎡로 가장 저렴해요.' }], res);
    const x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?'); t(!/특히 1위\(/.test(x.hy.t), '이미 1위를 숫자로 설명했으면 붙이지 않음', x.hy.t); }
  /* DQ6: 이번 말에 종류가 없는 이어 묻기 — 앞 사용자 말의 종류로 이어 묻기 단추 */
  { const D = AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', [{ tool: 'calc_card', args: { q: 'x' }, r: { ok: true } }], { ctx: '광주광역시 용봉동 다가구 매매 4억 7천 이하' });
    t(D.quick && D.quick.length && /월세 수익률|최근 1년|전세 시세/.test(D.quick.map(x => x[1]).join(' ')), '앞 말이 다가구면 다가구 이어 묻기 단추', D);
    const D2 = AS.dqFix('계산할 수 없어요.', '면적당 가격, 면적 없으면 계산 안 해', [{ tool: 'calc_card', args: {}, r: { ok: false } }], { ctx: '동홍동 토지 매매 최근 2년 3억 이하' });
    t(D2.quick && /용도지역|개발 계획/.test(D2.quick.map(x => x[1]).join(' ')), '도구가 실패해도 앞 말이 토지면 토지 이어 묻기 단추', D2); }
  /* DQ7: '전세 끼고 사면 내 돈은 얼마 들어?' → 전월세 시세 바로가기도 */
  { const L = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000 }, r: { ok: true } }], '전세 끼고 사면 내 돈은 얼마 들어?', { G, sggList, sidoList: IX.sido });
    t(!L.some(l => /^jeonse\//.test(l.href)) && L.some(l => l.t === '취득세 계산기'), "'전세 끼고' 질문이라도 종류를 모르면 전월세 바로가기 없음(아파트 기본값 금지) · 취득세 계산기는 그대로", L);
    const La = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000, kind: 'apt' }, r: { ok: true } }], '전세 끼고 사면 내 돈은 얼마 들어?', { G, sggList, sidoList: IX.sido });
    t(La.some(l => l.t === '전월세 시세' && l.href === 'jeonse/?k=a') && La.some(l => l.t === '취득세 계산기'), "'전세 끼고' + 도구 종류 아파트 → 전월세 시세 + 취득세 계산기", La);
    const L2 = AV.shortcuts([{ tool: 'acq_tax', args: { price: 50000 }, r: { ok: true } }], '5억 아파트 취득세 얼마야?', { G, sggList, sidoList: IX.sido });
    t(!L2.some(l => l.t === '전월세 시세'), '그냥 취득세 질문에는 전월세 바로가기 없음', L2); }
  /* ===== 12/28 ChatGPT 독립 QA HOLD #926 반례 + 같은 계열 변형 ===== */
  /* DQ6: 앞 말이 여러 종류면 가장 최근 말의 종류(고정 우선순위 아님), 한 말에 두 종류면 '말고' 같은 바꾸는 말일 때만 마지막 종류, 아니면 일반 */
  { const calc = [{ tool: 'calc_card', args: { q: 'x' }, r: { ok: true } }], labs = D => (D.quick || []).map(x => x[1]).join(' ');
    const K0 = { offi: /월세 수익률|전세가율|역세권/, house: /월세 수익률|전세 시세/, land: /용도지역|개발 계획/, apt: /가격 흐름|전세가율|대출 한도/, villa: /전세가율|재개발/, building: /상가 시세|토지 가격/, shop: /공실률|임대수익률/ };
    for (const [ctx, want, nm] of [['제주 토지 매매\n서울 오피스텔 매매', 'offi', '토지→오피스텔'], ['서울 빌딩 매매\n광주 단독주택 매매', 'house', '빌딩→단독주택'], ['서울 오피스텔 매매\n제주 토지 매매', 'land', '오피스텔→토지'],
      ['부산 상가 매매\n대구 아파트 매매', 'apt', '상가→아파트'], ['광주 공장 매매\n세종 빌라 전세', 'villa', '공장→빌라'], ['서울 아파트 시세\n그럼 꼬마빌딩은?', 'building', '아파트→꼬마빌딩'],
      ['강남 토지 매매\n토지 말고 상가는?', 'shop', '한 말 안 \'말고\' → 마지막 종류'], ['제주 토지 매매\n그럼 수익률은?', 'land', '종류 없는 최근 말은 건너뜀']]) {
      const D = AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', calc, { ctx }); const L = labs(D);
      const others = Object.keys(K0).filter(k => k !== want && !K0[k].test(L)); t(K0[want].test(L) && L === labs(AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', calc, { ctx: ctx.split('\n').filter(l => AS.kindOfCtx(l)).pop() || '' })), `DQ6 이어 묻기 단추 = 최근 종류(${nm})`, { L, want }); void others; }
    const Dm = AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', calc, { ctx: '서울 오피스텔이랑 토지 둘 다 궁금해' });
    t(!/(용도지역|개발 계획)/.test(labs(Dm)) || /오피스텔/.test(labs(Dm)) === false, 'DQ6 한 말에 두 종류(바꾸는 말 없음)면 어느 한쪽 종류로 단정하지 않음', labs(Dm));
    t(AS.kindOfCtx ? AS.kindOfCtx('서울 오피스텔이랑 토지 둘 다 궁금해') === '' : true, 'DQ6 모호하면 종류 없음');
    /* v2 실제 경로: 대화 앞 말 두 개(토지 → 오피스텔) 뒤 종류 없는 이어 묻기 */
    const M = mk([{ final: '연간 임대수입 ÷ 매입가격 × 100이에요.' }]);
    const x = await M.ask('연 수익률 계산식만 설명', { turns: [{ r: 'u', t: '제주 토지 매매' }, { r: 'b', t: '제주 토지는…' }, { r: 'u', t: '서울 오피스텔 매매' }, { r: 'b', t: '서울 오피스텔은…' }], users: ['제주 토지 매매', '서울 오피스텔 매매'] });
    t(!/(용도지역|개발 계획)/.test((x.hy.quick || []).map(q => q[1]).join(' ')), 'DQ6 v2 경로: 토지→오피스텔 뒤 토지 단추 없음', x.hy.quick); }
  /* DQ7: 전월세 바로가기 종류 = 전월세 화면이 받는 종류(a·d·o·v)만, 상가·빌딩·토지는 링크 없음 */
  { const E = { G, sggList, sidoList: IX.sido }, jl = L => (L.find(l => l.t === '전월세 시세') || {}).href || '';
    for (const [kind, q, want] of [['house', '다가구 전세 끼고 사면 내 돈은 얼마?', 'jeonse/?k=d&g=29170'], ['house_rent', '다가구 전세 끼고 사면 내 돈은 얼마?', 'jeonse/?k=d&g=29170'], ['off', '오피스텔 전세 끼고 사면 내 돈은?', 'jeonse/?k=o&g=29170'],
      ['offi', '오피스텔 전세 끼고 사면 내 돈은?', 'jeonse/?k=o&g=29170'], ['villa', '빌라 갭으로 사면?', 'jeonse/?k=v&g=29170'], ['apt', '아파트 전세 끼고 사면?', 'jeonse/?k=a&g=29170'], ['dandok', '단독주택 전세 안고 사면 얼마 들어?', 'jeonse/?k=d&g=29170'],
      ['shop', '상가 전세 끼고 사면 내 돈은?', ''], ['building', '꼬마빌딩 전세 끼고 사면?', ''], ['land', '토지 전세 끼고 사면?', ''], ['comm', '상가 갭 투자', '']]) {
      const L = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000, kind, code: '29170' }, r: { ok: true } }], q, E);
      t(jl(L) === want, `DQ7 전세 끼고 ${kind} → ${want || '전월세 링크 없음'}`, L); }
    const Lt = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000, code: '29170' }, r: { ok: true } }], '다가구 전세 끼고 사면 내 돈은 얼마?', E);
    t(jl(Lt) === 'jeonse/?k=d&g=29170', 'DQ7 종류 인자 없으면 말에서(다가구 → d)', Lt);
    const Lr = AV.shortcuts([{ tool: 'lease_calc', args: { kind: 'shop', code: '29170' }, r: { ok: true } }], '상가 월세 시세', E);
    t(!Lr.some(l => /^jeonse\/\?k=a/.test(l.href)), 'DQ7 상가 전월세 질문에 아파트 전월세 링크 없음', Lr); }
  /* DQ3: 1위 설명에 순위 기준 값(가격·단가)이 없으면 심층 문장 — 연식·면적만으론 부족, 다른 숫자 인정 안 함. 기준을 바꿔도(면적·준공·가격) 같은 원칙 */
  { const cases = [
      ['강남구 공장 거래는 5건이에요.\n\n**1위 자세히**\n\n자곡동은 2017년 준공, 건물 90.8㎡입니다.', true, '연식+면적만 → 보충'],
      ['강남구 공장 거래는 5건이에요. 1위 자곡동은 2017년 준공이에요.', true, '연식만 → 보충'],
      ['강남구 공장 거래는 5건이에요. 1위 자곡동은 8억 3,000만 원, 건물 90.8㎡예요.', false, '그 후보의 실제 총액(가격 기준) 있음 → 그대로'],
      ['강남구 공장 거래는 5건이에요. 1위 자곡동은 6억 3,500만 원, 건물 62.8㎡예요.', true, '다른 후보 총액 → 인정 안 함'],
      ['강남구 공장 거래는 5건이에요. 1위 자곡동은 건물 3.3㎡당 3,020만 원으로 가장 낮아요(8억 3,000만 원).', false, '기준 값(3,020만) 있음 → 그대로'],
      ['강남구 공장 거래는 5건이에요. 특히 1위 자곡동은 3.3㎡당 3,344만 원·6억 3,500만 원이에요.', true, '다른 후보 값(3,344만) → 인정 안 함']];
    for (const [fin, add, nm] of cases) { const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000, metric: 'value', n: 5 }]] }, { final: fin }], res);
      const x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?'), p0 = String(x.hy.t).split(/\n\s*\n/)[0];
      t(add ? /특히 1위\(강남구 자곡동\)는 [^\n]*3\.3㎡당 3,020만 원/.test(p0) : !/특히 1위\(/.test(x.hy.t), `DQ3 ${nm}`, x.hy.t); }
    const resA = () => ({ ok: true, value: { head: '서울 강남구 공장 건물 면적 넓은 거래 5건', rows: ['1. 강남구 수서동 — 공장 — 건물 512.4㎡ · 5층 — 41억 원 (건물 3.3㎡당 2,645만 원) — 2026.10.01 계약 · 1999년 준공', '2. 강남구 자곡동 — 공장 — 건물 300.1㎡ — 30억 원 — 2026.07.01 계약'], total: 5 } });
    for (const [fin, add, nm] of [['면적 넓은 공장 5건이에요. 1위 수서동은 41억 원이에요.', true, '면적 기준인데 가격만 → 보충'], ['면적 넓은 공장 5건이에요. 1위 수서동은 건물 512.4㎡로 가장 넓어요.', false, '면적 기준 값 있음 → 그대로']]) {
      const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', metric: 'area', n: 5 }]] }, { final: fin }], resA);
      const x = await M.ask('강남구 공장 면적 넓은 곳 추천해 줘'); t(add ? /특히 1위\(강남구 수서동\)는 [^\n]*512\.4㎡/.test(x.hy.t) : !/특히 1위\(/.test(x.hy.t), `DQ3 ${nm}`, x.hy.t); } }
  /* ===== ChatGPT 재검증 HOLD #926 12/28 18:29 — 실패 19개 전부 + 변형 ===== */
  /* DQ7: 실제 handle 경로 — 앞 말의 종류, AI 가 종류 인자를 뺀 closing_costs */
  { const E = { G, sggList, sidoList: IX.sido }, hrefs = L => (L || []).map(l => l.href).filter(h => /^jeonse\/\?/.test(h)), Q = '전세 끼고 사면 내 돈은 얼마?', F = '매수가와 보증금의 차액, 취득비용을 함께 봐야 해요.';
    for (const [ty, want] of [['다가구', 'd'], ['오피스텔', 'o'], ['빌라', 'v'], ['상가', ''], ['아파트', 'a'], ['단독주택', 'd'], ['연립', 'v'], ['꼬마빌딩', ''], ['토지', ''], ['공장', ''], ['', '']]) {
      const u0 = `광주 북구 ${ty} 매매 5억`, M = mk([{ calls: [['closing_costs', { price: 50000, code: '29170' }]] }, { final: F }], () => ({ ok: true, value: { total: 900 } }));
      const x = await M.ask(Q, { turns: [{ r: 'u', t: u0 }, { r: 'b', t: '매매 자료예요.' }], users: [u0] }), h = hrefs(x.hy.links);
      t(JSON.stringify(h) === JSON.stringify(want ? [`jeonse/?k=${want}&g=29170`] : []), `DQ7 handle: 앞 말 '${ty || '종류 없음'}' → ${want ? 'k=' + want : '전월세 바로가기 없음'}`, x.hy.links);
      const L = AV.shortcuts([{ tool: 'closing_costs', args: { price: 50000, code: '29170' }, r: { ok: true } }], `${ty} ${Q}`, E); t(JSON.stringify(hrefs(L)) === JSON.stringify(h), `DQ7 helper: 이번 말 '${ty || '종류 없음'}' 같은 결과`, L); }
    const L1 = (args, q, ctxAll, ok) => hrefs(AV.shortcuts([{ tool: 'closing_costs', args: Object.assign({ price: 50000, code: '29170' }, args), r: { ok: ok !== false, why: 'nodata' } }], q, Object.assign({ ctxAll }, E)))[0] || '';
    t(L1({ kind: 'rent' }, '다가구 ' + Q) === 'jeonse/?k=d&g=29170', "DQ7 kind 'rent'(거래 종류)는 부동산 종류가 아님 → 말한 다가구");
    t(L1({ kind: 'rent' }, Q) === '', "DQ7 kind 'rent' 뿐이면 바로가기 없음");
    t(L1({ kind: 'house' }, Q, '광주 북구 아파트 시세') === 'jeonse/?k=d&g=29170', 'DQ7 이번 도구 종류가 앞 말보다 먼저');
    t(L1({ kind: 'apt' }, '다가구 ' + Q) === '', 'DQ7 도구 종류와 이번 말의 종류가 다르면 바로가기 없음');
    t(L1({ kind: 'villa' }, Q, '', false) === 'jeonse/?k=v&g=29170', 'DQ7 도구가 실패해도 AI 가 적어 보낸 종류는 근거');
    t(L1({}, Q, '광주 오피스텔 매매\n빌라는 안 볼래') === '' && L1({}, Q, '서울 빌라 매매\n아파트는 관심 없어') === '' && L1({}, Q, '아파트랑 빌라 둘 다 볼래') === '', 'DQ7 부정·두 종류 → 바로가기 없음');
    t(L1({}, Q, '광주 아파트 매매\n아파트 말고 빌라 매매') === 'jeonse/?k=v&g=29170', "DQ7 '아파트 말고 빌라' → 빌라"); }
  /* DQ6 부정·별칭·취소된 종류 */
  { const calc = [{ tool: 'calc_card', args: { q: 'x' }, r: { ok: true } }], labs = ctx => (AS.dqFix('연간 임대수입 ÷ 매입가격 × 100이에요.', '연 수익률 계산식만 설명', calc, { ctx }).quick || []).map(x => x[1]).join(' '), APT = /가격 흐름|전세가율|대출 한도/;
    t(labs('서울 빌라 매매\n아파트는 관심 없어') && !APT.test(labs('서울 빌라 매매\n아파트는 관심 없어')), "DQ6 '아파트는 관심 없어' → 아파트 단추 없음(중립)", labs('서울 빌라 매매\n아파트는 관심 없어'));
    t(AS.kindOfCtx('서울 공장 매매\n공장 말고 오피스텔 단지') === 'offi' && /역세권|월세 수익률/.test(labs('서울 공장 매매\n공장 말고 오피스텔 단지')), "DQ6 '공장 말고 오피스텔 단지' → 오피스텔('단지'는 아파트로 보지 않음)");
    t(!/재개발|전세가율/.test(labs('광주 오피스텔 매매\n빌라는 안 볼래')), "DQ6 '빌라는 안 볼래' → 빌라 단추 없음", labs('광주 오피스텔 매매\n빌라는 안 볼래'));
    t(!/용도지역|개발 계획/.test(labs('상가를 보고 싶고, 토지는 제외해 줘')), "DQ6 '토지는 제외해 줘' → 토지 단추 없음");
    for (const x of ['아파트는 됐고', '빌라 싫어', '토지는 빼 줘', '상가 말고', '아파트도 아니고 빌라도 아니야', '오피스텔은 이제 그만']) t(AS.kindOfCtx('서울 땅 시세\n' + x) === '', `DQ6 변형: '${x}' → 종류 단정 없음`, AS.kindOfCtx('서울 땅 시세\n' + x));
    t(!/(아파트|빌라|오피스텔|상가|토지|공장|건물|전세)/.test(AS.NEXT_Q.any.map(x => x.join(' ')).join(' ')), '중립 단추 문구에 종류 낱말 없음', AS.NEXT_Q.any);
    t(AS.kindOfCtx('서울 상가 매매') === 'shop' && AS.kindOfCtx('서울 아파트 5억 이하') === 'apt' && AS.kindOfCtx('빌라에서 오피스텔로 바꿔 줘') === 'offi', '대조: 또렷한 한 종류·바꿔 달라는 말은 그대로'); }
  /* DQ3 정확한 수치 + 1위를 말한 같은 문장 */
  { const R9 = () => ({ ok: true, value: { head: '서울 강남구 ~40억 원 공장·창고 건물 3.3㎡당 가격 낮은 거래 5건', rows: [ROW, '2. 강남구 신사동 — 공장 — 건물 45.7㎡ — 18억 3,000만 원 (건물 3.3㎡당 13,020만 원) — 2026.08.14 계약'], total: 5 } }), H = '강남구 공장 거래는 5건이에요. ';
    for (const [fin, add, nm] of [['1위 자곡동은 2017년 준공입니다. 2위 신사동은 3.3㎡당 13,020만 원이에요.', 1, "2위 13,020만 안의 '3,020'"], ['1위 자곡동은 2017년 준공입니다. 서초동 공장은 3.3㎡당 3,020만 원이에요.', 1, '다른 지역의 같은 3,020만'], ['1위 자곡동은 2017년 준공입니다. 2위 신사동은 18억 3,000만 원이에요.', 1, "2위 18억 3,000만 안의 '8억 3,000'"],
      ['1위 자곡동은 3.3㎡당 3,020만 원이에요.', 0, '정상 1위 단가'], ['1위 자곡동은 8억 3,000만 원이에요.', 0, '정상 1위 총액'],
      ['1위 자곡동은 2017년 준공이고 2위 신사동은 8억 3,000만 원이에요.', 1, '한 문장에서 2위에 붙은 값'], ['1위 자곡동은 2017년 준공이고, 서초구 평균은 3.3㎡당 3,020만 원이에요.', 1, '같은 문장이지만 다른 대상의 값'], ['1위 자곡동은 3.3㎡당 13,020만 원이에요.', 1, '1위 값을 틀리게 말함'], ['1위 자곡동은 총액 3,020만 원이에요.', 1, '단가 숫자를 총액으로 말함'], ['1위 자곡동은 3.3㎡당 8억 3,000만 원이에요.', 1, '총액을 단가로 말함'],
      ['1위는 자곡동으로, 가격은 8억 3,000만 원이에요.', 0, '가격이 주어인 이어진 절'], ['3.3㎡당 3,020만 원으로 1위는 자곡동이에요.', 0, '값을 먼저 말함'], ['1위 자곡동은 8.3억 원이에요.', 0, '8.3억 = 8억 3,000만']]) {
      const M = mk([{ calls: [['nonres_rank', { kind: 'factory', region: '강남구', price_max: 400000, metric: 'value', n: 5 }]] }, { final: H + fin }], R9), x = await M.ask('사십 억으로 서울 강남구 공장 투자하면 괜찮을까?');
      t(add ? /특히 1위\(강남구 자곡동\)는 [^\n]*8억 3,000만 원 \(건물 3\.3㎡당 3,020만 원\)/.test(x.hy.t) : !/특히 1위\(/.test(x.hy.t), `DQ3 ${nm} → ${add ? '1위 값 보충' : '그대로'}`, x.hy.t); }
    t(!AS.rankDeep('x', ['6. 강남구 자곡동 — 8억 원'], '가격').need, 'DQ3 첫 줄이 1위가 아니면(다음 쪽) 1위라고 하지 않음'); }
  /* 12/28 새 판정 기준(질문 해결) — 이어 묻기·바로가기 단추 합쳐 최대 5개, 결론 종류와 맞는 것만 */
  { const QK = [['~a', '역세권 오피스텔'], ['~b', '토지 가격도'], ['~c', '월세 수익률'], ['~d', '전세가율'], ['~e', '아파트 시세도'], ['~f', '관리비']];
    const resQ = c => c.tool === 'budget_search' ? { ok: true, value: { head: '마포구 오피스텔 매매 후보', items: [{ apt: '가 오피스텔', price: 30000 }], rows: ['1. 가 오피스텔 — 3억 원'] }, quick: QK, links: [{ t: '국토부 실거래', href: 'https://rt.molit.go.kr/' }, { t: '오피스텔 지도', href: 'map/?t=o' }] } : { ok: false, why: 'nomatch' };
    for (const q of ['마포구 3억 오피스텔 매매 추천해 줘', '마포구 오피스텔 3억 이하 어디가 좋아?']) {
      const M = mk([{ calls: [['budget_search', { deal: 'sale', region: '마포구', kind: 'offi', max: 30000 }]] }, { final: '마포구 오피스텔 후보예요.' }], resQ);
      const x = await M.ask(q), nq = (x.hy.quick || []).length, nl = (x.hy.links || []).length, labs = (x.hy.quick || []).map(z => z[1]).concat((x.hy.links || []).map(z => z.t));
      t(nq + nl <= 5 && nq + nl >= 3, `단추 합쳐 3~5개: ${q}`, { nq, nl, labs });
      t(!labs.some(l => /(토지|아파트)/.test(l)), `오피스텔 결론에 다른 종류 단추(토지·아파트) 없음: ${q}`, labs); } }
  /* ===== ChatGPT 재검증 HOLD #926 12/28 21:57 — 사용자가 거절한 종류를 도구 종류가 덮어 바로가기·이어 묻기를 만들던 것 ===== */
  { const E = { G, sggList, sidoList: IX.sido }, Q = '광주 북구 전세 끼고 사면 내 돈은 얼마?', F = '매수하려면 보증금 차액을 확인해야 해요.', RL = (kind, ok) => [{ tool: 'region_lease', args: { kind, region: '광주광역시 북구' }, r: ok === false ? { ok: false, why: 'nodata' } : { ok: true } }];
    const KO = { apt: ['아파트', 'a', /가격 흐름|전세가율|대출 한도|아파트/], villa: ['빌라', 'v', /재개발|전세가율|빌라/], offi: ['오피스텔', 'o', /월세 수익률|역세권|전세가율|오피스텔/], house: ['다가구', 'd', /월세 수익률|최근 1년|전세 시세|다가구/] };
    const H = async (q, calls, turns) => { const M = mk([{ calls }, { final: F }], () => ({ ok: true, value: { head: 'h', rows: ['r'] } })), us = (turns || []).filter(x => x.r === 'u').map(x => x.t); return (await M.ask(q, turns ? { turns, users: us } : {})).hy; };
    const neutral = (hy, k) => { const L = (hy.links || []).map(l => l.href), q = (hy.quick || []).map(x => x[1]).join(' '); return !L.some(h => /^(jeonse\/\?|mine\/|map\/\?|check\/\?t=)/.test(h)) && !KO[k][2].test(q); };
    for (const k of Object.keys(KO)) { const [ko, jk] = KO[k], q = `${ko}는 관심 없어. ${Q}`.replace('오피스텔는', '오피스텔은');
      t(AS.activeKind(q, RL(k), '') === '', `HOLD activeKind: '${ko} 관심 없어' + 도구 ${k} → 종류 없음`, AS.activeKind(q, RL(k), ''));
      const L = AV.shortcuts(RL(k), q, E).map(l => l.href); t(!L.some(h => /^(jeonse\/\?|mine\/|map\/\?)/.test(h)), `HOLD shortcuts: 거절한 ${ko} 링크 없음`, L);
      let hy = await H(q, [['region_lease', { kind: k, region: '광주광역시 북구' }]]); t(hy && neutral(hy, k), `HOLD handle: 거절한 ${ko} → 바로가기·이어 묻기 중립`, hy && [hy.links, hy.quick]);
      for (const n of [`${ko} 말고 다른 걸로. ${Q}`, `${ko} 제외하고 ${Q}`, `${ko}? 관심 없어. ${Q}`, `${Q} ${ko} 빼고`, `${ko} 안 볼래. ${Q}`, `관심 없는 건 ${ko}예요. ${Q}`]) t(AS.activeKind(n, RL(k), '') === '' && AS.activeKind(n, RL(k, false), '') === '', `변형(성공·실패 도구): ${n}`, AS.activeKind(n, RL(k), ''));
      /* 앞 말에서 거절 */
      t(AS.activeKind(Q, RL(k), `광주 북구 시세\n${ko} 관심 없어`) === '', `앞 말에서 ${ko}를 거절 → 종류 없음`);
      t(AS.activeKind(Q, RL(k), `${ko} 관심 없어\n다시 ${ko} 보여 줘`) === k, `앞에서 거절했다가 다시 ${ko}를 보자고 함 → ${k}`);
      hy = await H(Q, [['region_lease', { kind: k, region: '광주광역시 북구' }]], [{ r: 'u', t: `${ko} 관심 없어` }, { r: 'b', t: '네.' }]); t(hy && neutral(hy, k), `handle: 앞 말에서 거절한 ${ko} → 중립`, hy && [hy.links, hy.quick]);
      /* 대조: 거절하지 않은 종류의 도구 성공은 그대로 */
      const o = k === 'villa' ? 'apt' : 'villa', oq = `${KO[o][0]}는 관심 없어. ${Q}`;
      t(AS.activeKind(oq, RL(k), '') === k && AS.activeKind(oq, RL(o).concat(RL(k)), '') === k && AS.activeKind(oq, RL(k).concat(RL(o)), '') === k, `대조: ${KO[o][0]} 거절 + 도구 ${k} 성공 → ${k}`, AS.activeKind(oq, RL(k), ''));
      hy = await H(`${ko} ${Q}`, [['region_lease', { kind: k, region: '광주광역시 북구' }]]); t(hy && (hy.links || []).some(l => l.href.indexOf(`jeonse/?k=${jk}`) === 0), `대조 handle: ${ko} 전세 끼고 → k=${jk}`, hy && hy.links);
      hy = await H(oq, [['region_lease', { kind: k, region: '광주광역시 북구' }]]); t(hy && (hy.links || []).some(l => l.href.indexOf(`jeonse/?k=${jk}`) === 0), `대조 handle: ${KO[o][0]} 거절 + 도구 ${ko} → k=${jk}`, hy && hy.links); }
    /* 여러 종류 비교 → 한 종류로 단정하지 않음 */
    for (const q of ['아파트랑 빌라 중 전세 끼고 사기 좋은 건?', '광주 북구 아파트와 빌라 전세 비교해 줘']) for (const k of ['apt', 'villa']) { const L = AV.shortcuts(RL(k), q, E).map(l => l.href);
      t(AS.activeKind(q, RL(k), '') === '' && !L.some(h => /^(jeonse\/\?|mine\/|map\/\?)/.test(h)), `HOLD 비교: 한 종류(${k}) 링크로 단정하지 않음: ${q}`, L); }
    /* 상가·토지·공장·빌딩 거절 */
    for (const [ko, k] of [['상가는', 'shop'], ['토지는', 'land'], ['공장은', 'factory'], ['빌딩은', 'building']]) { const R = [{ tool: 'nonres_rank', args: { kind: k, region: '광주 북구' }, r: { ok: true } }], q = `${ko} 관심 없어. 광주 북구 시세 알려 줘`, L = AV.shortcuts(R, q, E).map(l => l.href);
      t(AS.activeKind(q, R, '') === '' && !L.some(h => /map\/\?|check\/\?t=|mine\//.test(h)), `거절한 종류(${ko}) 지도·매물 링크 없음`, L);
      const L2 = AV.shortcuts(R, `광주 북구 ${ko.slice(0, -1)} 시세 알려 줘`, E).map(l => l.href); t(L2.some(h => /map\/\?kd=(bld|land)/.test(h)), `대조: ${ko.slice(0, -1)} 시세 → 지도 링크 그대로`, L2); }
    /* 대조: 바꿔 달라는 말, 종류가 아닌 것을 부정한 말 */
    t(AS.activeKind(`아파트 말고 빌라 ${Q}`, RL('villa'), '') === 'villa' && AS.activeKind(`아파트 말고 빌라 ${Q}`, RL('apt'), '') === '', "대조: '아파트 말고 빌라' → 빌라 도구만 근거");
    for (const q of ['주차 안 되는 빌라 전세 시세', '빌라 전세 사기 위험 없는지 봐 줘', '빌라 사면 손해는 아닐까? 하자 없는 곳으로', '빌라 전세 안전하지 않아?', '반지하 빼고 빌라 전세 알려 줘']) t(AS.activeKind(q, RL('villa'), '') === 'villa', `대조: 종류를 거절한 말이 아님 → 빌라 그대로: ${q}`, AS.activeKind(q, RL('villa'), '')); }
  console.log(`v2-r10-dq: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
