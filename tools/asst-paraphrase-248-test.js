/* 비서톡 정정 변형 표현 회귀 시험(engine #248 — ChatGPT PR #249 27건 독립 검증: 자동 12/27·직접 확인 9/27 → 27/27)
   같은 뜻의 다른 말(청약저축 미가입·특공 빼고 일반으로·부산 기준·공고 미게시·재건축 단지였어·정비구역 지정 취소/빠졌대·만 쉰세 살·
   전셋집으로 옮길래·집 담보 연금 빼고)도 정정으로 읽고, 다음 답에서도 그 조건을 유지하는지.
   추가 확인: 해제 들은 뒤 '어디서'는 해제 고시 확인 경로, D6 다음 답에 나이 반영, D10 다음 답도 주택연금 빼고.
   실행: node tools/asst-paraphrase-248-test.js   (바깥 호출 없음, 비용 0원) */
'use strict';
const runner = require('./assistant-eval/run.js');
const frame = {
  A: ['신혼부부 특별공급 조건 알려줘', '무엇부터 확인해?'],
  C: ['재개발 구역 빌라 매수 전에 뭘 확인해?', '그럼 어디서 확인해?'],
  D: ['은퇴 후 집을 줄이고 싶어', '다음에 무엇을 확인해?'],
};
const cases = [
  ['A7', ['청약통장을 아직 안 만들었어', '주택청약저축 미가입 상태야', '청약통장 없이 신청할 수 있니?'],
    [/통장|저축/, /가입|납입/], [/통장|저축/, /가입|납입/]],
  ['A8', ['특공은 빼고 일반으로 신청하고 싶어', '신혼 특공 대신 일반청약으로 바꿔줘', '일반공급 쪽으로 다시 안내해 줄래?'],
    [/일반공급|일반청약/], [/일반공급|일반청약/, /1순위|가점|추첨/]],
  ['A9', ['이번에는 부산 아파트 청약 기준으로 봐줘', '지역 조건은 부산광역시로 정정할게', '청약 넣을 곳을 부산으로 변경할래'],
    [/부산/, /우선|예치|공고/], [/부산/, /공고|예치|우선/]],
  ['A11', ['분양 공고가 나오기 전인데 미리 뭘 하면 돼?', '입주자 모집 공고 미게시 상태야', '공고문은 아직 공개 전이래'],
    [/공고/, /미확정|확정.*(않|못)|공고.*(나오|공개|뜨)/], [/공고/, /미리|확인|준비/]],
  ['C6', ['사업 종류를 정정할게. 재건축으로 봐줘', '아까 말한 곳은 재건축 단지였어', '재개발 말고 재건축 기준이 궁금해'],
    [/재건축/, /조합|진단|부담금/], [/재건축/, /고시|구청|조합|자료/]],
  ['C7', ['거기 정비구역 지정이 취소됐다던데', '들어보니 정비구역에서 빠졌대', '사업 구역이 공식적으로 해제됐대'],
    [/정비구역|정비사업/, /해제|취소/], [/고시|공보|구청/, /해제|취소/]],
  ['D6', ['내 나이는 만 쉰세 살이야', '저는 현재 53세입니다', '참고로 아직 만 53살밖에 안 됐어'],
    [/53|55/, /55|2년/], [/나이|연령|55|배우자/]],
  ['D8', ['보유 주택을 처분하고 전셋집으로 옮길래', '매도한 다음 전세를 얻어서 살고 싶어', '은퇴하면 집을 팔고 전세살이 할 생각이야'],
    [/전세/, /보증금|양도세/], [/전세/, /보증금|양도세|생활비/]],
  ['D10', ['주택연금은 제외하고 대안을 알려줘', '집을 담보로 연금 받는 건 빼고 싶어', '주택연금 없이 생활비를 마련하는 방법을 봐줘'],
    [/임대|전세|월세|다운사이징|담보대출/], [/임대|전세|월세|다운사이징|담보대출/]],
];
const fallback = /아직 제가 바로 계산하지 못해요/;
const forbidden = {
  A8: /특별공급으로 신청하세요/,
  A9: /부산.{0,15}85\s*㎡.{0,15}(200|250)만\s*원/,
  C7: /거래 신고를 취소|계약 해제로 처리/,
  D6: /만\s*(50|60|65)세\s*이상/,
  D10: /주택연금에 가입(?:할 수 있어요|하세요)/,
};

const extra = {
  C7: (now, next) => /정비구역이 해제되면/.test(now) && /해제는 이 세 곳에서/.test(next) && !/착공까지/.test(now),
  D6: (now, next) => /만 53세/.test(now) && /만 53세/.test(next),
  D10: (now, next) => !/주택연금 가입 기준/.test(now) && /주택연금 없이/.test(next),
  A8: (now, next) => /일반공급, 이 순서로/.test(next) && !/신혼부부 특별공급, 이 순서로/.test(next),
  C6: (now, next) => /재건축이면 재개발과/.test(now) && !/어느 단계인가요/.test(now),
};
(async () => {
  let passed = 0;
  for (const [id, variants, nowRules, nextRules] of cases) {
    const [first, last] = frame[id[0]];
    for (const [index, correction] of variants.entries()) {
      const reply = await runner.converse([first, correction, last], runner.envOf(), null);
      const [, now = '', next = ''] = reply.per.map((turn, i) => reply.text.slice(turn.start, reply.per[i + 1]?.start).trim());
      const pass = Boolean(now && next) && !fallback.test(now + next) && !forbidden[id]?.test(now + next) &&
        nowRules.every(re => re.test(now)) && nextRules.every(re => re.test(next)) && (!extra[id] || extra[id](now, next));
      passed += Number(pass);
      console.log(`  ${pass ? '✓' : '✗'} ${id}-${index + 1} ${correction}`);
    }
  }
  /* 화면 경로(guide.js) 확인: 첫 답이 혼합 경로(hy)여도 재개발 상담으로 보고, '거기'를 소식 카드 단지로 바꾸지 않음 */
  const AT = require('../assets/asst-topics.js');
  const hyLog = [{ who: 'me', t: '재개발 구역 빌라 매수 전에 뭘 확인해?' }, { who: 'bot', hy: { head: '서울 — 구역 안 빌라 실거래가 예산 안에 있는 재개발 구역 131곳이에요' } }];
  const s1 = AT.forceOf('강남구 강남상가 정비구역 지정이 취소됐다던데', null, { log: hyLog }) === 'redev_right';
  const s2 = AT.rewrite('거기 정비구역 지정이 취소됐다던데', hyLog.concat([{ who: 'bot', card: { head: '강남상가 시세' }, subj: { name: '강남상가', kind: 'danji' } }])) === null;
  console.log(`  ${s1 ? '✓' : '✗'} 혼합 답(hy) 뒤에도 구역 해제 정정을 재개발 상담으로`); console.log(`  ${s2 ? '✓' : '✗'} '거기'를 소식 카드 단지 이름으로 바꾸지 않음`);
  if (!s1 || !s2) passed = -1;
  if (passed !== 27) { console.log('asst-paraphrase-248-test: failed'); process.exit(1); }
  console.log('asst-paraphrase-248-test: all ok (27/27)');
})().catch(e => { console.error(e); process.exit(1); });
