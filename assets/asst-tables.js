/* 내 비서 v2 — 한 답에 실거래 자료(area_trades)가 여럿일 때 어느 표를 붙일지 · 서로 다른 자료의 건수를 더한 문장 찾기(12/28 ChatGPT HOLD #919)
   질문 낱말('분양권만'·'각각'·'제외')로 뜻을 짐작하지 않음. 보는 것은 셋뿐:
     ① AI 가 실제로 부른 조회의 종류·거래(도구 인자) ② 그 조회의 성공 여부 ③ AI 가 쓴 답이 어느 조회의 값·이름을 썼는지
   브라우저 window.JDJ_ATABLES · node require · 시험 tools/v2-r10-presale-test.js */
(function (root) {
  'use strict';
  const S = v => String(v == null ? '' : v), nz = v => S(v).replace(/[\s,*]/g, '');
  const isAT = x => !!(x && x.tool === 'area_trades' && x.r);
  const keyOf = x => { const a = x.args || {}; return `${a.kind || 'apt'}|${a.deal || 'sale'}`; };
  const hasTbl = x => !!(x && x.r && x.r.ok && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length);
  /* 자료를 찾지 못한 실패만(조건을 다시 고르라고 돌려준 것·같은 호출 되풀이는 아님) */
  const NODATA = /^(nomatch|nodata|notfound|fail|error|empty|timeout)$/;
  /** 이번 턴에 부른 종류 가운데 한 번도 자료를 받지 못한 종류 */
  function failedKinds(results) {
    const L = (results || []).filter(isAT), ok = new Set(L.filter(x => x.r.ok).map(keyOf));
    return [...new Set(L.filter(x => !x.r.ok && NODATA.test(S(x.r.why)) && !ok.has(keyOf(x))).map(keyOf))];
  }
  /* 답 글이 그 조회를 썼는지 — 값: 기간표의 건수·금액 / 이름: 종류 이름('아파트 분양권'의 아파트는 분양권 이름의 일부) */
  const NAME = { apt: /아파트/, villa: /빌라|연립|다세대/, offi: /오피스텔/, house: /단독|다가구/, shop: /상가|점포|사무실/, building: /건물|빌딩/, presale: /분양권|입주권/, land: /토지|땅|대지|임야/, factory: /공장|창고/ };
  const statOf = x => (x.r.tradeTables || []).find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows.length) || null;
  function valuesOf(x) { const g = statOf(x), out = new Set(); if (!g) return [];
    g.rows.forEach(r => (Array.isArray(r) ? r.slice(1) : []).forEach(c => { const v = nz(S(c).split('\n')[0]); if (/\d/.test(v) && !/^0건$/.test(v) && v.length >= 2) out.add(v); })); return [...out]; }
  const cites = (x, B) => valuesOf(x).some(v => { let i = -1; while ((i = B.indexOf(v, i + 1)) >= 0) if (!/[\d.억만]/.test(B[i - 1] || '')) return true; return false; });
  const named = (x, body) => { const re = NAME[(x.args || {}).kind || 'apt']; return !!re && re.test(S(body).replace(/아파트\s*(?=분양권|입주권)/g, '')); };
  /** 붙일 조회 고르기 → { show:[결과…], hide:[결과…], multi }
      · 종류가 하나고 실패한 종류가 없으면 예전과 같이 마지막 결과
      · 종류가 여럿이면 종류마다 마지막 결과를 나란히(표 제목에 지역·종류, 첫 칸에 기간). 답이 일부 종류만 썼으면 쓴 것만
      · 부른 종류 가운데 자료를 못 받은 것이 있으면, 다른 종류 표는 답이 그 값을 실제로 쓴 때만(실패한 종류의 답처럼 대신 붙이지 않음)
      · AI 가 확인용(show 'n')이라고 한 조회는 붙이지 않음 */
  function pick(results, body) {
    const all = (results || []).filter(x => isAT(x) && hasTbl(x)), L = all.filter(x => S((x.args || {}).show) !== 'n'), F = failedKinds(results), B = nz(body);
    const by = new Map(); L.forEach(x => { by.set(keyOf(x), x); });
    let show = [...by.values()];
    if (F.length) show = show.filter(x => cites(x, B));
    else if (show.length > 1) { const u = show.filter(x => cites(x, B) || named(x, body)); if (u.length) show = u; }
    show = show.slice(0, 3);
    const keys = new Set(show.map(keyOf));
    return { show, hide: all.filter(x => !keys.has(keyOf(x)) || S((x.args || {}).show) === 'n'), multi: show.length > 1, failed: F };
  }
  /* ---------- 범위가 다른 자료의 건수 더하기 ---------- */
  const spanOf = s => { const m = /(\d{4}\.\d{2}\.\d{2})\s*~\s*((?:\d{4}\.)?\d{2}\.\d{2})/.exec(S(s)); return m ? m[1] + '~' + (m[2].length === 5 ? m[1].slice(0, 5) + m[2] : m[2]) : ''; };
  function countsOf(x) {
    const g = statOf(x); if (!g) return []; const place = S(g.cap).split(/\s+·\s+/)[0].trim();
    return g.rows.map(r => { const m = /^\s*([\d,]+)\s*건/.exec(S(r[1])); return m ? { n: +m[1].replace(/,/g, ''), place, kind: keyOf(x), span: spanOf(r[0]), cap: S(g.cap).replace(/\s*기간별.*$/, ''), lab: S(r[0]).split('\n')[0] } : null; }).filter(z => z && z.n > 0);
  }
  /* 더해도 되는 것: 실제 계약 기간이 같고 ① 지역이 같거나(종류만 다름) ② 종류가 같고 서로 겹치지 않는 지역 */
  const canAdd = (a, b) => !!a.span && a.span === b.span && (a.place === b.place ? a.kind !== b.kind : a.kind === b.kind && !!a.place && !!b.place && a.place.indexOf(b.place) < 0 && b.place.indexOf(a.place) < 0);
  /** 답 글에서 '서로 다른 자료 건수의 합'인 숫자 찾기 → [{ n, said, parts }] — 도구 결과에 그대로 있는 건수는 걸지 않음 */
  function mixedSums(text, results) {
    const R = (results || []).filter(x => isAT(x) && hasTbl(x)); if (R.length < 2) return [];
    const C = R.map(countsOf), own = new Set(); R.forEach(x => (nz(JSON.stringify([x.r.value, x.r.tradeTables])).match(/\d+(?=건)/g) || []).forEach(v => own.add(+v)));
    const bad = new Map();
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const a of C[i]) for (const b of C[j]) if (!canAdd(a, b)) bad.set(a.n + b.n, bad.get(a.n + b.n) || [a, b]);
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const a of C[i]) for (const b of C[j]) if (canAdd(a, b)) bad.delete(a.n + b.n);
    const out = []; for (const m of S(text).matchAll(/(\d[\d,]*)\s*건/g)) { const n = +m[1].replace(/,/g, ''); if (!own.has(n) && bad.has(n) && !out.some(o => o.n === n)) out.push({ n, said: m[0], parts: bad.get(n) }); }
    return out;
  }
  const sayMix = M => M.map(o => `'${o.said}'은(는) ${o.parts.map(p => `${p.cap} ${p.lab}${p.span ? `(${p.span})` : ''} ${p.n.toLocaleString('ko-KR')}건`).join('과 ')}을 더한 숫자예요`).join(' · ') + ' — 지역·기간·종류가 다른 자료라 더하면 안 돼요. 합계를 쓰지 말고 각각 이름·지역·기간을 붙여 따로 쓰세요';
  const dropMix = (text, M) => S(text).split('\n').map(l => l.split(/(?<=[.!?。])\s+/).filter(s => !M.some(o => nz(s).indexOf(nz(o.said)) >= 0 && !/\d/.test((nz(s)[nz(s).indexOf(nz(o.said)) - 1]) || ''))).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  /** 이번 턴에 다른 종류 실거래를 이미 받았으면 AI 에게 알림(막지 않음) */
  function noteOf(name, args, used) {
    if (name !== 'area_trades') return ''; const me = keyOf({ args });
    const o = (used || []).filter(x => isAT(x) && x.r.ok && keyOf(x) !== me).pop(); if (!o) return '';
    return `이번 답에서 종류가 다른 실거래를 따로 조회했어요(앞 조회: ${S((o.r.value || {}).head).slice(0, 80)}). 지역·기간이 서로 다를 수 있으니 각각 이름·지역·기간을 붙여 나눠 말하고, 건수·금액을 합치거나 한쪽 값을 다른 쪽 값처럼 쓰지 마세요. 사용자가 한 종류만 원했으면 그 종류로만 답하세요`;
  }
  const API = { pick, failedKinds, mixedSums, sayMix, dropMix, noteOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ATABLES = API;
})(typeof window !== 'undefined' ? window : globalThis);
