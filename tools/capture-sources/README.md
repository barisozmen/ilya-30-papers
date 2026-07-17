# Capture the prologue's source screenshots

One-off tooling that produced the three provenance clippings in `src/img/`
(`clip-interview.webp`, `clip-carmack-tweet.webp`, `clip-keshav-tweet.webp`).
The images are checked in, so this only needs to run again if a screenshot
should be refreshed.

## The three sources

1. **Dallas Innovates interview** (Feb 2, 2023) — where Carmack first told the
   story. `shoot_article.js` screenshots the article's own pull-quote.
2. **Carmack on X** (Feb 6, 2023) — [status/1622673143469858816](https://x.com/ID_AA_Carmack/status/1622673143469858816)
3. **@keshavchan on X** (May 7, 2024) — [status/1787861946173186062](https://x.com/keshavchan/status/1787861946173186062),
   the tweet that surfaced the "Ilya 30u30" Arc folder.

Tweets are rendered through Twitter's official embed widget (`tweet_*.html`)
and screenshotted with puppeteer — no login needed, and the result is the
canonical tweet card.

## Run

```bash
npm i puppeteer-core            # drives the installed Google Chrome; no download
python3 -m http.server 8471 &   # widgets.js will not hydrate on file:// pages
node shoot_tweets.js
node shoot_article.js
kill %1
```

Then trim any bottom whitespace, convert to WebP (quality ~88), and drop into
`src/img/`:

```bash
python3 -c "
from PIL import Image
for src, dst in [('article_passage.png','../../src/img/clip-interview.webp'),
                 ('tweet_carmack_card.png','../../src/img/clip-carmack-tweet.webp'),
                 ('tweet_keshav_card.png','../../src/img/clip-keshav-tweet.webp')]:
    im = Image.open(src).convert('RGB')
    im.save(dst, 'WEBP', quality=88, method=6)
"
```

`src/_data/clips.js` inlines whatever is in `src/img/` as data URIs at build
time, so a rebuild picks up new images automatically.
