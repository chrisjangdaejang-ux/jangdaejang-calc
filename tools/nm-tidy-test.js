/* 건물 이름 괄호 속 사람 이름 숨기기(assets/nm-tidy.js) 시험: node tools/nm-tidy-test.js
   실제 지번·실제 이름은 쓰지 않음(가짜 동·지번·이름). 전국 공개 파일 표본 결과(12/26): 가린 이름 34개, 지번+용도 꼴인데 둔 것 23개(회사·건물 구분) */
'use strict';
const T = require('../assets/nm-tidy.js'), fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const hide = [
  ['가나동 9999-99 업무시설 (홍길동)', '가나동 9999-99 업무시설'],
  ['가나동9999-9공동주택(김철수)', '가나동9999-9공동주택'],
  ['다라면 마바리 9999-1 공동주택 (이영희)', '다라면 마바리 9999-1 공동주택'],
  ['가나동 9999 제2종근린생활시설 (박민)', '가나동 9999 제2종근린생활시설'],
  ['가나동 9999-9 업무시설 (이상관)', '가나동 9999-9 업무시설'],          // 사람 이름이 '관'으로 끝나도 가림('별관'·'신관'만 둠)
  ['가나동9999-9공동주택(전용호)', '가나동9999-9공동주택'],
  ['가나동9999-99공동주택(김철수외1인)', '가나동9999-99공동주택'],
  ['가나동 9999-9 오피스텔 (최수)', '가나동 9999-9 오피스텔'],
  ['가나동2가 9-99 업무시설 ((주)가나종합개발 대표이사홍길동)', '가나동2가 9-99 업무시설'],   // 회사 이름 뒤 대표 이름(전국 표본 1건)
  ['공동주택/오피스텔 (홍길동)', '공동주택/오피스텔'],                                       // 용도만 있는 이름(전국 표본 1건)
];
for (const [a, b] of hide) t(T.tidyName(a) === b, '가림: ' + a, T.tidyName(a));
const keep = ['가나동9999-9공동주택(가동)', '가나동9999-9공동주택(에이동)', '가나동 9999-9 업무시설 (별관)', '가나동9999-9공동주택(다세대주택)', '가나동 9999-9 단독주택 (가나개발)',
  '가나동 9999-9 공동주택 (주식회사가나건설)', '가나동9999-9공동주택(B동)', '가나빌라(대치)', '한국가나회관(별관)', '가나역(차병원)', '가나주택2차(나동)', '가나동9999-9공동주택Theheim(더하임)',
  '가나하이빌(가나동9999-9공동주택)', '가나아파트', '가나동 9999-9 업무시설 (케이비가나신탁(주))', '가나동 9999-9 업무시설 (유)가나씨)', '공동주택(가동)', '가나오피스텔(가나)', '', null, 123];
for (const a of keep) t(T.tidyName(a) === a, '둠: ' + a, T.tidyName(a));
/* 문서 통째로(공개 파일 모양) — 제자리에서 정리, 숫자·다른 칸은 그대로 */
const doc = { b: [{ n: '가나동 9999-9 업무시설 (홍길동)', a: 30.5, t: ['가나동9999-9공동주택(김철수)', 3] }], d: ['가나동'], x: { y: { z: '가나빌라(가동)' } } };
T.tidyDoc(doc);
t(doc.b[0].n === '가나동 9999-9 업무시설' && doc.b[0].t[0] === '가나동9999-9공동주택' && doc.b[0].a === 30.5 && doc.x.y.z === '가나빌라(가동)', 'tidyDoc: 줄·배열 안 이름도 정리', doc);
/* 같은 함수가 모든 화면에: 공개 자료 JSON 을 읽는 화면마다 config.js 바로 뒤(데이터 읽기 전)에 nm-tidy.js, 연도 묶음(gz)도 trade-list 가 같은 함수로 */
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
for (const p of ['map/index.html', 'assistant/index.html', 'villa/index.html', 'mine/index.html', 'trades/index.html', 'parcel/index.html', 'index.html', 'oneroom/index.html', 'check/index.html'])
  t(/assets\/nm-tidy\.js\?v=\d+/.test(read(p)), '화면에 nm-tidy.js: ' + p);
t(read('sw.js').includes("'./assets/nm-tidy.js?v=2'"), 'sw 미리 저장');
t(/T\.tidyDoc\(j\)/.test(read('assets/trade-list.js')), 'trade-list 연도 묶음(gz)도 정리');
(async () => {
  const TL = require('../assets/trade-list.js'), zlib = require('zlib');
  const j = await TL.gunzipJson(zlib.gzipSync(Buffer.from(JSON.stringify({ r: [['20261101', '가나동', '9999-9', '가나동 9999-9 업무시설 (홍길동)']] }))));
  t(j.r[0][3] === '가나동 9999-9 업무시설' && j.r[0][2] === '9999-9', 'gunzipJson 결과 이름 정리', j);
  /* 브라우저 Response.json 고리: 공개 자료 주소만 정리 */
  if (typeof Response === 'function') {
    delete require.cache[require.resolve('../assets/nm-tidy.js')];
    global.window = global; global.location = new URL('https://chrisjangdaejang-ux.github.io/jangdaejang-calc/map/'); require('../assets/nm-tidy.js');   // 예전 주소(github.io) 화면에서 읽는 것처럼
    const mk = (u, body) => { const r = new Response(JSON.stringify(body)); Object.defineProperty(r, 'url', { value: u }); return r; };
    const a = await mk('https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/offi/00000.json', { n: '가나동 9999-9 업무시설 (홍길동)' }).json();
    const b = await mk('https://x.example/other.json', { n: '가나동 9999-9 업무시설 (홍길동)' }).json();
    t(a.n === '가나동 9999-9 업무시설' && b.n === '가나동 9999-9 업무시설 (홍길동)', 'Response.json: 공개 자료만 정리', [a, b]);
    delete global.window; delete global.location;
  }
  console.log(`nm-tidy: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
