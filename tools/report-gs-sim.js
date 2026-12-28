/* 고객 제보 서버(tools/agent-backend.gs 의 rpt… 부분)를 Node 에서 그대로 돌리는 가짜 환경 — 시트·Drive·캐시·속성만 흉내(아무것도 실제로 보내지 않음).
   쓰는 곳: tools/report-410-test.js(실제 화면 ↔ 실제 서버 코드), tools/report-intake-test.js
   o.failCreate(n) → true 면 n번째(1부터) Drive 파일 만들기에서 예외(저장 실패 흉내) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
function make(o) {
  o = o || {};
  const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8');
  const sec = gs.slice(gs.indexOf('const SH_RPT'), gs.length);
  function Sheet(head) { this.rows = [head.slice()]; }
  Sheet.prototype.getLastRow = function () { return this.rows.length; };
  Sheet.prototype.appendRow = function (r) { this.rows.push(r.slice()); };
  Sheet.prototype.deleteRows = function (a, n) { this.rows.splice(a - 1, n); };
  Sheet.prototype.getRange = function (r, c, nr, nc) { const S = this; nr = nr || 1; nc = nc || 1; return {
    getValues: () => S.rows.slice(r - 1, r - 1 + nr).map(x => { const y = x.slice(c - 1, c - 1 + nc); while (y.length < nc) y.push(''); return y; }),
    setValue: v => { S.rows[r - 1][c - 1] = v; },
    setValues: vs => vs.forEach((row, i) => row.forEach((v, j) => { S.rows[r - 1 + i][c - 1 + j] = v; })) }; };
  const props = { PUSH_TOKEN: 'T'.repeat(30) }, cache = {}, files = {}, sheets = {}, trashed = [];
  let made = 0;
  const folder = { getId: () => 'F1', createFile: blob => { made++; if (o.failCreate && o.failCreate(made)) throw new Error('drive'); const id = 'file' + made; files[id] = blob.bytes; return { getId: () => id }; } };
  const env = {
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map(b => b > 127 ? b - 256 : b),
      getUuid: () => crypto.randomUUID(), formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3).toISOString(); return f === 'yyyyMMdd' ? k.slice(0, 10).replace(/-/g, '') : f === 'yyyy-MM-dd' ? k.slice(0, 10) : k.slice(0, 16).replace(/[-T:]/g, ''); },
      base64Decode: b => Buffer.from(b, 'base64'), base64Encode: b => Buffer.from(b).toString('base64'), newBlob: (bytes, type, name) => ({ bytes, name }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    DriveApp: { getFolderById: id => { if (id !== 'F1') throw new Error('x'); return folder; }, createFolder: () => folder, getFileById: id => ({ getBlob: () => ({ getBytes: () => files[id] }), setTrashed: () => { trashed.push(id); delete files[id]; } }) },
    uSheet: (name, head) => sheets[name] || (sheets[name] = new Sheet(head)), book: () => ({ getSheetByName: n => sheets[n] || null }),
    withLock: fn => fn(), parseJ: (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } }, cellSafe: s => /^[=+\-@\t\r]/.test(s) ? "'" + s : s,
    pushTok: b => String(b.tok || '') === props.PUSH_TOKEN, SITE_NAME: '집예보', SH_PUSH: '알림신청', pushRows: sh => sh.rows.slice(1)
  };
  const G = new Function(...Object.keys(env), sec + '\nreturn { rptAdd, rptGet, rptList, rptSet, rptReplyTargets, rptReplyDone, rptDispatch, rptStat, rptMask, rptShotsOf, RPTH, RPT_CAPS, RPT_IMG_TOTAL };')(...Object.values(env));
  const rows = () => (sheets['고객제보'] ? sheets['고객제보'].rows.slice(1) : []);
  return { G, env, props, cache, files, sheets, trashed, rows, Sheet, folder };
}
module.exports = { make };
