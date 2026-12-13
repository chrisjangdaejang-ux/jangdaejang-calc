/* 내 단지 블록 1차(대표 12/13 08:45) 회귀 — node tools/asst-mydj-test.js
   기기 안에서만 계산(관심 단지를 서버로 보내지 않음) · 이번 주(지난 7일 공개분) 매매·전월세 · 없으면 '이번 주 새 거래 없음' · 기록은 기기 안 키 하나(7일) */
'use strict';
const fs = require('fs'), path = require('path'), A = require('../assets/assistant-core.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const D1 = { code: '11650', dong: '반포동', apt: '가단지', band: '84' }, D2 = { code: '11680', dong: '대치동', apt: '나단지', band: '' };
const S1 = { g: '11650', date: '2026-12-13', trades: [{ a: '가단지', b: '84', d: '반포동', dt: '20261201', p: 300000, f: 12, dr: -0.05, m2: 320000 }, { a: '다른단지', b: '84', d: '반포동', dt: '20261202', p: 100000, f: 3 }],
  rents: [{ a: '가단지', b: '84', d: '반포동', dt: '20261205', dep: 120000, mo: 0, pre: 110000 }] };
const S2 = { g: '11680', date: '2026-12-13', trades: [], rents: [] };
let r = A.myWeek([D1, D2], { 11650: S1, 11680: S2 }, {}, '2026-12-13');
check('블록: 단지마다 한 줄', r.card && r.card.list.length === 2 && r.card.kind === 'mydj', r.card);
check('매매: 건수·최근 값·계약일·층·2년 최고 대비', /^가단지 84 · 매매 1건 · 최근 30억 원\(12\/1 12층\) · 최근 2년 최고 32억 원보다/.test(r.card.list[0]), r.card.list[0]);
check('전월세: 건수·전세·갱신 전', /전월세 1건 · 최근 전세 12억 원\(갱신 전 11억 원\)/.test(r.card.list[0]));
check('다른 단지 거래는 섞지 않음', !/10억/.test(r.card.list.join(' ')));
check('거래 없으면 이번 주 새 거래 없음', r.card.list[1] === '나단지 · 이번 주 새 거래 없음', r.card.list[1]);
const h1 = r.hist; r = A.myWeek([D1], { 11650: S1 }, h1, '2026-12-13');
check('같은 자료를 다시 받아도 두 번 세지 않음', /매매 1건/.test(r.card.list[0]));
r = A.myWeek([D1], { 11650: Object.assign({}, S1, { date: '2026-12-15', trades: [{ a: '가단지', b: '84', d: '반포동', dt: '20261210', p: 310000, f: 7 }], rents: [] }) }, r.hist, '2026-12-15');
check('이틀 뒤 새 거래: 지난 7일 합쳐 2건·최근 값은 새 거래', /매매 2건 · 최근 31억 원\(12\/10 7층\)/.test(r.card.list[0]), r.card.list[0]);
r = A.myWeek([D1], {}, r.hist, '2026-12-23');
check('7일 지나면 기록에서 빠짐 + 오늘 자료 없으면 확인 중', r.card.list[0] === '가단지 84 · 오늘 자료 확인 중', r.card.list[0]);
check('단지가 없으면 블록 없음', A.myWeek([], {}, {}, '2026-12-13').card === null);
check('5곳까지만', A.myWeek([1, 2, 3, 4, 5, 6, 7].map(i => ({ code: '11650', apt: '단지' + i })), { 11650: S2 }, {}, '2026-12-13').card.list.length === 5);
check('설명: 기기 안 계산·서버로 보내지 않음·매물 아님', /이 기기에서 모아 계산/.test(r.card.body) && /서버로 보내지 않아요/.test(r.card.body) && /매물 값은 아니에요/.test(r.card.body));
const page = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8');
const blk = page.slice(page.indexOf('/* 내 단지 블록(대표 12/13'), page.indexOf('/* 내 단지 블록(대표 12/13') + 900);
check('화면: 내 단지 블록 연결·기기 안 키 하나·서버 요청 없음', /A\.myWeek\(/.test(blk) && /jdj_mydj_wk/.test(blk) && !/fetch\(|sendBeacon|XMLHttpRequest/.test(blk), blk.slice(0, 200));
check('화면: 꼬리표 내 단지 · 줄은 접지 않음', /mydj: \['k-my', '내 단지'\]/.test(page) && /m\.kind === 'mydj' && m\.list && m\.list\.length \? '<ul class="tbl mydj">/.test(page));
console.log(`asst-mydj(내 단지 블록): ${ok} 통과 · ${bad} 실패`);
if (bad) process.exitCode = 1;
