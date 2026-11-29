import { useEffect, useState, type CSSProperties } from "react";
import { ScanBarcode } from "lucide-react";
import { adImageSrc, usePriceCheckAds } from "./lib/ads";

export default function AdsScreen() {
  const resolution = usePriceCheckAds();
  const ads = resolution.ads;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, ads.length - 1)));
  }, [ads.length]);

  useEffect(() => {
    if (ads.length <= 1) return;
    const duration = Math.max(2000, ads[index]?.durationMs ?? 7000);
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % ads.length);
    }, duration);
    return () => window.clearInterval(timer);
  }, [ads, index]);

  const ad = ads[index];
  if (!ad) return null;
  const image = adImageSrc(ad.imageUrl);

  return (
    <div className="pc-ads" style={{ "--ad-accent": ad.accent } as CSSProperties}>
      {image ? (
        <img
          src={image}
          alt=""
          className="pc-ads-image"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      {/* key={ad.id} forces a remount so the fade-in animation replays each slide */}
      <div className="pc-ads-slide" key={ad.id}>
        <p className="pc-ads-eyebrow">{ad.eyebrow || "From HQ"}</p>
        <h2>{ad.title}</h2>
        <p className="pc-ads-sub">{ad.subtitle}</p>
        {ad.sample ? (
          <span
            className="pc-ads-eyebrow"
            style={{
              display: "inline-block",
              margin: "18px 0 0",
              padding: "5px 14px",
              border: "1px solid rgba(255, 255, 255, 0.45)",
              borderRadius: 999,
              fontSize: 12,
              letterSpacing: "0.1em",
            }}
          >
            Sample promotion · illustrative only
          </span>
        ) : null}
      </div>

      {ads.length > 1 && (
        <div className="pc-ads-dots" role="tablist" aria-label="Ad slide">
          {ads.map((entry, i) => (
            <span key={entry.id} className={i === index ? "on" : ""} />
          ))}
        </div>
      )}

      {resolution.offline || resolution.source === "fallback" ? (
        <div className="pc-ads-source">
          {resolution.offline && resolution.source === "hq"
            ? "HQ unavailable · cached rotation"
            : "HQ unavailable · sample rotation"}
        </div>
      ) : null}

      <div className="pc-ads-hint">
        <ScanBarcode size={18} />
        Scan any item to check its price
      </div>
    </div>
  );
}
