/* 화면 값 대조기(gap-own·gaps)가 틀린 화면을 합격시키지 않는지 — node tools/gap-own-test.js */
'use strict';
const S = require('./name-links-screen-test.js'), G = require('./gap-own.js'); let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 400)); } };
const sale = [1, 2, 3, 4, 5].map(i => [20261200 + i, 84.9, 3, 90000]), rent = [1, 2, 3, 4, 5].map(i => [20261200 + i, 84.8, 3, 60000, 0, 0]).concat([[20261203, 84.9, 3, 10000, 200, 0]]), o = G.own(sale, rent, '20261231', 80, 90), W = { bands: [Object.assign({ band: '84㎡대' }, o)] };
t('정답: 3개월 차이 3억·67%, 수익률은 월세가 적어 1년', o.g[0] === 3 && o.g[3] === 30000 && Math.round(o.g[4] * 100) === 67 && o.y[0] === 12 && Math.abs(o.y[3] - 2400 / 80000) < 1e-9, o);
const D = (a, b, c, x) => Object.assign({ gapBox: true, gapWait: false, gaps: [{ '매매-전세 차이': [a, '84㎡대 최근'], '전세가율': [b, ''], '월세 수익률': [c, ''] }] }, x), v = d => S.gaps(d, W).map(x => x[1]).join();
t('맞는 화면은 통과', v(D('3억원', '67%', '연 3%')) === '통과,통과,통과', S.gaps(D('3억원', '67%', '연 3%'), W));
t('값 하나만 달라도 그 칸은 오류', v(D('3억 100만원', '67%', '연 3%')) === '오류,통과,통과' && v(D('3억원', '66%', '연 3%')) === '통과,오류,통과' && v(D('3억원', '67%', '연 3.2%')) === '통과,통과,오류');
t('값이 있어야 하는데 비었으면 오류', v(D('', '', '')) === '오류,오류,오류');
t('칸이 안 채워졌거나 없으면 통과가 아니라 확인 안 됨', v(D('', '', '', { gapWait: true })) === '확인 안 됨,확인 안 됨,확인 안 됨' && v({ gapBox: false }) === '확인 안 됨,확인 안 됨,확인 안 됨');
t('낼 수 없는 값인데 숫자를 보이면 오류', S.gaps(D('3억원', '67%', '연 3%'), { bands: [{ band: '84㎡대', g: null, y: null }] }).every(x => x[1] === '오류'));
t('다른 면적대의 값이면 오류', S.gaps(D('3억원', '67%', '연 3%'), { bands: [Object.assign({}, W.bands[0], { band: '59㎡대' })] }).every(x => x[1] === '오류'));
console.log(`gap-own: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
