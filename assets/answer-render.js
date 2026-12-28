/* 집예보 AI 답 화면(디자인) — 대표 12/22 22:08 '디자인을 바꿔도 수치·통계·계산 결과는 변하지 않게'
   assets/answer-schema.js 가 만든 구조(S)를 HTML 로만 바꿔요. 디자인 담당(제미나이)은 이 파일(글 모양·배치·CSS)만 고쳐요 — 계약: docs/answer-contract.md
   지켜야 할 것: ① S 안의 숫자·글을 바꾸거나 계산·반올림·새로 만들지 않기(모든 칸 e() 로 그대로) ② 계산표·비교표·그래프 숫자는 하나도 빠짐없이 화면에
     ③ 도구 자료(계산·표·그래프·기준·근거)를 지우거나 접지 않기(#440 기본 공개) — 어기면 tools/answer-contract-test.js 가 실패해요.
       예외 하나(대표 12/24 22:17): 도구가 fold 를 준 표(기간별 거래 표)만 첫 줄을 펼치고 나머지 줄은 [다른 기간 보기]로 — 접힌 줄도 HTML 에 그대로(숫자 보존).
   body(S, { esc, href }) → '<div class="hy-ai">…</div>' · md(text, esc) 마크다운 → HTML · CSS(내 비서 혼합 답 전체 글 모양 — assistant-hybrid 가 그대로 씀)
   예전에는 assets/assistant-hybrid.js 안에 있던 함수(md·tblH·tradeTablesH·calcViewsH·CSS)를 글자 그대로 옮겼어요(12/22, 화면 변화 없음). */
(function (root) {
  'use strict';
  function md(text, e) {
    const lines = String(text || '').replace(/\r/g, '').split('\n'), out = []; let list = null, olN = 0;
    /* 12/18 밤: AI 가 가린 지번을 역슬래시 없이 '7**' 로 적으면 굵은 글씨 표시로 먹혀 '7'만 보였음.
       숫자 바로 뒤 별표 묶음은 가린 지번으로 보고 전각 '＊'로 — 굵은 글씨가 열려 있으면 마지막 두 개는 닫는 표시로 남김.
       ('**구로동 7** 1.4억'처럼 숫자 뒤 '**'가 굵은 글씨를 닫는 경우: 줄 나머지 '**' 수가 짝수면 닫는 표시로 봄) */
    const maskFix = line => {
      let out = '', open = false, i = 0;
      while (i < line.length) {
        if (line[i] !== '*') { out += line[i++]; continue; }
        let j = i; while (line[j] === '*') j++;
        const k = j - i, dig = /[0-9]/.test(line[i - 1] || '');
        if (dig) {
          let m = k;
          if (open && k >= 3) m = k - 2;
          else if (open && k === 2) m = 0;   // 굵은 글씨가 열려 있으면 숫자 뒤 '**'는 닫는 표시(12/26 '**A31** 0.05:1, **A34**'·'**7.88:1**, **0.05:1**'에 '＊＊'가 남던 것 — 뒤 짝 세기가 숫자 뒤 별표를 빼고 세어 틀림)
          out += '＊'.repeat(m) + '*'.repeat(k - m); if (k - m >= 2) open = !open;
        } else { out += line.slice(i, j); if (k >= 2) open = (Math.floor(k / 2) % 2) ? !open : open; }
        i = j;
      }
      return out;
    };
    const inl = s => e(String(s).replace(/\\\*/g, '＊').split('\n').map(maskFix).join('\n'))   /* 12/18 21:57 AI가 가린 지번 별표를 '\\*'로 적어 굵은 글씨가 깨짐 → 전각 별표 */ .replace(/\*\*([^*\n]{1,200}?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '').replace(/(^|\s)#{1,6}\s+/g, '$1');
    const flush = () => { if (list) { out.push(`<${list.t}${list.t === 'ol' && list.start > 1 ? ` start="${list.start}"` : ''}>${list.items.map(x => `<li>${x}</li>`).join('')}</${list.t}>`); list = null; } };
    const cells = l => { const t = String(l || '').trim(); return /^\|.*\|$/.test(t) ? t.slice(1,-1).split('|').map(c=>c.trim()) : []; };
    for (let i=0;i<lines.length;i++) {
      const l=lines[i], head=cells(l), sep=cells(lines[i+1]);
      if (head.length >= 2 && head.length <= 12 && head.every(Boolean) && sep.length === head.length && sep.every(x=>/^:?-{3,}:?$/.test(x))) {
        let j=i+2, rows=[];
        for (;j<lines.length;j++) {const row=cells(lines[j]); if(row.length !== head.length) break; rows.push(row);}
        // 참고 문구의 기존 숫자 검증 흐름을 우회하지 않음. 표 구문 정확할 때만 변환.
        if(rows.length && ![head,...rows].flat().some(x=>/참고\s*[·・:]\s*(일반 정보|언론 보도)/.test(x))) {
          flush();
          const wide = head.length >= 3 ? ' hy-t-wide' : '';
          out.push(`<div class="hy-tw${wide ? ' hy-tw-x' : ''}" tabindex="0" role="region" aria-label="답변 표"><table class="hy-t hy-t2 hy-mdtable${wide}"><thead><tr>${head.map(c=>`<th scope="col">${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((c,k)=>k===0?`<th scope="row">${inl(c)}</th>`:`<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
          i=j-1; continue;
        }
      }
      /* 참고 꼬리표(대표 12/13 08:34): '참고 · 일반 정보:'·'참고 · 언론 보도:' 줄은 꼬리표를 붙여 구분. 숫자가 섞인 참고 줄은 보여 주지 않음(숫자는 집예보 자료로만) */
      const rf = /^[-•*]?\s*참고\s*[·・:]\s*(일반 정보|언론 보도)\s*[:：]?\s*(.+)$/.exec(l.trim().replace(/\*\*/g, ''));
      if (rf) { flush(); out.push(`<p class="hy-ref"><span class="k">참고 · ${rf[1]}</span> ${inl(rf[2])}</p>`); continue; }   // 대표 12/22: 일반 지식 숫자도 그대로
      const t = l.trim(), m1 = /^[-•*]\s+(.+)$/.exec(t), m2 = /^(\d{1,2})[.)]\s+(.+)$/.exec(t);
      /* 12/22 운영 화면: 번호 목록 사이에 설명 문단이 끼면 항목마다 '1.'로 보이던 것 → 글에 적힌 번호부터(start) */
      if (m1 || m2) { const ty = m1 ? 'ul' : 'ol'; if (!list || list.t !== ty) { flush(); list = { t: ty, items: [], start: m2 ? (+m2[1] === 1 && olN > 0 ? olN + 1 : +m2[1]) : 1 }; } if (m2) olN = list.start + list.items.length; list.items.push(inl(m1 ? m1[1] : m2[2])); continue; }   // olN: 같은 소제목 안에서 '1.'만 반복해 써도 이어지는 번호
      flush();
      if (!t) continue;
      const hd = /^#{1,6}\s+(.+)$/.exec(t);
      if (hd || /^\*\*[^*\n]+\*\*$/.test(t)) olN = 0;   // 새 소제목이면 번호 다시
      out.push(hd ? `<h3 class="hy-section-title">${inl(hd[1])}</h3>` : /^\*\*[^*\n]+\*\*$/.test(t) ? `<h3 class="hy-section-title"><b>${inl(t.replace(/^\*\*|\*\*$/g,''))}</b></h3>` : `<p>${inl(t)}</p>`);
    }
    flush();
    return out.join('');
  }

  function evBtnH(ev, label, e) {
    if (!ev || (!ev.asOf && !ev.src && !ev.assume)) return '';
    return `<button type="button" class="hy-ev-btn" aria-expanded="false" data-ev-label="${e(label || '수치 근거')}" data-ev-asof="${e(ev.asOf || '')}" data-ev-assume="${e(ev.assume || '')}" data-ev-src="${e(ev.src || '')}">근거 보기 ▾</button>`;
  }

  function kpisH(kpis, e, ev) {
    if (!Array.isArray(kpis) || !kpis.length) return '';
    const items = kpis.filter(x => x && x.k && x.v);
    if (!items.length) return '';
    return `<dl class="hy-n hy-kpis" aria-label="핵심 수치">${items.map(x => `<div class="hy-kpi"><dt>${e(x.k)}</dt><dd><span>${e(x.v)}</span>${evBtnH(ev, x.k, e)}</dd>${x.s ? `<small>${e(x.s)}</small>` : ''}</div>`).join('')}</dl>`;
  }

  /* 칸 글 줄바꿈(\n) = 아래 작은 줄(휴대폰 412px 에서 '2,507건 / 직거래 93건 포함'처럼 두 줄 — 대표 12/24 22:17 옆으로 잘리던 것) */
  const cellH = (c, e) => { const p = String(c == null ? '' : c).split('\n'); return e(p[0]) + p.slice(1).map(x => `<small class="tl-sub">${e(x)}</small>`).join(''); };
  let FID = 0;
  function tblH(T, e, href, ev) {
    if (!T || !Array.isArray(T.rows) || !T.rows.length) return '';
    /* 첫 칸(단지·건물 이름)에 상세 화면 주소가 있으면 누르면 바로 그 개요로(대표 12/17 13:07) — 사이트 안 상대 주소만 */
    /* 거래 줄(trade-list rowLink): 아파트·오피스텔·빌라 → 내 집 상세, 구분상가 → 개별 부동산 화면(주소는 data-paddr — 누를 때 이 탭 안에만 넘김, 주소창에 남기지 않음) */
    const H = Array.isArray(T.hrefs) ? T.hrefs : [], PA = Array.isArray(T.paddrs) ? T.paddrs : [], go = (c, k) => { const u = String(H[k] || ''), pa = u === 'parcel/' ? String(PA[k] || '').slice(0, 80) : ''; return u && (u !== 'parcel/' || pa) && /^[a-z][a-z0-9_%.\/-]*\/(\?[^"<>\s]*)?$/i.test(u) ? `<a class="hy-tgo" href="${e(href ? href(u) : u)}"${pa ? ` data-paddr="${e(pa)}"` : ''} data-track="asst_tbl_go">${e(c)} ›</a>` : cellH(c, e); };
    const cols = Math.max(Array.isArray(T.head) ? T.head.length : 0, T.rows.reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 0));
    const wideCls = cols >= 3 ? ' hy-tw-x' : '';
    const sortTag = T.sort_basis && (!T.cap || String(T.cap).indexOf(T.sort_basis) < 0) ? ` <span class="hy-sort-tag">${e(T.sort_basis)}</span>` : '';
    const evH = ev ? ' ' + evBtnH(ev, T.cap || '표 수치 근거', e) : '';
    const capH = T.cap || sortTag || evH ? `<caption>${e(T.cap || '')}${sortTag}${evH}</caption>` : '';
    /* 접기(fold = 펼쳐 둘 줄 수 — 기간별 거래 표: 최근 1개월만 펼치고 3개월·6개월·1년은 [다른 기간 보기], 대표 12/24 22:17).
       접힌 줄도 화면 글(HTML)에 그대로 있어 숫자는 빠지지 않고, 단추(체크 상자 + 이름표)로만 보이기/숨기기 — 자바스크립트 없음 */
    const f = T.fold > 0 && T.fold < T.rows.length ? T.fold : 0, id = f ? 'hyf' + (++FID) + Math.random().toString(36).slice(2, 6) : '';
    const tw = `<div class="hy-tw${wideCls}" tabindex="0" role="region" aria-label="${e(T.cap || '비교 표')}"><table class="hy-t hy-t2">${capH}${T.head ? `<thead><tr>${T.head.map(x => `<th scope="col">${e(x)}</th>`).join('')}</tr></thead>` : ''}<tbody>${T.rows.map((r, k) => `<tr${f && k >= f ? ' class="tl-fr"' : ''}>${r.map((c, i) => i === 0 ? `<th scope="row">${go(c, k)}</th>` : `<td>${cellH(c, e)}</td>`).join('')}</tr>`).join('')}</tbody></table>${T.note && !f ? `<p class="hy-m hy-tnote">${e(T.note)}</p>` : ''}</div>`;
    if (!f) return tw;
    const lab = T.foldLabel || '다른 기간 보기';
    return `<div class="tl-fold"><input type="checkbox" class="tl-fold-ck" id="${id}" aria-label="${e(lab)}">${tw}<label class="tl-fold-btn" for="${id}"><span class="o">${e(lab)} ▾</span><span class="c">접기 ▴</span></label></div>${T.note ? `<p class="hy-m tl-note">${e(T.note)}</p>` : ''}`;
  }

  function tradeTablesH(groups, e, href, ev) {
    if (!Array.isArray(groups)) return '';
    return groups.map(g => {
      const u = String(g.href || '');
      const more = /^villa\/trades\/\?g=\d{5}&d=[^"<>&\s]+&from=\d{8}&to=\d{8}$/.test(u) || /^trades\/\?k=[a-z]{3,8}&g=\d{5}(&gu=[^"<>&\s]+)?(&d=[^"<>&\s]+)?(&n=[^"<>&\s]+)?(&a=\d{0,6}(\.\d{1,4})?-\d{0,6}(\.\d{1,4})?(&ae=(l|u|lu))?)?(&from=\d{8})?(&to=\d{8})?$/.test(u) ?
        `<div class="ac"><a class="p" href="${e(href(u))}" data-track="asst_trade_all">${e(g.label)} ›</a></div>` : '';
      /* 알고 싶은 기간 고르기 단추(기간별 거래 표 아래 — 대표 12/24 22:17). 누르면 그 기간으로 다시 물음(기존 후속 단추와 같은 data-qv) */
      const pk = g.pick && Array.isArray(g.pick.opts) && g.pick.opts.length ? `<div class="tl-pick"><p>${e(g.pick.t || '알고 싶은 기간을 골라 주세요.')}</p><div class="ac">${g.pick.opts.filter(x => Array.isArray(x) && x[0] && x[1]).slice(0, 4).map(x => `<button type="button" data-qv="${e(x[0])}" data-track="asst_period_pick">${e(x[1])}</button>`).join('')}</div></div>` : '';
      return '<div class="hy-trades">' + (g.rows && g.rows.length ? tblH(g, e, href, ev) : `<p><b>${e(g.cap)}</b></p><p class="hy-m">${e(g.note)}</p>`) + pk + more + '</div>';
    }).join('');
  }

  function calcViewsH(views, e, ev) {
    if (!Array.isArray(views)) return '';
    const valid = x => x && typeof x.label === 'string' && (typeof x.value === 'string' || typeof x.value === 'number');
    const grid = a => (Array.isArray(a) ? a : []).filter(valid).map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd>${x.note ? `<small>${e(x.note)}</small>` : ''}</div>`).join('');
    return views.filter(v => v && v.title).map(v => {
      const inputs = grid(v.inputs), rows = (Array.isArray(v.rows) ? v.rows : []).filter(valid), result = valid(v.result) ? v.result : null;
      const cvEv = { asOf: v.asOf || (ev && ev.asOf) || '', assume: (Array.isArray(v.assume) && v.assume.length ? v.assume.join(' · ') : (ev && ev.assume) || ''), src: (ev && ev.src) || '집예보 공통 계산 도구' };
      return `<section class="hy-calc"><h3>${e(v.title)}</h3>${inputs ? `<dl class="hy-n hy-inputs">${inputs}</dl>` : ''}${result ? `<div class="hy-result"><div class="hy-res-row"><span>${e(result.label)}</span>${evBtnH(cvEv, v.title, e)}</div><strong>${e(result.value)}</strong>${result.note ? `<small>${e(result.note)}</small>` : ''}</div>` : ''}${rows.length ? `<div class="hy-tw" tabindex="0" role="region" aria-label="계산 과정"><table class="hy-t hy-calc-t"><caption>계산 과정</caption><tbody>${rows.map(x => `<tr><th scope="row">${e(x.label)}${x.note ? `<small>${e(x.note)}</small>` : ''}</th><td>${e(x.value)}</td></tr>`).join('')}</tbody></table></div>` : ''}${Array.isArray(v.assume) && v.assume.length ? `<p class="hy-m"><b>계산 가정</b> ${v.assume.map(e).join(' · ')}</p>` : ''}${v.asOf ? `<p class="hy-m"><b>계산 기준</b> ${e(v.asOf)}</p>` : ''}</section>`;
    }).join('');
  }

  const CSS = ':root,[data-theme="mint"]{--brand:#087F60;--brand-strong:#096F55;--brand-soft:#E5F5EF;--brand-line:#B8DDD0;--bg:#F7F9F8;--surface:#FFFFFF;--surface-muted:#F1F5F3;--line:#E1E8E5;--text:#192D32;--text-sub:#4A5E63;--up:#C92A2A;--down:#1D4ED8;--warn:#B45309}'
    + '[data-theme="blue"]{--brand:#1D4ED8;--brand-strong:#1E40AF;--brand-soft:#EFF6FF;--brand-line:#BFDBFE;--bg:#F6F8FC;--surface:#FFFFFF;--surface-muted:#F1F5F9;--line:#E2E8F0;--text:#182230;--text-sub:#475569}'
    + '.hy .k{display:inline-block;font-size:12px;font-weight:800;border-radius:6px;padding:1px 7px;margin-bottom:6px;background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55)}'
    + '.hy-ref{margin:8px 0 0;font-size:14px;line-height:1.6;color:var(--text-sub,#4A5E63)}.hy-ref .k{display:inline-block;margin:0 6px 2px 0;padding:1px 7px;border-radius:9px;background:var(--surface-muted,#F1F5F3);color:var(--text-sub,#4A5E63);font-size:12px;font-weight:700;vertical-align:1px}'
    + '.hy.und ul{margin:4px 0 2px;padding-left:18px;font-size:14px;line-height:1.55}.hy-m{margin:6px 0 0;font-size:13px;line-height:1.55;color:var(--text-sub,#4A5E63);overflow-wrap:anywhere}.hy-m b{color:var(--text,#192D32);margin-right:3px}'
    + '.hy-n{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,136px),1fr));gap:8px;margin:10px 0 6px}.hy-n div{background:var(--bg,#F7F9F8);border:1px solid var(--line,#E1E8E5);border-radius:12px;padding:10px 12px;min-width:0}.hy-n dt{font-size:12.5px;font-weight:600;color:var(--text-sub,#4A5E63)}.hy-n dd{margin:3px 0 0;font-size:18px;font-weight:800;color:var(--text,#192D32);line-height:1.35;letter-spacing:-.025em;overflow-wrap:anywhere;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}.hy-n small{display:block;font-size:12px;font-weight:500;color:var(--text-sub,#4A5E63);line-height:1.45;margin-top:3px}'
    + '.hy-kpis .hy-kpi{background:var(--surface,#FFFFFF);border:1px solid var(--brand-line,#B8DDD0)}.hy-kpis .hy-kpi dd>span{color:var(--brand-strong,#096F55)}'
    /* 기능 ① 숫자 옆 '근거 보기' 단추 + 모바일 인라인 근거 상자 */
    + '.hy-ev-btn{display:inline-flex;align-items:center;gap:3px;min-height:28px;padding:0 8px;border-radius:999px;border:1px solid var(--brand-line,#B8DDD0);background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55);font:inherit;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap;vertical-align:middle;transition:background .15s}'
    + '.hy-ev-btn:hover{background:var(--brand,#087F60);color:#fff;border-color:var(--brand,#087F60)}.hy-ev-btn[aria-expanded="true"]{background:var(--brand,#087F60);color:#fff;border-color:var(--brand,#087F60)}'
    + '.hy-ev-btn:focus-visible{outline:2px solid var(--brand,#087F60);outline-offset:2px}'
    + '.hy-res-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}'
    + '.hy-ev-inline{margin:8px 0 4px;padding:10px 12px;border-radius:10px;background:var(--bg,#F7F9F8);border:1px solid var(--brand-line,#B8DDD0);font-size:13px;line-height:1.6;color:var(--text,#192D32)}'
    + '.hy-ev-inline dl{margin:0;display:grid;gap:4px}.hy-ev-inline dt{font-size:12px;font-weight:800;color:var(--brand-strong,#096F55)}.hy-ev-inline dd{margin:0;font-size:13px;color:var(--text,#192D32);overflow-wrap:anywhere}'
    + '.hy-ev-inline .hy-ev-warn{margin:6px 0 0;padding-top:6px;border-top:1px solid var(--line,#E1E8E5);font-size:12px;color:var(--text-sub,#4A5E63)}'
    /* 기능 ② 쉬운 보기 / 전문가 보기 표현 전환(DOM 숫자·근거는 항상 보존) */
    + '[data-vmode="easy"] .hy-ai>p:first-of-type{font-size:17px;line-height:1.75;font-weight:600}'
    + '[data-vmode="easy"] .hy-kpis .hy-kpi dd>span{font-size:21px}'
    + '[data-vmode="expert"] .hy-evidence{border-color:var(--brand-line,#B8DDD0);background:var(--surface,#FFFFFF)}'
    + '[data-vmode="expert"] .hy-t2{font-size:13.5px}'
    + '.hy-ch{background:#FFFBEB;border:1px solid #F3D9A4;border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.55;margin:6px 0}'
    + '.hy-wls{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}.hy-wl{display:block;border:1px solid var(--line,#E1E8E5);border-radius:12px;padding:10px 12px;text-decoration:none;color:var(--text,#192D32);background:var(--surface,#FFFFFF)}.hy-wl b{display:block;font-size:15px}.hy-wl small{display:block;font-size:12.5px;color:var(--text-sub,#4A5E63);margin-top:2px;word-break:keep-all}.hy-wp{display:block;font-weight:800;color:var(--brand-strong,#096F55);margin-top:2px}.hy-wo{display:block;font-size:13px;font-weight:800;color:var(--brand-strong,#096F55);margin-top:6px}.hy-wait{color:var(--text-sub,#4A5E63);font-size:14px;margin:6px 0 0}'
    + '.hy-tgo{color:var(--brand-strong,#096F55);font-weight:800;text-decoration:none;display:inline-block;min-height:32px;padding:4px 0}.hy-tgo:hover{text-decoration:underline}'
    + '.hy-tw{position:relative;max-width:100%;min-width:0;overflow-x:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-inline:contain;margin-top:10px;border:1px solid var(--line,#E1E8E5);border-radius:12px;background:var(--surface,#FFFFFF)}'
    + '.hy-tw:focus-visible{outline:2px solid var(--brand,#087F60);outline-offset:2px}'
    + '.hy-t{width:100%;border-collapse:collapse;font-size:14px;line-height:1.5}.hy-t th,.hy-t td{padding:9px 10px;border-bottom:1px solid var(--line,#E1E8E5);text-align:left;vertical-align:top}.hy-t tbody tr:last-child th,.hy-t tbody tr:last-child td{border-bottom:0}'
    + '.hy-t th{color:var(--text-sub,#4A5E63);font-weight:600}.hy-t tr.h td{font-weight:800}'
    + '.hy-v{margin:6px 0 0;padding-left:20px;font-size:14px;line-height:1.55}.hy-v li{margin-bottom:8px}.hy-v b{display:block}.hy-v small{display:block;font-size:12.5px;color:var(--text-sub,#4A5E63)}'
    + '.hy-ai{min-width:0;max-width:100%}.hy-ai p{margin:0 0 10px;font-size:15.5px;line-height:1.7;overflow-wrap:anywhere;color:var(--text,#192D32)}.hy-ai p:last-child{margin-bottom:0}'
    + '.hy-ai ul,.hy-ai ol{margin:2px 0 10px;padding-left:18px;font-size:15px;line-height:1.68;color:var(--text,#192D32)}.hy-ai li{margin:0 0 6px;overflow-wrap:anywhere}.hy-ai b{font-weight:800}'
    + '.hy-a{white-space:normal;width:100%;max-width:100%;min-width:0;box-sizing:border-box}.hy-a .ac{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.hy-a .ac a,.hy-a .ac button{font:inherit;font-size:14px;font-weight:700;min-height:44px;padding:0 13px;border-radius:10px;border:1.5px solid var(--brand-line,#B8DDD0);color:var(--brand-strong,#096F55);background:var(--surface,#FFFFFF);text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}.hy-a .ac a.p{background:var(--brand,#087F60);color:#fff;border-color:var(--brand,#087F60)}.hy-a .ac a.p:hover{background:var(--brand-strong,#096F55)}'
    + '.hy-miss{margin:8px 0;padding:10px 12px;border-radius:10px;background:#FFFBEB;border-left:3.5px solid var(--warn,#B45309);font-size:14.5px;line-height:1.6;color:var(--text,#192D32)}'
    + '.hy-more{margin:2px 0 6px}.hy-more>summary{list-style:none;display:inline-flex;align-items:center;min-height:36px;font-size:13.5px;font-weight:800;color:var(--brand-strong,#096F55);cursor:pointer}.hy-more>summary::-webkit-details-marker{display:none}.hy-more>summary .c,.hy-more[open]>summary .o{display:none}.hy-more[open]>summary .c{display:inline}.hy-more[open]>summary{color:var(--text-sub,#4A5E63)}'
    + '.hy-ai .hy-lead{background:var(--brand-soft,#E5F5EF);border-left:3.5px solid var(--brand,#087F60);border-radius:10px;padding:12px 14px;margin:0 0 12px;overflow-wrap:anywhere}.hy-ai .hy-lead p{font-size:16.5px;font-weight:500;line-height:1.65;margin:0;color:var(--text,#192D32)}.hy-ai .hy-lead b{font-weight:800;color:var(--brand-strong,#096F55);font-size:1.04em}'
    + '.hy-ai .hy-section-title{margin:16px 0 8px;color:var(--text,#192D32);font-size:16.5px;line-height:1.45;font-weight:800;letter-spacing:-.02em}'
    + '.hy-ai .hy-explain{margin:14px 0;line-height:1.7}.hy-ai .hy-explain p,.hy-ai .hy-explain ul,.hy-ai .hy-explain ol{margin-bottom:10px}'
    + '.hy-ai .hy-evidence{margin:14px 0 10px;padding:10px 12px;background:var(--bg,#F7F9F8);border:1px solid var(--line,#E1E8E5);border-radius:10px}.hy-ai .hy-evidence .hy-m{font-size:13px;line-height:1.55;margin:0 0 6px}.hy-ai .hy-evidence .hy-m:last-child{margin:0}.hy-ai .hy-evidence a,.hy-ai .hy-m a{color:var(--brand-strong,#096F55);overflow-wrap:anywhere}'
    + '.hy-t2{margin:0;font-size:14px}.hy-t2 caption,.hy-calc-t caption{caption-side:top;text-align:left;font-size:14px;color:var(--text,#192D32);font-weight:800;padding:10px 12px 8px;background:var(--bg,#F7F9F8);border-bottom:1px solid var(--line,#E1E8E5)}'
    + '.hy-sort-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55);font-size:12px;font-weight:700;vertical-align:1px}'
    + '.hy-t2 thead th,.hy-mdtable thead th{background:var(--brand-soft,#E5F5EF);color:var(--brand-strong,#096F55);font-size:13px;font-weight:800;white-space:nowrap;border-bottom:1px solid var(--brand-line,#B8DDD0)}'
    + '.hy-t2 th[scope=row]{width:auto;color:var(--text,#192D32);font-weight:700;word-break:keep-all}'
    + '.hy-t2 td{font-weight:650;color:var(--text,#192D32);font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.hy-tw-x .hy-t2{min-width:340px}.hy-tw-x .hy-t2 th[scope=row]{min-width:86px;white-space:normal}'
    + '@media (min-width:1024px){.hy-t2 td,.hy-t2 thead th,.hy-mdtable thead th{white-space:normal;word-break:keep-all}.hy-tw-x .hy-t2{min-width:0}}'   // PC 1440px 에서는 칸 안에서 줄바꿈 — 가로로 밀지 않고 한눈에(대표 12/26 '세대수·준공 칸이 잘림'), 휴대폰은 그대로 가로 스크롤
    + '.hy-t2 tbody tr:nth-child(even),.hy-calc-t tbody tr:nth-child(even){background:var(--bg,#F7F9F8)}'
    + '.hy-tnote{padding:8px 12px;margin:0;border-top:1px solid var(--line,#E1E8E5);background:var(--surface,#FFFFFF)}'
    + '.hy-calc{margin:14px 0 16px;padding:14px;border:1px solid var(--line,#E1E8E5);border-radius:14px;min-width:0;box-sizing:border-box;background:var(--surface,#FFFFFF)}'
    + '.hy-calc h3{font-size:17.5px;font-weight:800;color:var(--text,#192D32);margin:0 0 10px}'
    + '.hy-calc .hy-inputs{grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));margin:8px 0 12px}'
    + '.hy-result{background:var(--brand-soft,#E5F5EF);border:1px solid var(--brand-line,#B8DDD0);border-radius:12px;padding:13px 14px;margin:12px 0;color:var(--brand-strong,#096F55);overflow-wrap:anywhere}'
    + '.hy-result span,.hy-result small{display:block;font-size:13px;font-weight:700;color:var(--brand-strong,#096F55)}'
    + '.hy-result strong{display:block;font-size:25px;line-height:1.35;letter-spacing:-.035em;font-weight:900;margin:4px 0;color:var(--text,#192D32);font-variant-numeric:tabular-nums}'
    + '.hy-calc-t th{font-weight:600;width:54%;color:var(--text-sub,#4A5E63);white-space:normal;word-break:keep-all}.hy-calc-t td{text-align:right;font-weight:700;color:var(--text,#192D32);white-space:nowrap}.hy-calc-t small{display:block;font-size:12.5px;color:var(--text-sub,#4A5E63);font-weight:400}'
    + '.hy-calc .hy-m{margin:8px 0 0}'
    + '.hy-und2{margin:10px 0 0;font-size:13px;line-height:1.6;color:var(--text-sub,#4A5E63);overflow-wrap:anywhere}.hy-und2 b{color:var(--text,#192D32);font-weight:700;margin-right:2px}'
    + '.hy-fixc{font:inherit;font-size:13px;line-height:1.4;color:var(--brand-strong,#096F55);background:var(--surface,#fff);border:1px dashed var(--brand-line,#B8DDD0);border-radius:8px;padding:8px 10px;margin:3px 0;min-height:44px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}.hy-fixc:focus-visible{outline:2px solid var(--brand,#087F60);outline-offset:2px}.hy-fixh{display:block;font-size:12px;color:var(--text-sub,#4A5E63);margin-top:2px}'
    + '.hy .ac a.hy-cond{white-space:nowrap;background:var(--brand-soft,#E5F5EF)}.hy .ac a.hy-cond.p{background:var(--brand,#087F60);color:#fff}'
    + '.hy{font-family:Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:var(--text,#192D32);font-variant-numeric:tabular-nums;letter-spacing:-.012em}'
    + '.hy h3{font-size:17px;line-height:1.45;font-weight:800;letter-spacing:-.025em;margin:0 0 10px;overflow-wrap:anywhere}'
    /* 접기·작은 줄·기간 고르기 단추(assets/trade-list.js FOLD_CSS 와 같은 규칙 — 길잡이 화면 공용) */
    + '.tl-sub{display:block;font-size:12px;font-weight:500;color:var(--text-sub,#4A5E63);white-space:nowrap;margin-top:1px}.hy-t2 th[scope=row] .tl-sub{font-weight:500}'
    + '.tl-fold{position:relative}.tl-fold-ck{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}.tl-fold-ck:not(:checked)~div tr.tl-fr{display:none!important}'
    + '.tl-fold-btn{display:inline-flex;align-items:center;min-height:40px;margin:6px 0 0;padding:0 12px;border-radius:10px;border:1.5px solid var(--brand-line,#B8DDD0);background:var(--surface,#fff);color:var(--brand-strong,#096F55);font-size:13.5px;font-weight:800;cursor:pointer;user-select:none}'
    + '.tl-fold-btn .c,.tl-fold-ck:checked~.tl-fold-btn .o{display:none}.tl-fold-ck:checked~.tl-fold-btn .c{display:inline}.tl-fold-ck:focus-visible~.tl-fold-btn{outline:2px solid var(--brand,#087F60);outline-offset:2px}'
    + '.tl-fold .hy-t2 thead th{white-space:normal;word-break:keep-all;vertical-align:bottom}'
    + '.hy-ai p.tl-note{margin:8px 0 0;font-size:13px;line-height:1.55;color:var(--text-sub,#4A5E63)}'
    + '.tl-pick{margin:10px 0 0}.tl-pick p{margin:0 0 6px;font-size:14px;font-weight:700;color:var(--text,#192D32)}.tl-pick .ac{display:flex;flex-wrap:wrap;gap:6px}.hy-a .tl-pick .ac{margin-top:0}'
    + '@media(max-width:420px){.hy-n{grid-template-columns:1fr}.hy-calc{padding:11px}.hy-calc .hy-inputs{grid-template-columns:1fr}.hy-result strong{font-size:22px}.hy-t2 th,.hy-t2 td,.hy-calc-t th,.hy-calc-t td{padding:8px 7px}.hy-ai p,.hy-ai ul,.hy-ai ol{font-size:15.5px}}';

  /** 그래프(막대) — 도구 값 그대로 숫자를 막대 옆에 적음(값을 반올림·변환하지 않음). 가장 큰 값을 100%로 */
  function chartsH(charts, e, ev) {
    if (!Array.isArray(charts) || !charts.length) return '';
    return charts.map(c => {
      const series = Array.isArray(c.series) ? c.series : [];
      if (!series.length) return '';
      const allVals = [].concat(...series.map(s => (s && Array.isArray(s.values) ? s.values : []))).filter(v => v != null);
      const mx = Math.max.apply(null, allVals.concat([0])) || 1;
      const blocks = series.map((s, si) => {
        const vals = s.values || [];
        const bars = c.x.map((x, i) => {
          const v = vals[i];
          const w = v == null ? 0 : Math.max(2, Math.round(v / mx * 100));
          return `<li><span class="x">${e(x)}</span><span class="b"><i style="width:${w}%"></i></span><span class="v">${v == null ? '-' : e(v.toLocaleString('ko-KR'))}${v == null ? '' : e(c.unit || '')}</span></li>`;
        }).join('');
        const sub = series.length > 1 && s.name ? `<p class="hy-chart-s">${e(s.name)}</p>` : '';
        return `${sub}<ol class="hy-bars${si > 0 ? ' hy-bars-alt' : ''}">${bars}</ol>`;
      }).join('');
      const chEv = ev || (c.asOf ? { asOf: c.asOf, assume: '', src: '집예보 공개 자료' } : null);
      return `<figure class="hy-chart" role="group" aria-label="${e(c.cap)}"><figcaption>${e(c.cap)} ${evBtnH(chEv, c.cap, e)}</figcaption>${blocks}${c.asOf ? `<p class="hy-m">${e(c.asOf)}</p>` : ''}</figure>`;
    }).join('');
  }

  /** 구조(S) → AI 답 본문 HTML(말풍선 틀·단추 줄은 assistant-hybrid 가 붙임) */
  /* 대표 12/23 22:46: 첫 문단(결론)도 AI 답 본문 그대로 — 따로 상자(hy-lead)로 꾸미지 않음 */
  function body(S, h) {
    const e = h.esc, href = h.href || (x => x);
    const ev = (S.asOf.length || S.sources.length || S.assume.length) ? {
      asOf: S.asOf.join(' · '),
      assume: S.assume.join(' · '),
      src: S.sources.map(x => x.t).join(' · ')
    } : null;
    const missH = S.miss.length ? `<p class="hy-miss">${S.miss.map(x => md(x, e).replace(/^<p>|<\/p>$/g, '')).join('<br>')}</p>` : '';
    const metaH = (S.asOf.length ? `<p class="hy-m"><b>기준</b> ${S.asOf.map(e).join(' · ')}</p>` : '') + (S.assume.length ? `<p class="hy-m"><b>가정</b> ${S.assume.map(e).join(' · ')}</p>` : '') + (S.sources.length ? `<p class="hy-m"><b>근거</b> ${S.sources.map(x => x.url ? `<a href="${e(x.url)}" target="_blank" rel="noopener">${e(x.t)}</a>` : e(x.t)).join(' · ')}</p>` : '');
    const rest0 = S.body.map(x => md(x, e)).join(''), rest = rest0.replace(/<[^>]*>/g, '').trim() ? rest0 : '';   // 비어 있는 설명 칸은 만들지 않음
    return `<div class="hy-ai">${S.conclusion ? md(S.conclusion, e) : ''}${kpisH(S.kpis, e, ev)}${missH}${calcViewsH(S.calc, e, ev)}${S.tables.map(t => tblH(t, e, href, ev)).join('')}${tradeTablesH(S.tradeTables, e, href, ev)}${chartsH(S.charts, e, ev)}${rest ? `<div class="hy-explain">${rest}</div>` : ''}${metaH ? `<div class="hy-evidence">${metaH}</div>` : ''}${S.ask ? md(S.ask, e) : ''}</div>`;
  }
  const CHART_CSS = '.hy-chart{margin:12px 0 8px;padding:12px;border:1px solid var(--line,#E1E8E5);border-radius:12px;background:var(--surface,#FFFFFF)}.hy-chart figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13.5px;font-weight:800;color:var(--text,#192D32);margin:0 0 8px}.hy-chart-s{margin:8px 0 4px;font-size:12.5px;font-weight:700;color:var(--text-sub,#4A5E63)}.hy-bars{list-style:none;margin:0;padding:0;display:grid;gap:5px}.hy-bars li{display:grid;grid-template-columns:46px 1fr auto;align-items:center;gap:8px;font-size:13px;font-variant-numeric:tabular-nums}.hy-bars .b{height:10px;background:var(--surface-muted,#F1F5F3);border-radius:999px;overflow:hidden}.hy-bars .b i{display:block;height:100%;background:var(--brand,#087F60);border-radius:999px}.hy-bars.hy-bars-alt .b i{background:var(--brand-strong,#096F55)}.hy-bars .v{font-weight:700;min-width:52px;text-align:right;color:var(--text,#192D32)}';
  const API = { body, md, tblH, tradeTablesH, calcViewsH, chartsH, kpisH, CSS: CSS + CHART_CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ANSWER_VIEW = API;
})(typeof window !== 'undefined' ? window : globalThis);
