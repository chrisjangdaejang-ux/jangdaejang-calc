/* #234 일반 웹 알림 공지 및 시행 경계 시험. node tools/push-notice-test.js */
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const gs=read('tools/agent-backend.gs');
const source=gs.match(/function pushNoticeReady\(notice, today\) \{[\s\S]*?\n\}/)[0];
const ready=new Function(source+';return pushNoticeReady')();
const cases=[['2026-12-09','2026-12-15',false],['2026-12-09','2026-12-16',true],['2026-12-10','2026-12-16',false],['2026-12-10','2026-12-17',true],['','2026-12-16',false],['2026-12-32','2027-01-10',false],['2026-12-08','2026-12-16',false]];
for(const [n,t,v] of cases)assert.strictEqual(ready(n,t),v,n+' '+t);
assert(gs.includes("pushNoticeReady(p.getProperty('PUSH_NOTICE_DATE'), ymd(new Date()))"));
assert(gs.includes("publicOpen: pushIsOpen()"));
const page=read('assistant/index.html'),cfg=read('assets/config.js'),privacy=read('privacy/index.html');
assert(page.includes('id="quickNotify"') && page.includes('x.publicOpen === true && x.key'));
assert(page.includes('localOnly:true') && page.includes('../privacy/#asstpush'));
assert(cfg.includes('LLM_PUBLIC: false') && cfg.includes('PAID_OPEN: false'));
assert(privacy.includes('id="asstpush"') && privacy.includes('180일 동안 발송 성공과 앱 열림'));
console.log('push-notice-test: pass');
