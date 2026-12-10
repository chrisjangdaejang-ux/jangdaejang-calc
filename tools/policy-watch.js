/* 정책·대출 규칙 공식 출처 자동 점검(매주) — 대표 2026-12-10 13:40 '최고의 부동산 전문가' · engine #239
   무엇을: assets/policy-kb.js watch() 목록(금융위원회 보도자료 목록·한국주택금융공사/주택도시기금 상품 안내·대출 규칙 파일의 공식 출처 주소)과 audit()(오래된 확인일·지난 예정일)
     - list : 목록에서 대출·부동산 낱말이 든 새 제목 → '새 발표 후보'
     - page : 본문에서 숫자(억·만 원·%·년·㎡)가 든 문장만 모아 지문(SHA-256) — 지난 점검과 다르면 '숫자가 바뀐 듯'(사람이 원문 확인 후 규칙 파일 고침)
     - alive: 주소가 열리는지(404·접속 실패)
     처음 보는 지문은 기준으로만 저장(알림 없음). 접속 실패는 '바뀜'으로 보지 않음.
   상태 저장: GitHub 이슈 본문의 숨은 칸(<!-- policy-watch-state … -->) — 저장소에 커밋하지 않아요. 알릴 것이 있으면 같은 이슈에 댓글(대표·두 AI 알림).
   실행: node tools/policy-watch.js [--today YYYY-MM-DD] [--fixture 폴더(주소별 html — 시험용)] [--state 파일] [--state-out 파일] [--gh]
     --gh: GH_TOKEN·GITHUB_REPOSITORY 환경 변수로 이슈 읽기·쓰기(.github/workflows/policy-watch.yml, 월요일 아침)
   시험: node tools/policy-watch-test.js · 비용 0원(공개 누리집만, 유료 API 없음) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const KB = require('../assets/policy-kb.js');

const TITLE = '정책·대출 규칙 공식 출처 자동 점검(매주)';
const LABEL = 'policy-watch';
const MARK0 = '<!-- policy-watch-state', MARK1 = 'policy-watch-state -->';

const strip = h => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<br\s*\/?>|<\/(p|div|li|tr|td|th|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
/** 숫자 문장 지문: 억·만 원·%·년·㎡ 가 든 줄만(메뉴·날짜·방문자 수처럼 자주 바뀌는 칸은 빠지게) */
function numLines(html) {
  return [...new Set(strip(html).split(/\n+/).map(l => l.replace(/\s+/g, ' ').trim())
    .filter(l => l.length >= 6 && l.length <= 400 && /\d/.test(l) && /(억|만\s*원|만원|%|㎡|년\s*(이하|이내|만기)|배|세대)/.test(l) && !/(방문자|조회수|copyright|ⓒ|©|\d{2}:\d{2})/i.test(l)))].sort();
}
function fingerprint(html) { const L = numLines(html); return { fp: L.length ? sha(L.join('\n')) : '', n: L.length, sample: L.slice(0, 3) }; }
/** 목록 제목: 링크 글자(a)와 제목 칸 — kw 에 걸리는 것만 */
function listTitles(html, kw) {
  const rx = new RegExp(kw), out = new Set();
  const re = /<a\b[^>]*>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(String(html || '')))) { const t = strip(m[1]).replace(/\s+/g, ' ').trim(); if (t.length >= 8 && t.length <= 160 && rx.test(t)) out.add(t); }
  return [...out];
}

async function getPage(w, o) {
  if (o.fixture) { const f = path.join(o.fixture, w.id + '.html'); return fs.existsSync(f) ? { ok: true, status: 200, html: fs.readFileSync(f, 'utf8') } : o.fixtureMissFail ? { ok: false, status: 0, err: 'fixture 없음' } : { skip: true }; }
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 25000);
  try {
    const r = await fetch(w.url, { signal: ac.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; policy-check/1.0)', 'Accept-Language': 'ko-KR,ko;q=0.9' } });
    const html = await r.text(); return { ok: r.ok, status: r.status, html };
  } catch (e) { return { ok: false, status: 0, err: String(e && e.name || e).slice(0, 40) }; } finally { clearTimeout(tm); }
}

/** 한 번 점검: state(지난 점검) → { state(새), alerts[], notes[] } */
async function check(state, o) {
  o = o || {}; state = state && typeof state === 'object' ? state : {};
  const today = o.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const S = { v: 1, at: today, pages: Object.assign({}, state.pages || {}), seen: (state.seen || []).slice(-400), fails: Object.assign({}, state.fails || {}), ok: {} };
  const alerts = [], notes = [], confirmed = {};   // confirmed: 이번에 열어 보니 안내 숫자가 그대로인 출처 → 그 출처를 쓰는 항목의 확인일을 오늘로 봄
  for (const w of KB.watch()) {
    const g = await getPage(w, o);
    if (g.skip) continue;
    if (!g.ok) {
      S.fails[w.id] = (S.fails[w.id] || 0) + 1;
      if (g.status === 404 || g.status === 410) alerts.push({ kind: 'dead', id: w.id, t: `출처 주소가 없어졌어요(${g.status}): ${w.url}` });
      else if (S.fails[w.id] >= 3) alerts.push({ kind: 'fail', id: w.id, t: `3주 연속 접속 실패(${g.status || g.err}): ${w.url} — 사람이 직접 확인 필요` });
      else notes.push(`접속 실패(${g.status || g.err}) ${w.id} — 다음 주 다시`);
      continue;
    }
    S.fails[w.id] = 0;
    if (w.kind === 'list') {
      const ts = listTitles(g.html, w.kw), fresh = ts.filter(t => S.seen.indexOf(t) < 0);
      if (state.seen && fresh.length) fresh.forEach(t => alerts.push({ kind: 'new', id: w.id, t: `새 발표 후보: ${t}` }));
      else if (!state.seen) notes.push(`목록 기준 저장 ${w.id}: 관련 제목 ${ts.length}개`);
      S.seen = S.seen.concat(fresh).slice(-400);
    } else if (w.kind === 'page') {
      const F = fingerprint(g.html), p = S.pages[w.id];
      if (!F.fp) notes.push(`숫자 문장을 못 찾음 ${w.id}(화면 구조가 바뀌었을 수 있음)`);
      else if (p && p.fp && p.fp !== F.fp) alerts.push({ kind: 'changed', id: w.id, t: `안내 숫자가 바뀐 듯해요(${p.at} → ${today}, 숫자 문장 ${p.n} → ${F.n}줄): ${w.url}`, sample: F.sample });
      else if (!p) notes.push(`기준 저장 ${w.id}: 숫자 문장 ${F.n}줄`);
      if (F.fp && p && p.fp === F.fp) confirmed[w.id] = today;
      if (F.fp) S.pages[w.id] = { fp: F.fp, n: F.n, at: p && p.fp === F.fp ? p.at : today };
    }
  }
  /* 확인일: 지난 점검들에서 그대로임을 본 날(S.ok)도 함께 — 사람이 규칙 파일을 고치기 전까지는 '숫자 바뀜' 출처는 확인으로 치지 않음 */
  S.ok = Object.assign({}, state.ok || {}, confirmed);
  alerts.filter(a => a.kind === 'changed').forEach(a => { delete S.ok[a.id]; });
  KB.audit(today, 30, S.ok).forEach(a => alerts.push({ kind: a.kind, id: a.id, t: a.t }));
  return { state: S, alerts, notes, today };
}

function report(R) {
  const L = [`## ${R.today} 점검`, ''];
  if (!R.alerts.length) L.push('알릴 것 없음 — 공식 출처에서 바뀐 숫자·새 대출 발표 후보를 찾지 못했어요.');
  else { L.push(`**확인 필요 ${R.alerts.length}건** — 원문을 확인하고 바뀌었으면 \`assets/loan-rules.js\`(대출)·\`tax/\`(세금)·\`assets/policy-kb.js\`(설명·확인일)를 고친 뒤 시험을 돌려 주세요.`, '');
    R.alerts.forEach(a => L.push(`- [${({ new: '새 발표', changed: '숫자 바뀜', dead: '주소 없어짐', fail: '접속 실패', stale: '확인일 오래됨', due: '예정일 지남' })[a.kind] || a.kind}] ${a.t}`)); }
  if (R.notes.length) { L.push('', '<details><summary>참고</summary>', '', ...R.notes.map(n => '- ' + n), '', '</details>'); }
  return L.join('\n');
}

/* ---------- GitHub 이슈(REST) ---------- */
async function gh(method, url, body) {
  const r = await fetch('https://api.github.com' + url, { method, headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${method} ${url} ${r.status}`);
  return r.status === 204 ? null : r.json();
}
function stateFromBody(b) { const s = String(b || ''), i = s.indexOf(MARK0), j = s.indexOf(MARK1); if (i < 0 || j < 0) return null; try { return JSON.parse(s.slice(i + MARK0.length, j)); } catch (e) { return null; } }
function bodyOf(S, R) {
  return [`이 이슈는 \`tools/policy-watch.js\`(매주 월요일, \`.github/workflows/policy-watch.yml\`)가 고쳐 써요. 공식 출처에서 대출·정책 숫자가 바뀌었거나 새 발표 후보가 보이면 아래에 댓글로 알려요.`, '',
    `- 지식 베이스: \`assets/policy-kb.js\` (기준일 ${KB.ASOF}) · 대출 규칙: \`assets/loan-rules.js\` · 감시 주소 ${KB.watch().length}개`, `- 마지막 점검: ${R.today} · 확인 필요 ${R.alerts.length}건`, '', report(R), '',
    MARK0 + JSON.stringify(S) + MARK1].join('\n');
}
async function ghRun(o) {
  const repo = process.env.GITHUB_REPOSITORY; if (!repo || !process.env.GH_TOKEN) throw new Error('GH_TOKEN·GITHUB_REPOSITORY 없음');
  const list = await gh('GET', `/repos/${repo}/issues?state=open&per_page=100`);
  const iss = (list || []).find(x => x.title === TITLE && !x.pull_request) || null;
  const R = await check(iss ? stateFromBody(iss.body) : null, o);
  const body = bodyOf(R.state, R);
  let num = iss && iss.number;
  if (iss) await gh('PATCH', `/repos/${repo}/issues/${num}`, { body });
  else { const c = await gh('POST', `/repos/${repo}/issues`, { title: TITLE, body }); num = c.number; }
  if (R.alerts.length) await gh('POST', `/repos/${repo}/issues/${num}/comments`, { body: report(R) });
  console.log(report(R)); console.log(`[policy-watch] 이슈 #${num} · 확인 필요 ${R.alerts.length}건`);
  return R;
}

async function main() {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : ''; };
  const o = { today: arg('today') || undefined, fixture: arg('fixture') || undefined };
  if (process.argv.includes('--gh')) { await ghRun(o); return; }
  const sf = arg('state'), prev = sf && fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : null;
  const R = await check(prev, o);
  console.log(report(R));
  const so = arg('state-out'); if (so) fs.writeFileSync(so, JSON.stringify(R.state));
}
module.exports = { check, report, fingerprint, numLines, listTitles, stateFromBody, bodyOf, TITLE, LABEL };
if (require.main === module) main().catch(e => { console.log('[policy-watch] 멈춤: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
