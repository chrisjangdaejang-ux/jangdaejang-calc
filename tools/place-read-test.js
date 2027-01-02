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
for (const [x, w] of [['판교', '판교신도시|판교'], ['판교 아파트 시세', '판교'], ['판교에서 상가', '판교'], ['광주 상무지구 상가', '상무지구'], ['성남 판교', '판교'], ['청라 오피스텔', '청라'], ['서면 상가 시세', '서면'], ['인천 서구 청라동', '인천 서구']]) { const h = G.placeOf(x); t(`별칭 '${x}'`, h && w.split('|').indexOf(h.w) >= 0, h); }
for (const x of ['청라면 신산리', '판교리 땅', '판교면', '강릉시 판교', '보령시 청라 땅', '춘천시 서면 땅', '홍천군 서면 상가', '청라면']) t(`별칭 아님 '${x}'`, !G.placeOf(x), G.placeOf(x));
/* 6번 검사 재현 입력 */
(async () => { for (const [region, dong, c] of [['충청남도 보령시', '청라면 신산리', '44180'], ['강원특별자치도 강릉시', '사천면 판교리', '51150'], ['충청남도 서천군', '판교면 등고리', '44770']]) for (const tool of ['area_trades', 'nonres_rank', 'region_lease']) { const r = T.placeFix(tool, { kind: 'land', region, dong }, E); t(`${tool} ${region} ${dong}: 별칭으로 바꾸거나 되묻지 않음`, !r, r); t(`${region} ${dong} 한 곳`, (PR.one(`${region} ${dong}`) || {}).code === c); }
  console.log(`place-read: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0); })();
