/* 집예보 '맡긴 일' 상태판 · 한 번 누름 버튼 · 다른 기기에서 이어 보기 — 화면 부분(계산은 assets/taskboard-core.js)
   내 비서·중개사 대시보드(agent/my/)·분양대행(bunyang/agency/)·전문가 도구(매물 설명서·손님 리포트·주간 지역 리포트·근거표)가 씀.
   저장은 모두 이 기기 안. 이어 보기는 서버를 거치지 않아요(QR·글·파일 + 6자리 확인 코드).
   window.JDJ_TB = { CSS, css, esc, boardHtml, examplesHtml, quickHtml, mountHandoff, mountPro, proDone, qrSvg } */
(function (root) {
  'use strict';
  const C = () => root.JDJ_TBC;
  const SELF = (document.currentScript && document.currentScript.src) || (location.origin + '/assets/taskboard.js');
  const LIB = new URL('vendor/qrcode-generator.js?v=1.4.4', SELF).href;
  const SITE_BASE = new URL('../', SELF).href;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (n, p) => { try { root.JDJ && root.JDJ.track && root.JDJ.track(n, p || {}); } catch (e) {} };
  const LS = (() => { try { return root.localStorage; } catch (e) { return null; } })();

  const CSS = `
.tb-pan h2 .n:empty{display:none}
.tb-pan h2 .n{font-size:13px;font-weight:800;color:#4E5968;background:#F2F4F6;border-radius:999px;padding:2px 9px}
.tb-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}
.tb-it{border:1px solid #E5E8EB;border-radius:14px;padding:12px 12px 10px;background:#fff}
.tb-it.chk{border-color:#F5C77E;background:#FFFBF2}
.tb-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tb-st{font-size:12.5px;font-weight:900;border-radius:8px;padding:3px 8px;white-space:nowrap}
.tb-st.chk{background:#FFE8C2;color:#8A4B00}.tb-st.run{background:#E8F7EE;color:#0B7A3B}.tb-st.wait{background:#EEF0FB;color:var(--brand-strong,#096F55)}.tb-st.done{background:#F2F4F6;color:#4E5968}
.tb-hd b{font-size:16px;font-weight:900;line-height:1.4;word-break:keep-all;min-width:0}
.tb-hd small{font-size:13px;color:#6B7684;margin-left:auto}
.tb-last{margin:6px 0 0;font-size:15px;line-height:1.55;color:#191F28;word-break:keep-all}
.tb-next{margin:2px 0 0;font-size:13px;color:#6B7684}
.tb-ac{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.tb-ac button,.tb-ac a{font:inherit;font-size:14.5px;font-weight:800;min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--brand-line,#B8DDD0);background:#fff;color:var(--brand-strong,#096F55);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.tb-ac .p{background:var(--brand,#087F60);border-color:var(--brand,#087F60);color:#fff}
.tb-ac .w{border-color:#F3C2C2;color:#B42318}
.tb-empty{background:#F8F9FB;border-radius:14px;padding:12px}
.tb-empty p{margin:0 0 8px;font-size:15px;font-weight:800}
.tb-ex{display:grid;gap:8px}
.tb-ex button{font:inherit;font-size:15.5px;font-weight:800;min-height:52px;padding:6px 14px;border-radius:14px;border:1.5px solid var(--brand-line,#B8DDD0);background:#fff;color:#191F28;cursor:pointer;text-align:left;display:flex;align-items:center;gap:8px;word-break:keep-all}
.tb-ex button::after{content:'맡기기';margin-left:auto;font-size:13px;color:#fff;background:var(--brand,#087F60);border-radius:999px;padding:4px 10px;flex:none}
.tb-note{font-size:13px;color:#6B7684;line-height:1.6;margin:10px 0 0}
.tb-qb{flex:0 0 100%;order:-1;display:flex;gap:8px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding:0 2px 8px;margin:0 -2px;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}
.tb-qb::-webkit-scrollbar{display:none}
.tb-qb button,.tb-qb a{flex:none;font:inherit;font-size:15.5px;font-weight:800;min-height:46px;padding:0 16px;border-radius:999px;border:1.5px solid var(--brand-line,#B8DDD0);background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55);cursor:pointer;white-space:nowrap;scroll-snap-align:start;text-decoration:none;display:inline-flex;align-items:center}
.tb-qb .tk{background:#fff;border-color:#F5C77E;color:#8A4B00}
.tb-ho .sec{border-top:1px solid #EEF1F5;padding:12px 0 2px}
.tb-ho .sec:first-of-type{border-top:0;padding-top:4px}
.tb-ho h3{font-size:16px;margin:0 0 6px}
.tb-ho p{font-size:14px;line-height:1.6;color:#4E5968;margin:0 0 8px}
.tb-ho .big{display:flex;gap:8px;flex-wrap:wrap}
.tb-ho .big button,.tb-ho .big label.btnlike{font:inherit;font-size:15.5px;font-weight:800;min-height:50px;padding:0 16px;border-radius:14px;border:1.5px solid var(--brand-line,#B8DDD0);background:#fff;color:var(--brand-strong,#096F55);cursor:pointer;display:inline-flex;align-items:center}
.tb-ho .big .p{background:var(--brand,#087F60);border-color:var(--brand,#087F60);color:#fff}
.tb-ho .qr{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:#F8F9FB;border-radius:14px;padding:12px;margin:8px 0}
.tb-ho .qr .box{background:#fff;border:1px solid #E5E8EB;border-radius:12px;padding:8px;line-height:0}
.tb-ho .qr svg{width:240px;height:240px;display:block}
.tb-ho .code{font-size:34px;font-weight:900;letter-spacing:4px;font-variant-numeric:tabular-nums;color:#191F28;margin:2px 0 4px}
.tb-ho .qr .tx{flex:1 1 200px;min-width:0}
.tb-ho .qr .tx small{display:block;font-size:13px;color:#6B7684;line-height:1.55}
.tb-ho textarea{width:100%;box-sizing:border-box;min-height:70px;font:inherit;font-size:14px;border:1px solid #E5E8EB;border-radius:12px;padding:8px 10px}
.tb-ho input.cd{font:inherit;font-size:24px;font-weight:900;letter-spacing:4px;text-transform:uppercase;width:100%;max-width:240px;box-sizing:border-box;min-height:54px;padding:0 12px;border:1.5px solid var(--brand-line,#B8DDD0);border-radius:12px}
.tb-ho video{width:100%;max-width:320px;border-radius:12px;background:#000;display:block;margin:8px 0}
.tb-ho .msg{font-size:14px;font-weight:700;min-height:1.2em;margin:8px 0 0;color:#0E7A4F}
.tb-ho .msg.err{color:#B42318}
.tb-ho .sync{background:#FFF8E6;border:1px dashed #E8C46A;border-radius:12px;padding:10px 12px}
.tb-pro{margin:0 0 14px}
.tb-pro>.box{border:1px solid #E5E8EB;border-radius:18px;padding:16px;background:#fff;margin:12px 0}
.tb-pro .tb-qb{order:0;padding-bottom:4px}
.tb-pro h2{font-size:18px;margin:0 0 8px;display:flex;align-items:center;gap:8px}
@media(max-width:720px){.tb-pro .tb-qb.dock{position:fixed;left:0;right:0;bottom:0;z-index:30;background:#fff;margin:0;padding:8px 12px calc(8px + env(safe-area-inset-bottom));box-shadow:0 -2px 10px rgba(0,0,0,.06)}body.tb-dock{padding-bottom:76px}}
@media print{.tb-qb,.tb-pro{display:none!important}}`;
  function css() { if (document.getElementById('tb-css')) return; const s = document.createElement('style'); s.id = 'tb-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- 상태판 ---------- */
  function boardHtml(items) {
    return '<ul class="tb-list">' + items.map(x => `<li class="tb-it ${x.st}" data-tb-row="${esc(x.id)}"><div class="tb-hd"><span class="tb-st ${x.st}">${esc(x.stT)}</span><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div>`
      + `<p class="tb-last">${esc(x.last)}</p>${x.next ? `<p class="tb-next">다음 확인: ${esc(x.next)}</p>` : ''}`
      + `<div class="tb-ac">${(x.acts || []).map((a, i) => `<button type="button" class="${a[0] === 'stop' ? 'w' : i === 0 ? 'p' : ''}" data-tb-act="${esc(a[0])}" data-tb-id="${esc(x.id)}">${esc(a[1])}</button>`).join('')}</div></li>`).join('') + '</ul>';
  }
  function examplesHtml(ex) {
    return `<div class="tb-empty"><p>이런 일을 맡길 수 있어요</p><div class="tb-ex">${ex.map((e, i) => `<button type="button" data-tb-ex="${i}">${esc(e.label)}</button>`).join('')}</div></div>`;
  }
  function quickHtml(btns) {
    return btns.map((b, i) => b.href ? `<a href="${esc(b.href)}" data-qb="${i}">${esc(b.t)}</a>` : `<button type="button" data-qb="${i}" class="${b.a === 'open' ? 'tk' : ''}">${esc(b.t)}</button>`).join('');
  }

  /* ---------- QR(브라우저에서 직접 그림 — 바깥 서버 호출 없음) ---------- */
  let libP = null;
  function lib() {
    if (root.qrcode) return Promise.resolve(root.qrcode);
    if (!libP) libP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.async = true; s.onload = () => root.qrcode ? ok(root.qrcode) : no(new Error('qr')); s.onerror = () => { libP = null; no(new Error('qr')); }; document.head.appendChild(s); });
    return libP;
  }
  function qrSvg(qrcode, text) {
    const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make();
    const n = q.getModuleCount(), m = 4, size = n + m * 2; let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="다른 기기로 옮길 QR코드"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  /* ---------- 다른 기기에서 이어 보기 ----------
     o: { collect() → {log, plans, tasks, prefs}, apply(data) → Promise<{added}>, link() → 받는 쪽 주소(#hx= 앞까지), hx 주소로 받은 묶음(있으면) } */
  const QR_MAX = 1000;   // QR 에 담는 주소 길이 상한(휴대폰 카메라가 화면에서 잘 읽는 크기)
  const WHY = { form: '옮길 내용이 아니에요. 다른 기기에서 [글로 복사]한 내용을 그대로 붙여 넣어 주세요.', code: '확인 코드가 맞지 않아요. 보내는 기기 화면의 6자리를 다시 확인해 주세요.', old: '만든 지 30분이 지난 내용이에요. 보내는 기기에서 [이 기기 내용 보내기]를 다시 눌러 주세요.' };
  function mountHandoff(el, o) {
    css();
    const C0 = C(), canCam = !!(root.BarcodeDetector && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    el.classList.add('tb-ho');
    el.innerHTML = `<div class="sec"><h3>이 기기 내용 보내기</h3><p>대화와 맡긴 일을 다른 기기로 옮겨요. 서버를 거치지 않고, 6자리 확인 코드가 있어야만 열려요.</p>
      <div class="big"><button type="button" class="p" data-ho="make">이 기기 내용 보내기</button></div><div data-ho-out hidden></div></div>
      <div class="sec"><h3>다른 기기 내용 받기</h3><p>휴대폰 기본 카메라로 QR을 비추면 이 화면이 열려요. 그다음 보내는 기기에 보이는 6자리 코드를 넣어 주세요.</p>
      <div class="big">${canCam ? '<button type="button" data-ho="cam">카메라로 QR 읽기</button>' : ''}<label class="btnlike">파일 고르기<input type="file" accept=".txt,text/plain" data-ho="file" hidden></label></div>
      <video data-ho-v playsinline muted hidden></video>
      <label for="hoTx" style="display:block;font-size:13px;font-weight:700;color:#4E5968;margin:10px 0 4px">복사한 글 붙여 넣기 <small style="font-weight:500">(QR·파일로 받았으면 비워 두셔도 돼요)</small></label>
      <textarea id="hoTx" data-ho-tx placeholder="다른 기기에서 [글로 복사]한 내용을 여기에 붙여 넣어요" autocomplete="off" spellcheck="false"></textarea>
      <label for="hoCd" style="display:block;font-size:13px;font-weight:700;color:#4E5968;margin:10px 0 4px">확인 코드 6자리</label>
      <div class="big"><input id="hoCd" class="cd" data-ho-cd maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: K7Q M4X"><button type="button" class="p" data-ho="take">받기</button></div>
      <p class="msg" data-ho-msg role="status"></p></div>
      ${C0.SYNC_ENABLED ? '<div class="sec"><h3>카카오 로그인으로 자동 이어 보기</h3><div class="sync" data-ho-sync></div></div>' : ''}
      <p class="tb-note">옮긴 뒤에도 이 기기의 내용은 그대로 남아요. 휴대폰 알림은 받는 기기에서 따로 켜 주세요. 받는 쪽은 이미 있는 대화는 두고, 없는 것만 더해요.</p>`;
    const q = s => el.querySelector(s), msg = (t, bad) => { const m = q('[data-ho-msg]'); m.textContent = t; m.className = 'msg' + (bad ? ' err' : ''); };
    let full = '', code = '', stream = null, timer = 0;
    async function make() {
      const out = q('[data-ho-out]'); out.hidden = false; out.innerHTML = '<p>만드는 중이에요…</p>';
      try {
        code = C0.makeCode(); const now = Date.now(), src = o.collect(), base = o.link() + '#hx=';
        const fit = await C0.sealFit(src, code, now, base, QR_MAX);
        full = await C0.seal(C0.pack(src, now, null), code);
        let svg = '';
        if (fit) { try { svg = qrSvg(await lib(), base + fit.s); } catch (e) { svg = ''; } }
        const nt = (src.tasks || []).length + (src.plans || []).length;
        out.innerHTML = `<div class="qr">${svg ? `<div class="box">${svg}</div>` : ''}<div class="tx"><small>받는 기기에 넣을 확인 코드</small><div class="code" aria-label="확인 코드">${esc(C0.showCode(code))}</div>
          <small>${svg ? (fit.n < fit.all ? `QR에는 최근 대화 ${fit.n}개와 맡긴 일 ${nt}개가 담겨요. 대화 전부(${fit.all}개)는 [글로 복사]·[파일로 저장]으로 옮겨요.` : `대화 ${fit.all}개와 맡긴 일 ${nt}개를 모두 담았어요.`) : `내용이 많아 QR 대신 [글로 복사]·[파일로 저장]으로 옮겨요(대화 ${(src.log || []).length}개).`} 30분 안에 받아 주세요.</small></div></div>
          <div class="big"><button type="button" data-ho="copy">글로 복사</button><button type="button" data-ho="save">파일로 저장</button></div>`;
        T('tb_handoff', { v: 'make', qr: svg ? 1 : 0 });
      } catch (e) { out.innerHTML = '<p>이 브라우저에서는 잠그는 기능을 쓸 수 없어요. 최신 크롬·사파리에서 다시 시도해 주세요.</p>'; }
    }
    async function take(text) {
      const raw = (text != null ? text : q('[data-ho-tx]').value).trim(), cd = C0.normCode(q('[data-ho-cd]').value);
      if (!raw) { msg('QR로 열거나, 복사한 글을 붙여 넣거나, 파일을 골라 주세요.', 1); return; }
      if (cd.length !== C0.CODE_LEN) { msg('확인 코드 6자리를 넣어 주세요.', 1); q('[data-ho-cd]').focus(); return; }
      msg('여는 중이에요…');
      const r = await C0.open(raw, cd).catch(() => ({ ok: false, why: 'form' }));
      if (!r.ok) { msg(WHY[r.why] || WHY.form, 1); T('tb_handoff', { v: 'fail', why: r.why }); return; }
      const a = await o.apply(r.data);
      q('[data-ho-tx]').value = ''; q('[data-ho-cd]').value = '';
      msg(`옮겼어요 — 대화 ${a.added.log}개 · 맡긴 일·일정 ${a.added.tasks + a.added.plans}개를 더했어요.`);
      T('tb_handoff', { v: 'take', n: a.added.log });
      if (o.after) o.after(a);
    }
    function stopCam() { if (timer) clearInterval(timer); timer = 0; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; const v = q('[data-ho-v]'); if (v) v.hidden = true; }
    async function cam() {
      if (stream) { stopCam(); return; }
      try {
        const v = q('[data-ho-v]'), det = new root.BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); v.srcObject = stream; v.hidden = false; await v.play();
        msg('QR을 화면 가운데에 비춰 주세요.');
        timer = setInterval(async () => { try { const r = await det.detect(v); const hit = r.find(x => /[#&]hx=J1/.test(x.rawValue || '')); if (hit) { stopCam(); q('[data-ho-tx]').value = hit.rawValue; msg('QR을 읽었어요. 확인 코드 6자리를 넣고 [받기]를 눌러 주세요.'); q('[data-ho-cd]').focus(); } } catch (e) {} }, 350);
      } catch (e) { stopCam(); msg('카메라를 열 수 없어요. 휴대폰 기본 카메라로 QR을 비추거나, 복사한 글을 붙여 넣어 주세요.', 1); }
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ho]'); if (!b || b.tagName === 'INPUT') return;
      const k = b.getAttribute('data-ho');
      if (k === 'make') make();
      else if (k === 'take') take();
      else if (k === 'cam') cam();
      else if (k === 'copy') { const done = ok => msg(ok ? '복사했어요. 카카오톡 \'나와의 채팅\' 등에 붙여 넣어 다른 기기에서 열어 주세요. 확인 코드는 따로 기억해 두세요.' : '복사하지 못했어요. [파일로 저장]을 눌러 주세요.', !ok); (navigator.clipboard ? navigator.clipboard.writeText(full).then(() => done(true), () => done(false)) : done(false)); }
      else if (k === 'save') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([full], { type: 'text/plain;charset=utf-8' })); a.download = '집예보-이어보기.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); msg('파일로 저장했어요. 다른 기기에서 [파일 고르기]로 열고 확인 코드를 넣어 주세요.'); }
    });
    el.addEventListener('change', e => { const f = e.target.closest('[data-ho="file"]'); if (!f || !f.files || !f.files[0]) return; f.files[0].text().then(t => { q('[data-ho-tx]').value = t.slice(0, 2e6); msg('파일을 읽었어요. 확인 코드 6자리를 넣고 [받기]를 눌러 주세요.'); q('[data-ho-cd]').focus(); }); });
    q('[data-ho-cd]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); take(); } });
    if (o.hx) { q('[data-ho-tx]').value = o.hx; msg('다른 기기에서 보낸 내용이 도착했어요. 보내는 기기 화면의 확인 코드 6자리를 넣고 [받기]를 눌러 주세요.'); }
    return { make, take, stop: stopCam, focus: () => q('[data-ho-cd]').focus(), fill: hx => { q('[data-ho-tx]').value = hx; msg('다른 기기에서 보낸 내용이 도착했어요. 보내는 기기 화면의 확인 코드 6자리를 넣고 [받기]를 눌러 주세요.'); } };
  }

  /* ---------- 전문가 맡긴 작업 ---------- */
  function href(h) { return /^https?:/.test(h) ? h : SITE_BASE + h; }
  /** 상태판 + 버튼 줄. o: {set:'agent'|'bunyang', title, dock(휴대폰 아래 고정)} */
  function mountPro(el, o) {
    css(); o = o || {};
    const C0 = C(), set = C0.PRO_SETS[o.set] || C0.PRO_SETS.agent;
    el.classList.add('tb-pro');
    const draw = () => {
      const now = Date.now(), items = C0.proBoard(C0.loadPro(LS, now), now), live = items.filter(x => x.st !== 'done').length;
      el.innerHTML = `<div class="box"><h2>${esc(o.title || '맡긴 작업')} <span class="n" style="font-size:13px;font-weight:800;color:#4E5968;background:#F2F4F6;border-radius:999px;padding:2px 9px">${items.length ? `${items.length}개${live ? ` · 남은 일 ${live}개` : ''}` : '없음'}</span></h2>
        <div class="tb-qb${o.dock ? ' dock' : ''}" role="toolbar" aria-label="바로 맡기기">${set.map(s => `<button type="button" data-pk="${esc(s[0])}">${esc(s[1])}</button>`).join('')}</div>
        ${items.length ? '<ul class="tb-list">' + items.map(x => `<li class="tb-it ${x.st}"><div class="tb-hd"><span class="tb-st ${x.st}">${esc(x.stT)}</span><b>${esc(x.title)}</b></div><p class="tb-last">${esc(x.last)}</p>
          <div class="tb-ac">${x.st === 'done' ? `${x.text ? `<button type="button" class="p" data-pa="copy" data-id="${esc(x.id)}">결과 복사</button><button type="button" data-pa="dl" data-id="${esc(x.id)}">내려받기</button>` : ''}${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">결과 열기</a>` : ''}<a href="${esc(href(x.href))}">다시 만들기</a>` : `<a class="p" href="${esc(href(x.href) + (x.href.indexOf('#') >= 0 ? '' : '?tb=' + encodeURIComponent(x.id)))}">이어서 만들기</a>`}<button type="button" class="w" data-pa="del" data-id="${esc(x.id)}">지우기</button></div><p class="tb-next" data-pmsg="${esc(x.id)}"></p></li>`).join('') + '</ul>'
          : '<p class="tb-note" style="margin-top:4px">위 버튼을 누르면 바로 만드는 화면으로 가요. 만든 결과는 여기에 모여 복사·내려받기가 돼요.</p>'}
        <p class="tb-note">결과는 이 기기 안에만 최근 30개·60일 보관해요(서버에 따로 저장하지 않아요).</p></div>`;
      if (o.dock) document.body.classList.add('tb-dock');
    };
    el.addEventListener('click', e => {
      const pk = e.target.closest('[data-pk]');
      if (pk) { const k = pk.getAttribute('data-pk'), now = Date.now(), r = C0.proAsk(C0.loadPro(LS, now), k, now); C0.savePro(LS, r.list, now); T('tb_pro', { v: 'ask', k }); const h = C0.PRO_KINDS[k].href; location.href = href(h) + (h.indexOf('#') >= 0 ? '' : '?tb=' + encodeURIComponent(r.task.id)); return; }
      const pa = e.target.closest('[data-pa]'); if (!pa) return;
      const id = pa.getAttribute('data-id'), now = Date.now(), list = C0.loadPro(LS, now), x = list.find(y => y.id === id); if (!x) return;
      const say = t => { const m = el.querySelector(`[data-pmsg="${CSS.escape ? CSS.escape(id) : id}"]`); if (m) m.textContent = t; };
      const a = pa.getAttribute('data-pa');
      if (a === 'del') { if (!root.confirm('이 작업을 목록에서 지울까요? 이 기기에 남은 결과 글도 함께 지워져요.')) return; C0.savePro(LS, C0.proDel(list, id, now), now); draw(); return; }
      if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(x.text) : Promise.reject()).then(() => say('복사했어요. 카카오톡·블로그에 붙여 넣으세요.'), () => say('복사하지 못했어요. [내려받기]를 눌러 주세요.')); T('tb_pro', { v: 'copy', k: x.k }); return; }
      if (a === 'dl') { const b = document.createElement('a'); b.href = URL.createObjectURL(new Blob([x.text + (x.link ? '\n\n' + x.link : '')], { type: 'text/plain;charset=utf-8' })); b.download = (x.t || '집예보 결과').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 40) + '.txt'; document.body.appendChild(b); b.click(); setTimeout(() => { URL.revokeObjectURL(b.href); b.remove(); }, 1500); T('tb_pro', { v: 'dl', k: x.k }); }
    });
    draw();
    root.addEventListener('storage', e => { if (e.key === C0.KEYS.pro) draw(); });
    el.__tb = { draw };
    return el.__tb;
  }
  /** 도구 화면에서 결과가 나왔을 때 한 줄로: JDJ_TB.proDone('listing', {t, text, link}) — 주소 ?tb= 가 있으면 그 작업을 완료로 */
  function proDone(k, info) {
    try {
      const C0 = C(); if (!C0) return null;
      let id = ''; try { id = new URLSearchParams(location.search).get('tb') || ''; } catch (e) {}
      const now = Date.now(), r = C0.proDone(C0.loadPro(LS, now), Object.assign({ k, id }, info || {}), now);
      C0.savePro(LS, r.list, now);
      return r.task;
    } catch (e) { return null; }
  }

  root.JDJ_TB = { CSS, css, esc, boardHtml, examplesHtml, quickHtml, mountHandoff, mountPro, proDone, qrSvg, lib };
})(window);
