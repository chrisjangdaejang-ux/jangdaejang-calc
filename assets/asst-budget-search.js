/* 집예보 AI 비서 '예산·통근 조건으로 단지 찾기'(budget_search) — 대표 12/15 실제 화면: '전세금 10억원으로 서울에서 제일 좋은 아파트 추천해줘' → '삼성역까지 대중교통으로 30분 거리'에
   '집예보 자료에서 후보를 찾지 못했어요'로 끝난 것(AI 가 쓸 도구가 없었음 — 규칙 상담 home_search 는 구·동 하나를 말해야 하고 통근 시간 조건이 없음).
   지역(시·도·시·군·구 여럿) 안에서 거래 종류(전세·매매·월세)·금액 상한·하한·평형·통근 조건으로 실거래 단지를 추려 줘요. 새 숫자를 지어내지 않고 공개 자료 값 정렬·거르기만:
     · 매매  — 시·도 단지 파일(data/sNN.json) 평형별 3개월 중간값(최근 거래 있는 달)·거래 건수(assets/asst-rank.js 와 같은 자료)
     · 전세·월세 — 구 전월세 파일(data/rent/{구}.json) 평형별 3개월 중간값 + 최근 6개월 계약 건수·범위(국토교통부 전월세 실거래). 시·도 전체를 찾을 땐 매매가×전세가율(단지 파일)로 먼저 거르고(어림) 실제 전월세 파일은 후보가 많은 구부터 6곳씩 모두(개수 제한 없음 — 시간 안에 못 온 구는 '불러오는 중'으로 밝힘)
     · 통근 — assets/asst-transit.js(역 위치 자료로 어림한 지하철+도보 시간, '추정'). 실제 길찾기 시간 자료는 없어요. 단지 위치는 공개 sNN_xy.json.
   자료 창구 E: ix(index.json) · M(mine-core) · loadSido(sd) · loadNR('rent', 구) · loadAux('poi/s00' | 's00_xy') — 화면은 비서 페이지(assistant 폴더 index.html) HYE, 시험은 tools/asst-budget-search-test.js
   돌려주는 모양: assistant-tools 와 같음 { ok, value:{head, rows[], items[], total, notes[]}, basis, asOf, assume, src, links }
   window.JDJ_BSEARCH = { run, DEAL, METRO } · node require 도 됨 */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? require(p) : null);
  /** 아파트 한 줄의 상세 주소: 전세·월세로 찾은 줄은 전월세 화면(place-link 한 곳의 규칙) — 전월세 계약만 있는 단지를 매매 화면으로 보내면 '자료를 찾지 못했어요'로 끝남(Codex #1069). 매매는 내 집 시세 */
  const aptHref = (d, band, deal) => { const PLK = root.JDJ_PLINK || req('./place-link.js'), AT = root.JDJ_ATOOLS || req('./assistant-tools.js'), l = deal !== 'sale' && PLK ? PLK.linkOf({ k: 'apt', deal: deal === 'wolse' ? 'w' : 'j', g: d.code, d: d.dong, j: d.jibun, n: d.apt, b: band }) : null; return l && l.href ? l.href : AT && AT.danjiHref ? AT.danjiHref(d, band) : ''; };
  const METRO = ['s00', 's03', 's08'], MAXGU = 8, TOPN = 6;
  const PLACE = { '코엑스': '삼성', '무역센터': '삼성', '테헤란로': '선릉', '여의도': '여의도', '광화문': '광화문', '시청': '시청', '판교테크노밸리': '판교', '판교': '판교', '강남': '강남', '종로': '종로3가', '을지로': '을지로입구', '성수': '성수', '마곡': '마곡', '가산디지털단지': '가산디지털단지', '구로디지털단지': '구로디지털단지', '서울숲': '서울숲', '용산': '용산', '잠실': '잠실', '서면': '서면', '해운대': '해운대', '센텀시티': '센텀시티', '동대구': '동대구', '반월당': '반월당' };
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const ymdKo = d => { const s = String(d || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : ymKo(s); };
  const med = a => { const v = a.filter(x => x > 0).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2)) : 0; };
  const ymAdd = (ym, n) => { const y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) - 1 + n; return String(y + Math.floor(m / 12)) + String(((m % 12) + 12) % 12 + 1).padStart(2, '0'); };
  const ymDiff = (a, b) => (+String(b).slice(0, 4) - +String(a).slice(0, 4)) * 12 + (+String(b).slice(4, 6) - +String(a).slice(4, 6));
  const DEAL = { sale: '매매', jeonse: '전세', wolse: '월세' };
  const keyOf = (c, d, j, n) => [c, d, j, n].join('|');

  /** 월별 배열 [시작 칸, 값…](기준 달 m0, 마지막 달 to) → 최근 3개월 안 가장 늦은 0 아닌 값 { v, ym } | null */
  /* 같은 평형 전세 계약을 계약 구분별로(독립 검증 #609 댓글 8043628687: 월 중간값은 신규·갱신·미기재가 섞여 갱신 1억대가 신규 3억대를 끌어내림).
     원자료 계약 목록 u[10] = [계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …](engine rent_site.py) — 자료 마지막 달부터 6개월 안 전세(월세 0)만.
     매매−전세(gap_real)는 신규 계약 중간값으로만 — 신규가 없으면 내지 않고 갱신·미기재 값은 따로 밝힘(지금 세입자 보증금은 이 값과 다를 수 있음) */
  function jeonOf(list, to) {
    if (!Array.isArray(list) || !/^\d{6}$/.test(String(to || ''))) return null;
    const y = +String(to).slice(0, 4), m = +String(to).slice(4, 6), fromN = (m > 5 ? y * 100 + m - 5 : (y - 1) * 100 + m + 7) * 100 + 1, toN = +to * 100 + 31;
    const num0 = x => x !== null && x !== '' && x !== undefined && Number.isFinite(+x) && +x === 0;   // 월세 0 이 명시된 계약만 순수 전세(결측·빈 값은 전세로 보지 않음 — 독립 검증 12/25 06시)
    const js = list.filter(c => Array.isArray(c) && +c[0] >= fromN && +c[0] <= toN && +c[3] > 0 && num0(c[4]));
    if (!js.length) return null;
    const med = a => { const b = a.map(c => +c[3]).sort((p, q) => p - q), k = b.length >> 1; return b.length % 2 ? b[k] : Math.round((b[k - 1] + b[k]) / 2); };
    const kd = c => { const x = c[5]; if (x === null || x === undefined || x === '') return 2; const n = +x; return n === 0 || n === 1 ? n : 2; };   // 신규(0)·갱신(1)이 명시된 것만, 나머지(null·빈 값·2)는 미기재
    const by = t => js.filter(c => kd(c) === t), nw = by(0), rn = by(1), uk = by(2), dts = js.map(c => +c[0]).sort((p, q) => p - q);
    const ymOf = d => String(d).slice(0, 6);
    const one = nw.length === 1 ? { dep: +nw[0][3], date: String(nw[0][0]) } : null;   // 신규 1건은 대표값이 아니라 과거 사례로만(차액도 내지 않음)
    return { v: nw.length >= 2 ? med(nw) : null, one, n: nw.length, renew: rn.length ? med(rn) : null, rn: rn.length, unk: uk.length ? med(uk) : null, un: uk.length, ym: ymOf(nw.length ? Math.max(...nw.map(c => +c[0])) : dts[dts.length - 1]), from: String(dts[0]), to: String(dts[dts.length - 1]) };
  }
  function lastIn(arr, m0, to, back) {
    if (!Array.isArray(arr) || arr.length < 2) return null;
    const st = +arr[0] || 0, N = ymDiff(m0, to) + 1;
    for (let t = N - 1; t >= Math.max(0, N - (back || 3)); t--) { const k = t - st + 1; if (k >= 1 && k < arr.length && arr[k] > 0) return { v: arr[k], ym: ymAdd(m0, t) }; }
    return null;
  }
  const sidoOfCode = (ix, c) => { const g = (ix.sgg || {})[c]; const s = g && (ix.sido || []).find(x => x.name === g.sido); return s ? s.id : ''; };

  /** 법정동 목록(assets/bjd.json {g:{코드:구}, d:{코드:[동…]}}) — 비서 화면은 E.bjd, 시험은 파일 */
  async function bjdOf(E) {
    try { if (E && E.bjd) return await E.bjd(); } catch (e) {}
    if (root.JDJ_BJD) return root.JDJ_BJD;
    if (typeof require === 'function') { try { return require('./bjd.json'); } catch (e) {} }
    try { const B = root.JDJ_BASE && root.JDJ_BASE.SITE; if (typeof fetch === 'function' && B) { root.JDJ_BJD = await fetch(B + 'assets/bjd.json?v=1').then(r => r.ok ? r.json() : null); return root.JDJ_BJD; } } catch (e) {}
    return null;
  }
  /* 시·도·시·군·구 이름이 동 이름보다 먼저(대표 1/2 전국 누르기에서 잡힘): '성동'은 대구의 성동이 아니라 성동구, '세종·서초·분당'은 그 시·구 전체 — 동 하나로 좁히지 않음. 동은 '서초동'처럼 동 이름을 다 말했을 때만.
     '김해 강동'처럼 앞말이 그 동이 있는 다른 시·군·구면 동이 맞음 */
  const stemOf = n => { const w = String(n || '').split(' ').pop(), s = w.replace(/(특별자치시|특별자치도|특별시|광역시|시|군|구)$/, ''); return s.length >= 2 ? s : w; };
  function regionWord(w, ix) { return !!w && ((ix && ix.sido || []).some(x => x.short === w || x.name === w || stemOf(x.name) === w) || Object.values(ix && ix.sgg || {}).some(x => x.name === w || stemOf(x.name) === w)); }
  /** 글(a.dong 또는 a.region)에서 법정동 이름 → { dong, codes[], rest(동을 뺀 지역 글) } */
  function dongOf(a, BJ, ix) {
    if (!BJ || !BJ.d) return null; const emd = w => (/^[가-힣0-9]+(읍|면) \S+$/.test(w) ? w.split(' ')[0] : w);   // '애월읍 하귀1리'는 읍·면 이름으로 시·군·구를 찾고 리는 그대로 둠
    const ent = Array.isArray(BJ.d) ? BJ.d : Object.entries(BJ.d);
    const words = [].concat(a.dong ? [String(a.dong)] : [], String(a.region || '').split(/\s+/)).map(w => w.trim()).filter(w => /[가-힣0-9](동|가|읍|면|리)$/.test(w) && !/(특별시|광역시|자치시|자치도|도)$/.test(w));
    /* 여러 법정동(행정동을 법정동으로 푼 '인의동,구평동,황상동' — assistant-tools hmapFix): 모든 동이 들어 있는 시·군·구만 */
    if (a.dong && String(a.dong).indexOf(',') > 0) { const ps = String(a.dong).split(',').map(x => x.trim()).filter(Boolean); const codes = ent.filter(x => ps.every(p => (x[1] || []).indexOf(emd(p)) >= 0)).map(x => x[0]); if (codes.length) return { dong: ps.join(','), codes, rest: String(a.region || '').trim() }; }
    for (const w of words) { const codes = ent.filter(x => (x[1] || []).indexOf(emd(w)) >= 0).map(x => x[0]);
      if (codes.length && w !== String(a.dong || '').trim() && regionWord(w, ix)) {   /* 동 칸에 따로 적어 준 이름은 늘 동으로 — '대구'+'성동'=수성구 성동, '서울'+'성동'은 되물음 */ const rest = String(a.region || '').split(/\s+/).filter(x => x && x !== w), G = ix.sgg || {}; if (!rest.some(x => codes.some(c => G[c] && (G[c].name === x || stemOf(G[c].name) === stemOf(x) || G[c].name.split(' ').indexOf(x) >= 0)))) continue; }
      if (codes.length) return { dong: w, codes, rest: String(a.region || '').replace(w, '').trim() }; }
    return null;
  }
  /** 지역 글 + 동 이름 → { rg, dong } 또는 { need } — 매매·전월세가 같은 함수(12/24 독립 검토 반례: 전월세에 교집합 검증이 없어 '부산 상계동 월세'가 서울로 가던 것)
      말한 시·도·구와 동 코드는 늘 교집합: 없으면 다른 지역으로 바꾸지 않고 되물음 · 여러 곳이면 되물음 */
  async function dongScope(a, E, ix, AR) {
    const BJ = await bjdOf(E), dg = dongOf(a, BJ, ix);
    let rg = AR.regionOf(String(dg && dg.rest != null ? dg.rest : a.region || '').replace(/^seoul$/i, '서울').replace(/^busan$/i, '부산'), ix);
    let aliasDong = '';
    /* 동네·생활권 이름('인천 송도'·'분당'·'잠실')은 시·도로만 잡히면 길잡이 지역 사전(guide-core extract — REGION_ALIAS·PLACE_ALIAS)으로 시·군·구까지(12/26 연속 대화: '송도 3억 5천 아파트'가 인천 전체 517곳으로) */
    /* 시·도 이름만 말한 것('제주'·'세종')은 그 시·도 전체 — 사전이 '제주'를 제주시로, '세종'을 세종동으로 좁혀 서귀포·나머지 동이 빠지던 것(1/2) */
    const onlySido = rg && rg.kind === 'sido' && !String(a.region || '').replace(/\s+/g, '').replace(new RegExp([].concat((ix.sido || []).map(s => [s.name, s.short])).flat().filter(Boolean).sort((x, y) => y.length - x.length).map(x => x.replace(/\s/g, '')).join('|'), 'g'), '').replace(/^(특별자치도|특별자치시|특별시|광역시|도|시)?(전체|전역)?$/, '');
    if ((!rg || rg.kind === 'sido') && !onlySido && !(dg && dg.codes.length) && a.region) { const G0 = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'), sl = Object.keys(ix.sgg || {}).map(c => { const g = ix.sgg[c], sd = (ix.sido || []).find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
      const ex = G0 && G0.extract ? (() => { try { return G0.extract(String(a.region), { sgg: sl, sido: ix.sido || [] }); } catch (e) { return null; } })() : null;
      if (ex && ex.region && ex.region.code && (!rg || ex.region.sido === rg.name)) { const sd = (ix.sido || []).find(x => x.name === ex.region.sido) || {}; rg = { kind: 'sgg', id: sd.id || '', name: `${sd.short || ''} ${ex.region.name}`.trim(), codes: [ex.region.code] };
        /* 생활권 이름이 그 구의 법정동 하나와 같으면(송도 → 송도동) 그 동으로 좁힘(메인 12/26) */
        const ent = BJ && BJ.d ? (Array.isArray(BJ.d) ? BJ.d : Object.entries(BJ.d)) : [], dl = (ent.find(x => String(x[0]) === String(ex.region.code)) || [])[1] || [];
        const w2 = String(a.region).split(/\s+/).map(w => w.replace(/(에서|으로|쪽|근처)$/, '')).find(w => w.length >= 2 && !regionWord(w, ix) && dl.indexOf(w + '동') >= 0);
        if (w2) aliasDong = w2 + '동'; } }
    /* 말한 시·도·구와 동 코드는 늘 교집합(12/24 12:33 독립 검토 반례 — '부산 상계동'이 서울 노원구로, '부산 대치동'이 서울 강남구로 바뀌던 것): 교집합이 없으면 다른 지역으로 바꾸지 않고 되물음 */
    if (dg && dg.codes.length) { const sgN = c => ((ix.sgg || {})[c] || {}), inRg = !rg ? dg.codes
        : rg.kind === 'sgg' ? dg.codes.filter(c => rg.codes.indexOf(c) >= 0)
        : rg.kind === 'sido' ? dg.codes.filter(c => sgN(c).sido === rg.name)
        : rg.kind === 'amb' ? dg.codes.filter(c => (rg.cands || []).some(x => x.sido === sgN(c).sido && x.name === sgN(c).name)) : dg.codes;
      if (rg && !inRg.length) return { need: { ok: false, why: 'need', need: ['region'], ask: { t: `'${rg.name || rg.short || ''}'에서는 '${dg.dong}'을(를) 찾지 못했어요. ${dg.codes.slice(0, 3).map(c => sgN(c).sido + ' ' + sgN(c).name + ' ' + dg.dong).join(' · ')} 중 하나인가요, 아니면 다른 동인가요?`, why: '이걸 여쭤보는 이유: 말씀하신 지역과 동 이름이 맞지 않아, 다른 지역 후보를 임의로 보여 드리지 않으려고요' } } };
      if (inRg.length === 1) rg = { kind: 'sgg', codes: inRg.slice(0, 1), name: sgN(inRg[0]).name || '' };
      else if (inRg.length > 1) return { need: { ok: false, why: 'need', need: ['region'], ask: { t: `'${dg.dong}'은(는) 여러 지역에 있어요. ${inRg.slice(0, 4).map(c => ((ix.sgg || {})[c] || {}).sido + ' ' + ((ix.sgg || {})[c] || {}).name).join(' · ')} 중 어디인가요?`, why: '이걸 여쭤보는 이유: 같은 동 이름이 다른 시·군·구에도 있어요' } } }; }
    return { rg, dong: dg && dg.codes.length ? dg.dong : aliasDong };
  }
  /** 구 전월세 파일 여럿 — 개수로 자르지 않고 6곳씩 묶어 차례로, 전체 시간 budget(ms) 안에 온 것만 이번 답에(대표 12/25 '10개 정도 먼저 보여주고 나머지는 불러오게').
      → { g: doc | null(못 불러옴) } · 시간 안에 못 온 구는 pending 목록(불러오기는 계속 — 화면 캐시라 다시 물으면 바로) */
  async function loadRentAll(E, codes, budget, f) {
    const out = {}, pending = [], t0 = Date.now(), lim = budget > 0 ? budget : 15000, F = f || 'rent';
    const one = g => Promise.resolve(E.loadNR(F, g)).then(doc => doc || null).catch(() => null);
    let inflight = Promise.resolve(), late0 = false;
    for (let i = 0; i < codes.length; i += 6) {
      const part = codes.slice(i, i + 6), left = lim - (Date.now() - t0);
      if (left <= 0 || late0) {   // 앞 묶음이 시간 밖으로 넘어갔으면 남은 묶음도 뒤로(동시 요청이 6곳을 넘지 않게)
        /* 시간 밖: 남은 묶음은 이 답에 넣지 않고, 뒤에서 6곳씩 차례로 계속 불러 둠(한꺼번에 다 요청하지 않음 — 독립 QA 08시) → 화면 캐시라 다음 질문에서 바로 */
        const rest = codes.slice(i); rest.forEach(g => pending.push(g));
        const prev = inflight; (async () => { await prev.catch(() => null); for (let j = 0; j < rest.length; j += 6) await Promise.all(rest.slice(j, j + 6).map(one)); })().catch(() => null);
        break;
      }
      let tm = null; const late = new Promise(res => { tm = setTimeout(() => res('late'), left); });
      const ps = part.map(one); inflight = Promise.all(ps);   // 시간 밖으로 넘어가도 이 묶음이 끝난 뒤에 다음 묶음(동시 요청 6곳까지)
      const got = await Promise.all(ps.map((p, k) => Promise.race([p, late]).then(doc => ({ g: part[k], doc }))));
      if (tm) clearTimeout(tm);
      got.forEach(x => { if (x.doc === 'late') { pending.push(x.g); late0 = true; } else out[x.g] = x.doc; });
    }
    return { docs: out, pending };
  }
  async function run(a, E) {
    const AR = root.JDJ_ARANK || req('./asst-rank.js'), TR = root.JDJ_TRANSIT || req('./asst-transit.js'), AT = root.JDJ_ATOOLS || req('./assistant-tools.js');
    const ix = AR && AR.ixOf ? await AR.ixOf(E) : null;
    if (!AR || !TR || !ix || !E.loadSido) return { ok: false, why: 'nodata' };
    a = normArgs(a);
    /* 월세(모든 종류)·오피스텔·빌라·단독 전월세·역 이름 기준은 건물별 실제 계약(전월세 실거래 계약 목록)으로(대표 12/16 21:22 경쟁 AI 비교) */
    if (a.deal !== 'sale' && (a.deal === 'wolse' || (a.kind && a.kind !== 'apt') || stationWord(a, AR, ix))) return rentRun(a, E, ix, AR, TR);
    const deal = a.deal || 'jeonse', max = +a.max || 0, min = +a.min || 0;
    if (a.kind && a.kind !== 'apt') return { ok: false, why: 'nomatch', value: { head: '매매는 아파트만 찾아요(빌라·오피스텔·단독은 전세·월세만)', next: '빌라·오피스텔·상가 매매는 nonres_rank(kind villa·offi·shop, 같은 price_min·price_max)로 지역별 실거래 예를 찾으세요.' } };
    /* 동(법정동)까지 말한 경우(대표 12/24 '상계동에서 5억원으로 투자하면 좋을 아파트' — 동 이름만이면 지역을 못 찾고, '노원구 상계동'이면 구 전체(월계동까지)를 보여 주던 것):
       행정안전부 법정동 목록(assets/bjd.json — 지도·시세 질문과 같은 파일)으로 동 → 시·군·구를 찾고 단지를 그 동으로 거름 */
    const DS = await dongScope(a, E, ix, AR);
    if (DS.need) return DS.need;
    let rg = DS.rg;
    if (!DS.dong) { const q0 = AR.askSgg(a.region, rg, ix); if (q0) return q0; }
    const dongF = DS.dong, TLd = root.JDJ_TLIST || req('./trade-list.js'), dongIn = d => !dongF || TLd.dongIs(d, dongF);   // 동 이름 견주기는 trade-list 한 곳('애월읍' = '애월읍 하귀1리')
    if (!rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)에서 찾을까요?', why: '이걸 여쭤보는 이유: 지역마다 거래된 단지와 가격이 달라서 후보가 달라져요' } };
    if (rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 시·도에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
    const codes = rg.kind === 'sgg' ? rg.codes.slice() : Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c].sido === rg.name));
    const sid = rg.id || sidoOfCode(ix, codes[0]);
    if (!sid || !codes.length) return { ok: false, why: 'nodata' };
    const codeSet = new Set(codes), months = ix.months || [], to = months[months.length - 1] || '';
    /* 후보 단지는 시세 목록 전체(price/{구} — 거래된 모든 단지·평형)에서. 예전에는 점수 단지 파일(sNN)만 봐 거래가 있는 평형의 상당수가 추천에서 말없이 빠졌음(1/2 — 제주 763개 평형 중 682개, 대구 2,973개 중 1,562개).
       세대수·준공·전세가율 칸은 점수 파일에만 있어 같은 단지·평형이면 옮겨 적음. 못 받은 시·군·구는 밝힘 */
    const notes = [], assume = []; let units = null, score = null; try { score = await E.loadSido(sid); } catch (e) { score = null; }
    const UF = AR.unitsFor && E.loadAux ? await AR.unitsFor(Object.assign({}, rg, { kind: 'sgg', codes }), ix, { gu: c => Promise.resolve(E.loadAux('price/' + c)).then(j => j && j.units), sido: null, rec: p => E.loadAux(p) }).catch(() => null) : null;
    if (UF && UF.src === 'price' && UF.units && UF.units.length) { const X9 = new Map((score || []).map(u => [[u[0], u[1], u[8] || '', u[2], u[3]].join('|'), u[9]]));
      units = UF.units.map(u => { const x = X9.get([u[0], u[1], u[8] || '', u[2], u[3]].join('|')); if (!x || typeof x !== 'object') return u; const v = u.slice(); v[9] = Object.assign({}, x, u[9] && typeof u[9] === 'object' ? u[9] : {}); return v; });
      if (UF.miss) notes.push(`${UF.miss}개 시·군·구는 시세 자료를 받지 못해 후보에서 빠졌어요`); }
    else { units = score; if (units && units.length) notes.push('시세 목록 전체를 받지 못해 일부 단지(점수를 낸 단지)만 봤어요 — 빠진 단지가 있을 수 있어요'); }
    if (!units || !units.length) return { ok: false, why: 'nodata' };
    const aMin = +a.area_min > 0 ? +a.area_min : a.area && !(+a.area_max > 0) ? Math.round(a.area * 0.9) : 0, aMax = +a.area_max > 0 ? +a.area_max : a.area ? Math.round(a.area * 1.1) : 0;   // 'N㎡ 이하·이상'(area_max·area_min — #333 HOLD 구미 '전용 30㎡ 이하'에 32.7㎡ 가 들고 23.8㎡ 가 빠지던 것)
    const aux = async p => { try { return E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };

    /* ---- ① 통근: 연결망·목적지·단지 위치 ---- */
    let net = null, F = null, XY = null, tgtName = '', cmax = 0;
    if (a.commute_to) {
      cmax = +a.commute_max || 0;
      if (!cmax) return { ok: false, why: 'need', need: ['commute_max'], ask: { t: `${a.commute_to}까지 대중교통으로 최대 몇 분 거리를 원하세요?`, why: '이걸 여쭤보는 이유: 시간 상한이 있어야 후보를 추릴 수 있어요' } };
      const docIds = (METRO.indexOf(sid) >= 0 ? METRO : [sid]);
      let docs = (await Promise.all(docIds.map(s => aux('poi/' + s)))).filter(Boolean);
      if (!docs.length) return { ok: false, why: 'nodata', value: { head: '이 지역 지하철역 위치 자료를 받지 못해 통근 시간을 계산하지 못했어요', next: '통근 조건 없이 예산·지역만으로 다시 찾거나, 지하철이 없는 지역이면 버스·자차 이동은 계산하지 않는다고 밝혀 주세요.' } };
      const want = String(a.commute_to).replace(/\s+/g, '').replace(/(까지|으로|에서|근처|부근)$/, '').replace(/역$/, '');
      const tryFind = nm => { const n = TR.build(docs); return { n, f: TR.find(n, nm) }; };
      let b = tryFind(want), nm = want;
      if (!b.f.length && PLACE[want]) { nm = PLACE[want]; b = tryFind(nm); }
      if (!b.f.length && docIds.length === 1) {   // 다른 시·도 역(예: 경기 단지에서 서울 직장)
        const more = (await Promise.all(METRO.filter(s => docIds.indexOf(s) < 0).map(s => aux('poi/' + s)))).filter(Boolean); docs = docs.concat(more); b = tryFind(nm);
      }
      if (!b.f.length) return { ok: false, why: 'need', need: ['commute_to'], ask: { t: `'${a.commute_to}'은(는) 지하철역 이름으로 찾지 못했어요. 가까운 지하철역 이름(예: 삼성역)을 알려 주세요.`, why: '이걸 여쭤보는 이유: 집예보는 지하철역 위치로 통근 시간을 어림해서, 역 이름이 있어야 계산해요' } };
      net = b.n; XY = await aux(sid + '_xy');
      const xyMap = (XY && XY.xy) || null;
      if (!xyMap) return { ok: false, why: 'nodata', value: { head: '단지 위치 자료를 받지 못해 통근 시간을 계산하지 못했어요' } };
      XY = xyMap;
      let tg = b.f;
      if (tg.length > 1) { const pts = Object.keys(XY).slice(0, 400).map(k => XY[k]), cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; tg = tg.slice().sort((x, y) => TR.hav([cx, cy], x.xy) - TR.hav([cx, cy], y.xy)); }
      tgtName = tg[0].n + '역'; F = TR.from(net, [tg[0].i]);
      assume.push('통근 시간은 지하철+도보만 어림한 추정이에요 — ' + TR.METHOD);
    }

    /* ---- ①-2 장소·역 근처(6회차 x01·x04 '서울시립대 근처 아파트 추천' — 매매는 station 을 쓰지 않아 서울 전체 2,213곳에서 한남동·압구정동이 나오던 것):
       전월세와 같은 장소 찾기(지하철역 → 공개 장소 목록 places/near)로 좌표를 잡고 단지 좌표(없으면 동 가운데)가 직선 1.5km 안인 단지만 */
    let nearXY = null, nearName = '', nearMap = null, nearD = null;
    { const stw0 = a.station ? stNm(a.station) : '';
      if (stw0) { const names = [stw0].concat(PLACE[stw0] && PLACE[stw0] !== stw0 ? [PLACE[stw0]] : []);
        const P = await aux('poi/' + sid); const hit = ((P && P.st) || []).find(x => x && names.indexOf(stNm(x[0])) >= 0 && isFinite(x[1])); if (hit) { nearXY = [hit[1], hit[2]]; nearName = stNm(hit[0]) + '역'; }
        if (!nearXY) { const PL = await aux('places/near'); if (PL && Array.isArray(PL.rows)) {
          const nz = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').replace(/역$/, '').replace(/대학교병원/g, '대병원').replace(/대학병원/g, '대병원').replace(/대학교/g, '대').replace(/대학(?!원)/g, '대');
          const q = nz(a.station), hs = q.length >= 2 ? PL.rows.filter(r => Array.isArray(r) && r[0] !== 's' && +r[2] && +r[3] && (nz(r[1]) === q || (q.length >= 3 && (nz(r[1]).indexOf(q) === 0 || q.indexOf(nz(r[1])) === 0)))) : [];
          const hq = hs.filter(r => nz(r[1]) === q), h = (hq.length ? hq : hs)[0]; if (h) { nearXY = [+h[2], +h[3]]; nearName = h[1]; } } }
        if (nearXY) { const X = XY && XY.xy ? XY : await aux(sid + '_xy'); nearMap = (X && X.xy) || null; nearD = nearMap ? dongIdx(nearMap) : null;
          if (nearMap) notes.push(`${nearName} 직선 ${APPROX_R / 1000}km 안 단지만 봤어요(단지 좌표, 없으면 동 가운데)`); else nearXY = null; }
        if (!nearXY) notes.push(`'${a.station}' 위치를 찾지 못해 ${rg.name} 전체에서 찾았어요 — 구·동이나 가까운 지하철역을 알려 주시면 좁혀 드려요`); } }
    const nearOk = u => { if (!nearXY) return true; const p = nearMap[`${u[0]}|${u[1]}|${u[8] || ''}`] || (nearD && nearD[`${u[0]}|${u[1]}`] ? nearD[`${u[0]}|${u[1]}`].c : null); return !!(p && TR.hav(p, nearXY) <= APPROX_R); };
    /* ---- ② 후보 단지(시·도 단지 파일): 지역·위치·통근 ---- */
    const cands = new Map(); let noXy = 0, noStn = 0, farCommute = 0;
    for (const u of units) {
      if (!u || !codeSet.has(u[0])) continue;
      if (!nearOk(u)) continue;
      if (!dongIn(u[1])) continue;   // 동을 말했으면 그 동 단지만(여러 법정동이면 그 동들)
      const k = keyOf(u[0], u[1], u[8] || '', u[2]);
      let d = cands.get(k); if (!d) { d = { k, code: u[0], dong: u[1], apt: u[2], jibun: u[8] || '', sd: sid, hh: 0, by: 0, jr: 0, bands: [] }; cands.set(k, d); }
      const x = u[9] && typeof u[9] === 'object' ? u[9] : {}; if (+x.hh > 0) d.hh = +x.hh; if (+x.by > 0) d.by = +x.by; if (+x.jr > 0) d.jr = +x.jr;
      d.bands.push(u);
    }
    for (const d of cands.values()) {
      if (!F) continue;
      const xy = XY[[d.code, d.dong, d.jibun].join('|')];
      if (!xy) { d.drop = 'xy'; noXy++; continue; }
      d.xy = xy; const c = TR.commuteAt(net, F, xy);
      if (!c) { d.drop = 'stn'; noStn++; continue; }
      d.cm = c; if (c.min > cmax) { d.drop = 'far'; farCommute++; }
    }
    let noGap = 0;
    const nearMiss = [], overMax = [];   // overMax: 예산을 넘는 최근 거래(결과가 없을 때 '그 동네 가장 낮은 단지'로 — 대표 12/24 상계동 사례처럼 '자료 없음'으로 끝나지 않게)
    const pass = [...cands.values()].filter(d => !d.drop);
    const sgn = c => ((ix.sgg || {})[c] || {}).name || '';
    const PSX = root.JDJ_PRICE || (typeof window === 'undefined' ? req('./price-sheet.js') : null);
    const mk = (d, o) => Object.assign({ code: d.code, gu: sgn(d.code), dong: d.dong, apt: d.apt, jibun: d.jibun, sd: sid, hh: d.hh, by: d.by, jr: d.jr || 0 }, o, d.ro ? { ro: 1 } : {}, d.cm ? { cm: d.cm } : {});
    let items = [], repLost = [], thin = 0, checkedGu = 0, totalGu = 0, skippedGu = [], pendingGu = [], mixedN = 0;
    const baseAt = to; let lastDay = 0;   // 실제 마지막 계약일(후보 단지 거래 중 가장 늦은 날 — 기준일을 '○월까지'가 아니라 날짜로)

    if (deal === 'sale') {
      assume.push('매매-전세 차이(갭)·전세가율은 지도 카드·내 집과 같은 계산이에요 — 같은 단지·같은 평형·같은 기간의 매매와 신규 전세 가운데값(가격을 낸 기간과 다를 수 있음)');
      const M = E.M || root.JDJ_MINE || req('./mine-core.js'), last = months.length - 1;
      const RP = root.JDJ_REP || req('./rep-core.js'), inA = u => !((aMin && u[4] < aMin) || (aMax && u[4] > aMax) || (!aMin && !aMax && u[4] < 40)), au = [].concat(...pass.map(d => d.bands.filter(inA)));
      const RA = RP ? await RP.attachE(au, au.map(u => u[0]), E) : { lost: [], off: true }; repLost = RA.lost.map(sgn);   // 대표값(내 집·지도와 같은 값)
      for (const d of pass) for (const u of d.bands) {
        if ((aMin && u[4] < aMin) || (aMax && u[4] > aMax)) continue;
        if (!aMin && !aMax && u[4] < 40) continue;   // 전용 40㎡ 미만(원룸형·소형)은 3.3㎡당 가격이 튀어 매매 후보에서 뺌(순위 도구 lo 와 같은 규칙) — 평형을 말하면 그대로
        const s = u[6] || [], c = M.counts(u[7]); let li = -1; for (let i = s.length - 1; i >= 0; i--) if ((c[i] || 0) > 0 && s[i] > 0) { li = i; break; }
        const rp = RA.off ? null : u.rep; if (RA.off ? (li < 0 || li < last - 11) : !rp) continue;
        const price = rp ? rp.med : M.toPrice(s[li], u[4]); if (!price) continue;   // 대표값 창구가 없는 곳(시험 등)만 추정 — 답에 '추정'이라고 적음
        const from6 = months[Math.max(0, last - 5)] + '01', n6 = Array.isArray(u[11]) && u[11].length ? u[11].filter(t => String(t[0]) >= from6).length : c.slice(-6).reduce((x, y) => x + y, 0), fresh = rp ? !rp.few : li >= last - 2 && n6 >= 2;
        /* 1년 가격 흐름(같은 평형 실거래 평당가): li 와 11~13달 앞의 거래 있는 달 — 대표 12/17 '미래가치 2차 출시라도 지금 집예보 통계로 추천' */
        let j1 = -1; for (const off of [12, 11, 13, 10, 14]) { const j = li - off; if (j >= 0 && (c[j] || 0) > 0 && s[j] > 0) { j1 = j; break; } }
        /* 이상값 검사(대표 12/26 공통 규칙 5 — '오 억 대전' 수정타운 +42.6%·공작한양 +49%): 두 달 중 한 달이라도 거래가 3건 미만이면 한 달 가운데값이 튀어 1년 흐름으로 보지 않음 → '거래 적음' */
        const chgFew = j1 >= 0 && ((c[li] || 0) < 3 || (c[j1] || 0) < 3), chg = j1 >= 0 && !chgFew ? Math.round((s[li] / s[j1] - 1) * 1000) / 10 : null;
        if ((u[11] || [])[0] && +u[11][0][0] > lastDay) lastDay = +u[11][0][0];
        const row = mk(d, { band: u[3], area: u[4], price, at: rp ? rp.to.slice(0, 6) : months[li], rep: rp, n: n6, thin: !fresh, chg, chgFew, jr: (u[9] && typeof u[9] === 'object' && +u[9].jr > 0) ? +u[9].jr : 0, rz: u[9] && u[9].rz && u[9].rz.n ? String(u[9].rz.n) : '' });   // 전세가율은 그 평형 값 · rz 정비사업 이름(공개 자료)
        if ((max && price > max) || (min && price < min)) { if (max && price <= max * 1.1 && fresh) nearMiss.push(row); if (max && price > max && fresh) overMax.push(row); continue; }
        /* 단지 자료의 어림 전세가율은 후보를 넓게 추리는 데만(거르기·순서·답은 아래 gapOn 의 실제 계산). 어림이 없으면 빼지 않고 계산해 봄 */
        if (row.jr > 0 && ((+a.gap_max > 0 && price * (1 - row.jr) > +a.gap_max * 1.3 + 3000) || (+a.jr_min > 0 && row.jr * 100 < +a.jr_min - 15) || (+a.jr_max > 0 && row.jr * 100 > +a.jr_max + 15))) continue;
        if (!fresh) thin++; items.push(row);
      }
      /* 이번 달에 처음 거래된 단지·평형(시세 목록에 아직 없음): 신고된 계약의 가운데값으로 — 통근·전세가율·갭 조건은 확인할 수 없어 그 조건이 있으면 넣지 않음 */
      const TLQ = root.JDJ_TLIST || req('./trade-list.js');
      if (TLQ && TLQ.REC && !F && !nearXY && !(+a.gap_max > 0) && !(+a.jr_min > 0) && !(+a.jr_max > 0)) { const have = new Set(units.map(u => [u[0], u[1], u[8] || '', u[2], u[3]].join('|')));
        codes.forEach(g => { const R0 = TLQ.REC[g]; Object.keys((R0 && R0.u) || {}).forEach(k0 => { const [dg, jb, ...ns] = k0.split('|'), nm0 = ns.join('|'); if (!dongIn(dg)) return; const by = {};
          (R0.u[k0] || []).forEach(t => { if (Array.isArray(t) && t[6] !== 1 && +t[3] > 0 && +t[1] > 0 && !have.has([g, dg, jb, nm0, t[5]].join('|'))) (by[t[5]] = by[t[5]] || []).push(t); });
          Object.keys(by).forEach(b0 => { const L = by[b0], ar = +L[0][1], price = med(L.map(t => +t[3])); if ((aMin && ar < aMin) || (aMax && ar > aMax) || (!aMin && !aMax && ar < 40) || (max && price > max) || (min && price < min)) return;
            const d9 = Math.max(...L.map(t => +t[0])); if (d9 > lastDay) lastDay = d9; if (L.length < 2) thin++; items.push(mk({ code: g, dong: dg, apt: nm0, jibun: jb, hh: 0, by: 0 }, { band: b0, area: ar, price, at: String(d9).slice(0, 6), n: L.length, thin: L.length < 2, chg: null, chgFew: false, jr: 0, rz: '' })); }); }); }); }
    } else {
      /* 전세·월세: 구 전월세 파일의 평형별 값 — 후보가 많은 구부터(개수 제한 없음) */
      const jrOk = d => { if (deal !== 'jeonse' || !d.jr) return true; const top = d.bands.reduce((m, u) => { const s = u[6] || []; const v = s.length ? s[s.length - 1] : 0; return Math.max(m, v ? (E.M || root.JDJ_MINE || req('./mine-core.js')).toPrice(v, u[4]) : 0); }, 0); if (!top) return true; const est = top * d.jr; return (!max || est <= max * 1.35) && (!min || est >= min * 0.6); };
      const byGu = new Map(); for (const d of pass) if (jrOk(d)) byGu.set(d.code, (byGu.get(d.code) || 0) + 1);
      if (!F && !nearXY) codes.forEach(g => { if (!byGu.has(g)) byGu.set(g, 0); });   // 매매 거래가 없는 구도 전월세 계약은 있을 수 있음
      const gus = [...byGu.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]); totalGu = gus.length;
      /* 구 개수로 자르지 않음(대표 12/25 — 예전 MAXGU 8곳): 후보가 많은 구부터 6곳씩, 시간 안에 온 구로 먼저 답하고 못 온 구는 '확인 중'으로 밝힘(불러오기는 계속) */
      const LR = E.loadNR ? await loadRentAll(E, gus, +a.wait_ms || 15000) : { docs: {}, pending: [] };
      const docs = gus.filter(g => LR.pending.indexOf(g) < 0).map(g => ({ g, doc: LR.docs[g] || null }));
      const bad = docs.filter(x => !x.doc || !x.doc.units).map(x => sgn(x.g)); checkedGu = docs.length - bad.length; skippedGu = bad; pendingGu = LR.pending.map(sgn);
      for (const { g, doc } of docs) {
        if (!doc || !doc.units) continue;
        const dTo = String(doc.to || to), m0 = String(doc.m0), from6 = ymAdd(dTo, -5) + '01';
        let PU = null; if (deal === 'jeonse' && E.loadUnits && PSX && PSX.jrCalc) { try { PU = await Promise.resolve(E.loadUnits(g)); } catch (e) { PU = null; } }   // 시·군·구 시세 파일(개별 매매 거래 있음 — 시·도 요약 파일에는 없음)
        for (const r of doc.units) {
          let d = cands.get(keyOf(g, r[0], r[3] || '', r[1])); if (d && d.drop) continue;
          if (!d) {   // 매매 거래가 한 번도 없던 단지(임대·새 아파트)의 전월세 계약도 후보 — 통근·근처 조건은 위치가 확인될 때만
            if (!dongIn(r[0])) continue; const u0 = [g, r[0], r[1], r[2], r[4], 0, [], '', r[3] || '']; if (!nearOk(u0)) continue;
            d = { k: keyOf(g, r[0], r[3] || '', r[1]), code: g, dong: r[0], apt: r[1], jibun: r[3] || '', sd: sid, hh: 0, by: 0, jr: 0, bands: [], ro: 1 };   // ro: 매매 시세 목록에 없는 단지(지도·내 집 시세는 그 목록으로 단지를 찾음)
            if (F) { const xy0 = XY[[g, r[0], r[3] || ''].join('|')], c0 = xy0 ? TR.commuteAt(net, F, xy0) : null; if (!c0 || c0.min > cmax) continue; d.xy = xy0; d.cm = c0; }
            cands.set(d.k, d); }
          if ((aMin && r[4] < aMin) || (aMax && r[4] > aMax)) continue;
          if (!aMin && !aMax && deal === 'jeonse' && r[4] < 40) continue;
          const cons = (Array.isArray(r[10]) ? r[10] : []).filter(x => x && String(x[0]) >= from6 && (deal === 'jeonse' ? !(x[4] > 0) : x[4] > 0));
          const val = deal === 'jeonse' ? lastIn(r[7], m0, dTo, 3) : lastIn(r[8], m0, dTo, 3), wr = deal === 'wolse' ? lastIn(r[9], m0, dTo, 3) : null;
          let price = val ? val.v : (cons.length ? med(cons.map(x => x[3])) : 0), at = val ? val.ym : (cons.length ? dTo : ''), rent = wr ? wr.v : (cons.length ? med(cons.map(x => x[4])) : 0);
          if (!price) continue;
          const deps = cons.map(x => x[3]).sort((x, y) => x - y);
          /* 계약 금액이 크게 엇갈리면(최저·최고 2.5배 넘음 — 8차 운영 V-I2: 타워팰리스2 115㎡ 전세 '3억'은 9월 신규 1건, 같은 6개월 갱신 18억) 대표값으로 보지 않고 '참고용'으로 뒤에 */
          const mixed = deal === 'jeonse' && deps.length >= 2 && deps[0] > 0 && deps[deps.length - 1] / deps[0] > 2.5;
          if (mixed) mixedN++;
          const row = mk(d, { band: r[2], area: r[4], price, at: at || dTo, n: cons.length, lo: deps[0] || 0, hi: deps[deps.length - 1] || 0, rent, thin: cons.length < 2 || mixed, mixed: mixed || undefined });
          /* 전세 후보 전세가율(메인 12/26 — 전세 찾기 답에 전세가율이 없어 '안전한 곳' 비교를 못 하던 것): 같은 단지·같은 평형 매매·전세를 같은 기간으로 — 공용 price-sheet jrCalc(지도 카드·내 집·recent_trades 와 같은 함수) */
          if (deal === 'jeonse' && PU && PU.length) { try { const same = PU.filter(b => b[0] === g && b[1] === r[0] && b[2] === r[1] && String(b[8] || '') === String(r[3] || ''));
            const ub = same.find(b => b[3] === r[2]) || same.slice().sort((p, q) => Math.abs(p[4] - r[4]) - Math.abs(q[4] - r[4]))[0];
            const jc = ub && Math.abs(+ub[4] - +r[4]) <= Math.max(3, +r[4] * 0.06) ? PSX.jrCalc(ub, PU, r[10]) : null; if (jc && jc.r > 0) row.jrc = jc; } catch (e) {} }
          const rmax = +a.rent_max || 0;
          const over = (max && price > max) || (min && price < min) || (deal === 'wolse' && rmax && rent > rmax);
          if (over) { if (max && price <= max * 1.1 && cons.length >= 2) nearMiss.push(row); continue; }
          if (cons.length < 2) thin++; items.push(row);
        }
      }
    }

    /* ---- 매매 후보의 전세·갭: 지도 카드·내 집·단지 답과 같은 함수(price-sheet gapCalc) 하나 ----
       후보마다 jst: ok(신규 전세 2건 이상) · one(1건 — 값은 보이되 순위에서 뺌) · renew_only · none · nounit(같은 단지·평형을 하나로 확인 못 함) · fail(자료를 못 불러옴) · pending(시간 안에 못 불러옴) */
    const gapOn = async rows => {
      if (deal !== 'sale' || !E.loadNR || !rows.length) return; const gs = [...new Set(rows.map(r => r.code))], LR = await loadRentAll(E, gs, +a.wait_ms || 15000), eAll = PSX && PSX.endAll ? await (E.loadAux ? PSX.endAll('apt', p => E.loadAux(p)) : PSX.endAll('apt')) : '';
      for (const g of gs) { const L = rows.filter(x => x.code === g), doc = LR.docs[g]; if (LR.pending.indexOf(g) >= 0) { L.forEach(r => { r.jst = 'pending'; }); continue; }
        let U = null; try { U = PSX && PSX.gapCalc && E.loadUnits ? await Promise.resolve(E.loadUnits(g)) : null; } catch (e) { U = null; }
        if (!doc || !Array.isArray(doc.units) || !Array.isArray(U) || !U.length) { L.forEach(r => { r.jst = 'fail'; }); continue; }
        const T9 = root.JDJ_TLIST || req('./trade-list.js'); if (T9 && T9.REC && T9.REC[g] && !PSX.RECX[g]) PSX.RECX[g] = T9.REC[g];
        for (const r of L) { const mine = U.filter(b => b[0] === g && b[1] === r.dong && b[2] === r.apt && String(b[8] || '') === String(r.jibun || '') && b[3] === r.band), K = PSX.rentPick(doc.units, r.dong, r.apt, r.band, r.jibun);
          r.jeon = jeonOf(K.list, String(doc.to || '')); if (mine.length !== 1) { r.jst = 'nounit'; continue; }
          const v = PSX.gapCalc(mine[0], U, K, eAll); r.gv = v; r.say = PSX.gapSay(v); r.jst = v.ok ? (v.nj >= 2 && v.ns >= 2 ? 'ok' : 'one') : K.why ? 'nounit' : r.jeon && (r.jeon.rn || r.jeon.un) && !r.jeon.n ? 'renew_only' : 'none'; } }
    };
    const needGap = deal === 'sale' && (+a.gap_max > 0 || +a.jr_min > 0 || +a.jr_max > 0 || a.sort === 'gap'); let lateGu = [];
    if (needGap) { await gapOn(items); const cond1 = r => { const v = r.gv; if (!v || !v.ok) return +a.gap_max > 0 || +a.jr_min > 0 || +a.jr_max > 0 ? null : true; const pc = v.r * 100; return !(+a.gap_max > 0 && v.gap > +a.gap_max) && !(+a.jr_min > 0 && pc < +a.jr_min) && !(+a.jr_max > 0 && pc > +a.jr_max); };
      lateGu = [...new Set(items.filter(r => r.jst === 'pending' || r.jst === 'fail').map(r => sgn(r.code)))]; noGap = items.filter(r => cond1(r) === null && r.jst !== 'pending' && r.jst !== 'fail').length; items = items.filter(r => cond1(r)); thin = items.filter(r => r.thin).length; }

    /* ---- ③ 정렬·정리 ---- */
    const sort = a.sort || (F ? 'best' : 'best');   // 대표 12/15 13:29·13:31: 기본은 '추천 순'(통근·넓이·예산 활용·거래 믿을 만함을 함께) — 3곳 먼저, 나머지는 단추로 순서 바꾸기
    const best = new Map();   // 단지당 한 평형(예산 상한에 가장 가까운 것) — 같은 단지 다른 평형은 '다른 평형' 줄로
    for (const r of items) { const k = keyOf(r.code, r.dong, r.jibun, r.apt), o = best.get(k); if (!o) best.set(k, Object.assign({ others: [] }, r)); else { const cur = o; const pick = (!cur.thin && r.thin) ? cur : (cur.thin && !r.thin) ? r : (r.price > cur.price ? r : cur); const lose = pick === r ? cur : r; const n = Object.assign({ others: cur.others.concat([{ band: lose.band, area: lose.area, price: lose.price }]) }, pick); best.set(k, n); } }
    const list = [...best.values()];
    const cmpP = (x, y) => (x.thin - y.thin) || (y.price - x.price) || ((x.cm ? x.cm.min : 0) - (y.cm ? y.cm.min : 0));
    /* 추천 순(best) 점수 0~100 — 통근(있으면 40%: 짧을수록) · 넓이(35%: 같은 예산에서 넓을수록) · 예산 활용(10%: 상한에 가까울수록 같은 돈으로 더 좋은 집일 가능성) · 거래 믿을 만함(15%: 최근 6개월 거래 수). 거래 적은 곳은 뒤로 */
    const span = (f) => { const v = list.map(f).filter(x => isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : [0, 0]; };
    const nz = (v, r, inv) => r[1] > r[0] ? (inv ? (r[1] - v) : (v - r[0])) / (r[1] - r[0]) : 1;
    const rA = span(r => +r.area || 0), rP = span(r => +r.price || 0), rN = span(r => Math.min(12, +r.n || 0)), rC = F ? span(r => r.cm ? r.cm.min : 999) : null;
    list.forEach(r => { const w = F ? [0.4, 0.35, 0.1, 0.15] : [0, 0.55, 0.2, 0.25];
      r.sc = Math.round(100 * ((F && r.cm ? w[0] * nz(r.cm.min, rC, 1) : 0) + w[1] * nz(+r.area || 0, rA) + w[2] * nz(+r.price || 0, rP) + w[3] * nz(Math.min(12, +r.n || 0), rN)) - (r.thin ? 30 : 0)); });
    /* 집예보 통계 순(value) 0~100 — 1년 가격 흐름 30%(같은 평형 실거래) · 최근 거래 활발 20% · 세대수 20%(큰 단지일수록 거래·시세가 안정) · 연식 15%(10년 이내 신축 1, 30년 이상 재건축 연한 0.5, 그 사이 0.3~0.6) · 넓이 15%.
       미래 가격 예측이 아니라 지금 공개 통계로 본 비교 순서예요. 거래 적은 곳은 뒤로 */
    const Y = +String(baseAt || '').slice(0, 4) || new Date().getFullYear();
    const rG = span(r => r.chg == null ? NaN : Math.max(-30, Math.min(40, r.chg))), rH = span(r => r.hh > 0 ? Math.log(r.hh) : NaN);
    const ageSc = by => { if (!(by > 1900)) return 0.3; const g = Y - by; return g <= 10 ? 1 : g <= 20 ? 0.6 : g >= 30 ? 0.5 : 0.3; };
    list.forEach(r => { r.vs = Math.round(100 * (0.3 * (r.chg == null ? 0.4 : nz(Math.max(-30, Math.min(40, r.chg)), rG)) + 0.2 * nz(Math.min(12, +r.n || 0), rN) + 0.2 * (r.hh > 0 ? nz(Math.log(r.hh), rH) : 0) + 0.15 * ageSc(+r.by) + 0.15 * nz(+r.area || 0, rA)) - (r.thin ? 30 : 0)); });
    const gapN = r => (r.gv && r.gv.ok ? r.gv.gap : 1e12);
    const SORTS = {
      value: (x, y) => (x.thin - y.thin) || (y.vs - x.vs) || cmpP(x, y),
      best: (x, y) => (x.thin - y.thin) || (y.sc - x.sc) || cmpP(x, y),   // 거래 적은 곳은 점수와 상관없이 뒤(12/15 회귀 재생: 강남 10억 이하에서 6개월 1건 단지가 1위)
      area: (x, y) => (x.thin - y.thin) || ((+y.area || 0) - (+x.area || 0)) || (x.price - y.price),
      cheap: (x, y) => (x.thin - y.thin) || (x.price - y.price) || ((+y.area || 0) - (+x.area || 0)),
      commute: F ? (x, y) => (x.thin - y.thin) || (x.cm.min - y.cm.min) || (y.price - x.price) : cmpP,
      trades: (x, y) => y.n - x.n || cmpP(x, y),
      gap: (x, y) => (x.thin - y.thin) || (gapN(x) - gapN(y)) || cmpP(x, y),
      price: cmpP };
    list.sort(SORTS[sort] || SORTS.best);
    /* 집예보 통계 순은 한 구에 몰리지 않게 구마다 2곳까지(여러 구를 볼 때) — 남는 자리는 다음 순서로 채움 */
    if (sort === 'value' && new Set(list.map(r => r.code)).size > 1) { const k = {}, A1 = [], A2 = []; list.forEach(r => { k[r.code] = (k[r.code] || 0) + 1; (k[r.code] <= 2 ? A1 : A2).push(r); }); list.splice(0, list.length, ...A1, ...A2); }
    const ALL = String(a.n) === 'all' || +a.n >= 30, N = ALL ? Math.min(30, list.length) : Math.max(1, Math.min(10, +a.n || 3)), top = list.slice(0, N);
    if (!needGap) await gapOn(top);
    const SORT_KO = { best: F ? `${tgtName} 출퇴근을 우선한 추천 순(통근·넓이·거래 수 함께)` : '추천 순(넓이·예산 활용·거래 수 함께)', area: '넓은 면적 순', cheap: `${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순`, commute: '통근 시간 짧은 순', trades: '거래 많은 순', value: '집예보 통계 순(1년 가격 흐름·거래 활발·세대수·연식·넓이 함께 — 미래 가격 예측 아님)', price: '예산 상한에 가까운(가격 높은) 순' , gap: '매매-전세 차이(갭) 낮은 순' };

    const dealKo = DEAL[deal] || deal, where = rg.name + (dongF ? ' ' + String(dongF).split(',').join('·') : '');
    const lim = deal === 'wolse' ? `보증금 ${won(max)} 이하${a.rent_max ? ` · 월세 ${(+a.rent_max).toLocaleString('ko-KR')}만 원 이하` : ''}` : `${min ? won(min) + '~' : ''}${max ? won(max) + ' 이하' : ''}`.replace(/~$/, ' 이상');
    const cond = `${where} 아파트 ${dealKo} ${lim}${deal === 'sale' && +a.gap_max > 0 ? `${lim ? ' · ' : ''}갭 ${won(+a.gap_max)} 이하` : ''}${a.area ? ` · 전용 ${a.area}㎡ 안팎` : ''}${F ? ` · ${tgtName}까지 대중교통 ${cmax}분 이내(추정)` : ''}${nearXY ? ` · ${nearName} 직선 ${APPROX_R / 1000}km 안` : ''}`;
    const lab = deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '월세 보증금';
    const links = [];
    const rowTxt = (r, i) => {
      const base = `${i + 1}. ${r.gu ? r.gu + ' ' : ''}${r.dong} ${r.apt} · 전용 ${r.area}㎡`;
      const pr = deal === 'wolse' ? `보증금 ${won(r.price)}${r.rent ? ` · 월세 ${r.rent.toLocaleString('ko-KR')}만 원` : ''}` : `${lab} ${won(r.price)}`;
      const basis = deal === 'sale' ? (r.rep ? (root.JDJ_REP || req('./rep-core.js')).repText(r.rep, 1) : `${ymKo(r.at)} 추정 시세(3.3㎡당 값 × 면적), 최근 6개월 ${r.n}건`) : `${ymKo(r.at)}까지 3개월 중간값, 최근 6개월 계약 ${r.n}건${r.n >= 2 && r.lo !== r.hi ? `(${won(r.lo)}~${won(r.hi)})` : ''}`;
      const cm = r.cm ? ` · ${r.cm.board}(${r.cm.line}) 도보 ${r.cm.walk}분 → ${tgtName} 약 ${r.cm.min}분(추정 ${r.cm.lo}~${r.cm.hi}분${r.cm.xfers ? `, 환승 ${r.cm.xfers}번` : ', 환승 없음'})` : '';
      const vx = sort === 'value' && deal === 'sale' ? `${r.chg != null ? ` · 1년 ${r.chg > 0 ? '+' : ''}${r.chg}%(같은 평형)` : r.chgFew ? ' · 1년 흐름 거래 적음' : ' · 1년 비교 거래 없음'}${r.hh ? ` · ${r.hh.toLocaleString('ko-KR')}세대` : ''}${r.by ? ` · ${r.by}년 준공` : ''}` : '';
      /* 투자 지표: 지도 카드·내 집과 같은 값과 같은 글(gapSay) · 정비사업 이름 */
      const jx = r.jeon && (r.jeon.rn || r.jeon.un) ? `(최근 6개월 ${[r.jeon.rn ? `갱신 ${won(r.jeon.renew)} ${r.jeon.rn}건` : '', r.jeon.un ? `구분 미기재 ${r.jeon.un}건` : ''].filter(Boolean).join(', ')}은 넣지 않음)` : '';
      const inv = deal === 'sale' ? `${r.say ? (r.gv.ok ? ` · 매매-전세 차이 ${r.say.gap.v} · 전세가율 ${r.say.r.v}(${r.say.gap.s})${jx}` : ` · 매매-전세 차이는 계산하지 않음: ${r.say.gap.s}${jx}`) : r.jst === 'nounit' ? ' · 매매-전세 차이는 계산하지 않음: 전월세 자료에서 같은 단지·평형을 하나로 확인하지 못함' : ''}${r.rz ? ` · 정비사업: ${r.rz}` : ''}` : '';
      return `${base} — ${pr} (${basis}${r.thin ? ' · 거래 적어 참고용' : ''})${cm}${vx}${inv}`;
    };
    top.forEach(r => { const d = { code: r.code, dong: r.dong, jibun: r.jibun, apt: r.apt, sd: sid }; const href = aptHref(d, r.band, deal); r.href = href; r.map = r.ro ? '' : 'map/?sd=' + encodeURIComponent(sid) + '&d=' + encodeURIComponent([r.code, r.dong, r.jibun, r.apt].join('|')) + '&f=1&po=1'; links.push({ t: `${r.apt} 단지 상세`, href }); });

    const miss = [];
    if (F) { if (farCommute) miss.push(`통근 ${cmax}분을 넘는 단지 ${farCommute}곳 제외`); if (noStn) miss.push(`직선 1km 안에 지하철역이 없는 단지 ${noStn}곳은 통근 시간을 계산하지 못해 제외(버스 이용은 반영 안 함)`); if (noXy) miss.push(`위치 자료가 없는 단지 ${noXy}곳 제외`); }
    if (skippedGu.length) miss.push(`전월세 자료를 불러오지 못한 구: ${skippedGu.slice(0, 6).join('·')}${skippedGu.length > 6 ? ` 등 ${skippedGu.length}곳` : ''} — 다시 물으시면 다시 불러와요`);
    if (pendingGu.length) miss.push(`전월세 자료가 많아 ${checkedGu}개 구로 먼저 보여 드려요 — 아직 불러오는 구: ${pendingGu.slice(0, 6).join('·')}${pendingGu.length > 6 ? ` 등 ${pendingGu.length}곳` : ''}(다시 물으시면 모두 넣어 보여 드려요)`);
    /* 갭 순위는 도구가(독립 검증 08:33 V-G4#2: 30곳 중 2곳만 비교하고 신규 1건 사례값을 갭 순위에 넣어 '제일 적게 드는 곳'이라 단정) —
       신규 전세 2건 이상 대표값(gap_real)이 있는 후보만 순위, 사례 1건·갱신만·자료 없음·불러오는 중은 순위에서 빼고 수를 밝힘 */
    let gapRank;
    if (deal === 'sale' && top.some(r => r.jst)) {
      const ok = top.filter(r => r.jst === 'ok').map(r => ({ apt: r.apt, dong: r.dong, area: r.area, price: r.price, sale_med: r.gv.sale, jeonse_med: r.gv.jeonse, jeonse_n: r.gv.nj, gap_real: r.gv.gap })).sort((x, y) => x.gap_real - y.gap_real);
      const cnt = k => top.filter(r => r.jst === k).length;
      gapRank = { ranked_n: ok.length, of: top.length, total_found: list.length, one_case_n: cnt('one'), renew_only_n: cnt('renew_only'), none_n: cnt('none') + cnt('nounit'), fail_n: cnt('fail'), pending_n: cnt('pending'),
        min: ok[0] || null, top: ok.slice(0, 5),
        note: ok.length ? `같은 평형·같은 기간에 매매와 신규 전세가 2건 이상씩 확인된 ${ok.length}곳(보여 드린 ${top.length}곳 중) 가운데 갭이 가장 작은 곳이에요 — 나머지는 대표값이 없어 순위에서 뺐어요${list.length > top.length ? `(검색된 전체 ${list.length}곳 중 보여 드린 ${top.length}곳만 확인)` : ''}` : '신규 전세 대표값이 있는 후보가 없어 갭 순위를 매기지 않았어요' };
    }
    /* 갭 낮은 순 표를 실제 갭 순위와 맞춤(engine #333 V-H4: 본문 '최저 갭 −1,800만'(신규 전세 대표값) 인데 표 첫 행은 어림 전세가율로 정렬한 다른 단지) —
       신규 전세 대표값이 있는 곳은 실제 갭(매매 − 신규 전세 중간값) 작은 순으로 앞에, 나머지는 어림 순서 그대로 뒤에 */
    let gapReal = false;
    if (sort === 'gap' && gapRank && gapRank.ranked_n) {
      const gr = r => r.jst === 'ok' ? r.gv.gap : null, has = top.filter(r => gr(r) != null).sort((x, y) => gr(x) - gr(y)), rest = top.filter(r => gr(r) == null);
      top.splice(0, top.length, ...has.concat(rest)); gapReal = true;
    }
    if (deal === 'sale') { const pn = top.filter(r => r.jst === 'pending').length, fl = top.filter(r => r.jst === 'fail').length; if (pn) miss.push(`후보 ${pn}곳은 전세 자료를 아직 불러오는 중이에요(다시 물으시면 바로 보여 드려요)`); if (fl) miss.push(`후보 ${fl}곳은 전세 자료를 불러오지 못했어요(자료 없음과 다름 — 다시 물으시면 다시 불러와요)`); }
    if (noGap) miss.push(`같은 평형·같은 기간의 매매나 신규 전세가 없어 갭을 알 수 없는 평형 ${noGap}곳은 갭·전세가율 조건에서 뺐어요`); if (lateGu.length) miss.push(`${lateGu.slice(0, 6).join('·')}${lateGu.length > 6 ? ` 등 ${lateGu.length}곳` : ''}은 전세 자료를 아직 받지 못해 갭·전세가율 조건으로 확인하지 못했어요(다시 물으시면 다시 불러와요)`);
    if (thin) miss.push(`거래가 적은(최근 6개월 2건 미만) 평형 ${thin}곳은 '참고용'으로 뒤에 두었어요`);
    if (mixedN) miss.push(`같은 평형 전세 계약 금액이 크게 엇갈리는(최저·최고 2.5배 넘음 — 특수 계약·신고 오류일 수 있음) ${mixedN}곳은 대표값으로 보지 않고 '참고용'으로 뒤에 두었어요`);
    if (repLost.length) miss.push(`${repLost.join('·')} 시세는 받지 못해 빠져 있어요. 잠시 뒤 다시 물어봐 주세요`);
    miss.push('실거래 기준이에요(지금 올라온 매물·호가가 아니에요). 가격은 같은 평형 실거래 가운데값이라 실제 계약은 위아래로 달라요');
    /* 단지 점수 파일에는 계약일이 없어 lastDay 가 0 일 때가 많음 — 후보 구들의 이번 달 신고 중 계약 파일(price_recent last — 거래 목록·지도와 같은 '공개 자료 마지막 계약일')에서 */
    if (!lastDay && deal === 'sale') { const gs = [...new Set(top.map(r => r.code).filter(c => /^\d{5}$/.test(String(c || ''))))].slice(0, 10); const Ls = await Promise.all(gs.map(g => aux('price_recent/' + g)));
      Ls.forEach(j => { if (j && +j.last > lastDay) lastDay = +j.last; }); }
    const dayKo = lastDay ? `${String(lastDay).slice(0, 4)}.${String(lastDay).slice(4, 6)}.${String(lastDay).slice(6, 8)} 계약` : ymKo(baseAt);
    const asOf = deal === 'sale' ? `${dayKo}까지 국토교통부 매매 실거래(집예보 집계)` : `${ymKo(baseAt)}까지 국토교통부 전월세 실거래(집예보 집계)`;
    const src = [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }].concat(F ? [{ t: '역 위치: 서울시 역사마스터 정보 · 전국도시철도역사정보 표준데이터(행정안전부)', url: 'https://www.data.go.kr/data/15013205/standard.do' }] : []);

    if (!top.length) {
      nearMiss.sort((x, y) => y.price - x.price);
      const nm = nearMiss.slice(0, 3).map((r, i) => rowTxt(r, i));
      const why = !cands.size ? '이 지역의 단지 자료가 없어요' : F && farCommute && !items.length && pass.length === 0 ? `통근 ${cmax}분 안에 들어오는 단지가 없어요(가장 가까운 후보도 ${cmax}분을 넘어요)` : pendingGu.length ? `먼저 불러온 ${checkedGu}개 구에서는 조건에 맞는 단지가 아직 없어요(나머지 ${pendingGu.length}개 구는 불러오는 중 — 다 불러오면 표를 다시 보여 드려요)` : '조건에 모두 맞는 단지를 찾지 못했어요';   // 불러오는 중인데 '찾지 못했다'고 단정하지 않게(8차 운영 이어 붙이기 시험 L-1)
      const cheap = overMax.sort((x, y) => x.price - y.price).filter((r, i, A) => A.findIndex(z => z.apt === r.apt && z.dong === r.dong) === i).slice(0, 3);
      return { ok: false, why: 'nomatch', value: { head: `${cond} — ${why}`, near: nm, cheapest: cheap.map((r, i) => rowTxt(r, i)), cheapest_items: cheap.map(r => ({ dong: r.dong, apt: r.apt, area: r.area, price: r.price, at: r.at, trades6: r.n })), notes: miss, pending_n: pendingGu.length || undefined, next: '조건을 조금 풀어 다시 찾아 보세요: 예산 상한을 올리거나, 통근 시간 상한을 늘리거나, 평형 조건을 빼 보세요. 있는 자료로 거른 결과이고 매물이 없다는 뜻은 아니에요. 더 넓은 시·군·구로 다시 찾을 수도 있어요.' }, basis: [cond], asOf, assume, src };
    }
    return { ok: true, value: { head: `${cond} — 후보 ${list.length}곳 중 ${top.length}곳`, rows: top.map((r, i) => rowTxt(r, i)), items: top.map(r => ({ code: r.code, jibun: r.jibun, gu: r.gu, dong: r.dong, apt: r.apt, band: r.band, area: r.area, price: r.price, ppy: r.area > 0 && r.price ? Math.round(r.price / r.area * (400 / 121)) : undefined, jr_pct: deal === 'sale' && r.gv && r.gv.ok ? Math.round(r.gv.r * 100) : deal === 'jeonse' && r.jrc ? Math.round(r.jrc.r * 1000) / 10 : undefined, gap_few: deal === 'sale' && r.gv && r.gv.ok && r.gv.few ? true : undefined, sale_med: deal === 'sale' && r.gv && r.gv.ok ? r.gv.sale : undefined, gap_why: deal === 'sale' && r.gv && !r.gv.ok ? r.gv.why : undefined, jr_basis: deal === 'sale' && r.gv && r.gv.ok ? r.say.gap.s : deal === 'jeonse' && r.jrc && PSX && PSX.jrSay ? PSX.jrSay(r.jrc) : undefined, redev: r.rz || undefined, jeonse_med: r.jst === 'ok' ? r.gv.jeonse : undefined, jeonse_n: r.gv ? r.gv.nj : undefined, jeonse_one: r.jst === 'one' && r.gv.nj === 1 ? { dep: r.gv.jeonse } : undefined, jeonse_renew: deal === 'sale' && r.jeon && r.jeon.renew != null ? r.jeon.renew : undefined, jeonse_renew_n: deal === 'sale' && r.jeon ? r.jeon.rn : undefined, jeonse_unk_n: deal === 'sale' && r.jeon ? r.jeon.un : undefined, jeonse_from: r.gv && r.gv.ok ? r.gv.from : undefined, jeonse_to: r.gv && r.gv.ok ? r.gv.to : undefined, jeonse_at: r.gv && r.gv.ok ? String(r.gv.to).slice(0, 6) : undefined, jeonse_status: deal === 'sale' && r.jst ? r.jst : undefined, gap_real: r.gv && r.gv.ok ? r.gv.gap : undefined, chg1y: r.chg == null ? undefined : r.chg, hh: r.hh || undefined, built: r.by || undefined, rent: r.rent || 0, at: r.at, trades6: r.n, thin: !!r.thin, mixed: r.mixed ? [r.lo, r.hi] : undefined, station: r.cm ? r.cm.board : '', line: r.cm ? r.cm.line : '', walk: r.cm ? r.cm.walk : 0, commute: r.cm ? r.cm.min : 0, commuteRange: r.cm ? [r.cm.lo, r.cm.hi] : null, xfers: r.cm ? r.cm.xfers : 0, others: (r.others || []).slice(0, 3).map(o => `${o.area}㎡ ${won(o.price)}`), detail: r.href, map: r.map })), total: list.length, notes: miss, sort, gap_rank: gapRank, pending_n: (pendingGu.length + (deal === 'sale' ? top.filter(r => r.jst === 'pending').length : 0)) || undefined },
      basis: [cond + ` · ${SORT_KO[sort] || SORT_KO.best}`], asOf, assume, src, links,
      tbl: sort === 'value' && deal === 'sale' && !F ? { cap: `${SORT_KO.value} ${top.length}곳 · 전체 ${list.length}곳`, head: ['단지', '전용', '매매', '1년 흐름', '6개월 거래', '세대수·준공'].concat(top.some(r => r.gv && r.gv.ok) ? ['전세가율·갭'] : []),
        rows: top.map(r => [`${r.dong} ${r.apt}`, `${r.area}㎡`, won(r.price) + (r.area > 0 ? `\n3.3㎡당 ${won(Math.round(r.price * (400 / 121) / r.area))}` : ''), r.chg != null ? `${r.chg > 0 ? '+' : ''}${r.chg}%` : r.chgFew ? '거래 적음' : '-', `${r.n}건`, `${r.hh ? r.hh.toLocaleString('ko-KR') + '세대' : '-'}${r.by ? ' · ' + r.by + '년' : ''}`].concat(top.some(x => x.gv && x.gv.ok) ? [r.gv && r.gv.ok ? `${r.say.r.v} · 갭 ${r.say.gap.v}${r.gv.few ? '(참고)' : ''}` : '계산 안 함'] : [])), hrefs: top.map(r => r.href || '') } : { cap: `${SORT_KO[sort] || SORT_KO.best} ${top.length}곳 · 전체 ${list.length}곳${gapReal ? ` — 매매와 신규 전세가 2건 이상씩인 ${gapRank.ranked_n}곳을 먼저, 나머지는 뒤에` : ''}`, head: F ? ['단지', '전용', deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '보증금', '통근(추정)'].concat(gapReal ? ['갭'] : []) : ['단지', '전용', deal === 'sale' ? '매매' : deal === 'jeonse' ? '전세' : '보증금', '6개월 거래'].concat(gapReal ? ['갭'] : []),
        rows: top.map(r => [`${r.dong} ${r.apt}`, `${r.area}㎡`, won(r.price), F ? (r.cm ? `약 ${r.cm.min}분` : '-') : `${r.n}건`].concat(gapReal ? [r.gv && r.gv.ok ? `${r.say.gap.v}(신규 전세 ${won(r.gv.jeonse)}${r.gv.few ? ', 참고' : ''})` : '계산 안 함'] : [])), hrefs: top.map(r => r.href || '') },
      quick: [].concat(!ALL && list.length > N ? [[`~${cond}, 전체 ${list.length}곳 보여 줘`, `전체 ${list.length}곳 보기`]] : [],
        sort !== 'area' ? [['~같은 조건에서 넓은 면적 순으로 보여 줘', '넓은 면적순']] : [],
        sort !== 'cheap' ? [[`~같은 조건에서 ${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순으로 보여 줘`, `${deal === 'sale' ? '매매가' : deal === 'jeonse' ? '전세금' : '보증금'} 낮은 순`]] : [],
        F && sort !== 'commute' ? [['~같은 조건에서 통근 짧은 순으로 보여 줘', '통근 짧은 순']] : []).slice(0, 4),
      total: list.length, sortKo: SORT_KO[sort] || SORT_KO.best };
  }

  /* ======== 전월세 건물 찾기(rentRun) — 대표 12/16 21:22 '서울 월세 100만원 이하 오피스텔'에 일반 AI 는 실제 매물 3곳을 표로, 우리는 '후보를 확인하지 못했어요'
     자료: 공개 전월세 실거래 rent/{구}(아파트)·rent/o(오피스텔)·rent/v(빌라)·rent/d(단독·다가구, 동 단위만) units 의 계약 목록
       행 u = [동, 이름, 평형, 지번, 전용, 3년 전세 수, 3년 월세 수, J, WD, WR, 계약[[계약일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, …]], {by 준공, xy?}]
     최근 12개월 신규 계약(갱신은 5% 상한이라 뺌) 가운데 조건(월세 상한·보증금 상한·전용)에 맞는 실제 계약만 세어 건물별 중간값.
     위치: 아파트는 단지 좌표(sNN_xy), 오피스텔·빌라는 건물 좌표가 공개되면 그것(u[11].xy), 아직 없으면 같은 동 가까운 지번 아파트 위치 → 동 가운데(어림, 그렇다고 밝힘)
     역 이름('강남역'·'여의도')은 지역이 아니라 그 역 기준: 도보 15분(약 1.2km, 어림 위치는 1.5km) 안. 추천 순: 조건 안 + 계약 많은 곳 + 역 가까운 곳 + ㎡당 월세 낮은 곳 */
  const KIND = { apt: { f: 'rent', k: 'a', t: '아파트', b: '소형 아파트' }, offi: { f: 'rent/o', k: 'o', t: '오피스텔', b: '오피스텔' }, villa: { f: 'rent/v', k: 'v', t: '빌라(다세대·연립)', b: '빌라(다세대)' }, house: { f: 'rent/d', k: 'd', t: '단독·다가구(원룸 포함)', b: '원룸(단독·다가구)' } };
  /* 처음 보는 사람을 위한 한 줄 차이(근거 있는 일반 사실만, 숫자 없음 — 대표 12/16 21:33) */
  const KIND_NOTE = {
    offi: '오피스텔은 주거용으로 써도 법으로는 업무시설이라 세금·대출·청약에서 주택과 다르게 볼 수 있고, 관리비가 월세와 따로 나오는 경우가 많아요.',
    villa: '빌라(다세대·연립)는 같은 금액에 더 넓은 경우가 많지만, 거래가 적어 시세 확인이 어렵고 관리·주차가 아파트보다 불편할 수 있어요.',
    house: '단독·다가구(원룸)는 집주인 한 명이 건물 전체를 가진 경우가 많아, 내 보증금보다 먼저 받을 다른 세입자 보증금(선순위 보증금)을 꼭 확인해야 해요.',
    apt: '아파트는 관리·주차·시세 확인이 쉬운 대신, 같은 금액이면 더 좁거나 보증금이 높은 편이에요.' };
  const SIB = { offi: ['villa', 'house', 'apt'], villa: ['offi', 'apt'], house: ['offi', 'villa'], apt: ['villa', 'offi'] };
  const WALK_R = 1200, APPROX_R = 1500, NEAR_GU_R = 2000;
  const num = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const stNm = s => String(s || '').replace(/\s+/g, '').replace(/(까지|으로|에서|근처|부근|주변|인근|쪽|출퇴근|역세권|앞)+$/, '').replace(/역$/, '');
  const med0 = a => { const v = a.filter(x => x >= 0).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2)) : 0; };

  /** 월세 인자 정리: 월세는 rent_max, 보증금은 deposit_max(또는 max). AI 가 max 에 월세를 넣은 실수(max ≤ 300·rent_max 없음, 또는 max = rent_max)는 rent_max 로 옮김 */
  function normArgs(a) {
    a = Object.assign({}, a || {});
    if (a.deal === 'wolse') {
      if (+a.deposit_max > 0) a.max = +a.deposit_max;
      else if (!(+a.rent_max > 0) && +a.max > 0 && +a.max <= 300) { a.rent_max = +a.max; a.max = 0; a._moved = 1; }
      else if (+a.rent_max > 0 && +a.max === +a.rent_max) { a.max = 0; a._moved = 1; }
    } else if (+a.deposit_max > 0 && !(+a.max > 0)) a.max = +a.deposit_max;
    return a;
  }
  /** 지역 칸·station 칸에서 역·생활권 이름('강남역'·'서울 강남역'·'여의도') → 역 이름(역 자 없이) | '' */
  function stationWord(a, AR, ix) {
    if (a.station) return stNm(a.station);
    const r = String(a.region || '').trim(); if (!r) return '';
    const m = /([가-힣A-Za-z0-9]{1,12})역(?=\s|$|근처|부근|주변|앞|인근|쪽)/.exec(r);
    if (m) return m[1];
    if (AR.regionOf(r, ix)) return '';
    const w = stNm(r); return w.length >= 2 ? w : '';
  }
  /** 단지 좌표(sNN_xy) → 동별 { c 가운데, pts [[본번, xy]] } */
  function dongIdx(XY) {
    const D = {};
    for (const k of Object.keys(XY || {})) { const p = k.split('|'), xy = XY[k]; if (!Array.isArray(xy)) continue; const dk = p[0] + '|' + p[1], o = D[dk] || (D[dk] = { sx: 0, sy: 0, n: 0, pts: [] }); o.sx += xy[0]; o.sy += xy[1]; o.n++; const m = /^(\d+)/.exec(p[2] || ''); if (m) o.pts.push([+m[1], xy]); }
    for (const k of Object.keys(D)) D[k].c = [D[k].sx / D[k].n, D[k].sy / D[k].n];
    return D;
  }
  /** 건물 좌표가 없을 때 어림 위치: 같은 동에서 본번이 가장 가까운(30 안) 아파트 위치, 없으면 동 가운데 */
  function proxyXY(D, g, dong, jibun) {
    const o = D[g + '|' + dong]; if (!o) return null;
    const m = /^(\d+)/.exec(String(jibun || ''));
    if (m) { let b = null; for (const p of o.pts) { const d = Math.abs(p[0] - +m[1]); if (!b || d < b[0]) b = [d, p[1]]; } if (b && b[0] <= 30) return b[1]; }
    return o.c;
  }

  async function rentRun(a, E, ix, AR, TR) {
    const AT = root.JDJ_ATOOLS || req('./assistant-tools.js');
    const kind = KIND[a.kind] ? a.kind : 'apt', K = KIND[kind], deal = a.deal === 'jeonse' ? 'jeonse' : 'wolse';
    const rmax = deal === 'wolse' ? (+a.rent_max || 0) : 0, dmax = +a.max || 0, dmin = deal === 'jeonse' ? (+a.min || 0) : 0;
    const aux = async p => { try { return E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };
    const nr = async (f, c) => { try { return E.loadNR ? await E.loadNR(f, c) : null; } catch (e) { return null; } };
    const sgn = c => ((ix.sgg || {})[c] || {}).name || '';
    const assume = [], miss = [];
    if (a._moved) assume.push(`월세 ${num(rmax)}만 원은 월세 상한으로 봤어요`);
    if (deal === 'wolse' && !dmax) assume.push('보증금 조건을 말씀하지 않아 보증금 상한 없이 찾되, 보증금이 월세의 240배를 넘는 반전세 계약은 뺐어요 — 후보마다 실제 계약된 보증금 범위를 함께 보여 드려요');

    /* ① 지역·역 */
    let stw = stationWord(a, AR, ix);
    const rtxt = String(a.region || '').replace(/^seoul$/i, '서울').replace(/^busan$/i, '부산');
    let rg = rtxt && !(stw && !a.station && stNm(rtxt) === stw) ? AR.regionOf(rtxt, ix) : null;
    /* 동 이름(전월세도 — 대표 12/24 상계동): 동이 역 이름(상계역)과 겹쳐도 사용자가 '동'이라 말했으면 동으로(역은 station 칸에 넣은 경우만) */
    let dongF = '';
    if (rtxt && dongOf(a, await bjdOf(E), ix)) { const DS = await dongScope(a, E, ix, AR); if (DS.need) return DS.need; rg = DS.rg; dongF = DS.dong; if (!a.station) stw = ''; }
    if (rg && rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 시·도에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
    const rgSid = rg ? (rg.id || sidoOfCode(ix, rg.codes[0])) : '';
    let stn = null;
    if (stw) {
      const names = [stw].concat(PLACE[stw] && PLACE[stw] !== stw ? [PLACE[stw]] : []);
      const ids = rgSid && METRO.indexOf(rgSid) < 0 ? [rgSid] : (rgSid ? [rgSid].concat(METRO.filter(s => s !== rgSid)) : METRO.concat(['s01', 's02']));
      for (const s of ids) { const P = await aux('poi/' + s); const hit = ((P && P.st) || []).find(x => x && names.indexOf(stNm(x[0])) >= 0 && isFinite(x[1])); if (hit) { stn = { n: stNm(hit[0]) + '역', xy: [hit[1], hit[2]], sid: s }; break; } }
      /* 역이 아닌 대학·병원(3회차 x02 '서울대병원 근처 전세 3억 이하' — 역 목록에 없어 서울 전체 1,270곳으로 답하던 것): 공개 장소 목록(places/near — region_rank near 와 같은 파일·같은 약칭 맞춤)의 실제 좌표 */
      if (!stn) { const PL = await aux('places/near'); if (PL && Array.isArray(PL.rows)) {
        const nz = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').replace(/역$/, '').replace(/대학교병원/g, '대병원').replace(/대학병원/g, '대병원').replace(/대학교/g, '대').replace(/대학(?!원)/g, '대');
        const q = nz(a.station || stw), h0 = q.length >= 2 ? PL.rows.filter(r => Array.isArray(r) && r[0] !== 's' && +r[2] && +r[3] && (nz(r[1]) === q || (q.length >= 3 && (nz(r[1]).indexOf(q) === 0 || q.indexOf(nz(r[1])) === 0)))) : [];
        const hEq = h0.filter(r => nz(r[1]) === q), hs = hEq.length ? hEq : h0;
        if (hs.length > 1) { const far = hs.filter((h, i) => hs.findIndex(g => TR.hav([+g[2], +g[3]], [+h[2], +h[3]]) < 2000) === i);
          if (far.length > 1) return { ok: false, why: 'need', need: ['station'], ask: { t: `'${a.station || stw}' 이름의 곳이 여러 곳이에요. ${far.slice(0, 4).map(h => h[1]).join(' · ')} 중 어디인가요?`, why: '이걸 여쭤보는 이유: 위치가 달라 근처 집이 달라져요' } }; }
        const h = hs[0];
        if (h) { const xy = [+h[2], +h[3]], ids = rgSid ? [rgSid].concat(METRO.filter(x => x !== rgSid)) : METRO.concat(['s01', 's02']);
          for (const s0 of ids) { const X = await aux(s0 + '_xy'); const pts = X && X.xy ? Object.values(X.xy) : []; if (pts.some(p => Array.isArray(p) && TR.hav(p, xy) <= NEAR_GU_R)) { stn = { n: h[1], xy, sid: s0, place: { u: '대학', h: '병원' }[h[0]] || '장소', srcT: (PL.src || {})[h[0]] || '' }; break; } }
          if (stn) { const i = miss.findIndex(x => /역 위치를 찾지 못해/.test(x)); if (i >= 0) miss.splice(i, 1); assume.push(`${stn.n} 위치는 공개 ${stn.place} 좌표(${(PL.src || {})[h[0]] || '공공데이터'})로 잡고, 거기서 직선 거리로 쟀어요`); } } } }
      if (!stn && !rg) return { ok: false, why: 'need', need: ['region'], ask: { t: `'${a.station || a.region}'을(를) 지역이나 지하철역 이름으로 찾지 못했어요. 구 이름이나 가까운 지하철역 이름(예: 강남역)을 알려 주세요.`, why: '이걸 여쭤보는 이유: 지역이나 역 위치가 있어야 실제 계약된 건물을 찾을 수 있어요' } };
      if (!stn) miss.push(`'${stw}' 역 위치를 찾지 못해 ${rg.name} 전체에서 찾았어요`);
    }
    if (!stn && !rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(구)이나 어느 역 근처에서 찾을까요?', why: '이걸 여쭤보는 이유: 지역마다 실제 계약된 건물과 월세가 달라서 후보가 달라져요' } };
    const sid = stn ? stn.sid : rgSid;
    const XYd = await aux(sid + '_xy'), XY = (XYd && XYd.xy) || {}, D = dongIdx(XY);
    const P0 = await aux('poi/' + sid), stList = ((P0 && P0.st) || []).filter(x => x && isFinite(x[1]));

    /* ② 통근(선택) — 예산 찾기와 같은 어림 */
    let net = null, F = null, tgtName = '', cmax = 0;
    if (a.commute_to) {
      cmax = +a.commute_max || 0;
      if (!cmax) return { ok: false, why: 'need', need: ['commute_max'], ask: { t: `${a.commute_to}까지 대중교통으로 최대 몇 분 거리를 원하세요?`, why: '이걸 여쭤보는 이유: 시간 상한이 있어야 후보를 추릴 수 있어요' } };
      const docs = (await Promise.all((METRO.indexOf(sid) >= 0 ? METRO : [sid]).map(s => aux('poi/' + s)))).filter(Boolean);
      const want = stNm(a.commute_to);
      if (docs.length) { net = TR.build(docs); let f = TR.find(net, want); if (!f.length && PLACE[want]) f = TR.find(net, PLACE[want]); if (f.length) { tgtName = f[0].n + '역'; F = TR.from(net, [f[0].i]); } }
      if (!F) return { ok: false, why: 'need', need: ['commute_to'], ask: { t: `'${a.commute_to}'은(는) 지하철역 이름으로 찾지 못했어요. 가까운 지하철역 이름(예: 여의도역)을 알려 주세요.`, why: '이걸 여쭤보는 이유: 집예보는 지하철역 위치로 통근 시간을 어림해서, 역 이름이 있어야 계산해요' } };
      assume.push('통근 시간은 지하철+도보만 어림한 추정이에요 — ' + TR.METHOD);
    }

    /* ③ 찾을 구 */
    const RI = await nr('rent', 'index'), kOf = c => +((((RI || {}).sgg || {})[c] || {}).k || {})[K.k] || 0;
    let codes;
    if (stn) {
      const near = {}; for (const dk of Object.keys(D)) { const c = dk.split('|')[0], m = TR.hav(D[dk].c, stn.xy); if (m <= NEAR_GU_R && (near[c] == null || m < near[c])) near[c] = m; }
      codes = Object.keys(near).sort((x, y) => near[x] - near[y]);
      /* 대학·병원 기준일 때 그곳이 있는 구·동을 이름에(3회차 x02 — '서울대학교병원 근처'만 쓰고 종로구를 밝히지 않아 범위를 알기 어렵던 것): 좌표에서 가장 가까운 동 가운데 */
      if (stn.place && !stn.at) { let bk = '', bm = Infinity; for (const dk of Object.keys(D)) { const m = TR.hav(D[dk].c, stn.xy); if (m < bm) { bm = m; bk = dk; } }
        if (bk && bm <= NEAR_GU_R) { const [g0, d0] = bk.split('|'); stn.at = `${sgn(g0)} ${d0}`.trim(); } }
      if (rg && rg.kind === 'sgg') { const both = codes.filter(c => rg.codes.indexOf(c) >= 0); if (!both.length && a.region) return { ok: false, why: 'need', need: ['region'], ask: { t: `${stn.n}은(는) ${rg.name}에 있지 않아요. ${stn.n} 근처와 ${rg.name} 중 어디에서 찾을까요?`, why: '이걸 여쭤보는 이유: 말씀하신 역과 지역이 맞지 않아, 임의로 한쪽을 고르지 않으려고요' } }; codes = both.length ? both : rg.codes.slice(); }
      if (!codes.length) codes = rg && rg.kind === 'sgg' ? rg.codes.slice() : [];
    } else codes = rg.kind === 'sgg' ? rg.codes.slice() : Object.keys(ix.sgg || {}).filter(c => ix.sgg[c].sido === rg.name);
    let skipped = [];
    if (codes.length > 1) {
      let score = c => kOf(c);
      if (F) { const ok = {}; for (const dk of Object.keys(D)) { const c = dk.split('|')[0], cm = TR.commuteAt(net, F, D[dk].c, { range: APPROX_R }); if (cm && cm.min <= cmax + 5) ok[c] = (ok[c] || 0) + 1; } score = c => (ok[c] || 0) * 1e6 + kOf(c); codes = codes.filter(c => ok[c]); }
      codes = codes.sort((x, y) => score(y) - score(x));   // 계약이 많은 구부터(개수로 자르지 않음 — 독립 QA 12/25 08시: 빌라·오피스텔·단독/다가구·월세 경로의 5개 구 절단)
    }
    if (!codes.length) return { ok: false, why: 'nomatch', value: { head: `${stn ? stn.n + ' 근처' : rg.name}에서 찾을 구를 정하지 못했어요`, next: '구 이름이나 다른 역 이름으로 다시 찾아 보세요.' } };
    const LRn = E.loadNR ? await loadRentAll(E, codes, +a.wait_ms || 15000, K.f) : { docs: {}, pending: [] };
    const docs = codes.filter(c => LRn.pending.indexOf(c) < 0).map(c => ({ g: c, doc: LRn.docs[c] || null }));
    if (LRn.pending.length) miss.push(`${K.t} 전월세 자료가 많아 ${docs.length}개 구로 먼저 보여 드려요 — 아직 불러오는 구: ${LRn.pending.slice(0, 6).map(sgn).join('·')}${LRn.pending.length > 6 ? ` 등 ${LRn.pending.length}곳` : ''}(뒤에서 계속 불러와요 — 다시 물으시면 모두 넣어 보여 드려요)`);
    const bad = docs.filter(x => !x.doc || !Array.isArray(x.doc.units)).map(x => sgn(x.g));
    if (bad.length === docs.length) return { ok: false, why: 'nodata', value: { head: `${bad.join('·')} ${K.t} 전월세 실거래 자료를 받지 못했어요`, next: '잠시 뒤 다시 찾거나 다른 종류(아파트·빌라·오피스텔)로 찾아 보세요.' } };
    if (bad.length) skipped = skipped.concat(bad);

    /* ④ 건물별 실제 계약 */
    const aMin = +a.area_min > 0 ? +a.area_min : a.area && !(+a.area_max > 0) ? a.area * 0.9 : 0, aMax = +a.area_max > 0 ? +a.area_max : a.area ? a.area * 1.1 : 0;   // 'N㎡ 이하·이상'(area_max·area_min)
    const rows = [], nearMiss = []; let farN = 0, noXy = 0, to = '';
    const place = (r, xy, approx) => {
      if (!xy) { noXy++; return false; }
      r.xy = xy; r.approx = approx;
      if (stn) { const m = TR.hav(xy, stn.xy); if (m > (approx ? APPROX_R : WALK_R)) { farN++; return false; } r.dist = m; r.walk = TR.walkMin(m); r.stn = stn.n; }
      if (F) { const cm = TR.commuteAt(net, F, xy, { range: approx ? APPROX_R : 1000 }); if (!cm || cm.min > cmax) { farN++; return false; } r.cm = cm; }
      return true;
    };
    for (const { g, doc } of docs) {
      if (!doc || !Array.isArray(doc.units)) continue;
      const dTo = String(doc.to || ''), from12 = +(ymAdd(dTo, -11) + '01'); if (dTo > to) to = dTo;
      for (const u of doc.units) {
        if (!Array.isArray(u)) continue;
        let r = null;
        if (kind === 'house') {   // 동·평형 단위 3개월 중간값(계약 목록 없음)
          const m0 = String(doc.m0 || ''), ar = +u[7] || 0;
          if ((aMin && ar < aMin) || (aMax && ar > aMax)) continue;
          const J = lastIn(u[4], m0, dTo, 3), WD = lastIn(u[5], m0, dTo, 3), WR = lastIn(u[6], m0, dTo, 3);
          const dep = deal === 'wolse' ? (WD ? WD.v : 0) : (J ? J.v : 0), rent = deal === 'wolse' ? (WR ? WR.v : 0) : 0;
          if (!dep && !rent) continue;
          const n = deal === 'wolse' ? +u[3] || 0 : +u[2] || 0;
          r = { g, gu: sgn(g), dong: u[0], name: `${u[0]} 단독·다가구`, band: u[1], jibun: '', area: Math.round(ar * 10) / 10, dep, rent, n, nAll: n, at: (WR || J || {}).ym || dTo, by: 0, dongLvl: 1 };
          const okC = (deal === 'wolse' ? (!rmax || rent <= rmax) && rent > 0 : true) && (!dmax || dep <= dmax) && (!dmin || dep >= dmin);
          if (!okC) { if (deal === 'wolse' && rmax && rent <= rmax * 1.2) nearMiss.push(r); continue; }
          if (!place(r, D[g + '|' + u[0]] ? D[g + '|' + u[0]].c : null, true)) continue;
          if (!dongF || (root.JDJ_TLIST || req('./trade-list.js')).dongIs(r.dong, dongF)) rows.push(r); continue;
        }
        const cs = (Array.isArray(u[10]) ? u[10] : []).filter(c => Array.isArray(c) && +c[0] >= from12 && +c[3] >= 0 && c[5] !== 1 && (deal === 'wolse' ? +c[4] > 0 : !(+c[4] > 0)) && (!aMin || (+c[1] >= aMin && +c[1] <= aMax)));
        if (!cs.length) continue;
        const m = cs.filter(c => (!rmax || +c[4] <= rmax) && (!dmax || +c[3] <= dmax) && (!dmin || +c[3] >= dmin) && (deal !== 'wolse' || dmax || +c[3] <= +c[4] * 240));   // 보증금을 말하지 않은 월세는 반전세(준전세: 보증금이 월세의 240배 초과) 빼고
        const ex = u[11] && typeof u[11] === 'object' ? u[11] : {};
        const use = m.length ? m : cs, deps = use.map(c => +c[3]).sort((x, y) => x - y), rents = use.map(c => +c[4]).sort((x, y) => x - y);
        r = { g, gu: sgn(g), dong: u[0], name: u[1] || u[3] || '', band: u[2], jibun: u[3] || '', area: Math.round(med0(use.map(c => +c[1] * 10)) ) / 10, dep: med0(deps), rent: med0(rents), dlo: deps[0], dhi: deps[deps.length - 1], rlo: rents[0], rhi: rents[rents.length - 1], n: m.length, nAll: cs.length, at: String(Math.max(...use.map(c => +c[0]))), by: +ex.by || 0 };
        if (!m.length) { if ((deal === 'wolse' && rmax && r.rent <= rmax * 1.2) || (dmax && r.dep <= dmax * 1.15)) nearMiss.push(r); continue; }
        const key = g + '|' + u[0] + '|' + (u[3] || '');
        const xy = kind === 'apt' && XY[key] ? XY[key] : Array.isArray(ex.xy) ? ex.xy : null;
        if (!place(r, xy || proxyXY(D, g, u[0], u[3]), !xy)) continue;
        if (!dongF || (root.JDJ_TLIST || req('./trade-list.js')).dongIs(r.dong, dongF)) rows.push(r);
      }
    }
    /* 건물당 한 평형(조건 맞는 계약이 가장 많은 것) */
    const best = new Map();
    for (const r of rows) { const k = [r.g, r.dong, r.jibun, r.name].join('|'), o = best.get(k); if (!o || r.n > o.n || (r.n === o.n && r.area > o.area)) best.set(k, r); }
    const list = [...best.values()], TH = kind === 'house' ? 6 : 2;
    list.forEach(r => { r.thin = r.n < TH; r.pu = (deal === 'wolse' ? r.rent + r.dep * 0.05 / 12 : r.dep) / Math.max(10, r.area || 0); });   // 월세는 보증금을 연 5%로 월 환산해 더한 ㎡당 값(순위용 — 화면에 숫자로 내지 않음)
    /* 가까운 역(조건 없을 때도 후보마다) */
    const nearSt = xy => { let b = null; for (const s of stList) { const m = TR.hav(xy, [s[1], s[2]]); if (!b || m < b.m) b = { n: stNm(s[0]) + '역', m }; } return b && b.m <= APPROX_R ? b : null; };

    /* ⑤ 정렬 */
    const loc = !!(stn || F);
    const span = f => { const v = list.map(f).filter(x => isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : [0, 0]; };
    const nz = (v, r, inv) => r[1] > r[0] ? (inv ? (r[1] - v) : (v - r[0])) / (r[1] - r[0]) : 1;
    const locV = r => stn ? r.dist : r.cm ? r.cm.min : 0;
    const rN = span(r => Math.min(12, r.n)), rV = span(r => r.pu), rL = span(locV), w = loc ? [0.35, 0.35, 0.3] : [0.5, 0.5, 0];
    list.forEach(r => { r.sc = Math.round(100 * (w[0] * nz(Math.min(12, r.n), rN) + w[1] * nz(r.pu, rV, 1) + (loc ? w[2] * nz(locV(r), rL, 1) : 0)) - (r.thin ? 30 : 0)); });
    const sort = a.sort === 'commute' || a.sort === 'near' ? (loc ? 'near' : 'best') : (a.sort || 'best');
    const SORTS = {
      best: (x, y) => (x.thin - y.thin) || (y.sc - x.sc) || (y.n - x.n),
      area: (x, y) => (x.thin - y.thin) || (y.area - x.area) || (x.rent - y.rent),
      cheap: (x, y) => (x.thin - y.thin) || (deal === 'wolse' ? (x.rent - y.rent) || (x.dep - y.dep) : (x.dep - y.dep)),
      near: (x, y) => (x.thin - y.thin) || (locV(x) - locV(y)),
      trades: (x, y) => (y.n - x.n) || (y.sc - x.sc),
      price: (x, y) => (x.thin - y.thin) || (deal === 'wolse' ? y.rent - x.rent : y.dep - x.dep) };
    list.sort(SORTS[sort] || SORTS.best);
    /* 시·도 전체(여러 구)면 앞 3곳은 되도록 다른 구에서 */
    if (sort === 'best' && !stn && codes.length > 1) { const head = [], rest = []; for (const r of list) { if (head.length < 3 && !r.thin && !head.some(h => h.g === r.g)) head.push(r); else rest.push(r); } list.splice(0, list.length, ...head.concat(rest).sort((x, y) => (head.indexOf(x) >= 0 ? 0 : 1) - (head.indexOf(y) >= 0 ? 0 : 1))); }
    const ALL = String(a.n) === 'all' || +a.n >= 30, N = ALL ? Math.min(30, list.length) : Math.max(1, Math.min(10, +a.n || 3)), top = list.slice(0, N);
    top.forEach(r => { if (!r.stn && !r.cm && r.xy) { const b = nearSt(r.xy); if (b) { r.stn = b.n; r.dist = b.m; r.walk = TR.walkMin(b.m); } } });

    /* ⑥ 문구 */
    const dealKo = deal === 'wolse' ? '월세' : '전세';
    const where = stn ? `${stn.n}${stn.at ? `(${stn.at} 쪽)` : ''} 근처(직선 약 1.2km 안)` : rg.name + (dongF ? ' ' + String(dongF).split(',').join('·') : '');
    const lim = deal === 'wolse' ? [dmax ? `보증금 ${won(dmax)} 이하` : '보증금 제한 없음', rmax ? `월세 ${num(rmax)}만 원 이하` : ''].filter(Boolean).join(' · ') : `${dmin ? won(dmin) + '~' : ''}${dmax ? won(dmax) + ' 이하' : ''}`.replace(/~$/, ' 이상');
    const cond = `${where} ${K.t} ${dealKo} ${lim}${a.area ? ` · 전용 ${a.area}㎡ 안팎` : ''}${F ? ` · ${tgtName}까지 대중교통 ${cmax}분 이내(추정)` : ''}`;
    const SORT_KO = { best: `추천 순(${loc ? '역 거리·' : ''}실제 계약 수·3.3㎡당 ${deal === 'wolse' ? '월세' : '보증금'} 함께)`, area: '넓은 면적 순', cheap: `${dealKo === '월세' ? '월세' : '전세금'} 낮은 순`, near: stn ? (stn.place ? `${stn.n}${stn.at ? `(${stn.at} 쪽)` : ''} 가까운 순` : '역 가까운 순') : '통근 짧은 순', trades: '실제 계약 많은 순', price: '금액 높은 순' };
    const price = r => deal === 'wolse' ? `보증금 ${won(r.dep)} · 월세 ${num(r.rent)}만 원` : `전세 ${won(r.dep)}`;
    const locTxt = r => r.cm ? ` · ${r.cm.board}(${r.cm.line}) 도보 ${r.cm.walk}분${r.approx ? '(어림)' : ''} → ${tgtName} 약 ${r.cm.min}분(추정 ${r.cm.lo}~${r.cm.hi}분${r.cm.xfers ? `, 환승 ${r.cm.xfers}번` : ', 환승 없음'})` : r.stn ? ` · ${r.stn} 도보 약 ${r.walk}분${r.approx ? '(어림)' : ''}` : '';
    const basisTxt = r => r.dongLvl ? `${ymKo(r.at)}까지 동 3개월 중간값, 3년 ${dealKo} ${r.n}건` : `최근 12개월 조건에 맞는 실제 계약 ${r.n}건 중간값${r.n >= 2 && (r.dlo !== r.dhi || r.rlo !== r.rhi) ? (deal === 'wolse' ? ` · 보증금 ${won(r.dlo)}~${won(r.dhi)} · 월세 ${num(r.rlo)}~${num(r.rhi)}만 원` : ` · ${won(r.dlo)}~${won(r.dhi)}`) : ''}`;
    const rowTxt = (r, i) => `${i + 1}. ${r.gu} ${r.dong}${r.dongLvl ? '' : ' ' + r.name}${r.by ? `(${r.by}년 준공)` : ''} · 전용 ${r.area}㎡ — ${price(r)} (${basisTxt(r)}${r.thin ? ' · 계약 적어 참고용' : ''})${locTxt(r)}`;
    /* '이런 경우에 적합' — 후보끼리 비교해 서로 다른 장점 하나씩 */
    const FITS = [
      ['rent', r => deal === 'wolse' ? r.rent : r.dep, 'min', () => deal === 'wolse' ? '월세(고정비)를 가장 아끼고 싶을 때' : '전세금을 가장 아끼고 싶을 때'],
      ['near', r => r.cm ? r.cm.min : r.stn ? r.dist : NaN, 'min', () => F ? '출퇴근 시간을 가장 줄이고 싶을 때' : '역에서 가까운 곳이 우선일 때(출퇴근·늦은 귀가가 잦을 때)'],
      ['area', r => r.area, 'max', () => '조금이라도 넓은 집이 필요할 때(짐이 많거나 재택근무를 할 때)'],
      ['n', r => r.n, 'max', () => '실제 계약이 가장 활발해 빈 호실을 찾기 쉬울 때(빨리 구해야 할 때)'],
      ['dep', r => r.dep, 'min', () => '목돈(보증금)이 적을 때'],
      ['by', r => r.by || NaN, 'max', r => `새 건물을 원할 때(${r.by}년 준공)`]];
    const used = new Set(), fit = [];
    top.slice(0, 3).forEach((r, i) => {
      const best1 = uniq => FITS.find(([k, f, dir]) => { if (used.has(k) || !isFinite(f(r))) return false; const vs = top.slice(0, 3).map(f).filter(isFinite); if (vs.length < 2 && top.length > 1) return false; const ex = dir === 'min' ? Math.min(...vs) : Math.max(...vs); return f(r) === ex && (!uniq || vs.filter(v => v === ex).length === 1); });
      const c = best1(true) || best1(false);
      const t = c ? (used.add(c[0]), c[3](r)) : '조건 안에서 가격·계약 수·위치가 고르게 무난할 때';
      r.fit = t; fit.push(`${i + 1}. ${r.dongLvl ? r.name : r.name} — 이런 경우에 적합: ${t}`);
    });
    const MGT = { offi: '오피스텔은 관리비가 월세와 따로 나오는 경우가 많으니', villa: '빌라도 공용 전기·청소비 같은 관리비가 따로 있을 수 있으니', house: '원룸도 관리비(인터넷·수도 등)를 따로 받는 경우가 있으니', apt: '아파트는 관리비가 따로 나오니' };
    const tips = [
      `실제 계약된 가격이에요: 광고에 올라온 매물 가격이 아니라 국토교통부에 신고된 ${deal === 'wolse' ? '보증금·월세' : '전세금'} 실제 계약이라 광고보다 현실적인 기준이에요. 지금 빈 방이 있는지는 중개사무소에 확인해야 해요.`,
      `관리비: 실거래 신고에는 관리비가 없어요. ${MGT[kind]} 계약 전 월 관리비와 포함 항목(인터넷·수도·난방)을 꼭 확인하세요.`,
      `계약 체크: 등기부등본으로 집주인 이름과 근저당(집을 담보로 빌린 돈)을 확인하고, 이사 당일 전입신고·확정일자를 받고, 보증금 반환보증에 가입할 수 있는 집인지 확인하세요.${kind === 'house' || kind === 'villa' ? ' 다가구·빌라는 먼저 들어온 세입자 보증금(선순위 보증금)도 확인하세요.' : ''}` ];
    /* 비슷한 다른 종류(대표 12/16 21:33 — 오피스텔·빌라 구분을 모르는 분께 '빌라도 찾아드릴까요?'): 그 종류 자료가 찾은 구에 실제로 있을 때만 */
    const sibs = RI ? SIB[kind].filter(s => codes.some(c => +((((RI.sgg || {})[c] || {}).k || {})[KIND[s].k] || 0) > 0)) : [];
    const placeQ = stn ? stn.n + ' 근처' : (rg.short || rg.name), limQ = deal === 'wolse' ? `${dmax ? `보증금 ${won(dmax)} 이하 ` : ''}월세 ${rmax ? num(rmax) + '만 원 이하' : ''}`.trim() : `전세 ${dmax ? won(dmax) + ' 이하' : ''}`.trim();
    const sibQ = sibs.map(s => [`~${placeQ} ${limQ} ${KIND[s].b}도 같은 조건으로 찾아 줘`, `${KIND[s].b}도 찾기`]);
    const swapQ = deal === 'wolse' ? [`~${placeQ} ${K.b} 전세로도 찾아 주고, 월세를 보증금으로 바꾸면 얼마인지 알려 줘`, '전세로 찾기(전환 안내)'] : [`~${placeQ} ${K.b} 월세로도 찾아 줘`, '월세로 찾기'];
    const sibTxt = sibs.length ? `같은 조건의 ${KIND[sibs[0]].b}도 함께 찾아 드릴게요` : '더 좁혀 찾아 드릴게요';
    const ask = deal === 'wolse' ? (!dmax ? `보증금은 최대 얼마까지 가능하고 월세 ${rmax ? num(rmax) + '만 원' : ''}은 관리비까지 포함한 금액인지 알려 주시면, ${sibTxt}.` : `월세 ${rmax ? num(rmax) + '만 원' : ''}은 관리비까지 포함한 금액인지 알려 주시면, ${sibTxt}.`).replace('월세 은', '월세는') : `전세 대출을 받으실 계획인지 알려 주시면, ${sibTxt}.`;
    const kindNote = [KIND_NOTE[kind]].concat(sibs.length ? [KIND_NOTE[sibs[0]]] : []);

    if (farN && stn) miss.push(`${stn.n}에서 직선 1.2km(어림 위치는 1.5km)보다 먼 ${farN}곳은 뺐어요`);
    if (farN && F) miss.push(`${tgtName}까지 ${cmax}분을 넘거나 역이 먼 ${farN}곳은 뺐어요`);
    if (noXy && (stn || F)) miss.push(`위치를 알 수 없는 ${noXy}곳은 뺐어요`);
    if (skipped.length) miss.push(`자료를 불러오지 못한 구: ${skipped.slice(0, 6).join('·')}${skipped.length > 6 ? ` 등 ${skipped.length}곳` : ''} — 다시 물으시면 다시 불러와요`);
    if (kind !== 'apt') miss.push(kind === 'house' ? '단독·다가구는 건물별이 아니라 동·면적대별 3개월 중간값이에요(건물 이름이 공개되지 않아요)' : '역 거리·통근은 같은 동 가까운 지번 아파트 위치(없으면 동 가운데)로 어림했어요(오피스텔·빌라 건물 좌표는 아직 공개 전) — 실제 도보 시간은 지도에서 확인하세요');
    miss.push('광고 매물이 아니라 실제 계약(국토교통부 전월세 실거래) 기준이에요. 갱신 계약은 5% 상한이 있어 뺐어요');
    const asOf = `${ymKo(to)}까지 국토교통부 ${K.t.replace(/\(.*\)/, '')} 전월세 실거래(집예보 집계)`;
    const src = [{ t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }].concat(stn || F || top.some(r => r.stn) ? [{ t: '역 위치: 서울시 역사마스터 정보 · 전국도시철도역사정보 표준데이터(행정안전부)', url: 'https://www.data.go.kr/data/15013205/standard.do' }] : []);
    if (stn && stn.place) src.push({ t: `${stn.n} 위치: 공개 ${stn.place} 좌표(${stn.srcT || '공공데이터'})`, url: '' });   // 대학·병원 기준(x02) — 역 출처만 적히던 것

    if (!top.length) {
      nearMiss.sort((x, y) => (x.rent - y.rent) || (x.dep - y.dep));
      const nm = nearMiss.slice(0, 3).map((r, i) => rowTxt(r, i));
      const up = deal === 'wolse' && rmax ? nearMiss.filter(r => r.rent <= rmax * 1.2).length : 0;
      return { ok: false, why: 'nomatch', value: { head: `${cond} — ${LRn.pending.length ? `먼저 불러온 구에서는 조건에 맞는 실제 계약이 아직 없어요(나머지 ${LRn.pending.length}개 구는 불러오는 중)` : '조건에 모두 맞는 실제 계약을 찾지 못했어요'}`, near: nm, notes: miss, kindNote, pending_n: LRn.pending.length || undefined,
        next: `${up ? `월세 상한을 ${num(Math.round(rmax * 1.2))}만 원으로 올리면 ${up}곳이 있어요. ` : ''}조건을 조금 풀거나(월세·보증금 상한, 역 거리) 다른 종류(${sibs.map(s => KIND[s].b).join('·') || '다른 종류'})로 찾아 보세요. 있는 자료로 거른 결과이고 빈 방이 없다는 뜻은 아니에요.` },
        basis: [cond], asOf, assume, src, quick: sibQ.concat([swapQ]).slice(0, 5) };
    }
    const tblHead = ['건물', '전용', deal === 'wolse' ? '보증금 / 월세' : '전세', '12개월 계약'].concat(F ? ['통근(추정)'] : top.some(r => r.stn) ? [stn && stn.place ? `${stn.n}까지` : '가까운 역'] : []);
    return { ok: true,
      value: { head: `${cond} — 실제 계약된 곳 ${list.length}곳 중 ${top.length}곳`, ...(stn && stn.place ? { place: { name: stn.n, at: stn.at || '', radius_m: WALK_R, use: `답 첫 문장에 기준 위치를 '${stn.n}${stn.at ? `(${stn.at} 쪽)` : ''}에서 직선 약 1.2km 안'처럼 구·동까지 밝히세요` } } : {}), rows: top.map(rowTxt), fit, tips, ask, kindNote, also: sibs.map(s => KIND[s].b),
        items: top.map(r => ({ code: r.g || undefined, gu: r.gu, dong: r.dong, name: r.name, no_name: !r.name || /^(산\s*)?\d+(-\d+)?$/.test(String(r.name)) || undefined, kind: K.t, area: r.area, dep: r.dep, price: r.dep, rent: r.rent, n12: r.n, trades6: r.n, by: r.by, station: r.cm ? r.cm.board : r.stn || '', walk: r.cm ? r.cm.walk : r.walk || 0, approx: !!r.approx, commute: r.cm ? r.cm.min : 0, thin: !!r.thin })),
        total: list.length, notes: miss, sort, pending_n: LRn.pending.length || undefined },
      basis: [cond + ` · ${SORT_KO[sort] || SORT_KO.best}`], asOf, assume, src, links: [],
      tbl: { cap: `${SORT_KO[sort] || SORT_KO.best} ${top.length}곳 · 전체 ${list.length}곳 · 실제 계약 기준(광고 아님)${sort !== 'trades' && top.some(r => r.thin) && top.some(r => !r.thin) ? ' · 계약이 적은(참고용) 곳은 뒤에 따로 같은 순서로' : ''}`, head: tblHead,
        /* 대표 12/17 13:07 '추천한 부동산을 누르면 그 부동산 개요로 바로' — 단지·건물 이름에 상세 화면 주소 */
        hrefs: top.map(r => { const en = encodeURIComponent;
          if (r.dongLvl) return `jeonse/?k=d&g=${r.g}&d=${en(r.dong)}&from=asst`;
          if (kind === 'apt') return aptHref({ code: r.g, dong: r.dong, jibun: r.jibun, apt: r.name }, r.band, deal);
          if (!r.jibun) return '';
          /* 오피스텔·빌라: 같은 전월세 실거래 파일로 그리는 전월세 시세 화면의 그 건물(jeonse/ 는 동|지번|이름 열쇠로 바로 펼침 — 매매 기록이 없는 건물도 열림) */
          return `jeonse/?k=${K.k}&g=${r.g}&d=${en([r.dong, r.jibun, r.name].join('|'))}&from=asst`; }),
        rows: top.map(r => [r.dongLvl ? r.name : `${r.dong} ${r.name}`, `${r.area}㎡`, deal === 'wolse' ? `${won(r.dep)} / ${num(r.rent)}만` : won(r.dep), r.dongLvl ? `3년 ${r.n}건` : `${r.n}건`].concat(F ? [r.cm ? `약 ${r.cm.min}분` : '-'] : tblHead.length > 4 ? [r.stn ? `${r.stn} ${r.walk}분${r.approx ? '(어림)' : ''}` : '-'] : [])) },
      quick: [].concat(!ALL && list.length > N ? [[`~${cond}, 전체 ${list.length}곳 보여 줘`, `전체 ${list.length}곳 보기`]] : [], sibQ.slice(0, 2),
        sort !== 'area' ? [['~같은 조건에서 넓은 면적 순으로 보여 줘', '넓은 면적순']] : [],
        sort !== 'cheap' ? [[`~같은 조건에서 ${deal === 'wolse' ? '월세' : '전세금'} 낮은 순으로 보여 줘`, `${deal === 'wolse' ? '월세' : '전세금'} 낮은 순`]] : [],
        loc && sort !== 'near' ? [[`~같은 조건에서 ${stn ? '역 가까운' : '통근 짧은'} 순으로 보여 줘`, stn ? '역 가까운 순' : '통근 짧은 순']] : [], [swapQ], sibQ.slice(2)).slice(0, 7),
      total: list.length, sortKo: SORT_KO[sort] || SORT_KO.best };
  }

  /** 장소·역 이름 → 근처 동 목록(빌라·오피스텔·단독 매매처럼 단지 좌표 없이 동 단위로 찾는 도구용 — 6회차 x04 '시립대 근처 오피스텔 1억 이하'):
      { name, xy, sid, dongs:[{code, dong, d}] } (직선 r 안 동 가운데, 가까운 순) | null */
  async function nearDongs(station, E, r) {
    const aux = async p => { try { return E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } }, TR = root.JDJ_TRANSIT || req('./asst-transit.js'), q0 = stNm(station || ''); if (!q0 || !TR) return null;
    const names = [q0].concat(PLACE[q0] && PLACE[q0] !== q0 ? [PLACE[q0]] : []); let xy = null, name = '', sid = '';
    for (const s0 of METRO.concat(['s01', 's02'])) { const P = await aux('poi/' + s0); const hit = ((P && P.st) || []).find(x => x && names.indexOf(stNm(x[0])) >= 0 && isFinite(x[1])); if (hit) { xy = [hit[1], hit[2]]; name = stNm(hit[0]) + '역'; sid = s0; break; } }
    if (!xy) { const PL = await aux('places/near'); if (PL && Array.isArray(PL.rows)) {
      const nz = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').replace(/역$/, '').replace(/대학교병원/g, '대병원').replace(/대학병원/g, '대병원').replace(/대학교/g, '대').replace(/대학(?!원)/g, '대');
      const q = nz(station), hs = q.length >= 2 ? PL.rows.filter(x => Array.isArray(x) && x[0] !== 's' && +x[2] && +x[3] && (nz(x[1]) === q || (q.length >= 3 && (nz(x[1]).indexOf(q) === 0 || q.indexOf(nz(x[1])) === 0)))) : [];
      const hq = hs.filter(x => nz(x[1]) === q), h = (hq.length ? hq : hs)[0]; if (h) { xy = [+h[2], +h[3]]; name = h[1];
        for (const s0 of METRO.concat(['s01', 's02'])) { const X = await aux(s0 + '_xy'); const pts = X && X.xy ? Object.values(X.xy) : []; if (pts.some(p => Array.isArray(p) && TR.hav(p, xy) <= NEAR_GU_R)) { sid = s0; break; } } } } }
    if (!xy || !sid) return null;
    const X = await aux(sid + '_xy'), D = dongIdx((X && X.xy) || {}), R = r || APPROX_R;
    const dongs = Object.keys(D).map(k => ({ code: k.split('|')[0], dong: k.split('|')[1], d: TR.hav(D[k].c, xy) })).filter(x => x.d <= R).sort((x, y) => x.d - y.d);
    return { name, xy, sid, dongs };
  }
  const API = { run, dongScope, DEAL, METRO, lastIn, jeonOf, loadRentAll, normArgs, stationWord, KIND, KIND_NOTE, SIB, nearDongs };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_BSEARCH = API;
})(typeof window !== 'undefined' ? window : globalThis);
