/* 내 비서 개인정보 선택 동의·내 정보 관리(대표 2026-12-10 10:41 ④ '개인정보 동의 화면과 데이터 수집·관리 프로그램도 미리 개발', engine #239 · 47 문서 13장)
   지금 상태: 기능 스위치 config CONSENT_UI=false — 일반 방문자에게는 보이지 않고, 운영자 미리 보기(대표 기기)에서만 보여요. 법률 검토(변호사) 회신 뒤 문구를 고치고 대표 승인으로 켜요.
   문구 기준: calc PR #62 개인정보처리방침 수정안(내 비서 답 피드백·휴대폰 알림·실제 AI 국외 이전)과 같은 말(아래 TEXT — ChatGPT 문구 다듬기는 이 한 곳만).
   하는 일(서버에 새로 저장하는 것 없음 — 이 기기 localStorage 'jdj_consent' 에 동의 기록만):
     ① 선택 동의 세 가지 — ai(실제 AI 상담: 적은 문장을 가린 뒤 OpenAI(미국)로 보냄) · push(휴대폰 알림) · fbtext(피드백에 질문 글 100자 함께 보내기)
        각각 따로 켜고 끔. 동의하지 않아도 기본 답(규칙·계산)·대화는 그대로(불이익 없음). 동의 기록: 항목·켬/끔·시각·문구 판(ver) — 최근 30건
     ② 동의 철회 = 그 순간부터 멈춤: ai → 서버로 문장 보내지 않음(gate), push → 알림 신청 지우기(부르는 쪽 pushUnsub), fbtext → 피드백 대기열의 질문 글 지움
     ③ 보관 기간 정리(purge): 동의 기록 30건·문구 판이 바뀌면 다시 물음(재동의) — 대화(asst-thread 180일·500개)·기억(amem 질문 30일·나머지 180일)은 각 파일 규칙 그대로
     ④ 내 정보 보기(myData): 이 기기에 저장된 것 종류·개수 / 서버에 있는 것(알림 신청 여부·익명 피드백 — 사람을 알아볼 수 없음)
     ⑤ 전부 지우기(wipe): 이 기기의 대화·기억·관심 이어 보기·피드백 대기열·동의 기록을 지우고, 알림 신청은 서버에서 지움(부르는 쪽 pushUnsub). 관심 단지·내 집 목록은 각 화면에서 따로(amem 과 같은 원칙)
   window.JDJ_CONSENT / node require — 시험 tools/asst-consent-test.js */
(function (root) {
  'use strict';
  const KEY = 'jdj_consent', VER = 'p62-2026-12';   // 문구 판: 처리방침 수정안 PR #62 기준. 변호사 회신 뒤 문구가 바뀌면 판을 올려 다시 동의받음
  const ITEMS = ['ai', 'push', 'fbtext'];
  const TEXT = {
    title: 'AI 상담·알림 선택 동의',
    lead: '아래는 모두 선택이에요. 동의하지 않아도 내 비서의 기본 답(실거래·세금·대출 계산)은 똑같이 쓸 수 있어요.',
    ai: { t: '실제 AI 상담', s: '적으신 문장과 바로 앞 대화(최대 6줄)를 OpenAI(미국)로 보내 뜻을 읽고 답 문장을 만들어요.',
      more: ['보내기 전에 전화번호·주민등록번호·이메일·상세 주소·이름처럼 보이는 말은 이 화면과 서버에서 한 번씩 가려요.',
        '숫자·금액·세율은 AI 가 만들지 않고 집예보 자료와 계산 도구 결과만 써요.',
        '집예보는 AI 에 보낸 문장과 답을 저장하지 않고 날짜별 사용량(횟수·추정 비용)만 남겨요. OpenAI 에는 응답 보관을 끄고 보내며, OpenAI 는 남용 감시를 위해 최대 30일 보관 후 지울 수 있어요.',
        '국외 이전: 미국, 질문할 때마다 암호화된 통신(HTTPS)으로. 동의하지 않으면 문장을 보내지 않고 기본 답으로 안내해요.'] },
    push: { t: '휴대폰 알림', s: '아침 소식·중요한 소식을 이 기기로 보내요. 알림 주소(브라우저가 만든 것)와 기기 번호만 받고, 이름·연락처·관심 단지는 받지 않아요.',
      more: ['[휴대폰 알림 끄기]를 누르면 바로 지워요. 180일 동안 알림 도착·앱 열림이 모두 없으면 자동으로 지워요.'] },
    fbtext: { t: '피드백에 질문 글 함께 보내기', s: '👍·👎를 누를 때 그 답의 질문 글(100자 이내, 가린 뒤)도 함께 보내 답을 고치는 데 써요.',
      more: ['받은 날부터 180일이 지나면 자동으로 지워요. 체크하지 않으면 👍·👎와 고른 이유만 보내요.'] },
    keep: '보관: 대화·기억은 이 기기에만(대화 180일·최근 500개, 질문 기억 30일). 피드백 180일. 알림 신청은 끄면 바로.',
    rights: '언제든 동의를 끄거나 [내 정보 보기]·[이 기기 정보 전부 지우기]로 확인·삭제할 수 있어요.',
    policy: '자세한 내용은 개인정보처리방침에 있어요.'
  };
  const now = () => Date.now();
  function read(ls) {
    let o = null; try { o = JSON.parse((ls && ls.getItem(KEY)) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    const it = o.it && typeof o.it === 'object' ? o.it : {};
    ITEMS.forEach(k => { const x = it[k]; it[k] = x && typeof x === 'object' ? { on: !!x.on, at: +x.at || 0, ver: String(x.ver || '') } : { on: false, at: 0, ver: '' }; });
    return { it, log: Array.isArray(o.log) ? o.log.filter(x => x && ITEMS.indexOf(x.k) >= 0).slice(-30) : [] };
  }
  function put(ls, o) { try { ls.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
  /** 이 항목에 지금 문구 판으로 동의했나(판이 바뀌었으면 다시 물어야 하니 false) */
  function has(ls, k) { const o = read(ls), x = o.it[k]; return !!(x && x.on && x.ver === VER); }
  /** 켜기·끄기 → 바뀐 기록. fx = { pushUnsub(), fbClearText() } — 철회 때 부르는 쪽 정리(있으면) */
  function set(ls, k, on, fx) {
    if (ITEMS.indexOf(k) < 0) return null;
    const o = read(ls), t = now();
    o.it[k] = { on: !!on, at: t, ver: VER };
    o.log.push({ k, on: !!on, at: t, ver: VER }); o.log = o.log.slice(-30);
    put(ls, o);
    const done = [];
    if (!on && fx) {
      if (k === 'push' && typeof fx.pushUnsub === 'function') { try { fx.pushUnsub(); done.push('알림 신청 지움'); } catch (e) {} }
      if (k === 'fbtext' && typeof fx.fbClearText === 'function') { try { fx.fbClearText(); done.push('피드백 대기열의 질문 글 지움'); } catch (e) {} }
      if (k === 'ai') done.push('이제부터 문장을 AI 로 보내지 않아요');
    }
    return { k, on: !!on, at: t, ver: VER, done };
  }
  /** 실제 AI 로 문장을 보내도 되나 — sw(config CONSENT_UI): 꺼져 있으면(지금) 기존 승인 범위(미리 보기 시험 코드 기기)만이라 true, 켜면 동의한 기기만 */
  function aiAllowed(ls, sw, preview) { if (!sw) return !!preview; return has(ls, 'ai'); }
  /** 문구 판이 바뀐 항목(전에 동의했지만 지금 판이 아님) — 다시 물어야 할 것 */
  function stale(ls) { const o = read(ls); return ITEMS.filter(k => o.it[k].on && o.it[k].ver !== VER); }
  /** 이 기기에 저장된 것 요약 — keys: 부르는 쪽이 넘기는 저장소 열쇠 { thread, amem, fbq } */
  function myData(ls, keys) {
    keys = Object.assign({ thread: 'jdj_asst_thread', amem: 'jdj_amem', fbq: 'jdj_asst_fbq' }, keys || {});
    const J = k => { try { return JSON.parse(ls.getItem(k) || 'null'); } catch (e) { return null; } };
    const th = J(keys.thread), am = J(keys.amem), fq = J(keys.fbq), o = read(ls);
    const msgs = th && Array.isArray(th.log) ? th.log.length : 0;
    const mem = am && Array.isArray(am.it) ? am.it.length : 0;
    return { device: [
      { k: '대화 기록', n: msgs, keep: '180일·최근 500개', where: '이 기기' },
      { k: '내 비서 기억(검색·비교·질문)', n: mem, keep: '질문 30일·나머지 180일', where: '이 기기', on: !!(am && am.on) },
      { k: '보내기 전 피드백', n: Array.isArray(fq) ? fq.length : 0, keep: '보내면 바로 비움', where: '이 기기' },
      { k: '동의 기록', n: o.log.length, keep: '최근 30건', where: '이 기기' }],
      server: [
        { k: '휴대폰 알림 신청', v: o.it.push.on ? '있음(알림 주소·기기 번호)' : '없음', keep: '끄면 바로 · 180일 미사용 정리' },
        { k: '답 피드백', v: '익명(누가 보냈는지 알 수 없음)', keep: '180일' },
        { k: '실제 AI 대화', v: '저장하지 않음(날짜별 사용량 숫자만)', keep: '—' }],
      consent: ITEMS.map(k => ({ k, t: TEXT[k].t, on: o.it[k].on && o.it[k].ver === VER, at: o.it[k].at })) };
  }
  /** 이 기기 정보 전부 지우기 → 지운 것 목록. 알림은 fx.pushUnsub 로 서버에서도 지움. 관심 단지·내 집은 그대로(각 화면에서 따로) */
  function wipe(ls, keys, fx) {
    keys = Object.assign({ thread: 'jdj_asst_thread', amem: 'jdj_amem', fbq: 'jdj_asst_fbq', extra: ['jdj_asst_fb', 'jdj_asst_fbd'] }, keys || {});
    const gone = [];
    [['thread', '대화 기록'], ['amem', '내 비서 기억'], ['fbq', '보내기 전 피드백']].forEach(([k, t]) => { try { if (ls.getItem(keys[k]) != null) { ls.removeItem(keys[k]); gone.push(t); } } catch (e) {} });
    (keys.extra || []).forEach(k => { try { if (ls.getItem(k) != null) { ls.removeItem(k); gone.push(k); } } catch (e) {} });
    const o = read(ls);
    if (o.it.push.on && fx && typeof fx.pushUnsub === 'function') { try { fx.pushUnsub(); gone.push('휴대폰 알림 신청(서버)'); } catch (e) {} }
    try { ls.removeItem(KEY); gone.push('동의 기록'); } catch (e) {}
    return gone;
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /** 화면 조각(설정 안 카드) — 체크 칸 3개 + 더 보기 + 보관·권리 + 단추 두 개. privacyHref: 처리방침 주소 */
  function html(ls, privacyHref) {
    const o = read(ls);
    const row = k => { const x = o.it[k], on = x.on && x.ver === VER;
      return `<div class="cs-it"><label class="cs-row"><input type="checkbox" data-cs="${k}"${on ? ' checked' : ''}><span><b>${esc(TEXT[k].t)}</b><small>${esc(TEXT[k].s)}</small></span></label>`
        + `<details class="cs-more"><summary>자세히</summary><ul>${TEXT[k].more.map(m => `<li>${esc(m)}</li>`).join('')}</ul></details>`
        + (x.at ? `<p class="cs-at">${on ? '동의함' : '동의 안 함'} · ${esc(new Date(x.at + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '))}</p>` : '') + '</div>'; };
    return `<section class="cs" aria-labelledby="csT"><h3 id="csT">${esc(TEXT.title)}</h3><p class="cs-lead">${esc(TEXT.lead)}</p>${ITEMS.map(row).join('')}`
      + `<p class="cs-keep">${esc(TEXT.keep)}</p><p class="cs-keep">${esc(TEXT.rights)} <a href="${esc(privacyHref || '../privacy/')}">${esc(TEXT.policy)}</a></p>`
      + `<div class="cs-btn"><button type="button" data-csv="1">내 정보 보기</button><button type="button" data-csw="1">이 기기 정보 전부 지우기</button></div><div class="cs-out" aria-live="polite"></div></section>`;
  }
  const CSS = `.cs{margin:12px 0 0;padding:14px;border-radius:14px;background:#fff;border:1.5px solid var(--brand-line,#B8DDD0)}.cs h3{margin:0 0 4px;font-size:16px;font-weight:900;color:#191F28}.cs-lead{margin:0 0 8px;font-size:13.5px;color:#4E5968;line-height:1.5}
.cs-it{padding:10px 0;border-top:1px solid #EEF1F5}.cs-row{display:flex;gap:10px;align-items:flex-start;cursor:pointer}.cs-row input{width:22px;height:22px;flex:none;margin:2px 0 0;accent-color:var(--brand,#087F60)}.cs-row b{display:block;font-size:15px;color:#191F28}.cs-row small{display:block;font-size:13px;color:#4E5968;line-height:1.5;margin-top:2px}
.cs-more{margin:4px 0 0 32px;font-size:13px;color:#4E5968}.cs-more summary{cursor:pointer;font-weight:800;color:var(--brand-strong,#096F55);min-height:32px;display:flex;align-items:center}.cs-more ul{margin:2px 0 0;padding-left:18px}.cs-more li{margin:3px 0;line-height:1.5}
.cs-at{margin:4px 0 0 32px;font-size:12px;color:#6B7684}.cs-keep{margin:8px 0 0;font-size:12.5px;color:#4E5968;line-height:1.5}.cs-keep a{color:var(--brand-strong,#096F55);font-weight:700}
.cs-btn{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.cs-btn button{font:inherit;font-size:14px;font-weight:800;min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--brand-line,#B8DDD0);background:#fff;color:var(--brand-strong,#096F55);cursor:pointer}.cs-btn button[data-csw]{color:#B42318;border-color:#F4C7C3}
.cs-out{margin-top:8px;font-size:13px;color:#3E4754;line-height:1.55}.cs-out:empty{display:none}.cs-out table{width:100%;border-collapse:collapse;margin-top:4px}.cs-out td{padding:5px 4px;border-bottom:1px solid #EEF1F5;vertical-align:top}`;
  /** myData → 표 html */
  function dataHtml(d) {
    const tr = (a, b, c) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`;
    return `<b>이 기기</b><table>${d.device.map(x => tr(x.k, `${x.n}개`, x.keep)).join('')}</table><b>집예보 서버</b><table>${d.server.map(x => tr(x.k, x.v, x.keep)).join('')}</table>`;
  }
  /** 화면에 붙이기: el 안에 카드, 체크·단추 연결. o = { ls, privacyHref, fx{pushUnsub, fbClearText, pushOn()} , onChange(k,on), confirm(msg) } */
  function mount(el, o) {
    if (!el) return null; o = o || {};
    const ls = o.ls;
    if (!document.getElementById('csCss')) { const s = document.createElement('style'); s.id = 'csCss'; s.textContent = CSS; document.head.appendChild(s); }
    const draw = msg => { el.innerHTML = html(ls, o.privacyHref); if (msg) el.querySelector('.cs-out').innerHTML = msg; };
    draw();
    el.addEventListener('change', e => { const k = e.target && e.target.getAttribute && e.target.getAttribute('data-cs'); if (!k) return; const r = set(ls, k, e.target.checked, o.fx); if (o.onChange) o.onChange(k, e.target.checked); draw(r && r.done.length ? esc(r.done.join(' · ')) : esc(`${TEXT[k].t}: ${e.target.checked ? '동의했어요' : '동의를 껐어요'}`)); });
    el.addEventListener('click', e => {
      const t = e.target; if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-csv')) el.querySelector('.cs-out').innerHTML = dataHtml(myData(ls, o.keys));
      if (t.getAttribute('data-csw')) { const ok = o.confirm ? o.confirm('이 기기에 저장된 대화·기억·동의 기록을 모두 지울까요? 관심 단지·내 집 목록은 그대로 둬요.') : true; if (!ok) return; const g = wipe(ls, o.keys, o.fx); if (o.onChange) o.onChange('wipe', false); draw(g.length ? esc('지웠어요: ' + g.join(' · ')) : '지울 것이 없었어요.'); }
    });
    return { draw };
  }
  /* v101 지인 베타 동의 화면(대표 2026-12-10 13:11 ② '초대받은 사람은 실제 외부 AI — 필요한 개인정보 이용 동의' · 13:20 링크 방식).
     베타 링크로 들어온 기기에 한 번 보여 줌. 필수 고지(국외 이전 — 받는 자·나라·때와 방법·항목·목적·보유 기간·거부 권리와 불이익)를 한 화면에.
     [동의하고 시작] = 'ai' 동의(지금 문구 판 VER) + 고르면 'fbtext'. [동의하지 않고 기본 답으로] = 아무것도 보내지 않음(언제든 설정에서 다시 켬). 이름·연락처는 받지 않음 */
  const BETA = {
    title: '지인 베타에 초대되셨어요',
    lead: '집예보 내 비서를 먼저 써 보시고 의견을 주세요. 실제 AI 로 대화하려면 아래 내용을 확인하고 동의해 주세요.',
    rows: [
      ['보내는 것', '적으신 질문 문장과 바로 앞 대화(최대 6줄). 전화번호·주민등록번호·이메일·상세 주소·이름처럼 보이는 말은 보내기 전에 가려요.'],
      ['받는 곳', 'OpenAI, L.L.C.(미국) — 질문할 때마다 암호화된 통신(HTTPS)으로 보내요.'],
      ['쓰는 목적', '질문 뜻을 읽고 답 문장을 만들기 위해서만. 숫자·금액·세율은 AI 가 만들지 않고 집예보 자료와 계산 결과만 써요.'],
      ['보관', '집예보는 대화 글을 저장하지 않고 날짜별 사용량(횟수·추정 비용)만 남겨요. OpenAI 는 응답 보관을 끈 채로 받고, 남용 감시를 위해 최대 30일 보관 뒤 지울 수 있어요.'],
      ['베타 기록', '이 기기가 베타 링크로 들어왔다는 것만 되돌릴 수 없게 바꾼 값으로 남겨요(이름·연락처·전화번호는 받지 않아요).'],
      ['거부할 권리', '동의하지 않아도 돼요. 그러면 문장을 밖으로 보내지 않고 집예보 기본 답(실거래·세금·대출 계산)으로 안내해요. 동의는 설정의 [AI 상담·알림 선택 동의]에서 언제든 끌 수 있어요.']],
    age: '만 14세 이상만 동의할 수 있어요.',
    agree: '위 내용을 확인했고, 실제 AI 상담(국외 이전)에 동의해요. (필수)',
    fb: '👍·👎를 누를 때 그 답의 질문 글(100자, 가린 뒤)도 함께 보내 답을 고치는 데 쓰는 것에 동의해요. (선택 · 180일 뒤 지움)',
    yes: '동의하고 시작', no: '동의하지 않고 기본 답으로'
  };
  function betaHtml(privacyHref) {
    return `<div class="bg-back" role="dialog" aria-modal="true" aria-labelledby="bgT"><div class="bg-card"><h3 id="bgT">${esc(BETA.title)}</h3><p class="bg-lead">${esc(BETA.lead)}</p>`
      + `<dl class="bg-dl">${BETA.rows.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><p class="bg-age">${esc(BETA.age)} <a href="${esc(privacyHref || '../privacy/')}">개인정보처리방침</a></p>`
      + `<label class="cs-row"><input type="checkbox" data-bg="ai"><span><b>${esc(BETA.agree)}</b></span></label>`
      + `<label class="cs-row"><input type="checkbox" data-bg="fb"><span><small>${esc(BETA.fb)}</small></span></label>`
      + `<div class="bg-btn"><button type="button" data-bgy="1" disabled>${esc(BETA.yes)}</button><button type="button" data-bgn="1">${esc(BETA.no)}</button></div></div></div>`;
  }
  const BCSS = `.bg-back{position:fixed;inset:0;z-index:9999;background:rgba(25,31,40,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px}@media(min-width:700px){.bg-back{align-items:center}}
.bg-card{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#fff;border-radius:18px;padding:18px 16px 14px;box-shadow:0 10px 30px rgba(0,0,0,.18)}.bg-card h3{margin:0 0 6px;font-size:18px;font-weight:900;color:#191F28}
.bg-lead{margin:0 0 10px;font-size:14px;color:#4E5968;line-height:1.55}.bg-dl{margin:0 0 8px;display:grid;grid-template-columns:76px 1fr;gap:6px 10px;font-size:13px;line-height:1.5}.bg-dl dt{font-weight:800;color:var(--brand-strong,#096F55)}.bg-dl dd{margin:0;color:#3E4754}
.bg-age{margin:4px 0 10px;font-size:12.5px;color:#6B7684}.bg-age a{color:var(--brand-strong,#096F55);font-weight:700}.bg-card .cs-row{padding:8px 0;border-top:1px solid #EEF1F5}
.bg-btn{display:flex;flex-direction:column;gap:8px;margin-top:12px}.bg-btn button{font:inherit;font-size:15px;font-weight:900;min-height:48px;border-radius:12px;border:1.5px solid var(--brand-line,#B8DDD0);background:#fff;color:var(--brand-strong,#096F55);cursor:pointer}.bg-btn button[data-bgy]{background:var(--brand,#087F60);border-color:var(--brand,#087F60);color:#fff}.bg-btn button[disabled]{opacity:.45;cursor:default}`;
  /** 베타 동의 화면 붙이기. o = { ls, privacyHref, onDone(on) } */
  function betaGate(el, o) {
    if (!el) return null; o = o || {};
    if (!document.getElementById('csCss')) { const s = document.createElement('style'); s.id = 'csCss'; s.textContent = CSS; document.head.appendChild(s); }
    if (!document.getElementById('bgCss')) { const s = document.createElement('style'); s.id = 'bgCss'; s.textContent = BCSS; document.head.appendChild(s); }
    el.innerHTML = betaHtml(o.privacyHref);
    const yes = el.querySelector('[data-bgy]'), ai = el.querySelector('[data-bg="ai"]'), fb = el.querySelector('[data-bg="fb"]');
    ai.addEventListener('change', () => { yes.disabled = !ai.checked; });
    const end = on => { el.innerHTML = ''; if (o.onDone) o.onDone(on); };
    yes.addEventListener('click', () => { if (!ai.checked) return; set(o.ls, 'ai', true); if (fb.checked) set(o.ls, 'fbtext', true); end(true); });
    el.querySelector('[data-bgn]').addEventListener('click', () => end(false));
    try { yes.focus(); } catch (e) {}
    return { el };
  }
  const API = { KEY, VER, ITEMS, TEXT, read, has, set, aiAllowed, stale, myData, wipe, html, dataHtml, mount, CSS, BETA, betaHtml, betaGate };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_CONSENT = API;
})(typeof window !== 'undefined' ? window : globalThis);
