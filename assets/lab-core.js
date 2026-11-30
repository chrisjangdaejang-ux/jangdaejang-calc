/* 집예보 연구소(lab/) 계산·표시 — 브라우저 window.JDJ_LAB, node require 둘 다.
   자료: lab/studies.json { updated, studies: [연구] }
   연구 한 건의 필수 칸(엔진 docs/collab/20 3장 · L-9 공개 자료 표기 표준):
     id(영문 소문자·숫자·하이픈) · title · summary(핵심 요약) · asof(기준일 YYYY-MM-DD) · n(표본 수) · method(분석 방법)
     · sources[{name, url?}](출처) · limits[](한계) · changes[{date, note}](수정 이력, 첫 공개 포함)
   선택 칸: status('published'|'draft' — draft 는 운영자 미리 보기에서만) · published(첫 공개일) · tags[] · table{head[], rows[][]} · downloads[{label, href}]
   이 파일은 숫자를 새로 만들지 않아요: 연구 자료의 값을 그대로 보여 주기만 해요. */
(function (root) {
  'use strict';
  var REQ = ['id', 'title', 'summary', 'asof', 'n', 'method', 'sources', 'limits', 'changes'];
  var ID_RE = /^[a-z0-9][a-z0-9-]{1,59}$/, DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { u = String(u || ''); return /^(https:\/\/|\.\.?\/|\/)/.test(u) && !/^\/\//.test(u) ? u : ''; }
  function num(n) { return typeof n === 'number' && isFinite(n) ? n.toLocaleString('ko-KR') : esc(n); }

  /** 필수 칸 검사 — 빠진 칸·잘못된 값 목록(빈 배열이면 통과) */
  function validate(s) {
    var err = [];
    if (!s || typeof s !== 'object') return ['연구 자료가 비어 있어요'];
    REQ.forEach(function (k) { var v = s[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) err.push(k + ' 없음'); });
    ['sources', 'limits', 'changes'].forEach(function (k) { if (s[k] != null && !Array.isArray(s[k])) err.push(k + ' 는 목록(배열)'); });
    if (err.length) return err;
    (s.limits || []).forEach(function (x, i) { if (typeof x !== 'string' || !x) err.push('limits[' + i + '] 글자'); });
    if (s.id && !ID_RE.test(s.id)) err.push('id 형식');
    if (s.asof && !DATE_RE.test(s.asof)) err.push('asof 형식');
    if (s.n != null && !(typeof s.n === 'number' && s.n > 0)) err.push('n 은 0보다 큰 숫자');
    (s.sources || []).forEach(function (x, i) { if (!x || !x.name) err.push('sources[' + i + '].name 없음'); if (x && x.url && !safeUrl(x.url)) err.push('sources[' + i + '].url 형식'); });
    (s.changes || []).forEach(function (x, i) { if (!x || !DATE_RE.test(x.date || '') || !x.note) err.push('changes[' + i + '] 날짜·내용'); });
    return err;
  }

  /** 보여 줄 연구: 필수 칸을 갖춘 것만, draft 는 미리 보기에서만, 최근 기준일 순 */
  function visible(data, preview) {
    var list = (data && data.studies) || [];
    return list.filter(function (s) { try { return !validate(s).length && (s.status !== 'draft' || preview); } catch (e) { return false; } })
      .slice().sort(function (a, b) { return a.asof < b.asof ? 1 : a.asof > b.asof ? -1 : (a.id < b.id ? -1 : 1); });
  }
  function find(data, id, preview) { var v = visible(data, preview); for (var i = 0; i < v.length; i++) if (v[i].id === id) return v[i]; return null; }

  /** 모든 연구의 수정 이력을 날짜 최근 순으로 */
  function allChanges(data, preview) {
    var out = [];
    visible(data, preview).forEach(function (s) { s.changes.forEach(function (c) { out.push({ date: c.date, note: c.note, id: s.id, title: s.title }); }); });
    return out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }

  /** 연구 주소: 공개 연구는 고유 정적 주소 r/<id>/(L-3, tools/lab-build.js 가 만듦), 미리 보기(draft)는 r/?id= (검색 제외) */
  function href(s) { return s.status === 'draft' ? 'r/?id=' + encodeURIComponent(s.id) : 'r/' + encodeURIComponent(s.id) + '/'; }
  function card(s, base) {
    return '<a class="lcard" href="' + esc(base) + href(s) + '">' +
      (s.status === 'draft' ? '<span class="tag dr">미리 보기</span>' : '') +
      '<b>' + esc(s.title) + '</b><p>' + esc(s.summary) + '</p>' +
      '<small>기준일 ' + esc(s.asof) + ' · 표본 ' + num(s.n) + '건</small></a>';
  }
  function listHtml(data, preview, base) {
    var v = visible(data, preview);
    if (!v.length) return '<div class="empty"><b>첫 연구를 준비하고 있어요</b><p>공개 자료로 직접 계산한 연구를 출처·방법·한계와 함께 올릴게요.</p></div>';
    return v.map(function (s) { return card(s, base || './'); }).join('');
  }
  function tableHtml(t) {
    if (!t || !t.head || !t.rows) return '';
    return '<div class="tw"><table class="lt"><thead><tr>' + t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + (typeof c === 'number' ? num(c) : esc(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function detailHtml(s) {
    var src = s.sources.map(function (x) { var u = safeUrl(x.url); return '<li>' + (u ? '<a href="' + esc(u) + '" rel="noopener" target="_blank">' + esc(x.name) + '</a>' : esc(x.name)) + '</li>'; }).join('');
    var dl = (s.downloads || []).filter(function (d) { return d && d.label && safeUrl(d.href); }).map(function (d) { return '<a class="btn ghost" href="' + esc(safeUrl(d.href)) + '" download>' + esc(d.label) + '</a>'; }).join('');
    return '<article class="study">' +
      (s.status === 'draft' ? '<p class="tag dr">미리 보기 — 아직 공개하지 않은 연구예요</p>' : '') +
      '<h1>' + esc(s.title) + '</h1>' +
      '<p class="meta">기준일 ' + esc(s.asof) + ' · 표본 ' + num(s.n) + '건' + (s.published ? ' · 첫 공개 ' + esc(s.published) : '') + '</p>' +
      '<section class="sum"><h2>핵심 요약</h2><p>' + esc(s.summary) + '</p></section>' +
      (s.table ? '<section><h2>결과</h2>' + tableHtml(s.table) + '</section>' : '') +
      (dl ? '<section><h2>자료 내려받기</h2><div class="row">' + dl + '</div></section>' : '') +
      '<section id="method"><h2>분석 방법</h2><p>' + esc(s.method) + '</p></section>' +
      '<section id="sources"><h2>출처</h2><ul>' + src + '</ul></section>' +
      '<section id="limits"><h2>한계</h2><ul>' + s.limits.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' +
      '<section id="changes"><h2>수정 이력</h2><ul class="chg">' + s.changes.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (c) { return '<li><b>' + esc(c.date) + '</b> ' + esc(c.note) + '</li>'; }).join('') + '</ul></section>' +
      '<p class="disc">이 연구는 공개 자료로 계산한 통계예요. 특정 집을 사거나 팔라는 뜻이 아니고, 미래 가격을 약속하지 않아요. 인용할 때는 "집예보 연구소, ' + esc(s.title) + ', 기준일 ' + esc(s.asof) + '"처럼 출처를 밝혀 주세요.</p>' +
      '</article>';
  }

  var API = { REQ: REQ, href: href, esc: esc, safeUrl: safeUrl, validate: validate, visible: visible, find: find, allChanges: allChanges, listHtml: listHtml, detailHtml: detailHtml, tableHtml: tableHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.JDJ_LAB = API;
})(typeof window !== 'undefined' ? window : null);
