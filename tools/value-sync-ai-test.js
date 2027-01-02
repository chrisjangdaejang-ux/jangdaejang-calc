/* #654 값 일치 점검(12/26) AI 답 불일치 3건 시험: node tools/value-sync-ai-test.js
   A. 단지 시세(recent_trades): 이번 달 신고 중 계약(price_recent)까지 '가장 최근 계약' · 첫 줄(head) = 지도·내 집과 같은 최근 3개월 가운데값·건수·기간
   B·C. 동·구 시세 기간: region_lease 와 기간별 표(tradesFor)가 '오늘'·'동 마지막 계약일'이 아니라 공개 자료 끝 날부터 센 1년(검색 화면 trades/ 와 같음)
   자료: tools/fixtures/danji-routing.json(공개 자료 일부) + 가상 신고 중 계약(지번 없음) */
'use strict';
const fs = require('fs'), path = require('path');
const T = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), A = require('../assets/ask-core.js'), TL = require('../assets/trade-list.js'), HYB = require('../assets/assistant-hybrid.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'danji-routing.json'), 'utf8'));
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
(async () => {
  /* A */
  const u = FX.price.find(x => x[2] === '은마'), D = { code: u[0], dong: u[1], apt: u[2], jibun: String(u[8] == null ? '' : u[8]) };
  const last = FX.months[FX.months.length - 1], nextM = (() => { const y = +last.slice(0, 4), m = +last.slice(4, 6); return m === 12 ? (y + 1) + '01' : y + String(m + 1).padStart(2, '0'); })();
  const recDate = nextM + '08', rec = { to: last, u: { [`${u[1]}|${D.jibun}|${u[2]}`]: [[+recDate, u[4], 1, 281000, 0, u[3], 0]] } };
  let asked = [];
  const env = { M, A, months: FX.months, dataAt: FX.updated, sggName: c => FX.sgg[c] || '', loadUnits: async c => FX.price.filter(x => x[0] === c), loadRent: async c => FX.rent[c] || null,
    loadAux: async p => { asked.push(p); return p === 'price_recent/' + u[0] ? rec : null; } };
  const r = await T.TOOLS.recent_trades.run({ danji: D, area: u[4] }, env);
  t(asked.indexOf('price_recent/' + u[0]) >= 0, 'A: 이번 달 신고 중 계약 파일을 받음', asked);
  const dk = `${recDate.slice(0, 4)}.${recDate.slice(4, 6)}.${recDate.slice(6, 8)}`;
  t(r.ok && r.value.last[0] && r.value.last[0].date === dk && r.value.last[0].amt === 281000, 'A: 가장 최근 계약 = 신고 중 계약', r.value && r.value.last);
  const sm = M.bandSummary(u, FX.months);
  t(r.ok && new RegExp(`최근 3개월\\([0-9.]+~[0-9.]+ 계약\\) ${sm.recent3}건 가운데값`).test(r.value.head) && r.value.head.indexOf(`가장 최근 계약 ${dk}`) >= 0 && r.basis[0] === r.value.head, 'A: 첫 줄 = 3개월 가운데값·건수·기간 + 최근 계약', r.value && r.value.head);
  t(/이번 달 신고 중 계약 포함/.test(r.asOf || ''), 'A: 출처 줄에 최근 계약일', r.asOf);
  TL.REC && delete TL.REC[u[0]];
  /* B·C — region_lease: 끝 날 = 공개 자료 끝(all[0].date = 2026.11.13), 오늘(2026.12.26)·동 마지막 계약(2026.09.22) 아님 */
  const G = require('../assets/guide-core.js');
  const mkRows = ds => ds.map((d, i) => ({ dong: '가동', name: 'A' + i, area: 60, amt: 10000 + i, date: d }));
  const saleRows = mkRows(['20260922', '20260101', '20251120', '20251110']), allSale = [{ dong: '나동', name: 'X', area: 60, amt: 1, date: '20261113' }].concat(saleRows);
  const E2 = { today: '2026-12-26', L: TL, G, tradesFor: async k => /rent/.test(k) ? { sd: '서울특별시', gu: '강남구', dong: '가동', rows: [], all: [] } : { sd: '서울특별시', gu: '강남구', dong: '가동', rows: saleRows, all: allSale } };
  const rl = await T.TOOLS.region_lease.run({ kind: 'villa', region: '강남구', dong: '가동' }, E2);
  t(rl.ok && /2025\.11\.14~2026\.11\.13 계약/.test((rl.basis || [])[0] || '') && /매매 (중간값|가운데값) — .* — 3건/.test((rl.value.rows || [])[0] || '') && /최근 1년 2025\.11\.14~2026\.11\.13 계약/.test((rl.value.rows || [])[0] || ''), 'B·C: region_lease 1년 = 공개 자료 끝 2026.11.13부터(3건 — 11.10 계약 빠짐)', rl);
  /* 2차(12/27): 가정이 글 한 줄인 도구 결과에서 멈추지 않음(광주 북구 다가구 월세 → 'AI 연결이 원활하지 않아') */
  let gf = null; try { gf = HYB._givenFrom([{ tool: 'region_lease', args: { kind: 'house' }, r: { ok: true, value: { head: 'x' }, assume: '임대 가능 비율 80% 가정' } }]); } catch (e) { gf = e; }
  t(!(gf instanceof Error), '가정이 글 한 줄이어도 조건표 계산이 멈추지 않음', String(gf));
  /* 2차: 묻지 않은 거래 종류 표는 붙이지 않음(전세 질문에 매매 표) */
  const at = await HYB._autoTrades([{ tool: 'area_trades', args: { kind: 'offi', region: '청주시 흥덕구' }, r: { ok: true, value: {} } }], { loadAux: async () => null, ix: { sgg: {} } }, 0, '청주 흥덕구 오피스텔 전세 시세');
  t(at === null, "'오피스텔 전세' 질문에 매매 거래 표를 붙이지 않음", at);
  /* 12/26 재시험: 사용자가 지역을 말하지 않은 단지 이름('은마 74㎡ 시세')에 AI 가 붙인 지역은 빼고 부름(되묻기 → '확인하지 못했어요'로 끝나던 것) */
  { const g1 = HYB.groundArgs('danji_find', { name: '은마', region: '강남구' }, ['은마 74㎡ 시세'], [], { G });
    t(g1 && !g1.miss.length && g1.args.name === '은마' && !g1.args.region, "'은마 74㎡ 시세': AI 가 붙인 지역은 빼고 단지 찾기", g1);
    const g2 = HYB.groundArgs('danji_find', { name: '은마', region: '강남구' }, ['강남 은마 74㎡ 시세'], [], { G });
    t(g2 && !g2.miss.length && g2.args.region === '강남구', '사용자가 말한 지역은 그대로', g2); }
  /* 서버 규칙 */
  const srv = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  t(/'57-1\. 화면과 같은 시세 한 값/.test(srv), '서버 규칙 57-1');
  { const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-view.js'), 'utf8'), a = src.indexOf('async function tradesFor('), b = src.indexOf('\n  }\n', a);   // 글자 수가 아니라 그 함수 안에서 찾음
    t(a > 0 && b > a && /to: \/\^\\d\{8\}\$\/\.test\(to\)/.test(src.slice(a, b)), 'C: 기간별 표도 공개 자료 끝 날(to)로'); }
  console.log(`value-sync-ai: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
