/* 재발 방지 지도 + 규칙 경로 비서 '못 해요·엉뚱한 단지' 래칫 — 실행: node tools/recur-guard-test.js </dev/null   (바깥 호출 없음, 비용 0원)
   대표 2026-12-10 22:23 "같은 실수 계속 반복하지 말고 … 문제가 되는 부분들을 알아서 찾아서 개선" — 대표가 직접 찾아 지적했던 실수 유형마다
   ① 자동 검사(시험 파일·화면 전수 점검 tools/e2e/sweep.js 의 검사 종류)가 실제로 있는지 확인(파일이 지워지거나 이름이 바뀌면 여기서 실패)
   ② 내 비서 규칙 경로(실제 AI 를 쓰지 않는 일반 공개 경로 — tools/assistant-eval/run.js converse, 내 비서 화면과 같은 순서)에 흔한 짧은 질문 66개를 넣어
      - '아직 제가 바로 계산하지 못해요' 같은 못 해요 답(NOCALC) · 알아듣지 못함(miss)
      - 일반 낱말(오피스텔·토지·빌라·자이…)을 단지 이름으로 잘못 잡아 엉뚱한 단지 하나로 답함(WRONG_DANJI)
      - 고르기 단추에 같은 이름이 두 번('롯데캐슬 · 롯데캐슬')(DUP_PICK)
      을 찾는다. 이미 알려진 것은 tools/recur-guard-known.json(engine 이슈에 원인·담당 기록)에 적어 두고 '새로 생긴 것'만 실패 — 고쳐지면 목록에서 지우라고 알려 줌(래칫).
   화면 쪽(브랜드·중복 문구·잘린 제목·빈 숫자 칸·숫자 범위·겹침·가독성·다크 모드·느린 화면)은 tools/e2e/sweep.js(정기 site_qa 가 ci.js 로 매일·커밋마다 실행). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (name, c, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + name + (x ? ' — ' + String(x).replace(/\s+/g, ' ').slice(0, 300) : '')); } };

/* ---------- ① 실수 유형 → 자동 검사 지도 ---------- */
const MAP = [
  ['예전 브랜드 이름·아이콘 잔존', ['brand-test.js'], ['brand', 'brand-icon', 'doc-title']],
  ["화면 문구 중복('3.3㎡당' 반복·'그래서 그래서')", ['asst-card-tidy-test.js', 'narrative-test.js'], ['dup']],
  ['잘린 제목·잘린 글자', ['header-fit-test.js'], ['title-cut', 'cut']],
  ['빈 숫자 칸', [], ['empty-num']],
  ['무관한 뉴스 카드', ['hotnews-test.js', 'asst-analysis-first-test.js'], []],
  ['메뉴 바로가기로만 끝나는 답·못 해요 답', ['asst-public-quality-test.js', 'recur-guard-test.js'], []],
  ['단지명 표기 차이로 못 찾음', ['asst-names-test.js'], []],
  ['연속 질문 문맥 끊김', ['asst-ctx-test.js', 'asst-followup-174b-test.js'], []],
  ['숫자 범위 표시 어색함', ['band-name-test.js'], ['range']],
  ['느린 응답·느린 화면', ['asst-speed-test.js', 'asst-first-paint-test.js'], ['slow']],
  ['대표 전용 원고 미발송', ['owner-msg-test.js', 'push-owner-test.js'], []],
  ['같은 질문 재질문', ['asst-house-in-test.js', 'assistant-context-test.js'], []],
  ['약관·화면·서버 불일치', ['products-test.js', 'kcp-cardreview-test.js', 'paid-lock-test.js'], []],
  ['다른 부동산 앱 이름 노출', ['rival-name-test.js'], ['rival']],
  ['겹침·가독성·다크 모드·깨진 링크', [], ['overlap', 'tiny-font', 'contrast', 'dark', 'link', 'console']],
  ['부동산 종류 바꿔치기(토지 질문 → 단독·다가구 답, 대표 12/14 09:57)', ['volume-test.js', 'asst-kind-239-test.js'], []],
  ["분명한 새 질문 앞 '아까 ○○ 잠시 두고' 첫 말풍선(대표 12/14 09:57)", ['asst-stale-flow-test.js'], []]
];
const sweep = fs.readFileSync(path.join(ROOT, 'tools/e2e/sweep.js'), 'utf8'), ci = fs.readFileSync(path.join(ROOT, 'tools/e2e/ci.js'), 'utf8');
for (const [kind, tests, types] of MAP) {
  check(`[${kind}] 자동 검사가 하나 이상`, tests.length + types.length > 0);
  for (const t of tests) check(`[${kind}] 시험 파일 tools/${t} 있음`, fs.existsSync(path.join(ROOT, 'tools', t)));
  for (const ty of types) check(`[${kind}] 화면 전수 점검 검사 '${ty}' 있음`, new RegExp(`ok\\([^;]*'${ty}'`).test(sweep));
}
check('정기 점검(ci.js)이 화면 전수 점검(sweep.js)을 부름', /sweep\.js/.test(ci));
check('화면 전수 점검이 파일에서 화면 목록을 모음(새 화면 자동 포함)', /function handPages\(\)/.test(sweep));

/* ---------- ② 규칙 경로 비서 래칫 ---------- */
const PROBE = ['세금 계산해줘', '양도세 얼마 나와요', '취득세 알려줘', '종부세 얼마예요', '재산세 얼마예요', '토지 보고 싶어요', '땅 시세 알려줘', '오피스텔 시세', '오피스텔 전세', '강남구 오피스텔 시세',
  '빌라 시세', '빌라 전세 시세', '송파구 빌라 시세', '다세대 시세', '단독주택 시세', '상가 시세', '상가 임대료', '마포구 토지 시세', '아파트 시세', '전세 시세', '월세 시세',
  '대출 얼마나 나와요', '주담대 한도', '신혼부부 대출', '생애최초 혜택', '청약 가점 계산', '청약 일정', '재건축 단지 알려줘', '재개발 구역 어디', '분양권 전매', '경매 물건',
  '학군 좋은 동네', '역세권 아파트', '강남 아파트 추천', '내 집 마련 어떻게 해요', '아파트 사고 싶어요', '집 사야 할까요', '지금 사도 돼요?', '집값 떨어질까요', '부동산 전망', '서울 집값 전망',
  '금리 오르면 어떻게 돼요', '오늘 부동산 뉴스', '이번주 시장 분위기', '송파구 미래가치', '헬리오시티 미래가치', '전세 사기 안 당하려면', '깡통전세 확인', '등기부등본 보는 법', '갈아타기 해야 할까요',
  '은퇴하고 어디 살까', '주택연금 얼마 받아요', '상가 수익률', '오피스텔 수익률', '공시가격 조회', '중개수수료 얼마', '이사 비용',
  '세종시 토지거래는 요즘 많이 거래되?', '땅 거래 많아요?', '양평군 임야 거래 늘었어?', '세종 농지 매매 몇 건이에요',
  '자이 시세', '래미안 시세', '푸르지오 전세', '힐스테이트', 'e편한세상 시세', '아이파크 시세', '롯데캐슬 시세', '더샵 시세', '위브 시세'];
const NOCALC = /바로\s*계산하지\s*못해요|계산하지\s*못해요|잘\s*모르겠어요|이해하지\s*못했어요/;
const GENERIC = /^(?:[가-힣]+구\s)?(오피스텔|토지|땅|빌라|다세대|단독주택|상가|자이|래미안|푸르지오|힐스테이트|e편한세상|아이파크|롯데캐슬|더샵|위브)/;
function classify(q, r) {
  const t = r.text.replace(/\s+/g, ' ').trim(), out = [];
  if (NOCALC.test(t)) out.push('NOCALC');
  if (/(토지|땅|임야|농지|논밭)/.test(q) && !/(단독|다가구)/.test(q) && /단독·다가구|다가구 매매/.test(t)) out.push('KIND_SWAP');   // 토지 질문을 단독·다가구 숫자로 답함(대표 12/14 09:57)
  else if (r.route === 'miss') out.push('MISS');
  /* 일반 낱말 질문에 단지 하나로 바로 답(고르기·되묻기 없이) — 답 첫머리가 단지 이름 하나뿐 */
  if (GENERIC.test(q) && r.route === 'danji' && !/여러|어느 단지|혹시 이 단지|골라|찾지 못했어요/.test(t)) out.push('WRONG_DANJI');
  const pick = t.match(/(?:혹시 이 단지인가요\?|어느 단지인가요\?)\s*([^?]+?)\s*이걸 여쭤보는/);
  if (pick) { const names = pick[1].split(' · ').map(s => s.trim()).filter(Boolean); if (new Set(names).size < names.length) out.push('DUP_PICK'); }
  return out;
}
(async () => {
  const known = JSON.parse(fs.readFileSync(path.join(__dirname, 'recur-guard-known.json'), 'utf8'));
  const K = new Map(known.items.map(x => [x.q, x]));
  let R;
  try { R = require('./assistant-eval/run.js'); } catch (e) { check('규칙 경로 비서 실행기(tools/assistant-eval/run.js) 불러오기', false, e.message); }
  if (R) {
    const E = R.envOf(), now = [], fixed = [];
    for (const q of PROBE) {
      const r = await R.converse([q], E), bad = classify(q, r), k = K.get(q);
      if (bad.length) now.push(q);
      const newBad = bad.filter(b => !(k && k.kind.includes(b)));
      check(`비서 '${q}' — 새로 생긴 문제 없음`, !newBad.length, newBad.join(',') + ' · ' + r.route + ' · ' + r.text.replace(/\s+/g, ' ').slice(0, 120));
      if (k && !bad.length) fixed.push(q);
    }
    check('알려진 문제 목록의 질문이 모두 시험 대상', known.items.every(x => PROBE.includes(x.q)), known.items.filter(x => !PROBE.includes(x.q)).map(x => x.q).join(', '));
    if (fixed.length) console.log(`고쳐진 것 ${fixed.length}개 — tools/recur-guard-known.json 에서 지워 주세요(래칫): ${fixed.join(' / ')}`);
    console.log(`규칙 경로 비서 흔한 질문 ${PROBE.length}개 중 아직 남은 문제 ${now.length}개(알려진 목록 ${known.items.length}개, engine 이슈 ${known.issue || '-'})`);
  }
  console.log(`${pass} ok, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})();
