const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const locationAerialPath = path.join(root, "assets", "location", "cheongna-infra-aerial.png");

assert.match(html, /<a href="#business">사업안내<\/a>/, "business nav should move to a dedicated business section");
assert.match(html, /<section\b[^>]*class="[^"]*business-section[^"]*"[^>]*id="business"/, "business section should exist");
assert.ok(fs.existsSync(locationAerialPath), "annotated Cheongna location aerial image should exist");

[
  "청라국제도시 친환경복합단지 C18BL 오피스텔 신축 사업",
  "총 522실",
  "전용 114~119㎡",
  "지하 5층 ~ 지상 49층",
  "주차 총 1,017대",
  "호실당 1.9대",
  "PRUGIO 브랜드 프리미엄",
  "The Natural Nobility",
].forEach((text) => {
  assert.ok(html.includes(text), `business section should include "${text}"`);
});

[
  "청라국제도시 개발 핵심 입지",
].forEach((text) => {
  assert.ok(html.includes(text), `location section should include "${text}"`);
});

assert.ok(
  html.includes('assets/location/cheongna-infra-aerial.png'),
  "location section should use the annotated Cheongna infrastructure aerial image"
);
assert.ok(
  !html.includes('<span class="map-pin pin-site">'),
  "location section should not overlay duplicate pins on the annotated aerial image"
);
assert.ok(!html.includes("infra-strip"), "location section should not include the redundant infra summary grid");

[
  "landing-feature-row",
  "about-feature-grid",
  "premium-section",
  "space-section",
  "community-showcase",
  "location-panorama",
  "news-reservation",
].forEach((structureName) => {
  assert.ok(html.includes(structureName), `page should include polished landing structure ${structureName}`);
});

assert.ok(!html.includes("assets/education/"), "education slide images should be removed from the page");
