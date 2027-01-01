/* 내 비서 도구 층 — 지금 집 팔 때 정산(양도세·중개보수·갚을 대출 → 손에 남는 돈) · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   같은 함수: 갈아타기 계산기(switch/index.html render)가 부르는 JDJ_SWITCH.sell({ sale, acq, exp, acqDate, saleDate, residMonths, houses, acqAdj, saleAdj, oldLoan }) 그대로.
   transfer_tax 와 다른 점(화면끼리 다름 — 대표 결정 필요로 보고): 갈아타기 화면은 필요경비를 비우면 '산 때 취득세 + 중개보수'를 추정해 빼고(expEstimate),
   세금 계산 화면(tax/)·transfer_tax 는 0 으로 봐요. 그래서 갈아타기 질문은 이 도구로 갈아타기 화면과 같은 숫자를 내요(exp 를 주면 그 값).
   필수 입력이 없으면 { ok:false, why:'need', need, ask } · 금액 만 원.
   브라우저 window.JDJ_XSW · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const SW_ = E => (E && E.SWITCH) || root.JDJ_SWITCH || req('../switch/switch-core.js');
  const ISO = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const won = m => { m = Math.round(+m || 0); const s = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : s + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const need = (k, t, why) => ({ ok: false, why: 'need', need: [k], ask: { key: k, t, why: '이걸 여쭤보는 이유: ' + why } });
  const sdOf = code => /^11/.test(code) ? '서울' : /^41/.test(code) ? '경기' : /^28/.test(code) ? '인천' : '그 밖의 지역';
  function sellSettle(a, E) {
    const SW = SW_(E); if (!SW || !SW.sell) return { ok: false, why: 'nodata' };
    if (!(a.sale > 0)) return need('sale', '지금 집을 얼마에 팔 예정인가요?', '판 값에서 양도세·중개보수·대출을 빼 손에 남는 돈을 계산해요');
    if (!(a.acq > 0)) return need('acq', '그 집을 살 때 가격(취득가)은 얼마였나요?', '양도세는 판 값 − 산 값(차익)으로 매겨서, 산 값이 없으면 세금이 0원일지 수억 원일지 알 수 없어요');
    if (!ISO.test(String(a.acq_date || ''))) return need('acq_date', '그 집을 산 날(잔금일)은 언제인가요?', '보유 2년·장기보유특별공제가 산 날부터 세는 기간으로 정해져요');
    if (!(a.hh >= 1)) return need('hh', '우리 세대가 가진 집이 이 집 하나뿐인가요? (1채·2채·3채 이상)', '1세대 1주택이면 12억 원까지 비과세라 세금이 몇억 원씩 달라져요');
    if (a.hh === 1 && a.rs_months == null) return need('rs_months', '그 집에 실제로 산 기간은 몇 년(몇 개월)인가요?', '살 때 조정대상지역이었으면 2년 거주해야 비과세이고, 12억 원 넘는 부분의 장기보유특별공제도 산 기간으로 달라져요');
    if (a.exp == null && a.exp_unknown !== 'y' && E && E.expAskFirst) {   // 대표 12/24 10:50: 필요경비는 먼저 묻고, 모르면 공용 추정값(tax/exp-estimate.js)
      const e0 = SW.expEstimate ? SW.expEstimate(a.acq, a.acq_date) : null;
      return Object.assign(need('exp', '필요경비(살 때 취득세·중개보수·법무사, 샷시·확장 공사비)는 얼마였나요? 모르시면 추정값으로 계산할게요', `필요경비만큼 양도차익이 줄어 세금이 달라져요${e0 ? ` — 모르시면 추정값 ${won(Math.round(e0.total))}(취득세 ${won(Math.round(e0.tax))}·중개보수 ${won(Math.round(e0.broker))})` : ''}`), { value: e0 ? { est: Math.round(e0.total) } : {} });
    }
    const today = (E && E.today) || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), saleDate = ISO.test(String(a.sale_date || '')) ? a.sale_date : today;
    const isAdj = d => a.code && E && E.ADJ && E.ADJ.isAdjusted ? E.ADJ.isAdjusted(sdOf(a.code), a.gu || '', d, { code: a.code }) === true : null;
    const acqAdj = a.acq_adj === 'y' ? true : a.acq_adj === 'n' ? false : isAdj(a.acq_date);
    if (acqAdj == null) return need('region', '그 집은 어느 시·군·구에 있나요? (또는 살 때 조정대상지역이었는지)', '살 때 조정대상지역이었으면 비과세에 2년 거주가 필요해요 — 국토교통부 공고 이력으로 확인해요');
    const saleAdj = a.hh >= 2 ? (a.sale_adj === 'y' ? true : a.sale_adj === 'n' ? false : !!isAdj(saleDate)) : false;
    /* switch/index.html render() 와 같은 모양: houses = hh, saleAdj 는 2주택 이상일 때만 */
    const S = SW.sell({ sale: a.sale, acq: a.acq, exp: a.exp == null ? null : a.exp, acqDate: a.acq_date, saleDate, residMonths: a.rs_months || 0, houses: Math.min(3, a.hh), acqAdj, saleAdj, oldLoan: a.old_loan || 0 });
    const R = S.r;
    return { ok: true, value: { net: Math.round(S.net), cgt: Math.round(S.cgt), cgt_won: R.total, fee: Math.round(S.fee), fee_rate: S.feeRate, exp: Math.round(S.exp), exp_auto: S.expAuto, gain_won: R.gain, exempt: R.exempt || '', hold_years: R.holdY, old_loan: a.old_loan || 0,
        rows: [['판 값', won(a.sale)], [`양도세(지방소득세 포함)${R.exempt === 'full' ? ' — 비과세' : ''}`, '-' + won(S.cgt)], [`중개보수(${S.feeRate}% + 부가세)`, '-' + won(S.fee)]].concat(a.old_loan ? [['갚을 대출', '-' + won(a.old_loan)]] : [], [['손에 남는 돈', won(S.net)]]) },
      basis: [`차익 ${won(R.gain / 1e4)} · 보유 ${R.holdY}년 · 필요경비 ${won(S.exp)}${S.expAuto ? `(산 때 취득세 ${won(S.est.tax)} + 중개보수 ${won(S.est.broker)} 추정)` : ''}`, acqAdj ? '살 때 조정대상지역 — 비과세에 2년 거주 필요' : '살 때 조정대상지역 아님'],
      asOf: `팔 날 ${saleDate} 기준 시행 법령`, assume: [a.sale_date ? '' : `오늘(${today}) 판다고 보고 계산했어요`, S.expAuto ? ((root.JDJ_EXPEST || req('../tax/exp-estimate.js')).note(S.est)) : ''].filter(Boolean),
      src: [{ t: '소득세법 제89·95·104조, 공인중개사법 시행규칙 [별표1]', url: 'https://www.law.go.kr/법령/소득세법' }], screen: 'switch/' };
  }
  const DEFS = {
    sell_settle: { t: '지금 집 팔 때 정산(양도세·중개보수·갚을 대출 → 손에 남는 돈) — 갈아타기 계산기와 같은 계산', d: '지금 집 팔 때 손에 남는 돈(갈아타기 화면 계산). sale·acq·acq_date·hh 필수, 1채면 rs_months, code 또는 acq_adj, exp 필요경비(먼저 묻고 모르면 exp_unknown y), old_loan 선택.',
      args: { sale: { type: 'money', req: 1 }, acq: { type: 'money' }, acq_date: { type: 'when' }, hh: { type: 'int', min: 1, max: 3 }, rs_months: { type: 'int', min: 0, max: 720 }, code: { type: 'code' }, gu: { type: 'str' }, acq_adj: { type: 'enum', opts: ['y', 'n'] }, sale_adj: { type: 'enum', opts: ['y', 'n'] }, old_loan: { type: 'int', min: 0, max: 9999999 }, exp: { type: 'int', min: 0, max: 9999999 }, exp_unknown: { type: 'enum', opts: ['y', 'n'] }, sale_date: { type: 'when' } },
      run: sellSettle }
  };
  const API = { DEFS, sellSettle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XSW = API;
})(typeof window !== 'undefined' ? window : globalThis);
