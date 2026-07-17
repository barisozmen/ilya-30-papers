// Captures the two prologue tweet screenshots via Twitter's official embed widget.
//
// Usage (from this directory):
//   npm i puppeteer-core
//   python3 -m http.server 8471 &        # widgets.js refuses to hydrate on file://
//   node shoot_tweets.js
//   kill %1
//
// Output: tweet_carmack_card.png, tweet_keshav_card.png (2x scale, may need a
// bottom-whitespace trim). Convert to WebP and place in ../../src/img/ as
// clip-carmack-tweet.webp / clip-keshav-tweet.webp.
//
// Gotcha: widgets.js puts the `twitter-tweet-rendered` class on the wrapper
// <div>, not the <iframe> — select `div.twitter-tweet-rendered iframe`.
const puppeteer = require('puppeteer-core');

const SCRATCH = __dirname;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--disable-gpu', '--force-device-scale-factor=2'],
  });
  for (const t of ['carmack', 'keshav']) {
    const page = await browser.newPage();
    await page.setViewport({ width: 600, height: 1200, deviceScaleFactor: 2 });
    await page.goto(`http://127.0.0.1:8471/tweet_${t}.html`, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForSelector('div.twitter-tweet-rendered iframe', { timeout: 45000 });
    // let the iframe finish its internal layout (height settles async)
    let last = 0;
    for (let i = 0; i < 40; i++) {
      const h = await page.$eval('div.twitter-tweet-rendered iframe', el => el.getBoundingClientRect().height);
      if (h > 100 && h === last) break;
      last = h;
      await new Promise(r => setTimeout(r, 500));
    }
    const el = await page.$('div.twitter-tweet-rendered iframe');
    await el.screenshot({ path: `${SCRATCH}/tweet_${t}_card.png` });
    console.log(t, 'height:', last);
    await page.close();
  }
  await browser.close();
})();
