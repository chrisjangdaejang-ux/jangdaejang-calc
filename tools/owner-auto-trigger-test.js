/* 자동 시작 경계 회귀 시험. 실제 전송 없음. */
'use strict';
const assert=require('node:assert/strict');
const W=require('./push-owner-test.js');
const fs=require('node:fs');
const env={GITHUB_REPOSITORY:'chrisjangdaejang-ux/jangdaejang-calc',GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'push',GITHUB_ACTOR:'chrisjangdaejang-ux',GITHUB_TRIGGERING_ACTOR:'chrisjangdaejang-ux'};
assert.equal(W.ownerContext(env),true);
assert.equal(W.ownerContext({...env,GITHUB_EVENT_NAME:'workflow_dispatch'}),true);
for(const [k,v] of Object.entries({GITHUB_REPOSITORY:'other/repo',GITHUB_REF:'refs/heads/dev',GITHUB_EVENT_NAME:'pull_request',GITHUB_ACTOR:'other',GITHUB_TRIGGERING_ACTOR:'other'}))assert.equal(W.ownerContext({...env,[k]:v}),false);
assert.equal(W.automaticHold('push',{mode:'plain'}),true);
assert.equal(W.automaticHold('push',{mode:'hold'}),true);
assert.equal(W.automaticHold('push',{mode:'message'}),false);
assert.equal(W.automaticHold('workflow_dispatch',{mode:'plain'}),false);
const c={v:2,id:'owner-20261211-v1',sha256:'a'.repeat(64),text:'본문',date:'2026-12-11',from:'2026-12-11',to:'2026-12-11',send:true,src:'engine#132 comment 1',choices:[['비교','비교해줘']]};
assert.equal(W.sameMsg(c,{...c}),true);
for(const [k,v] of Object.entries({v:1,id:'other',sha256:'b'.repeat(64),text:'변경',date:'2026-12-10',from:'2026-12-10',to:'2026-12-12',send:false,src:'other',choices:[['다른 질문','다른 질문']]}))assert.equal(W.sameMsg(c,{...c,[k]:v}),false);
const y=fs.readFileSync(require('node:path').join(__dirname,'../.github/workflows/asst-owner-test.yml'),'utf8');
assert.ok(y.includes('branches: [main]')&&y.includes("'assistant/owner-msg.json'")&&y.includes('workflow_dispatch:')&&y.includes("github.triggering_actor == 'chrisjangdaejang-ux'"));
/* 보내기 전 검증 관문(대표 12/13 08:55): 06:35 1차·07:45 최종 예약 실행 + 관문 결과를 발송 단계에 넘김 */
assert.ok(y.includes("cron: '35 21 * * *'")&&y.includes("cron: '45 22 * * *'")&&/id: gate\n\s+continue-on-error: true\n\s+run: node tools\/owner-gate\.js/.test(y)&&y.includes('OWNER_GATE: ${{ steps.gate.outcome }}')&&y.includes("'check' || 'final'"));
console.log('owner automatic trigger: 24 checks passed (no network)');
