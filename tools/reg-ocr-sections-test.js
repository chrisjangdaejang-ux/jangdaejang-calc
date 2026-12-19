/* 12/19 대표 휴대폰 '등기부 모양을 찾지 못했어요' — 한글 PDF로 인쇄한 등기부(글자 없음)를 기기 안 OCR 로 읽으면
   【 】 괄호가 「·[·( 로 바뀌어 갑구·을구를 못 찾거나 근저당이 갑구로 섞였어요. 가상의 이름·주소로만 시험. */
const G = require('../assets/guard-core.js');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('실패:', n); } };
const P1 = '등기사항전부증명서(말소사항 포함) - 집합건물 - 【 표 제 부 】 ( 1동의 건물의 표시 ) 1 2011년3월3일 ';
const GAP = (b1, b2) => `${b1} 갑 구 ${b2} ( 소유권에 관한 사항 ) 순위번호 등기목적 접 수 등기원인 1 소유권보존 2011년3월3일 제13279호 소유자 홍길동 서울특별시 가나구 `;
const EUL = (b1, b2) => `${b1} 을 구 ${b2} ( 소유권 이외의 권리에 관한 사항 ) 순위번호 등기목적 접 수 등기원인 권리자 및 기타사항 1 근저당권설정 2011년3월3일 2010년11월19일 설정계약 채권최고액 금240,000,000원 채무자 홍길동 근저당권자 가나은행 열람일시 : 2026년12월19일 17시12분37초`;
[['【', '】'], ['「', '】'], ['[', ']'], ['(', ')'], ['ㄷ', ''], ['', '']].forEach(([a, b]) => [['【', '】'], ['「', '】'], ['[', ']'], ['', '']].forEach(([c, d]) => {
  const r = G.parseText(P1 + GAP(a, b) + EUL(c, d)), S = r.ok && G.parseReg(r);
  const tag = `갑구 '${a}${b}' 을구 '${c}${d}'`;
  ok(tag + ' 인식', r.ok);
  ok(tag + ' 갑구 1줄(소유권보존)', r.gap.length === 1 && r.gap[0].purpose === '소유권보존');
  ok(tag + ' 을구 근저당 2.4억', r.eul.length === 1 && r.eul[0].amount === '240,000,000');
  ok(tag + ' 선순위 2.4억', S && S.senior === 24000);
}));
ok('등기부 아닌 글은 여전히 거절', !G.parseText('아무 문서 소유권에 관한 사항 없음').ok);
console.log(`reg-ocr-sections: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
{ const r = G.parseText(P1 + ' 순위번호 등기목적 1 소유권보존 2011년3월3일 제13279호 소유자 홍길동 ' + EUL('「', '】')); ok('갑구 제목을 통째로 못 읽어도 첫 소유권 줄부터', r.ok && r.gap.length === 1 && r.eul.length === 1); console.log(`reg-ocr-sections(+제목 없음): ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1; }
