/* 모든 사용자 공용 아침 원고(daily-msg.json) 08:00 직접 발송 — worker/src/morning.js(dailyMorning), 서버 v170(pushDailyTargets·pushDailyLedger), sw.js, 내 비서 화면
   대표 12/18 13:02 '아침 원고는 모든 사용자에게 맞게'. 아무것도 실제로 보내지 않아요(가짜 서버·가짜 중계).
   ① 원고 검사 ② 08:00 흐름(대표 원고 뒤에 공용 원고·이미 보냄·원고 없음·대상 없음·대표 길 그대로) ③ 서버 대상 고르기·기록 중복 막기 ④ 서비스 워커 ⑤ 화면
   실행: node tools/daily-all-test.js */
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', n, got === undefined ? '' : JSON.stringify(got).slice(0, 300)); } };

(async () => {
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dya-'));
  fs.copyFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), path.join(TMP, 'morning.mjs'));
  const M = await import(path.join(TMP, 'morning.mjs'));
  const day = '2026-12-19', T0 = Date.parse('2026-12-18T23:00:00Z');   // 12/19 08:00 KST
  const dy = { id: 'daily-20261219-v1', day, text: '좋은 아침이에요! 12월 19일 토요일 아침 소식이에요.\n\n**서울 매매 3주 연속 하락, 전세는 상승**\n본문이 이어져요. 숫자와 출처가 있어요.', choices: [['서울 전세 더 보기', '서울 전세 흐름 알려줘']] };
  dy.sha256 = await M.sha256hexBytes(dy.text);

  /* ① 검사 */
  check('① 오늘 공용 원고 통과', (await M.checkDaily(dy, day)) === '');
  check('① 날짜·id·해시·대표 호칭·빈 원고는 막음', (await M.checkDaily(dy, '2026-12-20')) === 'date' && (await M.checkDaily(Object.assign({}, dy, { id: 'daily-20261218-v1' }), day)) === 'id'
    && (await M.checkDaily(Object.assign({}, dy, { text: dy.text + '!' }), day)) === 'sha_mismatch' && (await M.checkDaily(null, day)) === 'date'
    && (await M.checkDaily({ id: '', day: '', text: '', sha256: '', choices: [] }, day)) === 'date');
  const bad = Object.assign({}, dy, { text: '대표님 좋은 아침이에요! ' + dy.text }); bad.sha256 = await M.sha256hexBytes(bad.text);
  check('① 공용 원고에 대표님 호칭 금지', (await M.checkDaily(bad, day)) === 'owner_word');
  const pl = M.dailyPayloadOf(dy);
  check('① 알림 내용 t:dy · id·해시·날짜·제목·핵심 줄', pl.t === 'dy' && pl.mid === dy.id && pl.msha === dy.sha256 && pl.day === day && /^좋은 아침이에요/.test(pl.ti) && pl.bd === '서울 매매 3주 연속 하락, 전세는 상승', pl);

  const nm = Object.assign({}, dy, { text: '{name}, ' + dy.text }); nm.sha256 = await M.sha256hexBytes(nm.text);
  check('① 호칭 자리 {name} 은 알림 제목에서 지움(닉네임은 서버로 안 감)', (await M.checkDaily(nm, day)) === '' && /^좋은 아침이에요/.test(M.dailyPayloadOf(nm).ti) && !/\{name\}/.test(JSON.stringify(M.dailyPayloadOf(nm))));
  { const H0 = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8'); check('① 화면: {name} → 닉네임님 / 없으면 지움', /function nameFill\(t\)/.test(H0) && /t: nameFill\(cfg\.text\)/.test(H0)); }

  /* ② 08:00 흐름 */
  const env = { GAS_URL: 'https://x', PUSH_TOKEN: 't', VAPID_PUBLIC_KEY: 'p', VAPID_PRIVATE_KEY: 'q' };
  const om = { v: '2', id: 'owner-20261219-v1', date: day, from: day, to: day, send: true, text: '좋은 아침이에요, 대표님! 12월 19일 토요일입니다. 오늘 챙길 소식이에요.\n\n**서울 매매 3주 연속 하락**\n본문.' };
  om.sha256 = await M.sha256hexBytes(om.text);
  const ids = n => Array.from({ length: n }, (_, i) => ({ id: (i.toString(16) + 'f'.repeat(32)).slice(0, 32), e: 'https://fcm.googleapis.com/fcm/send/' + i, p: 'x', a: 'y' }));
  const fake = o => { const calls = []; let at = 0; const page = req => { const it = o.sent ? [] : (o.fr || []).slice(at, at + 5); at += it.length; return { ok: true, proto: 2, request: req, items: it, sent: !!o.sent, left: o.sent ? 0 : (o.fr || []).length - at, total: 5, withKey: 4, owner: 1 }; }; return { calls, gas: async b => { calls.push(b); if (b.action === 'pushTestStatus') return { ok: true, ledger: [], log: [] }; if (b.action === 'pushOmLedger' && b.claim) return { ok: true, request: 'cf-1' }; if (b.action === 'pushOmTargets') return { ok: true, single: 1, items: o.own || [], own: (o.own || []).length, noKey: 0 }; if (b.action === 'pushDailyTargets') return page(b.request); if (b.action === 'pushDailyLedger' && b.next) return { ok: true, next: page(b.next.request) }; return { ok: true }; } }; };
  const OWN = [{ id: 'a'.repeat(32), e: 'https://fcm.googleapis.com/fcm/send/o', p: 'x', a: 'y' }], FR = ids(23);
  let f = fake({ own: OWN, fr: FR }), sent = [];
  let r = await M.morning(env, T0, { om, dy, gas: f.gas, sendOne: async (t, txt) => { const j = JSON.parse(txt); sent.push([t.id, j.t, j.mid]); return t.id === FR[1].id ? { ok: false, gone: true } : { ok: true }; } });
  const leds = f.calls.filter(x => x.action === 'pushDailyLedger'), led = leds.length && Object.assign({}, leds[0], { res: [].concat(...leds.map(x => x.res)) });
  check('② 대표 원고는 대표 기기에만 t:om, 그 뒤 공용 원고는 지인 기기 23대에 t:dy', r.act === 'send' && r.okN === 1 && sent.filter(s => s[1] === 'om').map(s => s[0]).join() === OWN[0].id && sent.filter(s => s[1] === 'dy').length === 23 && !sent.some(s => s[1] === 'dy' && s[0] === OWN[0].id), [r, sent.length]);
  check('② 공용 원고 기록: 23대 중 22대 · 만료 1대 지우라고', r.dy && r.dy.act === 'send' && r.dy.okN === 22 && led && led.mid === dy.id && led.msha === dy.sha256 && led.proto === 2 && led.res.length === 23 && led.res.filter(x => x[1] === 'ok').length === 22 && led.res.filter(x => x[1] === 'gone').map(x => x[0]).join() === FR[1].id && led.day === day, [r.dy, led]);
  f = fake({ own: OWN, fr: FR, sent: true }); sent = [];
  r = await M.morning(env, T0 + 10 * 6e4, { om, dy, gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt).t); return { ok: true }; } });
  check('② 이미 보낸 공용 원고는 다시 안 보냄', r.dy && r.dy.why === 'already_sent' && !sent.includes('dy'), r.dy);
  f = fake({ own: OWN, fr: FR }); sent = [];
  r = await M.morning(env, T0, { om, dy: Object.assign({}, dy, { day: '2026-12-18' }), gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt).t); return { ok: true }; } });
  check('② 오늘 공용 원고가 없으면 아무것도 안 보냄(대체물 없음) · 대표 원고는 그대로', r.act === 'send' && r.dy && r.dy.act === 'skip' && /^msg_/.test(r.dy.why) && !sent.includes('dy') && sent.includes('om') && !f.calls.some(x => x.action === 'pushDailyTargets'), r);
  f = fake({ own: OWN, fr: [] });
  r = await M.morning(env, T0, { om, dy, gas: f.gas, sendOne: async () => ({ ok: true }) });
  check('② 받을 지인 기기 0대면 조용히 건너뜀(기기 수 함께)', r.dy && r.dy.why === 'no_target' && r.dy.total === 5 && r.dy.withKey === 4 && !f.calls.some(x => x.action === 'pushDailyLedger'), r.dy);
  f = fake({ own: [], fr: FR }); sent = [];
  r = await M.morning(env, T0, { om: Object.assign({}, om, { date: '2026-12-18' }), dy, gas: f.gas, sendOne: async (t, txt) => { sent.push(JSON.parse(txt).t); return { ok: true }; } });
  check('② 대표 원고가 없어도 공용 원고는 보냄', r.act === 'skip' && r.dy && r.dy.act === 'send' && sent.length === 23 && sent.every(x => x === 'dy'), r);
  f = fake({ own: OWN, fr: FR });
  r = await M.morning(env, T0 - 60 * 6e4, { dy, gas: f.gas });
  check('② 07:00 점검 시간에는 공용 원고를 보내지 않음', !r.dy && !f.calls.some(x => x.action === 'pushDailyTargets'), r);
  f = fake({ own: OWN, fr: FR });
  r = await M.morning(env, T0, { om, gas: f.gas, sendOne: async () => ({ ok: true }) });
  check('② 대표 원고만 넣은 시험(예전 시험)은 결과 모양 그대로(dy 없음)', r.act === 'send' && !('dy' in r) && !f.calls.some(x => x.action === 'pushDailyTargets'), r);
  r = await M.morning({ GAS_URL: 'x' }, T0, { dy });
  check('② 비밀값 없으면 아무것도 안 함', r.why === 'no_secrets' && !r.dy);
  const src = fs.readFileSync(path.join(ROOT, 'worker', 'src', 'morning.js'), 'utf8');
  check('② 공용 원고 주소는 같은 폴더 daily-msg.json', /RAW_DAILY = RAW\.replace\(\/owner-msg\\\.json\$\/, 'daily-msg\.json'\)/.test(src));

  /* ③ 서버 */
  const gs = fs.readFileSync(path.join(ROOT, 'tools', 'agent-backend.gs'), 'utf8');
  const cut = (a, b) => gs.slice(gs.indexOf(a), gs.indexOf(b, gs.indexOf(a)));
  const plan = new Function('const pushKeyUsable = () => true;\n' /* 키 모양 판정은 push-badkey-1229-test.js */ + cut('function pushDailyTargetsPlan', 'function pushDailyLedgerGet') + '\nreturn pushDailyTargetsPlan;')();
  const ky = JSON.stringify({ p: 'P', a: 'A' });
  const rows = [['k' + 'a'.repeat(32), 'https://fcm.googleapis.com/1', 1, '', '', '', '', ky, 1], ['k' + 'b'.repeat(32), "'https://fcm.googleapis.com/2", 1, '', '', '', '', ky, ''], ['k' + 'c'.repeat(32), 'https://fcm.googleapis.com/3', 1, '', '', '', '', '', ''], ['k' + 'd'.repeat(32), 'https://fcm.googleapis.com/4', 0, '', '', '', '', ky, ''], ['k' + 'e'.repeat(32), 'https://fcm.googleapis.com/5', 1, '', '', '', '', ky, '']];
  const p = plan(rows, 'e'.repeat(32), [], dy.id, dy.sha256);
  check('③ 대상: 대표(대표=1·고정 번호) 빼고, 아침 켬·공개 키 있는 기기만 · 주소 앞 따옴표 없앰', p.items.length === 1 && p.items[0].id === 'b'.repeat(32) && p.items[0].e === 'https://fcm.googleapis.com/2' && !p.sent, p);
  check('③ 기기 수: 전체 5 · 키 있음 4 · 대표 2', p.total === 5 && p.withKey === 4 && p.owner === 2, p);
  const big = Array.from({ length: 250 }, (_, i) => ['k' + (i.toString(16) + '0'.repeat(32)).slice(0, 32), 'https://fcm.googleapis.com/' + i, 1, '', '', '', '', ky, '']);
  check('③ 한 번에 최대 200대(나머지는 left 로 알림 — #341)', plan(big, '', [], dy.id, dy.sha256).items.length === 200 && plan(big, '', [], dy.id, dy.sha256).left === new Set(big.map(r => r[0])).size - 200);
  const ps = plan(rows, '', [{ mid: dy.id, msha: dy.sha256, status: 'accepted' }], dy.id, dy.sha256);
  check('③ 이미 보낸 원고면 대상 없음(sent)', ps.sent && !ps.items.length);
  const ledP = new Function('const DAILY_MID = /^daily-(\\d{8})-v\\d{1,3}$/;\n' + cut('function pushDailyMsgOk', '/** 합계 원장') + cut('function pushDailyLedgerPlan', '/** 결과 기록 {proto:2') + '\nreturn pushDailyLedgerPlan;')();
  const b = { mid: dy.id, msha: dy.sha256, day, n: 3, okN: 2 };
  const e1 = ledP([], b, T0);
  check('③ 예전 방식 기록: 받은 기기 있으면 accepted', e1.entry && e1.entry.status === 'accepted' && e1.entry.okN === 2 && e1.entry.n === 3, e1);
  check('③ 기록: 같은 원고 두 번 안 감 · 날짜·모양 틀리면 거절 · 0대면 failed', ledP([e1.entry], b, T0).err === 'message_already_sent' && ledP([], Object.assign({}, b, { day: '2026-12-20' }), T0).err === 'message_invalid' && ledP([], Object.assign({}, b, { mid: 'owner-20261219-v1' }), T0).err === 'message_invalid' && ledP([], Object.assign({}, b, { okN: 0 }), T0).entry.status === 'failed');
  check('③ 서버 판 v170 · 두 요청 모두 PUSH_TOKEN 인증 · 따로 보관(PUSH_DAILY_LEDGER) · 대표 줄은 안 지움', /const SERVER_VERSION = 'v(?:1(?:7[0-9]|[89][0-9])|[2-9]\d\d)';/.test(gs) && /pushDailyTargets'\) return pushTok\(b\) \?/.test(gs) && /pushDailyLedger'\) return pushTok\(b\) \?/.test(gs) && /PUSH_ACTIONS = \{[^}]*pushDailyTargets: 1, pushDailyLedger: 1,/.test(gs) && /setProperty\('PUSH_DAILY_LEDGER'/.test(gs) && /Number\(rows\[i\]\[8\]\) !== 1 && gone\.indexOf/.test(gs));

  /* ④ 서비스 워커 */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const omP = new Function(sw.slice(sw.indexOf('function omPayload'), sw.indexOf('async function omShow')) + '\nreturn omPayload;')();
  const ev = j => ({ data: { json: () => j } });
  check('④ t:dy 알림: 모양 맞으면 띄움 · daily id 가 아니거나 날짜 다르면 예전 길', omP(ev(pl)) && omP(ev(pl)).t === 'dy' && omP(ev(Object.assign({}, pl, { mid: 'owner-20261219-v1' }))) === null && omP(ev(Object.assign({}, pl, { mid: 'daily-20261218-v1' }))) === null);
  const put = [];
  const omShow = new Function('asstPut', sw.slice(sw.indexOf('async function omShow'), sw.indexOf("self.addEventListener('push'")) + '\nreturn omShow;')(async (k, v) => put.push([k, v]));
  const shown = await omShow(omP(ev(pl)));
  check('④ 공용 원고는 기기에 dysend 로 남기고 대표용 미리 보기 주소가 아님', put[0][0] === 'dysend' && put[0][1][1] === dy.id && shown.pv === false && shown.id === 'dy:' + dy.id && shown.body === pl.bd, [put, shown]);
  put.length = 0; const s2 = await omShow(omP(ev(Object.assign({}, pl, { t: 'om', mid: 'owner-20261219-v1' }))));
  check('④ 대표 원고는 예전 그대로 omsend · 미리 보기', put[0][0] === 'omsend' && s2.pv === true && s2.id === 'om:owner-20261219-v1');

  /* ⑤ 화면 */
  const html = fs.readFileSync(path.join(ROOT, 'assistant', 'index.html'), 'utf8');
  const da = fs.readFileSync(path.join(ROOT, 'assistant', 'daily-msg.json'), 'utf8');
  /* 12/22: 공용 원고는 날마다 실제 원고로 올라옴(#509 daily-20261222-v1) — 비어 있는 자리 파일만 맞다고 보던 검사가 그날부터 늘 실패.
     자리 파일(비어 있음)이거나, 그 원고 날짜 기준 발송 검사(checkDaily — 날짜·id·해시·대표 호칭·길이)를 통과하는 원고여야 함 */
  { const D = JSON.parse(da), empty = D.day === '' && D.text === '';
    check('⑤ 공용 원고 파일: 비어 있는 자리 파일이거나 그날 발송 검사를 통과하는 원고', empty || (await M.checkDaily(D, D.day)) === '', empty ? '' : await M.checkDaily(D, D.day)); }
  const fn = html.slice(html.indexOf('function nameFill'), html.indexOf('function omApply'));
  check('⑤ 화면: 오늘·daily id·해시 맞을 때만 · 대표 원고가 오늘 있으면 안 보임 · 고를 질문 3개까지', /cfg\.day !== TODAY/.test(fn) && /h !== cfg\.sha256/.test(fn) && /\^om:owner-/.test(fn) && /slice\(0, 3\)/.test(fn) && /om: 1, dy: 1/.test(fn) && /dyApply\(r\[8\], r\[9\]\)/.test(html));
  const log = []; let pushed = null;
  const ctx = { CHAT: { log: () => log, push: a => { pushed = a; log.push(...a); }, repaint: () => {} }, TODAY: day, OMX: { split: () => ({ today: log }) }, dk: t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10), T: () => {} };
  const dyA = new Function('CHAT', 'TODAY', 'OMX', 'dk', 'T', 'st', fn + '\nreturn dyApply;')(ctx.CHAT, ctx.TODAY, ctx.OMX, ctx.dk, ctx.T, { get: () => '' });
  check('⑤ 해시 다르면 안 보임', dyA(dy, 'x'.repeat(64)) === false && !pushed);
  check('⑤ 맞으면 한 번 보이고 두 번째는 안 겹침', dyA(dy, dy.sha256) === true && pushed && pushed[0].id === 'dy:' + dy.id && pushed[0].choices.length === 1 && dyA(dy, dy.sha256) === false && log.length === 1);
  log.length = 0; log.push({ who: 'bot', om: 1, id: 'om:owner-20261219-v1', at: T0 });
  check('⑤ 대표 기기: 오늘 대표 원고가 있으면 공용 원고는 안 보임', dyA(dy, dy.sha256) === false);
  const strip = html.replace(/<!--[\s\S]*?-->/g, '');
  check('⑤ 화면 글자에 서비스 이름 그대로 쓰지 않음(주석 밖)', !/집예보/.test(fn.replace(/\/\*[\s\S]*?\*\//g, '')) && strip.length > 0);

  console.log(`공용 아침 원고 발송: ${pass}개 통과, ${fail}개 실패`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('시험 오류', e && e.stack); process.exit(1); });
