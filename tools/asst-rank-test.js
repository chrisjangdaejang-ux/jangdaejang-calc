/* 지역 안 단지 순위 질문 회귀(대표 12/12 08:03 휴대폰 P0 — '대구에서 가장 비싼 아파트는?' → '가장동 삼성래미안1'·증평·전주 후보 되묻기) — 실행: node tools/asst-rank-test.js
   ① 의도: 시·도(별칭 포함) × '가장/제일/젤/최고' × '비싼/싼/거래 많은/평당' × 말끝 변형 — 모두 순위 의도 + 말한 시·도
   ② 모든 시·군·구 이름 × 같은 질문 — 그 구(같은 이름 구가 여러 시·도면 되묻기 amb, 시·도를 같이 말하면 그 시·도 안)
   ③ 이름 충돌: '가장동·제일동·신동·중동' 단지 질문, 단지 안 평형 비교는 순위 의도 아님
   ④ 순위 계산(공개 실거래 일부 tools/fixtures/asst-rank.json): 대구 1위·지역 밖 단지 없음 ⑤ 화면 연결(guide.js 가 단지 찾기 전에 순위·후보를 말한 지역으로 좁힘) */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../assets/asst-rank.js'), M = require('../assets/mine-core.js');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-rank.json'), 'utf8'));
const IX = { sido: FX.sido, sgg: FX.sgg, months: FX.months };
let ok = 0, bad = 0; const fails = {};
const check = (n, c, d) => { if (c) ok++; else { bad++; const k = n.split(':')[0]; fails[k] = (fails[k] || 0) + 1; if (fails[k] <= 5) console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 300) : ''); } };

/* ① 시·도 */
const SD = { s00: ['서울', '서울시'], s01: ['부산', '부산광역시'], s02: ['대구', '대구광역시', '대구시'], s03: ['인천'], s04: ['광주', '전남'], s05: ['대전'], s06: ['울산'], s07: ['세종'], s08: ['경기', '경기도'], s09: ['강원', '강원도'], s10: ['충북'], s11: ['충남', '충청남도'], s12: ['전북'], s13: ['경북', '경상북도'], s14: ['경남'], s15: ['제주', '제주도'] };
const MET = [['가장 비싼', 'hi'], ['제일 비싼', 'hi'], ['젤 비싼', 'hi'], ['최고로 비싼', 'hi'], ['가장 싼', 'lo'], ['제일 저렴한', 'lo'], ['젤 싼', 'lo'], ['거래 제일 많은', 'vol'], ['가장 많이 거래된', 'vol'], ['거래량 젤 많은', 'vol'], ['평당가 제일 비싼', 'pp'], ['3.3㎡당 가장 비싼', 'pp']];
const TAIL = ['아파트는?', '아파트 어디야', '아파트 알려줘', '아파트가 어디예요?', '단지 top 5', '아파트 어디에요ㅋ', '아파트'];
const PART = ['', '에서', '에서는', '에'];
let nQ = 0;
for (const [id, names] of Object.entries(SD)) for (const nm of names) for (const [w, m] of MET) for (const tl of TAIL) for (const pt of PART) {
  const q = `${nm}${pt} ${w} ${tl}`; nQ++;
  const it = R.intent(q), rg = R.regionOf(q, IX);
  check(`시도 의도: ${q}`, it && it.metric === m, it);
  /* '광주'는 광주광역시 다섯 구(전남광주통합특별시 전체가 아님 — 대표 12/26 09:38) */
  check(`시도 지역: ${q}`, nm === '광주' ? rg && rg.kind === 'sgg' && rg.id === id && rg.name === '광주광역시' && rg.codes.length === 5 : rg && rg.kind === 'sido' && rg.id === id, rg);
}
/* 말 순서 바꿈·띄어쓰기 없음 */
[['가장 비싼 아파트 대구에서 어디야', 's02', 'hi'], ['대구가장비싼아파트', 's02', 'hi'], ['비싼 아파트 순위 부산', 's01', 'hi'], ['서울 대장 아파트 어디예요', 's00', 'hi'], ['경기도에서 거래량 많은 단지 탑10', 's08', 'vol']]
  .forEach(([q, id, m]) => { nQ++; const it = R.intent(q), rg = R.regionOf(q, IX); check(`어순: ${q}`, it && it.metric === m && rg && rg.id === id, { it, rg }); });

/* ② 모든 시·군·구 */
const byName = {}; Object.entries(FX.sgg).forEach(([c, g]) => { (byName[g.name] = byName[g.name] || []).push(c); });
const short = s => (FX.sido.find(x => x.name === s) || {}).short || s;
for (const [code, g] of Object.entries(FX.sgg)) {
  const q = `${g.name}에서 가장 비싼 아파트는?`; nQ++;
  const rg = R.regionOf(q, IX), dup = byName[g.name].length > 1, one = Object.values(FX.sgg).filter(x => x.sido === g.sido).length === 1, sdId = (FX.sido.find(x => x.name === g.sido) || {}).id;
  if (one) { check(`구 하나뿐인 시·도: ${q}`, rg && (rg.id === sdId), rg); continue; }
  if (dup) check(`구 같은 이름 되묻기: ${q}`, rg && (rg.kind === 'amb' || (rg.kind === 'sido')) , rg);
  else if (g.name === '광주시') check(`'광주시'만(경기 광주시·광주광역시 두 곳) 되묻기: ${q}`, rg && rg.kind === 'amb' && rg.cands.some(c => c.code === code), rg);
  else check(`구 지역: ${q}`, rg && rg.kind === 'sgg' && rg.codes.indexOf(code) >= 0 && rg.codes.every(c => FX.sgg[c].sido === g.sido), rg);
  const q2 = `${short(g.sido)} ${g.name} 제일 싼 아파트`; nQ++;
  const r2 = R.regionOf(q2, IX);
  check(`시도+구: ${q2}`, r2 && r2.kind === 'sgg' && r2.codes.indexOf(code) >= 0 && r2.codes.every(c => FX.sgg[c].sido === g.sido), r2);
}

/* ③ 이름 충돌 — 단지·평형 질문은 순위 아님 */
['가장동 삼성래미안1 시세', '가장동 아파트 시세', '제일동 아파트 얼마', '신동 래미안 실거래', '중동 아파트 전세', '은마에서 가장 비싼 평형', '헬리오시티 제일 비싼 층', '강남구 가장 비싼 빌라', '가장 좋은 대출 상품', '제일 중요한 게 뭐예요?', '최고 금리 얼마예요']
  .forEach(q => { nQ++; check(`의도 아님: ${q}`, !R.intent(q), R.intent(q)); });
check('cleanName: 의도 말 지움', R.cleanName('대구에서 가장 비싼 아파트') === '대구 아파트', R.cleanName('대구에서 가장 비싼 아파트'));
check('지역 없음: 순위 의도만(화면이 지역을 물음)', R.intent('가장 비싼 아파트 어디야') && !R.regionOf('가장 비싼 아파트 어디야', IX));
check('경기 광주 → 경기 광주시(전남광주 아님)', (R.regionOf('경기 광주 가장 비싼 아파트', IX) || {}).id === 's08');
check('광주 → 광역(전남광주)', (R.regionOf('광주에서 제일 비싼 아파트', IX) || {}).id === 's04');
check('수원 → 수원시 4개 구', ((R.regionOf('수원 가장 비싼 아파트', IX) || {}).codes || []).length === 4);

/* ④ 순위 계산 — 대구(공개 실거래 일부). 대표 12/12 09:55: 기준 하나·실제 거래 달만·6개월 2건 이상·튀는 값 제외 */
const D = R.regionOf('대구에서 가장 비싼 아파트는?', IX), gu = c => (FX.sgg[c] || {}).name;
/* 순위 계산은 deal-rank.js(실제 계약) — 여기서는 도구로 부른 결과와 카드 모양만. 계산 전수 대조는 tools/rank-national-test.js·rank-true-test.js */
const DR = require('../assets/deal-rank.js'), rowsFor = async (k, g) => [['가나', 260000, 171.47, 47], ['다라', 240000, 204.07, 5], ['마바', 180000, 84.9, 12], ['사아', 90000, 59.9, 3], ['자차', 50000, 49.5, 2], ['카타', 30000, 39.5, 1]].map((x, i) => ({ date: '202612' + String(10 + i), dong: '범어동', name: x[0] + '단지' + g, jibun: '1', floor: x[3], area: x[2], amt: x[1], direct: i % 2, sub: '' }));
/* ④-2 이어 묻기(대표 09:56 '3.3㎡당 가장 비싼 순으로'가 기본 답으로) */
const P0 = { reg: D, metric: 'hi', opt: {} };
[['3.3㎡당 가장 비싼 순으로', f => f.metric === 'pp'], ['평당가 순으로 다시', f => f.metric === 'pp'], ['총액 순으로', f => f.metric === 'hi'], ['싼 순으로 보여줘', f => f.metric === 'lo'], ['거래 많은 순', f => f.metric === 'vol'],
 ['84㎡만', f => f.opt.aMin <= 84 && f.opt.aMax >= 85], ['34평만 보여줘', f => f.opt.aMin <= 85 && f.opt.aMax >= 85], ['수성구만', f => f.reg.kind === 'sgg' && f.reg.codes[0] === '27260'], ['10억 이하만', f => f.opt.pMax === 100000],
 ['5억 이상만', f => f.opt.pMin === 50000], ['더 보여줘', f => f.opt.off === 5], ['달서구에서 가장 싼 순으로', f => f.metric === 'lo' && f.reg.codes[0] === '27290']]
  .forEach(([q, ok]) => { const f = R.follow(q, P0, IX); check(`이어 묻기: ${q}`, f && ok(f), f); });
['고마워요', '은마 시세 알려줘', '양도세 얼마예요', '네'].forEach(q => check(`이어 묻기 아님: ${q}`, !R.follow(q, P0, IX), R.follow(q, P0, IX)));
{ const f84 = R.follow('84㎡만', P0, IX), fm = R.follow('더 보여줘', P0, IX); check('84㎡만: 전용 76~92㎡', f84.opt.aMin === 76 && f84.opt.aMax === 92, f84.opt); check('더 보여줘: 6위부터', fm.opt.off === 5, fm.opt); }

/* ⑤ 화면 연결 */
const GJ = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
check('guide.js: 순위 의도를 단지 이름 찾기·실제 AI 먼저보다 앞에서', GJ.indexOf("script('assets/asst-rank.js?v=9')") > 0 && GJ.indexOf('JDJ_ARANK') < GJ.indexOf('const aiFirstOn') && GJ.indexOf("stat('guide_rank'") > 0);
check('guide.js: 후보 단추는 말한 지역 안에서만(narrowC)', /말한 지역 밖 후보는 내지 않음/.test(GJ) && /if \(!cs\.length\) cs = null;/.test(GJ));

check('guide.js: 순위 카드 이어 묻기(rk)·단추로도 순위(btn 허용)·카드 줄 쌓기(li.st, 넘치지 않게)', /RK\.follow\(t, rkPrev, IX\)/.test(GJ) && /rk: \{ reg: rg, metric: rI\.metric/.test(GJ) && /\.gb\.card li\.st span\{display:block[^}]*white-space:normal[^}]*overflow-wrap:anywhere/.test(GJ) && /c\.stack \? 5 : 4/.test(GJ));

/* ⑥ 휴대폰 360·412px: 카드 안 어떤 글도 화면 밖으로 넘치지 않음(대표 09:55 — 값 칸이 오른쪽으로 넘쳐 화면이 넓어짐) */
(async () => {
  let pw = null; try { pw = require('playwright'); } catch (e) {}
  if (pw) {
    const css = (GJ.match(/\.gb\.card[^{]*\{[^}]*\}/g) || []).join('\n');
    const esc = x => String(x).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    const K0 = await DR.collect({ kind: 'apt', metric: 'hi', codes: ['27260'], months: 3, n: 5, rep: true, today: '2027-01-02', dataTo: '202612', rowsFor }), C = DR.card(K0, '대구 수성구', '최근 3개월', gu);
    check('카드: 제목·기간·단지마다 실제 계약·계약 건수와 단지 수', /실제 최고 계약/.test(C.head) && /2026\.10\.01~2026\.12\.31/.test(C.asOf) && C.stack === true && C.ex2.length === 5 && /^26억 원 · 전용 3\.3㎡당/.test(C.ex2[0][1]) && /계약 6건 · 단지 6곳/.test(C.ex), C);
    const li = C.ex2.map(r => `<li class="st"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></li>`).join('');
    const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:sans-serif}.wrap{padding:0 12px}.gb{border:1px solid #ddd;border-radius:14px;padding:12px}${css}</style><div class="wrap"><div class="gb bot card"><h3>${esc(C.head)}</h3><p>${esc(C.ex)}</p><ul>${li}</ul></div></div>`;
    let br = null;
    try { br = await pw.chromium.launch(); } catch (e) { br = null; }
    if (br) {
      for (const w of [360, 412]) {
        const pg = await br.newPage({ viewport: { width: w, height: 800 } }); await pg.setContent(html);
        const over = await pg.evaluate(vw => { let n = 0; document.querySelectorAll('.card *').forEach(el => { const r = el.getBoundingClientRect(); if (r.right > vw + 0.5) n++; }); return { n, sw: document.documentElement.scrollWidth }; }, w);
        check(`${w}px: 카드 안 글이 화면 밖으로 넘치지 않음·페이지 가로 스크롤 없음`, over.n === 0 && over.sw <= w, over);
        await pg.close();
      }
      await br.close();
    } else console.log('브라우저 없음 — 화면 넘침 확인 건너뜀');
  } else console.log('playwright 없음 — 화면 넘침 확인 건너뜀');
check('guide.js: 순위 카드도 도구와 같은 계산(deal-rank)', /JDJ_DEALRANK/.test(GJ) && /DRK\.collect\(/.test(GJ) && /DRK\.card\(R/.test(GJ));
/* ⑦ 실제 AI 도구 region_rank(화면 카드와 같은 자료·규칙) */
(async () => {
  const TL = require('../assets/assistant-tools.js'), OS = path.join(__dirname, 'fixtures', 'owner-seq');
  const ix = JSON.parse(fs.readFileSync(path.join(OS, 'index.json'), 'utf8'));
  const ROW = g => [[20261210, '범어동', '1', '가단지' + g, 171.47, 47, 260000, 0, ''], [20261211, '범어동', '2', '나단지' + g, 84.9, 5, 180000, 0, ''], [20261105, '범어동', '3', '다단지' + g, 84.2, 9, 90000, 1, '']], zl = require('zlib');
  const E = { ix, M, loadSido: async () => [], loadAux: async p => (/^tx\/apt\/27\d{3}$/.test(p) ? { y: { 2026: 3 }, at: 'r2', to: '20261211' } : null), getBin: async p => zl.gzipSync(JSON.stringify({ r: ROW(p.split('/')[2]) })) };
  const run = async a => TL.run({ tool: 'region_rank', args: a }, E);
  let r = await run({ region: '대구', metric: 'hi' });
  check('도구 region_rank: 대구 실제 최고 계약 5건·기준 기간·출처', r.ok && r.value.rows.length === 5 && /실제 최고 계약/.test(r.value.head) && /\d{4}\.\d{2}\.\d{2}~/.test(r.asOf) && /국토교통부/.test(r.src[0].t) && r.tbl.rows.length === 5, r);
  r = await run({ region: '대구 수성구', metric: 'pp', area: 84 });
  check('도구 region_rank: 수성구·84㎡·3.3㎡당 순', r.ok && r.value.rows.length === 2 && r.value.rows.every(x => /수성구/.test(x) && /전용 (7[6-9]|8\d|9[0-2])(\.\d)?㎡/.test(x)) && /3\.3㎡당/.test(r.value.head), r);
  r = await run({ region: '중구', metric: 'hi' }); check('도구 region_rank: 같은 이름 구는 되묻기', !r.ok && r.why === 'need', r);
  r = await run({ region: '가나다', metric: 'hi' }); check('도구 region_rank: 지역 못 찾으면 되묻기', !r.ok && r.why === 'need', r);
  r = await run({ region: '대구', metric: 'hi', offset: 5 }); check('도구 region_rank: offset 5 → 6위부터', r.ok && /^6\./.test(r.value.rows[0]), r.value && r.value.rows[0]);
  const LG = require('../assets/llm-gateway.js'), d = LG.toolDefs(TL).find(x => x.name === 'region_rank');
  check('도구 region_rank: 설명 600자 안·region 필수', d && d.description.length <= 600 && (d.parameters.required || []).indexOf('region') >= 0);
  check('서버: region_rank 허용·지시문 규칙', /'region_rank'[,\]]/.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'agent-backend.gs'), 'utf8')) && /region_rank 로 확인/.test(fs.readFileSync(path.join(__dirname, '..', 'tools', 'agent-backend.gs'), 'utf8')));
{ const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), H = require('../assets/assistant-hybrid.js'), T = require('../assets/assistant-tools.js');
  const e = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  check('지시문 37~39(참고 꼬리표·특정인 집·고급빌라) + 유명인 스위치 기본 켬', /'37\. 일반 지식/.test(gs) && /'38\. 특정인/.test(gs) && /'39\. 고급빌라/.test(gs) && /const CELEB_PRESS = true;/.test(gs) && /CELEB_PRESS \?/.test(gs));
  check('워커 빌드에 유명인 스위치', /'CELEB_PRESS'/.test(fs.readFileSync(path.join(__dirname, '..', 'worker', 'build.js'), 'utf8')));
  const h = H.md('본문이에요.\n**참고 · 일반 정보:** 고급 주택이 많은 동네예요.\n참고 · 언론 보도: 언론에 보도된 건물은 ○○빌이에요.\n참고 · 일반 정보: 3.3㎡당 2억이에요.', e);
  check('화면: 참고 꼬리표 두 종류·숫자 섞인 참고 줄도 보임(대표 12/22 일반 숫자 그대로)', /<span class="k">참고 · 일반 정보<\/span> 고급 주택/.test(h) && /참고 · 언론 보도<\/span>/.test(h) && /2억/.test(h), h);
  const a = H.html({ kind: 'ai', t: '첫 문단이에요.\n\n**  **' }, { esc: e, row: 1 });
  check('화면: 빈 \'설명 더 보기\' 숨김', !/설명 더 보기/.test(a), a);
  check('도구: region_rank dong·dongs·near(랜드마크 근처 12/26)·small', /dong: \{ type: 'str' \}, dongs: \{ type: 'str', max: 80 \}, near: \{ type: 'str', max: 30 \}, radius: \{[^}]*\}, small: \{ type: 'enum', opts: \['y'\] \}/.test(fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-tools.js'), 'utf8'))); }
console.log(`asst-rank(지역 순위·의도 말·이름 충돌): 질문 ${nQ}개 · ${ok} 통과 · ${bad} 실패`);
if (bad) { console.log('실패 갈래:', JSON.stringify(fails)); process.exitCode = 1; }
})();
})();
