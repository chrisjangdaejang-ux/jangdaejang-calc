/* 문서 읽기(공용) — 사진·PDF를 이 기기 안에서만 읽어요(engine #279 AI 비서 첨부 · 대표 12/10 '1차 출시 필수').
   - PDF 글자: pdf.js(assets/vendor/pdfjs — reg-upload.js 와 같은 파일, 고를 때만 불러옴). 쪽 번호를 그대로 지켜서 돌려줘요(원문 쪽 근거).
   - 사진·스캔 PDF 글자: 기기 안 OCR tesseract.js 7 + 한국어 tessdata_fast(assets/vendor/tesseract — Apache-2.0, 외부 CDN 안 씀, 처음 한 번 약 5MB).
   - 파일·사진·읽은 글자는 집예보 서버를 포함해 어디에도 보내지 않고 저장하지 않아요(이 파일에는 전송 코드가 없어요 — 라이브러리 파일만 이 사이트에서 받음).
   - 주민·외국인·법인등록번호, 휴대폰·전화번호, 계좌·카드 번호는 읽자마자 가려요(mask). 가림은 완벽하지 않을 수 있어 화면에도 그렇게 적어요.
   window.JDJ_DOCREAD = { LIM, kindOf, check, mask, detect, pdfOpen, pdfPageText, pdfRender, imageCanvas, ocr, ocrStop, thumb, hasText }  (node: module.exports — 순수 함수만 시험) */
(function (root) {
  'use strict';
  /* 한도: 한 번에 사진·PDF 12개, 합쳐서 30쪽, 파일 하나 20MB, 모두 60MB. 사진은 긴 변 2400px로 줄여 읽어요(휴대폰 메모리 보호) */
  const LIM = { files: 12, pages: 30, fileMB: 20, totalMB: 60, side: 2400, thumb: 220 };

  /** 파일 종류: 'pdf' | 'image' | 'heic'(아이폰 고효율 사진 — 열 수 있는 브라우저만) | '' (못 읽는 파일) */
  function kindOf(f) {
    const t = String((f && f.type) || '').toLowerCase(), n = String((f && f.name) || '').toLowerCase();
    if (t === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
    if (/hei[cf]/.test(t) || /\.hei[cf]$/.test(n)) return 'heic';
    if (/^image\/(jpeg|jpg|png|webp|bmp|gif)$/.test(t) || /\.(jpe?g|png|webp|bmp|gif)$/.test(n)) return 'image';
    return '';
  }
  /** 새로 고른 파일 검사. cur = { files, pages, bytes } 지금까지 담긴 양 → { ok:[{f,kind}], err:[문장] } */
  function check(files, cur) {
    cur = cur || { files: 0, pages: 0, bytes: 0 };
    const ok = [], err = []; let nf = cur.files, nb = cur.bytes;
    Array.prototype.forEach.call(files || [], f => {
      const k = kindOf(f), nm = String(f.name || '파일').slice(0, 40);
      if (!k) return err.push(`${nm}: 사진(JPG·PNG)이나 PDF만 올릴 수 있어요.`);
      if (!(f.size > 0)) return err.push(`${nm}: 빈 파일이에요.`);
      if (f.size > LIM.fileMB * 1048576) return err.push(`${nm}: 너무 커요(파일 하나 ${LIM.fileMB}MB까지).`);
      if (nf + 1 > LIM.files) return err.push(`한 번에 ${LIM.files}개까지 올릴 수 있어요.`);
      if (nb + f.size > LIM.totalMB * 1048576) return err.push(`모두 합쳐 ${LIM.totalMB}MB까지 올릴 수 있어요.`);
      nf++; nb += f.size; ok.push({ f: f, kind: k });
    });
    return { ok: ok, err: err.filter((x, i, a) => a.indexOf(x) === i) };
  }

  /* ---------- 가림(개인정보) — 읽은 글자는 화면에 그리기 전에 반드시 이 함수를 거쳐요 ---------- */
  const digits = s => (String(s).match(/\d/g) || []).length;
  function mask(text) {
    let s = String(text == null ? '' : text);
    /* 주민·외국인·법인등록번호(6자리-7자리, 띄어쓰기·OCR 공백 포함, 뒷자리 일부가 이미 *여도) → 전부 가림 */
    s = s.replace(/(^|[^\d])\d{6}\s*[-–—~]\s*[\d*]{7}(?!\d)/g, (m, a) => a + '******-*******');
    s = s.replace(/(^|[^\d])\d{6}[1-8]\d{6}(?!\d)/g, (m, a) => a + '******-*******');
    /* 휴대폰·전화: 가운데를 가림 */
    s = s.replace(/(^|[^\d])(01[016789]|0[2-6]\d?|070|050\d?|1[5-8]\d{2})\s*[-.)]\s*(\d{3,4})\s*[-.]\s*(\d{4})(?!\d)/g, (m, a, x, y, z) => `${a}${x}-****-${z}`);
    s = s.replace(/(^|[^\d])(01[016789])(\d{3,4})(\d{4})(?!\d)/g, (m, a, x, y, z) => `${a}${x}-****-${z}`);
    /* 계좌·카드: 숫자 묶음 2~4개를 -로 이은 10자리 이상(날짜 2026-12-10, 등기 순위 3-1 은 그대로) → 마지막 4자리만 남김 */
    s = s.replace(/(^|[^\d-])(\d{2,6}(?:\s?-\s?\d{2,8}){1,4})(?![\d-])/g, (m, a, g) => {
      if (digits(g) < 10 || /^\d{4}-\d{1,2}-\d{1,2}$/.test(g)) return m;
      let keep = 4; return a + g.split('').reverse().map(c => /\d/.test(c) ? (keep-- > 0 ? c : '*') : c).reverse().join('');
    });
    /* '계좌' '카드' 낱말 바로 뒤의 붙은 숫자 10~16자리 */
    s = s.replace(/((?:계좌|입금|카드)[^\d\n]{0,12})(\d{6,12})(\d{4})(?!\d)/g, (m, a, x, z) => a + x.replace(/\d/g, '*') + z);
    return s;
  }

  /* ---------- 문서 종류 알아보기 ---------- */
  /** 글자 → { type: 'reg'|'contract'|'unknown', sub, label, parts:{title,gap,eul} } — 판정 근거 낱말만 봐요(내용 판단 없음) */
  function detect(text) {
    const s = String(text || '').replace(/\s+/g, '');
    const parts = { title: /표제부/.test(s), gap: /【?갑구】?/.test(s) && /(소유권|순위번호)/.test(s), eul: /【?을구】?/.test(s) };
    if (parts.gap && /(등기사항|등기부|순위번호|접수|등기목적)/.test(s)) return { type: 'reg', sub: /집합건물/.test(s) ? 'unit' : /토지/.test(s) && !/건물/.test(s) ? 'land' : 'bldg', label: '등기사항증명서(등기부)', parts: parts };
    const party = /(임대인|임차인|매도인|매수인)/.test(s), money = /(보증금|매매대금|계약금|잔금|차임|월세)/.test(s);
    if ((/계약서/.test(s) || party) && money) {
      const shop = /(상가건물|상가|권리금|업종|영업)/.test(s) && /(임대인|임차인)/.test(s);
      const sale = /(매도인|매수인|매매대금)/.test(s) && !/(임대인|임차인)/.test(s);
      const wol = /(차임|월세)/.test(s);
      const sub = sale ? 'sale' : shop ? 'shop' : wol ? 'wolse' : 'jeonse';
      return { type: 'contract', sub: sub, label: { sale: '매매 계약서', shop: '상가 임대차 계약서', wolse: '월세 계약서', jeonse: '전세 계약서' }[sub], parts: parts };
    }
    return { type: 'unknown', sub: '', label: '알 수 없는 문서', parts: parts };
  }
  /** 쪽 글자가 읽을 만큼 있는지(공백 뺀 30자) — 없으면 사진처럼 저장된 PDF 쪽이라 OCR 로 넘겨요 */
  const hasText = t => String(t || '').replace(/\s/g, '').length >= 30;

  /* ---------- PDF ---------- */
  const abs = (base, p) => { try { return new URL(base + p, root.location.href).href; } catch (e) { return base + p; } };
  /* 오래된 휴대폰 브라우저(크로미움 123 이하)는 ReadableStream 을 for await 로 못 돌려 pdf.js getTextContent 가 실패해요 — reg-upload.js polyRS 와 같은 보충 */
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
  /** PDF 열기 → pdf.js 문서. 실패는 code 로: 'password'(비밀번호 필요) · 'badpass'(비밀번호 틀림) · 'broken'(손상·PDF 아님) · 'lib'(라이브러리 못 불러옴) */
  async function pdfOpen(buf, base, password) {
    let m, head = false;
    for (let i = 0, n = Math.min(buf.length, 1024); i + 4 < n && !head; i++) head = buf[i] === 37 && buf[i + 1] === 80 && buf[i + 2] === 68 && buf[i + 3] === 70 && buf[i + 4] === 45;   // '%PDF-'
    if (!head) throw Object.assign(new Error('broken'), { code: 'broken' });
    try { m = await pdfjs(base); } catch (e) { throw Object.assign(new Error('lib'), { code: 'lib' }); }
    try {
      return await m.getDocument({ data: buf, password: password || undefined, cMapUrl: base + 'assets/vendor/pdfjs/cmaps/', cMapPacked: true, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
    } catch (e) {
      const n = e && e.name;
      if (n === 'PasswordException') throw Object.assign(new Error('password'), { code: e.code === 2 ? 'badpass' : 'password' });
      throw Object.assign(new Error('broken'), { code: 'broken' });
    }
  }
  /** 한 쪽 글자 → 줄 배열(같은 높이 글자를 왼쪽부터 이어 붙임 — reg-upload.js pdfText 와 같은 방법) */
  async function pdfPageText(doc, p) {
    const tc = await (await doc.getPage(p)).getTextContent(), rows = [];
    tc.items.forEach(it => { if (!it.str) return; const y = it.transform[5], x = it.transform[4]; let r = rows.find(z => Math.abs(z.y - y) < 2.5); if (!r) rows.push(r = { y: y, a: [] }); r.a.push({ x: x, s: it.str }); });
    return rows.sort((a, b) => b.y - a.y).map(r => r.a.sort((a, b) => a.x - b.x).map(z => z.s).join(' '));
  }
  /** 한 쪽 그림 → canvas(긴 변 side px) — 미리 보기(작게)와 OCR(크게)에 씀 */
  async function pdfRender(doc, p, side) {
    const pg = await doc.getPage(p), v1 = pg.getViewport({ scale: 1 }), sc = Math.min(4, side / Math.max(v1.width, v1.height));
    const vp = pg.getViewport({ scale: sc }), c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: ctx, viewport: vp }).promise;
    return c;
  }

  /* ---------- 사진 ---------- */
  /** 사진 파일 → canvas(긴 변 side 이하, 휴대폰 사진 방향 정보 반영). 못 열면 code 'image' */
  async function imageCanvas(file, side) {
    side = side || LIM.side;
    let src = null, url = '';
    try { src = await root.createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) {
      url = URL.createObjectURL(file);
      src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(Object.assign(new Error('image'), { code: 'image' })); im.src = url; }).finally(() => { if (url) URL.revokeObjectURL(url); });
    }
    const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, sc = Math.min(1, side / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(src, 0, 0, c.width, c.height);
    if (src.close) try { src.close(); } catch (e) {}
    return c;
  }
  /** 큰 canvas → 작은 미리 보기 그림 주소(data: — 이 화면 메모리에만, 닫으면 사라짐) */
  function thumb(c, side) {
    side = side || LIM.thumb;
    const sc = Math.min(1, side / Math.max(c.width, c.height)), t = document.createElement('canvas');
    t.width = Math.max(1, Math.round(c.width * sc)); t.height = Math.max(1, Math.round(c.height * sc));
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    const u = t.toDataURL('image/jpeg', 0.72); t.width = t.height = 0; return u;
  }

  /* ---------- 기기 안 OCR(tesseract.js) ---------- */
  let W = null, onLog = null;
  function script(src) {
    return new Promise((ok, no) => { if (root.Tesseract) return ok(); const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => no(new Error('lib')); document.head.appendChild(s); });
  }
  function worker(base) {
    const V = abs(base, 'assets/vendor/tesseract/');
    return W || (W = script(V + 'tesseract.min.js?v=1').then(() => root.Tesseract.createWorker('kor', 1 /* LSTM 전용 */, {
      workerPath: V + 'worker.min.js', corePath: V, langPath: V + 'lang', gzip: true, workerBlobURL: false,
      logger: m => { if (onLog) try { onLog(m); } catch (e) {} }
    })).then(async w => { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); return w; })
      .catch(e => { W = null; throw Object.assign(new Error('ocr'), { code: 'ocr' }); }));
  }
  /** canvas → { text, conf(0~100) }. prog(0~1, 단계) 로 진행 알림. 처음 한 번은 엔진·한국어 자료(약 5MB)를 이 사이트에서 받아요 */
  async function ocr(canvas, base, prog, opt) {
    onLog = m => { if (prog && m && typeof m.progress === 'number') prog(m.progress, m.status === 'recognizing text' ? 'read' : 'load'); };
    const w = await worker(base);
    const r = await w.recognize(canvas, {}, opt && opt.strike ? { text: true, blocks: true } : undefined);
    onLog = null;
    const text = (r && r.data && r.data.text) || '', conf = Math.round((r && r.data && r.data.confidence) || 0);
    if (!(opt && opt.strike)) return { text: text, conf: conf };
    /* 말소(줄 그어진 글자) 찾기 — 사진 판독(OCR)은 취소선을 글자로 남기지 않아서(12/24 대표 실제 사진: 말소된 신탁·전세권 줄이 깨진 글자로 읽혀
       앞 줄 '소유권보존'에 '신탁'이 붙어 위험으로 잘못 나옴) 낱말 상자 가운데를 가로지르는 선을 그림에서 직접 찾아요. 선이 그어진 낱말은 '⟪말소선⟫' 표시로 바꿔요 */
    let lines = [];
    try {
      const lt = [];
      ((r.data && r.data.blocks) || []).forEach(b => (b.paragraphs || []).forEach(pa => (pa.lines || []).forEach(l => { lt.push(String(l.text || '').replace(/\n$/, '')); lines.push((l.words || []).map(wd => ({ t: wd.text || '', b: wd.bbox }))); })));
      if (!lines.length) return { text: text, conf: conf, struck: 0 };
      const ctx = canvas.getContext('2d'), img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const S = strikes(img, lines);
      if (!S.n) return { text: text, conf: conf, struck: 0 };
      return { text: lines.map((l, i) => S.hit[i].some(Boolean) ? strikeLine(l, S.hit[i]) : lt[i]).join('\n'), conf: conf, struck: S.n };
    } catch (e) { return { text: text, conf: conf, struck: 0 }; }
  }
  const STRIKE = '⟪말소선⟫';
  /** 한 줄 낱말 → 글자(줄 그어진 낱말 묶음은 표시 하나로) */
  function strikeLine(words, hit) {
    /* 한국어 낱말 상자는 글자 하나씩 나오기도 해서, 상자 사이가 글자 높이의 35%보다 좁으면 붙여 써요 */
    let out = '', prev = null;
    words.forEach((w, j) => {
      const b = w.b || {}, h = Math.max(1, (b.y1 || 0) - (b.y0 || 0)), sp = !prev || (b.x0 || 0) - (prev.x1 || 0) > h * 0.35 ? ' ' : '';
      if (hit && hit[j]) { if (!/⟪말소선⟫$/.test(out)) out += ' ' + STRIKE; }
      else out += (/⟪말소선⟫$/.test(out) ? ' ' : sp) + w.t;
      prev = b;
    });
    return out.trim();
  }
  /** 그림(ImageData 모양 {width,height,data}) + 줄별 낱말 상자 → { n: 줄 그어진 낱말 수, hit: [[true|false…]…] }.
      낱말 상자 가운데 높이(25~80%)에서 한 줄 픽셀이 낱말 폭 대부분을 끊김 없이 이어 가면 취소선 — 글자는 글자 사이가 비어 있어서 이렇게 길게 이어지지 않아요.
      빨간 선(재구성 앱·컬러 출력): 폭 60% 이상 · 검은 선(흑백 출력·스캔): 폭 85% 이상이고 낱말이 2글자 이상 넓이일 때만 */
  function strikes(img, lines) {
    const W = img.width, H = img.height, D = img.data; let n = 0;
    const red = i => D[i] > 140 && D[i] - D[i + 1] > 60 && D[i] - D[i + 2] > 60 && Math.abs(D[i + 1] - D[i + 2]) < 40;   // 빨강(주황 띠·배경은 아님)
    const dark = i => D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11 < 110;
    const run = (y, x0, x1, f) => { let best = 0, cur = 0, gap = 0; for (let x = x0; x <= x1; x++) { if (f((y * W + x) * 4)) { cur += gap + 1; gap = 0; if (cur > best) best = cur; } else if (cur && gap < 2) gap++; else { cur = 0; gap = 0; } } return best; };
    const hit = lines.map(ws => ws.map(w => {
      const b = w.b || {}, x0 = Math.max(0, b.x0 | 0), x1 = Math.min(W - 1, b.x1 | 0), y0 = Math.max(0, b.y0 | 0), y1 = Math.min(H - 1, b.y1 | 0), bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bw < 8 || bh < 6) return false;
      /* 선은 얇아요: 긴 줄이 이어진 높이가 낱말 높이의 30%를 넘으면 색 띠·검은 바탕(앱 머리줄 등)이라 취소선이 아님 */
      const band = (f, need) => { let rows = 0, any = 0; for (let y = y0; y <= y1; y++) { const ok = run(y, x0, x1, f) >= need; if (ok) { rows++; if (y >= y0 + bh * 0.25 && y <= y0 + bh * 0.8) any = 1; } } return any && rows <= Math.max(2, bh * 0.3); };
      let warm = 0, tot = 0; for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { const i = (y * W + x) * 4; tot++; if (D[i] - D[i + 2] > 60) warm++; }
      if (warm > tot * 0.35) return false;                                                // 주황·빨강 바탕(안내 띠) 위 글자
      const on = band(red, bw * 0.6) || (bw >= bh * 2 && band(dark, bw * 0.85));
      if (on) n++;
      return on;
    }));
    return { n: n, hit: hit };
  }
  /** 읽기 멈춤·화면 닫음 → 엔진 끄기(메모리 돌려줌) */
  async function ocrStop() { const p = W; W = null; onLog = null; if (p) try { (await p).terminate(); } catch (e) {} }

  const API = { LIM, kindOf, check, mask, detect, hasText, pdfOpen, pdfPageText, pdfRender, imageCanvas, thumb, ocr, ocrStop, strikes, strikeLine, STRIKE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_DOCREAD = API;
})(typeof window !== 'undefined' ? window : this);
