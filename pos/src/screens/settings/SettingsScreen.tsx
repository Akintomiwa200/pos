import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Boxes,
  ChevronRight,
  CreditCard,
  Database,
  FileText,
  Heart,
  HelpCircle,
  Keyboard,
  LayoutGrid,
  Network,
  Percent,
  Plug,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  Shield,
  Store,
  Tag,
} from "lucide-react";
import type { CatalogItem } from "../../lib/types";
import type { StaffUser } from "../../lib/staff";
import { TillKeysSettings } from "./TillKeysSettings";
import { LoyaltyHub } from "./LoyaltyPages";
import { SecuritySettings } from "./SecuritySettings";
import {
  CategoriesSettings,
  DataSyncSettings,
  GeneralSettings,
  HelpSettings,
  IntegrationsSettings,
  InvoiceSettings,
  NotificationsSettings,
  OrganizationSettings,
} from "./MoreSettingsPages";
import {
  BarcodeSettings,
  HoldsSettings,
  PaymentsSettings,
  PrintingSettings,
  ReceiptSettings,
  RefundsSettings,
  SalesSettings,
  StockSettings,
  TaxSettings,
} from "./SettingsPages";

type Page =
  | "hub"
  | "keys"
  | "barcode"
  | "sales"
  | "holds"
  | "refunds"
  | "tax"
  | "stock"
  | "loyalty"
  | "printing"
  | "receipt"
  | "payments"
  | "security"
  | "help"
  | "general"
  | "invoice"
  | "notifications"
  | "categories"
  | "data"
  | "integrations"
  | "organization";

type SettingItem = {
  id: Exclude<Page, "hub">;
  label: string;
  hint: string;
  icon: typeof Boxes;
};

type SettingGroup = {
  label: string;
  items: SettingItem[];
};

type Props = {
  items: CatalogItem[];
  staff: StaffUser;
  onLockTerminal: () => void;
  onBack: () => void;
};

const SETTINGS_GROUPS: SettingGroup[] = [
  {
    label: "Register",
    items: [
      { id: "keys", label: "Till keys", hint: "Favourite products and quick actions", icon: Keyboard },
      { id: "barcode", label: "Barcode", hint: "Scanner rules and code handling", icon: ScanBarcode },
      { id: "sales", label: "Sales", hint: "Layout, discounts, prices and checkout", icon: Tag },
      { id: "holds", label: "Holds", hint: "Parked orders and expiry", icon: Bookmark },
      { id: "refunds", label: "Refunds", hint: "Returns and restocking", icon: RotateCcw },
    ],
  },
  {
    label: "Operations",
    items: [
      { id: "tax", label: "Tax", hint: "VAT, service charge and receipts", icon: Percent },
      { id: "stock", label: "Stock", hint: "Levels, alerts and offline rules", icon: Boxes },
      { id: "loyalty", label: "Loyalty", hint: "Programme, members and cards", icon: Heart },
      { id: "printing", label: "Printing", hint: "Printers and test pages", icon: Printer },
      { id: "receipt", label: "Receipt", hint: "Layout, branding and paper", icon: FileText },
      { id: "payments", label: "Payments", hint: "Tenders and payment prompts", icon: CreditCard },
    ],
  },
  {
    label: "Access & support",
    items: [
      { id: "security", label: "Security", hint: "PINs, roles and terminal lock", icon: Shield },
      { id: "help", label: "Help & Training", hint: "Guides and till walkthroughs", icon: HelpCircle },
    ],
  },
  {
    label: "Store",
    items: [
      { id: "general", label: "General", hint: "Store and company details", icon: Store },
      { id: "invoice", label: "Invoices", hint: "Ticket numbering and invoice output", icon: FileText },
      { id: "notifications", label: "Notifications", hint: "Alerts shown on this till", icon: Bell },
      {
        id: "categories",
        label: "Categories & display",
        hint: "Item grid and category chips",
        icon: LayoutGrid,
      },
    ],
  },
  {
    label: "System",
    items: [
      { id: "data", label: "Data & Sync", hint: "HQ connection and local data", icon: Database },
      { id: "integrations", label: "Integrations", hint: "External services and devices", icon: Plug },
      {
        id: "organization",
        label: "Organization",
        hint: "Company, branch and outlet details",
        icon: Network,
      },
    ],
  },
];

const ALL_ITEMS = SETTINGS_GROUPS.flatMap((group) => group.items);
const PAGE_LOOKUP = Object.fromEntries(
  ALL_ITEMS.map((item) => [item.id, item]),
) as Record<Exclude<Page, "hub">, SettingItem>;

export function SettingsScreen({
  items,
  staff,
  onLockTerminal,
  onBack,
}: Props) {
  const [page, setPage] = useState<Page>("hub");
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();

  const visibleGroups = SETTINGS_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      `${item.label} ${item.hint}`.toLowerCase().includes(term),
    ),
  })).filter((group) => group.items.length > 0);

  const active = page === "hub" ? null : PAGE_LOOKUP[page];

  return (
    <section className="settings-app settings-app-single" aria-label="Till settings">
      <div className="settings-panel">
        <header className="settings-topbar">
          <div className="settings-crumb">
            <span>Till</span>
            <ChevronRight size={13} />
            <strong>Settings</strong>
            {active ? (
              <>
                <ChevronRight size={13} />
                <strong>{active.label}</strong>
              </>
            ) : null}
          </div>
          <button type="button" className="settings-back-top" onClick={onBack}>
            <ArrowLeft size={15} /> Back to till
          </button>
        </header>

        {page === "hub" ? (
          <div className="settings-hub">
            <div className="settings-hero">
              <div>
                <span className="settings-eyebrow">Terminal controls</span>
                <h1>Settings</h1>
                <p>
                  Manage this till and the store it serves. Changes save instantly
                  and apply to the next sale.
                </p>
              </div>
              <div className="settings-hero-stat">
                <span>Available sections</span>
                <strong>{ALL_ITEMS.length}</strong>
              </div>
            </div>

            <label className="settings-search settings-hub-search">
              <Search size={16} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a setting…"
                aria-label="Find a setting"
              />
            </label>

            {visibleGroups.length === 0 ? (
              <div className="settings-empty">
                No settings match “{query.trim()}”. Try a different search.
              </div>
            ) : (
              visibleGroups.map((group) => (
                <section className="settings-hub-section" key={group.label}>
                  <div className="settings-section-head">
                    <h2>{group.label}</h2>
                    <span>{group.items.length}</span>
                  </div>
                  <div className="settings-hub-grid">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="settings-tile"
                          onClick={() => setPage(item.id)}
                        >
                          <span className="settings-tile-icon">
                            <Icon size={20} strokeWidth={1.8} />
                          </span>
                          <span className="settings-tile-copy">
                            <strong>{item.label}</strong>
                            <small>{item.hint}</small>
                          </span>
                          <ChevronRight className="settings-tile-arrow" size={16} />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        ) : page === "loyalty" ? (
          <LoyaltyHub onBack={() => setPage("hub")} />
        ) : (
          <PageShell
            title={active?.label ?? ""}
            hint={active?.hint ?? ""}
            icon={active?.icon ?? Boxes}
            onBack={() => setPage("hub")}
          >
            {page === "keys" && <TillKeysSettings />}
            {page === "barcode" && <BarcodeSettings />}
            {page === "sales" && <SalesSettings />}
            {page === "holds" && <HoldsSettings />}
            {page === "refunds" && <RefundsSettings />}
            {page === "tax" && <TaxSettings />}
            {page === "stock" && <StockSettings items={items} />}
            {page === "printing" && <PrintingSettings />}
            {page === "receipt" && <ReceiptSettings />}
            {page === "payments" && <PaymentsSettings />}
            {page === "security" && (
              <SecuritySettings staff={staff} onLockTerminal={onLockTerminal} />
            )}
            {page === "help" && <HelpSettings />}
            {page === "general" && <GeneralSettings />}
            {page === "categories" && <CategoriesSettings />}
            {page === "invoice" && <InvoiceSettings />}
            {page === "notifications" && <NotificationsSettings />}
            {page === "data" && <DataSyncSettings />}
            {page === "integrations" && <IntegrationsSettings />}
            {page === "organization" && <OrganizationSettings />}
          </PageShell>
        )}
      </div>
    </section>
  );
}

function PageShell({
  title,
  hint,
  icon: Icon,
  onBack,
  children,
}: {
  title: string;
  hint: string;
  icon: typeof Boxes;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <div className="settings-page">
      <div className="settings-page-head">
        <button type="button" className="settings-page-back" onClick={onBack}>
          <ArrowLeft size={15} /> All settings
        </button>
        <div className="settings-page-title-row">
          <span className="settings-page-icon">
            <Icon size={22} strokeWidth={1.8} />
          </span>
          <div>
            <h2>{title}</h2>
            <p>{hint}</p>
          </div>
        </div>
      </div>
      <div className="settings-body">{children}</div>
    </div>
  );
}
