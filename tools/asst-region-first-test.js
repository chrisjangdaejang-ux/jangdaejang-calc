/* 지역 이름이 동 이름보다 먼저(대표 2027-01-02 전국 누르기에서 잡힌 오답) — '세종 5억 이하 아파트'가 세종동만 찾아 '단지 자료가 없어요', '성동'이 대구 수성구, '강동·안동'이 김해시로 가던 것
   공식 시·군·구 256곳 × 말투 4가지에서 동으로 좁히거나 다른 지역으로 가지 않는지 — node tools/asst-region-first-test.js */
'use strict';
const B = require('../assets/asst-budget-search.js'), RK = require('../assets/asst-rank.js'), M = require('../assets/mine-core.js');
const SD = [['s00','서울특별시','서울'],['s01','부산광역시','부산'],['s02','대구광역시','대구'],['s03','인천광역시','인천'],['s04','전남광주통합특별시','전남광주'],['s05','대전광역시','대전'],['s06','울산광역시','울산'],['s07','세종특별자치시','세종'],['s08','경기도','경기'],['s09','강원특별자치도','강원'],['s10','충청북도','충북'],['s11','충청남도','충남'],['s12','전북특별자치도','전북'],['s13','경상북도','경북'],['s14','경상남도','경남'],['s15','제주특별자치도','제주']];   // 공개 index.json 의 시·도 번호·이름·줄임말(번호가 지역 찾기에 쓰임)
const N = require('./fixtures/sgg-names.json'), short = n => SD.find(x => x[1] === n)[2], ix = { sgg: {}, sido: SD.map(x => ({ id: x[0], name: x[1], short: x[2] })) }; N.forEach(x => { ix.sgg[x[0]] = { sido: x[1], name: x[2] }; });
const stem = n => { const w = n.split(' ').pop(), s = w.replace(/(시|군|구)$/, ''); return s.length > 1 ? s : w; }, E = { M, ix };
(async () => {
  let n = 0, bad = []; const C = { 맞음: 0, '여러 곳이라 되물음': 0 };
  for (const [c, sd, nm] of N) for (const r of [stem(nm), short(sd) + ' ' + stem(nm), short(sd) + ' ' + nm, nm]) { if (r === '광주') continue;   // 광주시(경기)와 광주권 — 되묻는 규칙은 따로(engine #632)
    n++; const q = await B.dongScope({ region: r }, E, ix, RK), g = q.rg; if (q.dong) bad.push([r, '동으로 좁힘', q.dong]); else if (q.need || (g && g.kind === 'amb')) C['여러 곳이라 되물음']++; else if (g && g.kind === 'sido' && g.name === sd && /^(제주|세종)/.test(r)) C['맞음']++;   /* '제주'·'세종'만 말하면 그 시·도 전체(#1069 — 서귀포가 빠지지 않게) */
    else if (!g || !g.codes || g.codes.indexOf(c) < 0) bad.push([r, '다른 곳', g && g.name]); else C['맞음']++; }
  const say = []; for (const [r, name, dong] of [['서초동', '서초구', '서초동'], ['김해 강동', '김해시', '강동'], ['대구 수성구 성동', '수성구', '성동'], ['인천 송도', '인천 연수구', '송도동'], ['잠실', '서울 송파구', '잠실동'], ['분당동', '성남시 분당구', '분당동'], ['세종 세종동', '세종시', '세종동']]) { n++; const q = await B.dongScope({ region: r }, E, ix, RK); if (!q.rg || q.rg.name.split(' ').pop() !== name.split(' ').pop() || q.dong !== dong) say.push([r, q.rg && q.rg.name, q.dong]); }
  /* 동 칸(dong)에 따로 적은 이름은 동으로: 시·군·구 이름과 똑같은 동 전부 × 그 동이 있는 시·도(찾음) · 없는 시·도(되물음) — ChatGPT 반례 36/54 */
  let dn = 0; const BJ = require('../assets/bjd.json'), ent = Array.isArray(BJ.d) ? BJ.d : Object.entries(BJ.d), stems = new Set(N.map(x => stem(x[2])));
  for (const w of new Set(ent.flatMap(x => x[1]).filter(x => stems.has(x) && /(동|가|읍|면|리)$/.test(x)))) for (const [, sd, sh] of SD) { const cs = ent.filter(x => ix.sgg[x[0]] && ix.sgg[x[0]].sido === sd && x[1].indexOf(w) >= 0).map(x => String(x[0])); dn++; n++; const q = await B.dongScope({ region: sh, dong: w }, E, ix, RK), okk = cs.length === 1 ? q.dong === w && q.rg && q.rg.codes.join() === cs[0] : !!q.need; if (!okk) bad.push([sh + ' + 동 ' + w, q.rg && q.rg.name, q.dong, cs.join()]); }
  console.log('동 칸으로 따로 적은 말 ' + dn + '개');
  bad = bad.concat(say); console.log(`지역 이름 먼저: ${n}개 말 · 맞음 ${C['맞음']} · 여러 곳이라 되물음 ${C['여러 곳이라 되물음']} · 동 이름을 다 말한 것 ${7 - say.length}/7 · 실패 ${bad.length}`); bad.slice(0, 10).forEach(x => console.log('실패: ' + JSON.stringify(x))); if (bad.length) process.exitCode = 1;
})();
