#!/usr/bin/env node
/* engine #416: 국토교통부 부동산중개업정보(공공데이터포털 apis.data.go.kr/1611000/nsdi/EstateBrkpgService — 전국 등록 사무소·영업 상태)가 이 키로 되는지 확인.
   출력: http·결과 코드·전체 건수·칸 이름·상태 분포만(사무소 이름·대표자·전화·주소 값은 찍지 않음). */
'use strict';
const K = (process.env.DATA_GO_KR_KEY || '').trim(), kp = /%[0-9A-Fa-f]{2}/.test(K) ? K : encodeURIComponent(K);
const urls = ['https://apis.data.go.kr/1611000/nsdi/EstateBrkpgService/attr/getEBOfficeInfo', 'http://apis.data.go.kr/1611000/nsdi/EstateBrkpgService/attr/getEBOfficeInfo'];
(async () => {
  for (const ld of ['41570', '11680']) for (const u of urls) {
    try {
      const r = await fetch(`${u}?serviceKey=${kp}&ldCode=${ld}&format=json&numOfRows=100&pageNo=1`, { signal: AbortSignal.timeout(60000) });
      const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
      const box = j && (j.EDOffices || j.EBOffices || (j.response && j.response.body) || j);
      const f = box && (box.field || (box.items && box.items.item) || box.items) || [], list = Array.isArray(f) ? f : [f], st = {};
      list.forEach(x => { if (x) { const s = String(x.sttusSeCodeNm || x.sttusSeCode || '?'); st[s] = (st[s] || 0) + 1; } });
      console.log(ld, u.slice(0, 5), 'http', r.status, 'total', box && (box.totalCount || box.total_count), '칸', list[0] ? Object.keys(list[0]).join(',') : '', '상태', JSON.stringify(st), 'raw:' + t.replace(/\s+/g, ' ').replace(K, '***').replace(kp, '***').replace(/[가-힣]{2,}(공인중개사|부동산)[^"<]*/g, '…').slice(0, 160));
    } catch (e) { console.log(ld, 'ERR', (e.cause && e.cause.code) || e.name); }
  }
})();
