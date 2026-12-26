/* 전세 화면 '전세대출 보증기관별 한도 비교' — 계산은 assets/jeonse-guar.js(JDJ_JGUAR.compare) 하나(내 비서 jeonse_loan 도구와 같은 함수) */
(function () {
  'use strict';
  const J = window.JDJ_JGUAR, box = document.getElementById('jgSec'); if (!J || !box) return;
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = el => { const v = parseFloat(String(el.value || '').replace(/[^0-9.]/g, '')); return v > 0 ? v : null; };
  const pad = n => String(n).padStart(2, '0'), t = new Date(); $('jgDate').value = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  ['jgDep', 'jgInc'].forEach(id => $(id).addEventListener('input', () => { const v = String($(id).value).replace(/[^0-9]/g, '').slice(0, 7); $(id).value = v ? Number(v).toLocaleString('ko-KR') : ''; }));
  function input() {
    const rg = $('jgReg').value;
    return { deposit: num($('jgDep')) || 0, region: /^metro/.test(rg) ? 'metro' : 'local', reg: /reg$/.test(rg), houses: +$('jgHouses').value, income: num($('jgInc')), age: num($('jgAge')),
      newlywed: $('jgNew').checked, rate: num($('jgRate')), date: $('jgDate').value || undefined };
  }
  function render() {
    const o = input(), out = $('jgOut');
    if (!(o.deposit > 0)) { out.innerHTML = '<p class="note">전세 보증금을 넣으면 보증기관마다 받을 수 있는 대출 한도를 나란히 보여 드려요.</p>'; return; }
    const R = J.compare(o), M = J.man;
    out.innerHTML = '<div class="jgt" role="region" aria-label="보증기관별 한도 비교" tabindex="0"><table><thead><tr><th>보증기관</th><th>받을 수 있는 대출 한도</th><th>보증비율(대출금 중 보증기관 몫) · 보증금액</th></tr></thead><tbody>' +
      R.rows.map(r => r.pending ? '<tr><th scope="row">' + esc(r.org) + '<small>' + esc(r.product) + '</small></th><td>' +
          (r.ok === false ? '<b class="no">어려워요</b><small>' + esc(r.reasons.join(' ')) + '</small>' : r.capOnly ? '<b>상한 ' + M(r.limit) + '</b><small>' + esc(r.cap.t) + ' — 실제 대출액은 은행 심사, 상세 산식 확인 중</small>' : '<b class="chk">공식 기준 확인 중</b>') +
          (r.facts || []).map(f => '<small>' + esc(f.t) + '</small>').join('') + '<small>' + esc(r.official.ask) + ' · <a href="' + esc(r.official.url) + '" target="_blank" rel="noopener">' + esc(r.official.t) + '</a></small><small class="m">보증비율 ' + Math.round(r.guar * 100) + '%</small></td>' +
          '<td>' + Math.round(r.guar * 100) + '%<small>' + esc(r.guarWhy) + '</small></td></tr>' :
        '<tr' + (R.best === r.key ? ' class="best"' : '') + '><th scope="row">' + esc(r.org) + '<small>' + esc(r.product) + (r.state === '확인 필요' ? ' · <b class="chk">확인 필요</b>' : '') + '</small></th>' +
        '<td>' + (r.ok ? '<b>' + M(r.limit) + '</b><small>' + esc(r.binding) + '이 가장 작아요</small><small class="m">보증비율 ' + Math.round(r.guar * 100) + '% · 보증금액 ' + M(r.guarAmt) + '</small>' : '<b class="no">어려워요</b><small>' + esc(r.reasons.join(' ')) + '</small>') + '</td>' +
        '<td>' + Math.round(r.guar * 100) + '%' + (r.ok ? ' · ' + M(r.guarAmt) : '') + '<small>' + esc(r.guarWhy) + '</small></td></tr>').join('') + '</tbody></table></div>' +
      R.rows.filter(r => !r.pending).map(r => '<details class="jgd"><summary>' + esc(r.org) + ' 계산 과정</summary><ul>' + r.parts.map(p => '<li>' + esc(p.k) + ': <b>' + M(p.v) + '</b> — ' + esc(p.f) + (p.state === '확인 필요' ? ' <b class="chk">확인 필요</b>' : '') + '</li>').join('') +
        '<li>한도 = 위 금액 중 가장 작은 값' + (r.ok ? ' = <b>' + M(r.limit) + '</b>, 보증기관이 그중 ' + Math.round(r.guar * 100) + '%(' + M(r.guarAmt) + ')를 보증해요' : '') + '</li>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul></details>').join('') +
      '<ul class="jgc">' + R.common.map(c => '<li>' + esc(c.t) + '</li>').join('') + (R.input.rateAssumed && o.income ? '<li>대출 금리를 넣지 않아 연 4.0%로 가정해 소득 기준을 계산했어요.</li>' : '') + '</ul>' +
      '<p class="basis">출처(' + esc(R.asOf) + ' 확인): ' + Object.keys(R.SRC).map(k => '<a href="' + esc(R.SRC[k].url) + '" target="_blank" rel="noopener">' + esc(R.SRC[k].org + ' — ' + R.SRC[k].title) + '</a>' + (R.SRC[k].note ? ' (' + esc(R.SRC[k].note) + ')' : '')).join(' · ') + '</p>';
  }
  box.addEventListener('input', render); box.addEventListener('change', render); render();
  window.JDJ_JGUAR_UI = { render, input };
})();
