/* 대화 기록 계정 저장(Cloudflare Durable Object, 무료 요금제 SQLite 저장소) — 대표 2026-12-15 결정.
   '대화 기록을 내 계정에 저장'에 동의한 카카오 회원만, 내 비서 대화를 PC·휴대폰·새 휴대폰에서 이어 봐요. 비회원·미동의는 기기 안에만(assets/asst-thread.js).
   - 회원 한 명 = 저장소 하나(idFromName('chat|' + 회원 해시)). 회원 해시는 구글 서버 chatAuth(agent-backend.gs v143)가 만든 값 — 카카오 회원번호가 아님.
   - 인증: 화면이 보낸 로그인 세션(jdj_auth 의 64자)을 구글 서버 chatAuth 로 확인(매번) + 동의일이 있어야 보내기·받기. 지우기(wipe)는 동의를 끈 뒤에도 해야 해서 세션만 확인.
   - 저장 전 가리기: 주민번호·카드·계좌·전화·메일·긴 번호(구글 서버 cleanAsst 노트·aiMask 와 같은 규칙, 날짜 2026-12-15 모양은 그대로). 글 4000자·카드 8KB 넘으면 자름/뺌.
   - 상한·기간: 최근 1000개 · 메시지는 2년 · 365일 동안 보내기·받기가 없으면 통째로 삭제(저장소 알람).
   - 받기 순서 번호(seq): 보낸(수정 포함) 순서대로 올라가는 숫자(시각 기반이라 지운 뒤 새로 시작해도 이전 기기의 번호보다 작아지지 않음).
   - 원문은 console·로그에 남기지 않음. */
import { DurableObject } from 'cloudflare:workers';
import { sha256hex } from './sha256.js';

export const HIST = { TEXT: 4000, CARD: 8192, KEEP: 1000, PUSH_MAX: 200, PULL_MAX: 300, BODY_MAX: 700000, DAY: 864e5, OLD: 730 * 864e5, IDLE: 365 * 864e5, SWEEP: 7 * 864e5, TOUCH: 3600e3, AUTH_NEG: 60e3 };
const ID_RE = /^[0-9A-Za-z가-힣:_.,|\-]{1,200}$/, ROLES = { u: 1, a: 1, bot: 1 };

/* ---------- 가리기(글만 — 줄바꿈은 그대로) ---------- */
export function maskChat(text) {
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
/** 한 줄 정리 → { id, at, role, text, card(JSON 글|null) } | null(받지 않음) */
export function cleanMsg(m, now) {
  now = now == null ? Date.now() : now;
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !ID_RE.test(m.id) || !ROLES[m.role]) return null;
  const at = Math.round(Number(m.at));
  if (!isFinite(at) || at <= 0 || at > now + HIST.DAY || at < now - HIST.OLD) return null;
  const text = maskChat(String(m.text == null ? '' : m.text).slice(0, HIST.TEXT * 3)).slice(0, HIST.TEXT);
  let card = null;
  if (m.card != null && typeof m.card === 'object') { try { const js = JSON.stringify(maskDeep(m.card, 0)); if (js && js.length <= HIST.CARD) card = js; } catch (e) { card = null; } }
  if (!text.trim() && !card) return null;
  return { id: m.id, at, role: String(m.role), text, card };
}

/* ---------- 저장소(회원 한 명) ---------- */
export class ChatStore extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.sql = ctx.storage.sql; this.ready = false; }
  init() {
    if (this.ready) return;
    this.sql.exec('CREATE TABLE IF NOT EXISTS msgs(id TEXT PRIMARY KEY, at INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, card TEXT, seq INTEGER NOT NULL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS msgs_seq ON msgs(seq)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS msgs_at ON msgs(at)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v INTEGER NOT NULL)');
    this.ready = true;
  }
  getMeta(k) { const r = this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray(); return r.length ? Number(r[0].v) : 0; }
  setMeta(k, v) { this.sql.exec('INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v); }
  async ensureAlarm(now) { try { if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(now + HIST.SWEEP); } catch (e) {} }
  /** 보내기: 정리해서 같은 id 는 덮어쓰기. 돌려줌 { n 받은 개수, cur 마지막 순서 번호 } */
  async push(list, now, j) {
    now = now == null ? Date.now() : now; this.init();
    if (this.isGone(now, j)) return { n: 0, cur: 0, gone: true };
    if (Number(j) > this.getMeta('gen')) this.setMeta('gen', Number(j));     // 이 자료를 쓴 회원의 가입 시각(가장 늦은 것)
    const seen = {}, rows = [];
    (Array.isArray(list) ? list.slice(0, HIST.PUSH_MAX) : []).forEach(m => { const c = cleanMsg(m, now); if (c && !seen[c.id]) { seen[c.id] = 1; rows.push(c); } });
    let seq = this.getMeta('seq');
    this.ctx.storage.transactionSync(() => {
      rows.forEach(c => {
        seq = Math.max(seq + 1, now);
        this.sql.exec('INSERT INTO msgs(id, at, role, text, card, seq) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET at = excluded.at, role = excluded.role, text = excluded.text, card = excluded.card, seq = excluded.seq', c.id, c.at, c.role, c.text, c.card, seq);
      });
      if (rows.length) {
        this.setMeta('seq', seq);
        this.sql.exec('DELETE FROM msgs WHERE at < ?', now - HIST.OLD);
        const n = Number(this.sql.exec('SELECT COUNT(*) AS n FROM msgs').toArray()[0].n);
        if (n > HIST.KEEP) this.sql.exec('DELETE FROM msgs WHERE id IN (SELECT id FROM msgs ORDER BY at DESC, seq DESC LIMIT -1 OFFSET ?)', HIST.KEEP);
      }
      this.setMeta('touch', now);
    });
    await this.ensureAlarm(now);
    return { n: rows.length, cur: seq };
  }
  /** 받기: 순서 번호가 since 보다 큰 것을 300개까지(more=true 면 같은 방법으로 다음 쪽). since 가 서버 번호보다 크면(지운 뒤 새로 시작) 처음부터 */
  async pull(since, now, j) {
    now = now == null ? Date.now() : now; this.init();
    if (this.isGone(now, j)) return { msgs: [], next: 0, more: false, cur: 0, gone: true };
    let s = Math.max(0, Math.floor(Number(since) || 0));
    const cur = this.getMeta('seq');
    if (s > cur) s = 0;
    const rows = this.sql.exec('SELECT id, at, role, text, card, seq FROM msgs WHERE seq > ? ORDER BY seq LIMIT ?', s, HIST.PULL_MAX + 1).toArray();
    const more = rows.length > HIST.PULL_MAX; if (more) rows.length = HIST.PULL_MAX;
    const msgs = rows.map(r => { const o = { id: r.id, at: Number(r.at), role: r.role, text: r.text }; if (r.card) { try { o.card = JSON.parse(r.card); } catch (e) {} } return o; });
    const next = rows.length ? Number(rows[rows.length - 1].seq) : s;
    if (now - this.getMeta('touch') > HIST.TOUCH) { this.setMeta('touch', now); await this.ensureAlarm(now); }
    return { msgs, next, more, cur };
  }
  /** 탈퇴 표시가 있으면 그 전에 가입한 인증(늦게 도착한 요청 포함)의 보내기·받기를 막음. 탈퇴 뒤 다시 가입한 사람(가입 시각 j 가 더 늦음)은 바로 씀 */
  isGone(now, j) { const g = this.getMeta('gone'); return g > 0 && now - g < HIST.DAY && !(Number(j) > g); }
  /** 조사용: 대화 개수만(글·시각·번호를 돌려주지 않음). 아무것도 만들거나 바꾸지 않음(init 을 부르지 않음) */
  async count() {
    const has = t => this.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", t).toArray().length > 0;
    return { n: has('msgs') ? Number(this.sql.exec('SELECT COUNT(*) AS n FROM msgs').toArray()[0].n) : 0, gone: has('meta') && this.sql.exec("SELECT v FROM meta WHERE k = 'gone'").toArray().length > 0 };
  }
  /** 회원 탈퇴(at = 탈퇴 시각): 그때까지의 자료를 통째로 지우고 '탈퇴' 표시만 남김(하루 뒤 알람이 지움). 다시 불러도 같음.
      탈퇴 뒤 다시 가입한 사람의 자료가 이미 있으면(가입 시각이 at 보다 늦음) 늦게 온 옛 일감이라 건드리지 않음 */
  async purge(at) {
    at = Number(at) > 0 ? Number(at) : Date.now(); this.init();
    if (this.getMeta('gen') > at) return { ok: true, n: 0, newer: true };
    const g = Math.max(at, this.getMeta('gone')); await this.wipeAll();
    this.init(); this.setMeta('gone', g); await this.ctx.storage.setAlarm(Date.now() + HIST.DAY);
    return { ok: true, n: Number(this.sql.exec('SELECT COUNT(*) AS n FROM msgs').toArray()[0].n) };
  }
  async wipeAll() { try { await this.ctx.storage.deleteAlarm(); } catch (e) {} await this.ctx.storage.deleteAll(); this.ready = false; }
  /** 이 회원 저장소 통째로 삭제(본인이 '지우기'·동의 끔). j = 누른 사람의 가입 시각 — 탈퇴 전 로그인이면 거절(다시 가입한 사람의 새 대화를 지우지 않게) */
  async wipe(j) {
    const now = Date.now(); this.init(); if (this.isGone(now, j) || (Number(j) > 0 && Number(j) < this.getMeta('gen'))) return { ok: false, gone: true };
    const g = this.getMeta('gone'), gen = this.getMeta('gen'); await this.wipeAll();
    if (g > 0 && now - g < HIST.DAY) { this.init(); this.setMeta('gone', g); if (gen) this.setMeta('gen', gen); await this.ctx.storage.setAlarm(now + HIST.DAY); }
    return { ok: true };
  }
  /** 주 1번: 365일 동안 보내기·받기가 없으면 통째로 삭제 · 아니면 2년 지난 메시지만 지움 */
  async alarm() {
    const now = Date.now(); this.init();
    const t = this.getMeta('touch');
    if (!t || now - t > HIST.IDLE) { await this.wipeAll(); return; }
    this.sql.exec('DELETE FROM msgs WHERE at < ?', now - HIST.OLD);
    try { await this.ctx.storage.setAlarm(now + HIST.SWEEP); } catch (e) {}
  }
}

/* ---------- 인증(구글 서버 chatAuth, 매번) ---------- */
const AC = new Map();   // 열쇠(세션 해시) → { u, chat, exp } | { neg:1, why, exp } — 이 서버 메모리(여러 곳이면 곳마다 따로)
export function authCacheClear() { AC.clear(); }
export async function authOf(env, s, now) {
  now = now == null ? Date.now() : now;
  if (!/^[0-9a-f]{64}$/.test(String(s || ''))) return { ok: false, why: 'auth' };
  const k = sha256hex('hs|' + s), c = AC.get(k);
  if (c && c.exp > now) return { ok: false, why: c.why };   // '로그인 아님'만 1분 기억. '로그인됨'은 기억하지 않고 매번 구글 서버에 물음 — 탈퇴·로그아웃·동의 끔이 모든 기기에서 바로 통하게(두 서버가 끊기면 저장·받기도 멈춤)
  if (!env.GAS_URL) return { ok: false, why: 'gas' };
  let j = null;
  try {
    const r = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'chatAuth', s: s }), redirect: 'follow', signal: AbortSignal.timeout(12000) });
    j = await r.json();
  } catch (e) { return { ok: false, why: 'gas' }; }
  if (j && j.ok && /^[0-9a-f]{32}$/.test(String(j.u || ''))) {
    return { ok: true, u: String(j.u), chat: /^\d{4}-\d{2}-\d{2}$/.test(String(j.chat || '')) ? String(j.chat) : '', j: Number(j.j) || 0 };
  }
  if (j && j.code === 'auth') { if (AC.size > 2000) AC.delete(AC.keys().next().value); AC.set(k, { neg: 1, why: 'auth', exp: now + HIST.AUTH_NEG }); return { ok: false, why: 'auth' }; }
  return { ok: false, why: 'gas' };
}

/** 구글 서버가 알려 준 탈퇴 회원(해시)의 대화 기록 지우기 → 지운 것을 확인한 해시만 돌려줌(못 지우면 다음 10분에 다시) */
export async function purgeGone(env, list) {
  const done = []; if (!env.CHATS) return done;
  for (const x of (Array.isArray(list) ? list : []).slice(0, 20)) {
    const u = String((x && x.u) || ''), at = Number(x && x.at); if (!/^[0-9a-f]{32}$/.test(u) || !(at > 0)) continue;
    try { const r = await env.CHATS.get(env.CHATS.idFromName('chat|' + u), { locationHint: env.LEDGER_HINT || 'apac' }).purge(at); if (r && r.ok && r.n === 0) done.push({ u: u, at: at }); } catch (e) {}
  }
  return done;
}

/** 대화 기록 조사(지우지 않음): 저장소 번호(ids, Cloudflare 목록) 가운데 지금 회원 것이 아닌 것의 개수만.
    live 지금 회원 · doing 탈퇴 처리 중 · left 대화가 남은 회원 없는 저장소(msgs = 그 대화 줄 수) · mark 대화 없이 탈퇴 표시만 · empty 비어 있음 · bad 못 읽음 */
export async function auditChats(env, ids, L) {
  const o = { live: 0, doing: 0, left: 0, msgs: 0, mark: 0, empty: 0, bad: 0 }, hex = A => new Set((A || []).filter(u => /^[0-9a-f]{32}$/.test(String(u))).map(u => env.CHATS.idFromName('chat|' + u).toString())), live = hex(L.live), doing = hex(L.doing);
  for (const id of ids) {
    if (doing.has(id)) { o.doing++; continue; } if (live.has(id)) { o.live++; continue; }
    try { const c = await env.CHATS.get(env.CHATS.idFromString(id)).count(); if (c.n > 0) { o.left++; o.msgs += c.n; } else if (c.gone) o.mark++; else o.empty++; } catch (e) { o.bad++; }
  }
  return o;
}

/** /hist/push · /hist/pull · /hist/wipe 의 본체 → { status, body } */
export async function histOp(env, op, b, now) {
  now = now == null ? Date.now() : now;
  if (!env.CHATS) return { status: 503, body: { ok: false, why: 'nostore', srv: 'wk' } };
  let a = await authOf(env, b && b.s, now);
  if (!a.ok) return { status: a.why === 'auth' ? 401 : 503, body: { ok: false, why: a.why, srv: 'wk' } };
  if (op !== 'wipe' && !a.chat) return { status: 403, body: { ok: false, why: 'consent', srv: 'wk' } };   // 동의 없으면 보내기·받기 거절(지우기는 동의를 끈 뒤에도 해야 해서 예외)
  const stub = env.CHATS.get(env.CHATS.idFromName('chat|' + a.u), { locationHint: env.LEDGER_HINT || 'apac' });
  try {
    if (op === 'push') { const r = await stub.push(Array.isArray(b.msgs) ? b.msgs : [], now, a.j); if (r.gone) { return { status: 401, body: { ok: false, why: 'auth', srv: 'wk' } }; } return { status: 200, body: { ok: true, n: r.n, cur: r.cur, srv: 'wk' } }; }
    if (op === 'pull') { const r = await stub.pull(b.since, now, a.j); if (r.gone) { return { status: 401, body: { ok: false, why: 'auth', srv: 'wk' } }; } return { status: 200, body: Object.assign({ ok: true, srv: 'wk' }, r) }; }
    if (op === 'wipe') {
      const r = await stub.wipe(a.j); if (r && r.gone) return { status: 401, body: { ok: false, why: 'auth', srv: 'wk' } };
      return { status: 200, body: { ok: true, srv: 'wk' } };
    }
  } catch (e) { return { status: 500, body: { ok: false, why: 'server', srv: 'wk' } }; }
  return { status: 404, body: { ok: false, why: 'notfound', srv: 'wk' } };
}
