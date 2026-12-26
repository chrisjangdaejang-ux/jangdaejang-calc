/* 필지 화면 토지이용계획(확인서 구성)·300m 거래 기간·표 줄바꿈 — 실행: node tools/parcel-luse-test.js </dev/null
   대표 12/26 22:33 서울시청(세종대로 110): 토지이용계획 한 줄 잘림 · '옆으로 밀면' · 300m 최근 3년 · '지정되지않음' */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../assets/prop-core.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'parcel', 'index.html'), 'utf8');
let pass = 0, fail = 0; const check = (n, c, x) => { if (c) pass++; else { fail++; console.log('  실패:', n, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
/* 서울시청 실제 브이월드 토지이용계획 줄(서버 landAddr 2026-12-26) */
const R = [['대공방어협조구역(위탁고도:77-257m)', '포함'], ['광장', '접함'], ['등록문화유산구역', '저촉'], ['과밀억제권역', '포함'], ['역사문화환경보존지역', '저촉'], ['토지거래계약에관한허가구역', '포함'], ['도로', '저촉'], ['지하도로', '저촉'], ['철도', '저촉'], ['가축사육제한구역', '포함'], ['건축선', '저촉'], ['제1종지구단위계획구역', '포함'], ['공공청사', '포함'], ['가로구역별 최고높이 제한지역', '저촉'], ['중점경관관리구역', '포함'], ['서울도심', '포함'], ['일반상업지역', '포함']].map(x => ({ name: x[0], how: x[1] }));
const G = P.luseGroups(R), names = L => L.map(x => x.name);
check('17줄 모두 셋 중 한 칸에(빠짐 없음)', G.law.length + G.other.length + G.dec.length === 17);
check('국토계획법: 용도지역·지구단위계획·도시계획시설', ['일반상업지역', '제1종지구단위계획구역', '공공청사', '도로', '광장', '철도'].every(n => names(G.law).includes(n)), names(G.law));
check('다른 법령: 대공방어·과밀억제·문화유산·건축선·가로구역 높이', ['대공방어협조구역(위탁고도:77-257m)', '과밀억제권역', '등록문화유산구역', '건축선', '가로구역별 최고높이 제한지역'].every(n => names(G.other).includes(n)), names(G.other));
check('시행령 제9조제4항: 토지거래계약 허가구역', names(G.dec).join() === '토지거래계약에관한허가구역');
check('코드가 있으면 코드 앞자리(UQ)로', P.luseGroups([{ name: '서울도심', how: '포함', code: 'UQS110' }]).law.length === 1 && P.luseGroups([{ name: '도로', how: '저촉', code: 'UBA100' }]).other.length === 1);
/* 300m 거래 기간: 마지막 계약일부터 3개월, 5건 미만이면 1년 */
const doc = { to: '202611', d: ['태평로1가'], u: ['업무'], z: ['일반상업'], e: [[126.978, 37.566, 1, 'm']], b: [], c: [[0, 20261127, 0, 0, 30, 1, 10000, 0]] };
const add = (date) => doc.b.push([0, date, 0, 0, 1000, 300, 500000, 0, 0]);
[20261120, 20261010, 20260601, 20251201, 20230101].forEach(add);
let L = P.nearEst(doc, [126.978, 37.566], 300);
check('3개월 2건(5건 미만) → 최근 1년, 실제 날짜', L.per && L.per.months === 12 && L.per.from === '20251128' && L.per.to === '20261127' && L.length === 4 && !L.some(x => x.date < '20251128'), [L.per, L.length]);
[20261101, 20261102, 20261103].forEach(add);
L = P.nearEst(doc, [126.978, 37.566], 300);
check('3개월 5건 → 최근 3개월(2026.08.28~11.27)', L.per && L.per.months === 3 && L.per.from === '20260828' && L.length === 5, [L.per, L.length]);
/* 화면 */
check('표 안내 "좌우로 밀어"·"옆으로 밀면" 없음, 칸 안 줄바꿈', !/좌우로 밀어|옆으로 밀면 더/.test(html.replace(/\/\*[\s\S]*?\*\//g, '')) && /td\{font-variant-numeric:tabular-nums;white-space:normal/.test(html));
check('휴대폰: 3칸 넘는 표는 줄마다 카드(stk)', /head && head\.length >= 3 \? ' stk'/.test(html) && /\.tw\.stk thead\{display:none\}/.test(html));
check('토지이용계획: 확인서 세 칸 + 확인 도면 + 토지이음 공식 열람·발급 + 참고용 안내', /「국토의 계획 및 이용에 관한 법률」에 따른 지역·지구 등/.test(html) && /다른 법령 등에 따른 지역·지구 등/.test(html) && /「토지이용규제 기본법 시행령」 제9조제4항/.test(html) && /확인 도면/.test(html) && /토지이음에서 공식 확인서 열람·발급/.test(html) && /법적 효력이 없어요/.test(html));
check('토지이용계획을 잘라 보이지 않음(slice 없음)', !/o\.rules\.slice\(/.test(html));
check('용도지역 "지정되지않음" 뺌', /지정되지\\s\*않음/.test(html) && /add\('용도지역', zt\(/.test(html));
check('300m 칸: 기간 이름 + 실제 날짜, "최근 3년" 아님', /NP\.label \+ '\(' \+ dKo\(NP\.from\)/.test(html) && !/300m 안, 최근 3년/.test(html));
check('추정 어려운 건물: 추정·수익률 칸 숨김', /if \(o\.est && !o\.hard\)/.test(html) && /\$\('yieldCalc'\)\.hidden = true/.test(html));
console.log(`parcel-luse: ${pass} 통과, ${fail} 실패`); process.exit(fail ? 1 : 0);
