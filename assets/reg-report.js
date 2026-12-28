/* 등기부 진단 결과 보고서 — '내가 뗀 등기부 올리기'(assets/reg-upload.js render)가 결과를 그린 뒤 맨 위에 붙여요.
   순서(휴대폰 한 화면 기준): ① 한 줄 결론·기준일·말소 제외 → ② 3영역 신호(집 담보 대출·집주인·소유권, 항목마다 '더보기')
   → ③ 내 보증금 vs 경매 후 남는 돈(우리 실거래 시세로 예상 경매가 자동 추정 + 근거) → ④ 보증금 지키는 3가지 조건
   → ⑤ 최우선변제 자동 판정(지역·담보 설정일 기준, 법령 원문·시행일) → ⑥ 보증보험 가상 심사(HUG·HF·SGI) → ⑦ 전세대출 가상 심사(공적 상품)
   → ⑧ 매물 요약표(건물 용도는 집예보 건축물대장 자료) → ⑨ 쉽게 읽는 등기부(말소 줄 표시·원본 대조) → ⑩ 기준일·재확인·법적 고지
   원칙
   - 등기부 판독은 assets/guard-core.js(parseText·summary·regReport) 결과만 써요. 이 파일은 그리기·계산만(파서 수정 없음).
   - 판독 불가(sum.unsure)·확인 못 함(regReport 항목 lv 'n')이면 그 영역은 '확인 필요' — '양호'·'없어요'·'전액 돌려받아요'로 단정하지 않아요.
   - 서류 글자·이름은 기기 밖으로 보내지 않아요. 시세·건축물대장은 시·군·구 공개 파일(jangdaejang-data)을 통째로 받아 기기 안에서 동·지번을 찾아요
     (주소·동·지번·이름은 요청에 들어가지 않음).
   - 숫자 근거는 화면에 함께: 실거래 건수·기간·자료 기준일, 1평 = 3.3㎡ 환산, 법령 시행일·확인일.
   window.JDJ_REGRPT / node require — 시험 tools/reg-report-test.js */
(function (root) {
  'use strict';
  const PY = 3.305785;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const man = v => { v = Math.round(+v || 0); if (!v) return '0원'; const n = v < 0, a = Math.abs(v), e = Math.floor(a / 10000), r = a % 10000; return (n ? '-' : '') + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const py = a => Math.round(a / PY * 10) / 10;
  const dot = d => { d = String(d || ''); return /^\d{8}$/.test(d) ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d.replace(/-/g, '.'); };
  const LV = { g: '양호', y: '주의', r: '위험', n: '확인 필요' };
  const ICON = { g: '●', y: '▲', r: '■', n: '?' };

  /* ---------- 표제부(어떤 집인지) — 등기부 글자에서 주소·건물 종류·전용면적·대지권만(이름·주민번호 없음) ---------- */
  const USE_RE = /(아파트|오피스텔|다세대주택|연립주택|다가구주택|단독주택|다중주택|공동주택|제[12]종근린생활시설|근린생활시설|업무시설|도시형생활주택|기숙사|노유자시설)/;
  function title(text) {
    const s = String(text == null ? '' : text).replace(/\r/g, '\n');
    const one = s.replace(/\s+/g, ' ');
    const out = { kind: '', addr: '', area: 0, use: '', daeji: null, joint: false };
    const k = /\[\s*(집합건물|건물|토지)\s*\]/.exec(one) || /등기사항(?:전부|일부)증명서[^\n]{0,20}-\s*(집합건물|건물|토지)/.exec(one);
    if (k) out.kind = k[1];
    const h = /\[\s*(?:집합건물|건물|토지)\s*\]\s*(.{4,90}?)\s*(?:고유번호|$)/.exec(one);
    if (h) out.addr = h[1].replace(/\s+/g, ' ').trim();
    /* 전유부분(집합건물) 면적: '( 전유부분의 건물의 표시 )' 다음 처음 나오는 ㎡ */
    const ji = one.search(/전\s*유\s*부\s*분\s*의\s*건\s*물\s*의\s*표\s*시/);
    if (ji >= 0) { const m = /(\d{1,4}(?:\.\d{1,4})?)\s*(?:㎡|m2|m²)/.exec(one.slice(ji, ji + 600)); if (m) out.area = +m[1]; }
    const ti = one.search(/표\s*제\s*부/), gi = one.search(/【\s*갑\s*구\s*】|소\s*유\s*권\s*에\s*관\s*한\s*사\s*항/);
    const head = ti >= 0 ? one.slice(ti, gi > ti ? gi : ti + 3000) : '';
    const u = USE_RE.exec(head.replace(/\s+/g, ''));
    const flat = head.replace(/\s+/g, ''), n2 = !u && /(공장|창고시설|창고|판매시설|숙박시설|위락시설|교육연구시설|의료시설|운동시설|종교시설|문화및집회시설|수련시설)/.exec(flat);
    if (u) out.use = u[1]; else if (n2) out.use = n2[1];
    out.mixed = /아파트|연립주택|다세대주택|오피스텔/.test(flat) && /근린생활시설|업무시설|판매시설/.test(flat);   // 1동에 집과 상가가 함께 있는 건물(주상복합) — 첫 낱말만으로 상가라고 하지 않아요
    if (out.kind === '집합건물') out.daeji = /대\s*지\s*권\s*의\s*(?:목\s*적|표\s*시)|소\s*유\s*권\s*대\s*지\s*권/.test(head) ? true : null;
    out.joint = /공\s*동\s*담\s*보\s*목\s*록|공\s*동\s*담\s*보/.test(one);
    return out;
  }
  /* ⑨ 재구성 문서용: 파서가 나눈 줄(순위번호·접수 날짜)마다 원문에서 '접수번호(제N호)'와 '등기원인 날짜'를 찾아요.
     같은 순위번호·같은 접수 날짜가 원문에 딱 한 번 나올 때만 붙이고, 아니면 비워 둬요(지어내지 않음) */
  const reEsc = v => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function rowExtra(text, reg) {
    const one = String(text == null ? '' : text).replace(/\s+/g, ' ');
    const gi = one.search(/【\s*갑\s*구\s*】|소\s*유\s*권\s*에\s*관\s*한/), ei = one.search(/【\s*을\s*구\s*】|소\s*유\s*권\s*이\s*외/);
    const part = { gap: gi >= 0 ? one.slice(gi, ei > gi ? ei : undefined) : one, eul: ei >= 0 ? one.slice(ei) : '' };
    ['gap', 'eul'].forEach(k => (reg[k] || []).forEach(x => {
      if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.at || '') || !part[k]) return;
      const [y, m, d] = x.at.split('-').map(Number);
      const R = new RegExp('(?:^|\\s)' + reEsc(x.no) + '\\s*(?![\\d번년월일호-])[^년]{0,60}?' + y + '\\s*년\\s*' + m + '\\s*월\\s*' + d + '\\s*일\\s*제\\s*([\\d,-]{1,12})\\s*호(?:\\s*(\\d{4})\\s*년\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일)?', 'g');
      const hits = []; let h; while ((h = R.exec(part[k]))) { hits.push(h); if (hits.length > 1) break; }
      if (hits.length !== 1) return;
      const v = { rno: hits[0][1].replace(/,/g, '') };
      /* 이 줄에 처음 적힌 금액(부기 변경 전) — 다음 줄 시작(순위번호 + 글자 + 날짜) 전까지에서만 */
      const rest = part[k].slice(hits[0].index + hits[0][0].length), nx = rest.search(/\s\d{1,3}(?:-\d{1,3})?\s+[가-힣\d]{2,30}?\s+\d{4}\s*년/);
      const am = /(?:채권최고액|전세금|임차보증금|보증금|청구금액)\s*금?\s*(\d{1,3}(?:,\d{3})+|\d{4,})\s*원/.exec(nx >= 0 ? rest.slice(0, nx) : rest.slice(0, 400));
      if (am) v.amt0 = am[1];
      if (hits[0][2] && +hits[0][3] >= 1 && +hits[0][3] <= 12 && +hits[0][4] >= 1 && +hits[0][4] <= 31) v.cAt = `${hits[0][2]}-${String(hits[0][3]).padStart(2, '0')}-${String(hits[0][4]).padStart(2, '0')}`;
      try { Object.defineProperty(x, '_x', { value: v, enumerable: false, configurable: true, writable: true }); } catch (e) {}
    }));
  }
  let GG = null;
  /** guard-core parseText 결과에 표제부 정보를 붙여요(눈에 안 보이는 칸 — JSON·서버로 나가지 않음). 파서 파일은 그대로 */
  function hook(G) {
    if (!G || !G.parseText) return;
    GG = G;
    if (G.parseText.__rr) return;
    const orig = G.parseText;
    const w = function (text, o) { const r = orig.apply(this, arguments); try { if (r && typeof r === 'object') { Object.defineProperty(r, 'title', { value: title(text), enumerable: false, configurable: true, writable: true }); rowExtra(text, r); } } catch (e) {} return r; };
    w.__rr = 1; G.parseText = w;
  }

  /* ---------- 주소 → 시·도/시·군·구/동/지번 ---------- */
  const bdN = v => { v = String(v || '').toLowerCase(); return { 에이: 'a', 비: 'b', 씨: 'c', 디: 'd' }[v] || v.replace(/^0+(?=\d)/, ''); };
  function addrParts(addr) {
    const t = String(addr || '').replace(/[,()]/g, ' ').split(/\s+/).filter(Boolean), o = { sido: '', sgg: '', dong: '', jibun: '', name: '', bdong: '' };
    if (!t.length) return o;
    o.sido = t[0]; let i = 1;
    if (/(시|군|구)$/.test(t[i] || '') && !/(동|읍|면|리|가)$/.test(t[i])) { o.sgg = t[i]; i++; if (/구$/.test(t[i] || '') && /시$/.test(o.sgg)) { o.sgg += ' ' + t[i]; i++; } }
    if (/(읍|면)$/.test(t[i] || '') && /리$/.test(t[i + 1] || '')) { o.dong = t[i] + ' ' + t[i + 1]; i += 2; }
    else if (/(동|가|읍|면|리|로)$/.test(t[i] || '') || /\d+가$/.test(t[i] || '')) { o.dong = t[i]; i++; }
    if (/^산?\d+(?:-\d+)?(?:번지)?$/.test(t[i] || '')) { o.jibun = t[i].replace(/번지$/, ''); i++; }
    /* '123 외 2필지' · '123, 124' 는 건물 이름이 아니에요 */
    for (;;) { if (/^산?\d+(?:-\d+)?(?:번지)?$/.test(t[i] || '')) i++; else if (t[i] === '외' && /^\d+필지$/.test(t[i + 1] || '')) i += 2; else if (/^외\d+필지$/.test(t[i] || '')) i++; else break; }
    const nm = []; for (; i < t.length; i++) {
      if (/^제?(?:지하|지)?\d*층$|^제?(?:지하|지층|에이|[가-힣])?[\dA-Za-z-]+호$/.test(t[i])) break;
      const d = /^(.*?)제?(\d+|[A-Za-z]|[가나다라마바사아자차카타파하]|에이|비|씨|디)동$/.exec(t[i]);
      if (d && (!d[1] || /(아파트|빌라|맨션|주택|오피스텔|단지|차)$/.test(d[1]))) { if (d[1]) nm.push(d[1]); o.bdong = bdN(d[2]); break; }
      nm.push(t[i]);
    }
    o.name = nm.join(' ');
    return o;
  }
  const SIDO = { 서울: '서울특별시', 부산: '부산광역시', 대구: '대구광역시', 인천: '인천광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 경기: '경기도' };
  const sidoFull = s => { s = String(s || ''); for (const k of Object.keys(SIDO)) if (s.indexOf(k) === 0 && s.length <= SIDO[k].length && !/통합/.test(s)) return SIDO[k]; return s; };
  const METRO_SIDO = ['서울특별시', '인천광역시', '경기도'];

  /* ---------- 최우선변제 지역(주택임대차보호법 시행령 제10·11조 지역 구분) ----------
     과밀억제권역: 수도권정비계획법 시행령 [별표 1] — 서울, 인천(강화군·옹진군·서구 일부·경제자유구역·남동 국가산업단지 제외), 의정부·구리·남양주(일부 동)·하남·고양·수원·성남·안양·부천·광명·과천·의왕·군포·시흥(반월특수지역 제외) */
  const OVER = ['의정부시', '구리시', '하남시', '고양시', '수원시', '성남시', '안양시', '부천시', '광명시', '과천시', '의왕시', '군포시'];
  const OVER_PLUS = ['용인시', '화성시', '김포시'];
  const METRO_CITY = ['안산시', '광주시', '파주시', '이천시', '평택시'];
  const BIG = ['부산광역시', '대구광역시', '광주광역시', '대전광역시', '울산광역시'];
  const ZONES = { seoul: '서울', over: '과밀억제권역(서울 제외)·세종·용인·화성·김포', metro: '광역시(군 제외)·안산·광주(경기)·파주·이천·평택', etc: '그 밖의 지역' };
  function zoneOf(p) {
    const sd = sidoFull(p.sido), city = String(p.sgg || '').split(' ')[0];
    if (sd === '서울특별시') return { z: 'seoul', sure: true };
    if (sd === '세종특별자치시') return { z: 'over', sure: true };
    if (sd === '인천광역시') {
      if (/군$/.test(city)) return { z: 'etc', sure: true };
      if (/^(서구|연수구|중구)$/.test(city)) return { z: 'over', sure: false, alt: 'metro', note: `인천 ${city}는 일부 지역(경제자유구역·서구 일부 동)이 과밀억제권역에서 빠져 '광역시' 기준일 수 있어요.` };
      return { z: 'over', sure: true };
    }
    if (sd === '경기도') {
      if (OVER.indexOf(city) >= 0 || OVER_PLUS.indexOf(city) >= 0) return { z: 'over', sure: true };
      if (city === '남양주시') return { z: 'over', sure: false, alt: 'etc', note: '남양주시는 호평·평내·금곡·일패·이패·삼패·가운·수석·지금·도농동만 과밀억제권역이에요. 그 밖의 동은 \'그 밖의 지역\' 기준이에요.' };
      if (city === '시흥시') return { z: 'over', sure: false, alt: 'etc', note: '시흥시는 반월특수지역(해제 지역 포함)이 과밀억제권역에서 빠져요. 그 지역이면 \'그 밖의 지역\' 기준이에요.' };
      if (METRO_CITY.indexOf(city) >= 0) return { z: 'metro', sure: true };
      return city ? { z: 'etc', sure: true } : { z: '', sure: false };
    }
    if (BIG.indexOf(sd) >= 0) return /군$/.test(city) ? { z: 'etc', sure: true } : { z: 'metro', sure: true };
    if (/통합/.test(String(p.sido || ''))) return { z: '', sure: false, note: '행정구역이 새로 바뀐 지역이라 시행령 지역 구분을 원문으로 확인해야 해요.' };
    return sd ? { z: 'etc', sure: true } : { z: '', sure: false };
  }
  /* 보증금 범위·우선변제 금액(만원) — 기준 시점은 '가장 먼저 설정된 살아 있는 담보물권(근저당 등)' 날짜(각 개정 부칙: 시행 전 담보물권자에겐 종전 규정) */
  const LAW = { n: '주택임대차보호법 시행령 제10조·제11조', u: 'https://www.law.go.kr/법령/주택임대차보호법시행령', at: '2026-12-28',
    note: '현행 금액은 2023.2.21. 개정(대통령령 제33254호) 그대로예요(2026.7.1. 시행 타법개정에서도 두 조문 금액은 바뀌지 않았어요).' };
  const SMALL = [
    { from: '2023-02-21', lab: '2023.2.21. 개정 시행(현행)', v: { seoul: [16500, 5500], over: [14500, 4800], metro: [8500, 2800], etc: [7500, 2500] } },
    { from: '2021-05-11', lab: '2021.5.11. 개정 시행', v: { seoul: [15000, 5000], over: [13000, 4300], metro: [7000, 2300], etc: [6000, 2000] } },
    { from: '2018-09-18', lab: '2018.9.18. 개정 시행', v: { seoul: [11000, 3700], over: null, metro: null, etc: [5000, 1700] } }];
  const live = a => (a || []).filter(x => x && !x.cancelled && !x.sub && !x.rec);
  function baseDate(reg) {
    const d = live(reg && reg.eul).filter(x => /(근저당|저당권)/.test(x.purpose || '') && !/말소/.test(x.purpose || '') && /^\d{4}-\d{2}-\d{2}$/.test(x.at || '')).map(x => x.at)
      .concat(live(reg && reg.gap).filter(x => /담보가등기/.test(x.purpose || '') && /^\d{4}-\d{2}-\d{2}$/.test(x.at || '')).map(x => x.at)).sort()[0];
    return d || '';
  }
  /** o = { zone:{z,sure,alt,note}, dep, sale(예상 경매가), at(기준 담보 날짜), unk(을구를 다 못 읽음), unsure(등기부 어딘가 판독 불가), use(건물 용도 — '' = 모름) }
     전제(지역 확정·등기부 전부 판독·주택 용도) 가운데 하나라도 불확실하면 lv 'n' + 금액 없는 문장 — 회수액 계산에도 넣지 않아요(get 없음) */
  function smallPrio(o) {
    const Z = o.zone || {}, z = Z.z, dep = +o.dep || 0, at = o.at || '';
    const row = at ? SMALL.find(r => at >= r.from) : SMALL[0];
    const basis = at ? `가장 먼저 설정된 근저당 등 담보 ${at.replace(/-/g, '.')} 기준(${row ? row.lab : '2018.9.18. 이전'})` : (o.unk ? '을구를 다 읽지 못해 기준 날짜를 확정하지 못했어요 — 일단 현행 기준' : '살아 있는 근저당 등 담보가 없어 현행 기준');
    const res = { at, row, basis, z, lv: 'n', t: '', s: '' };
    if (!z) { res.t = '지역을 확인하지 못해 최우선변제 기준을 고르지 못했어요'; res.s = Z.note || '등기부 주소를 읽지 못했어요. 아래 표에서 집이 있는 지역 기준을 확인해 주세요.'; return res; }
    if (o.unk || o.unsure) { res.t = '최우선변제 대상인지 아직 확정할 수 없어요'; res.s = '등기부 일부를 읽지 못해 기준이 되는 담보 날짜·앞선 권리를 확정하지 못했어요. 그래서 먼저 받는 돈을 아래 계산에 넣지 않았어요. 원본을 확인한 뒤 판단해 주세요.'; return res; }
    if (!row) { res.t = `가장 먼저 설정된 담보(${at.replace(/-/g, '.')})가 2018년 9월 18일보다 이전이에요`; res.s = '그 시점 기준 금액은 국가법령정보센터 시행령 부칙에서 확인해 주세요.'; return res; }
    const c = row.v[z];
    if (!c) { res.t = `${ZONES[z]}의 ${row.lab} 기준 금액은 원문 확인이 필요해요`; res.s = '이 기간·지역 금액은 집예보가 아직 법령 원문으로 확인하지 못했어요.'; return res; }
    res.cap = c[0]; res.amt = c[1];
    const half = o.sale > 0 ? Math.round(o.sale / 2) : 0;
    if (!(dep > 0)) { res.t = `${ZONES[z]}: 보증금 ${man(c[0])} 이하면 ${man(c[1])}까지 먼저 받아요`; res.s = basis + '. 보증금을 넣으면 내가 대상인지 바로 봐 드려요.'; }
    else if (dep > c[0]) { res.lv = 'y'; res.t = `내 보증금 ${man(dep)}은 최우선변제 대상(${man(c[0])} 이하)이 아니에요`; res.s = basis + '. 경매 때 먼저 떼어 주는 돈 없이 확정일자 순서로만 받아요.'; }
    else {
      const use = String(o.use || ''), H = homeGate(use, o.conflict), notHome = H.ok === false;
      const why = [!Z.sure && (Z.note || '집이 있는 곳이 어느 지역 기준인지 확정하지 못했어요.'), (o.unk || o.unsure) && '등기부 일부를 읽지 못해 기준이 되는 담보 날짜·앞선 권리를 확정하지 못했어요.',
        !use && !o.conflict && '건물 용도(주택인지)를 확인하지 못했어요.', notHome && `건물 용도가 '${use}'예요. 주택이 아니면 실제로 집으로 쓰는지에 따라 보호 여부가 갈려요.`, (use || o.conflict) && H.ok == null && H.why + '.'].filter(Boolean);
      if (why.length) { res.t = '최우선변제 대상인지 아직 확정할 수 없어요'; res.s = why.join(' ') + ' 그래서 먼저 받는 돈을 아래 계산에 넣지 않았어요. 원본·건축물대장으로 확인한 뒤 판단해 주세요.'; return res; }
      res.lv = 'g'; res.get = Math.min(dep, c[1], half || c[1]); res.t = `최우선변제 대상이에요 — 경매 때 최대 ${man(res.get)}을 다른 빚보다 먼저 받아요`;
      res.s = basis + `. 단, 경매로 팔린 금액의 절반까지만이고(여러 세입자면 나눠요), 경매 등기 전에 이사·전입신고를 마쳐야 해요.${half && c[1] > half ? ` 예상 경매가의 절반(${man(half)})이 한도라 그만큼만 계산했어요.` : ''}`; }
    if (!Z.sure && Z.note && res.lv !== 'n') res.s += ' ' + Z.note;
    return res;
  }

  /* ---------- 시세·건축물대장(집예보 공개 자료 — 시·군·구 파일만 받아 기기 안에서 찾음) ---------- */
  const near = (list, area, f) => list.slice().sort((a, b) => Math.abs(f(a) - area) - Math.abs(f(b) - area))[0];
  function codeOf(IX, p) {
    const sg = (IX && IX.sgg) || {}, sd = sidoFull(p.sido);
    const hit = Object.keys(sg).filter(c => sg[c].sido === sd && (sg[c].name === p.sgg || (!p.sgg && Object.keys(sg).filter(x => sg[x].sido === sd).length === 1)));
    return hit[0] || '';
  }
  function kindOf(t, purp) {
    const s = String(purp || '') + ' ' + String((t && t.use) || '');
    if (/아파트/.test(s)) return 'apt';
    if (/오피스텔/.test(s)) return 'offi';
    if (/다세대|연립/.test(s)) return 'villa';
    return '';
  }
  /* ---------- 대상 일치·전제 조건(모든 판정 공통 관문) ----------
     한 지번에 아파트·오피스텔·상가 등 여러 건물이 있을 수 있어요. 지번·면적만으로 고르면 옆 건물 시세(예: 4억 집에 9.8억)나 다른 건물 용도가 붙어요.
     그래서 등기부 표제부의 건물 이름·종류와 시세 자료·건축물대장의 이름·용도가 맞을 때만 써요. 후보가 둘 이상이거나 이름이 안 맞으면 자동으로 채우지 않아요. */
  const useCls = s => { s = String(s || ''); if (/오피스텔/.test(s)) return 'offi'; if (/아파트/.test(s)) return 'apt'; if (/다세대|연립/.test(s)) return 'villa'; if (/단독|다가구|다중주택/.test(s)) return 'house'; if (NONHOME_RE.test(s)) return 'non'; return ''; };
  /* 건물 이름 → { base, type, dong }. 띄어쓰기·괄호·'아파트' 글자·'제2차 = 2차' 같은 적는 법 차이만 같게 보고,
     차수·단지 번호·별관·동 표시는 다른 건물을 가르는 글자라 그대로 남겨 비교해요(12/28 QA: 가상아파트 ↔ 가상2차아파트 를 같은 건물로 봄) */
  const NMT = '아파트|오피스텔|빌라|맨션|연립|다세대|주택';
  function nmParts(v) {
    let x = String(v == null ? '' : v).normalize('NFKC').toLowerCase().replace(/[()\[\]{}·.,'"`~_\/\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    let dong = '', type = '';
    const d = /^(.*?)(?:^|\s|(아파트|빌라|맨션|주택|오피스텔|단지|차))제?\s?(\d+|[a-z]|[가나다라마바사아자차카타파하]|에이|비|씨|디)동$/.exec(x);
    if (d && (d[1] || d[2])) { dong = bdN(d[3]); x = (d[1] + (d[2] || '')).trim(); }
    x = x.replace(/(^|\s|아파트)제\s?(?=\d)/g, '$1 ');
    if (/아파트/.test(x)) { type = '아파트'; x = x.replace(/아파트/g, ' '); }
    else { const m = new RegExp('(' + NMT + ')$').exec(x.replace(/\s+$/, '')); if (m) { type = m[1]; x = x.slice(0, m.index); } }
    return { base: x.trim().replace(/(\d)\s+(?=\d)/g, '$1-').replace(/\s+/g, ''), type, dong };
  }
  /** 같은 건물 이름인지: 이름 본체가 완전히 같고, 종류 글자는 같거나 한쪽에만 있고, 자료에 동이 적혀 있으면 등기부 동과 같아야 */
  const nmSame = (a, w) => (a.base ? a.base === w.base : !w.base && !!a.type && a.type === w.type) && (!a.type || !w.type || a.type === w.type) && (!a.dong || a.dong === w.dong);
  /** names(같은 동·지번 건물 이름들)에서 등기부 이름 want(동 표시 bdong)와 같은 건물 하나 → { name } | { why:'multi'|'name'|'none', names }.
      부분 일치는 쓰지 않아요. 등기부에 이름이 없으면 자료에도 이름이 없을 때(지번만)만 같은 건물로 봐요 */
  function pickName(names, want, bdong, jibun) {
    const N = names.filter((v, i, a) => a.indexOf(v) === i);
    if (!N.length) return { why: 'none', names: N };
    const w = nmParts(want); if (!w.dong) w.dong = String(bdong || '');
    const noName = v => { const c = String(v || '').replace(/[()\s]/g, ''); return !c || c === String(jibun || ''); };
    if (!w.base && !w.type) { const e = N.filter(noName); return N.length === 1 && e.length === 1 ? { name: e[0], ok: true } : { why: N.length > 1 ? 'multi' : 'name', names: N }; }
    const P = N.map(n => ({ n, p: nmParts(n) })).filter(x => !noName(x.n) && nmSame(x.p, w));
    const best = [x => x.p.dong === w.dong && x.p.type === w.type, x => x.p.dong === w.dong, x => x.p.type === w.type, () => true];   // 적힌 그대로 더 정확히 맞는 쪽부터 — 같은 단계에 둘이면 보류
    for (const f of best) { const h = P.filter(f); if (h.length === 1) return { name: h[0].n, ok: true }; if (h.length > 1) return { why: 'multi', names: N }; }
    return { why: 'name', names: N };
  }
  /* 주택 관문: 주택(아파트·연립·다세대·단독·다가구)은 진행, 주택이 아닌 건물(공장·창고·근린생활시설·업무시설 등)은 '대상 아님',
     주거용인지 서류로 알 수 없는 오피스텔·용도 모름·등기부와 건축물대장 용도가 서로 다름은 '확인 필요'(녹색 금지) */
  const HOME_RE = /(아파트|연립주택|다세대주택|단독주택|다가구주택|다중주택|도시형생활주택)/;
  const NONHOME_RE = /(근린생활|업무시설|공장|창고|판매시설|숙박시설|위락시설|교육연구|의료시설|운동시설|종교시설|문화및집회|자동차관련|위험물|동[·및]?식물|공공용|방송통신|발전시설|묘지|관광휴게|교정|군사|자원순환|분뇨|노유자|수련시설|장례)/;
  const HOME_T = '대상 주택 유형: 주택(아파트·연립·다세대·단독·다가구) 또는 주거용 오피스텔';
  function homeGate(use, conflict) {
    const u = String(use || '').replace(/\s+/g, '');
    if (conflict) return { ok: null, why: '등기부 표제부와 건축물대장의 건물 용도가 서로 달라요 — 건축물대장을 떼어 이 호수의 용도를 확인해 주세요' };
    if (!u) return { ok: null, why: '건물 용도(주택인지)를 확인하지 못했어요 — 건축물대장으로 확인해 주세요' };
    if (/오피스텔/.test(u)) return { ok: null, why: `건물 용도: ${use} — 주거용으로 쓰고 전입신고가 되는 오피스텔만 대상이에요. 실제 주거용인지 확인해 주세요` };
    const h = HOME_RE.test(u), n = NONHOME_RE.test(u);
    if (h && !n) return { ok: true, why: `건물 용도: ${use}` };
    if (n && !h) return { ok: false, why: `건물 용도: ${use} — 주택이 아니에요` };
    return { ok: null, why: `건물 용도: ${use} — 주택인지 서류만으로 알 수 없어요. 건축물대장으로 확인해 주세요` };
  }
  const ymdAdd = (d, months) => { const y = +d.slice(0, 4), m = +d.slice(4, 6) - 1 - months, dt = new Date(Date.UTC(y, m, +d.slice(6, 8) + 1)); return dt.toISOString().slice(0, 10).replace(/-/g, ''); };
  /** 개별 거래 [{d:'YYYYMMDD', a 전용㎡, p 만원}] → 공용 시세 시트(price-sheet.js bandRep)와 같은 기간 규칙:
     시·군·구 마지막 계약일(to) 기준 '같은 면적' 거래가 최근 3개월 5건 이상이면 3개월, 아니면 최근 1년(1건 이상, 5건 미만은 참고용).
     1년 안에 같은 면적 거래가 없으면: 면적 차이 20% 안의 거래가 1년 안에 3건 이상일 때만 3.3㎡(1평)당 값으로 환산(환산이라고 밝힘), 그것도 없으면 null(자동 추정 안 함 — 직접 입력 안내).
     area 를 모르면(0) 같은 집인지 맞출 수 없어 null */
  const REP_MIN = 5, SAME = area => Math.max(2, area * 0.05);
  function repOf(rows, to, area) {
    if (!(area > 0) || !/^\d{8}$/.test(String(to || ''))) return null;
    const md = a => { const b = a.slice().sort((x, y) => x - y), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
    const win = mo => { const from = ymdAdd(to, mo); return { from, R: rows.filter(r => r.d >= from && r.d <= to && r.p > 0 && r.a > 0) }; };
    const sameOf = R => R.filter(r => Math.abs(r.a - area) <= SAME(area));
    const w3 = win(3), s3 = sameOf(w3.R), w12 = win(12), s12 = sameOf(w12.R);
    const ppyOf = R => Math.round(md(R.map(r => r.p / r.a * PY)));
    if (s3.length >= REP_MIN) return { n: s3.length, med: Math.round(md(s3.map(r => r.p))), ppy: ppyOf(s3), from: w3.from, to, lab: '최근 3개월', few: false, by: 'same' };
    if (s12.length) return { n: s12.length, med: Math.round(md(s12.map(r => r.p))), ppy: ppyOf(s12), from: w12.from, to, lab: '최근 1년', few: s12.length < REP_MIN, by: 'same', n3: s3.length };
    const nb = w12.R.filter(r => Math.abs(r.a - area) <= area * 0.2);
    if (nb.length >= 3) { const ppy = ppyOf(nb); return { n: nb.length, med: Math.round(ppy * area / PY), ppy, from: w12.from, to, lab: '최근 1년', few: true, by: 'ppy' }; }
    return null;
  }
  /** 집 시세(아파트·오피스텔·빌라)를 붙여도 되는 용도인지. 오피스텔은 건축물대장에 '업무시설'로 적히는 게 정상이라 충돌로 보지 않아요 */
  function priceable(regUse, bld, regCls) {
    const offi = regCls === 'offi' && bld && bld.conflict && /^업무시설(·업무시설)*$/.test(String(bld.seen || '').replace(/\s+/g, ''));
    if (bld && bld.conflict) return !!offi;
    if (regCls === 'non') return false;
    const u = String((bld && bld.use) || regUse || '');
    return !u || /공동주택|도시형생활주택/.test(u) || ['apt', 'offi', 'villa'].indexOf(useCls(u)) >= 0;
  }
  /** 시세 파일의 평형(전용 a㎡)이 등기부 전용면적과 같은 집인지 — 아니면 그 평형 시세를 쓰지 않아요 */
  const sameArea = (a, area) => area > 0 && a > 0 && Math.abs(a - area) <= Math.max(3, area * 0.1);
  /** E = { get(경로) → Promise<json|null>, ps() → Promise<JDJ_PRICE|null>, DATA } · t = title(...) → { code, kind, bld:{use, by}, price:{…}|null, why } */
  async function lookup(t, E) {
    const p = addrParts(t && t.addr), out = { p, code: '', kind: '', bld: null, price: null, why: '', names: [] };
    if (!p.sido || !p.dong) { out.why = 'addr'; return out; }
    const IX = await E.get('index.json').catch(() => null); out.code = codeOf(IX, p); out.dataTo = IX && IX.dataTo || '';
    if (!out.code) { out.why = 'code'; return out; }
    const jb = String(p.jibun || ''), area = +(t && t.area) || 0, regUse = String((t && t.use) || ''), regCls0 = useCls(regUse), regCls = regCls0 === 'non' && t.mixed ? '' : regCls0;   // 주상복합: 표제부 첫 낱말이 상가여도 이 호수 용도는 건축물대장으로
    const st = await E.get(`struct/${out.code}.json`).catch(() => null);
    if (st && st.u && jb) {
      const keys = Object.keys(st.u).filter(k => k.indexOf(`${p.dong}|${jb}|`) === 0), nameOf = k => k.split('|').slice(2).join('|');
      const pk = pickName(keys.map(nameOf), p.name, p.bdong, jb);
      if (pk.ok) {
        const ents = [].concat.apply([], keys.filter(k => nameOf(k) === pk.name).map(k => st.u[k] || [])).filter(x => x && x.purp);
        /* 등기부 표제부 종류(아파트·오피스텔·다세대 등)와 같은 종류 줄만 — 다르면 '서로 다름'(확인 필요), 등기부 종류를 모르는데 종류가 섞여 있으면 고르지 않아요 */
        const same = regCls ? ents.filter(x => useCls(x.purp) === regCls) : ents, cls = same.map(x => useCls(x.purp)).filter((v, i, a) => a.indexOf(v) === i);
        const unit = area > 0 ? ents.filter(x => Math.abs((+x.a || 0) - area) < 0.5) : [];   // 내 전용면적과 같은 줄이 모두 상가 등이면 집이 아닐 수 있어요
        if (regCls && regCls !== 'non' && regCls !== 'offi' && same.length && unit.length && unit.every(x => useCls(x.purp) === 'non')) out.bld = { use: '', conflict: true, reg: regUse, seen: unit.map(x => x.purp).filter((v, i, a) => a.indexOf(v) === i).join('·'), by: '건축물대장', at: st.at || '' };
        else if (ents.length && regCls && !same.length) out.bld = { use: '', conflict: true, reg: regUse, seen: ents.map(x => x.purp).filter((v, i, a) => a.indexOf(v) === i).join('·'), by: '건축물대장', at: st.at || '' };
        else if (same.length && cls.length === 1) { const e = area > 0 ? near(same, area, x => +x.a || 0) : same[0]; out.bld = { use: e.purp, by: '건축물대장', name: pk.name, at: e.at || st.at || '', src: st.src && st.src.hub ? st.src.hub : null }; }
        else if (same.length) out.bldWhy = 'multi';
      } else if (pk.why !== 'none') { out.bldWhy = pk.why; out.names = pk.names; }
    }
    if (!out.bld && regUse) out.bld = { use: regUse, by: '등기부 표제부' };
    out.kind = kindOf({ use: regUse }, '') || (out.bld && !out.bld.conflict ? kindOf(null, out.bld.use) : '');
    /* 주택이 아닌 건물(공장·상가 등)·아파트/오피스텔/빌라가 아닌 용도·용도 충돌이면 집 시세를 대신 넣지 않아요(12/28 QA) */
    if (!priceable(regUse, out.bld, regCls)) { out.why = 'use'; if (!(out.bld && out.bld.conflict)) out.kind = ''; return out; }
    const tries = out.kind ? [out.kind] : ['apt', 'offi', 'villa'];
    if (!(area > 0)) { out.why = 'area'; return out; }   // 전용면적을 못 읽으면 어느 평형 시세인지 맞출 수 없어 자동 추정 안 함
    const found = [], whys = [];
    const nameGate = names => { const pk = pickName(names, p.name, p.bdong, jb); if (!pk.ok && pk.why !== 'none') { whys.push(pk.why); out.names = pk.names; } return pk.ok ? pk.name : null; };
    for (const k of tries) {
      if (!jb) break;
      let r = null;
      if (k === 'apt') {
        const PS = E.ps ? await E.ps().catch(() => null) : null;
        let units = null;
        if (PS && PS.loadSgg) { const g = await PS.loadSgg(out.code).catch(() => null); units = g && g.units; }
        if (!units) { const j = await E.get(`price/${out.code}.json`).catch(() => null); units = j && j.units; }
        const atJb = (units || []).filter(u => u[1] === p.dong && String(u[8] == null ? '' : u[8]) === jb), nm = nameGate(atJb.map(u => String(u[2] || '')));
        const us = nm != null ? atJb.filter(u => String(u[2] || '') === nm && sameArea(+u[4] || 0, area)) : [];   // 같은 건물 + 같은 면적대 평형만(20㎡ 집에 84㎡ 시세 금지)
        if (nm != null && !us.length) whys.push('area');
        if (us.length) {
          const u = near(us, area, x => +x[4] || 0);
          let rep = PS && PS.bandRep ? PS.bandRep(u, units) : null;
          if (rep) rep = rep.med > 0 && (rep.m === 12 || rep.n >= REP_MIN) && rep.lab !== '최근 3년' ? { n: rep.n, med: rep.med, ppy: rep.ppy, from: rep.from, to: rep.to, lab: rep.lab, few: rep.few, by: 'band' } : null;   // 공용 규칙: 3개월 5건 미만이면 1년 — 3개월 몇 건만으로는 쓰지 않음
          else { const to = String((units || []).reduce((m, x) => { const L = x[11] || []; const d = L.length ? String(L[0][0]) : ''; return d > m ? d : m; }, '')); rep = to ? repOf((u[11] || []).filter(x => !x[4]).map(x => ({ d: String(x[0]), a: +x[1], p: +x[3] })), to, +u[4]) : null; }
          if (rep) r = Object.assign(rep, { name: u[2], band: u[3], kind: 'apt', bandArea: +u[4] });
        }
      } else if (k === 'offi') {
        const j = await E.get(`offi/${out.code}.json`).catch(() => null), atJb = ((j && j.units) || []).filter(u => u.d === p.dong && String(u.j) === jb), nm = nameGate(atJb.map(u => String(u.n || '')));
        const us = nm != null ? atJb.filter(u => String(u.n || '') === nm) : [];
        if (us.length) {
          const to = String(((j.units || []).reduce((m, x) => { const d = x.t && x.t[0] ? String(x.t[0][0]) : ''; return d > m ? d : m; }, '')));
          const rows = [].concat.apply([], us.map(u => (u.t || []).filter(x => !x[4]).map(x => ({ d: String(x[0]), a: +x[1], p: +x[3] }))));
          const rep = to ? repOf(rows, to, area) : null; if (rep) r = Object.assign(rep, { name: nm, kind: 'offi' }); else whys.push('area');
        }
      } else if (k === 'villa') {
        const j = await E.get(`villa/${out.code}.json`).catch(() => null), atJb = ((j && j.b) || []).filter(b => b.d === p.dong && String(b.j) === jb), nm = nameGate(atJb.map(b => String(b.n || '')));
        const bs = nm ? atJb.filter(b => String(b.n || '') === nm) : [];
        if (bs.length) {
          const to = String(((j.b || []).reduce((m, x) => { const d = String(x.dt || ''); return d > m ? d : m; }, '')));
          const rows = [].concat.apply([], bs.map(b => (b.tr || []).filter(x => !x[5]).map(x => ({ d: String(x[0]), a: +x[2], p: +x[1] }))));
          const rep = to ? repOf(rows, to, area) : null; if (rep) r = Object.assign(rep, { name: nm, kind: 'villa' }); else whys.push('area');
        }
      }
      if (r) { found.push({ k, r }); if (out.kind) break; }
    }
    /* 건물 종류를 모르는데 같은 이름으로 아파트·오피스텔 등 두 종류 이상 시세가 나오면 어느 쪽인지 알 수 없어 보류 */
    if (found.length === 1) { out.price = found[0].r; if (!out.kind) out.kind = found[0].k; }
    else if (found.length > 1) whys.unshift('multi');
    if (!out.price) out.why = ['multi', 'name', 'area'].find(w => whys.indexOf(w) >= 0) || 'price';
    return out;
  }

  /* ---------- ② 3영역 신호(guard-core regReport 항목을 그대로 묶음 — 판독 불가 처리는 파서 쪽 판단을 따름) ---------- */
  const MORE = {
    lien: ['근저당은 집주인이 집을 담보로 빌린 돈이에요. 경매가 열리면 은행이 적힌 채권최고액까지 세입자보다 먼저 가져갈 수 있어요.', '전세권은 앞 세입자가 등기해 둔 보증금이에요. 이것도 나보다 먼저 받아 가요.'],
    seize: ['압류·가압류는 집주인이 갚지 못한 빚이나 세금 때문에 집을 묶어 둔 기록이에요. 그대로 두면 경매로 넘어갈 수 있어요. 세금 압류는 내 보증금보다 먼저 가져갈 수도 있어요.', '가처분은 이 집을 두고 다툼(소송)이 있어 집주인이 마음대로 팔거나 빌려주지 못하게 막아 둔 기록이에요.'],
    lease: ['임차권등기는 앞 세입자가 계약이 끝났는데도 보증금을 돌려받지 못해 법원 명령으로 남긴 기록이에요.', '집주인이 보증금을 제때 돌려주지 못한 적이 있다는 뜻이라, 내 보증금도 늦게 받거나 못 받을 수 있어요.'],
    own: ['갑구 마지막 소유권 줄의 사람이 지금 집주인이에요. 계약서의 임대인과 같은 사람인지 신분증으로 맞춰 봐요.', '여러 사람이 지분으로 나눠 가진 집(공동 소유)이면 공유자 모두(또는 지분 과반)와 계약해야 안전해요.'],
    auction: ['경매개시결정은 법원이 이 집의 경매를 이미 시작했다는 뜻이에요. 그 뒤에 들어온 세입자는 보호받기 어려워요.'],
    prov: ['가등기는 다른 사람이 이 집을 넘겨받기로 순서를 잡아 둔 기록이에요. 본등기가 되면 그 뒤 생긴 권리(내 전세 포함)가 지워질 수 있어요.'],
    trust: ['신탁은 집의 법적 주인이 신탁회사로 넘어간 상태예요. 신탁회사 동의 없이 맺은 임대차는 보호받지 못할 수 있어요.'],
    notice: ['예고등기는 이 집을 두고 소송이 있었다는 옛 기록이에요(2011년 폐지 전 기록).'],
    other: ['지상권·지역권 같은 그 밖의 권리예요. 무슨 뜻인지 중개사·법률 전문가에게 꼭 물어봐요.']
  };
  const NM = { lien: '근저당·전세권', seize: '압류·가압류', lease: '임차권등기', own: '단독·공동 소유', auction: '경매개시결정', prov: '가등기', trust: '신탁', notice: '예고등기', other: '그 밖의 권리' };
  /** 갑구·을구 어느 쪽을 다 읽지 못했는지(판독 상태 miss) — 그쪽 항목은 '없어요'로 단정하지 않아요 */
  function secUnsure(sum) {
    const M = (sum && sum.q && sum.q.miss) || [], any = ['page', 'ocr', 'end'];
    return { gap: M.some(z => any.indexOf(z.k) >= 0 || ['gap', 'gapRows', 'owner', 'share'].indexOf(z.k) >= 0 || (z.k === 'rows' && !/^을구/.test(z.t))),
      eul: M.some(z => any.indexOf(z.k) >= 0 || ['eul', 'eulRows', 'amt'].indexOf(z.k) >= 0 || (z.k === 'rows' && !/^갑구/.test(z.t))) };
  }
  const SEC = { lien: 'eul', lease: 'eul', other: 'eul', seize: 'gap', auction: 'gap', prov: 'gap', trust: 'gap', notice: 'gap', disp: 'gap' };
  function areas(rep, sum, o) {
    o = o || {}; const it = id => (rep.items || []).find(i => i.id === id), SU = secUnsure(sum);
    const G0 = live(o.reg && o.reg.gap), has = re => G0.some(x => re.test(x.purpose || '') && !/말소/.test(x.purpose || ''));
    const row = id => {
      const x = it(id); if (!x) return null; const r = { id, n: NM[id], lv: x.lv, v: x.v, s: x.s, more: MORE[id] || [] };
      /* 압류·가압류(집주인)와 가처분(소유권 다툼)을 나눠 보여 줘요 — 판독 불가(n)면 그대로 '확인 필요' */
      if (id === 'seize' && x.lv !== 'n') { const a = has(/압류/), d = has(/가처분/); r.n = '압류·가압류'; if (!a) { if (SU.gap) { r.lv = 'n'; r.v = '확인 못 함'; r.s = '읽지 못한 곳이 있어 없다고 할 수 없어요. 원본에서 직접 확인해 주세요.'; } else { r.lv = 'g'; r.v = '없어요'; r.s = '지워지지 않은 압류·가압류가 보이지 않아요.'; } } else if (d) r.s = x.s; }
      if (id === 'seize' && x.lv === 'n') r.n = '압류·가압류';
      if (r.lv === 'g' && SEC[id] && SU[SEC[id]]) { r.lv = 'n'; r.v = '확인 못 함'; r.s = `${SEC[id] === 'gap' ? '갑구' : '을구'}에 읽지 못한 곳이 있어 없다고 할 수 없어요. 원본에서 직접 확인해 주세요.`; }
      r.sv = r.lv === 'n' ? '확인 필요' : id === 'own' ? (sum.co ? '공동 소유' : sum.owner ? '단독 소유' : '확인 필요') : id === 'lien' ? (r.lv === 'g' ? '없어요' : r.v) : r.lv === 'g' ? '없어요' : '있어요';
      return r;
    };
    const disp = () => { const d = has(/가처분/), gu = !d && ((it('seize') || {}).lv === 'n' || SU.gap);  /* 판독 불가면 '없어요' 단정 안 함 */ return { id: 'disp', n: '가처분', lv: gu ? 'n' : d ? 'r' : 'g', v: gu ? '확인 못 함' : d ? '있어요' : '없어요', sv: gu ? '확인 필요' : d ? '있어요' : '없어요',
      s: gu ? '읽지 못한 곳이 있어 없다고 할 수 없어요. 원본에서 직접 확인해 주세요.' : d ? '이 집을 두고 다툼이 있어요. 지워지기 전에는 계약하지 않는 게 안전해요.' : '보이지 않아요.', more: [MORE.seize[1]] }; };
    const pick = ids => ids.map(row).filter(Boolean);
    const lvOf = rows => rows.some(r => r.lv === 'r') ? 'r' : rows.some(r => r.lv === 'n') ? 'n' : rows.some(r => r.lv === 'y') ? 'y' : 'g';
    const A = pick(['lien']), B = pick(['seize', 'lease']), C = pick(['own']).concat([disp()], pick(['auction', 'prov', 'trust', 'notice', 'other']));
    /* 담보 대출: 빚이 시세 대비 얼마나 되는지(시세를 알 때만) */
    const lien = A[0];
    if (lien && lien.lv === 'y' && o.price > 0 && sum.senior > 0) { const r = sum.senior / o.price; if (r >= 0.6) { lien.lv = 'r'; lien.s = `채권최고액 합계가 추정 시세의 ${Math.round(r * 100)}%예요. 보증보험 가입이 어렵고 경매 때 내 보증금이 뒤로 밀려요. ` + lien.s; } else lien.s = `채권최고액 합계는 추정 시세의 ${Math.round(r * 100)}%예요. ` + lien.s; }
    if (lien && lien.lv === 'y' && o.left != null && o.short > 0) lien.lv = 'r';
    const mk = (k, n, sub, rows) => ({ k, n, sub, rows, lv: lvOf(rows) });
    return [mk('loan', '집 담보 대출', '근저당·전세권 · 내 보증금이 보호되는지', A), mk('owner', '집주인', '압류·가압류 · 임차권등기(앞 세입자 보증금 미반환)', B), mk('title', '소유권', '단독·공동 · 가처분 · 경매개시결정 · 가등기 · 신탁', C)];
  }
  function verdict(A, sum) {
    const r = A.filter(a => a.lv === 'r'), n = A.filter(a => a.lv === 'n'), y = A.filter(a => a.lv === 'y');
    if (sum.unsure) return { lv: r.length ? 'r' : 'n', t: r.length ? `위험 신호가 있어요 — ${r.map(a => a.n).join('·')}` : '판독 불가 — 원본 확인이 필요해요', s: `등기부 일부를 읽지 못했어요(${(sum.q && sum.q.miss || []).map(z => z.t).join(' · ')}). 읽지 못한 부분은 '없음'으로 치지 않았어요.` };
    if (r.length) return { lv: 'r', t: `위험 신호가 있어요 — ${r.map(a => a.n).join('·')}`, s: '계약 전에 그 기록이 지워졌는지(말소) 꼭 확인해 주세요.' };
    if (n.length) return { lv: 'n', t: `일부는 확인이 필요해요 — ${n.map(a => a.n).join('·')}`, s: '아래 \'확인 필요\' 칸을 등기부 원본으로 직접 맞춰 봐 주세요.' };
    if (y.length) return { lv: 'y', t: `큰 위험은 안 보이지만 살펴볼 점이 있어요 — ${y.map(a => a.n).join('·')}`, s: '금액과 날짜를 한 번 더 보고, 아래 \'내 보증금 vs 경매 후 남는 돈\'을 확인해요.' };
    return { lv: 'g', t: '등기부에서 위험 신호를 찾지 못했어요', s: '잔금 직전에 등기부를 한 번 더 떼어 그사이 바뀐 게 없는지 확인해요.' };
  }

  /* ---------- ③ 내 보증금 vs 경매 후 남는 돈 ---------- */
  const RATIO = { apt: 0.8, offi: 0.7, villa: 0.7, '': 0.7 };
  /** o = { price, ratio, dep, senior, sdep(먼저 들어온 다른 세입자 보증금), sdepKnown(false = 다가구 등인데 모름), prio(최우선변제로 먼저 받는 돈 — 확정일 때만), unk(등기부 일부 미확인) } */
  function money(o) {
    const price = +o.price || 0, dep = +o.dep || 0; if (!(price > 0)) return null;
    const ratio = +o.ratio || 0.7; if (!(ratio >= 0.3 && ratio <= 1)) return null;   // 낙찰가율 30~100% 밖은 계산하지 않아요(조용히 바꾸지 않음)
    const sale = Math.round(price * ratio), senior = +o.senior || 0, sdep = +o.sdep || 0, half = v => Math.round(v / 2), prio = Math.min(+o.prio || 0, dep, half(sale));   // 최우선변제는 어느 값에서든 팔린 금액의 절반까지
    const ahead = senior + sdep, left = Math.max(0, sale - prio - ahead), back = dep > 0 ? Math.min(dep, prio + left) : 0, short = dep > 0 ? dep - back : 0;
    const noSdep = o.sdepKnown === false && !(sdep > 0);
    const lo = Math.max(0.3, ratio - 0.1), saleLo = Math.round(price * lo), prioLo = Math.min(prio, half(saleLo)), backLo = dep > 0 ? Math.min(dep, prioLo + Math.max(0, saleLo - prioLo - ahead)) : 0;   // 더 낮은 값도 같은 절반 한도로 다시 계산
    const lv = o.unk || noSdep ? 'n' : !(dep > 0) ? 'n' : short <= 0 ? 'g' : short < dep * 0.3 ? 'y' : 'r';
    const t = o.unk ? '등기부 일부를 읽지 못해 앞선 빚이 더 있을 수 있어요 — 아래 막대는 읽은 금액만으로 그린 참고예요. 원본 을구 금액을 꼭 확인해 주세요'
      : noSdep && dep > 0 ? '호수별로 나뉘지 않은 건물이라 먼저 들어온 다른 세입자 보증금을 알아야 계산이 맞아요 — 아래 \'직접 바꿔 보기\'에 넣어 주세요'
      : !(dep > 0) ? '내 보증금을 넣으면 경매 때 돌려받을 수 있는 돈을 계산해요'
      : short <= 0 ? '예상 경매가로 계산하면 내 보증금을 모두 돌려받을 수 있는 수준이에요' : `예상 경매가로 계산하면 내 보증금 중 약 ${man(short)}이 모자랄 수 있어요`;
    return { price, ratio, sale, senior, sdep, prio, ahead, left, dep, back, short, lv, t, lo, saleLo, prioLo, backLo, noSdep };
  }
  function barsHtml(M) {
    const top = Math.max(M.sale, M.ahead + M.dep, 1), W = v => Math.max(v > 0 ? 1.5 : 0, Math.min(100, v / top * 100)).toFixed(1);
    const bar = (k, v, c, note) => `<div class="rr-bar"><div class="rr-bl"><span>${esc(k)}</span><b>${esc(man(v))}</b></div><div class="rr-bt"><i style="width:${W(v)}%;background:${c}"></i></div>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
    return `<div class="rr-bars">${bar(`예상 경매가(시세 × ${Math.round(M.ratio * 100)}% 가정)`, M.sale, '#8B95A1')}${M.prio > 0 ? bar('최우선변제로 내가 먼저 받는 돈', M.prio, '#0E7A4F') : ''}${bar('나보다 먼저 받는 빚(채권최고액)', M.senior, '#E5484D')}${M.sdep > 0 ? bar('먼저 들어온 다른 세입자 보증금', M.sdep, '#F5A524') : ''}${M.dep > 0 ? bar('내 보증금', M.dep, '#191F28') : ''}${M.dep > 0 ? bar('돌려받을 수 있는 돈(추정)', M.back, '#3182F6', M.short > 0 ? `모자랄 수 있는 돈 ${man(M.short)}` : '') : ''}</div>`;
  }

  /* ---------- ⑥ 보증보험 가상 심사 ---------- */
  const GSRC = {
    hug: [{ n: '주택도시보증공사 전세반환보증 상품개요', u: 'https://www.khug.or.kr/hug/web/ig/dr/igdr000001.jsp', at: '2026-11-25' }, { n: '서울주거포털 전세보증금반환보증 안내', u: 'https://housing.seoul.go.kr/site/main/content/sh01_060400', at: '2026-12-28' }],
    hf: [{ n: '한국주택금융공사 전세지킴보증 안내(공식 사이트 — 검색 색인으로 확인, 원문 최종 확인 필요)', u: 'https://corp.hf.go.kr/ko/sub02/sub02_05_01.do', at: '' }],
    sgi: [{ n: 'SGI서울보증 전세금보장신용보험(공식 안내에서 최종 확인)', u: 'https://www.sgic.co.kr/', at: '' }]
  };
  /** c = 등기부·화면에서 알 수 있는 것 { dep, price, senior(채권최고액 합계|null=모름), sdep(먼저 들어온 다른 세입자 보증금|null=모름), metro, jeonse(살아 있는 전세권), bad(권리침해 목록|null=확인 못 함), trust, corp, use, joint, kind } */
  function guarantees(c) {
    const C = (ok, t, why) => ({ ok, t, why: why || '' }), dep = +c.dep || 0, price = +c.price || 0, senior = c.senior;
    const cap = c.metro == null ? null : c.metro ? 70000 : 50000, capT = c.metro == null ? '보증금 한도(수도권 7억·그 밖 5억 원)' : `보증금 ${man(cap)} 이하(${c.metro ? '수도권' : '수도권 밖'})`;
    /* 선순위 채권 = 나보다 앞선 근저당 등 채권최고액 + 먼저 들어온 다른 세입자 보증금(보증기관 안내의 '선순위 채권'). 둘 중 하나라도 모르면 통과로 치지 않아요 */
    const sen = senior == null || c.sdep == null ? null : senior + (+c.sdep || 0);
    const senWhy = senior == null ? '을구 금액을 다 읽지 못했어요' : c.sdep == null ? '먼저 들어온 다른 세입자 보증금을 모르면 판단할 수 없어요(다가구·단독은 위 \'직접 바꿔 보기\' 칸에 넣어 주세요)' : '';
    const right = c.bad == null ? C(null, '갑구에 경매신청·압류·가압류·가처분·가등기 같은 권리침해가 없음', '등기부 일부를 읽지 못했어요') : C(!c.bad.length, '갑구에 경매신청·압류·가압류·가처분·가등기 같은 권리침해가 없음', c.bad.length ? `있어요: ${c.bad.join('·')}` : '');
    const js = c.jeonse == null ? C(null, '전세권이 설정돼 있지 않음(있으면 말소하거나 보증기관으로 옮겨야 해요)') : C(!c.jeonse, '전세권이 설정돼 있지 않음(있으면 말소하거나 보증기관으로 옮겨야 해요)');
    const tr = C(c.trust == null ? null : !c.trust && !c.corp, '임대인이 신탁회사·법인이 아님(신탁·법인 임대인은 기관마다 따로 심사)', c.trust ? '신탁 등기가 있어요' : c.corp ? '집주인이 법인이에요' : '');
    const H = homeGate(c.use, c.useConflict), use = C(H.ok, HOME_T, H.why);   // 맨 앞 관문 — 주택이 아니면 다른 조건을 다 넘어도 '대상 아님'
    const jt = C(c.joint ? null : true, '공동담보(다른 집과 묶인 근저당)가 아님', c.joint ? '등기부에 공동담보 표시가 있어요 — 살아 있는 근저당에 붙은 것인지 공동담보목록으로 확인해요' : '');
    const debt = (r, t) => C(dep > 0 && price > 0 && sen != null ? dep + sen <= price * r : null, t, price > 0 ? `추정 시세 ${man(price)} 기준${sen == null ? ` · ${senWhy}` : ` · 선순위 채권 ${man(sen)}${+c.sdep > 0 ? `(다른 세입자 보증금 ${man(c.sdep)} 포함)` : ''}`}` : '시세를 찾지 못했어요');
    /* HF·SGI 는 기준을 공식 원문으로 아직 대조하지 못해(2차 자료) 조건을 다 넘어도 녹색(통과)으로 두지 않아요 — '통과(공식 확인 필요)' */
    const one = (k, n, cs, rest) => { cs = [use].concat(cs); const no = cs.filter(x => x.ok === false), q = cs.filter(x => x.ok == null), sec = !(GSRC[k] || []).some(x => x.at); return { k, n, cs, rest, gate: H.ok, lv: no.length ? 'r' : q.length || sec ? 'n' : 'g', r: H.ok === false ? '대상 아님' : no.length ? '가입 어려움' : q.length ? '확인 필요' : sec ? '통과(공식 확인 필요)' : '등기부 조건은 통과', src: GSRC[k] }; };
    /* HF 공식 안내(검색 색인으로 확인 — 원문 최종 확인 필요): 주택가액 = 시세 × 90%. 단독·다가구가 아니면 선순위 채권 ≤ 주택가액의 60%,
       단독·다가구는 선순위 채권 총액(먼저 들어온 세입자 보증금 포함) ≤ 주택가액의 80% 이면서 선순위 근저당 ≤ 주택가액의 60% */
    const hv = price > 0 ? Math.round(price * 0.9) : 0, multi = /단독주택|다가구주택|다중주택/.test(String(c.use || '')), hvT = hv ? `주택가액 ${man(hv)}(추정 시세 × 90%) 기준` : '시세를 찾지 못했어요';
    const hfSen = multi ? [C(hv && sen != null ? sen <= hv * 0.8 : null, '단독·다가구: 선순위 채권 총액(근저당 + 먼저 들어온 세입자 보증금) ≤ 주택가액(시세 × 90%)의 80%', sen == null ? senWhy : `${hvT} · 선순위 총액 ${man(sen)}`),
      C(hv && senior != null ? senior <= hv * 0.6 : null, '단독·다가구: 선순위 근저당 ≤ 주택가액(시세 × 90%)의 60%', senior == null ? senWhy : `${hvT} · 근저당 ${man(senior)}`)]
      : [C(hv && sen != null ? sen <= hv * 0.6 : null, '선순위 채권 ≤ 주택가액(시세 × 90%)의 60%', sen == null ? senWhy : `${hvT} · 선순위 채권 ${man(sen)}`)];
    const COMMON = ['공인중개사를 통한 계약·계약기간 1년 이상', '전입신고·확정일자·실제 거주', '전세계약 기간의 절반이 지나기 전에 신청', '위반건축물이 아님(건축물대장 — 아파트 제외)', '임대인이 보증 금지 대상이 아님(보증기관 조회)'];
    return [
      one('hug', 'HUG 전세보증금반환보증', [C(dep > 0 && cap ? dep <= cap : null, capT), debt(0.9, '보증금 + 선순위 채권(근저당 채권최고액 + 먼저 들어온 세입자 보증금) ≤ 주택가격의 90%'), C(price > 0 && sen != null ? sen <= price * 0.6 : null, '선순위 채권 ≤ 주택가격의 60%', sen == null ? senWhy : ''), right, js, tr, jt].concat(c.daeji === false ? [C(false, '건물과 땅(대지권)이 모두 임대인 것')] : []),
        COMMON.concat(['HUG는 주택가격을 KB·부동산원 시세(없으면 공시가격 × 140%)로 봐요 — 여기서는 집예보 실거래 시세로 대신 계산했어요'])),
      one('hf', 'HF 전세지킴보증', [C(dep > 0 && cap ? dep <= cap : null, capT), debt(0.9, '보증금 + 선순위 채권(근저당 채권최고액 + 먼저 들어온 세입자 보증금) ≤ 주택가격의 90%')].concat(hfSen, [right, js, tr]),
        COMMON.concat(['HF 전세자금보증으로 전세대출을 받았거나 함께 신청하는 경우에 들 수 있어요', '선순위 채권 산식(주택가액 = 시세 × 90%, 60%·단독·다가구 80%)은 HF 공식 사이트 안내를 검색 색인으로 확인했어요(2026-12-28) — 원문은 아직 직접 열어 보지 못해 공식 안내에서 꼭 확인', 'HF는 주택가격을 공사가 정한 방법으로 따로 산정해요 — 여기서는 집예보 실거래 시세로 대신 계산했어요'])),
      one('sgi', 'SGI 전세금보장신용보험', [C(dep > 0 ? (c.kind === 'apt' ? true : dep <= 100000) : null, c.kind === 'apt' ? '아파트는 보증금 한도 없음' : '아파트가 아니면 보증금 10억 원 이하'), debt(1, '보증금 + 선순위 채권(근저당 채권최고액 + 먼저 들어온 세입자 보증금) ≤ 주택가격'), right, js, tr],
        COMMON.concat(['기준은 2차 자료(금융사 비교 안내, 2026-12-12 확인)로 정리했어요 — SGI 공식 안내에서 꼭 확인']))
    ];
  }
  /* ---------- ⑦ 전세대출 가상 심사(공적 상품) ---------- */
  const LSRC = [{ n: '주택도시기금 기금e든든 — 버팀목 전세자금(2026 순자산 3.45억 원·보증금 70%·비도시 읍·면 100㎡ — 공식 사이트 검색 색인으로 확인, 원문 최종 확인 필요)', u: 'https://nhuf.molit.go.kr/FP/FP05/FP0502/FP05020101.jsp', at: '' }, { n: '경기도 주거복지포털 청년 버팀목 안내(전용 85㎡·보증금 3억 원)', u: 'https://housing.gg.go.kr/html/24204.do', at: '2026-12-28' }];
  function loans(c, hug) {
    const C = (ok, t, why) => ({ ok, t, why: why || '' }), dep = +c.dep || 0, area = +c.area || 0;
    const cap = c.metro == null ? null : c.metro ? 30000 : 20000;
    const H = homeGate(c.use, c.useConflict), mv = C(H.ok, HOME_T + ' — 전입신고가 되는 집', H.why);   // 맨 앞 관문
    /* 전용 85㎡ 이하 — 수도권 밖 '도시지역이 아닌 읍·면'은 100㎡까지. 읍·면인지·도시지역인지 모르면 85~100㎡는 확인 필요 */
    const aT = area > 0 ? `등기부 전용 ${area}㎡(${py(area)}평)` : '전용면적을 읽지 못했어요';
    const ar = !(area > 0) ? C(null, '전용면적 85㎡(25.7평) 이하(수도권 밖 도시지역이 아닌 읍·면은 100㎡)', aT) : area <= 85 ? C(true, '전용면적 85㎡(25.7평) 이하', aT)
      : area > 100 || c.metro === true || (c.metro === false && c.eup === false) ? C(false, '전용면적 85㎡(25.7평) 이하(수도권 밖 도시지역이 아닌 읍·면은 100㎡)', aT + (area <= 100 ? (c.metro ? ' · 수도권은 85㎡까지' : ' · 읍·면이 아닌 동 지역은 85㎡까지') : ''))
      : C(null, '전용면적 85㎡(25.7평) 이하(수도권 밖 도시지역이 아닌 읍·면은 100㎡)', aT + (c.eup ? ' · 수도권 밖 읍·면이에요. 도시지역(토지이용계획)이 아니면 100㎡까지 돼요 — 토지이음에서 용도지역을 확인해 주세요' : ' · 수도권 밖 읍·면이고 도시지역이 아니면 100㎡까지 돼요 — 주소와 용도지역을 확인해 주세요'));
    const right = C(c.bad == null ? null : !c.bad.length && !c.trust, '압류·가압류·경매·신탁 등 권리 문제가 없음(은행 심사에서 막혀요)', c.bad && c.bad.length ? `있어요: ${c.bad.join('·')}` : c.trust ? '신탁 등기가 있어요' : '');
    const one = (n, cs, rest, note) => { const no = cs.filter(x => x.ok === false), q = cs.filter(x => x.ok == null); return { n, cs, rest, note, gate: H.ok, lv: no.length ? 'r' : q.length ? 'n' : 'g', r: H.ok === false ? '대상 아님' : no.length ? '어려움' : q.length ? '확인 필요' : '집 조건은 통과' }; };
    return [
      one('버팀목 전세자금대출(일반)', [mv, C(dep > 0 && cap ? dep <= cap : null, cap ? `보증금 ${man(cap)} 이하(${c.metro ? '수도권' : '수도권 밖'} · 신혼·신생아 가구는 더 높아요)` : '보증금 한도(수도권 3억·그 밖 2억 원)'), ar, right],
        ['무주택 세대주(세대원 모두 무주택)', '부부 합산 연소득 5천만 원 이하(신혼 7,500만·신생아 1억 3천만 원 등 가구별 다름)', '부부 합산 순자산 3억 4,500만 원 이하(2026년 기준)', '개인 신용·기존 대출', '대출 한도: 보증금의 70% 이내(일반 가구 — 신혼·청년 등 가구 유형별 비율·상한이 달라요)'],
        '순자산·대출 비율·읍·면 100㎡ 기준은 주택도시기금 공식 사이트 안내를 검색 색인으로 확인했어요(2026-12-28 — 원문 최종 확인 필요). 기준은 해마다 바뀌고 최종 심사는 기금e든든·취급 은행에서 해요.'),
      one('안심전세대출(HUG 보증)', [mv, C(hug ? (hug.lv === 'r' ? false : hug.lv === 'g' ? true : null) : null, 'HUG 전세보증금반환보증 조건을 통과(함께 가입하는 상품)', hug ? `위 HUG 가상 심사: ${hug.r}` : ''), right],
        ['무주택 세대주', '소득·신용 기준(HUG·취급 은행 심사)', 'HUG 반환보증과 같이 가입'], 'HUG·취급 은행 공식 안내에서 최신 조건을 확인해요.')
    ];
  }
  const ckHtml = x => `<ul class="rr-ck">${x.cs.map(c => `<li class="${c.ok === true ? 'ok' : c.ok === false ? 'no' : 'q'}"><span aria-hidden="true">${c.ok === true ? '✓' : c.ok === false ? '✕' : '?'}</span><div>${esc(c.t)}${c.why ? `<small>${esc(c.why)}</small>` : ''}</div></li>`).join('')}</ul>`;
  const restHtml = r => `<details class="rr-rest"><summary>나머지 조건 확인하기 (${r.length})</summary><ul>${r.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>`;
  const srcHtml = a => (a || []).length ? `<p class="rr-src">근거: ${a.map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.n)} ↗</a>${s.at ? ` (${esc(s.at.replace(/-/g, '.'))} 확인)` : ''}`).join(' · ')}</p>` : '';

  /* ---------- ④ 보증금 지키는 3가지 조건 ---------- */
  const KEEP = [
    { t: '이사하는 날 바로 전입신고 + 확정일자', s: '잔금을 보내는 날 주민센터나 정부24에서 전입신고를 하고 계약서에 확정일자를 받아요. 보호는 전입신고 다음 날 0시부터 시작돼요. 잔금 직전 등기부를 한 번 더 떼어 그사이 새 근저당이 없는지도 봐요.' },
    { t: '보증금을 다 돌려받기 전엔 주소를 옮기지 않기 · 실제로 살기', s: '만기에 보증금을 못 받았는데 다른 곳으로 전입하면 보호를 잃어요. 꼭 옮겨야 하면 임차권등기명령을 먼저 신청해 등기된 것을 확인한 뒤 옮겨요. 관리비·공과금 영수증처럼 실제로 산 증거를 모아 둬요.' },
    { t: '경매가 시작되면 배당요구 마감일까지 배당요구', s: '집이 경매에 넘어가면 법원이 정한 배당요구 종기(마감일)까지 배당요구를 해야 보증금을 나눠 받아요. 법원 우편·대법원 경매정보를 확인하고 마감일을 놓치지 않게 전문가와 상의해요.' }];

  /* ---------- ⑨ 등기 재구성 문서 — 파서 결과로 표제부·갑구·을구를 인터넷등기소 원본 표 모양으로 다시 그려요 ----------
     칸: 순위번호 · 등기목적 · 접수 · 등기원인 · 권리자 및 기타사항. 말소된 줄은 빨간 줄긋기, 말소 기록 줄은 [지워진 기록 숨기기]로 함께 숨겨요.
     판독 못 한 줄·칸은 '읽지 못함'(지어내지 않음). 이름은 가리고 주민번호·주소는 보여 주지 않아요. 좁은 화면(640px 이하)은 한 줄 = 카드 */
  const NR = '<span class="rr-nr">읽지 못함</span>';
  const maskNm = v => { if (GG && GG.maskName) return GG.maskName(v); const a = Array.from(String(v || '').trim()); return a.length <= 1 ? '*' : a.length === 2 ? a[0] + '*' : a[0] + '*'.repeat(a.length - 2) + a[a.length - 1]; };
  const amtLab = p => /전세권/.test(p) ? '전세금' : /임차권/.test(p) ? '임차보증금' : /(압류|가압류|경매|가처분)/.test(p) ? '청구금액' : '채권최고액';
  const noKey = n => { const m = /^(\d+)(?:-(\d+))?$/.exec(String(n)); return m ? +m[1] * 1000 + (+m[2] || 0) : -1; };
  function docRow(x, chg) {
    const X = x._x || {}, off = !!(x.cancelled && !x.rec && !x.sub);
    const td = (h, v) => `<td data-h="${h}"${/^<span class="rr-dash">—<\/span>$/.test(v) ? ' class="e"' : ''}><span>${v}</span></td>`;
    const rc = x.at ? `${esc(dot(x.at))}${X.rno ? `<br>제${esc(X.rno)}호` : ''}` : NR;
    const cause = [X.cAt ? esc(dot(X.cAt)) : '', esc(x.cause || '')].filter(Boolean).join(' ') || '<span class="rr-dash">—</span>';
    const who = [];
    /* 금액은 그 줄에 원래 적힌 글자 그대로(부기 변경으로 바뀐 금액은 변경 줄에) — 원래 금액을 못 찾았는데 변경 줄이 있으면 '원본 확인' */
    const changed = !!(chg && chg.has(x.no));
    if (X.amt0) who.push(`${amtLab(x.purpose)} 금${esc(X.amt0)}원`); else if (x.amount && !changed) who.push(`${amtLab(x.purpose)} 금${esc(x.amount)}원`); else if (x.amount || x.amtBad) who.push(`${amtLab(x.purpose)} ${NR}`);
    if (x.owners && x.owners.length) x.owners.forEach(o => who.push(`공유자 지분 ${o.den > 0 && o.num > 0 ? `${o.den}분의 ${o.num}` : NR} ${o.name ? esc(maskNm(o.name)) : NR}`));
    else if (x.holder) who.push(`${esc(x.role || '권리자')} ${esc(maskNm(x.holder))}`);
    if (x.trust) who.push('신탁원부 있음');
    if (x.cut && x.cut.length) who.push(esc(x.cut.map(n => n + '번 등기 말소').join(', ')));
    return { k: noKey(x.no), h: `<tr class="${off ? 'off' : ''}${x.rec ? ' rec' : ''}">${td('순위번호', esc(x.no))}${td('등기목적', esc(x.purpose) + (off ? ' <em class="rr-offtag">말소됨</em>' : ''))}${td('접수', rc)}${td('등기원인', cause)}${td('권리자 및 기타사항', who.join('<br>') || '<span class="rr-dash">—</span>')}</tr>` };
  }
  const HEAD = '<thead><tr><th class="c1">순위번호</th><th class="c2">등기목적</th><th class="c3">접수</th><th class="c4">등기원인</th><th>권리자 및 기타사항</th></tr></thead>';
  function docSec(sec, rows, miss, q) {
    const nm = sec === 'gap' ? '갑구' : '을구', cap = sec === 'gap' ? '【 갑 구 】 ( 소유권에 관한 사항 )' : '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )';
    const whole = (t) => `<tr class="nr"><td data-h="${nm}" colspan="5"><span>${t}</span></td></tr>`;
    let body = '';
    if (miss.some(z => z.k === sec)) body = whole(`<b>${nm}를 읽지 못했어요</b> — ${nm} 전체를 원본에서 직접 확인해 주세요.`);
    else {
      const chg = new Set((rows || []).filter(y => /-/.test(y.no) && y.sub && y.amount).map(y => y.no.split('-')[0]));   // 부기 변경으로 금액이 바뀐 본 줄
      const R = (rows || []).map(x => docRow(x, chg));
      miss.filter(z => z.k === 'rows').map(z => /^(갑구|을구)\s+(\S+?)번 줄/.exec(z.t)).filter(x => x && x[1] === nm).forEach(x => {
        R.push({ k: x[2] === '첫' ? -1 : noKey(x[2]), h: `<tr class="nr"><td data-h="순위번호"><span>${esc(x[2] === '첫' ? '(앞부분)' : x[2])}</span></td><td data-h="내용" colspan="4"><span>${NR} — 이 줄은 글자를 제대로 나누지 못했어요. 원본에서 직접 확인해 주세요.</span></td></tr>` });
      });
      R.sort((a, b) => a.k - b.k);
      body = R.map(r => r.h).join('');
      if (miss.some(z => z.k === sec + 'Rows')) body += whole(`${NR} — ${nm}에 적힌 줄을 읽지 못했어요.`);
      if (!R.length && sec === 'eul' && q.eulNone) body = whole('기록사항 없음(등기부에 그렇게 적혀 있어요)');
      else if (!body) body = whole('읽은 줄이 없어요 — 원본에서 확인해 주세요.');
    }
    return `<table class="rr-dt"><caption>${cap}</caption>${HEAD}<tbody>${body}</tbody></table>`;
  }
  function docHtml(reg, sum) {
    reg = reg || {}; const T = reg.title || {}, q = reg.q || {}, miss = q.miss || [];
    const area = +T.area || 0, kv = (h, v) => `<tr><th>${h}</th><td>${v}</td></tr>`;
    const tMiss = miss.some(z => z.k === 'title');
    const title = `<table class="rr-tb rr-tt"><caption>【 표 제 부 】${T.kind ? ` ( ${esc(T.kind)} )` : ''}</caption><tbody>${tMiss ? `<tr class="nr"><td colspan="2">${NR} — 표제부를 찾지 못했어요. 원본에서 확인해 주세요.</td></tr>` : ''}
      ${kv('소재지번·건물명칭 및 번호', T.addr ? esc(T.addr) : NR)}${kv('건물 종류(표제부 글자)', T.use ? esc(T.use) : NR)}${kv('전유부분 면적', area ? `${area}㎡ (${py(area)}평)` : T.kind && T.kind !== '집합건물' ? '<span class="rr-dash">—</span> (호수별 전유부분이 없는 건물)' : NR)}
      ${T.kind === '집합건물' ? kv('대지권', T.daeji ? '대지권 표시 있음' : '<span class="rr-nr">찾지 못함</span> (대지권 표시가 원본에 있는지 확인)') : ''}</tbody></table>`;
    const nOff = (reg.gap || []).concat(reg.eul || []).filter(x => x.cancelled && !x.rec && !x.sub).length;
    const n = (reg.gap || []).length + (reg.eul || []).length;
    return `<h3>등기 재구성 문서 보기 <small>원본 표 모양 · 말소 줄은 빨간 줄</small></h3>
      <p class="rr-doc-top"><b>원본과 꼭 맞춰 보세요.</b> 올린 파일에서 집예보가 읽은 내용으로 원본(인터넷등기소 발급 등기부) 표 모양을 다시 그린 것이라 원본이 아니에요. 순위번호·접수 날짜·금액이 원본과 같은지 한 줄씩 대조해 주세요. 이름은 가리고, 주민번호·주소는 넣지 않았어요.${miss.length ? `<br><b class="rr-nrb">읽지 못한 곳: ${esc(miss.map(z => z.t).join(' · '))}</b> — '읽지 못함' 칸은 원본으로만 확인할 수 있어요.` : ''}</p>
      <div class="rr-doc-tools"><button type="button" data-rr-off data-n="${nOff ? ` (${nOff}줄)` : ''}" aria-pressed="false">지워진 기록 숨기기${nOff ? ` (${nOff}줄)` : ''}</button><button type="button" data-rr-go="ez">쉽게 읽는 등기부로 가기 ↓</button></div>
      <details class="rr-x rr-docv" data-rr-doc><summary>표제부·갑구·을구 표 펼치기 (${n}줄)</summary><div class="rr-docb">${title}${docSec('gap', reg.gap, miss, q)}${docSec('eul', reg.eul, miss, q)}
      <p class="rr-src">'—'는 원본에 없거나 집예보가 따로 읽지 않는 칸이에요. 접수번호(제○호)·등기원인 날짜는 원문에서 같은 순위번호·날짜가 한 번만 보일 때만 적었어요.</p></div></details>`;
  }

  /* ---------- 화면 ---------- */
  const CSS = `.rr{border:1.5px solid #E5E8EB;border-radius:18px;background:#fff;padding:16px;margin:0 0 14px;font-size:15px;line-height:1.6;color:#191F28;word-break:keep-all;overflow-wrap:anywhere}
.rr *{box-sizing:border-box}.rr h3{font-size:17px;margin:22px 0 8px;line-height:1.4}.rr h3 small{font-size:13px;font-weight:600;color:#6B7684;margin-left:4px}.rr p{margin:6px 0}
.rr-hd{border-radius:14px;padding:14px;color:#fff;background:#333D4B}.rr-hd.lv-g{background:#0E7A4F}.rr-hd.lv-y{background:#8A5A00}.rr-hd.lv-r{background:#B42318}.rr-hd.lv-n{background:#4E5968}
.rr-hd b{display:block;font-size:19px;line-height:1.4}.rr-hd p{margin:6px 0 0;font-size:14px;opacity:.95}.rr-hd small{display:block;margin-top:8px;font-size:12.5px;opacity:.9}
.rr-ar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px;align-items:start}@media(max-width:640px){.rr-ar{grid-template-columns:1fr}}
.rr-a{border:1px solid #E5E8EB;border-radius:14px;padding:10px 12px;min-width:0}.rr-a>header{display:flex;align-items:center;justify-content:space-between;gap:8px}.rr-a>header b{font-size:16px}
.rr-a>p{margin:2px 0 6px;font-size:12.5px;color:#6B7684}.rr-chip{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:800;border-radius:999px;padding:2px 10px}
.lv-g .rr-chip,.rr-chip.lv-g{background:#E7F6EF;color:#0E7A4F}.lv-y .rr-chip,.rr-chip.lv-y{background:#FFF4DB;color:#8A5A00}.lv-r .rr-chip,.rr-chip.lv-r{background:#FDECEC;color:#B42318}.lv-n .rr-chip,.rr-chip.lv-n{background:#F2F4F6;color:#4E5968}
.rr-a details{border-top:1px solid #F0F1F3;padding:6px 0}.rr-a summary{cursor:pointer;display:flex;gap:6px;align-items:flex-start;font-size:14px;min-height:36px;list-style:none}.rr-a summary::-webkit-details-marker{display:none}
.rr-a summary .rr-v{margin-left:auto;font-weight:800;white-space:nowrap}.rr-a summary .rr-v.lv-r{color:#B42318}.rr-a summary .rr-v.lv-y{color:#8A5A00}.rr-a summary .rr-v.lv-g{color:#0E7A4F}.rr-a summary .rr-v.lv-n{color:#4E5968}
.rr-a summary::after{content:'더보기';font-size:12px;color:#4338CA;white-space:nowrap;padding-top:1px}.rr-a details[open] summary::after{content:'접기'}.rr-a .rr-d{font-size:13.5px;color:#333D4B;padding:2px 0 4px}.rr-a .rr-d p{margin:4px 0}.rr-a .rr-here{background:#F7F8FA;border-radius:10px;padding:6px 8px}
.rr-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:6px 0}.rr-in label{display:flex;flex-direction:column;gap:3px;font-size:13px;font-weight:700;color:#4E5968;min-width:0}
.rr-in input{width:100%;min-height:46px;border:1px solid #D1D6DB;border-radius:12px;padding:0 10px;font:inherit;font-size:16px}.rr-in .rr-w{grid-column:1/-1}
.rr-m{border-radius:12px;padding:10px 12px;font-weight:800;margin:6px 0}.rr-m.lv-g{background:#E7F6EF;color:#0E7A4F}.rr-m.lv-y{background:#FFF4DB;color:#8A5A00}.rr-m.lv-r{background:#FDECEC;color:#B42318}.rr-m.lv-n{background:#F2F4F6;color:#4E5968}
.rr-bars{margin:8px 0}.rr-bar{margin:8px 0}.rr-bl{display:flex;justify-content:space-between;gap:8px;font-size:13.5px}.rr-bl b{white-space:nowrap}.rr-bt{height:12px;background:#F2F4F6;border-radius:6px;overflow:hidden;margin-top:3px}.rr-bt i{display:block;height:100%;border-radius:6px}.rr-bar small{color:#B42318;font-weight:700;font-size:12.5px}
.rr details.rr-how,.rr details.rr-rest,.rr details.rr-x{border:1px solid #E5E8EB;border-radius:12px;padding:0 12px;margin:8px 0}.rr details.rr-how summary,.rr details.rr-rest summary,.rr details.rr-x summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:700;font-size:14px;color:#4338CA}
.rr-how div,.rr-rest ul{font-size:13.5px;color:#333D4B;padding-bottom:8px}.rr-rest ul{margin:0;padding-left:20px}.rr-src{font-size:12.5px;color:#6B7684;line-height:1.6}.rr-src a{color:#4338CA}
.rr-keep{list-style:none;margin:0;padding:0;counter-reset:k}.rr-keep li{border:1px solid #E5E8EB;border-radius:12px;padding:10px 12px;margin:6px 0}.rr-keep label{display:flex;gap:10px;align-items:flex-start;font-weight:800;font-size:15px;cursor:pointer}
.rr-keep input{width:22px;height:22px;flex:none;margin-top:2px}.rr-keep p{font-size:13.5px;color:#4E5968;margin:4px 0 0 32px}
.rr-tb{width:100%;border-collapse:collapse;font-size:13.5px;margin:6px 0}.rr-tb th,.rr-tb td{border-bottom:1px solid #F0F1F3;padding:7px 6px;text-align:left;vertical-align:top}.rr-tb th{color:#6B7684;font-weight:700;width:34%}.rr-tb.rr-sp th{width:auto}.rr-tb.rr-sp td:first-child{min-width:9em}.rr-tb.rr-sp td.n,.rr-tb.rr-sp th.n{width:6.5em}.rr-tb td.n,.rr-tb th.n{text-align:right;white-space:nowrap}.rr-tb tr.on td{background:#EEF2FF;font-weight:800}
.rr-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0}.rr-tabs button{min-width:0;min-height:52px;border:1px solid #D1D6DB;background:#fff;border-radius:12px;font:inherit;font-size:14px;font-weight:800;padding:4px 6px;cursor:pointer;color:#333D4B;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1.2}
.rr-tabs button[aria-selected=true]{background:#4338CA;border-color:#4338CA;color:#fff}.rr-tabs button[aria-selected=true] .rr-chip{background:#fff}.rr-tabs button span{font-size:11.5px;font-weight:700;padding:1px 6px;white-space:nowrap}.rr-gp{border:1px solid #E5E8EB;border-radius:12px;padding:10px 12px}.rr-gp[hidden]{display:none}
.rr-gp h4,.rr-ln h4{margin:0 0 4px;font-size:15px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.rr-ck{list-style:none;margin:6px 0;padding:0}.rr-ck li{display:flex;gap:8px;padding:5px 0;font-size:13.5px;border-top:1px solid #F7F8FA}.rr-ck li>span{flex:none;width:20px;font-weight:900;text-align:center}.rr-ck li.ok>span{color:#0E7A4F}.rr-ck li.no{color:#B42318;font-weight:700}.rr-ck li.q>span{color:#8B95A1}.rr-ck small{display:block;color:#6B7684;font-weight:500;font-size:12.5px}
.rr-ln{border:1px solid #E5E8EB;border-radius:12px;padding:10px 12px;margin:8px 0}.rr-ln small{color:#6B7684;font-size:12.5px}
.rr-alert{border:2px solid #E5484D;background:#FFF5F5;border-radius:12px;padding:10px 12px;margin:10px 0 0;font-size:14px}.rr-alert b{color:#B42318}
.rr-note{font-size:12.5px;color:#6B7684;border-top:1px solid #F0F1F3;margin-top:18px;padding-top:10px;line-height:1.65}
.rr-doc-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}.rr-doc-tools button{min-height:40px;border:1px solid #D1D6DB;background:#fff;border-radius:999px;font:inherit;font-size:13.5px;font-weight:700;padding:0 12px;cursor:pointer}
.rr-hide-off .ez-rows li.ez-off{display:none}
.rr-doc-top{background:#FFF8E6;border:1px solid #F5D48A;border-radius:12px;padding:10px 12px;font-size:13.5px;color:#4E3B00}.rr-nrb{color:#B42318}
.rr-docb{padding:0 0 10px}.rr-tt caption,.rr-dt caption{text-align:left;font-weight:800;font-size:14px;color:#191F28;padding:10px 0 4px}
.rr-dt{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0 10px;border-top:2px solid #333D4B}
.rr-dt th,.rr-dt td{border:1px solid #E5E8EB;padding:6px;text-align:left;vertical-align:top;overflow-wrap:anywhere;word-break:keep-all}.rr-dt th{background:#F7F8FA;font-weight:700;color:#4E5968}
.rr-dt th.c1{width:4.8em}.rr-dt th.c2{width:22%}.rr-dt th.c3{width:8.5em}.rr-dt th.c4{width:17%}
.rr-dt tr.off td>span{color:#B42318;text-decoration:line-through;text-decoration-color:#E5484D;text-decoration-thickness:1.5px}.rr-offtag{font-style:normal;font-size:11.5px;font-weight:800;color:#fff;background:#E5484D;border-radius:6px;padding:0 5px;text-decoration:none;display:inline-block}
.rr-dt tr.nr td{background:#FFF5F5}.rr-nr{display:inline-block;font-weight:800;color:#B42318;background:#FDECEC;border-radius:6px;padding:0 6px}.rr-dash{color:#8B95A1}
.rr-hide-off .rr-dt tr.off,.rr-hide-off .rr-dt tr.rec{display:none}
@media(max-width:640px){.rr-dt{table-layout:auto;border-top:0}.rr-dt thead{display:none}.rr-dt,.rr-dt tbody,.rr-dt tr,.rr-dt td{display:block;width:100%}
.rr-dt caption{display:block}.rr-dt tr{border:1px solid #E5E8EB;border-radius:12px;margin:8px 0;padding:6px 10px;background:#fff}.rr-dt tr.off{border-color:#F5B5B5}
.rr-dt td{border:0;padding:3px 0;display:grid;grid-template-columns:6.8em minmax(0,1fr);gap:8px}.rr-dt td::before{content:attr(data-h);color:#6B7684;font-weight:700;font-size:12.5px}.rr-dt tr.nr td{background:none}.rr-dt td.e{display:none}}
@media print{.rr details{display:block}.rr details>*{display:block}.rr-in input{border:0}}`;
  function style() { if (typeof document === 'undefined' || document.getElementById('rrCss')) return; const s = document.createElement('style'); s.id = 'rrCss'; s.textContent = CSS; document.head.appendChild(s); }

  /** 계산 한 벌(화면·시험 같은 값) — reg, sum(guard summary), rep(guard regReport), st = { dep, wolse, price(사용자 고친 시세), ratio, sdep }, L = lookup 결과 */
  function model(reg, sum, rep, st, L) {
    st = st || {}; L = L || {};
    const t = (reg && reg.title) || {}, p = L.p || addrParts(t.addr), it = id => (rep.items || []).find(i => i.id === id);
    const eulUnk = !!(it('lien') && it('lien').lv === 'n'), gapUnk = !!(it('seize') && it('seize').lv === 'n');
    if (L.price && !priceable(L.bld ? '' : t.use, L.bld, L.bld && L.bld.conflict ? useCls(L.bld.reg) : L.bld ? useCls(L.bld.use) : t.mixed ? '' : useCls(t.use))) L = Object.assign({}, L, { price: null, why: 'use' });
    const auto = L.price ? L.price.med : 0, price = +st.price > 0 ? +st.price : auto;
    const kind = L.kind || kindOf(t, L.bld && L.bld.use);
    /* 낙찰가율은 30~100%만 — 밖이면 경고하고 계산 보류(화면 표기와 계산 값이 늘 같게) */
    const rIn = +st.ratio || 0, ratioBad = rIn > 0 && !(rIn >= 30 && rIn <= 100), ratioUser = rIn > 0 && !ratioBad;
    const ratio = ratioUser ? rIn / 100 : RATIO[kind] || 0.7;
    const zone = zoneOf(p), at = baseDate(reg), sale = price > 0 && !ratioBad ? Math.round(price * ratio) : 0;
    const useConflict = !!(L.bld && L.bld.conflict), use = L.bld ? (useConflict ? '' : L.bld.use) : (t.use || '');   // 건축물대장(같은 건물) → 없으면 등기부 표제부 글자 · 서로 다르면 모름
    const home = homeGate(use, useConflict);
    /* 먼저 들어온 다른 세입자 보증금: 호수별로 나뉜 집(집합건물)이면 같은 집에 다른 세입자가 없어 0, 그 밖(다가구·단독 등)은 사용자가 칸에 넣어야(0 포함) 알 수 있어요 */
    const sdepKnown = t.kind === '집합건물' || !!st.sdepSet || +st.sdep > 0, sdep = +st.sdep || 0;
    const SP = smallPrio({ zone, dep: st.dep, sale, at, unk: eulUnk, unsure: !!sum.unsure, use, conflict: useConflict });
    const M = ratioBad ? null : money({ price, ratio, dep: st.dep, senior: sum.senior, sdep, sdepKnown, prio: SP.lv === 'g' ? SP.get || 0 : 0, unk: eulUnk || !!sum.unsure });   // 최우선변제는 확정(g)일 때만 계산에 넣음
    const A = areas(rep, sum, { reg, price, left: M ? M.left : null, short: M && M.lv !== 'n' ? M.short : 0 });
    const V = verdict(A, sum);
    const F = sum.flags || {}, bad = gapUnk ? null : [F.auction && '경매개시결정', F.seize && '압류·가압류·가처분', F.prov && '가등기'].filter(Boolean);   // flags.seize = 압류·가압류·가처분(guard-core 분류)
    const sd = sidoFull(p.sido), metro = sd ? METRO_SIDO.indexOf(sd) >= 0 : null;
    const corp = /(주식회사|\(주\)|유한회사|법인)/.test(sum.owner || '');
    const cx = { dep: st.dep, price, senior: eulUnk || sum.unsure ? null : sum.senior, sdep: sdepKnown ? sdep : null, metro, jeonse: eulUnk ? null : (sum.liens || []).some(l => l.kind === '전세권'), bad, trust: gapUnk ? null : !!F.trust, corp, use, joint: !!t.joint, kind, daeji: t.daeji, area: t.area, useConflict, eup: p.dong ? /(읍|면)(\s|$)/.test(p.dong) : undefined };
    const GU = guarantees(cx), LO = loans(cx, GU[0]);
    return { t, p, kind, price, auto, ratio, ratioBad, ratioUser, rIn, sale, zone, src: L, SP, M, A, V, GU, LO, eulUnk, gapUnk, use, useConflict, home, metro, sdepKnown };
  }
  function moveWarn(use, conflict) {
    if (conflict) return `<div class="rr-alert"><b>등기부와 건축물대장의 건물 용도가 서로 달라요.</b> 주택인지 확인되기 전에는 보증보험·전세대출·최우선변제를 '된다'고 보지 않았어요. 정부24·세움터에서 이 호수의 건축물대장을 떼어 용도를 확인해 주세요.</div>`;
    if (!use) return '';
    if (/근린생활/.test(use)) return `<div class="rr-alert"><b>건물 용도가 '${esc(use)}'(상가)예요.</b> 주택이 아니라 전입신고를 해도 주택임대차 보호를 받기 어렵고, 보증보험·공적 전세대출도 막혀요. 계약 전에 꼭 다시 생각해 보세요.</div>`;
    if (/업무시설/.test(use) && !/오피스텔/.test(use)) return `<div class="rr-alert"><b>건물 용도가 '${esc(use)}'예요.</b> 주거용으로 전입신고가 되는지 먼저 확인해요. 전입이 안 되면 아래 보호 장치가 모두 적용되지 않아요.</div>`;
    if (homeGate(use).ok === false) return `<div class="rr-alert"><b>건물 용도가 '${esc(use)}'예요.</b> 주택이 아니라 보증보험·공적 전세대출 대상이 아니고, 실제로 집으로 쓰는지에 따라 주택임대차 보호도 못 받을 수 있어요. 계약 전에 꼭 다시 생각해 보세요.</div>`;
    return '';
  }
  function bldTxt(L) {
    const b = L && L.bld; if (!b) return '확인 필요 — 정부24·세움터에서 건축물대장을 떼어 봐요';
    if (b.conflict) return `확인 필요 — 등기부 표제부(${b.reg})와 건축물대장(${b.seen})의 용도가 서로 달라요. 정부24·세움터에서 이 호수의 건축물대장을 떼어 봐요`;
    if (b.by !== '건축물대장' && L.bldWhy) return `${b.use} (등기부 표제부 — 같은 지번에 ${L.bldWhy === 'multi' ? '건물이 여러 개 있어 어느 건물 건축물대장인지 확정하지 못했어요' : '이름이 같은 건물의 건축물대장을 찾지 못했어요'})`;
    return b.by === '건축물대장' ? `${b.use} (건축물대장${b.at ? ` · ${String(b.at).replace(/-/g, '.')} 확인` : ''})` : `${b.use} (등기부 표제부 — 건축물대장 자료가 아직 없어 등기부 글자로 채웠어요)`;
  }
  function priceHow(m, L) {
    L = m.src || L;   // 용도 관문에서 뺀 시세를 화면이 다시 쓰지 않게
    const P = L && L.price;
    if (+((m.st || {}).price) > 0) return '직접 넣은 시세로 계산했어요.';
    const nms = L && L.names && L.names.length ? `(${L.names.slice(0, 4).map(esc).join('·')})` : '';
    if (!P && L && L.why === 'multi') return `같은 지번에 건물이 여러 개 있어${nms} 어느 건물 시세인지 확정하지 못했어요. 다른 건물 시세가 섞이지 않게 자동 계산은 하지 않았어요 — '직접 바꿔 보기'에 이 집 시세를 넣어 주세요.`;
    if (!P && L && L.why === 'name') return `같은 지번 거래 자료의 건물 이름${nms}이 등기부 건물 이름과 맞지 않아 그 시세는 쓰지 않았어요(다른 건물일 수 있어요). '직접 바꿔 보기'에 이 집 시세를 넣어 주세요.`;
    if (!P && L && L.why === 'use') return `이 건물 용도가 아파트·오피스텔·빌라로 확인되지 않아 집 시세를 대신 넣지 않았어요. '직접 바꿔 보기'에 이 건물의 시세를 넣어 주세요.`;
    if (!P) return L && L.why === 'wait' ? '집예보 실거래 시세를 찾는 중이에요…' : L && L.why === 'area' ? '등기부 전용면적과 같은 면적대의 거래를 찾지 못해(또는 전용면적을 읽지 못해) 다른 평형 시세는 쓰지 않았어요. \'직접 바꿔 보기\'에 집값을 넣으면 계산해요.' : '이 집의 최근 1년 실거래 시세를 찾지 못했어요(주소·지번을 읽지 못했거나 1년 안에 같은 면적 거래가 없어요). \'직접 바꿔 보기\'에 집값을 넣으면 계산해요.';
    const area = +(m.t && m.t.area) || 0;
    return `${esc(P.name || '')}${P.band ? ` ${esc(P.band)}` : ''} ${esc(P.lab)}(${dot(P.from)}~${dot(P.to)} 계약) 실거래 ${P.n}건의 가운데값 ${esc(man(P.med))}${P.by === 'ppy' ? `(1년 안에 같은 면적 거래가 없어 면적 차이 20% 안 거래 ${P.n}건의 전용 3.3㎡(1평)당 ${esc(man(P.ppy))} × 내 집 전용 ${area}㎡(${py(area)}평)로 환산)` : P.ppy ? ` · 전용 3.3㎡(1평)당 ${esc(man(P.ppy))}` : ''}${P.few ? ' · 거래가 적어 참고용이에요' : ''}.`
      + ` 자료: 국토교통부 실거래가 신고(집예보 공개 자료${L.dataTo ? `, ${String(L.dataTo).slice(0, 4)}년 ${+String(L.dataTo).slice(4, 6)}월 신고분까지` : ''}).`;
  }
  function html(m, L, st, reg, sum) {
    const T = m.t || {}, area = +T.area || 0;
    const asof = sum.asof ? `등기부 ${sum.asof.replace(/-/g, '.')} 열람 기준` : '열람일을 읽지 못했어요';
    const head = `<div class="rr-hd lv-${m.V.lv}" role="status"><b>${ICON[m.V.lv]} ${esc(m.V.t)}</b><p>${esc(m.V.s)}</p><small>${esc(asof)} · 지워진(말소) 기록은 판단에서 뺐어요${reg && reg.rebuilt ? ' · 원본이 아닌 재구성본이에요' : ''}</small></div>`;
    const area3 = `<div class="rr-ar">${m.A.map(a => `<section class="rr-a lv-${a.lv}" aria-label="${esc(a.n)}"><header><b>${esc(a.n)}</b><span class="rr-chip lv-${a.lv}">${ICON[a.lv]} ${LV[a.lv]}</span></header><p>${esc(a.sub)}</p>
      ${a.rows.map(r => `<details><summary><span>${esc(r.n)}</span><span class="rr-v lv-${r.lv}">${esc(r.sv)}</span></summary><div class="rr-d">${r.more.map(x => `<p>${esc(x)}</p>`).join('')}<p class="rr-here"><b>이 집은</b> ${esc(r.v)} — ${esc(r.s)}</p></div></details>`).join('')}</section>`).join('')}</div>`;
    const M = m.M;
    const moneyS = `<h3>내 보증금 vs 경매 후 남는 돈 <small>추정</small></h3>
      <div class="rr-in"><label>내 보증금(만원)<input data-rr="dep" inputmode="numeric" value="${st.dep ? Math.round(st.dep).toLocaleString() : ''}" placeholder="예: 30,000"></label><label>월세(만원, 없으면 0)<input data-rr="wolse" inputmode="numeric" value="${st.wolse ? Math.round(st.wolse).toLocaleString() : ''}" placeholder="예: 0"></label></div>
      <div data-rr-money>${moneyBody(m, L, st)}</div>`;   // 예전 '내 보증금 순서 — 참고 계산' 칸(reg-upload)은 이 그래프로 합쳤어요(집값·낙찰가율은 '직접 바꿔 보기')
    const keep = `<h3>보증금 지키는 3가지 조건</h3><div data-rr-kpre>${keepPre(m)}</div><ol class="rr-keep">${KEEP.map((k, i) => `<li><label><input type="checkbox" data-rr-keep="${i}"> ${esc(k.t)}</label><p>${esc(k.s)}</p></li>`).join('')}</ol>`;
    const sp = `<h3>최우선변제 <small>소액 세입자가 먼저 받는 돈</small></h3><div data-rr-sp>${spBody(m)}</div>`;
    const gu = `<h3>보증보험 가상 심사 <small>등기부로 볼 수 있는 조건만</small></h3><div data-rr-gu>${guBody(m, st.tab || 'hug')}</div>`;
    const lo = `<h3>전세대출 가상 심사 <small>공적 상품</small></h3><div data-rr-lo>${loBody(m)}</div>`;
    const sumT = `<h3>매물 요약</h3><table class="rr-tb" data-rr-sum><tbody>
      <tr><th>주소</th><td>${T.addr ? esc(T.addr) : '표제부 주소를 읽지 못했어요 — 원본 확인'}</td></tr>
      <tr><th>소유자</th><td>${m.gapUnk || !sum.owner ? '확인 필요' : esc(sum.owner)}${sum.co ? ' · 공동 소유' : sum.owner && !m.gapUnk ? ' · 단독 소유' : ''}</td></tr>
      <tr><th>건물 용도</th><td data-rr-bld>${esc(bldTxt(L))}</td></tr>
      <tr><th>구분등기</th><td>${T.kind === '집합건물' ? '호수별로 따로 등기된 집(집합건물)' : T.kind === '건물' ? '호수별로 나뉘지 않은 건물 — 다가구라면 먼저 들어온 다른 세입자 보증금을 꼭 확인해요' : '확인 필요'}</td></tr>
      <tr><th>전용면적</th><td>${area ? `${area}㎡ (${py(area)}평)` : '읽지 못했어요'}</td></tr>
      <tr><th>채권최고액 합계</th><td>${m.eulUnk ? `확인 필요${sum.senior > 0 ? `(읽은 것만 ${esc(man(sum.senior))})` : ''}` : sum.senior > 0 ? `${esc(man(sum.senior))} (${(sum.liens || []).length}건)` : '없어요'}</td></tr>
      <tr><th>거래 조건</th><td data-rr-deal>${dealTxt(st)}</td></tr></tbody></table>`;
    const doc = docHtml(reg, sum);
    const note = `<p class="rr-note">${esc(asof)}이에요. 계약하기 전과 잔금 보내기 직전에 인터넷등기소에서 최신 등기부를 다시 떼어 확인해 주세요(그사이 새 대출·압류가 생길 수 있어요). <a href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 ↗</a><br>이 화면은 올린 등기부 글자를 이 기기 안에서 읽어 정리한 참고 자료예요. 법적 효력이 없고, 보증 가입·대출 승인이나 법률 판단이 아니에요. 계약 전 공인중개사·법무사·변호사와 함께 확인해 주세요. 시세·경매가는 공개 실거래로 만든 추정이에요.</p>`;
    return `<section class="rr" aria-label="등기부 진단 결과">${head}${moveWarn(m.use, m.useConflict)}${area3}${moneyS}${keep}${sp}${gu}${lo}${sumT}${doc}${note}</section>`;
  }
  /* 3조건·최우선변제는 주택임대차보호법이 적용되는 '주택(주거용)'일 때 의미가 있어요 — 같은 주택 관문 */
  function keepPre(m) {
    const H = m.home || {};
    if (H.ok === true) return '';
    return `<p class="rr-keep-pre rr-m lv-${H.ok === false ? 'r' : 'n'}">${H.ok === false ? `건물 용도가 '${esc(m.use)}'라 주택이 아니에요. 아래 3가지는 주택임대차보호법으로 보호받는 집(실제로 사는 주거용)일 때 효과가 있어요 — 실제 주거용으로 쓰는지 먼저 확인해 주세요.` : `${esc(H.why || '건물 용도를 확인하지 못했어요')}. 아래 3가지는 주택(주거용)일 때 효과가 있어요.`}</p>`;
  }
  function dealTxt(st) { return st.dep > 0 ? `보증금 ${esc(man(st.dep))}${st.wolse > 0 ? ` / 월세 ${esc(man(st.wolse))}` : ' (전세)'}` : '위 \'내 보증금\' 칸에 넣으면 채워져요'; }
  function moneyOut(m, st) {
    const M = m.M;
    if (m.ratioBad) return `<p class="rr-m lv-n">낙찰가율은 30~100% 사이로 넣어 주세요 — 넣은 값(${esc(m.rIn)}%)으로는 계산하지 않았어요</p><p class="rr-src">경매에서 시세보다 비싸게(100% 넘게) 팔리거나 30% 밑으로 팔린다고 놓으면 결과를 믿기 어려워요. 아래 '직접 바꿔 보기'의 낙찰가율 칸을 고치거나 비워 두면(가정값) 바로 계산해요.</p>`;
    if (!M) return `<p class="rr-m lv-n">시세를 찾지 못해 아직 계산하지 못했어요</p><p class="rr-src">아래 '직접 바꿔 보기'에 집값을 넣으면 바로 계산해요.</p>`;
    const lo = M.dep > 0 && M.lv !== 'n' ? `<p class="rr-src">낙찰가율이 ${Math.round(M.lo * 100)}%로 더 낮으면 돌려받을 수 있는 돈은 ${esc(man(M.backLo))}${M.backLo < M.dep ? `(모자랄 수 있는 돈 ${esc(man(M.dep - M.backLo))})` : ''}이에요.</p>` : '';
    return `<p class="rr-m lv-${M.lv}">${esc(M.t)}</p><p class="rr-src">추정 시세 ${esc(man(m.price))}${+st.price > 0 ? '(직접 넣은 값)' : ' · 집예보 실거래 기준'} · 낙찰가율 ${Math.round(M.ratio * 100)}%(${m.ratioUser ? '직접 넣은 값' : '가정'})</p>${barsHtml(M)}${lo}`;
  }
  function howBody(m, L, st) {
    const M = m.M;
    return `<p>${priceHow(Object.assign({}, m, { st }), L)}</p><p>예상 경매가 = 시세 × 낙찰가율 ${m.ratioBad ? `— 넣은 값 ${esc(m.rIn)}%는 30~100% 밖이라 계산하지 않았어요` : `${Math.round(m.ratio * 100)}%`}${m.ratioBad ? '' : m.ratioUser ? '(직접 넣은 값)' : `(가정 — ${m.kind === 'apt' ? '아파트 80%' : '아파트 외 70%'}로 놓았어요. 실제 낙찰가율 공개 통계로 바꾸기 전까지는 가정값이에요. 지역·시기마다 크게 달라요)`}.${M ? ` = ${esc(man(M.sale))}` : ''}</p><p>여기서 최우선변제(대상이 확정일 때만) → 나보다 먼저 받는 빚(을구 채권최고액 합계) → 먼저 들어온 다른 세입자 보증금 순서로 빼고 남는 돈으로 계산했어요. 경매 비용·밀린 세금(당해세)은 넣지 않은 단순 추정이에요. 내 전입·확정일자가 근저당보다 빠르면 그 근저당은 나보다 뒤예요.</p>`;
  }
  function moneyBody(m, L, st) {
    const M = m.M, open = !M || M.noSdep;
    const edit = `<details class="rr-how rr-edit" data-rr-edit${open ? ' open' : ''}><summary>직접 바꿔 보기 — 집값·낙찰가율·다른 세입자 보증금</summary><div>
      <div class="rr-in"><label>집값(시세, 만원)<input data-rr="price" inputmode="numeric" value="${+st.price > 0 ? Math.round(st.price).toLocaleString() : ''}" placeholder="${m.auto ? Math.round(m.auto).toLocaleString() : '예: 50,000'}"></label><label>낙찰가율(%, 가정)<input data-rr="ratio" inputmode="numeric" value="${+st.ratio > 0 ? st.ratio : ''}" placeholder="${Math.round(m.ratio * 100)}"></label><label class="rr-w">먼저 들어온 다른 세입자 보증금 합계(만원, 다가구·단독 — 없으면 0)<input data-rr="sdep" inputmode="numeric" value="${st.sdepSet || st.sdep ? Math.round(st.sdep || 0).toLocaleString() : ''}" placeholder="${m.t && m.t.kind === '집합건물' ? '호수별 등기 집이면 비워 두세요' : '전입세대확인서·확정일자 부여현황으로 확인'}"></label></div>
      <p class="rr-src">낙찰가율은 경매에서 시세의 몇 %에 팔릴지예요. 비워 두면 가정값(아파트 80%·그 외 70%)으로 계산해요. 실제 값은 법원경매정보 '매각통계'에서 지역·용도별로 볼 수 있어요.</p></div></details>`;
    return `<div data-rr-mout>${moneyOut(m, st)}</div><details class="rr-how"><summary>예상 경매가는 어떻게 쟀나요?</summary><div data-rr-mhow>${howBody(m, L, st)}</div></details>${edit}`;
  }
  function spBody(m) {
    const S = m.SP, cur = S.row || SMALL[0];
    const tb = `<table class="rr-tb rr-sp"><caption class="rr-src" style="text-align:left">${esc(cur.lab)} 기준표${S.row ? '' : ' (참고)'}${cur === SMALL[0] ? '' : ' · 지역 묶음은 개정 때마다 조금 달라요'}</caption><thead><tr><th>지역</th><th class="n">보증금 이하</th><th class="n">먼저 받는 돈</th></tr></thead><tbody>${Object.keys(ZONES).map(z => { const c = cur.v[z]; return `<tr class="${z === S.z ? 'on' : ''}"><td>${esc(ZONES[z])}</td><td class="n">${c ? esc(man(c[0])) : '원문 확인'}</td><td class="n">${c ? esc(man(c[1])) : '원문 확인'}</td></tr>`; }).join('')}</tbody></table>`;
    return `<p class="rr-m lv-${S.lv}">${esc(S.t)}</p><p class="rr-src">${esc(S.s)}</p>${tb}<details class="rr-how"><summary>왜 '담보 설정일' 기준인가요?</summary><div><p>최우선변제 금액은 몇 번 올랐지만, 오르기 전에 이미 근저당을 잡은 은행에는 그때 기준을 적용해요(각 개정 시행령 부칙). 그래서 이 집에 가장 먼저 설정된 살아 있는 근저당 날짜로 기준표를 골라요.</p><p>${esc(LAW.note)}</p></div></details><p class="rr-src">근거: <a href="${esc(LAW.u)}" target="_blank" rel="noopener">${esc(LAW.n)} ↗</a> (국가법령정보센터 · ${esc(LAW.at.replace(/-/g, '.'))} 확인) · 과밀억제권역은 수도권정비계획법 시행령 별표 1</p>`;
  }
  function guBody(m, tab) {
    const G = m.GU;
    return `<div class="rr-tabs" role="tablist">${G.map(g => `<button type="button" role="tab" data-rr-tab="${g.k}" aria-selected="${g.k === tab}">${esc(g.k.toUpperCase())}<span class="rr-chip lv-${g.lv}">${esc(g.r)}</span></button>`).join('')}</div>
      ${G.map(g => `<div class="rr-gp" role="tabpanel" data-rr-panel="${g.k}"${g.k === tab ? '' : ' hidden'}><h4>${esc(g.n)} <span class="rr-chip lv-${g.lv}">${esc(g.r)}</span></h4>${ckHtml(g)}${restHtml(g.rest)}${srcHtml(g.src)}</div>`).join('')}`;
  }
  function loBody(m) { return m.LO.map(x => `<div class="rr-ln"><h4>${esc(x.n)} <span class="rr-chip lv-${x.lv}">${esc(x.r)}</span></h4>${ckHtml(x)}${restHtml(x.rest)}<small>${esc(x.note)}</small></div>`).join('') + srcHtml(LSRC); }

  /** 화면에 붙이기 — box(reg-upload render 상자) 맨 위에 보고서, 예전 진단 카드는 '항목별 자세히'로 접어 둠. opt: reg-upload 의 opt(base·dep·price) */
  function mount(box, reg, sum, rep, opt) {
    if (!box || typeof document === 'undefined') return null;
    opt = opt || {}; style();
    const st = { dep: opt.dep ? +opt.dep() || 0 : 0, wolse: 0, price: 0, ratio: 0, sdep: 0, tab: 'hug' };
    const userPrice = opt.price ? +opt.price() || 0 : 0;
    let L = { p: addrParts(reg && reg.title && reg.title.addr), why: 'wait' };
    const wrap = document.createElement('div'); wrap.setAttribute('data-rr-root', '');
    box.insertBefore(wrap, box.firstChild);
    const dg = box.querySelector('[data-ru-dg]');
    if (dg) { const d = document.createElement('details'); d.className = 'rr-x'; d.innerHTML = '<summary>항목별 진단 자세히 보기</summary>'; dg.parentNode.insertBefore(d, dg); d.appendChild(dg); }
    const ez = box.querySelector('.ez'); if (ez) ez.id = ez.id || 'rrEz';
    const sim = box.querySelector('section.sim'); if (sim && sim.parentNode) sim.parentNode.removeChild(sim);   // 예전 '내 보증금 순서 — 참고 계산' 칸 → 아래 돈 그래프 하나로(보고서를 못 불러오면 예전 칸이 그대로 남아요)
    let m;
    const calc = () => { m = model(reg, sum, rep, st, L); return m; };
    const draw = () => { calc(); wrap.innerHTML = html(m, L, st, reg, sum); bind(); };
    const part = () => { calc(); const q = s => wrap.querySelector(s); const set = (s, h) => { const e = q(s); if (e) e.innerHTML = h; };
      /* 입력 칸은 그대로 두고 결과만 다시(쓰는 중 글자가 지워지지 않게) */
      set('[data-rr-mout]', moneyOut(m, st)); set('[data-rr-mhow]', howBody(m, L, st));
      const pi = q('[data-rr="price"]'); if (pi) pi.placeholder = m.auto ? Math.round(m.auto).toLocaleString() : '예: 50,000';
      const ri = q('[data-rr="ratio"]'); if (ri) ri.placeholder = String(Math.round((RATIO[m.kind] || 0.7) * 100));
      if (!m.M || m.M.noSdep) { const d = q('[data-rr-edit]'); if (d) d.open = true; }
      const hd = q('.rr-hd'); if (hd) { const t = document.createElement('div'); t.innerHTML = html(m, L, st, reg, sum); const nh = t.querySelector('.rr-hd'), na = t.querySelector('.rr-ar'); hd.replaceWith(nh); const oa = q('.rr-ar'); if (oa && na) oa.replaceWith(na); }
      set('[data-rr-sp]', spBody(m)); set('[data-rr-gu]', guBody(m, st.tab)); set('[data-rr-lo]', loBody(m)); set('[data-rr-deal]', dealTxt(st)); set('[data-rr-kpre]', keepPre(m)); bindTabs(); };
    const num = v => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
    function bindTabs() { wrap.querySelectorAll('[data-rr-tab]').forEach(b => { b.onclick = () => { st.tab = b.getAttribute('data-rr-tab'); wrap.querySelectorAll('[data-rr-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); wrap.querySelectorAll('[data-rr-panel]').forEach(p => { p.hidden = p.getAttribute('data-rr-panel') !== st.tab; }); }; }); }
    function bind() {
      wrap.addEventListener('input', e => { const k = e.target && e.target.getAttribute && e.target.getAttribute('data-rr'); if (!k) return; st[k] = num(e.target.value); if (k === 'sdep') st.sdepSet = String(e.target.value).trim() !== ''; part(); });
      bindTabs();
      const off = wrap.querySelector('[data-rr-off]'); if (off) off.onclick = () => { const on = !box.classList.contains('rr-hide-off'); box.classList.toggle('rr-hide-off', on); off.setAttribute('aria-pressed', String(on)); off.textContent = (on ? '지워진 기록 보이기' : '지워진 기록 숨기기') + (off.getAttribute('data-n') || ''); };
      const go = wrap.querySelector('[data-rr-go]'); if (go) go.onclick = () => { const e = box.querySelector('.ez'); if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    }
    if (userPrice > 0) st.price = 0;   // 화면 시세 칸 값은 '시세를 못 찾을 때'만 씀(아래)
    draw();
    const base = opt.base || '', DATA = ((root.JDJ_BASE && root.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/') + 'data/';
    const C = {};
    const E = { DATA, get: p => C[p] || (C[p] = fetch(DATA + p, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)), ps: () => psLoad(base) };
    const t = reg && reg.title;
    (t && t.addr ? lookup(t, E) : Promise.resolve({ p: L.p, why: 'addr' })).then(r => { L = r; if (!L.price && userPrice > 0) st.price = userPrice; part(); const td = wrap.querySelector('[data-rr-sum] [data-rr-bld]'); if (td) td.textContent = bldTxt(L); const w = wrap.querySelector('.rr-alert'), mw = moveWarn(m.use, m.useConflict); if (w) w.outerHTML = mw; else if (mw) { const hd = wrap.querySelector('.rr-hd'); if (hd) hd.insertAdjacentHTML('afterend', mw); } })
      .catch(() => { L = { p: L.p, why: 'price' }; if (userPrice > 0) st.price = userPrice; part(); });
    return { model: () => m };
  }
  /* 아파트 시세는 다른 화면과 같은 값이 되도록 공용 시세 시트(price-sheet.js bandRep — 3개월 5건 미만이면 1년)를 써요 */
  let PSP = null;
  const js = (src, ok) => new Promise(res => { if (ok()) return res(); const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = () => res(); document.head.appendChild(s); });
  function psLoad(base) {
    if (root.JDJ_PRICE && root.JDJ_TLIST) return Promise.resolve(root.JDJ_PRICE);
    if (typeof document === 'undefined') return Promise.resolve(null);
    return PSP || (PSP = js(base + 'assets/mine-core.js?v=29', () => !!root.JDJ_MINE).then(() => js(base + 'assets/trade-list.js?v=11', () => !!root.JDJ_TLIST)).then(() => js(base + 'assets/price-sheet.js?v=38', () => !!root.JDJ_PRICE)).then(() => root.JDJ_PRICE || null));
  }

  const API = { homeGate, pickName, title, hook, docHtml, rowExtra, secUnsure, addrParts, zoneOf, ZONES, SMALL, LAW, baseDate, smallPrio, codeOf, kindOf, repOf, lookup, areas, verdict, money, guarantees, loans, model, html, mount, KEEP, CSS, RATIO };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.JDJ_REGRPT = API; hook(root.JDJ_GUARD); }
})(typeof window !== 'undefined' ? window : globalThis);
