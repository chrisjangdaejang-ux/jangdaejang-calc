/* 지도(map/) 단지 카드(아래에서 올라오는 창) 자동 확인 — 실행: node tools/map-sheet-test.js </dev/null
   대표 지시(2026-12-05): 휴대폰에서 단지 카드 창이 너무 작아 보기 불편 → 3단계(중간 60% · 펼침 전체 · 작게) + 뒤로 가기 = 카드 닫기, PC는 옆 패널 전체 높이.
   ① 코드 확인: 단계 CSS·끌기·스크롤 펼침·뒤로 가기 기록 칸·소식 띠 숨김·실거래 표(price-sheet.js 판 번호 = sw.js 미리 저장 판)
   ② 화면 확인(Playwright): 시험용 작은 자료(tools/fixtures/map-sheet — 공개 자료 일부를 잘라 둔 것)로 390×844 · 360×740 · 1280×800 에서
      단지 누르기 → 중간 높이 · 손잡이 끌어 펼침 · 아래로 끌어 중간/작게 · 손잡이 누르기 · 카드 안 스크롤로 펼침 · '지도 보기' · 뒤로 가기 · 닫기 · PC 옆 패널.
   playwright 가 없으면 ②는 건너뜀(0으로 끝남). MAP_SHEET_SHOTS=폴더 를 주면 단계별 캡처를 남김. */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures', 'map-sheet');
let pass = 0, fail = 0; const LATER = [];   // LATER: 기다려야 하는 코드 확인(끝나기 전에 통과로 세지 않음)
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got)); } }
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const map = read('map/index.html'), sw = read('sw.js');
const vOf = (s, f) => { const m = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\?v=(\\d+)').exec(s); return m ? m[1] : null; };

/* ---------- ① 코드 ---------- */
check('3단계 CSS(중간·펼침·작게)', /\.sheet\.st-peek>:not\(\.shead\)/.test(map) && /\.sheet\.st-full \.mapv/.test(map) && /body\.sheet-big \.jbk/.test(map));
check('단계 바꾸기 함수 · 중간 = 화면 60%', /function setSheet\(st, anim(, fit)?\)/.test(map) && /setSheet\(SH\.want \|\| SH\.st, false, true\)/.test(map) && /innerHeight \* 0\.6/.test(map));
check('손잡이 끌기(pointer) · 누르기 · 키보드', /addEventListener\('pointerdown'/.test(map) && /tapNext/.test(map) && /e\.detail === 0/.test(map));
check('중간 단계에서 카드 안 스크롤하면 펼침', /SH\.st === 'mid' && !DRAG && el\.scrollTop > 6/.test(map));
check('뒤로 가기 = 카드 닫기(기록 한 칸)', (/history\.pushState\(stkState\(\)/.test(map) && /stkPush\('card'\)/.test(map)) && /addEventListener\('popstate'/.test(map) && /closeSheet\(true\)/.test(map));
check('결과로 돌아가기는 카드 기록 칸까지 건너뜀', /history\.go\(-n\)/.test(map));
check("카드 열리면 '집예보 소식' 띠 숨김", /body\.has-sheet \.mtop \.jas-top\{display:none!important\}/.test(map));
check('PC 옆 패널: 맨 위부터 전체 높이 · 검색 칸은 비킴', /body\.jm-full\.has-sheet \.sheet\{top:0\}/.test(map) && /body\.has-sheet \.mtop\{left:400px\}/.test(map));
check('[시세·전망 보기][비교에 담기] 아래 고정', /\.sheet \.acts\{[^}]*position:sticky/.test(map));
const ps = vOf(map, 'assets/price-sheet.js');
check('실거래 표: price-sheet.js 판 = sw.js 미리 저장 판 = 다른 화면', !!ps && ps === vOf(sw, './assets/price-sheet.js') && ps === vOf(read('loan/index.html'), 'assets/price-sheet.js'), [ps, vOf(sw, './assets/price-sheet.js')]);
check('price-sheet.js 는 mine-core.js 뒤', map.indexOf('mine-core.js') < map.indexOf('price-sheet.js'));
check('카드 순서: 최근 시세 → 최근 실거래 → 학군·생활·시설(대표 12/6 화면 배열 원칙) · 점수 없으면 미래가치 줄 없음', map.indexOf('<dt>최근 시세</dt>') < map.indexOf('id="trV"') && map.indexOf('id="trV"') < map.indexOf('id="lfrK"') && !map.includes('이 평형은 미래가치 점수 자료가 없어요'));
/* 대표 12/25 19:44 '매매 전세등 시세그래프 왜 없어졌지?' — 단지 카드 최근 실거래 위에 시세 그래프(시세 한눈에와 같은 그리기·같은 자료) */
check('카드 시세 그래프: 최근 실거래 위 · cardTrades 가 그래프를 부름', /<div class="mc" id="mcV">[\s\S]{0,200}<h3 class="sec">최근 실거래/.test(map) && /cardChart\(d, b, u, g\);/.test(map));
check('그래프: 매매·전세·월세 탭 + 6개월·1년·3년·5년·전체 기간', /\[\['s', '매매'\], \['j', '전세'\], \['w', '월세'\]\]/.test(map) && /\[\[6, '6개월'\], \[12, '1년'\], \[36, '3년'\], \[60, '5년'\], \[0, '전체'\]\]/.test(map));
check('그래프: price-sheet 그리기 함수 재사용(mount·tipFn·eok) · 거래 없는 달은 옅은 점선으로 잇고 긴 공백은 글로(대표 1/1)', (map.match(/noFill: true, gapK: /g) || []).length === 4 && !/maxGap: 1/.test(map) && /P\.tipFn\(\{ months, rows, noFill: true/.test(map));
check('그래프: 매매·전세 = 전체 기간 시세(price/h loadHist·histOf) — 최근 거래 없어도 과거 거래로 · 월세 = 전월세 자료 월별', /P\.loadHist\(g\)\.then\(h => \{ hist = h \? P\.histOf\(g, h, u\)/.test(map) && /R0\(\)\.series\(r\.u, meta\)/.test(map));
check('그래프 탭 = 지도 매매·전세·월세 고른 것으로 시작 · 아래 실거래 표 탭과 서로 맞춤', /MC\.dl = S\.dl === 'j' \|\| S\.dl === 'w' \? S\.dl : 's'/.test(map) && /data-jps-kind="\$\{KD\[MC\.dl\]\}"/.test(map) && /DK\[t\.dataset\.jpsKind\]/.test(map));
check('price-sheet 공용 함수 내보냄(mount·tipFn·eok·loadHist·histOf)', ['mount', 'tipFn', 'eok', 'loadHist', 'histOf'].every(k => new RegExp('const API = \\{[^}]*\\b' + k + '\\b').test(read('assets/price-sheet.js'))));
check('그래프 값 표기: 최근 3개월 가운데값 명시 · 실제 계약이 있는 달만 값 · 실제 마지막 계약일', /최근 3개월 가운데값/.test(map) && (map.match(/lines: \[\{ a: real, c, w: 2\.5(?:, unk)? \}\]/g) || []).length === 3 && /옅은 점선 = 값과 값을 이은 선/.test(map) && !/점선[^<]{0,12}계약이 없던/.test(map) && /실제 마지막 매매 계약/.test(map) && /P\.cntMap\(u, IX\.months\)/.test(map));
check('카드 그래프: 실제 계약 수를 아는 달이 전부일 때만 그 달 실제 계약이라고 말함 — 전세·월세·옛 매매는 이어질 수 있다고 밝힘(#1019)', /prev: known === months\.length/.test(map) && /\$\{known === months\.length \? '<span class="mc-lg"><i class="s"><\/i>진한 점/.test(map) && /계약이 없는 달에도 앞선 계약으로 이어질 수 있어요/.test(map) && /const known = cnt \? /.test(map));
{ const src = /function kindSeries\(list, deal, kind, end\)\{[\s\S]*?\n\}/.exec(map)[0], MC0 = require('../assets/mine-core.js'), KSR = new Function('M', src + '; return kindSeries;')(MC0);
  const mk = d => ({ d, amt: 50000, dep: 30000, rent: 100, area: 30, land: 60 }), L = [mk('20250110'), mk('20240810')], last6 = x => x.real.slice(-6).some(v => v > 0);
  const bad = []; for (const k of ['o', 'v', 'd']) for (const dl of ['s', 'j', 'w']) { const a = KSR(L, dl, k, '202612'), b = KSR(L.concat(mk('20261205')), dl, k, '202612'); if (a.months[a.months.length - 1] !== '202612' || last6(a) || !last6(b) || a.real.filter(v => v > 0).length !== 2) bad.push(k + dl); }
  check('[6개월]은 자료 기준 달부터 거꾸로 — 마지막 거래가 오래된 건물이 옛 6개월을 보여 주지 않음(#1019, 3종×매매·전세·월세)', !bad.length, bad);
  check('기준 달을 모르면 예전처럼 마지막 거래 달까지', KSR(L, 's', 'o').months.slice(-1)[0] === '202501'); }
{ /* 1/2 구분상가 건물 카드도 같은 규칙: 마지막 거래가 2025.10 인 건물의 [6개월]은 옛 6개월이 아니라 '거래 없음', [3년]·[전체]는 자료 기준 달까지 */
  const s3 = /function cbChart\(\)\{[\s\S]*?\n\}/.exec(map)[0], MC2 = require('../assets/mine-core.js'), CB0 = require('../assets/comm-bldg.js'), got = (span, add) => { const box = { innerHTML: '', insertAdjacentHTML(w, h) { this.innerHTML += h; } }, el = { innerHTML: '', querySelector: () => box, querySelectorAll: () => [] };
    const D0 = { to: '202512', hm: '202507', units: [{ d: '가동', j: '1', s: [0, 0, 0, 0, 248, 248, 248], t: [[20251028, 50, 1, 12400, 0, 0]] }] }, doc = add ? CB0.mergeTx(D0, add) : D0, u = doc.units[0]; let sp = null;
    new Function('M', 'window', '$', 'CBC', 'CF', 'IX', 'esc', 'manK', s3 + ';cbChart();')(MC2, { JDJ_CBLD: CB0, JDJ_PRICE: { mount: (b, o) => { sp = o; }, tipFn: o => o } }, () => el, { b: { code: '26350', u, st: { last: 20251028 } }, span }, { 26350: { doc } }, { months: ['202611', '202612'] }, x => String(x), v => v);
    return { box, sp }; };
  const g6 = got(6), g36 = got(36), g0 = got(0);
  check('구분상가 카드 [6개월]은 자료 기준 달부터 거꾸로 — 옛 거래를 최근 6개월처럼 안 보임', !g6.sp && /이 기간엔 매매 거래가 없었어요/.test(g6.box.innerHTML), g6.sp && g6.sp.months);
  check('구분상가 카드 [3년]·[전체]: 마지막 달 = 자료 기준 달 · 만든 값 없음(실제 거래 1달만)', [g36, g0].every(g => g.sp && g.sp.months.slice(-1)[0] === '202612' && g.sp.lines[0].a.filter(v => v > 0).length === 1) && CB0.series({ u: { s: [0, 0, 0, 0, 248, 248, 248], t: [[20251028, 50, 1, 12400, 0, 0]] } }, '202507').months.length === 6, g0.sp && g0.sp.months);
  const nw = (o) => [Object.assign({ date: '20261215', dong: '가동', jibun: '1', amt: 60000, area: 50 }, o)], n6 = got(6, nw()), n36 = got(36, nw()), want = Math.round(60000 / 50 * 400 / 121), at = g => g.sp && g.sp.lines[0].a[g.sp.months.indexOf('202612')];
  check('구분상가 카드: 공개 파일 뒤에 새로 붙은 거래도 [6개월]·[3년]에 실제 값으로(ChatGPT #1034)', at(n6) === want && at(n36) === want && n6.sp.tip.cnt.get('202612') === 1, [at(n6), at(n36), want, n6.box.innerHTML]);
  const only = CB0.series({ u: { t: [[20261215, 50, 1, 60000, 0, 0]] } }, '202507', '202612'); check('월별 값이 아직 없는 새 건물도 실제 거래로', only && only.a.slice(-1)[0] === want && only.months.slice(-1)[0] === '202612', only);
  const sh = got(6, nw({ share: 1 })), sh36 = got(36, nw({ share: 1 })); check('구분상가 카드: 지분 거래뿐이면 거래 없음이 아니라 값을 낼 수 없다고', !sh.sp && /매매 신고가 1건 있지만/.test(sh.box.innerHTML) && sh36.sp && sh36.sp.lines[0].unk[sh36.sp.months.indexOf('202612')] === true && at(sh36) === 0, sh.box.innerHTML); }
{ /* 토지 거래 목록(blLoad→blRows→blDraw 실제 코드): 못 받음·일부만 받음·정말 없음을 가름(ChatGPT #1034) */
  const fn = n => new RegExp('function ' + n + '\\(\\)\\{[\\s\\S]*?\\n\\}').exec(map)[0], MBx = require('../assets/map-bld.js'), BCx = require('../assets/bldmap-core.js'), R = (o, fail) => Object.assign(o, { tx: { fail: fail || [] } }), row = (d, dong) => ({ date: d, dong: dong || '가동', sub: '대', amt: 10000, area: 100 });
  const run = async load => { const el = { innerHTML: '' }; await new Function('window', 'MB', '$', 'esc', 'BL', 'KSEL', 'setTimeout', 'BF', 'CF', 'manK', fn('blRows') + fn('blLoad') + fn('blDraw') + ';blDraw(); return new Promise(r => setTimeout(r, 20));')({ JDJ_TLIST: { loadTx: load }, JDJ_BMAPC: BCx }, MBx, () => el, x => String(x), { it: { kind: 'land', code: '50110', dong: '가동', to: '202612', pj: {} }, y: 3, share: true, ty: '', jm: '', shown: 20 }, null, setTimeout, {}, {}, v => v); return el.innerHTML; };
  LATER.push((async () => { const none = /이 조건에 맞는 거래가 없어요/, h = {};
    for (const [k, f] of [['빈', async () => R([])], ['한 건', async () => R([row('20261101')])], ['null', async () => null], ['예외', async () => { throw new Error('x'); }], ['빈+누락', async () => R([], ['2026'])], ['다른 동+누락', async () => R([row('20261101', '나동')], ['2026'])], ['한 건+누락', async () => R([row('20261101')], ['2025'])]]) h[k] = await run(f);
    check('토지 목록: 정말 없을 때만 거래 없음', none.test(h['빈']) && ['한 건', 'null', '예외', '빈+누락', '다른 동+누락', '한 건+누락'].every(k => !none.test(h[k])), h);
    check('토지 목록: 못 받음 · 일부 연도 못 받음을 밝히고 받은 것은 보여 줌', /불러오지 못했어요/.test(h['null']) && /불러오지 못했어요/.test(h['예외']) && /2026년 거래 자료를 받지 못해/.test(h['빈+누락']) && /2026년 거래 자료를 받지 못해/.test(h['다른 동+누락']) && /2025년 거래 자료를 받지 못해, 아래는/.test(h['한 건+누락']) && /<b>1건<\/b>/.test(h['한 건+누락']) && !/받지 못/.test(h['한 건']), h); })()); }
{ /* 토지 카드: 연도 파일을 못 받았을 때 '거래가 없어요'가 아니라 '불러오지 못했어요' · 긴 제목 줄바꿈 · 빈 날짜 없음(1/2) */
  const s4 = /function ltEnsure\(g\)\{[\s\S]*?\n\}/.exec(map)[0]; const run = async r => { const LT = {}; await new Function('window', 'LT', 'BF', 'MB', 'render', 'KSEL', 'lrDraw', s4 + ';return ltEnsure("50110");')({ JDJ_TLIST: { loadTx: async () => r }, JDJ_BMAPC: { landRecent: 1 } }, LT, {}, {}, () => {}, null, () => {}); return LT['50110'].rows; };
  const miss = Object.assign([], { tx: { fail: ['2026'] } }), part = Object.assign([{ date: '20250101' }], { tx: { fail: ['2026'] } }), good = Object.assign([{ date: '20261230' }], { tx: { fail: [] } });
  LATER.push(Promise.all([run(miss), run(part), run(null), run(good)]).then(x => check('토지: 자료를 못 받으면 거래 없음으로 말하지 않음(전부·일부·색인 실패) · 받으면 그대로', x[0] === null && x[1] === null && x[2] === null && x[3] && x[3].length === 1, x)).catch(e => check('토지 자료 실패 처리', false, e.message)));
  check('토지 카드 긴 제목은 줄바꿈 · 월별 시세 달을 모르면 글을 빼기', (map.match(/<b class="wr">지목 /g) || []).length === 2 && /sb\.dataset\.at \? ` · 월별 시세/.test(map) && !/[^{?] · 월별 시세\(\$\{esc\(ym3Span/.test(map.replace(/\$\{b\.at \? ` · 월별 시세/g, ''))); }
{ /* 기간 단추가 빈 화면에서도 눌리는지: 실제 kindSeries·kindChart 를 모의 화면으로 실행(#1019) */
  const s1 = /function kindSeries\(list, deal, kind, end\)\{[\s\S]*?\n\}/.exec(map)[0], s2 = /function kindChart\(\)\{[\s\S]*?\n\}/.exec(map)[0], M1 = require('../assets/mine-core.js'), PS = require('../assets/price-sheet.js'), bad = [];
  const run = (kind, deal, list, span) => { const box = { innerHTML: '', insertAdjacentHTML(w, h) { this.innerHTML += h; }, querySelectorAll: () => [] }, el = { innerHTML: '', onclick: null, querySelector: () => box }, it = { kind, dong: 'x동' }, KG = { it, deal, list, span };
    new Function('M', 'window', '$', 'KSEL', 'KG', 'IX', 'esc', 'ymdK', 'houseRentChart', s1 + s2 + ';kindChart();')(M1, { JDJ_PRICE: Object.assign({}, PS, { mount: (b, sp) => { b.innerHTML = PS.plot(sp, 390).html; b.sp = Object.assign({}, sp); } }) }, () => el, it, KG, { months: ['202612'] }, x => String(x), x => x, () => {});
    return { el, box, KG }; };
  const mk = (d, o) => Object.assign({ d, amt: 50000, dep: 30000, rent: 100, area: 30, land: 60 }, o), old = [mk('20250110'), mk('20240810')];
  for (const k of ['o', 'v', 'd']) for (const dl of ['s', 'j', 'w']) { const r = run(k, dl, old, 6); if (!/이 기간엔 .* 계약이 없었어요/.test(r.box.innerHTML) || typeof r.el.onclick !== 'function') { bad.push(k + dl); continue; }
    r.el.onclick({ target: { closest: () => ({ dataset: { kgs: '60' } }) } }); if (r.KG.span !== 60 || !/<svg/.test(r.box.innerHTML)) bad.push(k + dl + '5y'); }
  check('빈 6개월 화면에서 [5년]을 누르면 그래프가 나옴(3종×3계약)', !bad.length, bad);
  const bc = []; for (const k of ['o', 'v', 'd']) for (const dl of ['s', 'j']) { const z = mk('20261215', { area: 0, land: 0 }), one = run(k, dl, [z, mk('20261012')], 6).box.sp, two = run(k, dl, [z, mk('20261220'), mk('20261012')], 6).box.sp, A = one.tip(one.months.length - 1), B = two.tip(two.months.length - 1);
    if (A.cnt !== 1 || !/면적 정보가 없어/.test(A.rows[0].v) || A.empty || B.cnt !== 2 || B.rows[0].none) bc.push([k + dl, A.cnt, A.rows[0].v, B.cnt]); }
  check('신고 건수는 면적이 없는 계약까지 셈, 값은 면적 정보 없음으로(3종×2계약)', !bc.length, bc);
  const na = run('o', 's', [mk('20261205', { area: 0 }), ...old], 6).box.innerHTML; check('면적이 없어 값을 못 내는 계약은 계약 없음이라고 하지 않음', /면적 정보가 없어/.test(na) && !/계약이 없었어요/.test(na), na.slice(0, 120));
  const nb = run('o', 's', [mk('20261205', { area: 0 })], 36).box.innerHTML; check('계약이 모두 면적 없음이어도 계약 없음이라고 하지 않음', /면적 정보가 없어/.test(nb), nb.slice(0, 120)); }
check('시험용 자료 있음', ['index.json', 's00.json', 's00_xy.json', 'price/11140.json'].every(f => fs.existsSync(path.join(FIX, f))));

/* ---------- ② 화면 ---------- */
let pw = null; try { pw = require('playwright'); } catch (e) {}
const OUT = process.env.MAP_SHEET_SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = null;
  if (u.startsWith('/jangdaejang-calc/')) { f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html'); }
  else if (u.startsWith('/jangdaejang-data/data/')) f = path.join(FIX, u.slice(23));
  if (!f || !f.startsWith(u.startsWith('/jangdaejang-calc/') ? ROOT : FIX) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
(async () => {
  await Promise.all(LATER); console.log(`지도 단지 카드 코드 확인: ${pass}개 통과, ${fail}개 실패`);
  if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/map/?lat=37.56045&lng=127.01673&z=17`;
  const br = await pw.chromium.launch();
  const st = p => p.evaluate(() => { const e = document.getElementById('sheet'), r = e.getBoundingClientRect(), w = document.getElementById('mwrap').getBoundingClientRect(), a = e.querySelector('.acts'), ar = a && a.getBoundingClientRect();
    const tb = document.querySelector('.jtb, nav.tabbar, .tabbar'), jas = document.querySelector('.mtop .jas-top');
    return { hidden: e.hidden, st: e.dataset.st || '', top: r.top, h: r.height, w: r.width, l: r.left, wt: w.top, wh: w.height, wb: w.bottom, ih: innerHeight, over: document.documentElement.scrollWidth - innerWidth,
      actsB: ar ? ar.bottom : null, actsT: ar ? ar.top : null, jas: jas ? getComputedStyle(jas).display : 'none', jbk: (() => { const j = document.querySelector('.jbk'); return j ? getComputedStyle(j).display : 'none'; })(),
      mapv: (() => { const m = e.querySelector('.mapv'); return m ? getComputedStyle(m).display : 'none'; })(), pk: (() => { const m = e.querySelector('.shead .pk'); return m ? getComputedStyle(m).display : 'none'; })(),
      trades: e.querySelectorAll('#trV tbody tr').length, path: location.pathname, sh: e.scrollHeight, ch: e.clientHeight,
      ddOver: [...e.querySelectorAll('.kv dd')].some(d => d.scrollWidth > d.clientWidth + 1), mapL: document.getElementById('map').getBoundingClientRect().left }; });
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  const drag = async (p, dy) => { const g = await p.locator('#sheet .grab').boundingBox(); const x = g.x + g.width / 2, y = g.y + g.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(x, y + dy * i / 8); await sleep(16); } await p.mouse.up(); await sleep(450); };
  const tapPin = async p => { await p.waitForFunction(() => [...document.querySelectorAll('.jm-b')].some(x => /청구e편한세상/.test(x.textContent)), null, { timeout: 15000 }); await sleep(300); const b = await p.evaluate(() => { const e = [...document.querySelectorAll('.jm-b')].find(x => /청구e편한세상/.test(x.textContent)); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }); if (!b) throw new Error('청구e편한세상 말풍선 없음'); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };   // 말풍선 누르기(지도 위 표시는 크기 0 상자 안에 있어 좌표로)
  const open = async (p) => {
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await tapPin(p);
    await p.waitForFunction(() => !document.getElementById('sheet').hidden, null, { timeout: 5000 });
    await p.waitForFunction(() => document.querySelectorAll('#trV tbody tr').length > 0, null, { timeout: 5000 }).catch(() => {});
    await sleep(700);
  };
  for (const [w, h] of [[390, 844], [360, 740], [360, 640], [412, 915]]) {
    const tag = `${w}×${h}`, ctx = await br.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await open(p); let s = await st(p); await shot(p, `${w}-mid`);
    check(`${tag} 처음: 중간 단계 · 화면 약 60%`, s.st === 'mid' && Math.abs(s.h - Math.round(h * 0.6)) <= 4, s);
    check(`${tag} 처음: 아래 단추가 화면 안(아래 메뉴 위)`, s.actsB != null && s.actsB <= s.wb + 1 && s.actsT > s.top, s);
    check(`${tag} 처음: '집예보 소식' 띠 숨김 · 이전으로 줄 접힘`, s.jas === 'none' && s.jbk === 'none', s);
    check(`${tag} 최근 실거래 표가 카드 안에`, s.trades >= 1, s.trades);
    check(`${tag} 가로 넘침 없음 · 시세 줄 잘림 없음`, s.over <= 0 && !s.ddOver, s);
    await drag(p, -260); s = await st(p); await shot(p, `${w}-full`);
    check(`${tag} 손잡이 위로 끌기 → 펼침(지도 칸 전체)`, s.st === 'full' && Math.abs(s.top - s.wt) <= 2 && Math.abs(s.h - s.wh) <= 2 && s.mapv !== 'none', s);
    await drag(p, Math.round(s.h - h * 0.6)); s = await st(p);   // 펼친 높이 − 중간 높이만큼 내림
    check(`${tag} 아래로 끌기 → 중간`, s.st === 'mid', s.st);
    await drag(p, Math.round(s.h - 120)); s = await st(p); await shot(p, `${w}-peek`);
    check(`${tag} 한 번 더 아래로 → 작게(이름·시세 한 줄)`, s.st === 'peek' && s.pk !== 'none' && s.h < 160, s);
    await p.locator('#sheet .grab').click(); await sleep(450); s = await st(p);
    check(`${tag} 손잡이 누르기 → 중간`, s.st === 'mid', s.st);
    await p.evaluate(() => { const e = document.getElementById('sheet'); e.scrollTop = 60; e.dispatchEvent(new Event('scroll')); }); await sleep(450); s = await st(p);
    check(`${tag} 카드 안을 위로 스크롤 → 펼침`, s.st === 'full', s.st);
    {   // engine #186 완료 기준: 펼친 채로 평형 바꾸기·비교에 담기 해도 펼침 유지(다시 작아지지 않음)
      const other = await p.evaluate(() => { const b = [...document.querySelectorAll('#sheet .bands button')].find(x => !x.classList.contains('on')); return b ? b.dataset.b : null; });
      if (other) { await p.locator(`#sheet .bands button[data-b="${other}"]`).click(); await sleep(450); s = await st(p);
        check(`${tag} 펼친 채 평형 바꾸기 → 펼침 유지`, s.st === 'full' && !s.hidden, s.st); }
      if (await p.locator('#addCmp').count()) { await p.locator('#addCmp').click(); await sleep(450); s = await st(p);
        check(`${tag} 펼친 채 비교에 담기 → 펼침 유지`, s.st === 'full' && !s.hidden, s.st); }
    }
    await p.locator('#sheet .mapv').click(); await sleep(450); s = await st(p);
    check(`${tag} '지도 보기' → 작게`, s.st === 'peek', s.st);
    await p.evaluate(() => history.back()); await sleep(600); s = await st(p);
    check(`${tag} 뒤로 가기 → 카드만 닫힘(지도 화면 그대로)`, s.hidden && /\/map\/$/.test(s.path), s);
    await tapPin(p); await sleep(700);
    await p.locator('#sheet .x').click(); await sleep(600); s = await st(p);
    check(`${tag} 닫기(×) → 닫힘 · 지도 화면 그대로`, s.hidden && /\/map\/$/.test(s.path), s);
    await drag(p, 0).catch(() => {});   // 닫힌 뒤 손잡이 없음 — 오류 없이 지나감
    await tapPin(p); await sleep(700);
    await p.evaluate(() => history.back()); await sleep(600); s = await st(p);
    check(`${tag} 닫고 다시 연 뒤에도 뒤로 가기 = 카드 닫기`, s.hidden && /\/map\/$/.test(s.path), s);
    await tapPin(p); await sleep(700); await drag(p, Math.round(h * 0.6 - 120)); await drag(p, 120); s = await st(p);
    check(`${tag} 작게 단계에서 아래로 끌기 → 닫힘`, s.hidden && /\/map\/$/.test(s.path), s);
    check(`${tag} 스크립트 오류 없음`, !errs.length, errs.slice(0, 3));
    await ctx.close();
  }
  { const ctx = await br.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e.message || e)));
    await open(p); const s = await st(p); await shot(p, '1280-panel');
    check('PC: 왼쪽 옆 패널 · 지도 칸 맨 위부터 끝까지(전체 높이)', !s.hidden && Math.abs(s.top - s.wt) <= 2 && Math.abs(s.h - s.wh) <= 2 && s.w >= 380 && s.w <= 440, s);
    check('PC: 지도는 패널 오른쪽(가리지 않음)', s.mapL >= s.l + s.w - 1, s);
    check('PC: 카드 안 스크롤 · 아래 단추 화면 안', s.sh > s.ch && s.actsB <= s.wb + 1, s);
    await p.evaluate(() => history.back()); await sleep(600); const s2 = await st(p);
    check('PC: 뒤로 가기 → 패널만 닫힘', s2.hidden && /\/map\/$/.test(s2.path), s2);
    check('PC: 가로 넘침 없음 · 스크립트 오류 없음', s.over <= 0 && !errs.length, [s.over, errs.slice(0, 3)]);
    await ctx.close(); }
  await br.close(); srv.close();
  console.log(`지도 단지 카드 화면 확인 뒤: ${pass}개 통과, ${fail}개 실패${OUT ? ' → ' + OUT : ''}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  실패: 화면 확인', e && e.message); try { srv.close(); } catch (x) {} process.exit(1); });
