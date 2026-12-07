// Export / import of the whole data folder as one JSON file.
// Only top-level *.json files are moved; the auth folder (login, device id) and backups stay put.
import { app, dialog } from "electron";
import fs from "node:fs";
import path from "node:path";

const FORMAT = "importease-data";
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
    defaultPath: `ImportEase-data-${stamp().slice(0, 10)}.json`,
    filters: [{ name: "ImportEase data", extensions: ["json"] }],
  });
  if (canceled || !filePath) return { canceled: true };
  const payload = {
    format: FORMAT,
    version: 1,
    appVersion: app.getVersion(),
    exportedAt: new Date().toISOString(),
    collections: readAllData(dir),
  };
  fs.writeFileSync(filePath, JSON.stringify(payload), "utf8");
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
    filters: [{ name: "ImportEase data", extensions: ["json"] }],
  });
  if (canceled || !filePaths?.[0]) return { canceled: true };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePaths[0], "utf8"));
  } catch {
    return { error: "This file could not be read. Pick a file made with Export data." };
  }
  if (parsed?.format !== FORMAT || !isValidCollections(parsed.collections)) {
    return { error: "This is not an ImportEase data file. Pick a file made with Export data." };
  }
  return {
    ok: true,
    fileName: path.basename(filePaths[0]),
    exportedAt: parsed.exportedAt,
    appVersion: parsed.appVersion,
    incoming: parsed.collections,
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
