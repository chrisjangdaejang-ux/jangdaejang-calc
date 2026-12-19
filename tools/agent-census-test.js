/* engine #416 전국 중개사무소 수 집계(서버 v176 brkCensus·brkCensusVw) 시험 — 실행: node tools/agent-census-test.js
   ① 토큰 없으면 거절 ② 주소 앞부분(시도·시군구·읍면동)만 — 번지·이름·전화·대표자 안 나감 ③ 등록번호는 짧은 지문만 ④ 기준일·구분값 분포 ⑤ 브이월드 상태별 수
   공공데이터·브이월드는 가짜 응답(실제 사무소 정보 아님). */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('실패:', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); } };
const props = { PUSH_TOKEN: 'T'.repeat(30), DATA_GO_KR_KEY: 'abc%2Bkey', VWORLD_KEY: 'vwkey' };
const fetched = [];
const fake = (i) => ({ estblRegNo: '41570-2020-0000' + i, medOfficeNm: '가짜공인중개사사무소' + i, rprsvNm: '홍길동', telno: '031-000-000' + i,
  lctnLotnoAddr: i % 2 ? '경기도 김포시 고촌읍 신곡리 12' + i : '경기도 김포시 풍무동 3' + i + '-1', lctnRoadNmAddr: '경기도 김포시 김포한강4로 ' + i + ' (풍무동)',
  latitude: '37.6' + i, longitude: '126.7' + i, crtrYmd: '2026-12-01', opbizLreaClscSe: i % 3 ? '공인중개사' : '법인' });
const pdResp = (p) => (p === 2 ? (x => x.response) : (x => x))({ response: { header: { resultCode: '00' }, body: { totalCount: 7, items: p === 1 ? [0, 1, 2, 3, 4].map(fake) : p === 2 ? [fake(5), fake(6), fake(1)] : [] } } });   // 2쪽은 {header,body} 모양(실제 응답)
const resp = (o, code) => ({ getResponseCode: () => code || 200, getContentText: () => JSON.stringify(o) });
const ctx = {
  console,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true, hasLock: () => false }) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  Utilities: {
    computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s)).digest()).map(x => x > 127 ? x - 256 : x),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, formatDate: d => d.toISOString().slice(0, 10), getUuid: () => crypto.randomUUID()
  },
  UrlFetchApp: {
    fetchAll: reqs => reqs.map(r => {
      fetched.push(r.url);
      if (/api\.vworld/.test(r.url)) return resp({ EDOffices: { totalCount: 3, field: [{ jurirno: '41570-2020-00000', sttusSeCodeNm: '영업중', ldCode: '4157010100', bsnmCmpnm: 'X', brkrNm: 'Y' }, { jurirno: '41570-2020-00001', sttusSeCodeNm: '휴업', ldCode: '4157025000' }, { jurirno: 'Z', sttusSeCodeNm: '영업중', ldCode: '4157025000' }] } });
      return resp(pdResp(Number(/pageNo=(\d+)/.exec(r.url)[1])));
    }),
    fetch: () => resp({})
  }
};
vm.createContext(ctx);
let src = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
vm.runInContext(src + '\n;globalThis.__t={brkHash,brkDispatch,brkAddrKey,brkCensus,brkCensusVw,BRK_ACTIONS,doPost,SERVER_VERSION};', ctx, { filename: 'agent-backend.gs' });
const T = ctx.__t;

check('버전 v176 이상', Number(T.SERVER_VERSION.slice(1)) >= 176, T.SERVER_VERSION);
check('토큰 없으면 거절', T.brkDispatch({ action: 'brkCensus' }).err === 'auth');
check('짧은 토큰 거절', T.brkDispatch({ action: 'brkCensus', tok: 'T' }).err === 'auth');
check('doPost 에 연결', /BRK_ACTIONS\[b\.action\]\) return out\(brkDispatch\(b\)\)/.test(src));
check('주소 앞부분: 읍', T.brkAddrKey('경기도 김포시 고촌읍 신곡리 123', '경기도 김포시 고촌읍 장차로 5') === '경기도|김포시|고촌읍~경기도|김포시|고촌읍');
check('주소 앞부분: 동·괄호', T.brkAddrKey('', '경기도 김포시 풍무로 12, 101호 (풍무동, 가나아파트)') === '~경기도|김포시|풍무동');
check('주소 앞부분: 일반구', T.brkAddrKey('경기도 수원시 영통구 매탄동 1', '') === '경기도|수원시 영통구|매탄동~');
check('주소 앞부분: 세종(시군구 없음)', T.brkAddrKey('세종특별자치시 나성동 1', '') === '세종특별자치시||나성동~');
check('주소 앞부분: ~가', T.brkAddrKey('서울특별시 중구 을지로1가 1', '') === '서울특별시|중구|을지로1가~');
check('주소 앞부분: 도로명이 지번 칸에 있으면 ?', T.brkAddrKey('경기도 김포시 김포한강4로 123', '').startsWith('경기도|김포시|?'));
const r = T.brkDispatch({ action: 'brkCensus', tok: props.PUSH_TOKEN, p0: 1, n: 3 });
check('집계 성공', r.ok && r.total === 7 && r.got === 8, r);
const js = JSON.stringify(r);
check('이름·대표자·전화·번지·원래 등록번호 없음', !/가짜공인중개사|홍길동|031-000|신곡리|41570-2020|김포한강4로 \d/.test(js), js.slice(0, 300));
check('키 이름(칸 이름)은 돌려줌', r.fields.indexOf('lctnLotnoAddr') >= 0);
check('주소 묶음 수', r.keys['경기도|김포시|고촌읍~경기도|김포시|풍무동'].n === 4 && r.keys['경기도|김포시|풍무동~경기도|김포시|풍무동'].n === 4, Object.keys(r.keys));
check('등록번호 지문 10자리 16진수', Object.values(r.keys).every(o => o.h.every(h => /^[0-9a-f]{10}$/.test(h))));
const allH = [].concat(...Object.values(r.keys).map(o => o.h));
check('같은 등록번호는 같은 지문(전국 중복 제거용)', allH.length === 8 && new Set(allH).size === 7);
check('좌표 합계', r.keys['경기도|김포시|고촌읍~경기도|김포시|풍무동'].c === 4);
check('기준일 분포', r.days['2026-12-01'] === 8);
check('구분값 분포(종별)', r.cat.opbizLreaClscSe && r.cat.opbizLreaClscSe['법인'] >= 1 && !r.cat.rprsvNm && !r.cat.medOfficeNm, r.cat);
check('키는 주소에 안 실림(인코딩된 키만 요청)', fetched.every(u => u.indexOf('serviceKey=abc%2Bkey') > 0));
check('쪽 수 상한 6', T.brkCensus({ p0: 1, n: 50 }).n === 6);
const v = T.brkDispatch({ action: 'brkCensusVw', tok: props.PUSH_TOKEN, q: [{ ld: '41570', p: 1 }, { ld: 'bad' }] });
check('브이월드 상태별', v.ok && v.res.length === 1 && v.res[0].st['영업중'].n === 2 && v.res[0].st['휴업'].n === 1, v);
check('브이월드 이름 안 나감', !/"X"|"Y"|41570-2020/.test(JSON.stringify(v)));
const NC = require('./agent-census.js');
const pairs = [['경기도 김포시 고촌읍 신곡리 123', '경기도 김포시 고촌읍 장차로 5'], ['', '경기도 김포시 풍무로 12, 101호 (풍무동, 가나아파트)'], ['서울특별시 중구 을지로1가 1', ''], ['경기도 김포시 김포한강4로 123', ''], ['세종특별자치시 나성동 1', ''], ['경기도 수원시 영통구 매탄동 1', '']];
check('GitHub 직접 집계(direct)와 서버 집계의 주소 앞부분 같음', pairs.every(p => NC.brkAddrKey(p[0], p[1]) === T.brkAddrKey(p[0], p[1])));
check('GitHub 직접 집계와 서버의 등록번호 지문 같음', ['41570-2020-00001', '11680 2019 123'].every(x => NC.brkHash(x) === T.brkHash(x)));
props.DATA_GO_KR_KEY = '';
check('키 없으면 no_key', T.brkDispatch({ action: 'brkCensus', tok: props.PUSH_TOKEN }).err === 'no_key');
console.log(`agent-census(v176 전국 중개사무소 수 집계): ${pass} 통과 · ${fail} 실패`);
process.exitCode = fail ? 1 : 0;
