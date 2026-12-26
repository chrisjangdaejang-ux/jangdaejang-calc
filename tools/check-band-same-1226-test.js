'use strict';
/* 매물 가격 확인 평형 고르기 · 화면끼리 같은 숫자(12/26 운영 확인) — 실행: node tools/check-band-same-1226-test.js
   문제: '퇴계이안 84㎡' 매물 글에서 전용 72.79㎡(다른 평형대) 거래로 읽어 최근 시세 5건 3억 2,050만, 비교 기준 = 72.79㎡ 거래 3.3㎡당 × 84㎡ = 3억 6,928만으로 부풀려짐.
        지도·내 집·내 비서는 84㎡대(3건 3억 2,500만).
   고친 것(assets/check-core.js):
   ① 사용자가 쓴 면적(전용 84㎡·84㎡·84타입·84A·34평·공급 ㎡)을 지도·내 집과 같은 평형대 이름 규칙(bandLabelOf)으로 먼저 맞춤
   ② 같은 타입 거래가 있으면 면적을 실제 거래 전용(84.99㎡)으로 맞추고 거래 금액 가운데값 그대로(3.3㎡당 × 면적 안 씀)
   ③ 그 평형대가 단지에 없으면 확인을 받고(bandMiss) 화면에 '단지·면적 확인' 안내
   자료: tools/fixtures/check-band-1226.json — 공개 자료 2026-12-26 판에서 전국 단지 몇 곳(지번은 J1… 로 바꿈) */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const M = require('../assets/mine-core.js'); global.JDJ_MINE = M;
const CK = require('../assets/check-core.js'), P = require('../assets/price-sheet.js'), X = require('../assets/asst-tool-check.js');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/check-band-1226.json'), 'utf8'));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const months = F.months, to = String(months[months.length - 1]);
for (const [g, s] of Object.entries(F.sgg)) { P.RECX[g] = { u: s.rec, last: s.last, to: s.to }; if (s.hto) P.PTO[g] = String(s.hto); }

/* 화면(check/index.html)과 같은 흐름: 매물 글 → parseArea → pickAptBand → aptEval(area = 쓴 전용 또는 고른 타입 면적) */
function screen(g, name, text) {
  const units = F.sgg[g].units, bs = units.filter(u => u[2] === name).sort((a, b) => a[4] - b[4]);
  const ar = CK.parseArea(text), pk = CK.pickAptBand(bs, ar, M.areaTypes), b = pk.pick && pk.pick.band;
  if (!b) return { pk, ar };
  const Xr = CK.aptEval({ M, bands: bs, units, band: b[3], area: (ar && ar.excl) || 0, shownArea: pk.pick.exclusive, months, to, toD: P.sggLast(g, units), withRecent: P.withRecent, price: 0, kind: 'sale' });
  return { pk, ar, b, X: Xr, now: P.bandRecent(Xr.row, 3, units), mine: P.bandRecent(b, 3, units) };
}

/* ① 퇴계이안(춘천) — 운영에서 본 숫자 */
{ const g = '51110';
  for (const t of ['퇴계이안 84㎡ 3억 3,000', '퇴계이안 전용 84㎡', '퇴계이안 84타입', '퇴계이안 84A 10층', '퇴계이안 34평', '퇴계이안 공급/전용 112.4/84.99㎡', '퇴계이안 전용 85']) {
    const r = screen(g, '퇴계이안', t);
    ok(r.b && r.b[3] === '84㎡대' && !r.pk.confirm, `${t}: 84㎡대(확인 없이) — ${r.b && r.b[3]} ${r.pk.confirm}`);
    ok(r.X && r.X.area === 84.99, `${t}: 계산 면적 = 실제 거래 전용 84.99㎡ — ${r.X && r.X.area}`);
    ok(r.X && r.X.r && r.X.r.same && r.X.r.pts.every(p => r.X.own.some(x => x.amt === p.amt)), `${t}: 같은 타입 거래 금액 그대로(same — 점 그림도 실제 금액)`);
    ok(r.X && r.X.r && r.X.r.base < 34000 && r.X.r.base > 30000, `${t}: 비교 기준이 부풀지 않음(3억~3억 4천) — ${r.X && r.X.r && r.X.r.base}`);
    ok(r.now && r.mine && r.now.med === 32500 && r.now.n === 3 && r.mine.med === r.now.med && r.mine.n === r.now.n, `${t}: 최근 시세 = 지도·내 집 84㎡대 3건 3억 2,500만 — ${r.now && r.now.med}/${r.now && r.now.n}`);
    ok(!r.X.bandMiss, `${t}: 평형대 어긋남 없음`);
  }
  /* 3.3㎡당 × 84㎡ 로 계산하지 않음: base = 같은 타입 거래 금액 가운데값 */
  const r = screen(g, '퇴계이안', '퇴계이안 84㎡');
  const amts = r.X.own.filter(t => t.d >= r.X.r.from && t.d <= r.X.r.to).map(t => t.amt).sort((a, b) => a - b), k = amts.length;
  ok(r.X.r.base === Math.round(k % 2 ? amts[(k - 1) / 2] : (amts[k / 2 - 1] + amts[k / 2]) / 2), '비교 기준 = 그 기간 같은 타입 거래 금액 가운데값: ' + r.X.r.base);
  /* 세영리첼(74㎡대 72.79㎡만 있는 단지)에 84㎡ 매물을 넣으면: 확인을 받고 bandMiss 로 알림 */
  const s = screen(g, '춘천퇴계 세영리첼아파트', '84㎡ 3억 3,000');
  ok(s.b && s.b[3] === '74㎡대' && s.pk.confirm === true, '84㎡대가 없는 단지: 가장 가까운 74㎡대를 고르되 확인 받음');
  ok(s.X.bandMiss && s.X.bandMiss.want === '84㎡대' && s.X.bandMiss.got === '74㎡대', '84㎡대가 없는 단지: bandMiss 알림');
  /* 59·114 평형 */
  for (const [t, band] of [['59㎡', '59㎡대'], ['25평', '59㎡대'], ['114㎡', '114㎡대'], ['114타입', '114㎡대'], ['전용 112㎡', '114㎡대']]) {
    const q = screen(g, '퇴계이안', '퇴계이안 ' + t);
    ok(q.b && q.b[3] === band && q.now && q.mine && q.now.med === q.mine.med && q.now.n === q.mine.n, `퇴계이안 ${t}: ${band} · 최근 시세 화면끼리 같음`);
  }
  const q = screen(g, '퇴계이안', '퇴계이안 114㎡');
  ok(q.X.area === 112.47 && q.X.r.same, '114㎡ → 114㎡대 실제 전용 112.47㎡ 거래 금액 그대로: ' + q.X.area);
}

/* ② 전국 단지: 공급/전용 표기가 다른 단지(은마 31평 = 전용 76.79·34평 = 84.43, 해운대 84㎡대 81.4·84.6 두 타입 등)와 59·84·114 평형 */
const CASES = [
  ['11680', '은마', [['84㎡', '84㎡대', 84.43], ['34평', '84㎡대', 84.43], ['84타입', '84㎡대', 84.43], ['전용 76㎡', '74㎡대', 76.79], ['31평', '74㎡대', 76.79], ['공급 102㎡', '74㎡대', 76.79], ['공급 112㎡', '84㎡대', 84.43]]],
  ['11680', '도곡렉슬', [['59㎡', '59㎡대'], ['25평', '59㎡대'], ['84㎡', '84㎡대'], ['34평', '84㎡대'], ['114㎡', '114㎡대', 114.99]]],
  ['26350', '해운대힐스테이트위브', [['59㎡', '59㎡대'], ['84㎡', '84㎡대', 84.59], ['전용 81㎡', '84㎡대', 81.38], ['34평', '84㎡대', 84.59], ['114㎡', '114㎡대', 114.75]]],
  ['51110', '춘천후평우미린뉴시티', [['59㎡', '59㎡대'], ['84㎡', '84㎡대'], ['84A', '84㎡대'], ['34평', '84㎡대']]],
  ['52111', '힐스테이트어울림효자', [['59㎡', '59㎡대'], ['84㎡', '84㎡대', 84.99], ['34평', '84㎡대', 84.99]]],
  ['48121', '창원중동유니시티1단지', [['59㎡', '59㎡대'], ['84㎡', '84㎡대', 84.38], ['74㎡', '74㎡대', 72.88], ['114㎡', '114㎡대']]],
  ['43113', '서청주파크자이', [['59형', '59㎡대'], ['84㎡', '84㎡대'], ['114㎡', '114㎡대', 111]]],
  ['50110', '대림이편한세상1차', [['59㎡', '59㎡대'], ['84㎡', '84㎡대', 84.99], ['34평', '84㎡대']]],
  ['30170', '도마e편한세상포레나', [['59㎡', '59㎡대'], ['84B타입', '84㎡대'], ['25평', '59㎡대']]],
  ['27260', '캐슬골드파크4단지', [['59㎡', '59㎡대'], ['84㎡', '84㎡대'], ['114㎡', '114㎡대', 116.82]]]
];
for (const [g, name, list] of CASES) for (const [t, band, area] of list) {
  const r = screen(g, name, `${name} ${t} 매매`);
  ok(r.b && r.b[3] === band, `${name} ${t}: 평형대 ${band} — ${r.b && r.b[3]}`);
  if (!r.X) { ok(false, `${name} ${t}: 계산 결과 없음`); continue; }
  if (area) ok(r.X.area === area, `${name} ${t}: 계산 면적 ${area} — ${r.X.area}`);
  ok(r.now && r.mine && r.now.med === r.mine.med && r.now.n === r.mine.n && r.now.from === r.mine.from && r.now.to === r.mine.to, `${name} ${t}: 매물 가격 확인 최근 시세 = 지도·내 집(같은 평형 행·같은 기간) — ${r.now && r.now.med} / ${r.mine && r.mine.med}`);
  ok(!r.X.bandMiss, `${name} ${t}: 평형대 어긋남 없음`);
  /* 같은 타입 거래만으로 계산하면 금액 그대로(3.3㎡당 × 면적 아님) */
  if (r.X.r && r.X.scope === 'band' && r.X.own.every(x => Math.abs(x.area - r.X.area) <= 0.5)) ok(r.X.r.same, `${name} ${t}: 같은 타입 거래뿐이면 금액 그대로(same)`);
}

/* ③ 내 비서 price_check(AI 도구)도 같은 함수 — 같은 단지·면적이면 화면과 같은 기준 값·면적 */
(async () => {
  for (const [g, name, list] of CASES.concat([['51110', '퇴계이안', [['84㎡'], ['34평']]]])) {
    const units = F.sgg[g].units, u0 = units.find(u => u[2] === name);
    const E = { M, CK, loadUnits: async () => units, months };
    for (const [t] of list) {
      const r = screen(g, name, `${name} ${t}`); if (!r.X) continue;
      const area = (r.ar && r.ar.excl) || r.pk.pick.exclusive;
      const a = await X.priceCheck({ danji: { code: g, dong: u0[1], apt: name, jibun: u0[8] }, price: 30000, area, band: r.b[3] }, E);
      ok(a && a.ok && a.value.area === r.X.area, `내 비서 ${name} ${t}: 면적 ${a && a.value && a.value.area} = 화면 ${r.X.area}`);
      const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), q = m % 1e4; return e && q ? `${e}억 ${q.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${q.toLocaleString('ko-KR')}만 원`; };
      const said = a && a.ok && a.basis ? a.basis.join(' ') : '';
      ok(!r.X.r || said.includes('비교 기준 ' + won(r.X.r.base)), `내 비서 ${name} ${t}: 비교 기준 = 화면 ${r.X.r && won(r.X.r.base)} — ${said.slice(0, 120)}`);
    }
  }

  /* ④ 평형대 이름 규칙 = 자료의 평형대 이름(엔진 규칙) — 자료 속 모든 개별 거래 전용면적 */
  let n = 0, bad = 0;
  for (const s of Object.values(F.sgg)) for (const u of s.units) for (const t of u[11] || []) { n++; if (CK.bandLabelOf(t[1]) !== u[3]) bad++; }
  ok(n > 1000 && bad === 0, `평형대 규칙: 거래 ${n}건 중 다른 이름 ${bad}건`);
  ok([[44.99, '40㎡ 이하'], [45, '49㎡대'], [59.99, '59㎡대'], [65, '74㎡대'], [84.99, '84㎡대'], [90, '99㎡대'], [112.47, '114㎡대'], [125, '135㎡대'], [150, '150㎡ 이상']].every(([a, l]) => CK.bandLabelOf(a) === l), '평형대 경계값');

  /* ⑤ 글 읽기: 타입 표기 · 이름에 '타입'이 남지 않음 */
  for (const [t, ex, nm] of [['퇴계이안 84타입 3억3천', 84, '퇴계이안'], ['은마 84A 12층 34억', 84, '은마'], ['래미안 84B타입 25억', 84, '래미안'], ['서청주파크자이 59형 3억', 59, '서청주파크자이'], ['롯데캐슬 114 타입 9억', 114, '롯데캐슬']]) {
    const p = CK.parseListing(t); ok(p.area && p.area.excl === ex && p.area.basis === 'type' && p.name === nm, `글 읽기 '${t}' → 전용 ${ex}·이름 ${nm} — ${JSON.stringify(p.area)} ${p.name}`);
  }
  ok(CK.parseArea('34평형').basis === 'py-supply' && CK.parseArea('101동 1202호 84㎡').excl === 84, '평형·동호수 읽기는 그대로');

  /* ⑥ 화면 문구: 같은 타입이면 '금액 가운데값', 확인 칸은 면적을 채워도 받음, 평형대 없는 단지 안내 */
  const h = fs.readFileSync(path.join(ROOT, 'check/index.html'), 'utf8');
  ok(/const baseHow = \(r, area\) => r\.same \?/.test(h) && /\$\{baseHow\(r, area\)\}/.test(h), '비교 기준 설명이 same 이면 거래 금액 가운데값');
  ok(/\(confirmArea && !confirmArea\.checked\)\)\)/.test(h), '확인 칸이 있으면 면적이 있어도 확인 받음');
  ok(/X\.bandMiss \?/.test(h) && /noBand \?/.test(h), '평형대가 없는 단지 안내(결과·입력 칸)');
  ok(!/건\(직거래 제외\)을/.test(h), "점 그림 설명에 '직거래 제외'(실제는 포함) 문구 없음");

  console.log(`check-band-same-1226: ${pass} 통과 · ${fail} 실패`);
  process.exitCode = fail ? 1 : 0;
})();
