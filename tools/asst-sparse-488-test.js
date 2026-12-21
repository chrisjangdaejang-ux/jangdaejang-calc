/* calc #488 — 거래가 적은 지역(군 지역) 시세 질문이 '숫자를 만들지 않았어요'로 끝나던 것(운영 12/21 17:40 '영양군 아파트 시세 알려줘' → "최근 3개월에 2건뿐 … 숫자를 만들지 않았어요").
   고친 뒤: 3개월 → 6개월 → 1년 → 3년으로 넓혀 처음으로 10건이 되는 기간의 중간값·전용 3.3㎡당 값 + 실제 날짜 기간 + 직거래 건수 + 실제 최근 거래 5건
   + 기간별(1·3·6개월·1·3년) 건수 표 + [최근 거래 더 보기](공용 trades/). AI 켜진 경로(market_lookup 도구)도 같은 함수를 씀.
   자료: 공개 jangdaejang-data 파일에서 잘라 온 표본(tools/sparse-488-fixture.json — 영양군·청송군·울릉군, 지번 칸은 지움). 숫자는 표본에서 직접 다시 계산해 대조.
   실행: node tools/asst-sparse-488-test.js */
const MK = require('../assets/asst-market.js');
const K = require('../assets/asst-kind.js');
const TL = require('../assets/trade-list.js');
const RT = require('../assets/asst-rule-tools.js');
const B = require('../assets/bjd.json');
const FX = require('./sparse-488-fixture.json');
let ok = 0, bad = 0;
const t = (name, c, why) => { if (c) ok++; else { bad++; console.log('실패:', name, why === undefined ? '' : JSON.stringify(why).slice(0, 400)); } };
const E = { bjd: async () => B, regionFind: MK.regionFind, sggName: g => B.g[g], loadPrice: async g => FX['price/' + g] || null, loadRent: async g => FX['rent/' + g] || null, loadDoc: async (f, g) => FX[f + '/' + g] || null };
const ask = async q => (K.kindQ(q) ? await K.kindAnswer(q, E, '20261221') : null) || await MK.answer(q, E);
const won = v => { v = Math.round(v); const e = Math.floor(v / 10000), m = v % 10000; return e && m ? `${e}억 ${m.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${m.toLocaleString('ko-KR')}만 원`; };
const med = a => { const x = a.slice().sort((p, q) => p - q), n = x.length; return n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
const NO = /숫자를 만들지|대표하지 못해|가까운 구로 물어/;
/** 표본에서 직접: 매매 거래 [날짜, 전용, 층, 금액, 직거래] */
const saleRows = g => FX['price/' + g].units.flatMap(u => (u[11] || []).map(r => ({ d: String(r[0]), a: r[1], p: r[3], dir: r[4] === 1 }))).sort((a, b) => b.d.localeCompare(a.d));
const mEnd = ym => ym + String(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(4, 6), 0)).getUTCDate());
const kDate = d => `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월 ${+d.slice(6)}일`;
(async () => {
  /* ① 영양군 아파트 — 운영에서 고장 난 질문 그대로 */
  let A = await ask('영양군 아파트 시세 알려줘');
  const rows = saleRows('47760'), to = mEnd(FX['price/47760'].hist.to);
  t('영양군: 숫자 안 만듦으로 끝나지 않음', A && A.kind === 'region_sale' && !NO.test(JSON.stringify(A.card)), A && A.card);
  let pick = null; for (const mo of [3, 6, 12, 36]) { const fr = TL.periodFrom(to, mo), R = rows.filter(r => r.d >= fr && r.d <= to); if (R.length >= 10) { pick = { mo, fr, R }; break; } }
  if (!pick) { const fr = TL.periodFrom(to, 36); pick = { mo: 36, fr, R: rows.filter(r => r.d >= fr && r.d <= to) }; }
  t('영양군: 최근 3개월이 적어 기간을 넓힘', A.sparse && A.sparse.mo === pick.mo && pick.mo > 3, [A.sparse, pick.mo]);
  t('영양군: 중간값 = 표본 그 기간 거래 중간값(직거래 포함)', A.card.head.includes(won(med(pick.R.map(r => r.p)))), [A.card.head, won(med(pick.R.map(r => r.p)))]);
  t('영양군: 기간은 실제 날짜(시작·끝 일까지)', A.card.ex.includes(`${kDate(pick.fr)} ~ ${kDate(to)} 계약`), A.card.ex);
  const nd = pick.R.filter(r => r.dir).length;
  t('영양군: 건수·직거래 건수 표기', A.card.ex.includes(`${pick.R.length}건${nd ? `(직거래 ${nd}건 포함)` : ''}`), A.card.ex);
  t('영양군: 전용 3.3㎡당 중간값 칸', A.card.nums.some(n => /3\.3㎡당/.test(n.k) && /만 원/.test(n.v)));
  t('영양군: 실제 최근 거래 5건 줄(날짜·단지·면적·층·금액, 직거래 표시 — AI 경로에도 넘김)', A.card.rows.length === 5 && A.card.rows[0][0].startsWith(TL.dateKo(rows[0].d)) && A.card.rows[0][1] === won(rows[0].p) && A.card.rows.every(r => /전용 [\d.]+㎡/.test(r[0]) && /층/.test(r[0])) && A.card.rows.some(r => /직거래/.test(r[0])), A.card.rows);
  const tb = A.card.trades && A.card.trades[1];
  t('영양군: 화면 최근 계약 5건 표(공용 표 — 다른 답과 같은 칸)', tb && tb.rows.length === 5 && /최근 계약 5건/.test(tb.cap) && JSON.stringify(tb.rows[0]).includes(TL.dateKo(rows[0].d)) && !A.card.ex2, tb);
  t('영양군: 거래가 적다고 정직하게 안내', /거래가 적어/.test(A.card.ex) && /실제 최근 거래를 함께 보세요/.test(A.card.ex), A.card.ex);
  const st = A.card.trades && A.card.trades[0];
  t('영양군: 기간별 건수 표(1개월·3개월·6개월·1년·3년)', st && st.rows.length === 5 && /^최근 1개월/.test(st.rows[0][0]) && /^최근 3년/.test(st.rows[4][0]), st && st.rows.map(r => r[0]));
  t('영양군: 표 3개월 건수 = 표본', st && st.rows[1][1].startsWith(rows.filter(r => r.d >= TL.periodFrom(to, 3) && r.d <= to).length + '건'), st && st.rows[1]);
  t('영양군: [최근 거래 더 보기] 공용 목록 주소', A.links[0] && TL.HREF_RE.test(A.links[0].href) && /^trades\/\?k=apt&g=47760/.test(A.links[0].href) && /최근 거래 더 보기/.test(A.links[0].t), A.links);
  /* ② AI 켜진 경로 — market_lookup 도구가 같은 답(최근 거래 줄·기간별 건수 줄)을 넘김 */
  const run = RT.make({ mkt: E }).run;
  const x = await run('market', '영양군 아파트 시세');
  t('AI 경로(market_lookup): 같은 중간값·최근 거래·기간별 건수', x.ok && x.value.head === A.card.head && (x.value.rows || []).length === 5 && (x.value.lines || []).some(l => /최근 3년/.test(l)) && !NO.test(JSON.stringify(x.value)), x);
  /* ③ 울릉군 아파트(최근 3개월 0건) · 청송군 84㎡(면적대) */
  A = await ask('울릉군 아파트 시세');
  t('울릉군 아파트: 0건이어도 넓힌 기간 실제 값', A && A.kind === 'region_sale' && /중간값 [\d억, 만]+원이에요/.test(A.card.head) && /최근 3개월 거래가 없어서/.test(A.card.ex) && !NO.test(JSON.stringify(A.card)), A && A.card);
  A = await ask('청송군 아파트 84㎡ 시세');
  const r84 = saleRows('47750').filter(r => r.a > 60 && r.a <= 85.0001), to2 = mEnd(FX['price/47750'].hist.to);
  let p2 = null; for (const mo of [3, 6, 12, 36]) { const fr = TL.periodFrom(to2, mo), R = r84.filter(r => r.d >= fr && r.d <= to2); if (R.length >= 10) { p2 = R; break; } }
  t('청송군 84㎡: 60~85㎡만 · 넓힌 기간 중간값 = 표본', A && /60~85㎡/.test(A.card.head) && p2 && A.card.head.includes(won(med(p2.map(r => r.p)))), [A && A.card.head, p2 && won(med(p2.map(r => r.p)))]);
  /* ④ 전월세: 1~2건이면 '중간값'이라 하지 않고 실제 계약 그대로 · 월세는 넓힌 기간 중간값 */
  A = await ask('영양군 아파트 전세 시세');
  t('영양군 전세(1건): 중간값 대신 실제 계약', A && A.kind === 'region_jeonse' && /건이에요 — 가장 최근 \d{4}년 \d+월 \d+일 전세/.test(A.card.head) && !/중간값/.test(A.card.head) && !NO.test(JSON.stringify(A.card)), A && A.card);
  A = await ask('영양군 아파트 월세 얼마야');
  t('영양군 월세: 넓힌 기간 보증금·월세 중간값 + 최근 계약', A && A.kind === 'region_wolse' && /보증금 .+에 월 \d+만 원이에요/.test(A.card.head) && A.card.rows.length >= 3 && A.card.trades.length === 2 && /년 \d+월 \d+일 ~ /.test(A.card.ex), A && A.card);
  /* ⑤ 다른 종류(단독·토지·빌라) — 군 지역도 실제 자료로 */
  A = await ask('울릉군 단독주택 가격');
  t('울릉군 단독주택: 실제 거래 목록', A && A.kind === 'kind_trades' && A.card.ex2.length >= 3 && /\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2}/.test(A.card.head), A && A.card);
  /* 대표 12/21 09:05 — 직거래도 빼지 않고 모든 거래 그대로(직거래 표기) */
  A = await ask('울릉군 단독주택 가격');
  { const H = FX['house/47940'].rt.filter(r => r[7] > 0).sort((a, b) => b[0] - a[0]), from = A.card.head.match(/(\d{4})\.(\d{2})\.\d{2}~/), fr = from ? from[1] + from[2] : '', R = H.filter(r => String(r[0]).slice(0, 6) >= fr), nd = R.filter(r => /직거래/.test(r[8] || '')).length;
    const u = R.map(r => r[5] > 0 ? r[7] / r[5] : 0).filter(v => v > 0).sort((a, b) => a - b), m = u[Math.floor((u.length - 1) / 2)];
    const wonK = v => { v = Math.round(v); const e = Math.floor(v / 10000), mm = v % 10000; return e ? `${e.toLocaleString('ko-KR')}억${mm ? ` ${mm.toLocaleString('ko-KR')}만` : ''} 원` : `${mm.toLocaleString('ko-KR')}만 원`; };
    t('울릉군 단독: 직거래 빼지 않음 — 3.3㎡당 가운데 값 = 직거래 포함 전체', !/직거래 제외/.test(A.card.ex) && A.card.ex.includes(`대지 3.3㎡당 가운데 값은 ${wonK(m * 3.3058)}`) && A.card.ex.includes(`직거래 ${nd}건 포함`), [A.card.ex, wonK(m * 3.3058), nd]);
    t('울릉군 단독: 목록에 직거래 표기', A.card.ex2.some(r => /직거래/.test(r[0])), A.card.ex2); }
  A = await ask('울릉군 빌라 매매 가격');
  t('울릉군 빌라: 직거래 포함 표기(직거래 제외 문구 없음)', A && !/직거래 제외/.test(JSON.stringify(A.card)) && /직거래 \d+건 포함/.test(A.card.ex), A && A.card.ex);
  A = await ask('청송군 토지 평당가');
  t('청송군 토지: 지목별 3.3㎡당 값 · 기간 실제 날짜', A && A.kind === 'kind_land' && /\d{4}년 \d+월 1일~\d{4}년 \d+월 \d+일 계약/.test(A.card.head), A && A.card.head);
  t('청송군 토지: 만 원 미만 값이 "0만 원"으로 뭉개지지 않음', A && !/(^|[^\d,])0만 원/.test(JSON.stringify(A.card)) && A.card.ex2.some(r => /천 원/.test(r[1])), A && A.card.ex2);
  const pj = FX['land/47750'].pj, j0 = Object.keys(pj).filter(j => pj[j][0] > 0 && pj[j][2] > 0).sort((a, b) => pj[b][0] - pj[a][0])[0];
  t('청송군 토지: 가장 많은 지목 건수 = 표본', A && A.card.ex.includes(`${j0}(지목)`) && A.card.ex.includes(`${pj[j0][0].toLocaleString('ko-KR')}건`), [j0, A && A.card.ex]);
  A = await ask('영양군 임야 평당 얼마야');
  t('영양군 임야: 천 원 단위 값', A && A.kind === 'kind_land' && /3\.3㎡당 가운데 값은 (\d+만 )?\d+천 원|3\.3㎡당 가운데 값은 \d+만 원/.test(A.card.ex), A && A.card.ex);
  A = await ask('울릉군 빌라 매매 가격');
  t('울릉군 빌라: 실제 거래 목록', A && A.kind === 'kind_trades' && A.card.ex2.length >= 1 && !NO.test(JSON.stringify(A.card)), A && A.card);
  console.log(`asst-sparse-488: ${ok}/${ok + bad}`);
  if (bad) process.exit(1);
})();
