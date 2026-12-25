/* 대기오염·지하철 승하차·음식점 카페 개업 폐업을 AI 비서·통계 모음에(대표 12/25 10:02 '지금 할 수 있는 일이면 지금 해') — 실행: node tools/air-ride-test.js
   ① 대기: 공공누리 제3유형 — 측정값·등급·측정 시각·측정소 이름이 원자료와 글자까지 같음, 평균·순위 없음, 출처·공공누리 표시 ② 위치 없는 측정소도 이름으로 찾음
   ③ 승하차: 원자료 월 합계 그대로·1년 전 같은 달 ④ 파일이 아직 없으면 숫자 없이 '공개 준비 중' ⑤ 통계 모음 바로 보기(음식점·카페·미세먼지)
   고정 자료: tools/fixtures/air-now-1225.json · subway-ride-1225.json(엔진 living_api 로 12/25 원자료에서 만든 공개 모양 일부) */
'use strict';
const fs = require('fs'), path = require('path');
const TL = require('../assets/assistant-tools.js'), AR = require('../assets/air-ride.js'), SC = require('../assets/stats-catalog.js'), GEO = require('../assets/map-geo.json');
const AIR = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'air-now-1225.json'), 'utf8'));
const RIDE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'subway-ride-1225.json'), 'utf8'));
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };

(async () => {
  const E = { loadAux: async p => p === 'air/now' ? AIR : p === 'subway/ride' ? RIDE : null, geo: async () => GEO };
  const C = AIR.cols, I = k => C.indexOf(k);
  /* ① 가까운 측정소 — 값은 원자료 그대로 */
  const r = await TL.run({ tool: 'public_stats', args: { topic: 'air', code: '11680' } }, E);
  check('air 강남구: 측정소 3곳', r.ok && r.value.rows.length === 3, r);
  const raw = AIR.s.find(x => x[0] === '강남구');
  check('air: 원래 측정값·등급·측정 시각이 글자 그대로', r.ok && r.value.rows.some(x => x[0].indexOf(`강남구(서울, ${raw[I('측정망')]}) ${raw[I('측정 시각')]} — PM10 ${raw[I('PM10')]}㎍/㎥(1시간 등급 ${raw[I('PM10 1시간 등급')]}) · PM2.5 ${raw[I('PM2.5')]}㎍/㎥(1시간 등급 ${raw[I('PM2.5 1시간 등급')]})`) === 0), r.value && r.value.rows);
  check('air: 평균·순위 글 없음·출처·공공누리 제3유형 표시', !/평균 \d|순위|위\)/.test(JSON.stringify(r.value.rows)) && (r.src || []).some(s => /공공누리 제3유형/.test(s.t)) && (r.src || []).some(s => /에어코리아/.test(s.t)) && /바뀔 수 있어요/.test(r.basis[0]), r);
  check("air: '실시간' 말 없음(화면 문구 규칙)", !/실시간/.test(JSON.stringify(r)));
  /* 12/25: 기준 줄 = 보여 준 측정소 줄의 측정 시각(파일 전체 시각 AIR.at 이 아님 — 측정소 줄 05:00 인데 기준 06:00 으로 나가던 것) */
  const shown = (r.value.rows || []).map(x => (/\) (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) —/.exec(x[0]) || [])[1]).filter(Boolean).sort();
  const got = s => AIR.at && AIR.at !== shown[shown.length - 1] ? `${s} · ${AIR.at} 받은 자료` : s;   /* #647: 받은 시각이 측정 시각과 다르면 따로 */
  check('air: 기준 줄 시각 = 측정소 줄 시각(받은 시각이 다르면 따로)', shown.length && (shown[0] === shown[shown.length - 1] ? r.asOf === got(`${shown[0]} 측정`) : r.asOf === got(`${shown[0]} ~ ${shown[shown.length - 1]} 측정(측정소마다 다름)`)), [r.asOf, shown, AIR.at]);
  const AIR2 = Object.assign({}, AIR, { at: '2099-01-01 15:00' }), r9 = await TL.run({ tool: 'public_stats', args: { topic: 'air', code: '11680' } }, Object.assign({}, E, { loadAux: async p => p === 'air/now' ? AIR2 : null }));
  check('air: 자료 받은 시각이 측정 시각과 다르면 측정 시각을 앞에', r9.ok && / 측정(\(측정소마다 다름\))? · 2099-01-01 15:00 받은 자료$/.test(r9.asOf) && r9.asOf.indexOf(shown[0]) === 0, r9.asOf);
  /* ② 위치 없는 측정소도 이름으로 */
  const xr = AIR.s.find(x => x[4] === 'x');
  const r2 = await TL.run({ tool: 'public_stats', args: { topic: 'air', station: xr[0], region: xr[1] } }, E);
  check('air: 위치 미확인 측정소도 이름으로 찾음(값 그대로)', r2.ok && r2.value.rows[0][0].indexOf(`${xr[0]}(${xr[1]}`) === 0 && r2.value.rows[0][0].indexOf(`PM10 ${xr[I('PM10')] == null ? '-' : xr[I('PM10')]}`) > 0, r2);
  /* ③ 승하차 */
  const rr = await TL.run({ tool: 'public_stats', args: { topic: 'ride', station: '강남역' } }, E);
  const v = RIDE.s['강남'][1], ms = RIDE.months, li = ms.length - 1;
  check('ride 강남역: 마지막 달 승차·하차 = 원자료', rr.ok && rr.value.nums[0].v === `승차 ${v[li][0].toLocaleString('ko-KR')}명 · 하차 ${v[li][1].toLocaleString('ko-KR')}명`, rr.value);
  check('ride: 1년 전 같은 달 = 원자료', rr.value.nums[0].s.indexOf(`승차 ${v[li - 12][0].toLocaleString('ko-KR')}명`) > 0, rr.value.nums[0]);
  check('ride: 실린 범위(서울 + 수도권 일부 구간)를 밝힘·출처', /경기·인천/.test(rr.basis[0]) && !/서울 시내 역만/.test(rr.basis[0]) && /열린데이터/.test(rr.src[0].t), rr.basis);
  const rn = await TL.run({ tool: 'public_stats', args: { topic: 'ride', station: '부산역' } }, E);
  check('ride: 없는 역은 숫자 없이', !rn.ok && /열린데이터에 실린 역만/.test(rn.value.note), rn);
  const rq = await TL.run({ tool: 'public_stats', args: { topic: 'ride' } }, E);
  check('ride: 역 이름 없으면 되묻기', !rq.ok && rq.why === 'need', rq);
  /* ④ 파일 아직 없음 */
  const E0 = { loadAux: async () => null, geo: async () => GEO };
  const n1 = await TL.run({ tool: 'public_stats', args: { topic: 'air', code: '11680' } }, E0), n2 = await TL.run({ tool: 'public_stats', args: { topic: 'ride', station: '강남' } }, E0);
  check('공개 전: 숫자 없이 공개 준비 중', !n1.ok && /공개 준비 중/.test(n1.value.head) && !n2.ok && /공개 준비 중/.test(n2.value.head) && !/\d+㎍/.test(JSON.stringify(n1)));
  /* ⑤ 통계 모음 */
  for (const id of ['food', 'air']) { const it = SC.ITEMS.find(i => i.id === id), cl = SC.callOf(id, { code: '11680' }); check(`통계 모음 ${id}: 바로 보기 → public_stats`, it && it.v === id && cl.tool === 'public_stats' && cl.args.topic === id && cl.args.code === '11680' && SC.usable(it, TL.TOOLS)); }
  check('자료 창구 허용 목록에 air/now·subway/ride', require('../assets/asst-data-tools.js').AUX_RE.test('air/now') && require('../assets/asst-data-tools.js').AUX_RE.test('subway/ride'));
  const LG = require('../assets/llm-gateway.js'), d = LG.toolDefs(TL).find(x => x.name === 'public_stats');
  check('public_stats 설명 600자 안·새 주제', d.description.length <= 600 && /air 미세먼지/.test(d.description) && /ride 서울 지하철역/.test(d.description), d.description.length);
  const AH = fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8'), SH = fs.readFileSync(path.join(__dirname, '..', 'assets', 'stats-hub.js'), 'utf8');
  check('비서 화면·통계 모음이 air-ride.js 를 실음', /assets\/air-ride\.js\?v=\d+/.test(AH) && /'air-ride\.js\?v=\d+'/.test(SH));
  console.log(`air-ride(대기오염·지하철 승하차·음식점 카페): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
