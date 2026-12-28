/* 등기부 서류 올리기 형태별 시험 — 합격 판정(CI tools/reg-variants-test.js 와 메타 시험 tools/reg-variants-meta-test.js 가 함께 써요).
   check({ dir, cases, kf }) → { bad, lines, rows, cnt }
   실패(bad)로 세는 것 — ChatGPT QA #925 HOLD 1~4 반영:
   1) 모집단: cases.json 의 경우 × forms × A·B 정확한 키가 하나씩 다 있어야 함. 누락·중복·모르는 폼·파일 이름 불일치·결과 미획득(nores) 모두 실패.
      known-fail.json 에 모집단 밖 키가 있어도 실패.
   2) 알려진 실패는 키 전체가 아니라 정확한 실패 서명(sig)으로만 면제. 같은 키라도 서명에 없는 새 위험 코드
      (owner·co-owners·ownerAt·recent·flag·lien·notreg-diagnosed — 소유자 다름·살아 있는 권리 '없어요'·금액 변화 등)가 생기면 실패. 판정이 나빠져도 실패.
   3) 안전 관문(safety: S:none 살아 있는 권리 '없어요' · S:assert 위험 있는데 '큰 위험 없어요' · S:auto 틀린 값 자동 입력)은 알려진 실패여도 늘 실패(면제 없음).
   4) 실제 화면(run.py 가 실제 reg-upload.js 에서 받은 결과)과 재현 결과가 다르면 실패(시험 받침이 어긋남). */
'use strict';
const fs = require('fs'), path = require('path');
const { gradeAll } = require('./grade.js');
const RANK = { pass: 0, safe: 0, fail: 1, miss: 1, fatal: 2, nores: 9 };
const RISK = /^(owner|co-owners|ownerAt|recent|flag|lien|notreg-diagnosed|S:)/;

function check(o) {
  o = o || {};
  const KF = typeof o.kf === 'object' && o.kf ? o.kf : JSON.parse(fs.readFileSync(o.kf || path.join(__dirname, 'known-fail.json'), 'utf8'));
  const known = KF.items || {};
  const { rows, expected, problems } = gradeAll(o.dir, o.cases);
  const lines = [], fixed = [];
  let bad = 0;
  const fail = s => { bad++; lines.push('실패: ' + s); };
  /* 1) 모집단 전수 */
  problems.forEach(p => fail('모집단 — ' + p));
  const seen = {};
  rows.forEach(r => { seen[r.key] = (seen[r.key] || 0) + 1; });
  expected.forEach(k => { if (seen[k] !== 1) fail(`모집단 — 키 ${k} 가 ${seen[k] || 0}번 채점됨(정확히 1번이어야 함)`); });
  Object.keys(seen).forEach(k => { if (expected.indexOf(k) < 0) fail(`모집단 — 기대 목록에 없는 키 ${k}`); });
  Object.keys(known).forEach(k => { if (expected.indexOf(k) < 0) fail(`known-fail.json 에 모집단 밖 키 ${k}`); });
  if (!expected.length) fail('모집단 — cases.json 에 키가 하나도 없음');
  /* 2)~4) 키마다 */
  let kf = 0;
  const cnt = {};
  rows.forEach(r => {
    cnt[r.st] = (cnt[r.st] || 0) + 1;
    if (r.real && r.real !== 'same') fail(`실제 화면과 재현이 다름: ${r.key} ${r.real}`);
    if (r.st === 'nores') return fail(`결과 미획득: ${r.key} · ${r.why.join(' · ')}`);
    if (r.safety.length) fail(`안전 관문: ${r.key} [${r.st}] ${r.safety.join(' · ')} · ${r.why.join(' · ')}`);
    const k = known[r.key];
    if (r.st === 'pass' || r.st === 'safe') { if (k) fixed.push(r.key); return; }
    if (!k) return fail(`새로 생김: ${r.key} [${r.st}] ${r.why.join(' · ')}`);
    if (!Array.isArray(k.sig)) return fail(`알려진 실패에 정확한 서명(sig)이 없음: ${r.key} — 키 전체 면제는 안 돼요`);
    if (RANK[r.st] > RANK[k.st]) return fail(`더 나빠짐: ${r.key} 알려진 ${k.st} → ${r.st} · ${r.why.join(' · ')}`);
    const fresh = r.sig.filter(s => k.sig.indexOf(s) < 0), gone = k.sig.filter(s => r.sig.indexOf(s) < 0);
    const freshRisk = fresh.filter(s => RISK.test(s));
    if (freshRisk.length) return fail(`새 위험 증상: ${r.key} [${r.st}] 서명에 없는 ${freshRisk.join(' · ')} · ${r.why.join(' · ')}`);
    if (fresh.length) lines.push(`참고: ${r.key} 위험 아닌 서명 바뀜(${fresh.join(' · ')}) — 판독 불가 문구 등`);
    if (gone.length || RANK[r.st] < RANK[k.st]) lines.push(`일부 고쳐짐: ${r.key} (${gone.join(' · ') || k.st + '→' + r.st}) — node tools/reg-variants/known-fail-make.js 로 줄여 주세요`);
    kf++;
  });
  fixed.forEach(k => lines.push(`고쳐짐: ${k} — node tools/reg-variants/known-fail-make.js 로 목록에서 빼 주세요`));
  lines.push(`reg-variants: 모집단 ${expected.length}키 · 채점 ${rows.length}건 · ${JSON.stringify(cnt)} · 알려진 실패(서명 일치) ${kf}건 · 실패 ${bad}건`);
  return { bad, lines, rows, cnt };
}
module.exports = { check, RISK };
