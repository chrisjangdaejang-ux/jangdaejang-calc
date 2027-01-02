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
  /* 엔진과 같은 면적대 칸(전용㎡) — 거래 한 건의 면적으로 상세 화면의 평형을 고름 */
  const BINS = [[45, '40㎡ 이하'], [55, '49㎡대'], [65, '59㎡대'], [80, '74㎡대'], [90, '84㎡대'], [105, '99㎡대'], [125, '114㎡대'], [150, '135㎡대'], [1e9, '150㎡ 이상']];
  const bandOf = a => (+a > 0 ? BINS.find(b => +a < b[0])[1] : '');
  const EMD1 = /^[가-힣0-9]+(읍|면)$/;
  const RK = { rent: 'apt', orent: 'offi', vrent: 'villa', hrent: 'house' };
  /** 거래 목록(trade-list rowsOf)의 한 줄 → 그 부동산 상세 주소. 전월세 줄은 전월세 상세로. 이을 수 없으면 '' */
  function rowHref(kind, r, g, gu) {
    if (!r) return ''; const k = RK[kind] || kind, rent = !!RK[kind], l = linkOf({ k, g, gu, d: r.dong, j: r.jibun, n: r.name, a: k === 'apt' ? r.area : '', b: k === 'apt' || rent ? bandOf(r.area) : '', deal: rent ? (+r.mon > 0 ? 'w' : 'j') : 's' });
    return (l.href || '').replace(/&from=asst$/, '');
  }
  /** 화면에 적은 부동산 이름 → 그 부동산 상세로 가는 이름(이을 수 없으면 글자 그대로). html 은 이미 글자 처리한 이름, base 는 사이트 처음 주소('../' 등) */
  function a(p, html, base, track) { const h = (linkOf(p).href || '').replace(/&from=asst$/, ''); return h ? `<a class="plk" href="${(base || '') + h.replace(/&/g, '&amp;').replace(/"/g, '%22')}"${track ? ` data-track="${track}"` : ''}>${html}</a>` : html; }
  /** 지번이 없는 목록(모닝 브리핑의 순위·전세가율 등)의 이름: 화면에 보일 때 그 시·군·구 시세 파일에서 같은 동·같은 이름의 단지를 찾아, 지번이 하나로 정해질 때만 이음. 둘 이상이거나 못 받으면 글자 그대로
      nameTag(p, html) 로 적어 두고 fill(칸, 자료 주소, 사이트 주소) 를 부름 */
  const nameTag = (p, html) => (G5.test(S(p.g)) && p.d && p.n ? `<span data-plq="${[p.g, p.d, p.b || '', p.n].map(x => S(x).replace(/[&"<>|]/g, '')).join('|')}">${html}</span>` : html);
  function oneJibun(units, d, n) { const J = new Set((Array.isArray(units) ? units : []).filter(u => u && u[1] === d && S(u[2]).replace(/[&"<>|]/g, '') === n).map(u => S(u[8]))); return J.size === 1 && open([...J][0]) ? [...J][0] : ''; }
  const PF = {};
  function fill(box, data, base) {
    const L = [...box.querySelectorAll('[data-plq]:not([data-pls])')]; if (!L.length || typeof fetch !== 'function') return;
    const go = el => { const [g, d, b, n] = el.getAttribute('data-plq').split('|'); (PF[g] = PF[g] || fetch(data + 'price/' + g + '.json').then(r => (r.ok ? r.json() : Promise.reject(r.status))).catch(e => { delete PF[g]; throw e; })).then(j => { const k = oneJibun(j && j.units, d, n), u = k && j.units.find(x => x[1] === d && S(x[8]) === k), h = k ? (linkOf({ k: 'apt', g, d, j: k, n: u[2], b }).href || '').replace(/&from=asst$/, '') : ''; if (!h || !el.isConnected) { el.setAttribute('data-pls', '2'); return; } const A = document.createElement('a'); A.className = 'plk'; A.href = (base || '') + h; A.setAttribute('data-track', 'name_fill'); while (el.firstChild) A.appendChild(el.firstChild); el.replaceWith(A); }).catch(() => { el.removeAttribute('data-pls'); }); };
    const io = root.IntersectionObserver ? new root.IntersectionObserver(Z => Z.forEach(z => { if (z.isIntersecting) { io.unobserve(z.target); go(z.target); } }), { rootMargin: '250px' }) : null; L.forEach(el => { el.setAttribute('data-pls', '1'); io ? io.observe(el) : go(el); });
  }
  /** 글(요약 한 줄·추천 까닭) 속에 나오는 단지 이름을 잇기: rows = 그 화면이 이미 아는 단지들 [{g, d, n, j?, b?}]. 긴 이름부터, 글마다 한 번, 이미 눌리는 곳은 그대로. 같은 이름이 다른 동에 또 있으면 잇지 않음 */
  function mark(box, rows, data, base) {
    if (!box || typeof document === 'undefined') return; const by = new Map(); (rows || []).forEach(r => { const n = S(r && r.n); if (n.length < 2 || !r.g || !r.d) return; const k = r.g + '|' + r.d; if (!by.has(n)) by.set(n, { k, r }); else if (by.get(n).k !== k || (by.get(n).r && r.j && by.get(n).r.j && S(r.j) !== S(by.get(n).r.j))) by.get(n).r = null; else if (by.get(n).r && r.j && !by.get(n).r.j) by.get(n).r = r; });
    const L = [...by.entries()].filter(x => x[1].r).sort((x, y) => y[0].length - x[0].length); if (!L.length) return;
    const w = document.createTreeWalker(box, 4), T = []; let t; while ((t = w.nextNode())) if (t.parentElement && !t.parentElement.closest('a,button,[data-plq],script,style')) T.push(t);
    T.forEach(t => { const s = t.nodeValue, h = L.find(([n]) => { const i = s.indexOf(n); return i >= 0 && !/[가-힣A-Za-z0-9]/.test(s[i - 1] || ' ') && !/[0-9A-Za-z]/.test(s[i + n.length] || ' '); }); if (!h) return; const n = h[0], i = s.indexOf(n), r = h[1].r, e = n.replace(/&/g, '&amp;').replace(/</g, '&lt;'), x = document.createElement('span'); x.innerHTML = r.j ? a({ k: r.k || 'apt', g: r.g, d: r.d, j: r.j, n, b: r.b }, e, base, 'name_in_text') : nameTag({ g: r.g, d: r.d, n, b: r.b }, e); const m = t.splitText(i); m.nodeValue = s.slice(i + n.length); m.parentNode.insertBefore(x, m); });
    fill(box, data, base);
  }
  /** 공식 목록 rows 에서 시·군·구 코드 g 와 이름이 똑같은 곳이 하나뿐이면 그 번호, 없거나 둘 이상이면 '' (비슷한 이름으로 짐작하지 않음) */
  function uniqueId(rows, g, name, key) { const nz = x => S(x).replace(/\s+/g, ''), n = nz(name), L = new Set(); if (!n) return ''; (Array.isArray(rows) ? rows : []).forEach(x => { if (x && S(x.g) === S(g) && nz(x.n) === n && x[key]) L.add(S(x[key])); }); return L.size === 1 ? [...L][0] : ''; }
  /** 읍·면까지만 알고 어느 리인지 모르면 어떤 종류든(새로 생길 종류도) 한 물건으로 잇지 않음 — 같은 읍·면의 다른 리에 같은 지번·이름이 있을 수 있음(1/2 #1069). 구역·청약 공고는 번호로 정해지므로 그대로 */
  const WHY_RI = '어느 리인지 확인 안 됨';
  /** place → { href, paddr } · 이을 수 없으면 { href:'' }. 링크가 나가는 문은 여기 하나 */
  function linkOf(p) {
    const l = link0(p); if (!l.href || !EMD1.test(S(p.d)) || /^(zone|cy)$/.test(S(p.k))) return l;
    const T = tl(), k = S(p.k), tk = TLK[k] || k, rent = p.deal === 'j' || p.deal === 'w';
    return { href: '', why: WHY_RI, area: (!rent && T && T.href && T.KINDS[tk] && T.href(tk, { g: S(p.g), gu: S(p.gu).split(' ').pop(), dong: S(p.d) })) || '' };
  }
  /** 도구가 미리 만든 주소도 같은 규칙: 주소 속 동이 읍·면뿐인데 지번·단지까지 가리키면 true */
  function noRiHref(h, pa) {
    if (h === 'parcel/') return /(^|\s)[가-힣0-9]+(읍|면)\s+(산\s*)?\d/.test(S(pa));
    const m = /^(?:\.\.\/)*(mine|jeonse|trades|map)\/\?(.*)$/.exec(S(h)); if (!m) return false; let Q; try { Q = new URLSearchParams(m[2]); } catch (e) { return false; }
    if (m[1] === 'trades') return EMD1.test(S(Q.get('d'))) && !!(Q.get('j') || (Q.get('n') && Q.get('x')));
    return ['d', 'ob', 'vb', 'cb'].some(k => { const A = S(Q.get(k)).split('|'); return A.length > 1 && EMD1.test(G5.test(A[0]) ? A[1] : A[0]); });
  }
  /** 상세 주소를 직접 만드는 함수들이 마지막에 거치는 곳: 리를 모르는 읍·면의 물건이면 '' (주소를 만드는 규칙은 여기 하나) */
  const safe = h => (noRiHref(h) ? '' : h);
  /** 도구 결과 전체(바로가기·항목의 상세·지도)에 남은 그런 주소를 비움 — 표가 아닌 칸으로 새던 것(1/2 #1069 예산 찾기·갈아타기 추천) */
  function seal(x, n) {
    if (!x || typeof x !== 'object' || (n = n || 0) > 7) return x;
    if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) { const v = x[i]; if (v && typeof v === 'object') { if (v.t && typeof v.href === 'string' && noRiHref(v.href, v.paddr)) x.splice(i, 1); else seal(v, n + 1); } } return x; }
    for (const k of Object.keys(x)) { const v = x[k]; if (typeof v === 'string') { if (/^(href|detail|map|url|u|mine)$/.test(k) && noRiHref(v, x.paddr)) x[k] = ''; } else if (v && typeof v === 'object' && !/^(places|places_more|hrefs|paddrs)$/.test(k)) seal(v, n + 1); }
    return x;
  }
  function link0(p) {
    const no = { href: '' }; if (!p || typeof p !== 'object') return no;
    const k = S(p.k), g = S(p.g), d = S(p.d), j = S(p.j), n = S(p.n), rent = p.deal === 'j' || p.deal === 'w';
    if (k === 'zone') return p.id ? { href: `villa/z/${enc(S(p.id))}/` } : no;
    if (k === 'cy') return p.lh ? { href: '', why: 'LH 공고 — 아래 원문에서' } : p.past ? { href: '', why: '지난 청약 결과' } : /^\d{6,14}$/.test(S(p.id)) ? { href: 'bunyang/?' + q({ no: S(p.id), from: 'asst' }) } : no;
    if (!G5.test(g)) return no;
    if (k === 'apt' && n && d && open(j)) {   // 동·지번이 확정된 단지만(같은 이름 다른 단지로 가지 않게)
      if (rent) return { href: 'jeonse/?' + q({ k: 'a', g, d: [g, d, j, n].join('|'), b: S(p.b), from: 'asst' }) };   // 전월세로 물은 줄은 전월세 거래·그래프 화면(매매가 없는 단지도 있음)
      return { href: 'mine/?' + q({ sd: /^s\d{2}$/.test(S(p.sd)) ? p.sd : '', d: [g, d, j, n].join('|'), b: S(p.b), a: +p.a > 0 ? Math.round(+p.a * 100) / 100 : '', from: 'asst' }) };
    }
    if (rent && (k === 'offi' || k === 'villa') && d && open(j)) return { href: 'jeonse/?' + q({ k: k === 'offi' ? 'o' : 'v', g, d: [d, j, n].join('|'), b: S(p.b), from: 'asst' }) };   // 매매 없이 전월세만 있는 건물을 내 집 시세로 보내면 빈 화면(1/2 제주 포레팰리스)
    if (rent && (k === 'offi' || k === 'villa' || k === 'apt')) return { href: '', why: '지번 비공개' };   // 전월세 줄은 전월세 상세로만. 지번을 모르면 이름이 같아도 매매 화면으로 보내지 않음(1/2 반례: 학익동 빈 지번 오피스텔 전월세 543건이 매매 상세로)
    if (k === 'offi' && d && open(j)) return { href: 'mine/?' + q({ t: 'o', og: g, ob: d + '|' + j, from: 'asst' }) };
    if (k === 'villa' && d && open(j)) return { href: 'mine/?' + q({ t: 'v', vg: g, vb: [d, j, n].join('|'), from: 'asst' }) };
    if (/^(comm|shop)$/.test(k) && open(j) && d) return { href: 'mine/?' + q({ t: 'c', cg: g, cb: d + '|' + j, from: 'asst' }) };   // 상가 건물: 공개 자료로 그 건물 거래·그래프(대장·토지는 그 화면 단추로)
    const tk = k === 'villa' ? 'villa' : k === 'offi' ? 'offi' : k === 'apt' ? 'apt' : TLK[k], T = tl();
    if (k === 'hrent') return { href: '', why: '지번 비공개', area: T && T.href && T.KINDS.hrent && d && T.href('hrent', { g, gu: S(p.gu).split(' ').pop(), dong: d }) || '' };   // 단독·다가구 전월세는 정부가 지번을 공개하지 않음(1/2 세종 반례: 이름도 까닭도 없는 줄)
    if (!tk || !T || !T.href || !T.KINDS[tk]) return k ? { href: '', why: '단지 화면 없음' } : no;   // 아직 모르는 종류도 말없이 비우지 않음
    const gu = S(p.gu).split(' ').pop(), h = T.href(tk, { g, gu, dong: /^[가-힣0-9· ]{1,20}$/.test(d) ? d : '', name: k === 'presale' ? n : '', exact: k === 'presale' ? 1 : 0, from: p.from, to: p.to });
    if (open(j) && d && /^(house|bldg|indu|land)$/.test(tk)) { const hj = T.href(tk, { g, gu, dong: d, j }); if (hj) return { href: hj }; }   // 지번이 공개된 공장·창고 등: 그 지번 거래만 거른 목록·그래프(기간은 전체 — 거래가 드묾)
    if (k === 'presale' && n && d && h) return { href: h };   // 분양권: 그 단지 이름으로 거른 거래·그래프 화면(지번 자료 없음)
    const why = p.avg || k === 'land' && !j ? '동네 평균' : masked(j) || !j ? '지번 비공개' : !p.gu ? '시·군·구 확인 중' : '단지 화면 없음';
    return { href: '', why, area: h && d ? h : '' };
  }
  /** 도구 결과에 주소 붙이기: r.places(표 줄 순서) → r.tbl.hrefs·paddrs. 도구가 이미 준 주소는 그대로 */
  function wire(r) {
    const P = r && Array.isArray(r.places) ? r.places : null, T = r && r.tbl;
    if (T && Array.isArray(T.hrefs)) T.hrefs.forEach((h, i) => { if (noRiHref(h, Array.isArray(T.paddrs) ? T.paddrs[i] : '')) { T.hrefs[i] = ''; (T.whys = Array.isArray(T.whys) ? T.whys : [])[i] = WHY_RI; } });
    if (!P || !T || !Array.isArray(T.rows)) return r;
    if (P.length !== T.rows.length) { r.place_gap = `줄 ${T.rows.length} · 부동산 ${P.length}`; return r; }
    const L = P.map(linkOf), H = Array.isArray(T.hrefs) ? T.hrefs : [], A = Array.isArray(T.paddrs) ? T.paddrs : [];
    T.whys = L.map((x, i) => (H[i] ? '' : x.why || '')); T.areas = L.map((x, i) => (H[i] ? '' : x.area || ''));
    T.hrefs = L.map((x, i) => H[i] || x.href); T.paddrs = L.map((x, i) => (H[i] ? A[i] || '' : x.paddr || ''));
    return r;
  }
  /** 답에 실을 짧은 목록(AI 가 글·표로 다시 쓴 이름을 잇기 위한 것) — 도구가 준 부동산만, 주소가 같은 것은 하나로 */
  function compact(results) {
    const out = [], seen = new Map();
    (results || []).forEach(x => { const r = x && (x.r || x); if (!r || r.ok === false || !r.ok) return;
      [].concat(r.places || [], r.places_more || []).forEach(p => { const l = linkOf(p); if (!l.href) return; const key = l.href + '|' + (l.paddr || ''), n = S(p.n), j = masked(p.j) || !n ? S(p.j) : '', ar1 = +p.a > 0 ? Math.round(+p.a * 10) / 10 : 0; if (!n && !j) return;
        const old = seen.get(key); if (old) { if (ar1 && old.as.indexOf(ar1) < 0) old.as.push(ar1); if (S(p.b) && old.bs.indexOf(S(p.b)) < 0) old.bs.push(S(p.b)); return; } if (out.length >= 60) return;
        const o = Object.assign({ n, g: S(p.g), d: S(p.d), gu: S(p.gu), a: ar1, as: ar1 ? [ar1] : [], bs: S(p.b) ? [S(p.b)] : [], jb: S(p.j), u: l.href }, p.deal ? { deal: p.deal } : {}, j ? { j } : {}, l.paddr ? { pa: l.paddr } : {}); seen.set(key, o); out.push(o); }); });
    return out;
  }
  const W = '가-힣A-Za-z0-9', esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const rx = n => S(n).replace(/[＊*]+/g, m => '＊'.repeat(m.length)).replace(/\s+/g, '').split('').map(c => (c === '＊' ? '[＊*]' : esc(c))).join('\\s*');
  /* 숫자 바로 뒤 별표는 가린 지번(굵은 글씨가 열려 있지 않을 때) — 굵은 글씨 표시로 지우지 않음 */
  const maskOf = s => s.replace(/(\d)(\*+)/g, (m, d, st, i) => ((s.slice(0, i).match(/\*\*/g) || []).length % 2 ? m : d + '＊'.repeat(st.length)));
  const plain = s => maskOf(S(s)).replace(/\*\*(?=[^*\s]|\s|$)/g, '').replace(/\s+/g, ' ');
  /* ---------- 글이 그 부동산과 어긋나는지(1/2 독립 검증: '부천시 대림이편한세상2차 84㎡'가 제주 139㎡ 상세로 이어지던 것) ----------
     이름이 같아도 글에 적힌 시·도, 시·군·구, 동·리, 지번, 면적이 도구가 준 부동산과 하나라도 다르면 잇지 않음. 지역은 실제 시·도, 시·군·구 이름만 봄('다시'·'가구'를 지역으로 읽지 않게) */
  const SD = [['11', '서울특별시 서울시 서울'], ['26', '부산광역시 부산시 부산'], ['27', '대구광역시 대구시 대구'], ['28', '인천광역시 인천시 인천'], ['12', '전남광주통합특별시 전남광주 전라남도 전남 광주광역시'], ['30', '대전광역시 대전시 대전'], ['31', '울산광역시 울산시 울산'], ['36', '세종특별자치시 세종시 세종'], ['41', '경기도 경기'],
    ['51', '강원특별자치도 강원도 강원'], ['43', '충청북도 충북'], ['44', '충청남도 충남'], ['52', '전북특별자치도 전라북도 전북'], ['47', '경상북도 경북'], ['48', '경상남도 경남'], ['50', '제주특별자치도 제주도 제주']], SDM = {}; SD.forEach(x => x[1].split(' ').forEach(w => { SDM[w] = x[0]; }));
  const GUS = new Set('의성군 중구 보령시 금산군 음성군 청송군 아산시 부안군 서구 용인시 기흥구 익산시 안산시 단원구 강서구 무주군 성남시 분당구 부평구 양천구 중랑구 영동군 창원시 의창구 고성군 고양시 일산동구 서산시 함평군 미추홀구 담양군 진천군 고흥군 화천군 밀양시 과천시 화성시 만세구 남동구 포항시 북구 시흥시 성산구 광명시 신안군 홍천군 경산시 거제시 해남군 광진구 부산진구 상주시 남구 천안시 서북구 옥천군 제물포구 강진군 철원군 동구 의왕시 구미시 마포구 연수구 영광군 장수군 평창군 성주군 논산시 안양시 동안구 전주시 덕진구 구로구 하동군 사하구 동대문구 양구군 영도구 부천시 원미구 문경시 봉화군 의령군 당진시 고령군 대덕구 광주시 완주군 효행구 군산시 금정구 고창군 포천시 오산시 영종구 수정구 공주시 청주시 흥덕구 세종시 평택시 서초구 소사구 오정구 울릉군 동남구 제천시 구리시 강남구 인제군 영월군 만안구 수지구 횡성군 통영시 합천군 동래구 일산서구 수원시 영통구 강릉시 남원시 안동시 창녕군 강화군 사상구 상당구 무안군 청도군 영등포구 동해시 금천구 삼척시 종로구 김해시 증평군 장흥군 계룡시 울진군 가평군 마산회원구 파주시 노원구 용산구 양평군 의정부시 정선군 태안군 원주시 서원구 예천군 제주시 광산구 진해구 남해군 유성구 태백시 영암군 진도군 군위군 서천군 강북구 홍성군 동탄구 함안군 마산합포구 함양군 강동구 거창군 계양구 하남시 중원구 군포시 목포시 병점구 달성군 영주시 칠곡군 예산군 서대문구 충주시 진주시 동두천시 보은군 해운대구 검단구 곡성군 김제시 달서구 남양주시 순천시 울주군 정읍시 보성군 양산시 화순군 양양군 도봉구 덕양구 연제구 단양군 여주시 양주시 경주시 연천군 사천시 김천시 김포시 속초시 상록구 나주시 이천시 장성군 춘천시 완도군 안성시 성동구 청양군 기장군 완산구 권선구 송파구 부여군 영천시 은평구 성북구 여수시 임실군 산청군 동작구 팔달구 처인구 영덕군 청원구 순창군 서해구 수영구 괴산군 진안군 구례군 관악구 광양시 수성구 서귀포시 장안구 옹진군 영양군'.split(' '));
  const JOSA = '(?=[^가-힣]|은|는|이|가|을|를|의|에|도|와|과|로|보|까|부|예|입|쪽|내|$)';
  const RS = new RegExp('(^|[^가-힣])(' + Object.keys(SDM).concat([...GUS], [...GUS].filter(w => /[시군]$/.test(w) && w.length > 2).map(w => w.slice(0, -1))).filter((w, i, L) => L.indexOf(w) === i).sort((x, y) => y.length - x.length).join('|') + ')' + JOSA, 'g');
  const NOTD = /^(이동|변동|활동|운동|자동|행동|작동|공동|노동|부동|유동|감동|충동|진동|파동|협동|합동|수동|능동|가동|시동|동동|전동|태동|약동|격동|소동|반동|연동형|해당동)$/;
  const normJ = j => S(j).replace(/\s+/g, '').replace(/＊/g, '*').replace(/번지$/, '');
  /** 글 t(단지 이름은 뺀 것)와 부동산 p 가 어긋나면 그 까닭, 아니면 '' */
  function clash(t, p) {
    const g = S(p.g), gu = S(p.gu).split(' '), pd = S(p.d).split(' '), pj = normJ(p.jb || p.j); let m;
    RS.lastIndex = 0; while ((m = RS.exec(t))) { const w = m[2]; RS.lastIndex = m.index + m[1].length + w.length;
      if (gu.indexOf(w) >= 0 || gu.indexOf(w + '시') >= 0 || gu.indexOf(w + '군') >= 0) continue;
      if (SDM[w]) { if (g && SDM[w] !== g.slice(0, 2)) return '시·도'; continue; }
      if (S(p.gu)) return '시·군·구'; }
    const rd = /(^|[^가-힣])([가-힣]{1,6}\d{0,2}(?:동\d가|로\d가|동|읍|면|리|\d가))(?![가-힣]*(?:대$))(\s*(산\s*)?\d+[*＊]*(?:-[\d*＊]+)?)?(?=[^가-힣\d]|은|는|이|가|을|를|의|에|도|와|과|로|$)/g;
    while ((m = rd.exec(t))) { const w = m[2], mine = pd.indexOf(w) >= 0, num = m[3] && !/^\s*(㎡|평|억|만|천|층|년|월|일|건|위|세대|차|단지|곳|동|호|%|개|원|\.|,\d)/.test(t.slice(m.index + m[0].length)) ? normJ(m[3]) : '';
      if (!mine) { if (NOTD.test(w) || (/면$/.test(w) && !num && !/^\s*[가-힣]{1,4}리/.test(t.slice(m.index + m[0].length))) || (/리$/.test(w) && !num && !/(읍|면)\s*$/.test(t.slice(0, m.index + m[1].length)))) continue; if (S(p.d)) return '동·리'; continue; }
      if (num && pj && num !== pj) return '지번'; if (num && !pj) return '지번 확인 못 함'; }
    const ar = (t.match(/(^|[^\d.])\d{2,3}(?:\.\d+)?(?=\s*㎡)/g) || []).map(x => parseFloat(x.replace(/^[^\d]/, ''))), as = [].concat(p.as || [], p.a || []).filter(v => +v > 0), bs = [].concat(p.bs || [], p.b || []).map(b => parseInt(b, 10)).filter(v => v > 0);
    if (ar.length && (as.length || bs.length) && !ar.some(v => as.some(x => Math.abs(x - v) < 1) || bs.indexOf(Math.floor(v)) >= 0)) return '면적';
    /* 거래 종류: 글이 말한 것에 그 부동산의 거래 종류가 하나도 없으면 다른 이야기(전세가율은 매매 답에도 나오는 말이라 뺌) */
    const t2 = t.replace(/전세가율|전세가\s*비율|전세\s*비율/g, ' '), sayD = [/매매|매수|매도/.test(t2) ? 's' : '', /전세|전월세/.test(t2) ? 'j' : '', /월세/.test(t2) ? 'w' : ''].filter(Boolean);
    if (p.deal && sayD.length && sayD.indexOf(p.deal) < 0) return '거래 종류';
    return '';
  }
  const idOf = p => p.u + '|' + (p.pa || '');
  /** 줄 글(칸들을 이은 것)이 목록의 부동산 정확히 하나를 가리키면 그것, 아니면 null. 같은 이름이 여럿이거나 줄의 지역·동·지번·면적이 다르면 잇지 않음 */
  function match(text, places) {
    const t = plain(text); if (!t || !Array.isArray(places) || !places.length) return null;
    const has = w => w && new RegExp(`(^|[^${W}])${rx(w)}(?![${W}＊*])`).test(t);
    let C = places.filter(p => (p.n ? S(p.n).length >= 2 && has(p.n) : p.j && p.d && has(p.d) && has(p.j)));
    /* 더 긴 이름이 맞으면 그 안의 짧은 이름은 뺌('현대' ⊂ '현대 2차') */
    C = C.filter(p => !C.some(o => o !== p && o.n && p.n && o.n !== p.n && o.n.replace(/\s/g, '').indexOf(p.n.replace(/\s/g, '')) >= 0 && o.n.length > p.n.length));
    if (!C.length) return null;
    const rest = C[0].n ? t.replace(new RegExp(rx(C[0].n), 'g'), ' | ') : t;
    C = C.filter(p => !clash(rest, p)); if (!C.length) return null;
    const one = L => (new Set(L.map(idOf)).size === 1 ? L[0] : null); if (one(C)) return C[0];
    /* 같은 이름이 여럿: 글에 적힌 동·시·군·구·면적으로 하나가 될 때만 */
    const keep = f => { const L = C.filter(f); if (L.length) C = L; }, says = w => w && new RegExp(`(^|[^가-힣])${rx(w)}(?![가-힣]{2})`).test(rest);
    keep(p => says(S(p.d).split(' ').pop())); keep(p => says(S(p.gu).split(' ').pop()));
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
      /* 그 이름이 놓인 자리만 봄: 같은 문장에서 바로 앞 단지 이름 뒤부터, 이름 뒤는 첫 쉼표·이음말 앞까지 */
      const at = m.index + m[0].indexOf(m[0].replace(/^[^가-힣A-Za-z0-9]/, '')), end = at + n.length, sent = Math.max(txt.lastIndexOf('\n', at - 1), txt.lastIndexOf('. ', at - 1), txt.lastIndexOf('요.', at - 1), txt.lastIndexOf('다.', at - 1)) + 1;
      let from = sent; Object.keys(G).forEach(o => { if (o === n) return; const k = txt.lastIndexOf(o, at - 1); if (k >= from && k + o.length <= at) from = k + o.length; });
      const tail = txt.slice(end, end + 60).split(/,(?!\d)|;|\n|[.]\s|와 |과 |및 |그리고/)[0], near = txt.slice(from, at) + ' | ' + tail;
      L = L.filter(p => !clash(near, p)); if (!L.length) return;
      if (new Set(L.map(idOf)).size > 1) { const says = w => w && new RegExp(`(^|[^가-힣])${rx(w)}(?![가-힣]{2})`).test(near), h = L.filter(p => says(S(p.d).split(' ').pop()) || says(S(p.gu).split(' ').pop())); L = h; }
      if (new Set(L.map(idOf)).size !== 1) return;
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
  const API = { noRiHref, safe, seal, mark, nameTag, oneJibun, fill, a, rowHref, bandOf, uniqueId, clash, wrapText, backMount, nameCell, linkOf, wire, compact, match, wrap, masked };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_PLINK = API;
})(typeof window !== 'undefined' ? window : globalThis);
