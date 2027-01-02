/* 새 홈(미리 보기) 시험 — engine #49 · 엔진 docs/collab/40-home-simplify.md
   ① 미리 보기 스위치: config HOME2_ENABLED=false · index.html 은 HOME2_ENABLED 또는 ?preview=home2(기기 저장)일 때만 assets/home2.js 를 실음 · ?preview=off 로 끔
   ② 지금 홈 그대로: 지금 홈의 섹션·스크립트가 index.html 에 그대로 있고, 새 홈 CSS 는 html.home2 일 때만 지금 홈을 가림 · 검색·사이트맵 변화 없음
   ③ 기능 하나도 없애지 않기: 지금 홈의 모든 링크(기능 주소)가 새 홈·전체 기능·하단 메뉴·주요 화면 어딘가에 있음
   ④ 글자 수 상한: 새 홈 고정 문구(모든 경우 합계, 데이터로 채우는 숫자·단지 이름 제외) 한글 400자 이하 · 문단 설명 없음
   ⑤ 문구: ~요 말투 · 경쟁 서비스 이름 없음 · 투자 권유 없음 · '회사명' 대신 서비스명
   ⑥ 동작: 질문 → 내 비서(?q=) / 내 비서가 꺼진 일반 공개면 길잡이 대화 · 내 비서는 ?q= 를 바로 보내고 주소에서 지움 · 숫자는 공개 자료에서만
   실행: node tools/home2-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('  실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); } }

const cfg = read('assets/config.js'), idx = read('index.html'), js = read('assets/home2.js'), css = read('assets/home2.css');

/* ---------- ① 스위치 ---------- */
check('config: HOME2_ENABLED=true(대표 승인 12/15 13:16 전체 공개)', /\n  HOME2_ENABLED: true,/.test(cfg) && /대표 승인 12\/15 13:16/.test(cfg));
check('config: HOME2_ENABLED 설명(미리 보기 주소·끄기)', /HOME2_ENABLED: 새 홈/.test(cfg) && /\?preview=home2/.test(cfg) && /\?preview=off/.test(cfg));
const loader = (/<script>\/\* 새 홈 미리 보기[\s\S]*?<\/script>\n/.exec(idx) || [''])[0];
check('index: 미리 보기 스크립트가 config.js 바로 뒤에 있음', !!loader && idx.indexOf(loader) > idx.indexOf('assets/config.js?v=') && idx.indexOf(loader) - idx.indexOf('assets/config.js?v=') < 60);
check('index: 켜짐 = HOME2_ENABLED === true 또는 기기 미리 보기(jdj_home2_preview)', /on=S\.HOME2_ENABLED===true/.test(loader) && /on=on\|\|localStorage\.getItem\('jdj_home2_preview'\)==='1'/.test(loader));
check('index: ?preview=home2 저장 · ?preview=off 지움', /preview=home2\(&\|\$\)\/\.test\(q\)\)localStorage\.setItem\('jdj_home2_preview','1'\)/.test(loader) && /preview=off\(&\|\$\)\/\.test\(q\)\)localStorage\.removeItem\('jdj_home2_preview'\)/.test(loader));
const loaderCode = loader.replace(/\/\*[\s\S]*?\*\//g, ''), idxCode = idx.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const afterGate = loaderCode.split('if(!on)return;')[1] || '';
check('index: 새 홈 파일은 꺼져 있으면 싣지 않음(if(!on)return 뒤에서만)', /assets\/home2\.js\?v=\d+/.test(afterGate) && /assets\/home2\.css\?v=\d+/.test(afterGate) && !/home2\.js/.test(loaderCode.split('if(!on)return;')[0]));
check('index: 미리 보기 밖 다른 곳에서 home2 를 싣지 않음', (idxCode.match(/home2\.js/g) || []).length === 1 && (idxCode.match(/home2\.css/g) || []).length === 1);
check('index: 다른 화면 어디에도 home2 링크·로딩 없음', (() => {
  const hits = [];
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(ROOT, d))) {
      const rel = d ? d + '/' + f : f;
      if (/^(\.git|node_modules|tools|docs)$/.test(rel)) continue;
      const st = fs.statSync(path.join(ROOT, rel));
      if (st.isDirectory()) { walk(rel); continue; }
      if (!/\.(html|js|xml|txt|json)$/.test(f) || st.size > 3e6 || rel === 'index.html' || /^assets\/(home2\.js|config\.js)$/.test(rel)) continue;
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');   // 설명(주석) 속 언급은 괜찮아요
      if (/home2|preview=home2/.test(src)) hits.push(rel);
    }
  })('');
  return hits.length === 0 || (console.log('   ', hits), false);
})());

/* ---------- ② 지금 홈 그대로 ---------- */
['id="q"', 'id="askBox"', 'id="guideTop"', 'id="sit"', 'id="bctaHome"', 'id="t3"', 'id="pulse"', 'class="hcalc"', 'class="svc"', 'id="homeShare"', 'class="cs"', 'class="agband"', 'id="taCard"', 'data-fc-soon', 'data-ad-slot="home_top"', 'data-ad-slot="home_end"']
  .forEach(k => check('지금 홈 섹션 그대로: ' + k, idx.indexOf(k) > 0));
check('새 홈 CSS 는 html.home2 일 때만 지금 홈을 가림', /html\.home2 main\.wrap, html\.home2 body > footer\.foot\.notice \{ display: none !important; \}/.test(css) && !/^\s*main\.wrap\s*\{/m.test(css));
check('새 홈 CSS 의 다른 규칙은 새 홈(.h2m·.h2-)에만', css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.split('{')[0].trim()).filter(sel => sel && !/^@media/.test(sel)).every(sel => sel.split(',').every(x => /html\.home2|\.h2m|\.h2-|^\s*$/.test(x))));
check('검색 노출 그대로: index 에 noindex 없음 · 사이트맵·robots 에 home2 없음', !/noindex/.test(idx) && !/home2/.test(read('sitemap.xml') + read('robots.txt')));
check('새 홈은 #home2 하나만 만들고 지금 홈(main.wrap) 앞에 넣음', /m\.id = 'home2'/.test(js) && /old\.parentNode\.insertBefore\(m, old\)/.test(js));

/* ---------- ③ 기능 하나도 없애지 않기 ---------- */
const POOL = [js, read('all/index.html'), read('assets/tabbar.js'), read('value/index.html'), read('map/index.html'), read('mine/index.html'), read('brief/index.html'), read('quiz/index.html')].join('\n');
const norm = h => h.replace(/&amp;/g, '&').replace(/^\.\//, '').replace(/#.*$/, '');
const oldLinks = [...new Set((idx.match(/href="([^"]+)"/g) || []).map(x => x.slice(6, -1))
  .filter(h => !/\$\{|^#|^\.?\/?assets\/|^\.\/manifest|fonts\.g|^\.\/$|^https:\/\/chrisjangdaejang-ux\.github\.io\/jangdaejang-calc\/$/.test(h)).map(norm).filter(Boolean))];
check('지금 홈 링크 목록을 읽음(25개 이상)', oldLinks.length >= 25, oldLinks.length);
const lost = oldLinks.filter(h => POOL.indexOf(h) < 0 && POOL.indexOf('../' + h) < 0);
check('지금 홈의 모든 기능 링크가 새 홈·전체 기능·하단 메뉴·주요 화면 어딘가에 있음', lost.length === 0, lost);
/* 지금 홈 스크립트 속 단지·요인 링크(템플릿)도 펼친 카드(더 보기)로 그대로 */
check('오늘의 집값 소식·우리 지역 지금 카드는 [더 보기] 안으로 옮김(같은 요소)', /\['t3', 'pulse'\]\.forEach\(function \(id\) \{ var el = \$\(id\); if \(el\) \$\('h2Pan'\)\.appendChild\(el\); \}\)/.test(js));
const GO = (/var GO = \[([\s\S]*?)\];/.exec(js) || [])[1] || '';
/* 첫 칸은 미래가치 공개 여부(config FUTURE_ENABLED, 2차 출시)에 따라 미래가치 ↔ 부동산 통계 — 화면에는 둘 중 하나만 */
const fvAlt = /fvOn\(\) \? (\['value\/', 'value', '미래가치'\]) : (\['stats\/', 'stats', '부동산 통계'\])/.exec(GO);
check('바로가기 첫 칸: 미래가치(2차)는 FUTURE_ENABLED 일 때만, 아니면 부동산 통계', !!fvAlt && /FUTURE_ENABLED === true/.test(js) && !/\n\s*FUTURE_ENABLED:\s*true/.test(read('assets/config.js')));
const goList = (GO.replace(/fvOn\(\) \? \[[^\]]*\] : /, '').match(/\['[^']+', '[^']+', '[^']+'\]/g) || []);
check('바로가기 = 자주 쓰는 8개 + 전체 기능', goList.length === 9 && /\['all\/', 'all', '전체 기능'\]/.test(GO), goList.length);
check('바로가기 주소가 모두 실제 화면', goList.every(g => { const u = g.split("'")[1]; return fs.existsSync(path.join(ROOT, u, 'index.html')); }));
check('바로가기 글자는 아이콘 이름만(6자 이하)', goList.every(g => g.split("'")[5].length <= 6));
check('바닥: 카카오톡 상담·전화·친구에게 알리기·중개사 제휴·소개·홈 화면에 추가·사업자 정보 접기', /카카오톡 상담/.test(js) && /tel:0234445008/.test(js) && /data-jsh="home_cta"/.test(js) && /'agent\/'/.test(js) && /'about\/'/.test(js) && /홈 화면에 추가/.test(js) && /<details id="h2Biz"><summary>사업자 정보<\/summary><\/details>/.test(js) && /d\.appendChild\(b\)/.test(js));

/* ---------- ④ 글자 수 상한 ---------- */
const code = js.replace(/\/\* HOME_GREETING_START[\s\S]*?HOME_GREETING_END \*\//, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ [^\n]*/g, '');
const lits = (code.match(/'(?:[^'\\\n]|\\.)*'/g) || []).map(x => x.slice(1, -1));
/* 문자열 조각을 이어 붙여 태그를 지우면 화면에 나오는 글만 남아요 — 한글 글자 수로 셈(숫자·단지 이름 같은 자료 값은 제외) */
const SKIP = /^(jdj_|home2_)|^(좋은 아침이에요|좋은 오후예요|오늘 하루도 수고 많으셨어요|대출 한도·이자 계산)$/;   // 인사 블록은 한 번만 집계 · 바꾸기 전 원래 단추 이름은 화면에 안 나옴
const html = lits.filter(x => (/[가-힣<>]/.test(x)) && !SKIP.test(x)).map(x => /[<>]/.test(x) ? x : '\n' + x + '\n').join('').replace(/<[^>]*>/g, '\n') + '\n일요일 저녁, 오늘도 수고 많으셨어요';
const visible = html.split('\n').map(x => x.trim()).filter(x => /[가-힣]/.test(x));
const fixedChars = (visible.join('').match(/[가-힣]/g) || []).length;
check('새 홈 고정 문구 한글 ≤ 1,170자(2027-01-02 네 상태 안내 문장 +150자 포함 · 2027-01-02 합격 디자인 v5: 전략·핵심 기능마다 한 줄 설명, 관심 등록 전·소식 없음·못 받음 안내가 들어가 690→1,010(모든 경우를 합친 값) · 12/25 질문 칸 아래 외부 AI 전달 안내 한 줄 +21자 — 대표 21:38 \'AI 비서 입력창 아래 외부 AI 전달 안내와 개인정보처리방침 링크\', #654 전수 점검 · 12/24 자료 계기판 아래 \'통계 모두 보기\' +6자 — 대표 22:18 모든 통계를 눈에 잘 띄게 · 12/23 주간 카드 쉬운 말 — 자료 한 줄(글자 수에 안 들어감) 대신 고정 문장 +28자 · 12/20 닉네임·요일 인사 추가로 +10자, 모든 경우의 문구를 합친 값 — 12/15 최근 상담 이어서 보기·주간 브리핑 추가로 400→500, 12/19 어떤 부동산인가요 10종·자료 계기판(engine #381)으로 500→620, 지금 홈 약 3,100자)', fixedChars <= 1170, fixedChars);
check('설명 문단 없음: 한 문구 40자 이하(바닥 안내 한 줄 제외)', visible.every(x => x.replace(/\s/g, '').length <= 40 || /투자 권유가 아니에요/.test(x)), visible.filter(x => x.replace(/\s/g, '').length > 40));
check('글자를 … 로 자르지 않음(합격 디자인 v5: 큰 글씨에서도 모두 보이게 — 본문은 첫 문장만 골라 짧게)', !/text-overflow: ellipsis|-webkit-line-clamp/.test(css) && /body: firstSentence\(m\.body\)/.test(js));
check('숫자는 본문보다 크게(20px 이상)', /\.h2-big b \{ font-size: 2[0-9]px/.test(css) && /\.h2-st b \{ display: block; font-size: 2[0-9]px/.test(css));
check('버튼·링크 누르는 칸 44px 이상', /\.h2-ex button \{[^}]*min-height: 44px/.test(css) && /\.h2-act a \{[^}]*min-height: 44px/.test(css) && /\.h2-ln a, \.h2-ln button \{[^}]*min-height: 44px/.test(css) && /\.h2-ft summary \{[^}]*min-height: 44px/.test(css) && /\.h2-more \{[^}]*min-height: 46px/.test(css));

/* ---------- ⑤ 문구 ---------- */
const shown = visible.join('\n');
const RIVAL = /직방|호갱노노|아실|네이버 ?부동산|리치고|밸류맵|디스코|땅야|부동산플래닛|KB ?부동산|다방|피터팬|재개발닷컴|부동산지인|호갱/;
check('다른 회사·앱 이름 없음', !RIVAL.test(js + css));
check('~요 말투(습니다·합니다 없음)', !/습니다|합니다|십시오/.test(shown));
check('투자 권유·수익 보장 없음', !/사세요|매수 추천|추천 매물|수익 보장|투자하세요|오를 거예요|오를 것|무조건/.test(shown));
check('화면 문구에 회사명 대신 서비스명', !/장대장/.test(shown) && /집예보/.test(shown));
check('핵심 문구: 무엇이든 물어보세요 · 오늘 나에게 중요한 것 · 오늘의 집값 소식 · 더 보기', /무엇이든 물어보세요/.test(js) && /오늘 나에게 중요한 것/.test(js) && /오늘의 집값 소식/.test(js) && /더 보기/.test(js));

/* ---------- ⑥ 동작 ---------- */
check('질문 → 내 비서(켜짐·기기 미리 보기면 assistant/?q=)', /if \(asstOn\(\)\) return SITE \+ 'assistant\/' \+ \(qs \? '\?' \+ qs : ''\);/.test(js));
check('새 홈 미리 보기 중이면 내 비서도 미리 보기로', /var PV = S\.HOME2_ENABLED !== true;/.test(js) && /if \(PV\) return SITE \+ 'assistant\/\?preview=assistant' \+ \(qs \? '&' \+ qs : ''\);/.test(js));
check('새 홈 일반 공개 + 내 비서 꺼짐이면 길잡이 대화로(내 비서 주소 안 만듦)', /\n    return null;\n/.test(js) && /sessionStorage\.setItem\('jdj_guide_chat_in', q\)/.test(js) && /SITE \+ 'solve\/\?chat=1'/.test(js));
const asst = read('assistant/index.html');
check('내 비서: ?q= 질문을 바로 보내고 주소에서 지움', /\(CHAT\.ask \|\| CHAT\.send\)\(q0\)/.test(asst) && /history\.replaceState\(null, '', location\.pathname \+ location\.search\.replace\(\/\(\[\?&\]\)q=\[\^&\]\*\(&\|\$\)\//.test(asst) && /\.slice\(0, 200\)/.test(asst));
check('오늘 나에게 중요한 것 = 내 비서와 같은 계산(A.proactive) · 관심 정보 없으면 시장 온도', /A\.proactive\(\{/.test(js) && /return drawTemp\(\);/.test(js) && /TP\.summary\(I, r\)/.test(js));
check('숫자는 공개 자료 파일에서만(brief·today·temp)', /DATA \+ 'brief\/market\.json'/.test(js) && /DATA \+ 'today\/index\.json'/.test(js) && /TP\.DATA \+ 'index\.json'/.test(js) && !/Math\.random/.test(js));
check('자료가 없으면 숫자를 지어내지 않음', /오늘 소식을 아직 받지 못했어요/.test(js));
check('같은 말 반복 없음: 큰 숫자로 보이는 값은 제목에서 뺌', /head = head\.replace\(nums\[0\]\.v, ''\)/.test(js));
check('다른 스크립트(오늘 카드·시장 온도)는 화면을 다 읽은 뒤 채움', /document\.addEventListener\('DOMContentLoaded', start\)/.test(js));
/* 차례: 합격 디자인 v5 2단계(대표 2027-01-02 '합격한 디자인 연결') — 질문 → 관심·맞춤 소식(최근 상담 포함) → 전략 → 핵심 기능 → 종류 → 모은 자료 → 주간 브리핑 → 오늘의 집값 소식(운영에만 있던 칸) → 바닥. 휴대폰·PC 같은 한 줄 순서(예전 PC 두 칸 대신) */
{ const at = ['class="h2-ask"', 'class="h2-int"', 'id="h2Today"', 'id="h2Cont"', 'h2-sec h2-strat"', 'h2-sec h2-go"', 'h2-sec h2-kind"', 'h2-sec h2-dash"', 'h2-sec h2-wk"', 'h2-sec h2-news"', 'class="h2-ft"'].map(k => js.indexOf(k));
  check('홈 차례(합격 디자인 v5 2단계) · 화면 순서를 CSS 로 바꾸지 않음(읽는 순서 = 보이는 순서)', at.every((v, k) => v > 0 && (!k || v > at[k - 1])) && !/[;{ ]order:/.test(css), at); }
try { new Function(js); check('home2.js 문법', true); } catch (e) { check('home2.js 문법', false, e.message); }

try { require('./home-greeting-test.js'); check('요일·시간·계정 인사 회귀', true); } catch (e) { check('요일·시간·계정 인사 회귀', false, e.message); }
console.log(`home2-test: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
/* 대표 12/15 13:16: 질문창은 하나 — '집예보 비서에게 무엇이든 물어보세요' + 보조 문구, 옛 '부동산, 무엇이든 물어보세요'·내 비서 띠·길잡이 질문창 중복 없음 */
{
  const js = require('fs').readFileSync(require('path').join(__dirname, '../assets/home2.js'), 'utf8');
  const ok = /<h1 id="h2T">부동산 무엇이든 물어보세요<\/h1>/.test(js) && /건물 이름·지번·도로명 주소나 궁금한 질문을/.test(js)   /* 2027-01-02 합격 디자인 v5 제목 */
    && (js.match(/<input /g) || []).length === 1 && /html\.home2 main\.wrap/.test(css) && /function drawCont\(\)/.test(js) && /weekly\/latest\.json/.test(js);
  console.log((ok ? '  통과: ' : '  실패: ') + '질문창 하나·문구 통일·보조 문구·옛 홈(띠·길잡이 칸) 숨김·최근 상담·주간 브리핑');
  if (!ok) process.exitCode = 1;
}
