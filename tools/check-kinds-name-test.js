/* 매물 가격 확인 — 오피스텔·빌라 글에서 건물 이름 읽기 회귀 시험(화면 실사용 시험 12/18, tools/page-sweep/check-kinds-sweep.js 에서 찾음)
   ① 종류 낱말(다세대·오피스텔·빌라·관리비 별도·신도시)이 건물 이름에 섞이지 않게
   ② '전남광주'는 시·도 낱말 ③ check/index.html findBld 낱말별 찾기 ④ guessSgg 시·군·구가 하나뿐인 세종  · 실행: node tools/check-kinds-name-test.js */
const fs = require('fs'), path = require('path');
const CK = require(path.join(__dirname, '..', 'assets', 'check-core.js'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const T = [
  ['강화군 강화읍 갑곳리 아인빌 다세대 5층 전세 9,400만', 'villa', '아인빌', 'jeonse'],
  ['울산 남구 극동 스타클래스 오피스텔 70㎡ 보증금 5,200 월세 59만원 관리비 별도', 'offi', '스타클래스', 'wolse'],
  ['전남광주 서구 상무리채2 오피스텔 30㎡ 보증금 1,200 월세 24만원', 'offi', '상무리채2', 'wolse'],   // 12/19: 자료에 상무리채1·상무리채2가 따로 있어 이름에 붙은 번호를 남김(대송현대2·푸른마을4와 같은 고침)
  ['경주시 구정동 동신캐슬2차 다세대 69㎡ 보증금 1,000 월 34', 'villa', '동신캐슬2차', 'wolse'],
  ['제주시 애월읍 광령리 자연숲 다세대 70㎡ 보증금 5,300 월 80', 'villa', '자연숲', 'wolse'],
  ['강남구 개포동 뉴아트빌라 빌라 전용 39㎡ 3층 매매 7억 6,000', 'villa', '뉴아트빌라', 'sale'],
  ['통영 대우빌라 84㎡ 2억', 'villa', '통영 대우빌라', 'sale'],   // '대우빌라'는 이름 그대로(빌라 낱말만 따로 있을 때 뺌)
];
for (const [t, ty, nm, k] of T) {
  const p = CK.parseListing(t);
  ok(p.type === ty, `종류 ${p.type} ≠ ${ty}: ${t}`);
  ok(p.name === nm, `이름 '${p.name}' ≠ '${nm}': ${t}`);
  ok(p.price && p.price.kind === k, `거래 ${p.price && p.price.kind} ≠ ${k}: ${t}`);
}
ok(CK.parseListing('전남광주 서구 상무리채 오피스텔 월세 1200/24').sido === '전남광주', "'전남광주'를 시·도로");
ok(CK.parseListing('세종시 보람동 스타힐타워 다세대 22㎡ 보증금 2,100 월 29').sido === '세종', "'세종시'를 시·도로");
/* 아파트 이름은 그대로(종류 낱말이 이름 안에 붙어 있으면 뺀 게 아님) */
ok(CK.parseListing('석사동 현진에버빌2차 43평 4억 4,100').name === '현진에버빌2차', '아파트 이름 유지');
ok(CK.parseListing('[대봉동] 더샵리비테르2차 30평 13/18층 급매 5억 2,300 융자없음').name === '더샵리비테르2차', '아파트 이름 유지 2');

/* check/index.html 의 findBld·guessSgg 를 꺼내 작은 자료로 돌려 봄 */
const html = fs.readFileSync(path.join(__dirname, '..', 'check', 'index.html'), 'utf8');
/* 12/20 화면 실사용 시험: '더스테이빌딩 다세대'는 빌라(이름의 '빌딩' 때문에 상가로 가던 것) · '드림하우스 빌라'처럼 '빌라'를 띄어 쓰면 아파트 자료에 같은 이름이 있어도 빌라 그대로 */
ok(CK.parseListing('세종시 반곡동 더스테이빌딩 다세대 44㎡ 보증금 1,500 월 45').type === 'villa', '이름에 빌딩 든 다세대 → 빌라');
{ const m = /&& !\/(\(\?:\^[^\n]*?)\/\.test\(text\)\) \{/.exec(html.split('\n').find(l => l.indexOf("p.type === 'villa' && S.t === 'apt'") >= 0) || '');
  ok(!!m, "check/index.html: 띄어 쓴 '빌라' 낱말이면 아파트로 바꾸지 않는 조건");
  if (m) { const re = new RegExp(m[1]); ok(re.test('용산구 효창동 드림하우스 빌라 전세 1억 8,400') && !re.test('통영 대우빌라 84㎡ 2억'), "띄어 쓴 '빌라'만 잡음(대우빌라는 이름)"); } }
const grab = (name) => { const i = html.indexOf('function ' + name + '('); let d = 0, j = html.indexOf('{', i); for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}' && --d === 0) break; } return html.slice(i, j + 1); };
const normLine = /const normN = [^\n]+/.exec(html)[0];
const S = { t: 'offi', ix: { sido: [{ name: '세종특별자치시', short: '세종' }, { name: '서울특별시', short: '서울' }, { name: '울산광역시', short: '울산' }], sgg: { '36110': { sido: '세종특별자치시', name: '세종시' }, '11680': { sido: '서울특별시', name: '강남구' }, '31140': { sido: '울산광역시', name: '남구' }, '11140': { sido: '서울특별시', name: '중구' } } } };
const fn = new Function('S', normLine + '\n' + grab('findBld') + '\n' + grab('guessSgg') + '\nreturn { findBld, guessSgg };')(S);
const doc = { units: [{ n: '울산역동문디이스트', d: '교동리', t: [1, 2] }, { n: '울산역신도시푸르지오', d: '교동리', t: [1] }, { n: '스타클래스', d: '삼산동', t: [1] }] };
ok((fn.findBld(doc, '울산역 동문디이스트')[0] || {}).n === '울산역동문디이스트', "낱말별 찾기 '울산역 동문디이스트'");
ok(fn.findBld(doc, '스타클래스').length === 1, '통째로 맞으면 그대로');
ok(fn.findBld(doc, '없는건물 이름').length === 0, '안 맞으면 빈 목록');
ok(fn.guessSgg('', '세종시 보람동 스타힐타워 다세대') === '36110', '세종: 구 낱말 없어도 세종시');
ok(fn.guessSgg('', '서울 역삼동 오피스텔') === '', '서울: 구 낱말 없으면 고르지 않음');
ok(fn.guessSgg('남구', '울산 남구 극동 스타클래스') === '31140', '울산 남구');
ok(fn.guessSgg('강남구', '강남구 역삼동') === '11680', '강남구');
console.log(`check-kinds-name: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
