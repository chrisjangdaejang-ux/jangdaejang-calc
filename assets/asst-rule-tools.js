/* 집예보 규칙 상담 모듈을 실제 AI 도구로 — '모든 자료·계산 프로그램을 AI 비서에 연결'(대표 2026-12-10 10:41 ①, engine #239 · 47 문서 11장 연결 지도)
   하는 일: 내 비서 규칙 경로가 이미 쓰는 모듈(시세·청약 공고·주제 상담·생활·역·조건 찾기·제도 안내·계산기·뉴스·금리)을 '짧은 질문 한 문장 → 카드 사실' 모양으로 한 곳에서 부름.
     실제 AI(언어모델)는 사용자의 말을 이해해 짧은 질문(q)으로 나눠 부르고, 돌아온 카드의 숫자·기준일·출처만으로 답해요(숫자를 지어내지 않음 — llm-gateway numGuard 가 다시 확인).
     같은 모듈·같은 자료라 규칙 답과 실제 AI 답의 숫자가 같아요(대표 12/5 11:01 '같은 공용 데이터·계산 엔진').
   make(P) → { run(kind, q) → Promise<결과> , KINDS }
     P(자료 창구 — 화면 assets/guide.js toolEnv() · 시험 tools/assistant-eval/run.js 가 채움):
       G(guide-core) · D(길잡이 시나리오) · ctx(지역 사전·오늘) · today
       mkt(asst-market 창구) · notices()(청약홈 공고) · rentE(단지 전월세) · life(asst-life 창구) · stn(station-near 창구) · hq(home-query 창구)
       calcEnv(sc, a)(계산기 엔진) · newsE(asst-news 창구) · mods{AMKT, ANOTICE, ATOP, ALIFE, STN, HQ, ANEWS}(없으면 window/require)
   결과: { ok:true, value:{ head, nums[{k,v,s}], ex, rows[[이름, 값]], ask?{t,why}, links[{t,href}] }, basis[], asOf, src[{t,url}] }
         되물어야 하면 { ok:false, why:'need', need:['…'], ask:{t, why}, value:{…} } · 자료 없음 { ok:false, why:'nodata' } · 이 질문은 이 도구 몫이 아님 { ok:false, why:'nomatch' }
   비용 0원 · 바깥 전송 없음. window.JDJ_RTOOLS / node require — 시험 tools/asst-rule-tools-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const M = (P, k, g, f) => (P.mods && P.mods[k]) || root[g] || req(f);
  const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 200);
  /* 도구 종류 — 이름: [쉬운 이름, 언제 쓰는지(언어모델 설명)] */
  const KINDS = {
    market: ['시세(매매·전세·월세)', '동·구·시 아파트 매매·전세·월세 시세, 면적대별 중간값, 예산으로 전세 갈 수 있는 곳, 월세 시세. 단지 이름이 있는 매매·전세 시세·전세가율·비교 질문은 이 도구보다 danji_find → recent_trades(여러 단지는 danji_compare)를 먼저 부르고, 그 결과가 없을 때만 이 도구. 예: "마포구 아파트 월세 시세", "대치동 전세 시세"'],
    notice: ['청약 공고 일정', '단지 이름으로 청약 접수·특별공급·1순위·당첨자 발표·계약·입주 예정 날짜(청약홈 민간·공공분양 공고). 예: "디에이치 반포124 청약 언제". LH 임대(행복주택·국민임대·영구임대·매입임대·전세임대)·LH 공고 목록은 이 도구가 아니라 supply_info(region).'],
    topic: ['이어지는 상담 계산', '상가·건물 수익률(공실·대출 포함), 재건축 분담금, 재개발 권리, 은퇴 자금·주택연금, 구별 입주 예정 물량, 전세↔월세 비교, 등기부 보는 법, 보증보험, 증여 집/현금 비교, 땅 건축 가능성. 예: "마포구 상가 8억 월세 300 수익률", "송파구 입주 물량"'],
    life: ['관리비·생활', '단지 관리비, 가까운 대형마트·백화점, 버스정류장, 주변 생활(학교·학원·병원·공원), 지역 공매 물건. 예: "은마 관리비", "헬리오시티 주변 생활"'],
    station: ['가까운 지하철역', '단지에서 가까운 지하철역과 직선 거리·걸어서 걸리는 시간(추정). 예: "은마 근처 지하철역"'],
    home: ['조건으로 집 찾기', '지역·주택 종류·거래·예산·방 수·욕실·주차·준공 연도 조건으로 실거래 단지 찾기(방 수는 확인된 것만). 예: "청담동 방 4개 아파트 매매 30억 이하"'],
    info: ['제도·용어 안내', '세금·대출·청약·임대차 제도와 용어의 공식 안내(법 조문·공식 출처). 예: "DSR이 뭐예요", "토지거래허가구역이 뭐야"'],
    calc: ['집예보 계산기', '종부세·재산세·증여세·상속세·중개보수·DSR·청약 가점·전세 안전·갈아타기·내 집 마련 예산 계산(취득세·양도세·대출 한도 금액은 계산표가 나오는 acq_tax·transfer_tax·loan_limit 로 — 오피스텔·상가·건물·토지 취득세도 acq_tax kind). 사용자가 준 숫자로 하는 계산도 이 도구로(직접 계산·지어내기 금지): 식 "4억 2,400만 원 ÷ 0.9956", 월 상환액 "대출 5억 20년 원리금균등 연 5%·6%", 산출세액 "상속세 과세표준 10억", 법정상속분 "배우자와 자녀 2명 9억", 매입가 상한 "현금 4억 취득비 2% 대출 2억·3억", 본전 매도가, 버틸 기간 "2억 ÷ 월 200만 원", 수익률 "월세 1,200만 매매가 72억 취득세 3억 포함", 평·㎡ 환산, 월세 전환 "전세 13억 5천 보증금 1억 연 4%·5%". 예: "증여세 10억 아파트 성년 자녀 한 명"'],
    news: ['뉴스·금리·오늘 거래', '오늘·최근 부동산 뉴스(여러 언론이 다룬 순), 한국은행 기준금리·주담대 평균 금리·은행별 전세대출 금리, 오늘 공개된 전국 신고가·거래 건수. 예: "오늘 부동산 뉴스", "기준금리 얼마"']
  };
  const won = v => { const m = Math.round(+v || 0), e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  /** 카드(길잡이·모듈 공통 모양) → 결과 value */
  function cardVal(c, extra) {
    c = c || {}; extra = extra || {};
    const nums = (c.nums || []).filter(Boolean).slice(0, 8).map(n => ({ k: clip(n.k, 60), v: clip(n.v, 60), s: clip(n.s, 120) }));
    const rows = (c.ex2 || c.rows || []).filter(Array.isArray).slice(0, 10).map(r => r.map(x => clip(x, 140)));
    const tbl = c.table && Array.isArray(c.table.rows) ? c.table.rows.slice(0, 8).map(r => (Array.isArray(r) ? r : []).map(x => clip(typeof x === 'object' && x ? x.v || x.t || '' : x, 60))) : [];
    const lines = [].concat(c.lines || [], c.note ? [c.note] : [], c.warn ? [].concat(c.warn) : [], c.sub ? [c.sub] : []).filter(Boolean).slice(0, 6).map(x => clip(typeof x === 'object' ? x.t || x.v || '' : x, 200));
    const v = { head: clip(c.head, 160), nums, ex: clip(c.ex, 400) };
    if (rows.length) v.rows = rows; if (tbl.length) v.table = tbl; if (lines.length) v.lines = lines;
    if (extra.say) v.say = clip(extra.say, 300);
    if (extra.links && extra.links.length) v.links = extra.links.filter(l => l && l.href).slice(0, 4).map(l => ({ t: clip(l.t, 60), href: String(l.href).slice(0, 300) }));
    if (extra.next) v.next = clip(extra.next, 200);
    return v;
  }
  /** #440 계산표(calcView): 계산 카드(nums)를 표로 — 첫 숫자가 결과, 나머지가 과정. 카드 값 글자 그대로(새로 계산하지 않음) */
  function cvOf(title, v) {
    const ns = (v && v.nums || []).filter(n => n && n.k && n.v);
    if (!ns.length) return null;
    return { title: clip(title, 60), inputs: [], result: { label: ns[0].k, value: ns[0].v, note: ns[0].s || '' }, rows: ns.slice(1).map(n => ({ label: n.k, value: n.v, note: n.s || '' })).concat((v.rows || []).filter(r => Array.isArray(r) && r.length >= 2 && /\d/.test(r[1])).slice(0, 6).map(r => ({ label: String(r[0]), value: String(r[1]), note: '' }))) };
  }
  const basisOf = v => [v.head].concat((v.nums || []).map(n => `${n.k}: ${n.v}${n.s ? ` (${n.s})` : ''}`)).filter(Boolean).slice(0, 8);
  function ok(c, extra, src) { const v = cardVal(c, extra); return { ok: true, value: v, basis: basisOf(v), asOf: clip(c && c.asOf, 200), src: src || [] }; }
  function need(a, extra) { const v = Object.assign(cardVal({}, extra), { ask: { t: clip(a.t, 200), why: clip(a.why, 300) } }); if (a.quick && a.quick.length) v.choices = a.quick.slice(0, 4).map(x => clip(Array.isArray(x) ? x[1] : x, 40)); return { ok: false, why: 'need', need: [a.key || 'any'], ask: { key: a.key || 'any', why: clip(a.why, 300) }, value: v }; }
  const nomatch = () => ({ ok: false, why: 'nomatch' });

  /** 분양가와 가진 현금 차이(실제 AI 시험 12/10 J01 '무주택이고 현금 20억 있어' — 카드의 '전용 84㎡ 33억 원대'): 문장에 분양·청약 + 현금 + 집값이 함께 있을 때만.
      3.3㎡당·평당·㎡당 값은 집값으로 보지 않음. '원대'면 어림이라고 밝힘. 계약금·중도금·잔금 비율과 대출은 공고·은행 확인(지어내지 않음) */
  function gapCard(q, G) {
    if (!G || !G.moneys || !/(분양|청약)/.test(q)) return null;
    const cm = /(?:현금|가진\s*돈|모은\s*돈|자기\s*자금|여윳돈)\s*(?:은|는|이|가|을|를|도)?\s*(?:약\s*)?(\d+(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*(?:천\s*)?만)?|\d[\d,]*\s*(?:천\s*)?만)/.exec(q);
    if (!cm) return null;
    const cash = (G.moneys(cm[1])[0] || {}).v; if (!(cash > 0)) return null;
    let price = 0, approx = false;
    G.moneys(q).forEach(m => { const at = q.indexOf(m.s), pre = q.slice(Math.max(0, at - 8), at);
      if (/(3\.3\s*㎡|㎡|평)\s*당\s*$/.test(pre) || /(현금|가진\s*돈|모은\s*돈|자금|여윳돈)\s*(?:은|는|이|가|을|를|도)?\s*(?:약\s*)?$/.test(pre)) return;
      if (m.v >= 10000 && m.v > price) { price = m.v; approx = /^\s*원?\s*대/.test(q.slice(at + m.s.length, at + m.s.length + 4)); } });
    if (!(price > cash)) return null;
    const gap = price - cash;
    /* 단지 이름(카드 '디에이치 반포124 일반분양가 …')을 제목에 — 실제 AI 가 대상 단지를 놓치지 않게(실제 AI 시험 2차 J01·J20 '반포' 빠짐) */
    const nm = ((/([가-힣A-Za-z0-9]+(?:\s[가-힣A-Za-z0-9]+){0,2})\s*분양가/.exec(q) || [])[1] || '').replace(/\s*일반$/, '').replace(/^(?:청약|분양)$/, '');
    return { ok: true, value: { head: `${nm ? nm + ' ' : ''}분양가 ${approx ? '약 ' : ''}${won(price)}에 현금 ${won(cash)}이면 ${approx ? '약 ' : ''}${won(gap)}이 모자라요`,
      nums: [{ k: '분양가', v: `${approx ? '약 ' : ''}${won(price)}`, s: approx ? `'${won(price)}대'라 어림 — 정확한 값은 입주자모집공고` : '말씀하신 값' }, { k: '가진 현금', v: won(cash), s: '말씀하신 값' }, { k: '모자라는 돈', v: `${approx ? '약 ' : ''}${won(gap)}`, s: '분양가 − 현금' }],
      ex: '분양 대금은 계약금·중도금·잔금으로 나눠 내고, 나누는 비율과 중도금 대출 여부는 단지 공고마다 달라요. 모자라는 돈을 대출로 채울 수 있는지는 집값·규제지역·소득에 따라 정해져서 대출 계산으로 따로 확인해야 해요.',
      lines: ['청약 자격(무주택·통장·가점)과 자금 계획은 따로 봐야 해요 — 당첨돼도 잔금을 못 내면 계약을 포기해야 할 수 있어요.'] },
      basis: [`분양가 ${approx ? '약 ' : ''}${won(price)} − 현금 ${won(cash)} = ${approx ? '약 ' : ''}${won(gap)}`], asOf: '말씀하신 값으로 계산', src: [{ t: '청약홈 입주자모집공고', url: 'https://www.applyhome.co.kr/' }] };
  }

  /* ---------- 사용자가 준 숫자로 하는 계산(실제 AI 시험 2차 12/12 — 'calc_card 가 nomatch 라 같은 계산을 10번 넘게 미룸') ----------
     S087 '4억 2,400만 원 ÷ 0.9956 얼마' · S083 '5억·20년·연 5% 원리금균등 월 얼마' · S068 '상속세 과세표준 10억 산출세액' · S062 '어머니와 제 법정상속분'
     · S095 '현금 4억 − 수리비 5천 − 준비금 3천 + 대출 2억·2억4천·3억, 취득비 2% → 매입가 상한' · S087 '매입가·취득세·수수료 → 본전 매도가'.
     숫자를 지어내지 않음: 사용자가 말한 숫자와 법령 표(상증법 제26조 세율 — tax-engine GIFT_BRK, 민법 제1009조 법정상속분)만으로 계산하고 식을 함께 돌려줌.
     금액 단위 만 원(G.moneys). 해당 없으면 null → 원래 도구 흐름 그대로. */
  const fmtN = (x, d) => { const r = Math.round(x * Math.pow(10, d == null ? 4 : d)) / Math.pow(10, d == null ? 4 : d); return r.toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 4 : d }); };
  const wonX = m => { const neg = m < 0; m = Math.abs(m); const w = Math.round(m * 10000); const s = w >= 10000 ? won(Math.round(m)) : `${w.toLocaleString('ko-KR')}원`; return (neg ? '-' : '') + s; };
  /* 식 계산 카드 전용: 1억 아래에서 만 원 아래 끝수가 있으면 원까지('316만 5,120원' — 317만 원으로 반올림해 보이던 것, 12/17). 다른 카드(월 상환액 등)는 그대로 */
  const wonP = m => { const neg = m < 0; m = Math.abs(m); const w = Math.round(m * 10000); return w >= 10000 && w < 1e8 && w % 10000 ? (neg ? '-' : '') + `${Math.floor(w / 10000).toLocaleString('ko-KR')}만 ${(w % 10000).toLocaleString('ko-KR')}원` : wonX(neg ? -m : m); };
  const wonWon = m => `${Math.round(m * 10000).toLocaleString('ko-KR')}원`;
  const MATH_SRC = { t: '말씀하신 숫자로 계산(사칙연산)', url: '' };
  /** 문장 → 피연산자 목록(금액은 만 원, 일반 수, %)과 자리표시 문장('#0#') */
  function operands(q, G) {
    const T = [], spans = [];
    /* 만 원 아래까지 적은 금액(12/17 08:01 실제 AI 시험 49926928950): '316만 5,120원'을 316만으로만 읽어 5,120을 따로 계산하고,
       '283만 3천 원'의 '3천 원'을 3천만 원으로 읽어 틀린 값이 나오자 AI 가 '확인된 계산 결과가 없다'며 금액을 안 말함 · '㎡당 1만 2,600원'은 1만으로만 읽음.
       → 'N만 M원'·'N만 M천 원'·'1만 원 미만 M원'은 원 단위까지 한 금액(만 원 단위 소수)으로 먼저 읽음. 끝에 '원'이 있을 때만(날짜·범위 오인 막기) */
    const wre = /(?<![\d,.억만천백]\s*)(?:(\d+(?:,\d{3})*)\s*만\s*(\d{1,3}(?:,\d{3})?|\d{1,4})\s*(천)?\s*원|(\d{1,3}(?:,\d{3})?|\d{1,4})\s*(천)?\s*원)/g; let w;
    while ((w = wre.exec(q))) {
      const big = w[1] != null, n = +String(big ? w[2] : w[4]).replace(/,/g, ''), sub = n * ((big ? w[3] : w[5]) ? 1000 : 1);
      if (!(sub > 0 && sub < 10000)) continue;
      spans.push({ a: w.index, b: w.index + w[0].length, v: (big ? +w[1].replace(/,/g, '') : 0) + sub / 10000, money: 1 });
    }
    (G && G.moneys ? G.moneys(q) : []).forEach(m => { const i = q.indexOf(m.s, m.i != null ? Math.max(0, m.i - 2) : 0); if (i >= 0 && !spans.some(s => i < s.b && i + m.s.length > s.a)) spans.push({ a: i, b: i + m.s.length, v: m.v, money: 1 }); });
    const re = /\d+(?:,\d{3})*(?:\.\d+)?\s*%?/g; let m;
    while ((m = re.exec(q))) { const a = m.index, b = a + m[0].length; if (spans.some(s => a < s.b && b > s.a)) continue; const pct = /%$/.test(m[0]); spans.push({ a, b, v: parseFloat(m[0].replace(/,/g, '')) / (pct ? 100 : 1), money: 0, pct }); }
    spans.sort((x, y) => x.a - y.a);
    let P = '', at = 0; spans.forEach(s => { P += q.slice(at, s.a) + `#${T.length}#`; T.push(s); at = s.b; }); P += q.slice(at);
    return { T, P };
  }
  /** 아주 작은 식 계산기(+ − × ÷ 괄호, 차원: 0 수 · 1 금액) — eval 없음 */
  function evalExpr(toks, T) {
    let i = 0;
    const peek = () => toks[i], eat = () => toks[i++];
    function prim() {
      const t = eat(); if (t == null) throw 0;
      if (t === '(') { const v = add(); if (eat() !== ')') throw 0; return v; }
      if (t === '-') { const v = prim(); return { v: -v.v, d: v.d }; }
      if (/^#\d+#$/.test(t)) { const o = T[+t.slice(1, -1)]; return { v: o.v, d: o.money ? 1 : 0 }; }
      throw 0;
    }
    function mul() { let a = prim(); while (peek() === '*' || peek() === '/') { const op = eat(), b = prim();
      if (op === '*') { if (a.d + b.d > 1) throw 0; a = { v: a.v * b.v, d: a.d + b.d }; } else { if (!b.v || b.d > a.d) throw 0; a = { v: a.v / b.v, d: a.d - b.d }; } } return a; }
    function add() { let a = mul(); while (peek() === '+' || peek() === '-') { const op = eat(), b = mul(); if (a.d !== b.d) throw 0; a = { v: op === '+' ? a.v + b.v : a.v - b.v, d: a.d }; } return a; }
    const r = add(); if (i !== toks.length) throw 0; return r;
  }
  const res = (head, nums, basis, ex, lines) => ({ ok: true, value: Object.assign({ head, nums, ex: ex || '' }, lines && lines.length ? { lines } : {}, { calc: 'math' }), basis: [head].concat(basis || []).slice(0, 8), asOf: '말씀하신 숫자로 계산', src: [MATH_SRC] });

  /* ① 식: '4억 2,400만 원 ÷ 0.9956' · '4억 2,400만 원을 0.9956으로 나누면' · 'A에 B를 곱하면' · 'A에서 B를 빼면' */
  function exprCard(q, G) {
    /* #367 12/21 CG03·CG04(50684142389): 비서가 가정 한 줄을 '(가정: …)'으로 덧붙이면 식이 아니게 돼 null → 부대비용 카드로 빠짐 · '8억 − (현금 4억 − 비상금 5천만)'처럼 이름표가 붙은 식 · '× 공실 10개월 ÷ 12개월'의 개월 단위도 식으로 */
    /* '(가정: …)' 한 줄은 뜻을 아는 형태만 떼어 냄(12/29 ChatGPT #966 6차 — 금지어를 늘리지 않고 허용 형태를 정함): 'OO 제외·없음' · '비용은 모두 확정됨' · 식에 이미 있는 금액을 '남김·그대로'. 하나라도 다르면 못 읽은 조건 → 계산하지 않음 */
    { const am = /\s*[(\[]\s*(?:가정|전제|조건)\s*[:：]?([^()\[\]]*)[)\]]\s*$/.exec(String(q || '')); if (am) { const base = String(q).slice(0, am.index), won0 = x => (G && G.moneys ? G.moneys(x) : []).map(m => +m.v), W0 = won0(base);
      const okSeg = z => { const c = z.replace(/\s/g, ''); if (!c) return true;
        if (/^(?:다른|추가|그밖의?|기타)?(?:비용|금액|조건|부대비용|취득비|취득세|중개보수|중개비|이사비|수리비|세금|대출|이자)(?:은|는|이|가)?(?:모두)?(?:없음|없고|없다|제외|불포함|미포함|미반영)$/.test(c)) return true;
        if (/^(?:두|세|모든|위|이)?(?:비용|금액|숫자|값)(?:은|는|이|가)?(?:모두|전부)?(?:확정|확정됨|확정된값|그대로)$/.test(c)) return true;
        const a = won0(z); return a.length === 1 && W0.indexOf(a[0]) >= 0 && /^(?:비상금|현금|예비자금|보증금|생활비)[\d억천백만,.]+원?(?:은|는|을|를)?(?:남김|남기고|남겨둠|그대로|따로둠)$/.test(c); };
      /* '취득세 제외'인데 식에 취득세가 들어 있으면 서로 어긋남 → 계산하지 않음 */
      const COSTW = /이자|수수료|보험|복비|취득|중개|등기|법무|부대|초기|이사|수리|수선|관리|공사|인테리어|비용|세금|취득세|재산세|경비|보수/;
      const clash = z => { if (/^\s*(?:비용|부대비용|세금)?\s*(?:비용)\s*(?:은|는|이|가)?\s*(?:모두)?\s*(?:없음|없고|없다|제외|불포함|미포함|미반영)\s*$/.test(z) && COSTW.test(base)) return true; const m = /(취득세|취득비|중개보수|중개비|이사비|수리비|세금|대출|이자|부대비용)/.exec(z), B = base.replace(/\s/g, ''); return !!m && /(없음|없고|없다|제외|불포함|미포함|미반영)\s*$/.test(z) && (B.indexOf(m[1]) >= 0 || (/^중개/.test(m[1]) && /중개/.test(B)) || (/^취득/.test(m[1]) && /취득/.test(B)) || (m[1] === '세금' && /세(?!대)/.test(B.replace(/전세|월세/g, ''))) || (m[1] === '부대비용' && /취득|중개|등기|법무|부대/.test(B))); };
      /* '비상금 5천만 원은 남김'은 식에서 그 금액을 빼고 있을 때만(이름이 적혀 있으면 이름도 같아야 함) */
const used = new Map(); const kept = z => { const m = /(비상금|현금|예비\s*자금|보증금|생활비)\s*(?=\d)/.exec(z); if (!m || !won0(z).length) return true; const v = won0(z)[0], B = base.replace(/\s+/g, ' ');
        /* 그 돈이 실제로 그만큼 남는 식인지: 곱하기·나누기가 없고, 그 이름(또는 이름 없는 그 금액)이 딱 한 번 나와 통째로 빠질 때만(#966 8차 — '비상금 300만 ÷ 2'·다시 더해 상쇄) */
        if (/[×*÷\/✕]/.test(B)) return false; const nm = m[1].replace(/\s/g, ''), G1 = G && G.moneys ? G.moneys(B) : [], named = nm === '현금' ? 0 : B.replace(/\s/g, '').split(nm).length - 1; let same = G1.filter(x => +x.v === v); if (same.length > 1 && named === 1 && same.every(x => /[-−–]\s*(?:비상금|예비\s*자금|보증금|생활비)\s*$/.test(B.slice(0, x.i)))) same = same.filter(x => new RegExp(nm.split('').join('\\s*') + '\\s*$').test(B.slice(0, x.i)));   // 같은 금액이 둘이면 이름이 붙은 그 돈
        if (same.length !== 1 || named > 1) return false;
        const x = same[0], pre = B.slice(0, x.i), post = B.slice(x.i + x.s.length); if (named === 1 && !new RegExp(nm.split('').join('\\s*') + '\\s*$').test(pre)) return false;
        /* 식의 돈 하나는 조건 하나에만: '비상금 300만 남김, 생활비 300만 따로둠'인데 식에서 300만이 한 번만 빠지면 같은 돈인지 알 수 없음 → 계산하지 않음(#966 10차). 같은 이름을 되풀이한 조건은 하나로 봄 */
        if (used.has(x.i) && used.get(x.i) !== nm) return false; used.set(x.i, nm);
        return new RegExp('[-−–]\\s*(?:' + nm.split('').join('\\s*') + ')?\\s*$').test(pre) && !/\([^()]*$/.test(pre.replace(/\([^()]*[-−–][^()]*$/, '')) && /^\s*원?\s*\)?\s*(?:계산\S*|[-−–+].*)?\s*$/.test(post); };
      const SG = am[1].split(/[,·;]/); if (!SG.every(okSeg) || SG.some(clash) || !SG.every(kept)) return null; q = base; } }
    /* 식만 있는 질문(12/12 2회차 S001 — 실제 AI 가 '50000만 원 + 350만 원 + … − 30061만 원'·'5억 + 350만 − 3억 61만'처럼 식만 넣으면 계산 말이 없어 null → '부족액을 확인하지 못했어요' 7턴 반복)도 계산 */
    const pureExpr = /[-+×*÷/−–]/.test(q) && q.replace(/[\d,.\s%()+\-×*÷/−–=?xX]|억|천|백|만|원|㎡|평당|㎡당|월/g, '').length <= 2;
    if (!pureExpr && !/[−–×÷]/.test(q) && !/(계산|얼마|값|결과|나누|나눈|나눠|곱하|곱한|더하|더한|빼|뺀|=|맞나|맞죠|맞는지|답|몇|합계|합치|총액|모두\s*합|부족액|차액)/.test(q)) return null;
    /* '80평 × 3.3㎡당 1,548만 원' — 3.3㎡당은 평당과 같은 말이라 평으로 읽음(12/29 실제 시험 nomatch) */
    if (/평/.test(q)) q = q.replace(/3\.3\s*(?:㎡|m²|m2)\s*당/g, '평당');
    /* 면적 단위가 섞이면('30평 × ㎡당 1만 2,600원') 단위를 지우면 틀린 값 — 계산하지 않음(Codex calc #285 P2) */
    if (/㎡|m²|m2/.test(q) && /평/.test(q)) return null;
    const { T, P } = operands(q, G); if (T.length < 2) return null;
    let S = P.replace(/[÷/]/g, ' / ').replace(/[×*✕]/g, ' * ').replace(/[−–]/g, ' - ').replace(/\+/g, ' + ')
      .replace(/(#\d+#)\s*x\s*(#\d+#)/gi, '$1 * $2')
      /* 면적 × 단가('251.2㎡ × ㎡당 월 1만 2,600원' — 12/17 시험에서 nomatch 로 월세 어림을 거부): 수 뒤 단위·연산자 뒤 '㎡당·평당·월·연'은 식에서 뺌 */
      .replace(/(#\d+#)\s*(?:㎡|m²|m2|평)(?![가-힣])/g, '$1').replace(/([*/+-])\s*(?:(?:㎡|m²|m2|평)\s*당\s*)?(?:(?:매)?월|연)?\s*(?:임대료|월세)?\s*(#\d+#)/g, '$1 $2');
    /* 말로 쓴 식(두 수) */
    S = S.replace(/(#\d+#)\s*(?:만\s*)?원?\s*(?:을|를)\s*(#\d+#)\s*(?:으로|로)\s*나(?:누|눈|눠|뉘)/g, '$1 / $2 ')
      .replace(/(#\d+#)\s*(?:만\s*)?원?\s*(?:에|에다)\s*(#\d+#)\s*(?:을|를)?\s*곱/g, '$1 * $2 ')
      .replace(/(#\d+#)\s*(?:만\s*)?원?\s*(?:에서)\s*(#\d+#)\s*(?:을|를)?\s*빼/g, '$1 - $2 ')
      .replace(/(#\d+#)\s*(?:만\s*)?원?\s*(?:에|에다)\s*(#\d+#)\s*(?:을|를)?\s*더/g, '$1 + $2 ');
    S = S.replace(/(#\d+#)\s*(?:만\s*)?원/g, '$1');
    /* 이름표·개월 단위(위 #367 12/21): 연산자·괄호 바로 뒤의 짧은 이름표('현금'·'비상금'·'공실'·'월세')와 수 뒤 '개월·달'은 식에서 뺌 */
    /* 이름표는 아는 낱말로만 된 것만 뺌 — '이사비 미정 300만 원'·'수리비는 모름 300만 원'처럼 모르는 말이 끼면 남겨 두어 계산하지 않음(#966 7차) */
    const LW = /^(?:총|순|월|연|기존|새|추가|기타|초기|예상|매입|매수|매매|매도|취득|중개|부대|등기|법무|수리|이사|인테리어|관리|운영|공실|주택|아파트|빌라|상가|매입가|매수가|매매가|매도가|분양가|집값|땅값|건물값|상한|총액|금액|비용|비율|세율|세금|취득세|취득비|양도세|재산세|중개비|중개보수|법무비|등기비|부대비용|초기비용|이사비|수리비|수선비|관리비|공사비|건축비|현금|비상금|생활비|예비자금|예비비|운영예비금|추가자금|자금|예산|대출|대출금|이자|원금|보증금|전세|전세금|월세|임대료|권리금|계약금|중도금|잔금|경비|필요경비|양도차익|차익|공제|기본공제|용적률|건폐율|면적|대지|연면적|평당|㎡당|수익률|소득|연봉)$/;
    const labOK = lb => { const w = String(lb).trim().split(/[·\s]+/).filter(Boolean); return w.length > 0 && w.every(x => LW.test(x)); };
    S = S.replace(/(^|[-+*/(]\s*)([가-힣][가-힣·\s]{0,17}?)\s*(?=#\d+#)/g, (z, p0, lb) => (labOK(lb) ? p0 : z)).replace(/(#\d+#)\s*(?:개월|달)(?![가-힣])/g, '$1');
    /* '-'(붙임표)는 날짜·범위일 수 있어 양옆이 수이고 문장에 계산 말이 있을 때만(위 조건) — 가장 긴 식 하나 */
    const cand = S.match(/[(\s]*#\d+#[)\s]*(?:[-+*/][(\s]*#\d+#[)\s]*)+/g); if (!cand) return null;
    const ex = cand.map(s => s.trim()).sort((a, b) => b.length - a.length)[0];
    /* 식의 한쪽 항을 못 읽으면 남은 조각만 계산하지 않음(12/29 실제 시험 — '매입가 1억 890만 원 + 취득·중개 비용 … + 300만 원'에서 첫 항이 빠진 905만 원을 전체 결과로 줘 AI 가 틀린 매입가 상한을 말함) */
    const at = S.indexOf(ex), pre = S.slice(0, at), post = S.slice(at + ex.length);
    if (/#\d+#[^#,=]{0,20}[-+*/][^#,=]{0,60}$/.test(pre) || /^[^#,=]{0,20}[-+*/][^#,=]{0,60}#\d+#/.test(post)) return null;
    /* 식의 앞뒤에 연산 기호가 남아 있으면('… + 미정 비용'·'… - 이사비'·'… ÷ X'·'A + …') 읽지 못한 항이 있는 것 — 기호 종류나 뒤에 오는 글과 상관없이 계산하지 않음. 맨 앞 음수 부호('-1억 + …')만 식에 넣음 */
    if (/^[\s)]*[-+*/]/.test(post)) return null;
    let neg = false; if (/[-+*/][\s(]*$/.test(pre)) { if (/^\s*-\s*$/.test(pre) && /^\s*[-−–]\S/.test(q)) neg = true; else return null; }
    /* 식 말고 남은 글이 묻는 말뿐이어야 전체 식(12/29 ChatGPT #966 4차 — '1억 + 300만 원(취득비) - 이사비', '… 및 이사비 포함 총액'이 앞 조각만 계산됨). 뒤는 아는 묻는 말만, 앞은 더하거나 빼거나 미정이라는 말이 없을 때만 인정 */
    const ASK = /^(?:은|는|이|가|을|를|의|면|하면|이면|라면|하고|기|값|값은|값이|결과|결과는|결과값|답|답은|총|합계|합계는|총액|총액은|차액|차액은|부족액|부족액은|얼마|얼마야|얼마예요|얼마에요|얼마죠|얼마지|얼마인가요|얼마인지|얼마나|되나요|돼요|되나|몇|퍼센트|비율|비율은|계산|계산해|계산해줘|계산해주세요|계산해봐|계산하면|계산하기|해|해줘|해주세요|줘|주세요|좀|알려줘|알려주세요|구해줘|맞아|맞아요|맞나|맞나요|맞죠|맞는지|맞지|인가요|인가|이야|예요|이에요|입니까|요|일까요|정확히|다시|한번|원|만원|월|개월|달|년|남는|남은|금액|금액은|남는금액|돈|필요한|필요해요|식|식으로|검산|확인|#\d+#|=)$/;
    const tail = post.replace(/[?!.,·:~]+/g, ' ').replace(/=/g, ' = ').replace(/(#\d+#)(?=[가-힣])/g, '$1 ').replace(/[()\s]+/g, ' ').trim(),
      HEAD = /^(?:은|는|이|가|의|그럼|그러면|네|응|혹시|좀|다시|내|제|우리|총|순|기존|새|집|집값|아파트|빌라|주택|상가|오피스텔|토지|땅|건물|대지|면적|평당|매입가|매수가|매매가|매도가|매도대금|매매대금|분양가|상한|하한|총액|합계|가격|금액|예산|자금|현금|보증금|전세|월세|대출|갈아타기|부족액|차액|필요한|돈|계산|계산식|식|질문|검산|-)$/, headT = pre.replace(/[?!.,:~()]+/g, ' ').trim();
    if (tail && !tail.split(' ').every(w => ASK.test(w)) || /[\[\]]/.test(post) || (headT && !headT.split(/\s+/).every(w => HEAD.test(w)))) return null;
    if (/#\d+#/.test(tail) && !/=/.test(tail)) return null;   // '=' 뒤가 아닌 다른 숫자가 남음
    const toks = (neg ? ['-'] : []).concat(ex.match(/#\d+#|[-+*/()]/g) || []);
    if (!toks.some(t => /[*/+]/.test(t)) && !/[−–]|빼|뺀/.test(q) && !/=/.test(q) && !(pureExpr && /^\s*\d[\d,.억천백만원\s]*?\s+-\s+\(?[\d,.]+/.test(q))) return null;   // 식만 넣고 띄어 쓴 'A - B'(12/16 시험 '7억 - 7억'·'18000 - 15000' nomatch)는 빼기 · 붙여 쓴 '2억-3억'은 범위일 수 있어 그대로   // 붙임표 하나뿐이면 범위('2억-3억')일 수 있음
    let r; try { r = evalExpr(toks, T); } catch (e) { return null; }
    if (!isFinite(r.v)) return null;
    const shown = toks.map(t => /^#\d+#$/.test(t) ? (o => o.money ? wonP(o.v) : o.pct ? `${fmtN(o.v * 100)}%` : fmtN(o.v))(T[+t.slice(1, -1)]) : t === '*' ? '×' : t === '/' ? '÷' : t === '-' ? '−' : t).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
    const val = r.d ? (Math.abs(r.v) >= 1 ? `약 ${wonP(r.v)}` : wonWon(r.v)) : /(개월|몇\s*달|기간|버티|버틸)/.test(q) && toks.includes('/') && r.v > 0 && r.v < 1200 ? monthsTxt(r.v) : fmtN(r.v);
    return res(`${shown} = ${val}`, [{ k: '계산 결과', v: val, s: r.d ? `원 단위 ${wonWon(r.v)}` : '말씀하신 숫자 그대로 계산' }, { k: '식', v: shown.slice(0, 60), s: '사칙연산(곱셈·나눗셈 먼저)' }],
      [`식: ${shown}`, `결과: ${val}`], '말씀하신 숫자로만 계산했어요. 만 원 아래는 반올림했어요.');
  }

  /* ② 대출 월 상환액: 원금·기간·금리(여러 개) → 원리금균등·이자만·원금균등 첫 달·총이자 */
  function loanPayCard(q, G) {
    if (!/(원리금|원금\s*균등|월\s*(?:상환|납입|부담|갚|이자)|매달|매월|한\s*달|월\s*얼마|이자만|총\s*이자|이자\s*(?:총액|합계|합)|상환액|납입액)/.test(q)) return null;
    if (!/(대출|원금|빌리|빌린|빌려|융자|원리금|담보)/.test(q)) return null;
    const terms = []; const tre = /(\d{1,2}(?:\.\d+)?)\s*(년|개월)(?!\s*(?:보유|거주|살|뒤|후|전|째|차|이상|미만|안|간\s*(?:보유|거주)))/g; let tm;
    while ((tm = tre.exec(q))) { const n0 = tm[2] === '년' ? Math.round(+tm[1] * 12) : +tm[1]; if (n0 >= 6 && n0 <= 600 && terms.indexOf(n0) < 0) terms.push(n0); }
    if (!terms.length) { const y2 = /(\d{1,2})\s*년/.exec(q); if (y2 && +y2[1] >= 1 && +y2[1] <= 50) terms.push(+y2[1] * 12); }   // '3년 보유'뿐이면 그 기간
    if (!terms.length) return null;
    const rates = []; const rre = /(\d+(?:\.\d+)?)\s*%/g; let m;
    while ((m = rre.exec(q))) { const pre = q.slice(Math.max(0, m.index - 8), m.index); if (/(LTV|DSR|DTI|담보|비율|취득|수수료|세율|보수|공제|부가)/i.test(pre)) continue; const r = +m[1]; if (r > 0 && r <= 20 && rates.indexOf(r) < 0) rates.push(r); }
    if (!rates.length) return null;
    const mons = (G && G.moneys ? G.moneys(q) : []).filter(x => !/(월세|수입|소득|연봉|월급|보증금|남기|잔액)\s*(?:은|는)?\s*$/.test(q.slice(Math.max(0, (x.i || 0) - 7), x.i || 0)));
    const near = mons.find(x => /(대출|원금|빌|융자)\s*(?:은|는|이|가|을|를)?\s*$/.test(q.slice(Math.max(0, (x.i || 0) - 8), x.i || 0))) || mons.find(x => /^\s*(?:원|만\s*원)?\s*(?:을|를)?\s*(?:대출|빌)/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 8)));
    const P = (near || mons.slice().sort((a, b) => b.v - a.v)[0] || {}).v; if (!(P > 0)) return null;
    const n = terms[0];
    const nums = [], basis = [];
    const totQ = /(총\s*이자|이자\s*(?:총액|합계|합))/.test(q), combos = [];
    terms.slice(0, 3).forEach(t => rates.slice(0, 3).forEach(rp => combos.push([t, rp])));
    const ys = t => t % 12 ? `${t}개월` : `${t / 12}년`, many = terms.length > 1;
    combos.slice(0, 4).forEach(([t, rp]) => { const r = rp / 100 / 12, pay = P * r / (1 - Math.pow(1 + r, -t)), io = P * r, first = P / t + io, tot = pay * t - P, lab = `${many ? ys(t) + ' · ' : ''}연 ${fmtN(rp, 2)}%`;
      if (totQ) nums.push({ k: `${lab} 이자만 낼 때 ${ys(t)} 총이자`, v: `약 ${wonX(io * t)}`, s: `월 약 ${wonX(io)} × ${t}개월` });
      nums.push({ k: `${lab} 원리금균등 월 상환액`, v: `약 ${wonX(pay)}`, s: `${ys(t)} 동안 총이자 약 ${wonX(tot)}` });
      if (combos.length <= 2) nums.push({ k: `${lab} 이자만 낼 때 월`, v: `약 ${wonX(io)}`, s: `원금균등 첫 달은 약 ${wonX(first)}` });
      basis.push(`${lab}: 원리금균등 월 약 ${wonX(pay)} · 이자만 월 약 ${wonX(io)} · 원금균등 첫 달 약 ${wonX(first)} · 원리금균등 총이자 약 ${wonX(tot)} · 이자만 ${ys(t)} 총이자 약 ${wonX(io * t)}`); });
    const yrs = many ? terms.slice(0, 3).map(ys).join('·') : ys(n);
    const one = combos.length === 1 ? (([t, rp]) => { const r = rp / 100 / 12; return ` — 연 ${fmtN(rp, 2)}% 원리금균등 월 약 ${wonX(P * r / (1 - Math.pow(1 + r, -t)))} · 이자만 월 약 ${wonX(P * r)}`; })(combos[0]) : ` — ${totQ ? '총이자·' : ''}월 상환액 계산`;
    return res(`${wonX(P)}을 ${yrs} 동안 빌리면${one}`, nums.slice(0, 8), basis,
      '원리금균등 = 원금 × 월이율 ÷ (1 − (1 + 월이율)^−개월 수). 월이율 = 연 금리 ÷ 12. 실제 상환액은 은행의 금리 적용 방식·거치 기간·수수료에 따라 조금 달라요.');
  }

  /* ③ 상속세·증여세 산출세액: 과세표준 → 세율 구간·누진공제(상속세 및 증여세법 제26조 — 증여세도 제56조로 같은 표) */
  function brkOf() { const TX = root.JDJ_TAX || req('../tax/tax-engine.js') || req('./tax-engine.js'); return (TX && TX.CONST && TX.CONST.GIFT_BRK) || [[1e8, 0.10, 0], [5e8, 0.20, 10000000], [10e8, 0.30, 60000000], [30e8, 0.40, 160000000], [Infinity, 0.50, 460000000]]; }
  function progTaxCard(q, G) {
    const kind = /상속세/.test(q) ? '상속세' : /증여세/.test(q) ? '증여세' : ''; if (!kind) return null;
    const cue = /(과세\s*표준|과표)/.exec(q); if (!cue) return null;
    const ms = (G && G.moneys ? G.moneys(q) : []).filter(x => (x.i || 0) >= cue.index); const b = ms[0]; if (!b || !(b.v > 0)) return null;
    const base = Math.round(b.v * 10000), B = brkOf(), row = B.find(([c]) => base <= c), idx = B.indexOf(row);
    const calc = Math.max(0, Math.round(base * row[1] - row[2])), lo = idx ? B[idx - 1][0] : 0;
    const band = `${lo ? wonX(lo / 10000) + ' 초과 ' : ''}${isFinite(row[0]) ? wonX(row[0] / 10000) + ' 이하' : ''}`.trim();
    const filed = Math.round(calc * 0.97);
    return res(`${kind} 과세표준 ${wonX(b.v)}이면 산출세액은 ${wonX(calc / 10000)}이에요`,
      [{ k: '산출세액', v: wonX(calc / 10000), s: `${wonX(b.v)} × ${Math.round(row[1] * 100)}% − 누진공제 ${wonX(row[2] / 10000)}` }, { k: '세율 구간', v: `${Math.round(row[1] * 100)}%`, s: `${band} 구간` }, { k: '기한 안에 신고하면', v: `약 ${wonX(filed / 10000)}`, s: '신고세액공제 3% 뺀 값(다른 공제·감면 없을 때)' }],
      [`${kind} 세율(상속세 및 증여세법 제26조): 1억 원 이하 10% · 5억 원 이하 20%(누진공제 1,000만 원) · 10억 원 이하 30%(6,000만 원) · 30억 원 이하 40%(1억 6,000만 원) · 30억 원 초과 50%(4억 6,000만 원)`],
      '과세표준은 재산가액에서 공제(일괄·배우자·증여재산공제 등)를 뺀 금액이에요. 세대생략 할증·기납부세액·감면이 있으면 달라져요.',
      ['국세청 상속세·증여세 세율표와 같은 계산이에요. 실제 신고는 세무사와 확인해 주세요.']);
  }

  /* ④ 법정상속분(민법 제1009조): 배우자는 자녀 한 사람 몫의 1.5배 — 자녀 수·금액이 문장에 있을 때만 */
  const HAN_N = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5 };
  function heirCard(q, G) {
    if (!/(법정\s*상속\s*분|상속\s*(?:비율|지분\s*비율)|상속분)/.test(q)) return null;
    const noSp = /(배우자|어머니|엄마|아버지|아빠|남편|아내)\S{0,3}\s*(?:없|안\s*계|돌아가셨|먼저\s*돌아)/.test(q) && !/(어머니|엄마|아버지|아빠|남편|아내|배우자)\s*(?:와|과|랑|하고|,|·)\s*(?:제|저|나|자녀|아들|딸)/.test(q);
    const sp = !noSp && (/배우자/.test(q) || /(어머니|엄마|아버지|아빠|남편|아내|모친|부친)\s*(?:와|과|랑|하고|,|·)\s*(?:제|저|나|자녀|아들|딸|우리)/.test(q) || /(?:제|저|나)\s*(?:와|랑|하고)\s*(어머니|엄마|아버지|아빠)/.test(q));
    let k = 0; const c1 = /(?:자녀|자식|아이)\s*(\d|한|두|세|네|다섯)\s*(?:명|분)/.exec(q), c2 = /(\d|두|세|네|이|삼|사|오)\s*(?:남매|형제|자매)/.exec(q);
    if (c1) k = +c1[1] || HAN_N[c1[1]]; else if (c2) k = +c2[1] || HAN_N[c2[1]];
    else if (/(?:저|제가|나)\s*(?:혼자|하나|한\s*명)|외동|자녀(?:는|가)?\s*저\s*(?:하나|혼자|뿐)/.test(q) || (/(?:와|과|랑|하고)\s*(?:제|저|나)(?![가-힣])|(?:와|과|랑|하고)\s*(?:제가|저는|제\s)|(?:제|저)\s*(?:와|랑)/.test(q) && !/(형|누나|언니|오빠|동생|형제|자매|남매)/.test(q))) k = 1;
    if (!(k >= 1 && k <= 8)) return null;
    const den = sp ? 2 * k + 3 : k, ms = G && G.moneys ? G.moneys(q) : [], tot = ms.length ? ms.slice().sort((a, b) => b.v - a.v)[0].v : 0;
    const nums = [];
    if (sp) nums.push({ k: '배우자', v: `${3}/${den}`, s: tot ? `${wonX(tot * 3 / den)} (${wonX(tot)} 기준)` : '자녀 한 사람 몫의 1.5배' });
    nums.push({ k: k > 1 ? `자녀 한 사람(${k}명)` : '자녀', v: `${sp ? 2 : 1}/${den}`, s: tot ? `${wonX(tot * (sp ? 2 : 1) / den)} (${wonX(tot)} 기준)` : sp ? '배우자 몫의 2/3' : '자녀끼리 똑같이' });
    const head = sp ? `배우자와 자녀 ${k}명이면 법정상속분은 배우자 ${3}/${den}, 자녀 한 사람 ${2}/${den}이에요` : `자녀 ${k}명만 상속하면 한 사람 ${1}/${den}씩이에요`;
    return { ok: true, value: { head, nums, ex: '민법 제1009조: 같은 순위 상속인끼리는 똑같이 나누고, 배우자는 직계비속(자녀)과 함께 상속하면 자녀 한 사람 몫에 5할을 더해요(1.5 : 1).', lines: ['유언이 있거나 상속인끼리 협의분할하면 실제 지분은 달라질 수 있어요.', '상속등기 지분은 법무사와 확인해 주세요.'], calc: 'math' },
      basis: [head].concat(nums.map(n => `${n.k}: ${n.v} ${n.s}`)), asOf: '민법 제1009조(법정상속분)', src: [{ t: '국가법령정보센터 민법 제1009조', url: 'https://www.law.go.kr/법령/민법/제1009조' }] };
  }

  /* ⑤ 대출액별 매입가 상한 역산: (현금 − 따로 남길 돈 + 대출) ÷ (1 + 취득비율) */
  /* 비상금 남긴 부족액(#367 12/21 CG03 — '8억 집 · 현금 4억 · 그중 5천은 비상금'에 '7억 − 4억 = 3억'처럼 비상금을 빼지 않던 것): 집값 − (현금 − 비상금) */
  function efGapCard(q, G) {
    if (!/(비상금|예비\s*자금)/.test(q) || !/(현금|가진\s*돈|자기\s*자금|모은\s*돈)/.test(q)) return null;
    const ms = G && G.moneys ? G.moneys(q) : [], pre = x => q.slice(Math.max(0, (x.i || 0) - 12), x.i || 0), post = x => q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 12);
    const ef = ms.find(x => /(비상금|예비\s*자금)\s*(?:은|는|으로|로)?\s*$/.test(pre(x)) || /^\s*원?\s*(?:은|는|을|를)?\s*(?:비상금|예비)/.test(post(x)));
    const cash = ms.find(x => x !== ef && /(현금|가진\s*돈|자기\s*자금|모은\s*돈)\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(pre(x)));
    const price = ms.filter(x => x !== ef && x !== cash && (/(집값|매매가|매입가|분양가|가격|시세|아파트|집)\S{0,3}\s*(?:을|를|은|는|이|가)?\s*(?:약\s*)?$/.test(pre(x)) || /^\s*원?\s*(?:짜리|아파트|집|매매가|매입가|분양가|에서|에|으로|로)/.test(post(x)))).sort((a, b) => b.v - a.v)[0];
    if (!ef || !cash || !price || !(ef.v < cash.v) || !(price.v > cash.v - ef.v)) return null;
    const use = cash.v - ef.v, gap = price.v - use;
    return res(`비상금 ${wonX(ef.v)}을 남기면 쓸 현금은 ${wonX(use)}, 집값 ${wonX(price.v)}까지 ${wonX(gap)}이 모자라요`,
      [{ k: '모자라는 돈', v: wonX(gap), s: `집값 ${wonX(price.v)} − 쓸 현금 ${wonX(use)}` }, { k: '쓸 현금', v: wonX(use), s: `현금 ${wonX(cash.v)} − 비상금 ${wonX(ef.v)}` }, { k: '비상금 없이 다 쓰면', v: wonX(price.v - cash.v), s: `집값 − 현금 ${wonX(cash.v)}` }],
      [`쓸 현금 = ${wonX(cash.v)} − ${wonX(ef.v)} = ${wonX(use)}`, `모자라는 돈 = ${wonX(price.v)} − ${wonX(use)} = ${wonX(gap)}`], '취득세·중개보수 같은 부대비용은 넣지 않았어요. 모자라는 돈을 대출로 채울 수 있는지는 소득·기존 대출·지역에 따라 달라요.');
  }
  function backBudgetCard(q, G) {
    if (!/((?:매입|매수|살\s*수\s*있는|최대)\s*(?:가|가격|집값)?\s*(?:상한|한도|최대|얼마)|매입가?\s*상한|최대\s*매입가|집값\s*상한|역산)/.test(q)) return null;
    if (!/(현금|가진\s*돈|자기\s*자금|모은\s*돈)/.test(q) || !/대출/.test(q)) return null;
    let rate = null; const rp = /(?:취득\s*(?:비|비용|부대비용)|부대\s*비용|취득세\s*등)\D{0,12}?(\d+(?:\.\d+)?)\s*%/.exec(q) || /(\d+(?:\.\d+)?)\s*%\s*(?:로|를)?\s*(?:취득|부대)/.exec(q); const rd = /(1\.\d{1,3})\s*(?:으로|로)\s*나/.exec(q);
    if (rp) rate = +rp[1] / 100; else if (rd) rate = +rd[1] - 1; if (rate == null || rate < 0 || rate > 0.2) return null;
    const ms = G && G.moneys ? G.moneys(q) : [], ctx = x => q.slice(Math.max(0, (x.i || 0) - 10), (x.i || 0));
    const cashM = ms.find(x => /(현금|가진\s*돈|자기\s*자금|모은\s*돈)\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctx(x))); if (!cashM) return null;
    const di = q.indexOf('대출'), loans = [], ded = [];
    ms.forEach(x => { if (x === cashM) return; const c = ctx(x);
      const dw = c.search(/(수리|준비금|예비|비상금|생활비|남기|남겨|빼|제외|인테리어|이사)[^대]*$/), lw = c.lastIndexOf('대출');   // 가장 가까운 앞말이 '대출'이면 대출
      if ((dw >= 0 && dw > lw) || (lw < 0 && /^\s*(?:은|는)?\s*(?:남기|남겨|빼|제외)/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 6)))) ded.push(x);
      else if ((x.i || 0) > di) loans.push(x); });
    /* 대출 금액은 '대출 2억·2억4천·3억'처럼 이어 쓴 것만(뒤에 사용자가 적은 '상한 약 5억3,922만…'을 대출로 읽지 않게) */
    for (let j = 1; j < loans.length; j++) { const a = loans[j - 1], b = loans[j], gap = q.slice((a.i || 0) + a.s.length, b.i || 0); if (!/^\s*(?:원|만\s*원)?\s*(?:[·,/]|와|과|또는|이나|및|이나\s*)\s*$/.test(gap)) { loans.length = j; break; } }
    if (!loans.length) return null;
    const left = cashM.v - ded.reduce((s, x) => s + x.v, 0); if (!(left > 0)) return null;
    const rows = loans.slice(0, 4).map(l => { const p = (left + l.v) / (1 + rate); return { l: l.v, p, c: p * rate }; });
    const dedT = ded.map(x => wonX(x.v)).join(' − ');
    const f = `(${wonX(cashM.v)}${dedT ? ' − ' + dedT : ''} + 대출) ÷ ${fmtN(1 + rate, 4)}`;
    return res(`대출액별 매입가 상한 — ${rows.map(r => `대출 ${wonX(r.l)}이면 약 ${wonX(r.p)}`).join(', ')}`,
      rows.map(r => ({ k: `대출 ${wonX(r.l)}`, v: `매입가 상한 약 ${wonX(r.p)}`, s: `취득비 약 ${wonX(r.c)} 포함` })),
      [`식: ${f}`, `남는 현금 ${wonX(left)}(따로 남길 돈을 뺀 값)`], `식: ${f}. 취득비는 매입가의 ${fmtN(rate * 100, 2)}%로 가정했어요(말씀하신 비율).`,
      ['대출이 그 금액만큼 실제로 나오는지는 은행 심사(LTV·DSR)로 따로 확인해야 해요.']);
  }

  /* ⑥ 본전(손익분기) 매도가: (매입가 + 매입 비용 + 이자 등) ÷ (1 − 매도 수수료율) */
  function breakEvenCard(q, G) {
    if (!/(손익\s*분기|본전)/.test(q) || !/(매도|팔)/.test(q)) return null;
    const rm = /매도\s*(?:중개\s*)?(?:수수료|중개보수|보수)(?:율)?\D{0,12}?(\d+(?:\.\d+)?)\s*%/.exec(q) || /(\d+(?:\.\d+)?)\s*%\D{0,6}매도/.exec(q); if (!rm) return null;
    /* '0.4%에 부가세 별도·더해·포함한'(한 자리 요율)이면 × 1.1 · '부가세 포함 0.44%'(이미 더한 값)는 그대로 */
    const vat = /부가세/.test(q) && /^\d+(?:\.\d)?$/.test(rm[1]) && !/부가세\s*(?:없|제외|빼)/.test(q);
    const rate = +rm[1] / 100 * (vat ? 1.1 : 1); if (!(rate > 0 && rate < 0.1)) return null;
    const both = /매수\s*(?:[·,/]|와|및|하고)\s*매도\s*(?:중개\s*)?(?:수수료|중개보수|보수)\s*(?:각|각각|모두|둘\s*다)/.test(q);
    const ms = G && G.moneys ? G.moneys(q) : [], ctx = x => q.slice(Math.max(0, (x.i || 0) - 12), (x.i || 0));
    const buy = ms.find(x => /(매입|매수|샀|살\s*때|매입가|취득가)\s*(?:가|가격|가는)?\s*(?:은|는|이|가)?\s*$/.test(ctx(x)));   // 뒤에 '매입'이 오는 금액은 아래 buy2(가장 큰 금액)로
    const isAdd = x => /(취득세|수수료|중개보수|보수|이자|등기|법무|수리|비용)\s*(?:은|는|이|가)?\s*(?:약\s*)?$/.test(ctx(x)) && !/(대출|빌)/.test(ctx(x).slice(-6));
    const isLoan = x => /(대출|빌|융자)\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctx(x));
    const buy2 = buy || ms.filter(x => !isAdd(x) && !isLoan(x)).sort((a, b) => b.v - a.v)[0];
    if (!buy2) return null;
    const add = ms.filter(x => x !== buy2 && isAdd(x)).map(x => ({ v: x.v, t: wonX(x.v), k: ctx(x) }));
    if (both && !add.some(x => /(수수료|중개보수|보수)/.test(x.k || ''))) { const bf = buy2.v * rate; add.push({ v: bf, t: `매수 수수료 ${wonX(bf)}(${wonX(buy2.v)} × ${fmtN(rate * 100, 3)}%)` }); }
    /* 이자 금액을 따로 안 말했고 '대출 2억 연 4% 이자만 3년'이면 그 이자(원금 × 금리 × 햇수)를 넣음 */
    const loan = ms.find(isLoan), ir = /(?:연|금리|이자율?)\s*(\d+(?:\.\d+)?)\s*%/.exec(q), yr = /(\d{1,2})\s*년/.exec(q);
    if (loan && ir && yr && /(이자만|만기\s*일시)/.test(q) && !ms.some(x => /이자\s*(?:은|는|이|가)?\s*(?:약\s*)?$/.test(ctx(x)))) { const iv = loan.v * (+ir[1] / 100) * +yr[1]; add.push({ v: iv, t: `이자 ${wonX(iv)}(${wonX(loan.v)} × ${fmtN(+ir[1], 2)}% × ${yr[1]}년)` }); }
    const sum = buy2.v + add.reduce((s, x) => s + x.v, 0), p = sum / (1 - rate);
    const f = `(${[wonX(buy2.v)].concat(add.map(x => x.t)).join(' + ')}) ÷ (1 − ${fmtN(rate * 100, 3)}%${vat ? ', 부가세 10% 포함' : ''})`;
    return res(`본전 매도가는 약 ${wonX(p)}이에요`, [{ k: '본전 매도가', v: `약 ${wonX(p)}`, s: `매도 수수료 약 ${wonX(p * rate)} 포함` }, { k: '넣은 비용 합계', v: wonX(sum), s: '매입가 + 말씀하신 비용' }],
      [`식: ${f}`], `식: ${f}. 말씀하신 비용만 넣었어요(양도세·보유세 등 다른 비용은 빠져 있어요).`);
  }
  /* ---------- 사용자가 준 숫자로 하는 계산 2(engine #313 집중 개선 1회차 12/12 — 실제 AI 시험 48882063348 '계산 결과를 집예보 자료에서 확인하지 못했어요'로 미루던 것) ----------
     ⑦ 기간(S016 '2억으로 월 부족분 200만 원 메우면 8년 4개월 맞나요') ⑧ 임대 수익률(S007 '월세 1,200만·매도 희망가 72억 단순 수익률') ⑨ 평 ↔ ㎡(S005 '전용 10평이면 몇 ㎡')
     ⑩ 비율로 매입가 상한(S023 '자기자금 60%·세금·복비 2.2%·현금 2억 5천 → 상한') ⑪ 전세 → 월세 전환(S014 '연 4%·5%·6%로 월세 환산'). 말한 숫자만 — 모자라면 null(원래 흐름) */
  const monthsTxt = mo => { const m = Math.round(mo * 10) / 10, y = Math.floor(Math.round(mo) / 12), r = Math.round(mo) - y * 12; return `약 ${fmtN(m, 1)}개월${y ? `(약 ${y}년${r ? ` ${r}개월` : ''})` : ''}`; };
  const ctxOf = (q, x, n) => q.slice(Math.max(0, (x.i || 0) - (n || 10)), x.i || 0);
  function durationCard(q, G) {
    if (!/(몇\s*(?:개월|달|년)|얼마\s*(?:나|동안)|버틸|버티|버텨|메우|메울|메꾸|소진|바닥|쓸\s*수\s*있는\s*기간|기간)/.test(q)) return null;
    const ms = G && G.moneys ? G.moneys(q) : []; if (ms.length < 2) return null;
    const isMon = x => /(월|매달|매월|한\s*달|달마다|달에)\s*(?:에|씩)?\s*(?:생활비|부족(?:분|액)?|적자|지출|부담|이자|관리비)?\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 14)) || /^\s*(?:원)?\s*씩/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 4));
    const mon = ms.filter(isMon); if (mon.length !== 1) return null;
    const keep = ms.filter(x => x !== mon[0] && (/^\s*(?:원)?\s*(?:은|는|을|를)?\s*(?:남기|남겨|빼|제외|따로)/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 10)) || /(비상금|예비비?|병원비|수리비)\s*(?:로|으로|은|는)?\s*$/.test(ctxOf(q, x, 8))));
    const rest = ms.filter(x => x !== mon[0] && keep.indexOf(x) < 0); if (rest.length !== 1 || /(연금|수입|소득|월세\s*(?:받|수입))/.test(q)) return null;   // 금액이 더 있거나 들어오는 돈(연금·월세 수입)이 있으면 순부족액을 모름
    const tot = rest[0]; if (!tot || !(mon[0].v > 0) || tot.v <= mon[0].v) return null;
    const mo = tot.v / mon[0].v; if (mo > 1200) return null;
    const f = `${wonX(tot.v)} ÷ 월 ${wonX(mon[0].v)}`;
    return res(`${f} = ${monthsTxt(mo)}`, [{ k: '버틸 수 있는 기간', v: monthsTxt(mo), s: `식: ${f}` }], [`식: ${f}`], '말씀하신 금액으로만 나눴어요(물가·이자·수익은 넣지 않았어요).');
  }
  function yieldCard(q, G) {
    if (!/수익률/.test(q)) return null;
    const ms = G && G.moneys ? G.moneys(q) : []; if (ms.length < 2) return null;
    const rentM = ms.find(x => /(월세|월\s*임대료|임대료|월\s*수입)\s*(?:는|은|이|가)?\s*(?:약\s*|합계\s*|총\s*)?$/.test(ctxOf(q, x, 10)));
    const rentY = ms.find(x => /(연세|연\s*임대료|연\s*수입|1년\s*임대료|연간\s*임대료)\s*(?:는|은|이|가)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 10)));
    const dep = ms.find(x => /보증금\s*(?:은|는|이|가)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 8)));
    /* 취득세·부대비용(engine #333 N-2 재현: '취득세 포함 시 실투자금 수익률?'에 720/14500 — 취득세 690만을 빼먹음. 맞는 식 725 ÷ (15,000 − 500 + 690)) */
    const acqC = ms.find(x => x !== rentM && x !== rentY && x !== dep && /(취득세|취득\s*비용|부대\s*비용|세금\s*등|취득세\s*등)\S{0,6}\s*(?:는|은|이|가)?\s*(?:합계\s*|약\s*|총\s*)?$/.test(ctxOf(q, x, 12)));
    const price = ms.filter(x => x !== rentM && x !== rentY && x !== dep && x !== acqC && (/(매매|매도|매입|가격|희망가|시세|호가|매가|집값|낙찰)\S{0,4}\s*(?:가|는|은|이)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 12)) || /^\s*(?:원)?\s*(?:에|짜리|이면|면|인|에\s*사|에\s*산)/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 6)))).sort((a, b) => b.v - a.v)[0];
    if (!price || !(rentM || rentY)) return null;
    /* '월세 60만 4천' = 60.4만 원(금액 읽기가 '4천'을 따로 4천만 원으로 읽음 — N-2 재현 725만 대신 720만) */
    if (rentM) { const tail = /^\s*(\d)\s*천\s*(?:원)?/.exec(q.slice((rentM.i || 0) + rentM.s.length)); if (tail && rentM.v < 1000) rentM.v = Math.round((rentM.v + +tail[1] / 10) * 10) / 10; }
    /* 뒤에서 고친 월세('월세 400으로 수정할게' — 앞 대화를 이어 붙인 질문에서 처음 월세 300을 쓰던 것, #367 12/21 CG04 consult_topic) */
    const cm = [...q.matchAll(/월세\s*(?:를|는|은)?\s*(\d{2,4})\s*(?:만\s*원?)?\s*(?:으로|로)\s*(?:수정|바꿔|바꾸|변경|정정|고칠|고쳐|할게|올려|내려)/g)].pop();
    const rentFix = cm && !rentY && rentM && +cm[1] > 0 && +cm[1] !== rentM.v ? +cm[1] : 0;
    const yr = rentY ? rentY.v : (rentFix || rentM.v) * 12; if (!(yr > 0) || yr >= price.v) return null;
    if (rentFix) rentM.v = rentFix;
    const pct = v => `${fmtN(v * 100, 2)}%`;
    /* 공실(#367 12/21 CG04: '공실 2개월이면?'에 공실을 빼지 않은 6%를 그대로 냄): 공실 N개월이면 연 임대료 = 월세 × (12 − N) */
    const KV = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 }, vm = /공실\s*(?:기간\s*)?(?:이|을|를)?\s*(\d{1,2}|한|두|세|네|다섯|여섯)\s*(?:개월|달)/.exec(q), vac = vm ? (KV[vm[1]] || +vm[1]) : 0;
    if (vac > 0 && vac < 12) { const eff = yr * (12 - vac) / 12;
      const nums = [{ k: `공실 ${vac}개월 반영 수익률`, v: pct(eff / price.v), s: `연 임대료 ${wonX(eff)} ÷ 매매가 ${wonX(price.v)}` }, { k: `공실 ${vac}개월 반영 연 임대료`, v: wonX(eff), s: rentM && !rentY ? `월 ${wonX(rentM.v)} × ${12 - vac}개월` : `${wonX(yr)} × ${12 - vac}/12` }, { k: '공실 없을 때 단순 수익률', v: pct(yr / price.v), s: `연 임대료 ${wonX(yr)} ÷ 매매가 ${wonX(price.v)}` }];
      return res(`공실 ${vac}개월이면 연 임대료 ${wonX(eff)} ÷ ${wonX(price.v)} = 수익률 ${pct(eff / price.v)}`, nums, [`공실 반영 연 임대료 = ${rentM && !rentY ? `월 ${wonX(rentM.v)} × ${12 - vac}개월` : `${wonX(yr)} × ${12 - vac}/12`} = ${wonX(eff)}`, `수익률 = ${wonX(eff)} ÷ ${wonX(price.v)} = ${pct(eff / price.v)}`, `공실 없을 때 = ${pct(yr / price.v)}`], '세금·관리비·대출이자를 빼기 전이에요. 공실 동안 관리비를 집주인이 내면 실제 수익은 더 낮아요.'); }
    const nums = [{ k: '단순 수익률', v: pct(yr / price.v), s: `연 임대료 ${wonX(yr)} ÷ 매매가 ${wonX(price.v)}` }], basis = [`단순 수익률 = 연 임대료 ${wonX(yr)}${rentM && !rentY ? `(월 ${wonX(rentM.v)} × 12)` : ''} ÷ ${wonX(price.v)} = ${pct(yr / price.v)}`];
    if (dep && dep.v < price.v) { nums.push({ k: '보증금 뺀 실투자금 기준', v: pct(yr / (price.v - dep.v)), s: `연 임대료 ÷ (매매가 − 보증금 ${wonX(dep.v)})` }); basis.push(`실투자금 기준 = ${wonX(yr)} ÷ ${wonX(price.v - dep.v)} = ${pct(yr / (price.v - dep.v))}`); }
    /* 취득세 포함: 말한 금액이 있으면 그 값, 없고 주택 아닌 종류(오피스텔·상가·건물·토지)를 말했으면 4.6%(지방세법 제11조 제1항 제7호 나목 + 지방교육세·농특세) — 주택은 세율이 집 수·값마다 달라 금액을 받아야 함 */
    const nonH = /(오피스텔|상가|건물|꼬마|토지|땅|지식산업|사무실)/.test(q), wantAcq = /취득세|부대\s*비용|취득\s*비용|총\s*투자/.test(q);
    const acqV = acqC && acqC.v > 0 ? acqC.v : wantAcq && nonH ? Math.round(price.v * 0.046) : 0;
    if (acqV > 0) { const inv = price.v - (dep && dep.v < price.v ? dep.v : 0) + acqV, ac = acqC ? `취득세 등 ${wonX(acqV)}` : `취득세 등 ${wonX(acqV)}(주택 외 4.6% 어림)`;
      nums.unshift({ k: '취득세 포함 실투자금 수익률', v: pct(yr / inv), s: `연 임대료 ${wonX(yr)} ÷ (매매가 ${wonX(price.v)}${dep && dep.v < price.v ? ` − 보증금 ${wonX(dep.v)}` : ''} + ${ac}) = ${wonX(yr)} ÷ ${wonX(inv)}` });
      basis.push(`취득세 포함 실투자금 = ${wonX(price.v)}${dep && dep.v < price.v ? ` − ${wonX(dep.v)}` : ''} + ${wonX(acqV)} = ${wonX(inv)} → ${wonX(yr)} ÷ ${wonX(inv)} = ${pct(yr / inv)}`);
      return res(`취득세까지 넣으면 ${wonX(yr)} ÷ ${wonX(inv)} = 수익률 ${pct(yr / inv)}`, nums, basis, '세금·관리비·공실·대출이자를 빼기 전이에요. 중개보수·법무사 비용까지 넣으면 조금 더 낮아져요.'); }
    return res(`연 임대료 ${wonX(yr)} ÷ ${wonX(price.v)} = 단순 수익률 ${pct(yr / price.v)}`, nums, basis, wantAcq ? '취득세는 넣지 않았어요 — 주택 취득세는 집 수·값·지역에 따라 1~12%로 달라, 취득세 금액(취득세 계산 결과)을 알려 주시면 넣어 다시 계산해요. 세금·관리비·공실·대출이자를 빼기 전 수익률이에요.' : '세금·관리비·공실·대출이자를 빼기 전의 단순 수익률이에요. 취득세·중개보수를 매매가에 더하면 조금 낮아져요.');
  }
  /* 예산 ÷ 3.3㎡당 가격 = 살 수 있는 평수(4회차 m05-3·m11-3 '이 억면 몇 평 살 수 있어?' — '3.3㎡당'의 3.3㎡를 면적으로 읽어 '3.3㎡ = 약 1평'만 돌려주던 것) */
  function budgetPyCard(q, G) {
    if (!/(몇\s*평|평수|몇\s*(㎡|제곱)|살\s*수|면적)/.test(q) || !/(3\.3\s*㎡\s*당|평당|1평당)/.test(q) || !G || !G.moneys) return null;
    const ms = G.moneys(q).filter(m => +m.v > 0); if (ms.length < 2) return null;
    const pi = q.search(/(3\.3\s*㎡\s*당|평당|1평당)/), price = ms.filter(m => m.i > pi).sort((a, b) => a.i - b.i)[0]; if (!price) return null;
    const budget = ms.filter(m => m !== price).sort((a, b) => b.v - a.v)[0]; if (!budget || !(budget.v > price.v)) return null;
    const py = budget.v / price.v, m2 = py * 400 / 121;
    return res(`${won(budget.v)} ÷ 3.3㎡당 ${won(price.v)} = 약 ${fmtN(py, 1)}평(약 ${fmtN(m2, 1)}㎡)`, [{ k: '살 수 있는 면적', v: `약 ${fmtN(py, 1)}평(약 ${fmtN(m2, 1)}㎡)`, s: `${won(budget.v)} ÷ ${won(price.v)}` }], ['1평 = 400/121㎡(약 3.3058㎡)'], '땅값만 나눈 어림이에요 — 취득세·중개보수는 빼지 않았고, 같은 지역이라도 필지마다 값이 달라요.');
  }
  function areaCard(q) {
    q = String(q || '').replace(/(3\.3\s*㎡\s*당|1평당|평당)/g, '');   // '3.3㎡당' 단가 표기는 면적이 아님
    const hasP = /평(?!가|균|형\s*별|일|소|택|창|면도)/.test(q), hasM = /(㎡|m²|m2|제곱\s*미터|제곱미터|헤베)/i.test(q);
    if (!hasP || !hasM || !/(몇|환산|얼마|대략|바꾸|바꿔|이면|이에요|인가요|맞나)/.test(q)) return null;
    const Ps = Array.from(q.matchAll(/(\d+(?:\.\d+)?)\s*평(?!가|균|일)/g)), P = Ps.find(m => +m[1] !== 1) || Ps[0] || null, Mx = /(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2|제곱\s*미터|헤베)/i.exec(q), K = 400 / 121;
    if (P && (!Mx || +P[1] !== 1 && !/몇\s*평/.test(q) || /몇\s*(?:㎡|m|제곱|헤베)/i.test(q))) { const v = +P[1]; if (!(v > 0 && v < 100000)) return null; const m = v * K;
      const pm = /±\s*(\d+(?:\.\d+)?)\s*%/.exec(q), band = pm && +pm[1] > 0 && +pm[1] < 50 ? +pm[1] / 100 : 0;
      const nums = [{ k: '㎡', v: `약 ${fmtN(m, 2)}㎡`, s: `${fmtN(v, 2)}평 × 3.3058` }].concat(band ? [{ k: `±${fmtN(band * 100, 2)}% 범위`, v: `약 ${fmtN(m * (1 - band), 1)}~${fmtN(m * (1 + band), 1)}㎡`, s: `${fmtN(v * (1 - band), 1)}~${fmtN(v * (1 + band), 1)}평` }] : []);
      return res(`${fmtN(v, 2)}평 = 약 ${fmtN(m, 2)}㎡`, nums, [`1평 = 400/121㎡(약 3.3058㎡)`], '1평은 약 3.3058㎡예요(계량법 환산). 아파트 \'34평형\'처럼 부르는 평형은 공급면적이라 전용면적과 달라요.'); }
    if (Mx) { const v = +Mx[1]; if (!(v > 0 && v < 300000)) return null; const p = v / K;
      return res(`${fmtN(v, 2)}㎡ = 약 ${fmtN(p, 2)}평`, [{ k: '평', v: `약 ${fmtN(p, 2)}평`, s: `${fmtN(v, 2)}㎡ ÷ 3.3058` }], [`1평 = 400/121㎡(약 3.3058㎡)`], '1평은 약 3.3058㎡예요(계량법 환산).'); }
    return null;
  }
  function ratioBudgetCard(q, G) {
    if (!/(상한|최대|어디까지|얼마까지|살\s*수\s*있는)/.test(q)) return null;
    const own0 = /(?:자기\s*자금|자기\s*부담|내\s*돈|자부담)\D{0,8}?(\d+(?:\.\d+)?)\s*%/.exec(q) || /(\d+(?:\.\d+)?)\s*%\s*(?:를|을|는|가)?\s*(?:자기\s*자금|자기\s*부담|내\s*돈)/.exec(q);
    const ltv0 = /(?:LTV|담보\s*인정\s*비율|대출\s*비율)\D{0,6}?(\d+(?:\.\d+)?)\s*%/i.exec(q);
    const cost0 = /(?:세금|취득세|복비|중개\s*보수|취득\s*비|부대\s*비용|비용)[^%\d]{0,16}?(\d+(?:\.\d+)?)\s*%/.exec(q);
    /* 비용 비율이 여럿이면 합침('취득세 1.1%랑 중개보수 0.44%' — 12/12 3회차 S002 '3억 ÷ 1.0154 직접 계산해'를 미룸) · 자기자금·LTV 말이 없으면 현금으로만 사는 것(자기자금 100%) */
    const costs = []; { const re = /(?:세금|취득세|지방교육세|복비|중개\s*보수|중개\s*수수료|취득\s*비|등기\s*비|부대\s*비용|비용)[^%\d]{0,16}?(\d+(?:\.\d+)?)\s*%/g; let m; while ((m = re.exec(q))) costs.push(+m[1]); }
    if (!cost0) return null;
    if (!(own0 || ltv0) && !/(현금|예산|가진\s*돈|모은\s*돈)/.test(q)) return null;
    const own = own0 ? +own0[1] / 100 : ltv0 ? 1 - +ltv0[1] / 100 : 1, cost = (costs.length ? costs.reduce((x, y) => x + y, 0) : +cost0[1]) / 100;
    if (!(own > 0 && own <= 1) || !(cost >= 0 && cost < 0.2)) return null;
    const ms = G && G.moneys ? G.moneys(q) : [];
    const cash = ms.find(x => /(현금|예산|가진\s*돈|모은\s*돈|쓸\s*수\s*있는\s*돈|기준)\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 10)) || /^\s*(?:원)?\s*(?:기준|에\s*맞|으로|로|안에|이내|예산|이면)/.test(q.slice((x.i || 0) + x.s.length, (x.i || 0) + x.s.length + 8)));
    if (!cash || ms.length > 2) return null;
    const p = cash.v / (own + cost), f = `${wonX(cash.v)} ÷ (자기자금 ${fmtN(own * 100, 2)}% + 비용 ${fmtN(cost * 100, 2)}%)`;
    return res(`매입가 상한 약 ${wonX(p)} — ${f}`, [{ k: '매입가 상한', v: `약 ${wonX(p)}`, s: `대출 약 ${wonX(p * (1 - own))} · 비용 약 ${wonX(p * cost)}` }],
      [`식: ${f}`, `자기자금 약 ${wonX(p * own)} + 비용 약 ${wonX(p * cost)} = ${wonX(cash.v)}`], `식: ${f}. 대출이 매매가의 ${fmtN((1 - own) * 100, 2)}%만큼 실제로 나오는지는 은행 심사(담보평가·DSR)로 따로 확인해야 해요.`);
  }
  function rentConvCard(q, G) {
    if (!/월세/.test(q) || !/(환산|전환|바꾸|바꿔|돌리)/.test(q)) return null;
    const ms = G && G.moneys ? G.moneys(q) : [];
    const J = ms.find(x => /전세\s*(?:금|보증금|가|시세|중간값)?\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 10))), B = ms.find(x => x !== J && /보증금\s*(?:은|는|이|가|을|를)?\s*(?:약\s*)?$/.test(ctxOf(q, x, 8)));
    if (!J || !B || !(J.v > B.v)) return null;
    const rates = []; const re = /(\d+(?:\.\d+)?)\s*%/g; let m; while ((m = re.exec(q))) { const r = +m[1]; if (r > 0 && r <= 12 && rates.indexOf(r) < 0) rates.push(r); } if (!rates.length) return null;
    const gap = J.v - B.v, nums = rates.slice(0, 4).map(r => ({ k: `연 ${fmtN(r, 2)}%`, v: `월 약 ${wonX(gap * r / 100 / 12)}`, s: `(${wonX(J.v)} − ${wonX(B.v)}) × ${fmtN(r, 2)}% ÷ 12` }));
    return res(`전세 ${wonX(J.v)} → 보증금 ${wonX(B.v)} 월세로 바꾸면 — ${nums.map(n => `${n.k} ${n.v}`).join(', ')}`, nums, [`식: (전세 − 보증금) × 전환율 ÷ 12 = ${wonX(gap)} × 전환율 ÷ 12`],
      '말씀하신 전환율로 계산했어요. 계약 중·갱신 때 올릴 수 있는 전환율 상한은 주택임대차보호법(기준금리 + 2%p와 연 10% 중 낮은 값)이에요.');
  }
  /* ⑫ 증여로 받은 집의 취득세 + 증여세 함께(12/16 실제 AI 시험 '증여세랑 취득세 같이 계산해줘 5억 아파트 자녀 증여' — 취득세를 매매 세율 1%(550만 원)로 계산하던 것)
     증여(무상취득) 취득세: 지방세법 제11조 제1항 제2호 3.5% + 지방교육세 0.3% (+ 전용 85㎡ 초과면 농어촌특별세 0.2%)
       · 조정대상지역 안 3억 원 이상 주택 증여는 12%(제13조의2 제2항) — 증여하는 분이 1세대1주택이고 배우자·직계존비속에게 주면 제외(2026.1.1 시행 개정법도 유지, 행정안전부 2025.12.31 안내)
     증여세: 상속세 및 증여세법 제53조 증여재산공제(배우자 6억·성년 자녀 5,000만·미성년 2,000만, 10년 합산) · 제26조 세율 · 제69조 신고세액공제 3% — tax-engine giftTax·giftAcqTax 그대로(길잡이 증여 계산기와 같은 엔진).
     증여 여부는 문장의 '증여' 낱말로. 모르는 조건은 가정(assume)으로 밝힘 */
  const GIFT_ACQ_SRC = [{ t: '지방세법 제11조(무상취득 3.5%)', url: 'https://www.law.go.kr/법령/지방세법/제11조' }, { t: '지방세법 제13조의2(조정대상지역 3억 원 이상 증여 취득 12% 중과·1세대1주택자 배우자·직계존비속 증여 제외)', url: 'https://www.law.go.kr/법령/지방세법/제13조의2' },
    { t: '상속세 및 증여세법 제53조(증여재산공제 — 10년 합산)', url: 'https://www.law.go.kr/법령/상속세및증여세법/제53조' }, { t: '상속세 및 증여세법 제26조·제56조(세율)', url: 'https://www.law.go.kr/법령/상속세및증여세법/제26조' },
    { t: '뉴시스 2025.12.31 — 행정안전부 2026년 지방세법 개정 안내(증여 3.5%·조정대상지역 3억 원 이상 12%·1주택자 배우자·자녀 증여 제외)', url: 'https://www.newsis.com/view/NISX20251231_0003461784' }];
  /** 부부 공동명의 종부세(engine #367 12/22 MX058 — AI 가 calc_card 로 '공시 18억 다가구, 부부 공동명의 50대50 종부세'를 물으면 재산세만 말하고 종부세는 '확인된 숫자로 말하기 어려워요'):
      각자 공시가격 절반 × 9억 공제(종합부동산세법 제8조) × 2명 vs 1세대 1주택 특례(제10조의2, 12억 공제·세액공제) — tax-engine compTax 그대로 */
  function jointCptCard(q, G, TX) {
    if (!/(종부세|종합부동산세|보유세)/.test(q) || !/(공동\s*명의|부부\s*공동|공동\s*소유|반반\s*명의|50\s*(?:[:：대]|대\s*)\s*50|지분\s*(?:반|절반|50))/.test(q)) return null;
    if (!TX || !TX.compTax || /(법인|[23두세]\s*주택|다주택|주택\s*[23두세]\s*채)/.test(q)) return null;
    const ms = (G && G.moneys ? G.moneys(q) : []).filter(x => x.v >= 10000); if (!ms.length) return null;
    const pm = /공시\s*(?:가격|가)?\s*(?:은|는|이|가|도)?\s*(?:약\s*)?(\d+(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*(?:천\s*)?만)?)/.exec(q);
    const pub = (pm && G.moneys(pm[1])[0] ? G.moneys(pm[1])[0].v : ms.slice().sort((x, y) => y.v - x.v)[0].v) * 1e4;
    const age = (/만?\s*(\d{2})\s*세/.exec(q) || [])[1], yrs = (/(\d{1,2})\s*년\s*(?:동안\s*)?(?:보유|가졌|갖고|살았)/.exec(q) || [])[1];
    const half = TX.compTax({ prices: [pub / 2], one: false }), one = TX.compTax({ prices: [pub], one: true, age: +age || 0, years: +yrs || 0 });
    const sum = half.total * 2, W = x => wonX(Math.round(x / 1e4)), better = sum < one.total ? 'joint' : sum > one.total ? 'one' : 'same';
    const head = `부부 50:50 공동명의면 종부세는 각자 9억 원 공제로 ${half.base > 0 ? `한 사람 ${W(half.total)} × 2명 = ${W(sum)}` : '두 사람 모두 0원(공제 안)'}이고, 1세대 1주택 특례로 신청하면 ${W(one.total)}이에요 — ${better === 'joint' ? '각자 9억 공제가 더 적어요' : better === 'one' ? '특례 신청이 더 적어요' : '두 방법이 같아요'}`;
    const nums = [
      { k: '공동명의(각자 9억 공제)', v: half.base > 0 ? W(sum) : '0원', s: `한 사람 공시가격 ${W(pub / 2)} − 공제 9억 원 = ${half.base > 0 ? `과세표준 ${W(half.base)} → ${W(half.total)}(농어촌특별세 포함) × 2명` : '공제 안이라 종부세 없음'}` },
      { k: '1세대 1주택 특례 신청', v: W(one.total), s: `공시가격 ${W(pub)} − 공제 12억 원${one.credit ? ` · 고령·장기보유 세액공제 ${Math.round(one.creditRate * 100)}%` : ''} (종합부동산세법 제10조의2 — 9월 16~30일 신청)` },
      { k: '재산세', v: W(one.props.reduce((s2, x) => s2 + x.total, 0)), s: '집 한 채 기준 세액을 지분대로 나눠 내요 — 공동명의로 합계가 줄지 않아요' }
    ];
    const lines = ['특례는 부부 가운데 한 사람을 납세자로 보고 1세대 1주택처럼 계산해요(나이·보유 기간 세액공제는 그 사람 기준).', /\d{2}\s*세/.test(q) ? '' : '나이(만 60세 이상)·보유 기간(5년 이상)이 길면 특례 쪽 세액공제가 커져 결과가 바뀔 수 있어요.'].filter(Boolean);
    return ok({ head, nums, lines, asOf: `세법 기준일 ${TX.AS_OF || ''}`.trim() }, {}, [{ t: '종합부동산세법 제8·9·10조의2(국가법령정보센터)', url: 'https://www.law.go.kr/법령/종합부동산세법' }]);
  }

  function giftAcqCard(q, G, TX) {
    if (!/증여/.test(q) || !/취득세/.test(q) || !TX || !TX.giftTax || !TX.giftAcqTax) return null;
    if (/(부담부|대출\s*(?:끼|승계|넘)|전세\s*(?:끼|승계)|손자|손녀|손주|상가|건물|토지|땅|오피스텔|분양권|입주권|법인)/.test(q)) return null;   // 빚 넘기기·세대생략·주택 아닌 것은 다른 계산(길잡이 증여·종류별 안내)
    const ms = (G && G.moneys ? G.moneys(q) : []).filter(x => x.v >= 1000); if (!ms.length) return null;
    const val = ms.slice().sort((a, b) => b.v - a.v)[0].v * 1e4;
    const rel = /(배우자|아내|남편|와이프)/.test(q) ? 'spouse' : /(미성년|만\s*1?\d\s*세|중학생|고등학생|초등학생)/.test(q) ? 'minor' : /(자녀|아들|딸|자식|애한테|아이)/.test(q) ? 'child' : /(부모|어머니|아버지|엄마|아빠)\S{0,3}(?:에게|한테|께)/.test(q) ? 'parent' : 'child';
    const relSaid = /(배우자|아내|남편|와이프|자녀|아들|딸|자식|아이|미성년|부모|어머니|아버지|엄마|아빠)/.test(q);
    const am = /전용\s*(\d{2,3}(?:\.\d+)?)\s*(?:㎡|m²|m2|제곱)/.exec(q), over85 = am ? +am[1] > 85 : /85\s*㎡?\s*(?:초과|넘)/.test(q);
    const g = TX.giftTax({ value: val, rel, filed: true });
    const ga = TX.giftAcqTax({ value: val, stdPrice: 0, debt: 0, adj: false, close: rel !== 'other', over85 });
    const gh = TX.giftAcqTax({ value: val, stdPrice: val, debt: 0, adj: true, donorOne: false, close: true, over85 });
    const W = x => wonX(x / 1e4), relT = { spouse: '배우자', child: '성년 자녀', minor: '미성년 자녀', parent: '부모' }[rel];
    const seoul = /(서울|강남|서초|송파|용산|마포|성동|광진|동작|영등포|양천|강동|노원|과천|분당|성남|광명|하남)/.test(q);
    const tot = g.tax + ga.total;
    const head = `${W(val)} 집을 ${relT}에게 증여하면 증여세 ${W(g.tax)} + 증여 취득세 ${W(ga.total)} = 합계 ${W(tot)}이에요`;
    const nums = [
      { k: '증여세(받는 분)', v: W(g.tax), s: `(${W(val)} − 증여재산공제 ${W(g.ded)}) = 과세표준 ${W(g.base)} × ${Math.round(g.rate * 100)}% − 누진공제 → 산출 ${W(g.calc)}, 기한 안 신고 3% 공제 ${W(g.filing)} 뺌` },
      { k: '증여 취득세(받는 분)', v: W(ga.total), s: `무상취득 3.5% ${W(ga.gift.acq)} + 지방교육세 0.3% ${W(ga.gift.edu)}${ga.gift.farm ? ` + 농어촌특별세 0.2% ${W(ga.gift.farm)}` : ''} — 매매 세율(1~3%)이 아니에요` },
      { k: '합계', v: W(tot), s: '증여세 + 증여 취득세' },
      val >= 3e8 && { k: '조정대상지역이면(12% 중과)', v: `취득세 ${W(gh.total)}`, s: `조정대상지역 안 3억 원 이상 주택 증여 — 증여하는 분이 1세대1주택이고 ${rel === 'spouse' ? '배우자' : '직계존비속'}에게 주면 중과 없이 3.5%` },
      { k: '증여재산공제', v: W(g.ded), s: `${relT} — 10년 동안 같은 분(부모는 두 분 합산)에게 받은 증여를 합쳐 한 번 공제` }
    ].filter(Boolean);
    const relGuess = !relSaid || (rel === 'child' && !/성년/.test(q));
    const assume = [`받는 분은 ${relT}${relGuess ? '로 가정' : ''}(${rel === 'minor' ? '미성년 공제 2,000만 원' : rel === 'spouse' ? '배우자 공제 6억 원' : '성년 자녀 공제 5,000만 원 — 미성년이면 2,000만 원'})`, '10년 안에 같은 분께 받은 다른 증여는 없다고 가정', `조정대상지역이 아닌 곳(또는 증여하는 분이 1세대1주택)으로 계산 — 3.5%${seoul ? ' · 서울은 지금 전역이 조정대상지역이라 증여하는 분이 집이 2채 이상이면 12% 중과(위 줄)' : ''}`, `${am ? '' : '전용 85㎡ 이하로 가정(넘으면 농어촌특별세 0.2% 더함) · '}시가(비슷한 집 매매가)를 ${W(val)}으로 보고, 빚을 함께 넘기지 않는 증여`];
    return { ok: true, value: { head, nums, ex: '증여세는 받는 분이 증여일이 속한 달 말일부터 3개월 안에 세무서에, 증여 취득세는 증여일이 속한 달 말일부터 3개월 안에 시·군·구청에 신고·납부해요. 증여 취득세의 과세표준은 시가인정액(2023년부터)이에요.', lines: ['계산 가정: ' + assume.join(' · '), '실제 신고 전에는 세무사와 확인해 주세요.'], assume, calc: 'gift_acq' },
      basis: [head].concat(nums.map(n => `${n.k}: ${n.v} (${n.s})`)).slice(0, 8), assume, asOf: `세법 기준일 ${TX.AS_OF || '2026-11-21'} · 증여 취득세율 2026년 12월 16일 행정안전부 2026년 지방세법 개정 안내로 확인`, src: GIFT_ACQ_SRC };
  }
  /* 실제 시·도, 시·군·구 이름(assets/bjd.json, 행정안전부 2026-11-21) — '수리비부담시'처럼 끝 글자만 '시'인 말을 지역으로 보지 않게 목록과 똑같을 때만 */
  const SGG = new Set('서울시 부산시 대구시 인천시 대전시 울산시 세종시 가평군 강남구 강동구 강릉시 강북구 강서구 강원 강원특별자치도 강진군 강화군 거제시 거창군 검단구 경기 경기도 경남 경북 경산시 경상남도 경상북도 경주시 계룡시 계양구 고령군 고성군 고양시 고창군 고흥군 곡성군 공주시 과천시 관악구 광명시 광산구 광양시 광주 광주광역시 광주시 광진구 괴산군 구례군 구로구 구리시 구미시 군산시 군위군 군포시 권선구 금산군 금정구 금천구 기장군 기흥구 김제시 김천시 김포시 김해시 나주시 남구 남동구 남양주시 남원시 남해군 노원구 논산시 단양군 단원구 달서구 달성군 담양군 당진시 대구 대구광역시 대덕구 대전 대전광역시 덕양구 덕진구 도봉구 동구 동남구 동대문구 동두천시 동래구 동안구 동작구 동탄구 동해시 마산합포구 마산회원구 마포구 만세구 만안구 목포시 무안군 무주군 문경시 미추홀구 밀양시 병점구 보령시 보성군 보은군 봉화군 부산 부산광역시 부산진구 부안군 부여군 부천시 부평구 북구 분당구 사상구 사천시 사하구 산청군 삼척시 상당구 상록구 상주시 서구 서귀포시 서대문구 서북구 서산시 서울 서울특별시 서원구 서천군 서초구 서해구 성남시 성동구 성북구 성산구 성주군 세종 세종특별자치시 소사구 속초시 송파구 수성구 수영구 수원시 수정구 수지구 순창군 순천시 시흥시 신안군 아산시 안동시 안산시 안성시 안양시 양구군 양산시 양양군 양주시 양천구 양평군 여수시 여주시 연수구 연제구 연천군 영광군 영덕군 영도구 영동군 영등포구 영암군 영양군 영월군 영종구 영주시 영천시 영통구 예산군 예천군 오산시 오정구 옥천군 옹진군 완도군 완산구 완주군 용산구 용인시 울릉군 울산 울산광역시 울주군 울진군 원미구 원주시 유성구 은평구 음성군 의령군 의성군 의왕시 의정부시 의창구 이천시 익산시 인제군 인천 인천광역시 일산동구 일산서구 임실군 장성군 장수군 장안구 장흥군 전남 전남광주 전남광주통합특별시 전라남도 전북 전북특별자치도 전주시 정선군 정읍시 제물포구 제주 제주시 제주특별자치도 제천시 종로구 중구 중랑구 중원구 증평군 진도군 진안군 진주시 진천군 진해구 창녕군 창원시 처인구 천안시 철원군 청도군 청송군 청양군 청원구 청주시 춘천시 충남 충북 충주시 충청남도 충청북도 칠곡군 태백시 태안군 통영시 파주시 팔달구 평창군 평택시 포천시 포항시 하남시 하동군 함안군 함양군 함평군 합천군 해남군 해운대구 홍성군 홍천군 화성시 화순군 화천군 횡성군 효행구 흥덕구'.split(' '));
  /** 총투입 금액 안에서 살 수 있는 매입가 상한(대출 없음): (총투입 − 정해진 비용) ÷ (1 + 비용 비율의 합).
      문장의 금액·비율·비용 이름을 하나도 남김없이 읽었을 때만 계산 — 빠뜨리면 상한이 실제보다 커져 예산을 넘김(ChatGPT #966: 취득비 4%·중개비 1%에서 4%만 넣던 것) */
  function totalBudgetCard(q, G) {
    if (!/(매입|매수|살\s*수\s*있는|최대)\s*(?:가|가격)?\s*(?:상한|한도|최대|얼마)|최대\s*매입가|역산/.test(q)) return null;
    let t = ' ' + q.replace(/무\s*대출|대출\s*(?:은|을|이|도)?\s*(?:없이|없음|없고|없는|없다|안\s*받[가-힣]*|0\s*원)/g, ' ') + ' ';
    if (!/총\s*(?:투입|예산)/.test(t) || /대출|보증금|승계|전세|월세|공실/.test(t)) return null;   // 보증금을 안고 사는 계산 등은 다른 식
    if (/미정|모르|모름|미확인|아직|별도|제외|빼고|말고|이상|이하|넘|미만|안팎|정도|[~∼〜]|부터|까지|\d\s*[-−–]\s*\d|[-−–]\s*\d[\d.]*\s*%/.test(t)) return null;   // 안 정해진 비용·범위·음수는 어림하지 않음
    if (/(?:총\s*(?:투입|예산)|예산|투입|현금|자금)\s*(?:액|금|금액)?\s*(?:의|중|에서|대비|기준)/.test(t)) return null;   // 매입가가 아닌 다른 값의 비율은 식이 다름
    const ms = (G && G.moneys ? G.moneys(t) : []).slice().sort((a, b) => b.i - a.i), M = []; ms.forEach(m => { if (t.slice(m.i, m.i + m.s.length) !== m.s) { M.bad = 1; return; } t = t.slice(0, m.i) + `#${M.length}#` + t.slice(m.i + m.s.length); M.push(m.v); }); if (M.bad) return null;
    t = t.replace(/(#\d+#)\s*원/g, '$1');
    let tot = null; const take = (re, f) => { t = t.replace(re, (...a) => f(...a) === false ? a[0] : ' ; '); };
    take(/총\s*(?:투입|예산)\s*(?:액|금액|금)?\s*(?:은|는|이|가|을|를)?\s*#(\d+)#|#(\d+)#\s*(?:을|를)?\s*총\s*(?:투입|예산)(?:액|금액|금)?/g, (z, a, b) => { if (tot != null) { tot = NaN; return; } tot = M[+(a || b)]; });
    if (!(tot > 0)) return null;
    const LAB = '(?<![가-힣])((?:취득|중개|부대|매입|매수|등기|법무|초기|기타|예비|수선|수리|인테리어|운영|세금|비용|보수|수수료|취득세|비|금|세|률|율|충당|별|[·\\s])+?)\\s*(?:은|는|이|가|을|를)?\\s*(?:(?:매입|매매|매수)\\s*(?:가|가격|대금)\\s*의)?\\s*';
    const parts = [], fix = [], P1 = '\\d+(?:\\.\\d+)?\\s*%';
    /* 한 이름 뒤의 비율: '4% + 1%'는 더함 · '0%, 5.56%, 7%'·'4% 또는 5%'는 따로 계산할 경우 · '4%와 5%'는 뜻이 갈려 계산하지 않음 */
    take(new RegExp(LAB + `(${P1}(?:\\s*(?:\\+|,|\\/|또는|이나|와|과|및|·)\\s*${P1})*)`, 'g'), (z, l, r) => {
      const v = r.match(/\d+(?:\.\d+)?(?=\s*%)/g).map(Number), sep = r.replace(/\d+(?:\.\d+)?\s*%/g, '').replace(/\s/g, '');
      if (!/(비|세|수|율|률|용|료)\s*$/.test(l.trim())) return false;
      if (v.length === 1 || /^\++$/.test(sep)) parts.push([v.reduce((a, b) => a + b, 0)]); else if (/^(?:,|\/|또는|이나)+$/.test(sep)) parts.push(v); else return false; });
    take(new RegExp(LAB + '#(\\d+)#', 'g'), (z, l, k) => { if (!/(비|세|수|금|용|료)\s*$/.test(l.trim())) return false; fix.push(M[+k]); });
    if (!parts.length || parts.filter(p => p.length > 1).length > 1) return null;
    /* 항목 사이를 '또는·각각·비교'로 이은 것은 더할지 나눌지 갈림 → 계산하지 않음(같은 이름 안의 '4% 또는 5%'는 위에서 이미 읽음) */
    /* 남은 글은 아는 낱말(묻는 말·물건·지역 이름)뿐이어야 함. 모르는 낱말이 하나라도 있으면 못 읽은 비용('이사비 필요'·'인지대도'·'농특세 추가')일 수 있어 계산하지 않음 */
    const left0 = t.replace(/(^|[\s;,(])([가-힣]+)(?=[\s;,)]|$)/g, (z, p0, w) => SGG.has(w) ? p0 + ' ' : z).replace(/[;,.·?!()\s]+/g, ' ').trim();   // 읍·면·동은 확인할 자료가 없어 지우지 않음('강남구 누수수리') → 계산 안 함
    const OKW = /^(?:그리고|및|와|과|이고|이며|일|때|이면|라면|으로|로|기준|조건|에서|최대|매입가|매수가|매입|매수|매매가|가격|금액|상한|상한선|한도|얼마|얼마야|얼마예요|얼마인가요|얼마까지|까지|역산|계산|계산해|계산해줘|해줘|줘|알려줘|구해줘|은|는|이|가|을|를|살|수|있는|있어|있나요|내년|올해|소형|상가|구분상가|집합상가|아파트|빌라|오피스텔|토지|땅|꼬마빌딩|건물|주택|공장|창고|투자|은퇴|용)$/;
    if (left0 && !left0.split(' ').every(w => OKW.test(w) || OKW.test(w.replace(/(?:은|는|이|가|을|를|로|으로|에서|의)$/, '')))) return null;
    const list = parts.find(p => p.length > 1) || [0], base = parts.filter(p => p.length === 1).reduce((a, p) => a + p[0], 0), rates = [...new Set(list.map(x => Math.round((x + base) * 1e4) / 1e4))]; if (rates.length > 8) return null;
    if (rates.some(r => r > 20)) return null;
    const F = fix.reduce((a, x) => a + x, 0), left = tot - F; if (!(left > 0)) return null;
    const rows = rates.map(r => ({ r, p: left / (1 + r / 100) })), add = parts.filter(p => p.length === 1);
    const f = `(${wonX(tot)}${fix.map(x => ' − ' + wonX(x)).join('')}) ÷ (1 + 비용 비율${add.length > 1 ? ` ${add.map(p => fmtN(p[0], 2) + '%').join(' + ')}` : ''})`;
    return res(`총투입 ${wonX(tot)}·대출 없음이면 매입가 상한은 ${rows.map(x => `${rows.length > 1 ? `비용 ${fmtN(x.r, 2)}%일 때 ` : ''}약 ${wonX(x.p)}`).join(', ')}`,
      rows.map(x => ({ k: `매입가 상한(비용 ${fmtN(x.r, 2)}%)`, v: `약 ${wonX(x.p)}`, s: `매입가에 비례하는 비용 약 ${wonX(x.p * x.r / 100)}${F ? ` + 정해진 비용 ${wonX(F)}` : ''} 포함해 합계 ${wonX(tot)}` })),
      [`식: ${f}`], `식: ${f}. 비용 비율과 정해진 비용은 말씀하신 값이고, ${F ? '' : '금액으로 정해진 다른 비용은 말씀하지 않아 넣지 않았어요. '}실제 취득세·중개보수는 물건마다 달라요.`);
  }
  function mathCard(q, G) {
    G = G || root.JDJ_GUIDE_CORE || req('./guide-core.js');
    for (const f of [heirCard, progTaxCard, efGapCard, backBudgetCard, totalBudgetCard, ratioBudgetCard, breakEvenCard, loanPayCard, rentConvCard, yieldCard, durationCard, budgetPyCard, areaCard, exprCard]) { let r = null; try { r = f(q, G); } catch (e) { r = null; } if (r) return r; }
    return null;
  }

  /* 지역 조례 건폐율·용적률(assets/zone-ord.js — 대표 12/22 제주 계획관리 조례 80%): 용도지역·건폐율·용적률 말이 있을 때만 표(약 40KB)를 처음 한 번 받음 */
  const ZORD_Q = /(건폐율|용적률|관리\s*지역|녹지|주거\s*지역|상업\s*지역|공업\s*지역|농림|계획\s*관리|생산\s*관리|보전\s*관리|자연\s*환경\s*보전|[123]종\s*(?:일반|전용)?\s*주거|준\s*주거|준\s*공업)/;
  let zordP = null;
  function zordLoad(P) {
    const Z = M(P || {}, 'ZORD', 'JDJ_ZORD', './zone-ord.js');
    if (Z && (root.JDJ_ZORD_DATA || req('./zone-ord-data.js') || (P && P.mods && P.mods.ZORD))) return Promise.resolve(Z);
    if (typeof document === 'undefined') return Promise.resolve(null);
    if (zordP) return zordP;
    const el = document.querySelector('script[src*="asst-rule-tools"]'), base = (el && el.src) || (location.origin + '/assets/');
    const add = f => new Promise(res => { const s = document.createElement('script'); s.src = new URL(f, base).href; s.onload = () => res(1); s.onerror = () => res(0); document.head.appendChild(s); });
    zordP = Promise.all([root.JDJ_ZORD_DATA ? 1 : add('zone-ord-data.js?v=1'), root.JDJ_ZORD ? 1 : add('zone-ord.js?v=1')]).then(() => root.JDJ_ZORD || null, () => null);
    zordP.then(z => { if (!z) zordP = null; });
    return zordP;
  }
  async function zordCard(q, P) {
    if (!ZORD_Q.test(String(q || ''))) return null;
    const Z = await zordLoad(P).catch(() => null); if (!Z || !Z.card) return null;
    let c = null; try { c = Z.card(q); } catch (e) { c = null; }
    if (!c) return null;
    const o = ok({ head: c.value.head, nums: c.value.nums, rows: c.value.rows, lines: c.value.lines, asOf: c.asOf }, {}, c.src);
    o.basis = (c.basis || []).concat(o.basis).slice(0, 10); o.zord = 1; o.value.zord = 1;
    /* 땅 면적을 말했으면 최대 규모 계산표(engine #333 매트릭스 — '계획관리지역 땅 300평에 얼마나 지을 수 있어?'에 표 없이 글만): 대지 × 건폐율 = 바닥 면적 상한, 대지 × 용적률 = 연면적 상한 */
    const am = /(\d[\d,.]*)\s*(평|㎡|제곱미터|m2)/.exec(String(q || '')), NS = c.value.nums || [], n0 = NS[0], nb = NS.find(x => /건폐율/.test(x.k) && !/용적률/.test(x.k)), nf = NS.find(x => /용적률/.test(x.k) && !/건폐율/.test(x.k));
    let rm = n0 && /건폐율\s*(\d+(?:\.\d+)?)%\s*·\s*용적률\s*(\d+(?:\.\d+)?)%/.exec(String(n0.v || ''));
    if (!rm && nb && nf) { const b1 = /(\d+(?:\.\d+)?)%/.exec(nb.v), f1_ = /(\d+(?:\.\d+)?)%/.exec(nf.v); if (b1 && f1_) rm = [null, b1[1], f1_[1]]; }   // 조례 값이 칸 두 개로 올 때(제주 등)
    if (am && rm) {
      const v = +am[1].replace(/,/g, ''), sq = am[2] === '평' ? v * 3.305785 : v, py = am[2] === '평' ? v : v / 3.305785, bc = +rm[1] / 100, fa = +rm[2] / 100, f1 = x => (Math.round(x * 10) / 10).toLocaleString('ko-KR');
      o.value.calcView = { title: '최대로 지을 수 있는 규모(법정 상한)', inputs: [{ label: '대지 면적', value: `${f1(sq)}㎡(${f1(py)}평)` }, { label: nb && nf ? String(nb.k).replace(/ 건폐율.*$/, '') : String(n0.k || '용도지역'), value: `건폐율 ${rm[1]}% · 용적률 ${rm[2]}%` }],
        result: { label: '연면적 상한(대지 × 용적률)', value: `${f1(sq * fa)}㎡(${f1(py * fa)}평)` },
        rows: [{ label: `바닥 면적 상한(대지 × 건폐율 ${rm[1]}%)`, value: `${f1(sq * bc)}㎡(${f1(py * bc)}평)` }, { label: `연면적 상한(대지 × 용적률 ${rm[2]}%)`, value: `${f1(sq * fa)}㎡(${f1(py * fa)}평)` }, { label: '층수 어림(연면적 ÷ 바닥 면적)', value: `${f1(fa / bc)}층 안팎`, note: '도로·주차·높이·개발행위허가 기준으로 더 작아질 수 있어요' }] };
    }
    return o;
  }

  /* 오피스텔·빌라 지역 전월세 시세(12/22 운영 재시험 S2·S3·V1 — '세종시 오피스텔 월세 시세'·'강서구 빌라 전세 시세'가 '확인하지 못했어요'로 끝나던 것):
     공개 전월세 실거래 rent/o(오피스텔)·rent/v(빌라) 계약 목록에서 최근 3개월(적으면 1년) 신규 계약(갱신 뺌)만 — 전세(월세 0)·월세 따로 가운데 값, 전용 면적대별. 기간은 실제 계약 날짜로.
     행 u = [동, 이름, 평형, 지번, 전용, 3년 전세 수, 3년 월세 수, J, WD, WR, 계약[[계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …]]] (asst-budget-search 와 같은 자료) */
  const medN = a => { const v = a.filter(x => x >= 0).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2)) : 0; };
  const ymdK = d => { d = String(d || ''); return `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월 ${+d.slice(6, 8)}일`; };
  async function kindRentCard(q, P, AM) {
    const kd = /오피스텔/.test(q) ? 'o' : /(빌라|다세대|연립)/.test(q) ? 'v' : '';
    if (!kd || /(아파트|매매|살\s*때|매입)/.test(q) || !/(전세|월세|전월세|임대료|보증금)/.test(q)) return null;
    const E = P.mkt || {}, B = E.bjd ? await E.bjd().catch(() => null) : null; let R = AM && AM.regionFind ? AM.regionFind(q, B) : null;
    if (!R || !R.codes || !R.codes.length) return null;
    const load = E.loadDoc || P.loadDoc; if (!load) return null;
    /* 같은 이름 동이 여러 구에(창원 상남동 — 성산구·마산합포구): 그 종류 계약이 가장 많은 구의 동으로(12/26 연속 대화: 창원시 전체 값으로 답하던 것) — 다른 구 동은 이름표에 함께 */
    let ambNote = '';
    if (R.amb && R.amb.length > 1) {
      const cnt = await Promise.all(R.amb.slice(0, 4).map(async x => { const d = await Promise.resolve(load(kd === 'o' ? 'rent/o' : 'rent/v', x.g)).catch(() => null); return { x, n: d && Array.isArray(d.units) ? d.units.filter(u => u[0] === x.dong).reduce((k, u) => k + (Array.isArray(u[10]) ? u[10].length : 0), 0) : 0 }; }));
      cnt.sort((p1, p2) => p2.n - p1.n);
      if (cnt[0] && cnt[0].n > 0) { R = Object.assign({}, R, { codes: [cnt[0].x.g], dong: cnt[0].x.dong, name: cnt[0].x.name, amb: null }); ambNote = cnt.slice(1).filter(c => c.n > 0).map(c => c.x.name).join('·'); }
    }
    const docs = (await Promise.all(R.codes.slice(0, 4).map(g => Promise.resolve(load(kd === 'o' ? 'rent/o' : 'rent/v', g)).catch(() => null)))).filter(d => d && Array.isArray(d.units));
    if (!docs.length) return null;
    const last = Math.max.apply(null, docs.map(d => +d.last || 0)); if (!(last > 0)) return null;
    /* 기간(12/26 공통 규칙 — 표·글·다른 도구와 같게): 자료 마지막 계약일까지 최근 3개월(공용 trade-list periodFrom), 신규 계약이 5건 미만이면 최근 1년(그렇다고 밝힘). 예전 6개월은 표(1·3·6개월·1년)와 글 건수가 달라 보이던 것 */
    const TLp = root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
    const ls = String(last), back = mo => { if (TLp && TLp.periodFrom) return +String(TLp.periodFrom(ls, mo)).replace(/\D/g, ''); const y = +ls.slice(0, 4), m = +ls.slice(4, 6) - mo; const yy = y + Math.floor((m - 1) / 12), mm = ((m - 1) % 12 + 12) % 12 + 1; return yy * 10000 + mm * 100 + (+ls.slice(6, 8)); };
    let from = back(3), perLab = '최근 3개월';
    const dong = R.dong || '';
    let J = [], W = [];
    const collect = () => { J = []; W = []; docs.forEach(d => d.units.forEach(u => { if (dong && u[0] !== dong) return; (Array.isArray(u[10]) ? u[10] : []).forEach(r => { if (!Array.isArray(r) || +r[0] < from || +r[0] > last || r[5] === 1) return; const a = +r[1] || +u[4] || 0; if (+r[4] > 0) W.push({ a, dep: +r[3], mr: +r[4] }); else if (+r[3] > 0) J.push({ a, dep: +r[3] }); }); })); };
    collect();
    if (J.length + W.length < 5) { from = back(12); perLab = '최근 1년'; collect(); }
    if (J.length + W.length < 5) return null;
    const lab = kd === 'o' ? '오피스텔' : '빌라(다세대·연립)', place = (R.name || '') + (dong && R.name.indexOf(dong) < 0 ? ' ' + dong : '');
    const placeNote = ambNote ? ` (같은 이름: ${ambNote} — 따로 물어봐 주세요)` : '';
    const bands = [['전용 40㎡ 이하', x => x.a <= 40], ['40~60㎡', x => x.a > 40 && x.a <= 60], ['60㎡ 넘음', x => x.a > 60]];
    const nums = [], rows = [];
    if (J.length) nums.push({ k: `${lab} 전세 가운데 값`, v: won(medN(J.map(x => x.dep))), s: `신규 전세 ${J.length.toLocaleString('ko-KR')}건` });
    if (W.length) nums.push({ k: `${lab} 월세 가운데 값`, v: `보증금 ${won(medN(W.map(x => x.dep)))} · 월 ${won(medN(W.map(x => x.mr)))}`, s: `신규 월세 ${W.length.toLocaleString('ko-KR')}건` });
    bands.forEach(([b, f]) => { const j = J.filter(f), w = W.filter(f); if (j.length + w.length < 3) return;
      rows.push([b, [j.length >= 3 ? `전세 ${won(medN(j.map(x => x.dep)))}(${j.length}건)` : '', w.length >= 3 ? `월세 보증금 ${won(medN(w.map(x => x.dep)))} · 월 ${won(medN(w.map(x => x.mr)))}(${w.length}건)` : ''].filter(Boolean).join(' / ')]); });
    const asOf = `${perLab} ${ymdK(String(from))}~${ymdK(ls)} 계약(신규, 갱신 뺌)`;
    return { ok: true, value: { head: `${place} ${lab} 전월세 — ${perLab} 실제 신고 계약 가운데 값${perLab === '최근 1년' ? '(최근 3개월 신규 계약이 5건 미만이라 1년으로 넓혔어요)' : ''}${placeNote}`, nums, rows, ex: '가운데 값은 계약을 금액 순으로 줄 세웠을 때 가운데 값이에요. 같은 지역도 건물·층·면적·준공 연도에 따라 차이가 커요.', lines: [`기간: ${asOf}`] },
      basis: [`${place} ${lab} 전월세 실거래 ${asOf}`].concat(nums.map(n => `${n.k}: ${n.v} (${n.s})`)), asOf, src: [{ t: `국토교통부 ${lab} 전월세 실거래가`, url: 'https://rt.molit.go.kr/' }] };
  }

  function make(P) {
    P = P || {};
    const G = P.G || root.JDJ_GUIDE_CORE || req('./guide-core.js');
    async function run(kind, q) {
      q = clip(q, 160);
      if (!q) return { ok: false, why: 'args' };
      const ctx = P.ctx || {}, D = P.D;
      if (kind === 'info') { const zc = await zordCard(q, P); if (zc) return zc; }
      /* 분양권·입주권 양도세(3차 매트릭스 '분양권 팔면 양도세는?' — '공식 자료로 세율 확인 불가'로 끝나던 것): 집예보 세금 엔진의 지원 범위 문구(tax-engine SCOPE.cgt — 조문 대조된 같은 글) 그대로 */
      if ((kind === 'info' || kind === 'calc' || kind === 'topic') && /분양권/.test(q) && !/입주권/.test(q) && /(양도|팔|매도|세금|세율)/.test(q)) {   // 입주권은 주택과 같은 보유 기간 세율 체계라 이 문구로 답하지 않음

        const TX = root.JDJ_TAX || (typeof require === 'function' ? (() => { try { return require('../tax/tax-engine.js'); } catch (e) { return null; } })() : null);
        const row = TX && TX.SCOPE && (TX.SCOPE.cgt || []).find(r => /분양권/.test(r[0]));
        /* engine #367 12/25 ① MX043 '2년 뒤 팔면 양도세는?' → AI 가 '2년 지나면 60%가 아니라 일반 세율'이라고 틀리게 답함(입주권·주택 규칙과 섞음):
           분양권은 1년 미만 70%, 1년 이상은 2년이 넘어도 60%(소득세법 제104조 제1항) — 첫 줄에 못 박고 계산 예시를 붙임 */
        if (row) return { ok: true, value: { head: '분양권을 팔 때 양도세 — 1년 미만 70%, 1년 이상이면 2년·3년이 지나도 60%(지방소득세 더하면 66%)',
          lines: [row[1], '분양권은 주택이 아니라서 2년 이상 보유해도 일반 세율(6~45%)로 바뀌지 않고, 1세대 1주택 비과세·장기보유특별공제도 없어요 — 입주권·주택의 "2년 이상이면 기본세율"과 다른 점이에요',
            '계산 순서: 양도차익(판 웃돈 − 산 웃돈 − 필요경비: 중개보수 등) − 기본공제 250만 원 → × 60% → 지방소득세 10% 더함. 예: 웃돈 차익 5,000만 원이면 (5,000만 − 250만) × 60% = 2,850만 원 + 지방소득세 285만 원 = 약 3,135만 원',
            '완공 뒤 잔금을 내고 등기하면 그때부터는 주택 — 주택 보유 기간·세율·비과세 규정으로 바뀌어요'],
          next: '산 웃돈과 팔 때 예상 웃돈(또는 산 값·팔 값)을 알려 주시면 세액을 계산해 드려요' },
          basis: [`${row[0]}: ${row[1]}`, TX.LAW && TX.LAW.cgt ? TX.LAW.cgt.arts.slice(0, 1).join('') : '소득세법 제104조'], asOf: TX.AS_OF ? `세법 기준일 ${TX.AS_OF}` : '' };
      }   // 용도지역 건폐율·용적률은 지역 조례 값(계산·주제 카드보다 먼저)
      if (kind === 'calc' || kind === 'topic') {   // 증여 취득세 + 증여세(매매 세율로 계산하던 것 — 12/16)
        let gc = null; try { gc = giftAcqCard(q, G, root.JDJ_TAX || req('../tax/tax-engine.js')); } catch (e) { gc = null; } if (gc) return gc;
        let jc = null; try { jc = jointCptCard(q, G, root.JDJ_TAX || req('../tax/tax-engine.js')); } catch (e) { jc = null; } if (jc) return jc;
      }
      if (kind === 'calc' || kind === 'info' || kind === 'topic') {
        const mc = mathCard(q, G);
        if (mc) {   // 제도 안내(rule_info)도 함께 물었으면('세율과 일괄공제 기준') 그 카드 제목을 덧붙임
          if (kind === 'info' && G && G.infoAnswer) { let I = null; try { I = G.infoAnswer(q, { tool: true }); } catch (e) { I = null; } if (I && I.head) { mc.value.lines = (mc.value.lines || []).concat([clip(I.head, 200)]).concat((I.nums || []).slice(0, 3).map(n => clip(`${n.k}: ${n.v}${n.s ? ` (${n.s})` : ''}`, 200))).slice(0, 6); mc.basis = mc.basis.concat([clip(I.head, 200)]).slice(0, 10); } }
          /* 맨 식('3억 ÷ 3억 5천 = 0.8571')은 계산표로 만들지 않음 — 답의 85.7%와 다르게 보임(12/23) */
          if (kind === 'calc' && mc.ok && mc.value && !mc.value.calcView && !/^계산 결과$/.test(((mc.value.nums || [])[0] || {}).k || '')) { const cv = cvOf(mc.value.head, mc.value); if (cv) mc.value.calcView = cv; }   // 수익률·월세 전환·월 상환액 등 식 계산 → 계산표(#440)
          return mc;
        }
      }   // 사용자가 준 숫자로 하는 계산(식·월 상환액·산출세액·법정상속분·매입가 상한·본전 매도가)
      if (kind === 'market') {
        /* 아파트 시세 도구라 땅·오피스텔·빌라·상가 시세는 몫이 아님 — '양평 서종면 토지 평당 시세'·'세종시 오피스텔 월세'가 이 도구로 와서 '확인하지 못했어요'로 끝나던 것(12/22 운영 재시험 L1·S2) */
        const qa = q.replace(/아파트(?:형)?\s*공장/g, '');
        if (!/아파트/.test(qa)) {
          if (/(토지|땅|임야|농지|대지|전답|논|밭|과수원|잡종지)(?!\s*지분)/.test(qa)) return { ok: false, why: 'nomatch', hint: '땅 시세는 nonres_rank(kind land, region 시·군·구, dong 읍·면·동, jimok)로' };
          if (/(오피스텔|빌라|다세대|연립)/.test(qa) && /(전세|월세|전월세|임대료|보증금)/.test(qa)) { const kr = await kindRentCard(qa, P, M(P, 'AMKT', 'JDJ_AMKT', './asst-market.js')).catch(() => null); if (kr) return kr; }
          if (/오피스텔/.test(qa)) return { ok: false, why: 'nomatch', hint: /(전세|월세)/.test(qa) ? '오피스텔 전월세는 budget_search(kind offi, deal jeonse·wolse, region)로' : '오피스텔 매매는 nonres_rank(kind offi, region)로' };
          if (/(빌라|다세대|연립)/.test(qa)) return { ok: false, why: 'nomatch', hint: /(전세|월세)/.test(qa) ? '빌라 전월세는 budget_search(kind villa, deal, region)로' : '빌라 매매는 nonres_rank(kind villa, region)로' };
          if (/(상가|꼬마\s*빌딩|빌딩|통건물|사무실|공장|창고)/.test(qa)) return { ok: false, why: 'nomatch', hint: '상가·건물·공장 시세는 nonres_rank(kind shop·building·factory, region), 상가 임대료는 nonres_rank(kind rent)로' };
        }
        const AM = M(P, 'AMKT', 'JDJ_AMKT', './asst-market.js'); if (!AM || !P.mkt) return { ok: false, why: 'nodata' };
        const it = AM.intent(q); if (it.other || !(it.deal || it.price || it.budget)) {
          /* 단지 매매 시세('잠실엘스 시세') — 규칙 경로와 같은 단지 시세(danji_find → recent_trades) 도구를 쓰라고 안내 */
          return { ok: false, why: 'nomatch', hint: '단지 매매 시세는 danji_find → recent_trades 도구로' };
        }
        const r = await AM.answer(q, P.mkt, null).catch(() => null);
        if (!r) return { ok: false, why: 'nomatch', hint: '단지 매매 시세는 danji_find → recent_trades 도구로' };
        if (r.ask) return need(r.ask, { links: r.links });
        return r.card ? ok(r.card, { links: r.links, next: r.next }, [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }]) : nomatch();
      }
      if (kind === 'notice') {
        const AN = M(P, 'ANOTICE', 'JDJ_ANOTICE', './asst-notice.js'); if (!AN || !P.notices) return { ok: false, why: 'nodata' };
        if (!AN.isWhen(q) && !AN.isWhen(q + ' 청약 언제')) return nomatch();
        const J = await Promise.resolve(P.notices()).catch(() => null); if (!J) return { ok: false, why: 'nodata' };
        const r = AN.answer(AN.isWhen(q) ? q : q + ' 청약 언제', J, P.today);
        /* 단지 이름 없이 '이번 주·이번 달 청약 일정'(12/16 질문 종류 점검 — nodata 로 '확인하지 못했어요'): 접수 중·접수 예정 공고 목록(청약홈 공고 그대로) */
        /* LH 임대·공공임대 공고(12/16 실제 AI 시험 'LH 임대 공고'가 이 도구로만 가 '이 단지를 찾지 못했어요'): 단지 공고가 안 잡히면 LH 공고 목록 도구(supply_info)로 넘기라고 알림 */
        if (!r && /(LH|엘에이치|토지주택공사|행복주택|국민임대|영구임대|매입임대|전세임대|장기전세|공공임대|임대\s*(주택\s*)?(공고|모집))/i.test(q)) return { ok: false, why: 'nomatch', hint: 'LH 임대·공공임대 공고 목록은 supply_info 도구(region 에 지역, 없으면 전국)로 확인하세요' };
        /* 목록은 청약·공고·접수를 물을 때만 — '서울 분양가 요즘 평당 얼마'·'강남구 개발 호재 뭐 있어요'에 청약 목록이 먼저 붙던 것(12/16 실제 AI 시험) */
        if (!r && /(청약|분양\s*(공고|일정|예정|하는)|공고|접수|모집)/.test(q) && !/(분양가|평당|시세|호재|개발|교통|철도|입주\s*물량)/.test(q) && /(이번\s*주|이번\s*달|다음\s*주|요즘|지금|일정|뭐\s*있|어떤\s*청약|청약\s*(일정|목록))/.test(q)) {
          const rows = (J && Array.isArray(J.rows) ? J.rows : []).filter(x => x && Array.isArray(x.rc) && x.rc[1]);
          const td = String(P.today || '').replace(/-/g, '').slice(0, 8) || new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10).replace(/-/g, '');
          const end = /이번\s*달/.test(q) ? td.slice(0, 6) + '31' : String(+td + (/다음\s*주/.test(q) ? 14 : 7));
          const md = d => `${+String(d).slice(4, 6)}/${+String(d).slice(6, 8)}`;
          const L = rows.filter(x => x.rc[1] >= td && (x.sp && x.sp[0] ? x.sp[0] : (x.r1 && x.r1[0]) || x.rc[0]) <= end).sort((a, b) => ((a.sp && a.sp[0]) || a.rc[0]).localeCompare((b.sp && b.sp[0]) || b.rc[0])).slice(0, 12);
          const lines = L.map(x => `${x.sd ? x.sd.replace(/(특별시|광역시|특별자치시|특별자치도|도)$/, '') + ' ' : ''}${x.g || ''} ${x.n} — ${x.sp && x.sp[0] ? '특별공급 ' + md(x.sp[0]) + ' · ' : ''}${x.r1 && x.r1[0] ? '1순위 ' + md(x.r1[0]) : '접수 ' + md(x.rc[0]) + '~' + md(x.rc[1])}${x.pw ? ' · 발표 ' + md(x.pw) : ''}${x.hh ? ' · ' + x.hh + '세대' : ''}`);
          return ok({ head: L.length ? `접수 중이거나 곧 접수하는 청약 ${L.length}곳(${md(td)}~${md(end)})` : `${md(td)}~${md(end)} 접수하는 청약 공고는 청약홈 목록에 없어요`, rows: lines.map((l, i) => [L[i].n, l]), ex: '청약홈 공고 기준 — 접수일·발표일은 공고문에서 다시 확인해 주세요', asOf: J.updated || '' },
            { links: [{ t: '청약 공고 모두 보기', href: 'chungyak/' }] }, [{ t: '청약홈(한국부동산원)', url: 'https://www.applyhome.co.kr/' }]);
        }
        if (!r && (!/(청약|분양|공고|접수|당첨|특별공급|특공|1순위|모집)/.test(q) || /(분양가|평당|호재|개발|입주\s*물량)/.test(q))) return nomatch();   // 청약 공고 질문이 아니면 '이 단지를 찾지 못했어요' 대신 nomatch(다른 도구 몫)
        if (!r) return { ok: false, why: 'nodata', value: { said: q, note: '청약홈 공고 목록에서 이 단지를 찾지 못했어요(접수 끝나 목록에서 빠진 공고일 수 있어요)' } };
        if (r.ask) return need(r.ask, {});
        return ok(r.card, { links: r.links, next: r.next }, [{ t: '청약홈(한국부동산원)', url: 'https://www.applyhome.co.kr/' }]);
      }
      if (kind === 'topic') {
        const AT = M(P, 'ATOP', 'JDJ_ATOPIC', './asst-topics.js'); if (!AT) return { ok: false, why: 'nodata' };
        let r = null;
        if (P.rentE && AT.danjiRent) r = await AT.danjiRent(q, [], P.rentE).catch(() => null);
        if (!r) { const r0 = G && D ? G.classify(q, D, ctx) : { top: null }; try { r = AT.answer(q, null, { last: null, log: [], dataAt: P.dataAt || '', ruleScore: r0.top ? r0.top.score : 0 }); } catch (e) { r = null; } }
        /* 전세·월세 비교 + 가진 현금·대출·금리(실제 AI 시험 12/10 J07 '현금 4억 있어'): 규칙 경로는 앞 계산 카드(wolse_conv)를 이어받지만 도구는 앞 카드가 없어 nomatch 였던 것 →
           같은 문장을 계산기(wolse_conv)로 읽어 그 값으로 이어지는 전월세 상담(전세대출 필요 금액·금리별 비용)을 계산 */
        if (!r && G && D && /(현금|가진\s*돈|모은\s*돈|대출|이자|금리)/.test(q) && /전세/.test(q) && /월세/.test(q)) {
          try {
            /* 계산기 읽기는 전세·월세 숫자가 있는 앞부분으로(뒤의 '현금 4억'·'대출 이자'가 붙으면 예산·대출 계산으로 읽혀서) — 현금·금리는 아래 이어지는 상담이 전체 문장에서 읽음 */
            const head = q.replace(/(현금|가진\s*돈|모은\s*돈|대출|이자|금리)[\s\S]*$/, '').trim();
            const st = [head, q].map(x => x && G.chatStart(x, D, ctx, { m: {}, from: {} })).find(x => x && x.id === 'wolse_conv' && x.a);
            if (st) r = AT.answer(q, { topic: 'rent', at: Date.now(), last: { sc: 'wolse_conv', a: st.a } }, { last: null, log: [], dataAt: P.dataAt || '' });
          } catch (e) { r = null; }
        }
        if (!r) { const gc = gapCard(q, G); if (gc) return gc; }
        if (r && r.need && AT.supplyFill && P.mkt) r = await AT.supplyFill(r, P.mkt).catch(() => r);
        if (!r) return nomatch();
        if (r.ask && !r.card) return need(r.ask, { say: r.say });
        const o = r.card ? ok(r.card, { say: r.say, links: r.links, next: r.ask ? r.ask.t : r.next }) : { ok: true, value: { head: clip(r.say, 200), nums: [] }, basis: [clip(r.say, 200)], asOf: '' };
        if (r.ask) o.value.ask = { t: clip(r.ask.t, 200), why: clip(r.ask.why, 300) };
        o.value.topic = r.topic; return o;
      }
      if (kind === 'life') {
        const AL = M(P, 'ALIFE', 'JDJ_ALIFE', './asst-life.js'); if (!AL || !P.life) return { ok: false, why: 'nodata' };
        if (!AL.topicOf(q)) return nomatch();
        const r = await AL.answer(q, P.life).catch(() => null); if (!r) return { ok: false, why: 'nodata' };
        if (r.ask) return need(r.ask, {});
        return r.card ? ok(r.card, { say: r.say, links: r.links }) : { ok: false, why: 'nodata' };
      }
      if (kind === 'station') {
        const S = M(P, 'STN', 'JDJ_STN', './station-near.js'); if (!S || !P.stn) return { ok: false, why: 'nodata' };
        const qq = S.detect(q) ? q : `${q} 근처 지하철역`;
        if (!S.detect(qq)) return nomatch();
        const r = await S.answer(qq, P.stn).catch(() => null); if (!r) return { ok: false, why: 'nodata' };
        if (r.ask) return need(r.ask, {});
        return r.card ? ok(r.card, { links: r.links }, [{ t: S.SRC.t, url: S.SRC.url || '' }]) : { ok: false, why: 'nodata' };
      }
      if (kind === 'home') {
        const H = M(P, 'HQ', 'JDJ_HQ', './home-query.js'); if (!H || !P.hq) return { ok: false, why: 'nodata' };
        if (!H.detect(q)) return nomatch();
        const R = await H.turn(q, null, P.hq).catch(() => null); if (!R || !R.handled) return nomatch();
        const msgs = (R.msgs || []).map(m => m.hy || m), askM = msgs.find(h => h && h.kind === 'ask');
        if (askM) return need({ key: 'cond', t: String(askM.t || '').replace(/\*\*/g, ''), why: askM.why || '', quick: askM.quick }, {});
        const t0 = msgs.map(h => String(h.t || '').replace(/\*\*/g, '')).filter(Boolean).join(' ');
        const tb = msgs.find(h => h && h.tbl);
        const v = { head: clip(t0, 300), nums: [], ex: '' };
        if (tb) v.rows = tb.tbl.rows.slice(0, 8).map(r => r.map(x => clip(x, 60)));
        return { ok: true, value: v, basis: [v.head], asOf: clip(P.hq.asOf || '', 120), src: [{ t: '국토교통부 실거래가·건축물대장', url: 'https://rt.molit.go.kr/' }] };
      }
      if (kind === 'info') {
        if (!G || !G.infoAnswer) return { ok: false, why: 'nodata' };
        const r = G.infoAnswer(q, { tool: true }); if (!r) return nomatch();
        /* 출처는 길잡이 출처표 열쇠(scenarios.json src) 또는 안내 카드에 직접 적은 {nm, url}(법령 숫자 안내 — 12/16) */
        const sr = (r.src || []).map(k => k && typeof k === 'object' ? k : P.D && P.D.src && P.D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' }));
        const o = ok(r, {}, sr); if (r.ask) o.value.ask = { t: clip(r.ask.t, 200), why: clip(r.ask.why, 300) }; return o;
      }
      if (kind === 'calc') {
        if (!G || !D || !P.calcEnv) return { ok: false, why: 'nodata' };
        /* 상가·건물·토지·농지·오피스텔·법인 주택의 취득세·양도세·중개보수·전환율·보유세(대표 12/10 22:27): 주택 계산기로 보내지 않고 종류별 공용 함수 카드(guide-core INFO id kind_*) */
        if (G.infoAnswer) { const K = G.infoAnswer(q, { tool: true }); if (K && /^kind_/.test(K.id)) { const sr = (K.src || []).map(k => D.src && D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' })); const o = ok(K, {}, sr); o.value.calc = K.id; return o; } }
        /* 주택 계산기가 맞지 않는 질문은 계산기 몫이 아님(실제 AI 대량 시험 12/10): 땅·농지·임야 양도세(주택 수를 되물음 — M2329) · 청약 계약금·중도금·전매·일정(가점 생년월일을 되물음 — M1225) */
        const qh = q.replace(/집\s*사보는|처음\s*집|무주택\S*|(?:비|非)\s*주택|주택\s*(?:외|이\s*아닌|아닌|아님|말고)/g, '');   // '주택 외 부동산 기준'(12/23 재시험 MX050 — AI 가 calc_card 에 이렇게 적어 주택 계산기 3,960만으로 감)   // '무주택'(이미 말한 조건이 붙은 질문)의 '주택'은 집 종류가 아님
        if (/(토지|땅|임야|농지|대지|나대지)/.test(q) && !/(아파트|주택|빌라|오피스텔|집)/.test(qh)) return nomatch();
        /* 전세·월세에 들어가는 세입자 돈 질문은 매매 대출 한도 계산기 몫이 아님(집값을 되묻던 것) → 안내(rule_info 전세대출 보통 한도)로 */
        if (G.infoAnswer && /(전세|월세|보증금)/.test(q) && (G.infoAnswer(q.replace(/\s*(?:현금|연봉)\s*\S+|\s*무주택/g, m => m), { tool: true }) || {}).id === 'rent_in') return nomatch();
        /* 상가·건물·오피스텔 취득세는 주택 계산기(1~3%) 몫이 아님 → 안내(rule_info 4.6%)로(부동산 종류×세금 조합 점검 12/11) */
        if (/취득세/.test(q) && /(상가|건물|빌딩|근생|근린생활|오피스텔|공장|창고|사무실|지식산업센터)/.test(q) && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(qh)) return { ok: false, why: 'nomatch', hint: '상가·건물·오피스텔 취득세는 주택 계산기가 아니라 acq_tax(kind comm·building·offi, price, houses 1)로 — 4.6%(취득세 4%·지방교육세 0.4%·농어촌특별세 0.2%)' };
        if (/(청약|분양|당첨)/.test(q) && /(계약금|중도금|잔금|전매|일정|공고|발표)/.test(q) && !/(가점|점수|몇\s*점)/.test(q)) return nomatch();
        const st = G.chatStart(q, D, ctx, { m: {}, from: {} }); if (!st.id) return nomatch();
        const sc = D.sc.find(x => x.id === st.id); if (!sc) return nomatch();
        /* calc #385: 주택 매매 대출 시나리오(대출 한도·예산·특례대출 등)는 상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차) 문장에 쓰지 않음
           ('금천구 상가 3억 대출'이 '3억 원 집이면 1억 2,000만 원'으로 나오던 것) — 대화 전체 경계는 assistant-hybrid 가 같은 모듈로 한 번 더 */
        { const DS = M(P, 'DSCOPE', 'JDJ_DSCOPE', './asst-deal-scope.js'); if (DS && DS.HOUSE_LOAN_SC[sc.id] && DS.blockOf(DS.read([q], { G }))) return nomatch(); }
        let Q = null; try { const E = await P.calcEnv(sc, st.a); Q = G.quick(sc, Object.assign({}, st.a), E); } catch (e) { Q = null; }
        const nx = G.chatNext(st, D, Q);
        const sr = ((Q && Q.card && Q.card.src) || []).map(k => D.src && D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' }));
        if (Q && Q.card && !(nx && nx.must)) {
          const o = ok(Q.card, {}, sr); o.value.calc = sc.id; o.value.calcName = clip(sc.t || sc.title || sc.id, 60);
          { const cv = cvOf(o.value.calcName || o.value.head, o.value); if (cv) o.value.calcView = cv; }   // 대출·중개보수·전세·갈아타기 등 계산기 카드 → 계산표(#440)
          if (nx) { o.value.ask = { t: clip(nx.q && nx.q.t, 200), why: G.whyAsk ? clip(G.whyAsk(nx.key, st.a || {}, null, sc.id), 300) : '' }; o.assume = [(() => {   // 실제로 쓴 기본값을 적음(대표 지인 12/27 — '아직 모르는 조건은 기본값으로'만 있어 무엇으로 계산했는지 알 수 없던 것)
              const J = JSON.stringify(Q.card || {}), r = /연\s*(\d+(?:\.\d+)?)\s*%/.exec(J), y = /(\d{1,2})\s*년\s*(?:동안|원리금|만기|상환)/.exec(J), parts = [r ? `금리 연 ${r[1]}%` : '', y ? `${y[1]}년` : ''].filter(Boolean);
              const KO = { income: '연소득을', debt: '기존 대출 월 상환액을', own: '주택 수를', price: '집값을', cash: '가진 현금을', lrate: '금리를', region: '지역을' }, nk = KO[nx.key] || '';
              return `${parts.length ? parts.join('·') + '으로 계산했어요' : '말씀하지 않은 조건은 계산기 기본값으로 계산했어요'}${nk ? ` — ${nk} 알려 주시면 다시 계산해요` : ' — 알려 주시면 다시 계산해요'}`; })()]; }
          return o;
        }
        if (nx) return need({ key: nx.key, t: nx.q && nx.q.t, why: G.whyAsk ? G.whyAsk(nx.key, st.a || {}, null, sc.id) : '', quick: nx.quick }, {});
        return { ok: false, why: 'nodata', value: { calc: sc.id } };
      }
      if (kind === 'news') {
        /* 대출 갈아타기 점검(아이디어 ③ — assets/asst-refi.js): 사용자가 말한 지금 금리·남은 대출금·기간 → 은행 공시와 한 달 차이. 은행·상품 이름 없음 */
        const AR = M(P, 'AREFI', 'JDJ_AREFI', './asst-refi.js');
        if (AR && P.newsE && AR.isRefi(q)) {
          const rr = await AR.answer(q, P.newsE).catch(() => null);
          if (rr && rr.ask) return need({ key: 'cur_rate', t: rr.ask.t, why: rr.ask.why }, {});
          if (rr && rr.card) { if (rr.none) { const o = ok(rr.card, { links: rr.links }); o.ok = false; o.why = 'nodata'; return o; } return ok(rr.card, { links: rr.links, next: rr.next }); }
        }
        const AN = M(P, 'ANEWS', 'JDJ_ANEWS', './asst-news.js'); if (!AN || !P.newsE) return { ok: false, why: 'nodata' };
        const qq = AN.topicOf(q) ? q : AN.topicOf(q + ' 알려줘') ? q + ' 알려줘' : '';
        if (!qq) return nomatch();
        const r = await AN.answer(qq, P.newsE).catch(() => null); if (!r) return { ok: false, why: 'nodata' };
        if (r.none) { const o = ok(r.card, { links: r.links }); o.ok = false; o.why = 'nodata'; return o; }
        return ok(r.card, { links: r.links, next: r.next });
      }
      return { ok: false, why: 'tool' };
    }
    return { run, KINDS };
  }
  const API = { make, KINDS, cardVal, won, mathCard, giftAcqCard, zordCard, kindRentCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_RTOOLS = API;
})(typeof window !== 'undefined' ? window : globalThis);
