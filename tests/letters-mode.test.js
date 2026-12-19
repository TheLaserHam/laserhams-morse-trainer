import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DIGITS, LETTERS, PUNCTUATION } from "../js/morse.js";
import { sanitizeSettings } from "../js/progress.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Letters is a stored mode with A to Z, digits, and punctuation kept separate", () => {
  assert.equal(sanitizeSettings({ mode: "letters" }).mode, "letters");
  assert.equal(sanitizeSettings({ mode: "listen" }).mode, "listen");
  assert.equal(LETTERS.join(""), "ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  assert.equal(DIGITS.join(""), "0123456789");
  assert.equal(PUNCTUATION.length, 15);
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  const groupStart = html.indexOf('aria-label="Mode"');
  const group = html.slice(groupStart, html.indexOf("</div>", groupStart));
  assert.match(group, />Letters</);
  assert.match(html, /id="letter-heading">Letters</);
  assert.match(html, /id="digit-heading">Digits</);
  assert.match(html, /id="punctuation-heading">Punctuation</);
  assert.match(html, /id="letter-grid"/);
  assert.match(html, /id="digit-grid"/);
  assert.match(html, /id="punctuation-grid"/);
  assert.match(html, /id="test-keys"/);
  assert.match(html, /max="51"/);
  const app = readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(app, /fillPicker\(els\["letter-grid"\], LETTERS, "Letter"\)/);
  assert.match(app, /fillPicker\(els\["digit-grid"\], DIGITS, "Digit"\)/);
  assert.match(app, /fillPicker\(els\["punctuation-grid"\], PUNCTUATION, "Punctuation"\)/);
  assert.match(app, /function playChosen/);
});
