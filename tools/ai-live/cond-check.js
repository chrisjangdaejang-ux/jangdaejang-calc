/* 실제 AI 답이 '말한 조건 그대로 조회한 자료'로 답했는지 — 낱말이 아니라 성공한 조회의 조건으로 확인(#982 지적: '전세로는?'에 전체 매매 시세로 답해도 자동 검사가 통과).
   질문 묶음의 턴에 call: { tool?, args: { 칸: 값 | null(없어야 함) } } 를 적음. node tools/ai-live/cond-check.js <결과.json> <묶음.json> */
'use strict';
function condFail(call, res) {
  if (!call) return ''; const ok = (res || []).filter(x => x && !/"ok":false/.test(String(x.r || ''))), tools = call.tool ? [].concat(call.tool) : null, L = ok.filter(x => !tools || tools.indexOf(x.tool) >= 0);
  if (call.none) return ok.length ? `조회하지 말고 물어야 함(${ok.map(x => x.tool).join('·')})` : '';
  const hit = x => Object.entries(call.args || {}).every(([k, v]) => { const a = (x.args || {})[k]; return v === null ? a == null : k === 'region' || k === 'dong' ? [x.args.region, x.args.dong, x.args.q].join(' ').indexOf(v) >= 0 : Array.isArray(v) ? v.map(String).indexOf(String(a)) >= 0 : String(a == null ? (k === 'deal' ? 'sale' : '') : a) === String(v); });
  return L.some(hit) ? '' : `조건이 맞는 조회 없음 — 원한 것 ${JSON.stringify(call)} · 한 것 ${JSON.stringify(ok.map(x => [x.tool, x.args])).slice(0, 260)}`;
}
module.exports = { condFail };
if (require.main === module) { const fs = require('fs'), R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), S = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')); let n = 0, bad = 0;
  for (const r of R.rows) { const it = S.items.find(x => x.id === r.sid), c = it && it.turns[r.i] && it.turns[r.i].call; if (!c) continue; n++; const f = condFail(c, r.res); if (f) { bad++; console.log(`${r.sid}-${r.i} ${r.q} → ${f}`); } }
  console.log(`조건 확인 ${n}턴 · 어긋남 ${bad}`); process.exit(bad ? 1 : 0); }
