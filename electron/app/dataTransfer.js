// Export / import of the whole data folder as one .zip file.
// Only top-level *.json files are moved; the auth folder (login, device id) and backups stay put.
import { app, dialog } from "electron";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import fs from "node:fs";
import path from "node:path";

const FORMAT = "importease-data";
const MANIFEST = "importease-export.json";
const VALID_NAME = /^[A-Za-z0-9_-]+$/;

const listCollections = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) => e.name.slice(0, -5))
    .filter((name) => VALID_NAME.test(name));

export const readAllData = (dir) => {
  const out = {};
  for (const name of listCollections(dir)) {
    const raw = fs.readFileSync(path.join(dir, `${name}.json`), "utf8");
    out[name] = raw.trim() ? JSON.parse(raw) : [];
  }
  return out;
};

// Local date and time, safe for a file name: 2026-12-07-17-22-41
const stamp = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace(/[:T]/g, "-");

export const exportData = async (win, dir) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: "Export ImportEase data",
    defaultPath: `ImportEase-data-${stamp().slice(0, 10)}.zip`,
    filters: [{ name: "ImportEase data", extensions: ["zip"] }],
  });
  if (canceled || !filePath) return { canceled: true };
  const manifest = {
    format: FORMAT,
    version: 1,
    appVersion: app.getVersion(),
    exportedAt: new Date().toISOString(),
  };
  const files = { [MANIFEST]: strToU8(JSON.stringify(manifest, null, 2)) };
  for (const name of listCollections(dir)) {
    files[`${name}.json`] = fs.readFileSync(path.join(dir, `${name}.json`));
  }
  fs.writeFileSync(filePath, zipSync(files, { level: 6 }));
  return { ok: true, filePath };
};

const isValidCollections = (collections) =>
  collections &&
  typeof collections === "object" &&
  !Array.isArray(collections) &&
  Object.entries(collections).every(
    ([name, value]) => VALID_NAME.test(name) && value && typeof value === "object",
  );

export const pickImportFile = async (win, dir) => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: "Import ImportEase data",
    properties: ["openFile"],
    filters: [{ name: "ImportEase data", extensions: ["zip"] }],
  });
  if (canceled || !filePaths?.[0]) return { canceled: true };
  let manifest;
  const collections = {};
  try {
    const entries = unzipSync(fs.readFileSync(filePaths[0]));
    for (const [entry, bytes] of Object.entries(entries)) {
      // Files may sit at the top of the zip or inside one folder (a zipped ImportEaseStorage).
      // Windows' own "Compress" writes backslashes, so split on both.
      const parts = entry.split(/[\\/]/);
      const base = parts.pop();
      if (!base.endsWith(".json") || parts.includes("auth") || parts.includes("backups")) continue;
      const text = strFromU8(bytes);
      const data = text.trim() ? JSON.parse(text) : [];
      if (base === MANIFEST) manifest = data;
      else collections[base.slice(0, -5)] = data;
    }
  } catch {
    return { error: "This file could not be read. Pick a .zip made with Export data." };
  }
  const known = ["companyMasters", "partyMasters", "gstr2bImports"];
  const looksRight = manifest?.format === FORMAT || known.some((k) => k in collections);
  if (!looksRight || !isValidCollections(collections)) {
    return { error: "This is not an ImportEase data file. Pick a .zip made with Export data." };
  }
  return {
    ok: true,
    fileName: path.basename(filePaths[0]),
    exportedAt: manifest?.exportedAt,
    appVersion: manifest?.appVersion,
    incoming: collections,
    local: readAllData(dir),
  };
};

// Backs up every current data file, then writes the given collections.
export const applyImport = (dir, collections) => {
  if (!isValidCollections(collections)) {
    return { error: "Nothing was changed: the import data was not valid." };
  }
  const backupDir = path.join(dir, "backups", `before-import-${stamp()}`);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const name of listCollections(dir)) {
    fs.copyFileSync(path.join(dir, `${name}.json`), path.join(backupDir, `${name}.json`));
  }
  for (const [name, data] of Object.entries(collections)) {
    const target = path.join(dir, `${name}.json`);
    // Write to a temp file and rename, so a crash never leaves half a file.
    fs.writeFileSync(`${target}.tmp`, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(`${target}.tmp`, target);
  }
  return { ok: true, backupDir };
};
