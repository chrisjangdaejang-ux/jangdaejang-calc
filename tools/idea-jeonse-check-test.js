/* 아이디어 ① 전세 계약 안전 점검 보강(대표 2026-12-12 07:29 승인, 1차) 시험
   - 다음 할 일: 등기부에서 꼭 볼 다섯 가지(regck) · 위반건축물 확인(세움터·정부24, bld)
   - 우리 지역 전세보증 사고 통계 칸(accBox) — 자료 없으면 그리지 않음, 신호등 판정에 넣지 않음
   - 만기 3개월 전 알림(달력 tins) — 갱신 요구 마감일·보증금 돌려받을 날·보증보험, 화면·서버 같은 글
   - 개인정보: 주소·지번·금액을 서버로 보내거나 기기에 새로 남기지 않음 · 권유 말(사세요·기회·추천 상품) 없음
   실행: node tools/idea-jeonse-check-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); } }

const JS = require('../assets/jsafe-core.js');
const CC = require('../assets/cal-core.js');
const BAD = /(사세요|사라|기회|추천\s*상품|이 상품을 받으세요|지금이 적기)/;

/* ① 다음 할 일 */
for (const kind of ['a', 'v', 'o', 'd']) {
  const r = JS.build({ kind, dep: 20000 }, {});
  const ids = r.todo.map(t => t.id);
  check(`${kind}: 등기부(첫 줄)·체크 다섯 가지·위반건축물 순서`, ids[0] === 'reg' && ids.indexOf('regck') > 0 && ids.indexOf('regck') < ids.indexOf('bld') && ids.indexOf('bld') < ids.indexOf('hug'), ids);
  const bld = r.todo.find(t => t.id === 'bld');
  check(`${kind}: 위반건축물 — 세움터 열람·정부24 발급 링크`, bld && bld.href === 'https://www.eais.go.kr/' && bld.ext === 1 && bld.alt && bld.alt.u === 'https://www.gov.kr/' && /위반건축물/.test(bld.s) && /근린생활시설/.test(bld.s));
  check(`${kind}: 만기 알림 안내에 3개월 전`, /3개월 전/.test(r.todo.find(t => t.id === 'alert').s));
  check(`${kind}: 새 글에 권유 말 없음`, r.todo.every(t => !BAD.test(t.t + t.s)));
}
check('등기부 체크 다섯 가지 — 갑구 소유자·압류·신탁, 을구 채권최고액, 잔금 날 재확인', JS.REG_CK.length === 5 && /갑구 소유자/.test(JS.REG_CK[0]) && /압류/.test(JS.REG_CK[1]) && /신탁/.test(JS.REG_CK[2]) && /채권최고액/.test(JS.REG_CK[3]) && /잔금/.test(JS.REG_CK[4]));
const rc = JS.build({ kind: 'v', dep: 1 }, {}).todo.find(t => t.id === 'regck');
check('체크 다섯 가지가 할 일 한 줄에 번호로', rc && /^1\) /.test(rc.s) && /5\) /.test(rc.s) && rc.href === 'jeonse/guard/what/');
check('신호등 판정·항목 수는 그대로(할 일만 늘어남)', JS.build({ kind: 'v', dep: 20000 }, {}).items.every(i => i.id !== 'acc'));

/* ② 우리 지역 전세보증 사고 통계 */
const R0 = { ok: true, value: { area: '강서구', topic: 'jacc', nums: [{ k: '전세보증 사고', v: '1,234건', s: '사고 금액 3,000억 원' }, { k: '사고율(공사 공표)', v: '5.1%' }], say: '주택도시보증공사가 낸 … 사고가 있었다고 그 동네 전세가 모두 위험하다는 뜻은 아니에요.' },
  asOf: '2026년 11월 30일 공표 파일', src: [{ t: '주택도시보증공사 지역별 전세금반환보증 사고현황', url: 'https://www.data.go.kr/x' }] };
const ab = JS.accBox(R0);
check('사고 통계 칸: 제목·숫자·말·출처·참고 문구', ab && ab.t === '우리 지역 전세보증 사고 (강서구)' && ab.nums.length === 2 && /모두 위험하다는 뜻은 아니에요/.test(ab.say) && ab.src.href === 'https://www.data.go.kr/x' && /참고용/.test(ab.note) && ab.asOf);
check('자료 없음·다른 주제·실패면 칸 없음(지어내지 않음)', JS.accBox(null) === null && JS.accBox({ ok: false, why: 'none' }) === null && JS.accBox({ ok: true, value: Object.assign({}, R0.value, { topic: 'hh' }) }) === null && JS.accBox({ ok: true, value: Object.assign({}, R0.value, { nums: [] }) }) === null);
check('http 출처 주소는 링크로 쓰지 않음', JS.accBox(Object.assign({}, R0, { src: [{ t: 'x', url: 'javascript:alert(1)' }] })).src === null);
check('사고 통계 칸 글에 권유 말 없음', !BAD.test(ab.t + ab.say + ab.note));

/* ③ 화면 연결 */
const PG = rd('jeonse/safety/index.html');
check('화면: region-stats-core 불러옴 · jsafe-core v5', /region-stats-core\.js\?v=\d+/.test(PG) && /jsafe-core\.js\?v=5/.test(PG));
check('화면: 시·군·구 코드만으로 묻고(금액 안 씀), 칸은 escape', /JDJ_RSTAT\.query\(\{ topic: 'jacc', code: S\.code, name: sggName\(S\.code\) \}\)/.test(PG) && /esc\(ab\.say\)/.test(PG) && /my !== RUNNING/.test(PG));
check('화면: 사고 칸은 결과 영역 안(신호등 아래)', PG.indexOf("JS.accBox(") > PG.indexOf('DG.mount($(\'res\')') && PG.indexOf("JS.accBox(") < PG.indexOf("JDJ_PRODUCTS.briefCard('free_jeonse'"));

/* ④ 만기 3개월 전 알림(달력) — 등록한 계약만 */
const home = (cal) => [{ key: '11500|화곡동||가상|60㎡ 이하', name: '가상', cal }];
const ev = CC.events(home({ t: 'jeonse', cs: '2026-12-01', ce: '2028-12-01' }), '2026-12-12', { ahead: 800 });
const t3 = ev.find(e => e.k === 'tins');
check('3개월 전 알림 날짜·제목', t3 && t3.d === '2028-09-01' && /만기 3개월 전/.test(t3.t), t3);
check('3개월 전 알림: 갱신 요구 마감일(2개월 전)·보증금 돌려받을 날·전세 안전 점검·보증보험', t3 && /2028년 10월 1일/.test(t3.s) && /보증금을 돌려받을 날짜/.test(t3.s) && /전세 안전 점검/.test(t3.s) && /보증보험/.test(t3.s) && !BAD.test(t3.s));
check('월세 계약도 3개월 전 알림', CC.events(home({ t: 'wolse', cs: '2026-12-01', ce: '2028-06-30' }), '2026-12-12', { ahead: 800 }).some(e => e.k === 'tins' && e.d === '2028-03-30'));
check('만기일을 넣지 않으면 알림 없음 · 자가는 알림 없음', !CC.events(home({ t: 'jeonse', cs: '2026-12-01' }), '2026-12-12', { ahead: 800 }).some(e => e.k === 'tins') && !CC.events(home({ t: 'own', acq: '2026-01-02' }), '2026-12-12', { ahead: 800 }).some(e => e.k === 'tins'));
check('출처: HUG·주택임대차보호법(갱신요구권)', JSON.stringify(CC.RULES.tins.src) === JSON.stringify(['hug', 'renew']));
const GS = rd('tools/agent-backend.gs');
const blk = s => s.slice(s.indexOf('/* CAL-CORE BEGIN'), s.indexOf('/* CAL-CORE END'));
check('서버 달력 메일과 화면 같은 글(CAL-CORE 블록 동일)', blk(GS) === blk(rd('assets/cal-core.js')) && /만기 3개월 전 — 갱신·이사 결정과 보증보험 확인/.test(blk(GS)));
check('서버 요약 한 줄(전세 안전 점검 3개월 알림)', /const SERVER_VERSION = 'v[1-9]\d\d';/.test(GS) && /변경 요약 한 줄\(대표 2026-12-12 07:29 승인 '전세 계약 안전 점검'\)/.test(GS));

/* ⑤ 내 비서(길잡이 보증금 걱정) 답에도 위반건축물 한 줄 */
const GC = rd('assets/guide-core.js');
check('보증금 걱정 답: 건축물대장 위반건축물 확인', /건축물대장\(세움터 무료 열람·정부24 발급\)에 \\'위반건축물\\' 표시가 없는지/.test(GC));

/* ⑥ 개인정보 — 새 코드가 주소·금액을 보내거나 남기지 않음 */
const jsrc = rd('assets/jsafe-core.js');
const accSrc = jsrc.slice(jsrc.indexOf('function accBox'), jsrc.indexOf('/* ---------- 한 장 리포트'));
check('accBox: 바깥 전송·저장 없음', !/(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon)/.test(accSrc));
const pgAcc = PG.slice(PG.indexOf('우리 지역 전세보증 사고 통계'), PG.indexOf("JDJ_PRODUCTS.briefCard('free_jeonse'"));
check('화면 사고 칸: 저장·통계 전송에 주소·금액 없음', !/(localStorage|sessionStorage|jdjStat|sendBeacon|\$\('dep'\)|\$\('sen'\))/.test(pgAcc));

console.log(`아이디어 ① 전세 계약 안전 점검: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
