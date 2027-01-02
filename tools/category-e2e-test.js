/* 부동산 종류(카테고리)별 끝까지 시험 — 대표 2026-12-19 18:07 지시(engine #381)
   홈에서 종류를 누르고 → 지역으로 통계를 찾고 → 결과 숫자가 원자료와 맞는지 → 그래프가 제대로 그려졌는지 → 지도로 이어지는지를
   사람이 누르는 순서대로 휴대폰 3크기(360×800·390×844·412×915)·PC(1280×800)에서 확인한다.

   실행: node tools/category-e2e-test.js </dev/null
         CAT_BASE=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/ node tools/category-e2e-test.js   (운영 사이트를 직접)
         --only=아파트,토지   (종류 이름 일부)   --views=390,1280   --regions=강남,해남
   CAT_BASE 가 없으면 이 저장소 파일 + 실제 공개 데이터(gh-pages 지금 판)를 tools/e2e/server.js 로 띄워 시험한다.
   결과: 화면에 종류 × 화면 크기 표 + /tmp/cat-e2e/result.json · 화면 사진 /tmp/cat-e2e/*.png. 실패가 있으면 종료 코드 1.

   종류마다 확인하는 것
   ① 홈에서 그 종류로 가는 길(글자 그대로 보이는 링크)이 있고, 눌렀을 때 그 종류 화면이 열림
   ② 지역 4곳(서울 강남구·경기 수원시·부산 해운대구·전남 해남군)을 화면의 칸으로 골라 결과가 나옴
   ③ 결과 숫자: 금액이 비어 있지 않고 NaN·undefined 가 없으며, 실거래 금액 하나를 그 화면이 받은 원자료(JSON)에서 그대로 찾을 수 있음
   ④ 그래프: 그림(svg·canvas)이 실제 크기로 그려지고 선·점이 있으며, 화면 밖으로 잘리거나 다른 칸에 가려지지 않음
   ⑤ 지도: 결과에서 '지도' 링크를 눌러 지도가 열리고 표시(핀·동네 묶음·구역)가 1개 이상
   ⑥ 화면 오류(콘솔 오류·스크립트 오류·같은 사이트 404)가 없음

   2026-12-20 보강(engine #381 ChatGPT 12/19 12:36·14:36 독립 검토 — 시험이 놓친 구멍):
   · 화면이 실제로 보여 준 값만 대조(토지 중앙값이 화면에 없는데 원자료 값으로 채워 합격하던 것 막음) — 정답 계산기가 고르는 열쇠(동·건물·지번·이름)도 화면 글에서 읽어 같이 비교(same()이 동을 빼던 것 막음)
   · 그래프: 요청한 달 = 화면이 보여 준 달, 응답 개수·겹침, 조회 실패, 자료 없는 달(값을 지어내지 않는지), 토지 막대는 원자료 달 목록과 1:1(36개 전부, 빠짐·겹침 없음)
     + 일부러 망가뜨린 경우(키보드가 같은 달에 멈춤·빈 응답·막대 빠짐/겹침·중앙값 미표시·다른 동)는 반드시 불합격인지 시작할 때 스스로 점검
   · 홈에서 실제로 누른 링크가 연 주소에서 지역 고르기를 시작(홈 클릭과 따로 다른 주소를 열지 않음). 건물(통건물)은 통건물만 골라진 채로 열려야 함
   · 아파트: 미래가치 점수(2차 출시)를 기다리지 않음 — 시세가 먼저 보이고, 1차에는 미래가치 문구·점수가 결과에 없어야 함
   · 원룸·투룸 추가(11종) · 아파트가 아닌 종류가 아파트 지도로 열리면 '주변 아파트 · ○○ 거래 지도 아님' 안내가 있어야 함 */
'use strict';
/*NLSWEEP*/if (process.env.CI && process.env.PLAYWRIGHT_PATH) { const z = require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, 'name-links-screen-test.js'), '--sd=all', '--skip=200', '--sec=286'], { stdio: 'inherit', env: Object.assign({}, process.env, { NL_PAR: '8' }) }); process.exit(z.status); }
/* 합치기 전 전체 시험(pr-test.yml: tools/*-test.js 를 5분 안에 하나씩)에서는 '한 벌'만(12/26): 11종 × 412×915 × 서울 강남구, 네트워크·응답 지연으로 결과가 안 나온 경우만 최대 2번 다시(사이 4·8초 기다림, 늦거나 실패한 공개 자료 요청은 로그에) — 화면 오류·숫자 불일치는 다시 하지 않음 — 약 1~2분.
   전체(11종 × 화면 4 × 지역 4)는 20분쯤이라 직접 실행(또는 CAT_E2E=1)으로. CI 에 브라우저(playwright·chromium)가 없으면 건너뜀(워크플로는 그대로) */
const CI_SMOKE = !!process.env.CI && process.env.CAT_E2E !== '1';
const fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright')); } catch (e2) { chromium = null; } }
if (!chromium || (CI_SMOKE && (() => { try { return !fs.existsSync(chromium.executablePath()); } catch (e) { return true; } })())) {
  if (CI_SMOKE || process.env.CAT_SKIP_NOBROWSER === '1') { console.log('카테고리 끝까지 시험: 이 환경에 브라우저(playwright·chromium)가 없어 건너뜀 — 직접 실행: node tools/category-e2e-test.js'); process.exit(0); }
  throw new Error('playwright 를 찾지 못했어요');
}
const L = require('./e2e/lib');
const zlib = require('zlib'), TLX = require('../assets/trade-list.js'), CBX = require('../assets/comm-bldg.js');

const OUT = process.env.CAT_OUT || '/tmp/cat-e2e';
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3).split(',').filter(Boolean);
const ONLY = CI_SMOKE ? [] : arg('only'), VONLY = CI_SMOKE ? ['412'] : arg('views'), RONLY = CI_SMOKE ? ['강남'] : arg('regions');
const RETRY = CI_SMOKE ? 2 : Math.max(0, +(process.env.CAT_RETRY || (arg('retry')[0] || 0)) || 0);   // 다시 시도 최대 횟수 — 12/26: 네트워크·응답 지연으로 결과가 안 나온 실패만(아래 netFail), 화면 오류·숫자 불일치는 다시 하지 않음
const RETRY_WAIT = +(process.env.CAT_RETRY_WAIT || 4000);   // 다시 시도 전 기다림(ms, 회차마다 늘림)
const SLOW_MS = +(process.env.CAT_SLOW_MS || 6000);         // 이보다 오래 걸린 공개 자료 요청은 '늦은 요청'으로 기록
/** 이번 실패가 네트워크·응답 지연 탓인지 — 결과가 안 나온 종류의 실패이고, 화면 오류·숫자 불일치가 없고, 공개 자료 요청 실패·시간 초과·늦은 요청이 있었을 때만 */
function netFail(r, W) {
  const why = (r.why || []).join(' | ');
  if (W.errs.length) return false;                                                   // 스크립트·콘솔 오류·같은 사이트 404 = 화면 문제
  if (/≠|불일치|일치하지|겹친 달|빠진 달|기간 밖|다른 동|지어내|모양이 다름|미래가치/.test(why)) return false;   // 숫자·내용 대조 실패 = 진짜 실패
  const noResult = /결과가 나오지 않음|고를 것이 없음|비어 있음|불러오지 못|시간 초과|Timeout|timeout|멈춤/.test(why);
  return noResult && (W.net.length > 0 || W.slow.length > 0 || /Timeout|timeout|시간 초과/.test(why));
}
const netLog = W => [...W.net.slice(0, 3).map(x => `요청 실패 ${x.why}: ${x.u}`), ...W.slow.slice().sort((a, b) => b.ms - a.ms).slice(0, 3).map(x => `늦은 요청 ${(x.ms / 1000).toFixed(1)}초: ${x.u}`)];
const ALL_VIEWS = [{ w: 360, h: 800, m: true }, { w: 390, h: 844, m: true }, { w: 412, h: 915, m: true }, { w: 1280, h: 800, m: false }];
const VIEWS = ALL_VIEWS.filter(v => !VONLY.length || VONLY.includes(String(v.w)));
const ALL_REGIONS = [
  { n: '서울 강남구', sd: /서울/, g: /^강남구/ },
  { n: '경기 수원시', sd: /경기/, g: /수원/ },
  { n: '부산 해운대구', sd: /부산/, g: /해운대/ },
  { n: '전남 해남군', sd: /전남|전라남/, g: /해남/ }
];
const REGIONS = ALL_REGIONS.filter(r => !RONLY.length || RONLY.some(x => r.n.includes(x)));

/* ---------- 종류별 길 ----------
   home: 홈 화면에서 누를 링크(보이는 글자 · 주소). page: 눌렀을 때 열려야 하는 화면 주소.
   steps: 화면의 고르기 칸 [칸, 고를 것] — 'sd'/'g' = 지역, 'best' = 숫자(건수)가 가장 큰 칸, 'try' = 결과가 나올 때까지 위에서부터 차례로.
   res: 결과가 나오는 칸. amt: 원자료와 맞춰 볼 금액 바로 앞 글자. map: 결과 안의 지도 링크. */
const CATS = [
  { cat: '아파트', home: { text: /^아파트$|아파트 시세|내 집 시세/, href: /mine\/(\?t=a)?$|mine\/$/ }, page: 'mine/', pageRe: /\/mine\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#danji', 'try']], res: '#res', amt: /거래금액/ },
  { cat: '연립·다세대(빌라)', scope: true, home: { text: /빌라|연립|다세대/, href: /mine\/\?t=v/ }, page: 'mine/?t=v', pageRe: /\/mine\/\?.*t=v/,
    steps: [['#vlSd', 'sd'], ['#vlG', 'g'], ['#vlD', 'try'], ['#vlB', 'try']], res: '#vlRes', amt: /최근 거래가|거래금액/ },
  { cat: '오피스텔', scope: true, home: { text: /오피스텔/, href: /mine\/\?t=o/ }, page: 'mine/?t=o', pageRe: /\/mine\/\?.*t=o/,
    steps: [['#ofSd', 'sd'], ['#ofG', 'g'], ['#ofD', 'try'], ['#ofB', 'try']], res: '#ofRes', amt: /거래금액|최근 거래가|마지막 거래/ },
  { cat: '단독·다가구', scope: true, home: { text: /단독|다가구/, href: /jeonse\/\?k=d|stats\/\?kind=house/ }, page: 'jeonse/?k=d', pageRe: /\/jeonse\/\?.*k=d|\/stats\/\?.*kind=house/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#dong', 'try']], res: '#res', row: '#res .tbl tbody tr.on', amt: null, tries: 12 },
  { cat: '상가(구분상가)', home: { text: /상가/, href: /mine\/\?t=c$/ }, page: 'mine/?t=c', pageRe: /\/mine\/\?.*t=c(?!.*ck=g)/, mapTypes: { c: true, g: false },
    steps: [['#cmSd', 'sd'], ['#cmG', 'g'], ['#cmD', 'try'], ['#cmB', 'try']], res: '#cmRes', amt: /거래금액/ },
  /* 홈 단추가 통건물만 골라진 화면(mine/?t=c&ck=g)을 열어야 함 — 예전 map/?k=bld 는 구분상가까지 함께 골라졌음(ChatGPT 12/19). 시험은 통건물 단추를 대신 누르지 않고 '이미 눌려 있는지'만 봄 */
  { cat: '건물(통건물)', home: { text: /건물|빌딩/, href: /mine\/\?t=c&ck=g$/ }, page: 'mine/?t=c&ck=g', pageRe: /\/mine\/\?.*t=c.*ck=g/, mapTypes: { c: false, g: true },
    steps: [['#cmSd', 'sd'], ['#cmG', 'g'], ['#cmSeg [data-k="g"]', 'pressed']], res: '#cmRes', row: '#cmRes .cm-tr', amt: null },
  { cat: '토지', home: { text: /토지|땅/, href: /land\/|map\/\?k=land/ }, page: 'land/', pageRe: /\/land\/|\/map\/\?.*k=land/,
    steps: [['#sd', 'sd'], ['#sg', 'g'], ['#em', 'try']], fill: [['#price', '100,000,000'], ['#area', '330']], go: '#go', res: '#res', row: '#sigPrice table.jt tbody tr', rowId: true, rowCount: true, amt: null, tries: 12 },
  { cat: '분양·분양권', home: { text: /분양/, href: /bunyang\// }, page: 'bunyang/', pageRe: /\/bunyang\//,
    steps: [['#fSido', 'sd'], ['#fSgg', 'g']], res: '#list', names: '#list .card .nm', noChart: '분양 단지 목록(그래프 대신 단지별 분양가·일정 표)', mapClick: '#vMap' },
  { cat: '정비(재개발·재건축)', home: { text: /재개발|재건축|정비/, href: /villa\// }, page: 'villa/zone/', pageRe: /\/villa\//,
    steps: [['#fSd', 'sd'], ['#fGu', 'g']], res: 'main', names: '.zc .nm', inlineMap: true, countRe: /(\d[\d,]*)곳/, sidoFallback: true },
  { cat: '전월세', home: { text: /전세|월세/, href: /jeonse\/$/ }, page: 'jeonse/', pageRe: /\/jeonse\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g'], ['#danji', 'try']], res: '#res', row: '#deals tbody tr', amt: null },
  /* 원룸·투룸(대표 12/19 21:20 1차 출시 전) — 숫자는 계약 중간값이라 원자료 낱개 금액 찾기 대신 정답 계산기(중간값을 원자료에서 따로 계산)로만 대조 */
  { cat: '원룸·투룸', scope: true, home: { text: /원룸|투룸/, href: /oneroom\/$/ }, page: 'oneroom/', pageRe: /\/oneroom\/(\?|$)/,
    steps: [['#sido', 'sd'], ['#sgg', 'g']], res: '#res', ready: '#res .dhead h2', noRaw: true, amt: null }
].filter(c => !ONLY.length || ONLY.some(x => c.cat.includes(x)));

/* ---------- 도우미 ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const safe = s => String(s).replace(/[^\w가-힣]+/g, '_').slice(0, 60);
/** '9억 1,000만원' · '7,250만 원' · '6억원' → 만 원 */
function manOf(s) {
  const m = /(?:(\d[\d,]*)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*원?/.exec(s); if (!m || (!m[1] && !m[2])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 10000 : 0) + (m[2] ? +m[2].replace(/,/g, '') : 0);
}
const AMT_RE = /(\d[\d,]*\s*억(?:\s*\d[\d,]*\s*만)?\s*원?|\d{1,3}(?:,\d{3})+\s*만\s*원?|\d{1,3}\s*만\s*원)/g;
/** 원자료 JSON 안의 모든 정수(문자열 속 숫자 포함) */
function numsOf(txt, set) { const re = /\d{3,}/g; let m; while ((m = re.exec(txt))) set.add(+m[0]); return set; }

/** 고른 칸 글자 → 원자료 기록을 가려낼 이름(건물 이름·지번·동). 지역 이름(구·시)은 파일 전체에 흔해서 뺌 */
function identsOf(picked, R) {
  const out = [];
  picked.slice(2).filter(Boolean).reverse().forEach(t => String(t).split(/\s*·\s*|\s*\(|\)\s*|\s+/).forEach(x => { x = x.replace(/[()]/g, '').trim(); if (x.length >= 2 && !/^\d+곳$|^(서울|경기|부산|전남)|구$|군$|시$|년$|건$|곳$|^\d{1,2}$|근린생활|업무|판매|통건물/.test(x) && !out.includes(x)) out.push(x); }));
  return out;
}
/** 원자료 JSON 을 구조대로 훑어, 값 n(만 원 — 또는 원 단위를 1만으로 나눠 반올림한 값)이 '고른 곳' 기록 안에 있는지 → '파일 n·이름' | ''
    같은 기록 = 그 값을 감싼 칸들(바로 위 네 겹 배열·객체)의 글자나, 위쪽 열쇠(동 이름 등)에 고른 건물·지번·동 이름이 있음.
    문자열 안에 묶인 숫자(예: '20241015:91000;…')도 숫자로 봄. */
function findRec(raws, n, idents, exact) {
  if (n == null || !idents.length) return '';
  const eq = v => v === n || (!exact && v >= 10000 && Math.round(v / 10000) === n);
  const numsIn = x => typeof x === 'number' ? [x] : typeof x === 'string' ? (x.match(/\d+/g) || []).map(Number) : [];
  const strIn = c => (Array.isArray(c) ? c : Object.values(c)).filter(v => typeof v === 'string').join(' ');
  const idIn = (str) => idents.find(id => str.includes(id));
  for (let fi = 0; fi < raws.length; fi++) {
    let J; try { J = JSON.parse(raws[fi]); } catch (e) { continue; }
    let found = '';
    const walk = (node, keys, parents) => {
      if (found) return;
      if (node && typeof node === 'object') {
        const ps = parents.concat([node]).slice(-4);
        for (const [k, v] of Object.entries(node)) { walk(v, Array.isArray(node) ? keys : keys.concat([k]), ps); if (found) return; }
        return;
      }
      if (!numsIn(node).some(eq)) return;
      /* 이름이 둘 이상이면 둘 다 같은 기록에 있어야(같은 읍의 다른 리·같은 동의 다른 건물로 우연히 맞는 것 막기) */
      const ctx = keys.join(' ') + ' ' + parents.map(strIn).join(' ') + ' ' + (typeof node === 'string' ? node : '');
      const got = idents.filter(id => ctx.split(/[\s·()|,]+/).includes(id) || (id.length >= 3 && ctx.includes(id)));
      if (got.length >= Math.min(2, idents.length)) found = `파일${fi + 1}·${got.join('·')}`;
    };
    walk(J, [], []);
    if (found) return found;
  }
  return '';
}


/* ---------- 정답 계산기(원자료 구조 그대로) — ChatGPT 독립 QA(#381 20:33) 요청 ----------
   화면이 받은 공개 파일을 시험이 따로 읽어, 고른 기록(주소에 적힌 구 코드·동·지번·이름·평형)을 열쇠로 찾고
   그 기록의 '가장 최근 거래'(계약일·금액)나 건수를 계산해 화면 첫 줄과 똑같은지 본다. 일부러 1만 원·하루 틀린 값은 반드시 불일치여야 함. */
const ymdOf = s => { const m = /(\d{2,4})\.(\d{1,2})\.(\d{1,2})/.exec(String(s || '')); if (!m) return null; const y = m[1].length === 2 ? '20' + m[1] : m[1]; return +(y + m[2].padStart(2, '0') + m[3].padStart(2, '0')); };
function fileJ(W, re) { for (let i = W.files.length - 1; i >= 0; i--) if (re.test(W.files[i])) { try { return JSON.parse(W.raw[i]); } catch (e) { return null; } } return null; }
const newest = list => (list || []).filter(t => Array.isArray(t) && /^\d{8}$/.test(String(t[0]))).slice().sort((a, b) => +b[0] - +a[0])[0] || null;
/** 화면 글에서 label 뒤 첫 '날짜 … 금액'(dateFirst) 또는 '금액 … 날짜' */
function shownTrade(txt, label, amtFirst) {
  const i = label ? txt.search(label) : 0; if (i < 0) return null;
  const t = txt.slice(i);
  const re = amtFirst ? new RegExp('(' + AMT_RE.source + ')[\\s\\S]{0,40}?(\\d{2,4}\\.\\d{1,2}\\.\\d{1,2})') : new RegExp('(\\d{2,4}\\.\\d{1,2}\\.\\d{1,2})[\\s\\S]{0,80}?(' + AMT_RE.source + ')');
  const m = re.exec(t); if (!m) return null;
  return amtFirst ? { ymd: ymdOf(m[m.length - 1]), man: manOf(m[1]) } : { ymd: ymdOf(m[1]), man: manOf(m[2]) };
}
/** 결과 머리(이름·위치 줄)에서 화면이 보여 준 동·지번을 읽음 — '서울특별시 강남구 대치동 316 · 1979년 준공' / '전세 · 경기도 수원시 권선구 권선동 1234 · …'
    sgg = 고른 시·군·구가 위치 줄에 있는지(지역이 바뀌지 않았는지) */
function parseLoc(loc, R) {
  const seg = String(loc || '').split(/\s*·\s*/).find(x => R.sd.test(x.trim().split(/\s+/)[0] || '')) || '';
  const t = seg.trim().split(/\s+/), gi = t.findIndex(x => R.g.test(x));
  if (gi < 0) return { sgg: false, dong: '', jibun: '' };
  let k = gi + 1; while (k < t.length && /[시군구]$/.test(t[k])) k++;   // '수원시 권선구' 처럼 두 낱말인 시·군·구
  const two = /[읍면]$/.test(t[k] || '') && /리$/.test(t[k + 1] || '');   // 군의 법정동 = '해남읍 구교리'(읍·면 + 리 두 낱말)
  return { sgg: true, dong: two ? t[k] + ' ' + t[k + 1] : (t[k] || ''), jibun: t.slice(k + (two ? 2 : 1)).join(' ') };
}
/** '687만 원' · '1억 2,000만 원' · '9,500원' → 원(자료 부족·없음 → null) */
function wonOf(x) {
  const t = String(x == null ? '' : x).replace(/\u2060/g, '');
  const m = /(?:(\d[\d,]*)\s*억)?\s*(?:(\d[\d,]*)\s*만)?\s*(?:(\d[\d,]*)\s*)?원/.exec(t); if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return (m[1] ? +m[1].replace(/,/g, '') * 1e8 : 0) + (m[2] ? +m[2].replace(/,/g, '') * 1e4 : 0) + (m[3] ? +m[3].replace(/,/g, '') : 0);
}
/** 땅 화면 금액 규칙(1만 원 이상은 만 원 단위 반올림)대로 원자료 값을 맞춤 */
const wonShown = v => v == null ? null : v >= 1e4 ? Math.round(v / 1e4) * 1e4 : Math.round(v);
const numOf = x => { const m = /(\d[\d,]*)/.exec(String(x == null ? '' : x)); return m ? +m[1].replace(/,/g, '') : null; };
/* 원룸·투룸 정답(원자료에서 따로 — 화면 코드 assets/oneroom-core.js 를 쓰지 않음): 원룸 = 전용 33㎡ 이하 · 갱신(구분 1) 뺌 · 최근 12개월(자료 끝 달 포함) */
const median = a => { if (!a.length) return null; const x = [...a].sort((p, q) => p - q), k = (x.length - 1) / 2; return (x[Math.floor(k)] + x[Math.ceil(k)]) / 2; };
function oneroomFiles(W, q) { const g = q.get('g'); return { g, v: fileJ(W, new RegExp('^data/rent/v/' + g + '\\.json$')), o: fileJ(W, new RegExp('^data/rent/o/' + g + '\\.json$')), d: fileJ(W, new RegExp('^data/rent/d/' + g + '\\.json$')) }; }
function oneroomDeals(F, lo) { const out = []; for (const f of [F.v, F.o]) for (const u of (f && f.units) || []) for (const t of u[10] || []) if (t[0] >= lo && t[1] > 0 && t[1] <= 33 && t[3] >= 0 && t[5] !== 1) out.push(t); return out; }
const ORACLE = {
  '아파트': (W, q, txt, row, hd) => { const [code, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/price/' + code + '\\.json$')); if (!J) return { why: 'price 파일 없음' };
    const u = (J.units || []).find(x => x[0] === code && x[1] === dong && x[8] === jibun && x[2] === name && x[3] === band); if (!u) return { why: `단지 기록 없음(${name} ${band})` };
    const t = newest((u[11] || []).filter(x => !x[4])), sh = shownTrade(txt, /최근 실거래/), L = parseLoc(hd.loc, hd.R);
    return { want: t && { ymd: +t[0], man: t[3], name: u[2], dong: u[1], jibun: u[8] }, got: sh && { ymd: sh.ymd, man: sh.man, name: hd.h, dong: L.dong, jibun: L.jibun }, key: `${name} ${band}` }; },
  '연립·다세대(빌라)': (W, q, txt, row, hd) => { const code = q.get('vg'), [dong, jibun, name] = String(q.get('vb') || '').split('|');
    const J = fileJ(W, new RegExp('^data/villa/' + code + '\\.json$')); if (!J) return { why: 'villa 파일 없음' };
    const b = (J.b || []).find(x => x.d === dong && x.j === jibun && (x.n || '') === (name || '')); if (!b) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = (b.tr || []).slice().sort((a, c) => +c[0] - +a[0])[0], sh = shownTrade(txt, /최근 거래가/, true), L = parseLoc(hd.loc, hd.R);
    return { want: t && { ymd: +t[0], man: +t[1], dong: b.d, jibun: b.j }, got: sh && { ymd: sh.ymd, man: sh.man, dong: L.dong, jibun: L.jibun }, key: `${b.n || ''} ${jibun}` }; },
  '오피스텔': (W, q, txt, row, hd) => { const code = q.get('og'), [dong, jibun] = String(q.get('ob') || '').split('|');
    const J = fileJ(W, new RegExp('^data/offi/' + code + '\\.json$')); if (!J) return { why: 'offi 파일 없음' };
    const u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = newest(u.t), sh = shownTrade(txt, /거래금액/), L = parseLoc(hd.loc, hd.R);
    return { want: t && { ymd: +t[0], man: t[3], dong: u.d, jibun: u.j }, got: sh && { ymd: sh.ymd, man: sh.man, dong: L.dong, jibun: L.jibun }, key: `${dong} ${jibun}` }; },
  '상가(구분상가)': (W, q, txt, row, hd) => { const code = q.get('cg'), [dong, jibun] = String(q.get('cb') || '').split('|');
    const J0 = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J0) return { why: 'comm 파일 없음' };
    const J = commWithTx(W, J0, code), u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: `건물 기록 없음(${dong} ${jibun})` };
    const t = newest(u.t), sh = shownTrade(txt, /거래금액/), L = parseLoc(hd.loc, hd.R);
    return { want: t && { ymd: +t[0], man: t[3], dong: u.d, jibun: u.j }, got: sh && { ymd: sh.ymd, man: sh.man, dong: L.dong, jibun: L.jibun }, key: `${dong} ${jibun}` }; },
  '건물(통건물)': (W, q, txt, row) => { const code = q.get('cg');
    const J0 = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J0) return { why: 'comm 파일 없음' };
    const J = commWithTx(W, J0, code);   // 화면은 이번 달 신고 거래까지 이어 붙여 보여 줌(지난달까지 파일 tr 만 보면 12월 거래를 틀렸다고 함)
    /* 최근 거래 줄: '2026.11.24 · 논현동 1** … 75억' — 화면 줄의 동을 읽어 원자료 거래의 동과 비교 */
    const t = newest(J.tr && J.tr.g), sh = shownTrade(row || '', null), dm = /\d{2,4}\.\d{1,2}\.\d{1,2}\s*·\s*([^\s·]+[읍면]\s+[^\s·]+리|[^\s·]+)/.exec(row || '');
    return { want: t && { ymd: +t[0], man: t[8], dong: t[1] }, got: sh && { ymd: sh.ymd, man: sh.man, dong: dm ? dm[1] : undefined }, key: `${code} 통건물 최근 거래` }; },
  '전월세': (W, q, txt, row, hd) => { const code = q.get('g'), [, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/rent/' + code + '\\.json$')); if (!J) return { why: 'rent 파일 없음' };
    const u = (J.units || []).find(x => Array.isArray(x) && x.includes(dong) && x.includes(band) && (x.includes(name) || x.includes(jibun))); if (!u) return { why: `단지 기록 없음(${name} ${band})` };
    const t = newest(u[10]), sh = shownTrade(row || '', null), L = parseLoc(hd.loc, hd.R);
    return { want: t && { ymd: +t[0], man: t[3], name, dong }, got: sh && { ymd: sh.ymd, man: sh.man, name: hd.h, dong: L.dong }, key: `${name} ${band}` }; },
  '단독·다가구': (W, q, txt, row, hd) => { const code = q.get('g'), dong = q.get('d'), band = q.get('b');
    const J = fileJ(W, new RegExp('^data/rent/d/' + code + '\\.json$')); if (!J) return { why: 'rent/d 파일 없음' };
    const u = (J.units || []).find(x => x[0] === dong && x[1] === band); if (!u) return { why: `동·면적대 기록 없음(${dong} ${band})` };
    const m = /전세\s*(\d+)[\s\S]*?월세\s*(\d+)/.exec(row || ''), c0 = (hd.cells || [])[0];
    return { want: { nj: u[2], nw: u[3], band: u[1], dong: u[0] }, got: m ? { nj: +m[1], nw: +m[2], band: c0, dong: String(hd.h || '').replace(/\s*단독·다가구.*$/, '').trim() } : null, key: `${dong} ${band}` }; },
  /* 토지: 표 한 줄의 칸을 하나씩 — 지목 · 일반 거래 건수 · 3.3㎡당 가운데값(원자료 ㎡당 × 3.3058, 화면 L.won 처럼 만 원 반올림)(화면에 '자료 부족'이면 원자료도 값이 없어야) · 지분 거래 건수 + 읍·면·동 */
  '토지': (W, q, txt, row, hd) => { const code = q.get('c'), emd = q.get('e');
    const J = fileJ(W, new RegExp('^data/land/' + code + '\\.json$')); if (!J) return { why: 'land 파일 없음' };
    const cells = hd.cells || []; if (cells.length < 4) return { why: `표 칸이 ${cells.length}개뿐(지목·건수·가운데값·지분 4칸이어야)` };
    const jm = cells[0], pj = J.e && J.e[emd] && J.e[emd].pj && J.e[emd].pj[jm]; if (!pj) return { why: `동·지목 기록 없음(${emd} ${jm})` };
    const where = String(hd.where || '').trim().split(/\s+/).pop();
    return { want: { jm, n: pj[0], med: wonShown(pj[2] == null ? null : pj[2] * 3.3058), share: pj[5], emd }, got: { jm: cells[0], n: numOf(cells[1]), med: wonOf(cells[2]), share: numOf(cells[3]), emd: where }, key: `${emd} ${jm}`, shown: cells.join(' | ') }; },
  /* 원룸·투룸: 화면 '월세 (보통)'·'전세 (보통)' 칸 = 원자료에서 따로 계산한 중간값(월세는 소수 첫째 자리, 전세는 만 원 반올림) + 머리의 지역
     기간 = 자료가 덮는 마지막 계약일(min(파일 끝 달 말일 또는 그 달 실제 마지막 계약일 last, 받은 날 — 판 표시 'YYYY-MM-DD/…'))까지 최근 12개월, 날짜 단위(대표 2026-12-20 08:02 '통계가 있는 날짜로').
     시험은 날짜 창을 따로 셈(화면 코드 period-core 를 쓰지 않음) */
  '원룸·투룸': (W, q, txt, row, hd) => { const F = oneroomFiles(W, q), M = F.v || F.o || F.d; if (!M) return { why: 'rent/v·rent/o 파일 없음' };
    const D8 = d => +(String(d.getUTCFullYear()) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0'));
    const ends = [F.v, F.o, F.d].filter(f => f && /^\d{6}$/.test(String(f.to))).map(f => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(f.v || '')), g = m ? +(m[1] + m[2] + m[3]) : 0, me0 = D8(new Date(Date.UTC(+String(f.to).slice(0, 4), +String(f.to).slice(4, 6), 0))), l = /^\d{8}$/.test(String(f.last || '')) && String(f.last).slice(0, 6) === String(f.to) ? +f.last : 0, me = l && l < me0 ? l : me0; return g && g < me ? g : me; });   // 끝 = 그 파일 실제 마지막 계약일(last, 같은 달일 때) — 화면 period-core coverEnd 와 같게(12/26)
    const end = Math.min(...ends), es = String(end), e = new Date(Date.UTC(+es.slice(0, 4), +es.slice(4, 6) - 1, +es.slice(6, 8)));
    const bk = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth() - 12, 1)); bk.setUTCDate(Math.min(e.getUTCDate(), new Date(Date.UTC(bk.getUTCFullYear(), bk.getUTCMonth() + 1, 0)).getUTCDate()) + 1);
    const e1 = new Date(e); e1.setUTCDate(e1.getUTCDate() + 1);
    const lo = D8(bk), hi = D8(e1), D = oneroomDeals(F, lo).filter(t => t[0] < hi), w = D.filter(t => t[4] > 0).map(t => t[4]), j = D.filter(t => !(t[4] > 0) && t[3] > 0).map(t => t[3]);
    const r1 = v => v == null ? null : Math.round(v * 10) / 10, rn = v => v == null ? null : Math.round(v);
    const wr = /월\s*([\d,.]+)\s*만/.exec(hd.wr || ''), jd = valOf(hd.jd || '');
    return { want: { rent: r1(median(w)), jeon: rn(median(j)), sgg: true, empty: !w.length && !j.length, per: `${lo}-${end}` }, got: { per: hd.per, rent: wr ? +wr[1].replace(/,/g, '') : (hd.wr === '—' ? null : undefined), jeon: hd.jd === '—' ? null : jd == null ? undefined : jd, sgg: hd.R.g.test(String(hd.h || '').split(/\s+/).find(x => hd.R.g.test(x)) || ''), empty: !!hd.empty }, key: `${q.get("g")} 원룸 최근 12개월(${lo}~${end})` }; }
};
/** 정답 ↔ 화면: 정답의 모든 칸이 화면에도 있고(빠진 칸 = 화면에 안 보인 값 → 불일치) 값이 같아야 — 동·이름 같은 열쇠도 예외 없이 */
const same = (a, b) => !!a && !!b && Object.keys(a).every(k => Object.prototype.hasOwnProperty.call(b, k) && b[k] !== undefined && a[k] === b[k]);

/* ---------- 2026-12-19 밤 보강(engine #381): 개수·지도 가운데·그래프 달별 값을 원자료와 직접 대조 ----------
   ⓐ 분양·정비: 화면의 결과 개수(○곳)를 시험이 원자료(분양 공고·정비구역 파일)에서 같은 지역으로 따로 센 값과 비교 — 이름만이 아니라 개수까지.
   ⓑ 지도: 지도가 실제로 연 가운데 좌표(지도 엔진에서 직접 읽음)가 고른 지역의 기준 좌표(구청·시청·군청)에서 허용 거리 안인지.
      음성 대조: 같은 가운데를 다른 지역 기준 좌표로 재면 반드시 허용 거리 밖이어야 함(안이면 대조가 무의미 → 실패).
   ⓒ 그래프: 화면 그래프를 키보드(← → End)로 옮겨 사람이 보는 그 달 값을 읽고, 원자료의 같은 달 값과 견줌(달 3곳 표본).
   모든 대조에 일부러 틀린 값(+1 단위) 음성 대조를 붙임. */
const ymAdd = (ym, n) => { const s = String(ym), t = +s.slice(0, 4) * 12 + (+s.slice(4, 6) - 1) + n; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); };
const monthsFrom = (a, b) => { const out = []; if (!a || !b) return out; for (let ym = String(a); ym <= String(b); ym = ymAdd(ym, 1)) out.push(ym); return out; };
/** [시작 칸, 값…] 묶음 → 달 수 n 짜리 배열 */
const unpack = (a, n) => { const out = new Array(n).fill(0); if (!Array.isArray(a) || a.length < 2) return out; for (let k = 1; k < a.length; k++) { const i = a[0] + k - 1; if (i >= 0 && i < n) out[i] = +a[k] || 0; } return out; };
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** 화면 값 글자 → 만 원(또는 ㎡당 만 원). '4억 3,000만' · '㎡당 727만 원' · '1억 5,020만' */
function valOf(s) {
  s = String(s || '').replace(/\u2060/g, '');
  if (/거래 없음|자료 없음|^-$/.test(s) || /^약 /.test(s.trim())) return null;
  const m = /(\d[\d,]*)\s*억(?:\s*(\d[\d,]*)\s*만)?|(\d[\d,]*(?:\.\d+)?)\s*만/.exec(s); if (!m) return null;
  return m[1] ? +m[1].replace(/,/g, '') * 10000 + (m[2] ? +m[2].replace(/,/g, '') : 0) : +m[3].replace(/,/g, '');
}
const dist = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dg = r(b.lng - a.lng); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
/* 지역 기준 좌표(구청·시청·군청 — 사이트 자료가 아닌 바깥 기준) · tol = 허용 거리(km, 그 지역 넓이에 맞춤) · sido = 시·도 전체로만 볼 때 기준 */
const REF = {
  '서울 강남구': { lat: 37.5172, lng: 127.0473, tol: 7, sido: { lat: 37.5665, lng: 126.978, tol: 25 } },
  '경기 수원시': { lat: 37.2636, lng: 127.0286, tol: 9, sido: { lat: 37.4138, lng: 127.5183, tol: 90 } },
  '부산 해운대구': { lat: 35.1631, lng: 129.1635, tol: 9, sido: { lat: 35.1798, lng: 129.075, tol: 30 } },
  '전남 해남군': { lat: 34.5733, lng: 126.5993, tol: 30, sido: { lat: 34.9, lng: 126.9, tol: 110 } }
};
/** 지도 가운데 읽기 — 새 화면마다 미리 심어 둔 갈고리(아래 MAP_HOOK)가 모은 지도 중 지금 보이는 것 */
const MAP_HOOK = `(() => { if (window.__catMaps) return; const maps = window.__catMaps = []; let _L, _E;
  const hookL = v => { try { if (v && v.Map && v.Map.addInitHook && !v.Map.__cat) { v.Map.__cat = 1; v.Map.addInitHook(function () { const m = this; maps.push({ el: () => m.getContainer(), c: () => { const c = m.getCenter(); return { lat: c.lat, lng: c.lng }; } }); }); } } catch (e) {} };
  Object.defineProperty(window, 'L', { configurable: true, get: () => _L, set: v => { _L = v; hookL(v); } });
  Object.defineProperty(window, 'JDJ_MAPE', { configurable: true, get: () => _E, set: v => { try { if (v && v.create && !v.__cat) { const o = v.create; v.create = async (el, opt) => { const m = await o(el, opt); maps.push({ el: () => el, c: () => m.center(), eng: 1 }); return m; }; v.__cat = 1; } } catch (e) {} _E = v; } });
})();`;
async function mapCenter(p) {
  return p.evaluate(() => {
    const vis = e => { if (!e || !e.isConnected) return false; const b = e.getBoundingClientRect(); return b.width >= 200 && b.height >= 150 && getComputedStyle(e).visibility !== 'hidden'; };
    const ms = (window.__catMaps || []).filter(m => vis(m.el())); if (!ms.length) return null;
    const m = ms.filter(x => x.eng).pop() || ms.pop(); try { const c = m.c(); return c && isFinite(c.lat) && isFinite(c.lng) ? c : null; } catch (e) { return null; }
  }).catch(() => null);
}
function centerCheck(c, R, na) {
  const ref = REF[R.n]; if (!ref) return { ok: true, note: '기준 좌표 없음' };
  const tgt = na ? ref.sido : ref;
  if (!c) return { ok: false, why: '지도 가운데 좌표를 읽지 못함' };
  const d = dist(c, tgt);
  /* 음성 대조: 다른 지역 기준 좌표로 재면 허용 거리 밖이어야 */
  const others = Object.entries(REF).filter(([k]) => k !== R.n).map(([k, v]) => ({ k, d: dist(c, na ? v.sido : v) }));
  const wrong = others.find(o => o.d <= tgt.tol);
  if (d > tgt.tol) return { ok: false, why: `지도 가운데(${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})가 ${R.n}${na ? '(시·도)' : ''} 기준에서 ${d.toFixed(1)}km — 허용 ${tgt.tol}km 밖` };
  if (wrong) return { ok: false, why: `음성 대조 실패: 다른 지역(${wrong.k}) 기준으로도 ${wrong.d.toFixed(1)}km 라 허용 안에 들어감` };
  return { ok: true, d: +d.toFixed(1), tol: tgt.tol, c };
}

/* ⓐ 개수 정답 계산기 — 화면이 받은 공개 파일만으로, 화면과 같은 지역 조건(시·도·시·군·구)으로 다시 셈 */
const SIDO_OLD = { '광주광역시': '전남광주통합특별시', '전라남도': '전남광주통합특별시', '강원도': '강원특별자치도', '전라북도': '전북특별자치도', '제주도': '제주특별자치도' };
const COUNT = {
  '분양·분양권': async (p, W) => {
    const f = await p.evaluate(() => ({ sd: document.querySelector('#fSido').value, g: document.querySelector('#fSgg').value, st: (document.querySelector('#fSt') || {}).value || '', k: (document.querySelector('#fKind') || {}).value || '', pr: (document.querySelector('#fPrice') || {}).value || '', so: (document.querySelector('#fSort') || {}).value || 'date', shown: document.querySelectorAll('#list .card').length, sum: ((document.querySelector('#sum b') || {}).textContent || '') }));
    if (f.st || f.k || f.pr || f.so === 'cheap') return { why: `다른 조건이 걸려 있음(${[f.st, f.k, f.pr, f.so].filter(Boolean).join(',')})` };
    const n = fileJ(W, /^data\/bunyang\/notices\.json$/), pl = fileJ(W, /^data\/bunyang\/plan\.json$/);
    if (!n) return { why: '분양 공고 파일 없음' };
    const ST = new Set(['pre', 'on', 'wait', 'mv', 'plan']);
    const rows = [...(n.rows || []), ...((pl && pl.rows) || [])].filter(x => x && x.n && ST.has(x.st));
    const want = rows.filter(x => (SIDO_OLD[x.sd] || x.sd) === f.sd && (!f.g || x.gn === f.g)).length;
    return { want, got: +f.sum.replace(/[^\d]/g, ''), cards: f.shown, wantCards: Math.min(want, 30), key: `${f.sd} ${f.g}` };
  },
  '정비(재개발·재건축)': async (p, W) => {
    const f = await p.evaluate(() => ({ sd: document.querySelector('#fSd').value, g: document.querySelector('#fGu').value, q: (document.querySelector('#fQm') || {}).value || '', ty: (document.querySelector('#fType .chip.on') || {}).dataset ? document.querySelector('#fType .chip.on').dataset.k : '', stg: (document.querySelector('#fStage .chip.on') || {}).dataset ? document.querySelector('#fStage .chip.on').dataset.k : '', sum: ((document.querySelector('#sum b') || {}).textContent || ''), aria: ((document.querySelector('#sum svg') || { getAttribute: () => '' }).getAttribute('aria-label') || '') }));
    if (f.q || f.ty || f.stg) return { why: `다른 조건이 걸려 있음(${[f.q, f.ty, f.stg].filter(Boolean).join(',')})` };
    const map = fileJ(W, /^data\/redev\/zones\.json$/), nat = fileJ(W, /^data\/redev\/zone\/index\.json$/);
    if (!map && !nat) return { why: '정비구역 파일 없음' };
    /* 화면과 같은 묶기: 전국 목록(zone/index) 기준 + 서울 지도 자료(zones)에만 있는 구역 */
    const orig = new Map(((map && map.z) || []).map(z => [z.id, z])), rows = [];
    for (const r of ((nat && nat.z) || [])) { const m = orig.get(r.id); rows.push(Object.assign({}, r, { st: r.lv }, m || {}, { sido: r.sido })); orig.delete(r.id); }
    for (const r of orig.values()) rows.push(Object.assign({ sido: r.t === 'nt' ? '경기도' : '서울특별시' }, r));
    const zs = rows.filter(z => (!f.sd || z.sido === f.sd) && (!f.g || z.g === f.g));
    /* 단계별 막대(그래프)도 같은 원자료로 셈 */
    const SG = [['계획', [1, 2]], ['구역 지정·추진위', [3, 4]], ['조합 설립·심의', [5, 6]], ['사업시행인가', [7]], ['관리처분·이주', [8, 9]], ['착공', [10]]];
    const NT = { '선도지구 선정': 0, '특별정비구역 지정': 1, '사업시행계획 인가': 3, '관리처분계획 인가': 4, '이주': 4, '착공': 5 };
    const sg = z => z.t === 'nt' ? (NT[z.sn] != null ? NT[z.sn] : 0) : Math.max(0, SG.findIndex(g => g[1].includes(z.st)));
    const stages = SG.map((g, i) => `${g[0]} ${zs.filter(z => sg(z) === i).length}곳`).join(', ');
    return { want: zs.length, got: +f.sum.replace(/[^\d]/g, ''), key: `${f.sd} ${f.g}`, stages, shownStages: f.aria };
  }
};

/* ⓒ 그래프 달별 값 정답 계산기: 원자료 → { label(화면 값 줄 이름), s: Map(연월 → 값) } */
const SERIES = {
  '아파트': (W, q) => { const [code, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/price/' + code + '\\.json$')), H = fileJ(W, new RegExp('^data/price/h/' + code + '\\.json$'));
    if (!J || !H) return { why: !J ? 'price 파일 없음' : '전체 기간(price/h) 파일 없음' };
    const u = (J.units || []).find(x => x[0] === code && x[1] === dong && x[8] === jibun && x[2] === name && x[3] === band); if (!u) return { why: '단지 기록 없음' };
    const r = (H.units || []).find(x => x[0] === dong && x[1] === name && x[2] === band && String(x[3]) === String(jibun)); if (!r) return { why: 'price/h 행 없음' };
    const s = new Map(), a = r[4] || []; for (let k = 1; k < a.length; k++) if (a[k] > 0) s.set(ymAdd(H.hm, a[0] + k - 1), Math.round(a[k] * u[4] / 3.3058 / 100) * 100);
    /* 거래가 드문 평형(화면 '매매 실거래(점)'): 최근 3년 칸은 그 달 실제 거래(취소 제외)의 중간 금액, 그 앞은 전체 기간 값이 새로 시작되는 달만 */
    const s2 = new Map(), ms = J.months || [], cnt = String(u[7] || '').split('').map(ch => Math.max(0, ch.charCodeAt(0) - 48));
    [...s.keys()].sort().forEach(ym => { if (ms.length && ym < String(ms[0]) && !s.has(ymAdd(ym, -1))) s2.set(ym, s.get(ym)); });
    ms.forEach((ym, i) => { const mt = (u[11] || []).filter(x => x[4] !== 1 && String(Math.floor(x[0] / 100)) === String(ym));
      if (cnt[i] > 0 && mt.length === cnt[i] && mt.every(x => Math.abs(x[1] - u[4]) <= 0.5)) s2.set(String(ym), Math.round(med(mt.map(x => x[3])))); });
    return { label: '매매', s, s2, sel: '#cPrice' }; },
  '오피스텔': (W, q) => { const code = q.get('og'), [dong, jibun] = String(q.get('ob') || '').split('|');
    const J = fileJ(W, new RegExp('^data/offi/' + code + '\\.json$')); if (!J) return { why: 'offi 파일 없음' };
    const u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: '건물 기록 없음' };
    const ms = monthsFrom(J.hm, J.to), a = unpack(u.s, ms.length), s = new Map(); a.forEach((v, i) => { if (v > 0) s.set(ms[i], Math.round(v * u.a / 100) * 100); });
    return { label: '매매', s, sel: '#ofCP' }; },
  '상가(구분상가)': (W, q) => { const code = q.get('cg'), [dong, jibun] = String(q.get('cb') || '').split('|');
    const J = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J) return { why: 'comm 파일 없음' };
    const u = (J.units || []).find(x => x.d === dong && x.j === jibun); if (!u) return { why: '건물 기록 없음' };
    const ms = monthsFrom(J.hm, J.to), a = unpack(u.s, ms.length), s = new Map(); a.forEach((v, i) => { if (v > 0) s.set(ms[i], Math.round(v * 3.3058)); });   // 화면은 3.3㎡당(1평) — 원자료 ㎡당 × 3.3058
    return { label: '이 건물', s, sel: '#cmCU' }; },
  '건물(통건물)': (W, q) => { const code = q.get('cg');
    const J = fileJ(W, new RegExp('^data/comm/' + code + '\\.json$')); if (!J) return { why: 'comm 파일 없음' };
    const ms = monthsFrom(J.hm, J.to), a = unpack(((J.ser || {}).g || {}).all, ms.length), s = new Map(); a.forEach((v, i) => { if (v > 0) s.set(ms[i], Math.round(v * 3.3058)); });   // 3.3㎡당
    return { label: '전체', s, sel: '#cmCP' }; },
  '단독·다가구': (W, q) => { const code = q.get('g'), dong = q.get('d'), band = q.get('b');
    const J = fileJ(W, new RegExp('^data/rent/d/' + code + '\\.json$')); if (!J) return { why: 'rent/d 파일 없음' };
    const u = (J.units || []).find(x => x[0] === dong && x[1] === band); if (!u) return { why: '동·면적대 기록 없음' };
    const ms = monthsFrom(J.rm, J.to), a = unpack(u[4], ms.length), s = new Map(); a.forEach((v, i) => { if (v > 0) s.set(ms[i], v); });
    return { label: '전세', s, sel: '#cJ' }; },
  '전월세': (W, q) => { const code = q.get('g'), [, dong, jibun, name] = String(q.get('d') || '').split('|'), band = q.get('b') || '';
    const J = fileJ(W, new RegExp('^data/rent/' + code + '\\.json$')); if (!J) return { why: 'rent 파일 없음' };
    const u = (J.units || []).find(x => Array.isArray(x) && x.includes(dong) && x.includes(band) && (x.includes(name) || x.includes(jibun))); if (!u) return { why: '단지 기록 없음' };
    const ms = monthsFrom(J.m0, J.to), a = unpack(u[7], ms.length), s = new Map(); a.forEach((v, i) => { if (v > 0) s.set(ms[i], v); });
    /* 전체 기간(rent/h)을 받은 경우 그 앞 달도 */
    const H = fileJ(W, new RegExp('^data/rent/h/' + code + '\\.json$')), r = H && (H.units || []).find(x => x[0] === u[0] && x[1] === u[1] && x[2] === u[2] && String(x[3]) === String(u[3]));
    if (r) { const hm = monthsFrom(H.rm, H.to), b = unpack(r[4], hm.length); b.forEach((v, i) => { if (v > 0 && hm[i] < J.m0) s.set(hm[i], v); }); }
    return { label: '전세', s, sel: '#cJ' }; },
  '연립·다세대(빌라)': (W, q, area) => { const code = q.get('vg'), [dong, jibun, name] = String(q.get('vb') || '').split('|');
    const J = fileJ(W, new RegExp('^data/villa/' + code + '\\.json$')), H = fileJ(W, new RegExp('^data/villa/h/' + code + '\\.json$')); if (!J) return { why: 'villa 파일 없음' };
    const b = (J.b || []).find(x => x.d === dong && x.j === jibun && (x.n || '') === (name || '')); if (!b) return { why: '건물 기록 없음' };
    if (!(area > 0)) return { why: '그래프 기준 전용면적 글이 없음' };
    const ta = H && H.ta && H.ta[`${b.d}|${b.j}|${b.n || ''}`];
    const list = Array.isArray(ta) && ta.length ? ta.map(t => ({ ym: String(t[0]).slice(0, 6), amt: +t[3], ar: +t[1], direct: t[4] === 1 })) : (b.tr || []).map(t => ({ ym: String(t[0]).slice(0, 6), amt: +t[1], ar: +t[2], direct: false }));
    const by = {}; list.forEach(t => { if (!t.direct && t.ar > 0) (by[t.ym] = by[t.ym] || []).push(t.amt / t.ar); });
    const s = new Map(), yms = Object.keys(by).sort(); if (!yms.length) return { label: '매매', s, sel: '#vlCP' };
    for (const ym of monthsFrom(yms[0], ymAdd(yms[yms.length - 1], 2))) { const pool = [].concat(by[ym] || [], by[ymAdd(ym, -1)] || [], by[ymAdd(ym, -2)] || []); if (pool.length) s.set(ym, Math.round(med(pool) * area / 100) * 100); }
    return { label: '매매', s, sel: '#vlCP' }; }
};
/** 화면 그래프(공용 차트)에서 달 표본 읽기: End → ← 를 눌러 그 달로 옮기고 값 칸 글을 읽음 */
async function readChartMonths(p, sel, label, pickIdx) {
  return p.evaluate(async ([sel, label, pick]) => {
    const host = document.querySelector(sel), dt = host && host.closest('details');
    if (dt && !dt.open) { dt.open = true; await new Promise(r => setTimeout(r, 700)); }   // 접힌 칸(통건물 '용도지역별' 등)은 사람이 펼치듯 열고 읽음
    const box = document.querySelector(sel + ' .jhv'); if (!box || !box._md) return { why: '그래프(' + sel + ')에 달 옮기기 칸이 없음', none: true, txt: host ? host.innerText.slice(0, 80) : '' };
    box.scrollIntoView({ block: 'center' });
    const key = k => box.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const rd = box.querySelector('.jhv-rd'), n = box._md.n;
    const read = () => { const L = rd.innerText.split('\n').map(s => s.trim()).filter(Boolean), m = /^(\d{4})\.(\d{2})/.exec(L[0] || ''), i = L.indexOf(label); return { ym: m ? m[1] + m[2] : '', v: i >= 0 ? L[i + 1] : null }; };
    key('End'); const last = read().ym;
    const out = [];
    for (const back of pick) { if (back >= n) continue; key('End'); for (let k = 0; k < back; k++) key('ArrowLeft'); out.push(Object.assign({ back }, read())); }
    key('Escape');
    return { n, last, out, aria: (box.querySelector('svg') || { getAttribute: () => '' }).getAttribute('aria-label') || '' };
  }, [sel, label, pickIdx]);
}
/** 원자료 값이 있는 달 중 표본 3곳(가장 최근 · 중간 · 처음) — 화면 창(마지막 달 last, n 개월) 안에서 */
function sampleBacks(s, last, n) {
  const ms = []; for (let b = 0; b < n; b++) { const ym = ymAdd(last, -b); if (s.has(ym)) ms.push(b); }
  if (!ms.length) return [];
  return [...new Set([ms[0], ms[Math.floor(ms.length / 2)], ms[ms.length - 1]])];
}

/** 원자료에 값이 없는 달(화면 창 안) 2곳 — 가장 최근 · 가장 오래된 쪽(화면이 값을 지어내지 않는지 보려고) */
function emptyBacks(s, last, n) {
  const ms = []; for (let b = 0; b < n; b++) if (!s.has(ymAdd(last, -b))) ms.push(b);
  return ms.length ? [...new Set([ms[0], ms[ms.length - 1]])] : [];
}
/** 그래프 달 판정(순수 함수 — 시작할 때 일부러 망가뜨린 입력으로 스스로 점검)
    s = Map(연월 → 원자료 값) · last = 화면 마지막 달 · picks = 요청한 '마지막 달에서 몇 달 전' 목록 · rd = readChartMonths 결과
    ① 조회 실패 없음 ② 응답 개수 = 요청 개수 ③ 응답마다 '요청한 달 = 화면이 보여 준 달'(키보드가 멈춰 같은 달만 읽는 것 막음) ④ 같은 달 겹침 없음
    ⑤ 원자료 값 있는 달은 화면 값 = 원자료 값, 값 없는 달은 화면도 값 없음 ⑥ 값 있는 달을 하나 이상 실제로 읽음 */
function judgeSeries(s, last, n, picks, rd, noValueOk) {
  const why = [], okk = [];
  if (!rd || rd.why) return { ok: false, why: ['그래프 조회 실패: ' + ((rd && rd.why) || '응답 없음')], okk };
  const out = Array.isArray(rd.out) ? rd.out : [];
  if (out.length !== picks.length) why.push(`요청 ${picks.length}달 ≠ 응답 ${out.length}달`);
  const yms = out.map(x => x.ym);
  if (new Set(yms).size !== yms.length) why.push(`같은 달을 여러 번 읽음(${yms.join(',')}) — 달 옮기기가 안 됨`);
  out.forEach((x, i) => {
    const wantYm = ymAdd(last, -picks[i]);
    if (x.back !== picks[i] || x.ym !== wantYm) { why.push(`${wantYm}(${picks[i]}달 전)을 요청했는데 화면은 ${x.ym || '달 없음'}`); return; }
    const want = s.has(x.ym) ? s.get(x.ym) : null, got = valOf(x.v);
    if (want == null) { if (got != null) why.push(`${x.ym} 원자료에 값이 없는데 화면 ${x.v}`); else okk.push(`${x.ym} 값 없음(원자료도 없음)`); }
    else if (got !== want) why.push(`${x.ym} 원자료 ${want} ≠ 화면 ${x.v == null ? '(값 없음)' : x.v}`);
    else okk.push(`${x.ym} ${x.v}`);
  });
  if (!noValueOk && !out.some(x => s.has(x.ym) && valOf(x.v) != null)) why.push('원자료 값이 있는 달을 화면에서 하나도 읽지 못함');
  return { ok: !why.length, why, okk };
}
/** 토지 막대 판정 — 화면 '최근 3년(월별)' = 원자료 끝 달(J.to)까지 36달(win)과 막대 글이 1:1: 개수 같고, 빠진 달·겹친 달·기간 밖 달 없고,
    달마다 거래·지분 건수가 원자료(ms = J.from~J.to 전체 달 목록, e.n·e.h 의 칸 순서)와 같음 */
function judgeLand(ms, e, titles, win) {
  win = win || ms;
  const why = [], good = [], seen = new Map();
  (titles || []).forEach(t => {
    const m = /(\d{4})년 (\d{1,2})월 거래 (\d+)건 · 지분 (\d+)건/.exec(t); if (!m) { why.push(`막대 글 모양이 다름(${String(t).slice(0, 30)})`); return; }
    const ym = m[1] + m[2].padStart(2, '0'); seen.set(ym, (seen.get(ym) || 0) + 1);
    const i = ms.indexOf(ym); if (i < 0 || !win.includes(ym)) { why.push(`원자료 기간 밖 달 ${ym}`); return; }
    const w = [e.n[i] || 0, e.h[i] || 0];
    if (w[0] !== +m[3] || w[1] !== +m[4]) why.push(`${t} ≠ 원자료 ${w.join('/')}`); else good.push(t);
  });
  const dup = [...seen].filter(([, c]) => c > 1).map(([k]) => k), miss = win.filter(x => !seen.has(x));
  if ((titles || []).length !== win.length) why.unshift(`막대 ${(titles || []).length}개 ≠ 원자료 달 ${win.length}개`);
  if (dup.length) why.push(`겹친 달 ${dup.join(',')}`);
  if (miss.length) why.push(`빠진 달 ${miss.slice(0, 3).join(',')}${miss.length > 3 ? ` 외 ${miss.length - 3}달` : ''}`);
  if (!win.length) why.push('원자료 달 목록이 비어 있음');
  return { ok: !why.length, why, good, n: win.length };
}
/** 원룸·투룸 달마다 표 판정 — 원자료에서 따로: 원룸(전용 33㎡ 이하)·갱신 뺌, 그 달까지 3개월 계약 3건 이상이면 중간값(월세 소수 첫째 자리·전세 만 원 반올림)
    달 목록(자료 시작 달~끝 달)과 표 줄이 1:1, 건수·값 모두 같아야 */
function judgeOneroomTable(F, rows) {
  const M = F.v || F.o || F.d; if (!M) return { ok: false, why: ['원자료(rent/v·rent/o) 없음'] };
  const to = String(M.to), months = monthsFrom(M.m0, to), lo = +(ymAdd(to, -35) + '01'), D = oneroomDeals(F, lo);
  const W = new Map(months.map(m => [m, []])), J = new Map(months.map(m => [m, []]));
  for (const t of D) { const ym = String(t[0]).slice(0, 6); if (!W.has(ym)) continue; if (t[4] > 0) W.get(ym).push(t[4]); else if (t[3] > 0) J.get(ym).push(t[3]); }
  const roll = (A, i) => [0, 1, 2].flatMap(k => i - k >= 0 ? A.get(months[i - k]) : []);
  const ymOfKo = x => { const m = /(\d{4})년\s*(\d{1,2})월/.exec(x || ''); return m ? m[1] + m[2].padStart(2, '0') : ''; };
  const why = [], seen = new Map(); let nv = 0;
  (rows || []).forEach(r => { const ym = ymOfKo(r.ym); seen.set(ym, (seen.get(ym) || 0) + 1); const i = months.indexOf(ym); if (i < 0) { why.push(`기간 밖 달 줄 '${r.ym}'`); return; }
    const w = roll(W, i), j = roll(J, i), wm = w.length >= 3 ? Math.round(median(w) * 10) / 10 : null, jm = j.length >= 3 ? Math.round(median(j)) : null;
    const gw = /^—$/.test(r.rent) ? null : (/([\d,.]+)\s*만/.exec(r.rent) || [])[1], gj = /^—$/.test(r.jeon) ? null : valOf(r.jeon);
    const gwn = gw == null ? null : +String(gw).replace(/,/g, '');
    if (numOf(r.nr) !== w.length || numOf(r.nj) !== j.length) why.push(`${ym} 건수 화면 ${numOf(r.nr)}/${numOf(r.nj)} ≠ 원자료 ${w.length}/${j.length}`);
    else if (gwn !== wm || gj !== jm) why.push(`${ym} 화면 월세 ${r.rent}·전세 ${r.jeon} ≠ 원자료 ${wm}·${jm}`);
    else if (wm != null || jm != null) nv++;
    if (/신고 중/.test(r.ym) !== (ym === to)) why.push(`${ym} '신고 중' 표시가 ${ym === to ? '없음(자료 끝 달)' : '신고 끝난 달에 붙음'}`); });
  const dup = [...seen].filter(([, c]) => c > 1).map(([k]) => k), miss = months.filter(m => !seen.has(m));
  if ((rows || []).length !== months.length) why.unshift(`표 ${(rows || []).length}줄 ≠ 원자료 달 ${months.length}개`);
  if (dup.length) why.push(`겹친 달 ${dup.join(',')}`); if (miss.length) why.push(`빠진 달 ${miss.slice(0, 3).join(',')}`);
  if (!nv) why.push('값이 있는 달이 하나도 없음');
  return { ok: !why.length, why, note: `표 ${months.length}달 = 원자료 1:1(값 있는 달 ${nv}개, ${months[0]}~${to})` };
}

async function newCtx(browser, v, mock) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.m, hasTouch: v.m, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: v.m ? 2 : 1 });
  await ctx.addInitScript(MAP_HOOK);   // 지도 가운데 좌표를 읽으려고 지도 엔진(카카오·Leaflet 공용 층, Leaflet)에 갈고리만 검(화면 동작은 그대로)
  /* 운영 주소(CAT_BASE)로 돌릴 때는 가짜 서버·지도 타일 대체를 쓰지 않음(실제 카카오맵·서버 그대로). 이 저장소로 돌릴 때만 바깥 서버를 대신함 */
  if (!process.env.CAT_BASE) { await L.blockOutside(ctx); await mock.install(ctx); } else await L.prodGuard(ctx, mock);   // 운영: 읽기만 진짜, 쓰기·유료 AI·방문 집계는 막음
  return ctx;
}
/** 화면 하나에 감시 붙이기: 오류·원자료 */
function watchPage(p, base) {
  const W = { errs: [], data: new Set(), files: [], raw: [], net: [], slow: [] };
  const host = new URL(base).host;
  /* 12/26: 공개 자료(jangdaejang-data·원자료 서버 tx/…) 요청 실패·5xx·늦은 응답 기록 — 다시 시도 여부(netFail)와 실패 로그에 씀 */
  const isData = u => /\/jangdaejang-data\/|\/tx\/[a-z]+\/\d{5}\//.test(u), short = u => u.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 100), T0 = new Map();
  p.on('request', q => { if (isData(q.url())) T0.set(q, Date.now()); });
  p.on('requestfinished', q => { const t = T0.get(q); if (t == null) return; T0.delete(q); const ms = Date.now() - t; if (ms >= SLOW_MS) W.slow.push({ u: short(q.url()), ms }); });
  p.on('requestfailed', q => { if (!isData(q.url())) return; T0.delete(q); const f = q.failure(); W.net.push({ u: short(q.url()), why: (f && f.errorText) || '실패' }); });
  p.on('response', r => { if (isData(r.url()) && r.status() >= 500) W.net.push({ u: short(r.url()), why: 'HTTP ' + r.status() }); });
  p.on('pageerror', e => W.errs.push('스크립트 오류: ' + String(e.message).slice(0, 160)));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_TUNNEL|ERR_FAILED|ERR_BLOCKED|net::/.test(m.text())) W.errs.push('콘솔 오류: ' + m.text().slice(0, 160)); });
  p.on('response', async r => {
    const u = r.url();
    if (new URL(u).host !== host) return;
    if (r.status() >= 400 && !/\/jangdaejang-data\//.test(u) && !/favicon/.test(u)) W.errs.push(`같은 사이트 ${r.status()}: ${u.replace(/^https?:\/\/[^/]+/, '').slice(0, 120)}`);
    if (/\/tx\/[a-z]+\/\d{5}\/\d{4}\.json\.gz(\?|$)/.test(u) && r.ok()) return;   // 연도별 원자료는 아래(다른 주소에서도 받음)
    if (/\/jangdaejang-data\/.*\.json/.test(u) && r.ok()) { try { const t = await r.text(); numsOf(t, W.data); W.raw.push(t); W.files.push(u.replace(/^.*\/jangdaejang-data\//, '')); } catch (e) {} }
  });
  /* 연도별 원자료(tx/{종류}/{구}/{연도}.json.gz — 화면이 이번 달 신고 거래를 이어 붙일 때 받는 파일, 원자료 서버 주소가 사이트와 다름)도 정답 계산에 씀(12/26) */
  p.on('response', async r => {
    const m = /\/tx\/([a-z]+)\/(\d{5})\/(\d{4})\.json\.gz(?:\?|$)/.exec(r.url()); if (!m || !r.ok()) return;
    try { let b = await r.body(); if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b); const t = b.toString('utf8'); JSON.parse(t);
      numsOf(t, W.data); W.raw.push(t); W.files.push(`data/tx/${m[1]}/${m[2]}/${m[3]}.json`); } catch (e) {}
  });
  return W;
}
/** 화면과 같게 이번 달 신고 거래를 붙인 상가 문서(comm-bldg mergeDoc — 받은 연도별 원자료 tx/comm·bldg·indu 로) */
function commWithTx(W, J, code) {
  const tx = {}; let any = false;
  for (const k of ['comm', 'bldg', 'indu']) { tx[k] = [];
    W.files.forEach((f, i) => { if (!new RegExp('^data/tx/' + k + '/' + code + '/\\d{4}\\.json$').test(f)) return; let j; try { j = JSON.parse(W.raw[i]); } catch (e) { return; }
      for (const t of (j && Array.isArray(j.r) ? j.r : [])) { const r = TLX.txRow(k, t); if (r && r.date) { r.date = String(r.date).replace(/\D/g, '').slice(0, 8); tx[k].push(r); any = true; } } }); }
  return any ? CBX.mergeDoc(J, tx) : J;
}
/** 고르기 칸이 접힌 칸 안에 있으면 펼침 */
async function revealSelect(p, sel) {
  await p.evaluate(s => { const e = document.querySelector(s); if (!e) return; const d = e.closest('details'); if (d && !d.open) d.open = true; e.scrollIntoView({ block: 'center' }); }, sel);
}
async function optionsOf(p, sel) {
  return p.evaluate(s => { const e = document.querySelector(s); return e ? [...e.options].filter(o => o.value !== '' && !o.disabled).map(o => ({ v: o.value, t: o.textContent.trim() })) : null; }, sel);
}
async function waitOpts(p, sel, ms) {
  return p.waitForFunction(s => { const e = document.querySelector(s); return e && !e.disabled && [...e.options].some(o => o.value !== '' && !o.disabled && !/불러오는/.test(o.textContent)); }, sel, { timeout: ms || 15000 }).then(() => true).catch(() => false);
}
/** 숫자(건수)가 큰 칸 먼저 */
const byCount = opts => opts.map((o, i) => { const ns = (o.t.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, '')); return Object.assign({ n: ns.length ? Math.max(...ns) : 0, i }, o); })
  .sort((a, b) => (b.n - a.n) || ((/읍(\s|$)/.test(b.t) ? 1 : 0) - (/읍(\s|$)/.test(a.t) ? 1 : 0)) || (a.i - b.i));   // 건수가 같으면 군의 읍(거래가 몰리는 곳) 먼저

/** 결과 칸 살펴보기 */
async function readResult(p, resSel) {
  return p.evaluate(rs => {
    const R = document.querySelector(rs);
    if (!R) return { ok: false, why: '결과 칸 없음' };
    const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    if (R.hidden || !vis(R)) return { ok: false, why: '결과 칸이 안 보임' };
    const txt = R.innerText;
    const charts = [...R.querySelectorAll('svg, canvas')].filter(vis).filter(s => !s.closest('.leaflet-container, #map, [class*=map]')).filter(s => { const b = s.getBoundingClientRect(); return b.width >= 150 && b.height >= 80; })
      .map(s => { const b = s.getBoundingClientRect(); return { tag: s.tagName, w: Math.round(b.width), h: Math.round(b.height), marks: s.tagName === 'CANVAS' ? (() => { try { const c = s.getContext('2d'), d = c.getImageData(0, 0, s.width, s.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) n++; return n > d.length / 40 * 0.01 ? 3 : 0; } catch (e) { return 0; } })() : s.querySelectorAll('path,polyline,circle,rect,line').length }; });
    /* 막대를 div 로 그린 그래프(.chart 안 .fill 3개 이상)도 그래프로 셈 */
    [...R.querySelectorAll('.chart')].filter(vis).forEach(c => { const n = c.querySelectorAll('.fill, .bar, [class*=bar] > div').length; const b = c.getBoundingClientRect(); if (n >= 3 && b.width >= 150 && b.height >= 80 && !c.querySelector('svg,canvas')) charts.push({ tag: 'DIV', w: Math.round(b.width), h: Math.round(b.height), marks: n }); });
    const maps = [...R.querySelectorAll('a[href*="map/"]')].filter(vis).map(a => ({ href: a.href, t: a.textContent.trim().slice(0, 30) }));
    const map = R.querySelector('.leaflet-container');
    return { ok: true, txt, charts, maps, inlineMap: !!(map && vis(map)) };
  }, resSel);
}
/** 그래프가 잘리거나 가려졌는지 — 첫 그래프를 화면 가운데로 옮겨 가운데 점이 그래프(또는 그래프 칸)인지 */
async function chartVisible(p, resSel) {
  return p.evaluate(async rs => {
    const R = document.querySelector(rs) || document.body;
    const vis = e => { const r = e.getBoundingClientRect(); return r.width >= 150 && r.height >= 80; };
    const s = [...R.querySelectorAll('svg, canvas')].filter(e => !e.closest('.leaflet-container, #map, [class*=map]')).find(vis) || [...R.querySelectorAll('.chart')].find(vis); if (!s) return { ok: false, why: '그래프 없음' };
    s.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 400));
    /* 운영(느린 망)에서는 자료가 늦게 붙어 화면이 밀린 채로 잴 때가 있음 → 위치가 멈출 때까지 다시 가운데로(최대 3번) */
    for (let i = 0, y0 = NaN; i < 3; i++) { const y = s.getBoundingClientRect().top; if (Math.abs(y - y0) < 1) break; y0 = y; await new Promise(r => setTimeout(r, 700)); s.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 400)); }
    const b = s.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    const pts = [[b.left + b.width / 2, b.top + b.height / 2], [b.left + 12, b.top + b.height / 2], [b.right - 12, b.top + b.height / 2]];
    const cover = pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return !e || e === s || s.contains(e) || e.contains(s) || (e.closest && e.closest('.jhv-in, .chart, [class*=chart], [class*=jhv]') === s.closest('.jhv-in, .chart, [class*=chart], [class*=jhv]')) ? null : (e.className && e.className.baseVal !== undefined ? e.tagName : (e.tagName + '.' + String(e.className).slice(0, 30))); }).filter(Boolean);
    const clipped = b.left < -1 || b.right > vw + 1;
    const docOver = document.documentElement.scrollWidth > vw + 2;
    return { ok: !cover.length && !clipped && !docOver, why: [cover.length ? '그래프 위를 다른 칸이 가림(' + cover.join(',') + ')' : '', clipped ? `그래프가 화면 밖으로 잘림(${Math.round(b.left)}~${Math.round(b.right)} / ${vw})` : '', docOver ? `화면이 옆으로 넘침(${document.documentElement.scrollWidth}px)` : ''].filter(Boolean).join(' · ') };
  }, resSel);
}
/** 지도 확인: 열린 지도 칸 크기와 표시(핀·묶음·구역) 수 */
/* 지도는 큰 자료(시·도 단지 3.7MB 등)를 받은 뒤 그려져요 — 한 번만 보고 판정하지 않고, 사람이 기다리듯 최대 60초 동안 1.5초마다 다시 봄.
   (2026-12-20 3회차: 5개 동시 실행 + 새 공개 데이터 판을 처음 받는 중에 지도가 30초 넘게 걸려 한 번 보고 '표시 없음'으로 떨어진 2건 — 화면 사진에는 다 그려져 있었음.
   걸린 시간을 결과에 남기고, 60초가 넘으면 실패) */
async function readMap(p, expect) {
  const t0 = Date.now();
  let m = null;
  while (Date.now() - t0 < 60000) {
    m = await readMapOnce(p, expect).catch(e => ({ ok: false, why: '지도 읽기 오류 ' + String(e.message).slice(0, 60) }));
    if (m.ok) break;
    await sleep(1500);
  }
  m.ms = Date.now() - t0;
  if (!m.ok) m.why += ` (60초 기다림)`;
  return m;
}
async function readMapOnce(p, expect) {
  await p.waitForFunction(() => document.querySelector('.leaflet-container, #map'), null, { timeout: 20000 }).catch(() => {});
  /* 큰 자료를 받는 동안 '불러오는 중' — 다 받은 뒤 확인 */
  await p.waitForFunction(() => !/불러오는 중/.test((document.querySelector('.leaflet-container, #map') || document.body).parentElement.innerText), null, { timeout: 30000 }).catch(() => {});
  await sleep(800);
  return p.evaluate((expect) => {
    const m = document.querySelector('.leaflet-container') || document.querySelector('#map');
    if (!m) return { ok: false, why: '지도 칸 없음' };
    const b = m.getBoundingClientRect();
    const inView = e => { const r = e.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom; };
    let marks = [...document.querySelectorAll('.leaflet-marker-pane > *, .leaflet-overlay-pane path, .leaflet-overlay-pane canvas')].filter(inView).length;
    /* 카카오맵(운영): 지도 칸 안 글자 있는 표시(말풍선·묶음) 수 — 확대 단추·저작권 글은 뺌 */
    if (!marks && !document.querySelector('.leaflet-container')) marks = [...m.querySelectorAll('div,span,button')].filter(e => !e.children.length && e.textContent.trim() && inView(e) && !/카카오|Kakao|©|\+|−|-/.test(e.textContent.trim())).length;
    const bad = /\bNaN\b|undefined|\[object/.exec(document.body.innerText);
    /* 고른 곳이 지도에 맞게 열렸는지: 화면 글(표시 카드·목록·말풍선)에 고른 건물·동·시군구 이름 중 하나 */
    const txt = document.body.innerText, hit = (expect || []).find(x => txt.includes(x));
    const where = !expect || !expect.length || hit;
    return { ok: b.width >= 250 && b.height >= 200 && marks > 0 && !bad && !!where, w: Math.round(b.width), h: Math.round(b.height), marks, hit, why: b.width < 250 || b.height < 200 ? `지도 칸이 너무 작음(${Math.round(b.width)}×${Math.round(b.height)})` : !marks ? '지도에 표시(핀·묶음)가 없음' : bad ? `지도 화면에 '${bad[0]}'` : !where ? `지도에 고른 곳(${expect.slice(0, 3).join('·')}) 이름이 안 보임` : '' };
  }, expect);
}

/* ---------- 종류 하나 × 지역 하나 ---------- */
async function runFlow(p, W, base, C, R, v, start) {
  const r = { cat: C.cat, region: R.n, view: v.w + '×' + v.h, ok: false, steps: {}, why: [] };
  const fail = (step, why) => { r.steps[step] = '✗'; r.why.push(`${step}: ${why}`); };
  const pass = step => { r.steps[step] = '○'; };
  if (!C.page) { fail('검색', '이 종류의 통계 검색 화면이 없음'); return r; }
  if (C.mapOnly) {
    await p.goto(base + C.page, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    const m = await readMap(p); m.ok ? pass('지도') : fail('지도', m.why);
    const t = await p.evaluate(() => document.body.innerText);
    /\d[\d,]*\s*건/.test(t) && !/NaN|undefined/.test(t) ? pass('숫자') : fail('숫자', '거래 건수가 안 보이거나 NaN');
    r.steps['그래프'] = '–';
    r.ok = !r.why.length; return r;
  }
  /* 홈에서 실제로 누른 링크가 연 주소(start)에서 시작 — 홈 클릭과 따로 다른 주소를 열지 않음(ChatGPT 12/19: 통건물 홈 링크 뒤 mine/?t=c 를 따로 열던 것) */
  await p.goto(start || (base + C.page), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  if (!C.pageRe.test(p.url())) { fail('검색', `시작 화면이 이 종류 화면이 아님(${p.url().replace(/^https?:\/\/[^/]+/, '')})`); return r; }
  /* 고르기: sd·g 는 글자로, try 는 결과가 나올 때까지 */
  let picked = [];
  async function choose(i) {
    if (i >= C.steps.length) {
      for (const [s, val] of (C.fill || [])) await p.fill(s, val, { timeout: 5000 }).catch(() => {});
      if (C.go) { await p.click(C.go, { timeout: 5000 }).catch(() => {}); }
      await sleep(1800);
      const res = await readResult(p, C.res);
      if (!res.ok) return null;
      /* '결과가 나왔다' = 대조할 기준 금액(또는 목록 이름)이 실제로 있고 그래프도 있음 — 다른 칸의 숫자로 대신하지 않음 */
      let tgt = null;
      if (C.row) { const row = await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }, C.row); tgt = (row.match(C.rowCount ? /\d[\d,]*\s*건/ : AMT_RE) || [])[0] || null; }
      else if (C.amt) { const idx = res.txt.search(C.amt); if (idx >= 0) tgt = (res.txt.slice(idx).match(AMT_RE) || [])[0] || null; }
      const have = C.names ? true : C.ready ? await p.isVisible(C.ready).catch(() => false) : !!tgt && (!C.rowCount || +tgt.replace(/[^\d]/g, '') >= 20);   // 건수 대조는 20건 이상만(작은 수는 우연히 겹침)
      if (C.ready) return have ? res : null;   // 원룸·투룸: 계약이 없는 지역도 '없어요' 안내가 결과(그래프 없음은 아래에서 원자료와 대조)
      return have && (res.charts.length || C.noChart || C.inlineMap) ? res : (!C.steps.some(s => s[1] === 'try') ? res : null);
    }
    const [sel, how] = C.steps[i];
    /* 'pressed': 사람이 누르지 않아도 이미 눌려 있어야 하는 단추(홈 '건물(통건물)' → 통건물만) — 대신 누르지 않음 */
    if (how === 'pressed') {
      const st = await p.evaluate(s => { const b = document.querySelector(s); return b ? { on: b.getAttribute('aria-pressed') === 'true', others: [...b.parentElement.querySelectorAll('[aria-pressed="true"]')].filter(x => x !== b).map(x => x.innerText.split('\n')[0]) } : null; }, sel);
      if (!st) { r.why.push(`검색: '${sel}' 단추가 없음`); return null; }
      if (!st.on || st.others.length) { r.why.push(`검색: 홈에서 연 화면에 통건물만 골라져 있지 않음(눌린 단추: ${[st.on ? '통건물' : ''].concat(st.others).filter(Boolean).join('·') || '없음'})`); return null; }
      picked[i] = '통건물'; r.note = (r.note ? r.note + ' · ' : '') + '통건물은 홈에서 골라진 채로 열림'; return choose(i + 1);
    }
    if (how === 'click') { await p.click(sel, { timeout: 8000 }).catch(() => { r.why.push(`검색: '${sel}' 단추를 못 누름`); }); await sleep(1500); picked[i] = sel.replace(/.*data-k="(\w)".*/, '$1') === 'g' ? '통건물' : sel; return choose(i + 1); }
    await revealSelect(p, sel);
    if (!(await waitOpts(p, sel, how === 'sd' ? 25000 : 8000))) { if (how === 'g' && C.sidoFallback) { r.na = true; r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인(합격 수에서 뺌)`; picked[i] = '(시·도 전체)'; return choose(i + 1); } r.why.push(`검색: '${sel}' 칸에 고를 것이 없음`); return null; }
    /* 시·도를 바꾼 직후에는 예전 시·도의 시·군·구 칸이 잠깐 남아 있어 — 찾는 지역 이름이 칸에 나타날 때까지 기다림 */
    if (how === 'g') await p.waitForFunction(([s, src]) => { const e = document.querySelector(s), re = new RegExp(src); return e && [...e.options].some(o => re.test(o.textContent.trim())); }, [sel, R.g.source], { timeout: 25000 }).catch(() => {});
    let opts = await optionsOf(p, sel);
    let cand;
    if (how === 'sd' || how === 'g') { const re = how === 'sd' ? R.sd : R.g; cand = opts.filter(o => re.test(o.t));
      if (!cand.length && how === 'g' && C.sidoFallback) { r.na = true; r.note = `${R.n}에는 이 종류 자료가 없어 시·도 전체로 확인(합격 수에서 뺌)`; picked[i] = '(시·도 전체)'; return choose(i + 1); }
      if (!cand.length) { r.why.push(`검색: ${R.n} — '${sel}' 칸에 지역이 없음`); return null; } cand = cand.slice(0, how === 'g' ? 2 : 1); }
    else cand = byCount(opts).slice(0, i === C.steps.length - 1 ? (C.tries || 5) : 3);
    for (const o of cand) {
      /* 결과가 뜨면 찾기 칸이 접히는 화면(내 집 시세 등): 다음 후보를 고르기 전에 [다른 … 찾기]로 다시 펼침 */
      if (!(await p.isVisible(sel).catch(() => false))) { await p.click('#djFind:visible, .djbar button:visible, .djbar2 button:visible, #lEdit:visible', { timeout: 3000 }).catch(() => {}); await revealSelect(p, sel); }
      await p.selectOption(sel, o.v, { timeout: 5000 }).catch(() => p.selectOption(sel, o.v, { force: true, timeout: 3000 }).catch(() => {}));
      await sleep(how === 'try' ? 1200 : 900);
      picked[i] = o.t;
      const got = await choose(i + 1);
      if (got) return got;
    }
    return null;
  }
  const res = await choose(0);
  if (!res) { fail('검색', r.why.length ? r.why.pop() : '결과가 나오지 않음(금액·그래프 있는 결과를 못 찾음)'); await p.screenshot({ path: path.join(OUT, `x_${safe(C.cat)}_${safe(R.n)}_${v.w}.png`) }).catch(() => {}); return r; }
  pass('검색'); r.pick = picked.filter(Boolean).join(' > '); r.url = p.url();
  /* 숫자 — 화면의 '기준 금액'(라벨 바로 뒤 첫 금액) 하나만 원자료와 대조(다른 금액이 우연히 맞아도 합격시키지 않음).
     ① 그 값이 원자료 JSON 에 독립된 숫자로 있고 ② 같은 기록 근처(앞뒤 600자)에 고른 건물·동 이름이 함께 있어야 함.
     ③ 음성 대조: 일부러 1만 원 틀린 값은 같은 방법으로 찾아지면 안 됨(찾아지면 대조가 무의미 → 실패). */
  {
    const bad = /\bNaN\b|undefined|\[object|Infinity/.exec(res.txt);
    const amts = res.txt.match(AMT_RE) || [];
    let target = null;
    if (C.amt) { const idx = res.txt.search(C.amt); if (idx >= 0) { const m = res.txt.slice(idx).match(AMT_RE); if (m) target = m[0]; } }
    let idents = identsOf(picked, R);
    if (C.row) {   // 목록 첫 줄(가장 최근 거래)의 금액·동 이름으로 대조
      const row = await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, C.row);
      const m = C.rowCount ? row.match(/\d[\d,]*\s*건/) : row.match(AMT_RE); target = m ? m[0] : null;
      idents = (row.match(/[가-힣0-9]+(?:동|가|리|읍|면)(?=\s|$)/g) || []).filter(x => !/^\d/.test(x)).concat(idents);
      if (C.rowId) { const c0 = await p.evaluate(s => { const e = document.querySelector(s + ' td'); return e ? e.textContent.trim() : ''; }, C.row); if (c0) idents.unshift(c0); }   // 표 첫 칸(땅 지목 등)도 같은 기록 이름으로
    }
    r.amount = target || '';
    if (bad) fail('숫자', `화면에 '${bad[0]}'`);
    else if (C.names) {
      /* 목록형(정비구역·분양): 맨 위 이름이 원자료에 그대로 있는지 + 개수 글자 */
      const nm = await p.evaluate(s => [...document.querySelectorAll(s)].slice(0, 3).map(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); return t || e.textContent.trim(); }), C.names);
      const raw = W.raw.join('\n'), cnt = C.countRe ? C.countRe.exec(res.txt) : null;
      const okN = nm.filter(n => n && raw.includes(JSON.stringify(n).slice(1, -1)));
      const fake = (nm[0] || '') + '가짜이름';
      r.matched = okN[0] || '';
      if (!nm.length) fail('숫자', '결과 목록이 비어 있음');
      else if (okN.length < nm.length) fail('숫자', `목록 이름(${nm.filter(n => !okN.includes(n)).join(', ')})을 원자료에서 찾지 못함`);
      else if (raw.includes(fake)) fail('숫자', '음성 대조 실패(없는 이름도 찾아짐)');
      else if (C.countRe && !cnt) fail('숫자', '결과 개수 글자가 없음');
      else pass('숫자');
      /* ⓐ 개수: 원자료에서 같은 지역으로 따로 센 개수 = 화면 개수(음성 대조: 1 큰 값은 불일치여야) */
      if (COUNT[C.cat]) {
        let o; try { o = await COUNT[C.cat](p, W); } catch (e) { o = { why: '계산 오류 ' + e.message.slice(0, 60) }; }
        if (o.why) fail('개수', o.why);
        else if (o.want !== o.got) fail('개수', `${o.key} 원자료 ${o.want}곳 ≠ 화면 ${o.got}곳`);
        else if (o.want + 1 === o.got) fail('개수', '음성 대조 실패');
        else if (o.wantCards != null && o.cards !== o.wantCards) fail('개수', `목록 카드 ${o.cards}장 ≠ 원자료로 보일 카드 ${o.wantCards}장(30장까지)`);
        else if (o.stages && o.stages !== o.shownStages) fail('그래프값', `단계별 막대 — 원자료 '${o.stages}' ≠ 화면 '${o.shownStages}'`);
        else { pass('개수'); r.count = `${o.key} ${o.want}곳` + (o.cards != null ? ` · 카드 ${o.cards}장` : ''); if (o.stages) { pass('그래프값'); r.series = '단계별 ' + o.stages; } }
      }
    }
    else if (C.noRaw) { /\d/.test(res.txt) ? pass('숫자') : fail('숫자', '결과에 숫자가 없음'); }   // 원룸·투룸: 값 대조는 아래 정답 계산기(중간값)로
    else if (!target) fail('숫자', `기준 금액(${C.row || C.amt}) 이 없음`);
    else {
      const n = C.rowCount ? +target.replace(/[^\d]/g, '') : manOf(target);
      const where = findRec(W.raw, n, idents, C.rowCount);
      const neg = findRec(W.raw, n + 1, idents, C.rowCount);
      r.matched = where ? `${target} (${where})` : '';
      if (!where) fail('숫자', `기준 금액 ${target} 을 고른 곳(${idents.slice(0, 3).join('·')})의 원자료 기록에서 찾지 못함(${W.files.slice(-3).join(', ')})`);
      else if (neg) fail('숫자', `음성 대조 실패: 틀린 값 ${n + 1}만도 찾아짐 — 대조가 무의미`);
      else pass('숫자');
    }
  }
  /* 정답 계산기 대조 */
  if (ORACLE[C.cat]) {
    const q = new URL(p.url()).searchParams, row = C.row ? await p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, C.row) : '';
    /* 화면이 보여 준 열쇠(이름·위치 줄·표 칸)를 따로 읽음 — 정답 계산기가 고른 기록과 같은 동·건물인지까지 비교 */
    const hd = Object.assign({ R }, await p.evaluate(([rs, rw]) => { const Rr = document.querySelector(rs) || document, tx = e => e ? e.innerText.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim() : '';
      const tr = rw ? document.querySelector(rw) : null;
      return { h: tx(Rr.querySelector('.dhead h2')), loc: tx(Rr.querySelector('.dhead .loc')), cells: tr ? [...tr.querySelectorAll('td')].map(tx) : [], where: tx(document.getElementById('where')),
        wr: tx(document.querySelector('[data-n="wr"]')), per: (document.querySelector('[data-n="period"]') || {}).textContent || undefined, jd: tx(document.querySelector('[data-n="jd"]')), empty: !!document.getElementById('noDeals') }; }, [C.res, C.row || '']));
    let o; try { o = ORACLE[C.cat](W, q, res.txt, row, hd); } catch (e) { o = { why: '계산 오류 ' + e.message.slice(0, 60) }; }
    const bump = x => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? v + 1 : v]));
    if (o.why) { r.steps['정답'] = '✗'; r.why.push('정답 계산: ' + o.why); }
    else if (!o.want) { r.steps['정답'] = '✗'; r.why.push(`정답 계산: ${o.key} 기록에 거래가 없음`); }
    else if (!same(o.want, o.got)) { r.steps['정답'] = '✗'; r.why.push(`정답 계산: ${o.key} 원자료 ${JSON.stringify(o.want)} ≠ 화면 ${JSON.stringify(o.got)}`); }
    else if (same(o.want, bump(o.got))) { r.steps['정답'] = '✗'; r.why.push('정답 계산: 음성 대조 실패'); }
    else { r.steps['정답'] = '○'; r.oracle = `${o.key} ${JSON.stringify(o.want)}`; if (C.cat === '원룸·투룸' && o.want.empty) r.orEmpty = true; }
  }
  /* 아파트: 미래가치 점수는 2차 출시(대표 12/04·12/18) — 점수 자료(경기 s08.json 6.6MB)를 기다리지 않고 시세가 먼저 보여야 하고(위 숫자·정답이 이미 시세로 합격),
     1차에는 결과에 미래가치 문구·점수 칸이 없어야 함(ChatGPT 12/19 14:36: 점수 로딩을 합격 조건으로 두지 말 것) */
  if (C.cat === '아파트') {
    const fv = await p.evaluate(rs => { const R0 = document.querySelector(rs); return { txt: (R0 ? R0.innerText : '').match(/.{0,12}미래가치.{0,12}/g) || [], badge: !!document.querySelector('.fvbadge, #fvSec, #scoreWait') }; }, C.res);
    fv.txt.length || fv.badge ? fail('미래가치 비노출', `1차인데 결과에 미래가치가 보임(${fv.badge ? '점수 칸' : ''} ${fv.txt.slice(0, 2).join(' / ')})`) : pass('미래가치 비노출');
  }
  /* 그래프 */
  if (C.noChart) r.steps['그래프'] = '–';
  else if (!res.charts.length) fail('그래프', '그래프가 없음');
  else if (!res.charts.some(c => c.marks >= 3)) fail('그래프', '그래프에 선·점이 없음');
  else { const cv = await chartVisible(p, C.res); cv.ok ? pass('그래프') : fail('그래프', cv.why); }
  /* ⓒ 그래프 달별 값 = 원자료 같은 달 값(표본 3곳, 음성 대조: +1 은 불일치여야) */
  if (SERIES[C.cat]) {
    const q = new URL(p.url()).searchParams;
    const area = C.cat.startsWith('연립') ? await p.evaluate(() => { const m = /전용\s*([\d.]+)㎡/.exec(((document.querySelector('#vlCB') || {}).textContent || '').replace(/\u2060/g, '')); return m ? +m[1] : 0; }) : 0;
    let o; try { o = SERIES[C.cat](W, q, area); } catch (e) { o = { why: '계산 오류 ' + e.message.slice(0, 60) }; }
    if (o.why) fail('그래프값', o.why);
    else {
      const head = await readChartMonths(p, o.sel, o.label, []);
      /* 그래프 대신 '값이 적어요' 안내: 원자료도 화면 기본 기간(최근 3년) 안 값이 2달 미만이어야 */
      const to = [...o.s.keys()].sort().pop() || '', lastTo = (W.raw.map(t => { const m = /"to":\s*"?(\d{6})/.exec(t); return m ? m[1] : ''; }).filter(Boolean).sort().pop()) || to;
      const inWin = [...o.s.keys()].filter(ym => ym > ymAdd(lastTo, -36) && ym <= lastTo).length;
      if (head.none && inWin < 2 && /적어요|없었어요|없어요/.test(head.txt)) { pass('그래프값'); r.series = `원자료 최근 3년 값 ${inWin}달뿐(전체 ${o.s.size}달) — 화면도 '${head.txt.replace(/\s+/g, ' ').slice(0, 30)}' 안내(값을 지어내지 않음)`; }
      else if (head.why) fail('그래프값', head.why + (head.none ? ` (원자료 최근 3년 값 ${inWin}달 · 화면 '${head.txt.replace(/\s+/g, ' ').slice(0, 40)}')` : ''));
      else if (!o.s.size) {
        /* 원자료에 이 줄 값이 하나도 없으면(예: 직거래만 있는 빌라) 화면도 어느 달이든 값이 없어야 — 음성 대조 겸 */
        const pk = [...new Set([0, head.n >> 1, head.n - 1])], rd = await readChartMonths(p, o.sel, o.label, pk), jd = judgeSeries(o.s, head.last, head.n, pk, rd, true);
        jd.ok ? (pass('그래프값'), r.series = `원자료 ${o.label} 값 없음(직거래 제외 등) — 화면 ${jd.okk.length}달(요청한 달 그대로)도 값 없음`) : fail('그래프값', jd.why.slice(0, 2).join(' · '));
      }
      else {
        if (o.s2 && /실거래\(점\)/.test(head.aria)) o.s = o.s2;   // 거래 드문 평형: 실제 거래 달만 점
        /* 값 있는 달 표본 3곳 + 원자료에 값이 없는 달 2곳(화면이 값을 지어내지 않는지) — 요청한 달 = 화면 달 · 개수 · 겹침까지 judgeSeries 로 */
        const backs = sampleBacks(o.s, head.last, head.n), empties = emptyBacks(o.s, head.last, head.n), picks = backs.concat(empties);
        const rd = picks.length ? await readChartMonths(p, o.sel, o.label, picks) : { out: [] };
        const jd = judgeSeries(o.s, head.last, head.n, picks, rd);
        if (!backs.length) fail('그래프값', `그래프 창(${head.last}까지 ${head.n}개월)에 원자료 값이 있는 달이 없음`);
        else if (!jd.ok) fail('그래프값', jd.why.slice(0, 2).join(' · '));
        else { pass('그래프값'); r.series = jd.okk.join(' · '); }
      }
    }
  } else if (C.cat === '토지' && !r.why.length) {
    /* 토지: 막대마다 붙은 글(○년 ○월 거래 N건 · 지분 M건)을 원자료 달 목록(J.from~J.to)과 1:1 — 개수·빠진 달·겹친 달·값 모두(judgeLand) */
    const q = new URL(p.url()).searchParams, J = fileJ(W, new RegExp('^data/land/' + q.get('c') + '\\.json$')), e = J && J.e && J.e[q.get('e')];
    const ts = await p.evaluate(() => [...document.querySelectorAll('#sigShare svg title')].map(t => t.textContent));
    if (!e) fail('그래프값', '토지 원자료(동) 없음');
    else { const jl = judgeLand(monthsFrom(J.from, J.to), e, ts, monthsFrom(ymAdd(J.to, -35), J.to));
      if (!jl.ok) fail('그래프값', jl.why.slice(0, 2).join(' · ')); else { pass('그래프값'); r.series = `막대 ${jl.good.length}개 = 원자료 ${jl.n}달 1:1(예: ${jl.good.filter(t => !/거래 0건/.test(t)).slice(-1)[0] || jl.good[0]})`; } }
  } else if (C.cat === '원룸·투룸') {
    /* 원룸·투룸: '달마다 숫자로 보기' 표(사람이 펼쳐 보는 그래프 값)를 원자료로 따로 계산한 3개월 중간값과 달마다 1:1(달 목록·건수·값) */
    if (r.orEmpty) { r.steps['그래프값'] = '–'; r.series = '최근 1년 계약 없음 — 그래프 대신 안내'; }
    else {
      const rows = await p.evaluate(async () => { const d = document.querySelector('details.tv'); if (d && !d.open) { d.open = true; await new Promise(r => setTimeout(r, 300)); }
        const sm = td => (td && td.querySelector('small') ? td.querySelector('small').textContent : ''), main = td => (td ? [...td.childNodes].filter(n => !(n.nodeType === 1 && n.tagName === 'SMALL')).map(n => n.textContent).join('').trim() : '');
        return [...document.querySelectorAll('#chTbl tbody tr')].map(tr => { const c = tr.cells; return { ym: c[0] ? c[0].textContent.trim() : '', rent: main(c[1]), nr: sm(c[1]), jeon: main(c[2]), nj: sm(c[2]) }; }); });
      const jo = judgeOneroomTable(oneroomFiles(W, new URL(p.url()).searchParams), rows);
      if (!jo.ok) fail('그래프값', jo.why.slice(0, 2).join(' · ')); else { pass('그래프값'); r.series = jo.note; }
    }
  }
  await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}.png`) }).catch(() => {});
  /* 지도 */
  const expect = (r.na ? [String(picked[0] || '').split(/\s/)[0]] : identsOf(picked, R).concat([R.g.source.replace(/[\^$]/g, '')])).filter(x => x && x.length >= 2);
  const where = async () => { const c = centerCheck(await mapCenter(p), R, r.na); c.ok ? (pass('지도위치'), r.center = c.d != null ? `${c.d}km/${c.tol}km` : c.note) : fail('지도위치', c.why); };
  if (C.inlineMap) { const m = await readMap(p, expect); r.mapMs = m.ms; m.ok ? pass('지도') : fail('지도', m.why); await where(); }
  else if (C.mapClick) {
    await revealSelect(p, C.mapClick); await p.click(C.mapClick, { timeout: 5000 }).catch(() => {});
    const m = await readMap(p, expect); r.mapMs = m.ms; m.ok ? pass('지도') : fail('지도', m.why); await where();
    if (v.w === 390 || !v.m) await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}_map.png`) }).catch(() => {});
  }
  else if (!res.maps.length) fail('지도', '결과에 지도 링크가 없음');
  else {
    const href = res.maps[0].href;
    await p.goto(href, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
    const m = await readMap(p, expect); r.mapMs = m.ms;
    if (m.ok) pass('지도'); else fail('지도', m.why);
    await where();
    /* 지도 종류: 상가·통건물은 상가·건물 거래 지도에서 그 종류만 골라졌는지(통건물을 눌렀는데 구분상가까지 함께 보이면 실패) */
    if (C.mapTypes) {
      const ty = await p.evaluate(() => { const c = document.querySelector('.bm-top .chip.ty.c'), g = document.querySelector('.bm-top .chip.ty.g'); return { bm: document.body.classList.contains('bm'), c: c ? c.getAttribute('aria-pressed') === 'true' : null, g: g ? g.getAttribute('aria-pressed') === 'true' : null, scope: (document.getElementById('mapScope') || {}).textContent || '' }; });
      r.mapKind = ty.bm ? `상가·건물 거래 지도(구분상가 ${ty.c ? '켬' : '끔'}·통건물 ${ty.g ? '켬' : '끔'})` : `건물 위치 → ${ty.scope.slice(0, 40)}`;
      if (ty.bm) (ty.c === C.mapTypes.c && ty.g === C.mapTypes.g) ? pass('지도종류') : fail('지도종류', `상가·건물 지도 고른 종류 구분상가 ${ty.c ? '켬' : '끔'} · 통건물 ${ty.g ? '켬' : '끔'}(구분상가 ${C.mapTypes.c ? '켬' : '끔'} · 통건물 ${C.mapTypes.g ? '켬' : '끔'}이어야)`);
      else /거래 지도는 아니에요/.test(ty.scope) ? pass('지도종류') : fail('지도종류', "건물 위치 지도(주변 아파트)인데 '거래 지도 아님' 안내가 없음");
    }
    /* 아파트가 아닌 종류가 아파트 지도로 열리면: 단추 이름이 '건물 위치·동 위치…'이고, 지도에 '주변 아파트 · ○○ 거래 지도 아님' 안내(ChatGPT 12/19 7종 오인 방지) */
    else if (C.scope) {
      const sc = await p.evaluate(() => ({ bm: document.body.classList.contains('bm'), txt: (document.getElementById('mapScope') || {}).textContent || '' }));
      const lab = res.maps[0].t;
      if (sc.bm) pass('지도종류');
      else if (/^지도에서 보기$/.test(lab)) fail('지도종류', `결과 단추가 '${lab}' — 그 종류 거래 지도인 것처럼 보임`);
      else if (!/주변 아파트/.test(sc.txt) || !/거래 지도는 아니에요/.test(sc.txt)) fail('지도종류', `지도에 '주변 아파트 · 거래 지도 아님' 안내가 없음('${sc.txt.slice(0, 40)}')`);
      else { pass('지도종류'); r.mapKind = `${lab} → ${sc.txt.slice(0, 40)}`; }
    }
    if (v.w === 390 || !v.m) await p.screenshot({ path: path.join(OUT, `${safe(C.cat)}_${safe(R.n)}_${v.w}_map.png`) }).catch(() => {});
  }
  r.ok = !r.why.length;
  return r;
}

/** 홈에서 종류 링크 찾아 누르기 */
async function homeEntry(p, base, C) {
  await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await sleep(800);
  const links = await p.evaluate(() => [...document.querySelectorAll('main a[href], nav a[href]')].filter(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden'; })
    .map((a, i) => { a.setAttribute('data-cat-e2e', i); return { i, t: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), cat: a.closest('[data-cat-grid],[data-cats]') ? 1 : 0, bad: (() => { const r = a.getBoundingClientRect(); return r.right > document.documentElement.clientWidth + 1 || r.left < -1; })() }; }));
  const first = s => s.split(' ')[0];
  const hit = links.filter(l => C.home.text.test(l.t) && C.home.href.test(l.href)).sort((a, b) => (b.cat - a.cat) || (a.t.length - b.t.length))[0];
  if (!hit) return { ok: false, why: '홈 화면에 이 종류로 가는 링크가 없음' };
  if (hit.bad) return { ok: false, why: `홈 링크 '${first(hit.t)}'가 화면 밖으로 잘림` };
  await Promise.all([p.waitForNavigation({ timeout: 30000 }).catch(() => {}), p.click(`[data-cat-e2e="${hit.i}"]`, { timeout: 8000 }).catch(() => {})]);
  const url = p.url();
  return C.pageRe.test(url) ? { ok: true, t: hit.t, url } : { ok: false, why: `홈 '${hit.t.slice(0, 20)}' 링크가 다른 화면으로 감(${url.replace(/^https?:\/\/[^/]+/, '')})` };
}

/* 대조 도구 스스로 점검(일부러 틀린 값은 반드시 불합격) — 도구가 무엇이든 통과시키는 일이 없게 */
(() => {
  const bad = [];
  { const Wn = (o) => Object.assign({ errs: [], net: [], slow: [] }, o);   // 다시 시도 판단(12/26): 네트워크·지연만
    if (!netFail({ why: ['검색: 결과가 나오지 않음'] }, Wn({ slow: [{ u: '/x.json', ms: 9000 }] })) || !netFail({ why: ['시험 중 멈춤: Timeout 30000ms'] }, Wn({}))
      || netFail({ why: ['검색: 결과가 나오지 않음'] }, Wn({ errs: ['스크립트 오류: x'], slow: [{ u: '/x', ms: 9000 }] })) || netFail({ why: ['숫자: 원자료 7억 ≠ 화면 8억'] }, Wn({ net: [{ u: '/x', why: 'net' }] }))
      || netFail({ why: ['검색: 결과가 나오지 않음'] }, Wn({}))) bad.push('다시 시도 판단(netFail)'); }
  if (valOf('4억 3,000만') !== 43000 || valOf('㎡\u2060당 727만 원') !== 727 || valOf('거래 없음') !== null || valOf('약 4억') !== null) bad.push('값 읽기');
  if (!centerCheck({ lat: 37.2636, lng: 127.0286 }, { n: '경기 수원시' }).ok || centerCheck({ lat: 37.2636, lng: 127.0286 }, { n: '서울 강남구' }).ok || centerCheck(null, { n: '서울 강남구' }).ok) bad.push('지도 가운데');
  const sm = new Map([['202611', 1], ['202605', 2], ['202301', 3]]); if (JSON.stringify(sampleBacks(sm, '202611', 36)) !== '[0,6]' || JSON.stringify(sampleBacks(sm, '202611', 60)) !== '[0,6,46]' || sampleBacks(sm, '202611', 5).length !== 1) bad.push('달 표본');
  /* 2026-12-20 음성 회귀(ChatGPT 12/19 14:36): 아래처럼 망가진 화면은 반드시 불합격이어야 함 */
  const S3 = new Map([['202611', 300], ['202610', 280], ['202606', 250]]), P3 = [0, 1, 5];
  const okRd = { out: [{ back: 0, ym: '202611', v: '300만' }, { back: 1, ym: '202610', v: '280만' }, { back: 5, ym: '202606', v: '250만' }] };
  if (!judgeSeries(S3, '202611', 36, P3, okRd).ok) bad.push('그래프 정상 입력이 불합격');
  if (judgeSeries(S3, '202611', 36, P3, { out: P3.map(b => ({ back: b, ym: '202611', v: '300만' })) }).ok) bad.push('그래프: 키보드가 같은 달(최신 300만)에 멈춰 3번 읽어도 합격');
  if (judgeSeries(S3, '202611', 36, P3, { out: [] }).ok) bad.push('그래프: 빈 응답이 합격');
  if (judgeSeries(S3, '202611', 36, P3, { out: okRd.out.slice(0, 2) }).ok) bad.push('그래프: 응답 개수 모자라도 합격');
  if (judgeSeries(S3, '202611', 36, P3, { why: '달 옮기기 칸 없음' }).ok) bad.push('그래프: 조회 실패가 합격');
  if (judgeSeries(new Map(), '202611', 36, P3, { out: P3.map(b => ({ back: b, ym: '202611', v: null })) }, true).ok) bad.push('그래프(값 없는 줄): 같은 달만 읽어도 합격');
  if (!judgeSeries(new Map(), '202611', 36, P3, { out: P3.map(b => ({ back: b, ym: ymAdd('202611', -b), v: null })) }, true).ok) bad.push('그래프(값 없는 줄) 정상 입력이 불합격');
  if (judgeSeries(S3, '202611', 36, [0, 1, 5, 2], { out: okRd.out.concat([{ back: 2, ym: '202609', v: '270만' }]) }).ok) bad.push('그래프: 원자료에 없는 달 값을 지어내도 합격');
  if (!judgeSeries(S3, '202611', 36, [0, 1, 5, 2], { out: okRd.out.concat([{ back: 2, ym: '202609', v: '거래 없음' }]) }).ok) bad.push('그래프: 값 없는 달 정상 입력이 불합격');
  const LM = monthsFrom('202312', '202611'), LE = { n: LM.map((_, i) => i % 5), h: LM.map(() => 0) }, LT = LM.map((ym, i) => `${ym.slice(0, 4)}년 ${+ym.slice(4)}월 거래 ${i % 5}건 · 지분 0건`);
  if (LM.length !== 36 || !judgeLand(LM, LE, LT).ok) bad.push('토지 막대 정상 입력(36개)이 불합격');
  if (judgeLand(LM, LE, LT.slice(1)).ok) bad.push('토지: 막대 하나 빠져도 합격');
  if (judgeLand(LM, LE, LT.slice(0, 35).concat([LT[0]])).ok) bad.push('토지: 막대 겹침(같은 달 둘)도 합격');
  if (judgeLand(LM, LE, [LT[0]]).ok) bad.push('토지: 유효한 막대 1개만 있어도 합격');
  if (judgeLand(LM, LE, []).ok) bad.push('토지: 막대 없음이 합격');
  const LM2 = monthsFrom('202001', '202611'), LE2 = { n: LM2.map((_, i) => i % 5), h: LM2.map(() => 0) }, W36 = monthsFrom('202312', '202611');
  const LT2 = W36.map(ym => { const i = LM2.indexOf(ym); return `${ym.slice(0, 4)}년 ${+ym.slice(4)}월 거래 ${i % 5}건 · 지분 0건`; });
  if (!judgeLand(LM2, LE2, LT2, W36).ok) bad.push('토지: 긴 자료의 최근 36달 정상 입력이 불합격');
  if (judgeLand(LM2, LE2, LT2.slice(0, 35).concat([`2019년 12월 거래 0건 · 지분 0건`]), W36).ok) bad.push('토지: 36달 창 밖 달 막대가 섞여도 합격');
  /* 정답 비교: 화면에 안 보인 값(중앙값 미표시)·다른 동은 불일치 */
  if (same({ ymd: 20261124, man: 750000, dong: '논현동' }, { ymd: 20261124, man: 750000, dong: '청담동' })) bad.push('same(): 동이 달라도 같다고 봄');
  if (same({ n: 65, med: 6870000 }, { n: 65 }) || same({ n: 65, med: 6870000 }, { n: 65, med: undefined })) bad.push('same(): 화면에 없는 값을 같다고 봄');
  if (!same({ n: 65, med: null }, { n: 65, med: null })) bad.push('same(): 원자료·화면 모두 값 없음(자료 부족)을 다르다고 봄');
  const landJ = { e: { '개포동': { pj: { '잡종지': [65, 0, 6870000, 0, 0, 3] } } } }, Wl = { files: ['data/land/11680.json'], raw: [JSON.stringify(landJ)] }, ql = new URLSearchParams('c=11680&e=개포동');
  const lo1 = ORACLE['토지'](Wl, ql, '', '', { cells: ['잡종지', '65건'], where: '서울 강남구 개포동' });
  if (!lo1.why && same(lo1.want, lo1.got)) bad.push('토지: 화면에 중앙값이 없는데(잡종지 65건) 합격');
  const lo2 = ORACLE['토지'](Wl, ql, '', '', { cells: ['잡종지', '65건', '자료 부족', '3건'], where: '서울 강남구 개포동' });
  if (same(lo2.want, lo2.got)) bad.push("토지: 원자료 중앙값이 있는데 화면 '자료 부족'이 합격");
  const lo3 = ORACLE['토지'](Wl, ql, '', '', { cells: ['잡종지', '65건', '2,271만 원', '3건'], where: '서울 강남구 개포동' });
  if (!same(lo3.want, lo3.got)) bad.push('토지: 정상 줄(65건 · 3.3㎡당 2,271만 원 · 지분 3건)이 불합격');
  const lo3m = ORACLE['토지'](Wl, ql, '', '', { cells: ['잡종지', '65건', '687만 원', '3건'], where: '서울 강남구 개포동' });
  if (same(lo3m.want, lo3m.got)) bad.push('토지: ㎡당 값(687만 원)을 3.3㎡당 칸에서 합격');
  const lo4 = ORACLE['토지'](Wl, ql, '', '', { cells: ['잡종지', '65건', '2,272만 원', '3건'], where: '서울 강남구 개포동' });
  if (same(lo4.want, lo4.got)) bad.push('토지: 중앙값 1만 원 틀려도 합격');
  if (wonOf('687만 원') !== 6870000 || wonOf('1억 2,000만 원') !== 120000000 || wonOf('9,500원') !== 9500 || wonOf('자료 부족') !== null) bad.push('금액(원) 읽기');
  const pl = parseLoc('전세 · 경기도 수원시 권선구 권선동 1234-5 · 1999년 준공', { sd: /경기/, g: /수원/ });
  const pl2 = parseLoc('전남광주통합특별시 해남군 해남읍 구교리 81-18 · 제1종근린생활', { sd: /전남|전라남/, g: /해남/ });
  if (pl.dong !== '권선동' || pl.jibun !== '1234-5' || !pl.sgg || parseLoc('서울특별시 서초구 반포동 1', { sd: /서울/, g: /^강남구/ }).sgg || pl2.dong !== '해남읍 구교리' || pl2.jibun !== '81-18') bad.push('위치 줄 읽기');
  if (bad.length) { console.log('대조 도구 자체 점검 실패: ' + bad.join(', ')); process.exit(2); }
  console.log('대조 도구 자체 점검(음성 회귀 포함) 통과');
})();

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let base = process.env.CAT_BASE, srv = null;
  if (!base) { const S = require('./e2e/server'); const port = +(process.env.CAT_PORT || 8796); srv = await S.start(port); base = `http://127.0.0.1:${port}${L.SITE}`; console.log('시험 대상: 이 저장소 파일 + 공개 데이터 ' + ((S.snapshot().sha || '').slice(0, 12) || S.snapshot().origin)); }
  else console.log('시험 대상: ' + base);
  const browser = await chromium.launch();
  const all = [];
  const tasks = [];
  for (const v of VIEWS) for (const C of CATS) tasks.push({ v, C });
  const ctxs = new Map();
  const ctxOf = async v => { if (!ctxs.has(v)) { const mock = L.makeMock(); ctxs.set(v, newCtx(browser, v, mock)); } return ctxs.get(v); };
  async function worker() {
    while (tasks.length) {
      const { v, C } = tasks.shift();
      const ctx = await ctxOf(v);
      const p = await ctx.newPage(); const W = watchPage(p, base);
      const h = await homeEntry(p, base, C).catch(e => ({ ok: false, why: '홈 열기 실패: ' + e.message.slice(0, 80) }));
      for (const R of REGIONS) {
        let r;
        for (let t = 0; t <= RETRY; t++) {
          W.errs.length = 0; W.data.clear(); W.files.length = 0; W.raw.length = 0; W.net.length = 0; W.slow.length = 0;
          try { r = await runFlow(p, W, base, C, R, v, h.ok ? h.url : ''); } catch (e) { r = { cat: C.cat, region: R.n, view: v.w + '×' + v.h, ok: false, steps: {}, why: ['시험 중 멈춤: ' + String(e.message).slice(0, 120)] }; }
          r.steps['홈'] = h.ok ? '○' : '✗'; if (!h.ok) { r.why.unshift('홈: ' + h.why); r.ok = false; }
          if (W.errs.length) { r.steps['오류'] = '✗'; r.why.push(...[...new Set(W.errs)].slice(0, 3)); r.ok = false; } else r.steps['오류'] = '○';
          const nl = r.ok ? [] : netLog(W), net = !r.ok && netFail(r, W);
          if (!r.ok && nl.length) { r.net = nl; console.log(`  늦거나 실패한 공개 자료 요청 — ${C.cat} · ${R.n} · ${r.view}:\n    ` + nl.join('\n    ')); }
          if (r.ok || !h.ok || !net || t === RETRY) { if (t) r.note = (r.note ? r.note + ' · ' : '') + `다시 시도 ${t}번`; if (!r.ok && !net) r.note = (r.note ? r.note + ' · ' : '') + '다시 시도 안 함(화면·숫자 실패)'; break; }
          console.log(`다시 시도 ${t + 1}/${RETRY}(네트워크·응답 지연) ${C.cat} · ${R.n} · ${r.view} — ${(r.why || []).slice(0, 1).join('').slice(0, 80)}`);
          await new Promise(res => setTimeout(res, RETRY_WAIT * (t + 1)));
        }
        all.push(r);
        console.log(`${r.ok ? '통과' : '실패'} ${C.cat} · ${R.n} · ${r.view}${r.note ? ' (' + r.note + ')' : ''}${r.pick ? ' · ' + r.pick.slice(0, 40) : ''}${r.matched ? ' · 원자료 일치 ' + r.matched : ''}${r.oracle ? ' · 정답 ' + r.oracle : ''}${r.count ? ' · 개수 ' + r.count : ''}${r.series ? ' · 그래프 ' + r.series : ''}${r.center ? ' · 지도 가운데 ' + r.center : ''}${r.mapKind ? ' · 지도 ' + r.mapKind : ''}${r.mapMs != null ? ` · 지도 표시까지 ${(r.mapMs / 1000).toFixed(1)}초${r.mapMs > 20000 ? '(느림)' : ''}` : ''}${r.ok ? '' : '\n    ' + r.why.join('\n    ')}`);
      }
      await p.close();
    }
  }
  await Promise.all(Array.from({ length: +(process.env.CAT_PAR || 5) }, worker));
  for (const c of ctxs.values()) await (await c).close();
  await browser.close(); if (srv) srv.close();
  /* 표: 종류 × 화면 크기 (지역 4곳 모두 통과해야 ○) */
  const cats = [...new Set(all.map(r => r.cat))], views = [...new Set(all.map(r => r.view))];
  const lines = ['| 종류 | ' + views.join(' | ') + ' |', '|---|' + views.map(() => '---').join('|') + '|'];
  /* 해당 없음(그 지역에 이 종류 자료 자체가 없어 시·도 전체로만 확인한 것)은 합격 수에서 따로 셈 */
  for (const c of cats) lines.push(`| ${c} | ` + views.map(vw => { const rs = all.filter(r => r.cat === c && r.view === vw), na = rs.filter(r => r.na && r.ok).length, ev = rs.filter(r => !(r.na && r.ok)); const n = ev.filter(r => r.ok).length; return (n === ev.length ? '○' : '✗') + ` ${n}/${ev.length}` + (na ? ` (+${na} 해당 없음)` : ''); }).join(' | ') + ' |');
  const table = lines.join('\n');
  const nOk = all.filter(r => r.ok && !r.na).length, nNa = all.filter(r => r.ok && r.na).length;
  console.log('\n' + table + `\n\n통과 ${nOk}/${all.length - nNa}` + (nNa ? ` · 해당 없음 ${nNa}(합격 수에서 뺌)` : '') + (process.env.CAT_BASE ? '' : ' · 이 저장소 파일 + 공개 데이터(바깥 서버·지도 타일은 대신함)'));
  const slow = all.filter(r => r.mapMs > 20000);
  if (slow.length) console.log(`지도 표시 20초 넘은 곳 ${slow.length}건(합격이지만 느림): ` + slow.map(r => `${r.cat} ${r.region} ${r.view} ${(r.mapMs / 1000).toFixed(0)}초`).join(' · '));
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify({ at: new Date().toISOString(), base, table, pass: nOk, total: all.length - nNa, na: nNa, rows: all }, null, 1));
  /* 실제 화면 시험(대표 12/29 '제대로 된 걸 숨겨 버린다'): shard 칸에는 크로미움이 없어 '건너뜀'이 통과로 세어졌음 → 크로미움이 있는 이 칸(PR·main, 저장소 파일 시험)에서 꼭 함께 실행. 건너뛰면 실패 */
  let scr = 0;
  if (!process.env.CAT_BASE && !process.env.CAT_NO_SCREEN) {
    const { execFile } = require('child_process'), L = ['setjump-visible-test.js', 'toend-cover-test.js', 'foot-tap-test.js', 'visible-controls-test.js', 'owner-gate-dom-test.js', 'asst-mydj-test.js'];
    const run = t => new Promise(r => execFile(process.execPath, [path.join(__dirname, t)], { timeout: 150000, maxBuffer: 1e8 }, (e, o, x) => r({ t, ok: !e && !/건너뜀/.test(o), o: String(o || '') + String(x || '') })));
    const R = await Promise.all(L.map(run)); R.push(await run('name-links-screen-test.js'));   // 이름 누르기는 비서·상세 화면을 실제로 여는 무거운 시험이라 다른 화면 시험이 끝난 뒤 혼자
    R.forEach(r => console.log(`${r.ok ? '통과' : '실패'} 화면 시험 ${r.t}: ${r.ok ? r.o.trim().split('\n').slice(-1)[0] : '\n' + r.o.trim()}`)); scr = R.filter(r => !r.ok).length;
  }
  process.exit(nOk === all.length - nNa && !scr ? 0 : 1);
})();
