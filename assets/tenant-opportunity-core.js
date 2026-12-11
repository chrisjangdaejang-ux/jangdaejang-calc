/* 임차인 주거비/내 집 마련 기회 비교 — engine #132, 2026-12-11.
   순수 계산 모듈: 개인정보 저장/전송, 매물 확인, 대출 승인, 알림 발송을 하지 않는다.
   금액 단위 만원, 면적 전용 m², 날짜 KST YYYY-MM-DD. 공개 브리핑 자료 adapter 포함.
   초기 비교 범위(조정 가능): 면적 ±10%, 거리 1km, 금액 상단 +20%.
   더 싼 사례는 하한으로 제외하지 않는다. 실제 거래는 현재 매물이 아니다. */
(function(root){
'use strict';
const num=x=>typeof x==='number'&&Number.isFinite(x);
const pos=x=>num(x)&&x>0, nonneg=x=>num(x)&&x>=0;
const iso=x=>{const s=String(x||'');const d=/^\d{8}$/.test(s)?s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6):s;if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';const t=Date.parse(d+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d?d:'';};
const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
const round=x=>Math.round(x*100)/100;
const code=x=>/^\d{5}$/.test(String(x||''));
const name=x=>typeof x==='string'&&x.trim().length>0;
function validProfile(p){return !!(p&&p.enabled===true&&code(p.code)&&name(p.dong)&&name(p.apt)&&pos(p.area)&&nonneg(p.deposit)&&nonneg(p.monthly)&&(p.deposit>0||p.monthly>0));}
function locality(p,t,opts){
  if(p.code===t.code&&p.dong===t.dong&&p.apt===t.apt&&p.jibun&&t.jibun&&String(p.jibun)===String(t.jibun))return 'same';
  if(p.code===t.code&&p.dong===t.dong&&p.apt===t.apt&&(!p.jibun||!t.jibun))return 'name_match';
  if(nonneg(t.distanceM)&&t.distanceM<=opts.radiusM)return 'near';
  if(p.code===t.code&&p.dong===t.dong)return 'same_dong';
  return '';
}
function options(o){o=o||{};return {areaPct:pos(o.areaPct)&&o.areaPct<=.3?o.areaPct:.10,pricePct:nonneg(o.pricePct)&&o.pricePct<=.5?o.pricePct:.20,radiusM:pos(o.radiusM)&&o.radiusM<=3000?o.radiusM:1000,lookback:pos(o.lookback)&&o.lookback<=90?o.lookback:30, minMonthlySaving:nonneg(o.minMonthlySaving)?o.minMonthlySaving:5};}
/* 같은 금리 시나리오로 보증금 자본비용+월세 비교. 실제 대출 이자와는 다르다. */
function housingCost(deposit,monthly,annualPct){return nonneg(deposit)&&nonneg(monthly)&&nonneg(annualPct)&&annualPct<=30?round(monthly+deposit*annualPct/1200):null;}
function movingBenefit(current,candidate,p){
  if(!num(current)||!num(candidate)||!nonneg(p.moveCost)||!pos(p.compareMonths))return null;
  return round((current-candidate)*p.compareMonths-p.moveCost);
}
function validEvent(t,today,o){
  return t&&code(t.code)&&name(t.dong)&&name(t.apt)&&pos(t.area)&&!!iso(t.date)&&iso(t.date)<=today&&days(today,iso(t.date))<=o.lookback&&t.cancelled!==true&&(t.deal==='sale'?pos(t.price):t.deal==='rent'&&nonneg(t.deposit)&&nonneg(t.monthly)&&(t.deposit>0||t.monthly>0));
}
/* 같은 공개 행은 다음 날 다시 수집돼도 알림 한 번. 계약 식별자 없는 동일 속성 행은 구별 불가. */
function eventKey(t){return JSON.stringify([t.code,t.dong,t.jibun||'',t.apt,iso(t.date),t.area,t.floor??null,t.deal,t.deal==='sale'?t.price:t.deposit,t.deal==='rent'?t.monthly:null,t.contractType||'']);}
function evaluate(p,events,ctx){
  ctx=ctx||{};const o=options(ctx.options),today=iso(ctx.today);
  if(!validProfile(p))return {state:'profile_required',matches:[],alerts:[],missing:['사용자 동의·거주 단지·면적·현재 보증금/월세']};
  if(!today||!['normal','partial'].includes(ctx.quality)||!Array.isArray(events))return {state:'unverified',matches:[],alerts:[],missing:['최신 자료 확인']};
  const current=housingCost(p.deposit,p.monthly,p.annualPct);
  const remaining=iso(p.expiry)?days(iso(p.expiry),today):null;
  const stage=remaining===null?'unknown':remaining<0?'expired':remaining<=30?'urgent':remaining<=90?'soon':'monitor';
  const seen=new Set(Array.isArray(ctx.seen)?ctx.seen:[]),unique=new Set(),matches=[];
  for(const t of events){
    if(!validEvent(t,today,o)||Math.abs(t.area-p.area)/p.area>o.areaPct+1e-9)continue;
    const scope=locality(p,t,o);if(!scope)continue;
    const key=eventKey(t);if(unique.has(key))continue;unique.add(key);
    const x={key,scope,deal:t.deal,apt:t.apt,dong:t.dong,code:t.code,date:iso(t.date),area:t.area,floor:t.floor??null,contractType:t.contractType||'미확인',source:'국토교통부 실거래 공개 자료',available:false,newEvent:!seen.has(key)};
    if(t.deal==='sale'){
      x.price=t.price;
      if(!pos(p.buyBudget))continue;
      if(t.price>p.buyBudget*(1+o.pricePct))continue;
      x.withinPriceBudget=t.price<=p.buyBudget;
      x.fundingConfirmed=false; // 대출 적격/세금/취득비용은 공용 도구에서 별도 검증
      x.kind='purchase_reference';
    }else{
      x.deposit=t.deposit;x.monthly=t.monthly;
      const cost=housingCost(t.deposit,t.monthly,p.annualPct);
      x.monthlyCost=cost;x.monthlySaving=current!==null&&cost!==null?round(current-cost):null;
      const sameTerms=t.deposit<=p.deposit&&t.monthly<=p.monthly&&(t.deposit<p.deposit||t.monthly<p.monthly);
      const similar=current!==null&&cost!==null?cost<=current*(1+o.pricePct)+1e-9:t.deposit<=p.deposit*(1+o.pricePct)&&t.monthly<=p.monthly*(1+o.pricePct);
      if(!similar&&!sameTerms)continue;
      x.lowerTerms=sameTerms;
      x.depositDelta=t.deposit-p.deposit;
      x.rentDelta=t.monthly-p.monthly;
      x.netSaving=movingBenefit(current,cost,p);
      const confirmedNew=t.contractType==='신규';
      const better=x.monthlySaving!==null?x.monthlySaving>=o.minMonthlySaving&&x.monthlySaving>0:sameTerms;
      x.kind=!confirmedNew?'renewal_or_unknown_reference':better?'lower_cost_reference':'similar_rent_reference';
      x.earlyMoveChecks=remaining===null||remaining>0?['중도해지 또는 합의 가능 여부','보증금 반환 시점','중개보수·이사비·중복 주거비']:['보증금 반환·이사 일정'];
      // 이사 순절감이 양수라도 현재 계약/매물/안전성 검증 전 이사를 권하지 않는다.
      x.moveConfirmed=false;
    }
    matches.push(x);
  }
  const priority=x=>x.kind==='lower_cost_reference'?0:x.kind==='purchase_reference'&&x.withinPriceBudget?1:x.kind==='similar_rent_reference'?2:3;
  const rank=x=>({same:0,name_match:1,near:2,same_dong:3}[x.scope]??4);
  matches.sort((a,b)=>priority(a)-priority(b)||rank(a)-rank(b)||b.date.localeCompare(a.date)||(b.monthlySaving??0)-(a.monthlySaving??0));
  // 공개 자료가 일부뿐일 때는 확인된 사례만 전달, 0건이라는 확정 표현은 금지.
  return {state:ctx.quality==='partial'?'partial':'checked',stage,remainingDays:remaining,annualPct:nonneg(p.annualPct)?p.annualPct:null,currentMonthlyCost:current,matches,alerts:matches.filter(x=>x.newEvent),note:'확인된 계약 사례이며 지금 계약 가능한 매물인지 확인되지 않았어요. 신고 지연·자료 범위 제한으로 추가 거래가 있을 수 있어요.'};
}
/* 기존 공개 data/brief/{구}.json 구조. 호출자가 areaState/qaMode에서 품질을 확인한다.
   일일 브리핑은 목록 상한이 있어 모든 계약 감시 완료를 의미하지 않는다. */
function fromBrief(S){
  if(!S||!code(S.g)||!iso(S.date))return null;
  const list=[];
  for(const r of Array.isArray(S.rents)?S.rents:[])if(r)list.push({code:String(S.g),dong:r.d,jibun:r.j,apt:r.a,area:r.ar,date:r.dt,floor:r.f,deal:'rent',deposit:r.dep,monthly:r.mo,contractType:r.ty,cancelled:r.cancelled===true});
  for(const r of Array.isArray(S.trades)?S.trades:[])if(r)list.push({code:String(S.g),dong:r.d,jibun:r.j,apt:r.a,area:r.ar,date:r.dt,floor:r.f,deal:'sale',price:r.p,cancelled:r.cancelled===true});
  return {events:list,asOf:iso(S.date),partial:!Array.isArray(S.rents)||!Array.isArray(S.trades)||!nonneg(S.ntr)||!nonneg(S.nrent)||(S.trades||[]).length<S.ntr||(S.rents||[]).length<S.nrent};
}
const API={evaluate,fromBrief,housingCost,movingBenefit,eventKey,options,iso};
if(typeof module==='object'&&module.exports)module.exports=API;else root.JDJ_TENANT=API;
})(typeof window!=='undefined'?window:globalThis);
