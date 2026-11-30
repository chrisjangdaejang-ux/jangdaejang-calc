/* 집예보 연구소(lab/) 자동 확인 — 실행: node tools/lab-test.js </dev/null
   ① 공개(2026-11-29 대표 결정): LAB_ENABLED: true · 목록·방법 검색 허용 · 사이트맵·전체 기능 링크 · 미리 보기 상세(?id=)는 검색 제외 · 공개 연구는 고유 주소 lab/r/<id>/(L-3)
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

/* ---------- ① 공개(2026-11-29 대표 결정) ---------- */
const PAGES = ['lab/index.html', 'lab/r/index.html', 'lab/about/index.html'];
const cfg = read('assets/config.js');
check('config: LAB_ENABLED: true(대표 결정으로 공개)', /\n  LAB_ENABLED: true,/.test(cfg));
PAGES.forEach(p => {
  const h = read(p);
  check(p + ': 스위치를 끄면 준비 중 · ?preview=lab / ?preview=off', /준비 중이에요/.test(h) && /CFG\.LAB_ENABLED === true \|\| preview\(\)/.test(h) && /preview=lab/.test(h) && /preview=off/.test(h));
  check(p + ': config.js·lab-core.js 불러옴', /assets\/config\.js\?v=\d+/.test(h) && /assets\/lab-core\.js\?v=\d+/.test(h));
  check(p + ': ~요 말투(습니다 없음)', !/습니다|합니다/.test(h));
  check(p + ': 투자 권유 없음', !/사세요|추천 매물|수익 보장|투자하세요/.test(h));
});
check('목록·방법 화면은 검색 허용', ['lab/index.html', 'lab/about/index.html'].every(p => !/noindex/.test(read(p))));
check('미리 보기 상세(?id=)는 검색 제외', /noindex/.test(read('lab/r/index.html')));
check('미리 보기 상세: 공개 연구는 고유 주소로 넘김', /location\.replace\('\.\/' \+ s\.id \+ '\/'\)/.test(read('lab/r/index.html')));
const pm = read('sitemaps/pages.xml');
check('사이트맵: lab/ · lab/about/', /\/lab\/<\/loc>/.test(pm) && /\/lab\/about\/<\/loc>/.test(pm) );
check('전체 기능 목록에 연구소 링크', /href="\.\.\/lab\/" data-track="all_lab"/.test(read('all/index.html')));

/* ---------- ①-2 고유 주소(L-3, tools/lab-build.js) ---------- */
const LBD = require('./lab-build.js'), os = require('os');
check('저장소의 연구 페이지·사이트맵이 lab/studies.json 과 같음(다르면 node tools/lab-build.js)', LBD.diff().length === 0, LBD.diff());
{
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'labb-'));
  const cp = p => { fs.mkdirSync(path.dirname(path.join(T, p)), { recursive: true }); fs.copyFileSync(path.join(ROOT, p), path.join(T, p)); };
  ['assets/config.js', 'lab/r/index.html', 'sitemaps/pages.xml'].forEach(cp);
  const base = { summary: '서울 25개 구의 전세가율을 계산했어요.', asof: '2026-10-31', n: 4321, method: '구별 중앙값', sources: [{ name: '국토교통부 실거래가', url: 'https://rt.molit.go.kr/' }], limits: ['표본이 적은 구는 흔들려요'], changes: [{ date: '2026-11-01', note: '첫 공개' }, { date: '2026-11-15', note: '숫자 고침' }], table: { head: ['구', '전세가율(%)'], rows: [['강남구', 48.1]] }, downloads: [{ label: '표(CSV)', href: '../../data/x.csv' }] };
  const st = [Object.assign({ id: 'jeonse-ratio', title: '전세가율 </script><img src=x onerror=alert(1)>' }, base), Object.assign({ id: 'draft-one', title: '미리 보기', status: 'draft' }, base), Object.assign({ id: 'broken', title: 'x' }, base, { method: '' })];
  fs.writeFileSync(path.join(T, 'lab/studies.json'), JSON.stringify({ updated: '2026-11-30', studies: st }));
  fs.mkdirSync(path.join(T, 'lab/r/old-study'), { recursive: true }); fs.writeFileSync(path.join(T, 'lab/r/old-study/index.html'), LBD.MARK + 'old');
  fs.mkdirSync(path.join(T, 'lab/r/hand-made'), { recursive: true }); fs.writeFileSync(path.join(T, 'lab/r/hand-made/index.html'), 'hand');
  check('만들기 전에는 다름으로 나옴', LBD.diff(T).length > 0);
  const P = LBD.apply(T);
  check('공개 연구만 페이지(draft·필수 칸 빠진 연구 제외)', JSON.stringify(P.ids) === '["jeonse-ratio"]' && !fs.existsSync(path.join(T, 'lab/r/draft-one')) && !fs.existsSync(path.join(T, 'lab/r/broken')));
  check('자료에서 빠진 연구 페이지(도구가 만든 것)는 지움 · 손으로 만든 폴더는 그대로', !fs.existsSync(path.join(T, 'lab/r/old-study')) && fs.existsSync(path.join(T, 'lab/r/hand-made/index.html')));
  const H = fs.readFileSync(path.join(T, 'lab/r/jeonse-ratio/index.html'), 'utf8');
  const site = (read('assets/config.js').match(/SITE_URL:\s*'([^']+)'/) || [])[1];
  check('고유 주소: canonical·og:url', H.indexOf('<link rel="canonical" href="' + site + '/lab/r/jeonse-ratio/">') >= 0 && H.indexOf('og:url" content="' + site + '/lab/r/jeonse-ratio/"') >= 0);
  check('고유 주소: 검색 허용(noindex 없음)', !/noindex/.test(H));
  check('고유 주소: 본문을 미리 그려 둠(핵심 요약·방법·출처·한계·수정 이력·표)', ['핵심 요약', '분석 방법', '출처', '한계', '수정 이력', '48.1', '표본 4,321건', '사거나 팔라는 뜻이 아니고'].every(w => H.indexOf(w) >= 0));
  check('고유 주소: 제목 글자 탈출(태그·스크립트 끊기 없음)', !/<img src=x/.test(H) && (H.match(/<\/script>/g) || []).length === (H.match(/<script/g) || []).length);
  const ld = (H.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1];
  let J = null; try { J = JSON.parse(ld); } catch (e) {}
  const g = J && J['@graph'] || [], art = g.find(x => x['@type'] === 'Article'), ds = g.find(x => x['@type'] === 'Dataset');
  check('구조화 자료: JSON-LD 형식 · Article + Dataset', J && J['@context'] === 'https://schema.org' && art && ds);
  check('구조화 자료: 처음 공개일·마지막 수정일(수정 이력에서)', art && art.datePublished === '2026-11-01' && art.dateModified === '2026-11-15');
  check('구조화 자료: 출처·내려받기·측정 항목', ds && ds.isBasedOn[0].url === 'https://rt.molit.go.kr/' && ds.distribution[0].contentUrl === site + '/data/x.csv' && H.indexOf('href="../../../data/x.csv"') >= 0 && JSON.stringify(ds.variableMeasured) === '["전세가율(%)"]');
  check('고유 주소: 공유 미리 보기 그림(공유 버튼은 머리말 공용)', /og:image" content="[^"]+\/assets\/og\/default\.png"/.test(H));
  check('고유 주소: 스위치를 끄면 준비 중', /CFG\.LAB_ENABLED === true \|\| pv/.test(H) && /준비 중이에요/.test(H));
  check('고유 주소: ~요 말투 · 투자 권유 없음', !/습니다|합니다/.test(H) && !/사세요|추천 매물|수익 보장|투자하세요/.test(H));
  check('고유 주소: 화면 파일 판 번호를 상세 화면과 같게', ['assets/config.js', 'assets/lab-core.js', 'assets/aplus.css'].every(f => { const m = read('lab/r/index.html').match(new RegExp(f.replace('.', '\\.') + '\\?v=(\\d+)')); return m && H.indexOf(f + '?v=' + m[1]) >= 0; }));
  const SM = fs.readFileSync(path.join(T, 'sitemaps/pages.xml'), 'utf8');
  check('사이트맵: 공개 연구 주소만(lab/about/ 뒤)', /\/lab\/about\/<\/loc><\/url>\n<url><loc>[^<]+\/lab\/r\/jeonse-ratio\/<\/loc>/.test(SM) && !/draft-one|broken|old-study/.test(SM));
  check('다시 만들면 바뀌는 것 없음', LBD.diff(T).length === 0, LBD.diff(T));
  fs.rmSync(T, { recursive: true, force: true });
}
check('연구 카드 주소: 공개는 r/<id>/, 미리 보기는 r/?id=', LB.href({ id: 'a-b' }) === 'r/a-b/' && LB.href({ id: 'a-b', status: 'draft' }) === 'r/?id=a-b');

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
