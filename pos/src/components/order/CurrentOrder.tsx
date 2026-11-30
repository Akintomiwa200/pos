import { useEffect, useRef, useState } from "react";
import type { CartLine } from "../../lib/types";
import type { AppliedPromotion } from "../../lib/promotions";
import { computeLineTotals, formatMoney } from "../../lib/types";
import { formatPricePer } from "../../lib/units";
import { useStoreSettings } from "../../lib/use-store-settings";
import type { StaffUser } from "../../lib/staff";
import type { RegisterAction } from "../../lib/register-config";
import { listLoyaltyMembers, type LoyaltyMember } from "../../lib/loyalty";
import { Bookmark, Minus, Percent, Plus, ShoppingBag, Trash2, Wallet } from "lucide-react";

type Props = {
  staff: StaffUser;
  tableLabel?: string;
  lines: CartLine[];
  discountMinor?: number;
  promotion?: AppliedPromotion | null;
  onQty: (id: string, delta: number) => void;
  onSetQty: (id: string, quantity: number) => boolean;
  onPrice?: (id: string, unitPriceMinor: number) => void;
  onRegisterAction?: (action: RegisterAction) => void;
  saleDetails: Record<string, string>;
  onSaleDetail: (key: string, value: string) => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  /** Visual expression tied to the till display mode. */
  layout?: "split" | "checkout" | "drawer" | "rail";
  heading?: string;
};

const ACTION_ICONS: Record<RegisterAction, typeof Percent> = {
  discount: Percent,
  hold: Bookmark,
  saved: Bookmark,
  payment: Wallet,
  new: Plus,
};

function memberName(member: LoyaltyMember) {
  return (
    [member.firstName, member.lastName].filter(Boolean).join(" ") ||
    member.name ||
    "Customer"
  );
}

export function CurrentOrder({
  staff,
  tableLabel,
  lines,
  discountMinor = 0,
  promotion = null,
  onQty,
  onSetQty,
  onPrice,
  onRegisterAction,
  saleDetails,
  onSaleDetail,
  onContinue,
  continueLabel = "Continue",
  continueDisabled = false,
  layout = "split",
  heading: headingProp,
}: Props) {
  const rates = useStoreSettings();
  const money = (value: number) => formatMoney(value, rates.currency);
  const [members, setMembers] = useState<LoyaltyMember[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<LoyaltyMember | null>(null);
  const [scrollActive, setScrollActive] = useState(false);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimer.current) clearTimeout(scrollTimer.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listLoyaltyMembers()
      .then((rows) => {
        if (!cancelled) setMembers(rows.filter((row) => row.active));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const subtotalMinor = lines.reduce(
    (sum, line) => sum + line.unitPriceMinor * line.quantity,
    0,
  );
  const effectiveDiscountMinor = Math.min(
    subtotalMinor,
    discountMinor + (promotion?.discountMinor ?? 0),
  );
  const totals = computeLineTotals(lines, rates, effectiveDiscountMinor);
  const actions = rates.registerQuickButtons.filter((button) => {
    if (!button.active || button.kind !== "action") return false;
    if (button.value === "discount") return rates.allowDiscounts;
    if (button.value === "hold") return rates.allowHolds;
    return true;
  });
  const saleFields = [...rates.registerSaleFields]
    .filter((field) => field.mode !== "hidden")
    .sort((a, b) => a.order - b.order);
  const customerField = saleFields.find((field) => field.key === "customer");
  const extraSaleFields = saleFields.filter((field) => field.key !== "customer");
  function findMembers(value: string) {
    const query = value.trim().toLowerCase();
    if (!query) return [];
    return members.filter((member) =>
      `${memberName(member)} ${member.name} ${member.phone} ${member.email ?? ""} ${member.cardNumber ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }

  const matches = findMembers(customerSearch);
  const selectedName = selectedCustomer ? memberName(selectedCustomer) : "";
  const orderLabel =
    selectedName && tableLabel && tableLabel !== "Walk-in"
      ? `${tableLabel} · ${selectedName}`
      : selectedName || tableLabel;

  function applyCustomer(member: LoyaltyMember) {
    setSelectedCustomer(member);
    setCustomerSearch("");
    const visible = new Set<string>(saleFields.map((field) => field.key));
    const values: Record<string, string> = {
      customer: memberName(member),
      phone: member.phone,
      email: member.email ?? "",
      loyalty: member.cardNumber || member.phone,
    };
    onSaleDetail("customer", values.customer);
    for (const [key, value] of Object.entries(values)) {
      if (key !== "customer" && visible.has(key)) onSaleDetail(key, value);
    }
  }

  function onCustomerSearch(value: string) {
    setCustomerSearch(value);
    setSelectedCustomer(null);
    // Typed names count as the customer field too, so a required customer
    // configured in HQ can be satisfied without picking a loyalty member.
    onSaleDetail("customer", value);
  }

  function flashScrollbar() {
    setScrollActive(true);
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    scrollTimer.current = setTimeout(
      () => setScrollActive(false),
      touch ? 2400 : 1400,
    );
  }

  function clearCustomer() {
    setSelectedCustomer(null);
    setCustomerSearch("");
    for (const key of ["customer", "phone", "email", "loyalty"]) {
      onSaleDetail(key, "");
    }
  }

  function commitQty(raw: string, line: CartLine, input: HTMLInputElement) {
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 1) {
      input.value = String(line.quantity);
      return;
    }
    const next = Math.floor(value);
    input.value = String(next);
    if (next !== line.quantity && !onSetQty(line.id, next)) {
      input.value = String(line.quantity);
    }
  }

  const layoutClass = layout === "split" ? "" : ` order-${layout}`;
  const heading =
    headingProp ??
    (layout === "checkout"
      ? "Checkout"
      : layout === "drawer"
        ? "Basket"
        : layout === "rail"
          ? "Quick sale"
          : "Current Order");

  return (
    <aside className={`order-wrap${layoutClass}`}>
      <div className={`order${layoutClass}`}>
        <div className="order-heading">
          <h2>{heading}</h2>
          {orderLabel ? (
            <div className="order-customer-line">
              <div
                className="customer-name-area"
                tabIndex={selectedCustomer ? 0 : undefined}
              >
                <p className="order-table">{orderLabel}</p>
                {selectedCustomer ? (
                  <span className="customer-hover-card">
                    <span className="customer-hover-title">
                      <strong>{memberName(selectedCustomer)}</strong>
                      <span>{selectedCustomer.points} pts</span>
                    </span>
                    <span>Email: {selectedCustomer.email || "—"}</span>
                    <span>Phone: {selectedCustomer.phone || "—"}</span>
                  </span>
                ) : null}
              </div>
              {selectedCustomer ? (
                <button
                  type="button"
                  className="customer-clear"
                  onClick={clearCustomer}
                  aria-label="Clear selected customer"
                >
                  Clear
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="staff">
          <img src={staff.avatar} alt="" />
          <span>{staff.name}</span>
        </div>

        <div
          className={`order-lines ${scrollActive ? "scroll-active" : ""}`}
          onScroll={flashScrollbar}
          onPointerEnter={flashScrollbar}
          onPointerDown={flashScrollbar}
        >
          {lines.length === 0 ? (
            <div className="order-empty">
              <div className="order-empty-icon" aria-hidden="true">
                <ShoppingBag size={22} strokeWidth={1.8} />
              </div>
              <h3>Ticket is empty</h3>
              <p>Tap a product, or search by name, SKU, or barcode to start this sale.</p>
            </div>
          ) : (
            lines.map((line) => {
              const unitCode = line.isCombo ? "set" : line.unit ?? "each";
              const unitLabel = line.isCombo ? "set" : line.unitLabel;
              return (
              <div className="line" key={line.id}>
                {line.image ? (
                  <img src={line.image} alt="" />
                ) : (
                  <div className="card-img-fallback line-thumb-fallback">
                    {line.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="line-body">
                  <div className="line-top">
                    <div className="line-name">{line.name}</div>
                    <button
                      type="button"
                      className="line-del"
                      onClick={() => onQty(line.id, -line.quantity)}
                      aria-label={`Remove ${line.name}`}
                    >
                      <Trash2 size={16} strokeWidth={1.8} />
                    </button>
                  </div>
                  <div className="line-unit">
                    {rates.allowPriceOverride && onPrice ? (
                      <input
                        className="line-price-edit"
                        type="number"
                        min={0}
                        step={0.01}
                        defaultValue={(line.unitPriceMinor / 100).toFixed(2)}
                        key={`${line.id}-${line.unitPriceMinor}`}
                        aria-label={`Unit price for ${line.name}`}
                        onBlur={(event) => {
                          const naira = Number(event.target.value);
                          if (!Number.isFinite(naira)) return;
                          onPrice(line.id, Math.max(0, Math.round(naira * 100)));
                        }}
                      />
                    ) : (
                      <>
                        {money(line.unitPriceMinor)}{" "}
                        {formatPricePer(unitCode, unitLabel)}
                      </>
                    )}
                  </div>
                  <div className="line-bottom">
                    <div className="line-stepper">
                      <button
                        type="button"
                        onClick={() => onQty(line.id, -1)}
                        aria-label={`Decrease ${line.name}`}
                      >
                        <Minus size={12} strokeWidth={2.4} />
                      </button>
                      <input
                        className="line-qty"
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        defaultValue={line.quantity}
                        key={`${line.id}-${line.quantity}`}
                        aria-label={`Quantity for ${line.name}`}
                        onBlur={(event) =>
                          commitQty(event.currentTarget.value, line, event.currentTarget)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                        onFocus={(event) => event.currentTarget.select()}
                      />
                      <button
                        type="button"
                        onClick={() => onQty(line.id, 1)}
                        aria-label={`Increase ${line.name}`}
                      >
                        <Plus size={12} strokeWidth={2.4} />
                      </button>
                    </div>
                    <div className="line-price">
                      {money(line.unitPriceMinor * line.quantity)}
                    </div>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {lines.length > 0 && actions.length > 0 && onRegisterAction ? (
          <div className="order-actions">
            {actions.map((button) => {
              const Icon = ACTION_ICONS[button.value as RegisterAction] ?? Percent;
              return (
                <button
                  key={button.id}
                  type="button"
                  className={`order-action ${
                    button.value === "discount" && discountMinor > 0 ? "on" : ""
                  }`}
                  style={{ borderColor: button.color }}
                  onClick={() => onRegisterAction(button.value as RegisterAction)}
                >
                  <Icon size={16} strokeWidth={2} />
                  {button.value === "discount" && discountMinor > 0
                    ? `Discount ${money(discountMinor)}`
                    : button.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="customer-lookup">
          <div className="customer-search">
            <label className="sale-field">
              <span>
                {customerField?.label ?? "Customer"}
                {customerField?.mode === "required" ? <em> *</em> : null}
              </span>
              <input
                value={customerSearch}
                onChange={(event) => onCustomerSearch(event.target.value)}
                placeholder="Name, phone or loyalty ID"
                aria-label={customerField?.label ?? "Search customers"}
              />
            </label>
            {!selectedCustomer && customerSearch.trim() ? (
              <div className="customer-results">
                {matches.length ? (
                  matches.slice(0, 6).map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => applyCustomer(member)}
                    >
                      <span className="customer-result-row">
                        <strong>{memberName(member)}</strong>
                        <span>{member.phone || member.email || "No contact"}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <span className="customer-results-empty">
                    No matching customer
                  </span>
                )}
              </div>
            ) : null}
          </div>
          {extraSaleFields.length > 0 ? (
            <div className="sale-fields">
              {extraSaleFields.map((field) => (
                <label className="sale-field" key={field.key}>
                  <span>
                    {field.label}
                    {field.mode === "required" ? <em> *</em> : null}
                  </span>
                  {field.key === "notes" ? (
                    <textarea
                      rows={2}
                      value={saleDetails[field.key] ?? ""}
                      onChange={(event) =>
                        onSaleDetail(field.key, event.target.value)
                      }
                      placeholder={`Enter ${field.label.toLowerCase()}`}
                    />
                  ) : (
                    <input
                      value={saleDetails[field.key] ?? ""}
                      onChange={(event) =>
                        onSaleDetail(field.key, event.target.value)
                      }
                      inputMode={field.key === "phone" ? "tel" : "text"}
                      autoComplete="off"
                      placeholder={`Enter ${field.label.toLowerCase()}`}
                    />
                  )}
                </label>
              ))}
            </div>
          ) : null}
        </div>

        <div className="summary">
          <div className="row">
            <span>Subtotal</span>
            <span>{money(totals.subtotalMinor)}</span>
          </div>
          <div className={`row ${totals.discountMinor > 0 ? "discount" : ""}`}>
            <span>
              {promotion ? (discountMinor > 0 ? `Discount · ${promotion.name}` : promotion.name) : "Discount"}
            </span>
            <span>
              {totals.discountMinor > 0
                ? `-${money(totals.discountMinor)}`
                : money(0)}
            </span>
          </div>
          {rates.applyServiceCharge ? (
            <div className="row">
              <span>Service Charge ({rates.servicePercent}%)</span>
              <span>{money(totals.serviceMinor)}</span>
            </div>
          ) : null}
          {rates.includeVatBreakdown || !rates.pricesIncludeVat
            ? totals.vatSlices.map((slice) => (
                <div className="row" key={slice.ratePercent}>
                  <span>VAT ({slice.ratePercent}%)</span>
                  <span>{money(slice.taxMinor)}</span>
                </div>
              ))
            : null}
        </div>

        <div className="total-box">
          <span>Total</span>
          <span>{money(totals.totalMinor)}</span>
        </div>

        <button
          className="continue"
          onClick={onContinue}
          disabled={continueDisabled}
        >
          {continueLabel}
        </button>
      </div>
    </aside>
  );
}
