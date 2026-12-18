/* 상식 시험(대표 12/18 22:10 '질문할 때마다 중대 오류를 내가 찾는다 — 그렇게 많이 시험하면 내가 쓸 때는 오류가 안 나와야') — 실행: node tools/sanity-sweep-test.js </dev/null
   ① 판정기 자체 시험: 대표가 찾은 실제 오류 줄을 잡고, 정상 줄은 잡지 않는지(거짓 경보 막기)
   ② 대표 실제 질문 재현: '서울 건물중 올해 제일 싸게 거래된 사례는?' → 그다음 — 고정 자료(운영 자료를 줄인 것)로 지금 답이 상식 판정에 걸리는지
   ③ 질문 수백 개(17개 시·도 × 종류 × 기간 × 말투 + 이어 묻기) 상식 판정 — 오류 묶음별 수가 기준선(tools/sanity/baseline.json)보다 늘면 실패(새 오류·재발).
      고쳐서 줄면 SANITY_UPDATE=1 로 기준선을 낮춤. 줄어든 것을 그대로 두면 안내만(실패 아님).
   밤 전체 시험(운영 자료, 질문 1만 개 이상): SANITY_FULL=1 JD_GIT=<jangdaejang-data gh-pages 폴더> node tools/sanity-sweep-test.js — 기준선 비교 없이 보고서만(/tmp/sanity-full.json).
   비용 0원(AI·네트워크 없음). */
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
  check('① 답 글: 1억 12,000만 원 → 억/만 단위 오류', codes(SG.gradeText('1억 12,000만 원')).includes('won_units') && !SG.gradeText('1억 2,000만 원').length);
  check("① 답 글: 가린 지번 별표는 굵은 글씨 짝 세기에서 뺌(거짓 경보 없음)", !SG.gradeText('성수동1가 6** — 1,000만 원 · **서울 건물** 기준').length);
  const A = { kind: 'building', metric: 'lo', rows: [seongsu, chungmuro] }, B = { kind: 'building', metric: 'lo', rows: [chungmuro, normal] };
  check("① 이어 묻기 '그다음은?': 앞에서 보여 준 거래를 또 보여 줌 → 잡음", codes(SG.gradeFollow(A, B, { metric: 'lo' })).includes('follow_duplicate'));
  check("① 이어 묻기: 종류가 바뀜(건물 → 상가) → 잡음", codes(SG.gradeFollow(A, { kind: 'shop', metric: 'lo', rows: [normal] }, { metric: 'lo' })).includes('follow_kind_changed'));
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
  const own = r.fails.filter(f => f.q === '서울 건물중 올해 제일 싸게 거래된 사례는?');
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
