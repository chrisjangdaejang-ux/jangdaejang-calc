/* 알림 보고 대기 줄 — 화면(내 비서)과 서비스 워커(sw.js)가 같은 줄 하나를 씀(#1074 8299335728: 화면 '봤음' 보고는 실패하면 다시 보내지 않던 것). 시험: tools/push-ack-retry-test.js
   보고(받음 rx·띄움·누름 clk·화면에서 봄)는 보내기 전에 먼저 이 기기 저장소(kv 'ackq')에 적고, 서버가 본문으로 ok:true 라고 답한 뒤에만 지움 → 보내다 꺼져도 남음.
   적는 것: 보고 몸통(기기 번호·원고 번호·지문)·일어난 시각·횟수·처음 실패 이유. 본문 글·알림 주소·로그인 세션은 적지 않음. 최근 20개·24시간·12번까지.
   로그인 화면 보고(sg)는 세션 값 대신 그 세션의 해시 앞 16자만 남겨, 그때와 같은 로그인일 때만 화면이 보냄(서비스 워커는 건너뜀) */
(function (root) {
  'use strict';
  const MAX = 20, DAY = 864e5, TRY = 12, WAIT = [3000, 8000, 20000], HOLD = 40000, API_RE = /^https:\/\/script\.google\.com\//;
  const cap = (p, ms, late) => { let t; return Promise.race([p, new Promise(r => { t = setTimeout(() => { late(); r(null); }, ms); })]).finally(() => clearTimeout(t)); };
  const hex = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => ('0' + b.toString(16)).slice(-2)).join('');
  /** 저장소 한 칸을 읽어 f 로 바꿔 씀(한 거래 안에서 — 화면과 서비스 워커가 동시에 써도 지워지지 않게). f 가 없으면 읽기만 */
  let dead = false;   // 저장소가 한 번 멈추면 이 실행에서는 더 기다리지 않고 바로 보냄(알림 처리 시간을 쓰지 않게)
  const kv = (k, f) => dead ? Promise.resolve(null) : cap(new Promise(res => { try { const rq = indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} }; rq.onerror = () => res(null);
    rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', f ? 'readwrite' : 'readonly'), st = tx.objectStore('kv'), g = st.get(k); let v; tx.oncomplete = () => { db.close(); res(v); }; tx.onerror = tx.onabort = () => { db.close(); res(null); };
      g.onsuccess = () => { if (!f) { db.close(); return res(g.result); } v = f(g.result); st.put(v, k); }; } catch (e) { res(null); } }; } catch (e) { res(null); } }), 1500, () => { dead = true; });
  let chain = Promise.resolve(), flushing = null;
  const live = a => (Array.isArray(a) ? a : []).filter(x => x && x.b && Date.now() - (+x.at || 0) < DAY && (+x.n || 0) < TRY), key = x => x.at + JSON.stringify(x.b);
  const edit = f => (chain = chain.then(() => kv('ackq', a => f(live(a)).slice(-MAX))).catch(() => null));
  const Q = {
    last: 0, sess: null,   // sess: 화면이 넣는 '지금 로그인 세션' 함수
    /** 서버 주소: 받아 오면 기기에 기억하고, 못 받으면 기억해 둔 주소로 */
    api: async () => {
      let a = root.JDJ_PUSH_API || root.JDJ_AGENTS && root.JDJ_AGENTS.api || ''; if (a) return a;
      try { a = (/const API = '([^']+)'/.exec(await fetch(new URL('./', root.location).pathname + 'assets/agents.js', { signal: AbortSignal.timeout(8000) }).then(r => r.text())) || [])[1] || ''; } catch (e) { a = ''; }
      if (API_RE.test(a)) { kv('api', () => a); return a; }
      const k = await kv('api'); return API_RE.test(String(k || '')) ? String(k) : '';
    },
    /** 한 줄 보내기 → {ok, saved} · 실패면 {fe 이유} · 지금 보낼 수 없는 로그인 화면 보고면 {wait:1} · 다른 사람이 로그인했으면 {drop:1} */
    post: async x => {
      const b = Object.assign({}, x.b), me = () => Q.sess ? String(Q.sess() || '') : '', s = x.sg ? me() : '', same = !x.sg || !!s && (await hex(s)).slice(0, 16) === x.sg;
      if (!same) return s ? { drop: 1 } : { wait: 1 };
      const api = await Q.api(); if (!API_RE.test(api)) return { fe: 'api' };
      b.late = Math.max(0, Math.round((Date.now() - x.at) / 6) / 1e4); if (x.fe) b.fe = x.fe;   // 일어난 뒤 지난 분을 늘 실음(소수까지 — 자정 직전 일이 다음 날로 밀리지 않게)
      if (x.sg) { if (me() !== s) return me() ? { drop: 1 } : { wait: 1 }; b.s = s; }   // 기다리는 사이 로그인이 바뀌었는지 보내기 바로 전에 다시 봄
      try { const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b), signal: AbortSignal.timeout(15000) }); if (!r || !r.ok) return { fe: 'http' }; const j = await r.json().catch(() => null); return j && j.ok === true ? j : { fe: 'srv' }; }   // 구글 서버는 잠금·저장 실패도 HTTP 200 으로 답함 → 본문의 ok 만 믿음
      catch (e) { return { fe: e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'to' : 'net' }; }
    },
    /** 줄 하나 보내기. 저장소에서 먼저 잡고(c 시각까지 · o 잡은 번호) 보낸 뒤, 결과로 줄을 고치거나 지우거나 이어 보내는 것은 '지금도 그 번호로 내가 잡고 있을 때만'(꺼졌다 늦게 깨어난 쪽이 새로 잡은 쪽을 건드리지 않게). 다른 쪽이 잡았거나 이미 지워졌으면 {wait:1}.
        add: 줄에 없으면 새로 적음. 저장소를 못 쓰는 휴대폰이면 그냥 한 번 보냄 · alt: 이 기기 번호로는 대상이 아니라고 하면 대신 보낼 로그인 화면 보고 */
    run: async (x, add) => {
      const k = key(x), o = Math.random().toString(36).slice(2); let got = false, mine = false;
      const w = await edit(a => { const y = a.find(z => key(z) === k); if (y ? y.c > Date.now() : !add) return a; got = true; x = Object.assign({}, y || x, { c: Date.now() + HOLD, o }); return y ? a.map(z => z === y ? x : z) : a.concat([x]); }), solo = !!add && !Array.isArray(w);
      if (!solo && !(got && Array.isArray(w))) return { wait: 1 };
      const j = await Q.post(x), next = j.ok && j.saved === false && x.alt ? { b: x.alt.b, sg: x.alt.sg, at: x.at, n: 0 } : null;
      if (!solo) await edit(a => a.reduce((r, y) => {
        if (key(y) !== k || y.o !== o) return r.concat([y]);
        mine = true; if (j.ok || j.drop) return next ? r.concat([next]) : r;
        const z = Object.assign({}, y); delete z.c; delete z.o; if (j.fe) { z.n = (+y.n || 0) + 1; z.fe = y.fe || j.fe; } return z.n >= TRY ? r : r.concat([z]);
      }, []));
      return next && (solo || mine) ? Q.run(next, solo) : j;
    },
    /** 먼저 줄에 적고 보냄 */
    send: (b, o) => Q.run(Object.assign({ b: b, at: Date.now(), n: 0 }, o || {}), true),
    /** 로그인 화면 보고에 붙일 세션 표식 */
    tag: async s => (await hex(String(s))).slice(0, 16),
    flush: () => flushing || (Q.last = Date.now(), flushing = (async () => { try { await chain; const all = await kv('ackq'), L = live(all); if (Array.isArray(all) && all.length > L.length) await edit(a => a); for (const x of L) { const j = await Q.run(x); if (j.fe && j.fe !== 'srv') break; } } catch (e) {} finally { flushing = null; } })()),   // 지난 줄은 여기서 지움. srv(서버가 못 적음)는 그 줄만 남기고 다음 줄로, 통신이 안 되면 멈춤
    /** 휴대폰이 막 깨어난 순간에는 통신이 안 될 수 있음(12/27 17:14 · 1/1 08:35) → 3·8·20초 뒤 다시. 그래도 남으면 다음 알림·누름·앱 열기 때 */
    soon: async () => { for (const ms of root.JDJ_ACK_WAIT || WAIT) { await chain; if (!live(await kv('ackq')).some(x => !x.sg || Q.sess)) return; await new Promise(r => setTimeout(r, ms)); await Q.flush(); } }
  };
  root.JDJ_ACKQ = Q;
})(typeof self !== 'undefined' ? self : this);
