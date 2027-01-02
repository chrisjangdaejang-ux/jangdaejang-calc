/* 집예보 서비스 워커: 항상 최신(네트워크 우선), 끊기면 저장해 둔 화면으로
   주소는 모두 이 파일 위치 기준(./) — 예전 주소(github.io/jangdaejang-calc/)와 새 도메인 첫 화면(/) 모두 같은 파일로 동작 */
const BASE = new URL('./', self.location).pathname;   // 예전 주소에선 jangdaejang-calc 폴더, 새 도메인에선 맨 앞(/)
const DATA_PATH = '/jangdaejang-data/';               // 예전 주소에서만 같은 주소(새 도메인에서는 다른 사이트라 캐시 안 함)
const V = 'jdj-v992';
const SHELL = ['./', './assets/asst-lot.js?v=3', './all/', './value/', './buy/', './switch/', './switch/rent/', './assets/switch-pick.js?v=1', './assets/doc-check.js?v=2', './buy/report/', './villa/', './villa/zone/', './assets/redev-core.js?v=4', './assets/redev-note.js?v=1', './villa/z/', './villa/calc/', './assets/redev-calc.js?v=2', './assets/redev-zone.js?v=2', './assets/redev-zone.css?v=1', './assets/redev-calc-page.js?v=2', './chungyak/', './bunyang/', './bunyang/agency/', './bunyang/check/', './assets/adcheck-core.js?v=1', './assets/adcheck-view.js?v=1', './partner/', './tax/', './tax/transfer/', './tax/count/', './tax/cost/', './tax/changes/', './loan/checklist/', './loan/refi/', './assets/refi-core.js?v=1', './premium/', './premium/r/', './mine/', './check/', './assets/check-core.js?v=18', './assets/unit-py.js?v=1', './ask/', './map/', './rank/', './jeonse/', './oneroom/', './assets/period-core.js?v=3', './assets/oneroom-core.js?v=5', './stats/', './assets/stats-page.js?v=2', './assets/volume-core.js?v=7', './jeonse/checklist/', './jeonse/safety/', './assets/jsafe-core.js?v=5', './jeonse/guard/', './jeonse/guard/what/', './assets/guard-core.js?v=8', './assets/reg-upload.js?v=5', './assets/doc-read.js?v=2', './assets/doc-attach.js?v=6', './assets/guard.css?v=3', './assets/diag.js?v=1', './assets/diag.css?v=1', './terms/', './refund/', './privacy/', './about/', './track/', './guide/method/', './factors/', './ad/', './login/', './brief/', './brief/subscribe/', './brief/manage/', './weekly/', './temp/', './press/', './assets/stats-catalog.js?v=10', './assets/stats-index.js?v=3', './assets/stats-hub.js?v=11', './assets/stats-hub.css?v=3', './assets/stats-env.js?v=1', './tax/tax-engine.js?v=5', './tax/tax-verified.js?v=1', './tax/tax-trust.js?v=3', './tax/house-count.js?v=1', './tax/changes-data.js?v=1', './assets/closing-core.js?v=1', './assets/buy-total.js?v=1', './assets/loan-rates.js?v=4', './assets/step-wizard.js?v=2', './assets/reg-zones.js?v=3', './tax/adjusted-areas.js?v=4', './tax/tax-ui.js?v=14', './tax/transfer-engine.js?v=4', './tax/transfer/transfer-ui.js?v=5', './assets/gongsi.js?v=5', './assets/tax-box.js?v=11', './assets/consult-sheet.js?v=1', './switch/switch-core.js?v=10', './assets/tswitch-core.js?v=3', './assets/rec-core.js?v=9', './assets/rent-core.js?v=9', './assets/hug-core.js?v=1', './assets/kk-core.js?v=1', './assets/mine-core.js?v=29', './assets/ask-core.js?v=18', './assets/ask.js?v=26', './assets/price-sheet.js?v=39', './assets/offi-core.js?v=10', './assets/offi-view.js?v=23', './assets/bldmap-core.js?v=6', './assets/bldmap.js?v=10', './assets/comm-core.js?v=8', './assets/comm-view.js?v=19', './assets/villa-core.js?v=3', './assets/villa-view.js?v=12', './assets/community.js?v=5', './assets/counsel-core.js?v=6', './assets/counsel.js?v=6', './assets/dongne-core.js?v=2', './assets/dongne.js?v=2', './assets/savefb.js?v=1', './tax/offi-tax.js?v=1', './assets/plain-words.js?v=24', './chungyak/cy-engine.js?v=8', './assets/agents.js', './assets/lead.js?v=4', './assets/config.js?v=32', './assets/auth.js?v=14', './assets/acct-sync.js?v=4', './assets/hist-sync.js?v=2', './assets/acct-consent.js?v=2', './assets/area-watch.js?v=9', './assets/ads.js?v=7', './assets/kchat.js?v=4', './assets/vendor/qrcode-generator.js?v=1.4.4', './assets/region-notes.js', './assets/policy-view.js?v=3', './assets/devproj-view.js?v=4', './assets/narrative.js?v=34', './assets/products.js?v=12', './assets/premium-teaser.js?v=2', './assets/track.js?v=3', './assets/stat.js?v=8', './assets/brief-core.js?v=13', './assets/weekly-core.js?v=7', './assets/weekly-view.js?v=13', './assets/weekly.css?v=6', './assets/press-view.js?v=4', './assets/broker-tools.js?v=9', './agent/listing/', './agent/content/', './agent/pro/', './agent/pro/report/', './agent/pro/post/', './assets/pro-tools-core.js?v=6', './assets/pro-tools.css?v=3', './assets/taskboard-core.js?v=1', './assets/taskboard.js?v=1', './assets/pwa.js?v=5', './assets/fc-soon.js?v=5', './assets/fv-page.js?v=2', './assets/voice.js?v=12', './assets/pay.js?v=17', './assets/pay.css?v=6', './chungyak/price/', './assets/cy-price.js?v=11', './assets/cy-plan.js?v=4', './assets/cy-price.css?v=6', './assets/biz.js?v=4', './track/detail/', './assets/trackrec-core.js?v=2', './assets/track-core.js?v=5', './assets/sale-status.js?v=1', './assets/og/default.png', './loan/', './assets/loan-rules.js?v=4', './assets/loan-core.js?v=7', './assets/share.js?v=15', './assets/share-head.js?v=6', './assets/client-brief.js?v=7', './assets/aplus.css?v=50', './assets/ad-slot.js?v=10', './assets/brief-cta.js?v=4', './assets/ad-prices.js?v=7', './assets/ad-plan-core.js?v=20', './ad/plan/', './assets/nw.js?v=1', './assets/map-core.js?v=10', './assets/mapjump.js?v=4', './assets/region-core.js?v=5', './assets/temp-core.js?v=1', './assets/temp-view.js?v=3', './assets/region-stats-core.js?v=2', './assets/asst-volume.js?v=3', './assets/map-engine.js?v=4', './assets/devmap-view.js?v=3', './assets/tabbar.js?v=11', './assets/table-fit.js?v=1', './assets/layout.css?v=5', './assets/layout.js?v=1', './assets/result.css?v=3', './assets/result.js?v=1', './assets/back.js?v=8', './land/', './assets/land-core.js?v=3', './assets/chiprow.js?v=2', './assets/rank-core.js?v=11', './assets/home-core.js?v=6', './assets/today-core.js?v=1', './assets/quiz-core.js?v=1', './assets/quiz-pick.js?v=1', './assets/watch-core.js?v=2', './assets/amem.js?v=6', './assets/watch.js?v=10', './my/watch/', './assets/alerts-core.js?v=5', './assets/home-value-alert.js?v=1', './assets/join-nudge.js?v=1', './retire/', './assets/retire-compare.js?v=1', './mine/calendar/', './assets/cal-core.js?v=7', './assets/predict-core.js?v=3', './quiz/hall/', './my/alerts/', './my/memory/', './alerts/', './assets/proactive.js?v=2', './solve/', './assets/guide-core.js?v=82', './assets/home-query.js?v=8', './assets/bjd.json?v=1', './assets/report.js?v=10', './assets/guide.js?v=166', './assets/guide-next.js?v=12', './assets/guide-redev.js?v=6', './assets/guide-budget.js?v=4', './data/redev-budget.json', './assets/guide/scenarios.json?v=28', './assets/guide/lexicon.json?v=3', './assets/guide/features.json?v=3', './my/report/', './assets/report-core.js?v=7', './quiz/', './assets/strength.js?v=6', './assets/conf.js?v=4', './assets/life-view.js?v=5', './assets/station-near.js?v=2', './assets/fac-view.js?v=1', './assets/kcost-view.js?v=1', './assets/onbid-view.js?v=1', './assets/asst-life.js?v=6', './assets/near-core.js?v=3', './assets/asst-topics.js?v=30', './assets/asst-market.js?v=20', './assets/asst-ctx.js?v=6', './assets/asst-notice.js?v=2', './assets/asst-news.js?v=2', './assets/asst-generic.js?v=2', './assets/asst-deal-scope.js?v=7', './assets/asst-rule-tools.js?v=28', './assets/asst-lead.js?v=1', './assets/asst-kind.js?v=10', './assets/asst-transit.js?v=1', './assets/asst-budget-search.js?v=19', './assets/redev-contrib-data.js?v=1', './assets/asst-data-tools.js?v=27', './assets/asst-trend.js?v=2', './assets/asst-cy-scores.js?v=1', './assets/asst-redev-pick.js?v=3', './trades/', './parcel/', './assets/parcel-search.js?v=7', './assets/trade-list.js?v=11', './assets/nm-tidy.js?v=2', './plan/', './assets/plan-core.js?v=2', './assets/policy-kb.js?v=2', './assets/asst-plan.js?v=2', './assets/factors-core.js?v=1', './assets/pro-report.js?v=7', './assets/pro.css?v=5', './assets/src-box.js?v=3', './assets/map-geo.json', './assets/leaflet/leaflet.js', './assets/leaflet/leaflet.css', './assets/icons/zy-icon-192.png', './assets/icons/zy-badge-96.png', './assets/map-kinds.js?v=4', './assets/map-bld.js?v=6', './assets/comm-bldg.js?v=3', './assets/map-stats.js?v=3', './assets/prop-core.js?v=3'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate' && self.JDJ_ACKQ && Date.now() - self.JDJ_ACKQ.last > 5 * 60000) { try { e.waitUntil(self.JDJ_ACKQ.flush()); } catch (x) {} }   // 12/27 앱을 열 때(5분에 한 번) 못 보낸 수신 기록 다시 보내기           // 구글 시트·GA·지도 타일·카카오맵 SDK 등 외부는 그대로(캐시 안 함)
  if (!u.pathname.startsWith(BASE) && !u.pathname.startsWith(DATA_PATH)) return;
  if (u.pathname.startsWith(BASE + 'premium/') && u.search) return;   // 결제·열람 주소(결제키·열람 토큰)는 기기 캐시에 남기지 않음
  if (u.pathname.startsWith(BASE + 'login/') && u.search) return;
  if (u.pathname.startsWith(BASE + 'check/') && u.search) return;     // 매물 가격 확인: 공유로 받은 글(금액)이 담길 수 있는 주소는 기기 캐시에 남기지 않음     // 카카오 인가 코드가 담긴 주소는 기기 캐시에 남기지 않음
  if (u.pathname.startsWith(BASE + 'brief/paid/') && u.search) return;   // 결제키가 담긴 주소는 기기 캐시에 남기지 않음
  if (u.pathname.startsWith(BASE + 'counsel/heart/') && u.search) return;   // 하트 결제키가 담긴 주소는 기기 캐시에 남기지 않음
  if (u.pathname.startsWith(BASE + 'pay/single/') && u.search) return;    // v94 단건 결제 완료 화면(결제 거래번호가 담긴 주소)도 남기지 않음
  e.respondWith((async () => {
    const c = await caches.open(V);
    try {
      const res = await fetch(r, { cache: 'no-cache' });   // 휴대폰 브라우저에 남은 옛 파일 대신 항상 새로 확인
      if (res.ok) c.put(r, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: r.mode === 'navigate' });
      if (hit) return hit;
      if (r.mode === 'navigate') return (await c.match(new URL('./', self.location).href)) || Response.error();
      throw err;
    }
  })());
});

/* ---------- 내 비서 알림(웹 푸시 — engine #162, 비공개 엔진 docs/collab/37-ai-assistant-launch.md 6·10장) ----------
   서버(무료 웹 푸시 중계)는 문장 없는 '깨우기 신호'만 보내요. 알림 문장은 여기서(기기 안에서) 만들어요:
   공개 브리핑 자료(qa.json·지역 파일)를 받고, '내 비서' 화면이 이 기기 IndexedDB(jdj_asst/kv/snap)에 남긴 관심 지역·단지·일정으로 계산(assets/assistant-core.js pushText).
   품질검사 차단이면 숫자 없이 '자료 확인 중'. 계산이 안 되면 숫자 없는 기본 문장.
   알림이 만든 메시지는 이 기기 IndexedDB(jdj_asst/kv/inbox, 최근 20개)에 남겨 '내 비서' 대화 줄에 그대로 쌓여요(assets/asst-thread.js inboxTake).
   알림을 누르면 '내 비서' 대화창의 그 메시지로(#m=<메시지 id>) — 이미 열린 창이 있으면 그 창을 앞으로 가져와 그 메시지로 옮겨요. */
try { importScripts('./assets/ack-queue.js?v=1'); } catch (e) {}   // 알림 보고 대기 줄(화면과 같은 파일)
try { importScripts('./assets/assistant-core.js?v=28'); } catch (e) {}
try { importScripts('./assets/owner-msg.js?v=2'); } catch (e) {}   // v97 대표 비서톡 원고 검사·해시(engine #234)
try { importScripts('./assets/rep-core.js?v=2'); } catch (e) {}   // 공용 대표값 계산(기간 SSOT — 지도·AI 도구와 같은 기간·값)
try { importScripts('./assets/asst-tailor.js?v=1'); } catch (e) {}   // 맞춤형 비서톡(스위치 켠 기기만 — snap.tl): 왜 한 줄·질문 단추를 기기 안에서 계산(AI·서버 전송 없음)
const ASST_URL = BASE + 'assistant/';   // 알림을 눌렀을 때만 여는 주소(캐시 목록 SHELL 에는 넣지 않음 — 일반 공개 전에는 미리 보기 주소로)
const ASST_DATA = (BASE !== '/' ? DATA_PATH : 'https://chrisjangdaejang-ux.github.io' + DATA_PATH) + 'data/brief/';   // 화면과 같은 규칙(예전 주소는 같은 사이트, 새 도메인은 공개 자료 주소)
function asstSnap() {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('jdj_asst', 1);
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
      rq.onsuccess = () => { try { const db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get('snap'); g.onsuccess = () => { db.close(); res(g.result || null); }; g.onerror = () => { db.close(); res(null); }; } catch (e) { res(null); } };
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
function asstUrl(pv, id) { return ASST_URL + (pv ? '?preview=assistant' : '') + (id ? '#m=' + encodeURIComponent(id) : ''); }
/* 알림 메시지를 대화 줄용으로 남기기(최근 20개) — 문장·숫자는 이 기기에서 만든 것뿐 */
function asstKeep(item) {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('jdj_asst', 1);
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
      rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', 'readwrite'), kv = tx.objectStore('kv'), g = kv.get('inbox'); g.onsuccess = () => { const a = (Array.isArray(g.result) ? g.result : []).filter(x => x && x.id !== item.id); a.push(item); kv.put(a.slice(-20), 'inbox'); }; tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => { db.close(); res(false); }; } catch (e) { res(false); } };
      rq.onerror = () => res(false);
    } catch (e) { res(false); }
  });
}
function asstGet(k) {
  return new Promise(res => { try { const rq = indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} }; rq.onsuccess = () => { try { const db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get(k); g.onsuccess = () => { db.close(); res(Array.isArray(g.result) ? g.result : []); }; g.onerror = () => { db.close(); res([]); }; } catch (e) { res([]); } }; rq.onerror = () => res([]); } catch (e) { res([]); } });
}
function asstPut(k, v) {
  return new Promise(res => { try { const rq = indexedDB.open('jdj_asst', 1); rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} }; rq.onsuccess = () => { try { const db = rq.result, tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = () => { db.close(); res(false); }; } catch (e) { res(false); } }; rq.onerror = () => res(false); } catch (e) { res(false); } });
}
/* engine #234 대표 전용 시험 톡: 알림에는 내용이 없어서(빈 신호) 이 기기가 '시험 기기'로 표시돼 있을 때만(화면이 미리 보기에서 kv/otid 에 남김)
   서버에 '방금 이 기기로 시험을 보냈나'만 물어요(기기 번호만 보냄, 시험 한 번에 한 번만 true). 다른 기기는 아무것도 묻지 않아요 */
async function ownerFresh() {
  const o = await asstGet('otid'), id = String(o[0] || ''), api = String(o[1] || '');
  if (!/^[a-f0-9]{32}$/.test(id) || !/^https:\/\/script\.google\.com\//.test(api)) return null;
  try {
    const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushTestPeek', id }), signal: AbortSignal.timeout(6000) });
    const j = r.ok ? await r.json() : null;
    return j && j.ok === true && (j.fresh === true || (typeof j.ops === 'string' && j.ops)) ? j : null;   // v101 ops: 대표 기기 운영 알림(예산·지인 베타 상한 미리 알림)
  } catch (e) { return null; }
}
/* v97 대표 비서톡 원고(engine #132·#234): 서버가 이 기기로 보낸 원고(id·해시)와 사이트 원고가 같을 때만 알림 문장 = 원고 첫 두 줄. 다르면(날짜 지남·다른 원고·글자 바뀜) 원고를 쓰지 않아요 */
async function ownerMsgNote(om, sent, today) {
  const O = self.JDJ_OWNERMSG;
  if (!O || !om || !O.sentOk(om, today, sent) || O.check(om, today).length) return null;
  if ((await O.sha(om.text)) !== om.sha256) return null;
  const ln = om.text.split('\n').filter(x => x.trim());
  return { title: '집예보 비서', body: (ln[1] || ln[0]).replace(/\*\*/g, '').slice(0, 160), pv: true, id: 'om:' + om.id };
}
async function asstText() {
  const A = self.JDJ_ASSIST, J = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!A) return { title: '집예보 비서', body: '오늘 소식을 정리했어요. 눌러서 확인해 보세요.' };
  const peek = await ownerFresh().catch(() => null), today0 = A.todayKST();
  if (peek && typeof peek.ops === 'string' && peek.ops) return { title: '집예보 비서 · 운영 알림', body: peek.ops.slice(0, 300), pv: 1 };   // v101 운영 알림 — 서버가 대표 기기에만 글을 줌
  let fresh = !!(peek && peek.fresh);
  if (peek && peek.mid) {   // v97 원고 발송: 이 원고만 보여 주도록 [오늘, id, 해시]를 남김(화면이 확인). 오늘 대화 정리는 화면의 원고 표시(omApply)가 해요
    fresh = false;
    if (peek.day === today0) { await asstPut('omsend', [today0, String(peek.mid), String(peek.msha || '')]); const n = await ownerMsgNote(await J(ASST_URL + 'owner-msg.json?day=' + today0), [today0, String(peek.mid), String(peek.msha || '')], today0); if (n) return n; }
    return { title: '집예보 비서', body: '오늘 맞춤 소식을 확인하고 있어요. 내 비서에서 다시 확인할 수 있어요.', pv: true };
  }
  if (fresh) await asstPut('fresh', [today0]);   // 화면이 열리면 오늘 대화만 지우고(백업 1개) 처음 받은 것처럼 다시 만들어요
  const sn = await asstSnap(), qa = await J(ASST_DATA + 'qa.json');
  if (!sn) return A.pushText([]);
  /* 대표 전용 첫 아침 톡(engine #132, 내 비서 폴더 owner-msg.json): 미리 보기 기기·기간 안이면 알림 문장도 원고 첫 두 줄 그대로(소식 묶음 알림 대신) — v2 원고(서버 발송)는 위 ownerMsgNote 만(날짜·id·해시 일치) */
  if (sn.pv) { const om = await J(ASST_URL + 'owner-msg.json'), d = A.todayKST(); if (om && om.v !== 2 && om.sha256 == null && typeof om.text === 'string' && /^[\w-]{3,60}$/.test(String(om.id || '')) && d >= om.from && d <= om.to) { const ln = om.text.split('\n').filter(x => x.trim()); return { title: ln[0].replace(/\*\*/g, '').slice(0, 60), body: (ln[1] || '').replace(/\*\*/g, '').slice(0, 160), pv: true, id: 'om:' + om.id }; } }
  const out = await asstMsgs(A, sn, qa, J, fresh);
  out.pv = sn.pv;
  return out;
}
async function asstMsgs(A, sn, qa, J, fresh) {
  const today = A.todayKST(), codes = [];
  (sn.areas || []).concat((sn.danji || []).map(d => d.code), (sn.plans || []).map(p => p.g)).forEach(g => { if (/^\d{5}$/.test(String(g)) && codes.indexOf(g) < 0 && codes.length < 6) codes.push(g); });
  const briefs = {};
  await Promise.all(codes.map(g => J(ASST_DATA + g + '.json').then(S => { briefs[g] = S && S.g === g ? S : null; })));
  /* 전국 핫이슈(data/news.json — 공개 자료·이 사이트 중 더 새 것). f = 화면이 남긴 표시(내 집·청약 가점·집 살 계획·관심 주제)만 */
  const nw = (await Promise.all([J(ASST_DATA.replace(/brief\/$/, '') + 'news.json'), J(BASE + 'data/news.json')])).filter(n => n && n.at && n.items).sort((a, b) => a.at < b.at ? 1 : -1)[0] || null;
  const f = sn.f || {}, market = await J(ASST_DATA + 'market.json');   // 집예보 자체 분석(실거래 기간 비교)도 알림에서 같은 자료로
  const msgs0 = A.proactive({ today, now: Date.now(), qa, M: market, briefs, news: nw, f, cyScore: f.cy != null ? f.cy : null, prefs: { areas: (sn.areas || []).filter(g => briefs[g]).map(g => ({ g, n: briefs[g].name, sd: briefs[g].sd || '' })), topics: f.tp || [] }, plans: sn.plans || [], watch: sn.danji || [] });
  /* 대표 12/14 08:26 '원고 대신 뜨는 자동 뉴스 카드 없애' — 내 비서 화면만 빼고 알림 길(여기)에는 남아 있어 12/18 아침 '이슈·알림 지금은 구조대가 없다'가 떴음(대표 12/18 10:43). 알림에도 자동 뉴스(hot) 없음 */
  const msgs = (msgs0 || []).filter(m => m && m.kind !== 'hot');
  /* 같은 소식은 다시 알리지 않음(engine #168): 화면이 보낸 기록(kv/seen)·알림으로 보낸 기록(kv/sent) */
  const seen = await asstGet('seen'), sent = await asstGet('sent');
  let p = A.pushPick ? (fresh ? A.pushPick(msgs, [], [], today) : A.pushPick(msgs, seen, sent, today)) : A.pushText(msgs), m = p.m, TL = null;
  /* 맞춤형 비서톡(대표 개발 순서 2단계 — assets/asst-tailor.js): 스위치 켠 기기(snap.tl)만. 같은 새 소식들 가운데 내 집 > 관심 단지 > 내 동네 > 이전 질문 주제 순으로 고르고
     '왜 나에게 중요한지' 한 줄 + 질문 단추 2개. 고를 게 없으면 위 기본 알림 그대로 */
  if (m && sn.tl === 1 && self.JDJ_ATAILOR) {
    try {
      const S = new Set(fresh ? [] : [].concat(seen || [], sent || [])), pool = msgs.filter(x => x && !S.has(A.msgKey(x, today)));
      const tc = { homes: sn.homes || [], watch: sn.danji || [], areas: (sn.areas || []).map(g => ({ g })), topics: sn.tq || [], plans: sn.plans || [] };
      let T = self.JDJ_ATAILOR.tailor(pool, tc);
      /* 고른 소식이 단지 실거래 흐름이면 그 구 공개 실거래(price/{구}.json — 구 코드만 담긴 주소, 개인 정보 없음)를 받아 공용 계산(rep-core)으로 기간·값을 다시 — 못 받으면 숫자 없이 */
      if (T && T.m && T.m.kind === 'insight' && /^\d{5}$/.test(String(T.code || '')) && self.JDJ_REP) {
        const PJ = await J(ASST_DATA.replace(/brief\/$/, 'price/') + T.code + '.json');
        if (PJ && Array.isArray(PJ.units)) T = self.JDJ_ATAILOR.tailor(pool, Object.assign({ units: { [T.code]: PJ.units }, REP: self.JDJ_REP }, tc));
      }
      const P = T && self.JDJ_ATAILOR.push(T);
      if (P) { TL = T; m = T.m; p = { title: P.title, body: P.body, actions: P.actions, q: P.asks.map(a => a[0]), m }; }
    } catch (e) { TL = null; }
  }   // 시험 톡: 처음 받은 것처럼(오늘 첫 소식부터) — 보낸 기록은 지우지 않고 그대로 쌓아요
  if (m) { p.id = A.msgKey(m, today); await asstPut('sent', [].concat(Array.isArray(sent) ? sent : [], [p.id]).slice(-200)); await asstKeep({ id: p.id, kind: m.kind, head: String(m.head || '').slice(0, 160), body: String(m.body || '').slice(0, 400), at: String(m.at || '').slice(0, 120), tip: String(m.tip || '').slice(0, 300), why: String(m.why || '').slice(0, 300), short: String(m.short || '').slice(0, 40), num: String(m.num || '').slice(0, 20), tag: String(m.tag || '').slice(0, 20), ty: String(m.ty || '').slice(0, 20), apt: String(m.apt || '').slice(0, 60), wk: m.wk ? 1 : 0, nums: (m.nums || []).slice(0, 6), links: (m.links || []).slice(0, 5), ask: (TL ? TL.asks : (m.ask || [])).slice(0, 3), t: Date.now(), ...(TL ? { why: String(TL.why || m.why || '').slice(0, 300), bs: String(TL.basis || '').slice(0, 200), tl: 1 } : {}), ...(TL && TL.card ? { head: TL.card.head.slice(0, 160), short: TL.card.short, num: TL.card.num.slice(0, 20), body: TL.card.body.slice(0, 400), at: TL.card.at } : {}) }); }   // 짧은 제목·숫자·꼬리표도(대화 줄에 새 모양으로 — 대표 12/7 09:10)
  delete p.m;
  return p;
}
/* 브라우저가 알림 주소를 스스로 바꿀 때(만료·갱신) — 새 주소를 바로 서버에 알려 알림이 끊기지 않게(대표 12/18: 대표 휴대폰 알림 주소가 바뀐 뒤 서버에서 지워져 아침 비서톡이 못 감).
   설정(중요 알림 지역 등)은 앱을 다음에 열 때 화면이 맞춰요(asst-push.js heal). */
/* 한 번에 하나(#1030): 화면의 켜기·끄기·다시 연결(assets/asst-push.js one)과 같은 자물쇠 jdj_push. ms 안에 못 쥐면 하지 않고 null. 자물쇠가 없는 옛 브라우저는 서비스 워커 안에서만 차례를 지킴 */
let pushTurn = Promise.resolve();
const pushLocks = () => { try { const L = self.navigator && self.navigator.locks; return L && typeof L.request === 'function' ? L : null; } catch (e) { return null; } };
async function pushOne(ms, fn) {
  const L = pushLocks(); let got = false;
  if (L) { const c = new AbortController(), t = setTimeout(() => { if (!got) c.abort(); }, ms); try { return await L.request('jdj_push', { signal: c.signal }, async () => { got = true; return { v: await fn() }; }); } catch (e) { return null; } finally { clearTimeout(t); } }
  const before = pushTurn; let end; pushTurn = before.then(() => new Promise(r => { end = r; if (late) r(); })); let late = false, t;
  const ok = await Promise.race([before.then(() => true), new Promise(r => { t = setTimeout(() => r(false), ms); })]); clearTimeout(t);
  if (!ok) { late = true; if (end) end(); return null; }
  try { return { v: await fn() }; } catch (e) { return null; } finally { late = true; if (end) end(); }
}
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(pushOne(60000, async () => {
    try {
      /* 12/29 앱을 열지 않아도 계속 오게: 화면이 남긴 kv/pset {id, a, vk}(이 기기 안에만)로 새로 구독하고, SHA-256(예전 auth | 새 주소)로 같은 기기임을 증명.
         서버가 확인하면 예전 설정(아침 켬·끔, 지역) 그대로 새 줄로 바꿈. 증명할 값이 없으면 보내지 않고, 앱을 다음에 열 때 화면(heal)이 맞춤 */
      const hx = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => ('0' + b.toString(16)).slice(-2)).join('');
      const old = e.oldSubscription, P = await kvWait(kvGet('pset'), 1500).catch(() => null) || {}, okeys = old && old.toJSON ? (old.toJSON() || {}).keys || {} : {};
      let vk = (old && old.options && old.options.applicationServerKey) || null;
      if (!vk && /^[A-Za-z0-9_-]{80,100}$/.test(String(P.vk || ''))) { const b = atob(P.vk.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((P.vk.length + 3) % 4)); vk = Uint8Array.from(b, c => c.charCodeAt(0)); }
      /* 사용자가 껐으면(kv/poff 1) 자동으로 잇지 않음(끄기가 먼저). 껐는지 읽지 못해도('unknown') 새로 구독하거나 서버에 알리지 않음 — 앱을 다음에 열 때 화면이 맞춤 */
      const offd = async () => { const v = await Promise.race([kvGet('poff', 1), new Promise(r => setTimeout(() => r(undefined), 1500))]).catch(() => undefined); return v === 1 ? 'off' : v === undefined ? 'unknown' : ''; };
      const o0 = await offd(); if (o0) { if (o0 === 'off') { const s0 = e.newSubscription || await self.registration.pushManager.getSubscription(); if (s0 && s0.unsubscribe) await s0.unsubscribe(); } return; }
      const have = e.newSubscription || await self.registration.pushManager.getSubscription(), sub = have || (vk ? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vk }) : null);
      const j = sub && sub.toJSON ? sub.toJSON() : null, k = j && j.keys && j.keys.p256dh && j.keys.auth ? { p: String(j.keys.p256dh), a: String(j.keys.auth) } : null;
      const prev = old && old.endpoint ? (await hx(String(old.endpoint))).slice(0, 32) : /^[a-f0-9]{32}$/.test(String(P.id || '')) ? P.id : '', a = String((prev === P.id && P.a) || okeys.auth || P.a || '');
      if (!k || !prev || !a) return;
      const api = await self.JDJ_ACKQ.api(); if (!api) return;
      /* '옮기는 중'(kv/pmv)을 먼저 적고 그다음에 껐는지 봄 — 화면의 끄기는 거꾸로(껐음을 적고 옮기는 중인지 봄)라 어느 쪽이든 하나는 상대를 봄. 적힌 것이 확인되지 않으면 옮기지 않음(화면이 '다 지웠다'고 잘못 말할 수 있으므로) */
      const mv = Date.now(), moving = (await kvWait(asstPut('pmv', mv), 1500).catch(() => null)) === true && (await kvWait(kvGet('pmv'), 1500).catch(() => null)) === mv;
      const o1 = await offd(); if (o1 || !moving) { if (o1 === 'off' || !have) { try { await sub.unsubscribe(); } catch (x) {} } await asstPut('pmv', 0); return; }   // 구독하는 사이 껐음
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushSub', e: sub.endpoint, m: 1, g: [], pv: 0, chg: 1, k, prev, pf: await hx(a + '|' + sub.endpoint) }), signal: AbortSignal.timeout(20000) }).then(x => x.json()).catch(() => null);
      const o2 = await offd(); if (o2 === 'off' || o2) {   // 읽지 못한 것('unknown')도 거둠(켜 둔 채 확정하지 않음 — 화면이 다음에 맞춤) · 옮기는 사이에 껐음 → 방금 만든 줄도 지움(실패하면 화면이 다음에 pset 으로 마저 지움)
        const u = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushUnsub', e: sub.endpoint }), signal: AbortSignal.timeout(20000) }).then(x => x.json()).catch(() => null);
        /* 옮기기 응답을 못 받았어도 서버는 옮겼을 수 있음 — 새 번호는 주소로 스스로 계산해 남김 */
        if (!(u && u.ok)) await asstPut('pset', { id: (await hx(String(sub.endpoint))).slice(0, 32), a: k.a, vk: P.vk || '' });
        await asstPut('pmv', 0); try { await sub.unsubscribe(); } catch (x) {}
        return;
      }
      if (r && r.ok && r.id) await asstPut('pset', { id: r.id, a: k.a, vk: P.vk || '' });
      await asstPut('pmv', 0);
    } catch (err) {}
  }));
});
/* 알림에 원고가 실려 온 경우(대표 12/18 11:37 '사슬을 줄여라' — 서버가 08:00 에 원고 제목·첫 줄·id·해시를 암호화해 직접 실어 보냄):
   서버에 다시 묻지 않고 바로 띄우고, 화면이 같은 원고를 보여 주도록 [오늘, id, 해시]만 남겨요(화면이 사이트 원고 파일의 해시를 다시 확인). 모양이 틀리면 예전 길 */
/* 12/20 서버 v185 기기 수신 확인(대표 09:00 '비서톡으로는 안 왔고 앱에 들어가니 와 있네' — 푸시 서비스가 받았다는 기록만 있고 휴대폰이 받았는지 몰랐음):
   대표 원고(om)·시험 알림(omt)을 띄운 뒤 이 기기 번호(알림 주소 SHA-256 앞 32자 — 서버 알림 신청 줄 번호와 같음)와 원고 id·해시만 서버에 알림. 본문·주소는 보내지 않음 */
/* 못 보낸 보고는 대기 줄(assets/ack-queue.js)에 남겨 다음 알림·누름·앱 열기 때 원래 시각으로 다시 보냄 */
const kvWait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
async function pushAckSend(o, stage, se) {
  const at = Date.now();   // 일이 일어난 시각
  try {
    if (!o || (o.t !== 'om' && o.t !== 'omt' && o.t !== 'dy')) return;
    if (stage === 'rx' && o.t === 'dy') return;   // 12/23 v206 '도착' 신호는 대표 원고·시험 알림만(공용 원고 기기 수백 대가 서버를 두 번 부르지 않게)
    const sub = await self.registration.pushManager.getSubscription(); if (!sub || !sub.endpoint) return;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(sub.endpoint))));
    const id = Array.from(h).map(b => ('0' + b.toString(16)).slice(-2)).join('').slice(0, 32);
    let body = o.t === 'omt' ? Object.assign({ action: 'pushAck', t: 'omt', id }, o.req ? { req: o.req } : {}) : o.t === 'dy' ? { action: 'pushAck', t: 'dy', id, mid: o.mid, msha: o.msha } : { action: 'pushAck', t: 'om', id, mid: o.mid, msha: o.msha };
    if (stage === 'clk') body = Object.assign({ action: 'pushAck', t: 'clk', k: o.t, id }, o.mid ? { mid: o.mid } : {});   // 12/27 어느 원고를 눌렀는지(원고 id) — 서버가 지금 원고와 같을 때만 셈
    else if (stage === 'rx') { body = { action: 'pushAck', t: 'rx', k: o.t, id }; if (o.sq) { body.q = o.sq; body.mid = o.mid; body.dl = Math.max(0, Math.min(1440, Math.floor(Date.now() / 60000) - o.st)); } }   // 12/24 v211 어느 발송(q)이 몇 분 늦게(dl) 도착했는지
    else if (se) body.se = String(se).replace(/[^A-Za-z]/g, '').slice(0, 24);   // v206 꾸민 알림이 실패해 기본 알림으로 다시 띄웠을 때 그 오류 이름만
    await self.JDJ_ACKQ.send(body, { at });
  } catch (err) {}
}
function omPayload(e) {
  try {
    const j = e && e.data ? e.data.json() : null;
    if (j && j.t === 'omt' && /^\d{4}-\d{2}-\d{2}$/.test(String(j.day || ''))) { const o = { t: 'omt', day: String(j.day), ti: String(j.ti || '').slice(0, 60), bd: String(j.bd || '').slice(0, 160) }; if (Number.isSafeInteger(j.req) && j.req > 0) o.req = j.req; return o; }   // 12/26 요청 번호(req) — 수신 확인을 이 요청에 묶음   // v720 대표 휴대폰 시험 알림(08:00 과 같은 길 — 기록은 남기지 않음)
    if (!j || (j.t !== 'om' && j.t !== 'dy') || !(j.t === 'om' ? /^owner-\d{8}-v\d{1,3}$/ : /^daily-\d{8}-v\d{1,3}$/).test(String(j.mid || '')) || !/^[a-f0-9]{64}$/.test(String(j.msha || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(j.day || ''))) return null;
    if (String(j.mid).slice(6, 14) !== String(j.day).replace(/-/g, '')) return null;   // owner-·daily- 둘 다 6글자
    const o = { t: String(j.t), mid: String(j.mid), msha: String(j.msha), day: String(j.day), ti: String(j.ti || '').slice(0, 60), bd: String(j.bd || '').slice(0, 160) };
    if (j.t === 'om' && (j.sq === 'a' || j.sq === 'r') && Number.isFinite(+j.st)) { o.sq = j.sq; o.st = Math.floor(+j.st); }   // 12/24 wk14 몇 번째 발송(a=08:00 첫 발송·r=다시 보냄)·보낸 시각(분)
    if (j.t === 'dy' && j.na === 1) o.na = 1;   // 로그인 표식이 없는 기기 — [여기서는 그만 받기] 단추(#1017)
    if (Number.isFinite(+j.st) && +j.st > 0) o.lat = Math.max(0, Math.min(1440, Math.floor(Date.now() / 60000) - Math.floor(+j.st)));   // 12/29 보낸 뒤 몇 분 만에 휴대폰에 왔는지(이 기기 안에만)
    return o;
  } catch (err) { return null; }
}
async function omShow(o) {
  if (o.t === 'omt') return { title: o.ti || '집예보 비서 시험 알림', body: o.bd || '아침 8시 30분 비서톡이 이 휴대폰으로 갑니다', pv: true, id: 'omt' };   // 시험: omsend 를 덮어쓰지 않음(내일 원고 표시에 영향 없음)
  const dy = o.t === 'dy';   // dy = 모든 사용자 공용 아침 원고(daily-msg.json) — 화면이 kv/dysend 로 같은 원고(id·해시)를 보여 줌
  /* 12/20: 기기 저장소(IndexedDB)가 늦거나 멈춰도 알림은 꼭 뜨게 — 저장은 1.5초까지만 기다림 */
  /* 12/23 v204: 08:20 다시 보낸 같은 원고(같은 id)면 소리 없이 같은 알림 자리만 바꿈(중복 표시 막기) */
  let dup = false; try { const was = await Promise.race([kvGet(dy ? 'dysend' : 'omsend'), new Promise(r => setTimeout(() => r(null), 800))]); dup = Array.isArray(was) && was[1] === o.mid; } catch (err) {}
  /* 12/25 중복 표시 막기 2(engine #132 안전 조건): 기기 저장소가 늦어 위 확인이 시간 초과여도, 지금 떠 있는 알림 중 같은 원고 id 가 있으면 같은 원고 */
  if (!dup) { try { const ns = await Promise.race([self.registration.getNotifications({ tag: 'jdj-asst' }), new Promise(r => setTimeout(() => r([]), 800))]); dup = (ns || []).some(n => n && n.data && n.data.id === (dy ? 'dy:' : 'om:') + o.mid); } catch (err) {} }
  try { await Promise.race([asstPut(dy ? 'dysend' : 'omsend', [o.day, o.mid, o.msha]), new Promise(r => setTimeout(r, 1500))]); } catch (err) {}
  if (o.lat != null) { try { await Promise.race([asstPut('lat', [o.day, o.lat]), new Promise(r => setTimeout(r, 800))]); } catch (err) {} }   // 12/29 화면이 '알림이 N분 늦었어요 + 고치는 방법'을 보여 줌
  return { title: '집예보 비서', body: o.bd || o.ti || '오늘 아침 소식이 왔어요. 눌러서 확인해 보세요.', pv: !dy, id: (dy ? 'dy:' : 'om:') + o.mid, dup, stop: dy && o.na === 1 };
}
/* 12/18 engine #410 고객 제보 회신 {t:'rp', rid, ti, bd, re} — 내 비서 대화 줄(inbox)에 넣고, 닉네임(jdj_asst/kv/nick)이 있으면 '○○님' */
function rpPayload(e) {
  try {
    const j = e && e.data ? e.data.json() : null;
    if (!j || j.t !== 'rp' || !/^r[a-f0-9]{14}$/.test(String(j.rid || ''))) return null;
    return { rid: String(j.rid), bd: String(j.bd || '').slice(0, 160), re: String(j.re || j.bd || '').slice(0, 600) };
  } catch (err) { return null; }
}
/** strict: 읽지 못하면 null(없음)이 아니라 undefined */
function kvGet(k, strict) {
  const no = strict ? undefined : null;
  return new Promise(res => {
    try {
      const rq = indexedDB.open('jdj_asst', 1);
      rq.onupgradeneeded = () => { try { rq.result.createObjectStore('kv'); } catch (e) {} };
      rq.onsuccess = () => { try { const db = rq.result, g = db.transaction('kv', 'readonly').objectStore('kv').get(k); g.onsuccess = () => { db.close(); res(g.result == null ? null : g.result); }; g.onerror = () => { db.close(); res(no); }; } catch (e) { res(no); } };
      rq.onerror = () => res(no);
    } catch (e) { res(no); }
  });
}
async function rpShow(o) {
  const n0 = await kvGet('nick'), nk = typeof n0 === 'string' && /^[가-힣a-zA-Z0-9 ]{1,10}$/.test(n0) ? n0 : '';
  const head = nk ? nk + '님, 보내 주신 의견을 확인했어요' : '보내 주신 의견을 확인했어요';
  try { await asstKeep({ id: 'rp:' + o.rid, t: Date.now(), kind: 'reply', head, body: o.re, why: '접수번호 ' + o.rid }); } catch (err) {}
  return { title: '집예보 비서', body: head + (o.bd ? ' — ' + o.bd : ''), pv: false, id: 'rp:' + o.rid };
}
/* 12/23 v206(대표 12/23 '비서톡 알림 안 왔는데?' — 푸시 서비스는 받았다는데 휴대폰 수신 확인이 없음):
   ① 알림을 띄우기 전에 '도착(rx)' 신호를 따로 보냄 — 서버 기록으로 '휴대폰까지 안 옴(브라우저·휴대폰 쪽)'과 '와서 띄우다 실패'를 가려냄
   ② 꾸민 알림(아이콘·배지·다시 울림)이 실패하면 글자만 있는 기본 알림으로 한 번 더 띄움(그때도 수신 확인에 오류 이름만) */
function pushShow(t) {
  const data = { u: asstUrl(t.pv, t.id), id: t.id || '' };
  const acts = Array.isArray(t.actions) && Array.isArray(t.q) ? t.actions.filter((a, i) => a && /^a\d$/.test(a.action) && typeof t.q[i] === 'string').slice(0, 2) : [];   // 맞춤형 비서톡 질문 단추(스위치 켠 기기만)
  if (acts.length) data.q = t.q.slice(0, acts.length).map(x => String(x).slice(0, 200));
  else if (t.stop) acts.push({ action: 'stop', title: '여기서는 그만 받기' });   // 12/25 id = 원고 id(om:·dy:) — 같은 원고가 또 오면 떠 있는 알림으로 중복을 알아봄
  return self.registration.showNotification(t.title, Object.assign({ body: t.body, tag: 'jdj-asst', renotify: !t.dup, icon: BASE + 'assets/icons/zy-icon-192.png', badge: BASE + 'assets/icons/zy-badge-96.png', data }, acts.length ? { actions: acts } : {}))
    .then(() => '', err => self.registration.showNotification(t.title, { body: t.body, tag: 'jdj-asst', renotify: !t.dup, data }).then(() => (err && err.name) || 'Error'));   // 12/25 기본 알림도 같은 자리(tag) — 다시 띄워도 알림이 두 개가 되지 않게
}
self.addEventListener('push', e => {
  const om = omPayload(e), rp = om ? null : rpPayload(e);
  const rx = om ? pushAckSend(om, 'rx') : Promise.resolve();
  /* 표시(shown) 확인은 알림을 띄운 뒤에만. 띄우기에 실패해도 도착(rx) 보고는 따로 끝까지 다시 보냄(#1074 지적 3) — 실패는 마지막에 그대로 알림 */
  const show = (om ? omShow(om) : rp ? rpShow(rp) : asstText()).catch(() => ({ title: '집예보 비서', body: '오늘 소식을 정리했어요. 눌러서 확인해 보세요.' }))
    .then(t => pushShow(t))
    .then(se => pushAckSend(om, '', se));
  e.waitUntil(Promise.all([self.JDJ_ACKQ ? self.JDJ_ACKQ.flush() : 0, rx.catch(() => 0), show.catch(() => 0)]).then(() => om && self.JDJ_ACKQ ? self.JDJ_ACKQ.soon().catch(() => 0) : 0).then(() => show));
});
/* 알림 누름 → 내 비서 열기. 이미 열린 창이 있어도 '진짜로 새로 불러오기'(주소에 n=시각을 붙여 같은 쪽 안 이동이 되지 않게).
   예전엔 주소 끝(#m=)만 다른 주소로 옮겨서 브라우저가 새로 불러오지 않고 열려 있던 예전 판 화면을 그대로 앞으로 가져왔어요
   (대표 12/7 14:01 삼성 인터넷 — 아침에 열어 둔 예전 판 탭: 어두운 화면·설명이 다 펼쳐진 큰 카드). 못 옮기면 새 창, 그것도 안 되면 예전처럼 메시지 */
function asstOpen(u0) {
  const u = new URL(u0 || ASST_URL, self.location);
  const mid = (/#m=([^&]+)/.exec(u.hash) || [])[1] || '';
  u.searchParams.set('n', Date.now().toString(36));
  u.searchParams.set('from', 'push');
  const path = x => x.split('#')[0].split('?')[0], href = u.href;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => path(x.url) === path(href));
    if (!c) return self.clients.openWindow(href);
    return (c.navigate ? c.navigate(href).catch(() => null) : Promise.resolve(null)).then(w => w ? w.focus().catch(() => w)
      : self.clients.openWindow(href).catch(() => null).then(w2 => w2 || c.focus().then(x => { try { (x || c).postMessage({ t: 'jdj-asst-open', m: mid ? decodeURIComponent(mid) : '' }); } catch (y) {} return x; })));
  });
}
/* [여기서는 그만 받기](#1017): 한 휴대폰에서 앱과 브라우저가 함께 켜졌는데 로그인하지 않아 같은 사람인지 모를 때, 이 브라우저의 알림만 끔.
   규칙 하나(8296266656): '그만 받기' 표시가 이 기기에 남은 것을 다시 읽어 확인한 뒤에만 끄고, 껐다고 함. 표시가 없으면 허용이 그대로라 다음에 화면을 열 때 저절로 다시 켜지므로, 못 남기면 아무것도 바꾸지 않고 못 껐다고 함.
   표시 = kv/pstop 누른 시각(그 뒤 사용자가 직접 다시 켰으면 — 켠 시각이 더 늦음 — 따르지 않음) + kv/poff 1(주소 바뀜이 겹쳐도 새 주소로 잇지 않게 — 화면의 끄기와 같은 표시).
   표시를 남긴 뒤에는 서버 줄 삭제와 이 브라우저 구독 해지 가운데 하나라도 되면 더 오지 않음. 둘 다 안 되면 표시를 걷고 못 껐다고 함.
   주소가 바뀌는 중이면 예전 주소의 서버 줄(kv/pset)도 먼저 지움 — 늦게 도착한 '옮기기'는 예전 줄이 없으면 서버가 받지 않음. 그 줄을 못 지웠으면 구독 해지가 됐을 때만 껐다고 함.
   다른 일(다시 연결·주소 바뀜)이 25초 안에 안 끝나면 아무것도 바꾸지 않고 못 껐다고 함 */
async function stopHere() {
  const no = k => kvWait(kvGet(k), 1500).catch(() => null).then(v => +v || 0), t = Date.now(), was = await Promise.all([no('pon'), no('ptk')]);   // 누른 바로 그때의 켜기 번호 — 시계가 아니라 '그 뒤에 번호가 바뀌었나'로 나중에 켰는지 앎
  const r = await pushOne(25000, () => stopDo(t, was, no)), off = !!(r && r.v === true), on = !!(r && r.v === 'on');
  return self.registration.showNotification('집예보 비서', { body: on ? '그 뒤에 내 비서에서 알림을 다시 켜셔서 계속 받아요.' : off ? '이 브라우저로는 이제 아침 소식을 보내지 않아요. 다시 받으려면 내 비서의 알림 설정에서 켜 주세요.' : '지금은 끄지 못했어요. 내 비서의 알림 설정에서 꺼 주세요.', tag: 'jdj-asst', icon: BASE + 'assets/icons/zy-icon-192.png', badge: BASE + 'assets/icons/zy-badge-96.png', data: { u: ASST_URL, id: '' } }).catch(() => null);
}
async function stopDo(t, was, no) {
  const on = await no('pon'), was0 = await no('pstop'); if (on > was[0]) return 'on';   // 누르고 기다리는 사이 화면에서 다시 켰음 → 나중에 누른 켜기가 이김
  const at = Math.max(t, was[0] + 1, was[1] + 1, was0 + 1), put = async (k, v) => (await kvWait(asstPut(k, v), 1500).catch(() => null)) === true && (await kvWait(kvGet(k), 1500).catch(() => null)) === v;
  let off = false;
  try {
    if (await put('pstop', at) && await put('poff', 1)) {
      const api = await self.JDJ_ACKQ.api();
      const call = b => api ? fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b), signal: AbortSignal.timeout(15000) }).then(x => x.json()).catch(() => null) : Promise.resolve(null);
      const hx = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => ('0' + b.toString(16)).slice(-2)).join('');
      let sub = await self.registration.pushManager.getSubscription(), was = '';
      const S = await Promise.race([kvGet('pset', 1), new Promise(r => setTimeout(() => r(undefined), 1500))]).catch(() => undefined), pid = S && /^[a-f0-9]{32}$/.test(String(S.id || '')) ? String(S.id) : '';
      let clean = S !== undefined;   // 예전 주소의 서버 줄이 남지 않았나
      if (pid && !(sub && (await hx(String(sub.endpoint))).slice(0, 32) === pid)) { const r0 = S.a ? await call({ action: 'pushUnsub', id: pid, pd: await hx(S.a + '|off|' + pid) }) : null; clean = !!(r0 && r0.ok); }
      if (!sub) off = true;   // 이미 사라짐 — 표시만으로 다시 켜지지 않음
      for (let i = 0; i < 3 && sub && String(sub.endpoint) !== was; i++) {   // 끄는 사이 주소가 바뀌었으면 새 주소도
        const ep = was = String(sub.endpoint || '');
        const r = await call({ action: 'pushUnsub', e: ep });
        const un = await sub.unsubscribe().catch(() => false);
        off = un === true || clean && !!(r && r.ok);
        sub = await self.registration.pushManager.getSubscription().catch(() => null);
      }
    }
  } catch (err) {}
  if (!off) { await put('pstop', was0); await put('poff', null); }
  return off;
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'stop') { e.waitUntil(stopHere()); return; }   // 창을 열지 않음
  const d = e.notification.data || {}, i = /^a(\d)$/.exec(String(e.action || '')), q = i && Array.isArray(d.q) ? d.q[+i[1]] : '';
  /* 맞춤형 비서톡 질문 단추: 그 질문을 내 비서가 손으로 친 질문처럼 바로 보내도록 주소 끝(#…&ask=)에 — 주소 끝(#)은 서버로 가지 않고, 화면이 읽자마자 지워요 */
  const u = d.u || ASST_URL, uq = q && /^\^q:/.test(q) ? u + (u.indexOf('#') >= 0 ? '&' : '#') + 'ask=' + encodeURIComponent(q.slice(0, 200)) : u;
  const kind = /^(om|dy):/.exec(String(d.id || '')) ? String(d.id).split(':')[0] : d.id === 'omt' ? 'omt' : '';   // 12/27 누른 수: 아침 원고(om·dy)·시험 알림(omt)만
  if (kind) e.waitUntil(pushAckSend(Object.assign({ t: kind }, kind !== 'omt' ? { mid: String(d.id).slice(kind.length + 1, kind.length + 1 + 40) } : {}), 'clk'));   // 창 열기와 따로(실패해도 화면 열림에 영향 없음)
  if (self.JDJ_ACKQ) e.waitUntil(self.JDJ_ACKQ.flush());   // 12/27 못 보낸 수신 기록 다시 보내기(누를 때는 휴대폰이 깨어 있음)
  e.waitUntil(asstOpen(uq));
});
