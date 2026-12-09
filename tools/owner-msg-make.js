/* 대표 비서톡 원고 파일 만들기·검사(engine #132·#234 — ChatGPT 가 직접 원고 등록, 대표 12/9 08:48). 엔진 docs/collab/50-owner-send.md
   만들기: node tools/owner-msg-make.js --date=2026-12-10 --v=1 --src="engine#132 comment 123" --text=원고.txt [--choices=선택.json]
           → assistant/owner-msg.json 을 v2 모양(id owner-20261210-v1 · from=to=date · send:true · sha256)으로 쓰고 자동 검사 결과를 보여 줘요
   검사만: node tools/owner-msg-make.js --check [--today=2026-12-10]  (발송 워크플로와 같은 검사 — 통과하면 '통과', 아니면 사유 코드) */
'use strict';
const fs = require('fs'), path = require('path'), OM = require('../assets/owner-msg.js');
const FILE = path.join(__dirname, '../assistant/owner-msg.json');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const todayKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
async function report(c, today) {
  const r = OM.check(c, today, { send: true });
  if (OM.valid(c) && (await OM.sha(c.text)) !== c.sha256) r.push('sha_mismatch');
  console.log(r.length ? '보내지 않음 — 사유: ' + r.join(', ') : `통과 — ${c.id} · ${c.date} · sha256 ${c.sha256} · 글자 ${c.text.length}`);
  return r;
}
async function main() {
  if (process.argv.includes('--check')) { const r = await report(JSON.parse(fs.readFileSync(FILE, 'utf8')), arg('today') || todayKST()); process.exitCode = r.length ? 1 : 0; return; }
  const date = arg('date'), v = arg('v') || '1', src = arg('src'), tf = arg('text'), cf = arg('choices');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !/^\d{1,3}$/.test(v) || !src || !tf) { console.log('필요: --date=YYYY-MM-DD --v=번호 --src="engine#132 comment N" --text=원고파일 [--choices=선택.json]'); process.exitCode = 2; return; }
  const text = fs.readFileSync(tf, 'utf8').replace(/\r\n/g, '\n').replace(/\n+$/, '');
  const choices = cf ? JSON.parse(fs.readFileSync(cf, 'utf8')) : [];
  const c = { v: 2, id: `owner-${date.replace(/-/g, '')}-v${v}`, date, from: date, to: date, send: true, text, choices, src, sha256: await OM.sha(text) };
  fs.writeFileSync(FILE, JSON.stringify(c, null, 1) + '\n');
  const r = await report(c, date);
  process.exitCode = r.length ? 1 : 0;
}
module.exports = { report };
if (require.main === module) main();
