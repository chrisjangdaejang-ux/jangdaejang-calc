/* 어림값(3.3㎡당 값 × 면적)을 금액으로 바꾸는 곳은 아래 예외 목록뿐이어야 함 — node tools/est-allow-test.js
   대표 1/2: 같은 집 값이 화면마다 달랐던 까닭이 '한 곳은 실거래 가운데값, 다른 곳은 어림값'이었음. 새 화면이 어림값을 시세로 쓰면 여기서 막힘.
   예외에 넣으려면: 화면 글자에 '추정·월별 시세·환산·예시'처럼 어림값이라고 적고, 까닭을 이 목록에 적음 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), R = path.join(__dirname, '..');
const files = cp.execSync("git ls-files '*.html' 'assets/*.js' 'switch/*.js' 'tax/*.js' 'chungyak/*.js'", { cwd: R, maxBuffer: 1 << 26 }).toString().split('\n').filter(f => f && !/vendor\/|^"|^apt\//.test(f));
/* 식 셋: toPrice( 부르기 · 평당가 × 면적 ÷ 3.3058(또는 그 상수 이름) · bandSummary().est */
const RE = [/\btoPrice\(/g, /\* *(?:area|[a-z.]*\.area|u\[4\]|a|84|\(\+u\[4\] \|\| 0\)) *\/ *(?:PY|GPY|PY_|PY_M2|3\.3058)\b/g, /\.est\.(?:price|ppy)\b/g];
/* 파일 → [허용 수, 까닭] */
const ALLOW = {
  'agent/sheet/index.html': [1, "층별 값을 '이 면적으로 환산하면 약'이라고 적음"],
  'assets/cy-plan.js': [1, '분양가를 주변 3.3㎡당 가운데값과 견주는 환산 금액'],
  'assets/mine-core.js': [8, '함수 정의와 월별 시세 그래프·표, lastDeal(개별 거래가 없는 달 — real 아님으로 표시), 1년 범위(월별), est 칸'],
  'assets/map-core.js': [1, "작은 글자 '월별 시세' mprice"],
  'assets/ask-core.js': [1, '월별 시세 그래프 선'],
  'assets/asst-trend.js': [2, "답에 '추정 — 3.3㎡당 실거래 가운데값 × 전용면적'이라고 적음"],
  'assets/asst-budget-search.js': [2, "대표값 창구가 없는 곳만, 답에 '추정 시세'라고 적음 · 전세 후보 1차 거르기(값을 보이지 않음)"],
  'assets/asst-rank.js': [1, '순위 어림값 — #1069 가 없애는 자리'],
  'assets/guide-core.js': [2, '구 평균으로 만든 예시 금액(예상 가격이라고 적음)'],
  'assets/narrative.js': [3, "'한 채로 어림하면' 문장과 평 환산"],
  'assets/premium-report.js': [1, "1년 안 거래가 없을 때만, '추정'이라고 적음"],
  'assets/rec-core.js': [1, '대표값을 안 붙인 줄만(운영 화면은 모두 붙임)'],
  'buy/report/index.html': [1, "1년 안 거래가 없을 때만, '추정'이라고 적음"],
  'switch/index.html': [3, "1년 안 거래가 없을 때만('추정'이라고 적음)과 월별 가격 차이 그래프"],
  'map/index.html': [1, '월별 시세 그래프'],
  'mine/index.html': [3, "월별 표와 계산 근거의 '월별 시세(그래프, 추정)' 줄"]
};
let ok = 0, bad = 0; const seen = {};
for (const f of files) {
  const s = fs.readFileSync(path.join(R, f), 'utf8'), hit = [];
  s.split('\n').forEach((l, i) => { if (/^\s*(\/\/|\*|\/\*)/.test(l)) return; for (const r of RE) for (const m of l.match(r) || []) hit.push(`${i + 1}: ${m}`); });
  if (hit.length) seen[f] = hit;
}
if (process.argv[2] === '--list') { for (const f in seen) console.log(f, seen[f].length, seen[f].join(' | ')); process.exit(0); }
for (const f in seen) { const a = ALLOW[f]; if (a && seen[f].length <= a[0]) ok++; else { bad++; console.log(`실패: ${f} 어림값 ${seen[f].length}곳(허용 ${a ? a[0] : 0}) — ${seen[f].join(' | ')}`); } }
for (const f in ALLOW) if (!seen[f]) { bad++; console.log('실패: 예외 목록에 있는데 이제 안 씀(목록에서 빼 주세요) ' + f); }
console.log(`어림값 예외 목록: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
