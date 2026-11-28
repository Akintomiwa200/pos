import { useEffect, useState } from "react";
import { MonitorPlay } from "lucide-react";
import { adImageSrc, usePosAds, type ScreenAd } from "../lib/ads";

function Slide({ ad }: { ad: ScreenAd }) {
  const image = adImageSrc(ad.imageUrl);
  return (
    <div
      className="ad-slide"
      style={{ background: `linear-gradient(135deg, ${ad.accent}, #111827)` }}
    >
      {image ? (
        <img
          src={image}
          alt=""
          className="ad-slide-image"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      <div className="ad-slide-content">
        <p className="ad-slide-eyebrow">{ad.eyebrow || "From your HQ"}</p>
        <h2>{ad.title}</h2>
        {ad.subtitle ? <p className="ad-slide-subtitle">{ad.subtitle}</p> : null}
        {ad.sample ? <span className="ad-slide-badge">Sample</span> : null}
      </div>
    </div>
  );
}

export function AdsScreen({ onExit }: { onExit: () => void }) {
  const resolution = usePosAds();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, resolution.ads.length - 1)));
  }, [resolution.ads.length]);

  useEffect(() => {
    if (resolution.ads.length <= 1) return;
    const duration = Math.max(2000, resolution.ads[index]?.durationMs ?? 7000);
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % resolution.ads.length),
      duration,
    );
    return () => window.clearInterval(timer);
  }, [index, resolution.ads]);

  const ad = resolution.ads[index] ?? resolution.ads[0];
  return (
    <div className="ads-screen">
      <div className="ads-screen-top">
        <div>
          <p className="ad-kicker">Display screen</p>
          <h1>Ad screen</h1>
          <p>
            {resolution.source === "hq"
              ? `Live HQ rotation · ${resolution.ads.length} ad${resolution.ads.length === 1 ? "" : "s"}`
              : "HQ is unreachable — showing built-in samples."}
          </p>
        </div>
        <button className="ads-exit" onClick={onExit}>
          Back to till
        </button>
      </div>

      {ad ? <Slide ad={ad} /> : null}

      {resolution.ads.length > 1 ? (
        <div className="ad-dots" role="tablist" aria-label="Ads">
          {resolution.ads.map((item, position) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={position === index}
              aria-label={`Ad ${position + 1}: ${item.title}`}
              className={position === index ? "ad-dot active" : "ad-dot"}
              onClick={() => setIndex(position)}
            />
          ))}
        </div>
      ) : null}

      <div className="ads-empty-state">
        <MonitorPlay size={18} />
        <span>
          Configure artwork, timing and screens in HQ → Settings → Ad Screen. Changes reach this till live.
        </span>
      </div>
    </div>
  );
}
