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
    'asst-cy-scores.js?v=2', 'comm-core.js?v=8', 'trade-list.js?v=10', 'region-stats-core.js?v=2', 'future-core.js?v=2', 'factors-core.js?v=1', 'trackrec-core.js?v=2', 'redev-core.js?v=3', 'redev-contrib-data.js?v=1',
    'asst-data-tools.js?v=27', 'assistant-hybrid.js?v=101', 'weekly-core.js?v=7', 'temp-core.js?v=1', 'asst-tool-market.js?v=7', 'assistant-tools.js?v=87', 'stats-env.js?v=1'];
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

  const S = { kind: 'all', topic: 'all', q: '', code: '', open: '' };
  const F = {};   // 기준일 계산용 공개 파일
  let regions = [], geo = null, ITEMS = C.ITEMS, runID = 0;
  const qs = new URLSearchParams(root.location.search);
  if (C.KINDS.some(k => k[0] === qs.get('hk'))) S.kind = qs.get('hk');
  if (C.TOPICS.some(k => k[0] === qs.get('ht'))) S.topic = qs.get('ht');
  if (/^\d{5}$/.test(qs.get('code') || '')) S.code = qs.get('code');
  try { if (!S.code) { const m = /^\d{5}$/.exec(root.localStorage.getItem('jdj_stats_g') || ''); if (m) S.code = m[0]; } } catch (e) {}

  function region() {
    if (!S.code) return null;
    for (const sd of regions) { const g = sd.g.find(x => x.c === S.code); if (g) return { code: g.c, gn: g.n, sdn: sd.n, sds: sd.s || '' }; }
    return null;
  }
  function save() {
    const q = new URLSearchParams(root.location.search);
    ['hk', 'ht', 's'].forEach(k => q.delete(k));
    if (S.kind !== 'all') q.set('hk', S.kind);
    if (S.topic !== 'all') q.set('ht', S.topic);
    if (S.open) q.set('s', S.open);
    if (S.code) q.set('code', S.code);
    try { root.history.replaceState(root.history.state, '', '?' + q + root.location.hash); } catch (e) {}
  }

  /* ---------- 뼈대 ---------- */
  function skeleton(host) {
    host.innerHTML = '<section class="hub" aria-labelledby="hubTitle">'
      + '<div class="hub-hd"><h2 id="hubTitle">집예보 통계 모음</h2><p id="hubIntro">집예보가 모은 부동산 통계를 종류와 주제로 한곳에서 찾아보세요. 숫자는 모두 공공 자료를 그대로 계산한 값이고, 항목마다 실제 자료가 있는 날짜를 함께 적었어요.</p></div>'
      + '<div class="hub-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input id="hubQ" type="search" maxlength="40" autocomplete="off" aria-label="통계 이름으로 찾기" placeholder="통계 이름으로 찾기 (예: 전세가율, 빈집, 공실률)"></div>'
      + '<div class="hub-reg"><label>시·도<select id="hubSd" disabled><option value="">불러오는 중</option></select></label><label>시·군·구<select id="hubGu" disabled><option value="">시·도 먼저</option></select></label>'
      + '<p class="hub-regnote" id="hubRegNote">지역을 고르면 바로가기와 바로 보기가 그 지역으로 열려요.</p></div>'
      + '<div class="hub-lab">부동산 종류</div><div class="hub-kinds" id="hubKinds" role="group" aria-label="부동산 종류"></div>'
      + '<div class="hub-lab">주제</div><div class="hub-topics" id="hubTopics" role="group" aria-label="주제"></div>'
      + '<div id="hubView" class="hub-view" hidden tabindex="-1" aria-live="polite"></div>'
      + '<p class="hub-count" id="hubCount" role="status"></p><div id="hubList"></div></section>';
  }
  function chips() {
    const cnt = C.counts(ITEMS), K = $('hubKinds'), Tp = $('hubTopics');
    K.replaceChildren();
    C.KINDS.forEach(([k, t]) => { const b = el('button', null, 'hk'); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', String(S.kind === k)); b.append(el('span', t), el('small', String(cnt[k] || 0))); b.onclick = () => { S.kind = k; save(); chips(); list(); }; K.append(b); });
    Tp.replaceChildren();
    const inKind = C.filter(ITEMS, { kind: S.kind });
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
    const kinds = it.k.length >= 7 ? '모든 종류' : it.k.map(C.kindName).join(' · ');
    const dt = it.dt ? C.dateOf(it.dt, F) : '';
    const meta = el('p', null, 'hc-dt'); meta.append(el('b', '기준 '), doc.createTextNode(dt || (it.dt ? (F._done ? '결과 화면에 표시' : '날짜 확인 중') : '화면에 기준일 표시')));
    a.append(meta, el('p', kinds + ' · 출처: ' + it.src, 'hc-src'));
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
    const got = C.filter(ITEMS, { kind: S.kind, topic: S.topic, q: S.q });
    $('hubCount').textContent = (S.q ? `'${S.q}' 찾은 통계 ` : '') + got.length + '가지' + (S.kind !== 'all' ? ' · ' + C.kindName(S.kind) : '') + (S.topic !== 'all' ? ' · ' + C.topicName(S.topic) : '');
    if (!got.length) { L.append(el('p', '찾는 통계가 없어요. 다른 이름(예: 시세, 거래량, 전세, 청약)으로 찾거나 종류를 전체로 바꿔 보세요.', 'hub-none')); return; }
    C.TOPICS.forEach(([tp, tn]) => {
      const g = got.filter(it => it.tp === tp); if (!g.length) return;
      const sec = el('section', null, 'hgrp'); sec.id = 'hub-' + tp; const h = el('h3', tn); h.append(el('small', g.length + '가지')); sec.append(h);
      const grid = el('div', null, 'hgrid'); g.forEach(it => grid.append(card(it))); sec.append(grid); L.append(sec);
    });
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
  function regionChanged() {
    const r = region(), n = $('hubRegNote'); n.classList.remove('warn');
    n.textContent = r ? `${r.sdn} ${r.gn} 기준으로 열어요. 바꾸려면 다시 골라 주세요.` : '지역을 고르면 바로가기와 바로 보기가 그 지역으로 열려요.';
    try { if (r) root.localStorage.setItem('jdj_stats_g', r.code); } catch (e) {}
    save(); list();
    if (S.open) openView(S.open, false);
  }

  /* ---------- 바로 보기(AI 비서 도구 결과 그대로) ---------- */
  function closeView() { S.open = ''; runID++; const v = $('hubView'); v.hidden = true; v.replaceChildren(); save(); }
  async function openView(id, focus) {
    const it = ITEMS.find(x => x.id === id && x.v); if (!it) return;
    S.open = id; save();
    const V = $('hubView'), r = region(), my = ++runID;
    V.replaceChildren(); V.hidden = false;
    const hd = el('div', null, 'hv-hd'), x = el('button', '닫기', 'hv-x'); x.type = 'button'; x.onclick = closeView;
    hd.append(el('h3', it.t + (r && it.need === 'g' ? ' · ' + (it.u === '시·도' ? r.sdn : r.sdn + ' ' + r.gn) : '')), x);
    V.append(hd, el('p', it.d, 'hv-d'));
    if (focus) { try { V.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} V.focus({ preventScroll: true }); }
    if (it.need === 'g' && !r) { V.append(el('p', '위에서 시·도와 시·군·구를 고르면 바로 보여 드려요.', 'hv-st')); needRegion(''); return; }
    const st = el('p', '공공 자료를 불러와 계산하고 있어요…', 'hv-st'); st.setAttribute('role', 'status'); V.append(st);
    const K = await loadTools(); if (my !== runID) return;
    if (!K) { st.textContent = '계산 도구를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'; st.classList.add('err'); toolsP = null; return; }
    if (!C.usable(it, K.T.TOOLS)) { st.textContent = '이 통계는 곧 열려요. 지금은 다른 통계를 먼저 봐 주세요.'; return; }
    let res = null; try { res = await K.T.run(C.callOf(it.v, r || {}), K.E); } catch (e) { res = null; }
    if (my !== runID) return;
    const m = C.model(res);
    if (!m) { st.textContent = C.whyText(res); st.classList.add('err'); return; }
    st.remove(); draw(V, m, it);
  }
  function draw(V, m, it) {
    const box = el('div', null, 'hv-res'); box.dataset.view = it.id;
    if (m.head) box.append(el('p', m.head, 'hv-head'));
    if (m.nums.length) { const g = el('div', null, 'hv-nums'); m.nums.forEach(n => { const c = el('div', null, 'hv-num'); c.append(el('span', n.k), el('strong', n.v)); if (n.s) c.append(el('small', n.s)); g.append(c); }); box.append(g); }
    if (m.table && m.table.rows.length) {
      const w = el('div', null, 'hv-tw'), t = el('table'), th = el('tr'); m.table.cols.forEach(c => th.append(el('th', c))); const thead = el('thead'); thead.append(th); t.append(thead);
      const tb = el('tbody'); m.table.rows.slice(0, 60).forEach(r => { const tr = el('tr'); r.forEach(c => tr.append(el('td', c))); tb.append(tr); }); t.append(tb); w.append(t); box.append(w);
    }
    if (m.rows.length) { const ul = el('ul', null, 'hv-rows'); m.rows.slice(0, 30).forEach(r => { const li = el('li'); if (r.length > 1) { li.append(el('b', r[0]), doc.createTextNode(' ' + r.slice(1).filter(Boolean).join(' · '))); } else li.textContent = r[0]; ul.append(li); }); box.append(ul); }
    if (m.lines.length) { const ul = el('ul', null, 'hv-lines'); m.lines.slice(0, 16).forEach(l => ul.append(el('li', l))); box.append(ul); }
    const card = it.dt ? C.dateOf(it.dt, F) : '';
    if (m.asOf) box.append(el('p', '기준: ' + m.asOf, 'hv-asof'));
    if (card && (!m.asOf || m.asOf.indexOf(card) < 0)) box.append(el('p', '받아 둔 자료: ' + card, 'hv-asof hv-have'));
    if (m.notes.length) { const ul = el('ul', null, 'hv-notes'); m.notes.slice(0, 5).forEach(n => ul.append(el('li', n))); box.append(ul); }
    const foot = el('div', null, 'hv-foot');
    m.src.forEach(s => { if (s.url) { const a = el('a', '출처: ' + s.t); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; foot.append(a); } else foot.append(el('span', '출처: ' + s.t)); });
    if (m.screen) { const a = el('a', '자세한 화면 열기 ›', 'hv-more'); a.href = '../' + m.screen; foot.append(a); }
    box.append(foot, el('p', '집예보 AI 비서가 답할 때와 같은 자료·같은 계산이에요. 집값이 오른다·내린다는 예측이 아니라 지난 기록이에요.', 'hv-same'));
    V.append(box);
  }

  /* ---------- 시작 ---------- */
  function start() {
    const host = $('statsHub'); if (!host) return;
    skeleton(host);
    $('hubIntro').textContent = `집예보가 모은 부동산 통계 ${ITEMS.length}가지를 종류와 주제로 한곳에서 찾아보세요. 숫자는 모두 공공 자료를 그대로 계산한 값이고, 항목마다 실제 자료가 있는 날짜를 함께 적었어요.`;
    const q = $('hubQ'); let tq = 0; q.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { S.q = q.value.trim().slice(0, 40); list(); }, 120); });
    $('hubSd').onchange = () => { S.code = ''; fillGu(); regionChanged(); };
    $('hubGu').onchange = () => { S.code = $('hubGu').value; regionChanged(); };
    chips(); list();
    /* 지역 목록(토지 색인 — 아래 거래량 칸과 같은 파일) · 시·도 약칭(index 의 sido) · 지도 가운데 좌표 */
    Promise.all([J(DATA + 'land/index.json'), J('../assets/map-geo.json')]).then(([d, g]) => {
      geo = g;
      const SHORT = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 광주광역시: '광주', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라북도: '전북', 전라남도: '전남', 전남광주통합특별시: '전남광주', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
      regions = ((d && d.sido) || []).filter(s => s && typeof s.n === 'string' && Array.isArray(s.g)).map(s => ({ n: s.n, s: SHORT[s.n] || '', g: s.g.filter(x => x && /^\d{5}$/.test(String(x.c)) && typeof x.n === 'string').map(x => ({ c: String(x.c), n: x.n })) })).filter(s => s.g.length);
      const sd = $('hubSd'); sd.replaceChildren(); option(sd, '', '시·도 선택'); regions.forEach(s => option(sd, s.n, s.n)); sd.disabled = !regions.length;
      const r0 = regions.find(s => s.g.some(x => x.c === S.code)); if (r0) sd.value = r0.n; else S.code = '';
      fillGu(); regionChanged();
      const s0 = qs.get('s'); if (s0 && ITEMS.some(x => x.id === s0 && x.v)) openView(s0, true);
    });
    /* 기준일: 작은 공개 파일만(합쳐 약 60KB 압축). 받는 대로 다시 그림 */
    let left = Object.keys(C.DATE_FILES).length;
    Object.keys(C.DATE_FILES).forEach(k => J(DATA + C.DATE_FILES[k]).then(j => { if (j) F[k] = j; }).finally(() => { if (--left === 0) F._done = true; list(); }));
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  root.JDJ_STATS_HUB = { openView, closeView, state: S };
})(typeof window !== 'undefined' ? window : globalThis);
