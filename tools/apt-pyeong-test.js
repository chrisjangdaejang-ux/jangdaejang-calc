/* 아파트 평형 = 실제 공급면적(대표 12/29 '리센츠 전용 84㎡가 25평대로 표기되고 있다' — 전국 모든 아파트·모든 화면).
   실행: node tools/apt-pyeong-test.js — ① 실제 공개 자료(건축물대장)로 단지별 평형 ② 화면·독립 계산기 일치 ③ 전용면적을 평으로 바꿔 적는 코드가 다시 들어오지 못하게 전체 화면 코드 훑기 */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const T = require('../assets/trade-list.js'), A = require('../assets/assistant-core.js'), O = require('./owner-gate-oracle.js');
let ok = 0, bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('  실패: ' + n, JSON.stringify({ got: a, want: b }).slice(0, 400)); } };
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-supply-11710.json'), 'utf8')), D = (apt, dong, band, jibun) => ({ code: '11710', dong, apt, band, jibun });
eq('자료를 받기 전에는 전용만(짐작하지 않음)', A.bandPy('84㎡대', D('리센츠', '잠실동', '84㎡대')), '전용 84㎡대');
T.setSupply('11710', S); O.setSupply('11710', S);
[['리센츠', '잠실동', '84㎡대', '33평형(전용 84㎡대)'], ['리센츠', '잠실동', '59㎡대', '25평형(전용 59㎡대)'], ['리센츠', '잠실동', '40㎡ 이하', '13평형(전용 45㎡ 미만)'], ['리센츠', '잠실동', '114㎡대', '48평형(전용 114㎡대)'],
  ['잠실엘스', '잠실동', '84㎡대', '33~34평형(전용 84㎡대)'], ['잠실엘스', '잠실동', '59㎡대', '26평형(전용 59㎡대)'], ['리센츠', '신천동', '84㎡대', '전용 84㎡대'], ['없는단지', '잠실동', '84㎡대', '전용 84㎡대'], ['리센츠', '잠실동', '74㎡대', '전용 74㎡대']]
  .forEach(([a, d, b, w]) => { eq(`화면: ${a} ${b}`, A.bandPy(b, D(a, d, b)), w); eq(`독립 계산기: ${a} ${b}`, O.bandPy(b, D(a, d, b)), w); });
eq("예전에 저장된 '84㎡(25평)대'도 바로잡음", A.bandPy('84㎡(25평)대', D('리센츠', '잠실동', '84㎡대')), '33평형(전용 84㎡대)');
/* 전국 대조: 이 자료의 모든 단지·구간에서 화면 = 독립 계산기, 그리고 전용÷3.3 값과 다름 */
let n = 0, diff = 0; Object.keys(S.u).forEach(k => { const [dong, jibun, apt] = k.split('|'); S.u[k].forEach(r => { const b = Math.floor(r[0]) + '㎡대', d = D(apt, dong, b, jibun); n++; if (A.bandPy(b, d) !== O.bandPy(b, d)) diff++; }); });
eq(`자료 전체 ${n}줄 화면·독립 계산기 차이 0`, diff, 0);
/* 관문: 자료가 늦어 전용만 적은 줄은 맞음, 틀린 평형 숫자는 실패 */
{ const today = '2026-12-29', d = D('리센츠', '잠실동', '84㎡대'), B = { g: '11710', date: today, trades: [], rents: [{ a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261228', dep: 100000, mo: 0, ty: '신규' }] }, e = O.expectLine(d, B, null, today, false), W = A.myWeek([d], { '11710': B }, {}, today).card.list[0];
  eq('내 단지 줄', W, '리센츠 33평형(전용 84㎡대) · 전월세 1건 · 최근 전세 10억 원'); eq('관문: 화면 줄 통과', O.compareLine(e, W).ok, true);
  eq('관문: 평형 자료 늦은 줄 통과', O.compareLine(e, W.replace('33평형(전용 84㎡대)', '전용 84㎡대')).ok, true); eq('관문: 25평 표기 실패', O.compareLine(e, W.replace('33평형(전용 84㎡대)', '84㎡(25평)대')).ok, false); eq('관문: 틀린 34평형 실패', O.compareLine(e, W.replace('33평형', '34평형')).ok, false);
  const c = O.groupLines([Object.assign(O.expectLine(d, { g: '11710', date: today, trades: [], rents: [] }, null, today, false), { d }), Object.assign(O.expectLine(D('잠실엘스', '잠실동', '59㎡대'), { g: '11710', date: today, trades: [], rents: [] }, null, today, false), { d })])[0];
  eq('관문: 묶음 줄 한 곳만 늦어도 통과', O.compareLine(c, c.text.replace('26평형(전용 59㎡대)', '전용 59㎡대')).ok, true); eq('관문: 묶음 줄 틀린 숫자 실패', O.compareLine(c, c.text.replace('26평형', '18평형')).ok, false); }
/* 거래 목록: 매매·전월세 모두 평형 먼저, 전용에 평을 붙이지 않음 */
{ const F = { units: [['잠실동', '리센츠', '84㎡대', '22', 84.99, 0, 0, [[20261220, 84.99, 10, 100000, 0, 0]]]] }, r = T.rowsOf('rent', F, null, '11710'); eq('전월세 줄 평형', r.length && T.cells('rent', r[0])[2], '33평형 · 공급 109.3㎡ · 전용 84.99㎡');
  const r2 = T.rowsOf('rent', F); eq('구 코드가 없으면 전용만', T.cells('rent', r2[0])[2], '전용 84.99㎡'); }
/* 재발 방지: 아파트 화면 코드에서 전용면적 → 평 환산 글자 금지. 빌라·오피스텔·땅·건물처럼 전용/대지 평이 맞는 곳만 이유와 함께 예외 */
const ALLOW = { 'assets/asst-parcel.js': '땅·건물', 'assets/site-facts.js': '땅·건물', 'assets/zone-ord.js': '땅·건물', 'assets/land-core.js': '땅', 'assets/asst-nonres.js': '상가', 'assets/oneroom-core.js': '원룸(전용 구분 설명)', 'assets/unit-py.js': '땅·건물 공용', 'assets/asst-kind.js': '땅·건물', 'assets/narrative.js': '빌라 대지권' };
const BADP = [/전용 ?\$\{[^}]*\}㎡ ?\(\$\{[^}]*\}평\)/, /㎡\(\$\{Math\.round\([^}]*\/ ?(3\.305785|3\.3058|PY)\)\}평\)대/, /전용 \$\{areaTxt\(/, /전용 \$\{m2\([^}]*\)\}\(\$\{[^}]*py\}평\)/];
const files = []; (function walk(d) { fs.readdirSync(path.join(R, d), { withFileTypes: true }).forEach(e => { const p = d ? d + '/' + e.name : e.name; if (e.isDirectory()) { if (!/^(\.git|node_modules|tools|comm|docs|vendor)$/.test(e.name)) walk(p); } else if (/\.(js|html)$/.test(e.name)) files.push(p); }); })('');
const hits = []; files.forEach(f => { if (ALLOW[f]) return; fs.readFileSync(path.join(R, f), 'utf8').split('\n').forEach((l, i) => { BADP.forEach(re => { if (re.test(l) && !/전용평허용/.test(l)) hits.push(`${f}:${i + 1}`); }); }); });
eq(`화면 코드 ${files.length}개에 전용면적을 평으로 적는 곳 없음`, hits, []);
console.log(`apt-pyeong: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
