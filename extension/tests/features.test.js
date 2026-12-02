import assert from "node:assert/strict";
import fs from "node:fs";
import {extractFeatures} from "../features.js";

const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
for (const item of golden) {
  const actual = extractFeatures(item.url);
  for (let i = 0; i < actual.length; i++) {
    assert.ok(Math.abs(actual[i] - item.features[i]) <= 1e-6, `${item.url} feature ${i}`);
  }
}
console.log(`features: ${golden.length}/${golden.length} vectors matched`);
