/* 지역 집값 흐름(price_trend) — 대표 12/16 09:09 '강남권 아파트 가격이 많이 떨어지고 있어?'에 "알 수 없어요"로 답한 것:
   AI 비서에게 '오르나·내리나'를 보는 도구가 없었음. 브리핑·주간 브리핑과 같은 공개 자료·같은 방법으로 답한다(숫자를 새로 만들지 않음).
   ① 최근 30일 '같은 단지·같은 평형' 거래가 직전 3개월 중간값보다 얼마나 달라졌나(중간값·오른 거래 수) — data/brief/<구 코드>.json m30·m30_dong (모닝 브리핑과 같은 값)
   ② 3.3㎡당 거래가 중간값 흐름(최근 3개월 vs 1년 전 같은 3개월 · 3년 안 최고 대비) — index.json sgg[구].s·c(월별 중간값·건수)
   ③ 거래량 흐름(최근 3개월 vs 1년 전 같은 3개월) ④ 주간 브리핑 한 줄(data/brief/wk/<구>.json)
   ②는 단지 구성이 달마다 달라 '같은 집' 비교가 아니라는 점을 함께 밝힌다. 거래가 적으면(30일 10건 미만) 흐름이라 하지 않는다. */
(function (root) {
  'use strict';
  const req = p => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  /* 사람들이 묶어 부르는 권역 — 구 이름 그대로 */
  const GROUPS = [
    [/강남\s*(권|3구|삼구)|강남\s*서초\s*송파/, ['강남구', '서초구', '송파구']],
    [/마용성/, ['마포구', '용산구', '성동구']],
    [/노도강/, ['노원구', '도봉구', '강북구']],
    [/금관구/, ['금천구', '관악구', '구로구']],
    [/(도심|cbd)\s*권?/i, ['종로구', '중구']]
  ];
  const pct = (a, b) => (a > 0 && b > 0) ? Math.round((a / b - 1) * 1000) / 10 : null;
  const avg = a => { const v = a.filter(x => x > 0); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0; };
  const sum = a => a.reduce((x, y) => x + (+y || 0), 0);
  const sgn = v => v == null ? '' : (v > 0 ? '+' : '') + v + '%';
  const ym = s => s ? `${String(s).slice(0, 4)}년 ${+String(s).slice(4, 6)}월` : '';

  function codesOf(text, ix, AR) {
    const t = String(text || '').trim();
    for (const [re, names] of GROUPS) if (re.test(t)) {
      const sido = '서울특별시';   // 묶음 권역은 모두 서울
      const codes = Object.keys(ix.sgg || {}).filter(c => ix.sgg[c].sido === sido && names.indexOf(ix.sgg[c].name) >= 0);
      if (codes.length) return { kind: 'group', name: t.replace(/\s+/g, ' '), codes, label: names.join('·') };
    }
    const parts = t.split(/\s*[,·、/]\s*|\s+(?:이랑|랑|하고|와|과)\s+/).filter(Boolean);
    if (parts.length > 1) {
      const all = []; let names = [];
      for (const p of parts) { const r = AR.regionOf(p, ix); if (r && r.kind === 'sgg') { all.push(...r.codes); names.push(r.name); } }
      if (all.length) return { kind: 'group', name: names.join('·'), codes: Array.from(new Set(all)), label: names.join('·') };
    }
    const r = AR.regionOf(t, ix);
    if (!r) return null;
    if (r.kind === 'amb') return r;
    if (r.kind === 'sgg') return { kind: 'sgg', name: r.name, codes: r.codes, label: r.name };
    const codes = Object.keys(ix.sgg || {}).filter(c => ix.sgg[c].sido === r.name);
    return { kind: 'sido', name: r.name, codes, label: r.name };
  }

  /** ② ③ index.json 월별 중간값·건수로 구 하나(또는 여러 구 건수 가중)의 흐름 */
  function seriesOf(ix, codes) {
    const M = ix.months || [], n = M.length;
    if (n < 15) return null;
    const S = new Array(n).fill(0), C = new Array(n).fill(0);
    for (const c of codes) { const g = ix.sgg[c]; if (!g || !Array.isArray(g.s)) continue;
      const off = n - g.s.length; g.s.forEach((v, i) => { const w = +(g.c || [])[i] || 0; if (v > 0 && w > 0) { S[off + i] += v * w; C[off + i] += w; } }); }
    const P = S.map((s, i) => C[i] ? s / C[i] : 0);
    const last = n - 1, r3 = [last - 2, last - 1, last], y3 = r3.map(i => i - 12);
    const now = avg(r3.map(i => P[i])), yago = avg(y3.map(i => P[i]));
    let pk = 0, pki = -1; for (let i = 2; i <= last; i++) { const v = avg([P[i - 2], P[i - 1], P[i]]); if (v > pk) { pk = v; pki = i; } }   // 3개월 평균의 최고(한 달 튐 제외)
    return { now: Math.round(now), yago: Math.round(yago), yoy: pct(now, yago), peak: Math.round(pk), peakAt: M[pki], fromPeak: pct(now, pk),
      vol3: sum(r3.map(i => C[i])), volY: sum(y3.map(i => C[i])), volChg: pct(sum(r3.map(i => C[i])), sum(y3.map(i => C[i]))), to: M[last], from3: M[last - 2] };
  }

  async function run(a, E) {
    const AR = root.JDJ_ARANK || req('./asst-rank.js');
    const ix = E && (E.ix || (E.ixP ? await E.ixP() : null));
    if (!AR || !ix || !ix.sgg) return { ok: false, why: 'nodata' };
    const rg = codesOf(a.region, ix, AR);
    if (!rg) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 구, 예: 강남구·강남권·마용성)의 흐름을 볼까요?', why: '이걸 여쭤보는 이유: 지역마다 오르고 내리는 방향이 달라서요.' } };
    if (rg.kind === 'amb') return { ok: false, why: 'need', need: ['region'], ask: { t: `같은 이름의 구가 여러 곳에 있어요. ${rg.cands.slice(0, 4).map(c => c.sido + ' ' + c.name).join(' · ')} 중 어디인가요?` } };
    const aux = async p => { try { return E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };
    const gus = rg.codes.slice(0, rg.kind === 'sido' ? 40 : 8);
    const per = await Promise.all(gus.map(async c => {
      const b = gus.length <= 30 ? await aux('brief/' + c) : null, w = gus.length > 3 ? null : await aux('brief/wk/' + c);
      const s = seriesOf(ix, [c]); const m = b && b.m30 ? b.m30 : null;
      return { code: c, name: (ix.sgg[c] || {}).name || c, m30: m ? { n: +m.n || 0, chg: m.chg == null ? null : +m.chg, up: +m.up || 0, from: m.from, to: m.to } : null,
        dong: b && b.m30_dong ? Object.keys(b.m30_dong).map(d => Object.assign({ d }, b.m30_dong[d])).filter(x => +x.n >= 5).sort((x, y) => y.n - x.n).slice(0, 5) : [],
        wk: w && Array.isArray(w.lines) ? String(w.lines[0] || '') : '', date: b && b.date || '', s };
    }));
    const all = seriesOf(ix, gus);
    if (!all) return { ok: false, why: 'nodata' };
    const rows = per.filter(p => p.s).map(p => {
      const m = p.m30, thin = !m || m.n < 10;
      return { name: p.name, m30: m, thin, yoy: p.s.yoy, fromPeak: p.s.fromPeak, peakAt: p.s.peakAt, volChg: p.s.volChg, now: p.s.now, dong: p.dong, wk: p.wk };
    });
    /* 같은 단지·평형 비교(①) 묶음: 여러 구면 건수 가중 */
    const mm = rows.filter(r => r.m30 && r.m30.n > 0 && r.m30.chg != null);
    const mN = sum(mm.map(r => r.m30.n)), mChg = mN ? Math.round(mm.reduce((x, r) => x + r.m30.chg * r.m30.n, 0) / mN * 10) / 10 : null, mUp = sum(mm.map(r => r.m30.up));
    const dir = v => v == null ? '' : v <= -3 ? '뚜렷하게 내림' : v < -0.5 ? '조금 내림' : v <= 0.5 ? '거의 그대로' : v < 3 ? '조금 오름' : '뚜렷하게 오름';
    const head = mN >= 10
      ? `${rg.label} 아파트: 최근 30일 같은 단지·같은 평형 거래 ${mN}건이 직전 3개월 중간값보다 ${sgn(mChg)}(중간값) — ${dir(mChg)}. ${mUp}건은 올랐어요.`
      : `${rg.label} 아파트: 최근 30일 같은 단지·같은 평형 거래가 ${mN}건이라 흐름을 단정하기엔 적어요.`;
    const lines = [head,
      `3.3㎡당 거래가 중간값(${ym(all.from3)}~${ym(all.to)}): 1년 전 같은 3개월보다 ${sgn(all.yoy)} · 3년 안 가장 높던 3개월(~${ym(all.peakAt)})보다 ${sgn(all.fromPeak)}`,
      `거래량(같은 3개월): 1년 전보다 ${sgn(all.volChg)}(${all.volY}건 → ${all.vol3}건)`];
    const show = rows.length > 6 ? rows.filter(r => r.m30 && r.m30.n >= 10 && r.m30.chg != null).sort((x, y) => x.m30.chg - y.m30.chg).filter((r, i, A) => i < 3 || i >= A.length - 3) : rows;
    if (rows.length > 6) lines.push(`구별(최근 30일 같은 집 비교 — 가장 내린 3곳·가장 오른 3곳, 거래 10건 이상)`);
    if (rows.length > 1) show.forEach(r => lines.push(`- ${r.name}: 최근 30일 같은 집 비교 ${r.m30 ? `${sgn(r.m30.chg)}(${r.m30.n}건)` : '자료 없음'} · 1년 전보다 ${sgn(r.yoy)} · 최고 대비 ${sgn(r.fromPeak)}`));
    else if (rows[0] && rows[0].dong.length) lines.push('동별(최근 30일 같은 집 비교): ' + rows[0].dong.map(x => `${x.d} ${sgn(+x.chg)}(${x.n}건)`).join(' · '));
    if (rows.length === 1 && rows[0].wk) lines.push('주간 브리핑: ' + rows[0].wk);
    const notes = ['같은 단지·같은 평형 비교는 모닝 브리핑과 같은 방법(최근 30일 거래 ÷ 그 집의 직전 3개월 중간값)이에요',
      '3.3㎡당 중간값은 그 달 거래된 단지 구성에 따라 달라져서 같은 집 비교가 아니에요 — 방향 참고용',
      '실거래 신고는 계약 뒤 30일 안이라 최근 한 달은 늘어날 수 있어요'];
    const asOf = (per.find(p => p.date) || {}).date || ym(all.to);
    return { ok: true, value: { head, region: rg.label, kind: rg.kind, lines, rows, all, m30: { n: mN, chg: mChg, up: mUp }, notes },
      basis: [`${rg.label} 아파트 매매 실거래(국토교통부, 집예보 집계) · 최근 30일 같은 집 비교 + 월별 3.3㎡당 중간값·거래량`], asOf,
      src: ['국토교통부 아파트 매매 실거래가 공개 자료(집예보 집계 — 모닝 브리핑·주간 브리핑과 같은 자료)'],
      links: [{ t: '주간 브리핑 보기', href: 'weekly/' }, { t: '지도에서 지역 시세 보기', href: 'map/' }] };
  }

  const API = { run, codesOf, seriesOf, GROUPS };
  if (typeof module === 'object' && module.exports) module.exports = API;
  root.JDJ_TREND = API;
})(typeof window !== 'undefined' ? window : globalThis);
