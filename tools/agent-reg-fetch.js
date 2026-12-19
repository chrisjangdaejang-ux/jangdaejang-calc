#!/usr/bin/env node
/* engine #416: 국토교통부 중개사무소 등록현황(공공데이터포털 15063946, 시도·시군구별 집계 — 개인정보 없음)을 자동변환 API(odcloud)로 받아 out/agent-reg.json.
   표준데이터(사무소별)가 전국을 다 담는지 시군구별로 대조하는 데 씀. 키 = 저장소 비밀값 DATA_GO_KR_KEY(실행 기록에 안 찍음). */
'use strict';
const fs = require('fs'), path = require('path');
const K = (process.env.DATA_GO_KR_KEY || '').trim();
const kp = /%[0-9A-Fa-f]{2}/.test(K) ? K : encodeURIComponent(K);
const UDDI = process.env.REG_UDDI || 'uddi:fec486df-cac3-4f90-8a0d-f87a694112f9';
(async () => {
  if (!K) { console.log('DATA_GO_KR_KEY 없음'); process.exitCode = 1; return; }
  const rows = []; let total = 0, meta = null;
  for (let p = 1; p <= 20; p++) {
    let j = null, st = 0;
    for (let t = 1; t <= 8 && !j; t++) {
      try { const r = await fetch(`https://api.odcloud.kr/api/15063946/v1/${UDDI}?page=${p}&perPage=1000&returnType=JSON&serviceKey=${kp}`, { signal: AbortSignal.timeout(60000) }); st = r.status; const x = await r.text(); try { j = JSON.parse(x); } catch (e) { console.log('쪽', p, 'http', st, '형식 아님', x.replace(K, '***').replace(kp, '***').slice(0, 120)); } }
      catch (e) { console.log('쪽', p, '연결 오류', (e.cause && e.cause.code) || e.name); await new Promise(r => setTimeout(r, 3000 * t)); }
    }
    if (!j || !Array.isArray(j.data)) { console.log('쪽', p, '응답 이상', JSON.stringify(j || {}).replace(kp, '***').slice(0, 200)); break; }
    total = j.totalCount || total; meta = meta || Object.keys(j.data[0] || {});
    rows.push(...j.data);
    console.log('쪽', p, '받은', j.data.length, '누적', rows.length, '/', total);
    if (rows.length >= total || !j.data.length) break;
  }
  fs.mkdirSync(path.join(__dirname, '..', 'out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'out/agent-reg.json'), JSON.stringify({ src: '국토교통부 중개사무소 등록현황(data.go.kr 15063946, odcloud 자동변환 API)', uddi: UDDI, run: new Date().toISOString(), total, fields: meta, rows }));
  console.log('칸:', (meta || []).join(', '), '· 줄', rows.length);
})();
