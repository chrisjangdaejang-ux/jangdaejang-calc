집예보 PDF 만들기(단지 리포트 내려받기)용 라이브러리·글꼴 — 이 사이트 안에서만 불러와요(외부 CDN 없음). 사용: assets/danji-report-pdf.js
- pdf-lib.min.js        pdf-lib 1.17.1 (MIT, https://github.com/Hopding/pdf-lib) — npm 패키지 dist/pdf-lib.min.js 그대로. 라이선스 pdf-lib-LICENSE.md
- fontkit.umd.min.js    @pdf-lib/fontkit 1.1.1 (MIT) — npm 패키지 dist/fontkit.umd.min.js 그대로
- NanumGothic-Regular.ttf · NanumGothic-Bold.ttf  나눔고딕(SIL Open Font License 1.1, NHN) — google/fonts ofl/nanumgothic 원본 그대로(바꾸지 않음). 라이선스 NanumGothic-OFL.txt
  PDF 에는 쓴 글자만 남긴 글꼴이 들어가요(문서 안 포함 — assets/danji-report-pdf.js trimTTF). pdf-lib 자체 subset 은 나눔고딕 일부 글자가 빈칸이 되는 문제가 있어 쓰지 않아요.
sha256 (2026-12-20 받음)
0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f  pdf-lib.min.js
d8df561b9fba98e24f2e5130e40948809281bbbc55a20c412359f1a0a5eb35a6  fontkit.umd.min.js
76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31  NanumGothic-Regular.ttf
f96298f9fb18e364d2370f4c3ce948ac67a2b61af992d7234bc15c42b033c674  NanumGothic-Bold.ttf
