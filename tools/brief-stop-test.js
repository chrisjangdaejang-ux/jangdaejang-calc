'use strict';
/* v200 구형 일일 모닝 브리핑 중단 스위치 회귀 시험 — 실행: node tools/brief-stop-test.js
   대표 12/13·12/15·12/21 지시 뒤에도 12/17·12/21·12/22 대표에게 구형 모닝 브리핑이 다시 나간 일(engine #71 · calc #530)의 재발 방지.
   원인: 예전 차단은 스크립트 속성(BRIEF_OWNER_EXCLUDE_DAILY_EMAIL)이 있어야만 막혔고, 속성이 비어 있어 예전대로 나감.
   시험: 발송 길마다 스위치가 켜진 상태에서 대표·운영자 쪽 발송 0통 · 다른 가입자·후처리·비서톡·주간 쪽은 그대로.
   실제 서버·메일·카카오에는 접속하지 않음(모두 가짜). 대표 실제 주소는 이 파일에 없음 — 지문 확인은 시험용 주소 지문으로 갈아 끼워 확인. */
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), cp = require('node:child_process');
const assert = require('node:assert/strict'), test = require('node:test');

const GS = fs.readFileSync(process.env.BACKEND || path.join(__dirname, 'agent-backend.gs'), 'utf8');
const DAY = '2026-12-23';
const fp = m => crypto.createHash('sha256').update('jdj-brief-stop|' + m, 'utf8').digest('hex');
const FP_ADDR = 'fp-owner@example.invalid';   // 대표 지문 자리에 넣는 시험용 주소
const FP_RE = /const BRIEF_OWNER_MAIL_FP = \[[^\]]*\];/;

function load({ scope = 'owner', prop = {}, admin = true, bm = false, partners = [], only = null, monday = false } = {}) {
  /* v210 기본값이 'all'(구독자 전원 중단)로 바뀜 — 'owner' 범위 논리(대표·운영자만 막고 다른 가입자는 그대로)는 되돌릴 때 쓰는 길이라 계속 시험: 기본 scope='owner' 로 바꿔 넣고 봄 */
  let src = GS.replace(FP_RE, `const BRIEF_OWNER_MAIL_FP = ['${fp(FP_ADDR)}'];`).replace(/const BRIEF_DAILY_STOP = '[a-z]+';[^\n]*/, `const BRIEF_DAILY_STOP = '${scope}';`);
  const state = Object.assign({}, prop), logs = [], writes = [], mail = [], kakao = [], bmSent = [], tasks = [], ops = [], alerts = [];
  const props = { getProperty: k => (k in state ? state[k] : null), setProperty: (k, v) => { state[k] = String(v); return props; } };
  const c = vm.createContext({
    console,
    PropertiesService: { getScriptProperties: () => props },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'ops-owner@example.invalid' }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      formatDate: (t, z, f) => (f === 'u' ? (monday ? '1' : '3') : f === 'HH' ? '11' : f === 'mm' ? '10' : DAY)
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) }
  });
  vm.runInContext(src, c);
  const BC = vm.runInContext('BC', c), rows = [], um = {};
  // [행id, 카카오id, 채널, 연락처, 동네 수, 운영자?, 브랜드 메시지 대상?, 오늘 이미 보냄?]
  const spec = [
    ['own', 'A', 'email', "'Owner-Admin@Example.invalid ", 45, true],        // 운영자 계정 이메일(지역 45곳 → 예전엔 3통으로 나눠 보냄)
    ['ak', 'A', 'kakao', '01000000001', 2, true],                             // 운영자 계정 카카오 알림톡
    ['abm', 'A', 'kakao', '01000000002', 2, true, true],                     // 운영자 계정 브랜드 메시지
    ['fp', 'F', 'email', 'FP-Owner@Example.invalid', 2, false],             // 대표 수신처 지문(운영자 표시 없음)
    ['pr', 'P', 'email', 'prop-owner@example.invalid', 2, false],           // 스크립트 속성으로 넣은 대표 수신처
    ['me', 'M', 'email', 'ops-owner@example.invalid', 2, false],            // 스크립트 계정 주소
    ['b', 'B', 'email', 'other@example.invalid', 2, false],                  // 다른 가입자 — 계속 받음
    ['k', 'K', 'kakao', '01099999999', 2, false],                             // 다른 가입자 카카오 — 계속 받음
    ['kbm', 'KB', 'kakao', '01088888888', 2, false, true]                    // 다른 가입자 브랜드 메시지 — 계속 받음
  ].filter(x => (only ? only.includes(x[0]) : bm || !x[6]));   // 브랜드 메시지 행은 bm 시험에서만
  for (const [id, k, ch, to, n, adm, bmOk, sentToday] of spec) {
    const r = []; r[BC['id']] = id; r[BC['카카오id']] = k; r[BC['연락처']] = to; r[BC['채널']] = ch; r[BC['최근발송일']] = sentToday ? DAY : '';
    rows.push({ r, row: id, bm: !!bmOk, s: { channel: ch, active: true, id, adm: !!adm && admin, sent: 1, areas: n, apts: 1, pro: true } });
    if (!um[k]) um[k] = { areas: Array.from({ length: n }, (_, i) => ({ g: 'g' + i })), apts: [] };   // 한 사람(카카오 계정)의 관심 지역은 하나
  }
  const noop = () => {}, nil = () => '', act = s => () => tasks.push(s);
  Object.assign(c, {
    ymd: () => DAY, briefState: o => o.s, bRows: () => rows, myBriefs: k => rows.filter(o => String(o.r[BC['카카오id']]) === String(k)),
    bLog: r => logs.push(r), setB: (row, col, v) => { writes.push([row, col, v]); const o = rows.find(x => x.row === row); if (o && col === '최근발송일') o.r[BC['최근발송일']] = v; },
    bAdminIds: () => (admin ? ['A'] : []), briefAdToday: () => null, book: () => ({ getSheetByName: () => (partners.length ? {} : null) }),
    dpPlusFor: k => partners.find(p => p.k === k) || null,
    userBriefMap: () => um, briefChannels: () => ({ kakao: true }), bDeg: () => false, bSup: M => !!(M && M.sup),
    bFetchJson: u => (/qa\.json/.test(u) ? { date: DAY, mode: state.__qa || 'normal', at: 'x' } : { date: DAY, kr: { n: 3 }, status: 'ok' }),
    bHoldAlert: act('hold-alert'), bOps: (key, d, sub) => { ops.push([key, sub]); return true; },
    axMorning: () => null, bPrefetch: noop, mailBatchBegin: noop, mailBatchEnd: noop, capRecord: noop, mailLeftNow: () => 99,
    briefPiece: (S, a) => ({ nm: a.g, n: 1, hi: 0, fact: '사실', items: [], pro: [], url: 'https://x/?' }), bPieceLabel: nil, bDegBanner: nil,
    briefWeeklyHtml: nil, briefMarketHtml: nil, briefKitHtml: nil, bpMailHtml: nil, bKey: nil,
    mailSend: (m, done) => { mail.push(m); if (done) done({ ok: true }); return { ok: true }; },
    bmOn: () => bm, bmEligibleRow: r => !!(rows.find(o => o.r === r) || {}).bm, kstMin: () => 8 * 60 + 10, hashOf: s => 'h' + s,
    bmCompose: () => ({ text: 't', buttons: [] }), bmSend: to => { bmSent.push(to); return { ok: true }; }, bmFcPrune: noop,
    solapiSend: to => { kakao.push(to); return { ok: true }; }, briefKakaoVars: () => ({}),
    briefExpiry: act('expiry'), briefCleanup: act('cleanup'), bbtDaily: act('trial'), baBillDaily: act('billing'), dpDaily: act('partner'), mvDaily: act('move'),
    baTrialEnded: noop, briefAmRecheck: noop, dpImpFlush: noop, dpSplit: () => ({ dn: '' }),
    axRows: () => [{}], axSubOf: () => ({ k: 'A', id: 'A', state: '활성', prefs: { rp: true, kinds: {} }, sent: 0 }), axCanSend: () => true, axCtx: () => ({ date: DAY }),
    axSentAll: () => ({}), axBuild: () => ({}), calWeekDone: () => true, pvItemsFor: () => [], axSendWithCal: () => { alerts.push('alert'); return { ok: true }; },
    axCleanup: noop, rpReady: () => true, axHomesMap: noop, axFavsMap: noop, axKeyId: nil, rpCardsFor: () => [{}], rpMailHtml: () => ({ html: '' }), rpLinksFor: noop,
    axSend: () => { alerts.push('report'); return { ok: true }; }, axDone: noop, axMsg: () => ({ html: '' }), calInto: nil, rpMark: noop
  });
  return { c, state, logs, writes, mail, kakao, bmSent, tasks, ops, alerts, rows, BC };
}
const OWNER_MAILS = ['owner-admin@example.invalid', 'fp-owner@example.invalid', 'prop-owner@example.invalid', 'ops-owner@example.invalid'];
const OWNER_PHONES = ['01000000001', '01000000002'];
const PROP = { BRIEF_OWNER_EXCLUDE_DAILY_EMAIL: 'x@example.invalid, Prop-Owner@example.invalid' };
const tos = arr => arr.map(m => String(m.to || m).trim().replace(/^'/, '').trim().toLowerCase());
const noOwner = (got, what) => { for (const t of tos(got)) assert.ok(!OWNER_MAILS.includes(t) && !OWNER_PHONES.includes(t), `${what}: 대표 쪽으로 나감 ${t}`); };

// ---------- 0. 스위치 자체 ----------
test('스위치 기본값 all(v210 대표 12/23 22:40 — 구독자 전원 중단) · 실제 대표 수신처 지문 2개(주소 원문 없음) · 이메일 주소 원문이 서버 코드에 없음', () => {
  assert.match(GS, /const BRIEF_DAILY_STOP = 'all';/);
  const m = GS.match(FP_RE); assert.ok(m); const list = m[0].match(/'[0-9a-f]{64}'/g) || []; assert.equal(list.length, 2);
  assert.ok(!/hanmail\.net/i.test(GS.slice(GS.indexOf('const BRIEF_DAILY_STOP'), GS.indexOf('function briefMail('))), '대표 주소 원문 금지');
});

// ---------- 1. 7·9시 정기(정상·보완) ----------
for (const sup of [false, true]) test(`briefDaily ${sup ? '[보완]' : '정상'}: 대표·운영자 쪽 이메일·카카오 0통, 다른 가입자 그대로, 후처리·BRIEF_SENT 그대로`, () => {
  const h = load({ prop: PROP });
  if (sup) h.c.bFetchJson = u => (/qa\.json/.test(u) ? { date: DAY, mode: 'normal' } : { date: DAY, kr: { n: 3 }, sup: true });
  const sent = h.c.briefDaily();
  assert.equal(sent, 2);
  assert.deepEqual(tos(h.mail), ['other@example.invalid']); assert.deepEqual(h.kakao, ['01099999999']);
  noOwner(h.mail, '이메일'); noOwner(h.kakao, '카카오');
  assert.ok(!h.writes.some(w => ['own', 'ak', 'fp', 'pr', 'me'].includes(w[0])), '대표 쪽 행에 최근발송일을 적지 않음');
  for (const id of ['own', 'ak', 'fp', 'pr', 'me']) assert.ok(h.logs.some(x => x[1] === id && /모닝 브리핑 중단/.test(x[3])), id + ' 중단 기록');
  assert.deepEqual(h.tasks, ['trial', 'billing', 'expiry', 'partner', 'move', 'cleanup']);
  assert.equal(h.state.BRIEF_SENT, DAY);
  h.c.briefDaily(); assert.equal(h.mail.length, 1, '같은 날 다시 돌려도 그대로');
});

test('속성이 하나도 없어도(12/17~22 재발송 상황) 운영자 계정·지문·스크립트 계정 주소는 0통', () => {
  const h = load({});
  h.c.briefDaily();
  assert.deepEqual(tos(h.mail).sort(), ['other@example.invalid', 'prop-owner@example.invalid'].sort(), '속성 주소만 빠지면 그 주소는 나감(속성 없는 상태의 정확한 범위)');
  noOwner(h.mail.filter(m => !/prop-owner/i.test(m.to)), '이메일');
  assert.deepEqual(h.kakao, ['01099999999']);
});

test('운영자 표시가 꺼져 있어도 지문·속성·스크립트 계정 주소는 0통', () => {
  const h = load({ admin: false, prop: PROP, only: ['fp', 'pr', 'me', 'b'] });
  h.c.briefDaily(); assert.deepEqual(tos(h.mail), ['other@example.invalid']);
});

test('대조: 스위치를 off 로 바꾸면 같은 가짜 환경에서 대표 쪽으로 실제로 나감(시험이 발송을 잡아냄을 증명)', () => {
  const h = load({ scope: 'off', prop: PROP });
  h.c.briefDaily();
  assert.equal(tos(h.mail).filter(t => t === 'owner-admin@example.invalid').length, 3, '운영자 45곳 → 3통');
  assert.ok(tos(h.mail).includes('fp-owner@example.invalid') && h.kakao.includes('01000000001'));
});

// ---------- 2. 품질 검사 보류·자료 대기 뒤 재개(briefRecover → briefDaily) ----------
for (const key of ['BRIEF_HOLD', 'BRIEF_WAIT']) test(`briefRecover 재개(${key}): 대표 쪽 0통 · 다른 가입자에게만 · 재개 운영 메일은 보낸 통이 있을 때만`, () => {
  const h = load({ prop: Object.assign({ [key]: DAY }, PROP) });
  assert.equal(h.c.briefRecover(), 'resumed:2'); noOwner(h.mail, '재개'); noOwner(h.kakao, '재개 카카오');
  assert.deepEqual(tos(h.mail), ['other@example.invalid']); assert.ok(h.ops.some(o => o[0] === 'resume'));
  const h2 = load({ prop: Object.assign({ [key]: DAY }, PROP), only: ['own', 'ak', 'fp', 'pr', 'me'] });
  assert.equal(h2.c.briefRecover(), 'resumed:0'); assert.equal(h2.mail.length + h2.kakao.length, 0);
  assert.ok(!h2.ops.some(o => o[0] === 'resume'), "0통이면 '보류했던 브리핑을 보냈어요' 메일 없음");
  assert.equal(h2.state.BRIEF_SENT, DAY);
});

test('보류(hold) 중에는 아무에게도 안 보냄(예전 그대로)', () => {
  const h = load({ prop: Object.assign({ __qa: 'hold' }, PROP) });
  assert.equal(h.c.briefDaily(), 'hold'); assert.equal(h.mail.length + h.kakao.length, 0);
});

// ---------- 3. 자료 회복 뒤 [추가] 브리핑 ----------
test('briefRecover [추가]: 배포 전에 아침 메일을 받은 대표 행이 있어도 [추가] 0통, 다른 가입자는 [추가] 받음', () => {
  const h = load({ prop: Object.assign({ BRIEF_DEG: DAY, BRIEF_SENT: DAY, BRIEF_DEG_AT: 'old' }, PROP) });
  h.rows.forEach(o => { o.r[h.BC['최근발송일']] = DAY; });
  assert.equal(h.c.briefRecover(), 1);
  assert.deepEqual(tos(h.mail), ['other@example.invalid']); assert.ok(/\[추가\]/.test(h.mail[0].subject));
});

// ---------- 4. 운영자 분할 발송 직접 호출 ----------
test('bAdminSend 직접 불러도 0통', () => {
  const h = load({ prop: PROP }); const o = h.rows.find(x => x.row === 'own');
  assert.equal(h.c.bAdminSend(o, o.s, h.c.userBriefMap(), DAY, Date.now(), () => ({}), {}, null, { date: DAY }, null, () => null, () => ''), false);
  assert.equal(h.mail.length, 0);
});

// ---------- 5. 카카오 브랜드 메시지(08:05) ----------
test('bmDaily: 운영자 계정 브랜드 메시지 0통, 다른 가입자 그대로', () => {
  const h = load({ bm: true, prop: PROP });
  const r = h.c.bmDaily(); assert.equal(r.sent, 1); assert.deepEqual(h.bmSent, ['01088888888']);
  const h2 = load({ bm: true, prop: PROP }); h2.c.briefDaily(); noOwner(h2.kakao, '알림톡');
  assert.ok(!h2.kakao.includes('01088888888'), '브랜드 메시지 대상은 7시 알림톡에서 빠짐(예전 그대로)');
});

// ---------- 6. 동네 파트너(이용권 없는 파트너 이메일) ----------
test('dpPlusBriefs: 대표 주소·운영자 계정 파트너 0통, 다른 파트너 그대로', () => {
  const partners = [{ k: 'A', mail: 'partner-of-admin@example.invalid', pid: 'p1', keys: ['11680'] }, { k: 'Z1', mail: 'FP-OWNER@example.invalid', pid: 'p2', keys: ['11680'] },
    { k: 'Z2', mail: 'partner@example.invalid', pid: 'p3', keys: ['11680'] }];
  const h = load({ partners, prop: PROP, only: ['b'] });
  const um = { A: { areas: [{ g: 'x' }] }, Z1: { areas: [{ g: 'x' }] }, Z2: { areas: [{ g: 'x' }] } };
  assert.equal(h.c.dpPlusBriefs(DAY, um, () => ({}), {}, { date: DAY }), 1);
  assert.deepEqual(tos(h.mail), ['partner@example.invalid']);
});

// ---------- 7. 최종 관문 ----------
test('briefMail 최종 관문: 대표 주소 모든 모양(대소문자·작은따옴표·공백)이 던지고 보내지 않음', () => {
  const h = load({ prop: PROP });
  for (const to of ["'Owner-Admin@Example.invalid ", ' FP-OWNER@example.invalid', 'prop-owner@EXAMPLE.invalid', 'ops-owner@example.invalid'])
    assert.throws(() => h.c.briefMail(to, DAY, [], { id: 'x', product: 'p', start: 's', end: 'e' }, true, {}, {}), /모닝 브리핑 중단/);
  assert.equal(h.mail.length, 0);
  h.c.briefMail('other@example.invalid', DAY, [], { id: 'x', product: 'p', start: 's', end: 'e' }, true, {}, {}); assert.equal(h.mail.length, 1);
});

// ---------- 8. 전체 중단(all) ----------
for (const how of ['code', 'property']) test(`전체 중단 all(${how}): 모든 길 0통 · 후처리·BRIEF_SENT 그대로`, () => {
  const h = how === 'code' ? load({ scope: 'all', bm: true }) : load({ bm: true, prop: { BRIEF_DAILY_STOP: 'ALL' } });
  h.c.briefDaily(); h.c.bmDaily();
  assert.equal(h.mail.length + h.kakao.length + h.bmSent.length, 0);
  assert.deepEqual(h.tasks, ['trial', 'billing', 'expiry', 'partner', 'move', 'cleanup']); assert.equal(h.state.BRIEF_SENT, DAY);
  const h2 = how === 'code' ? load({ scope: 'all', prop: { BRIEF_DEG: DAY, BRIEF_SENT: DAY, BRIEF_DEG_AT: 'old' } }) : load({ prop: { BRIEF_DAILY_STOP: 'all', BRIEF_DEG: DAY, BRIEF_SENT: DAY, BRIEF_DEG_AT: 'old' } });
  h2.rows.forEach(o => { o.r[h2.BC['최근발송일']] = DAY; }); assert.equal(h2.c.briefRecover(), 0); assert.equal(h2.mail.length, 0);
});

test('속성은 범위를 좁히지 못함(BRIEF_DAILY_STOP=off 속성이어도 대표는 계속 0통)', () => {
  const h = load({ prop: Object.assign({ BRIEF_DAILY_STOP: 'off' }, PROP) }); h.c.briefDaily(); noOwner(h.mail, '이메일'); noOwner(h.kakao, '카카오');
});

// ---------- 9. 영향 없어야 하는 것 ----------
test('별도 동의 알림: 브리핑이 멈춘 대표는 알림을 따로 받음(누락 없음)', () => {
  const h = load({ prop: PROP });
  assert.equal(h.c.axBriefMail('A'), null); assert.ok(h.c.axBriefMail('B'));
  assert.equal(h.c.alertsDaily(), 1); assert.deepEqual(h.alerts, ['alert']);
});
test('월요일 내 집 성적표(주간) 그대로 나감', () => {
  const h = load({ prop: PROP, monday: true }); assert.equal(h.c.reportWeekly(), 1); assert.deepEqual(h.alerts, ['report']);
});

function fnOf(src, at) { const head = src.lastIndexOf('\nfunction ', at); return (src.slice(head + 10).match(/^(\w+)/) || [])[1]; }
test('중단 스위치를 부르는 곳은 구형 일일 브리핑 발송 함수뿐(비서톡·주간·결제 쪽에 번지지 않음)', () => {
  const callers = new Set(); let i = -1;
  while ((i = GS.indexOf('bDailyStopped_(', i + 1)) >= 0) callers.add(fnOf(GS, i));
  assert.deepEqual([...callers].sort(), ['axBriefMail', 'bAdminSend', 'bDailyStopped_', 'bSkipDailyMail_', 'bmDaily', 'briefDaily', 'briefMail', 'briefRecover', 'dpPlusBriefs'].sort());
  const body = name => { const a = GS.indexOf('\nfunction ' + name + '('); assert.ok(a >= 0, name); const b = GS.indexOf('\nfunction ', a + 5); return GS.slice(a, b); };
  for (const f of ['pushOmTargets', 'pushDailyTargets', 'pushTestNote', 'omTestTake', 'ownerDeviceCheck', 'reportWeekly', 'alertsDaily'])
    assert.ok(!/bDailyStopped_|bSkipDailyMail_|BRIEF_DAILY_STOP/.test(body(f)), f + ' 는 스위치와 무관');
  const wdir = path.join(__dirname, '..', 'worker', 'src');
  for (const f of fs.readdirSync(wdir)) assert.ok(!/BRIEF_DAILY_STOP|bDailyStopped_/.test(fs.readFileSync(path.join(wdir, f), 'utf8')), 'worker ' + f);
});

test('비서톡(대표 아침·공용 아침·기기 수신 확인·Cloudflare) 기존 회귀 시험이 이 서버 코드로 그대로 통과', () => {
  for (const f of ['om-direct-test.js', 'daily-all-test.js', 'push-ack-test.js', 'cf-worker-test.js']) {
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', timeout: 240000 });
    assert.equal(r.status, 0, f + '\n' + String(r.stdout).slice(-400) + String(r.stderr).slice(-400));
  }
});
