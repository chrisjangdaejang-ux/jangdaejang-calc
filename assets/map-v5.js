/* 지도 — 합격 디자인 v5 3단계(지도 v01.2)의 카드 네 갈래(실거래·건축물대장·토지이용·공시지가)와 전국 권역 보기.
   · 기존 카드는 그대로 두고 그 내용을 '실거래' 갈래 안으로 옮기기만 해요(같은 요소 — id·이벤트·계산·나중에 채우는 칸 그대로).
   · 나머지 세 갈래는 누를 때만 그 지번의 공적 자료를 받아요: 필지 상세(parcel/)·내 비서와 같은 함수 JDJ_PROP.get (assets/prop-core.js). 새 계산·새 자료 주소 없음.
   · 지번이 공개된 건물(아파트·오피스텔·빌라 건물·구분상가 건물)에만. 지번이 가려진 거래(동 요약·추정 위치)에는 갈래를 만들지 않음 — 어느 건물인지 모르므로.
   · 받은 자료의 시·군·구·동·지번이 카드와 똑같을 때만 보여 줌. 다르거나 후보가 여럿이면 보여 주지 않고 까닭을 적음.
   시험: tools/design-v5-map-test.js. window.JDJ_MAPV5 */
(function (root) {
  'use strict';
  const ST = () => root.JDJ_STATE || require('./load-state.js');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = v => (Math.round(+v * 10) / 10).toLocaleString('ko-KR'), area = m2 => +m2 > 0 ? `${nf(m2)}㎡(${nf(m2 / 3.305785)}평)` : '';
  const man = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return (e ? e.toLocaleString('ko-KR') + '억' + (r ? ' ' : '') : '') + (r || !e ? r.toLocaleString('ko-KR') + '만' : '') + ' 원'; };
  const TABS = [['deal', '실거래'], ['bld', '건축물대장'], ['land', '토지이용'], ['price', '공시지가']];
  const kv = rows => { const a = rows.filter(r => r[1]); return a.length ? `<dl class="mt-kv">${a.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>` : ''; };
  const zt = z => String(z || '').split(/\s*[,·]\s*/).filter(x => x && !/^지정되지\s*않음$|^해당\s*없음$|^-$/.test(x)).join(' · ');

  /* ---------- 지번 하나의 공적 자료(이 탭 메모리에만) ---------- */
  const MEM = new Map(); let LIB = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
  function lib(site) {
    if (root.JDJ_PROP && root.JDJ_APARCEL) return Promise.resolve(root.JDJ_PROP);
    return LIB || (LIB = (root.JDJ_APARCEL ? Promise.resolve() : script(site + 'assets/asst-parcel.js?v=8')).then(() => root.JDJ_PROP ? null : script(site + 'assets/prop-core.js?v=3')).then(() => root.JDJ_PROP).catch(e => { LIB = null; throw e; }));
  }
  /** 받은 자료가 이 카드의 그 지번인지 → '' | 까닭 */
  function wrong(o, s, PC) {
    if (o.many) return 'many';
    if (!/^\d{10}[12]\d{8}$/.test(String(o.pnu || ''))) return 'special';   // 필지 구분 1 일반·2 산만. 0·3~9(특수지)는 번지 글자가 같아도 다른 땅일 수 있음(ChatGPT #1079)
    const d = String(s.dong || '').trim().split(/\s+/), last = d[d.length - 1];
    const dong = /리$/.test(last) ? PC.dongOk(s.dong, o.emd, o.ri) : o.emd === last;
    return !o.pnu || o.sgg !== String(s.code) || PC.normJ(o.jibun) !== PC.normJ(s.jibun) || !dong ? 'other' : '';
  }
  function fetchLot(s, site) {
    const k = [s.code, s.dong, s.jibun].join('|'); if (MEM.has(k)) return MEM.get(k);
    const p = lib(site).then(PC => PC.get(s.addr, { today: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), loadNR: () => Promise.resolve(null) }).then(o => {
      if (!o || !o.ok) return { st: o && /^(notfound|nolot|parse)$/.test(o.why) ? 'none' : 'err' };
      const w = wrong(o, s, PC); return w ? { st: 'diff', why: w } : { st: 'ok', o };
    })).catch(() => ({ st: 'err' })).then(r => { if (r.st === 'err') MEM.delete(k); return r; });
    MEM.set(k, p); return p;
  }
  const asOf = o => o.asOf ? ' · ' + o.asOf.replace(/-/g, '.') + ' 조회' : '';
  /** 이름이 사실상 같은가: 띄어쓰기·괄호 속·'아파트'·로마 숫자 차이만 무시 */
  const nmKey = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/Ⅰ/g, '1').replace(/Ⅱ/g, '2').replace(/Ⅲ/g, '3').replace(/Ⅳ/g, '4').replace(/[\s·.,-]/g, '').replace(/아파트$|빌딩$/, '').toLowerCase();
  const sameName = (a, b) => { const x = nmKey(a), y = nmKey(b); return !x || !y || x === y; };
  function bldHtml(o, s) {
    const b = o.bld; if (!b) return ST().html('none', { t: '이 지번의 건축물대장을 찾지 못했어요', p: '건물이 없는 땅이거나 대장이 다른 지번에 올라 있을 수 있어요.' });
    const fl = (b.floorUse || []).slice(0, 12).map(x => `<tr><td>${esc((x[0] === '지하' ? '지하 ' : '') + x[1] + '층')}</td><td>${esc(x[2])}</td><td>${esc(nf(x[3]))}㎡</td></tr>`).join('');
    /* 한 지번에 건물이 여럿이면 대표 한 동의 용도·구조·층수·사용승인을 이 건물 것처럼 보이지 않게 숨기고, 지번 전체를 더한 값만 */
    const nm = String(b.name || '').trim(), src = `<p class="note">자료: 국토교통부 건축물대장(건축HUB)${esc(asOf(o))}. 대장에 없는 항목은 비워 두었어요.</p>`;
    if (b.n > 1) return `<p class="note mt-why">이 지번에는 대장에 오른 건물이 ${esc(nf(b.n))}동 있어요. 어느 동인지 확인되지 않아 동마다 다른 용도·구조·층수는 빼고, 지번 전체 값만 보여 드려요.</p>`
      + kv([['이 지번의 건물', nf(b.n) + '동'], ['연면적(모두 더함)', area(b.area)], ['대지면적', area(b.plat)], ['세대·가구', b.hh ? nf(b.hh) : ''], ['주차', b.park ? nf(b.park) + '대' : '']]) + src;
    const other = nm && s && s.name && !sameName(nm, s.name);
    return (other ? `<p class="note mt-why">대장의 건물 이름(${esc(nm)})이 이 카드의 이름과 달라요. 지번은 같지만 새로 지었거나 이름이 바뀐 건물일 수 있어요.</p>` : '') + kv([['대장의 건물 이름', nm], ['주용도', b.useEtc && b.useEtc.indexOf(b.use) >= 0 ? b.useEtc : [b.use, b.useEtc].filter(Boolean).join(' · ')], ['구조', b.struct], ['층수', b.floors ? `지상 ${b.floors}층${b.under ? ` · 지하 ${b.under}층` : ''}` : ''], ['세대·가구', b.hh ? nf(b.hh) : ''], 
      ['연면적', area(b.area)], ['대지면적', area(b.plat)], ['건축면적', area(b.arch)], ['건폐율 · 용적률', b.bc || b.vl ? `${b.bc ? nf(b.bc) + '%' : '-'} · ${b.vl ? nf(b.vl) + '%' : '-'}` : ''], ['주차', b.park ? nf(b.park) + '대' : ''], ['사용승인', b.day ? b.day.replace(/-/g, '.') : b.year ? b.year + '년' : '']])
      + (fl ? `<div class="mt-tw"><table><thead><tr><th scope="col">층</th><th scope="col">용도</th><th scope="col">면적</th></tr></thead><tbody>${fl}</tbody></table></div>` : '') + src;
  }
  function landHtml(o) {
    const l = o.land, L = o.luse || { law: [], other: [], dec: [] }, t = a => a.map(x => x.name + (x.how ? `(${x.how})` : '')).join(', ');
    if (!l && !o.rules.length) return ST().html('fail', { t: '토지이용 자료를 지금 받지 못했어요' });
    return kv([['지목', l && l.jimok], ['토지 면적', area(l && l.area)], ['용도지역', zt(l && l.zone) || o.zoneFromBld], ['이용 상황', l && l.use], ['도로 접면', l && l.road], ['국토계획법에 따른 지역·지구', t(L.law)], ['다른 법령에 따른 지역·지구', t(L.other)], ['토지거래허가구역 등', t(L.dec)]])
      + (o.rules.length ? '' : ST().html('fail', { t: '지역·지구 자료는 지금 받지 못했어요' }))
      + `<p class="note">자료: 국토교통부 토지특성·토지이용계획${esc(asOf(o))}. 참고용이에요. 법적 효력이 있는 확인서는 토지이음에서 떼요.</p>`;
  }
  function priceHtml(o) {
    if (!o.lp.length) return ST().html('fail', { t: '개별공시지가를 지금 받지 못했어요' });
    const a = o.lp.slice().reverse().slice(0, 10), n = a[0];
    return `<div class="mt-big"><small>${esc(n[0])}년 개별공시지가</small><b>㎡당 ${esc(Number(n[1]).toLocaleString('ko-KR'))}원</b><span>3.3㎡당 ${esc(man(n[1] * 3.305785 / 10000))}</span></div>`
      + `<div class="mt-tw"><table><thead><tr><th scope="col">연도</th><th scope="col">㎡당</th><th scope="col">전년보다</th></tr></thead><tbody>${a.map((x, i) => `<tr><td>${esc(x[0])}년</td><td>${esc(Number(x[1]).toLocaleString('ko-KR'))}원</td><td>${a[i + 1] ? esc((Math.round((x[1] / a[i + 1][1] - 1) * 1000) / 10) + '%') : '-'}</td></tr>`).join('')}</tbody></table></div>`
      + `<p class="note">자료: 국토교통부 개별공시지가(매년 1월 1일 기준)${esc(asOf(o))}. 땅값 기준이라 시세나 아파트 공시가격과 달라요.</p>`;
  }
  const HTML = { bld: bldHtml, land: landHtml, price: priceHtml };
  function paint(p, k, r, s) {
    p.innerHTML = r.st === 'ok' ? HTML[k](r.o, s) : r.st === 'none' ? ST().html('none', { t: '이 지번의 공적 자료를 찾지 못했어요' })
      : r.st === 'diff' ? ST().html('none', { t: '이 건물이 맞는지 확인되지 않아 보여 드리지 않아요', p: r.why === 'many' ? '같은 주소로 나온 곳이 여럿이에요.' : r.why === 'special' ? '일반 번지나 산 번지로 확인되지 않은 땅이에요.' : '받은 자료의 주소가 이 카드의 지번과 달라요.' }) : ST().html('fail', {});
  }

  /* ---------- 카드에 네 갈래 입히기 ---------- */
  let KEEP = { k: '', tab: 'deal' };
  /** el 카드 · s {code, dong, jibun, addr, name, ask} | null(지번이 가려진 거래 등 — 그대로 둠) · o {site, asst, fit} */
  function tabs(el, s, o) {
    if (!el || !s || !s.jibun || !/^\s*(산\s*)?\d/.test(s.jibun) || /\*/.test(s.jibun) || el.querySelector('.mt-tabs')) return false;
    const key = [s.code, s.dong, s.jibun].join('|'); if (KEEP.k !== key) KEEP = { k: key, tab: 'deal' };
    const head = el.querySelector(':scope > .shead'), stay = ':scope > .shead, :scope > .grab, :scope > .hd, :scope > .pk, :scope > .meta, :scope > .bands, :scope > .acts', fixed = new Set(el.querySelectorAll(stay));
    const body = [...el.childNodes].filter(n => !fixed.has(n)), bar = document.createElement('div'), deal = document.createElement('div');
    bar.className = 'mt-tabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', '이 건물 정보');
    bar.innerHTML = TABS.map(([k, t]) => `<button type="button" role="tab" id="mtT-${k}" data-mt="${k}" aria-controls="mtP-${k}">${t}</button>`).join('');
    deal.className = 'mt-p'; body.forEach(n => deal.appendChild(n));
    const at = el.querySelector(':scope > .acts'), put = n => at ? el.insertBefore(n, at) : el.appendChild(n); put(bar); put(deal);
    const P = { deal }; ['bld', 'land', 'price'].forEach(k => { const p = P[k] = document.createElement('div'); p.className = 'mt-p'; put(p); });
    for (const k in P) { P[k].id = 'mtP-' + k; P[k].setAttribute('role', 'tabpanel'); P[k].setAttribute('aria-labelledby', 'mtT-' + k); P[k].tabIndex = -1; }
    const go = document.createElement('div'); go.className = 'mt-go';
    go.innerHTML = `<button type="button" class="mt-ask" data-track="map_card_ask">이 건물을 비서에게 물어보기</button><a href="${esc(o.site)}tax/" data-track="map_card_tax">세금 계산</a><a href="${esc(o.site)}loan/" data-track="map_card_loan">대출 계산</a>`; put(go);
    go.querySelector('.mt-ask').onclick = () => { try { sessionStorage.setItem('jdj_home_ask', s.ask.slice(0, 200)); } catch (e) {} location.href = o.site + o.asst; };
    const load = k => { const p = P[k]; p.innerHTML = ST().html('load', { t: '공적 자료를 불러오는 중이에요…' }); return fetchLot(s, o.site).then(r => { if (!p.isConnected) return; paint(p, k, r, s); ST().onRetry(p, () => { if (r.st === 'ok') MEM.delete(key); return load(k); }); if (o.fit) o.fit(); }); };
    const show = (k, user) => { KEEP.tab = k; bar.querySelectorAll('button').forEach(b => { const on = b.dataset.mt === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }); for (const x in P) P[x].hidden = x !== k; if (k !== 'deal' && !P[k].firstChild) load(k); if (user && o.fit) o.fit(); if (user && root.jdjStat) root.jdjStat('feature_use', { feature: 'map_tab_' + k }); };
    bar.onclick = e => { const b = e.target.closest('[data-mt]'); if (b) show(b.dataset.mt, true); };
    bar.onkeydown = e => { const i = TABS.findIndex(t => t[0] === KEEP.tab), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 3 }[e.key]; if (j == null) return; e.preventDefault(); const k = TABS[(j + 4) % 4][0]; show(k, true); bar.querySelector(`[data-mt="${k}"]`).focus(); };
    show(KEEP.tab); void head; return true;
  }

  /* ---------- 전국 권역 ---------- */
  /** 시·도 고르기 카드. 목록은 지도 색인(IX.sido) 그대로 — 지금 16곳(광주·전남은 2026년 통합으로 한 곳. 시안은 17곳으로 그려져 있음). go 가 거짓인 곳(가운데 자리를 모름)은 숨기지 않고 못 누르게 밝힘 */
  function regionHtml(list) {
    const miss = list.filter(x => x.go === false).length;
    if (!list.length || miss === list.length) return `<div class="grab"></div><div class="hd"><h2>전국 권역</h2><button type="button" class="x" aria-label="닫기">×</button></div>${ST().html('fail', { t: '권역 자료를 불러오지 못했어요' })}`;
    return `<div class="grab"></div><div class="hd"><h2>전국 권역</h2><button type="button" class="x" aria-label="닫기">×</button></div><p class="meta">보고 싶은 시·도를 누르면 지도가 그곳으로 가요.</p><div class="mt-rg" role="group" aria-label="시·도">${list.map(x => x.go === false ? `<button type="button" disabled>${esc(x.short)}<small> 준비 중</small></button>` : `<button type="button" data-rg="${esc(x.id)}">${esc(x.short)}</button>`).join('')}</div>` + (miss ? ST().html('fail', { t: `${miss}곳의 위치를 불러오지 못했어요`, p: '나머지 지역은 바로 볼 수 있어요.' }) : '');
  }
  const API = { tabs, regionHtml, wrong, bldHtml, sameName, _mem: MEM, TABS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_MAPV5 = API;
})(typeof window !== 'undefined' ? window : globalThis);
