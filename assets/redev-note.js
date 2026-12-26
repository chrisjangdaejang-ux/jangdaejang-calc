/* 재건축·재개발 진행 단지 안내 한 줄(내 집·지도 카드 공용) — 코디네이터 12/26 '은마처럼 재건축 이주를 준비하는 단지는 최근 전월세 거래가 거의 0건이라
   사용자가 자료가 빠졌다고 오해할 수 있음'. 정비사업 자료(redev/zones.json — 서울시 정비사업 추진현황)에서 그 단지가 구역으로 확인될 때만 보여 줘요.
   - 단지 ↔ 구역 맞추기: 같은 구·같은 동에서 ① 이름이 같거나(아파트·괄호·동 번호·동 이름 앞머리 빼고) ② 구역 이름 + 차수 번호만 다르면서
     단지 위치(sNN_xy)가 구역 경계 안(경계가 있을 때)이거나 구역 점에서 300m 안. 위치를 모르면 ②는 쓰지 않아요(엉뚱한 단지에 붙지 않게).
   - 날짜·단계는 자료 값 그대로. 이주 날짜처럼 자료에 없는 값은 만들지 않아요.
   - '새 전월세 계약이 적을 수 있어요' 문장은 최근 3개월 전세 거래가 적을 때(fewRent=true)만 붙여요.
   window.JDJ_REDEV_NOTE = { nz, match, text, html } · node tools/redev-note-test.js 로 확인 */
(function (root) {
  'use strict';
  var STAGES = { 1: '신속통합기획 대상지 선정', 2: '신속통합기획 완료', 3: '정비구역 지정', 4: '추진위원회 승인', 5: '조합설립인가', 6: '건축심의',
    7: '사업시행인가', 8: '관리처분인가', 9: '이주', 10: '착공' };
  /* 아파트 단지에 붙이는 안내라 재건축 계열만(재개발 구역 이름 '북아현2'가 아파트 '북아현2차'에 붙던 것 막음) */
  var KIND = { rb: '재건축', dd: '재건축', nt: '재건축' };
  /* 동 이름 앞머리: '대치동' → '대치', '잠실2동' → '잠실' */
  function dongRoot(d) { return String(d || '').replace(/\s/g, '').replace(/\d*(동|가|리)$/, ''); }
  /** 이름 고르기: 공백·'아파트'·괄호·'재건축/정비사업'·끝의 동 번호 목록('1동,2동,3동')·'제' 빼고 '1차'→'1' */
  function nz(s, dong) {
    var t = String(s || '').replace(/\([^)]*\)/g, '').replace(/\s/g, '');
    t = t.replace(/(주택)?(재건축|재개발)(정비)?(사업)?(조합)?|정비사업|통합|구역$/g, '').replace(/아파트/g, '');
    t = t.replace(/(\d+동)([,~\-]\d+동)*$/, '').replace(/제(\d)/g, '$1').replace(/(\d+)차/g, '$1');
    var r = dongRoot(dong);
    if (r && r.length >= 2 && t.length > r.length + 1) t = t.split(r).join('');
    return t;
  }
  function inPoly(pt, poly) {
    var x = pt[0], y = pt[1], ins = false;
    (poly || []).forEach(function (ring) {
      for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) ins = !ins;
      }
    });
    return ins;
  }
  function km(a, b) { var dx = (a[0] - b[0]) * 88.2, dy = (a[1] - b[1]) * 111; return Math.sqrt(dx * dx + dy * dy); }
  /** d = {code, dong, apt, jibun}, zones = redev/zones.json 의 z 배열, xy = sNN_xy.json 의 xy(없어도 됨) → 구역 | null */
  function match(d, zones, xy) {
    if (!d || !Array.isArray(zones)) return null;
    var code = String(d.code || ''), cn = nz(d.apt, d.dong); if (cn.length < 2) return null;
    var pt = xy && xy[code + '|' + d.dong + '|' + d.jibun];
    var hits = zones.filter(function (z) {
      if (!z || String(z.g) !== code || !KIND[z.t] || !(z.st >= 1)) return false;
      if (z.umd && d.dong && dongRoot(z.umd) !== dongRoot(d.dong)) return false;
      var zn = nz(z.n, z.umd || d.dong); if (zn.length < 2) return false;
      if (zn === cn) return true;
      /* 구역 '선경' ↔ 단지 '선경1'·'선경2' / 구역 '쌍용1' ↔ 단지 '쌍용' — 위치로 한 번 더 확인 */
      /* 단지 쪽에 번호가 없으면 구역 번호가 1일 때만('임광' ↔ '임광3차'는 다른 단지일 수 있어 안 붙임) */
      var near = cn.replace(/\d+$/, '') === zn.replace(/\d+$/, '') && (/\d$/.test(cn) ? !/\d$/.test(zn) : /(^|\D)1$/.test(zn));
      if (!near || !pt) return false;
      return z.poly ? inPoly(pt, z.poly) : (z.pt ? km(pt, z.pt) <= 0.3 : false);
    });
    return hits.length === 1 ? hits[0] : null;
  }
  function ymTxt(s) { s = String(s || ''); return /^\d{6}$/.test(s) ? s.slice(0, 4) + '년 ' + (+s.slice(4, 6)) + '월' : ''; }
  /** 단계·날짜(자료 그대로) → {kind, stage, when} */
  function stageOf(z) {
    var h = (z.h || []).filter(function (x) { return x && x[0] === z.st; });
    return { kind: KIND[z.t] || '정비', stage: z.sn || STAGES[z.st] || '', when: h.length ? ymTxt(h[h.length - 1][1]) : '' };
  }
  /** 안내 글(꾸밈 없음) — opt.fewRent: 최근 3개월 전세 거래가 적을 때 */
  function text(z, opt) {
    if (!z) return ''; opt = opt || {};
    var s = stageOf(z), t = s.kind + '을 추진 중인 단지예요 · 지금 단계 ' + s.stage + (s.when ? '(' + s.when + ')' : '') + '.';
    if (opt.fewRent && z.st >= 4) t += ' ' + s.kind + '을 앞둔 단지는 새 전세·월세 계약이 크게 줄어드는 경우가 많아, 최근 전월세 거래가 거의 없을 수 있어요. 자료가 빠진 것이 아니에요.';
    return t;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** 화면용 한 칸 — site = 사이트 뿌리 주소('../' 등) */
  function html(z, opt) {
    if (!z) return ''; opt = opt || {};
    return '<p class="basis redev-note" role="note" style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;padding:10px 12px;color:#7C2D12">'
      + '<b>🏗 ' + esc(text(z, {})) + '</b>' + esc(text(z, opt).slice(text(z, {}).length)) + '<a href="' + esc((opt.site || '../') + 'villa/zone/?z=' + encodeURIComponent(z.id)) + '" style="display:flex;align-items:center;min-height:44px;font-weight:700;width:max-content;max-width:100%">구역 단계·착공 예상 보기 ›</a>'
      + '<small style="display:block">출처: 서울시 정비사업 추진현황(서울 열린데이터광장)</small></p>';
  }
  var api = { nz: nz, match: match, text: text, html: html, stageOf: stageOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.JDJ_REDEV_NOTE = api;
})(typeof window !== 'undefined' ? window : globalThis);
