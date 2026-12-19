// '내가 뗀 등기부 올리기'·내 비서 PDF 첨부 — 휴대폰에서 등기부 PDF가 항상 "PDF를 열지 못했어요"로 실패하던 문제(대표 12/19 재지적) 재발 방지
// 원인: pdf.js 6.2.108 의 getTextContent 가 ReadableStream 을 'for await' 로 돌림 → 크로미움 123 이하(2024년 4월 이전 Chrome·삼성 인터넷 26 이하 등)는
//       "is not async iterable" 오류 → 모든 실패를 한 문장으로 뭉쳐 보여 줌. 고침: 불러오기 전에 ReadableStream async iterator 를 채워 넣음(polyRS) + 실패 종류별 안내·익명 집계.
// ① 코드 확인 ② Node 에서 오래된 브라우저 흉내(ReadableStream async iterator 지움)로 암호(소유자 비밀번호만) 걸린 한글 등기부 PDF 실제 읽기
// ③ (playwright 가 있으면) 휴대폰 화면에서 파일 종류가 빈 값으로 오는 경우까지 올려 보기
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };
const FX = f => new Uint8Array(fs.readFileSync(path.join(ROOT, 'tools/fixtures', f)));

/* ① 코드 */
const RU = read('assets/reg-upload.js'), DR = read('assets/doc-read.js'), SW = read('sw.js');
check('① reg-upload: pdf.js 부르기 전에 ReadableStream 보충(polyRS)', /function polyRS\(\)/.test(RU) && /function pdfjs\(base\) \{\s*polyRS\(\);/.test(RU));
check('① doc-read(내 비서 첨부)도 같은 보충', /function polyRS\(\)/.test(DR) && /function pdfjs\(base\) \{\s*polyRS\(\);/.test(DR));
check('① 실패를 한 문장으로 뭉치지 않음(옛 문장 없음)', !/비밀번호가 걸려 있거나 손상된 파일일 수 있어요/.test(RU));
['notpdf', 'lib', 'password', 'broken', 'text', 'image', 'notreg'].forEach(c => check('① 실패 안내 종류: ' + c, new RegExp('\\b' + c + ": '").test(RU)));
check('① 읽기 도구 못 불러옴 → 새로고침 안내', /lib: '이 휴대폰 브라우저에서 PDF 읽기 도구를 불러오지 못했어요[^']*새로고침/.test(RU));
check('① 실패 종류만 익명 집계(파일 내용·이름 없음)', /jdjStat\('feature_use', \{ feature: 'regup_err_' \+ code \}\)/.test(RU) && !/jdjStat\([^)]*(f\.name|text|buf)/.test(RU));
check('① 휴대폰 파일 고르기: 종류가 octet-stream 으로 와도 고를 수 있음(내용 %PDF- 로 확인)', /accept="application\/pdf,\.pdf,application\/octet-stream"/.test(RU) && /const isPdf = buf =>/.test(RU));
check('① 휴대폰에서 받는 방법 안내(PHONE_STEPS)', /const PHONE_STEPS = \[/.test(RU) && /PHONE_STEPS\.map/.test(RU));
check('① 파일은 서버로 보내지 않음', !/fetch\(|XMLHttpRequest|sendBeacon/.test(RU) && !/fetch\(|XMLHttpRequest|sendBeacon/.test(DR));
check('① 서비스 워커·화면이 새 파일(reg-upload v2·doc-read v2)', /reg-upload\.js\?v=2/.test(SW) && /doc-read\.js\?v=2/.test(SW) && /reg-upload\.js\?v=2/.test(read('jeonse/safety/index.html')) && /reg-upload\.js\?v=2/.test(read('assets/doc-attach.js')));
check('① 전세 안전 점검 등기부 칸에 바로가기 자리(id="regup")', /<div id="regup"/.test(read('jeonse/safety/index.html')));

/* ② Node 에서 실제로 읽기(오래된 브라우저 흉내) */
(async () => {
  global.window = global;
  global.DOMMatrix = global.DOMMatrix || class DOMMatrix {};      // 글자 읽기에는 그림 도구가 필요 없어요(Node 경고만 막음)
  global.Path2D = global.Path2D || class Path2D {};
  const RS = global.ReadableStream;
  const hadIt = !!(RS && RS.prototype[Symbol.asyncIterator]);
  if (RS) { delete RS.prototype[Symbol.asyncIterator]; delete RS.prototype.values; }
  const warn = console.warn, log = console.log; console.warn = () => {};
  const quietLog = (...a) => { if (!/^Warning:/.test(String(a[0]))) log(...a); }; console.log = quietLog;
  const G = require('../assets/guard-core.js');
  require('../assets/reg-upload.js');
  const R = window.JDJ_REGUP, base = ROOT + '/';
  try {
    // 고치기 전 모습 그대로 재현: 보충 없이 getTextContent → 'not async iterable'
    if (hadIt) {
      const m = await import(path.join(ROOT, 'assets/vendor/pdfjs/pdf.min.mjs')); m.GlobalWorkerOptions.workerSrc = base + 'assets/vendor/pdfjs/pdf.worker.min.mjs';
      const doc = await m.getDocument({ data: FX('reg-sample-a-print-aes256.pdf'), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
      let err = '';
      try { await (await doc.getPage(1)).getTextContent(); } catch (e) { err = String(e && e.message); }
      try { doc.destroy(); } catch (e) {}
      check('② (원인 재현) 보충 없으면 오래된 브라우저에서 getTextContent 실패', /async iterable/.test(err), err);
    }
    for (const f of ['reg-sample-a-aes256.pdf', 'reg-sample-a-print-aes256.pdf']) {
      let t = '', e1 = null;
      try { t = await R.pdfText(FX(f), base); } catch (e) { e1 = e; }
      check('② 소유자 비밀번호(복사 금지) 걸린 한글 등기부 읽힘: ' + f, !e1 && /근저당권설정/.test(t) && /주식회사시험은행/.test(t), e1 ? (e1.code + ' ' + (e1.cause && e1.cause.message)) : t.slice(0, 120));
      const reg = G.parseText(t), sum = reg.ok ? G.parseReg(reg) : null;
      check('② 분석까지: 지워지지 않은 근저당 1건 · 1억8천만 원 ' + f, !!sum && sum.liens.length === 1 && sum.senior === 18000, sum);
    }
    const code = async buf => { try { await R.pdfText(buf, base); return 'ok'; } catch (e) { return e.code; } };
    check('② 열 때 비밀번호가 필요한 PDF → password', await code(FX('reg-sample-a-userpw.pdf')) === 'password');
    check('② PDF 아님 → notpdf', await code(new TextEncoder().encode('hello, not a pdf')) === 'notpdf');
    check('② 앞부분만 남은 PDF → broken', await code(FX('reg-sample-a-aes256.pdf').slice(0, 1500)) === 'broken');
    check('② 보충이 붙음(이 흉내 환경)', !!(RS && RS.prototype[Symbol.asyncIterator]));
    // 내 비서 첨부(doc-read) 쪽도 같은 파일로
    const D = require('../assets/doc-read.js');
    const doc = await D.pdfOpen(FX('reg-sample-a-print-aes256.pdf'), base);
    const lines = await D.pdfPageText(doc, 1); try { doc.destroy(); } catch (e) {}
    check('② 내 비서 첨부(doc-read)도 같은 PDF 글자 읽힘', /근저당권설정/.test(lines.join('\n')), lines.slice(0, 3));
    let pc = ''; try { await D.pdfOpen(new TextEncoder().encode('not pdf'), base); } catch (e) { pc = e.code; }
    check('② doc-read: PDF 아님 → broken', pc === 'broken', pc);
  } catch (e) { check('② 실행 오류 없음', false, String(e && e.stack || e)); }
  console.warn = warn; console.log = log;
  console.log(`등기부 PDF 올리기(코드·Node): ${pass}개 통과, ${fail}개 실패`);

  /* ③ 화면(playwright 있을 때만) */
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 화면 확인 건너뜀'); process.exit(fail ? 1 : 0); }
  const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const OLD = "try{delete ReadableStream.prototype[Symbol.asyncIterator];delete ReadableStream.prototype.values;}catch(e){}";
  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const f = path.join(ROOT, path.normalize(u)); if (!f.startsWith(ROOT)) { r.writeHead(404); return r.end(); }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(ok => srv.listen(0, ok));
  const port = srv.address().port;
  let b;
  try {
    b = await pw.chromium.launch();
    for (const old of [false, true]) {
      const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
      await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
      if (old) await ctx.addInitScript(OLD);
      const pg = await ctx.newPage();
      await pg.goto(`http://localhost:${port}/jeonse/safety/`);
      await pg.waitForSelector('[data-ru-file]', { state: 'attached' });
      const up = async (f, mime, buf) => {
        await pg.setInputFiles('[data-ru-file]', { name: f, mimeType: mime, buffer: buf || fs.readFileSync(path.join(ROOT, 'tools/fixtures', f)) });
        await pg.waitForFunction(() => !/읽는 중/.test(document.querySelector('[data-ru-msg]').textContent), null, { timeout: 30000 });
        return pg.textContent('[data-ru-msg]');
      };
      const tag = old ? '(오래된 브라우저 흉내)' : '';
      check('③ 휴대폰 화면 ' + tag + ': 종류 빈 값으로 온 암호 등기부 PDF → 다 읽음', /다 읽었어요/.test(await up('reg-sample-a-aes256.pdf', '')), '');
      check('③ ' + tag + ' octet-stream 으로 온 인쇄 PDF → 다 읽음', /다 읽었어요/.test(await up('reg-sample-a-print-aes256.pdf', 'application/octet-stream')), '');
      check('③ ' + tag + ' 비밀번호 PDF → 비밀번호 안내', /비밀번호를 묻는 PDF/.test(await up('reg-sample-a-userpw.pdf', 'application/pdf')), '');
      check('③ ' + tag + ' PDF 아님 → PDF 아님 안내', /PDF가 아니에요/.test(await up('x.pdf', '', Buffer.from('hello'))), '');
      await ctx.close();
    }
  } catch (e) { check('③ 화면 실행 오류 없음', false, String(e && e.message || e)); }
  if (b) await b.close();
  srv.close();
  console.log(`등기부 PDF 올리기(전체): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
