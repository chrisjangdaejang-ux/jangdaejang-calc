/* 실제 AI 시험 결과 다시 채점(비용 0원 — AI 다시 안 부름): 채점 기준·세트 검사를 고친 뒤 이미 받은 답(가지 ai-live-results runs/…json)에 새 기준을 적용
   node tools/ai-live/regrade.js --res=runs/2026-12-10/123.json[,…] --set=tools/ai-live/sets/mass-v1.json[,…] [--out=regraded.json] [--md=1]
   같은 발화(sid#i)의 검사(checks·tools)는 지금 세트 파일에서 읽고, 연속 대화 앞 발화·앞 카드는 결과 파일 순서대로 이어 붙임 */
'use strict';
const fs = require('fs'), path = require('path');
const G = require('./grade.js'), EV = require(path.join(__dirname, '..', '..', 'assets', 'asst-llm-eval.js'));
const { args, loadSets } = require('./run.js');

function regrade(rows, items, today) {
  const T = EV.turnsOf({ items }), by = {}; T.forEach(x => { by[x.sid + '#' + x.i] = x; });
  const out = []; let prevUser = [], card = [], cur = '';
  rows.forEach(r => {
    const x = by[r.sid + '#' + r.i]; if (!x) return;
    if (r.sid !== cur || x.first) { cur = r.sid; prevUser = []; card = (x.log || []).map(c => String(c.head || c.t || '')); }
    const ans = { live: r.live, text: r.text, kind: r.kind, tools: r.tools, res: (r.res || []).map(z => ({ tool: z.tool, args: z.args, r: (() => { try { return JSON.parse(z.r); } catch (e) { return z.r; } })() })), ms: r.ms, fixed: r.fixed, dropped: r.dropped, why: r.why };
    const g = G.grade(x, ans, { prevUser, card, today });
    out.push(Object.assign({}, r, { ok: !g.fails.length, fails: g.fails, cats: g.cats, warns: g.warns }));
    prevUser.push(r.q);
  });
  return out;
}
if (require.main === module) {
  const o = args(process.argv.slice(2));
  const items = loadSets(o.set, path.join(__dirname, '..', '..'));
  let rows = [], today = '';
  String(o.res || '').split(',').filter(Boolean).forEach(f => { const J = JSON.parse(fs.readFileSync(f, 'utf8')); rows = rows.concat(J.rows || []); today = today || String((J.meta || {}).at || '').slice(0, 10); });
  const R = regrade(rows, items, today), sum = G.summary(R, {});
  console.log(`다시 채점: 발화 ${sum.n} · 정상 ${sum.ok}(${sum.rate}%) · 원래 정상 ${rows.filter(r => r.ok).length}`);
  console.log('실패 갈래:', JSON.stringify(sum.cats));
  if (o.out) fs.writeFileSync(o.out, JSON.stringify({ sum, rows: R }, null, 1));
  if (o.md) R.filter(r => !r.ok).forEach(r => console.log(`- ${r.sid}#${r.i} [${r.domain}] ${r.q}\n   → ${r.fails.join(' · ')}\n   답: ${String(r.text || r.why).replace(/\s+/g, ' ').slice(0, 260)}\n   도구: ${(r.tools || []).join(',')}`));
}
module.exports = { regrade };
