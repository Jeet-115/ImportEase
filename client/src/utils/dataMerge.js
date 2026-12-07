// Pure merge logic for File → Import data. Test: node client/src/utils/dataMerge.test.js
//
// Items match by _id. A client (company master) also matches by GSTIN, then by name, so the
// same client created separately on two computers is treated as one; its imported records are
// then moved onto the local client's id.

export const COLLECTION_LABELS = {
  companyMasters: "Clients",
  partyMasters: "Party masters",
  cashHeads: "Cash heads",
  cashPresets: "Cash head presets",
  cashReports: "Cash reports",
  holidayCalendar: "Holiday calendar",
  ledgerNames: "Ledger names",
  gstinNumbers: "GST state codes",
  gstr2bImports: "GSTR-2B imports",
  gstr2aImports: "GSTR-2A imports",
  salesDataImports: "Sales data imports",
  invoices: "Invoices",
  settings: "Settings",
};

// A processed result shares its _id with the import it came from; it follows that import's choice.
const COMPANIONS = {
  processedFiles: "gstr2bImports",
  processedFiles2A: "gstr2aImports",
  processedSalesData: "salesDataImports",
};

const IGNORED_FIELDS = new Set(["_id", "createdAt", "updatedAt"]);

const companyRef = (record) => record?.companyId ?? record?.company;
const norm = (v) => String(v ?? "").trim().toLowerCase();

const changedFields = (a, b) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (k) => !IGNORED_FIELDS.has(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );

export const itemLabel = (record) => {
  const main =
    record.companyName ?? record.partyName ?? record.name ?? record.stateName ?? record.sourceFileName;
  const date = record.uploadedAt ?? record.processedAt;
  const when = date ? new Date(date).toLocaleDateString() : "";
  if (main && when) return `${main} (${when})`;
  return main || when || record._id || "Item";
};

const withCompany = (record, idMap) => {
  const ref = companyRef(record);
  if (!ref || !idMap[ref] || idMap[ref] === ref) return record;
  const field = record.companyId !== undefined ? "companyId" : "company";
  return { ...record, [field]: idMap[ref] };
};

// Matches imported clients to local ones. Returns { importedId: localId }.
const matchCompanies = (local = [], incoming = []) => {
  const byId = new Map(local.map((c) => [c._id, c]));
  const byGstin = new Map(local.filter((c) => norm(c.gstin)).map((c) => [norm(c.gstin), c]));
  const byName = new Map(local.filter((c) => norm(c.companyName)).map((c) => [norm(c.companyName), c]));
  const map = {};
  for (const c of incoming) {
    const hit =
      byId.get(c._id) ||
      (norm(c.gstin) && byGstin.get(norm(c.gstin))) ||
      (norm(c.companyName) && byName.get(norm(c.companyName)));
    if (hit) map[c._id] = hit._id;
  }
  return map;
};

/**
 * Compares local data with an imported file.
 * Returns sections in order: Clients, Shared lists, then one per client.
 * Each section has groups (one per collection) holding `conflicts` and `added` items.
 */
export const buildMergePlan = (local, incoming) => {
  const idMap = matchCompanies(local.companyMasters, incoming.companyMasters);
  const localCompanies = new Map((local.companyMasters || []).map((c) => [c._id, c]));
  const incomingCompanies = new Map((incoming.companyMasters || []).map((c) => [c._id, c]));
  const items = []; // flat list, grouped below

  for (const [collection, data] of Object.entries(incoming)) {
    const mine = local[collection];
    if (!Array.isArray(data)) {
      // Object collections (settings) are one item.
      const changed = mine ? changedFields(mine, data) : Object.keys(data);
      if (!mine || changed.length) {
        items.push({ key: collection, collection, label: COLLECTION_LABELS[collection] || collection,
          kind: mine ? "conflict" : "added", changed, record: data, owner: null });
      }
      continue;
    }
    const mineById = new Map((Array.isArray(mine) ? mine : []).map((r) => [r._id, r]));
    for (const raw of data) {
      if (!raw || typeof raw !== "object") continue;
      const isCompany = collection === "companyMasters";
      const record = isCompany
        ? { ...raw, _id: idMap[raw._id] ?? raw._id }
        : withCompany(raw, idMap);
      const existing = mineById.get(record._id);
      const changed = existing ? changedFields(existing, record) : [];
      if (existing && !changed.length) continue;
      const ref = isCompany ? null : companyRef(record);
      items.push({
        key: `${collection}:${record._id}`,
        collection,
        label: itemLabel(record),
        kind: existing ? "conflict" : "added",
        changed,
        record,
        owner: ref && (localCompanies.has(ref) || incomingCompanies.has(ref)) ? ref : null,
      });
    }
  }

  // Attach processed results to their import.
  const byKey = new Map(items.map((i) => [i.key, i]));
  const top = [];
  for (const item of items) {
    const parent = COMPANIONS[item.collection] && byKey.get(`${COMPANIONS[item.collection]}:${item.record._id}`);
    if (parent) (parent.followers ||= []).push(item);
    else top.push(item);
  }

  const sections = new Map();
  const section = (id, title, extra = {}) => {
    if (!sections.has(id)) sections.set(id, { id, title, groups: new Map(), ...extra });
    return sections.get(id);
  };
  section("clients", "Clients");
  section("shared", "Shared lists");
  for (const item of top) {
    let s;
    if (item.collection === "companyMasters") s = section("clients", "Clients");
    else if (item.owner) {
      const name = (localCompanies.get(item.owner) || incomingCompanies.get(item.owner))?.companyName;
      s = section(`company:${item.owner}`, name || "Unnamed client", {
        companyId: item.owner,
        isNewCompany: !localCompanies.has(item.owner),
      });
    } else s = section("shared", "Shared lists");
    if (!s.groups.has(item.collection)) {
      s.groups.set(item.collection, {
        collection: item.collection,
        title: COLLECTION_LABELS[item.collection] || item.collection,
        conflicts: [],
        added: [],
      });
    }
    s.groups.get(item.collection)[item.kind === "conflict" ? "conflicts" : "added"].push(item);
  }

  return [...sections.values()]
    .map((s) => ({ ...s, groups: [...s.groups.values()] }))
    .filter((s) => s.groups.length);
};

// Default choices: keep my version for every conflict, bring in every new item.
export const defaultDecisions = (sections) => {
  const out = {};
  for (const s of sections) for (const g of s.groups) {
    for (const i of g.conflicts) out[i.key] = false;
    for (const i of g.added) out[i.key] = true;
  }
  return out;
};

/**
 * Builds the collections to write. decisions[key] === true means "take the imported one"
 * for a conflict, or "bring it in" for a new item. Records of a new client that is not
 * brought in are skipped.
 */
export const applyMerge = (local, sections, decisions) => {
  const out = {};
  const touch = (collection) => {
    if (!(collection in out)) {
      const cur = local[collection];
      out[collection] = Array.isArray(cur) ? [...cur] : cur ?? [];
    }
    return out[collection];
  };
  const put = (item) => {
    if (item.key === item.collection) {
      out[item.collection] = item.record; // whole-object collection such as settings
      return;
    }
    const list = touch(item.collection);
    const idx = list.findIndex((r) => r._id === item.record._id);
    if (idx === -1) list.push(item.record);
    else list[idx] = item.record;
  };

  for (const s of sections) {
    if (s.isNewCompany && !decisions[`companyMasters:${s.companyId}`]) continue;
    for (const g of s.groups) {
      for (const item of [...g.conflicts, ...g.added]) {
        if (!decisions[item.key]) continue;
        put(item);
        for (const f of item.followers || []) put(f);
      }
    }
  }
  return out;
};

// Replace everything: the file's data, and any collection the file lacks is emptied.
export const buildReplace = (local, incoming) => {
  const out = {};
  for (const [name, value] of Object.entries(local)) out[name] = Array.isArray(value) ? [] : {};
  return { ...out, ...incoming };
};
