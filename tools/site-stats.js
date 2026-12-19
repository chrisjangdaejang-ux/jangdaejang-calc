#!/usr/bin/env node
/* 집예보 홈 '자료 계기판' + '오늘의 통계' 자료 만들기 → data/site-stats.json (engine #381, 대표 12/18 15:58·15:59)
   규칙: ① 숫자는 손으로 적지 않고 아래 원자료에서 자동 집계만 ② '실시간'이라고 쓰지 않고 자료별 실제 마지막 갱신 시각을 적음
        ③ 미래가치 점수(fv·gs)는 쓰지 않음(2차) ④ 개인정보 없음 — 서버 opsStat 의 하루 합계 숫자만 씀
   어디서 도나: jangdaejang-timing .github/workflows/site_stats.yml(매시 + 정기 수집 '실거래 수집 및 사이트 갱신' 끝날 때)
     → 결과를 jangdaejang-data gh-pages 의 data/site-stats.json 으로 올림
     → 화면 주소: https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/site-stats.json
   쓰는 법:
     node tools/site-stats.js --raw <timing data 폴더> --site <공개 data 폴더> [--prev <직전 site-stats.json>] [--ops <opsStat.json>] [--now 2026-12-19T18:30+09:00] --out <결과 파일>
     --raw  : manifest*.json(종류·시군구·월별 받은 건수 n) · source_status/*.json(원천별 상태·마지막 성공 시각, 한국 시각)
     --site : index.json(시군구 이름·아파트 단지 수)
     --ops  : 서버 GET action=opsStat 응답(use.days 하루 답 수 · asstFb.yday 👎 · rpt 제보) — 없거나 깨지면 solved:null */
'use strict';
const fs = require('fs'), path = require('path');

// 실거래 종류: manifest 파일 · source_status 열쇠 · 화면 이름
const TRADE_KINDS = [
  { k: 'apt_trade', mf: 'manifest.json', type: 'apt', name: '아파트', deal: '매매' },
  { k: 'apt_rent', mf: 'manifest_rent.json', type: 'apt', name: '아파트', deal: '전월세' },
  { k: 'rh_trade', mf: 'manifest_villa.json', type: 'villa', name: '연립·다세대', deal: '매매' },
  { k: 'rh_rent', mf: 'manifest_rh_rent.json', type: 'villa', name: '연립·다세대', deal: '전월세' },
  { k: 'offi_trade', mf: 'manifest_offi_trade.json', type: 'offi', name: '오피스텔', deal: '매매' },
  { k: 'offi_rent', mf: 'manifest_offi_rent.json', type: 'offi', name: '오피스텔', deal: '전월세' },
  { k: 'sh_trade', mf: 'manifest_sh_trade.json', type: 'house', name: '단독·다가구', deal: '매매' },
  { k: 'sh_rent', mf: 'manifest_sh_rent.json', type: 'house', name: '단독·다가구', deal: '전월세' },
  { k: 'nrg_trade', mf: 'manifest_nrg_trade.json', type: 'comm', name: '상가·건물', deal: '매매' },
  { k: 'indu_trade', mf: 'manifest_indu_trade.json', type: 'indu', name: '공장·창고', deal: '매매' },
  { k: 'land_trade', mf: 'manifest_land_trade.json', type: 'land', name: '토지', deal: '매매' },
  { k: 'silv_trade', mf: 'manifest_silv_trade.json', type: 'presale', name: '분양권·입주권', deal: '매매' },
];
const TRADE_SRC = '국토교통부 실거래가 공개 자료';
const SOLVED_SHOW_MIN = 1000;
const OK_ST = { ok: 1, partial: 1, skipped: 1 };

function args(argv) {
  const o = {};
  for (let i = 2; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { o[a.slice(2)] = argv[i + 1]; i++; } }
  return o;
}
function readJ(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }

/* ---------- 시각(한국 시각) ---------- */
const KST = 9 * 3600e3;
function kstParts(ms) { const d = new Date(ms + KST); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; }
const p2 = n => String(n).padStart(2, '0');
function kstIso(ms) { const p = kstParts(ms); return `${p.y}-${p2(p.mo)}-${p2(p.d)}T${p2(p.h)}:${p2(p.mi)}+09:00`; }
function kstDay(ms) { const p = kstParts(ms); return `${p.y}-${p2(p.mo)}-${p2(p.d)}`; }
/** '2026-12-19T14:24'(한국 시각, 시간대 없음) 또는 '+09:00'·'Z' 붙은 값 → ms */
function parseKst(s) {
  s = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(s);
  if (!m) return null;
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const t = Date.parse(s); return isNaN(t) ? null : t; }
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - KST;
}
/** 화면용 짧은 글: 오늘 05:12 갱신 · 어제 22:10 갱신 · 12월 14일 갱신 */
function agoText(ms, nowMs) {
  if (ms == null) return '';
  const a = kstDay(ms), t = kstDay(nowMs), y = kstDay(nowMs - 864e5), p = kstParts(ms);
  if (a === t) return `오늘 ${p2(p.h)}:${p2(p.mi)} 갱신`;
  if (a === y) return `어제 ${p2(p.h)}:${p2(p.mi)} 갱신`;
  return `${p.mo}월 ${p.d}일 갱신`;
}
function stamp(ms, nowMs) { return ms == null ? { updated: null, updated_text: '' } : { updated: kstIso(ms), updated_text: agoText(ms, nowMs) }; }
const fmt = n => Number(n).toLocaleString('en-US');
/** 받침 있으면 '이에요', 없으면 '예요' */
function ieyo(w) { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이에요' : '예요'; }
const ymLabel = ym => `${ym.slice(0, 4)}년 ${Number(ym.slice(4, 6))}월`;
/* 실제 날짜 표시(대표 2026-12-20 08:02 '통계가 있는 날짜로 표기') — 이 파일은 따로 받아 쓰여서(타이밍 워크플로) 화면 assets/period-core.js 와 같은 글을 여기 따로 둠
   '2026년 10월 1일 ~ 31일 계약' · 신고분 '12월 19일까지' */
const lastDay = ym => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(4, 6)), 0)).getUTCDate();
const monthDays = ym => `${ymLabel(ym)} 1일 ~ ${lastDay(ym)}일`;
function mdOf(ms, refYm) { if (ms == null) return ''; const p = kstParts(ms); return String(p.y) === String(refYm).slice(0, 4) ? `${p.mo}월 ${p.d}일` : `${p.y}년 ${p.mo}월 ${p.d}일`; }

/* ---------- 실거래 건수(manifest: {시군구: {YYYYMM: {n, ts}}}) ---------- */
function sumManifest(mf) {
  let n = 0, from = null, to = null, last = null; const bySggMonth = {};
  if (!mf || typeof mf !== 'object') return null;
  Object.keys(mf).forEach(sgg => {
    const mm = mf[sgg]; if (!mm || typeof mm !== 'object') return;
    Object.keys(mm).forEach(ym => {
      const v = mm[ym]; if (!v || typeof v !== 'object' || !/^\d{6}$/.test(ym)) return;
      const c = Number(v.n) || 0; if (c < 0) return;
      n += c;
      if (c > 0) { if (!from || ym < from) from = ym; if (!to || ym > to) to = ym; }
      const t = parseKst(v.ts || v.at); if (t != null && (last == null || t > last)) last = t;
      (bySggMonth[sgg] = bySggMonth[sgg] || {})[ym] = c;
    });
  });
  return { n, from, to, last, bySggMonth };
}

/* ---------- 원천 상태 ---------- */
function readStatus(dir) {
  const o = {};
  let names = []; try { names = fs.readdirSync(dir).filter(f => f.endsWith('.json')); } catch (e) {}
  names.forEach(f => { const j = readJ(path.join(dir, f)); if (j && typeof j === 'object') o[f.slice(0, -5)] = j; });
  return o;
}

/* ---------- 고객 고민 해결(solved) ----------
   정의(대표 12/18 15:59): 비서 상담에서 답을 받고 👎·'알려주세요' 제보가 없었던 상담 + 제보 처리 완료 건. 개인정보 없이 하루 합계만.
   하루 값(어제, 하루가 끝난 날만) = max(0, 그날 비서 답 수(실제 AI 답 + 집예보 자체 계산 답) − 그날 👎 − 그날 제보 접수)
   누적 = 하루 값 장부(solved_days — 날짜: 숫자, 직전 파일에서 이어 받음)의 합 + 지금까지 처리 완료된 제보(수정함·정보 맞음)
   👎·제보 숫자가 있는 날(=어제)만 장부에 넣음 — 확인 못 한 날은 넣지 않음(부풀리지 않기). */
function solvedCalc(ops, prev, nowMs) {
  const ledger = Object.assign({}, prev && prev.solved_days && typeof prev.solved_days === 'object' ? prev.solved_days : {});
  Object.keys(ledger).forEach(d => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !(Number(ledger[d]) >= 0)) delete ledger[d]; else ledger[d] = Math.round(Number(ledger[d])); });
  let fixedDone = prev && Number(prev.solved_fixed) >= 0 ? Number(prev.solved_fixed) : 0, fresh = false, yday = null;
  const ok = ops && ops.ok && ops.use && Array.isArray(ops.use.days) && ops.asstFb && ops.asstFb.yday && ops.rpt;
  if (ok) {
    const yd = kstDay(nowMs - 864e5);
    const day = ops.use.days.find(x => x && x.d === yd);
    const fb = ops.asstFb.yday.d === yd ? ops.asstFb.yday : null;
    if (day && fb) {
      const ans = (Number(day.ai) || 0) + (Number(day.rule) || 0);
      const bad = (Number(fb.down) || 0) + (Number(ops.rpt.n) || 0);
      ledger[yd] = Math.max(0, Math.round(ans - bad));
      yday = { d: yd, n: ledger[yd], answers: ans, down: Number(fb.down) || 0, reports: Number(ops.rpt.n) || 0 };
      fresh = true;
    }
    const st = ops.rpt.st && typeof ops.rpt.st === 'object' ? ops.rpt.st : {};
    fixedDone = (Number(st.fixed) || 0) + (Number(st.correct) || 0);
  }
  const days = Object.keys(ledger).sort();
  if (!days.length && !fixedDone) return { solved: null, solved_show: false, solved_days: ledger, solved_fixed: fixedDone, solved_yday: null, fresh };
  const total = days.reduce((a, d) => a + ledger[d], 0) + fixedDone;
  return { solved: total, solved_show: total >= SOLVED_SHOW_MIN, solved_days: ledger, solved_fixed: fixedDone, solved_yday: yday, fresh,
    solved_from: days[0] || null };
}

/* ---------- 오늘의 통계 1건 ----------
   자료 끝 달 = 신고 기한(계약 후 30일)이 지난 가장 최근 달(그 달 말일 + 31일 ≤ 오늘). 지난해 같은 달과 시군구별 아파트 매매 건수 비교.
   후보(모두 자동 계산): 가장 많이 늘어난 곳 / 가장 많이 줄어든 곳 / 전국 합계 변화 — 날짜에 따라 돌아가며 1건. */
function closedMonth(nowMs) {
  const p = kstParts(nowMs);
  let y = p.y, m = p.mo - 1;
  for (let i = 0; i < 4; i++) {
    if (m < 1) { y--; m = 12; }
    const endNext = Date.UTC(y, m, 1) - KST; // 다음 달 1일 0시(한국)
    if (endNext + 30 * 864e5 <= nowMs) return `${y}${p2(m)}`;
    m--;
  }
  return null;
}
function todayStat(aptMf, index, nowMs, srcMs) {
  if (!aptMf || !index || !index.sgg) return null;
  const ym = closedMonth(nowMs); if (!ym) return null;
  const ym0 = `${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`;
  const rows = [], shortSido = {};
  (Array.isArray(index.sido) ? index.sido : []).forEach(s => { if (s && s.name && s.short) shortSido[s.name] = s.short; });
  let t1 = 0, t0 = 0;
  Object.keys(aptMf.bySggMonth).forEach(c => {
    const a = aptMf.bySggMonth[c][ym], b = aptMf.bySggMonth[c][ym0];
    if (a != null) t1 += a; if (b != null) t0 += b;
    const g = index.sgg[c]; if (!g || !g.name || a == null || b == null) return;
    if (a < 100 || b < 100) return;                        // 작은 숫자 흔들림 제외(두 달 모두 100건 이상)
    const sd = shortSido[g.sido] || String(g.sido || '');
    rows.push({ c, nm: g.name, sd, a, b, pct: Math.round((a - b) / b * 1000) / 10 });
  });
  if (rows.length < 3 || !t0) return null;
  const up = rows.slice().sort((x, y) => y.pct - x.pct || y.a - x.a)[0];
  const dn = rows.slice().sort((x, y) => x.pct - y.pct || y.a - x.a)[0];
  const kr = Math.round((t1 - t0) / t0 * 1000) / 10;
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';
  /* 실제 날짜: 비교한 계약 기간(그 달 1일~말일)과 자료를 받은 날(아파트 매매 원천 마지막 성공 시각) */
  const D = monthDays(ym), D0 = monthDays(ym0), got = srcMs != null ? mdOf(srcMs, ym) : '';
  const method = `시군구별로 ${D} 계약 아파트 매매 신고 건수를 ${D0} 계약과 비교(두 달 모두 100건 이상인 ${rows.length}개 시군구). 신고 기한(계약 후 30일)이 지난 달만 써요.`;
  const basis = { source: `${TRADE_SRC}(아파트 매매)`, period: `${D} 계약 vs ${D0} 계약${got ? ` · ${got}까지 신고분` : ''}`, method, month: ym, base_month: ym0, n_sgg: rows.length,
    from: `${ym}01`, to: `${ym}${lastDay(ym)}`, got: srcMs != null ? kstDay(srcMs) : null };
  const cand = [];
  if (up.pct > 0) cand.push({ k: 'sgg_up', title: '거래가 가장 많이 늘어난 곳',
    text: `${D} 계약 기준, 아파트 매매가 1년 전 같은 달보다 가장 많이 늘어난 곳은 ${up.sd} ${up.nm}${ieyo(up.nm)}. ${fmt(up.b)}건 → ${fmt(up.a)}건(${sg(up.pct)})이에요.`, value: up.pct, area: { code: up.c, name: `${up.sd} ${up.nm}` } });
  if (dn.pct < 0) cand.push({ k: 'sgg_down', title: '거래가 가장 많이 줄어든 곳',
    text: `${D} 계약 기준, 아파트 매매가 1년 전 같은 달보다 가장 많이 줄어든 곳은 ${dn.sd} ${dn.nm}${ieyo(dn.nm)}. ${fmt(dn.b)}건 → ${fmt(dn.a)}건(${sg(dn.pct)})이에요.`, value: dn.pct, area: { code: dn.c, name: `${dn.sd} ${dn.nm}` } });
  cand.push({ k: 'kr_total', title: '전국 아파트 거래량',
    text: `${D} 계약 기준, 전국 아파트 매매는 ${fmt(t1)}건으로, 1년 전 같은 달 ${fmt(t0)}건보다 ${kr >= 0 ? '늘었어요' : '줄었어요'}(${sg(kr)}).`, value: kr, area: { code: '00', name: '전국' } });
  const dayNo = Math.floor((nowMs + KST) / 864e5);
  const pick = cand[dayNo % cand.length];
  const out = Object.assign({ date: kstDay(nowMs) }, pick, { basis: pick.k === 'kr_total'
    ? Object.assign({}, basis, { method: `전국 시군구의 ${D} 계약 아파트 매매 신고 건수 합계를 ${D0} 계약과 비교. 신고 기한(계약 후 30일)이 지난 달만 써요.` }) : basis });
  Object.assign(out, stamp(srcMs, nowMs));
  return out;
}

/* ---------- 본체 ---------- */
function build(o) {
  const nowMs = o.now ? parseKst(o.now) : Date.now();
  if (nowMs == null) throw new Error('--now 형식');
  const raw = o.raw, site = o.site;
  const status = readStatus(path.join(raw, 'source_status'));
  const index = readJ(path.join(site, 'index.json'));
  const prev = o.prev ? readJ(o.prev) : null;
  const ops = o.ops ? readJ(o.ops) : null;

  const items = [], byType = {};
  let total = 0, from = null, aptMf = null, lastTrade = null;
  TRADE_KINDS.forEach(K => {
    const m = sumManifest(readJ(path.join(raw, K.mf)));
    if (!m || !m.n) return;
    if (K.k === 'apt_trade') aptMf = m;
    const st = status[K.k] || {};
    const t = parseKst(st.last_ok) != null ? parseKst(st.last_ok) : m.last;
    if (t != null && (lastTrade == null || t > lastTrade)) lastTrade = t;
    items.push(Object.assign({ k: K.k, type: K.type, name: K.name, deal: K.deal, n: m.n, from: m.from ? m.from.slice(0, 4) + '-' + m.from.slice(4) : null,
      to: m.to ? m.to.slice(0, 4) + '-' + m.to.slice(4) : null, src: TRADE_SRC }, stamp(t, nowMs)));
    const b = byType[K.type] = byType[K.type] || { name: K.name, trade: 0, rent: 0, total: 0 };
    b[K.deal === '매매' ? 'trade' : 'rent'] += m.n; b.total += m.n;
    total += m.n;
    if (m.from && (!from || m.from < from)) from = m.from;
  });
  if (!items.length) throw new Error('실거래 manifest 를 하나도 못 읽음 — 만들지 않음(직전 공개본 유지)');

  // 단지 수·시군구 수(공개 index.json)
  const units = index && Array.isArray(index.sido) ? index.sido.reduce((a, s) => a + (Number(s.units) || 0), 0) : null;
  const sggN = index && index.sgg ? Object.keys(index.sgg).filter(c => index.sgg[c] && index.sgg[c].name).length : null;
  const aptSt = status.apt_trade || {}, kaptSt = status.kapt || {};
  const idxMs = parseKst(aptSt.last_ok) != null ? parseKst(aptSt.last_ok) : (index && index.updated ? parseKst(index.updated) : null);

  // 통계 종류(자료 원천): 이름표가 있고 한 번 이상 성공한 원천 — 상태가 정상·일부·변화 없음
  const srcList = Object.keys(status).sort().map(k => ({ k, s: status[k] }))
    .filter(x => x.s.label && parseKst(x.s.last_ok) != null && OK_ST[x.s.status])
    .map(x => Object.assign({ k: x.k, label: String(x.s.label), status: String(x.s.status), every_h: Number(x.s.every_h) || null }, stamp(parseKst(x.s.last_ok), nowMs)));
  const srcLast = srcList.reduce((a, x) => { const t = parseKst(x.updated); return a == null || t > a ? t : a; }, null);

  const sv = solvedCalc(ops, prev, nowMs);
  const ts = todayStat(aptMf, index, nowMs, parseKst(aptSt.last_ok) != null ? parseKst(aptSt.last_ok) : aptMf && aptMf.last);

  const out = {
    v: 1,
    generated_at: kstIso(nowMs),
    note: '모든 숫자는 공공 원자료에서 매일 여러 번 자동 집계한 값이에요. 갱신 시각은 자료마다 실제로 마지막으로 받은 시각이에요.',
    period: { from: from ? from.slice(0, 4) + '-' + from.slice(4) : null, text: from ? `${ymLabel(from)}부터` : '' },
    trades: Object.assign({ total, text: `실거래 ${fmt(total)}건`, src: TRADE_SRC, items, by_type: byType }, stamp(lastTrade, nowMs)),
    complexes: Object.assign({ n: units, text: units != null ? `아파트 단지 ${fmt(units)}곳` : '', what: '실거래가 있는 아파트 단지', src: '국토교통부 실거래 · 공동주택 단지 정보' }, stamp(idxMs, nowMs)),
    sgg: { n: sggN, text: sggN != null ? `전국 ${fmt(sggN)}개 시군구` : '' },
    stat_kinds: Object.assign({ n: srcList.length, text: `통계 자료 ${fmt(srcList.length)}종`, what: '정기적으로 받아 쓰는 공공 통계·자료 원천 수', sources: srcList }, stamp(srcLast, nowMs)),
    solved: sv.solved,
    solved_show: !!sv.solved_show,
    solved_text: sv.solved != null ? `고객 고민 해결 ${fmt(sv.solved)}건` : '',
    solved_basis: '비서 상담에서 답을 받고 👎·알려주세요 제보가 없었던 상담 + 처리 완료된 제보. 하루 합계만 모아요(개인정보 없음).',
    solved_from: sv.solved_from || null,
    solved_yday: sv.solved_yday,
    solved_days: sv.solved_days,
    solved_fixed: sv.solved_fixed,
    solved_fresh: sv.fresh,
    today_stat: ts,
  };
  if (kaptSt.last_ok) out.complexes.kapt = stamp(parseKst(kaptSt.last_ok), nowMs);
  return out;
}

if (require.main === module) {
  const o = args(process.argv);
  if (!o.raw || !o.site || !o.out) { console.error('쓰는 법: node tools/site-stats.js --raw DIR --site DIR [--prev F] [--ops F] [--now ISO] --out F'); process.exit(2); }
  const r = build(o);
  fs.mkdirSync(path.dirname(o.out), { recursive: true });
  fs.writeFileSync(o.out, JSON.stringify(r));
  console.log(`[site-stats] 실거래 ${r.trades.total} · 단지 ${r.complexes.n} · 시군구 ${r.sgg.n} · 통계 ${r.stat_kinds.n}종 · solved ${r.solved}(${r.solved_show ? '보임' : '숨김'}) · 오늘의 통계 ${r.today_stat ? r.today_stat.k : '없음'} → ${o.out}`);
}
module.exports = { build, ieyo, sumManifest, solvedCalc, todayStat, closedMonth, agoText, parseKst, kstIso, TRADE_KINDS };
