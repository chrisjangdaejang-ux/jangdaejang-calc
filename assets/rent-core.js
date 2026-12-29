/* 집예보 '전월세 시세 & 전망' 공통 로직 — jeonse/ 화면과 tools/jeonse-test.js 가 함께 쓴다.
   자료(비공개 엔진 scripts/rent_site.py 가 만듦, 국토교통부 전월세 실거래 그대로 집계):
     jangdaejang-data data/rent/index.json  {v, to, m0, kinds:{a,v,o,d:{n, from, deals}}, sgg:{구코드:{k, js, m60, jr, sup, mig}}}
     rent/sNN.json            아파트 시·도 검색 목록(price/sNN.json 과 같은 모양 → JDJ_MINE.listRow)
     rent/{구}.json · rent/v/{구}.json · rent/o/{구}.json  units 행
       [0 동, 1 이름, 2 평형, 3 지번, 4 전용 중앙, 5 3년 전세 수, 6 3년 월세 수, 7 J, 8 WD, 9 WR, 10 계약 목록, 11 덧붙임]
       J/WD/WR = [시작 칸, 값…] (기준 달 m0, 월별 3개월 중간값 — 전세 보증금 / 월세 보증금 / 월세, 만원, 0 = 계약 없음)
       계약 = [연월일, 전용, 층, 보증금, 월세, 0 신규·1 갱신·2 미기재, (계약기간, 종전 보증금, 종전 월세)]
       덧붙임 = {cv:{r,n,j} 전환율, jr:{r, at, s, j, ns, nj, b} 전세가율, jrs:[시작 칸, ‰…], by 준공, t 유형}
     rent/h/{구}.json 등       전체 기간 [동, 이름, 평형, 지번, J 전체, 전세가율 전체(‰)] (기준 달 rm)
     rent/d/{구}.json         단독·다가구 [동, 면적대, 3년 전세 수, 3년 월세 수, J 전체(기준 rm), WD, WR(기준 m0), 계약면적 중앙]
   여기서는 단순 집계·단위 환산·사용자가 넣은 값의 산수만 한다(추정·예측 없음). */
(function (root) {
  'use strict';
  const M = () => root.JDJ_MINE || (typeof require === 'function' ? require('./mine-core.js') : null);
  const KINDS = [
    { id: 'a', label: '아파트', sub: '' },
    { id: 'v', label: '빌라', full: '빌라(연립·다세대)', sub: 'v/' },
    { id: 'o', label: '오피스텔', sub: 'o/' },
    { id: 'd', label: '단독·다가구', sub: 'd/' }
  ];
  const kindOf = id => KINDS.find(k => k.id === id) || KINDS[0];
  /** HUG 전세보증금반환보증 가입 기준(주택도시보증공사 상품개요): 보증금 + 선순위채권 ≤ 주택가격 × 90%,
      연립·다세대·단독·다가구 주택가격 = 공시가격 × 140%(첫 순위), 선순위채권 ≤ 주택가격 × 60% */
  const HUG = { ratio: 0.9, pub: 1.4, senior: 0.6,
    url: 'https://www.khug.or.kr/hug/web/ig/dr/igdr000001.jsp', name: '주택도시보증공사(HUG) 전세보증금반환보증 상품개요' };

  /** [시작 칸, 값…] → 길이 n 배열(앞은 0으로 채움, 뒤도 0) */
  function arr(a, n) {
    const out = new Array(n).fill(0); if (!Array.isArray(a) || a.length < 2) return out;
    for (let k = 1; k < a.length; k++) { const i = a[0] + k - 1; if (i >= 0 && i < n) out[i] = +a[k] || 0; }
    return out;
  }
  /** 'YYYYMM' 부터 'YYYYMM' 까지 */
  function monthsFrom(a, b) { const m = M(), out = []; if (!a || !b) return out; for (let ym = a; ym <= b; ym = m.ymAdd(ym, 1)) out.push(ym); return out; }
  /** 한 단지·평형의 최근 창(37개월) 시계열: {months, j, wd, wr, jr(0~1)} */
  function series(u, meta) {
    const months = monthsFrom(meta.m0, meta.to), n = months.length, x = (u && u[11]) || {};
    return { months, j: arr(u[7], n), wd: arr(u[8], n), wr: arr(u[9], n), jr: arr(x.jrs, n).map(v => v / 1000) };
  }
  /** 전체 기간(h 파일 행): {months, j, jr} */
  function seriesFull(row, h) {
    if (!row || !h) return null;
    const months = monthsFrom(h.rm, h.to), n = months.length;
    return { months, j: arr(row[4], n), jr: arr(row[5], n).map(v => v / 1000) };
  }
  /** h 파일에서 같은 단지·평형 행 찾기 */
  const histRow = (h, u) => (h && Array.isArray(h.units)) ? h.units.find(r => r[0] === u[0] && r[1] === u[1] && r[2] === u[2] && String(r[3]) === String(u[3])) || null : null;
  /** 최근 값(마지막 3개월 안) {v, at, stale} 또는 null */
  function latest(a, months) {
    const i = M().lastIdx(a); if (i < 0) return null;
    return { v: a[i], at: months[i], stale: i < a.length - 1 };
  }
  /** back 개월 전과 비교(JDJ_MINE.changeBack 그대로 — 그 달 값이 없으면 2달 뒤까지만 찾고, 없으면 null) */
  const change = (a, months, back) => M().changeBack(a, months, back);

  /** 전세가율 위험 표시. r = 0~1. 공식 기준으로 확인한 것은 HUG 보증 가입 기준 90% 하나뿐이라 두 단계만 쓴다 */
  function risk(r) {
    if (!(r > 0)) return null;
    const pct = Math.round(r * 1000) / 10;
    return { pct, over: r >= HUG.ratio, level: r >= HUG.ratio ? 'hi' : 'ok' };
  }
  /** 공시가격(만원) → HUG 보증 가입 가능한 보증금 상한(만원) = 공시가격 × 140% × 90% − 선순위채권 */
  function hugCap(pub, senior) {
    pub = +pub || 0; senior = +senior || 0; if (!(pub > 0)) return null;
    const price = pub * HUG.pub, cap = price * HUG.ratio - senior;
    return { price: Math.round(price), cap: Math.round(cap), seniorOver: senior > price * HUG.senior };
  }
  /** 법정 전환율 상한(보증금 → 월세로 바꿀 때, 계약 중·갱신 때) — 주택: 주택임대차보호법 시행령 제9조(연 10%와 한국은행 기준금리 + 2%p 중 낮은 비율),
      상가: 상가건물 임대차보호법 시행령 제5조(연 12%와 기준금리 × 4.5배 중 낮은 비율). kind 'comm'|'building' 이면 상가, 그 밖(아파트·빌라·오피스텔 주거용·단독)은 주택.
      baseRate: 한국은행 기준금리(%) → { cap(%), rule, law } */
  function convCap(kind, baseRate) {
    const b = +baseRate || 0, comm = kind === 'comm' || kind === 'building';
    const cap = comm ? Math.min(12, Math.round(b * 4.5 * 1e4) / 1e4) : Math.min(10, Math.round((b + 2) * 1e4) / 1e4);
    return { cap, comm, rule: comm ? `연 12%와 기준금리(${b}%) × 4.5배 중 낮은 쪽` : `연 10%와 기준금리(${b}%) + 2%p 중 낮은 쪽`,
      law: comm ? '상가건물 임대차보호법 제12조·시행령 제5조' : '주택임대차보호법 제7조의2·시행령 제9조' };
  }
  /** 전월세 전환율 (월세×12)/(전세 − 월세 보증금). 계산 안 되면 null */
  function convRate(jeon, wDep, wRent) {
    jeon = +jeon || 0; wDep = +wDep || 0; wRent = +wRent || 0;
    return (jeon > wDep && wRent > 0) ? wRent * 12 / (jeon - wDep) : null;
  }
  /** 전세 vs 월세 매달 비용 비교(사용자가 넣은 값만).
      전세는 월세 보증금보다 더 내는 돈(전세 − 월세 보증금)을 전세대출 금리(연 %)로 빌린다고 보고 매달 이자를 비용으로 본다.
      → {gap, jCost, wRent, diff(월세 − 전세 이자, +면 전세가 쌈), cheaper 'j'|'w'|'same', be(손익분기 금리 % = 전환율)} */
  function compare(o) {
    const J = +o.jeon || 0, D = +o.wDep || 0, W = +o.wRent || 0, rate = o.rate === '' || o.rate == null ? null : +o.rate;
    if (!(J > 0) || !(W > 0) || !(J > D)) return null;
    const gap = J - D, be = W * 12 / gap * 100;
    if (rate == null || !isFinite(rate) || rate < 0) return { gap, be, rate: null };
    const jCost = gap * rate / 100 / 12, diff = W - jCost;
    return { gap, be, rate, jCost, wRent: W, diff, cheaper: Math.abs(diff) < 0.5 ? 'same' : diff > 0 ? 'j' : 'w' };
  }
  /** 계약 목록 → 보기 좋은 모양(최신순 그대로) */
  const CT = ['신규', '갱신', ''];
  function deals(u) {
    return (Array.isArray(u && u[10]) ? u[10] : []).map(t => {
      const s = String(t[0]);
      return { ymd: t[0], date: `${s.slice(0, 4)}.${s.slice(4, 6)}` + (s.slice(6, 8) !== '00' ? '.' + s.slice(6, 8) : ''), area: t[1], floor: t[2],
        dep: t[3], rent: t[4], jeonse: !(t[4] > 0), ct: CT[t[5]] || '', term: t[6] || '', pre: t[7] != null ? t[7] : null, preRent: t[8] != null ? t[8] : null };
    });
  }
  /** 한 평형 요약 */
  function summary(u, meta) {
    const t = series(u, meta), x = u[11] || {};
    return { t, j: latest(t.j, t.months), wd: latest(t.wd, t.months), wr: latest(t.wr, t.months),
      ch1: change(t.j, t.months, 12), ch3: change(t.j, t.months, 36), nj: u[5], nw: u[6], cv: x.cv || null, jr: x.jr || null, by: x.by || null, type: x.t || '' };
  }
  /** 구 전세 추이(평당 보증금): {months, s} */
  function guSeries(g) {
    if (!g || !g.js || !g.m60) return null;
    const m = M(), n = g.js[0] + g.js.length - 1, months = []; for (let i = 0; i < n; i++) months.push(m.ymAdd(g.m60, i));
    return { months, s: arr(g.js, n) };
  }
  /** 같은 구 건물 목록(빌라·오피스텔): 동 → [건물 묶음] (평형을 묶음) */
  function groupBld(units) {
    const m = new Map();
    for (const u of units || []) {
      const k = [u[0], u[3], u[1]].join('|');
      let d = m.get(k); if (!d) { d = { key: k, dong: u[0], jibun: u[3], name: u[1], bands: [], n: 0 }; m.set(k, d); }
      d.bands.push(u); d.n += (u[5] || 0) + (u[6] || 0);
    }
    for (const d of m.values()) d.bands.sort((a, b) => a[4] - b[4]);
    return m;
  }
  /** 이름 검색(빌라·오피스텔, 한 구 안): JDJ_MINE.matchName 규칙 */
  function searchBld(groups, q, limit) {
    const m = M(); if (!m.normName(q)) return [];
    const run = (qq, dong) => { const out = [];
      for (const d of groups.values()) { if (dong && !dong.has(d.dong)) continue; const nm = d.name || d.jibun; let r = m.matchName(nm, qq); if (r < 0 && m.normName(nm) === m.normName(qq)) r = 0; if (r >= 0) out.push([r, -d.n, d]); }   // 괄호 든 이름 '네이처힐2차(1,2동)'은 matchName 이 못 맞춤 → 이름이 똑같으면 맞음(#936 QA 양성 누락)
      out.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return out.slice(0, limit || 20).map(x => x[2]); };
    let hit;
    /* 사람들이 흔히 쓰는 '송죽동 효승빌'·'탑팰리스 오피스텔'(화면 실사용 시험 12/21) — 이름만으로는 못 찾을 때만
       앞뒤의 동 이름(이 시·군·구 안의 동)과 종류 낱말을 떼고 다시 찾는다. 동을 적었으면 그 동 건물만 */
    /* 동·리 이름 → 그 이름의 동(같은 리 이름이 여러 읍·면에 있으면 모두), 읍·면 이름 → 그 읍·면의 동들.
       12/28 화면 실사용 시험(전월세 '범서읍 굴화리 세영빌라' 0건) + ChatGPT 독립 QA(#932: '가평읍 휴먼스빌'에 청평면 건물이 섞임):
       적은 동·리·읍·면을 모두 만족하는 동 안에서만 찾고, 읍·면을 적었으면 다른 곳을 섞지 않음 */
    const add = (M, k, v) => { let a = M.get(k); if (!a) M.set(k, a = new Set()); a.add(v); };
    const byTok = new Map(), byPre = new Map();
    for (const d of groups.values()) { const t = String(d.dong || ''), p = t.split(' '); add(byTok, t, t); add(byTok, p[p.length - 1], t); if (p.length > 1) add(byPre, p[0], t); }
    const KW = /^(오피스텔|빌라|다세대|연립|다세대주택|연립주택|주택|건물|원룸|투룸)$/;
    const sets = [], keep = [];
    for (const w of String(q).trim().split(/\s+/)) { if (byTok.has(w)) sets.push(byTok.get(w)); else if (byPre.has(w)) sets.push(byPre.get(w)); else if (!KW.test(w)) keep.push(w); }
    let q2 = keep.join(' ').replace(/(오피스텔|다세대|연립)$/, '').trim();
    if (!q2 || !m.normName(q2)) return run(q);
    if (!sets.length) { hit = run(q); return hit.length || q2 === String(q).trim() ? hit : run(q2); }
    /* 지역 낱말이 있으면 그 지역 안을 먼저(#936 독립 QA: '청평리 휴먼스빌'이 이름이 '청평리 휴먼스빌'인 가평읍 건물만 내던 것).
       그 지역에 없을 때만 이름 전체가 글 그대로 맞는 건물 — 다른 리 건물을 이름 조각으로 섞지 않음(#932 QA '교동리 용창원룸') */
    const dong = new Set([...sets[0]].filter(x => sets.every(S => S.has(x))));
    hit = dong.size ? run(q2, dong) : [];
    return hit.length ? hit : run(q).filter(d => m.normName(d.name || d.jibun) === m.normName(q));   // 그 지역에 없으면 이름 전체가 글과 똑같은 건물만(조각 일치 안 됨 — #936 QA '청평리 휴먼스빌 A동')
  }
  /** 사람이 넣은 금액 글 → 만 원 숫자: '50,000'·'3억'·'3억 5,000'·'2억5천'·'2.5억'·'8천만'·'500만원' (못 읽으면 0) */
  function parseMan(s) {
    const t = String(s == null ? '' : s).replace(/[,\s원]/g, '');
    if (!/[억천만백]/.test(t)) { const v = parseFloat(t.replace(/[^\d.]/g, '')); return isFinite(v) ? v : 0; }
    let v = 0, rest = t;
    const e = /^([\d.]+)억/.exec(rest); if (e) { v += +e[1] * 10000; rest = rest.slice(e[0].length); }
    const c = /^([\d.]+)천/.exec(rest); if (c) { v += +c[1] * 1000; rest = rest.slice(c[0].length); }
    const b = /^([\d.]+)백/.exec(rest); if (b) { v += +b[1] * 100; rest = rest.slice(b[0].length); }
    const n = /^([\d.]+)/.exec(rest); if (n) v += +n[1];
    return isFinite(v) ? Math.round(v * 100) / 100 : 0;
  }
  /** 이름 없는 건물(빌라 원자료에 이름이 비거나 '(지번)' 꼴) 표시 */
  const bldName = d => (d.name && !/^\(?[\d\-]+\)?$/.test(d.name)) ? d.name : `${d.dong} ${d.jibun}`.trim();   // '동 + 지번'(대표 12/25 13:17)
  /** 앞으로 n개월 입주 예정 문장용: 'YYYYMM' → '2027년 3월' */
  const ymKo = ym => M().ymKo(ym);

  /* ---------- 빌라(연립·다세대) 전세가율 — 재개발·빌라 화면(villa/)과 전월세 빌라 화면(jeonse/?k=v)이 함께 쓴다 ----------
     jr = 엔진 villa_jr 결과 {r, at, a 전용, j 전세 시세, s 매매 시세, nj 전세 계약 수, ns 매매 수, b 'b' 같은 건물 | 'd' 같은 동 비슷한 빌라,
          jw 12 = 최근 3개월 전세가 없어 최근 1년 전세로 계산(at = 가장 최근 계약 달), sp [첫·끝 매매 연월], nb 건물 수·by [준공 범위]·ar [전용 범위](b='d'), lo 표본 적음} 또는 {x 'nj'|'ns', ns, nd}
     문구는 숫자·표본 수만 옮기고, 위험 판단은 공식 기준(HUG 90%) 하나만 쓴다. */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** 80% 이상 90% 미만 = HUG 기준(보증금 + 선순위채권 ≤ 주택가격 90%)까지 선순위채권이 들어갈 여유가 주택가격의 10%가 안 되는 구간(공식 등급이 아니라 화면 안내용) */
  const NEAR = 0.8;
  const VJ_WHY = '빌라는 같은 건물 매매가 드물어서 시세를 정확히 알기 어려워요. 시세가 불확실하면 보증금이 실제 매매가에 가까워져도 세입자가 알아채기 어려워요. '
    + '그래서 빌라는 전셋값이 매맷값의 몇 %인지(전세가율)를 더 꼼꼼히 볼 필요가 있어요. 이 화면의 전세가율은 실거래로 계산한 참고값이라, 계약하기 전에는 공시가격과 등기부등본으로 한 번 더 확인하는 것이 좋아요.';
  const ymDot = ym => ym ? `${String(ym).slice(0, 4)}.${String(ym).slice(4, 6)}` : '';
  /** 전세 기준 기간 이름: 최근 3개월 계약이 없어 최근 1년 계약으로 계산한 경우(jw=12)만 '최근 1년 전세 계약 기준 (가장 최근 계약: YYYY.MM)' */
  const vjWin = jr => jr && jr.jw === 12 ? `최근 1년 전세 계약 기준 (가장 최근 계약: ${ymDot(jr.at)})` : '';
  /** 계산 근거 한 줄(글자만, 화면에서 esc) */
  function vjBasis(jr, dong) {
    if (!jr || !(jr.r > 0)) return '';
    const m = M(), w = m.won;
    const head = jr.jw === 12
      ? `${vjWin(jr)} 전세 시세 ${w(jr.j)} ÷ 매매 시세 ${w(jr.s)}이에요. 최근 3개월에는 이 평형 전세 계약이 없어서, 전세 시세는 이 건물 전용 ${jr.a}㎡ 안팎의 최근 1년 순수 전세(월세 없는 계약) ${jr.nj}건으로 구한 ㎡당 보증금 중간값이에요.`
      : `${ymDot(jr.at)} 기준 전세 시세 ${w(jr.j)} ÷ 매매 시세 ${w(jr.s)}이에요. 전세 시세는 이 건물 전용 ${jr.a}㎡ 안팎의 최근 3개월 순수 전세(월세 없는 계약) ${jr.nj}건으로 구한 ㎡당 보증금 중간값이에요.`;
    const sp = jr.sp ? `${ymDot(jr.sp[0])}~${ymDot(jr.sp[1])}` : '';
    const sale = jr.b === 'd'
      ? ` 매매 시세는 같은 동 비슷한 빌라 기준이에요. 이 건물 매매가 적어서 ${dong ? dong + '의 ' : '같은 동의 '}준공 ${jr.by ? jr.by[0] + '~' + jr.by[1] + '년' : ''}${jr.ar ? `, 전용 ${jr.ar[0]}~${jr.ar[1]}㎡` : ''} 빌라 ${jr.nb}곳의 매매 ${jr.ns}건(${sp})으로 ㎡당 가격 중간값을 구했어요.`
      : ` 매매 시세는 같은 건물 매매 ${jr.ns}건(${sp})으로 구한 ㎡당 가격 중간값이에요.`;
    return head + sale + (jr.lo ? ' 표본이 적어서 계약 한두 건에 값이 크게 달라질 수 있어요.' : '');
  }
  /** 전세가율을 만들지 않은 이유(글자만) — bld = 건물 전체에 전세 기록이 없을 때 */
  function vjMiss(jr, bld) {
    if (!jr) return `최근 3년 동안 이 ${bld ? '건물' : '평형'}의 순수 전세 계약이 없어서 전세가율을 계산하지 않았어요.`;
    if (jr.x === 'nj') return '최근 1년 동안 이 평형의 순수 전세 계약이 없어서 전세가율을 계산하지 않았어요.';
    if (jr.x === 'ns') return `이 건물 매매는 최근 3년 ${jr.ns || 0}건뿐이에요. ${jr.nd == null ? '준공 연도 자료가 없어서 같은 동 비슷한 빌라도 찾지 못했어요.' : `같은 동 비슷한 빌라 매매도 ${jr.nd}건뿐이에요.`} 매매 시세를 정할 표본이 부족해서 전세가율을 계산하지 않았어요.`;
    return '';
  }
  /** 전세가율 단계: 'hi' HUG 기준 이상, 'mid' NEAR 이상, '' 그 아래 */
  const vjLevel = r => !(r > 0) ? '' : r >= HUG.ratio ? 'hi' : r >= NEAR ? 'mid' : '';
  /** 주의 안내: 90% 이상은 아파트·오피스텔과 같은 칩(JDJ_PRICE.jrChip), 80~90%는 '주의해서 살펴보세요' 한 칸 */
  function vjNote(r, at, href) {
    const lv = vjLevel(r); href = href || '../jeonse/checklist/?k=v';
    if (lv === 'hi') { const P = root.JDJ_PRICE || (typeof require === 'function' ? require('./price-sheet.js') : null); return P ? P.jrChip(r, at, href) : ''; }
    if (lv !== 'mid') return '';
    const pct = Math.round(r * 100), lim = Math.round(HUG.ratio * 100);
    return `<div class="jps-jrc jrm" role="note"><b>전세가율 ${pct}%${at ? ` <small>(${esc(ymDot(at))} 기준)</small>` : ''} · 주의해서 살펴보세요</b>`
      + `<p>이 집 전셋값은 매맷값의 ${pct}% 수준이에요. 주택도시보증공사(HUG) 전세보증금반환보증은 보증금과 선순위채권(근저당 등)을 더한 금액이 주택가격의 ${lim}% 이내여야 가입할 수 있어요. `
      + `그래서 이 집에 근저당 같은 선순위채권이 집값의 ${lim - pct}%보다 많이 잡혀 있으면 이 기준을 넘을 수 있어요. 이 값은 실거래 시세로 계산한 것이라, 실제 계약하는 집의 가격·근저당은 따로 확인해야 해요.</p>`
      + `<a href="${esc(href)}" data-track="jr_chip_to_checklist">전세 계약 전 체크리스트 보기 →</a></div>`;
  }
  /* ---------- 평형이 여러 개인 집: 대표 평형 말고 다른 평형도 세입자 보호 안내 ----------
     어느 평형이든 90% 이상이면 맨 위에 그 평형 이름으로 주의 칩, 80~90%면 같은 자리에 안내 한 칸. '다른 평형' 줄마다 같은 단계의 작은 표시.
     items = [{bd 평형 이름, r 0~1, at 기준 연월}] (대표 평형은 빼고 넘김) */
  function bandChip(bd, r, at, href) {
    const lv = vjLevel(r); if (!lv) return '';
    const pct = Math.round(r * 100), lim = Math.round(HUG.ratio * 100), when = at ? ` <small>(${esc(ymDot(at))} 기준)</small>` : '';
    href = href || '../jeonse/checklist/';
    const tail = `<a href="${esc(href)}" data-track="jr_band_to_checklist">전세 계약 전 체크리스트 보기 →</a></div>`;
    if (lv === 'hi') return `<div class="jps-jrc" role="note"><b>${esc(bd)} 평형은 전세가율 ${pct}% · 보증금 반환 위험을 꼭 확인하세요${when}</b>`
      + `<p>같은 건물이라도 평형마다 전셋값과 매맷값이 달라요. ${esc(bd)} 평형은 전셋값이 매맷값의 ${pct}%라서, 집값이 조금만 내려도 집을 팔아 보증금을 다 돌려받기 어려울 수 있어요(깡통전세). `
      + `주택도시보증공사(HUG) 전세보증금반환보증은 보증금과 선순위채권(근저당 등)을 더한 금액이 주택가격의 ${lim}% 이내여야 가입할 수 있어요. 이 값은 실거래 시세로 계산한 것이라, 실제 계약하는 집의 가격·근저당은 따로 확인해야 해요.</p>` + tail;
    return `<div class="jps-jrc jrm" role="note"><b>${esc(bd)} 평형은 전세가율 ${pct}% · 주의해서 살펴보세요${when}</b>`
      + `<p>${esc(bd)} 평형 전셋값은 매맷값의 ${pct}% 수준이에요. 주택도시보증공사(HUG) 전세보증금반환보증은 보증금과 선순위채권(근저당 등)을 더한 금액이 주택가격의 ${lim}% 이내여야 가입할 수 있어요. `
      + `그래서 이 평형 집에 근저당 같은 선순위채권이 집값의 ${lim - pct}%보다 많이 잡혀 있으면 이 기준을 넘을 수 있어요. 이 값은 실거래 시세로 계산한 것이라, 실제 계약하는 집의 가격·근저당은 따로 확인해야 해요.</p>` + tail;
  }
  /** 맨 위 칩들(전세가율 높은 평형부터) */
  function bandTop(items, href) {
    return (items || []).filter(x => x && vjLevel(x.r)).sort((a, b) => b.r - a.r).map(x => bandChip(x.bd, x.r, x.at, href)).join('');
  }
  /** '다른 평형' 줄에 붙이는 작은 표시 */
  function bandTag(r) {
    const lv = vjLevel(r);
    return lv === 'hi' ? '<span class="jr-tag hi">보증금 반환 위험 확인</span>' : lv === 'mid' ? '<span class="jr-tag mid">주의해서 살펴보세요</span>' : '';
  }
  /** 여러 평형 중 화면에 먼저 보일 것: 전세가율이 있는 평형 중 전용이 area 에 가장 가까운 것(없으면 첫 평형) */
  function vjPick(list, area) {
    const ok = (list || []).filter(j => j.r > 0);
    if (!ok.length) return (list || [])[0] || null;
    return ok.slice().sort((x, y) => Math.abs((x.a || 0) - (area || 0)) - Math.abs((y.a || 0) - (area || 0)))[0];
  }
  /** 동 전세가율 추이 {months, a(0~1)} — dj = {동: [시작 칸, ‰…]}, base = 기준 연월, to = 끝 연월 */
  function vjDong(dj, dong, base, to) {
    const s = dj && dj[dong]; if (!s || !base || !to) return null;
    const months = monthsFrom(base, to), a = arr(s, months.length).map(v => v / 1000);
    const i0 = a.findIndex(v => v > 0); let i1 = a.length - 1; while (i1 > i0 && !(a[i1] > 0)) i1--;
    return i0 < 0 ? null : { months: months.slice(i0, i1 + 1), a: a.slice(i0, i1 + 1) };
  }

  const API = { KINDS, kindOf, parseMan, HUG, arr, monthsFrom, series, seriesFull, histRow, latest, change, risk, hugCap, convCap, convRate, compare, deals, summary, guSeries,
    groupBld, searchBld, bldName, ymKo, NEAR, VJ_WHY, vjWin, vjBasis, vjMiss, vjLevel, vjNote, vjPick, vjDong, bandChip, bandTop, bandTag };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_RENT = API;
})(typeof self !== 'undefined' ? self : this);
