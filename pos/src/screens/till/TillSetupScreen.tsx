import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  Unlink,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useHardwareHex } from "../../lib/device-hex";
import {
  isCompleteTillCode,
  isSubscriptionExpired,
  normalizeTillCode,
  tillProductLabel,
} from "../../lib/till-code";
import {
  activateDeviceTill,
  applyManualLicenseResponse,
  createLicensingRequest,
  forgetDeviceTill,
  generateLicenseResponse,
  heartbeatDeviceTill,
  loadDeviceTill,
  saveDeviceTill,
  type TillRecord,
} from "../../lib/tills";
import { useStoreSettings } from "../../lib/use-store-settings";
import { apiUrl } from "../../lib/api-base";

export type TillBlockReason = "unconfigured" | "expired" | "closed" | "taken";

type Props = {
  reason: TillBlockReason;
  message?: string;
  till?: TillRecord;
  onActivated?: (till: TillRecord) => void;
};

type Step = "signin" | "license" | "manual1" | "manual2";
type LicenseMode = "automatic" | "manual";
type ManualTab = "activate" | "deactivate";

const REASON_MESSAGES: Record<TillBlockReason, { title: string; desc: string }> = {
  unconfigured: {
    title: "Till setup required",
    desc: "This device has no active till licence. Enter a valid till code from HQ to activate.",
  },
  expired: {
    title: "Licence expired",
    desc: "The subscription for this till has ended. Renew in HQ or re-enter the till code.",
  },
  closed: {
    title: "Till closed in HQ",
    desc: "This till is currently closed by an administrator. Cashiers cannot sign in until it is reopened.",
  },
  taken: {
    title: "Till in use elsewhere",
    desc: "This till code has been registered to another device. Activate a new till code to continue.",
  },
};

function extractLicenseKey(raw: string): string {
  const grouped = raw.match(/\b[0-9a-f]{4}(?:[-\s]?[0-9a-f]{4}){3}\b/i);
  if (grouped) return normalizeTillCode(grouped[0]);
  const compact = raw.replace(/[^0-9a-fA-F]/g, "").toUpperCase();
  return compact.length === 16 ? normalizeTillCode(compact) : "";
}

export function TillSetupScreen({ reason, message, till, onActivated }: Props) {
  const settings = useStoreSettings();
  const { hex } = useHardwareHex();
  const currentTill = till ?? loadDeviceTill();

  // Full-page wizard step state
  const [step, setStep] = useState<Step>(() => {
    return reason === "unconfigured" ? "signin" : "license";
  });
  const [licenseMode, setLicenseMode] = useState<LicenseMode>("manual");
  const [manualTab, setManualTab] = useState<ManualTab>("activate");

  // Form inputs
  const [code, setCode] = useState(() => currentTill.code || "");
  const [licensingRequest, setLicensingRequest] = useState("");
  const [licenseResponseInput, setLicenseResponseInput] = useState("");

  // States
  const [busy, setBusy] = useState(false);
  const [activatedTill, setActivatedTill] = useState<TillRecord | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showLearnMore, setShowLearnMore] = useState(false);
  const [showMoreOptionsMenu, setShowMoreOptionsMenu] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pinRefs = useRef<(HTMLInputElement | null)[]>([]);
  const licenseModeTouched = useRef(false);
  const brand = settings.storeName.trim() || "POS Terminal";
  const licenseDigits = normalizeTillCode(code).replace(/-/g, "");

  // Re-generate base64 licensing request when code or hex changes
  useEffect(() => {
    if (code && hex) {
      const req = createLicensingRequest(code, hex, { tillName: currentTill.name });
      setLicensingRequest(req);
    }
  }, [code, hex, currentTill.name]);

  // Automatic mode: pick up a licence key copied from the HQ web portal.
  // Nothing copied (or clipboard blocked) leaves Manual selected by default.
  useEffect(() => {
    if (step !== "license") return;
    let cancelled = false;

    async function readCopiedKey() {
      if (licenseModeTouched.current) return;
      try {
        const key = extractLicenseKey(await navigator.clipboard.readText());
        if (!key || cancelled || licenseModeTouched.current) return;
        setCode(key);
        setLicenseMode("automatic");
        focusPin(16);
      } catch {
        // Clipboard unavailable — stay on Manual.
      }
    }

    void readCopiedKey();
    window.addEventListener("focus", readCopiedKey);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", readCopiedKey);
    };
  }, [step]);

  // Real-time synchronization: listen to HQ stream and run heartbeat
  useEffect(() => {
    let cancelled = false;
    let sseSource: EventSource | null = null;
    let heartbeatTimer: number | null = null;

    function connectStream() {
      if (cancelled) return;
      try {
        const streamUrl = new URL(apiUrl("/api/console/pos/stream"), window.location.href);
        sseSource = new EventSource(streamUrl.toString());

        sseSource.onmessage = (event) => {
          if (cancelled) return;
          try {
            const data = JSON.parse(event.data);
            if (data?.tills && Array.isArray(data.tills)) {
              const liveTill = data.tills.find(
                (t: any) =>
                  (hex && t.hardwareHex && t.hardwareHex.toUpperCase() === hex.toUpperCase()) ||
                  (code && t.code && normalizeTillCode(t.code) === normalizeTillCode(code)) ||
                  (currentTill.id && t.id === currentTill.id),
              );

              if (liveTill) {
                // If till was closed and was reopened in HQ
                if (reason === "closed" && liveTill.active) {
                  toast.success(`HQ reopened till: ${liveTill.name}. Unlocking...`);
                  const next: TillRecord = {
                    ...currentTill,
                    name: liveTill.name.toUpperCase(),
                    active: true,
                    paired: true,
                  };
                  saveDeviceTill(next);
                  setActivatedTill(next);
                  setShowSuccessModal(true);
                }
                // If till was expired and subscription was renewed in HQ
                if (
                  reason === "expired" &&
                  liveTill.subscriptionExpiresAt &&
                  !isSubscriptionExpired(liveTill.subscriptionExpiresAt)
                ) {
                  toast.success(`HQ renewed licence for ${liveTill.name}!`);
                  const next: TillRecord = {
                    ...currentTill,
                    subscriptionExpiresAt: liveTill.subscriptionExpiresAt,
                    active: true,
                    paired: true,
                  };
                  saveDeviceTill(next);
                  setActivatedTill(next);
                  setShowSuccessModal(true);
                }
              }
            }
          } catch {
            // Ignore malformed frames
          }
        };
      } catch {
        // Stream unavailable; heartbeat still checks for HQ updates.
      }
    }

    async function checkHeartbeat() {
      if (cancelled || !hex) return;
      try {
        const res = await heartbeatDeviceTill(hex);
        if (!res.expired && !res.taken && reason === "closed") {
          const updated = loadDeviceTill();
          if (updated.active && updated.paired) {
            toast.success("Till confirmed active by HQ!");
            setActivatedTill(updated);
            setShowSuccessModal(true);
          }
        }
      } catch {
        // HQ unreachable; retry on the next interval.
      }
    }

    connectStream();
    void checkHeartbeat();
    heartbeatTimer = window.setInterval(() => {
      void checkHeartbeat();
    }, 4000);

    return () => {
      cancelled = true;
      if (sseSource) sseSource.close();
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
    };
  }, [hex, code, currentTill, reason]);

  function handleIntroContinue(event: FormEvent) {
    event.preventDefault();
    setStep("license");
  }

  function focusPin(index: number) {
    pinRefs.current[Math.min(Math.max(index, 0), 15)]?.focus();
  }

  function handlePinChange(index: number, rawValue: string) {
    licenseModeTouched.current = true;
    setLicenseMode("manual");
    const cleaned = rawValue.replace(/[^0-9a-fA-F]/g, "").toUpperCase();
    const digits = licenseDigits.split("");

    if (cleaned.length > 1) {
      for (let offset = 0; offset < cleaned.length && index + offset < 16; offset++) {
        digits[index + offset] = cleaned[offset];
      }
      setCode(normalizeTillCode(digits.join("")));
      focusPin(index + cleaned.length);
      return;
    }

    digits[index] = cleaned;
    setCode(normalizeTillCode(digits.join("")));
    if (cleaned && index < 15) focusPin(index + 1);
  }

  function handlePinKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !licenseDigits[index] && index > 0) {
      event.preventDefault();
      const digits = licenseDigits.split("");
      digits[index - 1] = "";
      setCode(normalizeTillCode(digits.join("")));
      focusPin(index - 1);
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusPin(index - 1);
    } else if (event.key === "ArrowRight" && index < 15) {
      event.preventDefault();
      focusPin(index + 1);
    }
  }

  function handlePinPaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const pasted = extractLicenseKey(event.clipboardData.getData("text"));
    if (!pasted) return;
    licenseModeTouched.current = true;
    setLicenseMode("manual");
    setCode(pasted);
    focusPin(16);
  }

  // Handle License Key submission (Screenshot 2)
  async function handleLicenseContinue() {
    const normalized = normalizeTillCode(code);
    if (!isCompleteTillCode(normalized)) {
      toast.error("Please enter the 16-character till licence key (XXXX-XXXX-XXXX-XXXX).");
      return;
    }

    if (licenseMode === "manual") {
      if (!hex) {
        toast.error("Hardware identifier is still reading. Please wait a moment.");
        return;
      }
      setStep("manual1");
      return;
    }

    // Automatic activation
    if (!hex) {
      toast.error("Hardware identifier is still reading. Please wait a moment.");
      return;
    }

    setBusy(true);
    try {
      const next = await activateDeviceTill(normalized, hex);
      toast.success(`Till activated: ${next.name || normalized}`);
      setActivatedTill(next);
      setShowSuccessModal(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Licence activation failed");
    } finally {
      setBusy(false);
    }
  }

  // Handle Manual Step 2 file upload (Screenshot 4)
  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setLicenseResponseInput(text.trim());
        toast.success(`Loaded licence file: ${file.name}`);
      }
    };
    reader.onerror = () => {
      toast.error("Failed to read the licence file.");
    };
    reader.readAsText(file);
  }

  // Handle Manual Step 2 activation submission (Screenshot 4)
  async function handleManualActivate() {
    if (!licenseResponseInput.trim()) {
      toast.error("Please paste the licence response or upload a licence file.");
      return;
    }
    if (!hex) {
      toast.error("Hardware identifier not ready.");
      return;
    }

    setBusy(true);
    try {
      const next = applyManualLicenseResponse(licenseResponseInput.trim(), hex);
      toast.success(`Licence successfully applied: ${next.name}`);
      setActivatedTill(next);
      setShowSuccessModal(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not apply licence response");
    } finally {
      setBusy(false);
    }
  }

  // Generate offline licence response for standalone offline testing (Screenshot 4 helper)
  function handleGenerateOfflineLicense() {
    if (!code || !hex) {
      toast.error("Enter a licence key first.");
      return;
    }
    try {
      const generated = generateLicenseResponse(code, hex, {
        name: currentTill.name || `TILL-${hex.slice(0, 6)}`,
        product: currentTill.product,
      });
      setLicenseResponseInput(generated);
      toast.success("Generated offline licence response! Click 'Activate Licence' to complete.");
    } catch {
      toast.error("Failed to generate offline licence.");
    }
  }

  // Copy text helper
  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard!`);
    } catch {
      toast.error(`Could not copy to clipboard.`);
    }
  }

  // Download text file helper
  function downloadFile(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${filename}`);
  }

  // Forget till helper
  function handleForgetTill() {
    if (!confirmForget) {
      setConfirmForget(true);
      return;
    }
    forgetDeviceTill();
    setCode("");
    setActivatedTill(null);
    setConfirmForget(false);
    setShowMoreOptionsMenu(false);
    setStep("signin");
    toast.success("Till code removed from this device.");
  }

  // Finish setup and continue to sign-in
  function handleFinishAndSignIn() {
    if (onActivated && activatedTill) {
      onActivated(activatedTill);
    } else {
      window.location.reload();
    }
  }

  const activeDisplayTill = activatedTill ?? currentTill;
  const expiryDate =
    activeDisplayTill.subscriptionExpiresAt && Date.parse(activeDisplayTill.subscriptionExpiresAt) > 0
      ? new Date(activeDisplayTill.subscriptionExpiresAt).toLocaleDateString("en-NG", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Active · 1 Year";

  return (
    <div className="till-page-fullscreen">
      {/* Background ambient warm orange tint */}
      <div className="till-ambient-glow till-ambient-glow-top" />
      <div className="till-ambient-glow till-ambient-glow-bottom" />

      {/* FULL PAGE HEADER BAR */}
      <header className="till-page-topbar">
        <div className="till-page-brand">
          <div className="till-page-logo">
            <span>POS</span>
          </div>
          <div className="till-page-brand-text">
            <span className="till-page-brand-name">{brand}</span>
            <span className="till-page-brand-sub">Terminal Activation</span>
          </div>
        </div>

        <div className="till-page-topbar-actions">
          {/* Close 'X' Button */}
          <button
            type="button"
            className="till-page-close-btn"
            onClick={() => {
              if (step !== "signin") setStep("signin");
              else setShowLearnMore(true);
            }}
            title="Close / Help"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* FULL PAGE MAIN CONTENT AREA */}
      <main className="till-page-main">
        {/* ============================================================== */}
        {/* SCREEN 1: "Sign In to get started" (Screenshot 1)              */}
        {/* ============================================================== */}
        {step === "signin" && (
          <div className="till-screen-container till-animate-fade">
            <div className="till-screen-hero">
              <div className="till-orange-badge-xl">
                <span>POS</span>
              </div>
              <h1 className="till-screen-title">Sign In to get started</h1>
              <p className="till-screen-sub">
                Connect to POS Cloud to activate this till and start selling.
              </p>
            </div>

            {message && (
              <div className="till-screen-banner till-banner-warn">
                <AlertTriangle size={16} />
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleIntroContinue} className="till-form-centered">
              <p className="till-intro-copy">
                Welcome to POS Terminal. Activate this till with a licence key from HQ to start taking
                payments — setup only takes a moment.
              </p>

              <div className="till-btn-row">
                <button type="submit" className="till-btn-orange-lg">
                  <span>Continue</span>
                </button>
              </div>

              <div className="till-link-row">
                <button
                  type="button"
                  className="till-link-btn"
                  onClick={() => setShowLearnMore(true)}
                >
                  Learn more
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================== */}
        {/* SCREEN 2: "Add License Key" (Screenshot 2)                     */}
        {/* ============================================================== */}
        {step === "license" && (
          <div className="till-screen-container till-container-pin till-animate-fade">
            <div className="till-screen-hero">
              <div className="till-orange-badge-xl">
                <span>POS</span>
              </div>
              <h1 className="till-screen-title">Add License Key</h1>
              <p className="till-screen-sub">Please enter the license key below</p>
            </div>

            {/* Reason Alert Banner */}
            {reason && REASON_MESSAGES[reason] && (
              <div className={`till-screen-banner till-banner-${reason}`}>
                <AlertTriangle size={16} />
                <div>
                  <strong>{REASON_MESSAGES[reason].title}</strong>
                  <p>{message || REASON_MESSAGES[reason].desc}</p>
                </div>
              </div>
            )}

            <div className="till-form-centered">
              {/* PIN-style licence key entry (pasting the full key is supported) */}
              <div className="till-pin-wrap">
                <span className="till-pin-label">Add License Key</span>
                <div className="till-pin-grid" onPaste={handlePinPaste}>
                  {[0, 1, 2, 3].map((part) => (
                    <div className="till-pin-segment" key={part}>
                      {part > 0 && <span className="till-pin-separator">-</span>}
                      <div className="till-pin-group">
                        {Array.from({ length: 4 }, (_, offset) => {
                          const index = part * 4 + offset;
                          return (
                            <input
                              key={index}
                              ref={(el) => {
                                pinRefs.current[index] = el;
                              }}
                              className={`till-pin-box ${licenseDigits[index] ? "filled" : ""}`}
                              value={licenseDigits[index] ?? ""}
                              onChange={(event) => handlePinChange(index, event.target.value)}
                              onKeyDown={(event) => handlePinKeyDown(index, event)}
                              onFocus={(event) => event.target.select()}
                              inputMode="text"
                              autoCapitalize="characters"
                              autoComplete="off"
                              spellCheck={false}
                              aria-label={`Licence key character ${index + 1}`}
                              autoFocus={index === 0}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Radio Group: Automatic vs. Manual (Screenshot 2) */}
              <div className="till-radio-stack">
                <label
                  className={`till-radio-option ${licenseMode === "automatic" ? "selected" : ""}`}
                  onClick={() => {
                    licenseModeTouched.current = true;
                    setLicenseMode("automatic");
                  }}
                >
                  <div className="till-radio-circle">
                    {licenseMode === "automatic" && <div className="till-radio-dot" />}
                  </div>
                  <div className="till-radio-info">
                    <span className="till-radio-headline">Automatic (recommended)</span>
                    <span className="till-radio-subline">
                      The licensing process requires active Internet connection and usually takes a few seconds.
                    </span>
                  </div>
                </label>

                <label
                  className={`till-radio-option ${licenseMode === "manual" ? "selected" : ""}`}
                  onClick={() => {
                    licenseModeTouched.current = true;
                    setLicenseMode("manual");
                  }}
                >
                  <div className="till-radio-circle">
                    {licenseMode === "manual" && <div className="till-radio-dot" />}
                  </div>
                  <div className="till-radio-info">
                    <span className="till-radio-headline">Manual</span>
                    <span className="till-radio-subline">
                      3-step wizard for licensing when there is no internet connection available.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SCREEN 3: "Manual - Step 1" (Screenshot 3)                     */}
        {/* ============================================================== */}
        {step === "manual1" && (
          <div className="till-screen-container till-animate-fade till-container-wide">
            <div className="till-screen-hero">
              <div className="till-orange-badge-xl">
                <span>POS</span>
              </div>
              <h1 className="till-screen-title">Manual - Step 1</h1>
              <p className="till-screen-sub">
                Paste the Licensing Request to a new text file and/or send it by email to a computer with Internet access.
              </p>
            </div>

            <div className="till-form-centered till-form-wide">
              <div className="till-box-header">
                <label className="till-form-label">Licensing request</label>
                <div className="till-pill-actions">
                  <button
                    type="button"
                    className="till-pill-btn"
                    onClick={() => copyToClipboard(licensingRequest, "Licensing request")}
                    title="Copy request text"
                  >
                    <Copy size={13} />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    className="till-pill-btn"
                    onClick={() => downloadFile(`till-request-${code.slice(0, 4)}.txt`, licensingRequest)}
                    title="Download request file"
                  >
                    <Download size={13} />
                    <span>Download .txt</span>
                  </button>
                </div>
              </div>

              <textarea
                className="till-code-textarea"
                readOnly
                rows={9}
                value={licensingRequest}
                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              />
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SCREEN 4: "ACTIVATE YOUR LICENSE" (Screenshot 4 Full Page)     */}
        {/* ============================================================== */}
        {step === "manual2" && (
          <div className="till-screen-container till-animate-fade till-portal-container">
            {/* Top Navigation Tabs */}
            <div className="till-portal-tab-bar">
              <button
                type="button"
                className={`till-portal-tab-btn ${manualTab === "activate" ? "active" : ""}`}
                onClick={() => setManualTab("activate")}
              >
                ACTIVATE YOUR LICENSE
              </button>
              <button
                type="button"
                className={`till-portal-tab-btn ${manualTab === "deactivate" ? "active" : ""}`}
                onClick={() => setManualTab("deactivate")}
              >
                DEACTIVATE YOUR LICENSE
              </button>
            </div>

            {manualTab === "activate" ? (
              <div className="till-portal-grid-view">
                {/* Left Column: Hero Text */}
                <div className="till-portal-col-left">
                  <h2 className="till-portal-main-heading">Start easily, go fast.</h2>
                  <p className="till-portal-main-copy">
                    Your digital workforce needs input: activate your POS till license and let the terminal do the heavy lifting.
                  </p>
                  <div className="till-portal-instruction-card">
                    <p>
                      <strong>Step 2 of 3:</strong> Paste the response generated from HQ Portal, or upload the licence file.
                    </p>
                    <button
                      type="button"
                      className="till-offline-btn"
                      onClick={handleGenerateOfflineLicense}
                    >
                      <Sparkles size={13} />
                      <span>Generate Offline Response for this device</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Textarea & Buttons */}
                <div className="till-portal-col-right">
                  <textarea
                    className="till-code-textarea till-textarea-tall"
                    placeholder="Paste the licence response string or file contents here..."
                    rows={8}
                    value={licenseResponseInput}
                    onChange={(e) => setLicenseResponseInput(e.target.value)}
                  />

                  <div className="till-upload-stack">
                    <input
                      type="file"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      accept=".txt,.lic,.json"
                      onChange={handleFileUpload}
                    />
                    <button
                      type="button"
                      className="till-btn-upload-file"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={15} />
                      <span>UPLOAD FROM FILE</span>
                    </button>

                    <button
                      type="button"
                      className="till-btn-orange-lg till-btn-full"
                      disabled={busy || !licenseResponseInput.trim()}
                      onClick={handleManualActivate}
                    >
                      {busy ? <RefreshCw size={16} className="spin" /> : null}
                      <span>GENERATE / ACTIVATE LICENSE FILE</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="till-deactivate-panel">
                <h2 className="till-portal-main-heading">Deactivate Current Till</h2>
                <p className="till-portal-main-copy">
                  Releasing the till licence from this terminal frees it up to be assigned to another hardware terminal.
                </p>
                <div className="till-btn-row" style={{ marginTop: "24px" }}>
                  <button
                    type="button"
                    className="till-btn-danger-wide"
                    onClick={handleForgetTill}
                  >
                    <Unlink size={16} />
                    <span>{confirmForget ? "Confirm Deactivation" : "Deactivate Till License"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* FULL PAGE FOOTER BAR (Pinned at Bottom) */}
      <footer className="till-page-bottombar">
        {step === "signin" ? (
          <>
            <div className="till-dropdown-container">
              <button
                type="button"
                className="till-bottom-link-btn"
                onClick={() => setStep("license")}
              >
                More Options
              </button>
            </div>
            <div className="till-bottom-meta">
              <span>Hardware ID: {hex ? `${hex.slice(0, 8)}…` : "Detecting..."}</span>
            </div>
          </>
        ) : step === "license" ? (
          <>
            <div className="till-dropdown-container">
              <button
                type="button"
                className="till-bottom-link-btn"
                onClick={() => setShowMoreOptionsMenu((prev) => !prev)}
              >
                More Options
              </button>

              {showMoreOptionsMenu && (
                <div className="till-dropdown-popover">
                  <button
                    type="button"
                    className="till-dropdown-choice till-choice-danger"
                    onClick={handleForgetTill}
                  >
                    <Unlink size={14} />
                    <span>{confirmForget ? "Confirm Unlink" : "Remove Till from Device"}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="till-bottom-right-actions">
              <button
                type="button"
                className="till-btn-orange-lg"
                disabled={busy || !code}
                onClick={handleLicenseContinue}
              >
                {busy ? <RefreshCw size={15} className="spin" /> : null}
                <span>Continue</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="till-bottom-left-actions">
              <button
                type="button"
                className="till-btn-outline-md"
                onClick={() => setStep(step === "manual2" ? "manual1" : "license")}
              >
                Back
              </button>
            </div>

            <div className="till-bottom-right-actions">
              {step === "manual1" ? (
                <button
                  type="button"
                  className="till-btn-orange-lg"
                  onClick={() => setStep("manual2")}
                >
                  Continue
                </button>
              ) : manualTab === "activate" ? (
                <button
                  type="button"
                  className="till-btn-orange-lg"
                  disabled={busy || !licenseResponseInput.trim()}
                  onClick={handleManualActivate}
                >
                  {busy ? <RefreshCw size={15} className="spin" /> : null}
                  <span>Activate License</span>
                </button>
              ) : null}
            </div>
          </>
        )}
      </footer>

      {/* ============================================================== */}
      {/* SCREEN 5: "Successfully activated!" (Screenshot 5 as a MODAL)  */}
      {/* ============================================================== */}
      {showSuccessModal && (
        <div className="till-dialog-backdrop" onClick={handleFinishAndSignIn}>
          <div className="till-success-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="till-modal-close-icon"
              onClick={handleFinishAndSignIn}
              title="Close and sign in"
            >
              <X size={18} />
            </button>

            <div className="till-success-icon-wrap">
              <div className="till-success-circle">
                <Check size={48} strokeWidth={3} />
              </div>
            </div>

            <h2 className="till-success-title">Successfully activated!</h2>

            <div className="till-activation-id-row">
              <span className="till-activation-id-lbl">ACTIVATION ID:</span>
              <span className="till-activation-id-txt">
                {activeDisplayTill.name || activeDisplayTill.code || "TILL-ACTIVATED"}
              </span>
            </div>

            {/* Metadata Summary Card */}
            <div className="till-meta-box">
              <div className="till-meta-cell">
                <span className="till-meta-kicker">Till Name</span>
                <strong className="till-meta-val">{activeDisplayTill.name || "Counter 1"}</strong>
              </div>
              <div className="till-meta-cell">
                <span className="till-meta-kicker">Licence Key</span>
                <strong className="till-meta-val">{activeDisplayTill.code || code}</strong>
              </div>
              <div className="till-meta-cell">
                <span className="till-meta-kicker">Product Edition</span>
                <strong className="till-meta-val">{tillProductLabel(activeDisplayTill.product)}</strong>
              </div>
              <div className="till-meta-cell">
                <span className="till-meta-kicker">Licence Period</span>
                <strong className="till-meta-val text-emerald-600 font-semibold">Valid until {expiryDate}</strong>
              </div>
            </div>

            {/* Action Buttons inspired by Screenshot 5 */}
            <div className="till-success-buttons">
              <button
                type="button"
                className="till-btn-success-green"
                onClick={() => {
                  downloadFile(
                    `till-license-${activeDisplayTill.name || "activated"}.lic`,
                    activeDisplayTill.sessionToken || activeDisplayTill.code,
                  );
                }}
              >
                <Download size={16} />
                <span>DOWNLOAD LICENSE FILE</span>
              </button>

              <button
                type="button"
                className="till-btn-success-green"
                onClick={() =>
                  copyToClipboard(
                    activeDisplayTill.sessionToken || activeDisplayTill.code,
                    "Activation Licence Token",
                  )
                }
              >
                <Copy size={16} />
                <span>COPY LICENSE TO CLIPBOARD</span>
              </button>

              <button
                type="button"
                className="till-btn-orange-full-lg"
                style={{ marginTop: "6px" }}
                onClick={handleFinishAndSignIn}
              >
                <span>CONTINUE TO SIGN IN</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Learn More Modal Dialog */}
      {showLearnMore && (
        <div className="till-dialog-backdrop" onClick={() => setShowLearnMore(false)}>
          <div className="till-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="till-dialog-head">
              <h3>POS Till Licensing Help</h3>
              <button type="button" onClick={() => setShowLearnMore(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="till-dialog-body">
              <p>
                Each physical POS terminal connects to your Cloud HQ. A 16-character till licence code binds this
                hardware device to a specific store and branch.
              </p>
              <ul>
                <li>
                  <strong>Automatic activation:</strong> Connects to your cloud HQ service URL and pairs instantly in
                  real time.
                </li>
                <li>
                  <strong>Manual activation:</strong> For offline or air-gapped cash registers. Copy the licensing request,
                  generate a licence file, and upload it back here.
                </li>
                <li>
                  <strong>Real-time status:</strong> When HQ opens or renews a till, this screen immediately detects it
                  and transitions without a refresh.
                </li>
              </ul>
            </div>
            <div className="till-dialog-foot">
              <button type="button" className="till-btn-orange-lg" onClick={() => setShowLearnMore(false)}>
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
