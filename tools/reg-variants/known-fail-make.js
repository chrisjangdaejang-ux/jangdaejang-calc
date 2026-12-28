/* known-fail.json 다시 만들기 — node tools/reg-variants/known-fail-make.js
   지금 실패하는 항목을 원인 추정(R1~R6)과 함께 적어요. 고쳐지면 tools/reg-variants-test.js 가 '목록에서 빼세요'라고 알려 줘요. */
'use strict';
const fs = require('fs'), path = require('path');
const { gradeAll } = require('./grade.js');
const CAUSE = {
  R1: "줄 번호 오인 — 앞 줄 끝 숫자(주소 번지 '시험로 10'·'(2024카단1234)')가 순위번호로 잡히고 진짜 순위번호는 등기목적 글자에 섞임(guard-core.js ROW·PURP 앞부분 [가-힣0-9()·\\s]{0,30}? · CAND). 'N번…말소'가 안 맞아 말소된 권리가 살아남고, 빈 번호가 '번호 없음'으로 판독 불가",
  R2: "사진·스캔 OCR 이 표 세로줄을 | ㅣ _ ! 로 읽어 '순위번호 목적 날짜' 모양이 깨짐 → 갑구 줄 0개 → 등기부 모양 못 찾음/판독 불가",
  R3: "지분전부이전으로 단독이 된 뒤에도 공유자 지분 줄을 모두 살아 있는 공유로 봄(regSum co·owners)",
  R4: "'소유권일부이전'(단독→공유) 목적 이름이 PURP 에 없어 줄을 못 나눔 → 앞 소유자를 단독 소유로 표시",
  R5: "다른 앱 재구성 캡처: 목적과 날짜 사이에 '접수' 글자가 있어 줄로 못 나눔(다른 담당 수정 중 — 고친 뒤 스크롤 겹침으로 같은 줄이 두 번 나와도 두 번 세지 않는지, 최신 줄이 위인 역순에서도 지금 집주인을 맞히는지 이 시험이 확인)",
  R6: "판독 불가 상태에서도 '집주인'·'있어요'를 단정 표시 — 읽힌 줄만으로 마지막 소유권 줄·말소 글자를 놓친 압류를 그대로 보여 줌"
};
function cause(r) {
  const c = [];
  if (/^shot-recon/.test(r.form)) c.push('R5');
  else if (/^pdf/.test(r.form)) c.push('R1');
  else { if (r.got && (r.got.err === 'notreg' || r.got.err === 'weak' || r.got.err === 'regFail' || (r.got.miss || []).some(t => /적힌 줄/.test(t)))) c.push('R2'); c.push('R1'); }
  if (r.case === 'villa-co-to-single' && r.st === 'fatal') c.push('R3');
  if (r.case === 'house-single-to-co' && r.st === 'fatal') c.push('R4');
  if (r.st === 'fatal' && r.got && r.got.unsure) c.push('R6');
  return c.filter((x, i, a) => a.indexOf(x) === i);
}
const items = {};
gradeAll().forEach(r => { if (r.st === 'pass' || r.st === 'safe') return; items[r.key] = { st: r.st, cause: cause(r) }; });
fs.writeFileSync(path.join(__dirname, 'known-fail.json'), JSON.stringify({ note: '2026-12-28 첫 측정 — 고치는 중인 알려진 실패(가상 데이터). 원인 코드 뜻은 causes. 새로 생긴 실패는 여기에 넣지 말고 고쳐 주세요.', causes: CAUSE, items }, null, 1) + '\n');
console.log('known-fail', Object.keys(items).length, '건');
