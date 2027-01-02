/* 집예보 '고민 해결 길잡이' 화면 — 첫 화면 맨 위 입력창(mountTop)과 길잡이 화면 solve/(mountFlow).
   - 켜짐: assets/config.js GUIDE_ENABLED === true, 또는 대표 미리 보기(주소 끝 ?preview=guide 로 한 번 열면 이 기기에서만 · ?preview=off 로 끔).
     꺼져 있으면 어떤 칸·버튼도 만들지 않아요(첫 화면은 예전 '단지 이름으로 물어보기' 그대로).
   - 계산·분류는 assets/guide-core.js, 고민 목록·질문·출처는 assets/guide/scenarios.json, 낱말 사전은 assets/guide/lexicon.json(코드 수정 없이 늘림).
   - 기억: 이미 넣어 둔 값(내 집 마련 계산 jdj_fin · 지역 jdj_region · 달력 jdj_cal · 청약 jdj_cy · 내 집 jdj_myhome · 길잡이 jdj_guide)은 다시 묻지 않아요.
     진행 상태·금액은 이 기기(localStorage jdj_guide)에만 저장해요.
   - 서버로 보내는 것: 고민 종류를 못 알아들은 문장만 — 화면에서 개인정보를 가리고(guide-core mask) 서버에서 한 번 더 가려 익명 집계(gdMiss). 금액·답은 보내지 않아요.
   - AI 상담(대화창만): assets/config.js AI_ENABLED === true(서버 tools/agent-backend.gs AI_ENABLED 도 함께), 또는 운영자 미리 보기(?preview=ai — 서버가 운영자 카카오 계정만 받아요).
     규칙이 못 알아들었거나 애매할 때만 서버 guideAI 를 불러 '어느 고민인지·문장 속 값·되물을 질문'만 받아요. 숫자는 늘 이 화면의 계산 엔진 결과예요.
     보내는 것: 가린 문장(guide-core aiMask)·최근 대화 몇 줄·지금 고민·이미 아는 칸 이름(값은 안 보냄)·익명 기기 번호. 실패·한도·9초 넘으면 규칙 방식 그대로.
   window.JDJ_GUIDE = { on, load, mountTop, mountFlow } */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const BASE = JB.SITE, DATA = JB.DATA + 'data/', PV = 'jdj_guide_preview', KEY = 'jdj_guide', IN = 'jdj_guide_in';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const jget = k => { try { return JSON.parse(ls.get(k) || 'null'); } catch (e) { return null; } };
  const PVAI = 'jdj_guide_ai', DEVK = 'jdj_gd_dev', AIOFF = 'jdj_gd_ai_off';
  (function () { try { const q = new URLSearchParams(location.search).get('preview'); if (q === 'guide') ls.set(PV, '1'); else if (q === 'ai') { ls.set(PV, '1'); ls.set(PVAI, '1'); ls.del(AIOFF); } else if (q === 'off') { ls.del(PV); ls.del(PVAI); } } catch (e) {} })();
  function on() { return !!(root.JDJ_SITE && root.JDJ_SITE.GUIDE_ENABLED === true) || ls.get(PV) === '1'; }
  const preview = () => !(root.JDJ_SITE && root.JDJ_SITE.GUIDE_ENABLED === true) && ls.get(PV) === '1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = () => root.JDJ_GUIDE_CORE;
  const todayKst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const site = () => ((root.JDJ_SITE || {}).SITE_NAME || '').trim() || '집예보';
  let OUTAGE_SAID = 0;   // AI 장애 안내는 이 화면에서 한 번만
  const stat = (n, p) => { try { if (root.jdjStat) root.jdjStat('feature_use', Object.assign({ feature: n }, p || {})); } catch (e) {} };

  /* ---------- 자료 ---------- */
  const cache = {};
  const getJ = (k, url) => cache[k] || (cache[k] = fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Object.assign(new Error(url), { status: r.status }); return r.json(); }).catch(e => { delete cache[k]; throw e; }));
  /* 단지 하나의 전월세: 구 파일(최대 3MB) 대신 단지 조각 rent/q/{구}/{(동|이름) 해시 % 8}.json 먼저(엔진 rent_site.py q_bucket·asst-card.js rentQ 와 같은 식 — 2026-12-09 속도).
     조각이 아직 없거나 실패하면 구 파일, 구 파일을 이미 받았으면 그대로 — 고른 단지 행은 어느 쪽이든 같음 */
  let RQ_OFF = false;
  /* 시·군·구 시세 파일 + 이번 달 신고분(대표값이 내 집·지도와 같게 — rep-core withRec) */
  const priceOf = g => { const p = getJ('pg' + g, DATA + 'price/' + g + '.json'), R = root.JDJ_REP; return R && R.withRec ? R.withRec(g, p, f => getJ('pr' + g, DATA + f)) : p; };
  const rentFull = c => getJ('rent' + c, DATA + 'rent/' + c + '.json');
  function rentDj(code, dong, apt) {
    if (RQ_OFF || !dong || !apt || cache['rent' + code]) return rentFull(code);
    let h = 0; for (const ch of `${dong}|${apt}`) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
    const p = `rent/q/${code}/${h % 8}.json`;
    return getJ('rq' + p, DATA + p).then(j => { if (!j || !Array.isArray(j.units)) throw new Error('rq'); return j; }).catch(() => { RQ_OFF = true; return rentFull(code); });
  }
  function load() {
    return Promise.all([getJ('sc', BASE + 'assets/guide/scenarios.json?v=28'), getJ('lex', BASE + 'assets/guide/lexicon.json?v=3')])
      .then(([sc, lex]) => Object.assign({}, sc, { lex }));
  }
  const ix = () => getJ('ix', DATA + 'index.json');
  function ctxOf(IX) {
    if (!IX) return { sgg: [], sido: [] };
    const sd = n => (IX.sido || []).find(s => s.name === n) || {};
    return { sgg: Object.keys(IX.sgg || {}).map(c => ({ code: c, name: IX.sgg[c].name, sido: IX.sgg[c].sido, short: sd(IX.sgg[c].sido).short })), sido: (IX.sido || []).map(s => ({ name: s.name, short: s.short, id: s.id })) };
  }
  /** 같은 이름 단지 후보 → 문장 속 동·구·시로 좁힘(assets/asst-lead.js narrow). IX 를 아직 못 받았으면 동 이름으로만 */
  let IXC = null;
  function narrowC(cands, text) {
    const AL = root.JDJ_ALEAD; if (!AL || !(cands || []).length) return cands || [];
    if (!IXC) ix().then(j => { IXC = j; }).catch(() => {});
    const L = AL.narrow(cands, text, c => (regionOf(IXC, c) || {}).name || '', c => (regionOf(IXC, c) || {}).sido || '');
    /* 말한 지역 밖 후보는 내지 않음(대표 12/12 08:03 P0 — '대구에서 …'에 증평·전주 단지 단추) */
    const RK = root.JDJ_ARANK, rg = RK && IXC ? RK.regionOf(text, IXC) : null;
    if (!rg || rg.kind === 'amb') return L;
    const inR = c => rg.kind === 'sgg' ? rg.codes.indexOf(String(c.code)) >= 0 : (((IXC.sgg || {})[c.code] || {}).sido === rg.name);
    return L.filter(inR);
  }
  /** 단지 이름 찾기 + 못 찾으면 다른 표기(브랜드 줄임말·레미안·시공사 붙인 이름 — asst-lead variants)로 한 번 더 */
  async function askV(n) {
    const AK = root.JDJ_ASK; if (!AK) return null;
    const r = await AK.ask(n).catch(() => null);
    if (r && r.segs && r.segs.some(x => x.pick || (x.cands || []).length)) return r;
    for (const v of (root.JDJ_ALEAD ? root.JDJ_ALEAD.variants(n) : [])) { const r2 = await AK.ask(v).catch(() => null); if (r2 && r2.segs && r2.segs.some(x => x.pick)) return r2; }
    return r;
  }
  function regionOf(IX, code) {
    const g = IX && IX.sgg && IX.sgg[code]; if (!g) return null;
    const s = (IX.sido || []).find(x => x.name === g.sido) || {};
    return { code, name: g.name, sido: g.sido, short: s.short || '', sd: s.id || '' };
  }

  /* ---------- 기억(이미 아는 값) ---------- */
  function memory(IX) {
    const m = {}, from = {};
    const put = (k, v, f) => { if (v != null && v !== '' && m[k] == null) { m[k] = v; from[k] = f; } };
    const g = jget(KEY) || {}, gm = g.mem || {};
    Object.keys(gm).forEach(k => put(k, k === 'region' && gm.region && gm.region.code ? regionOf(IX, gm.region.code) : gm[k], '길잡이에 넣은 값'));
    const fin = jget('jdj_fin');
    if (fin) { put('cash', +fin.c > 0 ? +fin.c : null, '내 집 마련 계산'); put('income', +fin.i > 0 ? +fin.i : null, '내 집 마련 계산'); put('debt', fin.d != null && fin.d !== '' ? +fin.d || 0 : null, '내 집 마련 계산'); }
    const rg = jget('jdj_region');
    if (rg && rg.sgg && IX) { const code = Object.keys(IX.sgg).find(c => IX.sgg[c].sido === rg.sido && IX.sgg[c].name === rg.sgg); if (code) put('region', regionOf(IX, code), '고른 지역'); }
    if (rg && rg.sido && rg.sido !== '지역 상관없음') put('csido', rg.sido, '고른 지역');
    const cal = jget('jdj_cal');
    if (cal && cal.h) {
      const hs = Object.keys(cal.h).map(k => cal.h[k]);
      const own = hs.find(h => h.t === 'own' && h.acq), ten = hs.find(h => (h.t === 'jeonse' || h.t === 'wolse') && h.ce);
      if (own) { put('acq', own.acq, '내 부동산 달력'); if (own.rs) put('rs', own.rs, '내 부동산 달력'); if (own.adj) put('adj', own.adj, '내 부동산 달력'); if (own.t2 && own.t2.d) put('newd', own.t2.d, '내 부동산 달력'); }
      if (ten) put('end', ten.ce, '내 부동산 달력');
    }
    const cy = jget('jdj_cy');
    if (cy) { if (cy.birth) put('birth', cy.birth, '청약 가점 계산'); if (typeof cy.married === 'boolean') put('married', cy.married ? 'y' : 'n', '청약 가점 계산'); if (typeof cy.own === 'boolean') put('homeown', cy.own ? 'y' : 'n', '청약 가점 계산'); if (cy.deps != null && cy.deps !== '') put('deps', +cy.deps || 0, '청약 가점 계산'); if (cy.accDate) put('accd', cy.accDate, '청약 가점 계산'); }
    try {
      const M = root.JDJ_MINE, homes = M ? M.parseStore(ls.get(M.STORE_KEY)) : [];
      if (homes && homes[0] && homes[0].apt) put('danji', { sd: homes[0].sd, code: homes[0].code, dong: homes[0].dong, jibun: homes[0].jibun || '', apt: homes[0].apt, band: homes[0].band || '' }, '내 집 시세');
    } catch (e) {}
    return { m, from };
  }
  const MEM_KEEP = ['cash', 'income', 'debt', 'region', 'lrate', 'csido', 'birth', 'married', 'homeown', 'deps', 'accd', 'own'];
  function saveProgress(S) {
    const g = jget(KEY) || {};
    g.mem = g.mem || {};
    MEM_KEEP.forEach(k => { if (S.a[k] != null && S.a[k] !== '') g.mem[k] = k === 'region' ? { code: S.a.region.code } : S.a[k]; });
    g.cur = { s: S.sc.id, a: strip(S.a), si: S.si, t: Date.now(), done: !!S.done };
    ls.set(KEY, JSON.stringify(g));
  }
  const strip = a => { const o = {}; Object.keys(a).forEach(k => { if (k !== 'facts') o[k] = a[k]; }); return o; };
  function resumeInfo(D) {
    const g = jget(KEY); const c = g && g.cur; if (!c || c.done || !c.s || Date.now() - (c.t || 0) > 30 * 864e5) return null;
    const sc = D.sc.find(s => s.id === c.s); return sc ? { sc, cur: c } : null;
  }

  /* ---------- 못 알아들은 문장 ---------- */
  const SENT = new Set();
  const logOn = () => preview() || !!(root.JDJ_SITE && root.JDJ_SITE.GUIDE_LOG === true);
  function logMiss(text, where) {
    if (!logOn()) return;   // 서버 기록은 개인정보처리방침 보강(웹 #13·서버 v81) 뒤 config GUIDE_LOG 를 켤 때부터(미리 보기는 그대로)
    const k = C().mask(text); if (!k || SENT.has(k)) return;
    SENT.add(k);
    const api = (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || ''; if (!api) return;
    try { fetch(api, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'gdMiss', k, g: String(where || '').replace(/[^\w]/g, '').slice(0, 12), pv: preview() ? 1 : 0 }) }).catch(() => {}); } catch (e) {}
  }

  /* ---------- AI 상담(대화창 해석기 — 서버 guideAI) ---------- */
  const aiApi = () => (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || '';
  const aiLive = () => !!(root.JDJ_SITE && root.JDJ_SITE.AI_ENABLED === true);
  /** AI 를 불러도 되는지: 켜짐(또는 운영자 미리 보기) + 서버 주소 + 오늘 한도로 멈추지 않음 */
  function aiOn() { return !!aiApi() && (aiLive() || ls.get(PVAI) === '1') && ls.get(AIOFF) !== todayKst(); }
  function devId() {
    let d = ls.get(DEVK); if (d && /^[a-z0-9]{12,40}$/.test(d)) return d;
    try { const b = new Uint8Array(12); root.crypto.getRandomValues(b); d = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { d = (Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/g, '').slice(0, 24).padEnd(12, '0'); }
    ls.set(DEVK, d); return d;
  }
  /** 서버에 한 번 묻기 → 해석 결과 r 또는 null(실패·한도·시간 초과 — 화면은 규칙 방식 그대로) */
  async function aiAsk(st, log, text, D) {
    if (!aiOn()) return null;
    const body = Object.assign({ action: 'guideAI', dev: devId() }, C().aiReq(st, log, text, D));
    if (!aiLive()) { try { const j = JSON.parse(ls.get('jdj_auth') || 'null'); if (j && /^[0-9a-f]{64}$/.test(String(j.s || ''))) body.s = j.s; } catch (e) {} }   // 미리 보기 동안만 운영자 확인용
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(() => { if (ctl) ctl.abort(); }, 9000);
    try {
      const res = await fetch(aiApi(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined });
      const j = await res.json();
      if (j && j.ok && j.r) { stat('guide_ai', { r: 'ok' }); return j.r; }
      if (j && /^(cap|user|off)$/.test(String(j.code || ''))) ls.set(AIOFF, todayKst());   // 오늘은 더 부르지 않음
      stat('guide_ai', { r: String((j && j.code) || 'err').slice(0, 12) });
      return null;
    } catch (e) { stat('guide_ai', { r: 'timeout' }); return null; } finally { clearTimeout(tm); }
  }
  const AI_OFF_MSG = '죄송해요, 길잡이는 집·부동산 고민(사기·팔기·전월세·청약·세금·대출·재개발·이사)만 도와드려요.';

  /* ---------- 모양 ---------- */
  const CSS = `
.gtop{margin:16px 20px 0;padding:20px 18px 18px;border-radius:22px;background:linear-gradient(160deg,#F2F6FF 0%,#FFFFFF 70%);border:1.5px solid #D4D1F5;box-shadow:0 4px 18px rgba(67,56,202,.08)}
.gtop .ey{display:inline-block;margin:0 0 6px;font-size:12.5px;font-weight:800;color:#4338CA;background:#EEEDFB;border-radius:999px;padding:3px 10px}
.gtop h2{margin:0;font-size:22px;font-weight:900;letter-spacing:-.5px;line-height:1.35;color:#191F28;word-break:keep-all}
.gtop p.s{margin:6px 0 0;font-size:14.5px;line-height:1.55;color:#4E5968;word-break:keep-all}
.gtop form{display:flex;gap:8px;margin-top:14px}
.gtop input{flex:1;min-width:0;font:inherit;font-size:16.5px;min-height:54px;padding:0 16px;border:2px solid #D4D1F5;border-radius:16px;background:#fff;color:#191F28}
.gtop input:focus{outline:0;border-color:#4338CA;box-shadow:0 0 0 3px rgba(67,56,202,.15)}
.gtop form button{flex:none;font:inherit;font-size:16px;font-weight:800;min-height:54px;padding:0 20px;border:0;border-radius:16px;background:#4338CA;color:#fff;cursor:pointer}
.gtop .msg{margin:10px 0 0;font-size:14.5px;line-height:1.55;color:#3E4754}.gtop .msg:empty{display:none}.gtop .msg.err{color:#C2410C;font-weight:700}
.gchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.gchips:empty{display:none}
.gchip{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:6px 14px;border:1.5px solid #D1D6DB;border-radius:999px;background:#fff;color:#3E4754;cursor:pointer;text-align:left;line-height:1.35;text-decoration:none;display:inline-flex;align-items:center}
.gchip:hover,.gchip.on{border-color:#4338CA;color:#3730A3;background:#F5F4FD}
.gsitq{margin:18px 0 8px;font-size:15.5px;font-weight:800;color:#191F28}
.gsits{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.gsits a{font:inherit;text-decoration:none;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:64px;padding:10px 12px;border:1.5px solid #E5E8EB;border-radius:14px;background:#fff;color:#191F28;cursor:pointer;text-align:left}
.gsits a b{font-size:15px;font-weight:800;line-height:1.3;word-break:keep-all}.gsits a small{font-size:12.5px;color:#4E5968;line-height:1.35;word-break:keep-all}
.gsits a:hover{border-color:#4338CA}
.glist{display:grid;gap:8px;margin-top:10px}.glist:empty{display:none}
.glist a{display:flex;align-items:center;gap:10px;min-height:56px;padding:10px 14px;border-radius:14px;background:#fff;border:1.5px solid #D4D1F5;color:#191F28;text-decoration:none}
.glist a:hover{border-color:#4338CA}.glist a b{display:block;font-size:15.5px;font-weight:800;line-height:1.4}.glist a small{display:block;font-size:13px;color:#4E5968;margin-top:1px}.glist a .go{margin-left:auto;color:#4338CA;font-weight:800;font-size:20px;flex:none}
.gres{display:flex;align-items:center;gap:10px;margin-top:12px;padding:12px 14px;border-radius:14px;background:#FFF8E6;border:1.5px solid #F2D98B;color:#191F28;text-decoration:none;min-height:52px}
.gres b{font-size:15px}.gres small{display:block;font-size:13px;color:#6B5A1E}.gres .go{margin-left:auto;font-weight:800;color:#8A6D17}
.gpri{margin-top:14px}.gpri>span{display:block;font-size:13.5px;font-weight:800;color:#4E5968;margin-bottom:2px}

.ginst{margin:12px 0 0;padding:16px 16px 14px;border-radius:18px;background:#fff;border:2px solid #4338CA;box-shadow:0 4px 16px rgba(67,56,202,.10)}
.ginst .gi-hd{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px}.ginst .bd{font-size:12px;font-weight:800;border-radius:999px;padding:3px 10px}.ginst .bd.ok{background:#4338CA;color:#fff}.ginst .bd.ex{background:#FBF5E3;color:#7A5C0F}
.ginst .tt{font-size:13px;font-weight:700;color:#4E5968}
.ginst h3{margin:0;font-size:18.5px;font-weight:900;line-height:1.45;letter-spacing:-.3px;word-break:keep-all;color:#191F28}
.ginst .exn{margin:6px 0 0;font-size:13px;line-height:1.5;color:#7A5C0F;background:#FBF8EF;border-radius:10px;padding:6px 10px}
.ginst .gnums{margin-top:10px}.ginst .giref{list-style:none;margin:10px 0 0;padding:10px 12px;border-radius:12px;background:#FBF8EF;font-size:13.5px;line-height:1.5}.ginst .giref small{color:#6B5A1E}.ginst .giref .nt{font-size:12px;color:#6B5A1E;margin-top:4px}
.ginst .gw1{margin:8px 0 0;font-size:13.5px;color:#3E4754;line-height:1.5}.ginst .gsr{margin:6px 0 0;font-size:12.5px;color:#6B7684}.ginst .gsr a{color:#4E5968}
.gbtn{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.gbtn a{display:inline-flex;align-items:center;min-height:46px;padding:0 14px;border-radius:12px;border:1.5px solid #D4D1F5;background:#fff;color:#3730A3;font-weight:800;font-size:14.5px;text-decoration:none}.gbtn a.p{background:#4338CA;border-color:#4338CA;color:#fff}
.gfb{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13.5px;color:#4E5968}.gfb button{font-size:18px;min-width:44px;min-height:44px;border:1.5px solid #E5E8EB;border-radius:12px;background:#fff;cursor:pointer}.gfb button:hover{border-color:#4338CA}
.gfeat{margin:12px 0 0;display:grid;gap:6px}.gfeat .ft{margin:0;font-size:14px;font-weight:800;color:#191F28}.gfeat a{display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 14px;border-radius:14px;border:1.5px solid #D4D1F5;background:#fff;color:#191F28;text-decoration:none}.gfeat a b{display:block;font-size:15px}.gfeat a small{display:block;font-size:13px;color:#4E5968}.gfeat a .go{margin-left:auto;color:#4338CA;font-weight:800;font-size:20px}
.gtw{margin:12px 0 0}.gtt{margin:0 0 4px;font-size:15px;font-weight:900}.gtn{margin:0 0 6px;font-size:12.5px;color:#6B7684;line-height:1.5}.gts{overflow-x:auto;-webkit-overflow-scrolling:touch}.gtbl2{min-width:560px;font-size:13.5px}.gtbl.gtbl2 tr:first-child td{font-weight:400;color:inherit}.gtbl2 a{color:#3730A3;font-weight:800}.gg{font-weight:800;white-space:nowrap}.gg.hi{color:#0F7B4F}.gg.mid{color:#B4540A}.gg.lo{color:#C2410C}
@media(max-width:600px){.gtbl2{min-width:0}.gtbl2 thead{display:none}.gtbl2,.gtbl2 tbody,.gtbl2 tr,.gtbl2 td{display:block;width:100%;box-sizing:border-box}.gtbl2 tr{border:1px solid #E5E8EB;border-radius:12px;padding:8px 12px;margin:0 0 8px}.gtbl.gtbl2 td{display:flex;justify-content:space-between;gap:10px;border:0;padding:3px 0;text-align:right}.gtbl2 td::before{content:attr(data-l);flex:none;color:#6B7684;font-size:12.5px;text-align:left}.gtbl.gtbl2 td:first-child{display:block;text-align:left;font-size:15px;font-weight:800;padding-bottom:4px}.gtbl2 td:first-child::before{content:none}}
.gdist{display:grid;gap:4px;margin:10px 0 0}.gdist div{display:grid;grid-template-columns:78px 1fr 64px;align-items:center;gap:8px;font-size:13.5px}.gdist i{display:block;height:10px;border-radius:99px;background:#D4D1F5;min-width:2px}.gdist div.on i{background:#4338CA}.gdist div.on span,.gdist div.on b{color:#3730A3;font-weight:800}.gdist b{text-align:right;font-variant-numeric:tabular-nums}
.gex{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}.gex li a,.gex li{display:flex;align-items:center;gap:10px}.gex li a{flex:1;min-height:52px;padding:8px 12px;border-radius:12px;border:1px solid #E5E8EB;color:#191F28;text-decoration:none}.gex li>span.nm{flex:1;padding:6px 12px}.gex b{display:block;font-size:15px}.gex small{display:block;font-size:12.5px;color:#4E5968}.gex .v{margin-left:auto;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}
.gnq{margin:12px 0 0;padding:12px;border-radius:14px;background:#F5F4FD;border:1.5px solid #D4D1F5}.gnq .t{margin:0 0 8px;font-size:15.5px;font-weight:900}.gnq .o{display:flex;flex-wrap:wrap;gap:6px}.gnq .o button,.gnq .sk{font:inherit;font-size:14px;font-weight:800;min-height:44px;padding:0 14px;border-radius:999px;border:1.5px solid #C9C6F2;background:#fff;color:#3730A3;cursor:pointer}.gnq .fr{display:inline-flex;gap:4px}.gnq .fr input{width:110px;font:inherit;min-height:44px;padding:0 10px;border:1.5px solid #C9C6F2;border-radius:12px}.gnq select{font:inherit;min-height:44px;border:1.5px solid #C9C6F2;border-radius:12px;padding:0 8px;background:#fff}.gnq .sk{margin-top:8px;border-color:transparent;background:none;color:#4E5968;text-decoration:underline}
.galts .al{font-size:13.5px;font-weight:700;color:#4E5968;align-self:center}
@media(max-width:560px){.gsits{grid-template-columns:repeat(2,minmax(0,1fr))}.gsits a{min-height:48px;justify-content:center}.gsits a small{display:none}.gsits a:last-child:nth-child(odd){grid-column:1/-1}.gpri .gchips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin-right:-14px;padding-right:14px}.gpri .gchip{flex:none;white-space:nowrap}.gtop{margin:12px 16px 0;padding:18px 14px 16px}.gtop h2{font-size:20px}.gtop form button{padding:0 16px}}
@media(min-width:1024px){.gtop{margin:20px 0 0}}

.gflow{max-width:640px;margin:0 auto;padding:8px 20px 24px}
.gflow .ghd{display:flex;align-items:center;gap:10px;margin:8px 0 4px}
.gflow .ghd .k{font-size:12.5px;font-weight:800;color:#4338CA;background:#EEEDFB;border-radius:999px;padding:3px 10px;white-space:nowrap}
.gflow h1{margin:6px 0 2px;font-size:24px;font-weight:900;letter-spacing:-.6px;line-height:1.35;word-break:keep-all}
.gflow .gsub{margin:0;font-size:14.5px;color:#4E5968;line-height:1.55}
.gprog{display:flex;align-items:center;gap:10px;margin:16px 0 10px}.gprog .bar{flex:1;height:8px;border-radius:99px;background:#EEF1F5;overflow:hidden}.gprog .bar i{display:block;height:100%;background:#4338CA;border-radius:99px;transition:width .25s}
.gprog b{font-size:14px;font-weight:800;color:#4338CA;white-space:nowrap;font-variant-numeric:tabular-nums}
.gq{margin:0 0 14px;padding:18px 16px;border-radius:18px;background:#fff;border:1.5px solid #E5E8EB}
.gq label.t,.gq .t{display:block;font-size:17.5px;font-weight:800;line-height:1.45;margin:0 0 4px;color:#191F28;word-break:keep-all}
.gq .h{margin:0 0 10px;font-size:13.5px;color:#4E5968;line-height:1.5}
.gq .mem{margin:8px 0 0;font-size:13px;color:#0F7B4F;font-weight:700}
.gq input[type=text],.gq input[type=date],.gq input[type=number],.gq select{font:inherit;font-size:17px;min-height:52px;width:100%;box-sizing:border-box;padding:0 14px;border:1.5px solid #D1D6DB;border-radius:14px;background:#fff;color:#191F28}
.gq input:focus,.gq select:focus{outline:0;border-color:#4338CA;box-shadow:0 0 0 3px rgba(67,56,202,.15)}
.gq .unit{display:flex;align-items:center;gap:8px}.gq .unit span{font-size:16px;font-weight:700;color:#4E5968;white-space:nowrap}
.gq .pre{margin:6px 0 0;font-size:14px;font-weight:800;color:#3730A3;min-height:20px}
.gq .opts{display:grid;gap:8px}.gq .opts.two{grid-template-columns:1fr 1fr}.gq .opts.three{grid-template-columns:1fr 1fr 1fr}
.gq .opts button{font:inherit;font-size:15.5px;font-weight:700;min-height:52px;padding:8px 14px;border:1.5px solid #D1D6DB;border-radius:14px;background:#fff;color:#3E4754;cursor:pointer;text-align:left;line-height:1.4}
.gq .opts button[aria-pressed="true"]{border-color:#4338CA;background:#F5F4FD;color:#3730A3}
.gq .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gq .dj{display:flex;gap:8px}.gq .dj button{flex:none;font:inherit;font-weight:800;min-height:52px;padding:0 16px;border:0;border-radius:14px;background:#191F28;color:#fff;cursor:pointer}
.gq .djc{display:grid;gap:6px;margin-top:8px}.gq .djc button{font:inherit;text-align:left;min-height:52px;padding:8px 14px;border:1.5px solid #D1D6DB;border-radius:12px;background:#fff;cursor:pointer}.gq .djc button small{display:block;font-size:13px;color:#4E5968}
.gq .djc button[aria-pressed="true"]{border-color:#4338CA;background:#F5F4FD}
.gq .hs{border:1px dashed #D4D1F5;border-radius:14px;padding:12px;margin:0 0 10px;display:grid;gap:8px}.gq .hs b{font-size:15px}.gq .hs .lb{font-size:13px;color:#4E5968;font-weight:700;margin-bottom:-4px}
.gq .add{font:inherit;font-weight:800;min-height:48px;border:1.5px dashed #4338CA;background:#fff;color:#4338CA;border-radius:12px;cursor:pointer;width:100%}
.gnav{display:flex;gap:8px;margin-top:6px}.gnav button{font:inherit;font-size:16.5px;font-weight:800;min-height:56px;border-radius:16px;cursor:pointer}
.gnav .nx{flex:1;border:0;background:#4338CA;color:#fff}.gnav .bk{flex:none;padding:0 18px;border:1.5px solid #D1D6DB;background:#fff;color:#3E4754}
.gerr{margin:8px 0 0;font-size:14.5px;font-weight:700;color:#C2410C}.gerr:empty{display:none}
.gcard{margin:14px 0 0;padding:20px 18px;border-radius:20px;background:#fff;border:2px solid #4338CA;box-shadow:0 6px 22px rgba(67,56,202,.10)}
.gcard .gk{margin:0 0 6px;font-size:12.5px;font-weight:800;color:#fff;background:#4338CA;display:inline-block;border-radius:999px;padding:3px 10px}
.gcard h2{margin:0;font-size:21px;font-weight:900;line-height:1.42;letter-spacing:-.4px;word-break:keep-all}
.gnums{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 0}
.gnums div{padding:12px 12px;border-radius:14px;background:#F5F4FD}.gnums small{display:block;font-size:13px;color:#4E5968;font-weight:700;line-height:1.4}.gnums b{display:block;font-size:18px;font-weight:900;margin:3px 0 2px;line-height:1.35;word-break:keep-all;font-variant-numeric:tabular-nums}.gnums span{display:block;font-size:12.5px;color:#4E5968;line-height:1.45}
.gtbl{width:100%;border-collapse:collapse;margin:14px 0 0;font-size:14px}.gtbl th,.gtbl td{text-align:left;padding:9px 6px;border-bottom:1px solid #EEF1F5;vertical-align:top;line-height:1.45}.gtbl th{font-size:13px;color:#4E5968}.gtbl tr:first-child td{font-weight:800;color:#3730A3}
.gref{margin:14px 0 0;padding:14px;border-radius:14px;background:#FBF8EF;border:1px solid #EFE2B8}.gref h3{margin:0 0 6px;font-size:14.5px;font-weight:900;color:#7A5C0F}.gref ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}.gref li{font-size:14px;line-height:1.5}.gref li b{font-weight:900}.gref li small{display:block;font-size:12.5px;color:#6B5A1E}.gref p{margin:8px 0 0;font-size:12.5px;color:#6B5A1E}
.ginfo{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:8px}.ginfo li{font-size:14px;line-height:1.55;padding:10px 12px;border-radius:12px;background:#F7F8FA}
.ginfo .bd{display:inline-block;font-size:11.5px;font-weight:800;border-radius:5px;padding:1px 6px;margin-right:6px;vertical-align:1px}.ginfo .bd.ok{background:#E6F6EE;color:#0F7B4F}.ginfo .bd.no{background:#FFF1E6;color:#B4540A}
.ginfo a{color:#3730A3;font-weight:700;white-space:nowrap}
.gwarn{margin:14px 0 0}.gwarn h3{margin:0 0 6px;font-size:15px;font-weight:900}.gwarn ul{margin:0;padding-left:20px}.gwarn li{font-size:14.5px;line-height:1.6;color:#3E4754;margin:2px 0}
.gnote{margin:12px 0 0;font-size:13px;color:#4E5968;line-height:1.55}.gnote button{font:inherit;font-size:13px;font-weight:800;color:#4338CA;background:none;border:0;padding:0 2px;cursor:pointer;min-height:32px}
.gsrc{margin:10px 0 0;font-size:13px;color:#4E5968}.gsrc summary{cursor:pointer;font-weight:800;min-height:40px;display:flex;align-items:center}.gsrc ul{margin:0;padding-left:18px}.gsrc li{margin:3px 0;line-height:1.5}.gsrc a{color:#3730A3}
.gsame{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0 0;min-height:52px;padding:10px 14px;border-radius:14px;border:1.5px solid var(--blue,#4338CA);background:#fff;color:var(--blue-d,#3730A3);text-decoration:none}.gsame b{font-size:15.5px;font-weight:800}.gsame small{display:block;font-size:13px;font-weight:500;color:var(--sub2,#4E5968);margin-top:2px}.gsame .go{flex:none;font-size:20px;font-weight:800}
.gn3{margin:18px 0 0}.gn3 h3{margin:0 0 8px;font-size:17px;font-weight:900}
.gn3 ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gn3 a{display:flex;align-items:center;gap:12px;min-height:62px;padding:12px 16px;border-radius:16px;border:1.5px solid #D4D1F5;background:#fff;color:#191F28;text-decoration:none}
.gn3 a:hover{border-color:#4338CA}.gn3 a.main{background:#4338CA;border-color:#4338CA;color:#fff}.gn3 a.main small{color:#E3EBFF}.gn3 a.main .ic{background:rgba(255,255,255,.2);color:#fff}
.gn3 a .ic{flex:none;width:34px;height:34px;border-radius:10px;background:#EEEDFB;color:#4338CA;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px}
.gn3 a b{display:block;font-size:15.5px;font-weight:800;line-height:1.4}.gn3 a small{display:block;font-size:13px;color:#4E5968;margin-top:1px}.gn3 a .go{margin-left:auto;font-size:20px;font-weight:800;flex:none}
.gdis{margin:18px 0 0;font-size:12.5px;color:#6B7684;line-height:1.55}
.galt{margin:10px 0 0;padding:14px;border-radius:14px;background:#F7F8FA}.galt b{display:block;font-size:15px;margin-bottom:6px}
@media(max-width:420px){.gnums{grid-template-columns:1fr}.gflow{padding:6px 16px 20px}.gflow h1{font-size:21px}.gcard{padding:18px 14px}.gcard h2{font-size:19px}.gq .row2{grid-template-columns:1fr}}
@media(min-width:900px){.gnums{grid-template-columns:repeat(3,1fr)}}`;
  function css() { if (document.getElementById('gdCss')) return; const s = document.createElement('style'); s.id = 'gdCss'; s.textContent = CSS; document.head.appendChild(s); }

  const solveUrl = (id, extra) => BASE + 'solve/?s=' + encodeURIComponent(id) + (extra || '');

  /* ---------- 미리 불러오기(첫 카드를 1초 안에) ---------- */
  const ENGINES = ['assets/reg-zones.js?v=3', 'assets/sale-status.js?v=1', 'assets/loan-rules.js?v=4', 'tax/tax-engine.js?v=5', 'tax/adjusted-areas.js?v=4', 'assets/loan-core.js?v=7', 'tax/exp-estimate.js?v=1', 'assets/hug-core.js?v=1', 'chungyak/cy-engine.js?v=8', 'assets/redev-core.js?v=4', 'assets/guide-redev.js?v=6', 'assets/guide-budget.js?v=4'];
  const ENG_OK = { 'assets/reg-zones.js?v=3': 'JDJ_REG', 'assets/sale-status.js?v=1': 'JDJ_SALE', 'assets/loan-rules.js?v=4': 'JDJ_LOAN_RULES', 'tax/tax-engine.js?v=5': 'JDJ_TAX', 'tax/adjusted-areas.js?v=4': 'JDJ_ADJ', 'assets/loan-core.js?v=7': 'JDJ_LOAN', 'tax/exp-estimate.js?v=1': 'JDJ_EXPEST', 'assets/hug-core.js?v=1': 'JDJ_HUG', 'chungyak/cy-engine.js?v=8': 'JDJ_CYE', 'assets/redev-core.js?v=4': 'JDJ_REDEV', 'assets/guide-redev.js?v=6': 'JDJ_GREDEV', 'assets/guide-budget.js?v=4': 'JDJ_GBUDGET' };
  /* 같은 파일은 한 번만 붙임(미리 받기와 실제 질문이 겹쳐도 두 번 받지 않음 — 2026-12-09 속도) */
  const SCR = {};
  function script(src) { return SCR[src] || (SCR[src] = new Promise(res => { const x = document.createElement('script'); x.src = BASE + src; x.onload = res; x.onerror = () => { delete SCR[src]; res(); }; document.head.appendChild(x); })); }
  /* 대화 질문 경로가 차례로 부르던 파일(주제 카드·시세·조건 검색·역·통계·거래량 — 질문마다 0.2~0.5초씩 차례로 기다리던 것)을 쉬는 동안 한꺼번에(서로 기대지 않는 파일만) */
  const CHAT_PRE = ['assets/asst-topics.js?v=30', 'assets/asst-market.js?v=20', 'assets/home-query.js?v=8', 'assets/station-near.js?v=2', 'assets/region-stats-core.js?v=2', 'assets/volume-core.js?v=7', 'assets/asst-volume.js?v=3', 'assets/asst-lead.js?v=1', 'assets/asst-concept.js?v=1', 'assets/join-nudge.js?v=1'];
  const CHAT_PRE_OK = { 'assets/asst-topics.js?v=30': 'JDJ_ATOPIC', 'assets/asst-market.js?v=20': 'JDJ_AMKT', 'assets/home-query.js?v=8': 'JDJ_HQ', 'assets/station-near.js?v=2': 'JDJ_STN', 'assets/region-stats-core.js?v=2': 'JDJ_RSTAT', 'assets/volume-core.js?v=7': 'JDJ_VOL', 'assets/asst-volume.js?v=3': 'JDJ_AVOL', 'assets/asst-lead.js?v=1': 'JDJ_ALEAD', 'assets/asst-concept.js?v=1': 'JDJ_ACONCEPT', 'assets/join-nudge.js?v=1': 'JDJ_JOIN' };
  let PRE = false, PRED = false;
  function chatPre() { if (PRE) return; PRE = true; CHAT_PRE.forEach(f => { if (!root[CHAT_PRE_OK[f]]) script(f); }); }
  /** 입력칸을 누르면(곧 질문) 단지 이름 찾기 자료(서울 단지 목록·두 글자 색인)와 법정동 사전을 미리 */
  function dataPre() { if (PRED) return; PRED = true; chatPre(); getJ('bjd', BASE + 'assets/bjd.json?v=1').catch(() => null); warm().then(() => { if (root.JDJ_ASK) root.JDJ_ASK.ask('헬리오시티').catch(() => null); }); }
  let WARM = null;
  /** 계산 엔진·고민 자료·지역 자료·청약 당첨 가점(기억한 시·도 또는 서울)·서울 단지 목록을 쉬는 동안 미리 */
  function warm() {
    if (WARM) return WARM;
    WARM = (async () => {
      for (const e of ENGINES) if (!root[ENG_OK[e]]) await script(e);   // 차례가 중요(대출 계산이 세금·규칙 파일을 먼저 읽음)
      const [D, IX] = await Promise.all([load(), ix().catch(() => null), feats().catch(() => null)]);
      const mem = memory(IX).m;
      cyRows(mem.csido || '서울특별시').catch(() => null); cyNotices();
      return { D, IX };
    })();
    return WARM;
  }
  const feats = () => getJ('feat', BASE + 'assets/guide/features.json?v=3');
  function idle(f) { (root.requestIdleCallback || (g => setTimeout(g, 300)))(f, { timeout: 1500 }); }
  /* 재개발 예산·재건축 몸테크(scenarios.json ext:"redev") — 화면·계산은 assets/guide-redev.js, 여기서는 쓰는 도구만 넘겨요 */
  /* 보유 현금 + 대출로 살 수 있는 서울 아파트(대표 질문, scenarios.json ext:"budget") — 화면·계산은 assets/guide-budget.js */
  const XM = sc => !sc || !sc.ext ? null : sc.ext === 'budget' ? root.JDJ_GBUDGET || null : root.JDJ_GREDEV || null;
  const XSRC = { budget: 'assets/guide-budget.js?v=4', redev: 'assets/guide-redev.js?v=6', adcheck: 'assets/adcheck-view.js?v=1' };
  const GXon = sc => !!XM(sc);
  function unitsOf(sid) {
    const MC = root.JDJ_MINE;
    const pr = cache['u' + sid] || (cache['u' + sid] = fetch(DATA + sid + '.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { pr.done = (j.units || []).map(u => { if (u[9] && typeof u[9] === 'object' && MC && MC.cleanFx) MC.cleanFx(u[9]); return u; }); return pr.done; }).catch(e => { delete cache['u' + sid]; throw e; }));
    return pr;
  }
  /* 조건으로 집 찾기(assets/home-query.js) — 법정동 사전(assets/bjd.json)을 한 번 받아 두면 다른 상담의 지역 읽기(guide-core extract)도 동 이름을 알아들어요 */
  async function hqReady() {
    if (!root.JDJ_HQ) await script('assets/home-query.js?v=8');
    const H = root.JDJ_HQ; if (!H) return null;
    if (!H.DICT) { try { H.setDict(await getJ('bjd', BASE + 'assets/bjd.json?v=1')); } catch (e) { return null; } }
    return H;
  }
  /** 구마다 필요한 공개 자료만(assets/home-query.js webEnv — 검색창·지도와 같은 함수) */
  const hqEnv = IX => root.JDJ_HQ.webEnv({ DATA, get: getJ, IX, today: todayKst(), units: sid => unitsOf(sid) });
  /** 단지 좌표(sNN_xy.json — 지도 map/ 과 같은 파일) */
  function xyOf(sd) { return getJ('xy' + sd.id, DATA + (sd.xy || sd.id + '_xy.json')).then(j => (j && j.xy) || null).catch(() => null); }
  function gxH(o, D, IX) {
    const R0 = root.JDJ_RANK;
    return Object.assign({ D, IX, BASE, DATA, getJ, MC: root.JDJ_MINE, L: root.JDJ_LOAN, unitsOf, script, stat, site, solveUrl, fbHtml, fbWire, tablesHtml, afterHtml, expertLink, live: () => true,
      hrefOf: (n, a) => hrefOf(n, a, o && o.sc && o.sc.id), regionOf: c => regionOf(IX, c),
      mineUrl: r => R0 ? R0.mineUrl('s00', [r.code, r.dong, r.u[8] || '', r.apt].join('|'), r.band) : BASE + 'mine/' }, o || {});
  }

  /* ---------- 즉답 카드 ---------- */
  const FB = 'jdj_guide_fb';
  function fbHtml(id, where) {
    const g = jget(FB) || {}, done = g[id];
    return `<div class="gfb" data-fb="${esc(id)}" data-w="${esc(where)}">${done ? '<span>의견 고마워요. 길잡이를 다듬는 데 쓸게요.</span>' : '<span>이 답이 도움이 됐나요?</span><button type="button" data-v="1" aria-label="도움이 됐어요">👍</button><button type="button" data-v="-1" aria-label="도움이 안 됐어요">👎</button>'}</div>`;
  }
  function fbWire(el) {
    el.querySelectorAll('.gfb').forEach(box => box.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const id = box.dataset.fb, v = +b.dataset.v, g = jget(FB) || {}; if (g[id]) return;
      g[id] = v; ls.set(FB, JSON.stringify(g));
      box.innerHTML = '<span>의견 고마워요. 길잡이를 다듬는 데 쓸게요.</span>';
      stat('guide_fb', { s: id, v });
      const api = (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || ''; if (!api) return;
      if (logOn()) try { fetch(api, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'gdFb', s: id, v, w: box.dataset.w, pv: preview() ? 1 : 0 }) }).catch(() => {}); } catch (x) {}
    }));
  }
  function instHtml(c, D, o) {
    const exact = !!o.exact, ex = c.ex || '';
    const nums = (c.nums || []).slice(0, 3).map(n => `<div><small>${esc(n.k)}</small><b>${esc(n.v)}</b>${n.s ? `<span>${esc(n.s)}</span>` : ''}</div>`).join('');
    const ref = (c.ref || []).slice(0, 3).map(x => `<li><b>${esc(x.k)}: ${esc(x.v)}</b> <small>${esc(x.s || '')}</small></li>`).join('');
    const src = (c.src || []).map(k => D.src[k]).filter(Boolean)[0];
    const btns = (o.btns || []).map((b, i) => `<a class="${i === 0 ? 'p' : ''}" href="${esc(b.href)}"${b.ext ? ' target="_blank" rel="noopener"' : ''}${b.go ? ` data-go="${esc(b.go)}"` : ''} data-track="${esc(b.tr || 'guide_inst')}">${esc(b.t)} ›</a>`).join('');
    return `<section class="ginst" aria-live="polite"><div class="gi-hd"><span class="bd ${exact ? 'ok' : 'ex'}">${exact ? '바로 답' : ex ? '예시로 먼저' : '먼저 보는 답'}</span>${o.title ? `<span class="tt">${esc(o.title)}</span>` : ''}</div>
      <h3>${esc(c.head)}</h3>${ex ? `<p class="exn">${esc(ex)}</p>` : ''}
      ${tablesHtml(c.tables, 3)}${nums ? `<div class="gnums">${nums}</div>` : ''}${ref ? `<ul class="giref">${ref}<li class="nt">지난 자료로 계산한 참고 값이에요. 앞으로의 가격을 약속하지 않아요.</li></ul>` : ''}
      ${c.warn && c.warn[0] ? `<p class="gw1">${esc(c.warn[0])}</p>` : ''}
      ${src ? `<p class="gsr">출처: <a href="${esc(/^https?:/.test(src.url) ? src.url : BASE + src.url)}" target="_blank" rel="noopener">${esc(src.nm)}</a>${(c.src || []).length > 1 ? ` 외 ${(c.src || []).length - 1}개` : ''}</p>` : ''}
      <div class="gbtn">${btns}</div>${o.fb ? fbHtml(o.fb, 'top') : ''}</section>`;
  }
  function featHtml(list, title) {
    if (!list.length) return '';
    return `<section class="gfeat"><p class="ft">${esc(title || '이 기능을 바로 열어 드릴게요')}</p>${list.map(f => `<a href="${esc(BASE + f.url)}" data-track="guide_feat_${esc(f.id)}"><span><b>${esc(f.t)}</b><small>${esc(f.d)}</small></span><span class="go">›</span></a>`).join('')}</section>`;
  }
  const featOn = f => !f.flag || (root.JDJ_SITE && root.JDJ_SITE[f.flag] === true) || preview();

  /* ---------- 첫 화면 맨 위 ---------- */
  /* 상황 단추 → 그 분야 화면(대표 지적 2026-12-03: '재개발·투자'를 눌러도 재개발 화면으로 안 넘어감) */
  const CAT_HOME = { buy: ['buy/', '내 집 마련 계산기'], move: ['switch/', '갈아타기 계산기'], rent: ['jeonse/', '전월세 전망·전세사기 예방'], cy: ['chungyak/', '청약 가점 계산기'],
    tax: ['tax/', '부동산 세금 계산기'], redev: ['villa/', '재개발·빌라 체크(구역 지도·입주권)'], loan: ['loan/', '대출 한도 계산기'] };
  const EXAMPLES = ['전세 만기 어떡하죠?', '3억 있는데 얼마짜리 집 살 수 있어요?', '일시적 2주택 언제까지 팔아야 해요?'];
  function mountTop(el, opt) {
    if (!el || !on()) return false;
    opt = opt || {}; css();
    const ask = document.getElementById('askBox'); if (ask && opt.hideAsk !== false) ask.hidden = true;   // 단지 이름 물어보기와 하나로(단지 이름도 이 칸에서)
    load().then(D => {
      const R = resumeInfo(D);
      el.classList.add('gtop');
      el.innerHTML = `<span class="ey">고민 해결 길잡이</span><h2>무엇이 고민이세요?</h2>
        <p class="s">문장 그대로 적으면 ${esc(site())}가 바로 계산해 답하고, 내 조건으로 더 정확히 보는 길까지 안내해 드려요. 단지 이름을 넣으면 시세와 점수를 보여 드려요.</p>
        <form role="search" novalidate><label for="gdQ" style="position:absolute;left:-9999px">고민 입력</label>
          <input id="gdQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="예: ${esc(EXAMPLES[0])}"><button type="submit">찾아보기</button></form>
        <div class="msg" role="status" aria-live="polite"></div><div class="gans"></div><div class="gchips galts"></div>
        ${R ? `<a class="gres" href="${esc(solveUrl(R.sc.id, '&resume=1'))}" data-track="guide_resume"><span><b>이어서 하기: ${esc(R.sc.t)}</b><small>지난번 답이 이 기기에 남아 있어요</small></span><span class="go">›</span></a>` : ''}
        <p class="gsitq">바로 가기 · 지금 어떤 상황이세요?</p>
        ${opt.sit ? '<div class="gsitslot"></div>' : `<nav class="gsits" aria-label="상황별로 시작하기">${D.cats.map(c => CAT_HOME[c.id] ? `<a href="${esc(BASE + CAT_HOME[c.id][0])}" data-cat="${esc(c.id)}" data-track="guide_sit_home_${esc(c.id)}"><b>${esc(c.t)}</b><small>${esc(c.d)}</small></a>` : '').join('')}</nav>`}
        <div class="glist" aria-live="polite"></div>
        <div class="gpri"><span>상담에서 가장 많이 받는 고민</span><div class="gchips">${D.sc.filter(s => s.pri).sort((x, y) => (y.lead ? 1 : 0) - (x.lead ? 1 : 0)).map(s => `<a class="gchip" href="${esc(solveUrl(s.id, '&from=top'))}" data-track="guide_pri_${esc(s.id)}">${esc(s.t)}</a>`).join('')}</div></div>`;
      /* 첫 화면은 원래 분야 바로 가기(nav.sit)를 그대로 옮겨 씀 — 같은 단추가 두 벌 생기지 않고, 길잡이를 켜도 끄도 같은 메뉴·같은 주소(대표 지시 2026-12-03) */
      { const slot = el.querySelector('.gsitslot'); if (slot && opt.sit) slot.replaceWith(opt.sit); }
      el.hidden = false;
      idle(() => { warm().then(() => { if (root.JDJ_ASK) idle(() => root.JDJ_ASK.ask('헬리오시티').catch(() => null)); }); });   // 서울 단지 목록까지 미리
      const f = el.querySelector('form'), q = el.querySelector('input'), msg = el.querySelector('.msg'), alts = el.querySelector('.galts'), list = el.querySelector('.glist'), ans = el.querySelector('.gans');
      const say = (t, err) => { msg.textContent = t || ''; msg.classList.toggle('err', !!err); };
      /* 상황 단추는 그 분야 화면으로 바로 이동(대표 지시 2026-12-03 — 누르면 질문 목록만 펼쳐져 화면으로 안 넘어가 불편) */
      /* 길잡이로 넘길 값: 문장에서 뽑은 값 + 이미 채운 답(금액은 이 탭에만) */
      const hand = (id, text, a, from, slots) => { try { sessionStorage.setItem(IN, JSON.stringify({ q: text, a: a ? stripA(a) : null, from: from || null, slots: slots || null, t: Date.now() })); } catch (e) {} };
      ans.addEventListener('click', e => { const a = e.target.closest('a[data-go]'); if (a && ans._h) hand(a.dataset.go, ans._h.text, ans._h.a, ans._h.from, ans._h.slots); });
      let RUN = 0;
      async function instant(text, final) {
        const my = ++RUN, t0 = performance.now();
        const W = await warm(); if (my !== RUN) return;
        const IX = W.IX, ctx = Object.assign(ctxOf(IX), { today: todayKst() }), r = C().classify(text, D, ctx), F = await feats().catch(() => null);
        alts.innerHTML = ''; ans._h = null;
        const fl = F ? C().findFeatures(text, F, D.lex).filter(featOn) : [];
        const short = text.split(/\s+/).length <= 4;
        if (r.top && GXon(D.sc.find(s => s.id === r.top.id))) { say(''); const sc = D.sc.find(s => s.id === r.top.id); ans._h = null;
          return (sc.ext === 'budget' ? root.JDJ_GBUDGET.instant : root.JDJ_GREDEV.instant)(ans, gxH({ sc, slots: r.slots, live: () => my === RUN, hand: nf => { try { sessionStorage.setItem(IN, JSON.stringify({ q: text, nf, t: Date.now() })); } catch (e) {} } }, D, IX)); }
        if (r.top && r.top.id === 'find_home') { say(''); return narrow(D.sc.find(s => s.id === 'find_home'), C().narrowInit(r.slots, D, ''), IX, t0, my); }
        if (r.top) {
          const sc = D.sc.find(s => s.id === r.top.id), mem = memory(IX);
          let a = {}, from = {};
          (sc.ask || []).forEach(k => { if (mem.m[k] != null) { a[k] = mem.m[k]; from[k] = mem.from[k]; } });
          if (r.slots.region) r.slots.region = regionOf(IX, r.slots.region.code) || r.slots.region;
          const ap = C().apply(sc, r.slots, a); a = ap.a; Object.assign(from, ap.from);
          if (a.region && !a.region.sd && IX) a.region = regionOf(IX, a.region.code) || a.region;
          /* 단지가 필요한 고민이면 문장 속 단지 이름을 먼저(서울 목록은 미리 불러 둠) */
          if ((sc.ask || []).indexOf('danji') >= 0 && root.JDJ_ASK && !a.danji && text.split(/\s+/).length <= 5) {   // 긴 문장은 단지 이름 찾기를 건너뜀(빠르게)
            const d = await danjiOf(text); if (my !== RUN) return;
            if (d) { a.danji = d; from.danji = '찾은 단지'; if (!a.region) a.region = regionOf(IX, d.code); }
          }
          if (a.danji) { a.facts = await danjiFacts(a.danji, IX, { fast: true }); if (my !== RUN) return; ['salep', 'kb', 'value'].forEach(k => { if ((sc.ask || []).indexOf(k) >= 0 && a[k] == null && a.facts && a.facts.price) { a[k] = a.facts.price; from[k] = `${a.facts.apt} 최근 실거래 시세`; } }); }
          const E = Object.assign(ENG(), { IX, today: todayKst() });
          if (sc.id === 'cy_where') { const [cr, cn] = await Promise.all([cyRows(a.csido || '서울특별시').catch(() => []), cyNotices()]); E.cyRows = cr; E.cyNotices = cn; }
          if (my !== RUN) return;
          const Q = C().quick(sc, a, E);
          ans._h = { text, a, from, slots: r.slots };
          const go = { t: Q && Q.exact ? '자세히 보고 다음 단계로' : '내 조건으로 정확히 보기', href: solveUrl(sc.id, '&from=inst'), go: sc.id, tr: 'guide_inst_go' };
          const nx = (sc.next || []).find(n => n.k === 'calc');
          const btns = [go].concat(nx ? [{ t: nx.t, href: hrefOf(nx, a, sc.id), tr: 'guide_inst_calc' }] : []);
          if (Q && Q.card) {
            ans.innerHTML = instHtml(Q.card, D, { exact: Q.exact, title: sc.t, btns, fb: sc.id }) + featHtml(fl.slice(0, 2), '관련 화면');
            say(''); fbWire(ans);
          } else {
            const nd = ((Q && Q.need) || C().pending(sc, a)).map(k => D.q[k] && (LBL[k] || D.q[k].t)).filter(Boolean).slice(0, 4);
            ans.innerHTML = `<section class="ginst"><div class="gi-hd"><span class="bd ex">${esc(sc.t)}</span></div><h3>${nd.length ? `${esc(nd.join(' · '))}만 알려 주시면 바로 계산해 드려요` : '바로 계산해 드릴게요'}</h3><div class="gbtn"><a class="p" href="${esc(go.href)}" data-go="${esc(sc.id)}">${esc(go.t)} ›</a></div></section>` + featHtml(fl.slice(0, 2), '관련 화면');
            say('');
          }
          if (r.alts.length) alts.innerHTML = '<span class="al">혹시 이 고민인가요?</span>' + r.alts.map(x => { const s2 = D.sc.find(y => y.id === x.id); return `<a class="gchip" href="${esc(solveUrl(s2.id, '&from=alt'))}">${esc(s2.t)}</a>`; }).join('');
          ans.dataset.ms = String(Math.round(performance.now() - t0));
          if (final) stat('guide_ask', { hit: sc.id, ms: ans.dataset.ms });
          return;
        }
        /* 고민 종류를 못 찾으면: 단지 이름(짧은 문장) → 사이트 기능 → 기록 */
        if (short && root.JDJ_ASK && root.JDJ_MINE) {
          if (final) say('단지 이름인지 찾아보는 중이에요…');
          const res = await root.JDJ_ASK.ask(text).catch(() => null); if (my !== RUN) return;
          const picks = res && res.segs && (res.skipped || []).length <= 1 ? res.segs.filter(x => x.pick).map(x => x.pick) : [];
          if (picks.length) {
            const d0 = picks[0], dj = { sd: d0.sd, code: d0.code, dong: d0.dong, jibun: d0.jibun, apt: d0.apt, band: res.hint ? root.JDJ_ASK_CORE.pickBand(d0, res.hint) : '' };
            const F0 = await danjiFacts(dj, IX, { fast: true, want: res && res.hint && res.hint.area }); if (my !== RUN) return;
            const url = root.JDJ_ASK_CORE.target(picks.map(d => ({ d, band: dj.band })), res.hint, 'home');
            ans._h = { text, a: { danji: dj }, from: { danji: '찾은 단지' } };
            const card = danjiCard(F0, picks);
            ans.innerHTML = instHtml(card, D, { exact: true, title: picks.length > 1 ? '단지 비교' : '단지 시세', fb: 'danji', btns: [{ t: picks.length > 1 ? '나란히 비교하기' : '시세·점수 자세히 보기', href: url, tr: 'guide_danji_view' }, { t: '이 가격, 급매인지 보기', href: solveUrl('high_bargain', '&from=danji'), go: 'high_bargain' }, { t: '새 거래 알림 켜기', href: BASE + 'my/watch/', tr: 'guide_danji_watch' }] });
            say(''); fbWire(ans); ans.dataset.ms = String(Math.round(performance.now() - t0));
            if (F0 && F0.hasScore && !F0.fv) danjiFacts(dj, IX, { want: res.hint && res.hint.area }).then(F1 => { if (my !== RUN || !F1 || F1.fv == null) return; ans.innerHTML = instHtml(danjiCard(F1, picks), D, { exact: true, title: picks.length > 1 ? '단지 비교' : '단지 시세', fb: 'danji', btns: [{ t: picks.length > 1 ? '나란히 비교하기' : '시세·점수 자세히 보기', href: url }, { t: '이 가격, 급매인지 보기', href: solveUrl('high_bargain', '&from=danji'), go: 'high_bargain' }, { t: '새 거래 알림 켜기', href: BASE + 'my/watch/' }] }); fbWire(ans); });
            return;
          }
        }
        if (fl.length) { ans.innerHTML = featHtml(fl); say(''); ans.dataset.ms = String(Math.round(performance.now() - t0)); if (final) stat('guide_feat', { f: fl[0].id }); return; }
        ans.innerHTML = '';
        if (!final) { say(''); return; }
        logMiss(text, 'home');
        say(`‘${text.length > 30 ? text.slice(0, 30) + '…' : text}’는 아직 잘 모르겠어요. 위의 ‘지금 어떤 상황이세요?’에서 가장 가까운 것을 골라 주세요. 남겨 주신 고민은 길잡이를 늘리는 데 써요(개인정보는 가리고 저장해요).`, true);
        if (r.alts.length) alts.innerHTML = r.alts.map(x => { const s2 = D.sc.find(y => y.id === x.id); return `<a class="gchip" href="${esc(solveUrl(s2.id, '&from=weak'))}">혹시 ‘${esc(s2.t)}’인가요?</a>`; }).join('');
      }
      /* 넓은 질문 좁히기: 넓은 조건으로 먼저 보여 주고, 결과를 가장 크게 바꾸는 질문 하나씩(단추) */
      async function narrow(sc, st, IX, t0, my) {
        if (!st.sido) { const m = memory(IX).m; st.sido = (m.region && m.region.sido) || m.csido || '서울특별시'; st._sidoGuess = true; }
        const sd = ((IX && IX.sido) || []).find(x => x.name === st.sido) || {};
        const MC = root.JDJ_MINE, R0 = root.JDJ_RANK;
        let units = cache['u' + sd.id] && cache['u' + sd.id].done ? cache['u' + sd.id].done : null, xy = null;
        const draw = () => {
          if (my !== RUN) return;
          const nk = C().narrowNext(D, sc.id, st), NQ = nk ? D.narrow.q[nk] : null;
          const chips = C().findChips(st);   // 지도(map/) 필터 이름 그대로
          let body = '', R = null;
          if (units && MC) {
            R = C().findHomes(units, IX, st, MC, null, xy, sd.id);
            const mx = Math.max(1, ...R.dist.map(d => d.n));
            const inB = d => R.opt.price && d.id === R.opt.price;
            body = `<h3>${esc(chips.join(' · '))} 아파트 ${R.n.toLocaleString()}곳이에요</h3>
              <p class="exn">${st._sidoGuess ? '지역을 말씀하지 않아 ' + esc(st.sido) + '로 먼저 보여 드려요. ' : ''}지도와 같은 필터(평형·가격대·준공·역 거리)·같은 대표 평형이에요. 시세는 최근 3개월 실거래 금액의 가운데값(5건이 안 되면 최근 1년)이고, 예시는 지도 목록처럼 거래가 많은 순이에요(추천 아님).</p>
              <div class="gdist">${R.dist.map(d => `<div class="${inB(d) ? 'on' : ''}"><span>${esc(d.t)}</span><i style="width:${Math.round(d.n / mx * 100)}%"></i><b>${d.n.toLocaleString()}곳</b></div>`).join('')}</div>
              ${R.ex.length ? `<ul class="gex">${R.ex.slice(0, 5).map(r => `<li><a href="${esc(R0 ? R0.mineUrl(sd.id, [r.code, r.dong, r.u[8] || '', r.apt].join('|'), r.band) : BASE + 'mine/')}"><b>${esc(r.apt)}</b><small>${esc(r.gu)} ${esc(r.dong)} · ${esc(r.band)}${r.by ? ` · ${r.by}년 준공` : ''}${r.sub != null ? ` · 역 도보 ${r.sub}분` : ''}</small><span class="v">${esc(r.price ? C().won(r.price) : '최근 거래 없음')}</span></a></li>`).join('')}</ul><p class="gtn">예시 ${R.ex.length}곳 · 조건에 맞는 전체 ${R.n.toLocaleString()}곳은 아래 ‘같은 조건으로 지도에서 보기’에서 볼 수 있어요.</p>` : '<p class="gtn">조건에 맞는 단지가 없어요. 조건을 하나 풀어 보세요.</p>'}`;
          } else {
            const pv = C().guPreview(IX, st);
            body = `<h3>${esc(chips.join(' · '))} — 구별 예상 가격부터 보여 드릴게요</h3><p class="exn">단지별 시세를 불러오는 중이에요. 먼저 구 실거래 중간값(3.3㎡당) × ${st.area || 84}㎡로 계산한 예시예요.</p>
              <ul class="gex">${pv.slice(0, 6).map(x => `<li><span class="nm"><b>${esc(x.name)}</b><small>3.3㎡당 ${esc(C().won(x.ppy))}</small></span><span class="v">${esc(C().won(x.price))}</span></li>`).join('')}</ul>${pv.length > 6 ? `<p class="gtn">외 ${pv.length - 6}개 구</p>` : ''}`;
          }
          const nq = NQ ? `<div class="gnq" data-nk="${esc(nk)}"><p class="t">${esc(NQ.t)}</p><div class="o">${NQ.opts.map(o => `<button type="button" data-nv="${esc(o[0])}">${esc(o[1])}</button>`).join('')}${NQ.free === 'money' ? '<span class="fr"><input type="text" inputmode="numeric" placeholder="직접: 예 8억" aria-label="예산 직접 입력"><button type="button" data-nfree="1">적용</button></span>' : ''}${NQ.free === 'gu' ? `<select aria-label="구 고르기" data-ngu="1"><option value="">다른 구 고르기</option>${Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === st.sido).map(c => IX.sgg[c].name).sort((x, y) => x.localeCompare(y, 'ko')).map(n => `<option>${esc(n)}</option>`).join('')}</select>` : ''}</div><button type="button" class="sk" data-nskip="1">이대로 보기</button></div>` : '';
          ans.innerHTML = `<section class="ginst"><div class="gi-hd"><span class="bd ${units ? 'ok' : 'ex'}">${units ? '바로 답' : '예시로 먼저'}</span><span class="tt">${esc(sc.t)}</span></div>${body}${nq}
            <div class="gbtn"><a class="p" href="${esc(C().findMapUrl(st, R, BASE))}" data-track="guide_find_map">같은 조건으로 지도에서 보기 ›</a><a href="${esc(BASE + 'buy/report/')}">내 예산 맞춤 단지 ›</a></div>${fbHtml(sc.id, 'top')}</section>`;
          fbWire(ans); ans.dataset.ms = String(Math.round(performance.now() - t0));
          const box = ans.querySelector('.gnq'); if (!box) return;
          const set = v => { st = C().narrowSet(D, st, nk, v); stat('guide_narrow', { k: nk }); draw(); };
          box.querySelectorAll('[data-nv]').forEach(b => b.addEventListener('click', () => set(b.dataset.nv)));
          const fb2 = box.querySelector('[data-nfree]'); if (fb2) fb2.addEventListener('click', () => { const v = moneyIn(box.querySelector('input').value); if (v) set([0, v]); });
          const gs = box.querySelector('[data-ngu]'); if (gs) gs.addEventListener('change', () => { if (gs.value) set(gs.value); });
          box.querySelector('[data-nskip]').addEventListener('click', () => { st._skip = (st._skip || []).concat([nk]); draw(); });
        };
        draw();
        if (!units && sd.id) {
          const pr = cache['u' + sd.id] || (cache['u' + sd.id] = fetch(DATA + sd.id + '.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { pr.done = (j.units || []).map(u => { if (u[9] && typeof u[9] === 'object' && MC.cleanFx) MC.cleanFx(u[9]); return u; }); return pr.done; }));
          try { units = await pr; } catch (e) { delete cache['u' + sd.id]; return; }
          draw();
        }
        if (sd.id && !xy) { xy = await xyOf(sd); if (xy) draw(); }
      }
      let tm = null;
      q.addEventListener('input', () => { clearTimeout(tm); const t = q.value.trim(); if (t.replace(/\s/g, '').length < 4) { ans.innerHTML = ''; alts.innerHTML = ''; return; } tm = setTimeout(() => instant(t, false), 450); });
      f.addEventListener('submit', e => {
        e.preventDefault(); clearTimeout(tm);
        const text = q.value.trim();
        if (text.replace(/\s/g, '').length < 2) { say('고민을 두 글자 이상 적어 주세요. 예: ' + EXAMPLES[1], true); return; }
        if (opt.chat === false) { instant(text, true); return; }
        /* 대화창으로: 첫 문장을 넘기고 길잡이 대화 화면을 열어요(입력하는 동안 보인 즉답 카드는 대화 첫 답으로 그대로 나와요) */
        try { sessionStorage.setItem(CIN, text); } catch (x) {}
        stat('guide_ask', { to: 'chat' }); location.href = BASE + 'solve/?chat=1';
      });
    }).catch(() => { el.hidden = true; if (ask) ask.hidden = false; });
    return true;
  }
  const stripA = a => { const o = {}; Object.keys(a).forEach(k => { if (k !== 'facts' && k[0] !== '_') o[k] = a[k]; }); return o; };
  /** 문장 속 단지 이름(거의 모든 낱말이 단지 이름으로 풀릴 때만 · 서울 → 경기·인천 → 나머지) */
  /** 문장 속 단지 이름(못 알아들었을 때 되짚기용) — 이름만, 최대 3개 */
  async function dnames(text) {
    if (!root.JDJ_ASK || (root.JDJ_ASK_CORE && root.JDJ_ASK_CORE.topicOnly && root.JDJ_ASK_CORE.topicOnly(text))) return [];   // 주제 말뿐이면 단지 이름 없음(전국 목록 받지 않음)
    const r = await Promise.race([root.JDJ_ASK.ask(text).catch(() => null), new Promise(res => setTimeout(() => res(null), 4000))]);
    return r && r.segs ? r.segs.filter(x => x.pick).map(x => x.pick.apt).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3) : [];
  }
  /** 오늘 뉴스·금리·오늘 거래(assets/asst-news.js) 자료 창구 — 공개 자료만, 한 번 받은 파일은 기억 */
  function newsEnv() {
    return { today: todayKst(), news: () => getJ('news', DATA + 'news.json'), market: () => getJ('bmkt', DATA + 'brief/market.json'), loanRates: () => getJ('lrates', DATA + 'loan_rates.json'), fssLoans: () => getJ('fssl', DATA + 'fss_loans.json'), wide: () => getJ('rwide', DATA + 'region/wide.json') };
  }
  /** 부동산 전문가 상담(assets/asst-plan.js — 내 집 마련 플래너·금리 유형·경계선·소문 확인·월세 vs 매수·시장 흐름, 대표 12/10 13:40) 자료 창구 — 공개 자료만 */
  function planEnv(ctx) {
    return { today: todayKst(), ctx, market: () => getJ('bmkt', DATA + 'brief/market.json'), news: () => getJ('news', DATA + 'news.json'), policy: () => getJ('policyj', DATA + 'policy.json'),
      rentIndex: () => getJ('rentix', DATA + 'rent/index.json'), bjd: () => getJ('bjd', BASE + 'assets/bjd.json?v=1') };
  }
  const PLAN_GATE = /(어디|얼마|살\s*수|대출|변동|고정|주기|혼합|보금자리|디딤돌|신생아|경계|문턱|월세|전세|시장|흐름|분위기|소문|던데|맞아|억|이면|면\?|맞벌이|신혼|생애)/;
  async function planLoad() {
    const need = [['JDJ_REG', 'assets/reg-zones.js?v=3'], ['JDJ_LOAN_RULES', 'assets/loan-rules.js?v=4'], ['JDJ_TAX', 'tax/tax-engine.js?v=5'], ['JDJ_LOAN', 'assets/loan-core.js?v=7'], ['JDJ_TAX_CHANGES', 'tax/changes-data.js?v=1'],
      ['JDJ_PKB', 'assets/policy-kb.js?v=2'], ['JDJ_PLAN', 'assets/plan-core.js?v=2'], ['JDJ_AMKT', 'assets/asst-market.js?v=20'], ['JDJ_APLAN', 'assets/asst-plan.js?v=2']];
    for (const x of need) if (!root[x[0]]) await script(x[1]);   // 순서대로(규칙 → 계산 → 상담)
    return root.JDJ_APLAN || null;
  }
  /** 실제 AI 도구용 규칙 상담 모듈 창구(assets/asst-rule-tools.js make — 대표 12/10 10:41 ①): 규칙 경로와 같은 자료·같은 계산. 처음 부를 때 한 번 만들고 기억 */
  let TOOLR = null;
  async function toolEnv() {
    if (TOOLR) return TOOLR;
    const W = await warm(); const D = W.D, IX = W.IX, ctx = Object.assign(ctxOf(IX), { today: todayKst() });
    const need = [['JDJ_RTOOLS', 'assets/asst-rule-tools.js?v=28'], ['JDJ_ANEWS', 'assets/asst-news.js?v=2'], ['JDJ_AREFI', 'assets/asst-refi.js?v=2'], ['JDJ_ANOTICE', 'assets/asst-notice.js?v=2'], ['JDJ_ALIFE', 'assets/asst-life.js?v=6']].concat(CHAT_PRE.map(f => [CHAT_PRE_OK[f], f]));
    await Promise.all(need.filter(x => !root[x[0]]).map(x => script(x[1]).catch(() => null)));
    if (!root.JDJ_RTOOLS) return null;
    const AK = root.JDJ_ASK, sdOf = id => (IX.sido || []).find(x => x.id === id) || null;
    const findDanji = n => AK ? (AK.find ? AK.find(n) : askV(n)).then(r => { const AL = root.JDJ_ALEAD, p0 = AL ? AL.pickSegs(r, n)[0] : null, c0 = AL ? AL.candsOf(r) : null; const s0 = r && r.segs && (p0 || (c0 ? { cands: c0 } : null) || r.segs.find(x => x.pick || (x.cands || []).length)); if (!s0) return null; if (s0.pick) return { pick: s0.pick, cands: s0.cands, loose: !!s0.loose }; const nc = narrowC(s0.cands, n); return nc.length === 1 ? { pick: nc[0], cands: [], loose: !!s0.loose } : { pick: null, cands: nc, loose: !!s0.loose }; }).catch(() => null) : Promise.resolve(null);
    TOOLR = root.JDJ_RTOOLS.make({ G: C(), D, ctx, today: todayKst(), dataAt: (IX && IX.updated) || '', mkt: mktEnv(IX),
      notices: () => getJ('cynj', DATA + 'chungyak/notices.json'), rentE: { loadRent: rentFull, loadRentDj: rentDj, jeonse: root.JDJ_ACARD && root.JDJ_ACARD.jeonse },
      life: { G: C(), ctx, A: root.JDJ_ASK_CORE, findDanji },
      stn: { findDanji: danjiOf, xyOf: d => { const so = sdOf(d.sd); return so ? xyOf(so).then(X => (X && X[[d.code, d.dong, d.jibun].join('|')]) || null) : null; }, poi: sd => root.JDJ_STN.load(DATA, sd),
        mineUrl: d => 'mine/?sd=' + encodeURIComponent(d.sd) + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun, d.apt].join('|')), mapUrl: d => 'map/?sd=' + encodeURIComponent(d.sd) + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun, d.apt].join('|')) + '&f=1&po=1' },
      hq: root.JDJ_HQ ? hqEnv(IX) : null, calcEnv: (sc, a) => env(sc, a, IX), newsE: newsEnv() });
    return TOOLR;
  }
  /** 시세 질문(assets/asst-market.js) 자료 창구 — 모두 공개 자료, 한 번 받은 파일은 기억(getJ) */
  function mktEnv(IX) {
    const sg = (IX && IX.sgg) || {};
    return { bjd: () => getJ('bjd', BASE + 'assets/bjd.json?v=1'),
      loadDoc: (f, g) => getJ('kd' + f + g, DATA + f + '/' + g + '.json'),   /* 오피스텔·빌라 지역 전월세 요약(asst-rule-tools kindRentCard — 12/22) — 종류 답(asst-kind)과 같은 열쇠 */
      /* 거래가 적은 지역 답(calc #488 asst-market sparseAnswer): 공용 최근 거래 함수(trade-list.js — 내 비서 화면에는 이미 있음, 다른 화면은 그때 받음)·평형(공급면적) */
      tlist: async () => root.JDJ_TLIST || (await script('assets/trade-list.js?v=11'), root.JDJ_TLIST || null),
      preSupply: g => root.JDJ_TLIST && root.JDJ_TLIST.preSupply && /^\d{5}$/.test(String(g || '')) ? root.JDJ_TLIST.preSupply(g, p => getJ('sp' + p, DATA + p + '.json')) : null,
      loadAux: p => /^(price_recent\/\d{5}|redev\/zones)$/.test(String(p)) ? getJ('ax' + p, DATA + p + '.json').catch(() => null) : Promise.resolve(null),   // + 정비구역(재건축 단지 전월세 안내 — 내 집과 같은 redev-note.js, 12/26)
      redevNote: async () => root.JDJ_REDEV_NOTE || (await script('assets/redev-note.js'), root.JDJ_REDEV_NOTE || null),   // 이번 달 신고 중 계약(지역 시세 최근 3개월 끝 날 — 메인 12/26, 거래 목록과 같게)
      loadPrice: g => priceOf(g)   /* 단지 시세(danjiFacts)와 같은 열쇠 — 같은 구 파일을 두 번 받지 않게 */, loadRent: rentFull, loadRentDj: rentDj,
      rentIndex: () => getJ('rentix', DATA + 'rent/index.json'), commIndex: () => getJ('cmix', DATA + 'comm/index.json'), commDoc: g => getJ('cm' + g, DATA + 'comm/' + g + '.json'),   /* 상가 수익률 카드 + 같은 지역 거래·공실률(47 문서 7장 ③) */ nameText: t => (root.JDJ_ASK_CORE && root.JDJ_ASK_CORE.nameText ? root.JDJ_ASK_CORE.nameText(t) : { name: '' }),
      sggName: g => (sg[g] || {}).name || '', sggOf: sd => Object.keys(sg).filter(g => g.slice(0, 2) === sd).sort((a, b) => (sg[b].c || []).slice(-6).reduce((x, y) => x + y, 0) - (sg[a].c || []).slice(-6).reduce((x, y) => x + y, 0)).map(g => sg[g].name),
      findDanji: async n => {   // 한 곳이면 그 단지, 이름이 같은 단지가 여럿이면 후보(되묻기 단추)
        if (!root.JDJ_ASK || String(n).split(/\s+/).length > 6) return null;
        const r = await askV(n).catch(() => null), s0 = r && r.segs ? ((root.JDJ_ALEAD ? root.JDJ_ALEAD.pickSegs(r, n) : (r.segs || []).filter(x => x.pick))[0] || (root.JDJ_ALEAD && root.JDJ_ALEAD.candsOf(r) ? { cands: root.JDJ_ALEAD.candsOf(r) } : null) || r.segs.find(x => (x.cands || []).length)) : null;
        if (!s0) {   // 오타 단지 이름('잠실엘쓰 전세') — 단지 시세 경로와 같은 오타 찾기(전세 질문이 매매 시세 카드로 가던 것)
          const fz = root.JDJ_ASK.fuzzyFind ? await root.JDJ_ASK.fuzzyFind(n).catch(() => null) : null;
          if (fz && fz.pick) return { sd: fz.pick.sd, code: fz.pick.code, dong: fz.pick.dong, jibun: fz.pick.jibun, apt: fz.pick.apt, loose: true, said: (root.JDJ_ASK_CORE.nameText(n).name || n).trim() };
          if (fz && fz.cands && fz.cands.length) return { fuzzy: true, cands: fz.cands.slice(0, 4).map(d => ({ code: d.code, dong: d.dong, apt: d.apt })) };
          return null;
        }
        if (s0.pick) return { sd: s0.pick.sd, code: s0.pick.code, dong: s0.pick.dong, jibun: s0.pick.jibun, apt: s0.pick.apt };
        const nc = narrowC(s0.cands, n); if (nc.length === 1) return { sd: nc[0].sd, code: nc[0].code, dong: nc[0].dong, jibun: nc[0].jibun, apt: nc[0].apt };
        return { cands: nc.slice(0, 30).map(d => ({ code: d.code, dong: d.dong, apt: d.apt })) };   // 지역 말로 좁히려고 넉넉히(asst-market — 단추는 4개)
      } };
  }
  async function danjiOf(text, opt) {
    if (!root.JDJ_ASK || text.split(/\s+/).length > 8) return null;
    const r = await askV(text).catch(() => null);
    const s0 = r && r.segs ? (root.JDJ_ALEAD ? root.JDJ_ALEAD.pickSegs(r, text) : (r.segs || []).filter(x => x.pick))[0] || null : null;
    if (!s0 && r && r.segs && opt && opt.cands) { let c = root.JDJ_ALEAD ? root.JDJ_ALEAD.candsOf(r) : (r.segs.find(x => (x.cands || []).length >= 2) || {}).cands; if (c) c = narrowC(c, text); if (c && c.length === 1) { const p = c[0]; return { sd: p.sd, code: p.code, dong: p.dong, jibun: p.jibun, apt: p.apt, band: '' }; } if (c) return { cands: c.slice(0, 4).map(d => ({ sd: d.sd, code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt })) }; }   // 같은 이름 단지 여럿 → 되묻기 단추(가까운 역 — 12/10)
    return s0 ? { sd: s0.pick.sd, code: s0.pick.code, dong: s0.pick.dong, jibun: s0.pick.jibun, apt: s0.pick.apt, band: r.hint ? root.JDJ_ASK_CORE.pickBand(s0.pick, r.hint) : '' } : null;
  }
  /** 받침에 따라 조사(을/를·이/가·은/는·과/와) — 공통 함수 JDJ_PLAIN.J(assets/plain-words.js), 그 파일이 없는 화면(홈)에서도 같은 규칙 */
  const josa = (w, a, b) => (root.JDJ_PLAIN && root.JDJ_PLAIN.J ? root.JDJ_PLAIN.J(w, a, b) : (() => {
    const s = String(w || '').replace(/[\s)\]’'"”.,!?]+$/, ''), c = s.charCodeAt(s.length - 1);
    const has = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 > 0 : /[0-9]$/.test(s) ? /[013678]$/.test(s) : /[lmnr]$/i.test(s);
    return w + (has ? a : b);
  })());
  function danjiCard(F, picks) {
    const c0 = danjiCard0(F, picks);
    if (F && (F.others || []).length && !c0.ex2) {
      const W = C().won, ym = x => x ? `${String(x).slice(0, 4)}년 ${+String(x).slice(4, 6)}월` : '';
      c0.ex2 = F.others.map(o => [o.band, o.price ? `${W(o.price)} (${o.basis || ''})` : `${W(o.last.price)} (${ym(o.last.at)} 마지막 거래)`]);   // 다른 면적대 — 왼쪽 칸은 짧게(390px 한 줄)
    }
    if (F && Array.isArray(F.trades)) c0.trades = F.trades;
    if (F && F.want && F.band) c0.ex = `전용 ${F.want}㎡ 안팎 평형은 이 단지에 거래가 없어 가장 가까운 ${F.band}로 보여 드려요.` + (c0.ex ? ' ' + c0.ex : '');
    return c0;
  }
  function danjiCard0(F, picks) {
    /** 최근 1년 거래 줄: 한 건이면 범위 대신 '최근 1년 거래 1건', 값이 같으면 한 값, 아니면 범위(실제 계약 금액, 건수) */
    function rangeNum(R, W) {
      const ym = x => x ? `${String(x).slice(0, 4)}년 ${+String(x).slice(4, 6)}월` : '';
      if (R.one) return { k: '최근 1년 거래', v: '1건', s: `${ym(R.one.at)} ${W(R.one.amt)}` };
      if (R.n != null) return R.lo === R.hi ? { k: `최근 1년 거래 ${R.n}건`, v: W(R.lo), s: '모두 같은 금액' } : { k: `최근 1년 거래 범위(${R.n}건)`, v: `${W(R.lo)} ~ ${W(R.hi)}`, s: '실제 계약 금액' };
      return { k: '최근 1년 거래 범위', v: `${W(R.lo)} ~ ${W(R.hi)}`, s: `거래 있던 ${R.months}개월 기준` };
    }
    const W = C().won;
    const ym = x => x ? `${String(x).slice(0, 4)}년 ${+String(x).slice(4, 6)}월` : '';
    const both = picks.length > 1 ? [{ k: '함께 찾은 단지', v: picks.slice(1).map(d => d.apt).join(', '), s: '나란히 비교할 수 있어요' }] : [];
    if (F && !F.price && F.last) {   // 최근 1년 거래 없음 → 마지막 실거래(또는 거래가 드문 평형의 최근 거래)
      const lk = F.few ? '최근 거래' : '마지막 실거래';
      return { head: `${F.apt} ${F.band} ${lk}는 ${W(F.last.price)}이에요(${ym(F.last.at)})`,
        nums: [{ k: lk, v: W(F.last.price), s: `${ym(F.last.at)} 실거래${F.last.n > 1 ? ` ${F.last.n}건 중간값` : ''} · 최근 1년은 거래 없음` }]
          .concat(F.range ? [rangeNum(F.range, W)] : []).concat(both),
        ex: '최근 1년 동안 이 평형 거래가 없어 마지막 실거래 가격을 보여 드려요. 그 뒤 시세는 달라졌을 수 있어요.', asOf: `${ym(F.last.at)} 실거래 기준`,
        ref: [], src: ['molit_rt'] };
    }
    if (!F || !F.price) return { head: `${josa(picks.map(d => d.apt).join(', '), '을', '를')} 찾았어요`, nums: [{ k: '최근 3년 거래', v: `${Number(picks[0].n || 0).toLocaleString()}건`, s: '국토교통부 실거래' }], src: ['molit_rt'] };
    return { head: `${F.apt} ${F.band} 최근 실거래 시세는 ${W(F.price)}이에요`, asOf: F.basis || '',   // 숫자 근거(기준 월)를 카드 출처 줄에 — 작은 칸 설명(s)은 대화 카드에 안 보여서(12/9)
      nums: [{ k: '최근 시세', v: W(F.price), s: F.basis || '' }].concat(F.range ? [rangeNum(F.range, W)] : []).concat(picks.length > 1 ? [{ k: '함께 찾은 단지', v: picks.slice(1).map(d => d.apt).join(', '), s: '나란히 비교할 수 있어요' }] : []),
      ref: F.fv != null ? [{ k: '미래가치 점수', v: `${F.fv}점`, s: `${F.fvBase} 중 순위${F.track ? ` · 과거 성적 ${F.track.n}번 중 ${F.track.hit}번 맞음` : ''}` }] : [],
      src: ['molit_rt'] };
  }

  /* ---------- 길잡이 화면(solve/) ---------- */
  const ENG = () => ({ L: root.JDJ_LOAN, T: root.JDJ_TAX, H: root.JDJ_HUG, CY: root.JDJ_CYE, ADJ: root.JDJ_ADJ, RD: root.JDJ_REDEV, SALE: root.JDJ_SALE, RC: root.JDJ_RENT, KK: root.JDJ_KK, JS: root.JDJ_JSAFE });
  const cyNotices = () => getJ('cyn', DATA + 'chungyak/notices.json').then(j => j.rows || []).catch(() => []);
  const TAXSD = ['서울', '경기', '인천'];
  function taxRegion(rg) {
    if (!rg) return {};
    const sd = TAXSD.indexOf(rg.short) >= 0 ? rg.short : '그 밖의 지역';
    let gu = rg.name;
    if (sd === '경기' && root.JDJ_ADJ && root.JDJ_ADJ.guList('경기').indexOf(gu) < 0) gu = '그 밖의 시·군';
    return { sd, gu: sd === '그 밖의 지역' || sd === '인천' ? '' : gu };
  }
  async function danjiFacts(d, IX, opt) {
    const M = root.JDJ_MINE, A = root.JDJ_ASK_CORE, R = root.JDJ_RANK; if (!M || !d) return null;
    const P = root.JDJ_PRICE || { loadSgg: (c) => priceOf(c).then(j => ({ units: j.units || [] })), scoreUnits: sd => getJ('sc' + sd, DATA + sd + '.json').then(j => j.units || []) };
    try {
      if (!IX) IX = await ix();
      const sg = await P.loadSgg(d.code, d.sd);
      const same = x => x[0] === d.code && x[1] === d.dong && x[2] === d.apt;
      const bands = sg.units.filter(same);
      if (!bands.length) return null;
      const band = d.band && bands.some(u => u[3] === d.band) ? d.band : (A ? A.pickBand({ bands }) : bands[0][3]);
      const u = bands.find(x => x[3] === band && String(x[8]) === String(d.jibun || x[8])) || bands.find(x => x[3] === band);
      const sm = u && u[6] ? M.bandSummary(u, IX.months, sg.units) : null;
      /* 최근 3개월 거래가 없으면(래미안대치팰리스 84㎡대 — 토지거래허가로 거래가 드문 단지) 3개월 중간값이 0이라 숫자 없이 '찾았어요'로 끝나던 것 →
         시세 창(price-sheet body)과 같게 '마지막 실거래'(그 달 실거래 중간값, M.lastDeal)를 보여 줌. 거래가 3건 미만인 평형은 '최근 거래' */
      const last = u && M.lastDeal ? M.lastDeal(u, IX.months) : null, few = !!(u && M.isFew && M.isFew(u));
      /* 실제 계약 금액으로 맞춤(12/10 — '마지막 실거래 25억 원' 옆 '최근 1년 범위 25억 100만~25억 100만 원'처럼 평당가 환산값과 실제 금액이 섞여 보이던 것):
         최근 12개월 실제 계약(해제 제외) → 범위·건수, 마지막 달 실제 계약 중간값 → 마지막 실거래 */
      const TR = u && M.trades ? M.trades(u).filter(x => x.amt > 0) : [], m12 = (IX.months || []).slice(-12)[0] || '';
      const t12 = TR.filter(x => String(x.ymd).slice(0, 6) >= String(m12)), med = a => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[(k - 1) / 2] : Math.round((x[k / 2 - 1] + x[k / 2]) / 2)) : 0; };
      const rng = t12.length ? { lo: Math.min(...t12.map(x => x.amt)), hi: Math.max(...t12.map(x => x.amt)), n: t12.length, one: t12.length === 1 ? { amt: t12[0].amt, at: String(t12[0].ymd).slice(0, 6) } : null } : null;
      if (last && TR.length) { const lm = TR.filter(x => String(x.ymd).slice(0, 6) === String(last.at)); if (lm.length) { last.price = med(lm.map(x => x.amt)); last.n = lm.length; } }
      let f = null;
      if (M.hasScore(u)) { if (u[9] && typeof u[9] === 'object') f = u[9]; else if (opt && opt.fast) f = null; else { const us = await P.scoreUnits(d.sd).catch(() => []); const v = us.find(x => M.unitKey(x) === M.unitKey(u)); f = v && v[9] && typeof v[9] === 'object' ? M.cleanFx(v[9]) : null; } }
      /* 다른 면적대 최근 시세(대표 12/10 '면적별 숫자로 답') — 같은 단지 다른 평형의 3개월 중간값, 없으면 마지막 실거래 */
      const seen = {}, others = bands.filter(x => x[3] !== band && !seen[x[3]] && (seen[x[3]] = 1)).map(x => { const s1 = x[6] ? M.bandSummary(x, IX.months, sg.units) : null, l1 = M.lastDeal ? M.lastDeal(x, IX.months) : null; return { band: x[3], price: (s1 && s1.price) || null, at: s1 && s1.at, basis: s1 && s1.basisS, last: l1 && l1.price ? { price: l1.price, at: String(l1.at) } : null }; }).filter(o => o.price || o.last).sort((a, b) => (parseFloat(a.band) || 0) - (parseFloat(b.band) || 0)).slice(0, 3);
      if (root.JDJ_TLIST && root.JDJ_TLIST.preSupply && /^\d{5}$/.test(String(d.code || ''))) await root.JDJ_TLIST.preSupply(d.code, p => getJ('sp' + p, DATA + p + '.json'));   // 평형(공급면적) — 대표 12/20 13:12
      const sdo = (IX.sido || []).find(s => s.id === d.sd) || {};
      const MH = opt && opt.fast ? null : await getJ('mh', DATA + 'model_h.json').catch(() => null), tr = R && MH ? R.vcheck(MH, sdo.name) : null;
      const ok = !!(tr && tr.ok);
      const want = opt && opt.want > 0 ? +opt.want : 0, near = !want || !u || !(u[4] > 0) || Math.abs(u[4] - want) <= 8;   // 물은 면적(34평·84㎡)이 이 단지에 없어 가장 가까운 평형으로 본 경우
      return { apt: d.apt, band, others, want: near ? 0 : want, price: sm && sm.price || null, at: sm && sm.at, basis: sm && sm.basis, src: sm && sm.src, last: last && last.price ? { price: last.price, at: String(last.at), n: last.n } : null, few, ch1: sm && sm.ch1 ? { pct: sm.ch1.pct, fromAt: sm.ch1.fromAt, toAt: sm.ch1.toAt } : null, range: rng ? rng : (sm && sm.range && sm.range.hi && !TR.length ? { lo: sm.range.lo, hi: sm.range.hi, months: sm.range.months } : null),
        fv: ok && f && f.fv != null ? Math.min(99, f.fv) : null, fvBase: `${sdo.short || ''} 아파트`, track: ok ? { n: tr.n, hit: tr.hit } : null,
        trades: (() => { const L = root.JDJ_TLIST, tr = L && u ? L.rowsOf('apt', { units: [u] }) : []; return tr.length ? L.groups('apt', tr, { g: d.code, dong: d.dong, name: d.apt, to: P.sggLast && P.sggLast(d.code, sg.units) ? String(P.sggLast(d.code, sg.units)) : undefined,   /* '최근 3개월'은 이 단지 마지막 거래가 아니라 구 공개 자료 마지막 계약일부터(거래가 드문 단지가 1~2년 전 석 달을 '최근'으로 보이던 것) */ amin: Math.min(...tr.map(x => x.area || 999)), amax: Math.max(...tr.map(x => x.area || 0)) }) : null; })(),   // calc #411 최근 5건·기간별 거래 수·3.3㎡당
        n: u ? u[5] : null, hasScore: M.hasScore(u), mine: R ? R.mineUrl(d.sd, [d.code, d.dong, d.jibun || '', d.apt].join('|'), band) : BASE + 'mine/?sd=' + d.sd + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|')) };
    } catch (e) { return null; }
  }
  async function cyRows(sidoName) {
    const I = await getJ('cyix', DATA + 'chungyak/index.json').catch(() => null);
    const files = I && I.scores && I.scores.sido ? I.scores.sido.filter(x => (root.JDJ_CYE ? root.JDJ_CYE.sidoNorm(x.n) : x.n) === sidoName) : [];
    const all = await Promise.all(files.map(f => getJ('cys' + f.f, DATA + 'chungyak/scores/' + f.f + '.json').then(j => j.rows || []).catch(() => [])));
    return [].concat.apply([], all);
  }
  async function env(sc, a, IX) {
    const E = Object.assign(ENG(), { IX });
    const need = sc.need || [];
    const jobs = [];
    if (need.indexOf('cy') >= 0) { jobs.push(cyRows(a.csido || '서울특별시').then(r => { E.cyRows = r; })); jobs.push(cyNotices().then(r => { E.cyNotices = r; })); }
    if (need.indexOf('region') >= 0 && a.region && a.region.sd) jobs.push(getJ('rg' + a.region.sd, DATA + 'region/' + a.region.sd + '.json').then(j => { const g = j && j.gu && j.gu[a.region.code]; E.sup = g && g.sup ? { [a.region.code]: g.sup } : null; }).catch(() => {}));
    if (need.indexOf('jsafe') >= 0) { if (!root.JDJ_JSAFE) await script('assets/jsafe-core.js?v=5'); E.JS = root.JDJ_JSAFE; }
    if (need.indexOf('kk') >= 0 && a.danji) { if (!root.JDJ_KK) await script('assets/kk-core.js?v=1'); E.KK = root.JDJ_KK; jobs.push(getJ('kk', DATA + 'rent/kk.json').catch(() => getJ('kk2', BASE + 'data/kkang.json')).then(j => { E.kkData = j; }).catch(() => {})); }
    if (need.indexOf('units') >= 0) {   // 조건에 맞는 아파트 찾기: 지도와 같은 단지 자료 + 좌표(지도에 올라가는 단지만)
      const sd = ((IX && IX.sido) || []).find(x => x.name === ((a.region && a.region.sido) || '서울특별시'));
      if (sd) jobs.push(Promise.all([unitsOf(sd.id), xyOf(sd)]).then(async ([u, x]) => { if (!root.JDJ_REP) await script('assets/rep-core.js?v=2'); const gs = Object.keys(IX.sgg || {}).filter(c => IX.sgg[c].sido === sd.name), ra = await root.JDJ_REP.attach(u, gs, () => sd.id, root.JDJ_REP.webJ(DATA)); E.repLost = ra.lost; E.units = u; E.xy = x; E.sd = sd.id; E.MC = root.JDJ_MINE; }).catch(() => {}));
    }
    if (need.indexOf('temp') >= 0) jobs.push((async () => {   // 이번 주 시장 온도(공개 temp/index.json — 지도·브리핑·내 집과 같은 숫자·문장)
      if (!root.JDJ_TEMP) await script('assets/temp-core.js?v=1');
      const j = await getJ('temp', DATA + 'temp/index.json').catch(() => null);
      if (j && root.JDJ_TEMP) E.tempRef = root.JDJ_TEMP.refItem(j, a.region && a.region.code ? a.region.code : 'kr');
    })().catch(() => {}));
    if (need.indexOf('base') >= 0) jobs.push(getJ('offi', DATA + 'offi/index.json').then(j => { const s = j && j.rate && j.rate.base; if (s) { const ks = Object.keys(s).filter(k => /^\d{6}$/.test(k)).sort(); if (ks.length) E.base = { v: +s[ks[ks.length - 1]], at: ks[ks.length - 1] }; } }).catch(() => {}));
    await Promise.all(jobs);
    return E;
  }

  /* 칸 하나 그리기 */
  function fieldHtml(id, q, val, IX, S) {
    const memNote = S.from[id] ? `<p class="mem">✓ ${esc(S.from[id])}에서 가져온 값이에요. 바꿔도 돼요.</p>` : '';
    const hint = q.hint ? `<p class="h">${esc(q.hint)}</p>` : '';
    const lid = 'gq_' + id;
    if (q.type === 'money') {
      const v = val != null && val !== '' ? Number(val).toLocaleString('ko-KR') : '';
      return `<div class="gq" data-q="${id}"><label class="t" for="${lid}">${esc(q.t)}</label>${hint}<div class="unit"><input id="${lid}" type="text" inputmode="numeric" autocomplete="off" placeholder="예: 30000 또는 3억" value="${esc(v)}"><span>만 원</span></div><p class="pre" aria-live="polite">${v ? esc(C().won(+val)) : ''}</p>${memNote}</div>`;
    }
    if (q.type === 'num') return `<div class="gq" data-q="${id}"><label class="t" for="${lid}">${esc(q.t)}</label>${hint}<div class="unit"><input id="${lid}" type="number" inputmode="decimal" step="any" value="${esc(val != null ? val : (q.def != null ? q.def : ''))}"><span>${esc(q.unit || '')}</span></div>${memNote}</div>`;
    if (q.type === 'date') return `<div class="gq" data-q="${id}"><label class="t" for="${lid}">${esc(q.t)}</label>${hint}<input id="${lid}" type="date" min="1990-01-01" max="2100-12-31" value="${esc(val || '')}">${memNote}</div>`;
    if (q.type === 'choice' || q.type === 'yesno' || q.type === 'yesno3') {
      const opts = q.type === 'choice' ? q.opts : q.type === 'yesno' ? [['y', '예'], ['n', '아니요']] : [['y', '예'], ['n', '아니요'], ['?', '잘 모르겠어요']];
      const cur = val != null ? val : q.def;
      const cls = q.type === 'yesno' ? 'two' : q.type === 'yesno3' ? 'three' : '';
      return `<div class="gq" data-q="${id}" role="group" aria-labelledby="${lid}"><p class="t" id="${lid}">${esc(q.t)}</p>${hint}<div class="opts ${cls}">${opts.map(o => `<button type="button" data-v="${esc(o[0])}" aria-pressed="${String(cur) === String(o[0])}">${esc(o[1])}</button>`).join('')}</div>${memNote}</div>`;
    }
    if (q.type === 'region' || q.type === 'sido') {
      const sidos = (IX && IX.sido || []).slice().sort((x, y) => (['서울', '경기', '인천'].indexOf(x.short) + 10 || 99) - (['서울', '경기', '인천'].indexOf(y.short) + 10 || 99) || x.name.localeCompare(y.name, 'ko'));
      if (q.type === 'sido') return `<div class="gq" data-q="${id}"><label class="t" for="${lid}">${esc(q.t)}</label>${hint}<select id="${lid}"><option value="">시·도 고르기</option>${sidos.map(s => `<option value="${esc(s.name)}"${val === s.name ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>${memNote}</div>`;
      const sdName = val && val.sido ? val.sido : '';
      return `<div class="gq" data-q="${id}"><p class="t" id="${lid}">${esc(q.t)}</p>${hint}<div class="row2"><select aria-label="시·도" data-r="sd"><option value="">시·도</option>${sidos.map(s => `<option value="${esc(s.name)}"${sdName === s.name ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
        <select aria-label="시·군·구" data-r="g">${guOpts(IX, sdName, val && val.code)}</select></div>${memNote}</div>`;
    }
    if (q.type === 'danji') {
      const nm = val && val.apt ? val.apt : (S.q0 && S.q0.split(/\s+/).length <= 5 ? S.q0 : '');
      return `<div class="gq" data-q="${id}"><label class="t" for="${lid}">${esc(q.t)}</label>${hint}<div class="dj"><input id="${lid}" type="text" autocomplete="off" placeholder="예: 헬리오시티" value="${esc(nm)}"><button type="button" data-dj="find">찾기</button></div>
        <div class="djc" aria-live="polite">${val && val.apt ? `<button type="button" aria-pressed="true">${esc(val.apt)}<small>골랐어요${S.facts && S.facts.price ? ` · 최근 시세 ${esc(C().won(S.facts.price))}` : ''}</small></button>` : ''}</div>${memNote}</div>`;
    }
    if (q.type === 'houses') {
      const L = Array.isArray(val) && val.length ? val : [{}, {}];
      return `<div class="gq" data-q="${id}"><p class="t">${esc(q.t)}</p>${hint}<div class="hsl">${L.map((h, i) => houseHtml(h, i, IX)).join('')}</div>${L.length < 3 ? '<button type="button" class="add" data-hadd="1">집 한 채 더 넣기</button>' : ''}</div>`;
    }
    return '';
  }
  function guOpts(IX, sdName, code) {
    if (!IX || !sdName) return '<option value="">시·군·구</option>';
    const gs = Object.keys(IX.sgg).filter(c => IX.sgg[c].sido === sdName).sort((x, y) => IX.sgg[x].name.localeCompare(IX.sgg[y].name, 'ko'));
    return '<option value="">시·군·구</option>' + gs.map(c => `<option value="${c}"${c === code ? ' selected' : ''}>${esc(IX.sgg[c].name)}</option>`).join('');
  }
  function houseHtml(h, i, IX) {
    const N = 'ABC'[i], sidos = (IX && IX.sido || []);
    return `<div class="hs" data-h="${i}"><b>${N} 집</b>
      <div class="lb">지역</div><div class="row2"><select aria-label="${N} 집 시·도" data-hf="sd"><option value="">시·도</option>${sidos.map(s => `<option value="${esc(s.name)}"${h.region && h.region.sido === s.name ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><select aria-label="${N} 집 시·군·구" data-hf="g">${guOpts(IX, h.region && h.region.sido, h.region && h.region.code)}</select></div>
      <div class="lb">산 날(잔금일)</div><input type="date" aria-label="${N} 집 산 날" data-hf="acq" value="${esc(h.acq || '')}">
      <div class="row2"><div><div class="lb">산 가격(만 원)</div><input type="text" inputmode="numeric" aria-label="${N} 집 산 가격(만 원)" data-hf="acqp" value="${h.acqp ? Number(h.acqp).toLocaleString('ko-KR') : ''}"></div>
      <div><div class="lb">지금 시세(만 원)</div><input type="text" inputmode="numeric" aria-label="${N} 집 지금 시세(만 원)" data-hf="price" value="${h.price ? Number(h.price).toLocaleString('ko-KR') : ''}"></div></div>
      <div class="lb">공시가격(만 원, 선택 — 종부세 계산)</div><input type="text" inputmode="numeric" aria-label="${N} 집 공시가격(만 원)" data-hf="pub" value="${h.pub ? Number(h.pub).toLocaleString('ko-KR') : ''}"></div>`;
  }
  /* 금액 글자 → 만원: '30000', '3억 5천', '3억', '2,500' */
  function moneyIn(t) {
    t = String(t || '').trim(); if (!t) return null;
    if (/^[\d,]+(\.\d+)?$/.test(t)) return Math.round(parseFloat(t.replace(/,/g, '')));
    const m = C().moneys(t + (/[억천만]$/.test(t) ? '' : '만')); return m.length ? m[0].v : null;
  }

  function mountFlow(el) {
    if (!el) return;
    if (!on()) return false;
    css();
    const qs = new URLSearchParams(location.search), id0 = qs.get('s'), resume = qs.get('resume') === '1';
    Promise.all([load(), ix().catch(() => null)]).then(async ([D, IX]) => {
      let sc = D.sc.find(s => s.id === id0);
      const mem = memory(IX);
      if (!sc) { el.innerHTML = pickHtml(D); el.hidden = false; return; }
      const S = { sc, a: {}, from: {}, si: 0, facts: null, q0: '', done: false };
      /* 1) 이어서 하기 */
      const g = jget(KEY);
      if (resume && g && g.cur && g.cur.s === sc.id) { S.a = Object.assign({}, g.cur.a); S.si = g.cur.si || 0; if (S.a.region && S.a.region.code) S.a.region = regionOf(IX, S.a.region.code); }
      /* 2) 첫 화면에서 넘어온 문장·값 */
      let inp = null; try { inp = JSON.parse(sessionStorage.getItem(IN) || 'null'); sessionStorage.removeItem(IN); } catch (e) {}
      if (inp && Date.now() - (inp.t || 0) < 10 * 60e3) {
        S.q0 = inp.q || '';
        const asks = sc.ask || [];
        if (inp.slots) { if (inp.slots.region && IX) inp.slots.region = regionOf(IX, inp.slots.region.code) || inp.slots.region; const ap = C().apply(sc, inp.slots, S.a); S.a = ap.a; Object.assign(S.from, ap.from); }
        if (inp.a) ['myscore', 'area', 'endMonth'].forEach(k => { if (inp.a[k] != null) S.a[k] = inp.a[k]; });
        if (inp.a) { Object.keys(inp.a).forEach(k => { if (asks.indexOf(k) >= 0 && inp.a[k] != null && inp.a[k] !== '') { S.a[k] = k === 'region' && inp.a.region && inp.a.region.code ? regionOf(IX, inp.a.region.code) : inp.a[k]; if (inp.from && inp.from[k]) S.from[k] = inp.from[k]; } }); }
        if (inp.danji && asks.indexOf('danji') >= 0) { S.a.danji = inp.danji; S.from.danji = '찾은 단지'; }
      }
      if (sc.ext) {   // 재개발 예산·재건축 몸테크(assets/guide-redev.js) · 현금 + 대출 서울 아파트(assets/guide-budget.js): 즉답 + 카드 안 좁히는 질문
        if (!root.JDJ_GREDEV) await script('assets/guide-redev.js?v=6');
        if (sc.ext === 'budget' && !root.JDJ_GBUDGET) await script(XSRC.budget);
        if (!root.JDJ_LOAN) await warm();
        stat('guide_open', { s: sc.id, from: qs.get('from') || '' });
        if (sc.ext === 'budget' && root.JDJ_GBUDGET) return root.JDJ_GBUDGET.flow(el, gxH({ sc, head: headHtml(sc, D), slots: inp && inp.slots ? inp.slots : (inp && inp.q ? C().extract(inp.q, ctxOf(IX)) : null), inSt: inp && inp.nf, mem }, D, IX));
        if (sc.ext === 'redev' && root.JDJ_GREDEV) return root.JDJ_GREDEV.flow(el, gxH({ sc, head: headHtml(sc, D), slots: inp && inp.slots ? inp.slots : (inp && inp.q ? C().extract(inp.q, ctxOf(IX)) : null), inSt: inp && inp.nf, mem }, D, IX));
      }
      /* 3) 기억 */
      (sc.ask || []).forEach(k => { if ((S.a[k] == null || S.a[k] === '') && mem.m[k] != null) { S.a[k] = mem.m[k]; S.from[k] = mem.from[k]; } });
      /* 묻는 칸: 기억·문장으로 채운 칸은 건너뛰고(결과에서 고칠 수 있음), 나머지를 최대 4단계로 */
      const CYF = ['birth', 'married', 'homeown', 'deps', 'accd'];
      const todo = (sc.ask || []).filter(k => (S.a[k] == null || S.a[k] === '') && !(k === 'adj' && S.a.region && S.a.region.code) && !(S.a.myscore != null && CYF.indexOf(k) >= 0));   // 가점을 적어 주셨으면 가점 계산 질문은 건너뜀   // 조정대상지역은 지역 + 날짜로 자동(공고 이력)
      const per = Math.max(1, Math.ceil(todo.length / 4));
      S.steps = []; for (let i = 0; i < todo.length; i += per) S.steps.push(todo.slice(i, i + per));
      if (S.si > S.steps.length) S.si = S.steps.length;
      if (S.a.danji && !S.facts) S.facts = await danjiFacts(S.a.danji, IX);
      stat('guide_open', { s: sc.id, from: qs.get('from') || '' });
      el.hidden = false;
      render(el, S, D, IX);
    }).catch(() => { el.innerHTML = '<p class="gerr">길잡이 자료를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; el.hidden = false; });
    return true;
  }
  function pickHtml(D) {
    return `<div class="gflow"><h1>무엇이 고민이세요?</h1><p class="gsub">가장 가까운 고민을 골라 주세요.</p>${D.cats.map(c => `<p class="gsitq" style="margin:18px 0 6px;font-weight:800">${esc(c.t)}</p><div class="glist">${D.sc.filter(s => s.cat === c.id).map(s => `<a href="${esc(solveUrl(s.id))}"><span><b>${esc(s.t)}</b><small>${esc(s.sub || '')}</small></span><span class="go">›</span></a>`).join('')}</div>`).join('')}</div>`;
  }
  /** 자동으로 채울 수 있는 칸: 조정대상지역(지역 + 날짜) · 시세(단지) · 최우선변제 지역(서울) */
  function autoFill(S) {
    const a = S.a, E = ENG();
    if ((S.sc.ask || []).indexOf('adj') >= 0 && a.adj == null && a.region && a.acq && E.ADJ) {
      const sd = a.region.short === '서울' || a.region.short === '경기' ? a.region.short : '그 밖의 지역';
      const v = E.ADJ.isAdjusted(sd, a.region.name, a.acq, { code: a.region.code }); if (v === true || v === false) { a.adj = v ? 'y' : 'n'; S.from.adj = '국토교통부 조정대상지역 공고 이력'; }
    }
    if ((S.sc.ask || []).indexOf('szone') >= 0 && a.szone == null && a.region && /^11/.test(a.region.code)) { a.szone = 'seoul'; S.from.szone = '고른 지역'; }
    if (S.facts && S.facts.price) ['salep', 'kb', 'value'].forEach(k => { if ((S.sc.ask || []).indexOf(k) >= 0 && (a[k] == null || a[k] === '')) { a[k] = S.facts.price; S.from[k] = `${S.facts.apt} 최근 실거래 시세`; } });
  }
  function headHtml(sc, D) {
    return `<a class="gtochat" href="${esc(BASE + 'solve/?chat=1')}" style="float:right;font-size:13.5px;font-weight:800;color:#3730A3;text-decoration:none;min-height:40px;display:inline-flex;align-items:center">대화로 보기 ›</a><div class="ghd"><span class="k">${esc((D.cats.find(c => c.id === sc.cat) || {}).t || '')}</span>${sc.pri ? '<span class="k" style="background:#FBF5E3;color:#7A5C0F">자주 받는 고민</span>' : ''}</div><h1>${esc(sc.t)}</h1><p class="gsub">${esc(sc.sub || '')}</p>`;
  }
  function render(el, S, D, IX) {
    autoFill(S);
    const sc = S.sc, total = S.steps.length;
    while (S.si < total && S.steps[S.si].every(k => S.a[k] != null && S.a[k] !== '' && S.from[k] && /공고|시세|지역/.test(S.from[k]))) S.si++;   // 자동으로 채운 칸만 남은 단계는 건너뜀
    const head = headHtml(sc, D);
    const condOk = k => { const c = (sc.cond || {})[k]; return !c || c.slice(1).indexOf(String(S.a[c[0]])) >= 0; };   // 앞 답에 따라 필요 없는 질문은 건너뜀(예: 월세가 아니면 월세 금액)
    while (S.si < total && !S.steps[S.si].some(condOk)) S.si++;
    if (S.si < total) {
      const ids = S.steps[S.si].filter(condOk);
      el.innerHTML = `<div class="gflow">${head}<div class="gprog"><div class="bar"><i style="width:${Math.round(S.si / total * 100)}%"></i></div><b>${S.si + 1} / ${total}</b></div>
        ${ids.map(k => fieldHtml(k, D.q[k], S.a[k], IX, S)).join('')}
        <p class="gerr" role="alert"></p>
        <div class="gnav">${S.si > 0 ? '<button type="button" class="bk">이전</button>' : ''}<button type="button" class="nx">${S.si === total - 1 ? '해법 보기' : '다음'}</button></div></div>`;
      wire(el, S, D, IX, ids);
      return;
    }
    showResult(el, S, D, IX, head);
  }
  function wire(el, S, D, IX, ids) {
    const err = el.querySelector('.gerr');
    el.querySelectorAll('.gq').forEach(box => {
      const k = box.dataset.q, q = D.q[k];
      if (q.type === 'money') { const i = box.querySelector('input'), pre = box.querySelector('.pre'); i.addEventListener('input', () => { const v = moneyIn(i.value); pre.textContent = v != null ? C().won(v) : ''; }); }
      if (q.type === 'choice' || q.type === 'yesno' || q.type === 'yesno3') box.querySelector('.opts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; box.querySelectorAll('.opts button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
      if (q.type === 'region') { const sd = box.querySelector('[data-r="sd"]'), g = box.querySelector('[data-r="g"]'); sd.addEventListener('change', () => { g.innerHTML = guOpts(IX, sd.value, ''); }); }
      if (q.type === 'danji') {
        const inp = box.querySelector('input'), list = box.querySelector('.djc'), btn = box.querySelector('[data-dj]');
        let run = 0;
        const find = async () => {
          const t = inp.value.trim(), my = ++run; if (t.length < 2 || !root.JDJ_ASK) { list.innerHTML = '<p class="h">단지 이름을 두 글자 이상 넣어 주세요.</p>'; return; }
          list.innerHTML = '<p class="h">찾는 중이에요…</p>';
          let r = null; try { r = await root.JDJ_ASK.ask(t); } catch (e) { r = null; }
          if (my !== run) return;                                     // 더 새로 누른 찾기가 있으면 이 결과는 버림
          const c = []; (r && r.segs || []).forEach(s => { if (s.pick) c.push(s.pick); else (s.cands || []).forEach(x => c.push(x)); });
          if (!c.length) { list.innerHTML = '<p class="h">찾지 못했어요. 실거래 신고 이름처럼 넣어 보세요(예: 헬리오시티). 건너뛰어도 돼요.</p>'; return; }
          S._cands = c.slice(0, 6);
          list.innerHTML = S._cands.map((d, i) => `<button type="button" data-pick="${i}" aria-pressed="false">${esc(d.apt)}<small>${esc(d.dong)} · 최근 3년 거래 ${Number(d.n || 0).toLocaleString()}건</small></button>`).join('');
        };
        btn.addEventListener('click', find);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
        list.addEventListener('click', async e => {
          const b = e.target.closest('[data-pick]'); if (!b) return;
          list.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          run++;
          const d = S._cands[+b.dataset.pick]; S.a.danji = { sd: d.sd, code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt }; S.from.danji = '';
          if (!S.a.region && IX) S.a.region = regionOf(IX, d.code);
          b.querySelector('small').textContent = '시세·점수를 불러오는 중이에요…';
          S.facts = await danjiFacts(S.a.danji, IX);
          b.querySelector('small').textContent = S.facts && S.facts.price ? `골랐어요 · 최근 시세 ${C().won(S.facts.price)}` : '골랐어요';
        });
        if (S.q0 && S.q0.split(/\s+/).length <= 5 && !S.a.danji && root.JDJ_ASK) find();
      }
      if (q.type === 'houses') {
        box.addEventListener('change', e => { const s = e.target.closest('[data-hf="sd"]'); if (s) s.parentNode.querySelector('[data-hf="g"]').innerHTML = guOpts(IX, s.value, ''); });
        const add = box.querySelector('[data-hadd]'); if (add) add.addEventListener('click', () => { const n = box.querySelectorAll('.hs').length; if (n >= 3) return; box.querySelector('.hsl').insertAdjacentHTML('beforeend', houseHtml({}, n, IX)); if (n + 1 >= 3) add.remove(); });
      }
    });
    const read = () => {
      for (const k of ids) {
        const q = D.q[k], box = el.querySelector(`.gq[data-q="${k}"]`); let v = null;
        if (q.type === 'money') { v = moneyIn(box.querySelector('input').value); if (v == null && q.def != null) v = q.def; }
        else if (q.type === 'num') { const t = box.querySelector('input').value; v = t === '' ? (q.def != null ? q.def : null) : +t; }
        else if (q.type === 'date') { v = box.querySelector('input').value || null; if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = null; }
        else if (q.type === 'choice' || q.type === 'yesno' || q.type === 'yesno3') { const b = box.querySelector('[aria-pressed="true"]'); v = b ? b.dataset.v : null; }
        else if (q.type === 'sido') v = box.querySelector('select').value || null;
        else if (q.type === 'region') { const c = box.querySelector('[data-r="g"]').value; v = c ? regionOf(IX, c) : null; }
        else if (q.type === 'danji') v = S.a.danji || null;
        else if (q.type === 'houses') {
          v = [...box.querySelectorAll('.hs')].map(h => { const f = n => h.querySelector(`[data-hf="${n}"]`); const c = f('g').value; return { region: c ? regionOf(IX, c) : null, acq: f('acq').value, acqp: moneyIn(f('acqp').value), price: moneyIn(f('price').value), pub: moneyIn(f('pub').value) }; })
            .filter(h => h.acq && h.acqp && h.price);
          if (v.length < 2) { err.textContent = '두 채 이상, 집마다 산 날·산 가격·지금 시세를 넣어 주세요.'; return false; }
        }
        if (v === '?' ) v = null;
        if ((v == null || v === '') && !q.opt && q.type !== 'yesno3') { err.textContent = `‘${q.t}’에 답해 주세요.${q.type === 'danji' ? '' : ''}`; return false; }
        if (q.type === 'yesno3' && !box.querySelector('[aria-pressed="true"]')) { err.textContent = `‘${q.t}’에 답해 주세요. 모르면 ‘잘 모르겠어요’를 골라 주세요.`; return false; }
        S.a[k] = v == null ? (q.type === 'yesno3' ? '?' : '') : v; S.from[k] = '';
      }
      return true;
    };
    el.querySelector('.nx').addEventListener('click', () => { err.textContent = ''; if (!read()) return; S.si++; saveProgress(S); render(el, S, D, IX); window.scrollTo(0, 0); });
    const bk = el.querySelector('.bk'); if (bk) bk.addEventListener('click', () => { S.si = Math.max(0, S.si - 1); render(el, S, D, IX); });
  }

  async function showResult(el, S, D, IX, head) {
    el.innerHTML = `<div class="gflow">${head}<div class="gprog"><div class="bar"><i style="width:100%"></i></div><b>해법</b></div><p class="gsub">숫자를 계산하는 중이에요…</p></div>`;
    const sc = S.sc, a = Object.assign({}, S.a, { facts: S.facts });
    ['adj', 'oa', 'na'].forEach(k => { if (a[k] === '?') a[k] = null; });
    const E = await env(sc, a, IX);
    const r = C().solve(sc, a, E);
    if (r && r.need && r.need.length) {    // 계산에 더 필요한 칸이 있으면 한 단계 더 묻기
      S.steps.push(r.need.filter(k => D.q[k])); render(el, S, D, IX); return;
    }
    if (!r || r.err) { el.querySelector('.gsub').textContent = '계산하지 못했어요. 넣은 값을 한 번 더 확인해 주세요.'; return; }
    S.done = true; saveProgress(S);
    stat('guide_solve', { s: sc.id });
    if (r.mount === 'adcheck') {   // 받은 분양 광고 확인하기(bunyang/check/)와 같은 화면 조각 — 같은 글이면 같은 결과
      el.innerHTML = `<div class="gflow">${head}<div class="gprog"><div class="bar"><i style="width:100%"></i></div><b>해법</b></div><div id="gAdc"></div>${next3Html(sc, a, D, r)}${afterHtml(sc, D)}
        <p class="gdis">${esc(site())}는 공공데이터와 법령을 정해진 규칙으로 계산해 보여 드리는 정보 제공 서비스이며, 특정 분양을 권하거나 말리지 않아요. 분양 조건은 입주자모집공고문과 분양 계약서가 최종 기준이에요.</p></div>`;
      try { if (!root.JDJ_ADCHKV) await script(XSRC.adcheck); root.JDJ_ADCHKV.mount(el.querySelector('#gAdc'), { base: BASE, from: 'guide' }); }
      catch (e) { el.querySelector('#gAdc').innerHTML = `<p class="gerr">화면을 불러오지 못했어요. <a href="${esc(BASE + 'bunyang/check/')}">받은 분양 광고 확인하기</a>에서 열어 주세요.</p>`; }
      return;
    }
    el.innerHTML = `<div class="gflow">${head}<div class="gprog"><div class="bar"><i style="width:100%"></i></div><b>해법</b></div>
      ${cardHtml(r, D, S)}${fbHtml(sc.id, 'solve')}${next3Html(sc, a, D, r)}${afterHtml(sc, D)}
      <p class="gdis">${esc(site())}는 공공데이터와 법령을 정해진 규칙으로 계산해 보여 드리는 정보 제공 서비스이며, 특정 부동산의 매수·매도를 권유하지 않아요. 세금·법률·대출의 최종 판단은 자격 있는 전문가와 확인해 주세요.</p></div>`;
    el.querySelector('[data-edit]') && el.querySelector('[data-edit]').addEventListener('click', () => { S.si = 0; S.done = false; S.steps = [(sc.ask || []).slice()].reduce((acc, all) => { const per = Math.max(1, Math.ceil(all.length / 4)); for (let i = 0; i < all.length; i += per) acc.push(all.slice(i, i + per)); return acc; }, []); render(el, S, D, IX); window.scrollTo(0, 0); });
    el.querySelectorAll('[data-save]').forEach(x => x.addEventListener('click', () => saveFor(x.dataset.save, S.a)));
    fbWire(el);
  }
  /** 표(여러 개) — 칸 값이 {t, href} 면 링크, {t, g} 면 판정 색 */
  function tablesHtml(T, lim) {
    return (T || []).map(tb => { const rows = lim ? tb.rows.slice(0, lim) : tb.rows;
      return `<div class="gtw"><h3 class="gtt">${esc(tb.title)}</h3>${tb.note ? `<p class="gtn">${esc(tb.note)}</p>` : ''}<div class="gts"><table class="gtbl gtbl2"><thead><tr>${tb.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((c, ci) => {
        const l = ` data-l="${esc(tb.head[ci] || '')}"`;
        if (c && typeof c === 'object') return c.href ? `<td${l}><a href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.t)}</a></td>` : `<td${l}><span class="gg ${esc(c.g || '')}">${esc(c.t)}</span></td>`;
        return `<td${l}>${esc(c)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>${lim && tb.rows.length > lim ? `<p class="gtn">외 ${tb.rows.length - lim}줄은 ‘자세히’에서 볼 수 있어요.</p>` : ''}</div>`; }).join('');
  }
  /** '같은 조건으로 검색 화면에서 보기'(길잡이 = 조건 검색 화면의 지름길 — 같은 계산·같은 결과) r.same = {t, s, href} */
  /* x.ss = [이 탭 저장 이름, 값] — 금액처럼 주소에 넣지 않을 값은 누를 때 이 탭(sessionStorage)에만 남겨 화면이 한 번 읽어요(전세 안전 점검 jdj_jsafe) */
  function sameHtml(x) { return x && x.href ? `<a class="gsame" href="${esc(/^https?:/.test(x.href) || x.href.indexOf(BASE) === 0 ? x.href : BASE + x.href)}"${x.ss ? ` data-ssk="${esc(x.ss[0])}" data-ssv="${esc(JSON.stringify(x.ss[1]))}"` : ''} data-track="guide_same"><span><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></span><span class="go" aria-hidden="true">›</span></a>` : ''; }
  if (root.document) root.document.addEventListener('click', e => { const x = e.target && e.target.closest ? e.target.closest('a[data-ssk]') : null; if (x) { try { root.sessionStorage.setItem(x.dataset.ssk, x.dataset.ssv); } catch (e2) {} } }, true);
  function cardHtml(r, D, S) {
    const nums = (r.nums || []).map(n => `<div><small>${esc(n.k)}</small><b>${esc(n.v)}</b>${n.s ? `<span>${esc(n.s)}</span>` : ''}</div>`).join('');
    const tbl = r.table ? `<table class="gtbl"><thead><tr>${r.table.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.table.rows.map(row => `<tr>${row.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    const ref = r.ref && r.ref.length ? `<div class="gref"><h3>참고 · 과거 성적이 확인된 점수와 실거래 흐름</h3><ul>${r.ref.map(x => `<li><b>${esc(x.k)}: ${esc(x.v)}</b><small>${esc(x.s || '')}</small></li>`).join('')}</ul><p>지난 자료로 계산한 값이에요. 앞으로의 가격을 약속하지 않아요.</p></div>` : '';
    const info = r.info && r.info.length ? `<ul class="ginfo">${r.info.map(x => { const s = D.src[x.src] || {}; return `<li><span class="bd ${x.ok ? 'ok' : 'no'}">${x.ok ? '법령 확인' : '확인 필요'}</span>${esc(x.t)} ${s.url ? `<a href="${esc(srcUrl(s.url))}" target="_blank" rel="noopener">근거 ›</a>` : ''}</li>`; }).join('')}</ul>` : '';
    const memo = Object.keys(S.from).filter(k => S.from[k] && (S.sc.ask || []).indexOf(k) >= 0).map(k => `${LBL[k] || D.q[k].t.replace(/[?？]$/, '').slice(0, 18)} ← ${S.from[k]}`);
    return `<section class="gcard" aria-labelledby="gHead"><span class="gk">해법</span><h2 id="gHead">${esc(r.head)}</h2>
      ${tablesHtml(r.tables)}${sameHtml(r.same)}${nums ? `<div class="gnums">${nums}</div>` : ''}${tbl}${ref}${info}
      ${r.warn && r.warn.length ? `<div class="gwarn"><h3>손해 피하는 주의점</h3><ul>${r.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      <p class="gnote">계산에 넣은 값: ${esc(r.note || '')}${memo.length ? `<br>미리 채운 값: ${esc(memo.join(' · '))}` : ''} <button type="button" data-edit="1">값 고치기</button></p>
      <details class="gsrc"><summary>출처 ${(r.src || []).length}개 보기</summary><ul>${(r.src || []).map(k => D.src[k]).filter(Boolean).map(s => `<li><a href="${esc(srcUrl(s.url))}" target="_blank" rel="noopener">${esc(s.nm)}</a></li>`).join('')}</ul></details></section>`;
  }
  const LBL = { danji: '단지', region: '지역', own: '보유 주택', cash: '가진 돈', income: '연 소득', debt: '다른 대출', price: '집값', acq: '산 날', adj: '조정대상지역', rs: '전입일', acqp: '취득가', salep: '팔 가격', newd: '새 집 잔금일', end: '만기일', dep: '보증금', kb: '시세', value: '시가', szone: '지역 구분', csido: '청약 지역', birth: '생년월일', married: '혼인', homeown: '주택 보유', deps: '부양가족', accd: '통장 가입일', work: '직장 지역', kids: '자녀', newly: '신혼', mdate: '이사 날짜', regd: '등록일' };
  const srcUrl = u => /^https?:/.test(u) ? u : BASE + u;
  /* 다음 단계 3개: 값 채운 계산기 · 알림 켜기 · 확인된 전문가(세금·법률·대출) 또는 이사 견적 */
  function expertLink(kind) {
    const SITE = root.JDJ_SITE || {}, nm = { tax: '세무사', legal: '법무사', loan: '대출상담사', redev: '재개발 전문가' }[kind] || '부동산 전문가';
    const c = { tax: 'tax', legal: 'legal', loan: 'loan', redev: 'redev' }[kind] || 'buy';
    if (SITE.COUNSEL_ENABLED === true) return { t: `확인된 ${nm}에게 물어보기`, s: '자격을 확인한 전문가만 답해요', href: BASE + 'counsel/pros/?c=' + c, k: 'pro' };
    return { t: `${nm} 상담 연결`, s: '카카오톡으로 상담을 신청해요', href: 'https://pf.kakao.com/_UxnzuV', k: 'pro', ext: 1 };
  }
  function hrefOf(n, a, sc0) {
    if (n.href === '{mine}') return a.facts && a.facts.mine ? a.facts.mine : BASE + 'mine/';
    if (n.href === '{switch}') { const d = a.danji; return BASE + 'switch/' + (d && d.sd ? `?sd=${encodeURIComponent(d.sd)}&d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}${a.facts && a.facts.band ? '&b=' + encodeURIComponent(a.facts.band) : ''}` : ''); }
    const h = C().linkFill(n, a, Object.assign(ENG(), { today: todayKst() }), sc0);   // 세금·청약 화면이 읽는 값까지 채움(assets/guide-core.js linkFill)
    return /^https?:/.test(h) ? h : BASE + h;
  }
  function next3Html(sc, a, D, r) {
    const SITE = root.JDJ_SITE || {}, nx = (sc.next || []).filter(n => n.k !== 'move' || SITE.MOVE_ENABLED === true || preview()).map(n => n.k === 'pro' ? Object.assign(expertLink(n.pro), { main: false }) : n);
    const calc = nx.find(n => n.k === 'calc'), alert = nx.find(n => n.k === 'alert'), mv = nx.find(n => n.k === 'move'), pro = sc.expert ? expertLink(sc.expert) : nx.find(n => n.k === 'pro');
    let out = [calc, alert, pro || mv].filter(Boolean);
    nx.forEach(n => { if (out.length < 3 && out.indexOf(n) < 0) out.push(n); });
    out = out.slice(0, 3);
    if (r.expertMain && pro) out = [pro].concat(out.filter(x => x !== pro));
    const IC = { calc: '계', alert: '알', pro: '전', move: '이' }, SUB = { calc: '넣은 값을 채워서 열어요', alert: '놓치기 전에 먼저 알려 드려요', move: '제휴 이사업체 견적을 비교해요' };
    return `<section class="gn3" aria-label="다음 단계"><h3>다음 단계</h3><ol>${out.map((n, i) => `<li><a class="${i === 0 ? 'main' : ''}" href="${esc(n.ext ? n.href : hrefOf(n, a, sc.id))}"${n.ext ? ' target="_blank" rel="noopener"' : ''}${n.save ? ` data-save="${esc(n.save)}"` : ''} data-track="guide_next_${esc(sc.id)}_${esc(n.k)}"><span class="ic" aria-hidden="true">${IC[n.k] || '›'}</span><span><b>${esc(n.t)}</b><small>${esc(n.s || (n.k === 'calc' && !(n.tax || n.save || /\{/.test(n.href || '')) ? '계산기로 바로 이동해요' : SUB[n.k]) || '')}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join('')}</ol></section>`;
  }
  /** 값을 채워서 기존 계산기로: 그 계산기가 읽는 이 기기 저장값에 넣음(금액은 이 기기에만) */
  function saveFor(kind, a) {
    if (kind === 'fin') { const cur = jget('jdj_fin') || {}; if (a.income != null) cur.i = +a.income; if (a.cash != null || a.dep != null) cur.c = (+a.cash || 0) + (+a.dep || 0); if (a.debt != null) cur.d = +a.debt || 0; ls.set('jdj_fin', JSON.stringify(cur)); }
    if (kind === 'cy') { const cur = jget('jdj_cy') || {}; if (a.birth) cur.birth = a.birth; if (a.married) cur.married = a.married === 'y'; if (a.homeown) cur.own = a.homeown === 'y'; if (a.deps != null) cur.deps = +a.deps || 0; if (a.accd) cur.accDate = a.accd; ls.set('jdj_cy', JSON.stringify(cur)); }
  }
  function afterHtml(sc, D) {
    const ids = D.sc.filter(s => s.cat === sc.cat && s.id !== sc.id).slice(0, 3);
    if (!ids.length) return '';
    return `<section class="gnx" style="padding:0;margin:22px 0 0"><h2 style="margin:0 0 8px;font-size:17px;font-weight:900">이어서 하면 좋은 것</h2><ol style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${ids.map((s, i) => `<li><a class="gchip" style="display:flex;width:100%;box-sizing:border-box;border-radius:14px;min-height:52px" href="${esc(solveUrl(s.id, '&from=after'))}">${i + 1}. ${esc(s.t)}</a></li>`).join('')}</ol></section>`;
  }


  /* ---------- 대화로 묻고 답하기(solve/?chat=1) ----------
     집예보 상담사처럼 말풍선으로 하나씩 되묻고, 답할 때마다 결과 미니 카드를 새로 보여 줘요. 규칙 기반(guide-core chatStart·chatAnswer·chatNext).
     대화 기록(금액 포함)은 이 기기(localStorage jdj_guide_chat)에만 — 새로 고침해도 이어져요. [처음부터] · [양식으로 보기] */
  const CK = 'jdj_guide_chat', CIN = 'jdj_guide_chat_in';
  const CHAT_CSS = `
.gchat{max-width:680px;margin:0 auto;padding:6px 16px 0;display:flex;flex-direction:column;min-height:calc(100vh - 140px)}
.gch-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0 10px}.gch-hd b{font-size:18px;font-weight:900;margin-right:auto}
.gch-hd button,.gch-hd a{font:inherit;font-size:13.5px;font-weight:800;min-height:44px;padding:0 12px;border-radius:999px;border:1.5px solid #D4D1F5;background:#fff;color:#3730A3;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.gch-log{flex:1;display:flex;flex-direction:column;gap:10px;padding-bottom:12px}
.gb{max-width:88%;padding:11px 14px;border-radius:18px;font-size:15.5px;line-height:1.55;word-break:keep-all;white-space:pre-line}
.gb.me{align-self:flex-end;background:#4338CA;color:#fff;border-bottom-right-radius:6px}
.gb.bot{align-self:flex-start;background:#F2F4F6;color:#191F28;border-bottom-left-radius:6px}
.gb.bot .who{display:block;font-size:12px;font-weight:800;color:#5B3FB0;margin-bottom:2px}
.gb .gwhy{display:block;margin-top:6px;font-size:13px;line-height:1.5;color:#4E5968;white-space:normal}
.gb.card{background:#fff;border:2px solid #4338CA;max-width:96%;white-space:normal}
.gb.card h3{margin:0 0 6px;font-size:16.5px;font-weight:900;line-height:1.45}.gb.card .mtip{margin:6px 0;font-size:13px;line-height:1.55;color:#333D4B;background:#F2F6FF;border-radius:10px;padding:7px 10px;word-break:keep-all}.gb.card .mtip b{color:#2F6BFF;margin-right:4px}.gb.card .msr{margin:4px 0 6px;font-size:12px;color:#6B7684;line-height:1.5;overflow-wrap:anywhere}.gb.card .msr a{color:#4E5968}.gb.card .exn{margin:0 0 6px;font-size:12.5px;color:#7A5C0F;background:#FBF8EF;border-radius:8px;padding:5px 8px}
.gb.card .mn{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}.gb.card .mn div{background:#F5F4FD;border-radius:10px;padding:8px}.gb.card .mn small{display:block;font-size:12px;color:#4E5968}.gb.card .mn b{display:block;font-size:15.5px;font-weight:900}
.gb.card ul{list-style:none;margin:6px 0 0;padding:0;font-size:13.5px}.gb.card li{padding:5px 0;border-bottom:1px solid #EEF1F5;display:flex;gap:8px}.gb.card li span{margin-left:auto;font-weight:800;white-space:normal;text-align:right;overflow-wrap:anywhere;word-break:keep-all;min-width:0}.gb.card li{min-width:0}.gb.card li.st{display:block}.gb.card li.st b{display:block;font-weight:800;overflow-wrap:anywhere;word-break:keep-all}.gb.card li.st span{display:block;margin:2px 0 0;text-align:left;font-weight:600;color:#4E5968;white-space:normal;overflow-wrap:anywhere;word-break:keep-all}.gb.card{max-width:100%;overflow-wrap:anywhere}
.gb.card .ac{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.gb.card .ac a{font-size:13.5px;font-weight:800;min-height:40px;padding:0 12px;border-radius:10px;border:1.5px solid #D4D1F5;color:#3730A3;text-decoration:none;display:inline-flex;align-items:center}.gb.card .ac a.p{background:#4338CA;color:#fff;border-color:#4338CA}
.gqk{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start;max-width:96%}.gqk button{font:inherit;font-size:14px;font-weight:800;min-height:44px;padding:0 14px;border-radius:999px;border:1.5px solid #C9C6F2;background:#fff;color:#3730A3;cursor:pointer}
.gch-in{position:sticky;bottom:0;background:#fff;padding:10px 0 calc(10px + env(safe-area-inset-bottom));border-top:1px solid #EEF1F5;display:flex;gap:8px;z-index:5}
.gch-in input{flex:1;min-width:0;font:inherit;font-size:16px;min-height:50px;padding:0 14px;border:1.5px solid #D4D1F5;border-radius:14px}.gch-in button{font:inherit;font-weight:800;min-height:50px;padding:0 18px;border:0;border-radius:14px;background:#4338CA;color:#fff;cursor:pointer}
.gtyping{align-self:flex-start;color:#6B7684;font-size:13px}
.gch-log>*{scroll-margin-bottom:96px;scroll-margin-top:84px}
.gday{align-self:center;display:flex;align-items:center;gap:8px;width:100%;color:#6B7684;font-size:12.5px;font-weight:700;margin:6px 0 2px}.gday:before,.gday:after{content:'';flex:1;height:1px;background:#E5E8EB}
.gb.flash{animation:gflash 2.4s ease-out}@keyframes gflash{0%,40%{box-shadow:0 0 0 3px #F5C77E}100%{box-shadow:0 0 0 0 transparent}}
.gch-ai{margin:-4px 0 10px;font-size:12.5px;line-height:1.5;color:#4E5968;background:#F5F4FD;border-radius:10px;padding:6px 10px}
.gch-pn{margin:6px 2px 0;font-size:12px;line-height:1.5;color:#6B7684}.gch-pn a{color:inherit;text-decoration:underline}
body.gchat-on .jtab{display:none!important}body.gchat-on .foot{display:none}
@media(max-width:600px){.gchat{min-height:calc(100vh - 120px);padding:4px 12px 0}.gch-in{position:fixed;left:0;right:0;bottom:0;padding:8px 12px calc(8px + env(safe-area-inset-bottom));box-shadow:0 -2px 10px rgba(0,0,0,.05)}.gch-log{padding-bottom:84px}}
@media(min-width:900px){.gchat{border:1px solid #E5E8EB;border-radius:22px;margin-top:10px;padding:10px 20px 0;box-shadow:0 4px 20px rgba(25,31,40,.06)}}`;
  function chatCss() { css(); if (document.getElementById('gdChatCss')) return; const x = document.createElement('style'); x.id = 'gdChatCss'; x.textContent = CHAT_CSS; document.head.appendChild(x); }
  function miniCard(c, links, D) {
    if (!c) return '';
    /* 출처·기준일 한 줄(내 비서 300문항 채점 12/5 — 대화 카드에 근거·기준일이 없었음) */
    const s0 = D && D.src ? (c.src || []).map(k => D.src[k]).filter(Boolean)[0] : null;
    const meta = s0 || c.asOf ? `<p class="msr">${s0 ? `출처: <a href="${esc(/^https?:/.test(s0.url) ? s0.url : BASE + s0.url)}" target="_blank" rel="noopener">${esc(s0.nm)}</a>${(c.src || []).length > 1 ? ` 외 ${(c.src || []).length - 1}개` : ''}` : ''}${s0 && c.asOf ? ' · ' : ''}${c.asOf ? esc(c.asOf) : ''}</p>` : '';
    const nums = (c.nums || []).slice(0, 4).map(n => `<div><small>${esc(n.k)}</small><b>${esc(n.v)}</b></div>`).join('');
    const tb = (c.tables || [])[0], ki = tb ? (tb.head.indexOf('판정') >= 0 ? tb.head.indexOf('판정') : tb.head.length - 1) : 0, cv = x => x && typeof x === 'object' ? x.t : (x == null ? '' : x);
    const rows = tb ? tb.rows.slice(0, 4).map(r => `<li>${esc(cv(r[0]))}<span>${esc(cv(r[ki]))}</span></li>`).join('') : '';
    /* stack: 줄마다 이름 위·값 아래(지역 순위 — 대표 12/12 09:55 휴대폰에서 값이 카드 밖으로 넘치던 것), 5줄까지 */
    const PLk = root.JDJ_PLINK, nmOf = (r, i) => { const l = PLk && Array.isArray(c.places) && c.places.length === c.ex2.length ? PLk.linkOf(c.places[i]) : null; return l && l.href ? `<a class="hy-tgo" href="${esc(BASE + l.href)}"${l.paddr ? ` data-paddr="${esc(l.paddr)}"` : ''} data-track="guide_card_go">${esc(r[0])}\u00a0›</a>` : esc(r[0]); };   // 줄의 부동산 → 상세 화면
    const ex = (c.ex2 || []).slice(0, c.stack ? 5 : 4).map((r, i) => c.stack ? `<li class="st"><b>${nmOf(r, i)}</b><span>${esc(r[1])}</span></li>` : `<li>${nmOf(r, i)}<span>${esc(r[1])}</span></li>`).join('');
    /* 답 끝 '알아 두면 좋은 개념' 한 줄(아이디어 ⑦ — assets/asst-concept.js 가 고른 것만) */
    const tip = c.tip && c.tip.n && c.tip.t ? `<p class="mtip"><b>알아 두면 좋은 개념</b>${esc(c.tip.n)} — ${esc(c.tip.t)}</p>` : '';
    /* calc #411(대표 12/20): 최근 계약 5건·기간별 거래 수·3.3㎡당 표 + [최근 거래 더 보기](공용 trades/ — assets/trade-list.js 가 있는 화면에서만) */
    /* 대표 12/24 22:17: 기간별 표는 최근 1개월만 펼치고 나머지는 [다른 기간 보기] · 칸 두 줄 · 기간 고르기 단추 — 내 비서 답과 같은 공용 함수(trade-list foldHtml) */
    const TLm = root.JDJ_TLIST; if (TLm && TLm.FOLD_CSS && typeof document !== 'undefined' && !document.getElementById('tl-fold-css')) { const st = document.createElement('style'); st.id = 'tl-fold-css'; st.textContent = TLm.FOLD_CSS; document.head.appendChild(st); }
    const trH = TLm && Array.isArray(c.trades) ? c.trades.map(g => TLm.foldHtml ? `<div class="hy-trades">${TLm.foldHtml(g, esc, { wcls: 'hy-tw', ncls: 'msr', href: u => BASE + u })}${g.href && TLm.HREF_RE.test(g.href) ? `<div class="ac"><a class="p" href="${esc(BASE + g.href)}" data-track="asst_trade_all">${esc(g.label)} ›</a></div>` : ''}</div>` : `<div class="hy-trades hy-tw"><table class="hy-t hy-t2"><caption>${esc(g.cap)}</caption><thead><tr>${g.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${g.rows.map(r => `<tr>${r.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table>${g.note ? `<p class="msr">${esc(g.note)}</p>` : ''}${g.href && TLm.HREF_RE.test(g.href) ? `<div class="ac"><a class="p" href="${esc(BASE + g.href)}" data-track="asst_trade_all">${esc(g.label)} ›</a></div>` : ''}</div>`).join('') : '';
    return `<h3>${esc(c.head)}</h3>${c.ex ? `<p class="exn">${esc(c.ex)}</p>` : ''}${nums ? `<div class="mn">${nums}</div>` : ''}${rows || ex ? `<ul>${rows || ex}</ul>` : ''}${trH}${tip}${meta}<div class="ac">${(links || []).map((l, i) => `<a class="${i === 0 ? 'p' : ''}" href="${esc(l.href)}"${l.ext ? ' target="_blank" rel="noopener"' : ''}>${esc(l.t)} ›</a>`).join('')}</div>`;
  }
  /** 대화창. o(선택 — 내 비서 화면이 씀): {ck 기기 저장 키, keep()=false 면 대화 기록을 저장하지 않음, noAI 외부 AI 끔, noMiss 못 알아들은 문장 서버 기록 안 함,
      title 머리 글, head 머리 오른쪽 추가 HTML, pre() 대화 맨 위에 먼저 그릴 HTML(비서가 먼저 건 말), greet {t, quick} 첫인사, noScrollFirst,
      store {load()→{st, log}, save(st, log)} 대화 줄을 부르는 쪽이 저장(내 비서 — 상한·기간은 그쪽), render(m) 비서 메시지 등 직접 그릴 줄(HTML 또는 null),
      onTurn(새 줄들, 상태) 한 번 묻고 답한 뒤, days 날짜 구분선, noTools 머리의 [양식]·[처음부터] 숨김, ph 입력칸 안내 글}
      돌려줌: 붙였으면 {repaint, send, push(줄들), clear(), log(), find(id)}(참), 꺼져 있으면 false */
  function mountChat(el, o) {
    o = o || {};
    if (!el || !(on() || o.force)) return false;
    const CKx = o.ck || CK, keep = () => !o.keep || !!o.keep(), AI = () => !o.noAI && aiOn();
    chatCss(); document.body.classList.add('gchat-on');   // 대화 중에는 아래 탭 줄을 숨겨 입력창이 가려지지 않게
    let ST = null, LOG = [];
    const AI_WAIT = 12000, AI_WAIT_LONG = 40000;   // 12/12 대표 '서울에서 제일 비싼 건물은?' — 카드 없는 질문은 실제 AI 를 40초까지 기다림(20초면 구글 서버 p95 22~24초라 규칙 답으로 몰래 바뀌던 것)   // v20 실제 AI 답을 화면이 기다리는 최대 시간(그 뒤엔 먼저 보여 준 카드·규칙 답으로 마무리)
    const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    /* 대화 기록은 이 기기에만 30일 — 지난 기록은 읽지 않고 바로 지움(개인정보처리방침 '대화 기록'과 같은 기간) */
    if (o.store) { try { const sv = o.store.load() || {}; ST = sv.st || null; LOG = Array.isArray(sv.log) ? sv.log : []; } catch (e) {} }
    else try { if (!keep()) throw 0; const sv = jget(CKx), now = Date.now(); if (sv && sv.st && now - (sv.t || 0) < 30 * 864e5) { ST = sv.st; LOG = (sv.log || []).map(m => m && !m.at ? Object.assign(m, { at: sv.t || now }) : m).filter(m => m && m.at >= now - 30 * 864e5); } else if (sv) ls.del(CKx); } catch (e) {}
    /* 대화 기록은 줄마다 30일(at) — 계속 대화해도 30일 지난 줄은 지움(개인정보처리방침 '대화 기록 30일') */
    const KEEP = 30 * 864e5;
    const fresh = (list, now) => (list || []).filter(m => m && (m.at || 0) >= now - KEEP);
    const save = () => { if (o.store) { const now = Date.now(); LOG.forEach(m => { if (m && !m.at) m.at = now; if (m && !m.id) m.id = uid(); }); try { o.store.save(ST, LOG.filter(m => m && !m.typing)); } catch (e) {} return; }
      if (!keep()) { ls.del(CKx); return; } const now = Date.now(); LOG.forEach(m => { if (m && !m.at) m.at = now; }); LOG = fresh(LOG, now); ls.set(CKx, JSON.stringify({ st: ST, log: LOG.slice(-60), t: now })); };
    /* 열 때 30일 지난 줄을 걸렀으면 기기 저장소에도 바로 반영(보기만 하고 나가도 지워지게) */
    if (!o.store) try { const sv0 = keep() ? jget(CKx) : null; if (ST && sv0 && Array.isArray(sv0.log) && sv0.log.length !== LOG.length) save(); } catch (e) {}
    el.innerHTML = `<div class="gchat"><div class="gch-hd"><b>${esc(o.title || site() + ' 길잡이')}</b>${o.head || ''}${o.noTools ? '' : '<a href="#" data-form="1">양식으로 보기</a><button type="button" data-reset="1">처음부터</button>'}</div>${AI() ? `<p class="gch-ai">AI가 질문을 이해하는 데 도움을 받아요. 숫자는 ${esc(site())} 계산이에요</p>` : ''}
      <div class="gch-log" aria-live="polite"></div><form class="gch-in" novalidate><label for="gcIn" style="position:absolute;left:-9999px">답 입력</label><input id="gcIn" type="text" autocomplete="off" enterkeyhint="send" placeholder="${esc(o.ph || '자유롭게 적어 주세요')}"><button type="submit">보내기</button></form>${(o.voiceFrom || 'chat') === 'chat' && !AI() ? `<p class="gch-pn">이 대화는 이 기기 안에서 계산해요. 외부 AI로 보내지 않고, 대화는 이 기기에만 30일 남아요 · <a href="${BASE}privacy/">개인정보처리방침</a></p>` : ''}</div>`;
    /* ↑ 길잡이(solve 대화 — voiceFrom 'chat', 외부 AI 꺼짐) 입력창 아래 처리 안내 한 줄(12/25 #654 전수 점검: 홈·내 비서는 외부 AI, 길잡이는 기기 안 — 화면마다 실제 경로대로) */
    el.hidden = false;
    const log = el.querySelector('.gch-log'), inp = el.querySelector('input');
    /* 말로 묻기(대표 결정 2026-12-02): 말한 문장을 그대로 보내고, 이번에 새로 나온 답(글·계산 카드 숫자)만 소리로 읽음 — '글만' 방식이면 읽지 않음 */
    /* 말한 글은 입력칸에 먼저 보여 주고 [보내기]를 눌러야 보냄(voice.js — 대표 12/25 20:04). o.voiceIn: 입력줄 안에 상태 줄(내 비서 — 휴대폰은 입력줄이 화면 아래 고정이라 바깥에 두면 안 보임) */
    if (root.JDJ_VOICE) root.JDJ_VOICE.attach({ form: el.querySelector('form'), input: inp, from: o.voiceFrom || 'chat', base: BASE, barAfter: el.querySelector('.gch-hd'), barInside: !!o.voiceIn, showUnsupported: !!o.voiceIn,
      onVoice: async v => { inp.value = ''; const n0 = LOG.length; TYPED = 1; await send(v); return root.JDJ_VOICE.fromChat(LOG.slice(n0)); } });
    const DD = { D: null, IX: null };
    let painted = 0;
    const dayOf = at => { const d = new Date((at || Date.now()) + 9 * 3600e3); return d.toISOString().slice(0, 10); };
    const dayKo = iso => { const d = new Date(iso + 'T00:00:00Z'); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${'일월화수목금토'[d.getUTCDay()]}요일`; };
    /* 단추(quick)는 마지막 말에만 — 뒤에 붙는 맞춤 소식 제안(offer)·챙겨 줘(care) 카드는 건너뛰고 그 앞 말까지(청약 가점 결과의 '넣을 만한 청약 보기' 단추가 제안 카드에 가려 사라지던 것) */
    const qLast = () => { let k = LOG.length - 1; while (k > 0 && LOG[k] && (LOG[k].offer || LOG[k].care || LOG[k].pzOnly)) k--; return k; };   // 맨 아래 [아까 ○○ 이어서 하기] 단추 줄(pzOnly)도 건너뜀
    let BUSY = 0;   // 답을 만드는 중(접수 표시용)
    function paint(noScroll) {
      let lastDay = '';
      const one = (m, i) => { const h = o.render ? o.render(m, i, LOG) : null; if (h != null) return h; return m.who === 'me' ? `<div class="gb me">${esc(m.t)}</div>`
        : m.join ? (root.JDJ_JOIN ? root.JDJ_JOIN.html(m.join, BASE) : '')   /* 가치 순간 가입 한 줄(assets/join-nudge.js) — 회원·닫음·로그인 꺼짐이면 빈칸 */
        : m.pzOnly ? (m.pz ? `<div class="gqk gpz"><button type="button" data-qv="^rs:${esc(m.id || '')}">아까 ${esc(m.pzt || '하던 얘기')} 이어서 하기</button></div>` : '')
        : m.card ? `<div class="gb bot card">${miniCard(m.card, m.links, DD.D)}${i === LOG.length - 1 || LOG.slice(i + 1).every(x => x.who === 'bot') ? fbHtml(m.sid || 'chat', 'top') : ''}</div>`
        : `<div class="gb bot"><span class="who">${esc(o.who || site())}</span>${esc(m.t)}${m.why ? `<small class="gwhy">${esc(m.why)}</small>` : ''}</div>${m.pz ? `<div class="gqk"><button type="button" data-qv="^rs:${esc(m.id || '')}">이어서 하기</button></div>` : ''}${m.quick && i === qLast() ? `<div class="gqk">${m.quick.map(qv => `<button type="button" data-qv="${esc(qv[0])}">${esc(qv[1])}</button>`).join('')}</div>` : ''}`; };
      /* 접수 표시(58 문서 1순위 목표 0.3초 — 12/12 측정 p95 3초): 보낸 말 바로 뒤에 답 준비 표시를 화면이 곧바로 그림.
         그 사이 상태 확인(liveReady)·스크립트 읽기·자료 받기를 기다려도 사용자는 '받았다'를 먼저 봄. LOG 에는 넣지 않음(저장·문맥 영향 없음) */
      const lastM = LOG[LOG.length - 1], ack = BUSY > 0 && lastM && lastM.who === 'me' ? one({ who: 'bot', t: '…', typing: 1, stage: 'ack', id: 'ack' }, LOG.length, LOG) : '';
      /* 다시 그려도 읽던 자리 그대로(대표 12/17 17:32 '글씨를 보다 보면 갑자기 위로 올라감'): 답 아래에 웹 매물 칸 등이 늦게 붙으며 대화 전체를 다시 그릴 때
         펼쳐 둔 '설명 더 보기'가 접혀 글이 짧아지고 화면이 위로 튀었음 → 펼친 칸은 다시 펼쳐 글 길이·읽던 자리 그대로 */
      const OPEN = [], key = el => el.getAttribute('data-mid');
      log.querySelectorAll('[data-mid] details[open]').forEach(d => { const h = d.closest('[data-mid]'); if (h) OPEN.push([key(h), Array.prototype.indexOf.call(h.querySelectorAll('details'), d)]); });
      log.innerHTML = (o.pre ? o.pre() : '') + LOG.map((m, i) => {
        let h = one(m, i);
        if (o.days && m && !m.typing) { const d = dayOf(m.at); if (d !== lastDay) { h = `<div class="gday" role="separator"><span>${esc(dayKo(d))}</span></div>` + h; lastDay = d; } }
        return m && m.id && h ? h.replace(/^((?:<div class="gday"[^>]*>.*?<\/div>)?<(div|section|p))/, `$1 data-mid="${esc(m.id)}"`) : h;
      }).join('') + (ack || '');
      const byMid = id => { for (const el of log.querySelectorAll('[data-mid]')) if (key(el) === id) return el; return null; };
      OPEN.forEach(x => { const h = byMid(x[0]), d = h && h.querySelectorAll('details')[x[1]]; if (d) d.open = true; });
      fbWire(log);
      const last = log.lastElementChild;
      /* o.scroll(마지막 줄, 몇 번째 그리기): 부르는 쪽이 어디를 보여 줄지 정함(내 비서 — 새 아침 소식이면 첫인사를 맨 위로, 대표 12/7 09:10) */
      if (o.scroll) { if (!noScroll) o.scroll(last, painted++); return; }
      if (!noScroll && last && last.scrollIntoView && (painted++ || !o.noScrollFirst)) last.scrollIntoView({ block: 'end', behavior: painted > 1 ? 'smooth' : 'auto' });
    }
    /* 이 대화에서 사용자가 한 말 전부(최근 40개) — 최근 6줄 밖에서 말한 현금·연봉·무주택도 기억(20~30턴 실제 AI 시험 12/11 '되물음 반복' 65건) */
    const usersOf = prev => (prev || []).filter(m => m && m.who === 'me' && m.t).map(m => String(m.t)).slice(-40);
    /* v144 조건표용 — 앞에서 비서가 말한 AI 답(글 + 도구 결과에서 저장한 숫자·근거 hy.nums)과 그때까지 사용자가 몇 번 물었는지 */
    const botsOf = prev => { const out = []; let u = 0; (prev || []).forEach(m => { if (!m || m.typing) return; if (m.who === 'me' && m.t) u++; else if (m.who === 'bot' && m.hy && m.hy.kind === 'ai' && m.hy.t) out.push({ t: String(m.hy.t).replace(/\*\*/g, ''), nums: Array.isArray(m.hy.nums) ? m.hy.nums : null, u }); }); return out.slice(-8); };
    /* 카드 답이면 '알아 두면 좋은 개념' 한 줄을 붙임(아이디어 ⑦): 카드 글에 실제로 쓰인 낱말 하나, 이 대화에서 처음일 때만. 모듈이 아직 없거나 맞는 낱말이 없으면 그대로 */
    const withTip = extra => {
      const AC = root.JDJ_ACONCEPT; if (!AC || !extra || !extra.card || extra.card.tip) return extra;
      let tp = null; try { tp = AC.pick(extra.card, AC.seenOf(LOG)); } catch (e) { tp = null; }
      return tp ? Object.assign({}, extra, { card: Object.assign({}, extra.card, { tip: tp }) }) : extra;
    };
    /* 도움 된 답(카드) 세기 — 이번 방문 3번째 카드 뒤에 '대화 이어 보기 10초 가입' 한 줄 한 번(대표 12/12 08:28 — 답을 막지 않음, 회원·닫음이면 안 보임) */
    const joinAfter = extra => {
      const JN = root.JDJ_JOIN; if (!JN || !extra || !extra.card || extra.card.none) return;
      try { if (JN.answered() === 3 && JN.want('chat_save') && !LOG.some(m => m && m.join)) LOG.push({ who: 'bot', join: 'chat_save', id: uid(), at: Date.now() }); } catch (e) {}
    };
    /* 먼저 보여 준 답에 나머지 자료를 같은 화면에 이어 붙이기(대표 12/25 — 내 비서 v2 hy.later): 답 칸의 표·글만 바꾸고 다시 그림(AI 다시 부르지 않음). 저장에는 함수가 남지 않음 */
    const laterOf = m => {
      const f = m && m.hy && typeof m.hy.later === 'function' ? m.hy.later : null; if (!f) return m;
      m.hy = Object.assign({}, m.hy); delete m.hy.later; const id = m.id;
      Promise.resolve().then(f).then(u => { if (!u) return; const k = LOG.findIndex(x => x && x.id === id); if (k < 0) return;
        const h = Object.assign({}, LOG[k].hy); if (typeof u.t === 'string') h.t = u.t; if (u.tbl) h.tbl = u.tbl; if (u.quick) h.quick = u.quick; delete h.later_wait; h.later_done = 1;
        LOG[k] = Object.assign({}, LOG[k], { hy: h }); save(); paint(true); }).catch(() => null);
      return m;
    };
    const bot = (t, extra) => { const n = LOG.push(Object.assign({ who: 'bot', t, id: uid(), at: Date.now() }, withTip(extra) || {})); joinAfter(extra); return n; };
    /* 답 끝 다음 행동(assets/asst-ctx.js nextActs — 대표 12/9 15:38 '능동적인 해결책'): 화면 링크는 바로 앞 카드 링크 줄에 더하고, 바로 물어볼 것은 단추로. 관심(이 기기 대화 줄)도 한 개 */
    const nextBot = (cx, fb) => {
      const AX = root.JDJ_ACTX; let N = null;
      try { N = AX ? AX.nextActs(cx, AX.interest(LOG)) : null; } catch (e) { N = null; }
      if (!N || (!N.quick.length && !N.links.length)) { bot(fb); return; }
      const cm = LOG[LOG.length - 1];
      if (N.links.length && cm && cm.card) cm.links = (cm.links || []).concat(N.links.map(l => ({ t: l.t, href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href }))).slice(0, 3);
      bot(N.quick.length ? AX.LABELS.nextHead : fb, { quick: N.quick.length ? N.quick : null });
    };
    /* 옆 단지 비교(asst-ctx follow → act 'near'): 같은 동·같은 면적대 거래 많은 단지 2~3곳 시세를 단지 시세와 같은 계산(danjiFacts)으로 나란히. 공개 실거래 price/{구}.json 만(비용 0원) */
    async function nearAnswer(S, IX) {
      const AX = root.JDJ_ACTX, M = root.JDJ_MINE, AC = root.JDJ_ASK_CORE, W = C().won, LB = AX.LABELS, d0 = S.dj;
      LOG.push({ who: 'bot', t: '…', typing: 1, stage: 'mkt' }); paint();
      let out = null;
      try {
        if (!IX) IX = await ix();
        const rg = regionOf(IX, d0.code) || {}, sd = d0.sd || rg.sd;
        const me = Object.assign({}, d0, { sd }), j = await priceOf(d0.code);
        const F0 = await danjiFacts(me, IX, { fast: true }).catch(() => null);
        const band = (F0 && F0.band) || d0.band || '84㎡대', px = F0 ? (F0.price || (F0.last && F0.last.price) || 0) : (S.px || 0);
        const pxOf = x => { try { const sm = M.bandSummary(x, IX.months, j.units); return (sm && sm.price) || 0; } catch (e) { return 0; } };
        const R = AX.nearRows(j.units || [], Object.assign({}, me, { band, px }), 3, pxOf);
        const fs = await Promise.all(R.rows.map(r => danjiFacts(Object.assign({}, r, { sd }), IX, { fast: true }).catch(() => null)));
        const rows = R.rows.map((r, i) => ({ r, f: fs[i] })).filter(o => o.f && (o.f.price || (o.f.last && o.f.last.price)));
        const ym = x => x ? `${String(x).slice(0, 4)}년 ${+String(x).slice(4, 6)}월` : '';
        const vOf = f => f.price ? W(f.price) : `${W(f.last.price)}(${ym(f.last.at)} 마지막 거래)`;
        out = { rows, band, px, me, F0, wide: R.wide, at: F0 && F0.at ? ym(F0.at) : rows[0] && rows[0].f.at ? ym(rows[0].f.at) : '' };
        LOG.pop();
        const bt = band === '40㎡ 이하' ? '45㎡ 미만' : AX.bandTxt(band) + '대';   // engine #233: 0~45㎡ 미만 묶음을 '40㎡대'로 쓰지 않음
        if (!rows.length) {
          bot('', { card: { head: AX.fill(LB.nearNone, { apt: d0.apt }), ex: '확인된 거래가 없는 숫자는 지어내지 않을게요. 지도에서 주변 단지를 직접 보실 수 있어요.', src: ['molit_rt'] }, links: [{ t: '지도에서 주변 보기', href: BASE + 'map/' }], sid: 'near', cx: { kind: 'danji', dj: me, deal: 'sale', px: px || undefined } });
          bot(LB.nearNext); return;
        }
        const cmpUrl = AC && AC.target ? AC.target([{ d: me, band }].concat(rows.slice(0, 2).map(o => ({ d: Object.assign({}, o.r, { sd }), band }))), null, 'home') : BASE + 'ask/';
        const card = { head: AX.fill(LB.nearHead, { apt: d0.apt, band: bt }), ex: AX.fill(R.wide ? LB.nearExSgg : LB.nearEx, { dong: d0.dong, band: bt }),
          nums: [{ k: d0.apt + ' (기준)', v: px ? W(px) : '최근 거래 없음' }],
          ex2: rows.map(o => [`${o.r.apt}${o.r.dong !== d0.dong ? ` (${o.r.dong})` : ''}`, `${vOf(o.f)}${px && o.f.price ? ` · ${o.f.price >= px ? '+' : '−'}${W(Math.abs(o.f.price - px))}` : ''}`]),
          asOf: `실거래 금액 가운데값(3개월 5건이 안 되면 최근 1년, 같은 ${bt})`, src: ['molit_rt'] };
        bot('', { card, links: [{ t: LB.nearCmp, href: cmpUrl }], sid: 'near', cx: { kind: 'danji', dj: me, deal: 'sale', px: px || undefined, gu: rg.name || undefined } });
        bot(LB.nearNext, { quick: rows.slice(0, 3).map(o => ['~' + o.r.apt + ' 시세', o.r.apt.length > 10 ? o.r.apt.slice(0, 10) + '…' : o.r.apt]) });
      } catch (e) { if (LOG[LOG.length - 1] && LOG[LOG.length - 1].typing) LOG.pop(); bot('옆 단지 자료를 불러오지 못했어요. 비교하고 싶은 단지 이름을 적어 주시면 나란히 볼게요.'); }
    }
    /* 재산세·종부세: 공시가격을 묻기 전에 집예보 공시가격 자료에서 찾기(engine #162 — 대표 12/5 09:51 '공시가격 집예보에 있지 않나?').
       문장 속 단지 이름(ask-core nameText) → 단지 찾기(오타·'1차'도 가장 비슷한 단지 — ask.js find) → 국토교통부 공동주택 공시가격 같은 평형 호별 중간값(assets/gongsi.js).
       후보가 여럿이면 구·동과 함께 단추로 되묻기(#gsN). 자료가 없으면 지금처럼 공시가격을 물어요(지어내지 않음) */
    async function gsAuto(IX) {
      ST.gsDone = 1; ST.gsWhy = '';
      const AC = root.JDJ_ASK_CORE, AK = root.JDJ_ASK;
      if (!AC || !AC.nameText || !AK) { ST.gsWhy = 'load'; return null; }
      const nt = AC.nameText(ST.gsQ || ''), hint = nt.hint || ST.gsHint || null;
      let d = ST.gsPick || null;
      if (!d) {
        if (!nt.name) return null;
        /* 휴대폰 첫 접속은 단지 목록 받기가 느려 6초를 넘기기도 해요 → 15초까지 기다리고, 넘기면 이유를 알려요(engine #168) */
        let late = false;
        const res = await Promise.race([(AK.find || AK.ask)(nt.name).catch(() => null), new Promise(r => setTimeout(() => { late = true; r(null); }, 15000))]);
        const sg = res && res.segs ? res.segs.find(x => x.pick || (x.cands || []).length) : null;
        if (!sg) { ST.gsWhy = late ? 'timeout' : 'notfound'; return null; }
        if (!sg.pick) {
          ST.gsC = sg.cands.slice(0, 4).map(c => ({ sd: c.sd, code: c.code, dong: c.dong, jibun: c.jibun, apt: c.apt })); ST.gsHint = hint;
          bot(`‘${nt.name}’ 이름의 단지가 여러 곳이에요. 어느 단지인가요? 고르시면 그 단지 공시가격으로 바로 계산해 드려요.`, { quick: ST.gsC.map((c, i) => ['#gs' + i, `${(regionOf(IX, c.code) || {}).name || ''} ${c.dong} ${c.apt}`.trim()]), why: (C().WHY || '') + '종부세·재산세는 단지마다 다른 공시가격으로 계산해서, 단지를 골라야 세금이 정확해요' });
          return { ask: 1 };
        }
        d = sg.pick;
      }
      if (!root.JDJ_GONGSI) await script('assets/gongsi.js?v=5');
      const GS = root.JDJ_GONGSI; if (!GS) { ST.gsWhy = 'load'; return null; }
      const f = await GS.load(d.code).catch(() => null); if (!f || !f.u) { ST.gsWhy = 'load'; return null; }
      const o = { code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt }; let dflt = false;
      const rows = (GS.rowsOf ? GS.rowsOf(f, o) : null) || [];
      if (!rows.length) { ST.gsWhy = 'nodanji'; return null; }
      if (hint && hint.area) o.area = hint.area;
      else { const top = rows.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0))[0]; o.band = top[0]; dflt = true; }
      const g = GS.pick(f, o); if (!g) { ST.gsWhy = 'noband'; return null; }
      ST.a.pub = g.v; ST.from.pub = `집예보 공시가격 자료(${d.apt} ${g.band} 중간값)`;
      const W = v => GS.man(v), rng = g.lo && g.hi && g.lo !== g.hi ? `층에 따라 ${W(g.lo)}~${W(g.hi)}` : '';
      const gu = (regionOf(IX, d.code) || {}).name || '';
      const href = `${BASE}mine/?${d.sd ? 'sd=' + encodeURIComponent(d.sd) + '&' : ''}d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}&b=${encodeURIComponent(g.band)}&from=asst`;
      bot('', { card: { head: `${d.apt} 공시가격 ${W(g.v)}으로 계산할게요`, nums: [{ k: '공시가격(같은 평형 중간값)', v: W(g.v), s: `${g.band}${g.n > 1 ? ` ${g.n.toLocaleString('ko-KR')}호` : ''}${rng ? ' · ' + rng : ''}` }],
        ex: `${GS.dayKo(g.d) || g.y + '년'} 기준 국토교통부 공동주택 공시가격이에요(${gu ? gu + ' ' : ''}${d.dong} ${d.apt}${dflt ? ` · 평형을 말씀하지 않아 가장 흔한 ${g.band} 기준` : ''}). 같은 평형 여러 호의 중간값이라 우리 집 호별 실제 값과 다를 수 있어요 — 다르면 알려 주세요.` },
        links: [{ t: `${d.apt} 단지 정보 보기`, href }, { t: '부동산공시가격알리미에서 확인', href: GS.ALIMI, ext: 1 }], sid: 'prop_tax' });
      return { ok: 1 };
    }
    async function think(D, IX) {
      const sc = D.sc.find(x => x.id === ST.id); if (!sc) return;
      if (sc.id === 'prop_tax' && (ST.a.pub == null || ST.a.pub === '') && ST.gsQ && !ST.gsDone) { let g = null; try { g = await gsAuto(IX); } catch (e) { g = null; ST.gsWhy = ST.gsWhy || 'load'; } if (g && g.ask) { ST.asked = null; return; } }
      let card = null, Q = null, EW = null;
      const a = Object.assign({}, ST.a); ['adj', 'oa', 'na'].forEach(k => { if (a[k] === '?') a[k] = null; });
      if (sc.id === 'find_home') {
        const sd = (IX.sido || []).find(x => x.name === (ST.nf.sido || '서울특별시')) || {};
        if (!ST.nf.sido) ST.nf.sido = sd.name || '서울특별시';
        let units = cache['u' + sd.id] && cache['u' + sd.id].done;
        if (!units) {
          const pv = C().guPreview(IX, ST.nf);
          bot('', { card: { head: `${ST.nf.gname || ST.nf.sido} ${ST.nf.area || 84}㎡대 구별 예상 가격부터 보여 드릴게요`, ex: '단지별 시세를 불러오는 중이라 구 실거래 중간값으로 먼저 계산했어요', ex2: pv.slice(0, 4).map(x => [x.name, C().won(x.price)]) }, sid: sc.id }); paint();
          const MC = root.JDJ_MINE;
          const pr = cache['u' + sd.id] || (cache['u' + sd.id] = fetch(DATA + sd.id + '.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { pr.done = (j.units || []).map(u => { if (u[9] && typeof u[9] === 'object' && MC.cleanFx) MC.cleanFx(u[9]); return u; }); return pr.done; }));
          try { units = await pr; } catch (e) { units = null; }
          LOG.pop();
        }
        if (units) {
          const xy = await xyOf(sd);
          const R = C().findHomes(units, IX, ST.nf, root.JDJ_MINE, null, xy, sd.id), R0 = root.JDJ_RANK;
          const chips = C().findChips(ST.nf).join(' · ');
          card = { head: `${chips} 아파트는 ${R.n.toLocaleString()}곳이에요`, nums: R.n && R.lo ? [{ k: '가격 범위', v: `${C().won(R.lo)} ~ ${C().won(R.hi)}` }, { k: '가운데 값', v: C().won(R.med) }] : [], ex2: R.ex.slice(0, 4).map(r => [`${r.apt} (${r.gu})`, r.price ? C().won(r.price) : '최근 거래 없음']), ex: '지도와 같은 필터·같은 순서(거래 많은 순, 추천 아님)예요. 시세는 최근 3개월 실거래 중간값이에요.' };
          ST._n = R.n;
        }
      } else if (sc.ext) {
        if (!root.JDJ_GREDEV) await script('assets/guide-redev.js?v=6');
        if (sc.ext === 'budget' && !root.JDJ_GBUDGET) await script(XSRC.budget);
        if (sc.ext === 'budget' && root.JDJ_GBUDGET) { if (!ST.nf) ST.nf = root.JDJ_GBUDGET.init(sc.id, {}, D); try { card = await root.JDJ_GBUDGET.chatCard(ST, gxH({ sc }, D, IX)); } catch (e) { card = null; } ST._n = card ? card.n : 0; }
        else if (root.JDJ_GREDEV) { if (!ST.nf) ST.nf = root.JDJ_GREDEV.init(sc.id, {}, D); try { card = await root.JDJ_GREDEV.chatCard(ST, gxH({ sc }, D, IX)); } catch (e) { card = null; } ST._n = card ? card.n : 0; }
      } else {
        const E = await env(sc, a, IX); EW = E;
        if (a.danji && !a.facts) a.facts = await danjiFacts(a.danji, IX, { fast: true });
        Q = C().quick(sc, a, E); card = Q && Q.card;
      }
      const nx = C().chatNext(ST, D, Q);
      const links = [{ t: '자세히 보기', href: solveUrl(sc.id, '&from=chat'), hand: 1 }];
      /* 결과를 크게 바꾸는 조건(must)을 되묻는 동안에는 카드를 아직 보여 주지 않아요 — 한 가지 가정으로 낸 숫자가 답처럼 보이지 않게(대표 실사용 12/4 18:20) */
      if (card && !(nx && (nx.must || nx.awaitingDistrict))) { const n0 = !card.noCalc && (sc.next || []).find(n => n.k === 'calc'); if (n0) links.push({ t: n0.t, href: hrefOf(n0, a, sc.id) }); if (card.same && card.same.href && /^villa\/z\//.test(card.same.href)) links.splice(1, 0, { t: card.same.t, href: BASE + card.same.href }); bot('', { card, links, sid: sc.id, due: card.due || undefined }); LASTSC = { sc: sc.id, a: Object.assign({}, ST.a) }; TPEND = null; }
      try { const AM = root.JDJ_AMEM; if (AM) { if (a.region && a.region.code) AM.add('area', { g: a.region.code, n: a.region.name }); if (a.danji && a.danji.code && a.danji.apt) AM.add('search', { code: a.danji.code, dong: a.danji.dong, apt: a.danji.apt, band: a.danji.band }); } } catch (e) {}   // 챙길 단지·지역(맞춤 소식에 동의했을 때만 적혀요)
      if (nx) {
        ST.asked = { key: nx.key, nf: nx.nf ? 1 : 0, ext: nx.ext ? 1 : 0 }; ST.askAt = Date.now();   // 물은 때 — 2시간·날짜가 바뀌면 만료(C().askStale)
        const pre = nx.must && !ST.mustSaid ? (ST.mustSaid = 1, '세금은 집이 몇 채인지, 실제로 산 기간이 얼마인지에 따라 몇억 원씩 달라져요. 정확히 계산하려고 먼저 여쭤볼게요. ') : card && Q && !Q.exact && card.ex ? '지금은 예시로 계산했어요. ' : (sc.id === 'find_home' || sc.ext) && ST._n ? '조금 더 좁혀 볼게요. ' : '';
        /* 되묻기 이유 한 줄(대표 12/5 12:09): 두 경우를 같은 엔진으로 계산한 금액 차이, 못 하면 무엇이 달라지는지 */
        const why = C().whyAsk ? C().whyAsk(nx.key, a, EW, sc.id, nx.q) : '';
        /* 재산세·종부세 공시가격: 단지 이름·평형부터 묻고(그러면 자동 조회), 못 찾았으면 이유 + 공식 알리미 — 금액 단추(3·5·10·15억)는 보이지 않음(engine #168) */
        if (sc.id === 'prop_tax' && nx.key === 'pub' && C().gsAsk) {
          bot(C().gsAsk(ST.gsWhy || ''), { why: why || undefined });
          if (root.JDJ_GONGSI || ST.gsWhy) bot('', { card: { head: '우리 집 공시가격 확인', nums: [], ex: '국토교통부 부동산 공시가격 알리미에서 주소(단지·동·호)로 찾을 수 있어요. 집값(시세)과는 다른 금액이에요.' }, links: [{ t: '부동산공시가격알리미 열기', href: 'https://www.realtyprice.kr/notice/main/mainBody.htm', ext: 1 }], sid: 'prop_tax' });
          return;
        }
        const hd = ST._heard ? ST._heard + ' ' : ''; delete ST._heard;   // 알아들은 조건 한 줄(guide-core heard — 비서톡 연속 상담 #239)
        bot(hd + pre + nx.q.t + (sc.id === 'gift_when' && !card && !ST.expSaid ? (ST.expSaid = 1, ' 증여·상속은 시기·방법에 따라 세금이 크게 달라져요. 결정 전에 세무사와 꼭 확인해 주세요.') : ''), { quick: nx.quick.map(x => [String(x[0]), x[1]]), why: why || undefined });
      } else if (C().houseAsk && C().houseAsk(ST, D, Q)) {
        /* 집 여러 채(houses)는 양식 칸이라 말풍선 단추로 못 받음 — '계산했어요'로 끝내지 않고 한 집씩 직접 묻기(engine #239 J05). 다음 답은 이어지는 주제(asst-topics order)가 받음 */
        const ha = C().houseAsk(ST, D, Q); ST.asked = null; ST.done = true; LASTSC = { sc: sc.id, a: Object.assign({}, ST.a) };
        bot(ha.t, { quick: ha.quick, why: (C().whyAsk ? C().whyAsk(ha.key, a, EW, sc.id) : '') || undefined });
      } else {
        ST.asked = null; ST.done = true;
        bot(card ? (sc.expert ? '말씀하신 조건으로 계산했어요. 세금·법률 판단은 자격 있는 전문가와 한 번 더 확인해 주세요. 다른 고민도 편하게 적어 주세요.' : '말씀하신 조건으로 계산했어요. 더 궁금한 점이나 다른 고민도 편하게 적어 주세요.') : '이 고민은 양식으로 넣으시면 정확히 계산해 드려요.');
      }
    }
    /** AI 가 고른 고민으로 새로 시작: 기억한 값 → 이번 문장 규칙 값 → (비어 있는 칸만) AI 가 문장에서 찾은 값 */
    function aiStart(P, t, D, ctx, mem) {
      const sc = D.sc.find(x => x.id === P.id), st = C().chatStart('', D, ctx, mem);
      st.id = sc.id; st.a = {}; st.from = {}; st.skip = []; st.tries = 0; st.ai = 1;
      (sc.ask || []).forEach(k => { if (mem.m[k] != null) { st.a[k] = mem.m[k]; st.from[k] = mem.from[k]; } });
      const sl = C().extract(t, ctx), ap = C().apply(sc, sl, st.a); st.a = ap.a; Object.assign(st.from, ap.from);
      Object.keys(P.a || {}).forEach(k => { if (st.a[k] == null || st.a[k] === '') { st.a[k] = P.a[k]; st.from[k] = '적어 주신 문장'; } });
      C().setCityChoice(st, sc, sl);
      if (sc.id === 'find_home') st.nf = C().narrowInit(sl, D, '');
      else if (GXon(sc)) st.nf = XM(sc).init(sc.id, sl, D);
      if (st.a.region && st.a.region.code) st.a.region = regionOf(DD.IX, st.a.region.code) || st.a.region;
      return st;
    }
    const pri4 = D => D.sc.filter(x => x.pri).slice(0, 4).map(x => ['@' + x.id, x.t]);
    /** AI 가 되묻는 질문 · 단추는 누르면 그 글자를 문장으로 보냄(~) */
    const aiQuestion = P => bot((P.say ? P.say + ' ' : '') + P.ask, { quick: P.quick.length ? P.quick.map(x => ['~' + x, x]) : null, why: P.why || undefined });
    let HQS = null;   // 조건으로 집 찾기 대화 상태(assets/home-query.js) — 마지막 답 줄(hqs)에도 적어 두어 다시 열어도 이어져요
    let LEADP = null;   // 이번 질문에서 뗀 앞 문장(assets/asst-lead.js split) — 답 뒤에 그 주제 한 줄(leadTail)
    let REFIP = 0;   // 대출 갈아타기 점검(assets/asst-refi.js)이 지금 금리를 되물은 시각 — 10분 안의 다음 답(금리·금액)은 같은 점검으로 이어 계산
    /** 앞 문장 주제 한 줄: 답 카드(단지·지역) 바로 뒤에 — 집값 흐름은 공개 주간 실거래 동향(그 구 + 시·도), 금리는 금리 카드 숫자, 겹치는 뉴스 제목. 자료가 없으면 아무것도 붙이지 않음(지어내지 않음) */
    async function leadTail(n0) {
      const L = LEADP; LEADP = null; const AL = root.JDJ_ALEAD;
      if (!L || !AL || !/^(trend|rate|news|policy|supply)$/.test(L.kind)) return;
      let ix = -1, code = '', name = '';
      for (let i = n0; i < LOG.length; i++) {
        const m = LOG[i]; if (!m || m.who !== 'bot' || !(m.card || m.hy)) continue;
        const dj = (m.dj && m.dj.code ? m.dj : null) || (m.cx && m.cx.dj && m.cx.dj.code ? m.cx.dj : null);
        let c = dj ? String(dj.code) : '';
        if (!c) (m.links || []).some(l => { const x = /[?&]d=([^&]+)/.exec(String(l.href || '')); if (x) { c = decodeURIComponent(x[1]).split('|')[0]; return /^\d{5}$/.test(c); } c = ''; return false; });
        if (c && /^\d{5}$/.test(c)) { ix = i; code = c; break; }
        if (m.cx && m.cx.kind === 'region' && m.cx.rg && m.cx.rg.n) { ix = i; name = String(m.cx.rg.n).split(' ').pop(); break; }
      }
      if (ix < 0) return;
      const out = [];
      try {
        if (L.kind === 'rate') {
          if (!root['JDJ_ANEWS']) await script('assets/asst-news.js?v=2');
          const RC = root.JDJ_ANEWS ? await root.JDJ_ANEWS.answer('기준금리 지금 얼마야?', newsEnv()).catch(() => null) : null, r = AL.rateLine(RC);
          if (r) out.push(r.t + (r.src ? ` (${r.src})` : ''));
        } else {
          const W = await getJ('wkl', DATA + 'weekly/latest.json').catch(() => null), r = AL.trendLine(W, code, name);
          if (r && (L.kind === 'trend' || L.kind === 'news')) out.push(r.t + ` (기준: ${r.src})`);
        }
        const N = await newsEnv().news().catch(() => null), nm = AL.newsMatch(L.lead, N);
        if (nm) out.push(`말씀하신 소식과 겹치는 기사: ‘${nm.t}’${nm.d ? `(${+nm.d.slice(5, 7)}월 ${+nm.d.slice(8, 10)}일)` : ''} — 내용은 원문에서 확인해 주세요.`);
      } catch (e) { return; }
      if (!out.length) return;
      LOG.splice(ix + 1, 0, ...out.map((t, k) => ({ who: 'bot', t, id: uid() + k, at: Date.now(), lead: 1 })));   // 한 말풍선에 한 가지(흐름 · 겹치는 기사)
      save(); paint();
    }
    let send = async (t, qv, ql) => { LEADP = null; const n0 = LOG.length; BUSY++; try { await send1(t, qv, ql); } finally { BUSY = Math.max(0, BUSY - 1); try { pauseTail(); } catch (e) { PZP = null; } if (!BUSY) { const lm = LOG[LOG.length - 1]; if (lm && lm.who === 'me') paint(true); } } if (LEADP) { try { await leadTail(n0); } catch (e) { LEADP = null; } }
      /* 우리 서버 하루 합계(assets/stat.js count — 숫자만): 글로 물은 질문 1 + 답이 실제 AI(hy.kind ai)였는지 집예보 자체 계산이었는지 */
      try { const SC = root.jdjStat && root.jdjStat.count; if (SC && String(t || '').trim() && qv === undefined) { const nw = LOG.slice(n0).filter(m => m && m.who === 'bot'); SC('q'); if (nw.some(m => m.hy && m.hy.kind === 'ai')) SC('ai'); else if (nw.length) SC('rule'); } } catch (e) {} };
    let VPEND = '', RPEND = '', SPEND = '', LPEND = '', PAT = 0, TPEND = null, LASTSC = null, MPEND = null, KPEND = null;   // KPEND: 상가·건물 거래에서 지역을 되물었을 때(assets/asst-kind.js) · MPEND: 시세 질문에서 지역을 되물었을 때(assets/asst-market.js)   // TPEND: 이어지는 상담 주제(assets/asst-topics.js — 앞 조건 기억) · LASTSC: 방금 끝난 길잡이 계산(고민·값)   // PAT: 마지막으로 말을 받은 때(되물은 단지·지역 합치기도 2시간·날짜가 바뀌면 만료)
   // LPEND: 관리비·대형마트·공매 질문에서 단지·지역을 되물었을 때   // SPEND: 가까운 역 질문에서 단지를 되물었을 때   // VPEND: 거래량 질문에서 지역을 되물었을 때 그 질문(다음 답과 합침)
    /** 지난 대화에서 마지막으로 내가 말한 때(예전 판이 저장한 흐름엔 물은 때가 없어서) */
    const lastMeAt = L => { for (let i = L.length - 1; i >= 0; i--) if (L[i] && L[i].who === 'me' && L[i].at) return +L[i].at; return 0; };
    /** 묻던 흐름을 잠시 두기: 상태는 안내 줄(pz)에 담아 두고 [이어서 하기]로 되살려요(이 기기 대화 기록 안에만). 앞서 잠시 둔 것은 하나만 남겨요 */
    /* 대표 12/14 09:57 실기기: 분명한 새 질문인데 첫 말풍선이 '아까 ○○ 얘기는 잠시 두고…' 안내 + [이어서 하기]라 군더더기였던 것 →
       새 질문에 바로 답하고, 답이 끝난 뒤 맨 아래에 작은 단추 [아까 ○○ 이어서 하기] 하나만(말풍선 없음 — pzOnly). 잠시 둔 상태는 그 단추 줄(pz)에 담아요 */
    let PZP = null;
    function pauseFlow(D, why) {
      LOG.forEach(m => { if (m && m.pz) delete m.pz; });
      const pz = JSON.parse(JSON.stringify(ST)); pz.asked = null; delete pz.askAt;
      ST = null;
      stat('guide_pause', { s: pz.id, w: why });
      PZP = { pz, pzw: why, pzt: C().shortT(pz.id, D) };
    }
    /** 답을 다 보낸 뒤: 잠시 둔 흐름이 있으면 맨 아래에 작은 [아까 ○○ 이어서 하기] 단추 한 줄 */
    function pauseTail() {
      if (!PZP) return; const P = PZP; PZP = null;
      if (ST && ST.id === P.pz.id) return;   // 이미 같은 흐름으로 돌아갔으면 단추 없음
      LOG.push({ who: 'bot', t: '', id: uid(), at: Date.now(), pzOnly: 1, pz: P.pz, pzw: P.pzw, pzt: P.pzt }); save(); paint(true);
    }
    /* '최근 질문' 기억은 사람이 직접 적거나 말한 질문만(대표 12/10 08:16 — 소식 카드 질문 단추·빠른 단추·대표 원고 선택지·맡긴 일 다시 묻기까지 '최근 질문'으로 쌓여,
       묻지 않은 주제의 이슈 카드에 '최근 질문' 꼬리표가 붙던 것). 입력창 보내기·음성·다른 화면에서 적어 온 질문(ask)만 TYPED 1 */
    let TYPED = 0;
    async function send1(text, qv, qlabel) {
      const typed = TYPED; TYPED = 0;
      const btn = qv !== undefined && String(qv)[0] === '~';   // 단추로 보낸 글(혼합 경로는 실제 AI 연결돼도 단추 응답은 길잡이로)
      if (btn) { text = String(qv).slice(1); qv = undefined; }
      if (qv !== undefined && /^\^q:/.test(String(qv))) { text = String(qv).slice(3); qv = undefined; }   // 새 질문 단추(기간 고르기 — 대표 12/24 22:17): 손으로 친 질문과 같은 경로(실제 AI 먼저), 말풍선에는 단추 글
      if (qv !== undefined && /^\^ai:/.test(String(qv))) { text = String(qv).slice(4); qv = undefined; stat('guide_ai_retry', {}); }   // [다시 시도](AI 장애 안내) — 같은 질문을 실제 AI 먼저 경로로 다시
      let t = String(text || '').trim(); if (!t && qv === undefined) return;
      /* 보낸 말·접수 표시를 자료 읽기(warm — 첫 질문은 길잡이 자료·지역 목록을 받느라 1~3초)보다 먼저 그림(58 문서 접수 0.3초) */
      const prev = LOG.slice(), meM = { who: 'me', t: qlabel || t, id: uid(), at: Date.now() }; LOG.push(meM); paint();   // 12/20 대표 09:42: 보낸 질문에 시각이 없어(저장 때 붙음) 그사이 늦게 온 아침 원고가 시간순 정렬을 하면 질문이 맨 위(시각 0)로 올라가고 원고가 질문과 답 사이에 끼었음
      const W = await warm(); const D = W.D, IX = W.IX, ctx = Object.assign(ctxOf(IX), { today: todayKst() }); DD.D = D; DD.IX = IX; IXC = IX;
      /* 길잡이 계산 파일(guide-core)을 아직 못 받았으면(느린 연결·캐시 꼬임) 한 번 더 받아 보고, 그래도 없으면 오류 대신 안내 — 운영 점검 12/20 'Cannot read properties of undefined (reading askStale)' */
      if (!root.JDJ_GUIDE_CORE) { try { await script('assets/guide-core.js?v=82'); } catch (e) { /* 아래 안내 */ } }
      if (!root.JDJ_GUIDE_CORE) { LOG.push({ who: 'bot', t: '연결이 잠시 불안정해 답을 준비하지 못했어요. 화면을 새로고침한 뒤 같은 질문을 다시 보내 주세요.', id: uid(), at: Date.now() }); save(); paint(true); return; }
      if (t && /(재개발|재건축|정비구역|구역|번지일원|입주권)/.test(t)) { const RZ = await getJ('rxz', DATA + 'redev/zones.json').catch(() => null); if (RZ && RZ.z) ctx.zones = RZ.z; }   // 아는 구역이면 단계를 되묻지 않게(engine #176)
      if (t && typed && !btn && qv === undefined && root.JDJ_AMEM) { try { root.JDJ_AMEM.add('q', { t: C().mask(t), ty: 1 }); if (root.JDJ_AMEM.learn) root.JDJ_AMEM.learn(root.localStorage, t); } catch (e) {} }   // 내 비서 기억: 동의한 사람만, 가린 문장만, 이 기기 안에만(assets/amem.js)
      /* 이번 방문 질문 수(광고 영업용 익명 통계 — 1·3·5·10번째에 숫자만, 문장은 보내지 않음) */
      if (t && !btn && qv === undefined) { try { const qn = (+sessionStorage.getItem('jdj_ask_n') || 0) + 1; sessionStorage.setItem('jdj_ask_n', String(qn)); if ([1, 3, 5, 10].indexOf(qn) >= 0 && root.jdjStat) root.jdjStat('ask_n', { n: qn }); } catch (e) {} }
      /* 되물은 단지·지역(VPEND 등)도 2시간이 지나거나 날짜가 바뀌면 버려요 */
      if (C().askStale && C().askStale(PAT)) { VPEND = RPEND = SPEND = LPEND = ''; }
      if (C().askStale && C().askStale(PAT)) TPEND = null;   // 이어지는 상담 주제도 2시간·날짜가 바뀌면 버림
      PAT = Date.now();
      /* 가리키는 말 풀기(engine #239 비서톡 연속 상담): '그거·그 집·이렇게' → 방금 대화의 대상(소식 카드·단지 카드), '아니 ○○ 말한 거야' → ○○로 대상 바꾸기(assets/asst-topics.js, 비용 0원) */
      /* 대표 12/23 09:01 · engine #333 처분표(A1~A8): 실제 AI 가 켜진 기기에서 사람이 적은 자연어는 상태(길잡이·조건 찾기가 묻는 중, 이어지는 주제)와 상관없이
         외부 AI 가 먼저 이해 — 아래 로컬 의도 판정(문장 바꾸기·후보 이어 묻기·기간·순위·조건 이어 묻기·옆 단지·전세 되받기)은 AI 꺼짐·장애 때만. 숫자는 AI 가 부르는 집예보 도구로 */
      if (o.liveReady && o.hybrid && t && qv === undefined && !btn) { try { await o.liveReady(); } catch (e) {} }
      const aiOn = !!(o.hybrid && o.llmFirst && t && qv === undefined && !btn && o.llmFirst());
      /* 답변 파이프라인 v2(대표 12/24 08:49 — 외부 AI 보다 먼저 판단하는 규칙 구조 제거): 켜져 있으면 아래 화면 쪽 낱말 규칙(문장 바꾸기·지번·길잡이·조건 이어 묻기 등)을 타지 않고
         바로 외부 AI 한 경로(assistant-v2 — AI 장애 때만 v1 대체). 끄면(기본) 지금 그대로 */
      if (aiOn && o.hybrid && o.v2On && o.v2On()) {
        const ty = { who: 'bot', t: '…', typing: 1, stage: 'ai' }; LOG.push(ty); paint();
        let H = null; try { H = await o.hybrid(t, { first: 1, btn: false, hq: '', users: usersOf(prev), bots: botsOf(prev), turns: o.turnsOf ? o.turnsOf(prev, t) : prev.filter(m => m && !m.typing && !m.greet) }); } catch (e) { H = null; }
        { const k = LOG.indexOf(ty); if (k >= 0) LOG.splice(k, 1); }
        stat('guide_v2', { v: H && H.msgs && H.msgs.length ? (H.msgs[0] && H.msgs[0].hy && H.msgs[0].hy.fail ? 'fail:' + String(H.msgs[0].hy.outage || '').slice(0, 12) : 'ok') : 'fb' });   // fail = AI 답 못 만듦 안내(규칙 답 없음)
        if (H && H.msgs && H.msgs.length) { H.msgs.forEach(m => LOG.push(laterOf(Object.assign({ id: uid(), at: Date.now() }, m)))); ST = null; TPEND = null; VPEND = RPEND = SPEND = LPEND = ''; MPEND = null; KPEND = null; save(); paint(); return; }
        /* v2 가 답도 대체 답도 못 냈으면 아래 화면 규칙(문장 바꾸기·길잡이·조건 이어 묻기)으로 몰래 넘기지 않고 장애 안내 + [다시 시도]만(대표 12/26 '질문 가로채기 완전히 제거') */
        { const fw = String((H && H.fallback) || 'none').replace(/^v2:/, ''); stat('guide_ai_outage', { v: fw, n: OUTAGE_SAID, v2: 1 }); OUTAGE_SAID++;
          bot('AI 답을 만들지 못했어요. AI 연결이 잠시 원활하지 않았어요. 아래 [다시 시도]를 누르면 같은 질문을 AI에 다시 보내요.', { quick: [['^ai:' + t.slice(0, 300), '다시 시도']], outage: fw }); save(); paint(); return; }
      }
      if (t && qv === undefined && !aiOn) {
        if (!root.JDJ_ATOPIC) await script('assets/asst-topics.js?v=30');
        const RW = root.JDJ_ATOPIC ? root.JDJ_ATOPIC.rewrite(t, prev) : null;
        if (RW) { if (RW.sw) { LOG[LOG.length - 1].subj = RW.subj; bot(RW.say); TPEND = null; } t = RW.t; }
      }
      /* 지번·도로명 주소 시세(대표 2026-12-21 20:37 '심각하다' — assets/asst-parcel.js): '○○군 ○○리 ○○번지 시세'는 다른 경로(세금 카드·단지 이름 찾기)보다 먼저
         공적 자료(건축물대장·공시지가)·같은 동네 실거래·추정 표로. 실제 AI 가 켜져 있으면 같은 표로 AI 가 문장을 씀. 아파트면 '동 + 단지 이름 시세'로 바꿔 아래 경로로 */
      /* 홈 검색창 등 혼합 비서가 없는 화면: 주소를 적으면 필지 상세 화면으로 바로(대표 12/21 22:40 '지번 검색 자체가 없다' — assets/parcel-search.js, 주소는 탭 안에만) */
      if (t && qv === undefined && !btn && !o.hybrid && /\d/.test(t) && /[가-힣](동|리|가|로|길)\s*(산\s*)?\d/.test(t) && !(ST && ST.id && !ST.done && ST.asked)) {
        if (!root.JDJ_APARCEL) await script('assets/asst-parcel.js?v=8').catch(() => null);
        if (!root.JDJ_PSEARCH) await script('assets/parcel-search.js?v=7').catch(() => null);
        const pw = root.JDJ_APARCEL && root.JDJ_APARCEL.want(t);
        if (pw && root.JDJ_PSEARCH) { stat('guide_parcel', { v: 'page' }); bot('그 주소의 필지·건물 정보와 같은 동네 실거래, 시세 추정을 필지 상세 화면에서 보여 드릴게요.'); save(); paint(); root.JDJ_PSEARCH.go(pw.addr); return; }
      }
      if (t && qv === undefined && !btn && o.hybrid && root.JDJ_APARCEL && root.JDJ_APARCEL.want(t) && !(ST && ST.id && !ST.done && ST.asked)) {
        const ty = { who: 'bot', t: '…', typing: 1, stage: 'ai' }; LOG.push(ty); paint();
        let H = null; try { H = await o.hybrid(t, { first: 1, btn: false, hq: '', users: usersOf(prev), bots: botsOf(prev), turns: [] }); } catch (e) { H = null; }
        { const k = LOG.indexOf(ty); if (k >= 0) LOG.splice(k, 1); }
        stat('guide_parcel', { v: H && H.msgs ? 'ok' : H && H.rewrite ? 'apt' : 'fb' });
        if (H && H.msgs && H.msgs.length) { H.msgs.forEach(m => LOG.push(laterOf(Object.assign({ id: uid(), at: Date.now() }, m)))); ST = null; TPEND = null; save(); paint(); return; }
        if (H && H.rewrite) t = String(H.rewrite);
      }
      /* 이어 묻는 짧은 말(engine #239 — 대표 12/9 15:38 '자연스러운 연속 상담', assets/asst-ctx.js, 비용 0원): 방금 답한 단지·지역·면적·시세를 이어 받아
         '그럼 전세는?'→'잠실엘스 84㎡ 전세 시세', '59는?'→'래미안대치팰리스 59㎡ 시세', '강남구는?'(지역 시세 뒤)→'강남구 아파트 전세 시세', '대출 얼마나 나와?'→'32억 원 아파트 대출…',
         '옆 단지랑 비교해줘'→ 같은 동·같은 면적대 단지 시세 나란히(nearAnswer). 길잡이·조건 찾기·지역 되묻기·주제 상담이 묻는 중이면 그쪽이 먼저 */
      if (t && !root.JDJ_ACTX) await script('assets/asst-ctx.js?v=6');
      /* 후보 되묻기 뒤 이어 묻기(47 문서 10장 남은 것): 바로 앞이 단지 후보 단추면 '그럼 전세는?'·'59는?'을 그 후보들의 같은 거래·면적 단추로 다시(대상을 지어내지 않음) */
      if (t && qv === undefined && !aiOn && root.JDJ_ACTX && root.JDJ_ACTX.pickFollow) {
        const PF = root.JDJ_ACTX.pickFollow(t, prev);
        if (PF) { stat('guide_ctx', { k: 'pick' }); bot(PF.ask.t, { why: PF.ask.why, quick: PF.ask.quick }); save(); paint(); return; }
      }
      /* #239: 날짜가 명시된 실제 계약은 AI/3개월 시세 카드 전에 계약일 자료로 답한다. */
      if(t && qv===undefined && !aiOn && !(ST&&ST.id&&!ST.done&&ST.asked) && !(HQS&&HQS.asked&&root.JDJ_HQ&&root.JDJ_HQ.alive(HQS))){
        const sP=root.JDJ_ACTX&&root.JDJ_ACTX.subject?root.JDJ_ACTX.subject(prev):null;
        if(/이번\s*주|지난\s*주|최근\s*7\s*일|오늘|어제|이번\s*달|지난\s*달/.test(t)||(sP&&sP.period)){
          if(!root.JDJ_AMKT||!root.JDJ_AMKT.periodAnswer)await script('assets/asst-market.js?v=20');
          let pr=null;try{if(root.JDJ_AMKT&&root.JDJ_AMKT.periodAnswer)pr=await root.JDJ_AMKT.periodAnswer(t,mktEnv(IX),todayKst(),sP);}catch(e){}
          if(pr&&(pr.card||pr.ask)){
            if(pr.card)bot('',{card:pr.card,links:(pr.links||[]).map(l=>Object.assign({},l,{href:BASE+l.href})),sid:'mkt_period',dj:pr.dj,cx:{kind:'danji',dj:pr.dj,deal:pr.deal,period:pr.period}});
            if(pr.ask)bot(pr.ask.t,{quick:pr.ask.quick||null});
            ST=null;TPEND=null;save();paint();return;
          }
        }
      }
      /* 지역 안 단지 순위(대표 12/12 08:03 휴대폰 P0 — '대구에서 가장 비싼 아파트는?'이 '가장동' 단지 후보 되묻기로 간 것, assets/asst-rank.js):
         '가장·제일·비싼·싼·거래 많은'은 의도 말. 말한 시·도·구 안에서만 공개 실거래로 순위(기준 기간 함께) — 실제 AI 먼저인 기기에서도 단지 이름 찾기보다 먼저(자료 숫자는 같은 파일) */
      if (t && qv === undefined && !aiOn && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS))) {   // 단추('~더 보여줘'·'~대구 3.3㎡당…')도 여기서
        if (!root.JDJ_ARANK) await script('assets/asst-rank.js?v=9').catch(() => null);
        if (!root.JDJ_PLINK) await script('assets/place-link.js?v=1').catch(() => null);
        const RK = root.JDJ_ARANK;
        /* 순위 카드 바로 뒤 이어 묻기('3.3㎡당 순으로'·'84㎡만'·'수성구만'·'10억 이하만'·'더 보여줘' — 대표 12/12 09:56): 앞 순위 조건에 바꾼 것만 얹어 다시 */
        let rkPrev = null; for (let i = prev.length - 1; i >= Math.max(0, prev.length - 4); i--) { const m = prev[i]; if (m && m.who === 'bot' && m.rk) { rkPrev = m.rk; break; } }
        const rF = RK && rkPrev ? RK.follow(t, rkPrev, IX) : null;
        let rI = rF ? { metric: rF.metric, n: 5, opt: rF.opt, reg: rF.reg } : RK ? RK.intent(t) : null;
        /* 58 문서 3순위(AI 먼저): 순위 카드가 답할 수 없는 말(수익률·임대·전세·월세·이유)은 가로채지 않음 — 12/12 대표 7문 시험 '그중 임대수익률이 가장 높은 곳은?'이 '어느 지역에서 볼까요?'로 막히던 것 */
        if (rI && !rF && /(수익|임대|전세|월세|세입|이유|왜|어떻게|주변|비슷한)/.test(t)) rI = null;
        const aiLiveNow = !btn && !!(o.hybrid && o.llmFirst && o.llmFirst());
        if (rI) {
          const rg = rI.reg || RK.regionOf(t, IX);
          if ((!rg || rg.kind === 'amb') && aiLiveNow) rI = null;   // 실제 AI 가 연결돼 있으면 지역 되묻기도 AI 에게(앞 대화의 지역을 이어 받음)
        }
        if (rI) {
          const rg = rI.reg || RK.regionOf(t, IX);
          if (!rg || rg.kind === 'amb') {
            const qs = rg ? rg.cands.slice(0, 4).map(c => [`~${(IX.sido || []).find(x => x.name === c.sido) ? (IX.sido || []).find(x => x.name === c.sido).short : c.sido} ${c.name} ${t.replace(/^.*?(가장|제일|젤|최고)/, '$1')}`, `${c.sido} ${c.name}`])
              : [['서울', '서울'], ['경기', '경기'], ['부산', '부산'], ['대구', '대구']].map(([a, b]) => [`~${a} ${t}`, b]);
            stat('guide_rank', { k: 'ask' });
            bot(rg ? '같은 이름의 구가 여러 시·도에 있어요. 어느 곳에서 볼까요?' : '어느 지역(시·도나 시·군·구)에서 볼까요?', { quick: qs, why: (C().WHY || '') + '지역마다 거래된 단지가 달라서, 지역을 알아야 순위를 정확히 보여 드려요' });
            save(); paint(); return;
          }
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          /* 실제 계약 순위(assets/deal-rank.js — AI 도구 region_rank 와 같은 계산): 거래 목록의 모든 계약을 한 건씩. 대표 시세 순위는 카드 아래에 따로 */
          const gu = c => ((IX.sgg || {})[c] || {}).name || ''; let R = null, per = null, DRK = null;
          try { if (!root.JDJ_TLIST) await script('assets/trade-list.js?v=11'); if (!root.JDJ_DEALRANK) await script('assets/deal-rank.js?v=1'); DRK = root.JDJ_DEALRANK;
            const o1 = rI.opt || {}, codes = rg.kind === 'sgg' ? rg.codes : Object.keys(IX.sgg || {}).filter(c => (IX.sgg[c] || {}).sido === rg.name), ask = p => DRK.collect(Object.assign({ kind: 'apt', metric: rI.metric, codes, n: 5, off: o1.off || 0, rep: rI.metric !== 'vol', dong: o1.dong || '', aMin: o1.aMin, aMax: o1.aMax, pMin: o1.pMin, pMax: o1.pMax, today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), dataTo: [IX.dataTo, (IX.months || []).slice(-1)[0]].map(x => String(x || '')).sort().pop(), getJ: p1 => getJ('ax' + p1, DATA + p1 + '.json') }, p));
            per = rI.metric === 'vol' ? { months: 12, label: '최근 1년' } : { months: 3, label: '최근 3개월' }; R = await ask(per);
            if (!R.deals && !R.stale && per.months < 12 && R.st.lost.length < codes.length) { per = { months: 12, label: '최근 1년' }; R = await ask(per); } } catch (e) { R = null; } LOG.pop();
          if (R && R.st.lost.length < R.st.lost.length + R.st.ok.length + R.st.zero.length + R.st.part.length + R.st.none.length) {
            await DRK.canon(R, p1 => getJ('ax' + p1, DATA + p1 + '.json').catch(() => null)); R.total = R.groups; if (rI.metric === 'vol') R.rows = R.vol; R.rows = R.rows.map(d => Object.assign({ code: d.g, apt: d.name }, d));
            stat('guide_rank', { k: rI.metric, r: rg.kind });
            const fl = [rI.opt && rI.opt.dong, rI.opt && rI.opt.aMin ? `전용 ${rI.opt.aMin}~${rI.opt.aMax}㎡` : '', rI.opt && rI.opt.pMin ? `${DRK.won(rI.opt.pMin)} 이상` : '', rI.opt && rI.opt.pMax ? `${DRK.won(rI.opt.pMax)} 이하` : ''].filter(Boolean).join(' ');
            bot('', { card: R.deals ? DRK.card(R, rg.name + (fl ? ' ' + fl : ''), per.label, gu) : { head: `${rg.name} ${fl} 아파트 — ${per.label} 조건에 맞는 계약 0건`, asOf: `${DRK.dot(R.from)}~${DRK.dot(R.to)} 계약 국토교통부 실거래`, ex: DRK.notes(R, gu).join(' ') }, links: [{ t: '지역 시세 순위 보기', href: BASE + 'rank/' }, { t: '지도에서 보기', href: BASE + 'map/' }], sid: 'rank', rk: { reg: rg, metric: rI.metric, opt: Object.assign({}, rI.opt || {}) } });
            const top = R.rows[0], rn = rg.kind === 'sido' ? (rg.short || rg.name) : rg.name, alt = rI.metric === 'pp' ? '최근 거래 기준 가장 비싼' : '3.3㎡당 가장 비싼';
            const qk = [top ? [`~${top.dong} ${top.apt} 시세`, `${top.apt} 시세 자세히`] : null, R.total > (R.off || 0) + 5 ? ['~더 보여줘', '6위부터 더 보기'] : null, rI.metric === 'vol' || rI.metric === 'lo' ? [`~${rn} 가장 비싼 아파트`, `${rn} 가장 비싼 아파트`] : [`~${rn} ${alt} 아파트`, `${alt} 순으로`], [`~${rn} 거래 가장 많은 아파트`, '거래 많은 순으로']].filter(Boolean).filter(x => x[0] !== '~' + t);
            const guEx = (() => { const c = top && top.code; const g = c && ((IX.sgg || {})[c] || {}).name; return g ? String(g).split(' ').pop() + '만' : '구 이름만'; })();   // 예시 구는 이 지역 1위 단지의 구(대전인데 '수성구만'이라 하던 것 — 12/12 실제 화면 시험)
            bot(`1위 단지 시세를 자세히 볼까요, 아니면 다른 기준으로 볼까요? '84㎡만'·'10억 이하만'·'${guEx}'처럼 좁혀 물어도 돼요.`, { quick: qk.slice(0, 4) });
            ST = null; TPEND = null; save(); paint(); return;
          }
        }
      }
      /* 부동산 전문가 상담(assets/asst-plan.js, 대표 12/10 13:40 '최고의 부동산 전문가', 비용 0원): 실제 AI 먼저인 기기에서는 조건만 바꾼 이어 묻기('연봉 9천이면?')만 여기서, 나머지는 실제 AI 다음 자리에서 */
      /* 실제 AI 상태 확인(llmStatus)이 아직이면 기다림(최대 6초 — 12/12 실제 화면 시험: 열자마자 물으면 확인 전이라 규칙 답·주제 카드로 빠지던 것) */
      if (o.liveReady && t && qv === undefined && !btn) { try { await o.liveReady(); } catch (e) {} }
      const aiFirstOn = !!(o.hybrid && o.llmFirst && !btn && o.llmFirst());
      let aiSlow = false;   // v20 실제 AI 먼저가 AI_WAIT 안에 답하지 못함
      let planDone = false;
      const planTry = async (only) => {
        if (planDone || !t || qv !== undefined || MPEND || (HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) || !PLAN_GATE.test(t)) return false;
        /* '집값 꺾였다는데 ○○ 시세는?'처럼 앞 문장(들은 말) + 단지 질문이면 전문가 상담(소문·흐름)보다 단지 답이 먼저 — 앞 문장 주제는 답 뒤 한 줄(leadTail, 대표 12/10 12:57) */
        if (!root.JDJ_ALEAD) await script('assets/asst-lead.js?v=1');
        if (root.JDJ_ALEAD) { const LS0 = root.JDJ_ALEAD.split(t); if (LS0 && (root.JDJ_ALEAD.danjiQ(LS0.core) || /아파트 시세 흐름$/.test(LS0.core))) return false; }
        const AP = await planLoad(); if (!AP) return false;
        const k = AP.topicOf(t, prev); if (!k || (only && k !== only)) return false;
        const gAsk = !!(ST && ST.id && !ST.done && ST.asked);
        if (gAsk && ['rumor', 'flow', 'jwhy', 'rtype', 'lease', 'plan'].indexOf(k) < 0) return false;   // 길잡이가 묻는 중이면 그 답('9억짜리')이 먼저 — 새 주제 질문만
        LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
        let PA = null; try { PA = await AP.turn(t, prev, planEnv(ctx)); } catch (e) { PA = null; } LOG.pop();
        if (!PA || !PA.msgs || !PA.msgs.length) return false;
        planDone = true; stat('guide_topic', { k: 'plan_' + PA.kind });
        if (gAsk) pauseFlow(D, 'new');   // 첫 말풍선 없이 바로 답 — 답 맨 아래 [아까 ○○ 이어서 하기] 단추만(대표 12/14)
        const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
        PA.msgs.forEach(m => { if (m.card) bot('', { card: m.card, links: (m.links || []).map(abs), sid: m.sid || 'topic_plan', pl: m.pl }); else bot(m.t, { why: m.why || undefined, quick: m.quick && m.quick.length ? m.quick : null }); });
        ST = null; TPEND = null; save(); paint(); return true;
      };
      if (!aiOn && await planTry(aiFirstOn ? 'follow' : null)) return;
      if (t && qv === undefined && !aiOn && !MPEND && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) && !(TPEND && root.JDJ_ATOPIC && root.JDJ_ATOPIC.isFollow(t, TPEND))) {
        const asking = !!(ST && ST.id && !ST.done && ST.asked);   // 길잡이가 묻는 중이면 '종부세는?'·'전세는?'(새 주제 말)만 — 숫자 답처럼 보이는 말('59는?')은 길잡이 답으로
        let FW = root.JDJ_ACTX ? root.JDJ_ACTX.follow(t, prev) : null;
        if (FW && asking && ['holdtax', 'deal'].indexOf(FW.why) < 0 && !(FW.why === 'money' && /^(그럼|그러면)?\s*(취득세|세금)/.test(t))) FW = null;
        if (FW && FW.act === 'near') { stat('guide_ctx', { k: 'near' }); await nearAnswer(FW.subj, IX); TPEND = null; if (ST && ST.done) ST = null; save(); paint(); return; }
        if (FW && FW.t) { stat('guide_ctx', { k: FW.why }); t = FW.t; }
      }
      /* '그럼 전세는?'·'월세는요?'를 계산 질문(중개보수·취득세 등) 뒤에 물으면 바로 앞 대상이 없어 못 알아듣던 것(12/10 연속 30턴 시험) → 이 대화에서 마지막으로 본 단지로 이어 받음(오늘·2시간 안, 단지가 없으면 뒤에서 되묻기) */
      if (t && qv === undefined && !btn && !aiOn && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS))) {
        const dl0 = /^(?:그럼|그러면|그리고|혹시)?\s*(전세|월세|반전세|매매|전셋값)\s*(?:는|은|도|가|시세|가격|값)?\s*(?:요|얼마|얼마야|얼마예요|어때|어때요|는요|은요)?\s*[?？.!~]*$/.exec(t);
        if (dl0) {
          let d0 = null; const now = Date.now();
          for (let i = prev.length - 1; i >= 0; i--) { const m = prev[i]; if (!m) continue; if (m.at && now - m.at > 2 * 3600e3) break; const d = (m.cx && m.cx.dj) || m.dj; if (m.who === 'bot' && d && d.apt) { d0 = d; break; } }
          if (d0) { const w = /월세|반전세/.test(dl0[1]) ? '월세' : /매매/.test(dl0[1]) ? '매매' : '전세'; stat('guide_ctx', { k: 'deal_back' }); bot(`앞서 보신 ${d0.apt} 기준으로 ${w} 시세를 볼게요. 다른 단지면 이름을 알려 주세요.`); t = `${d0.dong ? d0.dong + ' ' : ''}${d0.apt} ${w === '매매' ? '' : w + ' '}시세`; }
        }
      }
      /* [이어서 하기](^rs:줄 id): 잠시 둔 길잡이 흐름을 그대로 되살려 묻던 질문부터 다시 */
      if (qv !== undefined && /^\^rs:/.test(String(qv))) {
        const pm = LOG.find(m => m && m.id === String(qv).slice(4));
        const pz = pm && pm.pz && pm.pz.id ? pm.pz : null;
        if (pm) delete pm.pz;
        const psc = pz && D.sc.find(x => x.id === pz.id);
        if (!psc) { bot('그 얘기는 이미 이어서 했어요. 궁금한 것을 편하게 적어 주세요.'); save(); paint(); return; }
        ST = pz; ST.done = false; ST.asked = null; VPEND = RPEND = SPEND = LPEND = '';
        stat('guide_resume', { s: ST.id });
        bot(`좋아요, 아까 ${C().shortT(psc.id, D)} 얘기를 이어서 할게요.`);
        LOG.push({ who: 'bot', t: '…', typing: 1 }); paint(); LOG.pop();
        await think(D, IX); save(); paint(); return;
      }
      /* 실제 AI 먼저(대표 2026-12-10 10:41 ② '외부 AI 의 언어 이해·자연스러운 대화를 충분히 활용' — engine #239 · 47 문서 12장):
         실제 AI 가 연결된 기기(미리 보기 시험 코드, 또는 대표 승인 뒤 일반 공개 스위치)면 사람이 적은 문장은 언어모델이 먼저 이해하고, 숫자는 집예보 도구(규칙 상담 모듈 포함 — assets/asst-rule-tools.js)
         결과만으로 답해요(llm-gateway numGuard 숫자 검증 + 재시도 1번). 실패·한도·숫자 검증 탈락이면 아래 규칙 경로 그대로(지금과 같은 답). 단추·묻는 중인 답·조건 찾기 되묻기는 규칙 경로 */
      if (aiOn || (o.hybrid && o.llmFirst && t && qv === undefined && !btn && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) && !(TPEND && root.JDJ_ATOPIC && root.JDJ_ATOPIC.isFollow(t, TPEND)) && o.llmFirst())) {   // A8: AI 켜짐 + 자연어면 묻던 상태와 상관없이 AI 먼저
        /* v20 먼저 보여 주기(대표 12/10 18:55 — 서버 왕복 약 4.7초를 기다리는 동안 빈 화면이던 것, 화면 쪽만·비용 0원):
           ① 보내자마자 '확인하고 있어요' 진행 표시(단계: 자료 찾는 중 → 계산 중 → 정리 중) ② 규칙 상담 모듈이 미리 계산한 확실한 숫자 카드가 있으면(assistant-hybrid preCard) 진행 표시 위에 바로
           ③ 실제 AI 문장이 오면 그 카드 아래에 이어 붙임(카드는 한 번만) ④ AI 가 실패하거나 AI_WAIT(카드 있으면 12초·없으면 20초) 안에 안 오면: 카드를 보여 줬으면 카드 + 화면 링크로 마무리, 아니면 아래 규칙 경로 그대로(실패를 알리는 말 없이) */
        let H = null, preM = null, preHold = null, open1 = true;
        const ty = { who: 'bot', t: '…', typing: 1, stage: 'ai' };
        LOG.push(ty); paint();
        /* 대표 12/22 10:27 '규칙 카드는 AI 가 실패·시간 초과일 때만': 미리 계산한 카드는 먼저 보여 주지 않고 들고 있다가, AI 답을 못 받았을 때만 꺼냄 */
        const onPre = c => { if (!open1 || preHold || !c) return false; preHold = c; return false; };
        try {
          const r0 = C().classify(t, D, ctx);
          const hp = o.hybrid(t, { first: 1, guideBusy: false, ruleTop: r0.top ? r0.top.id : null, btn: false, hq: '', onPre, users: usersOf(prev), bots: botsOf(prev), turns: o.turnsOf ? o.turnsOf(prev, t) : prev.filter(m => m && !m.typing && !m.greet).slice(-6).map(m => ({ r: m.who === 'me' ? 'u' : 'b', t: String(m.t || (m.card && m.card.head) || '') })) });
          let tmo = 0; const tw0 = Date.now();
          /* 새 AI 상담 서버 실시간 답(engine 47 문서 24장): 기다리는 시간이 지나도 답 글이 흘러 들어오는 중이면(4초 안에 새 글 — llm-gateway JDJ_ASTREAM_AT) 끝까지 기다림(최대 45초) — 쓰던 답을 지우고 카드로 끝내지 않게 */
          const chk = res => { const lv = +(root.JDJ_ASTREAM_AT || 0); if (lv > tw0 && Date.now() - lv < 6000 && Date.now() - tw0 < 110000) { tmo = setTimeout(() => chk(res), 1000); return; } res({ fallback: 'wait' }); };
          /* 기다리는 시간(두 AI 판단 12/10 — Cloudflare 스트리밍 이전 뒤 다시 조정): 숫자 카드를 먼저 보여 준 간단한 질문은 AI_WAIT(12초),
             카드 없이 AI 답이 핵심인 복잡한 상담은 AI_WAIT_LONG(20초)까지 — 12초가 지나면 진행 문구를 '자세히 계산하고 있어요(조금만 기다려 주세요)'로 바꿔 알림 */
          const w1 = +o.aiWait || AI_WAIT, w2 = +o.aiWaitLong || AI_WAIT_LONG;
          H = await Promise.race([Promise.resolve(hp).catch(() => null), new Promise(res => { tmo = setTimeout(() => {
            if (preM || w2 <= w1) return chk(res);
            ty.stage = 'ai2'; paint(); stat('guide_ai1', { v: 'long' });
            tmo = setTimeout(() => chk(res), w2 - w1);
          }, w1); })]);
          clearTimeout(tmo);
        } catch (e) { H = null; }
        open1 = false;
        { const k = LOG.indexOf(ty); if (k >= 0) LOG.splice(k, 1); }
        if (H && H.msgs && H.msgs.length) {
          stat('guide_ai1', { v: 'ok' });
          const ms = preM ? H.msgs.filter(m => !(m.hy && m.hy.kind === 'card' && preM.hy && m.hy.head === preM.hy.head)) : H.msgs;   // 카드는 한 번만
          ms.forEach(m => {
            /* 먼저 보여 준 카드와 같은 기준·근거 줄은 AI 답에서 한 번 더 쓰지 않음 */
            if (preM && m.hy && m.hy.kind === 'ai') { const a0 = preM.hy.asOf || [], s0 = (preM.hy.src || []).map(x => x.t); m = Object.assign({}, m, { hy: Object.assign({}, m.hy, { asOf: (m.hy.asOf || []).filter(x => a0.indexOf(x) < 0), src: (m.hy.src || []).filter(x => s0.indexOf(x && x.t) < 0) }) }); }
            LOG.push(laterOf(Object.assign({ id: uid(), at: Date.now() }, m)));
          });
          if (ST && (ST.done || aiOn)) ST = null; TPEND = null; if (aiOn) { VPEND = RPEND = SPEND = LPEND = ''; MPEND = null; KPEND = null; } save();   // AI 가 답했으면 묻던 규칙 흐름은 접음(다음 말도 AI 먼저)
          if (preM && o.keepPre) { paint(true); o.keepPre(preM.id); } else paint();
          return;
        }
        stat('guide_ai1', { v: H && H.fallback === 'wait' ? 'wait' : 'fb' });
        if (preHold && !preM) { preM = { who: 'bot', hy: preHold, id: uid(), at: Date.now(), pre: 1 }; LOG.push(preM); stat('guide_ai1', { v: 'pre_fb' }); }   // AI 실패·시간 초과 때만 규칙 카드
        if (H && H.fallback === 'wait') aiSlow = true;
        /* AI 장애 안내(대표 12/12 08:11 '규칙 답으로 몰래 바꾸지 말 것 — AI 장애 때만, 안내 문구와 함께'): 실제 AI 가 답하지 못했고(429·서버 문제·시간 초과) 먼저 보여 준 카드도 없으면 이 화면에서 한 번만 짧게 알림 */
        /* engine docs/collab/58 2순위(대표 12/12 14:24): 장애·시간 초과면 규칙 답으로 몰래 바꾸지 않고 상태 안내 + [다시 시도](같은 질문을 실제 AI 로 다시).
           예산·한도·연결 안 됨(코드·동의·키)처럼 다시 보내도 같은 결과인 이유만 아래 기존 경로(안내 + 집예보 자료 답) */
        const fbWhy = String((H && H.fallback) || 'none').replace(/^chat:/, '');
        const canRetry = t && (!H || H.fallback) && !/^(budget|limit|pubcap|pubday|day|dev|testday|betacap|stop|nocode|code|consent|nokey|nolive|off|slow)$/.test(fbWhy);
        const retryMsg = () => { stat('guide_ai_outage', { v: fbWhy, n: OUTAGE_SAID, retry: 1, pre: preM ? 1 : 0 }); OUTAGE_SAID++;
          bot((fbWhy === 'wait' ? 'AI 답이 평소보다 늦어지고 있어요.' : 'AI 연결이 잠시 원활하지 않아 답을 받지 못했어요.') + (preM ? ' 위 안내는 집예보 자료로 먼저 찾은 것이에요.' : '') + ' 아래 [다시 시도]를 누르면 같은 질문을 AI에 다시 보내요.',
            { quick: [['^ai:' + t.slice(0, 300), '다시 시도']], outage: fbWhy }); };
        if (canRetry && !preM) { retryMsg(); if (ST && ST.done) ST = null; TPEND = null; save(); paint(); return; }
        if (!preM && (!H || H.fallback)) { stat('guide_ai_outage', { v: (H && H.fallback) || 'none', n: OUTAGE_SAID }); bot(OUTAGE_SAID++ ? 'AI 답이 늦어 이번에도 집예보 자료로 먼저 안내해요.' : '지금 AI 연결이 잠시 원활하지 않아 집예보 자료로 먼저 안내해 드릴게요. 잠시 뒤 다시 물어보시면 AI가 이어서 답해요.'); }   // 규칙 답으로 몰래 바뀌지 않게 — 매번 알림(두 번째부터 짧게)   // 12초 넘게 안 오면 아래 혼합 경로에서 서버를 한 번 더 부르지 않음(또 기다리지 않게)
        if (preM) {
          /* 이미 보여 준 카드(규칙 상담 모듈 계산)로 마무리 — 카드의 화면 링크·다음에 물어볼 것만 덧붙임 */
          const c = preM.hy, lk = (c.links || []).filter(l => l && l.href).map(l => ({ t: l.t, href: /^\/[^/]/.test(l.href) && root.location ? root.location.origin + l.href : l.href }));   // '/…' 주소는 그대로(화면 href 가 사이트 앞머리를 또 붙이지 않게)
          if (lk.length) LOG.push({ who: 'bot', id: uid(), at: Date.now(), hy: { kind: 'next', head: '이어서 보기', links: lk } });
          if (c.next) bot(c.next);
          if (canRetry) retryMsg();   // 먼저 보여 준 카드는 두고, AI 답을 못 받은 것은 밝히고 [다시 시도]
          if (ST && ST.done) ST = null; TPEND = null; save(); paint(); return;
        }
      }
      if (aiFirstOn && await planTry(null)) return;   // 실제 AI 가 답하지 못했을 때(실패·한도·숫자 검증 탈락) 전문가 상담 규칙 경로
      /* 조건으로 집 찾기가 되묻는 중('매매로 찾으세요?')이어도 분명한 새 질문(뉴스·금리, 계산 고민, 단지 이름)이면 그 되묻기를 접고 새 질문에 답(12/10 연속 30턴 시험 — 되묻기가 뒤 질문을 모두 삼키던 것) */
      if (t && qv === undefined && !btn && HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS) && root.JDJ_ALEAD) {
        if (!root['JDJ_ANEWS']) await script('assets/asst-news.js?v=2');
        const AL = root.JDJ_ALEAD, ANx = root.JDJ_ANEWS;
        let brk = !!(ANx && ANx.topicOf(AL.newsText(t))) || C().ownQ(t) || /(취득세|양도세|증여세|중개보수|복비|종부세|재산세|금리)/.test(t);
        if (!brk && AL.danjiQ(t) && root.JDJ_ASK) { const r7 = await askV(t).catch(() => null); brk = !!(r7 && r7.segs && r7.segs.some(x => x.pick || (x.cands || []).length >= 2) && AL.realSkipped(r7.skipped).length <= 3); }
        if (brk) { HQS = Object.assign({}, HQS, { asked: null }); stat('guide_hq', { k: 'break' }); }
      }
      /* 앞 문장 + 뒤 질문(대표 12/10 12:57 PC — '집값 상승세 꺾였다는데 청담대림이편한세상4차 최근 거래 시세는?'에 메뉴 바로가기 카드만 나오던 것, assets/asst-lead.js, 비용 0원):
         뉴스·의견·감탄으로 끝나는 앞 절은 떼고 뒤 질문으로 답을 찾아요(앞 문장 주제는 답 뒤에 한 줄 — leadTail). 자주 틀리는 글자·붙여 쓴 질문 말도 고쳐 읽어요.
         금액·집 수·계약 같은 조건이 앞에 있거나 뒤 질문에 대상이 없으면 문장 그대로. 단추·되묻는 중인 답은 건드리지 않음 */
      if (t && qv === undefined && !btn) {
        if (!root.JDJ_ALEAD) await script('assets/asst-lead.js?v=1');
        const AL = root.JDJ_ALEAD;
        if (AL) {
          const busy = MPEND || (ST && ST.id && !ST.done && ST.asked) || (HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) || (TPEND && root.JDJ_ATOPIC && root.JDJ_ATOPIC.isFollow(t, TPEND));
          const LS = busy ? null : AL.split(t);
          if (LS) { stat('guide_lead', { k: LS.kind }); LEADP = LS; t = LS.core; } else t = AL.fix(t);
        }
      }
      /* 대출 갈아타기 점검(대표 12/12 07:29 승인 아이디어 ③, assets/asst-refi.js, 비용 0원): 사용자가 말한 지금 금리·남은 대출금·기간 → 집예보가 받아 둔 은행 공시 금리(fss_loans)와 비교한 한 달 차이.
         은행·상품 이름 없음, 권유 없음, 넣은 값은 이 기기 계산에만. 금리를 되물은 뒤 10분 안의 짧은 답(금리 숫자)은 같은 점검으로 이어 감 */
      if (t && qv === undefined && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS))) {
        const rq = REFIP && Date.now() - REFIP < 600e3 && /\d\s*(%|퍼센트|프로)/.test(t) && t.length <= 60 ? '대출 갈아타기 ' + t : t;
        if (/(대환|갈아\s*타|갈아\s*탈|갈아\s*탄|옮겨\s*(타|갈)|바꿔\s*(타|탈)|리파이낸싱)/.test(rq)) {
          if (!root.JDJ_AREFI) await script('assets/asst-refi.js?v=2');
          const AR = root.JDJ_AREFI;
          if (AR && AR.isRefi(rq)) {
            LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
            let RA = null; try { RA = await AR.answer(rq, newsEnv()); } catch (e) { RA = null; } LOG.pop();
            if (RA && (RA.card || RA.ask)) {
              stat('guide_topic', { k: 'refi' + (RA.ask ? '_ask' : '') });
              const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
              if (RA.ask) { REFIP = Date.now(); bot(RA.ask.t, { why: RA.ask.why, quick: RA.ask.quick }); }
              else { REFIP = 0; bot('', { card: RA.card, links: (RA.links || []).map(abs), sid: 'topic_refi' }); if (RA.next) bot(RA.next); }
              if (ST && ST.done) ST = null; TPEND = null; save(); paint(); return;
            }
          }
        }
      }
      /* 오늘 부동산 뉴스·금리·오늘 거래(대표 12/10 실기기 P0 — '오늘 부동산 가장 중요한 뉴스는 뭐야?'에 메뉴 카드만 나오던 것, assets/asst-news.js, 비용 0원): 공개 news.json·brief/market.json·loan_rates.json 그대로 */
      if (t && qv === undefined && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) && /(뉴스|소식|이슈|헤드라인|기사|화제|금리|금통위|신고가)/.test(t)) {
        if (!root.JDJ_ANEWS) await script('assets/asst-news.js?v=2');
        const AN = root.JDJ_ANEWS;
        if (AN && AN.topicOf(root.JDJ_ALEAD ? root.JDJ_ALEAD.newsText(t) : t)) {   // 단지 이름 속 '뉴스'(의정부디베뉴스타)는 뉴스 질문 아님
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          let NA = null; try { NA = await AN.answer(t, newsEnv()); } catch (e) { NA = null; } LOG.pop();
          if (NA && NA.card) {
            stat('guide_topic', { k: 'news_' + NA.kind });
            const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
            bot('', { card: NA.card, links: (NA.links || []).map(abs), sid: 'topic_news' });
            if (NA.next) bot(NA.next);
            if (ST && ST.done) ST = null; TPEND = null; save(); paint(); return;
          }
        }
      }
      /* 흔한 짧은 질문 바로 답하기(engine #286 — '빌라 시세'·'세금 계산해줘'·'래미안 시세'·'부동산 전망'·'금리 오르면'·'공시가격 조회' 등이 '아직 제가 바로 계산하지 못해요'·엉뚱한 단지로 답하던 것, assets/asst-generic.js, 비용 0원) */
      if (t && qv === undefined && !btn && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) && t.length <= 40) {
        if (!root.JDJ_AGEN) await script('assets/asst-generic.js?v=2');
        let GA = root.JDJ_AGEN ? root.JDJ_AGEN.answer(t) : null;
        /* 지역을 말한 종류 시세('노원구 오피스텔 시세'·'중랑구 단독주택 가격')는 안내 카드 대신 아래 실제 거래 답(asst-kind.js kindAnswer, #463) — 지역 없는 '빌라 시세'만 안내 카드 */
        if (GA && /^gen_(villa|house|offi|land)$/.test(GA.kind) && GA.card && !/^(빌라|다세대|연립|단독|다가구|오피스텔|토지)/.test(String(GA.card.head || ''))) GA = null;
        if (GA && GA.card) {
          stat('guide_topic', { k: GA.kind });
          const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
          bot('', { card: GA.card, links: (GA.links || []).map(abs), sid: 'topic_' + GA.kind });
          if (GA.news) {
            if (!root.JDJ_ANEWS) await script('assets/asst-news.js?v=2');
            let NA = null; try { NA = root.JDJ_ANEWS ? await root.JDJ_ANEWS.answer(GA.news, newsEnv()) : null; } catch (e) { NA = null; }
            if (NA && NA.card) bot('', { card: NA.card, links: (NA.links || []).map(abs), sid: 'topic_news' });
          }
          if (GA.ask) bot(GA.ask);
          if (ST && ST.done) ST = null; TPEND = null; save(); paint(); return;
        }
      }
      /* 이름으로 묻는 청약 일정(engine #239·#109, assets/asst-notice.js, 비용 0원): '서초 롯데캐슬 아트팰리스 청약 언제야?' → 청약홈 공고 날짜 그대로
         (특별공급·1순위·당첨자 발표·계약·입주 예정 + 지금 단계). 맞는 공고가 없거나 길잡이·지역 되묻기 중이면 기존 흐름 그대로 */
      if (t && qv === undefined && !MPEND && !(ST && ST.id && !ST.done && ST.asked) && !(HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS)) && /(청약|분양|순위|특공|특별\s*공급|당첨|발표|계약|공고|접수|입주)/.test(t)) {   // '단지 이름 + 입주 일정'도 공고 카드(PR #270 교차 검증)
        if (!root.JDJ_ANOTICE) await script('assets/asst-notice.js?v=2');
        let NA = null;
        if (root.JDJ_ANOTICE && root.JDJ_ANOTICE.isWhen(t)) { try { NA = root.JDJ_ANOTICE.answer(t, await getJ('cynj', DATA + 'chungyak/notices.json'), todayKst()); } catch (e) { NA = null; } }
        if (NA) {
          stat('guide_topic', { k: 'notice' });
          const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
          if (NA.ask) bot(NA.ask.t, { why: NA.ask.why, quick: NA.ask.quick });
          else { bot('', { card: NA.card, links: NA.links.map(abs), sid: 'topic_notice', subj: NA.subj }); bot(NA.next, { quick: NA.quick }); TPEND = { topic: 'bun', s: {}, at: Date.now(), n: 0 }; }
          if (ST && ST.done) ST = null; save(); paint(); return;
        }
      }
      /* 시세 질문(assets/asst-market.js — 2026-12-09 일반 공개 직후 실제 질문 점검, 비용 0원): 거래 종류(매매·전세·월세)를 먼저 읽고
         단지 + 전세·월세 → 그 단지 전월세(면적별·최근 계약·전세가율), 구·시·동 + 시세 → 지역 요약(중간값·면적대·흐름·거래량),
         '우리 동네 시세'·지역 없는 '전세로 들어가려면 얼마' → 지역을 되묻고(이유 한 줄) 전세 예산은 대표 지역 어림도 함께. 단지 매매 시세는 기존 단지 경로 그대로 */
      /* 부동산 종류 지키기(engine #239 P0 — 대표 12/11 19:38 '청담동 명품거리 건물 최근에 거래된건 알려줘'가 아파트 '디팰리스' 카드로 가던 것): 상가·건물 거래·시세 질문은
         공개 상업업무용 매매 실거래(comm/{구}.json)에서 지역·기간·종류를 맞춰 실제 거래 목록으로. 지역을 되물었으면 다음 짧은 답(구·동)과 합침. 비용 0원 */
      if (t && qv === undefined && !(ST && ST.id && !ST.done && ST.asked && !C().ownQ(t))) {
        if (!root.JDJ_AKIND) await script('assets/asst-kind.js?v=10');
        if (!root.JDJ_AMKT) await script('assets/asst-market.js?v=20');
        const AKd = root.JDJ_AKIND;
        let tk = t;
        if (AKd && KPEND && Date.now() - KPEND.at < 2 * 3600e3 && (KPEND.done ? AKd.followQ && AKd.followQ(t) : t.length <= 20 && !AKd.kindOf(t))) tk = KPEND.t + ' ' + t;   // done: 방금 답한 종류·지역에 이어 묻기(calc #463)
        KPEND = null;
        /* 오피스텔·빌라·단독/다가구·공장/창고·토지·분양권(calc #463 — 대표 12/21 05:05 '전국의 다양한 부동산'): 지역을 말했는데 '지역을 적어 주세요'로 끝나던 것 → 공개 실거래로 답 */
        if (AKd && AKd.kindQ && AKd.kindQ(tk)) {
          LOG.push({ who: 'bot', t: '…', typing: 1, stage: 'kind' }); paint();
          let KA = null; try { KA = await AKd.kindAnswer(tk, Object.assign({ regionFind: root.JDJ_AMKT ? root.JDJ_AMKT.regionFind : null, loadDoc: (f, g) => getJ('kd' + f + g, DATA + f + '/' + g + '.json') }, mktEnv(IX)), todayKst()); } catch (e) { KA = null; }
          LOG.pop();
          if (KA && (KA.card || KA.ask)) {
            if (ST && ST.done) ST = null;
            stat('guide_kind', { k: KA.kind });
            const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
            if (KA.card) bot('', { card: KA.card, links: (KA.links || []).map(abs), sid: 'kind_' + KA.kind });
            if (KA.ask) { bot(KA.ask.t, { why: KA.ask.why, quick: KA.ask.quick && KA.ask.quick.length ? KA.ask.quick : null }); KPEND = { t: tk, at: Date.now() }; }
            else { bot(KA.next || '더 궁금한 것을 편하게 적어 주세요.', { quick: KA.quick && KA.quick.length ? KA.quick : null }); KPEND = { t: tk, at: Date.now(), done: 1 }; }
            TPEND = null; MPEND = null; save(); paint(); return;
          }
        }
        if (AKd && AKd.commQ(tk)) {
          LOG.push({ who: 'bot', t: '…', typing: 1, stage: 'comm' }); paint();
          let KA = null; try { KA = await AKd.commAnswer(tk, Object.assign({ regionFind: root.JDJ_AMKT ? root.JDJ_AMKT.regionFind : null }, mktEnv(IX)), todayKst()); } catch (e) { KA = null; }
          LOG.pop();
          if (KA && (KA.card || KA.ask)) {
            if (ST && ST.done) ST = null;
            stat('guide_comm', { k: KA.kind });
            const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
            if (KA.card) bot('', { card: KA.card, links: (KA.links || []).map(abs), sid: 'comm_' + KA.kind });
            if (KA.ask) { bot(KA.ask.t, { why: KA.ask.why, quick: KA.ask.quick }); KPEND = { t: tk, at: Date.now() }; }
            else { bot(KA.next || '더 궁금한 것을 편하게 적어 주세요.', { quick: KA.quick && KA.quick.length ? KA.quick : null }); KPEND = { t: tk, at: Date.now(), done: 1 }; }
            TPEND = null; MPEND = null; save(); paint(); return;
          }
        }
      }
      if (t && qv === undefined) {
        const gBusyM = ST && ST.id && !ST.done && ST.asked;
        if (!root.JDJ_AMKT) await script('assets/asst-market.js?v=20');
        const MK = root.JDJ_AMKT;
        const hqAsk = HQS && HQS.asked && root.JDJ_HQ && root.JDJ_HQ.alive(HQS);   // 조건으로 집 찾기가 되묻는 중('매매로요'·'압구정동')이면 그 답
        const forceT = root.JDJ_ATOPIC && root.JDJ_ATOPIC.forceOf ? root.JDJ_ATOPIC.forceOf(t, TPEND, { last: LASTSC, log: prev }) : null;   // 은퇴·청약·재개발 상담 중 정정은 그 상담으로
        if (MK && !hqAsk && !forceT && !(TPEND && root.JDJ_ATOPIC && root.JDJ_ATOPIC.isFollow(t, TPEND)) && (!gBusyM || C().ownQ(t) || MPEND)) {
          const it = MK.intent(t);
          if (MPEND || (!it.other && (it.deal || it.price || it.budget))) {
            LOG.push({ who: 'bot', t: '…', typing: 1, stage: 'mkt' }); paint();
            let MA = null; try { MA = await MK.answer(t, mktEnv(IX), MPEND); } catch (e) { MA = null; }
            LOG.pop();
            MPEND = MA && MA.pend ? MA.pend : null;
            if (MA && (MA.card || MA.ask)) {
              if (gBusyM) pauseFlow(D, 'new'); else if (ST && ST.done) ST = null;
              stat('guide_market', { k: MA.kind });
              const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
              if (MA.say) bot(MA.say);
              const dl0 = /wolse/.test(MA.kind) ? 'wolse' : /jeonse/.test(MA.kind) ? 'jeonse' : 'sale';
              const cxM = MA.dj && MA.dj.apt ? { kind: 'danji', dj: MA.dj, deal: dl0 } : MA.rg ? { kind: 'region', rg: { n: MA.rg }, deal: MA.deal || dl0, band: MA.band || '' } : undefined;   // 이어 묻는 말 문맥(assets/asst-ctx.js)
              if (MA.card) bot('', { card: MA.card, links: (MA.links || []).map(abs), sid: 'mkt_' + MA.kind, dj: MA.dj || undefined, cx: cxM });
              if (MA.ask) bot(MA.ask.t, { why: MA.ask.why, quick: MA.ask.quick && MA.ask.quick.length ? MA.ask.quick : null });
              else bot(MA.next || '더 궁금한 것을 편하게 적어 주세요.', { quick: MA.quick && MA.quick.length ? MA.quick : null });
              if (!MA.ask && MA.rg && !(MA.dj && MA.dj.apt) && /아파트/.test(t) && !/(전세|월세)/.test(t)) KPEND = { t, at: Date.now(), done: 1 };   // 지역 아파트 시세 다음 '최근 거래 5건만'·'1년 동안 몇 건' → 그 지역 실거래(asst-kind.js aptr, #463)
              TPEND = null; save(); paint(); return;
            }
          }
        }
      }
      /* 조건으로 집 찾기(engine #168 — 대표 12/8 20:03 휴대폰 '삼성동 청담동에서 방6개 있는 아파트나 빌라 찾아줘'가 '성동구 아파트 90곳'으로 나오던 것):
         assets/home-query.js 한 구조(지역=법정동 사전·주택 종류 OR·방·욕실·주차·준공·재건축 제외·특화)로 받아, 대화에서 더한 조건을 쌓고 고치고 풀어요.
         결과 전에 조건마다 맞음·안 맞음·확인 못 함으로 검사 — 방 개수 자료가 없으면 '방 개수 미확인'으로 따로(면적으로 짐작하지 않음), 실거래와 지금 매물을 구분.
         지도(map/?hq=)·직접 검색(ask/)·단지 화면(mine/ from=hq)도 같은 함수. 비용 0원(바깥 AI 안 부름) */
      if (t && qv === undefined) {
        if (!HQS) { for (let i = prev.length - 1; i >= 0; i--) { const m = prev[i]; if (m && m.hqs) { HQS = m.hqs; break; } } }
        const HQx = await hqReady();
        const gBusy = ST && ST.id && !ST.done && ST.asked;   // 길잡이가 묻는 중이면 그 답이 먼저(새 집 찾기 문장일 때만 가로챔)
        /* 단지를 콕 집은 질문('○○ 시세·전세·관리비·학교·역')은 조건 찾기 대화가 살아 있어도 단지 답이 먼저(대표 12/10 12:57 — 지난 집 찾기 조건이 '○○ 월세 얼마야?'를 '월세 — 반영했어요'로 가로채던 것) */
        let djFirst = false;
        if (HQx && !(HQS && HQS.asked) && root.JDJ_ALEAD && root.JDJ_ALEAD.danjiQ(t) && root.JDJ_ASK && (HQS || HQx.detect(t))) {
          const r9 = await Promise.race([askV(t).catch(() => null), new Promise(res => setTimeout(() => res(null), 5000))]);
          djFirst = !!(r9 && r9.segs && (root.JDJ_ALEAD.pickSegs(r9, t).length || root.JDJ_ALEAD.candsOf(r9)) && root.JDJ_ALEAD.realSkipped(r9.skipped).length <= 3);   // 같은 이름 단지 후보만 있어도 단지 질문('천호동 현대아파트 학교' — '학교면'을 지역으로 읽던 것)
        }
        if (HQx && !djFirst && (gBusy ? HQx.detect(t) : (HQS || HQx.detect(t)))) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          let HR = null; try { HR = await HQx.turn(t, HQx.alive(HQS) ? HQS : null, hqEnv(IX)); } catch (e) { HR = null; }
          LOG.pop();
          if (HR) HQS = HR.S;
          if (HR && HR.handled) {
            if (ST && ST.id && !ST.done && ST.asked) pauseFlow(D, 'new'); else if (ST && ST.done) ST = null;
            stat('guide_hq', { k: (HQS && HQS.asked) || 'res' });
            HR.msgs.forEach(m => {
              const h = m.hy || {};
              if (o.render && h.kind === 'ai') LOG.push({ who: 'bot', id: uid(), at: Date.now(), hy: h, t: m.t });   // 결과(표·더 보기·단추) — 되묻기·한 줄 안내는 보통 말풍선(이유 줄·단추 모양 같게)
              else if (o.render) bot(m.t || h.t || '', { why: h.why || m.why || undefined, quick: h.quick && h.quick.length ? h.quick : null });
              else {
                bot(m.t || h.t || '', { why: h.why || m.why || undefined, quick: h.quick && h.quick.length ? h.quick : null });
                if (h.tbl || (h.links || []).length) bot('', { card: { head: h.tbl ? h.tbl.cap : '같이 보기', ex2: h.tbl ? h.tbl.rows.slice(0, 4).map(r => [r[0], r[1]]) : [] }, links: (h.links || []).map(l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href })), sid: 'hq' });
              }
            });
            LOG[LOG.length - 1].hqs = JSON.parse(JSON.stringify(HQS));
            save(); paint(); return;
          }
        }
      }
      /* 길잡이가 묻는 중에 새 질문(대표 12/8 — 아침 '전세 만기 재계약' 날짜 질문에 멈춘 채 저녁에 '잠실엘스 시세'를 날짜 답으로 받던 것):
         ① 물은 지 2시간이 지났거나 날짜가 바뀌었는데 답 형식(날짜·금액·예/아니요·고르기)에 맞지 않으면 ② 형식에 맞지 않고 새 질문(시세·생활·다른 상담 말·묻는 말투·단지 이름)이면
         흐름을 잠시 두고('아까 ○○ 얘기는 잠시 두고 —' + [이어서 하기]) 아래 경로에서 새 질문으로 답해요. 종부세 공시가격 되묻기의 단지 이름(gsLook)·다른 고민으로 바뀜(switched)은 지금처럼 */
      if (t && qv === undefined && ST && ST.id && !ST.done && ST.asked && C().chatTry) {
        const lastAt = ST.askAt || lastMeAt(prev);
        const stale = C().askStale(lastAt);
        const gsKeep = !stale && C().gsLook && C().gsLook(ST, t, root.JDJ_ASK_CORE);
        if (!gsKeep) {
          const TR = C().chatTry(ST, t, D, ctx);
          if (root.JDJ_ATOPIC && root.JDJ_ATOPIC.forceOf && root.JDJ_ATOPIC.forceOf(t, TPEND, { last: LASTSC, log: prev })) pauseFlow(D, 'new');   // '재개발이 아니라 재건축이야'·'주택연금 말고' — 고친 상담으로 바로(engine #174 C6·D10)
          else if (!TR.fit && !(TR.r.switched && !stale)) {
            let brk = stale || C().ownQ(t) || !!(root.JDJ_ATOPIC && root.JDJ_ATOPIC.topicOf(t));   // 주제 카드 말(분담금·상가 수익률·등기부 등)도 새 질문
            if (!brk && t.length <= 30) { const nm = await dnames(t).catch(() => []); brk = !!(nm && nm.length); }
            if (brk) pauseFlow(D, stale ? 'stale' : 'new');
          }
        }
      }
      /* 방금 비서가 보낸 소식 카드를 이어 묻는 말(대표 12/8 07:52 '위에 알려줬잖아?') — 카드의 단지·평형·기간으로 바로 답(o.ctxAnswer — 내 비서 화면, assets/asst-card.js, 비용 0원). 길잡이가 묻는 중이 아닐 때만 */
      if (o.ctxAnswer && t && qv === undefined && (!ST || !ST.id || ST.done) && !(root.JDJ_ATOPIC && root.JDJ_ATOPIC.forceOf && root.JDJ_ATOPIC.forceOf(t, TPEND, { last: LASTSC, log: prev }))) {   // 상담 중 정정('정비구역 지정이 취소됐대'·'주택연금 빼고')은 소식 카드보다 그 상담으로(engine #248 — 화면에서 '거기'가 소식 카드 단지의 미래 계획으로 가던 것)
        LOG.push({ who: 'bot', t: '…', typing: 1, stage: 'card' }); paint();
        let CA = null; try { CA = await o.ctxAnswer(t, prev, { btn }); } catch (e) { CA = null; }
        LOG.pop();
        if (CA && CA.msgs && CA.msgs.length) { CA.msgs.forEach(m => LOG.push(Object.assign({ id: uid(), at: Date.now() }, m))); ST = null; save(); paint(); return; }
      }
      /* 재산세·종부세 단지 후보 고르기(#gsN) → 그 단지 공시가격으로 계산 */
      if (qv !== undefined && /^#gs\d$/.test(String(qv)) && ST && ST.gsC) {
        ST.gsPick = ST.gsC[+String(qv).slice(3)] || null; ST.gsC = null; ST.gsDone = 0;
        if (ST.gsPick) { await think(D, IX); save(); paint(); return; }
      }
      /* 혼합 비서(o.hybrid — 내 비서 미리 보기만): 여러 조건·두 단지·금액 여러 개·조건 정정은 계획(언어모델 창구) + 집예보 계산 도구로 먼저.
         못 하면(꺼짐·한도·실패·모르는 문장) null → 아래 자체 경로 그대로(engine #142) */
      /* 개념 질문·틀린 전제(전세 계약 전 확인·보증보험·갱신 5%·스트레스 DSR·상속세·'종부세 폐지됐죠?' 등)는 공식 기준 안내 카드로 먼저(guide-core infoAnswer — 300문항 채점 12/5).
         길잡이가 묻는 중이 아닐 때만 · 카드 아래 [계산해 보기]로 같은 고민 계산을 이어요 */
      if (t && qv === undefined && (!ST || !ST.id || ST.done) && C().infoAnswer && !(root.JDJ_ATOPIC && root.JDJ_ATOPIC.forceOf && root.JDJ_ATOPIC.forceOf(t, TPEND, { last: LASTSC, log: prev }))) {
        const IA = C().infoAnswer(t);
        if (IA) {
          const D0 = D, s0 = IA.src && IA.src[0] && D0.src[IA.src[0]];
          const sc0 = IA.sc && D0.sc.find(x => x.id === IA.sc);
          bot('', { card: IA, links: (s0 && /^https?:/.test(s0.url) ? [{ t: '공식 안내 보기', href: s0.url, ext: 1 }] : []), sid: IA.id });
          if (!IA.cont) { bot(IA.ask ? IA.ask.t : '다른 고민도 편하게 적어 주세요.', { quick: sc0 ? [['@' + sc0.id, `${sc0.t.replace(/[?？]$/, '')} — 계산해 보기`]] : null, why: IA.ask && IA.ask.why ? IA.ask.why : undefined }); ST = null; save(); paint(); return; }
          paint();   // 바로잡은 뒤 말씀하신 금액으로 계산도 이어서
        }
      }
      /* 거래량 질문(토지·단독·다가구 매매·전월세, 분양권·입주권 — engine 43 문서 · 토지 대표 12/14 09:57, 대표 12/5 17:49): 국토교통부 실거래 신고 건수로 바로 답(assets/asst-volume.js, 비용 0원).
         세금·자격·전매 제한 질문은 가로채지 않음(asst-volume NOT). 길잡이가 묻는 중이 아닐 때만 */
      const volQ = VPEND && t && qv === undefined && (!ST || !ST.id || ST.done) && !C().ownQ(t) && !/(분양권|입주권|전매|단독|다가구|토지|땅|임야|농지|논밭|전답|나대지|잡종지|맹지)/.test(t) && t.length <= 30 && root.JDJ_AVOL && (C().extract(t, ctx).region || (root.JDJ_VOL && root.JDJ_VOL.sidOf(t))) ? root.JDJ_AVOL.follow(VPEND, t) : t;   // 지역을 되물은 뒤 '강남구'처럼 지역만 적으면 앞 질문과 합침
      VPEND = '';
      if (volQ && qv === undefined && (!ST || !ST.id || ST.done) && /(분양권|입주권|전매|단독|다가구|토지|땅|임야|농지|논밭|전답|나대지|잡종지|맹지)/.test(volQ)) {
        if (!root.JDJ_VOL) await script('assets/volume-core.js?v=7');
        if (!root.JDJ_AVOL) await script('assets/asst-volume.js?v=3');
        if (root.JDJ_AVOL && root.JDJ_AVOL.detect(volQ)) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          const VA = await root.JDJ_AVOL.answer(volQ, { G: C(), ctx }).catch(() => null); LOG.pop();
          if (VA && VA.ask) { VPEND = volQ; bot(VA.ask.t, { why: VA.ask.why }); ST = null; save(); paint(); return; }
          if (VA && VA.card) {
            stat('guide_volume', { k: VA.kind });
            bot('', { card: VA.card, links: (VA.links || []).map(l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href })), sid: 'volume' });
            bot('다른 지역·종류도 물어봐 주세요. 예: ‘성북구 입주권 거래 1년 동안 몇 건이에요?’');
            ST = null; save(); paint(); return;
          }
        }
      }
      /* 동네 구성 통계 질문('송파구 1·2인 가구 비중은?', '이 동네 집이 오래된 편이에요?' — engine #193·#194): 공식 통계 숫자·기준 시점·출처로 바로 답(assets/region-stats-core.js, 비용 0원).
         지역이 없으면 이유와 함께 되묻고, 다음 말(구 이름)과 합쳐 답함. 세금·대출·청약 자격 질문은 가로채지 않음 */
      const rsQ = RPEND && t && qv === undefined && (!ST || !ST.id || ST.done) && !C().ownQ(t) && t.length <= 30 && C().extract(t, ctx).region ? `${t} ${RPEND}` : t;
      RPEND = '';
      if (rsQ && qv === undefined && (!ST || !ST.id || ST.done)) {
        if (!root.JDJ_RSTAT) await script('assets/region-stats-core.js?v=2');
        if (root.JDJ_RSTAT && root.JDJ_RSTAT.topicOf(rsQ)) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          const RA = await root.JDJ_RSTAT.answer(rsQ, { G: C(), ctx }).catch(() => null); LOG.pop();
          if (RA && RA.ask) { RPEND = rsQ; bot(RA.ask.t, { why: RA.ask.why }); ST = null; save(); paint(); return; }
          if (RA && RA.card) {
            stat('guide_region_stats', { k: RA.topic });
            bot('', { card: RA.card, links: (RA.links || []).map(l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href })), sid: 'region_stats' });
            bot('다른 동네·통계도 물어봐 주세요. 예: ‘마포구 무주택 가구 비율’, ‘분당구 출퇴근 어디로 많이 해요?’');
            ST = null; save(); paint(); return;
          }
        }
      }
      /* 가까운 지하철역 질문('해운대 두산위브더제니스 근처 지하철역?', '범어 SK뷰 역까지 몇 분?' — engine 44 문서 72번, 2026-12-07): 단지 좌표 → 공개 poi 역 목록
         (수도권 서울시 역사마스터 · 지방 도시철도 전국도시철도역사정보 표준데이터)으로 가장 가까운 역·직선 거리·걸어서 어림(assets/station-near.js, 비용 0원).
         개통·착공·계획 질문은 가로채지 않음(미래 계획 상담 몫). 단지를 못 찾으면 이유와 함께 되묻고, 다음 말(단지 이름)과 합쳐 답함 */
      const snQ = SPEND && t && qv === undefined && (!ST || !ST.id || ST.done) && !C().ownQ(t) && t.length <= 30 ? `${t} 근처 지하철역` : t;
      SPEND = '';
      if (snQ && qv === undefined && (!ST || !ST.id || ST.done)) {
        if (!root.JDJ_STN) await script('assets/station-near.js?v=2');
        if (root.JDJ_STN && root.JDJ_STN.detect(snQ)) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          const sdOf = id => (IX.sido || []).find(x => x.id === id) || null;
          const SA = await root.JDJ_STN.answer(snQ, { findDanji: n => danjiOf(n, { cands: 1 }), guOf: c => (regionOf(IX, c) || {}).name || '',
            xyOf: d => { const so = sdOf(d.sd); return so ? xyOf(so).then(X => (X && X[[d.code, d.dong, d.jibun].join('|')]) || null) : null; },
            poi: sd => root.JDJ_STN.load(DATA, sd),
            mineUrl: d => 'mine/?sd=' + encodeURIComponent(d.sd) + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun, d.apt].join('|')),
            mapUrl: d => 'map/?sd=' + encodeURIComponent(d.sd) + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun, d.apt].join('|')) + '&f=1&po=1' }).catch(() => null);
          LOG.pop();
          if (SA && SA.ask) { SPEND = '1'; if (SA.ask.quick) SPEND = ''; bot(SA.ask.t, { why: SA.ask.why, quick: SA.ask.quick || null }); ST = null; save(); paint(); return; }
          if (SA && SA.card) {
            stat('guide_station', { far: SA.list && SA.list.length ? 0 : 1 });
            bot('', { card: SA.card, links: (SA.links || []).map(l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href })), sid: 'station', dj: SA.d && SA.d.apt ? { code: SA.d.code, dong: SA.d.dong, apt: SA.d.apt } : undefined });   // dj: 이어 묻는 '전세는?'·'관리비는?'이 이 단지로(12/10 연속 30턴 시험)
            bot('다른 단지도 물어봐 주세요. 예: ‘대전 둔산 크로바 근처 지하철역’, ‘수성구 범어 SK뷰 역까지 몇 분?’');
            ST = null; save(); paint(); return;
          }
        }
      }
      /* 관리비·가까운 대형마트·공매 물건(engine 44 문서 78·75·81번 — 대표 12/7 19:52 활용신청 자료): 'OO 관리비 얼마예요?'·'OO 근처 대형마트'·'OO구 공매 물건'
         → 공개 자료 숫자·기준 시점·출처로 바로 답(assets/asst-life.js, 비용 0원). 단지·지역이 없으면 이유와 함께 되묻고 다음 말과 합침. 세금·대출·청약은 가로채지 않음 */
      const lfQ = LPEND && t && qv === undefined && (!ST || !ST.id || ST.done) && !C().ownQ(t) && t.length <= 30 ? `${t} ${LPEND}` : t;
      LPEND = '';
      if (lfQ && qv === undefined && (!ST || !ST.id || ST.done) && /(관리비|관리\s*비용|충당금|장충금|마트|백화점|쇼핑|아울렛|코스트코|트레이더스|공매|온비드|경매|미세먼지|버스|정류장|정류소|생활\s*환경|생활\s*편의|편의\s*시설|주변\s*시설|인프라|주변\s*생활|살기\s*(좋|편|어때|어떤)|주변\s*환경|동네\s*환경|학교|초등|중학교|고등학교|학군|학원가|배정)/.test(lfQ)) {
        if (!root.JDJ_KCOST) await script('assets/kcost-view.js?v=1');
        if (!root.JDJ_ONBID) await script('assets/onbid-view.js?v=1');
        if (!root.JDJ_LIFE) await script('assets/life-view.js?v=5');
        if (!root.JDJ_STN) await script('assets/station-near.js?v=2');
        if (!root.JDJ_NEAR) await script('assets/near-core.js?v=3');
        if (!root.JDJ_ALIFE) await script('assets/asst-life.js?v=6');
        if (root.JDJ_ALIFE && root.JDJ_ALIFE.topicOf(lfQ)) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          const AK = root.JDJ_ASK;
          const findDanji = n => AK ? (AK.find ? AK.find(n) : askV(n)).then(r => { const AL = root.JDJ_ALEAD, p0 = AL ? AL.pickSegs(r, n)[0] : null, c0 = AL ? AL.candsOf(r) : null; const s0 = r && r.segs && (p0 || (c0 ? { cands: c0 } : null) || r.segs.find(x => x.pick || (x.cands || []).length)); if (!s0) return null; if (s0.pick) return { pick: s0.pick, cands: s0.cands, loose: !!s0.loose }; const nc = narrowC(s0.cands, n); return nc.length === 1 ? { pick: nc[0], cands: [], loose: !!s0.loose } : { pick: null, cands: nc, loose: !!s0.loose }; }).catch(() => null) : Promise.resolve(null);
          const LA = await root.JDJ_ALIFE.answer(lfQ, { G: C(), ctx, A: root.JDJ_ASK_CORE, findDanji }).catch(() => null); LOG.pop();
          if (LA && LA.ask) { LPEND = LA.ask.key === 'pick' ? '' : lfQ; bot(LA.ask.t, { why: LA.ask.why, quick: LA.ask.cands ? LA.ask.cands.map(d => ['~' + `${(regionOf(IX, d.code) || {}).name || ''} ${d.dong} ${d.apt}`.trim() + ' ' + ({ cost: '관리비', bus: '근처 버스정류장', life: '주변 생활환경' }[LA.topic] || '근처 대형마트'), `${(regionOf(IX, d.code) || {}).name || ''} ${d.dong} ${d.apt}`.trim()]) : null }); ST = null; save(); paint(); return; }
          if (LA && LA.card) {
            stat('guide_life', { k: LA.topic });
            bot('', { card: LA.card, links: (LA.links || []).map(l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href })), sid: 'life_' + LA.topic, dj: LA.d && LA.d.apt ? { code: LA.d.code, dong: LA.d.dong, apt: LA.d.apt } : undefined });
            bot(LA.topic === 'auction' ? '다른 지역도 물어봐 주세요. 예: ‘수원시 영통구 공매 물건 있어요?’' : LA.topic === 'bus' || LA.topic === 'life' ? '다른 단지도 물어봐 주세요. 예: ‘은마 근처 버스정류장’, ‘아이 키우기에 헬리오시티 주변 생활환경 어때요?’' : '다른 단지도 물어봐 주세요. 예: ‘헬리오시티 관리비 얼마예요?’, ‘은마 근처 대형마트’');
            ST = null; save(); paint(); return;
          }
        }
      }
      /* 이어지는 상담 주제 카드(engine #239 — 대표 12/8 13:59 '비서톡 최우선'): 분양 카드+내 현금·전월세 이자·상가·건물 수익률·땅에 건축·분담금·재개발 권리·은퇴 자금·공급·
         실거래 신고/취소·등기부·보증보험·비교 리포트, 그리고 앞에서 말한 조건을 기억해 짧은 다음 말('공실 두 달 가정'·'대출 4억이면?')을 같은 주제로 이어 계산(assets/asst-topics.js, 비용 0원).
         숫자는 사용자 말·카드 값·법령 기준만, 자료가 없으면 없다고 + 대안 화면. 시험: tools/assistant-eval/journey.js(20개 상황 60 발화) */
      /* 여러 채 정리 순서를 묻는 중 '2015년 6억에 사서 지금 15억, 살고 있어요' → 그 집을 받아 두고(다시 묻지 않음) 두 채가 되면 순서별 양도세 계산(guide-core houseIn — engine #239 J05) */
      if (t && qv === undefined && (!ST || !ST.id || ST.done) && C().houseIn) {
        const HI = C().houseIn(t, ctx, LASTSC, TPEND, todayKst());
        if (HI && HI.ask) { if (HI.last) LASTSC = HI.last; bot(HI.ask.t, { why: HI.ask.why || undefined }); save(); paint(); return; }   // 0월·13월·미래 날짜·네 번째 집·같은 이름 지역 — 받지 않고 되묻기(engine #168 10:50Z)
        if (HI && HI.fix) bot(HI.fix);
        if (HI) { ST = HI.st; if (ST.a.region && ST.a.region.code) ST.a.region = regionOf(IX, ST.a.region.code) || ST.a.region; (ST.a.mlist || []).forEach(h => { if (h.region && h.region.code && !h.region.sd) h.region = regionOf(IX, h.region.code) || h.region; }); TPEND = null; await think(D, IX); save(); paint(); return; }
      }
      if (t && qv === undefined && (!ST || !ST.id || ST.done) && root.JDJ_ATOPIC) {
        if (/(가점|무주택|부양|통장|\d\s*(년|명))/.test(t) && !root.JDJ_CYE) await script('chungyak/cy-engine.js?v=8');   // 청약 가점 바로 계산(asst-topics cyscore — 계산기와 같은 함수)
        const AT = root.JDJ_ATOPIC, r0 = C().classify(t, D, ctx);
        const RENTE = { loadRent: rentFull, loadRentDj: rentDj, jeonse: root.JDJ_ACARD && root.JDJ_ACARD.jeonse };
        let TA = null;
        try { TA = await AT.danjiRent(t, prev, RENTE); } catch (e) { TA = null; }
        if (!TA) try { TA = AT.answer(t, TPEND, { last: LASTSC, log: prev, ruleScore: r0.top ? r0.top.score : 0 }); } catch (e) { TA = null; }
        if (TA && TA.need && AT.supplyFill) { LOG.push({ who: 'bot', t: '…', typing: 1 }); paint(); try { TA = await AT.supplyFill(TA, mktEnv(IX)); } catch (e) { /* 자료를 못 받으면 원래 카드 */ } LOG.pop(); }   // 입주 예정 물량: 공개 rent/index.json(청약홈 공고 집계)로 채움(engine #239 · 47 문서 7장 ②)
        if (TA) {
          stat('guide_topic', { k: TA.topic });
          const abs = l => Object.assign({}, l, { href: /^(https?:|\/)/.test(l.href) ? l.href : BASE + l.href });
          if (TA.say) bot(TA.say);
          if (TA.card) bot('', { card: TA.card, links: (TA.links || []).map(abs), sid: 'topic_' + TA.topic });
          if (TA.ask) bot(TA.ask.t, { why: TA.ask.why, quick: TA.ask.quick && TA.ask.quick.length ? TA.ask.quick : null });
          else bot(TA.next || '더 궁금한 것을 편하게 적어 주세요.', { quick: (TA.quick || []).length ? TA.quick : null });
          TPEND = TA.pend; ST = null; save(); paint(); return;
        }
      }
      /* 단지 하나의 시세만 묻는 단순 질문은 혼합 상담(미래 계획 등)보다 아래 단지 시세 경로가 먼저(12/10 대량 시험 — '왕십리삼성아파트 84 얼마에 팔렸어?'가 노선 계획 카드로) */
      let djOnly = false;
      if (o.hybrid && t && root.JDJ_ALEAD && root.JDJ_ALEAD.priceOnly(t) && root.JDJ_ASK && qv === undefined) { const r8 = await askV(t).catch(() => null); djOnly = !!(r8 && r8.segs && root.JDJ_ALEAD.pickSegs(r8, t).length && root.JDJ_ALEAD.realSkipped(r8.skipped).length <= 3); }
      if (o.hybrid && t && qv === undefined) {
        let H = null;
        LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
        if (!djOnly && !aiSlow) try { const r0 = C().classify(t, D, ctx); H = await o.hybrid(t, { guideBusy: !!(ST && ST.id && !ST.done), ruleTop: r0.top ? r0.top.id : null, btn, hq: HQS && root.JDJ_HQ && root.JDJ_HQ.alive(HQS) ? root.JDJ_HQ.brief(HQS.Q) : '', turns: o.turnsOf ? o.turnsOf(prev, t) : prev.filter(m => m && !m.typing && (m.t || (m.hy && m.hy.t))).slice(-6).map(m => ({ r: m.who === 'me' ? 'u' : 'b', t: m.t || m.hy.t })), ctxCard: o.ctxCard ? o.ctxCard(prev, t) : null, users: usersOf(prev), bots: botsOf(prev) }); } catch (e) { H = null; }
        LOG.pop();
        if (H && H.msgs && H.msgs.length) { H.msgs.forEach(m => LOG.push(Object.assign({ id: uid(), at: Date.now() }, m))); ST = null; save(); paint(); return; }
      }
      const mem = memory(IX);
      /* 방금 청약 가점 바로 계산(asst-topics cyscore)에서 말한 부양가족·집 여부는 청약 상담(cy_where)에서 다시 묻지 않음 */
      if (TPEND && TPEND.topic === 'cyscore' && TPEND.s && Date.now() - (TPEND.at || 0) <= 2 * 3600e3) {
        const cs = TPEND.s, put = (k, v) => { if (v != null && v !== '' && mem.m[k] == null) { mem.m[k] = v; mem.from[k] = '방금 말씀하신 값'; } };
        put('deps', cs.deps); put('homeown', cs.own === 'yes' ? 'y' : cs.own === 'none' ? 'n' : null);
      }
      if (!ST || !ST.id || ST.done && qv === undefined) {
        const s0 = C().chatStart(t, D, ctx, mem);
        /* 고민이 아니면 단지 이름부터(첫 화면 칸과 같게 — 다른 화면 맨 위 상담 칸에서 '헬리오시티'처럼 물어도 단지 시세로, Codex P2) */
        /* 긴 문장이어도 시세 질문('파크리오 최근 실거래가 알려 주세요')이면 단지부터(300문항 채점 12/5) */
        const priceQ = /(시세|실거래|얼마|신고가|급매|매매가|호가)/.test(t);
        const djSc = s0.id && priceQ && ['high_bargain', 'school_move', 'find_home'].indexOf(s0.id) >= 0 && !(s0.a && s0.a.danji);   // '리센츠 34평 신고가예요?'·'○○ 시세랑 학교' — 단지 이름이 있으면 그 단지부터
        /* 낱말이 모두 상담 주제 말('리모델링하면 수익 어때?'·'금리 내리면 집값 오를까?')이면 단지 이름 찾기 생략 — 전국 목록·오타 찾기로 휴대폰 5~8초 걸리고
           '금리'가 '해금리더스'처럼 엉뚱한 단지로 잡히던 것(ask-core topicOnly, 2026-12-09) */
        const topicQ = !!(root.JDJ_ASK_CORE && root.JDJ_ASK_CORE.topicOnly && root.JDJ_ASK_CORE.topicOnly(t));
        /** 단지 시세 카드(최근 실거래·기준 월·면적) + 다음 행동 — 단지 경로와 마지막 수단(메뉴 카드 대신)이 함께 씀 */
        /* 말한 종류(건물·상가·토지·오피스텔…)가 아파트가 아닌데 아파트 단지로 바꿔 답하지 않기(assets/asst-kind.js — 단지 카드·비슷한 단지 단추·마지막 수단 모두) */
        if (!root.JDJ_AKIND) await script('assets/asst-kind.js?v=10');
        const kindMis = nm => !!(root.JDJ_AKIND && root.JDJ_AKIND.mismatch(t, nm));
        const kindMiss = () => { const el = root.JDJ_AKIND.elsewhere(t) || { say: '', links: [] }; stat('guide_kind_block', {}); bot(el.say, { links: el.links.map(l => Object.assign({}, l, { href: BASE + l.href })) }); ST = null; save(); paint(); };
        const djShow = async (picks, res, fzNote) => {
          if (picks && picks[0] && kindMis(picks[0].apt)) { kindMiss(); return; }
          const d0 = picks[0], dj = { sd: d0.sd, code: d0.code, dong: d0.dong, jibun: d0.jibun, apt: d0.apt, band: res && res.hint ? root.JDJ_ASK_CORE.pickBand(d0, res.hint) : '' };
          if (fzNote) bot(fzNote);
          const F0 = await danjiFacts(dj, IX, { fast: true, want: res && res.hint && res.hint.area }).catch(() => null);
          const url = root.JDJ_ASK_CORE.target(picks.map(d => ({ d, band: dj.band })), res && res.hint, 'home');
          const px0 = F0 ? (F0.price || (F0.last && F0.last.price) || 0) : 0, bd0 = (F0 && F0.band) || dj.band;
          const cx0 = { kind: 'danji', dj: { sd: dj.sd, code: dj.code, dong: dj.dong, jibun: dj.jibun || '', apt: dj.apt, band: bd0 }, deal: 'sale', px: px0 || undefined, gu: (regionOf(IX, dj.code) || {}).name || undefined };   // gu: 대출·세금 이어 묻기에 지역(규제지역 여부)을 함께 넘김
          bot('', { card: danjiCard(F0, picks), links: [{ t: picks.length > 1 ? '나란히 비교하기' : '시세·점수 자세히 보기', href: url }], sid: 'danji', dj: { code: dj.code, dong: dj.dong, apt: dj.apt, band: bd0 }, cx: cx0 });
          try { if (root.JDJ_AMEM) picks.slice(0, 3).forEach(d => root.JDJ_AMEM.add('search', { code: d.code, dong: d.dong, apt: d.apt, band: d === d0 ? dj.band : '' })); } catch (e) {}
          /* 다음 행동(능동 제안 — 대표 12/9 15:38): 이 단지 전세·옆 단지 비교·이 집 대출 한도(실제 화면 링크, 시세로 채워 열림) */
          nextBot(cx0, '다른 단지나 고민도 편하게 적어 주세요.'); ST = null; save(); paint();
        };
        if ((!s0.id || djSc) && !topicQ && (t.split(/\s+/).length <= 4 || priceQ) && root.JDJ_ASK && root.JDJ_ASK_CORE && root.JDJ_MINE) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          let res = await root.JDJ_ASK.ask(t).catch(() => null); LOG.pop();
          /* 건너뛴 낱말 수는 '질문 말'(최근·거래·요즘·알려줘·몇 분 등)을 빼고 셈(assets/asst-lead.js realSkipped — 대표 12/10 12:57 '최근 거래 시세는?' 같은 말이 쌓여 찾은 단지를 버리던 것) */
          const skN = res && res.skipped ? (root.JDJ_ALEAD ? root.JDJ_ALEAD.realSkipped(res.skipped).length : res.skipped.length) : 0;
          let picks = res && res.segs && skN <= (t.split(/\s+/).length <= 4 && !priceQ ? 1 : 3) ? (root.JDJ_ALEAD ? root.JDJ_ALEAD.pickSegs(res, t) : (res.segs || []).filter(x => x.pick)).map(x => x.pick) : [], fzNote = '';
          /* 브랜드 줄임말·시공사 붙인 이름('힐스송파위례'·'고덕롯데롯데캐슬')은 다른 표기로 한 번 더(asst-lead variants) */
          if (!picks.length && root.JDJ_ALEAD) for (const v of root.JDJ_ALEAD.variants(t)) { const rv = await root.JDJ_ASK.ask(v).catch(() => null); const pv = rv && rv.segs ? root.JDJ_ALEAD.pickSegs(rv, v).map(x => x.pick) : []; if (pv.length && root.JDJ_ALEAD.realSkipped(rv.skipped).length <= 3) { picks = pv; res = rv; break; } const cv = rv && root.JDJ_ALEAD.candsOf(rv), nv = cv ? narrowC(cv, v) : []; if (nv.length === 1) { picks = nv; res = rv; break; } if (cv && !(res && res.segs && res.segs.some(x => (x.cands || []).length))) { res = rv; t = v; } }   // 다른 표기로 찾은 후보도 지역 말로 좁혀 봄
          /* 오타 단지 이름('운마'→은마): 못 찾았거나 건너뛴 말이 있으면 자모 편집 거리로 한 번 더(ask-core fuzzy) — 비슷한 후보가 여럿이면 단추로 되묻기 */
          /* 비슷한 단지 단추를 누르면 물은 면적·거래 종류(34평·84㎡·전세)를 그대로 이어서(단추가 '○○ 시세'만 보내 면적·전세가 사라지던 것) */
          const candTail = (res && res.hint && res.hint.area ? ` ${res.hint.area}㎡` : '') + (/월세|반전세/.test(t) ? ' 월세' : /전세|전셋/.test(t) ? ' 전세' : '') + ' 시세';
          if ((!picks.length || skN) && root.JDJ_ASK.fuzzyFind) {   // 질문 말만 건너뛰었으면 찾은 단지 그대로(오타 찾기가 '청담대림이편한세상4차'를 4차 아닌 단지로 바꾸던 것)
            const fz = await root.JDJ_ASK.fuzzyFind(t).catch(() => null);
            if (fz && fz.pick && (!picks.length || fz.pick.apt !== picks[0].apt)) { picks = [fz.pick]; fzNote = `‘${(root.JDJ_ASK_CORE.nameText(t).name || t).trim()}’ 단지는 없어서 이름이 가장 비슷한 ‘${fz.pick.apt}’로 찾았어요. 다른 단지면 알려 주세요.`; }
            else if (!picks.length && fz && fz.cands && fz.cands.length && narrowC(fz.cands, t).length === 1 && narrowC(fz.cands, t).length < fz.cands.length) { picks = narrowC(fz.cands, t); }
            else if (!picks.length && fz && fz.cands && fz.cands.length && fz.cands.every(d => kindMis(d.apt))) { kindMiss(); return; }
            else if (!picks.length && fz && fz.cands && fz.cands.length) { bot('혹시 이 단지인가요? 이름이 비슷한 단지를 찾았어요.', { quick: fz.cands.slice(0, 3).map(d => ['~' + d.apt + candTail, `${(regionOf(IX, d.code) || {}).name || ''} ${d.dong} ${d.apt}`.trim()]), why: (C().WHY || '') + '단지마다 시세·공시가격이 달라서, 맞는 단지를 골라야 숫자가 정확해요' }); ST = null; save(); paint(); return; }
          }
          /* 같은 이름 단지가 여러 곳(우성·현대3차·한양아파트)인데 오타 찾기도 못 고르면 그 후보로 되묻기 — 긴 시세 문장('우성 실거래가 알려줘')이 '못 알아들음'으로 가던 것(12/10 대량 시험) */
          if (!picks.length && res && res.segs) { let cs = root.JDJ_ALEAD ? root.JDJ_ALEAD.candsOf(res) : (res.segs.find(x => (x.cands || []).length >= 2) || {}).cands; if (cs) { cs = narrowC(cs, t); if (!cs.length) cs = null; else if (cs.length === 1) { await djShow(cs, res, ''); return; } } if (cs && cs.every(d => kindMis(d.apt))) { kindMiss(); return; } if (cs) { bot('같은 이름 단지가 여러 곳이에요. 어느 단지인가요?', { quick: cs.slice(0, 4).map(d => ['~' + `${d.dong} ${d.apt}` + candTail, `${(regionOf(IX, d.code) || {}).name || ''} ${d.dong} ${d.apt}`.trim()]), why: (C().WHY || '') + '단지마다 시세·공시가격이 달라서, 맞는 단지를 골라야 숫자가 정확해요' }); ST = null; save(); paint(); return; } }
          if (picks.length) { await djShow(picks, res, fzNote); return; }
        }
        /* 규칙이 못 알아들었거나(고민 없음) 비슷한 고민이 여럿이라 애매할 때만 AI */
        const weak = s0.id && s0.r && s0.r.top && s0.r.top.score < 5 && (s0.r.alts || []).length > 0;
        if ((!s0.id || weak) && t && AI()) {
          LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
          const rr = await aiAsk(null, prev, t, D); LOG.pop();
          const P = rr ? C().aiPlan(rr, null, D, ctx, t) : null;
          if (P && P.kind === 'off') { bot(P.say || AI_OFF_MSG, { quick: pri4(D) }); ST = null; save(); paint(); return; }
          if (P && P.kind === 'start') {
            ST = aiStart(P, t, D, ctx, mem); ST.gsQ = t; const sc = D.sc.find(x => x.id === ST.id);
            bot((P.say ? P.say + ' ' : '') + `‘${sc.t}’ 기준으로 계산해 볼게요.`);
            LOG.push({ who: 'bot', t: '…', typing: 1 }); paint(); LOG.pop();
            await think(D, IX); save(); paint(); return;
          }
          if (P && P.kind === 'ask' && !s0.id) { aiQuestion(P); ST = null; save(); paint(); return; }
        }
        /* 계산 고민이 아닌 안내(주택연금 가입 기준 등 — guide-core infoAnswer, 공식 기준만) */
        if (!s0.id) {
          const F = await feats().catch(() => null), fl = F ? C().findFeatures(t, F, D.lex).filter(featOn) : [];
          /* 메뉴 바로가기 카드는 마지막 수단(대표 12/10 12:57 '수십 번을 물어도 전문가처럼'): 문장에 단지 이름이 있으면(건너뛴 말이 많아 단지 경로가 놓친 긴 문장) 그 단지 실거래부터 숫자로 */
          const AL = root.JDJ_ALEAD, subj = AL && AL.hasSubject(t);
          if (subj && !topicQ && root.JDJ_ASK && root.JDJ_ASK_CORE && root.JDJ_MINE) {
            const r2 = await Promise.race([askV(t).catch(() => null), new Promise(res => setTimeout(() => res(null), 5000))]);
            const pk = r2 && r2.segs ? r2.segs.filter(x => x.pick).map(x => x.pick) : [];
            if (pk.length && kindMis(pk[0].apt)) { kindMiss(); return; }
            if (pk.length && AL.realSkipped(r2.skipped).length <= 4) { bot(`${josa(pk[0].apt, '으로', '로')} 알아들었어요. 물어보신 내용을 바로 계산할 자료는 찾지 못해, 이 단지의 최근 실거래부터 보여 드려요.`); await djShow(pk.slice(0, 1), r2, ''); return; }
          }
          const miss0 = subj ? t.replace(/[?!？！.,~…]/g, ' ').split(/\s+/).filter(w => w && !AL.qword(w)).slice(0, 3).join(' ') : '';
          if (fl.length) {
            bot(miss0 ? `‘${miss0}’에 맞는 단지·지역을 찾지 못했어요. 단지 이름(예: 잠실엘스)이나 구·동 이름을 다시 적어 주시면 실제 거래 숫자로 답할게요. 아래 화면에서 직접 찾아볼 수도 있어요.` : '이 화면이 도움이 될 것 같아요.', { card: { head: fl[0].t, nums: [], ex: fl[0].d }, links: fl.slice(0, 3).map(f => ({ t: f.t, href: BASE + f.url })), menu: 1 });
            if (!miss0) bot('무엇을 계산해 드릴까요? 단지·지역 이름이나 금액을 함께 적어 주시면 숫자로 답할게요.');
          }
          else {
            if (!o.noMiss) logMiss(t, 'solve');
            /* 못 알아들어도 같은 문장을 되풀이하지 않고, 알아들은 것(단지·금액·날짜·지역)을 되짚고 가장 가까운 고민 2~3개를 단추로(대표 실사용 12/4 18:34) */
            /* '그럼 전세는?'·'월세는요?'처럼 대상 없이 거래만 물으면 못 알아들음 대신 — 이 대화에서 본 단지·지역으로 되묻기(단추) */
            const dl = /^(?:그럼|그러면|그리고|혹시)?\s*(전세|월세|반전세|매매|전셋값)\s*(?:는|은|도|가|시세|가격|값)?\s*(?:요|얼마|얼마야|얼마예요|어때|어때요|는요|은요)?\s*[?？.!~]*$/.exec(t);
            if (dl) {
              const seen = [], w = /월세|반전세/.test(dl[1]) ? '월세' : /매매/.test(dl[1]) ? '매매' : '전세';
              for (let i = LOG.length - 1; i >= 0 && seen.length < 3; i--) { const m = LOG[i], d = m && ((m.cx && m.cx.dj) || m.dj); if (d && d.apt && !seen.some(x => x.apt === d.apt)) seen.push(d); }
              bot(seen.length ? `어느 단지 ${w}를 볼까요? 이 대화에서 보신 단지예요.` : `어느 단지나 지역의 ${w}를 볼까요? 단지 이름(예: 잠실엘스 ${w})이나 구 이름(예: 송파구 ${w})을 적어 주세요.`, { quick: seen.length ? seen.map(d => ['~' + `${d.dong ? d.dong + ' ' : ''}${d.apt} ${w} 시세`, `${d.apt} ${w}`]) : null, why: (C().WHY || '') + `${w} 시세는 단지·지역마다 달라서 어디인지 알아야 실제 계약으로 답할 수 있어요` });
              ST = null; save(); paint(); return;
            }
            const names = await dnames(t);
            const prevMiss = LOG.filter(m => m && m.miss).length;
            const H = C().missHelp(t, D, ctx, { names, n: prevMiss });
            bot(H.t, { quick: H.quick, miss: 1, why: H.quick && H.quick.length ? H.why : undefined });
          }
          ST = null; save(); paint(); return;
        }
        if (s0.r && s0.r.slots && s0.r.slots.region) s0.r.slots.region = regionOf(IX, s0.r.slots.region.code);
        ST = s0; delete ST.r; ST.gsQ = t; if (C().heard) ST._heard = C().heard(t, ctx);
        if (ST.a.region && ST.a.region.code) ST.a.region = regionOf(IX, ST.a.region.code) || ST.a.region;
        const sc = D.sc.find(x => x.id === ST.id);
        bot(`알겠어요. ‘${sc.t}’ 기준으로 바로 계산해 볼게요.`);
        /* 갈아타기에 단지 이름이 둘 나오면: 두 단지 나란히 비교 + 갈아타기 계산을 함께 제안 */
        if (sc.id === 'switch_order' && root.JDJ_ASK && root.JDJ_ASK_CORE) {
          const res = await root.JDJ_ASK.ask(t.replace(/(팔고|팔아서|사는\s*(건|게)|사려고|살까요?|어떨까요?|어때요?|갈아타(기|고|려고)?|옮겨\s*가?|싶어요?|하면|으로|로|\?)/g, ' ').replace(/\s+/g, ' ').trim()).catch(() => null);
          const picks = res && res.segs ? res.segs.filter(x => x.pick).map(x => x.pick) : [];
          if (picks.length >= 2) bot('', { card: { head: `${picks[0].apt} → ${picks[1].apt}, 두 단지를 먼저 나란히 볼까요?`, ex: '시세·점수를 나란히 본 뒤, 갈아타기 계산으로 먼저 팔지 먼저 살지와 대출 한도를 확인해 보세요' },
            links: [{ t: '두 단지 나란히 비교', href: root.JDJ_ASK_CORE.target(picks.slice(0, 2).map(d => ({ d, band: '' })), res.hint, 'home') }, { t: '갈아타기 계산', href: BASE + 'switch/' }], sid: 'switch_order' });
        }
      } else {
        if (qv !== undefined && String(qv)[0] === '@') { ST = C().chatStart('', D, ctx, mem); ST.id = String(qv).slice(1); ST.a = {}; ST.from = {}; ST.skip = []; const sc = D.sc.find(x => x.id === ST.id); (sc.ask || []).forEach(k => { if (mem.m[k] != null) ST.a[k] = mem.m[k]; }); if (sc.id === 'find_home') ST.nf = C().narrowInit({}, D, ''); else if (GXon(sc)) ST.nf = XM(sc).init(sc.id, {}, D); bot(`알겠어요. ‘${sc.t}’ 기준으로 볼게요.`); }
        else if (qv === undefined && C().gsLook && C().gsLook(ST, t, root.JDJ_ASK_CORE)) {
          /* 공시가격을 묻는 중에 단지 이름('은마 34평')을 적으면 그 단지 공시가격을 다시 찾아요(engine #168 — 되묻기 대기가 단지 이름을 막던 것) */
          const cc = C().chatAnswer(ST, t, D, ctx, qv);
          if (cc.switched) { ST = C().chatStart(t, D, ctx, mem); const sc = D.sc.find(x => x.id === ST.id); bot(`다른 고민이네요. ‘${sc.t}’ 기준으로 볼게요.`); }
          ST.gsQ = t; ST.gsDone = 0; ST.gsPick = null; ST.gsC = null; ST.gsHint = null; ST.gsWhy = '';
        }
        else {
          const r = C().chatAnswer(ST, t, D, ctx, qv);
          if (r.ok && qv === undefined && C().heard) ST._heard = C().heard(t, ctx);
          if (ST.a.region && ST.a.region.code && !ST.a.region.sd) ST.a.region = regionOf(IX, ST.a.region.code) || ST.a.region;
          if (r.switched) { ST = C().chatStart(t, D, ctx, mem); ST.gsQ = t; const sc = D.sc.find(x => x.id === ST.id); bot(`다른 고민이네요. ‘${sc.t}’ 기준으로 볼게요.`); }
          else if (!r.ok && t && AI()) {
            LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
            const rr = await aiAsk(ST, prev, t, D); LOG.pop();
            const P = rr ? C().aiPlan(rr, ST, D, ctx, t) : null;
            if (P && P.kind === 'fill') { Object.keys(P.a).forEach(k => { ST.a[k] = P.a[k]; ST.from[k] = '대화'; }); if (P.a.region && P.a.region.code) ST.a.region = regionOf(IX, P.a.region.code) || P.a.region; if (P.say) bot(P.say); }
            else if (P && P.kind === 'start') { ST = aiStart(P, t, D, ctx, mem); ST.gsQ = t; const sc = D.sc.find(x => x.id === ST.id); bot(`다른 고민이네요. ‘${sc.t}’ 기준으로 볼게요.`); }
            else if (P && P.kind === 'off') { bot(P.say || AI_OFF_MSG); save(); paint(); return; }
            else if (P && P.kind === 'ask') { aiQuestion(P); save(); paint(); return; }
            else r.ai = 0;
            if (r.ai !== 0) { LOG.push({ who: 'bot', t: '…', typing: 1 }); paint(); LOG.pop(); await think(D, IX); save(); paint(); return; }
          }
          if (!r.ok && !r.switched) {
            const nx = ST.asked ? (ST.asked.nf ? { key: ST.asked.key, nf: 1, q: ST.asked.ext && XM(D.sc.find(x => x.id === ST.id)) ? XM(D.sc.find(x => x.id === ST.id)).Q[ST.asked.key] : D.narrow.q[ST.asked.key] } : { key: ST.asked.key, q: D.q[ST.asked.key] }) : null;
            if (!nx) { ST.done = true; save(); return send(t); }
            bot('제가 잘 못 알아들었어요. ' + C().chatHint(nx), { quick: (C().chatNext(Object.assign({}, ST, { asked: null }), D, null) || { quick: [] }).quick.map(x => [String(x[0]), x[1]]), why: C().whyAsk && nx ? C().whyAsk(nx.key, ST.a, null, ST.id, nx.q) : undefined });
            save(); paint(); return;
          }
        }
      }
      LOG.push({ who: 'bot', t: '…', typing: 1 }); paint();
      LOG.pop();
      await think(D, IX); save(); paint();
    }
    if (o.onTurn) { const send0 = send; send = async (t, qv, ql) => { const n0 = LOG.length; await send0(t, qv, ql); try { const add = o.onTurn(LOG.slice(n0), ST); if (add && add.length) { add.forEach(m => LOG.push(Object.assign({ id: uid(), at: Date.now() }, m))); save(); paint(); } } catch (e) {} }; }
    el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const v = inp.value; inp.value = ''; TYPED = 1; send(v); });
    log.addEventListener('click', e => {
      const b = e.target.closest('[data-qv]'); if (b) { send('', b.dataset.qv, b.textContent); return; }
      /* '이렇게 이해했어요'의 조건 누르기(대표 12/26 09:38): 입력칸에 '그 조건 말고 '를 넣고 커서를 둠 — 사용자가 바른 값을 적고 [보내기](자동으로 보내지 않음) */
      const pa = e.target.closest('a[data-paddr]'); if (pa) { try { sessionStorage.setItem('jdj_parcel_q', String(pa.dataset.paddr || '').slice(0, 100)); } catch (x) {} }   // 표의 구분상가 줄 → 개별 부동산 화면(주소는 이 탭 안에만)
      const fx = e.target.closest('[data-fix]'); if (fx) { inp.value = String(fx.dataset.fix || '').slice(0, 60) + ' 말고 '; try { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (x) {} return; }
      const a = e.target.closest('a'); if (a && ST && ST.id && /solve\/\?s=/.test(a.getAttribute('href') || '')) { try { sessionStorage.setItem(IN, JSON.stringify({ a: stripA(ST.a), from: ST.from, nf: ST.nf && ST.nf.id ? ST.nf : undefined, t: Date.now() })); } catch (x) {} }
    });
    if (el.querySelector('[data-reset]')) el.querySelector('[data-reset]').addEventListener('click', () => { ST = null; LOG = []; HQS = null; TPEND = null; MPEND = null; LASTSC = null; VPEND = RPEND = SPEND = LPEND = ''; ls.del(CKx); start0(); });
    if (el.querySelector('[data-form]')) el.querySelector('[data-form]').addEventListener('click', e => { e.preventDefault(); if (ST && ST.id) { try { sessionStorage.setItem(IN, JSON.stringify({ a: stripA(ST.a), from: ST.from, nf: ST.nf && ST.nf.id ? ST.nf : undefined, t: Date.now() })); } catch (x) {} (root.JDJ_EMBED ? root.top : root).location.href = solveUrl(ST.id, '&from=chat'); } else (root.JDJ_EMBED ? root.top : root).location.href = BASE + 'solve/'; });
    /* 휴대폰 키보드가 열리면 입력창을 키보드 위로 */
    if (root.visualViewport) { const vv = root.visualViewport, bar = el.querySelector('.gch-in'); const fit = () => { if (matchMedia('(max-width:600px)').matches) bar.style.bottom = Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'; }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    /* 첫인사(greet:1)는 상담 답이 아님 — 다음 턴 대화 줄(turns)에 넣지 않아 '새 대화'로 읽힘(calc #901 교차 검증 반례 8134929289: CHAT.clear() 뒤 첫인사가 비서 답으로 잡혀 지난 대화 후보가 안 비워지던 것) */
    function start0() {
      let first = null; try { first = sessionStorage.getItem(CIN); sessionStorage.removeItem(CIN); } catch (e) {}
      if (first) { ST = null; LOG = []; TYPED = 1; send(first); return; }
      if (!LOG.length && o.greet) { bot(o.greet.t, { quick: o.greet.quick || null, greet: 1 }); save(); }
      else if (!LOG.length) { bot(`안녕하세요, ${site()} 길잡이예요. 어떤 고민이 있으세요? 문장 그대로 적어 주시면 바로 계산해 드리고, 필요한 것만 하나씩 여쭤볼게요.`, { quick: [['@buy_when', '내 집 마련, 언제 살까'], ['@find_home', '조건에 맞는 아파트 찾기'], ['@jeonse_renew', '전세 만기 재계약'], ['@cy_where', '청약 당첨 가능성']], greet: 1 }); save(); }
      paint();
    }
    start0();
    warm();
    idle(chatPre);
    { const qi = el.querySelector('#gcIn'); if (qi) ['focus', 'pointerdown', 'touchstart'].forEach(ev => qi.addEventListener(ev, dataPre, { passive: true, once: true })); }
    return { repaint: paint, send, ask: t => { TYPED = 1; return send(t); },   // ask: 사람이 직접 적은 질문(다른 화면 입력창에서 넘어온 것) — '최근 질문' 기억에 남김
      push(list, noScroll) { (list || []).forEach(m => { if (m) LOG.push(Object.assign({ id: uid(), at: Date.now() }, m)); }); save(); paint(noScroll === true); },
      clear() { ST = null; LOG = []; HQS = null; TPEND = null; MPEND = null; LASTSC = null; VPEND = RPEND = SPEND = LPEND = ''; save(); start0(); },   // 처음부터: 조건 찾기·이어지는 상담·되물음 상태도 함께 비움(12/10 — 지난 집 찾기 조건이 새 질문을 가로채던 것)
      log: () => LOG.slice(), find: id => LOG.find(m => m && m.id === id) || null, state: () => ST,
      /* 시간 순서로 다시 줄 세우기(내 비서 — 알림으로 먼저 들어온 소식보다 첫인사가 위에 오게). 다시 열 때 저장소(trim)와 같은 순서 */
      /* 다른 기기에서 이어 온 대화 줄 끼워 넣기(대화 기록 계정 저장 — assets/hist-sync.js): 같은 id 는 바꾸고 새 줄은 at 순서 자리에(입력 중 표시는 맨 아래 그대로). 돌려줌: 반영한 개수 */
      absorb(list) {
        let n = 0;
        (list || []).forEach(m => {
          if (!m || !m.id || !(+m.at > 0) || m.typing) return;
          const i = LOG.findIndex(x => x && x.id === m.id);
          if (i >= 0) { LOG[i] = m; n++; return; }
          let j = LOG.length; while (j > 0 && LOG[j - 1] && (LOG[j - 1].typing || (+LOG[j - 1].at || 0) > +m.at)) j--;
          LOG.splice(j, 0, m); n++;
        });
        if (n) { save(); paint(true); }
        return n;
      },
      /* 12/20: 시각이 없는 줄(막 보낸 질문·쓰는 중 표시)은 바로 앞 줄 시각을 이어받고, 쓰는 중 표시는 늘 맨 아래 — 정렬해도 질문 바로 아래 그 답(같은 시각이면 원래 순서) */
      sortByTime() { let last = 0; const k = LOG.map((m, i) => { const a = +(m && m.at) || 0, e = m && m.typing ? Infinity : a > 0 ? Math.max(a, 0) : last; if (e !== Infinity) last = e; return { m, i, e }; });
        k.sort((x, y) => (x.e - y.e) || (x.i - y.i)); LOG.splice(0, LOG.length, ...k.map(x => x.m)); save(); } };
  }

  /** 도구 층(assets/asst-tool-solve.js · engine #333 v2): 길잡이 화면 showResult 와 같은 환경(env)·같은 해법(solve) — AI 도구 숫자 = 화면 숫자 */
  async function solveEnv(id, a) { const W = await warm(); const sc = W.D && W.D.sc ? W.D.sc.find(x => x.id === id) : null; if (!sc) return null; return { sc, D: W.D, IX: W.IX, E: await env(sc, a || {}, W.IX) }; }
  root.JDJ_GUIDE = { on, load, mountTop, mountFlow, mountChat, logMiss, memory, warm, solveEnv, toolEnv, newsEnv };
  root.JDJ_GUIDE._miniCard = miniCard;   // calc #411 시험(tools/trade-list-test.js)용
})(typeof window !== 'undefined' ? window : this);
