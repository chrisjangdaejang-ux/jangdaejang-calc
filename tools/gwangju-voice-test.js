/* 대표 12/26 09:38 운영 지적 시험: node tools/gwangju-voice-test.js
   ① '광주'·'광주시'는 광주광역시·경기 광주시 두 곳 — 단정하지 않고 고르게(고성군·중구 같은 겹치는 이름도)
   ② 말로 한 금액 오인식('이옥' → 2억) 바로잡기 · 이번 말 금액과 다른 예산(앞 대화 12억)은 쓰지 않기
   ③ '이렇게 이해했어요' 조건 누르기 · 거래 표 줄 → 상세 화면 · 오피스텔 순위 첫 값 = 실제 최근 계약
   자료: tools/fixtures/gwangju-index.json(공개 index.json 의 시·도와 시·군·구 일부) */
'use strict';
const fs = require('fs'), path = require('path');
const G = require('../assets/guide-core.js'), AR = require('../assets/asst-rank.js'), H = require('../assets/assistant-hybrid.js'), TL = require('../assets/trade-list.js'), V = require('../assets/voice.js');
const IX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gwangju-index.json'), 'utf8'));
const sgg = Object.keys(IX.sgg).map(c => { const g = IX.sgg[c], sd = IX.sido.find(x => x.name === g.sido) || {}; return { code: c, name: g.name, sido: g.sido, short: sd.short || '' }; });
const ctx = { sgg, sido: IX.sido };
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
const ex = q => G.extract(q, ctx);
/* ① 지역 */
{ const e = ex('광주 오피스텔 이옥으로 살 수 있는 곳 추천해줘'); t(!e.region && e.cityChoice && e.cityChoice.gj && e.cityChoice.lab.indexOf('경기 광주시') >= 0 && !e.sido, "'광주'만 → 두 곳 고르기(시·도도 정하지 않음)", e); }
{ const e = ex('광주시 오피스텔 2억'); t(!e.region && e.cityChoice && e.cityChoice.gj, "'광주시'만 → 두 곳 고르기", e); }
{ const e = ex('광주광역시 오피스텔 2억'); t(!e.region && e.cityChoice && e.cityChoice.name === '광주광역시' && e.cityChoice.districts.length === 5, "'광주광역시' → 광주광역시 다섯 구(경기 광주시 아님)", e); }
for (const q of ['경기 광주 오피스텔', '경기도 광주시 아파트', '곤지암 오피스텔', '오포읍 아파트']) { const e = ex(q); t(e.region && e.region.name === '광주시' && /경기/.test(e.region.sido), `'${q}' → 경기 광주시`, e); }
for (const q of ['광주 서구 아파트', '광주광역시 북구 다가구 월세', '광산구 아파트']) { const e = ex(q); t(e.region && /광주/.test(e.region.sido) && e.region.name !== '광주시', `'${q}' → 광주광역시 구`, e); }
{ const e = ex('고성 아파트'); t(!e.region && e.cityChoice && e.cityChoice.districts.length === 2, "'고성' → 강원·경남 고르기", e); }
{ const e = ex('강원 고성 아파트'); t(e.region && /강원/.test(e.region.sido), "'강원 고성' → 강원 고성군", e); }
{ const e = ex('중구 아파트'); t(!e.region && e.cityChoice, "'중구' → 고르기(기존)", e); }
{ const e = ex('강남구 아파트 시세'); t(e.region && e.region.name === '강남구', '다른 지역은 그대로', e); }
/* 도구 쪽 지역 읽기(asst-rank regionOf — 예산 찾기·순위) */
{ const r = AR.regionOf('광주광역시', IX); t(r && r.kind === 'sgg' && r.codes.length === 5 && r.name === '광주광역시', "도구 '광주광역시' → 다섯 구(전남 전체 아님)", r); }
{ const r = AR.regionOf('광주시', IX); t(r && r.kind === 'amb' && r.cands.length === 2, "도구 '광주시'만 → 두 곳 중 묻기", r); }
{ const r = AR.regionOf('경기 광주시', IX); t(r && r.kind === 'sgg' && r.codes[0] === Object.keys(IX.sgg).find(c => IX.sgg[c].name === '광주시'), "도구 '경기 광주시' → 경기 광주시", r); }
/* AI 비서: '광주'만 말한 부동산 질문 → AI 부르기 전에 두 곳 고르기(누르면 같은 질문을 그 이름으로 — ^q:) */
{ const E = { G, sggList: sgg, sidoList: IX.sido };
  const a = H._gwangjuAsk('광주 오피스텔 2억으로 살 수 있는 곳 추천해줘', { turns: [] }, E);
  t(a && a.hy.kind === 'ask' && a.hy.quick.length === 2 && a.hy.quick[0][0] === '^q:광주광역시 오피스텔 2억으로 살 수 있는 곳 추천해줘' && a.hy.quick[1][0] === '^q:경기 광주시 오피스텔 2억으로 살 수 있는 곳 추천해줘', '두 곳 고르기 단추', a);
  t(!H._gwangjuAsk('광주 오피스텔 2억', { turns: [{ r: 'u', t: '광주광역시 살아요' }] }, E), '앞 말에 광주광역시가 있으면 묻지 않음');
  t(!H._gwangjuAsk('광주광역시 오피스텔 2억', { turns: [] }, E), "'광주광역시'는 묻지 않음");
  t(!H._gwangjuAsk('경기 광주 오피스텔', { turns: [] }, E), "'경기 광주'는 묻지 않음");
  t(!H._gwangjuAsk('광주 가는 길 알려줘', { turns: [] }, E), '부동산 질문이 아니면 묻지 않음'); }
/* ② 금액 */
const fx = q => G.spokenFix(q).text;
t(fx('광주 오피스텔 이옥으로 살 수 있는 곳 추천해줘') === '광주 오피스텔 2억으로 살 수 있는 곳 추천해줘', "'이옥으로' → '2억으로'", fx('광주 오피스텔 이옥으로 살 수 있는 곳 추천해줘'));
t(fx('십이억 아파트') === '12억 아파트' && fx('삼억 오천에 전세') === '3억 5천에 전세' && fx('오천만 원 있어') === '5천만 원 있어' && fx('사억짜리') === '4억짜리' && fx('오옥 정도') === '5억 정도', '한글 금액 → 숫자');
t(fx('사옥으로 이전') === '사옥으로 이전' && fx('기억이 안나') === '기억이 안나' && fx('이천 아파트 시세') === '이천 아파트 시세' && fx('이옥 선생님 집') === '이옥 선생님 집', '금액이 아닌 말은 그대로(사옥·기억·이천시·사람 이름)');
t(G.extract('광주광역시 오피스텔 이옥으로 살 곳', ctx).moneys.some(m => m.v === 20000), "길잡이 금액 읽기도 '이옥' → 2억");
t(V.fixSpoken('이옥으로 살 수 있는 곳').fixes[0].to === '2억', '음성 입력 바로잡기(입력칸에 고친 글)');
{ const T0 = ['광주광역시 오피스텔 2억으로 살 수 있는 곳 추천해줘', '30억에 팔고 12억 집 사려고'];
  const g1 = H.groundArgs('budget_search', { max: 120000, kind: 'offi', deal: 'sale', region: '광주광역시' }, T0, [], { G });
  t(g1.miss.indexOf('max') >= 0, '이번 말이 2억인데 앞 대화 12억으로 찾지 않음', g1);
  const g2 = H.groundArgs('budget_search', { max: 20000, kind: 'offi', deal: 'sale', region: '광주광역시' }, T0, [], { G });
  t(!g2.miss.length, '이번 말 금액(2억)은 통과', g2);
  const g3 = H.groundArgs('budget_search', { max: 120000, kind: 'apt', deal: 'sale', region: '강남구' }, ['강남 아파트 추천해줘', '12억 있어'], [], { G });
  t(!g3.miss.length, '이번 말에 금액이 없으면 앞 대화 금액 그대로', g3); }
/* ③ 조건 누르기 · 거래 줄 → 상세 */
{ const h = H.html({ kind: 'next', head: 'x', links: [{ t: '지도', href: 'map/' }], cond: { t: '조건 직접 입력해서 찾기', href: 'map/', sum: ['매매 12억 원 이하', '광주시'] } }, { esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), href: x => x });
  t(/data-fix="매매 12억 원 이하"/.test(h) && /data-fix="광주시"/.test(h), "'이렇게 이해했어요' 조건마다 누르기 단추", h.slice(0, 300)); }
{ const q = { g: '11680', gu: '강남구', dong: '대치동' };
  t(TL.rowLink('apt', { dong: '대치동', jibun: '316', name: '은마' }, q).href === 'mine/?d=' + encodeURIComponent('11680|대치동|316|은마'), '아파트 줄 → 단지 상세');
  t(TL.rowLink('offi', { dong: '역삼동', jibun: '823', name: 'A' }, q).href === 'mine/?t=o&og=11680&ob=' + encodeURIComponent('역삼동|823'), '오피스텔 줄 → 건물 상세');
  t(/^mine\/\?t=v&vg=11680&vb=/.test(TL.rowLink('villa', { dong: '개포동', jibun: '1187-8', name: '청아람' }, q).href), '빌라 줄 → 건물 상세');
  const c = TL.rowLink('comm', { dong: '수서동', jibun: '724' }, q); t(c.href === 'parcel/' && c.paddr === '강남구 수서동 724', '구분상가 줄 → 개별 부동산(주소는 탭 안에만)', c);
  t(/^trades\/\?k=house&g=11680/.test(TL.rowLink('house', { dong: '개포동', jibun: '1**' }, q).href), '가려진 지번(단독) → 그 동 거래 목록');
  const R = TL.rowsOf ? null : null;
  const tb = TL.table('apt', [{ date: '20261208', dong: '대치동', name: '은마', jibun: '316', area: 76.8, amt: 281000, floor: 1 }], { g: '11680', gu: '강남구', dong: '대치동' });
  t(Array.isArray(tb.hrefs) && /^mine\/\?d=/.test(tb.hrefs[0]), '최근 계약 표에 줄 주소', tb.hrefs);
  const AV = require('../assets/answer-render.js'), e = s => String(s);
  t(/class="hy-tgo" href="mine\/\?d=/.test(AV.tblH(tb, e, x => x)), '표 첫 칸이 상세 화면 링크');
  const tc = { cap: 'c', head: ['계약일', 'x'], rows: [['2026.12.01', 'a']], hrefs: ['parcel/'], paddrs: ['강남구 수서동 724'] };
  t(/data-paddr="강남구 수서동 724"/.test(AV.tblH(tc, e, x => x)), '구분상가 줄 링크에 탭 안 주소'); }
/* 12/26 시험 보완: 고성(강원·경남) 묻기 · 고르기에 짧게 답하면 원래 질문 + 그 이름 */
{ const E = { G, sggList: sgg, sidoList: IX.sido };
  const g1 = H._gwangjuAsk('고성 아파트 시세 알려줘', { turns: [] }, E);
  t(g1 && g1.hy.quick.length === 2 && g1.hy.quick.every(q => /고성군 아파트 시세 알려줘$/.test(q[0])), "'고성' → 강원·경남 고르기", g1);
  const ask = H._gwangjuAsk('광주 오피스텔 2억으로 살 수 있는 곳 추천해줘', { turns: [] }, E).hy.t;
  const turns = [{ r: 'u', t: '30억에 집 팔 거야' }, { r: 'b', t: '양도세는…' }, { r: 'u', t: '광주 오피스텔 2억으로 살 수 있는 곳 추천해줘' }, { r: 'b', t: ask }];
  t(H._ambReply('광주광역시', { turns }) === '광주광역시 오피스텔 2억으로 살 수 있는 곳 추천해줘', "'광주광역시'만 답 → 원래 질문(2억)으로", H._ambReply('광주광역시', { turns }));
  t(H._ambReply('경기', { turns }) === '경기 광주 오피스텔 2억으로 살 수 있는 곳 추천해줘', "'경기'만 답 → '경기 광주 …'", H._ambReply('경기', { turns }));
  t(H._ambReply('광주광역시 북구', { turns }) === '광주광역시 북구 오피스텔 2억으로 살 수 있는 곳 추천해줘', '구까지 답해도');
  t(H._ambReply('광주광역시', { turns: turns.slice(0, 2) }) === '', '고르기 말풍선 뒤가 아니면 그대로');
  { const tn = [{ r: 'u', t: '남구 아파트 시세' }, { r: 'b', t: '‘남구’는 부산 남구 · 대구 남구 여러 곳이 있어요. 어느 곳에서 찾을까요?' }];
    t(H._ambReply('이억 오천이면 살 만해?', { turns: tn }) === '', "고르기 뒤 금액·판단 질문('이억 오천이면 살 만해?')은 지역 답이 아님 — 원래 질문 앞에 붙여 다시 묻지 않음");
    t(H._ambReply('대구요', { turns: tn }) === '대구 남구 아파트 시세', "'대구요' → '대구 남구 …'", H._ambReply('대구요', { turns: tn })); }
  const T1 = ['광주광역시 오피스텔 2억으로 살 수 있는 곳 추천해줘', '30억에 집 팔 거야'];
  t(H.groundArgs('nonres_rank', { kind: 'offi', region: '광주광역시', price_min: 250000, price_max: 300000 }, T1, [], { G }).miss.length > 0, '순위 도구도 앞 대화 30억 가격대로 찾지 않음');
  t(!H.groundArgs('nonres_rank', { kind: 'offi', region: '광주광역시', price_max: 20000 }, T1, [], { G }).miss.length, '이번 말 2억은 통과'); }
{ const r = ex('포항 남구 아파트 시세'); t(r.region && r.region.code === '47111', "'포항 남구' → 포항시 남구(여러 남구 고르기 아님)", r); }
{ const r = ex('포항 북구 아파트'); t(r.region && r.region.code === '47113', "'포항 북구' → 포항시 북구", r); }
{ const r = ex('남구 아파트 시세'); t(!r.region && r.cityChoice, "'남구'만 → 고르기 그대로", r); }
/* 오타 '세전' → '전세'(engine #367 MX035) · 돈 말이 있으면 '세전(세금 떼기 전)' 그대로 */
t(fx('2억 원으로 제주 제주시 아파트 세전 알아보고 있어요. 어디 보면 좋을까여?') === '2억 원으로 제주 제주시 아파트 전세 알아보고 있어요. 어디 보면 좋을까여?', "MX035 '아파트 세전 알아보고' → 전세", fx('2억 원으로 제주 제주시 아파트 세전 알아보고 있어요.'));
t(fx('빌라 세전 2억 가능한 곳') === '빌라 전세 2억 가능한 곳' && fx('아파트 세전으로 구하려고요') === '아파트 전세로 구하려고요', "'빌라 세전 2억'·'아파트 세전으로' → 전세");
t(fx('오피스텔 세전 수익률 5%면 괜찮아?') === '오피스텔 세전 수익률 5%면 괜찮아?' && fx('세전 연봉 6천인데 아파트 얼마까지') === '세전 연봉 6천인데 아파트 얼마까지' && fx('아파트 세전 3억 차익') === '아파트 세전 3억 차익', "수익률·연봉·차익의 '세전'은 그대로");
/* ChatGPT #906 반례: 세금 차감 문맥의 '세전'은 그대로 · 멀리 떨어진 '연봉'은 막지 않음 · '세 전' 띄어 쓴 오타도 */
t(['아파트 세전 2억 남고 세금 3천만 원 빼면 얼마야?', '오피스텔 세전으로 500만 원 남고 세금 떼면 얼마야?', '집 세전 2억이고 세금 떼고 받는 금액 알려줘'].every(q => fx(q) === q), "세금·떼·남고·받는 금액 문맥의 '세전'은 그대로");
t(fx('연봉 6천인데 제주 아파트 세전으로 구할 곳 찾아줘') === '연봉 6천인데 제주 아파트 전세로 구할 곳 찾아줘' && fx('제주시 아파트 세 전 2억 구해줘') === '제주시 아파트 전세 2억 구해줘', "멀리 있는 '연봉'·띄어 쓴 '세 전'은 전세로");
/* ChatGPT #906 두 번째 반례: 번 돈·이득·순이익·세율 문맥은 그대로 · 다른 문장의 '세금'은 상관없음 */
t(['아파트 세전 2억 원 벌었는데 실질적으로 얼마 받게 돼?', '빌라 세전 3억 원 벌었어. 실제 순이익 계산해줘', '오피스텔 세전 500만 원 벌었는데 세율 15% 적용하면?', '아파트 세전 2억 원 매각 이득을 계산해줘', '빌라 세전 3000만 원의 예상 순이익은?'].every(q => fx(q) === q), "번 돈·이득·순이익·세율 문맥의 '세전'은 그대로");
t(fx('제주 아파트 세전 2억 찾아줘. 세금은 별도로 알아볼게') === '제주 아파트 전세 2억 찾아줘. 세금은 별도로 알아볼게', "다른 문장의 '세금'은 첫 문장 찾기의 오타 보정을 막지 않음");
/* ChatGPT #906 세 번째 반례: 소수점 금액 뒤 세후·세율·순이익, '전세 말고' 부정은 그대로 · 추천·어디·보여도 찾기 말 */
t(['아파트 세전 2.5억 구해줘, 세후 금액도 계산해줘', '오피스텔 세전 1.5억 구해줘, 세율 15% 적용한 세후 금액도 알려줘', '빌라 세전 3.5억 찾아서 순이익 계산해줘', '아파트 세전 2억 구해줘. 전세 말고 세후 금액 계산해줘'].every(q => fx(q) === q), "소수점 뒤 세후·순이익·'전세 말고'는 그대로");
t(fx('제주 아파트 세전 2억 추천해줘') === '제주 아파트 전세 2억 추천해줘' && fx('제주 아파트 세전 2억 어디가 좋을까?') === '제주 아파트 전세 2억 어디가 좋을까?' && fx('제주 아파트 세전 2억 이하로 보여줘') === '제주 아파트 전세 2억 이하로 보여줘', "추천·어디·보여줘도 전세 찾기로");
console.log(`gwangju-voice: ${ok} ok, ${bad} fail`);
if (bad) process.exit(1);
