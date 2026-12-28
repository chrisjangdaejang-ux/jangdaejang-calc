/* 등기부 서류 올리기 '형태별' 회귀 시험(대표 12/28 '서류 올리기를 다양한 경우로 시험했나') — 모두 가상의 주소·이름·회사·금액.
   tools/reg-variants/fixtures/*.json = 인터넷등기소 모양 PDF(글자층)·스캔 PDF·휴대폰 사진(기울어짐·어두움·반사·잘림·여러 장)·
   휴대폰 PDF 보기 캡처·다른 앱 재구성 캡처(워터마크·가린 이름)·계약서/건축물대장을 실제 브라우저의 기기 안 판독(pdf.js·tesseract)으로 읽은 글자.
   (다시 만들기: python3 tools/reg-variants/make.py /tmp/rv && python3 tools/reg-variants/run.py /tmp/rv)
   두 화면 길(A 전세 안전 점검 등기부 올리기 · B AI 비서 사진·PDF 첨부)로 다시 채점해 기대 결과(cases.json)와 비교해요.
   - 실패(miss·fail·fatal) 중 tools/reg-variants/known-fail.json 에 적힌 것은 '알려진 실패'로 세고 CI 를 깨지 않아요(고치는 중).
   - 목록에 없는 새 실패가 생기거나, 목록의 판독 불가(miss) 항목이 틀린 단정(fatal)으로 나빠지면 실패 · 목록의 항목이 고쳐지면 '목록에서 빼세요'로 알려요(실패 아님). */
'use strict';
const fs = require('fs'), path = require('path');
const { gradeAll } = require('./reg-variants/grade.js');
const KF = JSON.parse(fs.readFileSync(path.join(__dirname, 'reg-variants', 'known-fail.json'), 'utf8'));
const known = KF.items || {};
const rows = gradeAll();
let bad = 0, kf = 0, fixed = [];
const cnt = {};
rows.forEach(r => {
  cnt[r.st] = (cnt[r.st] || 0) + 1;
  const okSt = r.st === 'pass' || r.st === 'safe';
  if (okSt) { if (known[r.key]) fixed.push(r.key); return; }
  if (known[r.key] && !(r.st === 'fatal' && known[r.key].st !== 'fatal')) { kf++; return; }
  if (known[r.key]) { bad++; console.log(`실패(더 나빠짐): ${r.key} 알려진 ${known[r.key].st} → 치명 · ${r.why.join(' · ')}`); return; }
  bad++; console.log(`실패(새로 생김): ${r.key} [${r.st}] ${r.why.join(' · ')}`);
});
if (rows.length < 100) { bad++; console.log('실패: 판독 글자(fixtures)가 너무 적어요 —', rows.length); }
fixed.forEach(k => console.log(`고쳐짐: ${k} — known-fail.json 에서 빼 주세요`));
const fatalN = rows.filter(r => r.st === 'fatal').length;
console.log(`reg-variants: ${rows.length}건 · ${JSON.stringify(cnt)} · 알려진 실패 ${kf}건(그중 치명 ${fatalN}) · 새 실패 ${bad}건`);
if (bad) process.exitCode = 1;
