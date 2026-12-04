import {
  SESSION_KEY,
  type ConsoleAccount,
  type ConsoleGroup,
  type ConsoleSession,
  type SessionLockState,
} from "./access";
import { NetworkError, resolveUserMessage } from "./errors";
import { isDefaultGroupId } from "./hq-seed";

export { NetworkError } from "./errors";

export function authErrorMessage(err: unknown, fallback: string) {
  return resolveUserMessage(err, fallback);
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw) as T;
  } catch {
    return structuredClone(fallback);
  }
}

function writeLocal<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function currentSessionToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as { token?: string }).token ?? "" : "";
  } catch {
    return "";
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const token = currentSessionToken();
  try {
    response = await fetch(path, {
      cache: "no-store",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new NetworkError(`${init?.method ?? "GET"} ${path}`);
  }
  const data = (await response.json().catch(() => ({}))) as T & {
    message?: string | string[];
  };
  if (!response.ok) {
    if (response.status >= 500) {
      throw new NetworkError(`${init?.method ?? "GET"} ${path} (${response.status})`);
    }
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(message || "Request failed");
  }
  return data;
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export type SecurityLoginEvent = {
  id: string;
  email: string;
  success: boolean;
  reason: string | null;
  at: string;
};

export type SecurityTrendPoint = { date: string; success: number; failed: number };

export type SecurityOverview = {
  accounts: number;
  groups: number;
  activeSessions: number;
  logins: {
    total: number;
    today: number;
    failed: number;
    uniqueUsers: number;
    trend: SecurityTrendPoint[];
    recent: SecurityLoginEvent[];
  };
  sessions: {
    active: number;
    unique: number;
    ended: number;
    recent: Array<{ id: string; account: string; action: string; target: string; at: string }>;
  };
  audit: {
    today: number;
    week: number;
    producer: number;
    tenant: number;
    recent: Array<{
      id: string;
      actor: string;
      action: string;
      target: string;
      detail: string | null;
      at: string;
    }>;
  };
  events: {
    critical: number;
    warnings: number;
    info: number;
    resolved: number;
    open: number;
    recent: Array<{
      id: string;
      severity: string;
      kind: string;
      title: string;
      body: string | null;
      resolved: boolean;
      at: string;
    }>;
  };
  roles: Array<{
    name: string;
    scope: string;
    members: number;
    privileges: string;
    departments: string;
  }>;
  accountsByGroup: Array<{ name: string; scope: string; members: number }>;
};

export async function getSecurityOverview(): Promise<SecurityOverview> {
  return api<SecurityOverview>("/api/console/security/overview");
}

export type TenantLoginEvent = {
  id: string;
  accountId: string | null;
  email: string;
  success: boolean;
  reason: string | null;
  createdAt: string | null;
};

export type TenantAuditEntry = {
  id: string;
  actor: string;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string | null;
};

export type TenantSecurityEvent = {
  id: string;
  kind: string;
  severity: string;
  title: string;
  body: string | null;
  resolved: boolean;
  createdAt: string | null;
};

export type TenantSession = {
  accountId: string;
  name: string;
  email: string;
  tokenHint: string;
  current: boolean;
  createdAt: string | null;
};

export async function getTenantLogins(token: string, limit = 50) {
  return api<TenantLoginEvent[]>(`/api/console/security/logins?limit=${limit}`, {
    headers: authHeaders(token),
  });
}

export async function getTenantAudit(token: string, limit = 50) {
  return api<TenantAuditEntry[]>(`/api/console/security/audit?limit=${limit}`, {
    headers: authHeaders(token),
  });
}

export async function getTenantSecurityEvents(token: string, limit = 50) {
  return api<TenantSecurityEvent[]>(`/api/console/security/events?limit=${limit}`, {
    headers: authHeaders(token),
  });
}

export async function getTenantSessions(token: string) {
  return api<TenantSession[]>("/api/console/security/sessions", {
    headers: authHeaders(token),
  });
}

export async function revokeTenantSessions(token: string, accountId?: string) {
  return api<{ revoked: number }>("/api/console/security/sessions/revoke", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ accountId }),
  });
}

export async function unlockHqSession(token: string, password: string) {
  return api<{ ok: true }>("/api/console/session/unlock", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ password }),
  });
}

function asSession(data: {
  token: string;
  user: Omit<ConsoleSession, "token">;
  locked?: SessionLockState | null;
}): ConsoleSession & { locked?: SessionLockState | null } {
  const session: ConsoleSession & { locked?: SessionLockState | null } = {
    token: data.token,
    ...data.user,
    locked: data.locked ?? null,
  };
  writeSession(session);
  return session;
}

export function readSession(): ConsoleSession | null {
  return readLocal<ConsoleSession | null>(SESSION_KEY, null);
}

export function writeSession(session: ConsoleSession | null) {
  if (!session) window.localStorage.removeItem(SESSION_KEY);
  else writeLocal(SESSION_KEY, session);
}

export async function loginConsole(
  email: string,
  password: string,
): Promise<ConsoleSession & { locked?: SessionLockState | null }> {
  const data = await api<{
    token: string;
    user: Omit<ConsoleSession, "token">;
    locked?: SessionLockState | null;
  }>("/api/console/login", { method: "POST", body: JSON.stringify({ email, password }) });
  return asSession(data);
}

export async function registerConsole(input: {
  name: string;
  email: string;
  username: string;
  password: string;
}): Promise<ConsoleSession & { locked?: SessionLockState | null }> {
  const data = await api<{
    token: string;
    user: Omit<ConsoleSession, "token">;
    locked?: SessionLockState | null;
  }>("/api/console/register", { method: "POST", body: JSON.stringify(input) });
  return asSession(data);
}

export type CompanySignupInput = {
  company: {
    name: string;
    legalName?: string;
    email?: string;
    phone?: string;
    state?: string;
    country?: string;
    currency?: string;
  };
  account: {
    name: string;
    email: string;
    username: string;
    password: string;
  };
};

export async function registerCompanyConsole(
  input: CompanySignupInput,
): Promise<ConsoleSession & { locked?: SessionLockState | null }> {
  const data = await api<{
    token: string;
    user: Omit<ConsoleSession, "token">;
    locked?: SessionLockState | null;
  }>("/api/console/register-company", { method: "POST", body: JSON.stringify(input) });
  return asSession(data);
}

export async function provisionCompanyConsole(
  token: string,
  input: CompanySignupInput,
) {
  return api<{
    company: { id: string; name: string; email?: string };
    owner: { id: string; name: string; email: string; username: string } | null;
  }>("/api/console/admin/companies", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export async function fetchGoogleAuthConfig() {
  return api<{ enabled: boolean; clientId: string | null }>("/api/console/auth/google-config");
}

export async function googleAuthConsole(input: {
  credential: string;
  intent: "login" | "signup";
  company?: CompanySignupInput["company"];
}): Promise<ConsoleSession & { locked?: SessionLockState | null }> {
  const data = await api<{
    token: string;
    user: Omit<ConsoleSession, "token">;
    locked?: SessionLockState | null;
  }>("/api/console/auth/google", { method: "POST", body: JSON.stringify(input) });
  return asSession(data);
}

export async function forgotPassword(email: string) {
  return api<{ ok: true; resetToken?: string; emailSent?: boolean }>(
    "/api/console/forgot-password",
    {
      method: "POST",
      body: JSON.stringify({ email }),
    },
  );
}

export async function resetPassword(token: string, password: string) {
  return api<{ ok: true }>("/api/console/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function fetchConsoleSession(
  token: string,
): Promise<ConsoleSession & { locked?: SessionLockState | null }> {
  const data = await api<{
    token: string;
    user: Omit<ConsoleSession, "token">;
    locked?: SessionLockState | null;
  }>("/api/console/me", { headers: authHeaders(token) });
  return asSession(data);
}

export async function logoutConsole(token?: string | null) {
  if (token) {
    await api("/api/console/logout", {
      method: "POST",
      headers: authHeaders(token),
    }).catch(() => undefined);
  }
  writeSession(null);
}

export async function changePassword(token: string, current: string, password: string) {
  return api<{ ok: true }>("/api/console/password", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ current, password }),
  });
}

export type ProfileAccount = Omit<ConsoleAccount, "password">;

export async function updateMyProfile(
  token: string,
  input: { name?: string; username?: string },
) {
  return api<ProfileAccount>("/api/console/profile", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export async function uploadProfileAvatar(token: string, file: File): Promise<ProfileAccount> {
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch("/api/console/profile/avatar", {
      method: "POST",
      body: form,
      cache: "no-store",
      headers: authHeaders(token),
    });
  } catch {
    throw new NetworkError("POST /api/console/profile/avatar");
  }
  const data = (await response.json().catch(() => ({}))) as ProfileAccount & {
    message?: string | string[];
  };
  if (!response.ok) {
    if (response.status >= 500) {
      throw new NetworkError(
        `POST /api/console/profile/avatar (${response.status})`,
      );
    }
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(message || "Profile picture upload failed");
  }
  return data;
}

export async function removeProfileAvatar(token: string) {
  return api<ProfileAccount>("/api/console/profile/avatar", {
    method: "DELETE",
    headers: authHeaders(token),
  });
}

export type HqNotice = {
  id: string;
  key: string;
  type: string;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  readAt: string | null;
  derived?: boolean;
  companyId?: string | null;
};

export async function listNotifications(token: string) {
  return api<{ unread: number; items: HqNotice[] }>("/api/console/notifications", {
    headers: authHeaders(token),
  });
}

export async function markNotificationRead(token: string, id: string) {
  return api<HqNotice>(`/api/console/notifications/${id}/read`, {
    method: "POST",
    headers: authHeaders(token),
  });
}

export async function markAllNotificationsRead(token: string) {
  return api<{ ok: true }>("/api/console/notifications/read-all", {
    method: "POST",
    headers: authHeaders(token),
  });
}

export type HqSale = {
  ticketId: string;
  paidAt: string;
  tender: string;
  cashierName: string;
  totalMinor: number;
  kind?: "sale" | "refund";
  refundOf?: string | null;
  loyaltyNumber?: string | null;
  loyaltyPointsEarned?: number | null;
  tillKey?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  storeId?: string | null;
  storeName?: string | null;
  receiptText?: string | null;
  lines?: Array<{
    id?: string;
    itemId?: string;
    name: string;
    quantity: number;
    unitPriceMinor: number;
  }>;
};

export async function listSales(): Promise<HqSale[]> {
  try {
    return await api<HqSale[]>("/api/sales");
  } catch {
    return [];
  }
}

export type HqCatalogItem = {
  id: string;
  name: string;
  category: string;
  subcategory?: string;
  sku: string;
  barcode: string;
  batchNumber?: string;
  brand?: string;
  productCode?: string;
  trackBatches?: boolean;
  baseId?: string;
  costMinor: number;
  priceMinor: number;
  /** Per-branch selling prices keyed by branch id. Falls back to priceMinor. */
  branchPrices?: Record<string, number>;
  onHand: number;
  reorderLevel: number;
  unit: string;
  unitLabel?: string;
  packSize: number;
  description?: string;
  active: boolean;
  image?: string;
  expiresAt?: string;
  taxPercent?: number;
};

export async function listCatalog(): Promise<HqCatalogItem[]> {
  try {
    return await api<HqCatalogItem[]>("/api/catalog/items");
  } catch {
    return [];
  }
}

export async function deleteCatalogItem(id: string) {
  return api<{ ok: true; id: string }>(
    `/api/catalog/items/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function uploadProductImage(itemId: string, file: File): Promise<HqCatalogItem> {
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch(`/api/console/setup/catalog/items/${encodeURIComponent(itemId)}/image`, {
      method: "POST",
      body: form,
      cache: "no-store",
    });
  } catch {
    throw new NetworkError(
      `POST /api/console/setup/catalog/items/${encodeURIComponent(itemId)}/image`,
    );
  }
  const data = (await response.json().catch(() => ({}))) as HqCatalogItem & {
    message?: string | string[];
  };
  if (!response.ok) {
    if (response.status >= 500) {
      throw new NetworkError(
        `POST /api/console/setup/catalog/items/${encodeURIComponent(itemId)}/image (${response.status})`,
      );
    }
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(message || "Image upload failed");
  }
  return data;
}

export async function listGroups(): Promise<ConsoleGroup[]> {
  return api<ConsoleGroup[]>("/api/console/groups");
}

export async function saveGroup(group: ConsoleGroup): Promise<ConsoleGroup> {
  return api<ConsoleGroup>("/api/console/groups", {
    method: "POST",
    body: JSON.stringify(group),
  });
}

export async function deleteGroup(id: string) {
  if (isDefaultGroupId(id)) {
    throw new Error("Default groups cannot be deleted");
  }
  await api(`/api/console/groups/${id}`, { method: "DELETE" });
}

export type TillStaffPinState = {
  id: string;
  name: string;
  hasPin: boolean;
};

export type TillStaffMember = {
  id: string;
  name: string;
  username?: string;
  email?: string;
  role: string;
  roleName?: string;
  source?: "staff" | "account";
  privileges?: string[];
  hasPin?: boolean;
};

export async function listTillStaff(): Promise<TillStaffMember[]> {
  return api<TillStaffMember[]>("/api/staff");
}

export async function setStaffPin(
  token: string,
  staffId: string,
  pin: string,
): Promise<TillStaffPinState> {
  return api<TillStaffPinState>("/api/staff/pin", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ staffId, pin }),
  });
}

export async function clearStaffPin(
  token: string,
  staffId: string,
): Promise<TillStaffPinState> {
  return api<TillStaffPinState>("/api/staff/pin", {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ staffId, pin: null }),
  });
}

export async function listAccounts(): Promise<Omit<ConsoleAccount, "password">[]> {
  return api<Omit<ConsoleAccount, "password">[]>("/api/console/accounts");
}

export async function saveAccount(
  account: Partial<ConsoleAccount> & { id?: string },
): Promise<Omit<ConsoleAccount, "password">> {
  return api("/api/console/accounts", {
    method: "POST",
    body: JSON.stringify(account),
  });
}

export async function deleteAccount(id: string) {
  await api(`/api/console/accounts/${id}`, { method: "DELETE" });
}

export function refreshSessionFromGroup(
  session: ConsoleSession,
  group: ConsoleGroup,
): ConsoleSession {
  if (session.groupId !== group.id) return session;
  const next = {
    ...session,
    groupName: group.name,
    scope: group.scope ?? session.scope,
    departments: group.departments,
    privileges: group.privileges,
  };
  writeSession(next);
  return next;
}

export type TillProduct =
  | "supermarket"
  | "pharmacy"
  | "industry"
  | "hotel"
  | "restaurant"
  | "dark-kitchen";

export const TILL_PRODUCTS: { id: TillProduct; label: string }[] = [
  { id: "supermarket", label: "Supermarket" },
  { id: "pharmacy", label: "Pharmacy" },
  { id: "industry", label: "Industry" },
  { id: "hotel", label: "Hotel" },
  { id: "restaurant", label: "Restaurant" },
  { id: "dark-kitchen", label: "Dark kitchen" },
];

export function tillProductLabel(value?: string | null) {
  const id =
    value === "pharmacy" ||
    value === "industry" ||
    value === "hotel" ||
    value === "restaurant" ||
    value === "dark-kitchen"
      ? value
      : "supermarket";
  return TILL_PRODUCTS.find((row) => row.id === id)?.label ?? "Supermarket";
}

export type HqTill = {
  id: string;
  name: string;
  code: string;
  branchName: string;
  branchId?: string;
  storeId?: string;
  product: TillProduct;
  active: boolean;
  hardwareHex: string | null;
  pairedAt: string | null;
  lastSeenAt: string | null;
  unpairedAt: string | null;
  subscriptionExpiresAt: string | null;
  online?: boolean;
  expired?: boolean;
};

export async function listTills(): Promise<HqTill[]> {
  try {
    return await api<HqTill[]>("/api/console/tills");
  } catch (error) {
    if (!(error instanceof NetworkError)) throw error;
    return [];
  }
}

export async function saveTill(till: Partial<HqTill>): Promise<HqTill> {
  return api<HqTill>("/api/console/tills", {
    method: "POST",
    body: JSON.stringify(till),
  });
}

export async function regenerateTillCode(id: string): Promise<HqTill> {
  return api<HqTill>(`/api/console/tills/${id}/regenerate`, { method: "POST" });
}

export async function renewTill(id: string): Promise<HqTill> {
  return api<HqTill>(`/api/console/tills/${id}/renew`, { method: "POST" });
}

export const LICENCE_YEAR_MINOR = 2_500_000;

export async function unpairTill(id: string): Promise<HqTill> {
  return api<HqTill>(`/api/console/tills/${id}/unpair`, { method: "POST" });
}

export async function payTillLicense(
  id: string,
  payment: { reference: string; provider: string; amountMinor: number },
): Promise<HqTill> {
  return api<HqTill>(`/api/console/tills/${id}/renew/pay`, {
    method: "POST",
    body: JSON.stringify(payment),
  });
}

export async function deleteTill(id: string) {
  await api(`/api/console/tills/${id}`, { method: "DELETE" });
}
