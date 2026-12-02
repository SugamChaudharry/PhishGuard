import assert from "node:assert/strict";
import fs from "node:fs";
import {score} from "../model.js";

const model = JSON.parse(fs.readFileSync(new URL("../model.json", import.meta.url)));
const golden = JSON.parse(fs.readFileSync(new URL("./golden.json", import.meta.url)));
for (const item of golden) {
  const actual = score(item.features, model);
  assert.ok(Math.abs(actual - item.score) <= 1e-4, item.url);
}
console.log(`model: ${golden.length}/${golden.length} scores matched`);
