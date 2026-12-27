/* 가입 동의 화면(대표 12/15 08:33 → 12/26 09:20 개편: "간단하게 몇 개로, 자세한 내용은 펼치면 보이게, 처음에 모두 동의를 한 번에")
   - 첫 카카오 로그인 때 한 번, 옛 판(v1) 동의만 있는 회원은 다음 방문 때 한 번(아래에서 올라오는 창).
   - [전체 동의] 한 번으로 모두 체크 · 항목마다 따로 체크/해제 · 각 항목 [›]를 누르면 자세한 내용이 펼쳐짐(내용은 줄이지 않고 보여 주는 방식만 간단히).
   - 필수 3: 만 14세 이상이에요 · 서비스 이용약관 · 개인정보 수집 및 이용 — 셋 다 체크해야 [동의하고 시작하기]가 눌림.
   - 선택 3: 비서가 내 상황 기억하기(asst) · 대화 기록 저장하기(chat) · 혜택 및 이벤트 알림 받기(mk, 광고성 — 정보통신망법 제50조).
     선택은 처음에 체크하지 않음(이미 동의한 적이 있으면 그대로 체크해 보여 줌). 선택을 안 해도 집예보 이용은 그대로.
   - 서비스 알림(비서톡·관심 부동산 소식·계약 만기 알림)은 광고가 아니라서 이 화면에서 묻지 않음 — 각 화면에서 켠 대로.
   - 이 화면에서 묻지 않는 것: 말로 묻기(처음 쓸 때 한 번), 중개사에게 연락처 보내기(보내는 그 순간 따로), 휴대폰 알림 허용(브라우저가 따로).
   - 저장·확인은 assets/acct-sync.js(JDJ_ASYNC.needsConsent·saveConsent). 이 파일은 화면만.
   window.JDJ_ACONSENT = { VER, ITEMS, html, choice, screen, sheetIfNeeded } */
(function (root) {
  'use strict';
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const S = JB.SITE, PRIV = S + 'privacy/', TERMS = S + 'terms/';
  const lk = (href, t) => `<a href="${href}" target="_blank" rel="noopener">${t}</a>`;
  /** 항목(순서 = 화면 순서). d = 펼치면 보이는 자세한 내용 — 처리방침·약관과 같은 내용을 쉬운 말로 */
  const ITEMS = [
    { k: 'age', req: true, t: '만 14세 이상이에요', d: `<p style="margin:0">집예보 회원 가입은 만 14세 이상만 할 수 있어요. 만 14세 미만 아동의 개인정보는 받지 않아요(개인정보 보호법 제22조의2). 만 14세 미만이면 가입하지 않아도 로그인 없이 쓰는 기능은 그대로 쓸 수 있어요.</p><p>${lk(TERMS, '이용약관 제2조 보기')}</p>` },
    { k: 'tos', req: true, t: '서비스 이용약관', d: `<ul>
<li>집예보는 국토교통부 실거래가 같은 공공 자료로 계산한 <b>참고 정보</b>를 드려요. 집을 사고팔라는 권유나 가격 보장이 아니에요.</li>
<li>로그인하지 않아도 대부분의 기능을 쓸 수 있고, 로그인하면 여러 기기 저장·알림 같은 회원 기능을 더 쓸 수 있어요. 탈퇴는 내 계정 화면에서 언제든 할 수 있어요.</li>
<li>유료 상품은 고른 기간만큼 한 번에 결제해요. <b>자동 결제·자동 연장은 없어요.</b> 환불은 환불 정책을 따라요.</li>
<li>예측 맞히기는 누구나 무료로 참여하고, 포인트는 현금으로 바꾸거나 다른 사람에게 넘길 수 없어요.</li>
</ul><p>${lk(TERMS, '이용약관 전문 보기')} · ${lk(S + 'refund/', '환불 정책 보기')}</p>` },
    { k: 'pp', req: true, t: '개인정보 수집 및 이용', d: `<table><tbody>
<tr><th>받는 정보</th><td>카카오 회원번호, 닉네임, 가입일·최근 로그인 일시. 회원 기능을 쓸 때 직접 저장한 내 집·관심 단지·리포트 조건·알림 설정, 예측 맞히기 답·별명. <b>카카오 계정의 이메일·전화번호는 받지 않아요.</b> 알림 메일을 직접 신청할 때만 그 메일 주소를 따로 받아요.</td></tr>
<tr><th>쓰는 곳</th><td>로그인 확인, 휴대폰·PC에서 같은 목록 보여 주기, 신청한 알림 보내기, 예측 맞히기 순위·보상</td></tr>
<tr><th>보관 기간</th><td>탈퇴할 때까지 — 탈퇴하면 바로 지워요(법으로 보관해야 하는 결제 기록은 정해진 기간만).</td></tr>
</tbody></table>
<p>동의하지 않을 수 있어요. 이 경우 회원 가입만 안 되고, 로그인 없이 쓰는 기능은 그대로 쓸 수 있어요. 만 14세 미만은 가입할 수 없어요.</p>
<p>${lk(PRIV + '#member', '개인정보처리방침 보기')}</p>` },
    { k: 'asst', req: false, t: '비서가 내 상황 기억하기', d: `<ul>
<li>내 비서가 챙겨 둔 <b>찾아본 단지·지역, 관심 목록, 내 일정, 맞춤 소식 설정</b>과 대화에서 직접 말씀하신 <b>내 상황 요약</b>(항목마다 80자 이내, 최대 40개)을 내 계정에 저장해요.</li>
<li>그래서 휴대폰을 바꾸거나 PC에서 열어도 비서가 내 상황을 이어서 알아요.</li>
<li>전화번호·이메일·주민등록번호·계좌번호·동·호수는 저장하기 전에 지워요. 기억한 내용은 내 비서 설정에서 직접 보고 고치고 지울 수 있어요.</li>
<li>끄거나 탈퇴하면 서버에 저장된 사본을 바로 지워요. 동의하지 않으면 이 기기 안에만 남아요.</li>
</ul><p>${lk(PRIV + '#asst', '개인정보처리방침 보기')}</p>` },
    { k: 'chat', req: false, t: '대화 기록 저장하기', d: `<ul>
<li>내 비서와 나눈 <b>대화(질문과 답, 계산 카드, 시각)</b>를 내 계정에 저장해 다른 기기에서도 지난 대화를 그대로 보고 이어서 물어볼 수 있어요.</li>
<li>주민등록번호·카드번호·계좌번호·전화번호·이메일처럼 보이는 글은 저장하기 전에 가려요.</li>
<li>최근 1,000개까지 2년 동안 보관하고, 1년 넘게 쓰지 않으면 모두 지워요. 보관은 Cloudflare(미국) 서버가 맡아요.</li>
<li>끄거나 탈퇴하면 서버에 저장된 대화를 바로 지워요. 동의하지 않으면 대화는 이 기기 안에만 남아요.</li>
</ul><p>${lk(PRIV + '#chatlog', '개인정보처리방침 보기')}</p>` },
    { k: 'mk', req: false, t: '혜택 및 이벤트 알림 받기', d: `<ul>
<li>집예보 혜택·이벤트(분양·청약 일정 안내 등 <b>광고성 정보</b>)를 휴대폰 알림·카카오톡으로 보내 드려요.</li>
<li>광고에는 맨 앞에 (광고)를 붙이고, 밤 9시부터 아침 8시까지는 보내지 않아요. 2년마다 동의 여부를 다시 여쭤봐요.</li>
<li><b>비서톡, 관심 부동산 소식, 계약 만기 알림</b>처럼 내가 신청한 <b>서비스 알림</b>은 광고가 아니라서 이 항목과 상관없이 각 화면에서 켠 대로 받아요.</li>
<li>내 계정 화면의 [동의 관리]에서 언제든 끌 수 있어요.</li>
</ul><p>${lk(PRIV + '#ad-consent', '개인정보처리방침 보기')}</p>` }
  ];
  const OPT = ITEMS.filter(x => !x.req).map(x => x.k);
  /** 화면 글(쉬운 말) — o.pre = 이미 동의한 선택 항목 {asst, chat, mk}(옛 판 회원), o.mode = 'screen'|'sheet' */
  function html(o) {
    o = o || {}; const pre = o.pre || {}, sheet = o.mode === 'sheet';
    const it = x => `<li class="jdj-cs-it">
<div class="jdj-cs-row"><label class="jdj-cs-lb"><input type="checkbox" data-ck="${x.k}"${!x.req && pre[x.k] ? ' checked' : ''}><span class="jdj-cs-box" aria-hidden="true"></span><span class="jdj-cs-tx"><em class="${x.req ? 'req' : 'opt'}">[${x.req ? '필수' : '선택'}]</em> ${x.t}</span></label><button type="button" class="jdj-cs-more" data-more="${x.k}" aria-expanded="false" aria-controls="jdjCsD_${x.k}" aria-label="${x.t} 자세히 보기"><span aria-hidden="true">›</span></button></div>
<div class="jdj-cs-det" id="jdjCsD_${x.k}" hidden>${x.d}</div></li>`;
    return `<div class="jdj-cs" role="group" aria-labelledby="jdjCsT">
<h2 id="jdjCsT">${o.nick ? o.nick + ' 님, ' : ''}집예보에 오신 것을 환영해요!</h2>
<p class="jdj-cs-sub">${o.renew ? '약관 동의 화면이 새로 바뀌었어요. 한 번만 다시 확인해 주세요.' : '집예보 이용에 필요한 약관에 동의해 주세요.'}</p>
<label class="jdj-cs-all"><input type="checkbox" data-ck="all"><span class="jdj-cs-box" aria-hidden="true"></span><span class="jdj-cs-tx"><b>전체 동의</b><small>필수 및 선택 항목에 모두 동의합니다.</small></span></label>
<ul class="jdj-cs-list">${ITEMS.map(it).join('')}</ul>
<p class="jdj-cs-note">선택 항목에 동의하지 않아도 집예보를 이용할 수 있어요.</p>
<button type="button" class="jdj-cs-go" data-cs="go" disabled>동의하고 시작하기</button>
<p class="jdj-cs-hint" data-hint aria-live="polite">필수 항목 3개에 동의하면 시작할 수 있어요.</p>
${sheet ? '<button type="button" class="jdj-cs-later" data-cs="later">나중에 할게요</button>' : '<button type="button" class="jdj-cs-later" data-cs="cancel">가입하지 않을게요</button>'}
</div>`;
  }
  const B = 'var(--brand,#087F60)';
  const CSS = `.jdj-cs{font-size:15px;color:var(--text,#192D32)}.jdj-cs h2{font-size:21px;font-weight:900;margin:2px 0 6px;line-height:1.4;word-break:keep-all}.jdj-cs-sub{margin:0 0 16px;font-size:15px;color:var(--sub2,#4A5E63);line-height:1.55;word-break:keep-all}
.jdj-cs input[type=checkbox]{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.jdj-cs-box{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid #C5D0CC;background:#fff;display:inline-flex;align-items:center;justify-content:center;transition:background .15s,border-color .15s}
.jdj-cs-box::after{content:"";width:6px;height:11px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:translateY(-1px) rotate(45deg);opacity:0}
.jdj-cs input:checked+.jdj-cs-box{background:${B};border-color:${B}}.jdj-cs input:checked+.jdj-cs-box::after{opacity:1}
.jdj-cs input:focus-visible+.jdj-cs-box{outline:3px solid #9ADBC6;outline-offset:2px}
.jdj-cs-all{display:flex;align-items:center;gap:12px;padding:14px 16px;border:1.5px solid var(--brand-line,#B8DDD0);background:var(--brand-soft,#E5F5EF);border-radius:14px;cursor:pointer;position:relative}
.jdj-cs-all .jdj-cs-box{width:26px;height:26px}.jdj-cs-all b{display:block;font-size:17px;font-weight:900}.jdj-cs-all small{display:block;font-size:13.5px;color:var(--sub2,#4A5E63);margin-top:2px}
.jdj-cs-list{list-style:none;margin:10px 0 0;padding:0 4px}.jdj-cs-it{border-bottom:1px solid var(--line2,#EDF2F0)}.jdj-cs-it:last-child{border-bottom:0}
.jdj-cs-row{display:flex;align-items:center;gap:6px}.jdj-cs-lb{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:50px;cursor:pointer;position:relative;padding-left:12px}
.jdj-cs-tx{line-height:1.45;word-break:keep-all}.jdj-cs-tx em{font-style:normal;font-weight:800;margin-right:2px}.jdj-cs-tx em.req{color:${B}}.jdj-cs-tx em.opt{color:var(--sub3,#53686D)}
.jdj-cs-more{flex:none;width:44px;height:44px;border:0;background:transparent;border-radius:10px;cursor:pointer;color:var(--sub3,#53686D);font:inherit;font-size:24px;line-height:1;display:flex;align-items:center;justify-content:center}
.jdj-cs-more span{display:inline-block;transition:transform .15s}.jdj-cs-more[aria-expanded=true] span{transform:rotate(90deg)}.jdj-cs-more:hover{background:var(--gray,#F1F5F3)}
.jdj-cs-det{margin:0 0 12px 12px;padding:12px 14px;background:var(--gray2,#F7F9F8);border-radius:12px;font-size:14px;line-height:1.6;color:var(--sub,#32464B);word-break:keep-all}
.jdj-cs-det ul{margin:0;padding-left:18px}.jdj-cs-det li{margin:0 0 4px}.jdj-cs-det p{margin:8px 0 0}.jdj-cs-det a{color:${B};font-weight:700}
.jdj-cs-det table{border-collapse:collapse;width:100%}.jdj-cs-det th{text-align:left;vertical-align:top;white-space:nowrap;padding:4px 10px 4px 0;font-weight:800;color:var(--text,#192D32)}.jdj-cs-det td{padding:4px 0}
.jdj-cs-note{font-size:13.5px;color:var(--sub2,#4A5E63);line-height:1.55;margin:14px 0 12px;word-break:keep-all}
.jdj-cs button.jdj-cs-go{display:block;width:100%;min-height:54px;border:0;border-radius:14px;background:${B};color:#fff;font:inherit;font-size:17px;font-weight:800;cursor:pointer}
.jdj-cs button.jdj-cs-go:disabled{background:#C9D3D0;color:#fff;cursor:not-allowed}
.jdj-cs-hint{margin:8px 0 0;font-size:13px;color:var(--sub3,#53686D);text-align:center;min-height:18px}
.jdj-cs button.jdj-cs-later{display:block;margin:6px auto 0;min-height:44px;padding:0 14px;border:0;background:transparent;color:var(--sub2,#4A5E63);font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.jdj-cs-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#fff;border-radius:20px 20px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.18);padding:20px 18px calc(16px + env(safe-area-inset-bottom));max-height:88vh;overflow:auto;max-width:560px;margin:0 auto}`;
  function style() { if (typeof document === 'undefined' || document.getElementById('jdjCsCss')) return; const s = document.createElement('style'); s.id = 'jdjCsCss'; s.textContent = CSS; document.head.appendChild(s); }
  /** 체크 상태 → 저장할 값 {tos, pp, asst, chat, mk}. which: 'go'(체크한 대로) · 'all'(모두) · 그 밖(선택 모두 끔, 필수 없음 = 저장 안 함) */
  const choice = (which, box) => {
    box = box || {};
    if (which === 'all') return { age: true, tos: true, pp: true, asst: true, chat: true, mk: true };
    if (which === 'go') return { age: !!box.age, tos: !!box.tos, pp: !!box.pp, asst: !!box.asst, chat: !!box.chat, mk: !!box.mk };
    return { age: false, tos: false, pp: false, asst: false, chat: false, mk: false };
  };
  const reqOk = v => !!(v && v.age && v.tos && v.pp);
  /** el 안에 동의 화면을 그리고, [동의하고 시작하기]를 누르면 저장한 뒤 onDone(결과, 값) — 저장이 안 돼도 onDone 은 부름(로그인은 막지 않음).
      [나중에 할게요](창) = 이번에는 닫고 다음 방문 때 다시 · [가입하지 않을게요](첫 화면) = onCancel */
  function mount(el, o, wrapSheet) {
    style(); const Y = root.JDJ_ASYNC; el.innerHTML = html(o);
    const q = k => el.querySelector('[data-ck="' + k + '"]'), go = el.querySelector('[data-cs="go"]'), hint = el.querySelector('[data-hint]');
    const read = () => { const v = {}; ITEMS.forEach(x => { v[x.k] = !!q(x.k).checked; }); return v; };
    const paint = () => { const v = read(); q('all').checked = ITEMS.every(x => v[x.k]); go.disabled = !reqOk(v); hint.textContent = reqOk(v) ? '' : '필수 항목 3개에 동의하면 시작할 수 있어요.'; };
    paint();
    let done = false;
    el.addEventListener('change', e => {
      const k = e.target && e.target.getAttribute && e.target.getAttribute('data-ck'); if (!k) return;
      if (k === 'all') { const on = !!e.target.checked; ITEMS.forEach(x => { q(x.k).checked = on; }); }
      paint();
    });
    el.addEventListener('click', e => {
      const m = e.target.closest && e.target.closest('[data-more]');
      if (m) { const d = el.querySelector('#jdjCsD_' + m.getAttribute('data-more')), open = m.getAttribute('aria-expanded') !== 'true'; m.setAttribute('aria-expanded', open ? 'true' : 'false'); d.hidden = !open; return; }
      const b = e.target.closest && e.target.closest('[data-cs]'); if (!b || done) return;
      const w = b.getAttribute('data-cs');
      if (w === 'later') { try { sessionStorage.setItem('jdj_cs_later', '1'); } catch (er) {} if (wrapSheet) wrapSheet.remove(); if (o && o.onLater) o.onLater(); return; }
      if (w === 'cancel') { if (o && o.onCancel) { done = true; o.onCancel(); } return; }
      const v = choice('go', read()); if (!reqOk(v)) { paint(); return; }
      done = true; Array.prototype.forEach.call(el.querySelectorAll('button,input'), x => { x.disabled = true; });
      (Y ? Y.saveConsent(null, v) : Promise.resolve({ ok: false })).catch(() => ({ ok: false })).then(r => { try { if (root.JDJ && root.JDJ.track) root.JDJ.track('acct_consent', { a: v.asst ? 1 : 0, c: v.chat ? 1 : 0, m: v.mk ? 1 : 0, w: OPT.every(k => v[k]) ? 'all' : 'pick' }); } catch (er) {} if (wrapSheet) wrapSheet.remove(); if (o && o.onDone) o.onDone(r, v); });
    });
  }
  /** 이 기기에 남은 옛 동의(선택 항목) — 새 화면에서 미리 체크해 보여 줌 */
  const prev = () => { try { const c = root.JDJ_ASYNC && root.JDJ_ASYNC.consent(); return c && c.known && c.mine ? { asst: !!c.asst, chat: !!c.chat, mk: !!c.mk } : {}; } catch (e) { return {}; } };
  /** 첫 로그인 화면: 칸(el) 안에 */
  function screen(el, o) { mount(el, Object.assign({ mode: 'screen', pre: prev() }, o)); }
  /** 이미 로그인한 회원 — 지금 판 동의 기록이 없으면 아래에서 올라오는 창(이번 방문에 [나중에 할게요]를 눌렀으면 다시 안 띄움) */
  function sheetIfNeeded(o) {
    const Y = root.JDJ_ASYNC; if (!Y || typeof document === 'undefined') return Promise.resolve(false);
    try { if (sessionStorage.getItem('jdj_cs_later') === '1') return Promise.resolve(false); } catch (e) {}
    return Y.needsConsent().then(need => {
      if (!need || document.getElementById('jdjCsSheet')) return false;
      const w = document.createElement('div'); w.id = 'jdjCsSheet'; w.className = 'jdj-cs-sheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'false'); w.setAttribute('aria-labelledby', 'jdjCsT');
      const pre = prev(); document.body.appendChild(w); mount(w, Object.assign({ mode: 'sheet', pre, renew: Object.keys(pre).length > 0 }, o), w); return true;
    }).catch(() => false);
  }
  const API = { VER: 'v2', ITEMS, OPT, html, choice, reqOk, screen, sheetIfNeeded };
  root.JDJ_ACONSENT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
