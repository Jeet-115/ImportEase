// Run: node client/src/hooks/useGlobalKeys.test.js
import assert from "node:assert/strict";

const { parentPath } = await import("./useGlobalKeys.js");
{
  assert.equal(parentPath("/company/abc/process-gstr2b"), "/company/abc");
  assert.equal(parentPath("/company/abc"), "/");
  assert.equal(parentPath("/company-masters", { editCompanyId: "abc" }), "/company/abc");
  assert.equal(parentPath("/ledger-names"), "/");
  assert.equal(parentPath("/"), null);
  console.log("parentPath ok");
}

const { matchesCombo } = await import("./useHotkey.js");
const ev = (key, mods = {}) => ({ key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods });
assert.ok(matchesCombo(ev("g", { altKey: true }), "alt+g"));
assert.ok(matchesCombo(ev("G", { altKey: true }), "alt+g"));
assert.ok(!matchesCombo(ev("g", { altKey: true, ctrlKey: true }), "alt+g"));
assert.ok(matchesCombo(ev("F3"), "f3"));
assert.ok(!matchesCombo(ev("F3", { shiftKey: true }), "f3"));
console.log("matchesCombo ok");
