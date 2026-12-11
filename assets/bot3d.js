/* 집예보 비서 3D 캐릭터(대표 12/11 '합친 안' v5 — 두툼한 집 지붕+창문·동그란 팔·앞으로 나온 발·밝은 보라 #6C5CE7/#5847D6·무광·분홍 볼. 처음 디자인 12/11 15:02 — 원본 bot3d.js 와 같은 모양·질감·움직임, 사이트용으로 가볍게만 바꿈)
   - three.js r128(assets/vendor/three/three.min.js, 사이트 안에 포함 — 외부 CDN 없음)가 먼저 실려 있어야 해요(assets/bot3d-mount.js 가 필요할 때만 실음)
   - 반투명·무광 새틴 질감(MeshPhysicalMaterial) · 어두운 화면용 테두리 조명(dark) · 눈동자 손가락/포인터 따라보기 · 3~7초 불규칙 깜빡임 · 끄덕임 · 터치 반응 · 미소
   - 사이트용으로 바꾼 것: 그림자 맵 끔(바닥 그림자는 반투명 원 1개) · 초당 30장 상한(maxFps) · 화면 배율 상한(dpr, 기본 2) ·
     stop/start(렌더 멈춤) · dispose(그림·재질·WebGL 문맥까지 정리, 이벤트 해제) · setDark(밝은/어두운 화면 조명만 바꿈) · stats(그린 장수·평균 시간)
   상태: idle listen voice think happy alert serious — 평면 캐릭터(assets/asst-bot.js)와 같은 이름 */
(function (root) {
  'use strict';
  var STATES = ['idle', 'listen', 'voice', 'think', 'happy', 'alert', 'serious'];
  var SOFT = { serious: 1, think: 1, alert: 1, voice: 1 };   // 누를 때 웃지 않는 상태(평상 깜빡임만) — 평면 캐릭터와 같은 규칙

  function makeBot3D(host, opts) {
    opts = opts || {};
    var THREE = opts.THREE || root.THREE;
    if (!THREE) throw new Error('three.js 없음');
    var W = opts.width || host.clientWidth || 120, H = opts.height || host.clientHeight || W;
    var dark = !!opts.dark, maxFps = opts.maxFps || 30, minDt = 1000 / maxFps - 2;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.keep, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, opts.dpr || 2));
    renderer.setSize(W, H);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = false;   // 그림자 맵 끔(가벼움) — 바닥 그림자는 아래 반투명 원
    var cv = renderer.domElement;
    cv.className = 'b3-cv'; cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
    cam.position.set(0, 1.4, 16); cam.lookAt(0, opts.lookY != null ? opts.lookY : 0.9, 0);
    if (opts.zoom) { cam.zoom = opts.zoom; cam.updateProjectionMatrix(); }   // 작은 자리(84~104px)에서 캐릭터가 꽉 차게
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8ad6, 0.9));
    var key = new THREE.DirectionalLight(0xfff7ee, 0.8); key.position.set(4, 7, 8); scene.add(key);
    var rim = new THREE.DirectionalLight(0xc7d2fe, dark ? 1.1 : 0.55); rim.position.set(-6, 4, -6); scene.add(rim);
    var rim2 = new THREE.DirectionalLight(0x9fe8ff, dark ? 0.8 : 0.3); rim2.position.set(6, 2, -6); scene.add(rim2);

    function C(h) { return new THREE.Color(h).convertSRGBToLinear(); }
    function mat(h, o) { return new THREE.MeshPhysicalMaterial(Object.assign({ color: C(h), roughness: 0.72, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.7, sheen: C('#D9D3FF'), sheenRoughness: 0.9 }, o || {})); }
    function flat(h) { return new THREE.MeshBasicMaterial({ color: C(h) }); }
    function rr(w, h, r) {
      var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    }
    var rootG = new THREE.Group(); scene.add(rootG);
    var bob = new THREE.Group(); rootG.add(bob);

    var BODYM = mat('#6C5CE7', { emissive: C('#6C5CE7'), emissiveIntensity: 0.06 });
    var body = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(3.6, 3.15, 1.45), { depth: 1.9, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.38, bevelSegments: 8, curveSegments: 24 }), BODYM);
    body.geometry.center(); bob.add(body);
    var front = 1.42;
    var face = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(2.75, 1.8, 0.75), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 20 }), mat('#F7F5FF', { roughness: 0.35 }));
    face.position.set(0, -0.25, front - 0.05); bob.add(face);
    var fz = front + 0.12;

    /* 두툼한 집 지붕 + 창문(대표 12/11 '합친 안' — 밝은 보라 #6C5CE7/#5847D6, 무광) */
    var rs = new THREE.Shape(); rs.moveTo(-2.75, 0); rs.lineTo(-0.35, 1.95); rs.quadraticCurveTo(0, 2.25, 0.35, 1.95); rs.lineTo(2.75, 0); rs.quadraticCurveTo(2.9, -0.15, 2.6, -0.25); rs.lineTo(-2.6, -0.25); rs.quadraticCurveTo(-2.9, -0.15, -2.75, 0);
    var roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 2.2, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelSegments: 10, curveSegments: 24 }), mat('#5847D6', { emissive: C('#5847D6'), emissiveIntensity: 0.05 }));
    roof.position.set(0, 1.35, -1.1); bob.add(roof);
    var win = new THREE.Group(); win.position.set(0, 2.45, 1.48); bob.add(win);
    [[-0.17, 0.17], [0.17, 0.17], [-0.17, -0.17], [0.17, -0.17]].forEach(function (a) { var w = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), flat('#FFFFFF')); w.position.set(a[0], a[1], 0); win.add(w); });

    var lampMat = new THREE.MeshStandardMaterial({ color: C('#22D3EE'), emissive: C('#22D3EE'), emissiveIntensity: 0.55, roughness: 0.2 });
    var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), lampMat);
    lamp.position.set(1.55, 3.3, 0.9); bob.add(lamp);
    var lampLight = new THREE.PointLight(0x22d3ee, 0.6, 4); lamp.add(lampLight);

    var eyes = new THREE.Group(); eyes.position.set(0, -0.15, fz); bob.add(eyes);
    var pupils = new THREE.Group(), eyeX = [-0.6, 0.6];
    eyeX.forEach(function (x) { var w = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), flat('#FFFFFF')); w.position.set(x, 0, 0); eyes.add(w); });
    eyes.add(pupils);
    eyeX.forEach(function (x) {
      var ir = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), flat('#3730A3')); ir.position.set(x, 0, 0.01);
      var pu = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), flat('#191F28')); pu.position.set(x, 0, 0.02);
      var h1 = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), flat('#FFFFFF')); h1.position.set(x + 0.12, 0.12, 0.03);
      var h2 = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), flat('#FFFFFF')); h2.position.set(x - 0.07, -0.08, 0.03);
      pupils.add(ir, pu, h1, h2);
    });
    var arcMat = new THREE.MeshBasicMaterial({ color: C('#4338CA') });
    var happyEyes = new THREE.Group(); happyEyes.position.copy(eyes.position); bob.add(happyEyes);
    eyeX.forEach(function (x) { var a = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 24, Math.PI), arcMat); a.position.set(x, -0.08, 0.02); happyEyes.add(a); });
    var mouth = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 24, Math.PI * 0.75), arcMat);
    mouth.rotation.z = Math.PI + Math.PI * 0.1; mouth.position.set(0, -0.68, fz); bob.add(mouth);
    var bigSmile = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.065, 8, 24, Math.PI), arcMat);
    bigSmile.rotation.z = Math.PI; bigSmile.position.set(0, -0.62, fz); bob.add(bigSmile);
    var flatMouth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.02), arcMat); flatMouth.position.set(0, -0.72, fz); bob.add(flatMouth);
    var brows = new THREE.Group(); brows.position.set(0, 0.42, fz); bob.add(brows);
    [-1, 1].forEach(function (sgn) { var b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.02), arcMat); b.position.x = sgn * 0.6; b.rotation.z = -sgn * 0.08; brows.add(b); });
    var cheekMat = new THREE.MeshBasicMaterial({ color: C('#F9A8D4'), transparent: true, opacity: 0.9 });   // 분홍 볼
    var cheeks = new THREE.Group(); bob.add(cheeks);
    [-1.05, 1.05].forEach(function (x) { var c = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), cheekMat); c.position.set(x, -0.62, fz); cheeks.add(c); });

    /* 동그란 팔(손) + 앞으로 나온 발 */
    function arm(side) { var sh = new THREE.Group(); sh.position.set(side * 2.0, -0.55, 0.65); bob.add(sh); var hand = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), BODYM); hand.position.y = -0.4; sh.add(hand); return sh; }
    var armL = opts.arms === false ? null : arm(-1), armR = opts.arms === false ? null : arm(1);
    var footM = mat('#5847D6');
    [-0.85, 0.85].forEach(function (x) { var f = new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 20), footM); f.scale.set(1.05, 0.7, 1.2); f.position.set(x, -1.98, 0.75); bob.add(f); });
    var badge = new THREE.Group(); badge.position.set(2.45, 1.9, 1.2); bob.add(badge);
    badge.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), mat('#F59E0B', { emissive: C('#F59E0B'), emissiveIntensity: 0.25 })));
    var ex1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.05), flat('#FFFFFF')); ex1.position.set(0, 0.06, 0.42);
    var ex2 = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), flat('#FFFFFF')); ex2.position.set(0, -0.17, 0.43); badge.add(ex1, ex2);

    var dots = new THREE.Group(); bob.add(dots);
    [[2.0, 3.7, 0.1], [2.35, 4.0, 0.13], [2.75, 4.25, 0.16]].forEach(function (a) { var d = new THREE.Mesh(new THREE.SphereGeometry(a[2], 16, 12), mat('#6366F1')); d.position.set(a[0], a[1], 0.2); dots.add(d); });

    var waves = new THREE.Group(); waves.position.set(0, 0.4, -0.3); rootG.add(waves);
    [0, 1].forEach(function () { waves.add(new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: C('#22D3EE'), transparent: true, opacity: 0, depthWrite: false }))); });

    var shMat = new THREE.MeshBasicMaterial({ color: C(dark ? '#000000' : '#312E81'), transparent: true, opacity: dark ? 0.35 : 0.16 });
    var shadow = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), shMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.4; rootG.add(shadow);

    function now0() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
    var look = null, lookAt = 0, state = 'idle', t0 = now0(), blinkAt = -1e9, blinkNext = now0() + 2000, tapAt = -1e9, tapSoft = false, dragX = 0, dragY = 0, drag = null, alertStart = 0;
    function setState(s, at) { if (STATES.indexOf(s) < 0) s = 'idle'; if (s === state) return; state = s; t0 = at != null ? at : now0(); if (s === 'alert') alertStart = t0; }
    var ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
    /* 이벤트(모두 dispose 에서 해제) — 화면 스크롤을 막지 않게 passive, 손가락 스크롤로 취소되면(pointercancel) 끌기 끝 */
    var EV = [];
    function on(t, n, f) { t.addEventListener(n, f, { passive: true }); EV.push([t, n, f]); }
    on(cv, 'pointerdown', function (e) {
      var r = cv.getBoundingClientRect(), n = now0();
      v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v2, cam);
      if (ray.intersectObject(bob, true).length) { tapAt = n; tapSoft = !!SOFT[state]; if (tapSoft) blinkAt = n; }
      look = { x: 0, y: 0 }; lookAt = n;
      if (e.pointerType === 'mouse') drag = { x: e.clientX, y: e.clientY, dx: dragX, dy: dragY };   // 손가락은 끌어 돌리지 않음(화면 스크롤 우선)
      kick();
    });
    function lookMove(e) {
      if (drag) { dragX = drag.dx + (e.clientX - drag.x) * 0.01; dragY = Math.max(-0.4, Math.min(0.4, drag.dy + (e.clientY - drag.y) * 0.006)); }
      if (!running) return;   // 멈춘 동안엔 위치 계산도 안 함
      var r = cv.getBoundingClientRect(); if (!r.width) return;
      look = { x: Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / r.width)), y: Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / r.height)) };
      lookAt = now0();
    }
    on(root, 'pointermove', lookMove);
    on(root, 'pointerdown', lookMove);   // 손가락으로 화면 어디를 눌러도 그쪽을 봄
    on(root, 'pointerup', function () { drag = null; });
    on(root, 'pointercancel', function () { drag = null; });

    function lerp(a, b, k) { return a + (b - a) * k; }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    /* 평상시 움직임 — 모두 무작위 간격(같은 박자 반복 없음) */
    var IDL = { ph: 0, sp: 1.2, spT: 0, yaw: 0, yawT: 0.12, yawAt: 0, gx: 0, gy: 0, gT: [0, 0], gAt: 0, fk: '', fAt: -1e9, fNext: 0, last: 0 };
    function idleTick(now) {
      var dt = IDL.last ? Math.min(0.1, (now - IDL.last) / 1000) : 0; IDL.last = now;
      if (now > IDL.spT) { IDL.sp = rnd(0.9, 1.6); IDL.spT = now + rnd(4000, 9000); }   // 숨쉬기 빠르기도 조금씩 바뀜
      IDL.ph += dt * IDL.sp;
      if (now > IDL.yawAt) { IDL.yawT = rnd(-0.26, 0.26); IDL.yawAt = now + rnd(2500, 7500); }   // 고개 방향: 2.5~7.5초마다 새 자리
      IDL.yaw = lerp(IDL.yaw, IDL.yawT, dt * 0.9);
      if (now > IDL.gAt) { var r = Math.random(); IDL.gT = r < 0.35 ? [0, 0] : [rnd(-0.08, 0.08), rnd(-0.03, 0.03)]; IDL.gAt = now + rnd(1200, 4200); }   // 눈길: 1.2~4.2초마다
      IDL.gx = IDL.gT[0]; IDL.gy = IDL.gT[1];
      if (!IDL.fNext) IDL.fNext = now + rnd(6000, 14000);
      if (state === 'idle' && now > IDL.fNext) { IDL.fk = ['hop', 'tilt', 'nod'][Math.floor(Math.random() * 3)]; IDL.fAt = now; IDL.fNext = now + rnd(8000, 18000); }   // 몸 움직임은 가끔(8~18초에 한 번)
    }
    function fk(now, k, len) { var q = (now - IDL.fAt) / len; return IDL.fk === k && q >= 0 && q < 1 ? Math.sin(q * Math.PI) : 0; }
    function fidgetY(now) { return fk(now, 'hop', 700) * 0.14; }
    function fidgetRX(now) { return fk(now, 'nod', 800) * 0.07; }
    function fidgetRZ(now) { return fk(now, 'tilt', 1400) * 0.05 * (IDL.fAt % 2 < 1 ? 1 : -1); }
    var running = false, raf = 0, last = 0, disposed = false;
    var ST = { frames: 0, ms: 0, maxMs: 0, first: 0 };
    var colIdle = C('#22D3EE'), colAlert = C('#F59E0B'), colSer = C('#A5B4FC');
    function draw(now) {
      var T0 = now0();
      var t = now / 1000, st = (now - t0) / 1000, tap = (now - tapAt) / 1000;
      if (state !== 'idle') IDL.fk = '';
      var happy = state === 'happy' || (tap < 1.4 && !tapSoft), serious = state === 'serious';
      idleTick(now);
      /* 평상시(대표 12/11 15:11 '기계적 반복 금지·과한 움직임 금지'): 숨쉬기는 아주 작게(주기도 천천히 흔들림), 고개 방향·눈길은 무작위 간격으로 새 자리로, 몸 움직임은 가끔 한 번 */
      var y = Math.sin(IDL.ph) * 0.035 + fidgetY(now), rx = fidgetRX(now), rz = fidgetRZ(now), ry = IDL.yaw;
      if (state === 'listen') { rx = 0.12 + Math.max(0, Math.sin(t * 2.4)) * 0.07; y = lerp(y, -0.05, 0.6); }
      if (state === 'voice') { rz = Math.sin(t * 5.5) * 0.04; rx = Math.max(0, Math.sin(t * 3.2)) * 0.1; }
      if (state === 'think') { ry *= 0.4; }
      /* 답변 완료·인사: 미소 + 가벼운 끄덕임 1번(0.7초) 뒤 그대로 — 반복해서 뛰지 않음 */
      if (state === 'happy') { rx = st < 0.7 ? Math.sin(st / 0.7 * Math.PI) * 0.16 : 0; y += st < 0.7 ? Math.sin(st / 0.7 * Math.PI) * 0.06 : 0; }
      /* 새 소식: 주황 구슬·램프가 2번만 깜박/흔들(1.6초) 뒤 멈춤 · 중요한 알림이라 그동안 살짝 크게 */
      var ak = state === 'alert' ? Math.max(0, 1 - (now - alertStart) / 1600) : 0;
      if (state === 'alert') rz = Math.sin((now - alertStart) / 1600 * Math.PI * 4) * 0.06 * ak;
      /* 계산 중: 고개를 살짝 기울이고 위를 봄 */
      if (state === 'think') { rz = 0.1; rx = -0.04; }
      if (serious) { y *= 0.4; ry *= 0.3; }
      var sx = 1, sy = 1;
      if (tap < 0.3) { var q = Math.sin(tap / 0.3 * Math.PI); sy = 1 - 0.12 * q; sx = 1 + 0.08 * q; }
      var big = 1 + 0.08 * Math.sin(Math.min(1, (now - alertStart) / 400) * Math.PI / 2) * (ak > 0 ? Math.min(1, ak * 4) : 0);
      bob.position.y = y; bob.scale.set(sx * big, sy * big, sx * big);
      rootG.rotation.y = lerp(rootG.rotation.y, ry + dragX, 0.08); rootG.rotation.x = lerp(rootG.rotation.x, rx + dragY, 0.1); bob.rotation.z = lerp(bob.rotation.z, rz, 0.2);
      var so = dark ? 0.35 : 0.16;
      shadow.scale.setScalar(1 - y * 0.25); shMat.opacity = so - y * 0.05;

      if (armL) {   // 팔: 평상시 살짝 · 듣기/음성 손 들기 · 계산 중 턱 괴듯 · 완료 손 흔들기 1번(1.2초) · 새 소식 손 번쩍 · 확인 필요 차분히 모음 · 누름 두 팔 벌림
        var al = -0.15 + Math.sin(IDL.ph * 0.7) * 0.05, ar = 0.15 - Math.sin(IDL.ph * 0.7 + 1) * 0.05;
        if (state === 'listen' || state === 'voice') { ar = 2.3; al = -0.3; }
        if (state === 'think') { ar = 2.6 + Math.sin(t * 2) * 0.05; al = -0.2; }
        if (state === 'happy') { ar = st < 1.2 ? 2.5 + Math.sin(st * 12) * 0.35 : 0.3; al = -0.3; }
        if (state === 'alert') { ar = ak > 0 ? 2.9 : 0.4; al = -0.2; }
        if (serious) { al = 0.35; ar = -0.35; }
        if (tap < 1.0 && !tapSoft) { al = -2.2; ar = 2.2; }
        armL.rotation.z = lerp(armL.rotation.z, al, 0.18); armR.rotation.z = lerp(armR.rotation.z, ar, 0.18);
      }
      if (opts.blink !== false && now > blinkNext) { blinkAt = now; blinkNext = now + 3000 + Math.random() * 4000 + (Math.random() < 0.25 ? -2700 : 0); }
      var bk = (now - blinkAt) / 1000; eyes.scale.y = bk < 0.14 ? Math.max(0.08, Math.abs(Math.cos(bk / 0.14 * Math.PI))) : 1;
      var px = IDL.gx, py = IDL.gy;
      if (look && now - lookAt < 2500) { px = look.x * 0.11; py = look.y * 0.08; }
      if (state === 'listen') { px = 0.05; py = -0.07; }
      if (state === 'think') { px = Math.sin(t * 2) * 0.06; py = 0.08; }
      if (serious) { px = 0; py = 0; }
      pupils.position.x = lerp(pupils.position.x, px, 0.15); pupils.position.y = lerp(pupils.position.y, py, 0.15);
      eyes.visible = !happy; happyEyes.visible = happy; bigSmile.visible = happy; mouth.visible = !happy && !serious; flatMouth.visible = serious && !happy; brows.visible = serious && !happy; cheeks.visible = !serious || happy;

      var lc = state === 'alert' ? colAlert : serious ? colSer : colIdle;
      lampMat.color.lerp(lc, 0.15); lampMat.emissive.lerp(lc, 0.15); lampLight.color.lerp(lc, 0.15);
      var pulse = 0.55; if (state === 'think') pulse = 0.55 + 0.5 * (0.5 + 0.5 * Math.sin(t * 7)); if (state === 'alert') pulse = ak > 0 ? 0.55 + 0.45 * Math.abs(Math.sin((now - alertStart) / 1600 * Math.PI * 2)) : 0.85;   // 2번 깜박 뒤 켜진 채로 멈춤
      lampMat.emissiveIntensity = pulse; lamp.scale.setScalar(state === 'think' ? 1 + 0.15 * Math.sin(t * 7) : 1);
      dots.visible = state === 'think'; if (dots.visible) dots.children.forEach(function (d, i) { d.position.y = [3.7, 4.0, 4.25][i] + Math.max(0, Math.sin(t * 6 - i * 0.9)) * 0.15; });
      badge.visible = state === 'alert'; if (badge.visible) { var k1 = ak; badge.scale.setScalar(1 + 0.2 * Math.abs(Math.sin((now - alertStart) / 1600 * Math.PI * 2)) * k1); }
      waves.visible = state === 'voice';
      if (waves.visible) waves.children.forEach(function (w, i) { var p2 = ((t * 0.75 + i * 0.5) % 1); w.scale.setScalar(0.85 + p2 * 0.5); w.material.opacity = 0.65 * (1 - p2); });
      renderer.render(scene, cam);
      var dt = now0() - T0; ST.frames++; ST.ms += dt; if (dt > ST.maxMs) ST.maxMs = dt;
      if (ST.frames === 1) { ST.first = now0(); if (opts.onFirst) try { opts.onFirst(); } catch (e) {} }
    }
    function frame(now) {
      raf = 0;
      if (!running || disposed) return;
      raf = root.requestAnimationFrame(frame);
      if (now - last < minDt) return;   // 초당 30장 상한
      last = now; draw(now);
    }
    function kick() { if (running && !raf && !disposed) raf = root.requestAnimationFrame(frame); }
    function start() { if (disposed || running) return; running = true; last = 0; kick(); }
    function stop() { running = false; if (raf) { root.cancelAnimationFrame(raf); raf = 0; } }
    function setDark(d) {
      d = !!d; if (d === dark || disposed) return; dark = d;
      rim.intensity = dark ? 1.1 : 0.55; rim2.intensity = dark ? 0.8 : 0.3; shMat.color.copy(C(dark ? '#000000' : '#312E81'));
      if (!running) draw(now0());
    }
    function resize(w, h) {
      if (disposed || !w || !h) return; W = w; H = h;
      renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); if (!running) draw(now0());
    }
    function dispose() {
      if (disposed) return; stop(); disposed = true;
      EV.forEach(function (a) { a[0].removeEventListener(a[1], a[2], { passive: true }); }); EV = [];
      var seen = [];
      scene.traverse(function (o) {
        if (o.geometry && seen.indexOf(o.geometry) < 0) { seen.push(o.geometry); o.geometry.dispose(); }
        var m = o.material; if (m && seen.indexOf(m) < 0) { seen.push(m); m.dispose(); }
      });
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
      if (cv.parentNode) cv.parentNode.removeChild(cv);
    }
    start();
    return {
      setState: setState, state: function () { return state; }, stop: stop, start: start, dispose: dispose, setDark: setDark, resize: resize,
      running: function () { return running && !disposed; }, disposed: function () { return disposed; },
      drawOnce: function () { if (!disposed) draw(now0()); },
      drawAt: function (n) { if (!disposed) draw(n); },   // 정해진 시각으로 한 장(브랜드 그림·영상 만들기용 — tools/bot3d-brand.js)
      canvas: cv,
      stats: function () { return { frames: ST.frames, avgMs: ST.frames ? +(ST.ms / ST.frames).toFixed(2) : 0, maxMs: +ST.maxMs.toFixed(2), dpr: renderer.getPixelRatio(), maxFps: maxFps, dark: dark }; }
    };
  }

  var API = { make: makeBot3D, STATES: STATES };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_BOT3D_CORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
