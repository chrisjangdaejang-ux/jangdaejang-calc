/* 내 단지 블록 1차(대표 12/13 08:45) 회귀 — node tools/asst-mydj-test.js
   기기 안에서만 계산(관심 단지를 서버로 보내지 않음) · 이번 주(지난 7일 공개분) 매매·전월세 · 없으면 '이번 주 새 거래 없음' · 기록은 기기 안 키 하나(7일) */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), A = require('../assets/assistant-core.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const D1 = { code: '11650', dong: '반포동', apt: '가단지', band: '84' }, D2 = { code: '11680', dong: '대치동', apt: '나단지', band: '' };
const S1 = { g: '11650', date: '2026-12-13', trades: [{ j: '7-1', a: '가단지', b: '84', d: '반포동', dt: '20261201', p: 300000, f: 12, dr: -0.05, m2: 320000 }, { j: '7-1', a: '다른단지', b: '84', d: '반포동', dt: '20261202', p: 100000, f: 3 }],
  rents: [{ j: '7-1', a: '가단지', b: '84', d: '반포동', dt: '20261205', dep: 120000, mo: 0, ty: '갱신', pre: 110000, up: 9.1 }] };
const S2 = { g: '11680', date: '2026-12-13', trades: [], rents: [] };
let r = A.myWeek([D1, D2], { 11650: S1, 11680: S2 }, {}, '2026-12-13');
check('블록: 거래 있는 단지 줄 + 없는 단지 묶음 줄', r.card && r.card.list.length === 2 && r.card.kind === 'mydj', r.card);
check('매매: 건수·최근 값·계약일·층·2년 최고 대비', /^가단지 전용 84㎡대 · 매매 1건 · 최근 30억 원\(12\/1 12층\) · 최근 2년 최고 32억 원보다/.test(r.card.list[0]), r.card.list[0]);
check('전월세: 건수·전세·갱신 전', /전월세 1건 · 최근 전세 12억 원\(갱신 전 11억 원\)/.test(r.card.list[0]));
check('다른 단지 거래는 섞지 않음', !/10억/.test(r.card.list.join(' ')));
check('거래 없으면 끝에 한 줄로 묶음(12/28 대표 — 단지마다 되풀이하지 않음)', r.card.list[1] === '나단지 — 이번 주 새 거래 없음' && r.card.rows[1].none[0] === '나단지', r.card.list[1]);
check('여러 단지가 거래 없으면 한 줄(가운뎃점으로)', A.myWeek([D2, Object.assign({}, D2, { apt: '다단지' })], { 11680: S2 }, {}, '2026-12-13').card.list.join('|') === '나단지, 다단지 — 이번 주 새 거래 없음');
check('거래 있는 줄에는 단지 정보(이름을 누르면 단지 상세)', r.card.rows[0].d && r.card.rows[0].d.code === '11650' && r.card.rows[0].d.apt === '가단지' && r.card.rows[0].line === r.card.list[0]);
const h1 = r.hist; r = A.myWeek([D1], { 11650: S1 }, h1, '2026-12-13');
check('같은 자료를 다시 받아도 두 번 세지 않음', /매매 1건/.test(r.card.list[0]));
r = A.myWeek([D1], { 11650: Object.assign({}, S1, { date: '2026-12-15', trades: [{ j: '7-1', a: '가단지', b: '84', d: '반포동', dt: '20261210', p: 310000, f: 7 }], rents: [] }) }, r.hist, '2026-12-15');
check('이틀 뒤 새 거래: 지난 7일 합쳐 2건·최근 값은 새 거래', /매매 2건 · 최근 31억 원\(12\/10 7층\)/.test(r.card.list[0]), r.card.list[0]);
r = A.myWeek([D1], {}, r.hist, '2026-12-23');
check('7일 지나면 기록에서 빠짐 + 오늘 자료 없으면 확인 중', r.card.list[0] === '가단지 전용 84㎡대 — 오늘 자료 확인 중', r.card.list[0]);
check('단지가 없으면 블록 없음', A.myWeek([], {}, {}, '2026-12-13').card === null);
check('5곳까지만', A.myWeek([1, 2, 3, 4, 5, 6, 7].map(i => ({ code: '11650', apt: '단지' + i })), { 11650: S2 }, {}, '2026-12-13').card.list[0] === '단지1, 단지2, 단지3, 단지4, 단지5 — 이번 주 새 거래 없음');
check('설명: 기기 안 계산·서버로 보내지 않음·매물 아님', /이 기기에서 모아 계산/.test(r.card.body) && /서버로 보내지 않아요/.test(r.card.body) && /매물 값은 아니에요/.test(r.card.body));
/* 12/24 대표 화면 헬리오시티 '+30% 갱신': 갱신 전 금액은 같은 신고 건의 종전 보증금(preDeposit)만 — 계약구분 '갱신'·종전 월세 없음(up 있음)일 때만 */
{ const D = { code: '11710', dong: '가락동', apt: '헬리오시티', band: '84㎡대' }, base = { g: '11710', date: '2026-12-24', trades: [] };
  const rw = rents => A.myWeek([D], { 11710: Object.assign({}, base, { rents }) }, {}, '2026-12-24');
  /* 실제 공개 자료(국토부 전월세 신고, 12/18 계약 84.99㎡ 18층 · 갱신 · 계약기간 27.02~29.02 · 종전 보증금 10억 · 종전 월세 없음) */
  let w = rw([{ j: '7-1', d: '가락동', a: '헬리오시티', ar: 84.99, dt: 20261218, dep: 130000, mo: 0, f: 18, ty: '갱신', pre: 100000, b: '84㎡대', up: 30.0 }]);
  check('헬리오시티 실자료: 같은 계약의 종전 보증금으로 갱신 전 10억', /전세 13억 원\(갱신 전 10억 원\)/.test(w.card.list[0]), w.card.list[0]);
  check('기록 칸: 계약구분·인상률 저장', JSON.stringify(w.hist['11710|가락동|헬리오시티|84㎡대'].rt[0].slice(5, 7)) === '["갱신",30]', w.hist);
  /* 종전이 반전세(실자료 11/24 28층 12억 ← 종전 9억5,900만 + 월 40만, 서버는 up 을 넣지 않음) → 보증금만 비교한 '갱신 전'을 쓰지 않음 */
  w = rw([{ j: '7-1', d: '가락동', a: '헬리오시티', ar: 84.99, dt: 20261124, dep: 120000, mo: 0, f: 28, ty: '갱신', pre: 95900, b: '84㎡대' }]);
  check('종전 반전세: 갱신 전 금액 안 씀', !/갱신 전/.test(w.card.list[0]) && w.hist['11710|가락동|헬리오시티|84㎡대'].rt[0][6] === '', w.card.list[0]);
  w = rw([{ j: '7-1', d: '가락동', a: '헬리오시티', ar: 84.99, dt: 20261216, dep: 130000, mo: 0, f: 25, ty: '신규', pre: 100000, b: '84㎡대', up: 30 }]);
  check('신규 계약은 종전 값이 있어도 갱신으로 안 씀', !/갱신 전/.test(w.card.list[0]) && w.hist['11710|가락동|헬리오시티|84㎡대'].rt[0][5] === '신규', w.card.list[0]);
  /* 예전 기록(칸 5개)과 같은 계약이 다시 오면 두 번 세지 않고 새 칸으로 바꿈 */
  const old = { '11710|가락동|헬리오시티|84㎡대': { tr: [], rt: [['2026-12-23', '20261218', 130000, 0, 100000]] } };
  w = A.myWeek([D], { 11710: Object.assign({}, base, { rents: [{ j: '7-1', d: '가락동', a: '헬리오시티', ar: 84.99, dt: 20261218, dep: 130000, mo: 0, f: 18, ty: '갱신', pre: 100000, b: '84㎡대', up: 30.0 }] }) }, old, '2026-12-24');
  const rr = w.hist['11710|가락동|헬리오시티|84㎡대'].rt;
  check('예전 기록 + 같은 계약: 1건 · 새 칸으로 바꿈', rr.length === 1 && rr[0][5] === '갱신' && /전월세 1건/.test(w.card.list[0]), rr); }
/* 12/24 엔진 후속(engine #500): 종전 월세(prem)·법정 전환율 환산 종전(pe·cr)·갱신요구권(rr) — 화면 줄과 독립 검증기(owner-gate-oracle)가 같은 글자 */
{ const O = require('./owner-gate-oracle.js'), D = { code: '11740', dong: '명일동', apt: '가', band: '84㎡대' }, base = { g: '11740', date: '2026-12-24', trades: [] };
  const rents = [{ j: '7-1', d: '명일동', a: '가', ar: 84.9, dt: 20261203, dep: 120000, mo: 0, f: 5, ty: '갱신', pre: 95900, prem: 40, pe: 106567, cr: 4.5, up: 12.6, rr: 1, b: '84㎡대' }];
  const w = A.myWeek([D], { 11740: Object.assign({}, base, { rents }) }, {}, '2026-12-24');
  check('종전 반전세 갱신: 갱신 전 = 종전 보증금·월세(전환율 환산)', /전세 12억 원\(갱신 전 9억 5,900만 원·월 40만 원\(전환율 4\.5%로 환산 10억 6,567만 원\)\)/.test(w.card.list[0]), w.card.list[0]);
  check('기록 칸: rr·prem·pe·cr·마지막 확인일', JSON.stringify(w.hist['11740|명일동|가|84㎡대'].rt[0].slice(7)) === '[1,40,106567,4.5,"2026-12-24"]', w.hist);
  const e = O.expectLine(D, Object.assign({}, base, { rents }), null, '2026-12-24');
  check('독립 검증기와 화면 줄 일치(환산 글자 포함)', e.texts.indexOf(w.card.list[0]) >= 0 && O.compareLine(e, w.card.list[0]).ok, { e: e.texts, got: w.card.list[0] });
  /* 서버가 환산하지 못한 종전 반전세(pe 없음, 기준금리 모름) → 갱신 전 금액 안 씀 */
  const w2 = A.myWeek([D], { 11740: Object.assign({}, base, { rents: [Object.assign({}, rents[0], { pe: undefined, cr: undefined, up: undefined })] }) }, {}, '2026-12-24');
  check('환산 못 한 종전 반전세: 갱신 전 안 씀', !/갱신 전/.test(w2.card.list[0]), w2.card.list[0]); }
/* 12/22: 여러 단지 카드에 한 단지 값이 큰 숫자로(헬리오시티 32억 8,000만 원) — 큰 숫자 없이 단지별 줄에만 */
check('여러 단지 카드: 큰 숫자(nums) 없음 — 값은 단지마다 자기 줄에만', A.myWeek([D1, D2], { 11650: S1, 11680: S2 }, {}, '2026-12-13').card.nums.length === 0);
/* 12/22 U36: 단지 이름에 홑따옴표(루원시티SKLeaders') — 기억 저장(amem)이 따옴표를 지우면 자기 거래와 안 맞던 것 */
{ const SQ = { g: '28260', date: '2026-12-22', trades: [{ j: '7-1', a: "루원시티SKLeaders'", b: '84㎡대', d: '가정동', dt: '20261218', p: 60000, f: 10 }], rents: [] };
  const line = apt => A.myWeek([{ code: '28260', dong: '가정동', apt, band: '84㎡대' }], { 28260: SQ }, {}, '2026-12-22').card.list[0];
  check('따옴표 든 단지 이름: 자기 거래와 맞음', line("루원시티SKLeaders'") === "루원시티SKLeaders' 전용 84㎡대 · 매매 1건 · 최근 6억 원(12/18 10층)", line("루원시티SKLeaders'"));
  check('예전에 따옴표가 지워진 채 저장된 이름도 자기 거래와 맞음', /^루원시티SKLeaders 전용 84㎡대 · 매매 1건/.test(line('루원시티SKLeaders')), line('루원시티SKLeaders'));
  check('다른 이름은 여전히 안 맞음', / — 이번 주 새 거래 없음$/.test(line('루원시티SK')), line('루원시티SK'));
  const M = require('../assets/amem.js'), mem = {}, ls = { getItem: k => mem[k] == null ? null : mem[k], setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
  try { M.allow(ls); M.note(ls, 'search', { code: '28260', dong: '가정동', apt: "루원시티SKLeaders'<b>", band: '84㎡대' }); } catch (e) {}
  const dj = (M.summary(ls).danji || [])[0] || {};
  check('기억 저장(amem): 단지 이름의 홑따옴표는 남기고 꺾쇠 등은 지움', dj.apt === "루원시티SKLeaders'b", dj); }
const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
const blk = page.slice(page.indexOf('/* 내 단지 블록(대표 12/13'), page.indexOf('/* 내 단지 블록(대표 12/13') + 900);
check('화면: 내 단지 블록 연결·기기 안 키 하나·서버 요청 없음', /A\.myWeek\(/.test(blk) && /jdj_mydj_wk/.test(blk) && !/fetch\(|sendBeacon|XMLHttpRequest/.test(blk), blk.slice(0, 200));
check('화면: 꼬리표 내 단지 · 줄은 접지 않음', /mydj: \['k-my', '내 단지'\]/.test(page) && /m\.kind === 'mydj' && m\.list && m\.list\.length \? '<ul class="tbl mydj omdj-l">' \+ mydjItems\(m\)/.test(page));
check('대상: 내 집·관심 등록·최근 대화에서 본 단지(칩과 같은 출처)·기억한 단지, 자료를 먼저 받음', /JDJ_ACTX\.interest\(CHAT\.log\(\)\)\.danji\.forEach\(function \(d\) \{ myAdd\(d\); \}\)/.test(page) && /MYL\.forEach\(function \(d\) \{ add\(d\.code\); \}\)/.test(page) && page.indexOf('MYL.forEach(function (d) { add(d.code); })') < page.indexOf('prefs.areas.forEach(function (a) { add(a.g); })'));
check('대표 원고 날: 블록을 원고 인사 문단 바로 다음에(그릴 때만 — 원고 글자·omApply 그대로)', /function omBody\(m\)/.test(page) && /out = '<div class="omt-hi">' \+ H\(first\) \+ '<\/div>'/.test(page) && /<b class="omdj-h">내 단지 시세 변화<\/b>/.test(page) && /if \(m\.om\) return row\('<div class="gb bot om" style="white-space:pre-line;max-width:100%">' \+ omBody\(m\)/.test(page));
/* 화면(412px·미리 보기·구독 없음·원고 있는 날): 원고 안에 블록이 보이고, 관심 단지 이름이 서버로 가지 않음 */
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (pw) {
    const http = require('http'), OM = require('../assets/owner-msg.js'), ROOT = path.join(__dirname, '..'), MT = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), d8 = today.replace(/-/g, '');
    const text = `좋은 아침이에요! ${+today.slice(5, 7)}월 ${+today.slice(8)}일이에요. 오늘 살펴볼 부동산 소식을 정리했어요.\n\n**시장 소식**\n가 소식이에요. 이번 주 서울 아파트 거래 흐름과 전세 계약 소식을 함께 정리했어요. 계약 사례이지 매물은 아니에요.\n\n출처: 집예보 국토교통부 실거래.`;
    const om = { v: 2, id: 'owner-' + d8 + '-v1', date: today, from: today, to: today, send: true, text, choices: [], src: 'engine#132 comment 1' }; om.sha256 = await OM.sha(text);
    const Sb = (g, trades) => ({ g, date: today, name: g, win: { t: { from: today, to: today, st: 'ok' } }, trades, rents: [], ntr: trades.length });
    const J = { 'index.json': { areas: [{ g: '11710', n: '송파구', sd: 's00' }, { g: '11680', n: '강남구', sd: 's00' }], months: ['202611'], updated: today }, 'qa.json': { mode: 'normal', date: today }, 'market.json': { status: 'ok' },
      '11710.json': Sb('11710', [{ j: '7-1', a: '가단지', b: '84', d: '잠실동', dt: d8.slice(0, 6) + '01', p: 285000, f: 18 }]), '11680.json': Sb('11680', []) };
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
    await new Promise(r => srv.listen(0, r));
    const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(() => { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_watch', JSON.stringify([{ sd: 's00', code: '11710', dong: '잠실동', apt: '가단지', band: '84' }, { sd: 's00', code: '11680', dong: '청담동', apt: '나단지', band: '84' }])); });
    const posts = [], H = { 'access-control-allow-origin': '*' };
    await ctx.route(/script\.google\.com|workers\.dev/, r => { const b = r.request().postData() || ''; posts.push(b); return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: /ownerToday/.test(b) ? JSON.stringify({ ok: true, fresh: true, mid: om.id, msha: om.sha256, day: today }) : '{"ok":true}' }); });
    await ctx.route(/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(om) }));
    await ctx.route(/jangdaejang-data\//, r => { const u = r.request().url().split('?')[0], k = Object.keys(J).find(k => u.endsWith('/' + k)); return k ? r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(J[k]) }) : r.fulfill({ status: 404, body: '' }); });
    await ctx.route(/googletagmanager|jsdelivr/, r => r.fulfill({ status: 204, body: '' }));
    const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${srv.address().port}/assistant/`, { waitUntil: 'load' });
    const ok = await pg.waitForSelector('#chat .gb.bot.om .omdj', { timeout: 30000 }).then(() => true).catch(() => false);
    const v = await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); const b = e && e.querySelector('.omdj'); return { t: b ? b.innerText : '', order: e ? e.innerText.indexOf('좋은 아침') < e.innerText.indexOf('내 단지 시세 변화') && e.innerText.indexOf('내 단지 시세 변화') < e.innerText.indexOf('시장 소식') : false, folded: !!document.querySelector('#chat .mr .mydj, #chat details .omdj') }; });
    await br.close(); srv.close();
    check('화면: 원고 인사 다음·소식 앞에 내 단지 블록(접히지 않음)', ok && v.order && !v.folded && /가단지\n전용 84㎡대/.test(v.t) && /28억 5,000만 원/.test(v.t) && /나머지 관심 단지 1곳 · 새 거래 소식 없음/.test(v.t) && !/나단지 전용 84㎡대 — 이번 주 새 거래 없음/.test(v.t), v);
    check('화면: 관심 단지 이름을 서버로 보내지 않음', !posts.some(b => /가단지|나단지/.test(b)), posts.length);
  } else console.log('(playwright 없음 — 화면 검사 건너뜀)');
{ const src = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), f = (0, eval)('(' + /function newsNum\(title\) \{[^\n]*?return m \? m\.slice\(0, 2\)\.join\(' · '\) : ''; \}/.exec(src)[0] + ')');
  const T = [['오늘부터 1세대 1주택 종부세 과세 기준 14억원', '14억원'], ['1세대 1주택 비과세 완화', ''], ['잠실 5,678세대 입주', '5,678세대'], ['강북 25세대 공급 25%', '25세대 · 25%'], ['오피스텔 기준시가 2.07% 상승', '2.07%'],
    ['서울 1세대 특별공급', '1세대'], ['부산 2세대 무순위 청약', '2세대'], ['경기 6 세대 추가 분양', '6 세대'], ['서울 8세대 잔여 분양 7억원', '8세대 · 7억원'], ['1세대 1주택자 대상 공공임대 5세대 모집', '5세대'], ['1세대 2주택 양도세 12억원', '12억원'], ['1세대 다주택 보유 3% 중과', '3%'],
    ['실손 5세대 출시', ''], ['5세대 실손보험 7월 출시', ''], ['신도시 3세대 공급', '3세대'], ['1,200세대 단지 1세대 1주택 비과세', '1,200세대'], ['11세대 2주택형 공급', '11세대'],
    ['서울 공공임대 3세대 무주택자 대상 모집', '3세대'], ['서울 공공임대 5세대 2주택형 공급', '5세대'], ['실손 1~5세대 보험료 20% 인상', ''], ['실손 1–5세대 보험료 20% 인상', ''], ['실손 1·2·3·4·5세대 20% 인상', ''], ['1~4세대 실손 20% 인상', ''], ['서울 저소득층 5세대 실손보험 가입비 30만원 지원', ''], ['실손 보험 5세대 보험료 30만원', ''], ['실손보험료 20% 인상', '20%'], ['서울 A아파트 5세대 전기차 충전시설 설치 지원', '5세대'], ['서울 A아파트 3세대 이동통신 중계기 설치 지원', '3세대'], ['서울 공공임대 1세대 2 주택 형 공급', '1세대'], ['15세대 전기차 충전기 설치', '15세대']];
  check("뉴스 카드 큰 숫자: '1세대 1주택'의 '1세대'는 수량으로 뽑지 않음(대표 1/1 화면)", T.every(x => f(x[0]) === x[1]), T.map(x => f(x[0]))); }
check('평형: 전용면적을 평으로 바꾸지 않음(예전 저장 글자도 바로잡음)', A.bandPy('114㎡대') === '전용 114㎡대' && A.bandPy('84') === '전용 84㎡대' && A.bandPy('59㎡(18평)대') === '전용 59㎡대');
console.log(`asst-mydj(내 단지 블록): ${ok} 통과 · ${bad} 실패`);
if (bad) process.exitCode = 1;
})();
