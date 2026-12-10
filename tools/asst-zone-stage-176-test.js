/* 재개발 길잡이: 집예보가 아는 정비구역 이름을 말하면 단계를 되묻지 않고 채워 답하기(engine #176 — 되묻기 원칙 '아는 값은 묻지 않기')
   실행: node tools/asst-zone-stage-176-test.js   (바깥 호출 없음, 비용 0원)
   자료: 서울시 정비사업 추진현황(data/redev/zones.json z)의 공개 구역 몇 곳(이름·구·단계만)을 시험용으로 옮겨 씀 */
'use strict';
const G = require('../assets/guide-core.js');
const R = require('./assistant-eval/run.js');
const RD = require('../assets/redev-core.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
const ZS = [
  { id: '11110창신동23606번지일원', g: '11110', gn: '종로구', n: '창신동23-606번지일원', st: 3, sn: '정비구역 지정' },
  { id: '11110수송12', g: '11110', gn: '종로구', n: '수송1-2', st: 6, sn: '건축심의' },
  { id: '11140신당8', g: '11140', gn: '중구', n: '신당8', st: 8, sn: '관리처분인가' },
  { id: '11590본동', g: '11590', gn: '동작구', n: '본동', st: 5, sn: '조합설립인가' },
  { id: 'A영천', g: '11410', gn: '서대문구', n: '영천', st: 7, sn: '사업시행인가' },
  { id: 'B영천', g: '47230', gn: '영천시', n: '영천', st: 4, sn: '추진위원회 승인' },
  { id: '11000신속', g: '11000', gn: '강북구', n: '미아동신속지', st: 1, sn: '신속통합기획 대상지 선정' },
];
const ctx = Object.assign({}, R.ctx, { zones: ZS });
const ex = s => G.extract(s, ctx);
console.log('① 구역 이름 → 단계');
ok(ex('창신동23-606번지일원 재개발 언제 돼요?').stage === '3', '창신동23-606번지일원 → 정비구역 지정(3)');
ok(ex('창신동23606번지일원 재개발 단계 알려줘').stage === '3', '하이픈 없이도');
ok(ex('신당8구역 재개발 지금 어디까지 왔어?').stage === '8', '신당8구역 → 관리처분(8)');
ok(ex('본동 재개발 언제 돼요?').stage === '5', '짧은 이름 + 재개발 → 조합설립(5)');
ok(ex('수송1-2 구역 언제 착공해요?').zone && ex('수송1-2 구역 언제 착공해요?').zone.n === '수송1-2', '수송1-2 구역');
console.log('② 채우지 않을 때');
ok(!ex('본동에 있는 아파트 시세 알려줘').zone, '재개발 말이 없으면 구역으로 읽지 않음');
ok(!ex('신당81구역 재개발 언제?').zone, '신당8 ↛ 신당81');
ok(!ex('영천 재개발 단계 알려줘').zone, '같은 이름 두 곳(구 모름) → 채우지 않음');
ok(ex('서대문구 영천 재개발 단계 알려줘').stage === '7', '구 이름으로 좁힘');
ok(ex('미아동신속지 재개발 언제?').stage == null, '신속통합기획 단계(1·2)는 단계 칸에 넣지 않음');
ok(ex('창신동23-606번지일원 조합설립인가 났대요').stage === '5', '사용자가 말한 단계가 우선');
ok(!G.extract('창신동23-606번지일원 재개발 언제 돼요?', R.ctx).zone, '구역 자료가 없으면 지금처럼');
console.log('③ 길잡이 대화 — 되묻지 않고 답');
const st = G.chatStart('창신동23-606번지일원 재개발 언제 돼요?', R.D, ctx, null);
ok(st.id === 'redev_stage' && st.a.stage === '3' && st.a.zone && st.a.zone.id === '11110창신동23606번지일원', `redev_stage 시작 · 단계 채움 (${st.id}, ${st.a.stage})`);
const q = G.chatNext(st, R.D);
ok(!q || q.key !== 'stage', '단계를 되묻지 않음');
const r = G.solve(R.D.sc.find(x => x.id === 'redev_stage'), st.a, Object.assign({}, R.envOf(), { RD }));
ok(r && /창신동23-606번지일원\(종로구\)은 지금 정비구역 지정 단계예요/.test(r.head || ''), '답 첫 줄에 구역 이름·지금 단계: ' + (r && r.head));
ok(r && r.same && r.same.href === 'villa/z/' + encodeURIComponent('11110창신동23606번지일원') + '/', '구역 화면 바로가기');
ok(r && (r.warn || []).some(w => /토지이음/.test(w)), '자료 시차 안내');
const r2 = G.solve(R.D.sc.find(x => x.id === 'redev_stage'), { stage: '5' }, Object.assign({}, R.envOf(), { RD }));
ok(r2 && /^조합설립인가 단계예요/.test(r2.head) && !r2.same, '구역 없이 단계만 말하면 지금처럼');
console.log(fail ? fail + '개 실패' : '모두 통과');
process.exitCode = fail ? 1 : 0;
