/* 말로 묻기·소리로 답하기 — 대표 결정 2026-12-02: 1차 출시에 '간단한 음성 판'.
   - 말로 물으면(마이크 단추) 글자로 바꿔 기존 계산(길잡이·단지 찾기)에 그대로 넘김. 답은 늘 글로 보여 주고,
     '소리+글' 방식이면 같은 답을 소리로도 읽어 줌. '글만' 방식(조용한 곳)이면 소리 없이 글만. 이용자가 고르고 기기에 기억(편의 설정).
   - 숫자는 집예보 계산 결과만 읽음(AI 가 만들지 않음). 글로 적어 물은 질문에는 소리를 내지 않음.
   - 말→글 바꾸기·읽어 주기는 휴대폰·브라우저 기본 기능(추가 비용 0원). 브라우저에 따라 목소리가 그 회사(구글·애플 등) 서버를 거칠 수 있어
     처음 누를 때 안내(NOTICE). 집예보는 목소리를 받거나 저장하지 않음.
   - 켜기: config.js VOICE_ENABLED(출시 날) · 미리 보기 주소 끝 ?preview=voice(끄기 ?preview=off).
   브라우저 window.JDJ_VOICE, node require 둘 다(시험: node tools/voice-test.js). */
(function (root) {
  'use strict';
  const MK = 'jdjVoiceMode', NK = 'jdjVoiceNote', PV = 'jdjPvVoice';
  const NOTICE = '말한 내용은 글자로 바꾸려고 쓰시는 브라우저 회사(구글·애플 등) 서버를 거칠 수 있어요. 집예보는 목소리를 받거나 저장하지 않아요.';
  const ls = {
    get(k) { try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, v); } catch (e) {} }
  };

  /* 미리 보기 주소 처리(?preview=voice / off) */
  try {
    const p = root.location && new URLSearchParams(root.location.search).get('preview');
    if (p === 'voice') ls.set(PV, '1'); else if (p === 'off') ls.set(PV, '');
  } catch (e) {}

  function enabled() { return !!(root.JDJ_SITE && root.JDJ_SITE.VOICE_ENABLED === true) || ls.get(PV) === '1'; }
  function Rec() { return root.SpeechRecognition || root.webkitSpeechRecognition || null; }
  function canListen() { return !!Rec(); }
  function canSpeak() { return !!(root.speechSynthesis && root.SpeechSynthesisUtterance); }
  /* 답 방식: both = 소리+글(기본), text = 글만 */
  let MODE = null;   // 지금 고른 방식은 메모리에 — 기기 저장이 막힌 브라우저(사생활 보호 모드 등)에서도 '글만'이 지켜지게. 저장은 다음 방문용
  function mode() { if (MODE) return MODE; return ls.get(MK) === 'text' ? 'text' : 'both'; }
  function setMode(m) { MODE = m === 'text' ? 'text' : 'both'; ls.set(MK, MODE); if (MODE === 'text') stop(); }

  /* 읽기 좋은 말로: 기호·단위를 소리 내기 쉬운 말로, 너무 길면 앞부분만(나머지는 화면 글로) */
  function toSpeech(parts, max) {
    max = max || 260;
    let s = (Array.isArray(parts) ? parts : [parts]).filter(Boolean).map(x => String(x).trim()).filter(Boolean)
      .map(x => /[.!?요다]$/.test(x) ? x : x + '.').join(' ');
    s = s.replace(/<[^>]+>/g, ' ')
      .replace(/[›»▾▸•·]/g, ' ')
      .replace(/%p/g, '퍼센트포인트').replace(/%/g, '퍼센트')
      .replace(/㎡/g, '제곱미터').replace(/\s*~\s*/g, '에서 ')
      .replace(/(\d),(\d{3})/g, '$1$2').replace(/(\d),(\d{3})/g, '$1$2')
      .replace(/[“”‘’'"()\[\]{}]/g, ' ')
      .replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, ' ')
      .replace(/\s+/g, ' ').trim();
    if (s.length > max) {
      const cut = s.slice(0, max), k = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('요 '), cut.lastIndexOf('다 '));
      s = (k > 40 ? cut.slice(0, k + 1) : cut) + ' 나머지는 화면 글로 보여 드릴게요.';
    }
    return s;
  }
  /* 길잡이 대화 답(글 말풍선·계산 카드) → 읽을 문장들 */
  function fromChat(msgs) {
    const out = [];
    (msgs || []).forEach(m => {
      if (!m || m.who !== 'bot' || m.typing) return;
      if (m.card) {
        const c = m.card;
        if (c.head) out.push(c.head);
        if (c.ex) out.push(c.ex);   // 가정·예시 설명(예: '1주택으로 계산했어요')은 숫자보다 먼저 — 화면과 같은 조건으로 듣게
        (c.nums || []).slice(0, 3).forEach(n => { if (n && n.k && n.v != null) out.push(`${n.k} ${n.v}`); });
      } else if (m.t && m.t !== '…') out.push(m.t);
    });
    return out;
  }

  let VOICE = null, UTTER = null;
  function pickVoice() {
    if (!canSpeak()) return null;
    if (VOICE) return VOICE;
    const vs = root.speechSynthesis.getVoices() || [];
    VOICE = vs.find(v => /^ko(-|_)?KR/i.test(v.lang) && /google|yuna|sora|heami|female/i.test(v.name)) || vs.find(v => /^ko/i.test(v.lang)) || null;
    return VOICE;
  }
  /* 휴대폰 브라우저는 '누른 순간'에만 소리를 낼 수 있어서, 마이크 단추를 누를 때 빈 소리로 미리 열어 둠 */
  function unlock() {
    if (!canSpeak()) return;
    try { const u = new root.SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; root.speechSynthesis.speak(u); } catch (e) {}
  }
  function speak(text, onEnd) {
    if (!canSpeak() || !text) { if (onEnd) onEnd(); return false; }
    try {
      root.speechSynthesis.cancel();
      const u = new root.SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.02;
      const v = pickVoice(); if (v) u.voice = v;
      u.onend = u.onerror = () => { if (UTTER === u) UTTER = null; if (onEnd) onEnd(); };
      UTTER = u; root.speechSynthesis.speak(u);
      return true;
    } catch (e) { if (onEnd) onEnd(); return false; }
  }
  function stop() { try { if (canSpeak()) root.speechSynthesis.cancel(); } catch (e) {} UTTER = null; }
  function speaking() { return !!UTTER; }

  /* 한 번 듣기: 중간 글자는 onPart, 끝난 문장은 resolve. 오류는 쉬운 말로 reject */
  function listen(onPart) {
    return new Promise((resolve, reject) => {
      const R = Rec(); if (!R) { reject(new Error('이 브라우저는 말로 묻기를 지원하지 않아요. 글로 적어 주세요.')); return; }
      const r = new R(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
      let fin = '', done = false;
      r.onresult = e => {
        let part = '';
        for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else part += t; }
        if (onPart) onPart((fin + part).trim());
      };
      r.onerror = e => {
        if (done) return; done = true;
        const c = e && e.error;
        reject(new Error(c === 'not-allowed' || c === 'service-not-allowed' ? '마이크 사용을 허용해야 말로 물을 수 있어요. 브라우저 주소창 옆 설정에서 마이크를 허용해 주세요.'
          : c === 'no-speech' ? '말소리가 들리지 않았어요. 마이크 단추를 누르고 다시 말해 주세요.'
          : c === 'network' ? '인터넷 연결이 불안정해 말을 글자로 바꾸지 못했어요. 글로 적어 주세요.'
          : c === 'aborted' ? '' : '말을 알아듣지 못했어요. 다시 말하거나 글로 적어 주세요.'));
      };
      r.onend = () => { if (done) return; done = true; fin.trim() ? resolve(fin.trim()) : reject(new Error('말소리가 들리지 않았어요. 마이크 단추를 누르고 다시 말해 주세요.')); };
      listen.cur = r;
      try { r.start(); } catch (e) { done = true; reject(new Error('말로 묻기를 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.')); }
    });
  }
  function abort() { try { if (listen.cur) listen.cur.abort(); } catch (e) {} }

  const CSS = '.jv-mic{flex:none;width:48px;min-height:48px;border-radius:12px;border:1.5px solid #c9d8f5;background:#fff;color:#1f5fd6;font:inherit;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}'
    + '.jv-mic svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}'
    + '.jv-mic.on{background:#1f5fd6;color:#fff;border-color:#1f5fd6;animation:jvp 1.2s infinite}@keyframes jvp{50%{box-shadow:0 0 0 6px rgba(31,95,214,.18)}}'
    + '.jv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px;font-size:13px;color:var(--sub2,#5b6470)}'
    + '.jv-seg{display:inline-flex;border:1px solid #d1d6db;border-radius:999px;overflow:hidden}.jv-seg button{font:inherit;font-size:13px;font-weight:700;min-height:36px;padding:0 12px;border:0;background:#fff;color:#4e5968;cursor:pointer}'
    + '.jv-seg button[aria-pressed="true"]{background:#eaf1ff;color:#1f5fd6}'
    + '.jv-stop{font:inherit;font-size:13px;font-weight:700;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #d1d6db;background:#fff;cursor:pointer}'
    + '.jv-note{flex-basis:100%;font-size:12.5px;line-height:1.5;color:var(--sub2,#6b7684)}.jv-msg{flex-basis:100%;font-size:13.5px;color:#c2410c;font-weight:700}.jv-msg:empty{display:none}'
    + '@media (prefers-color-scheme:dark){.jv-mic,.jv-seg button,.jv-stop{background:#1b1f27;color:#9cbcff;border-color:#33456b}.jv-seg button[aria-pressed="true"]{background:#22324f}}';
  function css(doc) { if (doc.getElementById('jvCss')) return; const s = doc.createElement('style'); s.id = 'jvCss'; s.textContent = CSS; doc.head.appendChild(s); }
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';

  /* 입력칸 옆에 마이크 + 아래에 '답 방식' 고르기. onVoice(text) 는 기존 보내기와 같게 처리하고, 답을 읽힐 문장을 돌려주면(Promise 가능) 읽어 줌 */
  function attach(o) {
    const doc = o.doc || root.document; if (!doc || !o.form || !o.input) return null;
    if (!enabled() || !canListen()) return null;
    css(doc);
    const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'jv-mic'; btn.setAttribute('aria-label', '말로 묻기'); btn.innerHTML = MIC;
    const sub = o.form.querySelector('button[type="submit"]'); o.form.insertBefore(btn, sub || null);
    const bar = doc.createElement('div'); bar.className = 'jv-bar';
    bar.innerHTML = `<span>말로 물으면</span><span class="jv-seg" role="group" aria-label="답 방식"><button type="button" data-m="both">소리+글로 답하기</button><button type="button" data-m="text">글로만 답하기</button></span>${canSpeak() ? '<button type="button" class="jv-stop" hidden>소리 멈추기</button>' : ''}<span class="jv-msg" role="status" aria-live="polite"></span>${ls.get(NK) ? '' : `<span class="jv-note">${NOTICE}</span>`}`;
    (o.barAfter || o.form).insertAdjacentElement('afterend', bar);
    const seg = bar.querySelectorAll('[data-m]'), stopB = bar.querySelector('.jv-stop'), msg = bar.querySelector('.jv-msg');
    if (!canSpeak()) { seg[0].disabled = true; seg[0].title = '이 브라우저는 소리로 읽기를 지원하지 않아요'; }
    const paintMode = () => seg.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === (canSpeak() ? mode() : 'text'))));
    paintMode();
    seg.forEach(b => b.addEventListener('click', () => { setMode(b.dataset.m); paintMode(); if (stopB) stopB.hidden = true; }));
    if (stopB) stopB.addEventListener('click', () => { stop(); stopB.hidden = true; });
    let busy = false, REQ = 0;
    btn.addEventListener('click', async () => {
      if (busy) { abort(); return; }
      stop(); msg.textContent = ''; const my = ++REQ;
      if (mode() === 'both') unlock();
      ls.set(NK, '1');
      busy = true; btn.classList.add('on'); btn.setAttribute('aria-label', '듣는 중 — 누르면 멈춰요');
      const ph = o.input.placeholder; o.input.placeholder = '듣고 있어요… 말씀해 주세요';
      let text = '';
      try { text = await listen(t => { o.input.value = t; }); }
      catch (e) { msg.textContent = e.message || ''; }
      busy = false; btn.classList.remove('on'); btn.setAttribute('aria-label', '말로 묻기'); o.input.placeholder = ph;
      if (!text) return;
      o.input.value = text;
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'voice_ask', from: o.from || '', mode: mode() }); } catch (e) {}
      let say = null;
      try { say = await o.onVoice(text); } catch (e) { say = null; }
      speakFor(my, say);   // 기다리는 사이 화면을 숨겼거나 새로 물었으면 지난 답은 읽지 않음
    });
    /* 화면을 떠나거나 숨기면 소리 멈춤 */
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) { REQ++; stop(); if (stopB) stopB.hidden = true; } });
    /* 다른 경로(후보 단추로 고른 뒤 등)에서 읽을 때도 같은 규칙: begin() 으로 요청 번호를 받고, speakFor(번호, 문장) 은
       그사이 새 요청·화면 숨김이 있었거나 '글만' 이면 읽지 않고, 읽는 동안 '소리 멈추기' 단추를 보여 줌 */
    function begin() { return ++REQ; }
    function speakFor(tok, said) {
      if (tok !== REQ || doc.hidden || mode() !== 'both' || !said) return false;
      const t = toSpeech(said); if (!t) return false;
      const ok = speak(t, () => { if (stopB) stopB.hidden = true; }); if (ok && stopB) stopB.hidden = false;
      return ok;
    }
    return { btn, bar, begin, speakFor };
  }

  const API = { NOTICE, enabled, canListen, canSpeak, mode, setMode, toSpeech, fromChat, speak, stop, speaking, listen, abort, unlock, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_VOICE = API;
})(typeof self !== 'undefined' ? self : this);
