/* 대표 비서톡 실제 표시 자동 확인(대표 12/11 10:15 최상위 지시 6항 — engine 00-PRIORITIES 0-0).
   서버 pushTestStatus(PUSH_TOKEN, 읽기 전용)로 오늘(KST) 대표 원고 기록을 보고,
   accepted 인데 보낸 지 30분이 지나도 화면 표시(shown)가 없으면 실패(→ '배포 실패 경보' 이슈 자동 기록).
   원고를 다시 보내지는 않아요(재발송은 기존 대표 전용 시험 톡 규칙만). 기록 내용·기기 번호는 출력하지 않아요. */
const fs = require('fs'), path = require('path');
function plan(st, today, now) {
  if (!st || !st.ok || !Array.isArray(st.ledger)) return { ok: false, why: '서버 상태 확인 실패' };
  const L = st.ledger.filter(x => x.day === today && x.mid);
  if (!L.length) return { ok: true, why: '오늘 보낸 대표 원고 없음' };
  const acc = L.filter(x => x.status === 'accepted' || x.status === 'claimed');
  const shown = acc.filter(x => x.shown && (!x.msha || !x.shownSha || x.shownSha === x.msha));
  if (shown.length) return { ok: true, why: '오늘 원고 ' + shown.map(x => x.mid).join(',') + ' 화면 표시 확인' };
  const late = acc.filter(x => now - Number(x.at || 0) >= 30 * 60000);
  if (late.length) return { ok: false, why: '오늘 원고 ' + late.map(x => x.mid).join(',') + ' 접수 뒤 30분 넘게 화면 표시 기록 없음' };
  return { ok: true, why: '접수 뒤 30분 전 — 다음 확인에서 다시 봄' };
}
module.exports = { plan };
if (require.main === module) (async () => {
  const tok = process.env.PUSH_TOKEN;
  if (!tok) { console.log('PUSH_TOKEN 없음'); process.exit(1); }
  const api = (/const API = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../assets/agents.js'), 'utf8')) || [])[1];
  const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushTestStatus', tok }), redirect: 'follow' });
  const st = await r.json().catch(() => null);
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let p = plan(st, today, Date.now());
  if (st && st.today && st.today !== today) p = plan(st, st.today, Date.now());
  console.log('대표 비서톡 표시 확인: ' + p.why);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '대표 비서톡 표시 확인: ' + p.why + '\n');
  process.exit(p.ok ? 0 : 1);
})();
