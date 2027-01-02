// '내가 뗀 등기부 올리기'·내 비서 PDF 첨부 — 휴대폰에서 등기부 PDF가 항상 "PDF를 열지 못했어요"로 실패하던 문제(대표 12/19 재지적) 재발 방지
// 원인: pdf.js 6.2.108 의 getTextContent 가 ReadableStream 을 'for await' 로 돌림 → 크로미움 123 이하(2024년 4월 이전 Chrome·삼성 인터넷 26 이하 등)는
//       "is not async iterable" 오류 → 모든 실패를 한 문장으로 뭉쳐 보여 줌. 고침: 불러오기 전에 ReadableStream async iterator 를 채워 넣음(polyRS) + 실패 종류별 안내·익명 집계.
// ① 코드 확인 ② Node 에서 오래된 브라우저 흉내(ReadableStream async iterator 지움)로 암호(소유자 비밀번호만) 걸린 한글 등기부 PDF 실제 읽기
// ③ (playwright 가 있으면) 휴대폰 화면에서 파일 종류가 빈 값으로 오는 경우·사진 2장·스캔 PDF·HEIC·섞음까지 올려 보기(engine #279 · calc #215 통합)
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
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
['notpdf', 'lib', 'password', 'broken', 'text', 'notreg', 'type', 'mix', 'ocrlib', 'heic', 'imgbad', 'weak', 'multi'].forEach(c => check('① 실패 안내 종류: ' + c, new RegExp('\\b' + c + ": '").test(RU)));
check('① 읽기 도구 못 불러옴 → 새로고침 안내', /lib: '이 휴대폰 브라우저에서 PDF 읽기 도구를 불러오지 못했어요[^']*새로고침/.test(RU));
check('① 실패 종류만 익명 집계(파일 내용·이름 없음)', /jdjStat\('feature_use', \{ feature: 'regup_err_' \+ code \}\)/.test(RU) && !/jdjStat\([^)]*(f\.name|text|buf)/.test(RU));
check('① 휴대폰 파일 고르기: PDF·JPG·PNG·HEIC·octet-stream 여러 개, 내용 앞부분으로 종류 확인', /<input type="file" multiple accept="[^"]*application\/pdf[^"]*image\/jpeg[^"]*image\/png[^"]*image\/heic[^"]*application\/octet-stream"/.test(RU) && /const isPdf = buf =>/.test(RU) && /async function sniff\(f\)/.test(RU));
check('① 사진·스캔 PDF는 공용 doc-read.js(기기 안 OCR)로 — 읽은 줄 먼저 보여 주고 원본 대조 뒤 반영', /assets\/doc-read\.js\?v=/.test(RU) && /D\.ocr\(/.test(RU) && /D\.pdfRender\(/.test(RU) && /data-ru-apply/.test(RU) && /D\.mask\(/.test(RU));
check('① 휴대폰에서 받는 방법 안내(PHONE_STEPS)', /const PHONE_STEPS = \[/.test(RU) && /PHONE_STEPS\.map/.test(RU));
check('① 파일은 서버로 보내지 않음', !/fetch\(|XMLHttpRequest|sendBeacon/.test(RU) && !/fetch\(|XMLHttpRequest|sendBeacon/.test(DR));
check('① 서비스 워커·화면이 새 파일(reg-upload v3·doc-read v2 이상)', /reg-upload\.js\?v=([3-9]|\d\d)/.test(SW) && /doc-read\.js\?v=([2-9]|\d\d)/.test(SW) && /reg-upload\.js\?v=([3-9]|\d\d)/.test(read('jeonse/safety/index.html')) && /reg-upload\.js\?v=([3-9]|\d\d)/.test(read('assets/doc-attach.js')));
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
      check('③ ' + tag + ' PDF 아님 → PDF 아님 안내', /PDF나 사진이 아니에요/.test(await up('x.pdf', '', Buffer.from('hello'))), '');
      if (!old) {
        const upm = async list => {
          await pg.setInputFiles('[data-ru-file]', list.map(([f, name, mime, buf]) => ({ name, mimeType: mime, buffer: buf || fs.readFileSync(path.join(ROOT, 'tools/fixtures', f)) })));
          await pg.waitForFunction(() => !/중이에요|준비|읽는 중|%/.test(document.querySelector('[data-ru-msg]').textContent), null, { timeout: 180000 });
          return pg.textContent('[data-ru-msg]');
        };
        const applied = async () => { if (!(await pg.$('[data-ru-apply]'))) return ''; await pg.click('[data-ru-apply]'); return pg.textContent('[data-ru-msg]'); };
        let m = await upm([['reg-sample-a-photo-2.jpg', 'KakaoTalk_20261219_01.jpg', 'image/jpeg'], ['reg-sample-a-photo-1.jpg', 'KakaoTalk_20261219.jpg', '']]);
        const rv = await pg.$eval('.ru-review', e => e.textContent).catch(() => '');
        check('③ 사진 2장(순서 뒤바뀜·종류 빈 값) → 읽은 등기 줄 먼저 보여 줌(이름·주민번호 없이)', /원본과 맞춰 본 뒤/.test(m) && /을구 3번 근저당권설정 2025-09-01 180,000,000원/.test(rv) && !/\d{6}-/.test(rv), m + ' | ' + rv.slice(0, 200));
        check('③ 원본 대조 뒤 반영 → 분석 결과(근저당 1건)', /근저당·전세권 등 1건/.test(await applied()), '');
        m = await upm([['reg-sample-a-scan.pdf', 'scan.pdf', 'application/pdf']]);
        check('③ 글자 없는 스캔 PDF → 기기 안 판독 → 반영', /원본과 맞춰 본 뒤/.test(m) && /근저당·전세권 등 1건/.test(await applied()), m);
        const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(200, 1)]);
        check('③ 열 수 없는 HEIC → HEIC 안내', /HEIC/.test(await upm([['', 'IMG_0001.HEIC', 'image/heic', heic]])), '');
        check('③ PDF·사진 섞음 → 따로 골라 달라는 안내', /따로 골라/.test(await upm([['reg-sample-a-aes256.pdf', 'a.pdf', ''], ['reg-sample-a-photo-1.jpg', 'b.jpg', 'image/jpeg']])), '');
        check('③ 지원 안 되는 파일 → 종류 안내', /PDF나 사진이 아니에요/.test(await upm([['', 'memo.docx', 'application/octet-stream', Buffer.from('PK\x03\x04 not a doc')]])), '');
      }
      await ctx.close();
    }
    /* ④ 내 비서 첨부(공개 — config ATTACH_ENABLED): 삼성 휴대폰 크기·PC 에서 클립 단추 → 등기부 PDF → 기기 안에서 읽기 */
    for (const [nm, o] of [['삼성 휴대폰', { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36' }], ['PC', { viewport: { width: 1280, height: 900 } }]]) {
      const ctx = await b.newContext(o); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
      const pg = await ctx.newPage();
      await pg.goto(`http://localhost:${port}/assistant/`);
      const btn = await pg.waitForSelector('.dat-btn', { state: 'visible', timeout: 15000 }).catch(() => null);
      check('④ 내 비서 ' + nm + ': 첨부 단추가 보임(미리 보기 주소 없이)', !!btn, '');
      if (btn) {
        await pg.waitForTimeout(1500); await pg.locator('.dat-btn').first().click();
        const fi = (await pg.$$('.dat-ov input[type=file]')).pop();
        await fi.setInputFiles({ name: '등기부.pdf', mimeType: '', buffer: fs.readFileSync(path.join(ROOT, 'tools/fixtures/reg-sample-a-print-aes256.pdf')) });
        await pg.locator('.dat-ov button:has-text("이 기기에서 읽기"):not([disabled])').first().click({ timeout: 30000 }).catch(() => {});
        await pg.waitForFunction(() => { const x = document.querySelector('.dat-ov'); return x && /등기부로 보여요|못했/.test(x.textContent); }, null, { timeout: 60000 }).catch(() => {});
        const t = await pg.$eval('.dat-ov', x => x.textContent).catch(() => '');
        check('④ 내 비서 ' + nm + ': 암호 걸린 등기부 PDF → 등기부로 보여요 · 미리 보기 표시 없음', /등기부로 보여요/.test(t) && /을구\(빚·다른 권리\) — 찾음/.test(t) && !(await pg.$('.dat-pv')), t.replace(/\s+/g, ' ').slice(0, 200));
      }
      await ctx.close();
    }
  } catch (e) { check('③ 화면 실행 오류 없음', false, String(e && e.message || e)); }
  if (b) await b.close();
  srv.close();
  console.log(`등기부 PDF 올리기(전체): ${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();
