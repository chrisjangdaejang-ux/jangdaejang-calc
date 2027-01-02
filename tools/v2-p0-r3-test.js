/* v2 3회차 P0(#612 8101565910) — 고정 회귀 반례를 코드에서
   ① 통건물 질문의 '대지'(연면적·대지·준공일)를 토지로 읽지 않음(qa0106) · 진짜 토지는 그대로 막음
   ② 인자 모양: area_trades kind land·factory·jimok, trade_volume months 36 → 12, nonres_rank period 날짜 범위, comm_market type 목록 밖 → 버림
   ③ periodKey 날짜 범위 */
const fs = require('fs'), path = require('path');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sggList = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; })
  .concat([{ code: '50110', name: '제주시', sido: '제주특별자치도', short: '제주' }, { code: '50130', name: '서귀포시', sido: '제주특별자치도', short: '제주' }, { code: '11470', name: '양천구', sido: '서울특별시', short: '서울' }, { code: '27260', name: '수성구', sido: '대구광역시', short: '대구' }]);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const DJ_JEJU = { code: '50110', dong: '외도일동', apt: '부영(2차)' }, DJ_MOK = { code: '11470', dong: '목동', apt: '부영2' };
async function go(q, turns, calls, opt) { opt = opt || {}; const seen = []; let k = 0, out = [];
  const TL = { NAMES: Object.keys(AT.TOOLS), TOOLS: AT.TOOLS, run: async c => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]);
    if (c.tool === 'danji_find') return opt.find ? opt.find(c.args) : { ok: true, value: Object.assign({}, DJ_JEJU) };
    return { ok: true, value: { head: 'ok', rows: ['1. 가'], items: [{ apt: '가', dong: '나', code: '27260', price: 40000 }] }, tbl: { cap: '대구 수성구 표', head: ['단지', '값'], rows: [['1. 범어아이파크', '1억']] } }; } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    out = (b.items || []).filter(i => i.type === 'function_call_output').map(i => JSON.parse(i.output)); return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: '범어아이파크 1억이에요.' }; } });
  const E = { G, sggList, sidoList: IX.sido }; if (opt.findDanji !== false) E.findDanji = async () => null;
  const r = await V2.create({ gw, E, TL }).handle(q, null, { turns }); return { seen, out, tbl: r && r.msgs && r.msgs[0] && r.msgs[0].hy.tbl }; }
const ran = (r, tool) => r.seen.filter(x => x[0] === tool);
(async () => {
  /* ① 대지 */
  let r = await go('부산 사하구 다대동 통건물 매매 최근 2년, 가격·연면적·대지·준공일 확인되는 값. 구분상가 제외.', [], [['nonres_rank', { kind: 'building', region: '부산 사하구', dong: '다대동', metric: 'hi', period: '최근 2년', n: 10 }]]);
  t(ran(r, 'nonres_rank').length === 1, "통건물 질문의 '·대지·' → 건물 도구 통과(qa0106)", r.out);
  r = await go('대구 달서구 월성동 통건물 매매, 대지 3.3㎡당 가격 알려줘', [], [['nonres_rank', { kind: 'building', region: '대구 달서구', dong: '월성동' }]]);
  t(ran(r, 'nonres_rank').length === 1, "'대지 3.3㎡당' 건물 문맥 통과", r.out);
  r = await go('춘천 온의동 건물 매매, 대지 정보도 같이', [], [['area_trades', { kind: 'building', region: '춘천시', dong: '온의동' }]]);
  t(ran(r, 'area_trades').length === 1, "같은 말에 건물이 있으면 쉼표 뒤 '대지'만으로 토지로 보지 않음", r.out);
  r = await go('울산 중구 태화동 지목 대인 토지 최근 3년 매매', [], [['area_trades', { kind: 'apt', region: '울산 중구', dong: '태화동' }]]);
  t(!ran(r, 'area_trades').length && r.out.some(o => o.why === 'kind_conflict' && /토지/.test(o.value.said)), '진짜 토지 질문에 아파트 거래 표는 그대로 막음', r.out);
  r = await go('양평에 대지 사려는데 요즘 얼마야', [], [['region_rank', { region: '양평군' }]]);
  t(!ran(r, 'region_rank').length, "건물 말이 없는 '대지'는 토지 신호 그대로", r.out);
  /* ② 인자 모양 */
  const chk = (tool, args) => AT.checkCall ? AT.checkCall({ tool, args }) : null;
  let c = chk('area_trades', { kind: 'land', region: '울산 중구', dong: '태화동', months: 36, jimok: '대' });
  t(c && c.ok && c.call.args.kind === 'land' && c.call.args.jimok === '대', 'area_trades kind land·jimok 통과(qa0607)', c);
  c = chk('area_trades', { kind: 'factory', region: '진주시', months: 36 });
  t(c && c.ok, 'area_trades kind factory 통과(qa1508)', c);
  c = chk('trade_volume', { kind: 'land', jimok: '대', region: '울산 중구', months: 36 });
  t(c && c.ok && c.call.args.months === 12, 'trade_volume months 36 → 12(범위 끝)', c);
  c = chk('nonres_rank', { kind: 'land', region: '달서구', period: '2024-12-27~2026-12-27' });
  t(c && c.ok, 'nonres_rank period 날짜 범위 통과(qa0206)', c);
  c = chk('comm_market', { region: '부산 사하구', type: 'building' });
  t(c && c.ok && c.call.args.type === undefined, 'comm_market type 목록 밖 → 버리고 통과(qa0106)', c);
  c = chk('nonres_rank', { kind: 'building', region: '서울', n: 20 });
  t(c && c.ok && c.call.args.n === 10, 'nonres_rank n 20 → 10', c);
  /* ④ 기간을 말하지 않으면 months 를 뺌(s041) · 말하면 그대로 */
  r = await go('광주 서구 빌라 시세 어때?', [], [['area_trades', { kind: 'villa', deal: 'sale', region: '광주 서구', months: 12 }]]);
  t(!ran(r, 'area_trades').length && r.out.some(o => /^cond_/.test(o.why) && /months/.test(o.value.msg)), "기간 말 없음 → 지어낸 기간으로 조회하지 않고 다시 부르게(s041)", r.out);
  r = await go('광주 서구 빌라 최근 1년 시세', [], [['area_trades', { kind: 'villa', deal: 'sale', region: '광주 서구', months: 12 }]]);
  t(ran(r, 'area_trades')[0] && ran(r, 'area_trades')[0][1].months === 12, "'최근 1년' → months 12 그대로", r.seen);
  /* ⑥ 시세 질문에 순위표를 붙이지 않음(s041) · 장소가 있는 구·동을 이름에(x02) — 코드 연결 */
  { const fs2 = require('fs'), V2S = fs2.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8'), BS = fs2.readFileSync(path.join(__dirname, '..', 'assets', 'asst-budget-search.js'), 'utf8');
    t(/시세를 물었는데 순위표/.test(V2S) && /nonres_rank\|region_rank\)\$\/\.test\(tbls\[i\]\.tool\)\) (dropT\.push\()?tbls\.splice/.test(V2S), 's041 순위표 빼기 연결');
    t(/stn\.at = `\$\{sgn\(g0\)\} \$\{d0\}`/.test(BS) && /\$\{stn\.at \? `\(\$\{stn\.at\} 쪽\)`/.test(BS), 'x02 장소 구·동 이름 연결'); }
  /* ⑤ 바꾼 인자는 결과에 밝힘(메인 12/27 '말없이 기간을 바꾸면 안 돼요') */
  { const rr = await AT.run({ tool: 'trade_volume', args: { kind: 'land', region: '시험구', months: 24 } }, {});
    t(rr.arg_adjusted && /요청하신 24개월 대신/.test(rr.arg_adjusted.say) && /area_trades/.test(rr.arg_adjusted.use) && (rr.assume || [])[0] === rr.arg_adjusted.say, 'months 24 → 12 를 결과·가정에 밝힘 + 2년 흐름 안내', rr);
    const r2 = await AT.run({ tool: 'trade_volume', args: { kind: 'land', region: '시험구', months: 6 } }, {});
    t(!r2.arg_adjusted, '범위 안이면 밝힐 것 없음', r2); }
  /* ③ periodKey */
  const NR = require('../assets/asst-nonres.js');
  t(NR.periodKey('2024-12-27~2026-12-27') === 'm24' && NR.periodKey('2023-12-27~2026-12-27') === 'm36' && NR.periodKey('최근 2년') === 'm24', 'periodKey 날짜 범위 → 개월', [NR.periodKey('2024-12-27~2026-12-27')]);
  console.log(`v2-p0-r3: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
