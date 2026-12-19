/* 미래가치 2차 출시 가림(config FUTURE_ENABLED) 시험 — 실행: node tools/fv-gate-test.js
   대표 결정(2026-12-04 '미래예측은 2차', 12/18 '2차 전에 잘못된 점수가 화면에 나가면 안 됨') · engine #381 ChatGPT 12/19 지적(홈·전체 기능에 미래가치 노출).
   ① assets/config.js FUTURE_ENABLED(지도와 같은 켜기 값)가 켜져 있지 않고, 설정 파일을 싣지 않는 all/·rank/ 의 FV_LIVE 도 false
   ② 전체 기능(all/)에서 미래가치 칸·문구는 모두 [data-fv] + 처음부터 hidden — 가린 채로 남은 글에 '미래가치'·'예측 적중'·'점수'가 없음
   ③ 홈 바로가기 첫 칸은 FUTURE_ENABLED 일 때만 미래가치, 아니면 부동산 통계(stats/) · 순위(rank/)의 미래가치 탭도 같은 값으로 숨김
   ④ 홈·전체 기능에 부동산 통계(stats/) 진입이 있고, 공용 '← 이전으로' 이름표에 stats/ 가 있음 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got) : '')); } }

const cfg = read('assets/config.js'), all = read('all/index.html'), home = read('assets/home2.js'), back = read('assets/back.js');
const rank = read('rank/index.html');
const cfgOn = /\n\s*FUTURE_ENABLED:\s*true/.test(cfg), liveV = (/var FV_LIVE = (true|false)/.exec(all) || [])[1], rankV = (/const FV_LIVE = (true|false)/.exec(rank) || [])[1];
check('① config FUTURE_ENABLED 가 켜져 있지 않음(2차 출시 전)', !cfgOn);
check('① all/ FV_LIVE = false (config 와 같은 값)', liveV === String(cfgOn), liveV);
check('① rank/ FV_LIVE = false (config 와 같은 값)', rankV === String(cfgOn), rankV);
check('① 홈·전체·순위·지도 모두 같은 켜기 값(FUTURE_ENABLED)을 읽음', /FUTURE_ENABLED === true/.test(all) && /FUTURE_ENABLED === true/.test(home) && /FUTURE_ENABLED === true/.test(rank) && /JDJ_SITE\.FUTURE_ENABLED/.test(read('map/index.html')));

/* ② all/ — [data-fv] 요소를 지운 뒤(가린 상태) 남은 화면 글 */
const body = all.slice(all.indexOf('<body'), all.indexOf('<script>', all.indexOf('<body')));
const fvTags = body.match(/<[a-z]+[^>]*\sdata-fv(?:\s|>|=)[^>]*>/g) || [];
check('② all/ [data-fv] 칸이 6개 이상(미래가치 큰 칸·상세 리포트·적중 기록·문구)', fvTags.length >= 6, fvTags.length);
check('② all/ [data-fv] 칸은 모두 처음부터 hidden(스크립트 전에도 안 보임)', fvTags.every(t => /\shidden(\s|>)/.test(t)), fvTags.filter(t => !/\shidden(\s|>)/.test(t)));
function stripFv(h) {
  /* 여는 태그에 data-fv 가 있는 요소를 짝이 맞는 닫는 태그까지 지움(span·a 중첩 고려) */
  let out = h, guard = 0;
  for (;;) {
    const m = /<([a-z]+)[^>]*\sdata-fv(?:\s|>|=)[^>]*>/.exec(out); if (!m || guard++ > 200) break;
    const tag = m[1]; let i = m.index + m[0].length, depth = 1; const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g'); re.lastIndex = i;
    let x; while (depth && (x = re.exec(out))) depth += x[1] ? -1 : 1;
    out = out.slice(0, m.index) + out.slice(x ? x.index + x[0].length : out.length);
  }
  return out;
}
const shown = stripFv(body).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
check('② 가린 상태 all/ 글에 미래가치 없음', !/미래가치/.test(shown), (shown.match(/.{0,20}미래가치.{0,20}/g) || []));
check('② 가린 상태 all/ 글에 예측 적중·점수 없음', !/예측 적중|점수/.test(shown), (shown.match(/.{0,20}(예측 적중|점수).{0,20}/g) || []));
check('② 가린 상태 all/ 에 value/·track/·premium/ 링크 칸 없음(무료·유료 안내 링크 #freepaid 는 둠)', !/href="\.\.\/(value|track)\//.test(stripFv(body)) && !/href="\.\.\/premium\/"/.test(stripFv(body)), (stripFv(body).match(/href="\.\.\/(value|track|premium)[^"]*"/g) || []));
check('② 검색 칸으로 찾아도 가린 칸은 다시 안 나옴', /if \(a\.hasAttribute\('data-fv'\) && !fv\) return;/.test(all));
check('② [data-fv][hidden] 은 칸 모양(display:flex)보다 우선해 숨김', /\[data-fv\]\[hidden\],\[data-fv-off\]\[hidden\]\{display:none!important\}/.test(all));
check('② 가린 동안 대신 보일 문구([data-fv-off])는 처음부터 보임', (body.match(/<[a-z]+[^>]*\sdata-fv-off[^>]*>/g) || []).every(t => !/\shidden(\s|>)/.test(t)));

/* ③ 홈 */
check('③ 홈 바로가기: fvOn() 일 때만 미래가치, 아니면 부동산 통계', /fvOn\(\) \? \['value\/', 'value', '미래가치'\] : \['stats\/', 'stats', '부동산 통계'\]/.test(home));
check('③ 순위: 미래가치 탭은 FV 일 때만(주소 ?t=fv 로 와도 구별 시세로) · 점수 많이 바뀐 단지 탭도', /if \(!FV\) \{ const b = document\.getElementById\('tb-fv'\); if \(b\) b\.hidden = true;/.test(rank) && /t: \(FV \? \['price','fv','move'\] : \['price'\]\)\.includes/.test(rank) && /function moveOk\(\)\{ return FV &&/.test(rank));
check('③ 순위 안내 글의 미래가치 문장은 [data-fv]', /<span data-fv>, 앞으로 2년 지역 흐름은 몇 위인지<\/span>/.test(rank));
check('③ 홈 바로가기 통계 아이콘 있음', /\n\s*stats: '<path/.test(home));
const homeCode = home.replace(/\/\*[\s\S]*?\*\//g, '').replace(/fvOn\(\) \? \['value\/', 'value', '미래가치'\] : /, '');
check('③ 홈 화면 글(주석·가린 칸 제외)에 미래가치 없음', !/미래가치/.test(homeCode), (homeCode.match(/.{0,30}미래가치.{0,30}/g) || []));

/* ④ 통계 진입 */
check('④ all/ 에 부동산 통계(stats/) 칸', /href="\.\.\/stats\/"[^>]*>[\s\S]{0,400}<b>부동산 통계<\/b>/.test(all));
check('④ 공용 이전으로 이름표에 stats/', /'stats\/': \['부동산 통계'\]/.test(back));
check('④ stats/ 화면이 있음', fs.existsSync(path.join(ROOT, 'stats/index.html')));

/* ⑤ 창 제목·검색 설명(2026-12-20): 1차 글에는 '미래가치'가 없고, 원래 글은 [data-fv-text]·[data-fv-content] 에 남겨 켜면 되돌림 */
for (const f of ['index.html', 'mine/index.html', 'map/index.html', 'rank/index.html']) {
  const h = read(f), head = h.slice(0, h.indexOf('</head>'));
  const tags = (head.match(/<title[^>]*>[^<]*<\/title>|<meta [^>]*>|<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g) || []);
  const shown = tags.map(t => t.replace(/\sdata-fv-(text|content)="[^"]*"/g, '')).join('\n');
  check(`⑤ ${f} 창 제목·검색 설명(보이는 값)에 미래가치 없음`, !/미래가치/.test(shown), (shown.match(/.{0,30}미래가치.{0,20}/g) || []));
  const keep = tags.filter(t => /data-fv-(text|content)="/.test(t));
  check(`⑤ ${f} 바꾼 글마다 원래 글(미래가치 포함)을 남김`, keep.length >= 1 && keep.every(t => /data-fv-(text|content)="[^"]*미래가치/.test(t)), keep.length);
}
check('⑤ 켜면 되돌리는 처리: config(JDJ_FV_RESTORE)·순위 화면 안', /window\.JDJ_FV_RESTORE = function/.test(cfg) && /if \(!window\.JDJ_FV_ON\(\)\) return; window\.JDJ_FV_RESTORE\(\)/.test(cfg.replace(/typeof document === 'undefined' \|\| /, '')) && /if \(FV\) \{ document\.querySelectorAll\('\[data-fv-text\]'\)/.test(rank));
check('⑤ 제목을 바꾸는 화면(내 집 시세·지도·홈)은 config.js 를 실음', ['index.html', 'mine/index.html', 'map/index.html'].every(f => /assets\/config\.js/.test(read(f))));

console.log(`\nfv-gate-test: ${ok} 통과, ${bad} 실패`);
process.exit(bad ? 1 : 0);
