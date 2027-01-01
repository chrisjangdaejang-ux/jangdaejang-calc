/* 단지 이름 검색(mine-core searchDanji) — 읍·면 이름을 앞에 붙인 검색 회귀. 실행: node tools/search-eupmyeon-0101-test.js
   1/1 화면 실사용 시험(전월세 jeonse-sweep 씨앗 2027-01-01): '표선면 표선리 루첸시아표선IBEDU' → 결과 0개
   ('표선리 루첸시아표선IBEDU'·'루첸시아'는 찾음). 동이 '○○면 ○○리'·'○○읍 ○○리' 두 낱말인데 동 낱말로 리 이름만 떼고 면·읍 이름은 남겨 비교했기 때문.
   고침: 동의 앞 낱말이 '…읍'·'…면'이면 그것도 동 낱말로 뗌. 같은 함수를 쓰는 내 집·전월세·지도·내 비서 검색이 함께 고쳐져요.
   단지 이름·동은 공개 자료 그대로(지번은 시험용 '1'). */
'use strict';
const M = require('../assets/mine-core.js');
let ok = 0, bad = 0;
const check = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) ok++; else { bad++; console.log('✗', name, '\n   받음', g, '\n   기대', w); } };
const R = (g, d, a) => [g, d, a, '84㎡대', 84.9, 20, '1', 1];
const G = M.groupDanji([R('50130', '표선면 표선리', '루첸시아표선IBEDU'), R('50130', '표선면 표선리', '파크뷰'), R('50130', '남원읍 남원리', '남원리젠시빌'),
  R('47170', '풍산읍 안교리', '풍산한양'), R('11710', '잠실동', '잠실엘스'), R('50130', '표선면 세화리', '세화빌라트')].map(M.listRow));
const hit = q => M.searchDanji(G, q).map(d => d.apt);
check("'표선면 표선리 루첸시아표선IBEDU' → 찾음(전엔 0개)", hit('표선면 표선리 루첸시아표선IBEDU'), ['루첸시아표선IBEDU']);
check("'표선면 루첸시아' → 찾음", hit('표선면 루첸시아'), ['루첸시아표선IBEDU']);
check("'표선면 표선리 루첸시아' → 찾음", hit('표선면 표선리 루첸시아'), ['루첸시아표선IBEDU']);
check("'남원읍 남원리젠시빌' → 찾음", hit('남원읍 남원리젠시빌'), ['남원리젠시빌']);
check("'풍산읍 안교리 풍산한양' → 찾음", hit('풍산읍 안교리 풍산한양'), ['풍산한양']);
/* 그대로여야 하는 것 */
check("'표선리 루첸시아표선IBEDU' → 찾음(전에도)", hit('표선리 루첸시아표선IBEDU'), ['루첸시아표선IBEDU']);
check("'루첸시아' → 찾음(전에도)", hit('루첸시아'), ['루첸시아표선IBEDU']);
check("다른 면 이름은 떼지 않음: '남원읍 루첸시아' → 없음", hit('남원읍 루첸시아'), []);
check("'잠실동 잠실엘스' → 찾음(전에도)", hit('잠실동 잠실엘스'), ['잠실엘스']);
check("같은 면 다른 리 단지는 리 이름이 달라 안 나옴: '표선면 표선리 세화빌라트' → 없음", hit('표선면 표선리 세화빌라트'), []);
console.log(`search-eupmyeon-0101: ${ok}/${ok + bad} 통과`);
if (bad) process.exit(1);
