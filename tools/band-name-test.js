/* 평형 이름 표시: 자료 열쇠 '40㎡ 이하'(실제 전용 0~45㎡ 미만)는 내 비서 카드·질문·이어 묻기 답에 '45㎡ 미만'으로, 열쇠는 그대로 (engine #168, ChatGPT calc PR #53·#54 지적) */
'use strict';
const assert = require('node:assert/strict');
const A = require('../assets/assistant-core.js'), C = require('../assets/asst-card.js'), N = require('../tools/news-collect.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(A.bandName('40㎡ 이하') === '45㎡ 미만' && A.bandName('59㎡대') === '59㎡대' && A.bandKey('45㎡ 미만') === '40㎡ 이하', 'bandName/bandKey');
const today = '2026-12-08', row = { g: '11320', d: '창동', a: '가상세라믹', sd: '서울', b: '40㎡ 이하', chg: 7.1, w: [['4~6월', 33000, 9], ['7~9월', 32650, 9], ['10~12월', 34980, 10]] };
const cards = A.proactive({ today, M: { date: today, status: 'ok', rise: [row] }, qa: { date: today, mode: 'normal' }, prefs: { areas: [] }, briefs: {} });
const card = cards.find(x => x.cx);
ok(card, '자체 분석 카드 생성');
ok(card.body.includes('45㎡ 미만') && !card.body.includes('40㎡ 이하'), '카드 본문 45㎡ 미만: ' + card.body);
ok(card.ask.every(q => !q[0].includes('40㎡ 이하')), '질문 단추에 40㎡ 이하 없음');
ok(card.cx.band === '40㎡ 이하', '자료 열쇠 유지');
/* 예전 카드(cx 없이 본문만) — 새 표시로 저장된 본문도 열쇠로 되돌려 읽음 */
const old = Object.assign({}, card); delete old.cx;
const f = C.facts(old);
ok(f && f.band === '40㎡ 이하' && f.apt === '가상세라믹', '본문 파싱 → 열쇠 ' + JSON.stringify(f && f.band));
const line = C.line(f);
if (line) ok(!line.includes('40㎡ 이하') && line.includes('45㎡ 미만'), 'AI 대화 기록 줄');
ok(N.isPromo("'디에이치 반포124' 분양가 역대 최고") === false && N.isPromo("'래미안 OO' 분양 개시") === true, '큰 공급 사건은 홍보로 낮추지 않음');
console.log('band-name: ' + n + ' checks passed');
