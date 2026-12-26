/* 단지 찾기 — 그 지역 단지 목록에서 직접(평가 2회차 d06 '전민동 엑스포'·d08 '아름동 대우푸르지오(10단지)'·d13 '상남동 성원': 흔한 이름이라 전국 후보에 그 지역 단지가 없어 동 통계로 답함) */
const AT = require('../assets/assistant-tools.js'), M = require('../assets/mine-core.js');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const sggList = [{ code: '30200', name: '유성구', sido: '대전광역시' }, { code: '11110', name: '종로구', sido: '서울특별시' }], sidoList = [{ id: 's05', name: '대전광역시', short: '대전' }, { id: 's00', name: '서울특별시', short: '서울' }];
const G = { extract: q => /유성/.test(q) ? { region: { code: '30200', name: '유성구', sido: '대전광역시' } } : {} };
const units = [['30200', '전민동', '엑스포', '84㎡대', 84, 300], ['30200', '전민동', '엑스포', '59㎡대', 59, 171], ['30200', '도룡동', '스마트시티', '84㎡대', 84, 100], ['30200', '봉명동', '엑스포오피스', '84㎡대', 84, 5]].map(u => u.concat([[], [], '464-1']));
const E = { G, M, sggList, sidoList, sggName: c => (sggList.find(g => g.code === c) || {}).name || '', loadUnits: async c => c === '30200' ? units : [],
  findDanji: async n => ({ pick: null, cands: [{ code: '11110', dong: '세종로', apt: n, jibun: '1', n: 50 }, { code: '11110', dong: '무악동', apt: n + '2', jibun: '2', n: 40 }] }) };
(async () => {
  const o = await AT.TOOLS.danji_find.run({ name: '엑스포', region: '대전 유성구 전민동' }, E);
  t(o.ok && o.value.code === '30200' && o.value.dong === '전민동' && o.value.apt === '엑스포' && o.value.sd === 's05', '전국 후보에 없으면 그 구 단지 목록에서 이름·동이 맞는 단지', o);
  const o2 = await AT.TOOLS.danji_find.run({ name: '없는단지', region: '대전 유성구' }, E);
  t(!o2.ok && o2.why === 'notfound' && /못 찾았다고 밝히고/.test(o2.value.msg), '그 지역에도 없으면 못 찾음 + 이름 다시 묻기', o2);
  console.log(`v2-danji-local: ${ok} ok, ${bad} fail`); process.exit(bad ? 1 : 0);
})();
