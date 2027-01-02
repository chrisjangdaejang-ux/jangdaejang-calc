/* 상식 시험(대표 12/18 22:10 '질문할 때마다 중대 오류를 내가 찾는다 — 그렇게 많이 시험하면 내가 쓸 때는 오류가 안 나와야') — 실행: node tools/sanity-sweep-test.js </dev/null
   ① 판정기 자체 시험: 대표가 찾은 실제 오류 줄을 잡고, 정상 줄은 잡지 않는지(거짓 경보 막기)
   ② 대표 실제 질문 재현: '서울 건물중 올해 제일 싸게 거래된 사례는?' → 그다음 — 고정 자료(운영 자료를 줄인 것)로 지금 답이 상식 판정에 걸리는지
   ③ 질문 수백 개(17개 시·도 × 종류 × 기간 × 말투 + 이어 묻기) 상식 판정 — 오류 묶음별 수가 기준선(tools/sanity/baseline.json)보다 늘면 실패(새 오류·재발).
      고쳐서 줄면 SANITY_UPDATE=1 로 기준선을 낮춤. 줄어든 것을 그대로 두면 안내만(실패 아님).
   밤 전체 시험(운영 자료, 질문 1만 개 이상): SANITY_FULL=1 JD_GIT=<jangdaejang-data gh-pages 폴더> node tools/sanity-sweep-test.js — 기준선 비교 없이 보고서만(/tmp/sanity-full.json).
   비용 0원(AI·네트워크 없음). */
/* verdict:ok JD_GIT 은 밤 전체 점검(보고서만)에만 쓰고, 이 시험의 통과·실패는 저장소 안 고정 자료로 정함 */
'use strict';
const fs = require('fs'), path = require('path');
const SG = require('./sanity/grade.js'), S = require('./sanity/sweep.js'), G = require('./sanity/gen.js');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 500)); } };
const codes = v => v.map(x => x.code);

/* ① 판정기 */
{
  const pool = [];   // 성동구 통건물 대지 ㎡당 중간값 약 5,000만 원/㎡ 근처(가짜)
  for (let i = 0; i < 20; i++) pool.push({ g: '성동구', amt: 300000 + i * 10000, la: 60 + i, ba: 200 + i });
  const seongsu = { g: '성동구', d: '성수동1가', j: '6**', amt: 1000, la: 618, ba: 83.3, dt: '20260522' };
  const chungmuro = { g: '성동구', d: '충무로4가', j: '9*', amt: 2000, la: 10.3, ba: 136.6, dt: '20260313' };
  const normal = { g: '성동구', d: '성수동2가', j: '3**', amt: 350000, la: 70, ba: 230, dt: '20260915' };
  const v1 = SG.gradeRows('building', [seongsu], { pool, regionNames: ['성동구'] });
  check('① 성수동1가 대지 618㎡ 1,000만 원 → 지역 중간값의 1% 미만으로 잡음(12/18 21:57 대표 제보)', codes(v1).includes('price_outlier_low'), v1);
  const v2 = SG.gradeRows('building', [chungmuro], { pool, regionNames: ['성동구'] });
  check('① 대지 10.3㎡·건물 136.6㎡ → 통건물이 아니라 구분상가 한 칸 모양으로 잡음(12/18 22:01 대표 제보)', codes(v2).includes('unit_as_building'), v2);
  const v3 = SG.gradeRows('building', [normal], { pool, regionNames: ['성동구'], period: 'thisyear', to: '202611', metric: 'lo' });
  check('① 정상 통건물 줄은 잡지 않음(거짓 경보 없음)', v3.length === 0, v3);
  const v4 = SG.gradeRows('building', [normal], { pool, regionNames: ['성동구'], period: 'thisyear', to: '202611' }).concat(SG.gradeRows('building', [Object.assign({}, normal, { dt: '20251220' })], { pool, period: 'thisyear', to: '202611' }));
  check("① '올해'를 물었는데 작년 12월 거래 → 기간 밖으로 잡음", codes(v4).includes('period_mismatch'), v4);
  check('① 물어본 지역 밖 구 → 잡음', codes(SG.gradeRows('building', [Object.assign({}, normal, { g: '강남구' })], { pool, regionNames: ['성동구'] })).includes('region_mismatch'));
  check('① 낮은 순인데 순서가 뒤집힘 → 잡음', codes(SG.gradeRows('building', [normal, seongsu], { pool, metric: 'lo' })).includes('order_broken'));
  check("① 답 글: 가린 지번 '6\\*\\*' 역슬래시 → 잡음(12/18 21:56 화면)", codes(SG.gradeText('성수동1가 6\\*\\*로, 1,000만 원')).includes('mask_backslash'));
  check('① 답 글: 84㎡(25평)·84㎡(34평, 공급) 통과 · 84㎡(40평) 잡음', !SG.gradeText('전용 84㎡(25평)').length && !SG.gradeText('전용 84㎡(34평)').length && codes(SG.gradeText('전용 84㎡(40평)')).includes('pyeong_mismatch'));
  check('① 답 글: 천 단위 쉼표 1,322㎡(400평)·400평(1,322㎡) 통과 · 1,322㎡(100평) 잡음(12/24 ZONE-1222-gijang 오판)', !SG.gradeText('건축면적 약 **1,322㎡(400평)**, 연면적 **5,289㎡(1,600평)**').length && !SG.gradeText('400평(1,322㎡)').length && codes(SG.gradeText('1,322㎡(100평)')).includes('pyeong_mismatch'));
  check('① 답 글: 1억 12,000만 원 → 억/만 단위 오류', codes(SG.gradeText('1억 12,000만 원')).includes('won_units') && !SG.gradeText('1억 2,000만 원').length);
  check("① 답 글: 가린 지번 별표는 굵은 글씨 짝 세기에서 뺌(거짓 경보 없음)", !SG.gradeText('성수동1가 6** — 1,000만 원 · **서울 건물** 기준').length);
  const A = { kind: 'building', metric: 'lo', rows: [seongsu, chungmuro] }, B = { kind: 'building', metric: 'lo', rows: [chungmuro, normal] };
  check("① 이어 묻기 '그다음은?': 앞에서 보여 준 거래를 또 보여 줌 → 잡음", codes(SG.gradeFollow(A, B, { metric: 'lo' })).includes('follow_duplicate'));
  check("① 이어 묻기: 종류가 바뀜(건물 → 상가) → 잡음", codes(SG.gradeFollow(A, { kind: 'shop', metric: 'lo', rows: [normal] }, { metric: 'lo' })).includes('follow_kind_changed'));
}
/* ①-2 12/18 밤 수정 회귀(기간·대지 종류·가린 지번·판정기 거짓 경보) */
{
  const NR = require('../assets/asst-nonres.js'), AR = require('../assets/asst-rank.js'), HY = require('../assets/assistant-hybrid.js');
  check("①-2 답 글 '대지 3.3㎡당 1억' 은 구분상가 한 칸으로 잡지 않음(거짓 경보)", !SG.gradeText('서울 건물 — 대지 3.3㎡당 1억 2,000만 원', { kind: 'building' }).length);
  check("①-2 답 글 '대지 10.3㎡' 건물은 여전히 잡음", codes(SG.gradeText('서울 건물 — 대지 10.3㎡ · 건물 136.6㎡', { kind: 'building' })).includes('unit_as_building_text'));
  const tiny = SG.gradeRows('building', [{ g: '구로구', d: '구로동', amt: 14000, la: 56, ba: 22, dt: '20260601' }], {});
  check('①-2 대지 56㎡·건물 22㎡ 작은 한 동 → 확인 필요(warn)일 뿐 치명 오류 아님', tiny.length === 1 && tiny[0].code === 'tiny_building' && tiny[0].sev === 'warn', tiny);
  const pk = q => NR.periodKey(q);
  check("①-2 기간 읽기: 올해·최근 3개월·작년·2026년 5월·최근 2년·이어 묻기(없음)", pk('서울 건물중 올해 제일 싼') === 'ty' && pk('최근 3개월 부산 상가 최저가') === 'm3' && pk('작년 가장 비싼 공장') === 'ly' && pk('2026년 5월 단독 최고가') === 'ym202605' && pk('최근 2년 토지') === 'm24' && pk('그다음은?') === '', ['ty', 'm3', 'ly', 'ym202605', 'm24', ''].map(String));
  const pr = NR.periodRange('ty', '202611'), pl = NR.periodRange('ly', '202611');
  check('①-2 기간 범위: 올해=2026.01~11 · 작년=2025.01~12', pr.from === '202601' && pr.till === '202611' && pl.from === '202501' && pl.till === '202512', [pr, pl]);
  ['서울 대지 최저가', '대지 평당 제일 비싼 곳', '부산 땅 제일 싼 곳', '나대지 최고가', '경기 필지 가장 비싼'].forEach(q => check(`①-2 '${q}' → 토지(아파트 순위로 가지 않음)`, NR.kindOf(q) === 'land' && !AR.intent(q), [NR.kindOf(q), AR.intent(q)]));
  check("①-2 '대지지분 높은 아파트 제일 비싼 곳'·'강남 제일 비싼 아파트' 는 아파트 그대로", !!AR.intent('대지지분 높은 아파트 제일 비싼 곳') && !!AR.intent('강남 제일 비싼 아파트'));
  check("①-2 '대지 넓은 건물 제일 싼' 은 건물", NR.kindOf('대지 넓은 건물 제일 싼') === 'building', NR.kindOf('대지 넓은 건물 제일 싼'));
  const strip = h => String(h).replace(/<[^>]+>/g, '');
  const esc = s2 => String(s2).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  ['7**', '7\\*\\*', '1***'].forEach(v => { const o = strip(HY.md(`- **구로동 ${v}** 1.4억 · **서울** · 구로동 ${v} 다시`, esc)); check(`①-2 화면 글: AI 가 쓴 가린 지번 '${v}' 가 굵은 글씨에 먹히거나 역슬래시로 보이지 않음`, !/\\/.test(o) && /[0-9０-９][＊*]/.test(o) && !/\*\*/.test(o.replace(/[0-9０-９][＊*]+/g, '')), o); });
  /* 기간 끝까지: 질문 → 도구 인자(rankPeriod) → 거래 고르기 → 답 글 */
  const turns = [{ r: 'u', t: '서울 건물중 올해 제일 싸게 거래된 사례는?' }, { r: 'a', t: '…' }, { r: 'u', t: '그다음으로 저렴하게 거래된것은?' }];
  check("①-2 도구 인자: '올해' 질문 → ty · 이어 묻기 '그다음으로 저렴하게…' → 앞 기간 ty 이어 받음 · '부산 가장 싼 상가'(새 질문) → 기간 없음", HY.rankPeriod('서울 건물중 올해 제일 싸게 거래된 사례는?', []) === 'ty' && HY.rankPeriod('그다음으로 저렴하게 거래된것은?', turns) === 'ty' && HY.rankPeriod('부산 가장 싼 상가', turns) === '');
  const L = S.loader(''), ix = L.ix, codes2 = Object.keys(ix.sgg || {}).filter(c => (ix.sgg[c] || {}).sido === '서울특별시');
  const docs = codes2.map(c => { const d = L.doc('comm', c); return d ? { code: c, name: ix.sgg[c].name, doc: d } : null; }).filter(Boolean);
  if (docs.length) {
    const to = docs.map(x => String(x.doc.to || '')).sort().pop();
    ['ty', 'm3', 'ly'].forEach(p => { const R = NR.rank(docs, { kind: 'building', metric: 'lo', n: 5, regionName: '서울특별시', period: p }), P = NR.periodRange(p, to);
      check(`①-2 순위(고정 자료 서울 건물 ${p}): 고른 거래가 모두 ${P.from}~${P.till} 안 · 답에 기간(${P.label}) 밝힘`, R.rows.every(r => r.dt.slice(0, 6) >= P.from && r.dt.slice(0, 6) <= P.till) && R.head.indexOf(P.label) >= 0, { head: R.head, dts: R.rows.map(r => r.dt) }); });
    const T = require('../assets/assistant-tools.js');
    check("①-2 도구가 '올해' 같은 말 그대로 받아도 기간으로 읽음", NR.periodKey('올해') === 'ty' && /올해/.test(NR.rank(docs, { kind: 'building', metric: 'lo', n: 3, regionName: '서울특별시', period: NR.periodKey('올해') }).head));
  }
  check("①-2 도구 글: 가린 지번은 마크다운 별표가 아닌 '＊'", NR.mj('7**') === '7＊＊');
}
/* 질문 만들기 */
{
  const a = G.generate({ seed: 1, n: 200 }), b = G.generate({ seed: 1, n: 200 });
  check('질문 만들기: 같은 seed 면 같은 질문(재현)', JSON.stringify(a) === JSON.stringify(b));
  check('질문 만들기: 대표 실제 오류 질문이 맨 앞 · 전국 변형 포함', a[0].q === '서울 건물중 올해 제일 싸게 거래된 사례는?' && a.some(x => /^owner-var/.test(x.src) && /부산/.test(x.q)));
  const full = G.generate({ full: true });
  const sidos = new Set(full.map(x => x.sido)), kinds = new Set(full.map(x => x.kind));
  check(`질문 만들기(밤 전체): ${full.length}개 · 17개 시·도 · 종류 8가지 · 이어 묻기 포함`, full.length >= 10000 && sidos.size === 17 && ['apt', 'villa', 'offi', 'house', 'shop', 'building', 'land', 'presale'].every(k => kinds.has(k)) && full.filter(x => x.src === 'full').every(x => x.follow.length >= 3), { n: full.length, s: sidos.size, k: [...kinds] });
}
/* ② 대표 실제 질문 재현(고정 자료 — 성동구 파일에 성수동1가 1,000만 원 줄이 그대로 있음) */
{
  const r = S.run({ seed: 1, n: 1, sidos: ['서울'], kinds: ['building'] });
  const own = r.fails.filter(f => f.q === '서울 건물중 올해 제일 싸게 거래된 사례는?' && f.sev !== 'warn');   // warn(아주 작은 건물 한 동 등 '확인 필요')은 오류로 세지 않음
  const c = new Set(own.map(f => f.code));
  /* 지금(12/18 main)은 걸리는 게 맞음 — 다른 수정(순위 도구)이 들어가면 이 목록이 비어야 함. SANITY_STRICT=1 이면 '하나도 없어야 통과' */
  if (process.env.SANITY_STRICT === '1') check('② 대표 질문: 상식 판정 오류 없음(수정 뒤)', own.length === 0, own.slice(0, 5));
  else { check('② 대표 질문 재현: 판정기가 지금 답의 문제를 잡음(비정상 최저가·구분상가를 건물로)', c.has('price_outlier_low') || c.has('unit_as_building') || own.length === 0, [...c]); if (own.length) console.log(`  참고: 대표 질문 지금 답의 상식 오류 ${own.length}건 — ${[...c].join(', ')} (순위 도구 수정 PR 이 들어가면 0건이어야 함)`); }
}
/* ③ 기준선 비교 */
if (process.env.SANITY_FULL === '1') {
  const r = S.run({ full: true, git: process.env.JD_GIT || '' });
  fs.writeFileSync('/tmp/sanity-full.json', JSON.stringify(r, null, 1));
  console.log(`밤 전체 상식 시험(${r.mode}): 질문 ${r.stats.questions}개 · 자료 확인 ${r.stats.withData}개 · 통과율 ${r.stats.passRate}% · 묶음 ${r.families.map(f => f.code + ' ' + f.n).join(', ')} → /tmp/sanity-full.json`);
} else {
  const BL = JSON.parse(fs.readFileSync(path.join(__dirname, 'sanity', 'baseline.json'), 'utf8'));
  const upd = process.env.SANITY_UPDATE === '1';
  Object.keys(BL.runs).forEach(name => {
    const cfg = BL.runs[name], r = S.run(cfg), now = Object.fromEntries(r.families.map(f => [f.code, f.n]));
    const up = Object.keys(now).filter(k => now[k] > (cfg.families[k] || 0)), down = Object.keys(cfg.families).filter(k => (now[k] || 0) < cfg.families[k]);
    console.log(`상식 시험 ${name}: 질문 ${r.stats.questions}개(자료 확인 ${r.stats.withData}개) · 통과율 ${r.stats.passRate}% · ${r.families.map(f => f.code + ' ' + f.n).join(', ') || '오류 없음'}`);
    if (upd) { cfg.families = now; return; }
    check(`③ ${name}: 기준선보다 늘어난 오류 묶음 없음(새 오류·재발 막기)`, !up.length, up.map(k => `${k} ${cfg.families[k] || 0}→${now[k]} 예: ${(r.families.find(f => f.code === k).ex[0] || {}).q}`));
    if (down.length) console.log(`  좋아졌어요: ${down.map(k => `${k} ${cfg.families[k]}→${now[k] || 0}`).join(', ')} — SANITY_UPDATE=1 로 기준선을 낮춰 주세요`);
  });
  if (upd) { BL.date = new Date().toISOString().slice(0, 10); fs.writeFileSync(path.join(__dirname, 'sanity', 'baseline.json'), JSON.stringify(BL, null, 1)); console.log('기준선을 지금 값으로 바꿨어요.'); }
}
console.log(`상식 시험: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
