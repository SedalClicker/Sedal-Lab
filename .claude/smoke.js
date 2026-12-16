// 빠른 점검: 다섯 페이지를 열어 스크립트 오류가 없는지, 주문 관리가 쓰는 해석 함수(window.SEDAL)가 살아 있는지 봐요.
// 실행: node .claude/smoke.js   (저장소 맨 위 폴더에서)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  fs.readFile(p, (e, buf) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(buf); });
});
(async () => {
  await new Promise(ok => server.listen(0, ok));
  const base = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();
  let bad = 0;
  for (const page of ['index.html', 'check.html', 'xmas/index.html', 'xmas/check.html', 'about/index.html', 'orders.html']) {
    const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + page, { waitUntil: 'load' });
    await pg.waitForTimeout(400);
    let note = '';
    if (page.endsWith('check.html')) {
      // 추천 조합 첫 코드를 해석해 가격이 나오는지 확인해요
      const r = await pg.evaluate(() => { const c = PRESETS[0].code, d = window.SEDAL && window.SEDAL.dec(c); return d ? { code: c, err: d.err || null, price: d.price, cat: window.SEDAL.cat().colors.length } : null; });
      if (!r || r.err || !(r.price > 0)) { errs.push('SEDAL.dec 실패: ' + JSON.stringify(r)); } else note = ` · ${r.code} → ${r.price}원 · 색 ${r.cat}개`;
    }
    // orders.html 은 외부 CDN(엑셀·Supabase)이 막힌 환경에서는 오류가 날 수 있어 참고로만 보여 줘요
    const soft = page === 'orders.html';
    if (errs.length && !soft) bad++;
    console.log(`${errs.length ? (soft ? '참고' : '실패') : '통과'}  ${page}${note}${errs.length ? '\n      ' + errs.slice(0, 3).join('\n      ') : ''}`);
    await pg.close();
  }
  await browser.close(); server.close();
  process.exit(bad ? 1 : 0);
})();
