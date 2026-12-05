/* 조정대상지역 전국 이력표 시험 — 실행: node tools/adj-history-test.js </dev/null
   표: assets/reg-zones.js 의 H(ADJ-HIST 블록) · 판정: R.at(code, 'adj', date, {dong}) · 세금 화면 이름 판정: tax/adjusted-areas.js isAdjusted
   대표 기본값(12/5 12:09): 공식 고시(국토교통부 발표)로 확인된 것만 판정하고, 불확실하면 이유와 함께 되묻기 → 'ask' + adjInfo().why
   ① 표 모양: 출처 키·주소, 날짜 순서, 겹침, v(molit/nts) 값, 이름 ② 경계: 지정일 당일·해제일 전날/당일 ③ 일부 지역(동·읍·면) ④ 원문 미확인 → 'ask'
   ⑤ 서울·경기 본 표는 그대로 ⑥ 세금 화면 이름 판정·도구(양도세) 연결 ⑦ 엔진 reg_zones.py 가 읽는 REG-DATA 블록은 건드리지 않음 */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../assets/reg-zones.js'), A = require('../tax/adjusted-areas.js');
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } }
const at = (c, d, o) => R.at(c, 'adj', d, o);

/* ① 표 모양 */
const H = R.H;
check('이력표가 있음(130줄 안팎)', H && Array.isArray(H.rows) && H.rows.length >= 100, H && H.rows.length);
check('모든 줄의 출처 키가 src 에 있음', H.rows.every(r => H.src[r.s] && (!r.se || H.src[r.se])), H.rows.filter(r => !H.src[r.s] || (r.se && !H.src[r.se])).slice(0, 3));
check('국토교통부 확인(molit) 줄의 지정 출처는 공식 주소(korea.kr·fsc.go.kr)', H.rows.filter(r => r.v === 'molit').every(r => /^https:\/\/www\.(korea\.kr|fsc\.go\.kr)\//.test(H.src[r.s].u)), H.rows.filter(r => r.v === 'molit' && !/korea\.kr|fsc\.go\.kr/.test(H.src[r.s].u)).slice(0, 3));
check('v 는 molit(국토교통부 발표 확인) 또는 nts(국세청 책자만 — 판정 안 함)', H.rows.every(r => r.v === 'molit' || r.v === 'nts'));
check('k 는 all·part·none', H.rows.every(r => ['all', 'part', 'none'].indexOf(r.k) >= 0));
check('일부 지역(part) 줄에는 설명(sub)', H.rows.filter(r => r.k === 'part').every(r => r.sub));
check('기간 f ≤ e, 2017.8.3 ~ 2023.1.4 안', H.rows.every(r => r.f <= r.e && r.f >= '2017-08-03' && r.e <= '2023-01-04'), H.rows.filter(r => !(r.f <= r.e && r.f >= '2017-08-03' && r.e <= '2023-01-04')).slice(0, 3));
{ const by = {}; H.rows.forEach(r => (by[r.c] = by[r.c] || []).push(r));
  const ov = []; Object.keys(by).forEach(c => { const rs = by[c].slice().sort((x, y) => x.f < y.f ? -1 : 1); for (let i = 1; i < rs.length; i++) if (rs[i].f <= rs[i - 1].e) ov.push(c + ' ' + rs[i - 1].f + '~' + rs[i - 1].e + ' / ' + rs[i].f); });
  check('같은 시·군·구 안에서 기간이 겹치지 않음', !ov.length, ov.slice(0, 5)); }
check('모든 코드에 이름(H.names)', H.rows.every(r => H.names[r.c]), H.rows.filter(r => !H.names[r.c]).map(r => r.c));
check('확인일(checked) = 2026-12-05', H.checked === '2026-12-05');
{ const n = H.rows.filter(r => r.v === 'molit' && r.k !== 'none').length, u = H.rows.filter(r => r.v === 'nts' || r.k === 'none').length;
  console.log(`  이력표: ${H.rows.length}줄 · 시·군·구 ${new Set(H.rows.map(r => r.c)).size}곳 · 국토교통부 발표로 확인 ${n}줄 · 미확인(국세청 책자에만·효력일 미확인) ${u}줄`); }

/* ② 경계 — 지정일 당일·해제일 전날/당일 (효력은 0시: 해제일 당일 = 아님) */
const B = [
  ['26350', '2019-11-07', true, '해운대 1차 해제 전날'], ['26350', '2019-11-08', false, '해운대 1차 해제일(2019.11.8 효력)'],
  ['26350', '2020-11-19', 'ask', '해운대 재지정 발표일 — 효력일 원문 미확인'], ['26350', '2020-11-20', true, '해운대 재지정 효력일'],
  ['26350', '2021-03-02', true, '해운대 2021 취득(300문항 cgt-24)'], ['26350', '2022-09-25', true, '해운대 해제 전날'], ['26350', '2022-09-26', false, '해운대 해제일(26일 0시)'],
  ['26230', '2020-12-17', false, '부산진구 지정 전날'], ['26230', '2020-12-18', true, '부산진구 지정일(18일 0시)'],
  ['27260', '2020-11-20', true, '대구 수성 지정'], ['27260', '2022-09-26', false, '대구 수성 해제일'],
  ['27110', '2022-07-04', true, '대구 중구 해제 전날'], ['27110', '2022-07-05', false, '대구 중구 해제일(7.5 0시)'],
  ['30200', '2020-06-18', false, '대전 유성 지정 전날'], ['30200', '2020-06-19', true, '대전 유성 지정일(관보 6.19)'], ['30200', '2022-09-26', false, '대전 유성 해제일'],
  ['31140', '2020-12-18', true, '울산 남구 지정일'], ['12330', '2021-06-01', true, '광주 광산구(전남광주 코드)'], ['29200', '2021-06-01', true, '광주 광산구(옛 코드)'],
  ['52111', '2021-06-01', true, '전주 완산(전북특별자치도 코드)'], ['45111', '2021-06-01', true, '전주 완산(옛 코드)'],
  ['48123', '2020-12-17', false, '창원 성산 지정 전날'], ['48123', '2020-12-18', true, '창원 성산 지정일'], ['48121', '2021-06-01', false, '창원 의창(투기과열만, 조정 지정 없음)'],
  ['41410', '2020-06-19', true, '군포 지정일(본 표에 조정 기간 없던 곳)'], ['41410', '2022-11-13', true, '군포 해제 전날'], ['41410', '2022-11-14', false, '군포 해제일(14일 0시)'],
  ['41273', '2022-07-04', true, '안산 단원 대부도 해제 전날'], ['41220', '2022-09-26', false, '평택 해제일'],
  ['28185', '2020-06-19', true, '인천 연수 지정일'], ['28185', '2022-11-14', false, '인천 연수 해제일'], ['28710', '2021-06-01', false, '인천 강화(제외)'],
  ['41591', '2022-07-04', true, '화성 만세구 서신면 해제 전날'], ['41593', '2019-06-01', false, '화성 효행구 2020.6.19 전(동탄2만 지정)'],
  ['51110', '2021-06-01', false, '강원 춘천(지정된 적 없음)'], ['26110', '2021-06-01', false, '부산 중구(지정된 적 없음)'], ['50110', '2021-06-01', false, '제주시(지정된 적 없음)'],
  ['26350', '2025-01-01', false, '2023.1.5 뒤 지방은 지정 없음'], ['27720', '2021-06-01', false, '대구 군위군(지정된 적 없음)']
];
B.forEach(([c, d, v, nm]) => check(`경계: ${nm} ${c} ${d} → ${v}`, at(c, d) === v, at(c, d)));

/* ③ 일부 지역(동·읍·면) */
const P = [
  ['43113', '2021-01-04', undefined, 'ask', '청주 흥덕 — 동을 모르면 되묻기'], ['43113', '2021-01-04', '복대동', true, '청주 동 지역'], ['43113', '2021-01-04', '강내면 월곡리', false, '청주 강내면(제외)'],
  ['43114', '2021-01-04', '오창읍 양청리', true, '청주 오창읍(지정)'], ['43114', '2021-01-04', '내수읍', false, '청주 내수읍(제외)'],
  ['36110', '2020-03-02', undefined, 'ask', '세종 — 동을 모르면'], ['36110', '2020-03-02', '어진동', true, '세종 예정지역 동'], ['36110', '2020-03-02', '조치원읍', false, '세종 예정지역 밖'], ['36110', '2022-11-14', '어진동', false, '세종 해제일'],
  ['28155', '2020-12-17', '을왕동', true, '영종 을왕동 해제 전날'], ['28155', '2020-12-18', '을왕동', false, '영종 을왕동 해제일'], ['28155', '2020-12-18', '운서동', true, '영종 운서동(유지)'],
  ['41570', '2021-06-01', '통진읍', false, '김포 통진읍(제외)'], ['41570', '2021-06-01', '장기동', true, '김포 장기동'],
  ['41360', '2020-01-01', '다산동', true, '남양주 다산동(2019.11.8 뒤에도 유지)'], ['41360', '2020-01-01', '와부읍', false, '남양주 그 밖(2019.11.8 해제)'],
  ['27710', '2021-06-01', '현풍읍', false, '달성군 현풍읍(제외)'], ['27710', '2021-06-01', '다사읍', 'ask', '달성군 다사읍(제외 목록 밖 읍 — 동이 아니라 되묻기)'],
  ['26710', '2018-10-01', '일광면', true, '기장 일광면(2018.8.28 뒤 유지)'], ['26710', '2018-10-01', '정관읍', false, '기장 정관읍(2018.8.28 해제)'],
  ['41550', '2021-06-01', '죽산면 죽산리', 'ask', '안성 죽산면(일부 리만 제외 — 되묻기)'], ['41630', '2021-06-01', '백석읍', false, '양주 백석읍(2020.12.18 해제)']
];
P.forEach(([c, d, dong, v, nm]) => check(`일부 지역: ${nm}`, at(c, d, dong ? { dong } : undefined) === v, at(c, d, dong ? { dong } : undefined)));

/* ④ 원문 미확인 → 'ask' + 이유 */
[['41287', '2018-03-02', '고양 2019.11.8 전 전체 지정(국세청 책자에만)'], ['41360', '2018-06-01', '남양주 2018년(화도·수동·조안 해제 여부 미확인)'], ['26470', '2018-01-02', '연제구 2017~2018(구 이름은 국세청 책자에만)'],
 ['41250', '2021-10-01', '동두천 2021.8.30 지정(국세청 책자에만)'], ['26230', '2019-03-02', '부산진 2018.12.31 해제일 미확인 구간']].forEach(([c, d, nm]) => {
  const i = R.adjInfo(c, d);
  check(`원문 미확인 → 되묻기: ${nm}`, i.v === 'ask' && /국세청|확인/.test(i.why), i);
});
check('이유 문장: 해운대 2021 → 기간과 국토교통부 발표', /2020\.11\.20부터 2022\.9\.25까지 조정대상지역이었어요\(국토교통부 발표\)/.test(R.adjInfo('26350', '2021-03-02').why), R.adjInfo('26350', '2021-03-02').why);
check('이유 문장: 청주 동을 모를 때 → 일부 지역만', /일부 지역만/.test(R.adjInfo('43113', '2021-01-04').why));
check('이유 출처: 확인된 줄은 정책브리핑 주소', /korea\.kr/.test((R.adjInfo('26350', '2021-03-02').src || {}).u || ''));

/* ⑤ 서울·경기 본 표는 그대로 */
check('서울 강남 2021 → 조정', at('11680', '2021-01-01') === true);
check('서울 노원 2024 → 아님(2023.1.5 해제)', at('11350', '2024-01-01') === false);
check('서울 노원 2025.10.16 → 조정(재지정)', at('11350', '2025-10-16') === true);
check('수원 영통 2018.10 → 일부(광교지구)', at('41117', '2018-10-01') === 'ask');
check('현재 규제지역 목록은 바뀌지 않음(서울 25 + 경기)', R.listAt('adj', '2026-12-05').filter(c => /^11/.test(c)).length === 25);

/* ⑥ 세금 화면 이름 판정·양도세 도구 */
check("이름: '그 밖의 지역'·'해운대구' 2021 → 조정", A.isAdjusted('그 밖의 지역', '해운대구', '2021-03-02') === true);
check("이름이 여럿인 '중구'는 코드 없으면 되묻기, 코드 26110이면 아님", A.isAdjusted('그 밖의 지역', '중구', '2021-03-02') === 'ask' && A.isAdjusted('그 밖의 지역', '중구', '2021-03-02', { code: '26110' }) === false);
check("경기 '군포시' 2021 → 조정(예전엔 '모름')", A.isAdjusted('경기', '군포시', '2021-01-01') === true);
check('info(): 판정 + 이유 + 출처', (() => { const i = A.info('그 밖의 지역', '해운대구', '2021-03-02'); return i.v === true && i.why && i.src && i.src.u; })());
(async () => {
  const TL = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), G = require('../assets/guide-core.js');
  const E = { T, L, ADJ: A, REG: R, G, today: '2026-12-05' };
  const run = args => TL.run({ tool: 'transfer_tax', args: Object.assign({ acqp: 30000, salep: 60000, hh: 1, rs_months: 0 }, args) }, E);
  const a = await run({ acq: '2021-03-02', code: '26350', gu: '해운대구' });
  check('도구: 해운대 2021 취득·거주 0 → 살 때 조정(계산, 되묻지 않음)', a.ok && a.value.acqAdj === true && a.value.total > 0, a);
  check('도구: 가정 줄에 이력표 이유(국토교통부 발표)', a.ok && a.assume.some(x => /국토교통부 발표/.test(x)), a.assume);
  const b = await run({ acq: '2022-09-26', code: '26350', gu: '해운대구' });
  check('도구: 해운대 해제일 당일 취득 → 비과세 0원', b.ok && b.value.total === 0, b.value);
  const c = await run({ acq: '2021-01-04', code: '43113', gu: '청주시 흥덕구' });
  check('도구: 청주 동 모름 → 되묻기(adj) + 이유 줄에 두 경우 금액', !c.ok && c.need[0] === 'adj' && /이걸 여쭤보는 이유: .*일부 지역만.*약 .* 달라져요/.test(c.ask.why), c);
  const d = await run({ acq: '2021-01-04', code: '43113', gu: '청주시 흥덕구', dong: '복대동' });
  check('도구: 청주 복대동(동 지역) → 계산', d.ok && d.value.acqAdj === true, d.value);
  const e = await run({ acq: '2021-01-04', code: '43113', gu: '청주시 흥덕구', acq_adj: 'n' });
  check('도구: 사용자가 아니라고 답하면 그 값으로 계산(비과세)', e.ok && e.value.total === 0 && e.assume.some(x => /말씀하신 대로/.test(x)), e);
  const f = await run({ acq: '2021-03-02', code: '26350', gu: '해운대구', rs_months: undefined });
  check('도구: 산 기간 모름 → 되묻기 + 쭉 살았을 때·안 살았을 때 금액 차이', !f.ok && f.need[0] === 'rs' && /쭉 사셨으면 양도세 .* 안 사셨으면 .* 달라져요/.test(f.ask.why), f);
  const at2 = await TL.run({ tool: 'acq_tax', args: { price: 60000, houses: 2, code: '11680', gu: '강남구' } }, E);
  check('도구: 취득세는 오늘 기준 조정대상지역(강남 → 8% 중과)', at2.ok && at2.value.heavy === true, at2.value);

  /* ⑦ 엔진이 읽는 REG-DATA 블록은 그대로(이력표는 그 밖 블록) */
  const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'reg-zones.js'), 'utf8');
  const m = /\/\*REG-DATA\*\/\s*const D = (.*?);\s*\/\*END-REG-DATA\*\//s.exec(js);
  check('REG-DATA 블록이 JSON 으로 읽힘(엔진 scripts/reg_zones.py 정규식과 같음)', m && (() => { try { return JSON.parse(m[1]).rows.length > 100; } catch (e) { return false; } })());
  check('ADJ-HIST 블록은 REG-DATA 밖', js.indexOf('/*ADJ-HIST*/') > js.indexOf('/*END-REG-DATA*/'));
  console.log(`\n조정대상지역 전국 이력표: ${pass} 통과 · ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
