/* 내 비서 recent_trades: 최근 3개월 거래가 없는 평형을 물어도 멈추지 않고 마지막 계약을 날짜와 함께 답하는지(1/3: 비서 화면에서는 price-sheet 가 함께 실려 도구가 멈췄음)
   실행: node tools/asst-recent-none-test.js — price-sheet 가 있을 때(비서 화면)와 없을 때 모두, 마지막 계약이 0~14개월 전인 평형마다 */
'use strict';
const cp = require('child_process'); let ok = 0, bad = 0; const check = (n, v, x) => { if (v) ok++; else { bad++; console.log('✗ ' + n, JSON.stringify(x || '').slice(0, 400)); } };
if (!process.argv[2]) { for (const ps of ['1', '0']) { const r = cp.spawnSync(process.execPath, [__filename, ps], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status !== 0) { bad++; process.stderr.write(r.stderr.slice(0, 600)); } } console.log(bad ? '실패' : '모두 통과'); process.exit(bad ? 1 : 0); }
const A = f => require('../assets/' + f); try { globalThis.JDJ_REP = A('rep-core.js'); } catch (e) { /* 아직 없는 판 */ } const TL = globalThis.JDJ_TLIST = A('trade-list.js'), M = globalThis.JDJ_MINE = A('mine-core.js'), P = process.argv[2] === '1' ? (globalThis.JDJ_PRICE = A('price-sheet.js')) : null, AT = A('assistant-tools.js'), ASK = A('ask-core.js');
const html = require('fs').readFileSync(require('path').join(__dirname, '../assistant/index.html'), 'utf8');
(async () => {
  check('비서 화면은 price-sheet 를 함께 실음(이 시험의 까닭)', /assets\/price-sheet\.js/.test(html));
  const months = Array.from({ length: 36 }, (_, i) => String(2024 + Math.floor(i / 12)) + String(i % 12 + 1).padStart(2, '0')), G = '99990', units = [];
  for (let k = 0; k < 15; k++) { const i = 35 - k, d = +(months[i] + '10'), s = new Array(36).fill(0), c = new Array(36).fill(0); for (let z = i; z < Math.min(36, i + 3); z++) s[z] = 3000; c[i] = 2; units.push([G, '가동', '단지' + k, '84㎡대', 84.9, 2, s, c.map(n => String.fromCharCode(48 + n)).join(''), String(k + 1), 0, [3000], [[d, 84.9, 7, 77000 + k, 0, 0], [d - 1, 84.9, 3, 70000, 0, 0]]]); }
  units.push([G, '가동', '거래없음', '84㎡대', 84.9, 0, new Array(36).fill(0), '0'.repeat(36), '99', 0, [], []]);
  TL.REC[G] = { u: {} }; if (P) { P.RECX[G] = { u: {} }; P.PTO[G] = '202612'; }
  const E = { M, A: ASK, months, dataAt: '', sggName: () => '', loadUnits: async () => units, loadAux: async () => null };
  for (let k = 0; k < 15; k++) { const u = units[k], r = await AT.run({ id: 'x', tool: 'recent_trades', args: { danji: { code: G, dong: '가동', apt: u[2], jibun: u[8] }, area: 84 } }, E), day = `${months[35 - k].slice(0, 4)}.${months[35 - k].slice(4)}.10`; check(`price-sheet ${process.argv[2]} · 마지막 계약 ${k}개월 전`, r.ok && r.value.head.replace(/-/g, '.').includes(day) && /7억/.test(r.value.head), [r.why, r.value && r.value.head]); }
  const z = await AT.run({ id: 'x', tool: 'recent_trades', args: { danji: { code: G, dong: '가동', apt: '거래없음', jibun: '99' }, area: 84 } }, E); check('거래가 한 번도 없으면 자료 없음(멈춤 아님)', !z.ok && z.why === 'nodata', z);
  console.log(`price-sheet ${process.argv[2] === '1' ? '있음(비서 화면)' : '없음'}: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.stack); process.exit(1); });
