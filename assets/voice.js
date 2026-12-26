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
  const MK = 'jdjVoiceMode', NK = 'jdjVoiceNote', PV = 'jdjPvVoice', OK = 'jdjVoiceOk';
  const UNSUP = '이 브라우저는 말로 묻기를 지원하지 않아요. 크롬(Chrome)·삼성 인터넷·사파리 최신판에서 열거나, 휴대폰 키보드의 마이크 단추로 말해 글자로 넣어 주세요.';
  const DENIED = '마이크 사용이 막혀 있어요. 주소창 왼쪽 자물쇠(또는 ⓘ) 단추 → 권한 → 마이크를 \'허용\'으로 바꾼 뒤 다시 눌러 주세요. 글로 적어 물어도 돼요.';
  const NOTICE = '말한 내용은 글자로 바꾸려고 쓰시는 브라우저 회사(구글·애플 등) 서버를 거칠 수 있어요. 집예보는 목소리를 받거나 저장하지 않아요.';
  /* 처음 말로 묻기 전 안내·동의(대표 지시 2026-12-02). 실제 처리와 같은 내용만 — 엔진 docs/legal/2026-12-02-voice-ai-privacy.md 표와 일치.
     판(VER)을 올리면 이미 동의한 분께도 다시 보여 줌. 동의 기록은 이 기기에만(서버로 보내지 않음) */
  /* 12/25 #654 개인정보 처리 경로 전수 점검: 안내 내용이 실제 처리(외부 AI 전달)에 맞게 바뀌어 판을 올림 → 이미 동의한 분께도 새 안내를 한 번만 다시 보여 줌.
     동의는 안내 종류별로 기억: 외부 AI 안내(홈·내 비서)에 동의하면 '판|ext' — 길잡이·단지 찾기(기기 안 계산) 안내도 함께 덮음.
     길잡이에서만 동의한 분이 홈·내 비서에서 처음 말로 물으면 외부 AI 안내를 한 번 더 보여 줌(전달 범위가 넓어서). 그 뒤로는 다시 묻지 않음 */
  const CONSENT_VER = '2026-12-25';
  /* 12/25 대표 승인(21:34·21:36 — ChatGPT #654 댓글 #13 기준): 고지는 예전 길잡이 스위치(AI_ENABLED — 지금 꺼짐)가 아니라 실제 경로로 고름.
     내 비서로 가는 말(홈 질문창 home2·내 비서 asst)은 config LLM_PUBLIC·ASSISTANT_LLM(외부 AI 켜짐)이면 OpenAI·중계 서버 전달 안내 —
     표현은 개인정보처리방침 #asstai(내 비서 AI 상담 — 처리 위탁과 국외 이전)와 내 비서 화면의 외부 AI 안내 그대로. 예전 'Anthropic·어려운 질문만' 문구는 지움 */
  function extAI(from) {
    const S = root.JDJ_SITE || {};
    return S.LLM_PUBLIC === true && !!S.ASSISTANT_LLM && S.ASSISTANT_LLM !== 'off' && /^(home\d|asst)$/.test(String(from || ''));
  }
  function consentItems(ext) {
    return [
      ['목소리', '말한 소리는 쓰시는 브라우저(크롬은 Google, 사파리는 Apple)의 음성 인식이 글자로 바꿔요. 이때 그 회사 서버를 거칠 수 있어요. 집예보는 목소리를 받지도 저장하지도 않아요.'],
      ext ? ['바뀐 글(질문)', '답을 만들기 위해 말한 질문(글자로 바뀐 것)과 바로 앞 대화 몇 줄, 계산 도구 결과(단지 이름·실거래 숫자 등 공개 자료)가 외부 AI(OpenAI, L.L.C., 미국)로 전달돼요. 사진·PDF 첨부는 이 기기 안에서만 읽고 외부 AI로 보내지 않아요. 중계 서버(Google Apps Script·Cloudflare Workers)는 전달만 하고 질문·답 글은 저장하지 않아요. 보내기 전에 전화번호·주민등록번호·이메일·상세 주소·동 호수처럼 보이는 말을 가리지만 모두 지우지는 못하니 개인정보는 말하지 말아 주세요(문장 속 금액 같은 값은 그대로 갈 수 있어요).']
        : ['바뀐 글(질문)', '계산은 이 기기 안에서 해요. 집예보가 알아듣지 못한 질문만 전화번호·주소·이름처럼 보이는 말을 가리거나 빼고 서비스 개선용으로 90일 보관하고 지워요(모두 걸러 내지는 못하니 개인정보는 말하지 말아 주세요).'],
      ext ? ['대화 기록', '대화 내용은 이 기기에 저장돼요. ‘대화 기록 계정 저장’에 동의한 회원만 계정에도 보관돼요.']
        : ['대화 기록', '길잡이 대화 내용은 이 기기에만 저장되고, 말한 날부터 30일이 지난 줄은 지워져요. [처음부터]를 누르면 바로 지워져요.'],
      ['소리로 읽기', '답을 읽는 소리는 가능하면 이 기기 안에서 만들어요(기기에 한국어 목소리가 없으면 브라우저 회사 서버를 거칠 수 있어요). 조용한 곳에서는 \'글로만 답하기\'를 고르세요.']
    ];
  }
  let OK_MEM = false;
  /* ext: 이번 안내가 외부 AI 안내인지. 메모리 기억(OK_MEM)도 종류별 — 기기 저장이 막힌 브라우저에서도 같은 규칙 */
  function consented(ext) { const v = OK_MEM || ls.get(OK); return v === CONSENT_VER + '|ext' || (!ext && v === CONSENT_VER); }
  function setConsent(ext) { const v = CONSENT_VER + (ext ? '|ext' : ''); if (consented(true)) return; OK_MEM = v; ls.set(OK, v); }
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
    /* 이 기기 안에서 만드는 목소리(localService) 먼저 — 읽는 글이 브라우저 회사 서버로 가지 않게(개인정보 최소화). 없으면 브라우저 목소리 */
    const ko = vs.filter(v => /^ko/i.test(v.lang));
    VOICE = ko.find(v => v.localService) || ko.find(v => /^ko(-|_)?KR/i.test(v.lang) && /google|yuna|sora|heami|female/i.test(v.name)) || ko[0] || null;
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

  /* 말 듣기(대표 12/25 20:04 '가평에 전원주택 지을려면 얼마정도 필요해?' 가 '가평에.' 만 들어가고 바로 보내지던 오류 → 20:12 대표 결정):
     예전엔 continuous=false 라 브라우저가 첫 쉼(0.5초 안팎)에서 듣기를 끝내고, 그 조각을 바로 보냈음(홈이면 내 비서로 바로 넘어가 화면이 튕김).
     이제는 ChatGPT·Claude 음성처럼 이용자가 끝낼 때까지 계속 들어요 — 쉬어도 끝내지 않음.
     브라우저가 스스로 끝내면(onend — 휴대폰 크롬은 쉼·말 없음에서 자주 끝냄) 이용자가 끝내기 전까지 바로 다시 시작하고, 앞에서 들은 글은 이어 붙여요.
     끝내는 방법: ctl.stop()(글 남김) · ctl.cancel()(글 버림). 안전 한도 MAX_MS(3분).
     안드로이드는 같은 말을 누적해 여러 번 돌려주기도 해서, 앞 결과를 포함하는 결과는 하나로 합쳐 같은 말이 두 번 붙지 않게 해요. */
  const MAX_MS = 180000, MAX_RESTART = 400;
  const norm = t => String(t || '').replace(/[\s.,!?·]+/g, '');
  function joinFinals(arr) {
    const out = [];
    arr.forEach(t => {
      t = String(t || '').replace(/\s+/g, ' ').trim(); if (!t) return;
      const p = out[out.length - 1], np = norm(p), nt = norm(t);
      if (p && nt.indexOf(np) === 0) out[out.length - 1] = t;          // 새 결과가 앞 결과를 포함(누적) → 바꿔 끼움
      else if (p && np.indexOf(nt) === 0) return;                       // 이미 들은 말의 반복
      else if (p && nt.length >= 4 && np.slice(-nt.length) === nt) return;   // 끝말 그대로 다시 들어옴
      else out.push(t);
    });
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }
  function listen(onPart, opt) {
    opt = opt || {};
    let ctl = null;
    const p = new Promise((resolve, reject) => {
      const R = Rec(); if (!R) { reject(new Error(UNSUP)); return; }
      let done = false, ended = false, cancel = false, restarts = 0, r = null, guard = 0;
      const t0 = Date.now();
      const prev = [];          // 앞 세션(다시 듣기 전)에서 들은 말
      let cur = [], part = '';  // 이번 세션의 끝난 말·아직 듣는 말
      const text = () => joinFinals(prev.concat(cur, part ? [part] : []));
      const finish = () => {
        if (done) return; done = true; clearTimeout(guard); listen.cur = null; listen.ctl = null;
        if (cancel) { reject(new Error('')); return; }
        const t = text(); t ? resolve(t) : reject(new Error('말소리가 들리지 않았어요. 마이크 단추를 누르고 다시 말해 주세요.'));
      };
      const start = () => {
        r = new R(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = true;
        cur = []; part = '';
        r.onresult = e => {
          const fin = []; let pp = '';
          for (let i = 0; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (e.results[i].isFinal) fin.push(x); else pp += x; }
          cur = fin; part = pp.trim();
          if (onPart && !done) onPart(text());
        };
        r.onerror = e => {
          const c = e && e.error;
          if (c === 'not-allowed' || c === 'service-not-allowed' || c === 'audio-capture') {
            /* 아이폰 사파리: 이어 듣기(다시 시작)는 누름 없이 막힐 수 있음('not-allowed'·'service-not-allowed') — 이미 들은 말이 있으면 버리지 않고 거기서 끝(글은 입력칸에 남음) */
            if (restarts > 0 || text()) { ended = true; return; }
            if (done) return; done = true; ended = true; listen.cur = null; listen.ctl = null;
            reject(new Error(c === 'audio-capture' ? '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인하거나 글로 적어 주세요.' : DENIED));
          }
          /* no-speech·network·aborted 등은 onend 에서 다시 듣기(이용자가 끝내기 전까지) */
        };
        r.onend = () => {
          if (done) return;
          prev.push.apply(prev, cur.concat(part ? [part] : [])); cur = []; part = '';
          if (!ended && Date.now() - t0 < MAX_MS && restarts < MAX_RESTART) { restarts++; try { start(); return; } catch (e) {} }
          finish();
        };
        listen.cur = r;
        r.start();
      };
      const end = c => { if (done) return; ended = true; cancel = !!c; try { c ? r.abort() : r.stop(); } catch (e) {} clearTimeout(guard); guard = setTimeout(finish, 1200); };
      ctl = listen.ctl = { stop: () => end(false), cancel: () => end(true), text };
      try { start(); } catch (e) { done = true; reject(new Error('말로 묻기를 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.')); }
    });
    p.ctl = ctl;
    return p;
  }
  /* 마이크를 다시 누르면: 들은 말은 남기고 듣기만 끝냄 */
  function stopListen() { if (listen.ctl) listen.ctl.stop(); }
  function cancelListen() { if (listen.ctl) listen.ctl.cancel(); }
  function abort() { cancelListen(); try { if (listen.cur) listen.cur.abort(); } catch (e) {} }

  /* 누르는 칸 44px 이상(사이트 화면 자동 점검 12/10 05:45Z — '소리+글로 답하기'·'글로만 답하기'·'읽기 멈추기'가 36px) */
  const CSS = '.jv-mic{flex:none;width:48px;min-height:48px;border-radius:12px;border:1.5px solid #c9d8f5;background:#fff;color:#1f5fd6;font:inherit;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}'
    + '.jv-mic svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}'
    + '.jv-mic.off{opacity:.55}.jv-mic.on{background:#1f5fd6;color:#fff;border-color:#1f5fd6;animation:jvp 1.2s infinite}@keyframes jvp{50%{box-shadow:0 0 0 6px rgba(31,95,214,.18)}}'
    + '.jv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:8px;font-size:13px;color:var(--sub2,#5b6470)}'
    + '.jv-seg{display:inline-flex;border:1px solid #d1d6db;border-radius:999px;overflow:hidden}.jv-seg button{font:inherit;font-size:13px;font-weight:700;min-height:44px;padding:0 12px;border:0;background:#fff;color:#4e5968;cursor:pointer}'
    + '.jv-seg button[aria-pressed="true"]{background:#eaf1ff;color:#1f5fd6}'
    + '.jv-stop{font:inherit;font-size:13px;font-weight:700;min-height:44px;padding:0 12px;border-radius:999px;border:1px solid #d1d6db;background:#fff;cursor:pointer}'
    + '.jv-ok{margin-top:8px;padding:14px 16px;border-radius:14px;border:1.5px solid #c9d8f5;background:#fff;font-size:14px;line-height:1.55;color:#333}.jv-ok b{display:block;font-size:15.5px;margin-bottom:6px}'
    + '.jv-ok ul{margin:0;padding-left:18px}.jv-ok li{margin:4px 0}.jv-ok-s{font-size:12.5px;color:#6b7684;margin:8px 0 0}.jv-ok-b{display:flex;gap:8px;margin-top:10px}'
    + '.jv-ok-b button{font:inherit;font-weight:800;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #d1d6db;background:#fff;cursor:pointer}.jv-ok-b button[data-ok="1"]{background:#1f5fd6;color:#fff;border-color:#1f5fd6}'
    
    + '.jv-live{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:8px 10px;border-radius:12px;background:#eaf1ff;color:#1f3f8a;font-size:13.5px;font-weight:700}.jv-live[hidden]{display:none}.jv-lt{flex:1 1 160px;min-width:0}.jv-dot{width:10px;height:10px;border-radius:50%;background:#e5484d;flex:none;animation:jvp2 1s infinite}@keyframes jvp2{50%{opacity:.35}}.jv-send,.jv-cancel{font:inherit;font-size:14px;font-weight:800;min-height:44px;min-width:64px;padding:0 14px;border-radius:12px;cursor:pointer}.jv-send{border:0;background:#1f5fd6;color:#fff}.jv-cancel{border:1px solid #c9d8f5;background:#fff;color:#4e5968}@media(max-width:480px){.jv-swap.jv-st-empty>button[type=submit],.jv-swap.jv-st-busy>button[type=submit],.jv-swap.jv-st-text>.jv-mic{display:none!important}.jv-swap>.jv-mic,.jv-swap>button[type=submit]{width:64px!important;min-width:64px!important;padding:0!important;min-height:44px;border-radius:22px;flex:none}}.jv-in{flex-basis:100%;order:9;margin-top:2px}.jv-in:not(.act){display:none}.jv-in .jv-ok{flex-basis:100%}.jv-in .jv-lab{display:none}.jv-more{font:inherit;font-size:13.5px;font-weight:800;min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid #c9d8f5;background:#fff;color:#1f5fd6;cursor:pointer}.jv-more[hidden]{display:none}.jv-note{flex-basis:100%;font-size:12.5px;line-height:1.5;color:var(--sub2,#6b7684)}.jv-msg{flex-basis:100%;font-size:13.5px;color:#c2410c;font-weight:700}.jv-msg:empty{display:none}';
  function css(doc) { if (doc.getElementById('jvCss')) return; const s = doc.createElement('style'); s.id = 'jvCss'; s.textContent = CSS; doc.head.appendChild(s); }
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';

  /* 입력칸 옆에 마이크 + 아래에 '답 방식' 고르기(홈·내 비서·길잡이·단지 찾기 공용 — 대표 12/25 20:12 결정).
     - 마이크를 누르면 이용자가 끝낼 때까지 계속 들어요(쉬어도 끝내지 않음). 들리는 대로 입력칸에 바로 보여 줌(중간 글 포함).
     - 듣는 동안 [보내기]·[취소]: [보내기] = 듣기를 끝내고 그 글을 바로 보냄(금액 오인 후보가 있으면 수정 확인 먼저) · [취소] = 듣기를 끝내고 글을 지움.
     - 마이크를 다시 누르면 듣기만 멈추고 글은 입력칸에 남김 → 고친 뒤 원래 [보내기]로 보냄. 이용자가 누르기 전에는 절대 자동으로 보내지 않음.
     - 보낼 때 onVoice(text) 가 기존 보내기와 같게 처리하고, 답을 읽힐 문장을 돌려주면(Promise 가능) 읽어 줌.
     - 브라우저가 말로 묻기를 지원하지 않으면 o.showUnsupported 일 때 마이크는 두되 누르면 쉬운 안내만.
     - 화면이 튕기지 않게: 누를 때·안내를 띄울 때 스크롤하지 않고(preventScroll), 휴대폰에선 입력칸에 커서를 두지 않음(키보드가 올라와 밀리지 않게).
     - o.barInside: 상태 줄을 입력줄 안에(내 비서 — 휴대폰은 입력줄이 화면 아래 고정이라 바깥에 두면 안 보임), 휴대폰 좁은 화면에선 마이크와 [보내기]가 한 자리를 번갈아 씀 */
  /* 금액을 잘못 받아 적은 듯하면 멋대로 바꾸지 않고 이용자에게 수정 후보만 보여 줌(calc #698).
     부동산·금액 문맥 및 뒤 단어가 맞을 때만. 이름(이옥빌딩 등)이나 보통 글은 건드리지 않음. */
  function moneySpeechHint(t) {
    t = String(t || '');
    if (!/(매매|매수|매도|살\s*수|사려|사고|팔려|전세|월세|보증금|예산|가격|오피스텔|아파트|빌라|상가|건물|토지|주택)/.test(t)) return null;
    const m = /(^|[\s,，])((?:일|이|삼|사|오|육|칠|팔|구|십|[1-9]\d*)\s*옥)(?=\s*(?:원|으로|로|이하|미만|정도|짜리|에(?=\s|$)|까지|[.,!?]|$))/.exec(t);
    if (!m) return null;
    const a = m[2].replace(/\s|옥/g, ''), n = ({일:1,이:2,삼:3,사:4,오:5,육:6,칠:7,팔:8,구:9,십:10})[a] || a;
    const from = m.index + m[1].length, replacement = n + '억';
    return { word: m[2], replacement, corrected: t.slice(0, from) + replacement + t.slice(from + m[2].length) };
  }
  function attach(o) {
    const doc = o.doc || root.document; if (!doc || !o.form || !o.input) return null;
    if (!enabled()) return null;
    const can = canListen();
    if (!can && !o.showUnsupported) return null;
    css(doc);
    const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'jv-mic'; btn.setAttribute('aria-label', '말로 묻기'); btn.title = '말로 묻기'; btn.innerHTML = MIC;
    const sub = o.form.querySelector('button[type="submit"]'); o.form.insertBefore(btn, sub || null);
    const bar = doc.createElement('div'); bar.className = 'jv-bar';
    bar.innerHTML = '<div class="jv-live" hidden><span class="jv-dot" aria-hidden="true"></span><span class="jv-lt">듣고 있어요… 말을 다 하면 [보내기]를 눌러 주세요</span><button type="button" class="jv-send">보내기</button><button type="button" class="jv-cancel">취소</button></div>'
      + (can ? `<span class="jv-lab">말로 물으면</span><span class="jv-seg" role="group" aria-label="답 방식"><button type="button" data-m="both">소리+글로 답하기</button><button type="button" data-m="text">글로만 답하기</button></span>${canSpeak() ? '<button type="button" class="jv-stop" hidden>소리 멈추기</button>' : ''}` : '')
      + '<span class="jv-msg" role="status" aria-live="polite"></span>' + (can ? '<button type="button" class="jv-more" hidden>이어서 말하기</button><button type="button" class="jv-more jv-fix" hidden>금액 수정</button>' : '');
    if (o.barInside) { bar.classList.add('jv-in'); o.form.appendChild(bar); } else (o.barAfter || o.form).insertAdjacentElement('afterend', bar);
    const q = s => bar.querySelector(s);
    const seg = bar.querySelectorAll('[data-m]'), stopB = q('.jv-stop'), msg0 = q('.jv-msg'), live = q('.jv-live'), sendB = q('.jv-send'), cancelB = q('.jv-cancel'), moreB = q('.jv-more'), fixB = q('.jv-fix');
    let used = false, busy = false, REQ = 0, PEND = 0, AFTER = null, USTOP = 0;   // PEND: 말로 넣은 글이 입력칸에 있고 아직 안 보냄 · AFTER: 듣기가 끝나면 할 일(send)
    const cl = (el, k, on) => { if (!el || !el.classList) return; if (on) el.classList.add(k); else el.classList.remove(k); };
    const paintBar = () => cl(bar, 'act', !!(msg0 && msg0.textContent) || used || busy || (ask && !ask.hidden));
    const msg = { set textContent(t) { if (msg0) msg0.textContent = t; paintBar(); }, get textContent() { return msg0 ? msg0.textContent : ''; } };
    const swap = !!o.barInside;
    const paintSwap = () => { if (!swap) return; ['jv-st-empty', 'jv-st-busy', 'jv-st-text'].forEach(k => cl(o.form, k, false)); cl(o.form, busy ? 'jv-st-busy' : String(o.input.value || '').trim() ? 'jv-st-text' : 'jv-st-empty', true); };
    if (swap) { cl(o.form, 'jv-swap', true); if (o.input.addEventListener) o.input.addEventListener('input', paintSwap); }
    let ask = null;
    if (!can) {
      btn.classList.add('off');
      btn.addEventListener('click', () => { msg.textContent = UNSUP; });
      paintSwap();
      return { btn, bar, begin: () => 0, speakFor: () => false };
    }
    if (!canSpeak() && seg[0]) { seg[0].disabled = true; seg[0].title = '이 브라우저는 소리로 읽기를 지원하지 않아요'; }
    const paintMode = () => seg.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === (canSpeak() ? mode() : 'text'))));
    paintMode();
    seg.forEach(b => b.addEventListener('click', () => { setMode(b.dataset.m); paintMode(); if (stopB) stopB.hidden = true; }));
    if (stopB) stopB.addEventListener('click', () => { stop(); stopB.hidden = true; });
    /* 처음 한 번: 안내를 보여 주고 [동의하고 말로 묻기]를 눌러야 시작(동의 단추를 누른 순간 바로 듣기 시작) */
    ask = doc.createElement('div'); ask.className = 'jv-ok'; ask.hidden = true; ask.setAttribute('role', 'dialog'); ask.setAttribute('aria-label', '말로 묻기 전 안내');
    if (o.barInside) bar.appendChild(ask); else bar.insertAdjacentElement('afterend', ask);
    function showConsent() {
      const ext = extAI(o.from);
      ask.innerHTML = '<b>말로 묻기 전에 알려 드려요</b><ul>' + consentItems(ext).map(x => `<li><strong>${x[0]}</strong> ${x[1]}</li>`).join('') + '</ul>'
        + `<p class="jv-ok-s">동의하지 않아도 글로 적어 물으면 똑같이 쓸 수 있어요. <a href="${o.base || ''}privacy/${ext ? '#asstai' : '#voice'}">개인정보처리방침 자세히</a></p>`
        + '<div class="jv-ok-b"><button type="button" data-ok="1">동의하고 말로 묻기</button><button type="button" data-ok="0">다음에</button></div>';
      ask.hidden = false; paintBar();
      const y = ask.querySelector('[data-ok="1"]'); if (y && y.focus) try { y.focus({ preventScroll: true }); } catch (e) { y.focus(); }
    }
    ask.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-ok]'); if (!b) return;
      ask.hidden = true; paintBar();
      if (b.dataset.ok === '1') { setConsent(extAI(o.from)); if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'voice_consent', from: o.from || '' }); } catch (e2) {} btn.click(); }
      else { msg.textContent = '글로 적어 물어보셔도 돼요.'; }
    });
    const coarse = () => !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    const setBusy = on => {
      busy = on; cl(btn, 'on', on); if (live) live.hidden = !on;
      btn.setAttribute('aria-label', on ? '듣는 중 — 누르면 듣기를 멈춰요(글은 남아요)' : '말로 묻기'); btn.title = on ? '듣기 멈추기' : '말로 묻기';
      paintSwap(); paintBar();
    };
    const paintHint = () => {
      const h = !busy && PEND ? moneySpeechHint(o.input.value) : null;
      if (fixB) { fixB.hidden = !h; if (h) fixB.textContent = h.word + ' → ' + h.replacement + ' 수정'; }
      if (h) msg.textContent = '금액을 잘못 들었을 수 있어요. 확인한 뒤 보내 주세요.';
      return h;
    };
    if (fixB) fixB.addEventListener('click', () => {
      const h = moneySpeechHint(o.input.value); if (!h || busy || !PEND) return;
      o.input.value = h.corrected; msg.textContent = '금액을 수정했어요. 확인 후 [보내기]를 눌러 주세요.';
      paintHint(); paintSwap();
    });
    /* 보내기: 말로 넣은 글이면 onVoice 로(기존 보내기와 같은 처리 + 답 읽기) */
    async function sendVoice(v) {
      v = String(v || '').trim(); PEND = 0; if (moreB) moreB.hidden = true; if (fixB) fixB.hidden = true; msg.textContent = '';
      if (!v) return;
      const my = ++REQ;
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'voice_ask', from: o.from || '', mode: mode() }); } catch (e) {}
      let say = null;
      try { say = await o.onVoice(v); } catch (e2) { say = null; }
      paintSwap();
      speakFor(my, say);   // 기다리는 사이 화면을 숨겼거나 새로 물었으면 지난 답은 읽지 않음
    }
    btn.addEventListener('click', async e => {
      if (e && e.preventDefault) e.preventDefault();
      if (busy) { AFTER = null; USTOP = 1; stopListen(); return; }      // 다시 누르면 듣기만 멈춤 — 글은 입력칸에 남김
      if (!consented(extAI(o.from))) { showConsent(); return; }
      const pend0 = PEND; stop(); PEND = 0; AFTER = null; USTOP = 0; if (moreB) moreB.hidden = true; if (fixB) fixB.hidden = true; msg.textContent = '';
      if (mode() === 'both') unlock();
      ls.set(NK, '1');
      used = true; setBusy(true);
      const before = String(o.input.value || '').trim();
      const ph = o.input.placeholder; o.input.placeholder = '듣고 있어요… 말씀해 주세요';
      const put = t => { o.input.value = (before ? before + ' ' : '') + t; paintSwap(); };
      let text = '', cancelled = false;
      try { text = await listen(put); }
      catch (err) { const m = err && err.message || ''; if (!m) cancelled = true; else if (AFTER !== 'cancel') msg.textContent = m; }
      o.input.placeholder = ph;
      const act = AFTER; AFTER = null;
      setBusy(false);
      if (cancelled || act === 'cancel') { o.input.value = before; PEND = 0; paintSwap(); msg.textContent = act === 'cancel' ? '말한 내용을 지웠어요.' : ''; return; }
      if (!text && act === 'send' && before) { o.input.value = before; PEND = 1; if (paintHint()) { if (moreB) moreB.hidden = false; paintSwap(); return; } msg.textContent = ''; if (typeof o.onVoice === 'function') sendVoice(before); else { PEND = 0; try { if (o.form.requestSubmit) o.form.requestSubmit(); } catch (e2) {} } return; }   // 이어 말하다 새 말 없이 [보내기] → 앞 글 그대로 보냄
      if (!text) { o.input.value = before; PEND = before ? pend0 : 0; if (before && moreB && pend0) moreB.hidden = false; if (paintHint()) { paintSwap(); return; } if (before && !USTOP) msg.textContent = '새로 들린 말이 없어요. 다 됐으면 [보내기]를 눌러 주세요.'; paintSwap(); return; }
      put(text);
      PEND = 1;
      if (paintHint()) { if (moreB) moreB.hidden = false; paintSwap(); return; } // 의심 금액은 전송 요청이 있어도 먼저 확인
      if (act === 'send') { const v = o.input.value; if (typeof o.onVoice === 'function') { sendVoice(v); } else { PEND = 0; try { o.form.requestSubmit ? o.form.requestSubmit() : null; } catch (e2) {} } return; }
      PEND = 1; if (moreB) moreB.hidden = false;
      /* 이용자가 멈추지 않았는데 끝남 = 브라우저가 이어 듣기를 막음(아이폰 사파리 등) — 글은 남기고 [이어서 말하기]로 다시 누르게 */
      msg.textContent = USTOP ? '듣기를 멈췄어요. 고칠 곳이 있으면 고친 뒤 [보내기]를 눌러 주세요.' : '말이 잠시 끊겨 듣기가 멈췄어요. 이어서 말하려면 [이어서 말하기]를, 다 됐으면 [보내기]를 눌러 주세요.';
      if (!coarse()) try { o.input.focus({ preventScroll: true }); const n = o.input.value.length; if (o.input.setSelectionRange) o.input.setSelectionRange(n, n); } catch (e3) {}
    });
    if (moreB) moreB.addEventListener('click', e => { if (e && e.preventDefault) e.preventDefault(); moreB.hidden = true; if (!busy) btn.click(); });
    if (sendB) sendB.addEventListener('click', e => { if (e && e.preventDefault) e.preventDefault(); if (!busy) return; AFTER = 'send'; USTOP = 1; stopListen(); });
    if (cancelB) cancelB.addEventListener('click', e => { if (e && e.preventDefault) e.preventDefault(); if (!busy) return; AFTER = 'cancel'; USTOP = 1; cancelListen(); });
    /* 입력칸을 비우면 말로 넣은 글이 아님 */
    if (o.input.addEventListener) o.input.addEventListener('input', () => {
      if (busy) return;
      const had = fixB && !fixB.hidden;
      if (!String(o.input.value || '').trim()) { PEND = 0; if (moreB) moreB.hidden = true; if (fixB) fixB.hidden = true; if (msg.textContent) msg.textContent = ''; }
      else if (!paintHint() && had) msg.textContent = '내용을 확인한 뒤 [보내기]를 눌러 주세요.';
    });
    /* 원래 [보내기]·Enter: 듣는 중이면 [보내기](듣기 끝내고 보냄)와 같게, 말로 넣은 글이면 onVoice 로. 다른 보내기 처리보다 먼저(capture) 받음 */
    o.form.addEventListener('submit', e => {
      if (busy) { e.preventDefault(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); AFTER = 'send'; stopListen(); return; }
      if (!PEND || typeof o.onVoice !== 'function') { setTimeout(paintSwap, 0); return; }
      const v = String(o.input.value || '').trim(); if (!v) { PEND = 0; return; }
      e.preventDefault(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      sendVoice(v);
    }, true);
    /* 화면을 떠나거나 숨기면 소리 멈춤·듣기 멈춤(글은 남김) */
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) { REQ++; stop(); if (busy) { AFTER = null; stopListen(); } if (stopB) stopB.hidden = true; } });
    /* 다른 경로(후보 단추로 고른 뒤 등)에서 읽을 때도 같은 규칙: begin() 으로 요청 번호를 받고, speakFor(번호, 문장) 은
       그사이 새 요청·화면 숨김이 있었거나 '글만' 이면 읽지 않고, 읽는 동안 '소리 멈추기' 단추를 보여 줌 */
    function begin() { return ++REQ; }
    function speakFor(tok, said) {
      if (tok !== REQ || doc.hidden || mode() !== 'both' || !said) return false;
      const t = toSpeech(said); if (!t) return false;
      const ok = speak(t, () => { if (stopB) stopB.hidden = true; }); if (ok && stopB) stopB.hidden = false;
      return ok;
    }
    paintSwap(); paintBar();
    return { btn, bar, begin, speakFor, paint: paintSwap };
  }

  const API = { NOTICE, CONSENT_VER, consentItems, extAI, consented, setConsent, enabled, canListen, canSpeak, mode, setMode, toSpeech, fromChat, speak, stop, speaking, listen, stopListen, cancelListen, joinFinals, abort, unlock, attach, moneySpeechHint, UNSUP, DENIED, MAX_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_VOICE = API;
})(typeof self !== 'undefined' ? self : this);
