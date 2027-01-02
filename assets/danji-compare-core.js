/* 집예보 '단지 비교 패키지(검증 자료)' — 고른 단지 2~3곳(평형 1개씩)을 나란히 놓는 숫자 묶음(화면·PDF·시험이 같은 함수를 씀)
   대표 2026-12-20 17:23 결정: 비교 패키지를 1차에 판매(29,000원 그대로) — 미래가치 점수 없이 검증된 공공 자료만, PDF 내려받기.
   ─────────────────────────────────────────────────────────────
   ★ 단지마다 숫자는 '단지 리포트(검증 자료)'(assets/danji-report-core.js build)가 만든 결과(R)를 그대로 써요. 여기서는 나란히 놓기·차이(빼기·나누기)·문장 만들기만 해요.
     미래가치 점수·예측·순위는 읽지도 쓰지도 않아요(시험 tools/danji-compare-test.js 가 NO_FV 글자·칸 이름을 검사).
   - '차이 요약'은 사실만: 금액·3.3㎡당 가격·거래 건수·전세가율·준공·역 거리·정비 단계의 차이를 숫자로 적고, 어느 단지를 사라고 권하지 않아요.
   - 자료가 없는 칸은 '미확인'(지어내지 않음). 표본이 적은(최근 1년 3건 미만) 단지는 '표본 적음' 표시.
   window.JDJ_DCMP = { build, load, keysParse, fileName, html, FIELDS, PRODUCT, LET, COLORS } · node require 됨 */
(function (root) {
  'use strict';
  const K = () => root.JDJ_DRPT || (typeof require === 'function' ? require('./danji-report-core.js') : null);
  const PRODUCT = { id: 'danji_pack', name: '단지 비교 패키지(검증 자료)', amount: 14900, tiers: { 2: 14900, 3: 19900 }, min: 2, max: 3 };   // 대표 12/20 18:16 값 변경
  const LET = ['A', 'B', 'C'];
  const COLORS = ['#4338CA', '#0F766E', '#C2410C'];
  /* 결과(C) 맨 위 칸 이름 — 이 목록 밖의 칸은 만들지 않아요(시험이 확인) */
  const FIELDS = ['v', 'product', 'issued', 'items', 'period', 'table', 'periods', 'diff', 'trend', 'rent', 'life', 'redev', 'checklist', 'sources', 'limits', 'notes', 'file'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MISS = '미확인';
  const LOST = { t: '확인 못 함', sub: '자료를 불러오지 못했어요' };   // 못 받은 것을 '계약 없음'·'없음'으로 적지 않음(2027-01-02)
  const dk = m => m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.round(m / 10) * 10 + 'm';
  const pct1 = v => Math.round(v * 10) / 10;
  const sgn = v => (v > 0 ? '+' : '') + v;
  /* 조사 붙이기(받침 따라 은/는·이/가·으로/로·이에요/예요·과/와) — 끝 괄호는 건너뛰고, 숫자는 읽는 소리로(1 일·3 삼·6 육·7 칠·8 팔·0 영) */
  function jong(w) {
    let s = String(w == null ? '' : w).trim(); while (/\)$/.test(s)) s = s.replace(/\s*\([^()]*\)$/, '');
    const ch = s[s.length - 1]; if (!ch) return 0; const c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28;
    if (/[0-9]/.test(ch)) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][+ch];
    return 0;
  }
  function J(w, p) {
    const j = jong(w), has = j > 0;
    const m = { '은': has ? '은' : '는', '는': has ? '은' : '는', '이': has ? '이' : '가', '가': has ? '이' : '가', '으로': has && j !== 8 ? '으로' : '로', '로': has && j !== 8 ? '으로' : '로', '이에요': has ? '이에요' : '예요', '예요': has ? '이에요' : '예요', '과': has ? '과' : '와', '와': has ? '과' : '와' };
    return String(w) + (m[p] || p);
  }

  /** 내려받는 파일 이름: 집예보_단지비교_단지A_단지B(_단지C)_YYYYMMDD.pdf */
  function fileName(apts, ymd) { return `집예보_단지비교_${(apts || []).map(a => String(a || '단지').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 16) || '단지').join('_')}_${ymd}.pdf`; }
  /** 주문 키 목록 → [{sd, code, dong, apt, band}] (하나라도 못 읽으면 null) */
  function keysParse(ks) { const a = (ks || []).map(k => typeof k === 'string' ? K().keyParse(k) : k); return a.length && a.every(Boolean) ? a : null; }

  /** 평형 표시 */
  const bandText = d => d.pyeong ? `${d.pyeong}평형` : d.band;
  const bandSub = d => d.pyeong ? `공급 ${Math.round(d.sup * 10) / 10}㎡ · 전용 ${d.area}㎡` : `전용 ${d.area}㎡ · 평형 확인 중`;

  /** list = [R(단지 리포트 결과)…] 2~3개 · opt = { now } → C | { err, msg } */
  function build(list, opt) {
    opt = opt || {}; const k = K();
    if (!Array.isArray(list) || list.length < PRODUCT.min || list.length > PRODUCT.max) return { err: 'count', msg: `단지 ${PRODUCT.min}~${PRODUCT.max}곳을 골라 주세요.` };
    const bad = list.findIndex(R => !R || R.err);
    if (bad >= 0) return { err: 'item', msg: `${LET[bad]} 단지: ${(list[bad] && list[bad].msg) || '자료를 찾지 못했어요.'}` };
    const seen = new Set();
    for (const R of list) { const id = `${R.danji.code}|${R.danji.dong}|${R.danji.apt}|${R.danji.band}`; if (seen.has(id)) return { err: 'dup', msg: '같은 단지·평형을 두 번 골랐어요. 다른 단지를 골라 주세요.' }; seen.add(id); }
    const I = k.kst(opt.now), won = k.won, man = k.manTxt;
    const items = list.map((R, i) => ({ id: LET[i], color: COLORS[i], name: R.danji.apt, R }));
    const C = { v: 1, product: PRODUCT.id, notes: [] };
    C.issued = { text: I.text, ymd: I.ymd, ko: I.ko };
    C.items = items;
    C.file = fileName(items.map(x => x.name), I.ymd);
    /* 기간: 단지마다 같은 공개 자료면 한 줄, 다르면 단지별로 */
    const labels = [...new Set(items.map(x => x.R.period.label))], gots = items.map(x => x.R.period.got).filter(Boolean).sort();
    C.period = { same: labels.length === 1, label: labels.length === 1 ? labels[0] : '', each: items.map(x => ({ id: x.id, label: x.R.period.label, end: x.R.period.end, endKo: x.R.period.endKo })), got: gots[0] || '', gotKo: items[0].R.period.gotKo,
      note: [...new Set(items.map(x => x.R.period.note).filter(Boolean))].join(' ') };

    /* ---------- 1) 한눈에 비교표 ---------- */
    const row = (key, f, note) => ({ k: key, cells: items.map(x => f(x.R, x) || { t: MISS }), note: note || '' });
    const T = [];
    T.push(row('위치', R => ({ t: `${R.danji.sgg} ${R.danji.dong}`, sub: R.danji.sido })));
    T.push(row('평형(공급·전용)', R => ({ t: bandText(R.danji), sub: bandSub(R.danji) })));
    T.push(row('준공 연도', R => R.danji.built ? { t: `${R.danji.built}년`, sub: `발행 연도 기준 약 ${+I.ymd.slice(0, 4) - R.danji.built}년 지남` } : { t: MISS, sub: '전월세 자료에 준공 연도가 없어요' }));
    T.push(row('최근 1년 거래 중간값', R => { const s = R.sum12; return s.n ? { t: won(s.med), bold: true, sub: `${s.n}건${s.few ? ' · 표본 적음' : ''}${s.nDirect ? ` · 직거래 ${s.nDirect}건 포함` : ''}` } : { t: '거래 없음', sub: '최근 1년 이 평형 매매 없음' }; }));
    T.push(row('3.3㎡당 가격(평형 기준)', R => { const s = R.sum12; return s.nSup ? { t: man(s.medPpaSup), sub: `공급면적 기준 · ${s.nSup}건 중간값` } : { t: s.n ? '평형 확인 중' : '-', sub: s.n ? '공급면적 자료 확인 중' : '' }; }, '3.3㎡당 가격은 보통 평형(공급면적)으로 말해요.'));
    T.push(row('3.3㎡당(전용 기준)', R => { const s = R.sum12; return s.n ? { t: man(s.medPpa), sub: '전용면적 기준 중간값' } : { t: '-' }; }));
    T.push(row('최근 1년 최고가', R => R.sum12.hi ? { t: won(R.sum12.hi.amt), sub: `${R.sum12.hi.date} · ${R.sum12.hi.floor == null ? '-' : R.sum12.hi.floor + '층'}` } : { t: '-' }));
    T.push(row('최근 1년 최저가', R => R.sum12.lo ? { t: won(R.sum12.lo.amt), sub: `${R.sum12.lo.date} · ${R.sum12.lo.floor == null ? '-' : R.sum12.lo.floor + '층'}` } : { t: '-' }));
    T.push(row('자료에 있는 가장 높은 거래', R => R.allTime ? { t: won(R.allTime.amt), sub: `${R.allTime.date} · 전용 ${R.allTime.area}㎡ (${R.allTime.fromKo}부터 집계)` } : { t: MISS }));
    T.push(row('전세가율', R => R.jr ? { t: R.jr.pct + '%', sub: `${R.jr.atKo} · 매매 ${won(R.jr.s)} · 전세 ${won(R.jr.j)}` } : (R.miss && R.miss.rent ? LOST : { t: '자료 없음', sub: '같은 달 매매·전세 계약이 함께 있어야 계산돼요' })));
    T.push(row('전세 보증금 중간값(신규 계약)', R => R.rent && R.rent.jNew && R.rent.jNew.n ? { t: won(R.rent.jNew.med), sub: `최근 1년 ${R.rent.jNew.n}건` } : (R.rent ? { t: '계약 없음', sub: '최근 1년 없음' } : R.miss && R.miss.rent ? LOST : { t: '계약 없음', sub: '최근 3년 자료에 없음' })));
    T.push(row('전세 보증금 중간값(갱신 계약)', R => R.rent && R.rent.jRenew && R.rent.jRenew.n ? { t: won(R.rent.jRenew.med), sub: `최근 1년 ${R.rent.jRenew.n}건` } : (R.rent ? { t: '계약 없음', sub: '최근 1년 없음' } : R.miss && R.miss.rent ? LOST : { t: '계약 없음', sub: '최근 3년 자료에 없음' })));
    T.push(row('월세(보증금 / 월세 중간값)', R => R.rent && R.rent.nM ? { t: `${won(R.rent.medMd)} / ${R.rent.medMm.toLocaleString('ko-KR')}만 원`, sub: `최근 1년 ${R.rent.nM}건` } : (R.rent ? { t: '계약 없음', sub: '최근 1년 없음' } : R.miss && R.miss.rent ? LOST : { t: '계약 없음', sub: '최근 3년 자료에 없음' })));
    T.push(row('가까운 지하철역', R => { const L = R.life; if (L.st.length) { const s = L.st[0]; return { t: `${s.n}${s.ln ? `(${s.ln})` : ''}`, sub: `직선 ${dk(s.m)} · 걸어서 약 ${s.w}분(추정)` }; } if (L.stFar) return { t: '1.5km 안에 없음', sub: `가장 가까운 ${L.stFar.n} 직선 ${dk(L.stFar.m)}` }; return L.miss.indexOf('지하철역') < 0 ? { t: '5km 안에 없음', sub: '직선 5km 안에 지하철역이 없어요' } : { t: MISS }; }));
    T.push(row('재건축·정비 단계', R => { const Z = R.redev; return Z.found ? { t: Z.zone.stName, sub: `${Z.zone.name} ${Z.zone.type} · 10단계 중 ${Z.zone.st}단계 (${Z.asofKo} 기준)` } : Z.covered ? { t: '진행 중 사업 확인 안 됨', sub: `서울시 정비사업 추진현황 ${Z.asofKo} 기준` } : Z.miss ? LOST : { t: MISS, sub: '정비 단계 자료는 서울만 있어요' }; }));
    T.push(row('같은 시·군·구 입주 예정', R => R.supply ? (R.supply.rows.length ? { t: `${R.supply.total.toLocaleString('ko-KR')}세대`, sub: `${R.danji.sgg} · 앞으로 24개월 · ${R.supply.rows.length}개 단지` } : { t: '공고 없음', sub: `${R.danji.sgg} · 청약홈 공고 기준` }) : { t: MISS }));
    C.table = T;

    /* ---------- 기간별 건수·중간값(1·3·6·12개월) ---------- */
    C.periods = [1, 3, 6, 12].map((m, j) => ({ m, cells: items.map(x => { const p = x.R.periods[j]; return { n: p.n, nDirect: p.nDirect, med: p.med, medPpa: p.medPpa, medPpaSup: p.medPpaSup, nSup: p.nSup, span: p.span }; }) }));

    /* ---------- 가격·거래량 흐름(최근 3년) — 달을 맞춰 겹쳐 그림 ---------- */
    const months = [...new Set([].concat(...items.map(x => x.R.trend.months)))].sort();
    C.trend = { months, series: items.map(x => { const t = x.R.trend, at = m => t.months.indexOf(m);
      return { id: x.id, color: x.color, name: x.name, ppa: months.map(m => at(m) >= 0 ? (t.ppa[at(m)] || 0) : 0), cnt: months.map(m => at(m) >= 0 ? (t.cnt[at(m)] || 0) : 0), few: months.map(m => at(m) >= 0 ? !!t.few[at(m)] : false),
        total: t.total, n12: t.n12, prev12: t.prev12, sggName: t.sggName }; }),
      pending: [...new Set(items.map(x => x.R.trend.pending).filter(Boolean))][0] || '' };
    /* 3년 전과 지금(그래프 첫 3개월·마지막 3개월 안의 값) — 지나간 실거래의 변화(앞날을 뜻하지 않음) */
    C.trend.series.forEach(s => {
      const first = s.ppa.findIndex(v => v > 0), lastI = (() => { for (let i = s.ppa.length - 1; i >= 0; i--) if (s.ppa[i] > 0) return i; return -1; })();
      s.chg = first >= 0 && first <= 2 && lastI >= s.ppa.length - 3 && lastI > first ? { from: months[first], to: months[lastI], a: s.ppa[first], b: s.ppa[lastI], pct: pct1((s.ppa[lastI] - s.ppa[first]) / s.ppa[first] * 100) } : null;
    });

    /* ---------- 전세·월세 ---------- */
    C.rent = items.map(x => { const R = x.R; return { id: x.id, jr: R.jr, label: R.rent ? R.rent.label : '', has: !!R.rent, lost: !!(R.miss && R.miss.rent), nJ: R.rent ? R.rent.nJ : 0, nM: R.rent ? R.rent.nM : 0, medJ: R.rent ? R.rent.medJ : 0, medMd: R.rent ? R.rent.medMd : 0, medMm: R.rent ? R.rent.medMm : 0,
      jNew: R.rent ? R.rent.jNew : null, jRenew: R.rent ? R.rent.jRenew : null, newN: R.rent ? R.rent.newN : 0, renewN: R.rent ? R.rent.renewN : 0, recent: R.rent ? R.rent.recent.slice(0, 3) : [] }; });

    /* ---------- 생활환경(같은 줄끼리) ---------- */
    const LK = [['지하철역', '교통 · 지하철역'], ['버스 정류장', '교통 · 버스 정류장'], ['배정 초등학교', '학교 · 배정 초등학교'], ['가까운 중학교', '학교 · 가까운 중학교'], ['가까운 고등학교', '학교 · 가까운 고등학교'], ['학원·교습소', '학원·교습소'], ['병원·의원', '병원·의원'], ['공원', '공원'], ['대형마트·백화점', '상권 · 대형마트·백화점']];
    C.life = { rows: LK.map(([key, label]) => ({ k: label, cells: items.map(x => {
      const L = x.R.life;
      if (key === '지하철역') { if (L.st.length) return { t: L.st.map(s => `${s.n}${s.ln ? `(${s.ln})` : ''} 직선 ${dk(s.m)} · 걸어서 약 ${s.w}분(추정)`).join('\n') }; if (L.stFar) return { t: `직선 1.5km 안에 없음 · 가장 가까운 ${L.stFar.n} ${dk(L.stFar.m)}` }; return L.miss.indexOf('지하철역') < 0 ? { t: '직선 5km 안에 지하철역 없음' } : { t: MISS }; }
      if (key === '버스 정류장') return { t: MISS, sub: '이번 판에 넣지 않았어요(지도 화면에서 확인)' };
      const r = L.rows.find(y => y.k === key); return r ? { t: r.v } : { t: MISS };
    }) })), prec: items.map(x => ({ id: x.id, prec: x.R.life.prec })), src: [...new Set(items.map(x => x.R.life.lifeSrc).filter(Boolean))].join(' / '), stSrc: [...new Set(items.map(x => x.R.life.stSrc).filter(Boolean))].join(' / ') };
    items.forEach(x => { if (x.R.life.prec === 'dong') C.notes.push(`${x.id} ${x.name}: 정확한 좌표가 자료에 없어 같은 동 아파트 단지들의 가운데 위치로 거리를 어림했어요.`); if (!x.R.life.prec) C.notes.push(`${x.id} ${x.name}: ${x.R.miss && x.R.miss.xy ? '위치 자료를 불러오지 못해' : '위치 자료가 없어'} 생활환경 거리를 계산하지 못했어요.`); });

    /* ---------- 정비·입주 ---------- */
    C.redev = items.map(x => ({ id: x.id, name: x.name, sgg: x.R.danji.sgg, redev: x.R.redev, supply: x.R.supply }));

    /* ---------- 2) 차이 요약(사실만) ---------- */
    C.diff = diffLines(items, k);

    C.checklist = CHECK_CMP.concat(k.CHECK);
    /* 출처: 단지별 출처를 합쳐 같은 것은 한 번만 */
    const src = new Map(); items.forEach(x => x.R.sources.filter(s => !/인구|구 평균/.test(s.use)).forEach(s => { const kk = s.t; if (!src.has(kk)) src.set(kk, Object.assign({}, s, { use: s.use.replace(/·비교 단지$/, ''), for: [x.id] })); else { const o = src.get(kk); if (o.for.indexOf(x.id) < 0) o.for.push(x.id); if (s.at && o.at.indexOf(s.at) < 0) o.at = o.at ? o.at + ' / ' + s.at : s.at; } }));
    C.sources = [...src.values()];
    C.limits = LIMITS_CMP.concat(k.LIMITS);
    return C;
  }

  /** 차이 요약 문장들 — 숫자 차이만(권유·앞날 없음). 각 줄 { k: 항목, t: 문장 } */
  function diffLines(items, k) {
    const won = k.won, man = k.manTxt, out = [], nm = x => `${x.id} ${x.name}`;
    const list = (arr, f, p) => { const a = arr.map(f), t = a.length > 1 ? a.slice(0, -1).join(', ') + ', ' + a[a.length - 1] : a[0] || ''; return p ? J(t, p) : t; };
    const withN = items.filter(x => x.R.sum12.n > 0), few = items.filter(x => x.R.sum12.n > 0 && x.R.sum12.few);
    const bandsDiffer = new Set(items.map(x => x.R.danji.pyeong ? 'p' + x.R.danji.pyeong : 'b' + x.R.danji.band)).size > 1;
    /* 거래 금액 */
    if (withN.length >= 2) {
      const s = withN.slice().sort((a, b) => b.R.sum12.med - a.R.sum12.med), hi = s[0], lo = s[s.length - 1], d = hi.R.sum12.med - lo.R.sum12.med;
      out.push({ k: '거래 금액', t: d === 0 ? `최근 1년 거래 중간값은 ${withN.map(nm).join(' · ')} 모두 ${J(won(hi.R.sum12.med), '으로')} 같아요.`
        : `최근 1년 거래 중간값은 ${list(s, x => `${nm(x)} ${won(x.R.sum12.med)}`, '이에요')}. 가장 높은 ${hi.id}와 가장 낮은 ${lo.id}의 차이는 ${J(won(d), '이에요')}(${lo.id} 기준 ${pct1(d / lo.R.sum12.med * 100)}%).${bandsDiffer ? ' 고른 평형이 서로 달라 총액보다 아래 3.3㎡당 가격으로 견주는 편이 공정해요.' : ''}` });
    }
    /* 평당가 — 모두 평형 기준이 있으면 평형 기준, 아니면 전용 기준 */
    if (withN.length >= 2) {
      const sup = withN.every(x => x.R.sum12.nSup > 0), v = x => sup ? x.R.sum12.medPpaSup : x.R.sum12.medPpa;
      const s = withN.slice().sort((a, b) => v(b) - v(a)), hi = s[0], lo = s[s.length - 1], d = v(hi) - v(lo);
      out.push({ k: '3.3㎡당 가격', t: `${sup ? '평형(공급면적) 기준 3.3㎡당 가격' : '전용면적 기준 3.3㎡당 값'}은 ${list(s, x => `${nm(x)} ${man(v(x))}`, '이에요')}. 가장 높은 곳과 낮은 곳의 차이는 ${J(man(d), '이에요')}(${pct1(d / v(lo) * 100)}%).${sup ? '' : ' 공급면적을 아직 확인하지 못한 단지가 있어 전용면적 기준으로 견줬어요.'}` });
    }
    if (items.length - withN.length > 0) out.push({ k: '거래 없음', t: `${J(items.filter(x => !x.R.sum12.n).map(nm).join(' · '), '은')} 최근 1년 이 평형 매매가 없어 금액 비교에서 뺐어요.` });
    /* 거래 건수 */
    out.push({ k: '거래 건수', t: `최근 1년 거래(직거래 포함)는 ${list(items, x => `${nm(x)} ${x.R.sum12.n}건`, '이에요')}.${few.length ? ` ${J(few.map(nm).join(' · '), '은')} 3건 미만이라 중간값이 한두 건 거래로 크게 흔들려요.` : ''}` });
    /* 3년 동안의 변화(지나간 실거래) */
    const T = items.map(x => { const t = x.R.trend, f = t.ppa.findIndex(v => v > 0); let l = -1; for (let i = t.ppa.length - 1; i >= 0; i--) if (t.ppa[i] > 0) { l = i; break; } return f >= 0 && f <= 2 && l >= t.ppa.length - 3 && l > f ? { x, a: t.ppa[f], b: t.ppa[l], fm: t.months[f], lm: t.months[l] } : null; }).filter(Boolean);
    if (T.length >= 2) out.push({ k: '지난 3년 변화', t: `그래프 처음과 마지막의 3.3㎡당 값(전용 기준, 3개월 중간값)을 견주면 ${list(T, o => `${nm(o.x)} ${sgn(pct1((o.b - o.a) / o.a * 100))}%(${k.ymKo(o.fm)} ${man(o.a)} → ${k.ymKo(o.lm)} ${man(o.b)})`, '이에요')}. 지나간 실거래의 변화이고 앞으로의 가격을 뜻하지 않아요.` });
    /* 전세가율 */
    const Jr = items.filter(x => x.R.jr);
    if (Jr.length >= 2) {
      const s = Jr.slice().sort((a, b) => b.R.jr.pct - a.R.jr.pct);
      out.push({ k: '전세가율', t: `전세가율은 ${list(s, x => `${nm(x)} ${x.R.jr.pct}%`, '로')} 가장 높은 곳과 낮은 곳이 ${pct1(s[0].R.jr.pct - s[s.length - 1].R.jr.pct)}%p 차이 나요. 매매와 전세 3개월 중간값의 차이는 ${list(s, x => `${x.id} ${won(x.R.jr.s - x.R.jr.j)}`, '이에요')}.` });
    } else if (Jr.length === 1) out.push({ k: '전세가율', t: `전세가율은 ${nm(Jr[0])}만 ${Jr[0].R.jr.pct}%로 확인돼요. ${items.some(x => !x.R.jr && x.R.miss && x.R.miss.rent) ? '나머지는 전월세 자료를 불러오지 못했거나 같은 달 매매·전세 계약이 함께 있지 않아' : '나머지는 같은 달 매매·전세 계약이 함께 있지 않아'} 계산되지 않았어요.` });
    /* 준공 */
    const B = items.filter(x => x.R.danji.built);
    if (B.length >= 2) { const s = B.slice().sort((a, b) => a.R.danji.built - b.R.danji.built); out.push({ k: '준공 연도', t: `준공 연도는 ${list(s, x => `${nm(x)} ${x.R.danji.built}년`, '이에요')}(가장 오래된 곳과 새로운 곳이 ${s[s.length - 1].R.danji.built - s[0].R.danji.built}년 차이).` }); }
    /* 역 */
    if (items.some(x => x.R.life.st.length)) out.push({ k: '지하철역', t: `가장 가까운 지하철역(직선 거리)은 ${list(items, x => x.R.life.st.length ? `${nm(x)} ${x.R.life.st[0].n} ${dk(x.R.life.st[0].m)}` : `${nm(x)} ${x.R.life.stFar ? '1.5km 안에 없음' : '확인 안 됨'}`, '이에요')}.` });
    /* 정비 단계 */
    const Z = items.filter(x => x.R.redev.found);
    if (Z.length) out.push({ k: '재건축·정비', t: `${list(Z, x => `${J(nm(x), '은')} '${x.R.redev.zone.stName}' 단계(10단계 중 ${x.R.redev.zone.st}단계)`, '로')} 서울시 정비사업 자료에 있어요.${items.length > Z.length ? ' ' + list(items.filter(x => !x.R.redev.found), x => `${J(nm(x), '은')} ${x.R.redev.covered ? '진행 중 사업이 확인되지 않아요' : '정비 단계 자료가 없는 지역이에요(미확인)'}`) + '.' : ''}` });
    out.push({ k: '읽는 법', t: '이 요약은 공공 자료 숫자를 나란히 놓은 것이에요. 어느 단지를 사거나 팔라는 뜻이 아니에요. 층·동·향·수리 상태와 지금 나온 매물 가격은 따로 확인해 주세요.' });
    return out;
  }

  const CHECK_CMP = [
    { t: '같은 기준으로 견주기', d: '평형이 다르면 총액보다 3.3㎡당 가격(평형 기준)로, 기간이 다르면 같은 기간 건수·중간값으로 견줘요. 거래가 3건 미만이면 중간값이 크게 흔들려요.' },
    { t: '단지마다 원본 서류 따로 확인', d: '비교 단지 모두 등기부등본·건축물대장을 따로 떼어 소유자·근저당·위반건축물 여부를 확인해요.' }
  ];
  const LIMITS_CMP = [
    '단지 비교 패키지의 숫자는 단지마다 \'단지 리포트(검증 자료)\'와 같은 계산(같은 공공 자료·같은 기간 규칙)으로 만들었어요. 차이는 그 숫자를 빼고 나눈 값이에요.',
    '세대수·동 수·주차 대수 같은 단지 규모 자료는 이번 판에 넣지 않았어요(준공 연도만).'
  ];

  /* ---------- 웹 열람 HTML — PDF 와 같은 내용·같은 순서 ---------- */
  function html(C) {
    if (!C || C.err) return `<div class="msg err">${esc((C && C.msg) || '비교 리포트를 만들지 못했어요.')}</div>`;
    const k = K(), won = k.won, man = k.manTxt, it = C.items;
    const head = ['항목'].concat(it.map(x => `${x.id} ${x.name}`));
    const tbl = (h, rows) => `<div class="drw"><table class="drt dct"><thead><tr>${h.map((t, i) => `<th${i ? ` style="color:${it[i - 1] ? it[i - 1].color : ''}"` : ''}>${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    const cell = c => `${esc(c.t).replace(/\n/g, '<br>')}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}`;
    const out = [];
    out.push(`<section class="drs drs-cover"><div class="dr-ey">단지 비교 패키지(검증 자료)</div><h2>${it.map(x => esc(x.name)).join(' · ')}</h2>${it.map(x => `<p><b style="color:#fff">${x.id}</b> ${esc(x.R.danji.addr)} · ${esc(bandText(x.R.danji))}(${esc(bandSub(x.R.danji))})${x.R.danji.built ? ` · ${x.R.danji.built}년 준공` : ''}</p>`).join('')}<p class="dr-sub">발행 ${esc(C.issued.ko)}(한국 시간) · ${esc(C.period.gotKo)}까지 신고된 실거래 기준</p></section>`);
    out.push(`<section class="drs"><h3>1. 한눈에 비교</h3>${tbl(head, C.table.map(r => `<tr><td>${esc(r.k)}</td>${r.cells.map(c => `<td class="n">${c.bold ? '<b>' + cell(c) + '</b>' : cell(c)}</td>`).join('')}</tr>`))}<p class="dr-note">기간: ${C.period.same ? esc(C.period.label) : C.period.each.map(e => `${e.id} ${esc(e.label)}`).join(' / ')} · 직거래는 중간값·최고·최저에서 뺐어요. ${esc(k.PYEONG_SAY)}</p></section>`);
    out.push(`<section class="drs"><h3>2. 가격·거래량 흐름(최근 3년)</h3>${svgTrend(C)}${svgVol(C)}<p class="dr-note">선 = 그 달까지 3개월 실거래 3.3㎡당(전용 기준) 중간값, 빈 동그라미 = 3개월 거래 3건 미만. 막대 = 달마다 매매 건수.</p>${tbl(['기간'].concat(it.map(x => `${x.id} ${x.name}`)), C.periods.map(p => `<tr><td>최근 ${p.m}개월</td>${p.cells.map(c => `<td class="n">${c.n}건${c.n ? `<small>중간값 ${esc(won(c.med))}${c.nSup ? ` · 평형 ${esc(man(c.medPpaSup))}` : ''} · 전용 ${esc(man(c.medPpa))}</small>` : ''}</td>`).join('')}</tr>`))}</section>`);
    out.push(`<section class="drs"><h3>3. 차이 요약(사실만)</h3><ul class="dcd">${C.diff.map(d => `<li><b>${esc(d.k)}</b> ${esc(d.t)}</li>`).join('')}</ul></section>`);
    out.push(`<section class="drs"><h3>4. 최근 매매 실거래(단지마다 5건)</h3>${it.map(x => `<h4 style="color:${x.color}">${x.id} ${esc(x.name)} · ${esc(bandText(x.R.danji))}</h4>${x.R.recent.length ? tbl(['계약일', '층', '평형(공급·전용)', '거래 금액', '3.3㎡당 가격(평형/전용)'], x.R.recent.slice(0, 5).map(t => `<tr><td>${esc(t.date)}${t.direct ? '<small>직거래</small>' : ''}</td><td class="n">${t.floor == null ? '-' : t.floor + '층'}</td><td class="n">${t.pyeong ? `${t.pyeong}평형<small>공급 ${Math.round(t.sup * 10) / 10}㎡ · 전용 ${t.area}㎡</small>` : `평형 확인 중<small>전용 ${t.area}㎡</small>`}</td><td class="n"><b>${esc(won(t.amt))}</b></td><td class="n">${t.ppaSup ? esc(man(t.ppaSup)) + `<small>전용 ${esc(man(t.ppa))}</small>` : esc(man(t.ppa)) + '<small>전용 기준</small>'}</td></tr>`)) : '<p class="dr-note">최근 3년 개별 거래가 없어요.</p>'}`).join('')}</section>`);
    out.push(`<section class="drs"><h3>5. 전세·월세 비교</h3>${tbl(['항목'].concat(it.map(x => `${x.id} ${x.name}`)), rentRows(C).map(r => `<tr><td>${esc(r[0])}</td>${r.slice(1).map(c => `<td class="n">${cell(c)}</td>`).join('')}</tr>`))}<p class="dr-note">신규와 갱신은 가격 수준이 달라 따로 적었어요(갱신은 인상 상한이 있어요).</p></section>`);
    out.push(`<section class="drs"><h3>6. 생활환경 비교(보유 자료)</h3>${tbl(['항목'].concat(it.map(x => `${x.id} ${x.name}`)), C.life.rows.map(r => `<tr><td>${esc(r.k)}</td>${r.cells.map(c => `<td class="n">${cell(c)}</td>`).join('')}</tr>`))}<p class="dr-note">거리는 직선 거리, 걸어서 몇 분은 어림값이에요. 미확인 = 이 리포트에 자료가 없음.${C.notes.length ? ' ' + esc(C.notes.join(' ')) : ''}</p></section>`);
    out.push(`<section class="drs"><h3>7. 재건축·정비 단계와 입주 예정</h3>${C.redev.map(z => `<p><b>${z.id} ${esc(z.name)}</b> — ${esc(redevText(z))}<br><small>${esc(supplyText(z))}</small></p>`).join('')}</section>`);
    out.push(`<section class="drs"><h3>8. 계약 전 확인할 점</h3><ol class="drc">${C.checklist.map(c => `<li><b>${esc(c.t)}</b> ${esc(c.d)}</li>`).join('')}</ol></section>`);
    out.push(`<section class="drs"><h3>9. 자료 출처·기준일·한계</h3><ul class="drsrc">${C.sources.map(x => `<li><b>${esc(x.t)}</b>${x.at ? ' · ' + esc(x.at) : ''} — ${esc(x.use)}</li>`).join('')}</ul><ul class="drlim">${C.limits.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`);
    return `<div class="drpt">${out.join('')}</div>`;
  }
  function rentRows(C) {
    const k = K(), won = k.won, M0 = { t: '계약 없음', sub: '최근 3년 자료에 없음' }, mOf = r => r.lost ? LOST : M0;
    return [
      ['전세가율'].concat(C.rent.map(r => r.jr ? { t: r.jr.pct + '%', sub: `${r.jr.atKo} 3개월 중간값` } : r.lost ? LOST : { t: '자료 없음' })),
      ['매매와 전세 차이'].concat(C.rent.map(r => r.jr ? { t: won(r.jr.s - r.jr.j), sub: `매매 ${won(r.jr.s)} · 전세 ${won(r.jr.j)}` } : { t: '-' })),
      ['전세 중간값 · 신규'].concat(C.rent.map(r => !r.has ? mOf(r) : r.jNew && r.jNew.n ? { t: won(r.jNew.med), sub: `${r.jNew.n}건` } : { t: '계약 없음' })),
      ['전세 중간값 · 갱신'].concat(C.rent.map(r => !r.has ? mOf(r) : r.jRenew && r.jRenew.n ? { t: won(r.jRenew.med), sub: `${r.jRenew.n}건` } : { t: '계약 없음' })),
      ['월세 중간값'].concat(C.rent.map(r => !r.has ? mOf(r) : r.nM ? { t: `${won(r.medMd)} / 월 ${r.medMm.toLocaleString('ko-KR')}만 원`, sub: `${r.nM}건` } : { t: '계약 없음' })),
      ['최근 1년 계약 수'].concat(C.rent.map(r => !r.has ? mOf(r) : { t: `전세 ${r.nJ} · 월세 ${r.nM}`, sub: `신규 ${r.newN} · 갱신 ${r.renewN}` })),
      ['기간'].concat(C.rent.map(r => r.has ? { t: r.label.replace(/ · .*$/, '') } : mOf(r)))
    ];
  }
  function redevText(z) {
    const Z = z.redev; if (Z.found) return `${Z.zone.name} ${Z.zone.type} — 지금 '${Z.zone.stName}' 단계(10단계 중 ${Z.zone.st}단계)${Z.zone.hist.length ? ' · ' + Z.zone.hist.map(h => `${h.name} ${h.ko}`).join(' → ') : ''}${Z.zone.old && Z.zone.nw ? ` · 기존 ${Z.zone.old.toLocaleString('ko-KR')}세대 → 계획 ${Z.zone.nw.toLocaleString('ko-KR')}세대` : ''} (${Z.src}, ${Z.asofKo} 기준)`;
    return Z.covered ? `서울시 정비사업 추진현황(${Z.asofKo} 기준)에 이 단지 이름·구역이 없어 진행 중인 재건축·재개발이 확인되지 않아요.` : Z.miss ? '미확인 — 정비 단계 자료를 불러오지 못했어요. 진행 중인 사업이 없다는 뜻이 아니에요.' : '미확인 — 정비 단계 자료는 지금 서울시 자료만 있어요. 시·군·구청 안내에서 확인해 주세요.';
  }
  function supplyText(z) {
    const S = z.supply; if (!S) return '입주 예정 자료: 미확인';
    return S.rows.length ? `${z.sgg} 입주 예정(청약홈 공고, 앞으로 24개월): ${S.rows.map(r => `${r.name} ${r.n.toLocaleString('ko-KR')}세대(${r.ko})`).join(' · ')} — 합계 ${S.total.toLocaleString('ko-KR')}세대` : `${z.sgg}: 청약홈 공고 기준 앞으로 24개월 안 입주 예정 단지가 자료에 없어요(${S.toKo} 자료 기준).`;
  }
  function svgTrend(C) {
    const T = C.trend, n = T.months.length - 1, W = 640, H = 200, Lm = 52, Rm = 10, Tm = 12, Bm = 26;
    const all = [].concat(...T.series.map(s => s.ppa.filter(v => v > 0)));
    if (all.length < 2 || n < 1) return '<p class="dr-note">거래가 적어 가격 흐름 그래프를 그리지 않았어요.</p>';
    const y0 = Math.min(...all) * 0.96, y1 = Math.max(...all) * 1.04, sx = i => Lm + i / n * (W - Lm - Rm), sy = v => Tm + (1 - (v - y0) / (y1 - y0 || 1)) * (H - Tm - Bm);
    const ticks = [y0, (y0 + y1) / 2, y1].map(y => `<text x="${Lm - 6}" y="${sy(y) + 4}" text-anchor="end">${Math.round(y).toLocaleString('ko-KR')}</text><line x1="${Lm}" x2="${W - Rm}" y1="${sy(y)}" y2="${sy(y)}" stroke="#E5E8EB"/>`).join('');
    const xl = [0, Math.round(n / 2), n].map(i => `<text x="${sx(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${K().ymDot(T.months[i])}</text>`).join('');
    const lines = T.series.map(s => { const p = s.ppa.map((v, i) => [i, v]).filter(q => q[1] > 0); if (!p.length) return ''; return `<path d="${p.map((q, j) => (j ? 'L' : 'M') + sx(q[0]).toFixed(1) + ' ' + sy(q[1]).toFixed(1)).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2"/>` + p.map(q => `<circle cx="${sx(q[0]).toFixed(1)}" cy="${sy(q[1]).toFixed(1)}" r="2.6" fill="${s.few[q[0]] ? '#fff' : s.color}" stroke="${s.color}" stroke-width="1.3"/>`).join(''); }).join('');
    const leg = T.series.map(s => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:10px"><i style="display:inline-block;width:14px;height:3px;background:${s.color}"></i>${esc(s.id + ' ' + s.name)}</span>`).join('');
    return `<svg class="dr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 3년 3.3㎡당 실거래 중간값 비교(만원)"><g font-size="11" fill="#6B7684">${ticks}${xl}</g>${lines}</svg><p class="dr-note">${leg}</p>`;
  }
  function svgVol(C) {
    const T = C.trend, n = T.months.length, W = 640, H = 120, Lm = 52, Rm = 10, Tm = 8, Bm = 22, mx = Math.max(1, ...[].concat(...T.series.map(s => s.cnt)));
    if (!T.series.some(s => s.total)) return '';
    const gw = (W - Lm - Rm) / n, bw = Math.max(1, (gw - 2) / T.series.length);
    const bars = T.series.map((s, j) => s.cnt.map((c, i) => c > 0 ? `<rect x="${(Lm + i * gw + 1 + j * bw).toFixed(1)}" y="${(Tm + (1 - c / mx) * (H - Tm - Bm)).toFixed(1)}" width="${bw.toFixed(1)}" height="${((c / mx) * (H - Tm - Bm)).toFixed(1)}" fill="${s.color}" opacity="${T.pending && T.months[i] === T.pending ? 0.4 : 0.85}"/>` : '').join('')).join('');
    return `<svg class="dr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 매매 거래 건수 비교"><g font-size="11" fill="#6B7684"><text x="${Lm - 6}" y="${Tm + 8}" text-anchor="end">${mx}건</text><text x="${Lm - 6}" y="${H - Bm}" text-anchor="end">0</text><text x="${Lm}" y="${H - 6}">${K().ymDot(T.months[0])}</text><text x="${W - Rm}" y="${H - 6}" text-anchor="end">${K().ymDot(T.months[n - 1])}</text></g><line x1="${Lm}" x2="${W - Rm}" y1="${H - Bm}" y2="${H - Bm}" stroke="#D1D6DB"/>${bars}</svg>`;
  }

  /** 브라우저: 키 목록 → Promise<C> (단지마다 단지 리포트 자료를 불러와 나란히) */
  async function load(keys, opt) {
    const ks = keysParse(keys); if (!ks) return { err: 'key', msg: '단지 정보를 읽지 못했어요.' };
    const list = await Promise.all(ks.map(x => K().load(x, opt).catch(() => ({ err: 'load', msg: '실거래 자료를 불러오지 못했어요.' }))));
    return build(list, opt);
  }

  const API = { build, load, keysParse, fileName, html, rentRows, redevText, supplyText, bandText, bandSub, FIELDS, PRODUCT, LET, COLORS, MISS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_DCMP = API;
})(typeof window !== 'undefined' ? window : globalThis);
