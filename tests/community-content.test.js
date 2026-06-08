const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");

[
  "Greenery Lounge",
  "일상이 특별해지는 커뮤니티",
  "선호도 높은 커뮤니티 시설과 조식 서비스(유료)로",
  "피트니스",
  "GX 클럽",
  "스크린골프",
  "골프연습장",
  "라운지카페",
  "작은도서관",
  "스터디룸",
  "게스트하우스",
  "그리너리 카페",
  "독서실",
  "피트니스클럽",
  "골프클럽/스크린골프",
  "근린생활시설(조식서비스 예정)",
].forEach((text) => {
  assert.ok(html.includes(text), `community section should include "${text}"`);
});

[
  "amenity-fitness.png",
  "amenity-golf.png",
  "amenity-lounge.png",
  "amenity-library.png",
].forEach((fileName) => {
  assert.match(
    html,
    new RegExp(`src="assets/community/${fileName}"`),
    `community section should use ${fileName}`
  );
  assert.ok(
    fs.existsSync(path.join(__dirname, "..", "assets", "community", fileName)),
    `${fileName} should exist in assets/community`
  );
});

assert.equal(
  (html.match(/<div class="amenity-icons">[\s\S]*?<\/div>/)?.[0].match(/<svg /g) || []).length,
  8,
  "community icon row should render eight line icons"
);
assert.match(
  css,
  /\.amenity-showcase\s*{[^}]*background:\s*transparent/s,
  "community showcase should not sit inside a glass card"
);
assert.match(
  css,
  /\.amenity-icons svg\s*{[^}]*stroke:\s*currentColor/s,
  "community icons should use line SVG styling"
);
