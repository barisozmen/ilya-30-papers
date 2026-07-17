// The data brain. Reads the raw 27 papers, enriches each one, and computes every
// derived statistic the templates and client-side charts need. Runs at build time.

const fs = require("fs");
const path = require("path");

const raw = JSON.parse(fs.readFileSync(path.join(__dirname, "papers.json"), "utf8"))
  .slice()
  .sort((a, b) => a.id.localeCompare(b.id));

// ---- taxonomy ---------------------------------------------------------------
const THEMES = {
  infotheory: { label: "Information & Compression", short: "Info Theory", cssVar: "--t-info", lane: "Info & Compression", desc: "Description length, Kolmogorov complexity, the mathematics of short explanations." },
  sequence:   { label: "Sequence Modeling", short: "Sequences", cssVar: "--t-seq", lane: "Sequence Modeling", desc: "RNNs, LSTMs and seq2seq — learning over ordered data." },
  vision:     { label: "Vision & Convolutions", short: "Vision", cssVar: "--t-vis", lane: "Vision & CNNs", desc: "Convolutional nets and how machines learned to see." },
  attention:  { label: "Attention & Transformers", short: "Attention", cssVar: "--t-att", lane: "Attention", desc: "Alignment, self-attention, and the architecture that took over." },
  memory:     { label: "Memory & Reasoning", short: "Memory", cssVar: "--t-mem", lane: "Memory & Reasoning", desc: "External memory, pointers, and relational reasoning." },
  scaling:    { label: "Systems & Scaling", short: "Scaling", cssVar: "--t-scale", lane: "Systems & Scaling", desc: "Parallelism, large-scale training, and the scaling laws." },
  generative: { label: "Generative Models", short: "Generative", cssVar: "--t-gen", lane: "Generative", desc: "Latent-variable and generative modeling." },
};
const THEME_ORDER = ["infotheory", "sequence", "vision", "attention", "memory", "scaling", "generative"];

const TYPE_LABELS = { paper: "Papers", blog: "Essays & posts", course: "Course", book: "Textbook", thesis: "Thesis" };
const TYPE_ORDER = ["paper", "blog", "course", "book", "thesis"];

// ---- helpers ----------------------------------------------------------------
function shortAuthors(a) {
  if (!a) return "";
  const first = a.split(/,| and | & |;/)[0].trim();
  if (a.length > 34 || /,/.test(a)) {
    const parts = first.replace(/\(.*?\)/g, "").trim().split(/\s+/);
    return (parts.length > 1 ? parts[parts.length - 1] : first) + " et al.";
  }
  return a;
}
function surnamesOf(a) {
  if (!a) return [];
  return a
    .replace(/\(.*?\)/g, "")
    .split(/,| and | & |;/)
    .map((s) => s.replace(/et\s+al\.?/gi, "").trim())
    .filter(Boolean)
    .map((name) => {
      const parts = name.split(/\s+/);
      let last = parts[parts.length - 1];
      const prev = parts[parts.length - 2];
      if (parts.length >= 2 && /^(van|von|de|der|den|del|di)$/i.test(prev)) last = prev + " " + last;
      return last;
    });
}

const byId = {};
raw.forEach((p, i) => { byId[p.id] = p; });
const numberOf = {};
raw.forEach((p, i) => { numberOf[p.id] = i + 1; });
const catNo = (id) => "P·" + String(numberOf[id]).padStart(2, "0");

const years = raw.map((p) => p.year);
const minYear = Math.min(...years);
const maxYear = Math.max(...years);

// ---- enrich each paper ------------------------------------------------------
const papers = raw.map((p) => ({
  ...p,
  n: numberOf[p.id],
  catNo: catNo(p.id),
  primary: p.themes[0],
  primaryVar: THEMES[p.themes[0]].cssVar,
  authorsShort: shortAuthors(p.authors),
  deepParas: p.deep.split(/\n\n+/),
  themeMeta: p.themes.map((t) => ({ key: t, short: THEMES[t].short, cssVar: THEMES[t].cssVar })),
  conns: (p.connections || [])
    .filter((c) => byId[c.to])
    .map((c) => ({ to: c.to, relation: c.relation, catNo: catNo(c.to), title: byId[c.to].title, cssVar: THEMES[byId[c.to].primary ? byId[c.to].themes[0] : byId[c.to].themes[0]].cssVar })),
}));

// ---- stats ------------------------------------------------------------------
const themeCounts = THEME_ORDER
  .map((k) => ({ key: k, label: THEMES[k].short, cssVar: THEMES[k].cssVar, count: raw.filter((p) => p.themes.includes(k)).length }))
  .sort((a, b) => b.count - a.count);

const typeCounts = TYPE_ORDER
  .filter((t) => raw.some((p) => p.type === t))
  .map((t) => ({ key: t, label: TYPE_LABELS[t] || t, count: raw.filter((p) => p.type === t).length }));

const difficultyCounts = [1, 2, 3, 4, 5].map((lvl) => ({
  level: lvl,
  label: lvl === 1 ? "1 · gentle" : lvl === 5 ? "5 · dense" : String(lvl),
  count: raw.filter((p) => p.difficulty === lvl).length,
}));

const yearCounts = [];
for (let y = minYear; y <= maxYear; y++) yearCounts.push({ year: y, count: raw.filter((p) => p.year === y).length });
const peakYear = yearCounts.slice().sort((a, b) => b.count - a.count)[0].year;

let run = 0;
const cumulative = yearCounts.map((y) => ({ year: y.year, count: (run += y.count) }));

// recurring authors — surnames appearing on >= 2 works
const authorMap = {};
raw.forEach((p) => {
  const uniq = [...new Set(surnamesOf(p.authors))];
  uniq.forEach((s) => { (authorMap[s] = authorMap[s] || []).push(p.id); });
});
const authors = Object.keys(authorMap)
  .map((name) => ({ name, count: authorMap[name].length, ids: authorMap[name] }))
  .filter((a) => a.count >= 2)
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

// hub papers — undirected connection degree
const degree = {};
raw.forEach((p) => { degree[p.id] = degree[p.id] || 0; });
const seenEdge = {};
raw.forEach((p) => {
  (p.connections || []).forEach((c) => {
    if (!byId[c.to]) return;
    const key = [p.id, c.to].sort().join("-");
    if (seenEdge[key]) return;
    seenEdge[key] = 1;
    degree[p.id]++; degree[c.to]++;
  });
});
const totalConnections = Object.keys(seenEdge).length;
const hubs = raw
  .map((p) => ({ id: p.id, catNo: catNo(p.id), title: p.title, degree: degree[p.id], cssVar: THEMES[p.themes[0]].cssVar }))
  .sort((a, b) => b.degree - a.degree)
  .slice(0, 8);

// chronicle — every work ranked by year (oldest first)
const chronicle = papers
  .slice()
  .sort((a, b) => a.year - b.year || b.influence - a.influence || a.n - b.n)
  .map((p, i) => ({
    rank: i + 1,
    id: p.id, catNo: p.catNo, title: p.title, year: p.year,
    authorsShort: p.authorsShort, type: p.type,
    primary: p.primary, primaryVar: p.primaryVar,
    themeShort: THEMES[p.primary].short, influence: p.influence, difficulty: p.difficulty,
  }));

// reading paths
const PATHS = [
  { name: "Path A", title: "The Attention Path", theme: "attention", desc: "How sequence models learned to look — and how looking became the whole architecture.", steps: ["p05", "p15", "p01", "p02", "p23"] },
  { name: "Path B", title: "The Compression Path", theme: "infotheory", desc: "Ilya's thesis in slow motion: from “a good model is a short one” to laws that price intelligence in compute.", steps: ["p07", "p24", "p26", "p03", "p20", "p18", "p25", "p23"] },
  { name: "Path C", title: "The Vision Path", theme: "vision", desc: "The convolutional line that ignited deep learning and kept going deeper.", steps: ["p27", "p09", "p12", "p16", "p13", "p14"] },
  { name: "Path D", title: "The Memory & Reasoning Path", theme: "memory", desc: "Giving networks something to remember, point at, and reason over.", steps: ["p04", "p05", "p06", "p21", "p08", "p10", "p17", "p19"] },
];
const paths = PATHS.map((P) => ({
  ...P,
  steps: P.steps.map((id) => ({ id, catNo: catNo(id), title: byId[id].title, authorsShort: shortAuthors(byId[id].authors), year: byId[id].year, cssVar: THEMES[byId[id].themes[0]].cssVar })),
}));

const eras = [
  { a: 1993, b: 2011.5, label: "Foundations" },
  { a: 2011.5, b: 2014.5, label: "Ignition" },
  { a: 2014.5, b: 2017.5, label: "Attention" },
  { a: 2017.5, b: 2020, label: "Scaling" },
];

// slim bundle for client-side viz (timeline, constellation, scatter, cumulative, tooltip)
const client = {
  papers: papers.map((p) => ({
    id: p.id, n: p.n, catNo: p.catNo, title: p.title, authorsShort: p.authorsShort,
    year: p.year, themes: p.themes, type: p.type, influence: p.influence, difficulty: p.difficulty,
    connections: (p.connections || []).filter((c) => byId[c.to]),
  })),
  themeOrder: THEME_ORDER,
  themes: THEME_ORDER.reduce((m, k) => { m[k] = { short: THEMES[k].short, cssVar: THEMES[k].cssVar, lane: THEMES[k].lane }; return m; }, {}),
  eras, minYear, maxYear, cumulative, yearCounts,
};

const themeCountMap = {};
THEME_ORDER.forEach((k) => { themeCountMap[k] = raw.filter((p) => p.themes.includes(k)).length; });

module.exports = {
  papers, chronicle, paths, eras, themeCountMap,
  themes: THEMES, themeOrder: THEME_ORDER,
  themeSelect: THEME_ORDER.map((k) => ({ key: k, label: THEMES[k].label })),
  typeSelect: typeCounts.map((t) => ({ key: t.key, label: t.label })),
  stats: {
    themeCounts, typeCounts, difficultyCounts, yearCounts, cumulative,
    authors: authors.slice(0, 9), hubs, totalConnections, minYear, maxYear, peakYear,
    count: raw.length, span: maxYear - minYear, paperCount: typeCounts.find((t) => t.key === "paper").count,
    maxThemeCount: Math.max(...themeCounts.map((t) => t.count)),
    maxTypeCount: Math.max(...typeCounts.map((t) => t.count)),
    maxDiff: Math.max(...difficultyCounts.map((d) => d.count)),
    maxYearCount: Math.max(...yearCounts.map((y) => y.count)),
    maxAuthorCount: authors.length ? authors[0].count : 1,
    maxHubDegree: hubs.length ? hubs[0].degree : 1,
    hasSutskever: authors.some((a) => a.name === "Sutskever"),
  },
  minYear, maxYear,
  client,
};
