import assert from "node:assert/strict";
import {isTrustedHost, normalizeHostname} from "../site-preferences.js";

assert.equal(normalizeHostname(" Example.COM. "), "example.com");
assert.equal(isTrustedHost("EXAMPLE.com.", ["example.com"]), true);
assert.equal(isTrustedHost("sub.example.com", ["example.com"]), false);
assert.equal(isTrustedHost("example.com.evil.test", ["example.com"]), false);
assert.equal(isTrustedHost("", ["example.com"]), false);
assert.equal(isTrustedHost("example.com", null), false);
console.log("site preferences: exact-host trust checks passed");
