/* 미래가치 점수·순위 1차 공개 보류 스위치(assets/fv-gate.js) 시험 — 실행: node tools/fv-gate-test.js </dev/null
   근거: engine #60 대표 2026-12-10 재확인 "미래예측을 제대로 못하는데 미래가치 점수와 순위를 어떻게 정할수있지?" — 1차 공개 화면에서 숨김, 코드·자료는 유지, 대표 미리 보기(?preview=fv)만 보임.
   화면에서 실제로 안 보이는지는 tools/e2e/sweep.js 'fv-hidden'·tools/e2e/run.js rank 여정이 확인. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let ok = 0, bad = 0; const check = (m, c) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
const gate = R('assets/fv-gate.js');
check('스위치 기본값 PUBLIC=false(2차 출시 결정 전)', /var PUBLIC = false, on = PUBLIC;/.test(gate));
/* 실행: 일반 기기 / ?preview=fv 기기 / ?preview=off */
function run(search, stored) {
  const ls = Object.assign({}, stored || {}), cls = new Set(), kids = [];
  const sb = { location: { search }, localStorage: { getItem: k => ls[k] == null ? null : ls[k], setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } },
    document: { documentElement: { classList: { add: c => cls.add(c) }, appendChild: x => kids.push(x) }, head: { appendChild: x => kids.push(x) }, createElement: () => ({}) }, window: {} };
  sb.window = sb; vm.runInNewContext(gate, sb);
  return { on: sb.JDJ_FV_ON, cls, css: kids.map(k => k.textContent).join(''), ls };
}
const a = run(''), b = run('?preview=fv'), c = run('', { jdj_fv_preview: '1' }), d = run('?preview=off', { jdj_fv_preview: '1' });
check('일반 기기: 꺼짐 + html.fv-off + [data-fv] 숨김 규칙', a.on === false && a.cls.has('fv-off') && /\.fv-off \[data-fv\]\{display:none!important\}/.test(a.css));
check('?preview=fv: 켜짐 + 이 기기에 기억', b.on === true && b.ls.jdj_fv_preview === '1' && !b.cls.has('fv-off'));
check('기억한 기기: 다음에도 켜짐', c.on === true);
check('?preview=off: 다시 꺼짐', d.on === false && !d.ls.jdj_fv_preview);
/* 화면 연결 */
const PAGES = { 'index.html': 'assets/fv-gate.js?v=1', 'rank/index.html': '../assets/fv-gate.js?v=1', 'map/index.html': '../assets/fv-gate.js?v=1', 'ask/index.html': '../assets/fv-gate.js?v=1', 'switch/index.html': '../assets/fv-gate.js?v=1' };
for (const [f, src] of Object.entries(PAGES)) { const h = R(f); check(`${f}: <head> 맨 앞에서 스위치를 먼저 실음`, h.indexOf(`<script src="${src}"></script>`) > 0 && h.indexOf(`<script src="${src}"></script>`) < h.indexOf('<title')); }
const rank = R('rank/index.html'), map = R('map/index.html'), ask = R('ask/index.html'), sw = R('switch/index.html'), home = R('index.html');
check('순위: 미래가치 순위 탭 data-fv, ?t=fv 는 꺼져 있으면 시세 순위, 화살표 이동에서도 빠짐', /id="tb-fv" data-t="fv" data-fv/.test(rank) && /\['price'\]\.concat\(FVON \? \['fv', 'move'\] : \[\]\)/.test(rank) && /role="tablist" aria-label="순위 종류" data-fv>/.test(rank) && /function moveOk\(\)\{ return FVON &&/.test(rank) && /const T = \['price'\]\.concat\(FVON \? \['fv'\] : \[\]/.test(rank));
check('순위: 창 제목·검색 설명에 미래가치 순위 없음', !/<title>[^<]*미래가치/.test(rank) && !/<meta name="description" content="[^"]*미래가치/.test(rank));
check('지도: 미래가치 보기 단추·?m=fv·점수 배지·카드 점수·점수 범례 모두 FVON', /C\.MODES\.filter\(m => FVON \|\| m\.id !== 'fv'\)/.test(map) && /\['price','jr','reg'\]\.concat\(FVON \? \['fv'\] : \[\]\)/.test(map)
  && (map.match(/badge = FVON && S\.mode !== 'fv'/g) || []).length === 2 && /\$\{FVON && b\.fv != null \? `<dt>미래가치<\/dt>/.test(map) && /if \(lv !== 'danji' \|\| !FVON\)/.test(map));
check('단지 비교: 미래가치 비교 줄·요약 문장 빼기', /if \(window\.JDJ_FV_ON !== true\) rows\.length = 0;/.test(ask) && /A\.summary\(window\.JDJ_FV_ON === true \? items : items\.map\(x => Object\.assign\(\{\}, x, \{ fv: null, fh: null, fvg: null \}\)\)\)/.test(ask));
check('갈아타기: 점수 칸·점수 줄·비교표 점수 줄·정렬(미래가치 높은 순) 숨김', /^var FVON = window\.JDJ_FV_ON === true;/m.test(sw) && /if\(!FVON\) return '';/.test(sw) && /\$\{FVON\?row\('미래가치 점수/.test(sw) && /sort:FVON\?'fv':'cash'/.test(sw) && /#fSort option\[value="fv"\],#nSort option\[value="fv"\]/.test(sw) && /if\(FVON && x\.hasFv\)/.test(sw)
  && /if\(FVON && hf!=null && nf!=null\) sum\.push/.test(sw) && /else if\(FVON && nf!=null\) sum\.push/.test(sw));
check('홈: 미래가치 바로가기 data-fv, "더 오를 단지" 순위 탭은 켜졌을 때만', /<a class="sit-v" href="value\/" data-track="home_to_value" data-fv>/.test(home) && /window\.JDJ_FV_ON === true && h && h\.top && v && v\.ok\) T\.push\(\['top', '더 오를 단지'\]\)/.test(home));
check('서비스 워커가 스위치 파일을 미리 받음', /'\.\/assets\/fv-gate\.js\?v=1'/.test(R('sw.js')));
console.log(`${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
