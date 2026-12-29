/* 내 비서 화면 정리(대표 12/28 08:30 '정리안 7가지 모두 추천안대로' — 지인 의견 '디자인이 너무 번잡해 쓰기 힘들다').
   내 비서 화면에서만 불러요. 다른 파일의 계산·대화 흐름은 건드리지 않고, 보이는 모양만 정리해요.
   ① 위쪽 줄 낮게(휴대폰) · 공유 단추는 설정(⚙) 안으로
   ② '맞춤 소식: 꺼져 있어요 · 설정' 줄은 휴대폰에서 접어 두고 ⚙ 로 열기(⚙ 를 누르면 지금처럼 설정 칸이 펼쳐짐)
   ③ 답마다 두 줄이던 '틀린 내용이 있나요? [오류·의견]'과 '이 답, 도움이 됐나요? 👍👎'를 아이콘 한 줄(👍 👎 ⚑)로 — ⚑ 는 지금의 [오류·의견]과 같은 창
   ④ 외부 AI 안내는 한 줄 + [자세히] — 누르면 지금 문구 전체(개인정보처리방침 연결 포함)를 그대로 보여 줌
   ⑤ 대화가 시작되면 빠른 단추 줄은 접고, 빈 화면일 때만 보임
   ⑥ 입력칸 왼쪽 비서 얼굴 빼기(휴대폰 — 입력칸을 넓게)
   ⑦ 키보드가 떠서 화면 높이가 줄면(안드로이드) 하단 메뉴를 숨기고 입력줄을 맨 아래에
   끄기(이 기기만): 주소 끝 ?tidy=0 · 다시 켜기 ?tidy=1. 시험: node tools/asst-tidy-test.js
   window.JDJ_ATIDY = { on, apply, KEY } */
(function (root) {
  'use strict';
  var KEY = 'jdj_tidy_off', doc = root.document;
  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  (function () { try { var m = /[?&]tidy=([01])/.exec(root.location.search || ''), s = ls(); if (m && s) { if (m[1] === '0') s.setItem(KEY, '1'); else s.removeItem(KEY); } } catch (e) {} })();
  function on() { try { var s = ls(); return !(s && s.getItem(KEY) === '1'); } catch (e) { return true; } }

  var CSS =
    /* ① 위쪽 줄(휴대폰): 높이 56→48px, 단추 40px */
    '@media(max-width:1023px){html.tdy header.top{min-height:48px;padding-top:4px;padding-bottom:4px}' +
    'html.tdy header.top button,html.tdy header.top>a:not(.brand),html.tdy header.top .jsrch{min-height:40px;height:40px}' +
    'html.tdy header.top #setJump{width:40px;min-width:40px;padding:0;justify-content:center}html.tdy header.top #setJump .sjt{display:none}' +
    'html.tdy header.top .jsh-btn{display:none!important}' +
    /* ② 맞춤 소식 줄 접기(설정 칸이 펼쳐지면 다시 보임) */
    'html.tdy #side:not(.open) #setbar{display:none}' +
    /* ⑥ 입력칸 왼쪽 비서 얼굴 */
    'html.tdy #chat .gch-in .jbot-dock{display:none!important}' +
    /* ⑦ 키보드로 화면 높이가 줄었을 때(안드로이드): 하단 메뉴 숨김 · 입력줄 맨 아래 */
    'html.tdy.tdk .jtab{display:none!important}html.tdy.tdk{--gch-b:0px!important}}' +
    /* ③ 한 줄 아이콘(👍 👎 ⚑) — 모든 폭 */
    'html.tdy #chat .gb.bot .erl.tdy-x{display:none!important}' +
    'html.tdy #chat .afb.tdy-1>span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    'html.tdy #chat .afb.tdy-1{gap:6px;margin-top:2px}html.tdy #chat .afb.tdy-1>button{min-width:40px;min-height:40px;font-size:15px}' +
    'html.tdy #chat .afb .tdy-er{font:inherit;font-size:15px;min-width:40px;min-height:40px;border:1.5px solid var(--a-line,#E5E8EB);border-radius:999px;background:var(--surface,#fff);color:var(--a-sub,#4E5968);cursor:pointer}' +
    'html.tdy #chat .afb .tdy-er:hover{border-color:var(--brand,#087F60)}' +
    /* ④ 외부 AI 안내 한 줄 */
    'html.tdy #aiNote .tdy-full[hidden]{display:none}html.tdy #aiNote .tdy-more{font:inherit;font-size:inherit;border:0;background:none;color:var(--brand-strong,#096F55);text-decoration:underline;cursor:pointer;padding:6px 2px;min-height:32px}' +
    /* ⑤ 빠른 단추 줄: 대화가 있으면 접기 */
    '@media(max-width:1023px){html.tdy.tdc #chat .gch-in .tb-qb{display:none!important}}';   /* 12/28 독립 QA: PC 는 빠른 질문 줄 그대로(휴대폰만 접음) */

  function css() { if (doc.getElementById('tdyCss')) return; var s = doc.createElement('style'); s.id = 'tdyCss'; s.textContent = CSS; doc.head.appendChild(s); }

  /* ③ 답마다: 오류·의견 줄(.erl)을 숨기고, 그 답의 '도움이 됐나요' 줄(.afb)에 ⚑ 를 붙임. 도움 줄이 없으면(오래된 답·의견을 이미 보낸 답) 오류 줄을 그대로 둠 */
  function bubOf(el) { return el && el.closest ? el.closest('.gb.bot') : null; }
  function afbFor(erl) {
    var top = bubOf(erl); while (top && top.parentElement && !top.parentElement.classList.contains('gch-log')) top = top.parentElement;
    if (!top || !top.parentElement) return null;
    for (var nx = top.nextElementSibling, i = 0; nx && i < 8; nx = nx.nextElementSibling, i++) {
      if (nx.classList.contains('afb')) return nx;
      if (nx.classList.contains('me') || nx.querySelector('.gb.me') || (nx.classList.contains('gb') && nx.classList.contains('me'))) return null;
    }
    return null;
  }
  function mergeRows() {
    /* 12/28 독립 QA P1: 한 질문에 답이 여러 개면 '도움이 됐나요' 줄은 하나, 오류 줄은 답마다 — 그때는 합치지 않고 답마다 [오류·의견]을 그대로 둠(답마다 정확한 답 번호).
       도움 줄 하나에 오류 줄이 꼭 하나일 때만 ⚑ 로 합침 */
    var es = doc.querySelectorAll('#chat .gb.bot .erl'), by = [], i;
    for (i = 0; i < es.length; i++) { var a = afbFor(es[i]), g = null; for (var j = 0; j < by.length; j++) if (by[j].a === a) g = by[j]; if (!g) by.push(g = { a: a, e: [] }); g.e.push(es[i]); }
    by.forEach(function (g) {
      var a = g.a, one = !!a && g.e.length === 1 && !a.classList.contains('open');
      g.e.forEach(function (e) { e.classList.toggle('tdy-x', one); });
      if (!a) return;
      var fl = a.querySelector('.tdy-er');
      if (!one) { if (fl) fl.remove(); a.classList.remove('tdy-1'); return; }
      if (!a.classList.contains('done')) a.classList.add('tdy-1'); else a.classList.remove('tdy-1');
      if (!fl) {
        fl = doc.createElement('button'); fl.type = 'button'; fl.className = 'tdy-er'; fl.textContent = '⚑';
        fl.setAttribute('aria-label', '이 답의 오류·의견 보내기'); fl.title = '오류·의견'; fl.setAttribute('data-track', 'asst_err_open');
        a.appendChild(fl);
      }
      fl.setAttribute('data-erm', g.e[0].getAttribute('data-erm') || '');
      fl.__erl = g.e[0];
    });
  }
  /* ⚑ 누름 → 숨겨 둔 [오류·의견 ›] 를 그대로 누름(같은 창·같은 답 번호) */
  function onClick(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('.tdy-er') : null; if (!b) return;
    ev.preventDefault();
    var m = b.getAttribute('data-erm'), e = b.__erl && b.__erl.isConnected ? b.__erl : m ? doc.querySelector('#chat .erl[data-erm="' + m.replace(/"/g, '') + '"]') : null, erb = e && e.querySelector('.erb');
    if (!erb) { var a = b.closest('.afb'), bub = a && a.previousElementSibling; erb = bub && bub.querySelector ? bub.querySelector('.erl .erb') : null; }
    if (erb) erb.click();
  }

  /* ④ 외부 AI 안내: 한 줄 + [자세히] — 지금 문구 전체를 그대로 보관했다가 펼침 */
  function shortNote() {
    var p = doc.getElementById('aiNote'); if (!p || p.getAttribute('data-tdy') === '1') return;
    var full = p.innerHTML; p.setAttribute('data-tdy', '1');
    /* 12/28 독립 QA: 짧은 줄에도 '외부 AI 로 전달'과 개인정보처리방침 직접 링크는 늘 보이게(접지 않음) — [자세히]는 무엇이 전달되는지 전체 문구 */
    var lk = p.querySelector('a[href*="privacy"]'), href = lk ? lk.getAttribute('href') : '';
    p.innerHTML = '<span class="tdy-short">질문은 답을 위해 외부 AI(OpenAI, 미국)로 전달돼요' + (href ? ' · <a href="' + href.replace(/"/g, '&quot;') + '">개인정보처리방침</a>' : '') + ' · </span><button type="button" class="tdy-more" aria-expanded="false">자세히</button><span class="tdy-full" hidden>' + full + '</span>';
    p.querySelector('.tdy-more').addEventListener('click', function () {
      var f = p.querySelector('.tdy-full'), s = p.querySelector('.tdy-short'), open = f.hidden;
      f.hidden = !open; s.hidden = open; this.textContent = open ? '접기' : '자세히'; this.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) p.insertBefore(this, null);
      else p.insertBefore(this, f);
    });
  }

  /* ① 공유 단추는 설정 칸 맨 위로(머리줄에서는 CSS 로 숨김) */
  function mobile() { return !root.matchMedia || root.matchMedia('(max-width:1023px)').matches; }
  function moveShare() {
    var sb = doc.getElementById('sbody'), b = doc.querySelector('header.top .jsh-btn'), w = doc.getElementById('tdyShare');
    if (!mobile()) { if (w) w.remove(); return; }   // PC(또는 회전·창 넓힘으로 PC 폭이 되면): 머리줄 공유 단추 그대로, 설정 칸 사본은 지움
    if (!sb || !b || w) return;
    w = doc.createElement('p'); w.id = 'tdyShare'; w.style.margin = '0 0 10px';
    var c = doc.createElement('button'); c.type = 'button'; c.className = 'btn'; c.textContent = '이 화면 공유하기';
    c.addEventListener('click', function () { var h = doc.querySelector('header.top .jsh-btn'); if (h) h.click(); });
    w.appendChild(c); sb.insertBefore(w, sb.firstChild);
  }
  /* ⑤ 대화가 있는지(내가 보낸 말이 하나라도 있으면) */
  function talkState() {
    var has = !!doc.querySelector('#chat .gch-log .gb.me, #chat .gch-log .me');
    doc.documentElement.classList.toggle('tdc', has);
  }

  /* ⑦ 안드로이드처럼 키보드가 화면 높이 자체를 줄이는 경우만(아이폰은 화면 높이가 그대로라 지금 규칙 — 입력줄이 키보드 위) */
  var MAXH = 0;
  function kb() {
    var ih = root.innerHeight || 0; if (ih > MAXH) MAXH = ih;
    var a = doc.activeElement, typing = !!(a && a.id === 'gcIn'), v = root.visualViewport;
    var shrunk = MAXH - ih > 120 && (!v || Math.abs(v.height - ih) < 40);
    doc.documentElement.classList.toggle('tdk', typing && shrunk);
  }

  var T = 0;
  function apply() {
    if (!on()) { doc.documentElement.classList.remove('tdy', 'tdc', 'tdk'); return false; }
    css(); doc.documentElement.classList.add('tdy');
    mergeRows(); shortNote(); moveShare(); talkState(); kb();
    return true;
  }
  function later() { clearTimeout(T); T = setTimeout(apply, 60); }
  function start() {
    if (!apply()) return;
    doc.addEventListener('click', onClick, true);
    try { new root.MutationObserver(later).observe(doc.getElementById('chat') || doc.body, { childList: true, subtree: true }); } catch (e) {}
    try { new root.MutationObserver(later).observe(doc.querySelector('header.top') || doc.body, { childList: true, subtree: true }); } catch (e) {}
    root.addEventListener('resize', function () { kb(); moveShare(); });
    try { var mq = root.matchMedia && root.matchMedia('(max-width:1023px)'); if (mq) (mq.addEventListener ? mq.addEventListener('change', moveShare) : mq.addListener(moveShare)); } catch (e) {}   // 회전·창 크기 바뀜(휴대폰↔PC 폭) 양방향
    if (root.visualViewport) root.visualViewport.addEventListener('resize', kb);
    doc.addEventListener('focusin', kb); doc.addEventListener('focusout', function () { setTimeout(kb, 80); });
    setTimeout(apply, 1500); setTimeout(apply, 4000);
  }
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start(); }
  var API = { on: on, apply: apply, KEY: KEY, CSS: CSS };
  root.JDJ_ATIDY = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
