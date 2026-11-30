import { useState } from "react";
import {
  Car,
  ChevronDown,
  Layers,
  ShoppingCart,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { CartLine, CatalogItem } from "../../lib/types";
import { computeLineTotals, formatMoney } from "../../lib/types";
import type { StoreSettings, TillDisplayMode } from "../../lib/store-settings";
import type { StaffUser } from "../../lib/staff";
import type { RegisterAction } from "../../lib/register-config";
import type { ComboView } from "../../lib/combos";
import type { AppliedPromotion } from "../../lib/promotions";
import { TABLE_STATUS, type FloorTable } from "../../lib/tables";
import type { HeldTicket } from "../../lib/holds";
import { ItemsScreen } from "../../screens/items/ItemsScreen";
import { CurrentOrder } from "../order/CurrentOrder";
import { ProfileMenu, type MenuAction } from "../layout/ProfileMenu";
import { TablesScreen } from "../../screens/tables/TablesScreen";

export type CustomTillVariant = "restro" | "kiosk" | "drive-thru";

export type LiveTillShellProps = {
  variant: CustomTillVariant;
  cart: CartLine[];
  catalog: CatalogItem[];
  items: CatalogItem[];
  combos: ComboView[];
  staff: StaffUser;
  settings: StoreSettings;
  displayMode: TillDisplayMode;
  onChangeDisplayMode: (mode: TillDisplayMode) => void;
  onAddItem: (item: CatalogItem) => void;
  onChangeQty: (lineId: string, delta: number) => void;
  onSetQty: (lineId: string, qty: number) => boolean;
  onRemoveItem: (lineId: string) => void;
  onAddCombo: (combo: ComboView) => void;
  category: string;
  onCategory: (value: string) => void;
  branchId?: string | null;
  query: string;
  onQuery: (value: string) => void;
  onCommitQuery: (value: string) => void;
  notice?: string;
  discountMinor: number;
  promotion?: AppliedPromotion | null;
  onPrice?: (id: string, unitPriceMinor: number) => void;
  onRegisterAction?: (action: RegisterAction) => void;
  saleDetails: Record<string, string>;
  onSaleDetail: (key: string, value: string) => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  onMenuAction: (action: MenuAction) => void;
  tables?: FloorTable[];
  activeTableId?: string | null;
  onSelectTable?: (table: FloorTable) => void;
  onOpenTable?: (table: FloorTable, guests: number) => void;
  onWalkIn?: () => void;
  holds?: HeldTicket[];
  onRecallHold?: (hold: HeldTicket) => void;
  tillName?: string;
};

const MODE_OPTIONS: Array<{
  value: TillDisplayMode;
  name: string;
  description: string;
}> = [
  { value: "split", name: "Split — standard counter", description: "Products and order side by side" },
  { value: "full-cart", name: "Checkout board", description: "Wide scan-and-pay desk" },
  { value: "full-items", name: "Product wall", description: "Full catalogue with basket drawer" },
  { value: "compact", name: "Quick rail", description: "Dense cashier layout" },
  { value: "restro", name: "Restaurant till", description: "Live table map and item grid" },
  { value: "kiosk", name: "Self-order kiosk", description: "Touch catalogue with tray" },
  { value: "drive-thru", name: "Drive-thru", description: "Quick keys with parked orders" },
];

const VARIANT_COPY: Record<CustomTillVariant, { title: string; heading: string }> = {
  restro: { title: "Restaurant till", heading: "Table order" },
  kiosk: { title: "Self-order", heading: "Your basket" },
  "drive-thru": { title: "Drive-thru", heading: "Active order" },
};

function modeIcon(variant: CustomTillVariant) {
  if (variant === "restro") return UtensilsCrossed;
  if (variant === "drive-thru") return Car;
  return ShoppingCart;
}

export function LiveTillShell({
  variant,
  cart,
  catalog,
  items,
  combos,
  staff,
  settings,
  displayMode,
  onChangeDisplayMode,
  onAddItem,
  onChangeQty,
  onSetQty,
  onRemoveItem,
  onAddCombo,
  category,
  onCategory,
  branchId,
  query,
  onQuery,
  onCommitQuery,
  notice,
  discountMinor,
  promotion = null,
  onPrice,
  onRegisterAction,
  saleDetails,
  onSaleDetail,
  onContinue,
  continueLabel,
  continueDisabled,
  onMenuAction,
  tables = [],
  activeTableId = null,
  onSelectTable,
  onOpenTable,
  onWalkIn,
  holds = [],
  onRecallHold,
  tillName,
}: LiveTillShellProps) {
  const [modeOpen, setModeOpen] = useState(false);
  const [basketOpen, setBasketOpen] = useState(false);
  const Icon = modeIcon(variant);
  const copy = VARIANT_COPY[variant];
  const brand =
    settings.companyLegalName.trim() || settings.storeName.trim() || "techbyte";
  const totals = computeLineTotals(cart, settings, discountMinor);
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const catalogLayout = variant === "kiosk" ? "wall" : variant === "drive-thru" ? "rail" : "split";
  const orderLayout = variant === "kiosk" ? "drawer" : variant === "drive-thru" ? "checkout" : "split";

  const catalogPane = (
    <ItemsScreen
      mode="home"
      items={items}
      catalog={catalog}
      category={category}
      onCategory={onCategory}
      onAdd={onAddItem}
      combos={combos}
      onAddCombo={onAddCombo}
      branchId={branchId}
      query={query}
      onQuery={onQuery}
      onCommitQuery={onCommitQuery}
      notice={notice}
      layout={catalogLayout}
    />
  );

  const orderPane = (
    <CurrentOrder
      staff={staff}
      lines={cart}
      discountMinor={discountMinor}
      promotion={promotion}
      onQty={onChangeQty}
      onSetQty={onSetQty}
      onPrice={onPrice}
      onRegisterAction={onRegisterAction}
      saleDetails={saleDetails}
      onSaleDetail={onSaleDetail}
      onContinue={onContinue}
      continueLabel={continueLabel}
      continueDisabled={continueDisabled}
      layout={orderLayout}
      heading={copy.heading}
    />
  );

  return (
    <div className={`live-till live-till-${variant}`}>
      <header className="live-till-top">
        <div className="live-till-brand">
          <span className="live-till-mark" aria-hidden="true">
            <Icon size={20} strokeWidth={2} />
          </span>
          <span className="live-till-brand-copy">
            <strong>{brand}</strong>
            <span>
              {copy.title}
              {tillName ? ` · ${tillName}` : ""}
            </span>
          </span>
        </div>
        <div className="live-till-top-actions">
          <ProfileMenu user={staff} onAction={onMenuAction} />
          <div className="filter-wrap">
            <button
              type="button"
              className="live-till-mode-btn"
              aria-expanded={modeOpen}
              aria-haspopup="menu"
              onClick={() => setModeOpen((open) => !open)}
            >
              <Layers size={15} />
              Mode
              <ChevronDown size={13} />
            </button>
            {modeOpen ? (
              <div className="mode-menu" role="menu">
                <div className="mode-menu-header">Display mode</div>
                {MODE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={displayMode === option.value}
                    className={`mode-option ${displayMode === option.value ? "active" : ""}`}
                    onClick={() => {
                      onChangeDisplayMode(option.value);
                      setModeOpen(false);
                    }}
                  >
                    <span className="mode-name">{option.name}</span>
                    <span className="mode-desc">{option.description}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="live-till-body">
        {variant === "restro" && (
          <aside className="live-till-tables" aria-label="Live table map">
            <div className="live-till-pane-title">Tables</div>
            {tables.length ? (
              <TablesScreen
                tables={tables}
                activeTableId={activeTableId}
                onSelect={(table) => onSelectTable?.(table)}
                onOpen={(table, guests) => onOpenTable?.(table, guests)}
                onWalkIn={() => onWalkIn?.()}
              />
            ) : (
              <div className="live-till-empty-pane">
                No tables are configured for this till. Walk-in sales still work.
              </div>
            )}
          </aside>
        )}
        <section className="live-till-catalog">{catalogPane}</section>
        {variant !== "kiosk" && <aside className="live-till-order">{orderPane}</aside>}
      </div>

      {variant === "kiosk" && (
        <>
          <button
            type="button"
            className="live-till-tray"
            onClick={() => setBasketOpen(true)}
          >
            <ShoppingCart size={20} strokeWidth={2} />
            <span>
              {itemCount} item{itemCount === 1 ? "" : "s"}
            </span>
            <strong>{formatMoney(totals.totalMinor, settings.currency)}</strong>
          </button>
          {basketOpen && (
            <div
              className="live-till-scrim"
              onClick={() => setBasketOpen(false)}
              role="presentation"
            >
              <div
                className="live-till-drawer"
                onClick={(event) => event.stopPropagation()}
                role="dialog"
                aria-label="Basket"
              >
                <button
                  type="button"
                  className="live-till-drawer-close"
                  aria-label="Close basket"
                  onClick={() => setBasketOpen(false)}
                >
                  <X size={18} />
                </button>
                {orderPane}
              </div>
            </div>
          )}
        </>
      )}

      {variant === "drive-thru" && (
        <div className="live-till-queue" aria-label="Parked orders">
          <span className="live-till-queue-title">Parked orders</span>
          <div className="live-till-queue-items">
            {holds.length ? (
              holds.map((hold) => (
                <div className="live-till-queue-chip" key={hold.id}>
                  <span className="live-till-queue-name">{hold.name}</span>
                  <span className="live-till-queue-meta">
                    {hold.lines.reduce(
                      (sum, line) => sum + line.unitPriceMinor * line.quantity,
                      0,
                    ) > 0
                      ? formatMoney(
                          hold.lines.reduce(
                            (sum, line) => sum + line.unitPriceMinor * line.quantity,
                            0,
                          ),
                          settings.currency,
                        )
                      : "Empty"}
                  </span>
                  {onRecallHold ? (
                    <button type="button" onClick={() => onRecallHold(hold)}>
                      Recall
                    </button>
                  ) : null}
                </div>
              ))
            ) : (
              <span className="live-till-queue-empty">No parked orders</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
