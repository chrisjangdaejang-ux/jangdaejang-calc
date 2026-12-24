/* 대출 금리 칸 아래 '현재 은행 공시 금리 범위' 참고 한 줄 (2026-12-12, engine PR #314 scripts/fss_loans.py)
   자료: 공개 data/fss_loans.json(금융감독원 금융상품한눈에 공시를 집예보가 하루 한 번 받아 저장한 것) — 화면은 이 저장본만 읽고 금융감독원을 직접 부르지 않아요.
   쓰는 곳: <script src="…/assets/fss-rate-hint.js?v=2" data-kind="mortgage|rent|both" data-input="rate" [data-wrap=".box"] defer></script>
     · 금리 칸(id = data-input, 기본 rate) 바로 아래 한 줄: '은행 주담대 공시 연 a~b% · 공시 평균 c%' + 기준일·출처 + '신용·조건에 따라 달라요, 공시는 확정 제안이 아니에요'
     · '공시 평균 c% 넣기' 단추: 누르면 그 값을 금리 칸에 넣고 다시 계산(input 이벤트). 칸에 이미 넣은 값은 자동으로 바꾸지 않음.
   자료가 없거나 모양이 다르면 아무것도 그리지 않음(계산기는 그대로). 특정 은행·상품을 권하지 않음. 검사: tools/fss-rate-test.js */
(function (root) {
  'use strict';
  function part(F, k) {
    var p = F && F[k], sm = p && p.sum, by = sm && sm.by_type;
    if (!by || typeof by !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(F.collected || ''))) return null;
    var ts = ['고정', '혼합', '변동'].filter(function (t) { return by[t] && isFinite(+by[t].min) && isFinite(+by[t].max); });
    if (!ts.length) return null;
    var lo = Math.min.apply(null, ts.map(function (t) { return +by[t].min; })), hi = Math.max.apply(null, ts.map(function (t) { return +by[t].max; }));
    var avs = ts.map(function (t) { return by[t].avg; }).filter(function (v) { return v != null && isFinite(+v); }).map(Number);
    return { lo: lo, hi: hi, avg: avs.length ? Math.round(avs.reduce(function (a, b) { return a + b; }, 0) / avs.length * 100) / 100 : null };
  }
  /** 공개 파일 → 참고 문장(시험용으로 따로 꺼냄). kind: mortgage | rent | both */
  function hint(F, kind) {
    var ks = kind === 'both' ? ['mortgage', 'rent'] : [kind === 'rent' ? 'rent' : 'mortgage'];
    var nm = { mortgage: '주담대', rent: '전세대출' }, segs = [], fill = null;
    ks.forEach(function (k) {
      var p = part(F, k); if (!p) return;
      segs.push('은행 ' + nm[k] + ' 공시 연 ' + p.lo + '~' + p.hi + '%' + (p.avg != null ? '(공시 평균 ' + p.avg + '%)' : ''));
      if (fill == null && p.avg != null) fill = p.avg;
    });
    if (!segs.length) return null;
    var m = String(F.month || ''), mon = m.length === 6 ? ' · ' + m.slice(0, 4) + '년 ' + (+m.slice(4, 6)) + '월 공시' : '';
    return { text: '참고: 현재 ' + segs.join(' · '), src: '금융감독원 금융상품한눈에 공시 기준, ' + F.collected + mon + '. 실제 금리는 신용·소득·조건에 따라 달라지고, 공시는 확정 제안이 아니에요.', fill: fill };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { hint: hint, part: part }; return; }
  var me = document.currentScript, kind = (me && me.getAttribute('data-kind')) || 'mortgage', id = (me && me.getAttribute('data-input')) || 'rate', wsel = (me && me.getAttribute('data-wrap')) || '';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = ''; if (typeof window !== 'undefined') { window.JDJ_BASE = b; if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && /^(chrisjangdaejang-ux\.github\.io|(www\.)?zipyebo\.com)$/.test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {} var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } }; window.JDJ_R2 = { base: R, from: P, off: function () { return off; } }; window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments); var bk = function () { return F.call(window, a, o); }; return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); }; })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  function draw(F) {
    var inp = document.getElementById(id); if (!inp || document.getElementById('fssHint')) return;
    var h = hint(F, kind); if (!h) return;
    var box = document.createElement('div');
    box.id = 'fssHint'; box.className = 'hint';
    box.style.cssText = 'font-size:13px;line-height:1.5;margin-top:6px;color:var(--sub,#4E5968)';
    box.innerHTML = '<span></span> <button type="button" style="min-height:var(--touch,44px);padding:0 10px;margin:4px 0;border:1px solid var(--line,#E5E8EB);border-radius:10px;background:#fff;color:var(--blue,#3182F6);font-weight:600" hidden></button><br><small style="color:var(--sub2,#6B7684);font-size:12px"></small>';
    box.querySelector('span').textContent = h.text;
    box.querySelector('small').textContent = h.src;
    var b = box.querySelector('button');
    if (h.fill != null) {
      b.hidden = false; b.textContent = '공시 평균 ' + h.fill + '% 넣기';
      b.addEventListener('click', function () { inp.value = String(h.fill); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.focus(); });
    }
    var wrap = (wsel && inp.closest(wsel)) || inp.closest('.inp') || inp;   // data-wrap: 금리 칸을 감싼 상자(예: 갈아타기 화면 .box) 바로 아래에
    var after = wrap.nextElementSibling && wrap.nextElementSibling.classList && wrap.nextElementSibling.classList.contains('hint') ? wrap.nextElementSibling : wrap;
    after.parentNode.insertBefore(box, after.nextSibling);
  }
  fetch(JB.DATA + 'data/fss_loans.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (F) {
    if (!F) return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { draw(F); }); else draw(F);
  }).catch(function () {});
})(typeof window !== 'undefined' ? window : globalThis);
