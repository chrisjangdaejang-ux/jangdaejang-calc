/* 계산 결과 화면을 큰 글씨로 다시 보기 — 화면 실사용 시험 도구(page-sweep/*-sweep.js)가 결과를 읽은 뒤 부름.
   12/31: 첫 화면 잘림 검사(screen-fit-test.js)는 계산 전 화면만 봐서, 계산 뒤에 나오는 결과 카드·표·단추가
   삼성 휴대폰 큰 글씨(130%·160%)에서 잘리거나 화면 밖으로 나가는지는 아무도 안 봤음.
   켜기: FIT=1 (휴대폰 폭에서만, 도구·폭마다 처음 FIT_N 개 결과 — 기본 6) · 배율 FIT_SCALES(기본 1.3,1.6)
   측정은 screen-fit-core.js 의 MEASURE 그대로(① 화면 밖 ② 칸 안 글자 잘림 ③ 단추 글자 넘침 ⑥ 숫자 두 줄 ⑦ 짧은 단추 쪼개짐 ⑧ 너무 좁은 고르는 칸).
   찾은 것은 rec.fails 에 '⑩ 큰 글씨 …' 로 넣고, 끝나면 글자 크기를 원래대로 되돌려요. */
const { MEASURE } = require('../screen-fit-core');
const ON = !!process.env.FIT;
const SCALES = (process.env.FIT_SCALES || '1.3,1.6').split(',').map(Number).filter(x => x > 0);
const LIMIT = +(process.env.FIT_N || 6);
const used = new Map();
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const SCALE = sc => {
  const all = document.querySelectorAll('body, body *');
  /* 먼저 모두의 원래 크기를 기억한 뒤 바꿈(하나씩 재며 바꾸면 부모가 커진 뒤 자식을 재서 배율이 겹겹이 곱해짐) */
  all.forEach(e => { if (e.__fit0 === undefined) { e.__fit0 = parseFloat(getComputedStyle(e).fontSize) || 0; e.__fitInl = e.style.getPropertyValue('font-size'); } });
  all.forEach(e => {
    if (sc === 1) { if (e.__fitInl) e.style.setProperty('font-size', e.__fitInl); else e.style.removeProperty('font-size'); delete e.__fit0; delete e.__fitInl; }
    else if (e.__fit0) e.style.setProperty('font-size', (e.__fit0 * sc) + 'px');
  });
  window.dispatchEvent(new Event('resize'));
};
async function bigFit(p, w, rec, tag) {
  if (!ON || !(w < 900)) return;
  const k = (tag || 'x') + '|' + w, n = used.get(k) || 0;
  if (n >= LIMIT) return; used.set(k, n + 1);
  const W = await p.evaluate(() => document.documentElement.clientWidth).catch(() => w);
  rec.fit = rec.fit || [];
  for (const sc of SCALES) {
    await p.evaluate(SCALE, sc).catch(() => {}); await sleep(250);
    const m = await p.evaluate(MEASURE, W).catch(e => ({ fails: [{ t: '④ 검사 오류', el: '', txt: String(e.message).slice(0, 60) }], warns: [] }));
    rec.fit.push({ sc, n: m.fails.length });
    for (const f of m.fails) {
      if (/④/.test(f.t)) continue;
      const s = `⑩ 큰 글씨 ${Math.round(sc * 100)}% ${f.t} ${f.el} "${f.txt}"` + (f.right != null ? ` 끝 ${f.right}${f.box != null ? '/칸 ' + f.box : '/화면 ' + (f.W || W)}px` : '');
      if (!rec.fails.includes(s)) rec.fails.push(s);
    }
  }
  await p.evaluate(SCALE, 1).catch(() => {}); await sleep(150);
}
module.exports = { bigFit, FIT_ON: ON };
