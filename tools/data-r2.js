/* 공개 자료 주소를 Cloudflare R2 로 — 한 곳(assets/config.js DATA_R2)에서 정하고 이 도구가 모든 화면에 퍼뜨림 (대표 지시 2026-12-25 07:43 'R2로 자료 옮겨')
   미리 보기(아무것도 안 바꿈):  node tools/data-r2.js </dev/null
   실제로 바꾸기:              node tools/data-r2.js --apply </dev/null
   R2 켜기:   assets/config.js 의 DATA_R2 를 'https://data.zipyebo.com/' 처럼(끝에 /) 적고 --apply
   R2 끄기(되돌리기): DATA_R2 를 '' 로 적고 --apply — 화면은 예전 GitHub Pages 주소만 읽음

   하는 일:
   ① 모든 화면·공용 JS 의 경로 자동 감지 줄(JB)을 같은 글자로(R = DATA_R2 값) — 그 줄이 처음 실행될 때 fetch 를 한 번 감쌈:
      집예보 운영 주소(chrisjangdaejang-ux.github.io · zipyebo.com · www.zipyebo.com)에서만, 예전 공개 자료 주소(…/jangdaejang-data/data/…)를
      R2 주소(DATA_R2 + data/…)로 먼저 읽고, 실패(연결 실패·CORS·404·5xx)하면 예전 주소로 자동 대체.
      연결 실패·오류(404 제외)가 두 번 나면 그 탭에서는(sessionStorage jdj_r2_off) 바로 예전 주소로 — 느려지지 않게.
      JB.DATA 값 자체는 그대로(링크·내려받기 주소·검사 도구는 예전 주소) → Pages 정리는 전환 확인 뒤 따로.
   ② sw.js 의 DATA_R2 줄 — 서비스 워커가 R2 자료도 예전 자료처럼 '네트워크 우선 + 끊기면 저장본'으로
   ③ 바뀌면 sw.js jdj-vNN +1 (휴대폰에 남은 옛 화면 대신 새 줄)
   로컬 시험 서버(127.0.0.1 등)에서는 감싸지 않음 → 기존 시험은 그대로. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const HOSTS = '/^(chrisjangdaejang-ux\\.github\\.io|(www\\.)?zipyebo\\.com)$/';

function canon(r) {
  r = String(r || '');
  if (r && !/^https:\/\/[a-z0-9.-]+\/$/.test(r)) throw new Error("DATA_R2 형식: 'https://주소/' (끝에 /, 경로 없이) 또는 '' — 받은 값 " + r);
  return "var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }, R = '" + r + "'; if (typeof window !== 'undefined') { window.JDJ_BASE = b;"
    + " if (R && window.fetch && !window.JDJ_R2 && typeof location !== 'undefined' && " + HOSTS + ".test(location.hostname)) (function (F, P, n) { var off = false; try { off = sessionStorage.getItem('jdj_r2_off') === '1'; } catch (e) {}"
    + " var bad = function () { if (++n >= 2 && !off) { off = true; try { sessionStorage.setItem('jdj_r2_off', '1'); } catch (e) {} } };"
    + " window.JDJ_R2 = { base: R, from: P, off: function () { return off; } };"
    + " window.fetch = function (u, o) { var a = ''; try { if (!off && (typeof u === 'string' || u instanceof URL)) a = new URL(u, location.href).href; } catch (e) {} if (a.indexOf(P + 'data/') !== 0) return F.apply(window, arguments);"
    + " var bk = function () { return F.call(window, a, o); };"
    + " return F.call(window, R + a.slice(P.length), o).then(function (x) { if (x.ok) return x; if (x.status !== 404) bad(); return bk(); }, function (e) { if (o && o.signal && o.signal.aborted) throw e; bad(); return bk(); }); };"
    + " })(window.fetch, new URL(b.DATA, location.href).href, 0); } return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');";
}
// 예전 줄·이 도구가 만든 줄(어떤 R 이든) 모두 찾는 식 — 끝 꼬리가 하나뿐이라 짧게 맞춤
const JB_RE = /var JB = \(typeof window !== 'undefined' && window\.JDJ_BASE\) \|\| \(function \(p\) \{[^\n]*?\}\)\(\(typeof location !== 'undefined' && location\.pathname\) \|\| '\/jangdaejang-calc\/'\);/g;

function cfgR(root) {
  const m = fs.readFileSync(path.join(root || ROOT, 'assets/config.js'), 'utf8').match(/^\s*DATA_R2:\s*'([^']*)'/m);
  if (!m) throw new Error('assets/config.js 에서 DATA_R2 줄을 못 찾았어요');
  return m[1];
}

function plan(opt) {
  opt = opt || {};
  const root = opt.root || ROOT, r = opt.r !== undefined ? opt.r : cfgR(root), C = canon(r);
  const files = cp.execFileSync('git', ['-C', root, 'ls-files', '-z'], { maxBuffer: 1 << 28 }).toString().split('\0').filter(Boolean)
    .filter(f => /\.(html|js)$/.test(f) && !/^(tools|docs|design|apt|cy|worker)\//.test(f) && fs.existsSync(path.join(root, f)));
  const out = new Map();
  let lines = 0;
  for (const f of files) {
    const s = fs.readFileSync(path.join(root, f), 'utf8');
    if (!s.includes('window.JDJ_BASE) ||')) continue;
    const t = s.replace(JB_RE, () => { lines++; return C; });
    if (t !== s) out.set(f, t);
  }
  const sw = out.has('sw.js') ? out.get('sw.js') : fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  let sw2 = sw.replace(/^const DATA_R2 = '[^']*';/m, "const DATA_R2 = '" + r + "';");
  if (!/^const DATA_R2 = /m.test(sw)) throw new Error('sw.js 에 DATA_R2 줄이 없어요');
  if (out.size || sw2 !== sw) sw2 = sw2.replace(/const V = 'jdj-v(\d+)';/, (m, n) => "const V = 'jdj-v" + (+n + 1) + "';");
  if (sw2 !== sw) out.set('sw.js', sw2);
  return { r, canon: C, out, lines };
}

if (require.main === module) {
  const P = plan();
  console.log('DATA_R2 = ' + (P.r ? P.r + ' (R2 먼저, 실패하면 예전 주소)' : "'' (꺼짐 — 예전 GitHub Pages 주소만)"));
  console.log('바뀔 파일 ' + P.out.size + '개 (JB 줄 ' + P.lines + '곳 확인)');
  for (const f of P.out.keys()) console.log('  ' + f);
  if (process.argv.includes('--apply')) { for (const [f, s] of P.out) fs.writeFileSync(path.join(ROOT, f), s); console.log('바꿈 — node tools/data-r2-test.js 와 node tools/domain-test.js 로 확인하세요'); }
  else console.log('미리 보기만(바꾸려면 --apply)');
}
module.exports = { canon, cfgR, plan, JB_RE, HOSTS };
