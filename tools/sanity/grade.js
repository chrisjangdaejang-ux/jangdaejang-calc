/* 상식 검사(plausibility grader) — 대표 12/18 22:10 '질문할 때마다 중대 오류를 내가 찾는다. 그렇게 많은 시험을 하면 내가 쓸 때는 오류가 안 나와야'.
   지금까지 시험은 '도구가 돌았나·형식이 맞나'만 봐서, '성수동 대지 618㎡ 건물이 1,000만 원'(비정상 거래)·'대지 10.3㎡ 구분상가 한 칸을 건물로'
   같은 부동산 상식 오류를 못 잡았음. 이 모듈은 답에 나온 숫자를 같은 지역 자료와 견줘 '말이 되는지'를 판정해요.
   - gradeRows(kind, rows, ctx): asst-nonres.js rank() 의 rows(구조화된 거래 줄)를 판정
   - gradeText(text, ctx): 화면에 나갈 답 글(지번 가림 표시·굵은 글씨·억/만 원·평↔㎡)을 판정
   - gradeFollow(first, next): '그다음은?' 이어 묻기 — 같은 기준 유지·겹침 없음·순서 이어짐
   결과: [{ code, sev: 'fatal'|'warn', why, row? }] — 기계가 읽는 판정 + 쉬운 한국어 이유. 네트워크·AI 비용 없음.
   node: const SG = require('./tools/sanity/grade.js') */
'use strict';
const PY = 3.3058;

const median = a => { const v = a.filter(x => x > 0 && isFinite(x)).sort((x, y) => x - y); if (!v.length) return 0; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const ymOf = d => String(d || '').slice(0, 6);

/** 종류별 '단위 면적당 값' — 건물·단독은 대지, 상가·공장은 건물(전용), 빌라·오피스텔은 전용 */
function unitPrice(kind, r) {
  if (!r || !(+r.amt > 0)) return 0;
  if (kind === 'building' || kind === 'house') return +r.la > 0 ? r.amt / r.la : +r.ba > 0 ? r.amt / r.ba : 0;   // 화면 dropOdd(ppmOf)와 같은 면적 기준
  if (kind === 'shop' || kind === 'factory') return +r.ba >= 3 ? r.amt / r.ba : 0;
  if (kind === 'villa' || kind === 'offi') return +r.a >= 10 ? r.amt / r.a : 0;
  return 0;
}

/** 중간값 표 — 화면 dropOdd 와 같은 무리: 같은 구·같은 용도(5건 미만이면 같은 구, 그래도 적으면 전체).
    ctx.pool: 같은 종류·같은 기간 거래 줄(sweep.js poolOf). 반환: r → 기준 중간값 */
function medians(kind, pool) {
  const grp = {}, gu = {}, all = [];
  (pool || []).forEach(r => { const u = unitPrice(kind, r); if (!u) return; const k = r.g + '|' + (r.use || ''); (grp[k] = grp[k] || []).push(u); (gu[r.g] = gu[r.g] || []).push(u); all.push(u); });
  const mAll = all.length >= 5 ? median(all) : 0, M = {};
  const ref = r => { const k = r.g + '|' + (r.use || ''); if (!(k in M)) M[k] = (grp[k] || []).length >= 5 ? median(grp[k]) : (gu[r.g] || []).length >= 5 ? median(gu[r.g]) : mAll; return M[k]; };
  ref._all = mAll; ref._n = all.length;
  return ref;
}

/** 기간: '올해' → 그해 1월~, '작년' → 작년 한 해, '최근 3개월' → to 기준 3개월 */
function periodRange(period, to) {
  const y = +String(to || '').slice(0, 4), m = +String(to || '').slice(4, 6);
  if (!y) return null;
  if (period === 'thisyear') return [`${y}01`, `${y}12`];
  if (period === 'lastyear') return [`${y - 1}01`, `${y - 1}12`];
  if (period === 'm3') { let yy = y, mm = m - 2; while (mm < 1) { mm += 12; yy--; } return [`${yy}${String(mm).padStart(2, '0')}`, `${y}${String(m).padStart(2, '0')}`]; }
  return null;
}

const LO_FACTOR = 0.1, HI_FACTOR = 10;

/** rows 판정. ctx: { pool, period, to, regionNames: [구 이름…], metric } */
function gradeRows(kind, rows, ctx) {
  ctx = ctx || {};
  const out = [], med = medians(kind, ctx.pool);
  const pr = ctx.period ? periodRange(ctx.period, ctx.to) : null;
  (rows || []).forEach((r, i) => {
    const at = { i, g: r.g, d: r.d, amt: r.amt, dt: r.dt, la: r.la, ba: r.ba, a: r.a };
    /* ① 건물(통건물)로 셌는데 구분상가 한 칸 모양 — 12/18 22:01 충무로4가 대지 10.3㎡·건물 136.6㎡ */
    if (kind === 'building') {
      const la = +r.la || 0, ba = +r.ba || 0;
      if (la > 0 && la < 33) out.push({ code: 'unit_as_building', sev: 'fatal', why: `대지 ${la}㎡ — 건물 한 동을 통째로 사기엔 땅이 너무 작아요(구분상가·호실 한 칸일 가능성)`, row: at });
      /* 대지 33㎡ 이상에 건물이 아주 작은 줄(대지 56㎡·건물 22㎡ 등)은 옛 단층 작은 집·창고 한 동일 수 있어 '확인 필요'(warn) */
      else if (ba > 0 && ba < 25) out.push({ code: 'tiny_building', sev: 'warn', why: `건물 ${ba}㎡ — 아주 작은 건물 한 동(옛 단층 건물·창고일 수 있음)`, row: at });
      /* 연면적에는 지하층이 들어가 대지의 16배를 넘는 큰 건물도 실제로 있음(대지 3,525㎡·연면적 59,500㎡) — '확인 필요'(warn) */
      else if (la > 0 && ba > 0 && la / ba < 0.06) out.push({ code: 'dense_building', sev: 'warn', why: `대지 ${la}㎡에 건물 ${ba}㎡(대지/건물 ${(la / ba).toFixed(2)}) — 집합건물 한 칸 거래 모양`, row: at });
    }
    if (kind === 'shop' && +r.ba > 0 && +r.ba < 3) out.push({ code: 'tiny_area', sev: 'warn', why: `전용 ${r.ba}㎡ — 면적이 비정상적으로 작게 신고된 줄`, row: at });
    /* ② 같은 지역 같은 종류 ㎡당 값의 10분의 1 아래·10배 위 — 12/18 21:57 성수동1가 대지 618㎡ 1,000만 원(지역 중간의 1% 수준) */
    const u = unitPrice(kind, r), m = med(r);
    if (u && m) {
      const f = u / m;
      /* 화면 dropOdd 도 같은 10% 기준 — 중간값 반올림·무리 차이로 9.5~10% 경계 줄은 '확인 필요'(warn) */
      if (f < LO_FACTOR && f >= LO_FACTOR * 0.95) out.push({ code: 'price_edge_low', sev: 'warn', why: `㎡당 값이 같은 지역 중간값의 ${(f * 100).toFixed(1)}% — 순위에서 빼는 기준(10%) 바로 경계`, row: at });
      else if (f < LO_FACTOR) out.push({ code: 'price_outlier_low', sev: 'fatal', why: `㎡당 값이 같은 지역 중간값의 ${(f * 100).toFixed(1)}% — 지분·특수관계·잘못 신고 등 일반 거래로 보기 어려움`, row: at });
      else if (f > HI_FACTOR) out.push({ code: 'price_outlier_high', sev: 'warn', why: `㎡당 값이 같은 지역 중간값의 ${f.toFixed(1)}배 — 면적 단위 오류·일괄 거래 가능성`, row: at });
    }
    /* ③ 물어본 기간 밖 거래 — '올해 제일 싼'에 작년 12월 거래 */
    if (pr && r.dt && /^\d{6}/.test(String(r.dt))) { const ym = ymOf(r.dt); if (ym < pr[0] || ym > pr[1]) out.push({ code: 'period_mismatch', sev: 'fatal', why: `물어본 기간(${pr[0]}~${pr[1]}) 밖 계약(${ym})`, row: at }); }
    /* ④ 물어본 지역 밖 */
    if (ctx.regionNames && ctx.regionNames.length && r.g && ctx.regionNames.indexOf(r.g) < 0) out.push({ code: 'region_mismatch', sev: 'fatal', why: `물어본 지역이 아닌 ${r.g}`, row: at });
    /* ⑤ 값 자체가 비었거나 0 */
    if (kind !== 'land' && kind !== 'rent' && !(+r.amt > 0)) out.push({ code: 'no_amount', sev: 'fatal', why: '금액이 비어 있음', row: at });
  });
  /* ⑥ 순서: lo 면 오름차순, hi 면 내림차순(금액) */
  if (ctx.metric === 'lo' || ctx.metric === 'hi') {
    const key = r => kind === 'land' ? r.med : r.amt;
    for (let i = 1; i < (rows || []).length; i++) { const a = key(rows[i - 1]), b = key(rows[i]); if (ctx.metric === 'lo' ? a > b : a < b) { out.push({ code: 'order_broken', sev: 'fatal', why: `${i}위와 ${i + 1}위 순서가 뒤집힘`, row: { i } }); break; } }
  }
  return out;
}

/** 답 글 판정 — 화면에 나가는 문장 */
function gradeText(text, ctx) {
  const t = String(text || ''), out = [];
  /* 지번 가림 '6\*\*' 처럼 역슬래시가 보임 — 12/18 21:56 */
  if (/\\\*/.test(t)) out.push({ code: 'mask_backslash', sev: 'fatal', why: "가린 지번에 역슬래시가 보임(예: '6\\*\\*')" });
  /* 굵은 글씨 표시가 짝이 안 맞음 */
  const bold = (t.replace(/\\\*/g, '').replace(/(\d)\*+/g, '$1').match(/\*\*/g) || []).length;   // 가린 지번('6**')의 별표는 빼고 셈
  if (bold % 2) out.push({ code: 'bold_broken', sev: 'warn', why: '굵은 글씨 표시(**)가 짝이 안 맞아 글이 깨짐' });
  /* 억/만 원 표기: '1억 12,000만 원'처럼 만 단위가 1억 이상 */
  const m1 = t.match(/(\d[\d,]*)\s*억\s*(\d[\d,]*)\s*만/g) || [];
  m1.forEach(s => { const mm = s.match(/억\s*(\d[\d,]*)\s*만/); if (mm && +mm[1].replace(/,/g, '') >= 10000) out.push({ code: 'won_units', sev: 'fatal', why: `억/만 원 단위가 어긋남: ${s}` }); });
  /* 평↔㎡ 짝: '84㎡(25평)', '25평(84㎡)', '전용 84㎡·약 25평' */
  const pairs = [];
  let re = /(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*㎡\s*\(\s*(?:약\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*평\s*\)/g, x;   // 12/24 '1,322㎡(400평)' 천 단위 쉼표(ZONE-1222-gijang 오판)
  const nv = v => +String(v).replace(/,/g, '');
  while ((x = re.exec(t))) pairs.push([nv(x[0].match(/^[\d,.]+/)[0]), nv(x[2]), x[0]]);
  re = /(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*평\s*\(\s*(?:전용\s*)?(?:약\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*㎡\s*\)/g;
  while ((x = re.exec(t))) pairs.push([nv(x[2]), nv(x[1]), x[0]]);
  pairs.forEach(([m2, py, s]) => {
    const r1 = m2 / PY, okExcl = Math.abs(r1 - py) / py <= 0.06;
    /* 공급 평형(전용 84 → 34평) 도 흔해 '전용→공급' 배율(약 1.3) 범위면 통과 */
    const okSup = py > r1 && py / r1 >= 1.15 && py / r1 <= 1.5;
    if (!okExcl && !okSup) out.push({ code: 'pyeong_mismatch', sev: 'fatal', why: `${s} — ㎡와 평이 맞지 않음(${m2}㎡ ≈ ${r1.toFixed(1)}평)` });
  });
  /* 같은 답 안에서 '건물'을 묻고 '상가 한 칸·호실' 줄을 건물이라 부름 */
  if (ctx && ctx.kind === 'building' && /건물/.test(t) && /대지\s*(?:[0-9]|[12][0-9]|3[0-2])(?:\.\d+)?\s*㎡(?!\s*당)/.test(t.replace(/\d+(?:\.\d+)?\s*㎡\s*당/g, ''))) out.push({ code: 'unit_as_building_text', sev: 'fatal', why: '건물이라며 대지 33㎡ 미만 줄을 보여 줌(구분상가 한 칸 모양)' });
  return out;
}

/** 참고 칸(대표 12/19 06:58 — 이상 거래는 빼지 말고 일반 거래 뒤 '참고 — 이런 거래도 있었어요'에 이유와 함께):
    R = rank() 결과. 참고 줄은 순위 줄과 겹치면 안 되고, 줄마다 '어떤 거래일 가능성' 설명이 있어야 함. 참고는 허용(오류 아님) */
function gradeNotes(R) {
  const out = [], notes = (R && R.notes) || [];
  if (!notes.length) return out;
  if (R.noteHead !== '참고 — 이런 거래도 있었어요') out.push({ code: 'note_head', sev: 'fatal', why: `참고 칸 제목이 다름: ${R.noteHead}` });
  notes.forEach((x, i) => {
    if (!/(정상 거래로 보기 어려워요|지분 거래예요|일 수 있어요|가능성이 커요)/.test(x)) out.push({ code: 'note_no_reason', sev: 'fatal', why: `참고 ${i + 1}번에 어떤 거래일 가능성인지 설명이 없음: ${x.slice(0, 80)}` });
    if (/\\|(?<![＊])\*/.test(x)) out.push({ code: 'note_mask', sev: 'fatal', why: `참고 ${i + 1}번 가린 지번 표시가 깨짐` });
    const lead = x.split(' — ')[0];
    if ((R.lines || []).some(l => l.indexOf(lead.split(' (')[0]) >= 0 && l.indexOf(lead.split(' ').slice(-3).join(' ')) >= 0)) out.push({ code: 'note_in_rank', sev: 'fatal', why: `참고 거래가 순위에도 나옴: ${lead}` });
  });
  if (notes.length > 3) out.push({ code: 'note_too_many', sev: 'warn', why: `참고가 ${notes.length}줄(3줄까지)` });
  return out;
}

/** 이어 묻기 '그다음은?': first·next = rank() 결과(같은 kind·지역·metric, off 다름) */
function gradeFollow(first, next, o) {
  const out = [];
  if (!first || !next) return out;
  if (first.kind !== next.kind) out.push({ code: 'follow_kind_changed', sev: 'fatal', why: `앞 질문 종류(${first.kind})와 다른 종류(${next.kind})로 바뀜` });
  if (first.metric !== next.metric) out.push({ code: 'follow_metric_changed', sev: 'fatal', why: `앞 기준(${first.metric})과 다른 기준(${next.metric})` });
  const key = r => [r.g, r.d, r.j || r.n || '', r.amt, r.dt].join('|');
  const seen = new Set((first.rows || []).map(key));
  (next.rows || []).forEach((r, i) => { if (seen.has(key(r))) out.push({ code: 'follow_duplicate', sev: 'fatal', why: `앞에서 보여 준 거래를 다시 보여 줌(${i + 1}번째)` }); });
  const last = (first.rows || [])[(first.rows || []).length - 1], nx = (next.rows || [])[0];
  if (last && nx && (o && (o.metric === 'lo' || o.metric === 'hi'))) {
    const a = first.kind === 'land' ? last.med : last.amt, b = first.kind === 'land' ? nx.med : nx.amt;
    if (o.metric === 'lo' ? b < a : b > a) out.push({ code: 'follow_order_broken', sev: 'fatal', why: '그다음 결과가 앞 결과보다 순위가 앞섬(이어지지 않음)' });
  }
  return out;
}

/** 판정 모아 세기 */
function tally(list) { const c = {}; list.forEach(v => { c[v.code] = (c[v.code] || 0) + 1; }); return c; }

module.exports = { gradeRows, gradeText, gradeFollow, gradeNotes, medians, unitPrice, periodRange, tally, LO_FACTOR, HI_FACTOR };
