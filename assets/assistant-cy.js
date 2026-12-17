/* 내 비서 청약 여정(engine #172 · 비공개 엔진 docs/collab/39-total-solution-journeys.md 2-A, 대표 지시 2026-12-05 08:22)
   청약 가점 계산을 마치면 비서가 먼저 "이 가점으로 당첨 가능성이 있는 단지를 알려 드릴까요? [네]" →
     ① 지금 접수 예정·접수 중인 공고 중 내 지역·자격에 맞는 곳 + 과거 같은 지역·비슷한 평형의 실제 당첨 가점 범위와 내 가점 비교(검증 전 표시, 순위 없음 — 접수일 순)
     ② 일반공급 vs 특별공급: 필요한 조건만 되묻기 → 유형별 뽑는 방식·내 조건·유리한 쪽과 이유·주의
     ③ 가점 올리는 방법: 1년 뒤·3년 뒤·결혼·출산·부모 부양 시나리오 표
     ④ 앞으로 오를 점수가 거의 없고 과거 범위와 차이가 크면 "청약 대신 매수 계획을 같이 볼까요? [네]" → 예산 맞춤 목록(길잡이 budget_apts)
     ⑤ 답마다 [챙겨 줘](접수일·가점 오르는 날 — 일주일 전·하루 전 알림)
   원칙
     - 가점·자격·추첨 비율은 모두 chungyak/cy-engine.js(CY.total·eligibility·bestSpecial·lottery·cutOf·noticeSido·bandOf) 그대로. 법 규칙을 새로 만들지 않아요.
     - 과거 당첨 가점 범위는 notices.json 의 cut(엔진이 미리 계산)만 읽어요. 과거 재현 검증 전이라 '검증 전'을 붙이고, 가능성 순위를 매기지 않아요.
     - 자료가 없는 칸은 비워 둬요(숫자를 지어내지 않음). 투자 권유·단정 없이 조건별 비교와 근거만.
     - 화면·저장은 이 휴대폰 안(내 비서 대화 줄 meta)뿐, 바깥 전송·비용 0원.
   브라우저 window.JDJ_ACY, node require 둘 다. 시험: node tools/assistant-cy-test.js </dev/null */
(function (root) {
  'use strict';
  /* 매수 계획 제안 기준: 앞으로 3년 동안 저절로 오르는 점수(무주택·통장 기간)가 4점 이하이고, 과거 당첨 범위 아래쪽보다 8점 이상 낮을 때 */
  const RULE = { years: 3, upMax: 4, gapMin: 8 };
  const REMIND = [7, 1];   // [챙겨 줘] 청약 일정 — 일주일 전·하루 전
  const BAND = ['60㎡ 이하', '60~85㎡', '85㎡ 초과'];
  const BUY_Q = '보유 현금과 대출로 살 수 있는 단지 알려 주세요';   // 길잡이 budget_apts(assets/guide-budget.js)로 분류되는 문장 — 시험에서 확인
  const esc0 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const d8 = s => String(s || '').replace(/\D/g, '').slice(0, 8);
  const iso = s => { s = d8(s); return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : ''; };
  const md = s => { s = d8(s); return s.length === 8 ? `${+s.slice(4, 6)}/${+s.slice(6, 8)}` : ''; };
  const ymDot = s => { s = String(s || ''); return s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : ''; };
  const dotD = s => { s = d8(s); return s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ''; };
  const shortSd = s => String(s || '').replace(/(특별자치시|특별자치도|특별시|광역시|통합특별시|도)$/, '');
  function addDays(isoS, n) { const d = new Date(isoS + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function addYears(isoS, n) { const d = new Date(isoS + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); }
  const pjson = v => { try { return JSON.parse(v || 'null'); } catch (e) { return null; } };

  /* ---------- 내 조건(이 휴대폰 안 값만) ---------- */
  /** 청약 가점 화면(chungyak/)이 저장한 값: jdj_cy(가점 답) · jdj_cy_e(특공 답) · jdj_cy_m(3대 실수 답 — 내 주소 시·도·시군구) */
  function profileFrom(st, CYE, today) {
    const g = k => { try { return st && st.getItem ? st.getItem(k) : null; } catch (e) { return null; } };
    const A = pjson(g('jdj_cy')), e = pjson(g('jdj_cy_e')) || {}, m = pjson(g('jdj_cy_m')) || {};
    if (!A || typeof A !== 'object') return null;
    let my = null, full = null;
    if (A.quick != null && /^\d{1,2}$/.test(String(A.quick)) && +A.quick <= 84) my = +A.quick;
    else if (A.birth) { try { full = { own: !!A.own, birth: A.birth, married: !!A.married, marDate: A.marDate || '', deps: +A.deps || 0, accDate: A.accDate || '', noAcc: !!A.noAcc, spAcc: A.spAcc || '', soldDate: A.soldDate || '', dep: A.dep || undefined }; my = CYE.CY.total(full, today).sum; } catch (x) { my = null; full = null; } }
    if (my == null) return null;
    const keep = {}; ['head', 'win', 'house', 'ever', 'kids', 'baby', 'tax', 'old'].forEach(k => { if (e[k] != null && e[k] !== '' && e[k] !== 'u') keep[k] = String(e[k]); });
    return { my, A: full, own: full ? full.own : !!A.own, married: full ? full.married : (A.married == null ? null : !!A.married), e: keep, sido: m.mySido ? CYE.sidoNorm(m.mySido) : '', sgg: m.mySgg || '', from: 'cy' };
  }
  /** 길잡이 대화(cy_where)의 답 → 같은 모양. a: 길잡이 칸(birth·married·homeown·deps·accd·csido·myscore·region) */
  function profileFromGuide(a, CYE, today) {
    if (!a) return null;
    const sido = a.csido ? CYE.sidoNorm(a.csido) : (a.region && a.region.sido) || '';
    const sgg = a.region && a.region.name && (!sido || !a.region.sido || CYE.sidoNorm(a.region.sido) === sido) ? a.region.name : '';
    if (a.myscore != null && a.myscore !== '' && /^\d{1,2}$/.test(String(a.myscore))) return { my: +a.myscore, A: null, own: a.homeown === 'y', married: a.married == null ? null : a.married === 'y', e: {}, sido, sgg, from: 'guide' };
    if (!a.birth || !a.accd) return null;
    const A = { own: a.homeown === 'y', birth: a.birth, married: a.married === 'y', marDate: a.marDate || '', deps: +a.deps || 0, accDate: a.accd, noAcc: false };
    let my; try { my = CYE.CY.total(A, today).sum; } catch (e) { return null; }
    return { my, A, own: A.own, married: A.married, e: {}, sido, sgg, from: 'guide' };
  }

  /* ---------- ① 먼저 제안 ---------- */
  function offer(P) {
    return { who: 'bot', id: 'cyo:' + P.my + ':' + Date.now().toString(36), cy: { k: 'offer', my: P.my } };
  }

  /* ---------- 지금 넣을 수 있는 공고 + 과거 당첨 가점 범위 ---------- */
  /** 접수 예정·접수 중만(발표 대기·마감은 지금 넣을 수 없어요) */
  function openNow(n, today) {
    const t = d8(today), sp = n.sp || [], rc = n.rc || [], r1 = n.r1 || [];
    const ends = [sp[1], rc[1], r1[1]].filter(Boolean).sort();
    return !!ends.length && t <= ends[ends.length - 1];
  }
  /** 첫 접수일(특별공급 또는 1순위) */
  function firstDay(n) { return [(n.sp || [])[0], (n.r1 || [])[0], (n.rc || [])[0]].filter(Boolean).sort()[0] || ''; }
  /** 내 주소와 공고 지역: 'here' 해당지역 · 'etc' 기타지역 · 'chk' 시·군 확인 · '' 모름 */
  function areaOf(P, n, CYE) {
    if (!P.sido) return '';
    const ns = CYE.noticeSido(n);
    if (ns !== CYE.sidoNorm(P.sido)) return 'etc';
    if (ns !== '전남광주통합특별시' && /특별시$|광역시$|특별자치시$/.test(ns)) return 'here';
    if (!P.sgg || !n.g) return 'chk';
    return CYE.sggCity(n.g) === CYE.sggCity(P.sgg) ? 'here' : 'chk';
  }
  /** 공고 한 곳의 면적대별 과거 범위·내 가점 비교 */
  function bandsOf(n, my, CYE) {
    const sd = CYE.noticeSido(n), by = {};
    (n.ty || []).forEach(t => { if (!t || !(+t[1] > 0)) return; const b = CYE.bandOf(+t[1]); by[b] = by[b] || { band: b, gen: 0 }; by[b].gen += +t[2] || 0; });
    return Object.keys(by).map(k => by[k]).sort((x, y) => x.band - y.band).map(o => {
      const out = { band: o.band, gen: o.gen, t: BAND[o.band] };
      if (n.k !== '민영') return Object.assign(out, { mode: 'pub' });          // 국민주택: 가점제가 아니라 납입 횟수·금액 순
      const lt = CYE.lottery(n.f, o.band, sd);
      if (lt.noGajum) return Object.assign(out, { mode: 'lot', lt: lt.txt });
      const p = CYE.cutOf(n, o.band);
      if (!p || !p.ok) return Object.assign(out, { mode: 'none', lt: lt.txt });   // 과거 자료 모자람 → 칸 비움
      const gap = my >= p.hi ? { w: 'up', n: my - p.hi } : my >= p.lo ? { w: 'in', n: p.hi - my } : { w: 'down', n: p.lo - my };
      return Object.assign(out, { mode: 'cut', lo: p.lo, hi: p.hi, scope: p.scope, nCx: p.nCx, nRows: p.nRows, from: p.from, to: p.to, gap, lt: lt.txt });
    });
  }
  const gapTxt = g => g.w === 'up' ? (g.n ? `범위 위쪽보다 ${g.n}점 높아요` : '범위 위쪽과 같아요') : g.w === 'in' ? `범위 안이에요(위쪽까지 ${g.n}점)` : `범위 아래쪽보다 ${g.n}점 낮아요`;
  /** 내 지역·자격에 맞는 공고 → { list, sido, nOpen, nOut:[{why,n}], others:[{sido,n}] } — 순서는 접수일 순(가능성 순위 아님) */
  function matches(P, rows, CYE, today) {
    const open = (rows || []).filter(n => n && n.no && openNow(n, today));
    const out = { list: [], sido: P.sido || '', nOpen: open.length, nOut: [], others: [] };
    const cnt = {}; open.forEach(n => { const s = CYE.noticeSido(n); cnt[s] = (cnt[s] || 0) + 1; });
    const inSd = P.sido ? open.filter(n => CYE.noticeSido(n) === CYE.sidoNorm(P.sido)) : open;
    let outPub = 0;
    inSd.forEach(n => {
      if (n.k === '국민' && P.own) { outPub++; return; }    // 국민주택(공공분양) 일반공급은 무주택세대구성원만(규칙 제27조)
      const bands = bandsOf(n, P.my, CYE), warn = [];
      const f = n.f || [];
      if (f.indexOf('투기과열지구') >= 0) warn.push('투기과열지구 — 1순위는 세대주이고, 최근 5년 안에 세대원 당첨 이력이 없어야 해요');
      else if (f.indexOf('조정대상지역') >= 0) warn.push('청약과열지역(조정대상지역) — 1순위는 세대주이고, 최근 5년 안에 세대원 당첨 이력이 없어야 해요');
      if (n.k === '국민') warn.push('공공분양이라 무주택이어야 하고 소득·자산 기준이 있어요(금액은 공고문)');
      if (P.own && n.k === '민영') warn.push('세대에 집이 있으면 가점이 낮게 잡혀 추첨 물량(무주택자 먼저 뽑은 뒤 남은 몫) 위주예요');
      if (f.indexOf('분양가상한제') >= 0) warn.push('분양가상한제 단지 — 전매제한·실거주 의무가 있을 수 있어요(공고문)');
      out.list.push({ n, bands, area: areaOf(P, n, CYE), first: firstDay(n), warn });
    });
    if (outPub) out.nOut.push({ why: '세대에 집이 있어 공공분양(국민주택) 일반공급은 뺐어요', n: outPub });
    out.list.sort((x, y) => String(x.first).localeCompare(String(y.first)) || String(x.n.n).localeCompare(String(y.n.n)));
    out.others = Object.keys(cnt).filter(s => !P.sido || s !== CYE.sidoNorm(P.sido)).map(s => ({ sido: s, n: cnt[s] })).sort((a, b) => (CYE.CAPITAL.indexOf(b.sido) >= 0) - (CYE.CAPITAL.indexOf(a.sido) >= 0) || b.n - a.n).slice(0, 3);
    return out;
  }
  /** 과거 범위가 있는 칸들의 아래쪽 값 가운데(내 가점과 차이 계산용) */
  function typicalLo(M) {
    const v = []; M.list.forEach(x => x.bands.forEach(b => { if (b.mode === 'cut') v.push(b.lo); }));
    if (!v.length) return null; v.sort((a, b) => a - b); return v[Math.floor((v.length - 1) / 2)];
  }
  function typicalHi(M) {
    const v = []; M.list.forEach(x => x.bands.forEach(b => { if (b.mode === 'cut') v.push(b.hi); }));
    if (!v.length) return null; v.sort((a, b) => a - b); return v[Math.floor((v.length - 1) / 2)];
  }

  /* ---------- 챙길 날 ---------- */
  function care(d, t, why) { return { who: 'bot', id: `care:${d}:cy:${why}`, care: { d, k: 'cy', t: String(t).slice(0, 30), rd: REMIND.slice() } }; }
  /** 맞는 공고 중 가장 가까운 접수일(오늘 뒤) */
  function careFirst(M, today, kind) {
    for (const x of M.list) {
      const n = x.n, sp = (n.sp || [])[0], r1 = (n.r1 || [])[0] || (n.rc || [])[0];
      const pick = kind === 'sp' ? (sp ? [sp, '특별공급 접수'] : null) : kind === 'r1' ? (r1 ? [r1, '1순위 접수'] : null) : [x.first, '청약 접수'];
      if (!pick || !pick[0]) continue;
      const d = iso(pick[0]); if (d && d > today) return care(d, `${pick[1]} ${String(n.n).replace(/\(.*?\)/g, '').trim()}`, kind || 'first');
    }
    return null;
  }

  /* ---------- 되묻기(필요한 것만) ---------- */
  const QS = {
    mar: { t: '혼인신고는 언제 하셨어요? 신혼부부 특별공급(혼인 7년 이내)을 보려고 여쭤봐요.', o: [['y7', '7년 이내예요'], ['old', '7년 넘었어요'], ['no', '미혼이에요']] },
    kids: { t: '미성년 자녀(태아 포함)는 몇 명인가요?', o: [['0', '없어요'], ['1', '1명'], ['2', '2명'], ['3', '3명 이상']] },
    baby: { t: '그중 2세 미만(태아 포함) 자녀가 있나요? 신생아 특별공급 자격이에요.', o: [['y', '네, 있어요'], ['n', '아니요']] },
    old: { t: '만 65세 이상 부모님(배우자 부모님 포함)을 같은 등본에 올리고 3년 이상 실제로 함께 살고 있나요?', o: [['y', '네'], ['n', '아니요']] },
    ever: { t: '세대원 모두 지금까지 집을 가진 적이 한 번도 없나요? 생애최초 특별공급 자격이에요.', o: [['y', '한 번도 없어요'], ['n', '가진 적 있어요']] },
    tax: { t: '근로·사업 소득세를 모두 합쳐 5년 이상 냈나요?', o: [['y', '네, 5년 이상'], ['n', '아니요'], ['u', '잘 모르겠어요']] },
    head: { t: '지금 세대주인가요? 노부모 부양 특별공급과 투기과열지구 1순위에 필요해요.', o: [['y', '네, 세대주예요'], ['n', '아니요']] },
    inc: { t: '우리 가구 한 달 소득이 도시근로자 평균(전년도 가구원 수별)과 비교해 어느 정도인가요? 몰라도 괜찮아요.', o: [['100', '평균 이하'], ['140', '평균의 1.4배 이하'], ['160', '평균의 1.6배 이하'], ['over', '그보다 많아요'], ['u', '잘 모르겠어요']] }
  };
  /* 되묻기 이유 한 줄(대표 12/5 12:09) — 어떤 특별공급 자격·순위가 갈리는지 */
  const WHY = {
    mar: '혼인 7년 안이면 신혼부부 특별공급을 넣을 수 있어서, 넣을 수 있는 물량이 달라져요',
    kids: '자녀 수에 따라 다자녀 특별공급(미성년 2명 이상) 자격과 배점이 달라져요',
    baby: '2세 미만 자녀가 있으면 신생아 특별공급(우선 공급)을 넣을 수 있어요',
    old: '만 65세 이상 부모님을 3년 이상 모셨으면 노부모 부양 특별공급을 넣을 수 있고, 일반공급 가점 부양가족에도 들어가요',
    ever: '세대원 모두 집을 가진 적이 없으면 생애최초 특별공급(추첨)을 넣을 수 있어요',
    tax: '생애최초 특별공급은 소득세를 5년 이상 낸 사람만 넣을 수 있어요',
    head: '노부모 부양 특별공급과 투기과열지구 1순위는 세대주여야 해서 넣을 수 있는 곳이 달라져요',
    inc: '특별공급은 소득 기준(도시근로자 평균의 1.4~1.6배 등)을 넘으면 넣을 수 없어서 자격이 갈려요',
    sido: '해당 지역에 사는 사람에게 먼저 공급해서(해당지역 우선), 시·도에 따라 당첨 기회가 달라져요'
  };
  /** 다음에 물을 칸(없으면 null) — 이미 아는 값은 다시 묻지 않음 */
  function nextAsk(P, M) {
    if (P.own) return null;                                       // 특별공급은 모두 무주택세대구성원 — 물을 필요 없음
    const e = P.e || {};
    if (P.married == null && e.mar == null) return 'mar';
    if (e.kids == null) return 'kids';
    if (+e.kids > 0 && e.baby == null) return 'baby';
    if (e.old == null) return 'old';
    if (e.ever == null) return 'ever';
    if (e.ever === 'y' && e.tax == null) return 'tax';
    const tg = M && M.list.some(x => (x.n.f || []).some(f => /투기과열|조정대상/.test(f)));
    if (e.head == null && (e.old === 'y' || tg)) return 'head';
    const incT = e.baby === 'y' || e.ever === 'y' || married7(P);
    if (incT && e.inc == null) return 'inc';
    return null;
  }
  function married7(P) {
    const e = P.e || {};
    if (e.mar) return e.mar === 'y7';
    if (!P.married) return false;
    if (P.A && P.A.marDate) { const m = P.A.marDate.replace(/-/g, ''); return +m.slice(0, 4) >= +String(P.today || '').slice(0, 4) - 7; }
    return true;
  }
  function askMsg(key) { const q = QS[key]; return { who: 'bot', id: 'cyq:' + key + ':' + Date.now().toString(36), cy: { k: 'ask', key, t: q.t, o: q.o, why: WHY[key] ? '이걸 여쭤보는 이유: ' + WHY[key] : '' } }; }
  /** 답 넣기 → 새 P */
  function setAns(P, key, v) {
    const Q = QS[key]; if (!Q || !Q.o.some(o => o[0] === v)) return P;
    const e = Object.assign({}, P.e || {}); e[key] = v;
    if (key === 'kids' && v === '0') e.baby = 'n';
    if (key === 'ever' && v === 'n') e.tax = e.tax || 'n';
    return Object.assign({}, P, { e });
  }

  /* ---------- ② 일반공급 vs 특별공급 ---------- */
  function engineA(P) {
    if (P.A) return P.A;
    const e = P.e || {}, today = P.today;
    const a = { quick: P.my, own: !!P.own };
    if (e.mar === 'y7') { a.married = true; a.marDate = addYears(today, -1); }     // 7년 이내라고만 답함 → 판정용(7년 이내 여부만 씀)
    else if (e.mar === 'old') { a.married = true; a.marDate = addYears(today, -8); }
    else if (e.mar === 'no') a.married = false;
    else a.married = P.married == null ? null : !!P.married;
    return a;
  }
  const INC_LIM = { new: 140, first: 160, baby: 160 };   // 민영주택 소득 기준 상한(맞벌이 신혼 160%) — cy-engine INCOME_PCT 문장과 같은 값
  const INC_TOP = { '100': 100, '140': 140, '160': 160, over: 999 };
  function supply(P, M, CYE, today) {
    const a = engineA(P), e0 = P.e || {};
    const e = { kind: 'p', sido: P.sido || '서울특별시', reg: 'u', size: 0, dep: '', cnt: '', head: e0.head || 'u', win: 'u', house: P.own ? '1' : '0', ever: e0.ever || 'u',
      kids: String(e0.kids || 0), baby: e0.baby === 'y' ? 'y' : 'n', tax: e0.tax || 'u', old: e0.old === 'y' ? 'y' : 'n', inst: 'n', reloc: 'n', pb: '' };
    const ref = new Date(today + 'T00:00:00');
    const rows = CYE.eligibility(a, e, ref);
    const pick = ['new', 'first', 'baby', 'multi', 'old'];
    const sp = rows.filter(r => r.k === '특별공급' && pick.indexOf(r.id) >= 0);
    const best = CYE.bestSpecial(rows, a, e, P.my).filter(r => pick.indexOf(r.id) >= 0);
    const lo = typicalLo(M), hi = typicalHi(M), inc = INC_TOP[e0.inc];
    const short = t => t === CYE.INCOME_TXT ? '소득·자산 기준은 공고문에서 확인해요' : t;
    const show = r => { const it = r.items.map(short); if (r.g === 'ok') return '조건을 채웠어요'; if (r.g === 'no') return '어려워요 — ' + it[0]; return it.length === 1 && r.items[0] === CYE.INCOME_TXT ? '조건을 채웠어요 — ' + it[0] : `확인할 것 ${it.length}가지 — ${it[0]}`; };
    const HOW = { baby: '소득 구간별로 물량을 나눠 먼저 공급해요(세부 선정 방식은 공고문)' };
    const T = [];
    T.push({ t: '일반공급 가점제', how: '청약 가점이 높은 순으로 뽑아요', me: lo == null ? `내 가점 ${P.my}점(비교할 과거 범위 없음)` : `내 가점 ${P.my}점 · 맞는 공고의 과거 범위 가운데 ${lo}~${hi}점`, g: P.own ? 'chk2' : 'ok' });
    const lt0 = M.list[0] ? CYE.lottery(M.list[0].n.f, 1, CYE.noticeSido(M.list[0].n)) : CYE.lottery([], 1, P.sido || '서울특별시');
    T.push({ t: '일반공급 추첨제', how: `면적대·지역마다 비율이 달라요 — 예: 60~85㎡ ${lt0.txt}`, me: P.own ? '추첨 물량의 75%는 무주택자에게 먼저 가요(규제지역·수도권·광역시)' : '가점과 관계없이 같은 기회예요(무주택자 먼저)', g: 'ok' });
    sp.forEach(r => {
      let me = show(r);
      if (r.g !== 'no' && INC_LIM[r.id] && inc && inc > INC_LIM[r.id]) me += ` · 소득이 기준(${INC_LIM[r.id]}%)보다 높으면 우선 물량에서 빠지고, 남은 추첨 물량(자산 기준 충족)만 기대할 수 있어요`;
      T.push({ t: r.t, how: HOW[r.id] || String(r.how || '').split(/\.\s/)[0].replace(/[.]$/, ''), me, g: r.g, inc: r.inc || '' });
    });
    /* 유리한 쪽 — 조건별 비교(단정하지 않음) */
    /* 노부모 부양 특별공급은 가점 순이라, 내 가점이 과거 범위 아래쪽보다 낮으면 뒤로(자격은 그대로 표에 보여 줌) */
    /* 소득이 우선 물량 기준을 넘으면 남은 추첨 물량만이라 맨 뒤로 */
    const over = r => !!(INC_LIM[r.id] && inc && inc > INC_LIM[r.id]), oldLow = r => r.id === 'old' && lo != null && P.my < lo;
    const ok0 = best.filter(r => r.g !== 'no');
    const ok = ok0.filter(r => !over(r) && !oldLow(r)).concat(ok0.filter(r => !over(r) && oldLow(r)), ok0.filter(over));
    let head, why = [];
    if (P.own) {
      head = '세대에 집이 있어 특별공급은 어려워요 — 일반공급(특히 추첨 물량)이 현실적인 길이에요';
      why.push('특별공급은 모두 무주택세대구성원만 신청할 수 있어요(규칙 제40~43·46조, 제35조의3)');
    } else if (!ok.length) {
      head = '지금 조건이면 일반공급이 맞아요 — 특별공급은 자격에 걸리는 게 있어요';
      sp.filter(r => r.g === 'no').slice(0, 3).forEach(r => why.push(`${r.t}: ${r.items[0]}`));
    } else {
      const top = ok[0], strong = lo != null && P.my >= hi;
      if (strong) {
        head = `가점이 과거 범위 위쪽 이상이라 일반공급 가점제로도 겨뤄 볼 만해요 — ${top.t}도 함께 넣을 수 있어요`;
        why.push('같은 단지에 특별공급과 일반공급을 함께 신청할 수 있어요(특별공급 발표가 먼저이고, 특별공급에 당첨되면 일반공급 신청은 무효예요)');
        why.push('특별공급 당첨은 원칙적으로 세대당 평생 한 번이라, 가점으로 겨룰 수 있으면 아껴 두는 방법도 있어요');
      } else {
        head = `이 조건이면 ${top.t}이 유리해 보여요`;
        why.push(top.why);
        if (lo != null) why.push(P.my < lo ? `일반공급 가점제는 맞는 공고의 과거 범위 아래쪽(가운데 값 ${lo}점)보다 ${lo - P.my}점 낮아요` : `일반공급 가점제는 과거 범위 안(가운데 값 ${lo}~${hi}점)이라 경쟁이 있어요`);
        if (ok[1]) why.push(`${ok[1].t}도 조건이 맞아요 — 한 단지에는 특별공급 한 유형만 신청할 수 있어요`);
      }
    }
    const warn = ['소득·자산 기준 금액은 해마다 바뀌어 입주자모집공고문이 기준이에요', '특별공급 당첨은 원칙적으로 세대당 평생 한 번이에요(예외는 공고문)', '자격 판정은 공고일 기준 등본·소득 서류로 다시 확인해요'];
    if (e0.inc === 'u' || e0.inc == null) warn.unshift('소득을 모르면 우선 물량 해당 여부를 정할 수 없어요 — 건강보험료 납부액으로 대략 확인할 수 있어요');
    return { who: 'bot', id: 'cys:' + Date.now().toString(36), cy: { k: 'supply', head, rows: T, why: why.filter(Boolean), warn, law: '주택공급에 관한 규칙(국토교통부령 제1635호, 2026. 11. 24. 시행) 제28·35조의3·40·41·43·46조', asOf: today } };
  }

  /* ---------- ③ 가점 올리는 방법 ---------- */
  function scenarios(P, CYE, today) {
    if (!P.A) return null;
    const CY = CYE.CY, A = P.A, at = (o, d) => CY.total(Object.assign({}, A, o || {}), d || today);
    const now = at(), rows = [];
    const add = (t, r, what, ok) => rows.push({ t, sum: r.sum, d: r.sum - now.sum, h: r.h.pts, dp: r.d.pts, c: r.c.pts, what, ok: ok !== false });
    add('지금', now, `무주택 ${now.h.pts} · 부양가족 ${now.d.pts} · 통장 ${now.c.pts}`);
    const y1 = at(null, addYears(today, 1)), y3 = at(null, addYears(today, 3));
    add('1년 뒤(지금 그대로)', y1, '무주택 기간·통장 가입 기간이 늘어요');
    add('3년 뒤(지금 그대로)', y3, '무주택 기간·통장 가입 기간이 늘어요');
    if (!A.married) {
      const m = at({ married: true, marDate: today, deps: (+A.deps || 0) + 1 });
      add('결혼하면(지금 혼인신고)', m, '배우자가 부양가족 1명으로 늘어요' + (m.h.pts > now.h.pts ? ' · 만 30세 전 혼인이면 무주택 기간을 혼인신고일부터 세요' : '') + ' · 배우자 통장이 있으면 최대 3점 더');
    }
    const kid = at({ deps: (+A.deps || 0) + 1 });
    add('아이가 생기면(1명)', kid, '자녀(태아 포함)가 부양가족 1명으로 늘어요');
    if (!A.married) { const mk = at({ married: true, marDate: today, deps: (+A.deps || 0) + 2 }, addYears(today, 1)); add('결혼하고 1년 뒤 아이 1명', mk, '부양가족 2명 늘고 기간 점수도 올라요'); }
    const par = at({ deps: (+A.deps || 0) + 2 }, addYears(today, 3));
    add('부모님 두 분과 3년 함께 살면', par, '부모님은 같은 등본에서 3년 이상 함께 살아야 부양가족이에요(3년 뒤 기준)');
    /* 가점이 오르는 다음 날(지금 그대로일 때) */
    let next = null;
    for (let i = 1; i <= 400; i++) { const d = addDays(today, i); const s = at(null, d).sum; if (s > now.sum) { next = { d, sum: s }; break; } }
    const cap = [];
    if (now.h.pts >= 32) cap.push('무주택 기간 점수는 이미 최고(32점)예요');
    if (now.c.pts >= 17) cap.push('통장 점수는 이미 최고(17점)예요');
    if (now.d.pts >= 35) cap.push('부양가족 점수는 이미 최고(35점)예요');
    if (A.own) cap.push('세대에 집이 있는 동안은 무주택 기간 점수가 0점이에요');
    return { now: now.sum, rows, next, up3: y3.sum - now.sum, cap };
  }
  function scenMsg(S, today) {
    return { who: 'bot', id: 'cyg:' + Date.now().toString(36), cy: { k: 'scen', now: S.now, rows: S.rows, next: S.next, cap: S.cap, asOf: today,
      note: ['결혼·출산·부모 부양은 가점 때문에 정할 일이 아니라, 생길 때 점수가 이렇게 바뀐다는 계산이에요', '부양가족은 같은 등본에 올라 있고 실제로 함께 살아야 인정돼요(2027. 11. 25. 이후 공고부터 30세 이상 자녀는 3년 동거)'],
      law: '주택공급에 관한 규칙 별표 1(가점제 적용기준) — 집예보 청약 가점 계산과 같은 표' } };
  }
  /** ④ 매수 계획 제안 조건 */
  function buyCheck(P, S, M) {
    const lo = typicalLo(M);
    if (lo == null) return null;
    const up = S ? S.up3 : null, gap = lo - P.my;
    if (up == null) return null;
    if (up <= RULE.upMax && gap >= RULE.gapMin) return { up, gap, lo };
    return null;
  }
  function buyMsg(b) {
    return { who: 'bot', id: 'cyb:' + Date.now().toString(36), cy: { k: 'buy', up: b.up, gap: b.gap, lo: b.lo, years: RULE.years } };
  }

  /* ---------- 흐름 ---------- */
  /** [네]를 누른 뒤: 지역을 모르면 지역부터, 알면 ① 공고 카드 + 챙길 날 → 이어서 되묻기 또는 ② ③ ④ */
  function start(P, rows, CYE, today) {
    P = Object.assign({}, P, { today });
    if (!P.sido) return { P, msgs: [sidoAsk(rows, CYE, today)] };
    const M = matches(P, rows, CYE, today), out = [matchMsg(P, M, today)];
    const c1 = careFirst(M, today); if (c1) out.push(c1);
    return { P, msgs: out.concat(cont(P, M, CYE, today, true)) };
  }
  function sidoAsk(rows, CYE, today) {
    const cnt = {}; (rows || []).filter(n => openNow(n, today)).forEach(n => { const s = CYE.noticeSido(n); cnt[s] = (cnt[s] || 0) + 1; });
    const o = Object.keys(cnt).sort((a, b) => (CYE.CAPITAL.indexOf(b) >= 0) - (CYE.CAPITAL.indexOf(a) >= 0) || cnt[b] - cnt[a]).slice(0, 5).map(s => [s, `${shortSd(s)} ${cnt[s]}곳`]);
    return { who: 'bot', id: 'cyq:sido:' + Date.now().toString(36), cy: { k: 'ask', key: 'sido', t: '어느 시·도에 청약을 넣을 생각이세요? 주민등록 주소가 있는 곳이 보통 유리해요(해당지역 우선).', o: o.concat([['all', '전국 보기']]), why: '이걸 여쭤보는 이유: ' + WHY.sido } };
  }
  /** 되묻기가 남았으면 질문, 다 모였으면 ② ③ ④ + 챙길 날 */
  function cont(P, M, CYE, today, first) {
    const k = nextAsk(P, M);
    if (k) return (first ? [{ who: 'bot', id: 'cyl:' + Date.now().toString(36), cy: { k: 'lead', t: P.own ? '' : '이어서 일반공급과 특별공급 중 어느 쪽이 맞는지 볼게요. 꼭 필요한 것만 여쭤볼게요.' } }] : []).concat([askMsg(k)]);
    const out = [supply(P, M, CYE, today)];
    const c2 = careFirst(M, today, P.own ? 'r1' : 'sp') || careFirst(M, today, 'r1'); if (c2) out.push(Object.assign(c2, { id: c2.id + ':s' }));
    const S = scenarios(P, CYE, today);
    if (S) {
      out.push(scenMsg(S, today));
      if (S.next && S.next.d > today) out.push(care(S.next.d, `청약 가점 ${S.next.sum}점 되는 날`, 'up'));
    } else out.push({ who: 'bot', id: 'cyl:q:' + Date.now().toString(36), cy: { k: 'lead', t: '가점만 바로 넣으셔서 항목별 점수를 몰라요. 청약 가점 화면에서 질문에 답하시면 1년 뒤·결혼·출산 때 점수를 계산해 드려요.', link: { t: '청약 가점 질문에 답하기', href: 'chungyak/' } } });
    const b = buyCheck(P, S, M); if (b) out.push(buyMsg(b));
    return out;
  }
  /** 되묻기 답 → { P, msgs } */
  function answer(P, key, v, rows, CYE, today) {
    if (key === 'sido') { const P2 = Object.assign({}, P, { sido: v === 'all' ? '' : CYE.sidoNorm(v), sidoAll: v === 'all' }); if (v === 'all') { const M = matches(P2, rows, CYE, today), out = [matchMsg(P2, M, today)]; const c1 = careFirst(M, today); if (c1) out.push(c1); return { P: P2, msgs: out.concat(cont(P2, M, CYE, today, true)) }; } return start(P2, rows, CYE, today); }
    const P2 = setAns(Object.assign({}, P, { today }), key, v);
    const M = matches(P2, rows, CYE, today);
    return { P: P2, msgs: cont(P2, M, CYE, today, false) };
  }

  /* ---------- 공고 카드 ---------- */
  function matchMsg(P, M, today) {
    const items = M.list.slice(0, 8).map(x => ({ no: x.n.no, n: x.n.n, u: x.n.u || '', loc: `${shortSd(x.n.sd)} ${x.n.g || ''}`.trim(), k: x.n.k === '민영' ? '민영' : '공공분양', area: x.area,
      sch: [(x.n.sp || [])[0] ? `특별공급 ${md(x.n.sp[0])}` : '', (x.n.r1 || [])[0] ? `1순위 ${md(x.n.r1[0])}` : (x.n.rc || [])[0] ? `접수 ${md(x.n.rc[0])}` : '', x.n.pw ? `발표 ${md(x.n.pw)}` : ''].filter(Boolean).join(' · '),
      bands: x.bands.map(b => ({ t: b.t, mode: b.mode, lo: b.lo, hi: b.hi, gap: b.gap ? gapTxt(b.gap) : '', basis: b.mode === 'cut' ? `${b.scope} 과거 ${b.nCx}개 단지·${b.nRows}개 주택형(${ymDot(b.from)}~${ymDot(b.to)})` : '', lt: b.lt || '' })), warn: x.warn.slice(0, 2) }));
    const sdT = M.sido ? shortSd(M.sido) : '전국';
    let head;
    if (M.list.length) head = `${sdT}에서 지금 넣을 수 있는 공고 ${M.list.length}곳이에요 — 내 가점 ${P.my}점과 과거 당첨 가점 범위를 나란히 놓았어요`;
    else head = `${sdT}에는 지금 넣을 수 있는(접수 예정·접수 중) 공고가 없어요`;
    const ranges = []; M.list.forEach(x => x.bands.forEach(b => { if (b.mode === 'cut') ranges.push(b); }));
    const froms = ranges.map(b => b.from).sort(), tos = ranges.map(b => b.to).sort();
    return { who: 'bot', id: 'cym:' + Date.now().toString(36), cy: { k: 'match', head, my: P.my, items, more: Math.max(0, M.list.length - 8), out: M.nOut, others: M.list.length ? [] : M.others.map(o => `${shortSd(o.sido)} ${o.n}곳`),
      asOf: `공고 ${dotD(today)} 기준(청약홈)` + (ranges.length ? ` · 당첨 결과 ${ymDot(froms[0])}~${ymDot(tos[tos.length - 1])}` : ''),
      basis: '과거 당첨 가점 범위는 청약홈에 공개된 같은 지역·같은 면적대 과거 단지의 해당지역 최저 당첨 가점을 모아, 가운데 절반이 들어간 구간이에요.' } };
  }

  /* 청약홈 실제 당첨 결과. 점수 파일에는 타입 코드가 없어서 같은 전용면적의 주택형은 합쳐 보여 줌. */
  function historyIntent(text) {
    const t = String(text || '');
    if (!/청약|분양/.test(t) || /내\s*(?:청약\s*)?(?:가점|점수|당첨)|무주택\s*\d|부양가족\s*\d|통장\s*\d|가점\s*(?:확인|계산)|대출|양도세/.test(t)) return false;
    if (/최근|지난|과거|끝난|완료|마감|단지별|주택형별|최저|최고|커트라인|당첨선/.test(t) && /가점|점수|몇\s*점|커트라인|당첨선/.test(t)) return true;
    return /당첨/.test(t) && /몇\s*점|얼마나\s*필요|가점이?\s*(?:얼마|어느\s*정도)/.test(t);
  }
  function historySubregion(text, sido, region, districts) {
    if (sido.id !== 's04' || region.kind !== 'sido' || /전남광주|광주\s*[··ㆍ및와]\s*전남|전남\s*[··ㆍ및과]\s*광주/.test(text)) return null;
    const gwangju = /광주/.test(text), jeonnam = /전남|전라남도/.test(text);
    if (gwangju === jeonnam) return null;
    const city = new Set(['동구', '서구', '남구', '북구', '광산구']);
    return { label: gwangju ? '광주' : '전남', districts: Object.values(districts).filter(d => d.sido === sido.name && city.has(d.name) === gwangju).map(d => d.name) };
  }
  function historyScore(t) {
    const m = /^(?:(?:제|내)\s*(?:청약\s*)?(?:가점|점수)(?:은|는|이)?\s*)?(\d{1,2})\s*(?:점)?\s*(?:이에요|예요|입니다|이야)?[.!?]?$/u.exec(String(t || '').trim());
    return m ? +m[1] : null;
  }
  function historyData(rows, notices, opt) {
    const from = `${+opt.today.slice(0, 4) - 1}${opt.today.slice(5, 7)}`;
    const to = opt.today.replace(/-/g, '').slice(0, 6), end = d8(opt.today);
    const byNo = new Map((notices || []).map(n => [String(n.no), n])), results = new Map();
    const range = (lo, hi) => lo === hi ? `${lo}점` : `${lo}~${hi}점`;
    for (const r of rows || []) {
      const [loc, name, ym, area, , region, low, , high, , no] = r;
      const id = String(no), n = byNo.get(id), lo = Number(low), hi = Number(high);
      if (!/^\d{10}$/.test(id) || !/^\d{6}$/.test(ym) || ym < from || ym > to || region !== 'h' || (n && n.pw && n.pw > end)) continue;
      if (!name || !loc || (opt.districts.length && !opt.districts.includes(loc)) || !(+area > 0) || (opt.area && +area !== opt.area)) continue;
      if (low == null || high == null || !Number.isInteger(lo) || !Number.isInteger(hi) || lo <= 0 || hi < lo || hi > 84) continue;
      const key = +area;
      if (!results.has(id)) results.set(id, { id, name, loc, ym, announced: n && /^\d{8}$/.test(n.pw) ? n.pw : '', sizes: new Map() });
      const a = results.get(id).sizes;
      const old = a.get(key);
      a.set(key, old ? { lo: Math.min(old.lo, lo), hi: Math.max(old.hi, hi), count: old.count + 1 } : { lo, hi, count: 1 });
    }
    const ordered = [...results.values()].sort((a, b) => (b.announced || b.ym + '00').localeCompare(a.announced || a.ym + '00') || b.id.localeCompare(a.id));
    const items = ordered.slice(0, 3).map(x => {
      const n = byNo.get(x.id), sizes = [...x.sizes].sort(([a], [b]) => a - b).map(([area, r]) => ({ area, lo: r.lo, text: range(r.lo, r.hi), types: r.count }));
      const groups = [...x.sizes.values()], lo = Math.min(...groups.map(r => r.lo)), hi = Math.max(...groups.map(r => r.hi));
      const special = (n && Array.isArray(n.ty) ? n.ty : []).filter(r => +r[3] > 0).map(r => {
        const type = /[A-Z]$/i.exec(r[0]);
        return { label: `${Math.floor(+r[1])}㎡${type ? type[0] : ''}`, count: +r[3] };
      });
      const official = 'https://www.applyhome.co.kr/ai/aia/selectAPTLttotPblancDetail.do?houseManageNo=' + x.id + '&pblancNo=' + x.id;
      return { id: x.id, name: x.name, loc: x.loc, at: x.announced ? `${dotD(x.announced)} 발표` : `${ymDot(x.ym)} 공고`,
        link: n ? `cy/${x.id}/` : official, official, sizes, lo, span: range(lo, hi), special, total: special.reduce((s, r) => s + r.count, 0) };
    });
    return { k: 'history', label: opt.label, sido: opt.sido, area: opt.area || 0, from: ymDot(from), to: ymDot(to), items, count: ordered.length, unavailable: !!opt.unavailable };
  }
  function historyHtml(c, e, href) {
    const region = c.label + (c.area ? ` 전용 ${c.area}㎡` : '');
    const form = `chungyak/?sido=${encodeURIComponent(c.sido || '')}`;
    const compare = c.score != null;
    const gap = lo => c.score === lo ? '최저점과 같아요' : c.score > lo ? `최저점보다 ${c.score - lo}점 높아요` : `최저점보다 ${lo - c.score}점 낮아요`;
    const list = c.items.map(x => `<li><div class="cyj-h"><a style="text-decoration:underline" href="${e(href(x.link))}">${e(x.name)}</a><b>${e(x.span)}</b></div>`
      + `<div class="cyj-s">${e(x.loc)} · ${e(x.at)}</div><ul class="cyj-b">${x.sizes.map(a => `<li>${e(a.area)}㎡${a.types > 1 ? `대(${e(a.types)}개 주택형)` : ''} ${e(a.text)}${compare ? `<span class="cyj-g">${e(gap(a.lo))}</span>` : ''}</li>`).join('')}</ul>`
      + (x.total ? `<div class="cyj-s"><b>특별공급 ${e(x.total)}세대</b> ${x.special.map(s => `${e(s.label)} ${e(s.count)}세대`).join(' · ')}</div>` : '')
      + `<div class="cyj-s"><a href="${e(x.official)}" target="_blank" rel="noopener">특별공급 유형별 배정·신청 자격 공고 보기</a></div></li>`).join('');
    const head = compare ? `내 ${c.score}점으로 ${region} 과거 당첨 가점과 비교했어요` : `${region} 최근 청약 당첨 가점`;
    const note = c.unavailable ? '청약홈 결과 자료를 지금 불러오지 못했어요. 잠시 뒤 다시 물어보거나 청약홈에서 확인해 주세요.' : '이 조건에 해당하는 공개 가점제 당첨 결과를 최근 1년 자료에서 찾지 못했어요. 면적이나 지역을 넓혀 살펴볼 수 있어요.';
    return `<div class="gb bot am hy cy"><h3>${e(head)}</h3>${list ? `<p class="bd">청약홈 일반공급 가점제 해당지역 당첨자 최저~최고점이에요. ${e(c.from)}~${e(c.to)} 공고 ${e(c.count)}곳 중 최근 ${e(c.items.length)}곳을 보여 드려요.</p><ol class="cyj">${list}</ol>` : `<p class="bd">${e(note)}</p>`}`
      + (list ? '<p class="hy-m">특별공급은 유형마다 자격과 선정 방식이 달라요. 신혼부부는 혼인 기간과 소득, 생애최초는 세대의 주택 소유 이력과 소득, 신생아는 출생 시점, 다자녀는 자녀 수, 노부모 부양은 부양 기간과 세대주 요건 등을 공고별로 확인해요. 일반공급 추첨 물량도 별도로 확인할 수 있어요.</p><p class="hy-m">과거 당첨 결과이며 앞으로의 당첨이나 신청 자격은 공고와 경쟁에 따라 달라져요.</p>' : '')
      + (!compare && list ? '<p class="bd">현재 청약 가점이 몇 점인가요? 점수를 알려 주시면 위 단지들의 최저점과 비교해 드릴게요.</p>' : '')
      + `<div class="ac"><a class="p" href="${e(href(form + '#wiz'))}">청약 가점 확인하기</a><a href="${e(href(form + (compare ? '&score=' + c.score + '#gen' : '#quickBox')))}">청약 당첨 가능성 확인하기</a></div></div>`;
  }

  /* ---------- 화면 ---------- */
  const AREA = { here: '내 주소 기준 해당지역', etc: '기타지역(해당지역 다음 순서)', chk: '같은 시·도 — 해당지역인지 시·군 확인', '': '' };
  function html(c, h) {
    const e = (h && h.esc) || esc0, href = (h && h.href) || (x => x), done = c.done;
    const btn = (v, t, p) => `<button type="button"${p ? ' class="p"' : ''} data-cy="${e(v)}"${done ? ' disabled' : ''}>${e(t)}</button>`;
    const chosen = done ? `<span class="ok">${e(done)} ✓</span>` : '';
    if (c.k === 'history') return historyHtml(c, e, href);
    if (c.k === 'offer') return `<div class="gb bot am cy"><span class="k of">청약 다음 단계</span><h3>이 가점(${e(c.my)}점)으로 당첨 가능성이 있는 단지를 알려 드릴까요?</h3><p class="bd">지금 접수 예정·접수 중인 공고 중 내 지역·자격에 맞는 곳을 고르고, 과거 같은 지역·비슷한 평형의 실제 당첨 가점과 나란히 보여 드려요.</p>${done ? chosen : `<div class="ac">${btn('go', '네', 1)}${btn('no', '나중에')}</div>`}</div>`;
    if (c.k === 'lead') return c.t ? `<div class="gb bot hy"><span class="who">내 비서</span>${e(c.t)}${c.link ? `<div class="ac"><a class="p" href="${e(href(c.link.href))}">${e(c.link.t)} ›</a></div>` : ''}</div>` : '';
    if (c.k === 'ask') return `<div class="gb bot hy cy"><span class="who">내 비서</span>${e(c.t)}${c.why ? `<p class="hy-m hy-why">${e(c.why)}</p>` : ''}${done ? `<div>${chosen}</div>` : `<div class="ac">${c.o.map(o => btn('a:' + c.key + ':' + o[0], o[1])).join('')}</div>`}</div>`;
    if (c.k === 'match') {
      const it = c.items.map(x => `<li><div class="cyj-h"><a href="${e(href('cy/' + x.no + '/'))}">${e(x.n)}</a><span class="cyj-k">${e(x.k)}</span></div>`
        + `<div class="cyj-s">${e(x.loc)}${x.sch ? ' · ' + e(x.sch) : ''}</div>${x.area ? `<div class="cyj-s">${e(AREA[x.area])}</div>` : ''}`
        + `<ul class="cyj-b">${x.bands.map(b => `<li><b>${e(b.t)}</b>${b.mode === 'cut' ? `<span class="cyj-r">과거 당첨 가점 ${e(b.lo === b.hi ? b.lo + '점' : b.lo + '~' + b.hi + '점')} <i class="cyj-v">검증 전</i></span><span class="cyj-g">내 ${e(c.my)}점 — ${e(b.gap)}</span><small>${e(b.basis)}</small>`
          : b.mode === 'lot' ? `<span class="cyj-r">추첨제만(가점 순위 없음)</span><small>${e(b.lt)}</small>` : b.mode === 'pub' ? `<span class="cyj-r">공공분양 — 납입 횟수·금액 순으로 뽑아요(가점제 아님)</span>` : `<span class="cyj-r"></span><small>과거 자료가 모자라 범위를 비워 뒀어요</small>`}</li>`).join('')}</ul>`
        + (x.warn.length ? `<p class="cyj-w">${x.warn.map(e).join('<br>')}</p>` : '') + '</li>').join('');
      return `<div class="gb bot am hy cy"><span class="k of">공고와 내 가점</span><h3>${e(c.head)}</h3>${it ? `<ol class="cyj">${it}</ol>` : ''}`
        + (c.more ? `<p class="hy-m">이 밖에 ${e(c.more)}곳은 청약 공고 목록에서 볼 수 있어요.</p>` : '') + ((c.out || []).length ? `<p class="hy-m">${c.out.map(o => e(o.why) + ' ' + e(o.n) + '곳').join(' · ')}</p>` : '')
        + ((c.others || []).length ? `<p class="hy-m"><b>공고가 있는 곳</b> ${c.others.map(e).join(' · ')}</p>` : '')
        + `<p class="hy-m"><b>순서</b> 접수일이 빠른 순이에요. 당첨 가능성 순위가 아니에요.</p><p class="hy-m"><b>검증 전</b> ${e(c.basis)} 과거에 이 범위가 실제 결과를 얼마나 맞혔는지 아직 검증하는 중이라 참고로만 보세요. 실제 당첨은 그 단지의 경쟁에 따라 달라요.</p>`
        + `<p class="hy-m"><b>기준</b> ${e(c.asOf)}</p><div class="ac"><a class="p" href="${e(href('cy/'))}">청약 공고 전체 보기 ›</a><a href="${e(href('chungyak/'))}">가점 자세히 ›</a></div></div>`;
    }
    if (c.k === 'supply') return `<div class="gb bot am hy cy"><span class="k hi">일반공급 vs 특별공급</span><h3>${e(c.head)}</h3>`
      + `<ol class="cyj">${c.rows.map(r => `<li class="g-${e(r.g)}"><div class="cyj-h"><b>${e(r.t)}</b><span class="cyj-k ${r.g === 'ok' ? 'ok' : r.g === 'no' ? 'no' : 'ck'}">${r.g === 'ok' ? '해당' : r.g === 'no' ? '어려움' : '확인 필요'}</span></div><div class="cyj-s"><b>뽑는 방식</b> ${e(r.how)}</div><div class="cyj-s"><b>내 조건</b> ${e(r.me)}</div>${r.inc ? `<small>${e(r.inc)}</small>` : ''}</li>`).join('')}</ol>`
      + (c.why.length ? `<p class="hy-m"><b>이유</b> ${c.why.map(e).join(' · ')}</p>` : '') + `<p class="hy-m"><b>주의</b> ${c.warn.map(e).join(' · ')}</p><p class="hy-m"><b>근거</b> ${e(c.law)} · 기준일 ${e(c.asOf)}</p></div>`;
    if (c.k === 'scen') return `<div class="gb bot am hy cy"><span class="k tr">가점 올리는 방법</span><h3>지금 ${e(c.now)}점 — 조건이 바뀌면 이렇게 달라져요</h3>`
      + `<div class="hy-tw"><table class="hy-t cyj-t"><thead><tr><th scope="col">경우</th><th scope="col">가점</th><th scope="col">바뀌는 것</th></tr></thead><tbody>${c.rows.map((r, i) => `<tr><th scope="row">${e(r.t)}</th><td><b>${e(r.sum)}점</b>${i ? `<small>${r.d > 0 ? '+' + e(r.d) : e(r.d)}점</small>` : ''}</td><td>${e(r.what)}</td></tr>`).join('')}</tbody></table></div>`
      + (c.next ? `<p class="hy-m"><b>다음에 오르는 날</b> ${e(c.next.d.replace(/-/g, '.'))} — ${e(c.next.sum)}점(지금 그대로일 때)</p>` : '') + (c.cap.length ? `<p class="hy-m"><b>더 오르기 어려운 것</b> ${c.cap.map(e).join(' · ')}</p>` : '')
      + `<p class="hy-m"><b>참고</b> ${c.note.map(e).join(' · ')}</p><p class="hy-m"><b>근거</b> ${e(c.law)} · 기준일 ${e(c.asOf)}</p></div>`;
    if (c.k === 'buy') return `<div class="gb bot am cy"><span class="k pl">다른 길</span><h3>청약 대신 매수 계획을 같이 볼까요?</h3><p class="bd">지금 그대로면 앞으로 ${e(c.years)}년 동안 가점이 ${e(c.up)}점 오르는데, 맞는 공고의 과거 당첨 범위 아래쪽(가운데 값 ${e(c.lo)}점)과는 ${e(c.gap)}점 차이가 나요. 청약은 계속 넣으면서, 가진 돈과 대출로 살 수 있는 집도 함께 보는 방법이 있어요.</p>${done ? chosen : `<div class="ac">${btn('buy', '네', 1)}${btn('nobuy', '청약만 볼게요')}</div>`}</div>`;
    return '';
  }
  const CSS = '.cy .ac button[disabled]{opacity:.5}.cyj{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}.cyj>li{border:1px solid #E5E8EB;border-radius:12px;padding:10px 12px;background:#fff;min-width:0}'
    + '.cyj-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:15px;font-weight:800;line-height:1.4}.cyj-h a{color:#191F28;text-decoration:none;overflow-wrap:anywhere}.cyj-k{font-size:12px;font-weight:800;border-radius:6px;padding:1px 7px;background:#F2F4F6;color:#4E5968;white-space:nowrap}'
    + '.cyj-k.ok{background:#E9F6EF;color:#0E7A4F}.cyj-k.no{background:#F2F4F6;color:#6B7684}.cyj-k.ck{background:#FFF6E5;color:#A15C07}'
    + '.cyj-s{font-size:13.5px;color:#4E5968;line-height:1.5;margin-top:3px;overflow-wrap:anywhere;word-break:keep-all}.cyj-s b{color:#191F28;margin-right:3px}'
    + '.cyj-b{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.cyj-b li{background:#F7F8FA;border-radius:10px;padding:7px 10px;font-size:13.5px;line-height:1.5;min-width:0}.cyj-b b{display:block;font-size:12.5px;color:#4E5968}'
    + '.cyj-r{display:block;font-weight:800;color:#191F28;overflow-wrap:anywhere}.cyj-g{display:block;font-weight:700;color:#3730A3}.cyj-b small,.cyj>li>small{display:block;font-size:12px;color:#6B7684;line-height:1.45;overflow-wrap:anywhere}'
    + '.cyj-v{font-style:normal;font-size:11.5px;font-weight:800;border-radius:6px;padding:0 6px;margin-left:4px;background:#FFF6E5;color:#A15C07;white-space:nowrap}'
    + '.cyj-w{font-size:12.5px;color:#9A3412;line-height:1.5;margin:6px 0 0;overflow-wrap:anywhere}.cyj-t td small{display:block;font-size:12px;color:#0E7A4F;font-weight:700}'
    + '.cy .ok{display:inline-block;margin-top:8px;font-size:13.5px;font-weight:700;color:#0E7A4F}';

  const API = { RULE, REMIND, BUY_Q, QS, profileFrom, profileFromGuide, offer, openNow, firstDay, areaOf, bandsOf, matches, typicalLo, typicalHi, careFirst, care, nextAsk, setAns, engineA, supply, scenarios, scenMsg, buyCheck, buyMsg, start, answer, cont, matchMsg, sidoAsk, gapTxt, historyIntent, historySubregion, historyScore, historyData, html, CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ACY = API;
})(typeof window !== 'undefined' ? window : globalThis);
