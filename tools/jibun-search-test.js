/* 지번으로 표시·찾기 시험 — 대표 12/25 13:17 '빌라 이름이 없으면 지번으로 표기하면 검색되게'
   ① 이름 없는 빌라·오피스텔·건물은 '동 + 지번'으로 보임(villa-core·offi-core·rent-core·villa-gap·home-query·매물 가격 확인)
   ② '동 지번' · '지번' · '시·군·구 동 본번'으로 찾음(본번만 적으면 부번 있는 건물도) — 지도·매물 가격 확인·빌라 시세가 같은 함수(villa-core parseQ·jibunHit·dongHit)
   ③ 실제 건물은 공개 자료(villa/index.json → villa/{구}.json)에서 그때그때 골라 씀 — 시험에 실제 지번을 적지 않음(받지 못하면 그 부분만 건너뜀)
   node tools/jibun-search-test.js */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const V = require('../assets/villa-core.js'), O = require('../assets/offi-core.js'), R = require('../assets/rent-core.js');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const DATA = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
const J = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
(async () => {
  /* ① 표시 — 값은 자리표시(실제 주소 아님) */
  const fake = { d: '가나동', j: '10-2', n: '(10-2)' };
  check('빌라 이름이 지번 꼴이면 동 + 지번', V.nameOf(fake) === '가나동 10-2', V.nameOf(fake));
  check('빌라 이름이 비면 동 + 지번', V.nameOf({ d: '가나동', j: '10-2', n: '' }) === '가나동 10-2');
  check('오피스텔 이름 없으면 동 + 지번', O.nameOf({ d: '가나동', j: '10-2', n: '' }) === '가나동 10-2');
  check('전월세 건물 이름 없으면 동 + 지번', R.bldName({ dong: '가나동', jibun: '10-2', name: '' }) === '가나동 10-2');
  check('이름이 있으면 이름 그대로', V.nameOf({ d: '가나동', j: '10-2', n: '다라빌라' }) === '다라빌라');
  const ck = read('check/index.html');
  check('매물 가격 확인: 이름 없는 건물 동 + 지번(가리지 않음)', /: `\$\{u\.d\} \$\{u\.j \|\| ''\}`\.trim\(\); \};/.test(ck) && !/이름 없는 \$\{S\.t === 'offi'/.test(ck));
  /* ② 찾는 말 */
  check("'동 지번'", JSON.stringify(V.parseQ('가나동 10-2')) === JSON.stringify({ dong: '가나동', jibun: '10-2', text: '', sgg: '' }));
  check("'지번'만", V.parseQ('10-2').jibun === '10-2' && V.parseQ('10-2').dong === '');
  check("'시·군·구 동 본번'", (q => q.sgg === '가나구' && q.dong === '가나동' && q.jibun === '10')(V.parseQ('가나구 가나동 10')));
  check("'시·도 시 구 동 지번'", (q => q.sgg === '가나시 다라구' && q.dong === '가나동' && q.jibun === '10-2')(V.parseQ('경기 가나시 다라구 가나동 10-2')));
  check("'읍 리 지번'", (q => q.dong.replace(/\s/g, '') === '가나읍다라리' && q.jibun === '3')(V.parseQ('가나읍 다라리 3')));
  check('본번만 → 부번 있는 건물도(2), 똑같으면 0, 다른 번지 -1', V.jibunHit('10-2', V.parseQ('10')) === 2 && V.jibunHit('10', V.parseQ('10')) === 0 && V.jibunHit('100-2', V.parseQ('10')) === -1);
  check('이름 검색은 지번으로 보지 않음', V.parseQ('다라빌라').jibun === '' && V.parseQ('2단지').jibun === '');
  /* ③ 공개 자료로: 이름 없는 실제 건물을 골라 찾기 */
  const ix = await J(DATA + 'villa/index.json');
  const gs = ix && ix.sido ? [].concat(...ix.sido.map(s => (s.g || []).map(g => g.c))) : [];
  if (!gs.length) console.log('  (공개 자료를 받지 못해 ③ 건너뜀)');
  else {
    const pick = [gs[0], gs[Math.floor(gs.length / 2)], gs[gs.length - 1]];
    let tried = 0;
    for (const g of pick) {
      const d = await J(DATA + 'villa/' + g + '.json'); if (!d || !Array.isArray(d.b)) continue;
      const nn = d.b.filter(b => b.j && !String(b.n || '').replace(/\([\d\-]+\)$/, '').trim()); if (!nn.length) continue;
      const b = nn[0]; tried++;
      check(`[${g}] 이름 없는 건물 표시 = 동 + 지번`, V.nameOf(b) === `${b.d} ${b.j}`.trim(), V.nameOf(b));
      const r1 = V.search(d.b, `${b.d} ${b.j}`, 12);
      check(`[${g}] '동 지번'으로 그 건물이 맨 위`, r1[0] && r1[0].d === b.d && r1[0].j === b.j, r1.slice(0, 2).map(x => x.d + ' ' + x.j));
      check(`[${g}] '지번'만으로도 후보에`, V.search(d.b, b.j, 50).some(x => x.d === b.d && x.j === b.j));
      const main = String(b.j).split('-')[0], r3 = V.search(d.b, `${b.d} ${main}`, 50);
      check(`[${g}] 본번만 적어도 후보에(부번 있는 건물 포함)`, r3.some(x => x.d === b.d && x.j === b.j), r3.length);
      /* 지도 검색과 AI 비서가 같이 쓰는 함수(asst-lot.js find)로도 같은 건물 */
      const X = require('../assets/asst-lot.js'), P = X.parseJibun(b.j), E = { loadNR: (f, code) => J(DATA + f + '/' + code + '.json') };
      const fr = await X.find(E, { code: g, dong: b.d, main: P.main, sub: P.sub, san: P.san });
      check(`[${g}] asst-lot find: 그 건물이 정확히 맞는 건물에, 표시 '동 + 지번'`, fr.ok && fr.exact.some(x => x.dong === b.d && x.jibun === X.normJ(b.j) && x.label === `${b.d} ${X.normJ(b.j)}`), fr.ok && fr.exact.map(x => x.label));
      const fm = await X.find(E, { code: g, dong: b.d, main: P.main, sub: '', san: P.san });
      check(`[${g}] asst-lot find: 본번만이면 부번 건물이 후보(same_main)`, !P.sub || (fm.ok && fm.same_main.some(x => x.jibun === X.normJ(b.j))), fm.ok && fm.same_main.length);
    }
    check('공개 자료 건물로 시험함', tried >= 1, tried);
  }
  /* 화면 연결 */
  const map = read('map/index.html');
  check('지도: 지번 찾기는 AI 비서와 같은 함수(asst-lot.js find) — 결과 같음', /function jibunSearch\(q\)\{/.test(map) && /X\.find\(XLE, \{ code: g, dong: '', main: P\.main, sub: P\.sub, san: P\.san \}\)/.test(map) && /asst-lot\.js\?v=\d+/.test(map));
  check('지도: 빌라 결과 → 빌라 시세 그 건물(mine/?t=v&vg=…&vb=…)', /'mine\/\?t=v&vg=' \+ encodeURIComponent\(g\) \+ '&vb=' \+ encodeURIComponent\(V\.keyOf\(vb\)\)/.test(map));
  check('지도: 건물이 없으면 Enter 로 필지 상세(예전 동작)', /window\.JDJ_PSEARCH\.tryGo\(q\); return; \}/.test(map));
  check('지도: 단독·다가구·상가·건물·토지는 지번을 가려 공개한다고 안내', /국토교통부가 지번을 가려 공개해서 지번으로는 찾을 수 없어요/.test(map));
  check('매물 가격 확인: 지번 찾기(같은 함수)', /V\.jibunHit\(u\.j, jp\)/.test(ck) && /window\.JDJ_VILLA/.test(ck) && /villa-core\.js\?v=3/.test(ck));
  console.log(`지번 표시·찾기: ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
