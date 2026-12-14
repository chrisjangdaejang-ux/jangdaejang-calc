/* 12/15 비서톡 보류 원인 재발 막기: 오늘 새 거래·전월세가 전국 0건(공개 자료 trades·rents 0줄)인 날에도
   가상 사용자 50명을 만들 때 검사 프로그램이 멈추지 않아야 함('Cannot read properties of undefined (reading 'code')' → gate_failed → 발송 보류) */
'use strict';
const U = require('./owner-gate-users.js');
let ok = 0, n = 0;
const t = (name, pass, x) => { n++; ok += pass ? 1 : 0; console.log((pass ? 'ok  ' : 'FAIL') + ' ' + name + (pass ? '' : ' ' + JSON.stringify(x).slice(0, 300))); };
const areas = Array.from({ length: 30 }, (_, i) => ({ g: String(11110 + i * 10), sd: '서울', name: '구' + i }));
const ix = { date: '2026-12-15', areas }, briefs = {};
areas.forEach(a => { briefs[a.g] = { g: a.g, date: '2026-12-15', trades: [], rents: [] }; });
let us = null, err = null;
try { us = U.makeUsers(ix, briefs, '2026-12-15', 50); } catch (e) { err = e.message; }
t('거래 0건인 날: 멈추지 않음', !err, err);
t('거래 0건인 날: 50명', us && us.length === 50, us && us.length);
t('거래 0건인 날: 준비 실패 없음', us && us.every(u => !u.fail.length), us && us.filter(u => u.fail.length).map(u => u.id + ':' + u.fail));
t('단지 저장 40명은 실제 구 코드의 가상단지', us && us.slice(0, 40).every(u => (u.store.watch.concat(u.store.myhome, u.store.chat, u.store.mem)).every(d => /^\d{5}$/.test(d.code))), null);
/* 자료가 아주 적은 날(구 1곳 · 단지 1곳)도 멈추지 않음 */
const ix2 = { date: '2026-12-15', areas: [areas[0]] }, b2 = { [areas[0].g]: { g: areas[0].g, trades: [{ d: '역삼동', a: '한빛아파트', b: '84㎡대', p: 100000 }], rents: [] } };
err = null; try { us = U.makeUsers(ix2, b2, '2026-12-15', 50); } catch (e) { err = e.message; }
t('단지 1곳뿐인 날: 멈추지 않음', !err, err);
console.log(`owner-gate-empty-day: ${ok}/${n}`);
process.exitCode = ok === n ? 0 : 1;
