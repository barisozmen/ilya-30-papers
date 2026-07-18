const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.resolve(".cloudflare-assets");
const site = path.join(root, "deep-learning-canon");
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const headers = fs.readFileSync(path.join(root, "_headers"), "utf8");
const wrangler = JSON.parse(fs.readFileSync("wrangler.jsonc", "utf8"));
const canonical = "https://bozmen.io/deep-learning-canon/";

assert.ok(fs.statSync(path.join(site, "css", "atlas.css")).size > 0);
assert.ok(fs.statSync(path.join(site, "js", "atlas.js")).size > 0);
assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}">`));
assert.match(html, new RegExp(`<meta property="og:url" content="${canonical}">`));
assert.match(html, /href="css\/atlas\.css"/);
assert.match(html, /src="js\/atlas\.js"/);
assert.doesNotMatch(html, /barisozmen\.github\.io/);
assert.equal(new URL("css/atlas.css", canonical).pathname, "/deep-learning-canon/css/atlas.css");
assert.equal(new URL("js/atlas.js", canonical).pathname, "/deep-learning-canon/js/atlas.js");
assert.match(headers, /^\/deep-learning-canon\/\*/m);
assert.deepEqual(
  wrangler.routes.map((route) => route.pattern),
  [
    "bozmen.io/deep-learning-canon*",
    "www.bozmen.io/deep-learning-canon*",
  ]
);
assert.equal(wrangler.assets.directory, "./.cloudflare-assets");
assert.equal(wrangler.assets.html_handling, "auto-trailing-slash");

console.log("verified Cloudflare path build");
