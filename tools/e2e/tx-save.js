/* 화면 시험용 원자료 저장본 만들기(사람이 직접 실행) — node tools/e2e/tx-save.js <내려받아 둔 사본 폴더(tx/… 가 든 곳)>
   시험이 운영 서버를 부르지 않게(e2e/no-prod.js) 강남구를 보는 지도가 함께 읽는 시·군·구의 땅 거래 2년치와 색인만 둠.
   국토부 공개 자료 그대로이고 지번 칸만 비움(시험에 쓰지 않음). 운영 서버는 부르지 않음 */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), SRC = process.argv[2], OUT = path.join(__dirname, 'tx');
if (!SRC) { console.error('사본 폴더를 적어 주세요'); process.exit(1); }
const G = ['11110', '11140', '11170', '11200', '11215', '11230', '11260', '11290', '11305', '11320', '11350', '11380', '11410', '11440', '11470', '11500', '11530', '11545', '11560', '11590', '11620', '11650', '11680', '11710', '11740', '41131', '41133', '41135', '41290', '41310', '41450'];
const YEARS = { land: 2 }, MORE = { 'land/11680': ['2024'] }; let n = 0, lost = [];
fs.rmSync(path.join(OUT, 'tx'), { recursive: true, force: true });
for (const k of ['land', 'comm', 'bldg', 'indu']) for (const g of G) {
  const f = path.join(SRC, 'tx', k, g + '.json'); if (!fs.existsSync(f)) { lost.push(k + '/' + g); continue; }
  const ix = JSON.parse(fs.readFileSync(f, 'utf8')), ys = Object.keys(ix.y || {}).filter(y => ix.y[y] > 0).sort().slice(-YEARS[k] || 1e9).concat(MORE[k + '/' + g] || []); delete ix.yd; delete ix.raw;
  fs.mkdirSync(path.join(OUT, 'tx', k, g), { recursive: true }); fs.writeFileSync(path.join(OUT, 'tx', k, g + '.json'), JSON.stringify(ix)); n++;
  for (const y of ys) { const p = path.join(SRC, 'tx', k, g, y + '.json.gz'); if (!fs.existsSync(p)) { lost.push([k, g, y].join('/')); continue; }
    const b = fs.readFileSync(p), j = JSON.parse(b[0] === 31 && b[1] === 139 ? zlib.gunzipSync(b) : b); j.r.forEach(r => { r[2] = ''; }); fs.writeFileSync(path.join(OUT, 'tx', k, g, y + '.json.gz'), zlib.gzipSync(JSON.stringify(j), { level: 9 })); n++; }
  if (!fs.readdirSync(path.join(OUT, 'tx', k, g)).length) fs.rmdirSync(path.join(OUT, 'tx', k, g));
}
console.log(`저장 ${n}개` + (lost.length ? ` · 사본에 없음 ${lost.join(' ')}` : ''));
