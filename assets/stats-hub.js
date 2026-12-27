/* 집예보 통계 모음 화면(/stats/ 맨 위) — 대표 12/24 22:18 '집예보가 보유한 모든 통계를 고객들이 볼 수 있도록 카테고리도 눈에 잘 띄게'.
   목록·기준일 규칙은 assets/stats-catalog.js, 화면이 없던 통계는 AI 비서 도구(assets/assistant-tools.js run)를 같은 인자로 불러 결과를 그대로 그려요(숫자를 여기서 만들지 않음).
   찾는 말은 이 기기 안 목록 고르기에만 쓰고 어디에도 보내지 않아요. */
(function (root) {
  'use strict';
  const doc = root.document, C = root.JDJ_STATS_CAT;
  if (!doc || !C) return;
  const $ = id => doc.getElementById(id);
  const el = (tag, t, cls) => { const e = doc.createElement(tag); if (t != null) e.textContent = t; if (cls) e.className = cls; return e; };
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = JB.DATA + 'data/';
  const J = u => root.fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  /* AI 비서 도구와 그 계산 모듈(내 비서 화면과 같은 파일) — '바로 보기'를 처음 누를 때만 받아요 */
  const TOOL_JS = ['period-core.js?v=3', 'region-core.js?v=5', 'region-facts.js?v=1', 'air-ride.js?v=1', 'plain-words.js?v=23', 'guide-core.js?v=82', 'map-core.js?v=10', 'mine-core.js?v=29', 'rank-core.js?v=11', 'asst-rank.js?v=9', 'asst-trend.js?v=2',
    'asst-cy-scores.js?v=2', 'comm-core.js?v=8', 'trade-list.js?v=10', 'region-stats-core.js?v=2', 'future-core.js?v=2', 'factors-core.js?v=1', 'trackrec-core.js?v=2', 'redev-core.js?v=4', 'redev-contrib-data.js?v=1',
    'asst-data-tools.js?v=27', 'asst-nonres.js?v=12', 'house-yield.js?v=2', 'asst-view.js?v=1', 'assistant-hybrid.js?v=101', 'weekly-core.js?v=7', 'temp-core.js?v=1', 'asst-tool-market.js?v=7', 'asst-tool-cy.js?v=4', 'assistant-tools.js?v=91', 'stats-env.js?v=1'];
  let toolsP = null;
  function loadTools() {
    if (toolsP) return toolsP;
    const one = src => new Promise(ok => { const s = doc.createElement('script'); s.src = '../assets/' + src; s.async = false; s.onload = () => ok(true); s.onerror = () => ok(false); doc.head.appendChild(s); });
    toolsP = Promise.all(TOOL_JS.map(one)).then(() => {
      const T = root.JDJ_ATOOLS, EN = root.JDJ_STATS_ENV;
      if (!T || !EN) { toolsP = null; return null; }
      const E = EN.make({ json: J });
      return E.ready().then(() => ({ T, E }));
    });
    return toolsP;
  }

  const S = { kind: 'all', topic: 'all', q: '', code: '', open: '', st: '' };
  /* 11개 독립 부동산 유형(UI 계층 — 내부 catalog KINDS 7개는 그대로 유지하고 구분상가/통건물/공장·창고, 청약/분양권·입주권을 독립 분류) */
  const UI_KINDS = [
    ['all', '전체'], ['apt', '아파트'], ['villa', '빌라'], ['offi', '오피스텔'], ['house', '단독·다가구'],
    ['shop', '구분상가'], ['bldg', '통건물'], ['factory', '공장·창고'], ['land', '토지'],
    ['cy', '청약'], ['presale_deal', '분양권·입주권']
  ];
  const UI_KIND_NAME = k => (UI_KINDS.find(x => x[0] === k) || C.KINDS.find(x => x[0] === k) || [])[1] || '';
  const SHOP_IDS = new Set(['comm', 'commlist', 'commmkt', 'food']);
  const BLDG_IDS = new Set(['comm', 'commlist', 'commmkt', 'nonres', 'cci']);
  const FAC_IDS = new Set(['factory', 'kicox']);
  const CY_IDS = new Set(['cy', 'cyrate', 'cyscore', 'cysp', 'chungyak', 'bp', 'bunyang', 'uns']);
  const PS_DEAL_IDS = new Set(['presaletr']);
  function matchKind(it, k) {
    if (!k || k === 'all') return true;
    if (k === 'shop') return SHOP_IDS.has(it.id) || it.k.length >= 7;
    if (k === 'bldg') return BLDG_IDS.has(it.id) || it.k.length >= 7;
    if (k === 'factory') return FAC_IDS.has(it.id) || it.k.length >= 7;
    if (k === 'cy') return CY_IDS.has(it.id) || it.k.length >= 7;
    if (k === 'presale_deal') return PS_DEAL_IDS.has(it.id) || it.k.length >= 7;
    return it.k.indexOf(k) >= 0;
  }
  function filterUI(list, o) {
    o = o || {};
    const base = C.filter(list, { kind: 'all', topic: o.topic, q: o.q });
    return o.kind && o.kind !== 'all' ? base.filter(it => matchKind(it, o.kind)) : base;
  }
  function countsUI(list) {
    const out = { all: list.length };
    UI_KINDS.slice(1).forEach(([k]) => { out[k] = list.filter(it => matchKind(it, k)).length; });
    return out;
  }
  /* 기능 ② 쉬운 보기 | 전문가 보기 (같은 데이터 응답, 표현 방식만 전환 · 기기 저장으로 탭 이동 시 유지) */
  const VM_KEY = 'jdj_view_mode';
  function getVMode() { try { return root.localStorage.getItem(VM_KEY) === 'expert' ? 'expert' : 'easy'; } catch (e) { return 'easy'; } }
  function applyVMode(m) {
    const v = m === 'expert' ? 'expert' : 'easy';
    doc.documentElement.setAttribute('data-vmode', v);
    try { root.localStorage.setItem(VM_KEY, v); } catch (e) {}
    doc.querySelectorAll('[data-vmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vmode === v)));
    const hint = $('hubVmHint');
    if (hint) hint.textContent = v === 'easy'
      ? '쉬운 보기: 큰 글씨와 핵심 결론·0원 기준 비례 막대, 어려운 용어 1줄 풀이로 보여 드려요.'
      : '전문가 보기: 상세 통계 표·기간 비교·신규/갱신/계약구분 미기재·중개/직거래 기준과 전체 출처를 함께 보여 드려요.';
    try { root.dispatchEvent(new CustomEvent('jdj:vmode', { detail: v })); } catch (e) {}
  }
  /* 하나의 통계 찾기 색인(assets/stats-index.js — 지도·첫 화면 찾기 칸과 같은 규칙): 통계 이름·쉬운 별칭·지역·역 이름을 함께 읽어요 */
  const IXM = root.JDJ_STATS_IX, IXE = IXM ? IXM.build(C) : null;
  let RDICT = null, FOUND = null;
  const F = {};   // 기준일 계산용 공개 파일
  let regions = [], geo = null, ITEMS = C.ITEMS, runID = 0;
  const qs = new URLSearchParams(root.location.search);
  if (UI_KINDS.some(k => k[0] === qs.get('hk')) || C.KINDS.some(k => k[0] === qs.get('hk'))) S.kind = qs.get('hk');
  if (C.TOPICS.some(k => k[0] === qs.get('ht'))) S.topic = qs.get('ht');
  if (/^\d{5}$/.test(qs.get('code') || '')) S.code = qs.get('code');
  if (/^[가-힣A-Za-z0-9]{1,20}$/.test(qs.get('st') || '')) S.st = qs.get('st');
  const SD0 = /^\d{2}$/.test(qs.get('sd') || '') ? qs.get('sd') : '';
  try { if (!S.code) { const m = /^\d{5}$/.exec(root.localStorage.getItem('jdj_stats_g') || ''); if (m) S.code = m[0]; } } catch (e) {}

  function region() {
    if (!S.code) return null;
    for (const sd of regions) { const g = sd.g.find(x => x.c === S.code); if (g) return { code: g.c, gn: g.n, sdn: sd.n, sds: sd.s || '' }; }
    return null;
  }
  function save() {
    const q = new URLSearchParams(root.location.search);
    ['hk', 'ht', 's', 'st', 'sd'].forEach(k => q.delete(k));
    if (S.kind !== 'all') q.set('hk', S.kind);
    if (S.topic !== 'all') q.set('ht', S.topic);
    if (S.open) q.set('s', S.open);
    if (S.code) q.set('code', S.code);
    if (S.st && S.open === 'ride') q.set('st', S.st);
    try { root.history.replaceState(root.history.state, '', '?' + q + root.location.hash); } catch (e) {}
  }

  /* ---------- 뼈대 ---------- */
  function skeleton(host) {
    const vm = getVMode();
    host.innerHTML = '<section class="hub" aria-labelledby="hubTitle">'
      + '<div class="hub-toprow"><div class="hub-hd"><h2 id="hubTitle">집예보 통계 모음</h2><p id="hubIntro">집예보가 모은 부동산 통계를 종류와 주제로 한곳에서 찾아보세요. 숫자는 모두 공공 자료를 그대로 계산한 값이고, 항목마다 실제 자료가 있는 날짜를 함께 적었어요.</p></div>'
      + '<div class="vmode-seg" role="group" aria-label="보기 방식 전환">'
      + '<button type="button" data-vmode="easy" aria-pressed="' + String(vm === 'easy') + '">쉬운 보기</button>'
      + '<button type="button" data-vmode="expert" aria-pressed="' + String(vm === 'expert') + '">전문가 보기</button></div></div>'
      + '<p class="vmode-hint" id="hubVmHint"></p>'
      + '<div class="hub-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input id="hubQ" type="search" maxlength="40" autocomplete="off" aria-label="통계 이름으로 찾기" enterkeyhint="search" placeholder="통계·지역으로 찾기 (예: 강남구 미세먼지, 청약 경쟁률)"></div>'
      + '<p class="hub-best" id="hubBest" hidden></p>'
      + '<div class="hub-reg"><label>시·도<select id="hubSd" disabled><option value="">불러오는 중</option></select></label><label>시·군·구<select id="hubGu" disabled><option value="">시·도 먼저</option></select></label>'
      + '<p class="hub-regnote" id="hubRegNote">지역을 고르면 바로가기와 바로 보기가 그 지역으로 열려요.</p></div>'
      + '<div class="hub-lab"><span>부동산 유형 (11개)</span><small>가로로 넘겨 선택</small></div><div class="hub-kinds" id="hubKinds" role="group" aria-label="부동산 유형"></div>'
      + '<div class="hub-lab"><span>통계 주제</span><small>직거래 포함 · 최대 30일 신고 기한 변동 가능</small></div><div class="hub-topics" id="hubTopics" role="group" aria-label="주제"></div>'
      + '<div id="hubView" class="hub-view" hidden tabindex="-1" aria-live="polite"></div>'
      + '<p class="hub-count" id="hubCount" role="status"></p><div id="hubList"></div></section>';
    host.querySelectorAll('[data-vmode]').forEach(b => { b.onclick = () => applyVMode(b.dataset.vmode); });
    applyVMode(vm);
  }
  function chips() {
    const cnt = countsUI(ITEMS), K = $('hubKinds'), Tp = $('hubTopics');
    K.replaceChildren();
    UI_KINDS.forEach(([k, t]) => { const b = el('button', null, 'hk'); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', String(S.kind === k)); b.append(el('span', t), el('small', String(cnt[k] || 0))); b.onclick = () => { S.kind = k; save(); chips(); list(); }; K.append(b); });
    Tp.replaceChildren();
    const inKind = filterUI(ITEMS, { kind: S.kind });
    [['all', '전체 주제']].concat(C.TOPICS).forEach(([k, t]) => {
      const n = k === 'all' ? inKind.length : inKind.filter(it => it.tp === k).length; if (k !== 'all' && !n) return;
      const b = el('button', null, 'ht'); b.type = 'button'; b.dataset.t = k; b.setAttribute('aria-pressed', String(S.topic === k)); b.append(el('span', t), el('small', String(n)));
      b.onclick = () => { S.topic = k; save(); chips(); list(); }; Tp.append(b);
    });
    if (S.topic !== 'all' && !inKind.some(it => it.tp === S.topic)) { S.topic = 'all'; save(); chips(); }
  }
  function card(it) {
    const a = el('article', null, 'hcard'); a.dataset.id = it.id;
    const top = el('div', null, 'hc-top'); top.append(el('span', C.topicName(it.tp), 'hc-tp'), el('span', it.u, 'hc-u')); if (it.v) top.append(el('span', '바로 보기', 'hc-new'));
    a.append(top, el('h4', it.t), el('p', it.d, 'hc-d'));
    const kinds = it.k.length >= 7 ? '모든 유형' : it.k.map(C.kindName).join(' · ');
    const dt = it.dt ? C.dateOf(it.dt, F) : '';
    const metaAcc = el('details', null, 'hc-meta-acc');
    const sum = el('summary', '출처·기간·기준일·단위 보기');
    const mlist = el('div', null, 'hc-meta-list');
    const rowM = (k, v) => { const s = el('span'); s.append(el('b', k), doc.createTextNode(v)); mlist.append(s); };
    rowM('출처', it.src);
    rowM('기준일·기간', dt || (it.dt ? (F._done ? '결과 화면에 표시' : '날짜 확인 중') : '결과 화면에 표시'));
    rowM('집계 단위', it.u + ' · ' + kinds);
    rowM('거래 기준', '전체(직거래 포함) · 최대 30일 신고 기한 내 변동 가능');
    metaAcc.append(sum, mlist);
    a.append(metaAcc);
    const r = region();
    if (it.v) {
      const b = el('button', it.need === 'g' && !r ? '지역 고르고 바로 보기' : '바로 보기', 'hc-go hc-view'); b.type = 'button'; b.dataset.view = it.id; b.onclick = () => openView(it.id, true); a.append(b);
    } else {
      const h = C.hrefOf(it, r, geo);
      if (h) { const l = el('a', it.id === 'vol' ? '아래에서 바로 보기 ↓' : (r && (it.gog || it.map || it.devmap) ? r.gn + ' 열기 ›' : '열기 ›'), 'hc-go'); l.href = h.charAt(0) === '#' ? h : '../' + h; a.append(l); }
      else { const b = el('button', '지역 고르고 열기', 'hc-go hc-need'); b.type = 'button'; b.onclick = () => { needRegion(it.t); }; a.append(b); }
    }
    /* 지도로 보기(대표 12/25 08:18 '모든 통계가 지도로도') — 지도 층·지도 종류가 있는 항목. 지도 항목(it.map)은 위 단추가 이미 지도 */
    const mh = !it.map && C.mapHrefOf ? C.mapHrefOf(it, r, geo) : '';
    if (mh) { const l = el('a', '지도로 보기 ›', 'hc-go hc-map'); l.href = '../' + mh; l.dataset.track = 'stats_to_map'; a.append(l); }
    return a;
  }
  function list() {
    const L = $('hubList'); L.replaceChildren();
    let got = filterUI(ITEMS, { kind: S.kind, topic: S.topic, q: S.q });
    const F0 = S.q && FOUND && FOUND.q === S.q ? FOUND : null;
    if (F0 && F0.words.length) {
      const pass = it => matchKind(it, S.kind) && (S.topic === 'all' || it.tp === S.topic);
      got = F0.hits.map(h => h.it).filter(pass);
      if (!got.length && F0.hits.length) got = F0.hits.map(h => h.it);   // 고른 종류·주제에 없으면 찾은 것 전부(찾은 통계를 숨기지 않게)
    } else if (F0) got = filterUI(ITEMS, { kind: S.kind, topic: S.topic });   // 지역·역 이름만 적은 경우: 전부(그 지역으로 열림)
    const r0 = region();
    const hc = $('hubCount'); hc.replaceChildren();
    hc.append(doc.createTextNode((S.q ? `'${S.q}' 찾은 통계 ` : '등록된 통계 ') + got.length + '가지' + (S.kind !== 'all' ? ' · ' + UI_KIND_NAME(S.kind) : '') + (S.topic !== 'all' ? ' · ' + C.topicName(S.topic) : '') + (F0 && F0.region && r0 ? ` · ${r0.gn} 기준` : '')), el('small', '등록 메타데이터 자동 집계'));
    if (!got.length) {
      L.append(el('p', '찾는 통계가 없어요. 다른 이름(예: 시세, 거래량, 전세, 청약)으로 찾거나 유형을 전체로 바꿔 보세요.', 'hub-none'));
      const sim = F0 && F0.similar.length ? F0.similar : (IXM ? IXM.POPULAR.map(id => ITEMS.find(x => x.id === id)).filter(Boolean).slice(0, 4) : []);
      if (sim.length) { const sec = el('section', null, 'hgrp hsim'); const h = el('h3', '이런 통계는 어떠세요?'); sec.append(h); const grid = el('div', null, 'hgrid'); sim.forEach(it => grid.append(card(it))); sec.append(grid); L.append(sec); }
      return;
    }
    if (F0 && F0.words.length) {   // 찾은 순서 그대로(가장 잘 맞는 것 먼저) — 주제 묶음 없이
      const sec = el('section', null, 'hgrp'); const grid = el('div', null, 'hgrid'); got.forEach((it, i) => { const c = card(it); if (i === 0) c.classList.add('hbest'); grid.append(c); }); sec.append(grid); L.append(sec);
      const more = (F0.more || []).filter(it => got.indexOf(it) < 0).slice(0, 4);
      if (more.length) { const s2 = el('section', null, 'hgrp hsim'); s2.append(el('h3', '함께 볼 만한 통계')); const g2 = el('div', null, 'hgrid'); more.forEach(it => g2.append(card(it))); s2.append(g2); L.append(s2); }
      return;
    }
    const groups = C.TOPICS.map(([tp, tn]) => ({ tp, tn, items: got.filter(it => it.tp === tp) })).filter(g => g.items.length);
    const makeGrp = g => {
      const sec = el('section', null, 'hgrp'); sec.id = 'hub-' + g.tp;
      const h = el('h3', g.tn); h.append(el('small', g.items.length + '가지')); sec.append(h);
      const grid = el('div', null, 'hgrid'); g.items.forEach(it => grid.append(card(it))); sec.append(grid);
      return sec;
    };
    const isPC = typeof root.innerWidth === 'number' && root.innerWidth >= 1024;
    if (groups.length <= 2 || S.topic !== 'all') {
      groups.forEach(g => L.append(makeGrp(g)));
      return;
    }
    L.append(makeGrp(groups[0]));
    const rest = groups.slice(1), restCnt = rest.reduce((a, g) => a + g.items.length, 0);
    const acc = el('details', null, 'hub-acc');
    if (isPC) acc.open = true;
    acc.append(el('summary', `분류별 등록 통계 더 보기 (${rest.length}개 분류 · ${restCnt}가지)`));
    rest.forEach(g => acc.append(makeGrp(g)));
    L.append(acc);
  }
  function needRegion(name) {
    const n = $('hubRegNote'); n.textContent = (name ? `'${name}'은(는) ` : '') + '지역을 골라야 열려요. 위에서 시·도와 시·군·구를 골라 주세요.'; n.classList.add('warn');
    const s = $('hubSd'); try { s.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} s.focus();
  }

  /* ---------- 지역 ---------- */
  function option(sel, v, t) { const o = el('option', t); o.value = v; sel.append(o); }
  function fillGu() {
    const sd = regions.find(x => x.n === $('hubSd').value), g = $('hubGu'); g.replaceChildren(); option(g, '', '시·군·구 선택');
    if (sd) sd.g.forEach(x => option(g, x.c, x.n)); g.disabled = !sd;
    if (sd && sd.g.some(x => x.c === S.code)) g.value = S.code;
  }
  /* ---------- 찾기(지역·역 이름을 함께 읽음) ---------- */
  function sidoSel(name) { const sd = $('hubSd'); if (!name || !regions.some(x => x.n === name)) return; sd.value = name; fillGu(); }
  function applyFound(F) {
    if (F.station) S.st = F.station;
    const g = F.region; if (!g || !regions.length) return false;
    const top = F.hits[0] && F.hits[0].it;
    const code = g.level === 'g' ? g.code : (top && top.u === '시·도' && g.any ? g.any : '');
    if (code && regions.some(s => s.g.some(x => x.c === code))) {
      if (code === S.code) return false;
      S.code = code; sidoSel((regions.find(s => s.g.some(x => x.c === code)) || {}).n); return true;
    }
    if (g.level === 'sd') {   // 시·도만 말함: 시·도를 고르고, 다른 시·도의 시·군·구였으면 비움
      const sd = regions.find(s => s.g.some(x => x.c.slice(0, 2) === g.sd)); if (!sd) return false;
      if (S.code && sd.g.some(x => x.c === S.code)) return false;
      S.code = ''; sidoSel(sd.n); return true;
    }
    return false;
  }
  const ready = it => !it.need || (it.need === 'g' ? !!region() : it.need === 'st' ? !!S.st : true);
  let tAuto = 0;
  function runFind(auto) {
    FOUND = null; clearTimeout(tAuto);
    if (S.q && IXM && IXE) {
      FOUND = IXM.find(S.q, { C, R: RDICT, E: IXE });
      if (applyFound(FOUND)) { regionNote(); try { const r = region(); if (r) root.localStorage.setItem('jdj_stats_g', r.code); } catch (e) {} save(); if (S.open && auto !== 'keep') openView(S.open, false); }
    }
    list(); best();
    /* 하나로 좁혀졌고 바로 볼 수 있는 통계면 열어 둠(타자를 멈춘 뒤) */
    const H = FOUND && FOUND.hits;
    if (auto && H && H.length && H[0].it.v && ready(H[0].it) && (H.length === 1 || H[0].s >= H[1].s + 2) && S.open !== H[0].it.id) tAuto = setTimeout(() => openView(H[0].it.id, false), 650);
  }
  function hrefOfTop(h) { const r = region(); return IXM.openHref(h.it, r ? Object.assign({ level: 'g' }, r) : (FOUND && FOUND.region), S.st, C, geo, h.layer); }
  function best() {
    const B = $('hubBest'); B.replaceChildren();
    const h = FOUND && FOUND.words.length && FOUND.hits[0]; B.hidden = !h; if (!h) return;
    const r = region(), where = h.it.need === 'st' ? (S.st ? S.st + '역' : '') : (r && h.it.need === 'g' ? (h.it.u === '시·도' ? r.sdn : r.gn) : '');
    B.append(el('span', '가장 잘 맞는 통계', 'hb-k'), el('b', h.it.t + (where ? ' · ' + where : '')));
    if (h.it.v) { const b = el('button', '바로 보기', 'hc-go hc-view'); b.type = 'button'; b.onclick = () => openView(h.it.id, true); B.append(b); }
    else { const u = hrefOfTop(h); if (u && !/^stats\//.test(u)) { const a = el('a', /^map\//.test(u) ? '지도에서 보기 ›' : '열기 ›', 'hc-go'); a.href = '../' + u; B.append(a); } }
  }
  function openTop() {
    const h = FOUND && FOUND.hits[0]; if (!h) return;
    if (h.it.v) { openView(h.it.id, true); return; }
    const u = hrefOfTop(h);
    if (u && !/^stats\//.test(u)) { root.location.href = '../' + u; return; }
    const c = doc.querySelector('.hcard[data-id="' + h.it.id + '"]'); if (c) { try { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
    if (h.it.need === 'g' && !region()) needRegion(h.it.t);
  }
  function regionNote() {
    const r = region(), n = $('hubRegNote'); n.classList.remove('warn');
    n.textContent = r ? `${r.sdn} ${r.gn} 기준으로 열어요. 바꾸려면 다시 골라 주세요.` : '지역을 고르면 바로가기와 바로 보기가 그 지역으로 열려요.';
  }
  function regionChanged() {
    const r = region(), n = $('hubRegNote'); n.classList.remove('warn');
    n.textContent = r ? `${r.sdn} ${r.gn} 기준으로 열어요. 바꾸려면 다시 골라 주세요.` : '지역을 고르면 바로가기와 바로 보기가 그 지역으로 열려요.';
    try { if (r) root.localStorage.setItem('jdj_stats_g', r.code); } catch (e) {}
    save(); list();
    if (S.open) openView(S.open, false);
  }

  /* ---------- 5대 상태 단독 카드(실제 거래 0건 / 자료 미수집 / 조회 오류 / 표본 부족 / 확인 불가) ---------- */
  function stateCard(type, title, desc, onRetry) {
    const box = el('div', null, 'st-state st-' + type);
    box.setAttribute('role', 'status');
    box.append(el('span', title, 'st-badge'), el('p', desc));
    if (onRetry) {
      const btn = el('button', '다시 시도', 'st-retry'); btn.type = 'button'; btn.onclick = onRetry;
      box.append(btn);
    }
    return box;
  }

  /* ---------- 바로 보기(AI 비서 도구 결과 그대로) ---------- */
  function closeView() { S.open = ''; runID++; const v = $('hubView'); v.hidden = true; v.replaceChildren(); save(); }
  async function openView(id, focus) {
    const it = ITEMS.find(x => x.id === id && x.v); if (!it) return;
    S.open = id; save();
    const V = $('hubView'), r = region(), my = ++runID;
    V.replaceChildren(); V.hidden = false;
    const hd = el('div', null, 'hv-hd'), x = el('button', '닫기', 'hv-x'); x.type = 'button'; x.onclick = closeView;
    hd.append(el('h3', it.t + (r && it.need === 'g' ? ' · ' + (it.u === '시·도' ? r.sdn : r.sdn + ' ' + r.gn) : '') + (it.need === 'st' && S.st ? ' · ' + S.st + '역' : '')), x);
    V.append(hd, el('p', it.d, 'hv-d'));
    if (focus) { try { V.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} V.focus({ preventScroll: true }); }
    if (it.need === 'g' && !r) { V.append(stateCard('unknown', '확인 불가 · 지역 미선택', '위에서 시·도와 시·군·구를 고르면 해당 지역의 공식 통계를 확인해 보여 드려요.')); needRegion(''); return; }
    if (it.need === 'st' && !S.st) {   // 역 이름 묻기(예: 강남역)
      const f = el('form', null, 'hv-stf'), i = el('input'); i.type = 'search'; i.maxLength = 20; i.placeholder = '역 이름 (예: 강남역)'; i.setAttribute('aria-label', '지하철역 이름');
      const b = el('button', '보기', 'hc-go'); b.type = 'submit'; f.append(i, b);
      f.onsubmit = e => { e.preventDefault(); const v = i.value.trim().replace(/\s/g, '').replace(/역$/, ''); if (!v) { i.focus(); return; } S.st = v.slice(0, 20); openView(id, false); };
      V.append(el('p', '어느 역의 승하차 인원을 볼까요? 역 이름을 넣어 주세요(서울 시내와 수도권 일부 구간 역).', 'hv-st'), f); if (focus) i.focus(); return;
    }
    const st = el('p', '공공 자료를 불러와 계산하고 있어요…', 'hv-st'); st.setAttribute('role', 'status'); V.append(st);
    const K = await loadTools(); if (my !== runID) return;
    if (!K) { st.remove(); toolsP = null; V.append(stateCard('error', '조회 오류', '계산 도구를 불러오지 못했어요. 네트워크를 확인한 뒤 다시 시도해 주세요.', () => openView(id, false))); return; }
    if (!C.usable(it, K.T.TOOLS)) { st.remove(); V.append(stateCard('unknown', '확인 불가', '이 통계의 필수 조회 조건이 아직 준비되지 않아 확정 수치를 표시하지 않아요.')); return; }
    let res = null; try { res = await K.T.run(C.callOf(it.v, Object.assign({}, r || {}, { st: S.st })), K.E); } catch (e) { res = null; }
    if (my !== runID) return;
    const m = C.model(res);
    if (!m) {
      st.remove();
      const why = res && res.why;
      if (why === 'zero' || why === 'empty') V.append(stateCard('zero', '실제 거래 0건 (-)', '공식 공개 자료 확인 결과 해당 조건의 실제 거래는 0건이에요. 수치는 -로 표기합니다.'));
      else if (why === 'nodata' || why === 'missing' || why === 'partial') V.append(stateCard('missing', '자료 미수집 (0건 아님)', C.whyText(res) + ' 실제 거래가 0건이라는 뜻은 아니에요.'));
      else if (why === 'low' || why === 'few') V.append(stateCard('low', '표본 부족', '거래 건수가 1~2건으로 적어 대표 시세로 단정하기 어려워요.'));
      else if (!res || why === 'fail' || why === 'error' || why === 'net') V.append(stateCard('error', '조회 오류', C.whyText(res), () => openView(id, false)));
      else V.append(stateCard('unknown', '확인 불가', C.whyText(res)));
      return;
    }
    st.remove(); draw(V, m, it);
  }
  function draw(V, m, it) {
    const box = el('div', null, 'hv-res'); box.dataset.view = it.id;
    if (m.head) box.append(el('p', m.head, 'hv-head'));
    if (m.nums.length) {
      const g = el('div', null, 'hv-nums');
      m.nums.forEach(n => { const c = el('div', null, 'hv-num'); c.append(el('span', n.k), el('strong', n.v)); if (n.s) c.append(el('small', n.s)); g.append(c); });
      box.append(g);
    }
    /* 쉬운 보기 전용 1줄 용어 풀이 */
    const gloss = el('p', null, 'hv-easy-gloss vm-easy-only');
    gloss.append(el('b', '쉬운 용어 풀이 · '), doc.createTextNode('가운데값은 거래 가격을 순서대로 세웠을 때 한가운데 값이고, 전체(직거래 포함)는 중개·직거래를 모두 포함한 공식 신고 기준이에요.'));
    box.append(gloss);
    /* 전월세 항목: 신규/갱신/계약구분 미기재 3종 및 보증금·월세 분리 안내(없는 필드는 임의 추정하지 않음) */
    if (/lease_|jeonse|hrent|oneroom/.test(it.id) || it.tp === 'rent' || it.tp === 'jr') {
      const rs = el('div', null, 'hv-rent-split vm-expert-only');
      const tags = el('div', null, 'rs-tags');
      ['신규', '갱신', '계약구분 미기재', '월세 보증금·월세 분리', '전체(직거래 포함)'].forEach(t => tags.append(el('span', t)));
      rs.append(tags, doc.createTextNode('전세·월세는 신규·갱신·계약구분 미기재를 구분해 해석하며, 월세는 보증금과 월세 금액을 분리 표기합니다.'));
      box.append(rs);
    }
    if (m.table && m.table.rows.length) {
      const w = el('div', null, 'hv-tw'), t = el('table'), th = el('tr'); m.table.cols.forEach(c => th.append(el('th', c))); const thead = el('thead'); thead.append(th); t.append(thead);
      const tb = el('tbody'); m.table.rows.slice(0, 60).forEach(r => { const tr = el('tr'); r.forEach(c => tr.append(el('td', c))); tb.append(tr); }); t.append(tb); w.append(t); box.append(w);
    }
    if (m.rows.length) { const ul = el('ul', null, 'hv-rows'); m.rows.slice(0, 30).forEach(r => { const li = el('li'); if (r.length > 1) { li.append(el('b', r[0]), doc.createTextNode(' ' + r.slice(1).filter(Boolean).join(' · '))); } else li.textContent = r[0]; ul.append(li); }); box.append(ul); }
    if (m.lines.length) { const ul = el('ul', null, 'hv-lines'); m.lines.slice(0, 16).forEach(l => ul.append(el('li', l))); box.append(ul); }
    const cardDt = it.dt ? C.dateOf(it.dt, F) : '';
    /* 5대 메타 아코디언(출처·기준일·조회 기간·거래 건수·단위 + 30일 신고 기한 변동 가능) */
    const metaAcc = el('details', null, 'sp-meta-acc');
    if (getVMode() === 'expert') metaAcc.open = true;
    metaAcc.append(el('summary', '출처·기간·기준일·단위 보기'));
    const mg = el('div', null, 'sp-meta-grid');
    const addM = (k, v) => { const d = el('div'); d.append(el('b', k), doc.createTextNode(v)); mg.append(d); };
    addM('출처', m.src.length ? m.src.map(s => s.t).join(' · ') : it.src);
    addM('기준일·조회 기간', m.asOf || cardDt || '결과 상단 표시');
    addM('집계 기준·단위', it.u + ' · 전체(직거래 포함) · 최대 30일 신고 기한 내 변동 가능');
    metaAcc.append(mg);
    box.append(metaAcc);
    if (m.asOf) box.append(el('p', '기준: ' + m.asOf, 'hv-asof'));
    if (cardDt && (!m.asOf || m.asOf.indexOf(cardDt) < 0)) box.append(el('p', '받아 둔 자료: ' + cardDt, 'hv-asof hv-have'));
    if (m.notes.length) { const ul = el('ul', null, 'hv-notes'); m.notes.slice(0, 5).forEach(n => ul.append(el('li', n))); box.append(ul); }
    const foot = el('div', null, 'hv-foot');
    m.src.forEach(s => { if (s.url) { const a = el('a', '출처: ' + s.t); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; foot.append(a); } else foot.append(el('span', '출처: ' + s.t)); });
    if (m.screen) { const a = el('a', '자세한 화면 열기 ›', 'hv-more'); a.href = '../' + m.screen; foot.append(a); }
    box.append(foot, el('p', '집예보 AI 비서가 답할 때와 같은 자료·같은 계산이에요. 집값이 오른다·내린다는 예측이 아니라 지난 공식 기록이에요.', 'hv-same'));
    V.append(box);
  }

  /* ---------- 시작 ---------- */
  function start() {
    const host = $('statsHub'); if (!host) return;
    skeleton(host);
    $('hubIntro').textContent = `집예보에 등록된 부동산 통계 ${ITEMS.length}가지를 11개 유형과 주제로 찾아보세요. 숫자는 모두 공공 자료를 그대로 계산한 값이고, 항목마다 출처·기준일·단위를 함께 적었어요.`;
    const q = $('hubQ'); let tq = 0; q.addEventListener('input', () => { clearTimeout(tq); clearTimeout(tAuto); tq = setTimeout(() => { S.q = q.value.trim().slice(0, 40); runFind(true); }, 150); });
    q.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); clearTimeout(tq); S.q = q.value.trim().slice(0, 40); runFind(false); openTop(); });
    /* 지역 사전: 법정동 사전(시·도·시·군·구·동 — 지도 찾기 칸과 같은 파일) */
    if (IXM) J('../assets/bjd.json?v=1').then(b => { if (b && b.g) { RDICT = IXM.regions(b); if (S.q) runFind(false); } });
    $('hubSd').onchange = () => { S.code = ''; fillGu(); regionChanged(); };
    $('hubGu').onchange = () => { S.code = $('hubGu').value; regionChanged(); };
    chips(); list();
    /* 지역 목록(토지 색인 — 아래 거래량 칸과 같은 파일) · 시·도 약칭(index 의 sido) · 지도 가운데 좌표 */
    Promise.all([J(DATA + 'land/index.json'), J('../assets/map-geo.json')]).then(([d, g]) => {
      geo = g;
      const SHORT = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 광주광역시: '광주', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라북도: '전북', 전라남도: '전남', 전남광주통합특별시: '전남광주', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
      if (IXM && !RDICT && d && d.sido) RDICT = IXM.regions(d);
      regions = ((d && d.sido) || []).filter(s => s && typeof s.n === 'string' && Array.isArray(s.g)).map(s => ({ n: s.n, s: SHORT[s.n] || '', g: s.g.filter(x => x && /^\d{5}$/.test(String(x.c)) && typeof x.n === 'string').map(x => ({ c: String(x.c), n: x.n })) })).filter(s => s.g.length);
      const sd = $('hubSd'); sd.replaceChildren(); option(sd, '', '시·도 선택'); regions.forEach(s => option(sd, s.n, s.n)); sd.disabled = !regions.length;
      const r0 = regions.find(s => s.g.some(x => x.c === S.code)); if (r0) sd.value = r0.n; else { S.code = ''; const s1 = SD0 && regions.find(s => s.g.some(x => x.c.slice(0, 2) === SD0)); if (s1) sd.value = s1.n; }
      fillGu(); regionChanged();
      const s0 = qs.get('s'), i0 = s0 && ITEMS.find(x => x.id === s0);
      if (i0 && i0.v) openView(s0, true);
      else if (i0) {   // 다른 화면 찾기 칸에서 고른 통계 카드: 그 카드로 내려가 표시(지역이 필요하면 지역 고르기 안내)
        const c = doc.querySelector('.hcard[data-id="' + s0 + '"]'); if (c) { c.classList.add('hbest'); try { c.scrollIntoView({ block: 'center' }); } catch (e) {} }
        if (i0.need === 'g' && !region()) needRegion(i0.t);
      }
    });
    /* 기준일: 작은 공개 파일만(합쳐 약 60KB 압축). 받는 대로 다시 그림 */
    let left = Object.keys(C.DATE_FILES).length;
    Object.keys(C.DATE_FILES).forEach(k => J(DATA + C.DATE_FILES[k]).then(j => { if (j) F[k] = j; }).finally(() => { if (--left === 0) F._done = true; list(); }));
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  root.JDJ_STATS_HUB = { openView, closeView, state: S };
})(typeof window !== 'undefined' ? window : globalThis);
