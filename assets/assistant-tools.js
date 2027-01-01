/* 집예보 AI 비서 '허용 도구 목록' — 혼합형 1단계(engine #141·#142).
   언어모델 계획(assets/llm-gateway.js)은 이 목록에 있는 도구만, 정해진 인자 모양으로만 부를 수 있어요. 목록 밖 도구·이상한 인자는 거부해요(validate).
   도구는 모두 이미 쓰고 있는 검증된 엔진을 그대로 불러요(새 계산식을 만들지 않음):
     단지 찾기·최근 실거래·단지 비교 → assets/ask-core.js·mine-core.js(국토교통부 실거래)
     양도세·취득세·종부세 → tax/tax-engine.js(calcCGT·acqTax·compTax) · 조정대상지역 → tax/adjusted-areas.js
     대출 한도·이자 → assets/loan-core.js(limit) · 중개보수 → loan-core brokerSale
     갈아타기 순자금 → 위 결과를 더하고 빼기만 · 규제(토지거래허가·투기과열) → assets/reg-zones.js
     청약·재개발 단계 → assets/guide-core.js solve(길잡이와 같은 계산)
     거래량(단독·다가구 매매·전월세, 분양권·입주권) → assets/volume-core.js query(국토교통부 실거래 신고 건수)
   돌려주는 모양: { ok:true, value:{…}, basis:['근거'], asOf:'기준일', assume:['가정'], src:[{t, url}] } · 못 하면 { ok:false, why, need:[칸] }
   금액 단위: 만원(세금 엔진 결과는 원 → 만원으로 바꿔 함께 둠). 브라우저 window.JDJ_ATOOLS, node require 둘 다. */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? require(p) : null);
  const ISO = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const YM = /^(19|20)\d\d-(0[1-9]|1[0-2])$/;
  const YY = /^(19|20)\d\d$/;

  /* ---------- 인자 모양 ---------- */
  const T_ = {
    str: (v, s) => typeof v === 'string' && v.trim().length >= 1 && v.length <= ((s && s.max) || 40) && !/[<>{}]/.test(v),
    money: v => Number.isInteger(v) && v > 0 && v < 10000000,
    int: (v, s) => (s.dec ? (typeof v === 'number' && isFinite(v) && Math.round(v * 100) === Math.round(v * 100 * 1e6) / 1e6) : Number.isInteger(v)) && v >= (s.min == null ? 0 : s.min) && v <= (s.max == null ? 999 : s.max),
    when: v => typeof v === 'string' && (ISO.test(v) || YM.test(v) || YY.test(v)),
    enum: (v, s) => (s.opts || []).indexOf(v) >= 0,
    code: v => typeof v === 'string' && /^\d{5}$/.test(v),
    danji: v => !!v && typeof v === 'object' && /^\d{5}$/.test(String(v.code || '')) && typeof v.apt === 'string' && v.apt.length <= 40,
    addr: v => typeof v === 'string' && v.trim().length >= 4 && v.length <= 100 && !/[<>{}]/.test(v),   // 주소 한 줄(도로명·지번 — parcel_info)
    q: v => typeof v === 'string' && v.trim().length >= 2 && v.length <= 160 && !/[<>{}]/.test(v)   // 규칙 상담 도구에 넘기는 짧은 질문 한 문장(대표 12/10 10:41 — 모든 자료·계산기 연결)
  };
  /* 도구 목록 — 이름: { t 쉬운 이름, args {이름: {type, req, …}}, run(args, E) } */
  const TOOLS = {};
  const won = (m) => { m = Math.round(+m || 0); const neg = m < 0; m = Math.abs(m); const e = Math.floor(m / 10000), r = m % 10000; return (neg ? '-' : '') + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const man = w => Math.round((+w || 0) / 10000);
  /* #440 계산표(calcView — 대표 12/20·12/22 '어떻게 계산했는지 숨길 이유 없다'): 계산 엔진이 낸 값만 그대로 글로(원 → 만 원 반올림 표기만). 화면은 assets/answer-render.js calcViewsH */
  const wonW = w => man(w) === 0 ? '0원' : won(man(w));
  const cvRow = (label, w, note) => ({ label, value: typeof w === 'string' ? w : wonW(w), note: note || '' });
  const cvM = (label, m, note) => ({ label, value: typeof m === 'string' ? m : (Math.round(m) === 0 ? '0원' : won(m)), note: note || '' });   // 만 원 단위 값
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const isoKo = iso => ISO.test(String(iso || '')) ? `${iso.slice(0, 4)}년 ${+iso.slice(5, 7)}월 ${+iso.slice(8, 10)}일` : String(iso || '');
  const lastDay = (y, m) => new Date(Date.UTC(+y, +m, 0)).getUTCDate();
  /** 'YYYY'·'YYYY-MM'·'YYYY-MM-DD' → 날짜 + 가정 글(달만이면 그달 말일, 해만이면 그해 12월 31일 — 보유 기간을 짧게 잡는 쪽) */
  function dateOf(v) {
    if (ISO.test(v)) return { d: v, assume: '' };
    if (YM.test(v)) { const d = `${v}-${String(lastDay(v.slice(0, 4), v.slice(5, 7))).padStart(2, '0')}`; return { d, assume: `산 날은 달만 알려 주셔서 그달 마지막 날(${isoKo(d)})로 계산했어요` }; }
    if (YY.test(v)) return { d: `${v}-12-31`, assume: `산 날은 해만 알려 주셔서 그해 12월 31일로 계산했어요(보유 기간을 짧게 잡은 쪽이에요)` };
    return { d: '', assume: '' };
  }
  /** '…을/를' 조사 */
  const J0 = w => { w = String(w || ''); const c = w.charCodeAt(w.length - 1), j = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : /[136780]$/.test(w) ? 1 : 0; return w + (j ? '을' : '를'); };
  /** 문장에서 단지 이름 부분만 + 평형 힌트 — ask-core nameText 그대로(길잡이 guide.js 도 같은 규칙) */
  function danjiText(t, AC) { AC = AC || req('./ask-core.js'); return AC && AC.nameText ? AC.nameText(t) : { name: '', hint: null }; }
  const sdOf = code => /^11/.test(code) ? '서울' : /^41/.test(code) ? '경기' : /^28/.test(code) ? '인천' : '그 밖의 지역';

  /* 단지 찾기: 이름 → 한 곳(시·군·구·동 함께) 또는 후보 여럿(되묻기)
     같은 이름 단지가 여럿이어도 한 곳의 거래가 다음 곳의 2배 이상(10건 이상)이면 그 단지로 먼저 보고 value.note 로 알림
     (12/16 실제 AI 시험 coverage-v1 C057 '은마 전세가율 얼마예요' — 강남구 대치동 은마 202건·대구 태전동 은마 1건인데 되묻고 미룸) */
  TOOLS.danji_find = { t: '단지 찾기', d: '단지 이름이 들어간 질문(시세·매매·전세·전세가율·최고가·비교)이면 지역 시세 도구(market_lookup)보다 먼저 이 도구로 단지를 찾고, 그 결과(value)를 recent_trades·danji_compare 의 danji·a·b·c 인자에 그대로 넣어요. value.note 가 있으면(같은 이름 단지가 여럿이라 거래가 가장 많은 곳으로 고름) 답에 그 사실을 한 줄로 전하고 되묻지 말고 바로 답해요. name 에는 사용자가 말한 단지 이름만. region 에는 대화의 지역(동·시·군·구 — 예: 상계동, 노원구)을 넣어요(같은 이름 단지가 여러 곳일 때 그 지역 단지로).',
    args: { name: { type: 'str', req: 1 }, region: { type: 'str' } },
    async run(a, E) {
      let r = await E.findDanji(a.name);
      const sg = c => (E.sggName && E.sggName(c)) || '';
      /* 지역 대조(평가 2회차 12/26 d14 '제주시 외도일동 부영(2차)' → 서울 목동 부영2 · d01 순천 중흥에스-클래스3단지 → 남양주 평내마을중흥):
         region 을 말했는데 찾은 단지가 그 지역이 아니면 그 단지로 답하지 않음 — 후보 중 그 지역 단지, 없으면 '지역 + 이름'으로 다시 찾고, 그래도 없으면 못 찾았다고(동 통계로 대신 답하지 않게) */
      const rg0 = String(a.region || '').replace(/\s+/g, ''), inRg = d => { if (!rg0 || !d) return true; const g = sg(d.code).replace(/\s+/g, ''), gs = g.replace(/(시|군|구)$/, ''), sd = sdOf(String(d.code || ''));
        return (d.dong && rg0.indexOf(String(d.dong)) >= 0) || (g && (rg0.indexOf(g) >= 0 || (gs.length >= 2 && rg0.indexOf(gs) >= 0) || g.indexOf(rg0.replace(/(특별자치시|특별시|광역시|특별자치도|도)$/, '')) >= 0)); };
      if (rg0 && r && r.pick && !inRg(r.pick)) { const c2 = (r.cands || []).filter(inRg); r = c2.length === 1 ? Object.assign({}, r, { pick: c2[0], cands: [] }) : c2.length ? Object.assign({}, r, { pick: null, cands: c2 }) : null;
        if (!r) { const r2 = await Promise.resolve(E.findDanji(`${a.region} ${a.name}`)).catch(() => null); r = r2 && ((r2.pick && inRg(r2.pick)) || (r2.cands || []).some(inRg)) ? Object.assign({}, r2, { pick: r2.pick && inRg(r2.pick) ? r2.pick : null, cands: (r2.cands || []).filter(inRg) }) : null; } }
      else if (rg0 && r && !r.pick && (r.cands || []).length && !(r.cands || []).some(inRg)) { const r2 = await Promise.resolve(E.findDanji(`${a.region} ${a.name}`)).catch(() => null); r = r2 && ((r2.pick && inRg(r2.pick)) || (r2.cands || []).some(inRg)) ? Object.assign({}, r2, { pick: r2.pick && inRg(r2.pick) ? r2.pick : null, cands: (r2.cands || []).filter(inRg) }) : null; }
      /* 이름이 다른 단지를 고른 경우(7회차 d13 '상남동 성원' → 같은 동의 '대동'): 이름이 맞지 않으면 그 결과를 버리고 지역 단지 목록에서 이름으로 다시 찾음 — 그래도 없으면 못 찾았다고 */
      { const MCn = E.M || root.JDJ_MINE || req('./mine-core.js'), nn = x => (MCn && MCn.normName ? MCn.normName(String(x || '')) : String(x || '').replace(/[\s()·\-]/g, '')).toLowerCase(), q1 = nn(String(a.name || '').replace(/아파트$/, ''));
        const AKC = root.JDJ_ASK_CORE || (typeof require === 'function' ? (() => { try { return require('./ask-core.js'); } catch (e) { return null; } })() : null), AL = (AKC && AKC.ALIAS) || {}, alq = Object.keys(AL).find(k => nn(k) === q1), q2 = alq ? nn(AL[alq]) : '';   // 줄임말(마래푸 → 마포래미안푸르지오)은 그 이름으로 대조
        const okName = d => { const n1 = nn(d && d.apt); return !q1 || /\d/.test(q1) || n1.indexOf(q1) >= 0 || q1.indexOf(n1) >= 0 || (q2 && (n1.indexOf(q2) >= 0 || q2.indexOf(n1) >= 0)); };
        if (rg0 && r && r.pick && !okName(r.pick)) r = (r.cands || []).filter(okName).length ? Object.assign({}, r, { pick: null, cands: (r.cands || []).filter(okName) }) : null;
        /* 후보 목록에도 같은 대조(8회차 d13-2 운영: '성원'이 서울 후보만 → '상남동, 창원시 성산구 성원' 다시 찾기의 첫 조각이 지역 낱말('상남동')이라 후보가 [동성, 대동] →
           아래 '대화 지역으로 고르기'가 이름 대조 없이 대동을 고름). 이름이 맞는 후보만 남기고, 없으면 지역 단지 목록에서 이름으로 다시 찾음 */
        else if (rg0 && r && !r.pick && (r.cands || []).length && (r.cands || []).some(d => !okName(d))) { const c3 = r.cands.filter(okName); r = c3.length ? Object.assign({}, r, { cands: c3 }) : null; } }
      /* 그 지역 단지 목록에서 직접 찾기(평가 2회차 d06 '전민동 엑스포'·d08 '아름동 대우푸르지오(10단지)'·d13 '상남동 성원': 흔한 이름이라 전국 검색 후보 6곳에 그 지역 단지가 없어
         동 통계로 대신 답하던 것) — 지역(구·동)의 단지 시세 목록(price/{구})에서 이름이 맞는 단지, 여럿이면 동이 맞는 곳·거래 많은 곳 */
      if (rg0 && (!r || (!r.pick && !(r.cands || []).some(inRg))) && E.loadUnits && E.G && E.G.extract) {
        try { const ex = E.G.extract(String(a.region), { sgg: E.sggList || [], sido: E.sidoList || [] }), code = ex && ex.region && ex.region.code;
          if (code) { const MC = E.M || root.JDJ_MINE || req('./mine-core.js'), nz = x => (MC && MC.normName ? MC.normName(String(x || '')) : String(x || '').replace(/[\s()·\-]/g, '')).toLowerCase();
            const q0 = nz(String(a.name).replace(/아파트$/, '')), qd = q0.replace(/(\d+)단지/, '$1'), units = await E.loadUnits(code), by = new Map();
            for (const u of units || []) { if (!u || u[0] !== code) continue; const n0 = nz(u[2]), n1 = n0.replace(/(\d+)단지/, '$1'); if (!(n0 === q0 || n1 === qd || (q0.length >= 2 && (n0.indexOf(q0) >= 0 || n1.indexOf(qd) >= 0)))) continue;
              const k = [u[1], u[2], u[8] || ''].join('|'), c = by.get(k) || { code, dong: u[1], apt: u[2], jibun: String(u[8] || ''), sd: ((E.sidoList || []).find(x => x.name === ((E.sggList || []).find(g => g.code === code) || {}).sido) || {}).id, n: 0, exact: n0 === q0 || n1 === qd }; c.n += +u[5] || 0; by.set(k, c); }
            let L = [...by.values()]; const inD = L.filter(c => c.dong && rg0.indexOf(String(c.dong)) >= 0); if (inD.length) L = inD; const ex1 = L.filter(c => c.exact); if (ex1.length) L = ex1;
            L.sort((x, y) => y.n - x.n);
            if (L.length === 1) r = { pick: L[0], cands: [], local: true };   /* 여러 곳이면 거래 수로 고르지 않고 되물음(독립 검증 #612 08:35Z — '거래 3배' 자동 선택은 같은 단지 확인이 아님) */
            else if (L.length > 1) r = { pick: null, cands: L.slice(0, 4) }; } } catch (e) {} }
      if (!r || (!r.pick && !(r.cands || []).length)) return { ok: false, why: 'notfound', value: { name: a.name, region: a.region || undefined, msg: `${a.region ? a.region + '에서 ' : ''}'${a.name}' 단지를 찾지 못했어요 — 못 찾았다고 밝히고 정확한 단지 이름(또는 지번·동)을 물어보세요. 동·구 통계로 대신 답하지 마세요` } };
      let pick = r.pick, note = '';
      /* 같은 이름 단지가 여러 곳이면 대화 지역(region)으로 고름(5차 뒤 운영 J5 — 상계동 후보 '벽산'을 이름만으로 찾아 성동·노원·금천 4곳 되묻기가 되고 왕복이 늘어 답이 끊기던 것) — 지역에 맞는 곳이 한 곳일 때만 */
      if (!pick && a.region && (r.cands || []).length) {
        const rg = String(a.region).replace(/\s+/g, ' '), hit = f => (r.cands || []).filter(f);
        let m = hit(x => x.dong && rg.indexOf(x.dong) >= 0); if (m.length !== 1) m = hit(x => { const g = sg(x.code); return g && rg.indexOf(g) >= 0 && (!m.length || m.indexOf(x) >= 0); });
        if (m.length === 1) { pick = m[0]; note = `'${a.name}' 이름의 단지가 여러 곳이라 대화 지역의 ${sg(pick.code)} ${pick.dong} ${J0(pick.apt)} 봤어요 — 다른 단지면 알려 주세요`; }
      }
      if (!pick) {
        const cs = (r.cands || []).slice().sort((x, y) => (+y.n || 0) - (+x.n || 0)), top = cs[0], nx = cs[1];
        const nm = x => String((x && x.apt) || '').replace(/[\s\-·()]/g, '').toLowerCase(), same = top && cs.every(x => nm(x) === nm(top));   // 이름이 똑같은 단지들일 때만(비슷한 다른 이름 후보는 그대로 되묻기)
        if (false && same && +top.n >= 10 && (!nx || +top.n >= (+nx.n || 0) * 2)) {   /* 같은 이름 여러 곳을 거래 수로 자동 선택하던 것 끔(독립 검증 #612 07:36Z — 틀린 후보로 자동 전환 금지) — 지역으로 하나가 될 때만 고름 */
          pick = top;
          note = `'${a.name}' 이름의 단지가 ${cs.length}곳이라 최근 거래가 가장 많은 ${sg(top.code)} ${top.dong} ${J0(top.apt)} 먼저 봤어요(다른 곳: ${cs.slice(1, 3).map(d => `${sg(d.code) || sdOf(d.code)} ${d.dong}`.trim()).join('·')}) — 다른 단지면 알려 주세요`;
        }
        else return { ok: false, why: 'many', value: { name: a.name, cands: r.cands.slice(0, 4).map(d => ({ code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, sd: d.sd, gu: sg(d.code), n: d.n })) } };
      }
      /* 같은 이름 단지가 다른 지역에도 있는데(alts) 사용자가 지역을 말하지 않았으면 거래 많은 곳으로 고르지 않고 되물음 */
      if (r.dominant && !rg0 && Array.isArray(r.alts) && r.alts.length) return { ok: false, why: 'many', value: { name: a.name, cands: [pick].concat(r.alts).slice(0, 4).map(d => ({ code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, sd: d.sd, gu: sg(d.code), n: d.n })) } };
      const d = pick;
      if (!note && r.dominant) note = `'${a.name}' 이름의 단지가 여러 곳이라 최근 거래가 가장 많은 ${sg(d.code)} ${d.dong} ${J0(d.apt)} 먼저 봤어요 — 다른 단지면 알려 주세요`;
      const value = { code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun, sd: d.sd, gu: sg(d.code), said: a.name, n: d.n, loose: !!r.loose };
      if (note) value.note = note;
      return { ok: true, value,
        basis: [`'${a.name}' → ${sg(d.code)} ${d.dong} ${d.apt}(국토교통부 실거래 신고 이름)`], asOf: E.dataAt || '', assume: note ? ['같은 이름 단지 중 거래가 가장 많은 곳으로 골랐어요'] : r.loose ? [`이름이 똑같은 단지가 없어 가장 비슷한 ${sg(d.code)} ${d.dong} ${J0(d.apt)} 골랐어요 — 다른 단지면 알려 주세요`] : [], src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] };
    } };

  /* 같은 평형 전세(공개 전월세 자료 rent/{구}.json — 화면 asst-card.js jeonse 와 같은 칸): 최근 전세 중간값·전세가율.
     전세가율은 자료에 엔진이 낸 값(jr: 같은 평형 최근 매매 중간값 ÷ 전세 중간값)이 있으면 그대로, 없으면 같은 3개월 안의 전세 중간값 ÷ 매매 중간값(매매가 최근 3개월 값일 때만) */
  const RLAST = new Map();   // 구 코드 → 전월세 계약 행 마지막 날(YYYYMMDD) Promise
  async function jeonseOf(d, band, sale, E, pu, punits) {
    if (!E || !(E.loadRentDj || E.loadRent)) return null;
    let R = null; try { R = await (E.loadRentDj ? E.loadRentDj(d.code, d.dong, d.apt) : E.loadRent(d.code)); } catch (e) { R = null; }
    if (!R || !Array.isArray(R.units) || !/^\d{6}$/.test(String(R.m0 || ''))) return null;
    const same = R.units.filter(x => x && x[0] === d.dong && x[1] === d.apt && x[2] === band);
    const u = same.find(x => !d.jibun || String(x[3]) === String(d.jibun)) || same[0]; if (!u) return null;
    const S = u[7], x11 = u[11] || {}, ymAt = i => { const y = Math.floor(R.m0 / 100), m = R.m0 % 100 - 1 + i; return String((y + Math.floor(m / 12)) * 100 + (m % 12) + 1); };
    let now = null, at = '';
    if (Array.isArray(S) && S.length >= 2) { const start = +S[0] || 0, vals = S.slice(1); let li = vals.length - 1; while (li >= 0 && !(vals[li] > 0)) li--; if (li >= 0) { now = vals[li]; at = ymAt(start + li); } }
    const jr = x11.jr && x11.jr.r > 0 ? x11.jr : null, out = { jeonse: now, at, rentTo: String(R.to || ''), ratio: null };
    /* 전월세 실제 계약 통계(12/26 P0 '은마 요즘 전세 얼마'에 매매 34억·16건으로 답하던 것): 끝 날 = 그 구 전월세 자료 마지막 계약일(R.last), 최근 3개월·1년 전세·월세 건수·가운데값, 마지막 전세·월세 계약 */
    { const L = Array.isArray(u[10]) ? u[10].filter(r => Array.isArray(r) && r[0]) : [], TLp = root.JDJ_TLIST || req('./trade-list.js');
      let end = /^\d{8}$/.test(String(R.last || '')) ? +R.last : 0; if (!end) L.forEach(r => { if (+r[0] > end) end = +r[0]; });
      if (end && TLp && TLp.periodFrom) { const f3 = +TLp.periodFrom(String(end), 3), f12 = +TLp.periodFrom(String(end), 12), md = a => { const x = a.slice().sort((p, q) => p - q), n = x.length; return n ? (n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2) : null; };
        const J = L.filter(r => !(+r[4] > 0) && +r[3] > 0), W = L.filter(r => +r[4] > 0), win = (A, f) => A.filter(r => +r[0] >= f && +r[0] <= end);
        const st = (A, f) => { const x = win(A, f); return { n: x.length, nNew: x.filter(r => r[5] === 0).length, nRenew: x.filter(r => r[5] === 1).length, med: md(x.map(r => +r[3])), mon: md(x.map(r => +r[4]).filter(v => v > 0)) }; };
        const lastOf = A => { const r = A.slice().sort((p, q) => q[0] - p[0])[0]; return r ? { date: String(r[0]), dep: +r[3], mon: +r[4] || 0, renew: r[5] === 1 ? '갱신' : r[5] === 0 ? '신규' : '' } : null; };
        out.rent = { from3: String(f3), from12: String(f12), to: String(end), j3: st(J, f3), j12: st(J, f12), w3: st(W, f3), w12: st(W, f12), lastJ: lastOf(J), lastW: lastOf(W) };
        /* 대표값 = 신규 계약(rep-core rentRep — 지도 말풍선·카드·거래 목록과 같은 함수), 기간 끝 = 그 구 전월세 자료 마지막 계약일(구 안 모든 단지 계약 중 가장 늦은 날)
           (지도 담당 12/27 08:20Z 해운대 더샵센텀파크1차 84㎡대: 지도 신규 10건 6억 5,000만 · AI 는 갱신 포함 29건 5억 6,000만 · 창이 하루 밀림 09.25~12.24) */
        const RC = root.JDJ_REP || req('./rep-core.js');
        if (RC && RC.rentRep && RC.window) { let gEnd = /^\d{8}$/.test(String(R.rlast || '')) ? String(R.rlast) : '';   // rlast = 구 전월세 계약 행의 마지막 계약일(자료에 있으면) — 없으면 받은 행 중 가장 늦은 날(meta last 는 행에 없는 계약까지 셈: 해운대 12.24 · 행 12.23)
          /* 단지 조각 파일(rent/q)이면 조각 안 행의 마지막 날이 구 전체보다 이를 수 있음(7회차 기준일 10턴 — d04-2 '~2026.12.21'·구 전체 12.23): 구 전체 파일의 계약 행 마지막 날을 한 번 셈(구마다 한 번, 기억) */
          if (!gEnd && Array.isArray(R.q) && E.loadRent) { const c0 = String(d.code || ''); if (!RLAST.has(c0)) RLAST.set(c0, Promise.resolve(E.loadRent(c0)).then(F => { let m = ''; for (const x of (F && F.units) || []) { const L3 = x && Array.isArray(x[10]) ? x[10] : null; if (L3) for (const rr of L3) { const dd = String(rr && rr[0] || ''); if (/^\d{8}$/.test(dd) && dd > m) m = dd; } } return m; }).catch(() => ''));
            gEnd = await RLAST.get(c0) || ''; }
          if (!gEnd) for (const x of R.units) { const L2 = x && Array.isArray(x[10]) ? x[10] : null; if (L2) for (const r of L2) { const dd = String(r && r[0] || ''); if (/^\d{8}$/.test(dd) && dd > gEnd) gEnd = dd; } }
          const win = RC.window(gEnd || String(end)), rows = L.map(r => ({ date: String(r[0]), dep: +r[3], mon: +r[4] || 0, renew: r[5] === 1 ? '갱신' : r[5] === 0 ? '신규' : '' }));
          const rr = win ? RC.rentRep(rows, win) : null; if (rr) out.rent.rep = { j: rr.j, w: rr.w, to: win.to }; } } }
    /* 전세가율 하나(대표 원칙 12/26): 지도 카드·내 집과 같은 함수(JDJ_PRICE.jrCalc — 매매·전세 같은 3개월·같은 평형 가운데값, 모자라면 1년) */
    const PS = root.JDJ_PRICE || (typeof window === 'undefined' ? req('./price-sheet.js') : null), TL0 = root.JDJ_TLIST || req('./trade-list.js'), g0 = String(d.code || '');
    if (PS && PS.RECX && TL0 && TL0.REC && !PS.RECX[g0] && TL0.REC[g0]) PS.RECX[g0] = TL0.REC[g0];
    const jc = pu && PS && typeof PS.jrCalc === 'function' ? (() => { try { return PS.jrCalc(pu, punits || [], Array.isArray(u[10]) ? u[10] : []); } catch (e) { return null; } })() : null;
    if (jc) { out.ratio = { pct: Math.round(jc.r * 100), sale: jc.sale, jeonse: jc.jeonse, at: String(jc.to).slice(0, 6), from: jc.from, to: jc.to, ns: jc.ns, nj: jc.nj, months: jc.months, few: jc.few, how: PS.jrSay(jc) }; out.jeonse = jc.jeonse; out.at = String(jc.to).slice(0, 6); return out; }
    if (jr) out.ratio = { pct: Math.round(jr.r * 1000) / 10, sale: jr.s, jeonse: jr.j, at: String(jr.at || ''), how: '같은 평형 최근 전세 중간값 ÷ 매매 중간값(집예보 전월세 자료 값)' };
    else if (now && sale && sale.price > 0 && !sale.lastOnly && at && sale.at && Math.abs((+at.slice(0, 4) * 12 + +at.slice(4)) - (+String(sale.at).slice(0, 4) * 12 + +String(sale.at).slice(4))) <= 2)
      out.ratio = { pct: Math.round(now / sale.price * 1000) / 10, sale: sale.price, jeonse: now, at, how: '같은 평형 최근 전세 중간값 ÷ 최근 3개월 매매 중간값' };
    if (!now && !out.ratio) return null;
    return out;
  }
  /** 같은 단지 행 찾기: 구 코드·동·이름·지번이 모두 맞는 행, 없으면 구 코드·이름만 맞는 행(지번·동을 AI 가 다르게 옮겼을 때 — 지번 묶음이 여럿이면 거래가 가장 많은 묶음) */
  function danjiRows(units, d) {
    const all = (units || []).filter(u => u && u[0] === d.code);
    let rows = all.filter(u => u[1] === d.dong && u[2] === d.apt && (!d.jibun || String(u[8]) === String(d.jibun)));
    if (rows.length) return { rows, fixed: false };
    const nm = all.filter(u => u[2] === d.apt);
    if (!nm.length) return { rows: [], fixed: false };
    const g = new Map(); nm.forEach(u => { const k = u[1] + '|' + u[8]; if (!g.has(k)) g.set(k, []); g.get(k).push(u); });
    rows = [...g.values()].sort((x, y) => y.reduce((s, u) => s + (+u[5] || 0), 0) - x.reduce((s, u) => s + (+u[5] || 0), 0))[0];
    return { rows, fixed: true };
  }

  /* 최근 실거래: 단지 → 평형 하나(말한 평형, 없으면 84㎡대) 최근 3개월 중간값·최근 거래 3건·1년 범위 + 같은 평형 전세 중간값·전세가율(jeonseRatio)
     12/16 coverage-v1 C013 '래미안대치팰리스 최고가' nodata: 84㎡대가 최근 3개월 거래가 없어(대치동 토지거래허가) 3개월 중간값 0 → 실패로 끝남.
     → 평형을 말하지 않았으면 최근 3개월 거래가 있는 평형으로, 말했으면(또는 모든 평형이 없으면) 마지막 실거래 달 값(M.lastDeal — 단지 화면과 같은 값)과 그 사실 */
  /** 단지 한 평형 '최근 3개월'(시·군·구 공개 자료 마지막 계약일부터 거꾸로 3개월, 이번 달 신고 중 포함 — 메인 12/26):
      지도·내 집 공용 함수 JDJ_PRICE.bandRecent(u, 3, units)가 있으면 그 값(지도 담당 PR), 없으면 같은 규칙의 trade-list recent3 → { from, to('YYYYMMDD'), n, med } */
  function recent3Of(u, units, E) {
    const PS = root.JDJ_PRICE, TL0 = root.JDJ_TLIST || req('./trade-list.js'), g0 = String(u && u[0] || '');
    /* bandRecent 는 시세 시트의 신고 중 계약(RECX)으로 구 마지막 계약일을 정함 — 비서 화면은 trade-list REC 로 받아 두므로 넘겨 줌(안 넘기면 11.30 처럼 지난달 말로 셈) */
    if (PS && PS.RECX && TL0 && TL0.REC && !PS.RECX[g0] && TL0.REC[g0]) PS.RECX[g0] = TL0.REC[g0];
    if (PS && typeof PS.bandRecent === 'function') { try { const b = PS.bandRecent(u, 3, units); if (b && b.to) return { from: String(b.from).replace(/\D/g, ''), to: String(b.to).replace(/\D/g, ''), n: +b.n || 0, med: b.med }; } catch (e) {} }
    const TLq = root.JDJ_TLIST || req('./trade-list.js'); return TLq && TLq.recent3 ? TLq.recent3(u, null, ((E && E.months) || []).slice(-1)[0]) : null;
  }
  TOOLS.recent_trades = { t: '최근 실거래', d: '단지 하나의 매매 시세·최근 거래·최고가(신고가)와 같은 평형 전세 중간값(value.jeonse)·전세가율(value.jeonseRatio.pct %)을 함께 돌려줘요 — 단지 전세 시세·전세가율 질문도 이 도구로. 달을 말한 기간·월별 정리는 from·to·deal. danji 는 danji_find 결과 value 그대로, area 는 전용㎡(34평이면 84). value.lastOnly 면 최근 3개월 거래가 없어 마지막 실거래 달 값이라고 밝혀요.',
    args: { danji: { type: 'danji', req: 1 }, area: { type: 'int', min: 20, max: 300 }, from: { type: 'when', desc: '달력 기간 시작 YYYY-MM("2026년 1월부터 12월까지"는 from 2026-01 · to 2026-12, "작년"·"2025년"은 그 해 1월~12월). 월별 표·그 기간 거래 목록을 함께 줘요.' }, to: { type: 'when', desc: '끝 YYYY-MM(비우면 오늘)' }, deal: { type: 'enum', opts: ['sale', 'jeonse', 'wolse', 'rent'], desc: 'from 과 함께: 매매·전세·월세·전월세 모두. 둘을 견주면 따로 두 번' } },
    async run(a, E) {
      if (a.from) { const V = HYM(), AQ = root.JDJ_AREQ || req('./asst-req.js'), AR = a.area && AQ ? AQ.rangeOf({ area: a.area }, 'apt') : null, b = AR ? AQ.bounds(AR) : null;   // 달력 기간(12/31): 매매·전월세 월별 표 + 거래 목록
        return V.rangeRun({ k: a.deal && a.deal !== 'sale' ? 'rent' : 'apt', lease: a.deal === 'jeonse' || a.deal === 'wolse' ? a.deal : '', from: a.from, to: a.to, code: a.danji.code, dong: a.danji.dong, name: a.danji.apt, jibun: a.danji.jibun, AB: b ? { alabel: AR.label, amin: b.amin || undefined, amax: b.amax || undefined } : null }, E); }
      const units = await E.loadUnits(a.danji.code);
      { const TLp = root.JDJ_TLIST || req('./trade-list.js'); if (TLp && TLp.preSupply && E.loadAux) await TLp.preSupply(a.danji.code, p => Promise.resolve(E.loadAux(p))); }   // 평형(공급면적) — 대표 12/20 13:12
      /* 이번 달(신고 중) 계약(price_recent) — 지도·내 집과 같은 '가장 최근 계약'(#654 값 일치 점검 A: 은마 74㎡대 AI 가 11.23 에서 멈추고 화면은 2026.12.08) */
      { const TLp = root.JDJ_TLIST || req('./trade-list.js'); if (TLp && TLp.preRecent && E.loadAux) await TLp.preRecent(String(a.danji.code), p => Promise.resolve(E.loadAux(p))).catch(() => null); }
      const DR = danjiRows(units, a.danji), rows = DR.rows;
      if (!rows.length) return { ok: false, why: 'nodata' };
      const dj = DR.fixed ? Object.assign({}, a.danji, { dong: rows[0][1], jibun: String(rows[0][8] || '') }) : a.danji;
      let band = E.A.pickBand({ bands: rows }, a.area ? { area: a.area } : null), u = rows.find(x => x[3] === band) || rows[0];
      let sm = E.M.bandSummary(u, E.months), moved = '';
      if ((!sm || !sm.price) && !a.area) {
        const alt = rows.filter(x => x !== u).map(x => ({ x, s: E.M.bandSummary(x, E.months) })).filter(o => o.s && o.s.price > 0).sort((p, q) => (q.s.cnt12 || 0) - (p.s.cnt12 || 0))[0];
        if (alt) { moved = `${u[3]}는 최근 3개월 거래가 없어 거래가 있는 ${alt.x[3]} 기준이에요`; u = alt.x; sm = alt.s; }
      }
      let lastOnly = false;
      if (sm && !sm.price && E.M.lastDeal) {
        const ld = E.M.lastDeal(u, E.months);
        if (ld && ld.price > 0) { sm = Object.assign({}, sm, { price: ld.price, at: String(ld.at), stale: true }); lastOnly = true; }
      }
      if (!sm || !sm.price) return { ok: false, why: 'nodata' };
      const TLr = root.JDJ_TLIST || req('./trade-list.js'), ur = TLr && TLr.tradesWithRecent ? Object.assign(u.slice(), { 11: TLr.tradesWithRecent(u) }) : u;   // 이번 달(신고 중) 계약까지(대표 12/20, price_recent)
      const all = E.M.trades(ur) || [], tr = all.slice(0, 3);
      /* 신고가 질문(실제 AI 대량 시험 12/10 M0157 '최근에 신고가 나왔어?'에 답하지 못함): 자료에 있는 이 평형 거래 중 가장 높은 값과 날짜 · 가장 최근 거래가 그 값인지 */
      const hi = all.reduce((m, x) => (x && +x.amt > (m ? +m.amt : 0) ? x : m), null), first = all.length ? all[all.length - 1] : null;
      const JS = await jeonseOf(dj, u[3], { price: sm.price, at: sm.at, lastOnly }, E, u, units).catch(() => null);
      /* 시세 첫 줄(#654 A): 지도·내 집과 같은 최근 3개월 가운데값·건수·기간 + 가장 최근 계약(이번 달 신고 중 포함) */
      const m3 = (() => { const i = (E.months || []).indexOf(sm.at); return i >= 2 ? E.months[i - 2] : ''; })(), ymD = v => /^\d{6}$/.test(String(v || '')) ? `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}` : String(v || '');
      let REP = null;
      let head = lastOnly ? `${dj.apt} ${u[3]} 최근 3개월 거래 없음 — 마지막 실거래 달(${ymD(sm.at)}) 가운데값 ${won(sm.price)}` : `${dj.apt} ${u[3]} 최근 3개월(${m3 ? ymD(m3) + '~' : ''}${ymD(sm.at)} 계약) ${sm.recent3}건 가운데값 ${won(sm.price)}`;
      /* 최근 3개월 = 공개 자료 마지막 계약일(이번 달 신고 중 포함)부터 거꾸로 3개월 실제 계약(메인 12/26 결정 — 거래 목록·내 집 화면과 같은 trade-list recent3) */
      { const TLq = root.JDJ_TLIST || req('./trade-list.js'), R3 = recent3Of(u, units, E), dD = v => `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}`;
        if (R3 && R3.n > 0) head = `${dj.apt} ${u[3]} 최근 3개월(${dD(R3.from)}~${dD(R3.to).slice(String(R3.from).slice(0, 4) === String(R3.to).slice(0, 4) ? 5 : 0)} 계약) ${R3.n}건 가운데값 ${won(R3.med)}`;
        else if (R3 && lastOnly) head = head.replace(`${dj.apt} ${u[3]} `, `${dj.apt} ${u[3]}(${dD(R3.from)}~${dD(R3.to)} 계약 기준) `);
        else if (R3) head = `${dj.apt} ${u[3]}(${dD(R3.from)}~${dD(R3.to)} 계약 기준) 최근 3개월 거래 없음 — 마지막 계약 ${dD(R3.last.date)} ${won(R3.last.amt)}`;
        /* 기간 공통 규칙(SSOT — 최근 3개월 5건 미만이면 최근 1년, 5회차 c0-5 '초안2 3개월 2건 4억 7,500만'인데 표 맨 위는 최근 1년 9건 4억 5,000만): 대표값을 1년으로, 3개월 값은 참고로 */
        if (R3 && R3.n > 0 && R3.n < 5 && root.JDJ_PRICE && typeof root.JDJ_PRICE.bandRecent === 'function') { let B12 = null; try { B12 = root.JDJ_PRICE.bandRecent(u, 12, units); } catch (e) { B12 = null; }
          if (B12 && +B12.n > 0 && B12.med > 0) { const f12 = String(B12.from).replace(/\D/g, ''), t12 = String(B12.to).replace(/\D/g, '');
            REP = { months: 12, from: f12, to: t12, n: +B12.n, med: B12.med, n3: R3.n, med3: R3.med };
            head = `${dj.apt} ${u[3]} 최근 1년(${dD(f12)}~${dD(t12)} 계약) ${B12.n}건 가운데값 ${won(B12.med)} — 최근 3개월은 ${R3.n}건(가운데값 ${won(R3.med)})이라 기간 공통 규칙대로 1년 값을 대표로`; } }
        if (!REP && R3 && R3.n > 0) REP = { months: 3, from: R3.from, to: R3.to, n: R3.n, med: R3.med }; }
      const headLast = tr.length ? `가장 최근 계약 ${tr[0].date} ${won(tr[0].amt)}${tr[0].floor != null ? `(${tr[0].floor}층)` : ''}` : '';
      const value = { head: head + (headLast ? ' · ' + headLast : ''), use: '답 첫 문장은 head 그대로(지도·내 집 화면과 같은 값·기간·건수) — 기간별 표 값은 기간을 붙여서만', band: u[3], area: u[4], price: sm.price, at: sm.at, stale: !!sm.stale, lastOnly, recent3: sm.recent3, cnt12: sm.cnt12, range: sm.range, ch1: sm.ch1 ? { pct: sm.ch1.pct, fromAt: sm.ch1.fromAt } : null,
        last: tr.map(x => ({ date: x.date, amt: x.amt, floor: x.floor })), bands: rows.map(x => x[3]), high: hi ? { date: hi.date, amt: hi.amt, floor: hi.floor, since: first ? first.date : '', lastIsHigh: !!(tr[0] && +tr[0].amt >= +hi.amt) } : null };
      { const TLq = root.JDJ_TLIST || req('./trade-list.js'), R3 = recent3Of(u, units, E); if (R3) value.recent3d = { from: R3.from, to: R3.to, n: R3.n, med: R3.med }; }
      if (REP) value.rep = REP;   // 답 첫 문장 대표값(기간 공통 규칙) — 사실표 묶음도 이것으로   // 첫 줄과 같은 값(실제 계약 가운데값) — price(3.3㎡당 시세 어림)는 전세가율 계산과 같은 기준이라 그대로
      if (JS && JS.jeonse) { value.jeonse = JS.jeonse; value.jeonseAt = JS.at; }
      if (JS && JS.rent) { const Rn = JS.rent, dD = v => `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}`, per3 = `${dD(Rn.from3)}~${dD(Rn.to).slice(5)} 계약`, cnt = x => `${x.n}건${x.n ? `(신규 ${x.nNew}·갱신 ${x.nRenew})` : ''}`;
        value.rent = Rn;
        const RJ = Rn.rep && Rn.rep.j && Rn.rep.j.v != null ? Rn.rep.j : null, RW = Rn.rep && Rn.rep.w && Rn.rep.w.v != null ? Rn.rep.w : null;
        const repJ = RJ ? `${dj.apt} ${u[3]} 전세 ${RJ.label}(${RJ.period}) 신규 계약 ${RJ.n}건 가운데값 ${won(RJ.v)}${RJ.why ? `(${RJ.why})` : ''}${RJ.ref && RJ.ref.v != null ? ` · 갱신 포함 ${RJ.ref.n}건 ${won(RJ.ref.v)}(참고)` : ''}` : '';
        const repW = RW ? `${dj.apt} ${u[3]} 월세 ${RW.label}(${RW.period}) 신규 계약 ${RW.n}건 가운데값${RW.dep != null ? ` 보증금 ${won(RW.dep)}` : ''} · 월 ${won(RW.v)}${RW.why ? `(${RW.why})` : ''}` : '';
        if (RJ) value.jeonse_new = RJ.v;
        value.jeonseHead = `${dj.apt} ${u[3]} 전세 최근 3개월(${per3}) ${cnt(Rn.j3)}${Rn.j3.n ? ` 가운데값 ${won(Rn.j3.med)}` : ''} · 최근 1년 ${Rn.j12.n}건${Rn.j12.n ? ` 가운데값 ${won(Rn.j12.med)}` : ''}${Rn.lastJ ? ` · 마지막 전세 계약 ${dD(Rn.lastJ.date)} ${won(Rn.lastJ.dep)}${Rn.lastJ.renew ? `(${Rn.lastJ.renew})` : ''}` : ''}`;
        value.wolseHead = `${dj.apt} ${u[3]} 월세 최근 3개월(${per3}) ${cnt(Rn.w3)}${Rn.w3.n ? ` 가운데값 보증금 ${won(Rn.w3.med)} · 월 ${won(Rn.w3.mon)}` : ''} · 최근 1년 ${Rn.w12.n}건${Rn.w12.n ? ` 가운데값 보증금 ${won(Rn.w12.med)} · 월 ${won(Rn.w12.mon)}` : ''}${Rn.lastW ? ` · 마지막 월세 계약 ${dD(Rn.lastW.date)} 보증금 ${won(Rn.lastW.dep)} · 월 ${won(Rn.lastW.mon)}` : ''}`;
        if (repJ) value.jeonseHead = `${repJ} · 마지막 전세 계약 ${Rn.lastJ ? `${dD(Rn.lastJ.date)} ${won(Rn.lastJ.dep)}${Rn.lastJ.renew ? `(${Rn.lastJ.renew})` : ''}` : '없음'}`;
        if (repW) value.wolseHead = `${repW}${Rn.lastW ? ` · 마지막 월세 계약 ${dD(Rn.lastW.date)} 보증금 ${won(Rn.lastW.dep)} · 월 ${won(Rn.lastW.mon)}` : ''}`;
        value.use = '답 첫 문장: 매매를 물으면 head, 전세를 물으면 jeonseHead, 월세를 물으면 wolseHead 그대로(물은 거래 종류의 건수만 — 매매 건수를 전세 건수로 말하지 않기). value.redev 가 있으면 그 안내를 한 줄 그대로'; }
      /* 재건축 추진 단지 안내(내 집·지도와 같은 함수 redev-note.js — 은마처럼 이주를 앞둔 단지는 새 전월세 계약이 거의 없음) */
      try { const RN = root.JDJ_REDEV_NOTE || req('./redev-note.js') || (E.redevNote ? await E.redevNote() : null), ZJ = RN && E.loadAux ? await Promise.resolve(E.loadAux('redev/zones')).catch(() => null) : null;
        const z = RN && ZJ && Array.isArray(ZJ.z) ? RN.match(dj, ZJ.z, null) : null; if (z) value.redev = RN.text(z, { fewRent: !!(value.rent && value.rent.j3.n < 3) }); } catch (e) {}
      if (JS && JS.ratio) value.jeonseRatio = E && E.lean ? Object.assign({ say: `전세가율 ${JS.ratio.pct}%는 전세 ${won(JS.ratio.jeonse)} ÷ 매매 ${won(JS.ratio.sale)}으로 계산한 값이에요(${JS.ratio.how}).` }, JS.ratio) : JS.ratio;
      if (a.danji.note) value.note = a.danji.note;
      const basis = [`${dj.apt} ${u[3]} ${lastOnly ? `최근 3개월 거래 없음 — 마지막 실거래 달(${ymKo(sm.at)}) 중간값` : '최근 3개월 실거래 중간값'} ${won(sm.price)}`, tr.length ? `가장 최근 거래 ${tr[0].date} ${won(tr[0].amt)}(${tr[0].floor}층)` : '', hi && first ? `${first.date} 이후 자료에 있는 ${u[3]} 거래 중 최고가 ${hi.date} ${won(hi.amt)}(${hi.floor}층)${tr[0] && +tr[0].amt >= +hi.amt ? ' — 가장 최근 거래가 이 최고가(신고가)' : ' — 가장 최근 거래는 최고가보다 낮음'}` : '',
        JS && JS.jeonse ? `${u[3]} 최근 전세 중간값 ${won(JS.jeonse)}(${ymKo(JS.at)})` : '',
        JS && JS.ratio ? `${u[3]} 전세가율 ${JS.ratio.pct}% — 전세 ${won(JS.ratio.jeonse)} ÷ 매매 ${won(JS.ratio.sale)}(${ymKo(JS.ratio.at)}, ${JS.ratio.how})` : JS && JS.jeonse ? `${u[3]} 전세가율: 같은 기간 매매 중간값이 없어 계산하지 않았어요` : ''].filter(Boolean);
      basis[0] = value.head;
      const src = [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }];
      /* calc #411(대표 12/20): 중간값 하나만이 아니라 이 평형 최근 계약 5건·기간별 거래 수·전용 3.3㎡당 + [최근 거래 더 보기](같은 단지·평형 전체 목록) */
      const TLX = root.JDJ_TLIST || req('./trade-list.js'), trows = TLX ? TLX.rowsOf('apt', { units: [u] }) : [];
      const R3t = recent3Of(u, units, E);   // 표 기간 끝 날도 첫 줄과 같은 공개 자료 마지막 계약일 · 맨 위 기간도 첫 줄과 같게(3개월 5건↑, 아니면 1년 — 4회차 c0-5 표 첫 칸 '최근 1개월')
      const tradeTables = trows.length ? TLX.groups('apt', trows, { to: R3t ? R3t.to : undefined, months: R3t && R3t.to ? (+R3t.n >= 5 ? 3 : 12) : undefined, g: String(u[0] || a.danji.code || ''), dong: dj.dong, name: dj.apt, amin: Math.min(...trows.map(x => x.area || 999)), amax: Math.max(...trows.map(x => x.area || 0)) }).map(x => Object.assign(x, { cap: x.cap.replace('아파트', `${u[3]} 아파트`) })) : undefined;
      return { ok: true, value, basis, tradeTables,
        asOf: `${ymKo(sm.at)} 실거래까지${tr.length ? `(가장 최근 계약 ${tr[0].date}, 이번 달 신고 중 계약 포함)` : ''}(자료 ${E.dataAt || ''})${JS && JS.rentTo ? ` · 전월세 ${ymKo(JS.rentTo)}까지` : ''}`, assume: [a.area ? '' : moved || `평형을 말씀하지 않아 ${u[3]} 기준이에요${rows.length > 1 ? `(다른 평형: ${rows.filter(x => x !== u).map(x => x[3]).join('·')})` : ''}`, lastOnly ? `최근 3개월 거래가 없어 마지막 실거래 달(${ymKo(sm.at)}) 값이에요` : sm.stale ? '최근 달 거래가 없어 그 전 달 값이에요' : '', DR.fixed ? `${dj.dong} ${dj.apt} 자료로 찾았어요` : ''].filter(Boolean),
        src };
    } };

  /* 단지 비교: 2~4개 단지 최근 실거래 결과 → 나란히(같은 기준 줄만)
     12/16 coverage-v1 C016 '잠실엘스 리센츠 트리지움 시세 비교해줘' — a·b 두 곳만 받아 market_lookup nomatch 로 끝남 → c·d 선택 인자 */
  TOOLS.danji_compare = { t: '단지 비교', d: '단지 2~4곳 매매 시세·전세가율을 같은 평형 기준으로 나란히. 단지마다 danji_find 를 먼저 부르고 그 value 를 a·b(세 번째·네 번째는 c·d)에 그대로. area 는 전용㎡(34평이면 84, 말 안 하면 단지마다 대표 평형).',
    args: { a: { type: 'danji', req: 1 }, b: { type: 'danji', req: 1 }, c: { type: 'danji' }, d: { type: 'danji' }, area: { type: 'int', min: 20, max: 300 } },
    async run(a, E) {
      const ds = [a.a, a.b, a.c, a.d].filter(Boolean);
      const rs = await Promise.all(ds.map(d => TOOLS.recent_trades.run({ danji: d, area: a.area }, E).catch(() => ({ ok: false, why: 'fail' }))));
      const ok = ds.map((d, i) => ({ d, r: rs[i] })).filter(o => o.r && o.r.ok);
      if (ok.length < 2) return { ok: false, why: 'nodata', value: { miss: ds.filter((d, i) => !(rs[i] && rs[i].ok)).map(d => d.apt) } };
      const miss = ds.filter((d, i) => !(rs[i] && rs[i].ok)).map(d => d.apt);
      const pct = c => c && c.pct != null ? `${c.pct >= 0 ? '+' : ''}${Math.round(c.pct * 1000) / 10}%` : '자료 부족';
      const col = f => ok.map(o => f(o.r.value, o.d));
      const rows = [
        ['위치'].concat(col((v, d) => `${d.gu || ''} ${d.dong}`.trim())),
        ['평형'].concat(col(v => v.band)),
        ['최근 실거래(3개월 중간값)'].concat(col(v => won(v.price) + (v.lastOnly ? `(마지막 거래 ${ymKo(v.at)})` : ''))),
        ['1년 전보다'].concat(col(v => pct(v.ch1))),
        ['최근 1년 거래'].concat(col(v => `${v.cnt12}건`)),
        ['기준 달'].concat(col(v => ymKo(v.at)))
      ];
      if (ok.some(o => o.r.value.jeonse)) rows.push(['전세(최근 중간값)'].concat(col(v => v.jeonse ? won(v.jeonse) : '자료 없음')));
      if (ok.some(o => o.r.value.jeonseRatio)) rows.push(['전세가율'].concat(col(v => v.jeonseRatio ? `${v.jeonseRatio.pct}%` : '계산 안 함')));
      const x = ok[0].r, y = ok[1].r;
      const value = { head: ok.map(o => o.d.apt), rows, gap: y.value.price - x.value.price, prices: ok.map(o => ({ apt: o.d.apt, band: o.r.value.band, price: o.r.value.price })) };
      if (miss.length) value.miss = miss;
      const asm = [].concat(...ok.map(o => o.r.assume || [])).filter((s, i, A) => A.indexOf(s) === i);
      if (miss.length) asm.push(`${miss.join('·')}은 실거래 자료를 찾지 못해 빼고 비교했어요`);
      return { ok: true, value, basis: [`${ok.length}개 단지 모두 국토교통부 실거래 같은 기준(최근 3개월 중간값)`], asOf: x.asOf, assume: asm, src: x.src };
    } };

  /* 양도세: tax-engine calcCGT 그대로(길잡이 '언제 팔까'와 같은 입력 만들기) */
  /* 판 날을 해·달만 말했는데 그게 올해(이번 달)면 오늘로 — '2026'을 2026-12-31 로 잡아 아직 오지 않은 날에 판다고 계산하던 것(12/23 운영 마포 양도세 '판 날 2026-12-31') */
  function saleD(v, today) { if (!v) return today; const s = String(v).trim(), t = String(today || ''); if (/^\d{4}$/.test(s) && s === t.slice(0, 4)) return t; if (/^\d{4}-\d{2}$/.test(s) && s === t.slice(0, 7)) return t; return dateOf(v).d; }
  TOOLS.transfer_tax = { t: '양도세', d: '보유 기간만 말했으면(예: 2년 보유) acq 를 지어내지 말고 hold_months(개월)에 — 도구가 판 날 기준으로 정확히 계산. 필요경비 exp(만 원)를 먼저 물어보고, 모르면 exp_unknown y(공용 추정값·추정이라고 밝힘). kind: comm 상가·building 건물·land 토지·farmland 농지면 주택이 아니라 1주택 비과세·거주 질문 없이 계산(hh 는 1). 비사업용 토지면 nonbiz=y. 아파트·빌라·단독·다가구·주거용 오피스텔은 kind 없이(주택). 부담부증여에서 주는 분의 양도세면 salep 에 증여 시가, gift_debt 에 넘기는 빚 — 도구가 빚 비율로 양도가·취득가를 나눠 계산(직접 나누지 말 것). 분양권은 kind presale(1년 미만 70%, 1년 이상은 2년 넘어도 60%). 입주권 단기 세율은 금액 없이 rule_info 로.',
    args: { acq: { type: 'when' }, acqp: { type: 'money', req: 1 }, salep: { type: 'money', req: 1 }, hh: { type: 'int', min: 1, max: 3, req: 1 },   // acq 는 hold_months(보유 기간만 말함)로 대신할 수 있어 필수 칸에서 뺌 — 둘 다 없으면 도구가 되물음(12/26 운영: hold_months 만 넘어가 'args' 거절)
    rs_months: { type: 'int', min: 0, max: 720 }, live: { type: 'enum', opts: ['acq', 'none'] }, code: { type: 'code' }, gu: { type: 'str' }, dong: { type: 'str' }, sale_date: { type: 'when' }, acq_adj: { type: 'enum', opts: ['y', 'n'] },
    kind: { type: 'enum', opts: ['comm', 'building', 'land', 'farmland', 'presale'] }, nonbiz: { type: 'enum', opts: ['y', 'n'] }, gift_debt: { type: 'money' }, exp: { type: 'int', min: 0, max: 9999999 }, exp_unknown: { type: 'enum', opts: ['y', 'n'] }, hold_months: { type: 'int', min: 1, max: 960 } },
    run(a, E) {
      /* 보유 기간만 말한 경우('2년 보유'): 산 날을 지어내지 않고 판 날에서 정확히 그 기간 전 날짜로(12/25 사용자 점검 P0 — AI 가 '2024-12' 를 넣어 그달 말일로 잡히며 보유 1년 11개월·비과세 빠짐·60% 세율 3억 원대) */
      if (a.hold_months > 0) {
        const sdH = saleD(a.sale_date, E.today), [y, m, d] = sdH.split('-').map(Number), mm = y * 12 + (m - 1) - a.hold_months, yy = Math.floor(mm / 12), mo = mm % 12 + 1, dd = Math.min(d, lastDay(yy, mo));
        const iso = `${yy}-${String(mo).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        const r = TOOLS.transfer_tax.run(Object.assign({}, a, { hold_months: undefined, acq: iso }), E);
        const hy = a.hold_months % 12 ? `${Math.floor(a.hold_months / 12)}년 ${a.hold_months % 12}개월로` : `${a.hold_months / 12}년으로`;
        if (r) r.assume = [`보유 기간은 말씀하신 ${hy} 계산했어요(판 날 ${isoKo(sdH)} 기준 산 날 ${isoKo(iso)})`].concat((r.assume || []).filter(x => !/^산 날은/.test(x)));
        if (r && r.value) r.value.hold_months_said = a.hold_months;
        return r;
      }
      if (!a.acq) return { ok: false, why: 'need', need: ['acq'], ask: { key: 'acq', t: '언제 사셨나요? 산 날(연·월)이나 보유 기간(예: 2년 보유)을 알려 주세요', why: '이걸 여쭤보는 이유: 보유 기간에 따라 세율(1년 미만 70%·2년 미만 60%)·비과세·장기보유특별공제가 달라져요' } };
      /* 부담부증여 채무 부분(소득세법 제88조 제1호 후단·시행령 제159조 — tax-engine giftDebtGain): 양도가액 = 넘기는 빚, 취득가액 = 취득가 × 빚 ÷ 증여 시가.
         12/12 실제 AI 시험 S059 — AI 가 빚 2억을 양도가로, 취득가 5억 전부를 그대로 넣어 '차익 -3억·양도세 0원'으로 답하던 것(맞는 값: 취득가 1억 2,500만 원·차익 7,500만 원) */
      if (a.gift_debt > 0) {
        const V = a.salep, Dd = a.gift_debt;
        if (!(V > 0) || Dd >= V) return { ok: false, why: 'bad', need: ['salep'] };
        if (!a.kind && a.hh === 1 && V > 120000) return { ok: false, why: 'unsure', value: { said: '12억 원 넘는 1세대 1주택 부담부증여' }, basis: ['12억 원 넘는 1세대 1주택의 부담부증여는 비과세·12억 초과분 안분을 채무 부분에 어떻게 나누는지 집예보가 공식 계산 사례로 확인하지 못해 금액을 내지 않아요 — 세무사 확인'], asOf: `세법 기준일 ${E.T.AS_OF}` };
        const g = E.T.giftDebtGain ? E.T.giftDebtGain(V * 1e4, Dd * 1e4, a.acqp * 1e4) : { salePrice: Dd * 1e4, acqPrice: Math.round(a.acqp * Dd / V) * 1e4, share: Dd / V };
        const acq2 = Math.round(g.acqPrice / 1e4), sh = Math.round(g.share * 10000) / 100;
        const r = TOOLS.transfer_tax.run(Object.assign({}, a, { gift_debt: undefined, salep: Dd, acqp: acq2 }), E);
        const line = `부담부증여 안분: 양도가액 = 넘기는 빚 ${won(Dd)} · 취득가액 = ${won(a.acqp)} × ${won(Dd)} ÷ ${won(V)}(빚 비율 ${sh}%) = ${won(acq2)} · 차익 ${won(Dd - acq2)}`;
        if (r && r.value) r.value.gift_debt = { value: V, debt: Dd, share: sh, sale: Dd, acq: acq2, gain: Dd - acq2 };
        if (r && r.ok) { r.basis = [line].concat(r.basis || []); r.assume = (r.assume || []).concat(['빚 부분만 주는 분(증여자)의 양도로 보고 계산했어요 — 나머지는 받는 분의 증여세', '배우자·직계존비속 사이에는 받는 분이 빚을 실제로 갚는지 국세청이 사후관리해요']); r.src = (r.src || []).concat([{ t: '소득세법 시행령 제159조(부담부증여 양도차익)', url: 'https://www.law.go.kr/법령/소득세법시행령/제159조' }]); }
        return r;
      }
      /* 분양권(engine #367 12/25 ① MX043 — '2년 지나면 일반 세율'로 틀리게 답하던 것): 소득세법 제104조 제1항 — 1년 미만 70%, 1년 이상은 보유 기간과 관계없이 60%.
         주택이 아니라 1세대 1주택 비과세·장기보유특별공제 없음. 차익 − 기본공제 250만 원(그해 다른 양도가 없다고 보고) → 세율 → 지방소득세 10% */
      if (a.kind === 'presale') {
        const ad0 = dateOf(a.acq), sd0 = saleD(a.sale_date, E.today);
        if (!ad0.d || ad0.d > sd0) return { ok: false, why: 'bad', need: ['acq'] };
        const [y1, m1, d1] = ad0.d.split('-').map(Number), [y2, m2, d2] = sd0.split('-').map(Number), hm = Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
        const exp = a.exp != null ? a.exp : 0, gain = a.salep - a.acqp - exp, rate = hm < 12 ? 0.7 : 0.6, base = Math.max(0, gain - 250), tax = Math.round(base * rate), loc = Math.round(tax * 0.1), tot = tax + loc;
        const rt = `${Math.round(rate * 100)}%(분양권 보유 ${hm < 12 ? '1년 미만' : '1년 이상 — 2년이 넘어도 같음'})`;
        return { ok: true, value: { total: gain > 0 ? tot : 0, gain, rate: Math.round(rate * 100), hold_months: hm, kind: 'presale', exempt: 'none', ltdRate: 0, saleDate: sd0, acqDate: ad0.d,
            head: gain > 0 ? `분양권 양도세 약 ${won(tot)}(양도소득세 ${won(tax)} + 지방소득세 ${won(loc)}) — 세율 ${rt}` : `${gain < 0 ? `손해 ${won(-gain)}` : '차익 0원'}이라 양도세는 없어요`,
            calcView: { title: '분양권 양도소득세 계산', inputs: [{ label: '판 값', value: won(a.salep) }, { label: '산 값', value: won(a.acqp) }, { label: '필요경비', value: exp ? won(exp) : '0원' }, { label: '산 날 · 판 날', value: `${ad0.d} · ${sd0}` }],
              result: { label: '양도세 합계(지방소득세 포함)', value: gain > 0 ? won(tot) : '0원' }, rows: [{ label: '양도차익', value: won(gain) }, { label: '기본공제', value: '-' + won(Math.min(250, Math.max(0, gain))) }, { label: '과세표준', value: won(base) }, { label: `세율 ${Math.round(rate * 100)}%`, value: won(tax) }, { label: '지방소득세(10%)', value: won(loc) }] } },
          basis: [`차익 ${won(gain)}(판 값 − 산 값 − 필요경비 ${won(exp)}) · 분양권 보유 ${Math.floor(hm / 12)}년 ${hm % 12}개월 · 세율 ${rt}`, '분양권은 주택이 아니라 1세대 1주택 비과세·장기보유특별공제가 없어요 — 2년 넘게 가져도 일반 세율(6~45%)로 바뀌지 않아요'],
          asOf: `세법 기준일 ${E.T.AS_OF}`, assume: [a.sale_date ? '' : `오늘(${isoKo(E.today)}) 판다고 보고 계산했어요`, a.exp != null ? `필요경비 ${won(exp)}을 뺐어요(말씀하신 값)` : '필요경비(중개보수 등)는 빼지 않았어요 — 넣으면 세금이 줄어요', '기본공제 250만 원은 그해 다른 양도가 없다고 보고 뺐어요', '완공 뒤 등기하고 팔면 주택 규정으로 바뀌어요'].filter(Boolean),
          src: [{ t: '소득세법 제104조(국가법령정보센터)', url: 'https://www.law.go.kr/법령/소득세법/제104조' }] };
      }
      /* 상가·건물·토지·농지(주택 아님): tax-engine cgtNonHouse — 50%·40%·기본세율, 비사업용 토지 +10%p, 장기보유특별공제 표1(대표 12/10 22:27) */
      if (a.kind && E.T.cgtNonHouse) {
        const ad0 = dateOf(a.acq), sd0 = saleD(a.sale_date, E.today);
        if (!ad0.d || ad0.d > sd0) return { ok: false, why: 'bad', need: ['acq'] };
        /* 필요경비(engine #333 P0 — 예전엔 expenses 0 고정이라 경비를 말해도 세액이 그대로였어요): 말한 값은 그대로 빼고, 새 흐름(v2)은 먼저 묻고, 모른다(exp_unknown y)면 추정(주택 외 취득세 4.6%·농지 3.4% + 중개보수 0.9% 상한) · 묻지 않는 예전 흐름에서 말하지 않았으면 전과 같이 0원 + 안내 */
        const expEstN = () => { try { const t = E.T.acqTaxKind ? E.T.acqTaxKind({ kind: a.kind, price: a.acqp * 1e4 }) : null, LL = E.L || root.JDJ_LOAN || req('./loan-core.js'), b = LL && LL.brokerKind ? LL.brokerKind(a.kind, 'sale', a.acqp) : null; if (!t) return null; const tax = t.total / 1e4, broker = b ? b.fee : 0; return { tax, broker, total: tax + broker, rate: t.rate }; } catch (e) { return null; } };
        if (a.exp == null && a.exp_unknown !== 'y' && E.expAskFirst) {
          const e0 = expEstN();
          return { ok: false, why: 'need', need: ['exp'], value: e0 ? { est: Math.round(e0.total), est_tax: Math.round(e0.tax), est_broker: Math.round(e0.broker) } : {}, ask: { key: 'exp', t: '필요경비(살 때 취득세·중개보수·법무사, 건물 공사비 같은 자본적 지출)는 얼마였나요? 모르시면 추정값으로 계산할게요', why: `이걸 여쭤보는 이유: 필요경비만큼 양도차익이 줄어 세금이 달라져요${e0 ? ` — 모르시면 추정값 ${won(Math.round(e0.total))}(취득세 ${won(Math.round(e0.tax))}·중개보수 상한 ${won(Math.round(e0.broker))})으로 계산해요` : ''}` } };
        }
        const expEN = a.exp == null && a.exp_unknown === 'y' ? expEstN() : null, expWN = a.exp != null ? a.exp * 1e4 : expEN ? Math.round(expEN.total) * 1e4 : 0;
        const expLine = a.exp != null ? (a.exp > 0 ? `필요경비 ${won(a.exp)}을 뺐어요(말씀하신 값)` : '필요경비는 0원으로 계산했어요 — 취득세·중개보수 영수증 금액을 주면 세금이 줄어요')
          : expEN ? `필요경비는 추정값 ${won(Math.round(expEN.total))}(취득세 ${won(Math.round(expEN.tax))}·중개보수 상한 ${won(Math.round(expEN.broker))})으로 계산했어요 — 실제 영수증 금액을 넣으면 더 정확해요` : '필요경비(취득세·중개보수·공사비 등)는 빼지 않았어요 — 넣으면 세금이 줄어요';
        const run1 = nb => E.T.cgtNonHouse({ kind: a.kind, acqDate: ad0.d, saleDate: sd0, acqPrice: a.acqp * 1e4, salePrice: a.salep * 1e4, expenses: expWN, nonBiz: nb });
        const r = run1(a.nonbiz === 'y'), alt = (a.kind === 'land' || a.kind === 'farmland') && !a.nonbiz ? run1(true) : null;
        /* 계산표(engine #333 매트릭스 — 상가·건물·토지 양도세 답에 표가 없던 것): 엔진 값 그대로 */
        const cvN = { title: `양도소득세 계산(${r.kindName || '주택 외'})`, inputs: [{ label: '판 값', value: won(a.salep) }, { label: '산 값', value: won(a.acqp) }, { label: expEN ? '필요경비(추정)' : '필요경비', value: won(Math.round(expWN / 1e4)) }, { label: '산 날 · 판 날', value: `${ad0.d} · ${sd0}` }], result: { label: '양도세 합계(지방소득세 포함)', value: won(man(r.total)) },
          rows: [{ label: '양도차익', value: won(man(r.gain)) }, { label: `장기보유특별공제(${Math.round((r.ltdRate || 0) * 100)}% · 보유 ${r.holdY}년)`, value: '-' + won(man(r.ltd || 0)) }, { label: '양도소득금액', value: won(man(r.income || 0)) }, { label: '과세표준(기본공제 뺌)', value: won(man(r.base || 0)) }, { label: `산출세액(${r.kindRate || r.rateText || ''})`, value: won(man(r.tax || 0)) }, { label: '지방소득세(10%)', value: won(man(r.local || 0)) }, { label: '합계', value: won(man(r.total)) }] };
        return { ok: true, value: { total_won: r.total, total: man(r.total), gain: man(r.gain), exempt: 'none', heavy: 0, ltdRate: r.ltdRate || 0, holdY: r.holdY, rate: r.kindRate, kind: a.kind, saleDate: sd0, acqDate: ad0.d, nonbiz_total: alt ? man(alt.total) : null, exp_won: expWN, exp_estimated: !!expEN, exp_est: expEN ? { total: Math.round(expEN.total), tax: Math.round(expEN.tax), broker: Math.round(expEN.broker) } : undefined, calcView: cvN },
          basis: [`차익 ${won(man(r.gain))}(판 값 − 산 값 − 필요경비 ${won(Math.round(expWN / 1e4))}) · 보유 ${r.holdY}년 · 장기보유특별공제 ${Math.round((r.ltdRate || 0) * 100)}%`, `세율 ${r.kindRate}`].concat(alt ? [`비사업용 토지라면 ${won(man(alt.total))}(기본세율 + 10%p)`] : []),
          asOf: `세법 기준일 ${E.T.AS_OF}`, assume: [a.sale_date ? '' : `오늘(${isoKo(E.today)}) 판다고 보고 계산했어요`, expLine].concat((r.notes || []).slice(0, 1)).filter(Boolean),
          src: [{ t: '소득세법 제95조·제104조(국가법령정보센터)', url: 'https://www.law.go.kr/법령/소득세법' }] };
      }
      if (a.rs_months == null && !a.live) {
        /* 실제로 산 기간을 모를 때: 쭉 살았을 때·안 살았을 때 두 번 계산해 차이를 '이걸 여쭤보는 이유'로(대표 12/5 12:09) */
        let why = '';
        try { const eU = a.exp == null && a.exp_unknown == null ? { exp_unknown: 'y' } : {};   // 비교만을 위해 필요경비 모름이면 공용 추정으로(비과세면 필요경비와 상관없음)
          const x = TOOLS.transfer_tax.run(Object.assign({}, a, eU, { live: 'acq' }), E), y = TOOLS.transfer_tax.run(Object.assign({}, a, eU, { live: 'none' }), E);
          if (x.ok && y.ok && x.value.total !== y.value.total) why = `이걸 여쭤보는 이유: 산 날부터 쭉 사셨으면 양도세 ${won(x.value.total)}, 안 사셨으면 ${won(y.value.total)} — 약 ${won(Math.abs(x.value.total - y.value.total))} 달라져요`;
          /* 살았든 안 살았든 세금이 같으면 묻지 않고 바로 답(12/26 운영 v2 '창원 성산구 6억 양도세, 2019년 3억에 산 1주택' — 결과가 같은데 거주 기간을 되묻던 것) */
          else if (x.ok && y.ok && x.value.total === y.value.total) { const same = '실제로 살았는지와 상관없이 결과가 같아요(산 날부터 쭉 살았을 때·안 살았을 때 모두 계산)';
            if (!eU.exp_unknown || !(+y.value.total > 0)) return Object.assign({}, y, { assume: [].concat(y.assume || [], [same], eU.exp_unknown && y.value.exempt === 'full' ? ['비과세라 필요경비와 상관없이 0원이에요'] : []) });
            const z = TOOLS.transfer_tax.run(Object.assign({}, a, { live: 'none' }), E); if (z) return Object.assign({}, z, { assume: [].concat(z.assume || [], [same]) }); } } catch (e) { why = ''; }
        return { ok: false, why: 'need', need: ['rs'], ask: { key: 'rs', t: '그 집에 실제로 사셨나요? 산 기간(전입일)을 알려 주세요', why: why || '이걸 여쭤보는 이유: 실제로 산 기간에 따라 비과세(살 때 조정대상지역이면 2년 거주)와 장기보유특별공제가 달라져요' } };
      }
      const ad = dateOf(a.acq), today = E.today, sd = saleD(a.sale_date, today);
      if (!ad.d || ad.d > sd) return { ok: false, why: 'bad', need: ['acq'] };
      const D = (d1, d2) => Math.round((Date.parse(d2) - Date.parse(d1)) / 864e5);
      /* AI 가 '산 날부터 쭉 거주'(live acq)와 rs_months 0 을 같이 넣는 일이 있어(운영 12/23 마포 양도세) — 쭉 살았다는 말이 있으면 0개월은 '모름'으로 */
      const rsM = a.live === 'acq' && !(a.rs_months > 0) ? null : a.rs_months;
      /* 가진 개월 수는 달력으로(12/25 사용자 점검 P0: 2024-12-25 산 집을 2026-12-25 팔면 730일 ÷ 30.4375 = 23.98 → 23개월로 잘려 '2년 거주'가 1년 11개월이 되던 것) */
      const calM = (d1, d2) => { const [y1, m1, x1] = d1.split('-').map(Number), [y2, m2, x2] = d2.split('-').map(Number); return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (x2 < x1 ? 1 : 0)); };
      const resM = Math.min(calM(ad.d, sd), rsM != null ? rsM : a.live === 'acq' ? calM(ad.d, sd) : 0);   // 산 기간이 가진 기간보다 길 수 없음(운영 12/23 마포: 보유 8년 11개월인데 거주 9년)
      const adjRaw = d => a.code || a.gu ? E.ADJ.isAdjusted(sdOf(a.code || ''), a.gu || '', d, { code: a.code, dong: a.dong }) : false;
      /* 살 때 조정대상지역이었는지 이력표(assets/reg-zones.js — 국토교통부 발표로 확인한 것만)로 판단 못 하는 곳('ask': 일부 지역만 지정·원문 미확인)이고
         결과가 달라지면(1주택·2017.8.3 이후 취득·거주 2년 미만) 묻기 — 두 경우를 실제로 계산해 '이걸 여쭤보는 이유'에 금액 차이(대표 12/5 12:09) */
      if (!a.acq_adj && adjRaw(ad.d) === 'ask' && a.hh === 1 && ad.d >= '2017-08-03' && resM < 24) {
        const one = y => { try { return E.T.calcCGT({ acqDate: ad.d, acqPrice: a.acqp * 1e4, price: a.salep * 1e4, expenses: (a.exp || 0) * 1e4, residMonths: resM, living: resM > 0, houses: 1, acqAdj: y, adjAt: d => d === ad.d ? y : adjRaw(d) === true, saleDate: sd, salePrice: a.salep * 1e4, saleAdj: adjRaw(sd) === true }).total; } catch (e) { return null; } };
        const ty = one(true), tn = one(false), inf = E.ADJ.info ? E.ADJ.info(sdOf(a.code || ''), a.gu || '', ad.d, { code: a.code, dong: a.dong }) : null;
        const why = '이걸 여쭤보는 이유: ' + (inf && inf.why ? inf.why + '. ' : '') + (ty != null && tn != null && ty !== tn ? `살 때 조정대상지역이었으면 비과세에 2년 거주가 필요해 양도세 ${won(man(ty))}, 아니었으면 ${won(man(tn))} — 약 ${won(Math.abs(man(ty) - man(tn)))} 달라져요` : '살 때 조정대상지역이었으면 비과세를 받으려면 2년 이상 살아야 해요');
        return { ok: false, why: 'need', need: ['adj'], value: { acqDate: ad.d, if_adj: ty != null ? man(ty) : null, if_not: tn != null ? man(tn) : null }, ask: { key: 'adj', t: '살 때(취득일) 그 지역이 조정대상지역이었나요?', why }, src: inf && inf.src && inf.src.u ? [{ t: inf.src.t, url: inf.src.u }] : [] };
      }
      const adjAt = d => d === ad.d && a.acq_adj ? a.acq_adj === 'y' : adjRaw(d) === true;
      /* 필요경비(대표 12/24 10:50 결정): 먼저 묻고, 모르면(exp_unknown y) 공용 추정값(tax/exp-estimate.js — 세금 화면·갈아타기 화면과 같은 함수) + 추정이라고 밝힘 */
      const XE = root.JDJ_EXPEST || req('../tax/exp-estimate.js');
      /* E.expAskFirst(새 상담 흐름 v2): 계산 전에 묻기(need) · 그 밖(기존 흐름): 추정값으로 계산하고 결과에 추정 표시 + 물을 말(ask) */
      if (a.exp == null && a.exp_unknown !== 'y' && E.expAskFirst) {
        const e0 = XE ? XE.estimate(a.acqp, ad.d) : null;
        return { ok: false, why: 'need', need: ['exp'], value: e0 ? { est: Math.round(e0.total), est_tax: Math.round(e0.tax), est_broker: Math.round(e0.broker) } : {}, ask: { key: 'exp', t: '필요경비(살 때 취득세·중개보수·법무사, 샷시·확장 같은 공사비)는 얼마였나요? 모르시면 추정값으로 계산할게요', why: `이걸 여쭤보는 이유: 필요경비만큼 양도차익이 줄어 세금이 달라져요${e0 ? ` — 모르시면 추정값 ${won(Math.round(e0.total))}(취득세 ${won(Math.round(e0.tax))}·중개보수 ${won(Math.round(e0.broker))})으로 계산해요` : ''}` } };
      }
      const expE = a.exp == null && XE ? XE.estimate(a.acqp, ad.d) : null, expW = a.exp != null ? a.exp * 1e4 : expE ? Math.round(expE.total) * 1e4 : 0;
      const p = { acqDate: ad.d, acqPrice: a.acqp * 1e4, price: a.salep * 1e4, expenses: expW, residMonths: resM, living: resM > 0, houses: a.hh, acqAdj: adjAt(ad.d), adjAt,
        saleDate: sd, salePrice: a.salep * 1e4, saleAdj: adjAt(sd) };
      const r = E.T.calcCGT(p);
      const ltd = r.ltdTable === 2 ? '보유+거주' : r.ltdTable === 1 ? '보유만' : '';
      const calcView = { title: '양도소득세 계산', inputs: [cvRow('판 값', a.salep * 1e4), cvRow('산 값', a.acqp * 1e4), cvRow(expE ? '필요경비(추정)' : '필요경비', expW, expE ? '살 때 취득세·중개보수 추정 — 영수증 금액을 주면 그 값' : ''), cvRow('산 날 · 판 날', `${ad.d} · ${sd}`), cvRow('주택 수', `${a.hh}채`), cvRow('실제로 산 기간', `${Math.floor(resM / 12)}년${resM % 12 ? ` ${resM % 12}개월` : ''}`)],
        result: cvRow('양도세 합계(지방소득세 포함)', r.total, r.exempt === 'full' ? '1세대 1주택 비과세' : ''),
        rows: r.exempt === 'full' ? [cvRow('양도차익', r.gain), cvRow('비과세', '1세대 1주택 — 세금 없음')] : [cvRow('양도차익', r.gain), cvRow('과세 대상 차익', r.taxableGain, r.exempt === 'partial' ? '12억 원 넘는 부분' : ''), cvRow(`장기보유특별공제(${Math.round((r.ltdRate || 0) * 100)}%)`, '-' + wonW(r.ltd || 0), ltd ? ltd : ''), cvRow('양도소득금액', r.income), cvRow('기본공제', '-' + wonW(r.basicDed || 0)), cvRow('과세표준', r.base), cvRow(`산출세액(${r.rateText ? r.rateText + ' 구간, 누진공제 뺌' : ''})`, r.tax, r.heavy ? `다주택 중과 +${Math.round(r.heavy * 100)}%p` : ''), cvRow('지방소득세(10%)', r.local), cvRow('합계', r.total)] };
      const out = { ok: true, value: { exp_won: expW, exp_estimated: !!expE, exp_est: expE ? { total: Math.round(expE.total), tax: Math.round(expE.tax), broker: Math.round(expE.broker) } : undefined, total_won: r.total, total: man(r.total), gain: man(r.gain), exempt: r.exempt, heavy: r.heavy || 0, ltdRate: r.ltdRate || 0, ltdTable: r.ltdTable || 0, holdY: r.holdY, residY: r.residY, residM: resM, saleDate: sd, acqDate: ad.d, acqAdj: p.acqAdj, saleAdj: p.saleAdj, calcView },
        basis: [`차익 ${won(man(r.gain))} · 보유 ${r.holdY}년 · 실제로 산 기간 ${Math.floor(resM / 12)}년${resM % 12 ? ` ${resM % 12}개월` : ''}`,
          r.exempt === 'full' ? '1세대 1주택 비과세' : r.exempt === 'partial' ? `1세대 1주택 — 12억 원 넘는 부분만 과세 · 장기보유특별공제 ${Math.round(r.ltdRate * 100)}%(${ltd})` : r.heavy ? `다주택 중과 +${Math.round(r.heavy * 100)}%p · 장기보유특별공제 없음` : `장기보유특별공제 ${Math.round((r.ltdRate || 0) * 100)}%${ltd ? `(${ltd})` : ''}`],
        asOf: `세법 기준일 ${E.T.AS_OF}`, assume: ['지금 시행 중인 법으로 계산했어요', ad.assume, a.sale_date ? '' : `오늘(${isoKo(today)}) 판다고 보고 계산했어요`, expE ? XE.note(expE) : `필요경비 ${won(a.exp)}을 뺐어요(말씀하신 값)`, a.acq_adj ? (a.acq_adj === 'y' ? '살 때 조정대상지역이었다고 말씀하신 대로 계산했어요' : '살 때 조정대상지역이 아니었다고 말씀하신 대로 계산했어요') : p.acqAdj ? ((E.ADJ.info && E.ADJ.info(sdOf(a.code || ''), a.gu || '', ad.d, { code: a.code, dong: a.dong }).why) || '살 때 조정대상지역이었어요(국토교통부 공고 이력)') : ''].filter(Boolean),
        src: [{ t: '소득세법 제89·95·104조(국가법령정보센터)', url: 'https://www.law.go.kr/법령/소득세법' }] };
      if (expE) out.ask = { key: 'exp', t: '실제 필요경비(취득세·중개보수·법무사·샷시 같은 공사비 영수증)를 알려 주시면 다시 계산할게요', why: XE.note(expE) };
      return out;
    } };

  /* 취득세: tax-engine acqTax 그대로 */
  /* temp: 일시적 2주택(예전 집을 기한 안에 팔 예정 — 1주택 세율) · first: 생애최초(본인·배우자 집 가진 적 없음 — 12억 이하 200만 원 한도 감면). 300문항 채점 12/5: 두 경우를 넣을 칸이 없어 8%·감면 없음으로 계산하던 것 */
  /* kind: 부동산 종류(대표 12/10 22:27 — 아파트·빌라·단독·다가구는 주택 세율, 오피스텔·상가·건물·토지 4.6%, 농지 3.4%), corp=y 법인 주택 12% — tax-engine acqTaxKind(화면·규칙 경로와 같은 함수) */
  const KIND_OPTS = ['apt', 'villa', 'dandok', 'dagagu', 'offi', 'comm', 'building', 'land', 'farmland'];
  TOOLS.acq_tax = { t: '취득세', d: '단지 후보를 계산할 때는 area(전용㎡)를 넣으면 85㎡ 초과 여부를 그 값으로 정해요(이 경우 85㎡ 이하·초과를 둘 다 계산하지 않아요). 이미 집이 있는데 예전 집을 팔 예정이면 temp=y(일시적 2주택), 본인·배우자가 집을 가진 적 없으면 first=y(생애최초 감면). kind: apt 아파트·villa 빌라·dandok 단독·dagagu 다가구(주택 세율) / offi 오피스텔·comm 상가·building 건물·land 토지·farmland 농지(주택 아님 — houses 는 1). 법인이 사면 corp=y. 입주권·분양권을 살 때: 입주권은 철거 전이면 주택(houses·price=권리가액+프리미엄), 철거 뒤면 kind land(토지 4.6%) — 단계를 모르면 두 경우를 각각 계산해 표로, 분양권은 살 때 취득세 없이 준공 때 분양가+프리미엄 기준(price)으로 계산.',
    args: { price: { type: 'money', req: 1 }, houses: { type: 'int', min: 1, max: 4 }, code: { type: 'code' }, gu: { type: 'str' }, over85: { type: 'enum', opts: ['y', 'n'] }, temp: { type: 'enum', opts: ['y', 'n'] }, first: { type: 'enum', opts: ['y', 'n'] }, kind: { type: 'enum', opts: KIND_OPTS }, corp: { type: 'enum', opts: ['y', 'n'] }, area: { type: 'int', min: 1, max: 2000, dec: 1 } },
    run(a, E) {
      if (a.over85 == null && +a.area > 0) a = Object.assign({}, a, { over85: +a.area > 85 ? 'y' : 'n' });   // 전용면적을 알면 85㎡ 초과 여부는 그 값으로(6차 재확인 M3-10-apt#3 — 142.1㎡ 단지에 85㎡ 이하·초과 둘 다)
      const adj = a.code || a.gu ? E.ADJ.isAdjusted(sdOf(a.code || ''), a.gu || '', E.today, { code: a.code }) === true : false;
      const nonHouse = a.kind && E.T.isHouseKind && !E.T.isHouseKind(a.kind);
      if ((nonHouse || a.corp === 'y') && E.T.acqTaxKind) {
        const k = E.T.acqTaxKind({ kind: a.kind || 'apt', price: a.price * 1e4, corp: a.corp === 'y', over85: a.over85 === 'y' });
        /* 계산표(engine #333 매트릭스 — 오피스텔·건물 취득세 답에 표가 없던 것): 엔진 값 그대로 나눠 보이기 */
        const P0 = a.price * 1e4, base = k.acq != null ? k.acq : Math.round(P0 * k.rate), edu = k.edu != null ? k.edu : Math.round(P0 * (k.eduRate || 0)), farm = k.farm != null ? k.farm : Math.round(P0 * (k.farmRate || 0));
        const calcView = { title: '취득세 계산(주택 외)', inputs: [{ label: '매매가', value: won(a.price) }, { label: '종류', value: String(k.why || '').split('(')[0] || '주택 외' }], result: { label: '취득세 합계(지방교육세·농어촌특별세 포함)', value: won(man(k.total)) },
          rows: [{ label: `취득세(${Math.round(k.rate * 10000) / 100}%)`, value: won(man(base)) }, { label: `지방교육세(${Math.round((k.eduRate || 0) * 10000) / 100}%)`, value: won(man(edu)) }, { label: `농어촌특별세(${Math.round((k.farmRate || 0) * 10000) / 100}%)`, value: won(man(farm)) }, { label: '합계', value: won(man(k.total)), note: `세율 합계 ${Math.round((k.rate + (k.eduRate || 0) + (k.farmRate || 0)) * 10000) / 100}%` }] };
        return { ok: true, value: { total_won: k.total, total: man(k.total), rate: k.rate, heavy: !!k.heavy, why: k.why, kind: k.kind, calcView },
          basis: [`세율 ${Math.round(k.rate * 10000) / 100}% — ${k.why}`, `지방교육세 ${Math.round(k.eduRate * 10000) / 100}% · 농어촌특별세 ${Math.round(k.farmRate * 10000) / 100}% 포함`], asOf: `세법 기준일 ${E.T.AS_OF}`,
          assume: (k.notes || []).slice(0, 2), src: [{ t: a.corp === 'y' ? '지방세법 제13조의2(법인 주택 중과)' : '지방세법 제11조 제1항 제7호(주택 외 유상취득)', url: 'https://www.law.go.kr/법령/지방세법' }] };
      }
      if (!(+a.houses >= 1) && a.first === 'y') a = Object.assign({}, a, { houses: 1 });   // 첫 집이라고 했으면 산 뒤 1채 — 아래 가정 줄에 밝힘
      if (!(+a.houses >= 1)) return { ok: false, why: 'need', need: ['houses'], ask: { t: '이번에 사면 세대가 가진 집이 몇 채가 되나요?', why: '주택 취득세는 산 뒤 집 수(1채·2채·3채 이상)에 따라 세율이 1~12%로 달라져요' } };   // 주택 외(오피스텔·상가·건물·토지)는 집 수 없이 계산(12/23 매트릭스 V6 — houses 를 빼고 부르면 인자 오류로 표 없는 답)
      /* 생애 첫 집 감면(지방세특례제한법 제36조의3 — 본인·배우자가 집을 가진 적이 없을 때)은 이 집이 첫 집일 때만. 산 뒤 2채·3채 계산에 함께 넣지 않음(1/1 대조: 6억 첫 집 질문에 2채·3채도 460만 원) */
      const noFirst = a.first === 'y' && a.houses >= 2; if (noFirst) a = Object.assign({}, a, { first: 'n' });
      const r = E.T.acqTax({ price: a.price * 1e4, houses: a.houses, adj, over85: a.over85 === 'y', temp: a.temp === 'y' && a.houses === 2, first: a.first === 'y' });
      const pct = x => `${Math.round(x * 100000) / 1000}%`;
      const calcView = { title: '취득세 계산', inputs: [cvRow('매매가', a.price * 1e4), cvRow('취득 뒤 주택 수', `${a.houses}채`), cvRow('조정대상지역', adj ? '예' : '아니요'), cvRow('전용 85㎡ 초과', a.over85 === 'y' ? '예' : '아니요(85㎡ 이하로 계산)')].concat(a.first === 'y' ? [cvRow('생애최초', '예')] : []),
        result: cvRow('취득세 합계(지방교육세·농어촌특별세 포함)', r.total), rows: [cvRow(`취득세(${pct(r.rate)})`, r.acq, r.why)].concat(r.relief ? [cvRow('생애최초 감면', '-' + wonW(r.relief), '한도 200만 원')] : [], [cvRow(`지방교육세(${pct(r.eduRate)})`, r.edu)], r.farm ? [cvRow(`농어촌특별세(${pct(r.farmRate)})`, r.farm)] : [], [cvRow('합계', r.total)]) };
      return { ok: true, value: { total_won: r.total, total: man(r.total), rate: r.rate, heavy: !!r.heavy, why: r.why, calcView },
        basis: [`세율 ${Math.round(r.rate * 10000) / 100}% — ${r.why}`, a.over85 === 'y' ? '지방교육세·농어촌특별세(전용 85㎡ 초과 0.2%) 포함' : '지방교육세 포함 · 전용 85㎡ 이하로 계산(넘으면 농어촌특별세 0.2% 추가)'].concat(r.relief ? [`생애최초 감면 ${won(man(r.relief))}`] : []), asOf: `세법 기준일 ${E.T.AS_OF}`, assume: [a.houses === 1 ? '산 뒤 우리 세대 집이 이 집 하나라고 보고 계산했어요' : '', noFirst ? `산 뒤 ${a.houses}채가 되는 경우라 생애 첫 집 감면은 넣지 않았어요` : '', a.houses === 2 && adj && a.temp !== 'y' ? '예전 집을 계속 가진다고 보고 계산했어요 — 기한 안에 팔 예정(일시적 2주택)이면 1~3%로 줄어요' : ''].concat((r.notes || []).slice(0, 1)).filter(Boolean),
        src: [{ t: '지방세법 제11조·제13조의2(국가법령정보센터)', url: 'https://www.law.go.kr/법령/지방세법' }] };
    } };

  /* 대출 한도·매달 갚을 돈: loan-core limit 그대로. 소득을 모르면 소득 심사 전 최대(담보 비율·가격대 한도)만 */
  TOOLS.loan_limit = { t: '대출 한도·이자', d: '주택(아파트·빌라·단독·다가구)을 사는 경우 전용. 상가·건물·토지·오피스텔 매수나 전세·월세 보증금(세입자) 대출에는 부르지 않음(calc #385 — 부르면 한도 없이 확인 방법 안내만 돌아옴). 지역 구분(group)은 넣지 말고 사용자가 말한 지역의 code.', args: { price: { type: 'money', req: 1 }, income: { type: 'money' }, own: { type: 'enum', opts: ['none', 'first', 'one'] }, code: { type: 'code' }, group: { type: 'enum', opts: ['reg', 'capfree', 'local'] }, debt: { type: 'int', min: 0, max: 9999999 }, rate: { type: 'int', min: 1, max: 15, dec: 1 } },
    run(a, E) {
      const L = E.L, own = a.own || 'none', rate = a.rate || L.ctx({ g: 'local' }).rate;   // 말하지 않은 금리 = 대출 계산기 엔진 기본 가정(계산 카드와 같은 값, calc #385 H1)
      const r = L.limit({ price: a.price, code: a.code, g: a.code ? undefined : (a.group || L.ANY_GROUP), own, income: a.income || 0, debt: a.debt || 0, rate });
      const ab = Math.floor(Math.min(r.a, r.b)), noInc = !a.income;
      const max = noInc ? ab : Math.floor(r.L);
      const BY = { LTV: '담보 비율(LTV)', DSR: '소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '소득 기준(DTI)', BAN: '대출 금지 규칙' };
      const by = noInc ? (r.b < r.a ? 'CAP' : 'LTV') : r.by;
      const pay = max > 0 ? Math.round(L.monthly ? L.monthly(max, rate, r.term) : r.pay) : 0;
      const OWN = { none: '무주택', first: '생애 첫 집', one: '1주택(기존 집 처분 조건)' };
      const calcView = { title: '대출 한도 계산', inputs: [cvM('집값', a.price), cvM('연 소득', noInc ? '모름(소득 심사 전 최대)' : a.income), cvM('주택 보유', OWN[own] || own), cvM('금리·기간', `연 ${rate}%${a.rate ? '' : '(가정)'} · ${r.term}년 원리금 균등`)].concat(a.debt ? [cvM('기존 대출 1년 원리금', a.debt)] : []),
        result: cvM('대출 한도(가장 작은 값)', max, `정하는 규칙: ${BY[by] || by}`),
        rows: [cvM(`담보 비율(LTV ${Math.round(r.ltv * 100)}%)`, Math.floor(r.a))].concat(isFinite(r.b) ? [cvM('가격대별 최대', Math.floor(r.b))] : [], noInc ? [] : [cvM('소득 기준(DSR)', Math.floor(r.d))], [cvM('한도', max), cvM('필요한 현금(집값 − 한도)', Math.max(0, a.price - max), '취득세·중개보수 별도'), cvM('매달 갚을 돈(원리금)', pay)]) };
      return { ok: true, value: Object.assign({ max, cashNeed: Math.max(0, a.price - max), by, ltv: r.ltv, ltvAmt: Math.floor(r.a), cap: isFinite(r.b) ? Math.floor(r.b) : null, dsr: noInc ? null : Math.floor(r.d), pay, term: r.term, rate, group: r.g, noIncome: noInc, incomeNeed: r.incomeNeed || 0, calcView }, noInc ? { next_ask: '연소득과 기존 대출 월 상환액을 알려 주시면 실제 한도를 다시 계산해 드릴게요.', next_use: '소득을 모르는 한도예요 — 답 마지막에 next_ask 를 그대로 한 번 물으세요(소득을 가정하지 말기)' } : {}),
        basis: [`한도를 정하는 규칙: ${BY[by] || by}`, `담보 비율 ${Math.round(r.ltv * 100)}% → ${won(Math.floor(r.a))}`, isFinite(r.b) ? `가격대별 최대 ${won(Math.floor(r.b))}` : '', noInc ? '' : `소득 기준(DSR) ${won(Math.floor(r.d))}`].filter(Boolean),
        asOf: `대출 규칙 기준일 ${L.R.ASOF} · 규제지역 ${L.R.REG_CHECKED}`, assume: [OWN[own] + ' 기준', `금리 연 ${rate}%${a.rate ? '' : '(가정)'} · ${r.term}년 원리금 균등`, noInc ? '연 소득을 몰라 소득 심사 전 최대예요 — 소득에 따라 더 줄 수 있어요' : '', a.debt ? '' : '다른 대출은 없다고 봤어요'].filter(Boolean),
        src: [{ t: '금융위원회 가계부채 관리방안·은행업감독규정', url: 'https://www.fsc.go.kr/' }] };
    } };

  /* 살 수 있는 집값(afford) — 집값을 아직 모를 때 '연소득·현금·기존 대출'로 살 수 있는 가격 범위를 거꾸로 계산하고(대출 한도 계산기와 같은 loan-core ctx·dsrMax·maxPrice),
     '월 상환액 → 빌릴 수 있는 원금'도 같은 연금 공식(loan-core annuity)으로. 금리는 말한 값이 없으면 대출 계산기 기본 가정(연 4%)이고 스트레스 가산·LTV·가격대 한도는 loan-rules 의 기준일 표 그대로 */
  TOOLS.afford = { t: '살 수 있는 집값·월 상환액으로 빌릴 원금', d: '집값을 모를 때 연소득·현금으로 살 수 있는 집값 범위와 소득(DSR) 기준 대출 원금 한도(income·cash). pay 만 주면 월 상환액으로 빌릴 수 있는 원금. 기존 대출은 월 상환액(debt_pay). 지역은 region(구 이름)이나 code. 주택 매수 전용 — 상가·건물·토지·오피스텔 매수나 전세·월세 보증금에는 부르지 않음.',
    args: { income: { type: 'money' }, cash: { type: 'money' }, debt_pay: { type: 'int', min: 0, max: 9999999 }, pay: { type: 'money' }, own: { type: 'enum', opts: ['none', 'first', 'one'] }, region: { type: 'str' }, code: { type: 'code' }, group: { type: 'enum', opts: ['reg', 'capfree', 'local'] }, rate: { type: 'int', min: 1, max: 15, dec: 1 }, term: { type: 'int', min: 5, max: 40 } },
    run(a, E) {
      const L = E.L, R = L.R;
      /* 연봉만 말한 '대출 얼마 나와요?'(12/16 일반 AI 비교 — 현금을 되물어 미룸): 소득 기준(DSR) 대출 원금 한도는 현금 없이도 나오므로 현금 0으로 계산하고 그 사실을 가정에 밝힘 */
      const noCash = !!a.income && !a.cash && !a.pay; if (noCash) a = Object.assign({}, a, { cash: 0 });
      if (!(a.income && (a.cash || noCash)) && !a.pay) return { ok: false, why: 'need', need: [a.income ? 'cash' : 'income'], value: {} };
      let code = a.code || '';
      if (!code && a.region) { const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null; code = ex && ex.region && ex.region.code ? ex.region.code : ''; }
      const unknownRegion = !code && !a.group;
      const g = a.group || (code ? R.groupOf(code) : L.ANY_GROUP), own = a.own || 'none', rate = a.rate || L.ctx({ g: 'local' }).rate, rateGiven = !!a.rate;
      const GN = { reg: '규제지역(조정대상·투기과열)', capfree: '수도권 비규제지역', local: '지방(비수도권)' }, OWN = { none: '무주택', first: '생애 첫 집', one: '1주택(기존 집 처분 조건)' };
      const c0 = L.ctx({ g, own, rtype: 'var', income: a.income || 0, cash: a.cash || 0, debt: (a.debt_pay || 0) * 12, rate, term: a.term });
      const term = c0.term, assume = [`${OWN[own]} 기준`, `금리 연 ${rate}%${rateGiven ? '' : '(대출 계산기 기본 가정 — 실제 금리 아님)'} · ${term}년 원리금 균등${a.term && a.term > term ? ` (말씀하신 ${a.term}년은 이 지역 규제 최대 ${term}년으로 줄였어요)` : ''}`,
        `소득 기준(DSR)에는 금리에 스트레스 금리 ${c0.stress}%p를 더해요(변동금리 기준, 규칙 기준일 ${R.ASOF})`, `담보 비율(LTV) ${Math.round(c0.ltv * 100)}% · 은행 DSR ${Math.round(c0.dsrRatio * 100)}%`];
      const value = { group: g, groupName: GN[g], own, rate, term, stress: c0.stress, dsrRate: Math.round((rate + c0.stress) * 100) / 100, ltv: c0.ltv, regionKnown: !unknownRegion }, basis = [];
      if (a.pay) {
        const an = L.annuity(rate, term), anS = L.annuity(rate + c0.stress, term);
        value.fromPay = { pay: a.pay, principal: Math.floor(a.pay * an), principalStress: Math.floor(a.pay * anS), perMan: Math.round(L.monthly(10000, rate, term)) };
        basis.push(`매달 ${won(a.pay)}를 연 ${rate}%로 ${term}년 갚는 원금 = ${won(value.fromPay.principal)}`, `같은 금액을 DSR 심사(스트레스 금리 ${c0.stress}%p 더한 연 ${value.dsrRate}%)로 보면 원금 ${won(value.fromPay.principalStress)}`);
      }
      if (noCash) {   // 현금을 말하지 않음: 소득 기준(DSR) 대출 원금 한도만
        const dsrP = Math.floor(L.dsrMax(c0)), room = Math.max(0, a.income * c0.dsrRatio - (a.debt_pay || 0) * 12);
        value.dsrPrincipal = dsrP; value.dsrPayYear = Math.round(room); value.dsrPayMonth = Math.round(room / 12); value.noCash = true;
        basis.push(`소득 기준(DSR): 연소득 ${won(a.income)} × ${Math.round(c0.dsrRatio * 100)}%${a.debt_pay ? ` − 기존 대출 연 원리금 ${won(Math.round(a.debt_pay * 12))}` : ''} = 매달 ${won(Math.round(room / 12))}까지 → 대출 원금 한도 약 ${won(dsrP)}`);
        assume.push('현금(보유 자금)을 말씀하지 않아 소득 기준 대출 원금 한도만 계산했어요 — 실제 대출은 집값의 담보 비율(LTV)과 가격대별 최대 금액으로 더 줄 수 있어요(현금을 알려 주시면 살 수 있는 집값까지 계산)');
        if (unknownRegion) assume.push('지역을 몰라 수도권 비규제지역으로 계산했어요');
        if (!a.debt_pay) assume.push('기존 대출은 없다고 계산했어요');
      }
      if (a.income && a.cash) {
        const dsrP = Math.floor(L.dsrMax(c0)), room = Math.max(0, a.income * c0.dsrRatio - (a.debt_pay || 0) * 12);
        const pAll = L.maxPrice(c0, undefined), pLtv = L.maxPrice(c0, Infinity), c1 = L.ctx({ g, own, rtype: 'var', income: a.income, cash: a.cash, debt: (a.debt_pay || 0) * 12, rate, term: a.term });
        const n = pAll ? L.need(pAll, c1, undefined) : null, cd = n ? n.cost : null;
        let cashOnly = 0; for (let P = 1000; P <= 800000; P += 100) { if (P + L.extra(P, Object.assign({}, c1), false) <= a.cash) cashOnly = P; else break; }
        value.dsrPrincipal = dsrP; value.dsrPayYear = Math.round(room); value.dsrPayMonth = Math.round(room / 12);
        value.ceiling = pAll; value.ceilingLtvOnly = pLtv; value.cashOnly = cashOnly;
        if (n) value.at = { price: pAll, loan: Math.floor(n.loan.L), by: n.loan.by, cost: Math.round(n.need - (pAll - n.loan.L)), tax: Math.round(cd.acq - cd.relief + cd.edu + cd.farm), broker: Math.round(cd.broker), etc: c1.etc, own: Math.round(n.need), left: Math.round(a.cash - n.need), pay: Math.round(L.monthly(n.loan.L, rate, term)) };
        value.range = { lo: cashOnly, hi: pAll };
        basis.push(`소득 기준(DSR): 연소득 ${won(a.income)} × ${Math.round(c0.dsrRatio * 100)}%${a.debt_pay ? ` − 기존 대출 연 원리금 ${won(Math.round(a.debt_pay * 12))}` : ''} = 매달 ${won(Math.round(room / 12))}까지 → 대출 원금 ${won(dsrP)}`,
          (pLtv === pAll ? `담보 비율·가격대 한도로 살 수 있는 집값 상한 ${won(pLtv)} — 소득 기준(DSR)은 이 한도를 더 줄이지 않아요` : `담보 비율·가격대 한도만 보면 살 수 있는 집값 ${won(pLtv)}, 소득 기준까지 함께 보면 ${won(pAll)}`),
          `현금 ${won(a.cash)}으로 필요한 돈(집값 − 대출 + 취득세·중개보수·기타 ${won(c1.etc)})을 맞추는 상한 — 대출 없이 현금만이면 ${won(cashOnly)}`);
        if (n) basis.push(`상한 ${won(pAll)}일 때: 대출 ${won(Math.floor(n.loan.L))}(막는 규칙: ${({ LTV: '담보 비율', CAP: '가격대별 최대 금액', DSR: '소득 기준(DSR)', DTI: '소득 기준(DTI)', BAN: '대출 금지' })[n.loan.by] || n.loan.by}), 취득세·중개보수·기타 ${won(Math.round(n.need - (pAll - n.loan.L)))}, 월 상환 ${won(value.at.pay)}`);
        if (unknownRegion) assume.push('지역을 몰라 수도권 비규제지역으로 계산했어요 — 규제지역이면 담보 비율이 낮아 상한이 줄어요');
        assume.push('취득세·중개보수는 집예보 세금·중개보수 엔진 값(중개보수는 법정 상한), 이사·등기·수리 등 기타 비용 1,000만 원 가정', '이미 가진 다른 주택담보·신용대출은 월 상환액(debt_pay)으로만 반영해요');
        if (!a.debt_pay) assume.push('기존 대출은 없다고 계산했어요');
      }
      return { ok: true, value, basis, asOf: `대출 규칙 기준일 ${R.ASOF} · 규제지역 ${R.REG_CHECKED}`, assume, src: [{ t: '금융위원회 가계부채 관리방안·스트레스 DSR 시행방안', url: 'https://www.fsc.go.kr/' }] };
    } };

  /* 갈아타기 순자금: 판 돈 − 세금 − 중개보수 − 갚을 대출 = 손에 남는 돈 → 살 집 + 취득세 + 중개보수 − 대출 = 필요한 내 돈 → 부족/여유 */
  TOOLS.switch_funds = { t: '갈아타기 순자금', args: { sale: { type: 'money', req: 1 }, tax: { type: 'int', min: 0, max: 9999999, req: 1 }, debt: { type: 'int', min: 0, max: 9999999 }, buy: { type: 'money', req: 1 }, buy_tax: { type: 'int', min: 0, max: 9999999, req: 1 }, loan: { type: 'int', min: 0, max: 9999999, req: 1 }, cash: { type: 'int', min: 0, max: 9999999 } },
    run(a, E) {
      const fs = E.L.brokerSale(a.sale).broker, fb = E.L.brokerSale(a.buy).broker;
      const net = Math.round(a.sale - a.tax - fs - (a.debt || 0));
      const need = Math.round(a.buy + a.buy_tax + fb);
      const own = Math.round(net + (a.cash || 0));
      const gap = Math.round(own + a.loan - need);   // + 여유, − 부족
      const calcView = { title: '갈아타기 자금 계산', inputs: [cvM('판 값', a.sale), cvM('살 집 값', a.buy), cvM('새 집 대출', a.loan)].concat(a.cash ? [cvM('가진 현금', a.cash)] : []),
        result: cvM(gap >= 0 ? '여유' : '부족', Math.abs(gap)),
        rows: [cvM('판 값', a.sale), cvM('양도세', '-' + won(a.tax)), cvM('중개보수(팔 때)', '-' + won(Math.round(fs)))].concat(a.debt ? [cvM('갚을 대출', '-' + won(a.debt))] : [], [cvM('손에 남는 돈', net), cvM('살 집 값', a.buy), cvM('취득세', a.buy_tax), cvM('중개보수(살 때)', Math.round(fb)), cvM('필요한 돈', need)], a.cash ? [cvM('가진 현금', a.cash)] : [], [cvM('대출', a.loan), cvM(gap >= 0 ? '여유' : '부족', Math.abs(gap), '손에 남는 돈 + 현금 + 대출 − 필요한 돈')]) };
      return { ok: true, value: { net, sellFee: Math.round(fs), buyFee: Math.round(fb), need, own, loan: a.loan, gap, calcView },
        basis: [`손에 남는 돈 = 판 돈 ${won(a.sale)} − 양도세 ${won(a.tax)} − 중개보수 ${won(fs)}${a.debt ? ` − 갚을 대출 ${won(a.debt)}` : ''}`, `필요한 돈 = 살 집 ${won(a.buy)} + 취득세 ${won(a.buy_tax)} + 중개보수 ${won(fb)}`, `${gap >= 0 ? '여유' : '부족'} = 손에 남는 돈${a.cash ? ' + 가진 현금' : ''} + 대출 − 필요한 돈`],
        asOf: '', assume: [a.debt ? '' : '지금 집에 갚을 대출은 없다고 봤어요', '중개보수는 법정 상한(부가세 포함)이에요 — 협의로 줄 수 있어요', '이사·등기·수리 비용은 따로예요'].filter(Boolean),
        src: [{ t: '공인중개사법 시행규칙 제20조·시·도 조례(주택 중개보수 상한 요율)', url: 'https://www.law.go.kr/' }] };
    } };

  /* 규제 확인: 그 구·동이 오늘 조정대상지역·투기과열지구·토지거래허가구역인지(reg-zones 표 그대로) */
  TOOLS.reg_check = { t: '규제 확인', args: { code: { type: 'code', req: 1 }, dong: { type: 'str' } },
    run(a, E) {
      const R = E.REG, s = R.status(a.code, E.today), th = R.thpRows(a.code, E.today, a.dong || '');
      const thp = th.apt || th.dong || null, so = thp && R.srcOf ? R.srcOf(thp) : null;
      return { ok: true, value: { adj: s.adj === true, ovh: s.ovh === true, thp: thp ? { from: thp.f, until: thp.until || null, sub: thp.sub } : null },
        basis: [s.adj === true ? '조정대상지역' : '', s.ovh === true ? '투기과열지구' : '', thp ? `토지거래허가구역(${thp.sub}, ${isoKo(thp.f)}부터${thp.until ? ` ${isoKo(thp.until)}까지 지정` : ''})` : ''].filter(Boolean),
        asOf: R.basis(), assume: [], src: so ? [{ t: so.nm, url: so.url }] : [] };
    } };

  /* 공시가격 찾기(engine #162 — 대표 12/5 09:51 '공시가격 집예보에 있지 않나?'): 단지(danji_find 결과)·평형 → 국토교통부 공동주택 공시가격(매년 1월 1일 기준)
     같은 평형 호별 중간값(assets/gongsi.js — jangdaejang-data data/gongsi/{시군구}.json). 평형을 모르면 호 수가 가장 많은 평형. 자료가 없으면 null(지어내지 않음)
     E.gongsi = { load(code) → 시군구 파일, pick(file, o) } (브라우저 window.JDJ_GONGSI) */
  /** 공시가격 찾기 → { gs, why: ''|'nodata'|'load'|'nodanji'|'noband', bands:[{band, area}] } — 못 찾은 이유를 답에 그대로(engine #168) */
  async function gongsiTry(E, d, area) {
    const GS = E && E.gongsi;
    if (!GS) return { gs: null, why: 'load', bands: [] };
    if (!d || !/^\d{5}$/.test(String(d.code || '')) || !d.dong || d.jibun == null || d.jibun === '') return { gs: null, why: 'nodanji', bands: [] };
    let f = null; try { f = await GS.load(d.code); } catch (e) { f = null; }
    if (!f || !f.u) return { gs: null, why: 'load', bands: [] };
    const o = { code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt };
    const rows = GS.rowsOf ? GS.rowsOf(f, o) : (f.u[`${d.code}|${d.dong}|${d.jibun}|${d.apt}`] || f.u[`${d.code}|${d.dong}|${d.jibun}`] || []);
    if (!rows || !rows.length) return { gs: null, why: 'nodanji', bands: [] };
    let dflt = false;
    if (area > 0) o.area = area;
    else { const top = rows.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0))[0]; o.band = top[0]; dflt = true; }
    const r = GS.pick(f, o);
    if (!r) return { gs: null, why: 'noband', bands: rows.filter(x => x[1] > 0).sort((x, y) => (y[2] || 0) - (x[2] || 0)).map(x => ({ band: x[0], area: x[8] })) };
    return { gs: Object.assign(r, { dflt, apt: d.apt }), why: '', bands: [] };
  }
  async function gongsiOf(E, d, area) { return (await gongsiTry(E, d, area)).gs; }
  const dayKo = d => ISO.test(String(d || '')) ? isoKo(d) : '';
  /** 공시가격 자동 조회 결과 → 한 줄 설명(만 원 금액은 모두 자료 값) */
  function gongsiLine(g) {
    if (!g) return '';
    const rng = g.lo && g.hi && g.lo !== g.hi ? `층에 따라 ${won(g.lo)}~${won(g.hi)}` : g.n > 1 && g.min !== g.max ? `호에 따라 ${won(g.min)}~${won(g.max)}` : '';
    return `${won(g.v)}(${g.band} ${g.n > 1 ? `${g.n.toLocaleString('ko-KR')}호 ` : ''}중간값${rng ? `, ${rng}` : ''})`;
  }

  /* 종부세: tax-engine compTax 그대로(engine #167 과세 연도 규칙표). 공시가격은 사용자가 말한 값, 아니면 집예보 공시가격 자료(국토교통부 공동주택 공시가격)에서 단지·평형으로 찾은 값 — 시세로 공시가격을 짐작하지 않음.
     2027년분~는 국회 통과·공포 전 개정법으로 계산한 하한(lowerBound) → '적어도'. 실거주 여부를 모르면 12억 공제로 계산하고 되묻기 표시 */
  TOOLS.comp_tax = { t: '종부세', d: '공시가격(price)을 모르면 묻지 말고 danji(danji_find 결과)와 area(전용㎡, 34평이면 84)를 넣으세요 — 국토교통부 공시가격 같은 평형 중간값으로 계산해요. 부부 공동명의(50:50)면 joint:"y" — 각자 9억 원 공제 금액과 1세대 1주택 특례(12억 공제·세액공제) 금액을 둘 다 계산해 적은 쪽을 알려 줘요.',
    args: { price: { type: 'money' }, danji: { type: 'danji' }, area: { type: 'int', min: 20, max: 300 }, year: { type: 'int', min: 2026, max: 2030 }, one: { type: 'enum', opts: ['y', 'n'] }, joint: { type: 'enum', opts: ['y', 'n'] }, resident: { type: 'enum', opts: ['y', 'n'] }, age: { type: 'int', min: 19, max: 110 }, years: { type: 'int', min: 0, max: 60 } },
    async run(a, E) {
      const year = a.year || 2026, one = a.one !== 'n';
      let price = a.price, gs = null;
      if (!(price > 0)) {
        if (!a.danji) return { ok: false, why: 'need', need: ['pub'] };
        const gt = await gongsiTry(E, a.danji, a.area); gs = gt.gs;
        if (!gs) return { ok: false, why: 'nogongsi', need: ['pub'], value: { danji: a.danji.apt, reason: gt.why, bands: gt.bands } };
        price = gs.v;
      }
      const r = E.T.compTax({ prices: [price * 1e4], one, year, resident: a.resident === 'y' ? true : a.resident === 'n' ? false : undefined, age: a.age || 0, years: a.years || 0 });
      const rule = (E.T.CPT_RULES || []).find(x => x.id === r.rule) || {};
      const gy = gs && gs.y ? +gs.y : 0;
      /* 부부 공동명의(engine #367 12/22 MX058): 각자 공시가격 절반 × 9억 공제(종부세법 제8조) ×2명 vs 1세대 1주택 특례(제10조의2 — 12억 공제·세액공제, 위 r). 같은 엔진 compTax 그대로 */
      let jt = null;
      if (a.joint === 'y') {
        const rj = E.T.compTax({ prices: [price * 1e4 / 2], one: false, year });
        const sum = rj.total * 2, oneTot = one ? r.total : null;
        jt = { per_won: rj.total, sum_won: sum, sum: man(sum), per: man(rj.total), none: rj.base <= 0, ded: man(rj.ded),
          special: one ? man(oneTot) : null, better: one ? (sum < oneTot ? 'joint' : sum > oneTot ? 'special' : 'same') : 'joint' };
      }
      return { ok: true, value: { year, price, joint: jt, total_won: r.total, total: man(r.total), lowerBound: !!r.lowerBound, ded: man(r.ded), base: man(r.base), none: r.base <= 0, askResident: one && year >= 2027 && a.resident == null, status: r.status,
          pub: gs ? { v: gs.v, lo: gs.lo, mid: gs.mid, hi: gs.hi, min: gs.min, max: gs.max, n: gs.n, band: gs.band, area: gs.area, d: gs.d, y: gs.y, dflt: gs.dflt, auto: true } : null },
        basis: [`${year}년분 · 공시가격 ${won(price)} − 공제 ${won(man(r.ded))} = ${r.base > 0 ? '과세' : '공제 안이라 종부세 없음'}`, r.base > 0 ? `공정시장가액비율 ${Math.round(r.fmr * 100)}% · 세율 ${r.rateText}` : '', one && r.credit ? `고령·장기보유 세액공제 ${Math.round(r.creditRate * 100)}%` : '',
          gs ? `공시가격 ${gongsiLine(gs)} — ${dayKo(gs.d) || gs.y + '년'} 기준 국토교통부 공동주택 공시가격` : '',
          jt ? `부부 공동명의(50:50): 한 사람 공시가격 ${won(price / 2)} − 공제 ${won(jt.ded)} → ${jt.none ? '각자 종부세 없음(0원)' : '한 사람 ' + won(jt.per) + ' × 2명 = ' + won(jt.sum)}` : '',
          jt && one ? `1세대 1주택 특례(공동명의 신청 시, 12억 공제·세액공제) ${won(man(r.total))} → ${jt.better === 'joint' ? '각자 9억 공제가 더 적어요' : jt.better === 'special' ? '특례 신청이 더 적어요' : '두 방법이 같아요'} — 특례는 9월 16~30일 신청(종합부동산세법 제10조의2)` : '',
          jt ? '재산세는 집 한 채 기준 세액을 지분대로 나눠 내므로 공동명의로 합계가 줄지 않아요' : ''].filter(Boolean),
        asOf: `세법 기준일 ${E.T.AS_OF}${gs && gs.d ? ` · 공시가격 ${dayKo(gs.d)} 기준` : ''}`,
        assume: [one ? '우리 세대 집이 이 집 하나(1세대 1주택)라고 보고 계산했어요' : '', gs ? '공시가격은 같은 평형 여러 호의 중간값이에요 — 우리 집 동·층에 따라 조금 달라요' : '', gs && gs.dflt ? `평형을 말씀하지 않아 이 단지에서 가장 흔한 ${gs.band} 기준이에요` : '',
          gs && gy && year > gy ? `${year}년분도 ${gy}년 공시가격 그대로라고 보고 계산했어요(새 공시가격은 보통 그해 4월 말 발표)` : '',
          r.lowerBound ? `${year}년분은 국회 통과(2026.12.2)·공포 전 개정법으로 계산한 하한이에요 — 실제는 이보다 많을 수 있어요` : '', rule.status === 'passed' ? rule.what : ''].concat(r.notes.filter(n => !/하한/.test(n))).filter(Boolean),
        src: [{ t: '종합부동산세법 제8·9조(국가법령정보센터)', url: 'https://www.law.go.kr/법령/종합부동산세법' }].concat(gs ? [{ t: '국토교통부 공동주택 공시가격(부동산공시가격알리미)', url: 'https://www.realtyprice.kr/notice/main/mainBody.htm' }] : []) };
    } };

  /* 청약·재개발 단계: 길잡이 계산(guide-core solve) 그대로 — 카드 숫자를 값으로 */
  async function viaSolve(id, a, E) {
    if ((!E.SC || !E.SC.length) && E.scP) { try { await E.scP(); } catch (e) {} }   // 내 비서 화면: 시나리오를 처음 부를 때 받음(12/16)
    const sc = (E.SC || []).find(x => x.id === id); if (!sc || !E.G) return { ok: false, why: 'nosolver' };
    const r = E.G.solve(sc, a, E);
    if (!r || r.err) return { ok: false, why: 'fail' };
    if (r.need) return { ok: false, why: 'need', need: r.need };
    return { ok: true, value: { head: r.head, nums: (r.nums || []).slice(0, 4) }, basis: (r.nums || []).slice(0, 3).map(n => `${n.k}: ${n.v}`), asOf: r.asOf || '', assume: r.note ? [r.note] : [], src: (r.src || []).map(k => ({ t: k })) };
  }
  /* married: 혼인신고일(YYYY-MM-DD 등) 또는 'n'(미혼) — 길잡이 칸(married y/n + marDate)으로 바꿔 넘겨요. 만 30세 전 혼인이면 혼인신고일부터 무주택기간을 세요(주택공급에 관한 규칙 별표1).
     300문항 채점 12/5: 날짜를 그대로 넘겨 기혼도 미혼으로 계산되던 것 · 미혼을 넣을 방법이 없던 것 */
  /* 청약 가점 산정표(engine #367 12/28 RE-MX023 광주 '가점은 어떻게 계산해요?' — 빠진 항목만 되묻고 점수 매기는 법을 말하지 않아 '일반 AI보다 못함'):
     빠진 항목이 있어 총점을 못 낼 때도 산정표는 함께 돌려줌. 대표 12/23 22:46 '일부 점수를 내지 말고 빠진 항목을 한 번에 물음'은 그대로(총점·항목 합계는 내지 않음) */
  const CY_RULE = { table: ['무주택 기간(최대 32점): 1년 미만 2점, 1년마다 2점씩, 15년 이상 32점(만 30세부터 — 그 전에 혼인했으면 혼인신고일부터)', '부양가족 수(최대 35점): 0명 5점, 1명마다 5점씩, 6명 이상 35점(본인 제외, 같은 주민등록표)', '청약통장 가입 기간(최대 17점): 6개월 미만 1점, 6개월~1년 2점, 이후 1년마다 1점, 15년 이상 17점', '세 항목을 더해 84점 만점', '예외(공용 청약 엔진 chungyak/cy-engine.js 와 같은 기준): 본인·세대원 중 집이 있으면 무주택 점수 0점 · 무주택 기간은 기본 시작일(만 30세가 된 날 — 그 전에 혼인했으면 혼인신고일)부터 — 만 30세 미만 미혼이면 0점 · 집을 가졌다가 판 적이 있으면 기본 시작일과 마지막으로 판 날 가운데 더 늦은 날부터 셈 · 청약통장이 없으면 가점제 청약 불가 · 배우자 통장 가입 기간은 2024. 3. 25. 이후 공고부터 최대 3점 더함(합쳐 17점 한도) · 부양가족은 같은 주민등록표에 있고 실제로 함께 사는 가족(2026. 11. 24. 이후 공고 — 직계존속은 3년 이상 함께 등재)'],
    use: '이 rule 은 도구 결과의 근거(value·basis 와 같음)예요. 가점 계산 방법을 물으면 이 산정표(항목별 점수 매기는 법)와 예외 줄을 그대로 설명하고, 사용자의 개인 총점·항목 점수는 빠진 항목을 받은 뒤 계산한다고 하세요(먼저 내지 않음). 빠진 항목을 물을 때도 이 표를 함께 보여 주면 사용자가 스스로 가늠할 수 있어요' };
  TOOLS.chungyak = { t: '청약', d: 'married 는 혼인신고일(예: 2018-05-20) 또는 미혼이면 n. 기간으로만 말하면("무주택 5년"·"통장 10년") nohome_years·deps·acc_years 로 — 생년월일·가입일은 되묻지 않아요. 세 항목 중 말하지 않은 것은 비워 두면 도구가 빠진 항목만 한 번에 물을 말(ask)을 줘요 — 일부 점수만 내지 말고 그 질문을 하세요. 사용자가 대충·대략·어림을 원하면 rough y(빠진 항목은 최저~최고 범위로). 통장이 "7년 2개월"처럼 달까지면 acc_months(86), 배우자 통장은 spouse_acc_months, 집이 있으면 homeown y(무주택 점수 0).', args: { birth: { type: 'when' }, married: { type: 'str' }, homeown: { type: 'enum', opts: ['y', 'n'] }, deps: { type: 'int', min: 0, max: 20 }, accd: { type: 'when' }, csido: { type: 'str' }, nohome_years: { type: 'int', min: 0, max: 60 }, acc_years: { type: 'int', min: 0, max: 60 }, rough: { type: 'enum', opts: ['y', 'n'] }, acc_months: { type: 'int', min: 0, max: 720 }, spouse_acc_months: { type: 'int', min: 0, max: 720 }, no_acc: { type: 'enum', opts: ['y', 'n'] }, spouse_none: { type: 'enum', opts: ['y', 'n'] } },
    run(a, E) {
      /* 기간으로 말한 가점(12/16 일반 AI 비교 — '무주택 5년 부양가족 3명이면 몇 점?'에 생년월일·혼인일·통장 가입일을 되물어 미룸):
         생년월일·가입일 없이 무주택 기간(년)·부양가족 수·통장 가입 기간(년)만으로 항목별 점수를 바로 계산(주택공급에 관한 규칙 별표1 가점표) */
      const accM = a.acc_months != null ? +a.acc_months : a.acc_years != null ? Math.round(+a.acc_years * 12) : null;   // 통장 기간은 달 단위로(7년 2개월 = 86개월 — 독립 검증 12/23: 정수 년만 받아 달을 버림)
      /* 가점 항목을 하나도 말하지 않았으면(운영 시험 12/24 '이번에는 청약 가점 계산해줘' → 생년월일·통장 가입일을 물음) 생년월일 대신 세 항목을 한 번에 물음 */
      if (!a.birth && !a.accd && a.nohome_years == null && accM == null && a.no_acc !== 'y' && a.deps == null && a.rough !== 'y')
        return { ok: false, why: 'need', need: ['nohome_years', 'deps', 'acc_years'], rule: CY_RULE, ask: { key: 'cy_score', t: '청약 가점을 내려면 무주택 기간(몇 년)·부양가족 수(본인 빼고)·청약통장 가입 기간(몇 년)을 알려 주세요', why: '이걸 여쭤보는 이유: 가점은 무주택 기간(최대 32점)·부양가족(35점)·통장 기간(17점)을 더한 84점 만점이에요 — 생년월일·가입일 대신 기간만 말해도 계산해요', opts: ['대충 범위로 알려 줘'] } };
      if ((a.nohome_years != null || accM != null || a.no_acc === 'y') && !a.birth && !a.accd) {
        /* 대표 12/23 22:46: 정보가 부족하면 일부 점수('통장 7년 → 9점')를 내지 말고 빠진 항목을 한 번에 물음(왜 묻는지 한 줄·고를 말). '대충'이면 rough y — 빠진 항목은 최저~최고 범위로 */
        const KO = { nohome_years: '무주택 기간(몇 년)', deps: '부양가족 수(본인 빼고 같은 주민등록표 가족)', acc_years: '청약통장 가입 기간(몇 년)' };
        const own = a.homeown === 'y', lack = ['nohome_years', 'deps', 'acc_years'].filter(k => k === 'acc_years' ? (accM == null && a.no_acc !== 'y') : k === 'nohome_years' ? (!own && a.nohome_years == null) : a[k] == null);   // 집이 있으면 무주택 점수는 0점(물을 필요 없음 — 공용 청약 엔진 CY.homeless 와 같음)
        const jo = (w, x, y) => { const c = String(w).replace(/\([^()]*\)$/, '').trim().slice(-1).charCodeAt(0) - 0xAC00; return w + (c >= 0 && c % 28 ? x : y); }, nm = ks => ks.map(k => KO[k].replace(/\(.*\)$/, '')).join('·');
        if (lack.length && a.rough !== 'y') return { ok: false, why: 'need', need: lack, rule: CY_RULE, ask: { key: 'cy_score', t: `청약 가점을 정확히 내려면 ${jo(lack.map(k => KO[k]).join('·'), '을', '를')}${lack.length > 1 ? ' 함께' : ''} 알려 주세요`,
          why: '이걸 여쭤보는 이유: 가점은 무주택 기간(최대 32점)·부양가족(35점)·통장 기간(17점)을 더한 84점 만점이라, 한 항목만 빠져도 총점이 수십 점 달라져요', opts: ['대충 범위로 알려 줘'] } };
        const rough = lack.length > 0, lo0 = { nohome_years: 0, deps: 5, acc_years: 1 }, hi0 = { nohome_years: 32, deps: 35, acc_years: 17 };
        const rows = [], basis = []; let sum = 0, max = 0;
        if (own) { rows.push('무주택 기간 집 있음 → 0점(최대 32점)'); max += 32; basis.push('세대원 중 집을 가진 사람이 있으면 무주택 기간 점수는 0점이에요'); }
        else if (a.nohome_years != null) { const y = +a.nohome_years, p = y < 1 ? 2 : Math.min(32, 2 * (Math.floor(y) + 1)); rows.push(`무주택 기간 ${y}년 → ${p}점(최대 32점)`); sum += p; max += 32; basis.push('무주택 기간: 1년 미만 2점, 1년마다 2점씩, 15년 이상 32점'); }
        if (a.deps != null) { const d = +a.deps, p = Math.min(35, 5 + 5 * d); rows.push(`부양가족 ${d >= 6 ? '6명 이상' : d + '명'} → ${p}점(최대 35점)`); if (d >= 6) basis.push('부양가족 6명 이상은 모두 35점 — 많을수록 인정 요건(같은 주민등록표, 직계존속은 3년 이상 함께 등재 등)을 꼭 확인'); sum += p; max += 35; basis.push('부양가족: 0명 5점, 1명마다 5점씩, 6명 이상 35점(본인 제외)'); }
        if (a.no_acc === 'y') { rows.push('청약통장 없음 → 0점(최대 17점)'); max += 17; basis.push('청약통장이 없으면 가점제 청약을 넣을 수 없어요 — 통장부터 만들어야 해요'); }
        else if (accM != null) { const CYE = root.JDJ_CYE || (typeof require === 'function' ? (() => { try { return require('../chungyak/cy-engine.js'); } catch (e) { return null; } })() : null), C = CYE && CYE.CY;   // 공용 청약 엔진(chungyak/cy-engine.js)과 같은 점수표
          const sc = m => C ? C.accScore(m) : (m < 6 ? 1 : m < 12 ? 2 : Math.min(17, 2 + Math.floor(m / 12))), spm = a.spouse_acc_months != null && a.spouse_none !== 'y' && +a.spouse_acc_months > 0 ? +a.spouse_acc_months : null,   /* 배우자 통장 없음·0개월은 더하지 않음(6차 CEO-CEO#4: 'spouse_acc_months 0' 이 6개월 미만 1점으로 계산돼 30점) */ sp = spm == null ? 0 : (C ? C.spouseScore(spm) : spm < 12 ? 1 : spm < 24 ? 2 : 3);
          const ownP = sc(accM), p = Math.min(17, ownP + sp), ym = m => `${Math.floor(m / 12) ? Math.floor(m / 12) + '년' : ''}${m % 12 ? (Math.floor(m / 12) ? ' ' : '') + (m % 12) + '개월' : ''}` || '0개월';
          rows.push(`청약통장 가입 ${ym(accM)}${spm != null ? ` + 배우자 ${ym(spm)}(${sp}점)` : ''} → ${p}점(최대 17점)`); sum += p; max += 17; basis.push('청약통장 가입 기간: 6개월 미만 1점, 6개월~1년 2점, 이후 1년마다 1점, 15년 이상 17점' + (spm != null ? ' · 배우자 통장은 가입 기간의 50%로 최대 3점, 합쳐 17점 한도' : '')); }
        const lo = sum + lack.reduce((x, k) => x + lo0[k], 0), hi = sum + lack.reduce((x, k) => x + hi0[k], 0);
        /* 배우자 통장(최대 3점, 합쳐 17점 한도 — 2024.3.25~): 기혼인데 배우자 통장을 모르면 '최대 몇 점 더'를 밝힘(점수를 지어 넣지 않음) */
        const wed = a.married && !/^(n|no|미혼|아니요|아니오)$/i.test(String(a.married)), accP = accM == null ? null : Math.min(17, (m => m < 6 ? 1 : m < 12 ? 2 : Math.min(17, 2 + Math.floor(m / 12)))(accM));
        const spUp = wed && a.spouse_none !== 'y' && a.spouse_acc_months == null && accP != null ? Math.min(3, 17 - accP) : 0;
        if (a.spouse_none === 'y') basis.push('배우자 통장 가입 기간은 2024. 3. 25. 이후 공고부터 본인 통장 점수에 최대 3점까지 더할 수 있어요(합쳐 17점 한도) — 배우자 통장이 없다고 하셔서 더하지 않았어요');
        const left = (rough ? ` — 모르는 ${nm(lack)}에 따라 총점 ${lo}~${hi}점(대충 범위)` : '') + (spUp ? ` · 배우자 통장이 있으면 최대 ${spUp}점 더(배우자 가입 기간을 알려 주시면 반영)` : '');
        const calcView = { title: '청약 가점 계산', inputs: [], result: rough ? { label: '총점 범위(대충)', value: `${lo}~${hi}점`, note: `모르는 항목 ${jo(nm(lack), '은', '는')} 최저~최고로 넣음${lack.indexOf('nohome_years') >= 0 ? '(무주택 기간은 만 30세 미만 미혼이거나 집이 있으면 0점)' : ''} · 만점 84점` } : { label: '총점', value: `${sum}점`, note: '총점 만점 84점' }, rows: rows.map(x => { const m = /^(.+?) → (\d+)점\(최대 (\d+)점\)$/.exec(x); return m ? { label: m[1], value: `${m[2]}점`, note: `최대 ${m[3]}점` } : { label: x, value: '', note: '' }; }).filter(x => x.value) };
        return { ok: true, value: { calcView, head: `${rows.join(' · ')}${!rough ? ` — 청약 가점 총점 ${sum}점(만점 84점)` : ' (총점 만점 84점)'}${left}`, say: rough ? (rows[0] ? `답 첫 문장에 '${rows[0].replace(/\(최대 \d+점\)/, '')}'와 총점 범위 ${lo}~${hi}점을 말하세요` : '') : `답 첫 문장에 이 결과의 총점 ${sum}점과 항목 점수(${rows.map(x => x.replace(/\(최대 \d+점\)/, '')).join(', ')})를 그대로 말하세요 — 앞 답 점수와 다르면 사용자가 고친 값이에요`, rows, partial: rough, total: rough ? null : sum, range: rough ? [lo, hi] : null },
          basis, asOf: '주택공급에 관한 규칙 별표1 가점제 기준', assume: ['무주택 기간은 만 30세(그 전에 혼인했으면 혼인신고일)부터 센 기간이 기준이에요 — 말씀하신 기간이 그 기준과 같다고 보고 계산했어요', '부양가족은 같은 주민등록표에 올라 있는 가족(직계존속은 3년 이상)만 인정돼요', '무주택 기간은 본인과 세대원(배우자 포함) 모두 집이 없어야 인정돼요 — 가점은 당첨 가능성에만 쓰이고 계약금·중도금 같은 납부액은 바꾸지 않아요'],
          src: [{ t: '청약홈 청약 가점 계산', url: 'https://www.applyhome.co.kr/' }] };
      }
      const b = Object.assign({}, a), m = String(a.married || '').trim();
      if (m) {
        if (/^(n|no|미혼|아니요|아니오)$/i.test(m)) { b.married = 'n'; b.marDate = ''; }
        else if (ISO.test(m) || YM.test(m) || YY.test(m)) { b.married = 'y'; b.marDate = dateOf(m).d; }
        else if (/^(y|yes|기혼|네|예)$/i.test(m)) b.married = 'y';
        else return { ok: false, why: 'args', need: ['married'], rule: CY_RULE };
      }
      ['birth', 'accd'].forEach(k => { if (b[k] && !ISO.test(b[k])) b[k] = dateOf(b[k]).d; });
      return Promise.resolve(viaSolve('cy_where', b, E)).then(vs => vs && vs.ok === false && /^(need|args)$/.test(String(vs.why || '')) ? Object.assign({}, vs, { rule: CY_RULE }) : vs);   // 날짜 경로(생년월일·가입일)·부양가족만 입력도 빠진 항목을 물을 때 산정표를 함께(교차 검증 calc #954 8170284096)
    } };
  TOOLS.redev_stage = { t: '재개발 단계', args: { stage: { type: 'enum', opts: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], req: 1 } },
    run: (a, E) => viaSolve('redev_stage', a, E) };

  /* 미래 계획(engine #42 — 대표 12/5 10:29): 단지(danji_find 결과)·역·노선·개발 이름 → 반경 안 철도·개발·정비 계획(단계·목표 시기·지연 이력·확실성·걸어서/차로 어림·주의사항·출처·확인일)
     + price(만 원, 사용자가 말한 예산 또는 recent_trades 결과)를 주면 비슷한 시세에서 이미 개통했거나 목표가 확실한 역 주변 2~3곳.
     자료: data/plans/future-plans.json(공식 발표·발표 보도로 확인한 것만) · station-prices.json — E.future = { D, SP, xyOf(d) } (assets/future-core.js 계산) */
  TOOLS.future_plans = { t: '미래 계획(철도·개발)', d: '단지·역·노선 주변 철도·개발 계획의 단계와 공식 목표 시기, 지연 이력, 주의사항. 목표 연도는 결과의 due 에 있을 때만 말하고, 없으면 공식 목표가 없다고 말하세요. 오른다·내린다 예측 금지.',
    args: { danji: { type: 'danji' }, place: { type: 'str' }, region: { type: 'str' }, price: { type: 'money' }, commute: { type: 'str' } },
    async run(a, E) {
      const FC = (root.JDJ_FUT_CORE || req('./future-core.js')), FU = E && E.future;
      if (!FC || !FU || !FU.D) return { ok: false, why: 'nodata' };
      if (!a.danji && !a.place) return { ok: false, why: 'need', need: ['place'] };
      const D = FU.D;
      let xy = null, entries = [], tgt = '';
      if (a.danji && FU.xyOf) { try { xy = await FU.xyOf(a.danji); } catch (e) { xy = null; } tgt = a.danji.apt; }
      if (a.place) {
        const ls = FC.findLines(D, a.place), st = FC.findStation(D, a.place), ar = FC.findAreas(D, a.place);
        ls.forEach(L => entries.push({ it: L }));
        ar.forEach(A => entries.push({ it: A }));
        if (st && st.s && !st.fuzzy) { if (!xy) xy = st.s.xy; st.s.lines.forEach(x => { if (!entries.some(e => e.it === x.L)) entries.push({ it: x.L, st: { n: st.s.n, xy: st.s.xy } }); }); tgt = tgt || st.s.n + '역'; }
        if (!entries.length && !xy) {
          const U = FC.findUnverified(D, a.place), Z = FC.unknownLine(D, a.place), fz = st && st.fuzzy ? st.s.n + '역' : (FC.fuzzyLine(D, a.place) || {}).L;
          return { ok: false, why: U ? 'unverified' : Z ? 'unknown_plan' : fz ? 'maybe' : 'notfound', value: { said: a.place, unverified: U ? U.why : '', maybe: fz ? (fz.name || fz) : '' } };
        }
        tgt = tgt || a.place;
      }
      if (xy) { const n = FC.near(D, xy); n.lines.forEach(x => { if (!entries.some(e => e.it === x.L)) entries.push({ it: x.L, dm: x.dm, st: x.st, opened: !!x.opened }); else { const e = entries.find(e => e.it === x.L); if (e.dm == null && !e.st) Object.assign(e, { dm: x.dm, st: x.st }); } }); n.areas.forEach(x => { if (!entries.some(e => e.it === x.A)) entries.push({ it: x.A, dm: x.dm }); }); }
      const plans = entries.slice(0, 6).map(e => {
        const it = e.it, dueSrc = it.due ? it.src[it.due.src] || {} : null;
        return { name: it.name, kind: it.type === 'line' ? '철도' : it.kind, stage: FC.stageKo(D, it), now: it.stageSay, due: it.due ? it.due.say : null, dueBasis: dueSrc ? (dueSrc.basis === 'official' ? '공식 발표' : '공공기관 발표 보도') : null, noDue: it.due ? '' : (it.dueNote || '공식 목표 시기 없음'),
          delays: (it.delays || []).map(d => `${d.from} → ${d.to}${d.why ? `(${d.why})` : ''}`), certainty: FC.certainty(it), progress: it.progress || '',
          station: e.st ? e.st.n : '', dist_m: e.dm != null && e.st ? e.dm : null, walk_min: e.dm != null && e.st ? FC.walkMin(e.dm) : null, car_min: e.dm != null && e.st ? FC.carMin(e.dm) : null,
          cautions: FC.cautions(D, it, e).map(c => c.t), checked: it.checked };
      });
      let alts = [];
      if (a.price && FU.SP) {
        let cxy = null; if (a.commute) { const s = FC.findStation(D, /역/.test(a.commute) ? a.commute : a.commute + '역'); if (s && s.s && !s.fuzzy) cxy = s.s.xy; }
        alts = FC.alts(D, FU.SP, { price: a.price, home: xy, commute: cxy, exclude: entries.filter(e => e.it.type === 'line' && (FC.RANK[e.it.stage] || 0) < 5).map(e => e.it.id) }).map(x => ({ station: x.n + '역', plan: x.plan.say, median: x.price, danji_n: x.cnt, band: x.band, top: { apt: x.top[0][3], price: x.top[0][5], to_station_m: x.top[0][6] }, home_m: x.dHome, work_m: x.dWork, href: danjiHref({ code: x.top[0][0], dong: x.top[0][1], jibun: x.top[0][2], apt: x.top[0][3], sd: x.top[0][7] }, x.top[0][4]) }));
      }
      const src = []; entries.slice(0, 6).forEach(e => FC.srcList(e.it, [].concat(e.it.stageSrc || [], e.it.due ? [e.it.due.src] : [])).forEach(s => { if (s && s.url && !src.some(x => x.url === s.url)) src.push({ t: `${s.org} — ${s.title}`, url: s.url }); }));
      return { ok: true, value: { target: tgt, found: plans.length, plans, alts },
        basis: plans.map(p => `${p.name}: ${p.now}${p.due ? ` · ${p.due}(${p.dueBasis})` : ' · 공식 목표 시기 없음'}`).slice(0, 4).concat(plans.length ? [] : ['반경 안에서 확인된 계획이 없어요(철도 2km·개발 3km·정비구역 1km)']),
        asOf: `미래 계획 확인일 ${D.checked}${FU.SP && alts.length ? ` · 시세 실거래 ${FU.SP.dataTo}까지` : ''}`,
        assume: ['목표 시기는 목표일 뿐이고 바뀔 수 있어요', '걸어서·차로 시간은 직선거리로 어림한 값이에요(직선 × 1.3·1.4)'].concat(alts.length ? ['대안 지역은 같은 시세대 비교용이지 추천이 아니에요'] : []),
        src: src.slice(0, 5).concat(alts.length ? [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] : []) };
    } };

  /* 거래량(engine docs/collab/43 — 대표 12/5 17:49 '단독·다가구, 분양권·입주권 거래량이 있어야 전문적인 상담'): 종류·지역(시·군·구 또는 시·도, 없으면 전국)·동·기간(최근 n개월, 기본 3)
     → 최근 n개월 건수 vs 1년 전 같은 때(국토교통부 실거래 신고 건수 그대로) · 동 최근 12개월 · 가운데 거래가 · 최근 거래 3건 · 분양권 많은 단지. assets/volume-core.js query 그대로 */
  /* 토지(대표 12/14 09:57 실기기 '세종시 토지거래는 요즘 많이 거래되?' → 이 도구에 토지 종류가 없어 AI 가 house(단독·다가구)로 불러 단독·다가구 숫자로 답하던 것):
     kind land = data/land 토지 매매 월별 건수(시·군·구, 시·도는 합계) · jimok 땅 종류(farm 농지=밭·논·과수원, 임야, 대 등)면 그 종류 연도별 건수·㎡당 가운데값도 */
  /* 아파트·빌라·오피스텔·상가·건물·공장(대표 12/14 — '세종시 아파트 거래량'·'강남구 오피스텔 요즘 많이 거래돼?'·'화성시 공장 거래 늘었어?'에 종류가 없어 답을 못 하던 것):
     kind apt·villa·off·shop·building·factory = 시군구 파일의 월별 매매 계약 건수(assets/volume-core.js queryX) — 종류마다 세는 범위(직거래·지분 제외 여부)는 결과 assume 에 그대로 적힘.
     아파트는 전국 합계도 되지만 나머지는 지역(시·도·시·군·구) 필수. 공장·빌라 등은 공개 자료에 1년 전이 다 없으면 yago null(비교 없음) */
  const VOLX = /^(apt|villa|off|shop|building|factory)$/;
  TOOLS.trade_volume = { t: '거래량(아파트·빌라·오피스텔·상가·건물·공장·토지·단독·다가구·분양권·입주권)', d: 'kind: apt 아파트 매매, villa 빌라(연립·다세대) 매매, off 오피스텔 매매, shop 구분상가·사무실 매매, building 통건물·꼬마빌딩 매매, factory 공장·창고 매매, land 토지·땅·임야·농지 매매(땅 종류는 jimok: farm 농지·임야·대·전 밭·답 논·잡종지), house 단독·다가구 매매, house_rent 단독·다가구 전월세, presale 분양권+입주권, bunyang 분양권, ipju 입주권(\'아파트 분양권\'은 bunyang). 말한 종류 그대로(토지 질문을 단독·다가구로 답하기 금지). region 에 구·시·군이나 시·도 이름(아파트·단독·분양권은 없으면 전국, 나머지는 지역 필수). yago 가 null 이면 1년 전 비교 없이 최근 건수만. assume 의 세는 범위(직거래 제외 등)도 알려 주세요. 거래가 늘고 줄었다는 사실만 말하고 값이 오른다·내린다는 말은 하지 마세요.',
    args: { kind: { type: 'enum', opts: ['apt', 'villa', 'off', 'shop', 'building', 'factory', 'land', 'house', 'house_rent', 'presale', 'bunyang', 'ipju'], req: 1 }, jimok: { type: 'enum', opts: ['farm', '임야', '대', '전', '답', '과수원', '잡종지', '공장용지', '창고용지'] }, code: { type: 'code' }, region: { type: 'str' }, dong: { type: 'str' }, months: { type: 'int', min: 1, max: 12, clamp: 1 }, from: { type: 'when', desc: '달력 기간 시작 YYYY-MM("작년"은 그 해 1월~12월, "작년 상반기"·"지난 분기"·"올해"도). 답은 value.period' }, to: { type: 'when', desc: '끝 YYYY-MM(비우면 이번 달)' } },
    async run(a, E) {
      const V = (E && E.VOL) || root.JDJ_VOL || req('./volume-core.js'); if (!V) return { ok: false, why: 'nodata' };
      let code = a.code || '';
      if (!code && a.region) {
        const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null;
        code = ex && ex.region && ex.region.code ? ex.region.code : V.sidOf(a.region);
        if (!code && a.kind !== 'land' && !VOLX.test(a.kind) && !/전국|우리나라|대한민국/.test(a.region)) return { ok: false, why: 'need', need: ['region'], value: { said: a.region } };   // 토지·새 종류는 아래 query 가 시군구 목록 이름으로 한 번 더 찾고 못 찾으면 되물음
      }
      const r = await V.query({ kind: a.kind, code: code || 'kr', dong: a.dong, months: a.months, from: a.from, to: a.to, jimok: a.kind === 'land' ? a.jimok : '', region: a.kind === 'land' ? a.region : (VOLX.test(a.kind) && !code ? a.region : '') });
      /* 토지 지목별 ㎡당 가운데 거래가는 시·군·구 전체 값 — 읍·면을 물었을 때 '애월읍 대지 평당 217만 원'처럼 읍 값으로 말하던 것(12/22 운영 재시험): 근거 줄에 지역을 붙임 */
      if (r && r.ok && r.value && r.value.kind === 'land' && (r.value.prices || []).length && Array.isArray(r.basis)) {
        const ar = `${r.value.area || ''} 전체${r.value.dong ? `(${r.value.dong}만의 값 아님)` : ''}`;
        r.basis = r.basis.map(x => /^\S+ ㎡당 가운데 거래가/.test(x) ? `${ar} ${x}` : x); r.value.pricesArea = ar;
        if (r.value.dong) r.value.hint = `${r.value.dong}만의 지목별 3.3㎡당 가운데 값은 nonres_rank(kind land, region ${r.value.area || ''}, dong ${r.value.dong}, jimok)로 확인하세요`;
      }
      return r;
    } };

  /* 동네 구성 통계(engine #193·#194): 1·2인 세대 비중·노후 주택·무주택/다주택·빈집·통근·시도 평균 분양가 — assets/region-stats-core.js query 그대로 */
  /* 지역 안 아파트 순위(대표 12/12 — 실제 AI 가 '대구에서 가장 비싼 아파트'를 '순위를 확인하지 못했어요'로 답하던 것): 화면 순위 카드와 같은 자료·같은 규칙(assets/asst-rank.js —
     시·도 단지 파일 공개 실거래, 최근 3개월 안 실제 거래 달·6개월 2건 이상·튀는 값 제외). metric: hi 최근 거래 총액 높은 순 · pp 전용 3.3㎡당 높은 순 · lo 총액 낮은 순 · vol 최근 1년 거래 많은 순 */
  TOOLS.region_rank = { t: '지역 아파트 순위', d: 'region: 시·도나 시·군·구 이름(사용자가 말한 것). metric: hi 최근 거래가(총액) 높은 순 · pp 전용 3.3㎡당 높은 순 · lo 낮은 순 · vol 거래 많은 순. area: 전용㎡(84 → 76~92㎡ 평형만). price_max·price_min: 만 원. offset: 5면 6위부터. dong: 동 하나만(예 청담동 — region 은 그 구). small: y 면 1~2개 동·30세대 이하 소규모 아파트(등기상 아파트지만 고급빌라처럼 거래 — 고급빌라 질문에 빌라 순위와 함께). 결과 rows 의 단지·값·기준 기간을 그대로 쓰세요. 역·대학·종합병원 근처는 near(그 이름 — 실제 좌표 반경, 못 찾으면 알려 줌), 학교·공원·관공서 등은 dongs(근처 동 이름 쉼표로) — 시·도 전체 순위로 대신하지 않기.',
    args: { region: { type: 'str', req: 1 }, metric: { type: 'enum', opts: ['hi', 'pp', 'lo', 'vol'] }, area: { type: 'int', min: 20, max: 300 }, price_max: { type: 'money' }, price_min: { type: 'money' }, offset: { type: 'int', min: 0, max: 50 }, dong: { type: 'str' }, dongs: { type: 'str', max: 80 }, near: { type: 'str', max: 30 }, radius: { type: 'int', min: 300, max: 3000 }, small: { type: 'enum', opts: ['y'] } },
    async run(a, E) {
      const AR = root.JDJ_ARANK || req('./asst-rank.js'), ix = E && (E.ix || (E.ixP ? await E.ixP() : null));
      if (!AR || !ix || !E.loadSido) return { ok: false, why: 'nodata' };
      const rg = AR.regionOf(String(a.region || ''), ix);
      if (!rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)에서 볼까요?', why: '이걸 여쭤보는 이유: 지역마다 거래된 단지가 달라서 순위가 달라져요' } };
      if (rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 시·도에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
      /* 시세 목록 전체 단지(price/{구}.json — 단지 시세 화면과 같은 파일)로, 못 받으면 점수 단지 파일(asst-rank.js unitsFor — 규칙 순위 카드와 같은 함수) */
      const U = AR.unitsFor ? await AR.unitsFor(rg, ix, { gu: E.loadAux ? c => Promise.resolve(E.loadAux('price/' + c)).then(j => j && j.units) : null, sido: s => E.loadSido(s) }, { small: a.small === 'y' }) : { units: await E.loadSido(rg.id).catch(() => null), src: 'score' };
      const units = U.units;
      if (!units || !units.length) return { ok: false, why: 'nodata' };
      const metric = a.metric || 'hi', opt = { metric, n: 5, codes: rg.kind === 'sgg' ? rg.codes : null, off: +a.offset || 0, dong: a.dong ? String(a.dong).trim().slice(0, 12) : '', small: a.small === 'y',
        guPpy: c => { const v = (((ix.sgg || {})[c] || {}).s || []).filter(x => x > 0); return v.length ? v[v.length - 1] : 0; } };
      if (a.area) { opt.aMin = Math.round(a.area * 0.9); opt.aMax = Math.round(a.area * 1.1); }
      if (a.price_max) opt.pMax = a.price_max; if (a.price_min) opt.pMin = a.price_min;
      /* 랜드마크 근처(대표 12/26 16:56 '시립대 근처 가장 비싼 아파트' — 서울 전체 순위가 붙던 것): dongs = 그 근처 동 여러 개(AI 가 아는 대학·병원·학교 위치 → 동 이름, 실제 있는 동만),
         near = 역 이름이면 역 좌표(poi — 수도권·지방 도시철도역) 반경 radius m(기본 1,000) 안 단지만. 기준(총액·평형 무관)은 그대로 밝힘 */
      let nearNote = '';
      /* 반경과 동 목록을 함께 주면(#612 독립 검증 P0 #785 '서울시립대 직선 1km' — dongs 가 반경 조건을 지움): 좌표를 찾으면 반경 우선, 못 찾을 때만 동 목록(근사 — 실제 거리 안 잼)으로 */
      const coordFirst = !!(a.near && a.dongs);   // 장소 이름이 있으면 좌표 반경 먼저(반경을 말하지 않아도 — 지도 담당 12/26 '시립대 근처'가 동 목록으로만 답하고 글은 '3km 안'), 못 찾을 때만 동 목록
      const dongsRun = () => { const L = String(a.dongs).split(/[,·\s]+/).map(x => x.trim().replace(/\d+가$|동$/, '')).filter(x => x.length >= 1).slice(0, 10), have = new Set(units.filter(u => !opt.codes || opt.codes.indexOf(u[0]) >= 0).map(u => String(u[1] || '').replace(/\d+가$|동$/, '')));
        const okL = L.filter(x => have.has(x)); if (!okL.length) return { ok: false, why: 'nomatch', value: { head: `${rg.name}에서 ${a.dongs} 동을 찾지 못했어요 — 그 지역의 실제 동 이름으로 다시 불러 주세요` } };
        opt.dongs = new Set(okL); opt.dong = ''; opt.where = `${a.near ? a.near + ' 근처 ' : ''}${okL.map(x => x + '동').join('·')}`; nearNote = `${a.near ? a.near + ' 근처로 ' : ''}${okL.map(x => x + '동').join('·')} 단지만 봤어요`; return null; };
      if (a.dongs && !coordFirst) { const bad0 = dongsRun(); if (bad0) return bad0; }
      /* 공개 장소 목록(data/places/near.json — 대학 u·상급종합·종합병원 h·역 s 좌표, engine #548): 이름이 맞는 곳의 실제 좌표 반경. 파일이 없거나 못 찾으면 아래 역 자료(poi)로 */
      if ((!a.dongs || coordFirst) && a.near && E.loadAux && !opt.keys) { try { const PL = await Promise.resolve(E.loadAux('places/near')).catch(() => null);
        if (PL && Array.isArray(PL.rows)) { const nz = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').replace(/역$/, '').replace(/대학교병원/g, '대병원').replace(/대학병원/g, '대병원').replace(/대학교/g, '대').replace(/대학(?!원)/g, '대');   // 약칭 맞춤('서울대학교병원' = '서울대병원', '전북대학교' = '전북대')
          const q = nz(a.near), hit0 = PL.rows.filter(r => Array.isArray(r) && +r[2] && +r[3] && (nz(r[1]) === q || (q.length >= 3 && (nz(r[1]).indexOf(q) >= 0 || q.indexOf(nz(r[1])) >= 0))));
          const hitEq = hit0.filter(r => nz(r[1]) === q), hit = hitEq.length ? hitEq : hit0;   // 정확히 같은 이름 먼저('전북대' → 전북대학교, 전북대학교병원 아님)
          if (hit.length) { const sd = (AR.sidOf ? AR.sidOf(rg, ix) : '') || (rg.kind === 'sido' && rg.id ? rg.id : ''); const sds = sd ? [sd] : [...new Set((rg.codes || []).map(c => (ix.sido || []).find(x => x.name === ((ix.sgg || {})[c] || {}).sido)).filter(Boolean).map(x => x.id))];
            const R0 = +a.radius || 1000, km = (p, q2) => Math.hypot((p[0] - q2[0]) * 88.2, (p[1] - q2[1]) * 111) * 1000, codesOk = new Set(rg.codes || []);
            const found = []; let xyOk = false;
            for (const s0 of sds.slice(0, 2)) { const xy = await Promise.resolve(E.loadAux(s0 + '_xy')).catch(() => null); if (!xy || !xy.xy) continue; xyOk = true;
              for (const h of hit) { const ks = Object.keys(xy.xy).filter(k => km(xy.xy[k], [+h[2], +h[3]]) <= R0 && (!codesOk.size || codesOk.has(String(k).split('|')[0]) || ![...codesOk].length)); if (ks.length) found.push({ h, ks }); } }
            /* 장소 좌표는 확인됐는데 반경 안 단지가 0곳(독립 검증 12/26 17:36Z — 0건을 '좌표를 찾지 못해'라고 하고 동 목록으로 몰래 넓히던 것): 0건이라고 사실대로, 넓히기는 제안만 */
            if (!found.length && xyOk) { const hu = hit.filter((h, i) => hit.findIndex(g => km([+g[2], +g[3]], [+h[2], +h[3]]) < 2000) === i);
              return { ok: false, why: 'nomatch', value: { place_found: 1, radius: R0, head: `${hu.map(h => h[1]).slice(0, 3).join('·')}의 위치(좌표)는 확인했지만, 직선 ${R0.toLocaleString('ko-KR')}m 안에는 최근 거래된 아파트 단지가 없어요`, next: `반경을 넓히거나(예: ${(R0 * 2).toLocaleString('ko-KR')}m) 근처 동 이름으로 볼 수 있다고 제안하세요 — 사용자에게 묻지 않고 동 목록으로 넓히지 마세요` } }; }
            const far = found.filter((f, i) => found.findIndex(g => km([+g.h[2], +g.h[3]], [+f.h[2], +f.h[3]]) < 2000) === i);
            if (far.length > 1) return { ok: false, why: 'need', need: ['near'], value: { msg: `'${a.near}' 이름의 장소가 여러 곳이에요 — 어느 곳인지 물어보세요`, cands: far.slice(0, 4).map(f => `${f.h[1]}(${f.h[4] || ''})`) } };
            if (far.length === 1) { const f = far[0], kind = { u: '대학', h: '병원', s: '역' }[f.h[0]] || '장소', srcT = (PL.src || {})[f.h[0]] || '', at = (PL.at || {})[f.h[0]] || '';
              opt.keys = new Set(f.ks); opt.where = `${f.h[1]} ${R0.toLocaleString('ko-KR')}m 안`; nearNote = `${f.h[1]}에서 직선 ${R0.toLocaleString('ko-KR')}m 안 단지만 봤어요(단지 위치 기준 · ${kind} 좌표${srcT ? ` — ${srcT}` : ''}${at ? ` ${at} 기준` : ''})`; } } } } catch (e) {} }
      if ((!a.dongs || coordFirst) && a.near && E.loadAux && !opt.keys) { const sd = (AR.sidOf ? AR.sidOf(rg, ix) : '') || (rg.kind === 'sido' && rg.id ? rg.id : ''); const sds = sd ? [sd] : [...new Set((rg.codes || []).map(c => (ix.sido || []).find(x => x.name === ((ix.sgg || {})[c] || {}).sido)).filter(Boolean).map(x => x.id))];
        const nm = String(a.near).replace(/\s+/g, '').replace(/역$/, '');
        for (const s0 of sds.slice(0, 2)) { const [poi, xy] = await Promise.all([Promise.resolve(E.loadAux('poi/' + s0)).catch(() => null), Promise.resolve(E.loadAux(s0 + '_xy')).catch(() => null)]);
          const st = poi && (poi.st || []).find(x => String(x[0]).replace(/\s+/g, '').replace(/역$/, '') === nm); if (!st || !xy || !xy.xy) continue;
          const R0 = +a.radius || 1000, km = (p, q) => Math.hypot((p[0] - q[0]) * 88.2, (p[1] - q[1]) * 111) * 1000, keys = new Set(Object.keys(xy.xy).filter(k => km(xy.xy[k], [st[1], st[2]]) <= R0));
          if (keys.size) { opt.keys = keys; opt.where = `${st[0]}역 ${R0.toLocaleString('ko-KR')}m 안`; nearNote = `${st[0]}역에서 직선 ${R0.toLocaleString('ko-KR')}m 안 단지만 봤어요(단지 위치 기준)`; } break; }
        if (!opt.keys && coordFirst) { const bad1 = dongsRun(); if (bad1) return bad1; nearNote = `'${a.near}' 좌표를 집예보 자료에서 찾지 못해 동 목록으로 근사했어요(실제 거리는 재지 않음) · ` + nearNote; }
        if (!opt.keys && !opt.dongs) return { ok: false, why: 'nomatch', value: { head: `'${a.near}' 위치를 집예보 자료(지하철역)에서 찾지 못했어요 — 대학·병원·학교처럼 역이 아닌 곳이면 그 근처 동 이름을 dongs 에 넣어 다시 불러 주세요` } }; }
      /* 기간 하나 규칙(메인 12/26 — 시립대 순위가 '2026.06.01~11.28' 6개월·끝 날이 자료 마지막 계약일보다 이르던 것): 끝 날 = 시·군·구 공개 자료 마지막 계약일(이번 달 신고 중 포함, price_recent last),
         그 날부터 3개월 안 실제 계약이 있는 단지로 순위 — 5곳이 안 되면 '최근 1년'(이름 붙여). 순위 값 계산은 asst-rank 그대로(화면 순위 카드와 같은 함수) */
      const n0 = opt.n; if (metric !== 'vol') opt.n = 80;
      let R = AR.rank(units, ix.months || [], E.M, opt), perLab = '', perFrom = '', endD = 0;
      if (metric !== 'vol' && R.rows.length && E.loadAux) { try {
        const TLp = root.JDJ_TLIST || req('./trade-list.js'), cs = [...new Set(R.rows.map(d => String(d.code)))].slice(0, 30), J = await Promise.all(cs.map(c => Promise.resolve(E.loadAux('price_recent/' + c)).catch(() => null)));
        J.forEach((j, i) => { if (j && TLp && TLp.setRecent) TLp.setRecent(cs[i], j); if (j && +j.last > endD) endD = +j.last; });
        const ks = new Map(); for (const u of units) { const k = [u[0], u[1], u[8] || '', u[2]].join('|'); const tr = TLp && TLp.tradesWithRecent ? TLp.tradesWithRecent(u) : (u[11] || []); for (const t0 of tr.slice(0, 3)) { if (+t0[0] > (ks.get(k) || 0)) ks.set(k, +t0[0]); if (+t0[0] > endD) endD = +t0[0]; } }
        if (endD && TLp && TLp.periodFrom) { const f3 = +TLp.periodFrom(String(endD), 3), f12 = +TLp.periodFrom(String(endD), 12), lastOf = d => ks.get([d.code, d.dong, d.jibun || '', d.apt].join('|')) || 0;
          const r3 = R.rows.filter(d => lastOf(d) >= f3), r12 = R.rows.filter(d => lastOf(d) >= f12);
          if (r3.length >= Math.min(5, R.rows.length)) { R = Object.assign({}, R, { rows: r3 }); perLab = '최근 3개월'; perFrom = String(f3); } else { R = Object.assign({}, R, { rows: r12.length ? r12 : R.rows }); perLab = '최근 1년'; perFrom = String(f12); } } } catch (e) {} }
      opt.n = n0;
      const C = AR.card(R, rg, metric, c => ((ix.sgg || {})[c] || {}).name || '');
      if (perLab && endD) { const d8 = v => `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}`; C.asOf = `${perLab}(${d8(perFrom)}~${d8(endD)} 계약 — 그 기간에 실제 계약이 있는 단지) 국토교통부 실거래(집예보 집계)`; C.perLab = perLab; }
      if (!R.rows.length) return { ok: false, why: 'nomatch', value: { head: C.head, next: (a.price_min || a.price_max) ? '말한 지역·가격대·조건에 모두 맞는 아파트를 찾지 못했어요(그 지역에 거래가 없다는 뜻이 아니에요 — 건 조건을 함께 밝히세요). 같은 지역·같은 가격대의 오피스텔·빌라·상가는 nonres_rank(kind offi·villa·shop, 같은 price_min·price_max)로 찾아 종류별 실거래 예를 드세요.' : '' } };   // 대표 7문 '주변 비슷한 가격'(12/12 48964881989 — 아파트 0건에서 멈춤)
      /* engine #333(12/23): 로컬 순위 카드를 AI 앞에서 없앤 뒤 AI 가 표 없이 1위만 말하던 것(운영 '대구에서 가장 비싼 아파트는?' 표 0개) → 도구가 순위 표를 줌.
         AI 본문 표가 같은 단지를 다루면 화면은 도구 표를 빼요(hybrid dupTbl) */
      const SB = { hi: '최근 거래가(총액) 높은 순', pp: '전용 3.3㎡당 가격 높은 순', lo: '최근 거래가(총액) 낮은 순', vol: '최근 1년 거래 많은 순' }[metric] || '';
      const o0 = +a.offset || 0, gn = c => ((ix.sgg || {})[c] || {}).name || '', rows5 = R.rows.slice(0, 5);
      const tbl = { cap: `${C.head} — ${SB}(${C.asOf})`, sort_basis: SB, head: metric === 'vol' ? ['순위·단지', '최근 1년 거래'] : ['순위·단지', '전용', '최근 거래가', '전용 3.3㎡당', '기준'],
        rows: rows5.map((d, i) => { const nm = `${o0 + i + 1}. ${gn(d.code) ? gn(d.code) + ' ' : ''}${d.dong} ${d.apt}`; return metric === 'vol' ? [nm, `${d.cnt12}건`] : [nm, `${d.area}㎡`, d.real ? won(d.price) : `약 ${won(d.price)}`, won(d.ppy), d.real ? `${AR.dDot(d.date)} 계약${d.floor != null ? ` ${d.floor}층` : ''}${d.direct ? ' 직거래' : ''}\n${a.small === 'y' ? `1년 ${d.cnt12}건` : `6개월 ${d.n6}건`}` : `${ymKo(d.at)} · 6개월 ${d.n6}건`]; }) };   // 실제 계약 한 건이면 계약일까지, 계산값이면 '약'과 달
      /* 기간은 실제 날짜로(대표 12/26 — '2026년 6월~11월' 달 단위): 순위에 든 단지 거래 중 가장 늦은 계약일 */
      let lastD = 0; { const ks = new Set(R.rows.map(d => [d.code, d.dong, d.jibun || '', d.apt].join('|'))); for (const u of units) if (ks.has([u[0], u[1], u[8] || '', u[2]].join('|'))) for (const t0 of (u[11] || []).slice(0, 3)) if (+t0[0] > lastD) lastD = +t0[0]; }
      const dayTxt = lastD ? `${String(lastD).slice(0, 4)}.${String(lastD).slice(4, 6)}.${String(lastD).slice(6, 8)} 계약까지` : '';
      const dSpan = x => lastD ? String(x || '').replace(/(\d{4})년\s*(\d{1,2})월\s*~\s*(\d{4})년\s*(\d{1,2})월\s*계약/, (m0, y1, m1) => `${y1}.${String(m1).padStart(2, '0')}.01~${String(lastD).slice(0, 4)}.${String(lastD).slice(4, 6)}.${String(lastD).slice(6, 8)} 계약`) : String(x || '');
      if (dayTxt && !C.perLab) { tbl.cap = dSpan(tbl.cap); C.asOf = dSpan(C.asOf); }
      const scopeUse = opt.keys ? `범위는 '${opt.where}'(좌표 직선거리) — 답에도 이 범위 그대로` : opt.dongs ? `범위는 근처 동 목록(${opt.where}) — 실제 거리를 재지 않았으니 'km 안'·'반경'이라고 쓰지 마세요` : '';   // 글과 표의 범위 맞추기(지도 담당 12/26 — 동 목록인데 글은 '3km 안')
      return { ok: true, value: { scope_use: scopeUse || undefined, head: (nearNote ? nearNote + ' · ' : '') + C.head + (C.perLab ? ` (${C.asOf.replace(/ — 그 기간에 실제 계약이 있는 단지\) 국토교통부 실거래\(집예보 집계\)$/, ')')})` : '') + (!C.perLab && dayTxt ? ` (${dSpan(C.asOf).match(/\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약/) ? dSpan(C.asOf).match(/\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약/)[0] : dayTxt})` : ''), rows: C.ex2.map(r => r.join(' — ')), total: R.total, not_ranked: C.notRanked && C.notRanked.length ? { n: C.notRanked.length, rows: C.notRanked.slice(0, 40), use: `${C.notRanked.length > 40 ? `모두 ${C.notRanked.length}건 가운데 앞 40건 — ` : ''}순위에 넣지 않은 ${metric === 'lo' ? '더 싼' : '더 비싼'} 실제 거래예요. 순위 표 바로 뒤에 까닭과 함께 밝히세요 — '가장 ${metric === 'lo' ? '싼' : '비싼'} 거래'라고 단정할 때 이 거래를 빠뜨리지 마세요` } : undefined, total_is: '순위를 매긴 단지 수(거래 수 아님)', deals: R.deals > 0 ? R.deals : undefined, deals_period: R.deals > 0 && R.f8 ? `${AR.dDot(R.f8)}~${AR.dDot(R.t8)} 계약` : undefined, sort_basis: SB, basis_note: metric === 'hi' ? '총액 기준(평형 무관) — 먼저 이 기준으로 답하고 84㎡ 기준(area 84)도 볼지 제안하세요(되묻기 전에 답하기)' : undefined },
        basis: [C.ex].concat(AR.scopeLine ? [AR.scopeLine(U)] : []).filter(Boolean), asOf: C.asOf, src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }], tbl };
    } };
  /* 비주거 순위(engine docs/collab/58 3순위, 대표 12/12 14:24 — 건물·상가·토지·공장·창고 질문에 가진 자료로 답, 아파트 순위로 바꿔치기 금지): assets/asst-nonres.js */
  TOOLS.nonres_rank = { t: '건물·상가·땅·공장·창고·오피스텔·빌라·단독 순위', d: 'kind: building 통건물·꼬마빌딩 · shop 구분상가 · factory 공장·창고 · land 땅(jimok, 기본 대) · offi·villa·house(단독·다가구) · rent 상가 임대료·공실률 · jeonse 전세금. region 시·도·시·군·구(동은 dong, 비우면 서울). price_min·price_max 만 원(비슷한 가격: ±20%·near y). metric: hi·lo 거래가 높은·낮은 · pp·pplo 3.3㎡당 높은·낮은 · value 건물 투자 검토 후보(투자가치·추천 질문에, 거절 금지 — 3.3㎡당 낮은 순·현황·확인할 점). 꼬마빌딩은 kkoma y(사용자 금액·면적이 우선 — gfa_max 연면적 ㎡). n·limit 건수(≤10). rows 위치(가린 지번 그대로)·면적·금액·계약일·준공·용도지역·가까운 역만 쓰고 없는 항목은 자료 없음, 이름 짓기 금지. 아파트 아니면 region_rank 대신. notes 는 noteHead 로만(1위 금지).',
    args: { kind: { type: 'enum', opts: ['building', 'shop', 'factory', 'land', 'offi', 'villa', 'house', 'rent', 'jeonse'], req: 1 }, region: { type: 'str' }, dong: { type: 'str' }, metric: { type: 'enum', opts: ['hi', 'pp', 'lo', 'pplo', 'value'] }, jimok: { type: 'enum', opts: ['대', '전', '답', '임야', '잡종지', '공장용지', '창고용지'] }, price_min: { type: 'money' }, price_max: { type: 'money' }, offset: { type: 'int', min: 0, max: 50 }, period: { type: 'str', max: 40 }, kkoma: { type: 'enum', opts: ['y'] }, near: { type: 'enum', opts: ['y'] }, shop_use: { type: 'enum', opts: ['store', 'office', 'all'], desc: 'kind shop 일 때 — 상가면 store, 사무실이면 office, 둘 다면 all' }, yield_pct: { type: 'int', dec: 1, min: 0.5, max: 20 }, gfa_max: { type: 'int', min: 50, max: 200000 }, n: { type: 'int', min: 1, max: 10, clamp: 1 }, limit: { type: 'int', min: 1, max: 10, clamp: 1 } },
    async run(a, E) {
      const NR = root.JDJ_NONRES || req('./asst-nonres.js'), AR = root.JDJ_ARANK || req('./asst-rank.js'), ix = E && (E.ix || (E.ixP ? await E.ixP() : null));
      if (!NR || !AR || !ix || !E.loadNR) return { ok: false, why: 'nodata' };
      let rg = AR.regionOf(String(a.region || ''), ix), dong = a.dong || '', pre = '';
      /* dong 에 구·시 이름이 온 경우('강남' → 강남구 — 12/12 실제 화면 시험에서 경남 진주시 강남동으로 찾던 것) */
      if (dong && !/(동|가|리|읍|면)$/.test(String(dong).trim())) { const r2 = AR.regionOf(String(dong), ix); if (r2 && r2.kind === 'sgg' && (!rg || rg.kind === 'sido')) { rg = r2; dong = ''; } }
      const sdShort = c => { const g = (ix.sgg || {})[c] || {}, sd = (ix.sido || []).filter(x => x.name === g.sido)[0]; return sd && sd.short ? sd.short : String(g.sido || '').slice(0, 2); };
      /* 동·동네 이름만 온 경우(여의도·송도·성수동·청담동 — 12/12 실제 화면 시험): 토지 목록(land/index.json 동 이름)으로 그 동이 속한 구를 찾음 */
      const SDRE = /^(서울특별시|부산광역시|인천광역시|대구광역시|대전광역시|광주광역시|울산광역시|경기도|서울|부산|인천|대구|대전|광주|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주|세종)/;
      const rest = String(a.region || '').replace(/\s/g, '').replace(SDRE, '').replace(/^(특별자치도|특별자치시|특별시|광역시)/, '');   // '인천 송도' → '송도'
      if ((!rg || (rg.kind === 'sido' && (dong || rest.length >= 2))) && E.loadNR) {
        const q = String(dong || rest || a.region || '').replace(/\s/g, '').replace(/(동|가)$/, '').replace(SDRE, '');
        const LI = q.length >= 2 ? await Promise.resolve(E.loadNR('land', 'index')).catch(() => null) : null;
        const hits = [];
        ((LI && LI.sido) || []).forEach(sd => (sd.g || []).forEach(g => (g.e || []).forEach(e => { if (e.replace(/(동|가)$/, '').replace(/동\d+가$/, '').indexOf(q) === 0 && /(동|가|리|읍)$/.test(e) && !hits.some(h => h.c === g.c)) hits.push({ c: g.c, e: e.replace(/\d+가$/, '').replace(/동?$/, '동'), sd: sd.n }); })));
        const inSido = rg && rg.kind === 'sido' ? hits.filter(h => h.sd === rg.name) : hits;
        if (inSido.length === 1 && ix.sgg[inSido[0].c]) { const h = inSido[0]; rg = { kind: 'sgg', id: '', name: sdShort(h.c) + ' ' + ix.sgg[h.c].name, codes: [h.c] }; dong = h.e; }
        else if (inSido.length > 1) return { ok: false, why: 'need', need: ['region'], ask: { t: `${q} 이름의 동네가 여러 곳이에요. ${inSido.slice(0, 4).map(h => ix.sgg[h.c] ? sdShort(h.c) + ' ' + ix.sgg[h.c].name : h.c).join(' · ')} 중 어디인가요?` } };
      }
      /* 지역을 말하지 않음(꼬마빌딩 제일 비싼 데 어디): 되묻지 않고 거래가 가장 많은 서울 기준으로 찾고 그렇다고 밝힘 */
      if (!rg && !String(a.region || '').trim()) { rg = AR.regionOf('서울', ix); pre = '지역을 말씀하지 않으셔서 거래가 가장 많은 서울 기준으로 찾았어요. 다른 지역이면 지역 이름을 알려 주세요. '; }
      if (!rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)에서 볼까요?', why: '이걸 여쭤보는 이유: 지역마다 거래된 건물·땅이 달라서 순위가 달라져요' } };
      if (rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 시·도에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
      const K = NR.KINDS[a.kind]; if (!K) return { ok: false, why: 'bad' };
      let codes = rg.kind === 'sgg' ? rg.codes.slice() : Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c] || {}).sido === rg.name);
      let narrowed = '';
      /* 오피스텔·빌라 자료는 구마다 커서(서울 전체 수십 MB) 시·도 전체면 아파트 3.3㎡당 값이 높은 6개 구 안에서 — 기준에 그대로 밝힘 */
      if ((a.kind === 'offi' || a.kind === 'villa') && codes.length > 6) {
        const pp = c => { const v = (((ix.sgg || {})[c] || {}).s || []).filter(x => x > 0); return v.length ? v[v.length - 1] : 0; };
        codes = codes.sort((x, y) => pp(y) - pp(x)).slice(0, 6);
        narrowed = `${rg.short || rg.name} 전체 대신 아파트 3.3㎡당 값이 높은 ${codes.length}개 구(${codes.map(c => ix.sgg[c].name).join('·')}) 안에서 찾았어요. `;
      }
      const jobs = a.kind === 'jeonse' ? [].concat(...codes.slice(0, 12).map(c => [['rent', 'a'], ['rent/v', 'v'], ['rent/o', 'o']].map(([f, sub]) => [f, c, sub]))) : codes.slice(0, 60).map(c => [K.f, c, '']);   // 전세: 아파트·빌라·오피스텔(구 12곳까지)
      const docs = (await Promise.all(jobs.map(([f, c, sub]) => Promise.resolve(E.loadNR(f, c)).then(doc => doc ? { code: c, name: (ix.sgg[c] || {}).name || '', doc, sub } : null).catch(() => null)))).filter(Boolean);
      /* 구마다 요약 파일 상태: 없음(404)과 못 받음을 가름 — 못 받은 구가 있으면 공통 안내(asst-nonres gapSay)가 밝힘 */
      const noDoc = [...new Set(codes.slice(0, a.kind === 'jeonse' ? 12 : 60))].filter(c => !docs.some(x => x.code === c)), lg = E._watch ? E._watch.log : new Map(), lostDoc = noDoc.filter(c => jobs.some(j => j[1] === c && lg.get(j[0] + '/' + c) === 'lost')), absDoc = noDoc.filter(c => lostDoc.indexOf(c) < 0), absSay = absDoc.length ? `${absDoc.slice(0, 4).map(c => (ix.sgg[c] || {}).name || c).join('·')}${absDoc.length > 4 ? ` 외 ${absDoc.length - 4}곳` : ''}은(는) 이 종류 공개 자료 파일이 없는 지역이에요` : '';
      if (!docs.length) return { ok: false, why: 'nodata', value: { said: rg.name, kind: K.t, st: lostDoc.length ? 'lost' : 'none', head: lostDoc.length ? undefined : `${rg.name} ${K.t} — ${absSay}(거래가 0건이라는 뜻이 아니에요)` } };
      /* 통건물 거래는 상가·건물 지도·시세(comm_price)·거래 목록과 같은 자료(bmap + 이번 달 신고 중 — bldmap-core withRecent)로(SSOT · 평가 2회차 l151:
         comm 요약 파일의 통건물 목록(일부·지난달까지)만 봐 '창원 성산구 20억~30억 최근 1년 거래 없음' — 거래 목록에는 11.12 25억·12.10 27억 있음) */
      if (a.kind === 'building') { const BCm = (E && E.BMAPC) || root.JDJ_BMAPC || req('./bldmap-core.js'), TLX = (E && E.TL) || root.JDJ_TLIST;
        if (BCm && BCm.decode) await Promise.all(docs.map(async x => { try { const b0 = await Promise.resolve(E.loadNR('bmap', x.code)).catch(() => null); if (!b0) return;
          const b1 = BCm.withRecent && TLX ? await BCm.withRecent(b0, x.code, TLX).catch(() => b0) : b0, G = BCm.decode(b1).filter(d => d.k === 'g' && d.amt > 0);
          const old = ((x.doc.tr || {}).g || []).length; if (G.length < old) return;
          const OG = {}; (((x.doc.tr || {}).g) || []).forEach(t => { if (Array.isArray(t)) OG[[t[0], t[1], t[8]].join('|')] = t; });   // 같은 거래의 준공·건축물대장 추정(연면적·위치)은 요약 파일 줄에서(지도 자료에는 없음)
          x.doc = Object.assign({}, x.doc, { tr: Object.assign({}, x.doc.tr || {}, { g: G.sort((p, q) => q.date - p.date).map(d => { const o0 = OG[[d.date, d.dong, d.amt].join('|')]; return [d.date, d.dong, o0 ? o0[2] : '', d.use, d.zone, d.area, d.land, null, d.amt, d.flag || 0, o0 ? o0[10] : null, o0 && Array.isArray(o0[11]) ? o0[11] : d.est && d.est.lng ? [d.est.lng, d.est.lat, d.est.grade] : null]; }) }) }); } catch (e) {} })); }   // t[9] = 지도와 같은 표시(1 직거래 · 2 지분)
      /* 기간을 말했으면 그 기간 원자료를 모두 읽고(asst-nonres fill), '거래 없음'은 모두 읽었을 때만(noneSay). '작년·올해'는 오늘 날짜로 */
      const TD0 = String(E.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/\D/g, ''), PKEY = NR.absKey(NR.periodKey(String(a.period || ''), TD0), TD0);
      const PBAD = a.period && !PKEY && /(\d|년|월|달|주|분기|반기)/.test(String(a.period)) ? String(a.period).slice(0, 20) : ''; if (a.period && !PKEY) a = Object.assign({}, a, { period: undefined });   // 못 읽은 기간은 말 안 한 것(최근 1년)으로 보고 그렇다고 밝힘
      const TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), fillP = per => (a.kind === 'land' || a.kind === 'rent' || a.kind === 'jeonse' ? null : NR.fill(docs, { kind: a.kind, per, today: TD0, TL: TLC, dong, getBin: E.getBin, getJ: E.loadAux ? (q => Promise.resolve(E.loadAux(q))) : undefined }).catch(() => null));
      let cov = PKEY ? await fillP(PKEY) : null;
      /* 토지 3.3㎡당(12/26 공통 기간 규칙 — 지도 땅 카드와 같은 값): 원자료 거래(tx/land)를 공용 bldmap-core landRecent 로 — 시·군·구 마지막 계약일까지 최근 3개월(가운데값 거래 5건 이상),
         적으면 최근 1년(3건 이상), 둘 다 안 되면 값 없음. 예전 36개월 묶음(land/{구} pj)은 시세로 쓰지 않음 */
      if (a.kind === 'land') { const BCm = (E && E.BMAPC) || root.JDJ_BMAPC || req('./bldmap-core.js'), TLX = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js');
        const perKey = PKEY, landCV = []; let landN = 0;
        if (BCm && BCm.landRecent && TLX && TLX.loadTx) await NR.pool(docs, async x => { try {
          const td = TD0, PR0 = perKey ? NR.periodRange(perKey, td.slice(0, 6)) : null, from = PR0 ? (PR0.f || PR0.from + '01') : String(+td.slice(0, 4) - 2) + '0101';   // 기간을 말하지 않으면 마지막 계약일부터 1년 — 마지막 계약이 지난해면 그 앞 해 파일도 있어야 함 · 물어본 기간의 첫 해부터('오늘 − 2년'부터만 받아 2024년 순위가 '거래 없음'이던 것)
          const S0 = await NR.srcOf(TLX, 'land', x.code, { from, to: PR0 ? NR.endDay(PR0) : undefined, getBin: E.getBin, getJ: E.loadAux ? (q => Promise.resolve(E.loadAux(q))) : undefined }), rows = S0.rows;
          /* 물어본 기간·총액(#612 독립 검증 P0 #784 '2025년 해남군 답 순위' — 2026 거래가 섞임 · '매매가 100만 원 이하' — 총액 필터를 땅만 면제): 원자료 거래를 그 기간·총액으로 먼저 거른 뒤 같은 공용 계산(끝 날 = 기간 끝) */
          let rowsP = rows || [], endP = 0; { const last0 = String((rows || []).reduce((m, r) => (r.date > m ? r.date : m), '')), f1 = PR0 ? from : last0 && BCm.periodFrom ? String(BCm.periodFrom(last0, 12)) : from, c = NR.covOf(TLX, rows, f1, PR0 ? NR.endDay(PR0) : td, S0.st), dn = String(dong || '').split(',').map(z => z.replace(/\s/g, '').replace(/동$/, '')).filter(Boolean); landCV.push([x.name, c]); landN += rowsP.filter(r => r.date >= f1 && (!PR0 || r.date <= NR.endDay(PR0)) && r.sub === (a.jimok || '대') && (!dn.length || dn.some(z => String(r.dong || '').replace(/\s/g, '').indexOf(z) === 0))).length;
            if (c.fail.length) rowsP = []; }   // 일부 해만 받은 구는 그 기간 값을 내지 않음(아래에서 밝힘)
          if (perKey && NR.periodRange) { const PR = NR.periodRange(perKey, td.slice(0, 6)); if (PR && !PR.empty) { const f0 = +((PR.f || PR.from + '01')), t0 = +(NR.endDay(PR)); rowsP = rowsP.filter(r => { const d = +String(r.date || '').replace(/\D/g, '').slice(0, 8); return d >= f0 && d <= t0; }); endP = Math.min(t0, +td); x.lrPer = PR.label; } else rowsP = []; }
          if (a.price_min || a.price_max) rowsP = rowsP.filter(r => (!a.price_min || +r.amt >= a.price_min) && (!a.price_max || +r.amt <= a.price_max));
          if (rowsP.length) { const R0 = BCm.landRecent(rowsP, Object.assign({ byJimok: true, jimok: a.jimok || '대' }, endP ? { end: endP } : {}, endP && !/^m\d/.test(perKey) ? { from: +from } : {})); if (endP && !/^m\d/.test(perKey)) R0.asked = 1; x.doc = Object.assign({}, x.doc, { lr: R0, lrSpan: BCm.periodSpan }); }
          else if ((perKey || a.price_min || a.price_max) && rows && rows.length) x.doc = Object.assign({}, x.doc, { lr: { end: 0, rows: [] }, lrSpan: BCm.periodSpan, lrNone: 1 }); } catch (e) { landCV.push([x.name, NR.covOf(TLX, null, '20060101', TD0)]); } });
        if (landCV.length && (docs.some(x => x.doc && x.doc.lr) || a.period || a.price_min || a.price_max)) docs.forEach(x => { if (!x.doc.lr) x.doc = Object.assign({}, x.doc, { lr: { end: 0, rows: [] } }); });   // 원자료 값과 3년 묶음 값을 한 순위에 섞지 않음(경기도 땅 1위 'undefined undefined 42건')
        if (landCV.length) cov = NR.sumCov(landCV, landN, (perKey && NR.periodRange(perKey, TD0.slice(0, 6))) || { label: '최근 1년' }, perKey); }
      /* 땅: 기간·총액 조건이 있는데 원자료를 못 받았으면(3년 묶음 값만) 조건 없는 값을 섞어 보이지 않음(#612 #784) */
      if (a.kind === 'land' && (a.period || a.price_min || a.price_max) && !docs.some(x => x.doc && x.doc.lr)) return { ok: false, why: 'nodata', value: { head: `${rg.name} 땅 거래 원자료를 지금 불러오지 못해 물어보신 ${a.period ? '기간' : ''}${a.period && (a.price_min || a.price_max) ? '·' : ''}${a.price_min || a.price_max ? '금액' : ''}으로 거를 수 없어요 — 조건 없는 값으로 대신 답하지 마세요` } };
      /* 꼬마빌딩(asst-nonres KKOMA·kkomaRange 한 곳 — 지역마다 금액·규모): 사용자가 말한 금액·면적이 있으면 그 값 */
      const KK = a.kind === 'building' && a.kkoma === 'y', pMax0 = a.price_max || 0, gMax0 = +a.gfa_max || 0;
      /* 가까운 역(공개 역 자료 poi/{시·도}) — 건물만 */
      let stations = null;
      if (a.kind === 'building' && E.loadAux) { try { const sids = [...new Set(codes.map(c => (ix.sido || []).find(x => x.name === ((ix.sgg || {})[c] || {}).sido)).filter(Boolean).map(x => x.id))].slice(0, 2);
        const P0 = await Promise.all(sids.map(id => Promise.resolve(E.loadAux('poi/' + id)).catch(() => null))); stations = [].concat(...P0.filter(Boolean).map(p => p.st || [])); } catch (e) { stations = null; } }
      const nN = Math.min(10, +a.n || +a.limit || (KK || a.metric === 'value' ? 10 : 5));   // limit 도 같은 뜻(공용 계약 — budget_search 등)
      const rq = per => NR.rank(docs, { kind: a.kind, metric: a.metric || 'hi', n: nN, off: +a.offset || 0, dong: dong, jimok: a.jimok || '', regionName: rg.name, pMin: a.price_min || 0, pMax: pMax0, gMax: gMax0, kkoma: KK, near: a.near === 'y', stations, today: E.today, period: per });
      let R = rq(PKEY);
      /* 최근 1년에 거래가 없으면 숨기지 않고 사실대로 + 이전 거래를 날짜와 함께 참고(대표 12/24 22:05 공통 원칙 · 3차 매트릭스 '정자동 꼬마빌딩'·'주엽동 빌라') */
      let older = '';
      if (!R.rows.length && !a.period && a.kind !== 'rent' && a.kind !== 'jeonse') { let c12 = cov; for (const per of ['m12', 'm36', 'all']) { if (per === 'all') docs.forEach(x => { if (x.doc0) x.doc = x.doc0; }); else { const c = await fillP(per); if (per === 'm12' && c) cov = c12 = c; } const R2 = rq(per); if (R2.rows.length) { older = per === 'm12' ? '' : per === 'm36' ? '최근 3년' : '공개 자료 전체 기간'; R = R2; break; } } cov = c12; }
      if (older) R.head = `${rg.name}${dong ? ' ' + dong : ''}${cov && cov.zero && !cov.n ? '에는 최근 1년 동안 신고된 거래가 없었어요' : `에서는 최근 1년 자료에서 조건에 맞는 거래를 찾지 못했어요${cov && cov.n ? `(신고는 ${cov.n}건)` : ''}`} — ${older} 거래를 날짜와 함께 참고로 보여 드려요 · ` + R.head;   // 기간(올해·최근 N개월·작년 — 화면이 질문에서 읽어 넣음)
      /* 동 안에 거래가 없으면 시·군·구 전체로(3회차 qa0408·1508 '용봉동 공장 일반건물' — 0건으로 끝나고, AI 가 동을 빼고 다시 불러도 같은 동으로 돌아오던 것): 동에 없다고 밝히고 넓힌 값 */
      if (!R.rows.length && dong && rg.kind === 'sgg' && a.kind !== 'rent' && a.kind !== 'jeonse') { const d0 = dong, Rw = NR.rank(docs, { kind: a.kind, metric: a.metric || 'hi', n: nN, off: +a.offset || 0, dong: '', jimok: a.jimok || '', regionName: rg.name, pMin: a.price_min || 0, pMax: pMax0, gMax: gMax0, kkoma: KK, near: a.near === 'y', stations, today: E.today, period: PKEY });
        if (Rw.rows.length) { R = Rw; dong = ''; R.head = `${NR.noneSay(cov, d0, a.period ? '물어보신 기간에' : '최근 1년')} → ${rg.name} 전체로 넓혀 보여 드려요 · ` + R.head; } }
      if (E._watch && cov && cov.zero && !lostDoc.length && (PKEY || a.kind === 'land' || !R.rows.length)) E._watch.covered = 1;
      if (!R.rows.length) { const nz = (s => absSay && cov && cov.zero ? `${s} · ${absSay}` : s)(NR.noneSay(cov, [rg.name, dong].filter(Boolean).join(' '), cov && a.period ? cov.label + '에' : a.period ? '물어보신 기간에' : '최근 1년')); return { ok: false, why: cov && !cov.zero ? 'nodata' : 'nomatch', value: { head: nz, st: cov ? cov.st : undefined, total: R.total, reported: cov ? cov.n : undefined, checked_all: !!(cov && cov.zero), note: cov && cov.zero && !cov.n ? '기간을 넓혀 볼 수 있어요.' : '이 문장 그대로 말하세요 — "거래가 없었다"고 줄이지 말고, 조건 없는 값으로 대신 답하지 마세요.' } }; }
      if (PBAD) R.head += ` · 말씀하신 기간(${PBAD})은 읽지 못해 최근 1년으로 봤어요`;
      /* 요약 파일이 없는 구도 말없이 빼지 않음(자료가 없는 곳과 못 받은 곳을 이 단계에서는 가를 수 없어 둘 다로 말함) */
      { const miss = noDoc.map(c => (ix.sgg[c] || {}).name || c); if (miss.length && R.basis) R.basis += ` 이 종류 자료가 없거나 지금 받지 못해 넣지 못한 곳: ${miss.slice(0, 5).join('·')}${miss.length > 5 ? ` 외 ${miss.length - 5}곳` : ''}.`; }
      if (cov && cov.say && (cov.lost || (a.period && cov.part))) R.head += ` · 주의: ${cov.say}`;   // 일부 구·해를 못 읽었으면 순위 이름에 밝힘
      /* 비슷한 다른 종류 단추(대표 12/16 21:33 — 오피스텔·빌라 구분을 모르는 분께 '빌라도 찾아드릴까요?'): 그 종류 자료 파일이 실제로 있을 때만 · 처음 보는 사람용 한 줄 차이 */
      let quick, kindNote;
      if (a.kind === 'offi' || a.kind === 'villa') {
        const BS = root.JDJ_BSEARCH || req('./asst-budget-search.js'), sib = a.kind === 'offi' ? [['villa', 'villa', '빌라(다세대)'], ['apt', '', '아파트']] : [['offi', 'offi', '오피스텔'], ['apt', '', '아파트']];
        const has = await Promise.all(sib.map(([k, f]) => f ? Promise.resolve(((E._watch || {}).E || E).loadNR(f, codes[0])).then(d => !!d).catch(() => false) : Promise.resolve(!!(ix.sgg || {})[codes[0]])));
        quick = sib.filter((x, i) => has[i]).map(([k, f, b]) => [`~${rg.short || rg.name}${dong ? ' ' + dong : ''} ${b}도 같은 기준으로 보여 줘`, `${b}도 보기`]);
        kindNote = BS && BS.KIND_NOTE ? [BS.KIND_NOTE[a.kind]].filter(Boolean) : undefined;
      }
      /* 표(nrTbl)는 줄을 다 채운 뒤에 만듦 — 건물 정보·목표 수익률 역산이 글 줄에만 있고 화면 표에 없던 것(#612 독립 검증 16:35Z #815 반례) */
      /* 건물 정보 공용 함수(assets/site-facts.js — 지도 카드와 같은 계산, #794): 순위 줄에 개발 계획(철도 2km·개발 3km·정비구역 1km)·없던 가까운 역을 덧붙임. 층수는 자료 없음 */
      if ((a.kind === 'building' || a.kind === 'shop') && E.loadAux && Array.isArray(R.rows) && R.rows.length) { try { const SF = root.JDJ_SITEF || req('./site-facts.js');
        if (SF && SF.loadCtx && SF.many) { const g0 = codes[0], sd0 = ((ix.sido || []).find(x => x.name === ((ix.sgg || {})[g0] || {}).sido) || {}).id;
          const cx = await SF.loadCtx(p => E.loadAux(p), { g: g0, sd: sd0, fp: E.future && E.future.D });
          R.lines = R.lines.map((l, i) => { const r0 = R.rows[i]; if (!r0 || !r0.raw) return l; const f = SF.facts(r0.raw, cx, { k: a.kind === 'building' ? 'g' : 'c' }); if (!f) return l;
            const add = []; if (!r0.st && f.station && f.station.name) add.push(`가까운 역 ${f.station.say}`); if (f.plans && f.plans.n) add.push(`개발 계획 ${f.plans.say}`);
            return add.length ? `${l} — ${add.join(' · ')}` : l; }); } } catch (e) {} }
      /* 목표 수익률 역산(운영 v2 12/26 '연 4% 수익률에 필요한 월 순영업소득은?' — calc_card 를 말로 불러 계산 못 하거나 다시 순위만 보여 주던 것): yield_pct 를 주면 줄마다 '매입가 × 목표 수익률 ÷ 12' 가정 역산 */
      const YP = +a.yield_pct > 0 ? +a.yield_pct : 0;
      if (YP && Array.isArray(R.rows) && Array.isArray(R.lines)) R.lines = R.lines.map((l, i) => { const am = R.rows[i] && +R.rows[i].amt; if (!(am > 0)) return l; const yr = Math.round(am * YP / 100), mo = Math.round(am * YP / 100 / 12); return `${l} — 목표 연 ${YP}% 가정 역산: 연 ${NR.won(yr)} · 월 ${NR.won(mo)}`; });
      const yieldNote = YP ? `목표 수익률 역산: 매입가 × 연 ${YP}% ÷ 12 = 필요한 월 순영업소득(가정 역산 — 실제 임대료·공실·관리비·대출이자는 자료에 없음). 줄마다 값을 그대로 쓰세요` : '';
      /* engine #333: AI 가 표를 안 쓰면 화면이 이 표로(순위·값 두 칸 — 줄 글 그대로, 숫자 새로 만들지 않음) */
      const nrTbl = Array.isArray(R.lines) && R.lines.length >= 2 ? { cap: `${R.head}${R.asOf ? ` (${R.asOf})` : ''}`, sort_basis: R.metric === 'value' ? '투자 검토 후보 — 대지 3.3㎡당 낮은 순' : R.near ? '가격대 가운데에 가까운 순' : a.kind === 'land' ? (R.metric === 'lo' || R.metric === 'pplo' ? '3.3㎡당 낮은 순' : '3.3㎡당 높은 순') : R.metric === 'lo' ? '거래가 낮은 순' : R.metric === 'pplo' ? '3.3㎡당 낮은 순' : (R.metric === 'pp' ? '3.3㎡당 높은 순' : '거래가 높은 순')   /* 실제로 쓴 정렬(R.metric — 땅에 value 를 주면 hi 로 바뀜: 운영 홍천 '농지 말고 대지로만' 표 이름이 '투자 검토 후보'로 나오던 것) */, head: ['순위·대상', '값·기준'], rows: R.lines.map(l => { const s0 = String(l), i = s0.indexOf(' — '); return i > 0 ? [s0.slice(0, i), s0.slice(i + 3)] : [s0, '']; }) } : null;
      if (YP && nrTbl) { nrTbl.head = nrTbl.head.concat([`목표 연 ${YP}% 월 순영업소득(가정 역산)`]); nrTbl.rows = nrTbl.rows.map((x, k) => x.concat([R.rows[k] && +R.rows[k].amt > 0 ? NR.won(Math.round(+R.rows[k].amt * YP / 100 / 12)) : '자료 없음'])); nrTbl.note = `매입가 × 연 ${YP}% ÷ 12 — 실제 임대수입이 아닌 목표값`; }   // 표에도 같은 값(칸 따로)
      /* 순위 결과는 시세가 아님(평가 2회차 12/26 c4 '대전 유성구 오피스텔 3억 6,800만~9억 1,500만'을 시세로 말함): 높은·낮은 순 예시 거래라고 밝히게 */
      const sortSay = nrTbl ? `표의 정렬 기준: '${nrTbl.sort_basis}' — 답에도 이 정렬 이름 그대로 쓰고 다른 정렬이라고 말하지 마세요` : '';   // 운영 12/26 화순 7턴: 표는 '거래가 높은 순'인데 글은 '대지 3.3㎡당 낮은 순'
      const notSise = /^(hi|lo|pp|pplo)$/.test(String(a.metric || 'hi')) && a.kind !== 'rent' ? `이 결과는 ${/lo$/.test(String(a.metric || 'hi')) ? '낮은' : '높은'} 순 거래 ${(R.lines || []).length}건(순위 예시)이에요 — 이 범위를 그 지역 시세라고 말하지 마세요. 시세(가운데값)를 물으면 area_trades(또는 상가·건물은 comm_price)로 답하세요` : '';
      /* 좁히기 단추(asst-style PICK 한 곳 — 대표 12/26 22:54): 꼬마빌딩은 그 지역 탐색 범위로 가격대 3개 + 목적 3개, 상가·토지·오피스텔은 유형별 단추 */
      { const AS = root.JDJ_ASTYLE || req('./asst-style.js'), pk = KK ? 'building' : /^(shop|land|offi)$/.test(a.kind) ? a.kind : '';
        if (AS && AS.quickFor && pk) { const qs = AS.quickFor(pk, KK && R.kkoma ? { lo: R.kkoma.pMin, hi: R.kkoma.pMax } : {}); quick = (quick || []).concat(qs).slice(0, 7); } }
      return { ok: true, tbl: nrTbl || undefined, value: Object.assign({ head: R.head, rows: R.lines, total: R.total, basis: pre + narrowed + R.basis }, KK && R.kkoma ? { kkoma: `꼬마빌딩 탐색 범위: 금액 ${R.kkoma.said} · 규모 ${R.kkoma.gSaid}. 첫 답은 '우선 ${R.kkoma.pMax ? `${NR.won(R.kkoma.pMin)}~${NR.won(R.kkoma.pMax)}` : '이 지역'} 꼬마빌딩을 대상으로 최근 실거래가·대지 3.3㎡당 가격·입지·노후도·개발 가능성을 비교해 검토할 만한 건물을 보여 드릴게요'처럼 시작하고 범위와 이유를 밝히세요(꼬마빌딩의 정의가 아니라 탐색 범위). 끝에 가격대·목적(임대수익·자산가치 상승 가능성·신축·리모델링)을 고르면 다시 맞춰 드린다고 한 줄 — 화면에 단추가 붙어요` } : {}, a.metric === 'value' ? { opinion: "'투자 검토 후보'로 부르고 종합 점수·투자 추천 순위라고 하지 마세요. 순서 기준(대지 3.3㎡당 낮은 순)을 밝히고, 줄의 현황·확인할 점을 이유로 쓰며 판단은 '참고 의견:'으로. 거래된 건물은 지금 매물이 아님" } : {}, R.use || notSise || sortSay || yieldNote ? { use: [sortSay, yieldNote, R.use, notSise].filter(Boolean).join(' · ') } : {}, kindNote ? { kindNote } : {}, R.notes ? { noteHead: R.noteHead, notes: R.notes } : {}), basis: [pre + narrowed + R.basis], asOf: R.asOf, src: [{ t: R.src, url: 'https://rt.molit.go.kr/' }], quick: quick && quick.length ? quick : undefined };
    } };
  /* 빌라 갭투자·같은 빌라 매매·전세 비교(12/14 실제 시험 — '같은 집 매매·전세 둘 다 확인된 사례는 없어요'로 잘못 답함): villa/{구}.json 건물 카드의 jr(평형별 전세가율)·jl(전세)·tr(매매)를 그대로 보여 줌 — assets/villa-gap.js */
  const ymDotG = v => v ? `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}` : '';
  const ymdDotG = v => v ? `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}` : '';
  TOOLS.villa_gap = { t: '빌라 갭투자·같은 빌라 매매·전세 비교', d: '같은 빌라·같은 평형에서 매매와 전세가 둘 다 실거래로 확인된 사례(매매 중간값·전세 중간값·갭·전세가율·실제 계약일). 빌라 갭투자·"같은 집 매매 전세 둘 다"·"전세 끼고 얼마 필요" 질문은 이 도구로 확인하고 n 이 0 일 때만 없다고 말하세요. region 구·시·군(필수) · dong 동 · budget 자기자금 만 원(갭 이 금액 이하만) · area 전용㎡(±8) · limit. items 의 건물·평형·금액·기간·계약일·assume 을 그대로 쓰고 지어내지 마세요. 오른다는 말은 금지.',
    args: { region: { type: 'str', req: 1 }, dong: { type: 'str' }, budget: { type: 'money' }, area: { type: 'int', min: 20, max: 300 }, limit: { type: 'int', min: 1, max: 10 } },
    async run(a, E) {
      const VG = root.JDJ_VGAP || req('./villa-gap.js'), AR = root.JDJ_ARANK || req('./asst-rank.js'), ix = E && (E.ix || (E.ixP ? await E.ixP() : null));
      if (!VG || !AR || !ix || !E.loadNR) return { ok: false, why: 'nodata' };
      let rg = AR.regionOf(String(a.region || ''), ix), dong = String(a.dong || '').trim();
      if (!rg || rg.kind === 'sido') {   // 동 이름만 온 경우(자양동) — 토지 목록의 동 이름으로 속한 구를 찾음
        const q = String(dong || a.region || '').replace(/\s/g, '').replace(/(동|가)$/, '');
        const LI = q.length >= 2 ? await Promise.resolve(E.loadNR('land', 'index')).catch(() => null) : null, hits = [];
        ((LI && LI.sido) || []).forEach(sd => (sd.g || []).forEach(g => (g.e || []).forEach(e => { if (e.replace(/(동|가)$/, '').replace(/동?\d+가$/, '').indexOf(q) === 0 && /(동|가)$/.test(e) && !hits.some(h => h.c === g.c) && (!rg || sd.n === rg.name)) hits.push({ c: g.c, e: e.replace(/\d+가$/, '').replace(/동?$/, '동') }); })));
        if (hits.length === 1 && ix.sgg[hits[0].c]) { rg = { kind: 'sgg', name: ix.sgg[hits[0].c].name, codes: [hits[0].c] }; dong = hits[0].e; }
      }
      if (!rg || rg.kind === 'sido' || rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 구·시·군의 빌라를 볼까요? (예: 광진구 자양동)', why: '이걸 여쭤보는 이유: 빌라 매매·전세 사례는 구 단위 자료로 찾아서' } };
      const docs = (await Promise.all(rg.codes.slice(0, 8).map(c => Promise.resolve(E.loadNR('villa', c)).then(doc => doc ? { code: c, name: (ix.sgg[c] || {}).name || rg.name, doc } : null).catch(() => null)))).filter(Boolean);
      if (!docs.length) return { ok: false, why: 'nodata', value: { said: rg.name, kind: '빌라' } };
      const budget = +a.budget > 0 ? +a.budget : 0, R = VG.find(docs, { dong, budget, area: +a.area || 0, limit: +a.limit || 5 });
      const where = `${rg.name}${dong ? ' ' + dong : ''}`, W = v => won(v);
      const assume = ['같은 건물·같은 평형끼리만 맞춘 사례예요(같은 동 비슷한 빌라 기준은 뺐어요)', '매매와 전세의 계약 기간이 서로 다를 수 있어요 — 각 기간을 함께 보여 드려요', '갱신 계약은 전세 계약에서 뺐어요(신규 계약만)', '실거래는 지난 계약이지 지금 나온 매물이 아니에요', '갭(매매 − 전세)에는 취득세·중개보수가 들어 있지 않아요'].concat(R.inv ? [`전세 중간값이 매매 중간값 이상인(갭 0 이하) ${R.inv}곳 평형은 갭투자 후보에서 뺐어요`] : []);
      const items = R.items.map(i => {
        const warn = i.r >= 0.8 ? `전세가율 ${Math.round(i.r * 100)}% — 전세가율이 높으면 전세가 내려가거나 집값이 떨어질 때 보증금 반환 위험이 커져요(공식 기준: HUG 보증금 + 선순위채권 ≤ 주택가격의 90%)` : '';
        const line = `${i.name} (${i.g} ${i.d}${i.y ? ` · ${i.y}년 준공` : ''}) ${i.bd} · 전용 ${i.a}㎡ — 매매 중간값 ${W(i.s)}(${i.ns}건${i.sp.length === 2 ? `, ${ymDotG(i.sp[0])}~${ymDotG(i.sp[1])}` : ''}) · 전세 중간값 ${W(i.jeon)}(${i.nj}건, ${i.jw === 12 ? '최근 1년' : '최근 3개월'} 계약 기준, 가장 최근 ${ymDotG(i.at)}) · 갭 ${W(i.gap)} · 전세가율 ${Math.round(i.r * 100)}%`
          + (i.lastS ? ` · 최근 매매 ${W(i.lastS.amt)}(${ymdDotG(i.lastS.dt)}${i.lastS.fl ? `, ${i.lastS.fl}층` : ''})` : '') + (i.lastJ ? ` · 최근 신규 전세 ${W(i.lastJ.dep)}(${ymdDotG(i.lastJ.dt)}${i.lastJ.fl ? `, ${i.lastJ.fl}층` : ''})` : '') + (i.lo ? ' · 표본 적음' : '');
        return Object.assign({}, i, { line, warn });
      });
      const basis = `${where} 빌라(연립·다세대) 중 같은 건물·같은 평형의 매매와 전세가 모두 확인되고 갭이 있는 ${R.total}곳 평형${budget ? `에서 갭 ${W(budget)} 이하 ${R.n}곳` : ''}${a.area ? `(전용 ${a.area}㎡ ±8㎡)` : ''}${R.n ? `, ${budget ? '갭 낮은 순' : '계약 수 많은 순'} ${items.length}곳` : ' — 조건에 맞는 사례가 없어요'}`;
      return { ok: true, value: { region: where, dong, n: R.n, items, total: R.total }, basis: [basis], asOf: (() => { const ds = R.items.map(i => [i.lastS && i.lastS.dt, i.lastJ && i.lastJ.dt]).flat().map(x => String(x || '')).filter(x => /^\d{8}$/.test(x)).sort(); return ds.length ? `사례 ${ymdDotG(ds[0])}~${ymdDotG(ds[ds.length - 1])} 계약` : ''; })(), assume, src: [{ t: '국토교통부 연립·다세대 매매·전월세 실거래가', url: 'https://rt.molit.go.kr/' }] };
    } };
  /* 전세보증 사고 시·도 합계(more.json sd[약칭].jacc — 공표 자료 그대로): 12/16 실제 AI 시험 '서울 전세사고'처럼 시·도만 말한 질문(구별 숫자는 region-stats-core query) */
  async function jaccSido(RS, key) {
    const D = RS.load ? await RS.load() : null, j = D && D.sd && D.sd[key] && D.sd[key].jacc;
    if (!j) return { ok: false, why: 'need', need: ['region'], value: { said: key, note: '구 이름으로 물어봐 주세요' } };
    const S = (D.src || {}).jacc || {}, at = S.at || '', when = at ? `${at.slice(0, 4)}년 ${+at.slice(4, 6)}월 ${+at.slice(6, 8)}일 공표 파일` : '공표 파일';
    const n0k = v => Math.round(+v || 0).toLocaleString('ko-KR'), eok = v => v == null ? '-' : v >= 1e8 ? `${(Math.round(v / 1e7) / 10).toLocaleString('ko-KR')}억 원` : `${n0k(v / 1e4)}만 원`;
    const nums = [{ k: `${key} 전세보증 사고`, v: `${n0k(j[0])}건`, s: `사고 금액 ${eok(j[1])}` }, { k: '사고율(공사 공표)', v: `${j[2]}%` }];
    const say = `주택도시보증공사가 낸 ${when} 기준으로 ${key} 전체 전세금반환보증 사고는 ${n0k(j[0])}건(사고 금액 ${eok(j[1])}), 공사가 공표한 사고율은 ${j[2]}%예요. 구별 숫자는 구 이름으로 물어봐 주세요.`;
    return { ok: true, value: { head: `${key} 전세보증 사고 ${nums[0].v}(사고율 ${j[2]}%)`, area: key, topic: 'jacc', main: { k: '전세보증 사고', v: nums[0].v }, nums, say },
      asOf: `${when}${S.got ? ` · 집예보가 받은 날 ${S.got}` : ''}`, src: [{ t: S.nm || '주택도시보증공사 지역별 전세금반환보증 사고현황', url: S.url || '' }],
      assume: ['보증에 가입한 전세 계약만 세요(가입 안 한 계약의 사고는 빠져요)', '사고율의 정확한 정의는 주택도시보증공사 원문을 따라요'] };
  }
  const ymK0 = ym => /^\d{6}$/.test(String(ym || '')) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  TOOLS.region_stats = { t: '동네 구성 통계', d: 'topic: hh 1·2인 세대 비중, age 지은 지 30년 넘은 집 비중, own 무주택·다주택 가구, vac 빈집 비율, com 출퇴근·통학 지역, jacc 전세금반환보증 사고(건수·금액·사고율), bp 시·도 민간아파트 평균 분양가, out 외지인(다른 시·군·구 사는 사람) 아파트 매입 비율(지도와 같은 값), pop 30~40대 인구 변화·65세 이상 비중·순이동, buyer 아파트 산 사람의 사는 곳·20~30대 비중, inc 근로자 1인당 평균 급여, rix 한국부동산원 매매·전세가격지수 1년 변화. region 에 구·시·군 이름(bp 는 시·도 이름도 됨). 통계 사실만 말하고 집값이 오른다·내린다는 말은 하지 마세요.',
    args: { topic: { type: 'enum', opts: ['hh', 'age', 'own', 'vac', 'com', 'jacc', 'bp', 'out', 'pop', 'buyer', 'inc', 'rix'], req: 1 }, code: { type: 'code' }, region: { type: 'str' } },
    async run(a, E) {
      const RS = (E && E.RSTAT) || root.JDJ_RSTAT || req('./region-stats-core.js'); if (!RS) return { ok: false, why: 'nodata' };
      let code = a.code || '', name = '';
      if (!code && a.region) {
        const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null;
        if (ex && ex.region && /^\d{5}$/.test(ex.region.code || '')) { code = ex.region.code; name = ex.region.name || ''; }
      }
      const sidoShort = a.region ? RS.sidoOf(a.region) : '';
      if (!code && !((a.topic === 'bp' || a.topic === 'jacc') && sidoShort)) {
        /* 이름이 같은 구가 여러 시·도에 있으면(강서구·중구·남구 …) 후보를 붙여 되묻게 — 12/26 운영 시험 '강서구 전세사고'에 화면은 44건인데 AI 는 '확인하지 못했어요' */
        const said = String(a.region || '').replace(/\s/g, ''), cands = said ? ((E && E.sggList) || []).filter(g => String(g.name || '').replace(/\s/g, '') === said || String(g.name || '').split(' ').pop() === said).slice(0, 6) : [];
        return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '' }, ask: cands.length > 1 ? { key: 'region', t: `${cands.map(g => `${g.short || g.sido} ${g.name}`).join(' · ')} 중 어디인가요?`, opts: cands.map(g => `${g.short || g.sido} ${g.name}`), why: '이름이 같은 구·시가 여러 곳이라 지역을 먼저 확인해요' } : undefined };
      }
      if (!code && a.topic === 'jacc') return jaccSido(RS, sidoShort);
      if (a.topic === 'pop' || a.topic === 'buyer' || a.topic === 'inc') {   /* 공개 index.json sgg.r.pp·mk 사실값(assets/region-facts.js — 인구 줄은 단지 리포트와 같은 문구) */
        const RF = root.JDJ_RFACTS || req('./region-facts.js'), IX = E && (E.ix || (E.ixP ? await E.ixP() : null));
        return RF && IX ? RF.query(a.topic, code, IX) : { ok: false, why: 'nodata' };
      }
      if (a.topic === 'rix') {   /* 한국부동산원 월간 매매·전세가격지수(region/sNN gu.ix — 지도 가격 층과 같은 change 함수) */
        const X = ADT(), IX = E && (E.ix || (E.ixP ? await E.ixP() : null)), P = X && X.regionPulse ? await X.regionPulse('ix', code, E, IX).catch(() => null) : null;
        const gn = name || (IX && IX.sgg && IX.sgg[code] && IX.sgg[code].name) || code;
        if (!P) return { ok: false, why: 'nodata', value: { note: `${gn} 한국부동산원 가격지수가 집예보 자료에 없어요(부동산원 조사 지역이 아닐 수 있어요)` } };
        return { ok: true, value: { head: `${gn} 한국부동산원 아파트 가격지수 1년 변화`, nums: P.ix.map(x => ({ k: `${x.nm}(${ymK0(x.from)}→${ymK0(x.to)})`, v: `${x.pct > 0 ? '+' : ''}${x.pct.toFixed(1)}%`, s: `지수 ${x.a} → ${x.b}` })), rows: [], links: [{ t: '지도에서 가격 변화 보기', href: `map/?m=reg&ri=price&rg=${code}` }] },
          basis: [`${P.src} — 표본 조사 지수(실거래 중간값과 다를 수 있어요)`], asOf: P.asOf, src: [{ t: '한국부동산원 부동산통계정보(R-ONE)', url: 'https://www.reb.or.kr/r-one/' }] };
      }
      if (a.topic === 'out') {   /* 외지인 매입(지도 '지역 분석' 외지인 매입 층과 같은 자료·함수 — asst-data-tools regionPulse) */
        const X = ADT(), IX = E && (E.ix || (E.ixP ? await E.ixP() : null)), P = X && X.regionPulse ? await X.regionPulse('out', code, E, IX).catch(() => null) : null;
        const gn = name || (IX && IX.sgg && IX.sgg[code] && IX.sgg[code].name) || code;
        if (!P) return { ok: false, why: 'nodata', value: { note: `${gn} 외지인 매입 비율이 집예보 자료에 없어요` } };
        return { ok: true, value: { head: `${gn} ${P.say}`, nums: [{ k: `${gn} 외지인 매입 비율(${P.asOf})`, v: P.st.main, s: P.st.sub }], rows: [], links: [{ t: '지도에서 외지인 매입 보기', href: `map/?m=reg&ri=out&rg=${code}` }] },
          basis: [`${P.src}(${P.asOf}) — 외지인 = 그 시·군·구 밖에 사는 매수자`], asOf: P.asOf, src: [{ t: P.src || '한국부동산원 아파트매매 거래현황(매입자거주지별)', url: 'https://www.reb.or.kr/r-one/' }] };
      }
      return RS.query({ topic: a.topic, code, name, sidoShort });
    } };

  /* 필지 공적 정보(대표 2026-12-12 07:04 '개별공시지가·개별주택가격·토지특성·토지이용계획은 상담에 꼭 필요' — engine #155·#192, 44 문서 14·16·62번):
     주소 한 줄 → 구글 서버 action=landAddr(서버 v109 — 주소 검색으로 필지 고유번호를 찾고 국토교통부 국가공간정보센터 자료를 대신 받아 연도별로 정리).
     서버는 주소·지번을 저장·기록하지 않음. 값은 공적 장부 값 그대로(시세 아님). 결과 모양: feat{면적·지목·용도지역·이용상황·지형·모양·도로접면}, price[[연도, 원/㎡]], house[[연도, 원, 연면적, 대지]], rules[[규제 이름, 포함/저촉/접함]] */
  const API0 = () => (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || 'https://script.google.com/macros/s/AKfycbyFwqwleAfwHoVSfWHyFVnszvc0fCjsG-WcEVkxRqUz_FmmL4bL-RymfPc3Eh_aNcrRpQ/exec';
  const numKo = v => v == null ? '-' : Math.round(+v).toLocaleString('ko-KR');
  /* 필지 한 장 요약(아이디어 ⑤, 시행사·분양대행사 — 대표 12/12 07:29): 용도지역별 법정 상한(국토의 계획 및 이용에 관한 법률 시행령 제84조 건폐율·제85조 용적률).
     실제는 시·군 조례·지구단위계획이 더 낮을 수 있어요(예: 서울 제2종일반주거 용적률 200%) — 상한으로만 말하고 토지이음 확인을 붙임. 공사비는 단가 자료가 없어 '자료 준비 중' */
  const ZONE_LIM = { '제1종전용주거지역': [50, 100], '제2종전용주거지역': [50, 150], '제1종일반주거지역': [60, 200], '제2종일반주거지역': [60, 250], '제3종일반주거지역': [50, 300], '준주거지역': [70, 500],
    '중심상업지역': [90, 1500], '일반상업지역': [80, 1300], '근린상업지역': [70, 900], '유통상업지역': [80, 1100], '전용공업지역': [70, 300], '일반공업지역': [70, 350], '준공업지역': [70, 400],
    '보전녹지지역': [20, 80], '생산녹지지역': [20, 100], '자연녹지지역': [20, 100], '보전관리지역': [20, 80], '생산관리지역': [20, 80], '계획관리지역': [40, 100], '농림지역': [20, 80], '자연환경보전지역': [20, 80] };
  function zoneLim(zone) { const z = String(zone || '').replace(/\s/g, ''); for (const k of Object.keys(ZONE_LIM)) if (z.indexOf(k) >= 0) return { zone: k, bcr: ZONE_LIM[k][0], far: ZONE_LIM[k][1] }; return null; }
  /** 법정 상한으로 본 지을 수 있는 규모(면적 ㎡) — 상한일 뿐 실제 허용치는 조례·계획에 따름 */
  function buildable(zone, area) { const L = zoneLim(zone); if (!L) return null; const a = +area > 0 ? +area : 0; return Object.assign(L, a ? { land: a, foot: Math.floor(a * L.bcr / 100), floor: Math.floor(a * L.far / 100) } : {}); }
  TOOLS.parcel_info = { t: '땅·주택 공적 정보(공시지가·개별주택가격·토지이용계획)', d: '주소(도로명 또는 지번, 시·구·동까지 포함 — 사용자 글에서 번지가 ○로 가려져 보여도 보이는 그대로 넣으면 집예보가 원래 주소로 조회)로 그 필지·건물의 근거 묶음(대상 물건·인근 유사 실거래·추정·누락)과 그 필지의 개별공시지가(연도별 ㎡당), 단독·다가구 개별주택가격(연도별), 토지특성(면적·지목·용도지역·이용상황·지형·도로접면), 토지이용계획(용도지역·지구·구역 규제), 건축물대장의 큰 건물 한 동(주용도·구조·연면적·사용승인 연도)과 상가·사무실·공장 건물 시가표준액 추정(재산세·증여 취득세 기준값)을 국토교통부·행정안전부 공적 자료로 확인해요. 사용자가 말한 주소만 넣고 지어내지 마세요. 공시가격은 세금 기준값이지 시세가 아니라고 함께 말하세요.',
    args: { addr: { type: 'addr', req: 1 } },
    async run(a, E) {
      /* 번지·건물 번호 없는 주소('제주도 한림읍')는 필지를 고르지 않음 — 검색 첫 필지(귀덕리 1,355㎡ 자연녹지)를 사용자 땅처럼 말하던 것(12/22 운영 재시험 J3) */
      if (!/[\d○●*]/.test(String(a.addr || ''))) return { ok: false, why: 'need', need: ['addr'], value: { said: a.addr, msg: '번지(또는 도로명·건물 번호)가 없어 필지를 고르지 않았어요 — 지역 전체 답은 그대로 하고, 정확한 지번을 알려 주시면 그 필지의 공시지가·용도지역·규제를 확인해요' } };
      /* 근거 묶음(대표 12/21 22:53 '외부 AI 가 직접 이해하고 집예보 수치만 넣으면 된다' — engine #464): 같은 조회·같은 동네 실거래·추정을 assets/asst-parcel.js 로.
         AI 에는 지번 없는 근거 묶음(value)만, 화면 표(tradeTables)는 답 칸에 붙음. E.parcelLegacy 면 예전 공시 정보 카드 */
      const APX = !(E && E.parcelLegacy) && (root.JDJ_APARCEL || (typeof require === 'function' ? (() => { try { return require('./asst-parcel.js'); } catch (e) { return null; } })() : null));
      if (APX && E && (E.landAddrFull || typeof window !== 'undefined')) {
        const B = await APX.build(String(a.addr) + ' 시세', E).catch(() => null);
        if (B && B.rewrite) return { ok: false, why: 'apt', need: ['danji'], value: { msg: `이 주소는 아파트 단지예요. danji_find·recent_trades 로 "${B.rewrite.replace(/\s*시세$/, '')}" 단지 시세를 확인하세요.` } };
        if (B && B.fail === 'notfound') return { ok: false, why: 'need', need: ['addr'], value: { msg: '주소 검색에서 이 주소를 찾지 못했어요 — 번지는 사용자 글 그대로 조회했어요(대화에 ○로 보이는 것은 개인정보 가림일 뿐 번지가 빠진 게 아님). 시·군·구와 읍·면·동·리 이름이 맞는지(예: 같은 이름의 리가 다른 군에 있는지) 확인해 달라고 하세요' } };   // v2 매트릭스 12/24: AI 가 ○ 를 보고 "번지를 알려 주세요"로 잘못 묻던 것
        if (B && B.pre) { const h = B.msgs[0].hy; return { ok: true, value: Object.assign({}, B.pre.r.value, { links: h.links || [] }), tradeTables: h.tradeTables, links: h.links || [], asOf: (h.asOf || []).join(' · '), src: h.src || [], basis: ['국토교통부 건축물대장·실거래가 신고 자료 — 집예보 조회(지번 가림)'], parcelSt: B.st, parcelAsk: String(h.t || '').split('\n\n').pop() }; }
      }
      const F = (E && E.landAddr) || (async addr => { const r = await fetch(API0() + '?action=landAddr&addr=' + encodeURIComponent(addr)); return r.ok ? r.json() : null; });
      let j = null; try { j = await F(a.addr); } catch (e) { j = null; }
      if (!j) return { ok: false, why: 'fail' };
      if (!j.ok) {
        if (j.err === 'notfound' || j.err === 'addr') return { ok: false, why: 'need', need: ['addr'], value: { said: a.addr, msg: '주소를 찾지 못했어요 — 시·구·동과 번지(또는 도로명·건물 번호)를 함께 알려 주세요' } };
        return { ok: false, why: 'nodata', value: { msg: '공적 자료 창구가 지금 응답하지 않아요 — 잠시 뒤 다시 묻거나 아래 공식 조회에서 바로 확인할 수 있어요' },   // v113 source_down: 지어내지 않고 공식 조회 안내
          src: [{ t: '부동산 공시가격 알리미(공시지가·개별주택가격)', url: 'https://www.realtyprice.kr/' }, { t: '토지이음(토지이용계획)', url: 'https://www.eum.go.kr/' }] };
      }
      const f = j.feat || {}, nums = [], rows = [];
      const pr = (j.price || []).slice(-3), hs = (j.house || []).slice(-3);
      if (pr.length) { const l = pr[pr.length - 1]; nums.push({ k: `개별공시지가(${l[0]}년)`, v: `3.3㎡당 ${won(Math.round(l[1] * (400 / 121) / 10000))}(공시지가 ㎡당 ${numKo(l[1])}원, 공식 고시값)`, s: f.area ? `토지 면적 ${numKo(f.area)}㎡ 기준 땅값 합계 약 ${won(l[1] * f.area / 10000)}` : '' }); }
      if (hs.length) { const l = hs[hs.length - 1]; nums.push({ k: `개별주택가격(${l[0]}년)`, v: won(l[1] / 10000), s: '단독·다가구 주택의 땅+건물 공시가격(보유세·취득세 기준)' }); }
      if (f.jimok || f.zone) nums.push({ k: '지목·용도지역', v: [f.jimok, f.zone].filter(Boolean).join(' · '), s: [f.use && `이용 ${f.use}`, f.road && `도로 ${f.road}`, f.height && `지형 ${f.height}`, f.shape && `모양 ${f.shape}`].filter(Boolean).join(', ') });
      pr.forEach(x => rows.push([`${x[0]}년 공시지가`, `3.3㎡당 ${won(Math.round(x[1] * (400 / 121) / 10000))}(공시지가 ㎡당 ${numKo(x[1])}원)`]));   // ㎡↔3.3㎡ 새로 계산은 400/121(대표 3.3 상수 규칙)
      hs.forEach(x => rows.push([`${x[0]}년 개별주택가격`, won(x[1] / 10000)]));
      (j.rules || []).slice(0, 8).forEach(x => rows.push(['토지이용계획', `${x[0]}${x[1] ? `(${x[1]})` : ''}`]));
      const b = j.bld, sv = j.stdval;   // v113 건축물대장 표제부(큰 건물 한 동) · 건물 시가표준액 추정(상가·사무실·공장)
      if (b) nums.push({ k: '건물(건축물대장)', v: [b.use, b.area ? `연면적 ${numKo(b.area)}㎡` : ''].filter(Boolean).join(' · '), s: [b.struct, b.year && `${b.year}년 사용승인`, b.floors && `지상 ${b.floors}층${b.under ? `·지하 ${b.under}층` : ''}`, b.n > 1 && `이 필지 건물 ${b.n}동 중 가장 큰 동`].filter(Boolean).join(', ') });
      const en = j.energy;   // v116 건물별 월 전기·가스(건축HUB 건물에너지정보)
      if (en && (en.elec || en.gas)) { const L = a => a && a[a.length - 1]; const e1 = L(en.elec), g1 = L(en.gas); nums.push({ k: '건물 에너지 사용량(최근 달)', v: [e1 && `전기 ${numKo(e1[1])}kWh(${ymKo(e1[0])})`, g1 && `가스 ${numKo(g1[1])}(${ymKo(g1[0])})`].filter(Boolean).join(' · '), s: '건물 전체 합계(관리비·실거주 비용 참고) — 세대별 값 아님' }); }
      /* 필지 한 장 요약 — 지을 수 있는 규모(법정 상한) · 대략 공사비(자료 준비 중) */
      const BL = buildable(f.zone, f.area);
      if (BL) { rows.push(['지을 수 있는 규모(법정 상한)', `${BL.zone} 건폐율 최대 ${BL.bcr}% · 용적률 최대 ${BL.far}%${BL.floor ? ` → 땅 ${numKo(BL.land)}㎡에 바닥면적 합계 최대 약 ${numKo(BL.floor)}㎡(건물 바닥 최대 약 ${numKo(BL.foot)}㎡)` : ''} — 시·군 조례·지구단위계획이 더 낮을 수 있어 토지이음에서 확인`]);
        rows.push(['대략 공사비', '자료 준비 중 — 공사비 흐름(건설공사비지수)은 공식 통계로 볼 수 있어요']); }
      if (sv) nums.push({ k: `건물 시가표준액 추정(${sv.year}년 기준)`, v: won(sv.total / 10000), s: `3.3㎡당 ${won(Math.round(sv.per * 3.3058 / 10000))}(㎡당 ${numKo(sv.per)}원) — 행정안전부 산정 기준(신축가격기준액 × 구조 ${sv.f.struct} × 용도 ${sv.f.use} × 위치 ${sv.f.loc} × 잔가율 ${sv.f.rest}), 층·승강기 등 가감산 빼고 계산한 추정이라 실제 고지와 다를 수 있어요` });
      return { ok: true, value: { head: `${j.label || a.addr} 공적 정보`, nums, rows, many: !!j.many, miss: j.miss || [] },
        basis: [(j.stored && j.stored.length ? '집예보 저장 자료(국토교통부 공시) · ' : '') + '국토교통부 국가공간정보센터 토지특성·개별공시지가·개별주택가격·토지이용계획(브이월드)', b ? '국토교통부 건축HUB 건축물대장 표제부' : '', en ? '국토교통부 건축HUB 건물에너지정보' : '', sv ? '행정안전부 「지방세 시가표준액 조사·산정 기준」으로 계산한 추정 — 정확한 값은 위택스 시가표준액 조회' : '', j.many ? '같은 주소 후보가 여럿이라 첫 번째 필지 기준' : ''].filter(Boolean),
        asOf: j.asOf || '', src: [{ t: '토지이음(토지이용계획 원문 확인)', url: 'https://www.eum.go.kr/' }, { t: '부동산 공시가격 알리미', url: 'https://www.realtyprice.kr/' }].concat(sv ? [{ t: '위택스(건물 시가표준액 조회)', url: 'https://www.wetax.go.kr/' }] : []) };
    } };

  /* 상담 통계(전국·시도·서울 구 — 44 문서 57·58·92~96번, 2026-12-12): 공개 data/region/wide.json(엔진 region_pulse.build_wide 원값) — 기기 안에서 읽기만, 비용 0원 */
  const WJB = (root.JDJ_BASE) || { DATA: 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' };
  let WIDE = null;
  const wideLoad = E => WIDE || (WIDE = Promise.resolve((E && E.wide) ? E.wide() : (typeof fetch === 'function' ? fetch(WJB.DATA + 'data/region/wide.json').then(r => r.ok ? r.json() : null) : null)).catch(() => null).then(d => { if (!d) WIDE = null; return d; }));
  const SIDO_SHORT = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  const sidoIn = t => { t = String(t || ''); const m = { 충청북: '충북', 충청남: '충남', 전라북: '전북', 전라남: '전남', 경상북: '경북', 경상남: '경남' }; for (const k in m) if (t.indexOf(k) >= 0) return m[k]; return SIDO_SHORT.find(x => t.indexOf(x) >= 0) || ''; };
  const ser = a => (a || []).map(x => [String(x[0]), x[1]]);
  const ago1 = (x, l) => x.find(r => r[0] === String(+l[0].slice(0, 4) - 1) + l[0].slice(4));   // 1년 전 같은 달(분기)
  /* 대기오염·지하철 승하차(대표 12/25 10:02 공개 승인·'지금 할 수 있는 일이면 지금') — 공개 data/air/now.json·data/subway/ride.json 원값 그대로(assets/air-ride.js).
     대기는 공공누리 제3유형(변경금지): 측정값·등급·측정 시각·항목 이름을 바꾸지 않고, 평균·순위를 만들지 않으며 출처·공공누리 표시·원문 링크를 붙임. 파일이 아직 없으면 숫자 없이 '공개 준비 중' */
  const ARX = () => root.JDJ_AIRRIDE || req('./air-ride.js');
  let GEO = null;
  const geoLoad = E => GEO || (GEO = Promise.resolve(E && E.geo ? E.geo() : (typeof require === 'function' && typeof window === 'undefined' ? (() => { try { return require('./map-geo.json'); } catch (e) { return null; } })() : (typeof fetch === 'function' ? fetch(((root.JDJ_BASE && root.JDJ_BASE.SITE) || '../') + 'assets/map-geo.json').then(r => r.ok ? r.json() : null) : null))).catch(() => null).then(d => { if (!d) GEO = null; return d; }));
  const pubJ = (E, p) => Promise.resolve(E && E.loadAux ? E.loadAux(p) : (typeof fetch === 'function' ? fetch(WJB.DATA + 'data/' + p + '.json').then(r => r.ok ? r.json() : null) : null)).catch(() => null);
  /* 기준 줄 = 보여 준 측정소 줄의 '측정 시각' 그대로(12/25 — 측정소 줄 05:00 인데 기준 줄이 파일 전체 시각 06:00 으로 나가던 것). 시각이 다르면 범위로 */
  function airAsOf(D, rows) {
    const ts = (rows || []).map(o => String((o && o['측정 시각']) || '').trim()).filter(Boolean).sort();
    if (!ts.length) return `${(D && D.at) || ''} 받은 자료`;
    const last = ts[ts.length - 1], got = D && D.at && D.at !== last ? ` · ${D.at} 받은 자료` : '';   /* #647: 자료 받은 시각이 다르면 따로 적음 */
    return (ts[0] === last ? `${last} 측정` : `${ts[0]} ~ ${last} 측정(측정소마다 다름)`) + got;
  }
  async function airRide(a, E) {
    const X = ARX(); if (!X) return { ok: false, why: 'nodata' };
    if (a.topic === 'ride') {
      if (!a.station) return { ok: false, why: 'need', need: ['station'], ask: { t: '어느 지하철역의 승하차 인원을 볼까요?', why: '이걸 여쭤보는 이유: 역마다 이용객 수가 달라요(서울 열린데이터에 실린 역 — 서울 시내와 1호선·4호선 등 수도권 일부 구간 역)' } };
      const D = await pubJ(E, 'subway/ride');
      if (!D) return { ok: false, why: 'nodata', value: { head: '지하철 역별 승하차 인원 — 공개 준비 중이에요', note: '자료 파일이 공개되면 바로 보여 드려요' }, src: [X.RIDE_SRC] };
      const R = X.rideOf(D, a.station);
      if (!R) return { ok: false, why: 'nodata', value: { note: `${a.station}의 승하차 자료가 없어요 — 서울 열린데이터에 실린 역만 있어요(${D.scope || ''})` }, src: [X.RIDE_SRC] };
      const f = x => `승차 ${X.n0(x[1])}명 · 하차 ${X.n0(x[2])}명`;
      return { ok: true, value: { head: `${R.name}역 월 승하차 인원(${R.ln.join('·')})`, nums: [{ k: `${X.ymKo(R.last[0])} 한 달`, v: f(R.last), s: R.ago ? `1년 전 같은 달(${X.ymKo(R.ago[0])}) ${f(R.ago)}` : '' }], rows: R.rows.map(x => [X.ymKo(x[0]), f(x)]) },
        basis: [`${D.src} — ${D.note || ''} ${D.scope || ''}`.trim()], asOf: `${X.ymKo(R.last[0])}까지`, src: [X.RIDE_SRC] };
    }
    const D = await pubJ(E, 'air/now');
    if (!D) return { ok: false, why: 'nodata', value: { head: '미세먼지 측정값 — 공개 준비 중이에요', note: '에어코리아 원문에서 바로 확인할 수 있어요' }, src: [X.AIR_SRC], links: [{ t: '에어코리아', href: 'https://www.airkorea.or.kr/' }] };
    let rows = [], how = '';
    if (a.station) { rows = X.airByName(D, a.station, sidoIn(a.region)); how = '측정소 이름'; }
    if (!rows.length) {
      let code = a.code || '';
      if (!code && a.region) { const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null; if (ex && ex.region && /^\d{5}$/.test(ex.region.code || '')) code = ex.region.code; }
      if (!code) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·군·구)의 미세먼지를 볼까요?', why: '이걸 여쭤보는 이유: 그 지역에서 가까운 측정소 값을 보여 드려요' } };
      const GE = await geoLoad(E), pt = GE && GE.sgg && GE.sgg[code];
      rows = pt ? X.airNear(D, pt, 3) : []; how = '그 시·군·구 가운데에서 가까운 측정소(측정소 위치는 이름으로 어림한 것)';
    }
    if (!rows.length) return { ok: false, why: 'nodata', value: { note: '가까운 측정소 값을 찾지 못했어요 — 에어코리아 원문에서 확인해 주세요' }, src: [X.AIR_SRC, X.KOGL] };
    return { ok: true, value: { head: `미세먼지 측정값 — ${how}`, rows: rows.map(o => [X.airLine(D, o)]), license: X.KOGL.t, links: [{ t: '에어코리아 원문', href: 'https://www.airkorea.or.kr/' }] },
      basis: [`${X.AIR_SRC.t} 측정값 그대로(${X.KOGL.t}) — 한국환경공단이 확정하기 전 값이라 나중에 바뀔 수 있어요. 집예보가 평균이나 순위를 따로 계산하지 않아요`], asOf: airAsOf(D, rows), src: [X.AIR_SRC, X.KOGL] };
  }
  TOOLS.public_stats = { t: '공식 통계(금리·부담·공사비·토지·산업단지·생활인구·음식점·상권 요약·분양가·전세보증 사고)', d: 'topic: bp 시·도 평균 분양가(3.3㎡당, region 서울), jacc 전세보증 사고(구 또는 시·도), shop 상권 한 장 요약(가게 수·업종+음식점·카페 개업·폐업+생활인구, region 구), cofix 변동금리 기준 COFIX(신규취급액·잔액), hai 주택구입부담지수(소득 대비 집 사기 부담, 시·도), cci 건설공사비지수(재건축·신축 공사비 흐름), land 청년의 토지 소유현황(공개 자료 이름·기준연도 그대로 — 일반 토지 소유 통계 아님), kicox 산업단지 입주·가동 업체·고용(지방 일자리), live 서울 구별 낮·밤 생활인구(상가 상담), food 음식점·카페 개업·폐업 수(구별, 결과의 달 그대로), air 미세먼지 측정값(region 또는 station), ride 서울 지하철역 월 승하차(station 역 이름). region에 시·도나 구 이름(없으면 전국). 통계 사실만 말하고 오른다·내린다는 말은 하지 마세요.',
    args: { topic: { type: 'enum', opts: ['cofix', 'hai', 'cci', 'land', 'kicox', 'live', 'food', 'shop', 'bp', 'jacc', 'air', 'ride'], req: 1 }, region: { type: 'str' }, code: { type: 'code' }, station: { type: 'str', max: 20 } },
    async run(a, E) {
      /* 분양가(bp)·전세보증 사고(jacc)는 동네 통계(region_stats — more.json) 자료: 12/16 실제 AI 시험에서 '서울 분양가 요즘 평당 얼마'·'강서구 전세사고'를 public_stats(bp·jacc)로 불러 인자 오류로 끝나던 것 → 같은 결과로 넘김 */
      if (a.topic === 'bp' || a.topic === 'jacc') {
        const r = await TOOLS.region_stats.run({ topic: a.topic, region: a.region, code: a.code }, E);
        if (r && r.ok && r.value && !r.value.head) { const m = r.value.main || {}, k = String(m.k || (a.topic === 'bp' ? '민간아파트 평균 분양가' : '전세보증 사고')), ar = String(r.value.area || ''); r.value.head = `${k.indexOf(ar) >= 0 ? k : `${ar} ${k}`} ${m.v || ''}${m.s ? ` · ${m.s}` : ''}`.trim(); }
        if (r && r.ok) { if (!Array.isArray(r.basis)) r.basis = [r.value.say || r.value.head].filter(Boolean); if (!Array.isArray(r.links)) r.links = (r.src || []).filter(x => x && x.url).slice(0, 1).map(x => ({ t: '공식 통계 원문', href: x.url })); }
        return r;
      }
      if (a.topic === 'air' || a.topic === 'ride') return airRide(a, E);
      const D = await wideLoad(E);
      /* 받아 둔 공식 통계 파일에 그 주제가 없으면(지금 공개 wide.json 에 hai·cofix·live·food 없음) 숫자 없이 이유·공식 원문 — 지어내지 않음 */
      const OFF = { hai: ['주택구입부담지수', '한국주택금융공사 주택금융통계시스템', 'https://houstat.hf.go.kr/', '연소득·현금으로 살 수 있는 집값은 집예보에서 바로 계산해 드릴 수 있어요', 'afford'], cofix: ['COFIX', '은행연합회 소비자포털(COFIX 공시)', 'https://portal.kfb.or.kr/', '은행 주택담보대출 평균 금리는 집예보 금리 안내로 볼 수 있어요', 'news_rates'], live: ['서울 생활인구', '서울 열린데이터광장 생활인구', 'https://data.seoul.go.kr/dataList/OA-14991/S/1/datasetView.do', '', ''], food: ['음식점·카페 개업·폐업', '지방행정 인허가 데이터개방', 'https://www.localdata.go.kr/', '', ''] };
      if (OFF[a.topic] && !(D && D[a.topic])) { const o = OFF[a.topic]; return { ok: false, why: 'nodata', value: { head: `${o[0]} — 집예보가 받아 둔 공식 통계에 아직 없어요`, note: `${o[0]} 최신 값은 집예보 자료에 아직 없어 숫자로 말씀드리지 못해요. 공식 원문(${o[1]})에서 확인하세요.${o[3] ? ' ' + o[3] + '.' : ''}`, alt: o[4] || '' }, src: [{ t: o[1], url: o[2] }], links: [{ t: o[1], href: o[2] }] }; }
      if (!D) return { ok: false, why: 'nodata' };
      const src = (D.src || {})[a.topic] || {}, S = [{ t: src.nm || '공식 통계', url: src.url || '' }], asOf = src.got || D.at || '';
      let code = a.code || '', name = '';
      if (!code && a.region && (a.topic === 'live' || a.topic === 'food' || a.topic === 'shop')) {
        const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null;
        if (ex && ex.region && /^\d{5}$/.test(ex.region.code || '')) { code = ex.region.code; name = ex.region.name || ''; }
      }
      const sd = sidoIn(a.region), nums = [], rows = [];
      if (a.topic === 'cofix') {
        if (!D.cofix) return { ok: false, why: 'nodata' };
        for (const [k, nm] of [['new', '신규취급액 기준'], ['bal', '잔액 기준']]) { const x = ser(D.cofix[k]); if (!x.length) continue; const l = x[x.length - 1], p = ago1(x, l); nums.push({ k: `COFIX ${nm}(${ymKo(l[0])})`, v: `연 ${l[1]}%`, s: p ? `1년 전 ${p[1]}%` : '' }); x.slice(-6).forEach(r => rows.push([`${ymKo(r[0])} ${nm}`, `${r[1]}%`])); }
        return { ok: true, value: { head: 'COFIX(변동금리 주택담보대출의 기준 금리)', nums, rows }, basis: ['은행연합회 공시 COFIX(한국은행 ECOS 수록)', '실제 대출 금리 = COFIX + 은행 가산금리'], asOf, src: S };
      }
      if (a.topic === 'hai') {
        const H = D.hai || {}, key = sd && H[sd] ? sd : (H['전국'] ? '전국' : Object.keys(H)[0]); const x = ser(H[key]); if (!x.length) return { ok: false, why: 'nodata' };
        /* 분기 자료: KOSIS 시점 'YYYYQQ'(202502 = 2025년 2분기) — 기준 줄도 받은 날이 아니라 실제 자료 분기(대표 12/20 '실제 통계 날짜까지') */
        const qKo = q => { const t = String(q || ''); return src.se === 'M' ? ymKo(t) : /^\d{4}0?[1-4]$/.test(t) ? `${t.slice(0, 4)}년 ${+t.slice(4)}분기` : t; };
        const l = x[x.length - 1], p = ago1(x, l); nums.push({ k: `${key} 주택구입부담지수(${qKo(l[0])})`, v: String(l[1]), s: (p ? `1년 전 ${p[1]} · ` : '') + '100 = 중간소득 가구가 소득의 약 25%를 대출 상환에 씀' });
        if (key !== '전국' && H['전국']) { const n = ser(H['전국']); nums.push({ k: '전국', v: String(n[n.length - 1][1]), s: qKo(n[n.length - 1][0]) }); }
        return { ok: true, value: { head: '주택구입부담지수', nums, rows: x.slice(-6).map(r => [qKo(r[0]), String(r[1])]), want: sd && !H[sd] ? `${sd} 자료 없음` : '' }, basis: ['한국주택금융공사 주택구입부담지수(KOSIS)'], asOf: `${qKo(l[0])} 기준${src.got ? ` · 집예보가 받은 날 ${src.got}` : ''}`, src: S };
      }
      if (a.topic === 'cci') {
        const C = D.cci || {}, ks = Object.keys(C); if (!ks.length) return { ok: false, why: 'nodata' };
        let lastM = '';
        ks.slice(0, 4).forEach(k => { const x = ser(C[k]), l = x[x.length - 1], p = l && ago1(x, l); if (l) { if (String(l[0]) > lastM) lastM = String(l[0]); nums.push({ k: `${k}(${ymKo(l[0])})`, v: String(l[1]), s: p ? `1년 전 ${p[1]} (${((l[1] / p[1] - 1) * 100).toFixed(1)}%)` : '' }); } });
        /* 기준 줄은 받은 날이 아니라 실제 지수 달(12/26 운영 AI 시험: '2026년 12월 26일 기준(지수는 10월)' — 대표 12/20 '실제 통계 날짜까지') */
        return { ok: true, value: { head: '건설공사비지수(공사비 흐름 — 기준 시점 = 100)', nums, rows: [] }, basis: ['한국건설기술연구원 건설공사비지수(KOSIS)', '재건축·신축 분담금은 공사비 외 사업비·분양가·비례율에 따라 달라짐'], asOf: lastM ? `${ymKo(lastM)} 지수 기준${src.got ? ` · 집예보가 받은 날 ${src.got}` : ''}` : asOf, src: S };
      }
      if (a.topic === 'land') {
        const L = D.land || {}, d = L.d || {}, key = sd && d[sd] ? sd : (d['전국'] ? '전국' : Object.keys(d)[0]); const o = d[key]; if (!o) return { ok: false, why: 'nodata' };
        Object.entries(o).slice(0, 12).forEach(([k, v]) => rows.push([k.split('|').slice(0, 2).join(' · '), numKo(v)]));
        /* 자료 이름·범위·기준연도를 그대로(통계 모음 #605 — '청년 토지 소유현황(2021)'인데 '소유 구분별 토지'로, 서울을 물어도 전국 값이 나가던 것) */
        const nm = src.nm || '토지 소유현황', scope = sd && key !== sd ? ` — ${sd} 자료는 없어 ${key} 값` : '';
        /* 받아 둔 표가 청년 대상 일부 값(전국 '청년인구 6만 명'처럼 범위가 맞지 않음)이면 답에 쓰지 않음 — 숫자 없이 이유만 */
        if (/청년/.test(nm)) return { ok: false, why: 'nodata', value: { head: `토지 소유 통계 — 집예보가 받아 둔 것은 '${nm}(${L.per || ''}년)' 일부 값뿐이라 일반 토지 소유 현황으로 답에 쓰지 않아요`, note: '개인·법인별 토지 소유는 국토교통부 토지소유현황(KOSIS) 원문을 안내하세요' }, src: [{ t: '국토교통부 토지소유현황(KOSIS)', url: 'https://kosis.kr/' }] };
        return { ok: true, value: { head: `${key} ${nm}(${L.per || ''}년 기준)${scope}`, nums, rows, note: /청년/.test(nm) ? '청년(만 18~34세) 대상 통계예요 — 개인·법인 전체 토지 소유 통계가 아니에요' : undefined }, basis: [`${nm}(${L.per || ''}년, ${key}) — KOSIS`], asOf, src: S };
      }
      if (a.topic === 'kicox') {
        const K = D.kicox || {}, cols = K.cols || [], all = K.rows || []; if (!all.length) return { ok: false, why: 'nodata' };
        const hit = sd || a.region ? all.filter(r => r.some(c => String(c).indexOf(sd || a.region) >= 0)) : all;
        hit.slice(0, 8).forEach(r => rows.push([String(r[0] || ''), cols.slice(1, 8).map((c, i) => `${c}: ${r[i + 1]}`).join(' · ').slice(0, 140)]));
        const kq = /(\d{4})년\s*(\d)분기/.exec(String(src.file || ''));   // 공표 파일 이름의 조사 분기(통계 모음 기준일과 같은 읽기)
        return { ok: true, value: { head: `산업단지 현황${sd ? ` — ${sd}` : ''} (${hit.length}줄 중 일부)`, nums, rows, note: sd && !hit.length ? '이 표는 산업단지 유형별(국가·일반·도시첨단·농공) 전국 합계라 시·도별 값이 없어요 — 전국 값을 보여 드려요' : undefined }, basis: ['한국산업단지공단 전국산업단지현황통계'], asOf: kq ? `${kq[1]}년 ${kq[2]}분기 조사 기준${src.got ? ` · 집예보가 받은 날 ${src.got}` : ''}` : asOf, src: S };
      }
      if (a.topic === 'live') {
        const W = (D.live || {}).weekday || {}, H = (D.live || {}).weekend || {}; if (!W.gu) return { ok: false, why: 'nodata' };
        if (!code) return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '', note: '서울 자치구만 있어요' } };
        const g = W.gu[code]; if (!g) return { ok: false, why: 'nodata', value: { note: '서울 자치구만 있어요' } };
        nums.push({ k: `${name || code} 평일 낮(9~18시) 평균`, v: `${numKo(g[1])}명`, s: `밤(0~6시) ${numKo(g[2])}명 · 가장 많은 때 ${g[3]}시 ${numKo(g[4])}명 (${W.date})` });
        if (H.gu && H.gu[code]) nums.push({ k: '주말 낮 평균', v: `${numKo(H.gu[code][1])}명`, s: H.date || '' });
        return { ok: true, value: { head: '생활인구(그 시간에 실제로 있던 사람 수 추정)', nums, rows }, basis: ['서울시·KT 통신 자료 기반 추정(서울 열린데이터 OA-14991)'], asOf: `${W.date}(평일)${H.date ? ` · ${H.date}(주말)` : ''} 하루 기준`, src: S };
      }
      if (a.topic === 'food') {
        const F = D.food || {}; if (!F.rest && !F.cafe) return { ok: false, why: 'nodata' };
        if (!code) return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '' } };
        for (const [k, nm] of [['rest', '음식점'], ['cafe', '카페·휴게음식점']]) {
          const o = ((F[k] || {}).o || {})[code] || {}, c = ((F[k] || {}).c || {})[code] || {}, ms = Object.keys(o).concat(Object.keys(c)).filter((x, i, A) => A.indexOf(x) === i).sort();
          if (!ms.length) continue; const l = ms.slice(-3), so = l.reduce((t, m) => t + (o[m] || 0), 0), sc = l.reduce((t, m) => t + (c[m] || 0), 0);
          /* 기간 이름은 실제 달 그대로(통계 모음 #605 — '최근 3개월'이라면서 두 달치이던 것) */
          const gnm = name || (E && E.ix && E.ix.sgg && E.ix.sgg[code] && E.ix.sgg[code].name) || a.region || code;
          nums.push({ k: `${gnm} ${nm} ${l.length === 1 ? ymKo(l[0]) : `${ymKo(l[0])}~${ymKo(l[l.length - 1])}(${l.length}개월)`}`, v: Object.keys(c).length ? `개업 ${so}곳 · 폐업 ${sc}곳` : `개업 ${so}곳 · 폐업은 자료 없음`, s: '' });
        }
        const miss = [['rest', '음식점'], ['cafe', '카페·휴게음식점']].filter(([k]) => !((F[k] || {}).o || {})[code]).map(x => x[1]);
        if (!nums.length) return { ok: false, why: 'nodata', value: { note: `${name || (E && E.sggName && E.sggName(String(code))) || "이 지역"} 음식점·카페 인허가 자료가 집예보에 없어요` } };
        /* 기준 줄은 실제 자료 달(12/26 운영 AI 시험: 자료는 2025년 11~12월인데 기준 줄이 '2026-12-25'(받은 날)이라 최신 자료처럼 보였음) */
        const fm = [].concat(...['rest', 'cafe'].map(k => Object.keys(((F[k] || {}).o || {})[code] || {}).concat(Object.keys(((F[k] || {}).c || {})[code] || {})))).filter(x => /^\d{6}$/.test(x)).sort();
        const fAs = fm.length ? `${ymKo(fm[0])}${fm[0] !== fm[fm.length - 1] ? `~${ymKo(fm[fm.length - 1])}` : ''} 인허가 기준${src.got ? ` · 집예보가 받은 날 ${src.got}` : ''}` : asOf;
        return { ok: true, value: { head: '음식점·카페 개업·폐업(인허가 기준)', nums, rows, missing: miss.length ? `${miss.join('·')} 자료는 집예보에 없어요` : undefined }, basis: ['행정안전부 지방행정 인허가(식품 일반음식점·휴게음식점)'].concat(miss.length ? [`${miss.join('·')} 자료 없음`] : []), asOf: fAs, src: S };
      }
      if (a.topic === 'shop') {   /* 상권 한 장 요약(아이디어 ⑥): 음식점·카페 개업·폐업 + 생활인구(서울 구) + 임대료·공실(자료 준비 중) */
        if (!code) return { ok: false, why: 'need', need: ['region'], value: { said: a.region || '', note: '시·군·구 이름을 알려 주세요' } };
        const sub = async t => { try { return await TOOLS.public_stats.run({ topic: t, code, region: a.region }, E); } catch (e) { return null; } };
        const cmR = async () => { try { return TOOLS.comm_market ? await TOOLS.comm_market.run({ code }, E) : null; } catch (e) { return null; } };
        const [fo, li, cm] = await Promise.all([sub('food'), sub('live'), cmR()]);
        const nmK = x => Object.assign({}, x, { k: String(x.k).replace(code, name || a.region || code) });
        /* 영업 중인 가게 수·업종(상가·건물 화면과 같은 값 — comm_market stores) */
        const st = cm && cm.ok && cm.value && cm.value.stores;
        if (st) nums.push({ k: `영업 중인 가게(${st.at})`, v: `${st.n.toLocaleString('ko-KR')}곳`, s: st.mix.slice(0, 4).map(x => `${x.type} ${x.n.toLocaleString('ko-KR')}곳`).join(' · ') });
        (fo && fo.ok ? fo.value.nums : []).forEach(x => nums.push(nmK(x)));
        (li && li.ok ? li.value.nums : []).slice(0, 2).forEach(x => nums.push(nmK(x)));
        rows.push(['임대료·공실률', 'comm_market 도구로 — 한국부동산원 상업용부동산 임대동향(분기, 상가·건물 화면과 같은 값)']);   // 도구 층 v2: 같은 턴 다른 도구와 '준비 중'·'23.8%'로 어긋나던 것(독립 검증 12/24 04:33 S14248-P10)
        if (!nums.length) return { ok: false, why: 'nodata', value: { head: '상권 한 장 요약', rows } };
        return { ok: true, value: { head: `${name || a.region || code} 상권 한 장 요약`, nums: nums.slice(0, 6), rows }, basis: (st ? ['소상공인시장진흥공단 상가(상권)정보(영업 중인 가게)'] : []).concat(['행정안전부 지방행정 인허가(음식점·카페)', '서울 생활인구(서울 자치구만)', '임대료·공실률: comm_market(한국부동산원 임대동향)']), asOf: [st && `가게 수 ${st.at}`, fo && fo.ok && `음식점·카페 ${fo.asOf}`, li && li.ok && `생활인구 ${li.asOf}`].filter(Boolean).join(' · ') || asOf, src: S };
      }
      return { ok: false, why: 'nomatch' };
    } };

  /* 규칙 상담 모듈 도구(대표 2026-12-10 10:41 ① '집예보가 확보한 모든 데이터와 계산 프로그램을 AI 비서에 연결', engine #239 · 47 문서 11장):
     내 비서 규칙 경로가 쓰는 모듈(시세·청약 공고·주제 상담·생활·역·조건 찾기·제도 안내·계산기·뉴스·금리)을 짧은 질문(q) 하나로 — assets/asst-rule-tools.js 가 같은 자료 창구로 실행.
     E.rules = make(자료 창구) 결과(또는 그것을 돌려주는 함수 — 화면은 guide.js toolEnv 로 처음 쓸 때 만듦) */
  const RULE_KINDS = { market_lookup: 'market', presale_notice: 'notice', consult_topic: 'topic', life_info: 'life', near_station: 'station', home_search: 'home', rule_info: 'info', calc_card: 'calc', news_rates: 'news' };
  const RTK = () => root.JDJ_RTOOLS || req('./asst-rule-tools.js');
  Object.keys(RULE_KINDS).forEach(n => {
    const k = RULE_KINDS[n], K = () => (RTK() && RTK().KINDS[k]) || [n, ''];   // 설명은 부를 때 읽음(화면에서 asst-rule-tools.js 가 늦게 실려도)
    TOOLS[n] = { get t() { return K()[0]; }, get d() { return `${K()[1]} q 에는 사용자가 말한 값(금액·면적·이름·지역)만 담은 짧은 한국어 한 문장을 넣어요 — 값을 지어 넣지 않아요.`; }, rule: k,
      args: { q: { type: 'q', req: 1 } },
      async run(a, E) {
        let R = E && E.rules; if (typeof R === 'function') R = await R();
        if (!R || typeof R.run !== 'function') return { ok: false, why: 'nodata' };
        return R.run(k, a.q);
      } };
  });

  /* 예산·통근 조건으로 단지 찾기(대표 12/15 실제 화면 — '전세 10억 서울 아파트' → '삼성역까지 대중교통 30분'에 '후보를 찾지 못했어요'): 로직은 assets/asst-budget-search.js(통근 어림은 assets/asst-transit.js) */
  TOOLS.budget_search = { t: '예산·통근·역 조건 집 찾기(아파트·오피스텔·빌라·원룸 전월세)', d: 'deal jeonse 전세·sale 매매·wolse 월세. 월세는 rent_max(월세 상한 만 원)·deposit_max(보증금 상한, 말 안 했으면 비움 — max 에 월세를 넣지 않기). 전세·매매는 max·min(만 원). kind apt·offi 오피스텔·villa 빌라·house 단독·다가구 원룸(오피스텔·빌라·원룸은 전월세만). region 시·도나 구, 역·생활권(강남역·여의도)은 station 에(도보 15분 안). commute_to 역·commute_max 분(말 안 했으면 assume 에 40분 가정). area 전용㎡. sort best·area·cheap·near·trades·value(매매 미래가치·투자 추천: 1년 흐름·거래·세대수·연식 통계 순). n 3·5·10·all. 실제 계약 값 — rows·fit·tips·ask 그대로. 갭투자: gap_max(갭 상한)·sort gap. N㎡ 이하·이상은 area_max·area_min.',
    args: { deal: { type: 'enum', opts: ['jeonse', 'sale', 'wolse'], req: 1 }, max: { type: 'money' }, region: { type: 'str', req: 1 }, min: { type: 'money' }, area: { type: 'int', min: 10, max: 300 }, area_min: { type: 'int', min: 1, max: 1000, dec: 2, desc: '전용 ㎡ N 이상(N 포함). 59~84㎡는 area_min 59 · area_max 84' }, area_over: { type: 'int', min: 1, max: 1000, dec: 2, desc: '전용 ㎡ N 초과(N 빼기)' }, area_max: { type: 'int', min: 1, max: 1000, dec: 2, desc: '전용 ㎡ N 이하(N 포함)' }, area_under: { type: 'int', min: 1, max: 1000, dec: 2, desc: '전용 ㎡ N 미만(N 빼기)' }, area_free: { type: 'enum', opts: ['y'], desc: '사용자가 말한 면적과 일부러 다르게(전체 면적·다른 면적) 찾을 때만 y' }, rent_max: { type: 'money' }, deposit_max: { type: 'money' }, kind: { type: 'enum', opts: ['apt', 'villa', 'offi', 'house'] }, station: { type: 'str' }, commute_to: { type: 'str' }, commute_max: { type: 'int', min: 5, max: 120 }, sort: { type: 'enum', opts: ['best', 'area', 'cheap', 'commute', 'near', 'trades', 'price', 'value', 'gap'] }, n: { type: 'enum', opts: ['3', '5', '10', 'all'] }, dong: { type: 'str', max: 12 }, jr_min: { type: 'int', min: 1, max: 100 }, jr_max: { type: 'int', min: 1, max: 100 }, gap_max: { type: 'money' } },
    async run(a, E) { const B = root.JDJ_BSEARCH || req('./asst-budget-search.js'); if (!B) return { ok: false, why: 'nodata' };
      if (a.area_over || a.area_under) { const AQ = root.JDJ_AREQ || req('./asst-req.js'); if (AQ) { const b = AQ.bounds(AQ.rangeOf(a)); a = Object.assign({}, a, { area_min: b.amin || undefined, area_max: b.amax || undefined }); delete a.area_over; delete a.area_under; } }   // 초과·미만 → 끝값만 빠지는 거르기 값(#934)
      /* 빌라·오피스텔·단독 매매는 같은 예산으로 실거래 예(nonres_rank — 가격대 가운데에 가까운 순)를 바로(5회차 m03-3 '연수구 단독 사 억 정도면 어디' — budget_search 가 아파트만이라 '자료 없음'으로 끝남) */
      if (a.deal === 'sale' && /^(villa|offi|house)$/.test(String(a.kind || '')) && TOOLS.nonres_rank && a.region) {
        /* 역·장소 근처(6회차 x04 '시립대 근처 오피스텔 1억 이하' — 서울 전체 거래 예로 답함): 그 근처 동(직선 1.5km)이 가장 많은 구의 그 동들로 */
        let rg0 = a.region, dg0 = '', nearSay = '';
        if (a.station && B.nearDongs) { const ND = await B.nearDongs(a.station, E).catch(() => null), ix0 = E && (E.ix || (E.ixP ? await E.ixP() : null));
          if (ND && ND.dongs.length) { const cnt = {}; ND.dongs.forEach(x => { cnt[x.code] = (cnt[x.code] || 0) + 1; }); const top = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0], g = ((ix0 && ix0.sgg) || {})[top];
            if (g) { rg0 = `${g.sido || ''} ${g.name}`.trim(); dg0 = ND.dongs.filter(x => x.code === top).slice(0, 8).map(x => x.dong).join(','); nearSay = `${ND.name} 직선 1.5km 안 동(${dg0.split(',').join('·')})`; } } }
        const mx = +a.max || 0, mn = +a.min || 0, r = await TOOLS.nonres_rank.run(Object.assign({ kind: a.kind, region: rg0, near: 'y', n: Math.min(10, +a.n || 5) }, dg0 ? { dong: dg0 } : typeof a.dong === 'string' && a.dong ? { dong: a.dong } : {}, mx ? { price_max: mx } : {}, mn ? { price_min: mn } : (mx ? { price_min: Math.round(mx * 0.8) } : {})), E).catch(() => null);
        if (r && r.ok) { r.value = Object.assign({}, r.value, { from_budget: `예산 ${mx ? '~' + won(mx) : ''} ${({ villa: '빌라', offi: '오피스텔', house: '단독·다가구' })[a.kind]} 매매${nearSay ? ' · ' + nearSay : a.station ? ` · '${a.station}' 위치를 찾지 못해 지역 전체` : ''} — 최근 실거래에서 예산 가까운 순(지금 매물이 아님)` }); return r; } }
      return B.run(a, E); } };

  /* 모든 자료 연결(대표 12/15 11:01 '집예보가 가지고 있는 모든 자료를 AI가 사용할 수 있게' · 11:13 '묻지 않은 것도 먼저'): 화면에만 쓰이던 공개 자료 → 도구. 로직은 assets/asst-data-tools.js(화면과 같은 함수·문구)
     자료 지도: tools/ai-data-coverage.json */
  const ADT = () => root.JDJ_ADATA || req('./asst-data-tools.js');
  TOOLS.future_value = { t: '미래가치 근거·집값 요인·예측 적중 기록', d: '단지의 앞날·"오를까·왜 비싼가·투자 가치" 질문에. danji(danji_find 결과)·area. 단지 근거(재건축 단계·신설역·학군·역세권·대장 단지·주변 공급 — 사실), 이 단지에 해당하는 집값 요인의 과거 성적, 예측 적중 기록을 돌려줘요. forecast.fv 가 null 이면 "단지별 예측은 검증 중이라 공개 전"이라고 말하고 오른다·내린다 단정 금지. 과거 성적은 "과거 평균"이라고 밝히세요.',
    args: { danji: { type: 'danji', req: 1 }, area: { type: 'int', min: 20, max: 300 } },
    async run(a, E) { const X = ADT(); return X ? X.futureValue(a, E) : { ok: false, why: 'nodata' }; } };
  TOOLS.supply_info = { t: '공급(입주 예정·신축 현장·LH 공고·대규모 공급지구·미분양)', d: '입주 물량·미분양 많은 구·공급·새 아파트·신축 짓는 곳·인허가·착공·준공·LH 공고(행복주택·국민임대·매입임대·공공분양 등 LH 임대 공고는 presale_notice 말고 이것) 질문, 전세·매매 상담의 주변 공급 확인에. region 구·시·군, 또는 시·도(서울·경기)면 구별 많은 순(rank), 또는 danji(단지 주변 신축 1km·공급지구). 청약홈 입주 예정 세대, 건축 인허가 신축 현장(분양가는 모름), 접수 중인 LH 공고, 공급 단계별 과거 평균. 결과에 없는 물량을 지어내지 말고 입주 예정은 청약홈 공고분이라 더 많을 수 있다고 함께 말하세요.',
    args: { region: { type: 'str' }, danji: { type: 'danji' }, code: { type: 'code' }, area: { type: 'int', min: 20, max: 300 } },
    async run(a, E) { if (!a.region && !a.danji && !a.code) return { ok: false, why: 'need', need: ['region'] }; const X = ADT(); return X ? X.supplyInfo(a, E) : { ok: false, why: 'nodata' }; } };
  TOOLS.danji_facility = { t: '단지 시설(주차·승강기·CCTV·전기차 충전·주민 시설)', d: '주차(세대당 대수)·승강기·CCTV·전기차 충전기·커뮤니티·어린이집 등 단지 시설 질문, 실거주 단지 비교에. danji(danji_find 결과). K-apt 에 관리사무소가 등록한 값 그대로 — 결과에 없는 시설은 "자료에 없음"이라고 말하세요.',
    args: { danji: { type: 'danji', req: 1 } },
    async run(a, E) { const X = ADT(); return X ? X.danjiFacility(a, E) : { ok: false, why: 'nodata' }; } };
  /* 지역 집값 흐름 — 대표 12/16 09:09 '강남권 아파트 가격이 많이 떨어지고 있어?'에 '알 수 없어요'(흐름 도구가 없었음) */
  const TRD = () => root.JDJ_TREND || (typeof require === 'function' ? (() => { try { return require('./asst-trend.js'); } catch (e) { return null; } })() : null);
  /* 지역 최근 청약 당첨 가점(대표 12/17 13:22 — '서울에서 청약 당첨되려면 몇 점'·'고양시 최근 청약 점수'에 단지 예시 없이 답함) — 로직 assets/asst-cy-scores.js */
  const CYS = () => root.JDJ_CYSCORES || (typeof require === 'function' ? (() => { try { return require('./asst-cy-scores.js'); } catch (e) { return null; } })() : null);
  TOOLS.cy_scores = { t: '지역 청약 당첨 가점(최저~최고, 단지 예시)', d: '"몇 점이면 당첨·커트라인·당첨선·최근 청약 점수·가점 몇 점에 됐나" 질문에 먼저. region 시·도나 시·군·구(말 안 했으면 assume 에 서울), band 0 60㎡ 이하·1 60~85㎡·2 85㎡ 초과, months 기간, danji 단지 이름. 청약홈 공식 해당지역 가점제 결과 — head·rows(단지별 최저~최고·평균·경쟁률)를 그대로 쓰고, 특별공급은 가점이 아니라 자격·추첨이라고 따로 설명, 끝에 가점이 몇 점인지 묻기. order low 가장 낮았던·high 가장 높았던·recent 최근(표 순서·제목에 기준이 나옴, 날짜는 모집공고일 그대로).',
    args: { region: { type: 'str' }, band: { type: 'enum', opts: ['0', '1', '2'] }, months: { type: 'int', min: 3, max: 36 }, danji: { type: 'str', max: 40 }, order: { type: 'enum', opts: ['low', 'high', 'recent'] } },
    async run(a, E) { const X = CYS(); return X ? X.run(Object.assign({}, a, { q: (E && (E.q || E.question || E.text)) || a.q || '' }), E) : { ok: false, why: 'nodata' }; } };
  /* 지역·동 최근 실거래(engine #333 — 실거래 도구화: '삼산동 아파트 최근 실거래 알려줘'에 AI 가 '확인하지 못했어요'라고 쓴 뒤 화면이 표를 붙이던 것 → AI 가 직접 부르는 도구). 표 만들기는 trade-list(검색 화면 trades/ 와 같은 자료) */
  /* 최근 거래 표·전월세 짝 통계는 공용 assets/asst-view.js(12/26 v2·v1 분리 — 도구가 v1 규칙 파일 assistant-hybrid.js 를 부르지 않게) */
  const HYM = () => root.JDJ_AVIEW || (typeof require === 'function' ? (() => { try { return require('./asst-view.js'); } catch (e) { return null; } })() : null);
  const SALE3_K = /^(villa|house|shop)$/;   // 지도 기간 공통 규칙(최근 3개월, 5건 미만이면 1년)을 따르는 종류
  const AREA_K = { apt: ['apt', 'rent'], offi: ['offi', 'orent'], villa: ['villa', 'vrent'], house: ['house', 'hrent'], shop: ['comm', ''], building: ['bldg', ''], presale: ['presale', ''], land: ['land', ''], factory: ['indu', ''] };   // 토지·공장·창고(3회차 qa0607·qa0208 — kind land·factory 가 목록 밖이라 why:args): 원자료 연도 파일(tx/land·tx/indu)
  /** 한 지역·면적대 원자료 줄 → 단지별 표(최근 1년, 거래 많은 순 8곳 · 같은 단지 = 동·지번·이름). 값은 신고된 거래 그대로, 평형은 건축물대장 공급면적이 확인된 것만 */
  function bandDanji(RW, label, one, py0, B) {   // py0: N평대의 N(수) 또는 { r: [부터, 까지], t: 이름 }(N평 하나)
    const pyR = py0 && py0.r ? py0.r : +py0 ? [+py0, +py0 + 9] : null, pyT = py0 && py0.r ? py0.t : `${py0}평대`;
    const rows = RW && Array.isArray(RW.rows) ? RW.rows.filter(r => r && r.name && r.amt > 0 && /^\d{8}$/.test(String(r.date))
      && (pyR && r.sup > 0 ? Math.round(r.sup / 3.305785) >= pyR[0] && Math.round(r.sup / 3.305785) <= pyR[1] : !B || ((!B.amin || +r.area >= B.amin) && (!B.amax || +r.area <= B.amax)))) : [];
    /* 위: '40평대'를 물었으면 공급면적이 확인된 거래는 그 평형으로 고르고(전용 84㎡라도 공급 132㎡면 40평형), 확인 안 된 거래만 전용면적 어림으로 고름 — 화면에 적는 평형(공급 131㎡ = 40평형, 164㎡ = 50평형)과 같은 반올림 기준 */
    if (rows.length < 2) return null;
    const last = [...(RW.all || rows)].reduce((m, r) => (String(r.date) > m ? String(r.date) : m), ''), fr = (d => { const x = new Date(Date.UTC(+d.slice(0, 4) - 1, +d.slice(4, 6) - 1, +d.slice(6, 8) + 1)); return x.toISOString().slice(0, 10).replace(/-/g, ''); })(last);
    const M = new Map(); rows.filter(r => r.date >= fr && r.date <= last).forEach(r => { const k = [r.dong, r.jibun || '', r.name, r.sup > 0 ? 1 : 0].join('|');   // 평형이 확인된 거래와 확인 안 된 거래는 따로(섞으면 '42평형' 줄에 다른 면적 값이 들어감 — #976)
      if (!M.has(k)) M.set(k, []); M.get(k).push(r); });
    if (new Set([...M.values()].map(v => v[0].name + v[0].dong + (v[0].jibun || ''))).size < 2) return null;
    const won = v => { const m = Math.round(v), e = Math.floor(m / 1e4), q = m % 1e4; return e && q ? `${e}억 ${q.toLocaleString('ko-KR')}만` : e ? `${e}억` : `${q.toLocaleString('ko-KR')}만`; }, dt = d => `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}`;
    const mid = a => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
    const rng = (a, u) => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? `${lo}${u}` : `${lo}~${hi}${u}`; };
    const L = [...M.values()].map(v => { const s = v.slice().sort((x, y) => (y.date > x.date ? 1 : y.date < x.date ? -1 : 0)), z = s[0], py = s.map(r => (r.sup > 0 ? Math.round(r.sup / 3.305785) : 0)).filter(Boolean);
      return { name: z.name, dong: z.dong, py: py.length ? rng(py, '평형') : '', ar: rng(s.map(r => Math.round(r.area)), '㎡'), z, n: s.length, med: mid(s.map(r => r.amt)) }; }).sort((x, y) => y.n - x.n || y.z.amt - x.z.amt);
    const top = L.slice(0, 8), per = `${dt(fr)}~${dt(last)}`;
    return { kind: 'apt', cap: `${RW.gu || ''}${one && RW.dong ? ' ' + RW.dong : ''} · 아파트 ${label} 단지별 최근 거래(${per} 계약)`.trim(), head: ['단지', '가장 최근 거래', '1년 거래 · 가운데값'],
      rows: top.map(x => [`${x.name}\n${one ? '' : x.dong + ' · '}${x.py || '전용 ' + x.ar + ' · 평형 확인 중'}`, `${won(x.z.amt)} 원\n${dt(x.z.date)}${x.z.floor ? ` · ${x.z.floor}층` : ''}${x.z.direct === 1 ? ' · 직거래' : ''}`, `${x.n}건\n${won(x.med)} 원`]),
      note: `${L.length > top.length ? `이 면적대가 거래된 단지·평형 ${L.length}줄 가운데 거래가 많은 ${top.length}줄이에요. ` : `이 면적대가 거래된 단지·평형 ${L.length}줄이에요. `}평형은 건축물대장 공급면적이 확인된 거래만 적었어요. '평형 확인 중'은 ${pyR ? `전용면적으로 어림해 넣은 거래라 ${pyT}${pyT.slice(-1) === '대' ? '가' : '이'} 아닐 수도 있어요` : '전용면적만 적은 거래예요'}.`,
      say: top.map(x => `${x.name}(${x.dong}, ${x.py || '전용 ' + x.ar + ' — 평형 확인 안 됨'}): 가장 최근 ${won(x.z.amt)} 원(${dt(x.z.date)}${x.z.direct === 1 ? ', 직거래' : ''}) · ${per} ${x.n}건 가운데값 ${won(x.med)} 원`) };
  }
  const cond0 = a => ['from', 'to', 'zone', 'land_min', 'land_max', 'ppy_min', 'ppy_max', 'share', 'jibun', 'name', 'price_min', 'price_max', 'floor_min', 'floor_max', 'built_min', 'built_max', 'direct', 'order', 'other'].some(k => a[k] != null);   // 달력 기간·자세한 조건 길(asst-view rangeRun)로 가는지
  TOOLS.area_trades = { t: '지역·동 최근 실거래(기간별 거래 수·중간값 + 최근 계약)', d: '"○○동·○○구 아파트 등 최근 실거래·거래 내역·요즘 얼마에 팔렸나·전월세 계약" 질문에. 달을 말한 기간·월별은 from·to. kind apt·offi·villa·house·shop·building·presale·land(jimok)·factory("공장 일반건물"도 factory · 창고 빼면 use 공장), deal sale(매매·기본)·rent(전월세 — 상가·건물·분양권 제외), region 시·군·구(세종은 세종), dong 동·읍·면(선택), months 고객이 말한 기간(개월 — 3년 36, 말하지 않았으면 비움). "○○구 아파트 최근 3년 거래"처럼 기간을 말한 실거래·건수·중간값 질문도 이 도구(months) — 거래량이 늘었나·줄었나 흐름만 물으면 trade_volume. 국토부 실거래(직거래 포함). 숫자는 결과 그대로(표는 화면이 붙임). 1년 전 비교는 value.yoy. 단지 하나면 danji_find → recent_trades.',
    args: { kind: { type: 'enum', opts: Object.keys(AREA_K), req: 1 }, deal: { type: 'enum', opts: ['sale', 'rent'] }, region: { type: 'str', req: 1, max: 40 }, dong: { type: 'str', max: 12 }, months: { type: 'int', min: 1, max: 120, clamp: 1 }, from: { type: 'when', desc: '달력 기간 시작 YYYY-MM(예 2026-01, "작년"은 그 해 1월~12월). 월별 표·거래 목록. "최근 N개월·N년"은 months' }, to: { type: 'when', desc: '끝 YYYY-MM(비우면 오늘)' }, name: { type: 'str', max: 40, desc: '단지·건물 하나의 이름' }, jibun: { type: 'str', max: 15, desc: '지번(예 316, 12-3)' }, price_min: { type: 'int', lite: 1, min: 1, max: 9999999, desc: '만 원 — 매매가(전월세는 보증금) 이상' }, price_max: { type: 'int', lite: 1, min: 0, max: 9999999, desc: '만 원 이하' }, rent_min: { type: 'int', lite: 1, min: 0, max: 99999, desc: '월세 만 원 이상' }, rent_max: { type: 'int', lite: 1, min: 0, max: 99999, desc: '월세 만 원 이하' }, floor_min: { type: 'int', lite: 1, min: -9, max: 200, desc: 'N층 이상(지하는 음수)' }, floor_max: { type: 'int', lite: 1, min: -9, max: 200 }, built_min: { type: 'int', lite: 1, min: 1900, max: 2100, desc: '준공 연도 이상("10년 이내"는 올해-10)' }, built_max: { type: 'int', lite: 1, min: 1900, max: 2100 }, hh_min: { type: 'int', lite: 1, min: 1, max: 20000, desc: '아파트 단지 세대수' }, hh_max: { type: 'int', lite: 1, min: 1, max: 20000 }, direct: { type: 'enum', opts: ['exclude', 'only'], desc: '직거래 빼기·만' }, order: { type: 'enum', opts: ['high', 'low'], desc: '비싼 순·싼 순' }, other: { type: 'str', max: 40, desc: '사용자가 말했지만 어느 칸에도 없는 조건(방향·학군·주차 등)을 그대로 — 버리지 말 것' }, lease: { type: 'enum', opts: ['jeonse', 'wolse'], desc: 'deal rent 에서 하나만 물었을 때' }, jimok: { type: 'enum', opts: ['대', '전', '답', '임야', '잡종지', '공장용지', '창고용지', '과수원'] }, use: { type: 'str', max: 12, desc: '건물 용도·종류(업무·근린생활·숙박·공장·창고·단독·다가구·분양권·입주권)' }, zone: { type: 'str', max: 12, desc: '용도지역(일반상업·제2종일반주거·준공업)' }, land_min: { type: 'int', lite: 1, min: 1, max: 1000000, desc: '대지 ㎡ 이상(대지지분은 빌라)' }, land_max: { type: 'int', lite: 1, min: 1, max: 1000000 }, ppy_min: { type: 'int', lite: 1, min: 1, max: 9999999, desc: '3.3㎡당 만 원 이상' }, ppy_max: { type: 'int', lite: 1, min: 1, max: 9999999 }, share: { type: 'enum', opts: ['exclude', 'only'], desc: '지분거래' }, renew: { type: 'enum', opts: ['new', 'renew'], desc: '전월세 신규·갱신' },
      area: { type: 'int', min: 5, max: 100000, dec: 2, desc: '전용 ㎡(59㎡대는 59). 두 면적은 따로 부르기' }, area_min: { type: 'int', min: 1, max: 100000, dec: 2, desc: 'N 이상(59~84㎡는 min 59 · max 84)' }, area_over: { type: 'int', lite: 1, min: 1, max: 100000, dec: 2, desc: 'N 초과' }, area_max: { type: 'int', lite: 1, min: 1, max: 100000, dec: 2, desc: 'N 이하' }, area_under: { type: 'int', lite: 1, min: 1, max: 100000, dec: 2, desc: 'N 미만' }, area_free: { type: 'enum', opts: ['y'], desc: '말한 면적과 일부러 다르게 찾을 때만' }, pyeong: { type: 'enum', opts: [10, 20, 30, 40, 50], desc: "아파트 'N평대'(공급 평형)를 말했을 때 그 N — 단지별 표에서 다른 평형 빼기(면적 칸도 함께)" }, py: { lean: 1, type: 'int', min: 5, max: 150, desc: "아파트 'N평·N평형'처럼 평수를 하나로 말했을 때 그 N(34평 → 34). 'N평대'는 pyeong" }, py_min: { lean: 1, type: 'int', min: 5, max: 150 }, py_max: { lean: 1, type: 'int', min: 5, max: 150 } },
    async run(a, E) {
      const H0 = HYM(), m = AREA_K[a.kind]; if (!H0 || !H0.tradesFor || !m) return { ok: false, why: 'nodata' };
      /* 면적 조건: area(전용 ㎡ — 그 면적대 55 이상 65 미만 등) 또는 area_min 이상 · area_over 초과 · area_max 이하 · area_under 미만(asst-req rangeOf 한 곳).
         그 면적 거래만으로 기간 표·대표값·건수·최근 계약 — 없으면 없다고(다른 면적 값을 대신 주지 않음) */
      const AQ = root.JDJ_AREQ || req('./asst-req.js'), AR1 = AQ && AQ.rangeOf ? AQ.rangeOf(a, AQ.kindOf('area_trades', a)) : null;
      /* 아파트 'N평대'(공급): 공급면적이 확인된 거래는 그 평형으로(전용 84㎡라도 공급 132㎡면 40평형), 확인 안 된 거래만 전용면적 어림으로 — 대표값·건수·표가 모두 같은 거래(#976) */
      const pyN = a.kind === 'apt' && Number.isInteger(+a.py) && +a.py >= 5 ? +a.py : 0, py10 = !pyN && a.kind === 'apt' && [10, 20, 30, 40, 50].indexOf(+a.pyeong) >= 0 ? +a.pyeong : 0, pyLo = a.kind === 'apt' ? +a.py_min || 0 : 0, pyHi = a.kind === 'apt' ? +a.py_max || 0 : 0, pyX = !pyN && !py10 && (pyLo || pyHi), pyR = pyN ? [pyN - 1, pyN + 1] : py10 ? [py10, py10 + 9] : pyX ? [pyLo || 1, pyHi || 999] : null, pyT = pyN ? `${pyN}평형` : pyX ? [pyLo ? `${pyLo}평 이상` : '', pyHi ? `${pyHi}평 이하` : ''].filter(Boolean).join(' ') : `${py10}평대`,   // 'N평' 하나 = 공급 평형 N 과 앞뒤 1평(같은 전용 84㎡도 단지마다 33~35평형) · 'N평대' = N~N+9평형
        AR0 = pyX && !AR1 ? (o => Object.assign(o, { label: `${pyT}(전용 ${[o.lo ? `${o.lo}㎡ 이상` : '', o.hi ? `${o.hi}㎡ 미만` : ''].filter(Boolean).join(' ')} 어림)` }))({ lo: pyLo ? Math.round(pyLo * 3.305785 * 0.75) : 0, hi: pyHi ? Math.round((pyHi + 1) * 3.305785 * 0.75) : 0, loEx: 0, hiEx: pyHi ? 1 : 0, approx: 1 }) : pyR && !AR1 && AQ && AQ.areaOf ? AQ.areaOf(pyT, 'apt') : AR1, PB = pyR && AR0 ? AQ.bounds(AR0) : null;
      const inPy = r => (r.sup > 0 ? Math.round(r.sup / 3.305785) >= pyR[0] && Math.round(r.sup / 3.305785) <= pyR[1] : (!PB.amin || +r.area >= PB.amin) && (!PB.amax || +r.area <= PB.amax));
      const alabel = PB ? (pyX ? `${pyT}(공급면적 기준)` : pyN ? `${pyR[0]}~${pyR[1]}평형(공급면적 기준)` : `${py10}평대(공급면적 기준)`) : AR0 ? AR0.label : '';
      if (AR0 && AR0.lo && AR0.hi && AR0.lo > AR0.hi) return { ok: false, why: 'args', value: { msg: '면적 아래 끝이 위 끝보다 커요 — area_min·area_max 를 확인해 다시 부르세요' } };
      let AB = PB ? { alabel, arange: AR0, pick: inPy } : AR0 ? Object.assign({ alabel, arange: AR0 }, (b => ({ amin: b.amin || undefined, amax: b.amax || undefined }))(AQ.bounds(AR0))) : null;
      /* 법정동 9곳 이상 묶음(장유 = 12곳): 거래 읽기(tradesFor)의 동 칸은 8곳까지라 그보다 많으면 줄마다 동 이름으로 고름(말없이 시 전체로 넓어지지 않게) */
      const DM = String(a.dong || '').split(',').length > 8 ? new Set(String(a.dong).split(',').map(x => x.trim())) : null, DMT = DM ? (a.place_name ? `${a.place_name}(법정동 ${DM.size}곳)` : `${[...DM].slice(0, 2).join('·')} 등 ${DM.size}개 동`) : '';
      if (DM) { const A0 = AB || {}; AB = Object.assign({}, A0, { amin: undefined, amax: undefined, pick: r => DM.has(r.dong) && (A0.pick ? A0.pick(r) : (!A0.amin || +r.area >= A0.amin) && (!A0.amax || +r.area <= A0.amax)) }); a = Object.assign({}, a, { dong: undefined }); }
      const H = AB ? Object.assign({}, H0, { tradesFor: (k0, q0, E0) => H0.tradesFor(k0, Object.assign({}, q0, AB), E0) }) : H0;   // 아래 모든 거래 조회(기간 고르기·동 0건 넓히기 포함)에 같은 면적 조건
      if (a.kind === 'house' && a.deal === 'rent' && !a.dong && !a._fan) { const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'), ex = G && G.extract && E ? G.extract(String(a.region || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null;
        if (ex && !ex.region && (ex.sido || ex.cityChoice)) { const fan = await houseSido(a, E); if (fan) return fan; } }   // 시·도만 말한 단독·다가구 월세 → 구·군별 가운데값 먼저(대표 12/26 '울산 다가구 월세 시세')
      const mo = Math.round(+a.months) >= 1 && Math.round(+a.months) <= 120 ? Math.round(+a.months) : 0;   // 고객이 말한 기간(개월) — 그 기간 줄을 맨 위에(대표 12/24 22:17)
      if (mo) a = Object.assign({}, a, { months: mo });
      const k = a.deal === 'rent' ? m[1] : m[0]; if (!k) return { ok: false, why: 'nomatch', value: { head: '이 종류는 전월세 실거래 공개 목록이 없어요 — nonres_rank(kind rent) 상권 임대료로' } };
      const sub = a.kind === 'land' && a.jimok ? a.jimok : a.kind === 'factory' && /^(공장|창고)$/.test(a.use || '') && !cond0(a) ? a.use : undefined;   // 공장·창고 건물 용도(P0 qa0408 '창고는 빼고' → use 공장 — 원자료 줄의 용도 칸)   // 토지 지목(대·전·답…) — 원자료 줄의 지목 칸으로 거름
      const cond = ['use', 'zone', 'land_min', 'land_max', 'ppy_min', 'ppy_max', 'share', 'renew', 'jibun', 'price_min', 'price_max', 'rent_min', 'rent_max', 'floor_min', 'floor_max', 'built_min', 'built_max', 'hh_min', 'hh_max', 'direct', 'order', 'name', 'other'].filter(x => a[x] != null && !(x === 'use' && sub === a.use && !a.from));
      if (!a.from && !a.to && cond.length) { const t0 = String((E && E.today) || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)), n0 = +a.months >= 1 ? Math.round(+a.months) : 12, d = new Date(Date.UTC(+t0.slice(0, 4), +t0.slice(5, 7) - 1 - n0, 1)), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(+t0.slice(8, 10), last)); a = Object.assign({}, a, { from: d.toISOString().slice(0, 10) }); }   // 조건이 있으면 기간을 말하지 않아도 최근 1년에서
      if (a.from && DM) { const R0 = await H0.rangeRun(Object.assign({}, ...cond.map(x => ({ [x]: a[x] })), { k, from: a.from, to: a.to, region: a.region, sub, AB, lease: a.lease || '' }), E); (R0 && R0.tradeTables || []).forEach(g => { if (g && g.cap) g.cap = String(g.cap).replace(/\s*·/, ` ${DMT} ·`); }); if (R0 && R0.value && R0.value.range && R0.value.range.scope) R0.value.range.scope += ' ' + DMT; return R0; }
      if (a.from) return H0.rangeRun(Object.assign({}, ...cond.map(x => ({ [x]: a[x] })), { k, from: a.from, to: a.to, region: a.region, dong: a.dong, sub, AB, lease: a.lease || '' }), E);   // 달력 기간(12/31) — 아래 '최근 N개월' 값과 섞지 않음
      if (a.to) return { ok: false, why: 'args', value: { msg: 'to 만으로는 부를 수 없어요 — from 도 넣으세요' } };
      const LO = H0.tradesLost ? await H0.tradesLost(k, { region: a.region, dong: a.dong, months: mo || 12 }, E).catch(() => ({ st: 'lost', miss: [], last: '' })) : { st: 'na', miss: [], last: '' };   // 먼저 받아 둠 — 아래 거래 조회가 같은 파일을 다시 씀
      let G0 = await H.tradesFor(k, { region: a.region, dong: a.dong, months: mo || undefined, sub }, E).catch(() => null), note = '';
      /* '이 동은 0건'은 그 기간 자료를 모두 읽었을 때만(공용 판정 trade-list coverage — #1035). 일부 해를 못 받았거나 판정할 수 없으면 확인하지 못했다고 함 */
      const dongSay = async (mm, per) => { const TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), X = await H0.tradesFor(k, { region: a.region, months: mm, sub, raw: 1 }, E).catch(() => null), all = X && X.all, last = String((all && all.tx && all.tx.last) || (all || []).map(r => r.date).sort().pop() || '').replace(/\D/g, ''), cv = TLC && TLC.coverage && TLC.periodFrom && /^\d{8}$/.test(last) ? TLC.coverage(all, TLC.periodFrom(last, mm), last) : null;
        return cv && cv.zero ? { ok: 1, t: `${a.dong}에는 ${per} 신고된 거래가 0건` } : { ok: 0, t: `${a.dong}에 ${per} 거래가 있는지는 확인하지 못했어요${cv && cv.say ? `(${cv.say})` : ''}. 거래가 없다는 뜻이 아니에요` }; };
      /* 그 동에 최근 신고된 거래가 없으면 시·군·구 전체로(12/23 매트릭스: '세종 나성동 빌라 최근 거래'가 '목록을 찾지 못했어요') — 동 거래가 없다고 밝힘 */
      if (G0 && G0.areaNone && DM && !alabel) return { ok: true, value: { n: 0, checked_all: false, head: `${a.region} ${DMT}에서는 이 기간 거래를 찾지 못했어요`, rows: [] }, basis: ['국토교통부 실거래 신고(해제 거래 제외)'] };
      if (G0 && G0.areaNone) return { ok: false, why: 'nomatch', value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''} ${alabel} 공개 실거래가 없어요(같은 곳 다른 면적 거래 ${G0.areaNone.other}건은 있어요)`, area_none: alabel, msg: `사용자가 말한 면적(${alabel}) 거래가 없어요 — 없다고 밝히고, 다른 면적 거래 값을 이 면적 값처럼 말하지 마세요. 면적을 넓혀 볼지 물어보세요` } };
      if ((!G0 || !G0.length) && a.dong) { G0 = await H.tradesFor(k, { region: a.region, months: mo || undefined, sub }, E).catch(() => null); if (G0 && G0.length) { const z = await dongSay(mo || 12, `최근 ${mo || 12}개월`); note = z.ok ? `${z.t}이라 ${a.region} 전체로 보여 드려요. ` : `${z.t}. 대신 ${a.region} 전체로 보여 드려요. `; } }
      if ((!G0 || !G0.length) && (LO.st === 'lost' || LO.miss.length)) return { ok: false, why: 'fail', value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''} 거래 자료를 지금 받지 못했어요. 거래가 없다는 뜻이 아니에요` } };
      if (!G0 || !G0.length) return { ok: false, why: 'nomatch', value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''} 공개 실거래 목록을 찾지 못했어요(시·군·구 하나로 알려 주세요)` } };
      if (LO.st === 'lost') note += `연도별 전체 거래 자료를 지금 받지 못해 요약 목록으로 센 값이에요 — 빠진 거래가 있을 수 있다고 밝히고, 0건이라고 단정하지 마세요. `;
      let rule3 = '';
      /* 지도와 같은 기간(지도 #822 12/26): 빌라·단독·다가구·상가 매매는 기간을 말하지 않으면 최근 3개월 거래가 5건부터 3개월, 아니면 최근 1년을 맨 위에 */
      /* 모든 종류·매매·전월세 공통(기간 SSOT — 4회차 사람 확인 d03-1·s042-1: 글은 3개월 값인데 표 첫 칸이 '최근 1개월'): 기간을 말하지 않으면 3개월(5건 이상) 아니면 1년을 맨 위에. SALE3_K 는 예전 범위 표시로만 */
      if (!mo) { const s0 = G0.find(g => g && Array.isArray(g.months)), i3 = s0 ? s0.months.indexOf(3) : -1, n3 = i3 >= 0 && s0.rows[i3] ? +String(s0.rows[i3][1] || '').replace(/,/g, '').replace(/건[\s\S]*$/, '') : NaN;
        const pick = Number.isFinite(n3) ? (n3 >= 5 ? 3 : 12) : 0;
        if (pick) { const G1 = await H.tradesFor(k, { region: a.region, dong: note ? undefined : a.dong, months: pick, sub }, E).catch(() => null); if (G1 && G1.length) { G0 = G1; a = Object.assign({}, a, { months: pick }); rule3 = pick === 3 ? '기간을 말하지 않아 지도와 같은 기준으로 최근 3개월(거래 5건 이상)을 맨 위에 두었어요 — 첫 문장 대표값도 이 줄로' : '최근 3개월 거래가 5건 미만이라 지도와 같은 기준으로 최근 1년을 맨 위에 두었어요 — 첫 문장 대표값도 이 줄로'; } } }
      /* 동 안 그 기간 거래가 0건이면 같은 기간 시·군·구 전체로(P0 qa0408 12/27 '용봉동 공장 일반건물 최근 3년' — 동 표는 있으나 0건이라 금액·면적 없이 끝나고 AI 가 building 으로 다시 부르던 것): 동이 0건이라고 밝히고 넓힌 값 */
      if (a.dong && !note) { const s1 = G0.find(g => g && Array.isArray(g.months)), n1 = s1 && s1.rows && s1.rows[0] ? +String(s1.rows[0][1] || '').replace(/,/g, '').replace(/건[\s\S]*$/, '') : NaN;
        if (n1 === 0) { const Gw = await H.tradesFor(k, { region: a.region, months: a.months || undefined, sub }, E).catch(() => null), sw = Gw && Gw.find(g => g && Array.isArray(g.months)), nw = sw && sw.rows && sw.rows[0] ? +String(sw.rows[0][1] || '').replace(/,/g, '').replace(/건[\s\S]*$/, '') : NaN;
          if (nw > 0) { const c0 = String(s1.rows[0][0] || '').replace(/\n/g, ' '); G0 = Gw; const z = await dongSay(a.months || 12, c0); note = z.ok ? `${z.t}이라 같은 기간 ${a.region} 전체로 보여 드려요(동 0건을 먼저 밝히고, 아래 값은 ${a.region} 전체 값이라고 쓰세요). ` : `${z.t}. 같은 기간 ${a.region} 전체로 보여 드려요(아래 값은 ${a.region} 전체 값이라고 쓰세요). `; } } }
      /* 물어본 기간에 못 받은 해가 걸리면 일부만 센 값이나 더 짧은 기간 값으로 대신하지 않음 */
      { const TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), end = LO.last || String(E.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/\D/g, ''), MT = m => (m % 12 ? m + '개월' : m / 12 + '년'), cut = m => LO.miss.filter(y => !/^\d{4}$/.test(y) || (y >= TLC.periodFrom(end, m).slice(0, 4) && y <= end.slice(0, 4)));
        if (LO.miss.length && TLC.periodFrom && cut(+a.months || 12).length) { const can = [1, 3, 6, 12].filter(m => m < (+a.months || 12) && !cut(m).length); return { ok: false, why: 'fail', value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''} 최근 ${MT(+a.months || 12)} 값은 ${cut(+a.months || 12).map(y => (/^\d{4}$/.test(y) ? y + '년' : y)).join('·')} 거래 자료를 지금 받지 못해 내지 않았어요. 거래가 없다는 뜻이 아니에요`, can: can.length ? `자료를 모두 받은 기간: 최근 ${can.map(MT).join('·')} — 그 값을 쓰려면 months 를 그 기간으로 다시 부르고, 기간을 줄였다고 밝히세요` : undefined } }; } }
      /* 'N평대·면적대 아파트 시세'(대표 12/29 21:56 '여기 근처에 아파트 40평대 시세' — 지역 중간값 한 줄뿐이라 성의 없던 답): 그 면적대로 최근 1년 거래된 단지마다 가장 최근 거래·건수·가운데값 표 */
      let djT = null;
      if (a.kind === 'apt' && a.deal !== 'rent' && AR0) { const RW = await (PB || DM ? H : H0).tradesFor(k, { region: a.region, dong: note ? undefined : a.dong, months: 12, raw: 1 }, E).catch(() => null); djT = bandDanji(RW, alabel, !!(a.dong && !note), pyN || pyX ? { r: pyR, t: pyT } : py10, AQ.bounds(AR0));
        if (djT) G0 = [G0[0], djT].concat(G0.slice(1)); }
      /* 'N평대'인데 공급면적이 확인되지 않아 전용면적으로 어림해 넣은 거래 수 — 맨 위 기간과 같은 날짜로 셈(매매·전월세 모두, 전월세는 신규·갱신 따로 — #976) */
      let pyU = null;
      if (PB) { const sT = G0.find(g => g && Array.isArray(g.months)), rd = c => { const m = /(\d{4}\.\d{2}\.\d{2})~((?:\d{4}\.)?\d{2}\.\d{2})/.exec(String(c || '')); return m ? [m[1], m[2].length === 5 ? m[1].slice(0, 5) + m[2] : m[2]].map(x => x.replace(/\./g, '')) : null; }, mx = Math.max(12, ...(sT ? sT.months : []));
        const RU = await H.tradesFor(k, { region: a.region, dong: /전체로 보여/.test(note) ? undefined : a.dong, months: mx, raw: 1 }, E).catch(() => null);
        if (sT && RU && Array.isArray(RU.rows)) { const cnt = (L, f) => L.filter(f || (() => true)).length, no = r => !(r.sup > 0);
          pyU = (sT.rows || []).map(row => { const d = rd(row[0]); if (!d) return null; const L = RU.rows.filter(r => String(r.date) >= d[0] && String(r.date) <= d[1]), nw = r => r.renew !== '갱신';
            return { per: String(row[0]).split('\n')[0], n: L.length, un: cnt(L, no), nw: cnt(L, nw), nwU: cnt(L, r => nw(r) && no(r)), rn: cnt(L, r => !nw(r)), rnU: cnt(L, r => !nw(r) && no(r)) }; }).filter(Boolean);
          const say = x => `${x.per} ${x.n}건 가운데 공급면적이 확인되지 않은 거래 ${x.un}건${a.deal === 'rent' ? `(신규 ${x.nw}건 중 ${x.nwU}건 · 갱신 ${x.rn}건 중 ${x.rnU}건)` : ''}`, x0 = pyU[0];
          if (x0 && x0.un) { const est = AR0.label.replace(/^.*\((전용 [^)]*)\)$/, '$1').replace(/ 어림$/, '');
            note += `${pyX ? `${pyT}은` : pyN ? `${pyN}평 안팎(${pyR[0]}~${pyR[1]}평형)은` : `${py10}평대는`} 건축물대장 공급면적으로 골랐어요. ${say(x0)}은 ${est}${/㎡$/.test(est) ? '로' : '으로'} 어림해 넣었어요(${pyN || pyX ? pyT + '이' : pyT + '가'} 아닐 수 있음 — 답에 밝히세요). `;
            sT.note = `${sT.note ? sT.note + ' ' : ''}${say(x0)}은 ${est}${/㎡$/.test(est) ? '로' : '으로'} 어림해 넣어 ${pyN || pyX ? pyT + '이' : pyT + '가'} 아닐 수 있어요.`; }
          pyU = pyU.some(x => x.un) ? pyU.map(say) : null; } }
      if (a.kind === 'factory' && sub) note += `건물 용도 '${sub}'만 센 값이에요(${sub === '공장' ? '창고' : '공장'} 뺌 — 표 이름의 '공장·창고'는 자료 묶음 이름). 일반 건물과 구분(집합 한 칸) 공장은 자료에 따로 표시가 없어 나누지 못했어요 — 구분을 빼 달라고 했으면 빼지 못했다고 밝히세요. `;
      if (DM) G0.forEach(g => { if (g && g.cap) { g.cap = String(g.cap).replace(/\s*·/, ` ${DMT} ·`); if (!alabel) g.cap = g.cap.replace(/\s+~\s+(?=기간별|최근|단지별)/, ' '); } });
      const txt = g => [g.cap || g.label || ''].concat((g.rows || []).slice(0, 6).map(r => (Array.isArray(r) ? r : [r]).map(x => String(x).replace(/\n/g, ' ')).join(' · ')), g.note ? [g.note] : []).filter(Boolean).join('\n');
      const st0 = G0.find(g => g && g.fold != null && Array.isArray(g.months)), per = st0 && st0.months.length ? st0.months.map(x => x % 12 ? x + '개월' : x / 12 + '년').join('·') : '';
      let yy = st0 && st0.yoy && st0.yoy.say ? st0.yoy.say : '';   // '1년 전과 비교' 질문에 쓸 값(표에는 없음)
      /* 새 구조: 모든 값을 '1년 전 → 최근' 한 순서로(거래가는 최근 먼저, 3.3㎡당은 1년 전 먼저라 AI 가 앞뒤를 바꿔 쓰던 것 — 1/2 송도동). 답 대조(asst-tables trendBad)도 이 값으로 */
      /* 1년 전 거래가 적어 비교값을 내지 않을 때: '없다'가 아니라 몇 건이 얼마였는지(봉명동 빌라 2건을 '1년 전 거래가 없다'고 하던 것) */
      if (!yy && st0 && E && E.lean && a.deal !== 'rent') { const TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), RY = await H.tradesFor(k, { region: a.region, dong: /전체로 보여/.test(note) ? undefined : a.dong, months: 24, sub, raw: 1 }, E).catch(() => null), LR = RY && Array.isArray(RY.rows) ? RY.rows : null, lastD = LR && RY.all ? String((RY.all.tx && RY.all.tx.last) || RY.all.map(r => r.date).sort().pop() || '').replace(/\D/g, '') : '';
        if (LR && /^\d{8}$/.test(lastD) && TLC && TLC.periodFrom) { const f12 = TLC.periodFrom(lastD, 12), f24 = TLC.periodFrom(lastD, 24), cv = TLC.coverage ? TLC.coverage(RY.all, f24, lastD) : null, N = LR.filter(r => r.date >= f12 && r.date <= lastD), O = LR.filter(r => r.date >= f24 && r.date < f12), dd = x => `${x.slice(0, 4)}.${x.slice(4, 6)}.${x.slice(6, 8)}`, ex = L => L.slice().sort((p, q) => (p.date < q.date ? 1 : -1)).slice(0, 3).map(r => `${dd(String(r.date))} ${won(r.amt)}`).join(', ');
          if (O.length || (cv && cv.zero)) yy = `거래가 적어 오름·내림을 비율로 내지 않았어요. 최근 1년 ${N.length}건${N.length ? `(${ex(N)})` : ''} · 그 앞 1년 ${O.length}건${O.length ? `(${ex(O)})` : ''} — 앞 해 거래가 ${O.length ? '있으니 없다고 쓰지 말고 이 값을 함께 쓰세요' : '0건이에요'}`; } }
      const yP = []; if (yy && st0.yoy && E && E.lean) { const Y = st0.yoy, dd = x => { const z = String(x).replace(/\D/g, ''); return `${z.slice(0, 4)}.${z.slice(4, 6)}.${z.slice(6, 8)}`; }; yP.push({ k: '거래가 가운데값', ago: won(Y.ago.med), now: won(Y.now.med), pct: Y.pct }); yy = `거래가 가운데값: 1년 전 같은 3개월(${dd(Y.ago.from)}~${dd(Y.ago.to)} ${Y.ago.n.toLocaleString('ko-KR')}건) ${won(Y.ago.med)} → 최근 3개월(${dd(Y.now.from)}~${dd(Y.now.to)} ${Y.now.n.toLocaleString('ko-KR')}건) ${won(Y.now.med)}(${Y.pct > 0 ? '+' : ''}${Y.pct}%). 여러 단지·면적을 합친 값이라 집값 변동률과는 달라요`; }
      /* 1년 전 비교에 3.3㎡당 값도(1/1 대조 송도동: 거래가 중간값은 +2.5%인데 3.3㎡당은 −3.5% — 팔린 면적이 달라서 방향이 갈림). 두 방향이 다르면 그렇다고 말하게 */
      if (yy && st0.yoy && E && E.lean && a.deal !== 'rent' && /^(apt|villa|offi)$/.test(a.kind)) { const Y0 = st0.yoy, dg = x => String(x || '').replace(/\D/g, ''), d1 = Y0.now && dg(Y0.now.from), d2 = Y0.now && dg(Y0.now.to), e1 = Y0.ago && dg(Y0.ago.from), e2 = Y0.ago && dg(Y0.ago.to), RY = d1 && d2 ? await H.tradesFor(k, { region: a.region, dong: /전체로 보여/.test(note) ? undefined : a.dong, months: 24, sub, raw: 1 }, E).catch(() => null) : null;
        if (RY && Array.isArray(RY.rows)) { const med = (x, y) => { const L = RY.rows.filter(r => String(r.date) >= x && String(r.date) <= y && +r.amt > 0 && +r.area > 0).map(r => r.amt / r.area * 400 / 121).sort((p, q) => p - q), n = L.length; return n >= 5 ? { n, v: n % 2 ? L[(n - 1) / 2] : (L[n / 2 - 1] + L[n / 2]) / 2 } : null; }, now = med(d1, d2), old = med(e1, e2);
          if (now && old) { const pc = Math.round((now.v / old.v - 1) * 1000) / 10, t0 = +st0.yoy.pct || +((/→ ([+-]?\d+(?:\.\d+)?)%/.exec(yy) || [])[1]) || 0; yP.push({ k: '전용 3.3㎡당 가운데값', ago: won(Math.round(old.v)), now: won(Math.round(now.v)), pct: pc }); yy += ` · 전용 3.3㎡당 가운데값: 1년 전 ${won(Math.round(old.v))} → 최근 ${won(Math.round(now.v))}(${pc > 0 ? '+' : ''}${pc}%)${t0 * pc < 0 ? ' — 거래가와 3.3㎡당의 방향이 달라요. 팔린 집의 면적이 달라진 영향이라 올랐다·내렸다로 단정하지 말고 두 값을 함께 쓰세요' : ''}`; } } }
      /* 기준 줄 = 맨 위 기간 줄과 같은 이름·날짜(공통 규칙 14-1-2 · P0 s041 12/27 — 표는 '최근 3개월 2026.08.24~11.23'인데 기준 줄은 다른 도구의 '최근 1년 2025.12.01~'로 한 답에 기간이 둘): '최근 3개월 2026.08.24~2026.11.23 계약' */
      const asOf1 = (() => { const c = st0 && st0.rows && st0.rows[0] ? String(st0.rows[0][0] || '') : '', m = /^(.+?)\n(\d{4}\.\d{2}\.\d{2})~((?:\d{4}\.)?\d{2}\.\d{2})/.exec(c); return m ? `${m[1].trim()} ${m[2]}~${m[3].length === 5 ? m[2].slice(0, 5) + m[3] : m[3]} 계약` : ''; })();
      return { ok: true, value: Object.assign({ head: note + (G0[0].cap || '최근 실거래'), rows: G0.map(txt) }, yP.length ? { yoy_pairs: yP } : {}, pyU ? { pyeong_unsure: pyU } : {}, djT ? { by_danji: djT.say, by_danji_use: '시세 질문이면 첫 문단에 이 지역 대표값(기간·건수), 그다음 단지별로 가장 최근 거래가 높은 곳·낮은 곳·거래가 많은 곳을 이 값 그대로 2~4곳 짚고, 같은 면적대인데 값이 다른 이유로 볼 수 있는 것(평형·3.3㎡당 값 차이)을 이 자료 안에서만 말하세요. 단지 표는 화면이 붙이니 표를 다시 쓰지 마세요. 끝에 관심 단지를 고르면 층별 최근 거래를 볼 수 있다고 제안하세요' } : {}, a.deal === 'rent' ? { rent_note: '전세·월세 대표값은 신규 계약 기준이에요 — 답에 "신규 계약 기준"을 밝히고, 갱신 포함 값(표의 참고 칸)은 "갱신 포함 ○○(참고)"로 따로 말하세요(두 값을 한 값처럼 잇지 않기)' } : {}, rule3 ? { period_rule: rule3 } : {}, yy ? { yoy: yy } : {}, per ? { periodOrder: `기간 표는 ${per} 순(화면은 첫 기간만 펼치고 나머지는 [다른 기간 보기]에 접어 둠, 아래에 기간 고르기 단추). 답 글에서도 이 순서로, 첫 기간 숫자를 먼저 말하고 다른 기간을 모두 늘어놓지 마세요. 기간을 고르는 질문은 화면 단추가 하니 글로 다시 묻지 마세요.` } : {}), tradeTables: G0, basis: ['국토교통부 실거래 신고(해제 거래 제외) — 집예보 검색 화면(trades/)과 같은 자료'], ...(asOf1 ? { asOf: asOf1 } : {}), src: [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }] };
    } };
  TOOLS.area_trades.args.show = { type: 'enum', opts: ['y', 'n'], desc: '확인용으로만 부르면 n(표 안 붙임)' };   // 어느 표를 붙일지 AI 가 고름(asst-tables · 12/28 #919)
  /* 단독·다가구 수익률 어림(대표 12/24 22:05) — assets/house-yield.js(화면과 같은 함수)
     자료: 원자료 전체 연도별 파일 tx/house·tx/hrent(검색 화면 trades/ 와 같은 공용 읽기 — 대표 12/24 23:37 '시군구 전체 검색을 최근 30건으로 제한한 이유') →
     못 받으면 house/{시군구}(ta 최근 2년 전부 · 옛 파일은 rt 30건 — 그때는 '목록 안에서는'으로만) · rent/d/{시군구} */
  async function houseTx(code, E) {
    const TL = (E.tlist ? await Promise.resolve(E.tlist()).catch(() => null) : null) || root.JDJ_TLIST || req('./trade-list.js');
    if (!TL || !TL.loadTx || !E.loadAux) return {};
    const getJ = p => Promise.resolve(E.loadAux(p)).catch(() => null), ok = L => L && L.tx && L.tx.years && L.tx.years.length && !(L.tx.fail || []).length ? L : null;   // 못 받은 해가 있으면 일부 거래를 전부처럼 세지 않음(요약 파일로)
    const [sI, rI] = await Promise.all([getJ('tx/house/' + code), getJ('tx/hrent/' + code)]);
    const y0 = I => I && I.to ? +String(I.to).slice(0, 4) : new Date().getFullYear();
    let sale = sI ? ok(await TL.loadTx('house', code, { idx: sI, getJ, getBin: E.getBin, from: (y0(sI) - 6) + '0101' }).catch(() => null)) : null;   // 최근 2년 + 이전 참고(4년 더)
    const rent = rI ? ok(await TL.loadTx('hrent', code, { idx: rI, getJ, getBin: E.getBin, from: (y0(rI) - 3) + '0101' }).catch(() => null)) : null;
    return { sale, rent, sIdx: sale ? sI : null, rIdx: rent ? rI : null, lost: [!sale && !(!sI && E.gone && E.gone('tx/house/' + code)) ? '매매' : '', !rent && !(!rI && E.gone && E.gone('tx/hrent/' + code)) ? '월세' : ''].filter(Boolean), more: sale && sI && sI.from && String(sI.from).slice(0, 4) < String(y0(sI) - 6) ? async () => ok(await TL.loadTx('house', code, { idx: sI, getJ, getBin: E.getBin }).catch(() => null)) : null };
  }
  /* 시·도만 말한 단독·다가구 월세(대표 12/26 '울산 다가구 월세 시세'가 구·군을 되묻기로 끝나던 것): 구·군이 8곳 이하면 구·군마다 같은 자료(area_trades 단독·다가구 전월세 최근 1년,
     region_lease 다가구 수익률)로 가운데값을 먼저 보여 주고, 어느 구·군을 더 볼지 묻기. 구·군이 많은 시·도(경기 등)는 그대로 되물음 */
  async function houseSido(a, E) {
    const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'); if (!G || !G.extract || !E) return null;
    const ex = G.extract(String(a.region || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }); if (!ex || ex.region) return null;
    /* 구가 여럿인 시(청주·수원·창원 등 — 12/27 운영 '청주 다가구 10억이면 월세'가 자료 없음으로 끝나던 것)도 구별로 */
    const cc = ex.cityChoice && Array.isArray(ex.cityChoice.districts) && ex.cityChoice.districts.length ? ex.cityChoice.districts : null; if (!cc && !ex.sido) return null;
    const list = cc ? (E.sggList || []).filter(g => cc.some(d => d.code === g.code)) : (E.sggList || []).filter(g => g.sido === ex.sido); if (list.length < 2 || list.length > 8) return null;
    const place = cc ? String(ex.cityChoice.name || '').replace(/시$/, '') + '시' : ex.sido;
    const lab = g => `${g.short || ex.sido} ${g.name}`.trim();
    const per = await Promise.all(list.map(async g => {
      const [t, y] = await Promise.all([TOOLS.area_trades.run({ kind: 'house', deal: 'rent', region: lab(g), _fan: 1 }, E).catch(() => null), houseLease({ kind: 'house', region: lab(g), price: a.price }, E).catch(() => null)]);
      const tg = t && t.ok && (t.tradeTables || []).find(x => x && x.sum), sm = tg ? tg.sum : null;
      /* 기간 이름(8회차 qb05-3 — 제목이 '최근 1년'으로 고정인데 값·날짜는 기간 공통 규칙의 최근 3개월): 표 맨 위 기간 줄 이름, 없으면 날짜 차이로 */
      let pl = tg && Array.isArray(tg.rows) && tg.rows[0] ? String(Array.isArray(tg.rows[0]) ? tg.rows[0][0] : tg.rows[0]).split('\n')[0].trim() : '';
      if (!/^최근\s/.test(pl) && sm && /^\d{8}$/.test(String(sm.from)) && /^\d{8}$/.test(String(sm.to))) { const dd = (Date.UTC(+String(sm.to).slice(0, 4), +String(sm.to).slice(4, 6) - 1, +String(sm.to).slice(6, 8)) - Date.UTC(+String(sm.from).slice(0, 4), +String(sm.from).slice(4, 6) - 1, +String(sm.from).slice(6, 8))) / 864e5; pl = dd <= 100 ? '최근 3개월' : dd <= 200 ? '최근 6개월' : '최근 1년'; }
      return { g, sm, pl: /^최근\s/.test(pl) ? pl : '', y: y && y.ok ? y.value : null };
    }));
    const ok = per.filter(x => x.sm && x.sm.wn > 0); if (!ok.length) return null;
    const d8 = v => v ? `${String(v).slice(0, 4)}.${String(v).slice(4, 6)}.${String(v).slice(6, 8)}` : '';
    const from = ok.map(x => x.sm.from).sort()[0], to = ok.map(x => x.sm.to).sort().pop();
    const pls = [...new Set(ok.map(x => x.pl).filter(Boolean))], same = pls.length === 1 && ok.every(x => x.pl === pls[0]), pname = same ? pls[0] : '최근 3개월(거래가 적은 곳은 최근 1년)';
    const span = x => `${x.pl ? x.pl + ' ' : ''}${d8(x.sm.from)}~${d8(x.sm.to)}`;
    const rows = ok.map(x => [same ? x.g.name : `${x.g.name}(${span(x)})`, `보증금 ${won(x.sm.wdep)} · 월 ${won(x.sm.wmon)}`, `${(+x.sm.wn).toLocaleString('ko-KR')}건`, x.sm.jmed ? `${won(x.sm.jmed)}(${x.sm.jn}건)` : '-', x.y && x.y.yld_med != null ? `연 ${x.y.yld_med}%` : '-',
      x.y && x.y.example ? `${won(x.y.example.monthly)}/월` : '-']);
    const head = `${place} 단독·다가구 월세 — 구·군별 ${pname}${same ? `(${d8(from)}~${d8(to)} 계약)` : '(구·군마다 기간은 줄에)'} 신규 계약 가운데값`;
    const nh = ['구·군', '월세 가운데값(보증금·월세)', '월세 계약 수', '전세 보증금 가운데값', '다가구 건물 총수익률 가운데값'].concat(+a.price > 0 ? [`${won(a.price)} 건물 월 임대수입 어림`] : []);
    return { ok: true, value: { head, rows: rows.map(r => `${r[0]} — 월세 ${r[1]} (${r[2]}) · 전세 ${r[3]} · 건물 총수익률 ${r[4]}${+a.price > 0 ? ` · ${r[5]}` : ''}`), by_gu: ok.map(x => ({ gu: x.g.name, wdep: x.sm.wdep, wmon: x.sm.wmon, wn: x.sm.wn, jmed: x.sm.jmed, yld_med: x.y ? x.y.yld_med : null })),
        next_ask: `구·군마다 차이가 있어요. 어느 구·군(동까지면 더 정확)을 더 자세히 볼까요? 방 크기(원룸·투룸)나 보증금 조건을 알려 주시면 더 맞춰 볼게요`,
        use: '표의 구·군별 가운데값을 먼저 보여 주고(되묻기로 끝내지 않기), 마지막에 next_ask 로 어느 구·군·조건을 볼지 물으세요. 월세는 방 한 칸 세입자 계약, 총수익률은 건물주 기준 — 두 값을 섞지 않기' },
      basis: [head, `월세·전세 = 국토교통부 단독·다가구 전월세 실거래 ${pname}(직거래 포함) 구·군별 신규 계약 가운데값(갱신 계약 제외)`, '총수익률 = 같은 자료의 다가구 매매·월세로 낸 구·군별 가운데값(region_lease kind house 와 같음)'],
      tbl: { cap: head, head: nh, rows: rows.map(r => +a.price > 0 ? r : r.slice(0, 5)) }, asOf: `${d8(to)} 계약분까지 국토교통부 단독·다가구 전월세 실거래(집예보 집계)`,
      src: [{ t: '국토교통부 단독/다가구 매매·전월세 실거래가', url: 'https://rt.molit.go.kr/' }] };
  }
  async function houseLease(a, E) {
    const Y = root.JDJ_HYIELD || req('./house-yield.js'), X = root.JDJ_ADATA || req('./asst-data-tools.js');
    if (!Y || !X || !E || !E.loadNR) return { ok: false, why: 'nodata' };
    const IX = E.ix || (E.ixP ? await E.ixP().catch(() => null) : null);
    const R = X.regionOf({ region: [a.region, a.dong].filter(Boolean).join(' ') }, E, IX);
    if (!R || !R.code) { const fan = await houseSido(a, E); if (fan) return fan; }
    if (!R || !R.code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구(동까지면 더 정확)의 단독·다가구인가요?', why: '이걸 여쭤보는 이유: 월세와 매매가는 동마다 크게 달라요' } };
    let dong = a.dong || R.dong || '';
    const [H, RD, T] = await Promise.all([E.loadNR('house', R.code).catch(() => null), E.loadNR('rent/d', R.code).catch(() => null), houseTx(R.code, E).catch(() => ({ lost: ['매매', '월세'] }))]), LS = T.lost || [];
    if (!H && !T.sale) return { ok: false, why: 'nodata', value: { head: `${R.name} 단독·다가구 공개 자료를 받지 못했어요` } };
    const hasDong = x => (H && H.e && H.e[x]) || (RD && Array.isArray(RD.units) && RD.units.some(u => u[0] === x)) || (T.sale && T.sale.some(r => r.dong === x));
    if (!dong) { const w = String(a.region || '').split(/\s+/).map(x => x.replace(/(에서|에|의)$/, '')).find(x => /(동|\d가|읍|면)$/.test(x) && hasDong(x)); if (w) dong = w; }   // '강남구 대치동'처럼 지역 글 안의 동
    const run = TX => Y.houseYield({ H, RD, TX, dong, ratio: a.ratio ? a.ratio / 100 : undefined, kind: '다가구', name: R.name });
    let r = run(T);
    if (r.recentNone && !r.old.length && T.more) { const all = await T.more(); if (all) r = run(Object.assign({}, T, { sale: all })); else LS.push('이전 매매'); }   // 최근 몇 해에 없으면 공개 자료 전체 기간에서 이전 거래 찾기
    if (LS.length && Array.isArray(r.notes)) r.notes.push(`단독·다가구 ${LS.join('·')} 전체 거래 자료를 지금 받지 못했어요. 거래가 없다는 뜻이 아니에요`);
    if (!r.ok) return { ok: false, why: LS.length ? 'fail' : 'nomatch', value: { head: LS.length ? `${r.where} 다가구 ${LS.join('·')} 거래 자료를 지금 받지 못했어요. 거래가 없다는 뜻이 아니에요` : `${r.where} 다가구 매매·월세 자료를 찾지 못했어요`, notes: r.notes } };
    const yTxt = x => x.gross != null ? `총수익률 ${x.gross}%${x.net != null ? `·실투자 ${x.net}%` : ''}` : x.why || '계산 못 함';
    const line = x => `${x.date} ${x.dong ? x.dong + ' ' : ''}${x.type} 연면적 ${x.floor ? x.floor + '㎡' : '미확인'}${x.land ? `·대지 ${x.land}㎡` : ''}${x.built ? `·${x.built}년 준공` : ''} 매매 ${x.price ? won(x.price) : '미확인'}${x.direct ? '(직거래)' : ''}${x.rentY != null ? ` → 연 월세 어림 ${won(x.rentY)} · 보증금 어림 ${won(x.dep)}` : ''} · ${yTxt(x)}`;
    const C = r.cover, per = `${C.span} 계약`, dKo = d => `${String(d).slice(0, 4)}년 ${+String(d).slice(4, 6)}월 ${+String(d).slice(6, 8)}일`;
    const head = r.yld != null ? `${r.where} 다가구 수익률 어림 — 총수익률 가운데값 연 ${r.yld}%${r.yldNet != null ? ` · 보증금을 뺀 실투자 기준 연 ${r.yldNet}%` : ''} (${per} 매매 ${r.n_sale}건 중 ${r.n_yield}건 계산)`
      : r.n_sale ? `${r.where} 다가구 매매 ${r.n_sale}건(${per}) — ${r.notes[0]}` : r.notes[0];
    const tblRows = (r.rows.length ? r.rows : r.old).slice(0, 12).map(x => [x.date, x.dong || '', x.floor ? `${x.floor}㎡` : '-', x.price ? won(x.price) : '-', x.rentY != null ? won(x.rentY) : '-', x.dep != null ? won(x.dep) : '-', x.gross != null ? x.gross + '%' : '-', x.net != null ? x.net + '%' : '-']);
    const srcTxt = r.src === 'tx' ? '원자료 전체' : r.src === 'ta' ? '최근 2년 전체 목록' : '최근 30건 목록(일부)';
    /* 예시 계산(전국 대화 시험 N-6#2 '10억짜리 다가구 월세 얼마 나와?' — 사례표만 보여 주던 것): price 를 주면 이 지역 단순 수익률 중간값으로 연·월 임대수입 어림 */
    const ex = +a.price > 0 && Number.isFinite(+r.yld) ? (() => { const P = +a.price, annual = Math.round(P * +r.yld / 100); return { price: P, rate_pct: +r.yld, annual, monthly: Math.round(annual / 12), net_rate_pct: Number.isFinite(+r.yldNet) ? +r.yldNet : undefined, formula: '매입가 × 이 지역 다가구 단순 총수익률 중간값 = 연 임대수입 어림, ÷ 12 = 월', note: '이 지역 매매 사례로 어림한 수익률 중간값을 곱한 예시예요 — 실제는 연면적·방 수·공실·관리비에 따라 달라요' }; })() : undefined;
    return { ok: true, value: { example: ex, head, rows: r.rows.slice(0, 12).map(line), more_rows: Math.max(0, r.rows.length - 12), old: r.old.slice(0, 5).map(line), yld_med: r.yld, yld_net_med: r.yldNet, n_sale: r.n_sale, n_yield: r.n_yield, n: r.n_sale, recent_none: r.recentNone,
        period: per, missing_months: C.miss, data_scope: srcTxt, rent: r.rent ? { ppm: r.rent.ppm, depm: Math.round(r.rent.depm * 10) / 10, n: r.rent.n, scope: r.rent.scope || R.name, from: r.rent.from || '', to: r.rent.to || '' } : null, notes: r.notes },
      assume: r.assume.slice(), basis: [head].concat(r.assume, r.notes.slice(0, 3)),
      tbl: tblRows.length ? { cap: `${r.where} 다가구 수익률 어림(${r.rows.length ? `${per} 매매 ${r.rows.length}건` : '이전 매매 참고'})`, head: ['계약일', '동', '연면적', '매매가', '연 월세 어림', '보증금 어림', '총수익률', '실투자 수익률'], rows: tblRows } : undefined,
      asOf: `${C.last && C.last.length >= 8 ? `매매 ${dKo(C.last)}${r.rent && r.rent.to && String(r.rent.to).length >= 8 && r.rent.to !== C.last ? `·월세 ${dKo(r.rent.to)}` : ''} ` : ''}계약분까지 국토교통부 단독·다가구 매매·전월세 실거래(${srcTxt}, 집예보 집계)`,
      src: [{ t: '국토교통부 단독/다가구 매매·전월세 실거래가', url: 'https://rt.molit.go.kr/' }] };
  }
  /* 지역 매매·전월세 짝(전세가율·수익률·전세가율 높은 곳) — engine #333 12/23 매트릭스: 오피스텔 수익률·빌라 전세 안전·'전세가율 높은 곳'이 지역 숫자 없이 일반론만 */
  TOOLS.region_lease = { t: '지역 전세가율·월세 수익률(아파트·빌라·오피스텔·단독·다가구)', d: '"○○ 오피스텔 수익률·빌라 전세 안전해?·전세가율·전세가율 높은 곳(동네·단지)" 질문에. kind apt·villa·offi, region 시·군·구, dong(선택), area 전용㎡(선택 — ±15%), mode stat(기본: 매매·전세·월세 중간값·전세가율·단순 수익률) · rank(전세가율 높은 동·단지 순위) · yield(임대수익률 높은 동·단지 순위 — 수익률 순위를 물으면 꼭 이것, rank 로 대신하지 않기). 최근 1년 국토교통부 매매·전월세 실거래 중간값 — 개별 집의 안전은 그 집 시세·선순위 빚·보증보험으로 따로 확인한다고 함께 말하세요. kind house = 단독·다가구 수익률 어림(동 월세 통계 × 연면적, ratio 임대 가능 비율 %). 단독·다가구 매입가를 말하고 월세·수익을 물으면 price(만 원) — 결과 example(연·월 임대수입 어림)을 예시로 그대로 쓰세요.',
    args: { kind: { type: 'enum', opts: ['apt', 'villa', 'offi', 'house'], req: 1 }, region: { type: 'str', req: 1, max: 40 }, dong: { type: 'str', max: 12 }, area: { type: 'int', min: 10, max: 300 }, mode: { type: 'enum', opts: ['stat', 'rank', 'yield'] }, ratio: { type: 'int', min: 50, max: 100 }, price: { type: 'money' } },
    async run(a, E) {
      if (a.kind === 'house') return houseLease(a, E);
      const H = HYM(); if (!H || !H.leaseStats) return { ok: false, why: 'nodata' };
      const r = await H.leaseStats(a.kind, a, E).catch(() => null);
      if (!r) return { ok: false, why: 'nomatch', value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''} 실거래 목록을 찾지 못했어요(시·군·구 하나로 알려 주세요)` } };
      if (r.empty) return { ok: true, value: { head: `${a.region}${a.dong ? ' ' + a.dong : ''}에서 최근 1년 매매·전월세가 함께 충분히 신고된 곳이 없어 계산하지 않았어요`, rows: [] }, basis: [r.basis] };
      const src = [{ t: '국토교통부 실거래가 공개시스템(매매·전월세)', url: 'https://rt.molit.go.kr/' }];
      if (r.by === 'yield') return { ok: true, value: { head: r.tbl.cap, rows: r.rows, sort_basis: r.tbl.sort_basis, use: '같은 건물 매매·월세 짝으로 계산한 단순 수익률(세금·관리비·공실 빼기 전)이에요 — 짝 수를 함께 말하고, 짝 3곳 미만은 참고라고 밝히세요. 전세가율 순위와 섞지 마세요' }, basis: [r.basis], src, tbl: r.tbl };
      if (r.mode === 'rank') return { ok: true, value: { head: r.tbl.cap, rows: r.list.map((x, i) => `${i + 1}. ${x.name} — 전세가율 ${x.ratio}% (매매 ${won(x.sale)} ${x.n}건 · 전세 ${won(x.jeonse)} ${x.jn}건)`), sort_basis: '전세가율 높은 순' }, basis: [r.basis], src, tbl: r.tbl };
      /* 통계값과 예시 계산을 나눔(독립 검증 5차 판정 M3-L20-2#16: 매매 2.7억·보증금 3천·월 90만을 보여 주고 결과는 짝 통계 5.8% — 보여 준 입력으로 계산하면 4.5%).
         예시 계산(입력·산식·결과)은 보여 준 중간값으로 이 도구가 직접 계산하고, 같은 건물 짝 통계(정의·짝 수·기간)는 따로 — 두 값은 다른 지표라고 밝힘 */
      const o = r.o, period = (String(r.basis || '').match(/최근\s*\d+\s*년[^·,)]*/) || ['최근 1년'])[0];
      const inv = o.sale != null && o.wmon != null ? o.sale - (o.wdep || 0) : null, ann = o.wmon != null ? o.wmon * 12 : null;
      const ex = inv > 0 && ann != null ? { sale: o.sale, deposit: o.wdep || 0, rent_month: o.wmon, annual: ann, invest: inv, net_yld: Math.round(ann / inv * 1000) / 10, gross_yld: Math.round(ann / o.sale * 1000) / 10, formula: '1년 월세 ÷ (매매 − 보증금) × 100', note: '지역 중간값끼리 묶은 예시 — 실제 한 건물의 계약이 아님' } : null;
      const stat = o.yld != null ? { yield: o.yld, def: '같은 건물에서 매매와 월세가 함께 신고된 건물별 단순 수익률의 중간값', pairs: o.yb, period: o.yldY === 3 ? '최근 3년' : period, thin: !!(o.yb != null && o.yb < 3) } : null;
      const cv = ex ? { title: `${r.where} 단순 수익률 예시 계산(지역 중간값으로)`, inputs: [{ label: '매매 중간값', value: won(ex.sale) }, { label: '월세 중간값', value: `보증금 ${won(ex.deposit)} · 월 ${won(ex.rent_month)}` }], result: { label: '예시 단순 수익률(연)', value: `${ex.net_yld}%`, note: ex.formula },
        rows: [{ label: '1년 월세', value: won(ex.annual) }, { label: '실투자(매매 − 보증금)', value: won(ex.invest) }, { label: '예시 단순 수익률', value: `${ex.net_yld}%`, note: '세금·관리비·공실·중개보수 빼기 전' }, { label: '참고: 총수익률(1년 월세 ÷ 매매)', value: `${ex.gross_yld}%` }].concat(stat ? [{ label: `다른 지표: 같은 건물 짝 통계(짝 ${stat.pairs}곳${stat.thin ? ' — 참고' : ''})`, value: `${stat.yield}%`, note: '건물별 수익률의 중간값 — 위 예시 계산과 다른 값일 수 있어요' }] : []) } : null;
      return { ok: true, value: Object.assign({ head: r.tbl.cap, rows: r.tbl.rows.map(x => x.filter(Boolean).join(' — ')), ratio: o.ratio, yield: o.yld, use: '숫자는 example(예시 계산)·stat(짝 통계) 칸 그대로 — 다시 계산하거나 서로 섞지 않기. 예시 계산의 입력을 말하면 결과는 example.net_yld' }, ex ? { example: ex } : {}, stat ? { stat } : {}, cv ? { calcView: cv } : {}), basis: [r.basis], src, tbl: r.tbl };
    } };
  /* 갈아타기 후보 추천(engine #333 처분 B3 — 화면이 AI 앞에서 답하던 asst-switch-recommend 를 AI 가 부르는 도구로) */
  const SWR = () => root.JDJ_SWITCH_RECOMMEND || (typeof require === 'function' ? (() => { try { return require('./asst-switch-recommend.js'); } catch (e) { return null; } })() : null);
  TOOLS.switch_recommend = { t: '갈아타기 후보 추천(팔고 옮길 집 예산 + 실거래 후보)', d: '"지금 집 팔고 어디로 갈아탈까·옮길 만한 곳 추천" 질문에. sale 판 값(만 원, 필수), cash 가진 현금, debt 남은 대출, tax 양도세(말한 값만), included y=말한 현금에 판 돈이 이미 들어 있음, region·area·commute_to(역)·commute_max(분)·cap(살 집 상한). 쓸 수 있는 돈 → 취득비용을 넣은 새 집 상한 → 아파트 실거래 후보. 갈아탈 때 부족액만 계산하려면 switch_funds.',
    args: { sale: { type: 'money', req: 1 }, cash: { type: 'money' }, debt: { type: 'money' }, tax: { type: 'money' }, included: { type: 'enum', opts: ['y', 'n'] }, cap: { type: 'money' }, region: { type: 'str', max: 40 }, area: { type: 'int', min: 20, max: 300 }, commute_to: { type: 'str', max: 30 }, commute_max: { type: 'int', min: 5, max: 120 } },
    async run(a, E) { const X = SWR(); return X && X.tool ? X.tool(a, E, { won, run: (c, E2) => run(c, E2) }) : { ok: false, why: 'nodata' }; } };
  /* 청약 진행·예정 공고 + 비교군(engine #333 처분 C · #489 · calc #544 — '대전 청약 예정인 곳·예상 커트라인'): 문장 해석 없이 AI 가 준 인자로 공고 자료 검색 — 로직 assets/asst-cy-notices.js */
  const CYN = () => root.JDJ_CYNOTICE || (typeof require === 'function' ? (() => { try { return require('./asst-cy-notices.js'); } catch (e) { return null; } })() : null);
  TOOLS.cy_notices = { t: '청약 진행·예정 공고(지역·단지)', d: '"○○ 청약 예정·분양 예정·지금 접수 중·곧 청약하는 곳·청약 일정" 질문에 먼저. region 시·도(약칭 대전·정식 대전광역시)나 시·군·구, name 단지 이름(선택), status upcoming 접수 전·접수 중·발표 전(기본)·open 접수 중만·all. 청약홈 모집공고 그대로 — 일정·주택형(전용·일반 세대·분양가)·단계. 예상 커트라인·당첨 가점을 물으면 이어서 cy_nearby(no)로 비교 단지 결과를 보여 주고, 표는 예정 단지 → 비교군 순서. 없으면 없다고(다른 지역 단지를 대신 쓰지 않기).',
    args: { region: { type: 'str', max: 40 }, name: { type: 'str', max: 60 }, status: { type: 'enum', opts: ['upcoming', 'open', 'all'] } },
    async run(a, E) { const X = CYN(); return X ? X.runNotices(a, E) : { ok: false, why: 'nodata' }; } };
  TOOLS.cy_nearby = { t: '청약 비교군 당첨 결과(예정 단지의 커트라인 가늠)', d: 'cy_notices 결과의 no(공고 번호)나 name, 또는 region·area(전용㎡)로. 같은 시·군·구(3곳 미만이면 시·도)·최근 3년·전용 ±15㎡·해당지역 1순위 가점제 지난 당첨 결과 — 단지별 모집공고일·전용·당첨 가점 최저·평균·최고·경쟁률. basis 의 비교 기준을 답에 그대로 적고, 예측이 아니라 지난 결과로 가늠한다고 말하세요.',
    args: { no: { type: 'str', max: 20 }, name: { type: 'str', max: 60 }, region: { type: 'str', max: 40 }, area: { type: 'int', min: 10, max: 300 } },
    async run(a, E) { const X = CYN(); return X ? X.runNearby(a, E) : { ok: false, why: 'nodata' }; } };
  /* 재개발·재건축 구역 순위(대표 12/17 14:20 '광주에서 3억으로 투자할 수 있는 재개발 매물 추천'에 '근거 없어요') — 로직 assets/asst-redev-pick.js */
  const RDP = () => root.JDJ_REDEVPICK || (typeof require === 'function' ? (() => { try { return require('./asst-redev-pick.js'); } catch (e) { return null; } })() : null);
  TOOLS.redev_pick = { t: '재개발·재건축 구역 추천(지역·예산 → 순위)', d: '"OO에서 N억으로 투자할 재개발·재건축 추천·매물·어디가 좋아·사업성 좋은 곳" 질문에 먼저. region 시·도나 시·군·구, budget 쓸 수 있는 돈(만 원), kind rb 아파트 재건축(단지 비교표: 단계·기존→계획 세대·평균 대지지분·계획 용적률·단지 아파트 실거래·대지지분 3.3㎡당)·rd 재개발(동네 빌라 실거래 진입가), n 3·5. 결과의 1순위·순위 기준·표를 그대로 쓰고(결론 단지 = 표 1순위), 자료 없는 칸은 없다고 한 번만. 분담금은 사용자가 단지를 고르면 redev_value 로. 예측 아님.',
    args: { region: { type: 'str', req: 1 }, budget: { type: 'money' }, kind: { type: 'enum', opts: ['rd', 'rb'] }, n: { type: 'int', min: 3, max: 6 } },
    async run(a, E) { const X = RDP(); return X ? X.run(a, E) : { ok: false, why: 'nodata' }; } };
  TOOLS.price_trend = { t: '지역 아파트 값 흐름(오르나·내리나)', d: '(면적·평형을 말한 시세는 이 도구가 아니라 area_trades) 집값이 오르나·내리나·떨어지나·하락·상승·조정·흐름·요즘 어때 질문에 먼저. region: 구·시·도 이름이나 강남권·강남3구·마용성·노도강·금관구, 여러 구는 쉼표로. 최근 30일 같은 단지·같은 평형 거래가 직전 3개월보다 얼마나 달라졌나(브리핑과 같은 값)·3.3㎡당 중간값 1년 전 대비·3년 최고 대비·거래량 변화·동별.',
    args: { region: { type: 'str', req: 1 } },
    async run(a, E) { const X = TRD(); return X ? X.run(a, E) : { ok: false, why: 'nodata' }; } };
  /* 재개발·재건축 구역(이름으로) — 대표 12/16 10:35·10:49 '한남뉴타운과 성수전략정비구역 중 어디가 투자 가치가 높아?'(redev_stage 는 단계 번호만 받아 구역 비교가 안 됐음) */
  TOOLS.redev_zone = { t: '재개발·재건축 구역 정보', d: '재개발·재건축·뉴타운·정비구역·구역 이름을 말하면 먼저(비교·투자 가치·언제 입주·진행 상황). zone: 구역 이름 그대로, 여럿은 쉼표로(예 "한남뉴타운, 성수전략정비구역"·"한남5구역, 성수2구역"·"은마"). 서울시 정비사업 추진현황의 현재 단계·단계 이력·기존→계획 가구 수·착공까지 남은 단계·과거 비슷한 구역 기준 착공 예상·가까운 신축·이주 주변 전세. 서울만.',
    args: { zone: { type: 'str', req: 1, max: 200 } },
    async run(a, E) { const X = ADT(); return X && X.redevZone ? X.redevZone(a, E) : { ok: false, why: 'nodata' }; } };
  /* 재건축·재개발 투자 가치 어림 — 대표 12/16 16:02 '현재 시세 + 추가 분담금 = 총투자금, 같은 구 신축급 시세로 완공 뒤 가치, 어느 쪽이 투자 가치가 더 있을지'(로직 asst-data-tools redevValue) */
  TOOLS.redev_value = { t: '재건축·재개발 투자 가치 어림(총투자금·분담금·완공 뒤 가치·차익)', d: '재건축·재개발 단지 비교·투자 가치·총투자금·분담금 질문에(redev_zone 다음 또는 바로). zones: 구역·단지 이름 1~4개 쉼표로(예 "은마, 잠실주공5단지"). 사용자가 말한 값만: price(매수가 만 원, 한 곳), prices("은마 31억, 잠실주공5 38억" 여러 곳), contrib/contribs(아는 분담금), land(대지지분 평), new_area(받을 전용㎡, 기본 84), cost(공사비 3.3㎡당 만 원). 현재 시세+분담금 어림(낮음·중간·높음)+취득세=총투자금, 같은 구 신축 시세로 완공 뒤 가치(지금 가격 기준), 예상 차익·완공 예상. 모두 추정 — 결과의 범위와 assume 을 함께 말하고 확정 수익처럼 말하지 않기.',
    args: { zones: { type: 'str', req: 1, max: 120 }, known: { type: 'enum', opts: ['y', 'n'] }, price: { type: 'money' }, price_said: { type: 'enum', opts: ['y', 'n'] }, prices: { type: 'str', max: 120 }, contrib: { type: 'money' }, contribs: { type: 'str', max: 120 }, land: { type: 'int', min: 1, max: 200, dec: 1 }, new_area: { type: 'int', min: 20, max: 300 }, cost: { type: 'int', min: 300, max: 3000 }, assume: { type: 'str', max: 160 } },
    async run(a, E) { const X = ADT(); return X && X.redevValue ? X.redevValue(a, E) : { ok: false, why: 'nodata' }; } };
  /* future_plans 덧붙임: 철도 단계별 과거 가격 변화(rail.json) · 단지 주변 개발사업(devproj.json) — 계획 자료에 없는 개발사업 이름(예 GBC·잠실 MICE)도 찾음 */
  { const FP = TOOLS.future_plans, run0 = FP.run;
    FP.d += ' projects(주변 개발사업)·history(과거 평균)는 과거 사례로만, historyNote 면 숫자 없이. 구·시 이름만이면 되묻지 말고 region 에 그 이름 → 지역 안 새 역·개발사업.';
    /* 지역(구·시·시·도) 이름만 — 12/16 실제 AI 시험 '강남구 주변 개발 호재 뭐 있어요'가 단지·역 기준이라 notfound 이던 것: region 이면 지역 안 철도 새 역·개발사업·공공주택지구·정비사업 목록(asst-data-tools regionPlans).
       place 에 '강남구'처럼 지역 이름만 넣어 계획을 못 찾았을 때도 같은 목록으로 */
    const REGX = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)?\s*([가-힣]{1,5}(특별자치시|특별자치도|특별시|광역시|시|군|구|도))?(\s*[가-힣]{1,4}구)?$/;
    const regionRun = async (rg, E) => { const X = ADT(); return X && X.regionPlans && E && E.loadAux ? X.regionPlans({ region: rg }, E) : { ok: false, why: 'nodata' }; };
    FP.run = async function (a, E) {
      if (a.region && !a.danji && !a.place) return regionRun(a.region, E);
      const r0 = await run1.call(this, a, E);
      if (r0 && !r0.ok && a.place && !a.danji && /^(notfound|maybe|unknown_plan|nodata)$/.test(r0.why || '') && REGX.test(String(a.place).trim()) && /\S/.test(String(a.place))) { const rr = await regionRun(String(a.place).trim(), E); if (rr && (rr.ok || rr.why === 'nodata')) return rr; }
      if (r0 && !r0.ok && a.region && !a.danji) { const rr = await regionRun(a.region, E); if (rr && rr.ok) return rr; }
      return r0;
    };
    const run1 = async function (a, E) {
      const r = await run0.call(this, a, E), X = ADT(); if (!X || !E || !E.loadAux) return r;
      let x = null; try { x = await X.planExtra(a, E, { rail: !!(r && r.ok && r.value && (r.value.plans || []).some(p => p.kind === '철도')), planNames: r && r.ok && r.value ? (r.value.plans || []).map(p => p.name) : [] }); } catch (e) { x = null; }
      if (!x || (!x.history.length && !x.historyNote && !x.projects.length)) return r;
      if (r && r.ok) { r.value.history = x.history; if (x.historyNote) r.value.historyNote = x.historyNote; r.value.projects = x.projects; r.basis = (r.basis || []).concat(x.basis).slice(0, 8); r.src = (r.src || []).concat(x.src).slice(0, 7); if (x.asOf) r.asOf = [r.asOf, x.asOf].filter(Boolean).join(' · '); if (x.history.length) r.assume = (r.assume || []).concat([X.SAY.past]); return r; }
      if (x.projects.length && r && /^(notfound|maybe|unknown_plan|nodata)$/.test(r.why || '')) return { ok: true, value: { target: a.place || (a.danji && a.danji.apt) || '', found: 0, plans: [], alts: [], projects: x.projects, history: [] }, basis: x.basis, asOf: x.asOf, assume: ['개발사업 일정은 목표일 뿐이고 바뀔 수 있어요'], src: x.src };
      return r;
    }; }

  /* 도구 층 v2(engine #333 · 대표 12/24 08:49 — 화면 계산기와 같은 핵심 함수를 AI 가 직접 고르게): 정의는 assets/asst-tool-*.js, 여기는 등록만 */
  [['JDJ_XTAX', './asst-tool-tax.js'], ['JDJ_XCOST', './asst-tool-costs.js'], ['JDJ_XSOLVE', './asst-tool-solve.js'], ['JDJ_XCY', './asst-tool-cy.js'], ['JDJ_XMKT', './asst-tool-market.js'], ['JDJ_XSW', './asst-tool-switch.js'], ['JDJ_XTAX2', './asst-tool-tax2.js'], ['JDJ_XBLD', './asst-tool-bld.js'], ['JDJ_XSCH', './asst-tool-school.js'], ['JDJ_XCHK', './asst-tool-check.js'], ['JDJ_XLOT', './asst-lot.js'], ['JDJ_XBUILD', './asst-tool-build.js'], ['JDJ_XCOMM', './asst-tool-comm.js'], ['JDJ_XCLOAN', './asst-tool-commloan.js'], ['JDJ_XJEONSE', './asst-tool-jeonse.js']].forEach(([g, p]) => { const M = root[g] || req(p); if (M && M.DEFS) Object.keys(M.DEFS).forEach(n => { if (!TOOLS[n]) TOOLS[n] = M.DEFS[n]; }); });
  const NAMES = Object.keys(TOOLS);

  /* ---------- 확인 ---------- */
  /** 인자 모양 맞추기(도구 층 v2): 예/아니요 칸에 true·false·'yes'·'예'가 와도 y/n 으로(운영 trace — 모양이 어긋나면 인자가 통째로 버려져 계산 조건이 바뀌던 것) ·
      취득세 kind 의 house(단독·다가구 통칭) → dandok · 숫자 칸은 바꾸지 않음(글자 '0'·금액 0 거절은 #367 그대로). 그 밖에는 그대로(모르면 argOk 가 거부) */
  const YN = { y: 'y', yes: 'y', true: 'y', '예': 'y', '네': 'y', n: 'n', no: 'n', false: 'n', '아니요': 'n', '아니오': 'n' };
  function normArg(spec, v) {
    if (spec.type === 'enum' && spec.opts) {
      if (spec.opts.indexOf(v) >= 0) return v;
      const t = String(v).trim().toLowerCase();
      if (spec.opts.indexOf('y') >= 0 && YN[t]) return YN[t];
      if (t === 'house' && spec.opts.indexOf('house') < 0 && spec.opts.indexOf('dandok') >= 0) return 'dandok';
      if (spec.opts.indexOf(t) >= 0) return t;
      if (spec.soft && !spec.req) return undefined;   // 거르기 칸(soft)에 목록 밖 값(3회차 qa0106 comm_market type 'building')은 버리고 나머지로 계산 — 결과의 기준에 실제 거른 값이 나옴
      return v;
    }
    /* 범위 밖 정수(3회차 qa0607 trade_volume months 36 → why:args 로 도구가 통째로 실패): clamp 칸만 범위 끝으로 — 결과에 실제 쓴 값이 그대로 나옴 */
    if (spec.type === 'int' && spec.clamp && typeof v === 'number' && isFinite(v)) { const r = Math.round(v); return Math.max(spec.min == null ? 0 : spec.min, Math.min(spec.max == null ? 999 : spec.max, r)); }
    return v;
  }
  /** 인자 하나 확인 → true/false */
  function argOk(spec, v) { const f = T_[spec.type]; return !!f && f(v, spec); }
  /** 도구 부르기 하나 확인: 목록 밖·필수 인자 없음·모양 틀림 → {ok:false, why} · 모르는 인자 이름은 버림 */
  function checkCall(c) {
    if (!c || typeof c !== 'object' || typeof c.tool !== 'string') return { ok: false, why: 'shape' };
    const T = TOOLS[c.tool]; if (!T || !Object.prototype.hasOwnProperty.call(TOOLS, c.tool)) return { ok: false, why: 'tool', tool: String(c.tool).slice(0, 40) };
    const args = {}, bad = [];
    const adj = [];   // 범위 끝으로 맞춘 칸(clamp)·버린 칸(soft) — 결과에 밝힘(메인 12/27 '말없이 기간을 바꾸면 안 돼요')
    for (const [k, v0] of Object.entries(c.args || {})) { if (!T.args[k]) continue; if (v0 == null) continue; const v = normArg(T.args[k], v0); if (v === undefined) { if (T.args[k].soft) adj.push({ k, from: v0, to: null }); continue; } if (v !== v0 && T.args[k].type === 'int' && T.args[k].clamp && typeof v0 === 'number') adj.push({ k, from: v0, to: v }); if (argOk(T.args[k], v)) args[k] = v; else bad.push(k); }
    const miss = Object.keys(T.args).filter(k => T.args[k].req && args[k] == null);
    if (bad.length || miss.length) return { ok: false, why: 'args', bad, miss, tool: c.tool };
    return { ok: true, call: { id: String(c.id || c.tool).slice(0, 20), tool: c.tool, args }, adj };
  }
  /** dong 칸에 법정동 여러 개(쉼표)를 받는 도구 */
  const MANY_DONG = { area_trades: 1, oneroom_rent: 1, nonres_rank: 1 };   // 8곳 넘게도 받는 도구
  const MULTI_DONG = { area_trades: 1, region_lease: 1, nonres_rank: 1, price_check: 1, oneroom_rent: 1, comm_price: 1 };
  /** 법정동 사전(assets/bjd.json)에서 그 시·군·구의 동 목록 */
  const bjOf = (c, E) => { const BJ = (E && E.BJD) || root.JDJ_BJD || req('./bjd.json'); return BJ && BJ.d ? (Array.isArray(BJ.d) ? ((BJ.d.find(x => String(x[0]) === String(c)) || [])[1] || []) : (BJ.d[c] || [])) : []; };
  const codesOf = (a, E) => { if (/^\d{5}$/.test(String(a.code || ''))) return [String(a.code)]; const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'); if (!a.region || !G || !G.extract) return []; let x = null; try { x = G.extract(String(a.region), { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }); } catch (e) { x = null; } return x && x.region && x.region.code ? [String(x.region.code)] : x && x.cityChoice && Array.isArray(x.cityChoice.districts) && !x.cityChoice.amb ? x.cityChoice.districts.map(d => String(d.code)) : []; };
  /** 새 구조(E.lean): 동 이름이 그 시·군·구의 법정동이 아니면 조회하지 않음 — 없는 이름으로 걸러 나온 0건을 '거래가 없다'고 말하던 것(김해 '장유' 원룸 0건) */
  function dongCheck(name, a, E) {
    const sp = (TOOLS[name] || {}).args || {}; if (!(E && E.lean) || !sp.dong || !a || !a.dong || a.near) return null; const C = codesOf(a, E); if (!C.length) return null;
    const bj = [].concat(...C.map(c => bjOf(c, E))); if (!bj.length) return null; const fix = [], miss = [];
    String(a.dong).split(',').map(x => x.trim()).filter(Boolean).forEach(d0 => { const d = d0.replace(/\s+/g, ''), m = bj.indexOf(d) >= 0 ? d : bj.some(x => x.indexOf(d) === 0 && /^\d/.test(x.slice(d.length))) || bj.some(x => d.indexOf(x) === 0) ? d0 : bj.find(x => x.replace(/[동읍면]$/, '') === d) || ''; if (m) fix.push(m); else miss.push(d0); });
    if (miss.length) return { stop: { ok: false, why: 'dong_unknown', value: { msg: `'${miss.join('·')}'은(는) ${a.region || '이 지역'}의 법정동 이름에서 찾지 못했어요 — 거래가 없다는 뜻이 아니에요. 0건이라고 쓰지 말고, 어느 동인지 짧게 묻거나 시·군·구 전체로 보고 그렇게 밝히세요` } } };
    const dong = fix.join(','); return dong !== a.dong ? { args: Object.assign({}, a, { dong }) } : null; }
  /** 생활권·신도시 이름(guide-core PLACE_ALIAS — '상무지구'·'판교'·'위례')을 법정동으로(대표 12/26 '광주 상무지구 상가 시세' 0건 — 실거래 신고는 법정동 기준).
      region·dong 에 생활권 이름이 있으면: 한 시·군·구·한 동이면 그 법정동으로 바꿔 조회하고 결과에 place_note · 여러 곳에 걸치면 후보를 보여 주고 물음(need dong).
      → null(해당 없음) · { args, note } · { ask } */
  function placeFix(name, a, E) {
    const sp = (TOOLS[name] || {}).args || {}; if (!sp.region || !a || (!a.region && !a.dong)) return null;
    const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'); if (!G || !G.placeOf) return null;
    const P = G.placeOf([a.region, a.dong].filter(Boolean).join(' ')); if (!P) return null;
    const sl = (E && E.sggList) || [], sd = (E && E.sidoList) || [];
    let opts = P.opts.map(o => { const g = sl.find(x => x.code === o.code); return g ? { code: g.code, name: g.name, sido: g.sido, short: g.short || '', dongs: o.dongs } : null; }).filter(Boolean);
    if (!opts.length) return null;
    const lab = o => String(o.name).indexOf(' ') > 0 ? `${o.short} ${o.name}`.trim() : `${o.short || o.sido} ${o.name}`.trim();
    const dn = a.dong ? String(a.dong).replace(/\s+/g, '') : '';
    let pick = dn ? opts.find(o => o.dongs.indexOf(dn) >= 0) : null;
    /* 옛 구 이름(인천 중구·서구) + 동: 그 동이 있는 새 구로(법정동 자료 assets/bjd.json) — '인천 중구 운서동' → 영종구 */
    if (!pick && P.old && dn && opts.length > 1) { const BJ = (E && E.BJD) || root.JDJ_BJD || req('./bjd.json'); const o = BJ && BJ.d ? opts.find(x => (BJ.d[x.code] || []).indexOf(dn) >= 0) : null; if (o) opts = [o]; }
    if (!pick && opts.length > 1 && a.region && G.extract) { const ex = G.extract(String(a.region), { sgg: sl, sido: sd }), o = ex && ex.region && opts.find(x => x.code === ex.region.code); if (o) opts = [o]; }
    const A = Object.assign({}, a), where = o => `${lab(o)}${o.dongs.length ? ' ' + o.dongs.join('·') : ' 전체'}`;
    const note = o => P.old ? `'${P.w}'는 2026년 7월 행정구역 개편으로 ${lab(o)}가 됐어요 — ${lab(o)} 거래로 봤어요. 근거: ${P.src}` : `'${P.w}'는 법정동 이름이 아니라 생활권 이름이라 ${where(o)} 거래로 봤어요${P.wide ? `(${P.wide})` : ''} — 근거: ${P.src}`;
    if (pick) { A.region = lab(pick); A.dong = dn; return { args: A, note: `'${P.w}' 안 ${lab(pick)} ${dn} 거래로 봤어요 — 근거: ${P.src}` }; }
    if (opts.length === 1 && (opts[0].dongs.length <= 1 || !sp.dong)) {
      const o = opts[0], keepD = !o.dongs.length && dn && !G.placeOf(dn); A.region = lab(o); if (sp.dong) { if (o.dongs.length === 1) A.dong = o.dongs[0]; else if (!keepD) delete A.dong; } else delete A.dong;
      return { args: A, note: o.dongs.length > 1 ? `'${P.w}'는 ${lab(o)} ${o.dongs.join('·')} 일대예요 — 이 자료는 동별로 나누지 않아 ${lab(o)} 전체 값이에요. 근거: ${P.src}` : note(o) };
    }
    /* 새 구조(E.lean): 한 시·군·구 안의 확인된 법정동 묶음이면 되묻지 않고 합쳐 조회하고 범위를 밝힘('수원 광교' → 이의동·원천동·하동. 도구가 여러 동을 받을 때만) */
    if (E && E.lean && opts.length === 1 && !dn.replace(P.w, '') && (MULTI_DONG[name] || sp.dongs)) { const o = opts[0]; A.region = lab(o); if (sp.dongs) { A.dongs = o.dongs.join(','); delete A.dong; } else A.dong = o.dongs.join(','); return { args: A, note: `'${P.w}'는 생활권 이름이라 ${where(o)} 거래를 합쳐 봤어요 — 근거: ${P.src}` }; }
    const options = opts.length > 1 ? opts.map(where) : opts[0].dongs.map(d => `${lab(opts[0])} ${d}`).concat([`${lab(opts[0])} 전체`]);
    const t = `${P.w}는 법정동 이름이 아니라 ${opts.length > 1 ? `${opts.length}개 시·군·구` : `${lab(opts[0])} ${opts[0].dongs.length}개 동`}에 걸친 생활권이에요. 어느 곳으로 볼까요? (${options.join(' / ')})`;
    return { ask: { ok: false, why: 'need', need: ['dong'], value: { place: P.w, options, src: P.src, msg: '후보를 그대로 보여 주고 고르게 하세요. 고르면 region 에 시·군·구, dong 에 그 법정동(전체면 dong 없이 시·군·구)을 넣어 다시 부르세요' },
      ask: { key: 'dong', t, why: '이걸 여쭤보는 이유: 실거래 신고는 법정동 기준이라, 생활권 이름만으로는 어느 동 거래인지 정할 수 없어요', opts: options } } };
  }
  /** 행정동 → 법정동(공개 data/region/hmap.json — 행정안전부 건물DB, engine #550): '인동'·'인동동'처럼 법정동이 아닌 행정동 이름이면 그 법정동들을 합쳐 조회(어떤 동을 묶었는지 밝힘).
      파일이 없으면 null(지금처럼). 형식 {v, at, src, full, g:{시군구5:{행정동명:[법정동…]}}} — 법정동은 건물 많은 순 */
  const HMAPC = typeof WeakMap === 'function' ? new WeakMap() : null;   // 자료 창구(loadAux)마다 한 번만 받음
  async function hmapFix(name, a, E) {
    const sp = (TOOLS[name] || {}).args || {}; if (!sp.region || !a || !E || !E.loadAux) return null;
    if (!a.dong) { const ws = String(a.region || '').trim().split(/\s+/); if (ws.length < 2 || !/[가-힣]{1,8}$/.test(ws[ws.length - 1]) || /(시|군|구|도)$/.test(ws[ws.length - 1])) return null; a = Object.assign({}, a, { region: ws.slice(0, -1).join(' '), dong: ws[ws.length - 1] }); }   // '구미 인동'처럼 지역 글 끝에 붙은 동네 이름
    let C0 = HMAPC && HMAPC.get(E.loadAux); if (!C0 || Date.now() - C0.at > 6 * 36e5) { C0 = { at: Date.now(), v: await Promise.resolve(E.loadAux('region/hmap')).catch(() => null) || false }; if (HMAPC) HMAPC.set(E.loadAux, C0); }
    const HMAP = C0.v; if (!HMAP || !HMAP.g) return null;
    const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'), sl = (E && E.sggList) || [], sd = (E && E.sidoList) || [];
    let codes = /^\d{5}$/.test(String(a.code || '')) ? [String(a.code)] : [];
    if (!codes.length && a.region && G && G.extract) { const ex = G.extract(String(a.region), { sgg: sl, sido: sd }); if (ex && ex.region && ex.region.code) codes = [String(ex.region.code)]; else if (ex && ex.cityChoice && Array.isArray(ex.cityChoice.districts) && !ex.cityChoice.amb) codes = ex.cityChoice.districts.map(d => String(d.code)); }
    if (!codes.length) return null;
    const gnameOf = c => (sl.find(x => x.code === c) || {}).name || '';
    const dn = String(a.dong).replace(/\s+/g, ''), BJ = (E && E.BJD) || root.JDJ_BJD || req('./bjd.json');
    for (const c of codes) { const H = HMAP.g[c]; if (!H) continue;
      const bj = BJ && BJ.d ? (Array.isArray(BJ.d) ? ((BJ.d.find(x => String(x[0]) === c) || [])[1] || []) : (BJ.d[c] || [])) : [];
      /* 행정동이 번호로만 나뉜 이름('장유' → 장유1·2·3동): 그 행정동들이 덮는 법정동을 모두(새 구조). 같은 이름의 법정동이 그 가운데 중심이면(역삼 → 역삼동) 그 법정동 그대로.
         사용자가 '장유동'이라고 쓰지 않았는데 AI 가 동을 붙인 것도 같음(E.said) */
      if (E.lean) { const st0 = dn.replace(/동$/, ''), NK = Object.keys(H).filter(k => k.indexOf(st0) === 0 && /^\d+동$/.test(k.slice(st0.length)) && Array.isArray(H[k]) && H[k].length);
        if (NK.length > 1 && !NK.some(k => H[k][0] === st0 + '동') && !bj.some(x => x.indexOf(st0 + '동') === 0 && /^\d가$/.test(x.slice(st0.length + 1))) && !(bj.indexOf(dn) >= 0 && (!E.said || E.said(dn)))) { const L = [...new Set([].concat(...NK.map(k => H[k])))].filter(x => !bj.length || bj.indexOf(x) >= 0);
          /* 그 구의 모든 법정동이면 구 전체와 같은 곳('동탄' = 화성시 동탄구 14개 동) — 동 묶음 대신 구로 조회해 모든 도구에서 같은 범위로 견줄 수 있게(전세가율이 한쪽만 막히던 것) */
          if (bj.length && L.length === bj.length) { const A = Object.assign({}, a, { place_name: st0 }); delete A.dong; delete A.dongs; return { args: A, note: `'${st0}'${(st0.charCodeAt(st0.length - 1) - 44032) % 28 > 0 ? '은' : '는'} ${gnameOf(c)}의 법정동 ${L.length}곳 전부라 ${gnameOf(c)} 전체 거래로 봤어요` }; }
          if (L.length > 8 && !MANY_DONG[name] && !sp.dongs) return { stop: { ok: false, why: 'use_tool', value: { msg: `'${st0}'은(는) 법정동 ${L.length}곳에 걸친 이름이라 이 도구로는 한 번에 볼 수 없어요 — area_trades(region '${gnameOf(c)}', dong '${st0}')로 부르거나, ${gnameOf(c)} 전체로 보고 그렇게 밝히세요` } } };
          if (L.length && (sp.dongs || MULTI_DONG[name])) { const A = Object.assign({}, a), gname = (sl.find(x => x.code === c) || {}).name || ''; if (sp.dongs) { A.dongs = L.join(','); delete A.dong; } else A.dong = L.join(','); A.place_name = st0; return { args: A, note: `'${st0}'${(st0.charCodeAt(st0.length - 1) - 44032) % 28 > 0 ? '은' : '는'} 행정동 ${NK.join('·')}이 있는 ${gname} 법정동 ${L.join('·')} 거래를 합쳐 봤어요 — 근거: 행정안전부 건물DB 행정동·법정동${HMAP.at ? ` ${HMAP.at} 기준` : ''}` }; } } }
      if (bj.indexOf(dn) >= 0) return null;   // 법정동 이름 그대로면 바꾸지 않음
      const key = [dn, dn + '동', dn.replace(/동$/, '') + '동'].find(k => Array.isArray(H[k]) && H[k].length);
      if (!key) continue;
      const L = H[key].filter(x => !bj.length || bj.indexOf(x) >= 0).slice(0, 8); if (!L.length) continue;
      if (L.length === 1 && L[0] === String(a.dong).trim()) return null;   // 행정동·법정동 이름이 같음('청담동'을 '법정동 청담동으로 봤어요'라고 하지 않음)
      const A = Object.assign({}, a);
      if (sp.dongs) { A.dongs = L.join(','); delete A.dong; } else A.dong = L.length === 1 ? L[0] : L.join(',');
      const gname = (sl.find(x => x.code === c) || {}).name || '';
      return { args: A, note: `'${a.dong}'은 행정동(${key})이라 법정동 ${L.join('·')}${L.length > 1 ? '을 합쳐' : '으로'} 봤어요${HMAP.full === false ? '(행정동 표가 아직 일부라 빠진 동이 있을 수 있어요)' : ''} — 근거: ${typeof HMAP.src === 'string' && HMAP.src ? HMAP.src : '행정안전부 건물DB 행정동·법정동'}${HMAP.at ? ` ${HMAP.at} 기준` : ''}${gname ? ` · ${gname}` : ''}` };
    }
    return null;
  }
  /** 말한 이름이 그 시·군·구 안의 생활권(광교)·번호 행정동 묶음(운정)인지 — 사전에 있는 것만. 조회에 동이 빠졌는지 볼 때 씀 */
  async function lifeArea(w, a, E) { const d = String(w || '').replace(/\s+/g, ''); if (d.length < 2 || !a || !a.region) return false; const x = { region: a.region, dong: d }; let r = null; const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'), P = G && G.placeOf ? G.placeOf(d) : null; /* 이름이 통째로 생활권 이름일 때만('청라동양엔파트'는 단지) */ if (P && P.w !== d && P.w !== d.replace(/(신도시|지구|택지지구)$/, '') && d.indexOf(P.w) === 0) return false; try { r = placeFix('area_trades', x, E) || await hmapFix('area_trades', x, E); } catch (e) { r = null; } return !!(r && r.args && (r.args.dong || r.args.place_name)); }

  /** 도구 실행(확인 뒤) → 결과. 엔진 오류는 {ok:false, why:'fail'} */
  /* 여러 구·여러 파일을 모아 순위·후보·표를 만드는 도구 — 하나라도 못 받으면 말없이 빠지지 않게 */
  const GAPT = /^(nonres_rank|region_rank|villa_gap|budget_search|region_lease|redev_pick|switch_recommend|price_trend|area_trades|trade_volume)$/;
  async function run(call, E) {
    const ck = checkCall(call); if (!ck.ok) return Object.assign({ ok: false }, ck);
    try {
      let pf = null; try { pf = placeFix(ck.call.tool, ck.call.args, E); } catch (e) { pf = null; }
      if (!pf) { try { pf = await hmapFix(ck.call.tool, ck.call.args, E); } catch (e) { pf = null; } }
      if (pf && (pf.ask || pf.stop)) return Object.assign({ tool: ck.call.tool }, pf.ask || pf.stop);
      { const dc = dongCheck(ck.call.tool, pf ? pf.args : ck.call.args, E); if (dc && dc.stop) return Object.assign({ tool: ck.call.tool }, dc.stop); if (dc && dc.args) { if (pf) pf.args = dc.args; else ck.call.args = dc.args; } }
      const NRw = GAPT.test(ck.call.tool) ? root.JDJ_NONRES || req('./asst-nonres.js') : null, W = NRw && NRw.watch ? NRw.watch(E) : E;   // 읽다 잃은 자료를 적어 두었다가 답에 밝힘
      let r = await TOOLS[ck.call.tool].run(pf ? pf.args : ck.call.args, W); if (W !== E) r = NRw.gapSay(r, W, E && (E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null)), pf ? pf.args : ck.call.args);
      if (pf && r && typeof r === 'object') { if (r.value && typeof r.value === 'object' && !Array.isArray(r.value)) r.value = Object.assign({ place_note: pf.note }, r.value); r.basis = [pf.note].concat(r.basis || []).slice(0, 9); r.place = { note: pf.note, args: { region: pf.args.region, dong: pf.args.dong || '' } }; }
      /* 되묻는 결과(need)에는 언제나 '이걸 여쭤보는 이유' 한 줄 — 언어모델이 그대로 전하게(서버 v87 규칙, 대표 12/5 12:09) */
      if (r && !r.ok && r.need && r.need.length && !(r.ask && r.ask.why)) {
        const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js');
        const WHY_T = { addr: '같은 동 안에서도 번지마다 공시지가·용도지역·규제가 달라서, 정확한 주소(번지나 도로명·건물 번호)가 있어야 그 땅의 공적 자료를 찾아요', place: '단지·역·노선에 따라 확인된 계획과 거리가 달라서, 어디 이야기인지 알아야 정확히 찾아요', pick: '같은 이름 단지가 여러 곳이라 시세·공시가격이 달라져요', adj: '살 때 조정대상지역이었으면 비과세를 받으려면 2년 이상 살아야 해요' };
        const k = r.need[0], w = WHY_T[k] ? '이걸 여쭤보는 이유: ' + WHY_T[k] : G && G.whyAsk ? G.whyAsk(k, {}, null) : '';
        if (w) r.ask = Object.assign({ key: k }, r.ask || {}, { why: w });
      }
      /* 바꾼 인자 밝히기: 'months 24 → 12' 처럼 도구 범위 끝으로 맞췄으면 답 글에 바뀐 기간·값을 쓰게 */
      if (r && typeof r === 'object' && ck.adj && ck.adj.length) { const LAB = { months: m => `${m}개월`, n: m => `${m}곳`, limit: m => `${m}곳` }, say = ck.adj.map(x => x.to == null ? `'${x.k}: ${x.from}' 조건은 이 자료에 없는 값이라 빼고 계산했어요` : `요청하신 ${(LAB[x.k] || String)(x.from)} 대신 이 자료의 최대인 ${(LAB[x.k] || String)(x.to)} 기준으로 계산했어요`).join(' · ');
        r.arg_adjusted = { say, items: ck.adj, use: '답 글에 이 바뀐 조건(실제 기간·날짜 범위)을 꼭 밝히세요 — 말없이 기간을 바꾼 것처럼 쓰지 않기' + (ck.call.tool === 'trade_volume' && ck.adj.some(x => x.k === 'months' && x.from > 12) && TOOLS.area_trades && AREA_K[ck.call.args.kind === 'off' ? 'offi' : ck.call.args.kind === 'building' ? 'building' : ck.call.args.kind] ? ` · 요청하신 ${ck.adj.find(x => x.k === 'months').from}개월 흐름은 area_trades(같은 kind, months ${Math.min(120, ck.adj.find(x => x.k === 'months').from)})로 기간별 거래 수를 함께 보여 줄 수 있어요` : '') };
        if (r.value && typeof r.value === 'object' && !Array.isArray(r.value)) r.value = Object.assign({ arg_adjusted: say }, r.value); r.assume = [say].concat(r.assume || []); }
      return Object.assign({ tool: ck.call.tool }, r);
    }
    catch (e) { return { ok: false, why: 'fail', tool: ck.call.tool }; }
  }

  /** 단지 → 기존 단지 상세 화면(내 집 시세: 시세·실거래·평형·미래가치 점수·학교·교통) 주소 — 사이트 안 상대 경로(engine #176, 대표 12/5 08:49 '추천 단지는 그 페이지로').
      d = { code, dong, jibun?, apt, sd? } · sd 를 모르면 빼요(mine/ 이 시·군·구 코드로 시·도를 찾아요) · 단지가 아니면 '' */
  function danjiHref(d, band) {
    if (!d || !/^\d{5}$/.test(String(d.code || '')) || !d.apt || typeof d.apt !== 'string') return '';
    const q = [];
    if (d.sd && /^s\d{2}$/.test(String(d.sd))) q.push('sd=' + d.sd);
    q.push('d=' + encodeURIComponent([String(d.code), d.dong || '', d.jibun || '', d.apt].join('|')));
    if (band) q.push('b=' + encodeURIComponent(String(band)));
    q.push('from=asst');
    return 'mine/?' + q.join('&');
  }

  /* 빠진 입력이 하나뿐일 때 경우별 결과(도구 안 — 12/26 구조 정리: v2 코드가 같은 도구를 여러 번 돌려 표 재료를 만들던 것을 각 도구의 cases 로).
     ctx = { run(tool, args) — 같은 도구 실행(검사 포함), uSents — 사용자 문장(최근부터), today } · c = 계약 결과(need) — 돌려준 칸을 c 에 합침 */
  const KINDS_NH = /^(offi|comm|building|land|farmland)$/;
  if (TOOLS.closing_costs) TOOLS.closing_costs.cases = async (args, ctx) => {   // 부대비용: 집 수(own)를 모르면 없음·1채·2채 이상 모두
    const cases = [];
    for (const ow of ['none', 'one', 'multi']) { let x = null; try { x = await ctx.run('closing_costs', Object.assign({}, args, { own: ow })); } catch (e) { x = null; }
      if (x && x.ok && x.value) cases.push({ own: ow, own_ko: { none: '지금 집 없음', one: '지금 1채(일시적 2주택)', multi: '지금 2채 이상' }[ow], acq_total: x.value.acq_total, total: x.value.total, cash_with_acq: x.value.cash ? x.value.cash.cash_with_acq : undefined, cash_with_all: x.value.cash ? x.value.cash.cash_with_all : undefined, gap: x.value.cash ? x.value.cash.gap : undefined, over_gap: x.value.cash_over ? x.value.cash_over.gap : undefined, over_note: x.value.cash_over ? x.value.cash_over.note : undefined, risk: x.value.risk || undefined }); }
    return { ok: false, why: 'need', need: ['own'], ask: { t: '지금 집이 몇 채인지(없음·1채·2채 이상) 알려 주시면 정확히 계산해요', why: '이걸 여쭤보는 이유: 생애 첫 집 감면·2주택 이상 중과로 취득세가 수백만~수천만 원 달라져요' },
      value: cases.length ? Object.assign({ apt: args.apt, cases, msg: '집 수를 모르니 경우별 계산(cases)을 표로 먼저 보여 주고 어느 경우인지 물으세요 — 한 경우를 골라 결론 내지 마세요' }, cases[0].risk ? { risk: cases[0].risk } : {}) : undefined, links: cases.length && cases[0].risk ? [cases[0].risk.link] : undefined,
      basis: cases.map(x => `${args.apt ? args.apt + ' ' : ''}${x.own_ko}: 취득세 ${won(x.acq_total)}${x.cash_with_acq != null ? ` · 전세 끼고 취득세까지 ${won(x.cash_with_acq)}` : ''} · 부대비용 합계 ${won(x.total)}`) };
  };
  if (TOOLS.transfer_tax) TOOLS.transfer_tax.cases = async (args, ctx, c) => {   // 양도세: 판 값을 모르면 산 값의 1.2·1.5·2배(산 날이 없으면 'N년 보유'로 오늘에서 N년 전)
    if (!c || c.need.indexOf('salep') < 0 || !(+args.acqp > 0) || !c.need.every(k => k === 'salep' || k === 'acq' || (k === 'hh' && KINDS_NH.test(String(args.kind || ''))))) return null;
    const a2 = Object.assign({}, args); let acqNote = ''; if (a2.hh == null && KINDS_NH.test(String(a2.kind || ''))) a2.hh = 1; const expOff = a2.exp == null && a2.exp_unknown == null; if (expOff) a2.exp = 0;   // 필요경비를 빼기 전(0)으로 — 결과에 밝힘
    if (a2.acq == null) { const yN = (ctx.uSents || []).map(x => /(\d{1,2})\s*년\s*(?:동안\s*)?(?:보유|가지고|갖고|들고)/.exec(x)).find(Boolean); const td = String(ctx.today || '').slice(0, 7);
      if (yN && /^\d{4}-\d{2}$/.test(td)) { a2.acq = `${+td.slice(0, 4) - +yN[1]}-${td.slice(5, 7)}`; acqNote = `산 날은 '${yN[1]}년 보유'로 보고 오늘에서 ${yN[1]}년 전(${a2.acq})으로 계산`; } }
    if (a2.acq == null) return null;
    const cases = [];
    for (const m of [1.2, 1.5, 2]) { let x = null; const sp = Math.round(+a2.acqp * m); try { x = await ctx.run('transfer_tax', Object.assign({}, a2, { salep: sp })); } catch (e) { x = null; }
      if (x && x.ok && x.value) cases.push({ salep: sp, times: m, gain: x.value.gain != null ? x.value.gain : undefined, tax: x.value.total != null ? x.value.total : x.value.tax, rate_note: x.value.head || undefined }); }
    if (!cases.length) return null;
    return { value: { cases, acq_note: acqNote || undefined, exp_note: expOff ? '필요경비를 빼기 전(0원) 기준 — 중개보수·취득세 등 필요경비만큼 세금이 줄어요' : undefined, msg: '팔 값을 모르니 매도가별 계산(cases — 산 값의 1.2배·1.5배·2배)을 표로 먼저 보여 주고 예상 매도가를 물으세요. 한 값으로 결론 내지 마세요' },
      basis: cases.map(x => `${won(x.salep)}에 팔면 양도세 등 ${won(x.tax)}`).concat(acqNote ? [acqNote] : []) };
  };
  /* 여러 가격(후보 사례)을 한 번에(5회차 qb10-4 — 1억 6천 상한·1억·9천만 사례별 취득세를 AI 가 직접 곱해 414만을 씀): prices 에 다른 매매가(만 원, 쉼표)를 주면 같은 조건으로 하나씩 계산해 by_price 로 */
  { const run0 = TOOLS.acq_tax.run; TOOLS.acq_tax.args.prices = { type: 'str', max: 80 };
    TOOLS.acq_tax.d += ' 가격이 여럿이면 prices(만 원, 쉼표) — 결과 by_price 그대로.';
    TOOLS.acq_tax.run = function (a, E) { if (!a || !a.prices) return run0.call(this, a, E); const self = this; return (async () => { const r = await run0.call(self, a, E); if (!r || !r.ok) return r;
      const ps = [...new Set(String(a.prices).split(/[,\s/·]+/).map(x => Math.round(+String(x).replace(/[^\d.]/g, ''))).filter(x => x >= 100 && x < 1e7 && x !== +a.price))].slice(0, 5);
      const rows = [{ price: +a.price, total: r.value.total }];
      for (const p of ps) { const r2 = await run0.call(self, Object.assign({}, a, { price: p, prices: undefined }), E); if (r2 && r2.ok && r2.value) rows.push({ price: p, total: r2.value.total }); }
      const kk = (r.value.calcView && (r.value.calcView.inputs || []).find(x => x.label === '종류')) || null;
      r.value = Object.assign({}, r.value, { by_price: rows.map(x => Object.assign(x, kk ? { kind_ko: kk.value } : {})), by_price_use: '가격마다 취득세 합계는 by_price 값 그대로(직접 곱하지 않기)' });
      if (r.value.calcView) r.value.calcView = Object.assign({}, r.value.calcView, { rows: (r.value.calcView.rows || []).concat(rows.length > 1 ? rows.map(x => ({ label: `매매가 ${won(x.price)}이면 합계`, value: won(x.total) })) : []) });
      return r; })(); }; }
  if (TOOLS.acq_tax) TOOLS.acq_tax.cases = async (args, ctx, c) => {   // 취득세: 산 뒤 집 수를 모르면 1·2·3주택
    if (!c || c.need.join() !== 'houses' || !args.price) return null;
    const cases = [];
    for (const h of [1, 2, 3]) { let x = null; try { x = await ctx.run('acq_tax', Object.assign({}, args, { houses: h })); } catch (e) { x = null; }
      if (x && x.ok && x.value) cases.push({ houses: h, total: x.value.total, rate: x.value.rate != null ? x.value.rate : undefined, head: x.value.head || undefined }); }
    if (!cases.length) return null;
    return { value: { cases: cases.map(x => Object.assign({}, x, { total_txt: won(x.total) })), msg: '산 뒤 집 수를 모르니 경우별 계산(cases)을 표로 먼저 보여 주고 어느 경우인지 물으세요 — 한 경우를 골라 결론 내지 마세요' }, basis: cases.map(x => `${x.houses}주택이면 합계 ${won(x.total)}`) };
  };
  /* (12/26 assistant-v2.js 에서 옮김 — v1·v2 공용 인자 읽기) 말에서 보유·거주 기간(개월): '2년 보유'·'3년 가지고'·'1년 6개월 보유'·'2년 거주'·'2년 살았' — 산 날짜(20xx년·20xx.)를 말한 문장의 보유는 쓰지 않음(날짜가 우선) */
  function HOLD_RS(texts) {
    const N = '(\\d+(?:\\.\\d+)?)\\s*년(?:\\s*(\\d{1,2})\\s*개월)?|(\\d{1,3})\\s*개월';
    const HR = new RegExp('(?:' + N + ')\\s*(?:동안|간|째|정도)?\\s*(?:보유|가지고|갖고|소유|들고)'), RR = new RegExp('(?:' + N + ')\\s*(?:동안|간|째|정도)?\\s*(?:실\\s*)?(?:거주|살았|살고|살아|살면|살다)');
    const mon = m => m[3] != null ? +m[3] : Math.round(+m[1] * 12) + (m[2] ? +m[2] : 0);
    const DATE = /(?:19|20)\d{2}\s*(?:년|[.\-\/]\s*\d)/;
    let hold = null, rs = null;
    for (const x of texts || []) { const s = String(x || '');
      if (hold == null) { const all = [...s.matchAll(new RegExp(HR.source, 'g'))], m = all[all.length - 1];   /* 같은 문장에 둘이면 마지막('7년 보유가 아니라 5년 보유' → 5년) */
        if (m && !DATE.test(s)) hold = mon(m); else if (DATE.test(s) && /(샀|매수|취득|구입|산\s)/.test(s)) hold = -1; }
      if (rs == null) { const all = [...s.matchAll(new RegExp(RR.source, 'g'))], m = all[all.length - 1]; if (m) rs = mon(m); }
      if (hold != null && rs != null) break; }
    return { hold: hold > 0 ? hold : null, rs };
  }

  /* 말한 면적과 다른 평형의 값을 그 단지 답으로 주지 않음(범어동 34평을 물었는데 135㎡대 8억 5,000만 원을 답하던 것) */
  { const run2 = TOOLS.recent_trades.run; TOOLS.recent_trades.run = async function (a, E) { const r = await run2.call(TOOLS.recent_trades, a, E), v = r && r.value; if (!(E && E.lean && r && r.ok && +a.area > 0 && v && +v.area > 0) || Math.abs(+v.area - +a.area) <= Math.max(6, +a.area * 0.15)) return r;
      return { ok: false, why: 'area_none', value: { said_area: +a.area, bands: v.bands || [], msg: `이 단지 자료에는 말한 면적(전용 ${+a.area}㎡ 안팎)이 없어요(있는 평형: ${(v.bands || []).slice(0, 8).join('·')}) — 다른 평형 값을 말한 면적 값처럼 쓰지 마세요. 사용자가 단지가 아니라 동네를 물었으면 area_trades 로 그 동·그 면적을 조회하고, 단지를 물었으면 이 면적이 없다고 밝히고 있는 평형을 말하세요` } }; }; }
  /* 시세(가운데값) 도구에도 꼬마빌딩 기준(asst-nonres KKOMA·kkomaRange 한 곳) — 순위 도구에만 있어 '꼬마빌딩 시세'가 통건물 전체 값이던 것(서초구 119억, 기준으로는 1년 50억대 — 1/2 실제 AI).
     땅은 3.3㎡당 가운데값(지목별)을 함께 줌(거래별 단가가 있는데 '대표 단가가 없다'고 하던 것) */
  { const run1 = TOOLS.area_trades.run; TOOLS.area_trades.run = async function (a, E) { const w = `${a.use || ''} ${a.other || ''}`, NR = root.JDJ_NONRES || req('./asst-nonres.js'), H = HYM(); let KR = null, b = a;
      if (E && E.lean && a.kind === 'building' && /통건물\s*전체/.test(w)) { b = Object.assign({}, a); delete b.use; if (/통건물\s*전체/.test(a.other || '')) delete b.other; }
      if (E && E.lean && a.kind === 'building' && /꼬마/.test(w) && NR && NR.kkomaRange && H && H.tradesFor) { const X = await H.tradesFor('bldg', { region: a.region, months: 12, raw: 1 }, E).catch(() => null), TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), last = X && X.all ? X.all.map(r => r.date).sort().pop() || '' : '', f = last && TLC ? TLC.periodFrom(last, 12) : '', g = X && X.sd ? `${X.sd} ${X.gu || ''}`.trim() : String(a.region || '');
        KR = NR.kkomaRange((X && X.rows || []).filter(r => r.date >= f && !r.share && !NR.KKOMA.noUse.test(String(r.sub || ''))).map(r => ({ amt: r.amt, ba: r.area })), { regionName: String(a.region || '').indexOf(' ') > 0 ? a.region : g, pMin: +a.price_min || 0, pMax: +a.price_max || 0, gMax: +a.area_under || +a.area_max || 0 });
        b = Object.assign({}, a, KR.pMin ? { price_min: KR.pMin } : {}, KR.pMax ? { price_max: KR.pMax } : {}, KR.gMax && !a.area_max ? { area_under: KR.gMax } : {}); if (/꼬마/.test(b.use || '')) delete b.use; if (/꼬마/.test(b.other || '')) delete b.other; }
      const r = await run1.call(TOOLS.area_trades, b, E); if (KR && r && r.value) { const s = `꼬마빌딩은 ${KR.pMin || KR.pMax ? `${KR.pMin ? won(KR.pMin) : ''}~${KR.pMax ? won(KR.pMax) : ''}` : '금액 제한 없이'}${KR.gMax ? ` · 연면적 ${KR.gMax.toLocaleString('ko-KR')}㎡ 미만` : ''}인 통건물로 봤어요${KR.user || /기본/.test(KR.said || '') ? '' : '(그 지역 통건물 거래에서 작은 금액대)'}`; r.value = Object.assign({ kkoma: `${s}. 통건물 전체 값이 아니라 이 기준의 가운데값·건수로 답하고 기준을 밝히세요` }, r.value); r.basis = [s + '.'].concat(r.basis || []); r.scope_show = s + '.'; }
      if (r && r.ok && E && E.lean && a.kind === 'land' && r.value) { const sc = a.jimok ? `지목 '${a.jimok}'만` : '모든 지목(대·전·답·임야 등)을 합친 값'; r.value = Object.assign({ land_scope: `${sc}이에요 — 이 값을 다른 지목 값이라고 쓰지 마세요` }, r.value); if (!a.jimok) (r.tradeTables || []).forEach(g => { if (g && Array.isArray(g.months) && g.cap && !/지목/.test(g.cap)) g.cap = String(g.cap).replace(/토지/, '토지(모든 지목)'); }); }
      if (r && r.ok && E && E.lean && a.kind === 'land' && r.value && H && H.tradesFor) { const X = await H.tradesFor('land', Object.assign({ region: a.region, months: +a.months || 12, raw: 1 }, a.dong && String(a.dong).split(',').length < 9 ? { dong: a.dong } : {}), E).catch(() => null), TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), last = X && X.all ? String((X.all.tx && X.all.tx.last) || X.all.map(r0 => r0.date).sort().pop() || '') : '', f = /^\d{6,8}$/.test(String(a.from || '').replace(/\D/g, '')) ? String(a.from).replace(/\D/g, '').slice(0, 6) + '01' : last && TLC ? TLC.periodFrom(last, +a.months || 12) : '', t2 = a.to ? String(a.to).replace(/\D/g, '').slice(0, 6) + '31' : last, M = {};
        if (f) { (X.rows || []).filter(z => z.date >= f && z.date <= t2 && !z.share && z.amt > 0 && z.area > 0 && (!a.jimok || z.sub === a.jimok)).forEach(z => { const j = z.sub || '지목 미상'; (M[j] = M[j] || []).push(z.amt / z.area * 400 / 121); });
          const L = Object.entries(M).sort((p, q) => q[1].length - p[1].length).slice(0, 4).map(([j, v]) => { const s = v.sort((p, q) => p - q), h = s.length >> 1, m = s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; return `${j} ${won(Math.round(m))}(${s.length}건)`; }); if (L.length) r.value.unit_price = `토지면적 3.3㎡당 가운데값(${f.slice(0, 4)}.${f.slice(4, 6)}.${f.slice(6, 8)}부터, 지분 거래 빼고): ${L.join(' · ')} — 평당 얼마냐고 물으면 이 값으로 답하고 지목마다 나눠 쓰세요`; } }
      return r; }; }
  /* 순위·예산 검색의 '거래 없음'은 건 조건을 모두 함께 말하고, 조건 때문에 빠진 것이면 조건을 뺀 신고 건수도 줌(상계동 오피스텔을 4.2억~5.25억으로 거르고 '신고 거래가 없다'고 하던 것 — 실제 54건, 1/2 실제 AI).
     건수는 거래 목록(area_trades)과 같은 원자료에서 셈. 0건이라는 말은 공용 판정(trade-list coverage)이 그 기간을 모두 읽었다고 할 때만 */
  { const run00 = TOOLS.nonres_rank.run;
    /* '가장 비싼 상가'에 사무실 건물·숙박시설 호실만 나오던 것(1/2 실제 AI — 서울 상위 10건이 모두 업무·숙박): 국토부 용도 칸으로 상가(판매·근린생활 등)와 사무실을 나눠 순위를 매기고, 무엇을 뺐는지 밝힘 */
    const OFFICE = /업무|숙박/, run0 = async function (a0, E) { const su = a0 && a0.shop_use, a = Object.assign({}, a0); delete a.shop_use; if (!(E && E.lean && a.kind === 'shop') || su === 'all') return run00.call(TOOLS.nonres_rank, a, E);
      const keep = u => (su === 'office' ? /업무/.test(u) : !OFFICE.test(u)), fd = d => (d && d.tr && (d.tr.c || d.tr.g) ? Object.assign({}, d, { sum: {}, tr: Object.assign({}, d.tr, { c: (d.tr.c || []).filter(t => keep(String(t[3] || ''))), g: (d.tr.g || []).filter(t => keep(String(t[3] || ''))) }) }) : d), TL0 = E.TL || root.JDJ_TLIST || req('./trade-list.js');
      const E2 = Object.assign(Object.create(E), { loadNR: (f, c) => Promise.resolve(E.loadNR(f, c)).then(d => (f === 'comm' ? fd(d) : d)), TL: TL0 && Object.assign({}, TL0, { loadTx: async (k, g, o) => { const L = await TL0.loadTx(k, g, o); if (!L || !/^(comm|bldg)$/.test(k)) return L; const M = L.filter(r => keep(String(r.sub || ''))); Object.keys(L).forEach(x => { if (!/^\d+$/.test(x)) M[x] = L[x]; }); return M; } }) });
      const r = await run00.call(TOOLS.nonres_rank, a, E2); if (r && !r.ok && r.value && r.value.head) r.value = Object.assign({}, r.value, { head: `${su === 'office' ? '사무실(업무시설) 호실' : '상가(판매·근린생활 등) 호실'}만 본 결과예요 — ${r.value.head}` }); if (r && r.ok && r.value) { const w = su === 'office' ? '사무실(업무시설) 호실만' : '사무실(업무시설)·숙박시설을 뺀 상가(판매·근린생활 등)만'; r.value = Object.assign({ shop_scope: `${w} 본 순위예요 — 답에 이 범위를 밝히세요` }, r.value, { head: String(r.value.head || '').replace('상가·사무실(구분 호실)', su === 'office' ? '사무실(구분 호실)' : '상가(구분 호실, 사무실·숙박 제외)') }); if (r.tbl && r.tbl.cap) r.tbl.cap = String(r.tbl.cap).replace('상가·사무실(구분 호실)', su === 'office' ? '사무실(구분 호실)' : '상가(구분 호실, 사무실·숙박 제외)'); } return r; };
    TOOLS.nonres_rank.run = async function (a, E) { const r = await run0(a, E), v = r && r.value, h = v && String(v.head || ''), lo = +a.price_min || 0, hi = +a.price_max || 0; if (!v || !(lo || hi) || /^(rent|jeonse)$/.test(a.kind) || !(!r.ok && /^(nomatch|nodata)$/.test(String(r.why)) || r.ok && E && E.lean || /(전체로 넓혀|참고로) 보여 드려요/.test(h))) return r; const none = !r.ok || /(전체로 넓혀|참고로) 보여 드려요/.test(h);
      const m = AREA_K[a.kind] && AREA_K[a.kind][0], H = HYM(), TLC = (E && E.TL) || root.JDJ_TLIST || req('./trade-list.js'), P = String(a.period || ''), mo = !P ? 12 : /^m\d{1,2}$/.test(P) ? +P.slice(1) : 0, per = mo ? (mo % 12 ? `최근 ${mo}개월` : `최근 ${mo / 12}년`) : '물어본 기간';
      const where = [String(a.region || '').split(/\s+/).pop(), String(a.dong || '').split(',').join('·')].filter(Boolean).join(' '), cond = [lo && hi ? `${won(lo)}~${won(hi)}` : lo ? `${won(lo)} 이상` : `${won(hi)} 이하`, a.jimok ? `지목 ${a.jimok}` : '', +a.gfa_max ? `연면적 ${+a.gfa_max}㎡ 미만` : ''].filter(Boolean).join(' · '), KO = { offi: '오피스텔', villa: '빌라', house: '단독·다가구', shop: '상가', building: '통건물', land: '토지', factory: '공장·창고' }[a.kind] || '';
      let all = null, inn = 0, cv = null; if (m && mo && H && H.tradesFor && TLC && TLC.periodFrom) { const X = await H.tradesFor(m, Object.assign({ region: a.region, months: mo, raw: 1 }, a.dong ? { dong: a.dong } : {}, a.kind === 'land' && a.jimok ? { sub: a.jimok } : {}), E).catch(() => null), L = X && X.all ? X.rows || [] : null, last = X && X.all ? String((X.all.tx && X.all.tx.last) || X.all.map(z => z.date).sort().pop() || '').replace(/\D/g, '') : '';
        if (L && /^\d{8}$/.test(last)) { const f = TLC.periodFrom(last, mo), Z = L.filter(z => String(z.date) >= f && String(z.date) <= last); all = Z.length; inn = Z.filter(z => (!lo || z.amt >= lo) && (!hi || z.amt <= hi)).length; cv = TLC.coverage ? TLC.coverage(X.all, f, last) : null; } }
      /* 이미 기간 자료를 모두 확인하고 센 결과(reported — #1035)가 있으면 그 문장에 건 조건을 적어 넣음 */
      if (none && !r.ok && v.reported != null && (v.reported > 0 || v.checked_all)) { const hd = h.replace(/물어보신 조건(?:\([^)]*\))?/, `물어보신 조건(${cond})`), s1 = hd.indexOf(cond) >= 0 ? hd : `${hd} (건 조건: ${cond})`; r.value = Object.assign({}, v, { head: s1, none: { say: s1, all: v.reported, match: 0, names: [] } }); return r; }
      if (!none) { if (all !== null && inn) r.value = Object.assign({}, v, { price_count: `${where} ${KO} 매매 ${per} 신고 ${all.toLocaleString('ko-KR')}건 가운데 ${cond} 거래는 ${inn.toLocaleString('ko-KR')}건이에요(아래 줄은 그 일부 — 줄 수를 전체 거래 수처럼 쓰지 마세요)` }); return r; }
      const say = all === null ? `${where} ${KO} 매매 가운데 ${cond} 조건에 맞는 것은 이번에 찾지 못했어요. 거래가 없다는 뜻은 아니에요.` : inn ? `${where} ${KO} 매매는 ${per} 신고 ${all.toLocaleString('ko-KR')}건 가운데 ${cond} 거래가 ${inn.toLocaleString('ko-KR')}건이에요.` : all ? `${where} ${KO} 매매는 ${per} ${all.toLocaleString('ko-KR')}건 신고됐지만, ${cond} 조건에 맞는 거래는 없었어요.` : cv && cv.zero ? `${where} ${KO} 매매는 ${per} 신고된 거래가 0건이에요(가격 조건을 빼도 같아요).` : `${where} ${KO} 매매가 ${per} 있었는지는 확인하지 못했어요. 거래가 없다는 뜻은 아니에요.`;
      /* 동에 없으면 같은 시·군·구에서 그 가격대로 실제 계약된 거래를 동마다 세고 가까운 것부터 보여 줌(시세 어림으로 고른 한 건만 주어 중계동의 실제 거래 6건을 놓치던 것) */
      let gu = '', near5 = []; if (a.dong && !inn && m && mo && H && H.tradesFor && TLC && TLC.periodFrom) { const X2 = await H.tradesFor(m, { region: a.region, months: mo, raw: 1 }, E).catch(() => null), L2 = X2 && X2.all ? X2.rows || [] : [], last2 = X2 && X2.all ? String((X2.all.tx && X2.all.tx.last) || X2.all.map(z => z.date).sort().pop() || '').replace(/\D/g, '') : ''; if (/^\d{8}$/.test(last2)) { const f2 = TLC.periodFrom(last2, mo), Z2 = L2.filter(z => String(z.date) >= f2 && String(z.date) <= last2 && !z.share && (!a.jimok || z.sub === a.jimok) && (!lo || z.amt >= lo) && (!hi || z.amt <= hi)), by = {}; Z2.forEach(z => { by[z.dong] = (by[z.dong] || 0) + 1; }); const gn = String(a.region || '').split(/\s+/).pop(), mid = lo && hi ? (lo + hi) / 2 : lo || hi;
        gu = Z2.length ? ` ${gn} 전체에서는 그 가격대 거래가 ${Z2.length.toLocaleString('ko-KR')}건 있어요(${Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([d, n]) => `${d} ${n}건`).join(', ')}).` : ` ${gn} 전체에도 그 가격대 거래는 없었어요.`;
        near5 = Z2.sort((p, q) => Math.abs(p.amt - mid) - Math.abs(q.amt - mid) || (p.date < q.date ? 1 : -1)).slice(0, 5).map(z => `${z.dong} ${z.name || ''} 전용 ${z.area}㎡ ${won(z.amt)}(${String(z.date).slice(0, 4)}.${String(z.date).slice(4, 6)}.${String(z.date).slice(6, 8)} 계약)`.replace(/\s+/g, ' ')); } }
      const rest = h.replace(/^.*?((\S+ )?\S+ 전체로 넓혀 보여 드려요|거래를 날짜와 함께 참고로 보여 드려요) · /, (q, w) => (/전체로/.test(w) ? w + ' · ' : '이전 거래를 날짜와 함께 참고로 보여 드려요 · ')), dn = String(a.dong || '').split(',')[0];
      r.value = Object.assign({}, v, near5.length ? { deals_in_range: near5, deals_use: '비슷한 가격을 물었으면 이 실제 계약들을 예로 드세요 — 아래 순위 줄의 시세 어림은 실제 계약가가 아니에요' } : {}, { head: near5.length ? `${say}${gu}` : r.ok ? `${say}${gu} ${rest}` : say + gu, none: { say: say + gu, all, match: all === null ? null : inn, names: [dn, dn.replace(/동$/, ''), dn ? '' : String(a.region || '').split(/\s+/).pop()].filter(z => z.length >= 2) } }); if (!r.ok) delete r.value.note; return r; }; }

  const API = { TOOLS, NAMES, lifeArea, bandDanji, HOLD_RS, RULE_KINDS, placeFix, checkCall, argOk, normArg, run, dateOf, won, ymKo, isoKo, sdOf, danjiHref, danjiText, gongsiOf, gongsiTry, gongsiLine, ZONE_LIM, zoneLim, buildable };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ATOOLS = API;
})(typeof window !== 'undefined' ? window : globalThis);
