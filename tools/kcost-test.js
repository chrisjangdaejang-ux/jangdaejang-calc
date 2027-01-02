/* 관리비·공매·대형마트(engine 44 문서 78·81·75번 — 대표 12/7 19:52 활용신청 자료) 화면·비서 시험 — 실행: node tools/kcost-test.js
   ① assets/kcost-view.js: 단지 키(지번·한 지번 여러 단지), 평형 어림(면적 모르면 84㎡), 구 가운데값 비교(5곳 미만은 안 함), 카드 한 줄·더 보기, 자료 없으면 숨김
   ② assets/onbid-view.js: 시군구 공고 수·마감 순, 없는 지역은 0건(지어내지 않음), 법원 경매 안내
   ③ assets/asst-life.js: 질문 고르기(세금·대출 질문 안 가로챔), 단지·지역 되묻기(이유 줄), 후보 여럿, 관리비·대형마트·공매 답 숫자·출처·기준 시점·링크
   ④ 화면 연결: 지도 카드·지역 분석·내 집 시세·길잡이·서비스 워커 판 번호 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const K = require('../assets/kcost-view.js'), O = require('../assets/onbid-view.js'), A = require('../assets/asst-life.js'), G = require('../assets/guide-core.js'), AC = require('../assets/ask-core.js');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('실패', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

const KF = { ym: '202610', src: '국토교통부 공동주택관리정보시스템(K-apt) 관리비 공개', g: { '11710': { '202610': [2600, 40], '202611': [5000, 9] }, '11680': { '202610': [3000, 3] } },
  u: { '11710|가락동|913': [2750, 1900, 850, 300, '202610', 640000, [['인건비', 700], ['난방비', 400], ['청소비', 300]], '헬리오시티'],
       '11710|잠실동|19|잠실엘스': [2500, 1800, 700, null, '202610', 400000, [], '잠실엘스'] } };
const LIFE = { at: { mart: '2026-12-07' }, r: { walk: 1000, mart: 3000 }, u: { '11710|가락동|913': { m: [2, '롯데마트 송파점(대형마트)', 640] }, '11710|잠실동|19': { m: [0, '롯데백화점 잠실점(백화점)', 1210] } } };
const OBF = { at: '2026-12-07', n: 5000, g: { '11710': [3, 2, 1, [['서울특별시 송파구 가락동 1 상가', '가신탁', '기타일반재산', '202612101700', 1], ['서울특별시 송파구 문정동 2 토지', '송파구청', '공유재산', '202612151700', 2]]] } };
const fx = async u => /kcost\/s11\.json/.test(u) ? KF : /life\/s11\.json/.test(u) ? LIFE : /onbid\.json/.test(u) ? OBF : null;

(async () => {
  /* ① 관리비 표시 */
  K.setFetch(fx);
  const F = await K.load('x/', 's11');
  const o = K.unit(F, '11710|가락동|913', '헬리오시티');
  check('단지 키로 찾기', o && o.t === 2750 && o.l === 300, o);
  check('한 지번 여러 단지면 이름까지', !!K.unit(F, '11710|잠실동|19', '잠실엘스') && !K.unit(F, '11710|잠실동|19', '다른단지'));
  check('자료 없으면 null', K.unit(F, '11710|가락동|999', 'x') === null && K.line(null) === null);
  check('평형 어림: 84㎡ → 약 23.1만 원', K.line(o, 84).v === '전용 84㎡ 월 약 23.1만 원', K.line(o, 84));
  check('면적 모르면 84㎡', K.est(o, null).a === 84 && K.est(o, 0).a === 84);
  check('카드 아래 줄: 3.3㎡당(㎡당 공식 괄호)·부과 달·단지 평균(대표 12/26 13:03)', /^3\.3㎡당 9,100원\(㎡당 2,750원\) · 2026년 10월 부과분 · 단지 평균/.test(K.line(o, 59).s), K.line(o, 59));
  check('구 가운데값 비교(6% 높음)', K.cmp(o, F, '송파구').p === 6 && /6% 높아요/.test(K.cmp(o, F, '송파구').t));
  { const c = K.cmp(o, F, '송파구'), txt = [c.t, K.html(o, F, 84, '송파구'), K.say(o, F, 84, '헬리오시티', '송파구')]; check('비교마다 기준 달과 단지 수를 적음', c.n === 40 && c.ym === '202610' && txt.every(x => x.includes('2026년 10월') && x.includes('40곳') && !x.includes('9곳')), txt); }
  check('다른 달 단지와는 비교하지 않음(그 달이 없으면 비교 칸도 없음)', K.cmp(Object.assign({}, o, { ym: '202609' }), F, '송파구') === null && !/같은 지역과 비교/.test(K.html(Object.assign({}, o, { ym: '202609' }), F, 84, '송파구')) && !/가운데값/.test(K.say(Object.assign({}, o, { ym: '202609' }), F, 84, 'x', '송파구')));
  check('달을 구분하지 않은 예전 공개 파일([값, 수])로는 비교하지 않음', K.cmp(o, Object.assign({}, F, { g: { '11710': [2600, 40] } }), '송파구') === null);
  check('비교 값이 깨졌으면 비교하지 않음', [null, 5, 'x', { '202610': null }, { '202610': [0, 40] }, { '202610': [2600, '많음'] }].every(g => K.cmp(o, Object.assign({}, F, { g: { '11710': g } }), '송파구') === null));
  check('비교 단지 5곳 미만이면 비교 안 함', K.cmp(Object.assign({}, o, { code: '11680' }), F, '강남구') === null);
  const h = K.html(o, F, 84, '송파구');
  check('더 보기: 공용·개별·장기수선·비교·큰 항목·출처', ['공용 관리비', '개별 사용료', '장기수선충당금', '같은 지역과 비교', '인건비 2,300원', 'K-apt'].every(w => h.indexOf(w) >= 0), h);
  check('장기수선충당금 세입자 안내', /집주인에게 돌려받아요/.test(h));
  check('비서 문장: 단정·권유 없음', !/(사세요|파세요|오를|내릴|추천)/.test(K.say(o, F, 84, '헬리오시티', '송파구')));

  /* ② 공매 */
  O.setFetch(fx);
  const r = await O.get('11710');
  check('공매: 시군구 공고 수·매각·임대', r.n === 3 && r.sale === 2 && r.lease === 1 && r.items.length === 2, r);
  const r0 = await O.get('11680');
  check('공매: 없는 지역은 0건', r0.n === 0 && r0.all === 5000);
  check('공매: 0건 문장은 지어내지 않음', /적힌 건은 없어요/.test(O.say(r0, '강남구')));
  const card = await O.card('11710', '송파구');
  check('공매 카드: 한 줄 + 더 보기 + 마감일 + 법원 경매 안내', /3건/.test(card) && /더 보기/.test(card) && /12월 10일 마감/.test(card) && /법원경매정보/.test(card), card);

  /* ③ 비서 */
  A.setFetch(fx);
  check('주제: 관리비', A.topicOf('헬리오시티 관리비 얼마예요?') === 'cost');
  check('주제: 대형마트(가까운지 묻는 말이 있어야)', A.topicOf('헬리오시티 근처 대형마트 있어요?') === 'mart' && A.topicOf('대형마트 상가 임대료') === '');
  check('주제: 공매', A.topicOf('송파구 공매 물건 있어요?') === 'auction');
  check('세금·대출 질문은 안 가로챔', A.topicOf('관리비 포함해서 대출 얼마나 나와요?') === '' && A.topicOf('경매로 사면 취득세 얼마예요?') === '');
  check('이름 뽑기: 관리비 말 빼고 단지 이름만', A.danjiName('헬리오시티 관리비 얼마예요?', AC).name === '헬리오시티', A.danjiName('헬리오시티 관리비 얼마예요?', AC));
  const ctx = { sgg: [{ code: '11710', name: '송파구', sido: '서울특별시', short: '서울' }, { code: '11680', name: '강남구', sido: '서울특별시', short: '서울' }], sido: [{ name: '서울특별시', short: '서울' }] };
  const DJ = { '헬리오시티': { sd: 's11', code: '11710', dong: '가락동', jibun: '913', apt: '헬리오시티' }, '잠실엘스': { sd: 's11', code: '11710', dong: '잠실동', jibun: '19', apt: '잠실엘스' } };
  const findDanji = async n => DJ[n] ? { pick: DJ[n] } : /주공/.test(n) ? { pick: null, cands: [DJ['헬리오시티'], DJ['잠실엘스']] } : null;
  const E = { G, ctx, A: AC, findDanji };
  const a1 = await A.answer('헬리오시티 관리비 얼마예요?', E);
  check('관리비 답: ㎡당·84㎡ 어림·장기수선·구 비교', a1.card && /2,750원/.test(a1.say) && /23\.1만 원/.test(a1.say) && /장기수선충당금/.test(a1.say) && /2026년 10월에 부과된 송파구 단지 40곳의 가운데값/.test(a1.say) && a1.card.nums[3].s === '2026년 10월 부과분 · 단지 40곳', a1);
  check('관리비 답: 출처·기준 시점·단지 상세 링크', /K-apt/.test(a1.card.asOf) && /2026년 10월/.test(a1.card.asOf) && /^mine\/\?sd=s11&d=11710/.test(a1.links[0].href));
  { const ar = (d, g, u) => K.around({ u: u || {}, d: { '11710|가락동': d }, g: { '11710': g } }, '11710', '가락동'), is = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    check('자료 없는 단지: 같은 동 같은 달 5곳 이상이면 그 달로', is(ar({ '202610': [2002, 5] }, { '202611': [3100, 6] }), { per: 2002, n: 5, ym: '202610', dong: 1 }));
    check('같은 동이 모자라면 같은 구의 가장 최근 달', is(ar({ '202611': [2000, 4] }, { '202610': [2600, 40], '202611': [3100, 6] }), { per: 3100, n: 6, ym: '202611', dong: 0 }));
    check('둘 다 모자라거나 예전 파일이면 어림하지 않음', ar({}, { '202610': [2600, 4] }) === null && K.around({ u: {}, g: { '11710': [2600, 40] } }, '11710', '가락동') === null && K.around(null, '11710', 'x') === null);
    const al = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`11710|가락동|${i}`, [2000, 1, 1, 1, '202610', 1, [], '한 단지']])); check('한 단지가 지번 여러 개로 실려 있어도 화면에서 단지 수로 세지 않음', K.around({ u: al, g: {} }, '11710', '가락동') === null);
    for (const m of ['202600', '202613', '199912', '20261', '2026100']) check('기준 달이 아닌 값은 쓰지 않음 ' + m, ar({ [m]: [2000, 9] }, { [m]: [2000, 9] }) === null && K.cmp(Object.assign({}, o, { ym: m }), { g: { '11710': { [m]: [2000, 9] } } }, '송파구') === null);
    DJ['없는단지'] = { sd: 's11', code: '11710', dong: '가락동', jibun: '5', apt: '없는단지' }; const z = await A.answer('없는단지 관리비 얼마예요?', E); check('어림 답에도 기준 달·단지 수·추정', z.est === 1 && /2026년 11월에 부과된 송파구 단지 9곳의 가운데값/.test(z.say) && /추정/.test(z.say) && /2026년 11월 부과분/.test(z.card.asOf), z); delete DJ['없는단지']; }
  const a1b = await A.answer('헬리오시티 34평 관리비', E);
  check('평형을 말하면 그 면적으로 어림', /전용 84㎡/.test(a1b.say) && a1b.card.nums[1].k === '전용 84㎡ 한 달 어림', a1b.card.nums);
  const a2 = await A.answer('관리비 얼마 나와요?', E);
  check('단지 없으면 이유와 함께 되묻기', a2.ask && a2.ask.key === 'danji' && /여쭤보는 이유/.test(a2.ask.why));
  const a3 = await A.answer('주공 관리비 얼마예요?', E);
  check('후보 여럿이면 고르게', a3.ask && a3.ask.key === 'pick' && a3.ask.cands.length === 2);
  const a4 = await A.answer('잠실엘스 근처 백화점 가까워요?', E);
  check('대형마트 답: 1km 안엔 없음 + 가장 가까운 곳·거리', /1km 안에는 대형마트·백화점이 없어요/.test(a4.say) && /롯데백화점 잠실점/.test(a4.say) && /1\.2km/.test(a4.say), a4.say);
  const a5 = await A.answer('송파구 공매 물건 있어요?', E);
  check('공매 답: 송파구 3건·지역 분석 링크·온비드', /3건/.test(a5.say) && a5.links[0].href === 'map/?m=reg&rg=11710' && a5.links.some(l => /onbid/.test(l.href)), a5);
  const a6 = await A.answer('공매 물건 있어요?', E);
  check('공매 지역 없으면 되묻기(이유 줄)', a6.ask && a6.ask.key === 'region' && /여쭤보는 이유/.test(a6.ask.why));
  const a7 = await A.answer('송파구 경매 물건 있어요?', E);
  check('경매를 물으면 공매로 답하고 법원 경매 안내', /법원 경매/.test(a7.say) && a7.links.some(l => /courtauction/.test(l.href)));
  check('되물은 뒤 합치기', A.follow('관리비 얼마 나와요?', '헬리오시티') === '헬리오시티 관리비 얼마 나와요?');

  /* ④ 화면 연결 */
  const map = read('map/index.html'), mine = read('mine/index.html'), gd = read('assets/guide.js'), sw = read('sw.js');
  check('지도 카드: 관리비 줄(자료 있을 때만)', /id="kcrV"/.test(map) && /JDJ_KCOST\.line\(o, b\.area\)/.test(map));
  check('지도 지역 분석: 공매 물건 카드', /id="rpOnbid"/.test(map) && /JDJ_ONBID\.card\(cur\.code/.test(map));
  check('내 집 시세: 관리비 칸', /id="kcSec"/.test(mine) && /fillKc\(d, u\[4\]\)/.test(mine));
  check('길잡이·내 비서: 관리비·대형마트·공매 경로', /JDJ_ALIFE\.answer\(lfQ/.test(gd) && /asst-life\.js\?v=6/.test(gd));
  const v = s => (new RegExp(s.replace(/[.?]/g, '\\$&') + '(\\d+)').exec(sw) || [])[1];
  check('서비스 워커: 새 파일 판 번호', v('./assets/kcost-view.js?v=') === '1' && v('./assets/onbid-view.js?v=') === '1' && v('./assets/asst-life.js?v=') === '6' && v('./assets/life-view.js?v=') === '5', [v('./assets/kcost-view.js?v='), v('./assets/life-view.js?v=')]);
  console.log(`${pass} 통과, ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
