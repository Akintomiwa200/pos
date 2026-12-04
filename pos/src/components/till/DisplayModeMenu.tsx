import { useEffect, useRef, useState } from "react";
import { ChevronDown, Layers } from "lucide-react";
import {
  DISPLAY_MODE_OPTIONS,
  publishDisplayMode,
} from "../../lib/display-modes";
import {
  normalizeDisplayMode,
  patchStoreSettings,
} from "../../lib/store-settings";
import { useStoreSettings } from "../../lib/use-store-settings";

type Props = {
  className?: string;
  label?: string;
};

/** One display-mode picker shared by every till and the register header. */
export function DisplayModeMenu({ className = "", label = "Mode" }: Props) {
  const settings = useStoreSettings();
  const displayMode = normalizeDisplayMode(settings.displayMode);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`display-mode-menu ${className}`.trim()} ref={root}>
      <button
        type="button"
        className="mode-trigger"
        title="Display mode"
        aria-label="Display mode"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <Layers size={15} />
        <span>{label}</span>
        <ChevronDown size={13} />
      </button>
      {open ? (
        <div className="mode-menu" role="menu" aria-label="Display mode">
          <div className="mode-menu-header">Display mode</div>
          {DISPLAY_MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={displayMode === option.value}
              className={`mode-option ${displayMode === option.value ? "active" : ""}`}
              onClick={() => {
                patchStoreSettings({ displayMode: option.value });
                publishDisplayMode(option.value);
                setOpen(false);
              }}
            >
              <span className="mode-name">{option.name}</span>
              <span className="mode-desc">{option.description}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
