/* 내 비서 기억(동의한 사람만) — 화면 없음. 내 비서 화면·검색(mine/)·단지 비교(ask/)·관심 단지(watch.js)·길잡이(guide.js)·시험(tools/assistant-test.js)이 함께 써요.
   설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md 8장(대표 결정 2026-12-04 16:53 '동의 하에 기억').
   - 동의하지 않았으면(처음·거절·끔) note/add 는 아무것도 적지 않아요(바로 false).
   - 이 기기 안(localStorage 'jdj_amem')에만 저장해요. 서버로 보내지 않아요(이 파일에는 서버로 보내는 코드가 없어요).
   - 적는 것: 검색한 단지·지역, 비교한 단지(그때 공개 시세), 관심 단지에 넣은 단지, 내 집으로 저장한 단지(매수가 같은 금액은 적지 않음), 물어본 문장(가린 뒤).
     지번·이름·연락처는 적지 않아요. 종류마다 개수 상한(CAPS), 기간 상한(KEEP — 질문 30일, 나머지 180일)을 넘으면 오래된 것부터 지워요.
   - [기억 끄기] = 더 이상 적지 않고 기억한 것도 모두 지움. [전체 지우기] = 기억한 것만 지우고 동의는 그대로.
     관심 단지 목록·내 집(각 화면에서 직접 저장한 것)은 지우지 않아요 — 그건 그 화면에서 따로 관리해요.
   - note(비서가 기억한 내 상황 요약, 대표 12/15): {k:'note', id, f(sit 상황·goal 목표·budget 예산·대출 요약·date 중요한 날짜·pref 선호·topic 최근 상담 주제), t(≤80자), src(적은 날), d(날짜, 선택)}.
     사람이 직접 말한 것만 간단한 규칙(derive)으로 뽑고, 전화·메일·주민번호·계좌 모양은 지워요. 최대 40개·1년. 내 비서 화면에서 보고(list) 고치고(edit) 지울 수(remove) 있어요.
   window.JDJ_AMEM = { KEY, CAPS, KEEP, read, consent, allow, deny, off, clear, note, list, summary, add, mirror } */
(function (root) {
  'use strict';
  const KEY = 'jdj_amem';
  const CAPS = { search: 20, cmp: 10, watch: 30, own: 5, q: 20, area: 10, note: 40 };
  const DAY = 864e5, KEEP = { q: 30 * DAY, search: 180 * DAY, cmp: 180 * DAY, watch: 180 * DAY, own: 180 * DAY, area: 180 * DAY, note: 365 * DAY };
  const ISO = /^\d{4}-\d{2}-\d{2}$/, CODE = /^\d{5}$/;
  const txt = (s, n) => String(s == null ? '' : s).replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  /* 한 번 더 가리기(부르는 쪽이 이미 가렸어도): 전화·메일·주소·긴 숫자·동 호수 */
  function mask(t) {
    let s = txt(t, 120)
      .replace(/https?:\/\/\S+/gi, '[주소]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]')
      .replace(/\d{6}\s*-\s*\d{7}/g, '[번호]').replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]').replace(/\d{7,}/g, '[번호]')
      .replace(/\d+\s*동\s*\d+\s*호/g, '○동 ○호').replace(/\d{3,4}\s*호/g, '○호').replace(/\d+\s*-\s*\d+\s*(번지)?/g, '○번지').replace(/\d+\s*번지/g, '○번지');
    s = s.slice(0, 60).trim();
    return s.replace(/\[(주소|메일|번호|전화)\]|[\s○]/g, '').length < 2 ? '' : s;
  }
  /* 단지 이름: 실제 공개 실거래 단지 이름에 홑따옴표가 들어 있음(예: 루원시티SKLeaders') — 지우면 기억한 단지가 자기 거래와 안 맞아
     '이번 주 새 거래 없음'으로 보이던 것(12/22 가상 사용자 U36). 관심 단지 저장(watch-core)처럼 홑따옴표는 남기고 나머지 기호만 지움(화면은 늘 esc 로 그림) */
  const aptTxt = (s, n) => String(s == null ? '' : s).replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  /* 단지 한 곳: {code, dong, apt, band} 만(지번 없음) */
  function danji(d) {
    if (!d || typeof d !== 'object') return null;
    const o = { code: String(d.code || ''), dong: txt(d.dong, 20), apt: aptTxt(d.apt, 60), band: txt(d.band, 12) };
    return CODE.test(o.code) && o.apt ? o : null;
  }
  const did = d => [d.code, d.dong, d.apt, d.band].join('|');
  /* 기억 노트용 글: 가리는 게 아니라 지움(전화·메일·주민번호·계좌·주소 모양·긴 숫자) — 남은 글이 2자 미만이면 버림 */
  function scrub(t, n) {
    const s = txt(t, 300)
      .replace(/https?:\/\/\S+/gi, ' ').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' ')
      .replace(/\d{6}\s*-\s*[1-4]\d{6}/g, ' ').replace(/(?:\d[\s-]?){10,}/g, ' ')
      .replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, ' ').replace(/\d{2,6}-\d{2,6}-\d{2,8}/g, ' ').replace(/\d{7,}/g, ' ')
      .replace(/\d*\s*동\s*\d+\s*호/g, ' ').replace(/\d+\s*-\s*\d+\s*(번지)?/g, ' ').replace(/\d+\s*번지/g, ' ');
    const r = s.replace(/\s+/g, ' ').trim().slice(0, n || 80).trim();
    return r.replace(/[\s.,·-]/g, '').length < 2 ? '' : r;
  }
  const NOTE_F = { sit: '내 상황', goal: '목표', budget: '예산·대출', date: '중요한 날짜', pref: '선호', topic: '최근 상담' };
  /** 종류별 정리 → {k, id, …} 또는 null */
  function clean(k, x) {
    if (!x || typeof x !== 'object' || !CAPS[k]) return null;
    const at = Math.round(+x.at) || 0;
    if (k === 'search' || k === 'watch' || k === 'own') { const d = danji(x); return d ? Object.assign({ k, id: did(d), at }, d) : null; }
    if (k === 'area') { const g = String(x.g || ''), n = txt(x.n, 20); return CODE.test(g) ? { k, id: g, g, n, at } : null; }
    if (k === 'q') { const t = mask(x.t); return t ? Object.assign({ k, id: t, t, at }, x.ty === 1 ? { ty: 1 } : {}) : null; }   // ty 1 = 사람이 직접 적거나 말한 질문(guide.js TYPED)
    if (k === 'note') {
      const f = String(x.f || ''), t = scrub(x.t, 80), id = String(x.id || '').replace(/[^0-9A-Za-z가-힣|_-]/g, '').slice(0, 24);
      if (!NOTE_F[f] || !t || !id) return null;
      const o = { k, id, f, t, src: ISO.test(String(x.src || '')) ? String(x.src) : '', at };
      if (ISO.test(String(x.d || ''))) o.d = String(x.d);
      return o;
    }
    if (k === 'cmp') {
      const ds = (Array.isArray(x.ds) ? x.ds : []).map(d => { const o = danji(d); if (!o) return null; const p = Math.round(+d.p); o.p = isFinite(p) && p > 0 && p < 10000000 ? p : null; o.pa = /^\d{6}$/.test(String(d.pa || '')) ? String(d.pa) : ''; return o; }).filter(Boolean).slice(0, 3);
      if (ds.length < 2) return null;
      const u = /^\?k=[^<>"'\s]{1,600}$/.test(String(x.u || '')) ? String(x.u) : '';
      return { k, id: ds.map(did).sort().join('/'), ds, u, at };
    }
    return null;
  }
  const empty = () => ({ v: 1, on: '', no: '', it: [] });
  /** 저장 값 읽기(깨졌으면 빈 값) + 기간 지난 것·상한 넘은 것 거르기 */
  function parse(raw, now) {
    let j = null; try { j = JSON.parse(raw || 'null'); } catch (e) { j = null; }
    const o = empty();
    if (!j || typeof j !== 'object') return o;
    o.on = ISO.test(String(j.on || '')) ? String(j.on) : '';
    o.no = !o.on && ISO.test(String(j.no || '')) ? String(j.no) : '';
    if (!o.on) return o;                                   // 동의가 없으면 기억도 없음(남은 값이 있어도 버림)
    o.it = trim((Array.isArray(j.it) ? j.it : []).map(x => x && clean(x.k, x)).filter(Boolean), now);
    return o;
  }
  function trim(list, now) {
    now = now == null ? Date.now() : now;
    const seen = {}, cnt = {};
    return list.filter(x => x.at > 0 && x.at <= now + DAY && now - x.at < KEEP[x.k])
      .sort((a, b) => b.at - a.at)
      .filter(x => { const key = x.k + '\u0001' + x.id; if (seen[key]) return false; seen[key] = 1; cnt[x.k] = (cnt[x.k] || 0) + 1; return cnt[x.k] <= CAPS[x.k]; });
  }
  const g = (ls, k) => { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
  const put = (ls, o) => { try { if (!ls) return false; ls.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const read = (ls, now) => parse(g(ls, KEY), now);
  /** 'on'(동의) · 'no'(괜찮아요 — 기억 안 함) · ''(아직 묻지 않음) */
  function consent(ls) { const o = read(ls); return o.on ? 'on' : o.no ? 'no' : ''; }
  function allow(ls, today) { const o = read(ls); if (!o.on) { o.on = ISO.test(String(today || '')) ? today : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); o.no = ''; } return put(ls, o); }
  function deny(ls, today) { return put(ls, { v: 1, on: '', no: ISO.test(String(today || '')) ? today : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), it: [] }); }
  /** 기억 끄기: 동의 거둠 + 기억한 것 모두 지움 */
  function off(ls, today) { return deny(ls, today); }
  /** 전체 지우기: 기억한 것만 지움(동의는 그대로) */
  function clear(ls) { const o = read(ls); o.it = []; return put(ls, o); }
  /** 하나 적기 — 동의가 없으면 false(아무것도 적지 않음) */
  function note(ls, k, x, now) {
    now = now == null ? Date.now() : now;
    const o = read(ls, now); if (!o.on) return false;
    const c = clean(k, Object.assign({}, x, { at: now })); if (!c) return false;
    o.it = trim([c].concat(o.it), now);
    return put(ls, o);
  }
  const list = (ls, now) => read(ls, now).it;
  /** 비서가 기억한 내 상황 요약(최근 것부터) */
  const notes = (ls, now) => list(ls, now).filter(x => x.k === 'note');
  /** 고치기: 같은 번호의 글만 바꿔요(동의가 없거나 없는 번호면 false) */
  function edit(ls, id, text, now) {
    now = now == null ? Date.now() : now;
    const o = read(ls, now); if (!o.on) return false;
    const x = o.it.find(y => y.k === 'note' && y.id === id); if (!x) return false;
    const c = clean('note', Object.assign({}, x, { t: text, at: now })); if (!c) return false;
    o.it = trim([c].concat(o.it.filter(y => y !== x)), now);
    return put(ls, o);
  }
  /** 하나 지우기(종류·번호) */
  function remove(ls, k, id) { const o = read(ls); const n = o.it.length; o.it = o.it.filter(y => !(y.k === k && y.id === id)); return o.it.length !== n && put(ls, o); }
  /** 사람이 직접 한 말에서 간단한 규칙으로 상황·목표·예산·날짜·선호·주제 뽑기 → [{f, id, t}] (못 뽑으면 빈 목록). 원문은 남기지 않고 뽑은 짧은 글만 */
  function derive(text, today) {
    const s = txt(text, 300), out = [], add = (f, id, t, d) => { const c = scrub(t, 80); if (c) out.push(Object.assign({ f, id, t: c }, d ? { d } : {})); };
    let m;
    if (/무주택/.test(s)) add('sit', 'sit', '무주택'); else if (/(1|한)\s*주택|집이?\s*한\s*채/.test(s)) add('sit', 'sit', '1주택'); else if (/(2|두)\s*주택|다주택|집이?\s*두\s*채/.test(s)) add('sit', 'sit', '다주택');
    if (/갈아타|갈아탈|상급지/.test(s)) add('goal', 'goal', '갈아타기 계획'); else if (/내\s*집\s*마련|첫\s*집|처음\s*(집|내 집)|집\s*사려|집을\s*사/.test(s)) add('goal', 'goal', '내 집 마련'); else if (/투자|수익/.test(s) && /(집|아파트|부동산)/.test(s)) add('goal', 'goal', '투자');
    const bp = [];
    if ((m = /(?:현금|자기\s*자본|보유\s*현금)\s*(?:약|대략)?\s*([\d.,]+\s*(?:억|천|만)?\s*(?:원)?)/.exec(s))) bp.push('현금 약 ' + m[1].trim());
    if ((m = /(?:연봉|연\s*소득|소득)\s*(?:약|대략)?\s*([\d.,]+\s*(?:억|천|만)?\s*(?:원)?)/.exec(s))) bp.push('연봉 약 ' + m[1].trim());
    if ((m = /대출\s*(?:은|는|를|을)?\s*(?:약|최대)?\s*([\d.,]+\s*(?:억|천|만)\s*(?:원)?)/.exec(s))) bp.push('대출 ' + m[1].trim());
    if (bp.length) add('budget', 'budget', bp.join(' · '));
    [['역세권', /역세권|지하철\s*가까/], ['학군', /학군|초품아|학교\s*가까/], ['신축', /신축|새\s*아파트/], ['대단지', /대단지/], ['조용한 곳', /조용한/]].forEach(p => { if (p[1].test(s)) add('pref', 'pref|' + p[0], p[0]); });
    [['전세', /전세/], ['매매', /매매|시세|실거래/], ['청약', /청약/], ['세금', /세금|취득세|양도세|종부세/], ['대출', /대출|DSR|LTV/], ['재개발', /재개발|재건축/]].forEach(p => { if (p[1].test(s)) add('topic', 'topic|' + p[0], p[0] + ' 상담' + (today ? ' (' + today.slice(5).replace('-', '/') + ')' : '')); });
    if ((m = /(전세\s*만기|잔금(?:일)?|계약일?)[^\d]{0,6}(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s)) && today) {
      const mo = +m[2], da = +m[3], y = +today.slice(0, 4), ymd = (yy) => yy + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
      let d = ymd(y); if (d < today) d = ymd(y + 1);
      if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31 && !isNaN(Date.parse(d))) add('date', 'date|' + m[1].replace(/\s/g, '') + '|' + d.slice(5), m[1].replace(/\s/g, '') + ' ' + mo + '월 ' + da + '일', d);
    }
    return out.slice(0, 8);
  }
  /** 대화에서 뽑아 기억 노트에 적기(동의가 없으면 아무것도 안 함) → 적은 개수 */
  function learn(ls, text, now) {
    now = now == null ? Date.now() : now; const today = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
    if (!read(ls, now).on) return 0; let n = 0;
    derive(text, today).forEach(d => { if (note(ls, 'note', Object.assign({ src: today }, d), now)) n++; });
    return n;
  }
  /** 내 비서 계산용 요약: 단지(어디서 왔는지 kinds), 지역 코드, 비교, 질문 */
  function summary(ls, now) {
    const it = list(ls, now), dj = {}, areas = [], cmps = [], qs = [];
    it.forEach(x => {
      if (x.k === 'search' || x.k === 'watch' || x.k === 'own') { const d = dj[x.id] || (dj[x.id] = { code: x.code, dong: x.dong, apt: x.apt, band: x.band, kinds: [], at: x.at }); if (d.kinds.indexOf(x.k) < 0) d.kinds.push(x.k); }
      if (x.k === 'area' && areas.indexOf(x.g) < 0) areas.push(x.g);
      if (x.k === 'cmp') cmps.push({ ds: x.ds, u: x.u, at: x.at });
      if (x.k === 'q' && x.ty === 1) qs.push({ t: x.t, at: x.at });   // '최근 질문' 근거는 직접 적은 질문만(단추·원고 선택지로 보낸 글, ty 없는 예전 기록은 빼요 — 대표 12/10 08:16)
    });
    Object.keys(dj).forEach(id => { if (areas.indexOf(dj[id].code) < 0) areas.push(dj[id].code); });
    return { on: read(ls, now).on, danji: Object.keys(dj).map(id => dj[id]), areas: areas.slice(0, 10), cmps, qs };
  }
  /** 화면에서 부르는 짧은 길: window.localStorage 로 note(막혀 있으면 조용히 false) */
  function add(k, x) { let ls = null; try { ls = root.localStorage; } catch (e) { ls = null; } return note(ls, k, x); }

  /* ---------- 알림용 한 벌(IndexedDB) — 서비스 워커는 localStorage 를 못 읽어서, 알림 문장을 기기 안에서 만들 때 필요한 것만 ----------
     snap = {areas:[시·군·구 코드 ≤6], danji:[{code,dong,apt,band} ≤20], plans:[{id,d,k,g,t(날 이름)} ≤20], pv(미리 보기 주소로 열기), t} — 금액·질문·비교 주소는 넣지 않아요. 이 기기 안에만. */
  function snap(prefs, sum, plans, watch, pv, fl) {
    const areas = [], dj = [], seen = {};
    ((prefs && prefs.areas) || []).forEach(a => { if (a && CODE.test(String(a.g)) && areas.indexOf(a.g) < 0) areas.push(String(a.g)); });
    ((sum && sum.areas) || []).forEach(c => { if (CODE.test(String(c)) && areas.indexOf(c) < 0) areas.push(String(c)); });
    ((watch || []).concat((sum && sum.danji) || [])).forEach(d => { const o = danji(d); if (o && !seen[did(o)]) { seen[did(o)] = 1; dj.push(o); } });
    const pl = (plans || []).filter(p => p && ISO.test(String(p.d))).slice(0, 20).map(p => ({ id: txt(p.id, 20), d: p.d, k: String(p.k || '').slice(0, 10), g: CODE.test(String(p.g || '')) ? String(p.g) : '', t: txt(p.t, 30) }));
    /* f: 핫이슈 '나와 관련된 이유'용 표시만(내 집 있음·청약 가점·집 살 계획·고른 관심 주제) — 금액·주소·질문 문장은 넣지 않아요 */
    const f = {}; fl = fl || {};
    if (fl.own) f.own = 1; if (fl.buy) f.buy = 1; if (fl.cy != null && isFinite(+fl.cy)) f.cy = Math.round(+fl.cy);
    if (Array.isArray(fl.tp)) f.tp = fl.tp.filter(x => /^[a-z]{2,8}$/.test(String(x))).slice(0, 8);
    const out = { areas: areas.slice(0, 6), danji: dj.slice(0, 20), plans: pl, pv: pv ? 1 : 0, f, t: Date.now() };
    /* 맞춤형 비서톡(assets/asst-tailor.js — 스위치 ASST_TAILOR 켠 기기만): 내 집 단지(지번 없음, 5곳까지)와 이전 질문 '주제 이름'만(tax·loan … — 문장 없음). 이 기기 안에만 */
    if (fl.tl) {
      out.tl = 1;
      out.homes = (Array.isArray(fl.homes) ? fl.homes : []).map(danji).filter(Boolean).slice(0, 5);
      out.tq = (Array.isArray(fl.tq) ? fl.tq : []).filter(x => /^[a-z]{2,8}$/.test(String(x))).slice(0, 6);
    }
    return out;
  }
  function mirror(data) {
    return new Promise(res => {
      try {
        const rq = root.indexedDB.open('jdj_asst', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
        rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', 'readwrite'); if (data) tx.objectStore('kv').put(data, 'snap'); else tx.objectStore('kv').delete('snap'); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => { db.close(); res(false); }; } catch (e) { res(false); } };
        rq.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  }

  const API = { KEY, CAPS, KEEP, NOTE_F, mask, scrub, clean, trim, put, notes, edit, remove, derive, learn, parse, read, consent, allow, deny, off, clear, note, list, summary, add, snap, mirror };
  root.JDJ_AMEM = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
