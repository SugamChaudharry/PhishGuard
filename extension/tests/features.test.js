import assert from "node:assert/strict";
import fs from "node:fs";
import {extractFeatures} from "../features.js";

const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
const trancoDomains = new Set(
  fs.readFileSync(new URL("../tranco_domains.txt", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
);
const rankedDomain = trancoDomains.values().next().value;
assert.ok(rankedDomain);
assert.equal(extractFeatures(`https://www.${rankedDomain}`, trancoDomains).at(-2), 1);
assert.equal(extractFeatures(`https://www.${rankedDomain}/account`, trancoDomains).at(-1), 1);
assert.equal(extractFeatures("https://unranked.example.test/account", trancoDomains).at(-1), 0);
for (const item of golden) {
  const actual = extractFeatures(item.url, trancoDomains);
  for (let i = 0; i < actual.length; i++) {
    assert.ok(Math.abs(actual[i] - item.features[i]) <= 1e-6, `${item.url} feature ${i}`);
  }
}
console.log(`features: ${golden.length}/${golden.length} vectors matched`);
