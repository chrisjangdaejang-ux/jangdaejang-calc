/* 화면 실사용 시험 도구가 '바로 그 물건'만 통과로 세는지 — node tools/sweep-identity-1229-test.js
   12/29 ChatGPT 검증 #964(빌라)·#968(전월세)·#969(대출): 다른 동·다른 건물을 눌러도 통과로 세던 반례 */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), ID = require('./page-sweep/identity.js');
let ok = 0; const T = (n, f) => { f(); ok++; };
const c = (nm, sub) => ({ nm, sub });
T('영광빌라(3동)이 후보 12개 밖 → 미판정', () => { const r = ID.pickOne([c('영광빌라(7동)', '역북동 · 2001년'), c('영광빌라(1동)', '역북동 · 2001년')], { nm: '영광빌라(3동)', dong: '역북동', year: 2001 }, []); assert(r.skip && r.i == null); });
T('행복빌라(102-4)와 (101-3)은 화면 이름이 같음 → 미판정', () => { const rows = [{ n: '행복빌라(102-4)', d: '중동', y: 1999 }, { n: '행복빌라(101-3)', d: '중동', y: 1999 }].map(u => ({ nm: ID.bldLabel(u), dong: u.d, year: u.y })); assert.strictEqual(rows[0].nm, '행복빌라'); assert(ID.pickOne([c('행복빌라', '중동 · 1999년'), c('행복빌라', '중동 · 1999년')], rows[0], rows).skip); assert(ID.pickOne([c('행복빌라', '중동 · 1999년')], rows[0], rows).skip, '후보가 하나만 보여도 자료에 쌍둥이가 있으면 미판정'); });
T('한빛: 다른 동은 고르지 않음', () => { const rows = [{ nm: '한빛', dong: '삼동' }, { nm: '한빛', dong: '고천동' }]; assert.strictEqual(ID.pickOne([c('한빛', '고천동 · 2000년'), c('한빛', '삼동 · 2000년')], rows[0], rows).i, 1); assert(ID.pickOne([c('한빛', '고천동 · 2000년')], rows[0], rows).skip); });
T('연도로 가려지면 고름', () => { const rows = [{ nm: '대성', dong: '중동', year: 1999 }, { nm: '대성', dong: '중동', year: 2005 }]; assert.strictEqual(ID.pickOne([c('대성', '중동 · 1999년 · 최근'), c('대성', '중동 · 2005년 · 최근')], rows[1], rows).i, 1); });
T('아예 다른 이름뿐이면 실패(없음)', () => assert(ID.pickOne([c('무지개', '중동')], { nm: '한빛', dong: '중동' }, []).none));
T('숨은 글자·띄어쓰기 무시', () => assert.strictEqual(ID.pickOne([c('영광 빌라\u2060(3동)', '역북동')], { nm: '영광빌라(3동)', dong: '역북동' }, []).i, 0));
/* 대출: 실제 거제 자료에서 나온 반례 꼴 */
const U = [['48310', '장평동', '덕산아내1차', '84㎡대', 85, 9, null, 0, '143'], ['48310', '아주동', '덕산아내1차', '84㎡대', 85, 5, null, 0, '1682'], ['48310', '양정동', '거제아이파크', '99㎡대', 102.9, 7, null, 0, '977'], ['48310', '양정동', '거제아이파크', '84㎡대', 84.9, 30, null, 0, '977'], ['48310', '양정동', '거제아이파크2차', '99㎡대', 102.9, 7, null, 0, '980']];
const L = i => ({ i: String(i), t: `${U[i][2]} · ${U[i][3]} ${U[i][1]} · 전용 ${U[i][4]}\u2060㎡ · 최근 시세 1억` });
const w = i => ({ apt: U[i][2], dong: U[i][1], jibun: U[i][8], area: U[i][4] });
T('다른 동 같은 이름이 앞이어도 그 동을 고름', () => assert.strictEqual(ID.pickLoan([L(0), L(1)], w(1), U).hit.i, '1'));
T('다른 동만 보이면 미판정', () => assert(ID.pickLoan([L(0)], w(1), U).skip));
T('102.9㎡가 없으면 84㎡를 고르지 않고 미판정', () => assert(ID.pickLoan([L(3)], w(2), U).skip));
T('2차가 앞이어도 정확한 단지', () => assert.strictEqual(ID.pickLoan([L(4), L(3), L(2)], w(2), U).hit.i, '2'));
T('NBSP 가 끼어도 그 평형', () => assert.strictEqual(ID.pickLoan([L(3), { i: '2', t: L(2).t.replace('전용 ', '전용\u00a0') }], w(2), U).hit.i, '2'));
T('후보 전혀 없음', () => assert(ID.pickLoan([], w(2), U).none));
/* 전월세 */
T('지번까지 같아야', () => { assert.strictEqual(ID.pickKey([{ k: '50110|도남동|1|수선화' }, { k: '50110|도남동|70|수선화' }], { key: '50110|도남동|70|수선화', apt: '수선화' }).i, 1); assert(ID.pickKey([{ k: '50110|도남동|1|수선화' }], { key: '50110|도남동|70|수선화', apt: '수선화' }).skip); assert(ID.pickKey([], { key: 'x', apt: 'y' }).none); });
T('카드 제목·동·지번', () => { const x = { apt: '수선화(70)1차', dong: '도남동', jibun: '70', sido: '제주특별자치도', sidoShort: '제주', gu: '제주시' }; assert(ID.cardIs({ title: '수선화(70)1차', loc: '아파트 · 제주 제주시 도남동 70 · 2001년' }, x).ok); assert(ID.cardIs({ title: '수선화(70)2차', loc: '제주 제주시 도남동 70' }, x).bad); assert(ID.cardIs({ title: '수선화(70)1차', loc: '제주 제주시 이도동 70' }, x).bad); assert(ID.cardIs({ title: '수선화(70)1차', loc: '제주 제주시 도남동 81' }, x).bad); assert(ID.cardIs({}, x).skip); });
/* 12/29 ChatGPT 검증 #975: 글자 일부만 맞아도 같은 물건으로 보던 것 */
T('고삼동은 삼동이 아님', () => { const rows = [{ nm: '한빛', dong: '삼동', year: 2000 }, { nm: '한빛', dong: '고삼동', year: 2000 }]; const r = ID.pickOne([c('한빛', '고삼동 · 2000년')], rows[0], rows); assert(r.i == null && r.skip); assert.strictEqual(ID.pickOne([c('한빛', '의왕시 삼동 · 2000년 준공')], rows[0], rows).i, 0); });
T('연도를 모르는 쌍둥이는 미판정', () => { const rows = [{ nm: '한빛', dong: '삼동', year: '' }, { nm: '한빛', dong: '삼동', year: 2000 }]; assert(ID.pickOne([c('한빛', '삼동 · 2000년')], rows[0], rows).skip); assert(ID.pickOne([c('한빛', '삼동 · 2000년')], rows[1], rows).skip); });
T('시·도가 다르면 찾아냄', () => { const L = [{ name: '서울특별시', short: '서울' }, { name: '대전광역시', short: '대전' }]; assert.strictEqual(ID.otherSido('✓ 주소·법정동 일치 (서울 중구 목동)', '대전광역시', L), '서울특별시'); assert.strictEqual(ID.otherSido('✓ 주소·법정동 일치 (대전 중구 목동)', '대전광역시', L), ''); assert.strictEqual(ID.otherSido('(중구 목동)', '대전광역시', L), ''); });
T('면·리 두 낱말 주소', () => assert.strictEqual(ID.pickOne([c('밀라움', '음성군 맹동면 두성리 · 2017년 준공')], { nm: '밀라움', dong: '맹동면 두성리', year: 2017 }, []).i, 0));
T('아파트 주소 표시', () => assert.strictEqual(ID.pickOne([c('은하수', '✓ 주소·법정동 일치 (서구 둔산동)')], { nm: '은하수', dong: '둔산동' }, []).i, 0));
T('지번 700·70-1·170 은 70이 아님', () => { const x = { apt: '수선화', dong: '도남동', jibun: '70', sido: '제주특별자치도', sidoShort: '제주', gu: '제주시' }; for (const l of ['대구 서구 도남동 70', '제주 서귀포시 도남동 70', '제주특별자치도 서귀포시 도남동 70']) assert(ID.cardIs({ title: '수선화', loc: '아파트 · ' + l + ' · 2001년' }, x).bad, l); assert(ID.cardIs({ title: '수선화', loc: '아파트 · 제주특별자치도 제주시 도남동 70' }, x).ok); assert(ID.cardIs({ title: '수선화', loc: '제주 제주시 도남동 70' }, { apt: '수선화', dong: '도남동', jibun: '70' }).skip); for (const j of ['700', '70-1', '170', '7', '71']) assert(ID.cardIs({ title: '수선화', loc: `아파트 · 제주 제주시 도남동 ${j} · 2001년` }, x).bad, j); assert(ID.cardIs({ title: '수선화', loc: '아파트 · 제주 제주시 도남동 70 · 2001년' }, x).ok); assert(ID.cardIs({ title: '수선화', loc: '제주 제주시 도남동 70' }, x).ok); assert(ID.cardIs({ title: '수선화', loc: '제주시 신도남동 70' }, x).bad); });
T('대출: 고삼동·이름 뒤 글자', () => { const V = [['1', '고삼동', '한빛', '84㎡대', 84, 1, null, 0, '1'], ['1', '삼동', '한빛', '84㎡대', 84, 1, null, 0, '1']]; const t = i => ({ i: String(i), t: `한빛 · 84㎡대 ${V[i][1]} · 전용 84㎡ · 최근` }); assert(ID.pickLoan([t(0)], { apt: '한빛', dong: '삼동', jibun: '1', area: 84 }, V).skip); assert.strictEqual(ID.pickLoan([t(0), t(1)], { apt: '한빛', dong: '삼동', jibun: '1', area: 84 }, V).hit.i, '1'); });
/* 도구가 이 판정을 쓰고 느슨한 옛 고르기가 남아 있지 않음 */
const rd = f => fs.readFileSync(path.join(__dirname, 'page-sweep', f), 'utf8');
T('도구 연결', () => { assert(/ID\.pickOne/.test(rd('check-kinds-sweep.js')) && !/norm\(c\)\.includes/.test(rd('check-kinds-sweep.js'))); assert(/ID\.pickLoan/.test(rd('loan-sweep.js')) && !/\|\| items\.find/.test(rd('loan-sweep.js'))); assert(/ID\.pickKey/.test(rd('jeonse-sweep.js')) && /ID\.cardIs/.test(rd('jeonse-sweep.js')) && !/slice\(0, 4\)\) < 0/.test(rd('jeonse-sweep.js'))); for (const f of ['check-kinds-sweep.js', 'loan-sweep.js', 'jeonse-sweep.js']) assert(/미판정 \$\{skip\.length\}/.test(rd(f)), f); });
console.log(`시험 도구 물건 판정: 통과 ${ok} · 실패 0`);
