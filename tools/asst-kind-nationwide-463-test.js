/* calc #463 — 전국 시군구 × 종류 답(대표 12/21 05:05 '특정 단지가 중요한 게 아니다. 전국의 다양한 부동산을 물어보면 답해야 한다').
   운영 점검(규칙 길잡이, AI 꺼짐)에서 지역을 말했는데 '지역(구·동)이나 주소를 함께 적어 주세요'로 끝나거나 엉뚱한 답이 나온 질문을 고정:
     '청주 흥덕구 오피스텔 시세' · '제주 애월 토지 평당가'(애월 = 애월읍) · '아산 탕정 분양권 웃돈'(재개발 상담으로 감) · '강릉 단독주택 가격'
     · '원주 공장 매매 시세' · '노원구 빌라 매매 가격' · '전주 원룸 월세'(아파트 '원림' 단지로 감) + 이어 묻기('1년으로 보기'·'그럼 전(밭)은 평당 얼마야?')
   자료는 공개 파일(jangdaejang-data)에서 잘라 온 표본(tools/kind-463-fixture.json, 지번 칸은 지움) — 숫자는 표본에서 직접 다시 계산해 대조. 실행: node tools/asst-kind-nationwide-463-test.js */
const K = require('../assets/asst-kind.js');
const MK = require('../assets/asst-market.js');
const B = require('../assets/bjd.json');
const FX = require('./kind-463-fixture.json');
let ok = 0, bad = 0;
const t = (name, c, why) => { if (c) ok++; else { bad++; console.log('실패:', name, why === undefined ? '' : JSON.stringify(why).slice(0, 300)); } };
const E = { bjd: async () => B, regionFind: MK.regionFind, loadDoc: async (f, g) => FX[f + '/' + g] || null };
const PY = 3.3058;
const won = v => { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; return e ? `${e.toLocaleString('ko-KR')}억${m ? ` ${m.toLocaleString('ko-KR')}만` : ''} 원` : `${m.toLocaleString('ko-KR')}만 원`; };
const dot = d => { const s = String(d); return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`; };
const txt = a => JSON.stringify(a || {});
(async () => {
  /* ① 판별 */
  for (const [q, k] of [['청주 흥덕구 오피스텔 시세', 'off'], ['제주 애월 토지 평당가', 'land'], ['아산 탕정 분양권 웃돈', 'presale'], ['강릉 단독주택 가격', 'house'],
    ['원주 공장 매매 시세', 'fac'], ['노원구 빌라 매매 가격', 'villa'], ['전주 원룸 월세', 'room'], ['전주 완산구 투룸 전세 시세', 'room'], ['서귀포 땅값 얼마야', 'land']]) {
    t(`kindKey ${q} → ${k}`, K.kindKey(q) === k, K.kindKey(q)); t(`kindQ ${q}`, K.kindQ(q));
  }
  t('세금·대출 계산 질문은 이 답이 아님', !K.kindQ('오피스텔 취득세 얼마') && !K.kindQ('빌라 대출 한도'));
  t('상가·건물은 기존 commAnswer', !K.kindKey('창원 성산구 상가 매매') && K.commQ('창원 성산구 상가 매매'));
  t('아파트 시세는 기존 경로', !K.kindKey('노원구 아파트 시세'));
  t('읍·면 줄임말: 애월 → 애월읍, 탕정 → 탕정면', K.shortDong('제주 애월 토지', '50110', B) === '애월읍' && K.shortDong('아산 탕정 분양권', '44200', B) === '탕정면');
  t('이어 묻기 판별', K.followQ('1년으로 보기') && K.followQ('그럼 전(밭)은 평당 얼마야?') && !K.followQ('고마워요') && !K.followQ('강남구 아파트 시세'));

  /* ② 오피스텔 — 지역을 말했는데 '지역을 적어 주세요'로 끝나던 것 */
  let A = await K.kindAnswer('청주 흥덕구 오피스텔 시세', E, '20261221');
  const offRows = FX['offi/43113'].units.flatMap(u => u.t.map(r => ({ d: r[0], p: r[3] }))).sort((a, b) => b.d - a.d);
  t('오피스텔: 실제 거래 카드', A && A.kind === 'kind_trades' && /청주시 흥덕구 오피스텔 최근 거래/.test(A.card.head), A);
  t('오피스텔: 가장 최근 거래 = 표본 최신', A && A.card.ex.includes(dot(offRows[0].d)) && A.card.ex.includes(won(offRows[0].p)), A && A.card.ex);
  t('오피스텔: 기간은 실제 계약일(달 단위 아님)', A && /\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2}/.test(A.card.head), A && A.card.head);
  t('오피스텔: 더 보기 링크(그 구)', A && A.links[0].href === 'mine/?t=o&cg=43113');
  /* ③ 토지 — 애월 = 애월읍, 지목별 3.3㎡당 */
  A = await K.kindAnswer('제주 애월 토지 평당가', E, '20261221');
  const pj = FX['land/50110'].e['애월읍'].pj, top = Object.keys(pj).filter(j => pj[j][0] > 0 && pj[j][2] > 0).sort((a, b) => pj[b][0] - pj[a][0])[0];
  t('토지: 제주시 애월읍으로 좁힘', A && /제주시 애월읍 토지/.test(A.card.head), A && A.card.head);
  t('토지: 가장 많은 지목 가운데 값(3.3㎡당) 표본과 같음', A && A.card.ex.includes(`${top}(지목) 3.3㎡당 가운데 값은 ${won(pj[top][2] / 1e4 * PY)}`), [top, A && A.card.ex]);
  A = await K.kindAnswer('제주 애월 토지 평당가 그럼 전(밭)은 평당 얼마야?', E, '20261221');
  t('토지 이어 묻기: 전(밭)만', A && A.card.ex2.length === 1 && /^전 ·/.test(A.card.ex2[0][0]) && A.card.ex.includes(won(pj['전'][2] / 1e4 * PY)), A && A.card);
  /* ④ 분양권 — 재개발 상담이 아니라 실제 전매 거래 + 웃돈은 분양가가 필요하다고 밝힘 */
  A = await K.kindAnswer('아산 탕정 분양권 웃돈', E, '20261221');
  const pr = FX['presale/44200'].rt;
  t('분양권: 아산시 탕정면 전매 거래', A && /아산시 탕정면 분양권·입주권 최근 거래/.test(A.card.head) && A.card.ex.includes(dot(pr[0][0])), A && A.card);
  t('분양권: 웃돈은 분양가가 있어야 한다고 밝힘(지어낸 웃돈 없음)', A && /웃돈\(프리미엄\)은 분양가를 알아야/.test(A.card.ex));
  /* ⑤ 단독·다가구 — 건수는 월별 신고 합계, 목록은 최근 */
  A = await K.kindAnswer('강릉 단독주택 가격', E, '20261221');
  const hn = FX['house/51150'].t.n; const s6 = hn.slice(-12).reduce((a, b) => a + (b || 0), 0);
  t('단독: 최근 1년(대표 12/21 21:30 기본 기간) 월별 신고 합계 건수', A && A.card.head.includes(`${s6.toLocaleString('ko-KR')}건`), [s6, A && A.card.head]);
  t('단독: 가장 최근 계약일', A && A.card.ex.includes(dot(FX['house/51150'].rt[0][0])));
  /* ⑥ 공장·창고 · 빌라 */
  A = await K.kindAnswer('원주 공장 매매 시세', E, '20261221');
  t('공장·창고: 원주시 거래 카드', A && /원주시 공장·창고 최근 거래/.test(A.card.head) && A.card.ex2.length > 0, A);
  A = await K.kindAnswer('노원구 빌라 매매 가격', E, '20261221');
  t('빌라: 노원구 거래 카드 + 대지지분 3.3㎡당', A && /노원구 빌라\(연립·다세대\) 최근 거래/.test(A.card.head) && /대지지분 3\.3㎡당/.test(txt(A.card)), A);
  /* ⑦ 원룸 — 아파트 '원림' 단지로 가던 것 */
  A = await K.kindAnswer('전주 원룸 월세', E, '20261221');
  t('원룸: 전주는 두 구 → 되묻기(완산구·덕진구 단추)', A && A.ask && A.ask.quick.join(',') === '전주시 완산구,전주시 덕진구', A);
  A = await K.kindAnswer('전주 원룸 월세 전주시 완산구', E, '20261221');
  t('원룸: 완산구 다가구·소형 오피스텔 월세', A && A.kind === 'kind_room' && /보증금 .* 월 /.test(A.card.ex) && !/원림/.test(txt(A)), A && A.card);
  t('원룸: 기준일은 실제 계약일', A && A.card.asOf.includes(dot(FX['rent/d/52111'].last)), A && A.card.asOf);
  /* ⑨ 재개발 구역 목록 — '노원구 재개발 구역 어디 있어?'가 지하철역 찾기('단지를 찾지 못했어요')로, 광주 북구는 구역 코드가 빈 원자료라 '없음'으로 가던 것 */
  t('재개발 목록 판별(구역 이름·분담금 질문은 기존 상담)', K.kindKey('노원구 재개발 구역 어디 있어?') === 'redev' && K.kindKey('한남3구역 재개발 진행 상황') !== 'redev' && K.kindKey('노원구 재개발 분담금 어디') !== 'redev');
  A = await K.kindAnswer('노원구 재개발 구역 어디 있어?', E, '20261221');
  const nz = FX['redev/zone/index'].z.filter(z => z.g === '11350' && /rd|ct|sd|re/.test(z.t));   // '재개발'이라고 물으면 재개발 계열만
  t('재개발: 노원구 구역 수·진행 많이 된 곳부터', A && A.kind === 'kind_redev' && A.card.head.includes(`${nz.length}곳`) && A.card.ex2[0][0].indexOf(nz.slice().sort((a, b) => b.lv - a.lv)[0].n) === 0, A && A.card);
  A = await K.kindAnswer('광주 북구 재개발 진행 상황', E, '20261221');
  t('재개발: 코드 빈 광주 북구 구역도 이름으로 찾음', A && A.kind === 'kind_redev' && /광주 북구/.test(A.card.head) && A.card.ex2.length === FX['redev/zone/index'].z.filter(z => !z.g).length, A && A.card);
  /* ⑩ 지역 아파트 최근 실거래 — '남양주 아파트 최근 실거래가 알려줘'가 '남양' 단지로, '김해'가 '임해' 단지로 가던 것 */
  A = await K.kindAnswer('남양주 아파트 최근 실거래가 알려줘', E, '20261221');
  const ar = FX['price/41360'].units.flatMap(u => u[11].map(r => ({ d: r[0], p: r[3], nm: u[2] }))).sort((a, b) => b.d - a.d);
  t('아파트 지역 실거래: 남양주시 최근 거래(단지 하나로 바꾸지 않음)', A && /남양주시 아파트 최근 거래/.test(A.card.head) && A.card.ex.includes(dot(ar[0].d)) && A.card.ex.includes(won(ar[0].p)), A && A.card);
  t('아파트: 지역 없이 단지 이름이면 기존 단지 경로(null)', (await K.kindAnswer('잠실엘스 아파트 최근 실거래가 알려줘', E, '20261221')) === null);
  /* ⑪ '1년 동안'의 '동안'을 안양시 동안구로 읽던 것 */
  t("'1년 동안 몇 건' → 지역 아님", MK.regionFind('1년 동안 몇 건 거래됐어?', B) === null && JSON.stringify((MK.regionFind('안양 동안구 아파트', B) || {}).codes) === '["41173"]');
  { const HQ = require('../assets/home-query.js'), HD = HQ.dict(B);
    t("'1년 동안' → 화면 지역 사전(home-query)도 지역 아님", !HQ.region('1년 동안 몇 건 거래됐어?', HD).gus.length && HQ.region('안양 동안구 아파트', HD).gus.some(g => g.code === '41173')); }
  /* ⑧ 자료 없음은 지어내지 않음 */
  A = await K.kindAnswer('김제 오피스텔 시세', Object.assign({}, E, { loadDoc: async () => null }), '20261221');
  t('파일 없음 → 숫자 없이 밝힘', A && A.kind === 'kind_nofile' && !/\d+만 원/.test(txt(A.card)), A);
  t('elsewhere 조사(토지는)', /토지는 지역/.test(K.elsewhere('양평 땅 시세').say));
  console.log(`asst-kind-nationwide-463: ${ok}/${ok + bad}`);
  process.exit(bad ? 1 : 0);
})();
