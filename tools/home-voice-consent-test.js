/* 홈 말로 묻기 개인정보 경계 시험(ChatGPT 12/23 05:33 #537 P0): node tools/home-voice-consent-test.js
   ① 홈(assets/home2.js)은 공용 JDJ_VOICE.attach 로만 마이크를 붙이고, listen()/abort() 를 직접 부르지 않음(따로 듣기·자동 전송 경로 없음)
   ② attach 동작: 스위치 꺼짐·미지원 브라우저 → 마이크 없음 / 동의 전 누르면 안내만, 듣기 0회·전송 0회 / [다음에] → 듣기 0회 / 동의 → 그때만 듣고 한 번 전송
   ③ 별도 동의 키를 만들지 않음(공용 jdj_voice_ok 하나) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.self = global;   // voice.js 는 브라우저 self 에 붙음
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('  실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); } }

const js = fs.readFileSync(path.join(ROOT, 'assets/home2.js'), 'utf8');
const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
check('① 홈은 공용 attach 로만 연결', /V\.attach\(\{ form: \$\('h2F'\), input: \$\('h2Q'\)/.test(code));
check('① 홈에서 listen()·abort() 직접 호출 없음', !/\.listen\(|\.abort\(/.test(code));
check('① 홈에 따로 만든 마이크 단추(h2Mic) 없음', !/h2Mic/.test(code));
check('③ 홈에 별도 동의 저장 키 없음', !/voice_ok|jdj_voice|setConsent/.test(code));

/* ---- ② attach 동작(작은 가짜 화면) ---- */
function el(tag) {
  const e = { tag, children: [], cls: new Set(), attrs: {}, dataset: {}, hidden: false, ev: {}, innerHTML: '', textContent: '', value: '', placeholder: '',
    classList: { add: c => e.cls.add(c), remove: c => e.cls.delete(c), contains: c => e.cls.has(c) },
    setAttribute: (k, v) => { e.attrs[k] = v; }, getAttribute: k => e.attrs[k],
    addEventListener: (k, f) => { (e.ev[k] = e.ev[k] || []).push(f); },
    insertBefore: (n) => { e.children.push(n); return n; }, appendChild: n => { e.children.push(n); return n; },
    insertAdjacentElement: (pos, n) => { e.after = n; return n; },
    querySelector: s => {
      if (s === 'button[type="submit"]') return null;
      if (s === '.jv-stop') return null;
      if (s === '.jv-msg') return e._msg || (e._msg = el('span'));
      if (s === '[data-ok="1"]') return null;
      return null;
    },
    querySelectorAll: () => [el('button'), el('button')].map((b, i) => { b.dataset.m = i ? 'text' : 'both'; return b; }),
    focus() {}
  };
  e.click = async () => { for (const f of e.ev.click || []) await f({ target: e }); };
  return e;
}
function run(opts) {
  delete require.cache[require.resolve('../assets/voice.js')];
  const store = Object.assign({}, opts.store || {});
  global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  global.JDJ_SITE = { VOICE_ENABLED: opts.enabled !== false };
  let listens = 0;
  if (opts.supported !== false) {
    global.SpeechRecognition = function () { this.start = () => { listens++; setTimeout(() => { this.onresult && this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: '잠실 시세' }], { isFinal: true })] }); this.onend && this.onend(); }, 0); }; this.abort = () => {}; this.stop = () => {}; };
  } else { delete global.SpeechRecognition; }
  delete global.webkitSpeechRecognition;
  const V = require('../assets/voice.js');
  const doc = { createElement: el, getElementById: () => null, head: el('head'), addEventListener() {}, hidden: false };
  const form = el('form'), input = el('input');
  const sent = [];
  const h = V.attach({ doc, form, input, from: 'home2', base: './', onVoice: t => { sent.push(t); return null; } });
  return { V, h, form, input, sent, store, listens: () => listens };
}
(async () => {
  {
    const r = run({ enabled: false });
    check('② 스위치 꺼짐 → 마이크 없음', r.h === null);
  }
  {
    const r = run({ supported: false });
    check('② 미지원 브라우저 → 마이크 없음', r.h === null);
  }
  {
    const r = run({});
    check('② 켜짐+지원 → 마이크 단추 있음', !!(r.h && r.h.btn));
    await r.h.btn.click();
    const ask = r.h.bar.after;
    check('② 동의 전 누름 → 안내만 보임', ask && ask.hidden === false && /말로 묻기 전에 알려 드려요/.test(ask.innerHTML));
    check('② 동의 전 → 듣기 0회 · 전송 0회', r.listens() === 0 && r.sent.length === 0, { l: r.listens(), s: r.sent });
    const no = el('button'); no.dataset.ok = '0'; no.closest = () => no;
    for (const f of ask.ev.click) await f({ target: no });
    check('② [다음에] → 듣기 0회 · 동의 저장 없음', r.listens() === 0 && r.sent.length === 0 && !r.V.consented());
    const yes = el('button'); yes.dataset.ok = '1'; yes.closest = () => yes;
    for (const f of ask.ev.click) await f({ target: yes });
    await new Promise(res => setTimeout(res, 60));
    /* 대표 12/25 20:12: 쉬어도 끝내지 않고 계속 듣기 · 이용자가 [보내기]를 누르기 전에는 자동 전송 없음 */
    check('② 동의 → 그때 듣기 시작, 들은 글은 입력칸에만(자동 전송 0회)', r.listens() >= 1 && r.sent.length === 0 && r.input.value === '잠실 시세', { l: r.listens(), s: r.sent, v: r.input.value });
    check('② 브라우저가 스스로 끝내도 계속 들음(다시 시작) · 같은 말 두 번 안 붙음', r.listens() >= 2 && r.input.value === '잠실 시세', { l: r.listens(), v: r.input.value });
    await r.h.btn.click();                                   // 마이크 다시 누름 → 듣기만 멈춤, 글 남김
    await new Promise(res => setTimeout(res, 1400));
    check('② 마이크 다시 누름 → 듣기 멈춤 · 글 남김 · 전송 0회', r.input.value === '잠실 시세' && r.sent.length === 0, { v: r.input.value, s: r.sent });
    const ev = { prevented: 0, preventDefault() { this.prevented++; }, stopImmediatePropagation() {} };
    for (const f of r.form.ev.submit || []) await f(ev);
    check('② [보내기] 누름 → 그때 한 번 전송', r.sent.length === 1 && r.sent[0] === '잠실 시세' && ev.prevented === 1, { s: r.sent });
    check('③ 동의는 공용 키 하나에만 저장', Object.keys(r.store).filter(k => /voice/.test(k)).every(k => k === 'jdj_voice_ok' || k === 'jdj_voice_mode' || k === 'jdj_voice_note' || !/ok/.test(k)), r.store);
  }
  console.log(`home-voice-consent: ${pass} 통과 · ${fail} 실패`);
  if (fail) process.exit(1);
})();
