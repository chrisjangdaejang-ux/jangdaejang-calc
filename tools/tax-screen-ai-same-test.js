/* 세금 입력 화면 = AI 도구 같은 결과(메인 12/26 '입력 화면과 AI 답이 같은 정보로 같은 결과') — 실행: node tools/tax-screen-ai-same-test.js </dev/null
   ① 양도세 '신고 시점' 칸(2026년 안 / 2027년 이후 / 모름) = transfer_tax file_after n / y / 없음  (부칙 제14조 제2항, #742 C·D)
   ② 종부세 '2028년분 보기' = comp_tax year 2028 (1주택 실거주·거주 기간, 2주택 사는 집)
   화면 412·1440 에서 금액 글자를 읽어 도구 값과 비교 · 가로 넘침·스크립트 오류 없음 */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
const T = require(path.join(ROOT, 'tax/tax-engine.js')), AT = require(path.join(ROOT, 'assets/assistant-tools.js'));
let pass = 0, fail = 0; const check = (n, ok, got) => { if (ok) { pass++; if (process.env.JDJ_VERBOSE) console.log('  통과:', n); } else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const cm = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');   // node 의 ICU 유무와 관계없이 천 단위 쉼표
const krw = w => { w = Math.round(w / 1e4); if (!w) return '0원'; const e = Math.floor(w / 1e4), m = w % 1e4; return (e ? cm(e) + '억' + (m ? ' ' : '') : '') + (m ? cm(m) + '만' : '') + ' 원'; };   // tax-ui krw 와 같음
const E = { T, today: '2026-12-26', ADJ: { isAdjusted: () => true, info: () => ({}) } };
const tool = async (name, args) => { const c = { id: 'x', tool: name, args }, ck = AT.checkCall(c); if (!ck.ok) throw new Error(JSON.stringify(ck)); return AT.run(c, E); };
const nz = t => String(t || '').replace(/[\u2060\u00a0\u200b\u202f]/g, m => m === '\u2060' || m === '\u200b' ? '' : ' ').trim();   // 화면 글자 다듬기(숫자·단위 사이 줄바꿈 막는 보이지 않는 글자)
let pw = null; try { pw = require('playwright'); } catch (e) { try { pw = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright'); } catch (e2) {} }
if (pw) { try { if (!fs.existsSync(pw.chromium.executablePath())) pw = null; } catch (e) { pw = null; } }   // playwright 만 있고 브라우저 파일이 없으면 = 건너뜀
/* 브라우저 시험을 건너뛴 것이 통과로 보이지 않게(#742 8104572585): 분명히 '건너뜀'이라고 쓰고(GitHub 에선 노란 경고 표시), JDJ_REQUIRE_BROWSER=1 이면 실패로 끝냄 */
if (!pw) { const m = 'tax-screen-ai-same: ⚠ 화면 시험 건너뜀 — 브라우저(playwright·chromium)가 없어 412·1440 화면 시험을 하지 않았어요(통과 아님)'; console.log(m); if (process.env.GITHUB_ACTIONS) console.log('::warning title=세금 화면 시험 건너뜀::' + m); process.exit(process.env.JDJ_REQUIRE_BROWSER === '1' ? 1 : 0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/tax/`;
  const br = await pw.chromium.launch();
  try {
    /* 도구 값 */
    const cg = {}; for (const fa of ['n', 'y', null]) { const r = await tool('transfer_tax', Object.assign({ acq: '2020-01-01', acqp: 50000, salep: 80000, hh: 2, rs_months: 0, code: '11680', gu: '강남구', sale_date: '2026-11-15', exp: 0 }, fa ? { file_after: fa } : {})); cg[fa || 'u'] = r.value; }
    const c8one = (await tool('comp_tax', { price: 400000, year: 2028, resident: 'y', age: 50, years: 15, resid_years: 1 })).value;
    const c8two = (await tool('comp_tax', { prices: '50000,50000', year: 2028, resid_idx: 1 })).value;
    check('도구 기대값: 2026 신고 167,871,000 · 2027 신고 118,783,500 · 모름 = 2026 + alt', cg.n.total_won === 167871000 && cg.y.total_won === 118783500 && cg.u.total_won === 167871000 && cg.u.alt.total === 118783500);
    for (const W of [412, 1440]) {
      const ctx = await br.newContext({ viewport: { width: W, height: 900 }, isMobile: W < 900, locale: 'ko-KR', serviceWorkers: 'block' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      /* ① 양도세: 주소로 미리 넣기(fa=신고 시점) → 화면 계산 */
      for (const [fa, key] of [['before', 'n'], ['after', 'y'], ['unknown', 'u']]) {
        await p.goto(base + '?r=' + Math.random().toString(36).slice(2) + '#cgt;sd=서울;gu=강남구;ad=2020-01-01;ap=50000;sp=80000;rm=0;hs=2;sd2=2026-11-15;fa=' + fa, { waitUntil: 'load' });
        await p.waitForTimeout(500);
        await p.evaluate(() => { document.getElementById('expenses').value = '0'; });
        await p.evaluate(() => document.getElementById('cgtEdit').click());
        for (let i = 0; i < 12 && await p.isVisible('#wiz'); i++) { await p.click('#wNext'); await p.waitForTimeout(150); }
        await p.evaluate(() => document.querySelectorAll('#cgtRes details').forEach(d => d.open = true));
        const big = nz(await p.textContent('#cgtRes .big')), txt = nz(await p.innerText('#cgtRes'));
        check(`① ${W}px 신고 시점 '${fa}' → 화면 ${big} = 도구 ${krw(cg[key].total_won)}`, big === krw(cg[key].total_won), big);
        if (key === 'u') check(`① ${W}px 모름이면 맨 위 '조건별 결과' + 두 금액(2027년 이후 신고 ${krw(cg.u.alt.total)})`, /^조건별 결과/.test(txt) && txt.indexOf(krw(cg.u.alt.total)) >= 0 && /2027년 1월 1일 이후/.test(txt));
        if (key === 'y') check(`① ${W}px 2027년 이후 신고면 계산 과정에 부칙 제14조 제2항`, /부칙 제14조 제2항/.test(txt));
      }
      /* 신고 시점 질문은 2026.5.10~12.31 다주택만 */
      await p.goto(base + '?r=' + Math.random().toString(36).slice(2) + '#cgt;sd=서울;gu=강남구;ad=2020-01-01;ap=50000;sp=80000;rm=0;hs=1;sd2=2026-11-15', { waitUntil: 'load' }); await p.waitForTimeout(400);
      await p.evaluate(() => document.getElementById('cgtEdit').click());
      let sawFile = false; for (let i = 0; i < 12 && await p.isVisible('#wiz'); i++) { if (await p.isVisible('#oFile')) sawFile = true; await p.click('#wNext'); await p.waitForTimeout(120); }
      check(`① ${W}px 1주택은 신고 시점을 묻지 않음`, !sawFile);
      /* ② 종부세 2028년분 보기 */
      const cpt = async (prices, one, age, years, resid) => {
        await p.goto(base + '?r=' + Math.random().toString(36).slice(2) + '#cpt', { waitUntil: 'load' }); await p.waitForTimeout(400);
        await p.click('#cWiz .opts[data-key=owner] .opt'); await p.waitForTimeout(200);
        for (let i = 0; i < prices.length; i++) { if (i) { await p.click('#cAdd'); await p.waitForTimeout(80); } await p.locator('#cList input').nth(i).fill(prices[i].toLocaleString('ko-KR')); }
        await p.click('#cWiz .wnext'); await p.waitForTimeout(200);
        if (one) { await p.click('#cWiz .opts[data-key=cOne] .opt[data-v=y]'); await p.waitForTimeout(300); await p.fill('#cAge', String(age)); await p.fill('#cYears', String(years)); await p.fill('#cResid', String(resid)); await p.click('#cWiz .wnext'); await p.waitForTimeout(200); }
        await p.click('#cWiz .wnext'); await p.waitForTimeout(400);
        await p.evaluate(() => document.querySelectorAll('#cRes details.nx28').forEach(d => d.open = true));
        return nz(await p.innerText('#cRes .nx28'));
      };
      let t8 = await cpt([400000], true, 50, 15, 1);
      check(`② ${W}px 1주택 40억·50세·보유 15년·거주 1년 2028년분(실제로 살면) = 도구 ${krw(c8one.total_won)}`, t8.indexOf('실제로 살면 (공제 14억)\t적어도 ' + krw(c8one.total_won)) >= 0, t8.slice(0, 300));
      check(`② ${W}px 2028년분 보기에 왜 달라지는지 도움말`, /2028년분부터는 집 수와 관계없이/.test(t8));
      t8 = await cpt([50000, 50000], false);
      check(`② ${W}px 2주택 5억·5억(모름 — 조건별) 1번 집 거주 2028년분 = 도구 ${krw(c8two.total_won)}`, t8.indexOf('1번 집(5억 원)에 살면\t적어도 ' + krw(c8two.total_won)) >= 0 || t8.indexOf('1번 집(5억 원)에 살면\t약 ' + krw(c8two.total_won)) >= 0, t8.slice(0, 300));
      /* G: 5억·10억 2주택 — [실제로 사는 집] 2번 집 = 도구 resid_idx 2(2,570,254원) · 모름이면 조건별(집마다) */
      const g2 = (await tool('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 2 })).value.total_won;
      const cptSel = async (sel) => {
        await p.goto(base + '?r=' + Math.random().toString(36).slice(2) + '#cpt', { waitUntil: 'load' }); await p.waitForTimeout(400);
        await p.click('#cWiz .opts[data-key=owner] .opt'); await p.waitForTimeout(200);
        await p.locator('#cList input').nth(0).fill('50,000'); await p.click('#cAdd'); await p.waitForTimeout(80); await p.locator('#cList input').nth(1).fill('100,000');
        if (sel != null) await p.selectOption('#cResIdx', sel === '0' ? 'none' : { label: sel + '번 집' });
        await p.click('#cWiz .wnext'); await p.waitForTimeout(200); await p.click('#cWiz .wnext'); await p.waitForTimeout(400);
        return nz(await p.innerText('#cRes .nx27'));
      };
      let tg = await cptSel('2');
      check(`G ${W}px [실제로 사는 집] 2번 → 2027년분 ${krw(g2)}(도구와 같음)`, tg.indexOf('2번 집(10억 원)에 살면\t적어도 ' + krw(g2)) >= 0 && !/조건별 결과/.test(tg), tg.slice(0, 300));
      tg = await cptSel(null);
      check(`G ${W}px 모름이면 맨 위 '조건별 결과' + 1번·2번 집 모두`, /^2027년 종부세는[^\n]*\n+조건별 결과/.test(tg) && tg.indexOf('1번 집(5억 원)에 살면') >= 0 && tg.indexOf('2번 집(10억 원)에 살면\t적어도 ' + krw(g2)) >= 0, tg.slice(0, 300));
      /* K·L: 입력을 고치는 순서(빈 줄·빼기)에서도 사는 집이 다른 집으로 바뀌지 않음 */
      const g5 = (await tool('comp_tax', { prices: '50000,100000', year: 2027, resid_idx: 1 })).value.total_won;
      const tl = (await tool('comp_tax', { prices: '100000,150000', year: 2027, resid_idx: 1 })).value.total_won;
      const cpOpen = async () => { await p.goto(base + '?r=' + Math.random().toString(36).slice(2) + '#cpt', { waitUntil: 'load' }); await p.waitForTimeout(400); await p.click('#cWiz .opts[data-key=owner] .opt'); await p.waitForTimeout(200); };
      const cpRun = async () => { await p.click('#cWiz .wnext'); await p.waitForTimeout(250); const err = nz(await p.textContent('#cWiz .err.werr')); if (err) return { err }; await p.click('#cWiz .wnext'); await p.waitForTimeout(400); return { txt: nz(await p.innerText('#cRes .nx27')) }; };
      // K: [빈칸, 5억, 10억] + 2번 집(5억) 선택 → 계산 전에 빈 줄을 고치라고 함 · 빈 줄을 빼면 5억 집 그대로
      await cpOpen(); await p.click('#cAdd'); await p.click('#cAdd'); await p.waitForTimeout(80);
      await p.locator('#cList input').nth(1).fill('50,000'); await p.locator('#cList input').nth(2).fill('100,000');
      await p.selectOption('#cResIdx', { label: '2번 집' });
      let k1 = await cpRun();
      check(`K ${W}px 빈 줄이 있으면 계산 전에 고치라고 함`, k1.err && /비어 있는 줄/.test(k1.err), k1);
      await p.locator('#cList .box').nth(0).locator('button').click(); await p.waitForTimeout(150);
      k1 = await cpRun();
      check(`K ${W}px 빈 줄을 빼면 고른 5억 집 그대로 → ${krw(g5)}(도구와 같음)`, k1.txt && k1.txt.indexOf('1번 집(5억 원)에 살면\t적어도 ' + krw(g5)) >= 0 && !/조건별 결과/.test(k1.txt), k1);
      // L: [5억, 10억, 15억] 2번(10억) 선택 → 1번(5억) 빼기 → 10억 집이 그대로 사는 집(새 1번)
      await cpOpen(); await p.click('#cAdd'); await p.click('#cAdd'); await p.waitForTimeout(80);
      for (const [i, v] of [[0, '50,000'], [1, '100,000'], [2, '150,000']]) await p.locator('#cList input').nth(i).fill(v);
      await p.selectOption('#cResIdx', { label: '2번 집' });
      await p.locator('#cList .box').nth(0).locator('button').click(); await p.waitForTimeout(150);
      const selLabel = await p.$eval('#cResIdx', s => s.options[s.selectedIndex].textContent);
      let l1 = await cpRun();
      check(`L ${W}px 다른 집을 빼도 고른 10억 집 그대로(이제 1번) → ${krw(tl)}`, selLabel === '1번 집' && l1.txt && l1.txt.indexOf('1번 집(10억 원)에 살면\t적어도 ' + krw(tl)) >= 0, [selLabel, l1]);
      // L2: 사는 집으로 고른 집을 빼면 '모름'으로 돌아가고 다시 고르라고 알림
      await cpOpen(); await p.click('#cAdd'); await p.waitForTimeout(80);
      await p.locator('#cList input').nth(0).fill('50,000'); await p.locator('#cList input').nth(1).fill('100,000'); await p.click('#cAdd'); await p.locator('#cList input').nth(2).fill('150,000');
      await p.selectOption('#cResIdx', { label: '2번 집' });
      await p.locator('#cList .box').nth(1).locator('button').click(); await p.waitForTimeout(150);
      const v2 = await p.$eval('#cResIdx', s => s.value), note = nz(await p.textContent('#cResNote'));
      check(`L ${W}px 사는 집을 빼면 다른 집으로 옮기지 않고 '다시 골라 주세요' + 알림`, v2 === 're' && /다시 골라/.test(note), [v2, note]);
      let l2 = await cpRun();
      check(`L ${W}px 다시 고르기 전에는 계산하지 않음`, l2.err && /다시 골라/.test(l2.err), l2);
      await p.selectOption('#cResIdx', '');   // 모름
      l2 = await cpRun();
      check(`L ${W}px '모름'을 고르면 남은 5억·15억 집으로 조건별 결과`, l2.txt && /조건별 결과/.test(l2.txt) && l2.txt.indexOf('1번 집(5억 원)에 살면') >= 0 && l2.txt.indexOf('2번 집(15억 원)에 살면') >= 0 && l2.txt.indexOf('10억 원') < 0, l2);
      // K2: 0원으로 넣은 줄도 빈 줄로 보고 고치라고 함
      await cpOpen(); await p.click('#cAdd'); await p.waitForTimeout(80);
      await p.locator('#cList input').nth(0).fill('0'); await p.locator('#cList input').nth(1).fill('100,000');
      const k2 = await cpRun();
      check(`K ${W}px 0원 줄도 계산 전에 고치라고 함`, k2.err && /비어 있는 줄/.test(k2.err), k2);
      // 공유 주소(snap→restore): 1번 집을 뺀 뒤 고른 집(10억)을 새 화면에서도 같은 집으로
      await cpOpen(); await p.click('#cAdd'); await p.click('#cAdd'); await p.waitForTimeout(80);
      for (const [i, v] of [[0, '50,000'], [1, '100,000'], [2, '150,000']]) await p.locator('#cList input').nth(i).fill(v);
      await p.locator('#cList .box').nth(0).locator('button').click(); await p.waitForTimeout(100);
      await p.selectOption('#cResIdx', { label: '1번 집' });   // 10억 집
      const snapD = await p.evaluate(() => JSON.parse(JSON.stringify(window.JDJ_TAXUI.snap('cpt'))));
      await p.goto(base + '?r=' + Math.random().toString(36).slice(2), { waitUntil: 'load' }); await p.waitForTimeout(400);
      await p.evaluate(d => window.JDJ_TAXUI.restore(d), snapD); await p.waitForTimeout(400);
      const rsL = await p.$eval('#cResIdx', s => s.options[s.selectedIndex].textContent), rsT = nz(await p.innerText('#cRes .nx27').catch(() => ''));
      check(`공유 주소 ${W}px 다시 열어도 고른 10억 집 그대로 → ${krw(tl)}`, rsL === '1번 집' && rsT.indexOf('1번 집(10억 원)에 살면\t적어도 ' + krw(tl)) >= 0, [rsL, rsT.slice(0, 200), snapD.ri]);
      check(`${W}px 가로 넘침 없음`, (await p.evaluate(() => document.documentElement.scrollWidth)) <= W);
      check(`${W}px 스크립트 오류 없음`, !errs.length, errs);
      await ctx.close();
    }
  } catch (e) { fail++; console.log('  실패: 예외', e.message); }
  await br.close(); srv.close();
  console.log(`tax-screen-ai-same: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
});
