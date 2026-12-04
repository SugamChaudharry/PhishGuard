import assert from "node:assert/strict";
import fs from "node:fs";
import {extractFeatures, FEATURE_NAMES, isTrancoDomain, registeredDomain} from "../features.js";

const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
const trancoDomains = new Set(
  fs.readFileSync(new URL("../tranco_domains.txt", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
);
const rankedDomain = trancoDomains.values().next().value;
assert.ok(rankedDomain);
assert.equal(isTrancoDomain(`www.${rankedDomain}`, trancoDomains), true);
assert.equal(isTrancoDomain("unranked.example.test", trancoDomains), false);
assert.equal(FEATURE_NAMES.length, 23);
assert.equal(registeredDomain("www.gla.ac.in"), "gla.ac.in");
assert.equal(extractFeatures("https://www.gla.ac.in/")[5], 1);
for (const item of golden) {
  const actual = extractFeatures(item.url);
  for (let i = 0; i < actual.length; i++) {
    assert.ok(Math.abs(actual[i] - item.features[i]) <= 1e-6, `${item.url} feature ${i}`);
  }
}
console.log(`features: ${golden.length}/${golden.length} vectors matched`);
