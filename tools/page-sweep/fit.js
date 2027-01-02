/* 계산 결과 화면을 큰 글씨로 다시 보기 — 화면 실사용 시험 도구(page-sweep/*-sweep.js)가 결과를 읽은 뒤 부름.
   12/31: 첫 화면 잘림 검사(screen-fit-test.js)는 계산 전 화면만 봐서, 계산 뒤에 나오는 결과 카드·표·단추가
   삼성 휴대폰 큰 글씨(130%·160%)에서 잘리거나 화면 밖으로 나가는지는 아무도 안 봤음.
   켜기: FIT=1 (휴대폰 폭에서만, 도구·폭마다 처음 FIT_N 개 결과 — 기본 6) · 배율 FIT_SCALES(기본 1.3,1.6)
   측정은 screen-fit-core.js 의 MEASURE 그대로(① 화면 밖 ② 칸 안 글자 잘림 ③ 단추 글자 넘침 ⑥ 숫자 두 줄 ⑦ 짧은 단추 쪼개짐 ⑧ 너무 좁은 고르는 칸).
   검사가 돌지 못하면(글자 키우기·재기·되돌리기 오류, 배율이 안 먹음) 통과가 아니라 "⑩ 큰 글씨 검사 못 함" 실패.
   찾은 것은 rec.fails 에 '⑩ 큰 글씨 …' 로 넣고, 끝나면 글자 크기를 원래대로 되돌려요. */
const { MEASURE } = require('../screen-fit-core');
const ON = !!process.env.FIT;
const SCALES = (process.env.FIT_SCALES || '1.3,1.6').split(',').map(Number).filter(x => x > 0);
const LIMIT = +(process.env.FIT_N || 6);
const used = new Map(), tally = { recs: 0, plan: 0, okN: 0, badN: 0 };
/* 시험 끝에 분모 한 줄(ChatGPT QA #1007: 예정·실제 측정 수를 보여 검사가 실제로 돌았는지 알 수 있게) */
if (ON) process.on('exit', () => { if (tally.recs) console.log(`큰 글씨 결과 검사(FIT): 결과 ${tally.recs}개 × 배율 ${SCALES.length} = 예정 ${tally.plan} · 잰 것 ${tally.okN} · 검사 못 함 ${tally.badN}`); });
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const SCALE = sc => {
  const all = [...document.querySelectorAll('body, body *')];
  /* 먼저 모두의 원래 크기·인라인 값·우선순위를 기억한 뒤 바꿈(하나씩 재며 바꾸면 부모가 커진 뒤 자식을 재서 배율이 겹겹이 곱해짐) */
  all.forEach(e => { if (e.__fit0 === undefined) { e.__fit0 = parseFloat(getComputedStyle(e).fontSize) || 0; e.__fitInl = e.style.getPropertyValue('font-size'); e.__fitPri = e.style.getPropertyPriority('font-size'); } });
  /* 글자가 보이는 요소(자기 글 조각이 있음)만 확인 대상 */
  /* 글자가 보이는 요소(자기 글 조각이 있고, 그려져 있고, 움직이는 중이 아님)만 확인 — 알림 띠(.toast)처럼 글자 크기가 전환 애니메이션 중인 요소는
     바꾼 직후 값이 중간값이라 '안 커짐'으로 잘못 셈(12/31 갈아타기) · 안 그려진 요소(display none 안쪽)는 크기가 0 */
  const texty = e => { if (!e.__fit0 || !e.getClientRects().length) return false; if (e.getAnimations && e.getAnimations().length) return false; for (const c of e.childNodes) if (c.nodeType === 3 && c.textContent.trim()) return true; return false; };
  const off = (want) => { let n = 0, ex = ''; all.forEach(e => { if (!texty(e)) return; const now = parseFloat(getComputedStyle(e).fontSize) || 0, exp = e.__fit0 * want; if (Math.abs(now - exp) > Math.max(0.6, exp * 0.03)) { n++; if (!ex) ex = (e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : '')) + ' ' + now + '/' + Math.round(exp * 10) / 10 + 'px'; } }); return { n, ex }; };
  if (sc === 1) {
    all.forEach(e => { if (e.__fit0 === undefined) return; if (e.__fitInl) e.style.setProperty('font-size', e.__fitInl, e.__fitPri || ''); else e.style.removeProperty('font-size'); });
    window.dispatchEvent(new Event('resize'));
    return { n: all.length };   // 원래대로인지는 화면이 자리 잡은 뒤 DONE 이 확인
  }
  /* !important 로 — CSS 에 '!important' 로 고정된 글자(매물 확인 .basis 13px 등)도 커지게(ChatGPT 재QA #1007) */
  let n = 0; all.forEach(e => { if (e.__fit0) { e.style.setProperty('font-size', (e.__fit0 * sc) + 'px', 'important'); n++; } });
  window.dispatchEvent(new Event('resize'));
  const o = off(sc);   // 배율이 안 먹은 글자
  return { n, off: o.n, ex: o.ex, ratio: o.n ? 0 : sc };
};
/* 화면이 크기 바뀜(resize)에 맞춰 다시 그린 뒤(매물 확인 가격 분포 그림 mountDots 는 120ms 뒤 새로 그림 — ChatGPT 재QA #1007)
   새로 생긴 글자도 같은 배율로 키우고, 재기 직전에 모든 글자 배율을 다시 확인(resize 는 다시 보내지 않음 — 또 새로 그리지 않게) */
const APPLY = sc => {
  const all = [...document.querySelectorAll('body, body *')];
  /* 새 요소의 원래 크기는 확대를 잠깐 모두 걷어낸 상태에서 잼 — 키운 부모의 크기를 물려받은 새 글자(span 등)를 원래 크기로 착각해
     한 번 더 키우던 것(ChatGPT 재QA #1007: 16px → 27.04·40.96px). 글자 크기를 바꿔도 resize 는 안 생겨 다시 그리지 않음 */
  all.forEach(e => { if (e.__fit0 === undefined) return; if (e.__fitInl) e.style.setProperty('font-size', e.__fitInl, e.__fitPri || ''); else e.style.removeProperty('font-size'); });
  let fresh = 0;
  all.forEach(e => { if (e.__fit0 === undefined) { e.__fit0 = parseFloat(getComputedStyle(e).fontSize) || 0; e.__fitInl = e.style.getPropertyValue('font-size'); e.__fitPri = e.style.getPropertyPriority('font-size'); if (e.__fit0) fresh++; } });
  all.forEach(e => { if (e.__fit0) e.style.setProperty('font-size', (e.__fit0 * sc) + 'px', 'important'); });
  const texty = e => { if (!e.__fit0 || !e.getClientRects().length) return false; if (e.getAnimations && e.getAnimations().length) return false; for (const c of e.childNodes) if (c.nodeType === 3 && c.textContent.trim()) return true; return false; };
  let bad = 0, ex = '';
  all.forEach(e => { if (!texty(e)) return; const now = parseFloat(getComputedStyle(e).fontSize) || 0, exp = e.__fit0 * sc; if (Math.abs(now - exp) > Math.max(0.6, exp * 0.03)) { bad++; if (!ex) ex = e.tagName.toLowerCase() + ' ' + now + '/' + Math.round(exp * 10) / 10 + 'px'; } });
  return { n: all.length, fresh, off: bad, ex, ratio: bad ? 0 : sc };
};
/* 되돌린 뒤 확인 — 머리줄 맞춤(share-head.js jsh-f2: 글자가 크면 로고 글자를 0px 로 접음)처럼 화면 코드가 resize 뒤 다음 화면 갱신에 바로잡으므로
   되돌린 직후가 아니라 잠깐 기다린 뒤에 잼(12/31 412px 전월세: 되돌린 직후 a.brand 0px → 기다리면 17px) */
const DONE = () => {
  const all = [...document.querySelectorAll('body, body *')];
  let left = 0, ex = '';
  all.forEach(e => { if (!e.__fit0 || !e.getClientRects().length || (e.getAnimations && e.getAnimations().length)) return; let t = false; for (const c of e.childNodes) if (c.nodeType === 3 && c.textContent.trim()) { t = true; break; }
    if (!t) return; const now = parseFloat(getComputedStyle(e).fontSize) || 0; if (Math.abs(now - e.__fit0) > Math.max(0.6, e.__fit0 * 0.03)) { left++; if (!ex) ex = e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '') + ' ' + now + '/' + e.__fit0 + 'px'; } });
  all.forEach(e => { delete e.__fit0; delete e.__fitInl; delete e.__fitPri; });
  return { left, ex };
};
/* 결과 안 접힌 칸(계산 근거 등)도 펼쳐서 봄 → 끝나면 원래대로 */
const OPEN = () => { let n = 0; document.querySelectorAll('details:not([open])').forEach(d => { d.setAttribute('data-fit-open', ''); d.open = true; n++; }); return n; };
const CLOSE = () => { document.querySelectorAll('details[data-fit-open]').forEach(d => { d.open = false; d.removeAttribute('data-fit-open'); }); return true; };
const msg = e => String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 80);
/* 검사가 돌지 못한 것은 통과로 두지 않고 '⑩ 큰 글씨 검사 못 함'으로 실패에 넣음(ChatGPT QA #1007: 측정 오류가 빈 실패 목록 = 합격이 되던 것) */
async function bigFit(p, w, rec, tag) {
  if (!ON || !(w < 900)) return;
  const k = (tag || 'x') + '|' + w, n = used.get(k) || 0;
  if (n >= LIMIT) return; used.set(k, n + 1);
  rec.fit = rec.fit || []; tally.recs++; tally.plan += SCALES.length;
  const bad = (what, e, sc) => { const s = `⑩ 큰 글씨 검사 못 함(${what}${sc ? ' ' + Math.round(sc * 100) + '%' : ''}): ${msg(e)}`; if (!rec.fails.includes(s)) rec.fails.push(s); };
  if (!SCALES.length) { bad('배율 없음', 'FIT_SCALES=' + (process.env.FIT_SCALES || '')); return; }
  let W = 0; try { W = await p.evaluate(() => document.documentElement.clientWidth); } catch (e) { bad('화면 폭', e); return; }
  if (!(W > 0)) { bad('화면 폭', 'W=' + W); return; }
  try { await p.evaluate(OPEN); } catch (e) { bad('접힌 칸 펼치기', e); }
  for (const sc of SCALES) {
    let ap = null;
    try { ap = await p.evaluate(SCALE, sc); } catch (e) { bad('글자 키우기', e, sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    if (!ap || !(ap.n > 0) || ap.off !== 0 || !(Math.abs(ap.ratio - sc) <= 0.05)) { bad('글자 키우기 확인', '바뀐 요소 ' + (ap && ap.n) + ' · 배율이 안 먹은 글자 ' + (ap && ap.off) + (ap && ap.ex ? '(예: ' + ap.ex + ')' : ''), sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    await sleep(350);
    let ap2 = null;
    try { ap2 = await p.evaluate(APPLY, sc); } catch (e) { bad('다시 그린 글자 키우기', e, sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    if (!ap2 || ap2.off !== 0) { bad('다시 그린 뒤 배율 확인', '배율이 안 먹은 글자 ' + (ap2 && ap2.off) + (ap2 && ap2.ex ? '(예: ' + ap2.ex + ')' : ''), sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    let m = null;
    try { m = await p.evaluate(MEASURE, W); } catch (e) { bad('재기', e, sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    if (!m || !Array.isArray(m.fails)) { bad('재기', '결과 모양이 다름', sc); rec.fit.push({ sc, ok: false }); tally.badN++; continue; }
    rec.fit.push({ sc, ok: true, n: m.fails.length }); tally.okN++;
    for (const f of m.fails) {
      if (/④/.test(f.t)) { bad('재기', f.txt, sc); continue; }
      const s = `⑩ 큰 글씨 ${Math.round(sc * 100)}% ${f.t} ${f.el} "${f.txt}"` + (f.right != null ? ` 끝 ${f.right}${f.box != null ? '/칸 ' + f.box : '/화면 ' + (f.W || W)}px` : '');
      if (!rec.fails.includes(s)) rec.fails.push(s);
    }
  }
  /* 되돌리기 — 못 되돌리면 같은 페이지로 이어지는 다음 시험이 큰 글씨로 오염되므로 실패 */
  let back = false;
  try { const r = await p.evaluate(SCALE, 1); back = !!r; if (!r) bad('글자 되돌리기', '결과 없음'); } catch (e) { bad('글자 되돌리기', e); }
  if (back) { await sleep(400); try { const r = await p.evaluate(DONE); if (!r || r.left > 0) bad('글자 되돌리기', '원래 크기와 다른 글자 ' + (r && r.left) + (r && r.ex ? '(예: ' + r.ex + ')' : '')); } catch (e) { bad('글자 되돌리기 확인', e); } }
  try { await p.evaluate(CLOSE); } catch (e) { bad('접힌 칸 되돌리기', e); }
  await sleep(150);
}
module.exports = { bigFit, FIT_ON: ON, SCALES };
