/* 내 비서 실제 AI '통로' — 새 AI 상담 서버(Cloudflare Workers, 답을 실시간으로 흘려보냄)와 기존 구글 서버(Apps Script) 사이 전환.
   대표 승인 2026-12-10 19:08(engine docs/collab/47-assistant-quality.md 24장).
   - 어느 서버로: config AI_ENDPOINT('worker'|'gas') + AI_WORKER_URL. 이 기기만 바꿔 볼 때 localStorage jdj_ai_ep = worker|gas(시험·비교용).
   - 새 서버가 맡는 것: action=llm(상담·계획)·llmStatus(연결 확인)만. 결제·회원·베타 링크·사용량 등 나머지는 늘 구글 서버.
   - 자동 전환: 새 서버가 오류·시간 초과·연결 끊김이면 같은 요청을 구글 서버로 한 번 다시(사용자에게는 끊김 없이 — 흘려보내던 글은 지우고 구글 답으로).
     2번 연속 실패하면 5분 동안은 바로 구글 서버로(회로 차단). 인증·예산 거절(code·budget·betacap 등)은 다시 보내지 않음(같은 결과 + 중복 과금 방지).
   - 흘려보내기(SSE): meta → lead(미리 계산한 집예보 결과 첫 줄) → d(글 조각)… → done(구글 서버 응답과 같은 모양). 화면은 h.onDelta·onLead 로 받음.
   브라우저 window.JDJ_ASTREAM · node require(시험 tools/cf-worker-test.js) */
(function (root) {
  'use strict';
  /* FIRST_MS: 새 서버가 응답을 시작(헤더·meta)할 때까지. 처음 보는 시험 코드·베타 링크는 새 서버가 구글 서버에 한 번 물어 확인(최대 12초)해서 연결 확인(llmStatus)은 STATUS_MS 까지.
     meta 를 받으면 첫 글 시간 제한은 끝 — 도구를 고르는 왕복(글 조각 없이 끝남)·생각이 긴 답도 새 서버가 OpenAI 시간 제한(첫 응답 20초·전체 60초)을 직접 지켜 done 으로 알려 줘요
     (12/11 원인: 글 조각이 9초 안에 안 오면 abort → 'timeout' → 구글 서버로 전환 + 2번이면 5분 차단 — 도구 왕복이 많은 상담은 거의 늘 전환) */
  const FIRST_MS = 9000, STATUS_MS = 15000, TOTAL_MS = 70000, BREAK_N = 2, BREAK_MS = 5 * 60e3;
  /* 새 서버 탓으로 볼 실패 → 구글 서버로 다시. 그 밖(code·consent·budget·day·dev·betacap·slow·testday·pubcap·long·bad)은 결과 그대로 */
  /* nocode: 새 서버가 '코드 없는 방문자'를 받지 않을 때(일반 공개 꺼짐 · wk3 이전 서버) — 대표 기기 확인(oid)은 구글 서버만 하므로 구글 서버에 맡김(58 문서 1순위 Worker 전환, 12/12) */
  const RETRY = { fail: 1, net: 1, timeout: 1, server: 1, busy: 1, gone: 1, origin: 1, notfound: 1, nokey: 1, wk: 1, nocode: 1 };

  /** SSE 글 조각 나누기: buf(이어 붙인 글) → [{ ev, data }] + 남은 글 */
  function parseSSE(buf) {
    const out = []; let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i); buf = buf.slice(i + 2);
      let ev = 'message', data = '';
      block.split('\n').forEach(l => { if (l.indexOf('event:') === 0) ev = l.slice(6).trim(); else if (l.indexOf('data:') === 0) data += l.slice(5).trim(); });
      if (!data) continue;
      try { out.push({ ev, data: JSON.parse(data) }); } catch (e) {}
    }
    return { evs: out, rest: buf };
  }

  /** o: { url() → 새 서버 주소, ep() → 'worker'|'gas', gas(body) → Promise<구글 서버 응답>, fetch, now } */
  function create(o) {
    const F = o.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null), now = o.now || (() => Date.now());
    const st = { fails: 0, until: 0, last: '', n: { wk: 0, gas: 0, fb: 0 } };
    const wkOn = body => !!(o.ep && o.ep() === 'worker' && o.url && o.url() && F && body && (body.action === 'llm' || body.action === 'llmStatus' || body.action === 'webList') && now() >= st.until);

    async function viaWorker(body, h) {
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      let tFirst = setTimeout(() => ac && ac.abort(), body && body.action === 'webList' ? TOTAL_MS : body.action === 'llmStatus' ? STATUS_MS : FIRST_MS);   // 웹 매물 칸은 검색이 길어 첫 응답 제한 없이(전체 제한만)
      const tAll = setTimeout(() => ac && ac.abort(), TOTAL_MS);
      try {
        const res = await F(String(o.url()).replace(/\/+$/, '') + '/chat', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac ? ac.signal : undefined });
        const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '');
        if (ct.indexOf('text/event-stream') < 0) { clearTimeout(tFirst); const j = await res.json(); return j && typeof j === 'object' ? j : { ok: false, why: 'wk' }; }
        /* 흘려보내기 — 첫 글이 오면 첫 글 시간 제한은 끝 */
        const rd = res.body.getReader(), dec = new TextDecoder();
        let buf = '', done = null;
        for (;;) {
          const x = await rd.read();
          if (x.done) break;
          buf += dec.decode(x.value, { stream: true });
          const p = parseSSE(buf); buf = p.rest;
          for (const e of p.evs) {
            if (e.ev === 'meta') { clearTimeout(tFirst); if (h.onMeta) h.onMeta(e.data); }
            else if (e.ev === 'lead') { clearTimeout(tFirst); if (h.onLead) h.onLead(e.data.t || []); }
            else if (e.ev === 'd') { clearTimeout(tFirst); if (h.onDelta) h.onDelta(String(e.data.t || '')); }
            else if (e.ev === 'done') done = e.data;
          }
        }
        return done && typeof done === 'object' ? done : { ok: false, why: 'net' };
      } catch (e) { return { ok: false, why: /abort/i.test(String(e && (e.name || e.message))) ? 'timeout' : 'net' }; }
      finally { clearTimeout(tFirst); clearTimeout(tAll); }
    }

    /** post(body, h) — h: { onMeta, onLead, onDelta, onReset } (없어도 됨). 돌려줌: 구글 서버와 같은 모양 + via('wk'|'gas'|'gas-fb') */
    async function post(body, h) {
      h = h || {};
      if (!wkOn(body)) { st.n.gas++; const g = await o.gas(body); if (g && typeof g === 'object') g.via = g.via || 'gas'; return g; }
      let shown = false;
      const hh = { onMeta: h.onMeta, onLead: x => { shown = true; if (h.onLead) h.onLead(x); }, onDelta: x => { shown = true; if (h.onDelta) h.onDelta(x); } };
      const r = await viaWorker(body, hh);
      if (r && r.ok === false && RETRY[r.why]) {
        st.fails++; st.last = String(r.why); if (st.fails >= BREAK_N) st.until = now() + BREAK_MS;
        if (shown && h.onReset) h.onReset();
        st.n.fb++;
        const g = await o.gas(body);
        if (g && typeof g === 'object') { g.via = 'gas-fb'; g.wkWhy = st.last; }
        return g;
      }
      st.fails = 0; st.n.wk++;
      if (r && typeof r === 'object') r.via = 'wk';
      return r;
    }
    return { post, state: st, wkOn };
  }
  const API = { create, parseSSE, RETRY, FIRST_MS, STATUS_MS, BREAK_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ASTREAM = API;
})(typeof window !== 'undefined' ? window : globalThis);
