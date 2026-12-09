/* #258: offline quote prototype. Never creates or authorizes payments.
 * Gross >= 5M held pending KCP confirmation. Never split payments to evade limits.
 * Eligibility, inventory, contracts and payment authorization must be verified server-side.
 */
'use strict';
const ad = require('../assets/ad-prices.js');
const products = require('../assets/products.js');
const LIMIT = 5000000;
const BRIEF = ['brief','brief_plus','brief_pro','brief_pro_plus'];
const int = n => Number.isSafeInteger(n) && n > 0;
/* Claude 교차 검토(#258): 500만 원 보류는 VAT 포함 결제 금액(gross) 기준, 경계값 포함(>=). 가격 인하·분할 없이 '보류'로만 분류 */
const amountHold = g => Number.isSafeInteger(g) && g >= LIMIT;
function quote(q) {
  if (!q || !int(q.days) || q.days > 90 || typeof q.id !== 'string' || (q.discounts !== undefined && !Array.isArray(q.discounts))) return null;
  const ds = q.discounts || [], d = ds[0], id = q.id;
  if (ds.length > 1 || ds.some(x => !ad.DISCOUNTS.includes(x))) return null;
  let net, gross, conditions = [];
  if (BRIEF.includes(id)) {
    if (q.days !== 30 || ds.length || q.tier !== undefined) return null;
    const p = products.get(id);
    if (!p || p.group !== 'brief' || !int(p.amount)) return null;
    gross = p.amount; net = null;
    if (id === 'brief_pro' || id === 'brief_pro_plus') conditions.push('broker_verification');
  } else {
    if (!Object.prototype.hasOwnProperty.call(ad.PRICES,id)) return null;
    const p = ad.PRICES[id];
    if (!ad.checkOrder({prod:id,days:q.days,discounts:ds}).ok) return null;
    if (id === 'agent') {
      const t = p.plans.find(x => x.id === q.tier);
      if (!t || (d && !['found','period'].includes(d)) || (d && q.days !== 90)) return null;
      net = q.days === 30 ? t.month : d === 'found' ? t.found90 : t.d90;
      conditions.push('broker_verification');
      if (d === 'found') conditions.push('founding_eligibility');
    } else if (p.weeks) {
      if (q.tier !== undefined || (d && !['period','launch'].includes(d))) return null;
      if (d === 'period' && ![56,84].includes(q.days)) return null;
      if (d === 'launch' && id !== 'bunyang') return null;
      net = d === 'launch' ? ad.launchWeeks(p,q.days/7) : ad.weeksPrice(p,q.days/7);
      if (d === 'launch') conditions.push('founding_eligibility');
    } else if (p.tiers) {
      if (!Number.isInteger(q.tier) || q.tier < 0 || q.tier >= p.tiers.length) return null;
      const t = p.tiers[q.tier], pid = ad.PERIODS.find(x=>x.days===q.days).id;
      if (d && !['period','launch'].includes(d)) return null;
      if (d === 'period' && ![60,90].includes(q.days)) return null;
      if (d === 'launch' && !int(p.launch)) return null;
      const a = d === 'launch' ? ad.launchPeriod(p.launch,pid) : ad.periodPrice(t.month,pid);
      net = a && a.total;
      if (d === 'launch') conditions.push('founding_eligibility');
    } else return null;
    if (!int(net)) return null;
    gross = ad.withVat(net);
    if (p.soon) conditions.push('not_on_sale');
    if (id !== 'agent') conditions.push('inventory_and_contract_verification');
  }
  if (!int(gross)) return null;
  const hold = amountHold(gross);
  if (hold) conditions.push('kcp_amount_limit_review');
  return {id,days:q.days,net,gross,conditions,amountHold:hold,paymentAllowed:false,status:hold?'review_hold':'quote_only'};
}
module.exports = {quote,LIMIT,amountHold};
