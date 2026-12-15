/* 내 비서 대화 기록 계정 저장(회원이 '대화 기록을 내 계정에 저장'에 동의한 경우만) — 내 비서 화면과 시험(tools/hist-sync-test.js)이 함께 써요.
   결정(대표 2026-12-15): 비회원·미동의는 지금처럼 이 기기 안에만(assets/asst-thread.js). 동의한 회원은 PC·휴대폰·새 휴대폰에서도 대화가 이어져요.
   - 저장 위치: 새 AI 상담 서버(Cloudflare Workers) 의 회원 전용 저장소(worker/src/chatstore.js). 로그인 세션(localStorage jdj_auth)으로 확인하고 동의일이 있어야 받아 줘요.
   - 보내기: 대화가 기기에 저장된 뒤(note) 2초 기다렸다가 바뀐 줄만 뒤에서 보내요. 화면·답 흘려보내기를 절대 기다리게 하지 않고(note 는 타이머만 걸고 바로 돌아옴),
     실패하면 조용히 다시(30초·2분·10분·30분) — 화면에 오류를 띄우지 않아요.
   - 받기: 화면을 열 때 기기 대화를 먼저 보여 주고, 뒤에서 서버의 새 줄(순서 번호 cur 이후)을 받아 id 로 합쳐요(같은 id 는 하나, 시간 순서). 기기에서 아직 못 보낸 수정은 기기 쪽이 이겨요.
   - 지우기: 동의를 끄면 서버 사본을 바로 지워요(assets/acct-sync.js histWipe — 기기 안 대화는 그대로). 탈퇴하면 assets/auth.js 가 먼저 지워요.
   - 기기 표시: localStorage 'jdj_hsync' = { v, who, cur(받은 서버 번호), sent{id: 지문} } — 대화 글은 들어 있지 않아요.
   window.JDJ_HSYNC = { KEY, maskChat, toWire, fromWire, sigOf, merge, create } */
(function (root) {
  'use strict';
  const KEY = 'jdj_hsync', CARD_MAX = 8192, PUSH_CHUNK = 100, SENT_MAX = 1200, DELAYS = [30e3, 120e3, 600e3, 1800e3];
  const SKIP = { who: 1, t: 1, id: 1, at: 1, typing: 1 };

  /* ---------- 기기에서 한 번 더 가리기 — 서버(worker/src/chatstore.js maskChat)와 같은 규칙(tools/hist-sync-test.js 가 같은 예문으로 확인).
     보내기 전에 가려서 원문이 기기 밖으로 나가지 않고, 기기 글과 서버 글이 같아 '바뀐 줄'로 오해하지 않아요 ---------- */
  function maskChat(text) {
    return String(text == null ? '' : text).replace(/\u0000/g, '')
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]')
      .replace(/\d{6}\s*-\s*[1-8]\d{6}/g, '[주민번호]')
      .replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]')
      .replace(/(?<!\d)(?:\d{4}[ -]){3}\d{3,4}(?!\d)/g, '[카드]')
      .replace(/(?<![\d-])(?!\d{4}-\d{2}-\d{2}(?!\d))\d{2,6}-\d{2,6}-\d{2,8}(?![\d-])/g, '[계좌]')
      .replace(/\d{10,}/g, '[번호]');
  }
  function maskDeep(v, d) {
    if (typeof v === 'string') return maskChat(v);
    if (d > 8 || v == null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.slice(0, 200).map(x => maskDeep(x, d + 1));
    const o = {}; Object.keys(v).slice(0, 80).forEach(k => { o[k] = maskDeep(v[k], d + 1); });
    return o;
  }

  /* ---------- 줄 모양 바꾸기(순수) ---------- */
  /** 화면 대화 줄 → 서버로 보낼 모양 { id, at, role u|a|bot, text, card? } | null(보내지 않음) */
  function toWire(m) {
    if (!m || typeof m !== 'object' || m.typing || !m.id || !(+m.at > 0)) return null;
    const rest = {}; Object.keys(m).forEach(k => { if (!SKIP[k] && m[k] !== undefined) rest[k] = m[k]; });
    const proactive = !!(m.am || m.more || m.om || m.omm || m.care || m.offer);
    const role = m.who === 'me' ? 'u' : (m.who === 'bot' && !proactive ? 'a' : 'bot');
    const w = { id: String(m.id).slice(0, 200), at: Math.round(+m.at), role, text: maskChat(String(m.t == null ? '' : m.t).slice(0, 12000)).slice(0, 4000) };
    if (Object.keys(rest).length) { let js = '', mk = null; try { mk = maskDeep(rest, 0); js = JSON.stringify(mk); } catch (e) { js = ''; } if (js && js.length <= CARD_MAX) w.card = mk; }
    if (!w.text.trim() && !w.card) return null;
    return w;
  }
  /** 서버 줄 → 화면 대화 줄 */
  function fromWire(w) {
    if (!w || typeof w !== 'object' || !w.id || !(+w.at > 0)) return null;
    const m = Object.assign({}, w.card && typeof w.card === 'object' ? w.card : {}, { id: String(w.id), at: +w.at, who: w.role === 'u' ? 'me' : 'bot' });
    if (w.text) m.t = String(w.text);
    return m;
  }
  /** 줄 하나의 지문(바뀌었는지 비교용 — 글 자체는 저장하지 않음) */
  function sigOf(m) {
    const w = m && m.role ? m : toWire(m); if (!w) return '';
    const s = JSON.stringify([w.id, w.at, w.role, w.text, w.card || null]); let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16) + '.' + s.length;
  }
  /** 기기 대화 줄 + 서버에서 받은 줄 합치기 → { log(시간 순서·같은 id 하나), changed(새로 들어오거나 서버 쪽으로 바뀐 줄), keep } — 아직 못 보낸 기기 쪽 수정은 그대로 둠 */
  function merge(local, remote, sent) {
    sent = sent || {};
    const by = {}, out = [], changed = [];
    (local || []).forEach(m => { if (m && m.id && !by[m.id]) { by[m.id] = m; out.push(m); } else if (m && !m.id) out.push(m); });
    (remote || []).forEach(w => {
      const r = fromWire(w); if (!r) return;
      const cur = by[r.id];
      if (!cur) { by[r.id] = r; out.push(r); changed.push(r); return; }
      const sc = sigOf(cur);
      if (sent[r.id] === sc && sigOf(r) !== sc) { out[out.indexOf(cur)] = r; by[r.id] = r; changed.push(r); }   // 기기 쪽이 마지막으로 보낸 그대로 → 서버(다른 기기) 쪽 수정을 받음
    });
    out.sort((a, b) => (+(a && a.at) || 0) - (+(b && b.at) || 0));
    return { log: out, changed };
  }

  /* ---------- 서버와 주고받기 ---------- */
  const WK = /^https:\/\/[a-z0-9.-]+\.workers\.dev$/;
  function create(o) {
    o = o || {};
    const ls = o.ls !== undefined ? o.ls : (() => { try { return root.localStorage; } catch (e) { return null; } })();
    const F = o.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null), now = o.now || (() => Date.now());
    const setT = o.setTimeout || ((f, ms) => setTimeout(f, ms)), clrT = o.clearTimeout || (t => clearTimeout(t));
    const AU = () => o.auth || root.JDJ_AUTH || null, Y = () => o.sync || root.JDJ_ASYNC || null;
    const url = () => { const u = String(o.url ? o.url() : ((root.JDJ_SITE || {}).AI_WORKER_URL || '')).replace(/\/+$/, ''); return WK.test(u) ? u : ''; };
    const gj = k => { try { const v = JSON.parse(ls.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
    const sess = () => { const j = ls && gj('jdj_auth'); if (!j || !/^[0-9a-f]{64}$/.test(String(j.s || ''))) return ''; if (j.exp && j.exp < new Date(now()).toISOString().slice(0, 10)) return ''; return String(j.s); };
    const gateOn = () => { try { const C = root.JDJ_SITE || {}; if (root.localStorage.getItem('jdj_assistant_preview') === '1') return true; if (C.ACCT_SYNC_LIVE !== true) return false; const f = C.ACCT_SYNC_FROM ? Date.parse(C.ACCT_SYNC_FROM) : 0; return !(f > 0) || Date.now() >= f; } catch (e) { return false; } };   // 처리방침 승인 전에는 운영자 미리 보기 기기만(config ACCT_SYNC_LIVE — 대표 승인 뒤 true)
    const live = () => { const a = AU(); return gateOn() && !!(a && a.on && a.on() && a.user && a.user()); };
    const consent = () => { const y = Y(); try { return !!(y && y.consent && y.consent(ls).chat); } catch (e) { return false; } };
    const active = () => !!(ls && F && url() && live() && sess() && consent());
    const load = () => { const j = gj(KEY) || {}; return { v: 1, who: String(j.who || ''), cur: Math.max(0, +j.cur || 0), sent: j.sent && typeof j.sent === 'object' ? j.sent : {} }; };
    const save = st => { try { const ids = Object.keys(st.sent); if (ids.length > SENT_MAX) ids.slice(0, ids.length - SENT_MAX).forEach(k => { delete st.sent[k]; }); ls.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
    const me = () => { const a = AU(), u = a && a.user && a.user(); return u ? String(u.nick || '').slice(0, 40) : ''; };
    /** 서버 요청 하나 — 던지지 않고 { ok, why } 로 */
    async function post(path, body) {
      try {
        const r = await F(url() + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ s: sess() }, body || {})), signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
        const j = await r.json();
        return j && typeof j === 'object' ? j : { ok: false, why: 'server' };
      } catch (e) { return { ok: false, why: 'net' }; }
    }
    const E = { timer: 0, retryT: 0, fails: 0, last: null, busy: false, stats: { pushed: 0, pulled: 0, posts: 0 } };
    /** 사용자가 바뀌었으면(다른 카카오 계정) 이 기기의 맞춤 기록을 비움 */
    function ownState() { let st = load(); const w = me(); if (st.who && w && st.who !== w) st = { v: 1, who: w, cur: 0, sent: {} }; if (!st.who && w) st.who = w; return st; }
    function failed(r) {
      if (r && r.why === 'consent') { const y = Y(); if (y && y.syncChatLocal) y.syncChatLocal(ls, ''); return; }   // 다른 기기에서 동의를 거둠 → 이 기기도 멈춤
      if (r && r.why === 'auth') return;                                                                         // 로그인이 풀림 — 다시 로그인하면 이어서
      const d = DELAYS[Math.min(E.fails, DELAYS.length - 1)]; E.fails++;
      clrT(E.retryT); E.retryT = setT(() => { E.retryT = 0; flush(); }, d);
    }
    /** 아직 서버에 없는(또는 바뀐) 줄을 100개씩 보내기 */
    async function flush() {
      if (E.busy || !active()) return { ok: false, state: 'off' };
      E.busy = true;
      try {
        const st = ownState(), log = E.last || (o.log ? o.log() : []);
        const pend = []; (log || []).forEach(m => { const w = toWire(m); if (w) { const g = sigOf(w); if (st.sent[w.id] !== g) pend.push({ w, g }); } });
        pend.sort((a, b) => a.w.at - b.w.at);
        for (let i = 0; i < pend.length; i += PUSH_CHUNK) {
          const part = pend.slice(i, i + PUSH_CHUNK);
          E.stats.posts++; const r = await post('/hist/push', { msgs: part.map(x => x.w) });
          if (!r.ok) { save(st); failed(r); return { ok: false, state: 'retry', why: r.why }; }
          part.forEach(x => { st.sent[x.w.id] = x.g; }); E.stats.pushed += part.length; save(st);
        }
        E.fails = 0; save(st);
        return { ok: true, state: 'synced', pushed: pend.length };
      } finally { E.busy = false; }
    }
    /** 대화가 기기에 저장된 직후 부름 — 타이머만 걸고 바로 돌아옴(화면·답 흘려보내기를 기다리게 하지 않음) */
    function note(log) {
      E.last = log || E.last;
      if (!active()) return false;
      clrT(E.timer); E.timer = setT(() => { E.timer = 0; flush(); }, o.debounce == null ? 2000 : o.debounce);
      return true;
    }
    /** 서버의 새 줄 받아 합치기. onMerge(changed) 는 화면이 대화창에 끼워 넣는 곳 */
    async function pull() {
      if (!active()) return { ok: false, state: 'off' };
      const st = ownState(); let cur = st.cur, got = [], more = true, pages = 0;
      while (more && pages++ < 20) {
        E.stats.posts++; const r = await post('/hist/pull', { since: cur });
        if (!r.ok) { failed(r); return { ok: false, state: 'retry', why: r.why }; }
        got = got.concat(Array.isArray(r.msgs) ? r.msgs : []); cur = Math.max(0, +r.next || 0); more = !!r.more;
      }
      const local = o.log ? o.log() : [];
      const M = merge(local, got, st.sent);
      M.changed.forEach(m => { st.sent[m.id] = sigOf(m); });
      if (M.changed.length && o.onMerge) { try { o.onMerge(M.changed, M.log); } catch (e) {} }
      st.cur = cur; save(st); E.stats.pulled += got.length;
      return { ok: true, state: 'synced', got: got.length, added: M.changed.length };
    }
    /** 화면을 열 때: 기기 대화는 이미 보이는 중 → 뒤에서 받고, 못 보낸 것 보내기 */
    function start() {
      if (E.starting) return E.starting;   // 같은 화면에서 두 번 불려도(동의 창 닫힘·로그인 감지) 한 번만
      E.starting = (async () => {
        const y = Y(); if (y && y.histWipePending) { try { await y.histWipePending(ls); } catch (e) {} }
        if (!active()) return { ok: false, state: 'off' };
        const p = await pull(); const f = await flush();
        return { ok: p.ok && f.ok, pull: p, flush: f };
      })().then(r => { E.starting = null; return r; }, e => { E.starting = null; return { ok: false, state: 'error' }; });
      return E.starting;
    }
    /** 동의를 껐을 때: 대기 중인 보내기를 멈추고 서버 사본 지우기 — 이 기기 대화는 그대로 */
    async function wipe() {
      clrT(E.timer); E.timer = 0; clrT(E.retryT); E.retryT = 0; E.fails = 0; E.last = null;
      try { ls && ls.removeItem(KEY); } catch (e) {}
      const y = Y(); if (!y || !y.histWipe) return { ok: false, state: 'nomodule' };
      return y.histWipe(ls, { fetch: F, url: url });
    }
    function stop() { clrT(E.timer); clrT(E.retryT); E.timer = E.retryT = 0; }
    return { note, flush, pull, start, wipe, stop, active, stats: E.stats, state: load };
  }

  const API = { KEY, maskChat, toWire, fromWire, sigOf, merge, create };
  root.JDJ_HSYNC = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
