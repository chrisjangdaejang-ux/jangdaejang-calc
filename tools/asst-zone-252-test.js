/* 정비구역 상태 문맥 회귀 시험(engine #252 — ChatGPT 독립 검증 8건: 자동 1/8 → 8/8)
   문장 전체 낱말이 아니라 절마다 대상(정비구역 / 매매 계약 / 다른 규제)·시점·결정 여부를 나눠 읽는지 봐요.
   ① 해제안 부결 → 지정 유지 ② 해제 논의 중·결정 전 → 해제로 읽지 않음 ③ '거둬들였다'·'해제됐다는데 계약은 유효' → 해제 들음
   ④ '지난달까지 유지였는데 오늘 해제 고시' → 최신 절 ⑤ '토지거래허가구역은 남았지만 해제 고시는 났어' → 해제
   ⑥ '정비구역 얘기가 아니라 계약만 취소' → 해당 없음 ⑦ '해제가 없었다는 말은 사실이 아니래' → 해제 들음(고시 확인)
   실행: node tools/asst-zone-252-test.js   (바깥 호출 없음, 비용 0원) */
'use strict';
const runner = require('./assistant-eval/run.js');
const AT = require('../assets/asst-topics.js');
let fail = 0, n = 0;
const check = (name, ok, info) => { n++; if (!ok) { fail++; console.log('✗ ' + name + (info ? ' — ' + String(info).slice(0, 220) : '')); } else console.log('✓ ' + name); };

const samples = [
  ['유지-재검토', '정비구역 해제안은 부결됐고 구역은 계속 유효하대요', 'keep'],
  ['유지-문의', '정비구역 해제 가능성을 논의 중인데 결정은 아직 없대요', 'pend'],
  ['전언-철회', '정비구역 지정을 거둬들였다는 얘기를 들었어요', 'off'],
  ['전언-매매 병기', '정비구역이 해제됐다고 들었는데 매매 계약은 계속 유효해요', 'off'],
  ['고시-유지보다 최신', '지난달까지 지정 유지였는데 오늘 정비구역 해제 고시가 게시됐어요', 'off'],
  ['고시-다른 규제 병기', '같은 동네에 토지거래허가구역은 남았지만 정비구역 해제 고시는 났어요', 'off'],
  ['대조-거래만', '정비구역 이야기가 아니라 저희 매매 계약만 취소됐어요', null],
  ['대조-부정의 부정', '정비구역 해제가 없었다는 말은 사실이 아니래요', 'off'],
  /* 이전 시험과 같은 뜻(#251) — 그대로 유지 */
  ['이전-유지', '정비구역 해제 고시는 없고 지정은 유지된대요', 'keep'],
  ['이전-계약만', '매매 계약만 취소됐고 정비구역 지정은 그대로예요', 'keep'],
  ['이전-다른 규제', '조정대상지역 지정 해제됐어', null],
  ['이전-지정 고시', '정비구역 지정 고시 났대', null],
];
const status = t => /정비구역 해제는 이 세 곳|정비구역이 해제되면/.test(t);
const keep = t => /지정은 그대로|지정이 유효|지정이 유지/.test(t);
const unsupported = /착공까지\s*\d+단계|정비구역 지정 단계예요/;

(async () => {
  for (const [id, t, want] of samples) check(`읽기 ${id}: '${t}' → ${want}`, AT.zoneState(t) === want, AT.zoneState(t));
  for (const [id, input, want] of samples.slice(0, 8)) {
    const r = await runner.converse(['재개발 구역 빌라 매수 전에 뭘 확인해?', input, '그럼 어디서 확인해?'], runner.envOf(), null);
    const [, now = '', next = ''] = r.per.map((p, i) => r.text.slice(p.start, r.per[i + 1]?.start).trim());
    const all = now + next;
    const ok = !!(now && next) && !unsupported.test(all) && (want === 'off'
      ? status(now) && status(next) && /고시/.test(next) && !keep(now)
      : !status(all) && (want !== 'keep' && want !== 'pend' || keep(now)));
    check(`대화 ${id}`, ok, now.slice(0, 120) + ' ‖ ' + next.slice(0, 80));
  }
  /* 고시를 직접 봤다는 말에는 '들은 이야기만으로 판단하지 말고'가 아니라 고시 원문 확인 항목 */
  { const r = await runner.converse(['재개발 구역 빌라 매수 전에 뭘 확인해?', '오늘 정비구역 해제 고시가 게시됐어요'], runner.envOf(), null);
    check('고시 봤음 → 고시 원문 확인 항목', /고시 원문에서 구역 이름/.test(r.text) && !/들은 이야기만으로/.test(r.text), r.text.slice(-200)); }
  /* 해제 논의 중 → 유지로 정정해도, 유지 → 해제로 정정해도 앞 상태가 남지 않음 */
  { const a = AT.slotsOf('정비구역 해제 논의 중이래', { zoneOff: 1 }); const b = AT.slotsOf('오늘 정비구역 해제 고시 났어요', a);
    check('논의 중 → 해제 고시: 상태 바뀜', a.zonePend === 1 && a.zoneOff === 0 && b.zoneOff === 1 && b.zonePend === 0, JSON.stringify([a, b])); }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
