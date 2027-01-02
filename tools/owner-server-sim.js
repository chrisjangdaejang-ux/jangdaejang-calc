/* 대표 원고 서버(구글 앱스 스크립트) 흉내 — 손으로 만든 답이 아니라 tools/agent-backend.gs 의 실제 함수를 그대로 실행해요(P0 #132 12/14).
   - 화면이 보내는 요청 본문을 실제 doPost 에 넣어요 → 실제 요청 분기(PUSH_ACTIONS·pushDispatch) → 실제 ownerToday·pushTestPeek·pushTestShown·pushTestClaim·pushTestDone·pushTestStatus.
     (12/13 v136 처럼 '분기 목록에 빠져 있어 원고 확인이 비는' 잘못도 여기서 잡혀요)
   - 서버 밖 기능만 바꿔 끼워요: 스크립트 속성(PropertiesService)=메모리, 잠금(LockService)=바로 통과, 시트(book)=대표 기기 한 줄, 해시(Utilities)=node crypto,
     운영 메일(bOps)=기록만, 시계(Date)=시험이 정한 시각. 그 밖의 기능(결제·AI 등)으로 잘못 흘러가면 오류를 내서 시험이 실패해요.
   - 원고 확인과 무관한 요청(llm·로그 등)은 doPost 에 넣지 않고 {ok:true}(① 화면 검사와 같음).
   쓰는 곳: tools/owner-gate-paths.js(⑦ 대표 실제 화면 경로), tools/owner-send-rehearsal-test.js(발송 시각·중복 발송 예행연습) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');

/** 함수 원문(function 이름(…){…}) — 괄호 짝 맞춰 자름 */
function fnSrc(n) {
  const i = GS.indexOf('\nfunction ' + n + '(');
  if (i < 0) return '';
  let k = 0;
  for (let q = GS.indexOf('{', i); q < GS.length; q++) { if (GS[q] === '{') k++; else if (GS[q] === '}' && --k === 0) return GS.slice(i + 1, q + 1); }
  return '';
}
/** 한 줄 상수 문장(const 이름 = …; 또는 const A = …, 이름 = …;) — 'const ' 를 뗀 대입문으로(여러 개를 한 줄에 둔 것도 그대로) */
function constLine(n) { const m = new RegExp('\\n(?:const|let|var) ((?:[^\\n]*?, )?' + n + ' = [^\\n]*?);(?:\\s*//[^\\n]*)?\\n').exec(GS); return m ? m[1] : null; }

/** o = { now: () => ms, endpoint(대표 기기 알림 주소), enabled:'1', token } */
function make(o) {
  o = o || {};
  const now = o.now || (() => Date.now());
  const props = new Map([['PUSH_TEST_ENABLED', o.enabled == null ? '1' : String(o.enabled)], ['PUSH_TOKEN', o.token || 'gate-sim-token-000000000000000000']]);
  const endpoint = o.endpoint || 'https://fcm.googleapis.com/fcm/send/gate-sim-owner-device';
  const notes = [], RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } }
  const pad = x => String(x).padStart(2, '0');
  const stubs = {
    Date: FakeDate,
    out: x => x,   // ContentService 대신 그대로(아래 post 가 JSON 으로)
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => { props.set(k, String(v)); }, deleteProperty: k => { props.delete(k); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock() { return true; }, releaseLock() {} }) },
    MailApp: { getRemainingDailyQuota: () => 50 },   // 메일은 bOps 에서만(아래 기록). 남은 한도만 봄
    Utilities: { getUuid: () => require('crypto').randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash(alg).update(String(s), 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      formatDate: (d, tz, f) => { const k = new RealDate(+d + 9 * 3600e3); if (f !== 'yyyy-MM-dd') throw Error('formatDate ' + f); return k.getUTCFullYear() + '-' + pad(k.getUTCMonth() + 1) + '-' + pad(k.getUTCDate()); }
    },
    SpreadsheetApp: { flush() {} },
    bOps: (...a) => { if (notes.some(x => x[1] === a[0])) return false; notes.push(['bOps', a[0]]); return true; },   // 같은 이름은 한 번(실제와 같음)
    book: () => ({ getSheetByName: n => n === '알림신청' ? sheet : n === '공용발송기록' && dyc.length ? dycSheet : extra[n] || null, insertSheet: n => { const R = [[]], sh = { getLastRow: () => R.length, getMaxRows: () => 1000, setFrozenRows() {}, appendRow: x => R.push(x.slice()), getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => { const v = (R[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })), setValue: v => { R[r - 1][c - 1] = v; }, setValues(vs) { vs.forEach((x, i) => { R[r - 1 + i] = R[r - 1 + i] || []; x.forEach((v, j) => { R[r - 1 + i][c - 1 + j] = v; }); }); return this; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; } }) }; return (extra[n] = sh); } })
  };
  const session = 'e'.repeat(64);   // 운영자 로그인 세션(흉내) — 이 값만 로그인으로 침
  stubs.sessionUser = t => { if (t === session) return { k: 'sim-owner' }; throw Object.assign(Error('auth'), { code: 'auth' }); };
  const extra = {};   // 서버가 스스로 만드는 시트(도착 기록 등)
  const dyc = [], dycSheet = { getLastRow: () => dyc.length + 1, getRange: (r, c, nr, nc) => ({ getValues: () => dyc.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) };   // 공용 원고를 기기마다 보낸 기록(읽기만)
  const cache = {};
  let S = null;
  const resolve = n => {
    if (n in stubs) return stubs[n];
    if (n in cache) return cache[n];
    const f = fnSrc(n);
    if (f) {
      if (/Dispatch$/.test(n) && n !== 'pushDispatch') return (cache[n] = () => { throw Error('대표 원고 요청이 다른 기능(' + n + ')으로 흘러감'); });
      return (cache[n] = new Function('S', 'with (S) { return (' + f + '); }')(S));
    }
    const c = constLine(n);
    if (c != null) { try { new Function('S', 'with (S) { ' + c + '; }')(S); if (n in cache) return cache[n]; } catch (e) { /* 여러 줄 상수 등 — 아래 */ } }
    if (/_ACTIONS$/.test(n)) return (cache[n] = {});
    return undefined;
  };
  S = new Proxy({}, {
    has: (t, n) => typeof n === 'string' && (n in stubs || n in cache || !(n in globalThis) && (GS.indexOf('\nfunction ' + n + '(') >= 0 || new RegExp('\\n(?:const|let|var) ' + n + ' = ').test(GS) || /^[A-Z][A-Z0-9_]*$/.test(n))),
    get: (t, n) => typeof n === 'string' ? resolve(n) : undefined,
    set: (t, n, v) => { cache[n] = v; return true; }
  });
  /* PUSH_ACTIONS 뒤에 붙는 줄(운영 알림)도 실제처럼 */
  try { new Function('S', 'with (S) { ' + (GS.match(/\nPUSH_ACTIONS\.[^\n]*/g) || []).join('\n') + ' }')(S); } catch (e) {}
  const devId = resolve('pushId')(endpoint);
  /* 1/2 대표 원고는 '지금 운영자 계정으로 로그인이 확인된 기기'에만 감 → 흉내 기기도 운영자 계정 표식을 가짐(o.admin === '' 이면 권한 없는 상태를 시험) */
  const admin = o.admin === undefined ? 'sim-owner' : String(o.admin); if (!props.has('BRIEF_ADMIN_IDS')) props.set('BRIEF_ADMIN_IDS', JSON.stringify(admin ? [admin] : [])); if (!props.has('ORDER_SALT')) props.set('ORDER_SALT', 'sim-salt');
  const acct = resolve('hashOf')('push|sim-owner').slice(0, 25);
  const rows = [['k' + devId, endpoint, 1, '', '', '', '', '', '', acct]];
  const sheet = { getLastRow: () => rows.length + 1, getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)), setValue() {}, setValues() {} }), appendRow: x => rows.push(x), deleteRow() {} };
  props.set('PUSH_TEST_DEVICE_ID', devId);
  const doPost = resolve('doPost'), PA = resolve('PUSH_ACTIONS');
  const calls = [];
  /** 화면·워크플로가 보내는 요청 본문 그대로 → 실제 서버 답(JSON 으로 한 번 오간 모양) */
  function post(body) {
    const b = typeof body === 'string' ? (() => { try { return JSON.parse(body); } catch (e) { return {}; } })() : body || {};
    calls.push({ at: now(), action: String(b.action || ''), id: b.id ? String(b.id) : '', pv: b.pv, receiptOnly: b.receiptOnly === true, mid: b.mid || '', msha: b.msha || '' });
    if (!PA[b.action]) return { ok: true };
    return JSON.parse(JSON.stringify(doPost({ postData: { contents: JSON.stringify(b) }, parameter: {} })));
  }
  return {
    post, calls, notes, devId, acct, rows, session, endpoint, token: props.get('PUSH_TOKEN'),
    ledger: () => { try { return JSON.parse(props.get('PUSH_TEST_LEDGER') || '[]'); } catch (e) { return null; } },
    sentTo2: (L, at) => { dyc.length = 0; L.forEach(x => dyc.push([x[1], 'k' + x[0], 'r-1', 'accepted', at, ''])); },
    sentTo: (ids, day, ref, at) => { dyc.length = 0; ids.forEach(x => dyc.push([ref, 'k' + x, 'r-1', 'accepted', at, ''])); },
    seen: () => resolve('ownerLedgerSeen')(resolve('PropertiesService').getScriptProperties()),   // 장부 + 보고 줄에서 계산한 수신·열람
    setLedger: L => props.set('PUSH_TEST_LEDGER', JSON.stringify(L)),
    prop: k => props.get(k), setProp: (k, v) => props.set(k, String(v)),
    fn: resolve
  };
}
/** 화면 요청 묶음(실제 서버 v136 기준): 원고 확인 관련 요청 이름 */
const OWNER_ACTIONS = ['ownerToday', 'pushTestPeek', 'pushTestShown'];
module.exports = { make, fnSrc, OWNER_ACTIONS };
