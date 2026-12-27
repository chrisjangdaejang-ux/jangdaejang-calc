/* 상가·건물·토지 담보대출 일반 범위(comm_loan) 시험(12/26 메인 결정): node tools/comm-loan-test.js */
'use strict';
const AT = require('../assets/assistant-tools.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
t(AT.NAMES.indexOf('comm_loan') >= 0, '도구 목록에 comm_loan');
const srv = require('fs').readFileSync(require('path').join(__dirname, 'agent-backend.gs'), 'utf8');
t(/LLM_TOOL_NAMES = \[[^\]]*'comm_loan'/.test(srv), '서버 허용 도구에 comm_loan');
const r = AT.TOOLS.comm_loan.run({ price: 50000 });
t(r.ok && r.value.cap_amt === 35000 && r.value.upper === 35000 && /보통 감정가\(또는 매매가 중 낮은 값\)의 70% 상한 안에서/.test(r.value.head) && /은행 심사로 정해져요/.test(r.value.head), '5억 → 규정 상한 70% 많아야 3억 5,000만 원 + 은행 심사 안내', r.value.head);
t(!/대출 가능 금액은/.test(JSON.stringify(r)) && /대출 가능 금액이 아니라/.test(r.value.not_limit), "'대출 가능 금액'으로 단정하지 않음");
t(r.assume.some(x => /임차보증금/.test(x) && /업종·공실/.test(x) && /RTI 1\.5배/.test(x) && /토지거래허가구역/.test(x)), '줄어드는 요인: 임차보증금·업종·공실·신용·소득(RTI)·지역');
t(r.src.length === 2 && r.src.every(s => /fsc\.go\.kr/.test(s.url)) && /2026-12-26/.test(r.asOf), '공개 출처(금융위원회)·확인 날짜');
const r2 = AT.TOOLS.comm_loan.run({ price: 50000, rent_month: 200 });
t(r2.ok && r2.value.rti_amt === 32000 && r2.value.upper === 32000 && r2.assume.some(x => /5%로 예를 들었어요\(가정\)/.test(x)), '월세 200만·금리 가정 5% → RTI 1.5배 기준 3억 2,000만 원(작은 쪽)', r2.value);
const r3 = AT.TOOLS.comm_loan.run({ price: 50000, tz: 'y' });
t(r3.ok && r3.value.cap_amt === 20000, '토지거래허가구역 신규 40%');
t(!AT.TOOLS.comm_loan.run({}).ok, '매매가 없으면 물음');
/* 8회차 s072-1: 공장 10억 — kind factory 가 인자 실패(why args)로 빠지지 않고 공장으로 */
{ const c = AT.checkCall ? AT.checkCall({ tool: 'comm_loan', args: { price: 100000, kind: 'factory' } }) : null; t(!c || c.ok !== false, "kind 'factory' 인자 통과", c);
  const rf = AT.TOOLS.comm_loan.run({ price: 100000, kind: 'factory' }); t(rf.ok && rf.value.kind === 'factory' && /^공장 10억 원/.test(rf.value.head) && rf.value.cap_amt === 70000, '공장 10억 → 공장 담보대출 상한 70% 7억', rf); }
console.log(`comm-loan: ${ok} ok, ${bad} fail`);
if (bad) process.exit(1);
