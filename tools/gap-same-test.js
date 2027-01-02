/* 매매-전세 차이(갭)·전세가율·월세 수익률(대표 2027-01-02 '시세도 전월세 갭은 여기에 안 보이네') — 지도 카드·내 집·내 비서가 한 함수(rep-core gapOf)
   node tools/gap-same-test.js · 전국 대조는 tools/gap-nation.js(실제 공개 자료, 따로 실행) */
'use strict';
const fs = require('fs'), path = require('path'), A = f => require(path.join(__dirname, '..', 'assets', f)), R = A('rep-core.js'), P = A('price-sheet.js'), K = A('map-kinds.js');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
const S = (d, a, p) => [d, a, 5, p], J = (d, a, dep, mon, renew) => ({ date: String(d), area: a, dep, mon: mon || 0, renew: renew || '신규' }), to = '20261231', rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));
{ const g = R.gapOf({ sale: rep(5, i => S(20261201 + i, 84.9, 90000 + i * 1000)), rent: rep(5, i => J(20261110 + i, 84.8, 50000 + i * 1000)).concat(rep(3, i => J(20261120 + i, 84.9, 10000, 100 + i * 10))), to, band: '84㎡대' });
  t('둘 다 3개월 5건: 갭·전세가율·수익률', g.ok && g.m === 3 && g.sale === 92000 && g.jeonse === 52000 && g.gap === 40000 && Math.abs(g.r - 52 / 92) < 1e-9 && !g.few && Math.abs(g.yld - 110 * 12 / 82000) < 1e-9 && g.nw === 3 && g.yfew, g); }
{ const g = R.gapOf({ sale: rep(5, i => S(20261201 + i, 84.9, 90000)), rent: [J(20260301, 84.9, 50000)], to }); t('전세가 모자라면 매매도 함께 1년 · 참고', g.ok && g.m === 12 && g.from === '20260101' && g.few, g); }
{ const g = R.gapOf({ sale: [], rent: [J(20261201, 140, 200000)], to, band: '135㎡대' }); t('매매가 없으면 숫자 없이 까닭(피엔폴루스 모양)', !g.ok && g.gap === null && g.r === null && g.yld === null && /매매가 없어요\(신규 전세는 1건\)/.test(g.why), g); const h = P.gapRows(g); t('화면에도 숫자 대신 까닭', /계산하지 않았어요/.test(h) && /매매가 없어요/.test(h) && !/전세가율/.test(h), h); }
{ const g = R.gapOf({ sale: [S(20261201, 84.9, 90000)], rent: [J(20261201, 84.9, 30000, 0, '갱신')], to }); t('갱신 전세만 있으면 계산하지 않음', !g.ok && /갱신 전세만 1건/.test(g.why), g); }
{ const g = R.gapOf({ sale: [S(20261201, 22, 20000)], rent: [J(20261201, 44, 30000)], to }); t('같은 면적대라도 크기가 다르면 빼지 않음', !g.ok && /크기가 달라/.test(g.why), g); }
{ const g = R.gapOf({ sale: [S(20251231, 84, 1)], rent: [J(20251231, 84, 1)], to }); t('1년 밖 거래는 쓰지 않음', !g.ok && g.ns === 0 && g.nj === 0, g); }
{ const g = R.gapOf({ sale: [S(20261201, 84, 30000)], rent: [J(20261201, 84, 33000)], to }); t('전세가 더 높으면 그대로 말함(0으로 바꾸지 않음)', g.ok && g.gap === -3000 && /전세가 .*더 높음/.test(P.gapSay(g).gap.v), g); }
t('기준일을 모르면 계산하지 않음', !R.gapOf({ sale: [S(20261201, 84, 1)], rent: [J(20261201, 84, 1)], to: '' }).ok);
t('면적대 칸은 엔진과 같음', [44.9, 45, 59.9, 84.9, 90, 124.9, 125, 150].map(R.areaBand).join() === '40㎡ 이하,49㎡대,59㎡대,84㎡대,99㎡대,114㎡대,135㎡대,150㎡ 이상' && R.areaBand(0) === '');
/* 건물: 같은 지번의 다른 건물·다른 동이 섞이지 않음 · 지도 카드 '실거래 한 건씩'과 같은 거래 */
{ const offi = { units: [{ d: '가동', j: '1-1', n: '가', t: [[20261201, 30, 3, 20000, 0, 0], [20261101, 30, 3, 22000, 0, 0]] }, { d: '가동', j: '1-10', n: '나', t: [[20261231, 30, 3, 99000, 0, 0]] }, { d: '나동', j: '1-1', n: '다', t: [[20261201, 30, 3, 88000, 0, 0]] }] }, rent = { units: [['가동', '가', '40㎡ 이하', '1-1', 30, 1, 1, [], [], [], [[20261203, 30, 2, 15000, 0, 0], [20261204, 30, 2, 1000, 70, 0]]], ['가동', '나', '40㎡ 이하', '1-10', 30, 1, 1, [], [], [], [[20261203, 30, 2, 1, 0, 0]]]] };
  const r = P.gapBands('o', { offi, rent }, { dong: '가동', jibun: '01-1', name: '가' }), g = r.bands[0], it = { kind: 'o', dong: '가동', jibun: '1-1', okey: '가동|1-1' }; t('오피스텔: 그 건물 것만 · 기준일은 구 전체', r.to === '20261231' && r.bands.length === 1 && g.ns === 2 && g.sale === 21000 && g.jeonse === 15000 && g.nw === 1, r); t('지도 카드 거래 목록과 건수가 같음', K.offiDeals(it, offi, rent, 's').length === g.ns && K.offiDeals(it, offi, rent, 'j').length === g.nj); }
{ const vh = { ta: { '가동|5|가빌': [[20261201, 50, 2, 30000, 0]], '가동|5|나빌': [[20261202, 50, 2, 90000, 0]] } }, rent = { units: [['가동', '가빌', '49㎡대', '5', 50, 1, 1, [], [], [], [[20261130, 50, 2, 25000, 0, 0]]], ['가동', '나빌', '49㎡대', '5', 50, 1, 1, [], [], [], [[20261130, 50, 2, 70000, 0, 0]]]] };
  const g = P.gapBands('v', { vh, rent }, { dong: '가동', jibun: '5', name: '가빌' }).bands[0]; t('빌라: 같은 지번이라도 이름이 다르면 섞지 않음', g.sale === 30000 && g.jeonse === 25000 && g.gap === 5000, g); }
t('자료를 못 받으면 없다고 하지 않음', /없다는 뜻이 아니에요/.test(P.gapPanel({ lost: true })));
{ const f = x => fs.readFileSync(path.join(__dirname, '..', x), 'utf8'), m = f('map/index.html'), v = f('assets/villa-view.js'), o = f('assets/offi-view.js'), a = f('assets/assistant-tools.js'), mi = f('mine/index.html');
  t('지도·내 집·내 비서가 같은 함수', /P\.gapBldg\(it\.kind/.test(m) && /P\.gapRecent\(u, units/.test(m) && /gapBldg\('o'/.test(o) && /gapBldg\('v'/.test(v) && /P\.gapRecent\(u0, units/.test(mi) && /PS\.gapCalc\(pu/.test(a) && /PSg\.gapBands\('v'/.test(a)); }
console.log(`gap-same: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
