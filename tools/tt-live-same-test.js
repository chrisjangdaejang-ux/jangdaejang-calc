/* 양도세 거주 기간 되묻기(12/26 운영 v2 '창원 성산구 아파트 6억에 양도세 얼마야? 2019년에 3억에 샀고 1주택이야'):
   살았든 안 살았든 세금이 같으면(살 때 조정대상지역 아님 → 2년 보유 비과세) 되묻지 않고 바로 답 · 다르면(살 때 조정대상지역) 지금처럼 되묻고 두 값을 이유로 */
'use strict';
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), ADJ = require('../tax/adjusted-areas.js');
const E = { T, ADJ, today: '2026-12-26' };
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const r1 = AT.TOOLS.transfer_tax.run({ acq: '2019-05', acqp: 30000, salep: 60000, hh: 1, exp: 0, code: '48123', gu: '성산구' }, E);
t(r1 && r1.ok && /상관없이 결과가 같아요/.test((r1.assume || []).join(' ')), '창원 성산구(2019 취득 — 조정 전) 1주택 6억 → 거주 여부와 무관 · 바로 답', r1);
const r2 = AT.TOOLS.transfer_tax.run({ acq: '2018-05', acqp: 80000, salep: 110000, hh: 1, exp: 0, code: '11680', gu: '강남구' }, E);
t(r2 && !r2.ok && r2.why === 'need' && /사셨으면 양도세/.test((r2.ask && r2.ask.why) || ''), '강남구(2018 취득 — 조정대상지역) 11억 → 거주에 따라 달라 되물음(두 값 이유)', r2);
const r3 = AT.TOOLS.transfer_tax.run({ acq: '2019', acqp: 30000, salep: 60000, hh: 1, gu: '성산구', code: '48123' }, E);   // 운영 v2 실제 인자(필요경비 말 없음·산 해만)
t(r3 && r3.ok && r3.value.total === 0 && /필요경비와 상관없이/.test((r3.assume || []).join(' ')), '필요경비를 말하지 않아도 비과세면 바로 0원(거주·필요경비 되묻기 없음)', r3);
console.log(`tt-live-same: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
