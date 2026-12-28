/* 내가 뗀 등기부 올리기(무료) — 전세 안전 점검(jeonse/safety/)·내 전셋집 지킴이(jeonse/guard/)가 함께 써요.
   사용자가 인터넷등기소에서 직접 뗀 등기사항증명서 PDF를 이 기기 안에서만 읽어요(pdf.js, assets/vendor/pdfjs — 고를 때만 불러옴).
   파일·글자·이름은 집예보 서버를 포함해 어디에도 보내지 않고, 저장하지도 않아요(화면을 닫으면 사라져요). 분석은 assets/guard-core.js parseText·parseReg·regReport.
   JDJ_REGUP.mount(el, { base, dep: () => 보증금(만원), price: () => 집값(만원), brand: {…}|() => {…}, print, onReg(reg), onResult(sum) })  — 결과 진단은 assets/diag.js 로 el 안에 그려요. */
(function (root) {
  'use strict';
  const G = root.JDJ_GUARD, DG = root.JDJ_DIAG;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `.ru{border:1.5px solid var(--line,#E5E8EB);border-radius:16px;background:#fff;padding:16px;margin:14px 0}
.ru h3{margin:0 0 4px;font-size:18px}.ru .ru-free{display:inline-block;font-size:12.5px;font-weight:800;color:#0E7A4F;background:#E7F6EF;border-radius:999px;padding:2px 8px;margin-left:6px;vertical-align:2px}
.ru p{margin:6px 0;font-size:14.5px;line-height:1.6;word-break:keep-all}.ru .ru-priv{background:#F2F4F6;border-radius:12px;padding:10px 12px;font-size:14px;color:#333D4B}
.ru details{margin:10px 0;border:1px solid var(--line,#E5E8EB);border-radius:12px;padding:0 12px}.ru summary{cursor:pointer;font-weight:800;min-height:46px;display:flex;align-items:center;font-size:15px}
.ru ol{margin:4px 0 12px;padding-left:22px;font-size:14.5px;line-height:1.65}.ru ol li{margin:2px 0;word-break:keep-all}
.ru .ru-pick{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border-radius:14px;background:var(--blue,#4338CA);color:#fff;font:inherit;font-size:16.5px;font-weight:800;cursor:pointer;border:0;box-sizing:border-box}
.ru .ru-pick input{position:absolute;width:1px;height:1px;opacity:0}.ru .ru-msg{font-size:14.5px;margin:8px 0 0;min-height:1em}.ru .ru-msg.err{color:#B42318}.ru .ru-msg.ok{color:#0E7A4F}
.ru .ru-res{margin-top:12px}.ru .ru-drop{border:2px dashed #C7D2FE;border-radius:16px;padding:12px;background:#F8FAFF}.ru .ru-drop p{margin:0 0 10px;font-size:14px}.ru.drag .ru-drop{outline:3px solid #4338CA;background:#EEF2FF}@media(pointer:coarse){.ru .ru-pc{display:none}}.ru .ru-review{white-space:pre-wrap;overflow-wrap:anywhere;max-height:16em;overflow:auto;font-size:14px;line-height:1.6;padding:0 0 10px}.ru .ru-pick input:disabled+span{opacity:.5}.ru .ru-src{font-size:13px;color:#6B7684}
.ru-rebuilt{background:#FFF8EC;border:1px solid #F5C77E;border-radius:12px;padding:10px 12px;font-size:14.5px;line-height:1.6;color:#7A4A00;margin:10px 0;font-weight:700;word-break:keep-all}
.ez{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0;background:#fff}.ez h3{margin:0 0 8px;font-size:18px}.ez h3 small,.ez h4 small{font-weight:600;color:#6B7684;font-size:13px;margin-left:4px}
.ez h4{margin:12px 0 6px;font-size:16px}.ez-part p{margin:4px 0;font-size:14.5px;line-height:1.6}.ez-rows{list-style:none;margin:0;padding:0}.ez-rows li{display:flex;gap:10px;padding:10px 0;border-top:1px solid #F0F1F3}
.ez-rows li.ez-off{opacity:.62}.ez-rows li.ez-off b{text-decoration:line-through}.ez-no{flex:none;min-width:34px;height:26px;border-radius:8px;background:#F2F4F6;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center}
.ez-rows b{font-size:15px}.ez-rows p{margin:3px 0 0;font-size:14.5px;line-height:1.6;color:#333D4B;word-break:keep-all}.ez-tag{display:inline-block;font-size:12.5px;font-weight:800;border-radius:999px;padding:1px 8px;margin-left:4px;vertical-align:1px}
.ez-none{color:#4E5968;font-size:14.5px}.ez-src{font-size:12.5px;color:#6B7684;line-height:1.6;margin:10px 0 0}.ez-brand{display:flex;gap:10px;align-items:center;border-bottom:1px solid #F0F1F3;padding:0 0 10px;margin:0 0 10px}.ez-brand small{display:block;color:#6B7684;font-size:12.5px}.ez-brand img{border-radius:8px;object-fit:cover}
.sim{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0;background:#FBFBFC}.sim h3{margin:0 0 4px;font-size:18px}.sim .g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}@media(max-width:560px){.sim .g{grid-template-columns:1fr}}
.sim label{font-size:13.5px;font-weight:700;display:block;margin-bottom:3px}.sim input{width:100%;font:inherit;font-size:16px;min-height:46px;border:1px solid var(--line,#E5E8EB);border-radius:12px;padding:0 10px;box-sizing:border-box}
.sim .out{font-size:15.5px;line-height:1.65;background:#fff;border-radius:12px;padding:10px 12px;border:1px solid #F0F1F3}.sim .out b{font-size:17px}.sim small{color:#6B7684;font-size:12.5px;line-height:1.55;display:block}
.tk{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0}.tk h3{margin:0 0 6px;font-size:18px}.tk ol{margin:0;padding-left:20px;font-size:14.5px;line-height:1.65}.tk li{margin:6px 0;word-break:keep-all}.tk small{color:#6B7684;font-size:12.5px;display:block;margin-top:6px}`;
  function style() { if (document.getElementById('ruCss')) return; const s = document.createElement('style'); s.id = 'ruCss'; s.textContent = CSS; document.head.appendChild(s); }

  /** 인터넷등기소에서 등기부(열람) PDF 받는 순서 — 2026-11-27 공개 안내글 기준(공식 화면 이름이 조금 다를 수 있어요) */
  const GET_STEPS = [
    '대법원 인터넷등기소(www.iros.go.kr)에 들어가 로그인해요.',
    '[등기열람/발급] → [부동산] → [열람하기]를 눌러요.',
    '주소로 집을 찾고, 아파트·빌라처럼 호수가 있는 집은 동·호수까지 정확히 골라요.',
    "'말소사항 포함'으로 고르면 지워진 기록까지 보여서 더 정확해요.",
    '열람 수수료 1,100원(2026년 11월 23일부터)을 결제해요. 이 돈은 법원에 내는 수수료이고 집예보와는 상관없어요.',
    '열람 화면에서 [저장](또는 [인쇄] → PDF로 저장)을 눌러 PDF 파일로 저장해요.',
    '아래 [등기부 PDF 고르기]를 눌러 저장한 파일을 골라요.'
  ];
  /** 휴대폰에서 받을 때 — 앱 화면에서 PDF로 저장이 안 되는 경우가 있어 휴대폰 브라우저 기준으로 안내해요(공식 화면 이름이 조금 다를 수 있어요) */
  const PHONE_STEPS = [
    '인터넷등기소 앱에서 열람만 하고 PDF로 저장할 수 없으면, 휴대폰 브라우저(Chrome·삼성 인터넷)로 www.iros.go.kr 에 들어가 같은 순서로 열람해요.',
    '열람 화면에서 [저장]을 누르거나, 브라우저 메뉴(⋮) → [공유] 또는 [인쇄] → [PDF로 저장]을 골라요.',
    '저장한 파일은 보통 [내 파일] → [다운로드] 폴더에 있어요. [등기부 PDF 고르기]에서 그 폴더를 열어 골라요.',
    'PDF로 저장이 안 되면 등기부 화면을 캡처하거나 종이 등기부를 한 쪽씩 찍은 사진도 고를 수 있어요. 사진은 글자 인식이라 금액·날짜를 원본과 꼭 맞춰 봐야 해요.',
    '열 때 비밀번호를 묻는 PDF는 읽지 못해요. 비밀번호 없이 저장해 주세요.'
  ];

  /* 오래된 휴대폰 브라우저(Chrome·삼성 인터넷 등 크로미움 123 이하 — 2024년 4월 이전)는 ReadableStream 을 'for await' 로 못 돌려서
     pdf.js getTextContent 가 'is not async iterable' 오류로 실패했어요(engine 등기부 첨부 실패 원인). pdf.js 를 부르기 전에 채워 넣어요 */
  function polyRS() {
    const RS = root.ReadableStream;
    if (!RS || !RS.prototype || RS.prototype[Symbol.asyncIterator]) return;
    const it = function (o) {
      const rd = this.getReader(), keep = !!(o && o.preventCancel);
      return {
        next() { return rd.read().then(r => { if (r.done) try { rd.releaseLock(); } catch (e) {} return r; }); },
        return(v) { if (!keep) try { rd.cancel(v).catch(() => {}); } catch (e) {} try { rd.releaseLock(); } catch (e) {} return Promise.resolve({ done: true, value: v }); },
        [Symbol.asyncIterator]() { return this; }
      };
    };
    try { Object.defineProperty(RS.prototype, Symbol.asyncIterator, { value: it, configurable: true, writable: true }); if (!RS.prototype.values) Object.defineProperty(RS.prototype, 'values', { value: it, configurable: true, writable: true }); } catch (e) {}
  }
  let LIB = null;
  function pdfjs(base) {
    polyRS();
    return LIB || (LIB = import(base + 'assets/vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = base + 'assets/vendor/pdfjs/pdf.worker.min.mjs'; return m; }).catch(e => { LIB = null; throw e; }));
  }
  const fail = (code, e) => Object.assign(new Error(code), { code: code, cause: e });
  /** 파일 앞부분에 '%PDF-' 가 있는지(휴대폰 파일 고르기는 종류가 비어 오거나 octet-stream 으로 와서 이름·종류 대신 내용으로 확인) */
  const isPdf = buf => { const n = Math.min(buf.length, 1024); for (let i = 0; i + 4 < n; i++) if (buf[i] === 37 && buf[i + 1] === 80 && buf[i + 2] === 68 && buf[i + 3] === 70 && buf[i + 4] === 45) return true; return false; };
  /** PDF → 줄 글자(같은 높이의 글자를 왼쪽부터 이어 붙임).
      실패는 code 로 나눠요: notpdf(PDF 아님) · lib(읽기 도구를 못 불러옴) · password(열 때 비밀번호가 필요) · broken(손상) · text(열었지만 글자 읽기 실패) */
  async function pdfText(buf, base) {
    if (!isPdf(buf)) throw fail('notpdf');
    let m;
    try { m = await pdfjs(base); } catch (e) { throw fail('lib', e); }
    let doc;
    try { doc = await m.getDocument({ data: buf, cMapUrl: base + 'assets/vendor/pdfjs/cmaps/', cMapPacked: true, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise; }
    catch (e) { throw fail(e && e.name === 'PasswordException' ? 'password' : 'broken', e); }
    const lines = [];
    try {
      for (let p = 1; p <= Math.min(doc.numPages, 40); p++) {
        const tc = await (await doc.getPage(p)).getTextContent(), rows = [];
        tc.items.forEach(it => { if (!it.str) return; const y = it.transform[5], x = it.transform[4]; let r = rows.find(z => Math.abs(z.y - y) < 2.5); if (!r) rows.push(r = { y: y, a: [] }); r.a.push({ x: x, s: it.str }); });
        rows.sort((a, b) => b.y - a.y).forEach(r => lines.push(r.a.sort((a, b) => a.x - b.x).map(z => z.s).join(' ')));
      }
    } catch (e) { throw fail('text', e); }
    finally { try { doc.destroy(); } catch (e) {} }
    return lines.join('\n');
  }
  /** 실패 안내(쉬운 말) — 종류별 코드는 익명 집계(regup_err_<코드>)에도 그대로 */
  const ERR = {
    notpdf: '고른 파일이 PDF나 사진이 아니에요. 인터넷등기소에서 저장한 등기부 PDF나 등기부 사진을 골라 주세요.',
    lib: '이 휴대폰 브라우저에서 PDF 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 화면을 새로고침한 뒤 다시 골라 주세요.',
    password: '열 때 비밀번호를 묻는 PDF예요. 비밀번호 없이 저장한 등기부 PDF를 골라 주세요.',
    broken: 'PDF 파일이 손상됐거나 끝까지 저장되지 않았어요. 인터넷등기소에서 다시 저장한 뒤 골라 주세요.',
    text: '이 휴대폰 브라우저에서 PDF 글자를 읽지 못했어요. 브라우저(Chrome·삼성 인터넷)를 최신으로 업데이트한 뒤 다시 해 주세요.',
    notreg: '등기부 모양을 찾지 못했어요. 인터넷등기소에서 받은 등기사항증명서 PDF나 등기부 사진이 맞는지 확인해 주세요.',
    file: '휴대폰에서 파일을 가져오지 못했어요. 파일을 [내 파일]·[다운로드] 폴더에 저장한 뒤 다시 골라 주세요.',
    type: '읽을 수 없는 파일이 섞여 있어요. PDF나 JPG·PNG·HEIC 사진만 골라 주세요.',
    mix: 'PDF는 한 번에 한 개만, 사진과 따로 골라 주세요.',
    many: '사진은 한 번에 12장까지 골라 주세요(등기부 한 건씩).',
    empty: '빈 파일이 섞여 있어요. 다시 저장한 뒤 골라 주세요.',
    big: '파일이 너무 커요. 파일 하나 15MB, 모두 합쳐 60MB까지 골라 주세요.',
    ocrlib: '이 휴대폰 브라우저에서 사진 글자 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침한 뒤 다시 골라 주세요.',
    heic: '이 브라우저에서 열 수 없는 사진 형식(HEIC)이에요. 카메라 설정에서 \'높은 호환성\'(JPG)으로 찍거나 화면 캡처로 다시 골라 주세요.',
    imgbad: '사진을 열지 못했어요. 손상됐거나 지원하지 않는 형식일 수 있어요. JPG·PNG로 다시 골라 주세요.',
    weak: '사진 글자가 흐려서 등기부를 읽지 못했어요. 밝은 곳에서 한 쪽씩 화면에 꽉 차게 다시 찍거나, 인터넷등기소 PDF를 골라 주세요.',
    multi: '여러 등기부가 섞여 있는 것 같아요. 한 집의 등기부 한 건씩 골라 주세요.'
  };
  /** 실패 종류만 익명으로 세요(파일 내용·이름·크기는 보내지 않음) */
  const errStat = code => { if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'regup_err_' + code }); } catch (e) {} };

  /* ---------- 사진·스캔 판독(engine #279 · calc #215 를 공용 doc-read.js 로 합침) ----------
     PDF 글자가 없으면(스캔) 쪽마다 그림으로 바꿔, JPG·PNG·HEIC 사진은 그대로 — 이 기기 안 OCR(doc-read.js · tesseract, 외부로 안 보냄)로 읽어요 */
  function loadDoc(base) {
    if (root.JDJ_DOCREAD) return Promise.resolve(root.JDJ_DOCREAD);
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'assets/doc-read.js?v=2'; s.onload = () => root.JDJ_DOCREAD ? ok(root.JDJ_DOCREAD) : no(fail('ocrlib')); s.onerror = () => no(fail('ocrlib')); document.head.appendChild(s); });
  }
  /** 파일 종류를 내용 앞부분으로(휴대폰은 종류·확장자가 비어 오기도 해요): pdf · jpg · png · heic · '' */
  async function sniff(f) {
    let h;
    try { h = new Uint8Array(await f.slice(0, 1024).arrayBuffer()); } catch (e) { throw fail('file', e); }
    if (isPdf(h)) return 'pdf';
    if (h[0] === 0xFF && h[1] === 0xD8 && h[2] === 0xFF) return 'jpg';
    if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4E && h[3] === 0x47) return 'png';
    const ft = String.fromCharCode.apply(null, Array.from(h.slice(4, 12)));
    if (/^ftyp(heic|heix|hevc|heim|heis|mif1|msf1|avif)/.test(ft)) return 'heic';
    if (/\.hei[cf]$/i.test(f.name || '') || /hei[cf]/i.test(f.type || '')) return 'heic';
    return '';
  }
  const OCR_PAGES = 12;
  /** 사진·스캔 쪽 그림들 → 가린 글자 + 흐린 쪽 번호. pages: [() => Promise<canvas>] */
  async function ocrPages(D, pages, base, say) {
    const out = [], weak = [];
    try {
      for (let i = 0; i < pages.length; i++) {
        const label = `${i + 1}/${pages.length}쪽`;
        say(`${label} 그림을 준비하는 중이에요…`);
        const c = await pages[i]();
        try {
          let r;
          try { r = await D.ocr(c, base, (v, st) => say(st === 'load' ? '처음 한 번만 글자 읽기 도구를 준비해요(약 5MB)…' : `${label} 글자 읽는 중 ${Math.round((v || 0) * 100)}%`)); }
          catch (e) { throw fail('ocrlib', e); }
          const t = D.mask(r.text || '');
          out.push(t);
          if (!D.hasText(t) || r.conf < 55) weak.push(i + 1);
        } finally { c.width = c.height = 0; }
      }
    } finally { try { await D.ocrStop(); } catch (e) {} }
    return { text: out.join('\n').replace(/[【[(〈]\s*([갑을])\s*구\s*[】\])〉]/g, '【 $1 구 】'), weak };
  }

  /* 결과 보고서(assets/reg-report.js): 결론 → 3영역 신호 → 내 보증금 vs 경매 후 남는 돈 → 할 일 → 최우선변제·가상 심사·매물 요약. 이 기기 안에서만 그려요.
     처음 화면을 열 때 미리 불러 두면 표제부(주소·전용면적·건물 종류)도 함께 읽어요(guard-core parseText 결과에 보이지 않는 칸으로만) */
  let RRP = null;
  /* 12/28 QA: 첫 업로드에서 보고서 파일이 늦게 오면 parseText 가 먼저 돌아 표제부(주소·면적)가 빠졌어요 → 읽기 전에 rrReady 로 기다리고(최대 4초), 불러오면 바로 hook */
  const rrHook = R => { try { if (R && R.hook && G) R.hook(G); } catch (e) {} return R; };
  function rrLoad(base) {
    if (root.JDJ_REGRPT) return Promise.resolve(rrHook(root.JDJ_REGRPT));
    if (typeof document === 'undefined' || !document.createElement || !document.head) return Promise.resolve(null);
    return RRP || (RRP = new Promise(ok => { const s = document.createElement('script'); s.src = base + 'assets/reg-report.js?v=1'; s.onload = () => ok(rrHook(root.JDJ_REGRPT || null)); s.onerror = () => { RRP = null; ok(null); }; document.head.appendChild(s); }));
  }
  /** parseText 전에 부름 — 보고서 파일(표제부 읽기 hook)이 준비될 때까지 기다려요. 못 불러와도 4초 뒤에는 그대로 진행(분석은 막지 않음) */
  function rrReady(base, ms) { return Promise.race([rrLoad(base), new Promise(ok => setTimeout(() => ok(null), ms == null ? 4000 : ms))]); }
  function report(box, reg, sum, rep, opt) {
    if (typeof document === 'undefined' || !document.createElement || !box || !box.insertBefore) return;
    rrLoad(opt.base || '').then(R => { if (R && R.mount) try { R.mount(box, reg, sum, rep, opt); } catch (e) { if (root.console) console.warn('reg-report', e); } });
  }

  function mount(el, opt) {
    if (!el || !G) return;
    opt = opt || {}; style();
    const base = opt.base || '';
    rrLoad(base);
    el.innerHTML = `<section class="ru" aria-labelledby="ruT">
      <h3 id="ruT">내가 뗀 등기부 올리기<span class="ru-free">무료</span></h3>
      <p>인터넷등기소에서 직접 뗀 등기부 PDF나 등기부를 찍은 사진을 고르면 집주인·근저당·압류·경매·신탁 같은 위험 신호를 쉬운 말로 정리하고, <b>선순위 채권</b> 칸도 채워 드려요.</p>
      <p class="ru-priv"><span aria-hidden="true">🔒</span> <b>파일은 이 기기 안에서만 읽어요.</b> 파일·이름·주민번호는 집예보 서버를 포함해 어디에도 보내지 않고 저장하지도 않아요. 화면을 닫으면 사라져요.</p>
      <details><summary>등기부 PDF 받는 방법(열람 수수료 1,100원)</summary><ol>${GET_STEPS.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <p><b>휴대폰에서 받을 때</b></p><ol>${PHONE_STEPS.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <p class="ru-src">메뉴 이름은 2026년 11월 27일 공개 안내글로 정리했어요. 인터넷등기소 화면이 바뀌면 이름이 조금 다를 수 있어요. <a href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 열기 ↗</a></p></details>
      <div class="ru-drop">
        <p><b>PDF 1개</b> 또는 <b>등기부 사진(JPG·PNG·HEIC) 최대 ${OCR_PAGES}장</b>을 골라 주세요. 사진은 파일 이름 순서(1쪽부터)로 읽어요.<span class="ru-pc"> 컴퓨터에서는 여기에 끌어다 놓아도 돼요.</span></p>
        <label class="ru-pick" data-track="regup_pick"><input type="file" multiple accept="application/pdf,.pdf,image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif,application/octet-stream" data-ru-file><span aria-hidden="true">📄</span> 등기부 PDF·사진 고르기</label>
      </div>
      <p class="ru-msg" data-ru-msg aria-live="polite"></p>
      <div class="ru-res" data-ru-res></div>
    </section>`;
    const msg = (t, c) => { const m = el.querySelector('[data-ru-msg]'); m.className = 'ru-msg' + (c ? ' ' + c : ''); m.textContent = t || ''; };
    const section = el.querySelector('.ru'), inp = el.querySelector('[data-ru-file]'), res = el.querySelector('[data-ru-res]');
    /* 12/19 대표 휴대폰에서만 실패 — 원인을 바로 알 수 있게 '확인 코드'(개인정보 없음: 판·읽은 방식·글자 수·갑구/을구 찾음) */
    const diag = (t, o) => { t = String(t || '').replace(/\s+/g, ' '); return [/fsec/.test(String(G.parseText)) ? 'g6' : 'g5', o ? 'ocr' + (o.weak || []).length : 'txt', t.length + '자',
      (/갑\s*구/.test(t) ? 'G' : 'g') + (/소\s*유\s*권\s*에\s*관\s*한/.test(t) ? '1' : '0'), (/을\s*구/.test(t) ? 'E' : 'e') + (/소\s*유\s*권\s*이\s*외/.test(t) ? '1' : '0'), /등\s*기\s*사\s*항/.test(t) ? 'R' : 'r'].join('-'); };
    const bad = (c, d) => { c = ERR[c] ? c : 'broken'; errStat(c); msg(ERR[c] + (d ? ` (확인 코드 ${d})` : ''), 'err'); };
    let busy = false;
    const isFile = e => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
    section.addEventListener('dragover', e => { if (!isFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = busy ? 'none' : 'copy'; section.classList.add('drag'); });
    section.addEventListener('dragleave', e => { if (!section.contains(e.relatedTarget)) section.classList.remove('drag'); });
    section.addEventListener('drop', e => { section.classList.remove('drag'); if (!isFile(e)) return; e.preventDefault(); e.stopPropagation(); read(Array.from(e.dataTransfer.files || [])); });
    inp.addEventListener('change', () => { const fs = Array.from(inp.files || []); inp.value = ''; if (fs.length) read(fs); });
    async function read(files) {
      if (busy) return;
      busy = inp.disabled = true; res.innerHTML = '';
      try { await read0(files); }
      catch (e) { bad(e && e.code); }
      finally { busy = inp.disabled = false; }
    }
    async function read0(files) {
      if (files.length > OCR_PAGES) return bad('many');
      if (files.some(f => !(f.size > 0))) return bad('empty');
      if (files.some(f => f.size > 15 * 1048576) || files.reduce((v, f) => v + f.size, 0) > 60 * 1048576) return bad('big');
      msg('이 기기에서 등기부를 읽는 중이에요…');
      const kinds = [];
      for (const f of files) kinds.push(await sniff(f));
      if (kinds.some(k => !k)) return bad(files.length === 1 ? 'notpdf' : 'type');
      if (kinds.indexOf('pdf') >= 0 && files.length !== 1) return bad('mix');
      let text = '', ocr = null;
      if (kinds[0] === 'pdf') {
        let buf;
        try { buf = new Uint8Array(await files[0].arrayBuffer()); } catch (e) { throw fail('file', e); }
        text = await pdfText(buf.slice(), base);                    // pdf.js 가 넘겨받은 버퍼를 비워서(작업자로 옮김) 스캔 판독용 사본을 남겨 둠
        if (text.replace(/\s/g, '').length < 30) {                 // 글자 없는 스캔 PDF → 쪽 그림을 기기 안에서 판독
          const D = await loadDoc(base);
          let doc;
          try { doc = await D.pdfOpen(buf, base); } catch (e) { throw fail(e && e.code === 'password' ? 'password' : e && e.code === 'lib' ? 'lib' : 'broken', e); }
          try {
            const n = Math.min(doc.numPages, OCR_PAGES), pages = [];
            for (let p = 1; p <= n; p++) pages.push(() => D.pdfRender(doc, p, D.LIM.side));
            ocr = await ocrPages(D, pages, base, msg);
          } finally { try { doc.destroy(); } catch (e) {} }
          text = ocr.text;
        }
        buf = null;
      } else {
        const D = await loadDoc(base);
        const order = files.map((f, i) => ({ f, k: kinds[i], s: String(f.name || '').replace(/\.[^.]*$/, '') }))
          .sort((a, b) => a.s.localeCompare(b.s, 'ko', { numeric: true }));
        const pages = order.map(o => async () => { try { return await D.imageCanvas(o.f, D.LIM.side); } catch (e) { throw fail(o.k === 'heic' ? 'heic' : 'imgbad', e); } });
        ocr = await ocrPages(D, pages, base, msg);
        text = ocr.text;
      }
      await rrReady(base);                                         // 표제부(주소·전용면적)도 함께 읽히게(첫 업로드 경합 방지)
      const reg = G.parseText(text, ocr ? { weak: ocr.weak, ocr: true } : null);   // 흐린 쪽 번호도 판독 상태(q)에 — 다 읽지 못하면 '안전'·0원·자동 입력 없음(engine #279 12/23 P0)
      if (!ocr) {
        if (!reg.ok) return bad('notreg', diag(text, null));
        text = '';                                                 // 원문 글자는 바로 버림(나눈 줄은 이 화면을 그리는 동안만 기기 메모리에)
        return show(reg);
      }
      text = '';
      /* 여러 등기부 섞임: 제목 줄만 셈 — 재구성본(당근 등)은 쪽마다 아래에 '등기사항전부증명서 원본발급일시'·안내 띠 문구가 있어 그 줄은 빼요(12/28) */
      if ((ocr.text.split('\n').filter(l => !/발\s*급\s*일\s*시|가\s*공\s*한\s*문\s*서|법\s*적\s*인?\s*효\s*력/.test(l)).join('\n').match(/등기사항(?:전부|일부)증명서/g) || []).length > 1) return bad('multi');
      if (!reg.ok) return bad(ocr.weak.length ? 'weak' : 'notreg', diag(ocr.text, ocr));
      /* 사진에서 읽은 값은 틀릴 수 있어서: 읽은 권리 줄만(이름·주소·주민번호 없이) 먼저 보여 주고, 원본과 맞춘 뒤 반영 */
      const row = (k, x) => [k, (x.no || '') + '번', x.purpose || '', x.at || '', x.amount ? x.amount + '원' : '', x.cancelled ? '(지워진 기록)' : ''].filter(Boolean).join(' ');
      const lines = (reg.gap || []).map(x => row('갑구', x)).concat((reg.eul || []).map(x => row('을구', x)));
      res.innerHTML = `<details class="ru-rv" open><summary>사진에서 읽은 등기 내역(${lines.length}줄)</summary><div class="ru-review"></div></details>
        ${ocr.weak.length ? `<p class="ru-msg err">${esc(ocr.weak.join(', '))}쪽은 글자가 흐려요. 그 쪽 금액·날짜를 특히 원본과 맞춰 보세요.</p>` : ''}
        <button type="button" class="ru-pick" data-ru-apply>원본과 맞춰 봤어요 — 분석 결과 보기</button>`;
      res.querySelector('.ru-review').textContent = lines.join('\n') || '읽은 권리 줄이 없어요.';
      msg('사진에서 읽은 금액·순위·지워진 기록 여부는 틀릴 수 있어요. 아래 줄을 등기부 원본과 맞춰 본 뒤 눌러 주세요.', 'ok');
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'regup_ocr' }); } catch (e) {}
      res.querySelector('[data-ru-apply]').addEventListener('click', () => show(reg), { once: true });
    }
    function show(reg) {
      const sum = render(res, reg, opt);
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'regup' }); } catch (e) {}   // 집계에는 '썼다'만(내용 없음)
      if (opt.onReg) opt.onReg(reg);                               // 중개사 확인·설명서 칸 보조(같은 기기 안 — 못 읽은 칸은 '원본 확인'으로 나감)
      if (sum.unsure) {                                            // 판독 불가: 선순위 채권 칸에 0원·일부 금액을 자동으로 넣지 않음
        errStat('partial');
        msg(`판독 불가 — 원본 확인 필요. 읽지 못한 곳: ${(sum.q.miss || []).map(z => z.t).join(' · ')}. 선순위 채권 칸에 자동으로 넣지 않았어요.`, 'err');
        return;
      }
      msg(`다 읽었어요. 지워지지 않은 근저당·전세권 등 ${sum.liens.length}건을 찾았어요. 원본과 꼭 맞춰 보세요.`, 'ok');
      if (opt.onResult) opt.onResult(sum);
    }
  }
  /** 결과 한 벌: 진단(diag.js) + 쉽게 읽는 등기부 + 내 보증금 순서(참고 계산) + 특약 문구 예시. 업체 열람 결과(같은 모양)도 이 함수로 그려요 */
  function render(box, reg, opt) {
    opt = opt || {}; style();
    const base = opt.base || '', sum = G.summary ? G.summary(reg) : G.parseReg(reg), dep0 = opt.dep ? opt.dep() : 0, price0 = opt.price ? opt.price() : 0;
    const rep = G.regReport(sum, { dep: dep0 });
    box.innerHTML = (reg && reg.rebuilt ? `<p class="ru-rebuilt" role="note">⚠️ ${esc(G.REBUILT_TX || '원본이 아닌 재구성본이에요. 계약 전 대법원 인터넷등기소 원본으로 맞춰 보세요.')}</p>` : '') + '<div data-ru-dg></div>' + G.easyView(reg, { brand: typeof opt.brand === 'function' ? opt.brand() : opt.brand }) + `<section class="sim" aria-labelledby="simT"><h3 id="simT">내 보증금 순서 — 참고 계산</h3>
      <small>집이 경매로 팔린다고 가정하고, 나보다 앞선 권리(을구 근저당·전세권 등 합계)를 먼저 빼면 내 보증금이 얼마나 남는지 단순하게 계산해요. 법률 판단이 아니라 참고 계산이에요.</small>
      <div class="g"><div><label for="simP">집값(시세, 만원)</label><input id="simP" inputmode="numeric" value="${price0 ? Math.round(price0).toLocaleString() : ''}" placeholder="예: 50,000"></div>
        <div><label for="simR">경매에서 팔릴 비율(%)</label><input id="simR" inputmode="numeric" value="80"></div>
        <div><label for="simD">내 보증금(만원)</label><input id="simD" inputmode="numeric" value="${dep0 ? Math.round(dep0).toLocaleString() : ''}" placeholder="예: 30,000"></div></div>
      <div class="out" data-sim-out aria-live="polite"></div>
      <small>가정: 경매에서 시세의 80%에 팔린다고 놓았어요(지역·시기마다 크게 달라요 — 직접 바꿔 보세요). 경매 비용, 집주인 세금(당해세), 소액 임차인 최우선변제, 나보다 먼저 들어온 다른 세입자 보증금은 넣지 않았어요. 내 전입·확정일자가 근저당보다 빠르면 그 근저당은 나보다 뒤예요.</small></section>
      <section class="tk" aria-labelledby="tkT"><h3 id="tkT">계약서에 넣을 만한 특약 문구 예시</h3><ol>${G.clauses(sum).map(c => `<li>${G.esc(c)}</li>`).join('')}</ol>
      <small>여러 계약에서 널리 쓰이는 일반 예시예요. 내 계약에 맞는지, 문구를 어떻게 다듬을지는 중개사·법률 전문가와 꼭 확인하세요.</small></section>`;
    if (DG) DG.mount(box.querySelector('[data-ru-dg]'), rep, { base: base, track: 'regup', print: !!opt.print });
    const n = id => Number(String(box.querySelector('#' + id).value || '').replace(/[^\d.]/g, '')) || 0;
    const sim = () => {
      const r = G.simulate({ price: n('simP'), ratio: n('simR') / 100, dep: n('simD'), senior: sum.senior }), out = box.querySelector('[data-sim-out]');
      if (sum.unsure) { out.innerHTML = '<span style="color:#B42318;font-weight:800">등기부 일부를 읽지 못해 앞선 권리 합계를 확정할 수 없어요.</span> 원본 을구의 지워지지 않은 근저당·전세권 금액을 확인한 뒤 전세 안전 점검의 선순위 채권 칸에 직접 넣어 계산해 주세요.'; return; }
      if (!(n('simP') > 0) || !(n('simD') > 0)) { out.innerHTML = '집값과 내 보증금을 넣으면 계산해 드려요.'; return; }
      out.innerHTML = `예상 매각가 <b>${G.man(r.sale)}</b> − 앞선 권리 <b>${G.man(r.ahead)}</b> → 돌려받을 수 있는 보증금 <b>${G.man(r.back.lo)} ~ ${G.man(r.back.hi)}</b>${r.short > 0 ? `<br><span style="color:#B42318;font-weight:800">최대 ${G.man(r.short)}을(를) 돌려받지 못할 수 있어요.</span>` : '<br><span style="color:#0E7A4F;font-weight:800">이 가정에서는 보증금 전액이 남아요.</span>'}<br><small>범위는 팔릴 비율을 ${Math.round(r.ratio * 100) - 10}%~${Math.round(r.ratio * 100)}%로 놓고 계산했어요.</small>`;
    };
    ['simP', 'simR', 'simD'].forEach(id => box.querySelector('#' + id).addEventListener('input', sim)); sim();
    report(box, reg, sum, rep, opt);
    return sum;
  }
  root.JDJ_REGUP = { mount, render, rrLoad, rrReady, pdfText, isPdf, polyRS, ERR, GET_STEPS, PHONE_STEPS, sniff };
})(typeof window !== 'undefined' ? window : this);
