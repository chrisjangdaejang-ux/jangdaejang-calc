/* 가상 사용자 검증의 '독립 계산기'(대표 12/13 15:57 · engine #132 ChatGPT 지적 1번).
   화면이 쓰는 assets/assistant-core.js(myWeek)를 가져오지 않고, 같은 공개 원자료(data/brief/{구}.json 의 trades·rents)만으로
   사람마다 · 단지마다 · 줄마다 값을 다시 계산한다(가격·면적대·날짜·층·최고가 대비 변동 방향과 크기·매매/전세/월세 구분).
   쓰는 규칙(화면 문구 설명 그대로):
     · 한 사람의 단지 목록 = 내 집(동의한 사람만) → 관심 단지 → 최근 대화에서 본 단지(많이 본 순·최근 순 3곳) → 기억한 단지(동의한 사람만), 같은 구·단지·평형은 한 번만
       (같은 단지의 다른 평형은 각각 한 줄, 평형이 비어 있는 항목은 같은 단지에 평형 있는 항목이 있으면 뺌), 앞 5곳
     · 단지 한 줄 = 그날 공개 거래 중 단지 이름·평형대(있으면)·동(있으면)이 같은 것 + 이 기기에 남긴 최근 7일 기록(오늘 포함 7일)
     · 같은 거래(날짜·금액·층·변동·최고가가 모두 같은 것)는 한 건으로 셈
     · 매매 한 줄: 건수 · 가장 최근 계약가(월/일 층) · 최근 2년 최고가 대비 변동(있을 때) / 전월세 한 줄: 건수 · 가장 최근 전세 또는 보증금·월세(갱신 전 보증금)
   순수 함수 — tools/owner-gate-users.js(운영 화면 대조)와 tools/owner-gate-test.js 가 쓴다. */
'use strict';

const num = x => (x == null || x === '' || !isFinite(+x) ? null : +x);
/* Python scripts/brief.py: round((p / m2 - 1) * 100, 1).
   toFixed rounds the actual binary float, but exact ties round away from zero.
   Only .25/.75 are exactly representable decimal tenth midpoints; choose even there.
   Do not round a scaled intermediate or use an epsilon (can change near-ties). */
function changePct(p, m2) {
  const x = (p / m2 - 1) * 100, a = Math.abs(x);
  if (a % 0.5 === 0.25) {
    const lo = Math.floor(a * 10);
    return Math.sign(x) * (lo + lo % 2) / 10;
  }
  return Number(x.toFixed(1));
}
/** 만 원 정수 → '41억 5,000만 원' · '41억 원' · '2,700만 원' (화면 표기와 같은 모양, 따로 구현) */
function fmtWon(m) {
  m = Math.round(+m); const eok = Math.floor(m / 10000), rest = m % 10000;
  const man = rest.toLocaleString('ko-KR') + '만 원';
  return eok ? (rest ? `${eok}억 ${man}` : `${eok}억 원`) : man;
}
/** 변동률(%) → '+2.5%' · '−1.2%'(마이너스는 U+2212) */
function fmtPct(x) { const s = Math.abs(x).toFixed(2).replace(/0$/, ''); return (x > 0 ? '+' : x < 0 ? '−' : '') + s + '%'; }
/** '41억 5,000만 원'·'2,700만 원'·'41억 원' → 만 원 정수, 아니면 null */
function parseWon(s) {
  const m = /^(?:(\d+)억)?\s*(?:([\d,]+)만)?\s*원$/.exec(String(s || '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1] * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dayNo = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
const validDate = s => ISO.test(String(s || '')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const inWeek = (d, today) => validDate(d) && dayNo(d) <= dayNo(today) && dayNo(d) >= dayNo(today) - 6;
const md8 = dt => /^\d{8}$/.test(String(dt)) ? `${+String(dt).slice(4, 6)}/${+String(dt).slice(6, 8)}` : '';

/** 한 사람이 기기에 저장한 것(store) → 단지 목록(앞 5곳). store: {myhome:[], consent:'on'|'no'|'', watch:[], chat:[단지], mem:[단지]} */
function listOf(store) {
  /* 같은 단지·평형 = 구·이름·평형이 같고, 동과 지번은 둘 다 적힌 때만 비교(화면 djList 와 따로 만든 규칙) */
  const on = store.consent === 'on', out = [], ne = (a, b) => !!a && !!b && a !== b;
  const eq = (a, b, noBand) => String(a.code) === String(b.code) && aptQ(a.apt) === aptQ(b.apt) && (noBand || bandKey(a.band) === bandKey(b.band)) && !ne(a.dong, b.dong) && !ne(lotN(a.jibun), lotN(b.jibun));
  const src = []; const put = (d, own) => { if (d && d.code && d.apt) src.push({ code: String(d.code), dong: d.dong || '', apt: d.apt, band: d.band || '', own: !!own, ...(d.jibun ? { jibun: String(d.jibun) } : {}) }); };
  if (on) (store.myhome || []).forEach(d => put(d, true));
  (store.watch || []).forEach(d => put(d));
  (store.chat || []).slice(0, 3).forEach(d => put(d));
  if (on) (store.mem || []).forEach(d => put(d));
  /* 덜 적은 항목이 맞는 자리들: 동이 둘 이상이거나 지번이 둘 이상이면 어느 쪽인지 모름(내 집·같은 평형이 없는 항목은 '확인 중'으로 남기고 나머지는 뺌) */
  const vague = d => { if (d.dong && lotN(d.jibun)) return false; const f = src.filter(x => x !== d && eq(x, d, true)), n = k => new Set(f.map(k).filter(Boolean)).size; return n(x => x.dong) > 1 || n(x => lotN(x.jibun)) > 1; };
  const v = src.map(vague);
  src.forEach((d, i) => {
    if (v[i]) { if ((d.own || !src.some((x, k) => k !== i && !v[k] && eq(x, d))) && !out.some(x => x.amb && eq(x, d))) out.push({ ...d, amb: 1 }); return; }
    const h = out.find(x => !x.amb && eq(x, d)); if (!h) { out.push({ ...d }); return; }
    if (!h.dong) h.dong = d.dong; if (!lotN(h.jibun) && d.jibun) h.jibun = d.jibun; if (d.own) h.own = true; });
  return out.filter(d => d.band || d.amb || !out.some(x => x.band && eq(x, d, true))).slice(0, 5);
}

/* 단지 이름: 따옴표만 다른 이름은 같은 단지(화면 규칙과 같음 — 12/22, 예전 기기에 홑따옴표가 지워진 채 남은 이름) */
const aptQ = s => String(s == null ? '' : s).replace(/['"`\u2018\u2019\u02BC\u00B4]/g, '');
/* 지번(본번-부번, 앞자리 0·끝 '-0' 떼기) — 둘 다 있으면 같아야 같은 단지(12/28 독립 QA #908) */
const lotN = j => { const m = /^\s*(산)?\s*0*(\d+)(?:-0*(\d*))?\s*$/.exec(String(j == null ? '' : j)); return m ? (m[1] || '') + m[2] + (m[3] ? '-' + m[3] : '') : String(j == null ? '' : j).trim(); };
const whole = d => !!d.dong && !!lotN(d.jibun);
const seenAt = (S, d, H, today) => { const s = {}; ((H && H.j) || []).forEach(r => { if (inWeek(r[0], today)) s[r[1]] = 1; });   // 7일 지난 자리는 화면처럼 셈하지 않음
  if (S) (S.trades || []).concat(S.rents || []).forEach(t => { if (match(t, { ...d, band: '' })) s[(t.d || '') + '|' + lotN(t.j)] = 1; }); const k = Object.keys(s); return k.some(x => x.split('|').some(y => !y)) ? 9 : k.length; };   // 동·지번이 빠진 거래가 끼면 단지를 정할 수 없음(9 = 여럿과 같이 다룸)
const mixed = (S, d, H, today) => !!d.amb || !whole(d) && seenAt(S, d, H, today) > 1;
const match = (t, d) => t && (t.a === d.apt || (!!t.a && !!d.apt && aptQ(t.a) === aptQ(d.apt))) && (!d.band || bandKey(t.b) === bandKey(d.band)) && (!d.dong || t.d === d.dong) && (!lotN(d.jibun) || lotN(d.jibun) === lotN(t.j));
/* 같은 거래의 줄들: 칸마다 '늦게 본 줄부터 훑어 처음 적힌 값', 같은 날 두 값이면 모름('') */
const one = R => { const o = R.slice().sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)), w = Math.max(...R.map(r => r.length)); return Array.from({ length: w }, (_, i) => { if (!i) return o[0][0]; const f = o.find(r => r[i] !== '' && r[i] != null); if (!f) return ''; return o.some(r => r[0] === f[0] && r[i] !== '' && r[i] != null && String(r[i]) !== String(f[i])) ? '' : f[i]; }); };
/* 전월세 줄의 갱신 비교 근거는 한 신고 줄의 묶음이라 쪼개지 않음: 온전한 줄(11칸) 우선, 가장 늦은 날의 묶음이 하나로 모이지 않으면 '비교 모름' */
const lease = R0 => {
  const nn = v => (v === '' || v == null ? '' : v), chk = r => r[11] || r[0], big = a => a.reduce((m, v) => (v > m ? v : m), ''), w = Math.max(...R0.map(r => r.length));
  const rows = R0.map(r => ({ t: chk(r), kind: nn(r[5]), stop: r[12] || '', long: r.length > 10, v: [chk(r)].concat(r.slice(1, 11)) })), o = one(rows.map(r => r.v)); o[0] = big(R0.map(r => r[0]));
  if (w > 11) { while (o.length < 11) o.push(''); o[11] = big(rows.map(r => r.t)); } if (w < 7) return o;
  /* 멈춤: 어느 날 자료가 엇갈렸다는 표시. 그날보다 늦은, 구분이 적힌 자료만 풀 수 있음(구분을 모르는 자료는 영향 없음) */
  const stopDay = big(rows.map(r => r.stop)), live = rows.filter(r => !r.stop), known = live.filter(r => r.kind !== '');
  const halt = (day, kinds) => { while (o.length < 11) o.push(''); for (let i = 6; i <= 10; i++) o[i] = ''; o[5] = kinds.length && kinds.every(k => k === kinds[0]) ? kinds[0] : ''; o[11] = big(rows.map(r => r.t)); o[12] = day; return o; };
  const stopKinds = rows.filter(r => r.stop && r.stop === stopDay).map(r => r.kind);
  if (!known.length) return stopDay ? halt(stopDay, stopKinds) : o;
  const pool = known.some(r => r.long) ? known.filter(r => r.long) : known, top = big(pool.map(r => r.t)), last = pool.filter(r => r.t === top), pick = last[0];
  if (stopDay && !(stopDay < top)) return halt(stopDay, stopKinds.concat(known.filter(r => r.t === stopDay).map(r => r.kind)));
  const pack = r => JSON.stringify([5, 6, 8, 9, 10].map(i => String(nn(r.v[i])))), says = (r, i) => String(nn(r.v[i])) !== '';   // 실제로 적힌 칸만 견줌(짧은 옛 줄이 모르는 칸은 상충 아님)
  const recent = live.filter(r => !(r.t < top)), against = recent.some(r => { for (let i = 5; i <= 10; i++) { if (!says(r, i)) continue; if (!says(pick, i)) { if (i !== 7) return true; } else if (String(r.v[i]) !== String(pick.v[i])) return true; } return false; });
  if (against || last.some(r => pack(r) !== pack(pick)) || new Set(last.map(r => String(nn(r.v[7]))).filter(Boolean)).size > 1) { const nd = big(known.map(r => r.t)); return halt(big(recent.map(r => r.t)), known.filter(r => r.t === nd).map(r => r.kind)); }
  [5, 6, 8, 9, 10].forEach(i => { if (i < o.length) o[i] = nn(pick.v[i]); }); if (o[5] === '신규' && o.length > 7) o[7] = ''; return o;
};
/** 한 단지의 이번 주 거래 모으기 → {tr: [{dt,p,f,dr,m2}], rt: [{dt,dep,mo,pre}]} (기록 + 그날 공개 자료) */
function gather(d, S, hist, today) {
  const tr = [], rt = [];
  const key = (...a) => a.join('|');
  if (mixed(S, d, hist, today)) return { tr, rt };
  const H = !whole(d) && hist && !hist.j ? {} : hist || {};   // 자리 기록이 없는 예전 기록은 어느 단지 것인지 몰라 쓰지 않음(화면과 같은 규칙)
  (H.tr || []).forEach(r => { if (inWeek(r[0], today)) tr.push({ dt: String(r[1]), p: +r[2], f: r[3], dr: r[4], m2: +r[5], src: 'hist', k: key(r[1], r[2], r[3], r[4], r[5]) }); });
  /* 갱신 전 금액은 '계약구분 갱신 + 종전 월세 없음'으로 확인된 계약만(12/24 — 기록 6·7번째 칸, 그날 자료 ty·up). 신규·미기재·종전 반전세·예전 기록은 쓰지 않음 */
  (H.rt || []).forEach(r => { if (inWeek(r[0], today)) rt.push({ dt: String(r[1]), dep: +r[2], mo: +r[3], pre: +r[4], rn: r[5] === '갱신' && r[6] !== '' && r[6] != null && isFinite(+r[6]), prem: +r[8] || 0, pe: +r[9] || 0, cr: +r[10] || 0, rr: r[7] === 1 || r[7] === 0 ? r[7] : null, src: 'hist', raw: r, k: key(r[1], r[2], r[3], r[4]) }); });
  if (S && validDate(S.date)) {
    (S.trades || []).filter(t => match(t, d)).forEach(t => {
      const p = num(t.p); if (!(p > 0)) return;
      const o = { dt: String(t.dt == null ? '' : t.dt), p, f: t.f == null ? '' : t.f, dr: t.dr == null ? '' : t.dr, m2: num(t.m2) || 0, src: 'today' };
      o.k = key(o.dt, o.p, o.f, o.dr, o.m2); if (!tr.some(x => x.k === o.k)) tr.push(o);
    });
    /* 오늘 공개자료의 줄을 같은 거래끼리 모아 둔 뒤 기기 기록과 한 번에 lease 로 합침(원자료 차례와 상관없음). 확인일보다 오래된 자료는 쓰지 않고, 보류 표시가 있는 기록은 더 늦은 자료가 와야 풀림 */
    const today9 = {}, pos = v => (v > 0 ? v : '');
    (S.rents || []).forEach(t => { if (!match(t, d)) return; const dep = num(t.dep); if (!(dep > 0)) return;
      const dt = String(t.dt == null ? '' : t.dt), mo = num(t.mo) || 0, pre = num(t.pre) || 0, prem = num(t.prem) || 0, pe = num(t.pe) || 0, cmp = prem > 0 ? pe : pre, known = t.ty === '갱신' && t.up != null && t.up !== '' && isFinite(+t.up) && cmp > 0 && !mo;
      const k = key(dt, dep, mo, pre); (today9[k] = today9[k] || []).push([S.date, dt, dep, mo, pre, t.ty === '신규' || t.ty === '갱신' ? t.ty : '', known ? Math.round((dep / cmp - 1) * 1000) / 10 : '', t.rr === 1 || t.rr === 0 ? t.rr : '', pos(prem), pos(pe), pos(+t.cr), S.date]); });
    Object.entries(today9).forEach(([k, rows]) => { const x = rt.find(z => z.k === k), was = x && x.raw; if (was && S.date < (was[11] || was[0])) return;
      const m = lease((was ? [was] : []).concat(rows)), v = { dt: String(m[1]), dep: +m[2], mo: +m[3], pre: +m[4], rn: m[5] === '갱신' && m[6] !== '' && m[6] != null, prem: +m[8] || 0, pe: +m[9] || 0, cr: +m[10] || 0, rr: m[7] === 1 || m[7] === 0 ? m[7] : null, src: was ? 'hist' : 'today', k };
      if (x) Object.assign(x, v); else rt.push(v); });
  }
  return { tr, rt };
}
/** 한 줄의 기대값(구조 + 글자). S 가 null 이면 자료를 못 받은 것 */
/** 평형 글자(대표 12/29 — 화면 assistant-core bandPy·trade-list pyBand 와 따로 만든 같은 규칙): 전용면적을 평으로 바꾸지 않고,
    공개 supply/{구}.json(건축물대장 공급면적)에서 이 단지·이 구간의 공급면적만 평(400/121㎡)으로 → '33평형(전용 84㎡대)', 확인 못 하면 '전용 84㎡대' */
const SUPD = {};
function setSupply(g, doc) { SUPD[String(g)] = doc && doc.u ? doc : null; }
function supplyPy(d, n, low) {
  const S = d && SUPD[String(d.code || '')]; if (!S) return '';
  const cut = [45, 55, 65, 80, 90, 105, 125, 150], cls = a => cut.filter(c => a >= c).length, want = low ? 0 : cls(n);
  const plain = x => aptQ(x).replace(/[\s“”]/g, '');
  const read = tbl => {
    const mine = Object.entries(tbl || {}).filter(([k]) => { const p = k.split('|'); return plain(p.slice(2).join('|')) === plain(d.apt) && (!d.dong || p[0] === d.dong) && (!d.jibun || p[1] === String(d.jibun)); });
    if (mine.length !== 1) return '';
    const py = mine[0][1].filter(r => +r[1] > 0 && cls(+r[0]) === want).map(r => Math.round(+r[1] * 121 / 400)).sort((a, b) => a - b);
    return !py.length ? '' : py[0] === py[py.length - 1] ? py[0] + '평형' : py[0] + '~' + py[py.length - 1] + '평형';
  };
  if (!d.jibun) return '';   // 지번을 모르는 단지는 평형 숫자 없음
  return read(S.u);
}
function bandPy(b, d) {
  const raw = String(b || '').trim(), m = /^(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2)?\s*(?:\([\d.]+평\))?\s*(대|이하|이상|미만)?$/.exec(raw); if (!m) return raw;
  const low = m[1] === '40' && m[2] === '이하', name = low ? '45㎡ 미만' : m[1] + '㎡' + (m[2] && m[2] !== '대' ? ' ' + m[2] : '대'), p = supplyPy(d, +m[1], low || m[2] === '이하' || m[2] === '미만');
  return p ? `${p}(전용 ${name})` : `전용 ${name}`;
}
/** 화면이 평형 자료를 3초 안에 못 받아 '전용 84㎡대'만 적은 줄도 맞는 줄로 봄(값·단지·면적은 그대로 대조). 틀린 평형 숫자는 통과 못 함 */
function relax(want, shown) {
  return String(want).replace(/(\d+(?:~\d+)?평형)\((전용 [^)]*)\)/g, (all, p, z, at, whole) => { const pre = whole.slice(Math.max(0, at - 12), at).split(', ').pop(); return String(shown).indexOf(pre + all) < 0 && String(shown).indexOf(pre + z) >= 0 ? z : all; });
}
/** 12/28 화면: 거래 없는 단지(none)·자료 확인 중(wait)은 줄마다가 아니라 끝에 한 줄로 묶음 → 기대 줄도 같은 차례로(거래 있는 단지 → 새 거래 없음 묶음 → 확인 중 묶음) */
function groupLines(es) {
  const rows = es.filter(e => e.state === 'rows'), out = rows.slice();
  const first = k => es.filter(e => e.state === 'none' && e.asOf && e.asOf[k]).map(e => e.asOf[k]).reduce((a, b) => (!a || b < a ? b : a), ''), S8 = v => Number(v.split('-')[1]) + '/' + Number(v.split('-')[2]), L8 = [first('t') && '매매 ' + S8(first('t')), first('r') && '전월세 ' + S8(first('r'))].filter(Boolean).join('·');
  [['none', '이번 주 새 거래 없음' + (L8 && '(' + L8 + '까지 확인)')], ['wait', '오늘 자료 확인 중']].forEach(([st, t]) => {
    const g = es.filter(e => e.state === st); if (!g.length) return;
    const text = g.map(e => e.label).join(', ') + ' — ' + t;   // 이름+평형(같은 이름 다른 동이면 동까지 — 기대 label 이 이미 구분)
    out.push({ combo: true, state: st, label: text, text, texts: [text], names: g.map(e => e.d ? e.d.apt : e.label), ds: g.map(e => e.d || null), sum: st === 'wait' ? `자료 확인 중인 관심 단지 ${g.length}곳` : `${rows.length || (es.some(e => e.state === 'none') && es.some(e => e.state === 'wait')) ? '나머지 관심 단지' : '관심 단지'} ${g.length}곳 · 새 거래 소식 없음${L8 && '(' + L8 + '까지 확인)'}` });   // 12/28 개인 비서형: 접힌 제목
  });
  return out;
}
/** 그 동네 자료 상태(화면 srcSt 와 따로 만든 규칙): 'ok' 오늘 확인 · {t|r: 날짜} 다시 확인하지 않아 그날까지만 확인 · bad 오늘 자료로 말할 수 없음 */
function fresh(S, today) {
  const o = { bad: { t: false, r: false }, asOf: {} }; if (!S || S.date !== today) return Object.assign(o, { none: false });
  for (const k of ['t', 'r']) { const w = (S.win || {})[k]; if (!w) continue; const days = (Date.parse(today) - Date.parse(w.to)) / 864e5;
    if (['fail', 'part'].includes(w.st)) o.bad[k] = true; else if (w.st === 'none') { if (days >= 0 && days <= 7) o.asOf[k] = w.to; else o.bad[k] = true; } else if (w.none) o.bad[k] = true; }
  return Object.assign(o, { none: !o.bad.t && !o.bad.r });
}
/** 거래가 있는 줄 끝에 붙는 확인 상태(화면과 따로 만든 규칙) */
function noteOf(S, today) {
  if (!S || S.date !== today) return '오늘 자료 확인 중';
  const f = fresh(S, today), nm = { t: '매매', r: '전월세' }, out = [], bad = ['t', 'r'].filter(k => f.bad[k]), old = ['t', 'r'].filter(k => f.asOf[k]);
  if (bad.length) out.push(bad.map(k => nm[k]).join('·') + ' 자료 확인 중');
  if (old.length) out.push(old.map(k => { const [, m, d] = f.asOf[k].split('-').map(Number); return `${nm[k]} ${m}/${d}`; }).join('·') + '까지 확인');
  return out.join(' · ');
}
function expectLine(d, S, hist, today, twin) {
  const label = d.apt + (twin === 'lot' ? '(' + (d.dong ? d.dong + ' ' : '') + lotN(d.jibun) + ')' : twin && d.dong ? '(' + d.dong + ')' : '') + (d.band ? ' ' + bandPy(d.band, d) : '');   // 같은 이름이 다른 동·구에도 있으면 동 이름(화면과 같은 규칙)
  const g = gather(d, S, hist, today), top = (a, f) => { const mx = a.reduce((m, x) => (String(x.dt) > m ? String(x.dt) : m), ''); return a.filter(x => String(x.dt) === mx).map(f); };
  const e = { label, ren: g.rt.filter(r => r.rn && !r.mo).map(r => ({ pre: r.pre, dep: r.dep, prem: r.prem || 0, pe: r.pe || 0, cr: r.cr || 0, rr: r.rr, dt: r.dt })), trades: g.tr.length, rents: g.rt.length, state: g.tr.length || g.rt.length ? 'rows' : fresh(S, today).none && !mixed(S, d, hist, today) ? 'none' : 'wait', asOf: fresh(S, today).asOf, tradeTop: [], rentTop: [], parts: [] };
  if (e.state === 'wait') { e.text = `${label} · 오늘 자료 확인 중`; return e; }
  if (e.state === 'none') { const A8 = Object.entries({ 매매: e.asOf.t, 전월세: e.asOf.r }).filter(x => x[1]).map(([n, v]) => `${n} ${Number(v.slice(5, 7))}/${Number(v.slice(8))}`).join('·'); e.text = `${label} · 이번 주 새 거래 없음${A8 ? `(${A8}까지 확인)` : ''}`; return e; }
  if (g.tr.length) {
    /* 가장 최근 날짜가 같은 거래가 여럿이면 그중 아무 거래나 화면에 보여도 맞음(후보를 모두 만든다) */
    e.tradeTop = top(g.tr, t => {
      const hasHi = t.dr !== '' && t.m2 > 0, calc = hasHi ? changePct(t.p, t.m2) : null;
      return { p: t.p, md: md8(t.dt), f: t.f, hi: hasHi ? t.m2 : null, dr: hasHi ? +t.dr : null, drCalc: calc,
        text: `매매 ${g.tr.length}건 · 최근 ${fmtWon(t.p)}(${md8(t.dt)}${t.f !== '' ? ` ${t.f}층` : ''})${hasHi ? ` · 최근 2년 최고 ${fmtWon(t.m2)}보다 ${fmtPct(+t.dr)}` : ''}` };
    });
  }
  if (g.rt.length) {
    e.rentTop = top(g.rt, r => ({ dep: r.dep, mo: r.mo, pre: r.mo || !r.rn ? 0 : r.pre,
      text: `전월세 ${g.rt.length}건 · 최근 ${r.mo ? `보증금 ${fmtWon(r.dep)}·월 ${fmtWon(r.mo)}` : `전세 ${fmtWon(r.dep)}`}${!r.mo && r.rn && r.pre > 0 ? `(갱신 전 ${fmtWon(r.pre)}${r.prem > 0 && r.pe > 0 ? `·월 ${fmtWon(r.prem)}(전환율 ${r.cr}%로 환산 ${fmtWon(r.pe)})` : ''})` : ''}` }));
  }
  /* 후보 글자: 매매 후보 × 전월세 후보 */
  const T = e.tradeTop.length ? e.tradeTop : [null], R = e.rentTop.length ? e.rentTop : [null];
  e.texts = []; T.forEach(t => R.forEach(r => e.texts.push(`${label} · ${[t && t.text, r && r.text, noteOf(S, today)].filter(Boolean).join(' / ')}`)));
  e.text = e.texts[0];
  return e;
}

/** 화면 한 줄 읽기(브라우저 안에서 실행 — 12/28 독립 QA 차단 2): 숨은 data-line 이 아니라 사람이 보는 이름·숫자 칸 글자를 다시 이어 붙임.
    거래 있는 줄 = '이름 · 숫자칸 / 숫자칸'(보이는 칸만), 묶음 줄 = 보이는 글자 그대로. → { t(화면 글자), dl(data-line), links(단지 정보 링크 수), names(이름 수) } */
function liRead(x) {
  const vis = el => { if (!el) return false; if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0' && parseFloat(cs.fontSize) > 4; };
  /* 보이는 글자만(숨긴 칸·0 크기 글자는 빼고) — 카드 모양(큰 숫자·줄바꿈)과 상관없이 글자 차례 그대로 */
  /* CSS 로 붙인 글자(::before·::after)도 고객 눈에는 글자 — 함께 읽음(12/29 ChatGPT #908: '전용 '이 CSS 로 한 번 더 붙어 '전용 33평형(전용 84㎡대)'로 보였는데 관문은 통과). 그림용(공백·기호만)은 뺌 */
  const gen = (e, p) => { const s0 = getComputedStyle(e, p), c = s0.content; if (!c || c === 'none' || c === 'normal' || s0.display === 'none' || s0.visibility !== 'visible' || +s0.opacity < .1) return ''; const t0 = (c.match(/"((?:[^"\\]|\\.)*)"/g) || []).map(x => x.slice(1, -1)).join(''); return /[가-힣A-Za-z0-9]/.test(t0) ? t0 : ''; };
  const seen = el => { let t = ''; const go = e => { if (!vis(e)) return; t += gen(e, '::before'); e.childNodes.forEach(n => { if (n.nodeType === 3) t += n.nodeValue; else if (n.nodeType === 1) go(n); }); t += gen(e, '::after'); }; go(el); return t.replace(/\s+/g, ' ').trim(); };
  const none = x.classList.contains('omdj-none');
  if (none) {   /* 묶음 줄: 접힌 제목(보임) + 펼치면 보이는 이름 목록(접혀 있어 글자는 textContent) */
    const sm = x.querySelector('summary'), nl = x.querySelector('.omdj-nl') || x;
    return { t: nl.textContent.replace(/\s+/g, ' ').trim(), sum: sm ? sm.textContent.replace(/\s+/g, ' ').trim() : '', sumVis: sm ? vis(sm) : vis(x), dl: (x.getAttribute('data-line') || '').trim(), links: Array.from(nl.querySelectorAll('a[href]')).filter(a => /(^|\/)mine\/\?/.test(a.getAttribute('href') || '')).length, names: nl.querySelectorAll('a[href]').length, hrefs: Array.from(nl.querySelectorAll('a[href]')).filter(a => /(^|\/)mine\/\?/.test(a.getAttribute('href') || '')).map(a => a.getAttribute('href') || '') };   // 접힌 목록 링크도 차례대로(대상 대조)
  }
  const nm = x.querySelector(':scope > a.omdj-a, :scope > b'), ns = Array.from(x.querySelectorAll(':scope > .omdj-n'));
  const t = nm ? seen(nm).replace(/\s*›\s*$/, '') + (ns.length ? ' · ' + ns.filter(vis).map(seen).join(' / ') : '') : seen(x);
  const links = Array.from(x.querySelectorAll('a[href]')).filter(a => /(^|\/)mine\/\?/.test(a.getAttribute('href') || '') && vis(a)).length;
  const hrefs = Array.from(x.querySelectorAll('a[href]')).filter(a => /(^|\/)mine\/\?/.test(a.getAttribute('href') || '') && vis(a)).map(a => a.getAttribute('href') || '');
  const aux = Array.from(x.querySelectorAll('.mdc-aux')).map(a => ({ from: +a.getAttribute('data-from'), to: +a.getAttribute('data-to'), dir: (e => e ? (e.classList.contains('up') ? 1 : e.classList.contains('dn') ? -1 : 0) : null)(a.querySelector('em')), t: vis(a) ? seen(a) : '' }));
  return { t, dl: (x.getAttribute('data-line') || '').trim(), links, names: 1, hrefs, aux };
}
/** 카드 보조 줄(그 단지 전세 갱신 계약)을 독립 계산기로: 이번 주 갱신 계약 중 종전보다 오른 가장 최근 계약(같은 날이 여럿이면 모두 후보)에서
    금액 전→후·차액·비율·방향·계약일·갱신요구권 상태·건수까지 화면 글자 전체를 다시 만들어 똑같아야 통과(12/28 독립 QA: 두 금액만 보던 것). 오른 갱신이 있는데 줄이 없어도 실패 */
function auxTexts(e) {
  const base = r => r.prem > 0 ? r.pe : r.pre, okv = v => v >= 1000 && v <= 5e7;
  const R = (e.ren || []).filter(r => okv(r.dep) && okv(base(r)) && r.dep <= base(r) * 2), up = R.filter(r => r.dep > base(r)); if (!up.length) return [];
  const last = up.reduce((m, r) => String(r.dt) > m ? String(r.dt) : m, ''), sw = v => fmtWon(v).replace(/ 원$/, ''), p1 = x => String(Math.round(x * 10) / 10);
  const n5 = R.filter(r => (r.dep / base(r) - 1) * 100 > 5.05).length, tail = R.length > 1 ? `이번 주 갱신 ${R.length}건 중 5% 넘은 계약 ${n5}건` : '사례 1건';
  return up.filter(r => String(r.dt) === last).map(r => { const f = base(r), pc = (r.dep - f) / f * 100, over = Math.round(pc * 10) / 10 > 5.05, d = md8(r.dt).split('/');
    const rr = r.rr === 1 ? (over ? '계약갱신요구권 사용 신고인데 5%를 넘어 신고 내용 확인이 필요해요' : '계약갱신요구권 사용') : r.rr === 0 ? '계약갱신요구권 미사용(합의 재계약)' : over ? '5% 넘게 올라 계약갱신요구권을 쓰지 않은 재계약으로 보여요' : '갱신요구권 상한(5%) 안';
    return { from: f, to: r.dep, t: `전세 갱신 계약 ${sw(f)} → ${sw(r.dep)} · ${sw(r.dep - f)} (${p1(pc)}%)` + [r.prem > 0 ? `종전 ${fmtWon(r.pre)}·월 ${fmtWon(r.prem)}(전환율 ${r.cr}%로 환산 ${fmtWon(r.pe)})과 비교` : '종전 보증금과 비교', d.length === 2 ? `${d[0]}월 ${d[1]}일 계약` : '', rr, tail].filter(Boolean).join(' · ') }; });
}
function checkAux(e, aux) {
  const want = auxTexts(e), got = aux || [], fails = [], nz = x => String(x || '').replace(/\s+/g, '');
  if (got.length !== (want.length ? 1 : 0)) fails.push(`갱신 보조 줄 ${got.length}개 / 기대 ${want.length ? 1 : 0}개`);
  got.forEach(a => {
    const hit = want.filter(w => w.from === a.from && w.to === a.to);
    if (!hit.length) { fails.push(`보조 줄 갱신 ${a.from}→${a.to}만 원이 이 단지 이번 주 최근 갱신 계약에 없음`); return; }
    if (a.dir !== 1) fails.push('보조 줄 오름·내림 표시가 자료와 다름');
    if (!hit.some(w => nz(w.t) === nz(a.t))) fails.push(`보조 줄 글자(${String(a.t).slice(0, 90)})가 자료와 다름 — 기대 ${hit[0].t.slice(0, 90)}`);
  });
  return fails;
}
/** 12/28 독립 QA #900 차단 2: 링크 수가 아니라 링크가 가리키는 단지(d)·평형(b)까지 대조(화면 코드와 따로 만든 규칙).
    단지 정보 화면(mine/)의 평형 열쇠는 '59㎡대' 모양 — 예전 글자 '59'·'59㎡(18평)대'도 같은 열쇠로 */
function bandKey(b) { if (/^(45㎡ 미만|40㎡ 이하)$/.test(String(b == null ? '' : b).trim())) return '40㎡ 이하';   // 가장 작은 칸의 두 이름(자료 열쇠는 '40㎡ 이하', 화면 글자는 '45㎡ 미만')
  const m = /^(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2)?\s*(?:\(\s*\d+\s*평\s*\))?\s*대?$/.exec(String(b == null ? '' : b).trim()); return m ? m[1] + '㎡대' : String(b == null ? '' : b).trim(); }
/** 링크가 실제로 여는 주소를 '시험이 연 화면 주소(page)' 기준으로 풀어, 같은 사이트의 단지 정보(mine/)일 때만 인정(12/28 독립 QA: 외부 사이트·다른 프로젝트·assistant/mine/ 이 통과하던 것).
    page 는 관문이 직접 연 …/assistant/ 주소 — 검사 대상 링크에서 기준을 뽑지 않음. page 가 없거나 이상하면 모두 틀림으로 봄 */
function mineOf(page) { try { const p = new URL(String(page || '')); if (!/^https?:$/.test(p.protocol) || !/\/assistant\/(index\.html)?$/.test(p.pathname)) return null; return new URL('../mine/', p); } catch (e) { return null; } }
function hrefOf(h, page) { try { const m = mineOf(page); if (!m || !String(h || '').trim()) return null; const u = new URL(String(h), page); if (u.origin !== m.origin || u.username || u.password || u.pathname !== m.pathname || u.searchParams.getAll('d').length !== 1 || u.searchParams.getAll('b').length > 1) return null; return { d: u.searchParams.get('d') || '', b: u.searchParams.get('b') || '' }; } catch (e) { return null; } }
function expectHref(d) { return d ? { d: [String(d.code || ''), d.dong || '', d.jibun || '', d.apt || ''].join('|'), b: d.band ? bandKey(d.band) : '' } : null; }
/** e = 기대 줄(groupLines 결과), hrefs = 화면 줄의 보이는 단지 정보 링크(차례대로), page = 관문이 연 화면 주소 → 실패 글자 목록 */
function checkLinks(e, hrefs, page) {
  const want = e.combo ? (e.ds || []).map(expectHref) : [expectHref(e.d)], got = (hrefs || []).map(h => hrefOf(h, page)), fails = [];
  if (got.length !== want.length) fails.push(`단지 정보 링크 ${got.length}개 / 기대 ${want.length}개`);
  want.forEach((w, i) => { const g = got[i];
    if (!w) return; if (!g) { fails.push(`${i + 1}번째 단지 링크 없음·우리 단지 정보 주소가 아님`); return; }
    if (g.d !== w.d) fails.push(`${i + 1}번째 단지 링크가 다른 단지(${g.d.split('|').pop() || g.d}) — 기대 ${w.d.split('|').pop()}`);
    else if (g.b !== w.b) fails.push(`${i + 1}번째 단지 링크 평형 '${g.b}' — 기대 '${w.b}'`); });
  return fails;
}
/** 화면 한 줄 글자 → 칸별로 쪼개기(독립 해석). 못 읽으면 {bad:true} */
function parseLine(txt, label) {
  const out = { raw: txt, label: null };
  /* 12/22: 단지 이름 끝 따옴표(예: 루원시티SKLeaders') 가 화면에서 엔티티·다른 따옴표로 바뀌면 같은 줄인데도 실패로 보던 것 — 따옴표 종류를 맞춰 비교 */
  const nq = x => String(x).replace(/&#39;|&apos;|&#x27;/g, "'").replace(/[\u2018\u2019\u02BC`´]/g, "'");
  txt = nq(txt); label = nq(label);
  const pre = label + ' · ';
  if (!String(txt).startsWith(pre)) { out.bad = '줄이 단지 이름으로 시작하지 않음'; return out; }
  out.label = label; const rest = txt.slice(pre.length);
  if (/^이번 주 새 거래 없음(\([^)]*까지 확인\))?$/.test(rest)) { out.state = 'none'; return out; }
  if (rest === '오늘 자료 확인 중') { out.state = 'wait'; return out; }
  out.state = 'rows';
  const W = '((?:\\d+억)?\\s*(?:[\\d,]+만)?\\s*원)';
  for (const part of rest.split(' / ')) {
    if (/^(?:오늘 자료 확인 중|(?:매매|전월세|매매·전월세) 자료 확인 중(?: · .+까지 확인)?|(?:매매|전월세) \d+\/\d+(?:·전월세 \d+\/\d+)?까지 확인)$/.test(part)) { out.note = part; continue; }
    let m = new RegExp(`^매매 (\\d+)건 · 최근 ${W}\\((\\d+/\\d+)(?: (\\d+)층)?\\)(?: · 최근 2년 최고 ${W}보다 ([+−])?([\\d.]+)%)?$`).exec(part);
    if (m) { out.trade = { n: +m[1], p: parseWon(m[2]), md: m[3], f: m[4] == null ? '' : +m[4], hi: m[5] ? parseWon(m[5]) : null, dr: m[7] != null ? (m[6] === '−' ? -1 : 1) * parseFloat(m[7]) : null, sign: m[7] != null ? (m[6] || '') : null }; continue; }
    m = new RegExp(`^전월세 (\\d+)건 · 최근 (?:전세 ${W}(?:\\(갱신 전 ${W}(?:·월 ${W}\\(전환율 ([\\d.]+)%로 환산 ${W}\\))?\\))?|보증금 ${W}·월 ${W})$`).exec(part);
    if (m) { out.rent = { n: +m[1], kind: m[7] ? '월세' : '전세', dep: parseWon(m[2] || m[7]), pre: m[3] ? parseWon(m[3]) : null, mo: m[8] ? parseWon(m[8]) : 0, prem: m[4] ? parseWon(m[4]) : 0, pe: m[6] ? parseWon(m[6]) : 0 }; continue; }
    out.bad = '읽을 수 없는 칸: ' + part.slice(0, 60); return out;
  }
  return out;
}

/** 기대값(e)과 화면 줄(txt)을 칸별로 비교 → {ok, fails:[칸 설명], fields} — 글자 그대로(독립 포맷터)와 칸별(가격·날짜·층·변동 방향·금액·매매/전월세 구분) 둘 다 */
function compareLine(e, txt) {
  if (e) e = Object.assign({}, e, { label: relax(e.label, txt), text: relax(e.text, txt) }, e.texts ? { texts: e.texts.map(x => relax(x, txt)) } : {});
  if (e && e.combo) { const nq = x => String(x).replace(/&#39;|&apos;|&#x27;/g, "'").replace(/[\u2018\u2019\u02BC`´]/g, "'").trim(); const ok = nq(txt) === nq(e.text); return { ok, fails: ok ? [] : [`묶음 줄 다름(화면 ${String(txt).slice(0, 60)} / 기대 ${e.text.slice(0, 60)})`], fields: { raw: txt } }; }
  const fails = [], p = parseLine(txt, e.label), F = {};
  if (p.bad) return { ok: false, fails: ['읽기 실패: ' + p.bad], fields: { raw: txt } };
  if (p.state !== e.state) fails.push(`상태 다름(화면 ${p.state} / 기대 ${e.state})`);
  if (e.state === 'rows') {
    const t = p.trade, r = p.rent;
    if (e.trades && !t) fails.push('매매 칸이 없음'); if (!e.trades && t) fails.push('매매 거래가 없는데 매매 칸이 보임(전월세 섞임?)');
    if (e.rents && !r) fails.push('전월세 칸이 없음'); if (!e.rents && r) fails.push('전월세 거래가 없는데 전월세 칸이 보임(매매 섞임?)');
    if (t && e.trades) {
      F.tradeN = [t.n, e.trades]; if (t.n !== e.trades) fails.push(`매매 건수 ${t.n}≠${e.trades}`);
      const c = e.tradeTop.find(x => x.p === t.p && x.md === t.md && x.f === t.f);
      if (!c) fails.push(`최근 매매(가격·날짜·층) 화면 ${t.p}만 ${t.md} ${t.f}층 / 기대 ${e.tradeTop.map(x => `${x.p}만 ${x.md} ${x.f}층`).join(' 또는 ')}`);
      else {
        F.price = t.p; F.date = t.md; F.floor = t.f;
        if ((c.hi != null) !== (t.hi != null)) fails.push('최고가 대비 변동 칸 유무 다름');
        else if (c.hi != null) {
          F.hi = t.hi; F.drShown = t.dr; F.drExpected = c.dr; F.drCalc = c.drCalc;
          if (t.hi !== c.hi) fails.push(`최근 2년 최고가 ${t.hi}≠${c.hi}`);
          /* 부호까지 비교(절댓값만 비교하지 않음): 화면 방향 = 원자료 방향 = 가격과 최고가의 실제 대소 */
          const real = Math.sign(c.p - c.hi), shown = Math.sign(t.dr);
          if (Math.abs(t.dr - c.dr) > 0.006) fails.push(`변동률 화면 ${t.dr}% ≠ 자료 ${c.dr}%`);
          if (Math.abs(t.dr - c.drCalc) > 0.06) fails.push(`변동률 화면 ${t.dr}% ≠ 가격÷최고가 계산 ${c.drCalc}%`);
          if (shown !== real && Math.abs(c.drCalc) >= 0.06) fails.push(`변동 방향 반대(화면 ${shown > 0 ? '상승' : shown < 0 ? '하락' : '0'} / 계산 ${real > 0 ? '상승' : real < 0 ? '하락' : '0'})`);
          if (t.dr !== 0 && ((t.dr > 0) !== (t.p > t.hi))) fails.push('부호가 가격·최고가 대소와 반대');
        }
      }
    }
    if (r && e.rents) {
      F.rentN = [r.n, e.rents]; if (r.n !== e.rents) fails.push(`전월세 건수 ${r.n}≠${e.rents}`);
      const c = e.rentTop.find(x => x.dep === r.dep && x.mo === (r.kind === '월세' ? r.mo : 0) && (r.kind === '월세' ? true : (x.pre || 0) === (r.pre || 0)));
      if (!c) fails.push(`최근 전월세 화면 ${r.kind} 보증금 ${r.dep}${r.kind === '월세' ? ' 월 ' + r.mo : ''}${r.pre ? ' 갱신전 ' + r.pre : ''} / 기대 ${e.rentTop.map(x => `${x.mo ? '월세' : '전세'} ${x.dep}${x.mo ? ' 월 ' + x.mo : ''}${x.pre ? ' 갱신전 ' + x.pre : ''}`).join(' 또는 ')}`);
      else { F.deposit = r.dep; F.monthly = r.mo || 0; F.rentKind = r.kind; }
    }
  }
  const same = (e.texts || [e.text]).indexOf(txt) >= 0;
  if (!same && !fails.length) fails.push('글자가 기대 문장과 다름: ' + txt.slice(0, 90));
  return { ok: !fails.length, fails, fields: F };
}

/** 공개 자료 한 구 파일 자체의 앞뒤 맞는지 점검(화면과 무관한 자료 결함 찾기) — 문제 목록 */
function dataIssues(S) {
  const out = [];
  (S.trades || []).forEach(t => { if (t.dr != null && t.m2 > 0 && t.p > 0) { const c = changePct(t.p, t.m2); if (Math.abs(c - t.dr) > 0.06 || (t.dr !== 0 && (t.dr > 0) !== (t.p > t.m2))) out.push(`${S.g} ${t.a}: 최고가 대비 ${t.dr}% ≠ 계산 ${c}%`); } });
  return out;
}
/** 이 기기 기록 열쇠(화면 djId 와 같은 규칙) */
const idOf = d => [d.code, d.dong || '', aptQ(d.apt), bandKey(d.band)].concat(lotN(d.jibun) ? [lotN(d.jibun)] : []).join('|');
/** 이름 구분: 동까지 같고 지번만 다르면 'lot', 다른 동·구면 true */
const twinOf = (d, l) => l.some(x => x !== d && aptQ(x.apt) === aptQ(d.apt) && x.code === d.code && (x.dong || '') === (d.dong || '') && lotN(d.jibun) && lotN(x.jibun) !== lotN(d.jibun)) ? 'lot' : l.some(x => x !== d && aptQ(x.apt) === aptQ(d.apt) && (x.code !== d.code || (x.dong || '') !== (d.dong || '')));
/** 기기 기록에서 그 단지 칸 모으기: 평형·이름 글자만 다른 옛 칸도 같은 단지면 합침(화면 djHist 와 따로 만든 규칙) */
function histOf(hist, d) {
  const id = idOf(d), full = !!(d.dong && lotN(d.jibun)), L = Object.keys(hist || {}).filter(k => { const [code, dong, apt, band, lot] = k.split('|'); return hist[k] && Array.isArray(hist[k].tr) && Array.isArray(hist[k].rt) && idOf({ code, dong, apt, band, jibun: lot || '' }) === id; }).map(k => hist[k]).filter(h => full || (h.j && h.j.length) || !(h.tr.length + h.rt.length));
  if (!L.length) return undefined;
  const u = c => { const m = {}; [].concat(...L.map(h => h[c])).forEach(r => { const k = r.slice(1, 5).join('|'); (m[k] = m[k] || []).push(r); }); return Object.values(m).map(R => (R.length > 1 ? (c === 'rt' ? lease(R) : one(R)) : R[0])); }, j = [].concat(...L.map(h => h.j || []));
  return { tr: u('tr'), rt: u('rt'), ...(j.length ? { j } : {}) };
}
module.exports = { setSupply, supplyPy, relax, histOf, idOf, twinOf, checkAux, auxTexts, bandKey, hrefOf, expectHref, checkLinks, liRead, bandPy, groupLines, fmtWon, fmtPct, parseWon, listOf, gather, expectLine, parseLine, compareLine, dataIssues, inWeek, md8 };
