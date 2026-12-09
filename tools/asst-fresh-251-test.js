/* 비서톡 새 정정 표현·정비구역 부정문 회귀 시험(engine #251 — ChatGPT 독립 검증 새 표현 20건: 자동 4/20 → 20/20)
   ① 새 표현 18건: '가입한 적이 없어요'·'통장을 개설하지 않았습니다'·'특별공급 신청은 접고 일반분양 청약으로'·'청약할 도시는 이제 부산입니다'·
      '모집 안내문이 아직 게시되지 않았습니다'·'사업 방식은 재건축입니다'·'재개발 사업이 아닌 재건축'·'지정 자체가 철회'·'지정 효력이 없어졌다'·
      '나이가 쉰셋입니다'·'처분한 돈으로 전세 보증금'·'매각하고 전세 계약'·'주택연금은 후보에서 뺄래요'·'주택연금을 신청하지 않는 전제'
   ② 반대 해석 대조 2건: '해제 고시는 없고 지정은 유지' → 해제 안내 아님, '매매 계약만 취소됐고 지정은 그대로' → 해제 아님·착공까지 남은 단계 단정 안 함
   ③ 오인 방지: 통장 있음·주택연금 신청 질문·구역 지정 고시 났어·계약 해제·일반분양가는 정정으로 읽지 않음
   실행: node tools/asst-fresh-251-test.js   (바깥 호출 없음, 비용 0원) */
'use strict';
const runner = require('./assistant-eval/run.js');
const AT = require('../assets/asst-topics.js');
let fail = 0, n = 0;
const check = (name, ok, info) => { n++; if (!ok) { fail++; console.log('✗ ' + name + (info ? ' — ' + String(info).slice(0, 220) : '')); } else console.log('✓ ' + name); };

const frame = {
  A: ['신혼부부 특별공급 조건 알려줘', '무엇부터 확인해?'],
  C: ['재개발 구역 빌라 매수 전에 뭘 확인해?', '그럼 어디서 확인해?'],
  D: ['은퇴 후 집을 줄이고 싶어', '다음에 무엇을 확인해?'],
};
const battery = [
  ['A7', ['주택청약 상품은 가입한 적이 없어요', '입주 신청용 통장을 개설하지 않았습니다'], [/통장.*(없|않)|가입.*(먼저|필요)/, /통장.*가입/]],
  ['A8', ['특별공급 신청은 접고 일반분양 청약으로 할게요', '공급 유형을 일반으로 전환할래요'], [/일반공급/, /일반공급.*이 순서/]],
  ['A9', ['청약할 도시는 이제 부산입니다', '서울이 아니라 부산 지역 공고를 기준으로 해 줘'], [/부산.*(우선|300만)/, /부산/]],
  ['A11', ['모집 안내문이 아직 게시되지 않았습니다', '입주자 모집공고 발표를 기다리는 중이에요'], [/공고.*(미확정|확정.*않)/, /공고.*나오면|공고.*전/]],
  ['C6', ['사업 방식은 재건축입니다', '그곳은 재개발 사업이 아닌 재건축 사업으로 알고 있어요'], [/재건축.*조합설립인가/, /재건축.*(고시|구청)/]],
  ['C7', ['그곳은 정비구역 지정 자체가 철회되었다고 들었어요', '정비구역 지정 효력이 없어졌다고 하더라고요'], [/정비구역.*(해제|철회|효력)/, /해제.*(고시|구청)|해제 고시/]],
  ['D6', ['제 나이는 53살이고 생일은 지났어요', '현재 나이가 쉰셋입니다'], [/만 53세.*55세|만 53세.*2년/, /만 53세/]],
  ['D8', ['집을 처분한 돈으로 전세 보증금을 마련할 계획입니다', '은퇴 뒤에는 매각하고 전세 계약을 맺을 생각이에요'], [/전세.*보증금/, /전세.*보증금/]],
  ['D10', ['다른 방법만 비교하고 주택연금은 후보에서 뺄래요', '주택연금을 신청하지 않는 전제로 생활비 대안을 알려 줘'], [/임대|전세|다운사이징|담보대출/, /주택연금 없이/]],
  ['C7-control', ['정비구역 해제 고시는 없고 지정은 유지된대요', '매매 계약만 취소됐고 정비구역 지정은 그대로예요'], [/지정은 그대로/, null]],
];
const wrong = {
  A8: /신혼부부 특별공급, 이 순서/,
  C7: /착공까지 \d+단계/,
  D10: /주택연금 가입 기준:/,
  'C7-control': /정비구역이 해제되면|정비구역 해제는 이 세 곳|착공까지 \d+단계/,
};

(async () => {
  for (const [group, variants, [nowRule, nextRule]] of battery) {
    for (const [i, correction] of variants.entries()) {
      const [first, last] = frame[group[0]];
      const r = await runner.converse([first, correction, last], runner.envOf(), null);
      const [, now = '', next = ''] = r.per.map((turn, k) => r.text.slice(turn.start, r.per[k + 1] ? r.per[k + 1].start : undefined).trim());
      const ok = Boolean(now && next) && !/아직 제가 바로 계산하지 못해요/.test(now + next) &&
        (!nowRule || nowRule.test(now)) && (!nextRule || nextRule.test(next)) && !(wrong[group] && wrong[group].test(now + next));
      check(`${group}-${i + 1} '${correction}'`, ok, ok ? '' : 'NOW: ' + now.slice(0, 120) + ' | NEXT: ' + next.slice(0, 100));
    }
  }
  /* ③ 오인 방지 — 조건 읽기(slotsOf) */
  const S = t => AT.slotsOf(t, {});
  check('통장 있음 → 통장 없음 아님', !S('청약통장 있어요, 가입한 지 3년').nobank);
  check('일반분양가 질문 → 일반공급 정정 아님', !S('일반분양가 얼마야?').gen);
  check('주택연금 신청 질문 → 주택연금 제외 아님', !S('주택연금 신청하면 얼마 받아?').noHf);
  check('구역 지정 고시 났어 → 해제·유지 아님', !S('정비구역 지정 고시 났대').zoneOff && !S('정비구역 지정 고시 났대').zoneKeep);
  check('거래 계약 해제 → 구역 해제 아님', !S('그 구역 빌라 매매 계약 해제됐어').zoneOff);
  check('구역 해제 안 됐대 → 유지(해제로 읽지 않음)', S('구역 해제는 아직 안 됐대').zoneKeep === 1 && !S('구역 해제는 아직 안 됐대').zoneOff);
  check('해제 들은 뒤 유지로 정정 → 해제 상태 지움', (() => { const a = AT.slotsOf('정비구역이 해제됐대', {}); const b = AT.slotsOf('아니 해제 고시는 없고 지정은 유지래', a); return a.zoneOff === 1 && b.zoneOff === 0 && b.zoneKeep === 1; })());
  check('서울 지역 시세 → 시·도 정정 아님(문장 끝 시·도만)', !S('서울 지역 아파트 시세 알려줘').metro || S('서울 지역 아파트 시세 알려줘').metro === '서울');
  check('토지거래허가구역·조정대상지역 해제 → 정비구역 해제 아님', !S('토지거래허가구역 해제됐대').zoneOff && !S('조정대상지역 지정 해제됐어').zoneOff);
  /* 앞 대화 없이 첫 말로 해도 정비구역 얘기(실거래 해제 카드 아님) — 실제 화면에서 찾은 결함 */
  for (const t of ['매매 계약만 취소됐고 정비구역 지정은 그대로예요', '정비구역 지정 자체가 철회되었다고 들었어요']) {
    const r = await runner.converse([t], runner.envOf(), null);
    check(`첫 말 '${t}' → 정비구역 답`, /정비구역/.test(r.text) && !/거래가 취소되면/.test(r.text) && !/착공까지 \d+단계/.test(r.text), r.text.slice(0, 160));
  }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
