/* 단지 이름 질문 경로 시험(12/16 실제 AI 시험 coverage-v1 — 일반 AI 보다 못한 답 4건) — 실행: node tools/asst-danji-routing-test.js
   ① '은마 전세가율 얼마예요' → 되묻고 미룸: danji_find 가 같은 이름 단지 중 거래가 가장 많은 곳을 먼저 고르고(value.note), recent_trades 가 같은 평형 전세 중간값·전세가율(jeonseRatio)
   ② '잠실엘스 리센츠 트리지움 시세 비교해줘' → market_lookup nomatch: danji_compare 가 c·d(세 번째·네 번째 단지)까지
   ③ '래미안대치팰리스 최근 실거래' → recent_trades nodata: 84㎡대 최근 3개월 거래 없음(대치동 토지거래허가) → 거래 있는 평형·마지막 실거래 달 값, 지번·동이 달라도 같은 단지 행
   ④ '은마 전세 시세'에 market_lookup 을 고름: 도구 설명·서버 규칙 24 — 단지 이름이 있으면 danji_find → recent_trades 먼저
   자료: tools/fixtures/danji-routing.json(jangdaejang-data 2026-12-16 공개 자료 일부, 지번 칸 비움) */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const T = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js');
const GW = require('../assets/llm-gateway.js'), HYB = require('../assets/assistant-hybrid.js');
const FX = JSON.parse(read('tools/fixtures/danji-routing.json'));
/* 이 시험 자료는 지번 칸이 비던 예전 모양 — 지금 공개 자료처럼 단지마다 지번을 넣음(지번이 없으면 갭은 계산하지 않는 것이 맞음) */
{ const J = new Map(), jn = (d, n) => { const k = d + '|' + n; if (!J.has(k)) J.set(k, String(J.size + 1)); return J.get(k); }; FX.price.forEach(u => { if (!u[8]) u[8] = jn(u[1], u[2]); }); Object.values(FX.rent).forEach(r => (r.units || []).forEach(u => { if (!u[3]) u[3] = jn(u[0], u[1]); })); }
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 400) : '')); } };

const DJ = n => { const u = FX.price.find(x => x[2] === n); return { code: u[0], dong: u[1], apt: u[2], jibun: '', sd: 's00', gu: FX.sgg[u[0]], n: FX.price.filter(x => x[2] === n).reduce((s, x) => s + x[5], 0) }; };
const env = (o) => Object.assign({ M, A, months: FX.months, dataAt: FX.updated, sggName: c => FX.sgg[c] || '',
  loadUnits: async c => FX.price.filter(u => u[0] === c), loadRent: async c => FX.rent[c] || null }, o || {});

(async () => {
  /* ① danji_find — 같은 이름 단지 여럿 */
  const EM = DJ('은마'), DAEGU = { code: '27230', dong: '태전동', apt: '은마', jibun: '', sd: 's02', n: 1 };
  let r = await T.TOOLS.danji_find.run({ name: '은마' }, env({ findDanji: async () => ({ pick: null, cands: [DAEGU, EM] }) }));
  check('① 은마 후보 2곳(강남 거래 많음·대구 1건) · 지역 말 없음 → 거래 수로 자동 선택하지 않고 두 곳을 되물음(독립 검증 #612 12/26 — 틀린 후보 자동 전환 금지)', !r.ok && r.why === 'many' && r.value.cands.length === 2 && r.value.cands.some(c => c.code === '11680') && r.value.cands.some(c => c.code === '27230'), r);
  { const r1 = await T.TOOLS.danji_find.run({ name: '은마', region: '강남구 대치동' }, env({ findDanji: async () => ({ pick: null, cands: [DAEGU, EM] }) }));
    check('① 지역(강남구 대치동)을 말하면 그 지역 은마 하나로', r1.ok && r1.value.code === '11680' && r1.value.dong === '대치동', r1); }
  r = await T.TOOLS.danji_find.run({ name: '현대' }, env({ findDanji: async () => ({ pick: null, cands: [Object.assign({}, EM, { apt: '현대', n: 50 }), Object.assign({}, DAEGU, { apt: '현대', n: 40 })] }) }));
  check('① 거래 수가 비슷한 후보(50·40건)는 그대로 되묻기(many)', !r.ok && r.why === 'many' && r.value.cands.length === 2, r);
  r = await T.TOOLS.danji_find.run({ name: '청담편한세상' }, env({ findDanji: async () => ({ pick: null, cands: [Object.assign({}, EM, { apt: '청담대림이-편한세상', n: 80 }), Object.assign({}, EM, { apt: '청담2차e편한세상', n: 5 })] }) }));
  check('① 이름이 서로 다른 비슷한 후보는 거래 수가 차이 나도 되묻기(many)', !r.ok && r.why === 'many', r);
  r = await T.TOOLS.danji_find.run({ name: '은마' }, env({ findDanji: async () => ({ pick: EM, cands: [], dominant: true }) }));
  check('① 화면 찾기가 이미 압도적 한 곳(dominant)으로 고른 경우도 value.note', r.ok && /거래가 가장 많은/.test(r.value.note || ''), r);
  r = await T.TOOLS.danji_find.run({ name: '잠실엘스' }, env({ findDanji: async () => ({ pick: DJ('잠실엘스'), cands: [] }) }));
  check('① 한 곳뿐이면 note 없음', r.ok && !r.value.note, r);
  /* ① 대화 지역(region)으로 같은 이름 단지 고르기(5차 뒤 운영 J5 '벽산' — 성동·노원·금천 되묻기) · 지역에 둘 이상이면 그대로 되묻기 */
  { const BS = (code, dong, n) => ({ code, dong, apt: '벽산', jibun: '', sd: 's00', n }), cs = [BS('11200', '금호동1가', 224), BS('11350', '상계동', 175), BS('11545', '시흥동', 153)];
    const fd = async () => ({ pick: null, cands: cs }), sgg = { '11200': '성동구', '11350': '노원구', '11545': '금천구' };
    const e2 = env({ findDanji: fd, sggName: c => sgg[c] || '' });
    const a1 = await T.TOOLS.danji_find.run({ name: '벽산', region: '상계동' }, e2), a2 = await T.TOOLS.danji_find.run({ name: '벽산', region: '서울 노원구' }, e2), a3 = await T.TOOLS.danji_find.run({ name: '벽산' }, e2), a4 = await T.TOOLS.danji_find.run({ name: '벽산', region: '부산 해운대구' }, e2);
    const e3 = env({ findDanji: async () => ({ pick: null, cands: cs.concat([BS('11350', '중계동', 100)]) }), sggName: c => sgg[c] || '' }), a5 = await T.TOOLS.danji_find.run({ name: '벽산', region: '노원구' }, e3), a6 = await T.TOOLS.danji_find.run({ name: '벽산', region: '노원구 중계동' }, e3);
    check('① region: 동·구가 맞는 한 곳만 고름(note 로 밝힘) · 지역에 둘이면 되묻기 · 그 지역에 없으면 못 찾음(평가 2회차 12/26 — 다른 지역 단지로 답하지 않게)', a1.ok && a1.value.dong === '상계동' && /대화 지역/.test(a1.value.note) && a2.ok && a2.value.dong === '상계동' && !a3.ok && a3.why === 'many' && !a4.ok && a4.why === 'notfound' && /부산 해운대구에서 '벽산' 단지를 찾지 못했어요/.test(a4.value.msg) && !a5.ok && a5.why === 'many' && a6.ok && a6.value.dong === '중계동', { a1, a2, a3: a3.why, a4: a4.why, a5: a5.why, a6: a6.value }); }

  /* ① recent_trades — 전세가율은 지도 카드·내 집과 같은 계산(rep-core gapOf: 같은 평형·같은 기간의 매매와 신규 전세 가운데값). 시험 자료의 전월세 줄은 계약 목록이 빈 옛 모양이라 그대로는 계산하지 않고 '받지 못했다'고 말해야 함 */
  r = await T.TOOLS.recent_trades.run({ danji: EM }, env());
  check('① 은마 recent_trades: 84㎡대 매매 중간값', r.ok && r.value.band === '84㎡대' && r.value.price > 0, r);
  check('① 계약 목록을 못 받았으면 전세가율을 만들지 않고, 계약이 없다고도 하지 않음', r.ok && !r.value.jeonseRatio && r.value.gap && !r.value.gap.ok && /받지 못해/.test(r.value.gap.gapHow) && !/계약이 없어요/.test(r.value.gapHead + r.value.yieldHead), r.value && [r.value.jeonseRatio, r.value.gap]);
  const R1 = JSON.parse(JSON.stringify(FX.rent['11680'])), r1 = R1.units.find(u => u[1] === '은마' && u[2] === '84㎡대'); r1[10] = [64000, 65000, 66000, 65000, 65000].map((v, i) => [20261101 + i, 84.43, 5, v, 0, 0, 0]).concat([[20261110, 84.43, 5, 30000, 0, 1, 0]]);
  r = await T.TOOLS.recent_trades.run({ danji: EM }, env({ loadRent: async () => R1 }));
  check('① 은마 전세가율 = 신규 전세 가운데값 ÷ 매매 가운데값(갱신 전세는 빼고)', r.ok && r.value.jeonseRatio && r.value.jeonseRatio.jeonse === 65000 && r.value.jeonseRatio.pct === Math.round(65000 / r.value.jeonseRatio.sale * 100) && r.value.gap.gap === r.value.jeonseRatio.sale - 65000, r.value && [r.value.jeonseRatio, r.value.gap]);
  check('① 전세가율의 매매값 = 답 첫 줄(head)에 말한 최근 3개월 매매 가운데값과 같은 값', r.ok && r.value.head.replace(/만 원/g, '만원').indexOf(M.won(r.value.jeonseRatio.sale)) >= 0, [r.value.jeonseRatio, r.value.head]);
  check('① 전세 중간값·기준 달 + 근거 줄(전세가율 %·전세 ÷ 매매)', r.ok && r.value.jeonse > 0 && /^\d{6}$/.test(r.value.jeonseAt) && r.basis.some(b => /전세가율 \d+(\.\d)?% — 전세 .+ ÷ 매매/.test(b)) && /전월세 \d{4}년 \d+월까지/.test(r.asOf), r.basis);
  r = await T.TOOLS.recent_trades.run({ danji: EM }, env({ loadRent: undefined }));
  check('① 전월세 자료 창구가 없으면 매매만(실패하지 않음)', r.ok && !r.value.jeonseRatio && r.value.price > 0, r);

  /* ③ 래미안대치팰리스 nodata */
  const RD = DJ('래미안대치팰리스');
  const u84 = FX.price.find(u => u[2] === '래미안대치팰리스' && u[3] === '84㎡대');
  check('③ 자료 확인: 래미안대치팰리스 84㎡대는 최근 3개월 거래가 없어 1년 값', M.bandSummary(u84, FX.months).rep.m === 12 && M.bandSummary(u84, FX.months).rep.n3 === 0);
  r = await T.TOOLS.recent_trades.run({ danji: RD }, env());
  check('③ 평형을 말하지 않으면 84㎡대 1년 대표값(nodata 아님)', r.ok && r.value.band === '84㎡대' && r.value.price > 0 && !r.value.lastOnly, r);
  check('③ 고른 평형을 assume 으로', r.ok && r.assume.some(s => /84㎡대 기준이에요/.test(s)), r.assume);
  check('③ 최고가(신고가) 질문용 high 도 함께', r.ok && r.value.high && r.value.high.amt > 0, r.value && r.value.high);
  r = await T.TOOLS.recent_trades.run({ danji: RD, area: 84 }, env());
  const ld = M.lastDeal(u84, FX.months);
  check('③ 84㎡대를 말하면 단지 화면과 같은 대표값(1년)', r.ok && r.value.band === '84㎡대' && !r.value.lastOnly && ld.price > 0 && r.value.price === M.bandSummary(u84, FX.months, FX.price).price && r.value.rep.months === 12 && r.value.rep.med === r.value.price, r.value);
  check('③ 1년 값인 까닭을 첫 줄에 밝힘', r.ok && /최근 1년\(.*최근 3개월은 거래가 없어/.test(r.basis[0]), [r.basis, r.assume]);
  check('③ 전월세 계약 목록을 못 받으면 전세가율을 만들지 않고 까닭(전세 중간값만)', r.ok && !r.value.jeonseRatio && r.value.jeonse > 0 && r.basis.some(b => /매매-전세 차이: .*받지 못해/.test(b)), r.value);
  r = await T.TOOLS.recent_trades.run({ danji: Object.assign({}, RD, { jibun: '9999', dong: '대치1동' }) }, env());
  check('③ AI 가 지번·동을 다르게 옮겨도 같은 구·같은 이름 단지 행으로(nodata 아님)', r.ok && r.value.price > 0 && r.assume.some(s => /대치동 래미안대치팰리스 자료로 찾았어요/.test(s)), r);
  r = await T.TOOLS.recent_trades.run({ danji: Object.assign({}, RD, { apt: '없는단지' }) }, env());
  check('③ 이름이 없는 단지는 그대로 nodata(지어내지 않음)', !r.ok && r.why === 'nodata', r);

  /* ② 세 단지 이상 비교 */
  const C3 = ['잠실엘스', '리센츠', '트리지움'].map(DJ);
  r = await T.TOOLS.danji_compare.run({ a: C3[0], b: C3[1], c: C3[2] }, env());
  check('② 잠실엘스·리센츠·트리지움 세 곳 나란히(head 3·줄마다 4칸)', r.ok && r.value.head.join(',') === '잠실엘스,리센츠,트리지움' && r.value.rows.every(x => x.length === 4), r.value);
  const one = await Promise.all(C3.map(d => T.TOOLS.recent_trades.run({ danji: d }, env())));
  check('② 비교 표 값 = 단지마다 recent_trades 값 그대로', r.ok && r.value.prices.every((p, i) => p.price === one[i].value.price && p.band === one[i].value.band), [r.value && r.value.prices, one.map(x => x.value.price)]);
  check('② 같은 평형 기준(말 안 하면 84㎡대)·전세가율 줄', r.ok && r.value.rows.find(x => x[0] === '평형').slice(1).every(b => b === '84㎡대') && r.value.rows.find(x => x[0] === '매매-전세 차이').slice(1).every(b => b === '계산 안 함') && !r.value.rows.some(x => x[0] === '전세가율'), r.value && r.value.rows);
  { const R3 = JSON.parse(JSON.stringify(FX.rent['11710'] || {})); (R3.units || []).forEach(u => { if (u[2] === '84㎡대') u[10] = [0, 1, 2, 3, 4].map(i => [20261101 + i, u[4] || 84, 5, 120000 + i * 1000, 0, 0, 0]); });
    const q = await T.TOOLS.danji_compare.run({ a: C3[0], b: C3[1], c: C3[2] }, env({ loadRent: async c => (c === '11710' ? R3 : null) }));
    check('② 세 곳의 전세가율·매매-전세 차이 줄(계약 목록이 있으면 같은 계산)', q.ok && q.value.rows.find(x => x[0] === '전세가율').slice(1).every(b => /^\d+%$/.test(b)) && q.value.rows.find(x => x[0] === '매매-전세 차이').slice(1).every(b => /억/.test(b)), q.value && q.value.rows); }
  r = await T.TOOLS.danji_compare.run({ a: C3[0], b: C3[1], c: C3[2], d: EM, area: 84 }, env());
  check('② 네 곳(d)까지', r.ok && r.value.head.length === 4 && r.value.rows.every(x => x.length === 5), r.value && r.value.head);
  r = await T.TOOLS.danji_compare.run({ a: C3[0], b: C3[1], c: Object.assign({}, RD, { apt: '없는단지' }) }, env());
  check('② 한 곳 자료가 없으면 나머지로 비교하고 뺀 사실을 assume', r.ok && r.value.head.length === 2 && r.value.miss[0] === '없는단지' && r.assume.some(s => /없는단지은 실거래 자료를 찾지 못해/.test(s)), r);
  r = await T.TOOLS.danji_compare.run({ a: C3[0], b: C3[1] }, env());
  check('② 두 곳 비교(예전 모양 그대로: head 2·줄마다 3칸·gap)', r.ok && r.value.head.length === 2 && r.value.rows.every(x => x.length === 3) && r.value.gap === one[1].value.price - one[0].value.price, r.value);
  let ck = T.checkCall({ tool: 'danji_compare', args: { a: C3[0], b: C3[1], c: C3[2] } });
  check('② 인자 확인: c 받음', ck.ok && ck.call.args.c && ck.call.args.c.apt === '트리지움', ck);
  ck = T.checkCall({ tool: 'danji_compare', args: { a: C3[0], b: C3[1], c: { apt: '트리지움' } } });
  check('② 인자 확인: 모양이 틀린 c 거절', !ck.ok && ck.bad.indexOf('c') >= 0, ck);
  const prior = C3.slice(0, 2).map(d => ({ tool: 'danji_find', r: { ok: true, value: d } }));
  let g = HYB.groundArgs('danji_compare', { a: C3[0], b: C3[1], c: C3[2] }, ['잠실엘스 리센츠 트리지움 시세 비교해줘'], prior, {});
  check('② 근거 확인: danji_find 로 찾지 않은 c 는 막음', g.miss.indexOf('c') >= 0, g);
  g = HYB.groundArgs('danji_compare', { a: C3[0], b: C3[1], c: C3[2] }, ['잠실엘스 리센츠 트리지움 시세 비교해줘'], prior.concat([{ tool: 'danji_find', r: { ok: true, value: C3[2] } }]), {});
  check('② 근거 확인: 세 단지 모두 danji_find 결과면 통과', !g.miss.length && g.args.c && g.args.c.apt === '트리지움', g);

  /* ④ 도구 고르기 — 설명·서버 규칙 */
  const defs = GW.toolDefs(T), D = n => defs.find(x => x.name === n);
  check('④ 도구 수 67개(12/23 cy_notices·cy_nearby +2 · 12/24 도구 층 v2 +23 · 12/25 lot_lookup·build_cost +2 = 68 · 12/26 jeonse_loan +1)', defs.length === 72, defs.length);
  check('④ 설명 모두 600자 안(서버 자름 기준)', defs.every(x => x.description.length <= 600), defs.filter(x => x.description.length > 600).map(x => x.name));
  check('④ danji_find 설명: 단지 이름 질문은 market_lookup 보다 먼저, note 면 되묻지 않음', /market_lookup\)보다 먼저/.test(D('danji_find').description) && /되묻지 말고/.test(D('danji_find').description) && /전세가율/.test(D('danji_find').description));
  check('④ recent_trades 설명: 전세 시세·전세가율도 이 도구', /전세가율/.test(D('recent_trades').description) && /단지 전세 시세·전세가율 질문도 이 도구로/.test(D('recent_trades').description));
  check('④ danji_compare 설명·인자: 2~4곳, c·d', /2~4곳/.test(D('danji_compare').description) && D('danji_compare').parameters.properties.c && D('danji_compare').parameters.properties.d && D('danji_compare').parameters.required.join(',') === 'a,b');
  check('④ market_lookup 설명: 단지 이름이 있으면 danji_find → recent_trades 먼저', /단지 이름이 있는 매매·전세 시세·전세가율·비교 질문은 이 도구보다 danji_find → recent_trades/.test(D('market_lookup').description));
  const GS = read('tools/agent-backend.gs');
  const r24 = (GS.match(/'24\. [^\n]*/) || [''])[0];
  check('④ 서버 규칙 24: 단지 이름 매매·전세·전세가율 → danji_find → recent_trades, 비교 → danji_compare(a·b·c·d)', /단지 이름이 들어간 매매·전세 시세·전세가율·최고가는 danji_find → recent_trades/.test(r24) && /danji_compare\(a·b·c·d\)/.test(r24) && /단지 이름 없는 동·구 시세·월세·예산 전세 찾기는 market_lookup/.test(r24), r24.slice(0, 200));
  check('④ 서버 규칙 24: 예전 "전세가율은 market_lookup" 없음', !/전세가율은 market_lookup/.test(GS));
  const names = (GS.match(/const LLM_TOOL_NAMES = \[([^\]]+)\]/) || [, ''])[1].match(/'[a-z_]+'/g) || [];
  check('④ 서버 허용 도구 71개·화면 목록과 같음', names.length === 72 && names.map(s => s.slice(1, -1)).sort().join() === T.NAMES.slice().sort().join(), names.length);

  /* 화면 자료 창구: 내 비서 화면이 전월세 자료를 단지 조각 먼저(guide.js rentDj 와 같은 해시) */
  const H = read('assistant/index.html');
  check('화면: 내 비서 도구 창구에 loadRent·loadRentDj(rent/q 조각 → 구 파일)', /loadRent: function \(code\)/.test(H) && /loadRentDj: function \(code, dong, apt\)/.test(H) && /'rent\/q\/' \+ code \+ '\/' \+ \(h % 8\)/.test(H) && /Math\.imul\(h, 31\)/.test(H));
  const hJs = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h % 8; };
  const hG = s => { let h = 0; for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return h % 8; };
  check('화면: 조각 번호 = guide.js rentDj 와 같은 값(단지 5곳)', ['대치동|은마', '대치동|래미안대치팰리스', '잠실동|잠실엘스', '잠실동|리센츠', '잠실동|트리지움'].every(s => hJs(s) === hG(s)));
  const AC2 = require('../assets/asst-card.js');
  check('화면: 조각 주소 = asst-card.js rentQ 와 같음(조각 수 8)', AC2.RQ_N === 8 && [['대치동', '은마'], ['잠실동', '트리지움']].every(([d, a]) => AC2.rentQ('11680', d, a) === `rent/q/11680/${hJs(d + '|' + a)}.json`));

  /* 8회차 d13-2(운영): '상남동 성원' — 다시 찾기 후보가 지역 낱말로 잡힌 [동성, 대동]이면 이름이 맞지 않으니 버리고 지역 단지 목록에서 '성원'(상남동) */
  { const C = '48123', SN = { [C]: '창원시 성산구', '11000': '서울 어딘가구' }, mk = (code, dong, apt, n) => ({ code, dong, apt, jibun: '', sd: code === C ? 's14' : 's00', n });
    const fd = async q => /상남동/.test(q) ? { pick: null, cands: [mk(C, '남양동', '동성', 40), mk(C, '상남동', '대동', 524)] } : { pick: null, cands: [mk('11000', '어딘가동', '성원', 30)] };
    const units = [[C, '상남동', '성원', '84㎡대', 84.9, 1072, '', 1], [C, '상남동', '대동', '84㎡대', 84.9, 524, '', 1], [C, '신촌동', '성원', '84㎡대', 84.9, 20, '', 1]];
    const e8 = env({ findDanji: fd, sggName: c => SN[c] || '', loadUnits: async c => units.filter(u => u[0] === c), sggList: [{ code: C, name: '창원시 성산구', sido: '경상남도' }], sidoList: [{ id: 's14', name: '경상남도' }],
      G: { extract: () => ({ region: { code: C } }) } });
    const r8 = await T.TOOLS.danji_find.run({ name: '성원', region: '상남동, 창원시 성산구' }, e8);
    check("8회차 d13-2 '상남동 성원' → 대동이 아니라 상남동 성원", r8.ok && r8.value.apt === '성원' && r8.value.dong === '상남동', r8);
    const r8b = await T.TOOLS.danji_find.run({ name: '대동', region: '상남동, 창원시 성산구' }, e8);
    check("같은 경로에서 '상남동 대동'은 대동(이름이 맞는 후보는 그대로)", r8b.ok && r8b.value.apt === '대동', r8b); }

  console.log(`asst-danji-routing: ${ok} 통과 · ${bad} 실패`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
