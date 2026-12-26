/* 집예보 '유형별 리포트(검증 자료)' PDF — assets/type-report-core.js 결과(M)를 A4 PDF 로(이 기기 안에서 만들고 서버로 보내지 않음)
   단지 리포트 PDF(assets/danji-report-pdf.js)의 쪽 그리기 도우미(Writer)·모든 쪽 집예보 표시(brand)·글꼴 줄이기(trimTTF)를 그대로 써요.
   - 모든 쪽: 머리글(로고·집예보·문서 이름) · 바닥글(쪽 n / N · 발행 일시 · 출처 · 안내 한 줄) · 옅은 워터마크(견본은 '견본').
   - 그래프: 거래가 없는 달은 점을 찍지 않고 선을 끊어요(0원으로 그리지 않음).
   - 미래가치 점수·예측 문구 없음(type-report-core.js NO_FV 검사).
   window.JDJ_TRPDF = { make } · node require 됨 */
(function (root) {
  'use strict';
  const DR = () => root.JDJ_DRPDF || (typeof require === 'function' ? require('./danji-report-pdf.js') : null);
  const W = 595.28, H = 841.89, ML = 42, MR = 42, TOP = 74, CW = W - ML - MR;
  const C = { brand: '#4338CA', ink: '#191F28', sub: '#4E5968', muted: '#6B7684', line: '#E5E8EB', bg: '#F2F4F6', soft: '#EEF0FF', white: '#FFFFFF', gray: '#9AA4B2', teal: '#0F766E' };
  const n0 = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const ymDot = ym => `${String(ym).slice(0, 4)}.${String(ym).slice(4, 6)}`;

  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= n) || mag * 10;
    const a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = []; for (let v = a; v <= b + st / 2; v += st) out.push(Math.round(v)); return out;
  }
  /** 값 선 그래프: 거래 없는 달(null)은 건너뛰고 선을 끊음 */
  function chart(w, blk) {
    const mo = blk.mo, mo2 = blk.mo2, dots = blk.dots, ch = 200; w.ensure(ch + 30);
    const x0 = ML + 48, x1 = W - MR - 8, y0 = w.y + 22, y1 = w.y + ch - 22, n = mo.months.length - 1;
    w.rect(ML, w.y, CW, ch, { stroke: C.line });
    const vals = mo.val.filter(v => v != null).concat(mo2 ? mo2.val.filter(v => v != null) : []).concat(dots ? dots.val.filter(v => v != null) : []);
    if (mo.val.filter(v => v != null).length < 2) { w.line('최근 3년 거래가 적어 가격 선을 그리지 않았어요(아래 월별 표를 보세요).', ML + 12, w.y + ch / 2 - 6, 9.5, { color: C.muted }); w.y += ch + 8; return; }
    const tk = niceTicks(Math.min(...vals) * 0.96, Math.max(...vals) * 1.04, 4), lo = tk[0], hi = tk[tk.length - 1];
    const sx = i => x0 + (n ? i / n : 0) * (x1 - x0), sy = v => y1 - (v - lo) / (hi - lo || 1) * (y1 - y0);
    tk.forEach(v => { w.hline(x0, x1, sy(v), { color: C.line, t: 0.5 }); w.line(n0(v), x0 - 5, sy(v) - 4, 7.5, { color: C.muted, align: 'right' }); });
    [0, Math.round(n / 3), Math.round(n * 2 / 3), n].forEach(i => w.line(ymDot(mo.months[i]), sx(i), y1 + 6, 7.5, { color: C.muted, align: i === 0 ? 'left' : i === n ? 'right' : 'center' }));
    const series = (m, color, t, dash) => {
      for (let i = 1; i < m.val.length; i++) if (m.val[i] != null && m.val[i - 1] != null) w.page.drawLine({ start: { x: sx(i - 1), y: H - sy(m.val[i - 1]) }, end: { x: sx(i), y: H - sy(m.val[i]) }, thickness: t, color: w.col(color), dashArray: dash });
      m.val.forEach((v, i) => { if (v != null) w.page.drawCircle({ x: sx(i), y: H - sy(v), size: 2.3, color: w.col(m.few[i] ? C.white : color), borderColor: w.col(color), borderWidth: 1 }); });
    };
    if (mo2) series(mo2, C.gray, 1.1, [3, 2.5]);
    series(mo, C.brand, 1.8);
    if (dots) dots.val.forEach((v, i) => { if (v != null) { const x = sx(i), y = H - sy(v); w.page.drawSquare({ x: x - 3, y: y - 3, size: 6, color: w.col(C.teal), opacity: 0.85 }); } });
    w.line(`(${blk.valLab})`, ML + 4, w.y + 4, 7, { color: C.muted });
    const ly = w.y + ch + 4; let lx = ML;
    w.page.drawLine({ start: { x: lx, y: H - ly - 4 }, end: { x: lx + 16, y: H - ly - 4 }, thickness: 1.8, color: w.col(C.brand) }); lx += 20; lx += w.line(blk.nameLab, lx, ly, 8, { color: C.sub }) + 10;
    if (mo2) { w.page.drawLine({ start: { x: lx, y: H - ly - 4 }, end: { x: lx + 16, y: H - ly - 4 }, thickness: 1.1, color: w.col(C.gray), dashArray: [3, 2.5] }); lx += 20; lx += w.line(blk.name2, lx, ly, 8, { color: C.sub }) + 10; }
    if (dots) { w.page.drawSquare({ x: lx, y: H - ly - 7, size: 6, color: w.col(C.teal) }); lx += 10; lx += w.line(blk.dotsLab || '이 건물', lx, ly, 8, { color: C.sub }) + 10; }
    w.page.drawCircle({ x: lx + 3, y: H - ly - 4, size: 2.3, color: w.col(C.white), borderColor: w.col(C.brand), borderWidth: 1 }); lx += 10; w.line('표본 3건 미만', lx, ly, 8, { color: C.sub });
    w.y += ch + 20;
  }
  function vol(w, blk) {
    const mo = blk.mo, ch = 112; w.ensure(ch + 12);
    const x0 = ML + 48, x1 = W - MR - 8, y0 = w.y + 18, y1 = w.y + ch - 20, n = mo.cnt.length, mx = Math.max(1, ...mo.cnt), bw = (x1 - x0) / n;
    w.rect(ML, w.y, CW, ch, { stroke: C.line }); w.line('(건)', ML + 4, w.y + 4, 7, { color: C.muted });
    const tk = niceTicks(0, mx, 3), top = Math.max(mx, tk[tk.length - 1] || 1), sy = v => y1 - v / top * (y1 - y0);
    tk.filter(v => v <= top).forEach(v => { w.hline(x0, x1, sy(v), { color: C.line, t: 0.5 }); w.line(n0(v), x0 - 5, sy(v) - 4, 7.5, { color: C.muted, align: 'right' }); });
    mo.cnt.forEach((c, i) => {
      if (c > 0) w.rect(x0 + i * bw + 1, sy(c), Math.max(1, bw - 2), y1 - sy(c), { fill: blk.pending && mo.months[i] === blk.pending ? '#C7CCF5' : '#6E78D8' });
      if (mo.cnt2 && mo.cnt2[i] > 0) w.rect(x0 + i * bw + 1, sy(mo.cnt2[i]), Math.max(1, bw - 2), y1 - sy(mo.cnt2[i]), { fill: '#F59E0B' });
    });
    [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1].forEach(i => w.line(ymDot(mo.months[i]), x0 + i * bw + bw / 2, y1 + 5, 7.5, { color: C.muted, align: i === 0 ? 'left' : i === n - 1 ? 'right' : 'center' }));
    w.y += ch + 4;
    if (mo.cnt2) { w.line('파란 막대 = 전체 토지 매매 · 주황 막대 = 그중 지분 거래', ML, w.y, 8, { color: C.sub }); w.y += 14; }
  }
  function months(w, blk) {
    const mo = blk.mo, third = Math.ceil(mo.months.length / 3), gW = (CW - 16) / 3;
    w.ensure(third * 8.2 * 1.42 + third * 10 + 50);
    w.h3('월별 표', 10);
    const sy0 = w.y; let maxY = sy0;
    for (let k = 0; k < 3; k++) {
      w.y = sy0;
      const rows = mo.months.slice(k * third, (k + 1) * third).map((m, j) => { const i = k * third + j; return [ymDot(m), mo.val[i] != null ? n0(mo.val[i]) + (mo.few[i] ? '*' : '') : '-', String(mo.cnt[i] || 0)]; });
      w.table([{ h: '월', w: 1 }, { h: '값', w: 1.25, al: 'r' }, { h: '거래', w: 0.7, al: 'r' }], rows, { x: ML + k * (gW + 8), w: gW, size: 8.2, after: 0 });
      maxY = Math.max(maxY, w.y);
    }
    w.y = maxY + 6;
    w.para(`값 = ${blk.valLab} · * = 표본 3건 미만 · - = 거래 없음(0원이 아님)`, { size: 8.2, color: C.muted });
  }

  async function render(M, o, fonts) {
    const X = DR(), PL = o.PDFLib, fk = o.fontkit;
    const pdf = await PL.PDFDocument.create(); pdf.registerFontkit(fk);
    const F = { reg: await pdf.embedFont(fonts.reg, { subset: false }), bold: await pdf.embedFont(fonts.bold, { subset: false }) };
    const used = X.tracked(pdf, F), w = new X.Writer(PL, pdf, F, o);
    const docName = `${M.kindName} 리포트(검증 자료)${o.sample ? ' · 견본' : ''}`;
    pdf.setTitle(`집예보 ${docName} — ${M.title}`); pdf.setAuthor('집예보'); pdf.setCreator('집예보'); pdf.setProducer('집예보'); pdf.setLanguage('ko-KR');
    try { pdf.setCreationDate(new Date(o.now || Date.now())); pdf.setModificationDate(new Date(o.now || Date.now())); } catch (e) {}
    /* 표지 */
    w.newPage();
    const cy = TOP + 6; w.rect(ML, cy, CW, 236, { fill: C.brand });
    w.line(docName, ML + 22, cy + 22, 11, { bold: true, color: '#C7CCF5' });
    let ty = cy + 44; w.wrap(M.title, 26, CW - 44, true).slice(0, 3).forEach(ln => { w.line(ln, ML + 22, ty, 26, { bold: true, color: C.white }); ty += 33; });
    w.line(M.addr, ML + 22, ty + 4, 12.5, { color: '#E0E3FF' }); ty += 26;
    let cx = ML + 22; M.chips.forEach(t => { const tw = w.width(t, 9.5, true) + 14; if (cx + tw > W - MR - 10) { cx = ML + 22; ty += 24; } w.rect(cx, ty, tw, 19, { fill: '#5B52D6' }); w.line(t, cx + 7, ty + 5, 9.5, { bold: true, color: C.white }); cx += tw + 6; });
    ty += 32; w.line(`발행 ${M.issued.ko}(한국 시간)`, ML + 22, ty, 10, { color: '#E0E3FF' });
    w.line(`면적 기준: ${M.basis} · 실거래 자료: ${M.period.gotKo}까지 신고된 거래`, ML + 22, ty + 15, 10, { color: '#E0E3FF' });
    w.y = cy + 236 + 18;
    w.h3('이 리포트에 담긴 것', 150); const tocY = w.y; w.y += M.sec.length * 17 + 12;
    const by = w.y; w.rect(ML, by, CW, 70, { fill: '#F8F9FA', stroke: C.line }); w.y += 9;
    w.para('국토교통부 실거래가 등 공공기관 자료만으로 만들었어요. 숫자마다 기간과 출처를 함께 적었고, 앞으로의 가격을 말하지 않아요. 특정 부동산을 사거나 팔라고 권하지 않는 참고 자료예요. 자료가 없는 항목은 "자료 부족"으로 적었어요(짐작해 채우지 않음).', { size: 9.2, x: ML + 12, w: CW - 24, color: C.sub });
    w.y = by + 78;
    if (o.sample) w.para('※ 견본: 대표 검토용으로 실제 공개 자료로 만든 예시예요. 판매용 리포트와 화면·가격·구성은 바뀔 수 있어요.', { size: 9, color: '#B45309', bold: true });
    /* 절 */
    M.sec.forEach((s, i) => {
      w.h2(i + 1, s.t, { newPage: !!s.newPage, keep: 120 });
      s.blocks.forEach(b => {
        if (!b) return;
        if (b.type === 'stats') w.stats(b.items);
        else if (b.type === 'h3') w.h3(b.t, 80);
        else if (b.type === 'table') { if (b.rows && b.rows.length) w.table(b.cols, b.rows, { cont: s.t, size: b.size }); else w.para('표에 넣을 자료가 없어요(자료 부족).', { size: 9, color: C.muted }); }
        else if (b.type === 'para') w.para(b.t, b.note ? { size: 8.6, color: C.muted } : { size: 9.8 });
        else if (b.type === 'chart') chart(w, b);
        else if (b.type === 'vol') vol(w, b);
        else if (b.type === 'months') months(w, b);
        else if (b.type === 'check') b.items.forEach((t, k) => { const ls = w.wrap(t, 9.4, CW - 26); w.ensure(ls.length * 14.5 + 8); w.rect(ML, w.y + 1, 10, 10, { stroke: C.sub, bw: 0.9 }); ls.forEach((ln, j) => { w.line(ln, ML + 18, w.y, 9.4, { color: C.ink }); w.y += 14.5; }); w.y += 5; });
      });
    });
    /* 출처·한계·판매자 */
    w.h2(M.sec.length + 1, '자료 출처·기준일·한계', { newPage: true });
    w.table([{ h: '자료', w: 3 }, { h: '기준일', w: 1.3 }, { h: '쓴 곳', w: 1.5 }], M.sources.map(x => [x.t, x.at || '-', x.use]), { cont: '자료 출처', size: 8.6 });
    w.h3('알아 두실 점', 80); M.limits.forEach(t => w.para('· ' + t, { size: 9, color: C.sub, after: 2 }));
    const Bz = o.biz; if (Bz && Bz.name) { w.y += 6; w.h3('판매자 정보(전자상거래법 표시 사항)', 60); w.para([`상호 ${Bz.name}`, Bz.ceo ? `대표 ${Bz.ceo}` : '', Bz.bizNo ? `사업자등록번호 ${Bz.bizNo}` : '', Bz.mailOrderNo ? `통신판매업 신고 ${Bz.mailOrderNo}` : '', Bz.addr ? `주소 ${Bz.addr}` : '', Bz.tel ? `고객문의 ${Bz.tel}` : ''].filter(Boolean).join(' · '), { size: 8.4, color: C.muted }); }
    /* 표지 차례 */
    const cover = pdf.getPage(0); let yy = tocY; const seen = new Set();
    w.toc.forEach(t => { if (seen.has(t.no)) return; seen.add(t.no); w.line(`${t.no}. ${t.t}`, ML + 8, yy, 9.6, { page: cover, color: C.ink }); w.line(`${t.page}쪽`, W - MR - 8, yy, 9.6, { page: cover, color: C.muted, align: 'right' }); w.hline(ML + 8, W - MR - 8, yy + 13.5, { page: cover, color: C.line, t: 0.4, dash: [1.5, 2] }); yy += 17; });
    X.brand(PL, pdf, F, { doc: `${docName} · ${M.title}`.slice(0, 58), issued: M.issued.text, source: '국토교통부 실거래가 등 공공데이터(자세한 출처는 마지막 장)', wm: o.sample ? '견본' : '', note: '공공 자료를 정리한 참고 자료이며 투자 권유가 아니에요. 계약 전 원본 서류로 다시 확인하세요.' });
    return { pdf, used, missing: Array.from(w.missing) };
  }
  async function make(M, o) {
    o = o || {}; const X = DR(), fk = o.fontkit;
    if (!M || M.err) throw new Error((M && M.err) || '자료 없음');
    const one = await render(M, o, o.fonts);
    const ids = (font, strs) => { const g = new Set(); strs.forEach(t => font.layout(t).glyphs.forEach(x => g.add(x.id))); return g; };
    const small = { reg: X.trimTTF(o.fonts.reg, ids(fk.create(o.fonts.reg), one.used.reg)), bold: X.trimTTF(o.fonts.bold, ids(fk.create(o.fonts.bold), one.used.bold)) };
    const two = await render(M, o, small);
    return { bytes: await two.pdf.save({ useObjectStreams: true }), pages: two.pdf.getPageCount(), missing: two.missing };
  }
  const API = { make };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_TRPDF = API;
})(typeof window !== 'undefined' ? window : globalThis);
