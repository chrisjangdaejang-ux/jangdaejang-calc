/* 나열된 부동산 → 그 부동산의 상세 화면(대표 2027-01-02 09:15 · engine #176) — 한 곳
   도구는 표·목록의 줄마다 '어느 부동산인지'(place)를 r.places 로 넘기고(줄 수·순서 = r.tbl.rows), 화면은 그 정보로만 이름을 이어요. 글자로 단지를 짐작하지 않음.
   place = { k 종류, g 시군구 코드, gu 시군구 이름, d 읍·면·동, j 지번(공개 자료 그대로 — 가린 지번은 별표째), n 이름, b 면적대, a 전용㎡, sd 시·도 id, deal 's'|'j'|'w', from·to 기간, id 구역·공고 번호 } 또는 null(부동산이 아닌 줄)
   도착 화면: 아파트·오피스텔·빌라 → 내 집 시세(mine/ — 그래프·거래 목록), 전월세만 있는 줄 → 전월세 시세(jeonse/), 상가 한 칸(지번 공개) → 내 집 시세 상가 탭의 그 건물(mine/?t=c), 공장·창고 호실(지번 공개) → 그 지번 거래(trades/?j=),
     청약 공고 → 분양 화면의 그 공고(bunyang/?no=), 정비구역 → 구역 화면(villa/z/)
   그 물건을 특정할 수 없으면(지번을 가린 거래·동네 평균) 이름을 잇지 않음(대표 1/2 09:42 '목록 화면으로 가는 것은 정상이 아님') — { href:'', why 까닭, area 동네 거래 화면 }. 동네 거래 보기는 이름과 따로 둠
   r.places 는 AI 에게 보내지 않음(llm-gateway slimJSON 은 value·basis·asOf·assume 만 보냄) — 비용이 늘지 않음 */
(function (root) {
  'use strict';
  const enc = encodeURIComponent, S = x => String(x == null ? '' : x).trim(), G5 = /^\d{5}$/;
  const TLK = { house: 'house', bldg: 'bldg', building: 'bldg', comm: 'comm', shop: 'comm', indu: 'indu', factory: 'indu', land: 'land', presale: 'presale' };   // place 종류 → 거래 목록(trade-list KINDS) 종류
  const masked = j => /[*＊]/.test(S(j)), open = j => /^(산\s*)?\d+(-\d+)?$/.test(S(j));
  const tl = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  const q = o => Object.keys(o).filter(k => o[k] != null && o[k] !== '').map(k => k + '=' + enc(o[k])).join('&');
  /** place → { href, paddr } · 이을 수 없으면 { href:'' } */
  function linkOf(p) {
    const no = { href: '' }; if (!p || typeof p !== 'object') return no;
    const k = S(p.k), g = S(p.g), d = S(p.d), j = S(p.j), n = S(p.n), rent = p.deal === 'j' || p.deal === 'w';
    if (k === 'zone') return p.id ? { href: `villa/z/${enc(S(p.id))}/` } : no;
    if (k === 'cy') return p.past ? { href: '', why: '지난 청약 결과' } : /^\d{6,14}$/.test(S(p.id)) ? { href: 'bunyang/?' + q({ no: S(p.id), from: 'asst' }) } : no;
    if (!G5.test(g)) return no;
    if (k === 'apt' && n) {
      if (rent) return { href: 'jeonse/?' + q({ k: 'a', g, d: [g, d, j, n].join('|'), b: S(p.b), from: 'asst' }) };   // 전월세로 물은 줄은 전월세 거래·그래프 화면(매매가 없는 단지도 있음)
      return { href: 'mine/?' + q({ sd: /^s\d{2}$/.test(S(p.sd)) ? p.sd : '', d: [g, d, j, n].join('|'), b: S(p.b), a: +p.a > 0 ? Math.round(+p.a * 100) / 100 : '', from: 'asst' }) };
    }
    if (rent && (k === 'offi' || k === 'villa') && d && open(j)) return { href: 'jeonse/?' + q({ k: k === 'offi' ? 'o' : 'v', g, d: [d, j, n].join('|'), b: S(p.b), from: 'asst' }) };   // 매매 없이 전월세만 있는 건물을 내 집 시세로 보내면 빈 화면(1/2 제주 포레팰리스)
    if (k === 'offi' && d && (open(j) || n)) return { href: 'mine/?' + q({ t: 'o', og: g, ob: d + '|' + (open(j) ? j : '#' + n), from: 'asst' }) };
    if (k === 'villa' && d && open(j)) return { href: 'mine/?' + q({ t: 'v', vg: g, vb: [d, j, n].join('|'), from: 'asst' }) };
    if (/^(comm|shop)$/.test(k) && open(j) && d) return { href: 'mine/?' + q({ t: 'c', cg: g, cb: d + '|' + j, from: 'asst' }) };   // 상가 건물: 공개 자료로 그 건물 거래·그래프(대장·토지는 그 화면 단추로)
    const tk = k === 'villa' ? 'villa' : k === 'offi' ? 'offi' : k === 'apt' ? 'apt' : TLK[k], T = tl();
    if (!tk || !T || !T.href || !T.KINDS[tk]) return no;
    const gu = S(p.gu).split(' ').pop(), h = T.href(tk, { g, gu, dong: /^[가-힣0-9· ]{1,20}$/.test(d) ? d : '', name: k === 'presale' ? n : '', from: p.from, to: p.to });
    if (open(j) && d && /^(house|bldg|indu|land)$/.test(tk)) { const hj = T.href(tk, { g, gu, dong: d, j }); if (hj) return { href: hj }; }   // 지번이 공개된 공장·창고 등: 그 지번 거래만 거른 목록·그래프(기간은 전체 — 거래가 드묾)
    if (k === 'presale' && n && d && h) return { href: h };   // 분양권: 그 단지 이름으로 거른 거래·그래프 화면(지번 자료 없음)
    const why = p.avg || k === 'land' && !j ? '동네 평균' : masked(j) || !j ? '지번 비공개' : !p.gu ? '시·군·구 확인 중' : '단지 화면 없음';
    return { href: '', why, area: h && d ? h : '' };
  }
  /** 도구 결과에 주소 붙이기: r.places(표 줄 순서) → r.tbl.hrefs·paddrs. 도구가 이미 준 주소는 그대로 */
  function wire(r) {
    const P = r && Array.isArray(r.places) ? r.places : null, T = r && r.tbl; if (!P || !T || !Array.isArray(T.rows)) return r;
    if (P.length !== T.rows.length) { r.place_gap = `줄 ${T.rows.length} · 부동산 ${P.length}`; return r; }
    const L = P.map(linkOf), H = Array.isArray(T.hrefs) ? T.hrefs : [], A = Array.isArray(T.paddrs) ? T.paddrs : [];
    T.whys = L.map((x, i) => (H[i] ? '' : x.why || '')); T.areas = L.map((x, i) => (H[i] ? '' : x.area || ''));
    T.hrefs = L.map((x, i) => H[i] || x.href); T.paddrs = L.map((x, i) => (H[i] ? A[i] || '' : x.paddr || ''));
    return r;
  }
  /** 답에 실을 짧은 목록(AI 가 글·표로 다시 쓴 이름을 잇기 위한 것) — 도구가 준 부동산만, 주소가 같은 것은 하나로 */
  function compact(results) {
    const out = [], seen = new Set();
    (results || []).forEach(x => { const r = x && (x.r || x); if (!r || r.ok === false || !r.ok) return;
      [].concat(r.places || [], r.places_more || []).forEach(p => { const l = linkOf(p); if (!l.href) return; const key = l.href + '|' + (l.paddr || ''), n = S(p.n), j = masked(p.j) || !n ? S(p.j) : ''; if ((!n && !j) || seen.has(key) || out.length >= 60) return;
        seen.add(key); out.push(Object.assign({ n, d: S(p.d), gu: S(p.gu), a: +p.a > 0 ? Math.round(+p.a * 10) / 10 : 0, u: l.href }, j ? { j } : {}, l.paddr ? { pa: l.paddr } : {})); }); });
    return out;
  }
  const W = '가-힣A-Za-z0-9', esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const rx = n => S(n).replace(/[＊*]+/g, m => '＊'.repeat(m.length)).replace(/\s+/g, '').split('').map(c => (c === '＊' ? '[＊*]' : esc(c))).join('\\s*');
  /* 숫자 바로 뒤 별표는 가린 지번(굵은 글씨가 열려 있지 않을 때) — 굵은 글씨 표시로 지우지 않음 */
  const maskOf = s => s.replace(/(\d)(\*+)/g, (m, d, st, i) => ((s.slice(0, i).match(/\*\*/g) || []).length % 2 ? m : d + '＊'.repeat(st.length)));
  const plain = s => maskOf(S(s)).replace(/\*\*(?=[^*\s]|\s|$)/g, '').replace(/\s+/g, ' ');
  /** 줄 글(칸들을 이은 것)이 목록의 부동산 정확히 하나를 가리키면 그것, 아니면 null. 같은 이름이 여럿이거나 줄의 동·구가 다르면 잇지 않음 */
  function match(text, places) {
    const t = plain(text); if (!t || !Array.isArray(places) || !places.length) return null;
    const has = w => w && new RegExp(`(^|[^${W}])${rx(w)}(?![${W}＊*])`).test(t);
    let C = places.filter(p => (p.n ? S(p.n).length >= 2 && has(p.n) : p.j && p.d && has(p.d) && has(p.j)));
    /* 더 긴 이름이 맞으면 그 안의 짧은 이름은 뺌('현대' ⊂ '현대 2차') */
    C = C.filter(p => !C.some(o => o !== p && o.n && p.n && o.n !== p.n && o.n.replace(/\s/g, '').indexOf(p.n.replace(/\s/g, '')) >= 0 && o.n.length > p.n.length));
    if (!C.length) return null;
    /* 줄에 적힌 동·구가 그 부동산과 다르면 다른 부동산(단지 이름 자체에 든 글자는 빼고 봄) */
    const rest = C[0].n ? t.replace(new RegExp(rx(C[0].n), 'g'), ' ') : t, dw = rest.match(/[가-힣]{1,5}\d{0,2}(?:동|읍|면|리|\d가)(?![가-힣])/g) || [], gw = rest.match(/[가-힣]{1,4}(?:시|군|구)(?![가-힣])/g) || [];
    const okD = p => !dw.length || dw.some(w => S(p.d).split(' ').some(x => x === w)) || !dw.some(w => places.some(o => S(o.d).split(' ').indexOf(w) >= 0) || /^[가-힣]{2,4}(동|읍|면)$/.test(w)), okG = p => !gw.length || !p.gu || gw.some(w => S(p.gu).split(' ').indexOf(w) >= 0) || !gw.some(w => /^[가-힣]{2,4}(군|구)$/.test(w));
    C = C.filter(p => okD(p) && okG(p));
    const one = L => (new Set(L.map(p => p.u + '|' + (p.pa || ''))).size === 1 ? L[0] : null);
    if (one(C)) return C[0]; if (!C.length) return null;
    const keep = f => { const L = C.filter(f); if (L.length) C = L; };
    keep(p => p.d && dw.indexOf(S(p.d).split(' ').pop()) >= 0); keep(p => p.gu && gw.indexOf(S(p.gu).split(' ').pop()) >= 0);
    const ar = (t.match(/(\d{2,3}(?:\.\d+)?)\s*㎡/g) || []).map(parseFloat); if (ar.length) keep(p => p.a && ar.some(v => Math.abs(v - p.a) < 1));
    return one(C);
  }
  /** 이미 안전하게 바꾼 HTML 조각 안의 이름을 링크로(태그·속성은 건드리지 않음) — 못 찾으면 그대로 */
  function wrap(html, p, e, href) {
    const re = new RegExp(`(^|[^${W}])(${rx(e(p.n || p.j))})(?![${W}＊*])`); let done = false;
    return String(html).split(/(<[^>]+>)/).map(s => { if (done || s[0] === '<') return s; const m = re.exec(s); if (!m) return s; done = true; const i = m.index + m[1].length;
      return s.slice(0, i) + `<a class="hy-tgo" href="${e(href ? href(p.u) : p.u)}"${p.pa ? ` data-paddr="${e(p.pa)}"` : ''} data-track="asst_md_go">${m[2]}\u00a0›</a>` + s.slice(i + m[2].length); }).join('');
  }
  /** 표 첫 칸(이름): 주소가 있으면 링크, 특정할 수 없으면 까닭 + [동네 거래 보기] — 규칙 답 표(trade-list foldHtml)용. 비서 답은 answer-render tblH 가 같은 규칙 */
  function nameCell(T, k, inner, e, href) {
    const at = (x, n) => S(Array.isArray(x) ? x[n] : ''), u = at(T.hrefs, k), pa = u === 'parcel/' ? at(T.paddrs, k) : '', w = at(T.whys, k), ar = at(T.areas, k), H = href || (x => x);
    if (u && (u !== 'parcel/' || pa) && /^[a-z][a-z0-9_%.\/-]*\/(\?[^"<>\s]*)?$/i.test(u)) return `<a class="hy-tgo" href="${e(H(u))}"${pa ? ` data-paddr="${e(pa)}"` : ''} data-track="asst_tbl_go">${inner}\u00a0›</a>`;
    return inner + (w ? `<small class="tl-sub">${e(w)}</small>` : '') + (/^trades\/\?[^"<>\s]*$/.test(ar) ? `<a class="hy-area" href="${e(H(ar))}" data-track="asst_tbl_area">동네 거래 보기</a>` : '');
  }
  /** 문장(이미 안전한 HTML) 속 이름 — places 에 있는 이름만, 같은 이름이 여럿이면 문장 안 동·구로 하나가 될 때만, 이름마다 처음 한 번. 링크 안 글자는 건드리지 않음 */
  function wrapText(html, places, e, href) {
    if (!Array.isArray(places) || !places.length || !html) return html;
    const txt = String(html).replace(/<[^>]+>/g, ' '), G = {}; places.forEach(p => { if (p && p.n && S(p.n).length >= 2) (G[p.n] = G[p.n] || []).push(p); });
    let out = String(html);
    Object.keys(G).sort((a, b) => b.length - a.length).forEach(n => { let L = G[n]; const m = new RegExp(`(^|[^${W}])${rx(e(n))}(?![${W}])|(^|[^${W}])${rx(e(n))}(?=은|는|이|가|을|를|의|과|와|도|에|로|보다|까지|부터|예요|이에요|입니다|·)`).exec(txt); if (!m) return;
      const near = txt.slice(Math.max(0, m.index - 40), m.index + n.length + 30), dw = near.match(/[가-힣]{1,5}\d{0,2}(?:동|읍|면|리|\d가)(?![가-힣])/g) || [], gw = near.match(/[가-힣]{1,4}(?:군|구)(?![가-힣])/g) || [];
      const hit = L.filter(p => dw.some(w => S(p.d).split(' ').indexOf(w) >= 0) || gw.some(w => S(p.gu).split(' ').indexOf(w) >= 0));
      if (new Set(L.map(p => p.u)).size > 1) L = hit; if (new Set(L.map(p => p.u)).size !== 1) return;
      const p = L[0], re = new RegExp(`(^|[^${W}])(${rx(e(n))})(?![A-Za-z0-9＊*]|[가-힣](?<!은|는|이|가|을|를|의|과|와|도|에|로|보|까|부|예|입))`); let inA = 0, done = false;
      out = out.split(/(<[^>]+>)/).map(s => { if (s[0] === '<') { if (/^<a[\s>]/i.test(s)) inA++; else if (/^<\/a/i.test(s)) inA--; return s; } if (done || inA) return s; const x = re.exec(s); if (!x) return s; done = true; const i = x.index + x[1].length;
        return s.slice(0, i) + `<a class="hy-tgo hy-tgi" href="${e(href ? href(p.u) : p.u)}"${p.pa ? ` data-paddr="${e(p.pa)}"` : ''} data-track="asst_txt_go">${x[2]}</a>` + s.slice(i + x[2].length); }).join(''); });
    return out;
  }
  /* 이름을 눌러 상세로 갔다가 돌아오면 보던 줄로(뒤로 가기·'내 비서로' 단추 모두) — 누른 주소와 화면 안 높이를 이 탭에만 잠깐 기억하고 한 번 쓰고 지움 */
  const BACK = 'jdj_pl_back';
  function backMount(doc, sel) {
    const W = doc.defaultView; let ss = null; try { ss = W.sessionStorage; } catch (e) { return; }
    const links = () => Array.prototype.slice.call(doc.querySelectorAll(sel + ' a.hy-tgo, ' + sel + ' a.hy-area'));
    doc.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a.hy-tgo,a.hy-area'); if (!a || !a.closest(sel)) return; const L = links(), h = a.getAttribute('href'), same = L.filter(x => x.getAttribute('href') === h && x.textContent === a.textContent);
      try { ss.setItem(BACK, JSON.stringify({ h, t: a.textContent, i: same.indexOf(a), top: Math.round(a.getBoundingClientRect().top), at: Date.now() })); } catch (e) { /* 저장 막힘 */ } }, true);
    let B = null; try { B = JSON.parse(ss.getItem(BACK) || 'null'); ss.removeItem(BACK); } catch (e) { B = null; }
    if (!B || Date.now() - B.at > 36e5) return;
    let n = 0, used = false; const stop = () => { used = true; }; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(k => W.addEventListener(k, stop, { once: true, passive: true }));
    const go = () => { if (used || n++ > 40) return; const same = links().filter(x => x.getAttribute('href') === B.h && x.textContent === B.t), a = same[Math.min(Math.max(0, B.i), same.length - 1)];
      if (a) { const d = a.getBoundingClientRect().top - Math.min(Math.max(80, B.top), W.innerHeight - 160); if (Math.abs(d) > 4) W.scrollBy(0, d); }   // 대화가 늦게 그려지며 맨 아래로 내려가는 동안 몇 번 더 맞춤(사람이 움직이면 그만)
      W.setTimeout(go, 150); };
    go();
  }
  const API = { wrapText, backMount, nameCell, linkOf, wire, compact, match, wrap, masked };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_PLINK = API;
})(typeof window !== 'undefined' ? window : globalThis);
