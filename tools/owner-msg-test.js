/* 대표 전용 첫 아침 톡(engine #132 댓글 7534930842 원고) 시험 — node tools/owner-msg-test.js
   ① 원고 글자 완전 일치(정본 해시) ② 오늘 기록만 나눔(어제 이전 보존) ③ 한 번만 ④ 미리 보기 기기 아니면 안 보임 ⑤ XSS 안전 ⑥ 화면·알림 연결 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const OM = require('../assets/owner-msg.js');
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('실패: ' + n); } else console.log('통과: ' + n); };

const cfg = JSON.parse(R('assistant/owner-msg.json'));
const EXPECTED = "좋은 아침이에요, 대표님! ☀️\n12월 9일 수요일, 오늘 접수하는 청약과 내년 전세시장에 영향을 줄 중요한 소식을 챙겨봤어요.\n\n**계양신도시 카이브 유보라, 무순위 366가구 접수**\nAC3블록 190가구 · AC4블록 176가구. 오늘 12월 9일 접수 일정이 잡혀 있어요. 신청 자격과 분양 조건은 공고별로 확인해야 해요.\n출처: 집예보 12월 9일 청약 자료.\n\n**내년 서울 갱신 전세계약 3만 4천여 건 만기**\n2027년 만기 예정 34,483건. 신규 보증금과의 격차 중앙값은 1억 7,250만 원이에요. 강남구 3,621건, 송파구 2,963건으로 집계됐어요. 내년 전세 재계약이나 이사를 준비한다면 미리 자금 계획을 점검해 보세요.\n출처: 12월 6일 연합뉴스 실거래 분석(비교 가능 11,481건).\n\n**송파구 헬리오시티와 파크리오, 전용 84㎡대는 얼마에 거래됐을까요?**\n헬리오시티 전용 84.98㎡ 28억 7천만 원(11월 25일·16층), 파크리오 전용 84.79㎡ 29억 4,700만 원(11월 26일·29층). 가격뿐 아니라 평형별 거래 흐름과 주변 환경도 함께 비교해 볼 수 있어요.\n출처: 집예보 자체 실거래 자료. 개별 거래 사례이며 현재 매물가격은 아니에요.";
const CHOICES = [["청약 조건과 분양가격 알아보기","계양신도시 카이브 유보라 AC3블록과 AC4블록 무순위 청약 조건과 분양가격 비교해줘"],["내 관심 단지 전세가격 확인하기","내 관심 단지의 최근 전세가격과 내년 재계약 자금 계획 알아봐줘"],["두 아파트 실거래 비교하기","헬리오시티와 파크리오 전용 84㎡대 실거래 비교해줘"]];
ok('원고 글자 완전 일치(정본)', cfg.text === EXPECTED);
ok('자료 모양·기간·출처', OM.valid(cfg) && cfg.id === 'owner-20261209-v1' && cfg.from === '2026-12-09' && cfg.to === '2026-12-09' && cfg.src === "engine#132 comment 7534930842");
ok('선택 단추와 질문 일치', JSON.stringify(cfg.choices) === JSON.stringify(CHOICES));

/* ③④ 보이는 조건 */
const mk = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const ls = mk();
ok('미리 보기 기기 아니면 안 보임', OM.active(cfg, '2026-12-09', false, ls) === false);
ok('기간 밖이면 안 보임', OM.active(cfg, '2026-12-10', true, ls) === false && OM.active(cfg, '2026-12-08', true, ls) === false);
ok('미리 보기 기기·오늘이면 보임', OM.active(cfg, '2026-12-09', true, ls) === true);
OM.markSeen(ls, cfg.id);
ok('한 번만(보인 뒤엔 다시 지우지 않음)', OM.active(cfg, '2026-12-09', true, ls) === false);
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
ok('원고 굵게 3곳', (OM.html(cfg.text).match(/<b>/g) || []).length === 3 && OM.html(cfg.text).includes('<b>계양신도시 카이브 유보라, 무순위 366가구 접수</b>'));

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
