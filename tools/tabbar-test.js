/* 하단 탭 새 구조 시험(대표 결정 2026-12-07 18:35 'AI 비서 톡을 찾기 어렵다 → 홈페이지 안에 두되 어디서든 한 번에').
   ① 하단 탭 = 홈 · 지도 · [내 비서](가운데, 보라 동그라미) · 내 집 · 전체 — 내 비서 공개 전(ASSISTANT_ENABLED=false)에는 가운데가 미래가치
   ② '내 비서' 새 소식 배지: 오늘 안 읽은 비서 톡 수(이 기기 안 기록만, 0이면 없음) — 실제 함수를 꺼내 계산
   ③ 홈 화면 아이콘 길게 누르기(manifest shortcuts): 내 비서 · 미래가치 · 지도
   ④ 미래가치로 가는 길 3곳 이상: 전체 메뉴 맨 위 큰 칸 · 홈 바로가기 첫 줄(지금 홈·새 홈) · 단지 상세·비교
   ⑤ ?v 규칙: tabbar.js 를 싣는 모든 화면·서비스 워커가 같은 판
   node tools/tabbar-test.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('  실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }

const tb = read('assets/tabbar.js'), cfg = read('assets/config.js');

/* ---------- ① 탭 순서·가운데 칸 ---------- */
const rows = (tb.match(/var T = \[([\s\S]*?)\n  \];/) || [])[1] || '';
const order = rows.split('\n').map(l => l.trim()).filter(Boolean).map(l => (/^\['([^']*)', '([^']+)'/.exec(l) || [, '', l.replace(/[,\s].*$/, '')]).slice(1, 3).join('|'));
check('탭 5칸: 홈 · 지도 · 가운데 · 내 집 · 전체', JSON.stringify(order) === JSON.stringify(['|홈', 'map/|지도', '|MID_VALUE', 'mine/|내 집', 'all/|전체']), order);
check('가운데 칸: 내 비서(assistant/) — 켜짐·미리 보기일 때', /var MID_ASST = \['assistant\/', '내 비서', /.test(tb) && /if \(ASST\) T\[2\] = MID_ASST;/.test(tb));
check('가운데 칸: 시험 운영 중에도 내 비서 진입 표시', /var ASST = true;/.test(tb));
check('ASSIST_LIVE 가 config.js ASSISTANT_ENABLED 와 같음', new RegExp('var ASSIST_LIVE = ' + /ASSISTANT_ENABLED:\s*true/.test(cfg) + ';').test(tb));
check('켜짐 판단: 설정(JDJ_SITE) 또는 이 기기 미리 보기(jdj_assistant_preview)', /function aon\(\) \{ try \{ var S = window\.JDJ_SITE; return \(S \? S\.ASSISTANT_ENABLED === true : ASSIST_LIVE\) \|\| localStorage\.getItem\('jdj_assistant_preview'\) === '1';/.test(tb));
check('가운데 강조: 보라 동그라미(.jt-o)가 탭 줄 위로 살짝 올라옴 + 선택 때 테두리', /\.jtab \.jt-o\{[^}]*border-radius:50%;background:#4338CA[^}]*\}/.test(tb) && /\.jtab \.jt-o\{[^}]*margin-top:-2\dpx/.test(tb) && /\.jtab a\.jt-c\.on \.jt-o\{/.test(tb));
check('가운데 글자 줄도 다른 칸과 같은 높이(아래 맞춤)', /\.jtab a\.jt-c\{justify-content:flex-end;padding-bottom:8px\}/.test(tb));
check('내 비서 화면에서는 가운데 칸 선택(aria-current)', /var on = t\[0\] === cur, c = t === MID_ASST,/.test(tb) && /aria-current="page"/.test(tb));
check('미래가치 모음 화면(value·factors·track·rank 등)은 내 비서가 가운데면 \'전체\' 선택', /\/\^\(value\|factors\|track\|rank\|temp\|guide\\\/method\|guide\\\/terms\)\\\/\/\.test\(rel\)\) cur = ASST \? 'all\/' : 'value\/'/.test(tb));
check('배지: 빨간 동그라미(.jt-b), 0이면 숨김', /\.jtab \.jt-b\{[^}]*background:#E5484D/.test(tb) && /b\.hidden = !n;/.test(tb));
check('배지: 화면 읽기 프로그램에도 안 읽은 수', /'내 비서' \+ \(n \? ', 안 읽은 새 소식 ' \+ n \+ '개' : ''\)/.test(tb));
const badgeSrc = tb.slice(tb.indexOf("  var SEEN = 'jdj_asst_seen';"), tb.indexOf('  function start() {'));
check('배지: 서버로 보내는 코드 없음(이 기기 안 기록만)', badgeSrc.length > 500 && !/fetch\(|sendBeacon|XMLHttpRequest|navigator\.serviceWorker/.test(badgeSrc));

/* ---------- ② 배지 수 계산(실제 함수) ---------- */
function runCount(store, inboxItems, now) {
  const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const idb = inboxItems == null ? undefined : { open() { const rq = {}; setTimeout(() => { rq.result = { close() {}, transaction: () => ({ objectStore: () => ({ get() { const g = {}; setTimeout(() => { g.result = inboxItems; g.onsuccess && g.onsuccess(); }, 0); return g; } }) }) }; rq.onsuccess && rq.onsuccess(); }, 0); return rq; } };
  const ctx = { localStorage: ls, window: { indexedDB: idb }, indexedDB: idb, JSON, Math, Array, setTimeout, Date: { now: () => now } };
  vm.createContext(ctx);
  vm.runInContext(badgeSrc + '\nthis.asstCount = asstCount;', ctx);
  return new Promise(res => ctx.asstCount(res));
}
const KST = s => Date.parse(s + '+09:00');
const NOW = KST('2026-12-07T19:00:00');
const thr = log => JSON.stringify({ v: 1, st: null, log, meta: {} });
(async () => {
  const today = KST('2026-12-07T08:00:00'), yday = KST('2026-12-06T08:00:00');
  const log = [{ who: 'bot', hello: 1, id: 'hello@2026-12-07', at: today }, { who: 'bot', am: {}, id: 'a', at: today + 1 }, { who: 'bot', am: {}, id: 'b', at: today + 2 }, { who: 'bot', qrow: [], id: 'q', at: today + 3 }, { who: 'me', t: '질문', at: today + 4 }];
  check('배지: 오늘 본 뒤 새 톡 없음 → 0', await runCount({ jdj_asst_thread: thr(log), jdj_asst_seen: String(today + 10) }, [], NOW) === 0);
  check('배지: 본 때보다 뒤의 오늘 비서 톡만(질문 줄·내 말 빼고) → 2', await runCount({ jdj_asst_thread: thr(log), jdj_asst_seen: String(today) }, [], NOW) === 2);
  check('배지: 알림으로 와서 아직 안 옮긴 오늘 소식 + 1', await runCount({ jdj_asst_thread: thr(log), jdj_asst_seen: String(today + 10) }, [{ id: 'p1', t: today + 3600e3 }, { id: 'p0', t: yday }], NOW) === 1);
  check('배지: 써 본 기기인데 오늘 아직 안 열었으면 아침 소식 한 묶음 = 1', await runCount({ jdj_asst_thread: thr([{ who: 'bot', am: {}, id: 'y', at: yday }]), jdj_asst_seen: String(yday + 5) }, [], NOW) === 1);
  check('배지: 새벽 6시 전에는 아침 묶음을 세지 않음', await runCount({ jdj_asst_thread: thr([{ who: 'bot', am: {}, id: 'y', at: yday }]), jdj_asst_seen: String(yday + 5) }, [], KST('2026-12-07T05:30:00')) === 0);
  check('배지: 한 번도 안 써 본 기기 → 0(조르지 않음)', await runCount({}, [], NOW) === 0);
  check('배지: 본 때 기록이 없으면(배지 생기기 전) 대화 줄에 있는 건 본 것으로 → 0', await runCount({ jdj_asst_thread: thr(log) }, [], NOW) === 0);
  check('배지: 저장 공간·IndexedDB 없어도 멈추지 않음', await runCount({ jdj_asst_thread: '{깨진' }, undefined, NOW) === 0);

  /* ---------- ③ 홈 화면 아이콘 길게 누르기 ---------- */
  const man = JSON.parse(read('manifest.webmanifest')), sc = man.shortcuts || [];
  check('바로가기 첫 세 칸: 내 비서 · 미래가치 · 지도', JSON.stringify(sc.slice(0, 3).map(s => s.name)) === JSON.stringify(['내 비서', '미래가치', '지도']), sc.map(s => s.name));
  check('바로가기 주소: ./?go=asst · ./value/ · ./map/', /^\.\/\?go=asst&/.test(sc[0] && sc[0].url) && /^\.\/value\//.test(sc[1] && sc[1].url) && /^\.\/map\//.test(sc[2] && sc[2].url));
  check('바로가기: 공개 전 비서 주소(assistant/)를 설치 정보에 직접 쓰지 않음', !/assistant/.test(read('manifest.webmanifest')));
  const idx = read('index.html');
  check('홈 ?go=asst: 켜짐·미리 보기면 비서로, 아니면 상담 대화(solve/)로 — 화면 그리기 전 머리에서', /\[\?&\]go=asst\(&\|\$\)/.test(idx) && idx.indexOf('go=asst') < idx.indexOf('</head>') && /location\.replace\(on\?'assistant\/\?src=pwa-sc':'solve\/\?chat=1&src=pwa-sc'\)/.test(idx));

  /* ---------- ④ 미래가치로 가는 길 ---------- */
  const ways = [];
  const all = read('all/index.html'), allMain = all.slice(all.indexOf('<main'));
  const afterHd = allMain.slice(allMain.indexOf('</div>', allMain.indexOf('class="ahd"'))), firstA = (afterHd.match(/<a [^>]*>/) || [''])[0];   // 머리 글(ahd) 바로 다음 첫 칸
  if (/class="avalue" href="\.\.\/value\/"/.test(firstA) && allMain.indexOf('class="avalue"') < allMain.indexOf('class="afind"') && allMain.indexOf('class="avalue"') < allMain.indexOf('id="agrid"')) ways.push('전체 맨 위 큰 칸');
  const sit = (idx.match(/<nav class="sit" id="sit"[\s\S]*?<\/nav>/) || [''])[0];
  const sitFirst = (sit.match(/<a [^>]*>/) || [''])[0];
  const h2 = read('assets/home2.js'), go = (h2.match(/var GO = \[\s*\['([^']+)'/) || [])[1];
  if (/href="value\/"/.test(sitFirst) && go === 'value/') ways.push('홈 바로가기 첫 줄(지금 홈·새 홈)');
  const mine = read('mine/index.html'), ask = read('ask/index.html');
  if (/미래가치 점수와 근거/.test(mine) && /미래가치 상세 리포트/.test(mine)) ways.push('단지 상세(내 집 시세)');
  if (/href="\$\{JB\.SITE\}value\/"/.test(ask)) ways.push('단지 비교');
  check('미래가치로 가는 길 3곳 이상(전체 맨 위·홈 첫 줄·단지 상세/비교)', ways.length >= 3 && ways.includes('전체 맨 위 큰 칸') && ways.includes('홈 바로가기 첫 줄(지금 홈·새 홈)'), ways);
  check('전체 메뉴 미래가치 칸: 크게(52px 그림·19px 글자)', /\.avalue \.ic\{width:52px;height:52px/.test(all) && /\.avalue \.tx\{flex:1;min-width:0\}\.avalue b\{display:block;font-size:19px/.test(all));

  /* ---------- 머리줄 '내 비서' 이름표 중복 정리 ---------- */
  const asst = read('assistant/index.html');
  check('첫 방문: 시험 안내 확인 후 기존 미리보기 활성화', asst.includes('id="betaStart"') && asst.includes("getElementById('betaStart').addEventListener('click'") && asst.includes("st.set(A.KEYS.pv, '1'); if (preview()) location.replace(location.pathname)"));
  check('상단 알림 버튼: 기존 동의 화면을 먼저 안내', asst.includes('id="quickNotify"') && asst.includes("if (consent() !== 'on') { $('mem').scrollIntoView") && asst.includes("b.textContent = on ? '알림 설정' : '알림 받기'"));
  check('내 비서 화면 머리줄: 이름표 \'내 비서\' 없이 오늘 톡 있을 때만 \'오늘 톡 n개\'', /<button type="button" class="badge plain" id="todayTalk" disabled hidden aria-label="[^"]*"><\/button>/.test(asst) && /b\.textContent=n\?'오늘 톡 '\+n\+'개':'';b\.disabled=!n;b\.hidden=!n;/.test(asst) && /#todayTalk\[hidden\]\{display:none\}/.test(asst));

  /* ---------- ⑤ ?v 규칙 ---------- */
  const vers = {};
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(ROOT, d))) {
      if (!d && /^(\.git|node_modules|tools|docs)$/.test(f)) continue;
      const rel = d ? d + '/' + f : f, st = fs.statSync(path.join(ROOT, rel));
      if (st.isDirectory()) { walk(rel); continue; }
      if (!/\.html$/.test(f)) continue;
      const m = read(rel).match(/tabbar\.js\?v=(\d+)/g);
      if (m) m.forEach(x => { vers[x] = (vers[x] || 0) + 1; });
    }
  })('');
  const sw = read('sw.js'), swV = (sw.match(/tabbar\.js\?v=\d+/) || [''])[0];
  check('tabbar.js: 모든 화면이 같은 판', Object.keys(vers).length === 1, vers);
  check('tabbar.js: 서비스 워커 미리 저장 목록도 같은 판', !swV || vers[swV] > 0, [swV, vers]);

  console.log(`tabbar-test: ${pass} 통과, ${fail} 실패`);
  if (fail) process.exit(1);
})();
