/* #258 Claude 교차 검토 — 견적 모듈(tools/kcp-next-quote.js) 경계값·가격표 대조 시험. 실행: node tools/kcp-next-quote-boundary-test.js
   ① 500만 원 보류 경계(정확히 500만·4,999,999·5,000,001, VAT 포함/제외 경계) — 가격 인하·분할 없이 '보류'로만(대표 12/9 14:59 4번)
   ② 가격표(assets/ad-prices.js·assets/products.js)와 서버 표(tools/agent-backend.gs AGENT_PRICE·BRIEF_TIERS)를 전 조합으로 대조
   ③ 기간(주 단위 7·14·28·56·84일, 30일 단가 7·14·30·60·90일, 제휴 30·90일, 브리핑 30일)·할인 하나만·잘못된 입력 거절
   ④ paymentAllowed 는 어떤 입력에도 false */
'use strict';
const fs = require('fs'), path = require('path');
const { quote, LIMIT, amountHold } = require('./kcp-next-quote.js');
const ad = require('../assets/ad-prices.js'), products = require('../assets/products.js');
const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
let pass = 0, fail = 0;
const check = (m, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };

/* ① 500만 원 경계 */
check('LIMIT = 5,000,000', LIMIT === 5000000);
check('정확히 500만 원 = 보류', amountHold(5000000) === true);
check('4,999,999원 = 보류 아님', amountHold(4999999) === false);
check('5,000,001원 = 보류', amountHold(5000001) === true);
check('소수·글자는 보류 판단 안 함', amountHold(5000000.5) === false && amountHold('5000000') === false);
/* VAT 포함 경계: 공급가 4,545,454 → 4,999,999(보류 아님) · 4,545,455 → 5,000,001(보류) — 공급가는 500만 미만이어도 VAT 포함이면 보류 */
check('공급가 4,545,454 → VAT 포함 4,999,999 → 보류 아님', ad.withVat(4545454) === 4999999 && !amountHold(ad.withVat(4545454)));
check('공급가 4,545,455 → VAT 포함 5,000,001 → 보류(공급가 기준이면 통과했을 값)', ad.withVat(4545455) === 5000001 && amountHold(ad.withVat(4545455)));
check('공급가 정확히 500만 → VAT 포함 550만 → 보류', amountHold(ad.withVat(5000000)));
/* 실제 상품: 창립 패키지 30일 440만(보류 아님) · 60일 836만·90일 1,188만(보류, 금액 그대로) */
const p30 = quote({ id: 'pkg_found', days: 30, tier: 0 }), p60 = quote({ id: 'pkg_found', days: 60, tier: 0 }), p90 = quote({ id: 'pkg_found', days: 90, tier: 0 });
check('창립 패키지 30일 4,400,000 보류 아님', p30 && p30.gross === 4400000 && !p30.amountHold && p30.status === 'quote_only', p30);
check('창립 패키지 60일 8,360,000 보류(가격 인하 없음)', p60 && p60.gross === 8360000 && p60.net === 7600000 && p60.amountHold && p60.status === 'review_hold', p60);
check('창립 패키지 90일 11,880,000 보류(가격 인하 없음)', p90 && p90.gross === 11880000 && p90.amountHold, p90);
check('보류 견적에 분할·할인 제안 필드 없음', p90 && !('split' in p90) && !('installments' in p90) && !('discounted' in p90) && p90.conditions.includes('kcp_amount_limit_review'), p90);

/* ② 전 조합 대조 + ④ paymentAllowed */
const AGENT_SRV = Function('return ' + (/const AGENT_PRICE = (\{[^\n]+\});/.exec(GS) || [])[1])();
const BRIEF_SRV = {}; for (const m of GS.matchAll(/\{ id: '(brief[a-z_]*)',\s+label: '[^']+',\s+name: [^,]+,\s+amount: (\d+),/g)) BRIEF_SRV[m[1]] = +m[2];
check('서버 브리핑 요금 4종 읽음', Object.keys(BRIEF_SRV).length === 4, BRIEF_SRV);
const DAYS = [0, 1, 6, 7, 13, 14, 27, 28, 29, 30, 31, 55, 56, 57, 59, 60, 61, 83, 84, 85, 89, 90, 91, 120, 365];
const DISC = [undefined, [], ['period'], ['launch'], ['found'], ['first'], ['period', 'launch'], ['period', 'period'], [''], ['vip']];
let total = 0, ok = 0, allowedTrue = 0, holds = 0;
const expectNet = (id, days, tier, ds) => {
  const p = ad.PRICES[id], d = ds && ds[0];
  if (!p || !ad.checkOrder({ prod: id, days, discounts: ds || [] }).ok || (ds && (ds.length > 1 || ds.some(x => !ad.DISCOUNTS.includes(x))))) return null;   // 빈 할인('')도 거절(모듈이 checkOrder 보다 엄격 — 의도)
  if (id === 'agent') { const t = p.plans.find(x => x.id === tier); if (!t || (d && !['found', 'period'].includes(d)) || (d && days !== 90)) return null; return days === 30 ? t.month : d === 'found' ? t.found90 : t.d90; }
  if (p.weeks) { if (tier !== undefined || (d && !['period', 'launch'].includes(d)) || (d === 'period' && ![56, 84].includes(days)) || (d === 'launch' && id !== 'bunyang')) return null; return d === 'launch' ? ad.launchWeeks(p, days / 7) : ad.weeksPrice(p, days / 7); }
  if (p.tiers) { if (!Number.isInteger(tier) || !p.tiers[tier] || (d && !['period', 'launch'].includes(d)) || (d === 'period' && ![60, 90].includes(days)) || (d === 'launch' && !(p.launch > 0))) return null;
    const pid = ad.PERIODS.find(x => x.days === days).id, a = d === 'launch' ? ad.launchPeriod(p.launch, pid) : ad.periodPrice(p.tiers[tier].month, pid); return a && a.total; }
  return null;
};
for (const id of Object.keys(ad.PRICES)) {
  const p = ad.PRICES[id]; if (!p || typeof p !== 'object' || !(p.weeks || p.tiers || p.plans)) continue;
  const tiers = p.plans ? p.plans.map(x => x.id).concat(['gold', 0]) : p.tiers ? p.tiers.map((_, i) => i).concat([-1, p.tiers.length, 1.5, '0', undefined]) : [undefined, 0];
  for (const days of DAYS) for (const tier of tiers) for (const ds of DISC) {
    total++;
    const q = quote({ id, days, ...(tier === undefined ? {} : { tier }), ...(ds === undefined ? {} : { discounts: ds }) }), net = expectNet(id, days, tier, ds);
    if (q && q.paymentAllowed !== false) allowedTrue++;
    if (q && q.amountHold) holds++;
    const good = net == null ? q === null : (q && q.net === net && q.gross === ad.withVat(net) && Number.isSafeInteger(q.gross) && q.days <= 90 && q.amountHold === (q.gross >= 5000000));
    if (good) ok++; else if (fail < 30) check(`대조 ${id} ${days}일 tier=${JSON.stringify(tier)} ${JSON.stringify(ds)}`, false, { q, net });
    if (q && p.weeks) check(`주 단위 기간 ${id} ${days}`, [7, 14, 28, 56, 84].includes(days));
    if (q && p.tiers) check(`30일 단가 기간 ${id} ${days}`, [7, 14, 30, 60, 90].includes(days));
    if (q && id === 'agent') check(`제휴 기간 ${days}`, [30, 90].includes(days));
  }
}
check(`광고·제휴 전 조합 ${total}건 가격표와 일치`, ok === total, { ok, total });
check('어떤 견적도 paymentAllowed=true 아님', allowedTrue === 0);
check('조합 안에 보류 견적이 실제로 있음', holds > 0, holds);
/* 제휴 요금 = 서버 AGENT_PRICE(공급가) */
const PLAN_KO = { member: '소속 상담', basic: '기본', premium: '프리미엄' };
for (const t of ad.PRICES.agent.plans) {
  const s = AGENT_SRV[PLAN_KO[t.id]];
  check(`제휴 ${t.id} 30일 = 서버`, quote({ id: 'agent', days: 30, tier: t.id }).net === s.d30);
  check(`제휴 ${t.id} 90일 = 서버`, quote({ id: 'agent', days: 90, tier: t.id }).net === s.d90);
  check(`제휴 ${t.id} 창립 90일 = 서버`, quote({ id: 'agent', days: 90, tier: t.id, discounts: ['found'] }).net === s.found90);
  check(`제휴 ${t.id} 90일 = 30일×3×90%`, s.d90 === Math.round(s.d30 * 3 * 0.9) && s.found90 === Math.round(s.d30 * 3 * 0.7));
}
/* 브리핑 = 화면 상품표 = 서버 BRIEF_TIERS(VAT 포함 소비자가), 30일만 */
for (const id of ['brief', 'brief_plus', 'brief_pro', 'brief_pro_plus']) {
  const q = quote({ id, days: 30 });
  check(`브리핑 ${id} = 상품표 = 서버`, q && q.gross === products.get(id).amount && q.gross === BRIEF_SRV[id] && q.net === null, { q, srv: BRIEF_SRV[id] });
  for (const d of [7, 14, 28, 29, 31, 60, 84, 90]) check(`브리핑 ${id} ${d}일 거절`, quote({ id, days: d }) === null);
  check(`브리핑 ${id} 할인 거절`, quote({ id, days: 30, discounts: ['period'] }) === null);
}
/* ③ 잘못된 입력 */
for (const bad of [null, undefined, {}, { id: 'native' }, { id: 'native', days: '30', tier: 0 }, { id: 'native', days: -30, tier: 0 }, { id: 'native', days: 30, tier: 0, discounts: 'period' },
  { id: 'native', days: 30, tier: 0, discounts: [null] }, { id: 'native', days: 1e21, tier: 0 }, { id: 'native', days: NaN, tier: 0 }, { id: 'period', days: 30 }, { id: 'roundTo', days: 30 }, { id: 'multiWeeks', days: 28 },
  { id: '__proto__', days: 30 }, { id: 'toString', days: 30 }, { id: 'bunyang_report', days: 30 }, { id: 'bunyang_more', days: 7 }, { id: 'single', days: 30 }, { id: 'heart', days: 30 }])
  check('잘못된 입력 거절 ' + JSON.stringify(bad), quote(bad) === null);
/* 소수 없음: 모든 금액 원 단위 정수 */
check('VAT 계산 반올림: 공급가 1,000원 → 1,100원 · 333원 → 366원', ad.withVat(1000) === 1100 && ad.withVat(333) === 366);

console.log(`견적 모듈 경계·대조 시험: ${pass} 통과 · ${fail} 실패 (전 조합 ${total}건)`);
if (fail) process.exit(1);
