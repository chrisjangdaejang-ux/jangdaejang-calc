/* 재구성본(앱이 다시 그린 '등기사항 재구성') 캡처 판독 회귀 시험 — 2026-12-28 대표 제보
   증상: 캡처 6장을 올리면 '판독 불가 — 읽지 못한 곳: 을구에 적힌 줄 · 갑구 4번 줄(공유자전원지분) · 1·2·4쪽' + 지금 집주인을 앞 줄의 공유 법인으로 잘못 보여 줌(치명).
   기대: 지금 집주인 = 마지막 살아 있는 소유권 전부 이전(4 공유자전원지분전부이전 매매)의 나**(단독), 을구 살아 있는 권리 없음(전세권 말소), 판독 불가 아님,
         '원본이 아닌 재구성본' 안내 1줄. 확실하지 않으면(요약과 다름·못 읽은 줄) 틀린 결론 대신 '확인 필요'.
   자료는 모두 가짜(tools/fixtures/reg-rebuilt — 지어낸 주소·이름). */
const fs = require('fs'), path = require('path');
const G = require('../assets/guard-core.js'), R = require('../assets/doc-read.js');
const RD = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const T = RD('tools/fixtures/reg-rebuilt/ocr-capture.txt');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };
const run = (t, o) => { const reg = G.parseText(t, o || { weak: [], ocr: true }), sum = G.summary(reg), rep = G.regReport(sum, {}); return { reg, sum, rep, it: id => rep.items.find(i => i.id === id) }; };

/* ① 대표 제보 재현(가짜 자료) */
{ const x = run(T);
  ok('① 등기부로 인식', x.reg.ok, x.reg);
  ok('① 재구성본으로 알아봄', x.reg.rebuilt === true && x.sum.rebuilt === true && x.rep.rebuilt === true);
  ok('① 재구성본 안내 문구(원본 대조 권고)', x.rep.note.indexOf(G.REBUILT_TX) === 0 && /인터넷등기소 원본/.test(G.REBUILT_TX), x.rep.note);
  ok('① 판독 불가 아님(q.ok · unsure=false)', x.sum.q.ok && !x.sum.unsure && !/판독 불가/.test(x.rep.head), [x.reg.q.miss, x.sum.q.miss, x.rep.head]);
  ok('① 앱 쪽 번호 477·577 오독과 머리글 1/2 때문에 "빠진 쪽" 판독 불가가 되지 않음', !x.sum.q.miss.some(z => z.k === 'page'), x.sum.q.miss);
  ok('① 갑구 4번 = 공유자전원지분전부이전(줄바꿈 이어 붙임) · 2007.04.30 · 매매', x.reg.gap.some(r => r.no === '4' && r.purpose === '공유자전원지분전부이전' && r.at === '2007-04-30' && r.cause === '매매'), x.reg.gap);
  ok('① 41 → 4-1 부기(등기명의인표시변경)로 되돌림', x.reg.gap.some(r => r.no === '4-1' && /등기명의인표시변경/.test(r.purpose) && r.sub), x.reg.gap.map(r => r.no + r.purpose));
  ok('① 주소 "5층"을 순위번호로 읽지 않음', !x.reg.gap.some(r => r.no === '5'), x.reg.gap.map(r => r.no + r.purpose));
  ok('① 지금 집주인 = 나**(가린 이름 그대로) · 단독 · 2007.04부터', x.sum.owner === '나**' && !x.sum.co && x.sum.ownerAt === '2007-04-30', [x.sum.owner, x.sum.co, x.sum.ownerAt]);
  ok('① 앞 줄의 공유 법인을 집주인으로 보여 주지 않음', !/가상하나|가상두울|공동 소유/.test(x.it('own').v), x.it('own'));
  ok('① 요약(소유지분현황)과 맞춰 봄 = 일치', x.sum.ownerCheck === 'ok' && x.reg.sumOwn.rows.length === 1 && x.reg.sumOwn.rows[0].no === '4', [x.sum.ownerCheck, x.reg.sumOwn]);
  ok('① 을구 1번 전세권(깨진 줄)은 2번 말소 기록으로 지워짐 → 선순위 없음', x.sum.liens.length === 0 && x.sum.senior === 0 && x.it('lien').v === '없어요', [x.sum.liens, x.it('lien')]);
  ok('① 을구 2번 = 1번전세권설정등기말소(줄바꿈 이어 붙임)', x.reg.eul.some(r => r.no === '2' && r.purpose === '1번전세권설정등기말소' && r.rec), x.reg.eul);
  ok('① 신탁 없음(2번 신탁은 3번 줄의 2번 신탁등기말소로 지워짐 · 보존 줄에 붙은 깨진 "신탁" 글자 무시)', !x.sum.flags.trust && x.it('trust').v === '없어요', [x.sum.flags, x.it('trust')]);
  ok('① 발급일 2026/12/01 형식도 기준일로', x.reg.asof === '2026-12-01', x.reg.asof);
  ok('① 주민번호·전체 이름 없음', !/\d{6}-\d|가상하나주식회사.*소유자 나[가-힣]/.test(JSON.stringify(x.sum)));
  const ez = G.easyView(x.reg);
  ok('① 쉽게 읽는 등기부: 4번 줄을 집주인 바뀜으로 풀이', /공유자전원지분전부이전/.test(ez) && !/판독 불가/.test(ez));
}
/* ② 확실하지 않으면 '확인 필요'(틀린 집주인 단정 금지) */
{ const t = T.replace('나*“* (소유자)      1515.15     단독소유    가상시 가상구 시험로 *“*                       4', '가상하나주식회사 (공유자) 2분의 1 가상시 3\n가상두울주식회사 (공유자) 2분의 1 가상시 3');
  const x = run(t);
  ok('② 요약과 갑구가 다르면 판독 불가 + 집주인 "확인 필요"', x.sum.unsure && x.sum.ownerCheck === 'diff' && x.it('own').lv === 'n' && /확인 필요/.test(x.it('own').v), [x.sum.ownerCheck, x.it('own'), x.sum.q.miss]);
  ok('② 괜찮아요(g)로 보이지 않음', x.rep.lv !== 'g', x.rep.lv);
}
{ const t = T.replace('2번 신탁등기말소', '신탁등기');   // 2번 줄이 지워졌다는 근거가 없음 → 못 읽은 줄
  const x = run(t);
  ok('③ 못 읽은 갑구 2번 줄이 말소로 확인되지 않으면 판독 불가', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'rows' && /갑구 2번/.test(z.t)), x.sum.q.miss);
}
{ const t = T.replace('기말소         제10007호       해지', '기말소         제10007호       해지\n3    끈저당권섬정   2O2O넌3윌1일   채권최고액 금1OO,OOO,OOO원');   // 살아 있는 3번 근저당을 못 읽음
  const x = run(t);
  ok('④ 살아 있는 을구 줄을 못 읽으면 판독 불가 · 선순위 "확인 못 함"', x.sum.unsure && x.it('lien').v !== '없어요', [x.sum.q.miss, x.it('lien')]);
}
{ const t = T.replace(/^.*1\. 소유지분현황[^]*$/m, '');   // 요약 쪽이 없으면 쪽 번호 오독을 너그럽게 보지 않음
  const x = run(t);
  ok('⑤ 맨 뒤 요약이 없으면 "빠진 쪽" 경고 유지(판독 불가)', x.sum.unsure, x.sum.q.miss);
}
{ const x = run(T, { weak: [] });   // PDF 글자 층(사진 아님)이면 쪽 번호 확인은 원래대로
  ok('⑥ 사진이 아니면(ocr 표시 없음) 빠진 쪽 확인을 그대로 함', x.sum.q.miss.some(z => z.k === 'page'), x.sum.q.miss);
}
/* ⑦ 인터넷등기소 원본 모양(글자 층): 공유자전원지분전부이전 뒤의 단독 소유자가 지금 집주인 */
{ const t = ['등기사항전부증명서(말소사항 포함) - 집합건물', '열람일시 : 2026년12월20일 09시00분00초', '【 표 제 부 】 ( 1동의 건물의 표시 )', '1 2010년1월1일 가상특별시 가상구 시험동 7',
    '【 갑 구 】 ( 소유권에 관한 사항 )', '1 소유권보존 2010년1월1일 제1호 공유자 지분 2분의 1 가상셋주식회사 공유자 지분 2분의 1 가상넷주식회사',
    '2 공유자전원지분전부이전 2012년2월2일 제2호 2012년1월1일 매매 소유자 다가상 800101-*******', '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )', '기록사항 없음', '-- 이 하 여 백 --'].join('\n');
  const x = run(t, null);
  ok('⑦ 원본 모양: 지금 집주인 다*상 단독(앞 줄 공유 법인 아님) · 판독 완료', x.sum.owner === '다*상' && !x.sum.co && x.sum.q.ok && !x.reg.rebuilt, [x.sum.owner, x.sum.co, x.sum.q, x.reg.rebuilt]);
  ok('⑦ 원본은 재구성본 안내 없음', x.rep.note.indexOf(G.REBUILT_TX) < 0);
}
/* ⑧ 화면 캡처 키워 읽기(doc-read.js) — 서류는 기기 안에서만 */
{ const px = (n, rgb) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = 255; } return d; };
  ok('⑧ 밝고 고른 배경 = 캡처', R.screenLike(px(5000, [242, 243, 245])) && !R.screenLike(px(5000, [170, 160, 150])));
  const k = R.upScale(1028, 2400, true);
  ok('⑧ 휴대폰 캡처(폭 약 1000px)는 1.5~2배로 키워 읽음', k >= 1.5 && k <= 2, k);
  ok('⑧ 큰 그림·종이 사진은 키우지 않음', R.upScale(3000, 4000, true) === 1 && R.upScale(1028, 2400, false) === 1);
  ok('⑧ 키운 그림은 1200만 화소 이하', R.upScale(1300, 9000, true) * R.upScale(1300, 9000, true) * 1300 * 9000 <= 12e6 + 1);
  const DR = RD('assets/doc-read.js');
  ok('⑧ 글자 인식 전에 키우기를 거침', /recognize\(big\)/.test(DR) && /prepCanvas\(canvas\)/.test(DR));
  ok('⑧ doc-read.js 에 전송 코드 없음(fetch·XMLHttpRequest·sendBeacon)', !/\bfetch\(|XMLHttpRequest|sendBeacon/.test(DR));
}
/* ⑨ 화면 연결 */
{ const RU = RD('assets/reg-upload.js'), DA = RD('assets/doc-attach.js');
  ok('⑨ 결과 화면 맨 위에 재구성본 안내 1줄', /reg && reg\.rebuilt \? `<p class="ru-rebuilt"/.test(RU));
  ok('⑨ 첨부(내 비서)·등기부 올리기 모두 사진이면 ocr 표시 전달', /ocr: ocrN > 0/.test(DA) && /weak: ocr\.weak, ocr: true/.test(RU));
  ok('⑨ 쪽마다 있는 "등기사항전부증명서 원본발급일시"를 여러 등기부로 세지 않음', /발\\s\*급\\s\*일\\s\*시/.test(RU));
}
console.log(`재구성본 캡처 판독(가짜 자료): ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
