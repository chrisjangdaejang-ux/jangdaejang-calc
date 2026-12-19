#!/usr/bin/env node
/* engine #416: 공공데이터포털 표준데이터(전국공인중개사사무소)·등록현황 파일의 '내려받기' 주소 찾기(키 없이 받는 공개 파일). 결과는 로그에만. */
'use strict';
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['https://www.data.go.kr/data/15107745/standard.do', 'https://www.data.go.kr/data/15063946/fileData.do', 'https://www.data.go.kr/data/15147784/fileData.do', 'https://api.data.go.kr/openapi/tn_pubr_public_med_office_api?serviceKey=x&pageNo=1&numOfRows=1&type=json'];
(async () => {
  for (const u of pages) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (data probe)' } });
      const t = await r.text();
      console.log('==', u, r.status, t.length);
      const pick = new Set();
      (t.match(/[^\n]{0,160}(fileDownload|Download|download|atchFileId|publicDataDetailPk|publicDataPk|uddi|stdData|dataSetFile)[^\n]{0,200}/g) || []).slice(0, 60).forEach(x => pick.add(x.trim().slice(0, 360)));
      [...pick].forEach(x => console.log('  ', x));
    } catch (e) { console.log('==', u, 'ERR', e.message); }
  }
})();
