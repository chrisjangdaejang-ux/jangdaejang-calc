/* 12/18 03:08 실제 AI 시험(광주 북구 전세 비교): 비서가 앞 답에서 보여 준 단지 이름을 '두 단지도요?'에서 다시 부르면 danji_find 가 '지어낸 이름'으로 막혀 되물음(ask_user).
   비서가 이미 보여 준 이름(앞 비서 답 최근 3개)은 통과, 아무도 말하지 않은 이름은 계속 막음. 실행: node tools/asst-ground-botname-test.js */
'use strict';
const path = require('path'); const H = require(path.join(__dirname, '../assets/assistant-hybrid.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, JSON.stringify(i || '')); } };
const bot = ['전세 비교 후보로 광주 북구 아파트 전용 84㎡대를 찾았어요. - 동림동 운암산코오롱하늘채: 전용 84.7㎡, 전세 중간값 2억 5천만 원 / - 용두동 첨단진아리채: 전용 84.9㎡'];
const q = ['전세 비교요?', '매매 실거래도요?', '두 단지도요?'];
let g = H.groundArgs('danji_find', { name: '운암산코오롱하늘채' }, q, [], { bot });
check('앞 비서 답에 있던 단지 이름 → 통과', g && !g.miss.length && g.args.name === '운암산코오롱하늘채', g);
g = H.groundArgs('danji_find', { name: '운암산코오롱하늘채 동림동' }, q, [], { bot });
check('동 이름을 붙여 불러도 → 통과(이름 그대로 또는 동 뗀 이름)', g && !g.miss.length && /운암산코오롱하늘채/.test(g.args.name), g);
g = H.groundArgs('danji_find', { name: '각화센트럴파크' }, q, [], { bot });
check('비서도 사용자도 말하지 않은 이름 → 계속 막음', g && g.miss.indexOf('name') >= 0, g);
g = H.groundArgs('danji_find', { name: '운암산코오롱하늘채' }, q, [], {});
check('앞 비서 답이 없으면 → 막음(지금과 같음)', g && g.miss.indexOf('name') >= 0, g);
g = H.groundArgs('danji_find', { name: '하늘' }, q, [], { bot: ['하늘이 맑아요'] });
check('두 글자 이름은 앞 답 근거로 통과시키지 않음', g && g.miss.indexOf('name') >= 0, g);
console.log(`asst-ground-botname: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
