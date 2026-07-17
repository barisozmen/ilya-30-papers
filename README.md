# The List — Ilya Sutskever's ~30 Papers on Modern AI

A visual field guide to the ~30 works Ilya Sutskever reportedly called the core of
modern AI (the widely-circulated list — 27 entries here). Each work is summarized at
three resolutions — **glance / core / deep** — and set inside an interactive timeline,
a constellation of how the ideas connect, a ranked-by-year chronicle, eight analytical
charts, and four curated reading paths.

Built with [Eleventy](https://www.11ty.dev/). One data file drives everything;
no runtime dependencies, no trackers, no external requests.

## Develop

```bash
npm install
npm run serve      # live-reload dev server at http://localhost:8080
npm run build      # production build -> _site/ and single-file bundles in dist/
npm run clean
```

## Structure

```
src/
  _data/
    papers.json    # the 27 works: verified links/years + 3-resolution summaries,
                   # themes, key ideas, cross-paper connections
    atlas.js       # the "data brain": enriches each paper and computes every derived
                   # stat (theme/format/difficulty counts, cumulative growth, recurring
                   # authors, hub degrees, the year-ranked chronicle, reading paths)
    after.json     # the Afterward plate: 14 post-2020 works (this guide's own curation)
    clips.js       # inlines the src/img screenshots as data URIs for the prologue
  img/             # provenance clippings: the interview pull-quote + the two tweets
  index.njk        # the page — server-renders cards, bars, chronicle and paths from data
  css/atlas.css    # design system (dark-first "celestial atlas"; both themes; CVD-safe)
  js/atlas.js      # interactive layer: starfield, timeline, constellation, cumulative +
                   # scatter charts, filters/sort/resolution controls
.eleventy.js       # config: passthrough css/js, jsonify + pad2 filters
inline.js          # post-build: folds css/js into single-file bundles
tools/
  capture-sources/ # puppeteer tooling that produced the src/img screenshots
```

## Build outputs

- `_site/` — the static site (index.html + `css/` + `js/`). Deploy this directory
  anywhere (GitHub Pages, a static host, an object store).
- `dist/index.html` — the whole site as one self-contained file.
- `dist/artifact.html` — body-only variant used for the claude.ai Artifact.

## Editing the data

Everything flows from `src/_data/papers.json`. Change a summary, add a work, or fix a
link there and rebuild — the cards, charts, timeline, constellation, chronicle, and
reading paths all update. Derived numbers (counts, cumulative curve, author tallies,
hub degrees) recompute in `src/_data/atlas.js`.

## Notes

Titles, years, and links were verified against canonical sources (arXiv, author blogs,
course pages). The "90% of what matters" quote is attributed to Sutskever via secondhand
accounts — treat it as lore, not gospel. Summaries are meant to sit alongside, not
replace, the originals.
