/* 내 비서 답 피드백(👍/👎 + '무엇이 아쉬웠나요?') — 대표 2026-12-09 09:47 일반 공개 '다양한 피드백을 받아보고 개선점을 찾아야'
   - 답(한 번 묻고 받은 답 묶음)마다 맨 아래 한 줄: [👍] [👎]. 👎 면 정해진 보기(아쉬운 점) 중 하나를 고르면 보내요(건너뛰기 가능).
   - 서버(Apps Script action=asstFb, 서버 v98)로 보내는 것: 값(1/−1)·고른 보기 코드·답 종류(card·hy·text·cy)·길잡이 고민 이름(sid)·실제 AI 답 여부·날짜·미리 보기 여부.
     방문자 번호·질문 글·답 글·금액·지역·단지는 보내지 않아요(익명).
   - 질문 글 보내기(짧은 칸 + '보내기 동의')는 개인정보처리방침 수정(대표 승인) 전까지 꺼 둠: config ASSISTANT_FB_TEXT=false 면 칸이 안 보이고, 켜도 서버 v98 ASST_FB_TEXT 가 false 면 글은 버려요.
     켜는 날에도 지번·전화·이메일·주민번호·이름처럼 보이는 것은 가린 뒤(mask) 보내요.
   - 서버가 아직 v98 이 아니면(unknown) 이 기기에 쌓아 두었다가(최대 50건) 다음에 열 때 보내요 — 화면엔 '전송 대기'.
   - 하루 제한: 이 기기에서 하루 30건까지(서버도 1분 60건·하루 3,000건).
   window.JDJ_ASSTFB = { REASONS, KEY, QKEY, mask, item, add, flush, pending, barHtml, turns } — 시험: tools/asst-fb-test.js */
(function (root) {
  'use strict';
  var KEY = 'jdj_asst_fb', QKEY = 'jdj_asst_fbq', DKEY = 'jdj_asst_fbd', DAY_MAX = 30, Q_MAX = 50;
  var REASONS = [['wrong', '숫자·내용이 틀린 것 같아요'], ['miss', '질문을 잘못 알아들었어요'], ['hard', '어렵거나 너무 길어요'], ['nodata', '원하는 정보가 없어요'], ['slow', '답이 느려요'], ['etc', '그 밖의 이유']];
  var RCODE = {}; REASONS.forEach(function (r) { RCODE[r[0]] = 1; });
  function jget(ls, k, d) { try { var v = JSON.parse((ls && ls.getItem(k)) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(ls, k, v) { try { ls.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function kst(ms) { return new Date((ms == null ? Date.now() : ms) + 9 * 3600e3).toISOString().slice(0, 10); }
  /** 개인정보처럼 보이는 것 가리기(지번·도로명 번호·동호수·전화·이메일·주민번호·긴 숫자·링크·이름) — 서버 gdMask 와 같은 규칙 */
  function mask(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 120);
    t = t.replace(/https?:\/\/\S+/gi, '[주소]')
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]')
      .replace(/\d{6}\s*-\s*\d{7}/g, '[번호]')
      .replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]')
      .replace(/\d{7,}/g, '[번호]')
      .replace(/(\S+(로|길))\s*\d+(-\d+)?(번길\s*\d+)?/g, '$2 ○')
      .replace(/\d+\s*-\s*\d+\s*(번지)?/g, '○번지')
      .replace(/\d+\s*번지/g, '○번지')
      .replace(/\d+\s*동\s*\d+\s*호/g, '○동 ○호')
      .replace(/\d{3,4}\s*호/g, '○호')
      .replace(/(제\s*이름은|이름은|저는|전|성함은)\s*[가-힣]{2,4}(입니다|이에요|예요|이고|인데|라고|고)?/g, '$1 ○○')
      .replace(/[가-힣]{2,4}\s*(씨|님)(?=[이가은는을를께에도의\s]|$)/g, '○○$1')
      .replace(/[<>=+]/g, '');
    return t.trim().slice(0, 100);
  }
  /** 서버로 보낼 한 건(정해진 칸만) */
  function item(o) {
    o = o || {};
    var it = { v: o.v === 1 ? 1 : -1, r: RCODE[o.r] ? o.r : '', k: /^(card|hy|text|cy)$/.test(String(o.k || '')) ? o.k : 'text', s: /^[a-z0-9_]{2,24}$/.test(String(o.s || '')) ? String(o.s) : '',
      l: o.l ? 1 : 0, d: /^\d{4}-\d{2}-\d{2}$/.test(String(o.d || '')) ? o.d : kst(), pv: o.pv ? 1 : 0 };
    if (o.allowText && o.agree && o.t) { var m = mask(o.t); if (m.replace(/\[(주소|메일|번호|전화)\]|[\s○]/g, '').length >= 2) it.t = m; }
    return it;
  }
  /** 기록 + 보낼 줄에 넣기. 돌려줌: { ok, why:'dup'|'day'|'' } */
  function add(ls, key, o) {
    var done = jget(ls, KEY, {}), d = kst(), dc = jget(ls, DKEY, { d: '', n: 0 });
    if (!key || done[key]) return { ok: false, why: 'dup' };
    if (dc.d !== d) dc = { d: d, n: 0 };
    if (dc.n >= DAY_MAX) return { ok: false, why: 'day' };
    dc.n++; jset(ls, DKEY, dc);
    done[key] = { v: o.v === 1 ? 1 : -1, r: RCODE[o.r] ? o.r : '', at: Date.now() };
    var ks = Object.keys(done); if (ks.length > 300) ks.sort(function (a, b) { return done[a].at - done[b].at; }).slice(0, ks.length - 300).forEach(function (k) { delete done[k]; });
    jset(ls, KEY, done);
    var q = jget(ls, QKEY, []); if (!Array.isArray(q)) q = [];
    q.push(item(o)); jset(ls, QKEY, q.slice(-Q_MAX));
    return { ok: true, why: '' };
  }
  function pending(ls) { var q = jget(ls, QKEY, []); return Array.isArray(q) ? q.length : 0; }
  /** 쌓인 것 보내기 — post(body) → Promise<응답>. 서버가 받으면(ok) 보낸 만큼 지우고, 아직 모르는 요청(v97 이하)·실패면 그대로 둠 */
  function flush(ls, post) {
    var q = jget(ls, QKEY, []); if (!Array.isArray(q) || !q.length || typeof post !== 'function') return Promise.resolve({ sent: 0, left: q && q.length || 0 });
    var batch = q.slice(0, 10);
    return Promise.resolve().then(function () { return post({ action: 'asstFb', items: batch }); }).then(function (r) {
      if (!r || r.ok !== true) return { sent: 0, left: q.length, why: (r && (r.err || r.why)) || 'fail' };
      var q2 = jget(ls, QKEY, []); q2 = Array.isArray(q2) ? q2.slice(batch.length) : []; jset(ls, QKEY, q2);
      return { sent: batch.length, left: q2.length };
    }).catch(function () { return { sent: 0, left: q.length, why: 'fail' }; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** 답 아래 한 줄. st = 이 답의 기록({v,r}) 또는 null · open = 👎 누르고 보기 고르는 중 · text = 질문 글 칸 보이기 · wait = 전송 대기 수 */
  function barHtml(key, st, open, text, wait) {
    var k = esc(key);
    if (st) return '<div class="afb done" data-fbk="' + k + '" role="status">' + (st.v === 1 ? '👍 ' : '👎 ') + '의견 고마워요. 비서를 다듬는 데 쓸게요.' + (wait ? ' <small>(전송 대기 — 다음에 열 때 보내요)</small>' : '') + '</div>';
    if (open) return '<div class="afb open" data-fbk="' + k + '"><p class="afq">무엇이 아쉬웠나요? <small>(하나만 골라 주세요)</small></p><div class="afr" role="group" aria-label="아쉬운 점">'
      + REASONS.map(function (r) { return '<button type="button" data-fbr="' + r[0] + '">' + esc(r[1]) + '</button>'; }).join('') + '</div>'
      + (text ? '<div class="aft"><input type="text" maxlength="100" data-fbt placeholder="짧게 적어 주세요(선택)" aria-label="아쉬운 점 직접 적기"><label><input type="checkbox" data-fba> 내 질문 글도 함께 보내기(개인정보처럼 보이는 것은 가려서)</label></div>' : '')
      + '<button type="button" class="afs" data-fbr="">건너뛰고 보내기</button></div>';
    return '<div class="afb" data-fbk="' + k + '"><span>이 답, 도움이 됐나요?</span><button type="button" data-fbv="1" aria-label="도움이 됐어요">👍</button><button type="button" data-fbv="-1" aria-label="아쉬워요">👎</button></div>';
  }
  /** 대화 줄(DOM 자식들)을 '내 질문 → 답 묶음'으로: [{ key(내 질문 줄 id), last(답 묶음 마지막 줄), rows(답 줄들), busy(답 준비 중) }] */
  function turns(children) {
    var out = [], cur = null;
    Array.prototype.forEach.call(children || [], function (el) {
      var c = el.classList; if (!c) return;
      if (c.contains('afb') || c.contains('gday')) return;
      if (c.contains('gb') && c.contains('me')) { cur = { key: el.getAttribute('data-mid') || '', last: null, rows: [], busy: false }; out.push(cur); return; }
      if (!cur) return;
      if (el.querySelector && el.querySelector('.atyp')) { cur.busy = true; return; }
      cur.rows.push(el); cur.last = el;
    });
    return out.filter(function (t) { return t.key && t.last && !t.busy; });
  }
  var API = { REASONS: REASONS, KEY: KEY, QKEY: QKEY, DAY_MAX: DAY_MAX, mask: mask, item: item, add: add, flush: flush, pending: pending, barHtml: barHtml, turns: turns };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_ASSTFB = API;
})(typeof window !== 'undefined' ? window : this);
