/* 지역 이름 읽는 순서(assets/place-read.js) — 실행: node tools/place-read-test.js (인터넷 안 씀)
   1/2: '보령시 청라면 신산리' → 인천 청라동, '강릉시 사천면 판교리' → 분당 판교로 읽히던 것. 낱개 예외가 아니라 전국 공식 이름(행정안전부 법정동코드) × 모든 별칭을 전수로 */
'use strict';
const A = f => require('../assets/' + f), B = A('bjd.json'), RI = A('ri.json').g; global.JDJ_BJD = B;
const PR = A('place-read.js'), G = A('guide-core.js'), AR = A('asst-rank.js'), MK = A('asst-market.js'), AC = A('ask-core.js'), HQ = A('home-query.js'), DT = A('asst-data-tools.js'), T = A('assistant-tools.js');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 700)); } };
const codes = Object.keys(B.g), Z = Array(36).fill(0), sdN = c => B.sd[c.slice(0, 2)][0], sh = c => B.sd[c.slice(0, 2)][1] || sdN(c);
const IX = { dataTo: '202612', months: Z.map((_, i) => String(202401 + Math.floor(i / 12) * 100 + i % 12)), sido: Object.keys(B.sd).map(k => ({ id: 's' + k, name: B.sd[k][0], short: B.sd[k][1] || B.sd[k][0] })), sgg: Object.fromEntries(codes.map(c => [c, { sido: sdN(c), name: B.g[c], s: Z, c: Z, ca: Z, cd: Z }])) };
const sl = codes.map(code => ({ code, name: B.g[code], sido: sdN(code), short: sh(code) })), E = { G, ix: IX, sggList: sl, sidoList: IX.sido }; HQ.setDict(B);
const many = s => (s.length > 1 ? '여럿' : s[0] || '');
const READ = { 순위: x => { const r = AR.regionOf(x, IX); return !r ? '' : r.kind === 'sgg' ? many(r.codes) : r.kind === 'sido' ? (r.id === 's36' ? '36110' : '시도') : '여럿'; }, 길잡이: x => { const r = G.extract(x, { sgg: sl, sido: IX.sido }); return r.region ? r.region.code : r.cityChoice ? '여럿' : ''; },
  시세찾기: x => { const r = MK.regionFind(x, B); return !r ? '' : r.amb ? '여럿' : many(r.codes || []); }, 질문: x => (AC.regionOf(x, IX) || {}).g || '', 자료도구: x => (DT.regionOf({ region: x }, E, IX) || {}).code || '', 검색: x => { const r = HQ.region(x); return r.amb.length ? '여럿' : many([...new Set(r.dongs.concat(r.gus).map(y => y.code))]); } };
/* 전국 공식 이름: 시·군·구 × (읍·면·동, 읍·면 + 리) */
const P = []; for (const c of codes) for (const d of B.d[c] || []) { P.push([c, d]); for (const r of String((RI[c] && RI[c][d]) || '').split(' ').filter(Boolean)) P.push([c, `${d} ${r}리`]); }
const key = ([c, d]) => `${B.g[c]} ${d}`, N = new Map(); P.forEach(p => N.set(key(p), (N.get(key(p)) || 0) + 1));
const dup = P.filter(p => N.get(key(p)) > 1).length, AL = [...new Set([].concat(...G.PLACE_ALIAS.filter(x => !x.old).map(x => x.w)))];
const W = {}; let fired = [], over = 0; const miss = (n, x, r) => { (W[n] = W[n] || []).push(`${x} → ${r}`); };
for (const p of P) { const [c, d] = p, full = `${sh(c)} ${/^세종/.test(B.g[c]) ? '' : B.g[c] + ' '}${d}`, part = key(p), one = N.get(part) === 1;
  if (AL.some(w => d.replace(/ /g, '').indexOf(w.replace(/ /g, '')) >= 0)) over++;
  for (const x of [full, part, part.replace(/ /g, '')]) { const h = G.placeOf(x); if (h) fired.push(`${x} → ${h.w}`); }
  for (const k in READ) { const r = READ[k](full); if (r !== c) miss(k + '(시·도부터)', full, r); if (one) { const q = READ[k](part); if (q !== c) miss(k + '(시·군·구부터)', part, q); } } }
console.log(`[전수] 공식 이름 ${P.length} · 별칭 ${AL.length} · 별칭 글자가 든 공식 이름 ${over} · 시·군·구까지 같아 시·도를 말해야 하는 이름 ${dup}`);
t('공식 이름에 별칭이 잡힌 것 0', !fired.length, [fired.length, fired.slice(0, 5)]);
for (const k in READ) for (const f of ['(시·도부터)', '(시·군·구부터)']) t(`${k}${f}: 전국 이름이 모두 제 시·군·구로`, !W[k + f], W[k + f] && [W[k + f].length, W[k + f].slice(0, 6)]);
/* 별칭은 통째로 같을 때만, 말한 시·군·구 안에서만 */
for (const [x, w] of [['판교', '판교신도시|판교'], ['판교 아파트 시세', '판교'], ['판교에서 상가', '판교'], ['광주 상무지구 상가', '상무지구'], ['성남 판교', '판교'], ['청라 오피스텔', '청라'], ['부산 서면 상가 시세', '서면'], ['인천 서구 청라동', '인천 서구']]) { const h = G.placeOf(x); t(`별칭 '${x}'`, h && w.split('|').indexOf(h.w) >= 0, h); }
for (const x of ['청라면 신산리', '판교리 땅', '판교면', '강릉시 판교', '보령시 청라 땅', '춘천시 서면 땅', '홍천군 서면 상가', '청라면']) t(`별칭 아님 '${x}'`, !G.placeOf(x), G.placeOf(x));
/* 같은 공식 이름이 여러 시·군·구에 있는데 시·군을 말하지 않으면 되묻기(목동·창동만 서울로 보고 밝힘) · 한 곳뿐이면 그곳 */
{ const M = new Map(); for (const c of codes) for (const d of B.d[c] || []) M.set(d, (M.get(d) || []).concat(c)); const mn = [...M].filter(x => x[1].length > 1), SE = ['목동', '창동'], badA = [], bad1 = []; const em = mn.filter(x => /[읍면]$/.test(x[0])).length;
  for (const [d, cs] of mn) for (const a of [{ region: d }, { dong: d }]) { const r = T.bareFix('area_trades', Object.assign({ kind: 'land' }, a), E), gu = PR.bare(d).gu && !a.dong; if (gu ? r : SE.includes(d) ? !(r && r.args && /양천구|도봉구/.test(r.args.region) && /전국 \d+곳/.test(r.note)) : !(r && r.ask && r.ask.ask.opts.length >= 2)) badA.push([d, a, r]); }
  for (const [d, cs] of [...M].filter(x => x[1].length === 1)) { const r = T.bareFix('area_trades', { kind: 'land', dong: d }, E); if (!(r && ((r.args && r.args.dong === d && (PR.one(`${r.args.region} ${d}`) || {}).code === cs[0]) || r.ask))) bad1.push([d, r]); }
  console.log(`[전수] 여러 시·군·구에 같은 이름: 읍·면 ${em} · 동·가 ${mn.length - em}`); t('여러 곳이면 되물음', !badA.length, [badA.length, badA.slice(0, 4)]); t('한 곳뿐이면 그 시·군·구', !bad1.length, [bad1.length, bad1.slice(0, 4)]);
  const q = d => T.bareFix('area_trades', { kind: 'land', region: d }, E); t("'서면'은 부산을 첫 후보로", /^부산 부산진구 부전동·전포동/.test(q('서면').ask.ask.opts[0]) && q('서면').ask.ask.opts.length >= 9, q('서면')); t("'금호동'은 서울 성동구를 첫 후보로", /^서울 성동구 금호동/.test(q('금호동').ask.ask.opts[0]), q('금호동')); t("'서울 신사동'은 서울 안에서만 되물음", q('서울 신사동').ask.ask.opts.length === 2, q('서울 신사동'));
  t("'청량리동'은 서울 동대문구", /동대문구/.test(q('청량리동').args.region), q('청량리동')); t('시·군·구를 말했으면 되묻지 않음', !T.bareFix('area_trades', { region: '춘천시', dong: '서면' }, E) && !T.bareFix('area_trades', { region: '대구', dong: '성동' }, E).ask);
  for (const [x, f] of [['서면 상가 시세', '26230'], ['금호동 아파트 시세', '11200']]) { const r = G.extract(x, { sgg: sl, sido: IX.sido }); t(`길잡이 '${x}': 고르게`, !r.region && r.cityChoice && r.cityChoice.districts[0].code === f && r.cityChoice.districts.length > 3, r); } t("길잡이 '부산 서면 상가'는 그대로", (G.extract('부산 서면 상가 시세', { sgg: sl, sido: IX.sido }).region || {}).code === '26230'); }
/* 같은 시 안 두 구에 같은 동(화성시 능동·천안시 쌍용동·창원시 중앙동): 오류 없이 두 구를 고르게 — ChatGPT #1069 */
{ const CT = {}; for (const c of codes) { const [ct, gu] = B.g[c].split(' '); if (gu) for (const d of B.d[c] || []) { const k = ct + '|' + d; (CT[k] = CT[k] || []).push(c); } } const L = Object.keys(CT).filter(k => CT[k].length > 1), er = [];
  for (const k of L) { const [ct, d] = k.split('|'); for (const x of [`${ct} ${d}`, `${sh(CT[k][0])} ${ct} ${d}`]) for (const w of ['매매', '전세', '월세']) { let r; try { r = MK.regionFind(`${x} 아파트 ${w} 시세 알려줘`, B); } catch (e) { r = { err: String(e) }; } if (!(r && r.amb && r.amb.length === CT[k].length && r.amb.every(y => CT[k].includes(y.g)))) er.push([x, r]); } }
  console.log(`[전수] 같은 시 안 두 구에 같은 동: ${L.length}`); t('두 구를 고르게', L.length >= 10 && !er.length, [er.length, er.slice(0, 3)]); }
/* 6번 검사 재현 입력 */
(async () => { 
  /* 구 이름을 뺀 말투 전국 전수(1/2 6번 채점 — 계속 둠): 구가 여럿인 시의 모든 동. 한 구에만 있으면 그 구로, 두 구에 있으면 모든 도구가 숫자 없이 되물음 */
  { const TT = Object.keys(T.TOOLS).filter(k => T.TOOLS[k].args && T.TOOLS[k].args.region && T.TOOLS[k].args.dong), CD = new Map(); for (const c of codes) { const [ct, gu] = B.g[c].split(' '); if (gu) for (const d of [].concat(B.d[c] || [], ...Object.keys(RI[c] || {}).map(e => String(RI[c][e]).split(' ').map(r => `${e} ${r}리`)))) CD.set(ct + '|' + d, (CD.get(ct + '|' + d) || []).concat(c)); }
    const e1 = [], e2 = []; let n2 = 0, ran = 0;
    for (const [k, cs] of CD) { const [ct, d] = k.split('|'); for (const a of [{ region: ct, dong: d }, { region: `${sh(cs[0])} ${ct}`, dong: d }, { region: `${ct} ${d}` }]) { const r = T.cityFix('area_trades', Object.assign({ kind: 'land' }, a), E);
        if (cs.length === 1) { if (!(r && r.args && r.args.dong === d && (PR.one(`${r.args.region} ${d}`) || {}).code === cs[0])) e1.push([a, r]); } else if (!(r && r.ask && r.ask.ask.opts.length === cs.length && cs.every((c, i) => r.ask.ask.opts[i].includes(B.g[c])))) e1.push([a, r]); }
      if (cs.length > 1) { n2++; for (const tl of TT) for (const a of [{ region: ct, dong: d }, { region: `${ct} ${d}` }]) { const args = Object.assign({}, a); for (const [x, q] of Object.entries(T.TOOLS[tl].args)) if (q.req && args[x] == null) args[x] = q.type === 'enum' ? q.opts[0] : q.type === 'money' ? 50000 : q.type === 'int' ? q.min || 1 : q.type === 'str' ? '가' : undefined; if (!T.checkCall({ id: 'x', tool: tl, args }).ok) continue; ran++; const r = await T.run({ id: 'x', tool: tl, args }, E); if (!(r && !r.ok && r.why === 'need' && r.ask && (r.ask.opts || []).length === cs.length)) e2.push([tl, a, r && r.why]); } } }
    console.log(`[전수] 구 이름을 뺀 말투: 시 + 동·리 ${CD.size} × 3 · 두 구에 있는 동 ${n2} × 도구 부르기 ${ran}`); t('시 + 동: 한 구면 그 구로, 두 구면 되물음', !e1.length, [e1.length, e1.slice(0, 3)]); t('두 구에 있는 동은 동을 받는 모든 도구가 되물음', ran > 0 && !e2.length, [e2.length, e2.slice(0, 5)]); }
  for (const k of ['화성시|능동', '천안시|쌍용동', '창원시|중앙동']) for (const w of ['매매', '전세', '월세']) { const [ct, d] = k.split('|'), cs = codes.filter(c => B.g[c].startsWith(ct + ' ') && B.d[c].includes(d)), r = await MK.answer(`${ct} ${d} 아파트 ${w} 시세 알려줘`, { bjd: async () => B }).catch(e => ({ err: String(e) })), q = JSON.stringify(r); t(`시세 답 '${ct} ${d}' ${w}: 금액 없이 두 구를 물음`, r && r.ask && cs.length === 2 && cs.every(c => q.includes(B.g[c])) && !/억|만 원/.test(q), r); for (const c of cs) { const f = MK.regionFind(`${B.g[c]} ${d} 아파트 ${w} 시세`, B); t(`${B.g[c]} ${d}: 고르면 그 구`, f && f.codes.join() === c && f.dong === d, f); } }
  for (const [region, dong, c] of [['충청남도 보령시', '청라면 신산리', '44180'], ['강원특별자치도 강릉시', '사천면 판교리', '51150'], ['충청남도 서천군', '판교면 등고리', '44770']]) for (const tool of ['area_trades', 'nonres_rank', 'region_lease']) { const r = T.placeFix(tool, { kind: 'land', region, dong }, E); t(`${tool} ${region} ${dong}: 별칭으로 바꾸거나 되묻지 않음`, !r, r); t(`${region} ${dong} 한 곳`, (PR.one(`${region} ${dong}`) || {}).code === c); }
  console.log(`place-read: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0); })();
