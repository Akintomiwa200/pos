import { useEffect, useState } from "react";

export const CUSTOMER_DISPLAY_KEY = "pos.customer-display.v1";
export const CUSTOMER_DISPLAY_EVENT = "pos-customer-display";

export type CustomerDisplayPhase = "idle" | "sale" | "paid";

export type CustomerDisplayLine = {
  id: string;
  name: string;
  quantity: number;
  unitLabel?: string;
  lineTotalMinor: number;
};

export type CustomerDisplayTotals = {
  subtotalMinor: number;
  discountMinor: number;
  serviceMinor: number;
  vatMinor: number;
  totalMinor: number;
};

export type CustomerDisplayState = {
  phase: CustomerDisplayPhase;
  lines: CustomerDisplayLine[];
  totals: CustomerDisplayTotals;
  currency: string;
  storeName: string;
  logoUrl: string;
  accent: string;
  ticketId: string;
  paidAt: string | null;
  updatedAt: string;
};

export function emptyCustomerDisplayState(): CustomerDisplayState {
  return {
    phase: "idle",
    lines: [],
    totals: {
      subtotalMinor: 0,
      discountMinor: 0,
      serviceMinor: 0,
      vatMinor: 0,
      totalMinor: 0,
    },
    currency: "NGN",
    storeName: "",
    logoUrl: "",
    accent: "#ec4899",
    ticketId: "",
    paidAt: null,
    updatedAt: "",
  };
}

/**
 * Broadcast only what a shopper should see. Never include cashier identity,
 * loyalty/gift-card numbers, payment references or customer contact details.
 */
export function publishCustomerState(
  state: Omit<CustomerDisplayState, "updatedAt">,
) {
  const next: CustomerDisplayState = { ...state, updatedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(CUSTOMER_DISPLAY_KEY, JSON.stringify(next));
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent(CUSTOMER_DISPLAY_EVENT, { detail: next }));
}

function read(): CustomerDisplayState {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_DISPLAY_KEY);
    if (!raw) return emptyCustomerDisplayState();
    const parsed = JSON.parse(raw) as Partial<CustomerDisplayState>;
    if (parsed.phase !== "idle" && parsed.phase !== "sale" && parsed.phase !== "paid") {
      return emptyCustomerDisplayState();
    }
    return {
      ...emptyCustomerDisplayState(),
      ...parsed,
      lines: Array.isArray(parsed.lines) ? parsed.lines : [],
      totals: { ...emptyCustomerDisplayState().totals, ...(parsed.totals ?? {}) },
    };
  } catch {
    return emptyCustomerDisplayState();
  }
}

/** Reads the till's latest broadcast, including in a separate browser window. */
export function useCustomerDisplayState(): CustomerDisplayState {
  const [state, setState] = useState(read);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === CUSTOMER_DISPLAY_KEY) setState(read());
    };
    const onLocal = (event: Event) => {
      const detail = (event as CustomEvent<CustomerDisplayState>).detail;
      if (detail?.phase) setState(detail);
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CUSTOMER_DISPLAY_EVENT, onLocal);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CUSTOMER_DISPLAY_EVENT, onLocal);
    };
  }, []);

  return state;
}
