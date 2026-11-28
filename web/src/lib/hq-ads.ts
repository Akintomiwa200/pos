import { api, NetworkError, readSession } from "./hq-api";

export type AdTarget = "pos" | "price-check" | "both";
export type DisplayScreen = "pos" | "price-check";

export type HqAd = {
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

export type AdDraft = {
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
};

export type AdResolution = {
  screen: DisplayScreen;
  ads: HqAd[];
  resolvedAt: string;
  source: "hq" | "fallback";
};

export async function listAds(): Promise<HqAd[]> {
  return api<HqAd[]>("/api/ads");
}

export async function saveAd(body: AdDraft): Promise<HqAd> {
  return api<HqAd>("/api/ads", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function updateAd(id: string, body: AdDraft): Promise<HqAd> {
  return api<HqAd>(`/api/ads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function deleteAd(id: string): Promise<void> {
  await api(`/api/ads/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function uploadAdImage(id: string, file: File): Promise<HqAd> {
  const form = new FormData();
  form.append("file", file);
  const token = readSession()?.token ?? "";
  let response: Response;
  try {
    response = await fetch(`/api/ads/${encodeURIComponent(id)}/image`, {
      method: "POST",
      body: form,
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new NetworkError(`POST /api/ads/${encodeURIComponent(id)}/image`);
  }
  const data = (await response.json().catch(() => ({}))) as HqAd & {
    message?: string | string[];
  };
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(message || "Ad image upload failed");
  }
  return data;
}

export async function resolveAds(screen: DisplayScreen): Promise<AdResolution> {
  return api<AdResolution>(`/api/ads/resolve?screen=${screen}`);
}

/** HQ preview follows the same live stream the screens use. */
export function subscribeAds(
  onAds: (ads: HqAd[]) => void,
  onError?: (error: Event) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const source = new EventSource("/api/ads/stream");
  source.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as { type?: string; ads?: HqAd[] };
      if (parsed.type === "ads" && Array.isArray(parsed.ads)) onAds(parsed.ads);
    } catch {
      // Ignore malformed frames; the next snapshot will correct the preview.
    }
  };
  if (onError) source.onerror = onError;
  return () => source.close();
}
