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
  r = G.textChecks(await mk(T.replace('출처:', '**내 단지 이번 주**\n이번 주 새 거래 없음\n\n출처:')), '2026-12-14', null); check('내 단지 블록 있으면 확인', res(r, '내 단지').ok === true && res(r, '3건').ok === true);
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
  } else console.log('(playwright 없음 — 화면 검사 건너뜀)');
  console.log(`owner-gate(보내기 전 검증 관문): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
