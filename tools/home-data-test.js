/* 홈이 읽는 자료의 문(assets/home-data.js) — 실행: node tools/home-data-test.js
   ① 바른 자료는 그대로 통과 ② 문서의 모든 항목을 하나씩 온갖 틀린 값으로 바꿔도 그 값이 화면 쪽으로 나가지 않음(버리거나, 그 줄·칸만 빠짐 — 건수는 절대 달라지지 않음)
   ③ 서로 맞지 않는 건수·날짜·금액 ④ 홈 화면이 이 문을 거치지 않고 자료를 받는 곳이 없음. 반례를 하나씩 더하는 대신 항목 전체를 기계로 훑음 */
'use strict';
const fs = require('fs'), path = require('path'), H = require('../assets/home-data.js'), T = '2027-01-02', F = require('./fixtures/home-data-sample.js')(T);
let pass = 0, fail = 0; const check = (t, ok, x) => { ok ? pass++ : (fail++, fail < 40 && console.log('  실패: ' + t + (x === undefined ? '' : ' ' + JSON.stringify(x)))); }, cp = x => JSON.parse(JSON.stringify(x));
const DOC = { today: 'today/index.json', quiz: 'today/quiz.json', market: 'brief/market.json', briefIndex: 'brief/index.json', qa: 'brief/qa.json', brief: 'brief/11710.json', weekly: 'weekly/latest.json', stats: 'site-stats.json', temp: 'temp/index.json' };
const read = (k, j, td) => H.read(k, j, td || T, k === 'brief' ? '11710' : undefined);
check('모든 자료 종류를 시험함', H.KINDS.slice().sort().join() === Object.keys(DOC).sort().join(), H.KINDS);
const leaves = (x, p, o) => { if (x && typeof x === 'object') for (const k in x) leaves(x[k], p.concat(k), o); else o.push([p, x]); return o; }, nodes = (x, p, o) => { o.push([p, x]); if (x && typeof x === 'object') for (const k in x) nodes(x[k], p.concat(k), o); return o; };
const BAD = v => v === null ? [5, 'bad', [], {}] : Array.isArray(v) ? [null, undefined, {}, 'bad', 5, true] : typeof v === 'object' ? [null, undefined, [], 'bad', 5, true] : typeof v === 'string' ? [null, undefined, 5, true, false, [], {}, [v], NaN] : typeof v === 'boolean' ? [null, undefined, 'bad', [], {}, 5] : [null, undefined, '', 'bad', String(v), true, false, [], {}, [v], NaN, Infinity, -Infinity, -Math.abs(v) - 1e9, 1e300, 0.1 + 1e9];
let muts = 0;
for (const k in DOC) {
  const d = F.docs[DOC[k]], good = read(k, cp(d)); check(k + ': 바른 자료 통과', !!good); if (!good) continue; const G = JSON.stringify(good), N = /^(n|nhi|ndrop|nhix|nsus|gn|ntr|total|date|at|g|l)$/;
  check(k + ': 값을 고치지 않음', leaves(good, [], []).every(([p, v]) => JSON.stringify(d).includes(JSON.stringify(v))));
  for (const x of [null, undefined, '', 'bad', 5, true, [], {}, [d]]) check(k + ': 통째로 틀린 자료', read(k, x) === null, x);
  for (const [p, v] of nodes(d, [], []).slice(1)) for (const b of BAD(v)) {
    const c = cp(d); let o = c; for (const q of p.slice(0, -1)) o = o[q]; const last = p[p.length - 1]; if (b === undefined) { if (Array.isArray(o)) o.splice(+last, 1); else delete o[last]; } else o[last] = b; muts++; const r = read(k, c); if (r === null) { pass++; continue; }
    /* 통과했다면: 나온 값은 모두 원래 바른 자료에 있던 값뿐이고, 건수·날짜·지역은 하나도 달라지지 않음 */
    const L = leaves(r, [], []), A = leaves(good, [], []), set = new Set(A.map(([q, w]) => q[q.length - 1] + '=' + JSON.stringify(w))), sneaked = L.filter(([q, w]) => typeof w === 'number' && !isFinite(w) || !set.has(q[q.length - 1] + '=' + JSON.stringify(w)));
    const at = (x, q) => q.reduce((y, z) => y == null ? undefined : y[z], x), moved = A.filter(([q]) => N.test(q[q.length - 1]) && !q.some(z => /^\d+$/.test(z))).filter(([q, w]) => { const z = at(r, q); return z !== undefined && z !== w && !(q[q.length - 1] === 'l' && z === null); });   // 단계 null 은 '아직 없음'이라는 바른 값
    if (k === 'temp' && last === 'l' && b === null) { pass++; continue; }
    check(`${k} ${p.join('.')} ← ${b === undefined ? '빠짐' : typeof b === 'number' ? b : JSON.stringify(b)}`, !sneaked.length && !moved.length, [sneaked.slice(0, 2), moved.slice(0, 2)]);
  }
}
/* 서로 맞지 않는 값(ChatGPT #1078 반례와 그 이웃 전부): 건수를 0~3 으로 모두 짝지어 봄 */
const tod = (c, d) => read('today', Object.assign(cp(F.docs['today/index.json']), { by: { all: Object.assign(F.block(true), c) } }, d || {})), zer = c => read('today', Object.assign(cp(F.docs['today/index.json']), { by: { all: Object.assign(F.zero(true), c) } }));
let pairs = 0; for (let n = 0; n < 4; n++) for (let nhi = 0; nhi < 4; nhi++) for (let ndrop = 0; ndrop < 4; ndrop++) for (let gn = 0; gn < 4; gn++) for (const rows of [0, 1, 3]) {
  const z = F.row(3), c = { n, nhi, nhix: 0, ndrop, nsus: 0, gn, hi: nhi ? F.block().hi : [], drop: ndrop ? F.block().drop : [], new: [z, z, z].slice(0, rows) }, can = nhi <= n && ndrop <= n && gn <= n && (n > 0) === (gn > 0) && rows <= n && (n > 0) === (rows > 0); pairs++; check('건수 짝 ' + JSON.stringify([n, nhi, ndrop, gn, rows]), (tod(c) !== null) === can); }
check('0건인데 신고가·하락·새 거래·줄이 있으면 버림', [{ nhi: 1 }, { ndrop: 1 }, { new: [F.row(1)] }, { hi: F.block().hi }, { drop: F.block().drop }, { gn: 1 }].every(c => zer(c) === null) && zer({}).by.all.n === 0);
const top = o => { const r = tod({ hi: [Object.assign(cp(F.block().hi[0]), o)] }); return r && r.by.all.hi.length; };
check('틀린 신고가 줄은 빠짐', [{ up: 'no' }, { up: null, pm: null }, { up: 50 }, { up: -10 }, { g: 'XX' }, { g: '99999' }, { g: 11710 }, { p: [110000] }, { p: Infinity }, { p: 1e9 }, { p: 110000.5 }, { pm: 120000 }, { a: '' }, { a: 'undefined' }, { dt: 20270199 }, { dt: 20270103 }, { dt: 20270231 }, { ar: 0 }].every(o => top(o) === 0) && top({}) === 1);
check('틀린 줄 뒤의 바른 줄은 남음', tod({ nhi: 2, hi: [null].concat(F.block().hi) }).by.all.hi.length === 1);
for (const k of ['today', 'market', 'qa', 'quiz', 'briefIndex', 'brief']) check(k + ': 날짜가 없거나 미래이거나 없는 날이면 버림', [undefined, '', '2027-01-03', '2027-02-30', '20270102', 20270102].every(x => read(k, Object.assign(cp(F.docs[DOC[k]]), { date: x })) === null));
for (const k of ['today', 'market', 'qa']) check(k + ': 만든 시각이 날짜와 다르면 버림', [undefined, 'x', T, '2027-01-01T05:00+09:00', T + 'T25:00+09:00', T + 'T05:00Z'].every(x => read(k, Object.assign(cp(F.docs[DOC[k]]), { at: x })) === null));
check('이어 쓴 예전 묶음(stale)·수집 실패 날은 오늘 숫자로 안 넘김', [{ status: 'degraded' }, { kr: Object.assign(F.block(), { stale: true }) }].every(o => read('market', Object.assign(cp(F.docs['brief/market.json']), o)).kr === null));
check('다른 지역 파일은 버림', H.read('brief', F.docs['brief/11710.json'], T, '11680') === null && H.read('brief', F.docs['brief/11710.json'], T) === null); check('모르는 종류·오늘 날짜를 모르면 버림', H.read('zz', {}, T) === null && H.read('today', F.docs['today/index.json'], '') === null);
/* 홈 화면이 자료를 받는 길은 이 문 하나 */
const s = fs.readFileSync(path.join(__dirname, '../assets/home2.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), kinds = [...s.matchAll(/HD\('(\w+)'/g)].map(m => m[1]);
check('home2.js 가 직접 받거나 푸는 곳 0', !/\bfetch\(|\.json\(\)|XMLHttpRequest/.test(s), s.match(/.{40}(\bfetch\(|\.json\(\)).{20}/)); check('아는 종류만, 모두 씀', kinds.length >= 9 && kinds.every(k => H.KINDS.includes(k)) && H.KINDS.every(k => kinds.includes(k)), kinds);
const ix = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'); check('첫 화면이 home2.js 보다 먼저 실음', ix.indexOf('assets/home-data.js') > 0 && ix.indexOf('assets/home-data.js') < ix.indexOf('assets/home2.js'));
console.log(`home-data: ${pass} 통과 · ${fail} 실패 — 항목 하나씩 틀린 값 ${muts}가지, 건수 짝 ${pairs}가지`); process.exit(fail ? 1 : 0);
