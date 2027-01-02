/* 집예보 지도 엔진 한 겹 — 지도 화면(map/)은 이 파일의 함수만 부르고, 카카오맵/Leaflet 차이는 여기서만 다룬다.
   고르는 순서 (assets/config.js 의 window.JDJ_SITE):
     1) MAP_ENGINE 이 'leaflet' 이 아니고 KAKAO_JS_KEY 가 있으면 → 카카오맵 JavaScript SDK (dapi.kakao.com, autoload=false)
        · 카카오 개발자 콘솔에서 같은 앱의 [플랫폼] Web 사이트 도메인 등록 + [카카오맵] 사용 설정이 되어 있어야 함
        · SDK 를 못 불러오면(키·도메인 오류, 네트워크) 조용히 2)로
     2) Leaflet(assets/leaflet, 사이트 안에 있는 1.9.4) + 배경 타일
        · VWORLD_KEY 가 있으면 브이월드 배경지도(국토교통부 공간정보 오픈플랫폼, 서비스 URL 로 제한된 공개 키)
        · 없으면 OpenStreetMap 공식 타일 — 정식 오픈 전 미리 보기용(공식 타일은 대량·상업 서비스용이 아님)
   배경지도 교체 준비(대표 2027-01-02 13:59) — 기본은 지금 그대로(카카오). 대표 운영자만 주소 끝 ?bg=v 로 브이월드 배경지도를 미리 봄.
     운영자인지는 서버가 로그인 세션으로 확인(bIsAdmin) — 화면에 적힌 표시나 기기 저장소 값으로는 켜지지 않음. 로그인하지 않은 사람은 ?bg=v 를 붙여도 아무 요청도 나가지 않음.
     주소에 bg=v 가 있는 동안만 켜짐(탭에 기억하지 않음). 로그아웃하거나 주소에서 빼면 바로 꺼짐(ChatGPT engine #632).
     키는 저장소에 적지 않고 구글 서버 action=vwKey 로 받아 이 탭 메모리에서만 써요(assets/asst-parcel.js 와 같은 길). 등록한 주소에서만 통하는 키라 다른 주소·해외에서는 안 될 수 있어요.
     그리기 전에 타일 한 장을 먼저 받아 보고, 안 되면 지금 지도로 돌아가 이유를 알려 줘요 — 빈 지도를 보여 주지 않게.
   타일·SDK 는 다른 주소(외부)라 sw.js 가 캐시하지 않는다.
   window.JDJ_MAPE.create(el, {lat, lng, zoom}) → Promise<지도>
     지도 = { kind, zoom(), bounds() {w,s,e,n}, center() {lat,lng}, project(lat,lng) {x,y}, size() {w,h},
              setView(lat,lng,zoom), zoomBy(d, lat, lng), panBy(dx,dy), onIdle(fn), onTap(fn), onMoveStart(fn),
              add(lat,lng,el,z) → {el, move(lat,lng), remove()}, relayout(),
              shape(kind 'line'|'area', pts, st, onTap) → {remove()} }   // pts: 선 [[위도,경도],…] / 면 [[[위도,경도],…],…](고리 여러 개)
                                                                          // st: {color, weight, dash(true=점선), fill, fillOpacity, opacity}. 말풍선 아래에 그려짐
     줌 숫자는 두 엔진 모두 Leaflet 기준(카카오 레벨 = 20 − 줌)으로 맞춘다. */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const CFG = root.JDJ_SITE || {};
  const LEAF = JB.SITE + 'assets/leaflet/';
  const KZ = lv => 20 - lv, ZK = z => Math.max(1, Math.min(14, Math.round(20 - z)));
  function script(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
  }
  function css(href) { if (document.querySelector('link[href="' + href + '"]')) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
  /** 어떤 엔진·타일을 쓸지(화면에 표시·테스트용) */
  function plan(cfg) {
    cfg = cfg || CFG;
    const kakao = String(cfg.KAKAO_JS_KEY || '').trim(), vw = String(cfg.VWORLD_KEY || '').trim();
    if (kakao && cfg.MAP_ENGINE !== 'leaflet') return { kind: 'kakao' };
    return { kind: 'leaflet', tiles: vw ? 'vworld' : 'osm' };
  }
  const TILES = {
    vworld: k => ({ url: 'https://api.vworld.kr/req/wmts/1.0.0/' + encodeURIComponent(k) + '/Base/{z}/{y}/{x}.png', o: { minZoom: 6, maxZoom: 19,
      attribution: '배경지도 <a href="https://www.vworld.kr" target="_blank" rel="noopener">브이월드(국토교통부)</a>' } }),
    osm: () => ({ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', o: { maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자' } })
  };

  /* ---------- 배경지도 미리 보기(?bg=v — 대표 운영자만) ---------- */
  /** 지금 주소에 bg=v 가 있나. 기억하지 않음 */
  const bgWant = search => /[?&]bg=v(?:&|$)/.test(String(search || ''));
  /** 이 기기의 로그인 세션(assets/auth.js 가 저장한 것과 같은 규칙) → 토큰 | '' */
  function sess() {
    try { const j = JSON.parse(root.localStorage.getItem('jdj_auth') || 'null'); return j && /^[0-9a-f]{64}$/.test(String(j.s || '')) && !(j.exp && j.exp < new Date().toISOString().slice(0, 10)) ? String(j.s) : ''; } catch (e) { return ''; }
  }
  const api = () => (root.JDJ_AGENTS && root.JDJ_AGENTS.api) || CFG.API || '';
  /** 서버가 이 세션을 대표 운영자로 확인했나(dpConfig 의 admin = 서버 bIsAdmin). 세션이 없으면 묻지 않음. 못 물으면 아님 */
  function isOwner(s) {
    if (!s || !api()) return Promise.resolve(false);
    return later(fetch(api(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'dpConfig', s }) }).then(r => r.ok ? r.json() : null).then(j => !!j && j.ok === true && j.admin === true).catch(() => false), 10000).then(x => x === true);
  }
  /** 켜도 되는가 → 세션 토큰 | ''. 묻는 사이에 로그아웃했거나 주소가 바뀌었으면 끔 */
  async function bgAllowed() { const s = bgWant(location.search) ? sess() : ''; return s && await isOwner(s) && bgStill(s) ? s : ''; }
  const bgStill = s => !!s && sess() === s && bgWant(location.search);
  /** 켜진 동안 지켜봄: 로그아웃(이 탭·다른 탭)·주소에서 뺌·운영자 해제 → 그림 받기를 바로 멈추고 지금 지도로 다시 엶 */
  function bgGuard(el, s) {
    let done = false, at = Date.now(), asking = false;
    const off = () => { if (done) return; done = true; clearInterval(t); bgClean(el); const n = document.getElementById('jmBg'); if (n) n.remove(); const u = new URL(location.href); u.searchParams.delete('bg'); location.replace(u); };
    const look = () => { if (done) return; if (!bgStill(s)) return off(); if (!asking && Date.now() - at > 300000) { asking = true; isOwner(s).then(ok => { asking = false; at = Date.now(); if (!ok) off(); }); } };
    const t = setInterval(look, 1000); ['storage', 'pageshow', 'popstate', 'hashchange', 'focus'].forEach(k => root.addEventListener(k, look)); document.addEventListener('visibilitychange', look);
  }
  const later = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  function vwKey() {
    if (!api()) return Promise.resolve(null);
    return later(fetch(api() + '?action=vwKey').then(r => r.ok ? r.json() : null).then(j => j && j.ok && /^[0-9A-F-]{20,60}$/i.test(String(j.key || '')) ? String(j.key) : null).catch(() => null), 10000);
  }
  /** 타일 한 장이 실제로 그림으로 오는지(서울 시청 근처, 확대 12) */
  function probe(url) {
    return later(new Promise(ok => { const i = new Image(); i.onload = () => ok(i.naturalWidth >= 128); i.onerror = () => ok(false); i.src = url.replace('{z}', 12).replace('{y}', 1586).replace('{x}', 3492); }), 8000).then(x => x === true);
  }
  function bgNote(t) {
    let n = document.getElementById('jmBg'); if (!n) { n = document.createElement('div'); n.id = 'jmBg'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(66px + env(safe-area-inset-bottom));z-index:70;max-width:calc(100vw - 24px);padding:6px 12px;border-radius:10px;background:#192D32;color:#fff;font-size:12.5px;line-height:1.4;pointer-events:none'; document.body.appendChild(n); }
    n.textContent = t;
  }
  function bgClean(el) {
    try { if (el.__jmLeaf) el.__jmLeaf.remove(); } catch (e) {} el.__jmLeaf = null;
    el.innerHTML = ''; try { delete el._leaflet_id; } catch (e) {} if (el.classList) [...el.classList].filter(c => /^leaflet-/.test(c)).forEach(c => el.classList.remove(c)); if (el.style) el.style.position = '';
  }
  /** 미리 보기의 모든 기다림은 step 을 지남 — 기다리는 사이 로그아웃·계정 바뀜·주소에서 빠짐이면 그 자리에서 멈춤(ChatGPT #1085: 지도 파일을 기다리는 사이가 빠져 있었음).
      그림 주소를 만드는 곳(leaflet 의 live)에서도 다시 봐서, 권한이 없으면 브이월드 주소가 아예 만들어지지 않음 */
  async function preview(el, v, s) {
    const GONE = {}, live = () => bgStill(s), step = async p => { const x = await p; if (!live()) throw GONE; return x; };
    try {
      const key = await step(vwKey()); if (!key) return { why: '지도 키를 받지 못했어요' };
      if (!await step(probe(TILES.vworld(key).url))) return { why: '지도 그림을 받지 못했어요' };
      try { await step(leafletLib()); const map = await step(leaflet(el, v, 'vworld', key, live)); bgGuard(el, s); return { map }; }
      catch (e) { bgClean(el); if (e === GONE) throw e; return live() ? { why: '지도를 그리지 못했어요' } : {}; }      // 지도 파일을 못 받거나 그리다 멈추면 반쯤 그린 것을 걷어 냄
    } catch (e) { const n = document.getElementById('jmBg'); if (n) n.remove(); return {}; }
  }

  /* ---------- Leaflet ---------- */
  const leafletLib = async () => { if (!root.L) { css(LEAF + 'leaflet.css'); await script(LEAF + 'leaflet.js'); } };
  async function leaflet(el, v, tiles, key, live) {
    await leafletLib(); if (live && !live()) throw new Error('권한 없음');
    const L = root.L;
    const map = L.map(el, { zoomControl: false, minZoom: 6, maxZoom: 19, tap: false, preferCanvas: true, zoomSnap: 1, wheelPxPerZoomLevel: 120,
      maxBounds: [[32.5, 123.5], [39.2, 132.2]], maxBoundsViscosity: 0.8 }); if (key) el.__jmLeaf = map; map.setView([v.lat, v.lng], v.zoom);
    const t = tiles === 'vworld' ? TILES.vworld(key || CFG.VWORLD_KEY) : TILES.osm();
    const layer = L.tileLayer(t.url, Object.assign({ updateWhenIdle: true, keepBuffer: 2, crossOrigin: false }, t.o));
    if (live) { const url = layer.getTileUrl; layer.getTileUrl = function (c) { return live() ? url.call(this, c) : L.Util.emptyImageUrl; }; }
    layer.addTo(map);
    if (key) {                      // 미리 보기: 다른 지도로 몰래 바꾸지 않고 몇 장을 못 받았는지 그대로 보여 줌(비교하려고 여는 화면)
      let ok = 0, no = 0; const say = () => live() && bgNote('배경지도 시험 중 · 브이월드(국토교통부) · 받은 그림 ' + ok + '장' + (no ? ' · 못 받음 ' + no + '장' : ''));
      layer.on('tileload', () => { ok++; say(); }); layer.on('tileerror', () => { no++; say(); }); say();
    } else if (tiles === 'vworld') {       // 브이월드 키가 이 주소에서 안 되면(도메인 미등록 등) 공식 OSM 으로 한 번만 바꾼다
      let bad = 0; layer.on('tileerror', () => { if (++bad === 6) { map.removeLayer(layer); const o = TILES.osm(); L.tileLayer(o.url, o.o).addTo(map); } });
    }
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    const pane = map.getPane('markerPane');
    return {
      kind: 'leaflet', tiles,
      zoom: () => map.getZoom(),
      bounds: () => { const b = map.getBounds(); return { w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() }; },
      center: () => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
      project: (lat, lng) => { const p = map.latLngToContainerPoint([lat, lng]); return { x: p.x, y: p.y }; },
      size: () => { const s = map.getSize(); return { w: s.x, h: s.y }; },
      setView: (lat, lng, z) => map.setView([lat, lng], z == null ? map.getZoom() : z, { animate: true }),
      zoomBy: (d, lat, lng) => lat != null ? map.setView([lat, lng], map.getZoom() + d) : map.setZoom(map.getZoom() + d),
      panBy: (dx, dy) => map.panBy([dx, dy]),
      onIdle: fn => map.on('moveend', fn),
      onMoveStart: fn => map.on('movestart', fn),
      onTap: fn => map.on('click', e => { const t = e.originalEvent && e.originalEvent.target; if (t && t.closest && t.closest('.jm-pin')) return; fn(e && e.latlng ? { lat: e.latlng.lat, lng: e.latlng.lng } : null); }),   // 누른 자리(개별 필지 찾기 — 대표 12/26 05:28)
      add(lat, lng, node, z) {
        const m = L.marker([lat, lng], { icon: L.divIcon({ html: node, className: 'jm-pin', iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: false, interactive: false, zIndexOffset: z || 0 }).addTo(map);
        return { el: node, move: (a, b) => m.setLatLng([a, b]), remove: () => map.removeLayer(m) };
      },
      relayout: () => map.invalidateSize(),
      shape(kind, pts, st, onTap) {
        st = st || {};
        const o = { color: st.color || '#6D4AFF', weight: st.weight || 3, opacity: st.opacity == null ? 0.9 : st.opacity, dashArray: st.dash ? '8 7' : null,
          lineCap: 'round', interactive: !!onTap, bubblingMouseEvents: false };
        const g = kind === 'area' ? L.polygon(pts, Object.assign(o, { fill: true, fillColor: st.fill || o.color, fillOpacity: st.fillOpacity == null ? 0.12 : st.fillOpacity }))
          : L.polyline(pts, o);
        if (onTap) g.on('click', () => onTap());   // bubblingMouseEvents:false → 지도 빈 곳 누름(카드 닫기)으로 번지지 않음
        g.addTo(map);
        return { remove: () => map.removeLayer(g) };
      },
      _pane: pane
    };
  }

  /* ---------- 카카오맵 ---------- */
  let kakaoShapeTap = 0;
  async function kakao(el, v) {
    const key = String(CFG.KAKAO_JS_KEY || '').trim();
    if (!(root.kakao && root.kakao.maps && root.kakao.maps.Map)) {
      await script('https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey=' + encodeURIComponent(key));   // services = 주소 찾기(지도 빈 곳 채우기 assets/map-live.js)
      /* 카카오 본체(kakao.js)가 막히거나 늦으면 load() 가 영영 안 불려 '지도를 준비하고 있어요…'에서 멈췄음(2026-12-20 운영 점검에서 발견)
         → 15초 안에 안 되면 실패로 보고 아래 기본 지도(Leaflet)로 바꿔 그림 */
      await new Promise((ok, no) => { if (!(root.kakao && root.kakao.maps)) return no(new Error('kakao')); const t = setTimeout(() => no(new Error('kakao timeout')), 15000); root.kakao.maps.load(() => { clearTimeout(t); ok(); }); });
    }
    const K = root.kakao.maps, ev = K.event;
    const map = new K.Map(el, { center: new K.LatLng(v.lat, v.lng), level: ZK(v.zoom) });
    map.setMinLevel(1); map.setMaxLevel(13);
    const pr = () => map.getProjection();
    return {
      kind: 'kakao',
      zoom: () => KZ(map.getLevel()),
      bounds: () => { const b = map.getBounds(), sw = b.getSouthWest(), ne = b.getNorthEast(); return { w: sw.getLng(), s: sw.getLat(), e: ne.getLng(), n: ne.getLat() }; },
      center: () => { const c = map.getCenter(); return { lat: c.getLat(), lng: c.getLng() }; },
      project: (lat, lng) => { const p = pr().containerPointFromCoords(new K.LatLng(lat, lng)); return { x: p.x, y: p.y }; },
      size: () => ({ w: el.clientWidth, h: el.clientHeight }),
      setView: (lat, lng, z) => { if (z != null) map.setLevel(ZK(z)); map.panTo(new K.LatLng(lat, lng)); },
      zoomBy: (d, lat, lng) => { map.setLevel(Math.max(1, Math.min(13, map.getLevel() - d)), lat != null ? { anchor: new K.LatLng(lat, lng) } : undefined); },
      panBy: (dx, dy) => map.panBy(dx, dy),
      onIdle: fn => ev.addListener(map, 'idle', fn),
      onMoveStart: fn => { ev.addListener(map, 'dragstart', fn); ev.addListener(map, 'zoom_start', fn); },
      onTap: fn => ev.addListener(map, 'click', me => { if (Date.now() - kakaoShapeTap < 400) return; const ll = me && me.latLng; fn(ll ? { lat: ll.getLat(), lng: ll.getLng() } : null); }),   // 선·면을 누른 같은 누름은 지도 빈 곳 누름으로 치지 않음
      add(lat, lng, node, z) {
        const o = new K.CustomOverlay({ position: new K.LatLng(lat, lng), content: node, xAnchor: 0, yAnchor: 0, zIndex: 10 + (z || 0) / 100, clickable: true });
        o.setMap(map);
        return { el: node, move: (a, b) => o.setPosition(new K.LatLng(a, b)), remove: () => o.setMap(null) };
      },
      relayout: () => map.relayout(),
      shape(kind, pts, st, onTap) {
        st = st || {};
        const ll = a => a.map(p => new K.LatLng(p[0], p[1]));
        const o = { strokeWeight: st.weight || 3, strokeColor: st.color || '#6D4AFF', strokeOpacity: st.opacity == null ? 0.9 : st.opacity, strokeStyle: st.dash ? 'shortdash' : 'solid', zIndex: 1 };
        const g = kind === 'area' ? new K.Polygon(Object.assign(o, { path: pts.map(ll), fillColor: st.fill || o.strokeColor, fillOpacity: st.fillOpacity == null ? 0.12 : st.fillOpacity }))
          : new K.Polyline(Object.assign(o, { path: ll(pts) }));
        g.setMap(map);
        if (onTap) ev.addListener(g, 'click', () => { kakaoShapeTap = Date.now(); onTap(); });
        return { remove: () => g.setMap(null) };
      }
    };
  }

  async function create(el, v) {
    const s = typeof location !== 'undefined' ? await bgAllowed() : '';
    if (s) {
      const t = await preview(el, v, s); if (t.map) return t.map;
      if (t.why) bgNote('배경지도 시험: 브이월드 ' + t.why + '. 지금 지도로 보여 드려요.');
    }
    const p = plan();
    if (p.kind === 'kakao') {
      try { return await kakao(el, v); } catch (e) { el.innerHTML = ''; }
      return leaflet(el, v, String(CFG.VWORLD_KEY || '').trim() ? 'vworld' : 'osm');
    }
    return leaflet(el, v, p.tiles);
  }
  const API = { create, plan, TILES, KZ, ZK, bgWant };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPE = API;
})(typeof window !== 'undefined' ? window : globalThis);
