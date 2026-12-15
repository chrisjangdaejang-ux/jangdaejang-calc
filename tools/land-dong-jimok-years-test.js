// node tools/land-dong-jimok-years-test.js — 토지 지목별 연도 건수의 기간·범위 표시(12/15 실제 AI 시험 S13881 '토지 상속인' 10/28)
// 1) 읍·면·동 지목별 연도 건수(엔진 land_feed.py e[읍면동].y)가 있으면 '확인 안 됨'으로 끝내지 않음
// 2) 올해 연도 건수는 '1~N월 잠정 누계', 지분 거래를 뺀 일반 거래라는 점을 근거에 밝힘
// 3) '임야·논밭 등' 월별 건수를 농지 건수로 부르지 않게 근거에 밝힘
'use strict';
const assert = require('node:assert/strict');
const V = require('../assets/volume-core');
const A = require('../assets/asst-volume');
const base = require('./fixtures/land-volume.json');
const F = JSON.parse(JSON.stringify(base));
F['36110'].e['장군면'].y = { 임야: [[2024, 40, 1], [2025, 35, 1], [2026, 20, 1]], 전: [[2025, 12, 1], [2026, 9, 1]], 답: [[2025, 5, 1], [2026, 4, 1]], 과수원: [[2026, 1, 1]] };
const E = { G: require('../assets/guide-core'), ctx: require('./guide-eval/ctx.json'), VOL: V };
let pass = 0;
const ok = (c, m) => { assert.ok(c, m); pass++; };
(async () => {
  V.setFetch(async url => F[url.split('/').pop().split('.')[0]] || null);
  // 읍·면 + 지목: 자료가 있으면 숫자로 답함
  const a = await A.answer('세종시 장군면 임야 거래량', E);
  ok(/장군면.*임야.*2026년 1~11월 20건/.test(a.say), 'dong 임야 올해 잠정 누계: ' + a.say);
  ok(/2025년 한 해는 35건/.test(a.say) && /바로 비교할 수는 없어요/.test(a.say), '전년 연간과 기간 다름 표시: ' + a.say);
  ok(/일반 거래/.test(a.say), '지분 뺀 일반 거래 표시');
  ok(!/143건|557건/.test(JSON.stringify([a.card, a.hy])), '시 전체 숫자를 읍 숫자로 쓰지 않음');
  // 도구 근거: 농지(farm) + 읍면
  const r = await V.query({ kind: 'land', code: '36110', dong: '장군면', jimok: 'farm', months: 12 });
  ok(r.ok, 'query ok');
  ok(JSON.stringify(r.value.dongYears) === JSON.stringify([{ y: 2025, n: 17, part: 0 }, { y: 2026, n: 14, part: 11 }]), '읍 농지 = 전+답+과수원 연도 합: ' + JSON.stringify(r.value.dongYears));
  const B = r.basis.join('\n');
  ok(/장군면 농지\(밭·논·과수원\) 연도별 일반 거래\(지분 거래 뺌\): 2025년 17건 · 2026년 1~11월\(11월은 신고 중 잠정\) 14건/.test(B), '읍 농지 근거 줄:\n' + B);
  ok(/전년 같은 기간\(1~N월\) 비교는 할 수 없고/.test(B), '같은 기간 비교 불가 안내');
  if (r.value.rural) ok(/농지\(밭·논·과수원\)만 센 숫자가 아님/.test(B), "'임야·논밭 등'을 농지로 부르지 않게 밝힘");
  // 시 전체 임야(기존 기대 유지 + 잠정 누계 표기)
  const c = await A.answer('세종시 최근 3개월 임야 거래량', E);
  ok(/2026년 1~11월 143건/.test(c.say) && /2025년 한 해는 246건/.test(c.say), '시 임야: ' + c.say);
  // 읍면 지목 자료가 없는 파일(원래 발췌본)은 그대로 '확인 안 됨'
  V.setFetch(async url => base[url.split('/').pop().split('.')[0]] || null);
  const V2 = require('../assets/volume-core');
  const d = await A.answer('세종시 장군면 임야 거래량', { ...E, VOL: V2 });
  ok(/확인/.test(d.say) && !/\d+건/.test(d.say), '자료 없으면 숫자 없이 확인 불가: ' + d.say);
  console.log(`land-dong-jimok-years-test: ${pass} pass`);
})().catch(err => { console.error(err.message || err); process.exitCode = 1; });
