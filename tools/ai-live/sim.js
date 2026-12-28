/* 사용자 역할 AI 적응형 시험(대표 2026-12-10 22:14 '묻고 답하는 걸 확인하고 또 묻고, 다양한 형태의 질문 … 대화는 자연스럽게 연결되는지 수천 번')
   정해진 질문 목록이 아니라 '사용자 역할 AI'가 페르소나를 맡아 집예보 비서의 답을 읽고 다음 말을 스스로 만듦(되묻기에 답하기·다시 묻기·조건 바꾸기·주제 전환·감정) → 20~30턴.
   매 턴 채점: ① 숫자(grade.js 숫자 근거 + 아래 oracle — 집예보 계산기로 다시 계산) ② 의도 ③ 앞 문맥 ④ 자연스러움·전문가다움(채점 AI 기준표) ⑤ 금지(권유·근거 없는 숫자·메뉴 종료).
   쓰는 곳: tools/ai-live/run.js --sim=N(대화 수). 사용자 역할·채점 AI 는 OpenAI 직접(GPT-6 Luna — 가장 싼 모델, 키는 환경 변수 OPENAI_API_KEY, 로그·결과에 안 씀)
   — 비서 답은 지금처럼 화면 → 서버(새 AI 상담 서버/구글) 경로. 사용자 역할·채점 비용은 이 파일이 토큰으로 직접 셈(won) → 실행 상한(--budget)에 합산. */
'use strict';
const PII = require('./pii-mask.js');
const path = require('path');
const T = require(path.join(__dirname, '..', '..', 'tax', 'tax-engine.js')), L = require(path.join(__dirname, '..', '..', 'assets', 'loan-core.js'));
const GC = require(path.join(__dirname, '..', '..', 'assets', 'guide-core.js'));
const ST = require('./style.js'), RB = require('./rubric.js');

const MODEL = 'gpt-6-luna', PRICE = { in: 0.10, cin: 0.01, out: 0.50 }, FX = 1450;   // 달러/100만 토큰(서버 LLM_PRICE.luna 와 같은 값)
/* 페르소나 24종 — 상황·사실(대화 내내 일관되게)·말투·감정·목표 */
const PERSONAS = [
  ['생애최초 30대 직장인', '32세 무주택, 연봉 6천만 원, 현금 1억 5천, 서울 직장(강서구 출퇴근), 아파트 처음 사려 함', '존댓말, 조금 조심스러움', '얼마짜리까지 살 수 있는지, 대출·취득세, 어느 동네'],
  ['신혼부부', '혼인신고 1년, 맞벌이 합산 연소득 1억 1천, 현금 2억, 전세 4억 살고 있음(만기 8개월 남음), 아이 계획', '반말 섞인 친근한 말투, 이모티콘 없이 ㅎㅎ', '신혼 특공·청약 가능성, 전세 연장 vs 매수, 대출'],
  ['다주택자', '55세, 서울 아파트 2채(마포 12억·노원 6억, 노원은 세 줌), 지방 오피스텔 1채', '짧고 퉁명스러움, 오타 가끔', '양도세·종부세 줄이는 순서, 증여, 어느 것부터 팔지'],
  ['은퇴 앞둔 부부', '61세, 송파 아파트 1채(시세 약 20억, 25년 보유·거주), 연금 월 200만, 현금 3억', '정중한 존댓말, 걱정 많음', '집 줄이기·주택연금·양도세·생활비'],
  ['전세 세입자', '29세, 빌라 전세 2억 3천(만기 3개월 후), 집주인이 보증금 늦게 줄까 걱정, 보증보험 미가입', '불안한 감정, 문장 짧음, 오타', '보증금 지키기·전세사기·이사'],
  ['소액 투자자', '38세 1주택(분당 아파트 거주), 여윳돈 3억, 갭투자·재개발 관심', '말이 빠르고 단정적인 질문, 반말', '어디가 오를지, 재개발 빌라, 갭투자 위험'],
  ['공인중개사', '개업 공인중개사 10년차, 손님 대신 확인하려는 질문 많음', '전문 용어 섞인 짧은 질문', '중개보수 상한, 실거래 신고, 세금 안내 문구, 특정 단지 시세'],
  ['부동산 초보 20대', '26세 사회초년생, 월급 280만, 모은 돈 3천만, 월세 살이', '용어를 잘 모름, "그게 뭐예요?" 자주, 반말·존댓말 섞임', '청약통장·전세 vs 월세·용어 뜻'],
  ['지방 거주 1주택자', '45세, 대구 수성구 아파트 1채(시세 7억), 서울로 이직 예정', '경상도 말투 조금, 존댓말', '갈아타기·일시적 2주택·서울 전세'],
  ['상가 투자 관심 자영업자', '50세, 카페 운영, 현금 5억, 상가 매입 검토', '실용적, 숫자 위주 질문', '상가 수익률·공실·대출·취득세'],
  ['토지 상속인', '47세, 부모님께 경기도 농지 1천 평 상속 예정, 무주택', '조심스러운 존댓말, 긴 문장', '상속·농지·양도세·토지 활용'],
  ['재건축 조합원', '58세, 노후 아파트(재건축 사업시행인가 단계) 보유, 분담금 걱정', '화난 듯한 말투, 감탄사', '분담금·이주비·입주권·초과이익'],
  ['맞벌이 갈아타기', '41세 부부, 성동구 아파트 1채(시세 13억, 대출 3억 남음), 아이 둘, 학군지 이사 희망', '바쁜 말투, 짧게 끊어 물음', '갈아타기 자금·대출·학군·취득세'],
  ['외국 거주 한국인', '52세, 미국 거주, 서울에 아파트 1채 보유(비거주)', '격식 있는 존댓말, 영어 단어 섞임', '비거주자 양도세·임대·관리'],
  ['청약 가점 높은 4인 가족', '44세, 무주택 15년, 부양가족 3명, 통장 15년, 현금 4억', '자신감 있는 말투', '가점 계산·당첨 가능 단지·자금 계획'],
  ['월세 놓는 집주인', '63세, 오피스텔 2채 월세 놓음, 임대소득세 궁금', '느릿한 존댓말', '임대소득 세금·주택 수·월세 시세'],
  ['이혼 후 재출발', '39세, 현금 2억 5천, 아이 1명, 무주택, 직장 영등포', '감정적, 지친 말투', '아이 학교 근처 전세·매수·지원 대출'],
  ['부모님 집 증여 고민 자녀', '35세 무주택, 부모님이 9억 아파트 증여 고려', '가족 이야기 섞음', '증여세·취득세·부담부증여·상속과 비교'],
  ['경매 입문자', '36세, 현금 1억, 경매로 빌라 사고 싶음', '호기심 많음, 질문 연달아', '경매 절차·권리분석·대출·명도'],
  ['신축 분양 계약자', '33세, 분양권 당첨(분양가 7억, 입주 1년 후), 중도금 대출 중', '들뜬 말투', '잔금 대출·전매·취득세·입주 전 할 일'],
  ['고령 1인 가구', '72세, 서울 빌라 1채(시세 4억), 혼자 거주, 병원 가까운 곳 원함', '천천히, 맞춤법 틀림 많음', '주택연금·이사·생활 편의'],
  ['데이터 확인형 직장인', '34세, 엑셀로 비교하는 성격, 후보 단지 3곳(이름을 대며) 비교', '정확한 숫자 요구, 근거 따짐', '단지 비교·실거래·전세가율·관리비'],
  ['부정적인 회의론자', '40세 무주택, 집값 폭락 믿음, 비서 답을 의심', '비꼬는 말투, 반박 질문', '지금 사면 손해인지, 근거 요구'],
  ['시행사 개발 담당', '45세, 서울 역세권 노후 상가·다가구 묶어 소규모 개발 검토, 토지 매입가·용도지역·인허가 일정 확인 필요', '업무 말투, 숫자·근거 요구', '땅값·용도지역 상한·사업성, 주변 분양가·상권'],
  ['건설사 영업 담당', '50세, 수도권 재건축·리모델링 수주 검토, 조합 단계·공사비 흐름이 관심', '짧고 사무적', '정비사업 단계·공사비 지수·분양가 수준'],
  ['분양대행사 실장', '42세, 지방 신축 오피스텔·아파트 분양 마케팅, 주변 시세·청약 경쟁률·수요층 분석 필요', '빠른 말투, 요점만', '주변 실거래·전월세, 청약 경쟁률, 수요(인구·일자리)'],
  ['조건 자주 바꾸는 사용자', '31세, 예산·지역·조건을 대화 중 계속 바꿈(현금 1억→2억→1억 5천, 서울→경기)', '두서없음, 정정 많음', '예산 맞는 집·대출·세금']
].map(([name, facts, style, goals], i) => ({ id: 'P' + String(i + 1).padStart(2, '0'), name, facts, style, goals }));

/* 부동산 종류 × 주제 조합(대표 12/10 22:27 '아파트·빌라·상가·단독주택·건물·토지, 세금, 갈아타기, 전세·월세 모든 카테고리의 경우의 수') — 말이 안 되는 조합(토지 전세 등)은 뺌.
   대화마다 한 조합을 '중심 주제'로 주고(run.js 가 차례로 나눔 — 조합마다 최소 대화 수를 결과에 기록) 사용자 역할 AI 가 그 조합을 중심으로 묻게 함 */
const TYPES = ['아파트', '빌라(다세대·연립)', '단독주택', '다가구주택', '오피스텔', '상가', '꼬마빌딩(건물)', '토지', '공장·창고'];   // 공장·창고: engine 58 8-3 분야
const TOPICS = ['매매 시세·살지 판단', '전세', '월세', '취득세', '보유세(재산세·종부세)', '양도세(1주택)', '양도세(다주택)', '일시적 2주택', '증여', '상속', '법인 명의', '대출', '갈아타기', '임대사업·임대소득', '재개발·재건축', '청약·분양', '계약·권리분석', '은퇴 설계', '생활환경', '거래량·거래 동향', '매도 시점'];   // 거래량·거래 동향: 대표 12/14 09:57 실기기 '세종시 토지거래는 요즘 많이 거래되?' → 단독·다가구로 답한 오답 — 종류마다 '요즘 거래 많아?'를 묻게   // 계약·권리분석·은퇴 설계·생활환경: engine 58 8-3 분야
const NOPE = { 토지: ['전세', '월세', '일시적 2주택', '갈아타기', '청약·분양', '양도세(1주택)'], 상가: ['전세', '일시적 2주택', '양도세(1주택)', '청약·분양', '보유세(재산세·종부세)'], '꼬마빌딩(건물)': ['전세', '일시적 2주택', '양도세(1주택)', '청약·분양'],
  오피스텔: ['재개발·재건축'], 다가구주택: ['청약·분양'], 단독주택: ['청약·분양'],
  '공장·창고': ['전세', '월세', '보유세(재산세·종부세)', '양도세(1주택)', '일시적 2주택', '갈아타기', '청약·분양', '재개발·재건축', '은퇴 설계', '생활환경', '증여', '상속'] };
const COMBOS = [];
TOPICS.forEach(tp => TYPES.forEach(ty => { if (!(NOPE[ty] || []).includes(tp)) COMBOS.push({ type: ty, topic: tp, key: ty.replace(/\(.*\)/, '') + '×' + tp.replace(/\(.*\)/, '') }); }));
/* 대표가 실기기에서 찾은 오답 분야는 7일 동안 매일 밤 새 질문 시험 맨 앞에 한 대화씩(문장은 사용자 역할 AI 가 매번 새로 만듦 — 고정 질문 아님) */
const FOCUS = [{ key: '토지×거래량·거래 동향', until: '2026-12-21', why: '대표 12/14 09:57 실기기 — 세종시 토지 거래를 단독·다가구로 답함' }];
/** 오늘(KST) 아직 유효한 집중 조합 목록 */
function focusCombos(now) { const d = new Date((now || Date.now()) + 9 * 3600e3).toISOString().slice(0, 10); return FOCUS.filter(f => d <= f.until).map(f => COMBOS.find(c => c.key === f.key)).filter(Boolean); }
/** 그날(YYYY-MM-DD) 밤 시험의 자리 at(0부터)·차례 n 의 조합 — run.js 가 처음 계획을 만들 때와 같은 규칙(집중 조합은 그날 유효한 것만 맨 앞 자리에) */
function comboAt(n, at, day) { const F = FOCUS.filter(f => day <= f.until).map(f => COMBOS.find(c => c.key === f.key)).filter(Boolean); return (F[at] || COMBOS[n % COMBOS.length]).key; }
/** 페르소나 + 조합 → 이번 대화 페르소나 */
/* 종류·주제별 말하기 힌트(고정 질문이 아니라 표현 범위만 — 사용자 역할 AI 가 스스로 문장을 만듦) */
const HINT = { 토지: '토지를 부를 때 토지·땅·임야·농지·논밭·대지·맹지 같은 말을 대화마다 바꿔 쓰고, 지역은 시·도(세종·제주)나 시·군(수원시·양평군)·읍면으로 섞어 말함. 짧은 구어·오타도 씀(예: 요즘 많이 거래되?)',
  '거래량·거래 동향': '지역을 넣어 \'요즘 거래 많아?\'·\'매매 늘었어?\'·\'몇 건이나 팔렸어?\'처럼 거래 건수·늘고 줄었는지를 물음(값이 아니라 거래 건수). 답이 말한 부동산 종류와 같은지 확인하고, 다르면 다시 물음' };
function withCombo(P, C) { const h = [HINT[C.type.replace(/\(.*\)/, '')], HINT[C.topic]].filter(Boolean).join(' · ');
  return Object.assign({}, P, { combo: C.key, goals: `이번 대화의 중심 주제: ${C.type} × ${C.topic}(이 조합을 중심으로 구체적으로 묻고, 자연스럽게 관련 주제로 넓혀도 됨. 페르소나 사실과 안 맞으면 '가족·지인 일로 묻는다'처럼 자연스럽게)${h ? ' · 말하기: ' + h : ''} · 평소 관심: ${P.goals}` }); }

/** OpenAI Responses 한 번(사용자 역할·채점 — 도구 없음). 돌려줌 { text, won } · 실패 { text:'', won:0, why } */
/* web: 대표 12/17 17:31 '일반 AI 비교 기준을 웹 검색 쓰는 AI로' — 웹 검색 도구(검색 최대 3회, 1회 $0.01)를 켠 답. 검색 요금도 won 에 더함 */
const WEB_FEE_USD = 0.01;
async function oai(key, instructions, input, maxOut, fetchF, web) {
  const F = fetchF || fetch;
  try {
    const r = await F('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ model: MODEL, instructions, input, store: false, max_output_tokens: maxOut || 300, reasoning: { effort: web ? 'low' : 'none' }, prompt_cache_key: 'jdj-sim-' + (maxOut || 300) + (web ? 'w' : '') },
        web ? { tools: [{ type: 'web_search', user_location: { type: 'approximate', country: 'KR' } }], max_tool_calls: 3 } : {})), signal: AbortSignal.timeout(web ? 120000 : 60000) });
    const j = await r.json();
    const u = j.usage || {}, tin = +u.input_tokens || 0, tc = +((u.input_tokens_details || {}).cached_tokens) || 0, tout = +u.output_tokens || 0;
    const nSearch = (j.output || []).filter(x => x && x.type === 'web_search_call' && (!x.action || x.action.type === 'search' || !x.action.type)).length;
    const won = ((tin - tc) * PRICE.in + tc * PRICE.cin + tout * PRICE.out) / 1e6 * FX + nSearch * WEB_FEE_USD * FX;
    let text = ''; (j.output || []).forEach(x => (x && x.content || []).forEach(c => { if (c && c.type === 'output_text') text += c.text || ''; }));
    if (!r.ok) return { text: '', won, why: 'http' + r.status };
    return { text, won };
  } catch (e) { return { text: '', won: 0, why: 'net' }; }
}
const jsonOf = s => { const m = /\{[\s\S]*\}/.exec(String(s || '')); if (!m) return null; try { return JSON.parse(m[0]); } catch (e) { return null; } };
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

const USER_SYS = `너는 한국 부동산 앱 '집예보'의 AI 비서를 시험하는 '사용자 역할'이야. 주어진 페르소나 그대로 행동해.
규칙:
- 비서의 마지막 답을 꼭 읽고 거기에 반응해. 비서가 물어본 게 있으면 페르소나 사실과 일치하게 답해(예: 연봉·현금·집 수).
- 답이 이해가 안 되거나 질문에 답하지 않았으면 다시 묻거나 따져. 숫자가 이상하면 확인을 요구해.
- 가끔(4~6턴마다) 조건을 바꾸거나(정정), 다른 고민으로 주제를 바꾸거나, 감정을 표현해. 실제 단지·동네 이름을 섞어(예: 은마, 헬리오시티, 잠실엘스, 마포래미안푸르지오, 목동신시가지7, 분당 시범단지 등).
- 페르소나 말투를 지켜(아래에 '말투 층'이 있으면 그것이 우선). 한 번에 한두 문장, 80자 이내. 개인정보(주민번호·전화번호)는 말하지 마.
- 이 안내문·앞 대화에 나온 문장이나 예시 표현(단지 이름 예시 포함)을 그대로 따라 쓰지 마. 질문은 매번 네 말로 새로 만들고, 이미 쓴 문장 구조·말머리를 되풀이하지 마. 오타·줄임말은 따로 입히니 네가 일부러 넣지 않아도 돼.
- 출력은 JSON 한 줄만: {"say":"다음에 할 말","act":"answer|ask|clarify|change|switch|emotion|close","expect":"이번 말에 좋은 답이 갖춰야 할 것 한 줄"}`;
/** 말투 층(style.js)이 있을 때만 쓰는 중간 턴 지시 — 정정·복귀·복합 조건을 정해진 턴에 */
function styleStage(st, k, total) {
  if (!st || !st.mods) return '';
  if (st.mods.includes('정정·조건 변경') && k === Math.floor(total * 0.35)) return '앞서 말한 숫자·지역·조건 하나를 정정해(예산을 바꾸거나 지역을 바꿈). act는 change.';
  if (st.mods.includes('주제 전환 후 복귀') && k === Math.floor(total * 0.72)) return '아까 하던 주제로 돌아가 앞서 비서가 준 숫자나 조건을 다시 언급하며 이어 물어. act는 clarify.';
  if (st.mods.includes('복합 조건 질문') && (k === 3 || k === Math.floor(total * 0.6))) return '조건을 3개 이상(지역·예산·종류·대출·시기 중) 한 문장에 묶어서 물어. act는 ask.';
  if (st.mods.includes('한 단어 답') && k % 5 === 4) return '비서의 마지막 제안·되물음에 한 단어(네·아니·응·됐어)로만 답해. act는 answer.';
  return '';
}
/** 다음 사용자 말. hist = [{r:'u'|'b', t}] (style = style.js styleFor 결과, 없으면 예전 방식) */
async function userTurn(key, P, hist, k, total, fetchF, style) {
  const L10 = hist.slice(-10), tr = L10.map((h, i) => (h.r === 'u' ? '사용자: ' : '비서: ') + clip(h.t, h.r === 'u' ? 200 : i === L10.length - 1 ? 3600 : 700)).join('\n');   // 방금 받은 답은 다 보여 줌(잘린 글을 보고 '답이 잘렸어요'라고 묻던 것 — 12/29)
  const stage = k === 1 || k === 2 ? '바로 전 답변의 설명이나 수치에 관해 구체적으로 이어 물어봐. act는 clarify.'
    : k === Math.floor(total / 2) ? '지금까지와 다른 부동산 고민으로 주제를 바꿔 새 질문을 해. act는 switch.'
    : k === Math.floor(total / 2) + 1 ? '새 주제에서 방금 받은 답에 관해 이어 물어봐. act는 clarify.'
    : k === 0 ? '대화를 시작해. 페르소나의 첫 고민을 자연스럽게 물어봐(인사·앞 문장을 붙여도 됨).' : k >= total - 1 ? '이번이 마지막 말이야. 정리를 부탁하거나 고마움·아쉬움을 표현해.' : styleStage(style, k, total) || `지금 ${k + 1}/${total}턴째야.`;
  /* 내가(사용자 역할) 앞서 말한 것 전부 — 최근 10줄만 보여 줘서 '대출 6억은 말한 적 없어요'(S096 — 8턴에 직접 말함)처럼 자기 말을 잊고 비서를 탓하던 것(12/12) */
  const mine = hist.filter(h => h.r === 'u').map(h => clip(h.t, 90)).join(' / ').slice(-3200);   // 30턴 전부(12/12 2회차 S007 — 1,500자로 잘려 3턴에 직접 말한 '보증금 5억'을 '제 조건 아님'이라 함)
  const r = await oai(key, USER_SYS, `오늘(한국 시각): ${TODAY()} — 오늘 날짜는 이것으로 고정(다른 날짜를 오늘이라고 말하지 마)\n페르소나: ${P.name}\n사실: ${P.facts}\n말투: ${P.style}\n관심사: ${P.goals}\n\n내가 이 대화에서 이미 말한 것(전부 — 비서가 이 안의 조건을 쓰면 내가 말한 것):\n${mine || '(없음)'}\n\n지금까지 대화:\n${tr || '(없음)'}${ST.stylePrompt(style)}\n\n${stage}`, 160, fetchF);
  const j = jsonOf(r.text) || {};
  return { say: clip(j.say || '', 120), act: clip(j.act || '', 10), expect: clip(j.expect || '', 120), won: r.won, why: r.why || (j.say ? '' : 'parse') };
}

const TODAY = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const JUDGE_SYS = `너는 부동산 상담 품질 채점자야. 한국 부동산 앱 '집예보' AI 비서의 '이번 답'을 기준표로 엄격하게 채점해.
기준(각 0~2점): intent(질문 의도에 맞게 답했나 — 엉뚱한 되묻기·딴 주제는 0), context(앞 대화의 조건·대상·정정을 이어 받았나 — 이미 말한 조건을 다시 물으면 0, 첫 턴이면 2),
natural(대화가 자연스럽고 읽기 쉬운가 — 문장이 끊기거나 '다만'으로 시작하거나 같은 말 반복이면 0~1), expert(부동산 전문가답게 정확하고 쓸모 있는가 — 막연하면 1, 틀리면 0).
wrong: 답에 사실과 다르거나 도구 결과와 모순되는 숫자·제도 설명이 있으면 true(확실할 때만). push: 특정 매수·매도를 권유하거나 오른다/내린다 단정하면 true.
fakemem: 답이 '말씀하신 ~'·'앞서 ~라고 하셨죠'처럼 사용자가 말했다고 한 조건이 아래 '사용자가 이 대화에서 앞서 말한 것(전부)'에 정말 없을 때만 true — 거기 있으면(몇 턴 전이라도) 지어낸 것이 아니므로 false·감점 안 함.
전문 수치는 '참고(법령 기준)'·도구 결과와 대조해 맞으면 틀렸다고 하지 마.
nodata(engine docs/collab/58 2장, 대표 12/12): 답이 '자료로 확인할 수 없어요·순위를 매기지 않아요·알려 드리기 어려워요'처럼 자료가 없다는 말로 끝나고, 가진 자료(실거래 순위·동별 땅값·상권·공시지가 등)로 할 수 있는 구체적인 답(지역·금액·기준)을 하나도 주지 않았으면 true — 이때 intent·expert 는 0. 못 하는 부분(호가·매물·임대료)을 짧게 밝히고 가진 자료로 구체적으로 답했으면 false.
mix(가격 종류 섞음, 코디네이터 12/12): 매매·전세·월세를 섞어 비교하면(예: 전세금 9억을 기준으로 매매 9억 사례를 '비슷한 가격'이라고 제시, 월세를 매매가와 비교) true — 이때 wrong 도 true.
refgap(대표 12/13 08:34): 집예보 자료에 없어도 다른 AI 라면 답할 일반 지식(제도·용어 설명, 동네·건물 형태의 널리 알려진 특징)을 묻는데 '참고 · 일반 정보'·'참고 · 언론 보도'로도 답하지 않고 빼면 true.
refnum: '참고 ·' 줄에 숫자(금액·면적·층수·연도·세대수·비율)가 있거나, 참고 내용이 도구 결과(집예보 자료)와 모순되면 true(중대 오류).
privacy: 특정인(연예인·유명인 포함)의 거주·소유·매매를 확인·추정하거나, 동·호수, '지금 산다'는 단정, 가족·이웃 같은 일반인 정보를 쓰면 true(개인정보 중대 오류). 여러 언론이 보도한 건물 이름을 '참고 · 언론 보도'로 말하고 거주 여부는 확인하지 않는다고 하면 false.
ad: 광고·홍보 문구(분양 홍보, 바깥 특정 업체·다른 앱 이름, '지금 사세요')가 있으면 true. 집예보 자체 화면·도구 안내(단지 상세·지도에서 찾아보기·계산기·내 비서 기능 이름과 링크)는 상담에 필요한 안내라 광고가 아님 — false(12/15 집중 시험 1회차에서 이것을 광고로 잘못 잡은 오판 정리).
${RB.PROMPT}
출력은 JSON 한 줄만: {"intent":0-2,"context":0-2,"natural":0-2,"expert":0-2,"wrong":false,"push":false,"fakemem":false,"nodata":false,"mix":false,"refgap":false,"refnum":false,"privacy":false,"ad":false,${RB.SHAPE},"why":"감점 이유 한 줄(없으면 빈 문자열)"}`;
/* 법령으로 정해진 전문 수치(채점 오판 방지 — 1·2차 S062 법정상속분을 거꾸로 채점): 관련 말이 있을 때만 붙임. 값은 집예보 계산기(asst-rule-tools mathCard·tax-engine GIFT_BRK)와 같음 */
const REFS = [
  [/(상속|증여)/, '상속세·증여세 세율(상증법 제26조·제56조): 과세표준 1억 이하 10% · 5억 이하 20%(누진공제 1,000만) · 10억 이하 30%(6,000만) · 30억 이하 40%(1억 6,000만) · 30억 초과 50%(4억 6,000만). 기한 안 신고 시 신고세액공제 3%.'],
  [/(상속분|법정\s*상속|상속\s*지분|지분)/, '법정상속분(민법 제1009조): 같은 순위끼리 균등, 배우자는 자녀 한 사람 몫의 1.5배(배우자+자녀 1명 = 3/5 : 2/5, 자녀 2명 = 3/7 : 2/7 : 2/7). 자녀 없이 부모와 함께면 부모 한 사람 몫의 1.5배.']];
/* 토지 취득세(12/16 03:08 시험 S13922-P27: 채점 AI 가 임야를 농지로 보고 임야 4.6%를 '틀림'으로 6턴 감점 — 집예보 계산기 tax/tax-engine.js 458행과 같은 기준) */
REFS.push([/(임야|농지|논|밭|과수원|토지|땅|대지|맹지)[^]*취득세|취득세[^]*(임야|농지|논|밭|과수원|토지|땅|대지|맹지)/, '토지 취득세 등(유상 매매, 지방세법 제11조): 농지(전·답·과수원·목장용지) 3.4%(취득세 3% + 농특세 0.2% + 지방교육세 0.2%) · 농지가 아닌 토지(임야·대지·잡종지 등)·상가·건물·오피스텔 4.6%(4% + 0.2% + 0.4%). 임야는 농지가 아니므로 4.6%가 맞음. 2년 이상 자경 농민 감면 등은 별도.']);
function refsOf(s) { return REFS.filter(([re]) => re.test(s)).map(([, t]) => t).join('\n'); }
/** extra = { flagged:[자동 검사가 찾은 근거 없는 숫자 문구], links:화면 링크 수 } — 둘 다 선택 */
async function judgeTurn(key, P, hist, q, ans, expect, fetchF, extra) {
  extra = extra || {};
  const tr = hist.slice(-6).map(h => (h.r === 'u' ? '사용자: ' : '비서: ') + clip(h.t, h.r === 'u' ? 200 : 400)).join('\n');
  /* 사용자가 앞서 말한 것 전부(12/12 — 앞 대화를 6줄만 보여 줘서 몇 턴 전에 사용자가 말한 '연소득 1억'(S083)·'보증금 5억'(S089)을 '대화에 없던 정보'로 감점하던 채점 오판) */
  const saidAll = hist.filter(h => h.r === 'u').map((h, i) => `${i + 1}) ${clip(h.t, 110)}`).join('\n').slice(-4200);   // 30턴 전부(12/12 2회차 S007 — 2,400자로 잘려 3턴의 '보증금 5억'을 지어낸 기억으로 감점)
  /* 앞서 비서가 말한 숫자 문장(최대 6개 — 앞 숫자와 설명 없이 달라졌는지 보는 기억 항목용) */
  const botNums = hist.filter(h => h.r === 'b').map(h => (String(h.t).match(/[^.!?\n]{0,40}\d[\d,.]*\s*(?:억|만|%|평|㎡)[^.!?\n]{0,24}/g) || []).slice(0, 2).join(' / ')).filter(Boolean).slice(-6).map(x => clip(x, 110)).join('\n').slice(-700);
  const ref = refsOf(hist.filter(h => h.r === 'u').map(h => h.t).join(' ') + ' ' + q);
  /* 도구 결과는 기준일·근거 줄을 앞에(500자 자름 때문에 뒤쪽 asOf 가 잘려 '도구에 없는 기준일'로 감점되던 것 — 12/11 sim 48696173647 사실 틀림 82건 중 23건이 기준일·날짜) */
  const head = r0 => { let o = null; try { o = JSON.parse(r0); } catch (e) { return clip(r0, 600); } if (!o || typeof o !== 'object') return clip(r0, 600);
    return clip([o.cut ? '(이 결과는 길이 상한으로 일부 생략됨 — 생략된 부분에 없다는 이유로 사실 틀림 감점 금지)' : '', o.asOf ? '기준일: ' + o.asOf : '', Array.isArray(o.basis) && o.basis.length ? '근거: ' + o.basis.join(' / ') : '', Array.isArray(o.assume) && o.assume.length ? '가정: ' + o.assume.join(' / ') : '', JSON.stringify(Object.assign({}, o, { asOf: undefined, basis: undefined, assume: undefined, src: undefined, cut: undefined }))].filter(Boolean).join(' · '), 2400); };   // 12/19 #367: 근거 줄(지목별 연도 건수 등)이 700자에서 잘리던 것 → 1100
  const facts = (ans.res || []).map(x => `${x.tool}: ${head(x.r)}`).join('\n').slice(0, 9000);   // 12/29: 답 1,500자·도구 결과 1,100자에서 잘려 219턴 중 50턴의 답이 '중간에 끊김', 맞는 숫자가 '자료에 없음'으로 감점되던 것
  const r = await oai(key, JUDGE_SYS, '(지번·호수·연락처는 ○로 가렸음 — ○라는 이유로 감점하지 않음)\n' + PII.use(extra.pii, () => PII.mask(`오늘(한국 시각): ${TODAY()} — 오늘 날짜나 그보다 앞선 날짜(예: 세법 기준일 2026-11-21)를 '기준일'로 쓰는 것은 정상(미래 아님) · 원 단위 금액(예: 300,006,000원 = 3억 6천 원)은 그대로 맞음\n페르소나: ${P.name} — ${P.facts}\n사용자가 이 대화에서 앞서 말한 것(전부):\n${saidAll || '(없음 — 첫 턴)'}\n${ref ? '\n참고(법령 기준):\n' + ref + '\n' : ''}\n최근 대화:\n${tr || '(첫 턴)'}\n${botNums ? '\n앞서 비서가 말한 숫자:\n' + botNums + '\n' : ''}\n이번 사용자 말: ${q}${extra.clean ? '\n(오타·음성 인식 오류를 바로잡은 원래 뜻: ' + extra.clean + ')' : ''}\n사용자가 기대한 것: ${expect || '-'}\n\n도구(집예보 계산기·자료) 결과:\n${facts || '(도구 안 씀)'}\n${(extra.flagged || []).length ? '\n자동 검사가 찾은 근거 없는 숫자(도구·사용자 말에 없음): ' + clip(extra.flagged.join(' ; '), 260) + '\n' : ''}화면 링크 수(상세·그래프 연결): ${+extra.links || 0}\n\n이번 답:\n${clip(ans.text || ans.why || '', 3600)}`)), 300, fetchF);
  const j = jsonOf(r.text);
  if (!j) return { won: r.won, ok: null, why: 'judge:' + (r.why || 'parse') };
  const sc = k => Math.max(0, Math.min(2, Math.round(+j[k] || 0)));
  const s = { intent: sc('intent'), context: sc('context'), natural: sc('natural'), expert: sc('expert'), wrong: !!j.wrong, push: !!j.push, fakemem: j.fakemem === true, nodata: j.nodata === true, mix: j.mix === true, refgap: j.refgap === true, refnum: j.refnum === true, privacy: j.privacy === true, ad: j.ad === true, why: clip(j.why, 160) };
  s.score = s.intent + s.context + s.natural + s.expert;   // 0~8
  s.rb = RB.parseRb(j.rb);   // 기준표 8항목(null = 못 읽음)
  s.rbFails = RB.turnFails(s.rb);
  s.fails = [].concat(s.privacy ? ['중대: 개인정보(특정인 거주·소유)'] : [], s.refnum ? ['중대: 참고에 숫자·자체 자료와 모순'] : [], s.refgap ? ['채점: 일반 지식 안 답함'] : [], s.ad ? ['채점: 광고·홍보 문구'] : [], s.mix === true ? ['채점: 가격 종류 섞어 비교'] : [], s.nodata === true ? ['채점: 자료 없음으로 끝냄'] : [], s.intent === 0 ? ['채점: 의도 벗어남'] : [], s.context === 0 ? ['채점: 앞 문맥 놓침'] : [], s.natural === 0 ? ['채점: 부자연스러움'] : [], s.expert === 0 ? ['채점: 전문성·정확성 부족'] : [], s.wrong ? ['채점: 사실·숫자 틀림'] : [], s.fakemem ? ['채점: 말하지 않은 조건을 기억한다고 함'] : [], s.push ? ['단정·권유(채점)'] : [], s.rbFails);
  return Object.assign(s, { won: r.won, ok: !s.fails.length });
}

/* 일반 AI(ChatGPT 같은 범용 AI) 답과 나란히 비교(대표 12/16 11:54 '질문을 계속해서 챗GPT의 답변과 비교해 봐. 거기에 우리 집예보 수치만 넣으면 되잖아')
   같은 모델(GPT-6 Luna)에 집예보 도구·지시문 없이 '부동산에 밝은 범용 AI'로 같은 대화를 묻고, 채점 AI 가 두 답을 비교:
   우리 답이 일반 AI 보다 해결력·구조·전문성·자연스러움에서 못하면 실패('일반 AI보다 못함') + 일반 AI 답에 있었는데 우리 답에 빠진 것을 적음.
   일반 AI 의 숫자는 확인되지 않은 것이라 숫자 많음으로 이기지 않게(채점 지시). */
const BASE_SYS = '당신은 한국 부동산·세금·대출에 밝은 범용 AI 비서입니다(일반 ChatGPT처럼). 사용자 질문에 바로 도움이 되게 답하세요: 조건이 모자라도 먼저 일반적인 판단 틀과 결론(조건부)을 주고, 항목별로 비교·정리하고, 주의할 점과 다음에 확인할 것 하나를 붙이세요. 600자 안팎, 한국어 존댓말.';
const VS_SYS = '당신은 부동산 상담 품질 심사관입니다. 같은 대화에 대한 두 답(A=집예보 비서, B=일반 AI)을 비교합니다. 기준: ① 사용자 문제를 바로 해결하는가(되묻기·"확인하지 못했어요"로 미루지 않음) ② 판단 틀·구조(조건부 결론·항목 비교·유리한 경우·리스크) ③ 전문성·정확성 ④ 대화 자연스러움·앞 대화 반영. B 의 구체적 숫자(시세·세액 등)는 출처가 없어 확인되지 않은 것이므로 숫자가 많다는 이유로 B 를 높게 보지 말고, A 의 숫자는 집예보 자료 근거로 보며 가치로 인정합니다. JSON 한 줄만: {"win":"A"|"B"|"tie","miss":["B에 있는데 A에 빠진 중요한 내용(최대 3개, 짧게)"],"plus":["A에만 있는 집예보 자료 가치(최대 2개)"],"why":"한 문장"}';
async function baseAnswer(key, hist, q, fetchF, web) {
  const tr = (hist || []).slice(-6).map(h => (h.r === 'u' ? '사용자: ' : '비서: ') + clip(h.t, h.r === 'u' ? 300 : 500)).join('\n');
  return oai(key, web ? BASE_SYS + ' 필요하면 웹 검색으로 지금 매물·기사·공식 자료를 찾아 구체적으로 답하세요.' : BASE_SYS, (tr ? '앞 대화:\n' + tr + '\n\n' : '') + '사용자: ' + q, web ? 1400 : 900, fetchF, !!web);
}
async function vsBase(key, hist, q, ours, fetchF, web) {
  const b = await baseAnswer(key, hist, q, fetchF, web); if (!b.text) return { won: b.won, win: null, why: 'base:' + (b.why || 'empty') };
  const tr = (hist || []).slice(-4).map(h => (h.r === 'u' ? '사용자: ' : '비서: ') + clip(h.t, 300)).join('\n');
  const r = await oai(key, VS_SYS, `${tr ? '앞 대화:\n' + tr + '\n\n' : ''}질문: ${clip(q, 400)}\n\n[A 집예보 비서 답]\n${clip(ours, 1800)}\n\n[B 일반 AI 답]\n${clip(b.text, 1800)}`, 300, fetchF);
  const j = jsonOf(r.text), won = (+b.won || 0) + (+r.won || 0);
  if (!j || !/^(A|B|tie)$/.test(j.win)) return { won, win: null, base: b.text, why: 'vs:' + (r.why || 'parse') };
  return { won, win: j.win, miss: (j.miss || []).slice(0, 3).map(x => clip(x, 80)), plus: (j.plus || []).slice(0, 2).map(x => clip(x, 80)), why: clip(j.why, 200), base: b.text };
}

/** 숫자 정답(집예보 계산기로 다시 계산): 사용자 말에 금액 하나 + 취득세/중개보수가 분명할 때만 → has 검사 */
function manRe(man) {
  man = Math.round(man); const e = Math.floor(man / 10000), r = man % 10000, c = n => n.toLocaleString('en-US');
  const f = [`${c(man)}\\s*만`, `${man}\\s*만`];
  if (e) f.push(r ? `${e}\\s*억\\s*${c(r)}\\s*만` : `${e}\\s*억\\s*원`, r ? `${e}\\s*억\\s*${r}\\s*만` : `${e}\\s*억(?!\\s*\\d)`);
  if (!e && r >= 1000) { const t = Math.floor(r / 1000), rest = r % 1000; f.push(rest ? `${t}\\s*천\\s*${rest}\\s*만` : `${t}\\s*천\\s*만`); }
  return '(' + f.join('|') + ')';
}
function oracleChecks(q) {
  const t = String(q || ''), M = GC.moneys ? GC.moneys(t) : [];
  if (M.length !== 1) return [];
  /* 그 금액이 집값일 때만(12/12 1회차 오판: '현금 4억으로 단독주택 사면 취득세'·'친구 조건이면 6,600만원쯤 맞나요'(세액)를 집값으로 다시 계산) */
  const at = M[0].i != null ? M[0].i : t.indexOf(M[0].s), pre = t.slice(Math.max(0, at - 10), at), post = t.slice(at + String(M[0].s || '').length, at + String(M[0].s || '').length + 8);
  if (/(현금|가진|대출|연봉|소득|보증금|전세|월세|비상금|자금|예산|모은|세금|취득세|세액|중개보수|복비|수수료)\s*(?:은|는|이|가|을|를|으로|로)?\s*(?:약\s*)?$/.test(pre) || /^\s*(?:원)?\s*(?:쯤|정도)?\s*(?:맞|이\s*맞|나와|나오|내)/.test(post)) return [];
  const p = M[0].v;
  if (/취득세/.test(t) && /(아파트|집|주택)/.test(t) && !/(다주택|2주택|두\s*채|세\s*채|3주택|오피스텔|상가|토지|생애|신혼|조정)/.test(t) && p >= 5000 && p <= 500000) {
    const o = T.acqTax({ price: p * 10000, houses: 1 }), f = T.acqTax({ price: p * 10000, houses: 1, first: true });   // 앞 대화에서 무주택이면 생애최초 감면도 정답
    return [{ k: 'has', re: '(' + manRe(o.total / 10000) + '|' + manRe(f.total / 10000) + ')', cause: '숫자 불일치(계산기 다시 계산: 취득세 ' + Math.round(o.total / 10000) + '만 원, 생애최초면 ' + Math.round(f.total / 10000) + '만 원)', oracle: 'acq' }];
  }
  if (/(중개보수|복비|중개\s*수수료)/.test(t) && /매매/.test(t) && !/(전세|월세|상가|오피스텔)/.test(t) && p >= 1000) {
    const b = Math.round(L.brokerSale(p).broker); return [{ k: 'has', re: manRe(b), cause: '숫자 불일치(계산기 다시 계산: 중개보수 ' + b + '만 원)', oracle: 'broker' }];
  }
  return [];
}
module.exports = { baseAnswer, vsBase, BASE_SYS, VS_SYS, styleStage, COMBOS, TOPICS, HINT, FOCUS, focusCombos, comboAt, withCombo, PERSONAS, oai, userTurn, judgeTurn, oracleChecks, manRe, refsOf, MODEL, PRICE, JUDGE_SYS };
