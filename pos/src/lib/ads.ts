import { useEffect, useState } from "react";
import { apiUrl } from "./api-base";

export type ScreenAd = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  durationMs: number;
  target: "pos" | "price-check" | "both";
  active: boolean;
  validFrom: string | null;
  validTo: string | null;
  sortOrder: number;
  sample: boolean;
  imageUrl: string | null;
  source: "hq" | "fallback";
};

export type AdResolution = {
  screen: "pos" | "price-check";
  ads: ScreenAd[];
  resolvedAt: string;
  source: "hq" | "fallback";
};

export type LiveAdResolution = AdResolution & { offline: boolean };

const CACHE_KEY = "pos.ads.v1";

const FALLBACK: ScreenAd[] = [
  {
    id: "fallback-loyalty",
    eyebrow: "Loyalty example",
    title: "Ask about loyalty points",
    subtitle: "Sample message only — check at the till for current loyalty terms.",
    accent: "#ec4899",
    durationMs: 7000,
    target: "both",
    active: true,
    validFrom: null,
    validTo: null,
    sortOrder: 0,
    sample: true,
    imageUrl: null,
    source: "fallback",
  },
  {
    id: "fallback-help",
    eyebrow: "Help example",
    title: "Need help finding something?",
    subtitle: "Ask a team member for current prices and stock.",
    accent: "#0891b2",
    durationMs: 7000,
    target: "pos",
    active: true,
    validFrom: null,
    validTo: null,
    sortOrder: 0,
    sample: true,
    imageUrl: null,
    source: "fallback",
  },
];

function cached(): AdResolution | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdResolution;
    return Array.isArray(parsed.ads) && parsed.ads.length ? parsed : null;
  } catch {
    return null;
  }
}

export function adImageSrc(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  if (/^(https?:|data:|blob:)/i.test(imageUrl)) return imageUrl;
  return apiUrl(imageUrl);
}

/** Live HQ resolution with a cached fallback so a disconnected till still has an ad screen. */
export function usePosAds(): LiveAdResolution {
  const [resolution, setResolution] = useState<AdResolution>(() => ({
    screen: "pos",
    ads: FALLBACK,
    resolvedAt: "",
    source: "fallback",
  }));
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let stopped = false;
    const stored = cached();
    if (stored) setResolution(stored);

    const refresh = () => {
      void fetch(apiUrl("/api/ads/resolve?screen=pos"), { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error("resolve failed"))))
        .then((next: AdResolution) => {
          if (stopped || !Array.isArray(next.ads) || next.ads.length === 0) return;
          setResolution(next);
          setOffline(false);
          try {
            window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
          } catch {
            // Storage is optional; the screen still works from memory.
          }
        })
        .catch(() => {
          if (!stopped) setOffline(true);
        });
    };

    refresh();
    const timer = window.setInterval(refresh, 60_000);
    let source: EventSource | null = null;
    try {
      source = new EventSource(apiUrl("/api/ads/stream"));
      source.onmessage = () => refresh();
    } catch {
      source = null;
    }
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      source?.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return { ...resolution, offline };
}
