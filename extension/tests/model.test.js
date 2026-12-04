import assert from "node:assert/strict";
import fs from "node:fs";
import {extractFeatures, FEATURE_NAMES} from "../features.js";
import {explain, score, verdict} from "../model.js";

const model = JSON.parse(fs.readFileSync(new URL("../model.json", import.meta.url)));
const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
assert.deepEqual(model.feature_order, FEATURE_NAMES);
for (const item of golden) {
  const actual = score(item.features, model);
  assert.ok(Math.abs(actual - item.score) <= 1e-4, item.url);
}
const {yellow, red} = model.thresholds;
assert.ok(yellow < red);
assert.equal(verdict(yellow / 2, model), "safe");
assert.equal(verdict((yellow + red) / 2, model), "warn");
assert.equal(verdict(red, model), "danger");
const lookalikeFeatures = extractFeatures("https://secure-login-amazon.example.test/account");
const lookalikeAccount = score(lookalikeFeatures, model);
assert.equal(verdict(lookalikeAccount, model), "danger");
assert.ok(explain(lookalikeFeatures, model).length > 0);
for (const url of ["https://www.gla.ac.in/","https://www.iitd.ac.in/","https://example.org/about"]) {
  assert.equal(verdict(score(extractFeatures(url), model), model), "safe", url);
}
console.log(`model: ${golden.length}/${golden.length} scores matched`);
