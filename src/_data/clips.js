// Screenshots of the primary sources for the prologue, inlined as data URIs
// so the single-file dist/artifact.html build keeps working with no asset copying.
const fs = require("fs");
const path = require("path");

const img = (name) =>
  "data:image/webp;base64," +
  fs.readFileSync(path.join(__dirname, "..", "img", name)).toString("base64");

module.exports = {
  interview: img("clip-interview.webp"),
  carmackTweet: img("clip-carmack-tweet.webp"),
  keshavTweet: img("clip-keshav-tweet.webp"),
};
