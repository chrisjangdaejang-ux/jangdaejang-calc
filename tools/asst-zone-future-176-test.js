/* 재개발·재건축 구역만 묻는 미래 계획 답 — 철도·개통 말 대신 정비사업 말(engine #176 교차 점검)
   실행: node tools/asst-zone-future-176-test.js   (바깥 호출 없음, 비용 0원) */
'use strict';
const R = require('./assistant-eval/run.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };
(async () => {
  const z = await R.converse(['창신동23-606번지일원 재개발 언제 돼요?'], R.envOf(), null), t = z.text;
  console.log('① 구역 질문');
  ok(z.routes.at(-1) === 'hy:future', '미래 계획으로: ' + z.routes.join('→'));
  ok(/구역 정보 보기/.test(t) && /villa\/z\//.test(JSON.stringify(z.links || z)), '구역 페이지 링크');
  ok(!/개통 전에 팔까요|이미 개통한|국가철도공단/.test(t), '철도·개통 말 없음');
  ok(/정비사업 단계/.test(t) && /관리처분/.test(t) && /토지이음/.test(t), '정비사업 공식 자료');
  const s = await R.converse(['창신동23-606번지일원 재개발 언제 돼요?', '이 구역 안 집, 지금 팔까요 버틸까요?'], R.envOf(), null), u = s.text.slice(s.per.at(-1).start);
  console.log('② 이어서 팔까 버틸까');
  ok(/입주권/.test(u) && /분담금/.test(u) && !/출퇴근이 편해지고|개통 뒤 생활/.test(u), '정비사업 선택지');
  ok(/단정하지 않아요/.test(u), '단정 없음');
  const g = await R.converse(['GTX-B 개통 언제예요?'], R.envOf(), null);
  console.log('③ 철도 질문은 그대로');
  ok(/국가철도공단/.test(g.text) && /개통 전에 팔까요/.test(g.text), '철도 공식 자료·개통 선택지 유지');
  console.log(fail ? fail + '개 실패' : '모두 통과');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 2; });
