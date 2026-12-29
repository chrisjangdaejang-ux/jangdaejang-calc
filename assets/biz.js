/* 장대장 계산기 공통 바닥글: 사업자 정보(전자상거래법 표시 사항)
   ─────────────────────────────────────────────────────────────
   ★ 사업자 정보는 아래 BIZ 한 곳에서만 고치면 모든 페이지에 반영됩니다.
     값이 빈 문자열('')이면 그 항목은 화면에 나오지 않습니다(가짜 번호를 넣지 마세요).
     - mailOrderNo : 통신판매업 신고번호. 신고증이 나오면 이 한 줄만 '제2026-서울강남-00000호' 형식의 실제 번호로 바꾸면 돼요.
                     (2026-11-25 신고 완료: 제2026-서울강남-06774호)
     - tel         : 고객문의 전화 (예: '02-000-0000')
     - email       : 고객문의 이메일 (회사 대표 메일)
   ───────────────────────────────────────────────────────────── */
(function () {
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  const BIZ = {
    name: '(주)장대장부동산그룹',
    ceo: '장용석',
    bizNo: '114-87-22721',
    mailOrderNo: '제2026-서울강남-06774호',   // ★ 통신판매업 신고번호 (2026-11-25 강남구청 처리)
    addr: '서울특별시 강남구 삼성로146길 10, 5층(청담동, 다인빌딩)',
    tel: '02-3444-5008',
    email: 'chris9387@hanmail.net',
    pg: 'NHN KCP',          // 결제대행사(PG) — 대표 결정 2026-12-08 12:40, 모든 유료 상품이 한 곳
    host: 'GitHub, Inc.',   // 호스팅서비스 제공자(전자상거래법 시행령 표시 사항 — 사이트가 GitHub Pages에 올라가 있음)
    kakao: 'https://pf.kakao.com/_UxnzuV',   // 카카오톡 채널(장대장부동산그룹) — 부동산 전문가 상담
    notice: '공공데이터를 정리·분석한 정보 제공 서비스이며, 특정 부동산의 매수·매도를 권유하지 않아요.',
    ftcUrl: 'https://www.ftc.go.kr/bizCommPop.do?wrkr_no=1148722721'
  };
  window.JDJ_BIZ = BIZ;

  const ROOT = JB.SITE;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const item = (k, v) => v ? `<span><em>${k}</em> ${v}</span>` : '';

  function html() {
    const contact = [BIZ.tel ? `<a href="tel:${esc(BIZ.tel.replace(/[^0-9+]/g, ''))}">${esc(BIZ.tel)}</a>` : '',
                     BIZ.email ? `<a href="mailto:${esc(BIZ.email)}">${esc(BIZ.email)}</a>` : '',
                     BIZ.kakao ? `<a href="${esc(BIZ.kakao)}" target="_blank" rel="noopener noreferrer" data-kchat="1" data-name="부동산 전문가 상담">카카오톡 상담</a>` : ''].filter(Boolean).join(' · ');
    return `<div class="bizinfo" id="bizinfo">
  <nav class="bizlinks" aria-label="약관과 정책">
    <a href="${ROOT}terms/">이용약관</a><a href="${ROOT}privacy/"><b>개인정보처리방침</b></a><a href="${ROOT}refund/">환불정책</a><a href="${ROOT}premium/">프리미엄 리포트</a><a href="${ROOT}about/">서비스 소개</a><a href="${ROOT}ad/">광고 문의</a>
  </nav>
  <p class="bizrows">
    ${item('상호', esc(BIZ.name))}${item('대표', esc(BIZ.ceo))}${item('사업자등록번호', esc(BIZ.bizNo) + ` <a href="${esc(BIZ.ftcUrl)}" target="_blank" rel="noopener">사업자 정보 확인</a>`)}${item('통신판매업 신고번호', esc(BIZ.mailOrderNo))}${item('주소', esc(BIZ.addr))}${item('고객문의', contact)}${item('결제대행', esc(BIZ.pg))}${item('호스팅 제공자', esc(BIZ.host))}
  </p>
  <p class="bizinfo-note" style="margin:6px 0 0;font-size:12.5px">${esc(BIZ.notice)}</p>
</div>`;
  }

  /* 바닥글 링크 누름 칸 44px(사용자 점검 12/26 — '홈' 12×16px 등): 보이는 글자·줄 간격은 그대로 두고,
     링크 둘레에 보이지 않는 누름 칸(::after, 높이 44px·너비 최소 44px)을 넓혀요. 모든 화면 바닥글(body > footer·.foot)과 사업자 정보 칸 공통 */
  const TAP_CSS = 'body>footer a,body>.foot a,.bizinfo a{position:relative}.bizrows a{white-space:nowrap}'
    + 'body>footer a::after,body>.foot a::after,.bizinfo a::after{content:"";position:absolute;left:50%;top:50%;width:max(calc(100% + 12px),44px);height:44px;transform:translate(-50%,-50%)}';
  function tapCss() {
    if (document.getElementById('bizTap')) return;
    const st = document.createElement('style'); st.id = 'bizTap'; st.textContent = TAP_CSS; (document.head || document.documentElement).appendChild(st);
  }
  /* 줄 간격(약 21px)보다 누름 칸(44px)이 커서 아래위 링크끼리 겹침 — 전화번호를 눌렀는데 카카오톡이 열리던 문제(12/29).
     글자를 누름 칸보다 위에 올려, 글자 위에서는 언제나 그 링크가 눌리게 함. 모양은 그대로 */
  function textFirst() {
    document.querySelectorAll('body>footer a,body>.foot a,.bizinfo a').forEach(a => {
      if (a.querySelector('.tapt') || (a.children.length && /flex|grid/.test(getComputedStyle(a).display))) return;
      const t = document.createElement('span'); t.className = 'tapt'; t.style.cssText = 'position:relative;z-index:1';
      while (a.firstChild) t.appendChild(a.firstChild); a.appendChild(t);
    });
  }
  function mount() {
    tapCss();
    if (document.getElementById('bizinfo')) { textFirst(); return; }
    const feet = document.querySelectorAll('body > footer, body > .foot');
    let host = feet[feet.length - 1];
    if (!host) {
      host = document.createElement('footer');
      host.className = 'foot';
      const toast = document.querySelector('body > .toast');
      toast ? document.body.insertBefore(host, toast) : document.body.appendChild(host);
    }
    host.insertAdjacentHTML('beforeend', html());
    textFirst();
    /* 본문의 <span data-biz="contact">기본 문구</span> 자리에 고객문의 연락처를 채움(값이 없으면 기본 문구 유지) */
    const c = [BIZ.tel, BIZ.email].filter(Boolean).join(' · ');
    if (c) document.querySelectorAll('[data-biz="contact"]').forEach(el => { el.textContent = c; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
