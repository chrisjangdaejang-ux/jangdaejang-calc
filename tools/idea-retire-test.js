/* 아이디어 ⑧ 은퇴 후 살 곳 비교(대표 2026-12-12 07:29 승인) 시험 — assets/retire-compare.js · retire/
   실행: node tools/idea-retire-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const RC = require('../assets/retire-compare.js');
const BAD = /(사세요|가세요|추천|기회|오를)/;
const P = { sd: 's11', code: '11680', dong: '대치동', jibun: '316', apt: '가상아파트', band: '84㎡' };
const U = { h: [42, '가상종합병원', 850], p: [2, 5, '가상공원', 320], m: [1, '가상마트(대형마트)', 600] };
let r = RC.row(P, { v: 80000, y: 2026 }, U, 60);
check('주택연금: 공시가격 12억 이하 + 만 60세 → 기준 맞음', r.cells.pen.v === '나이·공시가격 기준 맞음' && r.cells.pen.lv === 'g' && /8억 원\(2026년\)/.test(r.cells.pen.s) && /합산/.test(r.cells.pen.s));
check('주택연금: 만 50세 → 만 55세부터', RC.row(P, { v: 80000, y: 2026 }, U, 50).cells.pen.v === '만 55세부터');
check('주택연금: 나이 안 넣으면 공시가격만', RC.row(P, { v: 80000, y: 2026 }, U, '').cells.pen.v === '공시가격 기준 맞음');
check('주택연금: 12억 넘으면 넘음', RC.row(P, { v: 180000, y: 2026 }, U, 60).cells.pen.v === '공시가격 12억 원 넘음');
check('기준 숫자: 만 55세·12억 원(주택금융공사)', RC.PEN_AGE === 55 && RC.PEN_CAP === 120000);
check('병원·공원·장보기: 자료 그대로(직선 거리)', r.cells.hos.v === '병·의원 42곳(1km)' && /가상종합병원 850m/.test(r.cells.hos.s) && r.cells.park.v === '공원 5곳(1km)' && /가상공원 320m/.test(r.cells.park.s) && /가상마트\(대형마트\) 600m/.test(r.cells.mart.s));
r = RC.row(P, null, null, 60);
check('자료 없으면 "자료 없음"(지어내지 않음)', r.cells.pen.v === '자료 없음' && r.cells.hos.v === '자료 없음' && r.cells.park.v === '자료 없음');
check('실버타운: 자료 준비 중', r.cells.silver.v === '자료 준비 중');
const h = RC.html([RC.row(P, { v: 80000, y: 2026 }, U, 60)]);
check('화면: 직선 거리·주택금융공사 조회 안내·권유 없음', /직선 거리/.test(h) && /hf\.go\.kr/.test(h) && /특정 지역을 권하지 않아요/.test(h) && !BAD.test(h.replace('권하지 않아요', '')));
check('비교할 곳 없음 안내', /비교할 곳이 없어요/.test(RC.html([])));
check('escape', !/<b><script>/.test(RC.html([RC.row(Object.assign({}, P, { apt: '<script>' }), null, null)])));
const PG = rd('retire/index.html');
check('화면: 세 곳까지·나이는 이 기기에서만·부품', /on\.size < 3/.test(PG) && /이 기기에서만 써요/.test(PG) && /retire-compare\.js\?v=1/.test(PG) && /life-view\.js/.test(PG) && /gongsi\.js/.test(PG));
check('화면: 바깥 전송 없음(통계는 기능 이름·곳 수만)', !/(sendBeacon|method:\s*'POST'|XMLHttpRequest)/.test(PG) && /jdjStat\('feature_use', \{ feature: 'retire_compare', n: Math\.min\(rows\.length, 10\) \}\)/.test(PG));
check('전체 메뉴에서 들어가기', /href="\.\.\/retire\/" data-track="all_retire"/.test(rd('all/index.html')));
console.log(`아이디어 ⑧ 은퇴 후 살 곳 비교: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
