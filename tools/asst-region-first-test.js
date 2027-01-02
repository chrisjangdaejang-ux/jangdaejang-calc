/* 지역 이름이 동 이름보다 먼저(대표 2027-01-02 전국 누르기에서 잡힌 오답) — '세종 5억 이하 아파트'가 세종동만 찾아 '단지 자료가 없어요', '성동'이 대구 수성구, '강동·안동'이 김해시로 가던 것
   공식 시·군·구 256곳 × 말투 4가지에서 동으로 좁히거나 다른 지역으로 가지 않는지 — node tools/asst-region-first-test.js */
'use strict';
const B = require('../assets/asst-budget-search.js'), RK = require('../assets/asst-rank.js'), M = require('../assets/mine-core.js');
const S = { 강원특별자치도: '강원', 경기도: '경기', 경상남도: '경남', 경상북도: '경북', 대구광역시: '대구', 대전광역시: '대전', 부산광역시: '부산', 서울특별시: '서울', 세종특별자치시: '세종', 울산광역시: '울산', 인천광역시: '인천', 전북특별자치도: '전북', 제주특별자치도: '제주', 충청남도: '충남', 충청북도: '충북', 전라북도: '전북' };
const N = require('./fixtures/sgg-names.json'), short = n => S[n] || (/광주/.test(n) ? '전남광주' : n.slice(0, 2)), ix = { sgg: {}, sido: [] }; N.forEach(x => { ix.sgg[x[0]] = { sido: x[1], name: x[2] }; if (!ix.sido.some(s => s.name === x[1])) ix.sido.push({ id: 's' + ix.sido.length, name: x[1], short: short(x[1]) }); });
const stem = n => { const w = n.split(' ').pop(), s = w.replace(/(시|군|구)$/, ''); return s.length > 1 ? s : w; }, E = { M, ix };
(async () => {
  let n = 0, bad = []; const C = { 맞음: 0, '여러 곳이라 되물음': 0 };
  for (const [c, sd, nm] of N) for (const r of [stem(nm), short(sd) + ' ' + stem(nm), short(sd) + ' ' + nm, nm]) { if (r === '광주') continue;   // 광주시(경기)와 광주권 — 되묻는 규칙은 따로(engine #632)
    n++; const q = await B.dongScope({ region: r }, E, ix, RK), g = q.rg; if (q.dong) bad.push([r, '동으로 좁힘', q.dong]); else if (q.need || (g && g.kind === 'amb')) C['여러 곳이라 되물음']++; else if (!g || !g.codes || g.codes.indexOf(c) < 0) bad.push([r, '다른 곳', g && g.name]); else C['맞음']++; }
  const say = []; for (const [r, name, dong] of [['서초동', '서초구', '서초동'], ['김해 강동', '김해시', '강동'], ['대구 수성구 성동', '수성구', '성동'], ['인천 송도', '인천 연수구', '송도동'], ['잠실', '서울 송파구', '잠실동'], ['분당동', '성남시 분당구', '분당동'], ['세종 세종동', '세종시', '세종동']]) { n++; const q = await B.dongScope({ region: r }, E, ix, RK); if (!q.rg || q.rg.name.split(' ').pop() !== name.split(' ').pop() || q.dong !== dong) say.push([r, q.rg && q.rg.name, q.dong]); }
  bad = bad.concat(say); console.log(`지역 이름 먼저: ${n}개 말 · 맞음 ${C['맞음']} · 여러 곳이라 되물음 ${C['여러 곳이라 되물음']} · 동 이름을 다 말한 것 ${7 - say.length}/7 · 실패 ${bad.length}`); bad.slice(0, 10).forEach(x => console.log('실패: ' + JSON.stringify(x))); if (bad.length) process.exitCode = 1;
})();
