/* 대표 12/15 10:30: '전세 10억으로 서울에서 가장 살기 좋은 아파트 추천해줘'를 생활환경 상담이 '서울 가장 살기'라는 단지 이름으로 읽던 것.
   여러 단지·지역 중 골라 달라는 말(추천·가장·제일·어느 동네·금액으로)은 생활환경(한 단지) 상담이 잡지 않음. 한 단지 질문은 그대로. */
'use strict';
const L = require('../assets/asst-life.js');
let ok = 0, n = 0;
const t = (q, want) => { n++; const got = L.topicOf(q); const p = got === want; ok += p ? 1 : 0; console.log((p ? 'ok  ' : 'FAIL') + ` ${q} → '${got}'` + (p ? '' : ` (기대 '${want}')`)); };
t('전세 10억으로 서울에서 가장 살기 좋은 아파트 추천해줘', '');
t('서울에서 제일 살기 좋은 동네 어디야', '');
t('송파 어느 동네가 살기 좋아', '');
t('5억으로 살기 좋은 아파트', '');
t('은마 살기 좋아요?', 'life');
t('헬리오시티 주변 환경 어때', 'life');
t('대치동 살기 어때요', 'life');
t('잠실엘스 관리비 얼마', 'cost');
t('반포자이 미세먼지 어때', 'life');
console.log(`asst-life-reco: ${ok}/${n}`);
process.exitCode = ok === n ? 0 : 1;
