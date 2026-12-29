/* 독립 검증 합격 판정(대표 12/30 01:01 '개발자와 독립 검증자의 승인 권한 분리 · ChatGPT 합격 필수 · 승인 뒤 수정하면 무효 · 우회 금지').
   .github/workflows/independent-pass.yml 이 main 의 이 파일만 실행(PR 이 고친 코드는 실행하지 않음)하고, 결과를 PR 마지막 코드(head)에 'independent-pass' 상태로 적음.
   두 AI 가 같은 GitHub 계정을 쓰므로 계정 이름이 아니라 GitHub 가 기록한 '댓글을 쓴 앱'(performed_via_github_app)으로 구분 — 글에 뭐라고 적었는지는 보지 않음.
   합격: ChatGPT 앱이 쓴 댓글에 한 줄 통째로 '독립검증 합격 <head 40자>' · 불합격: '독립검증 불합격 <head 40자>'. 같은 코드에 여럿이면 가장 나중 것.
   코드가 한 글자라도 바뀌면 head 가 달라져 다시 받아야 함. 고친(edited) 댓글은 인정하지 않음.
   예외 둘(제품 코드가 아닌 것만): ① ChatGPT 앱이 연 PR 이 아침 원고 파일만 바꿈 ② 매일 자동 작업(jangdaejang-timing seo.yml)이 만든 검색용 페이지만 바뀐 PR — 작업 스스로 남긴 증명이 있을 때만:
     자동 작업이 자기 실행 커밋에 'calc-seo/<이 PR 의 head 40자>' 상태를 남기고(GitHub 이 작성자를 github-actions[bot] 으로 기록 — 사람·AI 가 흉내 못 냄) PR 글에 그 커밋을 적음. 증명이 없으면 사람이 올린 것과 같이 합격을 기다림(#981 지적) */
'use strict';
const REVIEWER = 'chatgpt-codex-connector', LINE = /^독립검증 (합격|불합격) ([0-9a-f]{40})$/;
const SCRIPT = /^assistant\/(?:daily|owner)-msg\.json$/, PAGES = /^(?:(?:apt|cy|comm|villa\/z)\/(?:[^/]+\/)+index\.html|(?:apt|cy|comm|villa\/z)\/index\.html|cy\/notices\.json|sitemaps\/[\w-]+\.xml|sitemap\.xml)$/;
const app = x => (x && x.performed_via_github_app && x.performed_via_github_app.slug) || '';
/** p = { head, opener(issue 객체), files:[{filename, previous_filename}], filesTotal, comments } → { state: success|failure|pending, why } */
function judge(p) {
  const head = String(p.head || ''); if (!/^[0-9a-f]{40}$/.test(head)) return { state: 'failure', why: '코드 번호를 읽지 못함' };
  let last = null;
  (p.comments || []).forEach(c => { if (app(c) !== REVIEWER || !c.created_at || c.created_at !== c.updated_at) return;
    String(c.body || '').split(/\r?\n/).forEach(l => { const m = LINE.exec(l.trim()); if (m && m[2] === head && (!last || c.created_at > last.at || (c.created_at === last.at && c.id >= last.id))) last = { at: c.created_at, id: c.id, ok: m[1] === '합격' }; }); });
  if (last) return last.ok ? { state: 'success', why: 'ChatGPT 독립검증 합격(이 코드)' } : { state: 'failure', why: 'ChatGPT 독립검증 불합격(이 코드)' };
  const F = p.files || [], all = re => F.length > 0 && F.length === p.filesTotal && F.every(f => re.test(f.filename) && (!f.previous_filename || re.test(f.previous_filename)));
  if (app(p.opener) === REVIEWER && all(SCRIPT)) return { state: 'success', why: 'ChatGPT 가 올린 아침 원고만 바뀜' };
  if (p.proof === true && all(PAGES)) return { state: 'success', why: '매일 만드는 검색용 페이지만 바뀜' };
  return { state: 'pending', why: 'ChatGPT 독립검증 합격을 기다리는 중' };
}
/** 자동 작업이 남긴 증명인가 — statuses: jangdaejang-timing 실행 커밋의 상태 목록 */
function proven(head, statuses) { const s = (statuses || []).filter(x => x && x.context === 'calc-seo/' + head)[0]; return !!s && s.state === 'success' && !!s.creator && s.creator.type === 'Bot' && s.creator.login === 'github-actions[bot]' && s.creator.id === 41898282; }
async function main() {
  const { execFileSync } = require('child_process'), repo = process.env.REPO, n = +process.env.PR; if (!repo || !(n > 0)) throw Error('PR 번호 없음');
  const gh = a => JSON.parse(execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 })), pages = u => { const out = []; for (let i = 1; i <= 40; i++) { const r = gh([`${u}?per_page=100&page=${i}`]); out.push(...r); if (r.length < 100) return out; } throw Error('목록이 너무 김'); };
  const pr = gh([`repos/${repo}/pulls/${n}`]); if (pr.state !== 'open' || pr.base.ref !== 'main') { console.log('main 으로 가는 열린 PR 이 아님'); return; }
  const files = pr.changed_files <= 2900 ? pages(`repos/${repo}/pulls/${n}/files`) : [];
  let proof = false; { const m = /^실행 커밋: ([0-9a-f]{40})$/m.exec(String(pr.body || '').replace(/\r/g, '')); if (m) try { proof = proven(pr.head.sha, pages(`repos/${repo.split('/')[0]}/jangdaejang-timing/commits/${m[1]}/statuses`)); } catch (e) { proof = false; } }
  const r = judge({ proof, head: pr.head.sha, opener: gh([`repos/${repo}/issues/${n}`]), files, filesTotal: pr.changed_files, comments: pages(`repos/${repo}/issues/${n}/comments`) });
  gh(['-X', 'POST', `repos/${repo}/statuses/${pr.head.sha}`, '-f', `state=${r.state}`, '-f', 'context=independent-pass', '-f', `description=${r.why}`]);
  console.log(`#${n} ${pr.head.sha.slice(0, 8)} ${r.state} — ${r.why}`);
}
module.exports = { judge, proven, REVIEWER };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
