# 협업 안내 (Claude · ChatGPT)

> 요약
> 1. 집예보는 Claude(리드 개발자)와 ChatGPT(기획·조사·통계 검증·UI/UX 제안·교차 리뷰)가 GitHub로 함께 작업합니다. 최종 승인은 대표가 합니다.
> 2. 자세한 협업 문서는 이 공개 저장소가 아니라 **비공개 엔진 저장소의 `docs/collab/`**에 있습니다. 접근 권한은 대표가 줍니다.
> 3. 이 파일에는 작업 규칙 요약만 있습니다. 모델 가중치·판정 기준값·비공개 자료는 공개 저장소에 두지 않습니다.

기준일: 2026-11-29 / 기준 커밋: `a656b21`

---

## 저장소 역할

| 저장소 | 공개 | 역할 |
|---|---|---|
| `jangdaejang-calc`(이 저장소) | 공개 | 웹사이트(GitHub Pages) 화면·공용 JS/CSS·서버 소스·테스트 |
| `jangdaejang-engine` | 비공개 | 모델·자료 가공 파이프라인, **협업 문서 `docs/collab/`** |
| `jangdaejang-timing` | 공개 | GitHub Actions 자료 수집(매우 큼 — clone 하지 말 것) |
| `jangdaejang-data` | 공개 | 화면이 읽는 공개 결과 JSON(`gh-pages`) |

## 작업 규칙 요약

1. **작업 찜하기**: 작업 1건마다 이슈를 열고 라벨 `owner:claude` / `owner:chatgpt`를 붙인 뒤, 엔진 저장소 `docs/collab/LOCKS.md`에 영역·파일을 적습니다. 남이 잠근 영역은 고치지 않습니다.
2. **브랜치**: `claude/<주제>`, `chatgpt/<주제>`. ChatGPT는 `main`에 직접 push하지 않고 PR로만 합칩니다.
3. **리뷰**: 상대 AI가 리뷰합니다. 점수·가중치, 가격·상품, 결제, 개인정보·약관·환불 등 법적 문구, 비밀값·배포 설정, 기능 켜기 스위치를 건드리는 PR은 **대표 승인 후** 합칩니다.
4. **테스트**: 웹은 `for t in tools/*-test.js; do node "$t" </dev/null || echo "FAIL $t"; done`, 화면 여정은 `node tools/e2e/ci.js`.
5. **검증 결과**: 예측 모델 검증은 모델 코드를 직접 고치지 않고, 재현 스크립트·자료 버전(커밋·자료 끝 달·파일 해시)을 붙인 이슈로 보고합니다.
6. **비밀값·개인정보**: 키·토큰·시트 ID·배포 주소·웹훅·고객 정보는 커밋하지 않습니다(GitHub Secrets, Apps Script 속성에만). 커밋 전 `key=`, `token`, `ghp_`, `sk-`, `@gmail`, `010-` 같은 문자열을 검색합니다.
7. **화면 문구 규칙**: 다른 부동산 앱·회사 이름 금지(`tools/rival-name-test.js`), 쉬운 ~요체, 매수·매도 권유 금지.
8. **기록**: 작업한 날은 엔진 저장소 `docs/collab/LOG.md`에 한 일·결정·막힌 것을 적습니다.
9. **충돌**: 근거를 이슈에 적고 합의가 안 되면 대표에게 선택지로 정리해 결정을 받습니다.
10. **번호는 손으로 올리지 않음(2026-12-26 대표 승인)**: PR에서 `sw.js`의 캐시 번호(`const V = 'jdj-v…'`)·저장 목록 `?v=`, 화면의 `?v=`, `tools/agent-backend.gs`의 `SERVER_VERSION`을 손으로 올리지 않습니다. 서로 같은 줄을 고쳐 PR끼리 충돌하고, main을 합치면 CI를 처음부터 다시 기다려야 했기 때문입니다.
    - 서버: `서버 자동 배포`가 배포할 때 `max(저장소 번호, 운영 번호+1)`로 매기고 ping으로 확인합니다(`tools/gas-deploy.js`). 저장소 번호는 기준값일 뿐입니다. 서버 머리말 `vNNN 변경 요약` 줄도 새로 만들지 않습니다(바꾼 내용은 PR 본문에).
    - 사이트: `사이트 자동 배포`(`.github/workflows/pages-deploy.yml`)가 올리기 직전에 `?v=`를 파일 내용 해시로, `sw.js` V를 내용이 바뀌었을 때만 운영+1로 바꿉니다(`tools/pages-stamp.js`, 저장소 파일은 그대로). 저장소 설정 Pages의 Source가 `GitHub Actions`일 때만 동작합니다.
    - 새 파일을 오프라인 저장 목록(SHELL)에 넣는 일만 `sw.js`를 고칩니다(번호 없이 주소만, 예: `'./assets/new.js?v=1'`).
    - 시험에 '번호 N 이상' 같은 새 조건을 넣지 않습니다. 시험은 `tools/run-tests.sh`로 5칸 동시에 돕니다(필수 검사 이름은 `test` 그대로).

자동으로 만들어지는 검색용 페이지(`apt/…`, `comm/…`, `cy/…`, `villa/z/…`, `sitemap*`)는 손으로 고치지 않습니다(매일 자동 커밋).
