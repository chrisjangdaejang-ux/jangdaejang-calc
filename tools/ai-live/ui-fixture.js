/* 내 비서 대화창 시험 재료 — 이 저장소 화면을 그대로 띄우고 서버 답·아침 원고·소식만 정해 둔 것으로(유료 AI 0회). tools/ai-ui-fit-test.js 등이 함께 씀 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), ROOT = path.join(__dirname, '..', '..');
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(ROOT, u); if (u.endsWith('/')) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const DAY = '2027-01-01', NOW = Date.parse('2027-01-01T09:00:00+09:00');   // 화면 시각을 고정(새벽에는 아침 원고를 안 보여 줘서 실제 시각에 따라 시험이 달라지던 것)
const OMT = '아침 원고 첫 줄이에요.\n\n**시험용 소식 제목**\n시험용 소식 본문이에요. 확인해 보세요. 이 글은 시험에서만 쓰는 원고예요.', OM = { v: 2, id: `owner-${DAY.replace(/-/g, '')}-v1`, date: DAY, from: DAY, to: DAY, send: true, text: OMT, sha256: crypto.createHash('sha256').update(OMT).digest('hex') };
const BR = f => fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'ui-late', f), 'utf8');
const LONG = Array.from({ length: 90 }, (_, i) => `${i + 1}번째 설명 문장이에요. 지역과 기간을 나누어 보시면 이해하기 쉬워요.`).join('\n\n');
const WIDE = '신사동은 두 곳이에요. 어느 곳인지 알려 주세요.\n\n| 기간(계약일) | 거래 수 | 거래가 중간값 | 평형(공급) 기준 3.3㎡당 중간값 | 전용 기준 3.3㎡당 중간값 |\n|---|---|---|---|---|\n| 최근 3개월 | 직거래 포함 가건 | 가나다라마바사 원 | 가나다라마바사 원 | 가나다라마바사 원 |\n| 최근 1년 | 직거래 포함 나건 | 가나다라마바사 원 | 가나다라마바사 원 | 가나다라마바사 원 |\n\n' + LONG + '\n\n답의 맨 끝 문장이에요.';
const prepOf = br => (o, omMs, css) => br.newContext(o).then(async ctx => {
    await ctx.addInitScript(t => { const D = Date, off = t - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, NOW);
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.route(/\/assistant\/owner-msg\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(OM) }));
    await ctx.route(/script\.google(usercontent)?\.com|workers\.dev/, async rt => { let b = {}; try { b = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} let o2 = { ok: true, v: 'v121' };
      if (b.action === 'llmStatus') o2 = { ok: true, live: true, pub: 1, left: 99, models: { luna: 'gpt-6-luna' }, tools: [] };
      if (b.action === 'ownerToday') { await new Promise(z => setTimeout(z, omMs)); o2 = { ok: true, fresh: true, day: DAY, mid: OM.id, msha: OM.sha256 }; }
      if (b.action === 'llm') { await new Promise(z => setTimeout(z, 2500)); o2 = { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0, step: 'final', text: WIDE }; }
      await rt.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o2) }).catch(() => {}); });
    /* 공개 자료: 지역 목록은 기존 시험 자료(owner-seq), 소식 카드는 2027-01-01 브리핑 */
    await ctx.route(/chrisjangdaejang-ux\.github\.io\/jangdaejang-data\//, r => { const rel = r.request().url().split('?')[0].split('/jangdaejang-data/data/')[1] || '', f = path.join(__dirname, '..', 'fixtures', 'owner-seq', rel), h = { 'access-control-allow-origin': '*' };
      if (/^brief\/(market|index)\.json$/.test(rel)) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: BR(rel.slice(6)) });
      if (rel && !rel.includes('/') && fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: fs.readFileSync(f) });
      return r.fulfill({ status: 404, headers: h, body: '' }); });
    if (css) await ctx.addInitScript(c => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = c; document.head.appendChild(s); }); }, css);
    return ctx;
  });
/** 대화창 말풍선 순서(바깥 말풍선만) — 화면 안에서 실행 */
const order = () => Array.from(document.querySelectorAll('#chat .gb')).filter(x => !x.parentElement.closest('.gb')).map(x => x.matches('.om') ? '원고' : x.matches('.mr') ? '소식' : x.matches('.nb') ? '소식카드' : x.matches('.me') ? '질문' : x.matches('.hy') ? '답' : '기타').join('>');
/** 질문을 먼저 보내고 아침 원고·소식이 뒤에 오는 상황 */
async function late(br, port, W, measure, helper) {
  const ctx = await prepOf(br)({ viewport: { width: W, height: 900 }, isMobile: W < 800, hasTouch: W < 800, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' }, 4500, '');
  await ctx.addInitScript(helper); await ctx.addInitScript(() => { try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_ai_runner', '1'); } catch (e) {} });
  const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load' }); await pg.waitForSelector('#gcIn'); await pg.waitForTimeout(1800);
  const om0 = await pg.evaluate(() => document.querySelectorAll('#chat .om').length); await pg.fill('#gcIn', '신사동 상가 시세 알려줘'); await pg.press('#gcIn', 'Enter');
  await pg.waitForSelector('#chat .gb.om', { timeout: 20000 }).catch(() => null); await pg.waitForSelector('#chat .gb.hy', { timeout: 20000 }).catch(() => null); await pg.waitForSelector('#chat .gb.mr', { state: 'attached', timeout: 15000 }).catch(() => null); await pg.waitForTimeout(1200);
  const v = await pg.evaluate(() => { const q = '신사동 상가 시세 알려줘'; return { news: window.__aiNews(0, q), t: window.__aiAns(0, q).map(x => x.innerText).join('\n') }; }), ord = await pg.evaluate(order), fit = await pg.evaluate(measure, W);
  const tb = await pg.evaluate(() => { const t = document.querySelector('#chat .hy-tw'); return t ? [t.clientWidth, t.scrollWidth] : null; }); await ctx.close(); return { om0, v, ord, fit, tb };
}
module.exports = { srv, prepOf, late, order };
