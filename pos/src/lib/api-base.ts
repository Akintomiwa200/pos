export const SERVICE_URL_KEY = "pos.service_url.v1";
export const SERVICE_URL_EVENT = "pos-service-url-change";

export function getServiceUrl(): string {
  try {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(SERVICE_URL_KEY);
      if (stored && stored.trim()) return stored.trim().replace(/\/$/, "");
    }
  } catch {}
  return (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
}

export function setServiceUrl(url: string) {
  try {
    if (typeof window !== "undefined") {
      if (!url || !url.trim()) {
        localStorage.removeItem(SERVICE_URL_KEY);
      } else {
        localStorage.setItem(SERVICE_URL_KEY, url.trim().replace(/\/$/, ""));
      }
    }
  } catch {}
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SERVICE_URL_EVENT));
  }
}

export function apiUrl(path: string) {
  const base = getServiceUrl();
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

