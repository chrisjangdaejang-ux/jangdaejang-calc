/* 집예보 7번 v2 — 등기부 전문 분석 · 신탁원부 · 계약 전 점검 화면 렌더러
   - 화면 표시·상호작용 전용: 파싱·판독 안전 관문(assets/guard-core.js), 기기 내 PDF/OCR 읽기(assets/reg-upload.js · doc-read.js),
     보증보험 참고 조건(assets/reg-insight.js)을 그대로 호출하며 계산·파싱·외부 AI·결제 로직은 변경하지 않음.
   - 채권최고액 비율 추정 문구 전면 배제: 채권최고액 / 실제 대출 잔액: 미확인 / 확인 필요 서류: 금융기관 대출잔액증명서 통일. */
(function (root) {
  'use strict';
  const G = root.JDJ_GUARD, RU = root.JDJ_REGUP, RI = root.JDJ_REGIN, BOT = root.JDJ_BOT;
  if (!G) return;
  const $ = id => document.getElementById(id);
  const esc = G.esc, man = G.man, won = G.won;
  const JB = root.JDJ_BASE || (function (p) {
    const g = p.indexOf('/jangdaejang-calc/') === 0;
    return { SITE: g ? '/jangdaejang-calc/' : '/' };
  })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const BASE = JB.SITE;

  const TYPES = {
    apt_multi: { n: '아파트·빌라·오피스텔', law: 'house', regType: 'apt', tip: '동·호수 일치, 선순위 채권최고액, 압류·신탁·임차권등기와 위반건축물·전입 가능 여부를 확인해요.' },
    house_multi: { n: '단독·다가구', law: 'house', regType: 'house', tip: '단독·다가구는 나보다 먼저 들어온 다른 세입자의 보증금 합계(확정일자 부여현황·전입세대확인서) 확인이 필수예요.' },
    comm_bld: { n: '상가·통건물', law: 'shop', regType: 'shop', tip: '상가건물 임대차보호법(환산보증금·사업자등록·확정일자)과 토지·건물 등기부 분리 여부를 함께 확인해요.' },
    land_fac: { n: '토지·공장·창고', law: 'deal', regType: 'land', tip: '지상권·지역권·분묘기지권·공장저당 및 토지이용계획·건축물대장 용도를 원본과 교차 확인해요.' },
    redev: { n: '재개발·재건축', law: 'deal', regType: 'redev', tip: '조합원 지위 양도 제한, 신탁방식 정비사업 여부, 권리산정기준일과 압류·가처분을 중점 점검해요.' },
    auction_pub: { n: '경매·공매', law: 'deal', regType: 'auction', tip: '말소기준권리, 인수되는 선순위 권리(전세권·지상권·가처분·선순위 임차인)와 매각물건명세서를 대조해요.' }
  };
  const PURPS = {
    buy: { n: '매매', tip: '매매 점검 기준: 소유자·지분 일치, 잔금 시 말소할 채권최고액(실제 대출 잔액은 금융기관 대출잔액증명서 확인), 압류·가처분·가등기·신탁 여부를 확인해요.' },
    lease: { n: '임대차', tip: '임대차 점검 기준: 소유자 일치, 선순위 채권최고액, 압류·신탁·임차권등기 여부와 주택·상가 임대차보호법 확인 포인트를 우선 정리해요.' },
    auction: { n: '경매', tip: '경매 점검 기준: 말소기준권리 이전의 유효 권리, 말소회복 기록, 법정지상권·유치권 등 등기부 외 권리와 법원 매각물건명세서를 함께 대조해요.' }
  };

  /* 가상 예시 등기부(100% 합성·가상 이름 — 실제 개인정보 없음, tools/fixtures/reg-failsafe 구조 기준) */
  const SAMPLES = {
    normal_lien: {
      label: '일반 근저당 사례 (가상 예시)',
      price: 52000, dep: 30000,
      text: [
        '등기사항전부증명서(말소사항 포함)   열람일시 : 2026년 12월 23일 1/2',
        '【 표 제 부 】 ( 건물의 표시 )',
        '표시번호 접수 소재지번, 건물명칭 및 번호 건물내역 등기원인 및 기타사항',
        '1 2018년3월15일 가상특별시 가상구 가상로 101 제101동 제12층 제1202호 철근콘크리트구조 84.92㎡',
        '【 갑 구 】 ( 소유권에 관한 사항 )',
        '순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항',
        '1 소유권보존 2018년3월15일 제1001호 소유자 주식회사가상건설',
        '2 소유권이전 2021년5월3일 제5100호 2021년4월10일 매매 소유자 오가상 810101-******* 가상특별시 가상구',
        '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )',
        '순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항',
        '1 근저당권설정 2021년5월3일 제5101호 2021년5월3일 설정계약 채권최고액 금240,000,000원 근저당권자 주식회사가상은행',
        '2 전세권설정 2022년6월1일 제6100호 2022년6월1일 설정계약 전세금 금280,000,000원 전세권자 박가상',
        '3 2번전세권설정등기말소 2024년6월1일 제7200호 2024년6월1일 해지',
        '-- 이 하 여 백 -- 2/2'
      ].join('\n')
    },
    trust_risk: {
      label: '신탁·위험 사례 (가상 예시)',
      price: 46000, dep: 28000,
      text: [
        '등기사항전부증명서(말소사항 포함)   열람일시 : 2026년 12월 23일 1/2',
        '【 표 제 부 】 ( 건물의 표시 )',
        '표시번호 접수 소재지번, 건물명칭 및 번호 건물내역 등기원인 및 기타사항',
        '1 2017년4월10일 가상특별시 가상구 신탁로 55 제201동 제5층 제503호 철근콘크리트구조 59.84㎡',
        '【 갑 구 】 ( 소유권에 관한 사항 )',
        '순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항',
        '1 소유권이전 2019년1월7일 제101호 2018년12월20일 매매 소유자 김가상 780202-******* 가상특별시 가상구',
        '2 소유권이전 2023년2월15일 제2201호 2023년2월10일 신탁 수탁자 주식회사가상신탁 신탁원부 제2023-142호',
        '3 가압류 2025년8월12일 제8801호 2025년8월11일 가상지방법원 가압류결정 청구금액 금45,000,000원 채권자 주식회사가상캐피탈',
        '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )',
        '순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항',
        '1 근저당권설정 2019년1월7일 제102호 2019년1월7일 설정계약 채권최고액 금96,000,000원 근저당권자 주식회사가상은행',
        '2 1번근저당권설정등기말소 2022년4월1일 제4100호 2022년4월1일 해지',
        '3 1번근저당권설정등기말소회복 2024년3월20일 제3310호 2024년3월15일 가상지방법원의 판결',
        '-- 이 하 여 백 -- 2/2'
      ].join('\n')
    },
    unreadable: {
      label: '판독 불가 사례 (을구 누락 · 가상 예시)',
      price: 45000, dep: 25000,
      text: [
        '등기사항전부증명서(말소사항 포함)   열람일시 : 2026년 12월 23일 1/3',
        '【 표 제 부 】 ( 건물의 표시 )',
        '표시번호 접수 소재지번, 건물명칭 및 번호 건물내역 등기원인 및 기타사항',
        '1 2018년3월15일 가상특별시 가상구 가상로 101 제101동 제12층 제1202호 철근콘크리트구조 84.92㎡',
        '【 갑 구 】 ( 소유권에 관한 사항 )',
        '순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항',
        '1 소유권보존 2018년3월15일 제1001호 소유자 주식회사가상건설',
        '2 소유권이전 2021년5월3일 제5100호 2021년4월10일 매매 소유자 오가상 810101-******* 가상특별시 가상구',
        '3/3'
      ].join('\n')
    }
  };

  const state = {
    type: 'apt_multi',
    purp: 'lease',
    law: 'house',
    tblTab: 'all',
    reg: null,
    sum: null,
    rep: null,
    sampleLabel: '',
    trustFileName: '',
    consentFileName: ''
  };

  /* 기본 안내 채우기 */
  const cfg = G.cfg();
  document.querySelectorAll('[data-gd-read]').forEach(el => { el.textContent = won(cfg.read); });
  const paidOpen = !!(root.JDJ_SITE && root.JDJ_SITE.PAID_OPEN);
  if ($('rpLockChip')) $('rpLockChip').textContent = paidOpen ? '기존 열람 정책 연동' : '유료 열람 잠금 유지';
  if (RU) {
    if ($('rpGetSteps')) $('rpGetSteps').innerHTML = RU.GET_STEPS.map(s => `<li>${esc(s)}</li>`).join('');
    if ($('rpPhoneSteps')) $('rpPhoneSteps').innerHTML = RU.PHONE_STEPS.map(s => `<li>${esc(s)}</li>`).join('');
  }

  const numOf = id => Number(String(($(id) && $(id).value) || '').replace(/[^\d.]/g, '')) || 0;
  const setMsg = (t, cls) => { const m = $('rpMsg'); if (!m) return; m.className = 'rp-msg' + (cls ? ' ' + cls : ''); m.textContent = t || ''; };

  function syncScopeUI() {
    const T = TYPES[state.type] || TYPES.apt_multi;
    const P = PURPS[state.purp] || PURPS.lease;
    if ($('rpScopeSum')) $('rpScopeSum').textContent = `${T.n} · ${P.n}`;
    if ($('rpScopeTip')) $('rpScopeTip').textContent = `${P.tip} (${T.n}: ${T.tip})`;
    /* 유형/목적에 따라 적용 법령 탭 자동 맞춤 */
    state.law = state.purp === 'lease' ? (T.law === 'shop' ? 'shop' : 'house') : 'deal';
    document.querySelectorAll('#rpLawTabs .rp-ltab').forEach(b => {
      const on = b.dataset.law === state.law;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderLawSection();
    if (state.reg) renderAll();
  }

  $('rpTypes').addEventListener('click', e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    state.type = b.dataset.type;
    $('rpTypes').querySelectorAll('[data-type]').forEach(x => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    syncScopeUI();
  });

  $('rpPurps').addEventListener('click', e => {
    const b = e.target.closest('[data-purp]'); if (!b) return;
    state.purp = b.dataset.purp;
    $('rpPurps').querySelectorAll('[data-purp]').forEach(x => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    syncScopeUI();
  });

  $('rpLawTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-law]'); if (!b) return;
    state.law = b.dataset.law;
    $('rpLawTabs').querySelectorAll('[data-law]').forEach(x => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderLawSection();
  });

  ['rpPrice', 'rpDep', 'rpRegion'].forEach(id => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => {
      renderLawSection();
      if (state.reg) renderAll();
    });
    el.addEventListener('change', () => {
      renderLawSection();
      if (state.reg) renderAll();
    });
  });

  /* 3축 상태 계산 (기존 G.parseText / G.summary / G.regReport 결과 그대로 표시 매핑) */
  function readAxis(reg, sum) {
    const q = sum && sum.q;
    if (!q || q.ok) return { code: 'ok', cls: 'st-read-ok', label: '문서 판독 완료', short: '판독 완료', warnNotSafe: true };
    const totalRows = ((reg && reg.gap) || []).length + ((reg && reg.eul) || []).length;
    const missKeys = (q.miss || []).map(m => m.k);
    const hardFail = missKeys.some(k => k === 'eul' || k === 'gap' || k === 'title' || k === 'page' || k === 'end');
    if (totalRows > 0 && !hardFail) return { code: 'part', cls: 'st-read-part', label: '일부 판독', short: '일부 판독', warnNotSafe: false };
    return { code: 'fail', cls: 'st-read-fail', label: '판독 불가', short: '판독 불가', warnNotSafe: false };
  }

  function riskAxis(sum, rep) {
    const lv = rep && rep.lv;
    if (lv === 'r') return { code: 'high', cls: 'st-risk-high', label: '위험 발견', boxCls: 'is-high' };
    if (lv === 'y') return { code: 'warn', cls: 'st-risk-warn', label: '주의', boxCls: 'is-warn' };
    return { code: 'check', cls: 'st-risk-check', label: '추가 확인 필요', boxCls: '' };
  }

  function rightStatusOf(row, sum) {
    if (!row) return { label: '미확인', cls: 'st-right-unk' };
    if (row.rec && row.restore) return { label: '회복', cls: 'st-right-rest' };
    if (row.cancelled) return { label: '말소', cls: 'st-right-off' };
    const t = G.typeOf(row.purpose);
    if ((t === 'mortgage' || t === 'lease') && (!row.amount || row.amtBad)) return { label: '미확인', cls: 'st-right-unk' };
    if (/말소회복/.test(row.purpose || '')) return { label: '회복', cls: 'st-right-rest' };
    if (/말소/.test(row.purpose || '') && !/회복/.test(row.purpose || '')) return { label: '말소', cls: 'st-right-off' };
    return { label: '유효', cls: 'st-right-live' };
  }

  /* 개별 권리 행 설명(비율 추정 문구 완전 배제 · 채권최고액 / 실제 대출 잔액: 미확인 통일) */
  function cleanRowNote(x) {
    const t = G.typeOf(x.purpose);
    const who = G.maskName(x.holder);
    const amt = G.wonOf(x.amount);
    if ((x.rec && x.restore) || /회복/.test(x.purpose || '')) {
      return `${esc(x.cause || '말소회복')} — 지워졌던 권리가 다시 살아난 상태(유효 여부 원본 대조 필수)`;
    }
    if (/말소/.test(x.purpose || '') && !/회복/.test(x.purpose || '')) {
      return `${esc(x.cause || '말소')} — 앞선 권리를 지운 기록`;
    }
    if (x.trust || t === 'trust') {
      return `${who ? '수탁자 ' + esc(who) + ' · ' : ''}법적 소유권이 신탁회사로 이전됨 — <b>신탁원부·수탁자 동의서 확인 필수</b>`;
    }
    if (t === 'mortgage' && !/전세권/.test(x.purpose || '')) {
      const amtTx = amt > 0 ? `채권최고액 ${man(amt)}` : '채권최고액 미확인(원본 확인 필요)';
      const head = `${who ? esc(who) + ' · ' : ''}${amtTx}`;
      if (x.cancelled) return `${head} (말소된 기록)`;
      return `${head}<span class="rp-loan-sub"><b>실제 대출 잔액: 미확인</b> · 확인 필요 서류: 금융기관 대출잔액증명서</span>`;
    }
    if (t === 'mortgage' && /전세권/.test(x.purpose || '')) {
      return `${who ? esc(who) + ' · ' : ''}전세금 ${amt > 0 ? man(amt) : '미확인'}${x.cancelled ? ' (말소된 기록)' : ''}`;
    }
    if (t === 'lease') {
      return `${who ? esc(who) + ' · ' : ''}임차보증금 ${amt > 0 ? man(amt) : '미확인'}${x.cancelled ? ' (말소된 기록)' : ''}`;
    }
    if (t === 'seize') {
      return `${who ? esc(who) + ' · ' : ''}${amt > 0 ? '청구금액 ' + man(amt) + ' · ' : ''}${x.cancelled ? '말소된 기록' : '집행·처분 제한 권리(말소 여부 확인)'}`;
    }
    if (t === 'auction') {
      return `${who ? esc(who) + ' · ' : ''}경매 절차 개시 기록 — 법원 매각물건명세서 확인`;
    }
    const parts = [who, x.cause, amt > 0 ? man(amt) : ''].filter(Boolean);
    return esc(parts.join(' · ') || '원본 기재사항 확인');
  }

  /* 비서 캐릭터 SVG (기존 보라색·형태 그대로 유지) */
  function botAvatarHtml() {
    if (BOT && typeof BOT.mount === 'function') return '<span class="rp-bot-av" data-rp-bot aria-hidden="true"></span>';
    return '<span class="rp-bot-av" aria-hidden="true"><svg viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#4338CA"/><path d="M29 47 V78 H71 V47 Z" fill="#FFFFFF"/><path d="M20 51 L50 26 L80 51" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="59" r="6" fill="#4338CA"/><circle cx="76" cy="24" r="5" fill="#5EEAD4"/></svg></span>';
  }

  /* 신탁원부 전문 분석 5단계 패널 (신탁등기 확인 시 자동 확장·연결) */
  function trustPanelHtml(reg, sum) {
    const isTrust = !!(sum && sum.flags && sum.flags.trust);
    const isTrustRow = x => !!(x && (x.trust || G.typeOf(x.purpose) === 'trust' || /신탁/.test(x.cause || '')));
    const trustRow = ((reg && reg.gap) || []).find(x => !x.cancelled && isTrustRow(x));
    const trustee = trustRow && trustRow.holder ? G.maskName(trustRow.holder) : (isTrust ? '신탁회사(원본 확인)' : '해당 없음');
    const prevOwners = ((reg && reg.gap) || []).filter(x => !x.cancelled && !isTrustRow(x) && /소유권이전|소유권보존/.test(x.purpose || ''));
    const truster = prevOwners.length ? G.maskName(prevOwners[prevOwners.length - 1].holder) || '원소유자(위탁자 확인)' : '신탁원부에서 확인';
    const art81Rows = [
      ['위탁자 · 수탁자 · 수익자', '부동산등기법 제81조 제1항 제1호', '계약서 임대인/매도인이 위탁자인지 수탁자(신탁회사)인지 일치 여부 확인'],
      ['신탁의 목적', '부동산등기법 제81조 제1항 제2호', '담보신탁 · 관리신탁 · 분양관리신탁 구분(담보신탁은 우선수익자 동의 핵심)'],
      ['신탁재산의 관리·처분·운용 방법', '부동산등기법 제81조 제1항 제3호', '위탁자 단독 임대·매매 가능 여부, 수탁자 사전 서면 동의 필수 조항 대조'],
      ['신탁 종료 사유', '부동산등기법 제81조 제1항 제4호', '신탁 기간 만료·채무 변제 시 소유권 귀속 주체 및 말소 조건 확인'],
      ['기타 신탁 조항 (보증금 수령·우선수익권)', '부동산등기법 제81조 제1항 제5호', '보증금·잔금 입금 계좌가 신탁회사 명의 계좌인지, 우선수익자 한도 확인']
    ];

    const body = `<div class="rp-trust-steps">
      <div class="rp-tstep">
        <div class="rp-tstep-hd"><span class="rp-tstep-no">1</span><h4>신탁원부 추가 첨부</h4></div>
        <p>등기부 갑구에 신탁등기가 있으면 신탁원부 번호로 대법원 인터넷등기소(또는 등기소 방문)에서 <b>신탁원부</b>를 별도로 열람·발급해 올려 주세요. 집주인 동의 없이 누구나 발급할 수 있어요.</p>
        <div class="rp-trust-up">
          <label class="rp-trust-file">
            <input type="file" id="rpTrustFile" accept="application/pdf,.pdf,image/jpeg,image/png,image/heic,.jpg,.jpeg,.png,.heic">
            <span>📎 신탁원부 PDF·사진 추가 첨부</span>
          </label>
          <a class="rp-trust-file sub" href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 열기 ↗</a>
          <span class="rp-trust-status" id="rpTrustFileMsg">${state.trustFileName ? `첨부됨: ${esc(state.trustFileName)} (기기 내 확인 대기)` : ''}</span>
        </div>
      </div>

      <div class="rp-tstep">
        <div class="rp-tstep-hd"><span class="rp-tstep-no">2</span><h4>위탁자 · 수탁자 · 수익자 확인</h4></div>
        <div class="rp-party3">
          <div class="rp-party"><span class="k">위탁자 (원래 소유자)</span><span class="v">${esc(truster)}</span><small>신탁을 맡긴 사람 — 신탁 후 단독 처분·임대 권한이 제한될 수 있어요</small></div>
          <div class="rp-party"><span class="k">수탁자 (법적 소유자)</span><span class="v">${esc(trustee)}</span><small>등기부상 현재 소유자(신탁회사) — 계약 권한·동의서 주체 확인</small></div>
          <div class="rp-party"><span class="k">수익자 · 우선수익자</span><span class="v">신탁원부 확인 필요</span><small>대출 금융기관 등이 우선수익자로 지정된 경우 별도 동의가 필요해요</small></div>
        </div>
      </div>

      <div class="rp-tstep">
        <div class="rp-tstep-hd"><span class="rp-tstep-no">3</span><h4>우선수익권 · 계약 권한 확인</h4></div>
        <ul class="rp-checklist">
          <li><input type="checkbox" id="tc1"><label for="tc1">신탁원부 특약에 <b>위탁자 단독 임대·매매 금지</b> 또는 <b>수탁자·우선수익자 사전 서면 동의</b> 조건이 있는지 확인했어요.</label></li>
          <li><input type="checkbox" id="tc2"><label for="tc2">담보신탁인 경우 <b>우선수익권 금액(채권 한도)</b>과 <b>실제 대출 잔액(금융기관 대출잔액증명서)</b>을 따로 확인했어요.</label></li>
          <li><input type="checkbox" id="tc3"><label for="tc3">보증금·잔금 입금 계좌가 신탁원부·동의서에 명시된 <b>신탁회사 명의 계좌</b>인지 확인했어요.</label></li>
        </ul>
      </div>

      <div class="rp-tstep">
        <div class="rp-tstep-hd"><span class="rp-tstep-no">4</span><h4>수탁자(신탁회사) 동의서 분석</h4></div>
        <p>신탁회사(수탁자)가 발급한 <b>임대·처분 동의서</b>가 있다면 추가 첨부하거나 아래 항목을 대조하세요. 위탁자 개인 명의 확인서만으로는 효력이 인정되지 않을 수 있어요.</p>
        <div class="rp-trust-up">
          <label class="rp-trust-file sub">
            <input type="file" id="rpConsentFile" accept="application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png">
            <span>📄 수탁자 동의서 첨부 (선택)</span>
          </label>
          <span class="rp-trust-status" id="rpConsentFileMsg">${state.consentFileName ? `첨부됨: ${esc(state.consentFileName)} (기기 내 확인 대기)` : '법인인감 날인·유효기간·임대 조건 일치 여부 확인'}</span>
        </div>
      </div>

      <div class="rp-tstep">
        <div class="rp-tstep-hd"><span class="rp-tstep-no">5</span><h4>계약서와 신탁원부 비교 (부동산등기법 제81조 주요 등기사항)</h4></div>
        <p>부동산등기법 제81조에 따라 신탁원부에 기재되는 주요 등기사항 5가지와 계약서 기재 내용을 한 줄씩 비교하세요.</p>
        <p class="rp-tbl-hint">← 표를 좌우로 밀어 전체 항목을 확인하세요 →</p>
        <div class="rp-tbl-outer"><div class="rp-tbl-wrap">
          <table class="rp-tbl">
            <thead><tr><th>신탁원부 주요 항목</th><th>법령 근거</th><th>계약서 대조 체크포인트</th></tr></thead>
            <tbody>${art81Rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody>
          </table>
        </div></div>
      </div>
    </div>`;

    if (isTrust) {
      return `<section class="rp-trust-panel" id="trust-pro" aria-labelledby="rpTrustT">
        <div class="rp-trust-banner">
          <h3 id="rpTrustT" style="margin:0;font-size:18px;font-weight:900">신탁원부 전문 분석 (자동 연결)</h3>
          <span class="rp-trust-alert">신탁등기 확인됨 · 5단계 필수 점검</span>
        </div>
        <p style="margin:0 0 8px;font-size:13.5px;line-height:1.6;color:var(--text,#192D32)">등기부 갑구에 유효한 <b>신탁등기</b>가 확인되어 신탁원부 전문 분석 흐름으로 자동 연결했어요. 신탁등기 부동산은 수탁자(신탁회사) 동의 없이 계약하면 대항력과 보증금 반환이 크게 제한될 수 있어요.</p>
        ${body}
      </section>`;
    }

    return `<details class="rp-trust-panel standby" id="trust-pro">
      <summary style="cursor:pointer;font-weight:800;font-size:15px;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:8px">
        <span>신탁원부 전문 분석 5단계 보기 <small style="font-weight:600;color:var(--text-sub,#4A5E63)">(신탁등기 확인 시 자동 열림)</small></span>
        <span class="rp-chip st-right-off">${sum && sum.unsure ? '미확인' : '신탁 미확인'}</span>
      </summary>
      ${body}
    </details>`;
  }

  /* 결과 전체 렌더링 (8번 지정 추천 결과 6단 배열 엄수) */
  function renderAll() {
    const box = $('rpResult');
    if (!box || !state.reg || !state.sum || !state.rep) return;
    const reg = state.reg, sum = state.sum, rep = state.rep;
    const T = TYPES[state.type] || TYPES.apt_multi;
    const P = PURPS[state.purp] || PURPS.lease;
    const rAx = readAxis(reg, sum);
    const kAx = riskAxis(sum, rep);
    const price = numOf('rpPrice'), dep = numOf('rpDep');
    const F = sum.flags || {};
    const liveG = (reg.gap || []).filter(x => !x.cancelled);
    const liveE = (reg.eul || []).filter(x => !x.cancelled);
    const allRows = (reg.gap || []).map(x => Object.assign({ sec: '갑구' }, x))
      .concat((reg.eul || []).map(x => Object.assign({ sec: '을구' }, x)));
    const cancelledCnt = allRows.filter(x => x.cancelled).length;
    const restoredCnt = allRows.filter(x => (x.rec && x.restore) || /말소회복/.test(x.purpose || '')).length;
    const otherCnt = (sum.other || []).length;

    /* Block 1: 상단 상태 배지 */
    const b1 = `<section class="rp-status-banner ${kAx.boxCls}" aria-labelledby="rpResSt">
      <div class="rp-status-top">
        <span class="rp-chip ${rAx.cls}">${esc(rAx.label)}</span>
        ${rAx.warnNotSafe ? '<span class="rp-chip st-not-safe">판독 완료 ≠ 안전</span>' : ''}
        <span class="rp-chip ${kAx.cls}">${esc(kAx.label)}</span>
        <span class="rp-chip st-right-off">${esc(T.n)} · ${esc(P.n)}</span>
        ${state.sampleLabel ? `<span class="rp-chip st-right-unk">${esc(state.sampleLabel)}</span>` : ''}
      </div>
      <h2 class="rp-status-head" id="rpResSt">${esc(rep.head)}</h2>
      <p class="rp-status-sub">${esc(rep.sub)}${rAx.warnNotSafe ? ' · 문서 판독 완료는 글자를 끝까지 읽었다는 뜻이며, 거래가 안전하다는 판정이 아니에요.' : ''}</p>
      <div class="rp-status-foot">
        <span>${rep.asof ? esc(rep.asof) : '열람일 원본 확인 필요'} · 3축 분리 기준 적용</span>
        <button type="button" class="rp-print-btn" id="rpPrintBtn">요약 인쇄 · PDF 저장</button>
      </div>
    </section>`;

    /* Block 2: 집예보 참고 시세 (비율 추정 문구 미표시, 채권최고액 / 실제 대출 잔액: 미확인 통일) */
    const ratioNote = !sum.unsure && price > 0 && sum.senior > 0
      ? `채권최고액 합계는 입력 시세의 약 ${Math.round((sum.senior / price) * 100)}% 수준이에요(실제 대출 잔액 기준 아님).`
      : sum.unsure
        ? '등기부 일부를 읽지 못해 선순위 채권최고액 합계와 시세 대비 비율을 확정할 수 없어요.'
        : '위 입력칸에 참고 시세를 넣으면 채권최고액 대비 비율을 함께 보여 드려요.';
    const b2 = `<section class="rp-card" aria-labelledby="rpRefPriceT">
      <div class="rp-card-hd">
        <h3 id="rpRefPriceT">집예보 참고 시세</h3>
        <a href="${esc(BASE)}map/" style="font-size:13px;font-weight:800;color:var(--brand-strong,#096F55);text-decoration:none">지도·실거래 시세 확인 ›</a>
      </div>
      <div class="rp-price-grid">
        <div class="rp-kpi hi">
          <span class="k">집예보 참고 시세</span>
          <span class="v">${price > 0 ? esc(man(price)) : '시세 입력 전'}</span>
          <span class="s">${price > 0 ? '입력하신 참고 시세 기준 · 실제 시세는 국토부 실거래로 대조하세요' : '위 시세 칸에 금액을 넣거나 지도·시세에서 조회해 보세요'}</span>
        </div>
        <div class="rp-kpi">
          <span class="k">을구 채권최고액 합계</span>
          <span class="v">${sum.unsure ? '확인 불가 (원본 확인)' : sum.senior > 0 ? esc(man(sum.senior)) : '유효 근저당 없음'}</span>
          <span class="s">${esc(ratioNote)}</span>
        </div>
        <div class="rp-kpi">
          <span class="k">실제 대출 잔액</span>
          <span class="v" style="color:var(--warn,#B45309)">미확인</span>
          <span class="s">등기부에는 채권최고액만 기재돼요. 실제 남은 원금은 <b>금융기관 대출잔액증명서</b>로 확인하세요.</span>
        </div>
      </div>
      <div class="rp-loan-rule">
        <span><b>표기 원칙:</b> 채권최고액 그대로 표시</span>
        <span class="rp-unk-emph">실제 대출 잔액: 미확인</span>
        <span><b>확인 필요 서류:</b> 금융기관 대출잔액증명서</span>
      </div>
    </section>`;

    /* Block 3: 권리관계 요약 6칸 */
    const s6Cards = [
      {
        k: '① 소유자 (갑구)',
        st: sum.owner ? { l: '유효', c: 'st-right-live' } : { l: '미확인', c: 'st-right-unk' },
        lv: sum.co ? 'y' : sum.owner ? 'g' : 'n',
        v: sum.owner ? (sum.co ? `공동 소유 · ${sum.owner}` : sum.owner) : '읽지 못함',
        d: sum.ownerAt ? `${sum.ownerAt.replace(/-/g, '.')} 취득 · 계약 당사자 신분증 일치 확인` : '갑구 소유자·지분을 원본에서 확인하세요.'
      },
      {
        k: '② 근저당 · 선순위 (을구)',
        st: sum.unsure ? { l: '미확인', c: 'st-right-unk' } : (sum.liens.length ? { l: '유효', c: 'st-right-live' } : { l: '말소/없음', c: 'st-right-off' }),
        lv: sum.unsure ? 'n' : (sum.liens.length ? 'y' : 'g'),
        v: sum.unsure ? '합계 미확인' : (sum.liens.length ? `채권최고액 ${man(sum.senior)}` : '유효 근저당 없음'),
        d: sum.liens.length ? `유효 ${sum.liens.length}건 · 실제 대출 잔액: 미확인 (대출잔액증명서 필요)` : (sum.unsure ? '을구 누락·판독 불가로 없음으로 처리하지 않았어요.' : '유효한 근저당·전세권이 보이지 않아요.')
      },
      {
        k: '③ 압류 · 가압류 · 가처분',
        st: F.seize ? { l: '유효', c: 'st-risk-high' } : (sum.unsure ? { l: '미확인', c: 'st-right-unk' } : { l: '없음', c: 'st-right-off' }),
        lv: F.seize ? 'r' : (sum.unsure ? 'n' : 'g'),
        v: F.seize ? '위험 권리 있음' : (sum.unsure ? '확인 불가' : '유효 기록 없음'),
        d: F.seize ? '채무·세금·분쟁으로 묶인 기록이 있어요. 말소 완료 전 계약 주의.' : (sum.unsure ? '판독 불가 구간이 있어 원본 대조가 필요해요.' : '유효한 압류·가압류·가처분이 보이지 않아요.')
      },
      {
        k: '④ 신탁등기',
        st: F.trust ? { l: '유효', c: 'st-risk-high' } : (sum.unsure ? { l: '미확인', c: 'st-right-unk' } : { l: '없음', c: 'st-right-off' }),
        lv: F.trust ? 'r' : (sum.unsure ? 'n' : 'g'),
        v: F.trust ? '신탁등기 확인됨' : (sum.unsure ? '확인 불가' : '유효 신탁 없음'),
        d: F.trust ? '법적 소유자가 신탁회사예요. 신탁원부·수탁자 동의서가 필수예요.' : '신탁등기가 보이지 않아요(말소 이력은 상세 표 확인).',
        jump: F.trust ? { href: '#trust-pro', text: '신탁원부 5단계 분석 바로가기 ↓' } : null
      },
      {
        k: '⑤ 경매 · 가등기 · 임차권',
        st: (F.auction || F.prov || F.lease) ? { l: '유효', c: 'st-risk-high' } : (sum.unsure ? { l: '미확인', c: 'st-right-unk' } : { l: '없음', c: 'st-right-off' }),
        lv: (F.auction || F.prov || F.lease) ? 'r' : (sum.unsure ? 'n' : 'g'),
        v: [F.auction ? '경매개시' : '', F.prov ? '가등기' : '', F.lease ? '임차권등기' : ''].filter(Boolean).join(' · ') || (sum.unsure ? '확인 불가' : '유효 기록 없음'),
        d: (F.auction || F.prov || F.lease) ? '소유권·보증금 회수에 직접 영향이 큰 권리가 확인됐어요.' : '유효한 경매개시결정·가등기·임차권등기가 보이지 않아요.'
      },
      {
        k: '⑥ 말소 · 회복 · 기타 권리',
        st: restoredCnt > 0 ? { l: '회복', c: 'st-right-rest' } : (otherCnt > 0 ? { l: '유효', c: 'st-risk-warn' } : { l: '말소 ' + cancelledCnt, c: 'st-right-off' }),
        lv: (restoredCnt > 0 || otherCnt > 0) ? 'y' : 'g',
        v: `말소 ${cancelledCnt}건 · 회복 ${restoredCnt}건 · 기타 ${otherCnt}건`,
        d: restoredCnt > 0 ? '말소회복 기록이 있어요! 지워졌던 권리가 다시 살아났는지 반드시 대조하세요.' : (otherCnt > 0 ? '지상권·지역권 등 자동 풀이 제외 권리가 있어 전문가 확인이 필요해요.' : '말소된 과거 기록과 회복·기타 권리 건수예요.')
      }
    ];
    const b3 = `<section class="rp-card" aria-labelledby="rpSum6T">
      <div class="rp-card-hd">
        <h3 id="rpSum6T">권리관계 요약 (6항목)</h3>
        <span style="font-size:12.5px;color:var(--text-sub,#4A5E63)">개별 권리 상태: 유효 · 말소 · 회복 · 미확인</span>
      </div>
      <div class="rp-sum6">${s6Cards.map(c => `<article class="rp-s6 lv-${c.lv}">
        <div class="rp-s6-top"><span class="rp-s6-k">${esc(c.k)}</span><span class="rp-chip ${c.st.c}">${esc(c.st.l)}</span></div>
        <p class="rp-s6-v">${esc(c.v)}</p>
        <p class="rp-s6-d">${esc(c.d)}</p>
        ${c.jump ? `<a class="rp-s6-jump" href="${esc(c.jump.href)}">${esc(c.jump.text)}</a>` : ''}
      </article>`).join('')}</div>
    </section>`;

    /* Block 4: 집예보 비서의 종합 분석 (보라색 마스코트 유지) */
    const bullets = [];
    if (sum.unsure) {
      bullets.push({ cls: 'is-r', html: `<b>판독 불가 구간 확인:</b> ${esc((sum.q.miss || []).map(z => z.t).join(' · '))}. 다 읽지 못한 등기부는 안전 판정이나 0원으로 처리하지 않았어요. 인터넷등기소 전체 쪽 PDF 원본을 다시 확인하세요.` });
    } else {
      bullets.push({ cls: '', html: `<b>문서 판독 완료(≠ 안전):</b> 표제부·갑구(${(reg.gap || []).length}줄)·을구(${(reg.eul || []).length}줄)를 확인했어요. 거래 안전 여부는 아래 권리 위험과 추가 서류를 함께 보고 판단하세요.` });
    }
    if (F.trust) bullets.push({ cls: 'is-r', html: `<b>신탁등기 자동 연결:</b> 법적 소유자가 신탁회사예요. 아래 <b>신탁원부 전문 분석 5단계</b>에서 신탁원부·우선수익권·수탁자 동의서를 반드시 확인하세요.` });
    if (F.seize || F.auction || F.lease || F.prov) {
      const hit = [F.seize && '압류·가압류·가처분', F.auction && '경매개시결정', F.lease && '임차권등기', F.prov && '가등기'].filter(Boolean).join(', ');
      bullets.push({ cls: 'is-r', html: `<b>고위험 권리 발견(${esc(hit)}):</b> 계약 전 말소 가능 여부와 권리 순위를 법률 전문가·공인중개사와 반드시 확인하세요.` });
    }
    if (sum.liens.length > 0 && !sum.unsure) {
      bullets.push({ cls: 'is-y', html: `<b>채권최고액 ${esc(man(sum.senior))} (${sum.liens.length}건):</b> 등기부에는 채권최고액만 적혀 있어 <b>실제 대출 잔액은 미확인</b>이에요. 금융기관 <b>대출잔액증명서</b>를 받아 잔금 상환·말소 특약을 점검하세요.` });
    }
    if (restoredCnt > 0) {
      bullets.push({ cls: 'is-y', html: `<b>말소회복 기록 ${restoredCnt}건:</b> 한 번 지워졌던 권리가 회복된 기록이 있어요. 현재 유효한 권리로 살아 있는지 원본 순위번호를 꼭 대조하세요.` });
    }
    if (RI && typeof RI.insights === 'function') {
      RI.insights(reg).slice(0, 2).forEach(ins => {
        if (ins.k === 'trust' && F.trust) return;
        bullets.push({ cls: ins.lv === 'r' ? 'is-r' : '', html: `<b>${esc(ins.t)}:</b> ${esc(ins.s)}` });
      });
    }
    const b4 = `<section class="rp-ai-box" aria-labelledby="rpAiT">
      <div class="rp-ai-hd">
        ${botAvatarHtml()}
        <div class="rp-ai-title">
          <h3 id="rpAiT">집예보 비서의 종합 분석</h3>
          <small>${esc(T.n)} · ${esc(P.n)} 관점 핵심 정리 (기기 내 파싱 결과 기반 · 참고 안내)</small>
        </div>
      </div>
      <ul class="rp-ai-list">${bullets.map(b => `<li class="${b.cls}">${b.html}</li>`).join('')}</ul>
      <div class="rp-ai-acts">
        <a class="rp-ai-cta" href="${esc(BASE)}solve/?chat=1&q=${encodeURIComponent(T.n + ' ' + P.n + ' 등기부 권리관계 체크리스트 알려줘')}" data-track="rp_to_asst">집예보 비서에게 이어서 질문하기 ›</a>
        ${F.trust ? '<a class="rp-ai-cta sub" href="#trust-pro">신탁원부 5단계 점검 보기 ↓</a>' : ''}
      </div>
    </section>`;

    /* 신탁원부 5단계 자동 연결 패널 (신탁 확인 시 종합 분석 직후 노출) */
    const bTrust = trustPanelHtml(reg, sum);

    /* Block 5: 추가 확인할 서류 4종 */
    const docs4 = [
      {
        n: '1. 금융기관 대출잔액증명서',
        must: sum.liens.length > 0 || sum.unsure,
        tag: sum.liens.length > 0 ? '필수 확인' : '근저당 시 필수',
        d: '등기부에는 채권최고액만 표시돼 실제 대출 잔액은 미확인 상태예요. 채무자(임대인·매도인)가 금융기관에서 발급받은 잔액증명서로 실제 원금을 확인하세요.',
        src: '발급처: 해당 대출 금융기관 (발급일 최신 기준)'
      },
      {
        n: '2. 신탁원부 · 수탁자 동의서',
        must: !!F.trust,
        tag: F.trust ? '신탁 필수' : '신탁 시 필수',
        d: '신탁등기가 있다면 신탁원부(부동산등기법 제81조 기재사항)와 수탁자(신탁회사)·우선수익자 동의서, 지정 입금 계좌를 반드시 확인하세요.',
        src: '발급처: 인터넷등기소 · 등기소 / 해당 신탁회사'
      },
      {
        n: '3. 건축물대장 · 전입세대확인서',
        must: state.purp === 'lease' || state.type === 'house_multi',
        tag: '용도·선순위 확인',
        d: '위반건축물 여부, 실제 용도(주택·근린생활시설·업무시설), 단독·다가구 선순위 임차인 현황(확정일자 부여현황 포함)을 대조하세요.',
        src: '발급처: 정부24 · 세움터 · 주민센터'
      },
      {
        n: '4. 국세 · 지방세 납세증명서 (미납국세 열람)',
        must: state.purp === 'lease',
        tag: '조세채권 확인',
        d: '당해세·국세·지방세 체납은 보증금보다 우선 배당될 수 있어요. 계약 전 임대인 납세증명서 제시 또는 미납국세 열람 제도를 활용하세요.',
        src: '발급처: 홈택스 · 위택스 · 세무서'
      }
    ];
    const b5 = `<section class="rp-card" aria-labelledby="rpDocsT">
      <div class="rp-card-hd">
        <h3 id="rpDocsT">추가 확인할 서류 (4종)</h3>
        <span style="font-size:12.5px;color:var(--text-sub,#4A5E63)">등기부만으로는 확인되지 않는 핵심 서류</span>
      </div>
      <div class="rp-docs4">${docs4.map(d => `<article class="rp-doc${d.must ? ' must' : ''}">
        <div>
          <div class="rp-doc-hd"><b>${esc(d.n)}</b><span class="rp-chip ${d.must ? 'st-read-ok' : 'st-right-off'}">${esc(d.tag)}</span></div>
          <p style="margin-top:6px">${esc(d.d)}</p>
        </div>
        <small>${esc(d.src)}</small>
      </article>`).join('')}</div>
    </section>`;

    /* Block 6: 상세 권리관계 표 & 결합 데이터 */
    const filteredRows = state.tblTab === 'gap' ? allRows.filter(r => r.sec === '갑구')
      : state.tblTab === 'eul' ? allRows.filter(r => r.sec === '을구')
      : state.tblTab === 'live' ? allRows.filter(r => !r.cancelled)
      : allRows;
    const tblBody = filteredRows.length ? filteredRows.map(x => {
      const st = rightStatusOf(x, sum);
      const amt = G.wonOf(x.amount);
      return `<tr class="${x.cancelled ? 'is-off' : ''}">
        <td><b>${esc(x.sec)}</b></td>
        <td>${esc(x.no || '-')}</td>
        <td class="rp-purp"><b>${esc(x.purpose || '-')}</b></td>
        <td><span class="rp-chip ${st.cls}">${esc(st.label)}</span></td>
        <td style="white-space:nowrap">${esc(x.at ? x.at.replace(/-/g, '.') : '-')}</td>
        <td>${cleanRowNote(x)}</td>
        <td class="num">${amt > 0 ? esc(man(amt)) : (!x.rec && !x.cancelled && !/회복|말소/.test(x.purpose || '') && G.typeOf(x.purpose) === 'mortgage' ? '<span style="color:var(--down,#1D4ED8)">미확인</span>' : '-')}</td>
      </tr>`;
    }).join('') : `<tr><td colspan="7" style="text-align:center;color:var(--text-sub,#4A5E63);padding:16px">${sum.unsure ? '읽지 못한 구간이 있어요. 원본 등기부에서 직접 확인해 주세요.' : '해당 조건의 등기 기록이 없어요.'}</td></tr>`;

    const clauses = (G.clauses ? G.clauses(sum) : []);
    const b6 = `<section class="rp-card" aria-labelledby="rpTblT">
      <div class="rp-card-hd">
        <h3 id="rpTblT">상세 권리관계 표 &amp; 결합 데이터</h3>
        <span style="font-size:12.5px;color:var(--text-sub,#4A5E63)">총 ${allRows.length}줄 (유효 ${liveG.length + liveE.length} · 말소 ${cancelledCnt})</span>
      </div>
      <div class="rp-tbl-tabs" id="rpTblTabs" role="tablist" aria-label="상세 권리 필터">
        <button type="button" class="rp-ttab${state.tblTab === 'all' ? ' on' : ''}" data-ttab="all">전체 (${allRows.length})</button>
        <button type="button" class="rp-ttab${state.tblTab === 'live' ? ' on' : ''}" data-ttab="live">유효만 (${liveG.length + liveE.length})</button>
        <button type="button" class="rp-ttab${state.tblTab === 'gap' ? ' on' : ''}" data-ttab="gap">갑구 (${(reg.gap || []).length})</button>
        <button type="button" class="rp-ttab${state.tblTab === 'eul' ? ' on' : ''}" data-ttab="eul">을구 (${(reg.eul || []).length})</button>
      </div>
      <p class="rp-tbl-hint">← 표를 좌우로 밀어 채권최고액·접수일까지 확인하세요 →</p>
      <div class="rp-tbl-outer"><div class="rp-tbl-wrap">
        <table class="rp-tbl">
          <thead><tr><th>구분</th><th>순위</th><th>등기목적</th><th>권리 상태</th><th>접수일</th><th>권리자 · 핵심 내용</th><th class="num">기재 금액</th></tr></thead>
          <tbody>${tblBody}</tbody>
        </table>
      </div></div>

      <div class="rp-comb3" aria-label="결합 데이터 바로가기">
        <article class="rp-comb">
          <div>
            <h4>시세 · 실거래가</h4>
            <p>${price > 0 ? `입력 참고 시세 ${esc(man(price))} 기준으로 대조 중이에요. ` : ''}국토교통부 실거래가 공개시스템 기반 단지·지역 시세와 비교해 보세요.</p>
          </div>
          <a href="${esc(BASE)}map/" data-track="rp_comb_map">지도 · 실거래 시세 보기 ›</a>
        </article>
        <article class="rp-comb">
          <div>
            <h4>경매 통계</h4>
            <p>채권최고액(${sum.unsure ? '원본 확인' : esc(man(sum.senior))}) 대비 매각가율 시뮬레이션과 경매 안전 한도를 점검해요.</p>
          </div>
          <a href="${esc(BASE)}jeonse/safety/" data-track="rp_comb_auction">경매 · 보증금 안전 계산 ›</a>
        </article>
        <article class="rp-comb">
          <div>
            <h4>건축물대장</h4>
            <p>정부 토지·건축 공식 열람(토지이음·일사편리)과 건축물 용도·위반건축물 여부를 교차 확인하세요.</p>
          </div>
          <a href="${esc(BASE)}land/" data-track="rp_comb_bld">건축물 · 토지 정보 조회 ›</a>
        </article>
      </div>

      ${clauses.length ? `<details class="rp-how" style="margin:14px 0 0">
        <summary>계약서에 검토할 만한 특약 문구 예시 (${clauses.length}건)</summary>
        <div class="rp-how-body">
          <ol class="rp-clauses">${clauses.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
          <p class="rp-how-src">일반 참고 예시예요. 실제 계약서 문구는 공인중개사·법률 전문가와 함께 조정하세요.</p>
        </div>
      </details>` : ''}
    </section>`;

    box.innerHTML = b1 + b2 + b3 + b4 + bTrust + b5 + b6;
    if (BOT && typeof BOT.mount === 'function') {
      const av = box.querySelector('[data-rp-bot]');
      if (av) { try { BOT.mount(av); } catch (e) {} }
    }

    /* 결과 내부 이벤트 연결 */
    const tabs = $('rpTblTabs');
    if (tabs) {
      tabs.addEventListener('click', e => {
        const b = e.target.closest('[data-ttab]'); if (!b) return;
        state.tblTab = b.dataset.ttab;
        renderAll();
      });
    }
    const tf = $('rpTrustFile');
    if (tf) tf.addEventListener('change', () => {
      const f = tf.files && tf.files[0]; if (!f) return;
      state.trustFileName = f.name;
      const m = $('rpTrustFileMsg');
      if (m) m.textContent = `첨부됨: ${f.name} — 기기 안에서만 유지되며 서버로 전송하지 않아요(신탁원부 항목을 아래 2~5단계와 대조해 주세요).`;
    });
    const cf = $('rpConsentFile');
    if (cf) cf.addEventListener('change', () => {
      const f = cf.files && cf.files[0]; if (!f) return;
      state.consentFileName = f.name;
      const m = $('rpConsentFileMsg');
      if (m) m.textContent = `첨부됨: ${f.name} — 법인인감 날인·유효기간·입금 계좌 일치 여부를 원본과 대조해 주세요.`;
    });
    const pb = $('rpPrintBtn');
    if (pb) pb.addEventListener('click', () => {
      const PB = root.JDJ_PRINTBRAND;
      if (PB && typeof PB.page === 'function') {
        const w = root.open('', '_blank');
        if (!w) return;
        w.document.write(PB.page(box.innerHTML, {
          title: '집예보 등기부 전문 분석 요약',
          doc: '등기부 전문 분석 · 계약 전 점검 요약',
          source: '사용자가 올린 등기사항증명서(기기 내 판독 · 참고용)',
          note: '채권최고액과 실제 대출 잔액은 다르며(실제 대출 잔액: 미확인), 금융기관 대출잔액증명서와 등기부 원본을 반드시 확인하세요.'
        }));
        w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) {} }, 250);
      } else {
        root.print();
      }
    });
  }

  /* 6. 보증보험 · 법령 구분 UI 렌더링 */
  function renderLawSection() {
    const body = $('rpLawBody');
    if (!body) return;
    const price = numOf('rpPrice'), dep = numOf('rpDep');
    const debt = state.sum && !state.sum.unsure ? state.sum.senior : 0;
    const regVal = ($('rpRegion') && $('rpRegion').value) || 'seoul';
    const metro = regVal === 'seoul' || regVal === 'over';

    if (state.law === 'house') {
      let cardsHtml = '';
      if (RI && typeof RI.guarantees === 'function') {
        const res = RI.guarantees({ dep, price, debt, metro, type: state.type === 'apt_multi' ? 'apt' : 'villa', viol: '' }, { ok: null });
        cardsHtml = `<div class="rp-ins-grid">${res.list.map(x => {
          const stText = x.lv === 'r' ? '사전 조건 미달 가능' : '기관 심사 확인 필요';
          const stCls = x.lv === 'r' ? 'st-risk-high' : 'st-risk-check';
          return `<article class="rp-ins-card">
            <h4><span>${esc(x.n)}</span><span class="rp-chip ${stCls}">${stText}</span></h4>
            <ul>${x.checks.map(c => `<li class="${c.ok === true ? 'ok' : c.ok === false ? 'no' : ''}">${c.ok === true ? '✓' : c.ok === false ? '✕' : '•'} ${esc(c.t)}</li>`).join('')}</ul>
          </article>`;
        }).join('')}</div>`;
      }
      body.innerHTML = `${cardsHtml}
        <div class="rp-law-points">
          <div class="rp-lpt"><b>주택임대차보호법 대항력 · 우선변제권</b><p>주택 인도(실제 거주) + 전입신고 다음 날 0시부터 대항력이 생기고, 확정일자를 갖추면 우선변제권이 생겨요. 잔금일 당일 바로 전입·확정일자를 챙기세요.</p></div>
          <div class="rp-lpt"><b>최우선변제 기준 시점 주의</b><p>소액임차인 최우선변제 한도는 계약일이 아니라 <b>등기부상 가장 먼저 설정된 유효 담보물권(근저당 등)의 설정일</b> 기준 법령을 따라요.</p></div>
        </div>`;
      return;
    }

    if (state.law === 'shop') {
      body.innerHTML = `<div class="rp-law-points">
        <div class="rp-lpt"><b>상가건물 임대차보호법 · 환산보증금 기준</b><p>보증금 + (월세 × 100)으로 계산한 환산보증금이 지역별 기준 이하인지 먼저 확인하세요. 기준 초과 상가도 대항력·10년 갱신요구권·권리금 보호 등 일부 조항은 적용돼요.</p></div>
        <div class="rp-lpt"><b>사업자등록 + 확정일자 (세무서)</b><p>상가는 전입신고가 아니라 <b>건물 인도 + 관할 세무서 사업자등록 신청 + 확정일자</b>로 대항력과 우선변제권이 생겨요.</p></div>
        <div class="rp-lpt"><b>전세보증보험 적용 제외 주의</b><p>HUG·HF·SGI 주택 전세보증금반환보증은 주거용 주택 대상이에요. 상가·근린생활시설은 주택 보증보험 대상이 아니므로 선순위 채권최고액·신탁 여부를 더 엄격히 봐야 해요.</p></div>
        <div class="rp-lpt"><b>토지 · 건물 등기부 및 용도 대조</b><p>통건물·상가는 토지등기부와 건물등기부 권리가 다를 수 있고, 업종별 건축물대장 용도·위반건축물 여부에 따라 인허가가 제한될 수 있어요.</p></div>
      </div>`;
      return;
    }

    body.innerHTML = `<div class="rp-law-points">
      <div class="rp-lpt"><b>매매 · 잔금 전 말소 조건 및 대출잔액증명서</b><p>매도인이 잔금으로 근저당을 상환하는 조건이라면, 등기부 채권최고액이 아닌 <b>금융기관 대출잔액증명서</b>로 실제 상환액을 확인하고 법무사 동시 이행(말소 접수)으로 진행하세요.</p></div>
      <div class="rp-lpt"><b>경매 · 말소기준권리와 인수 권리</b><p>근저당·압류·가압류·담보가등기·경매개시결정 중 가장 빠른 말소기준권리보다 앞선 전세권·지상권·가처분·대항력 있는 임차인은 낙찰자가 인수할 수 있어요.</p></div>
      <div class="rp-lpt"><b>공유 지분 · 신탁 · 가등기 확인</b><p>공유 부동산은 공유자 전원의 처분 동의가 필요하며, 신탁등기 부동산은 신탁원부·수탁자(신탁회사) 동의 없이는 소유권 이전이나 임대가 무효가 될 수 있어요.</p></div>
      <div class="rp-lpt"><b>등기부 외 권리(유치권·법정지상권)</b><p>등기부에 나타나지 않는 유치권·법정지상권·분묘기지권·미납 관리비는 현장 확인과 법원 매각물건명세서·건축물대장으로 별도 확인해야 해요.</p></div>
    </div>`;
  }

  /* 파일 업로드 & 기기 내 판독 (기존 JDJ_REGUP / JDJ_GUARD 파서 그대로 호출 — 수정 없음) */
  let busy = false;
  function loadDoc() {
    if (root.JDJ_DOCREAD) return Promise.resolve(root.JDJ_DOCREAD);
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = BASE + 'assets/doc-read.js?v=2';
      s.onload = () => root.JDJ_DOCREAD ? ok(root.JDJ_DOCREAD) : no(Object.assign(new Error('ocrlib'), { code: 'ocrlib' }));
      s.onerror = () => no(Object.assign(new Error('ocrlib'), { code: 'ocrlib' }));
      document.head.appendChild(s);
    });
  }
  async function ocrPages(D, pages) {
    const out = [], weak = [];
    try {
      for (let i = 0; i < pages.length; i++) {
        const label = `${i + 1}/${pages.length}쪽`;
        setMsg(`${label} 그림을 준비하는 중이에요…`);
        const c = await pages[i]();
        try {
          const r = await D.ocr(c, BASE, (v, st) => setMsg(st === 'load' ? '처음 한 번만 글자 읽기 도구를 준비해요(약 5MB)…' : `${label} 글자 읽는 중 ${Math.round((v || 0) * 100)}%`));
          const t = D.mask(r.text || '');
          out.push(t);
          if (!D.hasText(t) || r.conf < 55) weak.push(i + 1);
        } finally { c.width = c.height = 0; }
      }
    } finally { try { await D.ocrStop(); } catch (e) {} }
    return { text: out.join('\n').replace(/[【[(〈]\s*([갑을])\s*구\s*[】\])〉]/g, '【 $1 구 】'), weak };
  }

  function applyParsed(reg, sampleLabel) {
    const sum = G.summary ? G.summary(reg) : G.parseReg(reg);
    const dep0 = numOf('rpDep');
    const rep = G.regReport(sum, { dep: dep0 });
    state.reg = reg;
    state.sum = sum;
    state.rep = rep;
    state.tblTab = 'all';
    state.sampleLabel = sampleLabel || '';
    state.trustFileName = '';
    state.consentFileName = '';
    $('rpOcrReview').hidden = true;
    $('rpOcrReview').innerHTML = '';
    if (sum.unsure) {
      setMsg(`판독 불가 — 원본 확인 필요. 읽지 못한 곳: ${(sum.q.miss || []).map(z => z.t).join(' · ')}.`, 'err');
    } else {
      setMsg(`문서 판독 완료(판독 완료 ≠ 안전). 유효 근저당·전세권 등 ${sum.liens.length}건을 정리했어요. 원본과 꼭 대조하세요.`, 'ok');
    }
    renderAll();
    renderLawSection();
    const resEl = $('rpResult');
    if (resEl) resEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleFiles(files) {
    if (busy || !RU) return;
    busy = true;
    $('rpOcrReview').hidden = true;
    const ERR = RU.ERR || {};
    const bad = c => setMsg(ERR[c] || ERR.broken || '파일을 읽지 못했어요.', 'err');
    try {
      if (files.length > 12) return bad('many');
      if (files.some(f => !(f.size > 0))) return bad('empty');
      if (files.some(f => f.size > 15 * 1048576) || files.reduce((v, f) => v + f.size, 0) > 60 * 1048576) return bad('big');
      setMsg('기기 안에서 등기부를 읽는 중이에요…');
      const kinds = [];
      for (const f of files) kinds.push(await RU.sniff(f));
      if (kinds.some(k => !k)) return bad(files.length === 1 ? 'notpdf' : 'type');
      if (kinds.indexOf('pdf') >= 0 && files.length !== 1) return bad('mix');
      let text = '', ocr = null;
      if (kinds[0] === 'pdf') {
        const buf = new Uint8Array(await files[0].arrayBuffer());
        text = await RU.pdfText(buf.slice(), BASE);
        if (text.replace(/\s/g, '').length < 30) {
          const D = await loadDoc();
          const doc = await D.pdfOpen(buf, BASE);
          try {
            const n = Math.min(doc.numPages, 12), pages = [];
            for (let p = 1; p <= n; p++) pages.push(() => D.pdfRender(doc, p, D.LIM.side));
            ocr = await ocrPages(D, pages);
          } finally { try { doc.destroy(); } catch (e) {} }
          text = ocr.text;
        }
      } else {
        const D = await loadDoc();
        const order = files.map((f, i) => ({ f, k: kinds[i], s: String(f.name || '').replace(/\.[^.]*$/, '') }))
          .sort((a, b) => a.s.localeCompare(b.s, 'ko', { numeric: true }));
        const pages = order.map(o => async () => D.imageCanvas(o.f, D.LIM.side));
        ocr = await ocrPages(D, pages);
        text = ocr.text;
      }
      const reg = G.parseText(text, ocr ? { weak: ocr.weak } : null);
      if (!ocr) {
        if (!reg.ok) return bad('notreg');
        return applyParsed(reg, '');
      }
      if ((ocr.text.match(/등기사항(?:전부|일부)증명서/g) || []).length > 1) return bad('multi');
      if (!reg.ok) return bad(ocr.weak.length ? 'weak' : 'notreg');
      const row = (k, x) => [k, (x.no || '') + '번', x.purpose || '', x.at || '', x.amount ? x.amount + '원' : '', x.cancelled ? '(말소)' : ''].filter(Boolean).join(' ');
      const lines = (reg.gap || []).map(x => row('갑구', x)).concat((reg.eul || []).map(x => row('을구', x)));
      const rv = $('rpOcrReview');
      rv.hidden = false;
      rv.innerHTML = `<div class="rp-ocr-box">
        <b>사진에서 읽은 등기 내역 (${lines.length}줄) — 원본과 대조 후 반영해 주세요</b>
        ${ocr.weak.length ? `<p class="rp-msg err">${esc(ocr.weak.join(', '))}쪽은 글자가 흐려요. 금액·날짜를 원본과 꼭 맞춰 보세요.</p>` : ''}
        <pre class="rp-ocr-pre"></pre>
        <button type="button" class="rp-pick-btn" id="rpOcrApply">원본과 대조했어요 — 분석 결과 보기</button>
      </div>`;
      rv.querySelector('.rp-ocr-pre').textContent = lines.join('\n') || '읽은 권리 줄이 없어요.';
      setMsg('사진 인식 결과는 오차가 있을 수 있어요. 아래 줄을 원본과 맞춰 본 뒤 버튼을 눌러 주세요.', 'ok');
      $('rpOcrApply').addEventListener('click', () => applyParsed(reg, ''), { once: true });
    } catch (e) {
      bad(e && e.code);
    } finally {
      busy = false;
    }
  }

  const fileIn = $('rpFile'), drop = $('rpDrop');
  if (fileIn) fileIn.addEventListener('change', () => {
    const fs = Array.from(fileIn.files || []);
    fileIn.value = '';
    if (fs.length) handleFiles(fs);
  });
  if (drop) {
    const isFile = e => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
    drop.addEventListener('dragover', e => { if (!isFile(e)) return; e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('drag'); });
    drop.addEventListener('drop', e => { drop.classList.remove('drag'); if (!isFile(e)) return; e.preventDefault(); handleFiles(Array.from(e.dataTransfer.files || [])); });
  }

  /* 가상 예시 버튼 연결 */
  document.querySelectorAll('[data-sample]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sample, S = SAMPLES[key];
      if (!S) return;
      if ($('rpPrice') && !$('rpPrice').value) $('rpPrice').value = S.price.toLocaleString('ko-KR');
      if ($('rpDep') && !$('rpDep').value) $('rpDep').value = S.dep.toLocaleString('ko-KR');
      const reg = G.parseText(S.text);
      if (reg && reg.ok) applyParsed(reg, S.label);
    });
  });

  /* URL 쿼리(?sample=normal_lien|trust_risk|unreadable) 지원 — 화면 검증·공유 편의 */
  syncScopeUI();
  try {
    const q = new URLSearchParams(location.search);
    const sp = q.get('sample');
    if (sp && SAMPLES[sp]) {
      const S = SAMPLES[sp];
      if ($('rpPrice')) $('rpPrice').value = S.price.toLocaleString('ko-KR');
      if ($('rpDep')) $('rpDep').value = S.dep.toLocaleString('ko-KR');
      const reg = G.parseText(S.text);
      if (reg && reg.ok) applyParsed(reg, S.label);
    }
  } catch (e) {}
  if (root.jdjStat) root.jdjStat('feature_use', { feature: 'registry_pro' });
})(typeof window !== 'undefined' ? window : this);
