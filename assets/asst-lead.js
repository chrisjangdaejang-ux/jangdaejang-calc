/* 내 비서 '앞 문장 + 뒤 질문' 읽기(대표 2026-12-10 12:57 PC — engine #239)
   '집값 상승세 꺾였다는데 청담대림이편한세상4차 최근 거래 시세는?'에 시세 대신 메뉴 바로가기 카드만 나오던 것:
   앞 문장(뉴스·의견·감탄) 낱말까지 단지 이름 찾기에 섞여 '모르는 낱말 4개 → 단지 버림'·'금리 → 해금리더스'·'뉴스 → 뉴스테이'로 새던 것을
   ① 앞 문장(전언·감탄·뉴스·의견으로 끝나는 절)과 뒤 질문을 나눠 뒤 질문으로 답을 찾고(앞 문장에 숫자가 있거나 뒤 질문에 대상이 없으면 나누지 않음)
   ② 앞 문장 주제(집값 흐름·금리·뉴스)는 답 카드 바로 뒤에 한 줄로 함께(공개 주간 실거래 동향·금리 자료 그대로 — 지어내지 않음)
   ③ 자주 틀리는 글자(시셰·전새·월새·관리배·실거레)·붙여 쓴 질문 말('은마시세좀')을 고쳐 읽어요.
   쓰는 곳: assets/guide.js 대화(내 비서) — window.JDJ_ALEAD / node require · 시험 tools/asst-lead-test.js. 비용 0원(바깥 호출 없음) */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const AC = () => root.JDJ_ASK_CORE || req('./ask-core.js');

  /* ---------- ③ 글자 고치기 ---------- */
  const TYPO = [[/시셰|시새|씨세/g, '시세'], [/전새|젼세|전쎄/g, '전세'], [/월새|월쎄/g, '월세'], [/관리배|관리베/g, '관리비'], [/실거레|실걸래|실거라/g, '실거래'],
    [/얼마얌|얼마임|얼마여\b/g, '얼마야'], [/알려죠|알려주셈|알료줘|알려조/g, '알려줘'], [/학굔/g, '학군'], [/지하철력/g, '지하철역'], [/매매가격/g, '매매가']];
  /* 이름 뒤에 붙여 쓴 질문 말('은마시세좀'·'헬리오시티전세시세') → 띄어 읽기(이름 끝 두 글자 이상일 때만) */
  const GLUE = /([가-힣A-Za-z0-9)]{2,})(시세|전세시세|전세|전셋값|월세|실거래가?|매매가|관리비|학군|학교|초등학교|지하철역)(?=좀|는|은|요|$|[\s?!.,~])/g;
  const KEEP_GLUE = /^(오피스텔|빌라|주택|아파트|우리집|집|우리|이|그|저)$/;
  function fix(t) {
    let s = String(t || '');
    TYPO.forEach(([a, b]) => { s = s.replace(a, b); });
    for (let k = 0; k < 2; k++) s = s.replace(GLUE, (m, a, b) => (KEEP_GLUE.test(a) || /^(최근|요즘|지금|아파트|우리|단지|동네|평균|월|전세|매매|근처|주변|가까운)$/.test(a) || (/(초등|중|고등|대|국민|배정)$/.test(a) && /^학교/.test(b)) || /(배정|근처|주변)$/.test(a) ? m : `${a} ${b}`));
    s = s.replace(/(시세|전세|월세|관리비)좀/g, '$1 좀');
    s = s.replace(/([가-힣A-Za-z0-9)]{3,})(최근|요즘|근처|가까운)(?=\s)/g, '$1 $2');   // '자이온더퍼스트아파트최근 거래'
    return s.replace(/\s+/g, ' ').trim();
  }

  /* ---------- ① 앞 문장과 뒤 질문 나누기 ---------- */
  const INTERJ = /^(와+|와우|우와+|헐+|허걱|헉|아+|아이고|어휴|에휴|음+|흠+|대박|ㅋ+|ㅎ+|ㅠ+|ㅜ+|ㄷ+|오+|이야|참)([\s!~.,…]+|$)/;
  /* 앞 절 끝(전언·감탄·견해·이어 말) */
  const LEADEND = /(다는데|라는데|다던데|라던데|다더라(고요?)?|라더라(고요?)?|더라(고요?)?|던데(요)?|다며|라며|다면서|라면서|댔는데|랬는데|다니까|라니까|대요|래요|[았었였했됐났렸졌른린한된온간진는인](대|래)|봤는데|보니(까)?|봤어요|읽었는데|들었는데|나오던데|나왔던데|나왔는데|네요|네|군요|구나|겠네(요)?|잖아(요)?|해서요|어서요|아서요|라서요|는데요|인데요|[가-힣]+(는데|은데)|그리고|근데|그런데|그나저나|아무튼|암튼|어쨌든|쨌든|다고\s*하네요?)$/;
  const LEADPH = /(다고|라고)$/;   // '-다고 하던데'·'-라고 들었는데'처럼 두 낱말로 끝나는 전언
  /* 앞 문장이 '흘려 들은 말'인지(흐름·뉴스·정책·감정·주변 말) — 계산에 꼭 필요한 조건(금액·집 수·기간)이 아닌 것만 떼어 냄 */
  const TOPIC = /(집값|아파트값|아파트\s*값|시세|부동산|뉴스|기사|보도|금리|기준금리|대책|규제|정책|토허|토지거래|거래량|신고가|입주\s*물량|물량|분위기|상승|하락|꺾|오른|올랐|오른다|오르|내린|내렸|내려|떨어|폭등|폭락|급등|급락|바닥|고점|상승세|하락세|상승폭|하락폭|주춤|둔화|반등|미쳤|무섭|궁금|고민|전세사기|친구|지인|동료|와이프|아내|남편|부모님|엄마|아빠|이사|난리|심하|걱정|불안|요즘|요새|소문|얘기|말이)/;
  const HEAR = /(뉴스|기사|보도|말이|얘기|소문|친구|지인|동료|와이프|아내|남편|궁금|고민|분위기|미쳤|무섭|걱정|불안|난리|요즘|요새|바닥|고점)/;
  const NEED = /(\d|억|천만|만\s*원|주택자|채\s*(있|가지|보유)|무주택|1주택|2주택|다주택|양도|취득|증여|상속|청약|가점|대출\s*(한도|얼마)|팔고|팔았|샀는데|사려는데|살려는데|계약|만기|갱신|분양권|입주권|재건축\s*(조합|분담)|임대\s*사업|LTV|DSR|DTI|규제\s*지역|조정\s*대상|투기\s*과열|비과세|세율|한도)/i;
  const CORE_CALC = /(\d+(\.\d+)?\s*(억|천\s*만|만\s*원|%|퍼센트)|현금|연봉|소득|자금)/;   // 뒤 질문이 금액 계산이면 앞 문장도 조건 — 나누지 않음
  /* 질문 말(단지·지역 이름이 아닌 것) */
  const QV = /^(최근|요즘|요새|지금|현재|올해|거래|거래가|실거래|실거래가|실거래가격|시세|시세가|매매|매매가|가격|값|전세|전세가|전셋값|전세시세|월세|월세가|관리비|학교|학군|초등학교|중학교|고등학교|초등|배정|역|지하철|지하철역|역까지|가까운|가까운가요|근처|주변|몇|분|몇분|얼마|얼마나|얼마에|어디|어디로|어디예요|어때|어때요|어떤가요|어떻게|좀|혹시|알려|알려줘|알려주세요|알려줄래|궁금해|궁금해요|부탁해요|부탁|그리고|그럼|또|84|59|팔렸어|팔렸나요|팔렸어요|배정돼|배정되나요|배정돼요|나와요|나와|나오나요|돼요|되나요|돼|가요|걸려요|걸리나요|걸려|이에요|예요|에요|인가요|야|요|건|거|정도|수준|평균|흐름|추이|동향|매물|호가|급매|신고가|면적|평형|평|국평|타입|단지|아파트)(은|는|이|가|을|를|도|만|요|에|의|로|으로|까지|에서|이에요|예요|에요|인가요|이야|야|은요|는요|좀)?$/;
  const ASKW = /(시세|실거래|거래|얼마|가격|값|매매|전세|전셋|월세|관리비|학교|학군|초등|배정|역|지하철|버스|마트|공원|병원|세금|취득세|양도세|대출|청약|재건축|재개발|흐름|추이|전망|비교|수익)/;
  const qword = w => {
    const x = String(w || '').replace(/[?!？！.,，~…"'“”‘’()]+/g, '');
    if (!x) return true;
    if (QV.test(x)) return true;
    if (/^\d+(평|㎡|m2|타입|층|억|만|천|분|년|월|일)?(대|형|짜리|정도|이면|면|은|는|이|가|을|를|요|에)?$/.test(x)) return true;
    if (x.length >= 2 && x.length <= 5 && /(요|까|죠|니|냐|나|어|야|해|줘|래|세요|나요|가요|돼|됨|음)$/.test(x) && /(았|었|였|있|없|되|돼|하|할|볼|봐|줘|드|들|나와|나오|걸|팔|가|와|어때|어떤|어떻|얼마|알려|궁금)/.test(x)) return true;
    const A = AC(); return !!(A && A.topicOnly && A.topicOnly(x));
  };
  /** 뒤 질문에 대상(단지·지역 이름이 될 낱말)이 있는지 */
  const hasSubject = core => String(core || '').replace(/[?!？！.,，~…]/g, ' ').split(/\s+/).filter(Boolean).some(w => !qword(w));
  /** 앞 문장 주제 */
  function kindOf(lead) {
    const s = String(lead || '');
    if (/(금리|금통위|기준금리|이자율)/.test(s)) return 'rate';
    if (/(상승|하락|꺾|오른|올랐|오르|내린|내렸|내려|떨어|폭등|폭락|급등|급락|바닥|고점|주춤|둔화|반등|신고가|거래량|미쳤|난리)/.test(s)) return 'trend';
    if (/(대책|규제|정책|토허|토지거래|대출\s*규제|DSR)/i.test(s)) return 'policy';
    if (/(뉴스|기사|보도)/.test(s)) return 'news';
    if (/(입주\s*물량|물량|공급)/.test(s)) return 'supply';
    return 'talk';
  }
  /** → { lead, core, kind } | null. 숫자·계산 조건이 든 앞 문장, 대상 없는 뒤 질문('그럼 시세는?')은 나누지 않음 */
  function split(text) {
    let t = fix(text);
    let pre = '';
    for (let k = 0; k < 3; k++) { const m = INTERJ.exec(t); if (!m || m[0].length >= t.length) break; pre += m[0]; t = t.slice(m[0].length).trim(); }
    const toks = t.split(/\s+/).filter(Boolean);
    for (let i = toks.length - 2; i >= 0; i--) {
      const w = toks[i], bare = w.replace(/[.!?？！,…~]+$/, '');
      const punct = /[.!?？！…]$/.test(w) || /[~]{1,}$/.test(w);
      const two = i >= 1 && LEADPH.test(toks[i - 1]) && /^(하던데|하는데|하더라고?요?|들었는데|하네요?|해요|하길래|해서|나오던데|봤는데)$/.test(bare);
      if (!(punct || LEADEND.test(bare) || two)) continue;
      const lead = (pre + toks.slice(0, i + 1).join(' ')).trim(), core = toks.slice(i + 1).join(' ');
      if (NEED.test(lead) || CORE_CALC.test(core)) return null;                  // 금액·집 수·계약 같은 조건이 앞에 있으면 문장 전체가 질문
      if (!TOPIC.test(lead)) continue;
      /* 그냥 '-는데/-은데'(전언·감탄 아님)는 들은 말·기분일 때만 — '빌라 전세 시세가 없는데 보증금 …'처럼 사실 조건이면 나누지 않음 */
      if (!punct && !two && /(는데|은데)$/.test(bare) && !/(다는데|라는데|봤는데|들었는데|나왔는데|댔는데|랬는데|던데|는데요|인데요)$/.test(bare) && !HEAR.test(lead)) continue;
      if (!hasSubject(core)) continue;                   // '…다는데 지금 시세는?' — 뒤 질문에 대상이 없으면 더 앞에서 나눔(없으면 나누지 않음)
      const kind = kindOf(lead);
      /* '집값 꺾였다는데 강남구는 어때?' — 뒤 질문에 무엇을 볼지 말이 없으면 앞 문장 주제(집값 흐름)로 읽음 */
      const core2 = (kind === 'trend' || kind === 'news') && !ASKW.test(core) ? core.replace(/[?？!.~]+$/, '').replace(/\s*(어때요?|어떤가요|어떨까요?|요즘은?|지금은?)$/, '').replace(/(은요|는요|이요|은|는)$/, '') + ' 아파트 시세 흐름' : core;
      return { lead, core: core2, kind };
    }
    if (pre && hasSubject(t)) return { lead: pre.trim(), core: t, kind: 'talk' };
    return null;
  }
  /** 단지 이름 찾기에서 건너뛴 낱말 중 '질문 말'이 아닌 것만(모르는 낱말 수 기준) */
  const realSkipped = list => (list || []).filter(w => !qword(w));

  /* ---------- ② 앞 문장 주제 한 줄 ---------- */
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%';
  /** 주간 실거래 동향(공개 weekly/latest.json rows) → 그 구 + 시·도 흐름 한 줄. 변동률이 없는 곳(비교 거래 부족)은 없다고 */
  function trendLine(W, code, name) {
    if (!W || !W.rows) return null;
    const R = W.rows; let g = code && R[code] ? R[code] : null;
    if (!g && name) { const k = Object.keys(R).find(x => x.length === 5 && R[x] && R[x].nm === name); if (k) { g = R[k]; code = k; } }
    const sdKey = code ? String(code).slice(0, 2) : '';
    const SD = { 11: '11', 26: '26', 27: '27', 28: '28', 29: '12', 30: '30', 31: '31', 36: '36', 41: '41', 43: '43', 44: '44', 46: '12', 47: '47', 48: '48', 50: '50', 51: '51', 42: '51', 52: '52', 45: '52' };
    const sd = R[SD[sdKey] || sdKey] || null, kr = R['00'] || null;
    const wk = W.from && W.to ? `${+W.from.slice(5, 7)}/${+W.from.slice(8, 10)}~${+W.to.slice(5, 7)}/${+W.to.slice(8, 10)}` : '지난주';
    const has = r => !!(r && r.chg != null && r.np);
    const chgS = r => `${r.nm}은 같은 집 직전 거래보다 ${pct(r.chg)}(비교 ${Number(r.np).toLocaleString('ko-KR')}건)`.replace(/([가-힣])은 /, (m, c) => c + ((c.charCodeAt(0) - 0xAC00) % 28 ? '은 ' : '는 '));
    const base = has(sd) ? sd : has(kr) ? kr : null;
    const gOwn = g && g !== sd && g !== kr ? g : null;
    const ss = [];
    if (gOwn && has(gOwn)) ss.push(chgS(gOwn));
    if (base) ss.push(chgS(base) + (base.m && base.m.chg != null ? `, 최근 4주로 넓히면 ${pct(base.m.chg)}` : ''));
    if (!ss.length) return null;
    let t = `말씀하신 집값 흐름도 볼게요. 지난주(${wk}, ${W.status === 'prov' ? '잠정' : '확정'}) 아파트 실거래로 ${ss.join(', ')}예요.`;
    if (gOwn && !has(gOwn)) t += ` ${gOwn.nm}${(gOwn.nm.charCodeAt(gOwn.nm.length - 1) - 0xAC00) % 28 ? '은' : '는'} 같은 집끼리 비교할 거래가 적어(지난주 ${Number(gOwn.n || 0).toLocaleString('ko-KR')}건) 변동률을 따로 내지 않았어요.`;
    t += ' 한 주 숫자는 거래 몇 건에 크게 흔들리니 몇 주 흐름을 함께 보세요.';
    return { t, src: `집예보 주간 실거래 동향 ${W.w || ''} · 국토교통부 실거래 신고`, href: W.w ? `weekly/${W.w}/` : 'weekly/' };
  }
  /** 금리 한 줄 — asst-news.js 금리 카드 숫자 그대로 */
  function rateLine(RC) {
    if (!RC || !RC.card || RC.none) return null;
    const c = RC.card, nums = (c.nums || []).map(n => `${n.k} ${n.v}`).join(' · ');
    return { t: `말씀하신 금리도 함께 볼게요 — ${nums || c.head}.`, src: c.asOf || '' };
  }
  /** 뉴스 제목 중 앞 문장과 겹치는 기사(낱말 2개 이상) */
  function newsMatch(lead, N) {
    const rows = N && (N.items || N.news || N.rows || N.list || (Array.isArray(N) ? N : null));
    if (!Array.isArray(rows)) return null;
    const ws = String(lead).replace(/[^가-힣A-Za-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2).map(w => w.replace(/(다는데|라는데|다던데|던데|는데|다며|했대|됐대|대요|래요|이|가|은|는|을|를|도|에)$/, '')).filter(w => w.length >= 2 && !/^(요즘|진짜|정말|오늘|뉴스|기사|보니까|봤는데)$/.test(w));
    let best = null;
    rows.forEach(r => { const ti = String(r.t || r.title || ''); const hit = ws.filter(w => ti.indexOf(w) >= 0).length; if (hit >= 2 && (!best || hit > best.hit)) best = { hit, t: ti, url: r.u || r.url || r.link || '', d: r.d || r.date || '' }; });
    return best;
  }
  /** 단지 하나를 콕 집어 묻는 질문인지(시세·전월세·관리비·학교·역) — 조건으로 집 찾기 대화가 이어지는 중에도 단지 답을 먼저(guide.js) */
  const DJQ = /(시세|실거래|얼마|매매가|전세|전셋|월세|관리비|학교|학군|초등|배정|역까지|지하철역|가까운\s*역|팔렸|신고가)/;
  const LISTQ = /((?:^|\s)(?:원|투|쓰리|포|\d{1,2})\s*룸(?=\s|$|[,.!?]|짜리|만|을)|찾아|추천|보여\s*줘|골라|리스트|목록|있는\s*(곳|집|아파트|단지)|어디가|조건|이하|이상|방\s*\d|\d\s*개)/;
  const danjiQ = t => DJQ.test(String(t || '')) && !LISTQ.test(String(t || '')) && hasSubject(t);
  /** 단지 이름 다른 표기(브랜드 줄임말) — 찾지 못했을 때만 다시 찾아 볼 문장들 */
  function variants(t) {
    const s = String(t || ''), out = [];
    if (/힐스(?!테이트)/.test(s)) out.push(s.replace(/힐스(?!테이트)/g, '힐스테이트'));
    if (/레미안/.test(s)) out.push(s.replace(/레미안/g, '래미안'));   // '레미안삼성1차'처럼 실제 이름도 있어 바로 고치지 않고, 못 찾았을 때만
    if (/(^|[^가-힣])(이|E|e)\s?-?\s?편한/.test(s) || /이편한/.test(s)) out.push(s.replace(/(이|E|e)\s?-?\s?편한세상/g, 'e편한세상'));
    /* 지역 이름을 붙여 쓴 것('용산구한가람'·'세종시산울마을5단지') → 띄어서 */
    const RG = /(^|\s)([가-힣]{1,4}(?:특별시|광역시|구|시|군))([가-힣A-Za-z0-9]{2,})/g;
    if (RG.test(s)) out.push(s.replace(RG, '$1$2 $3'));
    const CON = [['현대산업', '(?=아이파크)'], ['HDC', '(?=아이파크)'], ['대림', '(?=(e|E|이)-?편한)'], ['삼성', '(?=래미안)'], ['GS', '(?=자이)'], ['대우', '(?=푸르지오)'], ['현대', '(?=힐스테이트)'], ['롯데', '(?=롯데캐슬)'], ['포스코', '(?=더샵)'], ['두산', '(?=위브)'], ['코오롱', '(?=하늘채)'], ['동부', '(?=센트레빌)']];
    CON.forEach(([c, la]) => { const re = new RegExp(c + la, 'g'); if (re.test(s)) out.push(s.replace(re, '')); });
    return out.filter((v, i, a) => v !== s && a.indexOf(v) === i);
  }
  /** 이름 찾기 결과에서 단지 고르기: 지역 말('도봉구'·'서산시')로 잘못 잡힌 단지는 빼고, 문장에 이름이 그대로 있는 단지 → 긴 말로 찾은 단지 순 */
  function pickSegs(res, text) {
    const f = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/[\s\-·]/g, '').toLowerCase().replace(/e편한/g, '이편한');
    let segs = ((res && res.segs) || []).filter(x => x && x.pick);
    /* 지역 말('도봉구'·'중구'·'천안시')로 잡힌 단지는 버림 — 다른 낱말 묶음(단지 이름)이 있으면 늘, 혼자면 단지 이름에 그 말이 들어 있을 때만 */
    const rq = x => /^[가-힣]{1,5}(특별시|광역시|시|군|구|동|읍|면|가)$/.test(String(x.q || '').trim());
    const other = ((res && res.segs) || []).some(x => x && !rq(x) && (x.pick || (x.cands || []).length));
    segs = segs.filter(x => !rq(x) || (!other && f(x.pick.apt).indexOf(f(x.q)) >= 0));
    const tf = f(text), sc = x => (tf.indexOf(f(x.pick.apt)) >= 0 ? 1000 + f(x.pick.apt).length : 0) + String(x.q || '').length;
    return segs.map((x, i) => [x, i]).sort((a, b) => sc(b[0]) - sc(a[0]) || a[1] - b[1]).map(z => z[0]);
  }
  /** 같은 이름 단지 후보를 문장 속 지역 말(동·구·시·시도)로 좁히기 — '신길동 삼성래미안'·'구로구 주공2'·'강릉시 삼우그린'(12/10 대량 시험: 지역을 적었는데도 '여러 곳이에요'로 되묻던 것).
      guOf(code) → '구로구'·'고양시 일산서구', sdOf(code) → '서울특별시'. 맞는 말이 없으면 그대로 */
  const PJ = /(에서는|에서|에는|에|의|은|는|이|가|쪽)$/;
  function narrow(cands, text, guOf, sdOf) {
    const L = (cands || []).slice(); if (L.length < 2) return L;
    const ws = String(text || '').replace(/[?!？！.,~"'“”‘’()]/g, ' ').split(/\s+/).filter(Boolean).map(w => (w.length > 3 && PJ.test(w) ? w.replace(PJ, '') : w)).filter(w => w.length >= 2);
    const stem = x => String(x || '').replace(/(특별자치시|특별자치도|특별시|광역시|시|군|구|도)$/, '');
    const sc = c => {
      const gu = guOf ? String(guOf(c.code) || '') : '', sd = sdOf ? String(sdOf(c.code) || '') : '', parts = gu.split(' ').filter(Boolean);
      let n = 0;
      ws.forEach(w => {
        if (c.dong && (w === c.dong || w === stem(c.dong) + '동' || (w.endsWith(c.dong) && w.length > c.dong.length))) n += 3;
        else if (parts.some(p => w === p || (stem(p).length >= 2 && w === stem(p)))) n += 2;
        else if (sd && (w === sd || (stem(sd).length >= 2 && (w === stem(sd) || sd.indexOf(w) === 0)))) n += 1;
      });
      return n;
    };
    const S = L.map(c => [c, sc(c)]), mx = Math.max(...S.map(x => x[1]));
    let R = mx > 0 ? S.filter(x => x[1] === mx).map(x => x[0]) : L;
    /* 이름이 낱말과 똑같은 단지('사당동 신동아4' → 신동아4, '후평동 주공5' → 주공5)가 하나면 그 단지 */
    if (R.length > 1) { const f = x => String(x || '').replace(/\([^)]*\)/g, '').replace(/[\s\-·]/g, '').toLowerCase(); const ex = R.filter(c => ws.some(w => f(w) === f(c.apt) || f(w.replace(PJ, '')) === f(c.apt))); if (ex.length === 1) R = ex; }
    return R;
  }
  /** 후보가 있는 낱말 묶음 중 지역 말('구로구'·'시흥시')이 아닌 것의 후보 */
  const REGW = /^[가-힣]{1,5}(특별시|광역시|시|군|구|동|읍|면|가)$/;
  function candsOf(res) {
    const segs = ((res && res.segs) || []).filter(x => x && !x.pick && (x.cands || []).length >= 2);
    const s0 = segs.find(x => !REGW.test(String(x.q || '').trim())) || segs[0];
    return s0 ? s0.cands : null;
  }
  /** 뉴스 질문 판단용: 단지 이름 속 '뉴스'('의정부디베뉴스타'·'뉴스테이')는 빼고 — 단지 시세 질문이 오늘 뉴스 카드로 가던 것(12/10 대량 시험) */
  const NEWSW = /^(오늘|요즘|최근|부동산|주요|경제|아침|관련|지난주|이번주)?(뉴스|기사|소식|이슈|헤드라인)(은|는|이|가|를|을|에|에서|도|만|요|좀|야|예요|에요|들|만요|이에요|이야|들은|들이)?[?!.~]*$/;
  const newsText = t => String(t || '').split(/\s+/).filter(w => !/(뉴스|소식)/.test(w) || NEWSW.test(w)).join(' ');
  /** 단지 하나의 시세만 묻는 단순 질문('○○ 84 얼마에 팔렸어?'·'○○ 실거래가') — 혼합 상담(미래 계획·갈아타기 계산)보다 단지 시세가 먼저('왕십리'·'호매실'이 노선 계획으로 가던 것) */
  const PRICEW = /(시세|실거래|팔렸|매매가|얼마)/;
  const NOTPRICE = /(팔고|팔면|사면|살까|갈아|세금|양도|취득|증여|대출|한도|비교|vs|VS|이랑|하고|랑\s|전세|월세|분양|청약|재건축|재개발|미래|전망|오를|떨어|계획|노선|개통|착공|GTX|역\s*생|들어서|호재|수익|임대|공시|보유세|종부세|재산세|\d+\s*(억|천|만\s*원))/;
  const priceOnly = t => PRICEW.test(String(t || '')) && !NOTPRICE.test(String(t || '')) && hasSubject(t);
  const API = { fix, split, danjiQ, newsText, priceOnly, variants, pickSegs, narrow, candsOf, qword, hasSubject, realSkipped, kindOf, trendLine, rateLine, newsMatch };
  if (typeof module === 'object' && module.exports) module.exports = API;
  root.JDJ_ALEAD = API;
})(typeof window !== 'undefined' ? window : globalThis);
