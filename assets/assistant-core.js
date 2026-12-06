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
  const sameApt = (t, p) => t && t.a === p.apt && t.b === p.band && (!p.dong || !t.d || t.d === p.dong);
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
        sub: t.pre != null && t.pre !== '' ? `갱신 전 ${won(t.pre)}` : ''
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
  const djId = d => [d.code, d.dong || '', d.apt, d.band || ''].join('|');
  /** 단지 상세 화면 주소(assets/assistant-tools.js danjiHref 와 같은 규칙 — 그 파일이 없을 때도 같은 모양) */
  const djHref = (d, band) => {
    const AT = root.JDJ_ATOOLS || (typeof require === 'function' ? (() => { try { return require('./assistant-tools.js'); } catch (e) { return null; } })() : null);
    if (AT && AT.danjiHref) return AT.danjiHref(d, band);
    if (!d || !/^\d{5}$/.test(String(d.code || '')) || !d.apt) return '';
    return 'mine/?d=' + encodeURIComponent([String(d.code), d.dong || '', d.jibun || '', d.apt].join('|')) + (band ? '&b=' + encodeURIComponent(band) : '') + '&from=asst';
  };
  const sameDj = (t, d) => t && t.a === d.apt && (!d.band || t.b === d.band) && (!d.dong || !t.d || t.d === d.dong);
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
  /* #132: 전국 발견 카드 — 검색한 지역과 무관하게 중요한 실제 거래·청약·기간별 변화 후보를 제공.
     이미 발송한 사건/분석은 msgKey로 재발송 방지. 현재 자료의 기준일과 실제 계약일을 구분. */
  function marketDiscovery(M, today, qa) {
    if (!M || M.date !== today || M.status !== 'ok' || qaMode(qa, today) === 'hold') return [];
    const out = [], K = M.kr || {}, mode = qaMode(qa, today);
    const bad = new Set(mode === 'sup' && Array.isArray(qa.areas_fail) ? qa.areas_fail.map(String) : []);
    const caveat = mode === 'sup' ? ' · 일부 지역 수집 지연, 확인 자료 기준' : '';
    const sample = v => Array.isArray(v) ? v : v && Array.isArray(v.sample) ? v.sample : [];
    const good = t => t && CODE.test(String(t.g || '')) && !bad.has(String(t.g)) && t.a && t.b && /^\d{8}$/.test(String(t.dt || '')) && isDate(String(t.dt).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')) && String(t.dt) <= today.replace(/-/g, '') && Number.isFinite(t.p) && t.p > 0 && !t.sus && !t.x && !t.thin;
    for (const k of ['hi','drop']) {
      const t = sample(K[k]).find(t => good(t) && (k === 'hi' ? Number.isFinite(t.pm) && t.pm > 0 && t.p > t.pm : Number.isFinite(t.m2) && t.m2 > 0 && t.p < t.m2 && Number.isFinite(t.dr) && t.dr <= -10));
      if (!t) continue;
      const high = k === 'hi', ref = high ? t.pm : t.m2;
      const label = [t.sd,t.gn,t.d,t.a,t.b].filter(Boolean).join(' '), change = (t.p / ref - 1) * 100;
      const basis = high ? '이전 최고가' : '최근 2년 최고가';
      out.push({ id: 'discover-' + k + '-' + sigId([t.g,t.d,t.a,t.b,t.dt,t.p,t.f,ref].join('|')), kind: 'insight', pri: 58,
        head: (high ? '전국 신고가 사례: ' : '전국 고점 대비 낮은 거래: ') + t.a,
        body: label + ' ' + won(t.p) + ' 거래(' + String(t.dt).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') + ' 계약' + (t.f != null ? ', ' + t.f + '층' : '') + ')가 공개됐어요. ' + basis + ' ' + won(ref) + ' 대비 ' + pct(change) + '예요.',
        at: '국토교통부 실거래 공개 자료 · ' + dateKo(today) + ' 확인' + caveat, nums: [],
        tip: '한 건의 거래가 단지 전체 상승·하락을 뜻하지 않아요. 같은 면적·층의 다른 거래, 거래량과 계약 취소 여부를 함께 확인하세요.',
        links: [{ t: '해당 지역 실거래 보기', href: 'brief/?d=' + t.g }], ask: [['~' + [t.sd,t.gn,t.d,t.a,t.b].filter(Boolean).join(' ') + ' 최근 실거래와 가격 추이 비교해줘', '이 단지의 가격 흐름 확인']] });
    }
    // 장기 분석은 실제 제공된 기간·거래 표본을 그대로 보여 주고, 예측이나 당일 신규 거래로 표현하지 않는다.
    const rise = (Array.isArray(M.rise) ? M.rise : []).filter(t => t && CODE.test(String(t.g || '')) && !bad.has(String(t.g)) && t.a && t.b && Array.isArray(t.w) && t.w.length >= 3 && t.w.slice(-2).every(w => Array.isArray(w) && typeof w[0] === 'string' && Number.isFinite(w[1]) && w[1] > 0 && Number.isInteger(w[2]) && w[2] >= 3) && Number.isFinite(t.chg) && t.chg > 0).sort((a,b) => Math.min(b.w[b.w.length-2][2],b.w[b.w.length-1][2])-Math.min(a.w[a.w.length-2][2],a.w[a.w.length-1][2]) || b.chg-a.chg)[0];
    if (rise) {
      const a = rise.w[rise.w.length-2], b = rise.w[rise.w.length-1], change = (b[1]/a[1]-1)*100;
      if (Math.abs(change-rise.chg) < 0.2) out.push({ id: 'discover-rise-' + sigId([rise.g,rise.d,rise.a,rise.b,today.slice(0,4),a.join(':'),b.join(':')].join('|')), kind:'insight', pri:43,
        head: '가격 회복 후보: ' + [rise.sd,rise.a].filter(Boolean).join(' '),
        body: rise.b + ' 실거래 중간값이 ' + a[0] + ' ' + won(a[1]) + '(' + a[2] + '건)에서 ' + b[0] + ' ' + won(b[1]) + '(' + b[2] + '건)으로 ' + pct(change) + ' 변했어요.',
        at: '국토교통부 실거래 · ' + dateKo(today) + ' 확인 · 비교 기간 ' + a[0] + ' / ' + b[0] + caveat, nums: [],
        tip: '현재 기간은 아직 끝나지 않았을 수 있고 신고가 늦게 들어올 수 있어요. 표본·층·거래 구성 차이를 확인해야 하며 앞으로의 상승을 뜻하지 않아요.',
        links:[{t:'지역 거래·가격 분석',href:'brief/?d='+rise.g}],ask:[['~'+[rise.sd,rise.d,rise.a,rise.b].filter(Boolean).join(' ')+' 최근 실거래가와 거래량 분석해줘','가격 변화와 거래량 확인']] });
    }
    const cy = M.cy;
    if (cy && isDate(cy.from) && isDate(cy.to) && cy.from <= today && today <= cy.to && Number.isInteger(cy.n) && cy.n > 0 && Number.isInteger(cy.hh) && cy.hh > 0) {
      const rows = (Array.isArray(cy.rows) ? cy.rows : []).filter(x => x && x.n && x.sd && Array.isArray(x.rc) && /^\d{8}$/.test(String(x.rc[0]||'')) && /^\d{8}$/.test(String(x.rc[1]||x.rc[0]||'')) && String(x.rc[1]||x.rc[0]) >= today.replace(/-/g,''));
      const x = rows[0];
      out.push({ id:'discover-cy-'+sigId([cy.from,cy.to,cy.n,cy.hh].join('|')),kind:'insight',pri:42,head:'이번 주 전국 청약 일정',
        body: '전국 ' + cy.n + '곳, 공급 ' + cy.hh.toLocaleString('ko-KR') + '세대의 접수 일정이 있어요.' + (x ? ' 예를 들어 '+x.sd+' '+x.n+'의 접수 일정은 '+ymd8(x.rc[0])+'~'+ymd8(x.rc[1]||x.rc[0])+'예요.' : ''),
        at:'청약홈 · '+cy.from+'~'+cy.to+' 접수 일정(공급 합계)',nums:[],tip:'공급 세대 수는 개인이 신청 가능한 물량과 다를 수 있어요. 모집공고에서 자격과 필요 자금을 확인하세요.',
        links:[{t:'전국 청약 일정 보기',href:'cy/'}],ask:[['~이번 주 청약 일정과 내 조건에 맞는 분양 알려줘','내 조건에 맞는 청약 찾기']] });
    }
    return out.sort((a,b)=>b.pri-a.pri);
  }
  function proactive(ctx) {
    ctx = ctx || {};
    const today = ctx.today || todayKST(), out = [], briefs = ctx.briefs || {}, mem = ctx.mem || {}, prefs = cleanPrefs(ctx.prefs);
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
      const trades = (S.trades || []).filter(t => sameDj(t, d));
      const ownish = rel === 'own';
      /* 이 단지 상세 화면으로 바로(engine #176) — 메뉴 첫 화면이 아니라 그 단지 */
      const dh = djHref(d, d.band);
      const links = ownish ? [{ t: '내 집 시세 다시 보기', href: dh || 'mine/' }, { t: '갈아타기 계산', href: 'switch/' }] : [{ t: `${d.apt} 단지 정보 보기`, href: dh || 'mine/' }, { t: '관심 단지 한눈에', href: 'my/watch/' }, { t: '대출 한도 계산', href: 'loan/' }];
      if (trades.length) {
        const hi = trades.find(t => t.hi), t0 = hi || trades[0];
        const nums = [{ k: '거래가', v: won(t0.p) }, { k: '계약일', v: ymd8(t0.dt) + (t0.f != null ? ` · ${t0.f}층` : '') }];
        let body = `${REL[rel]}인 ${lab}에 ${windowText(S.win && S.win.t).replace(' 새로 올라온', '')} 새 매매 ${trades.length}건이 올라왔어요.`;
        if (hi && hi.pm) { body += ` 가장 높은 ${won(hi.p)}은 이전 최고 ${won(hi.pm)}보다 ${won0(hi.p - hi.pm)} 높은 신고가예요.`; nums.push({ k: '이전 최고', v: won(hi.pm) }); }
        else if (t0.m2 && t0.dr != null) body += ` 최근 2년 최고 ${won(t0.m2)}보다 ${pct(t0.dr)}인 값이에요.`;
        const tip = ownish ? '내 집 시세가 바뀌었을 수 있어요. 내 집 시세에서 다시 확인하고, 갈아타기를 생각 중이면 갈아타기 계산을 해 보세요.'
          : '거래 한두 건으로 흐름을 판단하긴 일러요. 같은 평형 최근 거래와 나란히 보고, 내 대출 한도로 닿는 값인지 계산해 보세요.';
        const pri = hi ? (rel === 'own' ? 95 : rel === 'watch' ? 90 : 75) : (rel === 'own' ? 80 : rel === 'watch' ? 70 : 50);
        /* 열쇠 = 그 거래(계약일·금액·층) — 같은 거래가 다음 날 자료에 다시 실려도 새 알림이 아니에요(engine #168) */
        out.push({ id: 'tr-' + id + '-' + sigId(trades.map(t => [t.dt, t.p, t.f == null ? '' : t.f].join(':')).join(',')), kind: hi ? 'hi' : 'trade', pri, head: hi ? `${lab} 신고가 ${won(hi.p)}` : `${lab}에 새 거래가 있어요`, body, nums, at, tip, links, ask: [['~' + d.apt, `${d.apt} 시세 더 보기`]] });
      }
      const rents = (S.rents || []).filter(t => sameDj(t, d) && t.pre > 0 && t.dep > 0 && !t.mo);
      if (rents.length) {
        const r = rents[0], ch = (r.dep - r.pre) / r.pre * 100;
        out.push({ id: 'rt-' + id + '-' + sigId([r.dt, r.dep, r.pre].join(':')), kind: 'rent', pri: rel === 'search' || rel === 'cmp' ? 45 : 65, head: `${lab} 전세 ${ch >= 0 ? '갱신 계약이 올랐어요' : '갱신 계약이 내렸어요'}`,
          body: `${ymd8(r.dt)} 계약 전세가 ${won(r.dep)}이에요. 갱신 전 ${won(r.pre)}보다 ${(ch > 0 ? '+' : ch < 0 ? '−' : '') + Math.abs(Math.round(ch * 10) / 10)}%예요.`,
          nums: [{ k: '이번 전세', v: won(r.dep) }, { k: '갱신 전', v: won(r.pre) }], at, tip: '전세를 구하거나 내놓을 계획이면 보증금이 집값에 비해 안전한 수준인지 먼저 계산해 보세요.',
          links: [{ t: `${d.apt} 단지 정보 보기`, href: djHref(d, d.band) || 'mine/' }, { t: '전세 안전 확인', href: 'jeonse/safety/' }, { t: '전세 만기 체크리스트', href: 'jeonse/checklist/' }], ask: [] });
      }
    });
    /* ⑤ 비교했던 두 단지 가격 차 변화 — 새 거래 1건 기준(흐름 판단은 이르다고 밝힘), 차이 변화 500만 원 이상만 */
    (mem.cmps || []).forEach((c, ci) => {
      const ds = (c.ds || []).filter(d => d.p > 0); if (ds.length < 2) return;
      for (let i = 0; i < ds.length; i++) {
        const a = ds[i], S = briefs[a.code]; if (!S || areaState(S, ctx.qa, ctx.M).st !== 'ok' && areaState(S, ctx.qa, ctx.M).st !== 'part') continue;
        const t = (S.trades || []).find(x => sameDj(x, a)); if (!t) continue;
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
      out.push({ id: 'off-' + o.kind + '-' + sigId(o.sig || [o.t, o.at, o.url].join('|')), kind: o.kind, pk: o.pk, why, pri: P + pAdj - i * 0.01, head: o.kind === 'cy' ? '관심 지역에 ' + o.t : o.kind === 'rate' ? '대출 금리 소식' : o.t, body, nums: [], at: `${o.at} · ${o.src}`, tip,
        links: links.concat(o.url ? [{ t: '원문 보기', href: o.url, ext: 1 }] : []), ask });
    });
    const discoveries = marketDiscovery(ctx.M, today, ctx.qa);
    out.push(...discoveries); // 관심 지역 거래가 있어도 전국 발견 정보를 경쟁 후보에 포함
    /* #132 12/7 — 관심 지역의 일일 새 거래가 없어도 유용한 사실을 먼저 찾는다.
       기존 관측 기간과 신규 공개일을 구별하고, 같은 기간/내용의 참고 분석은 새 뉴스로 반복하지 않는다. */
    const area = areas[0], S = area && briefs[area.g];
    const L = area && todayLine(S && S.date === today ? S : null, { qa: ctx.qa, M: ctx.M, name: area.n });
    const N = nationLine(ctx.M, today);
    const nPositive = N && Number(ctx.M.kr.n) > 0;
    if (L && L.state === 'ok') {
      out.push({ id: 'today-' + area.g, kind: 'today', pri: 18, head: area.n + ' 오늘의 한 줄', body: L.label + ' ' + L.num + '. ' + L.sub,
        nums: [{ k: L.label, v: L.num }], at: L.basis + (L.sup ? ' · ' + L.sup : ''), tip: '같은 평형의 최근 거래와 가격 흐름을 함께 확인해 보세요.',
        links: [{ t: '지역 시세·거래 보기', href: 'brief/?d=' + area.g }], ask: [] });
    } else {
      if (L && L.state === 'fail' && !out.some(m => m.kind === 'fail' && m.id === 'fail-' + area.g))
        out.push({ id: 'today-' + area.g, kind: 'fail', pri: 20, head: area.n + ' 자료 확인 중', body: L.text, at: L.basis || '', nums: [], tip: '', links: [], ask: [] });
      // 지역 0건은 자료 전체가 완전하다고 확인된 경우에만 맥락으로 한 번 언급한다.
      const localZero = L && L.state === 'zero' && areaState(S, ctx.qa, ctx.M).st === 'ok' && Number(S.ntr) === 0;
      if (nPositive && (!discoveries.length || Number(ctx.M.kr.n) > 1)) {
        const lead = localZero && !discoveries.length ? area.n + '에 새로 공개된 매매 신고는 0건이에요. 대신 전체 시장을 살펴봤어요. ' : '';
        out.push({ id: 'today-kr', kind: 'today', pri: 18, head: area ? '관심 지역 밖의 오늘 시장 변화' : '오늘의 전국 시장 한 줄', body: lead + N.body, nums: N.nums, at: N.at + (qaMode(ctx.qa, today) === 'sup' ? ' · 일부 지역 수집 지연, 확인 자료 기준' : ''),
          tip: '지역별 새 거래와 신고가를 비교해 보세요.', links: [{ t: '오늘 브리핑 보기', href: 'brief/' }], ask: area ? [] : [['#setup', '관심 지역 고르기']] });
      }
      // 새 매매가 적은 날은 이미 수집한 기간 분석을 활용. 이전 자료는 '오늘 새 거래'로 부르지 않는다.
      if (L && L.state === 'zero' && S && L.why && L.whyAt && !L.sup && areaState(S, ctx.qa, ctx.M).st === 'ok' && (S.temp && S.temp.why && S.temp.t ? /^\d{6}$/.test(String(S.temp.lm || '')) && isDate(S.temp.asof) && S.temp.asof <= today : isDate(S.ref) && S.ref <= today)) {
        const id = 'insight-' + area.g + '-' + sigId([L.whyAt, L.why].join('|'));
        out.push({ id, kind: 'insight', pri: 19, head: area.n + ' 시장 흐름 점검', body: L.why, nums: [], at: L.whyAt,
          tip: '최근 한 건보다 기간별 거래량과 가격 흐름을 함께 살펴보세요.', links: [{ t: '지역별 가격·거래량 분석', href: 'brief/?d=' + area.g }], ask: [] });
      }
      // 주간 자료의 날짜와 잠정 여부를 반드시 표시. 동일 기간·내용의 안내는 한 번만.
      if (area && !nPositive && L && L.state === 'zero' && areaState(S, ctx.qa, ctx.M).st === 'ok' && !L.sup) {
        const W = (ctx.wks || {})[area.g];
        if (W && W.status !== 'fail' && W.status !== 'missing' && W.from && W.to && W.lines && typeof W.lines[0] === 'string' && W.lines[0].trim() && /^\d{4}-\d{2}-\d{2}$/.test(W.from) && /^\d{4}-\d{2}-\d{2}$/.test(W.to) && isDate(W.from) && isDate(W.to) && W.from <= W.to && W.to <= today) {
          out.push({ id: 'week-' + area.g + '-' + sigId([W.from, W.to, W.lines[0]].join('|')), kind: 'insight', pri: 17, head: area.n + ' 주간 실거래 동향', body: W.lines[0], nums: [],
            at: W.from + '~' + W.to + ' 계약 기준 · 국토교통부 실거래 공개 자료로 집계' + (W.status === 'prov' ? ' · 잠정(추후 신고로 바뀔 수 있어요)' : ''), tip: '이번 주에는 같은 평형의 거래를 이어서 확인해 보세요.', links: [{ t: '지역 브리핑 보기', href: 'brief/?d=' + area.g }], ask: [] });
        }
      }
    }
    return out.sort((a, b) => b.pri - a.pri);
  }
  /** 첫인사: 오늘 챙길 것이 몇 개인지 */
  function opener(msgs, ms) {
    const n = Math.min(3, (msgs || []).length);
    return n ? `${greet(ms)}. 오늘 챙겨 드릴 것이 ${n}가지 있어요.` : '';
  }
  /** 알림으로 보낼 것 고르기(engine #168): 이미 대화 줄에 보낸 소식(seen — 화면 기록)·이미 알림으로 보낸 소식(sent)은 빼고 pushText.
      새 소식이 없으면 { none: true } — 같은 소식을 다시 알리지 않고 '새로 바뀐 소식은 없어요'. today 는 msgKey 날짜 */
  function pushPick(msgs, seen, sent, today) {
    const S = new Set([].concat(seen || [], sent || []));
    const fresh = (msgs || []).filter(m => m && !S.has(msgKey(m, today)));
    if (!fresh.length) return { title: '내 비서', body: (msgs || []).length ? '새로 바뀐 소식은 없어요. 관심 단지·일정은 계속 챙기고 있어요.' : '오늘 소식을 정리했어요. 눌러서 확인해 보세요.', m: null, none: (msgs || []).length > 0 };
    return pushText(fresh);
  }
  /** 알림(푸시) 한 줄 — 서비스 워커가 기기 안에서 만듦. 숫자는 메시지 머리 그대로, 차단이면 숫자 없이 */
  function pushText(msgs) {
    const m = (msgs || [])[0];
    if (!m) return { title: '내 비서', body: '오늘 소식을 정리했어요. 눌러서 확인해 보세요.', m: null };
    if (m.kind === 'hold') return { title: '내 비서', body: '오늘 자료를 확인하고 있어요. 확인이 끝나면 화면에서 보여 드릴게요.', m };
    const more = msgs.length > 1 ? ` 외 ${Math.min(3, msgs.length) - 1}가지` : '';
    return { title: '내 비서', body: (m.head + more).slice(0, 110), m };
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
    todayLine, nationLine, marketDiscovery, watchNews, officials, relate, policyKind, policyStage, policyLinks, sigId, planView, plansView, actions, greet, shortSd, proactive, opener, pushText, pushPick, PLAN_LINK, PLAN_DAYS, dueFrom, dueKind, dateKoY, msgKey };
  root.JDJ_ASSIST = A;
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
