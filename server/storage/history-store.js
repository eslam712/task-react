import fs from "node:fs";
import path from "node:path";

const filePath = path.resolve("server/storage/download-history.json");

function ensureStore() {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify([], null, 2));
  }
}

export function readHistory() {
  ensureStore();
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

export function appendHistory(entry) {
  const items = readHistory();
  items.unshift(entry);
  fs.writeFileSync(filePath, JSON.stringify(items.slice(0, 2000), null, 2));
}
