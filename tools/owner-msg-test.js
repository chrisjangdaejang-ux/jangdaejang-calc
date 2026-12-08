/* 대표 전용 첫 아침 톡(engine #132 댓글 7502281856 원고) 시험 — node tools/owner-msg-test.js
   ① 원고 글자 완전 일치(정본 해시) ② 오늘 기록만 나눔(어제 이전 보존) ③ 한 번만 ④ 미리 보기 기기 아니면 안 보임 ⑤ XSS 안전 ⑥ 화면·알림 연결 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const OM = require('../assets/owner-msg.js');
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('실패: ' + n); } else console.log('통과: ' + n); };

const cfg = JSON.parse(R('assistant/owner-msg.json'));
const H = '28abe7e35c9df0956226d071ff35c41228a134990ee482753c16a8925a701fc1';   // '--- 원고 시작 ---'~'--- 원고 끝 ---' 사이 글(마지막 줄바꿈 제외)의 sha256
ok('원고 글자 완전 일치(정본 해시)', crypto.createHash('sha256').update(cfg.text).digest('hex') === H && cfg.text.length === 538);
ok('첫 줄·끝 줄 그대로', cfg.text.startsWith('대표님, 좋은 아침이에요! ☀️\n12월 8일 화요일') && cfg.text.endsWith('함께 알아봐 드릴게요.'));
ok('자료 모양·기간·출처', OM.valid(cfg) && cfg.id === 'owner-20261208-v1' && cfg.from === '2026-12-08' && cfg.to === '2026-12-08' && /7502281856/.test(cfg.src));
ok('선택 단추 2개(라벨·질문)', JSON.stringify(cfg.choices.map(c => c[0])) === JSON.stringify(['반포 청약 조건 알아보기', '쌍문동 실거래 비교하기']) && cfg.choices.every(c => c[1] && c[1].length > 5));

/* ③④ 보이는 조건 */
const mk = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const ls = mk();
ok('미리 보기 기기 아니면 안 보임', OM.active(cfg, '2026-12-08', false, ls) === false);
ok('기간 밖이면 안 보임', OM.active(cfg, '2026-12-09', true, ls) === false && OM.active(cfg, '2026-12-07', true, ls) === false);
ok('미리 보기 기기·오늘이면 보임', OM.active(cfg, '2026-12-08', true, ls) === true);
OM.markSeen(ls, cfg.id);
ok('한 번만(보인 뒤엔 다시 지우지 않음)', OM.active(cfg, '2026-12-08', true, ls) === false);
ok('망가진 자료는 안 보임', !OM.active({ id: '<x>', from: '2026-12-08', to: '2026-12-08', text: 'a' }, '2026-12-08', true, mk()) && !OM.active(null, '2026-12-08', true, mk()));

/* ② 오늘만 나눔 */
const dk = at => new Date(at + 9 * 3600e3).toISOString().slice(0, 10);
const t = s => Date.parse(s);
const log = [
  { who: 'me', t: '어제 질문', at: t('2026-12-07T10:00:00+09:00'), id: 'a' },
  { who: 'bot', t: '어제 답', at: t('2026-12-07T10:00:01+09:00'), id: 'b' },
  { who: 'bot', hello: 1, at: t('2026-12-08T07:40:00+09:00'), id: 'hello@2026-12-08' },
  { who: 'bot', am: { kind: 'hot', head: '반포' }, at: t('2026-12-08T07:40:01+09:00'), id: 'p:x' },
  { who: 'bot', more: [{ head: 'm1' }, { head: 'm2' }], ids: ['p:y', 'p:z'], at: t('2026-12-08T07:40:02+09:00'), id: 'more:1' },
  { who: 'me', t: '삼익세라믹 시세', at: t('2026-12-08T07:52:00+09:00'), id: 'c' },
  { who: 'bot', t: '삼익세라믹 답', at: t('2026-12-08T07:52:03+09:00'), id: 'd' }
];
const S = OM.split(log, '2026-12-08', dk);
ok('어제 이전 기록 보존', S.keep.map(m => m.id).join() === 'a,b');
ok('오늘 기록(07:52 대화 포함)만 지울 대상', S.today.map(m => m.id).join() === 'hello@2026-12-08,p:x,more:1,c,d');
const F = OM.fold(S.today);
ok('오늘 아침 소식만 접힌 묶음 재료(질문·답·인사 제외)', F.ids.join() === 'p:x,p:y,p:z' && F.more.length === 3);

/* ⑤ XSS */
const x = OM.html('<img src=x onerror=alert(1)> **<script>a</script>** "q" & \'s\'');
ok('XSS 안전(태그·따옴표 이스케이프, 굵게만 b)', !/<img|<script/.test(x) && x.includes('&lt;img') && x.includes('<b>&lt;script&gt;a&lt;/script&gt;</b>') && x.includes('&quot;q&quot;'));
ok('원고 굵게 2곳', (OM.html(cfg.text).match(/<b>/g) || []).length === 2 && OM.html(cfg.text).includes('<b>반포에 33억 원대 분양 아파트가 나와요.</b>'));

/* ⑥ 화면 연결 */
const P = R('assistant/index.html');
ok('화면이 owner-msg.js 를 불러옴', /<script src="\.\.\/assets\/owner-msg\.js\?v=1"><\/script>/.test(P));
ok('미리 보기 기기에서만 자료를 받음', P.includes("preview() ? J(SITE + 'assistant/owner-msg.json') : Promise.resolve(null)"));
ok('오늘 기록 백업 키 하나 후 지움', P.includes('LSO.setItem(OMX.BAK') && P.includes('CHAT.clear();') && OM.BAK === 'jdj_asst_om_bak');
ok('원고는 접지 않고 전체(더 보기 없음)', /if \(m\.om\) return row\('<div class="gb bot om" style="white-space:pre-line/.test(P));
ok('선택 단추는 누를 때만 질문', P.includes("closest('[data-omq]')") && P.includes('CHAT.send(String(oc[1]))'));
ok('아침 묶음은 원고 아래 접힌 한 줄로만', P.includes('omFold(oa, oi); rows = [];') && P.includes("omm: 1, more:"));
ok('첫 화면은 원고 시작 위치', P.includes("var h = (om && morningTarget(om.id)) || log.querySelector("));   // tools/asst-first-screen-test.js 가 규칙(다시 열어도 원고부터)을 자세히
ok('입력칸 문구 유지', P.includes("ph: '부동산, 무엇이든 물어보세요'"));
const SW = R('sw.js');
ok('알림 문장: 미리 보기 기기면 원고 첫 줄', SW.includes("ASST_URL + 'owner-msg.json'") && SW.includes("id: 'om:' + om.id"));
console.log(bad ? `\n실패 ${bad}개` : '\n모두 통과');
process.exit(bad ? 1 : 0);
