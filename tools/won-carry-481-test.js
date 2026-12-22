/* calc #481 (제미나이 T-1 B02): 금액 표기 자리올림 — 만 원(또는 100만 원) 반올림이 '10,000만'이 되면 억으로 올려야 함.
   ① 토지 화면 L.won 실제 함수 ② 고친 화면 함수들 본문을 그대로 꺼내 실행 ③ 운영 코드 전체에 '억 몫(내림) + 나머지 따로 반올림' 모양이 다시 생기지 않았는지 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0; const check = (name, ok, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' → ' + JSON.stringify(got))); if (!ok) fails++; };

const L = require(path.join(ROOT, 'assets/land-core.js'));
[[199999999, '2억 원'], [99999999, '1억 원'], [99995000, '1억 원'], [99994999, '9,999만 원'], [150000000, '1억 5,000만 원'], [1e8, '1억 원'],
 [99999999999999, '1,000,000억 원'], [123456789012, '1,234억 5,679만 원'], [50000000, '5,000만 원'], [9999, '9,999원'], [0, '0원']]
  .forEach(([v, w]) => check('토지 L.won(' + v + ') = ' + w, L.won(v) === w, L.won(v)));

/* 한 줄 화살표 함수 본문 꺼내 실행 */
const grab = (file, re) => { const m = re.exec(fs.readFileSync(path.join(ROOT, file), 'utf8')); if (!m) throw new Error('못 찾음 ' + file); return eval('(' + m[1] + ')'); };
const refi = grab('loan/refi/index.html', /const won = (v => \{ v = Math\.round\(v\);[^\n]*?return s \+ v\.toLocaleString\(\) \+ '원'; \});/);
check('대환 계산기 199,999,999원', refi(199999999) === '2억 원', refi(199999999));
check('대환 계산기 99,999,999원', refi(99999999) === '1억 원', refi(99999999));
check('대환 계산기 -150,000,000원', refi(-150000000) === '−1억 5,000만 원', refi(-150000000));
const ctx = grab('assets/asst-ctx.js', /const eok = (v => \{ v = Math\.round\(\+v \|\| 0\);[^\n]*?\});/);
check('비서 문맥 19,990만 → 2억', ctx(19990) === '2억', ctx(19990));
check('비서 문맥 15,000만 → 1억 5,000만', ctx(15000) === '1억 5,000만', ctx(15000));
const rf = grab('assets/asst-refi.js', /const won = (v => \{ v = Math\.round\(v\);[^\n]*?\});/);
check('비서 대환 99,999,999원 → 1억 원', rf(99999999) === '1억 원', rf(99999999));
check('비서 대환 50,000,000원', rf(50000000) === '5,000만 원', rf(50000000));
const C = require(path.join(ROOT, 'assets/comm-core.js'));
check('상가 eokWon 99,999,999원 → 1억 원', C.eokWon(99999999) === '1억 원', C.eokWon(99999999));
check('상가 eokWon 143,800,000,000원', C.eokWon(143800000000) === '1,438억 원', C.eokWon(143800000000));

/* ③ 운영 코드 감시: Math.round((x % 1e8) / 1e4) · Math.round((x % 10000) / 100) 처럼 억 몫과 나머지를 따로 반올림하는 모양 */
const BAD = /Math\.round\(\(?\s*[A-Za-z_.]+\s*%\s*(1e8|100000000|1e4|10000)\s*\)?\s*\/\s*(1e4|10000|1e3|1000|100)\)/;
const hits = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name);
  if (f.isDirectory()) { if (!/^(\.git|node_modules|tools|data|samples|docs)$/.test(f.name)) walk(p); continue; }
  if (!/\.(js|html)$/.test(f.name)) continue;
  fs.readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (BAD.test(l)) hits.push(path.relative(ROOT, p) + ':' + (i + 1)); }); } })(ROOT);
check('운영 코드에 억·만 따로 반올림하는 모양 없음', !hits.length, hits);

console.log(fails ? `실패 ${fails}` : '모두 통과'); process.exit(fails ? 1 : 0);
