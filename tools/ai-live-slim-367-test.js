/* engine #367(12/19 ChatGPT 05:33 근거): 채점에 넘기는 도구 결과가 1500자 글자 자르기로 JSON 이 깨져 basis 숫자(농지 2025년 1245·2026년 1~11월 1192)가
   채점 AI 에 안 가던 문제 — slim 은 늘 올바른 JSON·길이 상한·근거 먼저·줄였으면 cut 표시. 실행: node tools/ai-live-slim-367-test.js */
'use strict';
const { slim } = require('./ai-live/slim.js');
let fail = 0; const check = (name, ok) => { console.log((ok ? '통과 ' : '실패 ') + name); if (!ok) fail++; };
const land = { ok: true, value: { region: '전북 김제시', monthly: Array.from({ length: 36 }, (_, i) => ({ ym: `2024-${String(i % 12 + 1).padStart(2, '0')}`, n: 90 + i, share: 10 + i, kinds: { 논: 40 + i, 밭: 20 + i, 임야: 5 + i } })), years: [{ y: 2024, 논: 876, 밭: 367 }, { y: 2025, 논: 874, 밭: 369 }, { y: 2026, 논: 895, 밭: 297 }], note: '가'.repeat(900) },
  basis: ['농지 일반 거래(지분 제외) 2025년 1245건 · 2026년 1~11월 1192건', '논 2025년 874건·2026년 1~11월 895건 / 밭 369건·297건', '올해는 잠정 누계'], asOf: '실거래 2026-11-30', assume: ['지분 거래 제외'], src: [{ t: '국토교통부 실거래가', url: 'https://rt.molit.go.kr/' }] };
const old = JSON.stringify(land).slice(0, 1500);
let oldOk = true; try { JSON.parse(old); } catch (e) { oldOk = false; }
check('예전 방식(1500자 자르기)은 JSON 이 깨짐(재현)', !oldOk);
const s = slim(land, 1500); let o = null; try { o = JSON.parse(s); } catch (e) {}
check('slim: 올바른 JSON', !!o);
check('slim: 1500자 이하', s.length <= 1500);
check('slim: 근거 숫자 1245·1192·874·895 유지', o && /1245/.test(o.basis.join(' ')) && /1192/.test(o.basis.join(' ')) && /874/.test(o.basis.join(' ')) && /895/.test(o.basis.join(' ')));
check('slim: 기준일·ok 유지', o && o.asOf === '실거래 2026-11-30' && o.ok === true);
check('slim: 줄였음 표시 cut', o && o.cut === 1);
check('slim: 연도별 값(작은 배열)은 그대로', o && o.value && o.value.years && o.value.years.length === 3 && o.value.years[1]['논'] === 874);
check('slim: 짧은 결과는 그대로', slim({ ok: true, value: { max: 30000 } }, 1500) === JSON.stringify({ ok: true, value: { max: 30000 } }));
check('slim: null', slim(null, 1500) === 'null');
/* 여러 모양 무작위 400개: 늘 올바른 JSON·상한 이하 */
let bad = 0; let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
const mk = d => { const t = rnd(5); if (d > 3 || t === 0) return rnd(2) ? 'x'.repeat(rnd(700)) : rnd(100000);
  if (t === 1) return Array.from({ length: rnd(60) }, () => mk(d + 1)); const ob = {}; for (let i = 0; i < rnd(12); i++) ob['k' + i] = mk(d + 1); return ob; };
for (let i = 0; i < 400; i++) { const r = { ok: !!rnd(2), value: mk(0), basis: Array.from({ length: rnd(30) }, () => '근거 '.repeat(rnd(60))), asOf: '2026-12-01' };
  const x = slim(r, 1500); try { JSON.parse(x); if (x.length > 1500) bad++; } catch (e) { bad++; } }
check('무작위 400개: 모두 올바른 JSON·1500자 이하', bad === 0);
console.log(fail ? `\n실패 ${fail}건` : '\n모두 통과'); process.exitCode = fail ? 1 : 0;
