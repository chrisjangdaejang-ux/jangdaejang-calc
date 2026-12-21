// #470. Synthetic questions, synthetic district and amounts. No upstream requests.
'use strict';
const assert = require('node:assert/strict');
const H = require('../assets/assistant-hybrid.js');
const G = require('../assets/guide-core.js');
const R = require('../assets/asst-rule-tools.js');
const E = { ix: { sgg: {} }, G, rules: R.make({ G }), today: '2026-12-21' };
global.fetch = async () => { throw new Error('unexpected network request'); };
const notice = '예시청약 분양가 17억 고민중이야';
const cash = '무주택이고 현금 2억이야';
const land = '땅을 4억에 사서 7억에 팔려고 해';
const tax = '땅을 4억에 사서 7억에 팔면 양도세는 어떻게 계산해?';
const address = '가상군 예시면 예시리 ' + [416, 6].join('-') + '번지';
function history(...users) {
  return { first: 1, live: true, users, turns: users.map(t => ({r: 'u', t})) };
}
function polluted(...extra) {
  const info = history(notice, cash, ...extra);
  info.turns.unshift({ r: 'b', k: 'card', t: notice });
  info.bots = [{ nums: [{ what: '분양가', value: '17억' }] }];
  info.ctxCard = { apt: '예시청약' };
  info.hq = '청약 예산 현금 2억';
  return info;
}
async function ask(t, info) {
  const cards = [], requests = [];
  const gw = { chat: async req => {
    requests.push(req);
    return {ok:true, text:'보유 기간을 확인해 주세요.', results:[]};
  } };
  await H.create({ E, gw }).handle(t, null, {...info, onPre:c=>cards.push(c)});
  assert.equal(requests.length, 1);
  return { cards, req:requests[0] };
}
(async () => {
  const before = polluted(), snapshot = JSON.stringify(before);
  const wrong = /청약|분양가|17억|현금|모자라|부족/;
  const pre = await H.preTools(tax, before, E);
  assert.match(H.preCard(pre)?.head || '', /양도세/);
  assert.doesNotMatch(JSON.stringify(pre), wrong);
  assert.equal(H.addKnown(tax, tax, before), tax);
  const { cards, req } = await ask(tax, before);
  assert.match(cards[0]?.head || '', /양도세/);
  assert.equal(req.text, tax);
  assert.doesNotMatch(JSON.stringify([cards,req.turns,req.known,req.ctab,req.pre,req.hq]), wrong);
  assert.equal(JSON.stringify(before), snapshot, 'the saved conversation must not be modified');

  // A short follow-up must retain the current transaction, even with a pinned notice.
  const follow = await ask('양도세는?', polluted(land));
  assert(follow.req.turns.some(x=>x.t===land));
  assert.match(follow.cards[0]?.head || '', /양도세/);
  assert.doesNotMatch(JSON.stringify([follow.req.turns,follow.req.pre,follow.req.ctab]), wrong);
  const duration = await ask('보유기간은 6년이면?', polluted(tax));
  assert(duration.req.turns.some(x=>x.t===tax));
  assert.doesNotMatch(JSON.stringify([duration.req.turns,duration.req.pre,duration.req.ctab]), wrong);
  for (const t of [address, address+' 시세 알려줘', address+' 얼마야', address+' 실거래가']) {
    assert.deepEqual(await H.preTools(t, history(tax), E), []);
  }
  const fallback = await ask(address + ' 시세 알려줘', {...history(tax), noParcel:true});
  assert.deepEqual(fallback.cards, []);
  assert.doesNotMatch(JSON.stringify(fallback.req), /양도세/);
  // Real presale funding and tax follow-ups still work in their own subjects.
  const onTopic = await H.preTools(cash, history(notice), E);
  assert.match(H.preCard(onTopic)?.head || '', /분양가.*모자라/);
  const pinned = {...history(), turns:[{r:'b',k:'card',t:notice}]};
  assert.match(H.preCard(await H.preTools(cash,pinned,E))?.head || '', /분양가.*모자라/);
  assert.match(H.preCard(await H.preTools('양도세는?', history(land), E))?.head || '', /양도세/);
  console.log('PASS #470 presale → land tax → parcel, isolated request and retained follow-ups');
})().catch(e=>{console.error(e);process.exitCode=1});
