/* 캐시·서버 번호 자동 매기기 시험(대표 2026-12-26 09:01 '불필요한 절차 다 고쳐')
   ① 서버: 저장소 SERVER_VERSION 을 손으로 안 올려도 배포가 운영+1 로 매기고, 같은 코드면 다시 안 올림(tools/gas-deploy.js)
   ② 사이트: ?v= 를 파일 내용 해시로, sw.js V 는 내용이 바뀔 때만 운영+1(tools/pages-stamp.js) — 저장소 파일은 안 바꿈
   ③ 워크플로: PR 시험 3칸·배포 전 시험 5칸 동시·필수 검사 이름 test 유지·사이트 배포는 자동 커밋 없음(무한 반복 없음) */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const check = (n, ok, info) => { if (ok) console.log('  ok  ' + n); else { fails++; console.log('  FAIL ' + n + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

(async () => {
  /* ---------- ① 서버 번호 ---------- */
  const DP = require('./gas-deploy.js');
  const gs = read('tools/agent-backend.gs'), base = DP.versionOf(gs), bn = DP.verNum(base);
  check('저장소 기준 번호 읽기', bn >= 232, base);
  check('다음 번호 = max(저장소, 운영+1, 올라간 코드+1)', DP.nextVersion(gs, base, gs) === 'v' + (bn + 1) && DP.nextVersion(gs, 'v' + (bn + 5), gs) === 'v' + (bn + 6) && DP.nextVersion(DP.stampVersion(gs, 'v' + (bn + 9)), base, gs) === 'v' + (bn + 9) && DP.nextVersion(gs, '', '') === base);
  check('번호 한 줄만 다른 코드는 같은 코드', DP.sameCode(gs, DP.stampVersion(gs, 'v999')) && !DP.sameCode(gs, gs + '\n//x'));
  const mk = (o) => { const calls = []; let pingV = o.live, head = [{ name: 'appsscript', type: 'JSON', source: '{}' }, { name: '코드', type: 'SERVER_JS', source: o.deployed }];
    const f = async (u, opt) => { opt = opt || {}; calls.push((opt.method || 'GET') + ' ' + u.replace(/\/projects\/[^/]+/, '/projects/S'));
      const J = j => ({ ok: true, status: 200, json: async () => j });
      if (/oauth2/.test(u)) return J({ access_token: 'at' });
      if (/\?action=ping/.test(u)) return J({ ok: true, v: pingV });
      if (/deployments\//.test(u) && opt.method === 'PUT') { const b = JSON.parse(opt.body); if (b.deploymentConfig.versionNumber === 8) pingV = DP.versionOf(head.find(x => x.type === 'SERVER_JS').source); return J({}); }
      if (/deployments\//.test(u)) return J({ deploymentConfig: { versionNumber: 7 }, entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'https://script.google.com/macros/s/X/exec' } }] });
      if (/\/content$/.test(u) && opt.method === 'PUT') { head = JSON.parse(opt.body).files; return J({}); }
      if (/\/content$/.test(u)) return J({ files: head });
      if (/\/versions$/.test(u)) return J({ versionNumber: 8 });
      return { ok: false, status: 500, json: async () => ({}) }; };
    return { f, calls, head: () => head.find(x => x.type === 'SERVER_JS').source }; };
  const opt = { creds: { client_id: 'i', client_secret: 's', refresh_token: 'r' }, scriptId: 'S'.repeat(30), deploymentId: 'D'.repeat(30), sha: 'abc1234', sleep: async () => {}, log: () => {} };
  const changed = gs.replace(MARKER(), m => m + '\n// 바뀐 코드(번호는 그대로)');
  function MARKER() { return /const SERVER_VERSION = 'v\d+';/; }
  let M = mk({ live: base, deployed: gs }), r = await DP.deploy(Object.assign({ fetch: M.f, src: changed }, opt));
  check('코드만 바뀌고 번호는 그대로인 PR → 배포가 운영+1 로 매겨 올리고 ping 으로 확인', r.ok && r.v === 'v' + (bn + 1) && DP.versionOf(M.head()) === 'v' + (bn + 1) && DP.sameCode(M.head(), changed), r);
  M = mk({ live: 'v' + (bn + 1), deployed: DP.stampVersion(changed, 'v' + (bn + 1)) }); r = await DP.deploy(Object.assign({ fetch: M.f, src: changed }, opt));
  check('다시 돌아도 같은 코드면 할 일 없음(번호 차이는 무시)', r.same === true && !M.calls.some(c => /^PUT|^POST .*versions/.test(c)), M.calls);
  M = mk({ live: 'v' + (bn + 1), deployed: DP.stampVersion(changed, 'v' + (bn + 1)) }); r = await DP.deploy(Object.assign({ fetch: M.f, src: changed + '\n// 또 바뀜' }, opt));
  check('그다음 바뀐 코드 → 운영+1(겹치지 않음)', r.ok && r.v === 'v' + (bn + 2), r);

  /* ---------- ② 사이트 번호 ---------- */
  const PS = require('./pages-stamp.js');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pstamp-'));
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), t); };
  put('index.html', '<script src="./assets/a.js?v=1"></script><link href="assets/b.css?v=2"><a href="https://x.example/y.js?v=3">x</a>');
  put('page/index.html', '<script src="../assets/a.js?v=1"></script>');
  put('assets/a.js', "fetch('assets/c.json?v=3'); var p = V + 'lib.js?v=9';");
  put('assets/b.css', 'body{}');
  put('assets/c.json', '{"a":1}');
  put('tools/x-test.js', "'./assets/a.js?v=1'");
  const SW = "const V = 'jdj-v10';\nconst SHELL = ['./', './page/', './assets/a.js?v=1', './assets/b.css?v=2'];\ntry { importScripts('./assets/a.js?v=1'); } catch (e) {}\n";
  put('sw.js', SW);
  let P = PS.plan(tmp); const num = (t, f) => (new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=(\\d+)').exec(t) || [])[1];
  const i1 = P.out.get('index.html'), p1 = P.out.get('page/index.html'), s1 = P.out.get('sw.js'), a1 = P.out.get('assets/a.js');
  check('?v= → 숫자 10자리 해시 · 같은 파일은 어디서나 같은 번호(화면·하위 화면·sw 저장 목록·importScripts)', /^\d{10}$/.test(num(i1, 'a.js')) && num(i1, 'a.js') === num(p1, 'a.js') && num(s1, 'a.js') === num(i1, 'a.js') && (s1.match(/a\.js\?v=(\d+)/g) || []).length === 2 && num(s1, 'b.css') === num(i1, 'b.css'), [i1, p1, s1]);
  check('바깥 주소·변수로 만든 주소·tools/ 는 그대로', /x\.example\/y\.js\?v=3/.test(i1) && /'lib\.js\?v=9'/.test(a1) && !P.out.has('tools/x-test.js'));
  check('JS 안의 화면 기준 주소도 해시(assets/c.json)', /^\d{10}$/.test(num(a1, 'c.json')));
  put('assets/c.json', '{"a":2}'); const P2 = PS.plan(tmp);
  check('a.js 가 부르는 c.json 만 바뀌어도 a.js 번호가 바뀜(옛 a 가 옛 c 를 부르지 않게)', num(P2.out.get('index.html'), 'a.js') !== num(i1, 'a.js') && num(P2.out.get('index.html'), 'b.css') === num(i1, 'b.css'));
  check('저장소 파일은 plan 만으로는 안 바뀜', fs.readFileSync(path.join(tmp, 'index.html'), 'utf8').indexOf('a.js?v=1') > 0);
  for (const [f, t] of P2.out) fs.writeFileSync(path.join(tmp, f), t);
  const S1 = PS.stampSw(tmp, P2.out.get('sw.js'), "const V = 'jdj-v984';\n");
  check('운영에 열쇠가 없으면 V = max(저장소, 운영)+1 · 모양 jdj-v숫자 · 맨 끝 열쇠 한 줄', S1.v === 'jdj-v985' && /^jdj-v\d+$/.test(S1.v) && /const V = 'jdj-v985';/.test(S1.text) && /\/\* build:[0-9a-f]{16} \*\/\n$/.test(S1.text) && !S1.same, S1.v);
  const S2 = PS.stampSw(tmp, P2.out.get('sw.js'), S1.text);
  check('내용이 같으면 운영 V 그대로(휴대폰이 쓸데없이 다시 받지 않음)', S2.v === 'jdj-v985' && S2.same && S2.text === S1.text);
  put('page/index.html', '<script src="../assets/a.js?v=1"></script><p>새 글</p>');
  const S3 = PS.stampSw(tmp, P2.out.get('sw.js'), S1.text);
  check('저장 목록 화면(./page/)이 바뀌면 V +1', S3.v === 'jdj-v986' && !S3.same);
  let ok = true; try { new Function(S3.text.replace(/importScripts\([^)]*\)/g, '0')); } catch (e) { ok = false; } check('새 sw.js 문법', ok);
  /* 12/26: 변수로 이어 붙인 주소(assets/ 아래 이름이 하나뿐인 파일)·?v= 없는 html script·link 도 해시 */
  put('assets/vendor/x/pdfz.min.js', 'x1'); put('assets/d.js', "var u = V() + 'pdfz.min.js?v=7'; var w = V() + 'dup.js?v=1';"); put('assets/one/dup.js', 'a'); put('assets/two/dup.js', 'b');
  put('n/index.html', '<script src="../assets/b.css"></script><script src="../assets/d.js"></script><link rel="stylesheet" href="../assets/b.css"><script src="https://cdn.example/z.js"></script><script src="../assets/none.js"></script>');
  const P3 = PS.plan(tmp), d3 = P3.out.get('assets/d.js'), n3 = P3.out.get('n/index.html');
  check('변수로 이어 붙인 주소도 assets/ 아래 이름이 하나뿐이면 해시 · 같은 이름이 둘이면 그대로', /^\d{10}$/.test(num(d3, 'pdfz.min.js')) && /'dup\.js\?v=1'/.test(d3));
  check('?v= 없는 html script·link(저장소 파일)도 해시 · 바깥 주소·없는 파일은 그대로', /^\d{10}$/.test(num(n3, 'd.js')) && /href="\.\.\/assets\/b\.css\?v=\d{10}"/.test(n3) && /cdn\.example\/z\.js"/.test(n3) && /assets\/none\.js"/.test(n3));
  fs.rmSync(tmp, { recursive: true, force: true });
  { const PR = PS.plan(ROOT); check('실제 저장소: 해시를 못 붙이는 ?v= 주소 0개', PR.missed === 0, PR.missed); }

  /* 실제 저장소 sw.js: 저장 목록·importScripts 의 ?v= 주소가 모두 실제 파일로 찾아짐(못 찾으면 배포 때 번호가 안 바뀜) */
  const RS = PS.resolver(ROOT), swr = read('sw.js'); let miss = [];
  swr.replace(PS.REF, (a, ref) => { if (!RS('sw.js', ref)) miss.push(ref); return a; });
  check('실제 sw.js: ?v= 주소 모두 저장소 파일로 찾아짐', miss.length === 0, miss);
  check("실제 sw.js: const V = 'jdj-v숫자'; 모양(배포가 이 줄을 바꿈)", PS.V_RE.test(swr));

  /* ---------- ③ 워크플로 ---------- */
  const wf = f => { try { return read('.github/workflows/' + f); } catch (e) { return ''; } };
  const PR = wf('pr-test.yml'), PD = wf('pages-deploy.yml'), SD = wf('server-deploy.yml'), WD = wf('worker-deploy.yml'), RT = read('tools/run-tests.sh');
  check('PR 시험: 3칸 동시 + 브라우저 e2e 한 벌 + 필수 검사 이름 test(세 칸과 e2e 모두 통과해야 — 대표 승인 12/26 22:31)', /shard: \[1, 2, 3\]\n/.test(PR) && /\n  test:\n    needs: \[shard, e2e\]\n    if: always\(\)/.test(PR) && /needs\.shard\.result \}\}" = "success"/.test(PR) && /needs\.e2e\.result \}\}" = "success"/.test(PR) && /fail-fast: false/.test(PR)
    && /\n  e2e:\n/.test(PR) && /playwright install --with-deps chromium/.test(PR) && /timeout 300 node tools\/category-e2e-test\.js/.test(PR) && /chromium\.executablePath\(\)/.test(PR));
  check('서버·AI 서버 배포 전 시험도 5칸(배포는 모두 통과해야)', /run-tests\.sh \$\{\{ matrix\.shard \}\} 5/.test(SD) && /needs\.verify\.result == 'success'/.test(SD) && /run-tests\.sh \$\{\{ matrix\.shard \}\} 5/.test(WD) && /if: matrix\.shard == 1\n\s+run: node tools\/cf-worker-test\.js/.test(WD));
  check('나눠 돌리기: 같은 시험 파일·300초 제한, 칸 번호로 번갈아(모든 시험이 꼭 한 칸)', /for f in tools\/\*-test\.js/.test(RT) && /timeout 300 node -r "\$here\/verdict\.js" "\$1"/.test(RT) && /\n  run "\$f"; c=\$\?/.test(RT) && /test \$\(\(fails \+ unk\)\) -eq 0/.test(RT) && /\(i-1\) % total \+ 1/.test(RT));
  check('사이트 배포: Pages 가 GitHub Actions 방식일 때만 · 자동 커밋·push 없음(무한 반복 없음) · 쓰기 권한은 pages 만', /build_type/.test(PD) && /needs\.check\.outputs\.on == '1'/.test(PD) && !/git push|git commit|contents: write/.test(PD) && /node tools\/pages-stamp\.js/.test(PD) && /actions\/deploy-pages@v4/.test(PD));
  check('배포 실패 경보가 사이트 자동 배포도 봄', /'사이트 자동 배포'/.test(wf('deploy-alarm.yml')));
  check('협업 규칙: 손으로 번호 올리지 않기', /sw\.js[^\n]*SERVER_VERSION[^\n]*손으로/.test(read('docs/COLLAB.md')));

  console.log(fails ? `\n실패 ${fails}개` : '\n모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
