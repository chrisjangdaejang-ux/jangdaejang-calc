/* 시험이 바깥 서버(운영 서버 workers.dev · 공개 사이트 등)를 부르지 못하게 — 쓰는 법: node -r ./tools/no-outside.js tools/○○-test.js
   2027-01-02: 시험이 운영 서버의 하루 요청 한도를 다 써서 다음 날 아침 비서톡이 위험했던 일의 재발 막기.
   ① 브라우저는 프록시 없이, 127.0.0.1 말고는 주소를 찾지 못하게 띄움(시험이 막기를 빠뜨렸거나 route.continue() 해도 나가지 못함) ② node 의 fetch·http(s) 도 막음
   ③ 그래도 바깥에서 답을 받아 온 요청이 1건이라도 있으면 시험을 실패(exit 1)로 끝냄. 시험이 route.fulfill 로 대신한 답은 바깥 호출이 아님
   OUTSIDE_LOG=1 이면 막은 주소를 셈 */
'use strict';
const Module = require('module'), http = require('http'), https = require('https'), local = h => /^(127\.0\.0\.1|localhost|\[?::1\]?)$/.test(String(h || '')), host = u => { try { return new URL(String(u)).hostname; } catch (e) { return ''; } };
const leak = [], stop = {}; const note = u => { const h = host(u) || String(u); stop[h] = (stop[h] || 0) + 1; }, err = u => Object.assign(new Error('시험에서 바깥 서버 호출 막음: ' + (host(u) || u)), { code: 'ENOTFOUND' });
const ARGS = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'];
function watch(ctx) { ctx.on('requestfailed', r => { if (/^https?:/.test(r.url()) && !local(host(r.url()))) note(r.url()); }); ctx.on('response', r => { const u = r.url(); if (!/^https?:/.test(u) || local(host(u))) return; r.serverAddr().then(a => { if (a && a.ipAddress && !local(a.ipAddress)) leak.push(u); }).catch(() => {}); }); return ctx; }
function wrap(pw) { ['chromium', 'webkit', 'firefox'].forEach(k => { const b = pw && pw[k]; if (!b || b.__in) return; b.__in = 1; for (const f of ['launch', 'launchPersistentContext']) { const f0 = b[f].bind(b); b[f] = async (...a) => { const i = f === 'launch' ? 0 : 1, o = Object.assign({}, a[i]); delete o.proxy; o.env = Object.fromEntries(Object.entries(Object.assign({}, process.env, o.env)).filter(([n]) => !/^(https?|all|ftp|no)_proxy$/i.test(n)));   /* 실행 파일이 환경값으로 프록시를 덧붙이는 곳이 있음 */ if (k === 'chromium') o.args = (o.args || []).filter(x => !/^--(proxy|host-resolver)/.test(x)).concat(ARGS); else throw new Error('no-outside: 크로미움만 막을 수 있음'); a[i] = o; const z = await f0(...a); if (f !== 'launch') return watch(z);
      const nc = z.newContext.bind(z); z.newContext = async co => { const c1 = Object.assign({}, co); delete c1.proxy; return watch(await nc(c1)); }; z.newPage = async po => (await z.newContext(po)).newPage(); return z; }; }
    if (b.connect) b.connect = b.connectOverCDP = async () => { throw new Error('no-outside: 밖에서 띄운 브라우저는 쓰지 않음'); }; }); return pw; }
const load = Module._load; Module._load = function (q, ...r) { const m = load.call(this, q, ...r); return /(^|[\\/])playwright(-core)?([\\/]index\.js)?$/.test(String(q)) ? wrap(m) : m; };
if (typeof fetch === 'function') { const f0 = fetch; globalThis.fetch = (u, o) => { const s = u && u.url ? u.url : u; if (/^https?:/.test(String(s)) && !local(host(s))) { note(s); return Promise.reject(err(s)); } return f0(u, o); }; }
[http, https].forEach(M => ['request', 'get'].forEach(k => { const f0 = M[k]; M[k] = function (u, ...r) { const h = typeof u === 'string' || u instanceof URL ? host(u) : String((u && (u.hostname || u.host)) || 'localhost').replace(/:\d+$/, ''); if (!local(h)) { note('http://' + h); throw err('http://' + h); } return f0.call(M, u, ...r); }; }));
process.on('exit', () => { if (process.env.OUTSIDE_LOG) console.log('막은 바깥 호출:', JSON.stringify(stop)); if (leak.length) { console.log(`::error::바깥 서버로 나간 호출 ${leak.length}건 — 시험 실패`, [...new Set(leak.map(host))].join(' ')); process.exitCode = 1; } });
module.exports = { leak, stop };
