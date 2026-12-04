import assert from "node:assert/strict";
import {makeDecision} from "../decision.js";

const model = {thresholds:{yellow:0.7, red:0.9}};
const ioc = makeDecision({iocMatch:{matched:true}, modelAvailable:true, modelScore:0.1, model, trusted:true});
assert.equal(ioc.verdict, "danger");
assert.equal(ioc.detectionSource, "threat_intelligence");

assert.equal(makeDecision({iocMatch:null, modelAvailable:true, modelScore:0.95, model, trusted:false}).verdict, "danger");
assert.equal(makeDecision({iocMatch:null, modelAvailable:true, modelScore:0.75, model, trusted:false}).verdict, "warn");
assert.equal(makeDecision({iocMatch:null, modelAvailable:true, modelScore:0.75, model, trusted:true}).verdict, "safe");
assert.equal(makeDecision({iocMatch:null, modelAvailable:false, modelScore:null, model:null, trusted:false}).verdict, "unknown");
console.log("decision: priority and threshold checks passed");
