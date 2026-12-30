/* #162 내 비서 대화 우선 회귀: node tools/asst-conversation-first-test.js
 * ChatGPT PR #48 의 의도(첫 화면은 짧게·접힌 줄에도 핵심 숫자·읽던 위치 유지·빈 인사 없음·대비)를
 * 대표 12/7 09:10 채팅 모양(얼굴·말풍선·종류 색 꼬리표 — tools/asst-chat-view-test.js)에 맞춰 시험. 화면 확인은 Playwright 캡처 별도. */
function run(assistant, guide) {
  let n = 0;
  const ok = (value, label) => { if (!value) throw Error(label); n++; };
  new Function(guide);
  for (const m of assistant.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) if (m[1].trim()) new Function(m[1]);
  ok(true, 'syntax');
  /* 말풍선 그리기(실제 코드 조각을 떼어 실행) */
  const part = assistant.slice(assistant.indexOf('  var BOTNM ='), assistant.indexOf('  /* 첫인사: 사람처럼 짧게'));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const R = new Function('window', 'esc', 'A', 'href', part + ';return {nbHtml,nbBubble,row}')({ JDJ_SITE: { SITE_NAME: '집예보' } }, esc, { brief: m => Object.assign(m, { short: m.head.slice(0, 20), num: '', tag: '' }) }, h => h);
  let h = R.nbHtml({ kind: 'policy', head: '공청회 개최', short: '공청회 개최', body: '확정 단계', why: '전국 공통 발표예요 — 관심 지역·단지와 직접 연결은 확인되지 않았어요', links: [{ t: '원문', href: 'https://example.org/official', ext: 1 }] }, 0, false);
  ok(h.includes('<details class="dm">'), 'collapsed');
  ok(!h.includes('직접 연결은 확인되지 않았어요'), 'omit repetitive non-relevance');
  ok(h.includes('https://example.org/official'), 'preserve links');
  ok(h.includes('class="av"') && h.includes('집예보 비서'), 'face and name');
  h = R.nbHtml({ kind: 'deal', ty: 'wk', head: '지난주 많이 움직인 지역', short: '지난주 많이 움직인 지역', num: '천안 서북구 +2.38%', body: '오른 곳 …' }, 0, true);
  ok(h.includes('class="nv sm"') && h.indexOf('+2.38%') < h.indexOf('<details'), 'key number visible while collapsed');
  ok(h.includes('k-deal') && !h.includes('class="nm"'), 'kind color · continued bubble without name');
  h = R.nbHtml({ kind: 'hot', head: '서울 집값, 95주 만에 하락 전환', body: '언론사 17곳' }, 0, false);
  ok(h.includes('class="ct"'), 'old saved message (no short) drawn compact');
  ok(guide.includes('push(list, noScroll)') && guide.includes('paint(noScroll === true)'), 'opt-in no scroll');
  ok(guide.includes('if (o.scroll) { if (!noScroll) o.scroll(last, painted++); return; }'), 'caller decides scroll');
  ok(assistant.includes('CHAT.push(rows, true)'), 'morning push does not auto-scroll');
  ok(!assistant.includes('A.opener([])') && !assistant.includes('helloText([])'), 'no empty hello (#132)');
  ok(assistant.includes('extra.more = fresh.slice(TOPN)') && /x\.kind \? nbBubble\(x, false\)/.test(assistant), 'collapsed items retain original detail');
  ok(/var TOPN = Math\.max\(1, fresh\.length\)/.test(assistant) && assistant.includes('A.asksOf(shown, 2)'), 'compact count');
  /* 열 때 기준점: 오늘 첫인사 — 읽던 중이면 그대로. 소식 뒤 예전에 나눈 대화가 있어도 다시 열면 오늘 첫인사(대표 12/8 10:34),
     이번에 열고 나서 질문을 보냈을 때만 마지막 대화(tools/asst-first-screen-test.js 가 경로별로 자세히) */
  const sp = assistant.slice(assistant.indexOf('  function anchorEl() {'), assistant.indexOf('  function jump(el)'));
  const mk = (kids) => { const log = { querySelector: () => kids[1], querySelectorAll: q => ({ length: q === '.gb.me' ? kids.filter(k => k.matches('.gb.me')).length : 0 }) }; kids.forEach((k, i) => { k.previousElementSibling = kids[i - 1] || null; k.nextElementSibling = kids[i + 1] || null; }); return log; };
  const el = (cls, me) => ({ classList: { contains: c => c === cls }, matches: s => !!me && s === '.gb.me', querySelector: s => s === '.hi0' ? null : null });
  const day = el('gday'), hello = el('arow'), news = el('arow'), meMsg = el('gb', 1);
  let kids = [day, hello, news];
  const anchor = me0 => new Function('document', 'TODAY', 'ME0', 'CHAT', sp + ';return anchorEl();')({ querySelector: () => mk(kids) }, '2026-12-07', me0, null);
  ok(anchor(0) === day, 'today first greeting (with date line)');
  kids = [day, hello, news, meMsg];
  ok(anchor(1) === day, 'reopen: today greeting even after earlier chat today');
  ok(anchor(0) === null, 'question sent after opening: stay with the conversation');
  ok(/if \(entryInteracted && !WANT && !READY\) return;/.test(assistant) && /if \(entryInteracted && !hid\) return;/.test(assistant), 'do not interrupt reading');
  ok(assistant.includes('goneTo = id;\n    if (!typing()) pushView(id);') && assistant.includes('if (hid || pushEntry()) { if (showTodayTalk()) return; bottom(); return; }'), 'notification opens at today start (owner 12/19)');
  function lum(hex){const v=hex.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];}
  function cr(a,b){let l=[lum(a),lum(b)].sort((a,b)=>b-a);return (l[0]+.05)/(l[1]+.05);}
  ok(cr('EEF0F4','1A1D27')>=7,'dark body contrast');
  ok(cr('AEB6C2','1A1D27')>=4.5,'dark secondary contrast');
  ok(cr('FFFFFF','6253F0')>=4.5,'dark button contrast');
  ok(cr('FFFFFF','4338CA')>=4.5,'light button contrast');
  ok([['FF9C94','4A1C1F'],['FFB561','47290F'],['6EE7A0','133A26'],['8FB8FF','162B52'],['B4231A','FDE7E7'],['9A3F00','FFEBD6'],['0B6B3A','DDF4E6'],['1E4FC2','E0ECFF']].every(p => cr(p[0], p[1]) >= 4.5), 'kind tag contrast');
  return n;
}
if(typeof module!=='undefined' && require.main===module){
 const fs=require('fs'),path=require('path');
 console.log('PASS '+run(fs.readFileSync(path.join(__dirname,'../assistant/index.html'),'utf8'),fs.readFileSync(path.join(__dirname,'../assets/guide.js'),'utf8'))+' checks');
}
