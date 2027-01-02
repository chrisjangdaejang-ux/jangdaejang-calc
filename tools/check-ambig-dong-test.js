/* 매물 가격 확인: 시·군·구 없이 동만 쓴 글이 다른 지역 같은 동 이름 단지를 놓치지 않는지 — 실행: node tools/check-ambig-dong-test.js </dev/null
   화면 실사용 시험 12/19(tools/page-sweep/check-sweep.js 씨앗 2026-12-19): '목동 평화 전용 67㎡ 7층 1억 2,400'(대전 중구 목동 평화)
   → 이름 찾기가 서울 단지만 줘서 서울 양천구 목동 쪽을 골라 '최근 거래보다 약 92% 낮은 편'. 고침: 글에 시·군·구·시·도가 없고 동만 있으면
   전국 가벼운 단지 목록에서도 같은 동·이름 단지를 찾아 후보에 넣어요(그 동에 같은 이름이 둘 이상이면 바로 고르지 않고 후보를 보여 줌).
   ① 코드 확인  ② (JD_GIT=<jangdaejang-data gh-pages 저장소> 가 있으면) 실제 화면에서 대전 중구 목동 평화를 찾는지 */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), JD = process.env.JD_GIT || '';
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got)); } };
const html = fs.readFileSync(path.join(ROOT, 'check/index.html'), 'utf8');
check('동만 쓴 글(시·군·구·시·도 없음)도 전국 목록에서 같은 동·이름 단지를 더 찾음', /if \(\(dong \|\| sgg\) && \(!byKey\.size \|\| \(dong && !sgg && !sido\) \|\| \(locationHint\.name && !exactIn\)\)\) \{/.test(html));
check('이미 찾은 단지가 있으면 다른 시·군·구의 이름이 똑같은 단지만 더함(같은 동네 비슷한 이름은 안 더함 · 12/24 괄호만 다른 같은 이름 단지는 같은 시·군·구도)', /\.filter\(d => !wideOnly \|\| \(normN\(d\.apt\) === normN\(locationHint\.name\) && \(!haveCodes\.has\(d\.code\) \|\| !exactIn \|\| \/\\\(\/\.test\(d\.apt\)\)\)\)/.test(html));
check('그 동 안 이름 맞는 단지가 하나 또는 글과 똑같은 이름이 하나일 때만 바로 고름', /let selected = selectionIsClear \? list\[0\] : inReg\.length === 1 \? inReg\[0\] : exact\.length === 1 \? exact\[0\] : null;/.test(html));
check('오피스텔·빌라 글: 시·군·구 없이 동만 쓰면 그 동이 있는 시·군·구를 찾음(12/21)', /if \(!g && p\.dong\) \{ fd = await sggFromDong\(p\.dong, text\); g = fd\.g; \}/.test(html));
console.log(`동만 쓴 글 지역 찾기 코드 확인: ${pass}개 통과, ${fail}개 실패`);
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!JD || !pw) { require('./verdict.js').unknown('browser', JD ? 'playwright 없음' : '실제 화면 확인에 쓸 자료 저장소(JD_GIT) 없음'); process.exit(fail ? 1 : 0); }
const gs = f => { for (const ref of ['FETCH_HEAD', 'HEAD']) { try { return execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) {} } return null; };
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), m = /^\/jangdaejang-data\/(.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
srv.listen(0, '127.0.0.1', async () => {
  const br = await pw.chromium.launch(), ctx = await br.newContext({ viewport: { width: 360, height: 800 }, locale: 'ko-KR', serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/check/`, { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.fill('textarea', '목동 평화 전용 67㎡ 7층 1억 2,400'); await p.click('#pread');
  await p.waitForFunction(() => document.querySelector('#dres button[data-i]') || !document.getElementById('formBox').hidden, null, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const s = await p.evaluate(() => ({ c: [...document.querySelectorAll('#dres button[data-i]')].map(b => b.innerText.replace(/\s+/g, ' ')), form: !document.getElementById('formBox').hidden, where: ((document.querySelector('#formBox b + small') || {}).textContent || '').trim() }));
  check('대전 중구 목동 평화가 후보(또는 고른 단지)에 있음', s.c.some(t => /^평화/.test(t) && /중구 목동/.test(t)) || (s.form && /중구 목동/.test(s.where)), s);
  check('서울 양천구 목동 쪽을 평화로 잘못 고르지 않음', !(s.form && /양천구/.test(s.where)), s);
  for (const [t, want] of [['[화정동] 대송현대2 22평 13/23층 급매 1억 1,900 융자없음', '대송현대2'], ['화원읍 성산리 화원삼주타운 30평 1억 5,100', '화원삼주타운'], ['신정동 푸른마을4 전용 85㎡ 14층 8억 3,500', '푸른마을4']]) {
    await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/check/`, { waitUntil: 'load' }); await p.waitForTimeout(500);
    await p.fill('textarea', t); await p.click('#pread');
    await p.waitForFunction(() => !document.getElementById('formBox').hidden || document.querySelector('#dres button[data-i]'), null, { timeout: 25000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const g = await p.evaluate(() => ({ form: !document.getElementById('formBox').hidden, head: ((document.querySelector('#formBox b') || {}).textContent || '').trim() }));
    check(`글과 똑같은 이름(${want})을 바로 고름(비슷한 이름 단지가 같은 동에 있어도)`, g.form && g.head === want, g);
  }
  /* 화면 실사용 시험 12/20·12/21: 동만 쓴 오피스텔 글 — 한 곳이면 그 시·군·구, 두 곳(반곡동 = 세종·원주)이면 어디인지 알려 주고 물음 */
  for (const [t, re, nm] of [['삼도이동 오피스텔 진아타워 7층 8,700만원', /제주시/, '한 곳(제주시)'], ['반곡동 오피스텔 골든스퀘어2차 5층 10,700만원', null, '두 곳(세종·원주)']]) {
    await p.goto(`http://127.0.0.1:${srv.address().port}/jangdaejang-calc/check/`, { waitUntil: 'load' }); await p.waitForTimeout(500);
    await p.fill('textarea', t); await p.click('#pread'); await p.waitForTimeout(3500);
    const g = await p.evaluate(() => { const s = document.getElementById('rSgg'); return { sgg: s && s.selectedIndex >= 0 ? s.options[s.selectedIndex].text : '', msg: ((document.getElementById('msg') || {}).innerText || '') }; });
    if (re) check(`동만 쓴 오피스텔 글 ${nm}: 시·군·구를 골라 둠`, re.test(g.sgg), g);
    else check(`동만 쓴 오피스텔 글 ${nm}: 두 시·군·구 이름을 알려 줌`, /원주시/.test(g.msg) && /세종/.test(g.msg), g);
  }
  await br.close(); srv.close();
  console.log(`동만 쓴 글 지역 찾기(코드+화면): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
});
