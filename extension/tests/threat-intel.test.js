import assert from "node:assert/strict";
import {normalizeThreatUrl, sha256Url} from "../threat-intel.js";

assert.equal(normalizeThreatUrl("HTTPS://Example.COM:443/login?q=1#fragment"), "https://example.com/login?q=1");
assert.equal(normalizeThreatUrl("http://Example.COM:80"), "http://example.com/");
assert.equal(await sha256Url("https://example.com/login"), await sha256Url("HTTPS://EXAMPLE.COM/login"));
console.log("threat intel: normalization and hash checks passed");
