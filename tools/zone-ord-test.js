/* 지역 조례 건폐율·용적률 카드 · 지역에 붙인 지어낸 시세 막기 · 서버 v199 규칙 0-6·0-7 (대표 12/22 17:55 — 제주 계획관리 조례 80%)
   실행: node tools/zone-ord-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } else console.log('✓ ' + name); };
const D = require('../assets/zone-ord-data.js'), Z = require('../assets/zone-ord.js');
const L = require('../assets/llm-gateway.js'), RT = require('../assets/asst-rule-tools.js');

/* ① 표 자체: 17개 시·도 모두 · 값은 국가 범위 안 · 조례 이름·시행일 */
const sids = new Set(D.J.map(r => r[0]));
check('① 17개 시·도 모두 있음', sids.size === 17, [...sids]);
check('① 시·군 조례 151곳 + 본청 9곳', D.J.length === 160, D.J.length);
let bad = [];
D.J.forEach(r => { r[7].forEach((v, i) => { if (v && !(v <= D.CAP[i][0])) bad.push([r[2], D.Z[i], v]); }); r[8].forEach((v, i) => { if (v && !(v >= D.CAP[i][2] && v <= D.CAP[i][1])) bad.push([r[2], D.Z[i], v]); }); if (!/조례/.test(r[2]) || !/^\d{4}-\d\d-\d\d$/.test(r[3])) bad.push(r.slice(0, 4)); });
check('① 모든 값이 국토계획법 시행령 범위 안 · 이름·시행일 형식', !bad.length, bad.slice(0, 5));
const row = (s, g) => D.J.find(r => r[0] === s && r[1] === g);
const zi = z => D.Z.indexOf(z);
const jj = row('제주', '');
check('① 제주 조례 계획관리 건폐율 40·용적률 80(제60조·제61조)', jj && jj[7][zi('계획관리지역')] === 40 && jj[8][zi('계획관리지역')] === 80 && jj[5] === '제60조' && jj[6] === '제61조', jj && jj.slice(0, 7));
check('① 제주 자연녹지 용적률 80 · 생산관리 60 · 농림 50', jj[8][zi('자연녹지지역')] === 80 && jj[8][zi('생산관리지역')] === 60 && jj[8][zi('농림지역')] === 50);
const se = row('서울', '');
check('① 서울 제2종일반주거 용적률 200 · 제3종 250 · 자연녹지 50', se[8][zi('제2종일반주거지역')] === 200 && se[8][zi('제3종일반주거지역')] === 250 && se[8][zi('자연녹지지역')] === 50);

/* ② 카드: 지역 + 용도지역 → 조례 값과 조례 이름, 면적이 있으면 이론 규모 */
const c1 = Z.card('제주도 한림읍쪽 계획관리지역 1만평 정도 어떤 용도로 사용하면 좋을까?');
check('② 제주 질문 → 「제주특별자치도 도시계획 조례」 80%·40%', c1 && /제주특별자치도 도시계획 조례/.test(c1.value.head) && /용적률 80% 이하/.test(c1.value.head) && /건폐율 40% 이하/.test(c1.value.head), c1 && c1.value.head);
check('② 1만 평 → 연면적 약 26,446㎡ · 건축면적 약 13,223㎡', c1 && c1.value.nums.some(x => /26,446㎡/.test(x.v) && /13,223㎡/.test(x.s)), c1 && c1.value.nums);
check('② 출처: 조례 원문 주소·국가 상한 법령', c1 && /law\.go\.kr\/자치법규\/제주특별자치도도시계획조례/.test(c1.src[0].url));
const c2 = Z.card('양평 계획관리지역 땅 3천평 뭐 지을 수 있어');
check('② 시·군 이름만(양평) → 양평군 군·도시계획 조례', c2 && /양평군/.test(c2.value.head), c2 && c2.value.head);
const c3 = Z.card('남양주시 자연녹지 용적률');
check('② 남양주시는 양주시와 섞이지 않음', c3 && /남양주시/.test(c3.value.head) && !/경기도 양주시/.test(c3.value.head), c3 && c3.value.head);
check('② 강남구 → 서울 조례', /서울특별시 도시계획 조례/.test((Z.card('강남구 2종일반주거 용적률') || { value: {} }).value.head));
check('② 고성(두 곳) → 시·도를 되물음', /여러 곳/.test((Z.card('고성 계획관리 용적률') || { value: {} }).value.head));
check('② 도 이름만 → 시·군 범위', /시·군마다/.test((Z.card('경기도 계획관리지역 용적률') || { value: {} }).value.head));
check('② 지역 없음 → 국가 상한 + 전국 조례 범위', (Z.card('계획관리지역 건폐율 얼마야') || { value: { nums: [] } }).value.nums.some(x => /국가 상한/.test(x.k) && /전국 조례 용적률/.test(x.s)));
check('② 별표로만 정한 울산 → 값을 지어내지 않고 별표 안내', /별표 24/.test((Z.card('울산 계획관리 용적률') || { value: {} }).value.head));
check('② 관계없는 질문 → 카드 없음', !Z.card('서울 아파트 시세') && !Z.card('서울 재건축 용적률 뭐야') && !Z.card('용적률이 뭐야'));

/* ③ 규칙 도구 rule_info 가 조례 카드를 먼저 돌려줌(미리 계산으로 AI 첫 요청에 붙음) */
(async () => {
  const T = RT.make({ G: require('../assets/guide-core.js') });
  const r = await T.run('info', '제주도 한림읍쪽 계획관리지역 1만평 정도 어떤 용도로 사용하면 좋을까?');
  check('③ rule_info → 조례 카드(zord)', r && r.ok && r.zord === 1 && /80%/.test(r.value.head), r && r.value && r.value.head);
  const hy = fs.readFileSync(path.join(ROOT, 'assets/assistant-hybrid.js'), 'utf8');
  check('③ 미리 계산 두 장 제한에도 조례 카드는 붙음', /if \(!out\.some\(x => x\.r\.zord\)\)/.test(hy));

  /* ④ 지역에 붙인 지어낸 시세는 빼고, 일반 비용·법정 숫자·사용자 숫자는 그대로 */
  const users = ['제주도 한림읍쪽 계획관리지역 1만평 정도 어떤 용도로 사용하면 좋을까?'];
  const T4 = ['한림읍 계획관리지역 토지 시세는 평당 50만~150만 원 수준이에요.', '이 일대 땅값은 3.3㎡당 80만 원 안팎이에요.', '제주 외곽 펜션 부지는 평당 100만 원대예요.',
    '건축비는 평당 700만~900만 원 정도를 잡아요.', '1만 평은 약 3만 3,058㎡예요.', '조정대상지역 9억 원 이하 주택은 취득세 1~3%예요.', '예를 들어 월세 100만 원을 받으면 연 1,200만 원이에요.'];
  const g = L.numGuard(T4.join('\n'), [users[0]], users);
  check('④ 지역 시세·땅값·평당가 3문장 뺌', g.dropped.length === 3 && !/50만~150만|80만 원|100만 원대/.test(g.text), g.dropped);
  check('④ 건축비·평↔㎡·법정 세율·지역 없는 예시는 그대로', /건축비는 평당 700만/.test(g.text) && /3만 3,058㎡/.test(g.text) && /취득세 1~3%/.test(g.text) && /월세 100만 원을 받으면/.test(g.text), g.text);
  const g2 = L.numGuard('한림읍 토지는 3.3㎡당 85만 원이에요.', [{ value: { nums: [{ k: '3.3㎡당', v: '85만 원' }] } }, users[0]], users);
  check('④ 도구에 있는 값이면 남김', !g2.dropped.length, g2);

  /* ⑤ 서버 v199: 규칙 0-6 조례 값 · 0-7 실질 답 먼저 · 요약 줄 */
  const gs = fs.readFileSync(path.join(ROOT, 'tools/agent-backend.gs'), 'utf8');
  check('⑤ 서버 v199 이상 · v199 요약 줄이 v198 위', Number((/const SERVER_VERSION = 'v(\d+)';/.exec(gs) || [])[1]) >= 199 && gs.indexOf('v199 변경 요약') > 0 && gs.indexOf('v199 변경 요약') < gs.indexOf('v198 변경 요약'));
  check('⑤ 0-6 조례 카드 값·조례 이름 우선', /조례 카드\(「○○ 도시계획 조례」 제○조 값\)가 있으면 반드시 그 조례 값과 조례 이름/.test(gs));
  check('⑤ 0-7 첫 문단은 실질 답 · 주의는 주의할 점에만', /'0-7\. 첫 문단은 질문에 대한 실질 답/.test(gs));
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
