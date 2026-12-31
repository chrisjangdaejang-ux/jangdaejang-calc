/* 모든 화면 잘림·가로 넘침 검사 — 실행: node tools/screen-fit-test.js </dev/null   (자료까지 넣어 보려면 JD_GIT=<jangdaejang-data gh-pages 저장소>)
   대표 12/18 17:37·19:04 '화면 오른쪽 글씨가 잘리는 것 같은 걸 내가 일일이 얘기하다 보면 지친다' → 대표보다 먼저 찾기.
   주요 화면(홈·지도·내 비서와 ⚙ 안 모든 칸·내 집·매물 가격 확인·전월세·청약·세금·대출·재개발·갈아타기·전체 메뉴·관심 단지)을
   휴대폰 360·390·412px 과 PC 1280px, 글자 크기 100%·130%·160%(모든 요소 글자를 배율로 키움 — 삼성 휴대폰 큰 글씨 대비)로 열고,
   숨은 칸(hidden)·접힌 칸(details)을 모두 펼친 뒤 예시 자료(관심 단지 6개·긴 단지 이름·기억 메모·맡긴 일·내 일정)를 넣고 봐요.
   잡는 것: ① 화면 오른쪽(왼쪽) 밖으로 나간 칸·단추·글자 ② 칸 안에서 글자가 잘림(overflow hidden 인데 내용이 더 넓음)
            ③ 단추 글자가 단추 밖으로 넘침(겹침) ④ 페이지 오류 ⑤ 지도 말풍선끼리 겹침(자료가 있을 때 — JD_GIT) ⑥ 숫자 하나가 두 줄로 쪼개짐
            ⑦ 짧은 단추 글자('닫기'·'오피스텔')가 두 줄로 쪼개짐 ⑧ 고르는 칸·날짜 칸이 너무 좁음(글자 안 보임 — 고르는 칸 글자가 … 로 잘리는 것은 주의로만).  의도된 가로 스크롤 줄(overflow-x auto/scroll 안)은 빼요.
   CI(시간 300초 안)에서는 360·412·1280px × 100%·160% 만, FULL=1 이면 360·390·412·1280 × 100·130·160% 전부.
   결과 원문: SCREEN_FIT_OUT(기본 /tmp/page-sweep/screen-fit.json) */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), JD = process.env.JD_GIT || '';
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('playwright 없음 — 화면 잘림 검사 건너뜀'); process.exit(0); }
const FULL = !!process.env.FULL;
const WIDTHS = (process.env.WIDTHS || (FULL ? '360,390,412,1280' : '360,412,1280')).split(',').map(Number);
const SCALES = (process.env.SCALES || (FULL ? '1,1.3,1.6' : '1,1.6')).split(',').map(Number);
const OUT = process.env.SCREEN_FIT_OUT || '/tmp/page-sweep/screen-fit.json';
const SHOTS = process.env.SCREEN_FIT_SHOTS || '';
const MUST_FIT = /(^|>)(button|a)[.#>]|(^|>)(button|a)$|jas-t|jas-h|h2-act/;   // 보통 글자에서 잘리면 안 되는 곳(단추·안내 띠 제목·홈 바로 가기 단추)
const ALWAYS_FIT = /mchip|#sbT/;   // + 내 비서 맨 위 설정 줄(#sbT '맞춤 소식: 받는 중 · 휴대폰 알림 꺼짐' — 12/29 큰 글씨에서 뒤 상태가 잘림)
// 큰 글씨(160%)에서도 … 로 잘리면 안 되는 짧은 단추(지도 왼쪽 위 '3.3㎡당 가격 기준' — 12/26 잘림 검사에서 찾음)
const MEMO = new Map();
const gs = f => { if (!JD) return null; if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const m = /^\/jangdaejang-data\/(.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(m[1])] || 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});

/* 예시 자료: 실제처럼(관심 단지 6개 — 긴 이름 포함, 기억 메모, 맡긴 일, 내 일정, 비서 이름) */
const NOW = Date.now();
const LONG = '힐스테이트 레이크송도 더테라스 센트럴파크 3단지';
const WATCH = [
  { sd: 's00', code: '11710', dong: '잠실동', apt: '잠실엘스', band: '84' },
  { sd: 's00', code: '28185', dong: '송도동', apt: LONG, band: '84' },
  { sd: 's00', code: '11680', dong: '대치동', apt: '래미안대치팰리스1단지', band: '114' },
  { sd: 's00', code: '41135', dong: '정자동', apt: '정자동 느티마을3단지(공무원아파트)', band: '59' },
  { sd: 's00', code: '26350', dong: '우동', apt: '해운대두산위브더제니스', band: '134' },
  { sd: 's00', code: '30200', dong: '도룡동', apt: '스마트시티5단지', band: '102' }
];
const SEED = {
  jdj_watch: JSON.stringify(WATCH),
  jdj_amem: JSON.stringify({ v: 1, on: '2026-12-01', no: '', it: [
    { k: 'note', id: 'n1', f: 'sit', t: '무주택 7년차, 맞벌이, 전세 만기가 내년 6월이라 그 전에 경기 남부 84㎡ 매수를 생각 중', src: '2026-12-17', at: NOW - 3e5 },
    { k: 'note', id: 'n2', f: 'budget', t: '예산은 자기 돈 3억 + 대출 4억 정도', src: '2026-12-18', at: NOW - 2e5 },
    { k: 'note', id: 'n3', f: 'date', t: '전세 만기', src: '2026-12-18', d: '2027-06-30', at: NOW - 1e5 }
  ].concat(WATCH.map((w, i) => Object.assign({ k: 'watch', at: NOW - i * 1e4 }, w)), WATCH.slice(0, 3).map((w, i) => Object.assign({ k: 'search', at: NOW - i * 2e4 }, w)), [{ k: 'area', g: '41135', n: '성남시 분당구', at: NOW }]) }),
  jdj_asst: JSON.stringify({ areas: [{ g: '41135', n: '성남시 분당구', sd: '경기' }, { g: '28185', n: '인천 연수구', sd: '인천' }, { g: '11710', n: '송파구', sd: '서울' }], topics: ['buy', 'jeonse', 'cy', 'tax', 'loan', 'redev', 'land'], apts: WATCH.map(w => w.apt), allApts: true, t: '2026-12-18' }),
  jdj_asst_plan: JSON.stringify([{ id: 'p1', d: '2027-01-15', k: 'contract', g: '41135', n: '성남시 분당구', t: '정자동 아파트 매매 계약', done: [] }, { id: 'p2', d: '2027-06-30', k: 'jeonse', g: '11710', n: '송파구', t: '지금 집 전세 만기', done: [0] }]),
  jdj_tasks: JSON.stringify([{ id: 't1', k: 'brief', at: NOW - 864e5 }, { id: 't2', k: 'cyweek', at: NOW - 864e5 }, { id: 't3', k: 'q', q: '잠실엘스 84㎡를 15억에 사면 대출은 얼마까지 나오고 한 달 이자는 얼마인지 다시 계산해 주세요', every: 'week', at: NOW - 864e5, last: { t: '대출 한도 약 6억, 한 달 이자 약 210만 원(금리 4.2% 기준)', at: NOW - 3600e3 } }]),
  jdj_asst_name: JSON.stringify({ n: '든든한집사도우미' }),
  jdj_nick: '용석'
};

/* 화면: [이름, 주소, 화면에서 더 펼칠 것(선택)] */
const PAGES = [
  ['홈', ''], ['지도', 'map/'], ['지도 상가·건물', 'map/?k=bld'],
  ['내 비서(⚙ 모든 칸 펼침)', 'assistant/'],
  ['내 집', 'mine/'], ['매물 가격 확인', 'check/'], ['전월세', 'jeonse/'], ['청약', 'chungyak/'], ['세금', 'tax/'], ['대출', 'loan/'],
  ['재개발', 'villa/zone/'], ['갈아타기(매매)', 'switch/'], ['갈아타기', 'switch/timing/'], ['전체 메뉴', 'all/'], ['관심 단지', 'my/watch/']
].filter(x => fs.existsSync(path.join(ROOT, x[1].split('?')[0], 'index.html'))).filter(x => !process.env.ONLY || process.env.ONLY.split('|').some(k => x[0].includes(k) || x[1] === k));

const { EXPAND, MEASURE } = require('./screen-fit-core');

const sleep = ms => new Promise(ok => setTimeout(ok, ms));
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const P = srv.address().port, br = await pw.chromium.launch(), out = [];
  const T0 = Date.now();
  for (const w of WIDTHS) {
    const mob = w < 900;
    const ctx = await br.newContext({ viewport: { width: w, height: mob ? 800 : 900 }, locale: 'ko-KR', isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(s => { try { for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {} }, SEED);
    for (const [name, url] of PAGES) {
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(`http://127.0.0.1:${P}/jangdaejang-calc/${url}`, { waitUntil: 'load', timeout: 20000 }).catch(e => errs.push('열기 실패 ' + e.message.slice(0, 60)));
      await sleep(JD ? 1500 : 700);
      await p.evaluate(EXPAND).catch(() => {}); await sleep(300);
      await p.evaluate(EXPAND).catch(() => {}); await sleep(200);
      /* 원래 글자 크기 기억(이후 배율은 원래 값 × 배율 — 겹쳐 커지지 않게) */
      await p.evaluate(() => { document.querySelectorAll('body, body *').forEach(e => { e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; }); }).catch(() => {});
      for (const sc of SCALES) {
        await p.evaluate(sc => { document.querySelectorAll('body, body *').forEach(e => { if (e.__fs0 === undefined) e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; if (e.__fs0) e.style.setProperty('font-size', (e.__fs0 * sc) + 'px', 'important'); }); }, sc).catch(() => {});
        /* 글자 크기에 맞춰 다시 배치하는 화면 코드(머리줄 맞춤 등)가 다시 재도록 */
        await p.evaluate(() => { window.dispatchEvent(new Event('resize')); }).catch(() => {});
        await sleep(400);
        /* 다시 그리며 새로 생긴 칸(지도 말풍선 등)도 같은 배율로 — #930 독립 QA: 새 말풍선이 보통 글자로 남아 겹침을 덜 잡음 */
        await p.evaluate(sc => { document.querySelectorAll('body, body *').forEach(e => { if (e.__fs0 === undefined) { e.__fs0 = parseFloat(getComputedStyle(e).fontSize) || 0; if (e.__fs0) e.style.setProperty('font-size', (e.__fs0 * sc) + 'px', 'important'); } }); }, sc).catch(() => {});
        await sleep(150);
        const m = await p.evaluate(MEASURE, w).catch(e => ({ W: w, warns: [], fails: [{ t: '④ 검사 오류', txt: e.message.slice(0, 80) }] }));
        /* 12/23: 보통 글자(100%) 휴대폰에서 안내 띠 제목·단추 글자가 '…'로 잘리면 실패(대표가 보는 그대로 잘림) — 긴 단지 이름 목록(.nm) 같은 의도된 줄임은 주의로 둠 */
        if (sc === 1 && w < 600) for (let i = m.warns.length - 1; i >= 0; i--) { const f = m.warns[i]; if (/… 표시/.test(f.t) && MUST_FIT.test(f.el)) { m.fails.push(Object.assign({}, f, { t: '② 보통 글자인데 단추·안내 제목이 … 로 잘림' })); m.warns.splice(i, 1); } }
        for (let i = m.warns.length - 1; i >= 0; i--) { const f = m.warns[i]; if (/… 표시/.test(f.t) && ALWAYS_FIT.test(f.el)) { m.fails.push(Object.assign({}, f, { t: '② 큰 글씨에서도 다 보여야 하는 짧은 단추가 … 로 잘림' })); m.warns.splice(i, 1); } }
        const rec = { page: name, url, w, scale: sc, W: m.W, docSW: m.docSW, fails: m.fails, warns: m.warns, errs: errs.slice(0, 3) };
        out.push(rec);
        if (SHOTS && m.fails.length) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${(url || 'home').replace(/[\/?=]+/g, '_')}-${w}-${Math.round(sc * 100)}.png`), fullPage: true }).catch(() => {}); }
        process.stdout.write(m.fails.length ? '✗' : '✓');
      }
      await p.close();
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  const hard = out.filter(r => r.fails.some(f => !/④/.test(f.t)));
  console.log(`\n화면 잘림 검사: ${PAGES.length}화면 × 폭 ${WIDTHS.join('·')} × 글자 ${SCALES.map(s => Math.round(s * 100) + '%').join('·')} = ${out.length}가지 중 문제 ${hard.length}가지 (${Math.round((Date.now() - T0) / 1000)}초)`);
  const seen = new Set();
  for (const r of hard) for (const f of r.fails) { if (/④/.test(f.t)) continue; const k = r.page + '|' + f.t + '|' + f.el; if (seen.has(k)) continue; seen.add(k);
    console.log(`  실패: [${r.page} ${r.w}px 글자 ${Math.round(r.scale * 100)}%] ${f.t} ${f.el} "${f.txt}" ${f.box != null ? '글 끝 ' + f.right + ' / 칸 끝 ' + f.box + 'px' : f.right != null ? '오른쪽 끝 ' + f.right + ' / 화면 ' + f.W + 'px' : f.ox != null ? '겹친 폭 ' + f.ox + '×' + f.oy + 'px' : '글 ' + f.sh + '/단추 ' + f.ch + 'px'}`); }
  const wc = {}; out.forEach(r => (r.warns || []).forEach(f => { const k = r.page + ' ' + f.el + ' "' + f.txt + '"'; wc[k] = (wc[k] || 0) + 1; }));
  const wk = Object.keys(wc); if (wk.length) console.log(`  (주의 — 실패로 세지 않음) 글자 잘림(…)·기호 단추 ${wk.length}곳:`, wk.slice(0, 8).join(' / '));
  const pe = out.filter(r => r.errs.length); if (pe.length) console.log('  (참고) 페이지 오류:', [...new Set(pe.map(r => r.page + ': ' + r.errs[0].slice(0, 80)))].slice(0, 6).join(' / '));
  process.exit(hard.length ? 1 : 0);
})();
