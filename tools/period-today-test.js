/* 모든 기간 해석 함수가 오늘(한국 시간) 기준인지 — 가짜 시계 공통 시험(calendar-words-test 의 시각을 종류별 거래·거래량·단지 실거래·비서 도구까지 넓힘).
   2027.01.01 에 '작년'이 최근 24개월(상가·빌라 등)·최근 3개월(거래량)로, '올해'가 지난해로 나가던 것 — node tools/period-today-test.js */
const fs = require('fs'), path = require('path'), cp = require('child_process'), ROOT = process.env.ROOT || path.join(__dirname, '..'), A = f => require(path.join(ROOT, 'assets', f));
if (!process.env.PT_TZ) { let bad = 0; for (const TZ of ['Asia/Seoul', 'UTC', 'America/Los_Angeles']) { const r = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { TZ, PT_TZ: TZ }), encoding: 'utf8' }); process.stdout.write(r.stdout + r.stderr); if (r.status !== 0) bad++; } console.log(`period-today: 시간대 3곳 중 실패 ${bad}곳`); process.exit(bad ? 1 : 0); }
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; if (bad <= 10) console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 320)); } };
const RD = Date; let NOW = 0; class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const K = A('asst-kind.js'), V = A('volume-core.js'), AV = A('asst-volume.js'), MK = A('asst-market.js'), HY = A('assistant-hybrid.js'), TL = A('trade-list.js'), AT = A('assistant-tools.js'), SC = A('answer-schema.js');
const p2 = n => String(n).padStart(2, '0'), eom = ym => `${ym}${p2(new RD(RD.UTC(+ym.slice(0, 4), +ym.slice(4), 0)).getUTCDate())}`, add = (ym, k) => { const v = +ym.slice(0, 4) * 12 + +ym.slice(4) - 1 + k; return `${Math.floor(v / 12)}${p2(v % 12 + 1)}`; };
/* 시각 → [작년, 올해, 지난달, 이번 달, 작년 하반기, 지난 분기] 의 [첫 달, 끝 달] — 손으로 적은 답 */
const W = ['작년', '올해', '지난달', '이번 달', '작년 하반기', '지난 분기'], A26 = [['202601', '202612'], ['202701', '202712'], ['202612', '202612'], ['202701', '202701'], ['202607', '202612'], ['202610', '202612']];
const T = { '2026-12-31T23:59': [['202501', '202512'], ['202601', '202612'], ['202611', '202611'], ['202612', '202612'], ['202507', '202512'], ['202607', '202609']], '2027-01-01T00:00': A26, '2027-01-01T08:59': A26, '2027-01-01T09:00': A26, '2027-01-02T00:00': A26,
  '2027-02-28T23:59': [A26[0], A26[1], ['202701', '202701'], ['202702', '202702'], A26[4], A26[5]], '2027-03-01T00:00': [A26[0], A26[1], ['202702', '202702'], ['202703', '202703'], A26[4], A26[5]], '2027-07-01T00:00': [A26[0], A26[1], ['202706', '202706'], ['202707', '202707'], A26[4], ['202704', '202706']],
  '2028-02-29T00:00': [['202701', '202712'], ['202801', '202812'], ['202801', '202801'], ['202802', '202802'], ['202707', '202712'], ['202710', '202712']], '2028-02-29T23:59': [['202701', '202712'], ['202801', '202812'], ['202801', '202801'], ['202802', '202802'], ['202707', '202712'], ['202710', '202712']] };
/* 자료: 2024년 1월부터 어제까지 다달이 (달 번호 + 해 끝 두 자리)건 — 건수로 어느 달을 셌는지 알 수 있음 */
const nOf = ym => +ym.slice(4) + (+ym.slice(2, 4));
const ROW = { comm: d => [d, '가동', '', '업무', '', 80, 120, 1, 30000, 0, 2001], villa: d => [d, '가동', '1', '나빌라', 50, 30, 2, 20000, 0], house: d => [d, '가동', '단독', '1*', 100, 200, 2000, 30000, 0], land: d => [d, '가동', '1*', '대', '', 300, 9000, 0] }; ROW.bldg = ROW.indu = ROW.comm;
(async () => {
  const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'bjd.json'), 'utf8'));
  for (const at of Object.keys(T).sort()) {
    NOW = RD.parse(at + ':00+09:00'); global.Date = FD; const td = at.slice(0, 10), end = new RD(RD.parse(td + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10).replace(/-/g, ''), endM = end.slice(0, 6);
    const rows = (k, y) => { const R = []; for (let m = 1; m <= 12; m++) { const ym = `${y}${p2(m)}`; for (let i = 0; i < nOf(ym); i++) { const d = `${ym}${p2(1 + i % 28)}`; if (d <= end) R.push(ROW[k](+d)); } } return R; };
    const months = []; for (let m = '202401'; m <= endM; m = add(m, 1)) months.push(m); const nIn = (a, b) => { let s = 0; for (let m = a; m <= b; m = add(m, 1)) for (let i = 0; i < nOf(m); i++) if (m >= '202401' && `${m}${p2(1 + i % 28)}` <= end) s++; return s; };
    const idx = k => { const y = {}; for (let q = 2024; q <= +end.slice(0, 4); q++) { const n = rows(k, q).length; if (n) y[q] = n; } return { at: 'r2', y, pub: '2011', from: '20110101', to: end, miss: [] }; };
    const bin = async p => { const m = /tx\/([a-z]+)\/\d{5}\/(\d{4})/.exec(String(p)); return m ? Buffer.from(JSON.stringify({ r: rows(m[1], m[2]) })) : null; }; global.fetch = async u => { const b = await bin(u); return { ok: !!b, arrayBuffer: async () => b, json: async () => null }; }; Object.keys(TL.TXC).forEach(x => delete TL.TXC[x]);
    const E = { bjd: async () => B, regionFind: MK.regionFind, sggName: () => '', getBin: bin, commDoc: async () => ({ to: endM, tr: { g: [], c: rows('comm', +endM.slice(0, 4)).slice(-3) } }), loadDoc: async (f, c) => { const m = /^tx\/([a-z]+)$/.exec(f); return m ? idx(m[1]) : f === 'offi' ? { to: endM, units: [{ d: '가동', n: '가오피스텔', t: [].concat(...months.map(ym => Array.from({ length: nOf(ym) }, (x, i) => [+`${ym}${p2(1 + i % 28)}`, 30, 3, 20000, 0, 0]).filter(r => String(r[0]) <= end))) }] } : f === 'villa' ? { to: endM, b: [] } : f === 'house' ? { to: endM, ta: [] } : f === 'comm' ? { to: endM, tr: {} } : f === 'land' ? { to: endM, e: {} } : null; } };
    /* 거래량 자료(단독·다가구: 달 배열) — 끝 달 = 어제가 든 달, 신고 끝난 달 = 그 앞 달 */
    const arr = months.map(nOf), okM = add(endM, -1), F = { to: endM, ok: okM, v: td, kr: { nm: '전국', t: arr, r: arr }, sid: {}, g: { 11680: { nm: '강남구', t: arr, r: arr } } }; V.setFetch(async u => (/house\/index/.test(u) ? F : /house\/11680/.test(u) ? { to: endM, ok: okM, t: { n: arr }, e: {} } : null));
    for (let i = 0; i < W.length; i++) { const w = W[i], [a, b] = T[at][i], want = nIn(a, b > endM ? endM : b), none = a > endM, lab = a === b ? `${a.slice(0, 4)}년 ${+a.slice(4)}월` : `${a.slice(0, 4)}년 ${+a.slice(4)}~${+b.slice(4)}월`;
      for (const q of [`강남구 상가 ${w} 거래`, `강남구 건물 ${w} 거래`, `강남구 빌라 ${w} 거래`, `강남구 단독주택 ${w} 거래`, `강남구 공장 ${w} 거래`, `강남구 오피스텔 ${w} 거래`, `강남구 토지 ${w} 거래`]) { const r = await (K.commQ(q) ? K.commAnswer : K.kindAnswer)(q, E, td).catch(e => ({ err: String(e) })), s = JSON.stringify((r || {}).card || r || '');
        if (none) t(`${at} ${q}: 아직 신고 전`, /계약까지만 신고가 들어와 있어/.test(s) && !/신고된 것이 없어요/.test(s), s); else t(`${at} ${q}: ${lab} ${want}건`, s.indexOf(`${lab} ${want.toLocaleString('ko-KR')}건`) > 0, s); }
      /* 거래량: 답 글과 도구 */
      const r = await AV.answer(`강남구 단독주택 ${w} 거래량`, { VOL: V, today: td, ctx: { sgg: [{ code: '11680', name: '강남구', short: '서울' }], sido: [] }, G: { extract: () => ({ region: { code: '11680' } }) } }), vn = (() => { let s = 0; for (let m = a; m <= (b > endM ? endM : b); m = add(m, 1)) s += nOf(m); return s; })();
      if (none) t(`${at} 거래량 ${w}: 셀 수 없다고`, r && /아직 셀 수 없어요/.test(r.say), r && r.say); else t(`${at} 거래량 ${w}: ${vn}건`, r && r.say.indexOf(`${lab} 계약 ${vn.toLocaleString('ko-KR')}건`) > 0, r && r.say);
      const g = HY.calFill ? HY.calFill({ kind: 'house' }, `강남구 단독주택 ${w} 거래량`, td) : {}; t(`${at} 도구 칸 ${w}`, g.from === `${a.slice(0, 4)}-${a.slice(4)}` && g.to === `${b.slice(0, 4)}-${b.slice(4)}`, g);
      const tr = await AT.run({ tool: 'trade_volume', args: Object.assign({ kind: 'house', code: '11680' }, g) }, { VOL: V }), P = tr.ok && tr.value.period; t(`${at} trade_volume ${w}`, P && (none ? P.n === null && /0건이라는 뜻이 아니에요/.test(P.say) : P.n === vn), P || tr);
      if (P && P.n != null && (b >= okM ? b > okM : false)) t(`${at} ${w}: 신고가 덜 들어온 달은 1년 앞과 견주지 않음`, P.yago === null, P);
      /* 아파트 단지 실거래 */
      const key8 = td.replace(/-/g, ''), mp = MK.periodOf(`${w} 실거래`, td); t(`${at} 단지 실거래 ${w}`, mp && mp.from.replace(/-/g, '') === a + '01' && mp.to.replace(/-/g, '') === (w === '이번 달' ? key8 : eom(b)), mp); }
  }
  global.Date = RD;
  /* 거래량 누락 표시 */
  if (V.calCount) { const a = Array.from({ length: 36 }, () => 10), at = (m, v) => { const b = a.slice(); b[35 - m] = v; return b; };
    let r = V.calCount(at(5, null), '202612', '202611', '202601', '202612'); t('못 받은 달이 섞이면 합계를 내지 않음', r.n === null && /2026년 7월 자료가 없어요/.test(r.say), r);
    r = V.calCount(a, '202612', '202611', '202301', '202312'); t('자료 시작 전', r.n === null && /2024년 1월부터 있어요/.test(r.say), r); r = V.calCount(a, '202612', '202611', '202601', '202606'); t('다 아는 기간은 1년 앞과', r.n === 60 && r.yago === 60, r);
    const ch = SC.chartsOf([{ tool: 'trade_volume', r: { ok: true, asOf: '2026년 11월 계약까지', value: { code: '11680', area: '강남구', monthly: [['202608', 3], ['202609', null], ['202610', 5], ['202611', 6]] } } }]); t('그래프에서 빠진 달을 밝힘', ch[0] && /2026년 9월은 자료를 받지 못해/.test(ch[0].open), ch); } else t('calCount', false);
  { const LI = { to: '202612', sido: [{ n: '제주특별자치도', g: [{ c: '50110', n: '제주시' }, { c: '50130', n: '서귀포시' }] }] }, mk = o => { const u = async p => (/land\/index|comm\/index/.test(p) ? Object.assign({ sgg: { 50110: {}, 50130: {} } }, LI) : /50110/.test(p) ? o.a : /50130/.test(p) ? o.b : null); V.setFetch(u); };
    mk({ a: { to: '202612', s: { n: new Array(36).fill(5) } }, b: null }); let r = await V.query({ kind: 'land', code: 's15' }); t('시·도 토지: 못 받은 시·군 이름을 대고 합계를 내지 않음', !r.ok && /서귀포시 자료를 지금 받지 못했/.test((r.value || {}).say || ''), r);
    mk({ a: { to: '202612', hm: '202401', n: { c: [0].concat(new Array(36).fill(3)) } }, b: null }); r = await V.query({ kind: 'shop', code: 's15' }); t('시·도 상가: 마찬가지', !r.ok && /서귀포시/.test((r.value || {}).say || ''), r);
    mk({ a: { to: '202612', hm: '202401', tr: {} }, b: null }); r = await V.query({ kind: 'shop', code: '50110' }); t('건수 칸이 없는 파일은 0건이 아니라 모름', !r.ok, r); }
  /* 견주려고 두 번 부른 기간을 하나로 덮지 않음 · 빠뜨렸을 때만 채움 */
  { const q = '강남구 작년과 재작년 단독주택 거래량 비교해줘', td = '2027-01-01', g = (f, e) => { const r = HY.groundArgs('trade_volume', Object.assign({ kind: 'house', region: '강남구' }, f ? { from: f, to: e } : {}), [q], [], { today: td, utexts: [q] }).args; return `${r.from}~${r.to}`; };
    for (const [f, e, w] of [['2026-01', '2026-12', '2026-01~2026-12'], ['2025-01', '2025-12', '2025-01~2025-12'], ['2025', '2025', '2025-01~2025-12'], ['2019-01', '2019-12', '2026-01~2026-12'], ['', '', '2026-01~2026-12']]) t(`두 해 비교: 넣은 값 ${f || '없음'} → ${w}`, g(f, e) === w, g(f, e)); }
  /* 지역마다 자료 시작이 다르면 앞 달은 모름(0건으로 더하지 않음) */
  { const LI = { to: '202612', sido: [{ n: '제주특별자치도', g: [{ c: '50110', n: '제주시' }, { c: '50130', n: '서귀포시' }] }] }; V.setFetch(async p => (/land\/index/.test(p) ? LI : /50110/.test(p) ? { to: '202612', s: { n: new Array(36).fill(10) } } : /50130/.test(p) ? { to: '202612', s: { n: new Array(24).fill(20) } } : null));
    let r = await V.query({ kind: 'land', code: 's15', from: '2024-01', to: '2024-12' }); t('짧은 지역이 섞인 2024년은 합계를 내지 않음', r.ok && r.value.period.n === null && /자료가 없어요/.test(r.value.period.say), r.value && r.value.period); r = await V.query({ kind: 'land', code: 's15', from: '2026-01', to: '2026-10' }); t('둘 다 있는 기간은 300건', r.ok && r.value.period.n === 300 && r.value.period.yago === 300, r.value && r.value.period); }
  /* 여러 단지·여러 기간 × 자료 범위: 말한 단지·기간을 하나도 말없이 빼지 않고, 자료 밖·아직 신고 전을 0건이라 하지 않음 */
  { const mk = (apt, n25, n26) => { const r = []; for (let i = 0; i < n25; i++) r.push([20250101 + i, 84.9, 3, 200000, 0]); for (let i = 0; i < n26; i++) r.push([20260301 + i, 84.9, 5, 300000, 0]); return ['11710', '잠실동', apt, '84㎡대', 84.9, 9, [], '', '1', 1, [], r]; };
    const F = { months: ['202401', '202612'], units: [mk('가단지', 3, 7), mk('나단지', 2, 0), ['11710', '잠실동', '다단지', '84㎡대', 84.9, 1, [], '', '1', 1, [], [[20261229, 84.9, 2, 1000, 0]]]] }, E = { tlist: async () => null, loadPrice: async () => F, loadRent: async () => null };
    const pk = a => ({ q: a, pick: { sd: 's00', code: '11710', dong: '잠실동', jibun: '1', apt: a }, cands: [] }), cd = a => ({ q: a, pick: null, cands: [{ code: '11710', dong: '잠실동', apt: a }, { code: '27260', dong: '범어동', apt: a }] }), td = '2027-01-02';
    const H = async (q, segs, more) => { const r = await MK.periodMany(q, E, td, { segs, more }); return r && { h: r.list.map(x => x.card ? x.card.head + ' / ' + x.card.ex : x.ask.t), note: r.note }; };
    let r = await H('가단지랑 나단지 작년 실거래', [pk('가단지'), pk('나단지')]); t('두 단지 작년', r && r.h.length === 2 && /^가단지 매매 2026년 1~12월 확인 거래 7건/.test(r.h[0]) && /최신 4건만/.test(r.h[0]) && /^나단지 매매 2026년 1~12월 확인 거래 0건.*실제 거래가 없다는 뜻은 아니에요/.test(r.h[1]), r);
    r = await H('가단지 작년과 재작년 실거래', [pk('가단지')]); t('한 단지 두 해', r && r.h.length === 2 && /2026년 1~12월 확인 거래 7건/.test(r.h[0]) && /2025년 1~12월 확인 거래 3건/.test(r.h[1]), r);
    r = await H('가단지 나단지 2025년 2026년 실거래', [pk('가단지'), pk('나단지')]); t('두 단지 × 두 해', r && r.h.length === 4, r);
    r = await H('가단지랑 나단지 올해 실거래', [pk('가단지'), pk('나단지')]); t('아직 신고 전인 올해는 0건이 아님', r && r.h.every(x => /아직 확인할 수 없어요/.test(x) && !/확인 거래 0건/.test(x)), r);
    r = await H('가단지랑 나단지 2023년 실거래', [pk('가단지'), pk('나단지')]); t('자료 시작 전은 0건이 아님', r && r.h.every(x => /자료가 없는 기간/.test(x) && /2024년 1월 계약부터/.test(x)), r);
    r = await H('가단지랑 다른 작년 실거래', [pk('가단지'), cd('다른')]); t('한쪽이 여러 곳이면 그쪽만 되물음', r && /^가단지/.test(r.h[0]) && /'다른'.*어느 단지인가요/.test(r.h[1]), r);
    r = await H('가단지 나단지 다단지 라단지 작년 실거래', [pk('가단지'), pk('나단지'), pk('다단지')], true); t('못 보여 준 단지가 있으면 밝힘', r && r.h.length === 3 && /3곳까지/.test(r.note), r);
    r = await H('지난달 가단지랑 나단지 실거래', [pk('가단지'), pk('나단지')]); t('지난달도 두 단지', r && r.h.length === 2, r);
    t('단지·기간 하나는 한 단지 답 그대로', (await H('가단지 작년 실거래', [pk('가단지')])) === null); }
  { const KD = require(path.join(ROOT, 'assets', 'asst-kind.js')), d = KD.dropPeriod; for (const [a, b, w] of [['강남구 작년 아파트 실거래', '최근 6개월', '강남구 아파트 실거래'], ['강남구 최근 1년 땅 거래', '작년은?', '강남구 땅 거래'], ['강남구 작년 상반기 땅 거래', '올해 1분기', '강남구 땅 거래'], ['강남구 작년 땅 거래', '임야', '강남구 작년 땅 거래'], ['이번 주택 거래 강남구', '작년', '이번 주택 거래 강남구'], ['지난 해운대구 땅 거래', '작년', '지난 해운대구 땅 거래']]) t(`이어 묻기 기간 ${a} + ${b}`, d(a, b) === w, d(a, b)); }
  { const G = fs.readFileSync(path.join(ROOT, 'assets', 'guide.js'), 'utf8'); t('화면 경로가 periodMany 를 먼저 부름', G.indexOf('.periodMany(t,') > 0 && G.indexOf('.periodMany(t,') < G.indexOf('.periodAnswer(t,')); }
  /* 한국 0~9시에 하루 밀리는 '오늘'(UTC 날짜)을 새로 만들지 않기 — 남은 곳은 세금(보호)·로그인 만료뿐 */
  { const keep = /^(asst-tool-tax2|auth|guard-core)\.js$/, L = fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /\.js$/.test(f) && !keep.test(f) && /new Date\(\)\.toISOString\(\)/.test(fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8'))); t('UTC 날짜를 오늘로 쓰는 파일 없음', L.length === 0, L); }
  console.log(`period-today(${process.env.PT_TZ}): ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(e => { global.Date = RD; console.log('시험 중단', e); process.exitCode = 1; });
