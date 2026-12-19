#!/usr/bin/env node
/* 운영 점검(ops-check.yml) — 서버 v181 guardSandboxCheck · dpVerifyCheck 를 PUSH_TOKEN 으로 불러 결과(숫자·상태만)를 출력·작업 요약에 남김.
   사용: PUSH_TOKEN=... node tools/ops-check.js [guard|dp|both] */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const api = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'assets/agents.js'), 'utf8')) || [])[1];
const tok = process.env.PUSH_TOKEN || '', which = process.argv[2] || 'both';
const clean = s => String(s).replace(/dgg_[A-Za-z0-9_]+/g, 'dgg_*').replace(/serviceKey=[^&\s"]+/g, 'serviceKey=*');
async function gas(body) {
  const t = Date.now();
  try {
    const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ tok }, body)), redirect: 'follow' });
    const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch (e) { j = { ok: false, err: 'format', http: r.status, head: txt.slice(0, 120) }; }
    j._ms = Date.now() - t; return j;
  } catch (e) { return { ok: false, err: 'net', why: String(e.message || e).slice(0, 120) }; }
}
(async () => {
  if (!api || !tok) { console.log('API 주소 또는 PUSH_TOKEN 없음'); process.exit(1); }
  const v = await fetch(api + '?action=ping').then(r => r.json()).catch(() => ({}));
  const res = { server: v.v || '?' };
  if (which === 'guard' || which === 'both') res.guard = await gas({ action: 'guardSandboxCheck' });
  if (which === 'dp' || which === 'both') res.dp = await gas({ action: 'dpVerifyCheck' });
  const out = clean(JSON.stringify(res, null, 2));
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### 운영 점검\n```json\n' + out + '\n```\n');
  const bad = (res.guard && !res.guard.pass) || (res.dp && !res.dp.pass);
  process.exit(bad ? 1 : 0);
})();
