// Run with Playwright available: BOOK_PASS from your local environment, node tests/poster-smoke.cjs .
// Optionally set CHROMIUM_PATH to an installed Chromium. The encrypted fixture is never modified.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

(async () => {
  const root = process.argv[2] || '.';
  assert.ok(process.env.BOOK_PASS, 'Set BOOK_PASS locally before running the smoke test');
  const any = '127.0.0.1';
  const server = http.createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const files = {'/':'index.html','/kniga.enc':'kniga.enc'};
    const type = {'/':'text/html; charset=utf-8','/kniga.enc':'application/octet-stream'};
    if (!(path in files) || !fs.existsSync(root+'/'+files[path])) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', type[path]); fs.createReadStream(root+'/'+files[path]).pipe(res);
  });
  await new Promise(resolve => server.listen(0, any, resolve));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
  try {
    for (const viewport of [{width:1280,height:800},{width:390,height:844}]) {
      const page = await browser.newPage({viewport, acceptDownloads:true});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://'+any+':'+server.address().port+'/');
      await page.locator('#pw').fill(process.env.BOOK_PASS);
      await page.locator('#go').click();
      await page.locator('#psvg .card').first().waitFor();
      const svg = page.locator('#psvg');
      const count = () => svg.locator('.card').count();
      const original = await count();
      const expected = await page.evaluate(() => new Set(UNITS.g.flatMap(g=>[g.c.id,...g.u.filter(u=>u.sp).map(u=>u.sp.id)])).size);
      const generations=await page.evaluate(() => new Set(UNITS.g.map(g=>g.gen)).size);
      assert.ok(original < expected, 'starts with a focused view');
      const transform = await svg.evaluate(el=>el.style.transform);
      const save = page.locator('#pexport');
      assert.equal(await save.count(), 1, 'there must be a dedicated vector export');
      const [download] = await Promise.all([page.waitForEvent('download'),save.click()]);
      const data = fs.readFileSync(await download.path(),'utf8');
      assert.ok(data.includes('<style>') && data.includes('xmlns="http://www.w3.org/2000/svg"'));
      assert.doesNotMatch(data, /data-id=|<script/); // Export omits private internal identifiers.
      assert.equal((data.match(/<g class="card(?: |")/g)||[]).length, expected);
      const valid=await page.evaluate(svgText=>{ const svgDocument=new DOMParser().parseFromString(svgText,'image/svg+xml'); return {errors:svgDocument.querySelectorAll('parsererror').length, rowLabels:svgDocument.querySelectorAll('text.gen').length}; },data);
      assert.deepEqual(valid,{errors:0,rowLabels:generations});
      assert.equal(await count(),original); assert.equal(await svg.evaluate(el=>el.style.transform),transform);
      await page.locator('#pall').click();
      assert.equal(await count(),expected);
      const fit = await svg.evaluate(el=>{
        const a=el.getBoundingClientRect(),b=document.getElementById('pwrap').getBoundingClientRect();
        return a.left>=b.left-1 && a.right<=b.right+1 && a.top>=b.top-1 && a.bottom<=b.bottom+1;
      });
      assert.ok(fit, 'show all fits the available screen');
      const collisions = await svg.evaluate(el=>{
        const rows=new Map();
        for(const rect of el.querySelectorAll('.cbg')){
          const key=rect.getAttribute('y'), a=rows.get(key)||[];
          a.push([+rect.getAttribute('x'),+rect.getAttribute('width')]); rows.set(key,a);
        }
        let count=0; for(const a of rows.values()){
          a.sort((a,b)=>a[0]-b[0]); for(let i=1;i<a.length;i++) if(a[i][0]<a[i-1][0]+a[i-1][1])count++;
        }
        return count;
      });
      assert.equal(collisions,0); assert.deepEqual(errors,[]);
      const noClipping=await page.locator('#ptools').evaluate(el=>el.scrollWidth<=el.clientWidth+1);
      assert.ok(noClipping);
      await page.locator('#tb1').click(); await page.locator('#v1').waitFor({state:'visible'});
      await page.locator('#tb2').click(); await page.locator('#v2').waitFor({state:'visible'});
      assert.equal(await count(),expected); assert.deepEqual(errors,[]);
      console.log(viewport.width+' px: '+expected+' complete cards across '+generations+' generations, no overlaps, fitted view, SVG export and preserved state');
      await page.close();
    }
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(err=>{console.error(err);process.exitCode=1;});
