/* 내 비서(assistant/) 계산 — 화면 없음. 화면(assistant/index.html)과 시험(tools/assistant-test.js)이 함께 써요.
   설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md (engine #162). 원칙: 36-incident-qa-policy.md
   - 고른 것(관심 지역·단지·주제)과 내 일정은 이 기기 안(localStorage)에만 저장해요. 서버로 보내지 않아요.
   - 숫자는 모두 공개 브리핑 자료(jangdaejang-data data/brief/ — 엔진이 매일 새벽 만드는 것)에 있는 값을 그대로 써요. 새로 추측하지 않아요.
   - 품질검사(data/brief/qa.json): 차단(hold)이면 숫자 카드를 숨기고 '자료 확인 중', 보완(supplement)이면 기준일을 밝혀요.
   - 수집 실패와 거래 0건을 섞지 않아요: 받기 실패 = '자료 없음(수집 실패) — 거래 없음 아님', 정상 확인 0건 = '거래 0건(정상 확인)'.
   - 투자 권유·수익 보장 문구 없음. 다른 회사 이름 없음.
   자료 모양(엔진 brief 출력):
     index.json  {date, areas:[{g, name, sd, n, hi, r, to}]}
     {g}.json    {g, name, sd, date, ref, win:{t:{from,to,fresh,none,st}}, trades:[{d,a,b,ar,dt,p,f,hi,pm,pmd}] (최대 40건), ntr, nhi,
                  rents:[{d,a,b,dt,dep,mo,ty,pre}], rone:{ws:{at,chg}, wj:{at,chg}}, temp:{t, why, lm, asof}, lines}
     wk/{g}.json {w, from, to, status:'prov'|..., url, lines:[...], date}
     market.json {date, status, rate:{base:{ym,v,chg}}, pnews:{items:[{t,d,org,u,rg}]}, cy:{rows:[{n,k,sd,gn,g,rc,pw,u}]}}
     qa.json     {date, mode:'normal'|'supplement'|'hold', areas_fail:[g...]}
   window.JDJ_ASSIST */
(function (root) {
  'use strict';
  /* 미래가치 공개(2차 출시) 여부 — 브라우저는 assets/config.js JDJ_FV_ON(FUTURE_ENABLED·미리 보기), node 시험은 JDJ_SITE 를 줬을 때만 그 값(없으면 켠 것으로 셈) — 대표 12/20 08:02 '1차 출시는 미래가치 노출 없음' */
  const fvOn = () => { try { if (typeof root.JDJ_FV_ON === 'function') return !!root.JDJ_FV_ON(); const S = root.JDJ_SITE; return S ? S.FUTURE_ENABLED === true : true; } catch (e) { return true; } };
  const KEYS = { prefs: 'jdj_asst', plans: 'jdj_asst_plan', pv: 'jdj_assistant_preview' };
  const MAX_AREAS = 3, MAX_APTS = 10, MAX_PLANS = 20;
  const TOPICS = [['buy', '매매'], ['jeonse', '전세'], ['cy', '청약'], ['tax', '세금'], ['loan', '대출'], ['redev', '재개발'], ['land', '토지']];
  const TOPIC_KEYS = TOPICS.map(t => t[0]);
  /* 내 일정 종류와 그날 할 일(일반적인 확인 순서 — 숫자 예측 없음) */
  const KINDS = {
    visit: { t: '임장', todo: ['가기 전에 그 단지·동네 최근 실거래가를 확인해요', '출퇴근 시간대 교통과 길 막힘을 직접 겪어 봐요', '낮과 저녁의 소음·밝기를 함께 살펴요', '외벽·주차장·쓰레기장 같은 관리 상태를 봐요', '학교·마트·병원까지 걸리는 시간을 재 봐요'] },
    contract: { t: '계약', todo: ['계약 당일 등기부를 새로 떼어 집주인과 빚(근저당)을 확인해요', '신분증으로 집주인 본인인지 확인해요', '계약금은 집주인 본인 이름의 계좌로 보내요', '수리·잔금일·대출 조건 같은 약속은 특약으로 글로 남겨요', '중개사무소가 등록된 곳인지 확인해요'] },
    balance: { t: '잔금', todo: ['잔금 직전에 등기부를 한 번 더 확인해요', '관리비·공과금 정산을 마쳐요', '열쇠와 현관 비밀번호를 받아요', '전세·월세라면 이사 당일 전입신고와 확정일자를 받아요', '집을 샀다면 취득세는 잔금일부터 60일 안에 신고·납부해요'] },
    cy: { t: '청약', todo: ['청약홈에서 공고문의 자격 조건을 다시 읽어요', '청약통장 가입 기간과 납입 횟수를 확인해요', '무주택 기간·부양가족 수를 서류 기준으로 맞춰 봐요', '당첨자 발표일과 계약일을 일정에 함께 적어요', '계약금 마련 계획을 미리 세워요'] },
    loan: { t: '대출 만기', todo: ['만기 1~2달 전에 지금 은행에 연장 조건(금리·한도)을 물어봐요', '다른 은행으로 갈아탈 때 드는 중도상환수수료를 확인해요', '소득·신용 서류(원천징수영수증 등)를 미리 준비해요', '금리가 바뀌면 달마다 갚는 돈이 얼마나 달라지는지 계산해 봐요', '연장이 어려울 때를 대비해 갚을 돈 마련 계획을 세워요'] },
    jeonse: { t: '전세 만기', todo: ['만기 6~2개월 전에 집주인에게 재계약·이사 뜻을 알려요(계약갱신요구권은 이때만 쓸 수 있어요)', '같은 단지 최근 전세 실거래로 보증금이 적당한지 확인해요', '이사한다면 새 집 계약 전에 등기부로 빚(근저당)을 확인해요', '보증금을 돌려받는 날과 새 집 잔금일을 맞춰요', '전세보증보험에 들었다면 만기 전 반환 절차를 확인해요'] },
    day: { t: '챙길 날', todo: ['그날 무엇을 해야 하는지 다시 확인해요', '필요한 서류를 미리 모아요', '금액이 걸린 일이면 계산기로 다시 계산해 봐요', '헷갈리면 전문가와 한 번 더 확인해요', '하루 전에 이 대화창에서 남은 할 일을 다시 확인해요'] },
    tax: { t: '세금 기한', todo: ['어떤 세금인지(취득세·양도세·재산세·종부세) 고지서나 안내문을 확인해요', '신고·납부 기한 날짜를 다시 확인해요 — 넘기면 가산세가 붙어요', '필요한 서류(매매계약서·필요경비 영수증 등)를 모아요', '세금 계산기로 대략 얼마인지 미리 계산해 봐요', '금액이 크거나 헷갈리면 세무사와 꼭 확인해요'] }
  };
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  /** '전세 만기예요'·'잔금일이에요' — 끝 글자 받침에 맞춰(한글이 아니면 '이에요') */
  const ieyo = w => { const c = String(w || '').trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 === 0 ? '예요' : '이에요'; };
  const R_ONE = 'https://www.reb.or.kr/r-one/', KOSIS = 'https://kosis.kr/', APPLY = 'https://www.applyhome.co.kr/';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const txt = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n);
  const ISO = /^\d{4}-\d{2}-\d{2}$/, CODE = /^\d{5}$/;
  const isDate = s => ISO.test(String(s || '')) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

  /* ---------- 이 기기 저장(막혀 있으면 이번 화면에서만 기억) ---------- */
  function store(ls) {
    const mem = {}; let ok = true;
    const S = {
      get(k) { if (k in mem) return mem[k]; try { return ls ? ls.getItem(k) : null; } catch (e) { ok = false; return null; } },
      set(k, v) {
        mem[k] = v;
        try { if (!ls) throw new Error('no storage'); if (v == null) ls.removeItem(k); else ls.setItem(k, v); delete mem[k]; return true; } catch (e) { ok = false; return false; }
      },
      ok() { return ok; }
    };
    return S;
  }
  const jparse = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };

  /* ---------- 고른 것 ---------- */
  function cleanPrefs(p) {
    p = p && typeof p === 'object' ? p : {};
    const seen = {};
    const areas = (Array.isArray(p.areas) ? p.areas : []).map(a => a && ({ g: CODE.test(String(a.g || '')) ? String(a.g) : '', n: txt(a.n, 30), sd: txt(a.sd, 12) }))
      .filter(a => a && a.g && a.n && !seen[a.g] && (seen[a.g] = 1)).slice(0, MAX_AREAS);
    const topics = (Array.isArray(p.topics) ? p.topics : []).filter((k, i, a) => TOPIC_KEYS.includes(k) && a.indexOf(k) === i);
    const apts = (Array.isArray(p.apts) ? p.apts : []).map(x => txt(x, 160)).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, MAX_APTS);
    return { areas, topics, apts, allApts: p.allApts !== false, t: ISO.test(String(p.t || '')) ? String(p.t) : '' };
  }
  const hasPrefs = p => !!(p && p.t);
  function loadPrefs(st) { return cleanPrefs(jparse(st.get(KEYS.prefs), null)); }
  function savePrefs(st, p, today) { const c = cleanPrefs(Object.assign({}, p, { t: today })); const ok = st.set(KEYS.prefs, JSON.stringify(c)); return { p: c, ok }; }
  /** 넣기: 이미 있으면 그대로, 3곳이 차면 full */
  function addArea(p, a) {
    const c = cleanPrefs(p);
    if (c.areas.some(x => x.g === a.g)) return { p: c, added: false };
    if (c.areas.length >= MAX_AREAS) return { p: c, added: false, full: true };
    const n = cleanPrefs(Object.assign({}, c, { areas: c.areas.concat([a]) }));
    return { p: n, added: n.areas.length > c.areas.length };
  }

  /* ---------- 내 일정 ---------- */
  function cleanPlans(a) {
    return (Array.isArray(a) ? a : []).map(x => {
      if (!x || !isDate(x.d) || !KINDS[x.k]) return null;
      const done = Array.isArray(x.done) ? x.done.filter(i => Number.isInteger(i) && i >= 0 && i < KINDS[x.k].todo.length).filter((v, i, z) => z.indexOf(v) === i) : [];
      return { id: txt(x.id, 20) || String(x.d).replace(/-/g, '') + x.k, d: String(x.d), k: x.k, g: CODE.test(String(x.g || '')) ? String(x.g) : '', n: txt(x.n, 30), t: txt(String(x.t || '').replace(/[\d\s.-]{7,}/g, ' ').replace(/[@:/]/g, ''), 30), done, ...(Array.isArray(x.rd) && x.rd.length ? { rd: x.rd.filter((v, i, z) => PLAN_DAYS.indexOf(v) >= 0 && z.indexOf(v) === i).sort((a, b) => b - a) } : {}) };   // rd: 알려 드릴 날(청약 여정 [챙겨 줘] — 일주일 전·하루 전), 없으면 PLAN_DAYS   // t = 대화 카드의 날 이름(예: 세금이 줄어드는 날) — 긴 숫자(전화 등)는 지워요
    }).filter(Boolean).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).slice(0, MAX_PLANS);
  }
  function loadPlans(st) { return cleanPlans(jparse(st.get(KEYS.plans), [])); }
  function savePlans(st, list) { const c = cleanPlans(list); return { list: c, ok: st.set(KEYS.plans, JSON.stringify(c)) }; }
  function addPlan(list, x, nowMs) {
    const c = cleanPlans(list);
    if (c.length >= MAX_PLANS) return { list: c, added: false, full: true };
    const one = cleanPlans([Object.assign({}, x, { id: String(nowMs || Date.now()).slice(-10) + (x.k || ''), done: [] })])[0];
    if (!one) return { list: c, added: false };
    return { list: cleanPlans(c.concat([one])), added: true };
  }
  function toggleTodo(list, id, i) {
    return cleanPlans(list).map(x => x.id !== id ? x : Object.assign({}, x, { done: x.done.includes(i) ? x.done.filter(v => v !== i) : x.done.concat([i]) }));
  }
  const delPlan = (list, id) => cleanPlans(list).filter(x => x.id !== id);

  /* ---------- 날짜 ---------- */
  /** 한국 시간 오늘 'YYYY-MM-DD' */
  const todayKST = ms => new Date((ms == null ? Date.now() : ms) + 9 * 3600e3).toISOString().slice(0, 10);
  const dayNum = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400e3);
  const dday = (d, today) => dayNum(d) - dayNum(today);
  const ddayLabel = n => n > 0 ? 'D-' + n : n === 0 ? '오늘' : (-n) + '일 지남';
  function dateKo(iso) { if (!ISO.test(String(iso || ''))) return ''; const d = new Date(iso + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DAYS[d.getUTCDay()]})`; }
  const md = iso => ISO.test(String(iso || '')) ? `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}` : '';
  const ymd8 = s => /^\d{8}$/.test(String(s || '')) ? `${+String(s).slice(4, 6)}/${+String(s).slice(6, 8)}` : '';
  const ymKo = ym => /^\d{6}$/.test(String(ym || '')) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  /** 부동산원 공표 주 '202649' → '2026년 49주' */
  const wkKo = w => /^\d{6}$/.test(String(w || '')) ? `${String(w).slice(0, 4)}년 ${+String(w).slice(4)}주` : '';

  /* ---------- 숫자 모양 ---------- */
  function won(m) {
    if (m == null || m === '' || !isFinite(+m)) return '';
    m = Math.round(Number(m)); const e = Math.floor(m / 10000), r = m % 10000;
    if (e && r) return `${e}억 ${r.toLocaleString('ko-KR')}만 원`;
    if (e) return `${e}억 원`;
    return `${r.toLocaleString('ko-KR')}만 원`;
  }
  const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2).replace(/0$/, '') + '%';
  const pp = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2).replace(/0$/, '') + '%p';

  /* ---------- 품질검사·자료 상태 ---------- */
  /** qa.json → 'hold'(차단) · 'sup'(보완) · 'ok'(통과) · 'none'(검사 결과 없음 — 예전 방식 그대로) */
  function qaMode(qa, date) {
    if (!qa || typeof qa !== 'object' || !qa.date || (date && qa.date !== date)) return 'none';
    return qa.mode === 'hold' ? 'hold' : qa.mode === 'supplement' ? 'sup' : 'ok';
  }
  /** 한 지역 자료 상태: {st:'ok'|'fail'|'delay'|'part'|'missing', last:'m/d'}
      missing = 이 기기가 자료 파일을 받지 못함(서버·네트워크) — 역시 거래 없음 아님 */
  function areaState(S, qa, M) {
    if (!S) return { st: 'missing', last: '' };
    const w = (S.win && S.win.t) || {}, last = md(w.to || S.date);
    if (M && M.status === 'degraded') return { st: 'fail', last: md((M.basis && M.basis.to) || w.to || '') || last };
    if (w.none && w.st === 'fail') return { st: 'fail', last };
    if (w.none) return { st: 'delay', last };
    if (qaMode(qa, S.date) === 'sup' && Array.isArray(qa.areas_fail) && qa.areas_fail.map(String).includes(String(S.g))) return { st: 'fail', last: '' };   // 오늘 받기 실패 — 마지막 정상일을 모르면 밝히지 않음
    if (w.st === 'part') return { st: 'part', last };
    return { st: 'ok', last };
  }
  /** 수집 실패·지연 문구(거래 없음과 섞지 않음) */
  function failText(st, last) {
    if (st.st === 'missing') return '자료를 불러오지 못했어요 — 거래가 없다는 뜻이 아니에요. 잠시 뒤 다시 열어 주세요.';
    if (st.st === 'fail') return `자료 없음(수집 실패) — 거래가 없다는 뜻이 아니에요${st.last ? `(마지막 정상 확인 ${st.last})` : ''}.`;
    if (st.st === 'delay') return `새 자료 확인 지연 — 거래가 없다는 뜻이 아니에요${st.last ? `(마지막 확인 ${st.last})` : ''}.`;
    return '';
  }
  const HOLD_TEXT = '자료 확인 중이에요. 오늘 자료가 품질검사를 다시 통과하면 바로 보여 드릴게요.';
  /** 확인 기간: '어제 새로 올라온' · '11/27 이후 새로 올라온' */
  function windowText(w) {
    if (!w || !w.to) return '최근 새로 올라온';
    if (!w.from) return '처음 확인한';
    return (dayNum(w.to) - dayNum(w.from)) <= 1 ? '어제 새로 올라온' : `${md(w.from)} 이후 새로 올라온`;
  }

  /* ---------- ① 오늘의 한 줄 ---------- */
  /** 지역 한 곳 → {state:'hold'|'fail'|'zero'|'ok', area, num, label, sub, why, whyAt, basis, sup}
      숫자 1개 = 공개 자료의 새 매매 건수(ntr) 그대로 · 이유 1개 = 공개 자료의 시장 온도 설명(temp.why) 그대로(없으면 지난 30일 비교 문장) */
  function todayLine(S, ctx) {
    ctx = ctx || {};
    const mode = qaMode(ctx.qa, S ? S.date : ctx.date);
    const area = S ? S.name : (ctx.name || '');
    if (mode === 'hold') return { state: 'hold', area, text: HOLD_TEXT };
    const st = areaState(S, ctx.qa, ctx.M);
    const basis = S ? `국토교통부 실거래 공개 자료 · ${dateKo(S.date)} 기준` : '';
    const sup = mode === 'sup' ? `일부 지역 자료가 늦어 정상 확인된 자료만 썼어요(${S ? md((S.win && S.win.t && S.win.t.to) || S.date) : ''} 기준).` : '';
    if (st.st === 'fail' || st.st === 'delay' || st.st === 'missing') return { state: 'fail', area, text: failText(st), basis, sup };
    const n = S.ntr != null ? S.ntr : (S.trades || []).length, hi = S.nhi != null ? S.nhi : (S.trades || []).filter(t => t.hi).length;
    const w = windowText(S.win && S.win.t);
    let why = '', whyAt = '';
    if (S.temp && S.temp.why && S.temp.t) { why = `시장 온도 '${S.temp.t}' — ${S.temp.why}`; whyAt = `${ymKo(S.temp.lm)} 계약까지 국토교통부 실거래 · ${md(S.temp.asof)} 기준`; }
    else if (S.lines && S.lines[''] && S.lines[''].cmp) { why = S.lines[''].cmp; whyAt = S.ref ? `${md(S.ref)}까지 계약 기준` : ''; }
    const part = st.st === 'part' ? ' 일부 자료가 늦어 더 있을 수 있어요.' : '';
    if (n === 0) return { state: 'zero', area, num: '0건', label: `${w} 아파트 매매(정상 확인)`, sub: '거래 0건이에요 — 자료는 정상으로 받았어요.' + part, why, whyAt, basis, sup };
    return { state: 'ok', area, num: n.toLocaleString('ko-KR') + '건', label: `${w} 아파트 매매`, sub: (hi ? `그중 신고가 ${hi}건이에요.` : '그중 신고가는 없어요.') + part, why, whyAt, basis, sup };
  }

  /* ---------- ② 내 관심 단지 새 거래·신고가·전세 ---------- */
  /* 단지 이름 비교: 따옴표만 다른 이름은 같은 단지(12/22 — 기억 저장·계정 동기화가 예전에 홑따옴표를 지워 '루원시티SKLeaders'' 가 '루원시티SKLeaders' 로 남은 기기도 자기 거래와 맞게) */
  const aptQ = s => String(s == null ? '' : s).replace(/['"`\u2018\u2019\u02BC\u00B4]/g, '');
  const aptEq = (a, b) => a === b || (!!a && !!b && aptQ(a) === aptQ(b));
  const sameApt = (t, p) => t && aptEq(t.a, p.apt) && t.b === p.band && (!p.dong || !t.d || t.d === p.dong);
  /** list = 관심 단지(watch-core 모양 {code, dong, apt, band}), briefs = {g: S | null(받기 실패)}
      → [{p, state:'hold'|'fail'|'new'|'zero', trades:[…], rents:[…], note}] */
  function watchNews(list, briefs, ctx) {
    ctx = ctx || {};
    return (list || []).map(p => {
      const S = briefs[p.code];
      if (qaMode(ctx.qa, S ? S.date : ctx.date) === 'hold') return { p, state: 'hold', note: HOLD_TEXT, trades: [], rents: [] };
      const st = areaState(S, ctx.qa, ctx.M);
      if (st.st === 'fail' || st.st === 'delay' || st.st === 'missing') return { p, state: 'fail', note: failText(st), trades: [], rents: [] };
      const trades = (S.trades || []).filter(t => sameApt(t, p)).map(t => ({
        price: won(t.p), when: ymd8(t.dt) + ' 계약', floor: t.f != null ? t.f + '층' : '', hi: !!t.hi,
        sub: t.hi && t.pm ? `이전 최고 ${won(t.pm)}보다 높아요` : (t.dr != null && t.m2 ? `최근 2년 최고 ${won(t.m2)}보다 ${pct(t.dr)}` : '')
      }));
      const rents = (S.rents || []).filter(t => sameApt(t, p)).map(t => ({
        price: (t.mo ? `보증금 ${won(t.dep)} · 월 ${won(t.mo)}` : `전세 ${won(t.dep)}`), when: ymd8(t.dt) + ' 계약', ty: t.ty || '',
        sub: [renUp(t) != null ? `갱신 전 ${renPreTxt(t.pre, t.prem, t.pe, t.cr)}` : '', uqOf(t) ? '고쳐진 신고인지 새 계약인지 구분되지 않아요' : ''].filter(Boolean).join(' · ')
      }));
      const w = windowText(S.win && S.win.t), cut = (S.trades || []).length < (S.ntr || 0);
      const part = st.st === 'part' ? ' 일부 자료가 늦어 더 있을 수 있어요.' : '';
      if (trades.length || rents.length) return { p, state: 'new', trades, rents, note: `${w} 거래예요(${dateKo(S.date)} 기준).` + part };
      return { p, state: 'zero', trades, rents,
        note: cut ? `${w} 거래 ${S.ntr}건 중 공개 목록 ${(S.trades || []).length}건에는 이 단지가 없어요.` + part
                  : `${w} 거래 0건이에요(정상 확인, ${dateKo(S.date)} 기준).` + part };
    });
  }

  /* ---------- ③ 공식 발표 요약(이미 공개 자료에 있는 것만) ---------- */
  const shortSd = s => String(s || '').replace(/(특별자치시|특별자치도|통합특별시|특별시|광역시)$/, '').replace(/^경상/, '경').replace(/^충청/, '충').replace(/^전라/, '전');
  /** areas = 내 관심 지역 [{g, n, sd}], briefs = {g: S}, wks = {g: W}, M = market.json, topics = 관심 주제
      → [{kind, t, body, at, url, src}] 내 지역 숫자 먼저 */
  /* ---------- 공식 발표 종류·단계(engine #168 — GTX 연장 발표에 '세금 계산' 단추가 붙던 것) ----------
     종류: 자료의 큰 묶음(c: 정책·교통·공급)과 제목 낱말로 교통·세제·금융·청약·공급·기타. 제목에 없는 내용은 덧붙이지 않아요.
     단계: 제목 낱말로만 '확정·진행'(착공·개통·고시·승인 등) / '추진·검토'(추진·검토·계획·예타 등) / 모름 — 과장하지 않으려고 '제목 기준'이라고 밝혀요 */
  const PK_RX = [['tax', /(종부세|종합부동산세|양도세|양도소득세|취득세|재산세|보유세|세제|세율|과세|공시가격|비과세|감면|중과)/],
    ['cy', /(청약|분양\s*공고|입주자\s*모집|특별공급|사전청약|무순위)/],
    ['loan', /(대출|DSR|LTV|DTI|금리|주담대|전세자금|디딤돌|보금자리|신생아\s*특례|가계부채|스트레스)/i],
    ['transit', /(GTX|지티엑스|철도|지하철|도시철도|광역철도|경전철|트램|BRT|노선|역사|신설역|연장|복선|전철|고속도로|도로|교통|개통|환승)/i],
    ['supply', /(공급|공공주택|신도시|택지|재개발|재건축|정비구역|정비사업|주택\s*\d|만\s*호|가구\s*공급|착공\s*물량|입주)/]];
  function policyKind(x) {
    const t = String((x && x.t) || ''), c = String((x && x.c) || '');
    if (c === '교통') return 'transit';
    for (const [k, rx] of PK_RX) if (rx.test(t)) return k;
    return c === '공급' ? 'supply' : 'etc';
  }
  function policyStage(t) {
    t = String(t || '');
    if (/(개통|준공|착공|고시|확정|승인|인가|지정|시행|공포|통과|의결)/.test(t) && !/(추진|검토|건의|요청|예정|계획\s*수립|용역|예타|예비타당성|협의)/.test(t)) return 'done';
    if (/(추진|검토|건의|요청|계획|용역|예타|예비타당성|협의|발표|방안|예정)/.test(t)) return 'plan';
    return '';
  }
  const STAGE_KO = { done: '제목 기준 확정·진행 단계(고시·승인·착공·개통 등)예요', plan: '제목 기준 추진·검토 단계예요 — 아직 확정이 아니라 일정·노선이 바뀔 수 있어요' };
  /** 공식 발표 카드의 단추·안내(종류별) — 교통은 지도(개발·교통 예정 표시)·관련 지역 분석·원문, 세제는 세금, 금융은 대출, 청약은 공고·자격 */
  function policyLinks(o) {
    const g = o && o.g ? String(o.g) : '';
    const area = g ? { t: '관련 지역 브리핑 보기', href: 'brief/?d=' + g } : null;
    if (o.pk === 'transit') return { links: [{ t: '지도에서 노선·역 주변 보기', href: 'map/?fu=1' }].concat(area ? [area] : []),
      tip: '교통 계획은 발표에서 개통까지 오래 걸리고 바뀌기도 해요. 지도에서 예정 노선·역 위치와 내 단지 거리를 확인하고, 원문에서 단계(검토·확정·착공)를 확인하세요.',
      ask: [['~' + String(o.t || '').slice(0, 40) + ' 우리 동네에 영향 있어요?', '내 단지·동네와 거리 확인']] };
    if (o.pk === 'tax') return { links: [{ t: '세금 계산', href: 'tax/' }, { t: '세법 바뀌는 날', href: 'tax/changes/' }], tip: '내 집에 해당하는지 원문을 확인하고, 세금이 걸리면 계산기로 다시 계산해 보세요.', ask: [] };
    if (o.pk === 'loan') return { links: [{ t: '대출 한도·이자 계산', href: 'loan/' }], tip: '대출 조건이 바뀌면 한도와 달마다 갚는 돈이 달라져요. 대출 계산으로 확인해 보세요.', ask: [] };
    if (o.pk === 'cy') return { links: [{ t: '청약 공고 보기', href: 'cy/' }, { t: '청약 자격·가점 확인', href: 'chungyak/' }], tip: '공고문의 자격 조건(무주택·거주 지역·통장)을 먼저 확인하세요.', ask: [] };
    if (o.pk === 'supply') return { links: [{ t: '지도에서 개발·공급 예정 보기', href: 'map/?fu=1' }].concat(area ? [area] : []), tip: '공급 계획은 실제 입주까지 몇 년이 걸려요. 원문에서 위치·물량·일정을 확인하세요.', ask: [] };
    return { links: area ? [area] : [], tip: '내 상황에 해당하는지 원문을 먼저 확인하세요.', ask: [] };
  }
  /* ---------- 나와 관련된 이유(engine #168 ④ 개인화 — 기존 #132·#162 맞춤 소식 보강) ----------
     이 기기 안에 있는 것만(동의 범위): 관심 지역(prefs·기억)·관심/내 단지·내 집(homes)·내 일정(plans — 전세 만기면 세입자)·최근 질문(mem.qs, 가린 문장 30일).
     실제로 겹치는 것이 있을 때만 이유 한 줄 + 다음 행동 한 줄 — 없으면 이유를 지어내지 않고 '직접 연결은 확인되지 않았어요'(전국 발표) 또는 빈 값 */
  const QRX = { tax: /(세금|종부세|재산세|양도세|취득세|보유세|증여|상속|비과세)/, loan: /(대출|금리|이자|DSR|LTV|한도|주담대)/i, cy: /(청약|분양|가점|특공|특별공급)/, transit: /(GTX|지하철|철도|역|노선|교통|출퇴근)/i, supply: /(재개발|재건축|신도시|공급|입주)/ };
  function relate(o, rc) {
    if (!o || !rc) return null;
    const kind = o.kind === 'policy' ? o.pk : o.kind === 'rate' ? 'loan' : o.kind;
    const t = String(o.t || ''), plans = rc.plans || [], homes = rc.homes || [], qs = (rc.qs || []).filter(q => q && q.t && (!rc.now || !q.at || rc.now - q.at < 30 * 864e5));
    const qHit = QRX[kind] ? qs.find(q => QRX[kind].test(q.t)) : null;
    const plan = ks => plans.filter(x => ks.indexOf(x.k) >= 0 && (!rc.today || x.d >= rc.today)).sort((a, b) => a.d < b.d ? -1 : 1)[0];
    const pl = x => `${dateKo(x.d)} ${x.t || (KINDS[x.k] || {}).t || '일정'}`;
    if (kind === 'transit' || kind === 'supply') {
      const ar = (rc.areas || []).find(a => a.n && t.indexOf(String(a.n).replace(/(특별시|광역시|특별자치시|특별자치도)$/, '')) >= 0) || null;
      const dh = homes.concat(rc.danji || []).find(d => (d.dong && t.indexOf(d.dong) >= 0) || (d.apt && t.indexOf(d.apt) >= 0));
      const sd = !ar && o.rg && o.rg !== '전국' ? (rc.areas || []).find(a => a.sd && shortSd(a.sd) === shortSd(o.rg)) : null;
      const next = kind === 'transit' ? '지도에서 내 단지와 예정 노선·역 사이 거리를 확인하고, 원문에서 단계(검토·확정·착공)를 확인해 보세요.' : '원문에서 위치·물량·입주 시기를 확인하고, 내 관심 단지와 거리를 지도에서 확인해 보세요.';
      if (dh) return { why: `${homes.indexOf(dh) >= 0 ? '내 집' : '관심 단지'} ${dh.apt}${dh.dong ? `(${dh.dong})` : ''}이(가) 있는 동네 이름이 발표 제목에 나와요.`, next, hit: 2 };
      if (ar) return { why: `관심 지역 ${ar.n} 이름이 발표 제목에 나와요.`, next, hit: 2 };
      if (sd) return { why: `관심 지역 ${sd.n}${(c => c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이' : '가')(String(sd.n).charCodeAt(String(sd.n).length - 1))} 속한 ${o.rg} 발표예요 — ${sd.n}에 직접 해당하는지는 원문에서 확인이 필요해요.`, next, hit: 1 };
      if (qHit) return { why: '최근 교통·개발 계획을 물어보셨어요.', next, hit: 1 };
      return null;
    }
    if (kind === 'tax') {
      if (homes.length) return { why: `내 집(${homes[0].apt})을 가진 분께 해당될 수 있는 세금 발표예요.`, next: `세금 계산기에서 ${homes[0].apt} 기준으로 다시 계산해 보세요.`, hit: 2 };
      const p0 = plan(['tax', 'balance', 'contract']); if (p0) return { why: `${pl(p0)} 일정이 있어서 세금이 달라질 수 있어요.`, next: '그날 전에 세금 계산기로 금액을 다시 확인해 보세요.', hit: 2 };
      if (qHit) return { why: '최근 세금을 물어보셨어요.', next: '물어보신 조건으로 세금 계산기에서 다시 계산해 보세요.', hit: 1 };
      return null;
    }
    if (kind === 'loan') {
      const p0 = plan(['loan', 'balance', 'contract', 'jeonse']);
      if (p0) return { why: `${pl(p0)} 일정이 있어요${p0.k === 'jeonse' ? '(전세 만기 — 전세대출 조건이 바뀔 수 있어요)' : ''}.`, next: '대출 한도·이자 계산으로 달마다 갚는 돈을 확인해 보세요.', hit: 2 };
      if (qHit) return { why: '최근 대출·금리를 물어보셨어요.', next: '대출 한도·이자 계산으로 다시 확인해 보세요.', hit: 1 };
      return null;
    }
    if (kind === 'cy') {
      const p0 = plan(['cy']); if (p0) return { why: `${pl(p0)} 일정이 있어요.`, next: '공고문의 자격 조건과 내 가점을 다시 맞춰 보세요.', hit: 2 };
      if (rc.cyScore != null) return { why: `청약 가점(${rc.cyScore}점)을 계산해 두셨어요.`, next: '이 공고의 자격 조건과 가점 기준을 확인해 보세요.', hit: 2 };
      if (qHit) return { why: '최근 청약을 물어보셨어요.', next: '청약 가점부터 계산해 보세요.', hit: 1 };
      return null;
    }
    return null;
  }
  /** 같은 사건·발표·자료 버전이면 같은 열쇠(목록 순서·날짜·재접속과 무관) — 짧은 해시 */
  function sigId(s) { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function officials(areas, briefs, wks, M, topics, ctx) {
    ctx = ctx || {};
    const out = [], tp = (topics && topics.length) ? topics : TOPIC_KEYS, on = k => tp.includes(k);
    if (qaMode(ctx.qa, M ? M.date : ctx.date) === 'hold') return [];
    (areas || []).forEach(a => {
      const S = briefs[a.g];
      if (S && S.rone && S.rone.ws && isFinite(S.rone.ws.chg)) out.push({ kind: 'rone', t: `${S.name} 주간 아파트 가격(한국부동산원)`,
        body: `매매가격지수가 지난주보다 ${pct(S.rone.ws.chg)}${S.rone.wj && isFinite(S.rone.wj.chg) ? `, 전세가격지수는 ${pct(S.rone.wj.chg)}` : ''} 움직였어요.`,
        nums: [{ k: '매매가격지수(지난주 대비)', v: `매매 ${pct(S.rone.ws.chg)}` }],   // 큰 숫자 칸이 비던 것(12/10 390px 점검) — 본문과 같은 공표 숫자
        at: `${wkKo(S.rone.ws.at)} 공표`, url: R_ONE, src: '한국부동산원 주간 아파트가격동향', sig: ['rone', a.g, S.rone.ws.at].join('|') });
      const W = wks[a.g];
      if (W && Array.isArray(W.lines) && W.lines[0]) out.push({ kind: 'weekly', t: `${a.n} 지난주 실거래 동향`, body: W.lines[0],
        at: `${md(W.from)}~${md(W.to)} 계약${W.status === 'prov' ? '(잠정 — 신고 기한 30일이라 늘 수 있어요)' : ''}`, url: W.url || '', src: '국토교통부 실거래 공개 자료로 집예보가 집계' });
    });
    if (!M) return out;
    const gs = (areas || []).map(a => a.g), sds = (areas || []).map(a => shortSd(a.sd));
    if (on('cy') && M.cy && Array.isArray(M.cy.rows)) {
      M.cy.rows.filter(r => gs.includes(String(r.g)) || (!r.g && sds.includes(shortSd(r.sd)))).slice(0, 4).forEach(r => out.push({ kind: 'cy', t: `청약 공고 — ${r.n}`,
        body: `${r.gn || r.sd} · ${r.k}${r.hh ? ` · ${Number(r.hh).toLocaleString('ko-KR')}세대` : ''}${r.rc && r.rc[0] ? ` · 접수 ${ymd8(r.rc[0])}${r.rc[1] && r.rc[1] !== r.rc[0] ? '~' + ymd8(r.rc[1]) : ''}` : ''}${r.pw ? ` · 발표 ${ymd8(r.pw)}` : ''}`,
        at: `청약홈 공고 · ${md(M.date)} 확인`, url: /^https:\/\//.test(String(r.u || '')) ? r.u : APPLY, src: '청약홈(한국부동산원)', sig: ['cy', r.n, (r.rc || [])[0] || '', r.pw || '', r.u || ''].join('|') }));
    }
    if ((on('loan') || on('buy')) && M.rate && M.rate.base && isFinite(M.rate.base.v)) {
      const b = M.rate.base, m = M.rate.mort;
      /* 기준월을 값마다 따로(engine #168): 기준금리는 그달 기준, 대출 평균 금리는 그달 새로 나간 대출 기준을 한국은행이 다음 달에 발표해요(10월 금리 → 11월 발표).
         비교 대상 달도 자료(pym) 그대로 — '이번 달 올랐다'처럼 날짜를 지어내지 않음 */
      const mm = m && isFinite(m.v) ? ` · 은행 주택담보대출 평균 금리 ${m.v}%(${ymKo(m.ym)}에 새로 나간 대출 기준, 한국은행이 다음 달 발표${isFinite(m.chg) && m.chg !== 0 && m.pym ? ` — ${ymKo(m.pym).slice(6)}보다 ${pp(m.chg)}` : ''})` : '';
      out.push({ kind: 'rate', t: '금리', body: `한국은행 기준금리 ${b.v}%(${ymKo(b.ym)} 기준${isFinite(b.chg) && b.chg !== 0 ? `, ${b.pym ? ymKo(b.pym).slice(6) : '직전'}보다 ${pp(b.chg)}` : ', 직전과 같아요'})${mm}.`,
        nums: [{ k: `한국은행 기준금리(${ymKo(b.ym)})`, v: `기준금리 ${b.v}%` }],   // 큰 숫자 칸이 비던 것(12/10) — 본문과 같은 공표 숫자
        at: `기준금리 ${ymKo(b.ym)}${m && m.ym ? ` · 대출 금리 ${ymKo(m.ym)}` : ''} 기준`, url: KOSIS, src: '한국은행(KOSIS 국가통계포털)',
        sig: ['rate', b.ym, b.v, m ? m.ym : '', m ? m.v : ''].join('|') });
    }
    const pn = M.pnews && Array.isArray(M.pnews.items) ? M.pnews.items : [];
    pn.filter(x => !x.rg || x.rg === '전국' || sds.includes(shortSd(x.rg))).slice(0, 3).forEach(x => { const pk = policyKind(x); out.push({ kind: 'policy', pk, stage: policyStage(x.t), rg: x.rg || '', t: x.t, body: x.org ? `${x.org} 발표${x.c ? ` · ${x.c}` : ''}` : '', at: `${md(x.d)} 발표`, url: /^https:\/\//.test(String(x.u || '')) ? x.u : '', src: x.org || '공식 보도자료', sig: ['policy', x.u || x.t, x.d || ''].join('|') }); });
    return out;
  }

  /* ---------- ④ 내 일정 보기 ---------- */
  function planView(x, today) {
    const k = KINDS[x.k], n = dday(x.d, today);
    return { id: x.id, kind: x.t || k.t, d: x.d, date: dateKo(x.d), dd: n, label: ddayLabel(n), area: x.n, g: x.g, past: n < 0,
      todo: k.todo.map((t, i) => ({ i, t, done: x.done.includes(i) })), left: k.todo.length - x.done.length };
  }
  function plansView(list, today) {
    const v = cleanPlans(list).map(x => planView(x, today));
    return v.filter(x => !x.past).concat(v.filter(x => x.past).reverse());   // 다가오는 일정 먼저, 지난 일정은 뒤에(최근 것부터)
  }

  /* ---------- ⑤ 다음 행동 ---------- */
  const CALC = { buy: ['buy/', '집 살 때 드는 돈 계산'], jeonse: ['jeonse/safety/', '전세 안전 확인'], cy: ['chungyak/', '청약 가점 계산'], tax: ['tax/', '세금 계산'],
    loan: ['loan/', '대출 한도 계산'], redev: ['villa/', '재개발 구역·분담금'], land: ['land/', '땅 위험 신호 체크'] };
  /** → [{t, sub, href}] (href 는 사이트 안 경로, 맨 앞 / 없이) */
  function actions(prefs, nWatch) {
    const p = cleanPrefs(prefs), a = p.areas[0], out = [];
    if (a) out.push({ t: '자세히 보기', sub: `${a.n} 오늘 브리핑 전체`, href: 'brief/?d=' + a.g });
    out.push(nWatch ? { t: '비교하기', sub: `관심 단지 ${nWatch}곳 한눈에`, href: 'my/watch/' } : { t: '비교하기', sub: '단지 두 곳 나란히 보기', href: 'ask/' });
    const k = p.topics.find(x => CALC[x]) || 'buy';
    out.push({ t: '계산하기', sub: CALC[k][1], href: CALC[k][0] });
    out.push({ t: '말로 묻기', sub: '궁금한 걸 문장으로 물어보기', href: 'solve/' });
    return out;
  }

  /* ---------- 먼저 챙기기(2단계 — 앱 안 채팅에서 비서가 먼저 거는 말) ----------
     모두 이 기기 안에서 계산해요(서버·외부 AI 없음). 숫자는 공개 브리핑 자료 값 그대로 + 사용자가 넣은 날짜.
     ctx = { today, qa, M, briefs:{g: S|null}, wks:{g: W}, prefs, plans, watch:[{code,dong,apt,band}], homes:[…](동의했을 때만), mem: JDJ_AMEM.summary(동의했을 때만) }
     → [{id, kind, pri, head, body, nums:[{k,v}], at, tip, links:[{t,href,ext}], ask:[[qv,label]]}] 중요한 순. 화면은 앞에서 1~3개만 보여요.
     규칙: ① 차단(hold)이면 숫자 메시지 대신 '자료 확인 중' 하나(일정 알림은 그대로 — 사용자가 넣은 날짜라서)
           ② 내 일정 D-7·D-1·오늘 ③ 기억한 단지(내 집·관심·검색·비교) 새 실거래·신고가 ④ 전세 갱신 변동 ⑤ 비교했던 두 단지 가격 차 변화
           ⑥ 기억한 지역 청약 공고·부동산원 주간 지수·정부 발표 ⑦ 수집 실패는 '자료 없음(수집 실패) — 거래 없음 아님'(0건과 섞지 않음) */
  const PLAN_LINK = {
    jeonse: [{ t: '전세 만기 체크리스트', href: 'jeonse/checklist/' }, { t: '전세 안전 확인', href: 'jeonse/safety/' }],
    day: [{ t: '내 일정 달력', href: 'mine/calendar/' }],
    visit: [{ t: '단지 시세 확인', href: 'mine/' }, { t: '출퇴근 길 보기', href: 'map/' }],
    contract: [{ t: '전세 안전 확인', href: 'jeonse/safety/' }, { t: '집 살 때 드는 돈 계산', href: 'buy/' }],
    balance: [{ t: '취득세·드는 돈 계산', href: 'buy/' }, { t: '전세 계약 체크리스트', href: 'jeonse/checklist/' }],
    cy: [{ t: '청약 가점 계산', href: 'chungyak/' }, { t: '분양가·계약금 계산', href: 'chungyak/price/' }],
    loan: [{ t: '대출 한도·이자 계산', href: 'loan/' }, { t: '대출 서류 체크리스트', href: 'loan/checklist/' }],
    tax: [{ t: '세금 계산', href: 'tax/' }, { t: '양도세 계산', href: 'tax/transfer/' }]
  };
  /** 내 일정을 먼저 알려 드리는 날: 한 달 전·일주일 전·하루 전·당일 */
  const PLAN_DAYS = [30, 7, 1, 0];
  const PLAN_TIP = {
    jeonse: '만기 6~2개월 전이 재계약·이사 뜻을 알리는 기간이에요. 같은 단지 최근 전세 거래로 보증금을 확인해 보세요.',
    day: '그날 해야 할 일과 필요한 서류를 미리 확인해 두세요. 금액이 걸린 일이면 계산기로 다시 계산해 보세요.',
    visit: '가기 전에 그 단지 최근 실거래가를 확인하고, 출퇴근 시간대에 한 번 직접 다녀와 보세요.',
    contract: '계약 당일 등기부를 새로 떼어 빚(근저당)을 확인하고, 계약금은 집주인 본인 계좌로 보내세요.',
    balance: '잔금 직전에 등기부를 한 번 더 확인하고, 집을 샀다면 취득세는 잔금일부터 60일 안에 내야 해요.',
    cy: '공고문의 자격 조건과 내 가점을 다시 맞춰 보고, 계약금 마련 계획을 미리 세워 두세요.',
    loan: '만기 1~2달 전에 지금 은행 연장 조건과 다른 은행 조건을 함께 비교해 보세요.',
    tax: '기한을 넘기면 가산세가 붙어요. 계산기로 대략 금액을 확인하고, 헷갈리면 세무사와 확인하세요.'
  };
  /* 지번까지 봐야 같은 단지(12/28 독립 QA #908: 같은 동·이름·평형인데 지번이 다른 두 단지의 거래가 섞이던 것 — 실제로도 응암동 명남더블레스처럼 약 0.2%) */
  const lotOf = j => String(j == null ? '' : j).trim().split('-').map(x => x.replace(/^0+(?=\d)/, '')).join('-').replace(/-0*$/, '');
  /** 평형의 자료 열쇠: '84'·'84㎡'·'84㎡(25평)대' → '84㎡대', '45㎡ 미만' → '40㎡ 이하'(가장 작은 칸의 두 이름). 기록·알림·링크·거래 비교가 모두 이 열쇠 */
  const djBandKey = b => { const s = String(b == null ? '' : b).trim(), m = /^(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2)?\s*(?:\(\s*\d+\s*평\s*\))?\s*대?$/.exec(s); return m ? m[1] + '㎡대' : bandKey(s); };
  /** 기기에 남은 7일 기록을 지금 열쇠로 옮겨 담음(평형·이름 글자만 다른 옛 칸은 한 칸으로 — 같은 거래는 한 번, 자리는 마지막으로 본 날) */
  /* 같은 거래를 적은 모든 옛 줄을 한 번에: 본 날 = 가장 늦은 날, 나머지 칸 = 그 칸이 적힌 줄 가운데 가장 늦게 본 줄의 값(적힌 날이 같은데 값이 다르면 비움 — 권리 사용·미사용을 근거 없이 단정하지 않음).
     두 줄씩 차례로 합치면 앞에서 덮은 날짜가 다음 비교를 흐리므로(12/29 독립 QA #908) 원래 줄만 견줌 */
  /* 갱신 비교 근거(구분·증감률·종전 월세·환산액·환산율 = 5·6·8·9·10번 칸)는 한 줄에서 통째로 — 칸마다 따로 고르면 반전세 갱신이 순수 전세 갱신으로 바뀜(12/29 독립 QA #908).
     가장 늦게 본 온전한 줄(11칸)을 쓰고, 같은 날이거나 더 늦은 줄에 적힌 값(신규/갱신 구분·증감률·권리·종전 월세 — 줄 길이와 무관)이 하나라도 다르면 증감률·종전 월세·권리 여부를 모두 비워 갱신 비교를 하지 않음. 구분은 가장 늦은 날의 값(그날 서로 다르면 모름), 금액·건수는 그대로 */
  /* 전월세 줄: [처음 본 날, 계약일, 보증금, 월세, 종전 보증금, 구분, 증감률, 권리, 종전 월세, 환산액, 환산율, 마지막으로 확인한 날, 보류한 날(그날 자료가 엇갈려 비교하지 않음)]. 처음 본 날은 '이번 주' 셈에만, 값끼리의 앞뒤는 마지막으로 확인한 날(없으면 처음 본 날)로 가림 */
  const djObs = r => String(r[11] || r[0]);
  const djRow = L => { const has = v => v !== '' && v != null, n = Math.max(...L.map(r => r.length)), out = [L.map(r => String(r[0])).sort().pop()], TU = [5, 6, 8, 9, 10], tu = r => TU.map(i => (has(r[i]) ? String(r[i]) : '')).join('|'), max = X => X.map(String).sort().pop(), last = X => max(X.map(djObs));
    for (let i = 1; i < Math.min(n, 11); i++) { const V = L.filter(r => has(r[i])), d = V.length ? last(V) : '', U = [...new Set(V.filter(r => djObs(r) === d).map(r => String(r[i])))]; out.push(U.length === 1 ? V.find(r => djObs(r) === d && String(r[i]) === U[0])[i] : ''); }
    if (n > 11) out[11] = last(L); if (n < 7) return out;
    /* 보류한 줄(12번 칸 = 엇갈린 날)은 근거로 쓰지 않고, 그 엇갈린 날보다 늦은 날의 구분이 적힌 자료가 와야 풀림. 구분이 안 적힌 자료는 보류를 풀지도 지우지도 않음 */
    const held = L.filter(r => r[12]), hd = held.length ? max(held.map(r => r[12])) : '', X = L.filter(r => !r[12]), B = X.filter(r => has(r[5])), F = B.filter(r => r.length >= 11), C = F.length ? F : B;
    const hold = (day, kinds) => { while (out.length < 11) out.push(''); const K = [...new Set(kinds.map(v => (has(v) ? String(v) : '')))]; out[5] = K.length === 1 ? K[0] : ''; [6, 7, 8, 9, 10].forEach(i => { out[i] = ''; }); out[11] = last(L); out[12] = day; return out; }, hk = held.filter(r => String(r[12]) === hd).map(r => r[5]);
    if (!C.length) return hd ? hold(hd, hk) : out;
    const d = last(C); if (hd && hd >= d) return hold(hd, hk.concat(B.filter(r => djObs(r) === hd).map(r => r[5])));
    const T = C.filter(r => djObs(r) === d), P = T[0], off = r => [5, 6, 7, 8, 9, 10].some(i => has(r[i]) && (has(P[i]) ? String(r[i]) !== String(P[i]) : i !== 7)), G = X.filter(r => djObs(r) >= d);
    if (new Set(T.map(tu)).size > 1 || G.some(off) || new Set(T.filter(r => has(r[7])).map(r => String(r[7]))).size > 1) { const ld = last(B); return hold(last(G), B.filter(r => djObs(r) === ld).map(r => r[5])); }
    TU.forEach(i => { if (i < n) out[i] = P[i] == null ? '' : P[i]; }); if (out[5] === '신규' && n > 7) out[7] = '';   // 신규 계약에는 갱신요구권이 없음(앞서 본 줄의 값을 이어받지 않음)
    return out; };
  /** 이번 주 전월세 신고 수 = 기록 줄 수 − 고쳐진 신고로 겹친 수(어느 줄인지는 모름) */
  const rtN = h => Math.max(1, (h.rt || []).length - (h.u || []).reduce((s, r) => s + r[1], 0));
  function djHist(hist) {
    const G = {}, H = {}, same = r => r.slice(1, 5).join('|');
    Object.keys(hist || {}).forEach(k => { const x = hist[k]; if (!x || !Array.isArray(x.tr) || !Array.isArray(x.rt)) return;
      const p = String(k).split('|'), id = p.length < 4 ? k : [p[0], p[1], aptQ(p[2]), djBandKey(p[3])].concat(p.slice(4)).join('|');
      (G[id] = G[id] || []).push({ x, old: !(Array.isArray(x.j) && x.j.length) && !(p[1] && p[4]) }); });   // old = 자리 기록이 없는 덜 적힌 칸
    Object.keys(G).forEach(id => { const L = G[id].some(z => !z.old) ? G[id].filter(z => !z.old) : G[id], h = H[id] = {};
      ['tr', 'rt'].forEach(c => { const m = new Map(); L.forEach(z => z.x[c].forEach(r => { if (Array.isArray(r)) (m.get(same(r)) || m.set(same(r), []).get(same(r))).push(r); })); h[c] = Array.from(m.values(), R => (R.length > 1 ? djRow(R) : R[0].slice())); if (L.length > 1) h[c].sort((a, b) => (String(a) < String(b) ? -1 : 1)); });
      const J = [].concat(...L.map(z => (Array.isArray(z.x.j) ? z.x.j : []))); if (J.length) { const m = new Map(); J.forEach(r => { if (!(m.get(r[1]) >= r[0])) m.set(r[1], r[0]); }); h.j = Array.from(m, z => [z[1], z[0]]); if (L.length > 1) h.j.sort((a, b) => (a.join() < b.join() ? -1 : 1)); }
      const U = new Map(); L.forEach(z => (Array.isArray(z.x.u) ? z.x.u : []).forEach(r => { if (Array.isArray(r) && r[1] > 0) U.set(r[0] + '|' + r[2], r); })); if (U.size) h.u = Array.from(U.values()); });
    return H;
  }
  const djId = d => [d.code, d.dong || '', aptQ(d.apt), djBandKey(d.band)].concat(lotOf(d.jibun) ? [lotOf(d.jibun)] : []).join('|');
  /** 단지 평형 글자(대표 12/29 '리센츠 전용 84㎡가 25평대로 표기'): 공급면적이 확인된 단지는 '33평형(전용 84㎡대)', 아니면 '전용 84㎡대'만.
      전용면적을 평으로 바꿔 적지 않음 — 평형은 건축물대장 공급면적(supply/{구}.json, trade-list.js pyBand)으로만. 예전에 저장된 '84㎡(25평)대'도 여기서 바로잡음 */
  const TLP = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const bandPy = (b, d) => {
    const raw = String(b || '').trim(), m = /^(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2)?\s*(?:\([\d.]+평\))?\s*(대|이하|이상|미만)?$/.exec(raw); if (!m) return raw;
    const key = `${m[1]}㎡${m[2] && m[2] !== '대' ? ' ' + m[2] : '대'}`, T = d ? TLP() : null; let p = '';
    try { p = T && T.pyBand ? T.pyBand(Object.assign({}, d, { band: key })) : ''; } catch (e) { p = ''; }
    const t = '전용 ' + (typeof bandName === 'function' ? bandName(key) : key); return p ? `${p}(${t})` : t;
  };
  const djRef = d => ({ code: String(d.code || ''), dong: String(d.dong || ''), apt: String(d.apt || ''), band: String(d.band || ''), jibun: String(d.jibun || '') });
  /** 단지 상세 화면 주소(assets/assistant-tools.js danjiHref 와 같은 규칙 — 그 파일이 없을 때도 같은 모양) */
  const djHref = (d, band) => {
    const AT = root.JDJ_ATOOLS || (typeof require === 'function' ? (() => { try { return require('./assistant-tools.js'); } catch (e) { return null; } })() : null);
    band = band ? djBandKey(band) : band;   // 단지 정보 화면은 자료 열쇠와 꼭 같아야 그 평형을 엶
    if (AT && AT.danjiHref) return AT.danjiHref(d, band);
    if (!d || !/^\d{5}$/.test(String(d.code || '')) || !d.apt) return '';
    return 'mine/?d=' + encodeURIComponent([String(d.code), d.dong || '', d.jibun || '', d.apt].join('|')) + (band ? '&b=' + encodeURIComponent(band) : '') + '&from=asst';
  };
  /* 전세 갱신 인상률(대표 12/24 헬리오시티 '+30% 갱신' 카드): 국토부 같은 신고 건의 '종전 보증금'(preDeposit)과 비교 — 다른 계약을 짝짓지 않음.
     계약구분이 '갱신'이고 종전 계약에 월세가 없을 때만(서버 brief.py 가 그 경우에만 up 을 넣음). 종전이 반전세면 보증금만 비교하면 틀려서 null.
     신규·미기재 계약은 절대 '갱신'으로 쓰지 않음. 5% 초과 = 계약갱신요구권을 쓰지 않은 합의 재계약(갱신요구권을 쓰면 증액 5% 이내 — 주택임대차보호법 제7조) */
  /* 12/24 엔진 후속: 종전 월세(prem)가 있으면 서버가 법정 전환율(cr %, min(10, 기준금리+2))로 환산한 종전 보증금(pe)과 비교.
     갱신요구권 사용 여부(rr: 1 사용 · 0 미사용)가 원자료에 있으면 확정으로, 없으면(예전 자료) 5% 초과일 때만 '~로 보여요' */
  function renBase(t) { if (!t || !(+t.pre > 0)) return null; return +t.prem > 0 ? (+t.pe > 0 ? +t.pe : null) : +t.pre; }
  function renUp(t) {
    if (!t || t.ty !== '갱신' || t.mo || !(+t.dep > 0) || !(+t.pre > 0) || t.up == null || t.up === '' || !Number.isFinite(+t.up)) return null;
    const b = renBase(t); if (!b) return null;
    return Math.round((+t.dep / b - 1) * 1000) / 10;
  }
  const RR_CAP = 5;
  /* 종전 계약 글: '10억 원' / 반전세면 '9억 5,900만 원·월 40만 원(전환율 4.5%로 환산 10억 6,567만 원)' */
  function renPreTxt(pre, prem, pe, cr) { return +prem > 0 && +pe > 0 ? `${won(+pre)}·월 ${won(+prem)}(전환율 ${+cr}%로 환산 ${won(+pe)})` : won(+pre); }
  /* 갱신요구권 글: rr 확정이면 그대로, 모르면 5% 초과일 때만 추정 */
  function renRrTxt(rr, pct) {
    if (rr === 1 || rr === '1') return pct > RR_CAP + 0.05 ? `계약갱신요구권 사용 신고인데 ${RR_CAP}%를 넘어 신고 내용 확인이 필요해요` : '계약갱신요구권 사용';
    if (rr === 0 || rr === '0') return '계약갱신요구권 미사용(합의 재계약)';
    return pct > RR_CAP + 0.05 ? `${RR_CAP}% 넘게 올라 계약갱신요구권을 쓰지 않은 재계약으로 보여요` : `갱신요구권 상한(${RR_CAP}%) 안`;
  }
  /** 평형 비교 열쇠: 예전 저장 글자('84'·'84㎡'·'84㎡(25평)대')와 '84㎡대'는 같은 평형 */
  const bandEq = (a, b) => djBandKey(a) === djBandKey(b);
  const sameDj = (t, d) => t && aptEq(t.a, d.apt) && (!d.band || bandEq(t.b, d.band)) && (!d.dong || t.d === d.dong) && (!lotOf(d.jibun) || lotOf(t.j) === lotOf(d.jibun));   // 저장된 동·지번이 있으면 거래에도 있고 같아야(동·지번 없는 거래는 어느 단지에도 넣지 않음)
  /** 거래의 자리 = '동|지번'. 저장된 동·지번이 둘 다 있으면 자리가 하나로 정해짐 */
  const placeOf = t => (t.d || '') + '|' + lotOf(t.j), djFull = d => !!d.dong && !!lotOf(d.jibun);
  /** 저장 목록의 두 항목이 같은 단지·평형인지: 동·지번은 둘 다 있을 때만 다르면 다른 단지 */
  const djSame = (x, y) => String(x.code) === String(y.code) && aptEq(x.apt, y.apt) && bandEq(x.band, y.band) && (!x.dong || !y.dong || x.dong === y.dong) && (!lotOf(x.jibun) || !lotOf(y.jibun) || lotOf(x.jibun) === lotOf(y.jibun));
  /** 동·지번을 덜 적은 항목이 저장 목록의 서로 다른 두 단지에 다 맞으면(10-1 과 20-1) 어느 쪽인지 정할 수 없음 — 저장 차례와 상관없이 같은 판단 */
  const half = p => /^\||\|$/.test(p);   // 동이나 지번이 빠진 자리 — 저장 항목도 거래도 덜 적혔으면 이름이 같다고 그 단지로 정하지 않음
  const djPl = x => Object.assign({}, x, { band: '' });
  const djAmb = (d, all) => { if (djFull(d)) return false; const p = djPl(d), c = (all || []).filter(x => x && x !== d && x.code && x.apt).map(djPl).filter(x => djSame(x, p)); return c.some((x, i) => c.slice(i + 1).some(y => !djSame(x, y))); };
  /** 그 단지라고 말할 수 없는지: 목록에서 애매(amb)하거나, 동·지번을 덜 적었는데 오늘 공개 자료(매매·전월세 함께)와 지난 7일에 본 자리(seen = [[날, '동|지번']…])를 합쳐 자리가 둘 이상(자리 증거는 평형과 상관없이 모음 — 평형은 가격을 셀 때만) */
  const djVague = (d, S, seen) => { if (d.amb) return true; if (djFull(d)) return false; const p = new Set((S ? (S.trades || []).concat(S.rents || []) : []).filter(t => sameDj(t, djPl(d))).map(placeOf).concat((seen || []).map(r => r[1]))); return p.size > 1 || Array.from(p).some(half); };
  /** 내 단지 목록 만들기(내 집 → 관심 → 대화 → 기억 차례, 앞 5곳): 같은 단지는 한 번만(지번·동을 아는 쪽 정보로 채움), 평형 없는 항목은 같은 단지에 평형 있는 항목이 있으면 뺌.
      두 단지에 다 맞는 덜 적은 항목은 어느 쪽에도 합치지 않음 — 내 집이거나 같은 평형 항목이 따로 없으면 남겨 '확인 중'(amb), 그 밖은 뺌 */
  function djList(items) {
    const all = (items || []).filter(d => d && d.code && d.apt), out = [];
    all.forEach(d => {
      if (djAmb(d, all)) { if ((d.own || !all.some(x => x !== d && djSame(x, d) && !djAmb(x, all))) && !out.some(x => x.amb && djSame(x, d))) out.push(Object.assign({}, d, { amb: 1 })); return; }
      const o = out.find(x => !x.amb && djSame(x, d)); if (!o) { out.push(Object.assign({}, d)); return; }
      if (!o.dong && d.dong) o.dong = d.dong; if (!lotOf(o.jibun) && lotOf(d.jibun)) o.jibun = d.jibun; if (d.own) o.own = d.own; });
    return out.filter(d => d.band || d.amb || !out.some(x => x.band && djSame(djPl(x), d))).slice(0, 5);
  }
  /** 그 단지 거래만(k = 'trades' | 'rents'). 어느 단지인지 모르면 하나도 쓰지 않음 */
  const djRows = (S, k, d, seen) => !S || djVague(d, S, seen) ? [] : (S[k] || []).filter(t => sameDj(t, d));
  const REL = { own: '내 집', watch: '관심 단지', search: '찾아본 단지', cmp: '비교한 단지' };
  const won0 = m => won(Math.abs(m));
  /** 전국 한 줄(market.json kr·seoul) — 오늘 날짜 자료·정상일 때만. 숫자는 자료 그대로 */
  function nationLine(M, today) {
    if (!M || !M.kr || M.date !== today || (M.status && M.status !== 'ok')) return null;
    const k = M.kr, s = M.seoul, n = Number(k.n) || 0, w = windowText(M.win);
    const at = `국토교통부 실거래 공개 자료 · ${dateKo(M.date)} 기준`;
    if (!n) return { body: `${w} 아파트 매매는 전국 0건이에요(자료는 정상으로 받았어요).`, nums: [{ k: '전국 새 매매', v: '0건' }], at };
    let body = `${w} 아파트 매매는 전국 ${n.toLocaleString('ko-KR')}건${k.gn ? `(시·군·구 ${k.gn}곳)` : ''}이고, 그중 신고가가 ${(Number(k.nhi) || 0).toLocaleString('ko-KR')}건이에요.`;
    if (s && s.n) body += ` 서울은 ${Number(s.n).toLocaleString('ko-KR')}건 중 신고가 ${Number(s.nhi) || 0}건이에요.`;
    return { body, nums: [{ k: '전국 새 매매', v: n.toLocaleString('ko-KR') + '건' }, { k: '신고가', v: (Number(k.nhi) || 0) + '건' }], at };
  }
  /* ---------- ① 주말·오늘 전국 부동산 핫이슈(대표 2026-12-07 08:05 — 검색한 지역 소식만이 아니라 전국에서 많이 보도된 이슈 + 나와의 연관성) ----------
     자료: 공개 data/news.json {at, win, items:[{id,t,src,u,d,k,rg,n,why}]} (tools/news-collect.js — Google 뉴스 제목·언론사·링크만, 같은 이슈 묶음·언론사 수 n).
     연관성은 이 기기 안에 있는 것만: 관심 지역·단지, 내 집, 내 일정(전세 만기·잔금·계약·청약), 청약 가점, 고른 관심 주제, 최근 질문(30일).
     겹치는 게 없으면 이유를 지어내지 않고 '전국 이슈'라고만. 열쇠 = 이슈 id(같은 이슈는 다시 보내지 않음) */
  const HOT_ACT = { '대출': { t: '내 대출 한도 다시 계산', href: 'loan/' }, '세금': { t: '내 집 세금 미리 보기', href: 'tax/' }, '청약': { t: '내 청약 가점 다시 보기', href: 'chungyak/' },
    '전세': { t: '전세 안전 확인', href: 'jeonse/safety/' }, '재건축': { t: '재개발·재건축 구역 보기', href: 'villa/' }, '교통': { t: '지도에서 교통 예정 보기', href: 'map/?fu=1' },
    '공급': { t: '지도에서 개발·공급 예정 보기', href: 'map/?fu=1' }, '정책': { t: '내 상황 계산해 보기', href: 'buy/' }, '시장': { t: '오늘 브리핑 보기', href: 'brief/' }, '기타': { t: '오늘 브리핑 보기', href: 'brief/' } };
  const HOT_Q = { '대출': QRX.loan, '세금': QRX.tax, '청약': QRX.cy, '전세': /(전세|월세|보증금|세입자)/, '재건축': QRX.supply, '교통': QRX.transit, '공급': QRX.supply, '정책': /(규제|대책|토지거래|조정대상|투기과열)/ };
  const HOT_TOPIC = { '대출': ['loan', 'buy'], '세금': ['tax'], '청약': ['cy'], '전세': ['jeonse'], '재건축': ['redev'], '공급': ['buy', 'redev'], '정책': ['buy'], '시장': ['buy'] };
  const ega = w => (c => c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이' : '가')(String(w || '').charCodeAt(String(w || '').length - 1));
  /** 한 이슈가 나와 어떻게 이어지는지 → {why, next, act, hit(0~3), ar(관심 지역 이름)} — 없으면 hit 0 과 '전국 이슈' */
  function hotRelate(x, rc) {
    rc = rc || {}; x = x || {};
    const k = x.k || '기타', t = String(x.t || ''), rg = String(x.rg || ''), plans = rc.plans || [], homes = rc.homes || [], f = rc.f || {};
    const qs = (rc.qs || []).filter(q => q && q.t && (!rc.now || !q.at || (q.at <= rc.now && rc.now - q.at < 30 * 864e5)));   // 앞으로 날짜(시계 어긋남)·30일 지난 질문은 관련 근거로 안 씀(engine PR #262)
    const plan = ks => plans.filter(p => ks.indexOf(p.k) >= 0 && (!rc.today || p.d >= rc.today)).sort((a, b) => a.d < b.d ? -1 : 1)[0];
    const pl = p => `${dateKo(p.d)} ${p.t || (KINDS[p.k] || {}).t || '일정'}`;
    const topics = rc.topics || [], tp = ks => ks.some(q => topics.indexOf(q) >= 0);
    const qHit = HOT_Q[k] ? qs.find(q => HOT_Q[k].test(q.t)) : null;
    let why = '', hit = 0, act = HOT_ACT[k] || HOT_ACT['기타'], next = '';
    if (k === '대출') {
      const pj = plan(['jeonse']), pb = plan(['visit', 'contract', 'balance', 'loan']);
      if (pb) { why = `${pl(pb)} 일정이 있어서 대출 한도·이자가 달라질 수 있어요.`; hit = 3; }
      else if (pj) { why = `${pl(pj)} 일정이 있어요 — 전세대출 조건이 바뀔 수 있어요.`; hit = 3; }
      else if (f.buy || tp(['buy', 'loan'])) { why = '집 살 계획·대출에 관심이 있으시면 한도가 줄거나 이자가 달라질 수 있어요.'; hit = 2; }
      else if (qHit) { why = '최근 대출·금리를 물어보셨어요.'; hit = 2; }
      next = '바뀐 조건으로 내 대출 한도와 달마다 갚을 돈을 다시 계산해 보세요.';
    } else if (k === '세금') {
      const pt = plan(['tax', 'balance', 'contract']);
      if (homes.length) { why = `내 집(${homes[0].apt})이 있으셔서 내는 세금이 달라질 수 있어요.`; hit = 3; }
      else if (f.own) { why = '내 집을 등록해 두셔서 내는 세금이 달라질 수 있어요.'; hit = 3; }
      else if (pt) { why = `${pl(pt)} 일정이 있어서 세금이 달라질 수 있어요.`; hit = 3; }
      else if (tp(['tax'])) { why = '세금에 관심 있다고 고르셨어요.'; hit = 2; }
      else if (qHit) { why = '최근 세금을 물어보셨어요.'; hit = 2; }
      next = '내 집 기준으로 세금을 미리 계산해 보세요. 확정 전 발표면 원문에서 시행일을 꼭 확인하세요.';
    } else if (k === '청약') {
      const pc = plan(['cy']), sc = rc.cyScore != null ? rc.cyScore : f.cy != null ? f.cy : null;
      if (pc) { why = `${pl(pc)} 일정이 있어요.`; hit = 3; }
      else if (sc != null && sc !== '') { why = `청약 가점(${sc}점)을 계산해 두셨어요 — 이 소식이 당첨 가능성에 영향을 줄 수 있어요.`; hit = 3; }
      else if (tp(['cy'])) { why = '청약에 관심 있다고 고르셨어요.'; hit = 2; }
      else if (qHit) { why = '최근 청약을 물어보셨어요.'; hit = 2; }
      next = '공고문의 자격 조건과 내 가점을 다시 맞춰 보세요.';
    } else if (k === '전세') {
      const pj = plan(['jeonse']);
      if (pj) { why = `${pl(pj)} 일정이 있어요 — 재계약·이사 준비에 영향을 줄 수 있어요.`; hit = 3; act = { t: '전세 만기 체크리스트', href: 'jeonse/checklist/' }; }
      else if (tp(['jeonse'])) { why = '전세에 관심 있다고 고르셨어요.'; hit = 2; }
      else if (qHit) { why = '최근 전세를 물어보셨어요.'; hit = 2; }
      next = '내 보증금이 집값에 비해 안전한지 먼저 확인해 보세요.';
    } else {
      /* 단지 이름이 제목에 직접 나온 것(3)과 그 단지가 있는 동 이름만 나온 것(2)을 나눔 — 동만 맞으면 '단지 이름이 나와요'라고 하지 않음(engine PR #262) */
      const all = homes.concat(rc.danji || []);
      const dh = all.find(d => d && d.apt && String(d.apt).length >= 2 && t.indexOf(d.apt) >= 0);
      const dd = dh ? null : all.find(d => d && d.dong && String(d.dong).length >= 2 && t.indexOf(d.dong) >= 0);
      if (dh) { why = `${homes.indexOf(dh) >= 0 ? '내 집' : '관심 단지'} ${dh.apt}${dh.dong ? `(${dh.dong})` : ''} 이름이 제목에 나와요.`; hit = 3; }
      else if (dd) { why = `${homes.indexOf(dd) >= 0 ? '내 집' : '관심 단지'} ${dd.apt ? dd.apt + ega(dd.apt) + ' 있는' : ''} ${dd.dong} 소식이에요.`.replace(/\s+/g, ' '); hit = 2; }
      else if (HOT_TOPIC[k] && tp(HOT_TOPIC[k])) { why = `${{ '재건축': '재개발·재건축', '공급': '매매·재개발', '정책': '매매', '시장': '매매' }[k] || k}에 관심 있다고 고르셨어요.`; hit = 1; }
      else if (qHit) { why = '최근 비슷한 것을 물어보셨어요.'; hit = 1; }
      next = { '재건축': '원문에서 구역·단계(추진·확정)를 확인하고, 내 관심 단지와 가까운지 지도에서 보세요.', '교통': '지도에서 내 단지와 예정 노선·역 사이 거리를 확인하고, 원문에서 단계(검토·확정·착공)를 확인해 보세요.',
        '공급': '원문에서 위치·물량·입주 시기를 확인하고, 내 관심 지역과 가까운지 보세요.', '정책': '내 상황에 해당하는지 원문에서 대상·시행일을 먼저 확인해 보세요.', '시장': '내 관심 지역 숫자와 함께 보세요. 기사 한 건으로 흐름을 판단하긴 일러요.' }[k] || '내 상황에 해당하는지 원문을 먼저 확인해 보세요.';
    }
    /* 지역: 제목 지역이 관심 지역과 같거나(구) 그 지역이 속한 시·도면 이유에 덧붙임 */
    let ar = '';
    if (rg && rg !== '전국') {
      const ex = (rc.areas || []).find(a => a && a.n && (String(a.n) === rg || String(a.n).indexOf(rg) >= 0 || rg.indexOf(String(a.n).replace(/(특별시|광역시)$/, '')) >= 0));
      const sd = ex ? null : (rc.areas || []).find(a => a && a.sd && (shortSd(a.sd).indexOf(rg) === 0 || (rg === '수도권' && /^(서울|경기|인천)/.test(shortSd(a.sd)))));
      if (ex) { ar = ex.n; why = `관심 지역 ${ex.n} 소식이에요.` + (why ? ' ' + why : ''); hit = Math.max(hit, 2) + (hit ? 1 : 0); }
      else if (sd) { ar = sd.n; why = `관심 지역 ${sd.n}${ega(sd.n)} 속한 ${rg} 소식이에요.` + (why ? ' ' + why : ''); hit = Math.max(hit, 1) + (hit ? 1 : 0); }
    }
    if (!hit) why = rg && rg !== '전국' ? `${rg} 소식이에요 — 관심 지역·일정과 직접 연결은 확인되지 않았어요.` : '전국 이슈예요 — 관심 지역·일정과 직접 연결은 확인되지 않았어요.';
    return { why, next, act, hit: Math.min(hit, 4), ar };
  }
  /** news.json → 아침 소식 맨 앞 '핫이슈' 메시지(나와 관련 순 상위 top개, 기본 3). 4일보다 오래된 파일이면 쓰지 않음(지난 소식을 새 소식처럼 보내지 않게) */
  /* 전국 큰 이슈(대표 12/8 08:22 '디에이치 반포124 분양가 역대 최고 같은 뉴스가 빠짐'): 최고가·역대·대단지 분양·분양가·규제·금리·세법 등 — 관심 지역과 상관없이 하루 1~2개는 앞쪽에 */
  const BIG = /(최고가|역대|사상\s*최고|최대어|대단지|분양가|분상제|분양가\s*상한|규제|대책|기준금리|금리\s*(인상|인하|동결)|세법|양도세|종부세|토지거래허가|토허|DSR|LTV|공급\s*대책)/;
  const BIG_LONG = /(최고가|역대|사상\s*최고|최대어|대단지|분양가|분상제)/;
  const bigOf = x => !!(x && (BIG_LONG.test(String(x.t || '')) || (+x.n || 0) >= 8 || ((x.big || BIG.test(String(x.t || ''))) && (+x.n || 0) >= 2)));   // 여러 언론이 다룬 것만(최고·역대·분양가는 한 곳이어도)
  /** 분양 뉴스 제목 → { name 단지, ppy 3.3㎡당 만 원, place [동 후보 낱말], day 모집공고 날(일) } 또는 null — '평당 9천768만원'·'3.3㎡당 9,768만원' 둘 다 */
  function bunInfo(t) {
    t = String(t || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/분양/.test(t)) return null;
    const m = /(?:평당|3\.3\s*㎡\s*당|3\.3㎡당)\s*(?:(\d+)\s*천\s*(\d{1,3})?|([\d,]{3,6}))\s*만/.exec(t);
    if (!m) return null;
    const ppy = m[3] ? +m[3].replace(/,/g, '') : (+m[1]) * 1000 + (+(m[2] || 0));
    if (!(ppy >= 500 && ppy <= 50000)) return null;
    /* 제목이 따옴표로 시작해도('디에이치 반포124' 분양가… — 12/10 대표 휴대폰) 단지 이름을 읽음: 따옴표만 지우고 찾기 */
    const nm = /^([^,…·]+?)\s*,?\s*(?:일반\s*)?분양가/.exec(t.replace(/["'“”‘’]/g, ' ').replace(/\s+/g, ' ').trim()), name = nm ? nm[1].trim().slice(0, 30) : '';
    const place = name.split(' ').map(w => w.replace(/\d+$/, '').replace(/(아파트|단지)$/, '')).filter(w => /^[가-힣]{2,4}$/.test(w) && !/^(디에이치|래미안|자이|아이파크|푸르지오|힐스테이트|롯데캐슬|더샵|e편한세상|아크로|르엘|써밋|프레스티지|센트럴|트리니원|원베일리|포레|일반)$/.test(w));
    const dd = /(\d{1,2})\s*일\s*(?:입주자\s*)?모집\s*공고/.exec(t);
    return { name, ppy, place, day: dd ? +dd[1] : null };
  }
  /** 분양가 어림(84㎡ = 34평형 × 3.3㎡당 값) vs 같은 동 84㎡대 최근 3개월 실거래(1~2층 뺀 단지별 중간값, 거래 많은 3곳) */
  function bunCompare(info, units, dong) {
    if (!info || !Array.isArray(units) || !dong) return null;
    const us = units.filter(u => u && u[1] === dong && u[3] === '84㎡대' && Array.isArray(u[11]) && u[11].length);
    if (!us.length) return null;
    const last = Math.max(...us.map(u => Math.max(...u[11].map(t => Math.floor(+t[0] / 100))))), y = Math.floor(last / 100), mo = last % 100;
    const from = (mo > 2 ? y * 100 + mo - 2 : (y - 1) * 100 + mo + 10);
    const med = a => { const s2 = a.slice().sort((p, q) => p - q), n = s2.length; return n % 2 ? s2[(n - 1) / 2] : (s2[n / 2 - 1] + s2[n / 2]) / 2; };
    const rows = us.map(u => { const xs = u[11].filter(t => Math.floor(+t[0] / 100) >= from && !(t[2] != null && +t[2] <= 2)).map(t => +t[3]).filter(v => v > 0); return xs.length ? { apt: u[2], m: Math.round(med(xs)), n: xs.length } : null; })
      .filter(Boolean).sort((p, q) => q.n - p.n || q.m - p.m).slice(0, 3);
    if (!rows.length) return null;
    const est = Math.round(info.ppy * 34), d = rows.map(r => r.m - est);
    return { est, rows, lo: Math.min(...d), hi: Math.max(...d), from, to: last };
  }
  /** 분양 카드에 붙이는 우리 분석(기사 숫자 아닌 집예보 실거래) */
  function bunCard(card, info, B, rc, today) {
    const r100 = v => Math.round(v / 100) * 100, r1k = v => Math.round(v / 1000) * 1000;
    const won1 = v => won(r1k(Math.abs(v))), my = (rc.px || []).find(q => q && q.p > 0), est = B ? B.est : Math.round(info.ppy * 34);
    const both = B && B.lo >= 0 ? `실거래가 분양가 어림보다 ${won1(B.lo)}~${won1(B.hi)} 높아요` : B && B.hi <= 0 ? `실거래가 분양가 어림보다 ${won1(B.hi)}~${won1(B.lo)} 낮아요` : B ? `실거래와 분양가 어림 차이는 ${won(r1k(B.lo))}~${won(r1k(B.hi))}예요` : '';
    const eok = v => (v >= 0 ? '+' : '−') + (Math.round(Math.abs(v) / 1000) / 10) + '억';
    const out = Object.assign({}, card, { hk: '청약', big: 1, tag0: my ? `${String(my.apt).replace(/아파트$/, '').slice(0, 6)}보다 ${eok(est - my.p)}` : '전국 관심 이슈',
      num: `3.3㎡당 ${info.ppy.toLocaleString('ko-KR')}만 원`,
      body: B ? `84㎡(34평형) 분양가를 단가로 어림하면 약 ${won(r100(est))}. 같은 ${B.dong} 84㎡대 최근 실거래(국토교통부 자료)와 단순 비교하면 ${both}.` : `84㎡(34평형) 분양가를 단가로 어림하면 약 ${won(r100(est))}예요.`,
      nums: [{ k: '분양가 어림(84㎡·34평형)', v: '약 ' + won(r100(est)) }].concat(B ? B.rows.map(r => ({ k: `${r.apt} 84㎡대 실거래`, v: won(r.m) })) : []),
      bars: [{ t: '분양가 어림', v: est, me: 1 }].concat(B ? B.rows.map(r => ({ t: r.apt, v: r.m, n: r.n })) : []),
      numSrc: B ? `실거래: 국토교통부 실거래 ${String(B.from).slice(0, 4)}년 ${+String(B.from).slice(4)}월~${+String(B.to).slice(4)}월 계약, 1~2층 뺀 단지별 중간값(거래 많은 3곳) — 기사 숫자가 아니에요. 분양가 어림 = 기사 단가 × 34평(84㎡ 공급면적 어림).` : '분양가 어림 = 기사 단가 × 34평(84㎡ 공급면적 어림).',
      tip: '주의할 점 · 층·향·옵션·세금을 넣지 않은 단순 비교예요. 당첨돼도 확정 수익이 아니고, 대출 규제에 따라 필요한 현금이 크게 달라져요.',
      why: my ? `관심 단지 ${my.apt} 시세(${won(my.p)})보다 분양가 어림이 ${won1(est - my.p)} ${est >= my.p ? '높아요' : '낮아요'}.${rc.cyScore != null ? ` 내 청약 가점 ${rc.cyScore}점으로 자격·가능성을 볼 수 있어요.` : ''}` : rc.cyScore != null ? `내 청약 가점 ${rc.cyScore}점으로 자격·가능성을 볼 수 있어요.` : '전국 관심 이슈예요 — 여러 언론이 다룬 큰 분양 소식이에요.',
      links: [{ t: '청약 공고·가점 보기', href: 'chungyak/' }].concat((card.links || []).filter(l => l && l.ext)),
      ask: [['~' + (info.name || '이 단지') + ' 청약 자격 돼요?', '청약 자격 돼요?'], ['~' + (info.name || '이 단지') + ' 84㎡ ' + won(r100(est)) + ' 청약하려면 필요한 현금은?', '필요한 현금은?']] });
    if (info.day) { const ty = +today.slice(0, 4), tm = +today.slice(5, 7), td = +today.slice(8, 10); const m2 = info.day >= td ? tm : tm % 12 + 1, y2 = info.day >= td || tm < 12 ? ty : ty + 1; const d2 = `${y2}-${String(m2).padStart(2, '0')}-${String(info.day).padStart(2, '0')}`; if (isDate(d2)) { out.due = [{ d: d2, t: `${info.name} 입주자모집공고` }]; out.ask.push(['+' + d2 + '|' + `${info.name} 입주자모집공고`, '일정 알림 받기']); } }
    return out;
  }
  /* 부동산 소비자와 무관한 기관 내부 소식(공공기관 IT 용역·표준 인증·조달·인사 — 12/10 'LH, 청약플러스까지 IT 서비스관리 국제표준 인증 확대'가 이슈로 올라옴)은 빼요.
     인사 소식이라도 대책·규제·대출·세제·금리·집값 낱말이 있으면 남김. 같은 규칙: tools/news-collect.js RE_OFF(모으는 쪽에서도 뺌, engine #239) */
  const RE_OFF = /(?:IT\s*서비스|서비스\s*관리\s*(?:체계|인증)?|정보\s*시스템|정보화\s*사업|전산\s*용역|(?:시스템|IT|SW|소프트웨어|클라우드|정보화|전산)\s*\S{0,8}\s*(?:구축|고도화|입찰|발주|용역|사업자)|(?:국제\s*)?표준\s*인증|ISO\s*\d*\s*인증|인증\s*(?:획득|취득|확대|갱신|수여)|조달청|나라장터|\[인사\]|인사\s*(?:발령|이동|단행)|임원\s*인사|(?:사장|원장|이사장|본부장|대표)\s*(?:취임|이임|선임|연임|내정|공모)|신임\s*(?:사장|원장|이사장|본부장))/i, RE_OFF_KEEP = /(?:대책|규제|공급\s*확대|대출|세제|금리|집값|청약\s*제도)/;
  /* 부동산 낱말이 하나도 없는 제목은 소식이 아님(12/18 '지금은 구조대가 없다'가 전국 관심 이슈로 — 대표 10:43) */
  const RE_RE = /(부동산|아파트|주택|집값|주거|전세|월세|전월세|매매|분양|청약|재건축|재개발|정비|입주|공급|택지|신도시|토지|땅|오피스텔|빌라|다세대|상가|임대|임차|대출|주담대|DSR|LTV|금리|기준금리|세금|양도세|취득세|보유세|종부세|재산세|공시가|규제|토허|허가구역|국토부|국토교통부|LH|SH|HUG|부동산원|미분양|시세|실거래|신고가|건설|시공|조합|역세권|GTX|철도|지하철|역\b|개발|개통|착공|준공)/;
  const offTopic = t => (RE_OFF.test(String(t || '')) && !(/(취임|이임|선임|연임|내정|인사)/.test(String(t || '')) && RE_OFF_KEEP.test(String(t || '')))) || !RE_RE.test(String(t || ''));
  function hotNews(N, rc, top) {
    rc = rc || {}; const today = rc.today || todayKST();
    if (!N || !Array.isArray(N.items) || !N.at) return [];
    const atDay = todayKST(Date.parse(N.at)); if (!isDate(atDay) || dday(atDay, today) < -3 || dday(atDay, today) > 1) return [];
    const wkend = (d => d === 0 || d === 1 || d === 6)(new Date(today + 'T00:00:00Z').getUTCDay());
    /* 큰 이슈는 날짜 창을 5일까지(목요일 오후 단독 보도가 월요일 아침에 빠지던 것 — 대표 12/8) */
    const list = N.items.filter(x => x && x.t && x.id && !offTopic(x.t) && isDate(x.d) && dday(x.d, today) <= 0 && dday(x.d, today) >= (BIG_LONG.test(String(x.t || '')) ? -5 : -4)).slice(0, 10).map((x, i) => ({ x, i, r: hotRelate(x, rc), big: bigOf(x) }));   // 오늘 뒤 날짜 기사는 빼기(engine PR #262)
    list.sort((a, b) => b.r.hit - a.r.hit || (+b.x.sc || +b.x.n || 0) - (+a.x.sc || +a.x.n || 0) || a.i - b.i);   // 선정 점수 sc(대표 12/13 08:45 — 매체 수·최근 24시간·영향·핵심지·분양 홍보 감점), 없으면 매체 수
    /* 전국 큰 이슈 1~2개를 반드시 먼저(관심 지역 소식과 함께) — 분양가·역대 최고 같은 것은 점수(보도 수)보다 앞 */
    const bigs = list.filter(o => o.big).sort((a, b) => (bunInfo(b.x.t) ? 1 : 0) - (bunInfo(a.x.t) ? 1 : 0) || (+b.x.n || 0) - (+a.x.n || 0)).slice(0, 2);
    const pick = bigs.concat(list.filter(o => bigs.indexOf(o) < 0)).slice(0, Math.max(top || 3, bigs.length));
    return pick.map((o, j) => {
      const x = o.x, n = +x.n || 1, u = /^https:\/\//.test(String(x.u || '')) ? x.u : '';
      /* 순서(대표 12/7 11:17): 집예보 자료로 만든 소식 다음, 오늘의 한 줄·금리 앞 — 단 전국 큰 이슈는 자체 분석 바로 다음(대표 12/8 08:22) */
      let m = { id: 'hot-' + sigId(String(x.id)), kind: 'hot', hk: x.k || '기타', wk: wkend ? 1 : 0, ar: o.r.ar, rank: j + 1, pri: o.big ? 126 - j : 66 + (3 - j) + (o.r.hit ? 0.5 : 0), big: o.big ? 1 : 0,
        head: txt(x.t, 120), body: txt(x.why, 120), imp: txt(x.matter || x.imp, 120), nums: [], at: `${md(x.d)} · ${txt(x.src, 30)}${n > 1 ? ` 등 ${n}곳` : ''} 보도(제목 기준)`,
        why: o.big && !o.r.hit ? '전국 관심 이슈예요 — 관심 지역과 직접 연결은 없지만 여러 언론이 다룬 큰 소식이에요.' : o.r.why, tip: o.r.next, links: [o.r.act].concat(u ? [{ t: '기사 원문 보기', href: u, ext: 1 }] : []), ask: [] };
      const bi = bunInfo(x.t);
      if (bi) m = bunCard(m, bi, rc.bun && rc.bun[x.id] || null, rc, today);
      return m;
    });
  }
  /* ---------- ② 전국 눈에 띄는 거래(대표 2026-12-07 08:14) — 신고가·큰 하락 단지 + 주의할 점 + 나와 관련된 이유 ----------
     자료: news.json deals(아침 브리핑 market.json kr.hi·kr.drop 을 7일 동안 모은 것) + 오늘 market.json — 숫자는 국토교통부 공개 실거래 그대로.
     거래가 없으면(주말 등) 주간 자료(news.json wk — 지난주 많이 오른·내린 지역). 단정·투자 권유 없이 '주의할 점'을 함께. */
  const dealKey = x => [x.g, x.a, x.b, x.dt, x.p, x.f == null ? '' : x.f].join('|');
  function dealNote(x, today) {
    const c = [], y = s => +String(s || '').slice(0, 4) || 0;
    if (x.sus || x.x) c.push('직거래·특수 거래일 수 있어요');
    if (x.thin) c.push('비교할 거래가 적어요');
    if (x.f != null && +x.f <= 3) c.push(`${x.f}층 거래라 같은 단지 다른 층과 값이 다를 수 있어요`);
    if (x.ty === 'hi' && x.pmd && y(x.pmd) && y(x.dt) - y(x.pmd) >= 3) c.push(`이전 최고 거래가 ${y(x.pmd)}년이라 차이가 커 보일 수 있어요`);
    c.push('거래 한 건이라 시세로 단정하긴 일러요');
    const dt = /^\d{8}$/.test(String(x.dt || '')) ? `${String(x.dt).slice(0, 4)}-${String(x.dt).slice(4, 6)}-${String(x.dt).slice(6, 8)}` : '';
    if (dt && isDate(dt) && dday(dt, today) > -30) c.push('신고 기한(30일)이 남아 거래가 더 올라올 수 있어요');
    return c.slice(0, 2).join('. ') + '.';
  }
  /* 같은 평형대: 평형 글자가 같거나 전용면적이 ±15% 안(평형을 모르면 가격만) */
  const bandA = b => { const m = /(\d+)/.exec(String(b || '')); return m ? +m[1] : 0; };
  const bandNear = (qb, xb, xar) => { if (!qb) return true; if (qb === xb) return true; const a = bandA(qb), c = +xar || bandA(xb); return a > 0 && c > 0 && Math.abs(c / a - 1) <= 0.15; };
  function dealRelate(x, rc) {
    const areas = rc.areas || [], px = rc.px || [];
    const ex = areas.find(a => a && a.g && String(a.g) === String(x.g));
    const sd = ex ? null : areas.find(a => a && a.sd && shortSd(a.sd) && (shortSd(a.sd) === x.sd || shortSd(a.sd).indexOf(x.sd) === 0 || String(x.sd || '').indexOf(shortSd(a.sd)) === 0));
    const near = px.find(q => q && q.p > 0 && q.apt !== x.a && Math.abs(x.p / q.p - 1) <= 0.15 && bandNear(q.band, x.b, x.ar));
    const same = px.find(q => q && q.apt === x.a);
    if (same) return { why: `${same.own ? '내 집' : '관심 단지'} ${same.apt} 거래예요.`, hit: 4, near: same };
    if (ex && near) return { why: `관심 지역 ${ex.n} 거래이고, 관심 단지 ${near.apt}(최근 ${won(near.p)})와 비슷한 가격대예요.`, hit: 4, near };
    if (ex) return { why: `관심 지역 ${ex.n} 거래예요.`, hit: 3 };
    if (near && sd) return { why: `관심 단지 ${near.apt}(최근 ${won(near.p)})와 비슷한 가격대이고, 같은 ${x.sd} 거래예요.`, hit: 3, near };
    if (near) return { why: `관심 단지 ${near.apt}(최근 ${won(near.p)})와 비슷한 가격대 단지예요.`, hit: 2, near };
    if (sd) return { why: `관심 지역 ${sd.n}${ega(sd.n)} 있는 ${x.sd} 거래예요.`, hit: 1 };
    return { why: '전국에서 눈에 띈 거래예요 — 관심 지역·단지와 직접 연결은 확인되지 않았어요.', hit: 0 };
  }
  function dealCards(N, M, rc, top) {
    rc = rc || {}; const today = rc.today || todayKST(), pool = new Map();
    const lim = (() => { const d = new Date(Date.parse(today + 'T00:00:00Z') - 7 * 864e5); return d.toISOString().slice(0, 10); })();
    const add = (x, ty, at) => { if (!x || !x.a || !(x.p > 0) || !CODE.test(String(x.g || '')) || !at || at < lim) return; const k = dealKey(x); if (!pool.has(k)) pool.set(k, Object.assign({}, x, { ty: x.ty || ty, at: x.at || at })); };
    if (N && Array.isArray(N.deals) && N.at && dday(todayKST(Date.parse(N.at)), today) >= -3) N.deals.forEach(x => add(x, x.ty, x.at));
    if (M && M.kr && isDate(M.date)) { (M.kr.hi || []).forEach(x => add(x, 'hi', M.date)); if (M.kr.himax) add(M.kr.himax, 'hi', M.date); (M.kr.drop || []).forEach(x => add(x, 'drop', M.date)); }
    const all = [...pool.values()].filter(x => x.ty === 'hi' ? x.pm > 0 : x.ty === 'drop' && isFinite(x.dr)).map(x => Object.assign(x, { r: dealRelate(x, rc) }));
    const odd = x => (x.sus || x.x) ? 1 : 0;
    const his = all.filter(x => x.ty === 'hi').sort((a, b) => odd(a) - odd(b) || b.r.hit - a.r.hit || (+b.up || 0) - (+a.up || 0) || b.p - a.p);
    const drs = all.filter(x => x.ty === 'drop').sort((a, b) => odd(a) - odd(b) || b.r.hit - a.r.hit || a.dr - b.dr);
    const pick = his.slice(0, 2).concat(drs.slice(0, 1)); his.slice(2).concat(drs.slice(1)).forEach(x => { if (pick.length < (top || 3)) pick.push(x); });
    const out = pick.slice(0, top || 3).map((x, j) => {
      const lab = `${x.gn || x.sd || ''} ${x.a}${x.b ? ' ' + x.b : ''}`.trim(), dh = djHref({ code: String(x.g), dong: x.d || '', jibun: x.j || '', apt: x.a }, x.b || '');
      const head = x.ty === 'hi' ? `${lab} 신고가 ${won(x.p)}` : `${lab} ${won(x.p)} — 최근 2년 최고보다 ${Math.abs(+x.dr).toFixed(1).replace(/\.0$/, '')}% 낮아요`;
      const body = x.ty === 'hi' ? `이전 최고 ${won(x.pm)}보다 ${(+x.up || 0).toFixed(1).replace(/\.0$/, '')}% 높아요(${ymd8(x.dt)} 계약${x.f != null ? `, ${x.f}층` : ''}).`
        : `최근 2년 최고 ${won(x.m2)}보다 낮은 거래예요(${ymd8(x.dt)} 계약${x.f != null ? `, ${x.f}층` : ''}).`;
      return { id: 'deal-' + sigId(dealKey(x)), kind: 'deal', ty: x.ty, apt: x.a, g: String(x.g), gn: x.gn || '', p: x.p, near: x.r.near ? x.r.near.apt : '', pri: 120 + (3 - j) + (x.r.hit ? 0.5 : 0),
        head, body, nums: [], at: `국토교통부 실거래 공개 자료 · ${md(x.at)} 브리핑`, why: x.r.why, tip: '주의할 점 · ' + dealNote(x, today),
        links: (dh ? [{ t: '단지 정보 보기', href: dh }] : []).concat([{ t: x.r.near ? `${x.r.near.apt}와 단지 비교` : '단지 비교', href: 'ask/' }, (fvOn() ? { t: '미래가치 보기', href: 'value/' } : { t: '지도에서 보기', href: 'map/' })]), ask: [] };
    });
    if (!out.length && N && N.wk && (N.wk.up || N.wk.down) && N.at && dday(todayKST(Date.parse(N.at)), today) >= -3) {
      const W = N.wk, f = a => (a || []).map(x => `${x.sd && x.nm && x.nm.indexOf(x.sd) < 0 ? x.sd + ' ' : ''}${x.nm} ${pct(+x.chg)}`).join(' · ');
      const sds = (rc.areas || []).map(a => shortSd(a.sd)).filter(Boolean), hitW = (W.up || []).concat(W.down || []).find(x => sds.indexOf(x.sd) >= 0);
      out.push({ id: 'wkmv-' + W.w, kind: 'deal', ty: 'wk', pri: 121, head: `지난주(${md(W.from)}~${md(W.to)}) 집값이 많이 움직인 지역`, body: [(W.up || []).length ? `오른 곳 ${f(W.up)}` : '', (W.down || []).length ? `내린 곳 ${f(W.down)}` : ''].filter(Boolean).join(' / ') + '.',
        nums: [], at: `국토교통부 실거래로 집예보가 집계${W.status === 'prov' ? '(잠정)' : ''}`, why: hitW ? `관심 지역과 같은 ${hitW.sd} ${hitW.nm} 움직임이 있어요.` : '전국 흐름이에요 — 관심 지역과 직접 연결은 확인되지 않았어요.',
        tip: '주의할 점 · 지역 전체 평균이라 내 단지와는 다를 수 있어요. 잠정치라 신고 기한(30일) 동안 바뀔 수 있어요.', links: [{ t: '주간 실거래 동향 보기', href: 'weekly/' + W.w + '/' }], ask: [] });
    }
    return out;
  }
  /* ---------- ②-1 내 관심 단지와 비슷한 가격대 단지 소식 · ②-2 그 시세 기준 세금 미리 보기(대표 2026-12-07 08:20) ----------
     base = 화면이 계산한 관심 단지 한 곳 {apt, band, p(최근 3개월 실거래 중간값, 만 원), at, gs(공시가격, 만 원), gy(공시 연도), t26, t27(1세대 1주택 종부세 원 — 2027은 개정법 하한)}
     — 숫자는 공개 실거래·공시가격·세법 계산기(tax-engine) 결과 그대로. 없으면 카드 없음 */
  function simCards(N, M, rc) {
    rc = rc || {}; const b = rc.base, today = rc.today || todayKST(), out = [];
    if (!b || !b.apt) return out;
    if (b.p > 0) {
      const lim = new Date(Date.parse(today + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10), seen = new Set(), L = [];
      const add = (x, ty, at) => { if (!x || !x.a || x.a === b.apt || !(x.p > 0) || !at || at < lim) return; const k = dealKey(x); if (seen.has(k)) return; seen.add(k);
        if (Math.abs(x.p / b.p - 1) <= 0.15 && bandNear(b.band, x.b, x.ar) && !(x.sus || x.x)) L.push(Object.assign({}, x, { ty: x.ty || ty, at: x.at || at })); };
      if (N && Array.isArray(N.deals) && N.at && dday(todayKST(Date.parse(N.at)), today) >= -3) N.deals.forEach(x => add(x, x.ty, x.at));
      if (M && M.kr && isDate(M.date)) { (M.kr.hi || []).forEach(x => add(x, 'hi', M.date)); (M.kr.drop || []).forEach(x => add(x, 'drop', M.date)); }
      /* 7일 거래가 적으면(주말 등) 같은 시·도 최근 30일 신고가·최근 3개월 하락(화면이 data/home race 에서 고른 b.sim)으로 채움 */
      (Array.isArray(b.sim) ? b.sim : []).forEach(x => { if (L.length < 6 && x && x.a && x.p > 0 && !L.some(y => y.a === x.a && y.b === x.b)) L.push(Object.assign({ at: '' }, x)); });
      L.sort((x, y) => (y.g !== (b.code || '') ? 1 : 0) - (x.g !== (b.code || '') ? 1 : 0) || Math.abs(x.p / b.p - 1) - Math.abs(y.p / b.p - 1));
      if (L.length) {
        /* 한 종류(신고가·하락)만 3개가 되지 않게 섞고, 같은 단지는 한 번 */
        const top = []; L.forEach(x => { if (top.length < 3 && !top.some(y => y.a === x.a) && top.filter(y => y.ty === x.ty).length < 2) top.push(x); }); L.forEach(x => { if (top.length < 3 && !top.some(y => y.a === x.a)) top.push(x); });
        const f = x => `${x.gn || x.sd} ${x.a} ${won(x.p)}${x.ty === 'hi' ? `(신고가${ymd8(x.dt) ? ' ' + ymd8(x.dt) : ''})` : x.ty === 'drop' ? `(${x.at ? '' : '최근 3개월 중간값, '}2년 최고보다 ${Math.abs(+x.dr || 0).toFixed(1).replace(/\.0$/, '')}% 낮음)` : ''}`;
        out.push({ id: 'sim-' + sigId(b.apt + '|' + top.map(dealKey).join(',')), kind: 'deal', ty: 'sim', apt: top[0].a, near: b.apt, pri: 119.5,
          head: `${b.apt} ${b.band || ''} 시세(${won(b.p)})와 비슷한 가격대 단지 소식`.replace(/\s+/g, ' '), body: top.map(f).join(' · ') + '.', nums: [],
          at: `국토교통부 실거래 공개 자료 · 기준 ${b.apt} 최근 3개월 실거래 중간값 · 가격대 ±15%·같은 평형대${top.some(x => !x.at) ? ' · 최근 30일 신고가·최근 3개월 하락 포함' : ''}`, why: `관심 단지 ${b.apt}와 가격대가 비슷한 다른 단지 거래예요.`,
          tip: '주의할 점 · 지역·연식·층이 달라 값만으로 비교하긴 일러요. 단지 비교로 나란히 놓고 보세요.', links: [{ t: `${b.apt} vs ${top[0].a} 비교`, href: 'ask/' }, { t: '미래가치 보기', href: 'value/' }], ask: [] });
      }
    }
    if (b.gs > 0 && (b.t26 != null || b.t27 != null)) {
      const w = v => v > 0 ? `약 ${won(Math.round(v / 1e4))}` : '없어요';
      out.push({ id: 'tax-' + sigId([b.apt, b.band, b.gs, b.gy, b.t26, b.t27].join('|')), kind: 'tax', apt: b.apt, pri: 110,
        head: `${b.apt} ${b.band || ''} — 1세대 1주택이라면 종부세 ${b.t26 != null ? '2026년분 ' + w(b.t26) : ''}`.replace(/\s+/g, ' ').trim(),
        body: `공시가격 ${won(b.gs)}(${b.gy || ''}년, 같은 평형 중간값) 기준이에요.${b.t27 != null ? ` 2027년분은 ${w(b.t27)}(국회 통과 개정법으로 본 하한 — 실제는 더 많을 수 있어요).` : ''}`,
        nums: [], at: '종합부동산세법 · 국토교통부 공동주택 공시가격', why: `관심 단지 ${b.apt}를 가지고 있거나 살 계획이면 해마다 내는 세금이에요.`,
        tip: '1세대 1주택·보유 기간·나이 공제 없이 본 대략값이에요. 내 경우(집 수·보유 기간·나이)로 다시 계산해 보세요.', links: [{ t: '내 경우로 계산', href: 'tax/' }, { t: '세법 바뀌는 날', href: 'tax/changes/' }], ask: [] });
    }
    return out;
  }
  /* ---------- ⑤ 이어질 질문(대표 2026-12-07 08:14) — 소식마다 2~3개, 날마다 바뀜, 같은 질문 반복 추천·이미 한 질문 제외 ----------
     누르면 그 글자를 질문으로 보내 비서가 바로 답해요('~' 단추 — 길잡이). 단정·투자 권유 문구 없음 */
  function followUps(msgs, rc) {
    rc = rc || {}; const today = rc.today || todayKST(), used = new Set(), asked = (rc.qs || []).map(q => String(q && q.t || '').replace(/\s/g, ''));
    const my = (rc.px || [])[0] || (rc.danji || [])[0] || null, myApt = my ? my.apt : '', area = ((rc.areas || [])[0] || {}).n || '';
    const POOL = {
      '대출': ['이 대출 규제면 내 한도는 얼마예요?', '전세대출도 줄어드나요?', '지금 사도 될까요, 기다릴까요?', '대출 이자 달마다 얼마 나와요?'],
      '세금': [myApt ? `${myApt} 보유세 얼마 나와요?` : '내 집 보유세 얼마 나와요?', '집 팔 때 양도세 얼마예요?', '세금 줄이는 방법 있어요?'],
      '청약': ['내 가점으로 당첨될 수 있을까요?', '이번 주 청약 어디가 있어요?', '특별공급 자격 되나요?'],
      '전세': ['내 전세 보증금 안전한가요?', '재계약 때 보증금 얼마나 올려 줘야 해요?', '전세 만기 때 뭘 챙겨야 해요?'],
      '재건축': [area ? `${area} 재건축 단지 어디예요?` : '재건축 단지 어디예요?', '재건축 분담금 얼마나 나와요?', '재건축 아파트 지금 사도 될까요?'],
      '교통': [area ? `${area}에도 영향 있어요?` : '우리 동네에도 영향 있어요?', '역 생기면 집값 얼마나 올라요?'],
      '공급': [area ? `${area}에도 영향 있어요?` : '우리 동네에도 영향 있어요?', '입주 물량 많으면 전세값 내려가요?'],
      '정책': ['나한테도 해당돼요?', '지금 사도 될까요, 기다릴까요?'],
      '시장': [area ? `${area} 집값 흐름 어때요?` : '우리 동네 집값 흐름 어때요?', '지금 사도 될까요, 기다릴까요?'],
      '기타': ['나한테도 해당돼요?', '지금 사도 될까요, 기다릴까요?']
    };
    const dn = dayNum(today) || 0, rot = (a, n) => a.length ? a.slice(n % a.length).concat(a.slice(0, n % a.length)) : a;
    const ok = q => { const k = q.replace(/\s/g, ''); return q && !used.has(k) && !asked.some(a => a && (a === k || a.indexOf(k) >= 0)); };
    (msgs || []).forEach((m, i) => {
      let c = [];
      if (m.kind === 'hot') c = rot(POOL[m.hk] || POOL['기타'], dn + i).concat(area ? [`이 소식 ${area}엔 어떤 영향이에요?`] : [], myApt ? [`${myApt}에도 영향 있어요?`] : [], ['지금 사도 될까요, 기다릴까요?']);
      else if (m.kind === 'deal' && m.apt) c = [myApt && myApt !== m.apt ? `${myApt}도 오를까요?` : '', `${m.apt} 시세 어때요?`, myApt && myApt !== m.apt ? `${myApt} vs ${m.apt} 비교` : '', '이 거래 정상 가격인가요?', `${m.apt} 미래가치는 어때요?`, '이 가격대에서 다른 단지도 볼까요?'].filter(Boolean);
      else if (m.kind === 'deal') c = [area ? `${area} 집값 흐름 어때요?` : '우리 동네 집값 흐름 어때요?', '지금 사도 될까요, 기다릴까요?', '지난주 많이 오른 동네 어디예요?', myApt ? `${myApt} 최근 실거래 얼마예요?` : ''].filter(Boolean);
      else if (m.kind === 'rate') c = rot(['금리 오르면 내 이자 얼마 늘어요?', '대출 갈아타야 할까요?', '고정금리랑 변동금리 뭐가 나아요?'], dn);
      else if (m.kind === 'rone' || m.kind === 'weekly' || m.kind === 'fail') c = [myApt ? `${myApt} 최근 실거래 얼마예요?` : '', area ? `${area} 이번 주 흐름 자세히 알려 줘요` : '', '지난주 우리 동네는 어땠어요?'].filter(Boolean);
      else if (m.kind === 'cy') c = ['내 가점으로 당첨될 수 있을까요?', '특별공급 자격 되나요?'];
      else if (m.kind === 'policy') c = ['나한테도 해당돼요?', '언제부터 적용돼요?'];
      else if (m.kind === 'plan') c = ['그날 뭘 챙겨야 해요?'];
      else if (m.kind === 'tax') c = rot([myApt ? `${myApt} 팔면 양도세 얼마예요?` : '집 팔면 양도세 얼마예요?', '2주택이면 종부세 얼마나 늘어요?', '종부세 줄이는 방법 있어요?'], dn);
      else if (m.kind === 'today' || m.kind === 'hi' || m.kind === 'trade') c = rot([myApt ? `${myApt} 지금 시세 얼마예요?` : '', myApt ? `${myApt}도 오를까요?` : '', area ? `${area} 집값 흐름 어때요?` : '', '지금 사도 될까요, 기다릴까요?'].filter(Boolean), dn).concat(area ? [`${area} 오늘 거래 자세히 알려 줘요`] : ['우리 동네 오늘 거래 자세히 알려 줘요']);
      else return;
      const have = (m.ask || []).length, take = [], cap = m.kind === 'hot' ? 2 : 3;
      const lk = (m.links || []).map(l => String(l.t || '').replace(/\s/g, ''));   // 링크와 같은 글자의 질문은 빼기(같은 단추 두 번 방지)
      c.forEach(q => { if (take.length + have < cap && ok(q) && lk.indexOf(q.replace(/\s/g, '')) < 0) { take.push(q); used.add(q.replace(/\s/g, '')); } });
      if (take.length) m.ask = (m.ask || []).concat(take.map(q => ['~' + q, q]));
    });
    return msgs;
  }
  /* #132: 직접 집계한 기간별 가격 비교를 기사와 구별해서 전달. 당일 자료 수집 여부와 과거 계약 집계 기준일은 별개. */
  /* 평형 이름 표시: 자료 열쇠 '40㎡ 이하'는 실제로 전용 0~45㎡ 미만(engine BINS)이라 화면·질문에는 '45㎡ 미만'으로(42.93㎡가 '40㎡ 이하'로 보이던 오표기, ChatGPT calc PR #53·#54 지적). 자료 열쇠는 그대로 */
  const bandName = b => b === '40㎡ 이하' ? '45㎡ 미만' : (b || '');
  const bandKey = b => b === '45㎡ 미만' ? '40㎡ 이하' : (b || '');
  function ownMarketCards(M, areas, briefs, qa, today, rc) {
    rc = rc || {};
    if (!M || M.date !== today || M.status !== 'ok' || qaMode(qa, today) === 'hold') return [];
    const bad = new Set((qa && qa.date === today && Array.isArray(qa.areas_fail) ? qa.areas_fail : []).map(String));
    const out = [];
    const a = (areas || []).find(a => a && CODE.test(String(a.g)) && !bad.has(String(a.g)) && briefs[a.g] && briefs[a.g].date === today && briefs[a.g].m30);
    if (a) {
      const v = briefs[a.g].m30;
      if (isDate(v.from) && isDate(v.to) && v.from <= v.to && v.to <= today && dday(v.to,today) >= -30 && v.days === 30 && v.base === 90 && Number.isInteger(v.n) && v.n >= 10 && Number.isFinite(v.chg) && Number.isInteger(v.up) && v.up >= 0 && v.up <= v.n) {
        const nm = a.n || briefs[a.g].name;
        out.push({id:'own-m30-'+a.g+'-'+sigId([v.from,v.to,v.n,v.chg,v.up].join('|')),kind:'insight',ar:nm,pri:136,
          head:nm+' 실거래로 확인한 가격 흐름',short:nm+' 실제 거래 비교',num:pct(v.chg),tag:'자체 분석',
          body:'최근 30일 거래 '+v.n+'건 중 '+v.up+'건이 같은 단지·평형 직전 3개월 중간값보다 비싸게, '+(v.n-v.up)+'건은 같거나 싸게 거래됐어요.',
          at:'국토교통부 실거래 · 집예보 자체 비교 집계 · '+v.from+'~'+v.to+' 계약 · 신고 지연·취소로 변동 가능',
          tip:'계산 방법: 거래마다 같은 단지·같은 평형의 직전 3개월 거래 중간값과 비교한 변동률의 중간값이 '+pct(v.chg)+'예요. 주간 조사 가격지수와 다른 지표이고, 층·향·거래 조건 차이는 남아 있어요.',
          links:[{t:nm+' 실거래 분석',href:'brief/?d='+a.g}],ask:[['~'+nm+' 최근 실거래와 거래량 비교해줘','실거래와 거래량 비교']]});
      }
    }
    /* 값이 크게 움직인 단지(M.rise — 전국 실거래 기간 비교). 대표 12/8 08:07: 사용자와 상관없는 전국 1위를 넣지 말 것 —
       ① 관심 지역(같은 구)·관심 단지 같은 구·관심 단지와 비슷한 가격대(±15%)·같은 시와 겹치는 것만 우선, '왜 보내는지' 한 줄(why·rel)
       ② 겹치는 게 없으면 전국 눈에 띄는 것 1개만 '전국 참고'(마지막 기간 거래 8건 미만은 제외) ③ 제목: 오르면 '값이 오른 곳', 내리면 '값이 내린 곳'
       ④ 열쇠(id)는 내용(단지·평형·기간·변화율) — 같은 내용은 날이 바뀌어도 다시 보내지 않고, 예전 열쇠(alt)로 이미 보낸 것도 같은 소식으로 봄 */
    const okR = x => x && CODE.test(String(x.g)) && !bad.has(String(x.g)) && x.a && x.b && Array.isArray(x.w) && x.w.length >= 2 && x.w.slice(-2).every(w=>Array.isArray(w)&&typeof w[0]==='string'&&Number.isFinite(w[1])&&w[1]>0&&Number.isInteger(w[2])&&w[2]>=3) && Number.isFinite(x.chg) && x.chg!==0;
    const djs = (rc.danji || []).concat(rc.base && rc.base.code ? [rc.base] : []).filter(d => d && d.code);
    const relOf = x => {
      const g = String(x.g), p = x.w[x.w.length - 1][1];
      const ar = (areas || []).find(a => a && a.g === g); if (ar) return { k: 4, rel: `같은 ${ar.n || x.d}`, why: `관심 지역 ${ar.n || ''}에 있는 단지예요.`.replace('  ', ' ') };
      const dj = djs.find(d => String(d.code) === g); if (dj) return { k: 3, rel: '관심 단지 같은 구', why: `관심 단지 ${dj.apt}와 같은 구에 있는 단지예요.` };
      const sp = (rc.px || []).find(q => q && q.p > 0 && Math.abs(p / q.p - 1) <= 0.15); if (sp) return { k: 2, rel: '비슷한 가격대', why: `관심 단지 ${sp.apt} 시세(${won(sp.p)})와 비슷한 가격대(±15%)예요.` };
      const city = (areas || []).find(a => a && a.g && !/^11/.test(a.g) && a.g.slice(0, 4) === g.slice(0, 4)); if (city) return { k: 1, rel: '같은 시', why: `관심 지역 ${city.n || ''}와 같은 시에 있는 단지예요.` };
      return null;
    };
    const minN = x => Math.min(...x.w.slice(-2).map(w => w[2]));
    const C0 = (Array.isArray(M.rise) ? M.rise : []).filter(okR).map(x => Object.assign({ r: relOf(x) }, { x }));
    const rel = C0.filter(c => c.r).sort((a, b) => b.r.k - a.r.k || minN(b.x) - minN(a.x) || Math.abs(b.x.chg) - Math.abs(a.x.chg))[0];
    const nat = rel ? null : C0.filter(c => c.x.w[c.x.w.length - 1][2] >= 8).sort((a, b) => minN(b.x) - minN(a.x) || Math.abs(b.x.chg) - Math.abs(a.x.chg))[0];
    const pickR = rel || nat, R = pickR && pickR.x;
    if (R) { const [a,b]=R.w.slice(-2), ch=Math.round((b[1]/a[1]-1)*1000)/10;
      if (Math.abs(ch-R.chg)<0.2) {
        /* 카드 사실(cx — 지역코드·동·단지·평형·기간·값·건수)을 함께 저장: 대화 이어 묻기(assets/asst-card.js)·실제 AI 대화 기록이 이 카드로 해석(대표 12/8 07:52 '위에 알려줬잖아').
           질문 단추는 카드 방향에 맞게, 마지막 기간 거래가 10건 미만이면 '거래 n건 · 표본 적음' 꼬리표 */
        const W3 = R.w.slice(-3).map(w => [String(w[0]), Math.round(w[1]), w[2]]), nm = [R.d, R.a, bandName(R.b)].filter(Boolean).join(' '), up = ch > 0;
        const few = b[2] < 10 ? '거래 ' + b[2] + '건 · 표본 적음' : '';
        const oldId = 'own-rise-'+sigId([R.g,R.d,R.a,R.b,today.slice(0,4),a.join(':'),b.join(':')].join('|'));
        const rr = pickR.r || { rel: '전국 참고', why: '관심 지역·단지와 겹치는 곳이 없어 전국에서 눈에 띄는 실거래 변화를 참고로 골랐어요.' };
        out.push({id:'own-mv-'+sigId([R.g,R.d,R.a,R.b,b[0],ch.toFixed(1)].join('|')),alt:oldId,kind:'insight',pri:rel?128:118,head:(up?'값이 오른 곳: ':'값이 내린 곳: ')+R.a,short:(up?'값이 오른 곳 · ':'값이 내린 곳 · ')+R.a,num:pct(ch),tag:'자체 분석',rel:rr.rel,why:rr.why,few,cv:2,
        cx:{apt:R.a,dong:R.d,sd:R.sd||'',g:String(R.g),band:R.b,w:W3,chg:ch,prev:Number.isFinite(R.prev)?R.prev:null,low:Number.isInteger(R.low)?R.low:null,hh:R.hh||null,asOf:today},
        body:[R.sd,R.d,bandName(R.b)].filter(Boolean).join(' ')+' · '+a[0]+' '+won(a[1])+'('+a[2]+'건) → '+b[0]+' '+won(b[1])+'('+b[2]+'건)',
        at:'국토교통부 실거래 · 집예보 기간 비교(1~2층·튀는 값 뺀 중간값) · '+dateKo(today)+' 확인',tip:'현재 기간이 진행 중이고 신고가 늦을 수 있어요. 거래 표본·층·면적 구성 차이를 확인해야 하며 앞으로의 값을 뜻하지 않아요.',
        links:[{t:'해당 지역 실거래 보기',href:'brief/?d='+R.g}],
        ask:up?[['~'+nm+' 왜 올랐어요?',R.a+' 왜 올랐어요?'],['~'+nm+'와 비슷한 값 다른 단지는?','비슷한 값 다른 단지는?'],['~'+nm+' 지금 사도 될까요?','지금 사도 될까요?']]
          :[['~'+nm+' 왜 내렸어요?',R.a+' 왜 내렸어요?'],['~'+nm+'와 비슷한 값 다른 단지는?','비슷한 값 다른 단지는?']]}); }
    }
    return out;
  }
  /* 단지 한 곳의 이번 주 전세 갱신(종전보다 오른 최근 계약 1건) — '내 단지' 카드 보조 줄과 맞춤 제안이 같은 값을 씀.
     12/28 독립 QA #908: 보조 줄을 제안(최대 3개)에서 가져와 4·5번째 단지의 갱신 근거가 빠지던 것 → 단지마다 자기 거래에서 계산 */
  const okDep = v => Number.isFinite(v) && v >= 1000 && v <= 50000000;   // 만원 단위 1천만 원 ~ 5천억 원
  function renCard(rt) {
    const rb = r => +r[8] > 0 ? +r[9] || 0 : +r[4];
    const ren = (rt || []).filter(r => okDep(+r[2]) && !(+r[3]) && r[5] === '갱신' && r[6] !== '' && r[6] != null && Number.isFinite(+r[6]) && rb(r) > 0 && okDep(rb(r)) && +r[2] / rb(r) <= 2)
      .slice().sort((a, b) => String(b[1]).localeCompare(String(a[1])));
    const up = ren.find(r => +r[2] > rb(r)); if (!up) return null;
    const upP = Math.round((+up[2] / rb(up) - 1) * 1000) / 10, rrT = renRrTxt(up[7], upP), conv = +up[8] > 0, md = /(\d{4})-?(\d{2})-?(\d{2})/.exec(String(up[1] || ''));
    const nOver = ren.filter(r => (+r[2] / rb(r) - 1) * 100 > RR_CAP + 0.05).length;
    return { up, from: rb(up), to: +up[2], upP, rrT, conv, over: upP > RR_CAP,
      m: [conv ? `종전 ${renPreTxt(up[4], up[8], up[9], up[10])}과 비교` : '종전 보증금과 비교', md ? `${+md[2]}월 ${+md[3]}일 계약` : '', rrT, ren.length > 1 ? `이번 주 갱신 ${ren.length}건 중 ${RR_CAP}% 넘은 계약 ${nOver}건` : '사례 1건'].filter(Boolean).join(' · ') };
  }
  /* ---------- 내 단지 블록(대표 12/13 08:45 1차) — 기기 안에서만 계산(관심 단지를 서버에 보내지 않음) ----------
     list = 내 집·관심 단지 [{code, dong, apt, band, own}] (앞 5곳), briefs = {구 코드: 그날 공개 실거래 브리핑}, hist = 이 기기에 남긴 지난 7일 기록(없으면 {}), today
     → { card | null, hist } — 단지마다 이번 주(지난 7일 공개분) 매매·전월세 건수와 최근 값·변동, 없으면 '이번 주 새 거래 없음'. 숫자는 공개 실거래 그대로 */
  function myWeek(list, briefs, hist, today) {
    today = today || todayKST(); const H = {}, keep = d => isDate(d) && dday(d, today) <= 0 && dday(d, today) >= -6;
    hist = djHist(hist); Object.keys(hist).forEach(k => { const x = hist[k]; if (x && Array.isArray(x.tr) && Array.isArray(x.rt)) { H[k] = { tr: x.tr.filter(r => keep(r[0])), rt: x.rt.filter(r => keep(r[0])) }; const j = (Array.isArray(x.j) ? x.j : []).filter(r => keep(r[0])); if (j.length) H[k].j = j; const u = (Array.isArray(x.u) ? x.u : []).filter(r => Array.isArray(r) && keep(r[0]) && r[1] > 0); if (u.length) H[k].u = u; } });
    const ds = (list || []).filter(d => d && d.code && d.apt).slice(0, 5);
    if (!ds.length) return { card: null, hist: H };
    /* 12/22 대표 화면 '내 단지 이번 주 32억 8,000만 원': 여러 단지 카드의 큰 숫자 자리에 한 단지(헬리오시티) 거래값이 올라가 내 단지 전체 값처럼 보였음 →
       큰 숫자(nums)를 만들지 않고, 값은 단지마다 자기 줄(list)에만 */
    const lines = [], nums = [], rows = [], none = [], wait = [];
    /* 같은 이름 단지가 다른 동·구에 있으면 동 이름을 붙여 구분(12/28 독립 QA) */
    const twin = d => ds.some(x => x !== d && aptEq(x.apt, d.apt) && (x.code !== d.code || (x.dong || '') !== (d.dong || '')));
    const lots = d => !!lotOf(d.jibun) && ds.some(x => x !== d && aptEq(x.apt, d.apt) && x.code === d.code && (x.dong || '') === (d.dong || '') && lotOf(x.jibun) !== lotOf(d.jibun));   // 동까지 같고 지번만 다르면 지번을 붙여 구분
    /* 동이나 지번을 모르는 단지: 지난 7일 동안 본 자리(h.j = [[마지막으로 본 날, '동|지번']…])와 오늘 자리가 둘 이상이면 어느 단지인지 모르니 기록도 쓰지 않고 '확인 중'
       (12/28 독립 QA #908 — 날마다 다른 자리가 와서 섞이던 것). 다시 본 자리는 날짜를 새로 적음. 자리 기록이 없는 예전 기록은 어느 단지 것인지 모르니 버림 */
    const lotMix = (d, h, S) => { if (d.amb) { delete h.u; h.tr = []; h.rt = []; delete h.j; return true; } if (djFull(d)) { delete h.j; return false; } if (!h.j && (h.tr.length || h.rt.length)) { delete h.u; h.tr = []; h.rt = []; }
      const m = new Map((h.j || []).map(r => [r[1], r[0]]));
      if (S && isDate(S.date)) (S.trades || []).concat(S.rents || []).forEach(t => { if (sameDj(t, djPl(d)) && !(m.get(placeOf(t)) > S.date)) m.set(placeOf(t), S.date); });
      if (m.size) h.j = Array.from(m, x => [x[1], x[0]]); if (m.size < 2 && !Array.from(m.keys()).some(half)) return false; delete h.u; h.tr = []; h.rt = []; return true; };
    /* 그 동네 자료를 오늘 확인했는지(12/29 ChatGPT #908): 엔진 win.t(매매)·win.r(전월세)의 st — ok 확인함 · none 이번에 다시 확인하지 않음(거래 없음 아님) · part/fail 받기 실패.
       bad = 오늘 자료로 말할 수 없음(실패·일부 실패·지연·오래된 파일) → '확인 중' · day = 다시 확인하지 않은 때의 마지막 확인 날 → '○/○까지 확인'을 함께 적음 · 그 날이 일주일 넘게 지났으면 bad */
    const kindSt = (S, k) => { const w = S && S.win && S.win[k]; if (!w) return {}; if (w.st === 'fail' || w.st === 'part' || (w.none && w.st !== 'none')) return { bad: 1 }; if (w.st !== 'none') return {}; const n = isDate(w.to) ? -dday(w.to, today) : NaN; return n >= 0 && n <= 7 ? { day: w.to } : { bad: 1 }; };
    const md2 = v => `${+v.slice(5, 7)}/${+v.slice(8, 10)}`;
    const tx = [];
    const srcSt = S => { if (!S) return { miss: 1 }; if (!isDate(S.date) || S.date !== today) return { miss: 1 }; const t = kindSt(S, 't'), r = kindSt(S, 'r'); return { t, r, miss: t.bad || r.bad ? 1 : 0 }; };
    ds.forEach(d => {
      const id = djId(d), h = H[id] || (H[id] = { tr: [], rt: [] }), S = briefs ? briefs[d.code] : null, mix = lotMix(d, h, S), lab = `${d.apt}${lots(d) ? `(${d.dong ? d.dong + ' ' : ''}${lotOf(d.jibun)})` : twin(d) && d.dong ? `(${d.dong})` : ''}${d.band ? ' ' + bandPy(d.band, d) : ''}`;
      if (S && isDate(S.date) && !mix) {
        /* 같은 거래인지: 계약일·금액(앞 4칸)만 비교 — 전월세는 12/24부터 계약구분(ty)·갱신 인상률(up)을 뒤에 붙임, 예전 기록(칸 적음)은 새 칸으로 바꿔 둠 */
        const has = (a, r) => { const k = r.slice(1, 5).join('|'), i = a.findIndex(x => x.slice(1, 5).join('|') === k); if (i < 0) return false; if (a[i].length < r.length) a[i] = r; return true; };
        (S.trades || []).filter(t => sameDj(t, d)).forEach(t => { const r = [S.date, String(t.dt || ''), +t.p || 0, t.f == null ? '' : t.f, t.dr == null ? '' : t.dr, +t.m2 || 0]; if (r[2] > 0 && !has(h.tr, r)) h.tr.push(r); });
        /* 전월세는 오늘 공개자료의 같은 거래 줄 전부와 기기 기록을 한꺼번에 djRow 로 합침(12/29 독립 QA #908 — 한 줄씩 넣으면 자료 차례에 따라 권리·종전 월세가 달라짐): 더 늦게 확인한 값이 이기고, 같은 날 다르면 비교 보류.
           처음 본 날은 그대로(이번 주 건수가 늘지 않게), 마지막으로 확인한 날만 새로. 엇갈려 보류한 줄은 djRow 의 보류 표시로 지킴 */
        const day = new Map(), kOf = r => r.slice(1, 5).join('|'), put = r => { r[11] = S.date; const k = kOf(r); (day.get(k) || day.set(k, []).get(k)).push(r); };
        (S.rents || []).filter(t => sameDj(t, d)).forEach(t => { const u = renUp(t), r = [S.date, String(t.dt || ''), +t.dep || 0, +t.mo || 0, +t.pre || 0, t.ty === '신규' || t.ty === '갱신' ? t.ty : '', u == null ? '' : u,
          t.rr === 1 || t.rr === 0 ? t.rr : '', +t.prem > 0 ? +t.prem : '', +t.pe > 0 ? +t.pe : '', +t.cr > 0 ? +t.cr : '']; if (r[2] > 0) put(r); });
        /* 고쳐진 신고와 새 신고가 섞인 묶음: 새 줄로 더해지는 수가 실제로 늘어난 수보다 많으면 그만큼은 주간 건수에서 뺌(h.u = [본 날, 뺄 수, 묶음]) */
        { const G = new Map(); (S.rents || []).filter(t => sameDj(t, d) && uqOf(t)).forEach(t => { const g = [t.dt, t.dep, t.mo || 0, t.ar, t.f, t.ty].join('|'), k = [String(t.dt || ''), +t.dep || 0, +t.mo || 0, +t.pre || 0].join('|'), o = G.get(g) || G.set(g, { n: uqOf(t)[0], K: new Set() }).get(g); if (!h.rt.some(x => kOf(x) === k)) o.K.add(k); });
          G.forEach((o, g) => { if (o.K.size > o.n) (h.u = h.u || []).push([S.date, o.K.size - o.n, g]); }); }
        day.forEach((R, k) => { const i = h.rt.findIndex(x => kOf(x) === k), o = h.rt[i]; if (i < 0) { h.rt.push(djRow(R)); return; }
          if (String(S.date) < djObs(o)) return;   // 이미 확인한 날보다 오래된 자료(캐시)는 구분·권리·종전 월세를 바꾸거나 채우지 않음
          const z = djRow([o].concat(R)); z[0] = o[0]; h.rt[i] = z; });
      }
      const tr = h.tr.slice().sort((a, b) => String(b[1]).localeCompare(String(a[1]))), rt = h.rt.slice().sort((a, b) => String(b[1]).localeCompare(String(a[1])));
      /* 12/28 대표: 거래 없는 단지가 한 줄씩 되풀이되지 않게 — 끝에 한 줄로 묶음 */
      if (!tr.length && !rt.length) { const q = srcSt(S); (!q.miss && !mix ? none : wait).push({ d: djRef(d), lab, q }); return; }   // 묶음 줄에도 단지·평형을 남김(이름마다 단지 정보 링크)
      const parts = [];
      if (tr.length) { const t = tr[0]; parts.push(`매매 ${tr.length}건 · 최근 ${won(t[2])}(${ymd8(t[1])}${t[3] !== '' ? ` ${t[3]}층` : ''})${t[4] !== '' && t[5] > 0 ? ` · 최근 2년 최고 ${won(t[5])}보다 ${pct(t[4])}` : ''}`); }
      if (rt.length) { const r = rt[0]; parts.push(`전월세 ${rtN(h)}건 · 최근 ${r[3] ? `보증금 ${won(r[2])}·월 ${won(r[3])}` : `전세 ${won(r[2])}`}${!r[3] && r[5] === '갱신' && r[6] !== '' && r[6] != null && r[4] > 0 ? `(갱신 전 ${renPreTxt(r[4], r[8], r[9], r[10])})` : ''}`); }
      /* 거래가 있어도 그 자료가 오늘 다 확인된 것이 아니면 함께 밝힘(12/29 ChatGPT #908 — 숫자만 보이면 나머지는 0건으로 읽힘) */
      { const q = srcSt(S), K2 = [['매매', q.t || {}], ['전월세', q.r || {}]], b = K2.filter(x => x[1].bad).map(x => x[0]).join('·'), l = K2.filter(x => x[1].day).map(x => `${x[0]} ${md2(x[1].day)}`).join('·'), nt = !q.t ? '오늘 자료 확인 중' : [b && `${b} 자료 확인 중`, l && `${l}까지 확인`].filter(Boolean).join(' · '); if (nt) parts.push(nt); }
      lines.push(`${lab} · ${parts.join(' / ')}`); const rc = renCard(rt); /* 이 줄에 적힌 거래가 오늘 공개 자료의 어느 한 줄인지 하나로 정해질 때만 열쇠를 남김(기록에서 온 줄·같은 값이 여러 줄이면 남기지 않음 → 새 거래 카드도 그대로 보임) */
      { const one = (L, k, eq) => { const m = (S && S.date === today ? L || [] : []).filter(t => sameDj(t, d) && eq(t)); if (m.length === 1) tx.push(txKey(d.code, k, m[0])); }, x = tr[0], y = rt[0]; if (x) one(S && S.trades, 't', t => String(t.dt || '') === String(x[1]) && +t.p === x[2] && (t.f == null ? '' : t.f) === x[3]); if (y && !(+y[3]) && y[5] === '갱신' && y[6] !== '' && y[6] != null && +y[4] > 0) one(S && S.rents, 'r', t => String(t.dt || '') === String(y[1]) && +t.dep === y[2] && !(+t.mo) && (+t.pre || 0) === y[4]); }
      rows.push(Object.assign({ d: djRef(d), lab, parts, line: lines[lines.length - 1] }, rc ? { ren: { from: rc.from, to: rc.to, m: rc.m } } : {}));
    });
    const lateOf = k => none.map(x => x.q[k].day).filter(Boolean).sort()[0], late = [['매매', lateOf('t')], ['전월세', lateOf('r')]].filter(x => x[1]).map(x => `${x[0]} ${md2(x[1])}`).join('·');   // 여러 단지면 가장 이른 날
    const noneT = '이번 주 새 거래 없음' + (late ? `(${late}까지 확인)` : '');
    if (none.length) { lines.push(`${none.map(x => x.lab).join(', ')} — ${noneT}`); rows.push({ none: none.map(x => x.lab), ds: none.map(x => x.d), t: noneT, line: lines[lines.length - 1] }); }
    if (wait.length) { lines.push(`${wait.map(x => x.lab).join(', ')} — 오늘 자료 확인 중`); rows.push({ none: wait.map(x => x.lab), ds: wait.map(x => x.d), t: '오늘 자료 확인 중', line: lines[lines.length - 1] }); }
    const sig = sigId(lines.join('|'));
    return { hist: H, card: { id: 'mydj-' + today + '-' + sig, kind: 'mydj', pri: 133, head: '내 단지 이번 주', short: '내 단지 이번 주', list: lines, rows, nums, tx,
      body: '지난 7일 동안 공개된 국토교통부 실거래를 이 기기에서 모아 계산했어요(관심 단지는 서버로 보내지 않아요). 계약 사례이지 지금 매물 값은 아니에요.',
      at: '국토교통부 실거래 공개 자료 · 기기에 남은 최근 7일', links: [{ t: '관심 단지 한눈에', href: 'my/watch/' }], ask: [] } };
  }
  /* ---------- 아침 원고 끝 '오늘 이것도 챙겨 볼까요?' 맞춤 권유(대표 12/19 08:14 — 알아서 찾아 주는 부동산 비서) ----------
     기기 안에서만 계산: list = 내 집·관심·최근 본 단지(myWeek 와 같은 목록), hist = myWeek 가 돌려준 지난 7일 기록, plans = 내 일정, omText = 오늘 원고 글.
     숫자는 기기에 받은 공개 실거래 그대로만(상식 범위 밖이면 버림). 투자 권유·수익 장담 없이 '확인해 볼까요?' 제안만. 최대 3개, 단지마다 하나, 날마다 순서가 바뀜.
     관심 정보가 하나도 없으면 관심 단지 등록 권유 1개. → [{ t: 단추 글, q: 보낼 질문 | '', pan: 열 칸 | '', k: 종류 }] */
  function morningAsks(ctx) {
    ctx = ctx || {}; const today = ctx.today || todayKST(), H = djHist(ctx.hist), out = [];
    const ds = (ctx.list || []).filter(d => d && d.code && d.apt).slice(0, 5);
    const plans = cleanPlans(ctx.plans).filter(x => { const n = dday(x.d, today); return n >= 0 && n <= 30; });
    const seed = s => { let h = 5381; s = String(s); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; };
    const okWon = v => Number.isFinite(v) && v >= 1000 && v <= 50000000;   // 만원 단위 1천만 원 ~ 5천억 원
    const om = String(ctx.omText || '');
    const jw = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '과' : '와'; };
    let toh = /토지거래허가|토허/.test(om);
    /* 12/20 카드 아래 한 줄(근거): 계약일·층·신규/갱신 — 숫자는 받은 자료 그대로, 1건이면 시장 흐름처럼 말하지 않음(ChatGPT 시안 평가) */
    const cd = v => { const m = /(\d{4})-?(\d{2})-?(\d{2})/.exec(String(v || '')); return m ? `${+m[2]}월 ${+m[3]}일 계약` : ''; };
    const fl = v => Number.isFinite(+v) && String(v) !== '' && +v !== 0 ? `${+v}층` : '';
    const jn = a => a.filter(Boolean).join(' · ');
    ds.forEach(d => {
      const h = H[djId(d)] || { tr: [], rt: [] }, nm = d.apt, n0 = out.length;
      const tr = (h.tr || []).filter(r => okWon(+r[2])).slice().sort((a, b) => String(b[1]).localeCompare(String(a[1])));
      const rt = (h.rt || []).filter(r => okWon(+r[2])).slice().sort((a, b) => String(b[1]).localeCompare(String(a[1])));
      const jeon = rt.filter(r => !(+r[3]));
      /* 위험 먼저: 전세 갱신 금액 오름 · 전세가율 높음 · 오늘 원고의 토지거래허가 소식 */
      /* 갱신 = 이 신고 건의 계약구분이 '갱신'이고 종전 월세 없음(r[5]·r[6], 12/24~) — 예전 기록(계약구분 모름)이나 종전이 반전세면 갱신 카드를 만들지 않음 */
      /* 비교 기준 = 종전 보증금(r[4]), 종전이 반전세면 서버가 환산한 종전 보증금(r[9]) — 12/24 엔진 후속 */
      const R1 = renCard(rt), up = R1 && R1.up;
      /* 12/20 카드 모양(대표·ChatGPT): 단지명·작은 라벨·숫자(전→후, 증감은 화면 코드가 계산)·다음 행동 — 숫자는 이 공개 실거래 값 그대로 */
      if (up) { const rrT = R1.rrT, conv = R1.conv, over = R1.over;
        out.push({ k: 'risk', d: nm, c: { apt: nm, lab: '전세 갱신', from: R1.from, to: R1.to, m: '갱신 계약(같은 집 재계약) · ' + R1.m, act: '최근 전세 시세 확인하기' },
        t: `${nm} 전세 갱신 계약이 ${conv ? `종전 ${renPreTxt(up[4], up[8], up[9], up[10])}` : won(+up[4])}에서 ${won(+up[2])}으로 올랐어요${up[7] === 1 || up[7] === 0 ? `(${rrT})` : over ? `(${rrT.replace('5% 넘게 올라', '5%를 넘어')})` : ''}. 계약 만기 전에 전세 시세를 확인해 보실래요?`, q: `${nm} 전세 시세 알려줘` }); }
      if (tr.length && jeon.length) { const r = +jeon[0][2] / +tr[0][2]; if (r >= 0.7 && r <= 1.2) out.push({ k: 'risk', d: nm, c: { apt: nm, lab: '전세가율', val: Math.round(r * 100) + '%', m: '최근 전세 1건 ÷ 최근 매매 1건 · 면적이 다를 수 있어 참고용이에요', act: '보증금 안전 점검하기' }, t: `${nm} 전세가가 최근 매매가의 약 ${Math.round(r * 100)}%예요. 전세 보증금이 안전한지 점검해 볼까요?`, q: `${nm} 전세가율 높으면 위험한가요? 보증금 안전 점검해줘` }); }
      if (toh && /^(11|41)/.test(String(d.code))) { toh = false; out.push({ k: 'risk', d: nm, c: { apt: nm, lab: '토지거래허가구역', m: '오늘 아침 소식과 관련 있는 지역이에요', act: '해당 여부 확인하기' }, t: `오늘 소식의 토지거래허가구역 연장이 ${nm}에 해당하는지 확인해 드릴까요?`, q: `${nm} 토지거래허가구역에 해당돼? 사고팔 때 조건은?` }); }
      /* 세법·제도 변경(대표 12/19 08:26 '일반 AI보다 부동산 수준이 높아야 — 장특공 한도 같은 정보'): 고가 1주택(최근 실거래 12억 초과) 내 집만,
         제도 문구·질문은 세법 모듈(ctx.taxAlert = JDJ_TAXALERT.forHolding)이 정함 — 없으면 조용히 건너뜀. 취득가·거주기간은 추측하지 않고 단추를 누른 뒤 물음 */
      if (d.own && tr.length && +tr[0][2] > 120000 && typeof ctx.taxAlert === 'function') {
        try { const ta = ctx.taxAlert({ apt: nm, code: String(d.code), band: d.band || '', price: +tr[0][2], today });
          const a1 = Array.isArray(ta) ? ta[0] : ta;
          if (a1 && typeof a1.t === 'string' && a1.t.trim() && a1.t.length <= 140) out.push({ k: 'tax', d: nm, c: { apt: nm, lab: '세금 제도 변경', note: a1.t.trim(), act: '바뀌는 세금 계산하기' }, t: a1.t.trim(), q: typeof a1.q === 'string' && a1.q.trim() ? a1.q.trim() : `${nm} 팔 때 바뀌는 세금 계산해줘` });
        } catch (e) {}
      }
      /* 변화·기회 */
      const dr = tr.length ? +tr[0][4] : NaN;
      if (tr.length && Number.isFinite(dr) && dr <= -5 && dr >= -60) out.push({ k: 'move', d: nm, c: { apt: nm, lab: '매매', val: won(+tr[0][2]), pct: dr, pl: '2년 최고 대비', m: jn([cd(tr[0][1]), fl(tr[0][3]), '같은 단지·면적 최근 2년 최고가와 비교']), act: '비슷한 값 단지 비교하기' }, t: `${nm} 최근 거래가 최근 2년 최고보다 ${Math.abs(dr).toFixed(1).replace(/\.0$/, '')}% 낮아요. 비슷한 값의 다른 단지와 비교해 볼까요?`, q: `${nm}${jw(nm)} 비슷한 값 다른 단지는?` });
      if (tr.length && d.own) out.push({ k: 'move', d: nm, c: { apt: nm, lab: '매매', val: tr.length + '건', pl: '이번 주 신고', m: jn([cd(tr[0][1]) && '최근 ' + cd(tr[0][1]), won(+tr[0][2]), fl(tr[0][3])]), act: '양도세 미리 계산하기' }, t: `${nm} 이번 주 매매가 ${tr.length}건 신고됐어요. 파실 계획이 있으시면 양도세를 미리 계산해 드릴까요?`, q: `${nm} 팔면 양도세 얼마예요?` });
      else if (tr.length) out.push({ k: 'move', d: nm, c: { apt: nm, lab: '매매', val: won(+tr[0][2]), pl: '이번 주 ' + tr.length + '건 중 최근', m: jn([cd(tr[0][1]), fl(tr[0][3])]), act: '실거래가 자세히 보기' }, t: `${nm} 이번 주 실거래 ${tr.length}건, 최근 ${won(+tr[0][2])}이에요. 실거래가를 자세히 확인해 보실래요?`, q: `${nm} 실거래가 보여줘` });
      if (!tr.length && jeon.length && !up) out.push({ k: 'move', d: nm, c: { apt: nm, lab: '전세', val: won(+jeon[0][2]), pl: '이번 주 전월세 ' + rtN(h) + '건 중 최근', m: jn([jeon[0][5] === '갱신' ? '갱신 계약' : jeon[0][5] === '신규' ? '신규 계약' : '', cd(jeon[0][1])]), act: '전세 시세 확인하기' }, t: `${nm} 이번 주 전월세 ${rtN(h)}건, 최근 전세 ${won(+jeon[0][2])}이에요. 전세 시세를 자세히 확인해 보실래요?`, q: `${nm} 전세 시세 알려줘` });
      /* 12/28 대표: '이번 주 새로 신고된 거래는 없어요' 카드는 위 '내 단지 이번 주'의 묶음 줄과 같은 말이라 만들지 않음(거래 있는 단지만 카드로) */
      /* 카드마다 단지 정보(이름을 누르면 단지 상세로) · 평형(평 같이) — 같은 단지라도 평형·신규/갱신이 다르면 숫자가 다를 수 있어 카드에 밝힘 */
      for (let i = n0; i < out.length; i++) if (out[i].c && out[i].c.apt === nm) { out[i].c.dj = djRef(d); if (d.band) out[i].c.band = bandPy(d.band, d); }
    });
    plans.forEach(x => { const n = dday(x.d, today), k = KINDS[x.k]; out.push({ k: 'plan', d: 'plan:' + x.id, c: { apt: (x.n ? x.n + ' ' : '') + k.t, lab: '내 일정', val: n === 0 ? '오늘' : 'D-' + n, m: cd(x.d).replace(' 계약', ''), act: '준비할 것 정리하기' }, t: `${x.n ? x.n + ' ' : ''}${k.t} 일정이 ${n === 0 ? '오늘이에요' : n + '일 남았어요'}. 준비할 것을 정리해 드릴까요?`, q: `${x.n ? x.n + ' ' : ''}${k.t} 준비할 것 정리해줘` }); });
    if (!ds.length && !plans.length) return [{ k: 'start', t: '관심 단지를 알려 주시면 매일 챙겨 드릴게요', q: '', pan: 'setup' }];
    const pri = { risk: 0, tax: 1, plan: 2, move: 3, look: 4 }, got = {}, pick = [];
    out.sort((a, b) => pri[a.k] - pri[b.k] || seed(today + a.t) - seed(today + b.t));
    out.forEach(x => { if (pick.length < 3 && !got[x.d]) { got[x.d] = 1; pick.push({ k: x.k, t: x.t, q: x.q, pan: '', c: x.c || null }); } });
    out.forEach(x => { if (pick.length < 3 && pick.every(y => y.t !== x.t) && (got[x.d] || 0) < 2) { got[x.d] = 2; pick.push({ k: x.k, t: x.t, q: x.q, pan: '', c: x.c || null }); } });
    return pick;
  }
  function proactive(ctx) {
    ctx = ctx || {};
    const today = ctx.today || todayKST(), out = [], briefs = ctx.briefs || {}, mem = ctx.mem || {}, prefs = cleanPrefs(ctx.prefs);
    /* 단지 알림도 '내 단지 이번 주'와 같은 증거로: 저장 목록 전체·매매와 전월세 함께·지난 7일에 본 자리(seen = 기기 안 기록). 어느 단지인지 모르면 알림을 만들지 않음(12/28 독립 QA #908) */
    const djAll = [].concat(ctx.homes || [], ctx.watch || [], mem.danji || [], ...(mem.cmps || []).map(c => c.ds || []));
    const seenH = djHist(ctx.seen), seenOf = d => { const h = seenH[djId(d)]; return (h && Array.isArray(h.j) ? h.j : []).filter(r => isDate(r[0]) && dday(r[0], today) <= 0 && dday(r[0], today) >= -6); };
    const rowsOf = (S, k, d) => d.amb || djAmb(d, djAll) ? [] : withOc(d.code, k === 'rents' ? 'r' : 't', djRows(S, k, d, seenOf(d)));
    const nameOf = g => { const a = prefs.areas.find(x => x.g === g); const S = briefs[g]; return (a && a.n) || (S && S.name) || ''; };
    /* ② 내 일정 */
    cleanPlans(ctx.plans).forEach(x => {
      const n = dday(x.d, today); if ((x.rd && x.rd.length ? x.rd : PLAN_DAYS).indexOf(n) < 0) return;
      const k = KINDS[x.k], when = n === 0 ? '오늘' : n === 1 ? '내일' : n === 7 ? '일주일 뒤' : '한 달 뒤';
      let body = '', at = '';
      if (x.g) {
        const S = briefs[x.g], area = x.n || nameOf(x.g);
        if (qaMode(ctx.qa, S ? S.date : today) === 'hold') body = `${area}: ${HOLD_TEXT}`;
        else {
          const L = todayLine(S, { qa: ctx.qa, M: ctx.M, name: area });
          body = L.state === 'fail' ? `${area}: ${L.text}` : L.state === 'zero' ? `${area}에는 ${L.label}가 0건이에요(자료는 정상으로 받았어요).` : `${area}에는 ${L.label}가 ${L.num}이에요. ${L.sub}`;
          at = L.basis || '';
        }
      }
      out.push({ id: 'plan-' + x.id + '-' + n, kind: 'plan', pri: n <= 1 ? 100 : n === 7 ? 60 : 50, head: `${when} ${dateKo(x.d)} ${x.t || k.t}${x.n ? ' — ' + x.n : ''}${x.t ? ieyo(x.n || x.t) : ' 일정이 있어요'} · ${ddayLabel(n)}`,
        body, at, nums: [], tip: PLAN_TIP[x.k], links: (PLAN_LINK[x.k] || []).slice(), ask: [['#plans', '그날 할 일 체크리스트 보기']], plan: x.id });
    });
    /* ① 전국 핫이슈 상위 3(나와 관련 순) — 숫자 자료 품질검사와 상관없는 기사 제목이라 차단 날에도 보여요 */
    const hotAreas = prefs.areas.slice(); (mem.areas || []).forEach(g => { if (hotAreas.length < 6 && !hotAreas.some(a => a.g === g) && briefs[g]) hotAreas.push({ g, n: briefs[g].name, sd: briefs[g].sido || briefs[g].sd || '' }); });
    Object.keys(briefs).forEach(g => { if (hotAreas.length < 8 && !hotAreas.some(a => a.g === g) && briefs[g]) hotAreas.push({ g, n: briefs[g].name, sd: briefs[g].sido || briefs[g].sd || '' }); });
    hotNews(ctx.news, { areas: hotAreas, homes: (ctx.homes || []).filter(d => d && d.apt), danji: (mem.danji || []).concat(ctx.watch || []).filter(d => d && d.apt), plans: cleanPlans(ctx.plans), qs: mem.qs || [],
      today, now: ctx.now, cyScore: ctx.cyScore, bun: ctx.bun || null, px: ctx.base && ctx.base.apt && ctx.base.p > 0 ? [{ apt: ctx.base.apt, p: ctx.base.p }] : [], f: ctx.f || {}, topics: (ctx.prefs && Array.isArray(ctx.prefs.topics)) ? ctx.prefs.topics : [] }).forEach(m => out.push(m));
    /* ② 전국 눈에 띄는 거래 — 관심 단지 가격(px: 최근 공개 실거래·비교 때 값)으로 '비슷한 가격대' 연결 */
    const px = [];
    const pxAdd = (d, own) => { if (!d || !d.apt || px.some(q => q.apt === d.apt)) return; const S = d.code ? briefs[d.code] : null; const t = rowsOf(S, 'trades', d)[0]; const p = t ? t.p : +d.p || 0; px.push({ apt: d.apt, p, own: own ? 1 : 0 }); };
    (ctx.homes || []).forEach(d => pxAdd(d, 1)); (ctx.watch || []).forEach(d => pxAdd(d)); (mem.cmps || []).forEach(c => (c.ds || []).forEach(d => pxAdd(d))); (mem.danji || []).forEach(d => pxAdd(d));
    const hotRc = { areas: hotAreas, px, danji: (mem.danji || []).concat(ctx.watch || []).filter(d => d && d.apt), qs: mem.qs || [], today };
    if (ctx.base && ctx.base.apt && ctx.base.p > 0 && !px.some(q => q.apt === ctx.base.apt && q.p > 0)) { const i0 = px.findIndex(q => q.apt === ctx.base.apt); if (i0 >= 0) px.splice(i0, 1); px.unshift({ apt: ctx.base.apt, p: ctx.base.p, band: ctx.base.band || '', own: (ctx.homes || []).some(d => d && d.apt === ctx.base.apt) ? 1 : 0 }); }
    hotRc.base = ctx.base || null;
    /* 집예보 자체 분석(실거래 기간 비교)이 맨 앞 — 대표 12/7 11:17·11:20 '보도량 요약만, 집예보 고유 가치 없음' (ChatGPT calc PR #49 통합) */
    ownMarketCards(ctx.M, hotAreas, briefs, ctx.qa, today, hotRc).forEach(m => out.push(m));
    if (qaMode(ctx.qa, (ctx.M && ctx.M.date) || today) !== 'hold') {
      const sim = simCards(ctx.news, ctx.M, hotRc), dl = dealCards(ctx.news, ctx.M, hotRc, sim.some(m => m.kind === 'deal') ? 2 : 3);
      dl.concat(sim).forEach(m => out.push(m));
    }
    if (qaMode(ctx.qa, (ctx.M && ctx.M.date) || today) === 'hold' || Object.keys(briefs).some(g => briefs[g] && qaMode(ctx.qa, briefs[g].date) === 'hold')) {
      out.push({ id: 'hold-' + today, kind: 'hold', pri: 90, head: '오늘 자료를 확인하고 있어요', body: HOLD_TEXT, at: '', nums: [], tip: '확인이 끝나면 숫자와 함께 다시 알려 드릴게요. 그동안 궁금한 건 아래 칸에 물어보세요.', links: [], ask: [] });
      return out.sort((a, b) => b.pri - a.pri);
    }
    /* 기억한 단지 모으기: 내 집 > 관심 > 비교 > 검색 (어디서 왔는지 rel) */
    const dj = {}, addDj = (d, rel) => { if (!d || !d.code || !d.apt) return; const id = djId(d); const o = dj[id] || (dj[id] = { code: String(d.code), dong: d.dong || '', apt: d.apt, band: d.band || '', sd: d.sd || '', jibun: d.jibun || '', rels: [] }); if (!o.sd && d.sd) o.sd = d.sd; if (!o.jibun && d.jibun) o.jibun = d.jibun; if (o.rels.indexOf(rel) < 0) o.rels.push(rel); };
    (ctx.homes || []).forEach(d => addDj(d, 'own'));
    (ctx.watch || []).forEach(d => addDj(d, 'watch'));
    (mem.danji || []).forEach(d => (d.kinds || []).forEach(k => addDj(d, k === 'own' ? 'own' : k === 'watch' ? 'watch' : 'search')));
    (mem.cmps || []).forEach(c => (c.ds || []).forEach(d => addDj(d, 'cmp')));
    const failed = {};
    Object.keys(dj).forEach(id => {
      const d = dj[id], S = briefs[d.code], st = areaState(S, ctx.qa, ctx.M);
      const rel = ['own', 'watch', 'cmp', 'search'].find(r => d.rels.indexOf(r) >= 0), lab = `${d.apt}${d.band ? ' ' + d.band : ''}`;
      if (st.st === 'fail' || st.st === 'delay' || st.st === 'missing') { (failed[d.code] = failed[d.code] || []).push(lab); return; }
      const at = `국토교통부 실거래 공개 자료 · ${dateKo(S.date)} 기준`;
      const trades = rowsOf(S, 'trades', d);
      const ownish = rel === 'own';
      /* 이 단지 상세 화면으로 바로(engine #176) — 메뉴 첫 화면이 아니라 그 단지 */
      const dh = djHref(d, d.band);
      const links = ownish ? [{ t: '내 집 시세 다시 보기', href: dh || 'mine/' }, { t: '갈아타기 계산', href: 'switch/' }] : [{ t: `${d.apt} 단지 정보 보기`, href: dh || 'mine/' }, { t: '관심 단지 한눈에', href: 'my/watch/' }, { t: '대출 한도 계산', href: 'loan/' }];
      if (trades.length) {
        /* 거래 하나 = 소식 하나(#985): 여러 건을 한 장으로 묶으면 다음 날 한 건이 빠지거나 더해질 때 이미 본 거래가 새 소식으로 다시 옴. 신고 내용이 모두 같은 둘째 줄은 '같은 내용의 2번째 신고'로 따로 */
        trades.forEach(t0 => { const k0 = txKey(d.code, 't', t0), hi = t0.hi ? t0 : null;
        const nums = [{ k: '거래가', v: won(t0.p) }, { k: '계약일', v: ymd8(t0.dt) + (t0.f != null ? ` · ${t0.f}층` : '') }];
        let body = `${REL[rel]}인 ${lab}에 ${windowText(S.win && S.win.t).replace(' 새로 올라온', '')} 새 매매 ${won(t0.p)}${t0.oc > 1 ? ` 거래(같은 내용의 ${t0.oc}번째 신고)` : ' 거래'}가 올라왔어요.`;
        if (hi && hi.pm) { body += ` 이전 최고 ${won(hi.pm)}보다 ${won0(hi.p - hi.pm)} 높은 신고가예요.`; nums.push({ k: '이전 최고', v: won(hi.pm) }); }
        else if (t0.m2 && t0.dr != null) body += ` 최근 2년 최고 ${won(t0.m2)}보다 ${pct(t0.dr)}인 값이에요.`;
        const tip = ownish ? '내 집 시세가 바뀌었을 수 있어요. 내 집 시세에서 다시 확인하고, 갈아타기를 생각 중이면 갈아타기 계산을 해 보세요.'
          : '거래 한두 건으로 흐름을 판단하긴 일러요. 같은 평형 최근 거래와 나란히 보고, 내 대출 한도로 닿는 값인지 계산해 보세요.';
        const pri = hi ? (rel === 'own' ? 95 : rel === 'watch' ? 90 : 75) : (rel === 'own' ? 80 : rel === 'watch' ? 70 : 50);
        /* 열쇠 = 그 거래의 신고 내용 전부(txKey — 저장·본 기록·알림·개수·고르기가 모두 이 열쇠) — 같은 거래가 다음 날 자료에 다시 실려도 새 알림이 아니에요(engine #168) */
        /* 예전 판이 쓰던 번호(날짜·값·층만)로는 같은 거래인지 증명할 수 없어 견주지 않음 — 바뀐 첫날 이미 본 소식이 한 번 더 보일 수 있지만, 다른 거래를 빼거나 저장된 글을 바꾸지 않음(#985) */
        out.push({ id: 'tr-' + evId([k0]), kind: hi ? 'hi' : 'trade', tx: [k0], pri, head: hi ? `${lab} 신고가 ${won(hi.p)}` : `${lab} 새 거래 ${won(t0.p)}`, body, nums, at, tip, links, ask: [['~' + d.apt, `${d.apt} 시세 더 보기`]] }); });
      }
      const rents = rowsOf(S, 'rents', d).filter(t => renUp(t) != null);
      /* 갱신 전세도 한 건씩. 내 집·관심 단지는 모두, 찾아보기만 한 단지는 가장 최근 한 건 */
      (ownish || rel === 'watch' ? rents : rents.slice(0, 1)).forEach(r => { const ch = renUp(r);
        out.push({ id: 'rt-' + evId([txKey(d.code, 'r', r)]), kind: 'rent', tx: [txKey(d.code, 'r', r)], pri: rel === 'search' || rel === 'cmp' ? 45 : 65, head: uqOf(r) ? `${lab} 전세 갱신 신고가 고쳐졌거나 추가됐어요` : `${lab} 전세 ${ch >= 0 ? '갱신 계약이 올랐어요' : '갱신 계약이 내렸어요'}`,
          body: `${ymd8(r.dt)} 계약 전세가 ${won(r.dep)}이에요. 갱신 전 ${renPreTxt(r.pre, r.prem, r.pe, r.cr)}(같은 계약에 신고된 종전 계약)보다 ${(ch > 0 ? '+' : ch < 0 ? '−' : '') + Math.abs(Math.round(ch * 10) / 10)}%예요.${r.rr === 1 || r.rr === 0 || ch > RR_CAP ? ` ${renRrTxt(r.rr, ch).replace('5% 넘게 올라', '5%를 넘어')}${/요$/.test(renRrTxt(r.rr, ch)) ? '.' : '이에요.'}` : ''}${uqOf(r) ? ' ' + uqText(uqOf(r)) : ''}`,
          nums: [{ k: '이번 전세', v: won(r.dep) }, { k: '갱신 전', v: +r.prem > 0 ? `${won(r.pre)}·월 ${won(r.prem)}` : won(r.pre) }], at, tip: '전세를 구하거나 내놓을 계획이면 보증금이 집값에 비해 안전한 수준인지 먼저 계산해 보세요.',
          links: [{ t: `${d.apt} 단지 정보 보기`, href: djHref(d, d.band) || 'mine/' }, { t: '전세 안전 확인', href: 'jeonse/safety/' }, { t: '전세 만기 체크리스트', href: 'jeonse/checklist/' }], ask: [] });
      });
    });
    /* ⑤ 비교했던 두 단지 가격 차 변화 — 새 거래 1건 기준(흐름 판단은 이르다고 밝힘), 차이 변화 500만 원 이상만 */
    (mem.cmps || []).forEach((c, ci) => {
      const ds = (c.ds || []).filter(d => d.p > 0); if (ds.length < 2) return;
      for (let i = 0; i < ds.length; i++) {
        const a = ds[i], S = briefs[a.code]; if (!S || areaState(S, ctx.qa, ctx.M).st !== 'ok' && areaState(S, ctx.qa, ctx.M).st !== 'part') continue;
        const t = rowsOf(S, 'trades', a)[0]; if (!t) continue;
        const b = ds.find(x => x !== a), before = a.p - b.p, now = t.p - b.p, chg = now - before;
        if (Math.abs(chg) < 500) continue;
        out.push({ id: 'gap-' + sigId(ds.map(djId).sort().join('/')) + '-' + djId(a) + '-' + sigId([t.dt, t.p].join(':')), kind: 'gap', pri: 85, head: `비교했던 두 단지의 가격 차가 ${won0(chg)} ${chg > 0 ? '벌어졌어요' : '좁혀졌어요'}`,
          body: `${a.apt} ${a.band}에 ${won(t.p)} 거래(${ymd8(t.dt)} 계약)가 새로 올라왔어요. 이 값으로 보면 ${b.apt} ${b.band}(비교할 때 ${won(b.p)})와의 차이가 ${won0(before)}에서 ${won0(now)}이 됐어요. 거래 한 건 기준이라 흐름으로 보기는 아직 일러요.`,
          nums: [{ k: '비교할 때 차이', v: won0(before) }, { k: '지금 차이', v: won0(now) }], at: `국토교통부 실거래 공개 자료 · ${dateKo(S.date)} 기준 · 비교할 때 값은 그때 공개 시세`,
          tip: '두 단지를 다시 나란히 놓고 최근 3개월 흐름을 함께 보세요.', links: [{ t: '두 단지 다시 비교', href: 'ask/' + (c.u || '') }], ask: [] });
        break;
      }
    });
    /* ⑦ 수집 실패 — 지역마다 한 번 */
    Object.keys(failed).forEach(g => {
      const S = briefs[g], st = areaState(S, ctx.qa, ctx.M);
      out.push({ id: 'fail-' + g, kind: 'fail', pri: 40, head: `${nameOf(g) || failed[g][0]} 자료를 오늘 받지 못했어요`, body: failText(st) + ` (${failed[g].slice(0, 2).join(', ')}${failed[g].length > 2 ? ' 등' : ''})`, at: '', nums: [], tip: '거래가 없다는 뜻이 아니에요. 받기가 끝나면 다시 알려 드릴게요.', links: [], ask: [] });
    });
    /* ⑥ 공식 발표 — 고른 지역 + 기억한 지역 */
    const areas = prefs.areas.slice();
    ((mem.areas || []).concat(Object.keys(dj).map(id => dj[id].code))).forEach(g => { if (areas.length < 6 && !areas.some(a => a.g === g)) { const S = briefs[g]; if (S) areas.push({ g, n: S.name, sd: S.sido || S.sd || '' }); } });
    officials(areas, briefs, ctx.wks || {}, ctx.M, prefs.topics, { qa: ctx.qa, date: today }).forEach((o, i) => {
      if (o.kind === 'weekly') return;
      const P = { cy: 55, rone: 30, policy: 25, rate: 20 }[o.kind] || 20;
      let tip = { cy: '청약 가점과 당첨 가능성을 먼저 계산해 보고, 공고문 자격 조건을 확인하세요.', rone: '주간 지수는 흐름을 보는 참고 자료예요. 내 단지 실거래와 함께 보세요.', rate: '금리가 바뀌면 달마다 갚는 돈이 달라져요. 대출 계산으로 확인해 보세요.' }[o.kind] || '';
      let links = [{ cy: { t: '청약 가점 계산', href: 'chungyak/' }, rone: { t: '오늘 브리핑 보기', href: 'brief/' }, rate: { t: '대출 한도·이자 계산', href: 'loan/' } }[o.kind]].filter(Boolean), ask = [], body = o.body;
      if (o.kind === 'policy') {
        /* 발표 종류에 맞는 단추(engine #168): 교통 발표에 세금 계산 단추를 붙이지 않음 */
        const ar = areas.find(a => o.rg && (a.n === o.rg || shortSd(a.sd) === shortSd(o.rg))) || null;
        const L = policyLinks(Object.assign({}, o, { g: ar ? ar.g : '' }));
        links = L.links; tip = L.tip; ask = L.ask;
        if (o.stage && STAGE_KO[o.stage]) body = (body ? body + '. ' : '') + STAGE_KO[o.stage] + '.';
      }
      /* 나와 관련된 이유(④): 겹치는 것이 있으면 이유·다음 행동, 없으면 지어내지 않음 — 전국 공통 발표는 그렇다고 밝히고 순서를 뒤로 */
      const ar0 = o.kind === 'cy' ? null : relate(o, { areas, homes: (ctx.homes || []).filter(d => d && d.apt), danji: (mem.danji || []).concat(ctx.watch || []).filter(d => d && d.apt), plans: cleanPlans(ctx.plans), qs: mem.qs || [], today, now: ctx.now, cyScore: ctx.cyScore });
      const rel = o.kind === 'cy' ? relate(o, { plans: cleanPlans(ctx.plans), qs: mem.qs || [], today, now: ctx.now, cyScore: ctx.cyScore }) : ar0;
      let why = rel ? rel.why : '', pAdj = rel ? rel.hit * 3 : 0;
      if (rel && rel.next) tip = rel.next;
      if (!rel && o.kind === 'policy' && (!o.rg || o.rg === '전국')) { why = '전국 공통 발표예요 — 관심 지역·단지와 직접 연결은 확인되지 않았어요.'; pAdj = -10; }
      /* 열쇠: 같은 발표·같은 공고·같은 금리 달이면 목록 순서·날짜가 바뀌어도 같은 열쇠 → 다시 보내지 않음(engine #168) */
      out.push({ id: 'off-' + o.kind + '-' + sigId(o.sig || [o.t, o.at, o.url].join('|')), kind: o.kind, pk: o.pk, why, pri: P + pAdj - i * 0.01, head: o.kind === 'cy' ? '관심 지역에 ' + o.t : o.kind === 'rate' ? '대출 금리 소식' : o.t, body, nums: o.nums || [], at: `${o.at} · ${o.src}`, tip,
        links: links.concat(o.url ? [{ t: '원문 보기', href: o.url, ext: 1 }] : []), ask });
    });
    /* 오늘의 한 줄 — 매일 새 자료(engine #132 대표 12/6: 어제 대화만 남고 오늘 새 내용이 없던 문제).
       예전엔 '다른 메시지가 하나도 없을 때만' 붙였는데, 이미 보낸 공식 발표·금리(화면에서 걸러짐)가 남아 있으면 오늘 새 숫자가 아예 빠졌어요.
       이제 날마다 붙이고(열쇠 = 지역+날짜, 하루 한 번) 낮은 순서(18 — 금리·관련 발표 뒤, 나와 연결 안 된 전국 발표 앞)로 둬요 — 더 중요한 새 소식이 3개 있으면 화면에서 자연히 밀려요. */
    /* engine #132 12/7(대표 '송파구 0건만 반복'·ChatGPT calc PR #47 통합): 관심 지역 새 매매가 0건이면 0건 카드를 반복하지 않고
       ① 다른 소식(핫이슈·거래·세금)이 있으면 0건은 빼고 ② 시장 온도·주간 동향처럼 기간이 적힌 분석은 '시장 흐름 점검'으로(같은 분석은 한 번만)
       ③ 그것도 없으면 전국 한 줄(0건은 그 앞에 한 번만 언급). 어제 자료(S.date ≠ 오늘)는 '오늘의 한 줄'로 다시 보내지 않아요. */
    const area = areas[0], S = area && briefs[area.g];
    if (area && !(S && isDate(S.date) && S.date !== today)) {
      const L = todayLine(S, { qa: ctx.qa, M: ctx.M, name: area.n });
      const others = out.some(m => m.kind === 'hot' || m.kind === 'deal' || m.kind === 'tax');
      if (L.state === 'fail') { if (!out.some(m => m.id === 'fail-' + area.g)) out.push({ id: 'today-' + area.g, kind: 'fail', pri: 20, head: `${area.n} 오늘 자료`, body: L.text, at: L.basis || '', nums: [], tip: '거래가 없다는 뜻이 아니에요. 받기가 끝나면 다시 알려 드릴게요.', links: [], ask: [] }); }   // 관심 단지 '받지 못했어요' 카드가 이미 있으면 같은 말 두 번 안 함
      else if (L.state === 'ok') out.push({ id: 'today-' + area.g, kind: 'today', ar: L.area || area.n, pri: 22, head: `${L.area} 오늘의 한 줄`, body: `${L.label} ${L.num}. ${L.sub}${L.why ? ' ' + L.why : ''}`, nums: [{ k: L.label, v: L.num }], at: L.basis + (L.sup ? ' · ' + L.sup : ''),
        tip: '관심 단지를 넣어 두면 그 단지 새 거래만 골라 알려 드려요.', links: [{ t: '자세히 보기', href: 'brief/?d=' + area.g }], ask: [] });
      else if (L.state === 'zero') {
        const clean = areaState(S, ctx.qa, ctx.M).st === 'ok' && !L.sup;
        let extra = false;
        if (clean && L.why && L.whyAt) {   // 기간이 적힌 분석 — 같은 분석이면 열쇠가 같아 다시 안 보냄
          out.push({ id: 'insight-' + area.g + '-' + sigId([L.whyAt, L.why].join('|')), kind: 'insight', ar: area.n, pri: 19, head: `${area.n} 시장 흐름 점검`, body: L.why, nums: [], at: L.whyAt,
            tip: '하루 거래 수보다 기간별 거래량과 가격 흐름을 함께 보세요.', links: [{ t: '지역 가격·거래량 분석', href: 'brief/?d=' + area.g }], ask: [] }); extra = true;
        }
        const W = (ctx.wks || {})[area.g];
        if (clean && W && W.status !== 'fail' && W.status !== 'missing' && W.lines && typeof W.lines[0] === 'string' && W.lines[0].trim() && isDate(W.from) && isDate(W.to) && W.from <= W.to && W.to <= today) {
          out.push({ id: 'week-' + area.g + '-' + sigId([W.from, W.to, W.lines[0]].join('|')), kind: 'insight', ar: area.n, pri: 17, head: `${area.n} 주간 실거래 동향`, body: W.lines[0], nums: [],
            at: `${W.from}~${W.to} 계약 기준 · 국토교통부 실거래 공개 자료` + (W.status === 'prov' ? ' · 잠정(늦게 들어오는 신고로 바뀔 수 있어요)' : ''), tip: '', links: [{ t: '지역 브리핑 보기', href: 'brief/?d=' + area.g }], ask: [] }); extra = true;
        }
        const N = nationLine(ctx.M, today);
        if (!others && !extra && N) out.push({ id: 'today-kr', kind: 'today', ar: area.n, pri: 18, head: '오늘의 전국 시장 한 줄', body: (clean ? `${area.n}에 새로 공개된 매매 신고는 0건이에요. 대신 전국을 살펴봤어요. ` : '') + N.body, nums: N.nums, at: N.at,
          tip: '지역별 새 거래와 신고가를 비교해 보세요.', links: [{ t: '오늘 브리핑 보기', href: 'brief/' }], ask: [] });
        else if (!others && !extra) out.push({ id: 'today-' + area.g, kind: 'today', ar: area.n, pri: 18, head: `${L.area} 오늘의 한 줄`, body: `${L.label} ${L.num}. ${L.sub}`, nums: [{ k: L.label, v: L.num }], at: L.basis + (L.sup ? ' · ' + L.sup : ''),
          tip: '관심 단지를 넣어 두면 그 단지 새 거래만 골라 알려 드려요.', links: [{ t: '자세히 보기', href: 'brief/?d=' + area.g }], ask: [] });
      }
    } else if (!area) {
      /* 관심 지역이 없으면 전국 새 소식 한 줄 + 관심 지역 고르기(지어내지 않음 — market.json 숫자 그대로, 오늘 자료일 때만) */
      const N = nationLine(ctx.M, today);
      if (N) out.push({ id: 'today-kr', kind: 'today', pri: 18, head: '오늘의 전국 시장 한 줄', body: N.body, nums: N.nums, at: N.at,
        tip: '관심 지역을 골라 두면 그 동네 새 거래·신고가만 골라 아침마다 먼저 알려 드려요.', links: [{ t: '오늘 브리핑 보기', href: 'brief/' }], ask: [['#setup', '관심 지역 고르기']] });
    }
    /* 아침 소식은 짧게(대표 12/7): 거래·비슷한 가격대·세금 카드가 2장 이상이면 핫이슈는 2개 */
    if (out.filter(m => m.kind === 'deal' || m.kind === 'tax').length >= 2) { const h3 = out.filter(m => m.kind === 'hot').sort((a, b) => b.pri - a.pri)[2]; if (h3) out.splice(out.indexOf(h3), 1); }
    /* 같은 소식 두 번 없게(12/10 390px 점검: 이슈 '전세사기 피해자 472건 추가 인정'과 발표 '전세사기피해자등 472건 추가 결정'이 따로 뜸):
       발표 제목과 이슈 제목에 같은 숫자 + 같은 핵심 낱말(3자 이상)이 있으면 발표 카드는 빼고, 공식 원문 단추만 이슈 카드에 붙여요 */
    const nset = t => (String(t || '').match(new RegExp(NUM1.source, 'g')) || []).map(v => v.replace(/\s+/g, ''));
    const wset = t => String(t || '').split(/[^가-힣A-Za-z0-9]+/).filter(w => w.length >= 3);
    out.filter(m => m.kind === 'policy').forEach(p => {
      const pn = nset(p.head), pw = wset(p.head); if (!pn.length) return;
      const h = out.find(m => m.kind === 'hot' && nset(m.head).some(v => pn.indexOf(v) >= 0) && wset(m.head).some(w => pw.some(v => v.indexOf(w) >= 0 || w.indexOf(v) >= 0)));
      if (!h) return;
      out.splice(out.indexOf(p), 1);
      const ol = (p.links || []).find(l => l && l.ext); if (ol && !(h.links || []).some(l => l && l.href === ol.href)) h.links = (h.links || []).concat([{ t: '공식 발표 원문', href: ol.href, ext: 1 }]);
    });
    return followUps(out.sort((a, b) => b.pri - a.pri), hotRc).map(brief);
  }
  /* ---------- 아침 소식 한눈에(대표 2026-12-07 08:49 '글씨가 많으면 덜 본다') ----------
     카드마다 짧은 제목(short ≤ 22자) + 핵심 숫자 1개(num) + 나와의 관련 꼬리표(tag ≤ 12자)만 첫 화면에, 설명·주의·출처는 [더 보기] 안으로(화면이 그림) */
  const cut = (t, n) => { t = String(t || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; };
  const NUM1 = /\d[\d,.]*\s*조(?:\s*\d[\d,]*\s*억)?(?:\s*원)?|\d[\d,.]*\s*(?:%p|%|만\s*\d*천?\s*(?:건|가구|세대)|천\s*(?:건|가구|세대)|건|가구|세대|억\s*\d*천?\s*만?\s*원?|억|만\s*원|곳|배)/;
  function sdTag(t) { const x = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/.exec(String(t || '')); return x ? x[1] : ''; }
  function tagOf(m) {
    const w = String(m.why || '');
    /* 관심 지역과 관계없는 이슈: '다른 지역'(부정적·뜻 없음 — 대표 12/7 14:20) 대신 제목의 시·도 이름만, 없으면 꼬리표 없음 */
    if (/^전국 관심 이슈/.test(w)) return '전국 관심 이슈';
    if (/직접 연결은 확인되지/.test(w)) return m.kind === 'hot' ? (/^전국/.test(w) ? '전국 이슈' : sdTag(m.head)) : '전국 흐름';
    let r = /내 집/.test(w) ? '내 집' : /가격대/.test(w) ? '비슷한 가격대' : /관심 단지/.test(w) ? '내 관심 단지' : /가점/.test(w) ? '내 청약 가점' : /일정/.test(w) ? '내 일정' : /물어보셨/.test(w) ? '최근 질문' : '';
    const a = /관심 지역 ([^\s이가]+?)(이|가)? (소식|거래|속한|있는)/.exec(w); if (!r && a) r = `관심 지역 ${a[1]}`;
    return r || (m.kind === 'tax' ? '내 관심 단지' : m.kind === 'today' || m.kind === 'trade' || m.kind === 'hi' || m.kind === 'rent' ? '내 관심' : m.kind === 'rate' ? '대출 이자' : '');
  }
  /** 나와의 관련 순위(작을수록 앞): 내 단지 → 내 집·관심 단지 → 관심 지역·비슷한 가격대·최근 질문 → 자체 분석·내 지역 → 관련 없는 다른 지역·전국(8). 첫 화면 3개와 원고 아래 접힌 목록이 같은 순서를 씀(대표 12/30 09:00).
      '내 단지 이번 주'와 같은 거래를 다시 알리는 카드는 pickNews 가 뺌 */
  function mineRank(m) {
    if (!m) return 9; if (m.kind === 'mydj') return 0; if (/^(fail|hold)$/.test(m.kind)) return 9; const w = String(m.why || ''), t = String(m.tag0 || m.tag || '') || tagOf(m), far = /직접 연결은 확인되지|^전국 관심 이슈/.test(w) || /^(전국|다른 지역)/.test(t);
    if (m.ty === 'sim') return 3; if (m.kind === 'tax' && m.apt) return 4.5; if (m.kind === 'hi' && !far) return 1; if (/^(trade|rent)$/.test(m.kind) && !far) return 2; if (far) return 8;
    if (/^(내 집|내 관심 단지)$/.test(t)) return m.kind === 'tax' && !/내 집|관심 단지/.test(w) ? 5 : 2; if (/^관심 지역 /.test(t) || t === '비슷한 가격대' || /^내 (청약 가점|일정)$/.test(t)) return 3; if (t === '최근 질문') return 4; if (t === '자체 분석' || m.kind === 'today') return 5; return 8; }
  /** 오늘 보여 줄 소식 고르기(대표 12/30 10:48): 의미 있는 소식은 모두 바로 보여 주고 숨기지 않음 · 내 관심 단지·지역 먼저 · 같은 소식은 한 번만 · 중요도 낮은 것은 뺌.
      첫 화면·원고 아래·저장된 기록이 모두 이 함수 하나를 씀. 카드 목록 → { show: [보일 번호(순서대로)], drop: [뺀 번호] } */
  /* 거래마다 우리가 계산해 붙인 값(직전 최고·비교율·신고가 표시) — 날마다 달라지므로 같은 거래인지 보는 데 쓰지 않음(다음 날 다시 실려도 새 소식이 아님, engine #168) */
  /* uq = [늘어난 수, 후보 수](엔진 #600): 고쳐진 신고와 새 신고가 섞여 어느 줄이 새 계약인지 공개 자료로 알 수 없음 → 새 계약이라고 하지 않음 */
  const uqOf = t => (t && Array.isArray(t.uq) && t.uq[0] > 0 && t.uq[1] > t.uq[0] ? t.uq : null);
  const uqText = u => `기존 신고가 고쳐진 것인지 새 계약인지 공개 자료로는 구분되지 않아요(이런 신고 ${u[1]}건, 실제로 늘어난 신고는 ${u[0]}건).`;
  const DERIVED = { uq: 1, pm: 1, pmd: 1, pn: 1, m2: 1, m2d: 1, dr: 1, hi: 1, up: 1, sus: 1, thin: 1, jr: 1, jn: 1, by: 1 };
  /** 거래 하나의 열쇠 = 구 코드 + 종류 + 공개 자료 한 줄의 신고 내용 전부(지번·정확한 전용면적·날짜·금액·층·갱신권·종전 조건…). 칸을 골라 쓰면 빠뜨린 칸이 다른 거래를 같은 것으로 만듦(#985) */
  const txKey = (code, k, t) => [code, k].concat(Object.keys(t || {}).filter(x => !DERIVED[x]).sort().map(x => x + '=' + JSON.stringify(t[x]))).join('|');
  /** 신고 내용이 모두 같은 줄이 여럿이면 몇 번째인지(oc) — 자료(엔진 brief.py)가 적어 주면 그대로, 없으면 이 목록 안의 차례로. 한 건이던 것이 두 건이 되면 둘째만 새 소식(#985) */
  const withOc = (code, k, L) => { const n = {}; return (L || []).map(t => { if (t.oc) return t; const x = txKey(code, k, t), c = n[x] = (n[x] || 0) + 1; return c > 1 ? Object.assign({}, t, { oc: c }) : t; }); };
  /** 소식 번호 = 거래 열쇠들만으로(내가 고른 평형·지번·신고가 표시·차례와 상관없음). 짧은 요약값은 다른 거래와 겹칠 수 있어 서로 다른 방식 셋(각 53비트)을 이어 씀 */
  const h53 = (t, seed) => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const evId = L => { const t = L.slice().sort().join('\n'); return [1, 7919, 104729].map(x => h53(t, x)).join('-'); };
  function pickNews(L) {
    L = L || []; const fl = t => String(t || '').replace(/[\s·,.…'"‘’“”]/g, ''), N = k => { const n = (L[k].nums || []); return n.map(x => x && x.v).filter(v => v != null).join('/'); }, my = L.find(m => m && m.kind === 'mydj'), drop = [], keys = new Set();
    /* 이미 '내 단지 이번 주'에 그대로 적힌 거래인지는 글자가 아니라 거래 열쇠(tx — 구·동·단지·면적·지번 + 종류 + 계약일·금액·층 또는 종전 조건)로만. 열쇠가 없거나 하나라도 다르면 남김(#985) */
    const mine = new Set(my && Array.isArray(my.tx) ? my.tx : []), inMy = m => /^(trade|rent)$/.test(m.kind) && Array.isArray(m.tx) && m.tx.length > 0 && m.tx.every(x => mine.has(x));
    const R = L.map((m, k) => ({ k, r: m ? mineRank(m) : 9 })).sort((a, b) => a.r - b.r || a.k - b.k); let far = 0; const show = [];
    R.forEach(({ k, r }) => { const m = L[k]; if (!m || r >= 9) return drop.push(k); const key = Array.isArray(m.tx) && m.tx.length ? 'tx|' + m.tx.slice().sort().join(',') : [m.kind, fl(m.head || m.short), m.num ? fl(m.num) : '', fl(N(k)), fl(m.body)].join('|'); if (keys.has(key) || inMy(m)) return drop.push(k); keys.add(key);
      /* 나와 관계없는 다른 지역의 낱개 거래는 두 개까지(전국 정책·금리·청약·이슈는 그대로) */
      if (r === 8 && m.kind === 'deal' && ++far > 2) return drop.push(k); show.push(k); });
    return show.length ? { show, drop } : { show: L.map((m, k) => k).filter(k => L[k]), drop: [] }; }
  /* 이슈 카드 짧은 제목(대표 12/8 07:52 '강남 이어 한강권도 꺾였다…2027…' 처럼 잘림·숫자 없음): 기사 제목의 첫 마디를 20자 안 우리말로(넘으면 '이어·드디어' 같은 군말부터 뺌) — 말줄임표로 자르지 않고 낱말 단위,
     제목 속 핵심 숫자(NUM1)가 뒤에 있으면 붙여요. 원제목은 [더 보기] 안 머리글(head)에 그대로 */
  const HOT_FILL = /^(이어|드디어|결국|또|다시|무슨|일|단독|속보|종합|아파트|내년|올해|사실상)$/;
  function hotShort(head, noNum) {   // noNum: 큰 숫자 칸에 이미 숫자가 있으면 제목에 다른 숫자를 덧붙이지 않음
    const bi = bunInfo(String(head || '').replace(/\d*억?\s*로또|로또|대박|무\s?조건|줍줍/g, ' ')); if (bi && bi.name) return `${bi.name.replace(/\s+/g, ' ').trim()} 분양가`.slice(0, 22);   // 분양 소식: '디에이치 반포124 분양가'(단가는 큰 숫자 칸)
    const t = String(head || '').replace(/\[[^\]]*\]|【[^】]*】|\([^)]*\)/g, ' ').replace(/["'“”‘’]/g, '').replace(/\d*억?\s*로또|로또|대박|무\s?조건|줍줍/g, ' ').replace(/\s+/g, ' ').trim();   // 과장 표현은 우리 제목에 쓰지 않음(대표 12/8) — 원제목은 [더 보기] 인용만
    const parts = t.split(/\s*(?:…|\.\.\.|‥|·{2,}|\s[-—–]\s|[,;?!])\s*/).map(x => x.trim()).filter(x => x.length >= 4);
    const p0 = parts[0] || t, x = NUM1.exec(t), num = x ? x[0].replace(/\s+/g, '') : '';
    const words = p0.length <= 20 ? p0.split(' ') : p0.split(' ').filter((w, i, a) => !(HOT_FILL.test(w) && a.length > 2)), out = [];
    for (const w of words) { if ((out.concat(w).join(' ')).length > 20) break; out.push(w); }
    let s = out.join(' ') || p0.slice(0, 20);
    if (!noNum && num && s.replace(/\s/g, '').indexOf(num) < 0 && (s + ' ' + num).length <= 24) s += ' · ' + num;
    return s;
  }
  /* 보도자료 제목 짧게(12/10 390px 점검): 「계획 이름」이 있으면 그것 + 뒤 낱말('수립' 등), 맨 앞 따옴표 구호(“…”)는 빼고, 나머지는 이슈 제목과 같은 낱말 단위 줄이기 */
  function titleShort(head) {
    let t = String(head || '').replace(/\s+/g, ' ').trim();
    const g = /「([^」]{4,30})」\s*(?:\([^)]*\)\s*)?([가-힣]{1,4})?/.exec(t);
    if (g) { const s0 = (g[1] + (g[2] ? ' ' + g[2] : '')).trim(); if (s0.length <= 24) return s0; t = g[1]; }
    const q = /^[“"‘'][^”"’']{2,40}[”"’']\s*(.{8,})$/.exec(t); if (q) t = q[1];
    /* 앞 마디만 남으면 무엇을 하는지(세무조사·점검 등)가 빠짐 → 제목 끝 '○○ 실시·착수·시행·추진'의 ○○를 뒤에 붙임('주택공급 발목 잡는 알박기 세무조사') */
    let s1 = hotShort(t); const e = /(\S{2,6})\s+(?:실시|착수|시행|추진|돌입|나서)$/.exec(t);
    if (e && s1.indexOf(e[1]) < 0 && (s1 + ' ' + e[1]).length <= 22) s1 += ' ' + e[1];
    return s1;
  }
  /* 제목·큰 숫자 겹침 없애기(대표 12/10 08:16 휴대폰 '디에이치 반포124 분양가 3.3㎡당' + '3.3㎡당 9,768만'): 큰 숫자 칸에 있는 숫자·단위(3.3㎡당·㎡당·평당)는
     제목에서 빼고, 제목에만 있던 단위 앞말은 숫자 칸으로 — 모든 카드에 같은 규칙. '9768만원'·'9,768만 원'처럼 쉼표·띄어쓰기만 다른 것도 같은 숫자로 봄 */
  const UPFX = /^(?:3\.3\s*(?:㎡|m²|m2)\s*당|(?:㎡|m²|m2)\s*당|평당)$/i;
  const nz = v => String(v || '').replace(/[\s,·]/g, '').replace(/m²|m2/gi, '㎡').replace(/원$/, '');
  function numDedup(short, num) {
    short = String(short || ''); num = String(num || '').replace(/m²|m2/gi, '㎡').replace(/(\d)\s*(만|억)원$/, '$1$2 원').trim();
    if (!short || !num) return { short, num };
    const tk = short.split(' '), nt = num.split(' '), key = nz(num), keyN = nz(num.replace(/^(?:3\.3\s*㎡\s*당|㎡\s*당|평당)\s*/, ''));
    let out = tk.slice(), pfx = '';
    for (let i = 0; i < tk.length; i++) {
      let hit = 0;
      for (let L = 1; L <= 3 && i + L <= tk.length; L++) { const z = nz(tk.slice(i, i + L).join('')); if (z && (z === key || z === keyN)) { hit = L; break; } }
      if (!hit) continue;
      let a = i; if (a > 0 && UPFX.test(tk[a - 1])) { a--; pfx = tk[a]; }
      if (a > 0 && tk[a - 1] === '·') a--;
      out = tk.slice(0, a).concat(tk.slice(i + hit)); break;
    }
    if (pfx && !UPFX.test(nt[0] || '') && !/당/.test(nt[0] || '')) num = pfx.replace(/m²|m2/gi, '㎡') + ' ' + num;
    /* 제목 끝에 숫자 칸 앞말만 남은 것('… 분양가 3.3㎡당') */
    while (out.length > 2 && (out[out.length - 1] === '·' || UPFX.test(out[out.length - 1]) && num.split(' ').map(nz).indexOf(nz(out[out.length - 1])) >= 0)) out.pop();
    const s2 = out.join(' ').replace(/\s+/g, ' ').replace(/\s*·\s*$/, '').trim();
    return { short: s2.length >= 4 ? s2 : short, num };
  }
  function brief(m) {
    if (!m || m.short) return m;
    let short = '', num = '';
    if (m.kind === 'hot') { let x = NUM1.exec(m.head);
      /* 제목에 값(억·원)이 둘 이상이면('15억 아파트 7억까지') 하나만 떼어 큰 숫자로 쓰면 뜻이 틀어져요 → 큰 숫자 없이(근거 있는 공개 숫자는 화면 hotNum 이 채움) — 12/10 */
      if (x && !m.num && (String(m.head).match(/\d[\d,.]*\s*(?:억|만\s*원|원)/g) || []).length >= 2 && /억|원/.test(x[0])) { x = null; m = Object.assign(m, { amb: 1 }); }
      num = m.num || (x ? x[0].replace(/\s+/g, '') : '');
      /* 큰 숫자 칸에 들어갈 제목 숫자는 제목을 줄이기 전에 빼서 그 자리에 낱말이 더 들어가게('전세사기 피해자 추가 인정' · 472건 — 12/10) */
      if (!m.num && x && !bunInfo(m.head)) {
        const y = new RegExp('((?:3\\.3\\s*)?(?:㎡|m²)\\s*당|평당)?\\s*' + x[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).exec(String(m.head));
        if (y && y[1]) num = y[1].replace(/\s+/g, '').replace('m²', '㎡') + ' ' + num;
        short = hotShort(String(m.head).replace(y ? y[0] : x[0], ' '), 1);
      } else short = hotShort(m.head, m.amb ? 1 : 0); }   // 보도 건수는 핵심 숫자로 쓰지 않음(출처 줄에만)
    else if (m.kind === 'deal' && m.ty === 'sim') { const x = /^([^·(]+?) (\d[^(·]*원)/.exec(m.body); short = cut(`${m.near || ''}와 비슷한 값 · ${x ? x[1].split(' ').slice(1).join(' ') : m.apt || ''}`, 24); num = x ? x[2].replace(/ 원$/, '') : ''; }
    else if (m.kind === 'deal' && m.ty === 'wk') { short = '지난주 많이 움직인 지역'; const x = /오른 곳 ([^·/]+?) ([+−-][\d.]+%)/.exec(m.body);
      /* '충남 천안시 서북구' → '천안 서북구'(구만 쓰면 어디인지 모름 — 대표 12/7), '경기 남양주시' → '남양주' */
      const nm = x ? (w => w.length > 1 ? w.slice(-2).map((v, i) => i === 0 ? v.replace(/시$/, '') : v).join(' ') : w[0].replace(/(시|군)$/, ''))(x[1].split(' ').filter(v => !/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|전남광주)$/.test(v))) : '';
      num = x ? `${cut(nm, 10)} ${x[2]}` : ''; }
    else if (m.kind === 'deal') { short = cut(`${m.gn ? m.gn + ' ' : ''}${m.apt || ''} ${m.ty === 'hi' ? '신고가' : '하락'}`, 24); num = m.p ? won(m.p) : ''; }
    else if (m.kind === 'tax') { short = cut(`${m.apt || (/^(\S+)/.exec(m.head) || [])[1] || ''} 종부세(1주택)`, 22); const x = /(약 [\d억,\s만]+원|없어요)/.exec(m.head); num = x ? x[1] : ''; }
    else if (m.kind === 'policy') { short = titleShort(m.head); const x = NUM1.exec(String(m.head || '')); num = x ? x[0].replace(/\s+/g, '') : ''; }   // 발표: 말줄임표 대신 낱말 단위 + 제목 속 숫자(12/10 '“지역과 산업을 잇는 철도산업의 미래”「제…')
    else { short = cut(m.head, 24); num = m.nums && m.nums[0] ? String(m.nums[0].v) : ''; }
    const dd = numDedup(short, num);
    return Object.assign(m, { short: dd.short, num: cut(dd.num, 16), tag: m.tag0 || tagOf(m) });
  }
  /** 맨 위 한 줄 요약: '주말 이슈 2 · 비슷한 가격대 1 · 엘스 종부세 미리 보기' */
  function digest(msgs, today) {
    const L = msgs || [], hot = L.filter(m => m.kind === 'hot').length, wk = L.some(m => m.wk), deal = L.filter(m => m.kind === 'deal' && m.ty !== 'sim' && m.ty !== 'wk').length;
    const sim = L.find(m => m.ty === 'sim'), mv = L.find(m => m.ty === 'wk'), tax = L.find(m => m.kind === 'tax');
    const p = [];
    if (hot) p.push(`${wk ? '주말' : '오늘'} 이슈 ${hot}`);
    if (deal) p.push(`눈에 띄는 거래 ${deal}`);
    if (sim) p.push('비슷한 가격대 단지');
    if (mv && !deal && !sim) p.push('지난주 움직인 지역');
    if (tax) p.push(`${String(tax.apt || '').replace(/^잠실/, '') || '내 단지'} 종부세 미리 보기`);
    return p.length ? p.join(' · ') : '';
  }
  /** 이어질 질문: 보이는 카드들의 질문에서 겹치지 않게 n개(맨 아래 한 줄) */
  function asksOf(msgs, n) {   // 카드마다 첫 질문부터 돌아가며(한 소식 질문만 몰리지 않게)
    const out = [], seen = {}, L = (msgs || []).map(m => (m.ask || []).filter(q => q && q[0] && q[0][0] === '~'));
    for (let r = 0; r < 3 && out.length < (n || 3); r++) L.forEach(a => { const q = a[r]; if (q && !seen[q[1]] && out.length < (n || 3)) { seen[q[1]] = 1; out.push(q); } });
    return out;
  }
  /** 첫인사: 오늘 챙길 것이 몇 개인지 */
  function opener(msgs, ms) {
    const n = Math.min(3, (msgs || []).length);
    return n ? `${greet(ms)}. 오늘 챙겨 드릴 것이 ${n}가지 있어요.` : '';   // 챙길 것이 없으면 빈 인사를 보내지 않아요(engine #132 12/7)
  }
  /** 알림으로 보낼 것 고르기(engine #168): 이미 대화 줄에 보낸 소식(seen — 화면 기록)·이미 알림으로 보낸 소식(sent)은 빼고 pushText.
      새 소식이 없으면 { none: true } — 같은 소식을 다시 알리지 않고 '새로 바뀐 소식은 없어요'. today 는 msgKey 날짜 */
  function pushPick(msgs, seen, sent, today) {
    const S = new Set([].concat(seen || [], sent || []));
    const fresh = (msgs || []).filter(m => m && !S.has(msgKey(m, today)));
    if (!fresh.length) return { title: '집예보 비서', body: (msgs || []).length ? '새로 바뀐 소식은 없어요. 관심 단지·일정은 계속 챙기고 있어요.' : '오늘 소식을 정리했어요. 눌러서 확인해 보세요.', m: null, none: (msgs || []).length > 0 };
    return pushText(fresh);
  }
  /** 알림(푸시) 한 줄 — 서비스 워커가 기기 안에서 만듦. 숫자는 메시지 머리 그대로, 차단이면 숫자 없이 */
  function pushText(msgs) {
    const m = (msgs || [])[0];
    if (!m) return { title: '집예보 비서', body: '오늘 소식을 정리했어요. 눌러서 확인해 보세요.', m: null };
    if (m.kind === 'hold') return { title: '집예보 비서', body: '오늘 자료를 확인하고 있어요. 확인이 끝나면 화면에서 보여 드릴게요.', m };
    if (m.kind === 'hot') {
      /* 핫이슈 1위를 앞에: 제목 '주말 부동산 이슈 3가지 · 송파구 소식', 본문 '1위 제목 — 나와 관련된 이유' */
      const hs = msgs.filter(x => x && x.kind === 'hot').slice(0, 3), loc = msgs.find(x => x && x.kind !== 'hot' && x.ar) || hs.find(x => x.ar);
      const title = `${m.wk ? '주말' : '오늘'} 부동산 이슈 ${hs.length}가지${loc && loc.ar ? ` · ${loc.ar} 소식` : ''}`;
      const rw = String(m.why || ''), short = /직접 연결은 확인되지/.test(rw) ? '' : rw.split(/(?<=요\.)\s/)[0];
      /* 짧게(대표 12/7 08:49): '① 짧은 제목 · 핵심 숫자 · 나와의 관련' */
      return { title, body: (`① ${m.short || m.head}` + (m.num ? ` · ${m.num}` : '') + (m.tag ? ` · ${m.tag}` : short ? ` — ${short}` : '') + (hs.length > 1 ? ` 외 ${hs.length - 1}가지` : '')).slice(0, 90), m };
    }
    /* 집예보 자료 소식이 맨 앞: 제목 '집예보 비서 · 오늘 소식 3가지', 본문 '짧은 제목 · 핵심 숫자 · 나와 관련 외 2가지' */
    const n = Math.min(3, msgs.length), more = n > 1 ? ` 외 ${n - 1}가지` : '';
    return { title: `집예보 비서 · 오늘 소식 ${n}가지`, body: (m.head + (m.num && m.head.indexOf(m.num) < 0 ? ` · ${m.num}` : '') + (m.tag && m.tag !== '전국 흐름' && m.head.indexOf(m.tag) < 0 ? ` · ${m.tag}` : '') + more).slice(0, 110), m };
  }

  /* ---------- 대화 결론 챙기기(3단계 — 대표 12/4 18:28) ----------
     길잡이 계산 카드에 날짜가 있으면(세금 줄어드는 날·비과세 2년 되는 날·전세 만기·잔금일 …) '이 날 알려 드릴까요? [챙겨 줘]' → 내 일정(D-30·D-7·D-1·당일) */
  const KO_DATE = /(20\d\d)년\s*(\d{1,2})월\s*(\d{1,2})일/;
  const koIso = v => { const m = KO_DATE.exec(String(v || '')); if (!m) return ''; const d = `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`; return isDate(d) ? d : ''; };
  function dueKind(t) {
    t = String(t || '');
    return /(세금|비과세|양도|보유|거주|장기보유|중과|종부세|재산세|취득세|신고)/.test(t) ? 'tax' : /(전세|만기|갱신|재계약|보증금)/.test(t) ? 'jeonse' : /잔금/.test(t) ? 'balance'
      : /계약/.test(t) ? 'contract' : /(청약|당첨|발표)/.test(t) ? 'cy' : /(대출|금리)/.test(t) ? 'loan' : 'day';
  }
  const cleanLabel = t => txt(String(t || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' '), 30).trim();
  /** 카드 → 챙길 날 [{d, k, t}] (오늘 뒤 날짜만, 같은 날 하나, 최대 2개) */
  function dueFrom(card, today) {
    if (!card || typeof card !== 'object') return [];
    today = today || todayKST();
    /* w: 이 날짜에 붙는 주의(세법 개편 — 엔진 #166). 확정 전·공포 전이면 [챙겨 줘] 제안에 함께 보여 줘요 */
    const out = [], add = (d, t, w) => { if (d && d > today && !out.some(x => x.d === d) && out.length < 2) out.push(Object.assign({ d, k: dueKind(t), t: cleanLabel(t) || '챙길 날' }, w ? { w: txt(String(w), 140) } : {})); };
    (Array.isArray(card.due) ? card.due : []).forEach(x => x && add(isDate(x.d) ? x.d : '', x.t, x.w));
    (Array.isArray(card.nums) ? card.nums : []).forEach(n => n && /날|일$|만기|기한|잔금/.test(String(n.k || '')) && add(koIso(n.v) || (isDate(n.v) ? n.v : ''), n.k));
    // 머리글 날짜가 '오히려 세금이 늘어요' 날이면 챙길 날로 제안하지 않아요
    if (!out.length && KO_DATE.test(String(card.head || '')) && !/늘(어요| 수 있어요)/.test(String(card.head))) add(koIso(card.head), /(전세|만기)/.test(card.head) ? '전세 만기 준비' : /(세금|팔면)/.test(card.head) ? '세금이 줄어드는 날' : '챙길 날');
    return out;
  }
  /** 'YYYY-MM-DD' → '2031년 6월 4일(수)' */
  const dateKoY = iso => ISO.test(String(iso || '')) ? `${iso.slice(0, 4)}년 ${dateKo(iso)}` : '';
  /** 대화 줄에 넣는 비서 메시지 열쇠: 날마다 다시 나오는 종류(자료 없음·확인 중·오늘의 한 줄)는 날짜를 붙여 하루 한 번 */
  const msgKey = (m, today) => 'p:' + String(m && m.id || '') + (/^(fail|hold|today)$/.test(String(m && m.kind)) ? '@' + (today || todayKST()) : '');

  /** 인사 한 줄(이름 없이) */
  function greet(ms) { const h = new Date((ms == null ? Date.now() : ms) + 9 * 3600e3).getUTCHours(); return h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '오늘 하루도 수고 많으셨어요'; }

  const A = { KEYS, MAX_AREAS, MAX_APTS, MAX_PLANS, TOPICS, TOPIC_KEYS, KINDS, HOLD_TEXT, esc, store, cleanPrefs, hasPrefs, loadPrefs, savePrefs, addArea,
    cleanPlans, loadPlans, savePlans, addPlan, toggleTodo, delPlan, todayKST, dday, ddayLabel, dateKo, md, won, pct, qaMode, areaState, failText, windowText,
    todayLine, nationLine, watchNews, myWeek, djList, djSame, bandPy, morningAsks, officials, relate, hotRelate, hotNews, dealCards, dealRelate, dealNote, simCards, bandName, bandKey, followUps, brief, mineRank, pickNews, txKey, withOc, evId, digest, asksOf, policyKind, policyStage, policyLinks, sigId, planView, plansView, actions, greet, shortSd, proactive, opener, pushText, pushPick, PLAN_LINK, PLAN_DAYS, dueFrom, dueKind, dateKoY, msgKey, sdTag, hotShort, numDedup, offTopic, RE_OFF, titleShort, bunInfo, bunCompare, bigOf };
  root.JDJ_ASSIST = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
