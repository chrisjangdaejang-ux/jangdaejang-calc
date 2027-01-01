/* 실제 화면 시험(대표 12/12 13:28·13:30 '결과까지 확인돼야 검증 완료' · '수만 개를 결과 내용까지'): 세트 파일에 "ui": true 이면 run.js 가 이 파일로 넘김.
   대표 휴대폰과 같은 조건 — 412×900·미리 보기 기기 — 에서 실제 내 비서 대화창(assistant/)에 글을 쳐 넣고, 운영 서버(구글·새 AI 서버)·실제 OpenAI 로 받은 **화면에 보인 실제 문장**을 기록.
   턴마다: 화면 문장(카드 제목·줄 포함) · 실제 AI 요청(action=llm)이 나갔는지 · 규칙 폴백 문구 · 화면 넘침 · 사진(out/shots, Actions 산출물) ·
   채점 AI(OPENAI_API_KEY 있을 때 — workflow sim 값을 1 이상으로 주면 열림)가 답 내용으로 의도 적합·엉뚱한 되묻기·숫자·앞 대화·지어낸 정보 판정.
   결과: result.json(rows) · summary.md(질문 / 실제 답 첫 줄 / AI 여부 / 합격·불합격 / 이유 표) */
'use strict';
const fs = require('fs'), path = require('path');
const G = require('./grade.js');
const SIM = require('./sim.js');
const FIT = require('./fit.js');
const FALLBACK = /바로 계산하지 못해요|정확히 못 알아들었어요|AI 연결이 잠시 원활하지 않아|AI 답이 늦어|AI 답이 평소보다 늦어지고|AI 답을 만들지 못했어요|AI 사용 한도에 닿아/;   // 새 답(v2)의 실패 문구(assistant-v2.js failMsg) 포함
const SCEN = /어느 아파트인가요|단지 이름을 알려|이 가격, 신고가인가요/;
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

/** 답 전문을 자르지 않고 저장(1/1 — 2,500자에서 잘려 43개 답을 다시 볼 수 없었음). 모두 합쳐 max 자를 넘을 때만 전문을 answers.json 으로 옮기고, 결과 파일에는 앞 2,500자와 표시(textCut)를 남김 */
function splitAnswers(rows, out, meta, max) {
  if (rows.reduce((a, r) => a + r.text.length, 0) <= (max || 1.3e6)) return false;
  fs.writeFileSync(path.join(out, 'answers.json'), JSON.stringify(rows.map(r => ({ sid: r.sid, i: r.i, q: r.q, text: r.text })), null, 1)); meta.answers = 'answers.json';
  rows.forEach(r => { if (r.text.length > 2500) { r.text = r.text.slice(0, 2500); r.textCut = 1; } }); return true;
}

async function runUi(o, ctx0) {
  const { browser, port, out, meta, items, TOKEN, KEY, budget, TGT } = ctx0; let UASK = 0;
  const shots = path.join(out, 'shots'); fs.mkdirSync(shots, { recursive: true });
  const rows = []; let won = 0, judgeWon = 0, FIRST = '';
  const P = { name: '대표 휴대폰 순서', facts: '일반 사용자. 지역·건물·세금·대출을 섞어 묻는다.' };
  for (const it of items) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const dev = ('aiui' + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24);
    await ctx.addInitScript(([tok, dv, lu]) => { try { localStorage.setItem('jdj_assistant_preview', '1'); localStorage.setItem('jdj_llm_code', tok); localStorage.setItem('jdj_llm_dev', dv); localStorage.setItem('jdj_ai_runner', '1'); if (lu) localStorage.setItem('jdj_ai_tier', 'luna'); } catch (e) {} }, [TOKEN, dev, !o.mixed]);   // jdj_ai_runner: 화면이 마지막 AI 도구 결과를 window.JDJ_LAST_TRACE 에(채점 AI 근거 — 12/12 도구 결과 없이 채점해 '근거 없는 숫자'로 오판)
    await ctx.addInitScript(FIT.helper);
    const pg = await ctx.newPage(); const llm = []; const errs = [];
    pg.on('request', r => { try { if (r.method() === 'POST' && /script\.google|workers\.dev/.test(r.url()) && /"action":"llm"/.test(r.postData() || '')) llm.push(Date.now()); } catch (e) {} });
    pg.on('pageerror', e => errs.push(clip(e && e.message, 160)));
    await pg.goto(`http://127.0.0.1:${port}/assistant/`, { waitUntil: 'load', timeout: 60000 });
    await pg.waitForSelector('#chat textarea, #chat input[type="text"]', { timeout: 30000 });
    await pg.waitForTimeout(2500);
    /* 답 방식 확인(12/29): 고객 화면과 같은 답(v2)인지 묻기 전에 — 다르거나 모르면 AI 를 부르지 않고 실패 */
    if (await TGT.page(pg)) { await ctx.close(); break; }
    /* 첫 화면 사진(대표 12/13 08:41 '구독 없는 브라우저 탭에서 오늘 비서톡이 펼쳐 보이는지') — 첫 항목만: 오늘 원고(.gb.bot.om)를 기다려 그 위치로 옮겨 찍음. 표시 확인(ACK)은 jdj_ai_runner 라 남기지 않음 */
    if (it === items[0]) {
      const t0 = Date.now(), otd = { ms: null, body: '' };
      const onRes = async r => { try { if (r.request().method() === 'POST' && /"action":"ownerToday"/.test(r.request().postData() || '')) { otd.ms = Date.now() - t0; otd.body = String(await r.text()).slice(0, 200); } } catch (e) { otd.body = 'ERR ' + (e && e.message || '').slice(0, 80); } };
      pg.on('response', onRes);
      const om = await pg.waitForSelector('#chat .gb.bot.om', { timeout: 45000 }).then(() => true).catch(() => false);
      pg.off('response', onRes);
      await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); if (e) e.scrollIntoView({ block: 'start' }); }).catch(() => null);
      await pg.waitForTimeout(500);
      try { await pg.screenshot({ path: path.join(shots, 'first-screen-om.png') }); } catch (e) {}
      const omTxt = await pg.evaluate(() => { const e = document.querySelector('#chat .gb.bot.om'); return e ? e.innerText.slice(0, 120) : ''; }).catch(() => '');
      FIRST = (om ? '첫 화면 오늘 원고 표시: ' + omTxt.replace(/\s+/g, ' ') : '첫 화면 오늘 원고 안 보임(45초)') + ` · 서버 ownerToday ${otd.ms == null ? '응답 없음' : otd.ms + 'ms ' + otd.body.replace(/[\r\n|]+/g, ' ')}`;
      fs.writeFileSync(path.join(out, 'first-screen.json'), JSON.stringify({ ok: om, text: omTxt, ownerToday: otd, shot: 'shots/first-screen-om.png' }));
    }
    const hist = [], pii = new Set();   // 이 대화의 번지 기억(run.js 와 같은 가림)
    for (let k = 0; k < (it.turns || []).length; k++) {
      const q = it.turns[k].t, n0 = await pg.evaluate(() => document.querySelectorAll('#chat .gb.me').length), l0 = llm.length, t0 = Date.now();
      await pg.evaluate(() => { window.JDJ_LAST_TRACE = null; }).catch(() => null);
      const inp = await pg.$('#chat textarea, #chat input[type="text"]'); await inp.fill(q);
      /* 접수 표시 시간(58 문서 목표 0.3초): Enter 부터 화면에 보낸 말 + 답 준비 표시(또는 답)가 그려질 때까지 — 화면 안에서 재요(시험 도구 지연 없이) */
      const ackP = pg.evaluate(([q0, n]) => new Promise(res => { const t0 = performance.now(), chk = () => { const me = Array.from(document.querySelectorAll('#chat .gb.me')).pop(), ok = me && me.innerText.indexOf(q0.slice(0, 8)) >= 0 && (document.querySelector('#chat .atyp') || window.__aiAns(n, q0).length); if (ok) return res(Math.round(performance.now() - t0)); if (performance.now() - t0 > 8000) return res(-1); requestAnimationFrame(chk); }; requestAnimationFrame(chk); }), [q, n0]).catch(() => -1);
      await inp.press('Enter');
      const ack = await ackP;
      let stable = 0, last = '';
      for (let i = 0; i < 180; i++) {   // 최대 약 68초
        await pg.waitForTimeout(375);
        const st = await pg.evaluate(([n, q0]) => { const b = window.__aiAns(n, q0); return { n: b.length, t: b.map(x => x.innerText).join('\n'), typing: !!document.querySelector('#chat .atyp, #chat .gb.typing, #chat .typing, #chat [data-typing]') || b.some(x => x.innerText.trim().length < 80 && /(확인하고 있어요|준비하고 있어요|계산하고 있어요|찾고 있어요|정리하고 있어요|찾는 중|계산 중|정리 중|기다려 주세요)/.test(x.innerText)) }; }, [n0, q]);
        if (st.n && !st.typing && st.t === last) { if (++stable >= 6) break; } else stable = 0;
        last = st.t;
      }
      const v = await pg.evaluate(([n, q0]) => {
        const b = window.__aiAns(n, q0), news = window.__aiNews(n, q0);
        /* [더 보기] 안 내용까지 채점(접힌 채로는 innerText 에 안 나와 '근거·설명 없음'으로 감점되던 것) — 단추 글자 '더 보기'는 답이 아님. 접힌 기간 줄(.tl-fold-ck)도 펼쳐서 잼 */
        b.forEach(x => { x.querySelectorAll('details').forEach(d => { d.open = true; }); x.querySelectorAll('.tl-fold-ck').forEach(c => { c.checked = true; }); });
        return { text: b.map(x => x.innerText).join('\n').split('\n').filter(l => !/^\s*(더 보기|접기)\s*$/.test(l)).join('\n').trim(), news, sw: document.documentElement.scrollWidth };
      }, [n0, q]);
      const fit = await pg.evaluate(FIT.measure, 412).catch(() => null);   // 고객이 밀어서도 볼 수 없는 내용(fit.js) — 밀어 보는 표 칸은 세지 않음
      const ms = Date.now() - t0, shot = `${it.id}-${k + 1}.png`;
      try { await pg.screenshot({ path: path.join(shots, shot) }); } catch (e) {}
      const ai = llm.length > l0, fb = FALLBACK.test(v.text), scen = SCEN.test(v.text);
      const card = /(아파트|곳)\s*\d*곳|\d+곳\n|전용 3\.3㎡당|최근 거래가\(총액\)/.test(v.text);   // 집예보 자료 카드(지역 순위 등)는 규칙이어도 답
      const fails = [].concat(!ai && !card ? ['실제 AI 요청 없음(규칙 답)'] : [], fb ? ['폴백·장애 문구'] : [], scen ? ['엉뚱한 단지 되묻기'] : [], FIT.verdict(fit) || v.sw > 412 ? [FIT.verdict(fit) || '화면 넘침'] : [], v.news && v.news.between ? ['고객 화면 순서: 소식이 질문과 답 사이에 낌'] : [], !v.text ? ['빈 답'] : []);
      if (stable < 6) fails.push('답변 표시 완료 미확인');
      (it.turns[k].checks || []).forEach(c => { try { const re = new RegExp(c.re); if (c.k === 'has' && !re.test(v.text)) fails.push(c.cause || '필수 내용 없음'); if (c.k === 'not' && re.test(v.text)) fails.push(c.cause || '금지 내용'); } catch (e) { fails.push('검사식 오류'); } });
      const tr = await pg.evaluate(() => window.JDJ_LAST_TRACE || null).catch(() => null), res0 = tr && Array.isArray(tr.res) ? tr.res : [], res = require('./run.js').resBrief(res0, pii), tools = tr && Array.isArray(tr.tools) ? tr.tools : [];
      UASK++; if (ai && TGT.turn(Object.assign({}, tr || {}, { live: !tr || !tr.fb && tr.live !== false }), { sid: it.id, i: k })) break;   // 화면이 낸 답이 고객과 다른 방식·모델이거나 알 수 없으면 채점·기록하지 않고 멈춤
      /* 질문을 보낸 것과 AI 가 답한 것은 다름(12/29 ChatGPT #945): 실제 답이 왔는지는 화면이 넘긴 응답 기록으로만. 장애·한도 문구는 의미 채점을 부르지 않고 실패로 */
      const got = ai && !!tr && !tr.fb && tr.live === true && !fb, cardOk = card && !ai && !fb && !(tr && tr.fb), lost = !got && !cardOk;   // lost: 보내기 전 장애(POST 0)·보낸 뒤 장애·빈 답 모두
      if (lost && (ai || fb || (tr && tr.fb) || !v.text)) fails.push('AI 답을 받지 못함(장애·한도)');
      let jd = null;
      if (KEY && v.text && !lost) { /* 답도 자료 카드도 아니면 돈 드는 채점을 부르지 않음 */ jd = await SIM.judgeTurn(KEY, P, hist, q, { text: v.text, res }, it.turns[k].expect || '', undefined, { pii }); judgeWon += jd.won || 0; }
      if (KEY && !lost) G.applyJudge(fails, jd);
      hist.push({ r: 'u', t: q }); hist.push({ r: 'b', t: clip(v.text, 900) });
      const first = clip(v.text.split('\n').find(x => x.trim()) || '', 140);
      rows.push(require('./run.js').maskRow(pii, { sid: it.id, act: it.turns[k].act, i: k, domain: it.domain || '화면', q, ok: !fails.length, fails, cats: fails.length ? ['ui'] : [], live: got, sent: ai, eng: tr && tr.eng || undefined, model: tr && tr.model || undefined, noAnswer: lost ? (ai ? '' : '보내기 전: ') + String(tr && (tr.why || tr.fb) || (fb ? '장애 문구' : !v.text ? '빈 답' : '응답 기록 없음')).slice(0, 40) : undefined, card: cardOk, kind: 'ui', text: v.text, len: v.text.length, news: v.news && (v.news.between || v.news.after) ? v.news : undefined, cut: fit && fit.cut && fit.cut.length ? fit.cut.slice(0, 8) : undefined, first, ms, ack, shot,
        judge: jd && jd.ok !== null ? { s: jd.score, i: jd.intent, c: jd.context, n: jd.natural, e: jd.expert, w: jd.wrong ? 1 : 0, m: jd.fakemem ? 1 : 0, d: jd.nodata ? 1 : 0, why: jd.why } : undefined, warns: [], tools,
        res: res0.map(x => ({ tool: x.tool, ok: !!(x.r && x.r.ok), why: (x.r && x.r.why) || '', head: clip(x.r && x.r.value && x.r.value.head, 120) })), fb: tr && tr.fb || '' }));
      console.log(`${it.id}#${k + 1} ${got ? 'AI' : ai ? 'AI 답 못 받음' : '규칙'} ${fails.length ? '불합격 ' + fails.join('·') : '발화 자동 검사 무오류'} | ${q} → ${first}`);
    }
    if (errs.length) meta.pageErrors = (meta.pageErrors || []).concat(errs).slice(0, 10);
    await ctx.close(); if (TGT.fatal) break;
  }
  const basis = TGT.basis({ mode: '휴대폰 화면', planned: items.reduce((a, it) => a + (it.turns || []).length, 0), sent: UASK, rows: rows.length }); console.log(TGT.say(basis)); TGT.exit();
  const n = rows.length, ok = rows.filter(r => r.ok).length, live = rows.filter(r => r.live).length;
  const pq = (a, p) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.round(p / 100 * (a.length - 1)))] : null; }, acks = rows.map(r => r.ack).filter(x => x >= 0);
  const sum = { n, ok, live, sent: rows.filter(r => r.sent).length, noAnswer: rows.filter(r => r.noAnswer).length, cards: rows.filter(r => r.card).length, aiOk: rows.filter(r => r.live && r.ok).length, rate: n ? Math.round(ok / n * 1000) / 10 : 0, liveRate: n ? Math.round(live / n * 1000) / 10 : 0, won: Math.round(judgeWon * 10) / 10, cats: {}, ui: 1, ackP50: pq(acks, 50), ackP95: pq(acks, 95), ackMiss: rows.filter(r => r.ack < 0).length };
  rows.forEach(r => r.fails.forEach(f => { sum.cats[f] = (sum.cats[f] || 0) + 1; }));
  const esc = s => String(s).replace(/\|/g, '/');
  meta.dialog = G.dialogEvidence(rows, items.map(it => ({ sid:it.id, n:(it.turns || []).length })));
  const md = [`# 실제 화면 시험 — ${meta.at}`, '', `- 실행: ${meta.run} · 코드 ${meta.ref} · 세트 ${meta.set} · 412×900 미리 보기 기기 · 운영 서버·실제 OpenAI`,
    G.dialogNote(meta.dialog),
    `- **턴 ${n} · 발화 자동 검사 무오류 ${ok}(${sum.rate}%) · 실제 AI 답 ${live}(${sum.liveRate}%) · AI 답 가운데 무오류 ${sum.aiOk}/${live} · 자료 카드 ${sum.cards}(AI 답 아님) · 답 못 받음 ${sum.noAnswer} · 질문 ${UASK}·보냄 ${sum.sent}** · 채점 AI 약 ${sum.won}원 · 화면 사진: Actions 산출물 shots/`, '',
    '## 불합격 유형', '', ...Object.entries(sum.cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`), '',
    '## 결과표', '', '| 질문 | 실제 답 첫 줄 | AI | 판정 | 이유 |', '|---|---|---|---|---|',
    ...rows.map(r => `| ${esc(r.q)} | ${esc(r.first)} | ${r.live ? 'AI' : r.sent ? 'AI 답 못 받음' : r.card ? '자료 카드' : '규칙'} | ${r.ok ? '발화 자동 검사 무오류' : '불합격'} | ${esc(r.fails.join(' · ') + (r.judge && r.judge.why ? ' — ' + r.judge.why : ''))} |`)].join('\n');
  splitAnswers(rows, out, meta);
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify({ meta, sum, rows }, null, 1));
  fs.writeFileSync(path.join(out, 'summary.md'), (basis.score ? '' : '> **고객 성적으로 쓰지 않는 실행** — ' + (TGT.fatal || basis.cohort) + '\n\n') + (FIRST ? '- ' + FIRST + '\n\n' : '') + md);
  if (process.env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md); } catch (e) {}
  console.log(`실제 화면 시험: 턴 ${n} · 발화 자동 검사 무오류 ${ok}(${sum.rate}%) · 실제 AI ${live}`);
}
module.exports = { runUi, FALLBACK, splitAnswers };
