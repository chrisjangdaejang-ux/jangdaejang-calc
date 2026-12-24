/* 대출 한도 계산기(loan/) '은행별 대출 금리표'.
   자료: 엔진 scripts/pubfeeds.py 가 jangdaejang-data 에 올리는 data/loan_rates.json
     = { asof:'YYYY-MM-DD'(받은 날), per:'최근 1개월 실행분', src:{nm, url}, jeonse:[{bank, kind, min, max, avg|null, n}], mortgage:[…] }
   전세대출: 한국주택금융공사 「전세자금대출 고객 특성별 금리 정보」(공공데이터포털 15082044, 대표 활용신청 승인 2026-11-26) —
     공사 보증 전세대출이 실제로 실행된 금리(은행별 최저·최고·가중평균(원자료 avgLoanRat2 = 항목설명 '가중평균대출금리', avgLoanRat 은 산술평균 — 2026-12-10 확인), 건수 30건 미만 은행은 엔진이 뺌). 정책 대출(낮은 금리)이 섞여 있어
     최저 금리는 누구나 받는 금리가 아니라는 문장을 꼭 붙여요.
   주택담보대출: 금융감독원 「금융상품 한눈에」 공시(대표 인증키 등록 2026-12-12, 엔진 scripts/fss_loans.py) — 은행별·금리 유형별 최저·최고·공시 평균(아파트 담보),
     출처·기준일은 msrc·masof·mmonth 로 따로(전세대출 기준일과 섞지 않음). 자료가 들어오기 전에는 전세대출 칸만 보여요.
   운영자 미리 보기: 주소 끝에 ?preview=rates. 화면 원칙: 받은 값 그대로·기준일 표시, 특정 은행을 권하지 않음(가나다순).
   사용자가 금리를 누르면 계산기의 '예상 대출 금리' 칸에 넣어 다시 계산해요. 검사: tools/closing-test.js */
(function () {
  'use strict';
  var ENABLED = true;   // 2026-11-27 켬: 주택금융공사 전세대출 은행별 금리(15082044) 실제 응답 확인(15개 은행, 30건 이상 10곳만 공개)
  var on = ENABLED || /[?&]preview=rates(&|$)/.test(location.search);
  var box = document.getElementById('rateTable');
  if (!on || !box) return;
  /* 금리 단추: 누르는 칸 44px(#79·#49 UI 1차) — 기본 회색 단추 대신 흰 바탕 남색 글자 칩 */
  if (!document.getElementById('rtpCss')) { var st = document.createElement('style'); st.id = 'rtpCss'; st.textContent = '#rateTable .rtp{min-height:var(--touch,44px);min-width:64px;padding:0 10px;margin:2px 0;border:1px solid var(--line,#E5E8EB);border-radius:10px;background:#fff;color:var(--blue,#4338CA);font:inherit;font-size:14.5px;font-weight:700;font-variant-numeric:tabular-nums;cursor:pointer;-webkit-tap-highlight-color:transparent}#rateTable .rtp:hover{background:var(--blue-l,#EEEDFB);border-color:#C7C3F2}#rateTable .rtp:active{background:var(--blue-l,#EEEDFB)}#rateTable td.num{white-space:nowrap}@media(max-width:480px){#rateTable .rtp{min-width:0;padding:0 6px;font-size:14px}#rateTable .costtbl th,#rateTable .costtbl td{padding-left:3px;padding-right:3px}#rateTable td.num small{white-space:normal}#rateTable .costtbl td:first-child{white-space:normal;word-break:keep-all;overflow-wrap:anywhere}}'; document.head.appendChild(st); }
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pct = function (v) { return v == null || !isFinite(+v) ? '-' : (+v).toFixed(2) + '%'; };
  var tab = 'mortgage', D = null;
  function ok(r) { return r && typeof r.bank === 'string' && isFinite(+r.min) && isFinite(+r.max) && +r.min > 0 && +r.max < 30; }
  var KIND = { mortgage: '주택담보대출', jeonse: '전세자금대출' };
  function tabs() { return Object.keys(KIND).filter(function (k) { return (D[k] || []).filter(ok).length; }); }
  function draw() {
    var ks = tabs();
    if (!ks.length) { box.hidden = true; return; }
    if (ks.indexOf(tab) < 0) tab = ks[0];
    var rows = (D[tab] || []).filter(ok).slice().sort(function (a, b) { return a.bank.localeCompare(b.bank, 'ko'); });
    var hasAvg = rows.some(function (r) { return r.avg != null && isFinite(+r.avg); });
    var note = tab === 'jeonse' && D.per
      ? esc(D.asof) + ' 받은 자료 · ' + esc(D.per) + ' · 한국주택금융공사 보증 전세대출이 실제로 나간 금리예요. 정책 대출(낮은 금리)이 섞여 있어 최저 금리는 누구나 받을 수 있는 금리가 아니에요. 내 금리는 심사로 달라져요.'
      : (D.msrc ? '금융감독원 금융상품한눈에 공시 기준, ' + esc(D.masof || D.asof) + (D.mmonth ? ' (' + esc(String(D.mmonth).slice(0, 4)) + '년 ' + (+String(D.mmonth).slice(4, 6)) + '월 공시)' : '') + ' · 은행 · 아파트 담보 기준이에요. 공시 금리는 확정 제안이 아니고, 내 금리는 신용·소득·조건에 따라 달라져요.'
        : esc(D.asof) + ' 공시 기준 · 공시 금리이며 개인 금리는 심사로 달라져요.');
    box.innerHTML = '<h2>은행별 ' + (ks.length > 1 ? '대출' : KIND[ks[0]]) + ' 금리</h2><p class="muted" style="font-size:14px;margin:0 0 8px">' + note + ' 금리를 누르면 위 계산에 넣어요.</p>' +
      (ks.length > 1 ? '<div class="seg c2" id="rtTab" style="margin-bottom:10px">' + ks.map(function (k) { return '<button type="button" data-v="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + KIND[k] + '</button>'; }).join('') + '</div>' : '') +
      '<div class="tw"><table class="costtbl" style="width:100%"><thead><tr><th style="text-align:left">은행' + (tab === 'jeonse' ? '' : ' · 유형') + '</th>' + (hasAvg ? '<th class="num">평균</th>' : '') + '<th class="num">최저</th><th class="num">최고</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var b = function (v) { return v == null || !isFinite(+v) ? '<small class="muted">공시 없음</small>' : '<button type="button" class="rtp" data-r="' + (+v) + '">' + pct(v) + '</button>'; };
        return '<tr><td>' + esc(r.bank) + (tab === 'jeonse' ? (r.n ? ' <small>' + (+r.n).toLocaleString('ko-KR') + '건</small>' : '') : (r.kind ? '<br><small>' + esc(r.kind) + '</small>' : '')) + '</td>' + (hasAvg ? '<td class="num">' + b(r.avg) + '</td>' : '') + '<td class="num">' + b(r.min) + '</td><td class="num">' + b(r.max) + '</td></tr>';
      }).join('') +
      '</tbody></table></div><p class="muted" style="font-size:13px;margin:8px 0 0">' + (hasAvg ? (tab === 'mortgage' && D.msrc ? '평균은 은행이 공시한 전달 취급 평균 금리예요. ' : '평균은 대출 금액으로 가중한 평균이에요. ') : '') + '출처: ' + (tab === 'mortgage' && D.msrc && D.msrc.url ? '<a href="' + esc(D.msrc.url) + '" target="_blank" rel="noopener">' + esc(D.msrc.nm) + ' ↗</a>' : D.src && D.src.url ? '<a href="' + esc(D.src.url) + '" target="_blank" rel="noopener">' + esc(D.src.nm) + ' ↗</a>' : esc((D.src && D.src.nm) || '공공 자료')) + ' · 집예보는 대출을 중개하지 않아요.</p>';
    box.hidden = false;
  }
  box.addEventListener('click', function (e) {
    var t = e.target.closest('#rtTab button'); if (t) { tab = t.dataset.v; draw(); return; }
    var b = e.target.closest('.rtp'); if (!b) return;
    var inp = document.getElementById('rate'); if (!inp) return;
    inp.value = b.dataset.r; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
  });
  fetch(JB.DATA + 'data/loan_rates.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !/^\d{4}-\d{2}-\d{2}$/.test(String(j.asof || ''))) return; D = j; draw();
  }).catch(function () {});
})();
