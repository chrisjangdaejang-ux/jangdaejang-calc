// node tools/land-answer-scope-test.js — 공개 자료 발췌본만 사용
'use strict';
const assert = require('node:assert/strict');
const V = require('../assets/volume-core');
const A = require('../assets/asst-volume');
const F = require('./fixtures/land-volume.json');
const E = { G: require('../assets/guide-core'), ctx: require('./guide-eval/ctx.json'), VOL: V };
const calls = [];
V.setFetch(async url => {
  const key = url.split('/').pop().split('.')[0];
  calls.push(key);
  return F[key] || null;
});
(async () => {
  const q = '세종시 장군면 토지 거래량';
  const local = await A.answer(q, E);
  assert.match(local.say, /^세종시 장군면 .*45건.*69건/);
  assert.deepEqual(local.card.nums.map(x => x.v), ['45건','69건']);
  assert.doesNotMatch(JSON.stringify((await A.maybe(q, null, E)).msgs), /557건|383건/);
  const city = await A.answer('세종시 토지 거래량', E);
  assert.match(city.say, /557건/);
  const forest = await A.answer('세종시 최근 3개월 임야 거래량', E);
  assert.match(forest.say, /월별.*2026년.*11월.*143건/);
  assert.equal(forest.hy.nums[0].v, '143건');
  const both = await A.answer('세종시 장군면 임야 거래량', E);
  assert.match(both.say, /장군면.*임야.*확인/);
  assert.doesNotMatch(JSON.stringify([both.card,both.hy]), /143건|557건|383건|45건/);
  const absent = await A.answer('세종시 장군면 토지 거래량', {...E, VOL: {...V, query: async () => city.r}});
  assert.doesNotMatch(absent.say, /557건/);
  assert.match(absent.say, /장군면.*확인/);
  assert.deepEqual(calls.sort(), ['36110','index']);
  const missing = await A.answer(q, {...E, VOL: {...V, load: async (f, key) => key === "index" ? F.index : null}});
  assert.equal(missing.r.ok, false);
  assert.deepEqual(missing.card.nums, []);
  console.log('토지 답변 범위 통과');
})().catch(err => { console.error(err); process.exitCode = 1; });
