/* 집예보 AI 답 화면(디자인) — 대표 12/22 22:08 '디자인을 바꿔도 수치·통계·계산 결과는 변하지 않게'
   assets/answer-schema.js 가 만든 구조(S)를 HTML 로만 바꿔요. 디자인 담당(제미나이)은 이 파일(글 모양·배치·CSS)만 고쳐요 — 계약: docs/answer-contract.md
   지켜야 할 것: ① S 안의 숫자·글을 바꾸거나 계산·반올림·새로 만들지 않기(모든 칸 e() 로 그대로) ② 계산표·비교표·그래프 숫자는 하나도 빠짐없이 화면에
     ③ 도구 자료(계산·표·그래프·기준·근거)를 지우거나 접지 않기(#440 기본 공개) — 어기면 tools/answer-contract-test.js 가 실패해요.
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
      const restPairs = from => (line.slice(from).replace(/[0-9]\*+/g, '').match(/\*\*/g) || []).length;
      while (i < line.length) {
        if (line[i] !== '*') { out += line[i++]; continue; }
        let j = i; while (line[j] === '*') j++;
        const k = j - i, dig = /[0-9]/.test(line[i - 1] || '');
        if (dig) {
          let m = k;
          if (open && k >= 3) m = k - 2;
          else if (open && k === 2 && restPairs(j) % 2 === 0) m = 0;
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
          out.push(`<div class="hy-tw" tabindex="0" role="region" aria-label="답변 표"><table class="hy-t hy-t2 hy-mdtable"><thead><tr>${head.map(c=>`<th scope="col">${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((c,k)=>k===0?`<th scope="row">${inl(c)}</th>`:`<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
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

  function tblH(T, e, href) {
    if (!T || !Array.isArray(T.rows) || !T.rows.length) return '';
    /* 첫 칸(단지·건물 이름)에 상세 화면 주소가 있으면 누르면 바로 그 개요로(대표 12/17 13:07) — 사이트 안 상대 주소만 */
    const H = Array.isArray(T.hrefs) ? T.hrefs : [], go = (c, k) => { const u = String(H[k] || ''); return u && /^[a-z][a-z0-9_%.\/-]*\/(\?[^"<>\s]*)?$/i.test(u) ? `<a class="hy-tgo" href="${e(href ? href(u) : u)}" data-track="asst_tbl_go">${e(c)} ›</a>` : e(c); };
    return `<div class="hy-tw" tabindex="0" role="region" aria-label="${e(T.cap || '비교 표')}"><table class="hy-t hy-t2">${T.cap ? `<caption>${e(T.cap)}</caption>` : ''}${T.head ? `<thead><tr>${T.head.map(x => `<th scope="col">${e(x)}</th>`).join('')}</tr></thead>` : ''}<tbody>${T.rows.map((r, k) => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${go(c, k)}</th>` : `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>${T.note ? `<p class="hy-m">${e(T.note)}</p>` : ''}</div>`;
  }

  function tradeTablesH(groups, e, href) {
    if (!Array.isArray(groups)) return '';
    return groups.map(g => {
      const u = String(g.href || '');
      const more = /^villa\/trades\/\?g=\d{5}&d=[^"<>&\s]+&from=\d{8}&to=\d{8}$/.test(u) || /^trades\/\?k=[a-z]{3,8}&g=\d{5}(&gu=[^"<>&\s]+)?(&d=[^"<>&\s]+)?(&n=[^"<>&\s]+)?(&a=\d{0,3}-\d{0,3})?(&from=\d{8})?(&to=\d{8})?$/.test(u) ?
        `<div class="ac"><a class="p" href="${e(href(u))}" data-track="asst_trade_all">${e(g.label)} ›</a></div>` : '';
      return '<div class="hy-trades">' + (g.rows && g.rows.length ? tblH(g, e, href) : `<p><b>${e(g.cap)}</b></p><p class="hy-m">${e(g.note)}</p>`) + more + '</div>';
    }).join('');
  }



  function calcViewsH(views,e) {
    if (!Array.isArray(views)) return '';
    const valid = x => x && typeof x.label === 'string' && (typeof x.value === 'string' || typeof x.value === 'number');
    const grid = a => (Array.isArray(a) ? a : []).filter(valid).map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd>${x.note ? `<small>${e(x.note)}</small>` : ''}</div>`).join('');
    return views.filter(v => v && v.title).map(v => {
      const inputs = grid(v.inputs), rows = (Array.isArray(v.rows) ? v.rows : []).filter(valid), result = valid(v.result) ? v.result : null;
      return `<section class="hy-calc"><h3>${e(v.title)}</h3>${inputs ? `<dl class="hy-n hy-inputs">${inputs}</dl>` : ''}${result ? `<div class="hy-result"><span>${e(result.label)}</span><strong>${e(result.value)}</strong>${result.note ? `<small>${e(result.note)}</small>` : ''}</div>` : ''}${rows.length ? `<div class="hy-tw" tabindex="0" role="region" aria-label="계산 과정"><table class="hy-t hy-calc-t"><caption>계산 과정</caption><tbody>${rows.map(x=>`<tr><th scope="row">${e(x.label)}${x.note ? `<small>${e(x.note)}</small>` : ''}</th><td>${e(x.value)}</td></tr>`).join('')}</tbody></table></div>` : ''}${Array.isArray(v.assume) && v.assume.length ? `<p class="hy-m"><b>계산 가정</b> ${v.assume.map(e).join(' · ')}</p>` : ''}${v.asOf ? `<p class="hy-m"><b>계산 기준</b> ${e(v.asOf)}</p>` : ''}</section>`;
    }).join('');
  }

  const CSS = '.hy .k{display:inline-block;font-size:12px;font-weight:800;border-radius:6px;padding:1px 7px;margin-bottom:6px;background:#EEEDFB;color:#3730A3}'
    + '.hy-ref{margin:8px 0 0;font-size:14px;line-height:1.6;color:#444}.hy-ref .k{display:inline-block;margin:0 6px 2px 0;padding:1px 7px;border-radius:9px;background:#eef1f4;color:#4a5560;font-size:12px;font-weight:700;vertical-align:1px}'
    + '.hy.und ul{margin:4px 0 2px;padding-left:18px;font-size:14px;line-height:1.55}.hy-m{margin:6px 0 0;font-size:12.5px;line-height:1.5;color:#4E5968;overflow-wrap:anywhere}.hy-m b{color:#191F28;margin-right:3px}'
    + '.hy-n{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 4px}.hy-n div{background:#F7F8FA;border-radius:10px;padding:8px 10px;min-width:0}.hy-n dt{font-size:12.5px;color:#4E5968}.hy-n dd{margin:2px 0 0;font-size:15.5px;font-weight:800;overflow-wrap:anywhere}.hy-n small{display:block;font-size:11.5px;font-weight:500;color:#6B7684;line-height:1.4;margin-top:2px}'
    + '.hy-ch{background:#FFF7E6;border-radius:10px;padding:8px 10px;font-size:13px;line-height:1.55;margin:6px 0}'
    + '.hy-wls{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}.hy-wl{display:block;border:1px solid #E5E8EB;border-radius:12px;padding:10px 12px;text-decoration:none;color:#191F28}.hy-wl b{display:block;font-size:15px}.hy-wl small{display:block;font-size:12.5px;color:#6B7684;margin-top:2px;word-break:keep-all}.hy-wp{display:block;font-weight:800;color:#3730A3;margin-top:2px}.hy-wo{display:block;font-size:13px;font-weight:800;color:#3730A3;margin-top:6px}.hy-wait{color:#4E5968;font-size:14px;margin:6px 0 0}'
    + '.hy-tgo{color:#3730A3;font-weight:800;text-decoration:none;display:inline-block;min-height:32px;padding:4px 0}.hy-tgo:hover{text-decoration:underline}'
    + '.hy-tw{overflow-x:auto;margin-top:8px}.hy-t{width:100%;border-collapse:collapse;font-size:13.5px}.hy-t th,.hy-t td{padding:6px 6px;border-bottom:1px solid #EEF0F3;text-align:left;vertical-align:top;overflow-wrap:anywhere}.hy-t th{color:#4E5968;font-weight:600;width:34%}.hy-t tr.h td{font-weight:800}'
    + '.hy-v{margin:6px 0 0;padding-left:20px;font-size:14px;line-height:1.55}.hy-v li{margin-bottom:8px}.hy-v b{display:block}.hy-v small{display:block;font-size:12px;color:#6B7684}'
    + '.hy-ai p{margin:0 0 8px;font-size:15px;line-height:1.65;overflow-wrap:anywhere}.hy-ai p:last-child{margin-bottom:0}'
    + '.hy-ai ul,.hy-ai ol{margin:2px 0 8px;padding-left:18px;font-size:14.5px;line-height:1.6}.hy-ai li{margin:0 0 4px;overflow-wrap:anywhere}.hy-ai b{font-weight:800}'
    + '.hy-a{white-space:normal;width:100%;box-sizing:border-box}.hy-a .ac{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.hy-a .ac a,.hy-a .ac button{font:inherit;font-size:13.5px;font-weight:800;min-height:40px;padding:0 12px;border-radius:10px;border:1.5px solid #D4D1F5;color:#3730A3;background:#fff;text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}.hy-a .ac a.p{background:#4338CA;color:#fff;border-color:#4338CA}'
    + '.hy-miss{margin:6px 0;padding:8px 10px;border-radius:10px;background:#FFF7E6;font-size:14.5px;line-height:1.55;color:#191F28}'
    + '.hy-more{margin:2px 0 6px}.hy-more>summary{list-style:none;display:inline-flex;align-items:center;min-height:36px;font-size:13.5px;font-weight:800;color:#3730A3;cursor:pointer}.hy-more>summary::-webkit-details-marker{display:none}.hy-more>summary .c,.hy-more[open]>summary .o{display:none}.hy-more[open]>summary .c{display:inline}.hy-more[open]>summary{color:#4E5968}'
    + '.hy-ai .hy-lead{background:#F4F3FF;border-left:3px solid #4338CA;border-radius:8px;padding:12px 14px;margin:0 0 12px;overflow-wrap:anywhere}.hy-ai .hy-lead p{font-size:16px;line-height:1.65}.hy-ai .hy-lead b{font-weight:800;color:#3730A3}.hy-ai .hy-explain{margin:14px 0;line-height:1.65}.hy-ai .hy-explain p,.hy-ai .hy-explain ul,.hy-ai .hy-explain ol{margin-bottom:10px}.hy-ai .hy-evidence{margin:14px 0 10px;padding:10px 12px;background:#F7F8FA;border-radius:8px}.hy-ai .hy-evidence .hy-m{font-size:13px;line-height:1.55;margin:0 0 6px}.hy-ai .hy-evidence .hy-m:last-child{margin:0}.hy-ai .hy-evidence a{overflow-wrap:anywhere}'
    + '.hy-t2{margin:4px 0 6px;font-size:14px}.hy-t2 caption{caption-side:top;text-align:left;font-size:12.5px;color:#4E5968;padding:0 0 4px}.hy-t2 thead th{font-size:12.5px;color:#4E5968;font-weight:700;border-bottom:1.5px solid #E5E8EB}.hy-t2 td{font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.hy-t2 th[scope=row]{width:auto;color:#191F28;font-weight:700}'
    + '.hy-und2{margin:10px 0 0;font-size:12.5px;line-height:1.5;color:#4E5968;overflow-wrap:anywhere}.hy-und2 b{color:#191F28;font-weight:700;margin-right:2px}'
    + '.hy .ac a.hy-cond{white-space:nowrap;background:#F4F3FF}.hy .ac a.hy-cond.p{background:#4338CA}'
    + '@media(max-width:420px){.hy-n{grid-template-columns:1fr}}'
    + '.hy{font-family:Pretendard,"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:#191F28;font-variant-numeric:tabular-nums;letter-spacing:-.012em}.hy h3{font-size:17px;line-height:1.45;font-weight:700;letter-spacing:-.025em;margin:0 0 10px;overflow-wrap:anywhere}.hy-ai p,.hy-ai ul,.hy-ai ol{font-size:16px;line-height:1.75;font-weight:400;color:#191F28}.hy-ai p{margin:0 0 12px}.hy-ai li{margin-bottom:6px}.hy-ai .hy-lead{padding:12px 14px;background:#F4F3FF;color:#191F28;border-left:3px solid #4338CA}.hy-ai .hy-lead p{font-size:17px;font-weight:500;line-height:1.65;margin:0}.hy-ai .hy-lead b{font-size:1.06em;color:#332B92;font-weight:750}.hy-ai .hy-section-title{margin:16px 0 8px;color:#191F28;font-size:17px;line-height:1.5;font-weight:750}.hy-ai .hy-miss{background:#FFF7E6;color:#493000;border-left:3px solid #B45309;font-size:15px;line-height:1.6}.hy-ai .hy-evidence .hy-m,.hy-ai .hy-m,.hy-m{font-size:13px;color:#4E5968;line-height:1.55}.hy-ai .hy-m a{color:#3730A3}.hy-n{grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));gap:8px}.hy-n div{padding:12px;background:#F7F8FA;border:1px solid #E9EBF0;min-width:0}.hy-n dt{font-size:13px;font-weight:500;color:#4E5968}.hy-n dd{font-size:19px;font-weight:750;color:#191F28;line-height:1.4;letter-spacing:-.025em}.hy-n small{font-size:13px;color:#4E5968}.hy-tw{max-width:100%;min-width:0;overflow-x:auto;overscroll-behavior-inline:contain}.hy-tw:focus-visible{outline:2px solid #4338CA;outline-offset:2px}.hy-t2,.hy-calc-t{font-size:14px;line-height:1.55}.hy-t2 caption,.hy-calc-t caption{font-size:15px;color:#191F28;font-weight:700;text-align:left;padding:0 0 8px}.hy-t2 thead th,.hy-mdtable thead th{background:#F4F3FF;color:#3730A3;font-size:13px;white-space:normal}.hy-t2 th,.hy-t2 td,.hy-calc-t th,.hy-calc-t td{padding:10px 8px;overflow-wrap:anywhere;white-space:normal;word-break:keep-all}.hy-t2 td{font-weight:650;color:#191F28}.hy-t2 tbody tr:nth-child(even),.hy-calc-t tbody tr:nth-child(even){background:#F7F8FA}.hy-calc{margin:16px 0 18px;padding:14px;border:1px solid #DDE0EA;border-radius:14px;min-width:0;box-sizing:border-box;background:#fff}.hy-calc h3{font-size:18px;font-weight:750;color:#191F28;margin:0 0 10px}.hy-calc .hy-inputs{grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));margin:8px 0 12px}.hy-result{background:#EEEDFB;border:1px solid #D8D3F7;border-radius:12px;padding:14px;margin:12px 0;color:#332B92;overflow-wrap:anywhere}.hy-result span,.hy-result small{display:block;font-size:13px;font-weight:600}.hy-result strong{display:block;font-size:26px;line-height:1.35;letter-spacing:-.035em;font-weight:800;margin:4px 0}.hy-calc-t th{font-weight:500;width:54%;color:#4E5968}.hy-calc-t td{text-align:right;font-weight:700;color:#191F28}.hy-calc-t small{display:block;font-size:12px;color:#4E5968;font-weight:400}.hy-calc .hy-m{margin:8px 0 0}.hy-a .ac a,.hy-a .ac button{font-size:14px;font-weight:650;min-height:44px}.hy-und2{font-size:13px;line-height:1.6}@media(max-width:420px){.hy-calc{padding:10px}.hy-calc .hy-inputs{grid-template-columns:1fr}.hy-result strong{font-size:23px}.hy-t2 th,.hy-t2 td,.hy-calc-t th,.hy-calc-t td{padding:8px 6px}.hy-ai p,.hy-ai ul,.hy-ai ol{font-size:16px}}';
  /** 그래프(막대) — 도구 값 그대로 숫자를 막대 옆에 적음(값을 반올림·변환하지 않음). 가장 큰 값을 100%로 */
  function chartsH(charts, e) {
    if (!Array.isArray(charts) || !charts.length) return '';
    return charts.map(c => {
      const s = c.series[0], vals = s.values, mx = Math.max.apply(null, vals.filter(v => v != null).concat([0])) || 1;
      const bars = c.x.map((x, i) => { const v = vals[i]; const w = v == null ? 0 : Math.max(2, Math.round(v / mx * 100)); return `<li><span class="x">${e(x)}</span><span class="b"><i style="width:${w}%"></i></span><span class="v">${v == null ? '-' : e(v.toLocaleString('ko-KR'))}${v == null ? '' : e(c.unit || '')}</span></li>`; }).join('');
      return `<figure class="hy-chart" role="group" aria-label="${e(c.cap)}"><figcaption>${e(c.cap)}</figcaption><ol class="hy-bars">${bars}</ol>${c.asOf ? `<p class="hy-m">${e(c.asOf)}</p>` : ''}</figure>`;
    }).join('');
  }
  /** 구조(S) → AI 답 본문 HTML(말풍선 틀·단추 줄은 assistant-hybrid 가 붙임) */
  function body(S, h) {
    const e = h.esc, href = h.href || (x => x);
    const missH = S.miss.length ? `<p class="hy-miss">${S.miss.map(x => md(x, e).replace(/^<p>|<\/p>$/g, '')).join('<br>')}</p>` : '';
    const metaH = (S.asOf.length ? `<p class="hy-m"><b>기준</b> ${S.asOf.map(e).join(' · ')}</p>` : '') + (S.assume.length ? `<p class="hy-m"><b>가정</b> ${S.assume.map(e).join(' · ')}</p>` : '') + (S.sources.length ? `<p class="hy-m"><b>근거</b> ${S.sources.map(x => x.url ? `<a href="${e(x.url)}" target="_blank" rel="noopener">${e(x.t)}</a>` : e(x.t)).join(' · ')}</p>` : '');
    const rest0 = S.body.map(x => md(x, e)).join(''), rest = rest0.replace(/<[^>]*>/g, '').trim() ? rest0 : '';   // 비어 있는 설명 칸은 만들지 않음
    return `<div class="hy-ai">${S.conclusion ? `<div class="hy-lead">${md(S.conclusion, e)}</div>` : ''}${missH}${calcViewsH(S.calc, e)}${S.tables.map(t => tblH(t, e, href)).join('')}${tradeTablesH(S.tradeTables, e, href)}${chartsH(S.charts, e)}${rest ? `<div class="hy-explain">${rest}</div>` : ''}${metaH ? `<div class="hy-evidence">${metaH}</div>` : ''}${S.ask ? md(S.ask, e) : ''}</div>`;
  }
  const CHART_CSS = '.hy-chart{margin:10px 0 6px}.hy-chart figcaption{font-size:12.5px;color:#4E5968;margin:0 0 6px}.hy-bars{list-style:none;margin:0;padding:0;display:grid;gap:4px}.hy-bars li{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:8px;font-size:13px;font-variant-numeric:tabular-nums}.hy-bars .b{height:10px;background:#EEF0F3;border-radius:5px;overflow:hidden}.hy-bars .b i{display:block;height:100%;background:#4338CA;border-radius:5px}.hy-bars .v{font-weight:700;min-width:48px;text-align:right}';
  const API = { body, md, tblH, tradeTablesH, calcViewsH, chartsH, CSS: CSS + CHART_CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ANSWER_VIEW = API;
})(typeof window !== 'undefined' ? window : globalThis);
