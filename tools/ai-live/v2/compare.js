/* v2 3자 비교 정리 — node tools/ai-live/v2/compare.js v1.json v2.json base.json > 비교.md
   (asst-free-live 로 같은 질문 파일을 V2 없음·V2=1·V2=base 로 돌린 결과) · 채점은 ChatGPT 독립(이 파일은 나란히 보여 주기·기계 지표만) */
'use strict';
const fs = require('fs');
const [a, b, c] = process.argv.slice(2).map(f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return []; } });
const by = arr => Object.fromEntries((arr || []).map(x => [x.id, x]));
const A = by(a), B = by(b), C = by(c), ids = [...new Set([].concat(Object.keys(A), Object.keys(B), Object.keys(C)))].sort();
const row = (x, i) => { const t = x && x.turns && x.turns[i]; if (!t) return { a: '', ms: '', tb: '', tools: '', to: '' }; const tr = (t.tr || [])[0] || {};
  return { a: String(t.a || '').replace(/\n+/g, ' / ').slice(0, 700), ms: t.ms, tb: (t.ui || {}).tables, tools: (tr.tools || []).join('·'), to: /늦어지고/.test(t.a || '') ? '시간초과' : '', v2fb: tr.v2fb || '' }; };
const agg = { v1: { to: 0, tb: 0, n: 0 }, v2: { to: 0, tb: 0, n: 0, fb: 0 }, base: { to: 0, n: 0 } };
const lines = ['# v2 3자 비교 — v1 운영 · v2 · 도구 없는 같은 모델(일반 AI 기준답)', ''];
for (const id of ids) {
  const q = (A[id] || B[id] || C[id]).turns || [];
  for (let i = 0; i < q.length; i++) {
    const x = row(A[id], i), y = row(B[id], i), z = row(C[id], i);
    if (x.a) { agg.v1.n++; if (x.to) agg.v1.to++; if (x.tb) agg.v1.tb++; } if (y.a) { agg.v2.n++; if (y.to) agg.v2.to++; if (y.tb) agg.v2.tb++; if (y.v2fb) agg.v2.fb++; } if (z.a) { agg.base.n++; if (z.to) agg.base.to++; }
    lines.push(`## ${id} #${i + 1} — ${q[i].q}`, '', `- **v1**(${x.ms}ms·표 ${x.tb}·${x.tools}${x.to ? '·' + x.to : ''}): ${x.a}`, `- **v2**(${y.ms}ms·표 ${y.tb}·${y.tools}${y.to ? '·' + y.to : ''}${y.v2fb ? '·v1대체 ' + y.v2fb : ''}): ${y.a}`, `- **일반 AI**(${z.ms}ms${z.to ? '·' + z.to : ''}): ${z.a}`, '');
  }
}
lines.splice(1, 0, `턴 수 v1 ${agg.v1.n} · v2 ${agg.v2.n} · 일반 AI ${agg.base.n} | 시간 초과 v1 ${agg.v1.to} · v2 ${agg.v2.to} · 일반 ${agg.base.to} | 표 있는 답 v1 ${agg.v1.tb} · v2 ${agg.v2.tb} | v2 장애 대체 ${agg.v2.fb}`, '');
process.stdout.write(lines.join('\n'));
