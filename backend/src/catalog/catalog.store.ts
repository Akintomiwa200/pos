import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CatalogItem } from "./catalog.seed";

const FILE = join(process.cwd(), "data", "catalog.json");
const HISTORY_FILE = join(process.cwd(), "data", "catalog-history.json");

export type CatalogFieldChange = {
  field: string;
  from?: string | number | boolean | Record<string, number> | null;
  to?: string | number | boolean | Record<string, number> | null;
};

/** One edit to a product: price/cost changes, status, details, creation or removal. */
export type CatalogChange = {
  id: string;
  at: string;
  itemId: string;
  itemName: string;
  action: "created" | "updated" | "deleted";
  changes: CatalogFieldChange[];
};

export async function loadCatalogFile(): Promise<CatalogItem[] | null> {
  try {
    const raw = await readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as CatalogItem[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveCatalogFile(items: CatalogItem[]) {
  await mkdir(join(process.cwd(), "data"), { recursive: true });
  await writeFile(FILE, JSON.stringify(items, null, 2), "utf8");
}

export async function loadCatalogHistory(): Promise<CatalogChange[] | null> {
  try {
    const raw = await readFile(HISTORY_FILE, "utf8");
    const parsed = JSON.parse(raw) as CatalogChange[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveCatalogHistory(rows: CatalogChange[]) {
  await mkdir(join(process.cwd(), "data"), { recursive: true });
  await writeFile(HISTORY_FILE, JSON.stringify(rows, null, 2), "utf8");
}
