/* 사이트 배포 때 캐시 번호 자동 매기기(대표 2026-12-26 09:01 '불필요한 절차 다 고쳐' — PR 마다 sw.js·?v= 번호를 손으로 올리던 일 없앰)
   어디서: GitHub Actions '사이트 자동 배포'(.github/workflows/pages-deploy.yml) — main 에 합쳐질 때마다, 올리기 직전 작업 폴더에서만 바꿈(저장소 파일은 그대로).
   하는 일
     ① 화면 파일(.html·.js·.css — tools/·worker/·.git·node_modules 밖)에 적힌 '파일주소?v=번호' 를 그 파일 내용의 해시(숫자 10자리)로 바꿈.
        같은 파일이면 어디서 부르든 같은 번호 → 내용이 바뀐 파일만 새 주소가 되고, 안 바뀐 파일은 휴대폰에 저장된 것을 그대로 씀.
        주소를 찾을 수 없는 것(바깥 주소·글 속 예시)은 손대지 않음.
     ② sw.js 의 const V = 'jdj-vNNN' 을, 저장 목록(SHELL)·sw.js 내용이 운영 sw.js 와 달라졌을 때만 운영 번호+1 로(같으면 운영 번호 그대로 — 쓸데없는 다시 받기 없음).
        번호 모양은 그대로 jdj-v + 숫자(기기 진단 assets/asst-push.js 가 /^jdj-v\d+$/ 로 읽음).
   PR 은 sw.js 의 V·SHELL ?v=·화면의 ?v= 를 손으로 올리지 않아요(docs/COLLAB.md 10번). 손으로 올려도 배포 때 해시로 덮여 문제는 없어요.
   node tools/pages-stamp.js [--live=<운영 sw.js 주소>] [--dry] */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const SKIP_DIRS = new Set(['.git', '.github', 'node_modules', 'tools', 'worker']);
const EXT = /\.(html|js|css)$/;
/* 'assets/a.js?v=3' · "../x/y.css?v=1.4.4" · url(img.png?v=2) — 주소 끝이 파일 확장자인 것만 */
const REF = /([A-Za-z0-9_\-./]*[A-Za-z0-9_\-]\.(?:js|mjs|css|json|png|jpg|jpeg|webp|svg|ico|webmanifest|woff2?))\?v=([A-Za-z0-9._\-]+)/g;
const V_RE = /const V = 'jdj-v(\d+)';/;
const BUILD_RE = /\/\* build:([0-9a-f]{16}) \*\//;

function sha(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function numHash(buf) { return String(parseInt(sha(buf).slice(0, 8), 16)).padStart(10, '0'); }   // 숫자만(\d+ 로 읽는 곳 그대로 동작)

function walk(root, rel, out) {
  for (const d of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + d.name : d.name;
    if (d.isDirectory()) { if (!SKIP_DIRS.has(d.name)) walk(root, r, out); }
    else if (EXT.test(d.name)) out.push(r);
  }
  return out;
}

/** 주소 → 저장소 안 파일(없으면 null). 화면 파일이 부르는 주소는 그 파일 폴더 기준, JS 가 만드는 주소는 화면 기준이라 몇 곳을 차례로 봄 */
function resolver(root) {
  const seen = new Map();
  /* 12/26: JS 가 폴더 변수와 이어 붙이는 주소(V() + 'pdf-lib.min.js?v=…', 'period-core.js?v=2' 목록)는 위 두 기준으로 못 찾음 → assets/ 아래에 같은 파일 이름이 딱 하나면 그 파일 */
  let byName = null;
  const nameIndex = () => { if (byName) return byName; byName = new Map(); const go = rel => { let ds = []; try { ds = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch (e) {} for (const d of ds) { const r = rel + '/' + d.name; if (d.isDirectory()) go(r); else byName.set(d.name, byName.has(d.name) ? null : r); } }; go('assets'); return byName; };
  const exists = r => { if (!seen.has(r)) { let ok = false; try { ok = fs.statSync(path.join(root, r)).isFile(); } catch (e) {} seen.set(r, ok); } return seen.get(r); };
  const norm = p => { const parts = []; for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(s); } return parts.join('/'); };
  return (fromFile, ref) => {
    if (/^[a-z]+:|^\/\//i.test(ref)) return null;
    const dir = path.posix.dirname(fromFile), cands = [];
    if (ref.startsWith('/')) cands.push(ref.replace(/^\/(jangdaejang-calc\/)?/, ''));
    else {
      cands.push(norm(dir === '.' ? ref : dir + '/' + ref));
      cands.push(norm(ref.replace(/^(\.\.?\/)+/, '')));   // JS 가 화면 기준으로 만드는 주소(assets/… 등)
    }
    for (const c of cands) if (c && exists(c)) return c;
    if (!ref.includes('/')) { const u = nameIndex().get(ref); if (u) return u; }   // 이름이 같은 파일이 둘 이상이면(null) 손대지 않음
    return null;
  };
}

/** 저장소(root)를 바꿀 내용 Map(상대 경로 → 새 글)으로. 실제로 쓰는 것은 write() */
function plan(root, opt) {
  opt = opt || {};
  const files = opt.files || walk(root, '', []), res = resolver(root), srcs = new Map(), links = new Map();
  /* 12/26: html 의 <script src>·<link href> 중 ?v= 가 아예 없는 저장소 파일(assets/agents.js 등 79곳)도 내용 해시를 붙임 — 손으로 번호를 붙이지 않아도 바뀐 파일만 새 주소 */
  const TAG = /(<(?:script\b[^>]*?\ssrc|link\b[^>]*?\shref)=)(["'])([^"'?#]+\.(?:js|css))\2/g;
  for (const f of files) { let t = fs.readFileSync(path.join(root, f), 'utf8');
    if (/\.html$/.test(f)) t = t.replace(TAG, (all, a, q, u) => (/^[a-z]+:|^\/\//i.test(u) || !res(f, u) ? all : a + q + u + '?v=0' + q));
    if (t.indexOf('?v=') >= 0) srcs.set(f, t); }
  const raw = new Map(), rawH = r => { if (!raw.has(r)) raw.set(r, numHash(fs.readFileSync(path.join(root, r)))); return raw.get(r); };
  /* 번호 = '바꾼 뒤' 내용의 해시: a.js 가 b.js?v= 를 부르고 b 가 바뀌면 a 의 번호도 바뀌어야 옛 a 가 옛 b 를 부르지 않음 → 몇 번 되풀이해 고정점까지 */
  let out = new Map(), H = new Map(), refs = 0, missed = 0;
  for (let round = 0; round < 8; round++) {
    const next = new Map(); refs = 0; missed = 0;
    for (const [f, t] of srcs) {
      const n = t.replace(REF, (all, ref) => { const k = f + '\0' + ref; if (!links.has(k)) links.set(k, res(f, ref)); const r = links.get(k); if (!r) { missed++; return all; } refs++; return ref + '?v=' + (H.get(r) || rawH(r)); });
      if (n !== t) next.set(f, n);
    }
    const H2 = new Map(); for (const [f, n] of next) H2.set(f, numHash(Buffer.from(n, 'utf8')));
    const stable = H2.size === H.size && [...H2].every(([k, v]) => H.get(k) === v);
    out = next; H = H2;
    if (stable) break;
  }
  return { out, refs, missed };
}

/** sw.js 저장 목록 + sw.js 자체 → 내용 열쇠(이게 같으면 캐시 판을 올리지 않음) */
function swKey(root, swText) {
  const m = /const SHELL = \[([^\]]*)\]/.exec(swText), h = crypto.createHash('sha256');
  h.update(swText.replace(V_RE, "const V = 'jdj-v0';").replace(BUILD_RE, ''));
  for (const q of (m ? m[1].match(/'[^']*'/g) || [] : [])) {
    let r = q.slice(1, -1).replace(/^\.\//, '').replace(/\?.*$/, '');
    if (r === '' || r.endsWith('/')) r += 'index.html';
    try { h.update(r + '\0'); h.update(fs.readFileSync(path.join(root, r))); } catch (e) { h.update(r + '\0없음'); }
  }
  return h.digest('hex').slice(0, 16);
}
/** 새 sw.js 글: V = 운영과 내용이 같으면 운영 번호, 다르면 max(저장소, 운영)+1. 열쇠는 맨 끝 주석 한 줄 */
function stampSw(root, swText, liveSw) {
  const key = swKey(root, swText), srcN = +((V_RE.exec(swText) || [])[1] || 0);
  const liveN = +((V_RE.exec(liveSw || '') || [])[1] || 0), liveKey = (BUILD_RE.exec(liveSw || '') || [])[1] || '';
  const n = liveKey === key && liveN ? liveN : Math.max(srcN, liveN) + 1;
  const body = swText.replace(V_RE, `const V = 'jdj-v${n}';`).replace(/\n?\/\* build:[0-9a-f]{16} \*\/\n?$/, '\n');
  return { text: body.replace(/\n*$/, '\n') + `/* build:${key} */\n`, v: 'jdj-v' + n, key, same: liveKey === key };
}

function write(root, out) { for (const [f, t] of out) fs.writeFileSync(path.join(root, f), t); }

async function main() {
  const a = {}; process.argv.slice(2).forEach(x => { const m = /^--([a-z]+)(?:=(.*))?$/.exec(x); if (m) a[m[1]] = m[2] == null ? true : m[2]; });
  const root = path.join(__dirname, '..'), live = a.live || 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc/sw.js';
  const P = plan(root);
  const sw0 = P.out.get('sw.js') || fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  if (!V_RE.test(sw0)) throw new Error("sw.js 에 const V = 'jdj-v숫자'; 가 없어요");
  let liveSw = '';
  try { const r = await fetch(live + '?b=' + Date.now(), { cache: 'no-store' }); if (r.ok) liveSw = await r.text(); } catch (e) {}
  /* 저장 목록 열쇠는 ?v= 를 바꾼 뒤 내용으로 계산(바꾼 화면 파일을 잠깐 써 둔 뒤 계산 → 같은 결과를 위해 write 먼저) */
  if (!a.dry) write(root, P.out);
  const S = stampSw(root, sw0, liveSw);
  new Function(S.text.replace(/importScripts\([^)]*\)/g, '0'));   // 문법 확인(실행 안 함)
  if (!a.dry) fs.writeFileSync(path.join(root, 'sw.js'), S.text);
  const msg = `캐시 번호 자동: 화면 파일 ${P.out.size}개 · 주소 ${P.refs}개 해시 · 못 찾은 주소 ${P.missed}개(그대로) · sw ${S.v}${S.same ? '(운영과 같은 내용 — 그대로)' : ' (운영 ' + ((V_RE.exec(liveSw) || [])[1] ? 'jdj-v' + V_RE.exec(liveSw)[1] : '확인 안 됨') + ' → 새 판)'}${a.dry ? ' [확인만]' : ''}`;
  console.log(msg);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '- ' + msg + '\n');
}
module.exports = { plan, stampSw, swKey, resolver, numHash, walk, REF, V_RE };
if (require.main === module) main().catch(e => { console.error('캐시 번호 자동 매기기 실패: ' + (e && e.message || e)); process.exit(1); });
