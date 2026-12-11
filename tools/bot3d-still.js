/* 내 비서 첫 화면 큰 비서 정지 그림 만들기(3D 원본에서 미리 그린 그림 — 실시간 3D 대신 기본으로 쓰는 것) — node tools/bot3d-still.js
   assets/bot3d.js(확정 3D 디자인)로 상태 7종(idle listen voice think happy alert serious) × 밝은/어두운 화면용 조명 → 투명 WebP 320px
   assets/bot3d/<상태>-<light|dark>.webp. 구도(zoom 1.25·lookY 0.55)는 assets/bot3d-mount.js CFG 와 같게(실시간 3D 를 켜도 같은 자리·크기).
   디자인을 바꾸면 이 파일을 다시 돌리고 assets/bot3d-mount.js 의 그림 번호(F.v)를 올려요. 홍보·SNS 용 큰 그림은 tools/bot3d-brand.js */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'assets') + '/', OUT = A + 'bot3d/';
const STATES = { idle: 1500, listen: 700, voice: 450, think: 800, happy: 350, alert: 300, serious: 900 };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setContent('<!doctype html><body style="margin:0;background:transparent"><div id="h"></div></body>');
  await p.addScriptTag({ content: 'var __s=20261211;Math.random=function(){__s=(__s*16807)%2147483647;return (__s-1)/2147483646;};' });
  await p.addScriptTag({ content: fs.readFileSync(A + 'vendor/three/three.min.js', 'utf8') });
  await p.addScriptTag({ content: fs.readFileSync(A + 'bot3d.js', 'utf8') });
  let tot = 0;
  for (const dark of [false, true]) for (const st of Object.keys(STATES)) {
    const url = await p.evaluate(async ([dark, st, ms]) => {
      const h = document.getElementById('h'); h.innerHTML = '';
      const bot = JDJ_BOT3D_CORE.make(h, { width: 640, height: 640, dark, keep: true, dpr: 1, blink: false, zoom: 1.25, lookY: 0.55 }); bot.stop();
      const T = 100000; bot.setState(st, T);
      for (let t = T - 1500; t <= T + ms; t += 33) bot.drawAt(t);
      bot.drawAt(T + ms);
      const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bot.canvas, 0, 0, 320, 320);
      bot.dispose(); return c.toDataURL('image/webp', 0.9);
    }, [dark, st, STATES[st]]);
    const f = OUT + `${st}-${dark ? 'dark' : 'light'}.webp`;
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); tot += fs.statSync(f).size;
  }
  console.log('정지 그림 14장', tot + ' bytes');
  await b.close();
})();
