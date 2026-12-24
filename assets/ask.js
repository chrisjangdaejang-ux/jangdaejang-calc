/* 집예보 '단지 이름으로 물어보기' 입력창 — 홈·내 집 시세·단지 비교 화면 위쪽.
   문장에서 단지 1~3곳을 찾아(assets/ask-core.js) 1곳이면 내 집 시세, 2~3곳이면 단지 비교(ask/)로 보낸다.
   대화형 답변을 만들지 않고, 공개 통계(국토교통부 실거래·공공 데이터)로 정해진 계산만 한다.
   '많이 찾는 단지' 칩은 실제 조회 집계(assets/stat.js 의 ask_use → 운영자가 assets/ask-popular.json 에 기록)로만 보여 주고,
   집계가 아직 없으면 '예시' 표시를 붙인 예시 질문을 보여 준다.
   필요: assets/mine-core.js, assets/ask-core.js (+ 있으면 stat.js) · 사용: JDJ_ASK.mount(요소, {from:'home'|'mine'|'ask', value}) */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = JB.DATA + 'data/';
  const POP = JB.SITE + 'assets/ask-popular.json';
  const EXAMPLES = ['잠실엘스 헬리오시티 비교', '목동 신시가지 7단지 지금 사도 될까?', '은마 래미안대치팰리스 34평', '헬리오시티'];
  /* 찾는 순서: 문장에 시·도 이름이 있으면 그 시·도부터, 아니면 서울 → 경기·인천 → 나머지 */
  const TIERS = [['s00'], ['s08', 's03'], ['s01', 's02', 's04', 's05', 's06', 's07', 's09', 's10', 's11', 's12', 's13', 's14', 's15']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = {};
  const get = (k, url) => C[k] || (C[k] = fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url); return r.json(); }).catch(e => { delete C[k]; throw e; }));
  const GROUPS = new Map(), LOADED = new Set();
  let IX = null;

  async function index() { if (!IX) { ngramJson(); IX = await get('ix', DATA + 'index.json'); } return IX; }   // 이름 색인(작은 파일)도 같이 받기 시작
  async function loadSido(sd) {
    if (LOADED.has(sd)) return;
    const M = root.JDJ_MINE;
    let rows;
    try { rows = ((await get('p' + sd, DATA + 'price/' + sd + '.json')).units || []).map(M.listRow); }
    catch (e) { rows = ((await get('s' + sd, DATA + sd + '.json')).units || []); }
    for (const [k, d] of M.groupDanji(rows)) { d.sd = sd; GROUPS.set(sd + '|' + k, d); }
    LOADED.add(sd);
  }
  const sggName = c => ((IX && IX.sgg[c]) || {}).name || '';
  const sidoShort = sd => ((IX && IX.sido.find(s => s.id === sd)) || {}).short || '';
  function tiersFor(text) {
    const hit = (IX ? IX.sido : []).filter(s => text.indexOf(s.short) >= 0 || text.indexOf(s.name) >= 0).map(s => s.id);
    if (!hit.length) return TIERS;
    return [hit].concat(TIERS.map(t => t.filter(x => hit.indexOf(x) < 0)).filter(t => t.length));
  }
  /* 전국 단지 이름 색인(공개 price/names.json — 엔진 aliases.py names_index, 2026-12-09 속도, '잠실엘쓰 전세' 휴대폰 5~6초):
     첫 시·도(보통 서울)에서 이름이 다 풀리지 않으면 예전에는 나머지 시·도 파일 15개를 모두 받고, 단지 2만 5천 곳의 이름을 정리·색인(두 글자 조각)한 뒤
     오타 찾기까지 했어요(휴대폰에서 정리·색인이 대부분). 이제 자료 생성 단계에서 미리 만든
       price/ngram.json g  두 글자 조각 → 그 조각을 가진 단지가 있는 시·도(비트, sds 순서) — 웹 단지 찾기 색인(mine-core danjiGrams)과 같은 조각(전송 약 0.12MB)
       price/names.json s  시·도 → 구 → [동, 지번, 이름, 거래 수, 별칭] — 오타 찾기(ask-core fuzzy)용 가벼운 단지 목록(오타일 때만, 전송 약 0.66MB)
     으로 후보가 있는 시·도 파일만 받아요. 단지 찾기 결과는 받은 시·도에서 예전과 같은 함수로 내고(색인은 고르기만), 색인이 아직 없으면(자료 생성 전) 예전처럼 모두 받아요.
     한계: 낱말이 모두 한 글자·번호뿐이면('5단지') 고를 수 없어 예전처럼 모두 받음 */
  let NGJ = null, NXG = null;
  const ngramJson = () => NGJ || (NGJ = get('ng', DATA + 'price/ngram.json').then(j => j && j.g && j.sds ? j : null).catch(() => null));
  const namesJson = () => get('nx', DATA + 'price/names.json').then(j => j && j.s ? j : null).catch(() => null);
  /** 별명 표(mine-core NICK — 화면에서 단지에 붙이는 별칭)의 조각도 그 시·도에 더함(엔진 색인에는 없음) */
  function nickMask(j) {
    const M = root.JDJ_MINE, out = new Map();
    for (const [nicks, code] of (M.NICK || [])) {
      const sido = ((IX && IX.sgg[code]) || {}).sido, sd = ((IX && IX.sido.find(x => x.name === sido)) || {}).id, bit = j.sds.indexOf(sd);
      if (bit < 0) continue;
      for (const nk of nicks) for (const b of M.danjiGrams({ apt: nk, al: [], dong: '', jibun: '' })) out.set(b, (out.get(b) || 0) | (1 << bit));
    }
    return out;
  }
  let NICKM = null;
  /** 이 문장의 단지 이름 후보가 있는 시·도(Set) — 색인이 없거나 고를 수 없으면 null(모든 시·도) */
  async function needSido(text) {
    const M = root.JDJ_MINE, A = root.JDJ_ASK_CORE, j = await ngramJson(); if (!j || !M.qKeys) return null;
    await index();   // 별명표의 시·도(구 코드 → 시·도)
    /* 단지 찾기가 실제로 찾는 낱말(ask-core clean — 시세·전세 같은 말·면적 낱말은 뺌)의 꼴들. 맞는 단지는 그 꼴 하나를 통째로 가지니,
       꼴의 두 글자 조각이 모두 있는 시·도만(조각마다 시·도 가면을 AND, 꼴끼리는 OR) */
    const c = A.clean(text), qt = c.tokens.map(x => x.alt && x.alt !== x.t ? x.t + ' ' + x.alt : x.t).join(' ');
    const keys = qt ? M.qKeys(qt, true) : null; if (!keys || !keys.length) return qt ? null : new Set();
    if (!NICKM) NICKM = nickMask(j);
    const ALL = (1 << j.sds.length) - 1, mk = b => (j.g[b] || 0) | (NICKM.get(b) || 0);
    let m = 0; const ka = [];
    for (const k of keys) { let a = ALL; for (let i = 0; i < k.length - 1 && a; i++) a &= mk(k.slice(i, i + 2)); if (k.length >= 2) { m |= a; ka.push([k, a]); } }
    const out = new Set(j.sds.filter((sd, i) => m & (1 << i)));
    /* best: 가장 긴 꼴(다른 꼴 안에 들지 않는 꼴) 중 후보가 있는 것의 시·도 — 정확한 이름이면 보통 한 곳('해운대두산위브더제니스' → 부산). 먼저 받을 순서로만 씀(못 풀면 out 전체로) */
    let b = 0; for (const [k, a] of ka) if (a && !ka.some(([k2, a2]) => a2 && k2 !== k && k2.indexOf(k) >= 0)) b |= a;
    out.best = new Set(j.sds.filter((sd, i) => b & (1 << i)));
    return out;
  }
  /** 오타 찾기용 전국 가벼운 단지 목록(이름·별칭·거래 수 — 시·도 파일과 같은 단지 묶음) */
  async function nameGroups() {
    if (NXG) return NXG;
    const j = await namesJson(); if (!j) return null;
    const M = root.JDJ_MINE, G = new Map();
    for (const sd of Object.keys(j.s)) {
      const rows = [];
      for (const code of Object.keys(j.s[sd])) for (const r of j.s[sd][code]) { const u = [code, r[0], r[2], '', 0, r[3] || 0, null, null, r[1], null]; if (Array.isArray(r[4]) && r[4].length) u.al = r[4]; rows.push(u); }
      for (const [k, d] of M.groupDanji(rows)) { d.sd = sd; G.set(sd + '|' + k, d); }
    }
    return (NXG = G);
  }
  /** 문장 → 결과. 앞 단계 시·도에서 모든 낱말이 단지로 풀리면 거기서 멈춤(둘째 단계부터는 색인에 후보가 있는 시·도만) */
  async function ask(text, onStep, maxTiers) {
    const A = root.JDJ_ASK_CORE;
    await index();
    let res = null, need;
    const tiers = tiersFor(text).slice(0, maxTiers || 99);
    /* 첫 단계(보통 서울)도 색인으로 고르기(engine #239 12/9 — 서울 밖 정확한 이름 '해운대두산위브더제니스' 4.2~4.6초: 서울 파일 1MB를 받고 정리한 뒤에야 다음 단계로 가던 것).
       색인(0.12MB, index 와 함께 미리 받기 시작)이 후보 시·도를 하나라도 알려 주면 첫 단계에서도 그 시·도만. 후보가 없으면(오타·한 글자) 첫 단계는 예전 그대로 */
    if (!LOADED.size || tiers[0].some(sd => !LOADED.has(sd))) need = await needSido(text).catch(() => null);
    for (let i = 0; i < tiers.length; i++) {
      let tier = tiers[i];
      if (i === 0 && need && need.size) { const bs = need.best && need.best.size ? need.best : need, t0 = tier.filter(sd => bs.has(sd) || LOADED.has(sd)); tier = t0.length ? t0 : [...bs].filter(sd => !LOADED.has(sd)); }
      else if (i > 0) { if (need === undefined) need = await needSido(text).catch(() => null); if (need) tier = tier.filter(sd => need.has(sd) || LOADED.has(sd)); }
      if (!tier.length) continue;
      if (onStep) onStep(tier);
      await Promise.all(tier.map(sd => loadSido(sd).catch(() => null)));
      res = A.parse(text, GROUPS);
      if (res.segs.length && !res.skipped.length) break;
    }
    return res || A.parse(text, GROUPS);
  }
  /** 내 비서용 단지 찾기: ask 와 같고, 이름이 맞는 단지가 하나도 없으면 가장 비슷한 단지(오타·'1차' 덧붙임 — ask-core loose) */
  async function find(text) {
    const res = await ask(text);
    if (res && res.segs.some(s => s.pick || (s.cands || []).length)) return res;
    const L = root.JDJ_ASK_CORE.loose ? root.JDJ_ASK_CORE.loose(GROUPS, String(text || '').trim()) : null;
    return Object.assign({}, res || { skipped: [], tokens: [] }, { segs: L ? [L] : [] });
  }

  /** 오타 단지 이름(ask-core fuzzy — '운마'→은마): 같은 시·도 자료를 읽은 뒤 자모 편집 거리로 */
  async function fuzzyFind(text) {
    const res = await ask(text).catch(() => null);
    const A = root.JDJ_ASK_CORE, q = String(text || '').trim(); if (!A.fuzzy) return null;
    /* 이름이 다 풀리지 않았으면(예전엔 이때 시·도 16개를 모두 받아 그 안에서 찾음) 전국 가벼운 목록으로 먼저 오타 찾기 →
       후보 단지가 있는 시·도 파일만 받아 같은 함수로(받은 시·도에 전국 상위 후보가 모두 있어 결과는 전국과 같음). 풀렸으면 예전처럼 받은 시·도 안에서 */
    const done = res && res.segs.length && !res.skipped.length;
    const NG = done ? null : await nameGroups().catch(() => null);
    if (NG) {
      const F = A.fuzzy(NG, q), sds = new Set();
      if (F) [F.pick].concat(F.cands || []).forEach(d => { if (d && d.sd && !LOADED.has(d.sd)) sds.add(d.sd); });
      await Promise.all([...sds].map(sd => loadSido(sd).catch(() => null)));
    }
    return A.fuzzy(GROUPS, q);
  }

  /* ---------- 화면 ---------- */
  const CSS = '.jask{margin:0 0 14px;padding:18px;border-radius:18px;background:#F5F4FD;border:1.5px solid #D4D1F5}'
    + '.jask h2{margin:0;font-size:19px;font-weight:900;letter-spacing:-.4px}.jask h2 small{display:block;font-size:14px;font-weight:500;color:#4E5968;margin-top:3px;letter-spacing:0}'
    + '.jask form{display:flex;gap:8px;margin-top:12px}.jask input{flex:1;min-width:0;font:inherit;font-size:16px;min-height:50px;padding:0 14px;border:1.5px solid #D4D1F5;border-radius:14px;background:#fff;color:#191F28}'
    + '.jask input:focus{outline:0;border-color:#4338CA;box-shadow:0 0 0 3px rgba(67,56,202,.15)}'
    /* 첫 화면 맨 위(bare): 바탕 상자 없이 굵은 테두리 입력칸 하나 */
    + '.jask.jask-bare{padding:0;background:none;border:0;border-radius:0}.jask-bare form{margin-top:0;gap:0;padding:5px;border:2px solid #191F28;border-radius:16px;background:#fff}.jask-bare form:focus-within{border-color:#4338CA;box-shadow:0 0 0 4px #EEEDFB}.jask-bare input{border:0!important;box-shadow:none!important;min-height:46px;font-size:16.5px;padding:0 10px}.jask-bare form button{min-height:46px;border-radius:12px}.jask-bare .note{display:none}.jask.jask-bare .pop{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-top:10px;padding-bottom:2px;-webkit-overflow-scrolling:touch}.jask-bare .pop::-webkit-scrollbar{display:none}.jask-bare .pop>*{flex:none}.jask.jask-bare .pop .chip{white-space:nowrap}'
    + '.jask form button{flex:none;font:inherit;font-size:16px;font-weight:800;min-height:50px;padding:0 18px;border:0;border-radius:14px;background:#4338CA;color:#fff;cursor:pointer}'
    + '.jask .msg{font-size:14.5px;line-height:1.55;color:#3E4754;margin-top:10px}.jask .msg:empty{display:none}.jask .msg.err{color:#C2410C;font-weight:700}'
    + '.jask .cands{display:grid;gap:10px;margin-top:10px}.jask .cands:empty{display:none}'
    + '.jask .cg b{display:block;font-size:15px;margin-bottom:6px}.jask .cg .row{display:flex;flex-wrap:wrap;gap:6px}'
    + '.jask .chip{font:inherit;font-size:14.5px;font-weight:700;min-height:44px;padding:4px 14px;border:1px solid #D1D6DB;border-radius:999px;background:#fff;color:#3E4754;cursor:pointer;text-align:left;line-height:1.3}'
    + '.jask .chip small{display:block;font-size:12.5px;font-weight:500;color:#4E5968}.jask .chip.on{border-color:#4338CA;background:#EEEDFB;color:#3730A3}.jask .chip:hover{border-color:#4338CA}'
    + '.jask .pop{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}.jask .pop>span{font-size:13.5px;font-weight:700;color:#4E5968;margin-right:2px}'
    + '.jask .pop .ex{display:inline-block;font-size:11.5px;font-weight:800;color:#8A6D17;background:#FBF5E3;border:1px solid #EFE2B8;border-radius:5px;padding:0 5px;margin-left:4px;vertical-align:1px}'
    + '.jask .pop .chip{min-height:44px;font-size:14px;font-weight:600}'
    + '.jask .tp{display:flex;flex-direction:column;gap:4px;margin-top:10px;padding:14px;border-radius:14px;background:#fff;border:1.5px solid #4338CA;text-decoration:none;color:#191F28}'
    + '.jask .tp b{font-size:16px;font-weight:800;color:#3730A3}.jask .tp small{font-size:13.5px;color:#4E5968;line-height:1.5}.jask .tp:hover{background:#F5F4FD}'
    + '.jask .vc small{display:flex;justify-content:space-between;gap:10px;font-size:14.5px;color:#3E4754}.jask .vc small strong{color:#191F28}.jask .vc .vcn{display:block;font-size:12.5px;color:#6B7684;margin-top:4px}'
    + '.jask .note{font-size:13px;color:#4E5968;margin:10px 0 0;line-height:1.5}'
    + '@media(max-width:420px){.jask{padding:16px 14px}.jask form button{padding:0 14px}}';
  function css() { if (document.getElementById('jaskCss')) return; const s = document.createElement('style'); s.id = 'jaskCss'; s.textContent = CSS; document.head.appendChild(s); }

  function mount(el, opt) {
    if (!el) return; opt = opt || {}; css();
    const from = opt.from || 'home';
    el.classList.add('jask');
    /* opt.bare: 위에 화면 제목이 따로 있을 때(첫 화면 "무엇이 고민이세요?") 칸 제목 없이 · opt.ph·opt.btn: 입력 예시·단추 글자 */
    if (opt.bare) el.classList.add('jask-bare');
    el.innerHTML = `${opt.bare ? '' : '<h2>단지 이름으로 물어보기<small>통계로 답해요 · 단지 1곳은 시세와 전망, 2~3곳은 나란히 비교해 드려요</small></h2>'}
      <form role="search" novalidate><label class="sr" for="jaskQ" style="position:absolute;left:-9999px">${opt.bare ? '단지 이름이나 고민' : '단지 이름으로 물어보기'}</label>
        <input id="jaskQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(opt.ph || '예: 잠실엘스 헬리오시티')}" value="${esc(opt.value || '')}">
        <button type="submit">${esc(opt.btn || '물어보기')}</button></form>
      <div class="msg" role="status" aria-live="polite"></div>
      <div class="cands"></div>
      <div class="pop" aria-label="많이 찾는 단지"></div>
      <p class="note">국토교통부 실거래가와 공공 데이터를 정해진 규칙으로 계산해 보여 드려요. 입력한 문장은 저장하거나 보내지 않아요.</p>`;
    const f = el.querySelector('form'), q = el.querySelector('input'), msg = el.querySelector('.msg'), cbox = el.querySelector('.cands'), pop = el.querySelector('.pop');
    const say = (t, err) => { msg.textContent = t || ''; msg.classList.toggle('err', !!err); };
    let RUN = 0, CUR = null, VOICE = false, LAST_SAY = null, VC = null;
    /* 말로 물은 단지 1곳: 화면을 넘기지 않고 이 자리에 요약 카드(소리로 읽을 수 있게 — 휴대폰은 새 화면에서 소리를 못 냄) */
    async function voiceCard(d, hint, my) {
      const A = root.JDJ_ASK_CORE, M = root.JDJ_MINE;
      say(`${d.apt} 시세를 계산하는 중이에요…`);
      let f = null;
      try {
        await index();
        const j = await get('g' + d.code, DATA + 'price/' + d.code + '.json');
        /* 같은 동·같은 이름이라도 지번이 다르면 다른 단지 — 고른 단지(지번)의 행만, 없으면 자료 없음(다른 단지로 대신하지 않음) */
        const rows = (j.units || []).filter(x => x[0] === d.code && x[1] === d.dong && x[2] === d.apt && (!d.jibun || String(x[8]) === String(d.jibun)));
        const band = A.pickBand({ bands: rows }, hint);
        const u = rows.find(x => x[3] === band);
        f = A.voiceFacts(d.apt, u, IX.months, M);
      } catch (e) { f = null; }
      if (my !== RUN) return null;   // 시세를 받는 사이 새로 물었으면 지난 카드로 덮어쓰지 않음
      const url = A.target([{ d, band: hint ? A.pickBand(d, hint) : '' }], hint, from);
      if (!f) { say(`${d.apt} 시세를 바로 계산하지 못했어요. 아래 단추로 단지 화면을 열어 주세요.`); cbox.innerHTML = `<a class="tp" href="${esc(url)}"><b>${esc(d.apt)} 시세 화면 열기 ›</b></a>`; return say_(msg.textContent); }
      say('');
      cbox.innerHTML = `<div class="tp vc" role="region" aria-label="${esc(f.head)} 요약"><b>${esc(f.head)}</b>${f.nums.map(n => `<small><span>${esc(n.k)}</span> <strong>${esc(n.v)}</strong></small>`).join('')}`
        + `<small class="vcn">국토교통부 실거래 기준 지난 기록이에요(앞으로의 전망이 아니에요)${f.stale ? ' · 최근 달 거래가 없어 그 전 달 값' : ''}.</small></div>`
        + `<a class="tp" href="${esc(url)}" data-track="ask_voice_more"><b>${esc(d.apt)} 자세히 보기 ›</b><small>평형별 시세·그래프·전세·같은 동 비교</small></a>`;
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'voice_card', from }); } catch (e) {}
      return say_(f.say);
    }
    const say_ = t => { LAST_SAY = t; return t; };
    /* 단지가 정해졌을 때: 말로 물었고 1곳이면 카드, 아니면 화면 이동 */
    function finish(picks, hint, inRun) {   // inRun: run() 안에서 부른 경우(말로 물은 흐름 — 읽기는 voice.js attach 가 맡음). 호출마다 인자로(공유 표시 없음)
      if (VOICE && picks.length === 1) {
        /* 후보 단추로 고를 때마다 새 요청 번호 — 다운로드 중 다른 후보를 누르면 앞 선택의 카드는 버림 */
        const p = voiceCard(picks[0], hint, inRun ? RUN : ++RUN);
        /* 후보 단추를 눌러 고른 경우(누른 순간이라 소리 가능)는 여기서 읽기 — 음성 제어와 같은 규칙(멈추기 단추·화면 숨김·새 요청) */
        if (!inRun && VC) { const tok = VC.begin(); p.then(t => VC.speakFor(tok, t)); }
        return p;
      }
      go(picks, hint);
    }

    function go(picks, hint) {
      const A = root.JDJ_ASK_CORE;
      const ps = picks.map(d => ({ d, band: A.pickBand(d, hint) }));
      if (root.jdjStat) {
        try {
          root.jdjStat('feature_use', { feature: 'ask', from });
          root.jdjStat('ask_use', { n: ps.length, from });
          ps.forEach(p => root.jdjStat('ask_use', { danji: [p.d.code, p.d.dong, p.d.apt].join('|') }));
        } catch (e) {}
      }
      const url = A.target(ps.map(p => ({ d: p.d, band: hint ? p.band : '' })), hint, from);
      if (opt.onGo) opt.onGo(url, ps); else root.location.href = url;
    }
    function label(d) { return `${esc(d.apt)}<small>${esc(sidoShort(d.sd))} ${esc(sggName(d.code))} ${esc(d.dong)} · 최근 3년 거래 ${Number(d.n || 0).toLocaleString()}건</small>`; }
    function paint() {
      const r = CUR; if (!r) { cbox.innerHTML = ''; return; }
      const open = r.segs.map((s, i) => [s, i]).filter(([s]) => !s.chosen);
      if (!open.length) { finish(r.segs.map(s => s.chosen), r.hint); return; }
      say(`${open.length === r.segs.length && r.segs.length === 1 ? '' : '찾은 단지: ' + r.segs.filter(s => s.chosen).map(s => s.chosen.apt).join(', ') + '. '}아래에서 어느 단지인지 골라 주세요.`);
      cbox.innerHTML = open.map(([s, i]) => `<div class="cg"><b>‘${esc(s.q)}’ — 어느 단지인가요?</b><div class="row">${s.cands.map((d, k) => `<button type="button" class="chip" data-s="${i}" data-k="${k}">${label(d)}</button>`).join('')}</div></div>`).join('');
    }
    function showTopic(tp, picks) {
      const where = tp.where ? tp.where + ' ' : '';
      say(tp.msg || `이 질문은 ‘${tp.title}’ 화면에서 바로 확인할 수 있어요.${where ? ` ${where.trim()} 조건을 넣어 열어 드려요.` : ''}`);
      cbox.innerHTML = `<a class="tp" href="${esc(tp.url)}" data-track="ask_topic_${esc(tp.id)}"><b>${esc(where)}${esc(tp.title)} 바로 보기 ›</b><small>${esc(tp.desc)}</small></a>`
        + ((picks || []).length ? `<div class="cg"><b>문장 속 단지 시세를 보려면</b><div class="row">${picks.slice(0, 3).map((d, k) => `<button type="button" class="chip" data-pk="${k}">${label(d)}</button>`).join('')}</div></div>` : '');
      CUR = null; TP_PICKS = picks || [];
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'ask_topic', from, topic: tp.id }); } catch (e) {}
    }
    let TP_PICKS = [];
    cbox.addEventListener('click', e => {
      const pk = e.target.closest('[data-pk]'); if (pk) { const d = TP_PICKS[+pk.dataset.pk]; if (d) go([d], null); return; }
      const b = e.target.closest('[data-s]'); if (!b || !CUR) return;
      const s = CUR.segs[+b.dataset.s]; s.chosen = s.cands[+b.dataset.k]; paint();
    });
    /* 조건으로 집 찾기(engine #168): '삼성동 청담동 방 6개 아파트나 빌라'처럼 지역·종류·방 수 같은 조건 문장은 단지 이름 찾기 대신
       내 비서와 같은 함수(assets/home-query.js — 법정동 사전·조건별 맞음/안 맞음/확인 못 함)로 이 자리에서 답하고, [내 비서에서 조건 더하기]로 이어요 */
    let HQS = null;   // 이 입력창의 조건 검색 상태 — 이어서 '50억 이하'·'빌라만'처럼 적으면 앞 조건은 그대로 두고 다시 찾아요
    async function hqRun(text, my) {
      const HQ = root.JDJ_HQ, ix = await index();
      say('조건에 맞는 집을 찾는 중이에요…');
      const E = HQ.webEnv({ DATA, get, IX: ix, today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), units: sd => get('s' + sd, DATA + sd + '.json').then(j => j.units || []) });
      let r = null; try { r = await HQ.turn(text, HQ.alive(HQS) ? HQS : null, E); } catch (e) { r = null; }
      if (my !== RUN) return;
      if (!r || !r.handled || !r.msgs.length) return false;
      HQS = r.S;
      const m = r.msgs[r.msgs.length - 1], h = m.hy || {}, abs = u => /^(https?:|\/)/.test(u) ? u : JB.SITE + u;
      const lead = r.msgs.length > 1 ? String(r.msgs[0].t || '') + ' ' : '';
      const paras = String(m.t || h.t || '').split(/\n{2,}/);
      say(lead + paras[0].replace(/\*\*/g, ''));
      const qk = (h.quick || []).map((x, i) => `<button type="button" class="chip" data-hq="${i}">${esc(x[1])}</button>`).join('');
      cbox.innerHTML = (paras.length > 1 ? `<div class="tp vc" role="region" aria-label="찾은 조건">${paras.slice(1).map(x => `<small>${esc(x.replace(/\*\*/g, ''))}</small>`).join('')}</div>` : '')
        + (h.tbl ? `<div class="tp vc"><b>${esc(h.tbl.cap || '')}</b>${h.tbl.rows.slice(0, 6).map(x => `<small><span>${esc(x[0])}</span> <strong>${esc(x[1])}</strong></small>`).join('')}</div>` : '')
        + (qk ? `<div class="cg"><div class="row">${qk}</div></div>` : '')
        + (h.links || []).map(l => `<a class="tp" href="${esc(abs(l.href))}"><b>${esc(l.t)} ›</b></a>`).join('')
        + `<p class="note">조건을 더 적으시면(예: ‘50억 이하’, ‘빌라만’, ‘방 개수는 상관없어’) 앞 조건은 그대로 두고 다시 찾아요.</p>`;
      cbox.querySelectorAll('[data-hq]').forEach(b => b.onclick = () => { const x = (h.quick || [])[+b.dataset.hq]; if (!x) return; const v = String(x[0]).replace(/^~/, ''); q.value = v; run(v); });
      return true;
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'ask_hq', from }); } catch (e) {}
    }
    async function hqReady() {
      const ld = src => new Promise(res => { const x = document.createElement('script'); x.src = JB.SITE + src; x.onload = res; x.onerror = res; document.head.appendChild(x); });
      if (!root.JDJ_GUIDE_CORE) await ld('assets/guide-core.js?v=79');   // 금액(예산) 읽기
      if (!root.JDJ_HQ) await ld('assets/home-query.js?v=7');
      const H = root.JDJ_HQ; if (!H) return null;
      if (!H.DICT) { try { H.setDict(await get('bjd', JB.SITE + 'assets/bjd.json?v=1')); } catch (e) { return null; } }
      return H;
    }
    async function run(text) {
      text = String(text || '').trim(); const my = ++RUN; cbox.innerHTML = '';
      if (text.replace(/\s/g, '').length < 2) { say('단지 이름을 두 글자 이상 넣어 주세요. 예: 잠실엘스 헬리오시티 비교', true); return; }
      if (HQS || /(방\s*\d|방\s*(한|두|세|네|다섯|여섯)|욕실|화장실|주차|복층|테라스|정원|재건축|아파트|빌라|연립|다세대|오피스텔|[가-힣]동)/.test(text)) {
        const HQ = await hqReady().catch(() => null);
        if (my !== RUN) return;
        if (HQ && ((HQS && HQ.alive(HQS)) || HQ.detect(text)) && await hqRun(text, my)) return;
        if (my !== RUN) return;
      }
      if (!root.JDJ_ASK_CORE || !root.JDJ_MINE) { say('잠시 뒤 다시 눌러 주세요. 화면을 불러오는 중이에요.', true); return; }
      say('단지를 찾는 중이에요…');
      let r;
      /* 주제 질문(분양·순위 등)이면 단지 이름은 첫 지역 묶음에서만 찾아요(모든 시·도 자료를 받지 않게) */
      let pre = null; try { await index(); pre = root.JDJ_ASK_CORE.topic ? root.JDJ_ASK_CORE.topic(text, IX) : null; } catch (e) {}
      try { r = await ask(text, t => { if (my === RUN && t[0] !== 's00') say('다른 지역에서도 찾는 중이에요…'); }, pre && !pre.danjiOk ? 1 : 0); }
      catch (e) { if (my === RUN) say('자료를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.', true); return; }
      if (my !== RUN) return;
      /* 단지 이름이 아닌 질문(분양·순위·재개발·전월세 등)은 그 질문에 답하는 화면으로 — '서울'을 단지 이름으로 찾던 문제(2026-11-26) */
      const A = root.JDJ_ASK_CORE;
      if (r && A.regionWord) r.segs = r.segs.filter(sg => !(sg.pick || sg.cands.length) || !A.regionWord(sg.q, IX));
      if (r && pre && A.topicWord) r.segs = r.segs.filter(sg => !A.topicWord(sg.q));
      let tp = A.topic ? A.topic(text, IX) : null;
      if (!tp && A.topic && r && !r.segs.length && A.regionOf(text, IX).sd) tp = A.topic(text + ' 순위', IX);   // '송파구'처럼 지역 이름만 → 지역 순위
      if (tp) {
        const one = r && r.segs.length === 1 ? (r.segs[0].pick || (r.segs[0].cands.length === 1 ? r.segs[0].cands[0] : null)) : null;
        if (tp.danjiOk && one) {   // '헬리오시티 전세' → 그 단지의 전월세 화면
          const band = A.pickBand(one, r.hint), q2 = new URLSearchParams({ sd: one.sd, d: one.key }); if (band) q2.set('b', band);
          say(`${one.apt} ${tp.title} 화면으로 이동해요…`);
          if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'ask_topic', from, topic: tp.id }); } catch (e) {}
          const u = tp.url.split('?')[0] + '?' + q2.toString();
          if (opt.onGo) opt.onGo(u, []); else root.location.href = u;
          return;
        }
        /* 지도는 지역 이름 대신 그 지역 가운데 좌표로 열어요(지도 주소는 시·도 이름을 읽지 않음) */
        if ((tp.id === 'map' || tp.id === 'mapjr') && tp.region && tp.region.sd) {
          let ok = false;
          try {
            const G = await get('geo', JB.SITE + 'assets/map-geo.json'), r = tp.region;
            const c = r.g && G.sgg && G.sgg[r.g] ? G.sgg[r.g] : G.sido && G.sido[r.sd] ? G.sido[r.sd].c : null;
            if (c) { const q2 = new URLSearchParams({ lat: (+c[1]).toFixed(5), lng: (+c[0]).toFixed(5), z: r.g && G.sgg[r.g] ? '13' : '11' }); if (tp.id === 'mapjr') q2.set('m', 'jr'); tp = Object.assign({}, tp, { url: tp.url.split('?')[0] + '?' + q2.toString(), where: r.g ? tp.where || r.gName : r.sdShort }); ok = true; }
          } catch (e) {}
          if (my !== RUN) return;
          if (!ok) tp = Object.assign({}, tp, { url: tp.url.split('?')[0] + (tp.id === 'mapjr' ? '?m=jr' : ''), where: '' });
        }
        /* 재개발·재건축 질문에 구역 이름(예: '은마 재건축')이 있으면 그 구역을 바로 열기 */
        if (tp.id === 'zone' && r) {
          try {
            const Z = await get('zones', DATA + 'redev/zones.json'), nz = x => String(x || '').replace(/\s|아파트|재건축|재개발|정비구역|구역/g, '');
            const words = (r.tokens || []).map(nz).filter(w => w.length >= 2 && !A.topicWord(w) && !A.regionWord(w, IX));
            const pickN = r.segs.filter(sg => sg.pick).map(sg => nz(sg.pick.apt));
            let hit = null;
            for (const w of pickN.concat(words)) { const hs = (Z.z || []).filter(z => nz(z.n) === w || (w.length >= 2 && nz(z.n).indexOf(w) === 0)); if (hs.length === 1) { hit = hs[0]; break; } }
            if (my !== RUN) return;
            if (hit) tp = Object.assign({}, tp, { url: tp.url.split('?')[0] + '?z=' + encodeURIComponent(hit.id), where: '', msg: `‘${hit.n}’ 구역의 지금 단계와 착공 예상 시기는 재개발·재건축 구역 지도에서 바로 볼 수 있어요.`, title: `${hit.n} 구역 단계·착공 예상`, desc: `${hit.gn || ''} ${hit.umd || ''} · 지금 단계${hit.sn ? ' ' + hit.sn : ''}와 단계별 실제 날짜, 착공까지 보통 몇 년 걸리는지 보여 드려요`.trim() });
          } catch (e) {}
        }
        showTopic(tp, r && r.segs.filter(sg => sg.pick).map(sg => sg.pick));
        return;
      }
      if (!r || !r.segs.length) {
        say(`‘${text}’에서 단지 이름을 찾지 못했어요. 단지 이름을 실거래 신고 이름처럼 넣어 보세요(예: 헬리오시티, 목동신시가지7). 최근 3년 동안 거래가 있었던 아파트만 찾을 수 있어요.`, true);
        return;
      }
      r.segs.forEach(s => { s.chosen = s.pick || (s.cands.length === 1 ? s.cands[0] : null); });
      CUR = r;
      if (r.more) say(`단지는 한 번에 ${root.JDJ_ASK_CORE.MAX}곳까지 비교해요. 앞의 ${root.JDJ_ASK_CORE.MAX}곳으로 보여 드릴게요.`);
      if (r.segs.every(s => s.chosen)) {
        if (VOICE && r.segs.length === 1) { await finish([r.segs[0].chosen], r.hint, true); return; }
        say(r.segs.length === 1 ? `${r.segs[0].chosen.apt} 시세 화면으로 이동해요…` : `${r.segs.map(s => s.chosen.apt).join(', ')} 비교 화면으로 이동해요…`); go(r.segs.map(s => s.chosen), r.hint); return;
      }
      paint();
    }
    f.addEventListener('submit', e => { e.preventDefault(); run(q.value); });
    /* 말로 묻기: 말한 문장으로 같은 찾기 — 화면에 남는 안내 문장을 소리로도(단지 화면으로 넘어가면 그 화면 글로) */
    if (root.JDJ_VOICE) VC = root.JDJ_VOICE.attach({ form: f, input: q, from, base: JB.SITE, onVoice: async v => { VOICE = true; LAST_SAY = null; await run(v); return LAST_SAY || msg.textContent || (cbox.textContent || '').trim().slice(0, 120); } });
    f.addEventListener('submit', () => { VOICE = false; }, true);   // 글로 적어 보내면 예전처럼 화면 이동

    /* 많이 찾는 단지: 실제 조회 집계만(최소 조회 수 이상), 없으면 예시 질문 */
    function exChips() {
      pop.innerHTML = `<span>이렇게 물어보세요<i class="ex">예시</i></span>` + EXAMPLES.map(t => `<button type="button" class="chip" data-q="${esc(t)}">${esc(t)}</button>`).join('');
    }
    exChips();
    fetch(POP, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
      const min = j && j.min > 0 ? j.min : 20;
      const items = ((j && j.items) || []).filter(x => x && x.apt && x.n >= min).slice(0, 6);
      if (!items.length) return;
      pop.innerHTML = `<span>많이 찾는 단지<small style="font-weight:500"> (${esc(j.period || '최근 집계')})</small></span>` + items.map(x => `<button type="button" class="chip" data-q="${esc(x.apt)}">${esc(x.apt)}</button>`).join('');
    }).catch(() => {});
    pop.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; VOICE = false; q.value = b.dataset.q; run(b.dataset.q); });
    return { run };
  }
  root.JDJ_ASK = { mount, ask, find, fuzzyFind, groups: () => GROUPS, index, needSido, nameGroups, loadSido };
})(typeof self !== 'undefined' ? self : this);
