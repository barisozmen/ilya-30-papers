const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(".cloudflare-assets");
const SITE = path.join(ROOT, "deep-learning-canon");
const ELEVENTY = path.resolve(
  "node_modules",
  ".bin",
  process.platform === "win32" ? "eleventy.cmd" : "eleventy"
);

fs.rmSync(ROOT, { recursive: true, force: true });

const build = spawnSync(ELEVENTY, [], {
  env: {
    ...process.env,
    ELEVENTY_OUTPUT_DIR: path.relative(process.cwd(), SITE),
  },
  stdio: "inherit",
});

if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status || 1);

fs.writeFileSync(
  path.join(ROOT, "_headers"),
  `/deep-learning-canon/*
  Referrer-Policy: strict-origin-when-cross-origin
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY

/deep-learning-canon/
  Cache-Control: public, max-age=0, must-revalidate

/deep-learning-canon/css/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400

/deep-learning-canon/js/*
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400
`
);

console.log(`cloudflare assets -> ${path.relative(process.cwd(), ROOT)}`);
