/* 내 비서 도구 — 땅 사서 집 짓기(전원주택·단독주택) 총비용 어림(대표 12/25 20:04 '가평에 전원주택 지을려면 얼마정도 필요해?' — 73초 걸리고 금액이 하나도 없던 것)
   한 번 부르면 한 번에: ① 땅값 = 그 시·군·구 토지 실거래 지목별 ㎡당 가운데 값(국토교통부, 지분 거래 제외 — volume-core 토지 query 그대로)
                      ② 건축비 = 3.3㎡당 단가 '가정치' 3단계(집예보 자료 아님 — 참고 기준: 국토교통부 기본형건축비 고시, 공동주택 기준)
                      ③ 부대비용 = 토목·진입로·전기·상하수도·정화조(가정 범위) · 설계·감리·인허가(건축비의 %) · 농지·산지 전용부담금(전·답·임야면 상한으로 어림)
                      ④ 세금 = 땅 취득세(대지 4.6%·농지 3.4%) · 건물 신축 취득세(원시취득 2.8% + 농어촌특별세 0.2% + 지방교육세 0.16% = 3.16%)
   땅 평수·집 평수를 말하지 않으면 예시(땅 200평 + 집 30평)로 계산하고 예시라고 밝힘 — 바꿔서 다시 계산하는 단추를 줌.
   금액: 인자·결과 만 원. 브라우저 window.JDJ_XBUILD · node require(시험: node tools/build-cost-test.js) */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const PY = 3.305785;
  const won = m => { m = Math.round(+m || 0); const s = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : s + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const r100 = m => Math.round(m / 100) * 100;   // 어림 금액은 100만 원 단위
  /* 건축비 가정(3.3㎡당 만 원) — 집예보 자료가 아니라 가정치. 참고 기준: 국토교통부 「분양가상한제 적용주택의 기본형건축비」 2026.9 고시 ㎡당 232만 8천 원(3.3㎡당 약 770만 원, 공동주택 기준) */
  const BUILD = [
    { k: 'lo', name: '실속형(경량 목조·기본 마감)', py: 650 },
    { k: 'mid', name: '보통(기본형건축비 수준)', py: 770 },
    { k: 'hi', name: '고급(철근콘크리트·고급 마감)', py: 1100 }
  ];
  const REF = { t: '국토교통부 기본형건축비 고시(2026.9, 3.3㎡당 약 770만 원 — 고시 원문은 1㎡ 기준 232만 8천 원 · 공동주택 기준)', url: 'https://www.molit.go.kr/USR/I0204/m_45/dtl.jsp?idx=18962' };
  const CIVIL = [2000, 5000];        // 토목·옹벽·진입로·전기·상하수도·정화조(가정 범위, 만 원) — 땅 모양·도로 거리에 따라 크게 다름
  const DESIGN = [0.05, 0.08];       // 설계·감리·인허가 대행(건축비 대비, 가정)
  const BLD_TAX = 0.0316;            // 신축(원시취득) 2.8% + 농특세 0.2% + 지방교육세 0.16%
  const LAND_TAX = { 대: 0.046, 전: 0.034, 답: 0.034, 과수원: 0.034, 임야: 0.046 };   // 땅 매매 취득세(지방교육세·농특세 포함) — 농지 3.4%, 그 밖 4.6%
  const FARM_CAP = 5;                // 농지보전부담금 ㎡당 상한 5만 원(개별공시지가 30%, 상한) — 공시지가를 모르면 상한으로 어림
  const JM = { 대: '대지(집 지을 수 있는 땅)', 전: '전(밭)', 답: '답(논)', 임야: '임야(산)' };

  async function landPrices(a, E) {
    const V = (E && E.VOL) || root.JDJ_VOL || req('./volume-core.js'); if (!V || !V.query) return null;
    let code = a.code || '';
    if (!code && a.region) { const G = E && E.G, ex = G && G.extract ? G.extract(a.region, { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null; code = ex && ex.region && ex.region.code ? ex.region.code : ''; }
    const q = jm => Promise.resolve(V.query({ kind: 'land', code: code || 'kr', region: a.region || '', jimok: jm })).catch(() => null);
    const r = await q('');
    if (!r || !r.ok || !r.value) return null;
    let ps = (r.value.prices || []).filter(p => p && p.med > 0 && p.n >= 3);
    /* 지목 목록은 거래가 많은 3개만 와서 집 지을 수 있는 대지(대)가 빠질 수 있음(12/26 운영 가평: 전·임야·답만 → 밭 값으로 계산) — 대지는 따로 한 번 더(같은 파일·캐시) */
    if (!ps.some(p => p.jimok === '대')) { const r2 = await q('대'); const d = r2 && r2.ok && r2.value ? (r2.value.prices || []).find(p => p && p.jimok === '대' && p.med > 0 && p.n >= 3) : null; if (d) ps = [d].concat(ps); }
    return { area: r.value.area || a.region || '', prices: ps, asOf: r.asOf || '', src: r.src || [] };
  }

  async function buildCost(a, E) {
    if (!a.region && !a.code && !(a.land_ppy > 0)) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 지역(시·군·구)에 지으실 건가요?', why: '이걸 여쭤보는 이유: 땅값이 지역마다 몇 배씩 달라서 총비용이 크게 바뀌어요' } };
    const ex = !(a.land_py > 0) || !(a.house_py > 0);
    const landPy = +a.land_py > 0 ? +a.land_py : 200, housePy = +a.house_py > 0 ? +a.house_py : 30;
    const L = a.land_ppy > 0 ? null : await landPrices(a, E);
    const order = ['대', '전', '답', '임야'];
    const pick = a.jimok && JM[a.jimok] ? a.jimok : '';
    let lands = [];
    if (a.land_ppy > 0) lands = [{ jimok: pick || '대', ppy: +a.land_ppy, n: 0, said: 1 }];
    else if (L) lands = order.map(j => { const p = L.prices.find(x => x.jimok === j); return p ? { jimok: j, ppy: Math.round(p.med * PY / 1e4), n: p.n } : null; }).filter(Boolean);
    if (!lands.length) return { ok: false, why: 'nodata', value: { area: (L && L.area) || a.region || '', msg: '이 지역은 지목별 땅값을 낼 만큼 토지 거래가 신고되지 않았어요. 땅값(3.3㎡당)을 알려 주시면 그 값으로 계산해요.' }, ask: { key: 'land_ppy', t: '사려는 땅의 3.3㎡(평)당 가격을 아세요?', why: '이걸 여쭤보는 이유: 이 지역 토지 거래가 적어 집예보가 땅값 가운데 값을 내지 못했어요' } };
    const main = (pick && lands.find(x => x.jimok === pick)) || lands.find(x => x.jimok === '대') || lands[0];
    const m2 = landPy * PY;
    const calc = (ld, b) => {
      const land = ld.ppy * landPy, build = b.py * housePy;
      const farm = ld.jimok === '대' ? [0, 0] : [0, Math.round(m2 * FARM_CAP)];
      const tax = Math.round(land * (LAND_TAX[ld.jimok] || 0.046) + build * BLD_TAX);
      const lo = land + build + CIVIL[0] + build * DESIGN[0] + farm[0] + tax, hi = land + build + CIVIL[1] + build * DESIGN[1] + farm[1] + tax;
      return { land, build, civil: CIVIL, design: [Math.round(build * DESIGN[0]), Math.round(build * DESIGN[1])], farm, tax, lo: r100(lo), hi: r100(hi) };
    };
    const rows = BUILD.map(b => Object.assign({ grade: b.name, py: b.py }, calc(main, b)));
    const mid = rows[1];
    const area = (L && L.area) || a.region || '';
    const head = `${area} ${JM[main.jimok] || main.jimok} ${landPy}평 + 집 ${housePy}평 짓기 — 총 ${won(rows[0].lo)}~${won(rows[2].hi)}(보통 ${won(mid.lo)}~${won(mid.hi)})`;
    const cv = {
      title: `집 짓기 총비용 어림 — ${area}`,
      inputs: [{ label: '땅', value: `${JM[main.jimok] || main.jimok} ${landPy}평(약 ${Math.round(m2).toLocaleString('ko-KR')}㎡)${ex && !(a.land_py > 0) ? ' · 예시' : ''}` }, { label: '집(연면적)', value: `${housePy}평(약 ${Math.round(housePy * PY)}㎡)${ex && !(a.house_py > 0) ? ' · 예시' : ''}` },
        { label: '땅값(3.3㎡당)', value: `${won(main.ppy)}${main.said ? '(말씀하신 값)' : ` — 최근 3년 실거래 가운데 값 ${main.n}건`}` }],
      result: { label: '총비용(보통 기준)', value: `${won(mid.lo)}~${won(mid.hi)}` },
      rows: [{ label: '땅값', value: won(mid.land) }, { label: '건축비(보통 3.3㎡당 770만 원 가정)', value: won(mid.build) },
        { label: '토목·진입로·전기·상하수도·정화조(가정)', value: `${won(CIVIL[0])}~${won(CIVIL[1])}` }, { label: '설계·감리·인허가(건축비의 5~8% 가정)', value: `${won(mid.design[0])}~${won(mid.design[1])}` },
        main.jimok === '대' ? null : { label: '농지·산지 전용부담금(상한으로 어림)', value: `0~${won(mid.farm[1])}` },
        { label: `취득세(땅 ${Math.round((LAND_TAX[main.jimok] || 0.046) * 1000) / 10}% + 신축 3.16%)`, value: won(mid.tax) }].filter(Boolean)
    };
    const tbl = { cap: '건축 수준별 총비용(땅값·부대비용 같음)', head: ['건축 수준', '3.3㎡당 건축비(가정)', '건축비', '총비용'], rows: rows.map(r => [r.grade, won(r.py), won(r.build), `${won(r.lo)}~${won(r.hi)}`]) };
    const other = lands.filter(x => x !== main).slice(0, 3).map(x => `${JM[x.jimok] || x.jimok}을 사면 땅값 3.3㎡당 ${won(x.ppy)}(${x.n}건) → 땅 ${landPy}평 ${won(x.ppy * landPy)}${x.jimok === '대' ? '' : ' — 집을 지으려면 전용 허가(개발행위·농지·산지 전용)와 부담금이 필요해요'}`);
    return { ok: true,
      value: { area, jimok: main.jimok, land_py: landPy, house_py: housePy, example: ex, land_ppy: main.ppy, land_n: main.n, total_lo: rows[0].lo, total_hi: rows[2].hi, mid_lo: mid.lo, mid_hi: mid.hi, rows: rows.map(r => ({ grade: r.grade, py: r.py, build: r.build, lo: r.lo, hi: r.hi })), lands, head, calcView: cv },
      tbl,
      basis: [head, `땅값: ${area} ${JM[main.jimok] || main.jimok} 최근 3년 일반 거래 가운데 값 3.3㎡당 ${won(main.ppy)}${main.said ? '(말씀하신 값)' : `(${main.n}건, 지분 거래 제외)`} × ${landPy}평 = ${won(mid.land)}`,
        `건축비(가정): 3.3㎡당 실속 650만·보통 770만·고급 1,100만 원 × ${housePy}평`, `부대비용(가정): 토목·인입 ${won(CIVIL[0])}~${won(CIVIL[1])}, 설계·인허가 건축비의 5~8%${main.jimok === '대' ? '' : ', 농지·산지 전용부담금(공시지가의 30%, ㎡당 5만 원 상한 — 상한으로 어림)'}`,
        `취득세: 땅 ${Math.round((LAND_TAX[main.jimok] || 0.046) * 1000) / 10}%(매매) + 건물 신축 3.16%(원시취득 2.8%·농특세 0.2%·지방교육세 0.16%)`].concat(other),
      assume: [main.jimok !== '대' && !main.said ? `이 지역은 대지(집 지을 수 있는 땅) 거래가 적어(최근 3년 3건 미만이거나 자료 없음) ${JM[main.jimok] || main.jimok} 실거래 값으로 계산했어요 — ${JM[main.jimok] || main.jimok}에 집을 지으려면 ${/임야/.test(main.jimok) ? '산지전용 허가와 대체산림자원조성비' : '농지전용 허가와 농지보전부담금(개별공시지가의 30%, ㎡당 5만 원 상한)'}·토목(성토·옹벽·진입로) 비용이 더 들어요(표의 부담금은 상한으로 어림)` : '',
        ex ? `땅·집 크기를 말씀하지 않아 예시(땅 ${landPy}평 + 집 ${housePy}평)로 계산했어요 — 크기를 알려 주시면 다시 계산해요` : '',
        '건축비 단가는 집예보 실거래 자료가 아니라 가정치예요(시공사·자재·구조·지역에 따라 달라요). 실제 견적 2~3곳을 꼭 비교하세요',
        '땅값은 시·군 전체 지목별 가운데 값이라 도로에 붙었는지·모양·용도지역에 따라 실제 땅값은 크게 달라요',
        '토목·인입 비용은 경사·도로 거리·상수도 연결 여부에 따라 몇 배까지 차이 나요'].filter(Boolean),
      asOf: [L && L.asOf ? L.asOf : '', '건축비 가정 참고: 국토교통부 기본형건축비 2026.9 고시'].filter(Boolean).join(' · '),
      src: [].concat(L && L.src ? L.src : [], [REF, { t: '지방세법 제11조(부동산 취득의 세율)', url: 'https://www.law.go.kr/법령/지방세법/제11조' }, { t: '농지법 제38조(농지보전부담금)', url: 'https://www.law.go.kr/법령/농지법/제38조' }]).slice(0, 5),
      quick: [[`땅 300평에 집 40평이면?`, '땅 300평·집 40평으로'], [`땅 150평에 집 25평이면?`, '땅 150평·집 25평으로'], [`${area} 전(밭) 사서 지으면?`, '밭을 사서 지으면']]
    };
  }

  const DEFS = {
    build_cost: { t: '땅 사서 집 짓기(전원주택·단독주택) 총비용 어림 — 땅값(실거래)·건축비(가정)·부대비용·취득세 한 번에',
      d: "'○○에 전원주택(단독주택) 지으려면 얼마 필요해?' 같은 질문에 이 도구 하나만 부르세요(땅값을 따로 찾지 않아도 도구가 그 시·군·구 토지 실거래로 계산). region 필수. land_py 땅 평수·house_py 집 평수(말하지 않으면 비우세요 — 도구가 예시 200평·30평으로 계산하고 예시라고 밝힘). jimok 대·전·답·임야(사려는 땅 종류를 말했을 때만). land_ppy 사용자가 말한 3.3㎡당 땅값(만 원). 건축비 단가는 가정치라고 답에 밝히세요.",
      args: { region: { type: 'str' }, code: { type: 'code' }, land_py: { type: 'int', min: 10, max: 100000 }, house_py: { type: 'int', min: 5, max: 2000 }, jimok: { type: 'enum', opts: ['대', '전', '답', '임야'] }, land_ppy: { type: 'int', min: 1, max: 100000 } },
      run: buildCost }
  };
  const API = { DEFS, buildCost, BUILD, CIVIL };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XBUILD = API;
})(typeof window !== 'undefined' ? window : globalThis);
