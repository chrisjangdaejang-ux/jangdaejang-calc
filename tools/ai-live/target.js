/* 유료 AI 시험이 '지금 고객이 쓰는 것'을 재는지 확인하는 한 곳(대표 12/29 '테스트를 엉뚱하게 하면 … 다시는 나와서는 안 돼' · ChatGPT #945).
   상담형·이어 하기·고정 질문·조합·회귀·휴대폰 화면 시험이 모두 이 모듈만 씀:
     before() 돈 쓰기 전 — 시험할 코드가 고객 사이트가 내려 주는 파일과 같은지. 다르거나 확인 못 하면 시작하지 않음
     page()   시험 화면마다 — 화면이 스스로 말하는 답 방식(AI 호출 없음)
     turn()   답마다 — 실제 답에 적혀 온 방식·모델. 다르거나 안 적혀 있으면 멈춤(끝까지 실패로 남음)
     basis()  끝에 — 무엇을 몇 번 쟀는지. 성적으로 쓸 수 있는 것은 valid 이고 cohort 가 '고객'일 때만
   아직 배포하지 않은 코드를 시험할 때는 only 에 cand 를 적음 → cohort '배포 전 후보'(고객 성적과 섞지 않음). v1·mixed 도 고객 성적이 아님 */
'use strict';
const fs = require('fs'), path = require('path');
const nv = s => String(s).replace(/\?v=[\w.-]+/g, '').replace(/\r/g, '');
const siteSha = d => { try { return require('child_process').execFileSync('git', ['-C', d, 'rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return ''; } };
/** 고객이 지금 쓰는 사이트 주소 — 시험할 코드의 assets/config.js SITE_URL(도메인을 바꾸는 날 tools/domain-switch.js 가 함께 바꿈). 주소를 여기 따로 적지 않음(12/29 — 아직 연결 안 된 zipyebo.com 으로 적어 두어 141개를 모두 못 받음) */
function siteUrl(site) { try { const u = (/^\s*SITE_URL: '(https:\/\/[^']+)'/m.exec(fs.readFileSync(path.join(site, 'assets/config.js'), 'utf8')) || [])[1] || ''; return u ? u.replace(/\/+$/, '') + '/' : ''; } catch (e) { return ''; } }
/** 내 비서 화면이 부르는 파일 전부(손으로 고른 목록이 아님) */
function filesOf(site) { const h = fs.readFileSync(path.join(site, 'assistant/index.html'), 'utf8'), L = ['assistant/index.html']; for (const m of h.matchAll(/<script[^>]+src="\.\.\/((?:assets\/)?[\w./-]+\.js)(?:\?[^"]*)?"/g)) if (L.indexOf(m[1]) < 0) L.push(m[1]); return L; }
/** 고객이 받는 정확한 모델 이름 — 시험할 코드의 assets/llm-gateway.js MODELS.luna 그대로(비슷한 이름은 통과시키지 않음) */
function modelOf(site) { try { const m = /MODELS = \{ luna: '([^']+)'/.exec(fs.readFileSync(path.join(site, 'assets/llm-gateway.js'), 'utf8')); return m ? m[1] : ''; } catch (e) { return ''; } }
/** 고객 화면의 기본 서버(assets/config.js) — 시험이 다른 서버를 지정했는지 견줌 */
function serverOf(site) { try { const c = fs.readFileSync(path.join(site, 'assets/config.js'), 'utf8'); return { ep: (/^\s*AI_ENDPOINT: '([^']*)'/m.exec(c) || [])[1] || 'gas', wk: ((/^\s*AI_WORKER_URL: '([^']*)'/m.exec(c) || [])[1] || '').replace(/\/$/, '') }; } catch (e) { return { ep: '', wk: '' }; } }
/** 고객 사이트가 내려 주는 파일과 대조(버전 꼬리표 ?v= 만 다른 것은 같음) · 못 받으면 '확인 못 함' — 같다고 하지 않음 */
async function customerSame(site, fetchF) {
  const F = fetchF || fetch, SITE = siteUrl(site), out = { url: SITE, files: 0, diff: [], miss: [], say: '', sig: '' }; let L = []; try { L = filesOf(site); } catch (e) { out.miss.push('assistant/index.html'); }
  if (!SITE) out.miss.push('assets/config.js SITE_URL');
  const q = SITE ? L.slice() : []; out.files = L.length;
  const one = async f => { for (let k = 0; k < 2; k++) { const c = new AbortController(), tm = setTimeout(() => c.abort(), 15000); try { const r = await F(SITE + f.replace(/index\.html$/, '') + '?t=' + Date.now(), { signal: c.signal }), t = r && r.ok ? await r.text() : ''; if (t) return nv(t) === nv(fs.readFileSync(path.join(site, f), 'utf8')) ? '' : 'diff'; } catch (e) { /* 한 번 더 */ } finally { clearTimeout(tm); } } return 'miss'; };
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { const f = q.shift(), z = await one(f); if (z) out[z].push(f); } }));
  out.say = !L.length || out.miss.length ? '같은지 확인 못 함' : out.diff.length ? '다름(' + out.diff.slice(0, 5).join(', ') + ')' : '같음'; try { const h = require('crypto').createHash('sha256'); L.slice().sort().forEach(f => h.update(f + '\0' + nv(fs.readFileSync(path.join(site, f), 'utf8')) + '\0')); out.sig = h.digest('hex').slice(0, 16); } catch (e) { /* 없으면 이어 하기 거절 */ } return out;
}
/** 시험 하나의 확인 기록. o: only 칸에서 읽은 값(v1·mixed·cand) */
function create(o, meta) {
  const want = o.v1 ? 'v1' : 'v2', luna = !o.mixed, S = { fatal: '', okModel: '', forced: '', bad: [], late: [], cust: null, code: '', n: 0, live: 0, eng: {}, model: {}, via: {} }, r2 = v => Math.round((+v || 0) * 100) / 100;
  const cohortNow = () => (o.v1 ? '옛 답 대조' : o.mixed ? '모델 섞음' : S.forced ? '서버 지정' : o.cand ? '배포 전 후보' : '고객'), up = (m, k) => { m[k] = (m[k] || 0) + 1; };
  const fail = why => { if (!S.fatal) S.fatal = why; meta.engineFatal = S.fatal; return S.fatal; };
  /** 이 답이 기대와 다르면 이유. 실제 AI 답이면 방식·모델이 모두 적혀 있어야 함 */
  const wrong = a => { if (a.eng ? a.eng !== want : a.live) return 'engine:' + (a.eng || 'unknown'); if (!a.live) return ''; const m = String(a.model || ''); return !m ? 'engine:model-unknown' : luna && m !== S.okModel ? 'engine:model-' + m : ''; };
  return { want, luna, S, wrong, get cohort() { return cohortNow(); }, get model() { return S.okModel; }, get sig() { return S.cust ? S.cust.sig : ''; }, get target() { return want + '|' + (luna ? S.okModel : 'mixed'); },
    /** 진단 한 번의 답도 같은 모델이어야 본시험을 시작함(진단이 실패한 것은 여기서 판단하지 않음) */
    probe(p) { if (!p || !p.ok || !luna) return ''; return String(p.model || '') === S.okModel ? '' : fail('engine:model-' + (p.model || 'unknown')); },
    get fatal() { return S.fatal; },
    async before(site, fetchF) { S.okModel = modelOf(site); const sv = serverOf(site), wk = String(o.wk || '').replace(/\/$/, ''); if ((/^(gas|worker)$/.test(o.ep || '') && o.ep !== sv.ep) || (wk && wk !== sv.wk)) S.forced = (o.ep || '') + (wk ? ' ' + wk : ''); S.code = siteSha(site); S.cust = await customerSame(site, fetchF); meta.customer = S.cust; if (luna && !S.okModel) return fail('engine:model-unknown'); if (cohortNow() === '고객' && S.cust.say !== '같음') { fail(S.cust.miss.length || !S.cust.files ? 'engine:customer-unknown' : 'engine:customer-diff'); return S.fatal; } return ''; },
    async page(pg) { const e = await pg.evaluate(() => window.JDJ_ASST_TEST && window.JDJ_ASST_TEST.eng ? window.JDJ_ASST_TEST.eng() : '').catch(() => ''); meta.engine = e || '확인 못 함'; return e === want ? '' : fail('engine:' + (e || 'unknown')); },
    turn(a, at) { S.n++; if (a.live) { S.live++; up(S.eng, a.eng || '모름'); up(S.model, a.model || '모름'); ((a.lat && a.lat.vias) || (a.lat && a.lat.via ? [a.lat.via] : [])).forEach(v => up(S.via, v)); } const w = wrong(a); if (!w) return ''; fail(w); S.bad.push(Object.assign({}, at, { eng: a.eng || '', model: a.model || '', won: r2(a.won) })); meta.engineBad = S.bad; return w; },
    halted(at, x, w) { if (!S.fatal) return false; const z = { user: r2(w.user), answer: r2(w.answer), judge: r2(w.judge) }; S.late.push({ sid: x.sid, i: x.i, at, cost: z, won: r2(z.user + z.answer + z.judge) }); meta.engineLate = S.late; return true; },
    basis(x) { const cohort = cohortNow(), same = !!S.cust && S.cust.say === '같음', b = Object.assign({ cohort, valid: false, code: S.code, customer: S.cust ? S.cust.say : '확인 안 함', site: S.cust ? S.cust.url : '', files: S.cust ? S.cust.files : 0, sig: S.cust ? S.cust.sig : '', target: want + '|' + (luna ? S.okModel : 'mixed'), forced: S.forced || undefined, engine: S.eng, model: S.model, server: S.via, asked: S.n, live: S.live }, x); b.valid = !S.fatal && S.live > 0 && Object.keys(S.eng).join() === want && !S.model['모름'] && (cohort !== '고객' || same); b.score = b.valid && cohort === '고객'; meta.basis = b; return b; },
    say(b) { return `잰 대상: ${b.mode} · ${b.cohort} · 코드 ${b.code ? b.code.slice(0, 8) : '확인 못 함'} · 고객 사이트(${b.site || '주소 모름'})와 ${b.customer}(파일 ${b.files}개) · 답 방식 ${JSON.stringify(b.engine)} · 모델 ${JSON.stringify(b.model)} · 서버 ${JSON.stringify(b.server)} · 계획 ${b.planned} · 물음 ${b.asked} · 결과 ${b.rows}${b.regress ? ` · 회귀 ${b.regress.cases}건(판정 ${b.regress.judged})` : ''}${b.score ? '' : ' · 고객 성적으로 쓰지 않음'}`; },
    exit() { if (!S.fatal) return; process.exitCode = 2; console.log(`::error title=고객이 쓰는 AI와 달라 시험을 멈춤::기대 ${want}${luna ? '·고객 모델' : ''} · 이유 ${S.fatal.slice(7)} · 잘못된 답 ${S.bad.length}턴 ${S.bad.reduce((a, z) => a + z.won, 0).toFixed(1)}원 · 이 실행은 성적으로 세지 않음`); } };
}
module.exports = { create, siteUrl, modelOf, serverOf, customerSame, filesOf, siteSha };
