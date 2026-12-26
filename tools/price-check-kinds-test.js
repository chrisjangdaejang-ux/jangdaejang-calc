/* 매물 가격 확인 — AI price_check 빌라·오피스텔·상가·토지(대표 12/26 '화면과 AI 같은 기준·같은 숫자') — node tools/price-check-kinds-test.js
   화면(check/index.html evalBld·evalComm·evalLand)이 부르는 같은 함수(check-core bldEval·commEval, land-core pickStats·compare, comm-bldg find)를
   AI 도구가 그대로 부르는지, 고정 자료로 화면 계산과 도구 숫자를 맞춰 봐요. 화면 코드가 그 함수를 쓰는지도 글자로 확인. */
'use strict';
const fs = require('fs'), path = require('path');
const CK = require('../assets/check-core.js'), LD = require('../assets/land-core.js'), CB = require('../assets/comm-bldg.js'), X = require('../assets/asst-tool-check.js'), T = require('../assets/assistant-tools.js');
let pass = 0, fail = 0; const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('  실패:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const page = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
/* 고정 자료(공개 자료 2026-12-26 모양 그대로, 일부만) */
const VILLA = { to: '202612', b: [{ n: '그랜드빌', d: '가양동', j: '239-20', y: 2013, a: 56.37, tr: [['20260629', 40500, 56.37, 27.89, '4', 0], ['20240723', 14000, 26.92, 13.32, '6', 0]] }, { n: '우성빌라', d: '가양동', j: '252', a: 49.2, tr: [['20260618', 22000, 49.2, 22.376, '4', 0]] }] };
const t = (d, a, f, amt) => [d, a, f, amt, 0, 0];
const OFFI = { to: '202611', units: [{ n: '위드도안', d: '관저동', j: '1737', a: 84.58, t: [t(20260904, 84.58, 10, 56337), t(20260904, 84.58, 12, 56382), t(20260815, 84.58, 7, 55000), t(20260710, 84.58, 3, 54000)] }] };
const COMM = { to: '202611', dong: [['좌동', 'c', 10, 1, 20261101], ['우동', 'c', 5, 1, 20261101]], tr: { c: [[20261101, '우동', '1', '판매', '일반상업', 30, null, 1, 18000, 0], [20261001, '우동', '2', '판매', '일반상업', 40, null, 1, 26000, 0], [20260901, '우동', '3', '판매', '일반상업', 20, null, 1, 12000, 2], [20260801, '좌동', '9', '판매', '일반상업', 50, null, 1, 30000, 0]], g: [] },
  units: [{ d: '좌동', j: '1467-2', u: '판매', a: 8, n: 4, t: [[20250704, 8, 1, 13000, 0, 0], [20250101, 10, 2, 6000, 0, 0], [20240601, 12, 1, 7200, 0, 0], [20240301, 10, 1, 9000, 0, 2]] }] };
const LAND = { n: '포항시 북구', from: '200601', pfrom: '202312', to: '202611', pjv: 1, pj: { 대: [500, 100000, 300000, 600000, 900000, 0, 0] }, e: { 흥해읍: { n: [1], pj: { 대: [231, 200000, 524357, 700000, 1000000, 3, 400000] } } } };
const FILES = { 'villa/11500': VILLA, 'villa/index': { to: '202612' }, 'offi/30170': OFFI, 'comm/26350': COMM, 'land/47113': LAND };
const E = { loadAux: async p => FILES[p] || null };
(async () => {
  check('화면이 같은 함수를 씀(bldEval·commEval·comm-bldg find·pickStats)', /CK\.bldEval\(/.test(page) && /CK\.commEval\(/.test(page) && /CB\.find\(/.test(page) && /LD\.pickStats\(/.test(page) && /comm-bldg\.js/.test(page));
  /* 빌라 */
  const sv = CK.bldEval({ u: VILLA.b[0], doc: VILLA, isO: false, vto: '202612', area: 56, price: 42000, kind: 'sale', floor: 4 });
  const tv = await X.priceCheckKind({ kind: 'villa', code: '11500', dong: '가양동', name: '그랜드빌', area: 56, floor: 4, price: 42000 }, E);
  check('빌라: 도구 비교 기준 = 화면 bldEval', tv.ok && tv.value.base === sv.r.base && tv.value.n === sv.r.n && tv.value.base === 34679, [tv.value, sv.r && sv.r.base]);
  check('빌라: 판정 글 = 화면 큰 문장(diffWord)', tv.value.verdict === CK.diffWord(sv.r.diff, '최근 거래').text);
  /* 오피스텔(면적 없이) */
  const so = CK.bldEval({ u: OFFI.units[0], doc: OFFI, isO: true, vto: '202611', area: 0, price: 30000, kind: 'sale' });
  const to = await X.priceCheckKind({ kind: 'offi', code: '30170', dong: '관저동', name: '위드도안', price: 30000 }, E);
  check('오피스텔: 도구 = 화면(면적 없으면 건물 대표 면적)', to.ok && to.value.base === so.r.base && to.value.area === so.area, [to.value, so.area]);
  /* 상가: 지번으로 건물 → 그 건물 호실 거래 */
  const bl = CB.find(CB.buildings(COMM, '26350'), '좌동 1467-2')[0];
  const sc = CK.commEval({ doc: COMM, k: 'c', dn: '좌동', to: '202611', area: 30, price: 50000, unit: bl.u });
  const tc = await X.priceCheckKind({ kind: 'comm', code: '26350', dong: '좌동', name: '1467-2', area: 30, price: 50000 }, E);
  check('상가: 지번으로 구분상가 건물을 찾음(comm-bldg find)', tc.ok && tc.value.bldg && tc.value.bldg.jibun === '1467-2' && tc.value.where === 'bldg', tc.value);
  check('상가: 건물 호실 ㎡당 중간값(지분 뺌) = 화면 commEval', tc.value.base === sc.r.base && sc.s.n === 3 && Math.round(sc.s.ppm) === 600, [tc.value.base, sc.s]);
  const td = await X.priceCheckKind({ kind: 'comm', code: '26350', dong: '우동', area: 30, price: 50000 }, E), sd = CK.commEval({ doc: COMM, k: 'c', dn: '우동', to: '202611', area: 30, price: 50000 });
  check('상가: 건물이 없으면 동 거래(지분 뺌) — 동 거래가 3건이 안 되면 구 전체로, 화면과 같음', td.ok && td.value.where === 'sgg' && td.value.base === sd.r.base && sd.where === 'sgg' && sd.s.n === 3, [td.value, sd]);
  check('상가: 면적이 없으면 되물음', (await X.priceCheckKind({ kind: 'comm', code: '26350', price: 50000 }, E)).why === 'need');
  /* 토지: 번지 없이 읍·면·동·지목 */
  const tl = await X.priceCheckKind({ kind: 'land', code: '47113', dong: '흥해읍', jimok: '대지', area: 330, price: 10000 }, E);
  const cm = LD.compare(LD.pickStats(LAND, '흥해읍', '대').st, 10000 * 10000 / 330);
  check('토지: 번지 없이 읍·면·동·지목(대지→대)으로 = 화면 evalLand', tl.ok && tl.value.jimok === '대' && tl.value.median_m2 === 524357 && tl.value.diff_pct === Math.round((cm.mult - 1) * 1000) / 10 && tl.value.diff_pct === -42.2, tl.value);
  check('토지: 읍·면·동이 없으면 되물음(번지는 묻지 않음)', (await X.priceCheckKind({ kind: 'land', code: '47113', area: 330, price: 10000 }, E)).ask.t.indexOf('읍·면·동') >= 0);
  /* AI 도구 등록 */
  const D = T.TOOLS.price_check;
  check('AI 도구: kind 5종 · 설명 600자 안 · 아파트는 그대로', D.args.kind.opts.join() === 'apt,villa,offi,comm,land' && (D.d || '').length <= 600 && typeof X.priceCheck === 'function');
  check('AI 도구: 인자 검사 통과(토지)', T.checkCall({ tool: 'price_check', args: { kind: 'land', region: '포항시 북구', dong: '흥해읍', jimok: '대', area: 330, price: 10000 } }).ok);
  console.log(`price-check-kinds: ${pass} 통과 · ${fail} 실패`); process.exit(fail ? 1 : 0);
})();
