// Run: node client/src/utils/companyFieldHints.test.js
import assert from "node:assert/strict";
import { companyFieldHint, stateFromGstin } from "./companyFieldHints.js";

assert.equal(companyFieldHint("gstin", "24ABCDE1234F1Z5"), "");
assert.match(companyFieldHint("gstin", "24ABCDE1234F1"), /15 characters/);
assert.match(companyFieldHint("gstin", "00ABCDE1234F1Z5"), /state code/);
assert.equal(companyFieldHint("gstin", ""), "");
assert.equal(companyFieldHint("pincode", "380001"), "");
assert.match(companyFieldHint("pincode", "3800"), /6 digits/);
assert.equal(companyFieldHint("mobile", "+91 9876543210"), "");
assert.equal(companyFieldHint("tanNumber", "ABCD12345E"), "");
assert.equal(stateFromGstin("27AAAAA0000A1Z5"), "Maharashtra");
console.log("companyFieldHints ok");
