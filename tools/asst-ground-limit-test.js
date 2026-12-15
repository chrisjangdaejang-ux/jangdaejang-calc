/* 12/15 회귀 재생 S002: villa_gap {limit:10} 이 '지어낸 숫자'로 막혀 ask_user — 결과 개수 인자는 통과, 면적 같은 사용자 사실은 계속 확인 */
const path = require('path'); const H = require(path.join(__dirname, '../assets/assistant-hybrid.js'));
let pass = 0, fail = 0; const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, JSON.stringify(i || '')); } };
const q = ['광진구 자양동 빌라 중에 같은 건물에서 매매랑 전세가 둘 다 거래된 사례 있어?'];
const g1 = H.groundArgs('villa_gap', { region: '광진구', dong: '자양동', limit: 10 }, q, [], {});
check('limit 10 은 통과(되묻지 않음)', g1 && !g1.miss.length && g1.args.limit === 10, g1);
const g2 = H.groundArgs('villa_gap', { region: '광진구', dong: '자양동', area: 50 }, q, [], {});
check('말하지 않은 면적 50 은 여전히 막음', g2 && g2.miss.indexOf('area') >= 0, g2);
console.log(`asst-ground-limit: ${pass} 통과 · ${fail} 실패`); if (fail) process.exitCode = 1;
