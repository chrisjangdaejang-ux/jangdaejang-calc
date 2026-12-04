/* 내 비서 대화 줄(하나의 대화창) — 화면 없음. 내 비서 화면·서비스 워커 알림·시험(tools/assistant-test.js)이 함께 써요.
   설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md 12장(대표 실사용 2026-12-04 저녁 '하나의 대화창·대화가 남아 있게').
   - 비서가 먼저 보낸 메시지(아침 소식·신고가·일정)와 사용자의 질문·비서의 답(계산 카드 포함)을 시간 순서로 한 줄에 쌓아요.
   - 이 휴대폰 안(localStorage 'jdj_asst_thread')에만 저장해요. 서버로 보내지 않아요(이 파일에는 서버로 보내는 코드가 없어요).
   - 상한: 최근 500개 · 180일. 넘으면 오래된 것부터 지워요. 저장 공간이 모자라면 오래된 절반을 덜어 내고 다시 저장해요.
   - [대화 지우기] = 대화 줄만 지움(맞춤 소식 동의·내 일정·관심 단지는 그대로).
   - 알림으로 온 메시지: 서비스 워커가 기기 안 IndexedDB(jdj_asst/kv/inbox)에 남기면 화면이 열릴 때 대화 줄로 옮겨요.
   window.JDJ_ATHREAD = { KEY, MAX, KEEP, parse, trim, load, save, clear, has, mergeMsgs, hashId, inboxTake } */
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
  /** 비서가 먼저 보낸 메시지(assistant-core proactive) → 아직 대화 줄에 없는 것만 새 줄로. 하루에 새 메시지 top 개 + 나머지는 '소식 n개 더' 한 줄
      key(m) = assistant-core msgKey · 돌려줌: 새 줄 목록 */
  function mergeMsgs(log, msgs, key, now, top) {
    now = now == null ? Date.now() : now; top = top || 3;
    const fresh = (msgs || []).filter(m => m && !has(log, key(m)));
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
  const API = { KEY, MAX, KEEP, parse, trim, load, save, clear, has, mergeMsgs, hashId, inboxTake };
  root.JDJ_ATHREAD = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
