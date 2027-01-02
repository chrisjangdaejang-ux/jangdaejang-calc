/* 대표 비서톡 실제 표시 자동 확인(대표 12/11 10:15 최상위 지시 6항 — engine 00-PRIORITIES 0-0).
   ChatGPT 독립 검토(12/11 10:50) 반영: ① 오늘 원고가 아예 안 나가도 정상 ② 실패 기록만 있어도 정상 ③ 예전 원고가 표시됐으면 최신 원고 미표시도 정상 ④ 하루 두 번만 확인 — 네 가지 모두 막음.
   기준은 main 의 최신 원고(assistant/owner-msg.json)의 id·sha256. 서버 pushTestStatus(PUSH_TOKEN, 읽기 전용)로 그 원고의 기록을 보고:
   - 오늘 날짜 원고가 09:00 KST 지나도 main 에 없음 → 실패 / 원고는 있는데 30분 넘게 발송 기록 없음 → 실패
   - 그 원고의 기록이 실패뿐 → 실패 / 접수 뒤 30분 넘게 그 원고(같은 해시)의 화면 표시 없음 → 실패
   원고를 다시 보내지 않아요. 기기 번호·본문은 출력하지 않아요. */
const fs = require('fs'), path = require('path');
const MIN = 60000;
function plan(om, st, today, now, kstMin, omAt) {
  if (!st || !st.ok || !Array.isArray(st.ledger)) return { ok: false, why: '서버 상태 확인 실패' };
  if (!om || om.v !== 2 || om.send !== true || om.date !== today) {
    if (kstMin >= 9 * 60) return { ok: false, kind: 'no_msg', why: '09시가 지났는데 오늘(' + today + ') 발송할 원고가 main 에 없음' };
    return { ok: true, why: '오늘 원고 아직 없음(09시 전)' };
  }
  const mine = st.ledger.filter(x => x.mid === om.id && x.msha === om.sha256);
  if (!mine.length) {
    const from = Math.max(omAt || 0, now - (kstMin - 510) * MIN);   // 발송은 08:30(12/30) — 그 전에 올라온 원고는 08:30부터 셈
    if (now - from >= 30 * MIN) return { ok: false, why: '오늘 원고 ' + om.id + ' 가 올라오고 발송 시각(08:30)이 30분 넘게 지났는데 발송 기록 없음' };
    return { ok: true, why: '오늘 원고 ' + om.id + ' 발송 대기(30분 안)' };
  }
  const live = mine.filter(x => x.status === 'accepted' || x.status === 'claimed');
  if (!live.length) return { ok: false, why: '오늘 원고 ' + om.id + ' 발송 기록이 실패뿐(' + mine.map(x => x.status).join(',') + ')' };
  const first = Math.min(...live.map(x => Number(x.at || 0)));
  /* 서버 기록의 peek 는 '횟수'가 아니라 기기(알림 처리)가 마지막으로 원고 확인을 가져간 시각(ms)이에요 — 12/14 '가져간 횟수 1797204846569번' 오표기 수정 */
  const peeks = live.map(x => Number(x.peek || 0)).filter(x => x > 0), last = peeks.length ? Math.max(...peeks) : 0;
  const hm = ms => new Date(ms + 9 * 3600000).toISOString().slice(11, 16);
  // shown은 PC 등 미리 보기에서도 남는다. peek은 지정 기기 조회이며 OS 알림 표시 증명이 아니다.
  const shown = live.find(x => x.shown && x.shownSha === om.sha256);
  const preview = shown && Array.isArray(st.log) && st.log.some(e => e && e.mid === om.id && e.result === 'shown:pv' && e.at >= shown.shown);
  /* 12/20 서버 v185: recv = 휴대폰 서비스 워커가 원고 알림을 실제로 띄운 뒤 남긴 수신 확인. 대표 09:00 '비서톡으로는 안 왔고 앱에 들어가니 와 있네' —
     화면 표시(shown)는 앱을 열면 남아서 알림 도착의 증거가 아님 → 접수 30분 넘게 수신 확인이 없으면 실패(알림 미도착일 수 있음) */
  const recvs = live.map(x => Number(x.recv || 0)).filter(x => x > 0), recv = recvs.length ? Math.min(...recvs) : 0;
  const by = [].concat(...live.map(x => Array.isArray(x.recvBy) ? x.recvBy : [])).filter(Boolean);
  const okN = live.reduce((a, x) => Math.max(a, Number(x.okN || 0)), 0), nN = live.reduce((a, x) => Math.max(a, Number(x.n || 0)), 0);
  const detail = (recv ? '휴대폰 알림 수신 확인 ' + hm(recv) + ' KST' + (by.length ? '(' + by.join(',') + ')' : '') : now - first >= 30 * MIN ? '휴대폰 알림 수신 확인 없음' + (nN ? '(푸시 서비스 접수 ' + okN + '/' + nN + ')' : '') : '휴대폰 알림 수신 확인 대기(30분 안)') + (last ? ' · 지정 기기 알림 원고 조회 ' + hm(last) + ' KST' : '');
  if (shown && !recv && now - first >= 30 * MIN) return { ok: false, why: '오늘 원고 ' + om.id + ' 접수 뒤 30분 넘게 ' + detail + ' — 화면 표시는 있음(앱을 열어 본 것, 알림 도착 증거 아님)', peekAt: last, recv };
  if (shown) return { ok: true, why: '오늘 원고 ' + om.id + ' 화면 표시 확인(' + (preview ? '미리 보기' : '기기 종류 미확인') + ') · ' + detail, peekAt: last };
  if (now - first >= 30 * MIN) return { ok: false, why: '오늘 원고 ' + om.id + ' 접수 뒤 30분 넘게 화면 표시 기록 없음 — ' + (last ? '대표 기기 알림이 원고 확인을 가져감(마지막 ' + hm(last) + ' KST) · 화면 표시 기록은 없음' : '대표 기기 알림이 원고 확인을 가져간 기록 없음(알림을 못 받았거나 아직 열지 않음)'), peekAt: last };
  return { ok: true, why: '오늘 원고 ' + om.id + ' 접수됨, 표시 대기(30분 안) · ' + detail, peekAt: last };
}
/* 12/20 진단(대표 09:00 '앱엔 왔는데 비서톡 알림이 안 왔다'): 오늘 발송 기록·발송 로그·대표 기기 목록을 숫자·상태만 출력(주소·키·본문 없음, 기기 번호는 앞 6자만) */
function diag(st, tg, today, days, pl) {
  const hm = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(11, 16);
  const dayOf = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(0, 10);
  const hm2 = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(11, 16);
  const out = [], back = Math.max(1, Math.min(4, Number(days) || 1)), keep = d => { for (let i = 0; i < back; i++) if (d === new Date(Date.parse(today + 'T00:00:00Z') - i * 864e5).toISOString().slice(0, 10)) return true; return false; };
  ((st && st.ledger) || []).filter(x => x && keep(x.day)).forEach(x => out.push('기록 ' + String(x.day) + ' ' + hm(x.at) + ' ' + x.mid + ' ' + x.status + (x.shown ? ' 표시 ' + hm(x.shown) : '') + (x.peek ? ' 조회 ' + hm(x.peek) : '') + (x.n ? ' 접수 ' + (x.okN || 0) + '/' + x.n : '') + (x.recv ? ' 수신 ' + hm2(x.recv) + (Array.isArray(x.recvBy) && x.recvBy.length ? '(' + x.recvBy.join(',') + ')' : '') : '') + (x.noack ? ' 미수신 경보 ' + hm2(x.noack) : '')));
  ((st && st.log) || []).filter(e => e && keep(dayOf(e.at))).forEach(e => out.push('로그 ' + dayOf(e.at) + ' ' + hm(e.at) + ' ' + String(e.mid || '').slice(0, 40) + ' ' + String(e.result || '').replace(/https?:\/\/\S+/g, '[주소]').slice(0, 160)));
  if (tg && tg.ok) out.push('대표 기기 ' + (tg.items || []).length + '대(대표 표시 줄 ' + (tg.own || 0) + ' · 공개 키 없음 ' + (tg.noKey || 0) + ') ' + (tg.items || []).map(t => String(t.id || '').slice(0, 6) + '@' + (/^https:\/\/([^/]+)/.exec(String(t.e || '')) || [])[1]).join(', '));
  else out.push('대표 기기 목록 확인 실패');
  if (pl && pl.ok) { const own = {}; ((tg && tg.items) || []).forEach(t => { own[String(t.id || '')] = 1; }); out.push('아침 켬 기기 ' + (pl.total || 0) + '대: ' + (pl.items || []).slice(0, 20).map(t => String(t.id || '').slice(0, 6) + '@' + ((/^https:\/\/([^/]+)/.exec(String(t.e || '')) || [])[1] || '?') + (own[String(t.id || '')] ? '(대표)' : '')).join(', ')); }
  return out;
}
/* 12/22 대표 아침 보고 한 줄(대표 10:08 승인): 오늘 대표 원고가 접수됐는지·휴대폰 수신(ACK)·화면 표시, 안 갔으면 사유 — 09:20 아침 보고가 이 줄을 그대로 옮김 */
function dayLine(om, st, today) {
  const hm = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(11, 16), dayOf = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(0, 10);
  if (!st || !st.ok || !Array.isArray(st.ledger)) return '대표 원고 오늘: 확인 못 함(서버 상태 응답 없음)';
  if (!om || om.date !== today) return '대표 원고 오늘: 보내지 않음 — 사유: 오늘(' + today + ') 원고가 main 에 없음';
  const mine = st.ledger.filter(x => x && x.mid === om.id && x.msha === om.sha256), ok = mine.filter(x => x.status === 'accepted');
  if (ok.length) {
    const a = ok[0], recv = ok.map(x => +x.recv || 0).filter(Boolean).sort()[0], shown = ok.map(x => +x.shown || 0).filter(Boolean).sort()[0];
    return '대표 원고 오늘: ' + om.id + ' 접수 ' + hm(+a.done || +a.at) + (a.n ? '(기기 ' + (+a.okN || 0) + '/' + a.n + ')' : '') + ' · 휴대폰 수신(ACK) ' + (recv ? hm(recv) : '없음') + ' · 화면 표시 ' + (shown ? hm(shown) : '없음');
  }
  const L = (Array.isArray(st.log) ? st.log : []).filter(e => e && dayOf(e.at) === today);
  const why = L.filter(e => e.mid === om.id && /^(hold|server|info):/.test(String(e.result || ''))).pop() || L.filter(e => e.mid === 'device' && /^check:.*:(none|many|no_key):/.test(String(e.result || ''))).pop();
  const live = mine.filter(x => x.status === 'claimed').length ? ' (보내는 중 기록 있음)' : '';
  return '대표 원고 오늘: ' + om.id + ' 보내지 않음' + live + ' — 사유: ' + (why ? String(why.result).replace(/https?:\/\/\S+/g, '[주소]').slice(0, 160) + ' (' + hm(why.at) + ')' : '발송 기록 없음');
}
const hmK = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(11, 16);
/** 1/2 날짜까지(KST '2026-12-27 17:10') — 시험 알림 줄이 시각만 적어 12/27 시험을 1/1 시험으로 잘못 읽은 일이 있었음 */
const dhK = ms => Number(ms) > 0 ? new Date(Number(ms) + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '-';
/** 시험 알림(omt) 줄. 서버는 마지막 시험 한 번만 기억하므로 오래된 시험이면 '오늘 시험 아님'을 함께 적음 */
function omtLines(t, today) {
  if (!t || !t.req) return [];
  const day = dhK(t.req).slice(0, 10), out = [], ack = t.ack ? dhK(t.ack) + '(' + (t.acks || []).join(',') + ')' : '기록 없음(휴대폰에 안 떴다는 뜻은 아님)';
  if (t.done && t.ack) out.push('  시험 알림 도착 지연: 보냄 ' + dhK(t.done) + ' → 휴대폰 수신 ' + dhK(t.ack) + ' (' + Math.round((t.ack - t.done) / 60000) + '분)');
  if (Array.isArray(t.acksU) && t.acksU.length) out.push('  시험 알림 수신 확인 중 요청·기기와 안 맞는 것: ' + t.acksU.join(','));
  out.push('  마지막 시험 알림(omt' + (day === today ? ', 오늘' : ', 오늘 시험 아님 — ' + day + ' 것') + ') 요청 ' + dhK(t.req) + ' · 가져감 ' + dhK(t.taken) + ' · 보냄 ' + dhK(t.done) + (t.done && t.r ? '(' + t.r.okN + '/' + t.r.n + ')' : '') + ' · 휴대폰 수신 ' + ack + (t.r && Array.isArray(t.r.codes) && t.r.codes.length ? ' · 푸시 서비스 응답 ' + t.r.codes.join(',') : ''));
  return out;
}
const post = (api, body) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' }).then(x => x.json()).catch(() => null);
/** v205 도착(rx)·기기 진단(dg) 줄 — 번호 앞 6자만 */
function rxLines(dg, today) {
  const hm = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  const out = [], rx = (dg && dg.rx) || {}, d = (dg && dg.dg) || {};
  Object.keys(rx).forEach(k => { const v = rx[k]; if (Array.isArray(v)) out.push('  서비스 워커 도착(rx) ' + k + ' ' + hm(v[0]) + ' ' + v[1]); });
  Object.keys(d).forEach(k => { const v = d[k]; if (Array.isArray(v)) out.push('  기기 진단 ' + k + ' ' + hm(v[0]) + ' ' + String(v[1]).slice(0, 80)); });
  if (!out.length) out.push('  서비스 워커 도착(rx)·기기 진단 기록 없음(서버 v206·sw jdj-v837 이후부터)');
  return out;
}
/** 12/27 대표 '보낸 수·받은 수·누른 수'(서버 pushDiag cnt) — 오늘 공용·대표 원고 숫자 + 시험 수신기 + 경보 */
function cntLines(dg) {
  const c = dg && dg.cnt; if (!c) return ['  오늘 보냄·받음·누름: 서버 숫자 없음(새 서버 배포 전)'];
  if (c.err || !c.dy) return ['  오늘 보냄·받음·누름: 서버 숫자 읽기 실패 — 불완전(0 이나 정상으로 보지 않음)'];
  const WHY = { send_failed: '발송 실패', send_unknown: '발송 결과 불명', send_claimed: '보내는 중', cap: '세기 상한(800대) 넘음', sh_gt_okN: '표시가 접수보다 많음', legacy: '예전 판 기기 신호(원고 확인 불가)', save_err: '저장 실패' };
  const one = (name, x) => x.state === 'none' ? '  ' + name + ' 오늘: 보낸 기록 없음' : '  ' + name + ' 오늘 ' + x.mid + ': 보냄 ' + x.n + ' · 푸시 접수 ' + x.okN + ' · 휴대폰 표시 ' + x.sh + ' · 누름 ' + x.ck + (x.state === 'ok' ? (x.rate === null ? '' : ' (받은 비율 ' + x.rate + '%)') : ' — 불완전: ' + (x.why || []).map(w => WHY[w] || w).join(', ') + ' (비율 계산 안 함)');
  const out = [one('공용 비서톡', c.dy), one('대표 비서톡', c.om)];
  const PS = { unregistered: '알림 신청 줄 없음(등록 안 됨)', not_target: '공용 원고 대상 아님(아침 끔·키 없음·대표 줄)', no_send: '오늘 공용 원고 안 보냄', target: '' };
  (c.probe || []).forEach(p => out.push('  시험 수신기 ' + p.id6 + ': ' + (p.state === 'target' ? '공용 원고 표시 ' + (p.sh ? '받음' : '없음') + ' · 누름 ' + (p.ck ? '있음' : '없음') : PS[p.state] || p.state)));
  const W = { dy_rate_low: '공용 비서톡 받은 비율 60% 아래', probe_miss: '접수 30분 뒤에도 시험 수신기가 공용 비서톡을 못 받음', cnt_incomplete: '오늘 숫자 불완전(성공률로 쓰지 않음)', probe_setup: '시험 수신기 설정 확인 필요' };
  if ((c.warn || []).length) out.push('  ⚠ 경보: ' + c.warn.map(w => W[w] || w).join(' · '));
  return out;
}
/* 12/27 원고 부재 ↔ 표시 실패 구분(engine #132 8112644443 규칙 5 · ChatGPT 8112999483 동의 '원고 부재 표시 실패와 서버 장애의 구분'):
   원고가 main 에 없어서 생긴 결과는 '표시 실패'가 아님 — 서버(Cloudflare 06:40·07:30 점검)가 오늘 '원고 없음 — 보내지 않음(대체물 없음)'을 기록했으면
   종료 0 + 경고(원고 부재·보류)로 남기고 '배포 실패 경보'(표시 확인 실패)로 세지 않음. 그 점검 기록조차 없으면 서버 쪽 문제라 실패(종료 1).
   원고가 있는데 안 나갔거나·접수 뒤 표시가 없는 경우는 지금처럼 실패. 원고를 다시 보내지 않음 */
function verdict(p, st, today) {
  if (p.ok) return { code: 0, label: '정상', why: p.why };
  if (p.kind !== 'no_msg') return { code: 1, label: '표시 실패', why: p.why };
  const dayOf = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(0, 10);
  const held = ((st && st.log) || []).filter(e => e && e.mid === 'premsg' && /^hold:/.test(String(e.result || '')) && dayOf(e.at) === today);
  if (!held.length) return { code: 1, label: '원고 부재 + 서버 점검 기록 없음', why: p.why + ' — 서버의 07:50·08:20 원고 점검 기록도 없음(서버·예약 실행 확인 필요)' };
  const hm = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(11, 16);
  return { code: 0, label: '원고 부재(보류) — 시스템 표시 실패 아님', why: p.why + ' — 서버가 ' + held.map(e => hm(e.at)).join('·') + ' 점검에서 보내지 않음(대체물 없음)을 기록' };
}
module.exports = { plan, diag, dayLine, rxLines, cntLines, omtLines, verdict };
if (require.main === module) (async () => {
  const tok = process.env.PUSH_TOKEN;
  if (!tok) { console.log('PUSH_TOKEN 없음'); process.exit(1); }
  const root = path.join(__dirname, '..');
  const api = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'assets/agents.js'), 'utf8')) || [])[1];
  const om = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'assistant/owner-msg.json'), 'utf8')); } catch (e) { return null; } })();
  const omAt = Number(process.env.OM_AT || 0) * 1000;   // 원고 파일이 main 에 들어간 시각(git log)
  const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushTestStatus', tok }), redirect: 'follow' });
  const st = await r.json().catch(() => null);
  const k = new Date(Date.now() + 9 * 3600000), today = k.toISOString().slice(0, 10), kstMin = k.getUTCHours() * 60 + k.getUTCMinutes();
  const p = plan(om, st, today, Date.now(), kstMin, omAt);
  const vd = verdict(p, st, today);
  console.log('대표 비서톡 표시 확인: [' + vd.label + '] ' + vd.why);
  if (vd.code === 0 && !p.ok) console.log('::warning title=원고 부재(보류)::' + vd.why);
  const dl = dayLine(om, st, today); console.log(dl);   // 12/22 아침 보고용 한 줄
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, dl + '\n');
  try { const tg = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushOmTargets', tok }), redirect: 'follow' }).then(x => x.json()).catch(() => null); const pl = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushList', tok, mode: 'm', n: 50 }), redirect: 'follow' }).then(x => x.json()).catch(() => null); diag(st, tg, today, 3, pl).forEach(l => console.log('  ' + l)); } catch (e) { console.log('  진단 실패'); }
  /* 12/23 v204: 알림 신청 줄 진단(번호 앞 6자·만든날·마지막 도착·마지막 열림·대표·키 — 주소 없음) · 기기별 접수(to)·다시 보냄 · 시험 알림 결과 */
  try {
    const dg = await post(api, { action: 'pushDiag', tok });
    if (dg && dg.ok) dg.rows.forEach(x => console.log('  알림 줄 ' + x.id6 + ' 아침 ' + x.m + ' 대표 ' + x.own + ' 키 ' + x.key + ' 만든날 ' + x.made + ' 마지막 도착 ' + (x.arrive || '-') + ' 마지막 열림 ' + (x.open || '-')));
    /* v205: 서비스 워커 '도착(rx)'(알림을 띄우기 전 — 복호화·실행 성공) · 기기 진단 한 줄(브라우저·앱/탭·서비스 워커 판·알림 허용) */
    if (dg && dg.ok) rxLines(dg, today).forEach(l => console.log(l));
    if (dg && dg.ok) cntLines(dg).forEach(l => console.log(l));   // 12/27 보냄·받음·누름
    ((st && st.ledger) || []).filter(x => x && x.day === today && (x.to && x.to.length || x.resent)).forEach(x => console.log('  기기별 접수 ' + x.mid + ' → ' + (x.to || []).join(',') + (x.resent ? ' · 다시 보냄 ' + dhK(x.resent) + '(' + (x.rok || 0) + ')' : '')));
    const t = st && st.omt;
    omtLines(t, today).forEach(l => console.log(l));
    /* 수동 실행 + tools/om-test-req.json 의 day 가 오늘 + 오늘 대표 기기 다시 연결(device:bind) 기록이 있으면 대표 휴대폰 시험 알림(omt — 원고 아님) 한 번 요청. 30분 안 요청이 있으면 안 함(두 번째 수동 실행은 결과만 봄). 서버가 하루 5번·15분 대기로 다시 막음 */
    const rq = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, 'tools/om-test-req.json'), 'utf8')); } catch (e) { return null; } })();
    const dayOfK = ms => new Date(Number(ms || 0) + 9 * 3600000).toISOString().slice(0, 10);
    const bound = ((st && st.log) || []).filter(e => e && e.mid === 'device' && /^device:bind /.test(String(e.result || '')) && dayOfK(e.at) === today).pop();   // 오늘 대표 세션으로 지금 휴대폰이 대표 기기로 다시 이어졌을 때만
    if (bound) console.log('  대표 기기 다시 연결 ' + dhK(bound.at) + ' — ' + String(bound.result).slice(0, 40));
    if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' && rq && rq.day === today && bound && !(t && t.req && t.req > bound.at && Date.now() - t.req < 30 * 60000)) {
      const q = await post(api, { action: 'omTestReq', tok });
      console.log('  시험 알림 요청: ' + (q && q.ok ? (q.pending ? '이미 대기 중' : '접수 ' + dhK(q.at) + ' — Cloudflare 10분 실행이 보냄') : '실패 ' + ((q && q.err) || '')));
    }
  } catch (e) { console.log('  진단(알림 줄) 실패'); }
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '대표 비서톡 표시 확인: [' + vd.label + '] ' + vd.why + '\n');
  process.exit(vd.code);
})();
