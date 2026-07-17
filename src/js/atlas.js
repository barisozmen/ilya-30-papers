/* The List — client layer. Server renders the cards, bars, ladder and paths;
   this file draws the interactive viz (starfield, timeline, constellation,
   cumulative growth, influence x year scatter) and wires the controls. */
(function () {
  "use strict";
  var DATA = JSON.parse(document.getElementById("atlas-data").textContent);
  var P = DATA.papers, THEMES = DATA.themes, THEME_ORDER = DATA.themeOrder;
  var minYear = DATA.minYear, maxYear = DATA.maxYear;
  var idIndex = {};
  P.forEach(function (p) { idIndex[p.id] = p; });
  function themeVar(k) { return "var(" + THEMES[k].cssVar + ")"; }
  var NS = "http://www.w3.org/2000/svg";
  function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }

  /* ---------- tooltip ---------- */
  var tip = document.getElementById("tooltip");
  function showTip(p, x, y) {
    var th = p.themes.map(function (t) {
      return '<span class="tt-th" style="color:' + themeVar(t) + ";background:color-mix(in srgb," + themeVar(t) + ' 15%,transparent)">' + THEMES[t].short + "</span>";
    }).join("");
    tip.style.setProperty("--tt-c", themeVar(p.themes[0]));
    tip.innerHTML = '<div class="tt-no">' + p.catNo + " · " + p.type + "</div>" +
      '<div class="tt-title">' + p.title + "</div>" +
      '<div class="tt-meta">' + p.authorsShort + " · " + p.year + "</div>" +
      '<div class="tt-themes">' + th + "</div>";
    tip.classList.add("show"); moveTip(x, y);
  }
  function moveTip(x, y) {
    var w = tip.offsetWidth, h = tip.offsetHeight, pad = 14, left = x + 16, top = y + 16;
    if (left + w + pad > window.innerWidth) left = x - w - 16;
    if (top + h + pad > window.innerHeight) top = y - h - 16;
    tip.style.left = Math.max(pad, left) + "px"; tip.style.top = Math.max(pad, top) + "px";
  }
  function hideTip() { tip.classList.remove("show"); }
  window.addEventListener("scroll", hideTip, { passive: true });

  /* ---------- navigate to a card ---------- */
  function gotoCard(id) {
    var card = document.getElementById("card-" + id);
    if (!card) return;
    if (card.classList.contains("hidden")) {
      state.theme = "all"; state.type = "all";
      var tb = document.getElementById("catToolbar");
      if (tb) tb.querySelectorAll(".fbtn").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-value") === "all"); });
      applyFilters();
    }
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto]");
    if (b) { e.preventDefault(); gotoCard(b.getAttribute("data-goto")); }
  });

  /* ---------- timeline ---------- */
  var tlNodes = {};
  (function () {
    var svg = document.getElementById("timelineSvg"); if (!svg) return;
    var W = 1000, laneH = 42, padTop = 58, padBottom = 42, gutter = 190, right = 42;
    var H = padTop + THEME_ORDER.length * laneH + padBottom;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var x0 = gutter, x1 = W - right;
    function xOf(y) { return x0 + (y - minYear) / (maxYear - minYear) * (x1 - x0); }
    DATA.eras.forEach(function (er, i) {
      if (i % 2 === 0) svg.appendChild(mk("rect", { x: xOf(er.a), y: padTop - 14, width: xOf(er.b) - xOf(er.a), height: THEME_ORDER.length * laneH + 16, class: "tl-era" }));
      svg.appendChild(mk("line", { x1: xOf(er.a), y1: padTop - 14, x2: xOf(er.a), y2: padTop + THEME_ORDER.length * laneH + 2, stroke: "var(--hair-soft)", "stroke-width": 1, "stroke-dasharray": "2 4" }));
      var t = mk("text", { x: xOf(er.a) + 7, y: padTop - 24, "text-anchor": "start", class: "tl-era-label" }); t.textContent = er.label; svg.appendChild(t);
    });
    THEME_ORDER.forEach(function (k, i) {
      var y = padTop + i * laneH + laneH / 2;
      svg.appendChild(mk("line", { x1: x0, y1: y, x2: x1, y2: y, class: "tl-lane-line" }));
      var lbl = mk("text", { x: gutter - 16, y: y + 4, "text-anchor": "end", class: "tl-lane-label", fill: themeVar(k) }); lbl.textContent = THEMES[k].lane; svg.appendChild(lbl);
      svg.appendChild(mk("circle", { cx: gutter - 8, cy: y, r: 3.5, fill: themeVar(k) }));
    });
    var axisY = padTop + THEME_ORDER.length * laneH + 6;
    svg.appendChild(mk("line", { x1: x0, y1: axisY, x2: x1, y2: axisY, class: "tl-axis" }));
    [1995, 2000, 2005, 2010, 2015, 2020].forEach(function (yr) {
      svg.appendChild(mk("line", { x1: xOf(yr), y1: axisY, x2: xOf(yr), y2: axisY + 5, class: "tl-axis" }));
      var t = mk("text", { x: xOf(yr), y: axisY + 20, "text-anchor": "middle", class: "tl-tick" }); t.textContent = yr; svg.appendChild(t);
    });
    var laneLast = {};
    P.slice().sort(function (a, b) { return a.year - b.year; }).forEach(function (p) {
      var k = p.themes[0], li = THEME_ORDER.indexOf(k), baseY = padTop + li * laneH + laneH / 2, cx = xOf(p.year);
      var arr = laneLast[k] || [], nudge = 0;
      arr.forEach(function (px) { if (Math.abs(px.cx - cx) < 16) nudge = px.nudge >= 0 ? -(Math.abs(px.nudge) + 9) : Math.abs(px.nudge) + 9; });
      var cy = baseY + nudge; arr.push({ cx: cx, nudge: nudge }); laneLast[k] = arr;
      var r = 3.4 + p.influence * 1.15;
      var g = mk("g", { class: "node", "data-id": p.id, tabindex: 0, role: "button", "aria-label": p.title + ", " + p.year });
      g.appendChild(mk("circle", { cx: cx, cy: cy, r: r, fill: themeVar(k) }));
      if (p.themes[1]) g.appendChild(mk("circle", { cx: cx, cy: cy, r: r + 2.6, fill: "none", stroke: themeVar(p.themes[1]), "stroke-width": 1.4, "stroke-opacity": .85 }));
      svg.appendChild(g); tlNodes[p.id] = g;
      g.addEventListener("mouseenter", function (ev) { showTip(p, ev.clientX, ev.clientY); });
      g.addEventListener("mousemove", function (ev) { moveTip(ev.clientX, ev.clientY); });
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", function () { hideTip(); gotoCard(p.id); });
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); gotoCard(p.id); } });
    });
  })();

  /* ---------- constellation ---------- */
  var constelNodes = {};
  (function () {
    var svg = document.getElementById("constel"); if (!svg) return;
    var CX = 320, CY = 320, innerR = 78, outerR = 270, pos = {};
    var byTheme = {}; THEME_ORDER.forEach(function (k) { byTheme[k] = []; });
    P.forEach(function (p) { byTheme[p.themes[0]].push(p); });
    var sector = 2 * Math.PI / THEME_ORDER.length;
    THEME_ORDER.forEach(function (k, ti) {
      var list = byTheme[k].slice().sort(function (a, b) { return a.year - b.year; });
      var mid = -Math.PI / 2 + ti * sector, span = sector * 0.74;
      list.forEach(function (p, i) {
        var frac = list.length > 1 ? i / (list.length - 1) - 0.5 : 0;
        var ang = mid + frac * span, rr = innerR + (p.year - minYear) / (maxYear - minYear) * (outerR - innerR);
        pos[p.id] = { x: CX + Math.cos(ang) * rr, y: CY + Math.sin(ang) * rr };
      });
    });
    var seen = {}, edges = [];
    P.forEach(function (p) {
      (p.connections || []).forEach(function (c) {
        if (!pos[c.to]) return; var key = [p.id, c.to].sort().join("-"); if (seen[key]) return; seen[key] = 1; edges.push([p.id, c.to]);
      });
    });
    var edgeEls = {};
    edges.forEach(function (e) {
      var a = pos[e[0]], b = pos[e[1]];
      var ln = mk("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "edge", "data-a": e[0], "data-b": e[1] });
      svg.appendChild(ln); (edgeEls[e[0]] = edgeEls[e[0]] || []).push(ln); (edgeEls[e[1]] = edgeEls[e[1]] || []).push(ln);
    });
    svg.appendChild(mk("circle", { cx: CX, cy: CY, r: 3, fill: "var(--gold)" }));
    var c1 = mk("text", { x: CX, y: CY - 12, "text-anchor": "middle", class: "constel-center" }); c1.textContent = "PREDICTION";
    var c2 = mk("text", { x: CX, y: CY + 20, "text-anchor": "middle", class: "constel-center" }); c2.textContent = "· COMPRESSION ·";
    svg.appendChild(c1); svg.appendChild(c2);
    P.forEach(function (p) {
      var pt = pos[p.id], g = mk("g", { class: "cnode", "data-id": p.id, tabindex: 0, role: "button", "aria-label": p.title });
      g.appendChild(mk("circle", { cx: pt.x, cy: pt.y, r: 3.6 + p.influence * 1.25, fill: themeVar(p.themes[0]) }));
      svg.appendChild(g); constelNodes[p.id] = g;
      function enter(ev) { lite(p.id, true); showTip(p, ev.clientX !== undefined ? ev.clientX : pt.x, ev.clientY !== undefined ? ev.clientY : pt.y); }
      g.addEventListener("mouseenter", enter);
      g.addEventListener("mousemove", function (ev) { moveTip(ev.clientX, ev.clientY); });
      g.addEventListener("mouseleave", function () { lite(p.id, false); hideTip(); });
      g.addEventListener("focus", function () { lite(p.id, true); });
      g.addEventListener("blur", function () { lite(p.id, false); });
      g.addEventListener("click", function () { hideTip(); gotoCard(p.id); });
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); gotoCard(p.id); } });
    });
    function neighbors(id) { var s = {}; (edgeEls[id] || []).forEach(function (ln) { s[ln.getAttribute("data-a")] = 1; s[ln.getAttribute("data-b")] = 1; }); return s; }
    function lite(id, on) {
      if (on) {
        var nb = neighbors(id); nb[id] = 1;
        for (var pid in constelNodes) constelNodes[pid].classList.toggle("dim", !nb[pid]);
        constelNodes[id].classList.add("active");
        var mine = edgeEls[id] || [];
        svg.querySelectorAll(".edge").forEach(function (ln) { ln.classList.toggle("lit", mine.indexOf(ln) >= 0); });
      } else {
        for (var p2 in constelNodes) { constelNodes[p2].classList.remove("dim"); constelNodes[p2].classList.remove("active"); }
        svg.querySelectorAll(".edge").forEach(function (ln) { ln.classList.remove("lit"); });
      }
    }
  })();

  /* ---------- cumulative growth ---------- */
  (function () {
    var svg = document.getElementById("cumSvg"); if (!svg) return;
    var cum = DATA.cumulative, total = cum[cum.length - 1].count;
    var W = 520, H = 250, L = 34, R = 14, T = 18, B = 34;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var x0 = L, x1 = W - R, y0 = T, y1 = H - B;
    function xOf(y) { return x0 + (y - minYear) / (maxYear - minYear) * (x1 - x0); }
    function yOf(c) { return y1 - c / total * (y1 - y0); }
    [0, 9, 18, 27].forEach(function (c) {
      svg.appendChild(mk("line", { x1: x0, y1: yOf(c), x2: x1, y2: yOf(c), class: "ax-grid" }));
      var t = mk("text", { x: x0 - 6, y: yOf(c) + 3, "text-anchor": "end", class: "ax-tick" }); t.textContent = c; svg.appendChild(t);
    });
    [1995, 2000, 2005, 2010, 2015, 2020].forEach(function (yr) {
      var t = mk("text", { x: xOf(yr), y: y1 + 16, "text-anchor": "middle", class: "ax-tick" }); t.textContent = yr; svg.appendChild(t);
    });
    var pts = cum.map(function (d) { return xOf(d.year) + "," + yOf(d.count); });
    var area = "M" + xOf(cum[0].year) + "," + y1 + " L" + pts.join(" L") + " L" + xOf(cum[cum.length - 1].year) + "," + y1 + " Z";
    svg.appendChild(mk("path", { d: area, class: "cum-area" }));
    svg.appendChild(mk("path", { d: "M" + pts.join(" L"), class: "cum-line" }));
    // half-the-list marker
    var half = Math.ceil(total / 2), hy = cum.find(function (d) { return d.count >= half; });
    if (hy) {
      svg.appendChild(mk("line", { x1: xOf(hy.year), y1: yOf(half), x2: xOf(hy.year), y2: y1, class: "cum-marker" }));
      var nt = mk("text", { x: xOf(hy.year) + 5, y: yOf(half) - 6, class: "cum-note" }); nt.textContent = "half the list by " + hy.year; svg.appendChild(nt);
    }
    cum.forEach(function (d) { if (d.count > (cum[cum.indexOf(d) - 1] ? cum[cum.indexOf(d) - 1].count : 0)) svg.appendChild(mk("circle", { cx: xOf(d.year), cy: yOf(d.count), r: 2.6, class: "cum-dot" })); });
    var last = cum[cum.length - 1];
    var lt = mk("text", { x: xOf(last.year), y: yOf(last.count) - 8, "text-anchor": "end", class: "cum-val" }); lt.textContent = total + " works"; svg.appendChild(lt);
  })();

  /* ---------- influence x year scatter ---------- */
  var scatterDots = {};
  (function () {
    var svg = document.getElementById("scatterSvg"); if (!svg) return;
    var W = 520, H = 250, L = 40, R = 16, T = 16, B = 34;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var x0 = L, x1 = W - R, y0 = T, y1 = H - B;
    function xOf(y) { return x0 + (y - minYear) / (maxYear - minYear) * (x1 - x0); }
    function yOf(inf) { return y1 - (inf - 1) / 4 * (y1 - y0); }
    [1, 2, 3, 4, 5].forEach(function (inf) {
      svg.appendChild(mk("line", { x1: x0, y1: yOf(inf), x2: x1, y2: yOf(inf), class: "ax-grid" }));
      var t = mk("text", { x: x0 - 7, y: yOf(inf) + 3, "text-anchor": "end", class: "ax-tick" }); t.textContent = inf; svg.appendChild(t);
    });
    [1995, 2000, 2005, 2010, 2015, 2020].forEach(function (yr) {
      var t = mk("text", { x: xOf(yr), y: y1 + 16, "text-anchor": "middle", class: "ax-tick" }); t.textContent = yr; svg.appendChild(t);
    });
    var yl = mk("text", { x: x0 - 30, y: (y0 + y1) / 2, "text-anchor": "middle", class: "ax-caption", transform: "rotate(-90 " + (x0 - 30) + " " + ((y0 + y1) / 2) + ")" }); yl.textContent = "Influence"; svg.appendChild(yl);
    var placed = {};
    P.slice().sort(function (a, b) { return a.influence - b.influence; }).forEach(function (p) {
      var cell = p.year + ":" + p.influence, n = placed[cell] || 0; placed[cell] = n + 1;
      var off = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 6;
      var cx = xOf(p.year) + off, cy = yOf(p.influence);
      var g = mk("g", { class: "scatter-dot", "data-id": p.id, tabindex: 0, role: "button", "aria-label": p.title });
      g.appendChild(mk("circle", { cx: cx, cy: cy, r: 3.2 + p.influence * 1.1, fill: themeVar(p.themes[0]), "fill-opacity": .85 }));
      svg.appendChild(g); scatterDots[p.id] = g;
      g.addEventListener("mouseenter", function (ev) { showTip(p, ev.clientX, ev.clientY); });
      g.addEventListener("mousemove", function (ev) { moveTip(ev.clientX, ev.clientY); });
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("click", function () { hideTip(); gotoCard(p.id); });
      g.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); gotoCard(p.id); } });
    });
  })();

  /* ---------- controls: resolution / filters / sort ---------- */
  var state = { theme: "all", type: "all", sort: "year-desc" };
  var catalog = document.getElementById("catalogGrid");
  var cards = catalog ? [].slice.call(catalog.querySelectorAll(".card")) : [];

  var resControl = document.getElementById("resControl");
  if (resControl) resControl.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    catalog.dataset.res = b.dataset.res;
    resControl.querySelectorAll("button").forEach(function (btn) { btn.setAttribute("aria-pressed", btn === b ? "true" : "false"); });
  });

  function applyFilters() {
    var shown = 0;
    cards.forEach(function (c) {
      var okT = state.theme === "all" || c.dataset.themes.split(" ").indexOf(state.theme) >= 0;
      var okF = state.type === "all" || c.dataset.type === state.type;
      var vis = okT && okF; c.classList.toggle("hidden", !vis); if (vis) shown++;
    });
    var mc = document.getElementById("matchCount");
    if (mc) mc.innerHTML = "<b>" + shown + "</b> of " + cards.length + " works";
    function dim(map) {
      for (var id in map) {
        var p = idIndex[id];
        var ok = (state.theme === "all" || p.themes.indexOf(state.theme) >= 0) && (state.type === "all" || p.type === state.type);
        map[id].classList.toggle("dim", !ok);
      }
    }
    dim(tlNodes); dim(constelNodes); dim(scatterDots);
  }
  function applySort() {
    var key = state.sort;
    function num(el, k) { return parseFloat(el.dataset[k]); }
    cards.slice().sort(function (a, b) {
      switch (key) {
        case "year-asc": return num(a, "year") - num(b, "year") || num(a, "num") - num(b, "num");
        case "year-desc": return num(b, "year") - num(a, "year") || num(a, "num") - num(b, "num");
        case "diff": return num(b, "diff") - num(a, "diff") || num(a, "num") - num(b, "num");
        case "infl": return num(b, "infl") - num(a, "infl") || num(a, "num") - num(b, "num");
        default: return num(a, "num") - num(b, "num");
      }
    }).forEach(function (c) { catalog.appendChild(c); });
  }
  var toolbar = document.getElementById("catToolbar");
  if (toolbar) toolbar.addEventListener("click", function (e) {
    var fb = e.target.closest(".fbtn");
    if (fb) {
      var dim = fb.getAttribute("data-filter"); // "theme" | "type"
      state[dim] = fb.getAttribute("data-value");
      toolbar.querySelectorAll('.fbtn[data-filter="' + dim + '"]').forEach(function (b) { b.classList.toggle("active", b === fb); });
      applyFilters();
      return;
    }
    var sb = e.target.closest(".sbtn");
    if (sb) {
      state.sort = sb.getAttribute("data-sort");
      toolbar.querySelectorAll(".sbtn").forEach(function (b) { b.classList.toggle("active", b === sb); });
      applySort();
    }
  });
  applySort();     // default: newest first (year-desc)
  applyFilters();

  /* ---------- theme toggle ---------- */
  var toggle = document.getElementById("themeToggle");
  if (toggle) toggle.addEventListener("click", function () {
    var cur = document.documentElement.getAttribute("data-theme");
    if (!cur) cur = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", cur === "dark" ? "light" : "dark");
    setTimeout(function () { if (window.__redrawSky) window.__redrawSky(); }, 30);
  });

  /* ---------- hero starfield ---------- */
  (function () {
    var canvas = document.getElementById("sky"); if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    var stars = [], papers = [], w = 0, h = 0, raf = null;
    function isDark() { var t = document.documentElement.getAttribute("data-theme"); return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function build() {
      var host = canvas.parentElement; w = host.clientWidth; h = host.clientHeight;
      canvas.width = w * DPR; canvas.height = h * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      stars = []; var n = Math.round(w * h / 9000);
      for (var i = 0; i < n; i++) stars.push({ x: rnd(0, w), y: rnd(0, h), r: rnd(.3, 1.3), a: rnd(.15, .75), tw: rnd(.002, .012), ph: rnd(0, 6.28) });
      papers = [];
      for (var j = 0; j < 27; j++) papers.push({ x: rnd(w * .04, w * .96), y: rnd(h * .06, h * .9), r: rnd(1.1, 2.3), a: rnd(.4, .95), tw: rnd(.004, .014), ph: rnd(0, 6.28) });
    }
    function draw(t) {
      var dark = isDark();
      var starRGB = dark ? "220,228,245" : "70,92,140", lineRGB = dark ? "232,176,75" : "156,111,22", paperRGB = dark ? "243,206,139" : "150,105,20";
      var starMul = dark ? 1 : .5, lineMul = dark ? 1 : .55, paperMul = dark ? 1 : .7;
      ctx.clearRect(0, 0, w, h); ctx.lineWidth = 1;
      for (var i = 0; i < papers.length; i++) for (var k = i + 1; k < papers.length; k++) {
        var dx = papers[i].x - papers[k].x, dy = papers[i].y - papers[k].y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 120) { ctx.strokeStyle = "rgba(" + lineRGB + "," + (.05 * lineMul * (1 - d / 120)) + ")"; ctx.beginPath(); ctx.moveTo(papers[i].x, papers[i].y); ctx.lineTo(papers[k].x, papers[k].y); ctx.stroke(); }
      }
      stars.forEach(function (s) { var a = (reduce ? s.a : s.a * (.6 + .4 * Math.sin(t * s.tw + s.ph))) * starMul; ctx.fillStyle = "rgba(" + starRGB + "," + a + ")"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill(); });
      papers.forEach(function (s) {
        var a = (reduce ? s.a : s.a * (.55 + .45 * Math.sin(t * s.tw + s.ph))) * paperMul;
        ctx.fillStyle = "rgba(" + paperRGB + "," + a + ")"; if (dark) { ctx.shadowColor = "rgba(232,176,75,.7)"; ctx.shadowBlur = 6; }
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
      });
      if (!reduce) raf = requestAnimationFrame(draw);
    }
    function start() { if (raf) cancelAnimationFrame(raf); build(); if (reduce) draw(0); else raf = requestAnimationFrame(draw); }
    window.__redrawSky = function () { if (reduce) draw(0); };
    var to; window.addEventListener("resize", function () { clearTimeout(to); to = setTimeout(start, 180); });
    start();
  })();
})();

/* ---- wayfinding: scrollspy, reading progress, back-to-top ---- */
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll(".topnav a[href^='#']"));
  var nav = document.querySelector(".topnav");
  var prog = document.getElementById("scrollProg");
  var toTop = document.getElementById("toTop");
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
  var current = null, ticking = false;

  function update() {
    ticking = false;
    var doc = document.documentElement;
    var y = window.scrollY || doc.scrollTop;
    if (prog) {
      var max = doc.scrollHeight - window.innerHeight;
      prog.style.width = (max > 0 ? Math.min(100, y / max * 100) : 0) + "%";
    }
    if (toTop) toTop.classList.toggle("show", y > window.innerHeight * 1.2);
    // active section = last one whose top has passed the sticky bar (+ small margin)
    var active = targets[0];
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].getBoundingClientRect().top <= 90) active = targets[i];
    }
    if (y + window.innerHeight >= doc.scrollHeight - 4) active = targets[targets.length - 1];
    if (active && active !== current) {
      current = active;
      links.forEach(function (a) {
        var on = a.getAttribute("href") === "#" + active.id;
        a.classList.toggle("current", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      var lit = nav && nav.querySelector("a.current");
      if (lit && nav.scrollWidth > nav.clientWidth) {
        nav.scrollTo({ left: lit.offsetLeft - nav.clientWidth / 2 + lit.offsetWidth / 2, behavior: "smooth" });
      }
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  if (toTop) toTop.addEventListener("click", function () { window.scrollTo({ top: 0 }); });
  update();
})();
