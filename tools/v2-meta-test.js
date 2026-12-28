/* 답 끝 기계용 한 줄(assets/asst-meta.js — 조회 번호·붙일 표·첨부·뺀 종류·원한 기간) + 통합본 #941 '7건 원 결함 재시험' 반례
   실제 handle·gateway 를 돌리고 AI 답과 도구 자료만 모의. [줄 있음] = 새 구조, [줄 없음] = 지금 규칙(대신 쓰는 길) */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js'), M = require('../assets/asst-meta.js'), TB = require('../assets/asst-tables.js'), HYB = require('../assets/assistant-hybrid.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; }).concat([{ code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 900)); } };
/** script: { calls:[…] } | { final } 차례로. 돌려줌 { hy, seen, bodies, outs } */
async function go(q, script, res, prev) { const seen = [], bodies = []; let k = 0;
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return res(c); } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true }; bodies.push(b); const s = script[Math.min(k++, script.length - 1)];
    return s.calls ? { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: s.calls.map((c, i) => ({ call_id: `c${k}_${i}`, name: c[0], arguments: JSON.stringify(c[1]) })) } : { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: s.final }; } });
  const turns = []; (prev || []).forEach(p => turns.push({ r: 'u', t: p }, { r: 'b', t: '네, 알겠어요.' }));
  const r = await V2.create({ gw, E: { G, sggList, sidoList: IX.sido, today: '2026-12-28' }, TL, retryMs: 0 }).handle(q, null, { turns, users: prev || [] });
  return { hy: r.msgs[0].hy, seen, bodies, outs: [].concat(...bodies.map(b => (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)))) }; }
const line = o => '\n@@' + JSON.stringify(o), caps = hy => (hy.tradeTables || []).map(g => g.cap + '|' + g.rows[0][0].split('\n')[0]);
(async () => {
  /* ① 줄 읽기: 맞는 모양만, 줄은 언제나 뺌 */
  { const p = M.parse('답이에요.\n둘째 줄\n@@{"show":["q1","q2"],"attach":"n","drop":["apt"],"months":[6]}'); t(p.text === '답이에요.\n둘째 줄' && p.meta.show.length === 2 && p.meta.months[0] === 6, '줄 읽기', p);
    t(M.parse('답이에요.').meta === null && M.parse('답이에요.').text === '답이에요.', '줄 없음 → null·글 그대로');
    for (const b of ['@@{"show":["q1"', '@@{"show":"q1"}', '@@{"show":["표1"]}', '@@{"attach":"yes"}', '@@{"drop":["아파트"]}', '@@{"months":["6"]}', '@@{"months":[0]}', '@@[1]', '@@', '@@{"x":1}', '@@{"attach":"n"}\n@@{"attach":"y"}']) { const z = M.parse('답\n' + b); t(z.meta === null && z.text === '답', `모양이 틀리면 null·화면에는 안 보임: ${b}`, z); }
    t(M.parse('답\n```\n@@{"attach":"n"}\n```').text === '답', '코드 칸에 넣어도 뺌', M.parse('답\n```\n@@{"attach":"n"}\n```'));
    t(M.parse('이메일은 a@@b 꼴이 아니에요.').text === '이메일은 a@@b 꼴이 아니에요.', '글 가운데 @@ 는 그대로');
    for (const w of ['답이에요.\n@', '답이에요.\n@@', '답이에요.\n@@{"show":["q', '답이에요.\n@@{"show":["q1"]}']) t(LLM.liveText(w, ['x']) === '답이에요.', `쓰는 중에도 안 보임: ${JSON.stringify(w)}`, LLM.liveText(w, ['x'])); }
  const SPAN = { 12: ['최근 1년', '2025.12.25~2026.12.24'], 3: ['최근 3개월', '2026.09.25~2026.12.24'], 6: ['최근 6개월', '2026.06.25~2026.12.24'] };
  const tab = (cap, m, n, v) => ({ ok: true, value: { head: cap, rows: ['r'] }, asOf: `${SPAN[m].join(' ')} 계약`, tradeTables: [{ cap: cap + ' 기간별 거래 수·중간값', head: ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [[SPAN[m].join('\n'), n + '건', v + '만 원']], months: [m] }] });
  /* ② #919: 같은 종류·지역, 기간만 다른 숫자의 주인 */
  { const Q = '서울 강남구 아파트 최근 1년과 최근 3개월 거래 비교해 줘', C = m => ['area_trades', { kind: 'apt', deal: 'sale', region: '서울 강남구', months: m }], R = c => c.args.months === 12 ? tab('강남구 · 아파트', 12, 101, '81,001') : tab('강남구 · 아파트', 3, 33, '83,003'), R1 = c => c.args.months === 12 ? R(c) : { ok: false, why: 'nodata' }, S = [{ calls: [C(12), C(3)] }];
    for (const mt of ['', line({ show: ['q1', 'q2'], attach: 'n', months: [12, 3] })]) { const L = mt ? '[줄 있음]' : '[줄 없음]';
      for (const w of ['강남구 아파트 최근 1년은 33건, 최근 3개월은 101건입니다.', '강남구 아파트 최근 1년 거래가 중간값은 83,003만 원, 최근 3개월은 81,001만 원입니다.', '강남구 아파트 1년 동안 33건이고, 3개월 동안 101건이에요.']) {
        let x = await go(Q, S.concat([{ final: w + mt }]), R); t(!/33건, 최근 3개월은 101건|83,003만 원, 최근 3개월은 81,001|1년 동안 33건/.test(x.hy.t), `${L} 기간이 뒤바뀐 숫자는 나가지 않음: ${w}`, x.hy.t); t(caps(x.hy).length === 2, `${L} 두 표는 그대로`, caps(x.hy)); t(x.bodies.length === 3 && x.bodies[2].fix, `${L} 다시 쓰기는 한 번뿐`, x.bodies.length);
        x = await go(Q, S.concat([{ final: w + mt }, { final: '강남구 아파트 최근 1년은 101건, 최근 3개월은 33건이에요.' }]), R); t(/최근 1년은 101건, 최근 3개월은 33건/.test(x.hy.t) && x.hy.t.indexOf('@@') < 0, `${L} 고쳐 쓴 답은 그대로`, x.hy.t); }
      for (const g of ['강남구 아파트 최근 1년은 101건, 최근 3개월은 33건입니다.', '강남구 아파트 최근 1년 중간값은 81,001만 원, 최근 3개월은 83,003만 원이에요.', '최근 3개월 33건은 1년 101건의 3분의 1쯤이에요.']) { const x = await go(Q, S.concat([{ final: g + mt }]), R); t(x.hy.t.indexOf(g) >= 0 && x.bodies.length === 2, `${L} 정상 문장 보존·다시 쓰지 않음: ${g}`, x.hy.t); }
      { const x = await go(Q, S.concat([{ final: '강남구 아파트 최근 3개월 거래는 101건입니다.' + (mt && line({ show: ['q1'], attach: 'n', months: [12, 3] })) }]), R1); t(!/3개월 거래는 101건/.test(x.hy.t) && /최근 3개월 실거래는 확인하지 못했어요/.test(x.hy.t), `${L} 3개월을 못 받았으면 1년 숫자를 3개월로 쓰지 않음`, x.hy.t); } } }
  /* ③ #934: 면적 조회 여럿 */
  { const A = o => ['area_trades', Object.assign({ kind: 'apt', deal: 'sale', region: '서울 강남구', months: 6 }, o)], V = { 59: 90000, 84: 160000 }, R = c => V[c.args.area] || c.args.area_min === 55 || c.args.area_min === 80 ? tab(`강남구 · 아파트 전용 ${c.args.area_min === 55 || c.args.area === 59 ? 59 : 84}㎡대`, 6, c.args.area_min === 55 || c.args.area === 59 ? 7 : 3, c.args.area_min === 55 || c.args.area === 59 ? '90,000' : '160,000') : { ok: false, why: 'nomatch' };
    let x = await go('서울 강남구 59㎡대 말고 84㎡대 아파트 매매 최근 6개월', [{ calls: [A({ area: 59 }), A({ area: 84 })] }, { final: '84㎡대 아파트 거래를 정리했어요.' + line({ show: ['q2'], attach: 'n' }) }], R); t(caps(x.hy).length === 1 && /84㎡대/.test(caps(x.hy)[0]) && !/90,000/.test(x.hy.t), "[줄 있음] '59 말고 84' → 84㎡대 표만", [caps(x.hy), x.hy.t]);
    for (const mt of ['', line({ show: ['q1', 'q2'], attach: 'n' })]) { x = await go('서울 강남구 59㎡대, 84㎡대, 114㎡대 아파트 매매 비교 최근 6개월', [{ calls: [A({ area: 59 }), A({ area: 84 }), A({ area: 114 })] }, { final: '면적대별로 정리했어요. 114㎡대는 자료를 찾지 못했어요.' + mt }], R); t(caps(x.hy).length === 2 && /59㎡대/.test(caps(x.hy)[0]) && /84㎡대/.test(caps(x.hy)[1]), `${mt ? '[줄 있음]' : '[줄 없음]'} 114㎡대만 없어도 받은 두 표 보존`, caps(x.hy)); }
    x = await go('서울 강남구 59㎡대와 84㎡대 아파트 매매 비교 최근 6개월', [{ calls: [A({ area: 59 }), A({ area: 84 })] }, { final: '전용 59㎡대는 3건, 전용 84㎡대는 7건이에요.' }], R); t(!/59㎡대는 3건/.test(x.hy.t), '[줄 없음] 면적이 뒤바뀐 숫자는 나가지 않음', x.hy.t);
    x = await go('서울 강남구 59㎡대와 84㎡대 아파트 매매 비교 최근 6개월', [{ calls: [A({ area: 59 }), A({ area: 84 })] }, { final: '전용 59㎡대는 7건, 전용 84㎡대는 3건이에요.' }], R); t(/59㎡대는 7건, 전용 84㎡대는 3건/.test(x.hy.t) && x.bodies.length === 2, '[줄 없음] 맞는 면적 숫자 보존', x.hy.t); }
  /* ④ #922: 정정한 기간 — AI 가 뺀 기간을 넣음 */
  { const C = m => ['area_trades', { kind: 'land', deal: 'sale', region: '광주 북구', months: m }], N = { 3: 30, 6: 60, 12: 120 }, R = c => tab('북구 · 토지', c.args.months, N[c.args.months], '5,000');
    for (const [q, w, wrong] of [['광주 북구 토지 최근 3개월 말고 최근 6개월 거래량 알려줘', 6, 3], ['광주 북구 토지 최근 3개월 대신 1년 거래량 알려줘', 12, 3], ['광주 북구 토지 최근 6개월 거래량 말고 최근 석 달 거래량으로 보여줘', 3, 6]]) {
      const mt = q0 => line({ show: [q0], attach: 'n', months: [w] });
      let x = await go(q, [{ calls: [C(wrong)] }, { final: '토지 거래를 정리했어요.' + mt('q1') }, { calls: [C(w)] }, { final: '토지 거래를 정리했어요.' + mt('q2') }], R); t(x.seen.map(z => z[1].months).join() === [wrong, w].join() && caps(x.hy).length === 1 && caps(x.hy)[0].indexOf(SPAN[w][0]) >= 0 && x.hy.t.indexOf(N[wrong] + '건') < 0, `[줄 있음] 원한 기간과 다르면 한 번 고쳐 부르게: ${q}`, [x.seen, caps(x.hy), x.hy.t]);
      x = await go(q, [{ calls: [C(wrong)] }, { final: '토지 거래를 정리했어요.' + mt('q1') }], R); t(!caps(x.hy).length && x.hy.t.indexOf(`물어보신 ${SPAN[w][0]} 자료는 확인하지 못했어요`) === 0, `[줄 있음] 그래도 안 고치면 틀린 기간 표를 붙이지 않고 밝힘: ${q}`, [caps(x.hy), x.hy.t]);
      x = await go(q, [{ calls: [C(w)] }, { final: '토지 거래를 정리했어요.' + mt('q1') }], R); t(x.seen.length === 1 && x.bodies.length === 2 && caps(x.hy).length === 1, `[줄 있음] 맞는 인자는 그대로·호출 수 그대로: ${q}`, x.seen); }
    /* 반례 #942(12/28): 원한 기간과 받은 기간을 통째로 대조 */
    for (const kind of ['land', 'apt', 'villa']) { const K = { land: '토지', apt: '아파트', villa: '빌라' }[kind], D = m => ['area_trades', { kind, deal: 'sale', region: '광주 북구', months: m }], Q1 = `광주 북구 ${K} 최근 3개월과 최근 6개월 거래량 각각 비교해줘`, Q2 = `광주 북구 ${K} 최근 3개월 말고 최근 6개월 거래량만 알려줘`, all = h => JSON.stringify([h.t, h.tradeTables, h.asOf]);
      let y = await go(Q1, [{ calls: [D(3)] }, { final: '두 기간을 비교했어요.' + line({ show: ['q1'], attach: 'n', months: [3, 6] }) }, { calls: [D(6)] }, { final: '두 기간을 비교했어요.' + line({ show: ['q1', 'q2'], attach: 'n', months: [3, 6] }) }], R); t(y.seen.map(z => z[1].months).join() === '3,6' && caps(y.hy).length === 2, `[줄 있음] 비교 한쪽만 조회 → 나머지를 부르게(${K})`, [y.seen, caps(y.hy)]);
      y = await go(Q1, [{ calls: [D(3)] }, { final: '두 기간을 비교했어요.' + line({ show: ['q1'], attach: 'n', months: [3, 6] }) }], R); t(/최근 6개월 자료는 이번에 확인하지 못해/.test(y.hy.t) && caps(y.hy).length === 1 && y.bodies.length <= 3, `[줄 있음] 끝내 안 부르면 못 받은 기간을 밝힘(${K})`, [y.hy.t, y.bodies.length]);
      y = await go(Q1, [{ calls: [D(3)] }, { final: '최근 3개월은 30건이에요. 최근 6개월은 별도로 확인해야 합니다.' + line({ show: ['q1'], attach: 'n', months: [3, 6] }) }], R); t(y.bodies.length === 2 && !/이번에 확인하지 못해/.test(y.hy.t) && /30건/.test(y.hy.t), `[줄 있음] 이미 밝혔으면 다시 쓰지 않음(${K})`, [y.hy.t, y.bodies.length]);
      y = await go(Q2, [{ calls: [D(3), D(6)] }, { final: '최근 3개월은 30건, 최근 6개월은 60건입니다.' + line({ show: ['q1', 'q2'], attach: 'n', months: [6] }) }], R); t(/60건/.test(y.hy.t) && !/30건|3개월/.test(y.hy.t) && caps(y.hy).length === 1 && caps(y.hy)[0].indexOf(SPAN[6][0]) >= 0 && all(y.hy).indexOf(SPAN[3][1]) < 0, `[줄 있음] 뺀 기간은 문장·표·기준일 모두에서 뺌(${K})`, [y.hy.t, caps(y.hy), y.hy.asOf]);
      y = await go(Q2, [{ calls: [D(3)] }, { final: '최근 3개월은 30건입니다.' + line({ show: ['q1'], attach: 'n', months: [6] }) }], R); t(!caps(y.hy).length && !/30건/.test(all(y.hy)) && /최근 6개월 자료는 확인하지 못했어요/.test(y.hy.t) && all(y.hy).indexOf(SPAN[3][1]) < 0, `[줄 있음] 뺀 기간만 받았으면 그 숫자를 아무 데도 안 씀(${K})`, [y.hy.t, caps(y.hy), y.hy.asOf]);
      y = await go(Q2, [{ calls: [D(6)] }, { final: '최근 6개월은 60건입니다. 최근 16개월 흐름은 따로 물어봐 주세요.' + line({ show: ['q1'], attach: 'n', months: [6] }) }], R); t(/60건/.test(y.hy.t) && /16개월/.test(y.hy.t) && y.bodies.length === 2, `[줄 있음] 맞게 받은 답은 그대로(${K})`, y.hy.t); }
    t(M.dropPeriod('최근 1년은 120건, 최근 1년 6개월은 180건이에요.', [M.labelRe(12)]) === '최근 1년 6개월은 180건이에요.' && M.dropPeriod('| 최근 3개월 | 30건 |\n| 최근 6개월 | 60건 |', [M.labelRe(3)]) === '| 최근 6개월 | 60건 |' && M.dropPeriod('최근 13개월 40건', [M.labelRe(3)]) === '최근 13개월 40건', '기간 이름: 1년 6개월·13개월과 섞이지 않음', M.dropPeriod('최근 1년은 120건, 최근 1년 6개월은 180건이에요.', [M.labelRe(12)]));
    const x = await go('광주 북구 토지 최근 1년과 3개월 비교', [{ calls: [C(12), C(3)] }, { final: '두 기간을 비교했어요.' + line({ show: ['q1', 'q2'], attach: 'n', months: [12, 3] }) }], R); t(caps(x.hy).length === 2 && x.bodies.length === 2, '[줄 있음] 두 기간 비교는 둘 다', caps(x.hy)); }
  /* ⑤ #926: 원치 않는 종류 */
  { const R = () => ({ ok: true, value: { head: '북구 아파트 매매·전월세', rows: ['r'] } }), Q = '광주 북구 전세 끼고 사면 내 돈은 얼마?', S = mt => [{ calls: [['region_lease', { kind: 'apt', region: '광주광역시 북구' }]] }, { final: '매수하려면 보증금 차액을 확인해야 해요.' + mt }];
    const aptish = hy => JSON.stringify([hy.links || [], hy.quick || []]);
    for (const p of ['아파트를 원치 않아.', '아파트는 사양할게.', '아파트는 보고 싶지 않아.', '아파트는 우리랑 안 맞더라.']) { const x = await go(Q, S(line({ show: [], attach: 'n', drop: ['apt'] })), R, [p]); t(!/k=a&|k=a"|내 집 시세|아파트/.test(aptish(x.hy)), `[줄 있음] 원치 않는 아파트 바로가기·단추 없음: ${p}`, aptish(x.hy)); }
    { const x = await go(Q, S(line({ show: [], attach: 'n' })), R, ['아파트로 알아볼게.']); t(/k=a/.test(aptish(x.hy)), '[줄 있음] 대조: 원한 아파트 바로가기는 그대로', aptish(x.hy)); }
    { const x = await go(Q, S(line({ show: [], attach: 'n', drop: [] })), R, ['아파트를 빼먹지 말고 꼭 봐 줘.']); t(/k=a/.test(aptish(x.hy)), '[줄 있음] drop 이 빈 목록이면 낱말 판정으로 빼지 않음', aptish(x.hy)); } }
  /* ⑥ #923: 첨부 단추 */
  { globalThis.JDJ_ATTACH = { on: () => true, open: () => {} }; const has = hy => (hy.quick || []).some(z => z[0] === '^attach') || /📎/.test(hy.t);
    for (const mt of ['', line({ show: [], attach: 'n' })]) for (const [q, a] of [['등기부등본을 검토해 줘', '등기부등본을 공유하지 않는 편이 안전합니다. 일반적인 사항만 안내할게요.'], ['계약서 봐 줘', '계약서는 이메일로만 보내 주세요. 이곳에서는 검토할 수 없어요.']]) { const x = await go(q, [{ final: a + mt }], () => ({ ok: false })); t(!has(x.hy) && x.hy.t.indexOf('@@') < 0, `${mt ? '[줄 있음]' : '[줄 없음]'} 첨부 단추 없음: ${a}`, x.hy); }
    let x = await go('계약서 봐 줘', [{ final: '계약서는 저희가 여기서 다루지 않아요.' + line({ attach: 'n' }) }], () => ({ ok: false })); t(!has(x.hy), "[줄 있음] attach n 이면 사용자 말만으로 붙이지 않음", x.hy);
    x = await go('이 집 들어가도 될까?', [{ final: '등기부등본이 있으면 권리 관계를 같이 볼게요.' + line({ attach: 'y' }) }], () => ({ ok: false })); t(has(x.hy) && /등기부등본 올리기/.test(x.hy.quick[0][1]), '[줄 있음] attach y 면 단추', x.hy);
    x = await go('계약서 봐 줘', [{ final: '계약서는 올리지 마세요.' + line({ attach: 'y' }) }], () => ({ ok: false })); t(!has(x.hy), '[줄 있음] attach y 라도 답 글이 거절이면 붙이지 않음', x.hy); delete globalThis.JDJ_ATTACH; }
  /* ⑦ 조회 번호·지시문·호출 수·틀린 번호 */
  { const C = k => ['area_trades', { kind: k, deal: 'sale', region: '광주 북구' }], R = c => tab(`북구 · ${c.args.kind === 'apt' ? '아파트' : '빌라'}`, 3, c.args.kind === 'apt' ? 50 : 20, c.args.kind === 'apt' ? '30,000' : '12,000'), S = f => [{ calls: [C('apt'), C('villa')] }, { final: f }], Q = '광주 북구 아파트와 빌라 매매 알려줘';
    let x = await go(Q, S('둘 다 정리했어요.' + line({ show: ['q2'], attach: 'n' })), R); t(x.outs.map(o => o.qid).join() === 'q1,q2' && String(x.bodies[0].start.ctx).indexOf(M.HINT) >= 0 && M.HINT.length < 180 && x.outs[0].last_line === M.RULE && !x.outs[1].last_line && x.bodies.length === 2, '도구 결과에 qid · 지시문은 짧게 + 첫 결과에 한 번 · AI 호출 수 그대로', [x.outs.map(o => o.qid), x.bodies.length]); t(caps(x.hy).length === 1 && /빌라/.test(caps(x.hy)[0]), 'show 대로 표 하나', caps(x.hy));
    x = await go(Q, S('아파트는 50건, 빌라는 20건이에요.' + line({ show: ['q2'], attach: 'n' })), R); t(caps(x.hy).length === 2, '답이 쓴 조회를 show 에서 빠뜨렸으면 지금 규칙(둘 다)', caps(x.hy));
    for (const mt of ['', line({ show: ['q9'] }), '\n@@{"show":"q1"}', '\n@@깨진 줄']) { x = await go(Q, S('둘 다 정리했어요. 아파트와 빌라예요.' + mt), R); t(caps(x.hy).length === 2 && x.hy.t.indexOf('@@') < 0, `줄이 없거나 틀리면 지금 규칙: ${JSON.stringify(mt)}`, caps(x.hy)); }
    const h = HYB.html(x.hy, { esc: s => String(s), href: s => s, row: 1 }); t(h.indexOf('@@') < 0, '그린 화면에도 안 보임');
    t(/asst-meta\.js/.test(fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8')), '내 비서 화면이 asst-meta.js 를 불러옴'); }
  console.log(`v2-meta: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
