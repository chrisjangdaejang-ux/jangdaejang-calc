/* 브랜드·이름 정기 점검(대표 상시 지시 2026-12-10: 예전 이름·예전 아이콘이 대표보다 먼저 두 AI 시험에서 잡히게) — 실행: node tools/brand-test.js
   공식 서비스명 '집예보' · 비서·휴대폰 알림 발신명 '집예보 비서' · 앱 안 비서 메뉴 '내 비서' · 연구 발표 '집예보 연구소'.
   ① 설치형 앱(manifest): 이름·짧은 이름 = 집예보, id·start_url·scope 는 예전 그대로(바꾸면 설치된 앱이 다른 앱이 됨), 아이콘은 새 파일 이름(zy-*)
      — Chrome 은 manifest 아이콘 주소가 그대로면 '안 바뀜'으로 보고 설치된 앱 아이콘을 안 바꿔요. 그래서 새 주소.
   ② 알림(sw.js·asst-push.js): 큰 아이콘·작은 배지가 새 아이콘 파일, 기본 제목 '집예보 비서'
   ③ 화면 파일(손으로 만든 화면 + 자동 생성 화면 견본): 창 제목·og·앱 이름 태그에 예전 이름 없음, 아이콘 링크 파일이 실제로 있음
   ④ 화면 글·JS·서버 메일 문구(주석 제외)에 '장대장'은 법적 표기·채널 이름·허용 목록만
   ⑤ 예전 로고·공유 이미지(저장소 이력의 예전 판 57개 지문)가 다시 올라오지 않음
   예외(그대로 둬야 하는 것): 법인명 '(주)장대장부동산그룹'(약관·처리방침·환불·사업자 정보 — 법적 표시), 유튜브 채널 '장대장TV',
   저장소·주소 경로 'jangdaejang-calc'(카드사 심사 중 주소 변경 금지), 코드 안 변수명·localStorage 키(jdj_* — 바꾸면 이용자 저장값이 사라짐),
   카드사 심사 동결 중인 리포트 결제 주문 이름(서버 orderName '장대장 …')·환불 요청 운영자 메일 제목 — 심사 끝나면 집예보로(허용 목록에서 지울 것). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
let ok = 0, bad = 0;
const check = (m, c) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const SITE = '집예보', ASST = '집예보 비서';
/* 예전 서비스 이름(화면에 다시 나오면 실패) — 도메인 이름 집코드.kr 등은 검사 밖 */
const OLD = [['장대장 부동산 계산기', /장대장\s*부동산\s*계산기/], ['장대장 계산기', /장대장\s*계산기/], ['집코드', /집코드(?!\.(?:kr|com)\b)/],
  ['ZIPCODE', /\bZIPCODE\b|\bZipCode\b/], ['장대장 리포트', /장대장\s*(프리미엄\s*)?리포트/], ['장대장 비서', /장대장\s*비서/], ['장대장 상담', /장대장\s*(매도\s*)?상담/]];
const oldIn = t => OLD.filter(([, re]) => re.test(t)).map(([n]) => n);

/* ---------- ① 설치형 앱 정보 ---------- */
const man = JSON.parse(read('manifest.webmanifest'));
check('manifest 이름 = 집예보', man.name === SITE);
check('manifest 짧은 이름 = 집예보', man.short_name === SITE);
check('manifest 설명에 예전 이름 없음', !oldIn(man.description || '').length && !/장대장/.test(man.description || ''));
check("manifest id·start_url·scope 예전 그대로('./' · './?src=pwa' · './' — 설치된 앱을 같은 앱으로)", man.id === './' && man.start_url === './?src=pwa' && man.scope === './');
const icons = (man.icons || []).concat(...(man.shortcuts || []).map(s => s.icons || []));
check('manifest 아이콘 모두 갱신 버전 주소(zy- PNG) + 원본 파일 있음', icons.length >= 3 && icons.every(i => /^(?:\.\/)?assets\/icons\/zy-[\w-]+\.png\?brand=\d{8}$/.test(i.src) && fs.existsSync(path.join(ROOT, i.src.split('?')[0]))));
check('manifest maskable 아이콘 있음', (man.icons || []).some(i => i.purpose === 'maskable'));
{ // PC 창과 설치 앱에서 쓰는 작은 아이콘을 같은 파일로 유지한다 (#271).
  const home = read('index.html'), ico = fs.readFileSync(path.join(ROOT, 'favicon.ico'));
  const rev = man.icons.find(i => i.sizes === '192x192').src.split('?')[1];
  check('홈과 설치 아이콘 갱신 주소 일치', icons.every(i => i.src.endsWith('?' + rev)) &&
    home.includes('href="./favicon.ico?' + rev + '"') && rev !== 'brand=20261211');
  check('Windows 아이콘 디렉터리', ico.readUInt32LE(0) === 65536 && ico.readUInt16LE(4) === 3);
  [16, 32, 48].forEach((n,i) => {
    const f = './assets/icons/zy-favicon-' + n + '.png', src = f + '?' + rev, sz = n + 'x' + n;
    const png = fs.readFileSync(path.join(ROOT, f)), pos = 6 + i*16, start = ico.readUInt32LE(pos+12);
    check('홈·앱·ICO의 ' + sz + ' 집예보 아이콘 일치',
      home.includes('sizes="' + sz + '" href="' + src + '"') &&
      man.icons.some(x => x.src === src && x.sizes === sz && x.purpose === 'any') &&
      png.readUInt32BE(16) === n && png.readUInt32BE(20) === n &&
      ico[pos] === n && ico[pos+1] === n && ico.subarray(start,start + ico.readUInt32LE(pos+8)).equals(png));
  });
}
check('manifest 바로가기 이름에 예전 이름 없음', (man.shortcuts || []).every(s => !oldIn(s.name + ' ' + (s.short_name || '') + ' ' + (s.description || '')).length));

/* ---------- ② 알림 ---------- */
const sw = read('sw.js'), ap = read('assets/asst-push.js'), ac = read('assets/assistant-core.js');
check('sw.js 알림 큰 아이콘 = zy-icon-192, 작은 배지 = zy-badge-96(흰색 한 가지 색)', /showNotification\([^)]*icon: BASE \+ 'assets\/icons\/zy-icon-192\.png', badge: BASE \+ 'assets\/icons\/zy-badge-96\.png'/.test(sw));
check('asst-push.js 시험 알림도 같은 새 아이콘', /icon: JB\.SITE \+ 'assets\/icons\/zy-icon-192\.png', badge: JB\.SITE \+ 'assets\/icons\/zy-badge-96\.png'/.test(ap));
check('sw.js 미리 받기 목록에 새 아이콘·배지', /'\.\/assets\/icons\/zy-icon-192\.png'/.test(sw) && /'\.\/assets\/icons\/zy-badge-96\.png'/.test(sw));
check('알림 아이콘 파일 있음', ['zy-icon-192.png', 'zy-badge-96.png'].every(f => fs.existsSync(path.join(ROOT, 'assets/icons', f))));
check("알림 기본 제목 '집예보 비서'(sw.js·assistant-core.js) — '내 비서'만 쓰는 알림 제목 없음", !/title: '내 비서'/.test(sw + ac) && (sw.match(/title: '집예보 비서'/g) || []).length >= 2 && (ac.match(/title: '집예보 비서'/g) || []).length >= 3);
check("알림 소식 제목도 '집예보 비서 · …'", /title: `집예보 비서 · /.test(ac));
{ /* 배지는 흰색 + 투명(안드로이드는 모양만 씀) — PNG 색 형식 RGBA */
  const b = fs.readFileSync(path.join(ROOT, 'assets/icons/zy-badge-96.png'));
  check('배지 PNG: 96×96, 투명 바탕(RGBA)', b.readUInt32BE(16) === 96 && b.readUInt32BE(20) === 96 && b[25] === 6);
}

/* ---------- ③ 화면 파일 ---------- */
const GEN = /^(apt|comm|cy|weekly|lab)\/|^villa\/z\/[^/]+\//;
const SKIP = /^(\.git|node_modules|data|docs|tools|vendor|leaflet)$/;
const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (SKIP.test(e.name) || /^apt$|^villa\/z$/.test(rel + e.name) ? [] : walk(path.join(d, e.name), rel + e.name + '/')) : [rel + e.name]);
const hand = walk(ROOT).filter(f => f.endsWith('.html') && !GEN.test(f));
/* 자동 생성 화면 견본: 폴더마다 앞쪽 몇 개(전부 보면 2만 개가 넘어요) */
const sample = [];
for (const d of ['apt', 'comm', 'cy', 'weekly', 'villa/z']) {
  const base = path.join(ROOT, d); if (!fs.existsSync(base)) continue;
  for (const s of fs.readdirSync(base).slice(0, 6)) { const f = path.join(d, s, 'index.html'); if (fs.existsSync(path.join(ROOT, f))) sample.push(f); }
}
check('손으로 만든 화면 100개 이상 점검', hand.length >= 100);
check('자동 생성 화면 견본 10개 이상 점검', sample.length >= 10);
const metaOf = (h, k) => { const m = h.match(new RegExp('<meta (?:name|property)="' + k + '" content="([^"]*)"')); return m ? m[1] : null; };
const bads = [], iconBad = [], tagBad = [];
for (const f of hand.concat(sample)) {
  const h = read(f), title = (h.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
  const head = (h.split('</head>')[0] || '');
  const tags = [title, metaOf(head, 'og:title'), metaOf(head, 'og:site_name'), metaOf(head, 'twitter:title'), metaOf(head, 'application-name'), metaOf(head, 'apple-mobile-web-app-title'), metaOf(head, 'description'), metaOf(head, 'og:description')].filter(x => x != null).join(' | ');
  const o = oldIn(tags); if (o.length || /장대장/.test(tags)) bads.push(f + ': ' + (o.join(',') || '장대장'));
  for (const k of ['og:site_name', 'application-name', 'apple-mobile-web-app-title']) { const v = metaOf(head, k); if (v != null && v !== SITE && !(k === 'apple-mobile-web-app-title' && /assets\/config\.js/.test(h))) tagBad.push(`${f} ${k}=${v}`); }
  for (const m of head.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="([^"?#]+)/g)) {
    const p = path.normalize(path.join(path.dirname(f), m[1])); if (!fs.existsSync(path.join(ROOT, p))) iconBad.push(f + ' → ' + m[1]);
  }
}
check(`창 제목·og·앱 이름 태그·검색 설명에 예전 이름 없음 ${bads.slice(0, 8).join(' / ')}`, bads.length === 0);
check(`og:site_name·application-name·apple-mobile-web-app-title 은 모두 '집예보'(홈 화면 이름은 config.js 가 실행 중 집예보로 맞추는 화면 예외) ${tagBad.slice(0, 5).join(' / ')}`, tagBad.length === 0);
check(`아이콘·manifest 링크 파일이 실제로 있음 ${iconBad.slice(0, 5).join(' / ')}`, iconBad.length === 0);
{ /* 자동 생성 화면(단지·청약·상가·주간·연구소·정비구역)과 그 틀도 새 아이콘 이름 + 어둡게 설정에서 색 유지(대표 지적 '예전 아이콘 잔존' 재발 방지 — 12/10 sweep 에서
     2만 3천 개 생성 화면이 예전 이름 favicon-48.png·apple-180.png 를 쓰던 것 발견. 같은 그림이어도 주소가 같으면 브라우저가 예전 아이콘을 계속 보여 줌) */
  const tpl = ['weekly/index.html', 'lab/index.html', 'lab/about/index.html', 'lab/r/index.html', 'villa/z/index.html'].filter(f => fs.existsSync(path.join(ROOT, f)));
  const gen = sample.concat(tpl);
  for (const d of ['weekly', 'lab/r', 'villa/z']) { const base = path.join(ROOT, d); if (fs.existsSync(base)) for (const s2 of fs.readdirSync(base).slice(-3)) { const f2 = path.join(d, s2, 'index.html'); if (fs.existsSync(path.join(ROOT, f2))) gen.push(f2); } }
  const oldG = gen.filter(f => /assets\/icons\/(favicon-48|apple-180|favicon-32|icon-192|icon-512)\.png/.test(read(f)));
  check(`자동 생성 화면·틀 ${gen.length}개도 새 아이콘 파일 이름(zy-) ${oldG.slice(0, 5).join(', ')}`, gen.length >= 15 && oldG.length === 0);
  const darkG = gen.filter(f => !/<meta name="color-scheme" content="only light">/.test(read(f)) && !/assets\/aplus\.css/.test(read(f)));
  check(`자동 생성 화면·틀은 color-scheme only light(휴대폰 어둡게 설정에서 색 뒤집힘 막기) ${darkG.slice(0, 5).join(', ')}`, darkG.length === 0);
}
{ /* 손으로 만든 화면은 휴대폰 '홈 화면에 추가' 이름이 집예보가 되게: apple-mobile-web-app-title=집예보 태그가 있거나, config.js 를 불러 실행 중에 넣음
     (상담·살아보니·이사·동네 파트너 등은 화면 파일에 서비스 이름을 직접 안 쓰는 규칙 — 각 화면 시험이 확인) */
  const miss = hand.filter(f => !/^tools\//.test(f) && !/http-equiv="refresh"/.test(read(f)) && !/apple-mobile-web-app-title" content="집예보"/.test(read(f)) && !/assets\/config\.js/.test(read(f)));
  check(`손으로 만든 화면 모두 설치 이름 집예보(태그 또는 config.js) ${miss.slice(0, 5).join(', ')}`, miss.length === 0);
  const oldIcon = hand.filter(f => /assets\/icons\/(favicon-48|apple-180|favicon-32|icon-192|icon-512)\.png/.test(read(f)));
  check(`손으로 만든 화면은 새 아이콘 파일 이름(zy-) ${oldIcon.slice(0, 5).join(', ')}`, oldIcon.length === 0);
}
{ /* 창 제목에 이름이 없는 화면(상담·살아보니 등 — 화면 파일에 서비스 이름을 직접 안 쓰는 곳)은 config.js 가 ' | 집예보'를 붙임 */
  const cfg = read('assets/config.js');
  check("config.js: 창 제목·홈 화면 이름 채우기(brandTitle) 있음", /function brandTitle\(S\)/.test(cfg) && /brandTitle\(S\);/.test(cfg));
  const run = (title, prefix) => {
    const metas = {}, el = { hasAttribute: n => n === 'data-site-prefix' && prefix };
    global.window = {};
    global.document = { readyState: 'complete', title, head: { appendChild: m => { metas[m.n] = m; } },
      createElement: () => ({ a: {}, setAttribute(k, v) { this.a[k] = v; if (k === 'name') this.n = v; }, getAttribute(k) { return this.a[k]; } }),
      querySelectorAll: () => [], querySelector: q => q === 'title' ? el : (metas[(q.match(/name="([^"]+)"/) || [])[1]] || null) };
    delete require.cache[require.resolve('../assets/config.js')];
    require('../assets/config.js');
    return { title: global.document.title, apple: metas['apple-mobile-web-app-title'] && metas['apple-mobile-web-app-title'].a.content, app: metas['application-name'] && metas['application-name'].a.content };
  };
  const r1 = run('살아보니', false), r2 = run('집예보 내 집 마련 계산기', false), r3 = run('비서 — 물어보면 답하고', true);
  check("config.js 실행: '살아보니' → '살아보니 | 집예보'", r1.title === '살아보니 | 집예보');
  check('config.js 실행: 이미 이름이 있으면 그대로', r2.title === '집예보 내 집 마련 계산기');
  check("config.js 실행: data-site-prefix 화면은 앞에 → '집예보 비서 — …'", r3.title === '집예보 비서 — 물어보면 답하고');
  check('config.js 실행: 홈 화면 이름·앱 이름 태그 = 집예보', r1.apple === SITE && r1.app === SITE);
  delete global.document; delete global.window;
  check("비서 화면 창 제목: <title data-site-prefix>비서 — …(실행 중 '집예보 비서 — …')", /<title data-site-prefix>비서 — /.test(read('assistant/index.html')));
}

/* ---------- ④ 화면 글·JS·서버 문구의 '장대장' ---------- */
{
  const strip = t => t.replace(/<!--[\s\S]*?-->/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  /* 허용 목록: [파일, 그 줄에 있어야 하는 글자, 이유] */
  const ALLOW = [
    ['assets/pro-report.js', '장대장\\s*(분석|인증|보증)', '전문가 의견에 회사 이름을 사칭하는 표현을 막는 검사 규칙'],
    ['tools/agent-backend.gs', '장대장\\s*(분석|인증|보증)', '같은 사칭 막기 규칙(서버)'],
    ['tools/agent-backend.gs', "orderName: ('장대장 ' + P.name", '카드사 심사 동결 — 리포트 결제 주문 이름(심사 후 집예보로)'],
    ['tools/agent-backend.gs', '[장대장 결제] 환불 요청', '카드사 심사 동결 — 환불 요청 운영자 메일 제목(심사 후 집예보로)'],
  ];
  const files = walk(ROOT).filter(f => /\.(html|js|webmanifest|json)$/.test(f) && !GEN.test(f)).concat(['tools/agent-backend.gs']);
  const left = [];
  for (const f of files) {
    const lines = strip(read(f)).split('\n');
    lines.forEach(l => {
      if (!/장대장(?!부동산그룹|TV)/.test(l)) return;
      if (ALLOW.some(([af, s]) => af === f && l.includes(s.replace(/\\\\/g, '\\')))) return;
      left.push(f + ': ' + l.trim().slice(0, 80));
    });
    const o = oldIn(lines.join('\n')); if (o.length) left.push(f + ': 예전 이름 ' + o.join(','));
  }
  check(`화면 글·JS·서버 문구에 '장대장'(법인명·장대장TV 제외)·예전 이름 없음 ${left.slice(0, 6).join(' / ')}`, left.length === 0);
  check('검사가 예전 이름을 잡아냄', oldIn('장대장 부동산 계산기').length && oldIn('장대장 계산기').length && oldIn('ZIPCODE 알림').length && oldIn('장대장 매도 상담').length);
  check('법적 표기·채널 이름은 검사에 안 걸림', !oldIn('(주)장대장부동산그룹 · 장대장TV · jangdaejang-calc').length && !/장대장(?!부동산그룹|TV)/.test('(주)장대장부동산그룹 장대장TV'));
  /* 법적 표시는 꼭 남아 있어야 함 */
  check('약관·처리방침·환불정책에 법인명 (주)장대장부동산그룹 유지', ['terms/index.html', 'privacy/index.html', 'refund/index.html'].every(f => read(f).includes('(주)장대장부동산그룹')));
  check('하단 사업자 정보(biz.js) 법인명 유지', /name: '\(주\)장대장부동산그룹'/.test(read('assets/biz.js')));
  check('서버 메일 제목은 SITE_NAME 기준(갈아타기 갭 알림)', /subject: `\[\$\{SITE_NAME\}\] 갈아타기 갭 알림이 등록되었습니다`/.test(read('tools/agent-backend.gs')));
}

/* ---------- ⑤ 예전 로고·공유 이미지 ---------- */
{
  const OLD_BLOBS = new Set(["04498cd5a5f3cfe00b025d54ba613b60b6489b5e", "09081bc9b01605df4dc54aeaaf3a0fb1c2fdb9a8", "1bbe539364671731cc3ff14a266555c60c6476b2", "23573d0a3b19cc08015dddf1e4002148b73aa93d", "29fbee96b3dbc185888200ef2391428f04ac3a1d", "2f198a3cce93396258aa4de7ba98af55c7cf0fcc", "2fb894d0a23c0374d83395164c74d0704f7c0439", "2fbf73cdc9f53bdf1e5b34395fb317dc52acda55", "314842a9d284814490320042de10a877974c6b2b", "31f518b267a7ceef1d8c285e27ec6571f3fde0f4", "33209f63e3ac1c9581e8bf2a8d5efe2f4c05150e", "33de427f4f15192a54f9269f153000a28d50388b", "39203f215638d3096c64338dd33fe2fa14c21adf", "3aec07208a4421a913dfd946bc41014f7e235251", "3f2aa01e7cf5788a59eee16341bafa772bdb995f", "43b6f9536d905a10a8f45d546a4c11d715e2755e", "4e6b91834c513a11df06d8b98911cb37db2266de", "5525c5058a6ed467f3b982f9c285ecb9bfe2b408", "555deb65ac7c17051b972cb37b730149a04412ee", "6294dc7f65ddb41b26a4512d7fcf277ddd3f2bf5", "646dfce64f7ffb9e04f70650e31289ff001b711d", "671a52f995d4a1fa397c5fb8926063ca82d5d637", "687a6a85a7fd255ba3da5d3119a69f2d6a694496", "693b112e0c69479894a95d2f275aaf78b5548f91", "6bd8595e510669b572b5f94fb057e86316dd0299", "74aa1e62a9d24187ec3924552c8b3a5eb7ce8274", "75673b962506bfd84c75a19546bc2b290c6e067c", "773fae5430f53ad6c3417277ae16f0e04266a60f", "78f48d93ff574810d0bd577a1738c12f357c8f25", "7a39dc4f08eee9ce010dfcd6ad3d73c31e2e1693", "7acc85e7a661ef52590bb70225c3c8980a49e03a", "7c9b4402f77f59f9d74bbea1a856025b8f3c6ffb", "889fede883de409e29135d8f14fc3fba684dd07c", "8c1fad5106a80f3d4a328280ecdd9a7e3b89639a", "8fcafb370f399bd0dcade5703e7a11393357e5e8", "90e4a18aa8c34707e6c027f404d738204c41dec0", "9b859355c129f9b032ea0333b60dbc3294e5dfa7", "a1218b46079b72805d7f21d23356ada4868115f3", "ab85b70add11ae1fddae3367c93dd778d07c9599", "b1d9df94e3329d3a911abfc43ca28b7ea7e79551", "b5425784831c7c5987f9a7c02dbdb74f13642db6", "bb119b09975fbef77109a9f53991c9b9b2e40618", "bbf08a4b15de2bea178ef6b71d058832b7758909", "bf4aae0d4cdab807a7c20ddc792c79eedc116b8b", "c1c33371bd7fa4edcd0543ed4e516882b7d2d9cd", "c1d65d57621a1cba6472e2a20ab7f03751566ba7", "c98bc1ee90cba096577e1515a3f7f77427f8b5f7", "d291b87a5ae596121dee4492a1abef2fa8f308b8", "d34fcf4186f1969cb5f248efb4ec4290fa29fc56", "e9791b04a738df86a57b45b0822b943bcbff81e3", "ea4cda25f27b03add0c2b7c5fbb8a686e0bb0e1a", "eab66c01cabf23dd65a145401465c8ed3ad89861", "eec4a5ae39ddfe8fb6230443adfab18987c5557e", "f0a04a089c2a356c5dc29d2e20e5d8295162dc08", "f3cd58247ffa28004b0cead6e1606344929e20e8", "f4b415c1c11a033feb2e9ff17007eb9e41d8a690", "fe5006c803d5780abd32ec3bb9b61ec79cef7536"]);
  const blob = b => crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex');
  const imgs = walk(ROOT).filter(f => /^assets\/(icons|og)\/[^/]+\.(png|svg|jpg)$/.test(f));
  const back = imgs.filter(f => OLD_BLOBS.has(blob(fs.readFileSync(path.join(ROOT, f)))));
  check('아이콘·공유 이미지 10개 이상 점검', imgs.length >= 10);
  check(`예전 판 로고·공유 이미지(올리브색 ★ 장대장 아이콘·'집코드' 공유 그림 등)가 다시 올라오지 않음 ${back.join(', ')}`, back.length === 0);
  check('소개 공유 그림은 새 주소(about-v2.png — 카카오 미리 보기 캐시 갱신)', /assets\/og\/about-v2\.png/.test(read('about/index.html')) && fs.existsSync(path.join(ROOT, 'assets/og/about-v2.png')));
}
console.log(`${ok} ok, ${bad} fail`);
process.exit(bad ? 1 : 0);
