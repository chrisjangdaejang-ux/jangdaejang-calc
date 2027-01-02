/* 지도 '시세 목록의 모든 아파트 단지' 자동 검증 — 실행: node tools/map-allapt-test.js [pmap 폴더(선택, 예: /tmp/site/data/pmap) [sNN.json 폴더]]
   대표 12/24 22:06 '지도에 아파트 시세가 없는 단지가 왜 이리 많지?' — 지도가 점수 단지(sNN.json)만 그리던 문제.
   assets/map-core.js mergeGu(구 파일 더하기)·gusIn(보이는 구)·bandInfo.last(마지막 거래 = 내 집 시세 lastDeal 과 같은 값)·quietText(거래 없던 기간)·pick model(미래가치 보기)
   와 map/index.html 연결(구 파일 받기·말풍선·카드·검색)을 확인한다. 자료 폴더를 주면 실제 공개 파일로 '청담동삼성1차' 등 전후를 본다. 금액 단위: 만원. */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
global.JDJ_MAPK = require('../assets/map-kinds.js');
const C = require('../assets/map-core.js');
const M = require('../assets/mine-core.js');
const rows = [];
function check(name, got, want) { rows.push({ ok: JSON.stringify(got) === JSON.stringify(want), name, got, want }); }
const months = []; for (let y = 2023, m = 12; months.length < 36; m++) { if (m > 12) { m = 1; y++; } months.push(String(y) + String(m).padStart(2, '0')); }
const z = n => new Array(n).fill(0);
const cnt = idx => { const a = z(36); for (const [i, n] of idx) a[i] = n; return a.map(n => String.fromCharCode(48 + n)).join(''); };

/* 점수 단지(sNN.json 행 모양) 하나 + 구 파일(pmap) */
const mu = ['11680', '청담동', '청담동삼성1차(101동)', '84㎡대', 84.6, 16, z(23).concat([8991, 8991, 8991, 8951, 8951, 8951]).concat(z(7)), cnt([[23, 1], [26, 1]]), '33', null];
const mx = { '11680|청담동|33': [127.0478, 37.5195] };
const s = { st: 'ok', units: [mu], list: C.danjiList([mu], mx, 's00') }; s.byKey = new Map(s.list.map(d => [d.key, d]));
const before = s.list.length;
const j = { g: '11680', d: [
  ['청담동', '청담동삼성1차(101동)', '33', 127.0478, 37.5195, [
    ['84㎡대', 84.6, 16, [0, 0, 0], 1, 26, 1, 8951, [[20260220, 84.57, 229000]]],
    ['59㎡대', 59.4, 5, [0, 0, 0], 0, 21, 1, 10296, [[20250916, 59.4, 185000]]]]],
  ['청담동', '청담2차이-편한세상', '14', 127.0455, 37.5215, [['84㎡대', 84.9, 15, [9300, 9300, 9450], 0, 35, 2, 9450, [[20261120, 84.9, 245000], [20261102, 84.9, 240000]]]]]
] };
const added = C.mergeGu(s, j, 's00', 36);
check('점수 없는 단지 1곳 더함', [added, s.list.length - before], [1, 1]);
const d1 = s.byKey.get('11680|청담동|33|청담동삼성1차(101동)'), d2 = s.byKey.get('11680|청담동|14|청담2차이-편한세상');
check('같은 단지 점수 없는 평형은 평형으로 더함', d1.bands.map(u => u[3]), ['59㎡대', '84㎡대']);
check('점수 단지 행에 마지막 거래 달 칸(lx) 덧붙임', [mu.lx[10], mu.lx[11].length, mu.lx[7][26]], [[8951], 1, '1']);
check('월별 칸 36칸으로 되돌림(앞 0)', [d2.bands[0][6].length, d2.bands[0][6].slice(-3)], [36, [9300, 9300, 9450]]);
check('새 단지 점수 평형 없음 표시 x', [!!d2.x, !!d1.x], [true, false]);
check('두 번 더해도 그대로', [C.mergeGu(s, j, 's00', 36), d1.bands.length], [0, 2]);

/* 시세: 최근 3개월 값 → 내 집 시세 bandSummary 와 같은 값 */
const b2 = C.bandInfo(d2.bands[0], months);
check('새 단지 최근 시세 = 내 집 시세 계산', [b2.price, b2.at], [M.bandSummary(d2.bands[0], months).price, months[35]]);
check('새 단지 시세 말풍선', C.mainText('price', b2), C.eokShort(M.bandSummary(d2.bands[0], months).price));
/* 최근 거래 없음 오표시 → 마지막 거래(날짜) 참고 */
const b1 = C.bandInfo(mu, months);
check('청담동삼성1차 84㎡대: 최근 3개월 시세 없음', b1.price, 0);
const fullRow = mu.slice(0, 10).concat([[8991, 8951], [[20260220, 84.57, 14, 229000, 0, 0], [20240310, 84.57, 3, 205000, 0, 0]]]);   // 내 집 시세가 읽는 price/{구}.json 행
check('마지막 거래 = 내 집 시세 lastDeal(price/{구}.json 전체 행) 달·금액', [b1.last.at, b1.last.price], ['202602', M.lastDeal(fullRow, months).price]);
check('마지막 거래 실제 계약일·전용(그 달 가장 늦은 계약 — 기간은 달이 아니라 실제 날짜)', [b1.last.d, b1.last.area], [20260220, 84.57]);
check('말풍선 날짜 = 실제 계약일 YY.MM.DD', C.lastAt(b1.last), '26.02.20');
check('개별 거래가 없으면 예전처럼 달', C.lastAt(C.lastReal([], { at: '202602', price: 1 })), '26.2월');
check('그 달 여러 건이면 가장 늦은 계약 금액', C.lastReal(Object.assign([], { 11: [[20260203, 84, 0, 200000], [20260225, 84, 0, 210000]] }), { at: '202602', price: 205000 }), { at: '202602', price: 210000, d: 20260225, area: 84, to: '' });
check('마지막 거래 금액 22.9억(실거래 229,000만)', b1.last.price, 229000);
check('말풍선 금액·날짜', [C.oldText(b1), C.ymShort(b1.last.at)], ['22.9억', '26.2월']);
check('거래 없던 기간 사실대로', C.quietText(b1, months), '최근 9개월 거래 없음');
check('1년 넘으면 년', C.quietText({ price: 0, last: { at: '202410', price: 1 } }, months), '최근 2년 넘게 거래 없음');
check('최근 시세 있으면 빈칸', [C.quietText(b2, months), C.oldText(b2)], ['', '']);
check('대표 평형: 최근 시세 있는 평형 먼저', C.pick(d1, months).band, '84㎡대');
/* 미래가치 보기: 점수 평형만 */
check('미래가치 보기 model: 더한 평형 빼고', C.pick(d1, months, { model: true, size: 's' }), null);
check('미래가치 보기 model: 점수 평형은 그대로', C.pick(d1, months, { model: true }).band, '84㎡대');

/* 기간 공통 규칙(engine #559 1년 칸) */
{ const PR = { to: '20261224', f3: '20260925', f12: '20251225' }, pp = q => { const r = C.periodPick(q, PR); return r && [r.m, r.n, r.med, r.from, r.few]; };
  check('3개월 5건 → 3개월', pp([5, 20, 3000, 90000, 2900, 88000]), [3, 5, 90000, '20260925', false]);
  check('3개월 2건 + 1년 칸 → 최근 1년', pp([2, 9, 3000, 90000, 2900, 88000]), [12, 9, 88000, '20251225', false]);
  check('3개월 0건(순천 성진 꼴) + 1년 칸 → 최근 1년(거래 적음)', pp([0, 3, null, null, 290, 5100]), [12, 3, 5100, '20251225', true]);
  check('1년 칸 없는 예전 파일 → 3개월 값 + 거래 적음', pp([2, 9, 3000, 90000]), [3, 2, 90000, '20260925', true]);
  check('둘 다 없으면 null', pp([0, 0, null, null, null, null]), null); }
/* 보이는 구 */
const ix = { '11680': [127.01, 37.46, 127.12, 37.54, 900], '26350': [129.1, 35.15, 129.2, 35.2, 500] };
check('화면과 겹치는 구만', C.gusIn(ix, { w: 127.04, s: 37.51, e: 127.06, n: 37.53 }, 0.1), ['11680']);
check('색인 없으면 빈 목록', C.gusIn(null, { w: 0, s: 0, e: 1, n: 1 }), []);

/* 화면 연결 */
const html = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
const has = (n, re) => check(n, re.test(html), true);
has('동·단지 단계에서 보이는 구 파일 받기(아파트를 보여 줄 때만 — 빌라·오피스텔·단독·상가·토지만 볼 땐 안 받음, 핀 속도 12/26)', /guWait = S\.mode === 'fv' \|\| !showA \? 0 : guView\(bb\)/);
has('pmap 색인·구 파일 주소', /'pmap\/index\.json'/);
has('구 파일 한 번만 받기(guFile 캐시)', /GUP\[g\] \|\| \(GUP\[g\] = J\(DATA \+ 'pmap\/'/);
has('종류 파일 한 번만 받기(kFile 캐시)', /KXP\[k \+ g\] \|\| \(KXP\[k \+ g\] = J\(DATA \+ 'pmap\/' \+ k/);
has('시·도 자료가 늦게 와도 구 파일 적용', /for \(const g in GU\) guApply\(g\)/);
has('말풍선: 마지막 거래 금액 + 날짜', /small class="ago"/);
has('카드: 거래 없던 기간 + 마지막 거래 참고(실제 계약일) + 자료 마지막 계약일', /참고: 마지막 거래 \$\{esc\(b\.last\.d \? ymdK\(b\.last\.d\) \+ ' 계약'[\s\S]{0,400}실거래 자료 \$\{esc\(b\.last\.to \? ymdK\(b\.last\.to\) \+ ' 계약분'/);
has('미래가치 보기는 점수 단지만', /S\.mode === 'fv' && d\.x\) continue/);
has('검색: 시세 목록 단지도 지도로', /data-g="\$\{esc\(d\.code\)\}"/);
has('바로 가기(강조): 구 파일 좌표', /guNeed/);
check('지도가 공개 pmap/{구}.json 모양({v, g, d})을 받아들임(units 검사로 모두 버리던 것 — 12/25 운영)', /Array\.isArray\(j\.d\) \? \{ st: 'ok', j\b/.test(html) && !/guFile\(g\)\.then\(j => \{ GU\[g\] = j && Array\.isArray\(j\.units\)/.test(html), true);
check('동 요약은 단지 묶음에 넣지 않고 단지보다 뒤에 자리(+N 으로 단지를 덮지 않게)', /const bz = kitems\.filter\(x => x\.d\.zone( \|\| x\.d\.est)?\);/.test(html) && /p: \(sel \? 1e7 : 0\) \+ (\(at \? 0 : 1e3\) \+ )?\(x\.d\.n \|\| 0\) \/ 1e6/.test(html), true);
check('화면 문구에 실시간 없음', /실시간/.test(html.slice(html.indexOf('시세 목록의 모든 아파트 단지'), html.indexOf('function viewIds'))), false);

/* 실제 공개 파일(선택) */
const SITE = require('./verdict.js').real(['pmap/index.json', 'pmap/11680.json', 's00.json', 's00_xy.json'], null, process.argv[2] ? process.argv[3] || '.' : ''), dir = process.argv[2] || path.join(SITE, 'pmap');
if (dir && fs.existsSync(path.join(dir, 'index.json'))) {
  const I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const n = Object.values(I.g).reduce((a, b) => a + b[4], 0);
  if (Object.keys(I.g).length > 200) check(`실제 자료: 전국 구 ${Object.keys(I.g).length}개 · 단지 ${n.toLocaleString()}곳(3만 곳 넘음)`, n > 30000, true);
  const g = JSON.parse(fs.readFileSync(path.join(dir, '11680.json'), 'utf8'));
  const sdir = process.argv[2] ? process.argv[3] : SITE;
  if (sdir && fs.existsSync(path.join(sdir, 's00.json'))) {
    const su = JSON.parse(fs.readFileSync(path.join(sdir, 's00.json'), 'utf8')).units, sx = JSON.parse(fs.readFileSync(path.join(sdir, 's00_xy.json'), 'utf8')).xy;
    const S0 = { st: 'ok', units: su, list: C.danjiList(su, sx, 's00') }; S0.byKey = new Map(S0.list.map(d => [d.key, d]));
    const inGu = l => l.filter(d => d.code === '11680' && (d.dong === '청담동' || d.dong === '삼성동')).length;
    const b0 = inGu(S0.list);
    C.mergeGu(S0, g, 's00', 36);
    const a0 = inGu(S0.list);
    check(`실제 자료: 청담동·삼성동 지도 단지 ${b0}곳 → ${a0}곳(3배 넘게)`, a0 > b0 * 3, true);
    /* 기대값은 같은 날 공개 파일에서 다시 셈(예전에는 22.9억으로 박아 두어 새 거래가 나오면 틀림) */
    const d = S0.byKey.get('11680|청담동|33|청담동삼성1차(101동)'), du = d && d.bands.find(u => u[3] === '84㎡대'), bb = du && C.bandInfo(du, months);
    check('실제 자료: 청담동삼성1차 84㎡대 시세나 마지막 거래가 있음', !!(bb && (bb.price > 0 || (bb.last && bb.last.price > 0))), true);
    for (const nm of ['청담2차이-편한세상', '우성아파트', '한신오페라하우스', '푸른솔아파트1동', '삼성동한솔아파트'])
      check(`실제 자료: '${nm}' 지도에 있음`, S0.list.some(x => x.code === '11680' && x.apt === nm), true);
  }
}

const bad = rows.filter(r => !r.ok);
for (const r of rows) console.log((r.ok ? '통과 ' : '실패 ') + r.name + (r.ok ? '' : ` — 받은 값 ${JSON.stringify(r.got)}, 기대 ${JSON.stringify(r.want)}`));
console.log(`\n${rows.length - bad.length}/${rows.length} 통과`);
process.exit(bad.length ? 1 : 0);
