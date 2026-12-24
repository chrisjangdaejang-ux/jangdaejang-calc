/* v2 매트릭스 기계 채점(사람·ChatGPT 판정 보조) — node tools/ai-live/v2/score.js results/v2-1224.json results/base-1224.json > results/score-1224.md
   턴마다: v2 수치(집예보 도구 근거) 수 · 기준답(도구 없는 같은 모델) 수치 수 · v2 묻기만(수치 0 + 물음표) · v2 '자료 없음' 문구 · 장애 대체·시간 초과.
   표시: ▲ v2 가 수치·근거로 앞섬 · ▼ 확인 필요(v2 묻기만/자료 없음인데 기준답은 구체 답) · = 비슷. 최종 합격 판정은 ChatGPT 독립 채점 */
'use strict';
const fs = require('fs');
const [a, b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const B = Object.fromEntries(b.map(x => [x.id, x]));
const body = s => String(s || '').split('틀린 내용이')[0];
const NUM = /\d[\d,.]*\s*(만\s*원|억|%|점|건|㎡|원|세대|년|대\s*1)/g;
const rows = [], sum = { n: 0, up: 0, down: 0, eq: 0, fb: 0, to: 0, nodata: 0, askOnly: 0 };
for (const s of a) s.turns.forEach((t, i) => {
  const bt = B[s.id] && B[s.id].turns[i]; if (!bt) return;
  const va = body(t.a), ba = body(bt.a), tr = (t.tr || [])[0] || {};
  const vn = (va.match(NUM) || []).length, bn = (ba.match(NUM) || []).length;
  const askOnly = vn === 0 && /[?？]/.test(va.slice(-160)), nod = /(확인하지 못|찾지 못|확인할 수 없|자료가 없|자료에 없)/.test(va);
  const fb = !!tr.v2fb, to = /늦어지고|원활하지/.test(va);
  let mk = '=';
  if (fb || to || ((askOnly || nod) && bn >= 2 && ba.length > va.length * 1.3)) mk = '▼';
  else if ((tr.tools || []).length && vn >= Math.max(2, bn)) mk = '▲';
  sum.n++; sum[mk === '▲' ? 'up' : mk === '▼' ? 'down' : 'eq']++; if (fb) sum.fb++; if (to) sum.to++; if (nod) sum.nodata++; if (askOnly) sum.askOnly++;
  rows.push(`| ${mk} | ${s.id}#${i + 1} | ${String(t.q).slice(0, 40).replace(/\|/g, '/')} | ${(tr.tools || []).join('·')} | ${vn} | ${bn} | ${t.ms || ''} |`);
});
const out = ['# v2 매트릭스 기계 채점 — v2(집예보 도구) vs 일반 AI 기준답(도구 없는 같은 모델)', '',
  `턴 ${sum.n} · ▲ v2 수치 근거 우위 ${sum.up} · = 비슷 ${sum.eq} · ▼ 확인 필요 ${sum.down} | 장애 대체 ${sum.fb} · 시간 초과 ${sum.to} · v2 '자료 없음' 문구 ${sum.nodata} · v2 묻기만 ${sum.askOnly}`, '',
  '| 표시 | 대화#턴 | 질문 | v2 도구 | v2 수치 | 기준 수치 | v2 ms |', '|---|---|---|---|---|---|---|'].concat(rows);
process.stdout.write(out.join('\n') + '\n');
