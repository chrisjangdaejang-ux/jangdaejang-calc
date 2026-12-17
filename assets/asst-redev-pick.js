/* 내 비서 도구 redev_pick — 지역·예산으로 재개발·재건축 구역 순위(대표 12/17 14:20 '광주에서 3억원으로 투자할 수 있는 재개발 매물 추천'에
   집예보는 '근거 없어요', 일반 AI 는 1·2·3순위 구역·매물·총투자금·의견까지 줌)
   집예보 자료만으로: ① 구역 목록(data/redev/zone/index.json — 전국 3천여 곳, 단계) ② 구역 상세(redev/zone/{id} — 계획 세대수·최근 고시)
   ③ 구역이 있는 동의 빌라(연립·다세대) 매매 실거래(data/villa/{구}.json — 진입 가격 어림, 구역 안 물건만은 아님)
   ④ 같은 구 10년 이내 신축 아파트 전용 84㎡대 실거래 중간값(시·도 단지 파일 — 완공 뒤 비교 기준).
   순위: 예산 안(동네 빌라 실거래 중간값 ≤ 예산) 먼저 → 단계(관리처분~착공이 사업 확실성 높음) → 세대수. 예측 아님 — 근거를 줄마다 밝혀요. */
(function (root) {
  'use strict';
  const req = p => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  const SIDO = [['서울', /서울/], ['부산', /부산/], ['대구', /대구/], ['인천', /인천/], ['광주', /광주/], ['대전', /대전/], ['울산', /울산/], ['세종', /세종/], ['경기', /경기/], ['강원', /강원/],
    ['충북', /(충북|충청북)/], ['충남', /(충남|충청남)/], ['전북', /(전북|전라북)/], ['전남', /(전남|전라남)/], ['경북', /(경북|경상북)/], ['경남', /(경남|경상남)/], ['제주', /제주/]];
  const MAIN = { rd: 1, rb: 1, ct: 1, re: 1, pr: 1, dd: 1 };
  const STW = lv => lv >= 8 && lv <= 10 ? 1 : lv === 7 ? 0.85 : lv >= 5 ? 0.6 : lv >= 3 ? 0.35 : 0.2;
  const won = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e ? `${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''} 원` : `${v.toLocaleString('ko-KR')}만 원`; };
  const eok = v => (Math.round((+v || 0) / 1000) / 10).toString().replace(/\.0$/, '') + '억';
  const med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : Math.round((v[n / 2 - 1] + v[n / 2]) / 2)) : 0; };
  const sidoOk = (zs, key) => { const R = (SIDO.find(x => x[0] === key) || [])[1]; return R ? R.test(zs) && !(key === '광주' && /전남|전라남/.test(zs)) : false; };

  /** 지역 글 → { key 시·도 낱말, gu 시·군·구 낱말들 } */
  function placeOf(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    const key = (SIDO.find(x => x[1].test(t)) || [])[0] || '';
    const gu = t.split(' ').filter(w => /^[가-힣]{1,6}(시|군|구)$/.test(w) && !/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별|광역|특별자치)?시$/.test(w));
    return key || gu.length ? { key, gu, label: [key, gu.join(' ')].filter(Boolean).join(' ') } : null;
  }
  /** 구역 이름 → 동 이름 후보('광천동'→광천동 · '계림4'→계림동 · '신가동'→신가동) */
  function dongOf(n) { const s = String(n || '').trim(); if (/동$/.test(s)) return s; const m = /^([가-힣]{1,4}?)\d/.exec(s) || /^([가-힣]{2,3})(구역|지구)?$/.exec(s); return m ? m[1] + '동' : ''; }

  async function run(a, E) {
    a = a || {}; E = E || {};
    const aux = p => Promise.resolve(E.loadAux ? E.loadAux(p) : null).catch(() => null);
    const J = await aux('redev/zone/index');
    if (!J || !Array.isArray(J.z)) return { ok: false, why: 'nodata' };
    const pl = placeOf(a.region);
    if (!pl) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)의 재개발·재건축 구역을 볼까요?' } };
    const budget = +a.budget > 0 ? +a.budget : 0;
    const kind = a.kind === 'rb' ? 'rb' : a.kind === 'rd' ? 'rd' : '';
    const inPlace = z => (!pl.key || sidoOk(String(z.sido || ''), pl.key)) && (!pl.gu.length || pl.gu.every(g => String(z.gn || '').indexOf(g) >= 0 || String(z.gn || '').indexOf(g.replace(/(시|군|구)$/, '')) === 0));
    let zs = J.z.filter(z => z && inPlace(z) && +z.lv < 11 && (!kind || z.t === kind || (kind === 'rd' && /^(rd|ct|re|pr)$/.test(z.t)) || (kind === 'rb' && /^(rb|dd)$/.test(z.t))));
    const main = zs.filter(z => MAIN[z.t]); if (main.length >= 3) zs = main;
    if (!zs.length) return { ok: false, why: 'nomatch', value: { head: `${pl.label}에서 진행 중인 재개발·재건축 구역을 목록에서 찾지 못했어요`, next: '시·도 전체나 이웃 구로 다시 볼 수 있어요.' } };
    zs.sort((x, y) => STW(+y.lv) - STW(+x.lv) || (+y.gosi || 0) - (+x.gosi || 0));
    const top = zs.slice(0, 14);
    /* 상세(세대수·최근 고시) */
    const det = await Promise.all(top.map(z => aux('redev/zone/' + z.id)));
    /* 구 코드: 시·군·구 목록에서 구 이름(+시·도)으로 */
    const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null), sgg = ix && ix.sgg ? ix.sgg : {};
    const codeOf = z => { if (/^\d{5}$/.test(String(z.g || ''))) return z.g; const hit = Object.keys(sgg).find(c => sgg[c] && sgg[c].name === z.gn && (sidoOk(String(sgg[c].sido || ''), pl.key || (SIDO.find(x => x[1].test(String(z.sido || ''))) || [])[0]) || String(sgg[c].sido || '').indexOf(String(z.sido || '').slice(0, 2)) >= 0)); return hit || ''; };
    const codes = [...new Set(top.map(codeOf).filter(Boolean))];
    const vil = {}; await Promise.all(codes.map(async c => { vil[c] = await aux('villa/' + c); }));
    /* 같은 구 10년 이내 신축 전용 84㎡대 실거래 중간값 */
    const M = E.M || root.JDJ_MINE || req('./mine-core.js');
    const newBy = {};
    if (M && E.loadSido && codes.length) {
      const sid = (ix && ix.sido || []).find(s => codes.some(c => sgg[c] && sgg[c].sido === s.name));
      let units = null; try { units = sid ? await E.loadSido(sid.id) : null; } catch (e) { units = null; }
      const Y = new Date().getFullYear(), acc = {};
      (units || []).forEach(u => { if (!u || codes.indexOf(u[0]) < 0 || !(u[4] >= 75 && u[4] <= 90)) return; const x = u[9] && typeof u[9] === 'object' ? u[9] : {}; if (!(+x.by >= Y - 10)) return;
        const s = u[6] || [], cnt = M.counts ? M.counts(u[7]) : []; let li = -1; for (let i = s.length - 1; i >= Math.max(0, s.length - 12); i--) if ((cnt[i] || 0) > 0 && s[i] > 0) { li = i; break; }
        if (li < 0) return; const p = M.toPrice(s[li], u[4]); if (p > 0) (acc[u[0]] = acc[u[0]] || []).push(p); });
      Object.keys(acc).forEach(c => { if (acc[c].length >= 2) newBy[c] = { med: med(acc[c]), n: acc[c].length }; });
    }
    const now = new Date(), cut = `${now.getFullYear() - 2}${String(now.getMonth() + 1).padStart(2, '0')}01`;
    const rows = top.map((z, i) => {
      const d = det[i] || {}, hh = d.biz && d.biz.hh && +d.biz.hh.v || 0, c = codeOf(z), dong = dongOf(z.n);
      const g0 = (Array.isArray(d.gosi) ? d.gosi : [])[0] || null;
      const vb = vil[c] && Array.isArray(vil[c].b) ? vil[c].b.filter(x => x && x.d === dong && String(x.dt || '') >= cut && +x.p > 0) : [];
      const ps = vb.map(x => +x.p), entry = ps.length >= 2 ? { med: med(ps), lo: Math.min(...ps), hi: Math.max(...ps), n: ps.length } : ps.length === 1 ? { med: ps[0], lo: ps[0], hi: ps[0], n: 1 } : null;
      const fit = budget && entry ? entry.med <= budget : null;
      return { id: z.id, name: z.n, gu: z.gn || '', sido: z.sido, type: (J.types || {})[z.t] || '', lv: +z.lv, stage: z.sn || ((J.stages || {})[z.lv] || ''), hh, gosi: g0 ? { d: g0.d, t: g0.kn || g0.t } : null,
        dong, entry, fit, newApt: c && newBy[c] ? newBy[c] : null, href: `villa/z/${encodeURIComponent(z.id)}/` };
    });
    rows.forEach(r => { r.sc = (r.fit === true ? 2 : r.fit === false ? 0 : 1) + STW(r.lv) + Math.min(1, r.hh / 4000) * 0.5; });
    rows.sort((x, y) => y.sc - x.sc || y.hh - x.hh);
    const pick = rows.slice(0, Math.max(3, Math.min(6, +a.n || 5)));
    const why = r => [r.stage ? `${r.stage}${r.gosi ? `(최근 고시 ${String(r.gosi.d).slice(0, 7).replace('-', '.')})` : ''}` : '', r.hh ? `계획 ${r.hh.toLocaleString('ko-KR')}세대` : '',
      r.entry ? (r.entry.n > 1 && r.entry.lo !== r.entry.hi ? `${r.dong} 빌라 실거래 ${eok(r.entry.lo)}~${eok(r.entry.hi)}(중간 ${eok(r.entry.med)}, 2년 ${r.entry.n}건)` : `${r.dong} 빌라 실거래 ${eok(r.entry.med)}(2년 ${r.entry.n}건 — 적어 참고용)`) : `${r.dong || '구역 동네'} 빌라 실거래 없음`,
      r.newApt ? `${r.gu} 10년 이내 신축 84㎡ 중간 ${eok(r.newApt.med)}` : '', budget && r.fit === true ? '예산 안' : budget && r.fit === false ? '예산 넘음' : ''].filter(Boolean).join(' · ');
    const inB = budget ? rows.filter(r => r.fit === true).length : 0;
    const head = `${pl.label} 진행 중 재개발·재건축 ${zs.length}곳 중 ${pick.length}곳${budget ? ` — 예산 ${won(budget)}으로 동네 빌라 실거래 중간값이 들어오는 곳 ${inB}곳` : ''}`;
    return { ok: true, value: {
        head, rows: pick.map((r, i) => `${i + 1}. ${r.gu} ${r.name}${r.type && String(r.name).indexOf(r.type.replace(/^.*\s/, '')) < 0 ? `(${r.type})` : ''} — ${why(r)}`), items: pick.map(r => ({ name: r.name, gu: r.gu, stage: r.stage, lv: r.lv, hh: r.hh, entry: r.entry, newApt: r.newApt, fit: r.fit })),
        notes: ['순위는 예산 안(구역이 있는 동의 빌라 매매 실거래 중간값 기준) → 사업 단계(관리처분~착공이 확실성 높음) → 세대수 순이에요. 미래 가격 예측이 아니에요.',
          '빌라 실거래는 구역이 있는 동 전체라 구역 안 물건과 다를 수 있어요. 실제 매수 금액은 권리가액·프리미엄·이주비 대출 승계에 따라 달라져요.',
          '관리처분 이후는 조합원 입주권 거래라 전매 제한·분담금·이주비를 꼭 확인하세요.'] },
      basis: [`${pl.label} 정비사업 구역(공식 공개 자료 모음) · 동네 빌라·신축 아파트는 국토교통부 실거래(집예보 집계)`],
      asOf: [`구역 단계 ${J.v || ''} 기준`],
      src: [{ t: '국토교통부 전국 도시정비사업 통합 데이터·토지이음 고시', url: 'https://www.data.go.kr/data/15160169/fileData.do' }, { t: '국토교통부 실거래가 공개시스템', url: 'https://rt.molit.go.kr/' }],
      links: pick.slice(0, 3).map(r => ({ t: `${r.name} 구역 정보(단계·고시·출처)`, href: r.href })).concat([{ t: '재개발 투자 계산(총투자금)', href: 'villa/calc/' }]),
      tbl: { cap: `${pl.label} 재개발·재건축 구역 ${pick.length}곳 · 전체 ${zs.length}곳`, head: ['구역', '단계', '계획 세대', '동네 빌라 실거래', '구 신축 84㎡'],
        rows: pick.map(r => [`${r.gu} ${r.name}`, r.stage || '-', r.hh ? r.hh.toLocaleString('ko-KR') : '-', r.entry ? `${eok(r.entry.med)}(${r.entry.n}건)` : '-', r.newApt ? eok(r.newApt.med) : '-']),
        hrefs: pick.map(r => r.href) },
      quick: [[`~${pick[0].name} 총투자금(매수가+분담금)과 완공 뒤 가치 어림해 줘`, `${pick[0].name} 총투자금 어림`], pick[1] ? [`~${pick[0].name}이랑 ${pick[1].name} 비교해 줘`, '두 구역 비교'] : null,
        [`~${pl.label} 재개발 말고 신축 아파트도 추천해 줘`, '신축 아파트도 보기']].filter(Boolean) };
  }

  const API = { run, placeOf, dongOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_REDEVPICK = API;
})(typeof window !== 'undefined' ? window : globalThis);
