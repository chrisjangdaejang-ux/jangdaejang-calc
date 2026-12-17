/* 내 단지 블록 1차(대표 12/13 08:45) 회귀 — node tools/asst-mydj-test.js
   기기 안에서만 계산(관심 단지를 서버로 보내지 않음) · 이번 주(지난 7일 공개분) 매매·전월세 · 없으면 '이번 주 새 거래 없음' · 기록은 기기 안 키 하나(7일) */
'use strict';
const fs = require('fs'), path = require('path'), A = require('../assets/assistant-core.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const D1 = { code: '11650', dong: '반포동', apt: '가단지', band: '84' }, D2 = { code: '11680', dong: '대치동', apt: '나단지', band: '' };
const S1 = { g: '11650', date: '2026-12-13', trades: [{ a: '가단지', b: '84', d: '반포동', dt: '20261201', p: 300000, f: 12, dr: -0.05, m2: 320000 }, { a: '다른단지', b: '84', d: '반포동', dt: '20261202', p: 100000, f: 3 }],
  rents: [{ a: '가단지', b: '84', d: '반포동', dt: '20261205', dep: 120000, mo: 0, pre: 110000 }] };
const S2 = { g: '11680', date: '2026-12-13', trades: [], rents: [] };
let r = A.myWeek([D1, D2], { 11650: S1, 11680: S2 }, {}, '2026-12-13');
check('블록: 단지마다 한 줄', r.card && r.card.list.length === 2 && r.card.kind === 'mydj', r.card);
check('매매: 건수·최근 값·계약일·층·2년 최고 대비', /^가단지 84 · 매매 1건 · 최근 30억 원\(12\/1 12층\) · 최근 2년 최고 32억 원보다/.test(r.card.list[0]), r.card.list[0]);
check('전월세: 건수·전세·갱신 전', /전월세 1건 · 최근 전세 12억 원\(갱신 전 11억 원\)/.test(r.card.list[0]));
check('다른 단지 거래는 섞지 않음', !/10억/.test(r.card.list.join(' ')));
check('거래 없으면 이번 주 새 거래 없음', r.card.list[1] === '나단지 · 이번 주 새 거래 없음', r.card.list[1]);
const h1 = r.hist; r = A.myWeek([D1], { 11650: S1 }, h1, '2026-12-13');
check('같은 자료를 다시 받아도 두 번 세지 않음', /매매 1건/.test(r.card.list[0]));
r = A.myWeek([D1], { 11650: Object.assign({}, S1, { date: '2026-12-15', trades: [{ a: '가단지', b: '84', d: '반포동', dt: '20261210', p: 310000, f: 7 }], rents: [] }) }, r.hist, '2026-12-15');
check('이틀 뒤 새 거래: 지난 7일 합쳐 2건·최근 값은 새 거래', /매매 2건 · 최근 31억 원\(12\/10 7층\)/.test(r.card.list[0]), r.card.list[0]);
r = A.myWeek([D1], {}, r.hist, '2026-12-23');
check('7일 지나면 기록에서 빠짐 + 오늘 자료 없으면 확인 중', r.card.list[0] === '가단지 84 · 오늘 자료 확인 중', r.card.list[0]);
check('단지가 없으면 블록 없음', A.myWeek([], {}, {}, '2026-12-13').card === null);
check('5곳까지만', A.myWeek([1, 2, 3, 4, 5, 6, 7].map(i => ({ code: '11650', apt: '단지' + i })), { 11650: S2 }, {}, '2026-12-13').card.list.length === 5);
check('설명: 기기 안 계산·서버로 보내지 않음·매물 아님', /이 기기에서 모아 계산/.test(r.card.body) && /서버로 보내지 않아요/.test(r.card.body) && /매물 값은 아니에요/.test(r.card.body));
const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
const blk = page.slice(page.indexOf('/* 내 단지 블록(대표 12/13'), page.indexOf('/* 내 단지 블록(대표 12/13') + 900);
check('화면: 내 단지 블록 연결·기기 안 키 하나·서버 요청 없음', /A\.myWeek\(/.test(blk) && /jdj_mydj_wk/.test(blk) && !/fetch\(|sendBeacon|XMLHttpRequest/.test(blk), blk.slice(0, 200));
check('화면: 꼬리표 내 단지 · 줄은 접지 않음', /mydj: \['k-my', '내 단지'\]/.test(page) && /m\.kind === 'mydj' && m\.list && m\.list\.length \? '<ul class="tbl mydj">/.test(page));
const refresh = page.slice(page.indexOf('function refresh()'), page.indexOf('function myDanji()'));
check('대상: 직접 저장한 단지 최대 3개, 최근 대화는 이어 보기', /WEEK_LIMIT = 3/.test(page) && /weekTargetState\(\)/.test(refresh) && !/ACTX\.interest|mem:\s*sum/.test(refresh) && /recentSearches\(CHAT\.log\(\), Date\.now\(\)\)/.test(page) && refresh.indexOf('MYL.forEach(function (d) { add(d.code); })') < refresh.indexOf('prefs.areas.forEach(function (a) { add(a.g); })'));

const recentSource = page.slice(page.indexOf('  function recentSearches('), page.indexOf('  function drawQuick()'));
const AX = require('../assets/asst-ctx.js');
const searches = new Function('window', 'weekKey', 'dk', recentSource + '\nreturn recentSearches')(
  { JDJ_ACTX: AX }, d => [d.code, d.dong, d.apt].join('|'), at => new Date(at + 9 * 360e4).toISOString().slice(0, 10)
);
const now = Date.parse('2026-12-17T09:30:00+09:00');
const activity = (days, q, cx) => [{ who: 'me', t: q, at: now - days * 864e5 }, { who: 'bot', cx, at: now - days * 864e5 + 1 }];
const busan = { rg: { n: '해운대구' }, deal: 'wolse' };
const daegu = { dj: { apt: '수성단지', dong: '범어동', code: '27260' }, deal: 'jeonse' };
const fromSearch = searches([
  ...activity(9, '광주 서구 건물 매매', { rg: { n: '서구' } }),
  ...activity(5, '해운대구 오피스텔 월세 70만 원 이하', busan),
  ...activity(4, '수성단지 전세 알려줘', daegu),
  ...activity(2, '해운대구 오피스텔 보증금 천만 원, 월세 60만 원 이하', busan),
  ...activity(1, '월세는?', busan),
  ...activity(1, '완주군 토지 매매 2억 이하', { rg: { n: '완주군' } })
], now);
check('이어 보기: 여러 날 본 지역 먼저, 한도를 포함한 마지막 검색 문장 유지', fromSearch.length === 2 && fromSearch[0].label === '해운대구' && /보증금 천만 원, 월세 60만 원 이하/.test(fromSearch[0].question));
check('이어 보기: 일주일 전에 본 곳·대상 없는 짧은 후속 질문은 후보에서 제외', searches([
  ...activity(9, '광주 서구 건물 매매', { rg: { n: '서구' } }),
  ...activity(1, '월세는?', busan)
], now).length === 0);
check('대표 원고 날: 블록을 원고 인사 문단 바로 다음에(그릴 때만 — 원고 글자·omApply 그대로)', /function omBody\(m\)/.test(page) && /return H\(first\) \+ blk \+ \(rest \? H\(rest\) : ''\);/.test(page) && /if \(m\.om\) return row\('<div class="gb bot om" style="white-space:pre-line;max-width:100%">' \+ omBody\(m\)/.test(page));
/* 화면(412px·미리 보기·구독 없음·원고 있는 날): 원고 안에 블록이 보이고, 관심 단지 이름이 서버로 가지 않음 */
(async () => {
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (pw) {
    const http = require('http'), OM = require('../assets/owner-msg.js'), ROOT = path.join(__dirname, '..'), MT = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), d8 = today.replace(/-/g, '');
    const text = `좋은 아침이에요! ${+today.slice(5, 7)}월 ${+today.slice(8)}일이에요. 오늘 살펴볼 부동산 소식을 정리했어요.\n\n**시장 소식**\n가 소식이에요. 이번 주 서울 아파트 거래 흐름과 전세 계약 소식을 함께 정리했어요. 계약 사례이지 매물은 아니에요.\n\n출처: 집예보 국토교통부 실거래.`;
    const om = { v: 2, id: 'owner-' + d8 + '-v1', date: today, from: today, to: today, send: true, text, choices: [], src: 'engine#132 comment 1' }; om.sha256 = await OM.sha(text);
    const Sb = (g, trades) => ({ g, date: today, name: g, win: { t: { from: today, to: today, st: 'ok' } }, trades, rents: [], ntr: trades.length });
    const J = { 'index.json': { areas: [{ g: '11710', n: '송파구', sd: 's00' }, { g: '11680', n: '강남구', sd: 's00' }], months: ['202611'], updated: today }, 'qa.json': { mode: 'normal', date: today }, 'market.json': { status: 'ok' },
      '11710.json': Sb('11710', [{ a: '가단지', b: '84', d: '잠실동', dt: d8.slice(0, 6) + '01', p: 285000, f: 18 }]), '11680.json': Sb('11680', []) };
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
    const v = await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); const b = e && e.querySelector('.omdj'); return { t: b ? b.innerText : '', order: e ? e.innerText.indexOf('좋은 아침') < e.innerText.indexOf('내 단지 이번 주') && e.innerText.indexOf('내 단지 이번 주') < e.innerText.indexOf('시장 소식') : false, folded: !!document.querySelector('#chat .mr .mydj, #chat details .omdj') }; });
    await br.close(); srv.close();
    check('화면: 원고 인사 다음·소식 앞에 내 단지 블록(접히지 않음)', ok && v.order && !v.folded && /가단지 84 · 매매 1건/.test(v.t) && /나단지 84 · 이번 주 새 거래 없음/.test(v.t), v);
    check('화면: 관심 단지 이름을 서버로 보내지 않음', !posts.some(b => /가단지|나단지/.test(b)), posts.length);
  } else console.log('(playwright 없음 — 화면 검사 건너뜀)');
console.log(`asst-mydj(내 단지 블록): ${ok} 통과 · ${bad} 실패`);
if (bad) process.exitCode = 1;
})();
