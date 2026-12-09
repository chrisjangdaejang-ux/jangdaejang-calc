/* 집예보 광고 단가 — 한 곳(/ad/ 상품 카드·단가표·위치 안내·문의 폼, /ad/plan/ 광고 설계 도우미, /agent/ 제휴 요금이 같이 읽음).
   하루 단위 판매는 없고 7일(1주)부터예요. 모든 금액은 원 단위 숫자, VAT 별도.
   ★ 결제 대행사(PG) 심사 기준(#86, 대표 승인 2026-12-01): 파는 모든 기간 상품은 한 번에 최대 90일까지예요.
     6개월·1년 기간권, 장기 선결제, 3회 이용권처럼 90일을 넘는 상품·연장 우회는 팔지 않아요. 자동 결제(정기 결제)도 없어요 — 끝나면 이용자가 직접 다시 사요.
     90일은 달력 3개월(91~92일)과 달라요. 12주 = 84일이에요. */
/* PRICE-CORE:START ─────────────────────────────────────────────
   ★ 단가·할인·집행 기준은 아래 PRICES 한 곳에서만 고치면 페이지 전체(상품 카드·단가표·기간 선택·패키지·집행 가이드)에 반영돼요.
     모든 금액은 원 단위 숫자, VAT 별도. (tools/ad-test.js · tools/kcp-90days-test.js 가 이 구간을 떼어 계산을 검증해요)
     weeks : 주 단위 상품 금액 {주 수: 금액}            — 분양 단지 광고·상단 배너·브리핑 지면. 8주·12주는 multiWeeks 할인
     tiers : 월 단가 상품 [{label, month}]               — 기간표(period)를 따라 7일·14일·30일·60일·90일 금액 계산
     text  : 금액 대신 그대로 보여 줄 문구(고정 요금)    — 지역 제휴 중개사
     비어 있으면 '준비 중 · 판매 전'으로 보여요(카드사 심사: '가격 문의' 표시 금지).
   ───────────────────────────────────────────────────────────── */
const MAX_DAYS = 90;   // 한 번에 살 수 있는 가장 긴 이용 기간(일) — 결제 대행사 심사 기준
const PRICES = {
  bunyang:      { weeks: { 1: 300000, 2: 500000, 4: 900000 }, launchOff: 50 },   // 분양 단지 광고(목록 상단 카드·추천 현장) · launchOff = 창립 광고주 할인(%) — 8주·12주는 multiWeeks
  /* 분양 프리미엄 — tiers[].month = 정가(30일), launch = 창립 광고주 런칭가(30일).
     정가에는 기간표(period) 할인, 런칭가에는 기간 할인을 더하지 않아요(할인은 하나만) */
  bunyang_pin:    { tiers: [{ label: '시·군·구 1곳', month: 1500000 }], launch: 490000 },                     // 지도 프리미엄 마커
  bunyang_alert:  { tiers: [{ label: '시·군·구 1곳 · 사이트 알림', month: 600000 }], launch: 190000, per: { label: '카카오톡 1건(준비 중)', list: 300, launch: 150 } },
  bunyang_lead:   { tiers: [{ label: '30일 정액(건수 제한 없음)', month: 1500000 }], launch: 490000, per: { label: '상담 신청 1건', list: 50000, launch: 20000 } },
  bunyang_report: { once: { label: '현장 1곳 · 1회', list: 990000, launch: 290000 } },
  pkg_found:      { tiers: [{ label: '', month: 4000000 }], launch: 1290000 },                                 // 창립 광고주 분양 패키지(마커+상단 카드+상담 정액+리포트)
  bunyang_more: { perWeek: 200000 },                                         // 분양 광고 노출 화면 확장(청약·내 집 마련·갈아타기) — 준비 중, 1주당 추가
  /* 지역 제휴 중개사(agent/ 페이지와 같게): 30일·90일 이용권, 90일은 30일 × 3에서 10% 할인.
     창립 제휴(선착순 100곳)는 처음 90일만 30일 × 3에서 30% 할인 — 90일 10% 할인과 겹치지 않아요 */
  agent:        { plans: [{ id: 'member', label: '소속 상담', month: 19000, d90: 51300, found90: 39900 }, { id: 'basic', label: '기본', month: 29000, d90: 78300, found90: 60900 }, { id: 'premium', label: '프리미엄', month: 49000, d90: 132300, found90: 102900 }],
                  text: '30일 기본 29,000원 · 프리미엄 49,000원 (90일 10% 할인)', note: '90일 78,300원 · 132,300원 · 소속 공인중개사 상담 전용 30일 19,000원(90일 51,300원) · 창립 제휴는 처음 90일 30% 할인 · 자동 결제 없음' },
  agent_top:    { soon: true, tiers: [{ label: '1등급 구', month: 150000 }, { label: '2등급 구', month: 90000 }, { label: '3등급 구', month: 50000 }] },   // 시·군·구 우선 노출 — 준비 중
  native:       { tiers: [{ label: '전국', month: 500000 }, { label: '시·도', month: 300000 }, { label: '시·군·구', month: 150000 }] },  // 결과 하단 카드 — 바로 가능(광고 칸 assets/ad-slot.js, 지역 칸 region)
  jeonse:       { tiers: [{ label: '전국 단독', month: 800000 }], note: '업종당 1구좌' },   // 체크리스트 스폰서(업종당 1구좌) — 바로 가능
  pkg_bunyang:  { weeks: { 4: 1500000 } },                    // 패키지: 분양 집중(4주 묶음만)
  pkg_local:    { tiers: [{ label: '', month: 200000 }] },     // 패키지: 지역 밀착
  pkg_jeonse:   { tiers: [{ label: '', month: 1100000 }] },    // 패키지: 전월세 안심
  period:       { w1: 30, w2: 55, m2: 5, m3: 10 },            // 7일·14일 = 30일 단가의 %, 60일·90일 = 할인 % (60일 = 30일 × 2 × 95%, 90일 = 30일 × 3 × 90%)
  roundTo:      1000,                                          // 계산 금액은 천 원 단위 반올림
  surcharge:    { region: 0, near: 20, service: 10, kind: 10 },  // 타겟팅 할증(%) — region 0 = 없음(지역 상품을 따로 둠)
  brief_ad:     { text: '1주(7일) 25만 원 · 4주 80만 원', note: '구독자 1,000명까지 기준 · 1주(7일) 단위', weeks: { 1: 250000, 4: 800000 } },
  /* 광고 칸(assets/ad-slot.js, docs/ad_slots.md) 상단 배너 — 1주부터(하루 단위 없음). 대표 승인 2026-11-21 */
  home_top:     { weeks: { 1: 500000, 4: 1500000 } },          // 홈 상단 배너(가장 비싼 자리)
  cat_top:      { weeks: { 1: 250000, 4: 800000 } },           // 카테고리 상단 배너(지도·순위·세금·빌라·전월세·갈아타기)
  cat_top_bun:  { weeks: { 1: 280000, 4: 900000 } },           // 분양·청약 상단 배너
  /* 광고 칸 카드 두 자리(docs/ad_slots.md 표 가격 그대로) — 30일 단가, 기간표(period) 똑같이 적용 */
  list_card:    { tiers: [{ label: '시·도', month: 300000 }] },                                                            // 목록 사이 카드(순위·분양 목록 10번째 뒤)
  end_card:     { tiers: [{ label: '전국', month: 500000 }, { label: '시·도', month: 300000 }, { label: '중개사 화면', month: 150000 }] },   // 페이지 끝 카드(홈·순위·세금·빌라·갈아타기·중개사 화면 맨 아래 · 브리핑 화면은 브리핑 지면 광고에 포함)
  /* 주 단위 상품 묶음 할인(#86 대표 승인 2026-12-01): 4주 금액 × 묶음 수에서 할인. 8주(56일) = 4주 × 2 × 95%, 12주(84일) = 4주 × 3 × 90%.
     12주가 가장 긴 기간이에요(13주 = 91일이라 팔지 않아요). 표의 금액이 정확히 나오도록 반올림하지 않아요 */
  multiWeeks:   { keys: ['home_top', 'cat_top', 'cat_top_bun', 'brief_ad', 'bunyang'], 8: { mult: 2, off: 5 }, 12: { mult: 3, off: 10 } },
  guide:        { minSpend: 0, minWeeks: 1, firstWeekOff: 50 }   // 최소 집행 금액(0 = 없음), 최소 기간(주), 첫 광고 첫 주 할인(%)
};
/* 고를 수 있는 기간 — 월 단가 상품은 7·14·30·60·90일, 주 단위 상품은 같은 칸에서 1·2·4·8·12주(wk) */
const PERIODS = [
  { id: 'w1', label: '7일', weeks: 1, days: 7, wk: 1 }, { id: 'w2', label: '14일', weeks: 2, days: 14, wk: 2 }, { id: 'm1', label: '30일', months: 1, days: 30, wk: 4 },
  { id: 'm2', label: '60일', months: 2, days: 60, wk: 8 }, { id: 'm3', label: '90일', months: 3, days: 90, wk: 12 }
];
function rnd(n) { const u = PRICES.roundTo || 1; return Math.round(n / u) * u; }
/* 450만 원 · 37.5만 원 · 6.75만 원 · 5,000원 · 1억 2,000만 원 */
function man(n) {
  n = Math.round(+n); if (!(n > 0)) return '0원';
  if (n >= 1e8) { const e = Math.floor(n / 1e8), r = n % 1e8; return e + '억' + (r ? ' ' + man(r) : ' 원'); }
  if (n >= 1e4 && n % 100 === 0) { const v = n / 1e4; return (Number.isInteger(v) ? v.toLocaleString('ko-KR') : String(+v.toFixed(2))) + '만 원'; }
  return n.toLocaleString('ko-KR') + '원';
}
/* 할인율(%): 60일 5%, 90일 10%, 그 밖 0. 90일(3단위)을 넘는 기간은 팔지 않아요 */
function rateOf(months) { const R = PRICES.period; return months === 3 ? R.m3 : months === 2 ? R.m2 : 0; }
/* 월 단가 상품의 기간 금액 → { total, list(정가), off(할인액), rate, perMonth(30일 꼴), pct(7·14일: 30일 단가의 %), days } · 없는 기간은 null */
function periodPrice(month, pid) {
  const p = PERIODS.find(x => x.id === pid), R = PRICES.period;
  if (!p || !(month > 0) || !(p.days <= MAX_DAYS)) return null;
  if (p.weeks) { const pct = p.weeks === 1 ? R.w1 : R.w2; return { total: rnd(month * pct / 100), pct, weeks: p.weeks, months: 0, off: 0, rate: 0, days: p.days }; }
  const list = month * p.months, rate = rateOf(p.months), total = rnd(list * (100 - rate) / 100);
  return { total, list, off: list - total, rate, months: p.months, perMonth: Math.round(total / p.months), days: p.days };
}
/* 런칭가(창립 광고주): 7·14일은 같은 비율, 30·60·90일은 런칭가 × 30일 수 — 기간 할인을 더하지 않아요(할인은 하나만) */
function launchPeriod(launch, pid) {
  const p = PERIODS.find(x => x.id === pid);
  if (!p || !(launch > 0)) return null;
  if (p.weeks) return periodPrice(launch, pid);
  const total = rnd(launch * p.months);
  return { total, list: total, off: 0, rate: 0, months: p.months, perMonth: Math.round(total / p.months), days: p.days };
}
/* 주 단위 상품: 고른 기간 칸에 맞는 주 수(7일→1, 14일→2, 30일→4, 60일→8, 90일→12) */
function weekKey(p, pid) { const x = PERIODS.find(q => q.id === pid); return x ? x.wk : 4; }
function launchWeek(amount) { return rnd(amount * (100 - (PRICES.bunyang.launchOff || 0)) / 100); }
/* 첫 광고 첫 주 할인 금액 */
function firstWeekPrice(oneWeek) { return rnd(oneWeek * (100 - (PRICES.guide.firstWeekOff || 0)) / 100); }
/* 첫 7일 광고 뒤 30·60·90일로 연장: 연장 기간은 첫 7일 시작일부터 세요(첫 7일 포함, 합계 최대 90일).
   금액 = 그 기간 금액 − 첫 주 결제액. 7·14일이거나, 이미 쓴 날(usedDays, 기본 7)이 그 기간보다 길거나, 90일을 넘으면 null.
   ★ 사용일은 0 이상의 정수(일)만, 첫 주 결제액은 0 이상의 정수(원)만 받아요 — 소수·음수·글자는 null(#86 ChatGPT 점검 12/8, 서버 kcpTermCheck 와 같은 규칙) */
function extendPrice(month, pid, paidFirstWeek, usedDays) {
  const q = periodPrice(month, pid), used = usedDays == null || usedDays === '' ? 7 : Number(usedDays), fw = Number(paidFirstWeek);
  if (!q || !(q.months >= 1) || !Number.isInteger(used) || used < 0 || used >= q.days || q.days > MAX_DAYS) return null;
  if (paidFirstWeek == null || paidFirstWeek === '' || !Number.isInteger(fw) || fw < 0) return null;
  return Math.max(0, q.total - fw);
}
/* 주 단위 상품의 8주·12주 묶음 금액 → { total, list(할인 전 = 4주 × 묶음), off, rate, weeks, days } 또는 null(대상 아님) */
function multiWeeksPrice(key, n) {
  const L = PRICES.multiWeeks, p = PRICES[key], t = L && L[n];
  if (!t || !p || !p.weeks || !p.weeks[4] || L.keys.indexOf(key) < 0) return null;
  const list = p.weeks[4] * t.mult, total = Math.round(list * (100 - t.off) / 100);
  return { total, list, off: list - total, rate: t.off, weeks: n, days: n * 7 };
}
function multiKeyOf(p) { const L = PRICES.multiWeeks; if (!L) return ''; for (const k of L.keys) if (PRICES[k] === p) return k; return ''; }
/* 주 단위 상품 n주 금액: 정해진 주 수가 있으면 그 값, 8·12주는 묶음 할인, 4주 이하는 짧은 묶음을 더함(2주 = 1주×2). 12주(84일)를 넘거나 못 맞추면 null */
function weeksPrice(p, n) {
  if (!p || !p.weeks || !(n > 0) || n * 7 > MAX_DAYS) return null;
  if (p.weeks[n]) return p.weeks[n];
  { const k = multiKeyOf(p); if (k) { const q = multiWeeksPrice(k, n); if (q) return q.total; } }
  if (n > 4) return null;
  const ks = Object.keys(p.weeks).map(Number).sort((a, b) => b - a); let left = n, sum = 0;
  for (const k of ks) while (left >= k) { sum += p.weeks[k]; left -= k; }
  return left ? null : sum;
}
/* 창립 광고주 주 단위 금액: 4주 이하 = 그 금액의 50%, 8·12주 = 4주 × 묶음의 50%(묶음 할인과 겹치지 않음) */
function launchWeeks(p, n) {
  if (!p || !p.weeks || !(n > 0) || n * 7 > MAX_DAYS) return null;
  if (n > 4) { const k = multiKeyOf(p), t = k && PRICES.multiWeeks[n]; return t ? launchWeek(p.weeks[4] * t.mult) : null; }
  const a = weeksPrice(p, n); return a ? launchWeek(a) : null;
}
/* 월 단가 상품 n주 금액(광고 설계 도우미): 1주 = 7일, 2주 = 14일, 4주 = 30일, 8주 = 60일, 12주 = 90일 금액. 그 밖은 null.
   ★ 월 단가 상품은 주가 아니라 '일'로 팔아요(4주 칸 = 30일 이용권). 화면·신청서에는 tierDays 로 실제 일수(30·60·90일)를 보여 줘요(#86 12/8 — '4주'로 쓰고 30일을 파는 불일치 제거) */
const TIER_DAYS = { 1: 7, 2: 14, 4: 30, 8: 60, 12: 90 };
function tierDays(n) { return TIER_DAYS[n] || null; }
function tierWeeks(month, n) {
  const pid = { 1: 'w1', 2: 'w2', 4: 'm1', 8: 'm2', 12: 'm3' }[n]; if (!pid) return null;
  const q = periodPrice(month, pid); return q && q.total;
}
/* 상품별로 살 수 있는 이용 기간(일) — 주 단위 상품 1·2·4·8·12주(7·14·28·56·84일, 그 상품에 금액이 있는 주만), 30일 단가 상품 7·14·30·60·90일,
   지역 제휴 중개사 30·90일. 기간 상품이 아니면(1회 금액·고정 문구) 빈 목록 */
function allowedDays(key) {
  const p = PRICES[key]; if (!p) return [];
  if (key === 'agent') return [30, 90];
  if (p.weeks) return [1, 2, 4, 8, 12].filter(n => weeksPrice(p, n) != null).map(n => n * 7);
  if (p.tiers && p.tiers.length) return PERIODS.map(x => x.days).filter(d => d <= MAX_DAYS);
  return [];
}
/* 일할 환불(지역 제휴 중개사·광고 이용권 공통 — 대표 2026-12-09 15:33 결정, 환불정책 6-1·6-5, 약관 제7조의2, engine docs/collab/51-refund-prorate.md):
   환불액 = 실제 결제금액(부가세 포함·할인 적용 후) × 남은 이용일수 ÷ 전체 계약일수. 1원 미만은 올림(고객에게 유리하게 — 반올림보다 항상 같거나 많음).
   노출 시작 전(이용한 날 0)이면 전액, 계약일수를 다 쓰면 0원. 정가 공제·할인 회수·위약금 없음.
   이용한 날 = 노출 시작일부터 해지 신청일 전날까지(해지 신청일 당일은 남은 날로 셈) — usedDaysOf(시작일, 신청일, 계약일수).
   o = { paid(실제 결제금액, 원), days(전체 계약일수), usedDays(이용한 날), legacyMonth(선택: 개정 전 계약의 30일 정가 — 있으면 개정 전 방식과 비교해 큰 금액) }
   ★ 서버(npRefundAmount)·KCP 부분 취소 금액·운영자 메일이 모두 이 함수 하나의 값을 써요.
   ★ 90일 제한은 '새로 파는' 상품 기준. 그 전에 맺은 6개월·1년 계약(days 91~366)도 같은 규칙으로 환불 권리를 지켜요(#86 12/8).
     잘못된 값(소수 사용일·음수·글자·1년 초과 기간, 결제 금액이 비었거나 글자·음수·소수)은 null — 0원으로 오해하지 않게(#86 12/8). 결제 금액이 정말 0원이면 0원 */
const LEGACY_MAX_DAYS = 366;
function refundOf(o) {
  o = o || {};
  const num = v => (v == null || v === '' || typeof v === 'boolean') ? NaN : Number(v);
  const paid = num(o.paid), usedN = o.usedDays == null ? 0 : num(o.usedDays), days = o.days == null ? 30 : num(o.days);
  if (!Number.isInteger(paid) || paid < 0 || !Number.isInteger(usedN) || usedN < 0 || !Number.isInteger(days) || days < 1 || days > LEGACY_MAX_DAYS) return null;
  if (!(paid > 0) || usedN >= days) return 0;
  const left = days - usedN, now = Math.floor((paid * left + days - 1) / days);   // 정수 올림(소수 오차 없음)
  if (o.legacyMonth == null || o.legacyMonth === '') return now;
  const lm = num(o.legacyMonth);
  if (!Number.isFinite(lm) || lm < 0) return null;
  return Math.max(now, Math.max(0, paid - Math.round(lm * usedN / 30)));   // 개정 전 계약: 개정 전(30일 정가 공제)·개정 후 중 큰 금액(약관 부칙)
}
/* 이용한 날(일): 노출 시작일부터 해지 신청일 전날까지. 신청일이 시작일 이전·당일이면 0(전액 환불), 계약일수를 넘으면 계약일수. 날짜가 잘못되면 null */
function usedDaysOf(startYmd, requestYmd, days) {
  const a = validYmd(startYmd), b = validYmd(requestYmd), d = Number(days);
  if (!a || !b || !Number.isInteger(d) || d < 1 || d > LEGACY_MAX_DAYS) return null;
  return Math.min(d, Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000)));
}
/* 이용 기간 끝나는 날(시작일 포함 days 일): '2026-12-01' + 90일 → '2027-02-28'. 없는 날짜(2/30·13월 등)는 고쳐 맞추지 않고 '' */
function validYmd(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '')); if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}
function endDate(startYmd, days) {
  const d0 = validYmd(startYmd); if (!d0 || !Number.isInteger(+days) || !(days >= 1) || days > MAX_DAYS) return '';
  return new Date(d0.getTime() + (days - 1) * 86400000).toISOString().slice(0, 10);
}
/* 부가세 10% 더한 금액(원 단위 반올림) — 화면 가격은 모두 VAT 별도 */
function withVat(n) { return Math.round((+n || 0) * 1.1); }
/* 주문 확인(화면·서버 같은 규칙): o = { days, discounts: ['launch'|'first'|'found'|'period'], usedDays, prod(선택: PRICES 열쇠) }
   → { ok } 또는 { ok:false, err } — 90일 초과·잘못된 기간(소수 포함)·소수 사용일·모르는 할인·할인 두 개 이상(같은 할인 두 번 포함)·상품에 없는 기간은 거절 */
const DISCOUNTS = ['launch', 'first', 'found', 'period'];   // 창립 광고주 · 첫 광고 첫 주 50% · 창립 제휴 · 60·90일 기간 할인
function checkOrder(o) {
  o = o || {};
  const d = Number(o.days);
  if (o.days == null || o.days === '' || !Number.isInteger(d) || d < 1) return { ok: false, err: '이용 기간을 다시 골라 주세요.' };
  if (d > MAX_DAYS) return { ok: false, err: '이용 기간은 한 번에 최대 90일까지예요.' };
  const used = o.usedDays == null || o.usedDays === '' ? 0 : Number(o.usedDays);
  if (!Number.isInteger(used) || used < 0) return { ok: false, err: '이미 이용한 날은 0 이상의 정수(일)로만 받아요.' };
  if (used > 0 && used >= d) return { ok: false, err: '연장 기간은 이미 이용한 날을 포함해 세요(최대 90일).' };
  if (o.discounts != null && !Array.isArray(o.discounts)) return { ok: false, err: '할인 정보를 다시 확인해 주세요.' };
  const disc = (o.discounts || []).filter(x => x !== '' && x != null);
  if (disc.some(x => DISCOUNTS.indexOf(x) < 0)) return { ok: false, err: '알 수 없는 할인이에요. 할인 종류를 다시 확인해 주세요.' };
  if (disc.length > 1) return { ok: false, err: '할인은 한 가지만 적용돼요.' };
  if (o.prod != null) {
    const al = allowedDays(o.prod);
    if (!al.length) return { ok: false, err: '이 상품은 기간을 골라 사는 상품이 아니에요.' };
    if (al.indexOf(d) < 0) return { ok: false, err: '이 상품은 ' + al.join('·') + '일 중에서 골라 주세요.' };
  }
  return { ok: true };
}
/* 광고 문의 희망 기간 ↔ 관심 상품(화면 /ad/ 문의 폼·서버 adInquiry AQ_TERM 같은 규칙, #86 12/8):
   주 단위 상품(분양 단지 광고·브리핑 지면·홈/카테고리 상단 배너)은 1·2·4·8·12주, 30일 단가 상품(결과 아래·목록 사이·페이지 끝 카드·체크리스트 스폰서·분양 프리미엄)은 7·14·30·60·90일,
   지역 제휴 중개사는 30·90일. 한 종류만 고르면 그 종류의 기간만 받고, 여러 종류를 섞으면 어느 한 상품의 기간이면 받아요(자리별 기간은 상담 때 확정). '미정·협의'·빈 값은 언제나 받음 */
const INQ_TERM = {
  week: { prods: ['bunyang', 'brief_ad', 'home_top', 'cat_top'], periods: ['1주(7일)', '2주(14일)', '4주(28일)', '8주(56일)', '12주(84일)'], txt: '1·2·4·8·12주' },
  day: { prods: ['native', 'list_card', 'end_card', 'jeonse', 'bunyang_pro'], periods: ['1주(7일)', '2주(14일)', '30일', '60일', '90일'], txt: '7·14·30·60·90일' },
  agent: { prods: ['agent'], periods: ['30일', '90일'], txt: '30·90일' }
};
function inquiryTermCheck(products, period) {
  period = String(period || '');
  if (!period || period === '미정·협의') return { ok: true };
  const kinds = Object.keys(INQ_TERM).filter(k => (products || []).some(p => INQ_TERM[k].prods.indexOf(p) >= 0));
  if (!kinds.length) return { ok: true };
  if (kinds.some(k => INQ_TERM[k].periods.indexOf(period) >= 0)) return { ok: true };
  return { ok: false, err: '고르신 상품은 ' + kinds.map(k => INQ_TERM[k].txt).join(' 또는 ') + ' 중에서 기간을 골라 주세요(희망 기간 ' + period + '는 이 상품에 없어요).' };
}
/* PRICE-CORE:END */
var JDJ_AD_PRICE_API = { PRICES, PERIODS, MAX_DAYS, rnd, man, rateOf, periodPrice, launchPeriod, weekKey, weeksPrice, launchWeeks, tierWeeks, multiWeeksPrice, firstWeekPrice, extendPrice, launchWeek, checkOrder, refundOf, usedDaysOf, endDate, validYmd, withVat, tierDays, allowedDays, DISCOUNTS, LEGACY_MAX_DAYS, INQ_TERM, inquiryTermCheck };
if (typeof window !== 'undefined') window.JDJ_AD_PRICES = JDJ_AD_PRICE_API;
if (typeof module !== 'undefined' && module.exports) module.exports = JDJ_AD_PRICE_API;
