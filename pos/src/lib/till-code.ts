export function normalizeTillCode(raw: string) {
  const hex = raw.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 16);
  return (hex.match(/.{1,4}/g) ?? []).join("-");
}

export function isCompleteTillCode(value: string) {
  return /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(
    normalizeTillCode(value),
  );
}

export function addOneYear(from = new Date()) {
  const next = new Date(from);
  next.setFullYear(next.getFullYear() + 1);
  return next;
}

export function isSubscriptionExpired(expiresAt: string | null | undefined) {
  if (!expiresAt) return true;
  const at = Date.parse(expiresAt);
  return !Number.isFinite(at) || at <= Date.now();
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

export function normalizeTillProduct(value?: string | null): TillProduct {
  if (
    value === "pharmacy" ||
    value === "industry" ||
    value === "hotel" ||
    value === "restaurant" ||
    value === "dark-kitchen"
  ) {
    return value;
  }
  return "supermarket";
}

/** Packages that sell from a barcode/item grid instead of tables, rooms or prep tickets. */
export function usesItemGrid(product: TillProduct) {
  return product === "supermarket" || product === "pharmacy" || product === "industry";
}

/** Kitchen Display ships only with food-service packages. */
export function supportsKitchenDisplay(product: TillProduct) {
  return product === "restaurant" || product === "dark-kitchen";
}

export function tillProductLabel(value?: string | null) {
  const id = normalizeTillProduct(value);
  return TILL_PRODUCTS.find((row) => row.id === id)?.label ?? "Supermarket";
}
