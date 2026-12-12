/* 서버 v115 · 브이월드 접속 원인 가리기 시험 — node tools/vworld-diag-115-test.js
   ① landProbe fresh=1 은 1시간 캐시를 무시(10분에 한 번) ② 모두 실패면 diag: 구글 서버→브이월드만 안 되면 network
   ③ 브이월드 오류 JSON(INCORRECT_KEY)은 key ④ 실패 문구에 키·주소가 남지 않음. 실제 외부 서버에 접속하지 않음. */
'use strict';
const assert = require('assert');
const H = require('./gs-harness');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
let mode = 'down';
const E = H({ cache: true, fetch(url) {
  const send = (c, j) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(j) });
  if (/vworld\.kr/.test(url)) {
    if (mode === 'down') throw new Error('Address unavailable: ' + url);
    if (mode === 'key') return send(200, { response: { status: 'ERROR', error: { level: '1', code: 'INCORRECT_KEY', text: '인증키 정보가 올바르지 않습니다.' } } });
    return send(200, { x: { totalCount: '5', field: [{ stdrYear: '2026' }] } });
  }
  if (/apis\.data\.go\.kr/.test(url)) return send(200, {});
  return null;
} });
E.props.VWORLD_KEY = 'SECRETKEY-123';
const get = p => { const r = E.get(p); return JSON.parse(r.s || r.getContent()); };
mode = 'ok';
let a = get({ action: 'landProbe', pnu: '1114010300' });
ok(a.price.total === 5 && !a.diag, '정상: 건수만, 진단 없음');
mode = 'down';
ok(get({ action: 'landProbe', pnu: '1114010300' }).price.total === 5, 'fresh 없으면 1시간 캐시');
a = get({ action: 'landProbe', pnu: '1114010300', fresh: '1' });
ok(a.fresh && a.price.err === 'connect' && a.diag && a.diag.why === 'network', `fresh=1 → 새로 묻고 원인 network (${a.diag && a.diag.why})`);
ok(!/SECRETKEY|vworld\.kr\/ned|key=/.test(JSON.stringify(a)), '실패 문구에 키·주소 없음');
ok(a.diag.other.http === 200 && a.diag.key === true, '다른 국내 공공 서버는 됨·키는 있음');
mode = 'key';
ok(get({ action: 'landProbe', pnu: '1114010300', fresh: '1' }).diag.why === 'network', 'fresh 는 10분에 한 번(그사이엔 직전 결과)');
a = get({ action: 'landProbe', pnu: '1168010800' });
ok(/INCORRECT_KEY/.test(a.price.err) && a.diag.why === 'key', `키 오류 → key (${a.diag && a.diag.why})`);
ok(/fresh=1/.test(require('fs').readFileSync(__dirname + '/gas-deploy.js', 'utf8')), '배포 확인이 fresh=1 로 물음');
console.log(`vworld-diag-115: ${n}개 통과`);
