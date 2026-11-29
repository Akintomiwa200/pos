import { useEffect, useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { AdsScreen } from "../../components/AdsScreen";
import { adImageSrc } from "../../lib/ads";
import {
  useCustomerDisplayState,
  type CustomerDisplayState,
} from "../../lib/customer-display";
import { formatMoney } from "../../lib/types";
import { useStoreSettings } from "../../lib/use-store-settings";

const PAID_HOLD_MS = 15_000;

function SaleView({ state, currency }: { state: CustomerDisplayState; currency: string }) {
  const money = (value: number) => formatMoney(value, currency);
  return (
    <div className="customer-sale">
      <div className="customer-sale-head">
        <div>
          <p className="customer-section-label">Current transaction</p>
          <h2>Your order</h2>
        </div>
        {state.ticketId ? <span className="customer-ticket">#{state.ticketId}</span> : null}
      </div>

      <div className="customer-lines">
        {state.lines.map((line) => (
          <div className="customer-line" key={line.id}>
            <span className="customer-line-name">
              {line.name}
              {line.unitLabel ? <small>{line.unitLabel}</small> : null}
            </span>
            <span className="customer-line-qty">× {line.quantity}</span>
            <strong>{money(line.lineTotalMinor)}</strong>
          </div>
        ))}
      </div>

      <div className="customer-totals">
        <div>
          <span>Subtotal</span>
          <span>{money(state.totals.subtotalMinor)}</span>
        </div>
        {state.totals.discountMinor > 0 ? (
          <div className="customer-discount">
            <span>Discount</span>
            <span>− {money(state.totals.discountMinor)}</span>
          </div>
        ) : null}
        {state.totals.serviceMinor > 0 ? (
          <div>
            <span>Service</span>
            <span>{money(state.totals.serviceMinor)}</span>
          </div>
        ) : null}
        {state.totals.vatMinor > 0 ? (
          <div>
            <span>VAT</span>
            <span>{money(state.totals.vatMinor)}</span>
          </div>
        ) : null}
        <div className="customer-grand-total">
          <span>Total</span>
          <strong>{money(state.totals.totalMinor)}</strong>
        </div>
      </div>
    </div>
  );
}

function PaidView({ state, currency }: { state: CustomerDisplayState; currency: string }) {
  return (
    <div className="customer-paid">
      <div className="customer-paid-mark">
        <Check size={54} strokeWidth={2.5} />
      </div>
      <p className="customer-section-label">Payment received</p>
      <h2>{formatMoney(state.totals.totalMinor, currency)}</h2>
      <p className="customer-paid-thanks">
        Thank you for shopping with {state.storeName || "us"}.
      </p>
      {state.ticketId ? <span className="customer-ticket">Ticket #{state.ticketId}</span> : null}
    </div>
  );
}

/** Fullscreen customer-facing display: live sale details, then idle ads. */
export default function CustomerDisplay() {
  const state = useCustomerDisplayState();
  const settings = useStoreSettings();
  const [showPaid, setShowPaid] = useState(true);
  const currency = state.currency || settings.currency || "NGN";
  const accent = state.accent || settings.receiptBrandColor || "#ec4899";
  const storeName = state.storeName || settings.storeName || "Welcome";
  const logo = adImageSrc(state.logoUrl || (settings.receiptShowLogo ? settings.companyLogoUrl : ""));

  useEffect(() => {
    if (state.phase !== "paid") {
      setShowPaid(true);
      return;
    }
    setShowPaid(true);
    const timer = window.setTimeout(() => setShowPaid(false), PAID_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.paidAt, state.ticketId]);

  const showingPaid = state.phase === "paid" && showPaid;
  const body =
    state.phase === "sale" ? (
      <SaleView state={state} currency={currency} />
    ) : showingPaid ? (
      <PaidView state={state} currency={currency} />
    ) : (
      <AdsScreen />
    );

  return (
    <div
      className="customer-display"
      style={{ "--customer-accent": accent } as CSSProperties}
    >
      <header className="customer-display-header">
        {logo ? (
          // HQ logo URLs are server-generated or Cloudinary paths.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="customer-display-logo" />
        ) : (
          <span className="customer-display-mark">POS</span>
        )}
        <div className="customer-display-brand">
          <p>Customer display</p>
          <h1>{storeName}</h1>
        </div>
      </header>

      <main className="customer-display-body">{body}</main>

      <footer className="customer-display-footer">
        {state.phase === "sale"
          ? "Please confirm the total at the till before paying."
          : showingPaid
            ? "Your receipt is available at the till."
            : "Ask a team member if you need help."}
      </footer>
    </div>
  );
}
