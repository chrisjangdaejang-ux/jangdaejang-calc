/* v181 운영 점검(guardSandboxCheck · dpVerifyCheck) 시험 — 실행: node tools/ops-check-test.js
   ① 토큰 없으면 거절 ② 등기: 시험 키(dgg_test_)가 아니면 거절 · 업체 응답(공식 구조 가짜)으로 찾기→열람→분석→이름 가림이 되고 이름·금액·생년이 결과에 없음
   ③ 중개사: 공공데이터 응답 두 모양({response:{header,body}} · {header,body}) 모두 match/mismatch/notfound · 이름·번호 안 나감. 업체·공공데이터는 가짜 응답. */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('실패:', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 600)); } };
const props = { PUSH_TOKEN: 'T'.repeat(30), DATA_GO_KR_KEY: 'abc%2Bkey', DEUNGGIGO_API_KEY: 'dgg_test_xxxxxxxx' };
let wrap = true;
const office = { estblRegNo: '11680-2020-00077', medOfficeNm: '가짜공인중개사사무소', rprsvNm: '홍길동', lctnRoadNmAddr: '서울특별시 강남구 테헤란로 1 (역삼동)', lctnLotnoAddr: '서울특별시 강남구 역삼동 1', crtrYmd: '2026-12-01' };
const pd = (q) => { const h = { resultCode: '00' }, all = [office, Object.assign({}, office, { estblRegNo: '11680-2020-00078' })];
  const m = /estblRegNo=([^&]+)/.exec(q), items = m ? all.filter(x => x.estblRegNo === decodeURIComponent(m[1])) : all;
  const body = { totalCount: items.length, items: items };
  return wrap ? { response: { header: h, body: body } } : { header: h, body: body }; };
const parsed = { title_section: [], section_a: [{ rank_no: '1', purpose: '소유권보존', received_date: '2015년3월12일\n제4521호', cause: '', cancelled: false, rights_notes: '소유자 김가상 800101-1******\n서울' },
  { rank_no: '2', purpose: '소유권이전', received_date: '2020년1월2일\n제1호', cause: '2019년12월1일\n매매', cancelled: false, rights_notes: '소유자 이가상 810101-*******' }],
  section_b: [{ rank_no: '1', purpose: '근저당권설정', cancelled: true, rights_notes: '채권최고액 금100,000,000원\n근저당권자 주식회사가상은행' }, { rank_no: '2', purpose: '1번근저당권설정등기말소', cancelled: false, rights_notes: '' },
    { rank_no: '3', purpose: '근저당권설정', cancelled: false, rights_notes: '채권최고액 금480,000,000원\n근저당권자 주식회사가상은행' }], summary_ownership: [] };
const calls = [];
const resp = (o, code) => ({ getResponseCode: () => code || 200, getContentText: () => JSON.stringify(o) });
const ctx = {
  console,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true, hasLock: () => false }) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  Utilities: { sleep() {}, computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s)).digest()).map(x => x > 127 ? x - 256 : x),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, formatDate: d => d.toISOString().slice(0, 10), getUuid: () => crypto.randomUUID() },
  UrlFetchApp: {
    fetchAll: reqs => reqs.map(r => resp(pd(r.url))),
    fetch: (url, opt) => {
      opt = opt || {}; calls.push({ url, m: opt.method || 'get' });
      if (/api\.data\.go\.kr/.test(url)) return resp(pd(url));
      const p = url.replace('https://deunggigo.kr/api/v1', '');
      if (p === '/property-search') return resp({ success: true, results: [{ uniqueNo: '11461996005038', address: '가짜 주소', propertyType: '집합건물', dong: '', ho: '' }], totalCount: 1, page: 1 });   // 업체 실제 모양(12/19)
      if (p === '/inquiries' && opt.method === 'post') return resp({ message: 'ok', inquiry: { id: 'Q1', status: 'completed', cost: 0 } });   // 업체 시험 키 실제 모양(12/19): 요청 응답엔 결과 없음
      if (p === '/inquiries/Q1') return resp({ inquiry: { id: 'Q1', status: 'completed', completedAt: '2026-12-19T05:00:00Z', cost: 0, parsedData: parsed } });
      if (/\/cancel$/.test(p)) return resp({ error: 'already completed' }, 409);
      return resp({ error: 'not found' }, 404);
    }
  }
};
vm.createContext(ctx);
const src = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
vm.runInContext(src + '\n;globalThis.__t={opsChkDispatch,OPSCHK_ACTIONS,dpVerify,SERVER_VERSION,JG_VA_DG,jgDgList};', ctx, { filename: 'agent-backend.gs' });
const T = ctx.__t, tok = props.PUSH_TOKEN;

check('버전 v181 이상', Number(T.SERVER_VERSION.slice(1)) >= 181, T.SERVER_VERSION);
check('doPost 에 연결', /OPSCHK_ACTIONS\[b\.action\]\) return out\(opsChkDispatch\(b\)\)/.test(src));
check('토큰 없으면 거절', T.opsChkDispatch({ action: 'guardSandboxCheck' }).err === 'auth' && T.opsChkDispatch({ action: 'dpVerifyCheck', tok: 'x' }).err === 'auth');

props.DEUNGGIGO_API_KEY = 'dgg_live_xxxxxxxx'; calls.length = 0;
const live = T.opsChkDispatch({ action: 'guardSandboxCheck', tok });
check('실제 키면 거절 · 업체 호출 0번', live.err === 'not_sandbox' && calls.length === 0, live);
props.DEUNGGIGO_API_KEY = 'dgg_test_xxxxxxxx';
const g = T.opsChkDispatch({ action: 'guardSandboxCheck', tok });
check('시험 키 E2E 통과', g.ok && g.pass && g.key === 'sandbox', g);
const r0 = g.reads && g.reads[0];
const st0 = T.JG_VA_DG.readStart('11461996005038', false);
check('v182: 요청 응답이 completed 인데 결과 없음 → 실패 아님(처리 중, GET 으로 다시 물음)', st0.ok && st0.now.st === 'pending' && T.JG_VA_DG.readPoll(st0.id).st === 'done', st0);
check('v182: 점검도 첫 응답 결과 없음 기록', r0 && r0.startRaw && r0.startRaw.hasPd === false && r0.start.st === 'pending' && r0.polls === 1, r0);
check('v183: 찾기 응답 results·items 둘 다', T.jgDgList({ results: [{ a: 1 }] }).length === 1 && T.jgDgList({ items: [{ a: 1 }] }).length === 1 && T.jgDgList({}).length === 0);
check('찾기 1건 · 고유번호 14자리', g.search.n === 1 && g.search.uniq14 === 1 && g.find.n === 1, g.search);
check('열람 done · 분석 ok · 다시 묻기 done', r0 && r0.final === 'done' && r0.parse === 'ok' && r0.repoll === 'done', r0);
check('갑구 2 · 을구 3 · 말소 반영 · 살아 있는 근저당 1 금액 읽음', r0.reg.gap === 2 && r0.reg.eul === 3 && r0.reg.eulCancelled === 1 && r0.reg.liveMortgage === 1 && r0.reg.mortgageAmountParsed === 1, r0.reg);
check('이름 가림 · 생년 없음 · 요약(근저당 1·소유자 가림)', r0.reg.masked && !r0.reg.pii && r0.reg.summary.liens === 1 && r0.reg.summary.seniorPositive && r0.reg.summary.ownerMasked, r0.reg);
const js = JSON.stringify(g);
check('결과에 이름·금액·생년·고유번호·키 없음', !/김가상|이가상|480,000,000|800101|11461996005038|1146-1996|dgg_test/.test(js), js.slice(0, 400));
check('중복 요청 · 없는 번호 · 처리 중 길', g.dup.http.length === 2 && /^fail/.test(g.unknownId) && g.pending.pending === 'pending' && g.pending.processing === 'pending', g);
check('주문·결제 호출 없음(업체 열람·조회·찾기·취소만)', calls.every(c => /deunggigo\.kr\/api\/v1\/(property-search|inquiries)/.test(c.url)), calls.map(c => c.url));

for (const w of [true, false]) {
  wrap = w;
  const d = T.opsChkDispatch({ action: 'dpVerifyCheck', tok });
  check('중개사 자동 확인(' + (w ? 'response 감쌈' : 'header,body') + '): match·mismatch·notfound', d.ok && d.pass && d.match.st === 'match' && d.mismatch.st === 'mismatch' && d.notfound.st === 'notfound' && d.shape === (w ? 'response' : 'header'), d);
  check('중개사 결과에 이름·번호·주소 없음', !/가짜공인|홍길동|11680-2020|테헤란로/.test(JSON.stringify(d)));
}
delete props.DATA_GO_KR_KEY;
const nk = T.opsChkDispatch({ action: 'dpVerifyCheck', tok });
check('키 없으면 unknown 그대로 알림', nk.ok && nk.key === false && nk.noKey === 'unknown' && nk.pass === false, nk);

console.log(`ops-check-test: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
