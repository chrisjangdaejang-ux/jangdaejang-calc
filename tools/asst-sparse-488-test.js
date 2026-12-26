/* calc #488 — 거래가 적은 지역·유형 시세 답(운영 12/21 '영양군 아파트 시세'가 "숫자를 만들지 않았어요"로 끝나던 것) + 대표 12/21 21:30 규칙:
   · 시세(중간값)는 최근 1년 안 거래로만 — 1년 안 5건 이상이면 중간값·3.3㎡당, 1~4건이면 '최근 1년 실제 거래 N건'(사례), 0건이면 최근 2년 실제 거래(사례), 그것도 없으면 가장 최근 거래(사례). 3년 넓힘 없음
   · 가장 최근 실거래 5건 표 + 기간별 건수 표(1·3·6개월·1년) + [최근 거래 더 보기], 기간은 실제 날짜
   · 직거래도 빼지 않고 'N건(직거래 M건 포함)'(대표 12/21 09:05), 지분 거래만 가운데 값에서 뺌
   자료: 공개 jangdaejang-data 에서 잘라 온 표본(tools/sparse-488-fixture.json — 영양군·청송군·울릉군·서울 종로구 3개 동, 토지 개별 거래 2025~2026, 지번 칸은 지움).
   숫자는 표본에서 직접 다시 계산해 대조. 실행: node tools/asst-sparse-488-test.js */
const zlib = require('zlib');
const MK = require('../assets/asst-market.js');
const K = require('../assets/asst-kind.js');
const TL = require('../assets/trade-list.js');
const RT = require('../assets/asst-rule-tools.js');
const B = require('../assets/bjd.json');
const FX = require('./sparse-488-fixture.json');
let ok = 0, bad = 0;
const t = (name, c, why) => { if (c) ok++; else { bad++; console.log('실패:', name, why === undefined ? '' : JSON.stringify(why).slice(0, 500)); } };
const getBin = async p => { const m = /tx\/land\/(\d{5})\/(\d{4})\.json\.gz/.exec(p); const r = m && FX['txrows/land/' + m[1]] && FX['txrows/land/' + m[1]][m[2]]; return r ? zlib.gzipSync(Buffer.from(JSON.stringify({ r }))) : null; };
const E = { bjd: async () => B, regionFind: MK.regionFind, sggName: g => B.g[g], loadPrice: async g => FX['price/' + g] || null, loadRent: async g => FX['rent/' + g] || null, loadDoc: async (f, g) => FX[f + '/' + g] || null, getBin };
const ask = async q => (K.kindQ(q) ? await K.kindAnswer(q, E, '20261221') : null) || await MK.answer(q, E);
const won = v => { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; return e && m ? `${e}억 ${m.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${m.toLocaleString('ko-KR')}만 원`; };
const med = a => { const x = a.slice().sort((p, q) => p - q), n = x.length; return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
const medLo = a => { const x = a.filter(v => v > 0).sort((p, q) => p - q); return x[Math.floor((x.length - 1) / 2)]; };
const NO = /숫자를 만들지|대표하지 못해|가까운 구로 물어|최근 3년/;
/* 대표 12/24 22:17: 기간 표 아래 '알고 싶은 기간' 단추(pick — 최근 3년 포함)는 고객이 고르는 것이라 '자동 3년 넓힘'이 아님 → 검사에서 뺌 */
const noPick = o => JSON.stringify(o, (k, v) => k === 'pick' ? undefined : v);
const saleRows = (g, dong) => FX['price/' + g].units.filter(u => !dong || u[1] === dong).flatMap(u => (u[11] || []).map(r => ({ d: String(r[0]), a: r[1], p: r[3], dir: r[4] === 1 }))).sort((a, b) => b.d.localeCompare(a.d));
const mEnd = ym => ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate());
const kDate = d => `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월 ${+d.slice(6)}일`;
(async () => {
  /* ① 영양군 아파트 — 운영에서 고장 난 질문 그대로: 1년 안 8건 → 1년 중간값 */
  let A = await ask('영양군 아파트 시세 알려줘');
  const rows = saleRows('47760'), to = mEnd(FX['price/47760'].hist.to), fr1 = TL.periodFrom(to, 12), R1 = rows.filter(r => r.d >= fr1 && r.d <= to);
  t('영양군: 숫자 안 만듦·3년 넓힘 없음', A && A.kind === 'region_sale' && !NO.test(noPick(A.card)), A && A.card);
  t('영양군: 최근 1년 중간값(직거래 포함) = 표본', R1.length >= 5 && A.sparse.mo === 12 && A.card.head.includes(`최근 1년 거래 중간값 ${won(med(R1.map(r => r.p)))}`), [A.card.head, won(med(R1.map(r => r.p))), R1.length]);
  const nd = R1.filter(r => r.dir).length;
  t('영양군: 기간 실제 날짜 + 건수(직거래 포함)', A.card.ex.includes(`${kDate(fr1)} ~ ${kDate(to)} 계약 · ${R1.length}건${nd ? `(직거래 ${nd}건 포함)` : ''}`), A.card.ex);
  t('영양군: 전용 3.3㎡당 중간값 칸', A.card.nums.some(n => /3\.3㎡당/.test(n.k) && /만 원/.test(n.v)));
  t('영양군: 최근 거래 5줄(AI 경로에도) — 날짜·단지·면적·층·금액·직거래', A.card.rows.length === 5 && A.card.rows[0][0].startsWith(TL.dateKo(rows[0].d)) && A.card.rows[0][1] === won(rows[0].p) && A.card.rows.some(r => /직거래/.test(r[0])), A.card.rows);
  const st = A.card.trades[0], tb = A.card.trades[1];
  t('영양군: 기간별 건수 표 1개월·3개월·6개월·1년(3년 줄 없음)', st && st.rows.length === 4 && /^최근 1개월/.test(st.rows[0][0]) && /^최근 1년/.test(st.rows[3][0]) && !noPick(st).includes('3년'), st && st.rows.map(r => r[0]));
  t('영양군: 화면 최근 계약 5건 표', tb && tb.rows.length === 5 && /최근 계약 5건/.test(tb.cap) && !A.card.ex2, tb && tb.cap);
  t('영양군: [최근 거래 더 보기] 공용 목록(1년)', TL.HREF_RE.test(A.links[0].href) && A.links[0].href.includes(`from=${fr1}`) && /최근 거래 더 보기/.test(A.links[0].t), A.links);
  const x = await RT.make({ mkt: E }).run('market', '영양군 아파트 시세');
  t('AI 경로(market_lookup): 같은 답·최근 거래 줄·기간별 건수 줄', x.ok && x.value.head === A.card.head && (x.value.rows || []).length === 5 && (x.value.lines || []).some(l => /^최근 1년/.test(l)), x);
  /* ② 1년 안 1~4건 → 사례 중심(중간값이라 하지 않음) */
  A = await ask('울릉군 아파트 시세');
  const U1 = saleRows('47940').filter(r => r.d >= TL.periodFrom(mEnd(FX['price/47940'].hist.to), 12));
  t('울릉군 아파트: 1년 안 1~4건 → "최근 1년 실제 N건" 사례', A && U1.length >= 1 && U1.length <= 4 && A.card.head.includes(`최근 1년 실제 ${U1.length}건`) && !/중간값/.test(A.card.head) && A.card.ex.includes('중간값 대신 실제 거래'), [A && A.card.head, U1.length]);
  A = await ask('청송군 아파트 84㎡ 시세');
  const r84 = saleRows('47750').filter(r => r.a > 60 && r.a <= 85.0001), to2 = mEnd(FX['price/47750'].hist.to);
  let p2 = null; for (const mo of [3, 6, 12]) { const R = r84.filter(r => r.d >= TL.periodFrom(to2, mo) && r.d <= to2); if (R.length >= 10 || mo === 12) { p2 = R; break; } }
  t('청송군 84㎡: 60~85㎡만 · 1년 안 중간값 = 표본', A && /60~85㎡/.test(A.card.head) && A.card.head.includes(won(med(p2.map(r => r.p)))), [A && A.card.head, won(med(p2.map(r => r.p)))]);
  A = await ask('영양군 아파트 전세 시세');
  t('영양군 전세(1년 1건): 사례로', A && A.kind === 'region_jeonse' && /최근 1년 실제 1건이에요 — 가장 최근 \d{4}년 \d+월 \d+일 전세/.test(A.card.head) && !/중간값/.test(A.card.head), A && A.card.head);
  A = await ask('영양군 아파트 월세 얼마야');
  t('영양군 월세(1년 3건): 사례로 · 최근 계약 표', A && A.kind === 'region_wolse' && /최근 1년 실제 3건/.test(A.card.head) && A.card.rows.length >= 3 && A.card.trades.length === 2, A && A.card.head);
  /* ③ 서울 1곳(종로구 동 단위) — 같은 규칙 */
  A = await ask('종로구 수송동 아파트 시세');
  const S1 = saleRows('11110', '수송동').filter(r => r.d >= TL.periodFrom(mEnd(FX['price/11110'].hist.to), 12) && r.d <= mEnd(FX['price/11110'].hist.to));
  t('서울 종로구 수송동: 1년 안 5건 이상 → 1년 중간값 = 표본', A && S1.length >= 5 && A.card.head.includes(`최근 1년 거래 중간값 ${won(med(S1.map(r => r.p)))}`), [A && A.card.head, S1.length]);
  A = await ask('종로구 행촌동 아파트 시세');
  t('서울 종로구 행촌동: 1년 안 1~4건 → 사례', A && /최근 1년 실제 \d건/.test(A.card.head) && !NO.test(noPick(A.card)), A && A.card.head);
  /* ④ 단독(직거래 포함, 1년 기본) */
  A = await ask('울릉군 단독주택 가격');
  { const H = FX['house/47940'].rt.filter(r => r[7] > 0).sort((a, b) => b[0] - a[0]), fm = A.card.head.match(/(\d{4})\.(\d{2})\.\d{2}~/), fr = fm ? fm[1] + fm[2] : '', R = H.filter(r => String(r[0]).slice(0, 6) >= fr), ndh = R.filter(r => /직거래/.test(r[8] || '')).length;
    const wonK = v => { v = Math.round(v); const e = Math.floor(v / 10000), mm = v % 10000; return e ? `${e.toLocaleString('ko-KR')}억${mm ? ` ${mm.toLocaleString('ko-KR')}만` : ''} 원` : `${mm.toLocaleString('ko-KR')}만 원`; };
    const m = medLo(R.map(r => r[5] > 0 ? r[7] / r[5] : 0));
    t('울릉군 단독: 기본 1년 · 직거래 포함 3.3㎡당 가운데 값 = 표본', /최근 1년 기준/.test(A.card.ex) && !/직거래 제외/.test(A.card.ex) && A.card.ex.includes(`대지 3.3㎡당 가운데 값은 ${wonK(m * 3.3058)}`) && A.card.ex.includes(`직거래 ${ndh}건 포함`), [A.card.ex, wonK(m * 3.3058), ndh]);
    t('울릉군 단독: 목록에 직거래 표기', A.card.ex2.some(r => /직거래/.test(r[0]))); }
  A = await ask('울릉군 빌라 매매 가격');
  t('울릉군 빌라: 직거래 포함 표기·실제 거래', A && A.kind === 'kind_trades' && !/직거래 제외/.test(JSON.stringify(A.card)) && /직거래 \d+건 포함/.test(A.card.head + A.card.ex), A && A.card);
  /* ⑤ 토지 — 개별 거래로 최근 1년 지목별 가운데 값 + 최근 거래 5건 */
  A = await ask('청송군 토지 평당가');
  { const I = FX['tx/land/47750'], tto = String(I.to), f1 = TL.periodFrom(tto, 12);
    const L = Object.values(FX['txrows/land/47750']).flat().map(r => ({ d: String(r[0]), j: r[3], a: r[5], p: r[6], dir: r[7] & 1, sh: r[7] & 2 })).filter(r => r.a > 0 && r.p > 0 && r.d >= f1 && r.d <= tto);
    const by = {}; L.forEach(r => (by[r.j] = by[r.j] || []).push(r)); const j0 = Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
    const ns = by[j0], m = medLo(ns.map(r => r.p / r.a)) * 3.3058;
    const pywL = x => { if (x >= 10) return won(x).replace(/^(\d+)억/, '$1억'); let mm = Math.floor(x), c = Math.round((x - mm) * 10); if (c === 10) { mm++; c = 0; } return `${mm ? mm + '만' : ''}${c ? (mm ? ' ' : '') + c + '천' : ''} 원`; };
    t('청송군 토지: 최근 1년(실제 날짜) 지목별 가운데 값', A && A.kind === 'kind_land' && A.card.head.includes(`최근 1년(${kDate(f1)}~${kDate(tto)} 계약)`) && !/2023년/.test(A.card.head), A && A.card.head);
    { const dn = by[j0].filter(r => r.dir).length, sn = by[j0].filter(r => r.sh).length, inc = [dn ? `직거래 ${dn.toLocaleString('ko-KR')}건` : '', sn ? `지분 ${sn.toLocaleString('ko-KR')}건` : ''].filter(Boolean).join(' · ');
      t('청송군 토지: 가장 많은 지목 3.3㎡당 가운데 값 = 표본(지분 포함 — 산 몫 면적 · 직거래 포함, 대표 12/26 08:18)', A.card.ex.includes(`${j0}(지목) 최근 1년 3.3㎡당 가운데 값은 ${pywL(m)}`) && A.card.ex.includes(`${by[j0].length.toLocaleString('ko-KR')}건${inc ? `(${inc} 포함)` : ''}`) && !/지분 거래 \d+건을 뺀/.test(A.card.ex), [A.card.ex, j0, pywL(m), by[j0].length, inc]); }
    t('청송군 토지: 최근 거래 5건 표 + 더 보기(토지 공용 목록)', A.card.trades[0] && A.card.trades[0].rows.length === 5 && /^trades\/\?k=land&g=47750/.test(A.links[0].href) && A.card.rows.length === 5, A.card.trades[0] && A.card.trades[0].cap);
    t('청송군 토지: "0만 원" 없음', !/(^|[^\d,])0만 원/.test(JSON.stringify(A.card))); }
  A = await ask('울릉군 토지 전(밭) 평당 얼마야');
  t('울릉군 전(밭): 그 지목만 최근 1년', A && A.kind === 'kind_land' && /최근 1년/.test(A.card.head) && /^전 ·/.test(A.card.ex2[0][0]), A && A.card);
  A = await ask('영양군 임야 평당 얼마야');
  t('영양군 임야(개별 거래 자료를 못 받음): 3년 묶음 대신 올해 지목별 값', A && A.kind === 'kind_land' && /2026년 1월 1일~/.test(A.card.head) && !/2023년/.test(A.card.head), A && A.card.head);
  console.log(`asst-sparse-488: ${ok}/${ok + bad}`);
  if (bad) process.exit(1);
})();
