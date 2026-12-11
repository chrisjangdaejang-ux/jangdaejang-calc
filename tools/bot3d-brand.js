/* 집예보 비서 캐릭터 브랜드 자산 만들기(대표 12/11 15:11 — 모닝 브리핑·비서톡·홍보·SNS 에서 같은 자산을 쓰게) — node tools/bot3d-brand.js
   원본: assets/bot3d.js(확정 3D 디자인, 외형 그대로). 결과는 assets/brand/character/
   - 상태 7종(idle listen voice think happy alert serious) × 밝은/어두운 배경용 조명 × 투명 PNG 1024·512·128px  → bot-<상태>-<light|dark>-<크기>.png
   - 짧은 루프 영상(6초, 평상시 → 입력 듣기 → 계산 중 → 답변 완료 → 평상시): loop-light.mp4(흰 바탕) · loop-dark.mp4(검은 바탕) · loop.webp(투명 움직이는 WebP)
   무작위 값은 고정 씨앗으로(다시 돌려도 같은 그림). ffmpeg 필요. 사용 규칙: engine docs/collab/57-assistant-character.md '캐릭터 사용 규칙' */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const A = path.join(__dirname, '..', 'assets') + '/', OUT = A + 'brand/character/';
const STATES = { idle: 1500, listen: 700, voice: 450, think: 800, happy: 350, alert: 300, serious: 900 };   // 상태가 잘 보이는 순간(ms)
const SEQ = [['idle', 1.6], ['listen', 1.0], ['think', 1.3], ['happy', 1.1], ['idle', 1.0]];   // 루프 영상 6초
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setContent('<!doctype html><body style="margin:0;background:transparent"><div id="h"></div></body>');
  await p.addScriptTag({ content: 'var __s=20261211;Math.random=function(){__s=(__s*16807)%2147483647;return (__s-1)/2147483646;};' });
  await p.addScriptTag({ content: fs.readFileSync(A + 'vendor/three/three.min.js', 'utf8') });
  await p.addScriptTag({ content: fs.readFileSync(A + 'bot3d.js', 'utf8') });
  let n = 0;
  for (const dark of [false, true]) {
    for (const st of Object.keys(STATES)) {
      const urls = await p.evaluate(async ([dark, st, ms]) => {
        const h = document.getElementById('h'); h.innerHTML = '';
        const bot = JDJ_BOT3D_CORE.make(h, { width: 1024, height: 1024, dark, keep: true, dpr: 1, blink: false }); bot.stop();
        const T = 100000; bot.setState(st, T);
        for (let t = T - 1500; t <= T + ms; t += 33) bot.drawAt(t);   // 부드럽게 따라가는 값이 자리 잡도록 미리 몇 장
        bot.drawAt(T + ms);
        const out = { 1024: bot.canvas.toDataURL('image/png') };
        let src = bot.canvas;
        for (const s of [512, 128]) {
          let cur = src, w = cur.width;   // 반씩 줄여 계단 없이
          while (w / 2 >= s) { const c = document.createElement('canvas'); c.width = c.height = w / 2; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w / 2, w / 2); cur = c; w = w / 2; }
          out[s] = cur.toDataURL('image/png');
        }
        bot.dispose(); return out;
      }, [dark, st, STATES[st]]);
      for (const s of Object.keys(urls)) { fs.writeFileSync(OUT + `bot-${st}-${dark ? 'dark' : 'light'}-${s}.png`, Buffer.from(urls[s].split(',')[1], 'base64')); n++; }
    }
  }
  console.log('PNG', n + '장');
  /* 루프 영상: 30장/초 */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b3v-'));
  for (const dark of [false, true]) {
    const frames = await p.evaluate(async ([dark, seq]) => {
      const h = document.getElementById('h'); h.innerHTML = '';
      const bot = JDJ_BOT3D_CORE.make(h, { width: 512, height: 512, dark, keep: true, dpr: 1, blink: true }); bot.stop();
      const out = [], T = 100000; let t = T, i = 0;
      for (let w = T - 1500; w < T; w += 33) bot.drawAt(w);
      for (const [st, sec] of seq) { bot.setState(st, t); const end = t + sec * 1000; for (; t < end; t += 1000 / 30) { bot.drawAt(t); out.push(bot.canvas.toDataURL('image/png')); i++; } }
      bot.dispose(); return out;
    }, [dark, SEQ]);
    const d = path.join(tmp, dark ? 'd' : 'l'); fs.mkdirSync(d);
    frames.forEach((u, i) => fs.writeFileSync(path.join(d, String(i).padStart(4, '0') + '.png'), Buffer.from(u.split(',')[1], 'base64')));
    const bg = dark ? '0x121212' : '0xFFFFFF', mp4 = OUT + (dark ? 'loop-dark.mp4' : 'loop-light.mp4');
    cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=${bg}:s=512x512:r=30`, '-framerate', '30', '-i', path.join(d, '%04d.png'),
      '-filter_complex', '[0][1]overlay=shortest=1,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', mp4]);
    if (!dark) cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(d, '%04d.png'), '-vf', 'scale=320:320:flags=lanczos,fps=20', '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '72', '-loop', '0', OUT + 'loop.webp']);
    console.log(path.basename(mp4), frames.length + '장');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  await b.close();
})();
