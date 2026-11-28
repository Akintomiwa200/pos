export const AD_TARGETS = ["pos", "price-check", "both"] as const;
export type AdTarget = (typeof AD_TARGETS)[number];
export type DisplayScreen = "pos" | "price-check";

export type AdRecord = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  durationMs: number;
  target: AdTarget;
  active: boolean;
  validFrom: string | null;
  validTo: string | null;
  sortOrder: number;
  sample: boolean;
  originalName: string | null;
  storedName: string | null;
  mimeType: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Safe shape sent to screens and the HQ manager. Never includes a filesystem path. */
export type PublicAd = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  durationMs: number;
  target: AdTarget;
  active: boolean;
  validFrom: string | null;
  validTo: string | null;
  sortOrder: number;
  sample: boolean;
  imageUrl: string | null;
  source: "hq" | "fallback";
};

export type AdResolution = {
  screen: DisplayScreen;
  ads: PublicAd[];
  resolvedAt: string;
  source: "hq" | "fallback";
};

export type AdsEvent = {
  type: "ads";
  ads: PublicAd[];
  at: string;
};

export function isAdTarget(value: unknown): value is AdTarget {
  return typeof value === "string" && (AD_TARGETS as readonly string[]).includes(value);
}

export function isDisplayScreen(value: unknown): value is DisplayScreen {
  return value === "pos" || value === "price-check";
}
