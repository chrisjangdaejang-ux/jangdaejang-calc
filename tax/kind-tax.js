/* 세금 계산기 '상가·건물·토지·농지' 상자(#kind) — 대표 2026-12-10 22:27 '아파트·빌라·상가·단독주택·건물·토지 모든 경우'
   계산은 내 비서·길잡이와 같은 공용 함수: 취득세 JDJ_TAX.acqTaxKind · 양도세 JDJ_TAX.cgtNonHouse · 중개보수 JDJ_LOAN.brokerKind.
   정답 대조: tools/accuracy-audit-test.js(독립 정답 계산기와 원 단위 비교). 입력은 만 원, 화면 밖으로 보내지 않음. */
(function (root) {
  'use strict';
  const T = () => root.JDJ_TAX, L = () => root.JDJ_LOAN;
  /* 12/23 화면 시험: 손해 보고 팔면 '차익 -9억 -4,900만 원'처럼 빼기표가 두 번 붙었음 → 빼기표는 맨 앞 한 번만 */
  const won = w => { if (w < 0 && Math.round(-w / 10000)) return '−' + won(-w); w = Math.round(w / 10000); const e = Math.floor(w / 10000), m = w % 10000; return (e ? e.toLocaleString('ko-KR') + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + (w ? ' 원' : '0원'); };
  const pct = r => (Math.round(r * 10000) / 100) + '%';
  const num = el => { const v = parseInt(String(el && el.value || '').replace(/[^\d]/g, ''), 10); return v > 0 ? v : 0; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  /* 계산 과정 한 줄씩(엔진 stepRows — 세금 화면·내 비서와 같은 줄, 대표 12/26 14:06) */
  const steps = (S, t) => T().stepRows ? `<details class="how"><summary>${t} 계산 과정 보기 (한 줄씩 · 근거 조문)</summary><table class="calc steps">` + T().stepRows(S).map((x, i, a) => `<tr${i === a.length - 1 ? ' class="tot"' : ''}><td>${esc(x.label)}${x.note ? `<small class="sf">${esc(x.note)}</small>` : ''}</td><td>${esc(x.value)}</td></tr>`).join('') + '</table></details>' : '';
  function render() {
    const q = id => document.getElementById(id), out = q('kRes'); if (!out || !T() || !T().acqTaxKind) return;   // 예전 캐시 엔진이면 조용히 건너뜀
    const kind = q('kKind').value, P = num(q('kPrice')), A = num(q('kAcq')), S = num(q('kSale')), Y = Math.min(60, num(q('kYears'))), nb = q('kNonBiz') && q('kNonBiz').checked;
    const land = kind === 'land' || kind === 'farmland';
    if (q('kNbRow')) q('kNbRow').hidden = !land;
    const parts = [];
    if (P) {
      const a = T().acqTaxKind({ kind, price: P * 1e4 });
      parts.push(`<b>취득세 등 ${won(a.total)}</b> (매수가의 ${pct(a.rate + a.eduRate + a.farmRate)})<br>취득세 ${won(a.acq)}(${pct(a.rate)}) · 지방교육세 ${won(a.edu)} · 농어촌특별세 ${won(a.farm)}` + (a.notes && a.notes.length ? `<br><small>${esc(a.notes.join(' '))}</small>` : '') + (T().acqSteps ? steps(T().acqSteps(a, P * 1e4), '취득세') : ''));
      if (L() && L().brokerKind) { const b = L().brokerKind(kind, 'sale', P, 0, { offiRes: kind === 'offi' ? false : undefined });   /* 이 화면의 오피스텔은 업무용(0.9%) — 주거용 0.5%로 계산하던 것(Codex 검토 PR #78) */ parts.push(`<b>매매 중개보수 최대 ${won(b.fee * 1e4)}</b>(부가세 10% 포함, 거래금액의 ${pct(b.rate)} 이내 협의)`); }
    }
    if (A && S && Y >= 0 && q('kYears').value !== '') {
      const today = T().todayStr(), r = T().cgtNonHouse({ kind, acqDate: T().addYears(today, -Y), saleDate: today, acqPrice: A * 1e4, salePrice: S * 1e4, expenses: 0, nonBiz: land && nb });
      parts.push(`<b>양도세 + 지방소득세 ${won(r.total)}</b> (양도세 ${won(r.tax)} · 지방소득세 ${won(r.local)})<br>차익 ${won(r.gain)} · 보유 ${r.holdY}년 · 장기보유특별공제 ${pct(r.ltdRate || 0)} · 세율 ${esc(r.kindRate || '-')}` +
        `<br><small>${esc((r.reasons || []).concat(r.notes || []).join(' '))} 필요경비(취득세·중개보수 등)를 빼기 전 금액이에요.</small>` + (T().cgtNonHouseSteps ? steps(T().cgtNonHouseSteps(r, { salePrice: S * 1e4, acqPrice: A * 1e4, expenses: 0, expNote: '이 화면은 필요경비를 넣지 않아요(0원)' }), '양도세') : ''));
    }
    const Bv = num(q('kBldg')), Lv = num(q('kLand'));
    if ((Bv || Lv) && T().propTaxNonHouse) {
      const lk = (q('kLandKind') && q('kLandKind').value) || 'sep', bv = land ? 0 : Bv;
      const pt = T().propTaxNonHouse({ bldg: bv * 1e4, land: Lv * 1e4, landKind: lk }), ct = Lv && T().compTaxLand ? T().compTaxLand({ land: Lv * 1e4, landKind: lk }) : null;
      parts.push(`<b>1년 재산세 등 ${won(pt.total)}</b> (건물분 ${won(pt.bTax)} · 땅분 ${won(pt.lTax)} · 도시지역분 ${won(pt.urban)} · 지방교육세 ${won(pt.edu)})` +
        (ct ? (ct.calc ? `<br><b>땅 종부세 최대 ${won(ct.calc)}</b> — 재산세 겹치는 부분을 빼기 전이라 실제는 더 적어요` : `<br>땅 종부세 없음(${lk === 'gen' ? '5억' : '80억'} 원 이하)`) : '') +
        `<br><small>${esc(pt.notes.join(' '))}${land && Bv ? ' 토지·농지를 고르셔서 건물 시가표준액은 넣지 않았어요.' : ''} 상가 건물 자체에는 종부세가 없어요.</small>`);
    }
    out.innerHTML = parts.join('<br><br>');
  }
  function boot() {
    const box = document.getElementById('kind'); if (!box) return;
    box.addEventListener('input', e => { const t = e.target; if (t && t.inputMode === 'numeric' && t.id !== 'kYears') { const v = num(t); t.value = v ? v.toLocaleString('ko-KR') : ''; } render(); });
    box.addEventListener('change', render);
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); }
  if (typeof module !== 'undefined' && module.exports) module.exports = { render };
})(typeof self !== 'undefined' ? self : this);
