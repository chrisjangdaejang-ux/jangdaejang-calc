/* 내 비서 도구 — 상가·건물·토지·오피스텔 담보대출 '일반 범위' 어림(12/26 메인 결정: 일반 AI 처럼 범위를 알려 주되 단정하지 않음)
   공개 출처로 확인한 규정 값만 씀(확인 2026-12-26):
     ① 비주택담보대출 LTV 상한 70% — 전 금융권(2021.5.17 시행, 감독규정) · 토지거래허가구역 신규는 40%(금융위원회 2025.10.15 「주택시장 안정화 대책」 관련 긴급 가계부채 점검회의)
     ② 부동산임대업 이자상환비율(RTI) — 비주택 1.5배 이상(주택 1.25배)이 원칙(금융위원회 2018.6.4 개인사업자대출 여신심사 가이드라인)
   은행은 이 상한 안에서 감정가(또는 매매가 중 낮은 값)를 기준으로 정하고, 임차보증금(소액임차보증금) 공제·업종·공실·신용·소득·지역으로 줄어드는 경우가 많음.
   정확한 한도는 은행 심사로 정해진다고 늘 밝힘 — '대출 가능 금액'으로 단정하지 않음. 금리는 사용자가 말하지 않으면 예시 금리(가정)라고 밝힘.
   브라우저 window.JDJ_XCLOAN · node require(시험: node tools/comm-loan-test.js) */
(function (root) {
  'use strict';
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), r = m % 1e4; return !m ? '0원' : (e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const r100 = m => Math.round(m / 100) * 100;
  const CHECKED = '2026-12-26';
  const SRC = [
    { t: '금융위원회 「주택시장 안정화 대책」 관련 긴급 가계부채 점검회의(2025.10.15) — 비주택담보대출 LTV 기존 70%, 토지거래허가구역 40%', url: 'https://www.fsc.go.kr/po010101/85432' },
    { t: '금융위원회 개인사업자대출 여신심사 가이드라인(2018.6.4) — 부동산임대업 이자상환비율(RTI) 비주택 1.5배', url: 'https://www.fsc.go.kr/po010102/73190' }
  ];
  const KIND_T = { comm: '상가', building: '건물', land: '토지', offi: '오피스텔', factory: '공장' };   // 공장(8회차 s072-1 — kind factory 가 인자 실패(why args)로 빠지고 건물로 다시 부르던 것)

  function commLoan(a) {
    if (!(a.price > 0)) return { ok: false, why: 'need', need: ['price'], ask: { key: 'price', t: '사려는 상가(건물·토지)의 매매가는 얼마인가요?', why: '이걸 여쭤보는 이유: 담보대출은 감정가(또는 매매가 중 낮은 값)를 기준으로 정해져요' } };
    const kind = KIND_T[a.kind] ? a.kind : 'comm', base = +a.appraisal > 0 ? Math.min(+a.appraisal, +a.price) : +a.price;
    const tz = a.tz === 'y', cap = tz ? 0.4 : 0.7;
    const capAmt = r100(base * cap);
    const rate = +a.rate > 0 ? +a.rate : 5, rateSaid = +a.rate > 0;
    const rti = +a.rent_month > 0 ? r100((+a.rent_month * 12) / (1.5 * rate / 100)) : null;
    const lines = [`규정 상한: 비주택담보대출 LTV ${Math.round(cap * 100)}%${tz ? '(토지거래허가구역 신규)' : ''} — ${won(base)} × ${Math.round(cap * 100)}% = 최대 ${won(capAmt)}`];
    if (rti != null) lines.push(`임대업 대출이면 RTI 1.5배 기준: 연 임대료 ${won(+a.rent_month * 12)} ÷ (1.5 × 금리 ${rate}%${rateSaid ? '' : '(예시 가정)'}) ≈ ${won(rti)}까지 — 둘 중 작은 쪽 안에서 정해지는 경우가 많아요`);
    const top = rti != null ? Math.min(capAmt, rti) : capAmt;
    const head = `${KIND_T[kind]} ${won(+a.price)} 담보대출은 은행들이 보통 감정가(또는 매매가 중 낮은 값)의 ${Math.round(cap * 100)}% 상한 안에서 정해요 — 이 예시로는 많아야 ${won(top)} 안쪽(정확한 한도는 은행 심사로 정해져요)`;
    return { ok: true,
      value: { kind, price: +a.price, base, cap_pct: Math.round(cap * 100), cap_amt: capAmt, rti_amt: rti, upper: top, rate, rate_assumed: !rateSaid, head, not_limit: '대출 가능 금액이 아니라 규정 상한으로 본 일반 범위', rate_up: `금리가 1%p 오르면 이 상한(${won(top)})만큼 빌렸을 때 한 달 이자가 약 ${(Math.round(top * 0.01 / 12 * 10) / 10).toLocaleString('ko-KR')}만 원 늘어요(이자만 내는 경우의 예)`, checked: CHECKED,
        calcView: { title: `${KIND_T[kind]} 담보대출 일반 범위(규정 상한 기준 어림)`, inputs: [{ label: '매매가', value: won(+a.price) }].concat(+a.appraisal > 0 ? [{ label: '감정가', value: won(+a.appraisal) }] : []).concat(+a.rent_month > 0 ? [{ label: '월 임대료', value: won(+a.rent_month) }] : []),
          result: { label: '많아야(규정 상한 기준)', value: won(top), note: '정확한 한도는 은행 심사로 정해져요' },
          rows: [{ label: `LTV 상한 ${Math.round(cap * 100)}%${tz ? '(토지거래허가구역)' : ''}`, value: won(capAmt) }].concat(rti != null ? [{ label: `RTI 1.5배 기준(금리 ${rate}%${rateSaid ? '' : ' 가정'})`, value: won(rti) }] : []) } },
      basis: lines,
      assume: ['줄어드는 요인: 임차인이 있으면 임차보증금(소액임차보증금)만큼 빼고, 업종·공실 위험, 신용·소득(임대업이면 RTI 1.5배), 지역(토지거래허가구역은 상한 40%)에 따라 은행이 더 낮게 정하는 경우가 많아요',
        rateSaid ? '' : `금리는 말씀하지 않아 연 ${rate}%로 예를 들었어요(가정)`, '정확한 한도는 은행 감정·심사로 정해져요 — 여러 은행 상담을 비교하세요'].filter(Boolean),
      asOf: `규정 확인 ${CHECKED} · 공개 출처(금융위원회)`, src: SRC };
  }

  const DEFS = {
    comm_loan: { t: '상가·건물·토지·오피스텔·공장 담보대출 일반 범위 어림(규정 상한 LTV 70%·RTI 1.5배)',
      d: "'상가 5억이면 대출 얼마나 돼?'처럼 주택이 아닌 부동산 대출을 물으면 이 도구(주택 loan_limit 아님). price 매매가(만 원) 필수, appraisal 감정가(말했을 때만), rent_month 월 임대료(임대업이면), rate 금리(말했을 때만), tz y=토지거래허가구역. 답은 '은행들이 보통 … 상한 안에서 정해요'처럼 일반 범위로 — '대출 가능 금액'이라 단정하지 말고, 줄어드는 요인과 '정확한 한도는 은행 심사' 안내, 출처·확인 날짜를 밝히세요.",
      args: { price: { type: 'money', req: 1 }, appraisal: { type: 'money' }, rent_month: { type: 'money' }, rate: { type: 'int', min: 1, max: 20, dec: 1 }, kind: { type: 'enum', opts: ['comm', 'building', 'land', 'offi', 'factory'] }, tz: { type: 'enum', opts: ['y', 'n'] } },
      run: commLoan }
  };
  const API = { DEFS, commLoan, SRC, CHECKED };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XCLOAN = API;
})(typeof window !== 'undefined' ? window : globalThis);
