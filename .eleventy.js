module.exports = function (eleventyConfig) {
  // Static assets copied verbatim into the build output.
  eleventyConfig.addPassthroughCopy({ "src/css": "css" });
  eleventyConfig.addPassthroughCopy({ "src/js": "js" });

  // Serialize data for a <script type="application/json"> block, escaping '<'
  // so no "</script>" or "<!--" can ever appear. Parses back with JSON.parse.
  eleventyConfig.addFilter("jsonify", (value) =>
    JSON.stringify(value).replace(/</g, "\\u003c")
  );

  // Zero-padded catalog numbers (1 -> "01").
  eleventyConfig.addFilter("pad2", (n) => (n < 10 ? "0" + n : "" + n));

  return {
    dir: {
      input: "src",
      output: process.env.ELEVENTY_OUTPUT_DIR || "_site",
      includes: "_includes",
      data: "_data",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
};
