const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
const script = fs.readFileSync(path.join(root, "script.js"), "utf8");

const whiteLogoPath = path.join(root, "assets", "prugio-bi-white.png");

assert.ok(fs.existsSync(whiteLogoPath), "white Prugio BI asset should exist for dark footer backgrounds");
assert.match(html, /<strong class="footer-wordmark">StarSelah49<\/strong>/, "footer should use the StarSelah wordmark");

[
  "현장명 : 푸르지오 스타셀라49",
  "고객상담 : 010-7939-7089",
  "Copyright (c) 2024 푸르지오 스타셀라49 All Rights Reserved.",
  "홈페이지에 사용된 이미지는 소비자의 이해를 돕기 위한 것으로 실제와 다르거나 인허가 과정에 따라 변경될 수 있습니다.",
  "사업지 : 인천광역시 서구 청라동 6-7, 6-8번지",
].forEach((text) => {
  assert.ok(html.includes(text), `footer should include "${text}"`);
});

[
  "관리자 : 차성재",
  "사업자등록번호",
  "687-17-01084",
].forEach((text) => {
  assert.ok(!html.includes(text), `footer should not include "${text}"`);
});

assert.match(css, /\.site-footer\s*{[^}]*position:\s*static/s, "footer should be part of the page flow");
assert.match(css, /\.site-footer\s*{[^}]*background:\s*#071427/s, "footer should use the dark reference treatment");
assert.match(css, /\.footer-wordmark\s*{[^}]*font-size:\s*clamp\(24px,\s*2vw,\s*34px\)/s, "footer wordmark should be visible but restrained");
assert.match(css, /\.footer-link-row\s*{[^}]*display:\s*flex/s, "footer should include a simple policy/link row like the reference");
assert.match(html, /<aside class="floating-bottom-menu" data-floating-menu aria-hidden="true">/, "page should include a hidden floating bottom menu");
assert.match(
  html,
  /class="floating-action" href="https:\/\/map\.naver\.com\/p\/search\/%EC%9D%B8%EC%B2%9C%EA%B4%91%EC%97%AD%EC%8B%9C%20%EC%84%9C%EA%B5%AC%20%EC%B2%AD%EB%9D%BC%EB%8F%99%20167-25" target="_blank" rel="noopener"/,
  "floating menu location button should open the Naver Map address search"
);
assert.match(html, /class="floating-action" href="#contact" data-open-reservation/, "floating menu should include the reservation button");
assert.match(html, /<a class="floating-brand" href="#top"[^>]*>\s*<strong>StarSelah 49<\/strong>/s, "floating menu should include the centered StarSelah wordmark");
assert.match(css, /\.floating-bottom-menu\s*{[^}]*position:\s*fixed/s, "floating menu should be fixed to the viewport");
assert.match(css, /\.floating-bottom-menu\s*{[^}]*left:\s*50%[^}]*transform:\s*translate\(-50%,\s*calc\(100% \+ 34px\)\)/s, "floating menu should be centered and hidden below the viewport by default");
assert.match(css, /\.floating-bottom-menu\.is-visible\s*{[^}]*transform:\s*translate\(-50%,\s*0\)/s, "floating menu should slide up when visible");
assert.match(script, /window\.addEventListener\("scroll",\s*showFloatingMenu,\s*\{\s*passive:\s*true\s*\}\)/, "floating menu should react to page scrolling");
assert.match(script, /floatingMenuTimer\s*=\s*window\.setTimeout\(hideFloatingMenu,\s*1600\)/, "floating menu should hide after scroll inactivity");
assert.match(script, /let lastFloatingScrollY = window\.scrollY/, "floating menu should track scroll position changes");
assert.match(script, /window\.requestAnimationFrame \|\| \(\(callback\) => window\.setTimeout\(callback,\s*100\)\)/, "floating menu should keep working when requestAnimationFrame is unavailable");
