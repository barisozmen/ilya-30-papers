// Captures the Dallas Innovates pull-quote (the interview where Carmack first
// told the Ilya-reading-list story) for the prologue.
//
// Usage (from this directory):
//   npm i puppeteer-core
//   node shoot_article.js
//
// Output: article_passage.png (2x scale). Convert to WebP and place in
// ../../src/img/ as clip-interview.webp.
//
// Gotchas: puppeteer's screenshot `clip` is in page coordinates — add
// window.scrollY to getBoundingClientRect() values. Scroll the whole page
// first so lazy images load and stop shifting the layout.
const puppeteer = require('puppeteer-core');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SCRATCH = __dirname;

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1600, deviceScaleFactor: 2 });
  await page.goto('https://dallasinnovates.com/exclusive-qa-john-carmacks-different-path-to-artificial-general-intelligence/', { waitUntil: 'networkidle2', timeout: 90000 });
  // force all lazy content by scrolling through the whole page
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 800) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await new Promise(r => setTimeout(r, 3000));
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'sticky') el.style.display = 'none';
    }
  });
  await page.evaluate(() => {
    const ps = [...document.querySelectorAll('p')];
    const t = ps.find(p => p.textContent.includes('If you really learn all of these'));
    t.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  await new Promise(r => setTimeout(r, 2000));
  const rect = await page.evaluate(() => {
    const ps = [...document.querySelectorAll('p')];
    const t = ps.find(p => p.textContent.includes('If you really learn all of these'));
    const r = t.getBoundingClientRect();
    return { x: r.x + window.scrollX, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, w: r.width };
  });
  console.log('rect:', JSON.stringify(rect));
  await page.screenshot({
    path: `${SCRATCH}/article_passage.png`,
    clip: { x: Math.max(0, rect.x - 14), y: Math.max(0, rect.top - 18), width: rect.w + 28, height: (rect.bottom - rect.top) + 36 },
  });
  await browser.close();
})();
