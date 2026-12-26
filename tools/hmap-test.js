/* 행정동 → 법정동(공개 data/region/hmap.json — 행정안전부 건물DB, engine #550): '인동'·'일원본동'처럼 법정동이 아닌 이름이면 그 법정동들을 합쳐 조회하고 어떤 동을 묶었는지 밝힘
   파일이 없으면 지금처럼 · 법정동 이름 그대로면 바꾸지 않음 · 끝 '동'을 뺀 별칭('인동' → '인동동') */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-budget', p), 'utf8'));
const TL = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js'), G = require('../assets/guide-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 500) : ''); } };
const ix = FX('index.json'), sggList = Object.keys(ix.sgg).map(c => { const g = ix.sgg[c], sd = (ix.sido || []).find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
const HM = { v: 1, at: '2026-12-26', src: '행정안전부 건물DB', full: false, g: { '11680': { '테스트동': ['역삼동', '대치동'], '일원본동': ['일원동'] } } };
const mk = hm => ({ ix, M, G, sggList, sidoList: ix.sido, loadSido: async s => FX(s + '.json').units, loadNR: async (f, c) => { try { return FX('rent/' + c + '.json'); } catch (e) { return null; } },
  loadAux: async p => p === 'region/hmap' ? hm : (() => { try { return FX(p + '.json'); } catch (e) { return null; } })() });
(async () => {
  const A = { deal: 'sale', region: '강남구', dong: '테스트', max: 500000 };
  const r = await TL.run({ id: 'h', tool: 'budget_search', args: A }, mk(HM));
  const items = (r.value || {}).items || [];
  t(r.ok && items.length && items.every(i => i.dong === '역삼동' || i.dong === '대치동') && new Set(items.map(i => i.dong)).size === 2, "행정동('테스트' → 테스트동) = 법정동 역삼동·대치동을 합쳐 후보", items.map(i => i.dong));
  t(/행정동\(테스트동\)이라 법정동 역삼동·대치동을 합쳐 봤어요/.test((r.value || {}).place_note || '') && /일부라 빠진 동이 있을 수/.test(r.value.place_note), '어떤 법정동을 묶었는지·일부 표 안내', r.value && r.value.place_note);
  const r2 = await TL.run({ id: 'h', tool: 'budget_search', args: { deal: 'sale', region: '강남구', dong: '역삼동', max: 500000 } }, mk(HM));
  t(r2.ok && !(r2.value || {}).place_note && (r2.value.items || []).every(i => i.dong === '역삼동'), '법정동 이름 그대로면 바꾸지 않음', r2.value && r2.value.place_note);
  const r3 = await TL.run({ id: 'h', tool: 'budget_search', args: A }, mk(null));
  t(!(r3.value || {}).place_note || !/행정동/.test(r3.value.place_note), '파일이 없으면 지금처럼', r3.value && r3.value.place_note);
  const r4 = await TL.run({ id: 'h', tool: 'budget_search', args: { deal: 'sale', region: '강남구 일원본동', max: 500000 } }, mk(HM));
  t(r4.ok && /일원본동.*법정동 일원동으로 봤어요/.test((r4.value || {}).place_note || '') && (r4.value.items || []).every(i => i.dong === '일원동'), "지역 글 끝 행정동('강남구 일원본동') → 일원동", r4.value && r4.value.place_note);
  console.log(`hmap: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
