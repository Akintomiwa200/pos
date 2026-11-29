import { SETTINGS_EVENT, loadStoreSettings, saveStoreSettings } from "./store-settings";
import { applyHqOrg, type HqOrgSnapshot } from "./hq-org";
import {
  addOneYear,
  isCompleteTillCode,
  isSubscriptionExpired,
  normalizeTillCode,
  normalizeTillProduct,
  type TillProduct,
} from "./till-code";
import { apiUrl } from "./api-base";

const KEY = "pos.tills.v1";
const BRANCH_KEY = "pos.branches.v1";
const STORE_KEY = "pos.stores.v1";
export const TILLS_EVENT = "pos-tills";
export const TILL_TAKEN_EVENT = "pos-till-taken";
export const TILL_EXPIRED_EVENT = "pos-till-expired";

export type StoreRecord = {
  id: string;
  name: string;
  active: boolean;
};

export type BranchRecord = {
  id: string;
  name: string;
  storeId: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  manager: string;
  active: boolean;
};

export type TillType = "counter" | "kiosk" | "mobile";

export type TillRecord = {
  id: string;
  name: string;
  code: string;
  paired: boolean;
  sessionToken: string;
  storeId: string;
  branchId: string;
  active: boolean;
  type: TillType;
  notes: string;
  lastOpenedAt: string | null;
  subscriptionExpiresAt: string | null;
  product: TillProduct;
};

export function defaultBranches(): BranchRecord[] {
  return [];
}

export function defaultDeviceTill(): TillRecord {
  return {
    id: "device-till",
    name: "",
    code: "",
    paired: false,
    sessionToken: "",
    storeId: "",
    branchId: "",
    active: true,
    type: "counter",
    notes: "",
    lastOpenedAt: null,
    subscriptionExpiresAt: null,
    product: "supermarket",
  };
}

export function defaultTills(): TillRecord[] {
  return [defaultDeviceTill()];
}

function migrateBranch(row: Partial<BranchRecord> & { id: string; name: string }): BranchRecord {
  const fallback = defaultBranches().find((item) => item.id === row.id);
  return {
    id: row.id,
    name: row.name,
    storeId: row.storeId ?? fallback?.storeId ?? "",
    address: row.address ?? fallback?.address ?? "",
    city: row.city ?? fallback?.city ?? "",
    state: row.state ?? fallback?.state ?? "Lagos",
    phone: row.phone ?? fallback?.phone ?? "",
    manager: row.manager ?? fallback?.manager ?? "",
    active: row.active ?? true,
  };
}

function looksLikeTillName(value: string) {
  return /^TILL[-_]/i.test(value.trim());
}

function migrateTill(row: Partial<TillRecord> & { id: string } & { key?: string }): TillRecord {
  const fallback = defaultDeviceTill();
  const legacyKey = typeof row.key === "string" ? row.key : "";
  const name =
    row.name && !/^counter/i.test(row.name)
      ? row.name
      : looksLikeTillName(legacyKey)
        ? legacyKey
        : (row.name ?? "");
  const code = (row.code ?? "").toUpperCase();
  const paired = Boolean(row.paired && code);
  return {
    id: row.id || fallback.id,
    name: name.trim().toUpperCase(),
    code,
    paired,
    sessionToken: row.sessionToken ?? "",
    storeId: row.storeId ?? fallback.storeId,
    branchId: row.branchId ?? fallback.branchId,
    active: row.active ?? true,
    type: row.type ?? "counter",
    notes: row.notes ?? "",
    lastOpenedAt: row.lastOpenedAt ?? null,
    subscriptionExpiresAt: row.subscriptionExpiresAt ?? null,
    product: normalizeTillProduct(row.product),
  };
}

function readList<T>(storageKey: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function emit() {
  window.dispatchEvent(new Event(TILLS_EVENT));
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}

export function loadBranches(): BranchRecord[] {
  const seedIds = new Set(["br-vi", "br-ikeja"]);
  return readList<Partial<BranchRecord> & { id: string; name: string }>(BRANCH_KEY, [])
    .map(migrateBranch)
    .filter((row) => !seedIds.has(row.id));
}

export function saveBranches(rows: BranchRecord[]) {
  localStorage.setItem(BRANCH_KEY, JSON.stringify(rows));
  emit();
}

export function loadStores(): StoreRecord[] {
  return readList<Partial<StoreRecord> & { id: string; name: string }>(STORE_KEY, [])
    .filter((row) => row.id && row.name)
    .map((row) => ({
      id: row.id,
      name: row.name,
      active: row.active ?? true,
    }));
}

export function saveStores(rows: StoreRecord[]) {
  localStorage.setItem(STORE_KEY, JSON.stringify(rows));
  emit();
}

export function ingestHqOrg(org: HqOrgSnapshot) {
  persistOrgLocations(org);
  applyHqOrg(org, loadDeviceTill());
}

export function persistOrgLocations(org: HqOrgSnapshot) {
  if (org.stores?.length) {
    saveStores(
      org.stores.map((row) => ({
        id: row.id,
        name: row.name,
        active: row.active ?? true,
      })),
    );
  }
  if (!org.branches?.length) return;
  const remote = org.branches.map((row) => ({
    id: row.id,
    name: row.name,
    storeId: row.storeId ?? "",
    address: row.address,
    city: row.city,
    state: row.state,
    phone: row.phone,
    manager: row.manager,
    active: row.active,
  }));
  const current = loadBranches();
  const byId = new Map(current.map((row) => [row.id, row]));
  saveBranches([
    ...remote.map((row) => {
      const local = byId.get(row.id);
      return local ? { ...local, ...row } : row;
    }),
    ...current.filter((row) => !remote.some((entry) => entry.id === row.id)),
  ]);
}

function readStoredTills(): TillRecord[] {
  return readList<Partial<TillRecord> & { id: string; key?: string }>(
    KEY,
    defaultTills(),
  ).map(migrateTill);
}

export function loadDeviceTill(): TillRecord {
  const list = readStoredTills();
  let till = defaultDeviceTill();
  if (list.length === 1) till = list[0]!;
  else if (list.length > 1) {
    const preferred = loadStoreSettings().activeTillId;
    till = list.find((row) => row.id === preferred) ?? list[0]!;
  }
  if (list.length !== 1) {
    localStorage.setItem(KEY, JSON.stringify([till]));
  }
  return till;
}

/** Locally forget the till code so activation can be tested again.
 * HQ still controls the till record; unpair it there if it remains bound. */
export function forgetDeviceTill() {
  const current = loadDeviceTill();
  saveDeviceTill({
    ...defaultDeviceTill(),
    product: current.product,
    storeId: current.storeId,
    branchId: current.branchId,
  });
}

export function saveDeviceTill(till: TillRecord) {
  localStorage.setItem(KEY, JSON.stringify([till]));
  const settings = loadStoreSettings();
  if (settings.activeTillId !== till.id) {
    saveStoreSettings({ ...settings, activeTillId: till.id });
  }
  emit();
}

export function loadTills(): TillRecord[] {
  return [loadDeviceTill()];
}

export function saveTills(rows: TillRecord[]) {
  saveDeviceTill(rows[0] ?? loadDeviceTill());
}

export function findTill(_id?: string | null) {
  return loadDeviceTill();
}

export function findBranch(id: string) {
  return loadBranches().find((row) => row.id === id) ?? null;
}

export function tillLabel(till: TillRecord | null) {
  if (!till?.name) return "No till assigned";
  const branch = findBranch(till.branchId);
  return `${till.name}${branch ? ` · ${branch.name}` : ""}`;
}

/** Plain-language reason this device cannot sell yet. */
export function tillBlockMessage(till: TillRecord | null | undefined) {
  if (!till) return "No till assigned to this device. Ask HQ for a till code.";
  if (tillNeedsActivation(till)) {
    return till.subscriptionExpiresAt && isSubscriptionExpired(till.subscriptionExpiresAt)
      ? "Till subscription has ended. Enter the till code from HQ to renew it."
      : "No till assigned to this device. Enter the till code from HQ to activate.";
  }
  if (!till.paired || !till.sessionToken) {
    return "No till assigned to this device. Enter the till code from HQ.";
  }
  if (!till.active) return "This till is closed in HQ. Ask an administrator to reopen it.";
  return "";
}

export function tillNeedsActivation(till: TillRecord) {
  if (till.subscriptionExpiresAt && isSubscriptionExpired(till.subscriptionExpiresAt)) {
    return true;
  }
  if (!till.paired || !till.sessionToken) {
    return !till.subscriptionExpiresAt;
  }
  return false;
}

export function revokeDeviceTill() {
  const current = loadDeviceTill();
  saveDeviceTill({
    ...current,
    paired: false,
    sessionToken: "",
  });
  window.dispatchEvent(
    new CustomEvent(TILL_TAKEN_EVENT, {
      detail: "This till is in use on another device. You have been signed out.",
    }),
  );
}

export function expireDeviceSubscription(message?: string) {
  const current = loadDeviceTill();
  saveDeviceTill({
    ...current,
    subscriptionExpiresAt: new Date(0).toISOString(),
  });
  window.dispatchEvent(
    new CustomEvent(TILL_EXPIRED_EVENT, {
      detail:
        message ||
        "Till subscription has ended. Enter the till code to renew for another year.",
    }),
  );
}

export async function activateDeviceTill(code: string, hardwareHex: string) {
  const response = await fetch(apiUrl("/api/console/tills/activate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, hardwareHex }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    name?: string;
    code?: string;
    storeId?: string;
    branchName?: string;
    branchId?: string;
    product?: string;
    sessionToken?: string;
    subscriptionExpiresAt?: string | null;
    org?: HqOrgSnapshot;
    message?: string | string[];
  };
  if (!response.ok) {
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    throw new Error(message || "Till code was rejected");
  }
  if (body.org) {
    persistOrgLocations(body.org);
  }
  const current = loadDeviceTill();
  const branch =
    loadBranches().find((row) => row.id === body.branchId) ??
    loadBranches().find(
      (row) => row.name.toLowerCase() === (body.branchName ?? "").toLowerCase(),
    );
  const next: TillRecord = {
    ...current,
    name: (body.name ?? current.name).toUpperCase(),
    code: (body.code ?? code).toUpperCase(),
    sessionToken: body.sessionToken ?? "",
    paired: Boolean(body.sessionToken),
    storeId: body.storeId ?? current.storeId,
    branchId: branch?.id ?? body.branchId ?? current.branchId,
    active: true,
    product: normalizeTillProduct(body.product),
    subscriptionExpiresAt: body.subscriptionExpiresAt ?? addOneYear().toISOString(),
  };
  saveDeviceTill(next);
  if (body.org) ingestHqOrg(body.org);
  return next;
}

export function createLicensingRequest(code: string, hardwareHex: string, extra?: { tillName?: string }): string {
  const normCode = normalizeTillCode(code);
  const hex = hardwareHex.trim().toUpperCase();
  const payload = {
    type: "TILL_LICENSING_REQUEST",
    version: 1,
    code: normCode,
    hardwareHex: hex,
    tillName: extra?.tillName || "",
    issuedAt: new Date().toISOString(),
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function parseLicensingRequest(raw: string): {
  code: string;
  hardwareHex: string;
  tillName?: string;
  issuedAt?: string;
} | null {
  try {
    const json = decodeURIComponent(escape(atob(raw.trim())));
    const data = JSON.parse(json);
    if (data && (data.code || data.hardwareHex)) {
      return {
        code: normalizeTillCode(data.code || ""),
        hardwareHex: String(data.hardwareHex || "").trim().toUpperCase(),
        tillName: data.tillName || "",
        issuedAt: data.issuedAt,
      };
    }
  } catch {}
  return null;
}

export function generateLicenseResponse(
  code: string,
  hardwareHex: string,
  options?: { name?: string; product?: TillProduct; expiresAt?: string }
): string {
  const normCode = normalizeTillCode(code);
  const hex = hardwareHex.trim().toUpperCase();
  const token = `LIC-${normCode.replace(/-/g, "").slice(0, 8)}-${hex.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`;
  const payload = {
    type: "TILL_LICENSE_RESPONSE",
    version: 1,
    code: normCode,
    hardwareHex: hex,
    sessionToken: token,
    name: (options?.name || `TILL-${hex.slice(0, 6)}`).toUpperCase(),
    product: normalizeTillProduct(options?.product),
    subscriptionExpiresAt: options?.expiresAt || addOneYear().toISOString(),
    activatedAt: new Date().toISOString(),
  };
  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}

export function applyManualLicenseResponse(responsePayload: string, hardwareHex: string): TillRecord {
  const trimmed = responsePayload.trim();
  let parsed: any = null;
  try {
    const json = decodeURIComponent(escape(atob(trimmed)));
    parsed = JSON.parse(json);
  } catch {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error("Invalid license payload format. Please check the license content.");
    }
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("License payload is empty or malformed.");
  }

  const currentHex = hardwareHex.trim().toUpperCase();
  const payloadHex = String(parsed.hardwareHex || "").trim().toUpperCase();
  if (payloadHex && currentHex && payloadHex !== currentHex) {
    throw new Error(
      `License was issued for hardware ${payloadHex.slice(0, 8)}…, but this terminal is ${currentHex.slice(0, 8)}…`,
    );
  }

  const code = normalizeTillCode(parsed.code || "");
  const current = loadDeviceTill();
  const sessionToken = parsed.sessionToken || `LIC-${Date.now()}`;
  const next: TillRecord = {
    ...current,
    name: (parsed.name || current.name || `TILL-${currentHex.slice(0, 6)}`).toUpperCase(),
    code: code || current.code,
    sessionToken,
    paired: true,
    active: true,
    product: normalizeTillProduct(parsed.product || current.product),
    subscriptionExpiresAt: parsed.subscriptionExpiresAt || addOneYear().toISOString(),
  };

  saveDeviceTill(next);
  return next;
}

export async function heartbeatDeviceTill(hardwareHex: string) {
  const till = loadDeviceTill();
  if (!till.paired || !till.code || tillNeedsActivation(till)) return { taken: false as const, expired: false as const };
  try {
    const response = await fetch(apiUrl("/api/console/tills/heartbeat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: till.code,
        hardwareHex,
        sessionToken: till.sessionToken,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      sessionToken?: string;
      subscriptionExpiresAt?: string | null;
      product?: string;
      code?: string;
      org?: HqOrgSnapshot;
      message?: string | string[];
    };
    if (response.status === 409 || body.code === "TILL_TAKEN") {
      const message = Array.isArray(body.message) ? body.message[0] : body.message;
      // HQ closes a till with the same 409 status as a device takeover. Only
      // revoke the local activation when the device was actually taken over.
      if (/no longer licensed/i.test(message ?? "")) {
        saveDeviceTill({ ...till, active: false });
        return { taken: false as const, expired: false as const };
      }
      revokeDeviceTill();
      return { taken: true as const, expired: false as const };
    }
    if (response.status === 403) {
      const message = Array.isArray(body.message) ? body.message[0] : body.message;
      expireDeviceSubscription(message);
      return { taken: false as const, expired: true as const };
    }
    if (!response.ok) return { taken: false as const, expired: false as const };
    if (body.org) ingestHqOrg(body.org);
    const nextExpires = body.subscriptionExpiresAt ?? till.subscriptionExpiresAt;
    const nextProduct = body.product ? normalizeTillProduct(body.product) : till.product;
    if (
      (body.sessionToken && body.sessionToken !== till.sessionToken) ||
      nextExpires !== till.subscriptionExpiresAt ||
      nextProduct !== till.product
    ) {
      saveDeviceTill({
        ...till,
        sessionToken: body.sessionToken ?? till.sessionToken,
        paired: true,
        subscriptionExpiresAt: nextExpires,
        product: nextProduct,
      });
    }
  } catch {
    /* HQ offline — this device keeps the till until HQ is reachable */
  }
  return { taken: false as const, expired: false as const };
}
