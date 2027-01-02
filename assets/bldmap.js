/* 상가·건물·땅 실거래 지도 — map/index.html 이 주소 ?k=bld(상가·건물) · ?k=land(땅)일 때 JDJ_BMAP.start() 로 화면을 넘겨받는다.
   지도 엔진은 assets/map-engine.js(카카오맵, 안 되면 Leaflet), 계산은 assets/bldmap-core.js(JDJ_BMAPC).
   자료: data/bmap/index.json · bmap/{구}.json(엔진 scripts/bldmap.py — 최근 5년, 지번 없음), assets/map-geo.json(구 가운데), assets/dong/{시·도}.json(동 가운데)
   위치: 지번은 받지도 보여 주지도 않음. 거래는 '동네 위치'(동 가운데 둘레)에 모아 두고 "정확한 위치가 아니라 동네 위치예요"라고 적음.
         통건물 중 공개 건축물대장과 한 건물만 맞은 거래만 그 추정 위치(약 100m, 점선)에. 땅은 읍·면·동 묶음 숫자만.
   단계: 확대 11 이하 = 시·군·구 묶음, 12~14 = 동 묶음, 15 이상 = 거래 하나씩(동네 둘레).
   휴대폰: 지도 + 아래 목록 시트(접힘·반·크게). PC(900px 이상): 왼쪽 목록·카드 + 오른쪽 지도.
   머리줄 '아파트 | 상가·건물 | 땅' 전환(#kseg)은 두 모드 모두 이 파일이 꾸밈(땅은 LAND_ENABLED 또는 미리 보기일 때만). */
(function () {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const DATA = JB.DATA + 'data/', SITE = JB.SITE;
  const CFG = window.JDJ_SITE || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const J = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  if (/[?&]preview=land(&|$)/.test(location.search)) { try { localStorage.setItem('jdj_land_preview', '1'); } catch (e) {} }
  if (/[?&]preview=off(&|$)/.test(location.search)) { try { localStorage.removeItem('jdj_land_preview'); } catch (e) {} }
  const landOn = () => CFG.LAND_ENABLED === true || lsGet('jdj_land_preview') === '1';

  /* ---------- 머리줄 전환 ---------- */
  function kseg() {
    const el = $('kseg'); if (!el) return;
    const k = (window.JDJ_BMAPC ? window.JDJ_BMAPC.routeQuery(location.search) : new URLSearchParams(location.search)).get('k') || '';
    if (landOn() && !el.querySelector('[data-k="land"]')) el.insertAdjacentHTML('beforeend', '<a href="./?k=land" data-k="land" data-track="map_kind_land">땅</a>');
    el.querySelectorAll('a').forEach(a => { const on = (a.dataset.k || '') === (k === 'bld' || k === 'land' ? k : ''); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kseg); else kseg();

  const BC = window.JDJ_BMAPC;
  if (!BC) return;
  const T = BC.TYPES;

  const CSS = `
.bm-rc{list-style:none;margin:6px 0 10px;padding:0;font-size:14px;line-height:1.55}.bm-rc li{padding:3px 0}.bm-rc small{display:block;color:#6B7684;font-size:12.5px}
.bm-per{margin:8px 0 0;font-size:13px;color:#4E5968;line-height:1.5}.bm-per b{color:#191F28}
body.bm .mwrap{background:#EEF1F4}
.bm-top .bm-bar{gap:5px}
.bm-top .krow{margin-bottom:0}
@media(max-width:899px) and (max-height:700px){.bm-panel.peek .bm-hd{max-width:calc(50% - 26px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}   /* 작은 휴대폰: 접힌 목록 제목이 가운데 [내 비서] 단추 밑으로 들어가지 않게 */
@media(max-width:899px){body:not(.mf-open) .bm-top #bmR1{display:none}.bm-top{gap:4px;padding-top:5px;padding-bottom:5px}.bm-top .bm-r{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.bm-top .bm-r::-webkit-scrollbar{display:none}.bm-top .bm-hint{display:none}}
.bm-top .row1{max-width:none}
.bm-top .bm-r{display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:860px;width:100%;margin:0 auto}
.bm-top .seg button{padding:0 12px}
.bm-top .chip.ty{display:inline-flex;align-items:center;gap:6px}
.bm-top .chip.ty i{width:10px;height:10px;border-radius:50%;flex:none}
.bm-top .chip.ty.on{background:#fff;color:var(--text);border-width:2px}
.bm-top .chip.ty.c.on{border-color:${T.c.color}}.bm-top .chip.ty.g.on{border-color:${T.g.color}}
.bm-top .chip.ty:not(.on) i{opacity:.35}
.bm-top .fil{flex:1 1 100%}
.bm-top .bm-hint{font-size:12.5px;color:var(--sub2);white-space:nowrap}
@media(max-width:420px){.bm-top .seg button{padding:0 10px;font-size:14px}}
/* 말풍선 */
.jm-b.bg{transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:62px;min-height:44px;padding:4px 10px;border-radius:14px;background:#33404F;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);line-height:1.25;border:2px solid #fff}
.jm-b.bg b{font-size:12.5px;font-weight:800}.jm-b.bg span{font-size:13.5px;font-weight:800}.jm-b.bg small{font-size:11px;opacity:.92}
.jm-b.bd{transform:translate(-50%,-50%);display:flex;align-items:center;gap:5px;min-height:34px;padding:3px 10px 3px 4px;border-radius:999px;background:#fff;border:2px solid #33404F;box-shadow:0 2px 7px rgba(0,0,0,.2);font-size:12.5px;font-weight:700;color:var(--text)}
.jm-b.bd i{font-style:normal;min-width:24px;height:24px;line-height:24px;border-radius:999px;text-align:center;color:#fff;font-size:12px;font-weight:800;padding:0 6px;background:#33404F}
.jm-b.bd small{font-size:11.5px;color:var(--sub2);font-weight:700}
.jm-b.bd.c{border-color:${T.c.color}}.jm-b.bd.c i{background:${T.c.color}}
.jm-b.bd.g{border-color:${T.g.color}}.jm-b.bd.g i{background:${T.g.color}}
.jm-b.bd.l{border-color:${T.l.color}}.jm-b.bd.l i{background:${T.l.color}}
.jm-b.bd.sel,.jm-b.bg.sel{background:var(--brand,#087F60)!important;border-color:var(--brand-strong,#096F55)!important;color:#fff!important;outline:3px solid rgba(8,127,96,.35);outline-offset:1px}
.jm-b.bd.sel small{color:rgba(255,255,255,.92)}
.jm-b.dl{transform:translate(-50%,calc(-100% - 6px));display:flex;flex-direction:column;align-items:center;min-width:46px;padding:0 0 2px;border-radius:7px;color:#fff;box-shadow:0 1px 5px rgba(0,0,0,.25);line-height:1.2;border:1.5px solid #fff;overflow:visible}
.jm-b.dl em{font-style:normal;font-size:10.5px;font-weight:800;background:#fff;color:var(--bc);border-radius:5px 5px 0 0;width:100%;text-align:center;padding:1px 4px;box-sizing:border-box}
.jm-b.dl b{font-size:13px;font-weight:900;padding:1px 6px 0}.jm-b.dl small{font-size:10.5px;font-weight:700;opacity:.92}
.jm-b.dl::after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-5px;border:5px solid transparent;border-bottom:0;border-top:6px solid var(--bc)}
.jm-b.dl.c{background:${T.c.color};--bc:${T.c.color}}.jm-b.dl.g{background:${T.g.color};--bc:${T.g.color}}
.jm-b.dl.est{background:#fff;color:var(--brand-strong,#096F55);border:2px dashed var(--brand,#087F60)}.jm-b.dl.est em{background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55)}
.jm-b.dl.sel{background:var(--brand,#087F60)!important;border-color:var(--brand-strong,#096F55)!important;border-style:solid!important;color:#fff!important;--bc:var(--brand-strong,#096F55);outline:3px solid rgba(8,127,96,.35);outline-offset:1px;z-index:5}.jm-b.dl.sel em{background:rgba(255,255,255,.16);color:#fff}
.bm-go{font:inherit;font-size:13px;font-weight:800;color:var(--brand-strong,#096F55);background:var(--brand-soft,#E5F5EF);border:1px solid var(--brand-line,#B8DDD0);border-radius:10px;min-height:44px;padding:6px 12px;margin:6px 0 2px;cursor:pointer;text-align:left;word-break:keep-all}
.jm-b.dn{transform:translate(-50%,-50%);padding:2px 9px;border-radius:999px;background:rgba(255,255,255,.94);border:1px dashed #8B95A1;color:var(--sub);font-size:11.5px;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.12);min-height:26px;display:flex;align-items:center}
/* 목록·카드 칸 */
.bm-panel{position:absolute;left:0;right:0;bottom:0;z-index:34;background:#fff;border-radius:18px 18px 0 0;box-shadow:0 -4px 16px rgba(25,45,50,.14);display:flex;flex-direction:column;overscroll-behavior:contain;transition:height .18s}
.bm-panel .grab{flex:none;display:block;width:100%;height:22px;border:0;background:none;cursor:pointer;position:relative}
.bm-panel .grab::before{content:'';position:absolute;left:50%;top:8px;width:40px;height:4px;margin-left:-20px;border-radius:2px;background:#D1D6DB}
.bm-hd-w{display:flex;align-items:center;gap:6px;padding:0 12px 0 0}
.bm-hd{flex:1;min-width:0;padding:0 8px 8px 14px;cursor:pointer}
.bm-hd b{display:block;font-size:16px;font-weight:900;letter-spacing:-.3px;line-height:1.35}
.bm-hd small{display:block;font-size:12.5px;color:var(--sub2);line-height:1.45;margin-top:1px}
.bm-col{display:none}
.bm-body{flex:1;min-height:0;overflow:auto;padding:0 12px 14px;-webkit-overflow-scrolling:touch}
.bm-sort{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 6px}
.bm-sort button{font:inherit;font-size:13px;font-weight:700;min-height:44px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:#fff;color:var(--sub2);cursor:pointer}
.bm-sort button[aria-pressed="true"]{border-color:var(--brand);background:var(--brand-soft);color:var(--brand-strong)}
.bm-list{list-style:none;margin:0;padding:0}
.bm-list button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center;width:100%;min-height:56px;padding:8px 8px;border:0;border-bottom:1px solid var(--line2);background:none;text-align:left;font:inherit;color:var(--text);cursor:pointer;border-radius:10px}
.bm-list button:hover,.bm-list button:focus-visible{background:var(--gray2)}
.bm-list .nm b{display:block;font-size:15px;font-weight:800;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bm-list .nm small{display:block;font-size:12.5px;color:var(--sub2);line-height:1.4}
.bm-list .v{font-size:15px;font-weight:900;color:var(--text);white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
.bm-list .v small{display:block;font-size:12px;font-weight:700;color:var(--sub2)}
.bm-dots{display:inline-flex;gap:3px;margin-right:5px;vertical-align:1px}.bm-dots i{width:8px;height:8px;border-radius:50%;display:inline-block}
.bm-empty{padding:22px 10px;text-align:center;font-size:14.5px;color:var(--sub);line-height:1.6}
.bm-card h2{margin:2px 0 0;font-size:19px;font-weight:900;letter-spacing:-.4px;line-height:1.35}
.bm-card .sub{margin:2px 0 0;font-size:13.5px;color:var(--sub2)}
.bm-back{border:0;background:none;font:inherit;font-size:14px;font-weight:700;color:var(--brand-strong);min-height:44px;padding:0 4px;cursor:pointer}
.bm-loc{margin:8px 0 0;padding:8px 11px;border-radius:10px;background:#FFF6DB;border:1px solid #F1DFA6;color:#5C4500;font-size:13.5px;font-weight:600;line-height:1.55}
.bm-loc small{display:block;font-weight:500;font-size:12.5px;color:#6B5600}
.bm-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 0}
.bm-stats>div{border:1px solid var(--line2);border-radius:12px;padding:8px 10px}
.bm-stats .k{font-size:12.5px;color:var(--sub2);font-weight:700}
.bm-stats .v{font-size:17px;font-weight:900;margin-top:1px;white-space:nowrap;font-variant-numeric:tabular-nums}
.bm-stats .d{font-size:12px;color:var(--sub3);line-height:1.45;margin-top:1px}
.bm-trs{list-style:none;margin:12px 0 0;padding:0;border-top:1px solid var(--line2)}
.bm-trs li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 10px;padding:8px 2px;border-bottom:1px solid var(--line2)}
.bm-trs li.foc{background:#FFF1F1;border-radius:8px;padding-left:8px;padding-right:8px}
.bm-trs .a{font-size:14px;font-weight:700;line-height:1.45;min-width:0}
.bm-trs .a i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:0}
.bm-trs .a small{display:block;font-size:12.5px;font-weight:500;color:var(--sub2)}
.bm-trs .p{text-align:right;font-size:15px;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}
.bm-trs .p small{display:block;font-size:12px;font-weight:700;color:var(--sub2)}
.bm-tag{display:inline-block;font-size:11px;font-weight:800;border-radius:5px;padding:0 5px;margin-left:4px;line-height:18px;background:var(--gray);color:var(--sub);vertical-align:1px}
.bm-tag.est{background:#E8EEF7;color:${T.g.color}}
.bm-landlist{margin-top:12px}.bm-lh{margin:0 0 4px;font-size:15.5px;font-weight:900}.bm-lh small{display:block;font-size:12.5px;font-weight:700;color:var(--sub2)}
.bm-more{display:block;width:100%;margin:8px 0 0;min-height:44px;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;font-size:14px;font-weight:700;color:var(--sub);cursor:pointer}
.bm-acts{display:flex;flex-direction:column;gap:8px;margin:12px 0 0}
.bm-acts a,.bm-acts button{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:12px;font:inherit;font-size:15px;font-weight:800;text-decoration:none;cursor:pointer;padding:0 12px;text-align:center}
.bm-acts a{background:var(--brand);color:#fff;border:0}
.bm-acts a.ghost,.bm-acts button{background:#fff;color:var(--brand-strong);border:1.5px solid var(--brand)}
.bm-sc{margin:10px 0 0;border:1px solid var(--line2);border-radius:12px;padding:0 10px}
.bm-sc summary{min-height:44px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:14px;font-weight:800;cursor:pointer}
.bm-sc summary small{font-size:12px;font-weight:600;color:var(--sub2)}
.bm-sc svg{display:block;margin:4px 0 0}
.bm-src{margin:10px 0 0;font-size:12.5px;color:var(--sub3);line-height:1.6}
.bm-tbl{width:100%;border-collapse:collapse;margin:10px 0 0;font-size:13.5px}
.bm-tbl th,.bm-tbl td{padding:7px 4px;border-bottom:1px solid var(--line2);text-align:left}
.bm-tbl th{font-size:12.5px;color:var(--sub2);font-weight:700}.bm-tbl td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.bm-toast{position:absolute;left:50%;top:calc(var(--mt) + 54px);transform:translateX(-50%);z-index:60;background:rgba(25,45,50,.88);color:#fff;font-size:13.5px;font-weight:700;border-radius:999px;padding:8px 14px;pointer-events:none}
.legend .bm-lg{display:flex;flex-direction:column;gap:2px}
.legend .bm-lg span{display:flex;align-items:center;gap:6px;white-space:nowrap}
.legend i.bm-dot{width:11px;height:11px;border-radius:50%}
.legend i.bm-est{width:13px;height:11px;border-radius:4px;border:2px dashed ${T.g.color};background:#fff;box-sizing:border-box}
.legend .lgpill .lgdots i{width:7px;height:7px;border-radius:50%}
@media(min-width:1024px){body.bm .mwrap{margin-bottom:0}}
@media(min-width:900px){
  .bm-top{flex-direction:row;align-items:center;gap:6px;flex-wrap:wrap}
  .bm-top>.bm-bar{flex:1 1 100%;flex-direction:row;align-items:center;flex-wrap:nowrap;gap:8px}
  .bm-top>.bm-bar .srch{flex:0 1 300px;min-width:220px;max-width:320px;margin:0}
  .bm-top>.bm-bar .krow{order:0;flex:1 1 auto;min-width:0;margin:0}
  .bm-top .bm-r{width:auto;max-width:none;margin:0;flex:none;flex-wrap:nowrap;gap:4px}
  .bm-top .row1{margin:0;max-width:none;flex:1 1 auto;min-width:0;gap:6px;overflow:hidden}
  .bm-top .row1>.cr-box{flex:1 1 auto;min-width:0;overflow:hidden}
  .bm-top .row1>.cr-box>.cr-vp{overflow:hidden}
  .bm-top .row1>.cr-box>.cr-vp>.cr,.bm-top .fil{flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none;gap:5px}
  .bm-top .seg button{padding:0 9px;font-size:13px}
  .bm-top .chip{padding:0 9px;font-size:13px}
  .bm-top select.chip{padding-right:24px;background-position:right 8px center}
  .bm-top .bm-fs{flex:none;margin-left:auto}
  .bm-top .mtool-btn{padding:0 10px;font-size:13px}
  .bm-panel{top:var(--mt);right:auto;width:300px;border-radius:0;box-shadow:2px 0 10px rgba(25,45,50,.08);border-right:1px solid var(--line);height:auto!important}
  .bm-panel .grab{display:none}.bm-hd{cursor:default;padding-top:10px}
  .bm-col{display:inline-flex;flex:none;align-items:center;min-height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface-muted,#F1F5F3);color:var(--sub);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;white-space:nowrap}
  .bm-col:hover{border-color:var(--brand-line);background:var(--brand-soft);color:var(--brand-strong)}
  body.bm-col-on .bm-panel{display:none!important}
  body.bm-col-on:not(.map-fs) .mlist-open{display:inline-flex}
  body.bm-col-on:not(.map-fs) .mstat{left:104px}
}`;

  /* ---------- 상태 ---------- */
  const Q = BC.routeQuery(location.search);
  const BACK = window.JDJ_MAPJ ? window.JDJ_MAPJ.back(Q.get('bk')) : '';
  const S = Object.assign(BC.fromQuery(Q), { lv: '', sort: 'n' });
  if (S.k === 'land' && !landOn()) S.k = 'bld';
  let IDX = null, GEO = null, MAP = null, MOVED = false, MT = -1, VIEW = 'list', CARD = null, SHEET = 'peek';
  const FILES = {};            // 구 → {st:'wait'|'ok'|'err', doc, deals}
  const DONG = {};             // 시·도 2자리 → rows | 'wait' | null
  const PINS = new Map();
  const LAND = () => S.k === 'land';
  const sggName = g => ((IDX && IDX.sgg[g]) || {}).n || '';
  const sidoShort = g => String(((IDX && IDX.sgg[g]) || {}).sd || '').replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '').replace(/^(전라|경상|충청)(남|북)$/, (m, a, b) => a[0] + b) || '';
  const gCenter = g => { const c = GEO && GEO.sgg && GEO.sgg[g]; return Array.isArray(c) ? { lng: c[0], lat: c[1] } : null; };
  const levelOf = z => z <= 11 ? 'sgg' : (LAND() || z <= 14) ? 'dong' : 'deal';
  const unitMode = () => S.lb === 't' ? 'p' : S.lb;       // 카드 단가 칸: 총액 보기일 때는 3.3㎡당(대표 12/26 13:03)

  /* ---------- 지도 위 안내(ⓘ 칩 — 지도 화면 아파트 모드와 같은 모양) ---------- */
  const INFO_LOC = { c: '동 묶음이에요', l: '정확한 위치가 아니라 동네 위치예요',
    t: '정확한 위치가 아니라 동네 위치예요. 국토교통부는 통건물·땅 거래의 지번을 가려요. 그래서 어느 건물인지 모르는 거래는 동네(법정동) 가운데의 동 묶음 하나로 모았어요. 누르면 거래를 한 건씩 볼 수 있어요. 지도를 더 확대하면 지번이 공개된 구분상가는 그 지번 근처에 보여요(실제 건물과 수십 미터 어긋날 수 있어요). 통건물 중 공개 건축물대장과 딱 한 건물만 맞은 거래는 점선 테두리로 추정 위치(약 100m)에 놓았어요.' };
  const INFO_LAND = { c: '동네 묶음이에요', l: '땅은 거래 한 건씩이 아니라 동네 묶음으로 보여 드려요',
    t: '땅은 거래 한 건 한 건을 보여 드리지 않고, 읍·면·동마다 거래 수·지분거래 수·지목별 ㎡당 가격 범위(최근 3년, 거래가 5건보다 적으면 비움)만 보여 드려요. 정확한 위치가 아니라 동네 위치예요.' };
  let ST = null;
  function status(m) {
    const el = $('mstat'); if (!el) return;
    if (m && typeof m === 'object') { if (ST === m) return; ST = m; el.innerHTML = `<button type="button" class="mchip" aria-expanded="false" aria-controls="mpop" aria-label="${esc(m.c)} — 설명 보기"><span class="t">${esc(m.c)}</span><span class="i" aria-hidden="true">ⓘ</span></button>`; return; }
    ST = null; popClose(); el.innerHTML = m ? `<span class="mnote" role="status">${esc(m)}</span>` : '';
  }
  function popOpen() { if (!ST) return; const p = $('mpop'); p.innerHTML = `<b>${esc(ST.c)}</b>${esc(ST.t)}<button type="button" class="x" aria-label="설명 닫기">✕</button>`; p.hidden = false; const b = $('mstat').querySelector('.mchip'); if (b) b.setAttribute('aria-expanded', 'true'); }
  function popClose() { const p = $('mpop'); if (!p || p.hidden) return; p.hidden = true; const b = $('mstat') && $('mstat').querySelector('.mchip'); if (b) b.setAttribute('aria-expanded', 'false'); }
  let TT = 0;
  function toast(t) { let el = document.querySelector('.bm-toast'); if (!el) { el = document.createElement('div'); el.className = 'bm-toast'; el.setAttribute('role', 'status'); $('mwrap').appendChild(el); } el.textContent = t; el.hidden = false; clearTimeout(TT); TT = setTimeout(() => { el.hidden = true; }, 2200); }

  /* ---------- 화면 뼈대 ---------- */
  function shell() {
    const st = document.createElement('style'); st.id = 'bmCss'; st.textContent = CSS; document.head.appendChild(st);
    document.body.classList.remove('lay-split'); document.body.classList.add('bm', 'kx');   // kx: 종류 줄이 머리줄 '아파트 | 상가·건물' 전환을 대신함(아파트 지도와 같은 체계)
    const h1 = document.querySelector('.top h1.badge'); if (h1) h1.textContent = LAND() ? '땅 지도' : '상가·건물 지도';
    document.title = (LAND() ? '땅 실거래 지도' : '상가·건물 실거래 지도') + ' | ' + (CFG.SITE_NAME || '집예보');
    $('mwrap').innerHTML = `<div id="map" role="application" aria-label="${LAND() ? '땅 거래 지도' : '상가·건물 거래 지도'}"></div>
  <div class="mtop bm-top"><div class="mbar bm-bar"><div class="srch"><div class="box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
    <input id="q" type="search" enterkeyhint="search" placeholder="${LAND() ? '동·읍·면·지목으로 토지 찾기 (예: 장흥군 임야)' : '동·용도·종류로 찾기 (예: 논현동 근린생활)'}" autocomplete="off" aria-label="${LAND() ? '토지 찾기' : '상가·건물 찾기'}">
    <button type="button" class="clr" id="qClr" hidden aria-label="검색어 지우기">지우기</button></div><ul class="sres" id="sres" aria-live="polite"></ul></div>
    <button type="button" class="mfil" id="mFil" aria-expanded="false" aria-controls="bmR1 fil" data-track="map_filter_open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span id="mFilT">필터</span></button>
    <div class="krow" id="krow" role="group" aria-label="부동산 종류">${kindRow()}</div></div>${BACK ? `<div class="bm-r"><a class="bm-back" href="${esc(SITE + BACK)}">← 결과로 돌아가기</a></div>` : ''}<div class="bm-r" id="bmR1"></div><div class="row1"><div class="fil" id="fil" data-chiprow="필터 더보기"></div><div class="mtools bm-fs"><button type="button" class="mtool-btn" id="bmFullBtn" aria-pressed="false" aria-label="지도 전체보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>전체보기</span></button></div></div></div>
  <button type="button" class="mlist-open" id="bmOpen" aria-label="목록 펼치기">▶ 목록</button>
  <button type="button" class="map-fs-exit" id="bmFsExit" aria-label="전체보기 닫기">작게 보기</button>
  <div class="mside">
    <button type="button" class="fab" id="mapBig" aria-label="지도 크게 보기" title="지도 크게 보기" data-track="map_big"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
    <button type="button" class="fab" id="zin" aria-label="확대">+</button>
    <button type="button" class="fab" id="zout" aria-label="축소">−</button>
    <button type="button" class="fab" id="me" aria-label="내 위치로"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button>
  </div>
  <div class="legend" id="legend"></div>
  <div class="mstat" id="mstat"><span class="mnote">지도를 준비하고 있어요…</span></div>
  <div class="mpop" id="mpop" role="dialog" aria-label="지도 보는 법" hidden></div>
  <section class="bm-panel" id="bmPanel" aria-label="${LAND() ? '땅 거래 목록' : '상가·건물 거래 목록'}"><button type="button" class="grab" id="bmGrab" aria-label="목록 크게·작게 보기"></button><div class="bm-hd-w"><div class="bm-hd" id="bmHd"></div><button type="button" class="bm-col" id="bmCol" aria-label="목록 접기">◀ 접기</button></div><div class="bm-body" id="bmBody"></div></section>`;
    controls();
    legend();
    bindShell();
    bindSearch();
  }
  /* 종류 줄(아파트 지도와 같은 줄 — assets/map-kinds.js KINDS): 상가·건물·토지는 이 화면(거래 하나씩), 나머지는 같은 지도의 그 종류로 */
  function kindRow() {
    const K = window.JDJ_MAPK; if (!K) return '';
    return K.KINDS.map(k => { const on = (k.id === 'bld' && !LAND()) || (k.id === 'land' && LAND());
      const href = k.id === 'bld' ? './?k=bld' : k.id === 'land' ? './?k=land' : k.id === 'all' ? './' : './?kd=' + k.id;
      return `<a class="chip kc${on ? ' on' : ''}" href="${href}"${on ? ' aria-current="page"' : ''}${k.c ? ` style="--kc:${k.c}"` : ''} data-track="map_kind_${k.id}">${k.tag ? `<i class="ktag" aria-hidden="true">${esc(k.tag)}</i>` : ''}${esc(k.t)}</a>`; }).join('');
  }
  /* ---------- 찾기(assets/map-bld.js — 아파트 지도 검색창과 같은 규칙) ----------
     동·읍·면·시·군·구 이름, 용도(근린생활·업무·판매·숙박·공장·창고), 종류(구분상가·통건물·토지 지목). 번지·도로명 번호는 국토교통부가 가려 공개해서 동으로만 찾아요 */
  let BJDP = null, SQ = 0, SQT = 0;
  const bjd = () => BJDP || (BJDP = J(SITE + 'assets/bjd.json?v=1'));
  const kItems = (g, kind) => { const f = FILES[g]; if (!f || f.st !== 'ok') return []; const MB = window.JDJ_MAPB;
    return kind === 'land' ? MB.landItems(f.doc, g, dongRows(g), gCenter(g)) : MB.bldItems(f.doc, g, f.deals, dongRows(g), gCenter(g)); };
  async function search(tries) {
    const my = ++SQ, t = $('q').value.trim(), out = $('sres'), MB = window.JDJ_MAPB;
    $('qClr').hidden = !t;
    if (!t || !MB) { out.innerHTML = ''; return; }
    if (t.replace(/\s/g, '').length < 2) { out.innerHTML = '<li class="msg">두 글자 이상 적어 주세요.</li>'; return; }
    const B = await bjd(); if (my !== SQ) return;
    if (!B || !IDX || !MAP) { out.innerHTML = '<li class="msg">지도를 불러오는 중이에요…</li>'; return; }
    const q = MB.parse(t); if (!q.kind) q.kind = LAND() ? 'land' : 'bld';
    const P = MB.places(B, q), cond = MB.condText(q);
    let gs = P.gs.filter(g => IDX.sgg[g]);
    if (!gs.length && !q.place.length) gs = visibleG(MAP.bounds(), 0.1, 0).slice(0, 12);
    const head = q.addr ? '<li class="msg">상가·건물·토지 거래는 국토교통부가 지번을 가리거나 일부만 공개해서 번지로는 찾지 못해요. 적어 주신 동네로 찾았어요.</li>' : '';
    const simRows = sim => sim.length ? `<li class="msg">이름이 비슷한 동이에요</li>` + sim.map(x => `<li><button type="button" data-bq="${esc((B.g[x.g] || '') + ' ' + x.dong)}"><b>${esc(x.dong)}</b><small>${esc((B.sd[x.g.slice(0, 2)] || [])[1] || '')} ${esc(B.g[x.g] || '')}</small></button></li>`).join('') : '';
    if (!gs.length) { out.innerHTML = head + `<li class="msg">'${esc(t)}'(으)로 찾은 동네가 없어요. 동·읍·면이나 시·군·구 이름을 확인해 주세요.</li>` + simRows(MB.similar(B, q, 5)); return; }
    const wait = ensure(gs.slice(0, 12));
    if (wait && (tries || 0) < 40) { out.innerHTML = '<li class="msg">거래 자료를 불러오는 중이에요…</li>'; clearTimeout(SQT); SQT = setTimeout(() => { if (my === SQ) search((tries || 0) + 1); }, 250); return; }
    const items = []; gs.slice(0, 12).forEach(g => items.push(...kItems(g, q.kind)));
    const list = MB.find(items, q, P, 12);
    SROWS = list.map(x => x.it);
    if (!list.length) { const near = gs.slice(0, 1).flatMap(g => kItems(g, q.kind).slice(0, 3));
      out.innerHTML = head + `<li class="msg">'${esc(t)}'(으)로 찾은 ${q.kind === 'land' ? '토지' : '상가·건물'} 거래가 없어요(최근 ${MB.YR}년${cond ? ', ' + esc(cond) : ''}).</li>` + simRows(MB.similar(B, q, 4))
        + (near.length ? '<li class="msg">이 지역에서 거래가 많은 동네예요</li>' + near.map(it => `<li><button type="button" data-bq="${esc(sggName(it.code) + ' ' + it.dong + (q.kind === 'land' ? ' 토지' : ' 상가'))}"><b>${esc(it.dong)}</b><small>${esc(sggName(it.code))} · 최근 ${MB.YR}년 ${it.n.toLocaleString()}건</small></button></li>`).join('') : ''); return; }
    const T0 = MB.KIND[q.kind];
    out.innerHTML = head + list.map(({ it, n }, i) => `<li><button type="button" data-si="${i}"><b><i class="ktag" style="background:${T0.c}">${esc(T0.tag)}</i> ${esc(it.dong)} ${esc(T0.t)}</b><small>${esc(sidoShort(it.code))} ${esc(sggName(it.code))} · 최근 ${MB.YR}년 ${it.n.toLocaleString()}건${cond && n !== it.n ? ` · ${esc(cond)} ${n.toLocaleString()}건` : ''} · 동네 위치</small></button></li>`).join('');
    if (SENTER && list.length === 1) { SENTER = false; pickSearch(0); }
    SENTER = false;
  }
  let SROWS = [], SENTER = false;
  function pickSearch(i) {
    const it = SROWS[i], MB = window.JDJ_MAPB; if (!it) return;
    const q = MB.parse($('q').value);
    if ((it.kind === 'land') !== LAND()) { location.href = SITE + 'map/?' + MB.detailQuery(it, q); return; }
    if (!LAND()) { S.us = q.use || ''; if (q.ty) S.types = { c: q.ty === 'c', g: q.ty === 'g' }; } else S.jm = q.jimok || '';
    controls(); legend();
    $('sres').innerHTML = ''; $('q').blur();
    MAP.setView(it.lat, it.lng, LAND() ? 14 : 15);
    openCard({ g: it.code, dong: it.dong }); saveUrl();
    if (window.jdjStat) jdjStat('feature_use', { feature: LAND() ? 'bmap_search_land' : 'bmap_search' });
  }
  function bindSearch() {
    const qi = $('q'); if (!qi) return;
    qi.addEventListener('input', () => { clearTimeout(SQT); SQT = setTimeout(() => search(0), 220); });
    qi.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); SENTER = true; search(0); } if (e.key === 'Escape') { SQ++; $('sres').innerHTML = ''; } });
    $('qClr').onclick = () => { qi.value = ''; search(0); qi.focus(); };
    $('sres').addEventListener('click', e => { const b = e.target.closest('button[data-si]'); if (b) { pickSearch(+b.dataset.si); return; }
      const bq = e.target.closest('button[data-bq]'); if (bq) { qi.value = bq.dataset.bq; search(0); } });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.srch')) $('sres').innerHTML = ''; }, true);
  }
  /* 휴대폰: 위 칸은 찾기·종류 두 줄만, 단가·종류·기간·금액·면적·용도는 [필터] 안(대표 12/30 '핸드폰에서 지도가 작네' — 아파트 지도와 같은 방식). 접힌 동안에도 고른 조건 수를 단추에 적음 */
  let MF = false;
  function drawMf() { const b = $('mFil'); if (!b) return; const n = (LAND() ? [S.yr !== BC.defYr(S.k), S.jm] : [S.yr !== BC.defYr(S.k), S.pr, S.ar, S.us, !(S.types.c && S.types.g)]).filter(Boolean).length;
    document.body.classList.toggle('mf-open', MF); b.setAttribute('aria-expanded', String(MF)); b.classList.toggle('on', MF || n > 0); $('mFilT').textContent = MF ? '접기' : '필터' + (n ? ' ' + n : ''); }
  function controls() {
    drawMf();
    const seg = (id, items, cur, label) => `<div class="seg" role="group" aria-label="${label}" id="${id}">${items.map(([v, t]) => `<button type="button" data-v="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
    const sel = (id, opts, cur, label, on) => `<select class="chip${on ? ' on' : ''}" id="${id}" aria-label="${label}">${opts.map(o => `<option value="${esc(o.id)}"${o.id === cur ? ' selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
    const yrs = (LAND() ? [] : [{ id: '0', t: BC.yrName(0) }]).concat(BC.YEARS.map(y => ({ id: String(y), t: `최근 ${y}년` })));   // 상가·건물 기본 = 최근 3개월(적으면 1년) — 다른 화면과 같은 기간 하나 규칙
    if (LAND()) {
      $('bmR1').innerHTML = seg('bmLb', [['p', '3.3㎡당'], ['m', '㎡당']], S.lb === 'm' ? 'm' : 'p', '가격 단위') + `<span class="bm-hint">동네 묶음 · 지분거래 비율</span>`;
      const jm = [{ id: '', t: '모든 지목' }].concat(landJimoks().map(j => ({ id: j, t: j })));
      $('fil').innerHTML = sel('bmYr', yrs, String(S.yr), '기간', S.yr !== BC.defYr(S.k)) + sel('bmJm', jm, S.jm, '지목', !!S.jm);
    } else {
      $('bmR1').innerHTML = seg('bmLb', [['t', '총액'], ['p', '3.3㎡당'], ['m', '㎡당']], S.lb, '말풍선 값')
        + ['c', 'g'].map(k => `<button type="button" class="chip ty ${k}${S.types[k] ? ' on' : ''}" data-ty="${k}" aria-pressed="${S.types[k]}" title="${T[k].name} 거래 보기·숨기기"><i style="background:${T[k].color}" aria-hidden="true"></i>${T[k].short}</button>`).join('');
      const basis = S.types.g ? seg('bmBs', [['l', '대지 기준'], ['b', '연면적 기준']], S.bs, '통건물 단가·면적 기준') : '';
      $('fil').innerHTML = sel('bmYr', yrs, String(S.yr), '기간', S.yr !== BC.defYr(S.k)) + sel('bmPr', BC.PRICES, S.pr, '거래 금액', !!S.pr)
        + sel('bmAr', BC.AREAS, S.ar, S.types.g ? '면적(구분상가 전용·통건물 고른 기준)' : '전용면적', !!S.ar) + sel('bmUs', BC.USES, S.us, '건물 용도', !!S.us) + basis;
    }
  }
  function landJimoks() { const c = {}; Object.keys(FILES).forEach(g => { const f = FILES[g]; if (f.st === 'ok' && f.doc.l) BC.jimoks(f.doc.l).forEach((j, i) => { c[j] = (c[j] || 0) + (10 - Math.min(9, i)); }); });
    const base = ['대', '전', '답', '임야', '잡종지', '공장용지']; base.forEach(j => { c[j] = c[j] || 0.5; }); if (S.jm) c[S.jm] = c[S.jm] || 1;
    return Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 12); }
  /** 공장·창고 등 매매 자료가 있는지(목록 index 의 f 건수) */
  const hasInd = () => !!(IDX && IDX.sgg && Object.keys(IDX.sgg).some(g => IDX.sgg[g] && IDX.sgg[g].f && IDX.sgg[g].f[2]));
  function legend() {
    const el = $('legend'); if (!el) return;
    const mob = innerWidth <= 768;
    const items = LAND() ? [`<span><i class="bm-dot" style="background:${T.l.color}"></i>땅 거래(읍·면·동 묶음)</span>`]
      : [S.types.c ? `<span><i class="bm-dot" style="background:${T.c.color}"></i>구분상가·사무실</span>` : '', S.types.g ? `<span><i class="bm-dot" style="background:${T.g.color}"></i>통건물</span>` : '',
         S.types.g ? '<span><i class="bm-est"></i>점선 = 통건물 추정 위치(약 100m)</span>' : '',
         hasInd() ? '<span class="sm">이름표 공장·창고 = 공장·창고 거래(건물 용도에서 따로 고를 수 있어요)</span>' : ''].filter(Boolean);
    const body = `<div class="bm-lg">${items.join('')}${LAND() ? '' : '<span class="sm">금액 말풍선 = 구분상가 지번 근처(수십 m 차이 가능)</span>'}<span class="sm">숫자 = 거래 건수 · 동네 위치예요(정확한 위치 아님)</span></div>`;
    if (mob && !LGM) {
      const dots = (LAND() ? [T.l.color] : ['c', 'g'].filter(k => S.types[k]).map(k => T[k].color)).map(c => `<i style="background:${c}"></i>`).join('');
      el.className = 'legend mob fold';
      el.innerHTML = `<button type="button" class="lgpill" aria-expanded="false" aria-label="지도 기호 설명 펼치기"><span class="lgdots" aria-hidden="true">${dots}</span>기호 설명</button>`;
    } else {
      el.className = 'legend' + (mob ? ' mob' : '');
      el.innerHTML = (mob ? '<div class="lghd"><b>지도 기호 설명</b><button type="button" class="lgx" aria-label="기호 설명 접기">✕</button></div>' : '') + body;
    }
  }
  let LGM = false;

  /* ---------- 칸 크기 → 지도 비키기 ---------- */
  function sheetH() {
    const H = $('mwrap').clientHeight - Math.max(0, MT);
    return SHEET === 'peek' ? (H < 520 ? 46 : 74) : SHEET === 'full' ? Math.round(H * 0.82) : Math.max(160, Math.min(Math.round(H * 0.5), H - 230));   // 반쯤 연 카드: 작은 폰(360×800)에서도 지도가 230px 넘게 보이게(위 거르기 줄이 두 줄인 땅 지도에서 186px까지 줄던 것)
  }
  let LAYK = '';
  function layout() {
    const top = document.querySelector('.bm-top'), p = $('bmPanel'); if (!top || !p) return;
    const fs = document.body.classList.contains('map-fs');
    const col = document.body.classList.contains('bm-col-on');
    const wide = innerWidth >= 900, mt = fs ? 0 : top.offsetHeight;
    MT = mt;
    if (!wide) p.style.height = sheetH() + 'px'; else p.style.height = '';
    const mb = fs || wide ? 0 : sheetH(), ml = fs ? 0 : (wide && !col ? p.offsetWidth : 0), k = [mt, mb, ml, fs ? 1 : 0].join('|');
    $('mwrap').style.setProperty('--mt', mt + 'px'); $('mwrap').style.setProperty('--mb', mb + 'px'); $('mwrap').style.setProperty('--ml', ml + 'px');
    p.classList.toggle('peek', !wide && SHEET === 'peek');
    if (k !== LAYK) { LAYK = k; if (MAP) { MAP.relayout(); render(); } }
  }
  function setSheet(s) { SHEET = s; layout(); }

  /* ---------- 자료 ---------- */
  /* 지번이 공개된 구분상가(comm)와 이미 공개된 그 지번의 자리(comm 자기 자리 → 같은 지번 오피스텔·아파트) — 새로 주소를 찾지 않음. 확대 15부터, 또는 동 카드를 열 때 그 구만 */
  const POS = {};
  function ensurePos(g) {
    const CB = window.JDJ_CBLD; if (!CB) return 0; if (POS[g]) return POS[g].st === 'wait' ? 1 : 0; POS[g] = { st: 'wait' };
    const done = () => { render(); if (CARD && CARD.g === g) openCard(CARD, true); }, make = (doc, xy) => { const A = new Map(CB.buildings(doc, g, xy).map(b => [b.dong + '|' + b.jibun, b])); return { st: 'ok', jm: CB.jibunMap(doc), at: A }; };
    Promise.all(['comm/', 'pmap/o/', 'pmap/'].map(f => J(DATA + f + g + '.json').catch(() => null))).then(([doc, o, a]) => {
      if (!doc || !Array.isArray(doc.units)) { POS[g] = { st: 'err' }; done(); return; } const xy = CB.xyIndex(o, a); POS[g] = make(doc, xy); done();
      const TL = window.JDJ_TLIST, from = BC.recentFrom(doc); if (TL && TL.loadTx && from) TL.loadTx('comm', g, { from }).then(r => { const m = CB.mergeTx(doc, r || []); if (m !== doc) { POS[g] = make(m, xy); done(); } }).catch(() => {});
    }); return 1;
  }
  /** 거래 → 지번이 공개된 건물 {jibun, name, lat|null, lng|null} | null (구분상가이고 지번이 하나로 정해질 때만) */
  function bldOf(g, x) { const P = POS[g], CB = window.JDJ_CBLD, j = P && P.st === 'ok' && x.k === 'c' ? CB.jibunSure(P.jm, x) : ''; if (!j) return null; const b = P.at.get(x.dong + '|' + j); return { jibun: j, name: b ? b.name : '', lat: b ? b.lat : null, lng: b ? b.lng : null }; }
  const spotOf = (g, x) => { const b = bldOf(g, x); return b && b.lat != null ? b : null; };
  function ensure(gs) {
    let wait = 0;
    gs.slice(0, 40).forEach(g => {
      if (FILES[g]) { if (FILES[g].st === 'wait') wait++; return; }
      FILES[g] = { st: 'wait' }; wait++;
      J(DATA + 'bmap/' + g + '.json').then(doc => {
        FILES[g] = doc ? { st: 'ok', doc, deals: BC.decode(doc) } : { st: 'err' };
        if (doc && LAND() && doc.l) controls();
        render(); if (CARD && CARD.g === g) openCard(CARD);
        if (doc && BC.withRecent && window.JDJ_TLIST) BC.withRecent(doc, g, window.JDJ_TLIST).then(m => { if (!m || m === doc || !m.recent || !FILES[g] || FILES[g].doc !== doc) return;   // 이번 달 신고 거래까지(지도 동 요약·거래 목록과 같은 자료)
          FILES[g] = { st: 'ok', doc: m, deals: BC.decode(m) }; render(); if (CARD && CARD.g === g) openCard(CARD); }).catch(() => {});
      });
      const sd = g.slice(0, 2);
      if (!(sd in DONG)) { DONG[sd] = 'wait'; J(SITE + 'assets/dong/' + sd + '.json').then(d => { DONG[sd] = d && d.rows ? d.rows : null; render(); }); }
    });
    return wait;
  }
  const dongRows = g => { const r = DONG[g.slice(0, 2)]; return r && r !== 'wait' ? r : null; };
  /** 구의 동마다 지도 자리 {dong → {lat,lng,src}} — 동 가운데를 못 찾은 동은 구 가운데 둘레(동네 위치) */
  const CEN = {};
  function centers(g, dongs) {
    const f = FILES[g], key = g + '|' + (dongRows(g) ? 1 : 0); let C = CEN[key];
    if (!C) C = CEN[key] = {};
    const gc = gCenter(g);      // 동 가운데를 모르면 지도에는 찍지 않고(src 'sgg') 목록에만 — 구 가운데는 목록에 넣을지 정할 때만 씀
    dongs.forEach(d => { if (C[d]) return; const c = BC.dongCenter(g, d, dongRows(g), f && f.doc && f.doc.dc);
      if (c) C[d] = c; else if (gc) C[d] = { lat: gc.lat, lng: gc.lng, src: 'sgg' }; });
    return C;
  }
  function view() { const c = MAP.center(); return { lat: c.lat, lng: c.lng, zoom: MAP.zoom() }; }
  function inB(b, p, pad, minDeg) { const dx = Math.max((b.e - b.w) * pad, minDeg || 0), dy = Math.max((b.n - b.s) * pad, (minDeg || 0) * 0.8); return p.lng >= b.w - dx && p.lng <= b.e + dx && p.lat >= b.s - dy && p.lat <= b.n + dy; }
  /** 화면에 걸친 시·군·구(구 가운데가 화면 둘레 안) — 확대했을 때도 화면 밖 구 가운데까지 넉넉히(구 하나 지름 ≈ 10km) */
  function visibleG(b, pad, minDeg) {
    const entries = (IDX && IDX.sgg) || {}, selected = S.sel.split('|')[0] || S.g;
    // 선택 또는 진입 지역은 카드 닫기 뒤에도 상세 렌더 대상에 포함한다.
    // 구 단위 줌에서는 기존 가시성 유지, 개별 핀은 아래 화면 경계 검사 유지.
    return Object.keys(entries).filter(g => { const c = gCenter(g); return (minDeg > 0 && selected === g) || (c && inB(b, c, pad, minDeg)); });
  }
  const fopt = () => ({ types: S.types, xi: !!S.xi, years: S.yr, price: S.pr, area: S.ar, use: S.us, basis: S.bs, to: (IDX && IDX.to) || '' });
  /* 기간 0 = 최근 3개월(적으면 1년): 시·군·구 마지막 계약일부터 동마다 3개월 가운데값 거래가 5건이면 3개월, 아니면 1년(bldmap-core recentDeals — 지도 동 말풍선·내 비서와 같은 규칙) */
  const RD = new Map();
  function recentOf(g) {
    const f = FILES[g]; if (!f || f.st !== 'ok') return null;
    const key = JSON.stringify([fopt(), f.deals.length, f.doc.toDay || '']), c = RD.get(g); if (c && c.key === key && c.deals === f.deals) return c.r;
    const base = BC.filter(f.deals, Object.assign(fopt(), { years: 2, to: f.doc.to || IDX.to })), r = BC.recentDeals(base, BC.lastDay(f.doc, f.deals), S.lb, S.bs);
    RD.set(g, { key, deals: f.deals, r }); return r;
  }
  function dealsOf(g) { const f = FILES[g]; if (!f || f.st !== 'ok') return null; if (S.yr === 0 && !LAND()) return recentOf(g).deals; return BC.filter(f.deals, Object.assign(fopt(), { to: f.doc.to || IDX.to })); }
  const perT = () => BC.yrName(S.yr);
  function idxCount(g) {
    const e = IDX.sgg[g] || {}, i = S.yr === 0 ? 0 : BC.YEARS.indexOf(S.yr);   // 기간 0 은 구 파일을 받기 전까지 1년 건수로
    if (LAND()) return e.l ? e.l[i] : 0;
    return (S.types.c && e.c ? e.c[i] : 0) + (S.types.g && e.g ? e.g[i] : 0);
  }
  const filtered = () => !LAND() && !!(S.pr || S.ar || S.us);

  /* ---------- 말풍선 ---------- */
  function node(cls, html, tap, aria) {
    const n = document.createElement('div'); n.className = 'jm-n';
    const b = document.createElement('div'); b.className = 'jm-b ' + cls; b.innerHTML = html; b.setAttribute('role', 'button'); b.tabIndex = 0; if (aria) b.setAttribute('aria-label', aria);
    const go = e => { e.stopPropagation(); if (MOVED) return; tap(e); };
    b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
    n.appendChild(b); return n;
  }
  function put(next) {
    for (const [k, p] of PINS) if (!next.has(k)) { p.h.remove(); PINS.delete(k); }
    for (const [k, v] of next) {
      const p = PINS.get(k), sig = v.cls + '|' + v.html;
      if (p && p.sig === sig && p.lat === v.lat && p.lng === v.lng) continue;
      if (p) p.h.remove();
      PINS.set(k, { h: MAP.add(v.lat, v.lng, node(v.cls, v.html, v.tap, v.aria), v.z || 0), sig, lat: v.lat, lng: v.lng });
    }
  }
  /** 겹치는 말풍선 덜기: 앞(중요한 것)부터 자리를 잡고, 이미 잡힌 자리와 겹치면 그 단계에선 숨김(목록에는 그대로) */
  function declutter(arr, w, h) {
    const sz = MAP.size(), kept = [], boxes = [];
    /* 큰 글씨 배율(assets/map-core.js fontScale — 12/28 글자 130%에서 동 말풍선 겹침) */
    const MC = typeof window !== 'undefined' ? window.JDJ_MAPC : null, k = MC && MC.fontScale ? MC.fontScale($('map')) : 1;
    for (const v of arr) {
      const p = MAP.project(v.lat, v.lng); if (p.x < -40 || p.y < -40 || p.x > sz.w + 40 || p.y > sz.h + 40) continue;
      /* 폭은 고정 값과 실제 글(건수·동 이름·값·지분) 어림 중 큰 쪽 — 긴 동 이름·값이 고정 폭보다 넓어 겹치던 것(#930 독립 QA: 남대문로5가·충무로4가) */
      const txt = String(v.html || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
      const bw = Math.max(v.w || w, MC && MC.textW && txt ? MC.textW(txt, 13) + 26 : 0) * k, bh = (v.h || h) * k, bx = { l: p.x - bw / 2, r: p.x + bw / 2, t: p.y - bh / 2, b: p.y + bh / 2 };
      if (!v.force && boxes.some(o => !(bx.r < o.l || bx.l > o.r || bx.b < o.t || bx.t > o.b))) continue;
      boxes.push(bx); kept.push(v);
    }
    return kept;
  }
  const typeCls = o => !LAND() ? (o.nk.c >= o.nk.g ? (S.types.c ? 'c' : 'g') : 'g') : 'l';
  const medLabel = (o, k) => { const v = BC.stat(o.list, S.lb, S.bs); return v == null ? '' : BC.shortWon(v); };

  let ROWS = [];
  function render() {
    if (!MAP || !IDX) return;
    const z = MAP.zoom(), lv = levelOf(z), b = MAP.bounds(), next = new Map(), rows = [];
    if (lv !== S.lv) { S.lv = lv; }
    let wait = 0;
    const gs = visibleG(b, lv === 'sgg' ? 0.1 : 0.3, lv === 'sgg' ? 0 : 0.09);
    if (z >= 11) wait = ensure(gs);
    if (lv === 'sgg') {
      const pins = [];
      gs.forEach(g => {
        const c = gCenter(g); if (!inB(b, c, 0)) return; const d = dealsOf(g), n = LAND() ? idxCount(g) : d ? d.length : idxCount(g);
        if (!n) return;
        const med = !LAND() && d && S.lb !== 't' ? BC.stat(d, S.lb, S.bs) : null;
        const sub = med != null ? `<small>${S.lb === 'p' ? '3.3㎡당' : '㎡당'} ${esc(BC.shortWon(med))}</small>` : '';
        rows.push({ g, name: sggName(g), sub: sidoShort(g) + (filtered() && !d ? ' · 금액·면적·용도 조건은 확대하면 반영돼요' : ''), n, v: n.toLocaleString() + '건', num: n, lat: c.lat, lng: c.lng, last: 0, med });
        pins.push({ k: 'G' + g, lat: c.lat, lng: c.lng, cls: 'bg' + (CARD && CARD.g === g && !CARD.dong ? ' sel' : ''), html: `<b>${esc(sggName(g))}</b><span>${n.toLocaleString()}건</span>${sub}`, z: n, tap: () => MAP.setView(c.lat, c.lng, LAND() ? 13 : 13), aria: `${sggName(g)} 거래 ${n}건 — 가까이 보기` });
      });
      pins.sort((a, b2) => b2.z - a.z);
      declutter(pins, 80, 50).forEach(p => next.set(p.k, p));
    } else {
      const pins = [], deal = [];
      gs.forEach(g => {
        const f = FILES[g]; if (!f || f.st !== 'ok') return;
        if (LAND()) {
          const lr = BC.landRows(f.doc.l, S.yr, S.jm); if (!lr.length) return;
          const C = centers(g, lr.map(o => o.dong));
          lr.forEach(o => { const c = C[o.dong]; if (!c) return; const vis = inB(b, c, 0);
            const pj = S.jm ? o.pj[S.jm] : null, pv = pj ? BC.landPrice(pj[2], S.lb === 'm' ? 'm' : 'p') : null;
            if (vis) rows.push({ g, dong: o.dong, name: o.dong, sub: `${sggName(g)} · 지분거래 ${o.h.toLocaleString()}건${o.r != null ? ` (${Math.round(o.r * 100)}%)` : ''}`, n: o.n, v: o.n.toLocaleString() + '건', num: pv ? pj[2] : o.n, lat: c.lat, lng: c.lng, last: 0 });
            if (!inB(b, c, 0.15)) return;
            if (c.src === 'sgg') return;
            pins.push({ k: 'D' + g + o.dong, lat: c.lat, lng: c.lng, z: o.n, w: 130, h: 34, cls: 'bd l' + (CARD && CARD.g === g && CARD.dong === o.dong ? ' sel' : ''),
              html: `<i>${o.n.toLocaleString()}</i>${esc(o.dong)}${o.r != null && o.n >= 5 ? ` <small>지분 ${Math.round(o.r * 100)}%</small>` : ''}${pv ? ` <small>${esc(pv)}</small>` : ''}`,
              tap: () => openCard({ g, dong: o.dong }), aria: `${o.dong} 땅 거래 ${o.n}건 — 자세히 보기` });
          });
          return;
        }
        const d = dealsOf(g); if (!d || !d.length) return;
        const groups = BC.byDong(d, S.lb, S.bs), C = centers(g, groups.map(o => o.dong));
        if (lv === 'deal') wait += ensurePos(g);
        groups.forEach(o => { const c = C[o.dong]; if (!c) return; const P = lv === 'deal' ? BC.place(o.list, x => spotOf(g, x)) : { at: [], rest: o.list }, near = P.at.filter(q => inB(b, q, 0.05)), vis = inB(b, c, 0) || near.some(q => inB(b, q, 0));
          const ml = medLabel(o);
          if (vis) rows.push({ g, dong: o.dong, name: o.dong, sub: `${sggName(g)} · ${['c', 'g'].filter(k => S.types[k] && o.nk[k]).map(k => `${T[k].short} ${o.nk[k]}`).join(' · ')}`, n: o.n, v: o.n.toLocaleString() + '건', vs: ml ? `${S.lb === 't' ? '총액' : S.lb === 'p' ? '3.3㎡당' : '㎡당'} 가운데 ${ml}` : '', num: BC.stat(o.list, S.lb, S.bs), lat: c.lat, lng: c.lng, last: o.last, dots: ['c', 'g'].filter(k => o.nk[k]), approx: c.src === 'sgg' });
          /* 자리를 아는 것만 제 지번 근처에: 지번마다 점 하나(가장 최근 거래 값 + 나머지 건수) */
          near.forEach((q, i) => { const x = q.list.slice().sort((p, r) => r.date - p.date || r.amt - p.amt)[0], n = q.list.length, t = q.name || (q.jibun ? `${o.dong} ${q.jibun}` : o.dong);
            deal.push({ k: 'T' + g + o.dong + q.key, lat: q.lat, lng: q.lng, z: 500 - i, w: 60, h: 50, n, cls: 'dl ' + x.k + (q.est ? ' est' : '') + (CARD && CARD.g === g && CARD.dong === o.dong && (q.est ? CARD.focus === x.id : CARD.lot === q.jibun) ? ' sel' : ''),
              html: `<em>${esc(BC.useTag(x))}</em><b>${esc(BC.label(x, S.lb, S.bs))}</b><small>${esc(BC.ymShort(x.date))}${n > 1 ? ` · ${n.toLocaleString()}건` : ''}</small>`, tap: () => openCard(q.est ? { g, dong: o.dong, focus: x.id } : { g, dong: o.dong, lot: q.jibun, name: q.name }), aria: `${t} ${T[x.k].short} 거래 ${n}건, 최근 ${BC.fmtDate(x.date)} ${BC.won(x.amt)} — 자세히 보기` }); });
          /* 어느 건물인지 모르는 거래는 늘어놓지 않고 동 묶음 하나로(대표 2027-01-02) */
          if (!P.rest.length || c.src === 'sgg' || !inB(b, c, 0.15)) return;
          const all = lv === 'dong', n = P.rest.length;
          pins.push({ k: 'D' + g + o.dong, lat: c.lat, lng: c.lng, z: (all ? 0 : 1e5) + n, force: !all, w: 120, h: 34, n, cls: 'bd ' + typeCls(o) + (CARD && CARD.g === g && CARD.dong === o.dong && !CARD.lot ? ' sel' : ''),
            html: `<i>${n.toLocaleString()}</i>${esc(o.dong)}${all ? (ml ? ` <small>${esc(ml)}</small>` : '') : ' <small>동 묶음</small>'}`, tap: () => openCard({ g, dong: o.dong }), aria: all ? `${o.dong} 거래 ${n}건 — 거래 목록 보기` : `${o.dong} 동 묶음: 어느 건물인지 알 수 없는 거래 ${n}건 — 거래 목록 보기` });
        });
      });
      pins.sort((a, b2) => b2.z - a.z);
      declutter(pins.concat(deal), 100, 30).forEach(p => next.set(p.k, p));
    }
    put(next);
    ROWS = rows;
    if (VIEW === 'list') drawList(lv);
    const loading = wait > 0;
    if (loading) status('거래 자료를 불러오고 있어요…');
    else if (!rows.length) status(z < 10 ? '지도를 확대하면 동네 거래가 보여요' : (gs.length ? '이 화면에는 조건에 맞는 거래가 없어요' : '이 화면에는 거래 자료가 없어요'));
    else status(LAND() ? INFO_LAND : INFO_LOC);
  }

  /* ---------- 목록 ---------- */
  function drawList(lv) {
    const hd = $('bmHd'), body = $('bmBody'); if (!hd || !body) return;
    const total = ROWS.reduce((s, r) => s + r.n, 0), what = LAND() ? '땅' : ['c', 'g'].filter(k => S.types[k]).map(k => T[k].short).join('·');
    const lvT = lv === 'sgg' ? '시·군·구' : '동네';
    hd.innerHTML = `<b>지도에 보이는 ${lvT} ${ROWS.length.toLocaleString()}곳 · 거래 ${total.toLocaleString()}건</b><small>${esc(perT())} ${esc(what)}${filtered() ? ' · 조건 적용' : ''} · 정확한 위치가 아니라 동네 위치예요</small>`;
    const sorts = [['n', '거래 많은 순']].concat(lv !== 'sgg' && !LAND() ? [['r', '최근 거래 순']] : []).concat(!LAND() && S.lb !== 't' && lv !== 'sgg' ? [['v', (S.lb === 'p' ? '3.3㎡당' : '㎡당') + ' 높은 순']] : []).concat(LAND() && S.jm ? [['v', `${S.jm} ㎡당 높은 순`]] : []).concat([['a', '가나다 순']]);
    if (!sorts.some(s => s[0] === S.sort)) S.sort = 'n';
    const rs = ROWS.slice().sort(S.sort === 'a' ? (a, b) => a.name.localeCompare(b.name, 'ko') : S.sort === 'r' ? (a, b) => b.last - a.last : S.sort === 'v' ? (a, b) => (b.num || -1) - (a.num || -1) : (a, b) => b.n - a.n).slice(0, 200);
    body.innerHTML = (rs.length ? `<div class="bm-sort" role="group" aria-label="목록 순서">${sorts.map(([k, t]) => `<button type="button" data-so="${k}" aria-pressed="${S.sort === k}">${esc(t)}</button>`).join('')}</div>
      <ol class="bm-list">${rs.map((r, i) => `<li><button type="button" data-ri="${i}"><span class="nm"><b>${r.dots ? `<span class="bm-dots" aria-hidden="true">${r.dots.map(k => `<i style="background:${T[k].color}"></i>`).join('')}</span>` : ''}${esc(r.name)}</b><small>${esc(r.sub || '')}${r.approx ? ' · 동 위치 자료가 없어 지도에는 표시하지 않았어요' : ''}</small></span><span class="v">${esc(r.v)}${r.vs ? `<small>${esc(r.vs)}</small>` : ''}</span></button></li>`).join('')}</ol>`
      : `<p class="bm-empty">${MAP && MAP.zoom() < 10 ? '지도를 확대하면 동네별 거래가 보여요.' : '이 화면에는 조건에 맞는 거래가 없어요. 지도를 옮기거나 기간·조건을 넓혀 보세요.'}</p>`)
      + `<p class="bm-src">자료: ${esc(LAND() ? IDX.src.land : IDX.src.trade + (IDX.src.ind && hasInd() ? ' · ' + IDX.src.ind : ''))} · ${esc(ymL(LAND() ? IDX.lto || IDX.to : IDX.to))} 계약분까지 · 해제 신고 거래는 뺐어요.</p>`;
    body._rows = rs;
  }
  const ymL = ym => ym ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';

  /* ---------- 카드 ---------- */
  function openCard(o, keep) {
    const top0 = keep ? ($('bmBody') || {}).scrollTop : 0; CARD = o; VIEW = 'card'; S.g = o.g; S.sel = o.g + '|' + o.dong;
    const f = FILES[o.g];
    const body = $('bmBody'), hd = $('bmHd');
    if (!f || f.st !== 'ok') { ensure([o.g]); hd.innerHTML = '<b>거래를 불러오고 있어요…</b>'; body.innerHTML = ''; if (innerWidth < 900 && SHEET === 'peek') setSheet('half'); return; }
    const gname = `${sidoShort(o.g)} ${sggName(o.g)}`.trim();
    hd.innerHTML = `<b>${esc(o.dong)} ${LAND() ? '땅 거래' : '상가·건물 거래'}</b><small>${esc(gname)} · ${esc(LAND() ? `최근 ${S.yr}년` : perT())}</small>`;
    const C = centers(o.g, [o.dong]), c = C[o.dong];
    if (o.lot) hd.innerHTML = `<b>${esc(o.name || `${o.dong} ${o.lot}`)}</b><small>${esc(gname)} ${esc(o.dong)} ${esc(o.lot)} · 구분상가 · ${esc(perT())}</small>`;
    const locNote = o.lot ? '<p class="bm-loc">지도 점은 이 지번 근처예요.<small>국토교통부가 지번을 공개한 구분상가예요. 점은 실제 건물과 수십 미터 어긋날 수 있어요.</small></p>' : `<p class="bm-loc">정확한 위치가 아니라 동네 위치예요.<small>${LAND() ? '지번은 국토교통부가 앞자리만 공개해서 보여 드리지 않아요. 아래에 이 동네 땅 거래를 한 건씩 보여 드려요.' : '통건물은 국토교통부가 지번을 가려서 어느 건물인지 알 수 없어요. 그래서 지도에는 동 묶음 하나로 모았어요. 지번이 공개된 구분상가는 아래 목록에서 상세로 갈 수 있어요.'}${c && c.src === 'sgg' ? ' 이 동은 위치 자료가 없어 구 가운데 둘레에 놓았어요.' : ''}</small></p>`;
    const share = `<button type="button" id="bmShare" data-track="bmap_share">이 동네 거래 공유하기</button>`;
    let html = `<div class="bm-card"><button type="button" class="bm-back" id="bmBack">← 목록으로</button>${locNote}`;
    if (LAND()) {
      const r = BC.landRows(f.doc.l, S.yr, '').find(x => x.dong === o.dong);
      if (!r) html += '<p class="bm-empty">이 기간에는 거래가 없어요.</p>';
      else {
        const un = S.lb === 'm' ? 'm' : 'p';
        html += `<div class="bm-stats"><div><div class="k">최근 ${S.yr}년 땅 거래</div><div class="v">${r.n.toLocaleString()}건</div></div>
          <div><div class="k">그중 지분거래</div><div class="v">${r.h.toLocaleString()}건</div><div class="d">${r.r != null ? `거래의 ${Math.round(r.r * 100)}%` : ''}</div></div></div>`;
        const pj = Object.keys(r.pj);
        if (pj.length) html += `<table class="bm-tbl"><thead><tr><th>지목</th><th class="n">3년 거래</th><th class="n">${un === 'p' ? '3.3㎡당' : '㎡당'} 중간 가격</th><th class="n">흔한 가격대</th></tr></thead><tbody>${pj.map(j => { const v = r.pj[j];
          return `<tr><td>${esc(j)}</td><td class="n">${(v[0] || 0).toLocaleString()}건</td><td class="n">${v[2] != null ? esc(BC.landPrice(v[2], un)) : '자료가 부족해요'}</td><td class="n">${v[1] != null && v[3] != null ? `${esc(BC.landPrice(v[1], un))}~${esc(BC.landPrice(v[3], un))}` : '-'}</td></tr>`; }).join('')}</tbody></table>
          <p class="bm-src">지목별 가격은 최근 3년 ${(f.doc.l && f.doc.l.pv) >= 2 ? '거래(지분 거래는 산 몫의 면적으로 나눠 포함)' : '일반 거래(지분거래 뺌)'} 기준이고, 거래가 5건보다 적으면 비워 둬요. 중간 가격 = 거래를 가격 순으로 줄 세웠을 때 한가운데 값 · 흔한 가격대 = 가장 싼 4분의 1과 가장 비싼 4분의 1을 뺀, 거래 절반이 몰린 가격 범위예요.</p>`;
      }
      html += `<div id="bmLand" class="bm-landlist" data-g="${esc(o.g)}" data-d="${esc(o.dong)}"><p class="bm-empty">땅 거래 목록을 불러오는 중이에요…</p></div>`;
      html += `<div class="bm-acts"><a href="${esc(SITE + 'land/?c=' + encodeURIComponent(o.g) + '&e=' + encodeURIComponent(o.dong))}" data-track="bmap_to_land">이 동네 땅 위험 신호 확인하기 ›</a>${share}</div>
        <p class="bm-src">자료: ${esc(IDX.src.land)} · ${esc(ymL(f.doc.l && f.doc.l.to))} 계약분까지 · 해제 거래는 뺐어요.</p></div>`;
    } else {
      ensurePos(o.g); const d = (dealsOf(o.g) || []).filter(x => x.dong === o.dong && (!o.lot || (bldOf(o.g, x) || {}).jibun === o.lot)).sort((a, b) => b.date - a.date || b.amt - a.amt);
      if (o.lot) html += `<div class="bm-acts">${goBtn(o.dong, { jibun: o.lot }, '건물 상세 보기 ›')}<button type="button" class="ghost" data-bdong>${esc(o.dong)} 거래 모두 보기 ›</button></div>`;
      const um = unitMode();
      const box = k => { const l = d.filter(x => x.k === k); if (!S.types[k]) return ''; const m = BC.stat(l, um, S.bs);
        return `<div><div class="k"><span class="bm-dots" aria-hidden="true"><i style="background:${T[k].color}"></i></span>${T[k].name}</div><div class="v">${l.length.toLocaleString()}건${(() => { const x = l.filter(t => t.flag & 1).length; return x ? `<small>(직거래 ${x.toLocaleString()}건 포함)</small>` : ''; })()}</div><div class="d">${m != null ? `${esc(BC.modeName(um, S.bs, k))} 가운데 ${esc(BC.won(Math.round(m)))}` : l.length ? '거래가 적어 가운데값은 보여 드리지 않아요(지분 거래 뺌, 3건부터)' : '이 기간 거래 없음'}</div></div>`; };
      const pr = S.yr === 0 && !LAND() ? (recentOf(o.g) || { per: new Map() }).per.get(o.dong) : null, pp = pr ? (pr.lead || pr.y1) : null;   // 기간 하나 규칙: 이 동은 3개월 | 1년
      if (pp) html += `<p class="bm-per"><b>${esc(BC.periodName(pp.months))}</b> · ${esc(BC.periodSpan(pp))}${pr.why ? ` · ${esc(pr.why)}` : !pr.lead ? ' · 최근 1년에도 가운데값을 낼 거래가 3건이 안 돼요' : ''}</p>`;
      html += `<div class="bm-stats">${box('c')}${box('g')}</div>`;
      const sc = BC.scatter(d, um, S.bs);
      if (sc) html += `<details class="bm-sc"><summary>단가 분포 보기 <small>${um === 'p' ? '3.3㎡당' : '㎡당'}${S.types.g ? ` · 통건물은 ${S.bs === 'b' ? '연면적' : '대지'} 기준` : ''} · 한 점 = 거래 한 건</small></summary>${sc}<p class="bm-src">직거래는 넣고, 일부 지분만 사고판 지분 거래는 뺐어요. 위쪽 끝(상위 3%)을 넘는 값은 맨 위 테두리 점으로 모았어요. 색: 보라 = 구분상가·사무실, 남색 = 통건물.</p></details>`;
      const n0 = CARD.more ? d.length : 30, fi = o.focus ? d.findIndex(x => x.id === o.focus) : -1, show = d.slice(0, Math.max(n0, fi + 1));
      html += d.length ? `<ol class="bm-trs" aria-label="거래 목록">${show.map(x => { const up = BC.unitPrice(x, um, S.bs), fl = BC.flagText(x.flag);
          return `<li${x.id === o.focus ? ' class="foc" id="bmFoc"' : ''}><div class="a"><i style="background:${T[x.k].color}" aria-hidden="true"></i>${esc(BC.fmtDate(x.date))} · ${esc(T[x.k].short)} · ${esc(x.use || '용도 정보 없음')}${x.est ? '<span class="bm-tag est">추정 위치</span>' : ''}${fl ? `<span class="bm-tag">${esc(fl)}</span>` : ''}
            <small>${esc(BC.areaText(x))}${x.k === 'c' ? ` · ${x.floor != null ? x.floor + '층' : '층 정보 없음'}` : ''}${x.zone ? ` · ${esc(x.zone)}` : ''}</small>${!o.lot && bldOf(o.g, x) ? goBtn(o.dong, bldOf(o.g, x), '') : ''}</div>
            <div class="p">${esc(BC.won(x.amt))}<small>${up != null ? `${esc(BC.modeName(um, S.bs, x.k))} ${esc(BC.won(Math.round(up)))}` : ''}</small></div></li>`; }).join('')}</ol>${d.length > show.length ? `<button type="button" class="bm-more" id="bmMore">거래 ${(d.length - show.length).toLocaleString()}건 더 보기</button>` : ''}`
        : '<p class="bm-empty">이 조건에 맞는 거래가 없어요. 기간·조건을 넓혀 보세요.</p>';
      const ck = d.filter(x => x.k === 'g').length > d.filter(x => x.k === 'c').length ? 'g' : 'c';
      html += `<div class="bm-acts"><a href="${esc(SITE + 'mine/?t=c&cg=' + encodeURIComponent(o.g) + '&ck=' + ck)}" data-track="bmap_to_comm">${esc(sggName(o.g))} 상가·건물 시세 흐름 보기 ›</a>
        ${landOn() ? `<a class="ghost" href="${esc(SITE + 'map/?k=land&g=' + encodeURIComponent(o.g))}" data-track="bmap_to_landmap">이 동네 땅 거래 보기 ›</a>` : ''}${share}</div>
        <p class="bm-src">자료: ${esc(IDX.src.trade)} · ${esc(ymL(f.doc.to))} 계약분까지 · 해제 신고 거래는 뺐어요.${S.yr === 0 ? ` 기간은 ${esc(sggName(o.g))} 마지막 계약일부터 최근 3개월이고, 가운데값을 낼 거래가 5건보다 적은 동은 최근 1년이에요(지도 동 말풍선·내 비서와 같은 기준).` : ''} 가운데값은 직거래까지 넣고 일부 지분만 사고판 지분 거래만 빼고 계산했어요. 단가 = 거래 금액 ÷ 면적(통건물 대지 기준은 건물값이 섞여 있어요).${x0est(d)}</p></div>`;
    }
    body.innerHTML = html; body.scrollTop = top0 || 0;
    if (LAND()) landList(o, f.doc.l && f.doc.l.to);
    if (innerWidth < 900 && SHEET === 'peek') setSheet('half');
    const fe = $('bmFoc'); if (fe) fe.scrollIntoView({ block: 'center' });
    render();
  }
  /* 땅 거래 한 건씩(대표 12/25 19:51 '토지도 개별 매물 정보가 하나도 없네?') — 공용 원자료 tx/land(trade-list loadTx · 해제 거래는 원자료에서 뺌) → map-bld landList·rowHtml(아파트 지도 동 카드와 같은 줄). 지번은 쓰지 않음 */
  let LL = null;
  function landList(o, to) {
    const TL = window.JDJ_TLIST, MBL = window.JDJ_MAPB, el0 = $('bmLand'); if (!el0) return;
    if (!TL || !TL.loadTx || !MBL || !MBL.landList) { el0.innerHTML = ''; return; }
    const my = LL = { o, n: 30, rows: null, rc: null };
    TL.loadTx('land', o.g, { from: String(MBL.sinceOf(to, Math.max(S.yr, 2))) }).then(r => { if (LL !== my) return; my.rows = MBL.landList(r || [], o.dong, S.yr, to, { jimok: S.jm });
      my.rc = BC.landRecent ? BC.landRecent(r || [], { dong: o.dong, byJimok: true, jimok: S.jm || '' }) : null; draw(); })   // 최근 시세: 지목별 최근 3개월(적으면 1년) — 지도 땅 카드·내 비서와 같은 함수
      .catch(() => { const el = $('bmLand'); if (LL === my && el) el.innerHTML = '<p class="bm-empty">땅 거래 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; });
    function draw() {
      const el = $('bmLand'); if (!el || LL !== my) return; const L = my.rows || [];
      if (!L.length) { el.innerHTML = `<p class="bm-empty">최근 ${S.yr}년${S.jm ? ' ' + esc(S.jm) : ''} 땅 거래가 없어요.</p>`; return; }
      const sm = MBL.listSum(L), RC = my.rc && my.rc.rows.slice().sort((a, b) => b.n - a.n).slice(0, 5);
      const rcH = RC && RC.length ? `<h3 class="bm-lh">최근 시세 <small>지목별 최근 3개월(거래가 5건보다 적으면 최근 1년) · ${esc(sggName(o.g))} 마지막 계약일 ${esc(BC.fmtDate(my.rc.end))}부터</small></h3><ul class="bm-rc">${RC.map(r => { const p = r.lead || r.y1; return `<li><b>${esc(r.jimok || '지목 없음')}</b> ${r.v != null ? `${esc(r.label)} 3.3㎡당 <b>${esc(BC.won(Math.round(r.v)))}</b>` : '가운데값 없음(최근 1년 3건 미만)'} <small>${esc(BC.periodSpan(p))} ${(r.lead ? r.lead.n : r.y1.n).toLocaleString()}건${r.why ? ' · ' + esc(r.why) : ''}</small></li>`; }).join('')}</ul>` : '';
      el.innerHTML = rcH + `<h3 class="bm-lh">땅 거래 목록 <small>최근 순 · ${sm.n.toLocaleString()}건 · ${esc(BC.fmtDate(sm.from))} ~ ${esc(BC.fmtDate(sm.to))} 계약${sm.sh ? ` · 그중 지분거래 ${sm.sh.toLocaleString()}건` : ''}${sm.upm != null ? ` · 3.3㎡당 가운데 ${esc(BC.won(Math.round(sm.upm)))}(${sm.un.toLocaleString()}건 기준${sm.ush ? `, 지분 ${sm.ush.toLocaleString()}건 포함` : ''})${BC.fewNote && BC.fewNote(sm.un) ? ' · ' + BC.fewNote(sm.un) : ''}` : ''}</small></h3>
        <ol class="bl-list">${L.slice(0, my.n).map(r => MBL.rowHtml('land', r)).join('')}</ol>${L.length > my.n ? `<button type="button" class="bm-more" id="bmLandMore">거래 ${Math.min(30, L.length - my.n).toLocaleString()}건 더 보기</button>` : ''}`;
      const mb = $('bmLandMore'); if (mb) mb.onclick = () => { my.n += 30; draw(); };
    }
  }
  /** 지번이 공개된 건물의 상세(필지 화면)로 가는 단추 — 가린 지번에는 만들지 않음 */
  const goBtn = (dong, b, t) => `<button type="button" class="bm-go" data-blot="${esc(b.jibun)}" data-bd="${esc(dong)}" data-track="bmap_to_parcel">${esc(t || `${b.name ? b.name + ' ' : ''}${b.jibun} 상세 ›`)}</button>`;
  const x0est = d => d.some(x => x.est) ? ' 추정 위치 = 공개 건축물대장(국토교통부 건축HUB)의 대지·연면적·준공 연도가 이 거래와 한 건물만 맞은 자리(약 100m 단위)예요.' : '';
  function closeCard() { CARD = null; VIEW = 'list'; S.sel = ''; render(); saveUrl(); }

  async function doShare() {
    const url = location.origin + SITE + 'map/?' + BC.toQuery(S, MAP ? view() : null);
    const title = CARD ? `${sggName(CARD.g)} ${CARD.dong} ${LAND() ? '땅' : '상가·건물'} 거래 지도` : (LAND() ? '땅 실거래 지도' : '상가·건물 실거래 지도');
    try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('주소를 복사했어요'); } catch (e) { toast('주소를 복사하지 못했어요'); }
    if (window.jdjStat) jdjStat('feature_use', { feature: 'bmap_share' });
  }
  let SU = 0;
  function saveUrl() { clearTimeout(SU); SU = setTimeout(() => { if (!MAP) return; try { const q = new URLSearchParams(BC.toQuery(S, view())); if (BACK) q.set('bk', BACK); history.replaceState(history.state, '', location.pathname + '?' + q.toString()); } catch (e) {} }, 400); }

  /* ---------- 누름 ---------- */
  function bindShell() {
    $('bmR1').addEventListener('click', e => {
      const lb = e.target.closest('#bmLb button'); if (lb) { S.lb = lb.dataset.v; controls(); render(); if (CARD) openCard(CARD); saveUrl(); return; }
      const ty = e.target.closest('[data-ty]'); if (ty) { const k = ty.dataset.ty; S.types[k] = !S.types[k]; S.xi = false;   // 종류를 직접 바꾸면 지도에서 넘어온 '공장·창고 빼기'(xi)도 풂
        if (!S.types.c && !S.types.g) S.types[k === 'c' ? 'g' : 'c'] = true; controls(); legend(); render(); if (CARD) openCard(CARD); saveUrl(); }
    });
    $('fil').addEventListener('click', e => { const bs = e.target.closest('#bmBs button'); if (bs) { S.bs = bs.dataset.v; controls(); render(); if (CARD) openCard(CARD); saveUrl(); } });
    $('fil').addEventListener('change', e => {
      const t = e.target, v = t.value;
      if (t.id === 'bmYr') S.yr = v === '0' && !LAND() ? 0 : (+v || BC.defYr(S.k)); else if (t.id === 'bmPr') S.pr = v; else if (t.id === 'bmAr') S.ar = v; else if (t.id === 'bmUs') { S.us = v; S.xi = false; } else if (t.id === 'bmJm') S.jm = v; else return;
      controls(); render(); if (CARD) openCard(CARD); saveUrl();
    });
    $('zin').onclick = () => MAP && MAP.zoomBy(1); $('zout').onclick = () => MAP && MAP.zoomBy(-1);
    $('me').onclick = () => { if (!navigator.geolocation) return toast('이 기기에서는 내 위치를 쓸 수 없어요'); navigator.geolocation.getCurrentPosition(p => MAP && MAP.setView(p.coords.latitude, p.coords.longitude, 15), () => toast('내 위치를 가져오지 못했어요'), { timeout: 8000 }); };
    $('mstat').addEventListener('click', e => { if (!e.target.closest('.mchip')) return; if ($('mpop').hidden) popOpen(); else popClose(); });
    $('mpop').addEventListener('click', e => { if (e.target.closest('.x')) popClose(); });
    $('legend').addEventListener('click', e => { if (e.target.closest('.lgpill')) { LGM = true; legend(); } else if (e.target.closest('.lgx')) { LGM = false; legend(); } });
    document.addEventListener('pointerdown', e => { if ($('mpop') && !$('mpop').hidden && !e.target.closest('#mpop,#mstat')) popClose(); if (LGM && !e.target.closest('#legend')) { LGM = false; legend(); } }, true);
    $('bmGrab').onclick = () => setSheet(SHEET === 'peek' ? 'half' : SHEET === 'half' ? 'full' : 'peek');
    $('bmHd').addEventListener('click', () => { if (innerWidth < 900 && SHEET === 'peek') setSheet('half'); });
    if ($('bmCol')) $('bmCol').onclick = () => { document.body.classList.add('bm-col-on'); layout(); };
    if ($('bmOpen')) $('bmOpen').onclick = () => { document.body.classList.remove('bm-col-on'); layout(); };
    const setBmFs = on => { document.body.classList.toggle('map-fs', !!on); if ($('bmFullBtn')) $('bmFullBtn').setAttribute('aria-pressed', String(!!on)); LAYK = ''; layout(); if (MAP) { MAP.relayout(); render(); } };
    if ($('mFil')) $('mFil').onclick = () => { MF = !MF; drawMf(); };
    /* 휴대폰 크게 보기: 뒤로 가기 = 작게 보기. 단추·Esc 로 닫으면 쌓은 기록도 한 칸 되돌림(되풀이해도 쌓이지 않음), 앞으로 가기 = 다시 크게 */
    let BIG = false, backing = 0;
    const exitBig = () => { setBmFs(false); if (BIG) { BIG = false; backing++; try { history.back(); } catch (e) { backing--; } } };
    if ($('mapBig')) $('mapBig').onclick = () => { setBmFs(true); if (!BIG) { try { history.pushState({ jms: 1, k: 'big' }, '', location.href); BIG = true; } catch (e) {} } };
    addEventListener('popstate', e => { if (backing) { backing--; return; } const f = !!(e.state && e.state.k === 'big') && innerWidth < 900; if (BIG !== f) { BIG = f; setBmFs(f); } });
    if ($('bmFullBtn')) $('bmFullBtn').onclick = () => setBmFs(!document.body.classList.contains('map-fs'));
    if ($('bmFsExit')) $('bmFsExit').onclick = exitBig;
    addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('map-fs')) exitBig(); });
    let y0 = null;   // 손가락으로 시트 끌어 올리기·내리기
    const pan = $('bmPanel');
    pan.addEventListener('pointerdown', e => { if (e.target.closest('#bmGrab,#bmHd')) y0 = e.clientY; });
    pan.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (Math.abs(dy) < 30) return;
      setSheet(dy < 0 ? (SHEET === 'peek' ? 'half' : 'full') : (SHEET === 'full' ? 'half' : 'peek')); });
    $('bmBody').addEventListener('click', e => {
      const so = e.target.closest('[data-so]'); if (so) { S.sort = so.dataset.so; drawList(S.lv); return; }
      const ri = e.target.closest('[data-ri]'); if (ri) { const r = ($('bmBody')._rows || [])[+ri.dataset.ri]; if (!r) return;
        if (!r.dong) { MAP.setView(r.lat, r.lng, 13); return; }
        if (MAP.zoom() < 13) MAP.setView(r.lat, r.lng, 14); else MAP.setView(r.lat, r.lng);
        openCard({ g: r.g, dong: r.dong }); return; }
      const bl = e.target.closest('[data-blot]'); if (bl && CARD) { try { sessionStorage.setItem('jdj_parcel_q', [sidoShort(CARD.g), sggName(CARD.g), bl.dataset.bd, bl.dataset.blot].filter(Boolean).join(' ')); } catch (x) {} location.href = SITE + 'parcel/'; return; }
      if (e.target.closest('[data-bdong]') && CARD) { openCard({ g: CARD.g, dong: CARD.dong }); return; }
      if (e.target.closest('#bmBack')) { closeCard(); return; }
      if (e.target.closest('#bmMore')) { CARD.more = true; openCard(CARD); return; }
      if (e.target.closest('#bmShare')) { doShare(); }
    });
    let LW = innerWidth <= 768;
    addEventListener('resize', () => { const w = innerWidth <= 768; if (w !== LW) { LW = w; LGM = false; legend(); } layout(); render(); });   // 크기·글자 배율이 바뀌면 말풍선 자리도 다시
    if (window.ResizeObserver) new ResizeObserver(layout).observe(document.querySelector('.bm-top'));
  }

  /* ---------- 시작 ---------- */
  async function start() {
    shell(); layout();
    const [ix, geo] = await Promise.all([J(DATA + 'bmap/index.json'), J(SITE + 'assets/map-geo.json')]);
    GEO = geo;
    if (!ix || !ix.sgg) { status('상가·건물 지도 자료를 준비하고 있어요. 잠시 뒤 다시 열어 주세요.'); $('bmHd').innerHTML = '<b>지도 자료를 준비하고 있어요</b><small>실거래 자료가 공개되는 대로 이 화면에 보여 드려요.</small>'; return; }
    IDX = ix;
    if (LAND() && !ix.lto) { status('땅 거래 자료를 준비하고 있어요'); }
    const lat = parseFloat(Q.get('lat')), lng = parseFloat(Q.get('lng')), z = parseInt(Q.get('z'), 10);
    const sel = S.sel ? S.sel.split('|') : null;
    const gc = S.g ? gCenter(S.g) : sel ? gCenter(sel[0]) : null;
    let dc = null;
    if (sel) { const sd = sel[0].slice(0, 2), d = await J(SITE + 'assets/dong/' + sd + '.json'); if (d && d.rows) { DONG[sd] = d.rows; dc = BC.dongCenter(sel[0], sel[1], d.rows); } }
    const v = isFinite(lat) && isFinite(lng) && lat > 32 && lat < 39.5 && lng > 124 && lng < 132 ? { lat, lng, zoom: isFinite(z) ? Math.max(7, Math.min(19, z)) : 13 }
      : dc ? { lat: dc.lat, lng: dc.lng, zoom: 15 } : gc ? { lat: gc.lat, lng: gc.lng, zoom: 13 } : { lat: 37.5172, lng: 127.0473, zoom: 13 };
    try { MAP = await window.JDJ_MAPE.create($('map'), v); }
    catch (e) { status('지도를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'); return; }
    document.documentElement.dataset.mapEngine = MAP.kind + (MAP.tiles ? ':' + MAP.tiles : '');
    MAP.onIdle(() => { MOVED = false; render(); saveUrl(); });
    MAP.onMoveStart(() => { MOVED = true; });
    MAP.onTap(() => { popClose(); });
    addEventListener('pointerdown', () => { MOVED = false; }, true);
    layout(); render();
    if (sel) openCard({ g: sel[0], dong: sel[1] });
    if (window.jdjStat) jdjStat('feature_use', { feature: LAND() ? 'map_land' : 'map_bld' });
  }
  window.JDJ_BMAP = { start, isOn: () => /^(bld|land)$/.test(BC.routeQuery(location.search).get('k') || '') };
})();
