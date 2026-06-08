const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");

const visitDateInput = html.match(/<input\b[^>]*name="visitDate"[^>]*>/);
assert.ok(visitDateInput, "visitDate should be an input so the browser can show a calendar picker");
assert.match(visitDateInput[0], /\btype="date"/, "visitDate input should use type=date");

const timeOptions = [...html.matchAll(/<option value="(\d{2}:00)">/g)].map((match) => match[1]);
assert.deepEqual(
  timeOptions,
  ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"],
  "visitTime should allow hourly reservations from 10:00 through 19:00"
);

assert.match(script, /fetch\(RESERVATIONS_API/, "reservation submit should call the serverless API");
assert.match(script, /X-Admin-Pin/, "admin reservation requests should send the ADMIN_PIN header");
assert.doesNotMatch(script, /localStorage\.setItem\(LEADS_KEY/, "reservations should not be stored directly in localStorage");
