/* 대표 전용 첫 아침 톡(engine #132 댓글 7534930842 원고) 시험 — node tools/owner-msg-test.js
   ① 원고 글자 완전 일치(정본 해시) ② 오늘 기록만 나눔(어제 이전 보존) ③ 한 번만 ④ 미리 보기 기기 아니면 안 보임 ⑤ XSS 안전 ⑥ 화면·알림 연결 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const OM = require('../assets/owner-msg.js');
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('실패: ' + n); } else console.log('통과: ' + n); };

const cfg = JSON.parse(R('tools/fixtures/owner-msg-20261209.json'));   // 12/9 정본을 고정 시험 자료로(매일 바뀌는 assistant/owner-msg.json 과 분리)
const EXPECTED = "좋은 아침이에요, 대표님! ☀️\n12월 9일 수요일, 오늘 접수하는 청약과 내년 전세시장에 영향을 줄 중요한 소식을 챙겨봤어요.\n\n**계양신도시 카이브 유보라, 무순위 366가구 접수**\nAC3블록 190가구 · AC4블록 176가구. 오늘 12월 9일 접수 일정이 잡혀 있어요. 신청 자격과 분양 조건은 공고별로 확인해야 해요.\n출처: 집예보 12월 9일 청약 자료.\n\n**내년 서울 갱신 전세계약 3만 4천여 건 만기**\n2027년 만기 예정 34,483건. 신규 보증금과의 격차 중앙값은 1억 7,250만 원이에요. 강남구 3,621건, 송파구 2,963건으로 집계됐어요. 내년 전세 재계약이나 이사를 준비한다면 미리 자금 계획을 점검해 보세요.\n출처: 12월 6일 연합뉴스 실거래 분석(비교 가능 11,481건).\n\n**송파구 헬리오시티와 파크리오, 전용 84㎡대는 얼마에 거래됐을까요?**\n헬리오시티 전용 84.98㎡ 28억 7천만 원(11월 25일·16층), 파크리오 전용 84.79㎡ 29억 4,700만 원(11월 26일·29층). 가격뿐 아니라 평형별 거래 흐름과 주변 환경도 함께 비교해 볼 수 있어요.\n출처: 집예보 자체 실거래 자료. 개별 거래 사례이며 현재 매물가격은 아니에요.";
const CHOICES = [["청약 조건과 분양가격 알아보기","계양신도시 카이브 유보라 AC3블록과 AC4블록 무순위 청약 조건과 분양가격 비교해줘"],["내 관심 단지 전세가격 확인하기","내 관심 단지의 최근 전세가격과 내년 재계약 자금 계획 알아봐줘"],["두 아파트 실거래 비교하기","헬리오시티와 파크리오 전용 84㎡대 실거래 비교해줘"]];
ok('원고 글자 완전 일치(정본)', cfg.text === EXPECTED);
ok('자료 모양·기간·출처', OM.valid(cfg) && cfg.id === 'owner-20261209-v1' && cfg.from === '2026-12-09' && cfg.to === '2026-12-09' && cfg.src === "engine#132 comment 7534930842");
ok('선택 단추와 질문 일치', JSON.stringify(cfg.choices) === JSON.stringify(CHOICES));

/* ③④ 보이는 조건 */
const mk = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const ls = mk();
ok('미리 보기 기기 아니면 안 보임', OM.active(cfg, '2026-12-09', false, ls) === false);
ok('기간 밖이면 안 보임', OM.active(cfg, '2026-12-10', true, ls) === false && OM.active(cfg, '2026-12-08', true, ls) === false);
ok('미리 보기 기기·오늘이면 보임', OM.active(cfg, '2026-12-09', true, ls) === true);
OM.markSeen(ls, cfg.id);
ok('한 번만(보인 뒤엔 다시 지우지 않음)', OM.active(cfg, '2026-12-09', true, ls) === false);
ok('망가진 자료는 안 보임', !OM.active({ id: '<x>', from: '2026-12-08', to: '2026-12-08', text: 'a' }, '2026-12-08', true, mk()) && !OM.active(null, '2026-12-08', true, mk()));

/* ② 오늘만 나눔 */
const dk = at => new Date(at + 9 * 3600e3).toISOString().slice(0, 10);
const t = s => Date.parse(s);
const log = [
  { who: 'me', t: '어제 질문', at: t('2026-12-07T10:00:00+09:00'), id: 'a' },
  { who: 'bot', t: '어제 답', at: t('2026-12-07T10:00:01+09:00'), id: 'b' },
  { who: 'bot', hello: 1, at: t('2026-12-08T07:40:00+09:00'), id: 'hello@2026-12-08' },
  { who: 'bot', am: { kind: 'hot', head: '반포' }, at: t('2026-12-08T07:40:01+09:00'), id: 'p:x' },
  { who: 'bot', more: [{ head: 'm1' }, { head: 'm2' }], ids: ['p:y', 'p:z'], at: t('2026-12-08T07:40:02+09:00'), id: 'more:1' },
  { who: 'me', t: '삼익세라믹 시세', at: t('2026-12-08T07:52:00+09:00'), id: 'c' },
  { who: 'bot', t: '삼익세라믹 답', at: t('2026-12-08T07:52:03+09:00'), id: 'd' }
];
const S = OM.split(log, '2026-12-08', dk);
ok('어제 이전 기록 보존', S.keep.map(m => m.id).join() === 'a,b');
ok('오늘 기록(07:52 대화 포함)만 지울 대상', S.today.map(m => m.id).join() === 'hello@2026-12-08,p:x,more:1,c,d');
const F = OM.fold(S.today);
ok('오늘 아침 소식만 접힌 묶음 재료(질문·답·인사 제외)', F.ids.join() === 'p:x,p:y,p:z' && F.more.length === 3);

/* ⑤ XSS */
const x = OM.html('<img src=x onerror=alert(1)> **<script>a</script>** "q" & \'s\'');
ok('XSS 안전(태그·따옴표 이스케이프, 굵게만 b)', !/<img|<script/.test(x) && x.includes('&lt;img') && x.includes('<b>&lt;script&gt;a&lt;/script&gt;</b>') && x.includes('&quot;q&quot;'));
ok('원고 굵게 3곳', (OM.html(cfg.text).match(/<b>/g) || []).length === 3 && OM.html(cfg.text).includes('<b>계양신도시 카이브 유보라, 무순위 366가구 접수</b>'));

/* ⑥ 화면 연결 */
const P = R('assistant/index.html');
ok('화면이 owner-msg.js 를 불러옴', /<script src="\.\.\/assets\/owner-msg\.js\?v=\d+"><\/script>/.test(P));
ok('미리 보기 또는 서버 확인된 기기만 자료를 받음', P.includes('var OMR = omReceipt(false, omFetchApply);') && P.includes('preview() || receipt.length'));
ok('오늘 기록 백업, 원고 표시 시 기존 상담 유지', P.includes('LSO.setItem(OMX.BAK') && !P.slice(P.indexOf('function omApply('), P.indexOf('function anchorEl(')).includes('CHAT.clear()') && OM.BAK === 'jdj_asst_om_bak');
ok('원고는 접지 않고 전체(더 보기 없음)', /if \(m\.om\) return row\('<div class="gb bot om" style="white-space:pre-line/.test(P));
ok('선택 단추는 누를 때만 질문', P.includes("closest('[data-omq]')") && P.includes('CHAT.send(String(oc[1]))'));
ok('아침 묶음은 원고 아래 접힌 한 줄로만', P.includes('omFold(oa, oi); rows = [];') && P.includes("omm: 1, more:"));
ok('첫 화면은 원고 시작 위치', P.includes("var h = (om && morningTarget(om.id)) || log.querySelector("));   // tools/asst-first-screen-test.js 가 규칙(다시 열어도 원고부터)을 자세히
ok('입력칸 문구(대표 12/15 통일 — 집예보 비서에게 무엇이든 물어보세요)', P.includes("ph: BOTNM0 + '에게 무엇이든 물어보세요'"));
const SW = R('sw.js');
ok('알림 문장: 미리 보기 기기면 원고 첫 줄', SW.includes("ASST_URL + 'owner-msg.json'") && SW.includes("id: 'om:' + om.id"));
/* ⑦ v2 원고(engine #132·#234 — 대표 12/9 08:48 'ChatGPT 직접 등록·발송 요청, 서버 자동 검증, 이전 원고 반복·검증 안 된 내용 자동 발송 금지') */
(async () => {
  const H9 = crypto.createHash('sha256').update(cfg.text).digest('hex');
  const v2 = Object.assign({}, cfg, { v: 2, date: '2026-12-09', send: true, sha256: H9 });
  ok('v2: 오늘 원고 자동 검사 통과', OM.check(v2, '2026-12-09', { send: true }).length === 0);
  ok('v2: sha 함수 = 글자 해시', (await OM.sha(v2.text)) === H9);
  ok('v2: 날짜 지난 원고 → date_not_today', OM.check(v2, '2026-12-10').includes('date_not_today'));
  ok('v2: 기간이 하루가 아니면 거절', OM.check(Object.assign({}, v2, { to: '2026-12-10' }), '2026-12-09').includes('range_not_one_day'));
  ok('v2: id 날짜가 원고 날짜와 다르면 거절', OM.check(Object.assign({}, v2, { id: 'owner-20261208-v1' }), '2026-12-09').includes('id_format'));
  ok('v2: 발송 요청(send:true) 없으면 보내지 않음', OM.check(Object.assign({}, v2, { send: false }), '2026-12-09', { send: true }).includes('send_not_requested'));
  ok('v2: 해시 모양 검사', OM.check(Object.assign({}, v2, { sha256: 'abc' }), '2026-12-09').includes('sha_format'));
  const T = x => OM.check(Object.assign({}, v2, { text: v2.text + '\n' + x }), '2026-12-09');
  ok('v2: 단정·투자 권유 금지어', T('지금 사야 해요').some(r => /^banned:/.test(r)) && T('수익 보장').some(r => /^banned:/.test(r)) && T('무조건 올라요').some(r => /^banned:/.test(r)) && T('반드시 오릅니다').some(r => /^banned:/.test(r)));
  ok('v2: 다른 부동산 앱 이름 금지', T('직방 자료').some(r => /^brand:/.test(r)) && T('호갱노노').some(r => /^brand:/.test(r)) && !T('다방면으로 살펴봐요').some(r => /^brand:/.test(r)));
  ok('v2: 빈 자리·자리 표시 금지', T('기관명 ()').includes('placeholder') && T('undefined건').includes('placeholder') && T('{{가격}}').includes('placeholder'));
  ok('v2: 숫자 모양(쉼표 자리·쉼표 없는 큰 수)', T('34,48건').includes('number_format') && T('34483건').includes('number_format') && T('1,2345건').includes('number_format') && !T('2027년 34,483건 84.98㎡ 1억 7,250만 원').includes('number_format'));
  ok('v2: 너무 짧거나 길면 거절', OM.check(Object.assign({}, v2, { text: '짧음\n짧음' }), '2026-12-09').includes('length') && OM.check(Object.assign({}, v2, { text: 'a\n'.repeat(1001) }), '2026-12-09').includes('length'));
  ok('v2: 선택 단추 모양·금지어', OM.check(Object.assign({}, v2, { choices: [['라벨', '']] }), '2026-12-09').includes('choices') && OM.check(Object.assign({}, v2, { choices: [['지금 사야 할까', '지금 사야 해?']] }), '2026-12-09').some(r => /^choice_word:/.test(r)));
  ok('v2: 출처(src) 형식', OM.check(Object.assign({}, v2, { src: '' }), '2026-12-09').includes('src'));
  const ls2 = mk(), SENT = ['2026-12-09', v2.id, H9];
  ok('v2: 서버가 보낸 그 원고면 보임', OM.active(v2, '2026-12-09', true, ls2, SENT) === true);
  ok('v2: 서버 발송 기록 없으면 안 보임(검증 안 된 원고 자동 표시 금지)', OM.active(v2, '2026-12-09', true, ls2, []) === false && OM.active(v2, '2026-12-09', true, ls2, undefined) === false);
  ok('v2: 다른 id·다른 해시·어제 발송 기록이면 안 보임', OM.active(v2, '2026-12-09', true, ls2, ['2026-12-09', 'owner-20261209-v2', H9]) === false && OM.active(v2, '2026-12-09', true, ls2, ['2026-12-09', v2.id, 'f'.repeat(64)]) === false && OM.active(v2, '2026-12-09', true, ls2, ['2026-12-08', v2.id, H9]) === false);
  ok('v2: 날짜 지난 원고는 발송 기록이 있어도 안 보임', OM.active(v2, '2026-12-10', true, ls2, ['2026-12-10', v2.id, H9]) === false);
  ok('v2: 검사 실패 원고는 발송 기록이 있어도 안 보임', OM.active(Object.assign({}, v2, { text: v2.text + '\n무조건 올라요' }), '2026-12-09', true, ls2, SENT) === false);
  const MK = require('./owner-msg-make.js'), lg = console.log; console.log = () => {};
  const rOk = await MK.report(v2, '2026-12-09'), rBad = await MK.report(Object.assign({}, v2, { text: v2.text + '.' }), '2026-12-09'); console.log = lg;
  ok('만들기 도구 검사(report) = 발송 워크플로 검사(해시 포함)', rOk.length === 0 && rBad.includes('sha_mismatch'));
  OM.markSeen(ls2, v2.id);
  ok('v2: 같은 원고는 한 번만', OM.active(v2, '2026-12-09', true, ls2, SENT) === false);
  ok('예전 모양(v1) 원고는 지금처럼(서버 기록 없이) — 날짜 지나면 안 보임', OM.active(cfg, '2026-12-09', true, mk()) === true && OM.active(cfg, '2026-12-10', true, mk()) === false);
  ok('화면: v2 는 다시 계산한 해시가 같을 때만 + 서버에 표시 기록', P.includes('if (v2 && h !== cfg.sha256) return false;') && P.includes("action: 'pushTestShown'") && P.includes("TH.kvGet('omsend')") && P.includes('omApply(r[5], r[6], r[7])'));
  ok('알림: v2 는 서버가 보낸 원고(id·해시)와 같을 때만 원고 첫 줄, 예전 경로는 v1 만', SW.includes('async function ownerMsgNote(') && SW.includes("asstPut('omsend', [today0") && SW.includes("om.v !== 2 && om.sha256 == null") && SW.includes("importScripts('./assets/owner-msg.js?v="));

  // P0 12/12: execute actual page receipt function, not just static markup checks.
  const receiptSrc = P.slice(P.indexOf('  function omReceipt('), P.indexOf('  function omApply('));
  const rid = 'b'.repeat(32), day = '2026-12-12', mid = 'owner-20261212-v1', hh = 'a'.repeat(64);
  async function receiptCase(o = {}) {
    let calls = 0, body = null;
    const f = new Function('preview','pushEntry','LSO','PUSH','window','within','fetch','TODAY','TH',receiptSrc+'\\nreturn omReceipt;'.replace('\\n','\n'))(
      () => !!o.preview, () => !!o.push,
      {getItem: () => JSON.stringify({id:o.id ?? rid,m:o.m ?? 1})},
      {STORE:'x',state:()=>({on:o.on ?? true})},
      {JDJ_AGENTS:{api:'https://script.google.com/macros/s/test/exec'}}, p=>p,
      async (url,req)=>{calls++;const bb=JSON.parse(req.body);(o.bodies=o.bodies||[]).push(bb);if(bb.action==='ownerToday')return {ok:true,json:async()=>o.today||{ok:true,fresh:false}};body=bb;return {ok:true,json:async()=>body.id!==rid||o.reject?{ok:true,fresh:false}:{ok:true,fresh:true,day:o.day??day,mid:o.mid??mid,msha:o.hash??hh}};},
      day,{kvPut:()=>{}});
    return {v:await f(!!o.fromPush),calls,body};
  }
  const normal=await receiptCase();
  ok('P0: 일반 주소/홈 아이콘에서 수신 원고 확인',normal.calls===1 && normal.v[1]===mid && normal.body.receiptOnly===true);
  ok('P0: 미리 보기·알림 진입 유지',(await receiptCase({preview:true})).v[1]===mid && (await receiptCase({fromPush:true})).v[1]===mid);
  ok('P0: 다른 기기·서버 승인 없음은 원고 없음',(await receiptCase({id:'c'.repeat(32)})).v.length===0 && (await receiptCase({reject:true})).v.length===0);
  ok('P0: 알림 꺼짐·잘못된 ID는 조회 안 함',(await receiptCase({on:false})).calls===0 && (await receiptCase({m:0})).calls===0 && (await receiptCase({id:'bad'})).calls===0);
  /* P0 #132 12/14 08:15 재발(대표 브라우저 탭): 이 화면에 따로 켠 알림(서버 대표 기기 번호와 다름)이 있으면 pushTestPeek 만 물어 빈 답 → 원고 안 보임.
     이제 미리 보기 기기는 구독과 상관없이 ownerToday 도 함께 물어 먼저 온 올바른 답을 씀(출처 표시 src) */
  { const T0 = {ok:true,fresh:true,day,mid,msha:hh};
    const a = await receiptCase({preview:true,id:'c'.repeat(32),today:T0}), b = await receiptCase({preview:true,today:T0}), c = await receiptCase({preview:false,id:'c'.repeat(32),today:T0});
    ok('P0 12/14: 미리 보기 + 다른 기기 번호 구독 → ownerToday 로 오늘 원고 확인(src today)', a.v[1]===mid && a.v.src==='today' && a.calls===2);
    ok('P0 12/14: 미리 보기 + 대표 기기 번호 → 원고 확인(두 길 중 먼저 온 것)', b.v[1]===mid && /^(today|peek)$/.test(b.v.src));
    ok('P0 12/14: 미리 보기 아닌 기기는 ownerToday 를 묻지 않음(대표 원고 비공개 유지)', c.v.length===0 && c.calls===1 && c.body.action==='pushTestPeek');
    const d = await receiptCase({preview:true,on:false,today:{ok:true,fresh:false}}); ok('P0 12/14: 미리 보기·구독 없음·접수 전 → 빈 답(fail 아님)', d.v.length===0 && !d.v.fail); }
  ok('P0: 지난 날짜·잘못된 해시 거절',(await receiptCase({day:'2026-12-11'})).v.length===0 && (await receiptCase({hash:'bad'})).v.length===0);

  /* P0 #132 12/12 09:06 재발(대표 실기기: 서버 접수 08:09 뒤에도 '오늘 전국 소식' 한 줄만) — Playwright 실제 화면 재현 2가지를 실제 함수로 고정:
     ① 서버 첫 답이 8초를 넘으면 [] 로 끝나고 다시 안 물음 ② 홈 아이콘으로 다시 띄운 설치 앱(살아 있던 창)은 새로 불러오지 않아 확인이 없음 */
  {
    const omSrc = P.slice(P.indexOf('  function omReceipt('), P.indexOf('  function omApply('));
    ok('P0 12/12: 늦은 답·다시 시도·앱 복귀 확인 함수 존재', /function omFetchApply\(/.test(omSrc) && /function omRetry\(/.test(omSrc) && /function omCheck\(/.test(omSrc) && /function omResume\(/.test(omSrc));
    const TIMEOUT = { ok: false, why: 'server' };
    async function world(o) {
      const calls = { peek: 0, apply: 0, refresh: 0, jump: 0, reload: 0, timers: [] };
      let answer = o.answer || [];
      const omsg = { v: 2, id: 'owner-20261212-v2', text: '원고', sha256: 'e'.repeat(64) };
      const deps = {
        preview: () => false, pushEntry: () => false,
        LSO: { getItem: () => JSON.stringify({ id: 'b'.repeat(32), m: 1 }) },
        PUSH: { STORE: 'jdj_apush', state: () => ({ on: true }) },
        window: { JDJ_AGENTS: { api: 'https://script.google.com/macros/s/test/exec' } },
        within: (p, ms) => (o.slow ? Promise.resolve(TIMEOUT) : p),
        fetch: async () => { calls.peek++; const a = answer.shift(); if (a === 'net') throw new Error('net'); if (a === 'html') return { ok: true, json: async () => { throw new Error('html'); } }; return { ok: true, json: async () => a || { ok: true, fresh: false } }; },
        TODAY: '2026-12-12', TH: { kvPut: () => {} }, CHAT: {}, OMX: { sha: async () => omsg.sha256 },
        J: async () => omsg, SITE: '/', omApply: (c, r) => { calls.apply++; return r[1] === omsg.id; },
        READY: true, refresh: () => { calls.refresh++; return Promise.resolve(); }, typing: () => false, anchorEl: () => ({}), jump: () => { calls.jump++; },
        NEWB: true, entryInteracted: false, A: { todayKST: () => o.day || '2026-12-12' },
        document: { hidden: false, querySelector: () => null }, location: { reload: () => { calls.reload++; } },
        setTimeout: (f, ms) => { calls.timers.push(ms); if (o.runTimers) setTimeout(f, 1); return 1; },
      };
      const names = Object.keys(deps);
      const api = new Function(...names, omSrc + '\nreturn { omReceipt, omCheck, omResume, omRetry, OMC: function () { return OMC; } };')(...names.map(k => deps[k]));
      return { api, calls, setAnswer: a => { answer = a; } };
    }
    const good = { ok: true, fresh: true, day: '2026-12-12', mid: 'owner-20261212-v2', msha: 'e'.repeat(64) };
    // ① 8초 시간 초과: 예전엔 [] 로 끝 → 이제 fail 표시 + 늦게 온 답을 그대로 반영
    { const w = await world({ slow: true, answer: [good] }); let late = null; const r = await w.api.omReceipt(false, y => { late = y; }); await new Promise(z => setTimeout(z, 0));
      ok('P0 12/12: 서버 답이 8초를 넘으면 실패 표시(fail) — 빈 결과로 끝내지 않음', r.length === 0 && r.fail === 1);
      ok('P0 12/12: 8초 뒤에 온 서버 답도 버리지 않고 원고 표시로 넘김', Array.isArray(late) && late[1] === 'owner-20261212-v2'); }
    // 서버 오류 화면(JSON 아님)·네트워크 끊김 → fail(다시 시도), 서버가 '없음'이라 하면 fail 없음(다시 묻지 않음)
    { const w = await world({ answer: ['html'] }); const r = await w.api.omReceipt(); ok('P0 12/12: 서버 오류 화면이면 다시 시도 표시', r.fail === 1); }
    { const w = await world({ answer: ['net'] }); const r = await w.api.omReceipt(); ok('P0 12/12: 네트워크 끊김이면 다시 시도 표시', r.fail === 1); }
    { const w = await world({ answer: [{ ok: true, fresh: false }] }); const r = await w.api.omReceipt(); ok('P0 12/12: 서버가 원고 없음이라 하면 다시 묻지 않음', r.length === 0 && !r.fail); }
    // 다시 시도: 첫 확인 실패 → 5초 뒤 다시 → 표시 + 오늘 소식 정리 + 원고 위치로
    { const w = await world({ answer: ['net', good], runTimers: true }); await w.api.omCheck('boot'); await new Promise(z => setTimeout(z, 20));
      ok('P0 12/12: 첫 확인이 실패하면 5초 뒤 다시 확인해 원고 표시', w.calls.timers[0] === 5000 && w.calls.peek === 2 && w.calls.apply === 1 && w.calls.refresh === 1 && w.calls.jump === 1 && w.api.OMC().done === '2026-12-12'); }
    { const w = await world({ answer: ['net', 'net', 'net', 'net', 'net', 'net'], runTimers: true }); await w.api.omCheck('boot'); await new Promise(z => setTimeout(z, 50));
      ok('P0 12/12: 다시 시도는 5초·15초·45초·2분 네 번까지(서버 부담 상한)', JSON.stringify(w.calls.timers) === '[5000,15000,45000,120000]' && w.calls.peek === 5); }
    // ② 앱 복귀(홈 아이콘으로 다시 띄움): 같은 날이면 다시 확인 → 표시, 이미 표시했으면 다시 묻지 않음
    { const w = await world({ answer: [{ ok: true, fresh: false }, good] }); await w.api.omCheck('boot'); w.api.OMC().at = 0; w.api.omResume(); await new Promise(z => setTimeout(z, 20));
      ok('P0 12/12: 앱으로 돌아오면(홈 아이콘·탭 전환) 오늘 원고 다시 확인해 표시', w.calls.peek === 2 && w.calls.apply === 1);
      w.api.OMC().at = 0; w.api.omResume(); await new Promise(z => setTimeout(z, 20)); ok('P0 12/12: 이미 표시한 날은 복귀해도 서버에 다시 묻지 않음', w.calls.peek === 2); }
    { const w = await world({ answer: [] }); w.api.omResume(); w.api.omResume(); await new Promise(z => setTimeout(z, 20)); ok('P0 12/12: 복귀 확인은 15초에 한 번', w.calls.peek === 1); }
    { const w = await world({ day: '2026-12-13' }); w.api.omResume(); ok('P0 12/12: 밤새 열어 둔 앱은 날짜가 바뀌면 새로 불러옴(어제 기준 화면 방지)', w.calls.reload === 1 && w.calls.peek === 0); }
    ok('P0 12/12: 부팅 확인 실패면 다시 시도 + 늦은 답 반영', P.includes('var OMR = omReceipt(false, omFetchApply);') && /OMR\.then\(function \(x\) \{ OMC\.at = Date\.now\(\); if \(x && \(x\.fail \|\| !x\.length && preview\(\)\)\) omRetry\(\); \}\)/.test(P));
    ok('P0 12/12: 앱 복귀(visibilitychange·pageshow)와 알림 누름이 같은 확인 경로', P.includes("document.addEventListener('visibilitychange', omResume);") && /addEventListener\('pageshow', function \(e\) \{ if \(e && e\.persisted\) omResume\(\); \}\)/.test(P) && P.includes("omCheck('push')"));
    ok('P0 12/12: 화면 판 표시 올림(뒤에 살아 있던 예전 창이 복귀 때 새로 불러옴)', +(/name="jdj-asst-v" content="(\d+)"/.exec(P) || [0, 0])[1] >= 14);
  }
  /* P0 #132 12/12: 같은 전국 소식이 날마다 '오늘 전국 소식'으로(뉴스 묶음 대표 기사가 바뀌면 id 가 바뀌어 열쇠로 못 거름) */
  {
    const hs = P.slice(P.indexOf('  function hotSig('), P.indexOf('  function refresh() {'));
    const items = [{ t: "'디에이치 반포124' 분양가 3.3㎡당 9768만원 확정…\"입주 뒤 60억?\"", d: '2026-12-07' }, { t: '우리은행, 17일부터 주담대·전세대출 금리 최대 0.36%p 인하', d: '2026-12-11' }];
    const H = new Function('NEWS', hs + '\nreturn { hotSig, hotSame, hotDay };')({ items });
    ok('P0 12/12: 기호·따옴표만 다른 같은 제목은 같은 소식', H.hotSame(H.hotSig("'디에이치 반포124' 분양가 3.3㎡당 9768만원 확정…\"입주 뒤 60억?\""), H.hotSig('디에이치 반포124 분양가 3.3㎡당 9768만원 확정 입주 뒤 60억')));
    ok('P0 12/12: 다른 소식은 다른 소식', !H.hotSame(H.hotSig('디에이치 반포124 분양가 확정'), H.hotSig('우리은행 주담대 금리 인하')));
    ok('P0 12/12: 전국 소식 보도 날짜 찾기', H.hotDay({ head: '우리은행, 17일부터 주담대·전세대출 금리 최대 0.36%p 인하' }) === '2026-12-11' && H.hotDay({ head: '없는 소식 제목입니다' }) === '');
    ok('P0 12/12: 이미 대화 줄에 있는(예전 날 포함) 같은 전국 소식은 빼고, 오늘 전국 소식은 최근 보도부터', /MSGS = MSGS\.filter\(function \(m\) \{ if \(m\.kind !== 'hot' \|\| TH\.has\(log, A\.msgKey\(m, TODAY\)\)\) return true; var g = hotSig\(m\.head\); return !oldHd\.some/.test(P) && /hotDay\(b\)\.localeCompare\(hotDay\(a\)\)/.test(P));
  { const P = R('assistant/index.html');
    ok('P0 12/13 재발 방지: 오늘 비서톡(nb 묶음)은 접힌 한 줄이 아니라 펼친 본문 카드로(지난 날짜만 접음)', /if \(m\.more && m\.nb && String\(m\.id \|\| ''\)\.split\(':'\)\[1\] === TODAY\) return m\.more\.map\(function \(x\) \{ return x\.kind \? nbHtml\(x, false, cont\)/.test(P));
    ok('P0 12/13: 지난 날짜에 보낸 같은 제목은 오늘 전국 소식으로 다시 안 옴(nbSeen)', /var nbSeen = log\.filter/.test(P) && /nbSeen\.indexOf\(/.test(P)); }
  }
  console.log(bad ? `\n실패 ${bad}개` : '\n모두 통과');
  process.exit(bad ? 1 : 0);
})();
// 오늘 실제로 올라간 원고(assistant/owner-msg.json)도 발송 전 검사와 해시를 통과해야 함 — 원고가 바뀌어도 시험이 깨지지 않게 날짜는 원고 자신의 date 기준
(async () => {
  const live = JSON.parse(R('assistant/owner-msg.json'));
  if (live && live.v === 2) {
    const errs = OM.check(live, live.date, { send: true });
    const h = crypto.createHash('sha256').update(live.text, 'utf8').digest('hex');
    if (errs.length || h !== live.sha256) { console.log('실패: 실제 원고 발송 전 검사 ' + JSON.stringify(errs) + (h !== live.sha256 ? ' sha_mismatch' : '')); process.exitCode = 1; }
    else console.log('통과: 실제 원고(' + live.id + ') 발송 전 검사·해시');
  }
})();
