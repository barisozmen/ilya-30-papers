// Post-build: fold the passthrough CSS/JS into the built page to produce two
// single-file artifacts from the one Eleventy source of truth:
//   dist/index.html    — a full self-contained document (host it anywhere)
//   dist/artifact.html — body-only + inlined <style>/<script> (for claude.ai Artifacts)
const fs = require("fs");
const path = require("path");

const SITE = "_site";
const OUT = "dist";
fs.mkdirSync(OUT, { recursive: true });

let html = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
const css = fs.readFileSync(path.join(SITE, "css", "atlas.css"), "utf8");
const js = fs.readFileSync(path.join(SITE, "js", "atlas.js"), "utf8");

const linkRe = /<link rel="stylesheet" href="css\/atlas\.css">/;
const scriptRe = /<script src="js\/atlas\.js" defer><\/script>/;
if (!linkRe.test(html) || !scriptRe.test(html)) {
  console.error("FATAL: could not find the css/js tags to inline. Did the template paths change?");
  process.exit(1);
}
if (/<\/script>/i.test(js)) { console.error("FATAL: closing script tag inside atlas.js"); process.exit(1); }

// 1) standalone full document
const standalone = html
  .replace(linkRe, "<style>\n" + css + "\n</style>")
  .replace(scriptRe, "<script>\n" + js + "\n</script>");
fs.writeFileSync(path.join(OUT, "index.html"), standalone);

// 2) body-only artifact (host wraps it in <!doctype><head><body>)
const htmlJsInlined = html.replace(scriptRe, "<script>\n" + js + "\n</script>");
const bodyInner = htmlJsInlined.match(/<body[^>]*>([\s\S]*)<\/body>/)[1];
const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "The List";
const artifact = "<title>" + title + "</title>\n<style>\n" + css + "\n</style>\n" + bodyInner;
fs.writeFileSync(path.join(OUT, "artifact.html"), artifact);

console.log("inlined ->");
console.log("  " + path.join(OUT, "index.html"), "(" + fs.statSync(path.join(OUT, "index.html")).size + " bytes)");
console.log("  " + path.join(OUT, "artifact.html"), "(" + fs.statSync(path.join(OUT, "artifact.html")).size + " bytes)");
