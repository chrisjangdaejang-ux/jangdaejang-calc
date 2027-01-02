/* 내 집 시세 결과 화면 '가격 추이' 기간 단추(.seg2: 6개월·1년·3년·5년·전체) — 1/2 화면 실사용 시험(큰 글씨 결과 검사)에서 찾음:
   360px 글자 130·160% 에서 '6개월'이 '6개/월', '3년'이 '3/년'처럼 단추 안에서 두 줄로 쪼개짐(단추 줄이 화면보다 넓어 단추가 눌려 좁아짐).
   → 단추 글자는 한 줄(nowrap), 한 줄에 다 안 들어가면 단추가 다음 줄로(flex-wrap) · 줄 전체는 칸 폭을 넘지 않음(max-width).
   보는 것: 실제 mine/index.html 의 <style> 과 같이 읽는 aplus·layout·result.css 로 같은 틀(.panel>.chead>h3 + .seg2>button)을 그려
            320·360·390·412·1280px × 글자 100·130·160·200% × 단추 2벌(5개·3개) 에서
            ① 단추 글자가 한 줄 ② 단추·글자가 화면·칸 밖으로 안 나감 ③ 가로로 밀리지 않음 ④ 보통 글자(100%)·360px 이상·단추 3개는 한 줄(예전 모습).
   mine/index.html 이 같은 틀로 그리는지도 확인(틀이 바뀌면 이 시험도 같이 고치도록).  실행: node tools/mine-seg-bigfont-0102-test.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'mine', 'index.html'), 'utf8');
assert(/<div class="chead"><h3>가격 추이[^<]*<\/h3><div class="seg2" role="group"/.test(html) && /P\.spanBtns\(HT, S\.hspan, 'seg2'\)/.test(html), 'mine/index.html 이 .chead>h3 + .seg2 틀로 기간 단추를 그려야 함 — 틀이 바뀌었으면 이 시험도 고치세요');
const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const rule = /\.seg2 button\{([^}]*)\}/.exec(styles), box = /\.seg2\{([^}]*)\}/.exec(styles);
assert(rule && /white-space:\s*nowrap/.test(rule[1]), '.seg2 button 은 한 줄(nowrap) — 기간 글자가 두 줄로 쪼개지면 안 됨');
assert(box && /flex-wrap:\s*wrap/.test(box[1]), '.seg2 는 모자라면 다음 줄로(flex-wrap: wrap) — nowrap 만 하면 화면 밖으로 밀림');
const links = [...html.matchAll(/<link rel="stylesheet" href="\.\.\/assets\/([\w.-]+\.css)/g)].map(m => fs.readFileSync(path.join(ROOT, 'assets', m[1]), 'utf8')).join('\n');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('mine-seg-bigfont-0102: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
const BTN = labels => '<div class="seg2" role="group" aria-label="기간">' + labels.map((l, i) => `<button type="button" class="${i === labels.length - 1 ? 'on' : ''}">${l}</button>`).join('') + '</div>';
const SETS = [['6개월', '1년', '3년', '5년', '전체'], ['6개월', '1년', '3년']];
const TITLE = ['가격 추이 (매매·전세) · 84㎡대 기준', '가격 추이 (3.3㎡당 가격)'];
(async () => {
  const b = await pw.chromium.launch(); let bad = 0, n = 0;
  for (const W of [320, 360, 390, 412, 1280]) for (const S of [1, 1.3, 1.6, 2]) for (let k = 0; k < SETS.length; k++) {
    const p = await b.newPage({ viewport: { width: W, height: 800 } });
    await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>' + links + '\n' + styles + '</style><body><main class="wrap"><section id="res"><div class="panel"><div class="chead"><h3>' + TITLE[k] + '</h3>' + BTN(SETS[k]) + '</div><div class="chart" id="cPrice" style="height:120px"></div></div></section></main></body>');
    const r = await p.evaluate(S => {
      const L = [...document.querySelectorAll('body, body *')].map(e => [e, parseFloat(getComputedStyle(e).fontSize) || 0]);   // 원래 크기를 먼저 모두 재고 곱함(물려받는 글자가 두 번 커지지 않게)
      L.forEach(([e, f]) => { if (f) e.style.setProperty('font-size', (f * S) + 'px', 'important'); });
      const out = [], W = innerWidth, panel = document.querySelector('.panel').getBoundingClientRect();
      for (const bt of document.querySelectorAll('.seg2 button')) {
        const rg = document.createRange(); rg.selectNodeContents(bt);
        const tops = new Set([...rg.getClientRects()].map(q => Math.round(q.top)));
        if (tops.size > 1) out.push('단추 글자 두 줄 "' + bt.textContent + '"');
        const br = bt.getBoundingClientRect();
        if (br.right > W + 1 || br.left < -1) out.push('단추 화면 밖 "' + bt.textContent + '" ' + Math.round(br.right) + '/' + W);
        if (br.right > panel.right + 1) out.push('단추 칸 밖 "' + bt.textContent + '" ' + Math.round(br.right) + '/' + Math.round(panel.right));
        for (const q of rg.getClientRects()) if (q.right > br.right + 1) out.push('글자가 단추 밖 "' + bt.textContent + '"');
      }
      const rows = new Set([...document.querySelectorAll('.seg2 button')].map(e => Math.round(e.getBoundingClientRect().top))).size;
      return { out, rows, docW: document.documentElement.scrollWidth };
    }, S);
    n++;
    if (S === 1 && W >= 360 && k === 1 && r.rows !== 1) r.out.push('보통 글자인데 단추 3개가 한 줄이 아님(' + r.rows + '줄)');
    if (r.docW > W + 1) r.out.push('가로로 밀림 ' + r.docW + '/' + W);
    if (r.out.length) { bad++; console.log('✗', W + 'px', Math.round(S * 100) + '%', '단추 ' + SETS[k].length + '개', r.out.join(' / ')); }
    await p.close();
  }
  await b.close();
  if (bad) { console.log('mine-seg-bigfont-0102: ' + n + '가지 중 실패 ' + bad); process.exit(1); }
  console.log('mine-seg-bigfont-0102: 320·360·390·412·1280px × 글자 100·130·160·200% × 단추 2벌 = ' + n + '가지 — 단추 글자 한 줄·화면 안 모두 통과');
})().catch(e => { console.error(e); process.exit(1); });
