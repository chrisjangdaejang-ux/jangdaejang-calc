/* 매도가별 양도세 표는 양도세·매도 정산 결과에만(운영 v2 12/26 구미 '취득세까지 포함하면?' — 부대비용 closing_costs 의 집 수 경우별 cases 를 매도가 표로 읽어 '0만 원 (산 값의 undefined배)') */
const V = require('../assets/asst-view.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
let msg = { hy: { t: '취득세는 79만 원이에요.' } };
V.v1extras(msg, [{ tool: 'closing_costs', r: { ok: true, value: { cases: [{ own: 'none', acq_total: 790000 }, { own: 'one', acq_total: 790000 }, { own: 'multi', acq_total: 6050000 }] } } }], '취득세까지 포함하면?');
t(!msg.hy.tbl, '부대비용 집 수 경우별 결과로는 매도가 표를 만들지 않음', msg.hy.tbl);
msg = { hy: { t: '양도세 경우별이에요.' } };
V.v1extras(msg, [{ tool: 'transfer_tax', r: { ok: true, value: { acqp: 20000, cases: [{ salep: 24000, times: 1.2, gain: 4000, tax: 300 }, { salep: 30000, times: 1.5, gain: 10000, tax: 1200 }] } } }], '나중에 팔면 양도세는?');
t(msg.hy.tbl && /예상 매도가별 양도세 어림/.test(msg.hy.tbl.cap) && msg.hy.tbl.rows.length === 2 && !/undefined/.test(JSON.stringify(msg.hy.tbl)), '양도세 경우별은 매도가 표', msg.hy.tbl);
console.log(`v2-sale-tbl: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
