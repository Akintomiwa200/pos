import { Car, ShoppingCart, UtensilsCrossed } from "lucide-react";
import type { CartLine, CatalogItem } from "../../lib/types";
import { formatMoney } from "../../lib/types";
import type { StoreSettings } from "../../lib/store-settings";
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
import { DisplayModeMenu } from "./DisplayModeMenu";

export type CustomTillVariant = "restro" | "kiosk" | "drive-thru";

export type LiveTillShellProps = {
  variant: CustomTillVariant;
  cart: CartLine[];
  catalog: CatalogItem[];
  items: CatalogItem[];
  combos: ComboView[];
  staff: StaffUser;
  settings: StoreSettings;
  onAddItem: (item: CatalogItem) => void;
  onChangeQty: (lineId: string, delta: number) => void;
  onSetQty: (lineId: string, qty: number) => boolean;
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
  onAddItem,
  onChangeQty,
  onSetQty,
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
  const Icon = modeIcon(variant);
  const copy = VARIANT_COPY[variant];
  const brand =
    settings.companyLegalName.trim() || settings.storeName.trim() || "techbyte";
  const catalogLayout =
    variant === "drive-thru" ? "rail" : "split";
  const orderLayout = variant === "drive-thru" ? "rail" : "split";
  const activeTable = tables.find((table) => table.id === activeTableId);
  const orderLabel = activeTable
    ? `Table ${activeTable.name} · ${activeTable.guests} guest${
        activeTable.guests === 1 ? "" : "s"
      }`
    : "Walk-in";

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
      showModePicker={false}
    />
  );

  const orderPane = (
    <CurrentOrder
      staff={staff}
      tableLabel={orderLabel}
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
          <DisplayModeMenu />
          <ProfileMenu user={staff} onAction={onMenuAction} />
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
        <aside className="live-till-order">{orderPane}</aside>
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
    </div>
  );
}
