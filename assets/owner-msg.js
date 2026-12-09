/* 대표 전용 '첫 아침 톡'(engine #132 — ChatGPT 최종 원고를 한 글자도 바꾸지 않고 전달, 대표 12/8 10:45 '바로 전달')
   자료: 내 비서 폴더의 owner-msg.json { id, from, to, text, choices:[[라벨, 보낼 질문]...], src }
   - 보이는 곳: 이 기기가 '이 기기 미리 보기'(내 비서가 아직 공개 전일 때 볼 수 있는 기기)이고, 오늘이 from~to 이고, 이 id 를 아직 안 보였을 때만
   - 처음 보일 때: 오늘 날짜 대화만 이 기기 안에 따로 남겨 두고(localStorage 키 하나 BAK) 지움 — 어제 이전 대화는 그대로
   - 원고 글은 화면에서 **굵게**만 굵은 글씨로, 나머지는 글자 그대로(HTML 로 해석하지 않음)
   v2(engine #234·#132, 대표 12/9 08:48 'ChatGPT 가 직접 원고 등록·발송 요청, 서버가 자동 검증'): { v:2, id:'owner-YYYYMMDD-vN', date, from=to=date, send:true, text, choices, src, sha256 }
   - v2 원고는 '서버가 이 기기로 보낸 원고(id·sha256)'와 같을 때만 보여요(서비스 워커가 kv/omsend 에 [날짜, id, sha256] 를 남김) — 날짜 지난 원고·다른 id·글자가 바뀐 원고는 안 보임
   - check(c, today) = 보내기 전 자동 검사(발송 워크플로·화면·서버 공통 기준, 실패 사유 코드 목록). 사유표: 엔진 docs/collab/50-owner-send.md
   window.JDJ_OWNERMSG = { BAK, SEEN, valid, active, seen, markSeen, split, fold, html, check, sha, sentOk } */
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
  /* ---------- v2 자동 검사(보내기 전·보이기 전 공통) ---------- */
  var BAN = [/무조건/, /반드시\s*(오르|오릅|올라|상승)/, /확실히\s*(오르|오릅|올라|상승)/, /(수익|차익|시세\s*차익)\s*(을|이)?\s*보장/, /보장(합니다|해요|해\s*드려요)/, /(투자|매수|매입)\s*하세요/, /(지금|당장|빨리|서둘러)\s*(사세요|사야|매수|투자)/, /매수\s*추천/, /놓치면\s*손해/, /100\s*%\s*(오르|상승|당첨)/, /(떨어질|하락할)\s*일\s*(이\s*)?없/, /오를\s*수밖에/, /로또\s*당첨\s*확정/];
  var BRAND = [/직방/, /호갱노노/, /리치고/, /밸류맵/, /재개발닷컴/, /다방(?!면)/, /네이버\s*부동산/, /부동산\s*114/];
  var HOLE = /undefined|\bnull\b|NaN|Infinity|\{\{|\}\}|TODO|XXX|\(\s*\)|\[\s*\]/;
  /** 숫자 모양: 쉼표 묶음이 3자리가 아니거나, 5자리 이상 숫자를 쉼표 없이 씀 */
  function badNum(t) { return /\d,\d{1,2}(?!\d)/.test(t) || /\d,\d{4,}/.test(t) || /(^|[^\d,.\-\w])\d{5,}(?![\d,])/.test(t); }
  function ymd8(d) { return String(d || '').replace(/-/g, ''); }
  /** 원고 자동 검사 → 실패 사유 코드 목록(빈 배열 = 통과). today = 'YYYY-MM-DD'(KST). opt.send = 발송 요청 검사(send:true 필요) */
  function check(c, today, opt) {
    var r = [], o = opt || {};
    if (!valid(c)) return ['shape'];
    if (c.v !== 2) r.push('not_v2');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.date || ''))) r.push('date_missing');
    else { if (c.date !== today) r.push('date_not_today'); if (c.from !== c.date || c.to !== c.date) r.push('range_not_one_day'); }
    var m = /^owner-(\d{8})-v(\d{1,3})$/.exec(c.id);
    if (!m || m[1] !== ymd8(c.date)) r.push('id_format');
    if (!/^[a-f0-9]{64}$/.test(String(c.sha256 || ''))) r.push('sha_format');
    if (o.send && c.send !== true) r.push('send_not_requested');
    var t = c.text;
    if (t.length < 80 || t.length > 2000) r.push('length');
    if (t.split('\n').filter(function (x) { return x.trim(); }).length < 2) r.push('length');
    BAN.forEach(function (re) { var k = re.exec(t); if (k) r.push('banned:' + k[0]); });
    BRAND.forEach(function (re) { var k = re.exec(t); if (k) r.push('brand:' + k[0]); });
    if (HOLE.test(t)) r.push('placeholder');
    if (badNum(t)) r.push('number_format');
    if (!/^engine#\d+ comment \d+$/.test(String(c.src || ''))) r.push('src');
    var ch = c.choices;
    if (ch != null && (!Array.isArray(ch) || ch.length > 3 || ch.some(function (x) { return !Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string' || !x[0].trim() || !x[1].trim() || x[0].length > 24 || x[1].length > 120 || HOLE.test(x[0] + x[1]); }))) r.push('choices');
    (ch || []).forEach(function (x) { if (Array.isArray(x)) BAN.concat(BRAND).forEach(function (re) { var k = re.exec(String(x[0]) + ' ' + String(x[1])); if (k) r.push('choice_word:' + k[0]); }); });
    return r.filter(function (x, i) { return r.indexOf(x) === i; });
  }
  /** 글의 sha256(16진수) — 브라우저·서비스 워커(crypto.subtle)·node(crypto) 모두 Promise */
  function sha(text) {
    try {
      if (typeof require === 'function' && typeof window === 'undefined' && typeof self === 'undefined') return Promise.resolve(require('crypto').createHash('sha256').update(String(text), 'utf8').digest('hex'));
    } catch (e) {}
    try {
      var g = (typeof self !== 'undefined' ? self : window).crypto;
      return g.subtle.digest('SHA-256', new TextEncoder().encode(String(text))).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
    } catch (e) { return Promise.resolve(''); }
  }
  /** v2: 서버가 이 기기로 보낸 원고인가 — sent = 서비스 워커가 남긴 [날짜, id, sha256] */
  function sentOk(c, today, sent) { return !!(c && Array.isArray(sent) && sent[0] === today && sent[1] === c.id && sent[2] === c.sha256); }
  /** 지금 처음 보여 줄 때인가: 미리 보기 기기 + 오늘이 기간 안 + 아직 안 보임.
      v2 원고는 더해서: 자동 검사 통과 + 서버가 이 기기로 보낸 그 원고(sent)일 때만(글자 해시는 화면이 한 번 더 확인 — sha) */
  function active(c, today, pv, ls, sent) {
    if (!(pv && valid(c) && today >= c.from && today <= c.to && !seen(ls, c.id))) return false;
    // #234: beta devices must never receive legacy owner-only text.
    return c.v === 2 && check(c, today, { send: true }).length === 0 && sentOk(c, today, sent);
  }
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
  var API = { BAK: BAK, SEEN: SEEN, esc: esc, valid: valid, active: active, check: check, sha: sha, sentOk: sentOk, badNum: badNum, seen: seen, markSeen: markSeen, split: split, fold: fold, html: html };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_OWNERMSG = API;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : this);
