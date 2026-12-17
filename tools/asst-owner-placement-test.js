'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'assistant/index.html'), 'utf8');
const start = html.indexOf('  function omRow()');
const end = html.indexOf('  /* v97', start);
assert.ok(start >= 0 && end > start);
const run = new Function('rows', 'today', `
  const CHAT = {
    log: () => rows.slice(),
    sortByTime: () => rows.sort((a,b) => a.at-b.at),
    repaint: noScroll => { if (!noScroll) throw new Error('화면 위치 변경'); },
    push: (list, noScroll) => { if (!noScroll) throw new Error('화면 위치 변경'); rows.push(...list); }
  };
  const TODAY = today;
  const dk = at => new Date(at + 9*3600e3).toISOString().slice(0,10);
  const bump = () => {};
  ${html.slice(start,end)}
  return { omBeforeQuestion, omRestorePosition, omFold };
`);
const today = '2026-12-17', at = Date.parse(today + 'T09:00:00+09:00');
const previous = { id: 'old', who: 'me', at: at - 864e5 };
const q = { id: 'q', who: 'me', at };
const a = { id: 'a', who: 'bot', at: at + 10 };
const order = rows => rows.map(m => m.id);
const delayed = [previous, q];
const live = run(delayed, today);
delayed.push({ id: 'om', om: 1, at: live.omBeforeQuestion(at + 100) });
delayed.sort((left, right) => left.at - right.at);
live.omFold([{ head: '소식' }], ['p:1']);
delayed.push(a);
assert.deepEqual(order(delayed), ['old', 'om', 'more:' + today + ':om', 'q', 'a']);
const saved = [
  previous,
  q,
  { id: 'om', om: 1, at: at + 8 },
  a,
  { id: 'more', omm: 1, at: at + 12 }
];
const reopened = run(saved, today);
reopened.omRestorePosition();
assert.deepEqual(order(saved), ['old', 'om', 'more', 'q', 'a']);
reopened.omRestorePosition();
assert.deepEqual(order(saved), ['old', 'om', 'more', 'q', 'a']);
assert.equal(q.at, at);
assert.equal(a.at, at + 10);
const pending = run([previous, { id: 'pending', who: 'me' }], today);
assert.equal(pending.omBeforeQuestion(at + 20), at + 18);
const first = run([previous], today);
assert.equal(first.omBeforeQuestion(at + 4), at + 4);
console.log('비서톡 표시 순서: 도착·다시 열기·반복·시각 미저장·당일 첫 원고 5개 흐름 통과');
