import assert from "node:assert/strict";
import fs from "node:fs";
import {extractFeatures} from "../features.js";
import {score, verdict} from "../model.js";

const model = JSON.parse(fs.readFileSync(new URL("../model.json", import.meta.url)));
const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
const trancoDomains = new Set(
  fs.readFileSync(new URL("../tranco_domains.txt", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
);
for (const item of golden) {
  const actual = score(item.features, model);
  assert.ok(Math.abs(actual - item.score) <= 1e-4, item.url);
}
const {yellow, red} = model.thresholds;
assert.ok(yellow < red);
assert.equal(verdict(yellow / 2, model), "safe");
assert.equal(verdict((yellow + red) / 2, model), "warn");
assert.equal(verdict(red, model), "danger");
const amazonAccount = score(extractFeatures("https://www.amazon.in/account", trancoDomains), model);
const lookalikeAccount = score(extractFeatures("https://secure-login-amazon.example.test/account", trancoDomains), model);
assert.equal(verdict(amazonAccount, model), "safe");
assert.equal(verdict(lookalikeAccount, model), "danger");
console.log(`model: ${golden.length}/${golden.length} scores matched`);
