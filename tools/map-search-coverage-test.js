'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../map/index.html'), 'utf8');
const code = html.slice(html.indexOf('/* ---------- 검색 (지도 주변에서'), html.indexOf('/* ---------- 내 위치'));
const wait = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  let clicks = 0;
  const events = {};
  const fields = {
    q: { value: '', focus() {}, addEventListener(type, f) { events[type] = f; } },
    qClr: {},
    sres: { innerHTML: '', addEventListener() {}, querySelectorAll() {
      return Array.from({ length: (this.innerHTML.match(/<button/g) || []).length }, () => ({ click() { clicks++; } }));
    } }
  };
  const d = (apt, key) => ({ apt, key, code: '26350', dong: '우동', sd: 's01', n: 2, bands: [] });
  const index = { sido: [{ id: 's00', name: '서울특별시', short: '서울' }, { id: 's01', name: '부산광역시', short: '부산' }] };
  let settle, asks = 0;
  const document = { createElement: () => ({}), head: { appendChild(tag) { tag.onload(); } } };
  const view = {
    document, window: { JDJ_ASK: { ask: () => { asks++; return new Promise(resolve => { settle = resolve; }); } } },
    $: k => fields[k], JB: { SITE: '/' }, DATA: '',
    J: async () => ({ units: [] }), IX: index, GEO: null, MAP: {},
    SD: { s00: { st: 'ok', byKey: new Map() }, s01: { st: 'ok', byKey: new Map() } },
    M: { groupDanji: () => new Map(), searchDanji: () => [], suggestDanji: () => [], matchedAlias: () => '', missRows: () => [], logMiss() {} },
    C: { mineUrl: ({ key }) => 'mine/?d=' + key },
    esc: String, sggName: () => '해운대구', ensure: () => 0,
    pmIndex: () => 'err', PMI: 'err', GU: {}, ensureGu: () => 0, K: null, KTAG: () => ({}), KX: { o: {}, v: {}, d: {} }, kIndex: () => 'err', ensureK: () => 0, S: { kd: 'all' },   // 시세 목록 전체 단지 구 색인(pmap) — 여기서는 없음(예전처럼 시세 화면으로)
    setTimeout, clearTimeout
  };
  vm.runInNewContext(code + '\nthis.PL = PLIST; this.run = runSearch;', view);
  for (const s of index.sido) view.PL[s.id] = { st: 'ok', g: new Map() };
  fields.q.value = '다른지역단지';
  events.keydown({ key: 'Enter', preventDefault() {} });
  await wait();
  assert.equal(asks, 1);
  assert.match(fields.sres.innerHTML, /전국 단지에서 찾는 중/);
  settle({ segs: [{ pick: d('다른지역단지', 'one'), cands: [] }] });
  await wait();
  assert.match(fields.sres.innerHTML, /다른지역단지/);
  assert.equal(clicks, 1, '자료 도착 뒤 후보 하나일 때만 Enter 이동');

  fields.q.value = '동명단지';
  events.keydown({ key: 'Enter', preventDefault() {} });
  await wait();
  settle({ segs: [{ pick: null, cands: [d('동명단지1', 'two'), d('동명단지2', 'three')] }] });
  await wait();
  assert.equal(clicks, 1);
  assert.equal(fields.sres.querySelectorAll('button').length, 2);

  fields.q.value = '취소한결과';
  const pending = view.run();
  await wait();
  events.keydown({ key: 'Escape' });
  settle({ segs: [{ pick: d('취소한결과', 'four'), cands: [] }] });
  await pending;
  assert.equal(fields.sres.innerHTML, '');

  fields.q.value = '부산 이름';
  await view.run();
  assert.equal(asks, 3, '시·도 지정 시 전국으로 넓히지 않음');
  console.log('통합지도 검색: 전국 누락 보완, Enter·다중·취소·시도 고정 통과');
})().catch(err => { console.error(err); process.exitCode = 1; });
