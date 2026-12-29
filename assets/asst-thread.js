/* 내 비서 대화 줄(하나의 대화창) — 화면 없음. 내 비서 화면·서비스 워커 알림·시험(tools/assistant-test.js)이 함께 써요.
   설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md 12장(대표 실사용 2026-12-04 저녁 '하나의 대화창·대화가 남아 있게').
   - 비서가 먼저 보낸 메시지(아침 소식·신고가·일정)와 사용자의 질문·비서의 답(계산 카드 포함)을 시간 순서로 한 줄에 쌓아요.
   - 이 휴대폰 안(localStorage 'jdj_asst_thread')에만 저장해요. 서버로 보내지 않아요(이 파일에는 서버로 보내는 코드가 없어요).
   - 상한: 최근 500개 · 180일. 넘으면 오래된 것부터 지워요. 저장 공간이 모자라면 오래된 절반을 덜어 내고 다시 저장해요.
   - [대화 지우기] = 대화 줄만 지움(맞춤 소식 동의·내 일정·관심 단지는 그대로).
   - 알림으로 온 메시지: 서비스 워커가 기기 안 IndexedDB(jdj_asst/kv/inbox)에 남기면 화면이 열릴 때 대화 줄로 옮겨요.
   window.JDJ_ATHREAD = { KEY, MAX, KEEP, parse, trim, load, save, clear, has, mergeMsgs, hashId, inboxTake, seenAdd, isSeen, seenMirror, freshReset, kvPut, freshTake, kvGet } */
(function (root) {
  'use strict';
  const KEY = 'jdj_asst_thread', MAX = 500, DAY = 864e5, KEEP = 180 * DAY;
  const empty = () => ({ v: 1, st: null, log: [], meta: {} });
  /** 기간·개수 상한 거르기(시간 순서 유지, 같은 id 는 하나만) */
  function trim(log, now) {
    now = now == null ? Date.now() : now;
    const seen = {};
    const ok = (Array.isArray(log) ? log : []).filter(m => m && typeof m === 'object' && !m.typing && +m.at > 0 && now - m.at < KEEP && m.at <= now + DAY)
      .filter(m => { if (!m.id) return true; if (seen[m.id]) return false; seen[m.id] = 1; return true; });
    ok.sort((a, b) => a.at - b.at);
    return ok.slice(-MAX);
  }
  function parse(raw, now) {
    let j = null; try { j = JSON.parse(raw || 'null'); } catch (e) { j = null; }
    const o = empty();
    if (!j || typeof j !== 'object') return o;
    o.st = j.st && typeof j.st === 'object' ? j.st : null;
    o.log = trim(j.log, now);
    o.meta = j.meta && typeof j.meta === 'object' ? j.meta : {};
    return o;
  }
  const g = ls => { try { return ls ? ls.getItem(KEY) : null; } catch (e) { return null; } };
  const load = (ls, now) => parse(g(ls), now);
  /** 저장 → true/false. 공간이 모자라면 오래된 절반씩 덜어 내며 세 번까지 다시 */
  function save(ls, o, now) {
    if (!ls) return false;
    let log = trim(o && o.log, now);
    for (let i = 0; i < 4; i++) {
      try { ls.setItem(KEY, JSON.stringify({ v: 1, st: (o && o.st) || null, log, meta: (o && o.meta) || {} })); return true; }
      catch (e) { if (log.length < 4) break; log = log.slice(Math.floor(log.length / 2)); }
    }
    return false;
  }
  function clear(ls, keepMeta) {
    try { if (!ls) return false; const o = load(ls); ls.setItem(KEY, JSON.stringify({ v: 1, st: null, log: [], meta: keepMeta ? o.meta : {} })); return true; } catch (e) { return false; }
  }
  const has = (log, id) => (log || []).some(m => m && (m.id === id || (Array.isArray(m.ids) && m.ids.indexOf(id) >= 0)));
  /* 이미 보낸 소식 기록(engine #168 — '어제 이야기한 내용을 다시 보냈다'): meta.seen = { 열쇠: 처음 보낸 때(ms) }.
     대화 줄과 따로 두어 [대화 지우기]·다시 접속·다른 날에도 같은 소식(같은 열쇠)은 다시 보내지 않아요. 120일·600개까지 */
  const SEEN_DAYS = 120, SEEN_MAX = 600;
  function seenAdd(meta, ids, now) {
    if (!meta || typeof meta !== 'object') return meta;
    now = now == null ? Date.now() : now;
    const s = meta.seen && typeof meta.seen === 'object' ? meta.seen : {};
    (ids || []).forEach(id => { if (id && !s[id]) s[id] = now; });
    const keep = Object.keys(s).filter(k => +s[k] > 0 && now - s[k] < SEEN_DAYS * DAY).sort((a, b) => s[b] - s[a]).slice(0, SEEN_MAX);
    meta.seen = {}; keep.forEach(k => { meta.seen[k] = s[k]; });
    return meta;
  }
  const isSeen = (meta, id) => !!(meta && meta.seen && meta.seen[id]);
  /** 비서가 먼저 보낸 메시지(assistant-core proactive) → 아직 대화 줄에 없고 보낸 적도 없는 것만 새 줄로. 하루에 새 메시지 top 개 + 나머지는 '소식 n개 더' 한 줄
      key(m) = assistant-core msgKey · meta(선택) = 대화 줄 meta(보낸 기록 seen) · 돌려줌: 새 줄 목록 */
  function mergeMsgs(log, msgs, key, now, top, meta) {
    now = now == null ? Date.now() : now; top = top || 3;
    const fresh = (msgs || []).filter(m => m && !has(log, key(m)) && !isSeen(meta, key(m)));
    const out = fresh.slice(0, top).map((m, i) => ({ who: 'bot', am: m, id: key(m), at: now + i }));
    const rest = fresh.slice(top);
    if (rest.length) out.push({ who: 'bot', more: rest.map(m => ({ head: String(m.head || '').slice(0, 120), at: String(m.at || '').slice(0, 80) })), id: 'more:' + rest.map(key).join(',').slice(0, 200), at: now + top, ids: rest.map(key) });
    return out;
  }
  /** 주소 끝 #m=<메시지 id> */
  function hashId(h) { const m = /[#&]m=([^&]+)/.exec(String(h || '')); if (!m) return ''; try { return decodeURIComponent(m[1]).slice(0, 300); } catch (e) { return ''; } }
  /** 알림으로 온 메시지 꺼내기(IndexedDB jdj_asst/kv/inbox) — 꺼내면 비워요 */
  function inboxTake() {
    return new Promise(res => {
      try {
        const rq = root.indexedDB.open('jdj_asst', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
        rq.onsuccess = () => {
          try {
            const db = rq.result, tx = db.transaction('kv', 'readwrite'), kv = tx.objectStore('kv'), gq = kv.get('inbox');
            let got = [];
            gq.onsuccess = () => { got = Array.isArray(gq.result) ? gq.result : []; if (got.length) kv.delete('inbox'); };
            tx.oncomplete = () => { db.close(); res(got); };
            tx.onerror = () => { db.close(); res([]); };
          } catch (e) { res([]); }
        };
        rq.onerror = () => res([]);
      } catch (e) { res([]); }
    });
  }
  /** 보낸 기록을 기기 안 IndexedDB(jdj_asst/kv/seen)에도 — 서비스 워커 알림이 같은 소식을 다시 보내지 않게(assistant-core pushPick) */
  function seenMirror(meta) {
    return new Promise(res => {
      try {
        const ids = Object.keys((meta && meta.seen) || {}).slice(0, SEEN_MAX);
        const rq = root.indexedDB.open('jdj_asst', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
        rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(ids, 'seen'); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => { db.close(); res(false); }; } catch (e) { res(false); } };
        rq.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  }
  /* engine #234 대표 전용 시험 톡(대표 12/8 10:38 '처음 보낸다 생각하고 다시'): 오늘(start 이후) 대화 줄·오늘 보낸 기록만 지운 새 묶음.
     이전 날짜 대화·보낸 기록·설정(meta 나머지)은 그대로. 순수 함수 — 저장·백업은 화면이 해요 */
  function freshReset(o, start) {
    const src = o && typeof o === 'object' ? o : empty(), meta = Object.assign({}, src.meta || {}), s = meta.seen && typeof meta.seen === 'object' ? meta.seen : null;
    if (s) { meta.seen = {}; Object.keys(s).forEach(k => { if (+s[k] < start) meta.seen[k] = s[k]; }); }
    return { v: 1, st: null, log: (Array.isArray(src.log) ? src.log : []).filter(m => m && +m.at < start), meta };
  }
  /** 기기 안 IndexedDB(jdj_asst/kv) 한 칸 쓰기 / 꺼내면서 지우기(값은 배열) */
  function kvOp(k, v, take) {
    return new Promise(res => {
      try {
        const rq = root.indexedDB.open('jdj_asst', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
        rq.onsuccess = () => {
          try {
            const db = rq.result, tx = db.transaction('kv', 'readwrite'), kv = tx.objectStore('kv');
            let got = [];
            if (take) { const gq = kv.get(k); gq.onsuccess = () => { got = Array.isArray(gq.result) ? gq.result : []; if (got.length && take !== 'peek') kv.delete(k); }; }
            else if (Array.isArray(v) && v.length) kv.put(v, k); else kv.delete(k);
            tx.oncomplete = () => { db.close(); res(take ? got : true); };
            tx.onerror = () => { db.close(); res(take ? [] : false); };
          } catch (e) { res(take ? [] : false); }
        };
        rq.onerror = () => res(take ? [] : false);
      } catch (e) { res(take ? [] : false); }
    });
  }
  const kvPut = (k, v) => kvOp(k, v, false), freshTake = () => kvOp('fresh', null, true), kvGet = k => kvOp(k, null, 'peek'),
    /* 12/29 값 그대로 쓰기(kvPut 은 배열만 저장하고 다른 값은 지움) — null 이면 지움 */
    kvSet = (k, v) => new Promise(res => { try { const rq = root.indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} }; rq.onerror = () => res(false); rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', 'readwrite'), kv = tx.objectStore('kv'); if (v == null) kv.delete(k); else kv.put(v, k); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => { db.close(); res(false); }; } catch (e) { res(false); } }; } catch (e) { res(false); } }),
    /* 12/29 값 그대로 읽기(배열이 아닌 것도) — 없으면 null, 읽기 실패면 undefined(없는 것과 구분) */
    kvPeek = k => new Promise(res => { try { if (!root.indexedDB) return res(null); const rq = root.indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} }; rq.onerror = () => res(undefined); rq.onsuccess = () => { try { const db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get(k); g.onsuccess = () => { db.close(); res(g.result == null ? null : g.result); }; g.onerror = () => { db.close(); res(undefined); }; } catch (e) { res(undefined); } }; } catch (e) { res(undefined); } });   // kvGet: 읽기만(지우지 않음) — v97 대표 비서톡 kv/omsend
  const API = { KEY, MAX, KEEP, parse, trim, load, save, clear, has, mergeMsgs, hashId, inboxTake, seenAdd, isSeen, seenMirror, SEEN_DAYS, SEEN_MAX, freshReset, kvPut, freshTake, kvGet, kvSet, kvPeek };
  root.JDJ_ATHREAD = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
