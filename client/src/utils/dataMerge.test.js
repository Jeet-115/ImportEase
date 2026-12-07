// Run: node client/src/utils/dataMerge.test.js
import assert from "node:assert/strict";
import { applyMerge, buildMergePlan, buildReplace, defaultDecisions } from "./dataMerge.js";

const local = {
  companyMasters: [
    { _id: "A", companyName: "Alpha", gstin: "24AAA" },
    { _id: "B", companyName: "Beta", gstin: "" },
  ],
  partyMasters: [{ _id: "p1", companyId: "A", partyName: "Old name", updatedAt: "1" }],
  gstr2bImports: [],
  processedFiles: [],
  ledgerNames: [{ _id: "l1", name: "Purchase" }],
  settings: {},
  cashHeads: [{ _id: "c1", companyId: "A", name: "Cash" }],
};

const incoming = {
  companyMasters: [
    { _id: "A", companyName: "Alpha", gstin: "24AAA" }, // same
    { _id: "B2", companyName: "beta ", gstin: "", address: "x" }, // same client, other id
    { _id: "N", companyName: "New Co" }, // new client
  ],
  partyMasters: [
    { _id: "p1", companyId: "A", partyName: "New name", updatedAt: "2" }, // conflict
    { _id: "p2", companyId: "B2", partyName: "On Beta" }, // new, remapped to B
    { _id: "p3", companyId: "N", partyName: "On New" }, // new, under new client
  ],
  gstr2bImports: [{ _id: "g1", company: "A", sourceFileName: "jan.xlsx" }],
  processedFiles: [{ _id: "g1", company: "A", processedRows: [] }],
  ledgerNames: [{ _id: "l1", name: "Purchase", updatedAt: "later" }], // only timestamp differs
  settings: { theme: "dark" },
};

const plan = buildMergePlan(local, incoming);
const titles = plan.map((s) => s.title);
assert.deepEqual(titles, ["Clients", "Shared lists", "Alpha", "Beta", "New Co"]);

const clients = plan[0].groups[0];
assert.deepEqual(clients.conflicts.map((i) => i.key), ["companyMasters:B"]); // matched by name
assert.deepEqual(clients.added.map((i) => i.key), ["companyMasters:N"]);
assert.deepEqual(plan[1].groups.map((g) => g.collection), ["settings"]); // ledger unchanged

const alpha = plan[2];
const g2b = alpha.groups.find((g) => g.collection === "gstr2bImports");
assert.equal(g2b.added[0].followers.length, 1, "processed result follows its import");
assert.ok(!alpha.groups.some((g) => g.collection === "processedFiles"));
assert.equal(plan[3].groups[0].added[0].record.companyId, "B", "record moved to local client id");
assert.equal(plan[4].isNewCompany, true);

// Defaults: keep mine on conflicts, bring in new items.
const d = defaultDecisions(plan);
let out = applyMerge(local, plan, d);
assert.equal(out.partyMasters.find((p) => p._id === "p1").partyName, "Old name");
assert.deepEqual(out.partyMasters.map((p) => p._id), ["p1", "p2", "p3"]);
assert.equal(out.processedFiles.length, 1);
assert.equal(out.companyMasters.length, 3);
assert.equal(out.companyMasters.find((c) => c._id === "B").address, undefined);
assert.ok(!("settings" in out));
assert.ok(!("cashHeads" in out), "untouched collections are not rewritten");

// Take imported on conflicts; skip the new client, which also skips its records.
out = applyMerge(local, plan, { ...d, "partyMasters:p1": true, "companyMasters:B": true, "companyMasters:N": false, settings: true });
assert.equal(out.partyMasters.find((p) => p._id === "p1").partyName, "New name");
assert.ok(!out.partyMasters.some((p) => p._id === "p3"));
assert.equal(out.companyMasters.find((c) => c._id === "B").address, "x");
assert.equal(out.companyMasters.length, 2);
assert.equal(out.settings.theme, "dark");
assert.equal(local.partyMasters[0].partyName, "Old name", "local data not mutated");

// Replace: file wins, collections missing from the file are emptied.
const rep = buildReplace(local, incoming);
assert.deepEqual(rep.cashHeads, []);
assert.equal(rep.partyMasters.length, 3);

console.log("dataMerge ok");
