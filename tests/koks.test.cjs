// BOOK_PASS=… [CHROMIUM_PATH=…] node tests/koks.test.cjs [mape]
// Pārbauda šifrēto lapu tā, kā to redz radinieks. Personu vārdus izvadē nerāda.
const assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || '.');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.enc': 'application/octet-stream' };

// Pārbauda zīmēto koku pret datiem: katra ģimene ir viena savienota līnija, un līnijas nejaucas.
const inspect = () => {
  const S = KOKS.state(), cards = new Map([...document.querySelectorAll('#psvg .card')].map(n => { const r = n.querySelector('.cbg'); return [n.dataset.id, { x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') }]; }));
  const out = { mode: S.mode, cards: cards.size, nodes: document.querySelectorAll('#psvg .card').length, overlap: 0, order: 0, lone: 0, broken: 0, relations: 0, merged: 0, overCard: 0, tight: 0 };
  const list = [...cards.values()];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (a.x < b.x + b.w - .5 && b.x < a.x + a.w - .5 && a.y < b.y + b.h - .5 && b.y < a.y + a.h - .5) out.overlap++; }
  const seg = new Map(), all = [];
  document.querySelectorAll('#psvg .drop').forEach(n => {
    const k = n.dataset.familyKey; let x, y; if (!seg.has(k)) seg.set(k, []);
    for (const m of n.getAttribute('d').matchAll(/([MHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
      if (m[1] === 'M') { x = +m[2]; y = +m[3]; continue; }
      const x2 = m[1] === 'H' ? +m[2] : x, y2 = m[1] === 'V' ? +m[2] : y, s = { k, x1: Math.min(x, x2), x2: Math.max(x, x2), y1: Math.min(y, y2), y2: Math.max(y, y2) }; seg.get(k).push(s); all.push(s); x = x2; y = y2;
    }
  });
  const near = (a, b) => a.x1 <= b.x2 + .6 && b.x1 <= a.x2 + .6 && ((a.y1 <= b.y2 + .6 && b.y1 <= a.y2 + .6) || (Math.abs(a.x1 - b.x1) < .1 && Math.abs(a.x2 - a.x1) < .1 && Math.abs(b.x2 - b.x1) < .1 && a.y1 <= b.y2 + 9.2 && b.y1 <= a.y2 + 9.2));
  const touches = (s, c, top) => top ? s.x1 >= c.x + 4 && s.x2 <= c.x + c.w - 4 && Math.abs(s.y2 - c.y) < .6 : (s.x1 >= c.x + 4 && s.x2 <= c.x + c.w - 4 && Math.abs(s.y1 - c.y - c.h) < .6) || ((Math.abs(s.x1 - c.x - c.w) < .6 || Math.abs(s.x2 - c.x) < .6) && s.y1 > c.y && s.y1 < c.y + c.h);
  KOKS.families.forEach(f => {
    const ps = f.parents.filter(p => cards.has(p)), ks = f.kids.filter(k => cards.has(k)); if (!ps.length || (!ks.length && ps.length < 2)) return;
    if (ks.length && ps.length !== f.parents.length) out.lone++; // bērnam nedrīkst trūkt otra zināmā vecāka
    ks.forEach(k => ps.forEach(p => { out.relations++; if (cards.get(p).y >= cards.get(k).y) out.order++; }));
    const ss = seg.get(f.key) || []; if (!ss.length) { out.broken++; return; }
    const seen = new Set([0]), q = [0]; while (q.length) { const a = ss[q.pop()]; ss.forEach((b, i) => { if (!seen.has(i) && near(a, b)) { seen.add(i); q.push(i); } }); }
    if (seen.size !== ss.length) out.broken++;
    ps.forEach(p => { if (!ss.some(s => touches(s, cards.get(p), false))) out.broken++; }); ks.forEach(k => { if (!ss.some(s => touches(s, cards.get(k), true))) out.broken++; });
  });
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (a.k === b.k) continue; const av = a.x2 - a.x1 < .1, bv = b.x2 - b.x1 < .1;
    if (av && bv && Math.abs(a.x1 - b.x1) < 2.5 && a.y1 < b.y2 - .5 && b.y1 < a.y2 - .5) out.merged++;
    if (!av && !bv && Math.abs(a.y1 - b.y1) < 2.5 && a.x1 < b.x2 - .5 && b.x1 < a.x2 - .5) out.merged++;
    if (av !== bv) { const v = av ? a : b, h = av ? b : a; if (h.x1 < v.x1 - .6 && h.x2 > v.x1 + .6 && h.y1 > v.y1 + .6 && h.y1 < v.y2 - .6) out.merged++; }
  }
  all.forEach(s => list.forEach(c => { if (s.x1 < c.x + c.w - 1 && s.x2 > c.x + 1 && s.y1 < c.y + c.h - 1 && s.y2 > c.y + 1) out.overCard++; }));
  return out;
};
// Zīmētais koks: neviena lapa neskar citu lapu vai zaru, neviens vārds nav uz zara.
const checkDrawn = () => {
  const svg = document.getElementById('koks'), up = svg.getScreenCTM().inverse(), bad = [], box = e => { const b = e.getBBox(), m = up.multiply(e.getScreenCTM()), c = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m)); return { x1: Math.min(...c.map(p => p.x)), x2: Math.max(...c.map(p => p.x)), y1: Math.min(...c.map(p => p.y)), y2: Math.max(...c.map(p => p.y)) }; };
  const wood = [...svg.querySelectorAll('#b path,#b circle,#t path')].map(e => ({ e, ...box(e), fill: !!e.closest('#b') }));
  const leaves = [...svg.querySelectorAll('.lapa')].map(g => { const e = g.querySelector('.p'), m = up.multiply(e.getScreenCTM()), L = e.getTotalLength(), pts = []; for (let i = 0; i < 48; i++) { const q = e.getPointAtLength(L * i / 48); pts.push(new DOMPoint(q.x * .955, q.y * .955)); } g.querySelectorAll('text').forEach(n => { const b = n.getBBox(); for (let i = 0; i <= 12; i++) for (const y of [.2, .55, .9]) pts.push(new DOMPoint(b.x + b.width * i / 12, b.y + b.height * y)); }); return { g, e, inv: m.inverse(), pts: pts.map(q => q.matrixTransform(m)), ...box(e) }; });
  const hit = (a, b) => a.x1 < b.x2 + 3 && b.x1 < a.x2 + 3 && a.y1 < b.y2 + 3 && b.y1 < a.y2 + 3;
  leaves.forEach((a, i) => {
    wood.forEach(w => { if (hit(a, w) && a.pts.some(q => w.fill ? w.e.isPointInFill(q) : w.e.isPointInStroke(q))) bad.push('zars ' + i); });
    leaves.forEach((b, j) => { if (i !== j && hit(a, b) && a.pts.some(q => b.e.isPointInFill(q.matrixTransform(b.inv)))) bad.push('lapa ' + i + '/' + j); });
    a.g.querySelectorAll('text').forEach(n => { const b = n.getBBox(); [[b.x + 1, b.y + b.height * .3], [b.x + b.width - 1, b.y + b.height * .3], [b.x + 1, b.y + b.height * .75], [b.x + b.width - 1, b.y + b.height * .75]].forEach(([x, y]) => { if (!a.e.isPointInFill(new DOMPoint(x, y))) bad.push('teksts ārpus lapas ' + i); }); });
  });
  return bad;
};
const clean = r => { for (const k of ['overlap', 'order', 'lone', 'broken', 'merged', 'overCard']) assert.equal(r[k], 0, k + ' ' + JSON.stringify(r)); assert.equal(r.nodes, r.cards, 'katrs cilvēks vienreiz'); };

(async () => {
  assert.ok(process.env.BOOK_PASS, 'Vajag BOOK_PASS');
  const plain = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'koks-')), 'saturs.html');
  execFileSync('node', [path.join(__dirname, '../tools/kniga.cjs'), 'atslegt', path.join(root, 'kniga.enc'), plain]);
  const inner = fs.readFileSync(plain, 'utf8'); fs.rmSync(path.dirname(plain), { recursive: true });
  const U = JSON.parse(inner.match(/id="dati">(.*?)<\/script>/s)[1]), people = U.g.flatMap(g => [g.c, ...g.u.filter(u => u.sp).map(u => u.sp)]);
  assert.equal(new Set(people.map(p => p.id)).size, people.length, 'dubults ID datos');
  const ARCH = JSON.parse(inner.match(/id="arhivs">(.*?)<\/script>/s)[1]).people; Object.entries(ARCH).forEach(([i, v]) => assert.equal(U.marks[i] || 0, (v.photos.length ? 1 : 0) | (v.notes.length ? 2 : 0) | (v.books ? 4 : 0), 'zīmīte neatbilst kartītei'));
  // Bildes: katrs šifrētais fails atšifrējas un ir attēls, neviens fails nav lieks, un nešifrētu bilžu repozitorijā nav.
  const bkey = Buffer.from(U.ba, 'base64'), refs = new Map(Object.values(ARCH).flatMap(v => v.photos).map(x => [x.b, x])); assert.ok(refs.size > 100);
  for (const [b, x] of refs) { assert.match(b, /^[a-f0-9]{24}$/); const raw = fs.readFileSync(path.join(root, 'b', b + '.enc')), d = require('node:crypto').createDecipheriv('aes-256-gcm', bkey, raw.subarray(0, 12)); d.setAuthTag(raw.subarray(-16)); const im = Buffer.concat([d.update(raw.subarray(12, -16)), d.final()]); assert.ok(['ffd8', '8950', '5249'].includes(im.subarray(0, 2).toString('hex')) && x.w > 0 && x.h > 0, 'bilde'); }
  assert.deepEqual(fs.readdirSync(path.join(root, 'b')).sort(), [...refs.keys()].map(b => b + '.enc').sort());

  // Atklātajos failos nedrīkst būt neviena radinieka vārda, ID vai paroles.
  const open = fs.readdirSync(root, { recursive: true }).map(String).filter(f => !f.startsWith('.git') && /\.(html|js|cjs|css|md|txt)$/.test(f));
  for (const f of open) { const t = fs.readFileSync(path.join(root, f), 'utf8'); assert.ok(!people.some(p => (p.n || '').includes(' ') && !/nav (norādīt|zinām)/i.test(p.n) && t.includes(p.n)), 'personas vārds failā ' + f); assert.ok(!/@I\d{8,}@/.test(t) && !t.includes(process.env.BOOK_PASS), 'privāti dati failā ' + f); }

  const parents = new Map(); U.g.forEach(g => g.u.forEach(u => u.k.forEach(k => parents.set(k.id, [g.c.id, ...(u.sp ? [u.sp.id] : [])])))); (U.extra || []).forEach(f => f.children.forEach(c => { if (!parents.has(c)) parents.set(c, f.parents); }));
  const ancestors = id => { const s = new Set(), q = [id]; while (q.length) (parents.get(q.pop()) || []).forEach(p => { if (!s.has(p)) { s.add(p); q.push(p); } }); return s; };
  const named = people.filter(p => p.n && !/nav (norādīt|zinām)/i.test(p.n));
  const drawnTarget = named.find(p => p.n.split(' ').length === 2 && named.filter(q => q.n.includes(p.n)).length === 1);
  // Mans ciltskoks: senči, brāļi un māsas ar abiem vecākiem, partneri un visi pēcnācēji.
  const unions = U.g.flatMap(g => g.u.map(u => ({ ps: [g.c.id, ...(u.sp ? [u.sp.id] : [])], ks: u.k.map(k => k.id) })).filter(f => f.ps.length > 1 || f.ks.length)); const inUnion = new Set(unions.flatMap(f => f.ks)); (U.extra || []).forEach(f => { const ks = f.children.filter(c => !inUnion.has(c)); if (ks.length || f.parents.length > 1) unions.push({ ps: f.parents, ks }); });
  const kinOf = id => { const out = new Set([id, ...ancestors(id)]), mine = new Set(parents.get(id) || []); unions.forEach(f => { if (f.ks.length && f.ps.some(p => mine.has(p))) [...f.ps, ...f.ks].forEach(x => out.add(x)); }); const seen = new Set([id]), q = [id]; while (q.length) { const x = q.pop(); unions.forEach(f => { if (f.ps.includes(x)) { f.ps.forEach(p => out.add(p)); f.ks.forEach(k => { out.add(k); if (!seen.has(k)) { seen.add(k); q.push(k); } }); } }); } for (let n = -1; n !== out.size;) { n = out.size; unions.forEach(f => { if (f.ks.some(k => out.has(k)) && f.ps.some(p => out.has(p))) f.ps.forEach(p => out.add(p)); }); } return out; };
  const home = people.find(p => p.id === U.homeId), loner = named.find(p => !parents.has(p.id) && kinOf(p.id).size <= 2 && !unions.some(f => f.ps.includes(p.id) && f.ks.length) && people.filter(x => x.n === p.n).length === 1 && p.n.split(' ').length > 1);

  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', MIME[path.extname(f)] || 'text/plain'); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    for (const [name, width, height, touch] of [['dators', 1440, 900], ['planšete', 820, 1180, true], ['telefons', 390, 844, true], ['mazs telefons', 360, 640, true]]) {
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: !!touch, hasTouch: !!touch, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(30000);
      await page.goto(url); await page.fill('#pw', 'nepareiza'); await page.click('#go'); await page.waitForFunction(() => /neder/.test(document.getElementById('msg').textContent));
      await page.fill('#pw', process.env.BOOK_PASS); await page.click('#go');

      // Kā tevi sauc?
      await page.waitForSelector('#vards'); assert.ok(await page.isVisible('#sakums'));
      const typed = home.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); await page.fill('#vards', typed); // bez garumzīmēm
      const first = page.locator('#vardi button').first(); assert.equal(await first.getAttribute('data-id'), home.id); assert.match(await first.innerText(), /Vecāki: /);
      await page.fill('#vards', 'zzzz'); assert.match(await page.innerText('#cik'), /kokā nav/); assert.equal(await page.locator('#vardi button').count(), 0);
      await page.fill('#vards', typed); await first.click(); assert.ok(!(await page.isVisible('#sakums')));

      // Mans ciltskoks: tieši visi savējie, un paša kartīte nav zem pogām.
      const up = ancestors(home.id), kin = kinOf(home.id), mine = await page.evaluate(inspect); clean(mine); assert.equal(mine.mode, 'mine'); assert.equal(mine.cards, kin.size);
      assert.deepEqual(new Set(await page.$$eval('#psvg .card', n => n.map(x => x.dataset.id))), kin);
      const free = await page.evaluate(() => { const r = document.querySelector('.card.home .cbg').getBoundingClientRect(), bad = []; for (const [x, y] of [[r.left + 5, r.top + 5], [r.right - 5, r.top + 5], [r.left + 5, r.bottom - 5], [r.right - 5, r.bottom - 5], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]]) { const e = document.elementFromPoint(x, y); if (!e || !e.closest('.card.home')) bad.push([x, y]); } return bad; });
      assert.deepEqual(free, [], 'izvēlētā kartīte ir aizsegta');
      const spill = await page.evaluate(() => [...document.querySelectorAll('#bar button,#bar input,#ptools button,.ctl button,#kas,#views')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1); }).map(e => e.id)); assert.deepEqual(spill, [], 'pogas ārpus ekrāna');
      const small = await page.evaluate(() => [...document.querySelectorAll('#views button,#ptools>button,.ctl button,#q')].filter(e => e.getBoundingClientRect().height && e.getBoundingClientRect().height < 37).map(e => e.id)); assert.deepEqual(small, []);
      await page.click('#pfit'); const faces = await page.evaluate(inspect); assert.equal(faces.cards, kin.size); assert.equal(faces.overlap, 0); await page.click('#pfit');

      // Viss koks: visi, bez pārklāšanās, zelta līnija tikai tiešajai līnijai.
      await page.click('#tb2'); const whole = await page.evaluate(inspect); clean(whole); assert.equal(whole.cards, people.length); assert.ok(whole.relations > 500);
      assert.deepEqual(new Set(await page.$$eval('#psvg .card.line', n => n.map(x => x.dataset.id))), new Set([...up, home.id])); assert.equal(await page.locator('.gline').count(), 1);
      const inside = await page.evaluate(() => { const r = document.querySelector('.card.home').getBoundingClientRect(); return r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight; }); assert.ok(inside);
      // Radi ar vēl nezināmu radniecību: raustīta saite, nekur netiek saukti par senčiem vai pēcnācējiem.
      const soft = (U.rad || []).filter(r => people.some(p => p.id === r.a) && people.some(p => p.id === r.b)); assert.equal(await page.locator('#psvg .soft').count(), soft.length, 'raustītās saites');
      for (const r of soft) { const txt = await page.evaluate(r => { document.querySelector('.card[data-id="' + r.b + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); const t = document.getElementById('person-kin').textContent; document.getElementById('person-card').close(); return t; }, r); assert.ok(txt.endsWith(r.t), 'radniecības paraksts'); }
      await page.click('#pfit'); assert.equal(await page.locator('#psvg .card').count(), people.length);
      const fits = await page.evaluate(() => { const r = document.getElementById('psvg').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }); assert.ok(fits, 'kopskats neietilpst');
      for (let i = 0; i < 7; i++) await page.click('#pin'); assert.ok(!(await page.evaluate(() => document.getElementById('psvg').classList.contains('far'))), 'tuvinot jāatgriežas kartītēm'); assert.equal((await page.evaluate(inspect)).overlap, 0);

      // Zari: aizver un atver.
      await page.click('#phome'); const before = await page.locator('.card').count(); await page.evaluate(() => document.querySelector('.ftog').dispatchEvent(new MouseEvent('click', { bubbles: true }))); const closed = await page.locator('.card').count(); assert.ok(closed < before); clean(await page.evaluate(inspect));
      await page.click('#more'); await page.click('#pnone'); clean(await page.evaluate(inspect)); assert.equal(await page.locator('.card.home').count(), 1); await page.click('#more'); await page.click('#pall'); assert.equal(await page.locator('.card').count(), people.length);

      // Katru zaru aizver atsevišķi: palikušajiem līnijas nedrīkst pārtrūkt. (Otrs vecāks drīkst būt aizvērtajā zarā.)
      if (name === 'dators') for (const k of await page.$$eval('.ftog', n => n.map(x => x.dataset.t))) { await page.evaluate(k => document.querySelector('.ftog[data-t="' + k + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })), k); const r = await page.evaluate(inspect); assert.ok(r.cards < people.length, 'zars neaizveras'); clean({ ...r, lone: 0 }); await page.click('#more'); await page.click('#pall'); }

      // Radniecība: abi virzieni pareizi, ceļš sākas un beidzas ar izvēlētajiem. Dzimšanas dienas sakārtotas, ziņas poga strādā.
      const extra = await page.evaluate(() => {
        const K = window.KOKS, f = K.families.filter(x => x.parents.length === 2 && x.kids.length > 1), bad = [];
        const sex = id => { for (const g of window.UNITS.g) for (const p of [g.c, ...g.u.map(u => u.sp)]) if (p && p.id === id) return p.x || ''; return ''; };
        for (const x of f) { const [a, b] = x.kids, r = K.rad.find(a, b), up = K.rad.find(a, x.parents[0]);
          if (!r || r.kind !== 'blood' || (sex(b) && !/^(brālis|māsa)$/.test(r.b[0])) || r.steps[0].id !== a || r.steps[r.steps.length - 1].id !== b) bad.push(['brāļi', a, b, r && r.b]);
          if (sex(x.parents[0]) && !/^(tēvs|māte)$/.test(up.b[0])) bad.push(['vecāks', a, up.b]); }
        const days = K.birthdays(new Date(2027, 1, 1));
        return { bad, n: f.length, days: days.length, sorted: days.every((d, i) => !i || days[i - 1].next <= d.next), today: days.filter(d => d.days < 0 || d.days > 366).length };
      });
      const texts = await page.evaluate(() => { const o = []; for (const v of Object.values(JSON.parse(document.getElementById('arhivs').textContent).people)) { o.push(...(v.notes || []), ...(v.photos || []).map(x => x.caption || '')); } o.push(...Object.values(window.UNITS.yn || {})); return o; });
      assert.ok(texts.length > 100 && !texts.some(t => /\bgeni\b|\[koks\]|@@|^#/i.test(t)), 'tekstos palikušas tehniskas atsauces');
      assert.deepEqual(extra.bad, []); assert.ok(extra.n > 20 && extra.days > 5 && extra.sorted && !extra.today, 'dzimšanas dienas');
      // Bildes kartītē ielādējas, un lielajā skatā var pāršķirt uz nākamo.
      const many = Object.entries(ARCH).sort((a, b) => b[1].photos.length - a[1].photos.length)[0][0];
      await page.evaluate(id => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); KOKS.show(id); }, many); await page.waitForTimeout(500);
      await page.evaluate(id => document.querySelector('.card[data-id="' + id + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })), many);
      await page.locator('#person-photos img').first().scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelector('#person-photos img').naturalWidth > 0);
      await page.locator('#person-photos button').first().click(); await page.waitForFunction(() => document.querySelector('#foto-in img').naturalWidth > 0);
      const cap = await page.innerText('#foto-cap'); await page.click('#foto-uz'); assert.notEqual(await page.innerText('#foto-cap'), cap); await page.waitForFunction(() => document.querySelector('#foto-in img').naturalWidth > 0);
      await page.click('#foto-x'); await page.click('#person-close'); await page.evaluate(id => KOKS.show(id), home.id); await page.waitForTimeout(400);
      { // garai kartītei ir saturs, tas aizved līdz stāstam, un krustiņš vienmēr ir redzams
        const garas = await page.evaluate(() => { const el = document.getElementById('person-card'), out = []; for (const id of KOKS.people ? KOKS.people() : [...document.querySelectorAll('.card')].map(n => n.dataset.id)) { document.querySelector('.card[data-id="' + id + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); const n = document.querySelectorAll('#person-notes h3').length, nav = document.getElementById('person-saturs'); out.push([id, n, nav.hidden]); el.close(); } return out; });
        assert.ok(garas.every(g => g[2] === (g[1] < 3)), 'garas kartītes saturs'); const g = garas.sort((a, b) => b[1] - a[1])[0];
        if (g && g[1] >= 3) { await page.locator('.card[data-id="' + g[0] + '"]').evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await page.click('#person-saturs .st'); assert.equal(await page.locator('#saturs-l button').count(), g[1]); await page.locator('#saturs-l button').last().click(); await page.waitForFunction(() => document.getElementById('person-card').scrollTop > 300); await page.waitForTimeout(700);
          assert.ok(await page.evaluate(() => { const r = document.getElementById('person-close').getBoundingClientRect(), d = document.getElementById('person-card').getBoundingClientRect(); return r.top >= d.top && r.bottom <= d.bottom; }), 'krustiņš redzams'); await page.click('#pc-up button'); await page.waitForFunction(() => document.getElementById('person-card').scrollTop < 60); await page.click('#person-close'); }
      }
      // Kapavietu karte: katrs punkts atver savu sadaļu, neviens uzraksts neiziet ārpus kartes, visi cilvēki ir kokā.
      const graves = await page.evaluate(() => {
        KOKS.kapi(); const map = document.getElementById('karte').getBoundingClientRect(), bad = [], ids = new Set(UNITS.g.flatMap(g => [g.c, ...g.u.map(u => u.sp)]).filter(Boolean).map(p => p.id));
        const pins = [...document.querySelectorAll('.kvp')]; let total = 0;
        for (const pin of pins) { const r = pin.querySelector('span').getBoundingClientRect(); if (r.left < map.left || r.right > map.right || r.top < map.top || r.bottom > map.bottom) bad.push('ārpus'); total += +pin.querySelector('i').textContent; pin.click(); if (!document.querySelector('.kvieta.on')) bad.push('nav sadaļas'); }
        for (const p of UNITS.kapi.p) if (!ids.has(p.i) || !UNITS.kapi.pl[p.k] || (p.u && !p.u.startsWith('https://'))) bad.push('ieraksts');
        const away = UNITS.kapi.p.filter(p => !UNITS.kapi.pl[p.k].l && !UNITS.kapi.pl[p.k].g).length; document.getElementById('kapi').close();
        return { bad, pins: pins.length, sum: total + away === UNITS.kapi.p.length };
      });
      assert.deepEqual(graves.bad, []); assert.ok(graves.pins > 5 && graves.sum, 'kapavietu karte');
      for (const [button, dialog] of [['#p-radi', '#radi'], ['#p-dienas', '#dienas'], ['#p-kapi', '#kapi'], ['#p-labot', '#labot']]) {
        await page.click('#more'); await page.click(button); assert.ok(await page.$eval(dialog, d => d.open), dialog + ' neatveras');
        assert.ok(await page.$eval(dialog, d => d.scrollWidth <= d.clientWidth + 1), dialog + ' ir par platu');
        if (dialog === '#labot') assert.match(await page.getAttribute('#lb-epasts', 'href'), /^mailto:[^?@]+@[^?]+\?subject=/);
        await page.click(dialog + ' [data-x]');
      }

      // Meklēšana atrod cilvēku un pēc tam atgriež iepriekšējo skatu.
      await page.click('#tb0'); await page.fill('#q', loner.n); await page.waitForSelector('.card.cur'); assert.equal(await page.locator('.card.cur').getAttribute('data-id'), loner.id); await page.fill('#q', ''); await page.waitForFunction(() => KOKS.state().mode === 'mine');

      // Cilvēka kartīte.
      await page.locator('.card.home').click(); assert.equal(await page.innerText('#person-title'), home.n); assert.ok(await page.locator('#person-relations button').count()); if (await page.locator('#person-photos button').count()) { await page.locator('#person-photos button').first().click(); assert.ok(await page.isVisible('#foto')); await page.click('#foto-x'); }
      await page.locator('#person-relations button').first().click(); assert.notEqual(await page.innerText('#person-title'), home.n); await page.click('#person-show-ancestors'); assert.match(await page.innerText('#kas'), /Atpakaļ pie manis/); clean(await page.evaluate(inspect)); await page.click('#kas button'); assert.equal(await page.evaluate(() => KOKS.state().vp), home.id);

      // Radinieku grāmatas: katram autoram redzamas visas, saites drošas un atveras jaunā cilnē.
      for (const [id, v] of Object.entries(ARCH).filter(([, v]) => v.books)) {
        await page.evaluate(id => { KOKS.choose(id); document.querySelector('.card.home').dispatchEvent(new MouseEvent('click', { bubbles: true })); }, id);
        assert.equal(await page.locator('#person-books .gramata').count(), v.books.length); assert.ok(await page.evaluate(() => document.getElementById('person-notes').compareDocumentPosition(document.getElementById('person-books')) & 4), 'grāmatām jābūt zem biogrāfijas'); const links = await page.$$eval('#person-books a', n => n.map(a => [a.protocol, a.target, a.rel])); assert.equal(links.length, v.books.filter(b => b.u).length); links.forEach(l => assert.deepEqual(l, ['https:', '_blank', 'noopener noreferrer']));
        assert.ok(await page.evaluate(() => { const d = document.getElementById('person-card'); return d.scrollWidth <= d.clientWidth + 1; }), 'grāmatas neietilpst kartītē'); await page.click('#person-close');
      }
      await page.evaluate(id => KOKS.choose(id), home.id);

      // Atceras cilvēku; cilvēku bez zināmiem vecākiem rāda kopējā kokā.
      await page.reload(); await page.waitForSelector('.card.home'); assert.ok(!(await page.isVisible('#sakums'))); assert.equal(await page.locator('.card').count(), kin.size);
      await page.click('#viewpoint-open'); await page.fill('#vards', loner.n); await page.locator('#vardi button').first().click(); assert.equal(await page.evaluate(() => KOKS.state().mode), 'all'); assert.match(await page.innerText('#kas'), /vēl nav/);

      // Zīmētais koks un attēls.
      // Senču loks: katrs zināmais sencis savā vietā, tukšās vietas tikai līdz piektajai paaudzei, vārdi neiziet no savas vietas.
      const saknes = [home.id, ...await page.evaluate(() => { const c = KOKS.families.flatMap(f => f.kids); return [c[7], c[90], c[c.length - 3]]; })];
      await page.click('#tb3'); assert.equal(await page.evaluate(() => KOKS.state().mode), 'loks'); assert.ok(await page.isVisible('#lkp')); assert.ok(!await page.isVisible('#find'));
      for (const id of saknes) {
        const r = await page.evaluate(id => {
          KOKS.loks.open(id); const par = {}, name = {}; UNITS.g.forEach(g => [g.c, ...g.u.map(u => u.sp)].filter(Boolean).forEach(p => name[p.id] = p.n)); KOKS.families.forEach(f => f.kids.forEach(k => { par[k] = [...new Set([...(par[k] || []), ...f.parents])]; }));
          const lv = []; (function go(x, g) { if (g) (lv[g] = lv[g] || new Set()).add(x); if (g < 14) (par[x] || []).filter(p => !/nav (zinām|norādīt)/.test(name[p])).slice(0, 2).forEach(p => go(p, g + 1)); })(id, 0);
          const got = [], sl = KOKS.loks.slots(); sl.forEach(n => { if (n.id && n.g) (got[n.g] = got[n.g] || new Set()).add(n.id); }); const visi = sl.filter(n => n.id && n.g).map(n => n.id), divreiz = visi.length - new Set(visi).size; let ara = 0, texts = 0;
          document.querySelectorAll('#lsvg .sl[data-g]').forEach(g => { const p = g.querySelector('path'), t = g.querySelector('text'); if (!p || !t) return; texts++; const b = t.getBBox(), m = p.getScreenCTM().inverse().multiply(t.getScreenCTM()); [[b.x, b.y + b.height * .16], [b.x + b.width, b.y + b.height * .16], [b.x, b.y + b.height * .86], [b.x + b.width, b.y + b.height * .86]].forEach(c => { if (!p.isPointInFill(new DOMPoint(c[0], c[1]).matrixTransform(m))) ara++; }); });
          return { divreiz, lv: Array.from(lv, z => z ? z.size : 0).join(), got: Array.from(got, z => z ? z.size : 0).join(), ara, texts, dzili: sl.filter(n => !n.id && !n.same && n.g > 5).length, pasi: sl.filter(n => n.same && !visi.includes(n.same)).length, atkartoti: sl.filter(n => n.same).length, tuksi: document.querySelectorAll('#lsvg .tuks').length, vards: document.querySelector('#lkn input').value };
        }, id);
        assert.equal(r.got, r.lv, 'loka paaudzes'); assert.equal(r.ara, 0, 'vārds ārpus vietas ' + JSON.stringify(r)); assert.equal(r.dzili, 0); assert.equal(r.pasi, 0, 'atkārtojums bez pamata vietas'); if (id === home.id) { assert.equal(r.divreiz, 0, 'sencis lokā divreiz'); assert.equal(r.atkartoti, 2, 'kopīgie vecvecāki'); } assert.ok(r.vards);
      }
      await page.fill('#lkn input', people.find(p => p.id === saknes[1]).n); assert.ok(await page.locator('#lkn li button').count()); await page.locator('#lkn li button').first().click(); assert.ok(await page.evaluate(() => KOKS.loks.who()));
      // Pēcnācēju loks tajā pašā lapā: katrs bērns un mazbērns, vārdi un sejas savās vietās.
      const saules = await page.evaluate(() => { const ch = {}; KOKS.families.forEach(f => f.parents.forEach(p => f.kids.forEach(k => (ch[p] = ch[p] || new Set()).add(k)))); const n = id => { const z = new Set(); (function go(x) { (ch[x] || []).forEach(k => { if (!z.has(k)) { z.add(k); go(k); } }); })(id); return z.size; }; return Object.keys(ch).map(id => [id, n(id)]).sort((a, b) => b[1] - a[1]).filter((x, i) => i < 2 || i % 29 === 0); });
      await page.click('#lm2'); assert.equal(await page.evaluate(() => location.hash), '#pecnaceji');
      for (const [id, n] of saules) {
        const r = await page.evaluate(id => { KOKS.loks.open(id, 'pecnaceji'); let ara = 0; document.querySelectorAll('#lsvg .sl[data-g]').forEach(g => { const p = g.querySelector('path'), t = g.querySelector('text'), c = g.querySelector('.seja'); if (!p) return; if (t) { const b = t.getBBox(), m = p.getScreenCTM().inverse().multiply(t.getScreenCTM()); [[b.x, b.y + b.height * .16], [b.x + b.width, b.y + b.height * .16], [b.x, b.y + b.height * .86], [b.x + b.width, b.y + b.height * .86]].forEach(q => { if (!p.isPointInFill(new DOMPoint(q[0], q[1]).matrixTransform(m))) ara++; }); } if (c) for (let k = 0; k < 8; k++) if (!p.isPointInFill(new DOMPoint(+c.getAttribute('cx') + Math.cos(k * .785) * (+c.getAttribute('r') - 1), +c.getAttribute('cy') + Math.sin(k * .785) * (+c.getAttribute('r') - 1)))) ara++; }); return { n: new Set(KOKS.loks.slots().filter(s => s.g).map(s => s.id)).size, ara, txt: document.getElementById('lkk').textContent, poga: document.getElementById('lkc').hidden }; }, id);
        assert.equal(r.n, n, 'pēcnācēju skaits'); assert.equal(r.ara, 0, 'pēcnācēju loks ' + JSON.stringify([id, r])); assert.match(r.txt, new RegExp('ir ' + n + ' ')); assert.ok(r.poga);
      }
      // Divi cilvēki: zeltā ir tieši kopīgie senči.
      await page.click('#lm1');
      { const pari = await page.evaluate(() => { const k = KOKS.families.flatMap(f => f.kids); return [[k[3], k[4]], [k[40], k[120]], [k[k.length - 1], k[k.length - 9]]]; });
        for (const [a, b] of pari) { const r = await page.evaluate(([a, b]) => { const par = {}; KOKS.families.forEach(f => f.kids.forEach(k => par[k] = [...new Set([...(par[k] || []), ...f.parents])])); const nm = {}; UNITS.g.forEach(g => [g.c, ...g.u.map(u => u.sp)].filter(Boolean).forEach(p => nm[p.id] = p.n)); const L = x => { const z = new Set(); (function go(q) { if (z.has(q) || /nav (zinām|norādīt)/.test(nm[q])) return; z.add(q); (par[q] || []).forEach(go); })(x); return z; }; const A = L(a), B = L(b), want = [...A].filter(x => B.has(x)).sort().join(); KOKS.loks.open(a, 'senci'); KOKS.loks.compare(b); const got = KOKS.loks.common().sort().join(), gold = new Set([...document.querySelectorAll('#lsvg .kop')].map(n => n.dataset.id)); return { want, got, gold: gold.size, need: [...new Set(want ? want.split(',') : [])].filter(x => x !== a).length, txt: document.getElementById('lkt').textContent }; }, [a, b]); assert.equal(r.got, r.want, 'kopīgie senči'); assert.equal(r.gold, r.need); assert.ok(r.txt.length > 5); }
        await page.click('#lkx'); assert.equal(await page.locator('#lsvg .kop').count(), 0); }
      // Mūžu josla: katram sencim ar zināmu gadu sava līnija, vecums sakrīt ar gadiem.
      await page.evaluate(id => KOKS.loks.open(id, 'senci'), home.id); await page.click('#lm3'); assert.ok(await page.isVisible('#jwrap')); assert.ok(!await page.isVisible('#lwrap'));
      { const want = people.filter(p => p.y && (p.id === home.id || (function anc(x, seen) { return [...(parents.get(x) || [])].some(q => q === p.id || (!seen.has(q) && (seen.add(q), anc(q, seen)))); })(home.id, new Set()))).length; assert.equal(await page.locator('#jl .jr').count(), want, 'mūžu joslas rindas');
        await page.locator('#je button[data-y="1949"]').click(); const bad = await page.evaluate(() => { const y = {}; UNITS.g.forEach(g => [g.c, ...g.u.map(u => u.sp)].filter(Boolean).forEach(p => y[p.id] = p.y)); return [...document.querySelectorAll('#jl .jr')].filter(r => { const m = /^\*?(\d{4})(?:–(\d{4})\??)?$/.exec(y[r.dataset.id]), t = r.querySelector('.jg').textContent, on = m && +m[1] <= 1949 && (m[2] ? +m[2] >= 1949 : +m[1] >= 1930); return on ? t !== String(1949 - m[1]) : t !== ''; }).length; }); assert.equal(bad, 0, 'vecums 1949. gadā');
        await page.focus('#jr'); await page.keyboard.press('ArrowLeft'); assert.equal(await page.getAttribute('#jr', 'aria-valuenow'), '1948');
        assert.ok(await page.evaluate(() => { const w = document.getElementById('jwrap'); return w.scrollWidth <= w.clientWidth + 1; }), 'mūžu josla neizplūst sānis'); await page.locator('#jl .jr').first().click(); assert.ok(await page.isVisible('#person-card')); await page.click('#person-close'); }
      await page.click('#lm1'); await page.evaluate(id => KOKS.loks.open(id, 'senci'), home.id);
      if (await page.locator('#lsvg .tuks').count()) { await page.locator('#lsvg .tuks').first().evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true }))); assert.ok(await page.isVisible('#labot')); await page.keyboard.press('Escape'); }
      if (width > 760) await page.click('#tb1'); else { await page.click('#more'); await page.click('#tb1t'); }
      assert.ok(await page.isVisible('#koks')); assert.ok(!(await page.isVisible('#person-card')));
      const drawn = await page.evaluate(() => { const l = [...document.querySelectorAll('#koks .lapa')]; return { n: l.length, ids: new Set(l.map(e => e.dataset.id)).size, names: l.map(e => [e.dataset.id, [...e.querySelectorAll('text')].map(x => x.textContent).join(' ')]) }; });
      assert.equal(drawn.n, people.length); assert.equal(drawn.ids, people.length, 'zīmētajā kokā katrs cilvēks tieši vienu reizi');
      // Vārdi lapās atbilst datiem.
      { const flat = s => s.replace(/\s+/g, '').normalize('NFC'), by = new Map(people.map(p => [p.id, flat(p.n)])); for (const [id, text] of drawn.names) assert.ok(flat(text).startsWith(by.get(id)), text); }
      if (width === 1440) { const bad = await page.evaluate(checkDrawn); assert.deepEqual(bad, [], 'zīmētajā kokā kaut kas pārklājas'); }
      await page.fill('#q', drawnTarget.n); await page.waitForTimeout(350); assert.ok(await page.evaluate(id => { const r = document.querySelector('#koks .lapa.cur')?.getBoundingClientRect(); return !!r && r.x > 0 && r.right < innerWidth && r.y > 0 && r.bottom < innerHeight && r.width > 60; }), 'meklēšana zīmētajā kokā');
      await page.locator('#koks .lapa.cur').evaluate(n => n.dispatchEvent(new MouseEvent('click', { bubbles: true }))); assert.ok(await page.isVisible('#person-card')); await page.click('#person-close'); await page.fill('#q', ''); await page.click('#tb2');
      await page.click('#more'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('#pexport')]), svg = fs.readFileSync(await file.path(), 'utf8'); assert.equal((svg.match(/<g class="card/g) || []).length, people.length); assert.doesNotMatch(svg, /data-id=|<script|@I\d/);
      assert.ok(await page.evaluate(t => !new DOMParser().parseFromString(t, 'image/svg+xml').querySelector('parsererror'), svg));

      // Personīgais koks ir pareizs ikvienam.
      const every = await page.evaluate(([src, want]) => { const f = eval(src), bad = []; let n = 0; const ids = [...new Set(KOKS.families.flatMap(x => x.kids.length ? [...x.kids, ...x.parents] : []))]; ids.forEach(id => { KOKS.choose(id, 'mine'); const r = f(); n++; if (r.overlap || r.order || r.lone || r.broken || r.merged || r.overCard || r.nodes !== r.cards || r.cards !== want[id]) bad.push({ ...r, want: want[id] }); }); return { n, bad }; }, ['(' + inspect + ')', Object.fromEntries(people.map(p => [p.id, kinOf(p.id).size]))]);
      assert.deepEqual(every.bad, [], 'kļūdaini personīgie koki'); assert.deepEqual(errors, []);
      console.log(`${name} ${width}×${height}: ${people.length} cilvēki, ${whole.relations} vecāku–bērnu saites, ${every.n} personīgie koki, 0 pārklājumu, 0 pārtrauktu līniju`);
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
