const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");

assert.match(html, /<a href="#video">홍보관 안내<\/a>/, "nav should include the reference-style promotion hall guide link");
assert.match(html, /<section\b[^>]*class="[^"]*video-section[^"]*"[^>]*id="video"/, "video section should exist");
assert.doesNotMatch(html, /<div class="news-block">/, "news block should be removed from the promotion section");
assert.ok(!html.includes("새로운 소식"), "news title should be removed from the page");
assert.ok(!html.includes("스타셀라49 공식 홈페이지 오픈"), "old news list items should be removed from the page");
assert.match(html, /<iframe\b[^>]*src="https:\/\/player\.vimeo\.com\/video\/984217104[^"]*"/, "video section should embed the requested Vimeo video");
assert.match(html, /title="푸르지오 스타셀라49 홍보영상"/, "video iframe should have an accessible title");
assert.match(html, /\ballowfullscreen\b/, "video iframe should allow fullscreen playback");
assert.match(css, /\.video-frame\s*{[^}]*aspect-ratio:\s*16\s*\/\s*9/s, "video frame should preserve a 16:9 ratio");
