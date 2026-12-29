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
const collect = async () => {
  const frame = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  /* 스크롤 위치에 따라 비켜 숨는 떠 있는 단추(각각 전용 시험)는 재는 동안 빼 둠 — 글꼴이 다른 CI 에서 아래쪽 링크 한가운데에 겹쳐 '사라짐'으로 세던 원인 */
  const fx = document.createElement('style'); fx.textContent = '#jrp-tab,#toEnd{display:none!important}'; document.head.appendChild(fx);
  /* 이름: id → data-pan → 글자(+링크 목적지). 같은 이름이 여럿이면 #2, #3 으로 개수까지 셈. 못 누르는(disabled) 것은 '(꺼짐)' */
  const out = {}, seen = {}, dest = e => { if (e.tagName !== 'A') return ''; try { return ' → ' + new URL(e.href).pathname.replace(/\d+/g, '0'); } catch (x) { return ''; } };
  const name = e => { const k = e.id ? '#' + e.id : e.getAttribute('data-pan') ? 'pan:' + e.getAttribute('data-pan') : e.tagName.toLowerCase() + ':' + String(e.getAttribute('aria-label') || e.textContent || e.placeholder || '').replace(/\s+/g, ' ').replace(/\d+/g, '0').trim().slice(0, 28) + dest(e); return k; };
  const add = e => { const k = name(e); seen[k] = (seen[k] || 0) + 1; out[k + (seen[k] > 1 ? ' #' + seen[k] : '') + (e.disabled || e.getAttribute('aria-disabled') === 'true' ? '(꺼짐)' : '')] = 1; };
  const SEL = 'button,a[href],input,select,textarea,summary,[role=button]';
  const look = async e => {
    if (e.closest('#chat .gch-log') || e.type === 'hidden') return;   // 대화 내용(아침 원고·소식 단추)은 날마다 바뀜 — 고정된 단추·메뉴만
    const st = getComputedStyle(e), r0 = e.getBoundingClientRect();
    /* checkVisibility: 접힌 칸(details) 안은 크기 값이 남아 있어도 안 보이는 것 — 크기만 보면 위치에 따라 셌다 안 셌다 했음(홈 '프리미엄 리포트', ChatGPT #961) */
    if (!e.checkVisibility() || r0.width < 8 || r0.height < 8 || st.visibility !== 'visible' || +st.opacity < .1) return;
    for (let k = 0; k < 6; k++) {   // 화면 이동·늦게 그려지는 칸이면 한 장면씩 기다려 다시 봄. 계속 가려져 있으면 못 누르는 단추
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); if (k) await frame();
      const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (t && (t === e || e.contains(t) || t.contains(e) || (e.labels && [...e.labels].some(l => l.contains(t))))) { add(e); return; }
    }
  };
  const folds = [...document.querySelectorAll('details:not([open])')].filter(d => d.checkVisibility() && !d.closest('#chat .gch-log'));
  for (const e of document.querySelectorAll(SEL)) await look(e);
  for (const d of folds) { d.open = true; await frame(); for (const e of d.querySelectorAll(SEL)) if (e.tagName !== 'SUMMARY' || e.parentElement !== d) await look(e); d.open = false; }   // 접힌 칸은 하나씩 펼쳐 안쪽까지
  fx.remove(); return Object.keys(out).filter(k => !/:$/.test(k)).sort();
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port + '/', b = await PW.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), got = {};
  const one = async (pg, w, mut) => {
    if (!fs.existsSync(path.join(ROOT, pg, 'index.html'))) return;
    const c = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', isMobile: w < 1000, hasTouch: w < 1000 }), p = await c.newPage();
    await c.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
    await c.route(/jangdaejang-data\/data\/brief\/(index|qa|market)\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(BRIEF[/brief\/(\w+)\.json/.exec(r.request().url())[1]]) })); await c.route(/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(OM) })); await p.clock.install({ time: new Date(DAY + 'T10:00:00+09:00') });   // 날짜·그날 원고와 무관하게
    try {
      await p.goto(U + pg, { waitUntil: 'load', timeout: 30000 }); await p.waitForTimeout(pg === 'assistant/' ? 3500 : 1800); if (mut) { await p.evaluate(mut); return await p.evaluate(collect); } got[(pg || '홈') + ' ' + w] = await p.evaluate(collect);
      if (pg === 'assistant/') {   // 설정 안쪽까지: 보이는 단추를 사람처럼 눌러서
        if (w < 1000) { await p.click('#setJump', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(700); }
        got['내 비서 설정 ' + w] = await p.evaluate(collect);
        for (const k of ['push', 'setup', 'plans']) { await p.click('[data-pan=' + k + ']', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400); got['내 비서 설정 ' + k + ' ' + w] = await p.evaluate(collect); }
      }
    } finally { await c.close(); }
  };
  const jobs = []; WIDTHS.forEach(w => PAGES.forEach(p => jobs.push([p, w]))); const run = async () => { while (jobs.length) { const [p, w] = jobs.shift(); try { await one(p, w); } catch (e) { got['!' + p + w] = String(e.message).slice(0, 120); } } };
  await Promise.all([run(), run(), run(), run()]); 
  if (UP) { await b.close(); srv.close(); fs.writeFileSync(BASE, JSON.stringify(got, Object.keys(got).sort(), 1) + '\n'); console.log('저장본을 새로 만들었어요: 화면 ' + Object.keys(got).length + '개 · 단추 ' + Object.values(got).flat().length + '개'); process.exit(0); }
  const lost = (o, g) => { const now = new Set(g || []); return o.filter(x => !now.has(x) && !(/\(꺼짐\)$/.test(x) && now.has(x.replace(/\(꺼짐\)$/, '')))); };   // 꺼져 있던 단추가 켜진 것은 사라짐이 아님
  const old = JSON.parse(fs.readFileSync(BASE, 'utf8')); let bad = 0, n = 0;
  Object.keys(old).forEach(k => { n += old[k].length; const gone = lost(old[k], Array.isArray(got[k]) ? got[k] : []); if (gone.length) { bad += gone.length; console.log('  실패: [' + k + '] 사라진 단추·메뉴 ' + gone.length + '개 → ' + gone.slice(0, 12).join(' · ')); } });
  /* 이 감시가 정말 잡는지: 휴대폰 내 비서에서 하나씩만 숨기거나 끄거나, 같은 글자의 링크 둘 중 하나만 숨겨 보고 — 못 잡으면 실패 */
  if (!bad && !process.env.VC_ROOT) {
    const M = [['[오늘 톡]만 숨김', () => { document.getElementById('todayTalk').style.display = 'none'; }], ['⚙ 설정만 숨김', () => { document.getElementById('setJump').style.setProperty('display', 'none', 'important'); }], ['검색만 숨김', () => { document.querySelector('header a[href*="solve"]').style.setProperty('display', 'none', 'important'); }],
      ['⚙ 설정을 못 누르게(disabled)', () => { document.getElementById('setJump').disabled = true; }], ['투명한 막이 덮음', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0 0 auto 0;height:60px;z-index:99999'; document.body.appendChild(d); }]];
    const DUP = () => { const m = {}; for (const x of document.querySelectorAll('a[href]')) { if (!x.checkVisibility() || x.getBoundingClientRect().width < 8) continue; const k = (x.getAttribute('aria-label') || x.textContent).replace(/\s+/g, ' ').trim() + x.pathname; if (m[k]) { x.style.setProperty('display', 'none', 'important'); return; } m[k] = 1; } };
    for (const w of WIDTHS.filter(x => x < 1000)) { const R = await Promise.all(M.concat([['같은 글자·같은 곳 링크 둘 중 하나만 숨김', DUP]]).map(async ([t, fn]) => [t, lost(old['assistant/ ' + w], await one('assistant/', w, fn))]));
      R.forEach(([t, g]) => { if (!g.length) { bad++; console.log('  실패: 감시가 잡지 못함 — ' + w + ' ' + t); } else if (process.env.VC_SHOW) console.log('  잡음 ' + w + ' ' + t + ' → ' + g.slice(0, 4).join(' · ')); }); }
  }
  await b.close(); srv.close();
  const err = Object.keys(got).filter(k => k[0] === '!'); if (err.length) { bad += err.length; console.log('  실패: 화면을 띄우지 못함 ' + err.map(k => k + ' ' + got[k]).join(' / ')); }
  if (bad) console.log('일부러 없앤 것이면 node tools/visible-controls-test.js --update 로 저장본을 바꾸고, PR 에 무엇을 왜 없앴는지 적어 주세요.');
  console.log(`visible-controls: 단추·메뉴 ${n - bad}/${n} 그대로 · 사라짐 ${bad}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
