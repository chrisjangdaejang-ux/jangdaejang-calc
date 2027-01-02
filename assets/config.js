/* 집예보 사이트 설정 — 여기 한 곳만 고치면 됩니다.
   SITE_NAME: 서비스(웹) 이름. 바꾸면 모닝 브리핑 이름('{SITE_NAME} 모닝 브리핑')처럼 이 값을 읽는 화면 문구가 함께 바뀌어요.
     (서버는 tools/agent-backend.gs 의 SITE_NAME, 엔진은 scripts/brand.py 의 SITE_NAME 을 같은 값으로 바꿔 주세요.)
   KAKAO_JS_KEY: 카카오 개발자 콘솔 [앱] > [플랫폼 키] > [JavaScript 키] 값.
   비워 두면 카카오 로그인 버튼과 로그인 전용 기능이 화면에 나오지 않고, 나머지 기능은 로그인 없이 모두 그대로 쓸 수 있어요.
   지도(map/): KAKAO_JS_KEY 가 있으면 카카오맵으로 그려요(같은 앱에서 [카카오맵] 사용 설정과 Web 사이트 도메인 등록 필요).
     MAP_ENGINE: 'leaflet' 으로 적으면 카카오 키가 있어도 지도는 Leaflet 으로(로그인만 카카오).
     VWORLD_KEY: 카카오맵을 쓰지 않을 때 Leaflet 배경지도로 쓸 브이월드 인증키(서비스 URL 로 제한된 공개 키).
     비워 두면 미리 보기용 OpenStreetMap 공식 타일(대량·상업 서비스용이 아니라 정식 오픈 전까지만). */
/* SITE_URL: 사이트 첫 화면 주소(끝에 / 없이) — 대표 주소(canonical·공유 링크·검색용 페이지)에만 쓰여요.
     새 도메인(https://zipyebo.com)으로 바꾸는 날은 node tools/domain-switch.js --apply 가 이 줄과 CNAME 을 함께 바꿔요(docs/domain_switch.md).
     화면 안의 내부 경로는 이 값과 상관없이 지금 열린 주소에서 자동으로 정해져요(각 파일의 JB 줄: 예전 주소면 jangdaejang-calc 폴더 기준, 새 도메인이면 맨 앞 / 기준,
     공개 데이터는 예전 주소면 같은 사이트의 jangdaejang-data 폴더, 새 도메인이면 https://chrisjangdaejang-ux.github.io/jangdaejang-data/).
     매일 도는 검색용 페이지 생성(jangdaejang-timing seo.yml)이 이 값을 읽어 단지 페이지·sitemap.xml·robots.txt·
     모든 화면의 대표 주소(canonical·공유 주소)·앱 설치 정보(manifest)를 새 주소로 바꿔요.
   SITE_VERIFY_NAVER / SITE_VERIFY_GOOGLE: 네이버 서치어드바이저·구글 서치 콘솔 [HTML 태그] 확인 코드(content="…" 안의 값만).
     비워 두면 아무것도 넣지 않아요. 넣으면 다음 생성 때 첫 화면 <head> 의 확인 칸에 태그가 들어가요(docs/search_registration.md).
   COMMUNITY_ENABLED: 살아보니(건물별 짧은 후기·이야기, assets/community.js) 켜기. false 면 화면 어디에도 칸·링크가 없고 community/ 는 '준비 중'만 보여요.
     켜는 날은 서버 설정 open(비공개 엔진 data/community/rules.json)도 함께 켜요. 대표 확인 전에는 켜지 않아요.
   PAID_OPEN: 유료 결제(모닝 브리핑 이용권·요금제 올리기·프리미엄 리포트) 열기. false 면 결제 버튼이 '유료 이용권은 곧 열려요'로 잠기고 무료 체험만 돼요.
     통신판매업 신고번호가 나온 뒤 서버 tools/agent-backend.gs 의 PAID_OPEN 과 함께 true 로 바꿔요(서버도 false 면 결제 요청을 거절해요).
   PAY_REVIEW: 결제 심사용 안내(리포트 맛보기·상품 카드에서 '결제는 곧 열려요' 대신 결제 화면으로 이어 주기). 예전 결제대행사 시험 결제창용이었고
     2026-12-08 대표 결정(결제대행사 NHN KCP 하나)으로 false — NHN KCP 결제창을 연결한 뒤 KCP 심사에 필요하면 다시 켜요. 결제는 PAID_OPEN 잠금을 따라요.
   PARTNER_ENABLED: 동네 중개사 파트너(dongne/ — 동마다 3자리 제휴 중개사의 '우리 동네 한마디'를 브리핑 맨 아래에) 켜기. false 면 화면 어디에도 칸·링크가 없고
     dongne/ 는 '준비 중'만 보여요(검색 제외). 운영자 미리 보기: dongne/admin/ 에서 [이 기기에서 미리 보기 켜기](모닝 브리핑 운영자 모드 카카오 계정만).
     켜는 날은 서버 tools/agent-backend.gs 의 DONGNE_ENABLED 도 함께 true 로. 대표 확인 전에는 켜지 않아요.
   BILLING_OPEN: 자동결제(빌링 — 모닝 브리핑·동네 파트너 카드 등록·정기 결제) 안내 보이기. 결제대행사 NHN KCP 는 자동결제를 제공하지 않아 false 유지.
     켜는 날은 서버 tools/agent-backend.gs 의 BILLING_OPEN(그리고 PAID_OPEN)도 함께 true. false 면 약관·환불 정책의 자동 결제 조항(초안)이 숨어 있어요.
   COUNSEL_ENABLED: 고민 상담(counsel/ — 질문·전문가 답변·운영자 답변) 켜기. false 면 메뉴·링크·sitemap 어디에도 없고 counsel/ 은 '준비 중'만 보여요(검색 제외).
     운영자 미리 보기: counsel/admin/ 에서 [이 기기에서 미리 보기 켜기](모닝 브리핑 운영자 모드 카카오 계정만) + 주소에 ?preview=counsel.
     켜는 날은 서버 tools/agent-backend.gs 의 COUNSEL_OPEN 도 함께 true 로. 대표 확인 전에는 켜지 않아요.
   HEART_ENABLED: 하트(돈을 내고 충전해 고민 상담에서 쓰는 것 — counsel/heart/) 켜기. false 면 하트 칸·충전 화면이 보이지 않아요.
     켜는 날은 서버 HEART_OPEN 도 함께 true. 결제 버튼은 PAID_OPEN 도 true 여야 나와요(서버도 PAID_OPEN 이 false 면 충전 주문을 거절해요).
   MOVE_ENABLED: 이사 견적 받기(move/ — 이사업체 제휴, 견적 요청 하나를 업체 최대 3곳에 연결) 켜기. true 가 아니면 화면 어디에도 [이사 견적 받기] 버튼·칸이 없고
     move/ 는 '준비 중'만 보여요(검색 제외). 운영자 미리 보기: move/admin/ 에서 [이 기기에서 미리 보기 켜기]. 켜는 날은 서버 tools/agent-backend.gs 의 MOVE_ENABLED 도 함께 true 로.
     포인트 충전은 PAID_OPEN 도 열려야 돼요. 대표 확인 전에는 켜지 않아요.
   CHARGE_SALE_OPEN: 충전형 상품(전문가 하트 묶음 counsel/heart/ · 이사 파트너 포인트 move/partner/) 판매 화면 보이기. 대표 2026-12-08 14:09 '충전형 판매만 보류하고,
     해당 서비스 자체의 유료 결제는 유지'로 false — 충전 단추·묶음 고르기만 숨기고, 이미 가진 하트·포인트 잔액·사용·환불·내역은 그대로 보여요.
     그 대신 상담 제안·상담 요청 수락(각 3,900원)·이사 연락처 열람(규모별 기존 값)을 1건씩 카드 결제(assets/single-pay.js · pay/single/).
     서버 tools/agent-backend.gs 의 CHARGE_SALE_OPEN 과 같은 값(서버도 false 면 충전 주문을 거절). 다시 파는 날은 대표 결정 뒤 둘 다 true.
   PROACTIVE_ENABLED: '집예보가 먼저 챙겨 드려요'(놓치면 손해 보는 기한·내 단지·내 동네 변화를 묻기 전에 알려 주는 기능) 켜기. false 면 첫 화면·달력·알림 센터의
     '집예보가 먼저 챙겨 드려요' 칸, 비과세 2년·일시적 2주택 날짜, 구역 단계 알림 버튼, '집예보가 기억하는 것'(my/memory/) 링크가 보이지 않고 alerts/ 소개 페이지는 '준비 중'(검색 제외).
     운영자 미리 보기: 주소 끝에 ?preview=pro 를 붙여 한 번 열면 그 기기에서만 보여요(?preview=off 로 끔). 켜는 날은 서버 tools/agent-backend.gs 의 PROACTIVE_ENABLED 도 함께 true 로.
   PRO_TOOLS_ENABLED: 중개사 프로 도구(agent/pro/ — 손님용 단지 리포트·동네 블로그/인스타 글 자동 만들기) 켜기. false 면 agent/pro/ 는 '준비 중'만 보이고(검색 제외)
     다른 화면 어디에도 링크가 없어요. 운영자 미리 보기: 주소 끝에 ?preview=pro-tools 를 붙여 한 번 열면 그 기기에서만 보여요(?preview=off 로 끔).
     이름·로고 넣기와 손님 링크는 서버가 확인된 중개사(동네 파트너 승인)·운영자 계정에만 열어 줘요. 켜는 날은 서버 tools/agent-backend.gs 의 PRO_TOOLS_ENABLED 도 함께 true 로.
   GUIDE_ENABLED: '고민 해결 길잡이'(solve/ — 고민을 적거나 상황 단추를 고르면 짧은 질문 → 내 조건으로 계산한 해법 카드 → 다음 단계, 결과 화면 끝 '이어서 하면 좋은 것') 켜기.
     false 면 첫 화면은 예전 '단지 이름으로 물어보기' 그대로이고 solve/ 는 '준비 중'(검색 제외). 대표 미리 보기: 주소 끝 ?preview=guide (끄기 ?preview=off).
     켜는 날은 서버 tools/agent-backend.gs 의 GUIDE_ENABLED 도 함께 true 로. 운영자 화면: solve/admin/(못 알아들은 고민 빈도순).
     2026-12-03 화면만 먼저 켬(대표 승인, engine #49). GUIDE_LOG: 못 알아들은 문장·👍👎를 서버로 보내 기록 — 개인정보처리방침 보강(웹 #13)·서버 v81(90일 삭제) 배포 뒤 서버 GUIDE_ENABLED 와 함께 true.
   AI_ENABLED: 길잡이 대화창(solve/?chat=1)의 AI 상담 — 규칙이 못 알아들은 문장만 서버(guideAI)가 AI 로 '어느 고민인지·문장 속 값·되물을 질문'을 읽어 줘요.
     숫자는 늘 집예보 계산기 결과(AI 가 만들지 않음). false 면 AI 를 부르지 않아요. 운영자 미리 보기: 주소 끝 ?preview=ai(운영자 카카오 간편 로그인 기기만 서버가 받음, 끄기 ?preview=off).
     켜는 날은 서버 tools/agent-backend.gs 의 AI_ENABLED 도 함께 true 로 + 스크립트 속성 ANTHROPIC_API_KEY 필요(없으면 서버가 AI 를 끈 채 규칙 방식으로). 사용량: solve/admin/.
   VOICE_ENABLED: 말로 묻기·소리로 답하기(assets/voice.js — 단지 찾기 칸·길잡이 대화창의 마이크, 답 방식 '소리+글/글만' 고르기). 대표 결정(2026-12-02)으로 1차 출시에 포함 — 2026-12-10 켬(개인정보처리방침 개정 시행일, engine #138).
     휴대폰·브라우저 기본 기능만 써요(추가 비용 0원, 서버 설정 없음). 숫자는 집예보 계산 결과만 읽어요. 대표 미리 보기: 주소 끝 ?preview=voice(끄기 ?preview=off).
   LAND_ENABLED: 땅 위험 신호 체크(land/ — 기획부동산 피해 예방: 읍·면·동 지분거래 급증 신호·주변 같은 지목 실거래 비교) 켜기. false 면 land/ 는 '준비 중'만 보이고(검색 제외)
     첫 화면·전체 기능·사이트맵 어디에도 링크가 없어요. 대표 미리 보기: land/ 주소 끝에 ?preview=land 를 붙여 한 번 열면 그 기기에서만 보여요(끄기 ?preview=off).
     켜는 날: node tools/land-launch.js --apply (이 값 + 검색 제외 해제 + 첫 화면 단추·전체 기능 줄·사이트맵, docs/launch_checklist.md). 서버 쪽 설정은 없어요.
   GUARD: 내 전셋집 지킴이(jeonse/guard/ — 등기 변동 감시) 무료 수·가격(대표 승인 2026-11-27 10:59 · 값 확정 11:01).
     freeHomes = 카카오 간편 로그인 회원이 무료로 지킬 수 있는 집 수(1) · freeHomesSubscriber = 모닝 브리핑 구독자는 이만큼 무료(3)
     extra = 무료 수를 넘는 집 1곳 한 달(30일) 값(900원) · read = '등기 바로 확인'(쉽게 읽는 등기부 포함) 1건 값(1,500원) · maxMonths = 한 번에 신청할 수 있는 최대 달 수(#86 결제 대행사 심사: 3개월 = 90일까지).
     서버 tools/agent-backend.gs 의 JG_PRICE 도 같은 값으로 바꿔야 해요(무료 수·결제 금액은 서버가 정하고 대조 · node tools/guard-test.js 가 두 값을 비교).
     업체 원가는 서버 JG_VCOST(엔진 docs/pricing_policy.md 원가표). 회원 무료는 서버 GUARD_ENABLED + 업체 키가 있으면 열리고(결제 없음),
     추가 집·등기 바로 확인 결제 버튼은 PAID_OPEN + 서버 GUARD_ENABLED + 업체 키가 모두 있을 때만 열려요.
     무료 안내('알림이 오면 이렇게 하세요'·내가 뗀 등기부 올리기)는 이 값과 상관없이 늘 보여요.
   ADS_PROTO: 분양 광고 시안(assets/ads-proto.js — 홈 피드 카드·지도 'AD' 핀·분양 목록 카드·계산 결과 아래 '예산에 맞는 분양', 모두 '예시 광고') 켜기.
     false 면 화면 어디에도 칸이 없어요. 대표 미리 보기: 주소 끝 ?preview=ads 를 붙여 한 번 열면 그 기기에서만 보여요(끄기 ?preview=off). 설계: 비공개 엔진 docs/ads/ads-plan.md.
   LAB_ENABLED: 집예보 연구소(lab/ — 공개 자료로 계산한 연구·통계, 출처·방법·한계·수정 이력). 대표 결정(2026-11-29)으로 공개(true). false 면 lab/ 은 '준비 중'만 보여요.
   LEADS_ENABLED: 분양 상담 연결(성과형 리드 — assets/leads.js · 광고 카드 [상담 받기] → 동의 화면·휴대폰 확인 · my/leads/ 내 상담 신청 · lead/confirm/ 손님 확인 ·
     ad/console/ 광고주 관리 화면) 켜기. false 면 화면 어디에도 단추·링크가 없고 세 화면은 '준비 중'(검색 제외). 단가·등급·자동 환불 규칙은 assets/leads-core.js 한 곳.
     대표 미리 보기: 주소 끝 ?preview=leads 로 한 번 열면 그 기기에서만 '예시 흐름'(서버로 보내지 않음)이 보여요(끄기 ?preview=off).
     켜는 날은 서버 tools/agent-backend.gs 의 LEADS_ENABLED 도 함께 true + 함수 setupLeads 한 번 실행. 변호사 검토(엔진 docs/legal_review.md) 전에는 켜지 않아요.
   ASSISTANT_ENABLED: 내 비서(assistant/ — 관심 지역·단지·주제와 내 일정에 맞춘 카드: 오늘의 한 줄·관심 단지 새 거래·공식 발표 요약·내 일정 D-day·다음에 할 일) 켜기.
     false 면 assistant/ 는 '준비 중'만 보이고(검색 제외) 첫 화면·메뉴·사이트맵 어디에도 링크가 없어요. 고른 것·일정은 이 기기 안에만 저장(서버 전송 없음).
     대표 미리 보기: assistant/ 주소 끝에 ?preview=assistant 를 붙여 한 번 열면 그 기기에서만 보여요(끄기 ?preview=off). 설계: 비공개 엔진 docs/collab/37-ai-assistant-launch.md(#162).
     2단계(2026-12-04): 앱 안 채팅 — 비서가 먼저 말 걸기 + 동의한 사람만 기기 안 기억(assets/amem.js) + 알림(assets/asst-push.js·sw.js push).
     2026-12-09 일반 공개(대표 09:47 원문 '집예보 홈페이지에 다른 사람들도 내 비서 사용할 수 있게 지금 바로 수정해. 다양한 피드백을 받아보고 개선점을 찾아야 되니'):
     누구나 하단 탭 '내 비서'·홈 [내 비서에게 물어보기]·assistant/ 로 써요. 답은 자체 규칙·계산 + 혼합 경로(언어모델 자리는 기기 안 모의 — 비용 0원).
     대표 전용 원고(assistant/owner-msg.json)·AI 시험 연결·시험 발송 기기 정보·미리 보기 띠는 미리 보기 기기에서만(일반 방문자에겐 안 보임 — tools/asst-public-test.js).
   ASSISTANT_FB_TEXT: 답 피드백(👎 '무엇이 아쉬웠나요?')에 짧은 글·내 질문 글 보내기 칸 보이기. 개인정보처리방침 수정(대표 승인) 전에는 false —
     그동안은 👍/👎·정해진 보기만 익명으로 보내요(assets/asst-fb.js · 서버 v98 action=asstFb, 시트 '비서피드백'). 켜는 날은 서버 ASST_FB_TEXT 도 true.
   PUSH_OPEN: 내 비서 휴대폰 알림(웹 푸시) 일반 공개. false 면 일반 방문자에겐 [휴대폰 알림 켜기 · 준비 중](누를 수 없음) — 미리 보기 기기만 알림 신청.
     켜는 날: 개인정보처리방침에 '웹 알림 구독 정보' 항목 공개(대표 승인) 뒤 서버 스크립트 속성 PUSH_PUBLIC=1(v98) + 이 값 true.
   LLM_PUBLIC: 내 비서 실제 AI(서버 action=llm) 일반 공개. false 면 일반 방문자는 서버를 부르지 않고 기기 안 규칙·모의 경로만(비용 0원).
     켜는 날: 개인정보처리방침에 AI 처리 위탁·국외 이전(OpenAI) 항목 공개(대표 승인) 뒤 서버 스크립트 속성 LLM_PUBLIC=1(v98) + 이 값 true.
     서버가 강제하는 한도(v98, 대표 2026-12-09 10:44): 예산 스크립트 속성 LLM_BUDGET_KRW(기본 50,000원)의 80%·90%에서는 대표에게 메일만(계속 실제 AI),
     100%에 닿을 때만 일반 방문자 기본 답 + 즉시 메일 + 화면 '지금은 기본 답으로 안내해요'. 남용 방지: 기기당 하루 LLM_PUB_DEV_DAY(100회)·하루 전체 LLM_PUB_DAY_N(5,000회).
   CONSENT_UI: 내 비서 '실제 AI 상담·휴대폰 알림·피드백 질문 글' 선택 동의 카드와 내 정보 보기·전부 지우기(assets/asst-consent.js — 대표 2026-12-10 10:41 ④).
     false 면 일반 방문자에게 안 보이고 미리 보기 기기 설정 안에서만 보여요(문구 확인용). 켜는 순서는 engine 47 문서 15장: 변호사 회신 반영 → 처리방침 PR #62 머지·시행 →
     이 값 true(동의 카드 공개 + 실제 AI 는 동의한 기기만) → 그다음 LLM_PUBLIC. 되돌리기: false.
   ASSISTANT_LLM: 내 비서 혼합형(engine #141·#142) — 복잡한 문장만 '무엇을 계산할지 계획'을 언어모델 창구(assets/llm-gateway.js)에 묻고, 숫자는 집예보 계산 도구(assets/assistant-tools.js)로만.
     'mock' = 시험용 모의 응답(기기 안에서 끝, 바깥 전송·비용 0원 — 내 비서 미리 보기에서만 씀) · 'off' = 끔(자체 길잡이만).
     실제 공급자('a'·'b')는 대표 별도 승인(#144 비용 · #145 개인정보) + 열쇠 등록 전에는 동작하지 않아요(빈 껍데기). 일반 공개 화면에서는 이 값과 상관없이 쓰지 않아요.
     'server' = (v86, 대표 승인 2026-12-05 09:12 내부 시험) 서버(Apps Script action=llm)가 OpenAI GPT-6 Luna·GPT-6.2 Sol 을 대신 불러요. 키는 서버 스크립트 속성 OPENAI_API_KEY 에만.
       내 비서 미리 보기 설정 안 'AI 시험 연결' 칸에 시험 코드(서버 LLM_TEST_CODE 와 같은 값)를 넣은 기기만 실제 AI. 키·코드가 없으면 지금처럼 모의 응답.
   AI_ENDPOINT·AI_WORKER_URL: 내 비서 실제 AI 상담을 어느 서버로 보낼지(대표 승인 2026-12-10 19:08 — engine 47 문서 24장). 'gas' = 기존 구글 서버(Apps Script) · 'worker' = 새 AI 상담 서버
     (Cloudflare Workers, 답을 실시간으로 흘려보냄 — 주소 AI_WORKER_URL). 'worker' 여도 새 서버가 실패·시간 초과면 같은 요청을 구글 서버로 자동 재시도(assets/asst-stream.js).
     12/12(engine docs/collab/58 1순위) 'worker' 로 전환 — 새 서버가 일반 공개(코드 없는 방문자)도 같은 하나의 월 예산·한도로 받음(wk4·서버 v123). 되돌리기: 'gas'. 이 기기만 바꿔 보기(시험·비교): localStorage jdj_ai_ep = worker|gas. 결제·회원·베타 링크 등 나머지는 늘 구글 서버.
   HOME2_ENABLED: 새 홈(assets/home2.js·home2.css — 대표 지시 2026-12-05 10:07 '홈에 글씨가 너무 많다': 질문 칸 하나 + 오늘 나에게 중요한 것 1장 + 바로가기 9개 + 소식 요약) 켜기.
     false 면 지금 홈 그대로. 대표 미리 보기: 홈 주소 끝에 ?preview=home2 를 붙여 한 번 열면 그 기기에서만 새 홈(끄기 ?preview=off). 검색 노출·사이트맵은 바뀌지 않아요.
     섹션 분류·문구: 비공개 엔진 docs/collab/40-home-simplify.md. 시험: tools/home2-test.js. 켜는 날은 대표 승인(일반 공개).
   PUSH_PUBLIC_KEY: 웹 푸시 공개 열쇠(VAPID public key — 공개해도 되는 값). 비어 있으면 서버(action=pushKey, 스크립트 속성 VAPID_PUBLIC_KEY)에서 읽고, 그것도 없으면 '알림 받기'는 준비 중·시험 알림만.
     비밀 열쇠(VAPID_PRIVATE_KEY)는 GitHub Secrets 에만 — 이 파일·화면에는 절대 넣지 않아요.
     일반 공개는 대표 승인 뒤(엔진 37 문서 4장). 2단계(웹 푸시·메일 선택)는 서버 설정과 개인정보처리방침 항목이 함께 필요해요.
   FUTURE_ENABLED(이 목록에 없으면 꺼짐): 미래가치(단지 앞날 점수·순위·예측 적중 기록·미래가치 상세 리포트) 공개. 대표 결정(2026-12-04·12/18): 미래예측은 2차 출시 —
     꺼져 있는 동안 지도 점수 보기(map/), 홈 바로가기(assets/home2.js — 첫 칸은 '부동산 통계' stats/), 전체 기능(all/ 의 [data-fv] 칸), 순위의 '미래가치 순위' 탭(rank/)을 숨김.
     코드·화면 파일은 지우지 않음. 켜는 날은 대표 승인(보호 영역). 이 기기만 미리 보기: 주소 끝 ?preview=fv 또는 localStorage jdj_fv_preview = '1'.
     all/·rank/ 은 이 파일을 싣지 않아 같은 값(FV_LIVE = false)을 화면 안에 따로 둠 — tools/fv-gate-test.js 가 대조.
   SITE_VERIFY_DAUM: 다음 웹마스터도구 PIN 코드 줄 전체('#DaumWebMasterTool:…'). 넣으면 robots.txt 맨 아래에 붙어요. */
window.JDJ_SITE = {
  SITE_URL: 'https://chrisjangdaejang-ux.github.io/jangdaejang-calc',
  SITE_VERIFY_NAVER: '',
  SITE_VERIFY_GOOGLE: '',
  SITE_VERIFY_DAUM: '',
  SITE_NAME: '집예보',
  KAKAO_JS_KEY: '58a1dc9a4dda1516b4316ea72ca03348',
  MAP_ENGINE: '',
  VWORLD_KEY: '',
  COMMUNITY_ENABLED: false,
  PARTNER_ENABLED: false,
  COUNSEL_ENABLED: false,
  HEART_ENABLED: false,
  MOVE_ENABLED: false,
  PROACTIVE_ENABLED: false,
  PRO_TOOLS_ENABLED: false,
  GUIDE_ENABLED: true,
  ATTACH_ENABLED: true,   // 내 비서 사진·PDF 첨부 + 전세 안전 점검 서류 올리기 안내(engine #279, 1차 출시 필수 — 12/19 공개)
  GUIDE_LOG: false,
  AI_ENABLED: false,
  VOICE_ENABLED: true,
  LAND_ENABLED: true,
  ASSISTANT_ENABLED: true,
  /* 주변 생활 선택 자료 켜기(assets/near-core.js optOn): 미세먼지 air/now.json — 한국환경공단 에어코리아 측정소 674곳 공식 위치·원래 측정값(대표 공개 승인 2026-12-25 10:02, 엔진 living_api AIR_RULE) ·
     지하철 출구 subway/exit.json — 공개 파일이 생겨(2026-12-27 확인) 단지 상세·지도 카드에 보여요. 파일이 없어지면 칸만 비어요 */
  NEAR_AIR: true,
  NEAR_EXIT: true,
  /* ACCT_SYNC_LIVE: 회원 비서 기록·대화 기록 계정 저장과 가입 동의 화면(engine #377). 개인정보처리방침 개정(대표 승인 12/15 09:57 — 일반 소비자 AI 앱 가입 동의 수준, 변호사 검토 생략) 반영과 함께 true */
  ACCT_SYNC_LIVE: true,
  /* 처리방침 '시행 7일 전 공지' 약속(9장) — 12/15 공지, 12/22 00:00(한국 시각)부터 일반 회원에게 동의 화면·계정 저장. 그 전에는 운영자 미리 보기 기기만 */
  ACCT_SYNC_FROM: '2026-12-22T00:00:00+09:00',
  ASSISTANT_FB_TEXT: false,
  PUSH_OPEN: true,   // 대표 12/29 10:00·10:28 '누구든 … 지금 다 적용하라고' — 전체 공개
  LLM_PUBLIC: true,   // 대표 12/12 08:14~08:22 모든 방문자 외부 AI(처리방침 #62 12/12 시행)
  CONSENT_UI: false,
  HOME2_ENABLED: true,   /* 대표 승인 12/15 13:16 — 새 홈 전체 공개(질문창은 집예보 비서 하나) */
  ASSISTANT_LLM: 'server',
  AI_ENDPOINT: 'worker',   // 12/12 58 문서 1순위 전환 — 운영 확인: wk4 일반 공개 상태 live·pub · Luna 답 1.7초 (Actions 48940373629), 시험 64턴 p50 1.8초·p95 4.2초 (48937059397)
  AI_WORKER_URL: 'https://jipyebo-ai.chrisjangdaejang.workers.dev',
  PUSH_PUBLIC_KEY: '',
  LAB_ENABLED: true,
  BILLING_OPEN: false,
  PAID_OPEN: false,
  CHARGE_SALE_OPEN: false,
  PAY_REVIEW: true,   // 2026-12-09 14:40 대표: 카드사 심사 신청 준비(심사 대상 리포트 실제 KCP 결제창 검증) — 서버 KCP_REVIEW_OPEN=true 일 때만 실제로 열림
  ADS_PROTO: false,
  LEADS_ENABLED: false,
  ALLBLD_ENABLED: false,   // 전국 모든 건물(지도·지번 찾기) — 모두에게 켜는 날은 대표 허락 뒤. 미리 보기: 지도 주소 끝 ?preview=allbld 로 한 번 열면 그 기기에서만(끄기 ?preview=off)
  ALLBLD_DATA: 'https://jipyebo-bld.chrisjangdaejang.workers.dev/',   // 건물 자료의 지금 판을 가리키는 곳(끝에 /). 그 아래 current.json {v: 판 이름, g: 자리 a|b, n: 묶음 수}. 비어 있으면 켜도 꺼진 것과 같음
  ALLBLD_PARTS: 'https://jipyebo-bld-{g}{i}.chrisjangdaejang.workers.dev/',   // 건물 파일 묶음 주소({g} 자리, {i} 묶음 번호). 정적 파일 전용이라 AI 상담 서버의 하루 요청 한도를 쓰지 않음. 아직 만들지 않은 주소
  GUARD: { freeHomes: 1, freeHomesSubscriber: 3, extra: 900, read: 1500, maxMonths: 3, freeMaxMonths: 24 }
};
/* 미래가치 2차 출시(대표 12/04·12/18) — 창 제목·검색 설명(meta·ld+json)은 1차 화면에 맞춘 글이 기본이고, 미래가치를 켜면(FUTURE_ENABLED · ?preview=fv · jdj_fv_preview=1)
   원래 글([data-fv-text] 글자 · [data-fv-content] meta 내용)로 되돌려요. 설정 파일을 싣지 않는 순위(rank/)는 같은 처리를 화면 안에 둠(tools/fv-gate-test.js 가 대조). */
/* 처음부터 숨겨 둔 미래가치 칸([data-fv][hidden])은 칸 모양(display:flex·grid)보다 우선해 숨김 — 홈·미래가치·소개·상품 안내 공용 */
(function () { var D = typeof document === 'object' ? document : null; if (!D || typeof D.getElementById !== 'function' || typeof D.createElement !== 'function' || D.getElementById('jdjFvCss')) return; var s = D.createElement('style'); s.id = 'jdjFvCss'; s.textContent = '[data-fv][hidden],[data-fv-off][hidden]{display:none!important}'; var P = D.head || D.documentElement; if (P && P.appendChild) P.appendChild(s); })();
window.JDJ_FV_ON = function () { try { var S = window.JDJ_SITE || {}; return S.FUTURE_ENABLED === true || /[?&]preview=fv(&|$)/.test(location.search) || localStorage.getItem('jdj_fv_preview') === '1'; } catch (e) { return false; } };
window.JDJ_FV_RESTORE = function () {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-fv-text]').forEach(function (e) { e.textContent = e.getAttribute('data-fv-text'); e.removeAttribute('data-fv-text'); });
  document.querySelectorAll('[data-fv-content]').forEach(function (e) { e.setAttribute('content', e.getAttribute('data-fv-content')); e.removeAttribute('data-fv-content'); });
  /* 처음부터 숨겨 둔 미래가치 칸([data-fv][hidden] — 상품 안내 premium/·홈·리포트의 미래가치 상세 리포트 안내)은 보이고, 대신 보이던 글([data-fv-off])은 숨겨요 */
  document.querySelectorAll('[data-fv][hidden]').forEach(function (e) { e.hidden = false; });
  document.querySelectorAll('[data-fv-off]').forEach(function (e) { e.hidden = true; });
};
(function () { if (typeof document === 'undefined' || !window.JDJ_FV_ON()) return; window.JDJ_FV_RESTORE(); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.JDJ_FV_RESTORE); })();
/* 서비스 이름 채우기: 화면의 [data-site-name] 칸은 SITE_NAME, [data-brief-name] 칸은 '{SITE_NAME} 모닝 브리핑'(값이 있으면 뒤에 붙임) */
(function () {
  function fill() {
    var S = (window.JDJ_SITE && window.JDJ_SITE.SITE_NAME) || '집예보', N = S + ' 모닝 브리핑';
    document.querySelectorAll('[data-site-name]').forEach(function (el) { el.textContent = S; });
    document.querySelectorAll('[data-brief-name]').forEach(function (el) { el.textContent = el.getAttribute('data-brief-name') ? N + ' ' + el.getAttribute('data-brief-name') : N; });
    brandTitle(S);
  }
  /* 창 제목(브라우저 탭·PC 창·휴대폰 최근 앱 목록)에 서비스 이름이 없으면 뒤에 ' | 집예보'를 붙임(대표 2026-12-10 브랜드 통일).
     화면 파일에는 서비스 이름을 직접 쓰지 않는 화면(상담·살아보니 등)도 창 제목에는 이름이 보이게. 화면이 나중에 제목을 바꿔도 다시 붙임 */
  /* <title data-site-prefix>비서 — …</title> 처럼 표시한 화면은 앞에 붙임('집예보 비서 — …'). 휴대폰 '홈 화면에 추가' 이름(apple-mobile-web-app-title)·
     앱 이름(application-name)도 SITE_NAME 으로 — 화면 파일에 서비스 이름을 직접 쓰지 않는 화면도 설치 이름이 '집예보'가 되게 */
  function brandTitle(S) {
    var el = document.querySelector('title'), pre = !!(el && el.hasAttribute && el.hasAttribute('data-site-prefix'));
    var fix = function (x) { return !x ? S : x.indexOf(S) >= 0 ? x : pre ? S + ' ' + x : x + ' | ' + S; };
    var t = document.title || '';
    if (fix(t) !== t) document.title = fix(t);
    if (el && !el.__jdjBrand && typeof MutationObserver !== 'undefined') {
      el.__jdjBrand = 1;
      new MutationObserver(function () { var x = document.title || ''; if (fix(x) !== x) document.title = fix(x); }).observe(el, { childList: true, characterData: true, subtree: true });
    }
    if (document.head && document.createElement) ['apple-mobile-web-app-title', 'application-name'].forEach(function (n) {
      var m = document.querySelector('meta[name="' + n + '"]');
      if (!m) { m = document.createElement('meta'); m.setAttribute('name', n); document.head.appendChild(m); }
      if (m.getAttribute('content') !== S) m.setAttribute('content', S);
    });
  }
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();
