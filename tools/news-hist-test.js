// 뉴스 30일 기록(tools/news-collect.js mergeHist — 대표 2026-12-10 13:40 '부동산 뉴스 내용도 전부 파악', engine #239)
//   제목·언론사·링크·날짜·종류·지역·다룬 언론사 수만(기사 문장 없음), 30일 지난 것 지움, 같은 이슈는 한 줄(언론사 수 큰 쪽·처음 본 날), 최대 300줄
'use strict';
const NC = require('./news-collect.js');
let ok = 0, bad = 0;
const check = (m, c, x) => { if (c) ok++; else { bad++; console.log('  ✗ ' + m + (x != null ? ' — ' + x : '')); } };
const a = [{ id: 'a1', t: '서울 아파트값 95주 만에 하락', src: '가', u: 'https://x/1', d: '2026-12-05', k: '시장', rg: '서울', n: 12, why: '설명 문장', big: 1 }, { id: 'b1', t: '전셋값 상승 계속', src: '나', u: 'http://not-https', d: '2026-11-01', k: '전세', n: 5 }];
let h = NC.mergeHist([], a, '2026-12-10');
check('30일 안 기사만', h.length === 1 && h[0].id === 'a1', h.map(x => x.id).join(','));
check('필요한 칸만(설명 문장·big 없음)', Object.keys(h[0]).sort().join(',') === 'd,id,k,n,rg,src,t,u', Object.keys(h[0]).join(','));
h = NC.mergeHist(h, [{ id: 'a2', t: '서울 아파트값 95주 만에 하락', src: '다', u: 'https://x/2', d: '2026-12-08', k: '시장', n: 20 }], '2026-12-10');
check('같은 제목은 한 줄 — 언론사 수 큰 쪽·처음 본 날', h.length === 1 && h[0].n === 20 && h[0].d === '2026-12-05' && h[0].u === 'https://x/2', JSON.stringify(h));
h = NC.mergeHist(h, [{ id: 'a1', t: '서울 아파트값 하락 전환(제목 바뀜)', d: '2026-12-09', n: 3, k: '시장' }], '2026-12-10');
check('같은 id 는 한 줄', h.length === 1);
check('https 아닌 링크는 비움', NC.mergeHist([], [{ id: 'z', t: '제목', d: '2026-12-09', u: 'http://a' }], '2026-12-10')[0].u === '');
const many = Array.from({ length: 400 }, (_, i) => ({ id: 'm' + i, t: '기사 ' + i, d: '2026-12-0' + (1 + i % 9), n: i % 50 + 1, k: '시장' }));
const H = NC.mergeHist([], many, '2026-12-10');
check('최대 300줄(언론사 수 많은 것부터 남김)', H.length === NC.HIST_MAX && Math.min(...H.map(x => x.n)) >= 10, H.length);
check('최근 날짜부터 정렬', H.every((x, i) => i === 0 || H[i - 1].d >= x.d));
check('미래 날짜는 버림', NC.mergeHist([], [{ id: 'f', t: '미래', d: '2026-12-31' }], '2026-12-10').length === 0);
console.log(`뉴스 30일 기록 시험: 통과 ${ok} · 실패 ${bad}`);
if (bad) process.exitCode = 1;
