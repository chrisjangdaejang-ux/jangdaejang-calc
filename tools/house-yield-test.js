/* 단독·다가구 수익률 어림(대표 12/24 22:05) — node tools/house-yield-test.js
   자료: tools/fixtures/house-yield/ — jangdaejang-data 2026-12-24 공개 파일 일부(강남구 논현·대치·역삼, 전주 완산구 3개 동) + 엔진 #505 새 칸 모양 합성(장흥군 — 최근 2년 0건 동)
   확인: 계산식(㎡당 월세 × 12 × 연면적 × 임대 가능 비율 ÷ (매매가 − 보증금 어림)) · 가정·한계 문구 · 최근 2년 0건이면 '없었다' + 이전 거래 날짜 · 옛 파일(최근 30건)에선 단정하지 않음 · 도구 region_lease kind house */
'use strict';
const fs = require('fs'), path = require('path');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'house-yield', p), 'utf8'));
const Y = require('../assets/house-yield.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
(async () => {
  const H = FX('house-11680.json'), RD = FX('rentd-11680.json');
  const r = Y.houseYield({ H, RD, dong: '논현동' });
  const x = r.rows[0], R = r.rent;
  check('논현동: 최근 매매(시·군·구 최근 목록 중 논현동) · 동 월세 통계(rent/d 가중)', r.ok && r.n >= 1 && r.rows.every(z => z.type === '다가구') && R && R.scope === '논현동' && R.ppm > 0, r);
  check('계산식 그대로: 연 월세 = ㎡당 월세×12×연면적×80% · 보증금 = ㎡당 보증금×연면적×80% · 수익률 = 연 월세 ÷ (매매 − 보증금)', x.rentY === Math.round(R.ppm * 12 * x.floor * 0.8) && x.dep === Math.round(R.depm * x.floor * 0.8) && x.yld === Math.round(x.rentY / (x.price - x.dep) * 1000) / 10, x);
  check('가정·한계 문구: 임대 가능 비율 80% · 개별 건물 값 아님 · 지번 가려 매매·월세 연결 불가', /임대 가능 비율 80%/.test(r.assume.join(' ')) && r.notes.some(t => /개별 건물의 실제 월세가 아니에요/.test(t) && /지번이 가려져/.test(t)), r);
  const r9 = Y.houseYield({ H, RD, dong: '논현동', ratio: 0.9 });
  check('임대 가능 비율을 바꾸면(90%) 그 값으로', r9.rows[0].rentY === Math.round(R.ppm * 12 * x.floor * 0.9) && /90%/.test(r9.assume[0]), r9.assume);
  const rd = Y.houseYield({ H, RD, dong: '대치동' });
  check("대치동(옛 파일 — 시·군·구 최근 30건 안에 없음): '없었다'고 단정하지 않고 목록 범위를 밝힘", rd.recentNone && /최근 매매 30건 안에는/.test(rd.notes[0]) && !/최근 2년 동안/.test(rd.notes[0]), rd.notes);
  const V2 = FX('house-12770-v2.json');
  const hj = Y.houseYield({ H: V2, dong: '회진면' });
  check("엔진 새 칸: 최근 2년 0건 동 → '최근 2년 동안 … 없었어요' + 이전 거래를 날짜와 함께(참고 계산)", hj.recentNone && /최근 2년 동안 다가구 매매 거래가 없었어요/.test(hj.notes[0]) && hj.old.length === 1 && hj.old[0].date === '2022.03.15', hj);
  check('엔진 새 칸: 동 월세 0건 → 시·군·구 월세로 어림(밝힘) + 이전 월세 계약 날짜', hj.rent && hj.rent.src === 'w2' && hj.notes.some(t => /장흥군 전체 월세 통계/.test(t)) && hj.wold[0].date === '2022.04.03', hj);
  const hk = Y.houseYield({ H: V2, dong: '장흥읍' });
  check('엔진 새 칸: 최근 2년 매매 목록(s2) 전부로 가운데값', hk.n === 2 && hk.yld != null && hk.rent.scope === '장흥읍', hk);
  const J = Y.houseYield({ H: FX('house-52111.json'), RD: FX('rentd-52111.json'), dong: '' });
  check('지방 시(전주 완산구): 시·군·구 전체 어림도 됨', J.ok && J.n >= 1 && J.yld > 0, J);
  /* 도구 */
  const ix = { sgg: { '11680': { name: '강남구', sido: '서울특별시' } }, sido: [{ short: '서울', name: '서울특별시' }] };
  const E = { ix, loadNR: async (f, c) => (c === '11680' ? (f === 'house' ? H : f === 'rent/d' ? RD : null) : null) };
  const t1 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구', dong: '논현동' } }, E);
  const t2 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '강남구 대치동' } }, E);
  check('도구 region_lease kind house: 머리말·줄·표·가정·기준일', t1.ok && /논현동 다가구 수익률 어림 가운데값 연 [\d.]+%/.test(t1.value.head) && t1.tbl && t1.tbl.rows.length >= 1 && /임대 가능 비율/.test(t1.assume) && /국토교통부 단독·다가구/.test(t1.asOf), t1);
  check("도구: '강남구 대치동'(지역 글 안의 동)도 대치동으로", t2.ok && /대치동/.test(t2.value.head), t2.value);
  const t3 = await AT.run({ id: 't', tool: 'region_lease', args: { kind: 'house', region: '아무데나' } }, E);
  check('도구: 지역을 모르면 되물음', t3.ok === false && t3.why === 'need', t3);
  console.log(`\n${n - fail}/${n} 통과`); process.exit(fail ? 1 : 0);
})();
