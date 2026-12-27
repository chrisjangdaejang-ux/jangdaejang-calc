/* 빌라 갭투자 도구(assets/villa-gap.js · AI 도구 villa_gap) 시험 — 12/14 실제 시험 '광진구 자양동 빌라 같은 집 매매·전세 확인 사례'에 "없어요"라고 잘못 답한 것의 재발 방지.
   자료: tools/fixtures/villa-gap/11215.json (운영 villa/11215.json 에서 광진구 자양동·구의동 건물 카드만, 쓰는 칸만 줄인 것). 기대값은 이 파일을 따로 도는 단순 반복문으로 다시 계산.
   실행: node tools/villa-gap-test.js </dev/null */
'use strict';
const fs = require('fs'), path = require('path');
const VG = require('../assets/villa-gap.js'), TL = require('../assets/assistant-tools.js'), LLM = require('../assets/llm-gateway.js');
const ix = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-seq', 'index.json'), 'utf8'));
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'villa-gap', '11215.json'), 'utf8'));
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

/* 독립 계산: 같은 건물(b 'b')·매매 s·전세 j 모두 있는 평형 */
function expect(dong, budget, area) {
  const out = [];
  for (const b of doc.b) {
    if (dong && b.d !== dong) continue;
    for (const j of b.jr || []) {
      if (j.x) continue;
      if (j.b !== 'b') continue;
      if (!(j.s > 0 && j.j > 0) || j.s - j.j <= 0) continue;   // 갭 0 이하는 후보 아님
      if (area && Math.abs(j.a - area) > 8) continue;
      out.push({ n: b.n, j: b.j, bd: j.bd, a: j.a, s: j.s, jj: j.j, gap: j.s - j.j, cnt: j.ns + j.nj });
    }
  }
  return out;
}
const mk = () => ({ ix, loadNR: async (f, c) => (f === 'villa' && c === '11215') ? doc : null });

(async () => {
  const ja = expect('자양동'), ja1 = expect('자양동', 0).filter(x => x.gap <= 10000).sort((x, y) => x.gap - y.gap);
  check('자료: 자양동 같은 건물 매매·전세 쌍이 있음(시험 의미)', ja.length >= 50 && ja1.length >= 5, [ja.length, ja1.length]);
  const D = [{ code: '11215', name: '광진구', doc }];
  const R = VG.find(D, { dong: '자양동', limit: 10 });
  check('모듈: 자양동 쌍 개수 = 독립 계산', R.n === ja.length && R.total === ja.length, [R.n, ja.length]);
  check('모듈: 계약 수 많은 순(예산 없음)', R.items.every((x, i) => !i || R.items[i - 1].ns + R.items[i - 1].nj >= x.ns + x.nj));
  check('모듈: x nj·x ns 항목과 같은 동 비슷한 빌라(b d)는 쌍에 없음', !R.items.some(i => !i.s || !i.jeon) && !doc.b.some(b => b.d === '자양동' && (b.jr || []).some(j => j.x && j.s)));
  const B = VG.find(D, { dong: '자양동', budget: 10000, limit: 5 });
  check('예산 1억: 갭 1억 이하 개수 = 독립 계산', B.n === ja1.length, [B.n, ja1.length]);
  check('예산 1억: 상위 5 순서·갭 = 독립 계산', B.items.length === 5 && B.items.every((x, i) => x.gap === ja1[i].gap && x.gap <= 10000 && (i === 0 || B.items[i - 1].gap <= x.gap)), [B.items.map(x => x.gap), ja1.slice(0, 5).map(x => x.gap)]);
  check('예산 1억: 갭 = 매매 중간값 − 전세 중간값, 이름·평형 일치', B.items.every(x => x.gap === x.s - x.jeon) && B.items.every(x => ja1.some(e => e.gap === x.gap && e.bd === x.bd && e.a === x.a && e.s === x.s)));
  /* 갱신 계약 제외: jl 최근 전세로 고른 날짜·보증금이 flag 0 인 것 */
  let renewChecked = 0, okJl = true;
  for (const it of VG.find(D, { dong: '자양동', limit: 10 }).items.concat(B.items)) {
    const b = doc.b.find(x => x.n === it.name || (it.name === `${x.d} ${x.j} 빌라`)) || doc.b.find(x => x.j === it.j && x.d === it.d);
    const c0 = (b.jl || []).filter(c => c[4] === 0 && Math.abs(c[1] - it.a) <= 1).sort((p, q) => String(q[0]).localeCompare(String(p[0])))[0];
    const any = (b.jl || []).filter(c => Math.abs(c[1] - it.a) <= 1).sort((p, q) => String(q[0]).localeCompare(String(p[0])))[0];
    if (any && any[4] === 1) renewChecked++;
    if (c0 ? !(it.lastJ && it.lastJ.dep === c0[3] && it.lastJ.dt === String(c0[0])) : it.lastJ !== null) okJl = false;
  }
  check('최근 전세 = 신규(0)만(갱신 1 제외) — 독립 계산과 일치', okJl);
  const ren = VG.lastJeonse({ jl: [[20260301, 50, 2, 30000, 1], [20250101, 50, 3, 25000, 0]] }, 50);
  check('갱신이 더 최근이어도 신규 계약만 고름', ren && ren.dep === 25000 && VG.lastJeonse({ jl: [[20260301, 50, 2, 30000, 1]] }, 50) === null && VG.lastJeonse({ jl: [[20260301, 50, 2, 30000, 2]] }, 50) === null);
  check('전용 ±1㎡ 밖 계약은 안 고름', VG.lastJeonse({ jl: [[20260301, 52, 2, 30000, 0]] }, 50) === null && VG.lastSale({ tr: [['20260301', 30000, 52, 20, '2']] }, 50) === null && VG.lastSale({ tr: [['20260301', 30000, 50.5, 20, '2'], ['20250101', 1, 50, 20, '1']] }, 50).amt === 30000);
  const A = VG.find(D, { dong: '자양동', area: 59, limit: 10 }), eA = expect('자양동', 0, 59);
  check('면적 59㎡ ±8: 개수 = 독립 계산', A.n === eA.length && A.items.every(x => Math.abs(x.a - 59) <= 8), [A.n, eA.length]);
  check('구의동도 따로 센다', VG.find(D, { dong: '구의동' }).n === expect('구의동').length && VG.find(D, {}).n === expect('').length);
  check('없는 동 → n 0', VG.find(D, { dong: '없는동' }).n === 0);

  /* 도구 end-to-end */
  const T = TL.TOOLS.villa_gap;
  check('도구: 등록·region 필수·dong/budget/area/limit 선택', T && T.args.region.req && !T.args.dong.req && TL.NAMES.indexOf('villa_gap') >= 0);
  const defs = LLM.toolDefs(TL), df = defs.find(d => d.name === 'villa_gap');
  check('도구 설명 600자 이내·빌라 갭 안내', df && df.description.length <= 600 && /갭/.test(df.description), df && df.description.length);
  let loaded = [];
  const E = mk(); const lf = E.loadNR; E.loadNR = async (f, c) => { loaded.push(f + '/' + c); return lf(f, c); };
  const r = await T.run({ region: '광진구', dong: '자양동', budget: 10000 }, E);
  check('도구: ok·n·items 5·region', r.ok && r.value.n === ja1.length && r.value.items.length === 5 && /광진구 자양동/.test(r.value.region) && loaded.join() === 'villa/11215', [r.ok, r.value && r.value.n, loaded]);
  check('도구: 갭 순서 = 독립 계산', r.value.items.every((x, i) => x.gap === ja1[i].gap));
  check('도구: 줄마다 이름·평형·매매·전세·갭·전세가율·기간 · 기준 줄은 실제 계약 날짜', r.value.items.every(x => x.line.indexOf(x.name) >= 0 && /매매 중간값/.test(x.line) && /전세 중간값/.test(x.line) && /갭 /.test(x.line) && /전세가율 \d+%/.test(x.line) && /\d{4}\.\d{2}/.test(x.line)) && (/^사례 \d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약$/.test(r.asOf) || r.asOf === '') && !/^\d{4}\.\d{2} 기준$/.test(r.asOf), [r.asOf, r.value.items[0].line]);   // 기준 줄은 달이 아니라 실제 계약 날짜(12/27 x06)
  const as = r.assume.join(' ');
  check('도구: assume — 같은 건물·같은 평형, 기간 다를 수 있음, 갱신 제외, 지난 실거래, 취득세·중개보수', /같은 건물·같은 평형/.test(as) && /기간이 서로 다를/.test(as) && /갱신/.test(as) && /매물이 아니/.test(as) && /취득세·중개보수/.test(as), r.assume);
  check('도구: 오른다 같은 전망 말 없음', !/오를|상승 예상|오른다는 말은 금지/.test(JSON.stringify(r.value) + as));
  const hi = (await T.run({ region: '광진구', dong: '자양동', limit: 10 }, mk())).value.items.filter(x => x.r >= 0.8);
  check('도구: 전세가율 80% 이상은 보증금 반환 위험 줄(사실만)', hi.length > 0 && hi.every(x => /보증금 반환 위험/.test(x.warn)) , hi.length);
  const r0 = await T.run({ region: '광진구', dong: '자양동', budget: 1 }, mk());
  check('도구: 0건이면 ok true·n 0·items 비고 basis 에 없다고', r0.ok === true && r0.value.n === 0 && r0.value.items.length === 0 && /없어요/.test(r0.basis[0]), r0.basis);
  const rn = await T.run({ region: '서울' }, mk());
  check('도구: 시·도 전체는 구를 되물음', rn.ok === false && rn.why === 'need');
  check('도구: 갭 0 이하(전세 ≥ 매매) 평형은 후보에서 빼고 assume 에 밝힘', r.value.items.every(x => x.gap > 0) && /갭 0 이하/.test(as) && expect('자양동').every(x => x.gap > 0));
  const nd = await T.run({ region: '광진구' }, { ix, loadNR: async () => null });
  check('도구: 자료 못 읽으면 ok false nodata', nd.ok === false && nd.why === 'nodata');
  check('도구: 인자 검사 — region 없으면 막음', !TL.checkCall({ tool: 'villa_gap', args: {} }).ok && TL.checkCall({ tool: 'villa_gap', args: { region: '광진구', dong: '자양동', budget: 10000 } }).ok, TL.checkCall({ tool: 'villa_gap', args: {} }));

  /* 서버·화면 연결 */
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  check('서버: 허용 도구·지시문 규칙 40·v145', /'nonres_rank', 'villa_gap', 'afford'(, 'budget_search')?(, '[a-z_]+')*\]/.test(gs) && /'40\. 빌라 갭투자/.test(gs) && /villa_gap/.test(gs) && /const SERVER_VERSION = 'v(?:1(?:5[2-9]|[6-9]\d)|[2-9]\d\d)'/.test(gs));
  const html = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
  check('화면: villa-gap.js 를 assistant-tools.js 보다 먼저 불러옴', html.indexOf('villa-gap.js') > 0 && html.indexOf('villa-gap.js') < html.indexOf('assistant-tools.js'));

  console.log(`빌라 갭(villa_gap): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
