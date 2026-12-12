/* 아이디어 ④ 내 집 가치 변화 알림(대표 2026-12-12 07:29 승인) 시험 — assets/home-value-alert.js · 알림 센터 '내 집 변화'
   등록한 내 집만 · 사실 알림만(권유·예측 없음) · 처음 볼 때는 기억만(알림 폭탄 없음) · 기억은 이 기기만(단지 열쇠·해·값·단계 글자)
   실행: node tools/idea-home-value-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }
const H = require('../assets/home-value-alert.js'), AC = require('../assets/alerts-core.js');
const BAD = /(사세요|팔라|기회|추천|오를 거|떨어질 거|지금이 적기)/;
const home = { sd: 's11', code: '11680', dong: '대치동', jibun: '316', apt: '가상아파트', band: '84㎡' }, pid = H.pidOf(home);
const G = { date: '2026-12-12', rows: [{ d: '대치동', j: '316', a: '가상아파트', b: '84㎡', dt: '20261205', p: 250000, f: 12, hi: 1, pm: 240000 }, { d: '대치동', j: '316', a: '다른아파트', b: '84㎡', dt: '20261205', p: 1, f: 1 }] };
const DM = { items: [
  { id: 'rail_x', type: 'line', name: '가상선', stage: '공사 중', stage_at: '2026-10-01', path: [[127.06, 37.50], [127.07, 37.51]] },
  { id: 'rail_far', type: 'line', name: '먼선', stage: '계획', path: [[129.0, 35.1], [129.1, 35.2]] },
  { id: 'dev_h', type: 'area', kind: '환승센터', name: '가상 환승센터', stage: '계획', sgg: ['11680'] },
  { id: 'zone_z', type: 'area', kind: '정비구역', name: '가상 재건축', stage: '조합 설립', sgg: ['11680'] }] };
const XY = { [pid]: [127.062, 37.502] };

/* ① 처음: 거래 알림은 나오고, 공시가격·교통은 기억만 */
let R = H.compute({ homes: [home], AC, data: { g: { 11680: G }, s: {}, gs: { [pid]: { y: 2026, v: 180000 } }, xy: XY, dm: DM }, seen: {} });
check('같은 단지·평형 신고가 알림(다른 단지는 아님)', R.events.length === 1 && R.events[0].k === 'high' && /신고가/.test(R.events[0].t) && R.events[0].name === '가상아파트 84㎡', R.events);
check('처음엔 공시가격·교통 단계는 기억만(알림 없음)', !R.events.some(e => e.k === 'gongsi' || e.k === 'dev') && R.seen.gs[pid].y === 2026 && R.seen.dm.rail_x === '공사 중');
check('근처: 2km 안 노선·같은 구 환승센터만(먼 노선·정비구역 뺌)', R.near.map(x => x.id).sort().join(',') === 'dev_h,rail_x', R.near);
/* ② 다음 해 공시가격 · 교통 단계 바뀜 */
const DM2 = { items: DM.items.map(it => it.id === 'rail_x' ? Object.assign({}, it, { stage: '개통' }) : it) };
R = H.compute({ homes: [home], AC, data: { g: {}, s: {}, gs: { [pid]: { y: 2027, v: 189000 } }, xy: XY, dm: DM2 }, seen: R.seen });
const gs = R.events.find(e => e.k === 'gongsi'), dv = R.events.find(e => e.k === 'dev');
check('공시가격: 작년 → 올해 + 변화율', gs && /18억 원 → 18억 9,000만 원 \(\+5%\)/.test(gs.t) && /올랐어요/.test(gs.t), gs);
check('공시가격 설명: 세금 기준·시세와 다름·알리미', gs && /재산세·종부세 계산 기준/.test(gs.s) && /시세와는 달라요/.test(gs.s));
check('교통: 단계 바뀜 알림(이전 → 지금)', dv && /가상선: '공사 중' → '개통' 단계로 바뀌었어요/.test(dv.t) && /바뀔 수 있어요/.test(dv.s), dv);
check('같은 해·같은 단계는 다시 알리지 않음', H.compute({ homes: [home], AC, data: { gs: { [pid]: { y: 2027, v: 189000 } }, xy: XY, dm: DM2 }, seen: R.seen }).events.length === 0);
check('공시가격이 같으면 알림 없음', H.compute({ homes: [home], AC, data: { gs: { [pid]: { y: 2028, v: 189000 } } }, seen: R.seen }).events.length === 0);
/* ③ 문장 원칙 */
const allTxt = JSON.stringify(R.events) + JSON.stringify(H.compute({ homes: [home], AC, data: { g: { 11680: G } }, seen: {} }).events);
check('권유·예측 말 없음(전세가율 문장도 사실만)', !BAD.test(allTxt));
const GJ = { date: '2026-12-12', rows: [], u: { '대치동|316|가상아파트|84㎡': [0, 0, 82] }, u0: { '대치동|316|가상아파트|84㎡': [0, 0, 75] } };
const je = H.compute({ homes: [home], AC, data: { g: { 11680: GJ } }, seen: {} }).events.filter(e => e.k === 'jeonse');
check('전세가율 변화: 관심 단지 문장 속 "갭 기회" 대신 사실 설명', je.length >= 1 && je.every(e => !/기회/.test(e.s) && /전세 보증금 비율/.test(e.s)), je);
/* ④ 화면 */
check('내 집 없음 → 등록 안내', /내 집 등록하기/.test(H.html({ events: [], near: [] }, { homes: [], base: '/' })));
check('새 소식 없음 → 안내 + 근처 사업 목록', /새로 바뀐 소식이 없어요/.test(H.html({ events: [], near: [{ name: '가상선', stage: '공사 중' }] }, { homes: [home] })) && /가상선\(공사 중\)/.test(H.html({ events: [], near: [{ name: '가상선', stage: '공사 중' }] }, { homes: [home] })));
check('교통 자료 없음 → 자료 준비 중', /자료 준비 중/.test(H.html({ events: [], near: [] }, { homes: [home] })));
check('화면 글 escape', !/<script>/.test(H.html({ events: [{ kind: 'x', t: '<script>', s: '', name: '', src: '' }], near: [] }, { homes: [home] })));
const PG = rd('my/alerts/index.html');
check('알림 센터: 내 집 변화 칸·부품 불러오기(mine-core·gongsi·join-nudge·home-value-alert)', /id="hva"/.test(PG) && /home-value-alert\.js\?v=1/.test(PG) && /mine-core\.js/.test(PG) && /gongsi\.js/.test(PG) && /join-nudge\.js/.test(PG) && /JDJ_HVA\.mount\(\$\('hva'\)/.test(PG));
/* ⑤ 개인정보 */
const SRC = rd('assets/home-value-alert.js');
check('바깥 전송 없음(공개 자료 받기만) · 기억은 이 기기 jdj_hva_seen', !/(sendBeacon|XMLHttpRequest|method:\s*'POST')/.test(SRC) && /const SK = 'jdj_hva_seen'/.test(SRC));
check('통계는 기능 이름·건수만', /jdjStat\('feature_use', \{ feature: 'home_value', n: Math\.min\(R\.events\.length, 10\) \}\)/.test(SRC));
check('가입 한 줄(value_alert)은 내 집이 있을 때만', /root\.JDJ_JOIN && homes\.length \? root\.JDJ_JOIN\.html\('value_alert'/.test(SRC));

console.log(`아이디어 ④ 내 집 가치 변화 알림: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
