/* 12/22 운영 실제 AI 재시험에서 찾아 고친 오류(대표 17:55·18:17 '고친 질문과 비슷한 유형을 회귀 시험에'):
   ① 첫 문단 주의 문장 → '주의할 점'으로(llm-gateway leadFirst) ② '거기에 카페…'가 지난 소식 카드 대상(양천구 성림)으로 바뀌던 것(asst-topics)
   ③ '세종시 아파트 전세 시세'가 '어느 구(시)를 볼까요?'로 되묻던 것(asst-market regionFind) ④ 회귀 등록부 mx-1222 모양
   실행: node tools/asst-fix-1222-test.js */
'use strict';
const fs = require('fs'), path = require('path');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } else console.log('✓ ' + name); };
const L = require('../assets/llm-gateway.js'), T = require('../assets/asst-topics.js'), MK = require('../assets/asst-market.js'), B = require('../assets/bjd.json');
const pad = '\n\n**활용 방안 순위**\n1. 농업 체험\n2. 소규모 숙박\n\n' + '본문 '.repeat(250);

/* ① 실질 답 먼저 */
const a1 = L.leadFirst('이렇게 쓰는 게 가장 유력해요. 1만 평 규모라면 농업·체험에 숙박을 일부 결합하는 방식이 현실적이에요. 다만 계획관리지역이라는 사실만으로 모든 용도가 허용되는 것은 아니어서, 개발행위허가 가능성을 함께 봐야 해요.' + pad + '\n\n**주의할 점**\n- 농지전용 허가가 필요할 수 있어요.\n\n어떤 방향을 생각하세요?');
check('① 예시 틀 문장 뗌 · 첫 문단은 결론만', /^1만 평 규모라면/.test(a1) && a1.split('\n\n')[0].indexOf('다만') < 0, a1.slice(0, 200));
check('① 주의 문장은 기존 주의할 점 첫 줄로', /\*\*주의할 점\*\*\n- 계획관리지역이라는 사실만으로 모든 용도가 허용되는 것은 아니어서/.test(a1), a1.slice(-300));
const a2 = L.leadFirst('핵심 결론: 강원 고성 계획관리지역이라면 1,500평에 펜션을 검토할 수 있어요. 다만 이 숫자는 펜션 허가가 난다는 뜻은 아니에요.' + pad + '\n\n어떤 규모를 생각하세요?');
check('① "핵심 결론:" 꼬리표 뗌 · 주의할 점이 없으면 마지막 질문 앞에 새로', /^강원 고성/.test(a2) && /\*\*주의할 점\*\*\n- 이 숫자는 펜션 허가가 난다는 뜻은 아니에요\.\n\n어떤 규모를 생각하세요\?$/.test(a2), a2.slice(-200));
const k3 = '1주택이면 양도세 비과세가 돼요. 다만 12억 원 초과분은 과세돼요.' + pad;
check('① 숫자가 든 "다만" 문장(핵심 답)은 그대로', L.leadFirst(k3) === k3);
const k4 = '가장 유력한 방향은 단계적 개발이에요. 다만 리조트보다 농업·체험을 결합하는 편이 운영 부담을 나누기 쉬워요.' + pad;
check('① 주의가 아닌 "다만"(추천)은 그대로', L.leadFirst(k4) === k4);
const k5 = '한림읍 계획관리지역 1만 평이라면 복합형 활용이 우선이에요. 다만 이는 1만 평이 한 필지로 이용 가능하다고 가정한 상한이지, 실제 허가 가능한 규모는 아니에요.' + pad;
check('① 숫자가 있어도 "상한이지 실제 허가 규모는 아니에요" 한계 문장은 옮김', L.leadFirst(k5).split('\n\n')[0] === '한림읍 계획관리지역 1만 평이라면 복합형 활용이 우선이에요.' && /\*\*주의할 점\*\*\n- 이는 1만 평이/.test(L.leadFirst(k5)));
check('① "가정:"으로 시작하면 결론 문장을 먼저', L.leadFirst('가정: 전용 85㎡ 이하이고 생애최초예요. 6억 원 아파트의 취득세는 460만 원이에요.\n\n과정') === '6억 원 아파트의 취득세는 460만 원이에요. 가정: 전용 85㎡ 이하이고 생애최초예요.\n\n과정');
check('① "세법 기준일은 …" + "가정: …"으로 시작해도 결론이 먼저', /^6억 원 아파트의 취득세는 460만 원이에요\./.test(L.leadFirst('세법 기준일은 2026년 11월 21일이에요. 가정: 생애최초예요. 6억 원 아파트의 취득세는 460만 원이에요.\n\n과정')), L.leadFirst('세법 기준일은 2026년 11월 21일이에요. 가정: 생애최초예요. 6억 원 아파트의 취득세는 460만 원이에요.\n\n과정'));
check('① "이렇게 쓰는 게 유력해요:" 틀 말 뗌', /^한림읍/.test(L.leadFirst('이렇게 쓰는 게 유력해요: 한림읍 1만 평은 복합 개발이 좋아요.')));
check('① 짧은 답은 그대로', L.leadFirst('세율은 1%예요. 다만 지역마다 다를 수 있어요.') === '세율은 1%예요. 다만 지역마다 다를 수 있어요.');

/* ② '거기'는 사용자가 마지막에 말한 장소 */
const logA = [{ who: 'bot', t: '아침 소식', am: { head: '양천구 성림 아파트 84㎡ 신고가 12억', short: '', body: '' } }, { who: 'me', t: '양평 계획관리지역 3천평 땅 뭐 지으면 좋을까?' }, { who: 'bot', t: '답' }];
check('② 사용자가 땅·지역을 말한 뒤 "거기에 카페…" → 소식 카드 대상으로 바꾸지 않음', T.rewrite('거기에 카페랑 주차장 같이 하면 건물은 몇 평까지 가능해?', logA) === null);
for (const [q, why] of [['그 땅에 창고 지으면 몇 평까지 돼?', '땅'], ['거기 펜션 몇 동까지 가능해?', '펜션']]) check(`② 같은 유형(${why}) — 바꾸지 않음`, T.rewrite(q, [{ who: 'bot', t: '소식', am: { head: '잠실엘스 84㎡ 신고가 30억' } }, { who: 'me', t: '경기 가평군 자연녹지 2천평 활용' }, { who: 'bot', t: '답' }]) === null);
const logB = [{ who: 'me', t: '요즘 소식 알려줘' }, { who: 'bot', t: '아침 소식', am: { head: '잠실엘스 84㎡ 신고가 30억', short: '', body: '' } }];
check('② 소식 카드를 보고 "그 집 전세는?" → 카드 단지(기존 동작 유지)', ((T.rewrite('그 집 전세는 얼마야?', logB) || {}).t || '') === '잠실엘스 전세는 얼마야?');

/* ③ 구·시가 하나뿐인 세종 */
const rs = MK.regionFind('세종시 아파트 전세 시세 얼마야?', B);
check('③ 세종시 → 세종특별자치시(36110) 바로', rs && JSON.stringify(rs.codes) === '["36110"]' && !rs.sdOnly, rs);
check('③ 같은 유형: "세종 아파트 매매 시세"도', JSON.stringify((MK.regionFind('세종 아파트 매매 시세', B) || {}).codes) === '["36110"]');
check('③ 구·시가 여럿인 경기도는 기존처럼 되묻기', (MK.regionFind('경기도 아파트 전세 시세', B) || {}).sdOnly === 1);

/* ⑤ 지역명만 준 주소로 필지를 고르지 않음(J3 '한림읍' → 귀덕리 1,355㎡ 필지) · 사용자가 말하지 않은 조회 기간 글은 빼고 실행(P1c) */
(async () => {
  const AT = require('../assets/assistant-tools.js');
  let called = 0; const E = { landAddr: async () => { called++; return { ok: true, feat: { zone: '자연녹지지역', area: 1355 } }; }, parcelLegacy: 1 };
  for (const ad of ['제주도 한림읍', '제주 애월읍', '양평군 서종면']) { const r = await AT.TOOLS.parcel_info.run({ addr: ad }, E); check(`⑤ '${ad}' → 필지 조회 안 함(되물음)`, r && r.why === 'need' && /번지/.test(r.value.msg)); }
  const r2 = await AT.TOOLS.parcel_info.run({ addr: '제주시 한림읍 귀덕리 ○○번지' }, E);
  check('⑤ 번지(가림 포함)가 있으면 조회', called === 1 && r2 && r2.ok);
  const H = require('../assets/assistant-hybrid.js');
  check('⑤ 말하지 않은 period 는 빼고 실행', JSON.stringify(H.groundArgs('nonres_rank', { kind: 'land', region: '제주시', dong: '애월읍', metric: 'pp', period: '최근 1년' }, ['제주 애월읍 토지 평당 얼마 정도 해?'], [], {}).args) === '{"kind":"land","region":"제주시","dong":"애월읍","metric":"pp"}');
  check('⑤ 사용자가 말한 기간은 그대로', H.groundArgs('nonres_rank', { kind: 'land', region: '제주시', period: '최근 1년' }, ['제주 토지 최근 1년 평당 얼마?'], [], {}).args.period === '최근 1년');
  /* ⑥ 오피스텔·빌라 지역 전월세(S2·S3·V1 — '확인하지 못했어요'로 끝나던 것) */
  const RT = require('../assets/asst-rule-tools.js'), B0 = require('../assets/bjd.json');
  const mk = (kind, n) => ({ last: 20261218, units: [['마곡동', '가', '', '1', 22, 0, 0, [], [], [], Array.from({ length: n }, (_, i) => [20261201 - i * 100, 22 + (i % 3) * 20, 5, i % 2 ? 1000 + i * 10 : 20000 + i * 100, i % 2 ? 60 + i : 0, i === 4 ? 1 : 0])]] });
  const TT = RT.make({ G: require('../assets/guide-core.js'), mkt: { bjd: async () => B0, loadDoc: async (f, g) => g === '11500' ? mk(f, 12) : null } });
  const kr = await TT.run('market', '강서구 오피스텔 월세 시세');
  check('⑥ 오피스텔 월세 → 실제 계약 가운데 값 카드(갱신 뺌·기간 실제 날짜 · 12/26 공통 기간 규칙 3개월→적으면 1년)', kr && kr.ok && /오피스텔 전월세/.test(kr.value.head) && kr.value.nums.length === 2 && /^최근 (3개월|1년) 20\d\d년 \d+월 \d+일~2026년 12월 18일/.test(kr.asOf), kr && (kr.value || kr));
  const kv = await TT.run('market', '강서구 빌라 전세 시세 어때?');
  check('⑥ 빌라 전세 → 빌라 카드', kv && kv.ok && /빌라/.test(kv.value.head));
  const kl = await TT.run('market', '양평 서종면 토지 평당 시세');
  check('⑥ 땅 시세는 아파트 시세 도구가 아님(nonres_rank 안내)', kl && kl.why === 'nomatch' && /nonres_rank/.test(kl.hint));
  /* ⑧ engine #440 P0: 판 값을 말하지 않았는데 AI 가 산 값과 같은 판 값으로 양도세 0원(12/22 운영 재시험 M2TAX#1 · #440 제주 임야 12억) */
  const T8 = ['1주택자인데 이사 가면서 일시적 2주택 되면 양도세 어떻게 돼?', '기존 집은 서울 마포구 아파트고 2019년에 7억에 샀어'];
  check('⑧ 판 값 = 산 값(사용자가 판다고 말한 적 없음) → 판 값을 물음', H.groundArgs('transfer_tax', { acq: '2019', acqp: 70000, salep: 70000, hh: 2 }, T8, [], { today: '2026-12-22' }).miss.indexOf('salep') >= 0);
  check('⑧ 같은 유형: 제주 임야 2010년 12억 취득·매도 예정(판 값 없음)', H.groundArgs('transfer_tax', { acq: '2010', acqp: 120000, salep: 120000, hh: 1, kind: 'land' }, ['제주 임야를 2010년에 12억에 취득했는데 팔 예정이야 양도세 얼마야?'], [], { today: '2026-12-22' }).miss.indexOf('salep') >= 0);
  check('⑧ 판다고 말한 금액은 그대로(13억 받을 것 같아 · 7억에 팔면)', !H.groundArgs('transfer_tax', { acq: '2019', acqp: 70000, salep: 130000, hh: 2 }, T8.concat(['지금 팔면 13억 정도 받을 것 같아']), [], { today: '2026-12-22' }).miss.length && H.groundArgs('transfer_tax', { acq: '2019', acqp: 70000, salep: 70000 }, ['2019년에 7억에 산 집을 7억에 팔면 양도세는?'], [], {}).miss.indexOf('salep') < 0);
  /* ⑨ '임야 3천평'의 3천을 3,000만 원으로 읽던 것(12/22 운영 재시험 S01 '3,000만 원이라는 가격') — 넓이·세대 수는 금액 아님, 돈은 그대로 */
  const GCm = require('../assets/guide-core.js');
  check('⑨ 3천평·1만평·2천 평·1천 세대 → 금액 아님', ['강원도 홍천 임야 3천평에 전원주택 단지 개발 가능할까?', '제주 땅 1만평', '부지 2천 평', '1천 세대 단지'].every(q => !GCm.moneys(q).length));
  check('⑨ 돈은 그대로(5천만원·3천 있어·월세 50만 보증금 1천)', GCm.moneys('5천만원 대출')[0].v === 5000 && GCm.moneys('3천 있어')[0].v === 3000 && GCm.moneys('월세 50만 보증금 1천').map(x => x.v).join() === '50,1000');
  check('⑧ "6억 매수, 지금 팔면"의 6억은 산 값(판 값 아님)', H.groundArgs('transfer_tax', { acq: '2012', acqp: 60000, salep: 60000, hh: 1 }, ['경기 성남 아파트 2012년 6억 매수, 지금 팔면 세금 얼마야?'], [], {}).miss.indexOf('salep') >= 0);
  check('⑧ 사용자가 말하지 않은 판 값(앞 답의 예시 8억)은 쓰지 않음 · 시세 도구 금액은 씀', H.groundArgs('transfer_tax', { acq: '2018', acqp: 50000, salep: 80000, hh: 1 }, ['부산 해운대 아파트 2018년에 5억에 샀어. 1주택이야', '양도세 얼마야?'], [], {}).miss.indexOf('salep') >= 0
    && H.groundArgs('transfer_tax', { acq: '2018', acqp: 50000, salep: 82000, hh: 1 }, ['해운대 ○○아파트 2018년에 5억에 샀어 지금 시세로 팔면?'], [{ tool: 'recent_trades', r: { ok: true, value: { price: 82000 } } }], {}).miss.indexOf('salep') < 0);
  const g9 = L.numGuard('2018년에 5억 원에 산 아파트예요. 가정: 앞서 말씀하신 취득가와 같은 5억 원에 매도하는 경우로 볼게요. 이때 매매차익이 없으므로 양도소득세는 0원이에요.', ['5억'], ['부산 해운대 아파트 2018년에 5억에 샀어']);
  check('⑧ 같은 유형 말투("취득가와 같은 5억 원에 매도"·"차익이 없으므로 0원")도 뺌', g9.dropped.length === 2, g9);
  check('⑧ 판 날을 오늘로 넣은 것은 기본값이라 빼고 실행', !('sale_date' in H.groundArgs('transfer_tax', { acq: '2015', acqp: 30000, salep: 50000, hh: 1, kind: 'comm', sale_date: '2026-12-22' }, ['광주 상가 2015년에 3억에 샀는데 5억에 팔면 양도세 얼마야?'], [], { today: '2026-12-22' }).args));
  const g10 = L.numGuard('매도가가 아직 없어요. 매도가도 6억 원이라면 양도차익은 없으므로, 통상 양도소득세가 발생하지 않아요.', ['6억'], ['경기 성남 아파트 2012년 6억 매수, 지금 팔면 세금 얼마야?']);
  check('⑧ 같은 유형("매도가도 6억 원이라면 차익은 없으므로")도 뺌', g10.dropped.length === 1, g10);
  check('① 결론이 든 "가정: … 7,560만 원이에요"는 앞에 그대로', /^가정: 9억 원 아파트를 2주택으로 사면 취득세는 7,560만 원이에요\./.test(L.leadFirst('가정: 9억 원 아파트를 2주택으로 사면 취득세는 7,560만 원이에요. 취득세 7,200만 원과 지방교육세 360만 원이에요.')));
  check('⑩ 땅 값 도구: 사용자가 말한 읍·면을 dong 에(애월읍) · 순위 질문은 그대로', H.groundArgs('nonres_rank', { kind: 'land', region: '제주시', metric: 'pp' }, ['제주 애월읍 토지 평당 얼마 정도 해?'], [], {}).args.dong === '애월읍' && !H.groundArgs('nonres_rank', { kind: 'land', region: '제주시', metric: 'pp' }, ['제주시 토지 평당 비싼 곳 어디야?'], [], {}).args.dong);
  const g8 = L.numGuard('양도가를 알아야 계산할 수 있어요. 우선 12억 원에 팔고 사업용 토지라고 가정하면 취득가와 양도가가 같아 양도차익은 없으므로 양도세도 발생하지 않아요.\n매도가가 취득가인 12억 원과 같다고 임시 가정하면 계산상 양도세는 0원입니다.\n13억 원에 팔면 양도세는 2억 325만 원이에요.', ['2억 325만 13억 12억'], ['제주 임야를 2010년에 12억에 취득했는데 팔 예정이야']);
  check('⑧ "매도가=취득가 가정 → 0원" 문장은 뺌, 사용자가 말한 판 값 계산은 그대로', g8.dropped.length === 2 && /13억 원에 팔면 양도세는 2억 325만 원/.test(g8.text), g8);
  /* ⑦ #440 계산표(calcView): 취득세·양도세가 계산 과정 전체를 표로(공제·과세표준·누진·지방세·합계) — 엔진 값 그대로 */
  const AT2 = require('../assets/assistant-tools.js'), TX = require('../tax/tax-engine.js'), EX = { T: TX, ADJ: { isAdjusted: () => false, info: () => null }, today: '2026-12-22' };
  const ra = AT2.TOOLS.acq_tax.run({ price: 60000, houses: 1, first: 'y' }, EX), cva = ra.value.calcView;
  check('⑦ 취득세 계산표: 600만 − 감면 200만 + 교육세 60만 = 460만', cva && cva.result.value === '460만 원' && cva.rows.map(x => x.value).join('|') === '6억 원|600만 원|−200만 원|+60만 원|0원|460만 원' && cva.rows.every(x => x.label === '합계' || /지방세|세특례|농어촌/.test(x.note))   /* 12/26: 계산 과정 줄(엔진 acqSteps — 계산식·조문 note) */, cva);
  const rt = AT2.TOOLS.transfer_tax.run({ salep: 300000, acqp: 120000, acq: '2010-03-01', hh: 2, live: 'none' }, EX), cvt = rt.value.calcView;
  check('⑦ 양도세 계산표: 차익→장특공제→소득금액→기본공제→과세표준→산출세액→지방세→합계', cvt && ['양도가액', '취득가액', '필요경비', '양도차익', '장기보유특별공제 30%', '양도소득금액', '기본공제', '과세표준', '산출세액(45%)', '감면·세액공제', '지방소득세(10%)', '납부할 세금'].join('|') === cvt.rows.map(x => x.label).join('|') && /× 45% − 누진공제/.test(cvt.rows[8].note)   /* 12/26 엔진 cgtSteps 줄 */ && cvt.result.value === '5억 3,209만 원'   /* 대표 12/24 10:50: 필요경비 미입력 → 공용 추정값 5,148만 원(산 때 취득세+중개보수) 차감, 예전 0원 기준 5억 4,993만 원 */, cvt && cvt.rows.map(x => x.label));
  const r0 = AT2.TOOLS.transfer_tax.run({ salep: 90000, acqp: 50000, acq: '2015-03-01', hh: 1, live: 'acq' }, EX);
  check('⑦ 비과세면 "0원"·비과세 줄', r0.value.calcView.result.value === '0원' && r0.value.calcView.rows.some(x => /비과세/.test(x.label)));
  const GV = fs.readFileSync(path.join(__dirname, '../assets/guide.js'), 'utf8'), mk0 = GV.indexOf('function mktEnv('), mk1 = GV.indexOf('\n  }\n', mk0);
  check('⑥ 실제 화면 자료 창구(guide.js mktEnv)에 loadDoc 있음(오피스텔·빌라 전월세가 화면에서도 돌게)', mk0 > 0 && GV.slice(mk0, mk1).indexOf('loadDoc:') > 0);
  done();
})();
/* ④ 회귀 등록부 */
const R = JSON.parse(fs.readFileSync(path.join(__dirname, 'ai-live/regress/mx-1222.json'), 'utf8'));
check('④ mx-1222: 제주 조례·실질 답·지역 시세·거기·세종 사례 모두 fixed, must 정규식 있음', R.length >= 10 && R.every(c => c.status === 'fixed' && c.user && (c.must || []).length + (c.mustNot || []).length > 0) && ['JEJU', 'ZONE', 'DEIX', 'SEJONG', 'PRICE'].every(k => R.some(c => c.id.indexOf(k) >= 0)), R.map(c => c.id));
R.forEach(c => (c.must || []).concat(c.mustNot || []).forEach(m => { try { new RegExp(m.re); } catch (e) { check('④ 정규식 ' + c.id, false, m.re); } }));
function done() { console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0); }
