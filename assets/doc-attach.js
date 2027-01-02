/* 내 비서 사진·PDF 첨부(engine #279 — 대표 12/10 '1차 출시 필수', 12/28 목표). 12/19 정식 공개(config ATTACH_ENABLED: true).
   - 켜기: 주소 끝에 ?preview=attach (이 기기에 기억) · 끄기: ?preview=attach-off · 정식 공개: assets/config.js JDJ_SITE.ATTACH_ENABLED = true(대표 승인 후)
   - 내 비서 입력창 왼쪽 클립 단추 → 사진 찍기(휴대폰)·사진 고르기·파일(PDF·사진) 고르기 → 여러 장 미리 보기·순서 바꾸기·빼기·다시 찍기·모두 취소
     → [이 기기에서 읽기] → 등기부면 기존 '내가 뗀 등기부' 분석(assets/guard-core.js·reg-upload.js render 그대로)·계약서/기타는 가린 글자(다음 단계에서 항목 정리)
   - 파일·사진·읽은 글자는 이 창 메모리에만 있어요. 서버·로그·GA·외부 AI 로 보내지 않고, 대화 기록(이 기기 30일)에도 남기지 않아요. 창을 닫으면 모두 지워요.
   - 화면 문구는 TXT 묶음 하나에 모았어요(문구 다듬기는 ChatGPT PR — TXT 만). 계산·읽기는 assets/doc-read.js.
   window.JDJ_ATTACH = { on, mount, open, close, TXT } */
(function (root) {
  'use strict';
  const D = () => root.JDJ_DOCREAD;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TXT = {
    btn: '사진·PDF 첨부',
    title: '서류 사진·PDF 올리기',
    lead: '등기부(등기사항증명서)나 계약서를 찍거나 골라 주세요. 이 기기 안에서 읽고 쉬운 말로 정리해 드려요.',
    priv: '사진·파일·읽은 글자는 이 기기 안에서만 읽고, 집예보 서버를 포함해 어디에도 보내거나 저장하지 않아요. 창을 닫으면 모두 지워져요.',
    pv: '미리 보기 — 아직 일반 공개 전이에요.',
    cam: '사진 찍기', camSub: '서류를 바로 찍어요',
    gal: '사진 고르기', galSub: '앨범에서 여러 장',
    file: '파일 고르기', fileSub: 'PDF·사진 파일',
    tips: ['한 쪽씩 화면에 꽉 차게, 그림자 없이 밝은 곳에서 찍어 주세요.', '인터넷등기소에서 받은 PDF가 가장 정확해요.', '주민번호·계좌·전화번호는 읽자마자 가려요(가림이 완벽하지 않을 수 있어요).'],
    pages: n => `${n}쪽`, more: '더 올리기', up: '위로', down: '아래로', del: '빼기', retake: '다시 찍기', swap: '바꾸기',
    clear: '모두 취소', read: n => `이 기기에서 읽기 (${n}쪽)`, stop: '그만 읽기', close: '닫고 지우기', again: '처음부터',
    reading: (i, n) => `${i}/${n}쪽 읽는 중…`, loadOcr: '처음 한 번만 글자 읽기 도구를 준비해요(약 5MB)…',
    pwNeed: '비밀번호가 걸린 PDF예요. 비밀번호를 넣어 주세요(이 기기에서만 써요).', pwBad: '비밀번호가 맞지 않아요. 다시 넣어 주세요.', pwOpen: '열기', pwSkip: '이 파일 빼기',
    broken: nm => `${nm}: PDF를 열지 못했어요. 손상됐거나 PDF가 아닐 수 있어요.`, heic: nm => `${nm}: 이 브라우저에서 열 수 없는 사진 형식(HEIC)이에요. 카메라 설정에서 '높은 호환성'으로 찍거나 스크린샷으로 올려 주세요.`,
    imgFail: nm => `${nm}: 사진을 열지 못했어요.`, tooMany: n => `모두 합쳐 ${n}쪽까지 읽을 수 있어요. 나머지 쪽은 빼고 담았어요.`,
    ocrFail: '글자 읽기 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.',
    weak: '이 쪽은 글자를 잘 읽지 못했어요. 밝은 곳에서 다시 찍어 주세요.',
    how: { pdf: 'PDF 글자', ocr: '사진에서 읽음' },
    regHead: '등기부로 보여요', conHead: k => `${k}로 보여요`, unkHead: '등기부·계약서 모양을 찾지 못했어요',
    regOcr: '사진에서 읽은 글자라 숫자·이름·날짜가 틀릴 수 있어요. 아래 금액·날짜를 원본과 꼭 한 줄씩 맞춰 보세요.',
    regFail: '등기부로 보이지만 갑구·을구 줄을 나누지 못했어요. 인터넷등기소에서 받은 PDF로 다시 올려 주시면 더 정확해요.',
    parts: { title: '표제부(어떤 집)', gap: '갑구(소유권)', eul: '을구(빚·다른 권리)' }, found: '찾음', miss: '못 찾음 — 쪽이 빠졌는지 확인해 주세요',
    conSoon: '계약서 금액·날짜·특약을 항목별로 정리하는 기능은 준비 중이에요. 지금은 읽은 글자(가림 처리)만 보여 드려요.',
    unkTx: '지금은 등기부와 계약서(매매·전월세·상가)만 정리해요. 읽은 글자(가림 처리)는 아래에서 볼 수 있어요.',
    rawHead: n => `읽은 글자 보기 — ${n}쪽(가림 처리)`, rawNote: '가림이 완벽하지 않을 수 있어요. 다른 사람에게 보여 주기 전에 확인해 주세요.',
    legal: '자동으로 읽어 정리한 참고 자료예요. 법률 판단이나 안전 보장이 아니에요. 계약 전 원본 서류와 공인중개사·법률 전문가 확인을 꼭 받으세요.'
  };
  const LS = 'jdj_attach_preview';
  /** 켜짐: 정식 공개 값(config) 또는 이 기기 미리 보기 스위치 */
  function on() {
    try {
      const q = root.location ? root.location.search : '';
      if (/[?&]preview=attach-off(&|$)/.test(q)) root.localStorage.removeItem(LS);
      else if (/[?&]preview=attach(&|$)/.test(q)) root.localStorage.setItem(LS, '1');
      const S = root.JDJ_SITE; return (S && S.ATTACH_ENABLED === true) || root.localStorage.getItem(LS) === '1';
    } catch (e) { return false; }
  }
  /** 정식 공개 전 미리 보기로만 켜졌을 때만 '미리 보기' 표시 */
  const pvOnly = () => { const S = root.JDJ_SITE; return !(S && S.ATTACH_ENABLED === true); };
  const CSS = `#chat .gch-in .dat-btn,.dat-btn{flex:none;width:44px;height:44px;min-height:44px;border-radius:50%;border:1.5px solid var(--a-in-bd,#CFCAF5);background:var(--a-in,#fff);color:var(--a-nm,#4338CA);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;align-self:center;box-shadow:none}
#chat .gch-in .dat-btn svg,.dat-btn svg{width:22px;height:22px}.dat-btn:focus-visible{outline:3px solid #A5B4FC;outline-offset:2px}
.dat-ov{position:fixed;inset:0;z-index:1000;background:rgba(17,24,39,.45);display:flex;align-items:flex-end;justify-content:center}
@media(min-width:720px){.dat-ov{align-items:center;padding:24px}}
.dat{background:#fff;color:#191F28;width:100%;max-width:720px;max-height:92vh;max-height:92dvh;overflow:auto;border-radius:20px 20px 0 0;padding:0 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;-webkit-overflow-scrolling:touch}
@media(min-width:720px){.dat{border-radius:20px;max-height:88vh}}
.dat-hd{position:sticky;top:0;background:#fff;z-index:2;display:flex;align-items:center;gap:8px;padding:14px 0 10px;border-bottom:1px solid #F0F1F3}
.dat-hd h2{font-size:18px;margin:0;margin-right:auto;line-height:1.35}.dat-x{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:0 12px;border-radius:999px;border:1px solid #E5E8EB;background:#fff;color:#4E5968;cursor:pointer}
.dat p{font-size:14.5px;line-height:1.6;margin:10px 0;word-break:keep-all}.dat-pv{display:inline-block;font-size:12.5px;font-weight:800;color:#7A4A00;background:#FFF4E5;border-radius:999px;padding:2px 9px;margin-top:10px}
.dat-priv{background:#F2F4F6;border-radius:12px;padding:10px 12px;font-size:14px!important;color:#333D4B}
.dat-pick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.dat-pick.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.dat-pick label{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:96px;border:1.5px solid #D4D1F5;border-radius:16px;background:#F7F6FF;color:#3730A3;cursor:pointer;text-align:center;padding:8px 6px;box-sizing:border-box}
.dat-pick label b{font-size:15.5px}.dat-pick label small{font-size:12.5px;color:#4E5968;line-height:1.35;word-break:keep-all}.dat-pick label svg{width:26px;height:26px}
.dat-pick input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}.dat-pick label:focus-within{outline:3px solid #A5B4FC;outline-offset:2px}
.dat-tips{margin:4px 0 0;padding-left:20px;font-size:13.5px;line-height:1.6;color:#4E5968}.dat-tips li{margin:2px 0;word-break:keep-all}
.dat-msg{font-size:14px;line-height:1.55;margin:8px 0;padding:8px 12px;border-radius:12px;background:#FEF3F2;color:#B42318;word-break:keep-all}.dat-msg:empty{display:none}.dat-msg.ok{background:#E7F6EF;color:#0E7A4F}
.dat-list{list-style:none;margin:12px 0;padding:0;display:grid;gap:8px}
.dat-it{display:flex;gap:10px;align-items:center;border:1px solid #E5E8EB;border-radius:14px;padding:8px;background:#fff}
.dat-it img{width:64px;height:84px;object-fit:cover;border-radius:8px;background:#F2F4F6;flex:none;border:1px solid #EEF0F3}
.dat-it .m{flex:1;min-width:0}.dat-it .m b{font-size:15px;display:block}.dat-it .m small{font-size:12.5px;color:#6B7684;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dat-it .a{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:190px}
.dat-it .a button{font:inherit;font-size:13px;font-weight:700;min-height:40px;min-width:44px;padding:0 10px;border-radius:999px;border:1px solid #E5E8EB;background:#fff;color:#333D4B;cursor:pointer}
.dat-it .a button:disabled{opacity:.35;cursor:default}.dat-it .a .del{color:#B42318;border-color:#F3C2C2}
.dat-it.wait img{opacity:.4}
.dat-pw{display:flex;gap:6px;flex-wrap:wrap;align-items:center;border:1px solid #F5C77E;background:#FFF8EC;border-radius:12px;padding:10px;margin:8px 0}
.dat-pw p{margin:0 0 4px!important;flex-basis:100%;font-size:14px!important}.dat-pw input{flex:1;min-width:140px;font:inherit;font-size:16px;min-height:44px;border:1px solid #E5E8EB;border-radius:10px;padding:0 10px}
.dat-pw button,.dat-row button,.dat-row label.b{font:inherit;font-size:15px;font-weight:800;min-height:48px;padding:0 16px;border-radius:14px;border:1.5px solid #D4D1F5;background:#fff;color:#3730A3;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;position:relative}
.dat-row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.dat-row .p{background:#4338CA;border-color:#4338CA;color:#fff;flex:1 1 220px}.dat-row .q{color:#4E5968;border-color:#E5E8EB}
.dat-row label.b input{position:absolute;width:1px;height:1px;opacity:0}
.dat-bar{height:8px;border-radius:999px;background:#EEF0F3;overflow:hidden;margin:10px 0}.dat-bar i{display:block;height:100%;background:#4338CA;width:0;transition:width .3s}
.dat-res .dat-sum{border:1.5px solid #D4D1F5;border-radius:16px;padding:12px 14px;margin:12px 0;background:#FBFAFF}
.dat-sum h3{font-size:17px;margin:0 0 6px}.dat-sum ul{list-style:none;margin:6px 0 0;padding:0;font-size:14px;line-height:1.6}.dat-sum li{display:flex;gap:6px}.dat-sum li i{font-style:normal;font-weight:800;min-width:16px}
.dat-sum li.no{color:#A15C07}.dat-pgs{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}.dat-pgs span{font-size:12.5px;font-weight:700;border-radius:999px;padding:2px 8px;background:#F2F4F6;color:#4E5968}.dat-pgs span.w{background:#FFF4E5;color:#7A4A00}
.dat-warn{background:#FFF8EC;border:1px solid #F5C77E;border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.6;color:#7A4A00;margin:10px 0;word-break:keep-all}
.dat-raw{border:1px solid #E5E8EB;border-radius:12px;padding:0 12px;margin:10px 0}.dat-raw summary{cursor:pointer;font-weight:800;min-height:46px;display:flex;align-items:center;font-size:14.5px}
.dat-raw pre{white-space:pre-wrap;word-break:break-all;font:inherit;font-size:13px;line-height:1.6;background:#F7F8FA;border-radius:10px;padding:10px;max-height:320px;overflow:auto;margin:6px 0 10px}
.dat-raw h4{font-size:13.5px;margin:10px 0 4px}.dat-legal{font-size:12.5px!important;color:#6B7684;line-height:1.6}
body.dat-lock{overflow:hidden}`;
  const IC = {
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.7 3.7 0 0 1 5.2 5.2l-8.9 8.9a1.8 1.8 0 0 1-2.6-2.6l8.2-8.2"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    gal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/></svg>'
  };
  function style() { if (document.getElementById('datCss')) return; const s = document.createElement('style'); s.id = 'datCss'; s.textContent = CSS; document.head.appendChild(s); }
  const touch = () => { try { return root.matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } };
  function loadJs(src, has) { return new Promise((ok, no) => { if (has()) return ok(); const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.appendChild(s); }); }
  function loadCss(href) { if (document.querySelector(`link[href="${href}"]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
  /* 등기부 분석은 기존 파일 그대로(전세 안전 점검·지킴이와 같은 판정) — 처음 필요할 때만 불러옴 */
  async function regLibs(base) {
    loadCss(base + 'assets/diag.css?v=1');
    await loadJs(base + 'assets/guard-core.js?v=8', () => !!root.JDJ_GUARD);
    await loadJs(base + 'assets/diag.js?v=1', () => !!root.JDJ_DIAG);
    await loadJs(base + 'assets/reg-upload.js?v=5', () => !!root.JDJ_REGUP);
  }

  /* 계약 전 서류 점검(assets/doc-check.js — 대표 12/12 09:45): 신탁원부·전입세대확인서·확정일자 부여현황·납세증명서·중개대상물 확인·설명서 등 */
  async function chkLib(base) {
    await loadJs(base + 'assets/doc-check.js?v=2', () => !!root.JDJ_DOCCHK);
    const C = root.JDJ_DOCCHK; if (C && !document.getElementById('dckCss')) { const x = document.createElement('style'); x.id = 'dckCss'; x.textContent = C.CSS; document.head.appendChild(x); }
    return C || null;
  }
  /* 여러 서류를 차례로 올려도 이 창이 열려 있는 동안만 숫자를 모아요(CHK — 창을 닫으면 지움, 어디에도 보내지 않음) */
  let CHK = null;
  const chk = () => (CHK = CHK || { read: {} });
  function combineHtml() {
    const C = root.JDJ_DOCCHK, X = chk(); if (!C) return '';
    const R = C.combine({ price: X.price, dep: X.dep, debt: X.debt, seniorDep: X.seniorDep, regRead: X.read.reg, fixdRead: X.read.fixd });
    const got = [X.read.reg ? `등기부 채권최고액 ${C.man(X.debt || 0)}` : '', X.read.fixd ? `먼저 들어온 보증금 ${C.man(X.seniorDep || 0)}` : '', X.read.move ? `전입 세대 ${X.households || 0}곳` : ''].filter(Boolean).join(' · ');
    return `<section class="dck" data-comb><h3>모아서 보기 — 깡통 위험 비율</h3><p class="dck-l">${got ? '지금까지 읽은 것: ' + esc(got) : '등기부·확정일자 부여현황을 올리면 숫자가 채워져요.'}</p>
      <div class="dat-row"><label>내 보증금(만 원) <input type="number" inputmode="numeric" data-cmb="dep" value="${X.dep || ''}"></label><label>시세(만 원) <input type="number" inputmode="numeric" data-cmb="price" value="${X.price || ''}"></label></div>
      ${R.ok ? `<ul class="dck-f"><li class="lv-${R.lv}"><b>${C.LVT[R.lv]}</b> ${esc(R.head)}<small>${esc(R.s)}</small></li></ul>${R.miss.length ? `<p class="dck-l">아직 안 올린 서류: ${esc(R.miss.join(', '))}</p>` : ''}` : '<p class="dck-l">내 보증금과 시세를 넣으면 계산해요(이 기기에서만).</p>'}<p class="dck-x">${esc(C.EXPERT)}</p></section>`;
  }
  /* 등기부 읽은 뒤 한눈에 판정·경매 후 남는 돈·최우선변제·가상 심사·꼭 할 일·요약·이력(assets/reg-insight.js — 대표 12/12 11:22·11:23) — 조건은 이 창 메모리(CHK.o)에만 */
  async function insLib(base) { await loadJs(base + 'assets/print-brand.js?v=1', () => !!root.JDJ_PRINTBRAND).catch(() => {}); await loadJs(base + 'assets/reg-insight.js?v=2', () => !!root.JDJ_REGIN); const R = root.JDJ_REGIN; if (R && !document.getElementById('riCss')) { const x = document.createElement('style'); x.id = 'riCss'; x.textContent = R.CSS; document.head.appendChild(x); } return R; }
  const SEL = (k, label, opts, v) => `<label>${label} <select data-ri="${k}">${opts.map(([a, b]) => `<option value="${a}"${String(v == null ? '' : v) === a ? ' selected' : ''}>${b}</option>`).join('')}</select></label>`;
  const NUM = (k, label, v) => `<label>${label} <input type="number" inputmode="numeric" data-ri="${k}" value="${v || ''}"></label>`;
  function insFormHtml(o) {
    return `<details class="dck" open><summary><b>내 계약 조건(이 기기에서만)</b></summary><div class="ri-form">
      ${NUM('dep', '내 보증금(만 원)', o.dep)}${NUM('price', '시세(만 원)', o.price)}
      ${SEL('type', '집 종류', [['', '고르기'], ['apt', '아파트'], ['villa', '빌라(연립·다세대)'], ['offi', '오피스텔'], ['house', '단독·다가구']], o.type)}
      ${SEL('use', '건축물대장 용도', [['', '모름'], ['house', '주택'], ['offi_home', '주거용 오피스텔'], ['office', '업무시설'], ['shop', '근린생활시설(상가)']], o.use)}
      ${SEL('move', '전입신고 가능', [['', '모름'], ['y', '가능'], ['n', '안 된다고 함']], o.move)}
      ${SEL('viol', '위반건축물', [['', '모름'], ['n', '아님'], ['y', '맞음']], o.viol)}
      ${SEL('zone', '지역(최우선변제)', [['', '고르기'], ['seoul', '서울'], ['over', '과밀억제권역·세종·용인·화성·김포'], ['metro', '광역시·안산·광주·파주·이천·평택'], ['etc', '그 밖의 지역']], o.zone)}
      ${SEL('metro', '수도권(서울·경기·인천)', [['1', '예'], ['', '아니요']], o.metro ? '1' : '')}
      ${NUM('ratioP', '낙찰가율 가정(%)', o.ratioP)}
      <p class="dck-l" style="margin:6px 0 0">공적 전세대출(버팀목) 조건</p>
      ${SEL('home', '무주택 세대주', [['', '모름'], ['y', '예'], ['n', '아니요']], o.home)}
      ${SEL('hk', '가구', [['basic', '일반'], ['newly', '신혼'], ['kids2', '미성년 2자녀 이상'], ['baby', '신생아']], o.hk)}
      ${NUM('inc', '부부 합산 연소득(만 원)', o.inc)}${NUM('asset', '부부 합산 순자산(만 원)', o.asset)}${NUM('area', '전용면적(㎡)', o.area)}</div></details>`;
  }
  function insHtml() {
    const R = root.JDJ_REGIN, X = chk(); if (!R || !X.reg) return '';
    const o = X.o = X.o || {};
    const opt = Object.assign({}, o, { dep: o.dep || X.dep, price: o.price || X.price, debt: X.debt || 0, seniorDep: X.seniorDep || 0, ratio: o.ratioP ? o.ratioP / 100 : 0, metro: !!o.metro });
    return `<div data-ri-box>${insFormHtml(opt)}${R.html(X.reg, opt)}<div class="dat-row"><button type="button" class="q" data-act="ri-pdf">요약을 PDF로 저장</button></div></div>`;
  }
  function bindIns(box) {
    box.querySelectorAll('[data-ri]').forEach(el => { el.onchange = () => { const X = chk(), o = X.o = X.o || {}, k = el.getAttribute('data-ri'); o[k] = el.type === 'number' ? (Math.round(+el.value || 0) || '') : (k === 'metro' ? !!el.value : el.value);
      const b = box.querySelector('[data-ri-box]'); if (b) { b.outerHTML = insHtml(); bindIns(box); } }; });
    const pb = box.querySelector('[data-act="ri-pdf"]'); if (pb) pb.onclick = () => { const r = box.querySelector('.ri'); if (r && root.JDJ_REGIN) root.JDJ_REGIN.printSummary(r.outerHTML); };
  }
  function bindCombine(box) {
    box.querySelectorAll('[data-cmb]').forEach(inp => { inp.onchange = () => { const v = Math.round(+inp.value || 0); chk()[inp.dataset.cmb] = v > 0 ? v : 0; const s = box.querySelector('[data-comb]'); if (s) { s.outerHTML = combineHtml(); bindCombine(box); } }; });
  }

  /* ---------- 상태(이 창 메모리에만) ---------- */
  let BASE = '', OV = null, ITEMS = [], DOCS = {}, PW = null, MSG = [], STAGE = 'pick', STOP = false, RETAKE = -1, seq = 0, RUN = 0;
  const bytes = () => Object.keys(DOCS).reduce((a, k) => a + (DOCS[k].size || 0), 0) + ITEMS.filter(i => i.kind === 'image').reduce((a, i) => a + i.file.size, 0);
  const nFiles = () => Object.keys(DOCS).length + ITEMS.filter(i => i.kind === 'image').length;

  function wipe() {
    STOP = true;
    Object.keys(DOCS).forEach(k => { try { DOCS[k].doc && DOCS[k].doc.destroy(); } catch (e) {} });
    ITEMS.forEach(i => { i.file = null; i.th = ''; });
    ITEMS = []; DOCS = {}; PW = null; MSG = []; STAGE = 'pick'; RETAKE = -1; RUN++;
    if (D()) D().ocrStop();
  }
  function close() {
    wipe(); CHK = null;
    if (OV) { OV.remove(); OV = null; }
    document.body.classList.remove('dat-lock');
    const b = document.querySelector('.dat-btn'); if (b) try { b.focus(); } catch (e) {}
  }
  function open() {
    if (!D()) return;
    style(); wipe(); STOP = false;
    OV = document.createElement('div'); OV.className = 'dat-ov'; OV.setAttribute('role', 'dialog'); OV.setAttribute('aria-modal', 'true'); OV.setAttribute('aria-labelledby', 'datT');
    OV.innerHTML = '<div class="dat" tabindex="-1"></div>';
    OV.addEventListener('click', e => { if (e.target === OV && STAGE !== 'reading') close(); });
    OV.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.body.appendChild(OV); document.body.classList.add('dat-lock');
    paint(); try { OV.querySelector('.dat').focus(); } catch (e) {}
  }

  /* ---------- 그리기 ---------- */
  const pickInputs = (two) => `<div class="dat-pick${two ? ' two' : ''}">
      ${touch() ? `<label data-track="attach_cam">${IC.cam}<b>${TXT.cam}</b><small>${TXT.camSub}</small><input type="file" accept="image/*" capture="environment" data-in="cam"></label>` : ''}
      <label data-track="attach_gal">${IC.gal}<b>${TXT.gal}</b><small>${TXT.galSub}</small><input type="file" accept="image/*" multiple data-in="gal"></label>
      <label data-track="attach_file">${IC.file}<b>${TXT.file}</b><small>${TXT.fileSub}</small><input type="file" accept="application/pdf,.pdf,image/*" multiple data-in="file"></label></div>`;
  function paint() {
    if (!OV) return;
    const box = OV.querySelector('.dat'), n = ITEMS.length;
    const hd = `<div class="dat-hd"><h2 id="datT">${TXT.title}</h2><button type="button" class="dat-x" data-act="close">${STAGE === 'result' ? TXT.close : '닫기'}</button></div>`;
    const msg = `<div class="dat-msg${MSG.ok ? ' ok' : ''}" role="status" aria-live="polite">${MSG.map(esc).join('<br>')}</div>`;
    if (STAGE === 'reading') { box.innerHTML = hd + `<p data-rd>${TXT.loadOcr}</p><div class="dat-bar"><i data-bar></i></div><div class="dat-row"><button type="button" class="q" data-act="stop">${TXT.stop}</button></div>`; return; }
    if (STAGE === 'result') { box.innerHTML = hd + '<div class="dat-res" data-res></div>'; return; }
    const pw = PW ? `<form class="dat-pw" data-pw><p>${PW.bad ? TXT.pwBad : TXT.pwNeed} <small>(${esc(PW.name)})</small></p><input type="password" autocomplete="off" aria-label="PDF 비밀번호" data-pwv><button type="submit">${TXT.pwOpen}</button><button type="button" data-act="pwskip">${TXT.pwSkip}</button></form>` : '';
    if (!n && !PW) {
      box.innerHTML = hd + `${pvOnly() ? `<span class="dat-pv">${TXT.pv}</span>` : ''}<p>${TXT.lead}</p>${pickInputs(!touch())}${msg}<p class="dat-priv">🔒 ${TXT.priv}</p><ul class="dat-tips">${TXT.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    } else {
      const li = ITEMS.map((it, i) => `<li class="dat-it${it.th ? '' : ' wait'}" data-i="${i}"><img src="${it.th || 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="${i + 1}쪽 미리 보기"><div class="m"><b>${i + 1}쪽</b><small>${esc(it.label)}</small></div>
        <div class="a"><button type="button" data-act="up" data-i="${i}" aria-label="${i + 1}쪽 ${TXT.up}" ${i ? '' : 'disabled'}>↑</button><button type="button" data-act="down" data-i="${i}" aria-label="${i + 1}쪽 ${TXT.down}" ${i < n - 1 ? '' : 'disabled'}>↓</button>
        ${it.kind === 'image' ? `<button type="button" data-act="retake" data-i="${i}">${it.cam ? TXT.retake : TXT.swap}</button>` : ''}<button type="button" class="del" data-act="del" data-i="${i}" aria-label="${i + 1}쪽 ${TXT.del}">${TXT.del}</button></div></li>`).join('');
      box.innerHTML = hd + `${pvOnly() ? `<span class="dat-pv">${TXT.pv}</span>` : ''}${msg}${pw}<ul class="dat-list" aria-label="올린 쪽 ${n}개">${li}</ul>
        <details class="dat-raw"><summary>+ ${TXT.more}</summary>${pickInputs(!touch())}</details>
        <div class="dat-row"><button type="button" class="q" data-act="clear">${TXT.clear}</button><button type="button" class="p" data-act="read" ${n && !ITEMS.some(i => !i.th) ? '' : 'disabled'}>${TXT.read(n)}</button></div>
        <p class="dat-priv">🔒 ${TXT.priv}</p>`;
    }
    wire(box);
  }
  function wire(box) {
    box.querySelectorAll('input[type=file]').forEach(inp => inp.addEventListener('change', () => { const fs = Array.from(inp.files || []); inp.value = ''; add(fs, inp.getAttribute('data-in') === 'cam'); }));
    const pf = box.querySelector('[data-pw]');
    if (pf) pf.addEventListener('submit', e => { e.preventDefault(); const v = pf.querySelector('[data-pwv]').value; const p = PW; PW = null; addPdf(p.file, v); });
  }
  function onClick(e) {
    const b = e.target.closest && e.target.closest('[data-act]'); if (!b || !OV || !OV.contains(b)) return;
    const a = b.getAttribute('data-act'), i = +b.getAttribute('data-i');
    if (a === 'close') return close();
    if (a === 'stop') { STOP = true; RUN++; D().ocrStop(); STAGE = 'list'; MSG = []; return paint(); }   // 읽던 쪽은 버리고 올린 목록으로
    if (a === 'clear') { wipe(); STOP = false; return paint(); }
    if (a === 'pwskip') { PW = null; return paint(); }
    if (a === 'up' && i > 0) { const t = ITEMS[i - 1]; ITEMS[i - 1] = ITEMS[i]; ITEMS[i] = t; return paint(); }
    if (a === 'down' && i < ITEMS.length - 1) { const t = ITEMS[i + 1]; ITEMS[i + 1] = ITEMS[i]; ITEMS[i] = t; return paint(); }
    if (a === 'del') { const it = ITEMS.splice(i, 1)[0]; if (it && it.kind === 'pdf' && !ITEMS.some(x => x.doc === it.doc)) { try { DOCS[it.doc].doc.destroy(); } catch (er) {} delete DOCS[it.doc]; } return paint(); }
    if (a === 'retake') {
      RETAKE = i; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (ITEMS[i].cam) inp.setAttribute('capture', 'environment');
      inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; if (f) add([f], ITEMS[RETAKE] && ITEMS[RETAKE].cam, RETAKE); RETAKE = -1; }); inp.click(); return;
    }
    if (a === 'read') return readAll();
  }
  /* ---------- 담기 ---------- */
  async function add(files, cam, at) {
    const R = D().check(files, { files: at >= 0 ? nFiles() - 1 : nFiles(), pages: ITEMS.length, bytes: bytes() });
    MSG = R.err.slice(); MSG.ok = false;
    for (const x of R.ok) {
      if (x.kind === 'pdf') { await addPdf(x.f); continue; }
      const it = { id: ++seq, kind: 'image', file: x.f, cam: !!cam, label: cam ? '찍은 사진' : String(x.f.name || '사진').slice(0, 40), th: '' };
      if (at >= 0 && ITEMS[at]) { ITEMS[at] = it; at = -1; } else if (ITEMS.length < D().LIM.pages) ITEMS.push(it); else { MSG.push(TXT.tooMany(D().LIM.pages)); break; }
      paint();
      try { const c = await D().imageCanvas(x.f, 900); it.th = D().thumb(c); c.width = c.height = 0; }
      catch (e) { ITEMS = ITEMS.filter(z => z !== it); MSG.push(x.kind === 'heic' ? TXT.heic(it.label) : TXT.imgFail(it.label)); }
      paint();
    }
    paint();
  }
  async function addPdf(f, pass) {
    const nm = String(f.name || 'PDF').slice(0, 40);
    let doc;
    try { doc = await D().pdfOpen(new Uint8Array(await f.arrayBuffer()), BASE, pass); }
    catch (e) {
      if (e.code === 'password' || e.code === 'badpass') { PW = { file: f, name: nm, bad: e.code === 'badpass' }; paint(); const i = OV && OV.querySelector('[data-pwv]'); if (i) i.focus(); return; }
      MSG.push(e.code === 'lib' ? TXT.ocrFail : TXT.broken(nm)); paint(); return;
    }
    const id = 'd' + (++seq); DOCS[id] = { doc: doc, size: f.size, name: nm };
    const room = D().LIM.pages - ITEMS.length, np = Math.min(doc.numPages, Math.max(0, room));
    if (doc.numPages > np) MSG.push(TXT.tooMany(D().LIM.pages));
    const mine = [];
    for (let p = 1; p <= np; p++) { const it = { id: ++seq, kind: 'pdf', doc: id, page: p, label: `${nm} · ${p}/${doc.numPages}쪽`, th: '' }; ITEMS.push(it); mine.push(it); }
    paint();
    for (const it of mine) { if (!DOCS[it.doc]) return; try { const c = await D().pdfRender(doc, it.page, 360); it.th = D().thumb(c); c.width = c.height = 0; } catch (e) { it.th = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; } paint(); }
  }
  /* ---------- 읽기(이 기기 안) ---------- */
  async function readAll() {
    STAGE = 'reading'; STOP = false; const run = ++RUN; paint();
    const gone = () => run !== RUN || STOP || !OV;
    const set = (t, f) => { if (!OV) return; const p = OV.querySelector('[data-rd]'), b = OV.querySelector('[data-bar]'); if (p && t) p.textContent = t; if (b) b.style.width = Math.round(f * 100) + '%'; };
    const out = [], N = ITEMS.length;
    for (let k = 0; k < N; k++) {
      if (gone()) return;
      const it = ITEMS[k], pg = { n: k + 1, how: 'pdf', text: '', conf: 100, weak: false };
      set(TXT.reading(k + 1, N), k / N);
      try {
        let c = null;
        if (it.kind === 'pdf') {
          const lines = await D().pdfPageText(DOCS[it.doc].doc, it.page);
          if (D().hasText(lines.join(''))) pg.text = lines.join('\n'); else c = await D().pdfRender(DOCS[it.doc].doc, it.page, D().LIM.side);
        } else c = await D().imageCanvas(it.file, D().LIM.side);
        if (c) {
          pg.how = 'ocr';
          const r = await D().ocr(c, BASE, (f, st) => set(st === 'load' ? TXT.loadOcr : TXT.reading(k + 1, N), (k + (st === 'read' ? f : 0)) / N));
          c.width = c.height = 0; pg.text = r.text; pg.conf = r.conf;
        }
      } catch (e) { if (gone()) return; if (e && e.code === 'ocr') { MSG = [TXT.ocrFail]; STAGE = 'list'; return paint(); } pg.text = ''; pg.conf = 0; }
      pg.text = D().mask(pg.text);                                 // 화면에 그리기 전에 가림
      pg.weak = !D().hasText(pg.text) || (pg.how === 'ocr' && pg.conf < 55);
      out.push(pg);
    }
    if (gone()) return;
    set('', 1);
    STAGE = 'result'; paint(); await result(out);
    if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'attach' }); } catch (e) {}   // 집계에는 '썼다'만(내용·쪽수·종류 없음)
  }
  async function result(pages) {
    const box = OV && OV.querySelector('[data-res]'); if (!box) return;
    const all = pages.map(p => p.text).join('\n'), K = D().detect(all), ocrN = pages.filter(p => p.how === 'ocr').length;
    const pgs = `<div class="dat-pgs">${pages.map(p => `<span class="${p.weak ? 'w' : ''}">${p.n}쪽 · ${TXT.how[p.how]}${p.weak ? ' · 다시 찍기 권장' : ''}</span>`).join('')}</div>`;
    const weak = pages.filter(p => p.weak);
    const warnWeak = weak.length ? `<p class="dat-warn">${weak.map(p => p.n + '쪽').join(', ')}: ${TXT.weak}</p>` : '';
    const raw = `<details class="dat-raw"><summary>${TXT.rawHead(pages.length)}</summary><p class="dat-legal">${TXT.rawNote}</p>${pages.map(p => `<h4>${p.n}쪽 · ${TXT.how[p.how]}${p.how === 'ocr' ? ` · 읽기 확신 ${p.conf}%` : ''}</h4><pre>${esc(p.text || '(읽은 글자 없음)')}</pre>`).join('')}</details>`;
    const parts = ['title', 'gap', 'eul'].map(k => `<li class="${K.parts[k] ? '' : 'no'}"><i>${K.parts[k] ? '✓' : '?'}</i>${TXT.parts[k]} — ${K.parts[k] ? TXT.found : TXT.miss}</li>`).join('');
    const tail = `${raw}<p class="dat-legal">${TXT.legal}</p><div class="dat-row"><button type="button" class="q" data-act="clear">${TXT.again}</button><button type="button" class="p" data-act="close">${TXT.close}</button></div>`;
    if (K.type === 'reg') {
      box.innerHTML = `<section class="dat-sum"><h3>${TXT.regHead}</h3><ul>${parts}</ul>${pgs}</section>${warnWeak}${ocrN ? `<p class="dat-warn">${TXT.regOcr}</p>` : ''}<div data-reg></div>${tail}`;
      try {
        await regLibs(BASE);
        if (root.JDJ_REGUP && root.JDJ_REGUP.rrReady) await root.JDJ_REGUP.rrReady(BASE);   // 결과 보고서의 표제부 읽기(hook)가 붙은 뒤 읽기 — 첫 첨부에서 주소·면적 빠짐 방지(12/28 QA)
        const reg = root.JDJ_GUARD.parseText(all, { weak: pages.filter(p => p.weak).map(p => p.n), ocr: ocrN > 0 });   // ocr: 사진에서 읽은 쪽 번호는 자주 틀려 요약과 맞으면 '빠진 쪽'만으로 판독 불가로 두지 않음   // 흐린 쪽도 판독 상태에(engine #279 12/23 P0)
        if (!reg.ok) box.querySelector('[data-reg]').innerHTML = `<p class="dat-warn">${TXT.regFail}</p>`;
        else {
          root.JDJ_REGUP.render(box.querySelector('[data-reg]'), reg, { base: BASE });
          /* 계약 전 서류 점검: 등기부 채권최고액 합계를 모아서 보기에 */
          /* 판독 불가(갑구·을구·금액·쪽 일부를 못 읽음)면 채권최고액 합계·'등기부 읽음'을 모아서 보기에 넣지 않음 — 0원·빠진 금액이 안전처럼 보이지 않게 */
          try { const C = await chkLib(BASE), G = root.JDJ_GUARD, sum = G.summary ? G.summary(reg) : G.parseReg(reg); if (C && sum && !sum.unsure) { chk().debt = sum.senior || 0; chk().read.reg = 1; chk().reg = reg; box.querySelector('[data-reg]').insertAdjacentHTML('afterend', combineHtml()); bindCombine(box); } } catch (e) {}
          try { if (await insLib(BASE)) { box.querySelector('[data-reg]').insertAdjacentHTML('beforebegin', insHtml()); bindIns(box); } } catch (e) {}
        }
      } catch (e) { box.querySelector('[data-reg]').innerHTML = `<p class="dat-warn">${TXT.regFail}</p>`; }
    } else if ((await chkLib(BASE).catch(() => null)) && root.JDJ_DOCCHK.detect(all)) {
      /* 계약 전 서류(신탁원부·전입세대확인서·확정일자 부여현황·납세증명서·확인·설명서 등) — 확인 결과·주의할 점 + 떼는 법 + 모아서 보기 */
      const C = root.JDJ_DOCCHK, k = C.detect(all), R = C.read(k, all), X = chk();
      if (!R.unread) X.read[k] = 1; if (R.seniorDep != null) X.seniorDep = R.seniorDep;   /* 확정일자 금액을 못 읽으면 '읽음'으로 치지 않아 모아서 보기에 '확정일자 부여현황' 빠짐 경고가 남음(Codex P1 PR #134) */ if (R.households != null) X.households = R.households;
      box.innerHTML = `<section class="dat-sum"><h3>${esc(R.n)}로 읽었어요</h3>${pgs}</section>${warnWeak}${C.resultHtml(R)}${['fixd', 'move', 'trust'].indexOf(k) >= 0 ? combineHtml() : ''}${tail}`;
      bindCombine(box);
    } else if (K.type === 'contract') {
      box.innerHTML = `<section class="dat-sum"><h3>${esc(TXT.conHead(K.label))}</h3><p>${TXT.conSoon}</p>${pgs}</section>${warnWeak}${tail}`;
    } else {
      box.innerHTML = `<section class="dat-sum"><h3>${TXT.unkHead}</h3><p>${TXT.unkTx}</p>${pgs}</section>${warnWeak}${tail}`;
    }
  }

  /* ---------- 내 비서 입력창에 단추 달기 ---------- */
  function mount(opt) {
    opt = opt || {};
    if (!on() || !D()) return false;
    BASE = opt.base != null ? opt.base : '../';
    style();
    if (!mount.wired) { document.addEventListener('click', onClick); mount.wired = 1; }
    const put = () => {
      const f = document.querySelector(opt.form || '#chat form.gch-in'); if (!f || f.querySelector('.dat-btn')) return;
      const inp = f.querySelector('input[type=text], input:not([type])');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dat-btn'; b.setAttribute('aria-label', TXT.btn); b.title = TXT.btn; b.setAttribute('data-track', 'attach_open'); b.innerHTML = IC.clip;
      b.addEventListener('click', open);
      if (inp && inp.parentNode === f) f.insertBefore(b, inp); else f.appendChild(b);
    };
    put();
    const host = document.querySelector(opt.host || '#chat');
    if (host && root.MutationObserver) new MutationObserver(put).observe(host, { childList: true, subtree: true });
    return true;
  }
  root.JDJ_ATTACH = { on, mount, open, close, TXT };
  /* 내 비서 화면(assistant 폴더 index.html)은 script 태그만 — 이 파일 위치로 사이트 기준 주소를 알아내 스스로 달아요 */
  const me = document.currentScript && document.currentScript.src;
  if (me && document.currentScript.hasAttribute('data-auto')) {
    const base = me.replace(/assets\/doc-attach\.js.*$/, '');
    const go = () => mount({ base: base });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
})(typeof window !== 'undefined' ? window : this);
