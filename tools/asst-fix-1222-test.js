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
  done();
})();
/* ④ 회귀 등록부 */
const R = JSON.parse(fs.readFileSync(path.join(__dirname, 'ai-live/regress/mx-1222.json'), 'utf8'));
check('④ mx-1222: 제주 조례·실질 답·지역 시세·거기·세종 사례 모두 fixed, must 정규식 있음', R.length >= 10 && R.every(c => c.status === 'fixed' && c.user && (c.must || []).length + (c.mustNot || []).length > 0) && ['JEJU', 'ZONE', 'DEIX', 'SEJONG', 'PRICE'].every(k => R.some(c => c.id.indexOf(k) >= 0)), R.map(c => c.id));
R.forEach(c => (c.must || []).concat(c.mustNot || []).forEach(m => { try { new RegExp(m.re); } catch (e) { check('④ 정규식 ' + c.id, false, m.re); } }));
function done() { console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0); }
