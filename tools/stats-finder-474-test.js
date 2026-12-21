/* node tools/stats-finder-474-test.js [directory with more.json and wide.json]
   No server or model calls. Run the catalog and the real assistant tools with local data. */
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const S = require('../assets/stats-page'), F = require('../assets/stats-finder');
const T = require('../assets/assistant-tools'), R = require('../assets/region-stats-core');
const read = file => JSON.parse(fs.readFileSync(path.resolve(process.argv[2], file + '.json'), 'utf8'));
const more = process.argv[2] ? read('more') : {
  gu: { '11680': { vac: [5, 5, 100], age: [20, 5, 100], hh: [100, 30, 20], jacc: [3, 60000000, 2], com: [100, 30, 50, 10, 10] }, '12770': {} },
  sd: { 서울: { bp: [18000, 14000, '202609'] } }, sdn: { '11': ['서울특별시', '서울'] },
  src: { vac: { y: 2025 }, bp: { ym: '202610' }, jacc: { at: '20260831' } }
};
const wide = process.argv[2] ? read('wide') : {
  src: { land: { nm: '청년의 읍·면·동별 토지 소유현황' } },
  land: { d: { 전국: { '청년 소유자 수': 500 } } },
  cci: { 건축: [['202611', 114]] },
  kicox: { cols: ['단지유형', '산업단지수'], rows: [['국가', '1'], ['일반', '2'], ['도시첨단', '3'], ['농공', '4'], ['총합', '10'], ['주1)', ''], ['국가', '9999']] }
};
global.fetch = () => { throw Error('network disabled'); };
R.setFetch(async () => more);
const E = { RSTAT: R, wide: async () => wide, ix: { sgg: { '11680': { name: '강남구' } } } };
const all = F.find(S, ''), stats = all.filter(i => i.type === 'stat');
assert.equal(stats.length, 8);
assert.equal(all.filter(i => i.type === 'volume').length, 12);
assert.equal(F.find(S, '전세 보증')[0].k, 'jacc');
assert.equal(F.find(S, '토지 거래량')[0].k, 'land');
assert.equal(F.find(S, '<script>').length, 0);
assert.equal(F.query('bad', '11680'), null);
assert.equal(F.query('vac', ''), null);
assert.equal(F.result({ ok: false, value: { nums: [{ k: '거래', v: '0건' }] } }), null);
assert.equal(F.result({ ok: true, value: { rows: [] } }), null);

async function renderTest() {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.value = ''; this.events = {}; this.selectedOptions = []; }
    append(...kids) { for (const k of kids) k.parent = this; this.children.push(...kids); }
    replaceChildren(...kids) { this.children = []; this.append(...kids); }
    get lastChild() { return this.children.at(-1); }
    remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); }
    addEventListener(n, f) { this.events[n] = f; }
    focus() {}
    scrollIntoView() {}
    get text() { return (this.textContent || '') + this.children.map(x => x.text).join(''); }
  }
  const nodes = {}, d = { createElement: tag => new Element(tag), getElementById: k => nodes[k] ||= new Element(k) };
  const wait = () => new Promise(resolve => setImmediate(resolve));
  let release;
  const window = { document: d, JDJ_STATS: S, JDJ_ATOOLS: { run: c => c.args.code === '11680' ?
    new Promise(resolve => { release = () => resolve({ ok: true, value: { nums: [{ k: 'stale', v: '999' }] } }); }) :
    Promise.resolve({ ok: true, value: { nums: [{ k: '현재', v: '0%' }] } }) } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/stats-finder.js'), 'utf8'), { window });
  nodes.sido.value = '서울'; nodes.district.value = '11680';
  nodes.statFind.value = '빈집'; nodes.statFind.events.input(); nodes.statMatches.children[0].onclick();
  nodes.district.value = '11110'; nodes.district.events.change(); await wait();
  release(); await wait();
  assert.match(nodes.statData.text, /현재0%/);
  assert.doesNotMatch(nodes.statData.text, /stale|999/);
  nodes.statFind.value = ''; nodes.statFind.events.input();
  assert.ok(nodes.statData.hidden);
}

(async () => {
  for (const i of stats) {
    const call = F.query(i.k, '11680'), r = await T.run(call, E);
    const model = F.result(r);
    assert.ok(model, i.k);
    if (i.k === 'kicox') {
      assert.equal(model.rows.length, 5);
      assert.equal(model.rows[4][1], Number(wide.kicox.rows[4][1]).toLocaleString('ko-KR') + '개');
    }
    if (i.k === 'bp') assert.match(model.asOf, /2026년 9월/);
    if (i.k === 'vac') assert.equal(model.rows[0][1], more.gu['11680'].vac[0].toFixed(1) + '%');
    if (i.k === 'jacc') assert.equal(model.rows[0][1], more.gu['11680'].jacc[0] + '건');
    if (i.group === '시·군·구') assert.equal(r.value.area, '강남구');
  }
  for (const args of [{ topic: 'land' }, { topic: 'land', region: '서울' }, { topic: 'kicox', region: '서울' }]) {
    assert.equal((await T.run({ tool: 'public_stats', args }, E)).ok, false);
  }
  const counts = {};
  for (const k of ['hh','age','vac','own','com','jacc','bp']) {
    counts[k] = 0;
    for (const code of Object.keys(more.gu)) {
      const r = await T.run({ tool: 'region_stats', args: { topic: k, code } }, E);
      if (r.ok) { ++counts[k]; assert.ok(F.result(r)); }
      else assert.equal(F.result(r), null);
    }
  }
  await renderTest();
  console.log('PASS catalog, location change, data unavailable, 8 shared topics, coverage', Object.keys(more.gu).length, counts);
})().catch(e => { console.error(e); process.exitCode = 1; });
