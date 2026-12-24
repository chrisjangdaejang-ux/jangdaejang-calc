/* 공개 자료 R2 전환 검사 — 실행: node tools/data-r2-test.js </dev/null
   ① 모든 화면의 JB 줄이 config DATA_R2 로 만든 같은 글자(tools/data-r2.js 미리 보기 바뀔 파일 0개) · sw.js DATA_R2 같은 값
   ② R2 꺼짐('')이면 fetch 를 감싸지 않음
   ③ 켜짐(가상 주소): 운영 주소(github.io 예전 주소·zipyebo.com)에서만 감쌈, 로컬 시험 서버·다른 사이트는 그대로
   ④ 예전 공개 자료 주소(상대 /jangdaejang-data/data/… · 절대 github.io) → R2 data/… 로 먼저, 성공하면 그 답
   ⑤ 404 → 예전 주소로 대체(실패 횟수엔 안 셈) · 5xx·연결 실패 → 예전 주소로 대체 · 두 번 실패하면 그 탭은 바로 예전 주소(sessionStorage)
   ⑥ data/ 밖(move/ 다리 화면)·다른 주소·Request 객체는 그대로 · 사용자가 취소(abort)하면 대체하지 않고 그대로 실패
   ⑦ fetch 옵션(cache:'no-cache' 등)은 R2·대체 요청 모두 그대로 전달
   ⑧ sw.js: R2 자료도 네트워크 우선 + 저장본 규칙이 있음 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const D = require('./data-r2.js');
const ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('FAIL ' + name + '\n   결과 ' + g + '\n   기대 ' + w); } };

/* ① */
const P = D.plan();
check('모든 화면 JB 줄이 정본과 같은 글자(바뀔 파일 0개)', [...P.out.keys()], []);
check('JB 줄을 찾은 곳이 충분히 많음(화면·공용 JS)', P.lines > 100, true);
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
check('sw.js DATA_R2 = config 값', (sw.match(/^const DATA_R2 = '([^']*)';/m) || [])[1], D.cfgR());
check('형식이 틀린 주소는 거절', (() => { try { D.canon('http://x.com'); return 'ok'; } catch (e) { return 'err'; } })(), 'err');

/* 가상 브라우저: fetch 는 주소별로 정해 둔 답 */
const R2 = 'https://data.example-r2.test/';
function env(host, pathname, code, routes, store) {
  const calls = [];
  const ses = store || {};
  const c = {
    URL, calls,
    location: { hostname: host, pathname, href: 'https://' + host + pathname },
    sessionStorage: { getItem: k => (k in ses ? ses[k] : null), setItem: (k, v) => { ses[k] = String(v); } },
  };
  c.fetch = function (u, o) {
    const s = typeof u === 'string' ? u : (u && u.url) || String(u);
    calls.push([s, o && o.cache]);
    const r = routes(s, o);
    if (r === 'net') return Promise.reject(new TypeError('Failed to fetch'));
    if (r === 'abort') return Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    return Promise.resolve({ ok: r >= 200 && r < 300, status: r, url: s });
  };
  c.window = c;
  vm.runInNewContext(code + '\nthis.JB = JB;', c);
  return c;
}
const ON = D.canon(R2), OFF = D.canon('');
const GH = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/';

(async () => {
  /* ② */
  { const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', OFF, () => 200); check('꺼짐: fetch 그대로 · JDJ_R2 없음', [!!c.JDJ_R2, c.JB.DATA], [false, '/jangdaejang-data/']); }

  /* ③ */
  for (const [h, p, want] of [['chrisjangdaejang-ux.github.io', '/jangdaejang-calc/map/', true], ['zipyebo.com', '/map/', true], ['www.zipyebo.com', '/', true],
    ['127.0.0.1', '/jangdaejang-calc/', false], ['localhost', '/', false], ['evil-zipyebo.com', '/', false], ['zipyebo.com.evil.test', '/', false]]) {
    const c = env(h, p, ON, () => 200); check('감싸기 ' + h + ' → ' + want, !!c.JDJ_R2, want);
  }

  /* ④ 예전 주소(상대) */
  { const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', ON, () => 200);
    const r = await c.fetch(c.JB.DATA + 'data/index.json', { cache: 'no-cache' });
    check('예전 주소(같은 사이트 상대 경로) → R2 먼저 · 옵션 그대로', [r.url, c.calls], [R2 + 'data/index.json', [[R2 + 'data/index.json', 'no-cache']]]);
    check('JB.DATA 값 자체는 그대로(링크·내려받기)', c.JB.DATA, '/jangdaejang-data/');
    check('JDJ_R2 정보', [c.JDJ_R2.base, c.JDJ_R2.from], [R2, GH]); }
  /* ④ 새 도메인(절대 github.io) · 검색어(?t=) 유지 */
  { const c = env('zipyebo.com', '/brief/', ON, () => 200);
    const r = await c.fetch(GH + 'data/brief/qa.json?t=1');
    check('새 도메인(절대 github.io 주소) → R2 · 검색어 유지', r.url, R2 + 'data/brief/qa.json?t=1'); }

  /* ⑤ 404 → 대체, 실패 횟수 안 셈 */
  { const st = {}; const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', ON, u => u.startsWith(R2) ? 404 : 200, st);
    const r1 = await c.fetch('/jangdaejang-data/data/new.json'), r2 = await c.fetch('/jangdaejang-data/data/new2.json'), r3 = await c.fetch('/jangdaejang-data/data/new3.json');
    check('R2 404 → 예전 주소 답', [r1.url, r1.status], [GH + 'data/new.json', 200]);
    check('404 는 세 번이어도 R2 계속 시도(새 파일이 R2 에 늦게 올라온 경우)', [c.JDJ_R2.off(), st.jdj_r2_off, c.calls.filter(x => x[0].startsWith(R2)).length], [false, undefined, 3]); }
  /* ⑤ 연결 실패 두 번 → 그 탭은 바로 예전 주소 */
  { const st = {}; const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', ON, u => u.startsWith(R2) ? 'net' : 200, st);
    const a = await c.fetch('/jangdaejang-data/data/a.json'), b = await c.fetch('/jangdaejang-data/data/b.json');
    check('연결 실패(CORS 등) → 예전 주소 답', [a.url, b.url], [GH + 'data/a.json', GH + 'data/b.json']);
    check('두 번 실패 → 꺼짐 표시(sessionStorage)', [c.JDJ_R2.off(), st.jdj_r2_off], [true, '1']);
    c.calls.length = 0; const d = await c.fetch('/jangdaejang-data/data/c.json');
    check('꺼진 뒤에는 R2 를 묻지 않고 바로 예전 주소', [d.url, c.calls.map(x => x[0])], ['/jangdaejang-data/data/c.json', ['/jangdaejang-data/data/c.json']]);
    const c2 = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/map/', ON, () => 200, st); const e = await c2.fetch('/jangdaejang-data/data/d.json');
    check('같은 탭 다른 화면도 꺼진 상태 유지', [c2.JDJ_R2.off(), e.url], [true, '/jangdaejang-data/data/d.json']); }
  /* ⑤ 5xx 한 번은 대체만, 꺼지지 않음 */
  { const c = env('zipyebo.com', '/', ON, u => u.startsWith(R2) ? 503 : 200); const r = await c.fetch(GH + 'data/x.json');
    check('5xx 한 번 → 예전 주소 답 · 아직 켜짐', [r.url, c.JDJ_R2.off()], [GH + 'data/x.json', false]); }

  /* ⑥ */
  { const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', ON, () => 200);
    await c.fetch(GH + 'move/'); await c.fetch('https://jipyebo-ai.chrisjangdaejang.workers.dev/chat', { method: 'POST' }); await c.fetch('/jangdaejang-calc/assets/map-geo.json');
    await c.fetch({ url: GH + 'data/index.json' });
    check('data/ 밖·다른 주소·Request 모양 객체는 그대로', c.calls.map(x => x[0]), [GH + 'move/', 'https://jipyebo-ai.chrisjangdaejang.workers.dev/chat', '/jangdaejang-calc/assets/map-geo.json', GH + 'data/index.json']); }
  { const c = env('chrisjangdaejang-ux.github.io', '/jangdaejang-calc/', ON, u => u.startsWith(R2) ? 'abort' : 200);
    let err = ''; try { await c.fetch('/jangdaejang-data/data/a.json', { signal: { aborted: true } }); } catch (e) { err = e.name; }
    check('사용자가 취소하면 대체 없이 그대로 실패', [err, c.calls.length], ['AbortError', 1]); }
  /* 두 번 실행돼도(여러 스크립트의 JB 줄) 한 번만 감쌈 */
  { const c = env('zipyebo.com', '/', ON + '\n' + ON.replace('var JB', 'var JB2'), () => 200); await c.fetch(GH + 'data/i.json');
    check('JB 줄이 여러 번 있어도 한 번만 감쌈(요청 1번)', c.calls.length, 1); }

  /* ⑧ */
  check('sw.js: R2 자료 네트워크 우선 + 저장본 규칙', /if \(DATA_R2 && r\.method === 'GET' && r\.url\.indexOf\(DATA_R2 \+ 'data\/'\) === 0\)/.test(sw) && /catch \(err\) \{ const hit = await c\.match\(r\); if \(hit\) return hit; throw err; \}/.test(sw), true);

  console.log('공개 자료 R2 전환 검사: ' + ok + '개 맞음, ' + bad + '개 틀림');
  process.exit(bad ? 1 : 0);
})();
