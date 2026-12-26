/* v2 서버 지시문(LLM_SYS_V2) 하나 — 같은 번호 규칙이 두 벌 있으면 AI 가 어느 쪽을 따를지 흔들림(12/26 구조 점검: 1·2번이 두 벌, 한쪽에만 closing_costs all=y·lot_lookup)
   + 대표 12/26 공통 규칙(물은 조건 지키기·금액 뜻·목적·자기모순·표시·종류별 표기)이 v2 지시문 안에 있음 */
const fs = require('fs'), path = require('path');
const S = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), i = S.indexOf('const LLM_SYS_V2 = ['), j = S.indexOf("].join('\\n');", i), B = S.slice(i, j);
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const nums = (B.match(/^\s*'(\d+(?:-\d+)?)\.\s/gm) || []).map(x => x.trim().slice(1, -1).replace(/\.$/, ''));
t(nums.length === new Set(nums).size, '규칙 번호가 겹치지 않음', nums);
t(/closing_costs 를 all=y/.test(B) && /lot_lookup 을 부른다/.test(B), '두 벌에 나뉘어 있던 내용이 하나에 모두');
['8. 물은 조건 지키기', '9. 금액 뜻', '10. 목적', '11. 자기모순 금지', '12. 표시', '13. 종류별 표기'].forEach(k => t(B.indexOf("'" + k) >= 0, '공통 규칙 ' + k));
t(B.length < 20000, 'v2 지시문 길이 2만 자 안(비용)', B.length);
console.log(`v2-sys: ${ok} ok, ${bad} fail`); if (bad) process.exit(1);
