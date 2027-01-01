/* 마이크가 막혔을 때 안내: 브라우저는 주소창, 집예보 앱은 휴대폰 설정 + [휴대폰 설정 열기] — node tools/voice-app-test.js (앱에는 주소창이 없음) */
'use strict';
globalThis.self = globalThis;
const fs = require('fs'), path = require('path'), V = require('../assets/voice.js'), html = fs.readFileSync(path.join(__dirname, '..', 'assistant/index.html'), 'utf8');
let ok = 0, bad = 0; const t = (n, c, g) => { if (c) ok++; else { bad++; console.log('실패', n, JSON.stringify(g)); } };
const ask = async err => { globalThis.webkitSpeechRecognition = function () { this.start = () => { setTimeout(() => this.onerror({ error: err }), 0); }; this.stop = this.abort = () => {}; }; try { await V.listen(); return ''; } catch (e) { return e.message; } };
(async () => {
  for (const e of ['not-allowed', 'service-not-allowed']) {
    delete globalThis.ZyApp; const w = await ask(e); t(e + ' 브라우저: 지금처럼 주소창 안내', /주소창/.test(w) && !/휴대폰 설정 열기/.test(w), w);
    for (const p of ['android', 'ios']) { globalThis.ZyApp = { isApp: true, platform: p }; const a = await ask(e); t(e + ' 앱(' + p + '): 휴대폰 설정 안내 · 주소창 말 없음', !/주소창/.test(a) && /휴대폰 설정 열기/.test(a) && /마이크/.test(a), a); if (p === 'ios') t('아이폰은 음성 인식 허용도 함께', /음성 인식/.test(a), a); }
  }
  globalThis.ZyApp = { isApp: false }; t('앱이 아니면 브라우저 안내', /주소창/.test(await ask('not-allowed')));
  t('알림이 막혔을 때도 앱이면 휴대폰 설정으로', /if \(ZA\) WHY\.denied = '[^']*휴대폰 설정에서 이 앱의 알림[^']*'/.test(html) && /s\.perm === 'denied' \? ZA \? '[^']*휴대폰 설정/.test(html));
  t("서버가 앱 알림을 열기 전에는 '준비 중'", /var PUSH_OK = !\(ZPUSH && !ZA\.push\) && \(/.test(html));
  console.log('앱 마이크·알림 막힘 안내: ' + ok + ' 통과 · ' + bad + ' 실패'); process.exit(bad ? 1 : 0);
})();
