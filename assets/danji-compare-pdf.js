/* 집예보 PDF 만들기 — '단지 비교 패키지(검증 자료)'를 A4 PDF 파일로(이 기기 안에서 만들고 내려받기, 서버로 보내지 않음)
   대표 2026-12-20 17:23 '비교 패키지 1차에 팔자'(29,000원 그대로, 미래가치 점수 없이 검증 자료만).
   ─────────────────────────────────────────────────────────────
   - 쪽 그리기·표·글꼴 줄이기·모든 쪽 집예보 표시(머리글 로고·쪽 n / N·발행 일시(한국 시간)·출처·워터마크·안내 한 줄)는
     단지 리포트 PDF(assets/danji-report-pdf.js)의 Writer·brand·trimTTF·tracked 를 그대로 써요(같은 모양).
   - 단지마다 색(A 남색·B 청록·C 주황)을 정해 표 머리·그래프 선·막대에 같은 색을 써요.
   - 미리 보기(결제 전): 표지 + 1. 한눈에 비교 + 2. 가격·거래량 흐름까지, 모든 쪽 '미리 보기' 표시.
   window.JDJ_DCPDF = { make, download } · node require 됨(시험·예시 PDF 만들기) */
(function (root) {
  'use strict';
  const X = () => root.JDJ_DRPDF || (typeof require === 'function' ? require('./danji-report-pdf.js') : null);
  const K = () => root.JDJ_DRPT || (typeof require === 'function' ? require('./danji-report-core.js') : null);
  const M = () => root.JDJ_DCMP || (typeof require === 'function' ? require('./danji-compare-core.js') : null);
  const W = 595.28, H = 841.89, ML = 42, MR = 42, TOP = 74, CW = W - ML - MR;
  const Cc = { brand: '#087F60', brandStrong: '#096F55', ink: '#192D32', sub: '#4A5E63', muted: '#5E7277', line: '#E1E8E5', bg: '#F7F9F8', soft: '#E5F5EF', white: '#FFFFFF', gray: '#9AA4B2' };
  const DOC = '단지 비교 패키지(검증 자료)';

  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= n) || mag * 10;
    const a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = []; for (let v = a; v <= b + st / 2; v += st) out.push(Math.round(v)); return out;
  }
  /* 겹친 가격 그래프(단지마다 색 선) */
  function priceChart(w, C) {
    const T = C.trend, ch = 200, n = T.months.length - 1; w.ensure(ch + 40);
    const x0 = ML + 44, x1 = W - MR - 6, y0 = w.y + 20, y1 = w.y + ch - 22;
    w.rect(ML, w.y, CW, ch, { stroke: Cc.line });
    const all = [].concat(...T.series.map(s => s.ppa.filter(v => v > 0)));
    if (all.length < 2 || n < 1) { w.line('최근 3년 거래가 적어 가격 흐름 그래프를 그리지 않았어요.', ML + 12, w.y + ch / 2 - 6, 9.5, { color: Cc.muted }); w.y += ch + 8; return; }
    const tk = niceTicks(Math.min(...all) * 0.97, Math.max(...all) * 1.03, 4), lo = tk[0], hi = tk[tk.length - 1];
    const sx = i => x0 + i / n * (x1 - x0), sy = v => y1 - (v - lo) / (hi - lo || 1) * (y1 - y0);
    tk.forEach(v => { w.hline(x0, x1, sy(v), { color: Cc.line, t: 0.5 }); w.line(v.toLocaleString('ko-KR'), x0 - 5, sy(v) - 4, 7.5, { color: Cc.muted, align: 'right' }); });
    [0, Math.round(n / 3), Math.round(n * 2 / 3), n].forEach(i => w.line(K().ymDot(T.months[i]), sx(i), y1 + 6, 7.5, { color: Cc.muted, align: i === 0 ? 'left' : i === n ? 'right' : 'center' }));
    T.series.forEach(s => {
      const pts = s.ppa.map((v, i) => [i, v]).filter(p => p[1] > 0);
      for (let k = 1; k < pts.length; k++) w.page.drawLine({ start: { x: sx(pts[k - 1][0]), y: H - sy(pts[k - 1][1]) }, end: { x: sx(pts[k][0]), y: H - sy(pts[k][1]) }, thickness: 1.7, color: w.col(s.color) });
      pts.forEach(p => w.page.drawCircle({ x: sx(p[0]), y: H - sy(p[1]), size: 2.2, color: w.col(s.few[p[0]] ? Cc.white : s.color), borderColor: w.col(s.color), borderWidth: 1 }));
    });
    w.line('(만 원 / 3.3m², 전용 기준)', ML + 4, w.y + 3, 7, { color: Cc.muted });
    const ly = w.y + ch + 4; let lx = ML;
    T.series.forEach(s => { w.page.drawLine({ start: { x: lx, y: H - ly - 4 }, end: { x: lx + 16, y: H - ly - 4 }, thickness: 1.8, color: w.col(s.color) }); lx += 20; lx += w.line(`${s.id} ${s.name}`.slice(0, 24), lx, ly, 8, { color: Cc.sub }) + 10; });
    w.page.drawCircle({ x: lx + 3, y: H - ly - 4, size: 2.2, color: w.col(Cc.white), borderColor: w.col(Cc.sub), borderWidth: 1 }); lx += 10; w.line('표본 적은 달', lx, ly, 8, { color: Cc.sub });
    w.y += ch + 20;
  }
  /* 달마다 단지별 막대(나란히) */
  function volChart(w, C) {
    const T = C.trend, ch = 120, n = T.months.length; w.ensure(ch + 24);
    const x0 = ML + 44, x1 = W - MR - 6, y0 = w.y + 18, y1 = w.y + ch - 20, mx = Math.max(1, ...[].concat(...T.series.map(s => s.cnt))), gw = (x1 - x0) / n, bw = Math.max(0.8, (gw - 1.5) / T.series.length);
    w.rect(ML, w.y, CW, ch, { stroke: Cc.line }); w.line('(건)', ML + 4, w.y + 3, 7, { color: Cc.muted });
    const tk = niceTicks(0, mx, 3).filter(v => v <= mx * 1.001 || v === 0), top = Math.max(mx, tk[tk.length - 1] || 1), sy = v => y1 - v / top * (y1 - y0);
    tk.forEach(v => { w.hline(x0, x1, sy(v), { color: Cc.line, t: 0.5 }); w.line(String(v), x0 - 5, sy(v) - 4, 7.5, { color: Cc.muted, align: 'right' }); });
    T.series.forEach((s, j) => s.cnt.forEach((c, i) => { if (c > 0) w.rect(x0 + i * gw + 0.75 + j * bw, sy(c), bw, y1 - sy(c), { fill: s.color, opacity: T.pending && T.months[i] === T.pending ? 0.35 : 0.9 }); }));
    [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1].forEach(i => w.line(K().ymDot(T.months[i]), x0 + i * gw + gw / 2, y1 + 5, 7.5, { color: Cc.muted, align: i === 0 ? 'left' : i === n - 1 ? 'right' : 'center' }));
    w.y += ch + 6;
  }

  async function render(C, o, fonts) {
    const PL = o.PDFLib || root.PDFLib, fk = o.fontkit || root.fontkit, k = K(), m = M(), XX = X();
    const pdf = await PL.PDFDocument.create(); pdf.registerFontkit(fk);
    const F = { reg: await pdf.embedFont(fonts.reg, { subset: false }), bold: await pdf.embedFont(fonts.bold, { subset: false }) };
    const used = XX.tracked(pdf, F);
    const w = new XX.Writer(PL, pdf, F, o), won = k.won, man = k.manTxt, it = C.items, m2 = a => `${a}m²`;
    const names = it.map(x => x.name).join(' · ');
    pdf.setTitle(`집예보 ${DOC} — ${names}`); pdf.setAuthor('집예보'); pdf.setCreator('집예보'); pdf.setProducer('집예보');
    pdf.setSubject('공공 실거래 자료로 정리한 아파트 단지 비교'); pdf.setKeywords(['집예보', '단지 비교'].concat(it.map(x => x.name))); pdf.setLanguage('ko-KR');
    try { pdf.setCreationDate(o.now ? new Date(o.now) : new Date()); pdf.setModificationDate(o.now ? new Date(o.now) : new Date()); } catch (e) {}
    const colsFor = (first, fw) => [{ h: first, w: fw || 1.25 }].concat(it.map(x => ({ h: `${x.id} ${x.name}`, w: (5.2 - (fw || 1.25)) / it.length, al: 'r' })));
    const cellOf = c => ({ t: c.t, sub: c.sub, bold: !!c.bold, color: c.t === m.MISS ? Cc.muted : undefined });

    /* 표지 */
    w.newPage();
    const cy = TOP + 6, boxH = 118 + it.length * 52; w.rect(ML, cy, CW, boxH, { fill: Cc.brand });
    w.line(DOC, ML + 22, cy + 22, 11, { bold: true, color: '#D7F2E8' });
    w.line(`단지 ${it.length}곳 나란히 보기`, ML + 22, cy + 42, 24, { bold: true, color: Cc.white });
    let ty = cy + 82;
    it.forEach(x => {
      w.rect(ML + 22, ty, 22, 22, { fill: x.color === '#4338CA' || x.color === Cc.brand ? '#096F55' : x.color }); w.line(x.id, ML + 33, ty + 5, 12, { bold: true, color: Cc.white, align: 'center' });
      const nm = w.wrap(x.name, 15, CW - 90, true)[0]; w.line(nm, ML + 52, ty + 2, 15, { bold: true, color: Cc.white });
      w.line(`${x.R.danji.addr} · ${m.bandText(x.R.danji)}(${m.bandSub(x.R.danji).replace(/㎡/g, 'm²')})${x.R.danji.built ? ` · ${x.R.danji.built}년 준공` : ''}`.slice(0, 80), ML + 52, ty + 22, 9.2, { color: '#E5F5EF' });
      ty += 52;
    });
    w.line(`발행 ${C.issued.ko}(한국 시간) · 실거래 자료: ${C.period.gotKo}까지 신고된 거래`, ML + 22, cy + boxH - 26, 9.5, { color: '#E5F5EF' });
    w.y = cy + boxH + 18;
    const tocN = o.preview ? 2 : 9;
    w.h3(o.preview ? '미리 보기에 담긴 쪽(결제하면 전체 9개 장)' : '이 리포트에 담긴 것', 150); const tocY = w.y; w.y += tocN * 17 + 10;
    w.rect(ML, w.y, CW, 64, { fill: '#F7F9F8', stroke: Cc.line });
    const yy = w.y; w.y += 9;
    w.para('이 비교는 국토교통부 실거래가 등 공공기관 자료만으로 만들었어요. 단지마다 같은 기간·같은 계산 규칙을 썼고, 숫자마다 기간과 출처를 적었어요. 앞으로의 가격을 말하지 않으며, 어느 단지를 사거나 팔라고 권하지 않는 참고 자료예요.', { size: 9.2, x: ML + 12, w: CW - 24, color: Cc.sub });
    w.y = yy + 72;

    /* 1. 한눈에 비교 */
    w.h2(1, '한눈에 비교', { newPage: true });
    w.table(colsFor('항목'), C.table.map(r => [{ t: r.k, bold: true }].concat(r.cells.map(cellOf))), { cont: '한눈에 비교', size: 8.8 });
    w.para(`기간: ${C.period.same ? C.period.label : C.period.each.map(e => `${e.id} ${e.label}`).join(' / ')}. 직거래는 중간값·최고·최저에서 뺐어요. ${k.PYEONG_SAY} 3.3㎡당 가격 = 거래 금액 × 3.305785 ÷ 면적(평형 기준은 공급면적, 전용 기준은 전용면적). 공급면적을 확인하지 못한 단지는 '평형 확인 중'으로 적었어요(비율로 짐작하지 않음).`, { size: 8.4, color: Cc.muted });

    /* 2. 흐름 */
    w.h2(2, '가격·거래량 흐름(최근 3년)', { newPage: true });
    w.para('선은 그 달까지 3개월 실거래 3.3m²당(전용 기준) 값의 중간값이에요(직거래 포함, 해제 거래 제외). 거래 없는 달은 점을 찍지 않고, 빈 동그라미는 3개월 거래가 3건 미만인 달이에요.', { size: 8.8, color: Cc.muted });
    priceChart(w, C);
    w.h3(`월별 매매 거래 건수 · 최근 12개월 ${C.trend.series.map(s => `${s.id} ${s.n12}건`).join(' · ')}`, 130);
    volChart(w, C);
    if (C.trend.pending) w.para(`${k.ymKo(C.trend.pending)} 계약은 아직 신고 기한(계약 뒤 30일) 안이라 연한 막대로 표시했어요.`, { size: 8.4, color: Cc.muted });
    w.h3('기간별 매매 거래(직거래 포함)', 110);
    w.table(colsFor('기간', 1.0), C.periods.map(p => [{ t: `최근 ${p.m}개월`, bold: true }].concat(p.cells.map(c => c.n ? { t: `${c.n}건 · ${won(c.med)}`, sub: `${c.nSup ? `평형 ${man(c.medPpaSup)} · ` : ''}전용 ${man(c.medPpa)}${c.nDirect ? ` · 직거래 ${c.nDirect}건 포함` : ''}` } : { t: '거래 없음', color: Cc.muted }))), { cont: '기간별 매매 거래', size: 8.6 });
    w.para(`기간은 단지마다 자료에 있는 마지막 계약일부터 거꾸로 셌어요: ${it.map((x, i) => `${x.id} ${C.periods[3].cells[i].span}`).join(' / ')}(최근 12개월).`, { size: 8.2, color: Cc.muted });
    if (o.preview) return finish();

    /* 3. 차이 요약 */
    w.h2(3, '차이 요약(사실만)', { newPage: true });
    C.diff.forEach(d => { w.ensure(40); const y0 = w.y; w.line(d.k, ML, w.y, 9.6, { bold: true, color: Cc.brandStrong }); w.y = y0; w.para(d.t, { x: ML + 82, w: CW - 82, size: 9.6, after: 7 }); });

    /* 4. 최근 실거래 */
    w.h2(4, '최근 매매 실거래(단지마다 5건)', { newPage: true });
    w.para('계약일 최신순이에요. 해제(취소) 신고 거래는 뺐어요. 단지마다 최근 1년 거래 전체는 단지 리포트(검증 자료)나 집예보 무료 화면에서 볼 수 있어요.', { size: 8.4, color: Cc.muted });
    const TCOLS = [{ h: '계약일', w: 1.05 }, { h: '층', w: 0.5, al: 'r' }, { h: '평형(공급·전용)', w: 1.5, al: 'r' }, { h: '거래 금액', w: 1.4, al: 'r' }, { h: '3.3㎡당 가격(평형 / 전용)', w: 1.45, al: 'r' }];
    const trow = t => [{ t: t.date, sub: t.direct ? '직거래' : (t.hi ? '그때까지 최고가' : '') }, t.floor == null ? '-' : t.floor + '층', t.pyeong ? { t: `${t.pyeong}평형`, bold: true, sub: `공급 ${m2(Math.round(t.sup * 10) / 10)} · 전용 ${m2(t.area)}` } : { t: '평형 확인 중', sub: `전용 ${m2(t.area)}(${t.py}평)` }, { t: won(t.amt), bold: true }, t.ppaSup ? { t: man(t.ppaSup), sub: `전용 기준 ${man(t.ppa)}` } : { t: man(t.ppa), sub: '전용 기준' }];
    it.forEach(x => {
      w.ensure(120); const y0 = w.y; w.rect(ML, y0 + 1, 18, 16, { fill: x.color }); w.line(x.id, ML + 9, y0 + 4, 10, { bold: true, color: Cc.white, align: 'center' });
      w.line(`${x.name} · ${m.bandText(x.R.danji)}`, ML + 24, y0 + 2, 11.5, { bold: true, color: x.color }); w.y += 22;
      if (x.R.recent.length) w.table(TCOLS, x.R.recent.slice(0, 5).map(trow), { cont: `${x.id} ${x.name} 최근 실거래`, size: 8.8 }); else w.para('최근 3년 개별 거래가 없어요.', { size: 9.5, color: Cc.muted });
    });

    /* 5. 전세·월세 */
    w.h2(5, '전세·월세 비교', { keep: 200 });
    w.table(colsFor('항목'), m.rentRows(C).map(r => [{ t: r[0], bold: true }].concat(r.slice(1).map(cellOf))), { cont: '전세·월세 비교', size: 8.8 });
    w.para('전세가율 = 같은 달 같은 평형 전세 3개월 중간값 ÷ 매매 3개월 중간값. 신규와 갱신은 가격 수준이 달라 따로 적었어요(갱신은 인상 상한이 있어요). 전세를 끼고 사거나 전세를 줄 때는 등기부의 선순위 채권과 보증보험 가입 가능 여부를 함께 확인해요.', { size: 8.4, color: Cc.muted });

    /* 6. 생활환경 */
    w.h2(6, '생활환경 비교(보유 자료)', { newPage: true });
    w.table(colsFor('항목', 1.1), C.life.rows.map(r => [{ t: r.k, bold: true }].concat(r.cells.map(cellOf))), { cont: '생활환경 비교', size: 8.4 });
    w.para(`미확인 = 이 리포트에 자료가 없거나 넣지 않은 항목이에요. 거리는 모두 지도 위 직선 거리이고, 걸어서 몇 분은 직선 거리 × 1.3 ÷ 분당 67m로 어림한 값이에요. 학교는 위치 기준이며 배정 초등학교만 통학구역 자료예요.${C.notes.length ? ' ' + C.notes.join(' ') : ''}`, { size: 8.4, color: Cc.muted });

    /* 7. 정비·입주 */
    w.h2(7, '재건축·정비 단계와 입주 예정', { keep: 160 });
    C.redev.forEach((z, i) => {
      w.ensure(70); w.line(`${z.id} ${z.name}`, ML, w.y, 10.5, { bold: true, color: it[i].color }); w.y += 17;
      w.para(`재건축·정비: ${m.redevText(z)}`, { size: 9.4 });
      w.para(`입주 예정: ${m.supplyText(z)}`, { size: 9.0, color: Cc.sub, after: 8 });
    });
    w.para('입주 예정은 청약홈 공고분만이라 조합원 몫·공고 전 사업장은 빠져 실제 입주는 더 많을 수 있어요. 조합원 지위 양도 제한·분담금·이주 시기는 조합·구청에 확인해 주세요.', { size: 8.4, color: Cc.muted });

    /* 8. 확인할 점 */
    w.h2(8, '계약 전 확인할 점', { newPage: true });
    C.checklist.forEach((c, i) => { w.ensure(36); w.para(`${i + 1}. ${c.t}`, { bold: true, size: 10, after: 1 }); w.para(c.d + (c.ext ? ` (${c.ek}: ${c.ext})` : ''), { size: 9.2, color: Cc.sub, x: ML + 14, w: CW - 14, after: 6 }); });

    /* 9. 출처 */
    w.h2(9, '자료 출처·기준일·한계', { keep: 160 });
    w.table([{ h: '자료', w: 2.6 }, { h: '기준', w: 1.4 }, { h: '쓴 곳', w: 1.5 }], C.sources.map(s => [{ t: s.t.replace(/㎡/g, 'm²'), sub: `단지 ${s.for.join('·')}` }, s.at || '-', s.use]), { cont: '자료 출처', size: 8.2 });
    w.h3('한계', 60);
    C.limits.forEach(t => w.para('· ' + t, { size: 8.6, color: Cc.sub, after: 3 }));
    w.y += 6;
    const B = o.biz || root.JDJ_BIZ;
    if (B && B.name) {
      w.h3('판매자 정보(전자상거래법 표시 사항)', 70);
      w.para([`상호 ${B.name}`, B.ceo ? `대표 ${B.ceo}` : '', B.bizNo ? `사업자등록번호 ${B.bizNo}` : '', B.mailOrderNo ? `통신판매업 신고 ${B.mailOrderNo}` : '', B.addr ? `주소 ${B.addr}` : '', B.tel ? `고객문의 ${B.tel}` : '', B.email ? `이메일 ${B.email}` : ''].filter(Boolean).join(' · '), { size: 8.4, color: Cc.muted });
    }
    return finish();

    function finish() {
      const cover = pdf.getPage(0); let ty2 = tocY;
      const seen = new Set(), tocList = w.toc.filter(t => { const kk = t.no + t.t; if (seen.has(kk)) return false; seen.add(kk); return true; });
      tocList.forEach(t => {
        const lbl = `${t.no}.  ${t.t}`; w.line(lbl, ML + 4, ty2, 10, { page: cover, color: Cc.sub });
        const pn = `${t.page}쪽`; w.line(pn, W - MR - 4, ty2, 10, { page: cover, color: Cc.muted, align: 'right' });
        cover.drawLine({ start: { x: ML + 8 + w.width(lbl, 10), y: H - ty2 - 6 }, end: { x: W - MR - 10 - w.width(pn, 10), y: H - ty2 - 6 }, thickness: 0.5, color: w.col(Cc.line), dashArray: [1, 2] });
        ty2 += 17;
      });
      XX.brand(PL, pdf, F, { doc: `${o.preview ? '미리 보기 · ' : ''}${DOC} · ${names}`, issued: C.issued.text, source: o.preview ? '국토교통부 실거래가 등 공공데이터' : '국토교통부 실거래가 등 공공데이터(자세한 출처는 9번)',
        wm: o.preview ? '미리 보기' : '', note: o.preview ? '결제 전 미리 보기(앞 2개 장)예요. 결제하면 차이 요약·최근 실거래·전세월세·생활환경·정비 단계·확인할 점·출처가 더해져요.' : '공공 자료를 나란히 정리한 참고 자료이며 투자 권유가 아니에요. 계약 전 등기부·건축물대장 원본으로 다시 확인하세요.' });
      return { pdf, used, missing: Array.from(w.missing), toc: tocList };
    }
  }

  /** 두 번 그리기(쓰인 글자만 남긴 글꼴로) — 단지 리포트 PDF 와 같은 방법 */
  async function make(C, o) {
    o = o || {}; const fk = o.fontkit || root.fontkit, XX = X();
    if (!(o.PDFLib || root.PDFLib) || !fk) throw new Error('PDF 라이브러리를 불러오지 못했어요.');
    if (!C || C.err) throw new Error((C && C.msg) || '비교 자료가 없어요.');
    const one = await render(C, o, o.fonts);
    const fkReg = fk.create(o.fonts.reg), fkBold = fk.create(o.fonts.bold), ids = (font, strs) => { const g = new Set(); strs.forEach(t => font.layout(t).glyphs.forEach(x => g.add(x.id))); return g; };
    const small = { reg: XX.trimTTF(o.fonts.reg, ids(fkReg, one.used.reg)), bold: XX.trimTTF(o.fonts.bold, ids(fkBold, one.used.bold)) };
    const two = await render(C, o, small);
    const bytes = await two.pdf.save({ useObjectStreams: true });
    return { bytes, pages: two.pdf.getPageCount(), missing: two.missing, toc: two.toc, fileName: C.file };
  }
  async function download(C, o) {
    const L = await X().loadLibs(), out = await make(C, Object.assign({}, L, o || {}));
    const blob = new Blob([out.bytes], { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = (o && o.fileName) || out.fileName; a.rel = 'noopener'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
    return { pages: out.pages, fileName: (o && o.fileName) || out.fileName, url };
  }

  const API = { make, download, DOC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_DCPDF = API;
})(typeof window !== 'undefined' ? window : globalThis);
