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
    if (kstMin >= 9 * 60) return { ok: false, why: '09시가 지났는데 오늘(' + today + ') 발송할 원고가 main 에 없음' };
    return { ok: true, why: '오늘 원고 아직 없음(09시 전)' };
  }
  const mine = st.ledger.filter(x => x.mid === om.id && x.msha === om.sha256);
  if (!mine.length) {
    if (now - (omAt || 0) >= 30 * MIN) return { ok: false, why: '오늘 원고 ' + om.id + ' 가 올라온 지 30분이 넘었는데 발송 기록 없음' };
    return { ok: true, why: '오늘 원고 ' + om.id + ' 발송 대기(30분 안)' };
  }
  const live = mine.filter(x => x.status === 'accepted' || x.status === 'claimed');
  if (!live.length) return { ok: false, why: '오늘 원고 ' + om.id + ' 발송 기록이 실패뿐(' + mine.map(x => x.status).join(',') + ')' };
  if (live.some(x => x.shown && x.shownSha === om.sha256)) return { ok: true, why: '오늘 원고 ' + om.id + ' 화면 표시 확인' };
  const first = Math.min(...live.map(x => Number(x.at || 0)));
  const peek = live.reduce((a, x) => a + Number(x.peek || 0), 0);
  if (now - first >= 30 * MIN) return { ok: false, why: '오늘 원고 ' + om.id + ' 접수 뒤 30분 넘게 화면 표시 기록 없음 — 기기가 원고를 가져간 횟수 ' + peek + '번(' + (peek ? '알림은 받았고 화면 표시 단계에서 멈춤' : '기기가 알림을 받지 못했거나 아직 열지 않음') + ')' };
  return { ok: true, why: '오늘 원고 ' + om.id + ' 접수됨, 표시 대기(30분 안)' };
}
module.exports = { plan };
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
  console.log('대표 비서톡 표시 확인: ' + p.why);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '대표 비서톡 표시 확인: ' + p.why + '\n');
  process.exit(p.ok ? 0 : 1);
})();
