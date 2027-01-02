/* 네 상태 공통 부품(assets/load-state.js) — 실행: node tools/load-state-test.js
   자료 1~3개의 모든 상태 조합에서 '정말 없음'은 모두 받았고(ok) 결과가 0일 때만 나오는지 전부 세어 봄 */
'use strict';
const S = require('../assets/load-state.js'); let n = 0, bad = 0; const st = ['ok', 'wait', 'err', 'late', 'bad', undefined, '이상한 값'];
const go = a => { n++; const k = S.judge(a.map(x => ({ st: x })), 0), all = a.length > 0 && a.every(x => x === 'ok'); if ((k === 'none') !== all || !S.KINDS.includes(k)) { bad++; console.log('  실패', a, k); } if (S.judge(a.map(x => ({ st: x })), 3) !== '') { bad++; console.log('  실패: 결과가 있는데 상태 안내', a); } };
go([]); for (const a of st) { go([a]); for (const b of st) { go([a, b]); for (const c of st) go([a, b, c]); } }
const ck = (t, ok) => { n++; if (!ok) { bad++; console.log('  실패 ' + t); } };
ck('못 불러옴·계산 못 함에는 다시 불러오기', ['fail', 'calc'].every(k => /jst-re/.test(S.html(k)) && /없다는 뜻이 아니에요/.test(S.html(k)))); ck('없음·불러오는 중에는 없음', ['none', 'load'].every(k => !/jst-re/.test(S.html(k)))); ck('모르는 상태는 못 불러옴으로', /data-state="fail"/.test(S.html('??'))); ck('글자 안전', !/<img/.test(S.html('fail', { t: '<img src=x>' })));
console.log(`load-state: ${n - bad} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
