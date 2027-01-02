/* 전월세 ↔ 매매 화면을 옮겨 다닐 때 고른 집 지키기(2027-01-02, calc #654)
   넘어간 화면의 공개 자료에 그 집이 없으면 집 이름·지역을 그대로 두고 '이 자료에서 찾지 못했다'고 밝힌다.
   이름이 다른 건물(같은 지번이라도)은 그 집인 것처럼 보여 주지 않고, 누를 수 있는 '다른 건물'로만 안내한다. 파일을 못 받은 것과도 나눠 말한다. */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const flat = s => String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, '').replace(/[‐‑‒–—−]/g, '-');   // 전각 괄호·숫자·로마자·띄어쓰기·줄표를 먼저 한 모양으로(#1049)
  const noName = n => !flat(n) || /^\(?산?[\d\-]+\)?$/.test(flat(n));        // '(89-38)'처럼 지번만 적힌 이름
  const realJibun = j => /^산?\d+(-\d+)?$/.test(String(j || ''));                                   // '가'처럼 번호가 아닌 지번(지구 표시)은 같은 땅이라는 뜻이 아님
  /** 띄어쓰기·괄호·기호와 이름 뒤에 붙은 같은 지번 '(68-22)'만 무시. 동·차수·A/B 같은 글자는 그대로 비교 */
  function norm(n, jibun) { let s = flat(n); const j = flat(jibun); if (j) s = s.split('(' + j + ')').join(''); return s.replace(/[()\[\].,·_]/g, '').toLowerCase(); }
  const same = (a, b, jibun) => noName(a) && noName(b) ? true : !noName(a) && !noName(b) && norm(a, jibun) === norm(b, jibun);
  /** list = [{key, dong, jibun, name}], want = {key, dong, jibun, name} → {hit: key|null, lot: 같은 지번의 이름 다른 건물[]} */
  function find(list, want) {
    const ex = list.find(x => x.key === want.key); if (ex) return { hit: ex.key, lot: [] };
    const lot = realJibun(want.jibun) ? list.filter(x => x.dong === want.dong && flat(x.jibun) === flat(want.jibun)) : [], s = lot.filter(x => same(x.name, want.name, want.jibun));
    return s.length === 1 ? { hit: s[0].key, lot: [] } : { hit: null, lot };
  }
  const NM = { a: '단지', v: '건물', o: '건물', d: '동네' }, DATA = { sale: '매매', rent: '전월세' };
  /** o = {kind, to:'sale'|'rent', name, region, dong, jibun, lost, back:주소, came:다른 화면에서 왔는지, lot:[{key,label,sub}], near:[…], nearN} */
  function html(o) {
    const w = NM[o.kind] || '건물', d = DATA[o.to], bk = o.to === 'sale' ? '전월세' : '매매', nm = noName(o.name) ? [o.dong, realJibun(o.jibun) ? o.jibun : ''].filter(Boolean).join(' ') : o.name;
    const bt = x => `<button type="button" data-bmk="${esc(x.key)}"><b>${esc(x.label)}</b><small>${esc(x.sub || '')}</small></button>`;
    return `<div class="panel bmiss" role="status"><h2>${esc(nm)}</h2><p class="bm-loc">${esc([o.region, o.dong, realJibun(o.jibun) ? o.jibun : ''].filter(Boolean).join(' '))}</p>
      <p class="bm-t"><b>${o.lost ? `${d} 자료를 불러오지 못했어요` : `공개 ${d} 자료에서 이 ${w === '동네' ? '동네를' : w === '단지' ? '단지를' : '건물을'} 찾지 못했어요`}</b></p>
      <p class="bm-s">${o.lost ? '연결이 잠시 불안정해요. 거래가 없다는 뜻이 아니에요. 잠시 뒤 다시 열어 주세요.' : `집예보가 공개하는 최근 ${d} 자료 기준이에요. ${d === '매매' ? '거래' : '계약'}가 한 번도 없었다는 뜻은 아니에요.`}</p>
      <div class="bm-act">${o.lost ? '<button type="button" class="bm-btn" data-bmr="1">다시 불러오기</button>' : ''}${o.back ? `<a class="bm-btn" href="${esc(o.back)}">${o.came ? `${bk}로 돌아가기` : `${bk} 자료에서 찾아보기`}</a>` : ''}</div>
      ${o.lot && o.lot.length ? `<h3>${esc(o.lotT || `같은 지번에 있는 이름이 다른 ${w}`)}</h3><p class="bm-s">같은 집인지 확인하지 못해 바로 열지 않았어요.</p><div class="bm-l">${o.lot.slice(0, 5).map(bt).join('')}</div>` : ''}
      ${o.near && o.near.length ? `<h3>동네 참고: ${esc(o.dong)}의 다른 ${w} ${Number(o.nearN || o.near.length).toLocaleString('ko-KR')}곳</h3><p class="bm-s">위 집의 시세가 아니에요.</p><div class="bm-l">${o.near.slice(0, 5).map(bt).join('')}</div>` : ''}</div>`;
  }
  const CSS = '.bmiss{scroll-margin-top:150px}.bmiss h2{margin:0}.bmiss h3{font-size:16px;margin:18px 0 2px}.bm-loc{margin:4px 0 12px;color:#4E5968;font-size:14.5px}.bm-t{margin:0;font-size:16.5px}.bm-s{margin:4px 0 0;color:#4E5968;font-size:14.5px;line-height:1.55}'
    + '.bm-act{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.bmiss .bm-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border:0;border-radius:12px;background:var(--brand,#087F60);color:#fff;font:inherit;font-size:15.5px;font-weight:700;text-decoration:none;cursor:pointer}'
    + '.bm-l{display:grid;gap:8px;margin-top:8px}.bm-l button{min-height:48px;padding:10px 14px;border:1px solid #D1D6DB;border-radius:12px;background:#fff;color:#191F28;font:inherit;text-align:left;cursor:pointer;overflow-wrap:anywhere}.bm-l small{display:block;color:#4E5968;font-size:13.5px}';
  /** box 에 그리고 단추 연결. pick(key) = 다른 건물 열기, retry() = 다시 받기 */
  function mount(box, o, pick, retry) {
    if (!document.getElementById('bmiss-css')) { const s = document.createElement('style'); s.id = 'bmiss-css'; s.textContent = CSS; document.head.appendChild(s); }
    box.hidden = false; box.innerHTML = (o.bar || '') + html(o);
    box.querySelectorAll('[data-bmk]').forEach(b => { b.onclick = () => pick(b.dataset.bmk); });
    const r = box.querySelector('[data-bmr]'); if (r) r.onclick = () => (retry ? retry() : location.reload());
    /* 위에 붙어 있는 머리줄·길 안내 줄에 집 이름이 가리지 않게 여백(scroll-margin)을 두고 맞춤 — 길 안내 줄은 늦게 생길 수 있어 한 번 더 */
    const el = box.querySelector('.bmiss'), go = () => { try { if (el.isConnected) el.scrollIntoView({ block: 'start' }); } catch (e) {} }; go();
    if (root.requestAnimationFrame) root.requestAnimationFrame(go);
    if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'bld_miss', spot: o.to + '_' + o.kind + (o.lost ? '_lost' : '') }); } catch (e) {}
  }
  const API = { find, same, noName, html, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_BMISS = API;
})(typeof window !== 'undefined' ? window : globalThis);
