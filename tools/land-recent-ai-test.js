/* AI 토지 3.3㎡당 순위 = 지도 땅 카드와 같은 공용 계산(bldmap-core landRecent — 12/26 공통 기간 규칙):
   시·군·구 마지막 계약일까지 최근 3개월(가운데값 거래 5건 이상) · 적으면 최근 1년(3건 이상) · 둘 다 안 되면 순위에서 빼고 '최근 1년 거래 3건 미만' 안내 · '36개월'을 시세로 쓰지 않음 */
'use strict';
const AT = require('../assets/assistant-tools.js'), BC = require('../assets/bldmap-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const ix = { sgg: { '46820': { name: '해남군', sido: '전라남도' } }, sido: [{ name: '전라남도', short: '전남' }] };
const R = (date, dong, sub, area, amt) => ({ date, dong, sub, area, amt });
const rows = [];
for (let i = 0; i < 6; i++) rows.push(R('202612' + String(10 + i).padStart(2, '0'), '해남읍 구교리', '답', 1000, 1500 + i * 10));   // 3개월 6건 → 최근 3개월
for (let i = 0; i < 4; i++) rows.push(R('2026' + String(2 + i).padStart(2, '0') + '15', '삼산면 평활리', '답', 1000, 900));    // 3개월 0건·1년 4건 → 최근 1년
rows.push(R('20260301', '화산면 송평리', '답', 1000, 500)); rows.push(R('20260401', '화산면 송평리', '답', 1000, 500));      // 1년 2건 → 값 없음
rows.push(R('20261223', '해남읍 해리', '대', 300, 24000));
const TL = { loadTx: async (k, c) => k === 'land' && c === '46820' ? rows.slice() : null };
const E = { today: '2026-12-26', ix, ixP: async () => ix, loadNR: async (f, c) => f === 'land' && c === '46820' ? { e: {}, to: '202611', pfrom: '202312' } : null, TL, BMAPC: BC, G: require('../assets/guide-core.js') };
(async () => {
  const r = await AT.TOOLS.nonres_rank.run({ kind: 'land', region: '해남군', jimok: '답', _rep: 1 }, E);
  const L = (r.value || {}).rows || [], B = String((r.value || {}).basis || '');
  const exp = BC.landRecent(rows, { byJimok: true, jimok: '답' });
  t(r.ok && L.length === 2 && /해남읍 — 3\.3㎡당 .* · 최근 3개월 2026\.09\.2\d~2026\.12\.23 계약 6건/.test(L[0]) && /삼산면 — .* · 최근 1년 2025\.12\.24~2026\.12\.23 계약 4건/.test(L[1]), '최근 3개월(5건 이상) · 적으면 최근 1년 · 기간 날짜·건수', L);
  const v0 = exp.rows.find(x => x.dong === '해남읍'); t(v0 && L[0].indexOf(`3.3㎡당 ${AT.won(v0.v)}`) >= 0, '값 = 공용 landRecent 값 그대로(지도 땅 카드와 같음)', { L0: L[0], v: v0 && v0.v });
  t(/최근 1년 거래 3건 미만이라 값을 내지 않은 곳: 해남군 화산면/.test(B) && !L.some(l => /화산면/.test(l)), '1년 3건 미만 동은 순위에서 빼고 안내', B);
  t(!/36개월/.test(JSON.stringify(r)), "'36개월'을 시세로 쓰지 않음", r);
  t(/2026\.12\.23 계약까지/.test(String((r.tbl && r.tbl.cap) || '') + JSON.stringify(r.value)), '기준 = 시·군·구 마지막 계약일', r.tbl && r.tbl.cap);
  console.log(`land-recent-ai: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
