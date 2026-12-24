/* 집예보 PDF 만들기 — '단지 리포트(검증 자료)'를 A4 PDF 파일로(이 기기 안에서 만들고 내려받기, 서버로 보내지 않음)
   대표 2026-12-20 10:12: 'PDF 다운받아 사용할 수 있게' · '한 페이지 한 페이지마다 집예보 표시'.
   ─────────────────────────────────────────────────────────────
   - 라이브러리: assets/vendor/pdf-lib/ (pdf-lib 1.17.1 + @pdf-lib/fontkit 1.1.1, MIT) · 한글 글꼴 나눔고딕(OFL) — 이 사이트 안 파일만 씀(외부 CDN 없음).
     글꼴은 PDF 안에 쓰인 글자만 넣어(subset) 파일이 작아요. 글자는 그림이 아니라 진짜 글자라 복사·검색이 돼요.
   - brand(): 모든 쪽에 집예보 표시 — 머리글(로고·서비스명·문서 이름) · 바닥글(쪽 n / N · 발행 일시(한국 시간) · 출처 · 짧은 안내 한 줄) · 옅은 워터마크.
     다른 PDF 도 같은 함수를 써요(회사 이름은 넣지 않음 — 마지막 쪽 사업자 정보만 법정 표시).
   - 표는 줄 단위로 나눠 쪽을 넘기고(한 줄이 두 쪽에 걸치지 않음) 넘긴 쪽에 표 머리를 다시 그려요. 제목만 쪽 끝에 홀로 남지 않게 다음 내용과 함께 옮겨요.
   - 그래프는 선·점으로 그려(벡터) 확대해도 흐려지지 않아요.
   window.JDJ_DRPDF = { make, brand, download, loadLibs, SAFE, BRAND } · node require 됨(시험·예시 PDF 만들기) */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const CORE = () => root.JDJ_DRPT || (typeof require === 'function' ? require('./danji-report-core.js') : null);
  const W = 595.28, H = 841.89, ML = 42, MR = 42, TOP = 74, BOT = 76, CW = W - ML - MR;
  const BRAND = { name: '집예보', url: 'chrisjangdaejang-ux.github.io/jangdaejang-calc', color: '#087F60', mint: '#A7F3D0' };
  const C = { brand: '#087F60', brandStrong: '#096F55', ink: '#192D32', sub: '#4A5E63', muted: '#5E7277', line: '#E1E8E5', bg: '#F7F9F8', soft: '#E5F5EF', warn: '#B45309', red: '#C92A2A', white: '#FFFFFF', gray: '#9AA4B2' };
  /* 글꼴에 없는 글자 바꾸기(나눔고딕에 ㎡·㎞·①… 없음) */
  const SAFE = [[/㎡/g, 'm²'], [/㎞/g, 'km'], [/℃/g, '°C'], [/①/g, '(1)'], [/②/g, '(2)'], [/③/g, '(3)'], [/✓/g, 'V'], [/−/g, '-'], [/\u00a0/g, ' ']];

  function hex(PL, h) { const n = parseInt(String(h).slice(1), 16); return PL.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); }

  /* ---------- 쪽 그리기 도우미 ---------- */
  function Writer(PL, pdf, F, opt) {
    const self = this; this.PL = PL; this.pdf = pdf; this.F = F; this.opt = opt || {}; this.page = null; this.y = 0; this.missing = new Set(); this.toc = [];
    const cs = new Set(F.reg.getCharacterSet ? F.reg.getCharacterSet() : []);
    this.clean = s => {
      s = String(s == null ? '' : s); SAFE.forEach(([re, to]) => { s = s.replace(re, to); });
      if (!cs.size) return s;
      let o = ''; for (const ch of s) { const cp = ch.codePointAt(0); if (cp < 32) { o += ' '; continue; } if (cs.has(cp)) o += ch; else { self.missing.add(ch); o += '?'; } } return o;
    };
    this.col = h => hex(PL, h);
  }
  Writer.prototype.newPage = function () { this.page = this.pdf.addPage([W, H]); this.y = TOP; return this.page; };
  Writer.prototype.room = function () { return H - BOT - this.y; };
  Writer.prototype.ensure = function (h) { if (!this.page || this.room() < h) { this.newPage(); return true; } return false; };
  Writer.prototype.width = function (t, size, bold) { return (bold ? this.F.bold : this.F.reg).widthOfTextAtSize(this.clean(t), size); };
  /** 글을 폭 w 에 맞게 줄로 나눔(띄어쓰기에서 먼저 끊고, 한 낱말이 너무 길면 글자 단위로) */
  Writer.prototype.wrap = function (text, size, w, bold) {
    const f = bold ? this.F.bold : this.F.reg, out = [];
    String(text == null ? '' : text).split('\n').forEach(par => {
      const words = this.clean(par).split(/(\s+)/); let line = '';
      const push = () => { out.push(line.replace(/\s+$/, '')); line = ''; };
      for (const wd of words) {
        if (!wd) continue;
        const t = line + wd;
        if (f.widthOfTextAtSize(t, size) <= w) { line = t; continue; }
        if (/^\s+$/.test(wd)) { push(); continue; }
        if (line.trim()) push();
        if (f.widthOfTextAtSize(wd, size) <= w) { line = wd; continue; }
        let cur = ''; for (const ch of wd) { if (f.widthOfTextAtSize(cur + ch, size) > w && cur) { out.push(cur); cur = ''; } cur += ch; } line = cur;
      }
      if (line.trim() || !out.length) push();
    });
    return out;
  };
  /** 한 줄 그리기(위에서 잰 y = 글자 윗선) */
  Writer.prototype.line = function (t, x, y, size, o) {
    o = o || {}; const f = o.bold ? this.F.bold : this.F.reg, s = this.clean(t);
    let xx = x; if (o.align === 'right') xx = x - f.widthOfTextAtSize(s, size); else if (o.align === 'center') xx = x - f.widthOfTextAtSize(s, size) / 2;
    (o.page || this.page).drawText(s, { x: xx, y: H - y - size * 0.86, size, font: f, color: this.col(o.color || C.ink), opacity: o.opacity == null ? 1 : o.opacity });
    return f.widthOfTextAtSize(s, size);
  };
  /** 문단: 흐름(현재 y)에서 그리고 y 를 내림. 쪽이 모자라면 줄 단위로 다음 쪽 */
  Writer.prototype.para = function (t, o) {
    o = o || {}; const size = o.size || 10, lh = o.lh || size * 1.55, x = o.x || ML, w = o.w || CW;
    const lines = this.wrap(t, size, w, o.bold);
    if (lines.length <= 5) this.ensure(lines.length * lh);   // 짧은 문단은 쪽을 나누지 않음(한 줄만 다음 쪽에 남지 않게)
    for (const ln of lines) { this.ensure(lh); this.line(ln, x, this.y, size, o); this.y += lh; }
    this.y += o.after == null ? 4 : o.after;
    return lines.length;
  };
  Writer.prototype.rect = function (x, y, w, h, o) {
    o = o || {}; (o.page || this.page).drawRectangle({ x, y: H - y - h, width: w, height: h, color: o.fill ? this.col(o.fill) : undefined, borderColor: o.stroke ? this.col(o.stroke) : undefined, borderWidth: o.stroke ? (o.bw || 0.8) : 0, opacity: o.opacity == null ? 1 : o.opacity, borderOpacity: o.opacity == null ? 1 : o.opacity });
  };
  Writer.prototype.hline = function (x1, x2, y, o) { o = o || {}; (o.page || this.page).drawLine({ start: { x: x1, y: H - y }, end: { x: x2, y: H - y }, thickness: o.t || 0.7, color: this.col(o.color || C.line), dashArray: o.dash, opacity: o.opacity == null ? 1 : o.opacity }); };
  /** 누르면 열리는 주소(링크) 영역 */
  Writer.prototype.link = function (x, y, w, h, url) {
    try {
      const PL = this.PL, ctx = this.pdf.context;
      const a = ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, H - y - h, x + w, H - y], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PL.PDFString.of(url) } });
      this.page.node.addAnnot(ctx.register(a));
    } catch (e) { /* 링크를 못 달아도 주소 글자는 남아 있음 */ }
  };
  /** 절 제목(다음 내용 min 높이와 함께 — 제목만 쪽 끝에 남지 않게) */
  Writer.prototype.h2 = function (no, t, o) {
    o = o || {}; if (o.newPage) this.newPage(); else this.ensure(26 + (o.keep || 90));
    this.toc.push({ no, t, page: this.pdf.getPageCount() });
    let bw = 0; if (no) { bw = Math.max(22, this.width(String(no), 11, true) + 10); this.rect(ML, this.y + 1, bw, 18, { fill: C.brand }); this.line(String(no), ML + bw / 2, this.y + 4, 11, { bold: true, color: C.white, align: 'center' }); }
    this.line(t, ML + (no ? bw + 8 : 0), this.y + 2, 14.5, { bold: true });
    this.y += 24; this.hline(ML, W - MR, this.y, { color: C.ink, t: 0.9 }); this.y += 10;
  };
  Writer.prototype.h3 = function (t, keep) { this.ensure(20 + (keep || 60)); this.line(t, ML, this.y, 11.5, { bold: true, color: C.brandStrong }); this.y += 19; };
  /** 표: cols = [{h, w(비율), al('l'|'r'|'c')}], rows = [[칸 글 | {t, sub, bold, color}]] — 줄 단위로 쪽을 넘기고 머리를 다시 그림 */
  Writer.prototype.table = function (cols, rows, o) {
    o = o || {}; const size = o.size || 9.2, lh = size * 1.42, pad = 5, x0 = o.x || ML, tw = o.w || CW, sumW = cols.reduce((a, c) => a + c.w, 0);
    const ws = cols.map(c => c.w / sumW * tw), xs = []; let ax = x0; ws.forEach(w => { xs.push(ax); ax += w; });
    const cellLines = (cell, i) => {
      const c = cell && typeof cell === 'object' ? cell : { t: cell };
      const main = this.wrap(c.t == null ? '' : c.t, size, ws[i] - pad * 2, c.bold), sub = c.sub ? this.wrap(c.sub, size - 1.6, ws[i] - pad * 2) : [];
      return { main, sub, c };
    };
    const head = () => {
      const hl = cols.map((c, i) => this.wrap(c.h, size - 0.6, ws[i] - pad * 2, true)), hh = Math.max(...hl.map(l => l.length)) * lh + pad * 2;
      this.rect(x0, this.y, tw, hh, { fill: C.bg });
      hl.forEach((ls, i) => ls.forEach((ln, k) => this.line(ln, cols[i].al === 'r' ? xs[i] + ws[i] - pad : cols[i].al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad, this.y + pad + k * lh, size - 0.6, { bold: true, color: C.sub, align: cols[i].al === 'r' ? 'right' : cols[i].al === 'c' ? 'center' : 'left' })));
      this.y += hh; this.hline(x0, x0 + tw, this.y, { color: C.gray, t: 0.8 });
    };
    const measured = rows.map(r => { const cl = r.map(cellLines); const hgt = Math.max(...cl.map(x => x.main.length * lh + x.sub.length * (lh - 2))) + pad * 2; return { cl, hgt, hl: r.hl }; });
    const headH = Math.max(...cols.map((c, i) => this.wrap(c.h, size - 0.6, ws[i] - pad * 2, true).length)) * lh + pad * 2;
    /* 머리 + 첫 두 줄이 들어갈 자리가 없으면 새 쪽에서 시작 */
    this.ensure(headH + measured.slice(0, 2).reduce((a, m) => a + m.hgt, 0) + 4);
    head();
    measured.forEach((m, ri) => {
      if (this.room() < m.hgt) { this.newPage(); if (o.cont) { this.line(o.cont + ' (이어서)', ML, this.y, 9.5, { bold: true, color: C.muted }); this.y += 16; } head(); }
      if (m.hl) this.rect(x0, this.y, tw, m.hgt, { fill: C.soft });
      m.cl.forEach((x, i) => {
        const al = cols[i].al, tx = al === 'r' ? xs[i] + ws[i] - pad : al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad, A = al === 'r' ? 'right' : al === 'c' ? 'center' : 'left';
        let yy = this.y + pad;
        x.main.forEach(ln => { this.line(ln, tx, yy, size, { bold: x.c.bold, color: x.c.color || C.ink, align: A }); yy += lh; });
        x.sub.forEach(ln => { this.line(ln, tx, yy, size - 1.6, { color: x.c.subColor || C.muted, align: A }); yy += lh - 2; });
      });
      this.y += m.hgt; this.hline(x0, x0 + tw, this.y, { color: C.line, t: 0.6 });
    });
    this.y += o.after == null ? 8 : o.after;
  };
  /** 숫자 칸(2 × 2) */
  Writer.prototype.stats = function (items) {
    const gap = 8, cols = 2, bw = (CW - gap) / cols, bh = 66;
    const rowsN = Math.ceil(items.length / cols); this.ensure(rowsN * (bh + gap));
    items.forEach((it, i) => {
      const x = ML + (i % cols) * (bw + gap), y = this.y + Math.floor(i / cols) * (bh + gap);
      this.rect(x, y, bw, bh, { fill: it.key ? C.soft : '#F7F9F8', stroke: it.key ? '#B8DDD0' : C.line });
      this.line(it.k, x + 10, y + 9, 9, { color: C.sub, bold: true });
      const vs = it.v.length > 16 ? 15 : 17; this.line(it.v, x + 10, y + 24, vs, { bold: true, color: it.key ? C.brandStrong : C.ink });
      const sub = this.wrap(it.d || '', 8.2, bw - 20); sub.slice(0, 2).forEach((ln, k) => this.line(ln, x + 10, y + 45 + k * 10.5, 8.2, { color: C.muted }));
    });
    this.y += rowsN * (bh + gap) + 2;
  };

  /* ---------- 그래프(벡터) ---------- */
  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= n) || mag * 10;
    const a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = []; for (let v = a; v <= b + st / 2; v += st) out.push(Math.round(v)); return out;
  }
  Writer.prototype.priceChart = function (R) {
    const T = R.trend, ch = 190, PL = this.PL; this.ensure(ch + 36);
    const x0 = ML + 44, x1 = W - MR - 6, y0 = this.y + 20, y1 = this.y + ch - 22, n = T.ppa.length - 1;
    const pts = T.ppa.map((v, i) => [i, v]).filter(p => p[1] > 0), sg = T.sgg.map((v, i) => [i, v]).filter(p => p[1] > 0);
    this.rect(ML, this.y, CW, ch, { stroke: C.line });
    if (pts.length < 2) { this.line('최근 3년 거래가 적어 가격 흐름 그래프를 그리지 않았어요(아래 월별 표를 보세요).', ML + 12, this.y + ch / 2 - 6, 9.5, { color: C.muted }); this.y += ch + 8; return; }
    const all = pts.map(p => p[1]).concat(sg.map(p => p[1])), tk = niceTicks(Math.min(...all) * 0.97, Math.max(...all) * 1.03, 4), lo = tk[0], hi = tk[tk.length - 1];
    const sx = i => x0 + (n ? i / n : 0) * (x1 - x0), sy = v => y1 - (v - lo) / (hi - lo || 1) * (y1 - y0);
    tk.forEach(v => { this.hline(x0, x1, sy(v), { color: C.line, t: 0.5 }); this.line(v.toLocaleString('ko-KR'), x0 - 5, sy(v) - 4, 7.5, { color: C.muted, align: 'right' }); });
    [0, Math.round(n / 3), Math.round(n * 2 / 3), n].forEach(i => this.line(CORE().ymDot(T.months[i]), sx(i), y1 + 6, 7.5, { color: C.muted, align: i === 0 ? 'left' : i === n ? 'right' : 'center' }));
    const seg = (a, color, t, dash) => { for (let k = 1; k < a.length; k++) this.page.drawLine({ start: { x: sx(a[k - 1][0]), y: H - sy(a[k - 1][1]) }, end: { x: sx(a[k][0]), y: H - sy(a[k][1]) }, thickness: t, color: this.col(color), dashArray: dash }); };
    if (sg.length > 1) seg(sg, C.gray, 1.1, [3, 2.5]);
    seg(pts, C.brand, 1.8);
    pts.forEach(p => this.page.drawCircle({ x: sx(p[0]), y: H - sy(p[1]), size: 2.4, color: this.col(T.few[p[0]] ? C.white : C.brand), borderColor: this.col(C.brand), borderWidth: 1 }));
    this.line('(만 원 / 3.3m², 전용 기준)', ML + 4, this.y + 3, 7, { color: C.muted });
    /* 범례 */
    const ly = this.y + ch + 4; let lx = ML;
    this.page.drawLine({ start: { x: lx, y: H - ly - 4 }, end: { x: lx + 16, y: H - ly - 4 }, thickness: 1.8, color: this.col(C.brand) }); lx += 20; lx += this.line('이 단지(3개월 중간값)', lx, ly, 8, { color: C.sub }) + 10;
    this.page.drawCircle({ x: lx + 3, y: H - ly - 4, size: 2.4, color: this.col(C.white), borderColor: this.col(C.brand), borderWidth: 1 }); lx += 10; lx += this.line('표본 적은 달(3개월 거래 3건 미만)', lx, ly, 8, { color: C.sub }) + 10;
    if (sg.length > 1) { this.page.drawLine({ start: { x: lx, y: H - ly - 4 }, end: { x: lx + 16, y: H - ly - 4 }, thickness: 1.1, color: this.col(C.gray), dashArray: [3, 2.5] }); lx += 20; this.line(`${T.sggName} 전체 아파트`, lx, ly, 8, { color: C.sub }); }
    this.y += ch + 20;
  };
  Writer.prototype.volChart = function (R) {
    const T = R.trend, ch = 110; this.ensure(ch + 24);
    const x0 = ML + 44, x1 = W - MR - 6, y0 = this.y + 18, y1 = this.y + ch - 20, n = T.cnt.length, mx = Math.max(1, ...T.cnt), bw = (x1 - x0) / n;
    this.rect(ML, this.y, CW, ch, { stroke: C.line });
    this.line('(건)', ML + 4, this.y + 3, 7, { color: C.muted });
    const tk = niceTicks(0, mx, 3).filter(v => v <= Math.max(mx, 1) * 1.001 || v === 0); const top = Math.max(mx, tk[tk.length - 1] || 1);
    const sy = v => y1 - v / top * (y1 - y0);
    tk.forEach(v => { this.hline(x0, x1, sy(v), { color: C.line, t: 0.5 }); this.line(String(v), x0 - 5, sy(v) - 4, 7.5, { color: C.muted, align: 'right' }); });
    T.cnt.forEach((c, i) => { if (c > 0) this.rect(x0 + i * bw + 1, sy(c), Math.max(1, bw - 2), y1 - sy(c), { fill: T.pending && T.months[i] === T.pending ? '#B8DDD0' : '#087F60' }); });
    [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1].forEach(i => this.line(CORE().ymDot(T.months[i]), x0 + i * bw + bw / 2, y1 + 5, 7.5, { color: C.muted, align: i === 0 ? 'left' : i === n - 1 ? 'right' : 'center' }));
    this.y += ch + 6;
  };

  /* ---------- 모든 쪽 집예보 표시 ---------- */
  /** pdf 의 모든 쪽에 머리글·바닥글·워터마크. o = { doc: 문서 이름(머리글 오른쪽), issued: '2026-12-20 10:30', source, note, wm } */
  function brand(PL, pdf, F, o) {
    o = o || {}; const pages = pdf.getPages(), N = pages.length;
    const w = new Writer(PL, pdf, F); const col = h => hex(PL, h);
    const logo = 'M0 4.4 Q0 0 4.4 0 H15.6 Q20 0 20 4.4 V15.6 Q20 20 15.6 20 H4.4 Q0 20 0 15.6 Z';
    pages.forEach((pg, i) => {
      const { width: pw, height: ph } = pg.getSize(), L = 42, Rr = pw - 42;
      /* 워터마크(여백 전용·연함 — 오른쪽 바깥 여백에만 세로 표시해 그래프·표·숫자를 가리지 않음) */
      const wm = w.clean(o.wm || BRAND.name), ws = 9.5, wf = F.bold, tw = wf.widthOfTextAtSize(wm, ws);
      pg.drawText(wm, { x: pw - 14, y: ph / 2 - tw / 2, size: ws, font: wf, color: col(BRAND.color), opacity: 0.14, rotate: PL.degrees(90) });
      /* 머리글: 로고 + 집예보 · 오른쪽 문서 이름 */
      pg.drawSvgPath(logo, { x: L, y: ph - 24, scale: 0.9, color: col(BRAND.color) });
      pg.drawSvgPath('M4 9.6 L10 4.6 L16 9.6', { x: L, y: ph - 24, scale: 0.9, borderColor: col('#FFFFFF'), borderWidth: 1.3 });
      pg.drawSvgPath('M5.8 9 V15.6 H14.2 V9 Z', { x: L, y: ph - 24, scale: 0.9, color: col('#FFFFFF') });
      pg.drawCircle({ x: L + 15.2 * 0.9, y: ph - 24 - 4.8 * 0.9, size: 1.1, color: col(BRAND.mint) });
      pg.drawText(w.clean(BRAND.name), { x: L + 24, y: ph - 39, size: 12.5, font: F.bold, color: col(C.ink) });
      if (o.doc) { const t = w.clean(o.doc).slice(0, 60), s = 8.5; pg.drawText(t, { x: Rr - F.reg.widthOfTextAtSize(t, s), y: ph - 37, size: s, font: F.reg, color: col(C.muted) }); }
      pg.drawLine({ start: { x: L, y: ph - 50 }, end: { x: Rr, y: ph - 50 }, thickness: 0.8, color: col(BRAND.color), opacity: 0.6 });
      /* 바닥글: 발행 일시·출처 / 쪽 n / N / 안내 한 줄 */
      pg.drawLine({ start: { x: L, y: 58 }, end: { x: Rr, y: 58 }, thickness: 0.6, color: col(C.line) });
      const left = w.clean(`${BRAND.name} · 발행 ${o.issued || ''}(한국 시간)${o.source ? ' · 출처: ' + o.source : ''}`);
      const fs = 7.4; let lt = left; while (F.reg.widthOfTextAtSize(lt, fs) > Rr - L - 60 && lt.length > 10) lt = lt.slice(0, -2);
      if (lt !== left) lt = lt.replace(/.$/, '…');
      pg.drawText(lt, { x: L, y: 45, size: fs, font: F.reg, color: col(C.sub) });
      const pn = `${i + 1} / ${N}`; pg.drawText(pn, { x: Rr - F.bold.widthOfTextAtSize(pn, 8.5), y: 45, size: 8.5, font: F.bold, color: col(C.ink) });
      if (o.note) { let nt = w.clean(o.note); while (F.reg.widthOfTextAtSize(nt, 7) > Rr - L && nt.length > 10) nt = nt.slice(0, -2); pg.drawText(nt, { x: L, y: 33, size: 7, font: F.reg, color: col(C.muted) }); }
    });
    return N;
  }

  /* ---------- 리포트 본문 ---------- */
  /** 글꼴 줄이기: 쓰인 글리프만 남기고 나머지 글리프 자료를 비운 TTF(글리프 번호·글자표는 그대로 → 폭·배치가 같음).
      pdf-lib 내장 subset(@pdf-lib/fontkit 1.1.1)은 나눔고딕 일부 글자를 빈칸으로 만드는 문제가 있어(12/20 예시 PDF로 확인) 쓰지 않아요.
      합성 글리프는 부품 글리프도 함께 남겨요. 원본 글꼴 파일은 바꾸지 않아요(이 PDF 안에만 줄인 글꼴이 들어감). */
  function trimTTF(bytes, keep) {
    const src = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
    const n = dv.getUint16(4), T = {}, order = [];
    for (let i = 0; i < n; i++) { const p = 12 + i * 16, tag = String.fromCharCode(src[p], src[p + 1], src[p + 2], src[p + 3]); T[tag] = { off: dv.getUint32(p + 8), len: dv.getUint32(p + 12) }; order.push(tag); }
    if (!T.glyf || !T.loca || !T.head || !T.maxp) return src;
    const longLoca = dv.getInt16(T.head.off + 50) === 1, ng = dv.getUint16(T.maxp.off + 4);
    const loc = i => longLoca ? dv.getUint32(T.loca.off + i * 4) : dv.getUint16(T.loca.off + i * 2) * 2;
    const set = new Set([0]); const stack = Array.from(keep || []).filter(g => g >= 0 && g < ng);
    while (stack.length) {
      const g = stack.pop(); if (set.has(g) && g !== 0) continue; set.add(g);
      const a = T.glyf.off + loc(g), b = T.glyf.off + loc(g + 1); if (b - a < 10 || dv.getInt16(a) >= 0) continue;
      let p = a + 10, fl; do { fl = dv.getUint16(p); const ci = dv.getUint16(p + 2); if (!set.has(ci)) stack.push(ci); p += 4 + (fl & 1 ? 4 : 2) + (fl & 8 ? 2 : fl & 0x40 ? 4 : fl & 0x80 ? 8 : 0); } while (fl & 0x20);
    }
    const parts = [], nl = new Uint8Array((ng + 1) * 4), nlv = new DataView(nl.buffer); let o = 0;
    for (let g = 0; g < ng; g++) {
      nlv.setUint32(g * 4, o);
      if (set.has(g)) { const a = loc(g), b = loc(g + 1); if (b > a) { const len = b - a, pad = (4 - len % 4) % 4; parts.push(src.subarray(T.glyf.off + a, T.glyf.off + b)); if (pad) parts.push(new Uint8Array(pad)); o += len + pad; } }
    }
    nlv.setUint32(ng * 4, o);
    const glyf = new Uint8Array(o); let q = 0; parts.forEach(x => { glyf.set(x, q); q += x.length; });
    const head = src.slice(T.head.off, T.head.off + T.head.len); new DataView(head.buffer).setInt16(50, 1); new DataView(head.buffer).setUint32(8, 0);
    const data = {}; order.forEach(t => { data[t] = t === 'glyf' ? glyf : t === 'loca' ? nl : t === 'head' ? head : src.subarray(T[t].off, T[t].off + T[t].len); });
    let size = 12 + n * 16; order.forEach(t => { size += data[t].length + ((4 - data[t].length % 4) % 4); });
    const out = new Uint8Array(size), ov = new DataView(out.buffer); out.set(src.subarray(0, 12), 0);
    let p = 12 + n * 16;
    order.forEach((t, i) => {
      const d = data[t]; out.set(d, p); let sum = 0; for (let k = 0; k < d.length; k += 4) sum = (sum + ((d[k] << 24) | ((d[k + 1] || 0) << 16) | ((d[k + 2] || 0) << 8) | (d[k + 3] || 0))) >>> 0;
      const r = 12 + i * 16; for (let k = 0; k < 4; k++) out[r + k] = t.charCodeAt(k); ov.setUint32(r + 4, sum); ov.setUint32(r + 8, p); ov.setUint32(r + 12, d.length);
      p += d.length + ((4 - d.length % 4) % 4);
    });
    return out;
  }
  /** 한 번 그려 쓰인 글자를 모으고(1차), 그 글자만 남긴 글꼴로 다시 그려 저장(2차) — 두 번 모두 같은 글리프 번호라 배치가 똑같아요 */
  async function make(R, o) {
    o = o || {}; const PL = o.PDFLib || root.PDFLib, fk = o.fontkit || root.fontkit;
    if (!PL || !fk) throw new Error('PDF 라이브러리를 불러오지 못했어요.');
    if (!R || R.err) throw new Error((R && R.msg) || '리포트 자료가 없어요.');
    const one = await render(R, o, o.fonts);
    const fkReg = fk.create(o.fonts.reg), fkBold = fk.create(o.fonts.bold), ids = (font, strs) => { const g = new Set(); strs.forEach(t => font.layout(t).glyphs.forEach(x => g.add(x.id))); return g; };
    const small = { reg: trimTTF(o.fonts.reg, ids(fkReg, one.used.reg)), bold: trimTTF(o.fonts.bold, ids(fkBold, one.used.bold)) };
    const two = await render(R, o, small);
    const bytes = await two.pdf.save({ useObjectStreams: true });
    return { bytes, pages: two.pdf.getPageCount(), missing: two.missing, toc: two.toc, fileName: R.danji.file, fontBytes: small.reg.length + small.bold.length };
  }
  /** 쪽의 drawText 를 감싸 그린 글을 모음(글꼴별) */
  function tracked(pdf, F) {
    const used = { reg: new Set(), bold: new Set() }, add = pdf.addPage.bind(pdf);
    const wrapPg = pg => { if (pg.__jt) return pg; const dt = pg.drawText.bind(pg); pg.drawText = (t, op) => { (op && op.font === F.bold ? used.bold : used.reg).add(String(t)); return dt(t, op); }; pg.__jt = 1; return pg; };
    pdf.addPage = (...a) => wrapPg(add(...a)); const gp = pdf.getPages.bind(pdf); pdf.getPages = () => gp().map(wrapPg); const g1 = pdf.getPage.bind(pdf); pdf.getPage = i => wrapPg(g1(i));
    return used;
  }
  async function render(R, o, fonts) {
    const PL = o.PDFLib || root.PDFLib, fk = o.fontkit || root.fontkit, K = CORE();
    const pdf = await PL.PDFDocument.create(); pdf.registerFontkit(fk);
    const F = { reg: await pdf.embedFont(fonts.reg, { subset: false }), bold: await pdf.embedFont(fonts.bold, { subset: false }) };
    const used = tracked(pdf, F);
    const d = R.danji, w = new Writer(PL, pdf, F, o), won = K.won, man = K.manTxt, fl = f => f == null ? '-' : f + '층', m2 = a => `${a}m²`;
    pdf.setTitle(`집예보 단지 리포트(검증 자료) — ${d.apt} ${d.band}`); pdf.setAuthor(BRAND.name); pdf.setCreator(BRAND.name); pdf.setProducer(BRAND.name);
    pdf.setSubject('공공 실거래 자료로 정리한 아파트 단지 리포트'); pdf.setKeywords(['집예보', '단지 리포트', d.apt, d.addr]); pdf.setLanguage('ko-KR');
    try { pdf.setCreationDate(o.now ? new Date(o.now) : new Date()); pdf.setModificationDate(o.now ? new Date(o.now) : new Date()); } catch (e) {}
    const s = R.sum12;

    /* 표지 */
    w.newPage();
    const cy = TOP + 6; w.rect(ML, cy, CW, 250, { fill: C.brand });
    w.line('단지 리포트(검증 자료)', ML + 22, cy + 22, 11, { bold: true, color: '#D7F2E8' });
    let ty = cy + 44; w.wrap(d.apt, 28, CW - 44, true).slice(0, 3).forEach(ln => { w.line(ln, ML + 22, ty, 28, { bold: true, color: C.white }); ty += 36; });
    w.line(d.addr + (d.jibun ? '' : ''), ML + 22, ty + 4, 12.5, { color: '#E5F5EF' }); ty += 26;
    const chips = (d.pyeong ? [`${d.pyeong}평형`, `공급 ${m2(Math.round(d.sup * 10) / 10)} · 전용 ${m2(d.area)}`] : [`${d.band}`, `전용 ${m2(d.area)}(${d.py}평) · 평형 확인 중`]).concat(d.built ? [`${d.built}년 준공`] : []);
    let cx = ML + 22; chips.forEach(t => { const tw = w.width(t, 10, true) + 16; w.rect(cx, ty, tw, 20, { fill: '#096F55' }); w.line(t, cx + 8, ty + 5, 10, { bold: true, color: C.white }); cx += tw + 6; });
    ty += 34; w.line(`발행 ${R.issued.ko}(한국 시간)`, ML + 22, ty, 10, { color: '#E5F5EF' });
    w.line(`실거래 자료: ${R.period.gotKo}까지 신고된 거래`, ML + 22, ty + 15, 10, { color: '#E5F5EF' });
    w.y = cy + 250 + 18;
    if (d.bands.length > 1) { w.para(`이 단지의 다른 평형: ${d.bands.filter(b => b.band !== d.band).map(b => `${b.band}(전용 ${m2(b.area)}, 3년 거래 ${b.n}건)`).join(' · ')} — 평형마다 따로 리포트를 만들 수 있어요.`, { size: 9, color: C.muted }); }
    const tocN = (o.preview ? 3 : 9) + (!o.preview && R.appendix && R.appendix.trades12.length > R.recent.length ? 1 : 0) + (!o.preview && R.appendix && R.appendix.rents12.length > (R.rent ? R.rent.recent.length : 0) ? 1 : 0);
    w.h3(o.preview ? '미리 보기에 담긴 쪽(결제하면 전체 9개 장 + 부록)' : '이 리포트에 담긴 것', 150); const tocY = w.y; w.y += tocN * 17 + 10;
    w.rect(ML, w.y, CW, 64, { fill: '#F7F9F8', stroke: C.line });
    const yy = w.y; w.y += 9;
    w.para('이 리포트는 국토교통부 실거래가 등 공공기관 자료만으로 만들었어요. 숫자마다 기간과 출처를 함께 적었고, 앞으로의 가격을 말하지 않아요. 특정 단지를 사거나 팔라고 권하지 않는 참고 자료예요.', { size: 9.2, x: ML + 12, w: CW - 24, color: C.sub });
    w.y = yy + 72;

    /* 1. 요약 — 기간별 건수·중간값, 최신 실거래 10건 */
    w.h2(1, '한눈에 요약', { newPage: true });
    w.stats([
      { k: '최근 1년 거래 중간값', v: s.n ? won(s.med) : '거래 없음', d: s.n ? `${s.n}건${s.nDirect ? `(직거래 ${s.nDirect}건 포함)` : ''} · 평당가 ${s.nSup ? `평형 기준 ${man(s.medPpaSup)} · ` : ''}전용 기준 ${man(s.medPpa)}` : '최근 1년(아래 기간) 이 평형 매매가 없어요', key: true },
      { k: '전세가율(매매 대비 전세)', v: R.jr ? R.jr.pct + '%' : '자료 없음', d: R.jr ? `${R.jr.atKo} 기준 3개월 중간값 · 매매 ${won(R.jr.s)} · 전세 ${won(R.jr.j)}` : '같은 달 매매·전세 계약이 함께 있어야 계산돼요' },
      { k: '최근 1년 최고가', v: s.hi ? won(s.hi.amt) : '-', d: s.hi ? `${s.hi.date} 계약${s.hi.direct ? '(직거래)' : ''} · ${fl(s.hi.floor)}${s.hi.pyeong ? ` · ${s.hi.pyeong}평형` : ''} · 평당가 ${s.hi.ppaSup ? `평형 ${man(s.hi.ppaSup)} · ` : ''}전용 ${man(s.hi.ppa)}` : '' },
      { k: '최근 1년 최저가', v: s.lo ? won(s.lo.amt) : '-', d: s.lo ? `${s.lo.date} 계약${s.lo.direct ? '(직거래)' : ''} · ${fl(s.lo.floor)}${s.lo.pyeong ? ` · ${s.lo.pyeong}평형` : ''} · 평당가 ${s.lo.ppaSup ? `평형 ${man(s.lo.ppaSup)} · ` : ''}전용 ${man(s.lo.ppa)}` : '' }
    ]);
    w.h3(`기간별 매매 거래(${d.band}, 직거래 포함)`, 110);
    w.table([{ h: '기간', w: 0.75 }, { h: '계약일 범위', w: 2.1 }, { h: '건수', w: 0.55, al: 'r' }, { h: '거래 금액 중간값', w: 1.35, al: 'r' }, { h: '평당가 평형 기준', w: 1.15, al: 'r' }, { h: '평당가 전용 기준', w: 1.15, al: 'r' }],
      R.periods.map(p => [`최근 ${p.m}개월`, p.span, p.n + '건' + (p.nDirect ? `(직거래 ${p.nDirect}건 포함)` : ''), p.n ? { t: won(p.med), bold: true } : '거래 없음', p.nSup ? man(p.medPpaSup) : (p.n ? '평형 확인 중' : '-'), p.n ? man(p.medPpa) : '-']), { cont: '기간별 매매 거래' });
    w.para(`${R.period.gotKo}까지 신고된 거래 기준 · 중간값은 건수(표본)가 적으면 크게 흔들려요` + (R.period.note ? ` · ${R.period.note}` : ''), { size: 8.6, color: C.muted });
    if (R.allTime) w.para(`자료에 있는 가장 높은 거래(${R.allTime.fromKo}부터 집계): ${won(R.allTime.amt)} · ${R.allTime.date} 계약 · 전용 ${m2(R.allTime.area)} · 전용 3.3m²당 ${man(R.allTime.ppa)}` + (s.n && R.allTime.amt > 0 ? ` · 최근 1년 중간값은 이 값의 ${Math.round(s.med / R.allTime.amt * 1000) / 10}%` : ''), { size: 8.6, color: C.muted });
    w.y += 2; w.h3(`최신 매매 실거래 ${R.recent.length}건${R.recent.length < 10 ? '(최근 3년 자료에 있는 전부)' : ''}`, 90);
    const TCOLS = [{ h: '계약일', w: 1.05 }, { h: '층', w: 0.5, al: 'r' }, { h: '평형(공급·전용)', w: 1.5, al: 'r' }, { h: '거래 금액', w: 1.4, al: 'r' }, { h: '평당가(평형 / 전용)', w: 1.45, al: 'r' }];
    const trow = t => [{ t: t.date, sub: t.direct ? '직거래' : (t.hi ? '그때까지 최고가' : '') }, fl(t.floor), t.pyeong ? { t: `${t.pyeong}평형`, bold: true, sub: `공급 ${m2(Math.round(t.sup * 10) / 10)} · 전용 ${m2(t.area)}` } : { t: '평형 확인 중', sub: `전용 ${m2(t.area)}(${t.py}평)` }, { t: won(t.amt), bold: true }, t.ppaSup ? { t: man(t.ppaSup), sub: `전용 기준 ${man(t.ppa)}` } : { t: man(t.ppa), sub: '전용 기준' }];
    if (R.recent.length) w.table(TCOLS, R.recent.map(trow), { cont: '최신 매매 실거래' }); else w.para('최근 3년 개별 거래가 없어요.', { size: 9.5, color: C.muted });
    w.para(`해제(취소) 신고 거래는 뺐어요. ${d.supSay} 평당가 = 거래 금액 × 3.305785 ÷ 면적(평형 기준은 공급면적, 전용 기준은 전용면적). ${d.supSrc}${d.sup ? '' : ' 이 단지는 공급면적 자료를 아직 확인하지 못해 전용 기준만 적었어요.'} 모든 거래는 집예보 무료 화면에서도 볼 수 있어요.`, { size: 8.4, color: C.muted });

    /* 2. 전세·월세 */
    w.h2(2, '전세·월세', { keep: 150 });
    if (R.jr) w.para(`전세가율 ${R.jr.pct}% — ${R.jr.atKo} 기준 같은 평형 3개월 중간값: 매매 ${won(R.jr.s)}, 전세 ${won(R.jr.j)} · 매매와 전세의 차이 ${won(R.jr.s - R.jr.j)}`, { size: 10, bold: true });
    if (R.rent && R.rent.recent.length) {
      w.table([{ h: '계약일', w: 1.1 }, { h: '구분', w: 0.75, al: 'c' }, { h: '층', w: 0.55, al: 'r' }, { h: '보증금 · 월세', w: 1.75, al: 'r' }, { h: '갱신 전(종전)', w: 1.55, al: 'r' }],
        R.rent.recent.slice(0, 5).map(t => [t.date, `${t.kind}${t.type ? '·' + t.type : ''}`, fl(t.floor), { t: t.kind === '전세' ? won(t.dep) : `${won(t.dep)} / 월 ${t.mon.toLocaleString('ko-KR')}만 원`, bold: true }, t.type === '갱신' && (t.prevDep || t.prevMon) ? `${t.prevDep ? won(t.prevDep) : ''}${t.prevMon ? ' / 월 ' + t.prevMon + '만 원' : ''}` : '-']), { cont: '최근 전월세 계약' });
      w.para(`${R.rent.label} · 전세 ${R.rent.nJ}건(보증금 중간값 ${R.rent.nJ ? won(R.rent.medJ) : '-'}) · 월세 ${R.rent.nM}건(보증금 중간값 ${R.rent.nM ? won(R.rent.medMd) : '-'}, 월세 중간값 ${R.rent.nM ? R.rent.medMm.toLocaleString('ko-KR') + '만 원' : '-'}) · 신규 ${R.rent.newN}건 · 갱신 ${R.rent.renewN}건. 신규와 갱신은 가격 수준이 달라 섞어서 판단하지 마세요(갱신은 인상 상한이 있어요).`, { size: 8.6, color: C.muted });
    } else w.para('확보한 자료에서 이 평형의 전월세 계약을 찾지 못했어요. 계약이 없었다는 뜻은 아니에요(신고 대상이 아닌 계약도 있어요).', { size: 9.5, color: C.muted });
    w.para('전세를 끼고 사거나 전세를 줄 때는 등기부의 선순위 채권과 보증보험 가입 가능 여부를 함께 확인해요.', { size: 8.6, color: C.muted });

    /* 3. 흐름 */
    const T = R.trend;
    w.h2(3, '가격·거래량 흐름(최근 3년)', { newPage: true });
    w.para(`${R.period.span3} · 그래프의 값은 그 달까지 3개월 실거래 3.3m²당(전용 기준) 값의 중간값이에요(직거래 포함, 해제 거래 제외). 거래 없는 달은 점을 찍지 않아요.`, { size: 8.8, color: C.muted });
    w.priceChart(R);
    w.h3(`월별 매매 거래 건수 · 3년 ${T.total}건 · 최근 12개월 ${T.n12}건${T.prev12 != null ? ` (그 전 12개월 ${T.prev12}건)` : ''}`, 120);
    w.volChart(R);
    if (T.pending) w.para(`${K.ymKo(T.pending)} 계약은 아직 신고 기한(계약 뒤 30일) 안이라 연한 막대로 표시했어요. 건수가 더 늘 수 있어요.`, { size: 8.4, color: C.muted });
    if (!o.preview) {
      const third0 = Math.ceil(T.months.length / 3); w.h3('월별 표', third0 * 8.2 * 1.42 + third0 * 10 + 40);
      const third = Math.ceil(T.months.length / 3), gW = (CW - 16) / 3;
      const mrows = k => T.months.slice(k * third, (k + 1) * third).map((m, j) => { const i = k * third + j; return [K.ymDot(m), T.ppa[i] > 0 ? T.ppa[i].toLocaleString('ko-KR') + (T.few[i] ? '*' : '') : '-', String(T.cnt[i] || 0)]; });
      const sy0 = w.y; let maxY = sy0;
      for (let k = 0; k < 3; k++) { w.y = sy0; w.table([{ h: '월', w: 1 }, { h: '전용 3.3m²당(만)', w: 1.25, al: 'r' }, { h: '거래', w: 0.7, al: 'r' }], mrows(k), { x: ML + k * (gW + 8), w: gW, size: 8.2, after: 0 }); maxY = Math.max(maxY, w.y); }
      w.y = maxY + 6;
      w.para('* = 표본 적은 달(그 달까지 3개월 거래 3건 미만) · - = 3개월 동안 거래 없음', { size: 8.2, color: C.muted });
    }
    if (o.preview) return finish();

    /* 4. 비교 단지 */
    w.h2(4, '같은 동네 비교 단지', { newPage: true });
    if (R.comps.list.length) {
      const cr = [R.comps.me].concat(R.comps.list), dk = x => x >= 1000 ? (x / 1000).toFixed(1) + 'km' : Math.round(x / 10) * 10 + 'm';
      w.table([{ h: '단지', w: 2.2 }, { h: '전용 3.3m²당(최근 3개월)', w: 1.35, al: 'r' }, { h: '이 단지와 차이', w: 1.15, al: 'r' }, { h: '전세가율', w: 0.75, al: 'r' }, { h: '1년 거래', w: 0.7, al: 'r' }, { h: '준공', w: 0.6, al: 'r' }],
        cr.map(x => { const r = [{ t: x.apt + (x.self ? ' (이 단지)' : ''), bold: !!x.self, sub: `${x.dong} · 전용 ${m2(x.area)}` + (x.dist != null && !x.self ? ` · 직선 ${dk(x.dist)}` : '') + (x.st ? ` · ${x.st.n} ${dk(x.st.m)}` : '') },
          x.ppa ? man(x.ppa) : '최근 3개월 거래 없음', x.self ? '기준' : x.diff ? `${x.diff.man > 0 ? '+' : ''}${x.diff.man.toLocaleString('ko-KR')}만 (${x.diff.pct > 0 ? '+' : ''}${x.diff.pct}%)` : '-', x.jr != null ? x.jr + '%' : '-', x.n12 + '건', x.built ? x.built + '년' : '-']; r.hl = !!x.self; return r; }), { cont: '같은 동네 비교 단지' });
      w.para(`${R.comps.note}. 3.3m²당은 최근 3개월 실거래 중간값(직거래 포함, 전용면적 기준), 전세가율은 같은 달 매매·전세 3개월 중간값 비율, 역 거리는 직선이에요. 광고·제휴 여부는 고르는 데 쓰지 않았어요.${R.comps.sggPpa ? ` 참고: ${T.sggName} 전체 아파트 3.3m²당 ${man(R.comps.sggPpa)}.` : ''} 지금 실거래 비교이지 앞으로의 가격을 뜻하지 않아요.`, { size: 8.6, color: C.muted });
    } else w.para('같은 동네에서 최근 1년 같은 평형 거래가 있는 다른 단지를 찾지 못했어요.', { size: 9.5, color: C.muted });

    /* 5. 지역 인구·수요 */
    const Pp = R.pop;
    w.h2(5, `지역 인구·수요(${Pp.area || d.sgg} · 시·군·구 단위)`, { keep: 120 });
    if (Pp.any) {
      const pr = [];
      if (Pp.a3049) pr.push(['30~40대 인구(주 수요층)', `${Pp.a3049.n ? Pp.a3049.n.toLocaleString('ko-KR') + '명 · ' : ''}${Pp.a3049.fromKo}~${Pp.a3049.toKo} ${Pp.a3049.pct > 0 ? '+' : ''}${Pp.a3049.pct}%`, Pp.a3049.rk ? `시·도 ${Pp.a3049.of}곳 중 ${Pp.a3049.rk}위(증가율)` : '']);
      if (Pp.a65) pr.push(['65세 이상 비중', `${Pp.a65.pct}%${Pp.a65.chg != null ? ` (3년 전보다 ${Pp.a65.chg > 0 ? '+' : ''}${Pp.a65.chg}%p)` : ''} · ${Pp.a65.atKo}`, '']);
      if (Pp.nm) pr.push(['최근 1년 순이동(전입−전출)', `${Pp.nm.n > 0 ? '+' : ''}${Pp.nm.n.toLocaleString('ko-KR')}명 · ${Pp.nm.atKo}까지 12개월`, Pp.nm.rk ? `시·도 ${Pp.nm.of}곳 중 ${Pp.nm.rk}위` : '']);
      if (Pp.nm3049) pr.push(['그중 30~40대 순이동', `${Pp.nm3049.n > 0 ? '+' : ''}${Pp.nm3049.n.toLocaleString('ko-KR')}명 · ${Pp.nm3049.atKo}까지 12개월`, '']);
      w.table([{ h: '지표', w: 1.6 }, { h: '값·기준', w: 2.6 }, { h: '비교', w: 1.3 }], pr.map(r => [{ t: r[0], bold: true }, r[1], r[2]]), { cont: '지역 인구·수요' });
    } else w.para('이 시·군·구의 인구·이동 자료를 확인하지 못했어요(미확인).', { size: 9.6 });
    w.para(`이 단지 주민 통계가 아니라 ${Pp.area || d.sgg} 전체 통계예요. 출처: 행정안전부 주민등록인구 · 통계청 국내인구이동통계. 준비 중(이번 판에 없음): ${Pp.pending.join(' · ')}.`, { size: 8.6, color: C.muted });

    /* 4. 생활환경 */
    w.h2(6, '생활환경(보유 자료)', { newPage: true });
    const L = R.life, lr = [];
    L.st.forEach(x => lr.push(['지하철역', `${x.n}${x.ln ? `(${x.ln})` : ''} — 직선 ${x.m >= 1000 ? (x.m / 1000).toFixed(1) + 'km' : Math.round(x.m / 10) * 10 + 'm'} · 걸어서 약 ${x.w}분(추정)`]));
    if (!L.st.length && L.stFar) lr.push(['지하철역', `직선 1.5km 안에 없어요 · 가장 가까운 곳 ${L.stFar.n} 직선 ${(L.stFar.m / 1000).toFixed(1)}km`]);
    L.rows.forEach(r => lr.push([r.k, r.v]));
    if (lr.length) w.table([{ h: '항목', w: 1 }, { h: '내용', w: 4 }], lr.map(r => [{ t: r[0], bold: true }, r[1]]), { cont: '생활환경' });
    w.para(`미확인(이 리포트에 넣지 않았거나 자료가 없음): ${L.miss.join(' · ')}. 거리는 모두 지도 위 직선 거리이고, 걸어서 몇 분은 직선 거리 × 1.3 ÷ 분당 67m로 어림한 값이에요. 학교는 위치 기준이며 배정 학교를 뜻하지 않아요.${R.notes.length ? ' ' + R.notes.join(' ') : ''}`, { size: 8.6, color: C.muted });

    /* 5. 정비·입주 */
    w.h2(7, '재건축·정비 단계와 입주 예정', { keep: 140 });
    const Z = R.redev;
    w.h3('재건축·재개발 단계', 60);
    if (Z.found) {
      w.para(`${Z.zone.name} — ${Z.zone.type}, 지금 '${Z.zone.stName}' 단계(10단계 중 ${Z.zone.st}단계)${Z.zone.old && Z.zone.nw ? ` · 기존 ${Z.zone.old.toLocaleString('ko-KR')}세대 → 계획 ${Z.zone.nw.toLocaleString('ko-KR')}세대` : ''}`, { size: 10, bold: true });
      if (Z.zone.hist.length) w.table([{ h: '단계', w: 2.2 }, { h: '날짜', w: 1 }], Z.zone.hist.map(h => [h.name, h.ko]), { cont: '정비 단계 기록' });
      w.para(`출처: ${Z.src}(${Z.asofKo} 기준). 단계 이름과 날짜는 자료 그대로예요. 조합원 지위 양도 제한·분담금·이주 시기는 조합·구청에 확인해 주세요.`, { size: 8.6, color: C.muted });
    } else if (Z.covered) w.para(`서울시 정비사업 추진현황(${Z.asofKo} 기준)에 이 단지 이름이나 구역 경계가 없어요. 이 자료로는 진행 중인 재건축·재개발이 확인되지 않아요.`, { size: 9.6 });
    else w.para('미확인 — 정비사업 단계 자료는 지금 서울시 자료만 갖고 있어요. 이 지역은 시·군·구청 정비사업 안내에서 확인해 주세요.', { size: 9.6 });
    w.h3(`입주 예정 물량(${d.sgg} · 청약홈 공고)`, 60);
    if (R.supply && R.supply.rows.length) {
      w.table([{ h: '단지', w: 3 }, { h: '세대', w: 0.8, al: 'r' }, { h: '입주 예정', w: 1, al: 'r' }], R.supply.rows.map(r => [r.name, r.n.toLocaleString('ko-KR'), r.ko]), { cont: '입주 예정 물량' });
      w.para(`합계 ${R.supply.total.toLocaleString('ko-KR')}세대 · 출처: ${R.supply.src}(${R.supply.toKo} 자료 기준, 앞으로 24개월). 청약홈 공고분만이라 조합원 몫·공고 전 사업장은 빠져 실제 입주는 더 많을 수 있어요.`, { size: 8.6, color: C.muted });
    } else if (R.supply) w.para(`청약홈 공고 기준으로 ${d.sgg}에 앞으로 24개월 안 입주 예정 단지가 자료에 없어요(${R.supply.toKo} 자료 기준). 조합원 몫만 있는 재건축 입주는 빠져 있을 수 있어요.`, { size: 9.6 });
    else w.para('입주 예정 자료: 미확인', { size: 9.6 });
    if (R.regulated) w.para(`규제지역(조정대상지역·투기과열지구): 이 리포트를 만든 날 기준 ${R.regulated.on ? '해당돼요 — 대출 한도·세금이 달라질 수 있어요' : '해당하지 않아요'}. 정책은 자주 바뀌니 계약 전 다시 확인해 주세요.`, { size: 9.2 });

    /* 6. 확인할 점 */
    w.h2(8, '계약 전 확인할 점(실거주·투자 공통)', { keep: 160 });
    const SITE = 'https://' + BRAND.url + '/';
    R.checklist.forEach((c, i) => {
      const parts = [c.d]; const links = [];
      if (c.link) links.push([c.lk, SITE + c.link]); if (c.ext) links.push([c.ek, c.ext]);
      const body = w.wrap(parts.join(' '), 9.2, CW - 28), lh = 9.2 * 1.5, need = 16 + body.length * lh + links.length * 13 + 8;
      w.ensure(need);
      w.rect(ML, w.y + 1, 11, 11, { stroke: C.sub, bw: 0.9 });
      w.line(`${i + 1}. ${c.t}`, ML + 18, w.y, 10.2, { bold: true }); w.y += 16;
      body.forEach(ln => { w.line(ln, ML + 18, w.y, 9.2, { color: C.sub }); w.y += lh; });
      links.forEach(([t, u]) => { const tx = `→ ${t}: ${u.replace(/^https:\/\//, '')}`; const tw = w.line(tx, ML + 18, w.y, 8.6, { color: C.brand }); w.link(ML + 18, w.y - 1, tw, 11, u); w.y += 13; });
      w.y += 6;
    });

    /* 7. 출처·한계 */
    w.h2(9, '자료 출처·기준일·한계', { newPage: true });
    w.table([{ h: '자료', w: 3 }, { h: '기준일', w: 1.5 }, { h: '쓴 곳', w: 1.6 }], R.sources.map(x => [x.t, x.at || '-', x.use]), { cont: '자료 출처', size: 8.6 });
    w.h3('알아 두실 점', 100);
    R.limits.forEach(t => w.para('· ' + t, { size: 9, color: C.sub, after: 2 }));
    w.y += 6;
    const B = o.biz || root.JDJ_BIZ;
    if (B && B.name) {
      w.h3('판매자 정보(전자상거래법 표시 사항)', 70);
      w.para([`상호 ${B.name}`, B.ceo ? `대표 ${B.ceo}` : '', B.bizNo ? `사업자등록번호 ${B.bizNo}` : '', B.mailOrderNo ? `통신판매업 신고 ${B.mailOrderNo}` : '', B.addr ? `주소 ${B.addr}` : '', B.tel ? `고객문의 ${B.tel}` : '', B.email ? `이메일 ${B.email}` : ''].filter(Boolean).join(' · '), { size: 8.4, color: C.muted });
    }
    /* 부록: 최근 1년 전체 거래 */
    const A = R.appendix;
    if (A && A.trades12.length > R.recent.length) {
      w.h2('부록', `최근 1년 매매 실거래 전체 ${A.trades12.length}건`, { newPage: true });
      w.para(s.label, { size: 8.6, color: C.muted });
      w.table(TCOLS, A.trades12.map(trow), { cont: '최근 1년 매매 실거래', size: 8.6 });
    }
    if (A && A.rents12.length > (R.rent ? R.rent.recent.length : 0)) {
      w.h2('부록', `최근 1년 전월세 계약 ${A.rents12.length}건${R.rent && R.rent.n12 > A.rents12.length ? `(전체 ${R.rent.n12}건 중 최근 순)` : ''}`, { newPage: true });
      w.table([{ h: '계약일', w: 1.1 }, { h: '구분', w: 0.8, al: 'c' }, { h: '층', w: 0.55, al: 'r' }, { h: '전용', w: 0.9, al: 'r' }, { h: '보증금 · 월세', w: 1.8, al: 'r' }],
        A.rents12.map(t => [t.date, `${t.kind}${t.type ? '·' + t.type : ''}`, fl(t.floor), m2(t.area), t.kind === '전세' ? won(t.dep) : `${won(t.dep)} / 월 ${t.mon.toLocaleString('ko-KR')}만`]), { cont: '최근 1년 전월세 계약', size: 8.6 });
    }
    return finish();
    /* 표지 차례(쪽 번호) — 다 그린 뒤라 쪽 번호를 알아요 */
    function finish() {
    const cover = pdf.getPage(0); let ty2 = tocY;
    const tocList = []; const seen = new Set(); w.toc.forEach(t => { const k = t.no + t.t; if (!seen.has(k) && t.no !== '부록') { seen.add(k); tocList.push(t); } });
    w.toc.filter(t => t.no === '부록').forEach(t => tocList.push(t));
    tocList.slice(0, 11).forEach(t => {
      const lbl = `${t.no === '부록' ? '부록' : t.no + '.'}  ${t.t}`; w.line(lbl, ML + 4, ty2, 10, { page: cover, color: C.sub });
      const pn = `${t.page}쪽`; w.line(pn, W - MR - 4, ty2, 10, { page: cover, color: C.muted, align: 'right' });
      cover.drawLine({ start: { x: ML + 8 + w.width(lbl, 10), y: H - ty2 - 6 }, end: { x: W - MR - 10 - w.width(pn, 10), y: H - ty2 - 6 }, thickness: 0.5, color: w.col(C.line), dashArray: [1, 2] });
      ty2 += 17;
    });
    brand(PL, pdf, F, { doc: `${o.preview ? '미리 보기 · ' : ''}단지 리포트(검증 자료) · ${d.apt} ${d.band}`, issued: R.issued.text, source: o.preview ? '국토교통부 실거래가 등 공공데이터' : '국토교통부 실거래가 등 공공데이터(자세한 출처는 9번)',
      wm: o.preview ? '미리 보기' : '', note: o.preview ? '결제 전 미리 보기(앞 3개 장)예요. 결제하면 비교 단지·지역 인구·생활환경·정비 단계·확인할 점·출처와 부록이 더해져요.' : '공공 자료를 정리한 참고 자료이며 투자 권유가 아니에요. 계약 전 등기부·건축물대장 원본으로 다시 확인하세요.' });
    return { pdf, used, missing: Array.from(w.missing), toc: tocList };
    }
  }

  /* ---------- 브라우저: 라이브러리·글꼴 불러오기 + 내려받기 ---------- */
  const V = () => JB.SITE + 'assets/vendor/pdf-lib/';
  let LIBS = null;
  function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('PDF 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.')); document.head.appendChild(s); }); }
  function bin(u) { return fetch(u).then(r => { if (!r.ok) throw new Error('글꼴을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return r.arrayBuffer(); }).then(b => new Uint8Array(b)); }
  function loadLibs() {
    if (!LIBS) LIBS = Promise.all([root.PDFLib ? null : script(V() + 'pdf-lib.min.js?v=1171'), root.fontkit ? null : script(V() + 'fontkit.umd.min.js?v=111'), bin(V() + 'NanumGothic-Regular.ttf'), bin(V() + 'NanumGothic-Bold.ttf')])
      .then(a => ({ PDFLib: root.PDFLib, fontkit: root.fontkit, fonts: { reg: a[2], bold: a[3] } })).catch(e => { LIBS = null; throw e; });
    return LIBS;
  }
  /** R → PDF 파일 내려받기. 반환 { pages, fileName } */
  async function download(R, o) {
    const L = await loadLibs(), out = await make(R, Object.assign({}, L, o || {}));
    const blob = new Blob([out.bytes], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = (o && o.fileName) || out.fileName; a.rel = 'noopener'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
    return { pages: out.pages, fileName: (o && o.fileName) || out.fileName, url };
  }

  const API = { make, brand, trimTTF, tracked, download, loadLibs, SAFE, BRAND, Writer, A4: { W, H } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_DRPDF = API;
})(typeof window !== 'undefined' ? window : globalThis);
