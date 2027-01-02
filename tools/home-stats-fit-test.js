/* 홈 '오늘 소식' 숫자 세 칸(.h2-st: 새 거래·신고가·큰 하락)과 신고가 한 줄(.h2-top) — 1/1 화면 잘림 검사(자료 넣고 FULL=1)에서 찾음:
   360px 글자 130·160% 에서 '21,327' 이 '21,3 / 27', '1,097' 이 '1,09 / 7' 로 두 줄로 쪼개짐(세 칸이 같은 폭 고정이라 칸이 숫자보다 좁음),
   신고가 줄 단지 이름은 한 줄에 2~3글자씩 7줄로 세로로 늘어짐.
   → 숫자는 한 줄(nowrap), 칸이 모자라면 칸이 다음 줄로(flex-wrap) · 이름 칸이 8글자 폭보다 좁아지면 값(10.7억 +33.7%)을 아래 줄로.
   보는 것: 320·360·390·412·768·1280px × 글자 100·130·160·200% × 숫자 5벌(6자리·450억 +135.7%·9,850만·긴 이름) 에서 ① 숫자가 한 줄 ② 화면·칸 밖으로 안 나감(가격·등락률 글자 범위가 카드 안) ③ 이름 칸 폭 ≥ 글자 5자
            ④ 보통 글자(100%)·360px 이상에서는 세 칸이 한 줄(예전 모습 그대로).
   home2.js 가 같은 틀(class)로 그리는지도 확인해요(틀이 바뀌면 이 시험도 같이 고치도록).  실행: node tools/home-stats-fit-test.js */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path'), assert = require('assert');
const css = fs.readFileSync(path.join(__dirname, '..', 'assets', 'home2.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '..', 'assets', 'home2.js'), 'utf8');
assert(/class="h2-st"><div><b>/.test(js) && /class="h2-top"/.test(js) && /class="nm"/.test(js) && /class="v"/.test(js), 'home2.js 가 .h2-st·.h2-top(.nm·.v) 틀로 그려야 함 — 틀이 바뀌었으면 이 시험도 고치세요');
const st = /\.h2-st b \{([^}]*)\}/.exec(css);
assert(st && /white-space:\s*nowrap/.test(st[1]), '.h2-st b 는 한 줄(nowrap) — 숫자가 두 줄로 쪼개지면 안 됨');
let pw = null; try { pw = require('playwright'); } catch (e) {}
if (!pw) { console.log('home-stats-fit: 규칙 검사 통과 (playwright 없어 화면 검사 건너뜀)'); process.exit(0); }
const NB = (n, h, d, nm, pv, pu) => '<div class="h2-st"><div><b>' + n + '</b><small>새 거래</small></div><div><b class="up">' + h + '</b><small>신고가</small></div><div><b class="dn">' + d + '</b><small>큰 하락</small></div></div>' +
  '<a class="h2-top" href="#"><span class="tg">신고가</span><span class="nm">' + nm + ' <small>74⁠㎡⁠대</small></span><span class="v">' + (pv || '10.7억') + ' <small style="color:#C92A2A">' + (pu || '+33.7%') + '</small></span></a>';
const CASES = [['450', '12', '3', '힐스테이트 레이크송도 더테라스 센트럴파크 3단지', '450억', '+135.7%'], ['9', '1', '0', '잠실엘스', '9,850만', '+1.2%'], ['21,327', '1,097', '7,776', '동탄시범다은마을월드메르디앙반도유보라'], ['123,456', '12,345', '99,999', '힐스테이트 레이크송도 더테라스 센트럴파크 3단지'], ['812', '3', '41', '잠실엘스']];
(async () => {
  const b = await pw.chromium.launch(); let bad = 0, n = 0;
  for (const W of [320, 360, 390, 412, 768, 1280]) for (const S of [1, 1.3, 1.6, 2]) for (const c of CASES) {
    const p = await b.newPage({ viewport: { width: W, height: 800 } });
    await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}' + css + '</style><body style="margin:0;font-family:sans-serif"><main style="padding:0 16px;max-width:' + (W >= 1024 ? 640 : W) + 'px"><section class="h2-card h2-news" id="h2News" style="padding:16px"><div id="h2NB">' + NB(...c) + '</div></section></main></body>');
    const r = await p.evaluate(S => {
      const L = [...document.querySelectorAll('body, body *')].map(e => [e, parseFloat(getComputedStyle(e).fontSize) || 0]);   // 원래 크기를 먼저 모두 재고 곱함(물려받는 글자가 두 번 커지지 않게)
      L.forEach(([e, f]) => { if (f) e.style.setProperty('font-size', (f * S) + 'px'); });
      const out = [], W = innerWidth;
      for (const bb of document.querySelectorAll('.h2-st b')) { const lh = parseFloat(getComputedStyle(bb).lineHeight) || parseFloat(getComputedStyle(bb).fontSize) * 1.3; const r = bb.getBoundingClientRect(), cell = bb.parentElement.getBoundingClientRect();
        if (r.height > lh * 1.5) out.push('숫자 두 줄 ' + bb.textContent + ' 높이 ' + Math.round(r.height));
        if (bb.scrollWidth > cell.width + 1) out.push('숫자가 칸보다 넓음 ' + bb.textContent + ' ' + bb.scrollWidth + '/' + Math.round(cell.width)); }
      for (const e of document.querySelectorAll('#h2NB, #h2NB *')) { const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) out.push('화면 밖 ' + (e.className || e.tagName) + ' ' + Math.round(r.right) + '/' + W); }
      { const card = document.getElementById('h2News').getBoundingClientRect(); for (const t of document.querySelectorAll('.h2-top .v, .h2-top .v small, .h2-st b')) { const rg = document.createRange(); rg.selectNodeContents(t); for (const q of rg.getClientRects()) if (q.right > card.right + 1 || q.left < card.left - 1) out.push('글자가 카드 밖 ' + t.textContent.trim() + ' ' + Math.round(q.right) + '/' + Math.round(card.right)); } }
      const nm = document.querySelector('.h2-top .nm'), fs = parseFloat(getComputedStyle(nm).fontSize);
      if (nm.getBoundingClientRect().width < fs * 5) out.push('이름 칸이 너무 좁음 ' + Math.round(nm.getBoundingClientRect().width) + 'px(글자 ' + Math.round(fs) + 'px)');
      const tops = [...document.querySelectorAll('.h2-st > div')].map(d => Math.round(d.getBoundingClientRect().top));
      return { out, rows: new Set(tops).size, docW: document.documentElement.scrollWidth };
    }, S);
    n++;
    if (S === 1 && r.rows !== 1) r.out.push('보통 글자인데 세 칸이 한 줄이 아님(' + r.rows + '줄)');
    if (r.docW > W + 1) r.out.push('가로로 밀림 ' + r.docW + '/' + W);
    if (r.out.length) { bad++; console.log('✗', W + 'px', Math.round(S * 100) + '%', c[0], r.out.join(' / ')); }
    await p.close();
  }
  await b.close();
  if (bad) { console.log('home-stats-fit: ' + n + '가지 중 실패 ' + bad); process.exit(1); }
  console.log('home-stats-fit: 320·360·390·412·768·1280px × 글자 100·130·160·200% × 숫자 5벌 = ' + n + '가지 — 숫자 한 줄·화면 안·이름 칸 폭 모두 통과');
})().catch(e => { console.error(e); process.exit(1); });
