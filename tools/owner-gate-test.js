/* 대표 비서톡 보내기 전 검증 관문(대표 12/13 08:55) 회귀 — node tools/owner-gate-test.js
   ① 글 검사(소식 3건·중복·어제 겹침·날짜·요일·차액·금지 문구) ② 발송 시각 계획(06:35 1차·07:45 최종·push·21시 이후) ③ 화면 검사(로컬 사이트·412px·PC·탭·앱, 서버 접수 흉내·ACK 안 보냄) */
'use strict';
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
  check('금액 읽기', G.moneyOf('45억 5,000만원') === 455000 && G.moneyOf('2,700만원') === 2700 && G.moneyOf('41억원') === 410000 && G.weekdayKo('2026-12-14') === '월');
  /* ② 발송 시각 */
  const at = (h, m) => Date.UTC(2026, 11, 13, h - 9, m);   // KST h:m(12/14)
  const gp = (phase, gate, h, m, mode) => P.gatePlan({ phase, gate, mode: mode || 'message', now: at(h, m) });
  check('관문 없는 옛 워크플로: 예전처럼', gp('push', undefined, 7, 0).act === 'go' && gp('push', '', 7, 0).act === 'go');
  check('검증 실패: 보내지 않고 보류(경보)', gp('final', 'failure', 7, 45).act === 'hold' && gp('check', 'failure', 6, 35).act === 'hold');
  check('06:35 1차 통과: 보내지 않고 대기', gp('check', 'success', 6, 35).act === 'skip');
  const w = gp('final', 'success', 7, 45); check('07:45 최종 통과: 08:00까지 기다렸다 발송', w.act === 'wait' && w.ms > 14 * 60e3 && w.ms <= 15 * 60e3, w);
  check('최종이 07:10이면(너무 이름) 보내지 않음', gp('final', 'success', 7, 10).act === 'skip');
  check('원고를 07:00에 올려도(push) 바로 안 보냄', gp('push', 'success', 7, 0).act === 'skip');
  check('08:00 이후 push·최종 지연: 검증 통과면 발송', gp('push', 'success', 9, 30).act === 'go' && gp('final', 'success', 8, 20).act === 'go');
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
    /* ⑥ 가상 사용자(로컬 사이트·가짜 공개 자료) — 단지 0~5곳·거래 없는 평형·블록 숫자 대조·서버로 단지 이름 안 감 */
    { const U = require('./owner-gate-users.js'), d8 = today.replace(/-/g, '');
      const Sb = (g, ts) => ({ g, date: today, name: g, win: { t: { from: today, to: today, st: 'ok' } }, trades: ts, rents: [], ntr: ts.length });
      const ix = { areas: [{ g: '11710', n: '송파구', sd: '서울' }, { g: '26350', n: '해운대구', sd: '부산' }, { g: '27260', n: '수성구', sd: '대구' }], months: ['202611'], updated: today };
      const mkT = (pre, d) => [1, 2, 3, 4, 5, 6].map(i => ({ a: pre + i, b: '84', d, dt: d8.slice(0, 6) + '01', p: 100000 + i * 1000, f: i }));
      const briefs = { 11710: Sb('11710', mkT('송파단지', '잠실동')), 26350: Sb('26350', mkT('해운대단지', '우동')), 27260: Sb('27260', mkT('수성단지', '범어동')) };
      const us = U.makeUsers(ix, briefs, today, 50);
      check('가상 사용자 50명: 유형 6·종류 4·단지 0~5곳·지역 여러 시·도', us.length === 50 && new Set(us.map(u => u.type)).size === 6 && new Set(us.map(u => u.kind)).size === 4 && us.some(u => !u.watch.length) && us.some(u => u.watch.length >= 4) && new Set(us.map(u => u.areas[0] && u.areas[0].g)).size === 3);
      check('가상 사용자: 관심 단지 저장 모양이 기기 규칙(watch-core)을 통과(시·도 칸 한글이면 버려짐)', us.every(u => require('../assets/watch-core.js').parse(JSON.stringify(u.watch)).length === u.watch.length));
      check('가상 사용자: 같은 날이면 같은 사람들(재현)', JSON.stringify(U.makeUsers(ix, briefs, today, 50)) === JSON.stringify(us));
      check('가상 사용자: 일부는 거래 없는 평형(이번 주 새 거래 없음 확인용)', us.some(u => u.watch.some(w => w.band === '999')) && us.some(u => U.expected(u, briefs, today).some(x => /이번 주 새 거래 없음/.test(x))));
      const srv2 = http.createServer((q, s2) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) { s2.writeHead(404); return s2.end(); } s2.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); s2.end(b); }); });
      await new Promise(r => srv2.listen(0, r));
      const J = { 'index.json': ix, 'qa.json': { mode: 'normal', date: today }, 'market.json': { status: 'ok' } }; Object.keys(briefs).forEach(g => { J[g + '.json'] = briefs[g]; });
      const H = { 'access-control-allow-origin': '*' }, out2 = fs.mkdtempSync('/tmp/gateu-');
      const route = async ctx => { await ctx.route(/jangdaejang-data\//, r => { const u = r.request().url().split('?')[0], k = Object.keys(J).find(k => u.endsWith('/brief/' + k)); return k ? r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(J[k]) }) : r.fulfill({ status: 404, body: '' }); }); await ctx.route(/googletagmanager|jsdelivr/, r => r.fulfill({ status: 204, body: '' })); };
      const t0 = Date.now(), u2 = await U.usersCheck(c, `http://127.0.0.1:${srv2.address().port}/`, out2, { n: 12, ix, briefs, route, par: 4 });
      /* 화면이 자료와 다르게 계산하면 잡는지: 관문이 아는 자료(금액 +1억)와 화면 자료가 다르게 */
      const fake = JSON.parse(JSON.stringify(briefs)); Object.values(fake).forEach(S => S.trades.forEach(t => { t.p += 10000; }));
      const u3 = await U.usersCheck(c, `http://127.0.0.1:${srv2.address().port}/`, fs.mkdtempSync('/tmp/gateu-'), { n: 6, ix, briefs: fake, route, par: 3 });
      check('가상 사용자: 블록 숫자가 자료와 다르면 실패(보내지 않음)', u3[0].ok === false && /② 단지 블록/.test(u3[0].why), u3[0]);
      srv2.close();
      check('가상 사용자 12명(시험): 모두 통과·표본 사진·결과 파일', u2[0].ok && fs.existsSync(path.join(out2, 'users.json')) && fs.readdirSync(path.join(out2, 'shots')).length >= 2, u2[0]);
      console.log('  (가상 사용자 12명 ' + Math.round((Date.now() - t0) / 1000) + '초 — ' + u2[0].why + ')'); }
  } else console.log('(playwright 없음 — 화면 검사 건너뜀)');
  console.log(`owner-gate(보내기 전 검증 관문): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
