/* 아파트 평형 = 실제 공급면적(대표 12/29 '리센츠 전용 84㎡가 25평대로 표기되고 있다' — 전국 모든 아파트·모든 화면).
   실행: node tools/apt-pyeong-test.js — ① 실제 공개 자료(건축물대장)로 단지별 평형 ② 화면·독립 계산기 일치 ③ 전용면적을 평으로 바꿔 적는 코드가 다시 들어오지 못하게 전체 화면 코드 훑기 */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const T = require('../assets/trade-list.js'), A = require('../assets/assistant-core.js'), O = require('./owner-gate-oracle.js');
let ok = 0, bad = 0; const eq = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('  실패: ' + n, JSON.stringify({ got: a, want: b }).slice(0, 400)); } };
const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-supply-11710.json'), 'utf8')), D = (apt, dong, band, jibun) => ({ code: '11710', dong, apt, band, jibun: jibun === undefined ? ({ '리센츠': '22', '잠실엘스': '19' })[apt] || '1' : jibun });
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
{ const today = '2026-12-29', d = D('리센츠', '잠실동', '84㎡대'), B = { g: '11710', date: today, trades: [], rents: [{ j: d.jibun, a: '리센츠', b: '84㎡대', d: '잠실동', dt: '20261228', dep: 100000, mo: 0, ty: '신규' }] }, e = O.expectLine(d, B, null, today, false), W = A.myWeek([d], { '11710': B }, {}, today).card.list[0];
  eq('내 단지 줄', W, '리센츠 33평형(전용 84㎡대) · 전월세 1건 · 최근 전세 10억 원'); eq('관문: 화면 줄 통과', O.compareLine(e, W).ok, true);
  eq('관문: 평형 자료 늦은 줄 통과', O.compareLine(e, W.replace('33평형(전용 84㎡대)', '전용 84㎡대')).ok, true); eq('관문: 25평 표기 실패', O.compareLine(e, W.replace('33평형(전용 84㎡대)', '84㎡(25평)대')).ok, false); eq('관문: 틀린 34평형 실패', O.compareLine(e, W.replace('33평형', '34평형')).ok, false);
  const c = O.groupLines([Object.assign(O.expectLine(d, { g: '11710', date: today, trades: [], rents: [] }, null, today, false), { d }), Object.assign(O.expectLine(D('잠실엘스', '잠실동', '59㎡대'), { g: '11710', date: today, trades: [], rents: [] }, null, today, false), { d })])[0];
  eq('관문: 묶음 줄 한 곳만 늦어도 통과', O.compareLine(c, c.text.replace('26평형(전용 59㎡대)', '전용 59㎡대')).ok, true); eq('관문: 묶음 줄 틀린 숫자 실패', O.compareLine(c, c.text.replace('26평형', '18평형')).ok, false); }
/* 확인된 값(u)만: 일부 호로 어림한 값(e)이 파일에 섞여 와도 화면·독립 계산기·내 단지 줄·거래 목록 어디에도 숫자로 나오지 않음(ChatGPT #589·#959 100쪽 반례: 표본 109.34, 실제 90%는 119.34) */
{ const X = { u: { '가동|1|확정': [[84.99, 119.34, 84.99, 2500]] }, e: { '가동|2|후보': [[84.99, 109.34, 84.99]], '가동|1|확정': [[84.99, 109.34, 84.99]] } }; T.setSupply('99999', X); O.setSupply('99999', X); const q = apt => ({ code: '99999', dong: '가동', apt, band: '84㎡대', jibun: apt === '확정' ? '1' : '2' });
  [['후보', '전용 84㎡대'], ['확정', '36평형(전용 84㎡대)']].forEach(([a, w]) => { eq('화면 ' + a, A.bandPy('84㎡대', q(a)), w); eq('독립 ' + a, O.bandPy('84㎡대', q(a)), w); });
  eq('내 단지 줄', A.myWeek([q('후보')], { '99999': { g: '99999', date: '2026-12-29', trades: [], rents: [] } }, {}, '2026-12-29').card.list[0], '후보 전용 84㎡대 — 이번 주 새 거래 없음');
  eq('거래 목록', T.supOf('99999', '가동', '2', '후보', 84.99), null); }
/* 같은 동·같은 이름 두 지번인데 한쪽만 수집된 때(ChatGPT #959 반례): 지번을 모르는 줄에 다른 단지 평형을 붙이지 않음 — 비서 기억 저장→읽기→내 단지 줄→독립 계산기 */
{ const u = { '잠실동|10|검증시험': [[84.99, 109.34, 84.99, 500]] }, q = j => ({ code: '99998', dong: '잠실동', apt: '검증시험', band: '84㎡대', jibun: j }), put = X => { T.setSupply('99998', X); O.setSupply('99998', X); };
  const both = (n, j, w) => { eq('화면 ' + n, A.bandPy('84㎡대', q(j)), w); eq('독립 ' + n, O.bandPy('84㎡대', q(j)), w); };
  put({ u }); both('지번 모름', '', '전용 84㎡대'); both('두 지번 · 10번지', '10', '33평형(전용 84㎡대)'); both('두 지번 · 20번지(미수집)', '20', '전용 84㎡대');
  put({ u, dup: [] }); both('최근 거래에 하나뿐이라는 목록이 있어도 지번 모르면 적지 않음(36개월 창에서 빠진 단지)', '', '전용 84㎡대');
  put({ u, dup: [] }); const M = require('../assets/amem.js'), mem = {}, ls = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
  M.allow(ls, '2026-12-29'); M.note(ls, 'watch', q('20')); const d = (M.summary(ls).danji || [])[0] || {}; eq('실제 기억에 저장됨', d.apt, '검증시험'); eq('기억에서 읽은 단지에 지번 없음', !d.jibun, true); eq('기억 → 내 단지 줄', A.myWeek([d], { '99998': { g: '99998', date: '2026-12-29', trades: [], rents: [] } }, {}, '2026-12-29').card.list[0], '검증시험 전용 84㎡대 — 이번 주 새 거래 없음'); }
/* 지도에서 단지를 빠르게 바꿀 때(ChatGPT #959 반례): 앞 단지 응답이 먼저·나중에 와도 새 단지에 앞 평형이 붙지 않음 */
const race = (async () => {
  const mk = () => { const kids = []; return { dataset: { b: '84㎡대' }, querySelector: () => kids[0] || null, appendChild: k => { k.remove = () => kids.splice(0); kids.push(k); }, kids }; };
  const box = { cur: [], querySelectorAll: s => (/data-b/.test(s) ? box.cur : []), contains: e => box.cur.includes(e) }, W = {};
  global.document = { createElement: () => ({ style: {} }) }; const f0 = global.fetch;
  global.fetch = u => { const m = /supply\/(\d{5})\.json/.exec(u); return m ? new Promise(r => { W[m[1]] = sup => r({ ok: true, json: async () => ({ u: { ['동|1|' + m[1]]: [[84.99, sup, 84.99, 9]] } }) }); }) : Promise.resolve({ ok: true, json: async () => ({ sgg: {} }) }); };
  const tick = () => new Promise(r => setTimeout(r, 5)), D2 = c => ({ code: c, dong: '동', jibun: '1', apt: c });
  for (const [a, b, first] of [['90001', '90002', 0], ['90003', '90004', 1]]) {
    const A1 = mk(), B1 = mk(); box.cur = [A1]; const pa = T.tagBands(box, D2(a)); await tick(); box.cur = [B1]; const pb = T.tagBands(box, D2(b)); await tick();
    const go = [() => W[a](109.34), () => W[b](119.34)]; if (first) go.reverse(); go[0](); await tick(); eq('다른 단지 평형이 붙지 않음 ' + a, B1.kids.every(k => k.textContent === '36평형'), true); go[1](); await Promise.all([pa, pb]);
    eq('새 단지 평형 ' + b, B1.kids.map(k => k.textContent), ['36평형']); eq('앞 단지 단추 그대로 ' + a, A1.kids.length, 0);
  }
  box.cur = [mk()]; const c0 = box.cur[0], pc = T.tagBands(box, D2('90005')); await tick(); box.cur = []; W['90005'](109.34); await pc; eq('닫은 뒤에는 붙이지 않음', c0.kids.length, 0);
  global.fetch = f0;
})();
/* 저장된 목록 → 독립 계산기까지 지번이 전해지는지(관심 단지는 지번 있음 → 평형, 대화·기억은 없음 → 전용만) */
{ const L = O.listOf({ consent: 'on', watch: [D('리센츠', '잠실동', '84㎡대')], mem: [D('잠실엘스', '잠실동', '84㎡대', '')] }); eq('목록의 평형 글자', L.map(d => O.bandPy(d.band, d)), ['33평형(전용 84㎡대)', '전용 84㎡대']); eq('화면도 같음', L.map(d => A.bandPy(d.band, d)), ['33평형(전용 84㎡대)', '전용 84㎡대']); }
/* 거래 목록: 매매·전월세 모두 평형 먼저, 전용에 평을 붙이지 않음 */
{ const F = { units: [['잠실동', '리센츠', '84㎡대', '22', 84.99, 0, 0, [[20261220, 84.99, 10, 100000, 0, 0]]]] }, r = T.rowsOf('rent', F, null, '11710'); eq('전월세 줄 평형', r.length && T.cells('rent', r[0])[2], '33평형 · 공급 109.3㎡ · 전용 84.99㎡');
  const r2 = T.rowsOf('rent', F); eq('구 코드가 없으면 전용만', T.cells('rent', r2[0])[2], '전용 84.99㎡'); }
/* 재발 방지: 아파트 화면 코드에서 전용면적 → 평 환산 글자 금지. 빌라·오피스텔·땅·건물처럼 전용/대지 평이 맞는 곳만 이유와 함께 예외 */
const ALLOW = { 'assets/asst-parcel.js': '땅·건물', 'assets/site-facts.js': '땅·건물', 'assets/zone-ord.js': '땅·건물', 'assets/land-core.js': '땅', 'assets/asst-nonres.js': '상가', 'assets/oneroom-core.js': '원룸(전용 구분 설명)', 'assets/unit-py.js': '땅·건물 공용', 'assets/asst-kind.js': '땅·건물', 'assets/narrative.js': '빌라 대지권' };
const BADP = [/전용 ?\$\{[^}]*\}㎡ ?\(\$\{[^}]*\}평\)/, /㎡\(\$\{Math\.round\([^}]*\/ ?(3\.305785|3\.3058|PY)\)\}평\)대/, /전용 \$\{areaTxt\(/, /전용 \$\{m2\([^}]*\)\}\(\$\{[^}]*py\}평\)/];
const files = []; (function walk(d) { fs.readdirSync(path.join(R, d), { withFileTypes: true }).forEach(e => { const p = d ? d + '/' + e.name : e.name; if (e.isDirectory()) { if (!/^(\.git|node_modules|tools|comm|docs|vendor)$/.test(e.name)) walk(p); } else if (/\.(js|html)$/.test(e.name)) files.push(p); }); })('');
const hits = []; files.forEach(f => { if (ALLOW[f]) return; fs.readFileSync(path.join(R, f), 'utf8').split('\n').forEach((l, i) => { BADP.forEach(re => { if (re.test(l) && !/전용평허용/.test(l)) hits.push(`${f}:${i + 1}`); }); }); });
eq(`화면 코드 ${files.length}개에 전용면적을 평으로 적는 곳 없음`, hits, []);
race.then(() => { console.log(`apt-pyeong: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0); }).catch(e => { console.log('  실패: 순서 시험', e); process.exit(1); });
