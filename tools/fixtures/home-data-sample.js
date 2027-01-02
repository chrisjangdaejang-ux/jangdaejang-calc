/* 홈 시험용 가짜 자료(실제 아님) — 모양과 건수 관계만 공개 자료와 같음. make(오늘, 주간 번호) → {파일 이름: 문서} */
'use strict';
module.exports = function make(T, WK) {
  const at = T + 'T00:05+09:00', dt = +T.replace(/-/g, ''), ago = n => new Date(Date.parse(T) - n * 864e5).toISOString().slice(0, 10), D = n => +ago(n).replace(/-/g, '');
  const row = (i, o) => Object.assign({ g: '11710', sd: '서울', gn: '송파구', d: '시험동', j: '900' + i, a: '시험단지' + i, b: '84㎡대', ar: 84.9, p: 100000, dt: D(3), f: 5 }, o);
  const hi = row(1, { p: 110000, pm: 100000, pmd: D(400), up: 10 }), drop = row(2, { p: 90000, m2: 120000, m2d: D(200), dr: -25 });
  const block = isNew => Object.assign({ n: 3, nhi: 1, nhix: 0, ndrop: 1, nsus: 0, gn: 1, hi: [hi], drop: [drop], himax: hi }, isNew ? { new: [hi, drop, row(3)].map(x => Object.assign({ s: '00:05' }, x)) } : {});
  const zero = isNew => Object.assign({ n: 0, nhi: 0, nhix: 0, ndrop: 0, nsus: 0, gn: 0, hi: [], drop: [], himax: null }, isNew ? { new: [] } : {});
  const own = ({ g, sd, gn, ...x }) => x, win = { from: ago(1), to: T, fresh: true, st: 'ok' };
  return { block, zero, row,
    docs: {
      'today/index.json': { v: 1, date: T, at, checked: true, by: { all: block(true), s00: block(true) } },
      'today/quiz.json': { v: 1, date: T, q: row(9) },
      'brief/market.json': { v: 1, date: T, at, status: 'ok', kr: block(), rise: [{ g: '11710', d: '시험동', a: '시험단지5', b: '59㎡대', py: 25, chg: 10, sd: '서울', w: [['07.01~09.30', 50000, 9], ['10.01~12.31', 55000, 9]], t: '시험' }] },
      'brief/index.json': { date: T, n: 1, areas: [{ g: '11710', name: '송파구' }] },
      'brief/qa.json': { v: 1, date: T, at, mode: 'normal' },
      'brief/11710.json': { v: 1, g: '11710', name: '송파구', sido: '서울특별시', sd: '서울', date: T, win: { t: win, r: win }, ntr: 2, nhi: 1, trades: [own(Object.assign({ hi: 1 }, hi)), own(drop)],
        rents: [{ d: '시험동', j: '9004', a: '시험단지4', b: '59㎡대', ar: 59.9, dt: D(5), dep: 50000, mo: 0, f: 3, ty: '갱신', pre: 48000, up: 4.2, jr: 50.1, jn: 6 }], ref: ago(3), m30: { days: 30, base: 90, n: 12, up: 5, chg: 1.2, from: ago(33), to: ago(3) },
        temp: { t: '보통', why: '시험 문장이에요.', lm: T.slice(0, 7).replace('-', ''), asof: ago(5), l: 2 }, lines: { '': { fact: '시험', cmp: '시험 비교' } }, rone: { ws: { at: '시험 주', chg: 0.1 } } },
      'weekly/latest.json': { w: WK || '2026-52', from: ago(12), to: ago(6), status: 'prov', kr_line: '전국 시험', rows: { '00': { n: 1000, np: 700, chg: -0.27, med: -0.1, line: '시험' } } },
      'site-stats.json': { v: 1, note: '시험', period: { text: '시험 기간' }, trades: { total: 12345678, text: '실거래 12,345,678건', updated: at }, complexes: { n: 45678, text: '단지 45,678곳', updated: at }, stat_kinds: { n: 72, text: '통계 72가지' },
        today_stat: { k: 'kr_total', date: T, title: '시험', text: '시험용으로 만든 조금 긴 한 줄 통계 문장이에요. 두 줄까지 늘어나도 잘리지 않아야 해요.', updated: at, basis: { source: '시험', period: '시험' } } },
      'temp/index.json': { v: 1, asof: ago(5), lm: T.slice(0, 7).replace('-', ''), kr: { nm: '전국', l: 2, why: '시험' }, sido: { s00: { nm: '서울', l: 3, why: '시험' } }, g: { 11710: { nm: '송파구', l: null } } }
    } };
};
