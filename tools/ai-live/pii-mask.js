/* 실제 AI 시험 결과를 공개 가지(ai-live-results)·Actions 산출물·실행 기록(로그)에 남기기 전에 실제 지번·호수·전화·이메일·사업자 정보를 가림
   (공통 규칙: 실지번·개인정보 커밋 금지 · 12/27 점검: 가지 runs/ 82개 파일에 '○○동 ###-##' 실지번 531곳).
   규칙은 tools/v2eval/mask.py(전국 평가 보고서용)와 같음 — 금액·날짜·건수·층·㎡·호선은 가리지 않음, 시험 대화 번호(s001-1·qa0408-1)도 그대로.
   install({ out, raw }) : out 폴더 안에 쓰는 파일과 console.log·GITHUB_STEP_SUMMARY 를 가려서 쓰고, 원문은 raw 폴더(out 밖 — 워크플로가 올리지도 복사하지도 않음)에만 둠. */
const fs = require('fs'), path = require('path');
const DATE = /\d{4}-\d{2}-\d{2}/g;
/* 도구 인자·결과에 나온 번지를 '어느 건물 이름·어느 동의 번지인지'와 함께 기억(learn) — 이름 뒤 괄호 '(2004)'는 그 이름의 번지로 나온 값일 때만 번지, 아니면 준공 연도로 봄.
   숫자만 기억하면 다른 건물·다른 대화의 연도까지 지워 평가 근거가 순서에 따라 바뀜(12/29 ChatGPT #945) */
/* 기억은 대화마다 따로(use) — 다른 대화·다른 지역의 번지가 이 대화의 준공 연도를 지우지 않게. 따로 주지 않으면 바로 앞 결과(resBrief 한 번)의 것만 */
let DEF = new Set(), SEEN = DEF;
const use = (ctx, fn) => { const was = SEEN; SEEN = ctx || DEF; try { return fn(); } finally { SEEN = was; } }, fresh = () => { DEF = new Set(); SEEN = DEF; return DEF; };
const ROAD = /([가-힣][가-힣0-9]{0,14}(?:로|길))(\s*)(\d{1,4}(?:\s*-\s*\d{1,4})?)(?![\d.,]*\d)/g;   // 도로명 + 건물번호 — 주소 칸에 나온 짝일 때만 가림('기준으로 84'를 건드리지 않게)
const nz = v => String(v == null ? '' : v).replace(/[^가-힣A-Za-z0-9]/g, ''), YEAR = n => +n >= 1950 && +n <= 2035, main = v => (String(v).match(/\d{1,4}/) || [''])[0];
const UNIT = '(?!\\s*(?:건|곳|층|억|만|천|원|%|년|개|월|일|명|세대|가구|위|배|분|평|호선|㎡|m²|m\\b|세|살|km|차|번째|순위)|가(?![가-힣]))';   // '성수동2가'의 2가는 땅 이름
const PLACE = new RegExp(`([가-힣]{1,8}(?:동|로)\\s?\\d{1,2}가|[가-힣]{1,8}\\d{0,2}(?:동|리|읍|면|가))(\\s*)(산\\s*)?\\d{1,4}(?:\\s*-\\s*\\d{1,4})?(?:\\s*번지)?(?![\\d.,]*\\d)${UNIT}`, 'g');   // '가상읍 9876 — …'·'가상동 산9876' : 땅 이름 바로 뒤 번지(뒤에 오는 말과 상관없이, 단위가 붙은 수는 빼고)
const BRK = /([가-힣A-Za-z0-9][가-힣A-Za-z0-9 '’·-]{0,30}?)\s*\((?:산\s*)?(\d{1,4})(?:\s*-\s*\d{1,4})?(?:\s*번지)?\)/g;
const numIn = (m, a) => (m.slice(a.length).match(/\d{1,4}/) || [''])[0];
function add(n, names, places) { if (!n) return; const P = places.filter(Boolean).map(nz); names.filter(Boolean).forEach(x => (P.length ? P : ['']).forEach(q => SEEN.add('n|' + q + '~' + nz(x) + '|' + n))); places.filter(Boolean).forEach(x => SEEN.add('p|' + nz(x) + '|' + n)); if (!YEAR(n)) SEEN.add('p|*|' + n); }
const LOTKEY = /^(jibun\w*|lots?|lot_?no|bunji|bonbun|main_?no|지번|번지|본번|j)$/i;
function learn(v, key, lot) {
  if (Array.isArray(v)) return v.forEach(x => learn(x, key, lot));
  if (v && typeof v === 'object') { const K = Object.keys(v), nm = [v.name, v.apt, v.n, v.bldg].filter(x => typeof x === 'string'), pl = [v.dong, v.d].filter(x => typeof x === 'string');
    K.forEach(q => { if (LOTKEY.test(q) && (typeof v[q] === 'string' || typeof v[q] === 'number')) add(main(v[q]), nm, pl); learn(v[q], q, lot); }); return; }
  if (typeof v !== 'string') return; const s = v;
  if (/%7C|\|/i.test(s)) for (const m of s.matchAll(/[?&#]d=([^&\s"'<>)]*)/gi)) { let d = m[1]; try { d = decodeURIComponent(d); } catch (e) { /* 그대로 */ } const p = d.split('|'); add(main(p[2]), [p[3]], [p[1]]); }   // 단지 링크: 지역|동|지번|이름
  if (ADDR.test(String(key)) || /^said$/.test(String(key))) for (const x of s.matchAll(ROAD)) SEEN.add('r|' + nz(x[1]) + '|' + nz(x[3]));
  for (const x of s.matchAll(PLACE)) add(numIn(x[0], x[1]), [], [x[1]]);
  if (lot) for (const x of s.matchAll(BRK)) { const w = x[1].trim().split(/\s+/); add(x[2], w.map((_, i) => w.slice(i).join(' ')), (() => { const j = w.join(' ').match(/[가-힣]{1,8}(?:동|로)\s\d{1,2}가/g) || []; return j.length ? j : w.filter(q => /(동|리|읍|면|가)$/.test(q)); })()); }
}
/* 같은 이름 건물이 다른 동에도 있으므로, 글에 땅 이름이 붙어 있으면('다른동 같은이름빌라(1998)') 그 동의 번지일 때만 번지로 봄. 글에 땅 이름이 없으면 이름만으로 */
const isLotName = (before, n) => { const b = nz(before); for (const k of SEEN) { if (k[0] !== 'n') continue; const i = k.lastIndexOf('|'), [pl, nm] = k.slice(2, i).split('~'); if (k.slice(i + 1) !== n || nm.length < 2 || !b.endsWith(nm)) continue;
  const w = String(before).trim(), rest = nz(w).slice(0, -nm.length), m = /([가-힣]{1,8}(?:동|로)\d{1,2}가|[가-힣]{1,8}\d{0,2}(?:동|리|읍|면|가))$/.exec(rest); if (!m || !pl || m[1].endsWith(pl) || pl.endsWith(m[1]) || nm.length > nz(w).length) return true; } return false; };
const isLotPlace = (place, n) => { const p = nz(place); if (SEEN.has('p|*|' + n)) return true; for (const k of SEEN) { if (k[0] !== 'p') continue; const i = k.lastIndexOf('|'), q = k.slice(2, i); if (k.slice(i + 1) === n && q !== '*' && (p.endsWith(q) || q.endsWith(p))) return true; } return false; };
function mask(t) {
  if (typeof t !== 'string' || !t) return t;
  const keep = [];
  const hold = m => { keep.push(m); return `\u0000${keep.length - 1}\u0000`; };
  t = t.replace(DATE, hold);
  t = t.replace(/[^\n|]*(사업자\s*등록|사업자번호|통신판매업|대표자\s*[:：]|대표\s*[:：])[^\n|]*/g, '○');                       // 사업자 정보 줄
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '○@○');                                                                           // 이메일
  t = t.replace(/(?<!\d)0\d{1,2}\s*-\s*\d{3,4}\s*-\s*\d{4}(?!\d)/g, '○');                                                       // 전화번호
  t = t.replace(/(?<![\d.,A-Za-z])(산\s*)?\d{1,5}\s*-\s*\d{1,5}(?:,\d{1,3}(?!\d))*(?![\d.,]*\d)(?!\s*(건|곳|층|억|만|천|원|%|년|개|명|세대|위|배|분|평|호선|㎡|m²|세|살|km|m\b))(\s*번지)?/g, '○');   // 1126-45 · 산 12-3 · 434-2,3
  t = t.replace(/([?&#])[^\s"'<>)]*(?:%7C|\|)[^\s"'<>)]*/gi, '$1○');                                                              // 단지 링크(d=지역|동|이름|지번|평형) — 풀면 지번이 나오므로 물음표 뒤를 통째로
  t = t.replace(/(?<=[가-힣A-Za-z0-9'’])(\s*)\((산\s*)?(\d{1,4})(\s*-\s*\d{1,4})?(\s*번지)?\)/g, (m, a, san, n, sub, bj, at, all) => (!san && !sub && !bj && YEAR(n) && !isLotName(all.slice(Math.max(0, at - 40), at), n) ? m : a + '(○)'));   // 이름 뒤 괄호 속 번지 '가상빌라(98)' — 연도 꼴은 그 이름의 번지로 나온 값일 때만
  t = t.replace(/\d{1,5}\s*번지/g, '○번지');
  t = t.replace(ROAD, (m, a, sp, n) => (SEEN.has('r|' + nz(a) + '|' + nz(n)) ? a + (sp || ' ') + '○' : m));
  t = t.replace(PLACE, (m, a, sp, san) => (san || isLotPlace(a, numIn(m, a)) ? a + (sp || ' ') + '○' : m));   // 도구가 그 동의 번지로 준 값이거나 '산 N'
  t = t.replace(/([가-힣]{1,6}(?:\d가|동|가|리|로|길))\s+\d{1,5}(?![\d,.]*\d)(?=\s*[·,)\]\n|›]|\s*$|\s+[가-힣])(?!\s*(건|곳|층|호|㎡|평|년|개|명|세대|%|원|만|억|분|m|위))/g, '$1 ○');   // 흥인동 156
  t = t.replace(/\d{1,4}\s*동\s*\d{1,4}\s*호|\d{3,4}\s*호(?!선)/g, '○호');                                                      // 101동 1203호
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
}
/* JSON 글: 한글이 든 문자열 값만 가림(열쇠·코드 값 '11-110' 같은 구조 값은 그대로 — 다음 실행이 이어받는 기록부가 깨지지 않게) */
/* 숫자만 든 지번·PNU·호수·연락처는 글만 봐서는 코드 값과 구별되지 않으므로 칸 이름으로 가림(12/29 ChatGPT #945 — v2 도구 인자의 '10-1'·19자리 PNU 가 그대로 남던 것).
   tool = 도구 인자·결과 안(res·args·r): 그 안에서는 칸 이름이 달라도 '12-3'·'산 12-3' 꼴 전체 값을 가림(밖의 '11-110' 같은 기록부 열쇠는 그대로). 5자리 지역 코드·금액·날짜는 그대로 */
const FIELD = /^(jibun\w*|lots?|lot_?no|bunji|bonbun|bubun|main_?no|sub_?no|pnu|ho|hosu|ho_?no|dongho|room|tel|phone|mobile|hp|contact|e_?mail|mail|biz_?no|ssn|rrn|지번|번지|본번|부번|호수|동호수|전화|전화번호|연락처|휴대폰|이메일|주민번호|사업자번호)$/i, ADDR = /^(addr\w*|address|road\w*|full_?addr|주소|도로명|도로명주소|소재지)$/i, PNU = /(?<!\d)\d{19}(?!\d)/g, LOT = /^\s*(산\s*)?\d{1,4}\s*-\s*\d{1,4}(\s*번지)?\s*$/, TOOL = /^(res|args|r)$/, CODE = /^(code|sgg|bjd\w*|lawd\w*|sid|seed|id|key|asOf)$/i, DIGEST = /^(digest|sha256)$/i, SHA256 = /^[0-9a-f]{64}$/;
function maskValue(v, key, tool) {   // tool === 'lot': 지번으로 건물을 찾는 도구의 결과 — 괄호 속 숫자는 연도처럼 보여도 번지
  const k0 = String(key == null ? '' : key), t = tool || TOOL.test(k0);
  if (typeof v === 'string') {
    if (FIELD.test(k0) && /\d|@/.test(v)) return '○';
    if (!t && DIGEST.test(k0) && SHA256.test(v)) return v;   // 1/2: 기록부 지문(칸 이름 digest·sha256, 정확히 소문자 16진수 64자)만 그대로 — 안의 19자리 숫자를 PNU 로 보고 가려 지문이 깨지던 것(run 53084413742). 도구 인자·결과 안, 다른 칸, 다른 길이는 전과 같이 가림(ChatGPT 1/2 HOLD)
    if (t && /^\s*[[{]/.test(v)) { try { return JSON.stringify(maskValue(JSON.parse(v), '', t)); } catch (e) { /* 줄인 글이라 JSON 이 아니면 글로 */ } }   // 결과를 글자로 담은 칸
    if (t && !CODE.test(k0) && LOT.test(v)) return '○';
    let s = v.replace(PNU, '○'); if (t && /[가-힣]/.test(s)) s = s.replace(PLACE, (m, a, sp) => a + (sp || ' ') + '○');   // 도구 결과 안에서는 땅 이름 뒤 수는 모두 번지로 봄(번지 목록에 없어도)
    if (t === 'lot') s = s.replace(/\((산\s*)?\d{1,4}(\s*-\s*\d{1,4})?(\s*번지)?\)/g, '(○)');
    return /[가-힣@]|%7C|\|/i.test(s) || (t && /(?<!\d)0\d{1,2}\s*-\s*\d{3,4}\s*-\s*\d{4}(?!\d)/.test(s)) ? (ADDR.test(k0) ? mask(s).replace(/(?<=[로길])\s*\d+(-\d+)?/g, ' ○') : mask(s)) : s; }
  if (typeof v === 'number') return FIELD.test(k0) || (v >= 1e18 && v < 1e19 * 10) ? '○' : v;
  if (Array.isArray(v)) return v.map(x => maskValue(x, FIELD.test(k0) || ADDR.test(k0) ? k0 : '', t));
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k.replace(PNU, '○')] = maskValue(v[k], k, t); return o; }
  return v;
}
function maskFileText(name, s) {
  if (/\.json$/i.test(name)) { try { const j = JSON.parse(s), ind = /^\{\n( +)/.exec(s); return JSON.stringify(maskValue(j), null, ind ? ind[1].length : (/\n/.test(s) ? 1 : 0)); } catch (e) { /* JSON 아니면 글로 */ } }
  return mask(s);
}
function install(o) {
  const out = path.resolve(o.out), raw = path.resolve(o.raw || path.join(out, '..', 'ai-live-raw'));
  if (raw === out || raw.startsWith(out + path.sep)) throw new Error('원문 폴더는 out 밖이어야 해요');
  if (fs.__piiMask) return { out, raw };
  const W = fs.writeFileSync, A = fs.appendFileSync, inOut = f => { const p = path.resolve(String(f)); return p === out || p.startsWith(out + path.sep); };
  const summ = () => process.env.GITHUB_STEP_SUMMARY ? path.resolve(process.env.GITHUB_STEP_SUMMARY) : '';
  const keepRaw = (f, d, fn) => { try { const p = path.join(raw, path.relative(out, path.resolve(String(f)))); fs.mkdirSync(path.dirname(p), { recursive: true }); fn(p, d); } catch (e) { /* 원문 보관 실패는 시험을 멈추지 않음 */ } };
  fs.writeFileSync = function (f, d, ...r) {
    if ((typeof f === 'string' || f instanceof URL) && inOut(f) && (typeof d === 'string' || Buffer.isBuffer(d)) && /\.(json|md|txt|csv|log)$/i.test(String(f))) {
      const s = String(d); keepRaw(f, s, W); return W.call(fs, f, maskFileText(String(f), s), ...r); }
    return W.call(fs, f, d, ...r);
  };
  fs.appendFileSync = function (f, d, ...r) {
    if ((typeof f === 'string') && (inOut(f) || (summ() && path.resolve(f) === summ())) && (typeof d === 'string' || Buffer.isBuffer(d))) {
      if (inOut(f)) keepRaw(f, String(d), A); return A.call(fs, f, mask(String(d)), ...r); }
    return A.call(fs, f, d, ...r);
  };
  const L = console.log.bind(console);
  console.log = (...a) => L(...a.map(x => typeof x === 'string' ? mask(x) : x));   // 공개 저장소 실행 기록(로그)도 누구나 읽음
  fs.__piiMask = 1;
  return { out, raw };
}
module.exports = { learn, use, fresh, mask, maskValue, maskFileText, install };
