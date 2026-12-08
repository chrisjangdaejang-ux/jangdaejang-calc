/* 대표 전용 '첫 아침 톡'(engine #132 — ChatGPT 최종 원고를 한 글자도 바꾸지 않고 전달, 대표 12/8 10:45 '바로 전달')
   자료: 내 비서 폴더의 owner-msg.json { id, from, to, text, choices:[[라벨, 보낼 질문]...], src }
   - 보이는 곳: 이 기기가 '이 기기 미리 보기'(내 비서가 아직 공개 전일 때 볼 수 있는 기기)이고, 오늘이 from~to 이고, 이 id 를 아직 안 보였을 때만
   - 처음 보일 때: 오늘 날짜 대화만 이 기기 안에 따로 남겨 두고(localStorage 키 하나 BAK) 지움 — 어제 이전 대화는 그대로
   - 원고 글은 화면에서 **굵게**만 굵은 글씨로, 나머지는 글자 그대로(HTML 로 해석하지 않음)
   window.JDJ_OWNERMSG = { BAK, SEEN, valid, active, seen, markSeen, split, fold, html } */
(function (root) {
  'use strict';
  var BAK = 'jdj_asst_om_bak', SEEN = 'jdj_asst_om_seen';
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  /** 자료 모양 확인 */
  function valid(c) {
    return !!(c && typeof c === 'object' && typeof c.id === 'string' && /^[\w-]{3,60}$/.test(c.id) && /^\d{4}-\d{2}-\d{2}$/.test(String(c.from || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(c.to || ''))
      && typeof c.text === 'string' && c.text.trim().length > 0 && c.text.length <= 4000);
  }
  function seenList(ls) { try { var a = JSON.parse((ls && ls.getItem(SEEN)) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function seen(ls, id) { return seenList(ls).indexOf(id) >= 0; }
  function markSeen(ls, id) { try { var a = seenList(ls).filter(function (x) { return x !== id; }); a.push(id); ls.setItem(SEEN, JSON.stringify(a.slice(-30))); return true; } catch (e) { return false; } }
  /** 지금 처음 보여 줄 때인가: 미리 보기 기기 + 오늘이 기간 안 + 아직 안 보임 */
  function active(c, today, pv, ls) { return !!(pv && valid(c) && today >= c.from && today <= c.to && !seen(ls, c.id)); }
  /** 대화 줄 나누기: 오늘 날짜(KST) 줄 → today, 나머지 → keep */
  function split(log, today, dk) {
    var keep = [], tod = [];
    (log || []).forEach(function (m) { if (!m) return; (m.at && dk(m.at) === today ? tod : keep).push(m); });
    return { keep: keep, today: tod };
  }
  /** 오늘 이미 받은 아침 소식(말풍선·접힌 목록·알림)을 '소식 n개 더 보기' 한 줄 재료로 — 질문·답·인사는 빼요 */
  function fold(rows) {
    var more = [], ids = [];
    (rows || []).forEach(function (r) {
      if (!r || r.gone) return;
      if (r.am && /^p:/.test(String(r.id || '')) && ids.indexOf(r.id) < 0) { more.push(r.am); ids.push(String(r.id)); return; }
      if (r.more && Array.isArray(r.ids)) r.more.forEach(function (x, k) { var id = r.ids[k]; if (x && id && ids.indexOf(id) < 0) { more.push(x); ids.push(String(id)); } });
    });
    return { more: more, ids: ids };
  }
  /** 원고 → 화면 HTML: 글자는 모두 이스케이프, **굵게** 만 <b>. 줄바꿈은 CSS(white-space: pre-line)로 그대로 */
  function html(text) { return esc(text).replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>'); }
  var API = { BAK: BAK, SEEN: SEEN, esc: esc, valid: valid, active: active, seen: seen, markSeen: markSeen, split: split, fold: fold, html: html };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_OWNERMSG = API;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : this);
