# 집예보(JIPYEBO) UI/UX v2 디자인 패키지 (`gemini/15-ui-ux`)

- **대상 브랜치:** `gemini/15-ui-ux` (※ `main` 브랜치 직접 수정·강제 push·운영 배포 금지)
- **적용 방식:** 비파괴 오버레이 CSS (기존 기능·JS 로직·AI 서버·결제·데이터 구조 100% 보존)
- **중복 방지:** 기존 협업 이슈 #15, #49, #180의 기존 파일(`aplus.css`, `layout.css`, `home2.css`, `result.css`, `guard.css`, `tabbar.js`)은 수정하지 않고, 신규 오버레이 파일만 추가합니다.

## 포함 파일 (6종)
1. `assets/jb-theme-v2.css` — 공통 디자인 토큰 및 비파괴 오버레이
2. `assets/jb-assistant-v2.css` — AI 비서(`assistant/index.html`) 전용 오버레이 (`--gch-b`, `--gch-h` 보존)
3. `assets/jb-map-v2.css` — 부동산 지도·실거래(`map/index.html`, `mine/index.html`) 전용 오버레이
4. `assets/jb-safety-v2.css` — 전세 안전·권리분석(`jeonse/safety/index.html`) 전용 오버레이 (미검증 점수·보장 문구 배제)
5. `docs/design-preview/jb-assistant-preview-v2.html` — AI 비서 PC·모바일 검수용 미리보기
6. `docs/design-preview/jb-map-safety-preview-v2.html` — 지도·안전분석 PC·모바일 검수용 미리보기

## Antigravity에서 `gemini/15-ui-ux` 브랜치 반영 명령어
```bash
git checkout gemini/15-ui-ux
git add assets/jb-theme-v2.css assets/jb-assistant-v2.css assets/jb-map-v2.css assets/jb-safety-v2.css docs/design-preview/
git commit -m "design(ui-ux): add v2 non-destructive overlay CSS and previews (#15)"
git push -u origin gemini/15-ui-ux
```
