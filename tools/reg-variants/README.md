# 등기부 서류 올리기 — 형태별 시험(가상 데이터만)

대표 12/28 "다양한 경우를 테스트한 거 맞아?" — 지금까지 등기부 시험 문서(`tools/fixtures/reg-sample-a.*` 등)는 **한 등기 줄이 한 줄로 이어진** 깔끔한 글자라 실제 열람 PDF(표 칸 안에서 주소·이름이 여러 줄로 나뉨)·사진·캡처를 대신하지 못했어요. 이 폴더는 사용자가 실제로 올릴 법한 형태로 같은 내용을 만들어 **실제 브라우저의 기기 안 판독(pdf.js·tesseract)** 으로 읽고, 두 화면 길에서 결과를 채점해요.

- A = 전세 안전 점검 '내가 뗀 등기부 올리기'(`assets/reg-upload.js`) · B = AI 비서 '사진·PDF 첨부'(`assets/doc-attach.js`)
- 이름·주소·회사·금액은 모두 지어낸 값(가상구·시험동·예시시, 김가상·박시험, 가상은행·가상자산신탁 …). 실제 등기부·사진 없음. 서버·외부 AI로 보내지 않음.

| 파일 | 하는 일 |
|---|---|
| `cases.py` → `cases.json` | 경우 15개(아파트·오피스텔·빌라·단독주택·토지·계약서·건축물대장)와 기대 결과(지금 집주인·살아 있는 권리·위험 표시) |
| `make.py` | 인터넷등기소 모양 PDF(글자층)·등기목적 칸 넓힌 PDF·스캔 PDF·사진(바로/기울어짐/어두움/반사/아래 잘림/여러 장)·PDF 보기 캡처·다른 앱 재구성 캡처(정순/역순, 워터마크·이름 김**) 만들기 |
| `run.py` + `harness.html` | 로컬 Chrome 에서 실제 서비스 파일로 판독 → parseText 에 들어간 글자를 `fixtures/` 에 저장(화면 결과와 재현 결과가 같은지도 점검) |
| `grade.js` · `report.js` | 채점: pass · safe(흐린 사진에서 판독 불가로 멈춤 — 허용) · miss(깨끗한 입력인데 판독 불가) · fail(취득일 틀림·공동 소유자 목록 빔 등) · **fatal(틀린 단정)** · **nores(결과 미획득 — 판독 글자 없음·모르는 폼·모르는 멈춤 코드)**. 결과마다 정확한 실패 서명 `sig` 와 안전 관문 코드 `safety` |
| `check.js` | 합격 판정(아래 '합격 기준') — CI 시험과 메타 시험이 함께 씀 |
| `../reg-variants-test.js` | CI 회귀 시험 — `check.js` 로 판정. **exit 0 은 '알려진 실패 말고 새로 나빠진 게 없음'이지 제품 합격이 아님**(마지막 줄 fatal·miss 수를 볼 것) |
| `../reg-variants-meta-test.js` | 메타 시험 — 시험이 새 실패를 정말 잡는지(임시 사본을 일부러 망가뜨려 확인. ChatGPT QA #925 재현 4개 + 덧붙인 경우) |
| `known-fail-make.js` | 알려진 실패 목록 **줄이기만**(고쳐진 키 빼기·서명 줄이기). 새 실패 자동 등록 안 함 |

## 합격 기준(ChatGPT QA #925 HOLD 1~4 반영, 12/28)

1. **모집단 전수**: `cases.json` 의 경우 × `forms` × A·B 정확한 키(지금 164개)가 각각 정확히 1번 채점돼야 해요. fixture 누락(→ nores)·중복·파일 이름 불일치·`cases.json` 에 없는 경우/폼·모르는 폼·A/B 실행 결과 없음·`known-fail.json` 의 모집단 밖 키는 모두 실패. (예전 '최소 100건' 조건은 없앰)
2. **정확한 실패 서명으로만 면제**: `known-fail.json` 키마다 `sig`(원인 코드 + 필드별 기대·관측, 예 `lien:n:extra=12000`·`owner:want=박*험(2025-09-01):got=가*인(2010-01-01)`). 같은 키라도 서명에 없는 위험 코드(owner·co-owners·ownerAt·recent·flag·lien·notreg-diagnosed)가 생기거나 판정이 나빠지면 실패. 서명 없는 키 면제도 실패.
3. **안전 관문(늘 켜짐, 면제 없음)**: `S:none`(살아 있는 권리를 '없어요') · `S:assert`(위험이 있는데 '큰 위험 신호 없어요') · `S:auto`(판독 불가가 아닌데 선순위 채권 합계가 틀린 채로 자동 입력 — A `show()`→`onResult`, B 모아서 보기 `debt`). 지금 164키 중 0건이라 예외 목록 없이 바로 실패.
4. **결과 미획득과 거절 구분**: `nofixture`·모르는 폼·모르는 멈춤 코드(`none` 등)는 `nores` 실패. 등기부가 아닌 서류는 실제 거절 코드(A: `reg-upload.js` `JDJ_REGUP.ERR` 의 코드·`multi`·`weak`, B: `type:*`·`regFail`)로 멈췄을 때만 pass.
5. `grade()` 는 소유자 이름이 맞을 때도 **취득일(ownerAt)** 을 비교하고(다르면 fail), 기대 취득일이 열람일 3개월 안인데 최근 소유권 변경 경고가 빠지면 fatal. 공동 소유는 이름·지분 목록을 비교하고 목록이 비면 명시 실패.
6. A 의 실제 화면 결과(run.py 가 실제 `reg-upload.js` 화면에서 받은 멈춤 코드·결과 보임·'원본과 맞춰 봤어요' 단추)와 재현이 하나라도 다르면 실패.

## 실제 함수 / 재구현 경계(중요)

| 단계 | A(전세 안전 점검) | B(AI 비서 첨부) |
|---|---|---|
| 판독(pdf.js·tesseract) | **실제** — run.py 가 실제 `reg-upload.js` `mount` 화면에 파일을 넣어 얻은 글자(fixture) | **재구현** — `harness.html runB` 가 `doc-attach.js` readAll 순서를 다시 짬(OCR 은 A 결과 재사용) |
| 문서 종류 | — | **실제** `doc-read.js detect` |
| 등기 나누기 | **실제** `guard-core.js parseText` | **실제** `guard-core.js parseText` |
| 멈춤 분기(multi·weak·notreg) | **재구현**(`grade.js outcome` — `read0` 는 `mount` 안 닫힌 함수). 대신 실제 화면 결과와 대조(기준 6) | **재구현**(`doc-attach.js result()` 분기 — IIFE 안 닫힌 함수) |
| 화면 요약·진단 | **실제** `JDJ_REGUP.render`(Node vm 으로 `reg-upload.js` 를 불러 가짜 상자에 그림 → 화면에 넘기는 진단 그대로) | **실제** 같은 `JDJ_REGUP.render`(`doc-attach.js` 도 이 함수로 그림) |
| 자동 입력 조건 | **재구현** `!sum.unsure`(`show()` → `onResult`) | **재구현** `!sum.unsure`(모아서 보기 `debt`) |

재구현이 남은 이유: `read0`·`show`(reg-upload.js)와 `result`(doc-attach.js)는 화면 안 닫힌 함수라 밖에서 부를 수 없고, 꺼내려면 제품 파일을 고쳐야 해요. 지금은 다른 담당이 `guard-core.js` 파서를 고치는 중이고 이 PR 은 시험 코드만 바꾸기로 해서 제품 파일은 건드리지 않았어요. 제품 쪽에서 두 화면의 '멈춤·자동 입력 판단'을 순수 함수(예: `JDJ_REGUP.decide(reg, ocr)`)로 내보내면 `grade.js outcome`·자동 입력 조건을 그 함수 호출로 바꿔야 해요. 두 경로 실제 UI 시험(화면 소유자·권리·자동 입력 대조, 실기기)은 따로 필요해요.

다시 돌리기: `python3 tools/reg-variants/make.py /tmp/rv && python3 tools/reg-variants/run.py /tmp/rv` (Chrome·pdftoppm·Pillow 필요, 약 10분) → `node tools/reg-variants-test.js && node tools/reg-variants-meta-test.js`

## 2026-12-28 근본 수정 뒤(PR #924 후속 브랜치 fix/reg-parse-root-1228)

164키: **pass 93 · 판독 불가로 멈춤 miss 45 · 흐린 사진 safe 26 · 치명 0** (첫 측정 pass 8 · 치명 36). 인터넷등기소 글자층 PDF(pdf·pdf-wide) 52키는 전부 pass.
남은 miss 는 모두 '판독 불가 — 원본 확인 필요'로 멈춘 것(틀린 단정 없음): 스캔·사진의 1·2번 줄 번호를 둘 다 못 읽음, 표 칸이 깨져 줄이 붙음, 재구성 캡처 일부(신탁 귀속 줄) 등.
`tools/reg-summary-match-test.js` 가 판독 완료 결과를 기대값·맨 뒤 요약과 ①집주인·단독/공유 ②갑구 기타 권리 ③을구 건수·금액 ④말소 기준으로 100% 대조해요(다름 0).
'판독 불가라 집주인을 비워 둠'은 틀린 단정이 아니라서 채점 서명이 `held:owner:…`(위험 코드 아님)예요.

## 2026-12-28 첫 측정(A 길 — B 길도 모든 경우 같은 판정)

✅ 맞게 다 읽음 · 🟡 판독 불가로 멈춤(흐린 사진 — 허용) · ⬜ 판독 불가·등기부 못 찾음(읽었어야 함) · ❌ 틀린 단정

| 경우 | pdf | pdf-wide | scan | photo-ok | photo-tilt | photo-dark | photo-glare | photo-crop | photo-pages | shot-viewer | shot-recon | shot-recon-rev |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| apt-basic | ❌ | ❌ | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | ⬜ | ⬜ |
| apt-trust-done | ❌ | ❌ | ⬜ | ⬜ |  |  |  |  | ❌ |  | ⬜ | ⬜ |
| apt-trust-live | ⬜ | ⬜ | ⬜ | ⬜ |  |  |  |  |  |  | ⬜ |  |
| villa-co | ⬜ | ⬜ | ⬜ | ⬜ | 🟡 |  |  |  |  |  |  |  |
| villa-co-to-single | ❌ | ❌ |  | ⬜ |  |  |  |  |  |  |  |  |
| house-single-to-co | ❌ | ❌ | ⬜ | ⬜ |  |  |  |  |  |  |  |  |
| officetel-risk | ⬜ | ⬜ | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | ⬜ |  |
| apt-lease | ❌ | ❌ | ⬜ | ⬜ |  | 🟡 |  |  |  |  | ⬜ |  |
| apt-all-cancelled | ❌ | ❌ | ⬜ | ⬜ |  |  | 🟡 |  |  |  | ⬜ |  |
| house-jeonse | ❌ | ❌ | ⬜ | ⬜ | ❌ |  |  |  |  |  |  |  |
| land | ⬜ | ⬜ | ⬜ | ⬜ |  |  |  |  |  |  |  |  |
| apt-long | ❌ | ❌ | ⬜ |  |  |  |  | 🟡 | ⬜ | ⬜ |  |  |
| villa-prov | ⬜ | ⬜ | ⬜ | ⬜ |  |  |  |  |  |  |  |  |
| not-contract | ✅ |  |  | ✅ |  |  |  |  |  |  |  |  |
| not-bldgledger | ✅ |  |  | ✅ |  |  |  |  |  |  |  |  |

원인 코드(자세히는 `known-fail.json` causes)
- **R1 줄 번호 오인**: 앞 줄 끝 숫자(주소 '시험로 10', '(2024카단1234)')가 순위번호로 잡히고 진짜 순위번호는 등기목적에 섞임(`guard-core.js` ROW·PURP 앞부분 `[가-힣0-9()·\s]{0,30}?`, CAND). → 'N번…말소'가 안 맞아 **말소된 가압류·근저당이 살아 있다고**, 신탁 귀속 뒤 매매 줄 목적이 '말소4소유권이전'이 되어 **지금 집주인을 신탁 귀속 회사로** 표시. 빈 번호는 '번호 없음' 판독 불가. 한 줄 한 줄 평평한 글자로 바꿔도 주소가 숫자로 끝나면 같은 오류.
- **R2** 사진·스캔 OCR 이 표 세로줄을 `| ㅣ _ !` 로 읽어 줄 모양이 깨짐 → 등기부 모양 못 찾음(이 글자만 지우면 52건 중 15→41건이 등기부로 인식).
- **R3** 지분전부이전으로 단독이 된 뒤에도 공동 소유로 표시 · **R4** '소유권일부이전' 목적 이름이 없어 단독 소유로 표시
- **R5** 다른 앱 재구성 캡처는 '접수' 글자 때문에 줄로 못 나눔(다른 담당 수정 중 — 이 시험이 스크롤 겹침 중복·역순 집주인도 확인)
- **R6** 판독 불가 상태에서도 '집주인'·'있어요'를 단정 표시
