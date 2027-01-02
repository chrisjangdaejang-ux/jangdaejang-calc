/* 장부(Durable Object, 무료 요금제 SQLite 저장소) — 새 서버의 사용량·예산·인증 기억을 한 곳에서.
   예산 규칙은 구글 서버 코드 그대로(gas.gen.js 의 llmReserve·llmAdd·betaReserve·betaAfter·llmBudgetLines) — 숫자만 저장, 대화 글은 저장하지 않음.
   한 번에 한 요청씩 처리(Durable Object) → 구글 서버의 잠금(withLock)과 같은 효과. 응답 경로에서 구글 서버를 기다리지 않음. */
import { DurableObject } from 'cloudflare:workers';
import { makeEnv } from './gasenv.js';
import { urgentApp, urPhase } from './urgent.js';
import { dailyMorning, dailyRid, phaseOf, secondMorning, FCM_REST } from './morning.js';
const DAILY_RETRY = 20, DAILY_WAIT = 10000, dayOf = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);   // 연결 문제로 멈추면 10초 뒤 다시, 잇달아 20번까지(09:00 전에만)

/* 구글 서버 스크립트 속성 중 새 서버가 따라 쓰는 값(10분마다 동기화 — 대표가 Apps Script 에서 바꾸면 새 서버도 따라감) */
export const SYNC_PROPS = ['LLM_BUDGET_KRW', 'BETA_HARD_CAP_KRW', 'BETA_OPEN', 'AI_TEST_DAY_KRW', 'BETA_DEV_WARN', 'BETA_DAY_WARN_KRW', 'BETA_EXPECT_DAY_KRW', 'BETA_DEVICES_WARN', 'BETA_DEV_MAX', 'LLM_PUBLIC', 'LLM_PUB_DEV_DAY', 'LLM_PUB_DAY_N'];
const AUTH_FRESH = 10 * 60e3, AUTH_MAX = 6 * 3600e3, NEG_TTL = 10 * 60e3;

export class Ledger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.props = {}; this.dirty = new Set(); this.cache = new Map(); this.alerts = []; this.auth = {};
    ctx.blockConcurrencyWhile(async () => {
      const all = await ctx.storage.get(['props', 'alerts', 'auth']);
      this.props = all.get('props') || {}; this.alerts = all.get('alerts') || []; this.auth = all.get('auth') || {};
      this._propsJ = JSON.stringify(this.props); this._alertsN = this.alerts.length; this._alertsTop = this.alerts[0] && this.alerts[0].at;
    });
  }
  /* ---------- #341 공용 아침 원고 이어 보내기 — 'daily-send' 이름의 객체만(예산 장부 'main' 과 따로) ----------
     알람 한 번 = 새 실행 = 외부 요청 한도도 새로. 기기 정보는 여기 저장하지 않음(실행 번호만). 중복은 구글 서버의 기기별 선점이 막음 */
  async dailyArm() {
    const o = await this.ctx.storage.get('daily'), keep = o && o.pend && o.pd === dayOf(Date.now()) ? { pend: o.pend, pd: o.pd } : {};   // 답을 못 받은 번호는 오늘 안에는 이어 감
    await this.ctx.storage.put('daily', Object.assign({ run: dailyRid(), n: 0 }, keep));
    if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + 100);
    return true;
  }
  /** 앱 기기 중요 알림(18:10~) 이어 보내기 — 'urgent-app' 이름의 객체만(아침 원고·예산 장부와 따로). 같은 날 시간 안에서만, 쉬는 중이면 1분 뒤 다시 */
  async urgentArm() { await this.ctx.storage.put('urgent', { n: 0 }); if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + 100); return true; }
  async urgentRun(u) {
    const st = this.ctx.storage; let r = null; if (urPhase(Date.now()) && u.n < 400) { try { r = await urgentApp(this.env, Date.now()); } catch (e) { r = { act: 'skip', why: 'err' }; } console.log('ur', JSON.stringify(r)); }
    const at = r && r.more ? Date.now() + 500 : r && r.wait ? Date.now() + FCM_REST + 1000 : 0;
    if (at && urPhase(at)) { await st.put('urgent', { n: u.n + 1 }); await st.setAlarm(at); } else await st.delete('urgent');
  }
  /** 1/2 둘째 길 — 'second-send' 이름의 객체만. 알람 한 번 = 새 실행이라 사람이 많아도 나눠서 이어 감. 주소·기기 정보는 저장하지 않음(답을 못 받은 번호만) */
  async secondArm() {
    const o = await this.ctx.storage.get('second'), day = dayOf(Date.now());
    await this.ctx.storage.put('second', { n: 0, day, pend: o && o.day === day && o.pend || '' });
    if (await this.ctx.storage.getAlarm() == null) await this.ctx.storage.setAlarm(Date.now() + 100);
    return true;
  }
  async secondAlarm(s) {
    const st = this.ctx.storage, now = Date.now(); let r;
    try { r = await secondMorning(this.env, now, { pend: s.day === dayOf(now) ? s.pend : '', begin: async () => { await st.put('second', { n: s.n, day: s.day, pend: '' }); await st.sync(); } }); } catch (e) { r = { act: 'skip', why: 'err' }; }
    if (r.act !== 'skip' || r.why && !/^(off|none|not_time)$/.test(r.why)) console.log('p2', JSON.stringify({ act: r.act, why: r.why, n: r.n, okN: r.okN, unk: r.unk, bad: r.bad, late: r.late, recorded: r.recorded, r: r.r }));
    if (r.more && s.n < 400) { await st.put('second', { n: s.n + 1, day: s.day, pend: r.pend || '' }); await st.setAlarm(Date.now() + (r.pend ? DAILY_WAIT : 500)); }
    else if (r.pend) await st.put('second', { n: 0, day: s.day, pend: r.pend }); else await st.delete('second');
  }
  async alarm() {
    const ur = await this.ctx.storage.get('urgent'); if (ur) return this.urgentRun(ur);
    const s2 = await this.ctx.storage.get('second'); if (s2) return this.secondAlarm(s2);
    const st = this.ctx.storage, d = await st.get('daily'); if (!d) return;
    let r = null;
    if (phaseOf(Date.now()) === 'send' && d.n < 400) { try { r = await dailyMorning(this.env, Date.now(), { run: d.run, pend: d.pd === dayOf(Date.now()) ? d.pend : undefined }); } catch (e) { r = { act: 'skip', why: 'err' }; } console.log('dy', JSON.stringify(r)); }
    const pd = r && r.retry && r.pend ? { pend: r.pend, pd: dayOf(Date.now()) } : {}, cur = await st.get('daily');
    if (cur && cur.run !== d.run) { const c = Object.assign({}, cur, pd); if (!pd.pend) { delete c.pend; delete c.pd; } await st.put('daily', c); }
    if (!cur || cur.run !== d.run) return;   // 그사이 10분 예약 실행이 새로 맡김 — 알람은 이미 잡혀 있음
    if (r && r.retry) { const e = (d.e || 0) + 1; await st.put('daily', Object.assign({ run: d.run, n: d.n + 1, e }, pd)); if (e <= DAILY_RETRY) await st.setAlarm(Date.now() + DAILY_WAIT); else await this.dailyFail('retry_limit', r); }   // 스무 번 넘게 안 되면 다음 10분 예약 실행이 같은 번호로 이어 감
    else if (r && r.more && (r.act === 'send' && r.recorded || r.act === 'skip' && r.why === 'moved')) { await st.put('daily', { run: d.run, n: d.n + 1 }); await st.setAlarm(Date.now() + 500); }
    /* 앱 발송 설정 고장(인증·권한)으로 앱 기기만 못 보냄: 웹은 이미 보냈고, 쉬는 시간(1분)이 끝나면 앱만 다시 봄. 마감까지 안 풀리면 못 보낸 대수를 남김(정상 종료로 보이지 않게 — ChatGPT #998) */
    else if (r && r.wait > 0) { const at = Date.now() + FCM_REST + 1000; if (phaseOf(at) === 'send') { await st.put('daily', { run: d.run, n: d.n + 1 }); await st.setAlarm(at); } else { await this.dailyFail('app_rest', Object.assign({}, r, { total: r.wait })); await st.delete('daily'); } }
    else { if (r && (r.why === 'targets' || r.why === 'ledger' || r.why === 'err' || /^server_old|^targets_bad/.test(r.why || ''))) await this.dailyFail(r.why, r); await st.delete('daily'); }
  }
  /** 다 보내지 못하고 멈춘 까닭을 남김(정상 종료와 구분 — 개수만, 기기 정보 없음). 로그에서도 'dy-fail' 로 찾음 */
  async dailyFail(why, r) { const x = { day: dayOf(Date.now()), at: Date.now(), why, total: r.total || 0, okN: r.okN || 0, recorded: r.recorded !== false }; console.log('dy-fail', JSON.stringify(x)); await this.ctx.storage.put('dailyFail', x); }
  S() {
    if (!this._S) this._S = makeEnv({ props: this.props, dirty: this.dirty, cache: this.cache, alerts: this.alerts, salt: this.env.LEDGER_SALT || 'jdj-wk',
      secretProps: { OPENAI_API_KEY: this.env.OPENAI_API_KEY ? '1' : '' } });
    return this._S;
  }
  /** 바뀐 것만 저장(무료 요금제 '행 쓰기' 하루 10만 — 보통 요청당 1~2행) */
  async save(auth) {
    const w = {};
    const pj = JSON.stringify(this.props);
    if (this.dirty.size || this._propsJ !== pj) { w.props = this.props; this._propsJ = pj; }
    if (this._alertsN !== this.alerts.length || this._alertsTop !== (this.alerts[0] && this.alerts[0].at)) { w.alerts = this.alerts; this._alertsN = this.alerts.length; this._alertsTop = this.alerts[0] && this.alerts[0].at; }
    if (auth) w.auth = this.auth;
    this.dirty.clear();
    if (Object.keys(w).length) await this.ctx.storage.put(w);
  }
  /* ---------- 인증 기억(시험 코드·지인 베타 링크는 해시로만) ---------- */
  authOf(ch, now) {
    const a = this.auth[ch];
    if (!a) return null;
    if (a.neg) return now - a.at < NEG_TTL ? { neg: 1 } : null;
    if (now - a.at > AUTH_MAX) return null;
    return { who: a.who, stale: now - a.at > AUTH_FRESH };
  }
  /** 구글 서버가 확인해 준 결과를 기억(who: owner|beta|test, 또는 neg: 틀림) */
  async learn(o) {
    const now = Date.now();
    if (!/^[a-f0-9]{64}$/.test(String(o.ch || ''))) return { ok: false };
    if (o.who && /^(owner|beta|test)$/.test(o.who)) { this.auth[o.ch] = { who: o.who, at: now }; if (o.who === 'beta' && this.props.BETA_OPEN !== '1') this.props.BETA_OPEN = '1'; }   // 구글 서버가 베타 링크를 받아 줌 = 베타 켜짐(다음 동기화에서 다시 맞춤)
    else if (o.neg) this.auth[o.ch] = { neg: 1, at: now };
    else delete this.auth[o.ch];
    const ks = Object.keys(this.auth); if (ks.length > 200) ks.sort((a, b) => this.auth[a].at - this.auth[b].at).slice(0, ks.length - 200).forEach(k => delete this.auth[k]);
    await this.save(true);
    return { ok: true };
  }
  /** 확인 시도 횟수(같은 곳에서 10분에 20번까지 — 틀린 코드로 구글 서버를 두드리지 못하게) */
  async tryVerify(o) {
    const k = 'vf|' + String(o.ip || '').slice(0, 64), C = this.S() && this.cache, x = C.get(k), n = x && x.exp > Date.now() ? Number(x.v) : 0;
    if (n >= 20) return { ok: false };
    C.set(k, { v: String(n + 1), exp: Date.now() + 10 * 60e3 });
    return { ok: true };
  }
  /** 요청 받기: 인증 확인 → 예산 예약(구글 서버 llmReserve 그대로). 돌려줌 { who, tier, pct, stale } | { stop } | { unknown } | { why } */
  async gate(o) {
    const now = Date.now(), S = this.S();
    let who = o.who === 'test' ? 'test' : o.who === 'pub' ? 'pub' : null, stale = false;
    if (!who) {
      const a = this.authOf(String(o.ch || ''), now);
      if (!a) return { unknown: 1 };
      if (a.neg) return { why: 'code' };
      who = a.who; stale = a.stale;
    }
    if (!/^[a-z0-9]{12,40}$/.test(String(o.dev || ''))) return { why: 'bad' };
    const A = S.llmProps(), devKey = S._hash('llmd|' + o.dev).slice(1, 33);
    if (who === 'beta') { if (!A.beta) return { why: 'code', beta: 'off' }; S.betaSeen(A, o.dev); }
    if (who === 'pub' && !A.pub) return { why: 'nocode' };
    if (o.dry) { await this.save(); return Object.assign({ who, stale, left: this.left(A) }, who === 'pub' ? { pubWhy: this.pubWhy(A, devKey) } : {}); }   // 상태 확인만(예약 없음)
    const tier = who === 'pub' ? 'luna' : o.tier === 'sol' ? 'sol' : 'luna';
    const est = S.llmWon(tier, Math.max(0, Number(o.estIn) || 0), 0, S.LLM_MAX_OUT[tier], A.fx);
    const R = S.llmReserve(A, devKey, tier, est, who === 'pub', who);
    await this.save();
    if (R.stop) return { stop: R.stop, who };
    return { who, tier: R.tier, pct: R.pct, stale, devKey };
  }
  /** v162 웹 매물 칸 하루 한도(구글 서버 webTake 그대로) → { ok } | { stop } */
  async webTake(devKey) { const S = this.S(), A = S.llmProps(); const r = S.webTake(A.P, String(devKey || '')); await this.save(); return r; }
  /** 일반 공개가 켜져 있나(구글 서버 스크립트 속성 LLM_PUBLIC — '0' 이면 꺼짐, 10분마다 따라감) */
  async pubOn() { return !!this.S().llmProps().pub; }
  /** 일반 방문자 상태 확인(구글 서버 llmStatus 의 b._pub 갈래와 같은 이유 — 예산은 두 서버 합친 하나의 월 예산) */
  pubWhy(A, devKey) {
    const S = this.S(), u = S.llmUse(A.P), today = u.d === S.ymd(new Date());
    if (u.won >= A.budget * S.LLM_PUB_SHARE) return 'pubcap';
    if ((today ? Number(u.day.pubn || 0) : 0) >= A.pubDayN) return 'pubday';
    if ((today ? Number(u.dev[devKey] || 0) : 0) >= A.pubDevDay) return 'dev';
    return '';
  }
  left(A) { const S = this.S(), u = S.llmUse(A.P); return Math.max(0, Math.round((1 - (u.won - S.aiWhoWon(u.who, 'beta')) / A.budget) * 100)); }
  /** 호출 끝: 실제 토큰으로 비용 더하기(구글 서버 llmAdd 그대로 — 70·80·90%·베타 상한 알림 포함) */
  async add(o) {
    const S = this.S(), A = S.llmProps();
    const tier = o.tier === 'sol' ? 'sol' : 'luna', who = /^(owner|beta|test|pub)$/.test(o.who) ? o.who : 'owner';
    let w = S.llmAdd(A, tier, Math.max(0, +o.tin || 0), Math.max(0, +o.tcin || 0), Math.max(0, +o.tout || 0), !!o.failed, who);
    if (+o.search > 0) w += S.webFee(A, +o.search, who);   // v162 웹 매물 칸: 검색 요금(1회 $0.01)도 같은 예산·웹 칸 하루 몫에
    /* 새 서버 자체 사용액(구글 서버 몫 빼고) — 구글 서버 v103 wkSync 로 넘겨 그쪽 예산 확인에도 더함(두 서버 합쳐 한 예산) */
    const me = JSON.parse(this.props.WK_SELF || 'null') || { main: 0, beta: 0, bm: '', n: 0 }, bm = S.ymd(new Date()).slice(0, 7);
    if (me.bm !== bm) { me.bm = bm; me.beta = 0; }
    if (who === 'beta') me.beta += w; else me.main += w;
    me.n++; this.props.WK_SELF = JSON.stringify(me);
    if (o.code === 401 || o.code === 403) S.llmMail(S.llmUse(A.P), 'wk-key', `새 AI 상담 서버의 OpenAI 키를 확인해 주세요(OpenAI 응답 ${o.code})`, ['GitHub 환경 jipyebo-ops 의 비밀값 OPENAI_API_KEY 가 맞는지, OpenAI 프로젝트에서 모델 사용이 허용돼 있는지 확인해 주세요. 그동안 내 비서는 기존 구글 서버로 자동 전환해 답해요.']);
    if (o.code === 429) S.llmMail(S.llmUse(A.P), 'wk-429', '새 AI 상담 서버 요청이 OpenAI 에서 거절됐어요(429 — 크레딧 소진 또는 속도 제한)', ['OpenAI 결제 화면의 남은 크레딧을 확인해 주세요(자동 충전은 꺼 둔 상태가 맞아요).']);
    await this.save();
    return { won: Math.round(w * 100) / 100 };
  }
  /** 10분마다: 구글 서버 사용량(aiUsage)을 받아 '기존 서버' 몫을 더함(통합 예산) + 스크립트 속성 따라가기. 돌려줌: 보낼 알림·새 서버 사용량 요약 */
  async sync(o) {
    const S = this.S(), A = S.llmProps(), P = A.P, g = o && o.gas;
    if (g && g.ok) {
      const cfg = { LLM_BUDGET_KRW: g.main && g.main.budget, BETA_HARD_CAP_KRW: g.beta && g.beta.cap, BETA_OPEN: g.beta ? (g.beta.open ? '1' : '0') : null, AI_TEST_DAY_KRW: g.test && g.test.dayCap,
        BETA_DEV_WARN: g.beta && g.beta.warn && g.beta.warn.dev, BETA_DAY_WARN_KRW: g.beta && g.beta.warn && g.beta.warn.day, BETA_EXPECT_DAY_KRW: g.beta && g.beta.warn && g.beta.warn.expect,
        BETA_DEVICES_WARN: g.beta && g.beta.warn && g.beta.warn.devices, BETA_DEV_MAX: g.beta && g.beta.warn && g.beta.warn.devMax,
        LLM_PUBLIC: g.pub ? (g.pub.on ? '1' : '0') : null, LLM_PUB_DEV_DAY: g.pub && g.pub.devDay, LLM_PUB_DAY_N: g.pub && g.pub.dayN };   // wk4 일반 공개 스위치·한도도 따라감
      SYNC_PROPS.forEach(k => { const v = cfg[k]; if (v != null && v !== '' && String(v) !== P.getProperty(k)) P.setProperty(k, String(v)); });
      /* 구글 서버 누적(who 별) − 지난번 본 값 = 그동안 기존 서버에서 쓴 몫 → 새 장부에 더함(베타는 베타 칸, 나머지는 '기존 서버' 칸) */
      const prev = JSON.parse(P.getProperty('GAS_SEEN') || 'null'), cur = {};
      Object.keys(g.who || {}).forEach(k => { if (/^(owner|test|beta|pub)$/.test(k)) cur[k] = { n: +g.who[k].n || 0, won: +g.who[k].won || 0 }; });
      const u = S.llmUse(P); S.llmSave(P, u);   // 날짜·달 바뀜 정리 먼저
      if (!prev) {
        /* 처음 한 번: 기존 서버가 지금까지 쓴 누적을 통합 예산에 넣음(이번 달 몫은 이번 달 칸에도). 오늘 칸은 건드리지 않음 */
        Object.keys(cur).forEach(k => { const x = u.who[k] = u.who[k] || { n: 0, won: 0 }; x.n += cur[k].n; x.won += cur[k].won; u.won += cur[k].won; u.n += cur[k].n; });
        const gm = g.mon && g.mon.m === u.mon.m ? g.mon.who || {} : {};
        Object.keys(gm).forEach(k => { if (!cur[k]) return; const x = u.mon.who[k] = u.mon.who[k] || { n: 0, won: 0 }; x.n += +gm[k].n || 0; x.won += +gm[k].won || 0; u.mon.won = (+u.mon.won || 0) + (+gm[k].won || 0); });
      } else {
        /* 그다음부터: 지난번 본 값과의 차이(그동안 기존 서버에서 쓴 몫)를 같은 사람 칸에 — 한 서버를 쓴 것처럼 같은 규칙으로 셈 */
        Object.keys(cur).forEach(k => {
          const dn = Math.max(0, cur[k].n - ((prev[k] || {}).n || 0)), dw = Math.max(0, cur[k].won - ((prev[k] || {}).won || 0));
          if (!dn && !dw) return;
          S.aiWhoAdd(u, k, dn, dw); u.won += dw; u.day.won += dw; u.n += dn; u.day.n += dn;
        });
      }
      u.gas = { won: Math.round(Object.keys(cur).reduce((a, k) => a + cur[k].won, 0)), n: Object.keys(cur).reduce((a, k) => a + cur[k].n, 0) };   // 나눠 보기용(기존 서버 누적)
      S.llmSave(P, u);
      P.setProperty('GAS_SEEN', JSON.stringify(cur)); P.setProperty('GAS_SYNC_AT', String(Date.now()));
    }
    if (o && o.sent) this.alerts.splice(0, Math.min(this.alerts.length, Number(o.sent) || 0));   // 구글 서버에 넘긴 알림은 지움
    await this.save();
    return this.stat();
  }
  /** 사용량 요약(숫자만) — 보고·비교용 */
  async stat() {
    const S = this.S(), A = S.llmProps(), u = S.llmUse(A.P), r = S.aiWhoRound;
    return { ok: true, at: new Date().toISOString(), v: S.SERVER_VERSION, won: Math.round(u.won), n: u.n, fail: u.fail, stop: u.stop, tin: u.tin, tcin: u.tcin, tout: u.tout,
      budget: A.budget, betaCap: A.betaCap, betaOpen: A.beta, day: { d: u.d, n: u.day.n, won: Math.round(u.day.won), fail: u.day.fail, who: r(u.day.who) }, who: r(u.who), mon: { m: u.mon.m, won: Math.round(u.mon.won || 0), who: r(u.mon.who) },
      gas: u.gas || null, self: JSON.parse(A.P.getProperty('WK_SELF') || 'null'), days: (u.days || []).slice(-14), gasSyncAt: Number(A.P.getProperty('GAS_SYNC_AT') || 0), alerts: this.alerts.map(a => ({ at: a.at, sub: a.sub, body: a.body, phone: a.phone })) };
  }
}
