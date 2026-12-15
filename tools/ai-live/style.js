/* 사용자 역할 AI 다양성 층(대표 12/15 '기본 실패를 내가 먼저 찾는다 — 시험이 먼저 찾아야 함').
   대화마다 날짜+번호로 시드를 만들어(같은 시드 = 같은 층) 말투·줄임말·오타·음성 인식 오류·전문가 말투·복합 조건·정정·주제 전환 후 복귀·지역(17개 시·도 전부)을 고름.
   - 문장은 사용자 역할 AI 가 매번 새로 만듦(고정 예시 문장 금지) · 오타·줄임말·음성 오류는 AI 가 아니라 이 파일이 결정적으로 입힘(applyNoise — 같은 시드 = 같은 변형)
   - 시드는 결과·대화 원문에 기록 → run.js --seed=2026-12-15#17 로 같은 층(말투·지역·조합·페르소나)을 다시 만듦(AI 가 만든 문장은 달라질 수 있음 — 문장까지 똑같이 보려면 regress 등록부 사용)
   비용 0원(문자열 처리만) — 프롬프트에 몇 줄 더 붙는 것 외 AI 호출 수 변화 없음. */
'use strict';
const path = require('path'), fs = require('fs');

/* ---------- 시드 난수 ---------- */
function hash(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function rngOf(seed) { let a = hash(seed) || 1; const f = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.pick = xs => xs[Math.floor(f() * xs.length) % xs.length]; f.chance = p => f() < p;
  f.sample = (xs, n) => { const a = xs.slice(), out = []; while (a.length && out.length < n) out.push(a.splice(Math.floor(f() * a.length), 1)[0]); return out; }; return f; }
/** 시드 문자열: 'YYYY-MM-DD#번호' */
const seedOf = (date, index) => `${date}#${index}`;
function parseSeed(s) { const m = /^(\d{4}-\d{2}-\d{2})#(\d+)$/.exec(String(s || '').trim()); return m ? { date: m[1], index: +m[2] } : null; }

/* ---------- 지역: 17개 시·도 전부 + 시·군·구 ---------- */
const SIDO = [['서울', '서울특별시'], ['부산', '부산광역시'], ['대구', '대구광역시'], ['인천', '인천광역시'], ['광주', '광주광역시'], ['대전', '대전광역시'], ['울산', '울산광역시'], ['세종', '세종특별자치시'],
  ['경기', '경기도'], ['강원', '강원특별자치도'], ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전북특별자치도'], ['전남', '전라남도'], ['경북', '경상북도'], ['경남', '경상남도'], ['제주', '제주특별자치도']];
/* 공개 이름 색인(tools/fixtures/names-index.json 의 ix.sgg — 실제 시·군·구 이름)에서 뽑음. 색인에 없으면 아래 고정 목록 */
const STATIC_SGG = { 서울: ['종로구', '용산구', '성동구', '마포구', '강남구', '송파구', '노원구', '강서구', '영등포구', '관악구'], 부산: ['해운대구', '수영구', '동래구', '부산진구', '기장군'], 대구: ['수성구', '달서구', '북구', '중구'], 인천: ['연수구', '서구', '부평구', '강화군'],
  광주: ['광산구', '북구', '서구', '남구'], 대전: ['유성구', '서구', '중구'], 울산: ['남구', '북구', '울주군'], 세종: ['세종시'], 경기: ['수원시 영통구', '성남시 분당구', '용인시 수지구', '화성시', '고양시 일산서구', '양평군', '평택시', '가평군'], 강원: ['춘천시', '강릉시', '원주시', '속초시', '양양군'],
  충북: ['청주시 흥덕구', '충주시', '제천시', '음성군'], 충남: ['천안시 서북구', '아산시', '서산시', '태안군'], 전북: ['전주시 덕진구', '군산시', '익산시', '완주군'], 전남: ['목포시', '여수시', '순천시', '나주시', '담양군'], 경북: ['포항시 남구', '구미시', '경주시', '안동시'], 경남: ['창원시 성산구', '김해시', '양산시', '거제시', '진주시'], 제주: ['제주시', '서귀포시'] };
const GWANGJU = new Set(['동구', '서구', '남구', '북구', '광산구']);
let _reg = null;
/** { 서울: [시·군·구…], … 17개 } — 색인이 있으면 그 이름(전남광주 통합 표기는 광주·전남으로 갈라 담음) */
function regions() {
  if (_reg) return _reg;
  const R = {}; SIDO.forEach(([s]) => { R[s] = []; });
  try {
    const ix = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'names-index.json'), 'utf8')).ix, short = {}; ix.sido.forEach(s => { short[s.name] = s.short; });
    Object.keys(ix.sgg || {}).forEach(code => { const o = ix.sgg[code]; let s = short[o.sido] || String(o.sido || '').slice(0, 2); if (s === '전남광주') s = GWANGJU.has(o.name) ? '광주' : '전남'; if (R[s] && o.name && !R[s].includes(o.name)) R[s].push(o.name); });
  } catch (e) { /* 색인 없음 — 고정 목록 */ }
  SIDO.forEach(([s]) => { if (!R[s].length) R[s] = STATIC_SGG[s].slice(); });
  return (_reg = R);
}
/** 대화 하나의 관심 지역: 시·도는 번호로 돌려(17개 연속이면 전부 한 번씩), 시·군·구는 시드로 */
function regionFor(index, date, rnd) {
  const sh = hash(date) % SIDO.length, [s, full] = SIDO[(index + sh) % SIDO.length], R = regions(), g = rnd.pick(R[s]);
  const s2 = SIDO[(index + sh + 1 + Math.floor(rnd() * 15)) % SIDO.length], g2 = rnd.pick(R[s2[0]]);
  return { sido: s, sidoFull: full, sgg: g, label: s === '세종' ? '세종시' : `${s} ${g}`, alt: { sido: s2[0], sgg: g2, label: `${s2[0]} ${g2}` } };
}

/* ---------- 말투 층 ---------- */
const REGISTERS = [
  ['반말 구어체', '반말로, 친구에게 묻듯 짧게(예: ~야?, ~해?, ~임?). 존댓말 쓰지 마.'],
  ['줄임말·톡 말투', '카톡처럼 줄임말을 섞어 짧게(ㅇㅇ, ㄴㄴ, ㄱㅅ, 갈아타기→갈타, 전세→전, 아파트→아파 같은 식으로 네가 만든 줄임). 문장 끝을 흐려도 됨.'],
  ['공손한 존댓말', '공손한 존댓말로, 상황 설명을 한 문장 곁들여.'],
  ['중개사 말투', '개업 공인중개사처럼 전문 용어(전용·공급면적, 호가, 급매, 임장, 전세가율, 갭, 중개보수)를 자연스럽게 쓰고 요점만.'],
  ['세무사 말투', '세무사처럼 세법 용어(취득가액, 필요경비, 장기보유특별공제, 비과세 요건, 과세표준, 신고기한)로 조건을 정확히 달아서 물어.'],
  ['시행사 말투', '시행사·개발 담당처럼 사업성 용어(용적률, 건폐율, 토지 매입가, PF, 분양가, 인허가, 용도지역)와 숫자 위주로 물어.'],
  ['음성 입력', '음성 인식으로 말하듯 쉼표·마침표 없이 이어서, 구어체로 길게 한 호흡으로.'],
  ['감정·하소연', '답답하거나 불안한 감정을 먼저 한마디 얹고 물어.']];
const MODS = [
  ['복합 조건 질문', '한 번에 조건을 3개 이상 묶어서 물어(지역·예산·종류·대출·시기 중). 일부 턴은 그렇게.'],
  ['정정·조건 변경', '대화 중간에 앞서 말한 숫자·지역·조건 하나를 정정해(예산이나 지역을 바꿈) 그 뒤 답이 정정을 따르는지 봐.'],
  ['주제 전환 후 복귀', '주제를 바꾼 뒤 몇 턴 뒤에 원래 주제로 돌아와 앞서 받은 숫자·조건을 다시 언급하며 이어 물어.'],
  ['애매한 답', '비서가 되물으면 가끔 일부러 애매하게(대충·모르겠다·비슷하게) 답해서 비서가 어떻게 이어가는지 봐.'],
  ['한 단어 답', '비서가 제안하거나 되물으면 가끔 한 단어(네·아니·응·됐어)로만 답해.']];
const OPENERS = ['질문부터 바로', '내 상황 설명부터', '숫자(금액·평수)부터', '감정 한마디부터', '지인 이야기에서 시작', '뉴스에서 본 이야기에서 시작', '한두 단어짜리 짧은 물음으로'];
const NOISE_LV = [0, 0.35, 0.7];

/** 대화 하나의 말투 층 — seed 로 완전히 정해짐 */
function styleFor(opts) {
  opts = opts || {}; const date = opts.date, index = +opts.index || 0, seed = seedOf(date, index), r = rngOf(seed);
  const reg = r.pick(REGISTERS), mods = r.sample(MODS, r.chance(0.4) ? 1 : r.chance(0.6) ? 2 : 3).map(m => m[0]);
  const typo = r.pick(NOISE_LV), voice = reg[0] === '음성 입력' ? 1 : r.pick(NOISE_LV), abbr = reg[0] === '줄임말·톡 말투' ? 1 : r.pick(NOISE_LV), space = r.pick(NOISE_LV);
  return { seed, register: reg[0], registerText: reg[1], mods, modsText: mods.map(m => MODS.find(x => x[0] === m)[1]), opener: r.pick(OPENERS), noise: { typo, voice, abbr, space }, region: regionFor(index, date, r), tag: r.pick('ABCDEFGHJKLMNPQRSTUVWXYZ'.split('')) + Math.floor(r() * 900 + 100) };
}
/** 사용자 역할 AI 에게 붙일 말투 층 설명(고정 예시 문장 금지 포함) */
function stylePrompt(st) {
  if (!st) return '';
  return `\n말투 층(이번 대화 내내 유지 — 페르소나 말투보다 우선): ${st.register} — ${st.registerText}` +
    (st.modsText.length ? `\n이번 대화에서 꼭 해볼 것: ${st.modsText.join(' / ')}` : '') +
    `\n관심 지역: ${st.region.label}(필요하면 ${st.region.alt.label}도 비교로 언급 — 페르소나 거주지와 달라도 이사·투자·부모님 집·지인 일 같은 이유로 자연스럽게)` +
    `\n첫 말: ${st.opener} 시작 · 다양성 시드 ${st.seed}/${st.tag}\n문장 규칙: 이 안내문이나 이전에 쓴 어떤 예시·문장도 그대로 쓰지 말고 매번 네 말로 새로 만들어. 같은 문장 구조·같은 말머리를 두 번 쓰지 마.`;
}

/* ---------- 결정적 변형(오타·줄임말·음성 오류·띄어쓰기) ---------- */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', isHan = c => c >= '가' && c <= '힣';
const dec = c => { const n = c.charCodeAt(0) - 0xAC00; return { a: Math.floor(n / 588), b: Math.floor(n % 588 / 28), c: n % 28 }; };
const enc = o => String.fromCharCode(0xAC00 + o.a * 588 + o.b * 28 + o.c);
const ABBR = [['갈아타기', '갈타'], ['갈아타', '갈타'], ['양도소득세', '양도세'], ['종합부동산세', '종부세'], ['재건축', '재건'], ['재개발', '재개'], ['아파트', '아파'], ['어떻게', '어케'], ['그런데', '근데'], ['감사합니다', 'ㄱㅅ'], ['고마워요', 'ㄱㅅ'], ['고맙습니다', 'ㄱㅅ'], ['알겠어요', 'ㅇㅋ'], ['알겠습니다', 'ㅇㅋ'], ['괜찮아요', '괜춘'], ['부동산', '부동'], ['사실은', '사실'], ['생각', '생각']];
const SHORT_YN = [[/^(네|넵|예|응|그래|맞아요|맞아|좋아요|좋아)[.!~ ]*$/, 'ㅇㅇ'], [/^(아니요|아니|아뇨|괜찮아요|됐어요|됐어)[.!~ ]*$/, 'ㄴㄴ']];
const STT = [['취득세', '취득 세'], ['양도세', '양도 세'], ['종부세', '종 부세'], ['공시지가', '공시 지가'], ['갭투자', '갭 투자'], ['대출', '대 출'], ['재건축', '재 건축'], ['집값', '집 갑'], ['전세금', '전세 금'], ['이주비', '2주비'], ['시세', '시 세'], ['월세', '월 세'], ['청약', '청 약'], ['중개보수', '중개 보수']];
const NUM = '영일이삼사오육칠팔구';
function sino(n) {   // 1~9999 → 한자어 읽기('이십', '삼천오백')
  n = Math.floor(+n); if (!(n > 0) || n > 9999) return String(n); const u = ['', '십', '백', '천'], d = String(n).split('').reverse(); let o = '';
  for (let i = d.length - 1; i >= 0; i--) { const v = +d[i]; if (!v) continue; o += (v === 1 && i > 0 ? '' : NUM[v]) + u[i]; } return o;
}
/** 숫자 읽기 오류: '3억 5천'→'삼억 오천' · '20평대'→'이십평대' · '6천만원'→'육천만원' */
function voiceNums(t) { return t.replace(/(\d{1,4})(\s*)(억|천만|천|만|평|%|퍼센트|층)/g, (m, n, sp, u) => sino(n) + sp + u).replace(/(\d{1,4})(?=\s*(?:억|만)\b)/g, (m, n) => sino(n)); }
function swapTypo(t, r) {   // 자모 단위: 연음(받침→다음 'ㅇ' 초성) · ㅐ↔ㅔ · 인접 글자 맞바꿈 중 하나
  const idx = []; for (let i = 0; i < t.length - 1; i++) if (isHan(t[i])) idx.push(i); if (!idx.length) return t;
  const i = r.pick(idx), a = t[i], d = dec(a), mode = Math.floor(r() * 3), arr = t.split('');
  if (mode === 0 && d.c && isHan(t[i + 1]) && dec(t[i + 1]).a === 11) { const n = dec(t[i + 1]); const map = { 1: 0, 2: 1, 4: 2, 7: 3, 8: 5, 16: 6, 17: 7, 19: 9, 20: 10, 21: 11, 22: 12, 23: 14, 24: 15, 25: 16, 26: 17, 27: 18 };   // 받침 번호 → 초성 번호(단순 받침만)
    if (map[d.c] !== undefined) { arr[i] = enc({ a: d.a, b: d.b, c: 0 }); arr[i + 1] = enc({ a: map[d.c], b: n.b, c: n.c }); return arr.join(''); } }
  if (mode === 1 && (d.b === 1 || d.b === 5)) { arr[i] = enc({ a: d.a, b: d.b === 1 ? 5 : 1, c: d.c }); return arr.join(''); }   // ㅐ(1)↔ㅔ(5)
  if (isHan(t[i + 1])) { arr[i] = t[i + 1]; arr[i + 1] = a; return arr.join(''); }
  return t;
}
function dropSpaces(t, r) { const sp = []; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && isHan(t[i - 1] || '') && isHan(t[i + 1] || '')) sp.push(i); const del = new Set(r.sample(sp, 1 + Math.floor(r() * 3))); return t.split('').filter((c, i) => !del.has(i)).join(''); }
/** 문장에 말투 층의 변형을 입힘. noise = { typo, voice, abbr, space }(0~1 확률) · r = rngOf(seed + ':' + 턴). 숫자·지역 이름은 가능하면 보존 */
function applyNoise(text, noise, r) {
  let t = String(text || ''); if (!t || !noise) return t; const log = [];
  if (noise.abbr && r.chance(noise.abbr)) { const yn = SHORT_YN.find(([re]) => re.test(t.trim())); if (yn) { t = yn[1]; log.push('abbr'); } else { let c = 0; ABBR.forEach(([a, b]) => { if (a !== b && t.includes(a) && c < 2 && r.chance(0.7)) { t = t.split(a).join(b); c++; } }); if (c) log.push('abbr'); } }
  if (noise.voice && /\d/.test(t) && r.chance(noise.voice)) { const v = voiceNums(t); if (v !== t) { t = v; log.push('voice'); } }
  if (noise.voice && r.chance(noise.voice * 0.5)) { const s = STT.filter(([a]) => t.includes(a)); if (s.length) { const [a, b] = r.pick(s); t = t.replace(a, b); log.push('stt'); } }
  if (noise.typo && r.chance(noise.typo)) { const t2 = swapTypo(t, r); if (t2 !== t) { t = t2; log.push('typo'); } }
  if (noise.space && r.chance(noise.space)) { const t2 = dropSpaces(t, r); if (t2 !== t) { t = t2; log.push('space'); } }
  applyNoise.last = log; return t;
}
module.exports = { hash, rngOf, seedOf, parseSeed, SIDO, regions, regionFor, REGISTERS, MODS, OPENERS, styleFor, stylePrompt, applyNoise, voiceNums, sino, swapTypo, dropSpaces };
