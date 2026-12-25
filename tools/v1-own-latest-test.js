/* 집 수(own)는 가장 최근 말 기준(12/26 운영 24턴 시험): node tools/v1-own-latest-test.js */
'use strict';
const HB = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const ut = ['대출 한도는? 연봉 7천', '그거 사면 취득세는? 지금 집 한 채 있어', '6억 아파트 생애최초로 사면 취득세는?'];
const g = HB._groundArgs('loan_limit', { price: 60000, income: 7000, own: 'one' }, ut, [], { today: '2026-12-26', utexts: ut });
t(g.args.own === 'first' && !g.miss.length, "앞 '집 한 채' 보다 최근 '생애최초' — loan_limit own first", g);
const ut2 = ['대출 한도는?', '6억 아파트 생애최초로 사면?', '그런데 사실 집 한 채 있어'];
const g2 = HB._groundArgs('loan_limit', { price: 60000, income: 7000, own: 'first' }, [ut2[0], ut2[1], ut2[2]], [], { today: '2026-12-26', utexts: [ut2[0], ut2[1], ut2[2]] });
t(g2.args.own === 'one', "최근 말이 '집 한 채'면 1주택", g2);
console.log(`v1-own-latest: ${ok} ok, ${bad} fail`);
if (bad) process.exit(1);
