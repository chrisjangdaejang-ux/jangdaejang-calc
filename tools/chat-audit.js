#!/usr/bin/env node
/* AI 대화 기록 조사 — 지금 회원과 이어지지 않는 대화 저장소의 '개수'만 셈(지우지 않음, 글·회원 번호를 읽거나 찍지 않음).
   ① Cloudflare 공식 목록 기능(읽기)으로 대화 저장소 번호를 모두 받음 → ② 우리 서버 /hist/audit 가 구글 서버의 지금 회원과 견줘 개수만 답함.
   차례가 중요: 저장소 목록을 먼저, 회원 목록을 나중에(그 사이 가입한 분을 '남은 자료'로 세지 않게).
   하나라도 못 읽으면 '모두 셈'이라고 하지 않고 실패로 끝남. */
const API = 'https://api.cloudflare.com/client/v4', WK = process.env.WK_URL || 'https://jipyebo-ai.chrisjangdaejang.workers.dev';
async function audit(o) {
  const F = o.fetch, cf = async p => { const r = await F(`${API}/accounts/${o.acc}${p}`, { headers: { Authorization: 'Bearer ' + o.token } }), j = await r.json().catch(() => null); if (!r.ok || !j || j.success !== true || !Array.isArray(j.result)) throw new Error(`저장소 목록을 받지 못함(HTTP ${r.status})`); return j; };
  let ns = null; for (let p = 1; p <= 50 && !ns; p++) { const j = await cf(`/workers/durable_objects/namespaces?per_page=100&page=${p}`); ns = j.result.find(x => x.class === 'ChatStore' && x.script === 'jipyebo-ai'); if (j.result.length < 100) break; }
  if (!ns) throw new Error('대화 저장소 묶음을 찾지 못함');
  const ids = new Set(); let cur = '', all = false; const seen = {};
  for (let i = 0; i < 1000; i++) { const j = await cf(`/workers/durable_objects/namespaces/${ns.id}/objects?limit=1000${cur ? '&cursor=' + encodeURIComponent(cur) : ''}`); j.result.forEach(x => { if (x.hasStoredData !== false) ids.add(String(x.id)); }); const n = (j.result_info && j.result_info.cursor) || ''; if (!n || !j.result.length) { all = true; break; } if (seen[n]) throw new Error('목록 쪽 번호가 되풀이됨'); seen[n] = 1; cur = n; }
  if (!all) throw new Error('목록이 끝나지 않음');
  const L = [...ids], T = { stores: L.length, live: 0, doing: 0, left: 0, msgs: 0, mark: 0, empty: 0, bad: 0 };
  for (let i = 0; i < L.length; i += 100) { const part = L.slice(i, i + 100), r = await F(o.wk.replace(/\/+$/, '') + '/hist/audit', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ tok: o.tok, ids: part }) }), j = await r.json().catch(() => null);
    if (!r.ok || !j || j.ok !== true) throw new Error(`조사 답을 받지 못함(HTTP ${r.status})`); const K = ['live', 'doing', 'left', 'mark', 'empty', 'bad']; if (K.reduce((t, k) => t + Number(j[k]), 0) !== part.length) throw new Error('개수가 맞지 않음'); K.concat('msgs').forEach(k => { T[k] += Number(j[k]); }); }
  if (T.bad) throw new Error(`읽지 못한 저장소 ${T.bad}곳`);
  return T;
}
module.exports = { audit };
if (require.main === module) (async () => {
  const e = process.env; if (!e.CF_TOKEN || !e.CF_ACC || !e.PUSH_TOKEN) { console.log('::error::비밀값이 없어요'); process.exit(1); }
  try { const T = await audit({ fetch, token: e.CF_TOKEN, acc: e.CF_ACC, tok: e.PUSH_TOKEN.trim(), wk: WK });
    console.log(`대화 저장소 ${T.stores}곳 · 지금 회원 ${T.live} · 탈퇴 처리 중 ${T.doing} · 회원이 아닌데 대화가 남은 곳 ${T.left}(대화 ${T.msgs}줄) · 탈퇴 표시만 ${T.mark} · 빈 곳 ${T.empty}`);
  } catch (x) { console.log('::error::' + x.message); process.exit(1); }
})();
