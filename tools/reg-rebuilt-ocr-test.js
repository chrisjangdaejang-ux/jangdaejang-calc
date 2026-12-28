/* 재구성본(앱이 다시 그린 '등기사항 재구성') 캡처 판독 회귀 시험 — 2026-12-28 대표 제보
   증상: 캡처 6장을 올리면 '판독 불가 — 읽지 못한 곳: 을구에 적힌 줄 · 갑구 4번 줄(공유자전원지분) · 1·2·4쪽' + 지금 집주인을 앞 줄의 공유 법인으로 잘못 보여 줌(치명).
   기대: 지금 집주인 = 마지막 살아 있는 소유권 전부 이전(4 공유자전원지분전부이전 매매)의 나**(단독), 을구 살아 있는 권리 없음(전세권 말소), 판독 불가 아님,
         '원본이 아닌 재구성본' 안내 1줄. 확실하지 않으면(요약과 다름·못 읽은 줄) 틀린 결론 대신 '확인 필요'.
   자료는 모두 가짜(tools/fixtures/reg-rebuilt — 지어낸 주소·이름). */
const fs = require('fs'), path = require('path');
const G = require('../assets/guard-core.js'), R = require('../assets/doc-read.js');
const man = v => G.man(v);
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
/* ⑩ ChatGPT 독립 QA(12/28 HOLD) 반례 5건 — 가짜 자료. 소유자 요약 일치는 쪽 완전성의 증거가 아니에요(P0-1) · 보이는 이름 글자가 다르면 같은 사람이 아니에요(P0-2) */
const P4 = ['등기사항전부증명서(말소사항 포함) - 집합건물', '열람일시 : 2026년12월20일 09시00분00초',
  '1/4', '【 표 제 부 】 ( 1동의 건물의 표시 )', '1 2010년1월1일 가상특별시 가상구 시험동 7',
  '2/4', '【 갑 구 】 ( 소유권에 관한 사항 )', '1 소유권보존 2010년1월1일 제1호 소유자 가상인 800101-*******',
  '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )', '1 근저당권설정 2015년1월1일 제2호 2015년1월1일 설정계약 채권최고액 금100,000,000원 근저당권자 가상은행',
  '2 1번근저당권설정등기말소 2020년1월1일 제3호 2020년1월1일 해지',
  '3/4', '3 근저당권설정 2026년1월1일 제4호 2026년1월1일 설정계약 채권최고액 금300,000,000원 근저당권자 가상캐피탈',
  '4/4', '-- 이 하 여 백 --', '주요 등기사항 요약 (참고용)', '1. 소유지분현황 (갑구)', '가상인 (소유자) 단독소유 가상시 1',
  '2. 소유지분을 제외한 소유권에 관한 사항 (갑구)', '기록사항 없음', '3. (근)저당권 및 전세권 등 (을구)', '3 근저당권설정 채권최고액 금300,000,000원'].join('\n');
const lien = x => x.it('lien'), safe = x => !x.sum.unsure && x.rep.lv === 'g';
{ const x = run(T);   // 1) 대표 fixture
  ok('⑩-1 대표 fixture: 나** 단독 · 판독 완료 · 요약 이름 일치 · 요약 빈 칸은 빈칸(blank, 기록 없음 명시와 구분)', x.sum.owner === '나**' && !x.sum.co && x.sum.q.ok && x.sum.nameCheck === 'ok' && x.reg.sumOwn.eul.st === 'blank' && x.reg.sumOwn.gapEtc.st === 'blank', [x.sum.owner, x.sum.nameCheck, x.sum.q, x.reg.sumOwn]);
}
{ const x = run(T.replace('나*“* (소유자)', '김** (소유자)'));   // 2) 요약 이름 불일치
  ok('⑩-2 요약 이름 김** ≠ 갑구 나** → 이름 불일치 · 판독 불가 · 집주인 확인 필요', x.sum.nameCheck === 'diff' && x.sum.ownerCheck === 'diff' && x.sum.unsure && x.it('own').lv === 'n' && /확인 필요/.test(x.it('own').v), [x.sum.nameCheck, x.sum.ownerCheck, x.it('own'), x.sum.q.miss]);
  ok('⑩-2 요약 이름(김**)으로 덮지 않음 · 괜찮아요(g) 아님', x.sum.owner !== '김**' && !/김/.test(x.it('own').v) && x.rep.lv !== 'g', [x.sum.owner, x.rep.lv]);
}
{ const x = run(P4);   // 3) 정상 4쪽
  ok('⑩-3 정상 4쪽: 판독 완료 · 가*인 단독 · 요약 을구 3번과 본문 일치', x.sum.q.ok && !x.sum.unsure && x.sum.owner === '가*인' && x.sum.ownerCheck === 'ok' && x.sum.nameCheck === 'ok' && x.reg.sumOwn.eul.st === 'items', [x.sum.q, x.sum.owner, x.reg.sumOwn]);
  ok('⑩-3 정상 4쪽: 선순위 3억(1번은 2번 말소로 지워짐)', x.sum.senior === 30000 && x.sum.liens.length === 1 && lien(x).v === man(30000), [x.sum.senior, x.sum.liens, lien(x)]);
}
{ const t = P4.replace('3/4\n', '').replace(/^3 근저당권설정 2026년1월1일.*\n/m, '');   // 4) 실제 3쪽 누락(살아 있는 3억 근저당)
  const x = run(t);
  ok('⑩-4 시험 자료: 3쪽 본문·쪽 번호가 정말 빠짐', !/3\/4/.test(t) && !/2026년1월1일 제4호/.test(t));
  ok('⑩-4 3쪽 누락: 판독 불가(빠진 쪽 경고를 지우지 않음)', x.sum.unsure && !x.sum.q.ok && x.sum.q.miss.some(z => z.k === 'page'), x.sum.q.miss);
  ok('⑩-4 3쪽 누락: 요약 을구 3번이 본문에 없음을 알림', x.sum.q.miss.some(z => z.k === 'eulRows' && /을구 3번/.test(z.t)), x.sum.q.miss);
  ok('⑩-4 3쪽 누락: 선순위 "확인 못 함"(없어요·0원 아님) · 안전(g) 아님 · 큰 위험 신호 없음 문구 아님', lien(x).lv === 'n' && /확인 못 함/.test(lien(x).v) && lien(x).v !== '없어요' && x.rep.lv !== 'g' && !/큰 위험 신호는 보이지 않아요/.test(x.rep.head), [lien(x), x.rep.lv, x.rep.head]);
  ok('⑩-4 3쪽 누락: 소유자 요약은 맞아도(일치) 그것만으로 판독 완료가 되지 않음', x.sum.ownerCheck === 'ok' && x.sum.unsure);
}
{ const x = run(P4.replace('가상인 (소유자)', '김가상 (소유자)'));   // 5) 완전 4쪽 다른 이름
  ok('⑩-5 완전 4쪽, 갑구 가상인 ↔ 요약 김가상 → 불일치 · 판독 불가 · 확인 필요', x.sum.nameCheck === 'diff' && x.sum.ownerCheck === 'diff' && x.sum.unsure && x.it('own').lv === 'n' && /확인 필요/.test(x.it('own').v) && x.rep.lv !== 'g', [x.sum.nameCheck, x.it('own'), x.rep.lv]);
  ok('⑩-5 김*상으로 단정하지 않음', x.sum.owner !== '김*상' && !/김/.test(x.it('own').v), [x.sum.owner, x.it('own').v]);
}
/* ⑪ 같은 원칙의 추가 반례(가짜 자료) */
{ const x = run(T.replace('3. (근)저당권 및 전세권 등 (을구 )', '3. (근)저당권 및 전세권 등 (을구 )\n3 근저당권설정 2026년1월1일 채권최고액 금200,000,000원'));
  ok('⑪-1 재구성본: 요약 을구에 본문에 없는 근저당 → 판독 불가 · 선순위 확인 못 함 · 쪽 번호 오독 용서 안 함', x.sum.unsure && /확인 못 함/.test(lien(x).v) && x.sum.q.miss.some(z => z.k === 'page') && x.sum.q.miss.some(z => z.k === 'eulRows'), [x.sum.q.miss, lien(x)]);
}
{ const x = run(T.replace('2. 소유지분을 제외한 소유권에 관한 사항 (갑구 )', '2. 소유지분을 제외한 소유권에 관한 사항 (갑구 )\n5 가압류 2026년11월1일 청구금액 금50,000,000원'));
  ok('⑪-2 재구성본: 요약 갑구 기타에 본문에 없는 가압류 → 판독 불가 · 압류 칸 확인 못 함', x.sum.unsure && x.it('seize').lv === 'n' && x.sum.q.miss.some(z => z.k === 'gapRows'), [x.sum.q.miss, x.it('seize')]);
}
{ const x = run(T.replace('3. (근)저당권 및 전세권 등 (을구 )', '3. (근)저당권 및 전세권 등 (을구 )\n끈저닫궈 섣정 채귄최고액 금2OO,OOO,OOO원 근저당권'));
  ok('⑪-3 요약 을구 칸에 권리 글자가 보이는데 줄을 못 나누면(비교 불능) 쪽 번호 오독을 용서하지 않음', x.reg.sumOwn.eul.st === 'unk' && x.sum.unsure && x.sum.q.miss.some(z => z.k === 'page'), [x.reg.sumOwn.eul, x.sum.q.miss]);
}
{ const x = run(T.replace(/^1\s+끈사관설펑.*\n.*\n11\n/m, '').replace('2        1번전세권설정등       2014년 4월 2일        2014년 4월 2일\n기말소         제10007호       해지\n', '2        근저당권설정       2014년 4월 2일 제10007호       2014년 4월 2일 설정계약 채권최고액 금90,000,000원\n'));
  ok('⑪-4 재구성본: 본문에 살아 있는 근저당이 있는데 요약 을구가 비면 판독 불가', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'eulRows' && /본문에는 있는데/.test(z.t)), [x.reg.eul, x.sum.q.miss]);
}
{ const x = run(T.replace('소유자 나** ******-*******', '소유자 전 56554'));   // 사진 글자 인식이 가린 이름(나**)을 깨뜨림
  ok('⑪-5 갑구 이름이 깨져 비교 불능이면 요약 이름 + "요약 기준" 표시', x.sum.nameCheck === 'unk' && x.sum.owner === '나**' && x.sum.ownerBy === 'sum' && /요약 기준/.test(x.it('own').v), [x.sum.nameCheck, x.sum.owner, x.it('own').v]);
}
{ const x = run(T.replace('소유자 나** ******-*******', '소유자 나어'));   // '**'를 글자로 읽음, 첫 글자는 맞음
  ok('⑪-6 가린 글자를 잘못 읽은 이름(나어 ↔ 나**)은 일치가 아니라 비교 불능 · 요약 이름 + "요약 기준" 표시 · 판독 완료 유지', x.sum.nameCheck === 'unk' && x.sum.owner === '나**' && x.sum.ownerBy === 'sum' && /나\*\* \(요약 기준\)/.test(x.it('own').v) && x.sum.q.ok, [x.sum.nameCheck, x.sum.owner, x.it('own').v]);
  for (const nm of ['나가어', '나 어']) { const y = run(T.replace('소유자 나** ******-*******', '소유자 ' + nm)); ok(`⑪-6b 재구성본 본문에 가림 표시 없는 이름(${nm}) → 일치로 치지 않고 요약 기준`, y.sum.nameCheck === 'unk' && y.sum.owner === '나**' && /요약 기준/.test(y.it('own').v), [y.sum.nameCheck, y.it('own').v]); }
}
{ const x = run(T.replace('소유자 나** ******-*******', '소유자 다어'));
  ok('⑪-7 안 가린 쪽 첫 글자가 다르면(다어 ↔ 나**) 불일치 · 판독 불가', x.sum.nameCheck === 'diff' && x.sum.unsure, [x.sum.nameCheck, x.sum.q.miss]);
}
{ const C = G.nameCmp || null;
  ok('⑪-8 이름 비교 단위: 나**=나** · 나**≠김** · 가상인≠김가상 · 가상인=가*인 · 비교 불능(빈칸·기호)', !!C && C('나**', '나**') === 'ok' && C('나**', '김**') === 'diff' && C('가상인', '김가상') === 'diff' && C('가상인', '가*인') === 'ok' && C('', '나**') === 'unk' && C('n2#', '나**') === 'unk');
}
/* ⑫ ChatGPT 독립 재검증(12/28 15:40 KST HOLD, #924) 반례 3건 — 가짜 자료.
   원칙: 실제 쪽이 모두 들어왔다는 독립 근거(쪽 번호 오독 흔적) 없이 '빠진 쪽'을 지우지 않음 · 요약 칸 '기록사항 없음'/판독 불능/빈칸 구분 ·
   요약↔본문은 순번+권리 종류+금액 모두 대조 · 가린 이름은 보이는 앞·뒤 글자 모두 대조 */
const P4miss = P4.replace('3/4\n', '').replace(/^3 근저당권설정 2026년1월1일.*\n/m, '');
{ const t = P4miss.replace('3 근저당권설정 채권최고액 금300,000,000원', '3 끈저닫궈 섣정 채귄최고액 금3OO,OOO,OOO원');   // ①-a 요약 을구 줄 깨짐
  const x = run(t);
  ok('⑫-1a 3쪽 누락 + 요약 을구 깨짐: 요약 칸 "판독 불능"(기록 없음으로 보지 않음)', x.reg.sumOwn.eul.st === 'unk', x.reg.sumOwn.eul);
  ok('⑫-1a 3쪽 누락 + 요약 깨짐: 빠진 쪽 유지 · 판독 불가 · 선순위 확인 못 함 · 안전(g) 아님', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'page') && lien(x).v !== '없어요' && /확인 못 함/.test(lien(x).v) && x.rep.lv !== 'g' && !/큰 위험 신호는 보이지 않아요/.test(x.rep.head), [x.sum.q.miss, lien(x), x.rep.lv]);
}
{ const t = P4miss.replace('\n3 근저당권설정 채권최고액 금300,000,000원', '');   // ①-b 요약 을구 칸 빈칸(미수신)
  const x = run(t);
  ok('⑫-1b 요약 을구 칸이 빈칸이면 "기록 없음"이 아니라 빈칸(근거로 안 씀)', x.reg.sumOwn.eul.st === 'blank', x.reg.sumOwn.eul);
  ok('⑫-1b 3쪽 누락 + 요약 빈칸: 빠진 쪽 유지 · 판독 불가 · 선순위 확인 못 함', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'page') && /확인 못 함/.test(lien(x).v) && x.rep.lv !== 'g', [x.sum.q.miss, lien(x), x.rep.lv]);
}
{ const t = P4miss.replace('3 근저당권설정 채권최고액 금300,000,000원', '기록사항 없음');   // ①-c 요약이 '기록사항 없음'을 명시해도 쪽 누락은 지우지 않음(쪽 오독 흔적 없음)
  const x = run(t);
  ok('⑫-1c 요약 "기록사항 없음" 명시 = none', x.reg.sumOwn.eul.st === 'none', x.reg.sumOwn.eul);
  ok('⑫-1c 1/4·2/4·4/4만 있고 3쪽 오독 흔적 없음 → 빠진 쪽 유지(판독 불가)', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'page'), x.sum.q.miss);
}
{ const t = T.replace(/\n등기사항전부증명서 원본발급일시: 2026\/12\/01 10:00:00 +377\n/, '\n');   // ①-d 대표 모양 fixture 에서 3쪽 표시(377)를 빼면 = 3쪽 흔적 없음
  const x = run(t);
  ok('⑫-1d 시험 자료: 3쪽 표시를 정말 뺌', t !== T && !/\s377\s/.test(t));
  ok('⑫-1d 대표 모양: 3쪽 흔적이 전혀 없으면 빠진 쪽 유지(판독 불가)', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'page' && /3/.test(z.t)), x.sum.q.miss);
}
{ const t = P4.replace(/^3 근저당권설정 2026년1월1일.*$/m, '3 지상권설정 2026년1월1일 제4호 2026년1월1일 설정계약 지상권자 가상인');   // ② 요약 근저당 ↔ 본문 지상권
  const x = run(t);
  ok('⑫-2 요약 을구 3번 근저당 ↔ 본문 3번 지상권: 권리 종류 불일치 → 판독 불가 · 선순위 확인 못 함', x.sum.unsure && x.sum.q.miss.some(z => /을구 3번/.test(z.t) && /종류/.test(z.t)) && lien(x).v !== '없어요' && /확인 못 함/.test(lien(x).v), [x.sum.q.miss, lien(x)]);
}
{ const t = P4.replace('3 근저당권설정 채권최고액 금300,000,000원', '3 근저당권설정 채권최고액');   // ②-b 요약 금액 판독 불능
  const x = run(t);
  ok('⑫-2b 요약 근저당 금액을 못 읽으면(대조 불능) 판독 불가', x.sum.unsure && x.sum.q.miss.some(z => z.k === 'amt' && /을구 3번/.test(z.t)), x.sum.q.miss);
}
{ const x = run(P4.replace('3 근저당권설정 채권최고액 금300,000,000원', '3 근저당권설정 2026년1월1일 제4호'));   // ②-c 요약 양식에 금액 칸이 아예 없음(인터넷등기소 요약 일부 모양)
  ok('⑫-2c 요약에 금액 글자가 아예 없으면 금액 불능으로 치지 않음(종류·순번 일치) · 3억 그대로', x.sum.q.ok && x.sum.senior === 30000, [x.sum.q.miss, x.sum.senior]);
}
{ const x = run(P4.replace('3. (근)저당권 및 전세권 등 (을구)', '3 2번가상지분전부이전 2022년6월6일 제6060호\n3. (근)저당권 및 전세권 등 (을구)'));   // ②-d 요약 갑구 칸의 지분 이전 줄
  ok('⑫-2d 요약 갑구 칸의 바르게 읽힌 지분 이전 줄은 판독 불능이 아님', x.reg.sumOwn.gapEtc.st !== 'unk', x.reg.sumOwn.gapEtc);
}
{ const x = run(P4.replace('3. (근)저당권 및 전세권 등 (을구)', '끈저닫 섣정 2O22넌\n3. (근)저당권 및 전세권 등 (을구)'));   // ②-e 요약 갑구 칸 깨짐
  ok('⑫-2e 요약 갑구 칸에 깨진 글자 → 판독 불능 · 판독 불가', x.reg.sumOwn.gapEtc.st === 'unk' && x.sum.unsure, [x.reg.sumOwn.gapEtc, x.sum.q.miss]);
}
{ const x = run(P4.replace('가상인 (소유자)', '가*민 (소유자)'));   // ③-a 보이는 끝 글자 충돌
  ok('⑫-3a 갑구 가상인 ↔ 요약 가*민: 끝 글자 다름 → 이름 불일치 · 판독 불가 · 확인 필요', x.sum.nameCheck === 'diff' && x.sum.ownerCheck === 'diff' && x.sum.unsure && x.it('own').lv === 'n' && x.rep.lv !== 'g', [x.sum.nameCheck, x.sum.owner, x.sum.q.miss]);
}
{ const x = run(T.replace('소유자 나** ******-*******', '소유자 나가민').replace('나*“* (소유자)', '나*인 (소유자)'));   // ③-b 대표 모양
  ok('⑫-3b 대표 모양: 갑구 나가민 ↔ 요약 나*인 → 불일치 · 판독 불가(나**인으로 단정 안 함)', x.sum.nameCheck === 'diff' && x.sum.unsure && x.sum.owner !== '나**인' && x.rep.lv !== 'g', [x.sum.nameCheck, x.sum.owner, x.rep.lv]);
}
{ const C = G.nameCmp;
  ok('⑫-3c 이름 비교 단위: 가상인≠가*민 · 나가민≠나*인 · 가상인=가*인 · 나어·나**=비교 불능(가림 오독) · 가*인≠가*민 · *상인 = 비교 불능',
    C('가상인', '가*민') === 'diff' && C('나가민', '나*인') === 'diff' && C('가상인', '가*인') === 'ok' && C('나어', '나**') === 'unk' && C('나**', '나어') === 'unk' && C('나인', '나*인') === 'unk' && C('나가민', '나**') === 'ok' && C('나어', '나*') === 'ok' && C('가상인', '가**인') === 'ok' && C('다어', '나**') === 'diff' && C('가*인', '가**민') === 'diff' && C('가상인', '*상인') === 'unk',
    [C('가상인', '가*민'), C('나가민', '나*인'), C('가상인', '가*인'), C('나어', '나**'), C('가*인', '가**민'), C('가상인', '*상인')]);
}
console.log(`재구성본 캡처 판독(가짜 자료): ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
