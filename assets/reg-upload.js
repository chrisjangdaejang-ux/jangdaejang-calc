/* 내가 뗀 등기부 올리기(무료) — 전세 안전 점검(jeonse/safety/)·내 전셋집 지킴이(jeonse/guard/)가 함께 써요.
   사용자가 인터넷등기소에서 직접 뗀 등기사항증명서 PDF를 이 기기 안에서만 읽어요(pdf.js, assets/vendor/pdfjs — 고를 때만 불러옴).
   파일·글자·이름은 집예보 서버를 포함해 어디에도 보내지 않고, 저장하지도 않아요(화면을 닫으면 사라져요). 분석은 assets/guard-core.js parseText·parseReg·regReport.
   JDJ_REGUP.mount(el, { base, dep: () => 보증금(만원), price: () => 집값(만원), brand: {…}|() => {…}, print, onReg(reg), onResult(sum) })  — 결과 진단은 assets/diag.js 로 el 안에 그려요. */
(function (root) {
  'use strict';
  const G = root.JDJ_GUARD, DG = root.JDJ_DIAG;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `.ru{border:1.5px solid var(--line,#E5E8EB);border-radius:16px;background:#fff;padding:16px;margin:14px 0}
.ru h3{margin:0 0 4px;font-size:18px}.ru .ru-free{display:inline-block;font-size:12.5px;font-weight:800;color:#0E7A4F;background:#E7F6EF;border-radius:999px;padding:2px 8px;margin-left:6px;vertical-align:2px}
.ru p{margin:6px 0;font-size:14.5px;line-height:1.6;word-break:keep-all}.ru .ru-priv{background:#F2F4F6;border-radius:12px;padding:10px 12px;font-size:14px;color:#333D4B}
.ru details{margin:10px 0;border:1px solid var(--line,#E5E8EB);border-radius:12px;padding:0 12px}.ru summary{cursor:pointer;font-weight:800;min-height:46px;display:flex;align-items:center;font-size:15px}
.ru ol{margin:4px 0 12px;padding-left:22px;font-size:14.5px;line-height:1.65}.ru ol li{margin:2px 0;word-break:keep-all}
.ru .ru-pick{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border-radius:14px;background:var(--blue,#4338CA);color:#fff;font:inherit;font-size:16.5px;font-weight:800;cursor:pointer;border:0;box-sizing:border-box}
.ru .ru-drop{border:2px dashed #A5B4FC;border-radius:16px;padding:12px;text-align:center;background:#F8FAFF}
.ru.drag .ru-drop,.ru .ru-drop:focus-within{outline:3px solid #4338CA;background:#EEF2FF}
.ru .ru-drop p{margin:0 0 10px}.ru .ru-review{white-space:pre-wrap;overflow-wrap:anywhere;max-height:16em;overflow:auto;font:inherit}
.ru .ru-pick input{position:absolute;width:1px;height:1px;opacity:0}.ru .ru-msg{font-size:14.5px;margin:8px 0 0;min-height:1em}.ru .ru-msg.err{color:#B42318}.ru .ru-msg.ok{color:#0E7A4F}
.ru .ru-res{margin-top:12px}.ru .ru-src{font-size:13px;color:#6B7684}
.ez{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0;background:#fff}.ez h3{margin:0 0 8px;font-size:18px}.ez h3 small,.ez h4 small{font-weight:600;color:#6B7684;font-size:13px;margin-left:4px}
.ez h4{margin:12px 0 6px;font-size:16px}.ez-part p{margin:4px 0;font-size:14.5px;line-height:1.6}.ez-rows{list-style:none;margin:0;padding:0}.ez-rows li{display:flex;gap:10px;padding:10px 0;border-top:1px solid #F0F1F3}
.ez-rows li.ez-off{opacity:.62}.ez-rows li.ez-off b{text-decoration:line-through}.ez-no{flex:none;min-width:34px;height:26px;border-radius:8px;background:#F2F4F6;font-size:13px;font-weight:800;display:flex;align-items:center;justify-content:center}
.ez-rows b{font-size:15px}.ez-rows p{margin:3px 0 0;font-size:14.5px;line-height:1.6;color:#333D4B;word-break:keep-all}.ez-tag{display:inline-block;font-size:12.5px;font-weight:800;border-radius:999px;padding:1px 8px;margin-left:4px;vertical-align:1px}
.ez-none{color:#4E5968;font-size:14.5px}.ez-src{font-size:12.5px;color:#6B7684;line-height:1.6;margin:10px 0 0}.ez-brand{display:flex;gap:10px;align-items:center;border-bottom:1px solid #F0F1F3;padding:0 0 10px;margin:0 0 10px}.ez-brand small{display:block;color:#6B7684;font-size:12.5px}.ez-brand img{border-radius:8px;object-fit:cover}
.sim{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0;background:#FBFBFC}.sim h3{margin:0 0 4px;font-size:18px}.sim .g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}@media(max-width:560px){.sim .g{grid-template-columns:1fr}}
.sim label{font-size:13.5px;font-weight:700;display:block;margin-bottom:3px}.sim input{width:100%;font:inherit;font-size:16px;min-height:46px;border:1px solid var(--line,#E5E8EB);border-radius:12px;padding:0 10px;box-sizing:border-box}
.sim .out{font-size:15.5px;line-height:1.65;background:#fff;border-radius:12px;padding:10px 12px;border:1px solid #F0F1F3}.sim .out b{font-size:17px}.sim small{color:#6B7684;font-size:12.5px;line-height:1.55;display:block}
.tk{border:1px solid var(--line,#E5E8EB);border-radius:16px;padding:14px;margin:14px 0}.tk h3{margin:0 0 6px;font-size:18px}.tk ol{margin:0;padding-left:20px;font-size:14.5px;line-height:1.65}.tk li{margin:6px 0;word-break:keep-all}.tk small{color:#6B7684;font-size:12.5px;display:block;margin-top:6px}`;
  function style() { if (document.getElementById('ruCss')) return; const s = document.createElement('style'); s.id = 'ruCss'; s.textContent = CSS; document.head.appendChild(s); }

  /** 인터넷등기소에서 등기부(열람) PDF 받는 순서 — 2026-11-27 공개 안내글 기준(공식 화면 이름이 조금 다를 수 있어요) */
  const GET_STEPS = [
    '대법원 인터넷등기소(www.iros.go.kr)에 들어가 로그인해요.',
    '[등기열람/발급] → [부동산] → [열람하기]를 눌러요.',
    '주소로 집을 찾고, 아파트·빌라처럼 호수가 있는 집은 동·호수까지 정확히 골라요.',
    "'말소사항 포함'으로 고르면 지워진 기록까지 보여서 더 정확해요.",
    '열람 수수료 1,100원(2026년 11월 23일부터)을 결제해요. 이 돈은 법원에 내는 수수료이고 집예보와는 상관없어요.',
    '열람 화면에서 [저장](또는 [인쇄] → PDF로 저장)을 눌러 PDF 파일로 저장해요.',
    '아래 [등기부 PDF 고르기]를 눌러 저장한 파일을 골라요.'
  ];

  let LIB = null;
  function pdfjs(base) {
    return LIB || (LIB = import(base + 'assets/vendor/pdfjs/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = base + 'assets/vendor/pdfjs/pdf.worker.min.mjs'; return m; }).catch(e => { LIB = null; throw e; }));
  }
  /** PDF → 줄 글자(같은 높이의 글자를 왼쪽부터 이어 붙임) */
  async function pdfText(buf, base) {
    const m = await pdfjs(base);
    const doc = await m.getDocument({ data: buf, cMapUrl: base + 'assets/vendor/pdfjs/cmaps/', cMapPacked: true, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
    const lines = [];
    for (let p = 1; p <= Math.min(doc.numPages, 40); p++) {
      const tc = await (await doc.getPage(p)).getTextContent(), rows = [];
      tc.items.forEach(it => { if (!it.str) return; const y = it.transform[5], x = it.transform[4]; let r = rows.find(z => Math.abs(z.y - y) < 2.5); if (!r) rows.push(r = { y: y, a: [] }); r.a.push({ x: x, s: it.str }); });
      rows.sort((a, b) => b.y - a.y).forEach(r => lines.push(r.a.sort((a, b) => a.x - b.x).map(z => z.s).join(' ')));
    }
    try { doc.destroy(); } catch (e) {}
    return lines.join('\n');
  }

  function mount(el, opt) {
    if (!el || !G) return;
    opt = opt || {}; style();
    const base = opt.base || '';
    el.innerHTML = `<section class="ru" aria-labelledby="ruT">
      <h3 id="ruT">내가 뗀 등기부 올리기<span class="ru-free">무료</span></h3>
      <p>인터넷등기소에서 직접 뗀 등기부 PDF나 사진을 고르면 집주인·근저당·압류·경매·신탁 같은 위험 신호를 쉬운 말로 정리하고, <b>선순위 채권</b> 칸도 채울 수 있어요.</p>
      <p class="ru-priv"><span aria-hidden="true">🔒</span> <b>파일은 이 기기 안에서만 읽어요.</b> 파일·이름·주민번호는 집예보 서버를 포함해 어디에도 보내지 않고 저장하지도 않아요. 화면을 닫으면 사라져요.</p>
      <details><summary>등기부 PDF 받는 방법(열람 수수료 1,100원)</summary><ol>${GET_STEPS.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <p class="ru-src">메뉴 이름은 2026년 11월 27일 공개 안내글로 정리했어요. 인터넷등기소 화면이 바뀌면 이름이 조금 다를 수 있어요. <a href="https://www.iros.go.kr/" target="_blank" rel="noopener">인터넷등기소 열기 ↗</a></p></details>
      <div class="ru-drop">
        <p><b>등기부 한 건을 여기에 끌어다 놓으세요</b><br>PDF 1개 또는 JPG·PNG 사진 최대 12장<br>파일당 15MB · 합계 60MB · 사진은 파일명 순서로 읽어요.</p>
        <label class="ru-pick" data-track="regup_pick"><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" data-ru-file><span aria-hidden="true">📄</span> 등기부 PDF·사진 고르기</label>
      </div>
      <p class="ru-msg" data-ru-msg aria-live="polite"></p>
      <div class="ru-res" data-ru-res></div>
    </section>`;
    const msg = (t, c) => { const m = el.querySelector('[data-ru-msg]'); m.className = 'ru-msg' + (c ? ' ' + c : ''); m.textContent = t || ''; };
    const inp = el.querySelector('[data-ru-file]');
    const section = el.querySelector('.ru'), result = el.querySelector('[data-ru-res]');
    let busy = false;
    const fileDrag = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    section.addEventListener('dragover', e => {
      if (!fileDrag(e)) return;
      e.preventDefault(); e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
      section.classList.add('drag');
    });
    section.addEventListener('dragleave', e => { if (!section.contains(e.relatedTarget)) section.classList.remove('drag'); });
    section.addEventListener('drop', e => {
      section.classList.remove('drag');
      if (!fileDrag(e)) return;
      e.preventDefault(); e.stopPropagation(); read(Array.from(e.dataTransfer.files));
    });
    inp.addEventListener('change', () => {
      const files = Array.from(inp.files); inp.value = '';
      if (files.length) read(files);
    });
    const fail = t => msg(t, 'err');
    async function read(files) {
      if (busy) return;
      result.replaceChildren();
      const pdf = f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
      const photo = f => /\.(jpe?g|png)$/i.test(f.name) || /^image\/(jpeg|png)$/.test(f.type);
      if (!files.length || files.some(f=>!pdf(f) && !photo(f))) return fail('PDF 또는 JPG·PNG 사진을 골라 주세요.');
      if (files.some(pdf) && files.length !== 1) return fail('PDF는 한 번에 한 개씩, 사진과 따로 골라 주세요.');
      if (files.length > 12 || files.some(f=>!f.size || f.size > 15*1048576) || files.reduce((v,f)=>v+f.size,0)>60*1048576)
        return fail('빈 파일은 제외하고 파일당 15MB, 합계 60MB, 사진 12장 이내로 골라 주세요.');
      busy = inp.disabled = true;
      const photos = !pdf(files[0]), D = root.JDJ_DOCREAD;
      try {
        if (!photos) {
          msg('이 기기에서 등기부를 읽는 중이에요…');
          const text = await pdfText(new Uint8Array(await files[0].arrayBuffer()),base);
          const reg = G.parseText(text);
          if (!reg.ok) return fail(text.replace(/\s/g,'').length < 30 ? '글자가 없는 스캔 PDF예요. 각 쪽을 JPG·PNG 사진으로 고르거나 글자가 있는 원본 PDF를 선택해 주세요.' : '등기부 모양을 찾지 못했어요. 등기사항증명서 PDF인지 확인해 주세요.');
          return show(reg);
        }
        if (!D) return fail('사진 읽기 도구를 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.');
        // KakaoTalk_날짜.jpg가 KakaoTalk_날짜_01.jpg보다 먼저 오도록 확장자를 빼고 정렬한다.
        const stem = f => f.name.replace(/\.[^.]*$/, '');
        files.sort((a,b)=>stem(a).localeCompare(stem(b),'ko',{numeric:true}));
        const pages = [], weak = [];
        for (const [i,f] of files.entries()) {
          const label = '사진 '+(i+1)+'/'+files.length+'장';
          msg(label+'을 읽고 있어요…');
          const c = await D.imageCanvas(f,D.LIM.side);
          try {
            const r = await D.ocr(c,base,(v,stage)=>msg(label+(stage==='load'?' · 한국어 인식 준비 중':' · 글자 인식 '+Math.round(v*100)+'%')));
            pages.push(r.text);
            if (!D.hasText(r.text) || r.conf < 55) weak.push(i+1);
          } finally { c.width = c.height = 0; }
        }
        const text = pages.join('\n').replace(/[【[(〈]\s*([갑을])\s*구\s*[】\])〉]/g,'【$1구】');
        if ((text.match(/등기사항(?:전부|일부)증명서/g)||[]).length > 1)
          return fail('여러 등기부가 섞여 있을 수 있어요. 한 건씩 골라 주세요.');
        const reg = G.parseText(text);
        if (weak.length) return fail(weak.join(', ')+'쪽 글자가 흐리거나 부족해요. 선명한 사진이나 원본 PDF로 다시 시도해 주세요.');
        if (!reg.ok || !reg.eul.length || reg.eul.some(x=>/^(근저당권설정|전세권설정)(등기)?$/.test(x.purpose) && !x.amount))
          return fail('갑구·을구의 권리와 금액을 충분히 읽지 못했어요. 누락된 쪽을 확인하거나 원본 PDF를 골라 주세요. 채권이 없다는 뜻은 아니에요.');
        msg('사진에서 읽은 금액·순위·말소 여부는 틀릴 수 있어요. 한 등기부의 모든 쪽이 맞는지 원본과 대조해 주세요.');
        // 이름·주소·주민번호가 있는 원문은 표시하지 않는다.
        const details = document.createElement('details'), title = document.createElement('summary'), review = document.createElement('div');
        title.textContent = '사진 '+files.length+'장 · 인식된 등기 내역';
        review.className = 'ru-review';
        const rows = (label, entries) => entries.map(x => [label, x.no+'번', x.purpose, x.at, x.amount ? x.amount+'원' : ''].join(' '));
        review.textContent = rows('갑구',reg.gap).concat(rows('을구',reg.eul)).join('\n');
        details.open = true; details.append(title,review); result.append(details);
        const apply = document.createElement('button');
        apply.type = 'button'; apply.className = 'ru-pick'; apply.textContent = '원본 대조 후 분석 결과 반영';
        apply.addEventListener('click',()=>show(reg),{once:true}); result.append(apply);
      } catch (e) {
        fail(photos ? '사진을 읽지 못했어요. 인터넷 연결과 사진 형식을 확인한 뒤 다시 시도해 주세요.' : 'PDF를 열지 못했어요. 비밀번호가 걸려 있거나 손상된 파일일 수 있어요.');
      } finally {
        if (photos && D) await D.ocrStop();
        busy = inp.disabled = false;
      }
    }
    function show(reg) {
      const sum = render(el.querySelector('[data-ru-res]'), reg, opt);
      msg(`다 읽었어요. 지워지지 않은 근저당·전세권 등 ${sum.liens.length}건을 찾았어요. 원본과 꼭 맞춰 보세요.`, 'ok');
      if (root.jdjStat) try { root.jdjStat('feature_use', { feature: 'regup' }); } catch (e) {}   // 집계에는 '썼다'만(내용 없음)
      if (opt.onReg) opt.onReg(reg);                               // 중개사 확인·설명서 칸 보조(같은 기기 안)
        if (opt.onResult) opt.onResult(sum);
    }
  }
  /** 결과 한 벌: 진단(diag.js) + 쉽게 읽는 등기부 + 내 보증금 순서(참고 계산) + 특약 문구 예시. 업체 열람 결과(같은 모양)도 이 함수로 그려요 */
  function render(box, reg, opt) {
    opt = opt || {}; style();
    const base = opt.base || '', sum = G.parseReg(reg), dep0 = opt.dep ? opt.dep() : 0, price0 = opt.price ? opt.price() : 0;
    const rep = G.regReport(sum, { dep: dep0 });
    box.innerHTML = '<div data-ru-dg></div>' + G.easyView(reg, { brand: typeof opt.brand === 'function' ? opt.brand() : opt.brand }) + `<section class="sim" aria-labelledby="simT"><h3 id="simT">내 보증금 순서 — 참고 계산</h3>
      <small>집이 경매로 팔린다고 가정하고, 나보다 앞선 권리(을구 근저당·전세권 등 합계)를 먼저 빼면 내 보증금이 얼마나 남는지 단순하게 계산해요. 법률 판단이 아니라 참고 계산이에요.</small>
      <div class="g"><div><label for="simP">집값(시세, 만원)</label><input id="simP" inputmode="numeric" value="${price0 ? Math.round(price0).toLocaleString() : ''}" placeholder="예: 50,000"></div>
        <div><label for="simR">경매에서 팔릴 비율(%)</label><input id="simR" inputmode="numeric" value="80"></div>
        <div><label for="simD">내 보증금(만원)</label><input id="simD" inputmode="numeric" value="${dep0 ? Math.round(dep0).toLocaleString() : ''}" placeholder="예: 30,000"></div></div>
      <div class="out" data-sim-out aria-live="polite"></div>
      <small>가정: 경매에서 시세의 80%에 팔린다고 놓았어요(지역·시기마다 크게 달라요 — 직접 바꿔 보세요). 경매 비용, 집주인 세금(당해세), 소액 임차인 최우선변제, 나보다 먼저 들어온 다른 세입자 보증금은 넣지 않았어요. 내 전입·확정일자가 근저당보다 빠르면 그 근저당은 나보다 뒤예요.</small></section>
      <section class="tk" aria-labelledby="tkT"><h3 id="tkT">계약서에 넣을 만한 특약 문구 예시</h3><ol>${G.clauses(sum).map(c => `<li>${G.esc(c)}</li>`).join('')}</ol>
      <small>여러 계약에서 널리 쓰이는 일반 예시예요. 내 계약에 맞는지, 문구를 어떻게 다듬을지는 중개사·법률 전문가와 꼭 확인하세요.</small></section>`;
    if (DG) DG.mount(box.querySelector('[data-ru-dg]'), rep, { base: base, track: 'regup', print: !!opt.print });
    const n = id => Number(String(box.querySelector('#' + id).value || '').replace(/[^\d.]/g, '')) || 0;
    const sim = () => {
      const r = G.simulate({ price: n('simP'), ratio: n('simR') / 100, dep: n('simD'), senior: sum.senior }), out = box.querySelector('[data-sim-out]');
      if (!(n('simP') > 0) || !(n('simD') > 0)) { out.innerHTML = '집값과 내 보증금을 넣으면 계산해 드려요.'; return; }
      out.innerHTML = `예상 매각가 <b>${G.man(r.sale)}</b> − 앞선 권리 <b>${G.man(r.ahead)}</b> → 돌려받을 수 있는 보증금 <b>${G.man(r.back.lo)} ~ ${G.man(r.back.hi)}</b>${r.short > 0 ? `<br><span style="color:#B42318;font-weight:800">최대 ${G.man(r.short)}을(를) 돌려받지 못할 수 있어요.</span>` : '<br><span style="color:#0E7A4F;font-weight:800">이 가정에서는 보증금 전액이 남아요.</span>'}<br><small>범위는 팔릴 비율을 ${Math.round(r.ratio * 100) - 10}%~${Math.round(r.ratio * 100)}%로 놓고 계산했어요.</small>`;
    };
    ['simP', 'simR', 'simD'].forEach(id => box.querySelector('#' + id).addEventListener('input', sim)); sim();
    return sum;
  }
  root.JDJ_REGUP = { mount, render, pdfText, GET_STEPS };
})(typeof window !== 'undefined' ? window : this);
