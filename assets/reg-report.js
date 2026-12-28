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
    if (u) out.use = u[1];
    if (out.kind === '집합건물') out.daeji = /대\s*지\s*권\s*의\s*(?:목\s*적|표\s*시)|소\s*유\s*권\s*대\s*지\s*권/.test(head) ? true : null;
    out.joint = /공\s*동\s*담\s*보\s*목\s*록|공\s*동\s*담\s*보/.test(one);
    return out;
  }
  /** guard-core parseText 결과에 표제부 정보를 붙여요(눈에 안 보이는 칸 — JSON·서버로 나가지 않음). 파서 파일은 그대로 */
  function hook(G) {
    if (!G || !G.parseText || G.parseText.__rr) return;
    const orig = G.parseText;
    const w = function (text, o) { const r = orig.apply(this, arguments); try { if (r && typeof r === 'object') Object.defineProperty(r, 'title', { value: title(text), enumerable: false, configurable: true, writable: true }); } catch (e) {} return r; };
    w.__rr = 1; G.parseText = w;
  }

  /* ---------- 주소 → 시·도/시·군·구/동/지번 ---------- */
  function addrParts(addr) {
    const t = String(addr || '').replace(/[,()]/g, ' ').split(/\s+/).filter(Boolean), o = { sido: '', sgg: '', dong: '', jibun: '', name: '' };
    if (!t.length) return o;
    o.sido = t[0]; let i = 1;
    if (/(시|군|구)$/.test(t[i] || '') && !/(동|읍|면|리|가)$/.test(t[i])) { o.sgg = t[i]; i++; if (/구$/.test(t[i] || '') && /시$/.test(o.sgg)) { o.sgg += ' ' + t[i]; i++; } }
    if (/(읍|면)$/.test(t[i] || '') && /리$/.test(t[i + 1] || '')) { o.dong = t[i] + ' ' + t[i + 1]; i += 2; }
    else if (/(동|가|읍|면|리|로)$/.test(t[i] || '') || /\d+가$/.test(t[i] || '')) { o.dong = t[i]; i++; }
    if (/^산?\d+(?:-\d+)?(?:번지)?$/.test(t[i] || '')) { o.jibun = t[i].replace(/번지$/, ''); i++; }
    const nm = []; for (; i < t.length; i++) { if (/^제?[\dA-Za-z가-힣]*\d+동$|^제?\d+층$|^제?[\dA-Za-z-]+호$/.test(t[i])) break; nm.push(t[i]); }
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
  /** o = { zone:{z,sure,alt,note}, dep, sale(예상 경매가), at(기준 담보 날짜), unk(을구를 다 못 읽음) } */
  function smallPrio(o) {
    const Z = o.zone || {}, z = Z.z, dep = +o.dep || 0, at = o.at || '';
    const row = at ? SMALL.find(r => at >= r.from) : SMALL[0];
    const basis = at ? `가장 먼저 설정된 근저당 등 담보 ${at.replace(/-/g, '.')} 기준(${row ? row.lab : '2018.9.18. 이전'})` : (o.unk ? '을구를 다 읽지 못해 기준 날짜를 확정하지 못했어요 — 일단 현행 기준' : '살아 있는 근저당 등 담보가 없어 현행 기준');
    const res = { at, row, basis, z, lv: 'n', t: '', s: '' };
    if (!z) { res.t = '지역을 확인하지 못해 최우선변제 기준을 고르지 못했어요'; res.s = Z.note || '등기부 주소를 읽지 못했어요. 아래 표에서 집이 있는 지역 기준을 확인해 주세요.'; return res; }
    if (!row) { res.t = `가장 먼저 설정된 담보(${at.replace(/-/g, '.')})가 2018년 9월 18일보다 이전이에요`; res.s = '그 시점 기준 금액은 국가법령정보센터 시행령 부칙에서 확인해 주세요.'; return res; }
    const c = row.v[z];
    if (!c) { res.t = `${ZONES[z]}의 ${row.lab} 기준 금액은 원문 확인이 필요해요`; res.s = '이 기간·지역 금액은 집예보가 아직 법령 원문으로 확인하지 못했어요.'; return res; }
    res.cap = c[0]; res.amt = c[1];
    const half = o.sale > 0 ? Math.round(o.sale / 2) : 0;
    if (!(dep > 0)) { res.t = `${ZONES[z]}: 보증금 ${man(c[0])} 이하면 ${man(c[1])}까지 먼저 받아요`; res.s = basis + '. 보증금을 넣으면 내가 대상인지 바로 봐 드려요.'; }
    else if (dep > c[0]) { res.lv = 'y'; res.t = `내 보증금 ${man(dep)}은 최우선변제 대상(${man(c[0])} 이하)이 아니에요`; res.s = basis + '. 경매 때 먼저 떼어 주는 돈 없이 확정일자 순서로만 받아요.'; }
    else { res.lv = Z.sure && !o.unk ? 'g' : 'n'; res.get = Math.min(dep, c[1], half || c[1]); res.t = `최우선변제 대상이에요 — 경매 때 최대 ${man(res.get)}을 다른 빚보다 먼저 받아요`;
      res.s = basis + `. 단, 경매로 팔린 금액의 절반까지만이고(여러 세입자면 나눠요), 경매 등기 전에 이사·전입신고를 마쳐야 해요.${half && c[1] > half ? ` 예상 경매가의 절반(${man(half)})이 한도라 그만큼만 계산했어요.` : ''}`; }
    if (!Z.sure && Z.note) res.s += ' ' + Z.note;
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
  const ymdAdd = (d, months) => { const y = +d.slice(0, 4), m = +d.slice(4, 6) - 1 - months, dt = new Date(Date.UTC(y, m, +d.slice(6, 8) + 1)); return dt.toISOString().slice(0, 10).replace(/-/g, ''); };
  /** 개별 거래 [{d:'YYYYMMDD', a 전용㎡, p 만원}] → 기간 규칙(시·군·구 마지막 계약일 to 기준 3개월 5건 이상 → 아니면 1년 → 아니면 3년) 가운데값 */
  function repOf(rows, to, area) {
    const md = a => { const b = a.slice().sort((x, y) => x - y), k = b.length; return k ? (k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2) : 0; };
    for (const [mo, lab, min] of [[3, '최근 3개월', 5], [12, '최근 1년', 1], [36, '최근 3년', 1]]) {
      const from = ymdAdd(to, mo), R = rows.filter(r => r.d >= from && r.d <= to && r.p > 0);
      if (R.length < min) continue;
      const same = area > 0 ? R.filter(r => Math.abs(r.a - area) <= Math.max(2, area * 0.05)) : R;
      const ppy = Math.round(md(R.filter(r => r.a > 0).map(r => r.p / r.a * PY)));
      if (same.length) return { n: same.length, med: Math.round(md(same.map(r => r.p))), ppy, from, to, lab, few: same.length < 5, by: 'same' };
      if (area > 0 && ppy > 0) return { n: R.length, med: Math.round(ppy * area / PY), ppy, from, to, lab, few: R.length < 5, by: 'ppy' };
    }
    return null;
  }
  /** E = { get(경로) → Promise<json|null>, ps() → Promise<JDJ_PRICE|null>, DATA } · t = title(...) → { code, kind, bld:{use, by}, price:{…}|null, why } */
  async function lookup(t, E) {
    const p = addrParts(t && t.addr), out = { p, code: '', kind: '', bld: null, price: null, why: '' };
    if (!p.sido || !p.dong) { out.why = 'addr'; return out; }
    const IX = await E.get('index.json').catch(() => null); out.code = codeOf(IX, p); out.dataTo = IX && IX.dataTo || '';
    if (!out.code) { out.why = 'code'; return out; }
    const jb = String(p.jibun || ''), area = +(t && t.area) || 0;
    const st = await E.get(`struct/${out.code}.json`).catch(() => null);
    if (st && st.u && jb) {
      const keys = Object.keys(st.u).filter(k => k.indexOf(`${p.dong}|${jb}|`) === 0);
      const ents = [].concat.apply([], keys.map(k => st.u[k] || [])).filter(x => x && x.purp);
      if (ents.length) { const e = area > 0 ? near(ents, area, x => +x.a || 0) : ents[0]; out.bld = { use: e.purp, by: '건축물대장', at: e.at || st.at || '', src: st.src && st.src.hub ? st.src.hub : null }; }
    }
    if (!out.bld && t && t.use) out.bld = { use: t.use, by: '등기부 표제부' };
    out.kind = kindOf(t, out.bld && out.bld.use);
    const tries = out.kind ? [out.kind] : ['apt', 'offi', 'villa'];
    for (const k of tries) {
      if (!jb) break;
      let r = null;
      if (k === 'apt') {
        const PS = E.ps ? await E.ps().catch(() => null) : null;
        let units = null;
        if (PS && PS.loadSgg) { const g = await PS.loadSgg(out.code).catch(() => null); units = g && g.units; }
        if (!units) { const j = await E.get(`price/${out.code}.json`).catch(() => null); units = j && j.units; }
        const us = (units || []).filter(u => u[1] === p.dong && String(u[8] == null ? '' : u[8]) === jb);
        if (us.length) {
          const u = area > 0 ? near(us, area, x => +x[4] || 0) : us[0];
          let rep = PS && PS.bandRep ? PS.bandRep(u, units) : null;
          if (rep) rep = { n: rep.n, med: rep.med, ppy: rep.ppy, from: rep.from, to: rep.to, lab: rep.lab, few: rep.few, by: 'band' };
          else { const to = String((units || []).reduce((m, x) => { const L = x[11] || []; const d = L.length ? String(L[0][0]) : ''; return d > m ? d : m; }, '')); rep = to ? repOf((u[11] || []).filter(x => !x[4]).map(x => ({ d: String(x[0]), a: +x[1], p: +x[3] })), to, +u[4]) : null; }
          if (rep) r = Object.assign(rep, { name: u[2], band: u[3], kind: 'apt', bandArea: +u[4] });
        }
      } else if (k === 'offi') {
        const j = await E.get(`offi/${out.code}.json`).catch(() => null), us = ((j && j.units) || []).filter(u => u.d === p.dong && String(u.j) === jb);
        if (us.length) {
          const to = String(((j.units || []).reduce((m, x) => { const d = x.t && x.t[0] ? String(x.t[0][0]) : ''; return d > m ? d : m; }, '')));
          const rows = [].concat.apply([], us.map(u => (u.t || []).filter(x => !x[4]).map(x => ({ d: String(x[0]), a: +x[1], p: +x[3] }))));
          const rep = to ? repOf(rows, to, area) : null; if (rep) r = Object.assign(rep, { name: us[0].n, kind: 'offi' });
        }
      } else if (k === 'villa') {
        const j = await E.get(`villa/${out.code}.json`).catch(() => null), bs = ((j && j.b) || []).filter(b => b.d === p.dong && String(b.j) === jb);
        if (bs.length) {
          const to = String(((j.b || []).reduce((m, x) => { const d = String(x.dt || ''); return d > m ? d : m; }, '')));
          const rows = [].concat.apply([], bs.map(b => (b.tr || []).filter(x => !x[5]).map(x => ({ d: String(x[0]), a: +x[2], p: +x[1] }))));
          const rep = to ? repOf(rows, to, area) : null; if (rep) r = Object.assign(rep, { name: bs[0].n, kind: 'villa' });
        }
      }
      if (r) { out.price = r; if (!out.kind) out.kind = k; break; }
    }
    if (!out.price) out.why = out.why || 'price';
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
  function areas(rep, sum, o) {
    o = o || {}; const it = id => (rep.items || []).find(i => i.id === id);
    const G0 = live(o.reg && o.reg.gap), has = re => G0.some(x => re.test(x.purpose || '') && !/말소/.test(x.purpose || ''));
    const row = id => {
      const x = it(id); if (!x) return null; const r = { id, n: NM[id], lv: x.lv, v: x.v, s: x.s, more: MORE[id] || [] };
      /* 압류·가압류(집주인)와 가처분(소유권 다툼)을 나눠 보여 줘요 — 판독 불가(n)면 그대로 '확인 필요' */
      if (id === 'seize' && x.lv !== 'n') { const a = has(/압류/), d = has(/가처분/); r.n = '압류·가압류'; if (!a) { r.lv = 'g'; r.v = '없어요'; r.s = '지워지지 않은 압류·가압류가 보이지 않아요.'; } else if (d) r.s = x.s; }
      if (id === 'seize' && x.lv === 'n') r.n = '압류·가압류';
      r.sv = r.lv === 'n' ? '확인 필요' : id === 'own' ? (sum.co ? '공동 소유' : sum.owner ? '단독 소유' : '확인 필요') : id === 'lien' ? (r.lv === 'g' ? '없어요' : r.v) : r.lv === 'g' ? '없어요' : '있어요';
      return r;
    };
    const disp = () => { const gu = (it('seize') || {}).lv === 'n'; const d = !gu && has(/가처분/); return { id: 'disp', n: '가처분', lv: gu ? 'n' : d ? 'r' : 'g', v: gu ? '확인 못 함' : d ? '있어요' : '없어요', sv: gu ? '확인 필요' : d ? '있어요' : '없어요',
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
  /** o = { price, ratio, dep, senior, sdep(먼저 들어온 다른 세입자 보증금), prio(최우선변제로 먼저 받는 돈), unk(을구 미확인) } */
  function money(o) {
    const price = +o.price || 0, dep = +o.dep || 0; if (!(price > 0)) return null;
    const ratio = Math.min(1, Math.max(0.3, +o.ratio || 0.7)), sale = Math.round(price * ratio), senior = +o.senior || 0, sdep = +o.sdep || 0, prio = Math.min(+o.prio || 0, dep);
    const ahead = senior + sdep, left = Math.max(0, sale - prio - ahead), back = dep > 0 ? Math.min(dep, prio + left) : 0, short = dep > 0 ? dep - back : 0;
    const lv = o.unk ? 'n' : !(dep > 0) ? 'n' : short <= 0 ? 'g' : short < dep * 0.3 ? 'y' : 'r';
    const t = o.unk ? '을구를 다 읽지 못해 앞선 빚이 더 있을 수 있어요 — 아래 계산을 믿지 말고 원본 금액으로 다시 넣어 주세요'
      : !(dep > 0) ? '내 보증금을 넣으면 경매 때 돌려받을 수 있는 돈을 계산해요'
      : short <= 0 ? '예상 경매가로 계산하면 내 보증금을 모두 돌려받을 수 있는 수준이에요' : `예상 경매가로 계산하면 내 보증금 중 약 ${man(short)}이 모자랄 수 있어요`;
    return { price, ratio, sale, senior, sdep, prio, ahead, left, dep, back, short, lv, t };
  }
  function barsHtml(M) {
    const top = Math.max(M.sale, M.ahead + M.dep, 1), W = v => Math.max(v > 0 ? 1.5 : 0, Math.min(100, v / top * 100)).toFixed(1);
    const bar = (k, v, c, note) => `<div class="rr-bar"><div class="rr-bl"><span>${esc(k)}</span><b>${esc(man(v))}</b></div><div class="rr-bt"><i style="width:${W(v)}%;background:${c}"></i></div>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
    return `<div class="rr-bars">${bar('예상 경매가', M.sale, '#8B95A1')}${M.prio > 0 ? bar('최우선변제로 내가 먼저 받는 돈', M.prio, '#0E7A4F') : ''}${bar('나보다 먼저 받는 빚(채권최고액)', M.senior, '#E5484D')}${M.sdep > 0 ? bar('먼저 들어온 다른 세입자 보증금', M.sdep, '#F5A524') : ''}${M.dep > 0 ? bar('내 보증금', M.dep, '#191F28') : ''}${M.dep > 0 ? bar('돌려받을 수 있는 돈(추정)', M.back, '#3182F6', M.short > 0 ? `모자랄 수 있는 돈 ${man(M.short)}` : '') : ''}</div>`;
  }

  /* ---------- ⑥ 보증보험 가상 심사 ---------- */
  const GSRC = {
    hug: [{ n: '주택도시보증공사 전세반환보증 상품개요', u: 'https://www.khug.or.kr/hug/web/ig/dr/igdr000001.jsp', at: '2026-11-25' }, { n: '서울주거포털 전세보증금반환보증 안내', u: 'https://housing.seoul.go.kr/site/main/content/sh01_060400', at: '2026-12-28' }],
    hf: [{ n: '한국주택금융공사 전세지킴보증(공식 안내에서 최종 확인)', u: 'https://www.hf.go.kr/', at: '' }],
    sgi: [{ n: 'SGI서울보증 전세금보장신용보험(공식 안내에서 최종 확인)', u: 'https://www.sgic.co.kr/', at: '' }]
  };
  /** c = 등기부·화면에서 알 수 있는 것 { dep, price, senior, metro, jeonse(살아 있는 전세권), bad(권리침해 목록|null=확인 못 함), trust, corp, use, joint, kind } */
  function guarantees(c) {
    const C = (ok, t, why) => ({ ok, t, why: why || '' }), dep = +c.dep || 0, price = +c.price || 0, senior = c.senior;
    const cap = c.metro == null ? null : c.metro ? 70000 : 50000, capT = c.metro == null ? '보증금 한도(수도권 7억·그 밖 5억 원)' : `보증금 ${man(cap)} 이하(${c.metro ? '수도권' : '수도권 밖'})`;
    const sen = senior == null ? null : senior;
    const right = c.bad == null ? C(null, '갑구에 경매신청·압류·가압류·가처분·가등기 같은 권리침해가 없음', '등기부 일부를 읽지 못했어요') : C(!c.bad.length, '갑구에 경매신청·압류·가압류·가처분·가등기 같은 권리침해가 없음', c.bad.length ? `있어요: ${c.bad.join('·')}` : '');
    const js = c.jeonse == null ? C(null, '전세권이 설정돼 있지 않음(있으면 말소하거나 보증기관으로 옮겨야 해요)') : C(!c.jeonse, '전세권이 설정돼 있지 않음(있으면 말소하거나 보증기관으로 옮겨야 해요)');
    const tr = C(c.trust == null ? null : !c.trust && !c.corp, '임대인이 신탁회사·법인이 아님(신탁·법인 임대인은 기관마다 따로 심사)', c.trust ? '신탁 등기가 있어요' : c.corp ? '집주인이 법인이에요' : '');
    const use = C(c.use ? !/근린생활|업무시설(?!.*오피스텔)/.test(c.use) || /오피스텔/.test(c.use) : null, '주택(아파트·빌라·단독·주거용 오피스텔)이고 근린생활시설이 아님', c.use ? `건물 용도: ${c.use}` : '건물 용도를 확인하지 못했어요');
    const jt = C(c.joint ? null : true, '공동담보(다른 집과 묶인 근저당)가 아님', c.joint ? '등기부에 공동담보 표시가 있어요 — 살아 있는 근저당에 붙은 것인지 공동담보목록으로 확인해요' : '');
    const debt = (r, t) => C(dep > 0 && price > 0 && sen != null ? dep + sen <= price * r : null, t, price > 0 ? `추정 시세 ${man(price)} 기준${sen == null ? ' · 선순위 채권 확인 필요' : ''}` : '시세를 찾지 못했어요');
    const one = (k, n, cs, rest) => { const no = cs.filter(x => x.ok === false), q = cs.filter(x => x.ok == null); return { k, n, cs, rest, lv: no.length ? 'r' : q.length ? 'n' : 'g', r: no.length ? '가입 어려움' : q.length ? '확인 필요' : '등기부 조건은 통과', src: GSRC[k] }; };
    const COMMON = ['공인중개사를 통한 계약·계약기간 1년 이상', '전입신고·확정일자·실제 거주', '전세계약 기간의 절반이 지나기 전에 신청', '위반건축물이 아님(건축물대장 — 아파트 제외)', '임대인이 보증 금지 대상이 아님(보증기관 조회)'];
    return [
      one('hug', 'HUG 전세보증금반환보증', [C(dep > 0 && cap ? dep <= cap : null, capT), debt(0.9, '보증금 + 선순위 채권 ≤ 주택가격의 90%'), C(price > 0 && sen != null ? sen <= price * 0.6 : null, '선순위 채권 ≤ 주택가격의 60%'), right, js, use, tr, jt].concat(c.daeji === false ? [C(false, '건물과 땅(대지권)이 모두 임대인 것')] : []),
        COMMON.concat(['HUG는 주택가격을 KB·부동산원 시세(없으면 공시가격 × 140%)로 봐요 — 여기서는 집예보 실거래 시세로 대신 계산했어요'])),
      one('hf', 'HF 전세지킴보증', [C(dep > 0 && cap ? dep <= cap : null, capT), debt(0.9, '보증금 + 선순위 채권 ≤ 주택가격의 90%'), right, js, use, tr],
        COMMON.concat(['HF 전세자금보증으로 전세대출을 받았거나 함께 신청하는 경우에 들 수 있어요', '기준은 2차 자료(금융사 비교 안내, 2026-12-12 확인)로 정리했어요 — HF 공식 안내에서 꼭 확인'])),
      one('sgi', 'SGI 전세금보장신용보험', [C(dep > 0 ? (c.kind === 'apt' ? true : dep <= 100000) : null, c.kind === 'apt' ? '아파트는 보증금 한도 없음' : '아파트가 아니면 보증금 10억 원 이하'), debt(1, '보증금 + 선순위 채권 ≤ 주택가격'), right, js, use, tr],
        COMMON.concat(['기준은 2차 자료(금융사 비교 안내, 2026-12-12 확인)로 정리했어요 — SGI 공식 안내에서 꼭 확인']))
    ];
  }
  /* ---------- ⑦ 전세대출 가상 심사(공적 상품) ---------- */
  const LSRC = [{ n: '주택도시기금 기금e든든 — 버팀목 전세자금(최신 기준 확인)', u: 'https://nhuf.molit.go.kr/', at: '' }, { n: '경기도 주거복지포털 청년 버팀목 안내(순자산 3.37억 원·전용 85㎡·보증금 3억 원)', u: 'https://housing.gg.go.kr/html/24204.do', at: '2026-12-28' }];
  function loans(c, hug) {
    const C = (ok, t, why) => ({ ok, t, why: why || '' }), dep = +c.dep || 0, area = +c.area || 0;
    const cap = c.metro == null ? null : c.metro ? 30000 : 20000;
    const mv = C(c.use ? !/근린생활|업무시설/.test(c.use) || /오피스텔/.test(c.use) : null, '전입신고가 되는 주택(주거용 오피스텔 포함)', c.use ? `건물 용도: ${c.use}` : '건물 용도를 확인하지 못했어요');
    const ar = C(area > 0 ? area <= 85 : null, '전용면적 85㎡(25.7평) 이하(수도권 밖 읍·면은 100㎡)', area > 0 ? `등기부 전용 ${area}㎡(${py(area)}평)` : '전용면적을 읽지 못했어요');
    const right = C(c.bad == null ? null : !c.bad.length && !c.trust, '압류·가압류·경매·신탁 등 권리 문제가 없음(은행 심사에서 막혀요)', c.bad && c.bad.length ? `있어요: ${c.bad.join('·')}` : c.trust ? '신탁 등기가 있어요' : '');
    const one = (n, cs, rest, note) => { const no = cs.filter(x => x.ok === false), q = cs.filter(x => x.ok == null); return { n, cs, rest, note, lv: no.length ? 'r' : q.length ? 'n' : 'g', r: no.length ? '어려움' : q.length ? '확인 필요' : '집 조건은 통과' }; };
    return [
      one('버팀목 전세자금대출(일반)', [C(dep > 0 && cap ? dep <= cap : null, cap ? `보증금 ${man(cap)} 이하(${c.metro ? '수도권' : '수도권 밖'} · 신혼·신생아 가구는 더 높아요)` : '보증금 한도(수도권 3억·그 밖 2억 원)'), ar, mv, right],
        ['무주택 세대주(세대원 모두 무주택)', '부부 합산 연소득 5천만 원 이하(신혼 7,500만·신생아 1억 3천만 원 등 가구별 다름)', '부부 합산 순자산 3억 3,700만 원 이하', '개인 신용·기존 대출', '대출 한도: 보증금의 80% 이내(가구 유형별 상한)'],
        '기준은 해마다 바뀌어요. 최종 심사는 기금e든든·취급 은행에서 해요.'),
      one('안심전세대출(HUG 보증)', [C(hug ? (hug.lv === 'r' ? false : hug.lv === 'g' ? true : null) : null, 'HUG 전세보증금반환보증 조건을 통과(함께 가입하는 상품)', hug ? `위 HUG 가상 심사: ${hug.r}` : ''), mv, right],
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
@media print{.rr details{display:block}.rr details>*{display:block}.rr-in input{border:0}}`;
  function style() { if (typeof document === 'undefined' || document.getElementById('rrCss')) return; const s = document.createElement('style'); s.id = 'rrCss'; s.textContent = CSS; document.head.appendChild(s); }

  /** 계산 한 벌(화면·시험 같은 값) — reg, sum(guard summary), rep(guard regReport), st = { dep, wolse, price(사용자 고친 시세), ratio, sdep }, L = lookup 결과 */
  function model(reg, sum, rep, st, L) {
    st = st || {}; L = L || {};
    const t = (reg && reg.title) || {}, p = L.p || addrParts(t.addr), it = id => (rep.items || []).find(i => i.id === id);
    const eulUnk = !!(it('lien') && it('lien').lv === 'n'), gapUnk = !!(it('seize') && it('seize').lv === 'n');
    const auto = L.price ? L.price.med : 0, price = +st.price > 0 ? +st.price : auto;
    const kind = L.kind || kindOf(t, L.bld && L.bld.use);
    const ratio = +st.ratio > 0 ? +st.ratio / 100 : RATIO[kind] || 0.7;
    const zone = zoneOf(p), at = baseDate(reg), sale = price > 0 ? Math.round(price * ratio) : 0;
    const SP = smallPrio({ zone, dep: st.dep, sale, at, unk: eulUnk });
    const M = money({ price, ratio, dep: st.dep, senior: sum.senior, sdep: st.sdep, prio: SP.lv === 'g' || (SP.lv === 'n' && SP.get) ? SP.get || 0 : 0, unk: eulUnk });
    const A = areas(rep, sum, { reg, price, left: M ? M.left : null, short: M && !M.unk ? M.short : 0 });
    const V = verdict(A, sum);
    const F = sum.flags || {}, bad = gapUnk ? null : [F.auction && '경매개시결정', F.seize && '압류·가압류·가처분', F.prov && '가등기'].filter(Boolean);   // flags.seize = 압류·가압류·가처분(guard-core 분류)
    const sd = sidoFull(p.sido), metro = sd ? METRO_SIDO.indexOf(sd) >= 0 : null;
    const use = L.bld ? L.bld.use : '', corp = /(주식회사|\(주\)|유한회사|법인)/.test(sum.owner || '');
    const cx = { dep: st.dep, price, senior: eulUnk ? null : sum.senior, metro, jeonse: eulUnk ? null : (sum.liens || []).some(l => l.kind === '전세권'), bad, trust: gapUnk ? null : !!F.trust, corp, use, joint: !!t.joint, kind, daeji: t.daeji, area: t.area };
    const GU = guarantees(cx), LO = loans(cx, GU[0]);
    return { t, p, kind, price, auto, ratio, sale, zone, SP, M, A, V, GU, LO, eulUnk, gapUnk, use, metro };
  }
  function moveWarn(use) {
    if (!use) return '';
    if (/근린생활/.test(use)) return `<div class="rr-alert"><b>건물 용도가 '${esc(use)}'(상가)예요.</b> 주택이 아니라 전입신고를 해도 주택임대차 보호를 받기 어렵고, 보증보험·공적 전세대출도 막혀요. 계약 전에 꼭 다시 생각해 보세요.</div>`;
    if (/업무시설/.test(use) && !/오피스텔/.test(use)) return `<div class="rr-alert"><b>건물 용도가 '${esc(use)}'예요.</b> 주거용으로 전입신고가 되는지 먼저 확인해요. 전입이 안 되면 아래 보호 장치가 모두 적용되지 않아요.</div>`;
    return '';
  }
  function bldTxt(L) {
    const b = L && L.bld; if (!b) return '확인 필요 — 정부24·세움터에서 건축물대장을 떼어 봐요';
    return b.by === '건축물대장' ? `${b.use} (건축물대장${b.at ? ` · ${String(b.at).replace(/-/g, '.')} 확인` : ''})` : `${b.use} (등기부 표제부 — 건축물대장 자료가 아직 없어 등기부 글자로 채웠어요)`;
  }
  function priceHow(m, L) {
    const P = L && L.price;
    if (+((m.st || {}).price) > 0) return '직접 넣은 시세로 계산했어요.';
    if (!P) return L && L.why === 'wait' ? '집예보 실거래 시세를 찾는 중이에요…' : '이 집의 실거래 시세를 찾지 못했어요(주소·지번을 읽지 못했거나 최근 거래가 없어요). 위 칸에 시세를 직접 넣으면 계산해요.';
    const area = +(m.t && m.t.area) || 0;
    return `${esc(P.name || '')}${P.band ? ` ${esc(P.band)}` : ''} ${esc(P.lab)}(${dot(P.from)}~${dot(P.to)} 계약) 실거래 ${P.n}건의 가운데값 ${esc(man(P.med))}${P.by === 'ppy' ? `(같은 면적 거래가 없어 전용 3.3㎡(1평)당 ${esc(man(P.ppy))} × 내 집 전용 ${area}㎡로 환산)` : P.ppy ? ` · 전용 3.3㎡(1평)당 ${esc(man(P.ppy))}` : ''}${P.few ? ' · 거래가 적어 참고용이에요' : ''}.`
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
      <div data-rr-money>${moneyBody(m, L, st)}</div>`;
    const keep = `<h3>보증금 지키는 3가지 조건</h3><ol class="rr-keep">${KEEP.map((k, i) => `<li><label><input type="checkbox" data-rr-keep="${i}"> ${esc(k.t)}</label><p>${esc(k.s)}</p></li>`).join('')}</ol>`;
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
    const doc = `<h3>등기부 원본과 맞춰 보기 <small>말소 줄은 줄을 그어 보여 드려요</small></h3><p class="rr-src">아래 '쉽게 읽는 등기부'는 올린 파일을 다시 정리한 것이에요. 순위번호·접수 날짜·금액이 원본과 같은지 한 줄씩 맞춰 보세요. 원본이 우선이에요.</p>
      <div class="rr-doc-tools"><button type="button" data-rr-off aria-pressed="false">지워진(말소) 기록 숨기기</button><button type="button" data-rr-go="ez">쉽게 읽는 등기부로 가기 ↓</button></div>`;
    const note = `<p class="rr-note">${esc(asof)}이에요. 계약하기 전과 잔금 보내기 직전에 인터넷등기소에서 최신 등기부를 다시 떼어 확인해 주세요(그사이 새 대출·압류가 생길 수 있어요). <a href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 ↗</a><br>이 화면은 올린 등기부 글자를 이 기기 안에서 읽어 정리한 참고 자료예요. 법적 효력이 없고, 보증 가입·대출 승인이나 법률 판단이 아니에요. 계약 전 공인중개사·법무사·변호사와 함께 확인해 주세요. 시세·경매가는 공개 실거래로 만든 추정이에요.</p>`;
    return `<section class="rr" aria-label="등기부 진단 결과">${head}${moveWarn(m.use)}${area3}${moneyS}${keep}${sp}${gu}${lo}${sumT}${doc}${note}</section>`;
  }
  function dealTxt(st) { return st.dep > 0 ? `보증금 ${esc(man(st.dep))}${st.wolse > 0 ? ` / 월세 ${esc(man(st.wolse))}` : ' (전세)'}` : '위 \'내 보증금\' 칸에 넣으면 채워져요'; }
  function moneyBody(m, L, st) {
    const M = m.M;
    const how = `<details class="rr-how"><summary>예상 경매가는 어떻게 쟀나요?</summary><div><p>${priceHow(Object.assign({}, m, { st }), L)}</p><p>예상 경매가 = 시세 × ${Math.round(m.ratio * 100)}%(${m.kind === 'apt' ? '아파트' : '아파트 외'} 보수적 가정 — 실제 낙찰가율은 지역·시기마다 달라요).${M ? ` = ${esc(man(M.sale))}` : ''}</p><p>여기서 최우선변제(대상일 때) → 나보다 먼저 받는 빚(을구 채권최고액 합계) → 먼저 들어온 다른 세입자 보증금 순서로 빼고 남는 돈으로 계산했어요. 경매 비용·밀린 세금(당해세)은 넣지 않은 단순 추정이에요. 내 전입·확정일자가 근저당보다 빠르면 그 근저당은 나보다 뒤예요.</p>
      <div class="rr-in"><label>시세 직접 고치기(만원)<input data-rr="price" inputmode="numeric" value="${+st.price > 0 ? Math.round(st.price).toLocaleString() : ''}" placeholder="${m.auto ? Math.round(m.auto).toLocaleString() : '예: 50,000'}"></label><label>경매 팔림 비율(%)<input data-rr="ratio" inputmode="numeric" value="${+st.ratio > 0 ? st.ratio : ''}" placeholder="${Math.round(m.ratio * 100)}"></label><label class="rr-w">먼저 들어온 다른 세입자 보증금 합계(만원, 다가구 등)<input data-rr="sdep" inputmode="numeric" value="${st.sdep ? Math.round(st.sdep).toLocaleString() : ''}" placeholder="모르면 비워 두세요"></label></div></div></details>`;
    if (!M) return `<p class="rr-m lv-n">시세를 찾지 못해 아직 계산하지 못했어요</p>${how}`;
    return `<p class="rr-m lv-${M.lv}">${esc(M.t)}</p><p class="rr-src">추정 시세 ${esc(man(m.price))}${+st.price > 0 ? '(직접 넣은 값)' : ' · 집예보 실거래 기준'}</p>${barsHtml(M)}${how}`;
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
    let m;
    const calc = () => { m = model(reg, sum, rep, st, L); return m; };
    const draw = () => { calc(); wrap.innerHTML = html(m, L, st, reg, sum); bind(); };
    const part = () => { calc(); const q = s => wrap.querySelector(s); const set = (s, h) => { const e = q(s); if (e) e.innerHTML = h; };
      /* 입력 칸은 그대로 두고 결과만 다시(쓰는 중 글자가 지워지지 않게) */
      const keepIn = q('.rr-how[open]') ? 1 : 0; const act = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-rr');
      if (!act || ['dep', 'wolse'].indexOf(act) >= 0) { set('[data-rr-money]', moneyBody(m, L, st)); if (keepIn) { const d = q('[data-rr-money] .rr-how'); if (d) d.open = true; } }
      else { const mm = q('[data-rr-money] .rr-m'), bars = q('[data-rr-money] .rr-bars'); if (mm && m.M) { mm.className = 'rr-m lv-' + m.M.lv; mm.textContent = m.M.t; } if (bars && m.M) bars.outerHTML = barsHtml(m.M); }
      const hd = q('.rr-hd'); if (hd) { const t = document.createElement('div'); t.innerHTML = html(m, L, st, reg, sum); const nh = t.querySelector('.rr-hd'), na = t.querySelector('.rr-ar'); hd.replaceWith(nh); const oa = q('.rr-ar'); if (oa && na) oa.replaceWith(na); }
      set('[data-rr-sp]', spBody(m)); set('[data-rr-gu]', guBody(m, st.tab)); set('[data-rr-lo]', loBody(m)); set('[data-rr-deal]', dealTxt(st)); bindTabs(); };
    const num = v => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
    function bindTabs() { wrap.querySelectorAll('[data-rr-tab]').forEach(b => { b.onclick = () => { st.tab = b.getAttribute('data-rr-tab'); wrap.querySelectorAll('[data-rr-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); wrap.querySelectorAll('[data-rr-panel]').forEach(p => { p.hidden = p.getAttribute('data-rr-panel') !== st.tab; }); }; }); }
    function bind() {
      wrap.addEventListener('input', e => { const k = e.target && e.target.getAttribute && e.target.getAttribute('data-rr'); if (!k) return; st[k] = num(e.target.value); part(); });
      bindTabs();
      const off = wrap.querySelector('[data-rr-off]'); if (off) off.onclick = () => { const on = !box.classList.contains('rr-hide-off'); box.classList.toggle('rr-hide-off', on); off.setAttribute('aria-pressed', String(on)); off.textContent = on ? '지워진(말소) 기록 보이기' : '지워진(말소) 기록 숨기기'; };
      const go = wrap.querySelector('[data-rr-go]'); if (go) go.onclick = () => { const e = box.querySelector('.ez'); if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    }
    if (userPrice > 0) st.price = 0;   // 화면 시세 칸 값은 '시세를 못 찾을 때'만 씀(아래)
    draw();
    const base = opt.base || '', DATA = ((root.JDJ_BASE && root.JDJ_BASE.DATA) || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/') + 'data/';
    const C = {};
    const E = { DATA, get: p => C[p] || (C[p] = fetch(DATA + p, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)), ps: () => psLoad(base) };
    const t = reg && reg.title;
    (t && t.addr ? lookup(t, E) : Promise.resolve({ p: L.p, why: 'addr' })).then(r => { L = r; if (!L.price && userPrice > 0) st.price = userPrice; part(); const td = wrap.querySelector('[data-rr-sum] [data-rr-bld]'); if (td) td.textContent = bldTxt(L); const w = wrap.querySelector('.rr-alert'); if (!w && moveWarn(L.bld && L.bld.use)) { const hd = wrap.querySelector('.rr-hd'); if (hd) hd.insertAdjacentHTML('afterend', moveWarn(L.bld.use)); } })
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

  const API = { title, hook, addrParts, zoneOf, ZONES, SMALL, LAW, baseDate, smallPrio, codeOf, kindOf, repOf, lookup, areas, verdict, money, guarantees, loans, model, html, mount, KEEP, CSS, RATIO };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else { root.JDJ_REGRPT = API; hook(root.JDJ_GUARD); }
})(typeof window !== 'undefined' ? window : globalThis);
