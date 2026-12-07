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
