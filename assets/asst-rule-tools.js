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
    market: ['시세(매매·전세·월세)', '단지·동·구·시 아파트 매매·전세·월세 시세, 전세가율, 면적대별 중간값, 예산으로 전세 갈 수 있는 곳. 예: "잠실엘스 84 전세 시세", "마포구 아파트 월세 시세"'],
    notice: ['청약 공고 일정', '단지 이름으로 청약 접수·특별공급·1순위·당첨자 발표·계약·입주 예정 날짜(청약홈 공고). 예: "디에이치 반포124 청약 언제"'],
    topic: ['이어지는 상담 계산', '상가·건물 수익률(공실·대출 포함), 재건축 분담금, 재개발 권리, 은퇴 자금·주택연금, 구별 입주 예정 물량, 전세↔월세 비교, 등기부 보는 법, 보증보험, 증여 집/현금 비교, 땅 건축 가능성. 예: "마포구 상가 8억 월세 300 수익률", "송파구 입주 물량"'],
    life: ['관리비·생활', '단지 관리비, 가까운 대형마트·백화점, 버스정류장, 주변 생활(학교·학원·병원·공원), 지역 공매 물건. 예: "은마 관리비", "헬리오시티 주변 생활"'],
    station: ['가까운 지하철역', '단지에서 가까운 지하철역과 직선 거리·걸어서 걸리는 시간(추정). 예: "은마 근처 지하철역"'],
    home: ['조건으로 집 찾기', '지역·주택 종류·거래·예산·방 수·욕실·주차·준공 연도 조건으로 실거래 단지 찾기(방 수는 확인된 것만). 예: "청담동 방 4개 아파트 매매 30억 이하"'],
    info: ['제도·용어 안내', '세금·대출·청약·임대차 제도와 용어의 공식 안내(법 조문·공식 출처). 예: "DSR이 뭐예요", "토지거래허가구역이 뭐야"'],
    calc: ['집예보 계산기', '취득세·양도세·종부세·재산세·증여세·상속세·중개보수·대출 한도·DSR·청약 가점·청약 가능 단지·전세 안전·갈아타기·내 집 마련 예산 계산. 사용자가 말한 숫자를 그대로 담은 한 문장. 예: "증여세 10억 아파트 성년 자녀 한 명", "중개보수 매매 10억"'],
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

  function make(P) {
    P = P || {};
    const G = P.G || root.JDJ_GUIDE_CORE || req('./guide-core.js');
    async function run(kind, q) {
      q = clip(q, 160);
      if (!q) return { ok: false, why: 'args' };
      const ctx = P.ctx || {}, D = P.D;
      if (kind === 'market') {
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
        const r = AN.answer(AN.isWhen(q) ? q : q + ' 청약 언제', J, P.today); if (!r) return { ok: false, why: 'nodata', value: { said: q, note: '청약홈 공고 목록에서 이 단지를 찾지 못했어요(접수 끝나 목록에서 빠진 공고일 수 있어요)' } };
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
        const sr = (r.src || []).map(k => P.D && P.D.src && P.D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' }));
        const o = ok(r, {}, sr); if (r.ask) o.value.ask = { t: clip(r.ask.t, 200), why: clip(r.ask.why, 300) }; return o;
      }
      if (kind === 'calc') {
        if (!G || !D || !P.calcEnv) return { ok: false, why: 'nodata' };
        /* 상가·건물·토지·농지·오피스텔·법인 주택의 취득세·양도세·중개보수·전환율·보유세(대표 12/10 22:27): 주택 계산기로 보내지 않고 종류별 공용 함수 카드(guide-core INFO id kind_*) */
        if (G.infoAnswer) { const K = G.infoAnswer(q, { tool: true }); if (K && /^kind_/.test(K.id)) { const sr = (K.src || []).map(k => D.src && D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' })); const o = ok(K, {}, sr); o.value.calc = K.id; return o; } }
        /* 주택 계산기가 맞지 않는 질문은 계산기 몫이 아님(실제 AI 대량 시험 12/10): 땅·농지·임야 양도세(주택 수를 되물음 — M2329) · 청약 계약금·중도금·전매·일정(가점 생년월일을 되물음 — M1225) */
        const qh = q.replace(/집\s*사보는|처음\s*집|무주택\S*/g, '');   // '무주택'(이미 말한 조건이 붙은 질문)의 '주택'은 집 종류가 아님
        if (/(토지|땅|임야|농지|대지|나대지)/.test(q) && !/(아파트|주택|빌라|오피스텔|집)/.test(qh)) return nomatch();
        /* 전세·월세에 들어가는 세입자 돈 질문은 매매 대출 한도 계산기 몫이 아님(집값을 되묻던 것) → 안내(rule_info 전세대출 보통 한도)로 */
        if (G.infoAnswer && /(전세|월세|보증금)/.test(q) && (G.infoAnswer(q.replace(/\s*(?:현금|연봉)\s*\S+|\s*무주택/g, m => m), { tool: true }) || {}).id === 'rent_in') return nomatch();
        /* 상가·건물·오피스텔 취득세는 주택 계산기(1~3%) 몫이 아님 → 안내(rule_info 4.6%)로(부동산 종류×세금 조합 점검 12/11) */
        if (/취득세/.test(q) && /(상가|건물|빌딩|근생|근린생활|오피스텔|공장|창고|사무실|지식산업센터)/.test(q) && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(qh)) return nomatch();
        if (/(청약|분양|당첨)/.test(q) && /(계약금|중도금|잔금|전매|일정|공고|발표)/.test(q) && !/(가점|점수|몇\s*점)/.test(q)) return nomatch();
        const st = G.chatStart(q, D, ctx, { m: {}, from: {} }); if (!st.id) return nomatch();
        const sc = D.sc.find(x => x.id === st.id); if (!sc) return nomatch();
        let Q = null; try { const E = await P.calcEnv(sc, st.a); Q = G.quick(sc, Object.assign({}, st.a), E); } catch (e) { Q = null; }
        const nx = G.chatNext(st, D, Q);
        const sr = ((Q && Q.card && Q.card.src) || []).map(k => D.src && D.src[k]).filter(Boolean).map(x => ({ t: x.nm, url: x.url || '' }));
        if (Q && Q.card && !(nx && nx.must)) {
          const o = ok(Q.card, {}, sr); o.value.calc = sc.id; o.value.calcName = clip(sc.t || sc.title || sc.id, 60);
          if (nx) { o.value.ask = { t: clip(nx.q && nx.q.t, 200), why: G.whyAsk ? clip(G.whyAsk(nx.key, st.a || {}, null, sc.id), 300) : '' }; o.assume = ['아직 모르는 조건은 계산기 기본값으로 계산했어요 — 알려 주시면 다시 계산해요']; }
          return o;
        }
        if (nx) return need({ key: nx.key, t: nx.q && nx.q.t, why: G.whyAsk ? G.whyAsk(nx.key, st.a || {}, null, sc.id) : '', quick: nx.quick }, {});
        return { ok: false, why: 'nodata', value: { calc: sc.id } };
      }
      if (kind === 'news') {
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
  const API = { make, KINDS, cardVal, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_RTOOLS = API;
})(typeof window !== 'undefined' ? window : globalThis);
