/* 있던 단추·메뉴가 사라지지 않았는지 — 실행: node tools/visible-controls-test.js  (일부러 없앨 때만: node tools/visible-controls-test.js --update)
   대표 12/29 11:39 '왜 제대로 된 걸 숨겨 버리지? 오류를 잡아도 끝이 없는 게 이런 실수 때문' — 12/28 공유 단추만 숨기려다 묶음째 숨겨 휴대폰에서 ⚙ 설정·오늘 톡·검색이 사라졌는데 시험은 모두 통과했음.
   주요 화면을 휴대폰(360·412)과 PC(1280)로 띄워, 눈에 보이고 가려지지 않아 실제로 눌리는 단추·링크·입력칸 목록을 저장본(tools/visible-controls.json)과 비교. 하나라도 없어지면 실패.
   바깥 자료는 막고 띄워 날마다 바뀌는 내용에 흔들리지 않게 함(고정된 단추·메뉴만 봄) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.VC_ROOT || path.join(__dirname, '..'), BASE = process.env.VC_BASE || path.join(__dirname, 'visible-controls.json'), UP = process.argv.includes('--update');
let PW; try { PW = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) { console.log('playwright 없음 — 건너뜀(화면 시험은 e2e 칸에서 실행)'); process.exit(0); }
const PAGES = ['', 'assistant/', 'map/', 'mine/', 'all/', 'value/', 'buy/', 'check/', 'tax/', 'jeonse/', 'chungyak/', 'login/'], WIDTHS = [360, 412, 1280];
const MT = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': (MT[f.split('.').pop()] || 'application/octet-stream') + ';charset=utf-8' }); fs.createReadStream(f).pipe(s); });
/** 화면에서: 보이고(크기·투명도) 스크롤해 가운데로 옮겼을 때 다른 것에 가려지지 않는 단추·링크·입력칸 */
/* '아침 비서톡을 받은 뒤' 상태를 시험용 원고로 늘 똑같이 만듦(실제 발송·서버 없음) — [오늘 톡]은 소식이 있을 때만 보이므로 */
const BRIEF = require('./fixtures-brief-20261229.json');   // 그날 공개 자료 그대로 저장해 둔 것(소식 카드 → [오늘 톡 n개])
const DAY = '2026-12-29', OT = '시험용 아침 소식이에요.\n\n단추가 그대로 있는지 확인하려고 만든 글이에요. 실제 소식이 아니며 고객에게 보내지 않아요. 화면 시험에만 쓰여요.';
const OM = { v: '2', id: 'owner-20261229-v1', date: DAY, from: DAY, to: DAY, send: true, text: OT, choices: [['시험 단추', '시험 질문']], src: 'test', sha256: require('crypto').createHash('sha256').update(OT).digest('hex') };
/* 공용 아침 원고도 시험용으로 고정 — 실제 원고 파일을 읽으면 날짜가 바뀌는 날마다 '오늘 톡'이 없어진 것으로 보여 정상 원고(12/30 #971)가 막혔음 */
const DT = '시험용 아침 소식\n단추가 그대로 있는지 확인해요.\n\n{name}, 좋은 아침이에요. 화면 시험에만 쓰는 글이며 고객에게 보내지 않아요.', DM = { id: 'daily-20261229-v1', day: DAY, text: DT, sha256: require('crypto').createHash('sha256').update(DT).digest('hex'), choices: [['시험 단추', '시험 질문']] };
const collect = async () => {
  const frame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  /* 스크롤 위치에 따라 비켜 숨는 떠 있는 단추(각각 전용 시험)는 재는 동안 빼 둠. 의견 안내 말풍선(jrp-hint)은 숨기지 않음 — 아래 settle 에서 사람처럼 닫음 */
  const fx = document.createElement('style'); fx.textContent = '#jrp-tab,#toEnd{display:none!important}'; document.head.appendChild(fx);
  /* 이름: id → data-pan → 글자(+링크 목적지). 같은 이름이 여럿이면 #2, #3 으로 개수까지 셈. 못 누르는(disabled) 것은 '(꺼짐)' */
  const out = {}, seen = {}, dest = e => { if (e.tagName !== 'A') return ''; try { return ' → ' + new URL(e.href).pathname.replace(/\d+/g, '0'); } catch (x) { return ''; } };
  const name = e => { const k = e.id ? '#' + e.id : e.getAttribute('data-pan') ? 'pan:' + e.getAttribute('data-pan') : e.tagName.toLowerCase() + ':' + String(e.getAttribute('aria-label') || e.textContent || e.placeholder || '').replace(/\s+/g, ' ').replace(/\d+/g, '0').trim().slice(0, 28) + dest(e); return k; };
  const add = e => { const k = name(e); seen[k] = (seen[k] || 0) + 1; out[k + (seen[k] > 1 ? ' #' + seen[k] : '') + (e.matches(':disabled') || e.getAttribute('aria-disabled') === 'true' ? '(꺼짐)' : '')] = 1; };
  const SEL = 'button,a[href],input,select,textarea,summary,[role=button]';
  let why = ''; const block = {}; const look = async e => {
    if (e.closest('#chat .gch-log') || e.type === 'hidden') return;   // 대화 내용(아침 원고·소식 단추)은 날마다 바뀜 — 고정된 단추·메뉴만
    const st = getComputedStyle(e), r0 = e.getBoundingClientRect();
    /* checkVisibility: 접힌 칸(details) 안은 크기 값이 남아 있어도 안 보이는 것 — 크기만 보면 위치에 따라 셌다 안 셌다 했음(홈 '프리미엄 리포트', ChatGPT #961) */
    if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }) || r0.width < 8 || r0.height < 8 || st.visibility !== 'visible' || +st.opacity < .1) return;
    why = ''; for (let k = 0; k < 6; k++) {   // 화면 이동·늦게 그려지는 칸이면 한 장면씩 기다려 다시 봄. 계속 가려져 있으면 못 누르는 단추
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); if (k) await frame();
      /* 두 줄로 꺾인 글자 링크는 전체 상자의 한가운데가 빈 곳일 수 있어 줄마다 한가운데를 재고, 모든 줄이 눌려야 인정 */
      const ok = t => t && (t === e || e.contains(t) || (e.labels && [...e.labels].some(l => l.contains(t))));
      const rs = [...e.getClientRects()].filter(r => r.width >= 8 && r.height >= 8), ts = rs.map(r => document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), t = ts.find(x => !ok(x));
      /* 단추 자신·그 안쪽·연결된 label 만 인정(뒤의 묶음이 잡히면 눌리지 않는 것 — pointer-events:none 등) */
      if (rs.length && ts.every(ok)) { add(e); return; }
      why = t ? t.tagName.toLowerCase() + (t.id ? '#' + t.id : t.className ? '.' + String(t.className).split(' ')[0] : '') : '화면 밖';
    }
    block[name(e)] = why;
  };
  const folds = [...document.querySelectorAll('details:not([open])')].filter(d => d.checkVisibility() && !d.closest('#chat .gch-log'));
  for (const e of document.querySelectorAll(SEL)) await look(e);
  for (const d of folds) { d.open = true; await frame(); for (const e of d.querySelectorAll(SEL)) if (e.tagName !== 'SUMMARY' || e.parentElement !== d) await look(e); d.open = false; }   // 접힌 칸은 하나씩 펼쳐 안쪽까지
  fx.remove(); window.__vcBlock = block; return Object.keys(out).filter(k => !/:$/.test(k)).sort();
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port + '/', b = await PW.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), got = {};
  const WHY = {}, keep = async (p, k) => { WHY[k] = await p.evaluate(() => window.__vcBlock || {}); };   // 못 누른 단추마다 무엇이 막았는지
  /* 처음 온 사람에게 2.5초 뒤 뜨는 의견 안내 말풍선: 뜰 때까지 기다렸다가, 지도에서는 없어야 하고(핀을 덮음) 다른 화면에서는 닫기(×)를 눌러 정말 닫히는지 본 뒤에 잼 */
  const settle = async (p, pg) => { await p.waitForTimeout(pg === 'assistant/' ? 3500 : 3200); const h = p.locator('#jrp-hint'); if (!await h.count()) return; if (pg === 'map/') throw new Error('지도에 의견 안내 말풍선이 떠서 핀을 덮음'); if (!await h.isVisible()) return; await h.locator('button').click({ timeout: 3000 }); if (await h.count()) throw new Error('의견 안내 말풍선이 × 로 닫히지 않음'); };
  const one = async (pg, w, mut) => {
    if (!fs.existsSync(path.join(ROOT, pg, 'index.html'))) return;
    const c = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', isMobile: w < 1000, hasTouch: w < 1000 }), p = await c.newPage();
    await c.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
    await c.route(/jangdaejang-data\/data\/brief\/(index|qa|market)\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(BRIEF[/brief\/(\w+)\.json/.exec(r.request().url())[1]]) })); await c.route(/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(OM) })); await c.route(/daily-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DM) })); await p.clock.install({ time: new Date(DAY + 'T10:00:00+09:00') });   // 날짜·그날 원고와 무관하게
    try {
      await p.goto(U + pg, { waitUntil: 'load', timeout: 30000 }); await settle(p, pg); if (mut) { await p.evaluate(mut[0], mut[1]); return await p.evaluate(collect); } got[(pg || '홈') + ' ' + w] = await p.evaluate(collect); await keep(p, (pg || '홈') + ' ' + w);
      if (pg === 'map/' && w < 1000 && await p.$('#mFil')) { await p.click('#mFil', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(500); got['지도 필터 펼침 ' + w] = await p.evaluate(collect); await keep(p, '지도 필터 펼침 ' + w); }   // 휴대폰 지도: 시세·전세가율·평형·필터는 [필터] 안(대표 12/30 '지도가 작네')
      if (pg === 'assistant/') {   // 설정 안쪽까지: 보이는 단추를 사람처럼 눌러서
        if (w < 1000) { await p.click('#setJump', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(700); }
        got['내 비서 설정 ' + w] = await p.evaluate(collect); await keep(p, '내 비서 설정 ' + w);
        for (const k of ['push', 'setup', 'plans']) { await p.click('[data-pan=' + k + ']', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400); got['내 비서 설정 ' + k + ' ' + w] = await p.evaluate(collect); await keep(p, '내 비서 설정 ' + k + ' ' + w); }
      }
    } finally { await c.close(); }
  };
  const jobs = []; WIDTHS.forEach(w => PAGES.forEach(p => jobs.push([p, w]))); const run = async () => { while (jobs.length) { const [p, w] = jobs.shift(); try { await one(p, w); } catch (e) { got['!' + p + w] = String(e.message).slice(0, 120); } } };
  await Promise.all([run(), run(), run(), run()]); 
  if (UP) { await b.close(); srv.close(); fs.writeFileSync(BASE, JSON.stringify(got, Object.keys(got).sort(), 1) + '\n'); console.log('저장본을 새로 만들었어요: 화면 ' + Object.keys(got).length + '개 · 단추 ' + Object.values(got).flat().length + '개'); process.exit(0); }
  const lost = (o, g) => { const now = new Set(g || []); return o.filter(x => !now.has(x) && !(/\(꺼짐\)$/.test(x) && now.has(x.replace(/\(꺼짐\)$/, '')))); };   // 꺼져 있던 단추가 켜진 것은 사라짐이 아님
  const old = JSON.parse(fs.readFileSync(BASE, 'utf8')); let bad = 0, n = 0, caught = 0;
  Object.keys(old).forEach(k => { n += old[k].length; const gone = lost(old[k], Array.isArray(got[k]) ? got[k] : []); if (gone.length) { bad += gone.length; console.log('  실패: [' + k + '] 사라진 단추·메뉴 ' + gone.length + '개 → ' + gone.map(x => x + ((WHY[k] || {})[x.replace(/( #\d+)?(\(꺼짐\))?$/, '')] != null ? ' [막은 것: ' + WHY[k][x.replace(/( #\d+)?(\(꺼짐\))?$/, '')] + ']' : ' [화면에 없음]')).join(' · ')); } });
  /* 이 감시가 정말 잡는지: 휴대폰 내 비서에서 하나씩만 숨기거나 끄거나, 같은 글자의 링크 둘 중 하나만 숨겨 보고 — 못 잡으면 실패 */
  if (!bad && !process.env.VC_ROOT) {
    /* [이름, 바꾸기, 사라져야 하는 키(이것만 — 다른 것이 함께 빠지거나 엉뚱한 것이 빠지면 실패)] */
    const T0 = '#todayTalk', S0 = '#setJump', Q0 = old['assistant/ 412'].find(x => /→ \/solve\/$/.test(x)), css = t => { const x = document.createElement('style'); x.textContent = t; document.head.appendChild(x); };
    const M = [['[오늘 톡]만 숨김', css, '#todayTalk{display:none!important}', [T0]], ['⚙ 설정만 숨김', css, '#setJump{display:none!important}', [S0]], ['검색만 숨김', css, 'header a[href*="solve"]{display:none!important}', [Q0]],
      ['⚙ 설정을 못 누르게(disabled)', () => { document.getElementById('setJump').disabled = true; }, null, [S0]],
      ['묶음의 disabled(fieldset)', () => { const e = document.getElementById('setJump'), f = document.createElement('fieldset'); f.style.cssText = 'display:contents'; f.disabled = true; e.replaceWith(f); f.appendChild(e); }, null, [S0]],
      ['눌러도 반응 없음(pointer-events:none)', css, '#setJump{pointer-events:none!important}', [S0]],
      ['묶음째 투명(12/28 과 같은 종류)', css, 'header.top{opacity:0!important}', [T0, S0, Q0], true],
      ['투명한 막이 덮음', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0 0 auto 0;height:60px;z-index:99999'; document.body.appendChild(d); }, null, [T0, S0, Q0], true],
      ['같은 글자·같은 곳 링크 둘 중 하나만 숨김', () => { const m = {}; for (const x of document.querySelectorAll('a[href]')) { if (!x.checkVisibility() || x.getBoundingClientRect().width < 8) continue; const k = (x.getAttribute('aria-label') || x.textContent).replace(/\s+/g, ' ').trim() + x.pathname; if (m[k]) { x.style.setProperty('display', 'none', 'important'); return; } m[k] = 1; } }, null, ['a:홈 → / #2']]];
    const q = []; for (const w of WIDTHS.filter(x => x < 1000)) for (const m of M) q.push([w, ...m]);
    const work = async () => { while (q.length) { const [w, t, fn, arg, want, more] = q.shift(), g = lost(old['assistant/ ' + w], await one('assistant/', w, [fn, arg]));
      const ok = want.every(x => x && g.includes(x)) && (more || g.length === want.length);
      if (!ok) { bad++; console.log('  실패: 감시가 정확히 잡지 못함 — ' + w + ' ' + t + ' · 기대 ' + want.join(' · ') + ' / 실제 ' + (g.join(' · ') || '없음')); } else { caught++; if (process.env.VC_SHOW) console.log('  잡음 ' + w + ' ' + t + ' → ' + g.join(' · ')); } } };
    await Promise.all([work(), work(), work(), work()]);
  }
  await b.close(); srv.close();
  const err = Object.keys(got).filter(k => k[0] === '!'); if (err.length) { bad += err.length; console.log('  실패: 화면을 띄우지 못함 ' + err.map(k => k + ' ' + got[k]).join(' / ')); }
  if (bad) console.log('일부러 없앤 것이면 node tools/visible-controls-test.js --update 로 저장본을 바꾸고, PR 에 무엇을 왜 없앴는지 적어 주세요.');
  console.log(`visible-controls: 단추·메뉴 ${n - bad}/${n} 그대로 · 문제 ${bad} · 일부러 넣은 고장 ${caught}건 잡음`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
