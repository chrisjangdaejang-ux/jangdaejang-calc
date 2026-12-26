/* 내 비서 기록 계정 저장(카카오 회원이 별도로 동의한 경우만) — 내 비서 화면과 시험(tools/acct-sync-test.js)이 함께 써요.
   결정(대표 2026-12-15): 비회원은 지금처럼 기기 안에만. 카카오 로그인 회원이 이 기능을 따로 켜면 비서 기록이 '계정' 기준으로 관리돼 PC·휴대폰·기기 변경에도 이어져요.
   - 기본 꺼짐. 켜짐 표시는 이 기기(localStorage 'jdj_async')와 계정 저장 자료(asst.on)에 모두 남아요. 로그인 중이고 둘 다 켜져 있을 때만 서버와 주고받아요.
   - 옮기는 것(기기 칸 → 계정 칸):
       amem 찾아본 단지(search·watch·own; localStorage jdj_amem) → asst.dj · amem 지역(area) → asst.ar
       내 일정(jdj_asst_plan) → asst.pl · 맞춤 소식 설정 중 지역·주제(jdj_asst) → asst.pa
       비서 기억 노트(amem note — 비서가 기억한 내 상황 요약, 항목마다 ≤80자·최대 40개) → asst.nt  ※ 예산·대출 요약은 이 노트에만(직접 말한 것을 사람이 보고 고치고 지울 수 있음)
     내 집(jdj_myhome)·관심 단지 목록(jdj_watch)은 원래 로그인하면 계정(homes·favs)으로 맞춰지므로(assets/auth.js syncHomes·watch.js) 여기서 또 옮기지 않아요.
   - 옮기지 않는 것: 대화 원문(jdj_asst_thread), 물어본 문장(amem q), 비교 기록(amem cmp — 시세 금액이 들어 있음), 소득·현금·보증금 같은 금액, localStorage 원본.
   - 합치기 merge(): 같은 항목은 한 번만, 같은 항목이 둘 다 있으면 더 늦게 바꾼 쪽, 한 기기에서 지운 것은 '지움 기록'(30일)으로 남겨 다른 기기가 되살리지 않게.
   - 동의를 끄면 서버 사본을 바로 지워요(기기 안 기록은 그대로). 로그아웃하면 기기 기록은 두고 주고받기만 멈춰요. 탈퇴하면 서버가 회원 자료째 지워요(userDelete).
   - 대화 기록 계정 저장(대표 12/15, assets/hist-sync.js): 대화 동의(chat)를 끄면 서버의 대화 사본도 바로 지워요(histWipe — 못 지우면 표시 'jdj_hsync_wipe' 를 남겨 다음에 지움).
   window.JDJ_ASYNC */
(function (root) {
  'use strict';
  const KEY = 'jdj_async', WIPE = 'jdj_async_wipe';
  const CAP = { dj: 50, ar: 30, pl: 50, nt: 40 }, TOMB_MS = 30 * 864e5, DAY = 864e5;
  const ISO = /^\d{4}-\d{2}-\d{2}$/, CODE = /^\d{5}$/;
  const DJ_KINDS = { search: 1, watch: 1, own: 1 };
  const txt = (s, n) => String(s == null ? '' : s).replace(/[<>"'`\\=@\u0000-\u001F]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const need = (n, f) => { let m = root[n]; if (!m && typeof require !== 'undefined') { try { m = require(f); } catch (e) { m = null; } } return m || null; };
  const AM = () => need('JDJ_AMEM', './amem.js'), AS = () => need('JDJ_ASSIST', './assistant-core.js');
  const todayKST = ms => new Date((ms == null ? Date.now() : ms) + 9 * 3600e3).toISOString().slice(0, 10);

  /* ---------- 항목 모양(순수) ---------- */
  const djKey = x => [x.k, x.code, x.dong, x.apt, x.band].join('|');
  const keyOf = (sec, x) => sec === 'dj' ? djKey(x) : sec === 'ar' ? x.g : x.id;
  const NF = { sit: 1, goal: 1, budget: 1, date: 1, pref: 1, topic: 1 };
  const scr = t => { const a = AM(); return a && a.scrub ? a.scrub(t, 80) : txt(t, 80); };   // 전화·메일·주민번호·계좌 모양은 지움
  const planDup = x => [x.d, x.k, x.g, x.t].join('|');
  const atOf = (x, now) => { const v = Math.round(+x); return isFinite(v) && v > 0 && v <= now + DAY ? v : 0; };
  const ints = (v, max, lim) => (Array.isArray(v) ? v : []).map(Number).filter((n, i, z) => Math.floor(n) === n && n >= 0 && n < max && z.indexOf(n) === i).slice(0, lim);

  /** 허용한 칸만 남기기(금액·대화·그 밖의 칸은 모두 버림). 서버 cleanAsst 와 같은 규칙 */
  function sanitize(x, now) {
    now = now == null ? Date.now() : now; x = x && typeof x === 'object' ? x : {};
    const seen = {}, once = (s, k) => { const z = s + '\u0001' + k; if (seen[z]) return false; seen[z] = 1; return true; };
    const dj = (Array.isArray(x.dj) ? x.dj : []).map(o => {
      if (!o || typeof o !== 'object' || !DJ_KINDS[o.k]) return null;
      const r = { k: String(o.k), code: txt(o.code, 5), dong: txt(o.dong, 20), apt: txt(o.apt, 60), band: txt(o.band, 12), at: atOf(o.at, now) };
      return CODE.test(r.code) && r.apt && r.band && r.at ? r : null;
    }).filter(o => o && once('dj', djKey(o)));
    const ar = (Array.isArray(x.ar) ? x.ar : []).map(o => o && typeof o === 'object' && CODE.test(String(o.g)) && atOf(o.at, now) ? { g: String(o.g), n: txt(o.n, 20), at: atOf(o.at, now) } : null).filter(o => o && once('ar', o.g));
    const pl = (Array.isArray(x.pl) ? x.pl : []).map(o => {
      if (!o || typeof o !== 'object' || !ISO.test(String(o.d)) || !atOf(o.at, now)) return null;
      const id = txt(o.id, 20).replace(/[^0-9A-Za-z_-]/g, ''); if (!id || !o.k || !/^[a-z]{2,10}$/.test(String(o.k))) return null;
      const r = { id, d: String(o.d), k: String(o.k), g: CODE.test(String(o.g || '')) ? String(o.g) : '', n: txt(o.n, 30), t: txt(String(o.t || '').replace(/[\d\s.-]{7,}/g, ' '), 30), done: ints(o.done, 10, 10), at: atOf(o.at, now) };
      const rd = ints(o.rd, 400, 6); if (rd.length) r.rd = rd;
      return r;
    }).filter(o => o && once('pl', o.id));
    const nt = (Array.isArray(x.nt) ? x.nt : []).map(o => {
      if (!o || typeof o !== 'object' || !NF[String(o.f)] || !atOf(o.at, now)) return null;
      const id = String(o.id || '').replace(/[^0-9A-Za-z가-힣|_-]/g, '').slice(0, 24), t = scr(o.t); if (!id || !t) return null;
      const r = { id, f: String(o.f), t, src: ISO.test(String(o.src || '')) ? String(o.src) : '', at: atOf(o.at, now) };
      if (ISO.test(String(o.d || ''))) r.d = String(o.d);
      return r;
    }).filter(o => o && once('nt', o.id));
    let pa = null;
    if (x.pa && typeof x.pa === 'object' && atOf(x.pa.at, now)) {
      const s = {};
      const areas = (Array.isArray(x.pa.areas) ? x.pa.areas : []).map(a => a && typeof a === 'object' && CODE.test(String(a.g)) && txt(a.n, 30) ? { g: String(a.g), n: txt(a.n, 30), sd: txt(a.sd, 12) } : null).filter(a => a && !s[a.g] && (s[a.g] = 1)).slice(0, 3);
      const topics = (Array.isArray(x.pa.topics) ? x.pa.topics : []).map(String).filter((t, i, z) => /^[a-z]{2,8}$/.test(t) && z.indexOf(t) === i).slice(0, 7);
      pa = { areas, topics, at: atOf(x.pa.at, now) };
    }
    const sd = {};
    const del = (Array.isArray(x.del) ? x.del : []).map(o => o && typeof o === 'object' && /^(dj|ar|pl|nt)$/.test(String(o.k)) && atOf(o.at, now) && now - o.at <= TOMB_MS && String(o.id || '') && String(o.id).length <= 140 ? { k: String(o.k), id: String(o.id), at: atOf(o.at, now) } : null)
      .filter(o => o && !sd[o.k + '|' + o.id] && (sd[o.k + '|' + o.id] = 1));
    return { dj: dj.slice(0, 120), ar: ar.slice(0, 60), pl: pl.slice(0, 100), nt: nt.slice(0, 80), pa, del: del.slice(0, 200) };
  }

  /** 기기 쪽 값과 계정 쪽 값 합치기 → 새 값(순수). 상한: 단지 50·지역 30·일정 50. 지움 기록은 30일 */
  function merge(device, account, now) {
    now = now == null ? Date.now() : now;
    const D = sanitize(device, now), C = sanitize(account, now);
    const tomb = {};
    D.del.concat(C.del).forEach(t => { const k = t.k + '|' + t.id; if (!tomb[k] || tomb[k].at < t.at) tomb[k] = t; });
    const out = { dj: [], ar: [], pl: [], nt: [], pa: null, del: [] }, used = {};
    ['dj', 'ar', 'pl', 'nt'].forEach(sec => {
      const m = {};
      C[sec].concat(D[sec]).forEach(x => {                  // 같은 항목은 더 늦은 쪽(같으면 계정 쪽)
        const k = keyOf(sec, x); if (!m[k] || x.at > m[k].at) m[k] = x;
      });
      let list = Object.keys(m).map(k => m[k]).filter(x => {
        const t = tomb[sec + '|' + keyOf(sec, x)];
        if (t && t.at >= x.at) return false;                // 지운 뒤 다시 만든 게 아니면 되살리지 않음
        if (t) used[sec + '|' + keyOf(sec, x)] = 1;
        return true;
      });
      if (sec === 'pl') {                                   // 기기마다 따로 만든 같은 일정(날짜·종류·지역·이름 같음)은 하나로
        const d = {}; list.forEach(x => { const k = planDup(x); if (!d[k] || x.at > d[k].at) d[k] = x; }); list = Object.keys(d).map(k => d[k]);
      }
      list.sort((a, b) => b.at - a.at); list = list.slice(0, CAP[sec]);
      if (sec === 'pl') list.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
      out[sec] = list;
    });
    const pa = D.pa && (!C.pa || D.pa.at > C.pa.at) ? D.pa : (C.pa || D.pa);
    out.pa = pa || null;
    out.del = Object.keys(tomb).map(k => tomb[k]).filter(t => now - t.at <= TOMB_MS && !used[t.k + '|' + t.id]).sort((a, b) => b.at - a.at).slice(0, 100);
    return out;
  }
  /** 같은지 비교용 글(저장 시각 t 같은 건 빼고) */
  const canon = x => { const s = sanitize(x, Date.now() + DAY * 400); const f = a => a.slice().sort((p, q) => (keyOf('x', p) < keyOf('x', q) ? -1 : 1)); void f; return JSON.stringify({ dj: s.dj.slice().sort((a, b) => djKey(a) < djKey(b) ? -1 : 1), ar: s.ar.slice().sort((a, b) => a.g < b.g ? -1 : 1), pl: s.pl.slice().sort((a, b) => a.id < b.id ? -1 : 1), nt: s.nt.slice().sort((a, b) => a.id < b.id ? -1 : 1), pa: s.pa, del: s.del.slice().sort((a, b) => (a.k + a.id) < (b.k + b.id) ? -1 : 1) }); };

  /* ---------- 이 기기 상태 ---------- */
  const gj = (ls, k) => { try { const v = JSON.parse(ls.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  const sj = (ls, k, v) => { try { ls.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  function meta(ls) {
    const j = gj(ls, KEY) || {};
    return { on: ISO.test(String(j.on || '')) ? j.on : '', who: txt(j.who, 40), ids: Array.isArray(j.ids) ? j.ids.map(String).slice(0, 400) : [], sig: j.sig && typeof j.sig === 'object' ? j.sig : {}, psig: String(j.psig || ''), pat: +j.pat || 0, del: Array.isArray(j.del) ? j.del : [] };
  }
  const saveMeta = (ls, m) => sj(ls, KEY, m);
  /** 이 기기에서 동의했는지 */
  const isOn = ls => !!meta(ls).on;

  /** 이 기기의 비서 기록 읽기 → {A(합치기용), ids(지금 기기에 있는 항목 이름표), sig, psig, pat, amemOn} */
  function readDevice(ls, M, now) {
    now = now == null ? Date.now() : now;
    const am = AM(), as = AS(), out = { dj: [], ar: [], pl: [], nt: [], pa: null, del: [] }, ids = [], sig = {};
    const amemOn = !!(am && am.read(ls, now).on);
    if (amemOn) am.list(ls, now).forEach(x => {
      if (DJ_KINDS[x.k]) { const o = { k: x.k, code: x.code, dong: x.dong, apt: x.apt, band: x.band, at: x.at }; out.dj.push(o); ids.push('dj|' + djKey(o)); }
      else if (x.k === 'area') { out.ar.push({ g: x.g, n: x.n || '', at: x.at }); ids.push('ar|' + x.g); }
      else if (x.k === 'note') { out.nt.push({ id: x.id, f: x.f, t: x.t, src: x.src, d: x.d, at: x.at }); ids.push('nt|' + x.id); }
    });
    let psig = '', pat = 0;
    if (as) {
      const st = as.store(ls);
      as.loadPlans(st).forEach(p => {
        const o = { id: p.id, d: p.d, k: p.k, g: p.g, n: p.n, t: p.t, done: p.done, rd: p.rd }, s = JSON.stringify(o), old = M.sig[p.id];
        sig[p.id] = { s, at: old && old.s === s ? old.at : now };
        out.pl.push(Object.assign({ at: sig[p.id].at }, o)); ids.push('pl|' + p.id);
      });
      const pr = as.loadPrefs(st);
      if (as.hasPrefs(pr) && (pr.areas.length || pr.topics.length)) {
        const base = { areas: pr.areas, topics: pr.topics }; psig = JSON.stringify(base);
        pat = M.psig === psig && M.pat ? M.pat : (M.psig ? now : (Date.parse(pr.t + 'T00:00:00+09:00') || now));
        out.pa = Object.assign({ at: pat }, base);
      } else if (M.psig) { psig = ''; }
    }
    return { A: out, ids, sig, psig, pat, amemOn };
  }
  /** 이 기기에서 지운 것(지난 맞춤 뒤 있었는데 지금 없는 것) → 지움 기록 */
  function localDeleted(M, ids, now) {
    const have = {}; ids.forEach(i => { have[i] = 1; });
    const prev = {}; M.del.forEach(t => { if (t && now - t.at <= TOMB_MS) prev[t.k + '|' + t.id] = t; });
    M.ids.forEach(i => { if (have[i]) return; const p = i.indexOf('|'); const k = i.slice(0, p), id = i.slice(p + 1); if (!prev[k + '|' + id]) prev[k + '|' + id] = { k, id, at: now }; });
    return Object.keys(prev).map(k => prev[k]).filter(t => !have[t.k + '|' + t.id]);
  }

  /** 합친 값을 이 기기에 적기(동의가 없는 기억은 건드리지 않음). 바뀐 게 있으면 true */
  function applyDevice(ls, merged, now) {
    now = now == null ? Date.now() : now;
    const am = AM(), as = AS(); let changed = false;
    if (am && am.read(ls, now).on) {
      const mineK = x => DJ_KINDS[x.k] || x.k === 'area' || x.k === 'note', o = am.read(ls, now), others = o.it.filter(x => !mineK(x));
      const mine = [];
      merged.dj.forEach(x => { const c = am.clean(x.k, x); if (c) mine.push(c); });
      merged.ar.forEach(x => { const c = am.clean('area', { g: x.g, n: x.n, at: x.at }); if (c) mine.push(c); });
      merged.nt.forEach(x => { const c = am.clean('note', x); if (c) mine.push(c); });
      const before = JSON.stringify(o.it.filter(mineK).map(x => x.k + '|' + x.id + '|' + x.at).sort());
      const next = am.trim(others.concat(mine), now);
      const after = JSON.stringify(next.filter(mineK).map(x => x.k + '|' + x.id + '|' + x.at).sort());
      if (before !== after) { o.it = next; am.put(ls, o); changed = true; }
    }
    if (as) {
      const st = as.store(ls);
      const cur = as.loadPlans(st), nextPl = as.cleanPlans(merged.pl.map(p => ({ id: p.id, d: p.d, k: p.k, g: p.g, n: p.n, t: p.t, done: p.done, rd: p.rd })));
      if (JSON.stringify(cur) !== JSON.stringify(nextPl)) { as.savePlans(st, nextPl); changed = true; }
      if (merged.pa) {
        const pr = as.loadPrefs(st);
        const want = as.cleanPrefs(Object.assign({}, pr, { areas: merged.pa.areas, topics: merged.pa.topics, t: pr.t || todayKST(now) }));
        if (JSON.stringify([pr.areas, pr.topics]) !== JSON.stringify([want.areas, want.topics])) { as.savePrefs(st, want, todayKST(now)); changed = true; }
      }
    }
    return changed;
  }

  /* ---------- 서버와 주고받기 ---------- */
  const AU = () => root.JDJ_AUTH || null;
  const gateOn = () => { try { const C = root.JDJ_SITE || {}; const f = C.ACCT_SYNC_FROM ? Date.parse(C.ACCT_SYNC_FROM) : 0; if (C.ACCT_SYNC_LIVE === true && (!(f > 0) || Date.now() >= f)) return true; return root.localStorage.getItem('jdj_assistant_preview') === '1'; } catch (e) { return false; } };   // 처리방침 승인 전에는 운영자 미리 보기 기기만(config ACCT_SYNC_LIVE — 대표 승인 뒤 true)
  const live = () => { const a = AU(); return gateOn() && !!(a && a.on && a.on() && a.user && a.user()); };
  const who = () => { const a = AU(); const u = a && a.user && a.user(); return u ? txt(u.nick, 40) : ''; };

  /** 서버 사본이 있어야 하는데 지우지 못한 게 남아 있으면 지움(로그인 중일 때만) */
  function wipePending(ls) {
    try { if (!ls.getItem(WIPE)) return Promise.resolve(false); } catch (e) { return Promise.resolve(false); }
    if (!live()) return Promise.resolve(false);
    return AU().update(d => { d.asst = {}; if (d.cs && d.cs.at) d.cs.asst = ''; }).then(() => { try { ls.removeItem(WIPE); const j = gj(ls, CS); if (j) { j.asst = ''; sj(ls, CS, j); } } catch (e) {} return true; }).catch(() => false);
  }
  /** 서버와 한 번 맞추기. 로그인·동의 둘 다 있을 때만 서버에 요청해요 → {ok, state, changed} */
  function sync(ls, opt) {
    opt = opt || {}; const now = opt.now == null ? Date.now() : opt.now;
    let M = meta(ls);
    if (!M.on) return wipePending(ls).then(() => ({ ok: true, state: 'off' }));
    if (!live()) return Promise.resolve({ ok: true, state: 'loggedout' });
    if (M.who && M.who !== who()) { saveMeta(ls, Object.assign(meta(ls), { on: '', ids: [], sig: {}, psig: '', pat: 0, del: [] })); return Promise.resolve({ ok: true, state: 'otheruser' }); }
    return AU().load(true).then(st => {
      const acc = (st && st.data && st.data.asst) || {};
      if (!opt.first && !ISO.test(String(acc.on || ''))) {            // 다른 기기·화면에서 동의를 거둠(또는 다른 계정) → 이 기기도 끔
        saveMeta(ls, Object.assign(meta(ls), { on: '', ids: [], sig: {}, psig: '', pat: 0, del: [] }));
        return { ok: true, state: 'remoteoff' };
      }
      M = meta(ls);
      const D = readDevice(ls, M, now);
      const dev = Object.assign({}, D.A, { del: localDeleted(M, D.ids, now) });
      const merged = merge(dev, ISO.test(String(acc.on || '')) ? acc : {}, now);
      const need = !ISO.test(String(acc.on || '')) || canon(merged) !== canon(acc);
      const finish = () => {
        const changed = applyDevice(ls, merged, now);
        const D2 = readDevice(ls, M, now);
        saveMeta(ls, { v: 1, on: M.on, who: M.who, ids: D2.ids, sig: D2.sig, psig: D2.psig, pat: D2.pat, del: merged.del });
        return { ok: true, state: 'synced', changed, pushed: need };
      };
      if (!need) return finish();
      return AU().update(d => { d.asst = Object.assign({ v: 1, on: M.on, t: now }, merged); }).then(finish);
    }).catch(e => ({ ok: false, state: 'error', err: e && e.message }));
  }
  /** 켜기: 이 기기 + 계정에 동의 표시 → 기기 기록을 계정과 합쳐 저장 */
  function enable(ls, opt) {
    opt = opt || {}; const now = opt.now == null ? Date.now() : opt.now;
    if (!live()) return Promise.resolve({ ok: false, state: 'loggedout' });
    const prev = meta(ls);
    saveMeta(ls, { v: 1, on: todayKST(now), who: who(), ids: [], sig: {}, psig: '', pat: 0, del: [] });
    try { ls.removeItem(WIPE); } catch (e) {}
    return sync(ls, { now, first: true }).then(r => {
      if (!r.ok) { saveMeta(ls, prev); return r; }
      const today = todayKST(now);                           // 계정·기기 동의 기록에도 '비서 기록 저장 동의' 날짜
      const j = gj(ls, CS) || {}; putCs(ls, Object.assign({}, j, { v: j.v || CS_OLD, at: j.at || today, asst: today }));   // 가입 동의를 아직 안 한 회원이면 옛 판(v1)으로 남겨 동의 화면을 한 번 더 보여 줌
      return AU().update(d => { d.cs = Object.assign({ v: CS_OLD, at: today, chat: '' }, d.cs || {}, { asst: today }); }).then(() => r, () => r);
    });
  }
  /** 끄기: 이 기기 표시를 끄고 서버 사본을 바로 지움(기기 안 기록은 그대로). 서버에 못 닿으면 다음에 로그인할 때 지움 */
  function disable(ls) {
    saveMeta(ls, { v: 1, on: '', who: '', ids: [], sig: {}, psig: '', pat: 0, del: [] });
    try { ls.setItem(WIPE, '1'); } catch (e) {}
    return wipePending(ls).then(ok => ({ ok: true, state: 'off', wiped: ok }));
  }
  /** 탈퇴·계정 전환 때 이 기기 표시 모두 지움(기기 안 기록은 그대로) */
  function forget(ls) { try { ls.removeItem(KEY); ls.removeItem(WIPE); ls.removeItem('jdj_async_cs'); ls.removeItem('jdj_hsync'); ls.removeItem(HW); } catch (e) {} }

  /* ---------- 화면 쪽 이음: 기기 기록이 바뀌면 잠시 뒤 맞추기 ---------- */
  const WATCH = ['jdj_amem', 'jdj_asst', 'jdj_asst_plan'];
  function watch(ls, opt) {
    opt = opt || {}; let last = WATCH.map(k => { try { return ls.getItem(k); } catch (e) { return null; } }).join('\u0001'), t = null, busy = false;
    const run = () => { if (busy) return; busy = true; sync(ls).then(r => { busy = false; if (r.changed && opt.onApplied) opt.onApplied(r); if (r.state === 'remoteoff' && opt.onOff) opt.onOff(r); }); };
    const tick = () => {
      if (!meta(ls).on) return;
      const cur = WATCH.map(k => { try { return ls.getItem(k); } catch (e) { return null; } }).join('\u0001');
      if (cur !== last) { last = cur; clearTimeout(t); t = setTimeout(run, 2500); }
    };
    const iv = setInterval(tick, 4000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
    return { stop() { clearInterval(iv); clearTimeout(t); }, run, mark() { last = WATCH.map(k => { try { return ls.getItem(k); } catch (e) { return null; } }).join('\u0001'); } };
  }

  /* ---------- 가입 동의(첫 카카오 로그인 때 한 번 — 대표 12/15, 12/26 화면 개편): 계정(서버 cs)과 이 기기('jdj_async_cs')에 문구 판·날짜와 함께 남김
     판 v2(12/26) = [필수] 만 14세 이상 + [필수] 서비스 이용약관 + [필수] 개인정보 수집·이용을 각각 체크해 동의(at = 필수 동의일, age = 만 14세 이상 확인일) · 선택 asst·chat·mk = 각 동의일('' = 안 함).
     v1(12/15) = 필수 '회원 서비스 이용' 한 줄이던 옛 화면 → 다음 방문 때 새 화면을 한 번 더 보여 줌(전에 고른 선택 항목은 미리 체크) ---------- */
  const CS = 'jdj_async_cs', CS_VER = 'v2', CS_OLD = 'v1';
  const verN = v => { const m = /^v(\d{1,2})$/.exec(String(v || '')); return m ? +m[1] : 0; };
  const csCur = j => !!(j && ISO.test(String(j.at || '')) && verN(j.v) >= verN(CS_VER));   // 지금 판으로 필수 동의까지 받은 기록인가
  const ls0 = () => { try { return root.localStorage; } catch (e) { return null; } };
  /** 이 기기에 남은 동의 기록 → {known, v, at, asst(비서 기록 계정 저장), chat(대화 기록 계정 저장), asstAt, chatAt} */
  function consent(ls) {
    ls = ls || ls0(); const j = (ls && gj(ls, CS)) || {};
    return { known: ISO.test(String(j.at || '')), mine: !!j.who && j.who === who(), cur: csCur(j), v: String(j.v || ''), at: String(j.at || ''), asst: ISO.test(String(j.asst || '')), chat: ISO.test(String(j.chat || '')), mk: ISO.test(String(j.mk || '')), age: ISO.test(String(j.age || '')), asstAt: ISO.test(String(j.asst || '')) ? j.asst : '', chatAt: ISO.test(String(j.chat || '')) ? j.chat : '', mkAt: ISO.test(String(j.mk || '')) ? j.mk : '' };
  }
  const putCs = (ls, rec) => sj(ls, CS, Object.assign({ v: CS_OLD, at: '', age: '', asst: '', chat: '', mk: '', who: who() }, rec, { who: who() }));

  /* ---------- 대화 기록 서버 사본 지우기(새 AI 상담 서버 /hist/wipe — 세션만 확인, 동의를 끈 뒤에도 가능) ---------- */
  const HW = 'jdj_hsync_wipe', WKRE = /^https:\/\/[a-z0-9.-]+\.workers\.dev$/;
  const sessOf = ls => { const j = ls && gj(ls, 'jdj_auth'); return j && /^[0-9a-f]{64}$/.test(String(j.s || '')) ? String(j.s) : ''; };
  const wkUrl = opt => { const u = String(opt && opt.url ? opt.url() : ((root.JDJ_SITE || {}).AI_WORKER_URL || '')).replace(/\/+$/, ''); return WKRE.test(u) ? u : ''; };
  /** 서버에 저장된 내 대화 기록 지우기. 못 지우면(로그아웃·연결 안 됨) 표시를 남겨 다음에 로그인할 때 지움 → {ok, state, wiped} */
  function histWipe(ls, opt) {
    opt = opt || {};
    try { ls.setItem(HW, who() || '1'); ls.removeItem('jdj_hsync'); } catch (e) {}
    const F = opt.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null), s = sessOf(ls), u = wkUrl(opt);
    if (!F || !s || !u) return Promise.resolve({ ok: true, state: s ? 'nonet' : 'loggedout', wiped: false });
    return Promise.resolve().then(() => F(u + '/hist/wipe', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ s }) }))
      .then(r => r.json()).then(j => { const ok = !!(j && j.ok); if (ok) { try { ls.removeItem(HW); } catch (e) {} } return { ok: true, state: ok ? 'wiped' : 'retry', wiped: ok }; })
      .catch(() => ({ ok: true, state: 'retry', wiped: false }));
  }
  /** 지우지 못한 표시가 남아 있으면 지우기(로그인 중일 때만) */
  function histWipePending(ls, opt) {
    let f = ''; try { f = ls ? String(ls.getItem(HW) || '') : ''; } catch (e) { f = ''; }
    if (!f || !live()) return Promise.resolve(false);
    if (f !== '1' && f !== who()) { try { ls.removeItem(HW); } catch (e) {} return Promise.resolve(false); }   // 다른 사람이 로그인한 기기 — 남의 계정 사본을 지우지 않음
    return histWipe(ls, opt).then(r => !!r.wiped);
  }
  /** 이 기기의 대화 동의 표시만 맞추기(서버 기록은 건드리지 않음 — 다른 기기에서 바꾼 동의를 따라갈 때) */
  function syncChatLocal(ls, date) {
    ls = ls || ls0(); if (!ls) return false;
    const j = gj(ls, CS); if (!j) return false;
    const want = ISO.test(String(date || '')) ? String(date) : '';
    if ((ISO.test(String(j.chat || '')) ? j.chat : '') === want) return false;
    return putCs(ls, Object.assign({}, j, { chat: want }));
  }
  /** 지금 판(v2)으로 아직 동의를 받지 않은 회원인가(로그인 중일 때만 서버 확인, 이 기기에 지금 판 기록이 있으면 요청 없음).
      옛 판(v1) 기록만 있으면 true — 이 기기 기록은 서버 것으로 맞춰 두어 새 화면이 전에 고른 선택 항목을 미리 체크할 수 있게 함 */
  function needsConsent(ls) {
    ls = ls || ls0();
    if (!live()) return Promise.resolve(false);
    const j = ls && gj(ls, CS);
    if (csCur(j) && j.who === who()) return Promise.resolve(false);
    return AU().load(true).then(st => {
      const cs = st && st.data && st.data.cs;
      if (cs && ISO.test(String(cs.at || ''))) { if (ls) putCs(ls, cs); return !csCur(cs); }
      return true;
    }).catch(() => false);
  }
  /** 동의 저장({age, tos, pp: 필수 세 가지 — 모두 true 여야 저장, asst, chat, mk: 선택 켬/끔}). 선택 항목을 거절해도 ok — 로그인은 막히지 않음. 서버가 안 되면 ok:false(화면은 그대로 진행) */
  function saveConsent(ls, v, opt) {
    ls = ls || ls0(); v = v || {}; opt = opt || {}; const now = opt.now == null ? Date.now() : opt.now, today = todayKST(now);
    if (!live()) return Promise.resolve({ ok: false, state: 'loggedout' });
    if (v.age !== true || v.tos !== true || v.pp !== true) return Promise.resolve({ ok: false, state: 'noreq' });   // 필수 세 가지에 동의하지 않으면 기록하지 않음(다음에 다시 물어봄)
    const hadChat = consent(ls).chat;
    const rec = { v: CS_VER, at: today, age: today, asst: v.asst ? today : '', chat: v.chat ? today : '', mk: v.mk ? today : '' };   // mk: 혜택·이벤트(광고성) 알림 수신 동의일
    return AU().update(d => { d.cs = rec; }).then(() => {
      putCs(ls, rec);
      if (hadChat && !v.chat) histWipe(ls, opt);   // 대화 기록 동의를 거둠 → 서버 사본도 바로 지움(기다리지 않음)
      if (v.asst) return enable(ls, opt);
      return meta(ls).on ? disable(ls) : { ok: true, state: 'off' };
    }).then(r => ({ ok: r.ok !== false, state: r.state, consent: consent(ls) })).catch(e => ({ ok: false, state: 'error', err: e && e.message }));
  }
  /** 대화 기록 계정 저장 동의만 바꾸기(설정 화면) — 동의 표시만 남김, 실제 대화 동기화는 따로 */
  function setChat(ls, on, opt) {
    ls = ls || ls0(); const today = todayKST(opt && opt.now);
    if (!live()) return Promise.resolve({ ok: false, state: 'loggedout' });
    return AU().update(d => { d.cs = Object.assign({ v: CS_OLD, at: today, asst: '' }, d.cs || {}, { chat: on ? today : '' }); }).then(() => { const j = gj(ls, CS) || {}; putCs(ls, Object.assign({}, j, { v: j.v || CS_OLD, at: j.at || today, chat: on ? today : '' })); if (on) { try { ls.removeItem(HW); } catch (e) {} return { ok: true, consent: consent(ls) }; } return histWipe(ls, opt).then(w => ({ ok: true, consent: consent(ls), wiped: w.wiped, wipe: w.state })); }).catch(e => ({ ok: false, err: e && e.message }));
  }

  /** 선택 항목 표시 하나만 바꾸기(내 계정 [동의 관리] — k: 'mk' 혜택·이벤트 알림 · 'asst' 비서 기록 표시). 실제 비서 기록 저장 켜기·끄기는 enable/disable 이 따로 함 */
  function setMark(ls, k, on, opt) {
    ls = ls || ls0(); const today = todayKST(opt && opt.now);
    if (k !== 'mk' && k !== 'asst') return Promise.resolve({ ok: false, state: 'badkey' });
    if (!live()) return Promise.resolve({ ok: false, state: 'loggedout' });
    const val = on ? today : '';
    return AU().update(d => { const c = Object.assign({ v: CS_OLD, at: today, asst: '', chat: '', mk: '' }, d.cs || {}); c[k] = val; d.cs = c; })
      .then(() => { const j = gj(ls, CS) || {}; const r = Object.assign({}, j, { v: j.v || CS_OLD, at: j.at || today }); r[k] = val; putCs(ls, r); return { ok: true, consent: consent(ls) }; })
      .catch(e => ({ ok: false, err: e && e.message }));
  }

  const API = { CS_VER, consent, setMark, needsConsent, saveConsent, setChat, KEY, WIPE, CAP, TOMB_MS, sanitize, merge, canon, meta, isOn, readDevice, localDeleted, applyDevice, sync, enable, disable, forget, watch, wipePending, histWipe, histWipePending, syncChatLocal };
  root.JDJ_ASYNC = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
