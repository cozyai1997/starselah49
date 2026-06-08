const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

const transparentLogoPath = path.join(__dirname, "..", "assets", "prugio-bi-transparent.png");
const whiteLogoPath = path.join(__dirname, "..", "assets", "prugio-bi-white.png");

const hasTransparentPixels = (pngPath) => {
  const buffer = fs.readFileSync(pngPath);
  assert.equal(buffer.toString("ascii", 1, 4), "PNG", "logo asset should be a PNG");

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const data = buffer.subarray(dataStart, dataEnd);

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") {
      idatParts.push(data);
    } else if (type === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  assert.equal(bitDepth, 8, "transparent logo test expects an 8-bit PNG");
  assert.equal(colorType, 6, "transparent logo should be saved as RGBA");

  const bytesPerPixel = 4;
  const stride = width * bytesPerPixel;
  const inflated = zlib.inflateSync(Buffer.concat(idatParts));
  const previous = Buffer.alloc(stride);
  let inputOffset = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[inputOffset];
    inputOffset += 1;
    const row = Buffer.from(inflated.subarray(inputOffset, inputOffset + stride));
    inputOffset += stride;

    for (let x = 0; x < stride; x += 1) {
      const left = x >= bytesPerPixel ? row[x - bytesPerPixel] : 0;
      const up = previous[x];
      const upLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] : 0;
      const paeth = (() => {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        if (pa <= pb && pa <= pc) return left;
        return pb <= pc ? up : upLeft;
      })();

      if (filter === 1) row[x] = (row[x] + left) & 255;
      if (filter === 2) row[x] = (row[x] + up) & 255;
      if (filter === 3) row[x] = (row[x] + Math.floor((left + up) / 2)) & 255;
      if (filter === 4) row[x] = (row[x] + paeth) & 255;
    }

    for (let x = 3; x < stride; x += bytesPerPixel) {
      if (row[x] < 255) return true;
    }

    row.copy(previous);
  }

  return false;
};

assert.ok(fs.existsSync(transparentLogoPath), "transparent Prugio BI asset should exist");
assert.ok(hasTransparentPixels(transparentLogoPath), "transparent Prugio BI asset should contain transparent pixels");
assert.ok(fs.existsSync(whiteLogoPath), "white Prugio BI asset should exist for dark footer backgrounds");
assert.match(html, /<strong class="brand-title">StarSelah49<\/strong>/, "header should use the StarSelah wordmark from the reference");
assert.match(html, /<strong class="footer-wordmark">StarSelah49<\/strong>/, "footer should use the StarSelah wordmark from the reference");
assert.match(html, /ABOUT StarSelah 49/, "about section kicker should use the corrected English brand spelling");
assert.match(css, /--prugio-green:\s*#015152/i, "design should expose the Prugio British Green token");
assert.match(css, /--prugio-gray:\s*#5A6770/i, "design should expose the Prugio Premium Gray token");
assert.match(css, /--prugio-black:\s*#000000/i, "design should expose the Prugio Black token");
assert.doesNotMatch(css, /\.brand-bi\s*{[^}]*background:\s*var\(--prugio-black\)/s, "header logo wrapper should not add a black background");
assert.doesNotMatch(css, /\.footer-logo\s*{[^}]*background:\s*var\(--prugio-black\)/s, "footer logo should not add a black background");
assert.match(css, /\.site-header\s*{[^}]*background:\s*rgba\(2,\s*13,\s*28,\s*0\.92\)/s, "header should use the dark night-view treatment from the reference");
assert.match(css, /\.hero\s*{[^}]*background-image:\s*linear-gradient[^}]*assets\/starcella-night-hero\.png/s, "hero should use the supplied night-view image");
assert.match(css, /\.hero\s*{[^}]*min-height:\s*100vh/s, "hero should open as a full-screen visual");
assert.match(css, /\.premium-section\s*{[^}]*background-image:\s*linear-gradient[^}]*assets\/starcella-night-hero\.png/s, "premium section should reuse the night city visual");
assert.match(css, /\.premium-section\s*{[^}]*min-height:\s*clamp\(480px,\s*42vw,\s*620px\)/s, "premium section should use a large image-banner height");
assert.match(css, /\.premium-section::after\s*{[^}]*linear-gradient\(180deg,\s*transparent,\s*rgba\(2,\s*13,\s*28,\s*0\.62\)\)/s, "premium section should include a bottom dim overlay");
assert.match(css, /\.community-showcase::before\s*{[^}]*assets\/starcella-night-hero\.png/s, "community section should share the image-banner visual tone");
assert.match(css, /\.location-section\s+\.location-grid\s*{[^}]*width:\s*100%/s, "location section should use a full-width image banner grid");
assert.match(css, /\.video-section\s*{[^}]*background:\s*linear-gradient/s, "video section should use the refined banner-adjacent background");
assert.match(css, /\.section-shell\s*{[^}]*width:\s*min\(1220px,\s*calc\(100%\s*-\s*64px\)\)/s, "page sections should share the refined reference width");
assert.match(css, /\.primary-button\s*{[^}]*background:\s*var\(--prugio-green\)/s, "primary buttons should use Prugio British Green");
assert.doesNotMatch(html, /class="news-block"|새로운 소식/, "news content should not return in the redesigned banner area");
assert.doesNotMatch(
  html,
  /<span>입<\/span>|<span>교<\/span>|<span>자<\/span>|<span>직<\/span>|<span>상<\/span>|<span>조<\/span>/,
  "premium 02 row should use line icons instead of single-letter badges"
);
assert.equal(
  (html.match(/class="premium-line-icon"/g) || []).length,
  6,
  "premium 02 row should render six line icon containers"
);
const premiumIconPaths = [
  "location-premium.svg",
  "traffic-premium.svg",
  "nature-premium.svg",
  "work-premium.svg",
  "product-premium.svg",
  "view-premium.svg",
];
premiumIconPaths.forEach((fileName) => {
  const iconPath = path.join(__dirname, "..", "assets", "icons", fileName);
  assert.ok(fs.existsSync(iconPath), `premium 02 SVG icon should exist: ${fileName}`);
  assert.match(
    fs.readFileSync(iconPath, "utf8"),
    /#015152/i,
    `premium 02 SVG icon should use Prugio green: ${fileName}`
  );
  assert.ok(
    html.includes(`src="assets/icons/${fileName}"`),
    `premium 02 icon should be loaded from the SVG asset folder: ${fileName}`
  );
});
assert.equal(
  (html.match(/<span class="premium-line-icon" aria-hidden="true">\s*<img src="assets\/icons\/[^"]+\.svg" alt="" \/>\s*<\/span>/g) || []).length,
  6,
  "premium 02 row should use external SVG image files"
);
Array.from(html.matchAll(/<span class="premium-line-icon"[^>]*>([\s\S]*?)<\/span>/g)).forEach((match) => {
  assert.doesNotMatch(match[1], /<svg\b/, "premium 02 icons should not be inline SVG markup");
});
assert.match(
  css,
  /\.premium-line-icon\s*{[^}]*color:\s*var\(--prugio-green\)/s,
  "premium 02 icons should use the Prugio green line treatment"
);
assert.match(
  css,
  /\.premium-line-icon img\s*{[^}]*object-fit:\s*contain/s,
  "premium 02 SVG image assets should be sized as clean contained icons"
);
assert.match(
  css,
  /\.premium-line-icon img\s*{[^}]*width:\s*82px[^}]*height:\s*82px/s,
  "premium 02 SVG icons should share the same desktop display size"
);
assert.doesNotMatch(
  css,
  /\.premium-line-icon img\s*{[^}]*transform:/s,
  "premium 02 SVG icons should not use per-icon transform sizing"
);
assert.doesNotMatch(css, /\.premium-line-icon svg\b/, "premium 02 should not depend on inline SVG-specific CSS");
assert.doesNotMatch(
  css,
  /\.complex-icon-row span\s*{[^}]*border:/s,
  "premium 02 icons should not use bordered text badge styling"
);
[
  "입지 프리미엄",
  "스타필드, 돔구장, 서울아산병원청라 등 핵심 인프라 인접",
  "교통 프리미엄",
  "7호선 연장, 공항철도, 제3연륙교 등 광역교통 개선",
  "자연 프리미엄",
  "베어즈베스트 청라 GC, 아라빛섬, 공촌유수지 체감",
  "직주 프리미엄",
  "의료복합타운, 하나금융타운, 인천하이테크파크 등 업무시설",
  "상품 프리미엄",
  "전세대 남향 위주, 타입별 조망 선택 가능, 세대당 1.9대 주차",
  "조망 프리미엄",
  "오션뷰, 필드뷰, 시티뷰 확보로 차원이 다른 일상",
].forEach((text) => {
  assert.ok(html.includes(text), `premium 02 content should stay unchanged: ${text}`);
});
premiumIconPaths.forEach((fileName) => {
  const icon = fs.readFileSync(path.join(__dirname, "..", "assets", "icons", fileName), "utf8");
  assert.match(icon, /svg/i, `premium 02 icon asset should be SVG markup: ${fileName}`);
});

const businessSectionStart = html.indexOf('<section class="about-section business-section"');
const businessSectionEnd = html.indexOf('<section class="premium-section"', businessSectionStart);
assert.ok(businessSectionStart >= 0 && businessSectionEnd > businessSectionStart, "about business section should exist before premium section");
const businessSection = html.slice(businessSectionStart, businessSectionEnd);
assert.match(businessSection, /<div class="section-head about-head">/, "about section should use the centered reference heading layout");
assert.match(businessSection, /청라의 중심에서 가장 빛나는 가치/, "about heading should match the reference-style message");
assert.equal(
  (businessSection.match(/<article>/g) || []).length,
  5,
  "about section should render five feature cards"
);
assert.equal(
  (businessSection.match(/<img src="/g) || []).length,
  5,
  "about feature cards should each include an image"
);
assert.match(
  businessSection,
  /<img src="assets\/interior\/starcella-city-view\.png" alt="스타셀라49 시티뷰 실내 설계 이미지" \/>/,
  "about innovative design feature should use the supplied city-view interior image"
);
assert.match(
  businessSection,
  /<img src="assets\/parking\/parking-garage\.png" alt="스타셀라49 여유로운 주차 공간 이미지" \/>/,
  "about parking feature should use the supplied parking garage image"
);
assert.match(
  css,
  /\.about-feature-grid\s*{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/s,
  "about feature grid should use the five-card desktop layout from the reference"
);
assert.match(
  css,
  /\.about-feature-grid\s*{[^}]*background:\s*transparent[^}]*border:\s*0[^}]*box-shadow:\s*none/s,
  "about feature grid should not show a visible enclosing border box"
);
assert.match(
  css,
  /\.about-feature-grid article\s*{[^}]*background:\s*transparent[^}]*border:\s*0[^}]*box-shadow:\s*none/s,
  "about feature cards should not show individual text border boxes"
);
assert.match(
  css,
  /\.about-head p\s*{[^}]*font-weight:\s*450/s,
  "about intro copy should use a lighter, less distracting weight"
);
assert.match(
  css,
  /\.about-feature-grid p\s*{[^}]*font-weight:\s*450/s,
  "about card body copy should use a lighter refined weight"
);

const premiumCopyStart = html.indexOf('<div class="premium-copy">');
const premiumMetricsStart = html.indexOf('<div class="premium-metrics"', premiumCopyStart);
const premiumSectionEnd = html.indexOf("</section>", premiumCopyStart);
assert.ok(premiumCopyStart >= 0, "premium copy block should exist");
assert.ok(
  premiumMetricsStart > premiumCopyStart && premiumMetricsStart < premiumSectionEnd,
  "premium metrics should be grouped inside the premium copy block"
);
assert.doesNotMatch(
  html,
  /<\/div>\s*<div class="premium-metrics"/,
  "premium metrics should not sit as a separate right-side grid column"
);
