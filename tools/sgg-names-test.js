/* 전국 시·군·구 256곳을 이름으로 물으면 모두 그곳으로 알아듣는지(대표 1/2: 옹진군·영양군이 이름표에 없어 시·도 전체로 답하던 것). node tools/sgg-names-test.js
   JDJ_INDEX=<공개 data/index.json> 을 주면 실제 공개 이름표에 256곳이 모두 있는지도 봄 */
const fs = require('fs'), path = require('path'), F = JSON.parse(fs.readFileSync(path.join(__dirname, 'sgg-256.json'), 'utf8'));
const RK = require('../assets/asst-rank.js'), DT = require('../assets/asst-data-tools.js'), GC = require('../assets/guide-core.js'), AC = require('../assets/ask-core.js'), RC = require('../assets/rank-core.js');
let ok = 0, bad = 0; const eq = (n, g, w) => { if (JSON.stringify(g) === JSON.stringify(w)) ok++; else { bad++; console.log('실패', n, JSON.stringify(g).slice(0, 400), '≠', JSON.stringify(w).slice(0, 200)); } };
const Z = Array(36).fill(0), P = Z.map(() => 1000), C = Z.map(() => 9), mk = drop => ({ months: Z.map((_, i) => String(202401 + Math.floor(i / 12) * 100 + i % 12)), sido: F.sido.map(([id, name, short]) => ({ id, name, short })),
  sgg: Object.fromEntries(Object.entries(F.sgg).filter(([c]) => !drop.includes(c)).map(([c, [sido, name]]) => [c, /^(28720|47760)$/.test(c) ? { sido, name, s: Z, c: Z, ca: Z, cd: Z, nd: 1 } : { sido, name, s: P, c: C, ca: C, cd: Z }])) });
const IX = mk([]), codes = Object.keys(F.sgg), sh = s => F.sido.find(x => x[1] === s)[2], E = { G: GC, sggList: codes.map(code => ({ code, name: F.sgg[code][1], sido: F.sgg[code][0], short: sh(F.sgg[code][0]) })), sidoList: IX.sido };
eq('공식 목록 256곳 · 시·도 16곳', [codes.length, F.sido.length], [256, 16]);
const ask = { '순위': t => { const r = RK.regionOf(t, IX.sgg, IX.sido) || RK.regionOf(t, IX); return r && r.kind === 'sgg' ? r.codes.join() : r; }, '자료 도구': t => (DT.regionOf({ region: t }, E, IX) || {}).code, '길잡이': t => ((GC.extract(t + ' 아파트 시세', { sgg: E.sggList, sido: E.sidoList }) || {}).region || {}).code, '질문': t => { const r = AC.regionOf(t + ' 아파트 시세', IX) || {}; return r.g || r.code; } };
for (const [n, f] of Object.entries(ask)) eq(n + ': 256곳 모두 그곳으로', codes.filter(c => { const [sd, nm] = F.sgg[c]; return !(n === '순위' && /^세종/.test(nm)) && f(sh(sd) + ' ' + nm) !== c; }).map(c => F.sgg[c][1]), []);      // 세종은 시·도와 시·군·구가 같은 곳
const a = RC.price(mk(['28720', '47760']), 'all', 3, 'up'), b = RC.price(IX, 'all', 3, 'up'); eq('시세가 없는 두 곳은 순위에 끼지 않고 뺀 곳으로 셈', [b.rows.length === a.rows.length, b.rows.some(r => /^(28720|47760)$/.test(r.code)), b.skip - a.skip], [true, false, 2]);
if (process.env.JDJ_INDEX) { const I = JSON.parse(fs.readFileSync(process.env.JDJ_INDEX, 'utf8')); eq('공개 이름표에 빠진 곳 없음', codes.filter(c => !I.sgg[c]).map(c => F.sgg[c][1]), []); } else console.log('[공개 이름표] 주지 않아 보지 않음(JDJ_INDEX)');
console.log(`${ok}/${ok + bad} 통과`); process.exit(bad ? 1 : 0);
