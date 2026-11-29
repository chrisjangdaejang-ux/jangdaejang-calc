/* 집예보 연구소(lab/) 자동 확인 — 실행: node tools/lab-test.js </dev/null
   ① 숨김: LAB_ENABLED 가 true 가 아니면 준비 중 · 검색 제외 · 메뉴·사이트맵 어디에도 링크 없음 · config.js 에 LAB_ENABLED: true 없음
   ② 문구: ~요 말투 · 다른 회사 이름 없음 · 투자 권유 없음
   ③ 계산(assets/lab-core.js): 필수 칸 검사 · draft 는 미리 보기에서만 · 기준일 최근 순 · 수정 이력 모음 · 글자 탈출(XSS) · 위험한 링크 막기
   ④ 자료 lab/studies.json: 형식 · 들어 있는 연구는 모두 필수 칸 통과 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const LB = require('../assets/lab-core.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

/* ---------- ① 숨김 ---------- */
const PAGES = ['lab/index.html', 'lab/r/index.html', 'lab/about/index.html'];
const cfg = read('assets/config.js');
check('config: LAB_ENABLED 켜짐 없음(켜기는 대표 승인)', !/LAB_ENABLED:\s*true/.test(cfg));
PAGES.forEach(p => {
  const h = read(p);
  check(p + ': 검색 제외(noindex)', /<meta name="robots" content="noindex, nofollow">/.test(h));
  check(p + ': 꺼져 있으면 준비 중 · ?preview=lab / ?preview=off', /준비 중이에요/.test(h) && /CFG\.LAB_ENABLED === true \|\| preview\(\)/.test(h) && /preview=lab/.test(h) && /preview=off/.test(h));
  check(p + ': config.js·lab-core.js 불러옴', /assets\/config\.js\?v=\d+/.test(h) && /assets\/lab-core\.js\?v=\d+/.test(h));
  check(p + ': ~요 말투(습니다 없음)', !/습니다|합니다/.test(h));
  check(p + ': 투자 권유 없음', !/사세요|추천 매물|수익 보장|투자하세요/.test(h));
});
const walk = (d, out) => { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (e.name.startsWith('.') || e.name === 'node_modules') return; const p = path.join(d, e.name); if (e.isDirectory()) { if (!(d === ROOT && /^(apt|cy|comm|sitemaps|data|tools|docs|design|lab)$/.test(e.name))) walk(p, out); } else if (/\.html$/.test(e.name)) out.push(p); }); return out; };
const linking = walk(ROOT, []).map(p => path.relative(ROOT, p)).filter(p => /href="(\.\.\/|\.\/|\/)*lab\//.test(read(p)));
check('꺼짐: lab/ 밖 화면에 lab/ 로 가는 링크 없음', linking.length === 0, linking);
const sm = ['sitemap.xml'].concat(fs.readdirSync(path.join(ROOT, 'sitemaps')).map(f => 'sitemaps/' + f)).filter(f => /\.xml$/.test(f));
check('사이트맵에 lab 주소 없음', sm.every(f => !/\/lab\//.test(read(f))));
check('메뉴(tabbar.js)에 lab 없음', !/lab\//.test(read('assets/tabbar.js')));

/* ---------- ② 문구 ---------- */
const all = PAGES.map(read).join('\n') + read('assets/lab-core.js');
const RIVAL = /직방|호갱노노|아실|네이버 ?부동산|리치고|밸류맵|디스코|땅야|부동산플래닛|KB ?부동산|다방|피터팬/;
check('다른 회사 이름 없음', !RIVAL.test(all));
check('lab-core: ~요 말투', !/습니다|합니다/.test(read('assets/lab-core.js')));

/* ---------- ③ 계산 ---------- */
const ok = { id: 'jeonse-ratio-2026', title: '전세가율 지도', summary: '요약', asof: '2026-10-31', n: 1234, method: '방법', sources: [{ name: '국토교통부 실거래가', url: 'https://rt.molit.go.kr/' }], limits: ['한계'], changes: [{ date: '2026-11-01', note: '첫 공개' }] };
check('필수 칸 모두 있으면 통과', LB.validate(ok).length === 0, LB.validate(ok));
LB.REQ.forEach(k => { const s = Object.assign({}, ok); delete s[k]; check('필수 칸 빠지면 실패: ' + k, LB.validate(s).length > 0); });
check('빈 배열 출처는 실패', LB.validate(Object.assign({}, ok, { sources: [] })).length > 0);
check('id 형식(대문자·공백) 실패', LB.validate(Object.assign({}, ok, { id: 'Bad Id' })).length > 0);
check('기준일 형식 실패', LB.validate(Object.assign({}, ok, { asof: '2026/10/31' })).length > 0);
check('표본 수 0 실패', LB.validate(Object.assign({}, ok, { n: 0 })).length > 0);
check('출처 javascript: 주소 실패', LB.validate(Object.assign({}, ok, { sources: [{ name: 'x', url: 'javascript:alert(1)' }] })).length > 0);
check('출처가 목록이 아니면 실패(던지지 않음)', LB.validate(Object.assign({}, ok, { sources: { name: 'x' } })).length > 0);
check('수정 이력이 목록이 아니면 실패', LB.validate(Object.assign({}, ok, { changes: { date: '2026-11-01', note: 'x' } })).length > 0);
check('한계가 글자 하나(목록 아님)면 실패', LB.validate(Object.assign({}, ok, { limits: '한계' })).length > 0);
check('잘못된 연구 하나가 목록 전체를 깨지 않음', LB.visible({ studies: [ok, Object.assign({}, ok, { id: 'z-bad', sources: { name: 'x' } }), null] }, false).length === 1);
const b = Object.assign({}, ok, { id: 'b-older', asof: '2026-09-30', changes: [{ date: '2026-10-05', note: '숫자 고침' }] });
const dr = Object.assign({}, ok, { id: 'c-draft', asof: '2026-11-30', status: 'draft' });
const bad = Object.assign({}, ok, { id: 'd-bad', method: '' });
const D = { updated: '2026-11-29', studies: [b, ok, dr, bad] };
check('공개 목록: draft·필수 칸 빠진 연구 제외, 기준일 최근 순', JSON.stringify(LB.visible(D, false).map(s => s.id)) === JSON.stringify(['jeonse-ratio-2026', 'b-older']));
check('미리 보기: draft 포함(맨 앞)', LB.visible(D, true)[0].id === 'c-draft');
check('find: draft 는 공개 화면에서 못 찾음', LB.find(D, 'c-draft', false) === null && LB.find(D, 'c-draft', true).id === 'c-draft');
check('수정 이력 모음: 날짜 최근 순', JSON.stringify(LB.allChanges(D, false).map(c => c.date)) === JSON.stringify(['2026-11-01', '2026-10-05']));
check('빈 목록 문장', /첫 연구를 준비하고 있어요/.test(LB.listHtml({ studies: [] }, false)));
const xss = Object.assign({}, ok, { title: '<img src=x onerror=alert(1)>', summary: '"><script>x</script>' });
const h1 = LB.listHtml({ studies: [xss] }, false, './'), h2 = LB.detailHtml(xss);
check('글자 탈출: 목록·상세에 태그 그대로 안 들어감', !/<img|<script/.test(h1 + h2));
const det = LB.detailHtml(Object.assign({}, ok, { table: { head: ['구', '값'], rows: [['강남구', 1234.5]] }, downloads: [{ label: '표 내려받기(CSV)', href: '../data/x.csv' }, { label: 'bad', href: 'javascript:x' }] }));
['핵심 요약', '분석 방법', '출처', '한계', '수정 이력', '기준일 2026-10-31', '표본 1,234건', '1,234.5', '표 내려받기(CSV)'].forEach(w => check('상세에 있음: ' + w, det.indexOf(w) >= 0));
check('상세: 위험한 내려받기 주소는 빠짐', !/javascript:/.test(det));
check('상세: 투자 권유 아님 안내', /사거나 팔라는 뜻이 아니고/.test(det));

/* ---------- ④ 자료 ---------- */
let S = null; try { S = JSON.parse(read('lab/studies.json')); } catch (e) {}
check('lab/studies.json: JSON 형식 · updated · studies 배열', S && /^\d{4}-\d{2}-\d{2}$/.test(S.updated) && Array.isArray(S.studies));
(S && S.studies || []).forEach(s => check('연구 필수 칸: ' + s.id, LB.validate(s).length === 0, LB.validate(s)));

console.log('lab-test: ' + pass + '개 통과, ' + fail + '개 실패');
process.exit(fail ? 1 : 0);
