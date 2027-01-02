/* 대표 비서톡 보내기 전 검증 관문(대표 12/13 08:55) 회귀 — node tools/owner-gate-test.js
   ① 글 검사(소식 3건·중복·어제 겹침·날짜·요일·차액·금지 문구) ② 발송 시각 계획(06:35 1차·07:45 최종·push·21시 이후) ③ 화면 검사(로컬 사이트·412px·PC·탭·앱, 서버 접수 흉내·ACK 안 보냄) */
'use strict';
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), http = require('http');
const G = require('./owner-gate.js'), P = require('./push-owner-test.js'), OM = require('../assets/owner-msg.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };
(async () => {
  const T = '좋은 아침이에요, 대표님! 12월 14일 월요일입니다. 이번 주 흐름을 정리했어요.\n\n**강남권 매매 조정**\n12일 공개 자료에서 A단지 전용 84㎡는 11월 25일 41억원에 계약됐어요. 최근 2년 최고가 45억 5,000만원보다 4억 5,000만원 낮아요.\n\n**전세 갱신 늘어요**\nB단지 갱신 전세가 5억 8,200만원으로 종전 5억 5,500만원보다 2,700만원 늘었어요.\n\n출처: 집예보 12월 12일 국토교통부 실거래.';
  const mk = async (t, id) => { const c = { v: 2, id: id || 'owner-20261214-v1', date: '2026-12-14', from: '2026-12-14', to: '2026-12-14', send: true, text: t, choices: [], src: 'engine#132 comment 1' }; c.sha256 = await OM.sha(t); return c; };
  const res = (rows, id) => (rows.find(r => r.id.indexOf(id) >= 0) || {});
  let r = G.textChecks(await mk(T), '2026-12-14', null);
  check('정상 원고: 모든 글 검사 통과', r.every(x => x.ok), r.filter(x => !x.ok));
  r = G.textChecks(await mk(T.replace('월요일', '화요일')), '2026-12-14', null); check('요일 틀림 → 실패', res(r, '요일').ok === false);
  r = G.textChecks(await mk(T.replace('4억 5,000만원 낮아요', '4억 3,000만원 낮아요')), '2026-12-14', null); check('차액 틀림 → 실패', res(r, '차액').ok === false, res(r, '차액'));
  r = G.textChecks(await mk(T.replace('2,700만원 늘었어요', '2,600만원 늘었어요')), '2026-12-14', null); check('차액 틀림(만 원) → 실패', res(r, '차액').ok === false);
  r = G.textChecks(await mk(T.replace('**전세 갱신 늘어요**', '**강남권 매매 조정 계속**')), '2026-12-14', null); check('같은 날 같은 소식 → 실패', res(r, '중복').ok === false);
  r = G.textChecks(await mk(T.replace('4억 5,000만원 낮아요', '4억 5,000만원 높아요')), '2026-12-14', null); check('방향 반대(41억이 45.5억보다 낮은데 높아요) → 실패(부호 무시 안 함)', res(r, '차액').ok === false && /방향 반대/.test(res(r, '차액').why), res(r, '차액'));
  r = G.textChecks(await mk(T.replace('2,700만원 늘었어요', '2,700만원 줄었어요')), '2026-12-14', null); check('방향 반대(늘었는데 줄었어요) → 실패', res(r, '차액').ok === false && /방향 반대/.test(res(r, '차액').why), res(r, '차액'));
  r = G.textChecks(await mk(T.replace(/\*\*/g, '')), '2026-12-14', null); check('굵은 제목(소식) 0건 → 실패(예전엔 통과)', res(r, '3건').ok === false && /하나도 없음/.test(res(r, '3건').why), res(r, '3건'));
  r = G.textChecks(await mk(T + '\n\n**셋째**\n가\n\n**넷째**\n나'), '2026-12-14', null); check('소식 4건 → 실패', res(r, '3건').ok === false);
  r = G.textChecks(await mk(T), '2026-12-14', { text: '**강남권 매매 조정**\n어제 글' }); check('어제와 같은 소식 → 실패', res(r, '어제').ok === false);
  r = G.textChecks(await mk(T.replace('12일 공개', '15일 공개')), '2026-12-14', null); check('오늘 뒤 공개일 → 실패', res(r, '공개').ok === false);
  r = G.textChecks(await mk(T.replace('이번 주 흐름을', '선착순 분양 문의 흐름을')), '2026-12-14', null); check('광고 문구 → 실패', res(r, '금지').ok === false);
  r = G.textChecks(await mk(T.replace('이번 주 흐름을', '직방 흐름을')), '2026-12-14', null); check('다른 앱 이름 → 실패', res(r, '금지').ok === false);
  r = G.textChecks(await mk(T.replace('출처:', '13일 신규 실거래 집계는 아직 확인되지 않아 12일 공개 자료를 사용했어요. 대표님의 앱 내 보유 목록도 미확인으로, 강남권 거래는 관심 생활권 사례로 안내했어요.\n\n출처:')), '2026-12-14', null);
  check('내부 메모 문장(작성 과정 설명) → 실패', res(r, '내부 메모').ok === false && /보유 목록/.test(res(r, '내부 메모').why), res(r, '내부 메모'));
  r = G.textChecks(await mk(T.replace('출처:', '**내 단지 이번 주**\n이번 주 새 거래 없음\n\n출처:')), '2026-12-14', null); check('내 단지 블록 있으면 확인', res(r, '내 단지').ok === true && res(r, '3건').ok === true);
  { const c0 = await mk(T), nw = { items: [{ t: '강남권 아파트 매매 조정 이어져', sc: 9 }, { t: '청약 제도 개편 발표', sc: 5 }, { t: '전세 갱신 늘어', sc: 4 }, { t: '기타 소식', sc: 1 }] };
    const a = G.newsChecks(c0, nw)[0], b = G.newsChecks(c0, { items: [{ t: '양도세 중과 유예 연장', sc: 9 }, { t: '기준금리 동결', sc: 8 }, { t: 'DSR 3단계', sc: 7 }] })[0], z = G.newsChecks(c0, { items: [{ t: '옛 자료', n: 3 }] })[0];
    check('뉴스 점수 반영: 상위 소식이 원고에 있으면 통과', a.ok && !a.warn && /3개 중 [12]개/.test(a.why), a);
    check('뉴스 점수 반영: 상위 소식이 하나도 없으면 주의(막지는 않음)', b.ok && b.warn && /0개/.test(b.why), b);
    check('뉴스 점수 없는 자료: 해당 없음', z.ok && /해당 없음/.test(z.why)); }
  /* --manuscript 로 고르는 시험 원고(tools/fixtures): 깨끗한 것은 글 검사 전부 통과, 오늘 실제 메모 문장이 든 것은 ⑤ 내부 메모에서만 실패 */
  { const cc = await G.loadMsg(path.join(__dirname, 'fixtures', 'owner-msg-clean.json'), '2026-12-14'), mm = await G.loadMsg(path.join(__dirname, 'fixtures', 'owner-msg-memo.json'), '2026-12-14');
    const a = G.textChecks(cc, '2026-12-14', null), b = G.textChecks(mm, '2026-12-14', null);
    check('시험 원고(깨끗): 글 검사 전부 통과·id 모양·해시 채움', a.every(x => x.ok) && cc.id === 'owner-20261214-v1' && /^[a-f0-9]{64}$/.test(cc.sha256), a.filter(x => !x.ok));
    check('시험 원고(오늘 메모 문장): ⑤ 내부 메모에서만 실패', res(b, '내부 메모').ok === false && /보유 목록/.test(res(b, '내부 메모').why) && b.filter(x => !x.ok).length === 1, b.filter(x => !x.ok)); }
  check('금액 읽기', G.moneyOf('45억 5,000만원') === 455000 && G.moneyOf('2,700만원') === 2700 && G.moneyOf('41억원') === 410000 && G.weekdayKo('2026-12-14') === '월');
  /* ② 발송 시각 */
  const at = (h, m) => Date.UTC(2026, 11, 13, h - 9, m);   // KST h:m(12/14)
  const gp = (phase, gate, h, m, mode) => P.gatePlan({ phase, gate, mode: mode || 'message', now: at(h, m) });
  check('관문 결과 누락: 보내지 않고 보류(경보)', gp('push', undefined, 7, 0).act === 'hold' && gp('push', '', 7, 0).act === 'hold');
  check('검증 실패: 보내지 않고 보류(경보)', gp('final', 'failure', 7, 45).act === 'hold' && gp('check', 'failure', 6, 35).act === 'hold');
  check('06:35 1차 통과: 보내지 않고 대기', gp('check', 'success', 6, 35).act === 'skip');
  const w = gp('final', 'success', 8, 15); check('08:15 최종 통과: 08:30까지 기다렸다 발송', w.act === 'wait' && w.ms > 14 * 60e3 && w.ms <= 15 * 60e3, w);
  check('최종이 07:10이면(너무 이름) 보내지 않음', gp('final', 'success', 7, 10).act === 'skip');
  check('원고를 07:00에 올려도(push) 바로 안 보냄', gp('push', 'success', 7, 0).act === 'skip');
  check('08:30~08:59 push·최종 지연: 검증 통과면 발송 · 09시 뒤에는 안 보냄', gp('push', 'success', 8, 40).act === 'go' && gp('push', 'success', 9, 30).act === 'skip' && gp('final', 'success', 8, 50).act === 'go');
  check('21시 이후: 보내지 않음', gp('push', 'success', 21, 5).act === 'skip');
  check('원고 아닌 시험 톡은 관문과 무관', gp('push', 'failure', 7, 0, 'plain').act === 'go');
  check('예약 실행도 오늘 원고 없으면 보류', P.automaticHold('schedule', { mode: 'plain' }) === true && P.automaticHold('schedule', { mode: 'message' }) === false);
  check('예약 실행 문맥 허용', P.ownerContext({ GITHUB_REPOSITORY: 'chrisjangdaejang-ux/jangdaejang-calc', GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'schedule', GITHUB_ACTOR: 'chrisjangdaejang-ux', GITHUB_TRIGGERING_ACTOR: 'chrisjangdaejang-ux' }));
  /* ③ 화면(로컬 사이트) */
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (pw) {
    const ROOT = path.join(__dirname, '..'), MT = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
    const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); } fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); s.end(b); }); });
    await new Promise(r => srv.listen(0, r));
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), [y, m, d] = today.split('-').map(Number);
    const t2 = `좋은 아침이에요, 대표님! ${m}월 ${d}일 ${G.weekdayKo(today)}요일입니다. 이번 주 흐름을 정리했어요.\n\n**강남권 매매 조정**\nA단지 거래를 정리했어요. 계약 사례이지 매물은 아니에요.\n\n출처: 집예보 국토교통부 실거래.`;
    const c = { v: 2, id: `owner-${today.replace(/-/g, '')}-v1`, date: today, from: today, to: today, send: true, text: t2, choices: [], src: 'engine#132 comment 1' }; c.sha256 = await OM.sha(t2);
    const out = fs.mkdtempSync('/tmp/gate-');
    const shown = [];
    const u = await G.uiChecks(c, `http://127.0.0.1:${srv.address().port}/`, out);
    srv.close();
    check('화면 4가지(412px·PC × 탭·앱) 모두 펼쳐 보임', u.length === 4 && u.every(x => x.ok), u);
    check('사진 4장', u.every(x => fs.existsSync(path.join(out, x.shot))));
    check('관문은 표시 확인(ACK)을 서버에 보내지 않음', /pushTestShown|POST/.test(fs.readFileSync(path.join(__dirname, 'owner-gate.js'), 'utf8')) && /r\.request\(\)\.method\(\) === 'POST'\) return r\.fulfill/.test(fs.readFileSync(path.join(__dirname, 'owner-gate.js'), 'utf8')));
    /* ⑥ 가상 사용자 50명(로컬 사이트·가짜 공개 자료) — 단지가 저장된 40명 + 빈·오류 10명, 독립 계산기 대조·섞임·표시 시간 */
    { const U = require('./owner-gate-users.js'), O = require('./owner-gate-oracle.js'), d8 = today.replace(/-/g, '');
      const GU = [['11710', '송파구', '서울'], ['26350', '해운대구', '부산'], ['27260', '수성구', '대구'], ['29140', '서구', '광주'], ['41135', '분당구', '경기'], ['41210', '광명시', '경기'], ['11110', '종로구', '서울']];
      const Sb = (g, name, tr, rt) => ({ g, date: today, name, win: { t: { from: today, to: today, st: 'ok' } }, trades: tr, rents: rt, ntr: tr.length });
      const briefs = {}, ix = { areas: GU.map(x => ({ g: x[0], n: x[1], name: x[1], sd: x[2] })), months: ['202611'], updated: today };
      GU.forEach((x, gi) => {
        if (x[0] === '11110') { briefs[x[0]] = Sb(x[0], x[1], [], []); return; }
        const tr = [], rt = []; const nm = ['가', '나', '다', '라', '마', '바', '사', '아'];
        nm.forEach((q, i) => {
          const a = x[1].slice(0, 2) + q + (i === 2 ? '빌라' : i === 5 ? '오피스텔' : '단지'), dong = q + '동', b = '84㎡대', base = 90000 + gi * 3000 + i * 700;
          if (i < 6) { const hi = base + (i % 2 ? 6000 : -4000), dr = Math.round((base / hi - 1) * 1000) / 10; tr.push({ d: dong, j: '1', a, ar: 84, dt: +today.replace(/-/g, '') - (i % 3), p: base, f: 3 + i, b, m2: hi, dr }); if (i % 2) tr.push({ d: dong, j: '1', a, ar: 84, dt: +today.replace(/-/g, '') - 1, p: base - 300, f: 9, b }); }
          rt.push({ d: dong, j: '1', a, ar: 84, dt: +today.replace(/-/g, '') - (i % 4), dep: 40000 + i * 1000, mo: 0, f: 5, ty: i % 2 ? '갱신' : '', pre: i % 2 ? 38000 + i * 1000 : null, up: i % 2 ? Math.round(((40000 + i * 1000) / (38000 + i * 1000) - 1) * 1000) / 10 : undefined, b });
          if (i % 3 === 0) rt.push({ d: dong, j: '1', a, ar: 59, dt: +today.replace(/-/g, '') - 2, dep: 5000, mo: 100 + i, f: 2, ty: '', pre: null, b: '59㎡대' });
        });
        briefs[x[0]] = Sb(x[0], x[1], tr, rt);
      });
      const us = U.makeUsers(ix, briefs, today, 50), V = us.filter(u => u.group === 'valid'), E = us.filter(u => u.group === 'edge');
      const exp = u => U.expectedFor(u, briefs, today);
      check('가상 사용자 50명: 단지 저장 40 + 빈·오류 10', us.length === 50 && V.length === 40 && E.length === 10 && new Set(E.map(u => u.edge)).size === 10, [V.length, E.length]);
      check('가상 사용자: 저장 단지 1·2·3·5곳이 12·10·10·8명(실제 줄 수)', JSON.stringify([1, 2, 3, 5].map(k => V.filter(u => exp(u).length === k).length)) === '[12,10,10,8]', [1, 2, 3, 5].map(k => V.filter(u => exp(u).length === k).length));
      check('가상 사용자: 유형 6가지·아파트·빌라·오피스텔·시·도 4곳 이상', new Set(V.map(u => u.type)).size === 6 && new Set(V.flatMap(u => u.cls)).size === 3 && new Set(V.flatMap(u => u.sds)).size >= 4, [new Set(V.flatMap(u => u.cls)).size, new Set(V.flatMap(u => u.sds)).size]);
      check('가상 사용자: 같은 단지 중복 없음(대표 지적 used[key]=1 — 한 사람의 어느 목록에도 같은 구·단지·평형이 두 번 없음) · 같은 단지 두 평형 사람 2명 이상', V.every(u => ['myhome', 'watch', 'chat', 'mem'].every(k => new Set(u.store[k].map(d => d.code + '|' + d.apt + '|' + d.band)).size === u.store[k].length)) && V.filter(u => u.twoBands).length >= 2 && V.filter(u => u.type !== '소유자' && !u.twoBands).every(u => { const a = ['myhome', 'watch', 'chat', 'mem'].flatMap(k => u.store[k].map(d => d.code + '|' + d.apt + '|' + d.band)); return new Set(a).size === a.length; }));
      check('가상 사용자: 실제 저장 칸을 채움(내 집 jdj_myhome · 관심 jdj_watch · 기억 jdj_amem · 대화 jdj_asst_thread · 기록 jdj_mydj_wk)', V.some(u => u.spec.myhome) && V.some(u => u.spec.watch) && V.some(u => u.spec.amem && u.spec.amem.it.length) && V.some(u => u.spec.thread) && V.some(u => u.spec.hist) && E.some(u => u.spec.raw.jdj_watch));
      check('가상 사용자: 관심 단지 저장 모양이 기기 규칙(watch-core)을 통과', V.filter(u => u.spec.watch).every(u => require('../assets/watch-core.js').parse(JSON.stringify(u.spec.watch)).length === u.spec.watch.length));
      check('가상 사용자: 같은 날이면 같은 사람들(재현)', JSON.stringify(U.makeUsers(ix, briefs, today, 50)) === JSON.stringify(us));
      check('가상 사용자: 줄 종류 — 매매·전월세·전세 갱신 전·월세·새 거래 없음·자료 확인 중이 모두 나옴', (() => { const t = us.flatMap(u => exp(u).map(e => e.text)).join('\n'); return /매매 \d+건/.test(t) && /전월세 \d+건/.test(t) && /갱신 전/.test(t) && /월 \d/.test(t) && /이번 주 새 거래 없음/.test(t) && /오늘 자료 확인 중/.test(t); })());
      /* 독립 계산기·비교기 단독 시험 */
      { const S = { g: 'x', date: today, trades: [{ j: '7-1', a: 'A', b: '84㎡대', d: 'd', dt: +d8 - 1, p: 410000, f: 5, dr: -9.9, m2: 455000 }], rents: [{ j: '7-1', a: 'A', b: '84㎡대', d: 'd', dt: +d8, dep: 78750, mo: 0, pre: 75000 }, { j: '7-1', a: 'A', b: '84㎡대', d: 'd', dt: +d8, dep: 5000, mo: 150, pre: null }] };
        const e = O.expectLine({ code: 'x', apt: 'A', band: '84㎡대', dong: 'd' }, S, null, today);
        check('독립 계산기: 정상 줄은 일치', O.compareLine(e, e.texts[0]).ok && e.texts.length === 2, e.texts);
        check('독립 계산기: 변동 부호가 반대(−9.9→+9.9)면 실패(Math.abs 로 못 넘어감)', !O.compareLine(e, e.texts[0].replace('−9.9', '+9.9')).ok);
        check('독립 계산기: 가격·날짜·층·최고가 틀리면 각각 실패', [['41억 원', '40억 원'], ['(' + (+d8.slice(4, 6)) + '/' + (+d8.slice(6, 8) - 1) + ' 5층)', '(' + (+d8.slice(4, 6)) + '/' + (+d8.slice(6, 8) - 1) + ' 6층)'], ['45억 5,000만 원', '45억 원']].every(([a, b]) => !O.compareLine(e, e.texts[0].replace(a, b)).ok), e.texts[0]);
        check('독립 계산기: 전세에 월세 숫자가 끼거나 매매가 전월세 칸에 섞이면 실패', !O.compareLine(e, e.texts[0].replace('전세 7억 8,750만 원', '보증금 7억 8,750만 원·월 5,000만 원')).ok && !O.compareLine(e, e.texts[0].replace('매매 1건', '전월세 1건')).ok);
        check('독립 계산기: 다른 단지 줄이면 실패', !O.compareLine(e, 'B 84㎡대 · 이번 주 새 거래 없음').ok);
        const old = JSON.parse(JSON.stringify(S)); old.trades[0].p = 460000; check('자료 점검: 가격이 최고가보다 비싼데 변동이 마이너스면 자료 결함으로 잡음', O.dataIssues(old).length === 1 && O.dataIssues(S).length === 0); }
      const srv2 = http.createServer((q, s2) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) { s2.writeHead(404); return s2.end(); } s2.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); s2.end(b); }); });
      await new Promise(r => srv2.listen(0, r));
      const J = { 'index.json': ix, 'qa.json': { mode: 'normal', date: today }, 'market.json': { status: 'ok' } }; Object.keys(briefs).forEach(g => { J[g + '.json'] = briefs[g]; });
      const H = { 'access-control-allow-origin': '*' }, out2 = fs.mkdtempSync('/tmp/gateu-');
      const route = async ctx => { await ctx.route(/jangdaejang-data\//, r => { const u = r.request().url().split('?')[0], k = Object.keys(J).find(k => u.endsWith('/brief/' + k)); return k ? r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(J[k]) }) : r.fulfill({ status: 404, body: '' }); }); await ctx.route(/googletagmanager|jsdelivr/, r => r.fulfill({ status: 204, body: '' })); };
      const syn = await G.synthMsg(today, false), t0 = Date.now(), u2 = await U.usersCheck(syn, `http://127.0.0.1:${srv2.address().port}/`, out2, { n: 50, ix, briefs, route, par: 5 });
      /* 화면이 자료와 다르게 계산하면 잡는지: 관문이 아는 자료(금액 +1억)와 화면 자료가 다르게 */
      const fake = JSON.parse(JSON.stringify(briefs)); Object.values(fake).forEach(S => S.trades.forEach(t => { t.p += 10000; }));
      const u3 = await U.usersCheck(syn, `http://127.0.0.1:${srv2.address().port}/`, fs.mkdtempSync('/tmp/gateu-'), { n: 12, ix, briefs: fake, route, par: 4 });
      check('가상 사용자: 블록 숫자가 자료와 다르면 실패(보내지 않음)', u3[0].ok === false && /② /.test(u3[0].why), u3[0]);
      srv2.close();
      const uj = fs.existsSync(path.join(out2, 'users.json')) ? JSON.parse(fs.readFileSync(path.join(out2, 'users.json'), 'utf8')) : null;
      check('가상 사용자 50명(시험): 모두 통과', u2[0].ok && uj && uj.pass === 50, u2[0].why);
      check('users.json: 사람마다 실제 줄·순서·보임·글자·기대값·판정 + 표시 p50/p95/최댓값', uj && uj.rows.length === 50 && uj.rows.filter(r => r.lines).every(r => r.lines.every(l => 'actual' in l && 'expected' in l && 'visible' in l && l.verdict && l.i != null)) && uj.timeMs.manuscript.p50 != null && uj.timeMs.manuscript.max != null && uj.lines.total > 40 && uj.lines.total === uj.lines.match, uj && [uj.lines, uj.timeMs]);
      check('표본 사진: 0·1·2·3·5곳', [0, 1, 2, 3, 5].every(k => fs.readdirSync(path.join(out2, 'shots')).some(f => new RegExp('-' + k + '곳\\.png$').test(f))), fs.readdirSync(path.join(out2, 'shots')));
      console.log('  (가상 사용자 50명 ' + Math.round((Date.now() - t0) / 1000) + '초 — ' + u2[0].why + ')'); }
    /* ⑤ 메모 감지기·글 검사 보강(대표 12/13 15:57) */
    { const mc = await G.memoSelfTest(today); check('깨끗한 합성 원고는 통과·메모 든 합성 원고는 메모 감지기가 실패시킴', mc.every(x => x.ok), mc);
      const syn = await G.synthMsg(today, false), synM = await G.synthMsg(today, true);
      check('합성 원고: id·해시 정상(OM.check 통과)·글 검사 전부 통과', OM.check(syn, today, { send: true }).length === 0 && G.textChecks(syn, today, null).every(x => x.ok), OM.check(syn, today, { send: true }));
      check('메모 합성 원고는 내부 메모 항목만 실패', G.textChecks(synM, today, null).filter(x => !x.ok).map(x => x.id).join() === '⑤ 내부 메모 문장 없음'); }
    /* ⑦ P0 #132 12/14 재현(대표 08:15 브라우저 탭 — 서버 접수 08:03 뒤에도 원고 없이 자동 소식 카드만): 오늘 실제 원고(tools/fixtures/owner-msg-20261214-real.json) +
       실제 서버 함수(agent-backend.gs ownerTodayPlan·ownerTestPeekPlan·ownerShownPlan·ownerShownPvPlan 을 그대로 불러 씀)로 만든 응답. 화면 시계는 12/14 08:15 KST 고정.
       예전 코드: 알림 구독이 있는 화면은 pushTestPeek 만 물어 기기 번호가 대표 기기와 다르면 빈 답 → 원고 안 보임(①), 다른 화면에서 먼저 표시되면 설치 앱도 빈 답(②),
       접수 전에 연 화면은 다시 묻지 않음(④), 처음 받은 원고 파일이 예전 것이면 다시 받지 않음(⑤) */
    { const GS = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
      const fnSrc = n => { const i = GS.indexOf('\nfunction ' + n + '('); let j = GS.indexOf('{', i), k = 0; for (let q = j; q < GS.length; q++) { if (GS[q] === '{') k++; else if (GS[q] === '}' && --k === 0) return GS.slice(i, q + 1); } return ''; };
      const SV = new Function(/const OWNER_MID = [^\n]*;/.exec(GS)[0] + ['ownerTodayPlan', 'ownerTestPeekPlan', 'ownerShownPlan', 'ownerShownPvPlan'].map(fnSrc).join('\n') + '\nreturn { ownerTodayPlan, ownerTestPeekPlan, ownerShownPlan, ownerShownPvPlan };')();
      const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'owner-msg-20261214-real.json'), 'utf8'));
      check('⑦ 실제 원고: 글 해시 = 원고 sha256 · 자동 검사 통과', (await OM.sha(REAL.text)) === REAL.sha256 && OM.check(REAL, '2026-12-14', { send: true }).length === 0);
      const T0 = Date.parse('2026-12-14T08:15:00+09:00'), ACC = Date.parse('2026-12-14T08:03:10+09:00'), DEV = '0f1e2d3c4b5a69788796a5b4c3d2e1f0', OTHER = 'aa11bb22cc33dd44ee55ff6600778899';
      const OLD = { ...REAL, id: 'owner-20261213-v1', date: '2026-12-13', from: '2026-12-13', to: '2026-12-13', text: REAL.text.replace('12월 14일 월요일', '12월 13일 일요일') }; OLD.sha256 = await OM.sha(OLD.text);
      const ROOT = path.join(__dirname, '..'), MT = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
      const srv3 = http.createServer((q, s3) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith('/jangdaejang-calc/')) { s3.writeHead(404); return s3.end(); } p = p.slice(17); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { s3.writeHead(403); return s3.end(); } fs.readFile(f, (e, b) => { if (e) { s3.writeHead(404); return s3.end(); } s3.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); s3.end(b); }); });
      await new Promise(r => srv3.listen(0, r));
      const br3 = await pw.chromium.launch(G.launchOpt());
      /* o: sub(이 화면 알림 기기 번호) · app(설치 앱) · pv(미리 보기) · ledger(서버 기록) · lateAcc(열고 n ms 뒤 접수) · slow(첫 답 늦음 ms) · staleFile(처음 받는 원고 파일이 어제 것) */
      const run3 = async (name, o) => {
        const t0 = Date.now(), now = () => T0 + (Date.now() - t0);
        const ledger = o.ledger || [{ request: '49176028345-1', sha: '3d945018be65f0c3b0a1d2e3f4a5b6c7d8e9f0a1', at: ACC, day: '2026-12-14', status: 'accepted', mid: REAL.id, msha: REAL.sha256, done: ACC + 900 }];
        if (o.lateAcc) { const e = ledger.splice(0); setTimeout(() => { e.forEach(x => { x.at = now() - 1000; ledger.push(x); }); }, o.lateAcc); }
        const cfg = { enabled: '1', id: DEV }, calls = []; let slow = o.slow || 0, fileN = 0;
        const ctx = await br3.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
        await ctx.clock.setFixedTime(new Date(T0));
        await ctx.addInitScript(o2 => {
          try { if (o2.pv) localStorage.setItem('jdj_assistant_preview', '1'); if (o2.sub) localStorage.setItem('jdj_apush', JSON.stringify({ id: o2.sub, m: 1, u: 0, t: '2026-12-14' })); } catch (e) {}
          if (o2.app) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : mm(q); }
        }, { pv: o.pv !== false, sub: o.sub || '', app: !!o.app });
        await ctx.route(/script\.google\.com|workers\.dev/, async r => {
          let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
          const a = b.action || ''; calls.push(a + (b.pv ? ':pv' : b.id ? ':id' : ''));
          if (slow && /ownerToday|pushTestPeek/.test(a)) { const w = slow; slow = 0; await new Promise(z => setTimeout(z, w)); }
          let out = { ok: true };
          if (a === 'ownerToday') out = SV.ownerTodayPlan(ledger, now());
          else if (a === 'pushTestPeek') { const x = SV.ownerTestPeekPlan(b.id, cfg, ledger, now()); out = !x || b.receiptOnly === true && !x.mid ? { ok: true, fresh: false } : { ok: true, fresh: true, mid: x.mid, msha: x.msha, day: x.day }; }
          else if (a === 'pushTestShown') { const y = b.pv === 1 ? SV.ownerShownPvPlan(b, ledger, now()) : SV.ownerShownPlan(b, cfg, ledger, now()); if (y) { y.shown = now(); y.shownSha = String(b.msha); if (b.pv === 1) y.shownBy = 'pv'; } out = { ok: true, saved: !!y }; }
          else if (a === 'llmStatus') out = { ok: true, live: false };
          if (r.request().method() !== 'POST') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
          return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(out) });
        });
        await ctx.route(/\/assistant\/owner-msg\.json/, r => { fileN++; const hashed = /[?&]h=/.test(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o.staleFile && !hashed ? OLD : REAL) }); });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)(?!script\.google)(?![^/]*workers\.dev)/, r => r.abort());
        const pg = await ctx.newPage(), errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
        await pg.goto(`http://127.0.0.1:${srv3.address().port}/jangdaejang-calc/assistant/`, { waitUntil: 'load', timeout: 60000 });
        const shown = await pg.waitForSelector('#chat .gb.bot.om', { timeout: o.wait || 25000 }).then(() => true).catch(() => false);
        await pg.waitForTimeout(1500);
        const v = await pg.evaluate(() => ({ n: document.querySelectorAll('#chat .gb.bot.om').length, t: (document.querySelector('#chat .gb.bot.om') || {}).innerText || '', all: (document.querySelector('#chat .gb.bot.om') || {}).textContent || '', diag: /알림이 (꺼져|막혀) 있어 오늘 대표 원고/.test(document.body.innerText) }));
        await ctx.close();
        return { name, shown, v, calls, ledger, errs, fileN };
      };
      const first = REAL.text.split('\n')[0].slice(0, 20), okShow = r => r.shown && r.v.n === 1 && r.v.t.replace(/\s+/g, ' ').indexOf(first) >= 0 && /코오롱1차/.test(r.v.all) && !r.v.diag && !r.errs.length;
      let r3 = await run3('탭·다른 알림 번호', { sub: OTHER });
      check('⑦-① 브라우저 탭 + 이 화면에서 따로 켠 알림(서버 대표 기기 번호와 다름): 오늘 원고가 펼쳐 보임(예전: pushTestPeek 빈 답 → 안 보임)', okShow(r3), [r3.shown, r3.v, r3.calls, r3.errs]);
      check('⑦-① 표시 기록: 기기 번호 기록은 저장 안 되므로 pv:1 로 같은 원고 해시 기록', r3.ledger[0].shown > 0 && r3.ledger[0].shownSha === REAL.sha256 && r3.ledger[0].shownBy === 'pv' && r3.calls.includes('pushTestShown:id') && r3.calls.includes('pushTestShown:pv'), [r3.ledger[0], r3.calls]);
      r3 = await run3('앱·대표 기기·정상', { sub: DEV, app: true });
      check('⑦-② 설치 앱(대표 기기 번호): 원고 보임 + 표시 기록은 기기 번호로(pv 아님)', okShow(r3) && r3.ledger[0].shown > 0 && r3.ledger[0].shownBy === undefined && !r3.calls.includes('pushTestShown:pv'), [r3.shown, r3.v.n, r3.ledger[0], r3.calls]);
      r3 = await run3('앱·대표 기기·다른 화면에서 먼저 표시', { sub: DEV, app: true, ledger: [{ request: '49176028345-1', sha: '3d945018be65f0c3b0a1d2e3f4a5b6c7d8e9f0a1', at: ACC, day: '2026-12-14', status: 'accepted', mid: REAL.id, msha: REAL.sha256, done: ACC + 900, shown: ACC + 60000, shownSha: REAL.sha256, shownBy: 'pv' }] });
      check('⑦-③ 다른 화면(탭)에서 먼저 보인 뒤 설치 앱을 열어도 원고 보임(예전: pushTestPeek 은 표시된 원고를 다시 안 알려 줘 빈 답)', okShow(r3), [r3.shown, r3.v.n, r3.calls]);
      r3 = await run3('탭·구독 없음·접수 전 열림', { lateAcc: 3000, wait: 30000 });
      check('⑦-④ 접수 전에 열어 둔 화면: 접수되면 다시 물어 원고 보임(예전: 빈 답이면 다시 묻지 않음)', okShow(r3) && r3.calls.filter(c => c === 'ownerToday').length >= 2, [r3.shown, r3.calls]);
      r3 = await run3('탭·처음 받은 원고 파일이 어제 것', { staleFile: true });
      check('⑦-⑤ 처음 받은 원고 파일이 예전 것(중간 저장)이어도 원고 해시 주소로 다시 받아 보임 · 어제 원고는 안 보임', okShow(r3) && r3.fileN >= 2 && r3.v.t.indexOf('12월 13일 일요일') < 0, [r3.shown, r3.v, r3.fileN]);
      r3 = await run3('탭·서버 첫 답 9초', { slow: 9000, wait: 30000 });
      check('⑦-⑥ 서버 첫 답이 9초 늦어도(8초 넘음) 원고 보임', okShow(r3), [r3.shown, r3.calls]);
      r3 = await run3('일반 방문자 탭', { pv: false, sub: OTHER, wait: 6000 });
      check('⑦-⑦ 미리 보기 아닌 일반 화면: 대표 원고 안 보임·ownerToday 묻지 않음(대신 다른 카드도 원고처럼 보이지 않음)', !r3.shown && r3.v.n === 0 && !r3.calls.includes('ownerToday'), [r3.shown, r3.calls]);
      await br3.close(); srv3.close(); }
    /* ⑦ 관문 본체(tools/owner-gate-paths.js — owner-gate.js 가 실제로 돌리는 '대표 실제 화면 경로' 9가지)를 지금 코드(로컬 사이트)로: 모두 통과해야 함.
       예전 코드(8e171f09 전 assistant/index.html)로는 (c) 다른 알림 번호 등 7가지가 실패하는 것을 12/14 확인(engine #132) */
    { const PT = require('./owner-gate-paths.js'), ROOT = path.join(__dirname, '..'), MT = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
      const srv4 = http.createServer((q, s4) => { let p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith('/jangdaejang-calc/')) { s4.writeHead(404); return s4.end(); } p = p.slice(17); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { s4.writeHead(403); return s4.end(); } fs.readFile(f, (e, b) => { if (e) { s4.writeHead(404); return s4.end(); } s4.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); s4.end(b); }); });
      await new Promise(r => srv4.listen(0, r));
      const day = '2026-12-15', cc = await G.loadMsg(path.join(__dirname, 'fixtures', 'owner-msg-clean.json'), day), t7 = Date.now();
      const pr = await PT.pathsCheck(cc, `http://127.0.0.1:${srv4.address().port}/jangdaejang-calc/`, fs.mkdtempSync('/tmp/gatep-'), { today: day });
      srv4.close();
      check('⑦ 관문 본체: 대표 실제 화면 경로 9가지(a~h) 모두 통과', pr.length === 9 && pr.every(x => x.ok), pr.filter(x => !x.ok));
      check('⑦ 관문 본체: 표 이름이 ⑦ 대표 실제 화면 경로', pr.every(x => /^⑦ 대표 실제 화면 경로 \(/.test(x.id)));
      console.log('  (⑦ 대표 실제 화면 경로 ' + Math.round((Date.now() - t7) / 1000) + '초)'); }
  } else console.log('(playwright 없음 — 화면 검사 건너뜀)');
  console.log(`owner-gate(보내기 전 검증 관문): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
