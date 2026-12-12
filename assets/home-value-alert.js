/* 내 집 가치 변화 알림(대표 2026-12-12 07:29 승인 아이디어 ④) — 등록한 내 집에만, 사실만 알림('오를 거예요·기회' 같은 말 없음)
   무엇을 알리나
     ① 같은 단지·같은 평형 새 실거래·신고가·큰 하락·전세가율 변화 — 관심 단지 알림과 같은 계산(assets/alerts-core.js placeEvents, today/g·brief 공개 자료)
     ② 공시가격이 바뀐 해 — 이 기기에 지난번 본 공시가격(해·중간값)을 기억해 두었다가, 새 해 자료가 오면 '작년 a → 올해 b(±x%)'
     ③ 근처 교통 사업 단계 변화 — 공개 devmap.json(공식 발표·고시만)에서 내 집 2km 안 노선, 같은 시·군·구 환승센터·개발사업의 단계가 지난번과 달라졌을 때
   처음 볼 때는 '바뀜'이 아니라 지금 상태만 기억(알림 폭탄 방지). 기억은 이 기기(localStorage jdj_hva_seen)에만 — 단지 열쇠·해·값·단계 글자뿐, 서버로 보내지 않음.
   가입하면(2차) 같은 알림을 메일·휴대폰으로 — 지금은 화면 안에서만.
   window.JDJ_HVA / node require — 시험 tools/idea-home-value-test.js */
(function (root) {
  'use strict';
  const SK = 'jdj_hva_seen', NEAR_M = 2000;
  const TR_KIND = { high: '신고가', drop: '큰 하락', trade: '새 실거래', jeonse: '전세가율' };
  const pidOf = h => [h.code, h.dong, h.jibun || '', h.apt, h.band].join('|');
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const dist = (a, b) => { const r = Math.PI / 180, dx = (b[0] - a[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), dy = (b[1] - a[1]) * r; return 6371000 * Math.sqrt(dx * dx + dy * dy); };
  /* 내 집 가까운 교통·개발 사업(공식 자료만): 노선은 정거장 선이 2km 안, 그 밖 사업은 같은 시·군·구(환승센터·개발사업·업무 복합 등 — 정비구역·공공주택지구는 뺌) */
  function nearItems(h, xy, dm) {
    const items = (dm && Array.isArray(dm.items)) ? dm.items : [];
    return items.filter(it => {
      if (!it || !it.id || !it.name) return false;
      if (it.type === 'line') return !!(xy && Array.isArray(it.path) && it.path.some(p => Array.isArray(p) && dist(xy, p) <= NEAR_M));
      return Array.isArray(it.sgg) && it.sgg.indexOf(h.code) >= 0 && ['환승센터', '개발사업', '업무 복합', '업무·전시 복합'].indexOf(it.kind) >= 0;
    }).slice(0, 8);
  }
  /** compute(o) — o = { homes:[내 집], AC: alerts-core, data: { g:{구:today/g}, s:{구:brief}, gs:{pid:{y,v,d}}, xy:{pid:[경도,위도]}, dm: devmap.json }, seen } → { events, near, seen } */
  function compute(o) {
    o = o || {}; const D = o.data || {}, prev = (o.seen && typeof o.seen === 'object') ? o.seen : {}, AC = o.AC;
    const seen = { gs: Object.assign({}, prev.gs || {}), dm: Object.assign({}, prev.dm || {}) }, events = [], near = [];
    (o.homes || []).slice(0, 5).forEach(h => {
      const pid = pidOf(h), name = `${h.apt} ${h.band}`;
      /* ① 거래·전세가율 — 관심 단지 알림과 같은 계산, 문장은 사실만(전세가율 뒤 '기회' 문장은 쓰지 않음) */
      if (AC && AC.placeEvents) {
        let ev = []; try { ev = AC.placeEvents(h, (D.g || {})[h.code], (D.s || {})[h.code]) || []; } catch (e) { ev = []; }
        ev.forEach(e => events.push({ k: e.k, kind: TR_KIND[e.k] || '거래', pid, name, t: e.t, s: e.k === 'jeonse' ? '전세가율은 집값(매매가) 대비 전세 보증금 비율이에요. 같은 단지·같은 평형의 최근 거래로 계산했어요.' : e.s, src: '국토교통부 실거래 공개 자료', id: 'tr|' + e.key }));
      }
      /* ② 공시가격 — 지난번 본 해보다 새 해 값이 오면 */
      const g = (D.gs || {})[pid];
      if (g && g.y && g.v > 0) {
        const p = seen.gs[pid];
        if (p && p.y && +g.y > +p.y && p.v > 0 && g.v !== p.v) {
          const pct = Math.round((g.v / p.v - 1) * 1000) / 10;
          events.push({ k: 'gongsi', kind: '공시가격', pid, name, id: `gs|${pid}|${g.y}`, src: '국토교통부 주택 공시가격(부동산 공시가격 알리미)',
            t: `올해 공시가격이 ${pct >= 0 ? '올랐어요' : '내려갔어요'}: ${won(p.v)} → ${won(g.v)} (${pct >= 0 ? '+' : ''}${pct}%)`,
            s: `${g.y}년 1월 1일 기준 같은 평형 호별 공시가격 중간값이에요. 공시가격은 재산세·종부세 계산 기준이고 시세와는 달라요. 우리 집 호수의 정확한 값은 부동산 공시가격 알리미에서 확인해 주세요.` });
        }
        if (!p || +g.y >= +p.y) seen.gs[pid] = { y: +g.y, v: g.v };
      }
      /* ③ 근처 교통·개발 사업 단계 */
      nearItems(h, (D.xy || {})[pid], D.dm).forEach(it => {
        const was = seen.dm[it.id];
        if (was && it.stage && was !== it.stage) events.push({ k: 'dev', kind: it.type === 'line' ? '교통' : '개발', pid, name, id: `dm|${it.id}|${it.stage}`, src: '정부·지자체 공식 발표·고시(집예보 개발·교통 지도)',
          t: `${it.name}: '${was}' → '${it.stage}' 단계로 바뀌었어요`, s: `${it.stage_at ? it.stage_at + ' 공식 자료 기준. ' : ''}예정 시기는 사업 진행에 따라 바뀔 수 있어요.` });
        if (it.stage) seen.dm[it.id] = it.stage;
        if (!near.some(x => x.id === it.id)) near.push({ id: it.id, name: it.name, stage: it.stage || '', line: it.type === 'line' });
      });
    });
    return { events, near, seen };
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** 화면 HTML(내 집이 없으면 등록 안내) */
  function html(R, o) {
    o = o || {}; const base = o.base || '';
    if (!o.homes || !o.homes.length) return `<p class="note" style="margin:0">내 집을 등록하면 같은 단지 새 거래, 공시가격이 바뀐 해, 근처 교통 사업 단계 변화를 여기서 알려 드려요. <a href="${esc(base)}mine/">내 집 등록하기 ›</a></p>`;
    let h = R.events.length ? `<ul class="hva">${R.events.slice(0, 12).map(e => `<li><span class="tg">${esc(e.kind)}</span><b>${esc(e.t)}</b><small>${esc(e.name)} · ${esc(e.s)}</small><small class="sr">출처: ${esc(e.src)}</small></li>`).join('')}</ul>`
      : '<p class="note" style="margin:0 0 6px">지금은 새로 바뀐 소식이 없어요. 새 거래·공시가격·교통 사업 단계가 바뀌면 여기에 보여 드려요.</p>';
    if (R.near.length) h += `<p class="note" style="margin:8px 0 0">근처 교통·개발 사업(공식 자료): ${R.near.slice(0, 5).map(x => `${esc(x.name)}(${esc(x.stage || '단계 확인 중')})`).join(' · ')}</p>`;
    else h += '<p class="note" style="margin:8px 0 0">근처 교통 사업: 자료 준비 중이거나 2km 안에 공식 발표된 사업이 없어요.</p>';
    return h + (o.join || '');
  }
  function load() { try { return JSON.parse(root.localStorage.getItem(SK) || '{}') || {}; } catch (e) { return {}; } }
  function save(seen) { try { root.localStorage.setItem(SK, JSON.stringify(seen)); } catch (e) {} }
  /** 화면에 붙이기 — 자료는 모두 공개 파일(DATA)만 받음. 실패한 자료는 그 칸만 빠짐 */
  async function mount(el, o) {
    if (!el) return null; o = o || {};
    const M = root.JDJ_MINE, AC = root.JDJ_ALERTS_CORE, GS = root.JDJ_GONGSI, DATA = o.data || '';
    let homes = []; try { homes = M ? M.parseStore(root.localStorage.getItem(M.STORE_KEY)) : []; } catch (e) { homes = []; }
    const join = root.JDJ_JOIN && homes.length ? root.JDJ_JOIN.html('value_alert', o.base) : '';
    if (!homes.length) { el.innerHTML = html({ events: [], near: [] }, { homes, base: o.base }); return null; }
    const J = {}, get = f => J[f] || (J[f] = fetch(DATA + f, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null));
    const codes = [...new Set(homes.map(h => h.code))], sds = [...new Set(homes.map(h => h.sd))];
    const [gl, sl, xl, dm, gsl] = await Promise.all([Promise.all(codes.map(c => get('today/g/' + c + '.json'))), Promise.all(codes.map(c => get('brief/' + c + '.json'))),
      Promise.all(sds.map(s => get(s + '_xy.json'))), get('devmap.json'),
      Promise.all(homes.map(h => GS && GS.get ? GS.get({ code: h.code, dong: h.dong, jibun: h.jibun, apt: h.apt, band: h.band, area: h.ar || 0 }).catch(() => null) : null))]);
    const data = { g: {}, s: {}, gs: {}, xy: {}, dm };
    codes.forEach((c, i) => { data.g[c] = gl[i]; data.s[c] = sl[i]; });
    homes.forEach((h, i) => { const X = xl[sds.indexOf(h.sd)]; const xy = X && X[[h.code, h.dong, h.jibun].join('|')]; if (Array.isArray(xy)) data.xy[pidOf(h)] = xy; const g = gsl[i]; if (g && g.v > 0) data.gs[pidOf(h)] = { y: g.y || +(String(g.d || '').slice(0, 4)) || null, v: g.v }; });
    const R = compute({ homes, AC, data, seen: load() });
    save(R.seen);
    el.innerHTML = html(R, { homes, base: o.base, join });
    try { if (root.jdjStat) root.jdjStat('feature_use', { feature: 'home_value', n: Math.min(R.events.length, 10) }); } catch (e) {}
    return R;
  }
  const API = { SK, NEAR_M, pidOf, nearItems, compute, html, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_HVA = API;
})(typeof window !== 'undefined' ? window : globalThis);
