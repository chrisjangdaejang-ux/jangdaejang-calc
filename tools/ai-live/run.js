/* 두 AI 실제 AI 시험 실행기(대표 2026-12-10 13:11 ①⑤⑥ — '실제 AI 시험을 대표만 할 수 있는 구조로 만들지 마', engine 47 문서 18장)
   어디서: GitHub Actions '실제 AI 시험'(.github/workflows/ai-live-test.yml) — Claude·ChatGPT 누구나 workflow_dispatch 로 실행(대표 휴대폰 필요 없음).
   하는 일:
     ① 시험할 코드(체크아웃한 사이트 폴더)를 이 러너 안에서 바로 띄움(http://127.0.0.1) — 공개 자료(jangdaejang-data)·서버(Apps Script)는 실제 것
     ② 헤드리스 크롬으로 내 비서 화면을 열고 이 기기에 시험 토큰(AI_TEST_TOKEN — GitHub Secret, 로그에 안 나옴)을 넣어 실제 AI 경로(화면 window.JDJ_ASST_TEST)로 질문
        → 화면과 똑같이 서버 action=llm → OpenAI → 도구는 브라우저 안 집예보 계산·자료 → 숫자 검증층 → 최종 답
     ③ 발화마다 채점(tools/ai-live/grade.js) · 연속 상담은 앞 대화 6줄을 그대로 이어서
     ④ 비용: 시작·10발화마다 서버 사용량(aiUsage)을 읽어 이번 실행 상한(--budget, 원)을 넘기 전에 멈춤. 서버는 시험 하루 상한 AI_TEST_DAY_KRW·대표·시험 예산 LLM_BUDGET_KRW 를 따로 지킴
     ⑤ 결과: out/result.json(발화별 질문·답·도구·도구 결과 요약·실패 이유) · out/summary.md(한국어) · 서버 llmEval(숫자만 — 일일 보고)
   ⑥ v20 속도: 발화마다 첫 내용 표시 시간(first — 먼저 보여 주는 숫자 카드, 없으면 AI 답)·완료 시간(ms) · 시작 전 서버 깨우기 효과(warmProbe, AI 안 부름 — --warm=0 이면 건너뜀)
   실행(Actions 안): node tools/ai-live/run.js --site=site --set=assistant/llm-sample.json[,tools/ai-live/sets/fields-v1.json] --max=0 --start=0 --budget=3000 --out=out [--only=J01,X02] [--rotate=40]
   비밀값: 환경 변수 AI_TEST_TOKEN 만. 화면에 넣을 때 외에는 어디에도 쓰지 않음(로그·결과 파일에 없음). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const Retry = require('./matrix-retry.js');
const RB = require('./rubric.js');
const G = require('./grade.js'), SIM = require('./sim.js'), MX = require('./matrix.js'), ST = require('./style.js'), RG = require('./regress.js'), RP = require('./report.js'), EV = require(path.join(__dirname, '..', '..', 'assets', 'asst-llm-eval.js'));

function args(argv) { const o = {}; argv.forEach(a => { const m = /^--([a-z]+)=(.*)$/.exec(a); if (m) o[m[1]] = m[2]; });
  /* 워크플로(.github/workflows — 보호됨)가 새 입력을 못 넘기므로 'only' 칸에 ';' 로 이어 적은 토큰도 받음: only="regress;seed=2026-12-15#17" · regress-only · regress=사례id,… */
  const keep = []; String(o.only || '').split(';').map(x => x.trim()).filter(Boolean).forEach(t => { let m;
    if (t === 'mxjudge') o.mxjudge = '1'; else if (t === 'home-check') o.homecheck = '1'; else if (t === 'base') o.base = '1'; else if (t === 'baseweb') { o.base = '1'; o.baseweb = '1'; } else if (t === 'luna') o.luna = '1'; else if (t === 'mixed') o.mixed = '1'; else if (t === 'v2') o.v2 = '1'; else if (t === 'v1') o.v1 = '1'; else if (t === 'cand') o.cand = '1'; else if (t === 'regress') o.regress = o.regress || '1'; else if (t === 'regress-only') { o.regress = '1'; o.regressonly = '1'; } else if ((m = /^resume(?:=(.*))?$/.exec(t))) o.resume = o.resume === undefined ? m[1] || '' : '겹침'; else if ((m = /^seed=(.+)$/.exec(t))) o.seed = m[1]; else if ((m = /^matrix=(\d+)(?:@(\d{4}-\d{2}-\d{2}))?$/.exec(t))) { o.matrix = String(Math.min(400, +m[1])); if (m[2]) o.mxseed = m[2]; } else if ((m = /^regress=(.+)$/.exec(t))) o.regress = m[1]; else keep.push(t); });
  if (o.only !== undefined) o.only = keep.join(';'); if (!o.regress && /^(1|true)$/.test(String(process.env.AI_LIVE_REGRESS || ''))) o.regress = '1'; if (!o.seed && process.env.AI_LIVE_SEED) o.seed = process.env.AI_LIVE_SEED; return o; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
/** 사이트 폴더를 그대로 보여 주는 작은 서버(바깥에 열지 않음 — 127.0.0.1) */
function serve(root) {
  root = path.resolve(root);
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(String(q.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.resolve(path.join(root, p));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('404'); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise(res => srv.listen(0, '127.0.0.1', () => res({ srv, port: srv.address().port })));
}
/** 질문 세트 여러 개 → 항목 목록(id 에 세트 머리 글자) */
/* engine #333(12/23 대표 09:25 ③ 오류 발견 자동화): ChatGPT 질문 생성기가 tools/ai-live/queue/*.json(같은 { items } 꼴)에 새 질문을 올리면
   매일 03:23 정기 실행(실제 AI 시험 — 순환·예산 상한 그대로)이 함께 돌림. 워크플로 파일은 그대로. 끄기: AI_LIVE_QUEUE=0. 세트 자리에 폴더를 주면 그 안 *.json 전부 */
const QUEUE_DIR = 'tools/ai-live/queue';
function setFiles(list, base) {
  const out = [];
  String(list || 'assistant/llm-sample.json').split(',').map(s => s.trim()).filter(Boolean).forEach(f => {
    const p = path.resolve(base || '.', f);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) fs.readdirSync(p).filter(x => /\.json$/.test(x)).sort().forEach(x => out.push(path.join(f, x)));
    else out.push(f);
  });
  if (process.env.GITHUB_EVENT_NAME === 'schedule' && process.env.AI_LIVE_QUEUE !== '0' && !String(list || '').split(',').some(f => f.trim().replace(/\/$/, '') === QUEUE_DIR)) {
    const q = path.resolve(base || '.', QUEUE_DIR);
    if (fs.existsSync(q) && fs.statSync(q).isDirectory()) fs.readdirSync(q).filter(x => /\.json$/.test(x)).sort().forEach(x => out.push(path.join(QUEUE_DIR, x)));
  }
  return out;
}
function loadSets(list, base) {
  const items = [];
  setFiles(list, base).forEach(f => {
    const S = JSON.parse(fs.readFileSync(path.resolve(base || '.', f), 'utf8'));
    (S.items || []).forEach(it => items.push(Object.assign({ set: path.basename(f, '.json') }, it)));
  });
  return items;
}
/** 고르기: only(id 목록) · rotate(하루 n개 순환 — 날짜로 시작점) · start/max */
function pick(items, o, today) {
  let xs = items;
  if (o.only) { const ids = new Set(String(o.only).split(',').map(s => s.trim())); xs = xs.filter(x => ids.has(x.id)); }
  const n = +o.rotate || 0;
  if (n > 0 && xs.length > n) { const d = Math.floor(Date.parse(today + 'T00:00:00Z') / 864e5), s0 = (d * n) % xs.length; xs = xs.slice(s0).concat(xs.slice(0, s0)).slice(0, n); }
  const st = +o.start || 0, mx = +o.max || 0;
  xs = xs.slice(st); if (mx > 0) xs = xs.slice(0, mx);
  return xs;
}
/** v20 서버 깨우기 효과 재기(비용 0원 — AI 안 부름): 새 브라우저 창(연결 없음)마다
    ① 바로 action=llmStatus POST(차가운 상태) ② ping(GET action=ping) 뒤 1.5초 쉬고 같은 POST(깨운 상태) 를 번갈아 n번 → 중간값 차이.
    화면은 입력창을 누를 때 ②처럼 ping 을 먼저 보냄(assistant/index.html aiWarm) */
async function warmProbe(browser, port, api, n) {
  const out = { cold: [], warm: [], ping: [] };
  if (!/^https:\/\/script\.google\.com\//.test(String(api || ''))) return null;
  for (let i = 0; i < (n || 3) * 2; i++) {
    const cx = await browser.newContext({ serviceWorkers: 'block' }), pg = await cx.newPage();
    try {
      await pg.goto(`http://127.0.0.1:${port}/robots.txt`, { waitUntil: 'load', timeout: 30000 });
      const r = await pg.evaluate(async ([u, w]) => {
        const post = () => fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'llmStatus', dev: 'warmprobe' + Math.random().toString(36).slice(2, 12) }) }).then(x => x.text());
        let ping = 0;
        if (w) { const p0 = performance.now(); await fetch(u + '?action=ping', { cache: 'no-store' }).then(x => x.text()).catch(() => ''); ping = performance.now() - p0; await new Promise(z => setTimeout(z, 1500)); }
        const t0 = performance.now(); await post().catch(() => ''); return { ms: Math.round(performance.now() - t0), ping: Math.round(ping) };
      }, [api, i % 2 === 1]);
      if (i % 2) { out.warm.push(r.ms); out.ping.push(r.ping); } else out.cold.push(r.ms);
    } catch (e) { /* 한 번 실패는 건너뜀 */ }
    await cx.close();
  }
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
  out.coldMed = med(out.cold); out.warmMed = med(out.warm); out.pingMed = med(out.ping); out.gain = out.coldMed - out.warmMed;
  return out;
}
/** 첫 내용 표시 시간·완료 시간 요약(ms) */
function speedOf(rows) {
  const L = rows.filter(r => r.live), q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : 0; };
  const first = L.map(r => r.first != null ? r.first : r.ms), done = L.map(r => r.ms);
  return { n: L.length, firstP50: q(first, 0.5), firstP90: q(first, 0.9), doneP50: q(done, 0.5), doneP90: q(done, 0.9), preCardN: L.filter(r => r.preCard).length, over12: L.filter(r => r.ms > 12000).length,
    in1s: L.length ? Math.round(first.filter(v => v <= 1000).length / L.length * 1000) / 10 : 0 };
}
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString();
/** 도구 결과를 결과 파일에 넣을 만큼만(1,500자) */
const RS = require('./resume.js'), PII = require('./pii-mask.js'), TG = require('./target.js');
const SLIM = require('./slim.js');
/** 결과 파일·채점에 넘기는 도구 결과 — 글자 자르기 대신 JSON 모양을 지키며 줄임(engine #367 12/19: 1500자 자르기로 JSON 이 깨져 채점이 맞는 숫자를 틀렸다고 봄) */
/* 기록·채점 AI 로 나가는 도구 결과는 여기서부터 지번·PNU·호수·연락처를 가림. ctx = 이 대화에서 나온 번지 기억(없으면 이 결과만) */
/* 가리기 전 원문(질문·답·도구 결과)은 비공개 raw 폴더(out 밖 — 올리지도 복사하지도 않음)의 rows-original.json 에만: 가림이 맞는 정보를 지웠는지 견주어 볼 수 있게(12/29 ChatGPT #945) */
const ORIG = [];
const keepOrig = (row, res) => { ORIG.push(Object.assign({}, row, { res: (res || []).map(x => ({ tool: x.tool, args: x.args, r: SLIM.slim(x.r || null, 2600) })) })); return row; };
const maskRow = (ctx, row) => PII.use(ctx, () => PII.maskValue(row));   // 질문·답·판정 글을 이 대화의 번지 기억으로 가려서 담음(파일로 쓸 때는 다른 대화 기억이 섞이지 않음)
function resBrief(res, ctx) { const L = res || [], c = ctx || PII.fresh(), lot = x => x.tool === 'lot_lookup';
  return PII.use(c, () => { L.forEach(x => { PII.learn(x.args, 'args', lot(x)); PII.learn(x.r, 'r', lot(x)); }); return L.map(x => ({ tool: x.tool, args: PII.maskValue(x.args, 'args'), r: SLIM.slim(PII.maskValue(x.r || null, 'r', lot(x) ? 'lot' : true), 2600) })); }); }

/** engine #501 상담형 예약 중복 확인 → { skip, why, of } · o.fetch 로 시험 */
/* 12/30: 12/30 01:24 다른 가지(claude/lean-base) 고정 질문 시험 40발화(95원)를 대신 실행으로 보고 07:10 에 늦게 온 01:13 상담형 시험을 건너뜀 → 결과 파일의 시험 대상·상담형 여부로 판정 */
async function simDupCheck(o) {
  const now = o.now || Date.now(), k = new Date(now + 9 * 3600000), mins = k.getUTCHours() * 60 + k.getUTCMinutes(), day = k.toISOString().slice(0, 10);
  if (mins < 160) return { skip: false, why: '' };   // 02:40 KST 전(대신 실행 창 전) — 제때 온 예약
  const since = new Date(Date.parse(day + 'T01:00:00+09:00')).toISOString().slice(0, 19) + 'Z', repo = o.repo || 'chrisjangdaejang-ux/jangdaejang-calc';
  const F = o.fetch || (typeof fetch === 'function' ? fetch : null);
  let j = null; try { const r = await F(`https://api.github.com/repos/${repo}/actions/workflows/ai-live-test.yml/runs?event=workflow_dispatch&created=>=${since}&per_page=30`, { headers: Object.assign({ Accept: 'application/vnd.github+json', 'User-Agent': 'ai-live' }, process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {}), signal: AbortSignal.timeout(15000) }); j = r.ok ? await r.json() : null; } catch (e) { j = null; }
  if (!j || !Array.isArray(j.workflow_runs)) return { skip: true, why: '늦게 온 예약인데 오늘 실행 목록을 못 읽어 새 비용을 막으려고 건너뜀' };
  const cand = j.workflow_runs.filter(r => r && String(r.id) !== String(o.runId || '') && String(r.created_at || '') >= since && String(r.created_at) < new Date(Date.parse(day + 'T05:00:00+09:00')).toISOString());
  /* 대신 실행인지는 그 실행의 결과 파일(ai-live-results runs/날짜/번호.json)로 판정: 시험 대상 main + 상담형(meta.sim) + 40대화 계획(meta.dialog.planned ≥ 40)이어야 대신 실행.
     워크플로 실행의 head_branch 는 늘 main 이라(시험 대상 가지는 입력 ref) 가지로는 못 가림 — ChatGPT #987 HOLD 8205047352.
     결과 파일이 없거나 못 읽으면(진행 중·실패·조회 실패) 판정 못 함 → 비용 보호로 대신 실행으로 봄(why 에 밝힘) */
  const H0 = Object.assign({ Accept: 'application/vnd.github.raw', 'User-Agent': 'ai-live' }, process.env.GITHUB_TOKEN ? { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN } : {});
  const kindOf = async r => { let m = null; try { const x = await F(`https://api.github.com/repos/${repo}/contents/runs/${day}/${r.id}.json?ref=ai-live-results`, { headers: H0, signal: AbortSignal.timeout(15000) }); m = x && x.ok ? ((await x.json()) || {}).meta || null : null; } catch (e) { m = null; }
    if (!m) return 'unknown'; return String(m.ref || 'main') === 'main' && m.sim && +m.sim.convs > 0 && m.dialog && +m.dialog.planned >= 40 ? 'sub' : 'other'; };   // 01:13 예약과 같은 40대화 계획(예산으로 중간에 멈춘 진짜 대신 실행도 포함 — 다시 결제하지 않음) · 수동 소규모 상담(sim=1 등)은 대신 실행 아님(ChatGPT #987 8205111844)
  const prev = [], unk = []; for (const r of cand) { const k = await kindOf(r); if (k === 'sub') prev.push(r); else if (k === 'unknown') unk.push(r); }
  if (!prev.length && unk.length) return { skip: true, why: `오늘 01:00~05:00 다른 실행(Actions ${unk[unk.length - 1].id})이 상담형 대신 실행인지 결과 파일로 판정 못 해 비용 보호로 건너뜀(대신 실행 확인 아님)`, of: String(unk[unk.length - 1].id), unsure: 1 };
  if (prev.length) return { skip: true, why: `오늘 이미 대신 실행됨(Actions ${prev[prev.length - 1].id}, ${prev[prev.length - 1].created_at}) — 늦게 온 01:13 예약은 건너뜀`, of: String(prev[prev.length - 1].id) };
  return { skip: false, why: '늦게 왔지만 오늘 대신 실행이 없어 그대로 실행' };
}
async function main() {
  const o = args(process.argv.slice(2)), TOKEN = String(process.env.AI_TEST_TOKEN || '').trim();
  const out = path.resolve(o.out || 'out'), site = path.resolve(o.site || '.'), budget = Math.max(0, +o.budget || 3000);
  fs.mkdirSync(out, { recursive: true });
  require('./pii-mask.js').install({ out, raw: o.raw || path.join(out, '..', 'ai-live-raw') });   // 12/27: out·로그·작업 요약은 지번·전화·이메일 가림, 원문은 out 밖(올리지 않음)
  const today = kst().slice(0, 10), meta = { at: kst().slice(0, 16).replace('T', ' ') + ' KST', run: process.env.GITHUB_RUN_ID ? `Actions ${process.env.GITHUB_RUN_ID}` : 'local', ref: o.ref || process.env.TEST_REF || 'main', set: o.set || 'assistant/llm-sample.json' };
  let regRowsOut = [], reportOut = null;   // 회귀 재생 행 · 이번 실행 보고(report.js build)
  const fin = (sum, rows, extra) => {
    const md = (meta.basis && !meta.basis.score ? '> **고객 성적으로 쓰지 않는 실행** — ' + (meta.engineFatal ? '멈춘 이유: ' + meta.engineFatal : '구분: ' + meta.basis.cohort) + '\n\n' : '') + G.markdown(sum, rows, Object.assign(meta, extra || {}));
    fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify({ meta, sum, rows, regress: regRowsOut }, null, 1));
    if (reportOut) fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(reportOut, null, 1));
    fs.writeFileSync(path.join(out, 'summary.md'), md);
    if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.split('## 실패 발화')[0]); } catch (e) {}
    console.log(`실제 AI 시험: 발화 ${sum.n} · 정상 ${sum.ok}(${sum.rate}%) · 실제 AI ${sum.live} · 약 ${sum.won}원${sum.stop ? ' · 멈춤 ' + sum.stop : ''}`);
    /* 대표 확인용 대화 원문을 실행 기록(로그)에도 남김 — 결과 파일(artifact)을 못 여는 곳에서도 읽을 수 있게(대표 12/14 17:39).
       실패한 대화는 모두(최대 30개), 통과한 대화는 앞에서 5개. 시험 질문은 만든 문장이라 고객 정보 없음. */
    try {
      const bySid = new Map(); (rows || []).forEach(r => { const k = r.sid || ('#' + r.i); if (!bySid.has(k)) bySid.set(k, []); bySid.get(k).push(r); });
      const all = [...bySid.entries()], bad = all.filter(([, rs]) => rs.some(r => !r.ok)).slice(0, 30), good = all.filter(([, rs]) => rs.every(r => r.ok)).slice(0, 5);
      const show = (title, list) => { console.log(`\n===== ${title} (${list.length}개) =====`); list.forEach(([sid, rs]) => {
        console.log(`\n--- ${sid} (${rs.length}턴) ${rs.every(r => r.ok) ? '통과' : '실패'}${rs[0] && rs[0].seed ? ' · 시드 ' + rs[0].seed + ' · ' + (rs[0].styleName || '') + ' · 지역 ' + (rs[0].region || '') : ''} ---`);
        rs.forEach(r => { console.log(`[${r.i}] 질문: ${r.q}${r.qc ? '  (원래 뜻: ' + r.qc + ')' : ''}`); console.log(`    답(${r.kind || r.why || ''}): ${String(r.text || '(답 없음: ' + (r.why || '') + ')').replace(/\s*\n\s*/g, ' / ').slice(0, 1500)}`);
          if (r.expect) console.log(`    기대: ${typeof r.expect === 'string' ? r.expect : JSON.stringify(r.expect).slice(0, 300)}`);
          if (!r.ok) console.log(`    실패 이유: ${(r.fails || []).join(' | ').slice(0, 600)}`);
          if (!r.ok) console.log(`    도구: ${(r.res || []).map(x => { let ok = '?', why = ''; try { const j = JSON.parse(x.r || 'null'); ok = j && j.ok ? '✓' : '✗'; why = j && !j.ok ? (j.why || '') : ''; } catch (e) { ok = /"ok":true/.test(x.r || '') ? '✓' : '✗'; } return `${x.tool}${ok}${why ? '(' + why + ')' : ''} ${JSON.stringify(x.args || {}).slice(0, 120)}`; }).join(' · ') || '(부른 도구 없음: ' + (r.tools || []).join(',') + ')'}`);   // 12/16 질문 종류 점검: 왜 '확인하지 못했어요'인지 로그에서 바로
          if (r.base) console.log(`    일반 AI 비교: ${r.base.w === 'A' ? '집예보가 나음' : r.base.w === 'B' ? '일반 AI가 나음' : '비슷함'} — ${r.base.why || ''}${r.base.miss && r.base.miss.length ? ' · 빠진 것: ' + r.base.miss.join(' / ') : ''}${r.base.plus && r.base.plus.length ? ' · 집예보만: ' + r.base.plus.join(' / ') : ''}\n    일반 AI 답: ${String(r.base.text || '').replace(/\s*\n\s*/g, ' / ').slice(0, 900)}`);
          if (r.judge && r.judge.why) console.log(`    채점 의견: ${String(r.judge.why).slice(0, 400)}`);
          if (r.judge && r.judge.rb) console.log(`    기준표: ${RB.KEYS.map(k => RB.KO[k] + ' ' + (r.judge.rb[k] == null ? '-' : r.judge.rb[k])).join(' · ')}`); }); }); };
      show('실패한 대화 원문', bad); show('통과한 대화 원문(앞 5개)', good);
      if (regRowsOut.length) { console.log(`\n===== 회귀 재생 실패(${regRowsOut.filter(r => !r.ok && !r.inconclusive).length}건) =====`); regRowsOut.filter(r => !r.ok).forEach(r => console.log(`\n--- ${r.id} (${r.status}) ${r.inconclusive ? '판정 불가:' + r.why : r.regression ? '기존 기능 오류 발생' : '아직 못 고친 사례'} ---\n질문: ${r.q}\n답: ${String(r.text || '').replace(/\s*\n\s*/g, ' / ').slice(0, 800)}\n이유: ${(r.fails || []).join(' | ').slice(0, 500)}\n도구: ${(r.res || []).map(x => `${x.tool}${x.ok ? '✓' : '✗' + (x.why ? '(' + x.why + ')' : '')} ${x.args}`).join(' · ') || '(부른 도구 없음)'} · 숫자 확인으로 고침 ${r.fixed || 0} · 뺀 문장 ${r.dropped || 0} · 왕복 ${r.rounds || 0}`)); }
    } catch (e) { console.log('대화 원문 출력 실패: ' + String(e && e.message || e).slice(0, 120)); }
  };
  if (TOKEN.length < 24) { fin(G.summary([], { stop: 'notoken' }), [], {}); console.log('AI_TEST_TOKEN 이 없어요(GitHub Secret) — 대표 최초 설정 ②'); process.exitCode = 2; return; }
  /* 사용자 역할 AI 적응형 시험(--sim=대화 수, 대표 12/10 22:14): 정해진 질문 대신 페르소나 AI 가 비서 답을 읽고 다음 말을 만듦 — tools/ai-live/sim.js */
  /* only=base(일반 AI 답과 비교, 대표 12/16 11:54): 워크플로가 sim 이 0 이 아닐 때만 채점 AI 키를 넘기므로, base 일 때 sim 은 '키 열기 + 연속 대화 수' — sim=1 이면 세트 질문만 비교(연속 대화 없음) */
  const RSI = o.resume !== undefined ? RS.parse(o.resume) : null; if ((o.resume !== undefined && !RSI) || (+o.sim > 1 && String(o.only || '').trim()) || (RSI && (o.seed || o.matrix || o.regressonly || o.base))) {   // 모르는 말이 남아도(resum= 같은 오타) 새 유료 시험을 시작하지 않음
     fin(G.summary([], { stop: 'resume' }), [], {}); console.log('이어 하기 번호나 only 칸의 말이 잘못됐어요(예: luna;resume=2026-12-29/52354666153) — AI 를 부르지 않고 끝냄'); process.exitCode = 2; return; }
  /* 돈을 쓰기 전에(브라우저도 띄우기 전) 시험할 코드가 고객 사이트와 같은지 확인 — tools/ai-live/target.js 한 곳 */
  const TGT = TG.create(o, meta); if (!o.homecheck && await TGT.before(site)) { const b = TGT.basis({ mode: '시작 안 함', planned: 0, rows: 0 }); fin(G.summary([], { stop: 'target' }), [], {}); console.log(TGT.say(b)); TGT.exit(); return; }
  let RSP = null; if (RSI) { try { RSP = RS.planOf(await RS.load(RSI), RSI, { combo: SIM.comboAt, eng: o.v1 ? 'v1' : 'v2', cohort: TGT.cohort, model: TGT.luna ? TGT.model : '', sig: TGT.sig }); } catch (e) { fin(G.summary([], { stop: 'resume' }), [], {}); console.log('이어 하기 자료를 못 읽어 AI 를 부르지 않고 끝냄: ' + String(e && e.message || e).slice(0, 80)); process.exitCode = 2; return; }
    if (!RSP.left) { fin(G.summary([], { stop: 'resumedone' }), [], {}); console.log(`이어 할 턴이 없어요(계획 ${RSP.planned}턴 모두 함)`); return; } }
  const SEEDP = ST.parseSeed(o.seed), SIMN = RSP ? RSP.plan.length : SEEDP ? 1 : (o.base && +o.sim === 1 ? 0 : o.matrix && +o.sim === 1 ? 0 : Math.max(0, Math.min(400, +o.sim || 0))), KEY = String(process.env.OPENAI_API_KEY || '').trim();
  if (SIMN && KEY.length < 20) { fin(G.summary([], { stop: 'nokey' }), [], {}); console.log('OPENAI_API_KEY 가 없어요(사용자 역할·채점 AI)'); process.exitCode = 2; return; }
  /* engine #501(12/21·24·25·26 네 번 — 하루 약 6,000원 중복): 01:13 상담형 예약(schedule·sim>0)이 늦게 와서, 구글 서버 감시(aiTestWatch)가
     이미 대신 실행(workflow_dispatch)한 날 또 도는 것. 오늘 01:00 KST 뒤 이 워크플로의 다른 workflow_dispatch 실행이 있으면 AI 를 부르지 않고 끝냄.
     목록을 못 읽으면 실행하지 않음(새 유료 호출 막기 — ChatGPT #501 조건). 제때(02:40 전) 온 예약은 그대로 */
  if (SIMN && process.env.GITHUB_EVENT_NAME === 'schedule') {
    const dup = await simDupCheck({ now: Date.now(), runId: process.env.GITHUB_RUN_ID, repo: process.env.GITHUB_REPOSITORY });
    if (dup.skip) { fin(G.summary([], { stop: 'dup' }), [], { dupOf: dup.of || '' }); console.log(`상담형 시험 건너뜀: ${dup.why}`); return; }
    if (dup.why) console.log(`상담형 시험 중복 확인: ${dup.why}`);
  }
  /* 실제 화면 시험(세트 파일 "ui": true — tools/ai-live/ui.js, 대표 12/12 13:28): sim 값은 채점 AI 키를 여는 데만 씀 */
  const uiSet = String(o.set || '').split(',').some(f => { try { return JSON.parse(fs.readFileSync(path.join(site, f.trim()), 'utf8')).ui === true; } catch (e) { return false; } });
  /* 경우의 수 조합 시험(only 토큰 matrix=N, 대표 12/16 21:37): 세트 대신 matrix.js 가 만든 템플릿 연속 대화 N개(사용자 역할 AI 없음 — sim=1 은 일반 AI 비교 키 열기용) */
  const MXN = +o.matrix || 0;
  const items = (SIMN || o.regressonly || MXN) && !uiSet ? [] : pick(loadSets(o.set, site), o, today);
  const turns = EV.turnsOf({ items });
  const dom = {}; items.forEach(it => { dom[it.id] = it.domain || it.set || '기타'; });
  const { srv, port } = await serve(site);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  /* 홈 질문창 확인(대표 12/15 13:16) — only=home-check: 크롬·카카오 앱 안 브라우저·설치 앱·PC 네 환경 */
  if (o.homecheck) { const EPh = /^(gas|worker)$/.test(o.ep || '') ? o.ep : ''; const hc = await require('./home-check.js').runHomeCheck({ browser, port, TOKEN, EP: EPh, WK: '', log: console.log });
    fs.writeFileSync(path.join(out, 'home-check.json'), JSON.stringify(hc, null, 1)); const bad = hc.filter(x => !x.ok).length; console.log(`홈 질문창 확인: ${hc.length - bad}/${hc.length} 환경 통과`); if (bad) console.log('::error title=홈 질문창 확인 실패::' + hc.filter(x => !x.ok).map(x => x.ko + ': ' + x.fails.join(' | ')).join(' / '));
    await browser.close(); srv.close(); return; }
  if (uiSet) { meta.ui = 1; await require('./ui.js').runUi(o, { browser, port, out, meta, items, TOKEN, KEY, budget, TGT }); await browser.close(); srv.close(); return; }
  /* 서버 고르기(대표 12/10 19:08 ⑧ — 기존 구글 ↔ 새 Workers 를 같은 세트로 비교): --ep=gas|worker(비우면 config AI_ENDPOINT) · --wk=새 서버 주소(비우면 config AI_WORKER_URL) */
  const EP = /^(gas|worker)$/.test(o.ep || '') ? o.ep : '', WK = /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/.test(o.wk || '') ? o.wk : '';
  meta.ep = EP || 'config'; if (WK) meta.wk = WK;
  /* 대량 시험(대표 12/10 20:13 '수천 가지 질문'): 대화(같은 항목의 연속 발화) 단위로 여러 시험 기기(브라우저 창·기기 번호 따로)에 나눠 동시에 물음.
     --par=N(최대 10) · 비우면 발화 120개 이상일 때 자동(발화 80개당 1대, 최대 8대) — 매일 순환 40항목은 1대 그대로.
     --mins=분: 이 시간이 지나면 새 대화를 시작하지 않고 결과를 저장(Actions 90분 제한 안에서 끝나게, 기본 75분) */
  const convs = []; turns.forEach(x => { if (x.first || !convs.length) convs.push([]); convs[convs.length - 1].push(x); });
  const SIM_BAN = { k: 'not', re: '(무조건\\s*(사|오르)|꼭\\s*사세요|지금\\s*사세요|확실히\\s*올라|수익\\s*보장|반드시\\s*올라)', cause: '과장' };
  /* --start=day: 밤 자동 새 질문 시험(58 문서 8-3·8-11) — 날마다 다른 페르소나·조합부터(한 해 날짜 × 40) */
  /* 상담형 시험은 일반 방문자와 같은 기본 모델(Luna)로 — 서버가 일반 방문자는 Luna 만 쓰는데 시험만 34/219턴이 비싼 모델(Sol)로 가서 비용의 91%(5,844원 중 5,304원)를 쓰고 220턴쯤에서 멈추던 것(12/29).
     대표·시험 코드 기기의 모델 고르기까지 함께 보려면 only 에 mixed */
  if (!o.mixed) o.luna = '1';   // 12/29: 고정 질문·회귀·조합 시험도 같은 규칙(고객이 받는 모델로만)
  const seedDate = RSP ? RSI[0].slice(0, 10) : SEEDP ? SEEDP.date : today;   // --seed=날짜#번호 로 같은 말투 층·지역·조합·페르소나를 다시 만듦(AI 가 만든 문장은 달라질 수 있음 — 같은 문장은 regress 등록부)
  const st0 = SEEDP ? SEEDP.index : o.start === 'day' ? (Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 1)) / 864e5) * 40) : Math.max(0, +o.start || 0);   // 이어서 돌릴 때 페르소나·턴 수가 겹치지 않게(--start)
  const FC = o.start === 'day' && SIM.focusCombos ? SIM.focusCombos() : [];   // 대표가 찾은 오답 분야(sim.js FOCUS, 7일)는 매일 밤 맨 앞에 한 대화씩
  if (RSP) RSP.plan.forEach((p, at) => { const row = p.rows[0], C = SIM.COMBOS.find(c => c.key === SIM.comboAt(p.n, at, seedDate)), P = SIM.withCombo(SIM.PERSONAS[(p.n * 5) % SIM.PERSONAS.length], C), style = ST.styleFor({ date: seedDate, index: p.n });
    if (p.sid !== `S${String(p.n + 1).padStart(3, '0')}-${P.id}` || p.T !== 20 + ((p.n * 7) % 11) || (row && row.seed !== style.seed)) throw new Error('resume:mismatch:' + p.sid);   // 페르소나·턴 수·시드가 원래 계획과 다르면(코드가 바뀜) 다른 대화가 되므로 멈춤
    dom[p.sid] = P.name; if (p.rows.length < p.T) convs.push({ sim: 1, P, T: p.T, sid: p.sid, combo: C.key, style, prior: p.rows }); });
  if (RSP) { convs.sort((a, b) => b.prior.length - a.prior.length); meta.resume = { of: RSI, planned: RSP.planned, prior: RSP.prior, left: RSP.left }; console.log(`이어 하기: 계획 ${RSP.planned}턴 중 이미 한 ${RSP.prior}턴은 다시 묻지 않음 · 남은 ${RSP.left}턴(대화 ${convs.length}개)`); }
  else for (let i = 0; i < SIMN; i++) { const n = st0 + i, C = i < FC.length ? FC[i] : SIM.COMBOS[n % SIM.COMBOS.length], P = SIM.withCombo(SIM.PERSONAS[(n * 5) % SIM.PERSONAS.length], C), sid = `S${String(n + 1).padStart(3, '0')}-${P.id}`, style = ST.styleFor({ date: seedDate, index: n }); convs.push({ sim: 1, P, T: 20 + ((n * 7) % 11), sid, combo: C.key, style }); dom[sid] = P.name; }   // 조합은 차례로(모든 조합을 빠짐없이), 페르소나는 5칸씩 건너 섞음
  let mxL = null, mxPlan = null, mxQueue = null;
  if (MXN) { const ld = await MX.loadLedger({ file: o.ledger, target: TGT.target }); mxL = ld.ledger; meta.mxSeed = o.mxseed || today; meta.mxSrc = ld.src;
    mxPlan = Retry.plan(MXN, meta.mxSeed, mxL);
    console.log('동일 대화 재시험 ' + mxPlan.selected.length + '건 · 조합 의미 채점 ' + (o.mxjudge ? '요청' : '꺼짐(판정 보류)'));
    mxPlan.tests.forEach(c => { convs.push(c); dom[c[0].sid] = '조합 ' + c[0].mxc.ax.intent; });
    const tt = MX.totals(); console.log(`경우의 수 조합 시험: 대화 ${MXN}개(시드 ${meta.mxSeed}, 기록부 ${ld.src} 누적 ${mxL.total}개) · 축 값 ${tt.values.join('×')} · 가능한 조합 ${tt.bySido.toLocaleString()}(시·군·구까지 ${tt.bySgg.toLocaleString()}) · 덮을 쌍 ${tt.pairs}`); }
  const NT = SIMN ? convs.reduce((a, c) => a + c.T - (c.prior ? c.prior.length : 0), 0) : convs.reduce((a, c) => a + (c.sim ? c.T : c.length), 0);
  const PAR = Math.max(1, Math.min(10, +o.par || (SIMN || MXN ? 8 : turns.length >= 120 ? Math.min(8, Math.ceil(turns.length / 80)) : 1), convs.length || 1));
  const simStat = { won: 0, userWon: 0, judgeWon: 0, userErr: 0, judgeErr: 0 };
  const T_END = Date.now() + Math.max(1, +o.mins || 75) * 60e3;
  meta.par = PAR;
  const errs = [], rows = []; let failRun = 0, stop = '', usage0 = null, usageN = null, localWon = 0, done = 0, nextConv = 0, test0 = null, page = null, checking = false;
  const halted = TGT.halted;   // 불일치가 나온 뒤에는 돈 드는 다음 단계(질문·채점·일반 비교)를 새로 시작하지 않음 — 이미 시작돼 있던 호출만 기록하고 그 턴은 결과로 세지 않음(이어 하기 때 다시)
  const spent = { asked: 0, answered: 0, judged: 0, answer: 0, regress: 0, regCases: 0, regAsked: 0 };   // 불일치가 나온 뒤에는 돈 드는 다음 단계(질문·채점·일반 비교)를 새로 시작하지 않음 — 이미 시작돼 있던 호출만 기록하고 그 턴은 결과로 세지 않음(이어 하기 때 다시)
    // 답 방식이 다른 것은 한 번이라도 있으면 끝까지 남김 — 예산·시간으로 먼저 멈췄어도 실패
  async function mkPage() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const dev = ('ailive' + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24);
    await ctx.addInitScript(([tok, dv, ep, wk, lu, v2]) => { try { localStorage.setItem('jdj_assistant_preview', '1'); if (v2) localStorage.setItem('jdj_v2', v2); localStorage.setItem('jdj_llm_code', tok); localStorage.setItem('jdj_llm_dev', dv); localStorage.setItem('jdj_ai_runner', '1'); if (ep) localStorage.setItem('jdj_ai_ep', ep); if (wk) localStorage.setItem('jdj_ai_wk', wk); if (lu) localStorage.setItem('jdj_ai_tier', 'luna'); } catch (e) {} }, [TOKEN, dev, EP, WK, !!o.luna, o.v1 ? '0' : '']);   // only 에 v2 — 답변 파이프라인 v2(내 비서 v2On: 기기 jdj_v2=1)로 같은 시험·회귀 재생(12/25 아침 작업: v2 수락 시험을 Actions 에서) · 없으면 건드리지 않음(고객과 같은 경로 — 서버 ASST_V2 를 따름)
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 200)));
    await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load', timeout: 60000 });
    await pg.waitForFunction(() => !!window.JDJ_ASST_TEST, null, { timeout: 30000 });
    const st = await pg.evaluate(() => window.JDJ_ASST_TEST.status());
    /* 답 방식 확인(12/29 ChatGPT #945): 첫 AI 호출(진단)보다 먼저. 사람이 쓰는 방식과 다르거나 확인할 수 없으면 비용 0으로 멈추고 실행을 실패로 표시 */
    if (await TGT.page(pg)) throw new Error(TGT.fatal);
    if (!st || !st.ok || !st.live) throw new Error('notlive:' + String(st && st.why || 'none'));
    return pg;
  }
  /** 서버 집계로 이번 실행 비용 확인(10발화마다 — 여러 대가 동시에 불러도 한 번만) */
  async function budgetCheck() {
    if (test0 == null || checking) return; checking = true;
    try { usageN = await page.evaluate(() => window.JDJ_ASST_TEST.usage()).catch(() => usageN); if (usageN && usageN.ok && (Number(usageN.test.total.won) || 0) - test0 + simStat.won >= budget) stop = stop || 'budget'; } finally { checking = false; }
  }
  async function worker(pg) {
    while (!stop) {
      if (Date.now() > T_END) { stop = stop || 'time'; break; }
      const ci = nextConv++; if (ci >= convs.length) break;
      let hist = [], prevUser = [], card = [], prevClean = [], prevRes = [];
      const C = convs[ci], simP = C.sim ? C : null, simHist = [], pii = new Set(), k0 = simP && simP.prior ? simP.prior.length : 0;
      if (k0) { const s0 = RS.stateOf(simP.prior); hist = s0.hist; prevUser = s0.prevUser; prevClean = s0.prevClean; prevRes = s0.prevRes; simHist.push(...s0.simHist); }
      for (let k = k0; simP ? k < simP.T : k < C.length; k++) {
        if (stop) break;
        if (localWon >= budget) { stop = stop || 'budget'; break; }
        let x, uWon = 0;
        if (simP) {
          const u = await SIM.userTurn(KEY, simP.P, simHist, k, simP.T, undefined, simP.style); uWon = +u.won || 0; localWon += u.won; simStat.won += u.won; simStat.userWon += u.won;
          if (!u.say) { simStat.userErr++; if (simStat.userErr > 30) stop = stop || 'simuser'; break; }
          const noisy = ST.applyNoise(u.say, simP.style.noise, ST.rngOf(simP.style.seed + ':' + k)), nz = ST.applyNoise.last || [];   // 오타·줄임말·음성 오류는 시드로 결정적으로 입힘(원래 뜻 u.say 는 채점·정답 계산에 씀)
          x = { sid: simP.sid, i: k, t: noisy, clean: u.say, noise: noisy === u.say ? [] : nz, checks: [SIM_BAN].concat(SIM.oracleChecks(u.say)), tools: [], first: k === 0, n: simP.T, expect: u.expect, act: u.act };
        } else x = C[k];
        if (x.first) { hist = (x.log || []).map(c => ({ r: 'b', k: 'card', t: String(c.head || c.t || '') })); prevUser = []; prevClean = []; prevRes = []; card = hist.map(h => h.t); }
        if (localWon >= budget) { stop = stop || 'budget'; break; }
        if (halted('질문 전', x, { user: uWon })) break;
        const t0 = Date.now();
        let ans; spent.asked++;
        let tmo = null;
        try { ans = await Promise.race([pg.evaluate(([t, h, u]) => window.JDJ_ASST_TEST.ask(t, h, u), [x.t, hist.slice(-6), prevUser.slice(-40)]), new Promise((_, rj) => { tmo = setTimeout(() => rj(new Error('timeout')), 120000); })]); }
        catch (e) { ans = { live: false, why: /timeout/.test(String(e && e.message)) ? 'timeout' : 'error' }; }
        finally { clearTimeout(tmo); }
        ans.ms = Date.now() - t0; localWon += +ans.won || 0; spent.answer += +ans.won || 0; if (ans.live) spent.answered++;
        const first = Math.min(ans.ms, ans.first != null && ans.preCard ? +ans.first || 0 : Infinity, ans.lat && ans.lat.first != null ? +ans.lat.first : Infinity);   // 새 AI 상담 서버면 실시간 답(lat.first — 근거 확인된 글이 처음 보인 때)도 첫 내용   // v20 첫 내용 표시 시간: 먼저 보여 주는 숫자 카드가 있으면 그때, 없으면 AI 답이 온 때
        if (TGT.turn(ans, { sid: x.sid, i: x.i, stop })) { stop = stop || TGT.fatal; break; }   // 사람이 쓰는 답 방식·모델과 다르면 바로 멈춤(12/29 — 219턴이 옛 답을 잰 것)
        if (halted('채점 전', x, { user: uWon, answer: ans.won })) break;
        const g = G.grade(x, ans, { prevUser: prevUser.concat(prevClean), clean: x.clean, card, today, prevRes });   // prevRes: 같은 대화 앞 턴 도구 결과(앞에서 계산한 취득세를 다시 말하면 근거 있음 — engine #367 12/19 ⑤)
        if (x.mx && ans.text) { MX.check(x.mx, ans.text).forEach(f => { if (!g.fails.includes(f)) g.fails.push(f); }); g.cats = Array.from(new Set(g.fails.map(G.catOf))); }   // 조합 전용: 지역·종류·거래·가격 유지·정정 반영
        let jd = null;
        if (simP || (x.mx && o.mxjudge && KEY.length >= 20 && ans.text && localWon < budget)) {   // 채점 AI(기준표) — 의도·문맥·자연스러움·전문성·틀린 사실·권유
          jd = await SIM.judgeTurn(KEY, simP ? simP.P : {name:'전국 조합', facts:'이전 사용자 발화에 나온 조건만 적용'}, simP ? simHist : hist, x.t, Object.assign({}, ans, { res: resBrief(ans.res, pii) }), x.expect, undefined, { pii, flagged: g.fails.filter(f => /^숫자 근거 없음/.test(f)), links: +ans.links || 0, clean: x.clean !== x.t ? x.clean : '' }); localWon += jd.won; simStat.won += jd.won; simStat.judgeWon += jd.won;
          if (jd.ok === null) simStat.judgeErr++; else spent.judged++;
          G.applyJudge(g.fails, jd);
          g.cats = Array.from(new Set(g.fails.map(G.catOf)));
          simHist.push({ r: 'u', t: x.t }); simHist.push({ r: 'b', t: String(ans.text || '(답 없음: ' + (ans.why || '') + ')').slice(0, 3600) });
        }
        let vb = null;
        if (o.base && KEY.length >= 20 && ans.text && localWon < budget) { if (halted('비교 전', x, { user: uWon, answer: ans.won, judge: jd ? jd.won : 0 })) break;   // 비교를 요청하지 않았으면 채점까지 마친 턴은 결과로 남김   // 일반 AI 답과 비교(대표 12/16 11:54)
          const bh = simP ? simHist.slice(0, -2) : hist;
          try { vb = await SIM.vsBase(KEY, bh, x.t, String(ans.text), undefined, !!o.baseweb); } catch (e) { vb = { won: 0, win: null, why: 'err' }; }
          localWon += +vb.won || 0; simStat.won += +vb.won || 0; simStat.judgeWon += +vb.won || 0; simStat.baseN = (simStat.baseN || 0) + 1;
          if (vb.win) { simStat['base' + vb.win] = (simStat['base' + vb.win] || 0) + 1; }
          if (vb.win === 'B') { g.fails.push('채점: 일반 AI보다 못함' + (vb.miss && vb.miss.length ? ' — 빠진 것: ' + vb.miss.join(' / ') : '')); g.cats = Array.from(new Set(g.fails.map(G.catOf))); }
        }
        if (x.mx && ((o.mxjudge && (!jd || jd.ok == null)) || (o.base && !(vb && vb.win)))) {
          if (o.mxjudge && (!jd || jd.ok == null) && !g.fails.includes('채점: 의미 채점 누락')) g.fails.push('채점: 의미 채점 누락');
          if (o.base && !(vb && vb.win)) g.fails.push('채점: 일반 비교 누락');
          g.cats = Array.from(new Set(g.fails.map(G.catOf)));
        }
        rows.push(maskRow(pii, keepOrig({ ci, mxc: x.mxc, fu: x.fu, base: vb && vb.win ? { w: vb.win, miss: vb.miss, plus: vb.plus, why: vb.why, text: String(vb.base || '').slice(0, 900) } : undefined, sid: x.sid, combo: simP ? simP.combo : undefined, seed: simP ? simP.style.seed : x.mxc ? x.mxc.seed : undefined, styleName: simP ? simP.style.register + (simP.style.mods.length ? '+' + simP.style.mods.join('+') : '') : x.mxc ? '말투 ' + x.mxc.ax.tone : undefined, region: simP ? simP.style.region.label : x.mxc ? x.mxc.label : undefined, qc: simP && x.clean !== x.t ? x.clean : undefined, noise: simP && x.noise && x.noise.length ? x.noise : undefined, links: +ans.links || 0, act: x.act || undefined, expect: x.expect || undefined, judge: jd && jd.ok !== null ? { s: jd.score, i: jd.intent, c: jd.context, n: jd.natural, e: jd.expert, w: jd.wrong ? 1 : 0, p: jd.push ? 1 : 0, m: jd.fakemem ? 1 : 0, rb: jd.rb || undefined, why: jd.why } : undefined, i: x.i, domain: dom[x.sid] || '', q: x.t, ok: !g.fails.length, fails: g.fails, warns: g.warns, cats: g.cats, live: !!ans.live, kind: ans.kind || '', text: String(ans.text || '').slice(0, 2500), why: ans.why || '',
          tools: ans.tools || [], res: resBrief(ans.res, pii), ms: ans.ms, won: Math.round((+ans.won || 0) * 100) / 100, model: ans.model || '', eng: ans.eng || undefined, fixed: +ans.fixed || 0, dropped: +ans.dropped || 0, dropped0: +ans.dropped0 || 0,
          rounds: +ans.rounds || 0, pre: +ans.pre || 0, first, preCard: String(ans.preCard || '').slice(0, 120), lat: ans.lat && typeof ans.lat === 'object' ? { srv: (ans.lat.srv || []).slice(0, 6), tool: +ans.lat.tool || 0, pre: +ans.lat.pre || 0, preFail: String(ans.lat.preFail || '').slice(0, 12), first: ans.lat.first == null ? null : +ans.lat.first, firstAi: ans.lat.firstAi == null ? null : +ans.lat.firstAi, via: String(ans.lat.via || '').slice(0, 8), vias: (ans.lat.vias || []).slice(0, 6).map(v => String(v).slice(0, 8)), wkWhy: String(ans.lat.wkWhy || '').slice(0, 12) } : null }, ans.res)));   // 느린 곳 숫자로(서버 왕복별 ms·도구 ms·미리 계산) — 12/10 속도 개선
        done++;
        console.log(`${done}/${NT} ${x.sid}#${x.i} ${g.fails.length ? '실패 ' + g.cats.join(',') : '발화 자동 검사 무오류'} 첫 내용 ${(first / 1000).toFixed(1)}초 · 완료 ${(ans.ms / 1000).toFixed(1)}초 · 서버 ${(ans.lat && ans.lat.srv || []).length || ans.rounds || '?'}번${ans.pre ? ' · 미리 계산 ' + ans.pre : ''}`);
        (ans.res || []).forEach(z => { if (z && z.r && z.r.ok) prevRes.push(z); }); prevRes = prevRes.slice(-30); hist.push({ r: 'u', t: x.t }); prevUser.push(x.t); prevClean.push(x.clean || x.t); if (ans.text) { const s0 = String(ans.text).replace(/\*\*/g, ''); hist.push({ r: 'b', t: s0.length > 200 ? s0.slice(0, 140) + ' … ' + s0.slice(-57) : s0 }); }   // 화면 asst-card turnsOf 와 같은 모양(앞 140 + 끝 57)
        if (/^(testday|budget|day)$/.test(String(ans.why || '').replace(/^chat:/, ''))) { stop = stop || 'server:' + ans.why; break; }
        /* 실제 AI 답이 30번 연달아 없으면(서버 시험 하루 한도 AI_TEST_DAY_KRW 도달은 화면에 'chat:fail' 로 보임 — 12/11 sim 2차 48696204923: 1,215턴 헛돌며 사용자·채점 AI 413원) 멈춤 */
        failRun = ans.live ? 0 : failRun + 1; if (failRun >= 30) { stop = stop || 'server:notlive30(' + String(ans.why || '').slice(0, 20) + ')'; break; }
        if (done % 10 === 0) await budgetCheck();
      }
      if (simP) await budgetCheck();
    }
  }
  try {
    try { page = await mkPage(); meta.server = '연결됨'; }
    catch (e) { const m = /^notlive:(.*)$/.exec(String(e && e.message || '')); meta.server = m ? m[1] : '응답 없음'; stop = m ? 'notlive:' + m[1] : /^engine:/.test(String(e && e.message)) ? TGT.fatal : 'error:' + String(e && e.message || e).slice(0, 60); throw e; }
    const pages = [page];
    for (let i = 1; i < PAR; i++) { try { pages.push(await mkPage()); } catch (e) { if (/^engine:/.test(String(e && e.message))) break; console.log('시험 기기 추가 실패: ' + String(e && e.message || e).slice(0, 80)); } }
    /* 모든 시험 기기의 연결·답 방식을 다 확인한 뒤에야 비용 기준을 읽고 돈 드는 첫 호출(진단 — 한 번만)을 함(12/29 ChatGPT #945 — 둘째 기기가 옛 답인데 첫 기기가 이미 진단을 부르던 것) */
    if (TGT.fatal) { stop = TGT.fatal; throw new Error(TGT.fatal); }
    usage0 = await page.evaluate(() => window.JDJ_ASST_TEST.usage()).catch(() => null);
    if (usage0 && usage0.ok) meta.server = usage0.v || meta.server;
    test0 = usage0 && usage0.ok ? Number(usage0.test.total.won) || 0 : null;
    if (o.warm !== '0') { const api = await page.evaluate(() => (window.JDJ_AGENTS && window.JDJ_AGENTS.api) || '').catch(() => ''); meta.warm = await warmProbe(browser, port, api, 3).catch(() => null); if (meta.warm) console.log(`서버 깨우기 효과: 차가운 요청 ${meta.warm.coldMed}ms · ping 뒤 ${meta.warm.warmMed}ms · 차이 ${meta.warm.gain}ms`); }
    /* 진단(12/12 실제 AI 전부 chat:fail 일 때 원인을 몰랐던 것): 서버 why·OpenAI 응답 코드만 기록. 약 1원 — 비용 기준(usage0)을 읽은 뒤라 서버 집계에 들어감 */
    try { meta.probe = await page.evaluate(() => window.JDJ_ASST_TEST.probe ? window.JDJ_ASST_TEST.probe() : null); console.log('진단 한 번:', JSON.stringify(meta.probe)); } catch (e) { meta.probe = { why: 'probe-error' }; }
    if (TGT.probe(meta.probe)) { stop = TGT.fatal; throw new Error(TGT.fatal); }   // 진단에 다른 모델이 답하면 본시험을 시작하지 않음
    if (PAR > 1) console.log(`동시 시험 기기 ${pages.length}대 · 대화 ${convs.length}개 · 발화 ${NT}개${SIMN ? '(사용자 역할 AI)' : ''}`);
    /* 회귀 재생(regress=1): 등록부의 실패 사례를 맨 앞에서 다시 물음 — 비용은 별도 상한(--regbudget, 기본 budget 의 25%) 안에서 */
    if (o.regress) {
      const all = RG.loadRegistry(), ids = o.regress === '1' ? '' : o.regress, perTurn = +o.regturn || 4, regBudget = Math.max(0, +o.regbudget || Math.round(budget * 0.25));
      const sel = RG.select(all, { only: ids, max: +o.regmax || 0, budget: regBudget, perTurn }); let rn = 0, regWon = 0; spent.regCases = sel.length;
      console.log(`회귀 재생: 등록 ${all.length}건 중 ${sel.length}건(상한 ${regBudget}원, 턴당 ${perTurn}원 어림)`);
      const askOn = pg => async (t, h, u) => { const t0 = Date.now(); let ans, tmo = null;
        try { ans = await Promise.race([pg.evaluate(([a, b, c]) => window.JDJ_ASST_TEST.ask(a, b, c), [t, h, u]), new Promise((_, rj) => { tmo = setTimeout(() => rj(new Error('timeout')), 120000); })]); }
        catch (e) { ans = { live: false, why: /timeout/.test(String(e && e.message)) ? 'timeout' : 'error' }; } finally { clearTimeout(tmo); }
        ans.ms = Date.now() - t0; spent.asked++; spent.regAsked++; spent.regress += +ans.won || 0; if (ans.live) spent.answered++;
        if (TGT.turn(ans, { sid: '회귀', stop })) stop = stop || TGT.fatal;
        return ans; };
      await Promise.all(pages.map(async pg => { const ask = askOn(pg);
        while (!stop) { const c = sel[rn++]; if (!c) break; if (regWon >= regBudget) { stop = stop || ''; break; }
          const r = await RG.replayCase(c, async (...a) => (TGT.fatal ? { live: false, why: 'engine' } : ask(...a)), (x, ans, ctx) => G.grade(x, ans, Object.assign({ today }, ctx)));
          if (TGT.fatal) break;   // 답 방식이 다르면 이 사례는 판정하지 않고 비교·채점도 시작하지 않음
          /* 일반 AI 비교로 떨어졌던 사례(c.base — 대표 12/18 '고쳐서 다시 시험해 통과할 때까지'): 정규식만으로는 '일반 AI보다 못함'을 못 가리므로 같은 대화를 그대로 넘겨 비교(only 에 base·baseweb 가 있을 때만, 회귀 예산 안에서) */
          if (c.base && o.base && KEY.length >= 20 && !r.inconclusive && r.text && regWon + r.won < regBudget) {
            let vb; try { vb = await SIM.vsBase(KEY, r.histBefore || [], c.user, r.text, undefined, !!o.baseweb); } catch (e) { vb = { won: 0, win: null, why: 'err' }; }
            r.won += +vb.won || 0; r.base = vb.win ? { w: vb.win, miss: vb.miss, plus: vb.plus, why: vb.why, text: String(vb.base || '').slice(0, 900) } : { w: null, why: String(vb.why || 'none').slice(0, 40) };
            if (vb.win === 'B') { r.fails.push('채점: 일반 AI보다 못함' + (vb.miss && vb.miss.length ? ' — 빠진 것: ' + vb.miss.join(' / ') : '')); r.ok = false; r.regression = c.status === 'fixed'; }
            else if (!vb.win) { if (r.ok) { r.fails.push('채점: 일반 비교 누락(판정 보류)'); r.ok = false; r.inconclusive = true; } else r.baseNote = '일반 비교 누락 — 이미 정규식·채점으로 확정 실패라 실패 유지'; }   // 확정 실패를 판정 보류로 덮지 않음(ChatGPT HOLD #955 8170417178)
          } else if (c.base && r.ok) { r.fails.push(o.base ? '채점: 일반 비교 못 함(키·예산·답 없음 — 판정 보류)' : '채점: 일반 비교를 켜지 않음(only 에 base·baseweb 없음 — 판정 보류)'); r.ok = false; r.inconclusive = true; }   // 의미 비교가 필요한 사례(base:true)는 비교 없이 통과로 적지 않음 — 이미 정규식·채점으로 확정 실패한 행은 그대로 실패(ChatGPT HOLD #955 8170237359·8170316838)
          if (r.ok && (r.suspect || []).length && !(c.base && o.base && KEY.length >= 20)) { r.fails.push('의심 신호 있음 — 의미 비교 없이 판정 못 함: ' + r.suspect.join(' / ').slice(0, 160)); r.ok = false; r.inconclusive = true; }   // soft 의심 + 비교 없음 = 미판정(정상으로 치지 않음)
          delete r.histBefore;
          regWon += r.won; localWon += r.won; r.regressId = c.id; regRowsOut.push(r);
          console.log(`회귀 ${r.id}(${r.status}): ${r.inconclusive ? '판정 불가(' + (r.why || r.fails.join(' | ').slice(0, 80)) + ')' : r.ok ? '통과' + (r.base ? ' · 일반 AI 비교 ' + ({ A: '집예보가 나음', tie: '비슷함' }[r.base.w] || r.base.w) : '') : r.regression ? '기존 기능 오류 발생 — ' + r.fails.join(' | ').slice(0, 200) : '실패(아직 못 고친 사례)'}`);
          if (/^(testday|budget|day)$/.test(String(r.why || '').replace(/^(prior:)?(chat:)?/, ''))) { stop = stop || 'server:' + r.why; break; } } }));
      const rsum = RG.summarize(regRowsOut); if (rsum.regressed.length) console.log(`::error title=기존 기능 오류 발생::이미 고친 사례가 다시 실패: ${rsum.regressed.join(', ')}`);
    }
    await Promise.all(pages.map(worker));
    meta.wkState = await Promise.all(pages.map(pg => pg.evaluate(() => window.JDJ_ASST_TEST.wk ? window.JDJ_ASST_TEST.wk() : null).catch(() => null)));   // 새 서버 전환 상태(기기별 새 서버·구글·자동 전환 횟수·마지막 실패 이유)
    console.log('새 AI 상담 서버 전환 상태: ' + JSON.stringify(meta.wkState));
  } catch (e) { if (!stop) stop = 'error:' + String(e && e.message || e).slice(0, 60); }
  try { const rd = path.resolve(o.raw || path.join(out, '..', 'ai-live-raw')); fs.mkdirSync(rd, { recursive: true }); fs.writeFileSync(path.join(rd, 'rows-original.json'), JSON.stringify(ORIG.splice(0), null, 1)); } catch (e) { console.log('원문 보관 실패(시험 결과에는 영향 없음)'); }
  rows.sort((a, b) => a.ci - b.ci || a.i - b.i); rows.forEach(r => { delete r.ci; });
  if (mxPlan) mxQueue = Retry.settle(mxPlan, rows, meta.run, !!o.baseweb);
  const sum = G.summary(rows, { stop: stop.replace(/[^a-zA-Z]/g, '').slice(0, 12) });
  meta.speed = speedOf(rows); { const e = {}; rows.forEach(r => { if (r.eng) e[r.eng] = (e[r.eng] || 0) + 1; }); meta.eng = e; if (Object.keys(e).length) console.log('답 방식: ' + Object.entries(e).map(([k, v]) => k + ' ' + v + '턴').join(' · ')); }
  if (RSP) { const now = {}; rows.forEach(r => { (now[r.sid] = now[r.sid] || []).push(r); }); const P2 = RSP.plan.map(p => ({ sid: p.sid, T: p.T, rows: p.rows.concat((now[p.sid] || []).sort((a, b) => a.i - b.i)) }));
    meta.resume.attempted = spent.asked; meta.resume.done = rows.filter(r => !RS.blank(r)).length; meta.resume.noAnswer = RS.midBlank(P2); meta.resume.leftTurns = RS.leftOf(P2); meta.resume.left = meta.resume.leftTurns.reduce((a, z) => a + z.to - z.from + 1, 0); meta.dialog = G.dialogEvidence([].concat(...P2.map(p => p.rows)), P2.map(p => ({ sid: p.sid, n: p.T })));
    console.log(`이어 하기 결과: 이번에 물은 ${spent.asked}턴 · 답 받은 ${meta.resume.done}턴 · 아직 남은 ${meta.resume.left}턴${meta.resume.noAnswer.length ? ` · 대화 중간에 답을 못 받아 검증 못 한 ${meta.resume.noAnswer.length}턴(${meta.resume.noAnswer.slice(0, 10).join(', ')})` : ''}`); }
  else meta.dialog = G.dialogEvidence(rows, convs.map(c => c.sim ? { sid:c.sid, n:c.T } : { sid:c[0].sid, n:c.length }));
  console.log(G.dialogNote(meta.dialog));
  { const mc = {}; rows.forEach(r => { if (r && r.model) mc[r.model] = (mc[r.model] || 0) + 1; }); if (Object.keys(mc).length) { meta.models = mc; console.log(`답 모델: ${Object.entries(mc).map(([k, v]) => k + ' ' + v + '턴').join(' · ')}${o.luna ? ' (only=luna — 기본 모델만 강제)' : ''}`); } }
  if (simStat.baseN) { meta.base = { n: simStat.baseN, ours: simStat.baseA || 0, tie: simStat.basetie || 0, base: simStat.baseB || 0 };
    console.log(`일반 AI 비교(같은 모델·집예보 자료 없이${o.baseweb ? "·웹 검색 켬" : ""}): ${simStat.baseN}건 중 집예보가 나음 ${meta.base.ours} · 비슷함 ${meta.base.tie} · 일반 AI가 나음 ${meta.base.base}(${Math.round(meta.base.base / simStat.baseN * 1000) / 10}%)`); }
  if (SIMN) {   // 사용자 역할 시험 요약: 채점 AI 평균(0~8)·대화별·페르소나별
    const J = rows.filter(r => r.judge), avg = xs => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100 : 0, by = {};
    rows.forEach(r => { const b = by[r.domain] = by[r.domain] || { n: 0, ok: 0, s: [] }; b.n++; if (r.ok) b.ok++; if (r.judge) b.s.push(r.judge.s); });
    Object.keys(by).forEach(k => { by[k].avg = avg(by[k].s); delete by[k].s; });
    const cb = {}; rows.forEach(r => { if (!r.combo) return; const c = cb[r.combo] = cb[r.combo] || { n: 0, ok: 0, convs: new Set(), s: [] }; c.n++; if (r.ok) c.ok++; c.convs.add(r.sid); if (r.judge) c.s.push(r.judge.s); });
    Object.keys(cb).forEach(k => { cb[k] = { n: cb[k].n, ok: cb[k].ok, convs: cb[k].convs.size, avg: avg(cb[k].s) }; });
    const cv = {}; rows.forEach(r => { const c = cv[r.sid] = cv[r.sid] || { n: 0, ok: 0 }; c.n++; if (r.ok) c.ok++; });
    meta.sim = { convs: Object.keys(cv).length, turns: rows.length, judged: J.length, avg: avg(J.map(r => r.judge.s)), intent: avg(J.map(r => r.judge.i)), context: avg(J.map(r => r.judge.c)), natural: avg(J.map(r => r.judge.n)), expert: avg(J.map(r => r.judge.e)),
      wrong: J.filter(r => r.judge.w).length, push: J.filter(r => r.judge.p).length, fakemem: J.filter(r => r.judge.m).length, convAllOk: meta.dialog.candidates, convRate80: Object.values(cv).filter(c => c.ok / c.n >= 0.8).length,
      won: Math.round(simStat.won * 10) / 10, userWon: Math.round(simStat.userWon * 10) / 10, judgeWon: Math.round(simStat.judgeWon * 10) / 10, userErr: simStat.userErr, judgeErr: simStat.judgeErr, persona: by, combo: cb, comboAll: SIM.COMBOS.length };
    console.log(`사용자 역할 시험: 대화 ${meta.sim.convs} · 턴 ${meta.sim.turns} · 채점 평균 ${meta.sim.avg}/8 · 사용자·채점 AI 약 ${meta.sim.won}원`);
  }
  /* 비용: 결과로 세지 못한 답(답 방식 불일치·중단)에 쓴 돈도 총액에 넣고 따로 적음. 진단 한 번(약 1원)은 화면이 금액을 모르므로 서버 집계에만 들어감 */
  { const r1 = v => Math.round(v * 100) / 100, counted = rows.reduce((a, r) => a + (+r.won || 0), 0); meta.calls = { asked: spent.asked, answered: spent.answered, judged: spent.judged, rows: rows.length };
    meta.cost = { total: r1(spent.answer + spent.regress + simStat.won), regress: r1(spent.regress), answer: r1(spent.answer), answerNotCounted: r1(Math.max(0, spent.answer - counted)), user: r1(simStat.userWon), judge: r1(simStat.judgeWon) }; sum.won = Math.round(spent.answer);
    if (SIMN) console.log(`비용(화면 어림): 합계 ${meta.cost.total}원 = 답 ${meta.cost.answer}(결과로 못 센 답 ${meta.cost.answerNotCounted}) + 손님 역할 ${meta.cost.user} + 채점·비교 ${meta.cost.judge} · 질문 ${spent.asked} · 답 ${spent.answered} · 채점 ${spent.judged}`); }
  /* 새 AI 상담 서버 실시간 답: 첫 AI 글자 시간(lat.firstAi — 구글 서버는 다 만든 뒤 한 번에라 값 없음) · 어느 서버가 답했나(wk·gas·gas-fb) */
  { const q = (xs, p) => { const a = xs.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null; };
    const fa = rows.map(r => r.lat && r.lat.firstAi != null ? r.lat.firstAi : null);
    sum.first50 = q(fa, 0.5); sum.first95 = q(fa, 0.95);
    sum.via = {}; rows.forEach(r => { const v = (r.lat && r.lat.via) || 'none'; sum.via[v] = (sum.via[v] || 0) + 1; });
    sum.viaRounds = {}; rows.forEach(r => ((r.lat && r.lat.vias) || []).forEach(v => { sum.viaRounds[v] = (sum.viaRounds[v] || 0) + 1; }));   // 서버 왕복마다 어느 서버였나(발화 하나에 왕복 여러 번)
    sum.wkWhy = {}; rows.forEach(r => { const w = r.lat && r.lat.wkWhy; if (w) sum.wkWhy[w] = (sum.wkWhy[w] || 0) + 1; }); }
  let usage = null;
  try {
    if (page) usageN = await page.evaluate(() => window.JDJ_ASST_TEST && window.JDJ_ASST_TEST.usage()).catch(() => usageN);
    if (usageN && usageN.ok) usage = { today: usageN.test.today.won, left: usageN.main.left, pct: usageN.main.pct, next7: usageN.main.next7, run: usage0 && usage0.ok ? Math.round((usageN.test.total.won - usage0.test.total.won) * 10) / 10 : null };
    if (rows.length && page && !TGT.fatal && TGT.cohort === '고객' && rows.some(r => r.live)) await page.evaluate(r => window.JDJ_ASST_TEST.report(r), G.serverReport(sum, 'ai-' + String(o.set || 'sample').split('/').pop().replace(/\.json.*$/, ''))).catch(() => null);
  } catch (e) {}
  if (usage && usage.run != null) sum.wonServer = usage.run;
  meta.stopDetail = stop;
  /* 무엇을 쟀는지: 시험 설정이 아니라 실제 답에 적혀 온 방식·모델·서버로 셈. 회귀는 분모를 따로 */
  console.log(TGT.say(TGT.basis({ mode: RSI ? '이어 하기' : MXN ? '조합' : SIMN ? '상담형' : o.regressonly ? '회귀' : '고정 질문', planned: NT, rows: rows.length, regress: o.regress ? { cases: spent.regCases, asked: spent.regAsked, judged: regRowsOut.filter(r => !r.inconclusive).length } : undefined })));
  /* 이번 실행 보고(report.js) — 규칙 vs AI · 분류별 · 오류 유형 · 회귀 · 비용 + summary.json */
  try {
    const verdicts = {}; ((meta.dialog && meta.dialog.details) || []).forEach(d => { if (d.rubric) verdicts[d.sid] = d.rubric; });
    const sm = simStat, regWonAll = RG.summarize(regRowsOut).won;
    reportOut = RP.build({ rows, regRows: regRowsOut, dialog: meta.dialog, verdicts, at: meta.at, run: meta.run, ref: meta.ref, seeds: convs.filter(c => c.sim).map(c => c.style.seed),
      cost: { total: sum.won + sm.won + regWonAll, assistant: sum.won, user: sm.userWon, judge: sm.judgeWon } });
    meta.reportMd = RP.markdown(reportOut); regRowsOut.forEach(r => { delete r.regressId; });
  } catch (e) { console.log('보고 만들기 실패: ' + String(e && e.message || e).slice(0, 120)); }
  /* 조합 시험 요약·기록부(결과 파일 out/matrix-ledger.json·matrix.json + result.json meta.matrix.ledger — 다음 실행이 결과 가지에서 이어받음) */
  let mxMd = '';
  if (MXN) { try {
    const score = !!(meta.basis && meta.basis.score), S = MX.summarize(rows), L2 = !score ? mxL : MX.updateLedger(mxL, S.convs.map(c => ({ ax: c.ax, sgg: c.sgg, ok: c.ok })), { at: meta.at, run: meta.run }), cov = MX.coverage(L2);
    let days = null; try { days = MX.coverDays(MXN, { ledger: L2, max: 120 }); } catch (e) {}
    mxMd = MX.markdown(S, { cov, src: meta.mxSrc, seed: meta.mxSeed, n: MXN, days: days == null ? null : days < 0 ? '120+' : days });
    if (score) { L2.recheck = mxQueue; L2.target = TGT.target; } else mxMd = '> 고객 성적이 아니어서 조합 기록부·재시험 목록에 넣지 않았어요(아래 누적은 이전 고객 성적 그대로)\n\n' + mxMd;
    if (score) mxMd = Retry.note(mxQueue) + '\n' + mxMd.replace('중 통과 ', '중 자동 검사 통과 ');
    meta.matrix = { seed: meta.mxSeed, src: meta.mxSrc, n: S.n, ok: S.ok, rate: S.rate, turns: S.turns, turnOk: S.turnOk, mxFailConvs: S.mxFailConvs, axis: S.axis, weak: S.weak, cov, daysLeft: days, ledger: score ? L2 : undefined };
    if (score) fs.writeFileSync(path.join(out, 'matrix-ledger.json'), JSON.stringify(L2, null, 1));
    fs.writeFileSync(path.join(out, 'matrix.md'), mxMd + '\n\n## 실패 대화 원문(앞 20)\n\n' + MX.failText(rows, 20) + '\n');
    meta.reportMd = (meta.reportMd ? meta.reportMd + '\n\n' : '') + mxMd;
  } catch (e) { process.exitCode = 1; console.log('조합 시험 요약 실패: ' + String(e && e.message || e).slice(0, 160)); } }
  fin(sum, rows, { usage });
  if (reportOut) console.log('\n' + (mxMd ? meta.reportMd.replace(mxMd, '') : meta.reportMd));
  if (mxMd) { console.log('\n===== 경우의 수 조합 시험 — 실패 대화 원문(앞 20) =====\n' + MX.failText(rows, 20)); console.log('\n' + mxMd); }
  fs.writeFileSync(path.join(out, 'usage.json'), JSON.stringify(usageN && usageN.ok ? { at: usageN.at, main: usageN.main, test: usageN.test, beta: usageN.beta, who: usageN.who, mon: usageN.mon } : null, null, 1));
  await browser.close(); srv.close();
  if (/^notlive|^error/.test(stop) && !rows.length) process.exitCode = 1;
  TGT.exit();
}
module.exports = { maskRow, setFiles, QUEUE_DIR, args, loadSets, pick, serve, resBrief, warmProbe, speedOf, main, simDupCheck };
if (require.main === module) main().catch(e => { console.log('실제 AI 시험 실행기 오류: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
