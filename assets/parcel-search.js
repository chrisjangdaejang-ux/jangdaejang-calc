/* 지번·도로명 주소로 찾기 공용 칸(대표 2026-12-21 22:40 '지번은 검색하는 것 자체가 없고 동을 누르면 동 전체 시세만' — #493)
   mount(칸, { dong: '회진면'·prefix: '장흥군 회진면' }) → "번지를 아시면 입력해 주세요" 입력칸. 보내면 필지 상세 화면(parcel/)으로.
   개인정보: 입력한 주소는 이 탭 안 sessionStorage(jdj_parcel_q)로만 넘김 — 주소창(URL)·저장소·통계·서버 기록에 남기지 않음.
   쓰는 곳: 최근 실거래 화면(trades/) · 필지 상세(parcel/) · 길잡이·홈 검색창(guide.js — 주소를 적으면 바로 여기로) */
(function (root) {
  'use strict';
  const KEY = 'jdj_parcel_q';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const site = () => JB.SITE;
  const AP = () => root.JDJ_APARCEL;
  function loadAP() {
    if (AP()) return Promise.resolve(AP());
    return new Promise(res => { const s = document.createElement('script'); s.src = site() + 'assets/asst-parcel.js?v=8'; s.onload = () => res(AP()); s.onerror = () => res(null); document.head.appendChild(s); });
  }
  /** 주소 한 줄 → 필지 상세 화면으로(주소는 탭 안에만) */
  function go(addr) { try { root.sessionStorage.setItem(KEY, String(addr).slice(0, 100)); } catch (e) {} root.location.href = site() + 'parcel/'; }
  function take() { try { return root.sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  const CSS = '.psq{background:var(--brand-soft,#E5F5EF);border:1px solid var(--brand-line,#B8DDD0);border-radius:14px;padding:12px 14px;margin:12px 0;color:var(--text,#192D32)}.psq b{display:block;font-size:15px;color:var(--brand-strong,#096F55);margin-bottom:6px;word-break:keep-all}'
    + '.psq form{display:flex;gap:8px;flex-wrap:wrap}.psq input{flex:1 1 220px;min-width:0;max-width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border:1.5px solid var(--brand-line,#B8DDD0);border-radius:10px;min-height:46px;background:#fff;color:var(--text,#192D32)}'
    + '.psq input:focus{outline:none;border-color:var(--brand,#087F60);box-shadow:0 0 0 3px var(--focus-soft,rgba(8,127,96,.16))}'
    + '.psq button{font:inherit;font-weight:800;font-size:15px;border:0;border-radius:10px;background:var(--brand,#087F60);color:#fff;padding:0 16px;min-height:46px;cursor:pointer}.psq button:hover{background:var(--brand-strong,#096F55)}.psq p{margin:6px 0 0;font-size:13px;color:var(--text-sub,#4A5E63);word-break:keep-all}.psq .er{color:var(--up,#C92A2A);font-weight:700}';
  function mount(el, o) {
    o = o || {};
    if (!el || el.querySelector('.psq') || document.querySelector('.psq')) return;
    if (!document.getElementById('psqCss')) { const st = document.createElement('style'); st.id = 'psqCss'; st.textContent = CSS; document.head.appendChild(st); }
    const pre = String(o.prefix || '').trim();
    const box = document.createElement('div'); box.className = 'psq';
    box.innerHTML = `<b>${o.title || '번지를 아시면 입력해 주세요 — 아파트·빌라·상가·건물·공장·토지까지 필지·건물 상세를 바로 보여 드려요'}</b><form><input type="text" inputmode="text" autocomplete="off" aria-label="지번 또는 도로명 주소" placeholder="${pre ? `예: ${pre} 123-4` : '예: 장흥군 회진면 회진리 123-4 · 회진로 400-1'}"><button type="submit">필지 상세 보기</button></form><p>건물명이 없으면 동·리 + 지번(○○동·리 123-4)이나 도로명 주소로 찾아요. 적은 주소는 이 화면 안에서만 쓰고 저장하지 않아요.</p>`;
    const inp = box.querySelector('input'), msg = box.querySelector('p');
    if (pre) inp.value = pre + ' ';
    box.querySelector('form').addEventListener('submit', async ev => {
      ev.preventDefault();
      let v = String(inp.value || '').replace(/\s+/g, ' ').trim();
      if (pre && /^(산\s*)?\d/.test(v)) v = pre + ' ' + v;   // 번지만 적어도 앞 동·리 이름을 붙여
      const A = await loadAP(), p = A ? A.parse(v) : null;
      if (!p) { msg.className = 'er'; msg.textContent = '주소로 읽지 못했어요. 시·군·구와 동·리 이름, 번지를 함께 적어 주세요(예: 장흥군 회진면 회진리 123-4).'; inp.focus(); return; }
      go(p.addr);
    });
    if (o.afterEl) o.afterEl.insertAdjacentElement('afterend', box); else if (o.before && el.firstChild) el.insertBefore(box, el.firstChild); else el.appendChild(box);
    return box;
  }
  /** 검색 화면 공용(지도·내 집·원룸·전월세·분양·토지·상가·건물·아파트·통계): 첫 제목(h1) 바로 아래에 칸 하나 */
  function auto() { const h = document.querySelector('main h1, h1'); if (!h) return; mount(h.parentNode, { afterEl: h, title: '번지를 아시면 입력해 주세요 — 지번·도로명 주소로 그 필지·건물 상세를 바로 보여 드려요' }); }
  /** 다른 검색칸(지도 등)에 적은 말이 지번·도로명 주소면 필지 상세로 — 아니면 false(그 칸 원래 검색 그대로) */
  async function tryGo(v) { v = String(v || ''); if (!/[가-힣](동|리|가|로|길)\s*(산\s*)?\d/.test(v)) return false; const A = await loadAP(), p = A && A.want(v); if (!p) return false; go(p.addr); return true; }
  /** 검색칸 하나에 붙이기: Enter 를 누른 말이 주소면 필지 상세로 */
  function hook(inp) { if (!inp || inp._psq) return; inp._psq = 1; inp.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || ev.isComposing) return; const v = inp.value; if (!/[가-힣](동|리|가|로|길)\s*(산\s*)?\d/.test(v)) return; if (typeof root.JDJ_PSEARCH_SKIP === 'function' && root.JDJ_PSEARCH_SKIP(v)) return;   /* 화면이 먼저 처리할 말(지도: '동 + 번지'는 건물부터 — 대표 12/25 13:17) */ ev.preventDefault(); ev.stopImmediatePropagation(); tryGo(v); }, true); }
  const API = { mount, go, take, auto, tryGo, hook, KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_PSEARCH = API;
})(typeof window !== 'undefined' ? window : globalThis);
