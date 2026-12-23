/* 12/23 대표 지시(화면 기능·자료·오류) 회귀 시험 — 매물 가격 확인·내 집 시세·지도 핀 실거래·단지 리포트 PDF
   실행: node tools/screens-1223-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fail = 0, n = 0;
const ok = (c, name) => { n++; if (c) console.log('ok  ' + name); else { fail++; console.log('FAIL ' + name); } };

/* ① 매물 가격 확인: 법정동 맞추기 · 이름이 더 맞는 단지가 있으면 바로 고르지 않기 */
const CK = require('../assets/check-core.js');
[['성수동1가', '성수동', true], ['성수동1가', '성수1가2동', true], ['성수동2가', '성수1가1동', false], ['잠실동', '잠실3동', true], ['목동', '목1동', true],
 ['상계동', '상계10동', true], ['당산동5가', '당산동', true], ['송정동', '성수동', false], ['청담동', '삼성동', false], ['영월읍 하송리', '하송리', true], ['을지로3가', '을지로3가동', true]]
  .forEach(([a, b, e]) => ok(CK.dongHit(a, b) === e, `법정동 맞추기 ${a} ↔ ${b} = ${e}`));
ok(CK.nameCover('삼성래미안', '강변래미안', '당산동') < 0.6 && CK.nameCover('삼성래미안', '당산삼성래미안4차', '당산동5가') === 1, '이름 담김: 삼성래미안 ≠ 강변래미안, = 당산삼성래미안4차');
ok(CK.nameCover('신시가지 7단지', '목동신시가지7', '목동') === 1 && CK.nameCover('주공5단지', '주공아파트 5단지', '잠실동') === 1, '이름 담김: 끝 단지·아파트·동 이름 빼고');
ok(CK.betterNamed('삼성래미안', { key: 1, apt: '강변래미안', dong: '당산동' }, [{ key: 2, apt: '당산삼성래미안4차', dong: '당산동5가' }, { key: 3, apt: '래미안당산1차', dong: '당산동' }]).map(d => d.apt).join() === '당산삼성래미안4차', '당산동 삼성래미안 → 강변래미안을 바로 고르지 않음');
ok(CK.betterNamed('대림이편한세상4차', { key: 1, apt: '청담4차이-편한세상', dong: '청담동' }, [{ key: 2, apt: '청담대림이-편한세상', dong: '청담동' }]).length === 0, '차수가 다르면 더 맞는 단지로 세지 않음(청담 4차 그대로)');
const ck = R('check/index.html');
ok(/CK\.betterNamed\(locationHint\.name, selected, pool\)/.test(ck) && /if \(full\.length\) selected = null;/.test(ck), 'findApt: 더 맞는 단지가 있으면 고르기 풀고 후보 맨 위');
ok(/history\.pushState\(JDJ_BACK\.st\(\{ ckr: 1 \}, '매물 넣기'\)/.test(ck), '결과 화면 ← = 매물 넣기로');

/* ② 내 집 시세: 없는 평형 안내 · 30일 신고 안내 · 직거래 스위치(기본 포함) · 억 자리올림 없음 */
const mine = R('mine/index.html');
ok(/S\.bandMiss = band && !d0\.bands\.some/.test(mine) && /function bandMissNote\(d\)/.test(mine) && /render\(d, map, su\); bandMissNote\(d\);/.test(mine), '없는 평형(?b=) → 안내 카드');
ok(/\{show:10, ar:S\.ar\}/.test(mine), '내 집 시세: 고른 전용면적 칩');
global.window = global; require('../assets/plain-words.js');
ok(/39억 2,705만원 중 약 34억 5,600만원을/.test(global.JDJ_PLAIN.jrText({ jr: 0.12 }, 392705, {}, '서울', null, 1990)), '전세 끼고 사기: 만원 단위(39억 X)');
ok(!/한 채 약 \$\{eok\(/.test(R('assets/narrative.js')), '한 채 값: 억 자리올림 안 씀');

const PS = require('../assets/price-sheet.js');
const mk = (d, a, amt, ty) => ({ date: d, area: a, amt, floor: 5, type: ty || '' });
const M = global.JDJ_MINE || null;
const fakeU = ['11710', '잠실동', '잠실엘스', '84㎡대', 84.8, 6, [], '', '19', 1, [], [[20261123, 84.8, 8, 312000, 0, 0], [20261123, 84.97, 20, 318000, 0, 0], [20261114, 84.88, 21, 320000, 1, 0], [20261111, 84.8, 28, 315000, 0, 0], [20261001, 84.8, 3, 300000, 0, 0], [20260901, 84.97, 7, 305000, 0, 0]]];
let th = '';
try { th = PS.tradesHtml(fakeU, [], { show: 3, fixArea: true }); } catch (e) { th = ''; }
if (th) {
  ok(/class="jps-archips"[^>]*data-jps-ar0="84\.8"/.test(th) && /전용 84\.88㎡ <small>1<\/small>/.test(th), '지도 핀: 전용면적 칩 · 가장 많은 타입(84.8㎡)으로 고정');
  ok(/data-jps-dir checked> 직거래 포함해서 보기 <small>\(1건\)<\/small>/.test(th) && /class="jps-dirrow"|jps-dirrow/.test(th), '직거래 스위치: 기본 포함 + 직거래 줄 표시');
  ok(/계약 뒤 30일/.test(th), '30일 신고 안내');
  const t2 = PS.tradesHtml(fakeU, [], { show: 3 });
  ok(/data-jps-ar0="0"/.test(t2), '지도 밖(fixArea 없음): 칩 기본 전체');
} else ok(false, 'tradesHtml 실행');
const mp = R('map/index.html');
ok(/P\.tradesHtml\(u, IX\.months, \{ show: 5, fixArea: true, kind: hqKind\(\) \}\)/.test(mp) && /function hqKind\(\)/.test(mp), '지도 핀: 전용면적 고정 + 조건 검색 월세·전세 탭');
ok(/data-jps-kind0=/.test(R('assets/price-sheet.js')) && /const k0=w\.dataset\.jpsKind0/.test(R('assets/price-sheet.js')), '실거래 탭: 처음 탭(kind) 열기');

/* ③ 단지 리포트 PDF: 워터마크는 본문 밖 여백에만(가운데 큰 비스듬한 글씨 없음) */
const pdf = R('assets/danji-report-pdf.js');
ok(!/opacity: 0\.045, rotate: PL\.degrees\(32\)/.test(pdf) && /rotate: PL\.degrees\(90\)/.test(pdf) && /x: L \/ 2 \+ ws \* 0\.35/.test(pdf), 'PDF 워터마크: 양쪽 여백 세로 · 본문 위 겹침 없음');
const view = R('premium/view/index.html');
ok(!/font-size:1[0-2](\.\d)?px/.test(view.split('\n').slice(60, 80).join('\n')), '리포트 웹 화면: 글자 13px 이상');

console.log(`\n12/23 화면 기능 시험: ${n - fail}/${n} 통과`);
process.exit(fail ? 1 : 0);
