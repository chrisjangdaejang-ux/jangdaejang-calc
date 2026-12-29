/* known-fail.json 줄이기 — node tools/reg-variants/known-fail-make.js
   ⚠ 줄이기만 해요(새 실패 자동 등록 금지 — ChatGPT QA #925 HOLD 2).
     - 목록에 이미 있는 키만 다뤄요. 목록에 없는 새 실패는 절대 넣지 않아요(고쳐 주세요).
     - 고쳐진 키(pass·safe)는 빼요. 남은 키의 서명(sig)은 '예전 서명 ∩ 지금 서명'으로만 줄여요(새 증상 코드는 넣지 않음).
     - 판정(st)이 나빠진 키·결과 미획득(nores)·안전 관문(safety) 코드는 손대지 않고 그대로 두어 tools/reg-variants-test.js 가 계속 실패로 잡게 해요.
   처음 서명 고정(2026-12-28, head 56a7f8a7 의 132개 키)은 --seed-existing 로 한 번만 했어요: 그때 목록에 있던 키 중 판정이 똑같은 것만 지금 서명을 적었어요. */
'use strict';
const fs = require('fs'), path = require('path');
const { gradeAll } = require('./grade.js');
const FILE = path.join(__dirname, 'known-fail.json');
const KF = JSON.parse(fs.readFileSync(FILE, 'utf8')), old = KF.items || {}, SEED = process.argv.indexOf('--seed-existing') >= 0;
const RANK = { pass: 0, safe: 0, fail: 1, miss: 1, fatal: 2, nores: 9 };
const { rows } = gradeAll(), byKey = {};
rows.forEach(r => { byKey[r.key] = r; });
const items = {}, log = [];
Object.keys(old).sort().forEach(k => {
  const o = old[k], r = byKey[k];
  if (!r) { log.push(`그대로 둠(모집단에 없는 키 — 시험이 실패로 잡음): ${k}`); items[k] = o; return; }
  if (r.st === 'pass' || r.st === 'safe') { log.push(`뺌(고쳐짐): ${k}`); return; }
  if (r.st === 'nores' || r.safety.length || RANK[r.st] > RANK[o.st]) { log.push(`그대로 둠(나빠짐·미획득·안전 관문 — 고쳐야 함): ${k}`); items[k] = o; return; }
  if (!o.sig) {
    if (!SEED || r.st !== o.st) { log.push(`그대로 둠(서명 없음 — 처음 고정은 --seed-existing, 판정이 같을 때만): ${k}`); items[k] = o; return; }
    items[k] = { st: r.st, cause: o.cause, sig: r.sig }; return;
  }
  const keep = o.sig.filter(s => r.sig.indexOf(s) >= 0);
  if (keep.length !== o.sig.length) log.push(`서명 줄임: ${k} (${o.sig.length}→${keep.length})`);
  items[k] = { st: RANK[r.st] < RANK[o.st] ? r.st : o.st, cause: o.cause, sig: keep };
});
KF.items = items;
KF.note = '고치는 중인 알려진 실패(가상 데이터). 키마다 정확한 실패 서명(sig: 원인 코드+필드별 기대·관측)으로 고정 — 서명에 없는 새 증상이 생기면 시험 실패. 새 실패는 여기에 넣지 말고 고쳐 주세요(known-fail-make.js 는 줄이기만 함). 원인 코드 뜻은 causes.';
fs.writeFileSync(FILE, JSON.stringify(KF, null, 1) + '\n');
log.forEach(l => console.log(l));
console.log('known-fail', Object.keys(items).length, '건');
