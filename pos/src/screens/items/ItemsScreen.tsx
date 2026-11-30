import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronRight, Filter, Layers, Plus, Search, X } from "lucide-react";
import type { CatalogItem } from "../../lib/types";
import { formatMoney, sellPrice } from "../../lib/types";
import { formatPricePer, formatStock } from "../../lib/units";
import { findCatalogByCode } from "../../lib/catalog";
import { DISPLAY_MODE_OPTIONS } from "../../lib/display-modes";
import type { ComboView } from "../../lib/combos";
import { groupIntoFamilies } from "../../lib/variants";
import {
  normalizeBarcode,
  patchStoreSettings,
  type StoreSettings,
} from "../../lib/store-settings";
import { useStoreSettings } from "../../lib/use-store-settings";
import type { RegisterQuickButton } from "../../lib/register-config";

type StockFilter = "all" | "in" | "low" | "out";
type PriceFilter = "all" | "low" | "mid" | "high";
type SortFilter = "default" | "name" | "price-asc" | "price-desc" | "stock";

const STOCK_OPTIONS: { id: StockFilter; label: string }[] = [
  { id: "all", label: "All stock" },
  { id: "in", label: "In stock" },
  { id: "low", label: "Low stock" },
  { id: "out", label: "Out of stock" },
];

const PRICE_FILTER_IDS: PriceFilter[] = ["all", "low", "mid", "high"];

const SORT_OPTIONS: { id: SortFilter; label: string }[] = [
  { id: "default", label: "Default" },
  { id: "name", label: "Name A–Z" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "stock", label: "Stock on hand" },
];

type Props = {
  mode: "home" | "items";
  items: CatalogItem[];
  catalog: CatalogItem[];
  category: string;
  onCategory: (value: string) => void;
  onAdd: (item: CatalogItem) => void;
  combos: ComboView[];
  onAddCombo: (combo: ComboView) => void;
  /** Branch id of the active till; resolves per-branch selling prices. */
  branchId?: string | null;
  query: string;
  onQuery: (value: string) => void;
  onCommitQuery: (value: string) => void;
  notice?: string;
  /** Visual expression tied to the till display mode. */
  layout?: "split" | "wall" | "rail";
};

type PriceBand = { lowMax: number; highMax: number };

/** Price bands come from the live catalogue, never from fixed currency data. */
function priceBand(items: CatalogItem[], branchId?: string | null): PriceBand {
  const prices = items
    .map((item) => sellPrice(item, branchId))
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);
  if (prices.length === 0) return { lowMax: 0, highMax: 0 };
  const lowIndex = Math.floor((prices.length - 1) / 3);
  const highIndex = Math.floor(((prices.length - 1) * 2) / 3);
  return {
    lowMax: prices[lowIndex] ?? 0,
    highMax: prices[highIndex] ?? prices[lowIndex] ?? 0,
  };
}

function matchesPrice(
  item: CatalogItem,
  price: PriceFilter,
  branchId: string | null | undefined,
  band: PriceBand,
) {
  if (price === "all") return true;
  const value = sellPrice(item, branchId);
  if (price === "low") return value < band.lowMax;
  if (price === "mid") return value >= band.lowMax && value <= band.highMax;
  return value > band.highMax;
}

function matchesStock(
  item: CatalogItem,
  stock: StockFilter,
  lowQty: number,
) {
  if (stock === "in") return item.onHand > lowQty;
  if (stock === "low") return item.onHand > 0 && item.onHand <= lowQty;
  if (stock === "out") return item.onHand <= 0;
  return true;
}

export function ItemsScreen({
  mode,
  items,
  catalog,
  category,
  onCategory,
  onAdd,
  combos,
  onAddCombo,
  branchId,
  query,
  onQuery,
  onCommitQuery,
  notice,
  layout = "split",
}: Props) {
  const settings = useStoreSettings();
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [filterCategories, setFilterCategories] = useState<string[] | null>(null);
  const [stock, setStock] = useState<StockFilter>("all");
  const [price, setPrice] = useState<PriceFilter>("all");
  const [sort, setSort] = useState<SortFilter>("default");

  const priceBandValue = useMemo(
    () => priceBand(items, branchId),
    [items, branchId],
  );
  const priceOptions = useMemo(() => {
    const money = (value: number) => formatMoney(value, settings.currency);
    return PRICE_FILTER_IDS.map((id) => ({
      id,
      label:
        id === "all"
          ? "Any price"
          : id === "low"
            ? priceBandValue.lowMax > 0
              ? `Below ${money(priceBandValue.lowMax)}`
              : "Lowest price"
            : id === "mid"
              ? `${money(priceBandValue.lowMax)} – ${money(priceBandValue.highMax)}`
              : priceBandValue.highMax > priceBandValue.lowMax
                ? `Above ${money(priceBandValue.highMax)}`
                : "Highest price",
    }));
  }, [priceBandValue, settings.currency]);

  const chips = useMemo(() => {
    const names = Array.from(
      new Set(items.map((item) => item.category).filter(Boolean)),
    ).filter((name) => !settings.hiddenCategories.includes(name));
    const counted = names.filter((name) => {
      if (!settings.hideEmptyCategories) return true;
      return items.some(
        (item) =>
          item.category === name &&
          (settings.showOutOfStock || item.onHand > 0),
      );
    });
    return settings.sortCategoriesAz
      ? [...counted].sort((a, b) => a.localeCompare(b))
      : counted;
  }, [items, settings]);

  const activeCategory =
    filterCategories === null
      ? mode === "items"
        ? (!category || category === "all" || category === "combos" ? [] : [category])
        : []
      : filterCategories;

  const visibleItems = useMemo(() => {
    if (category === "combos" && filterCategories === null) return [];
    const lowQty = Math.max(0, settings.lowStockQty);
    // If the catalogue has no categories at all, showing nothing would make the
    // till unusable. Uncategorised items stay visible until real categories exist.
    const hasCategorizedItems = items.some((item) => item.category.trim());
    const rows = items.filter((item) => {
      if (settings.hiddenCategories.includes(item.category)) return false;
      if (
        !settings.allowUncategorized &&
        !item.category.trim() &&
        hasCategorizedItems
      ) {
        return false;
      }
      if (activeCategory.length > 0 && !activeCategory.includes(item.category)) {
        return false;
      }
      if (!matchesStock(item, stock, lowQty)) return false;
      if (!matchesPrice(item, price, branchId, priceBandValue)) return false;
      if (stock !== "out" && !settings.showOutOfStock && item.onHand <= 0) {
        return false;
      }
      return true;
    });
    const ordered = [...rows];
    if (sort === "name") {
      ordered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "price-asc") {
      ordered.sort((a, b) => sellPrice(a, branchId) - sellPrice(b, branchId));
    } else if (sort === "price-desc") {
      ordered.sort((a, b) => sellPrice(b, branchId) - sellPrice(a, branchId));
    } else if (sort === "stock") {
      ordered.sort((a, b) => b.onHand - a.onHand);
    }
    return ordered;
  }, [items, settings, activeCategory, stock, price, sort, branchId, category, filterCategories, priceBandValue]);

  const families = useMemo(() => groupIntoFamilies(visibleItems), [visibleItems]);
  const quickButtons = useMemo(
    () => settings.registerQuickButtons.filter((button) => button.active && button.kind !== "action"),
    [settings.registerQuickButtons],
  );

  function runQuickButton(button: RegisterQuickButton) {
    if (button.kind === "category") {
      onCategory(button.value);
      return;
    }
    if (button.kind === "product") {
      const needle = button.value.trim().toLowerCase();
      const item = catalog.find(
        (row) =>
          row.id.toLowerCase() === needle ||
          row.sku.toLowerCase() === needle ||
          row.barcode.toLowerCase() === needle,
      );
      if (item) onAdd(item);
      return;
    }
    if (button.kind === "combo") {
      if (button.value === "combos") {
        onCategory("combos");
        return;
      }
      const needle = button.value.trim().toLowerCase();
      const combo = combos.find(
        (row) => row.id.toLowerCase() === needle || row.name.toLowerCase() === needle,
      );
      if (combo) onAddCombo(combo);
    }
  }

  const matchingCombos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combos.filter((combo) => {
      if (combo.active === false) return false;
      if (!q) return true;
      return (
        combo.name.toLowerCase().includes(q) ||
        (combo.description ?? "").toLowerCase().includes(q) ||
        combo.components.some((component) =>
          component.name.toLowerCase().includes(q),
        )
      );
    });
  }, [combos, query]);

  const showCombos =
    Boolean(query.trim()) ||
    category === "combos" ||
    (activeCategory.length === 0 && (filterCategories === null || filterCategories.length === 0));
  const combosToRender = showCombos ? matchingCombos : [];

  const activeFilters = useMemo(() => {
    const rows: { key: string; label: string; clear: () => void }[] = [];
    if (filterCategories && filterCategories.length > 0) {
      for (const name of filterCategories) {
        rows.push({
          key: `cat-${name}`,
          label: name,
          clear: () =>
            setFilterCategories((current) => {
              const next = (current ?? []).filter((row) => row !== name);
              return next.length === 0 ? [] : next;
            }),
        });
      }
    } else if (filterCategories && filterCategories.length === 0 && mode === "items") {
      rows.push({
        key: "cats-all",
        label: "All categories",
        clear: () => setFilterCategories(null),
      });
    }
    if (stock !== "all") {
      rows.push({
        key: "stock",
        label: STOCK_OPTIONS.find((row) => row.id === stock)?.label ?? stock,
        clear: () => setStock("all"),
      });
    }
    if (price !== "all") {
      rows.push({
        key: "price",
        label: priceOptions.find((row) => row.id === price)?.label ?? price,
        clear: () => setPrice("all"),
      });
    }
    if (sort !== "default") {
      rows.push({
        key: "sort",
        label: SORT_OPTIONS.find((row) => row.id === sort)?.label ?? sort,
        clear: () => setSort("default"),
      });
    }
    return rows;
  }, [filterCategories, stock, price, sort, mode, priceOptions]);

  useEffect(() => {
    if (mode !== "items" || chips.length === 0) return;
    if (filterCategories !== null) return;
    if (category && category !== "all" && category !== "combos" && !chips.includes(category)) {
      onCategory("all");
    }
  }, [mode, chips, category, onCategory, filterCategories]);

  useEffect(() => {
    if (!filterOpen) return;
    function onPointer(event: MouseEvent) {
      if (!panelRef.current?.contains(event.target as Node)) setFilterOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setFilterOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);

  function looksLikeCode(value: string) {
    const code = normalizeBarcode(value, settings);
    if (code.length < settings.barcodeMinLength) return false;
    if (/\s/.test(value.trim())) return false;
    return Boolean(findCatalogByCode(catalog, code)) || /^[0-9A-Za-z-]+$/.test(code);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    if (looksLikeCode(query)) onCommitQuery(query);
  }

  function toggleCategory(name: string) {
    setFilterCategories((current) => {
      const base = current ?? (mode === "items" && category && category !== "all" && category !== "combos" ? [category] : []);
      const next = base.includes(name)
        ? base.filter((row) => row !== name)
        : [...base, name];
      if (next.length === 1) onCategory(next[0]!);
      return next;
    });
  }

  function resetFilters() {
    setFilterCategories(null);
    setStock("all");
    setPrice("all");
    setSort("default");
  }

  function pickChip(name: string) {
    onCategory(name);
    // "All" is a true reset — stale stock/price/sort filters must not hide items.
    if (name === "all") resetFilters();
    else setFilterCategories(null);
  }

  const filteredOut = items.length > 0 && visibleItems.length === 0;
  const crumbLabel =
    mode === "home"
      ? filterCategories && filterCategories.length === 1
        ? filterCategories[0]
        : filterCategories && filterCategories.length > 1
          ? `${filterCategories.length} categories`
          : "All items"
      : filterCategories && filterCategories.length === 0
        ? "All items"
        : filterCategories && filterCategories.length > 1
          ? `${filterCategories.length} categories`
          : filterCategories?.[0] ??
            (!category || category === "all"
              ? "All items"
              : category === "combos"
                ? "Combos"
                : category);

  const catalogClass =
    layout === "split" ? "catalog" : `catalog catalog-${layout}`;

  return (
    <section className={catalogClass}>
      <div className="header">
        <nav className="crumb" aria-label="Breadcrumb">
          <span>{mode === "home" ? "Home" : "Items"}</span>
          <ChevronRight size={16} strokeWidth={2.2} />
          <strong>{crumbLabel}</strong>
        </nav>
        <form className="search" onSubmit={submitSearch}>
          <Search size={16} />
          <input
            ref={searchRef}
            value={query}
            data-barcode-search
            autoComplete="off"
            onChange={(event) => {
              const value = event.target.value;
              onQuery(value);
              const code = normalizeBarcode(value, settings);
              if (findCatalogByCode(catalog, code)) onCommitQuery(value);
            }}
            onPaste={(event) => {
              const value = event.clipboardData.getData("text");
              if (!looksLikeCode(value)) return;
              event.preventDefault();
              onQuery(value);
              onCommitQuery(value);
            }}
            placeholder="Type name, SKU, or barcode"
          />
        </form>
        <div className="filter-wrap" style={{ position: "relative" }}>
          <button
            className="nav-btn"
            type="button"
            title="Display mode"
            aria-label="Display mode"
            aria-expanded={modeMenuOpen}
            aria-haspopup="menu"
            onClick={() => setModeMenuOpen((o) => !o)}
            style={{ width: "auto", padding: "0 10px", fontSize: 12, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            <Layers size={15} />
            <span>Mode</span>
            <ChevronDown size={13} />
          </button>
          {modeMenuOpen && (
            <div className="mode-menu" role="menu" aria-label="Display mode">
              <div className="mode-menu-header">Display mode</div>
              {[
                { value: "split", name: "Split — standard counter", description: "Products and order side by side" },
                { value: "full-cart", name: "Checkout board", description: "Wide scan-and-pay desk" },
                { value: "full-items", name: "Product wall", description: "Full catalogue with basket drawer" },
                { value: "compact", name: "Quick rail", description: "Dense cashier layout" },
                { value: "restro", name: "Restaurant till", description: "Live table map and item grid" },
                { value: "kiosk", name: "Self-order kiosk", description: "Touch catalogue with tray" },
                { value: "drive-thru", name: "Drive-thru", description: "Quick keys with parked orders" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={settings.displayMode === option.value}
                  className={`mode-option ${settings.displayMode === option.value ? "active" : ""}`}
                  onClick={() => {
                    patchStoreSettings({
                      displayMode: option.value as StoreSettings["displayMode"],
                    });
                    setModeMenuOpen(false);
                  }}
                >
                  <span className="mode-name">{option.name}</span>
                  <span className="mode-desc">{option.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="filter-wrap" ref={panelRef}>
          <button
            className={`nav-btn ${filterOpen || activeFilters.length ? "filter-on" : ""}`}
            type="button"
            aria-label="Filter catalogue"
            aria-pressed={filterOpen}
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen((open) => !open)}
          >
            <Filter size={18} />
            {activeFilters.length > 0 ? (
              <span className="filter-count">{activeFilters.length}</span>
            ) : null}
          </button>
          {filterOpen ? (
            <div className="filter-panel" role="dialog" aria-label="Filter catalogue">
              <div className="filter-panel-head">
                <div>
                  <h2>Filter</h2>
                  <p>
                    {families.length} of {items.length} item
                    {items.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button type="button" className="filter-text-btn" onClick={resetFilters}>
                  Reset
                </button>
              </div>

              <p className="filter-label">Stock</p>
              <div className="filter-chips">
                {STOCK_OPTIONS.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={`chip ${stock === row.id ? "active" : ""}`}
                    onClick={() => setStock(row.id)}
                  >
                    {row.label}
                  </button>
                ))}
              </div>

              <p className="filter-label">Price</p>
              <div className="filter-chips">
                {PRICE_OPTIONS.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={`chip ${price === row.id ? "active" : ""}`}
                    onClick={() => setPrice(row.id)}
                  >
                    {row.label}
                  </button>
                ))}
              </div>

              <p className="filter-label">Sort</p>
              <div className="filter-chips">
                {SORT_OPTIONS.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    className={`chip ${sort === row.id ? "active" : ""}`}
                    onClick={() => setSort(row.id)}
                  >
                    {row.label}
                  </button>
                ))}
              </div>

              {chips.length > 0 ? (
                <>
                  <p className="filter-label">Category</p>
                  <div className="filter-chips">
                    <button
                      type="button"
                      className={`chip ${activeCategory.length === 0 && category !== "combos" ? "active" : ""}`}
                      onClick={() => {
                        setFilterCategories([]);
                        onCategory("all");
                      }}
                    >
                      All categories
                    </button>
                    {chips.map((name) => (
                      <button
                        key={name}
                        type="button"
                        className={`chip ${activeCategory.includes(name) ? "active" : ""}`}
                        onClick={() => toggleCategory(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}

              <button
                type="button"
                className="continue filter-apply"
                onClick={() => setFilterOpen(false)}
              >
                Show {families.length} item{families.length === 1 ? "" : "s"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {notice ? <p className="catalog-notice">{notice}</p> : null}
      {activeFilters.length > 0 ? (
        <div className="filter-applied" aria-label="Active filters">
          {activeFilters.map((row) => (
            <button
              key={row.key}
              type="button"
              className="filter-tag"
              onClick={row.clear}
            >
              {row.label}
              <X size={12} strokeWidth={2.4} />
            </button>
          ))}
          <button type="button" className="filter-text-btn" onClick={resetFilters}>
            Clear all
          </button>
        </div>
      ) : null}
      {quickButtons.length > 0 ? (
        <div className="register-shortcuts" aria-label="Register shortcuts">
          {quickButtons.map((button) => {
            const active =
              button.kind === "category" &&
              (button.value === "all" ? category === "all" : category === button.value);
            return (
              <button
                key={button.id}
                type="button"
                className={`register-shortcut ${active ? "active" : ""}`}
                style={{
                  borderColor: button.color,
                  color: active ? "#fff" : button.color,
                  backgroundColor: active ? button.color : undefined,
                }}
                aria-pressed={active}
                onClick={() => runQuickButton(button)}
              >
                {button.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {mode === "items" && (
        <div className="chips" role="tablist" aria-label="Categories">
          <button
            type="button"
            role="tab"
            aria-selected={(!category || category === "all") && (filterCategories === null || filterCategories.length === 0)}
            className={`chip ${(!category || category === "all") && (filterCategories === null || filterCategories.length === 0) ? "active" : ""}`}
            onClick={() => pickChip("all")}
          >
            All
          </button>
          {combos.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={category === "combos" && filterCategories === null}
              className={`chip ${category === "combos" && filterCategories === null ? "active" : ""}`}
              onClick={() => pickChip("combos")}
            >
              Combos
            </button>
          )}
          {chips.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={activeCategory.includes(name) && activeCategory.length === 1 && category !== "combos"}
              className={`chip ${activeCategory.includes(name) && activeCategory.length === 1 && category !== "combos" ? "active" : ""}`}
              onClick={() => pickChip(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {visibleItems.length === 0 && combosToRender.length === 0 ? (
        <div className="catalog-empty">
          <div className="catalog-empty-icon" aria-hidden="true">
            <Search size={26} strokeWidth={1.8} />
          </div>
          <h2>
            {query.trim()
              ? "No product matches"
              : filteredOut
                ? "No items match these filters"
                : mode === "items"
                  ? category === "combos"
                    ? "No combos available"
                    : !category || category === "all"
                      ? "Catalogue is empty"
                      : `No items in ${category}`
                  : "Catalogue is empty"}
          </h2>
          <p>
            {query.trim()
              ? `Nothing in the till matches â€œ${query.trim()}â€. Try the product name, SKU, or barcode.`
              : filteredOut
                ? "Change stock, price, or category, or clear the filters to see the catalogue again."
                : mode === "items"
                  ? `There are no products in ${category} on this till. Pick another category or search above.`
                  : "There are no products on this till yet. Add stock in Settings, or search by name, SKU, or barcode."}
          </p>
          {query.trim() ? (
            <button
              type="button"
              className="catalog-empty-btn"
              onClick={() => {
                onQuery("");
                searchRef.current?.focus();
              }}
            >
              Clear search
            </button>
          ) : filteredOut ? (
            <button type="button" className="catalog-empty-btn" onClick={resetFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid">
          {combosToRender.map((combo) => (
            <article className="card card-combo" key={`combo-${combo.id}`}>
              <button
                type="button"
                className="card-hit"
                onClick={() => onAddCombo(combo)}
              >
                <div className="card-img-fallback combo-fallback">
                  {combo.name.slice(0, 2).toUpperCase()}
                  <span className="combo-badge">COMBO</span>
                </div>
              </button>
              <div className="card-foot">
                <div className="card-body">
                  <strong className="card-name">{combo.name}</strong>
                  <div className="price">
                    {formatMoney(combo.priceMinor)}
                    <span className="price-unit"> per set</span>
                  </div>
                  <div
                    className={`card-stock${
                      combo.availableSets <= 0
                        ? " out"
                        : combo.availableSets <= settings.lowStockQty
                          ? " low"
                          : ""
                    }`}
                  >
                    {combo.components.length} product
                    {combo.components.length === 1 ? "" : "s"} in set
                    {combo.availableSets > 0
                      ? ` · ${combo.availableSets} available`
                      : " · Out of stock"}
                  </div>
                </div>
                <button
                  className="add"
                  type="button"
                  onClick={() => onAddCombo(combo)}
                  aria-label={`Add ${combo.name}`}
                >
                  <Plus size={16} strokeWidth={2.4} />
                </button>
              </div>
            </article>
          ))}
          {families.map((family) => {
            const item = family.base;
            return (
              <article className="card" key={family.key}>
                <button
                  type="button"
                  className="card-hit"
                  onClick={() => onAdd(item)}
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      onError={(event) => {
                        const target = event.currentTarget;
                        target.onerror = null;
                        target.src = "";
                      }}
                    />
                  ) : (
                    <div className="card-img-fallback">
                      {item.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </button>
                <div className="card-foot">
                  <div className="card-body">
                    <strong className="card-name">{item.name}</strong>
                    <div className="price">
                      {formatMoney(sellPrice(item, branchId))}
                      <span className="price-unit">
                        {" "}
                        {formatPricePer(item.unit ?? "each", item.unitLabel)}
                      </span>
                    </div>
                    <div
                      className={`card-stock${
                        item.onHand <= 0
                          ? " out"
                          : item.onHand <= settings.lowStockQty
                            ? " low"
                            : ""
                      }`}
                    >
                      {formatStock(
                        item.onHand,
                        item.unit ?? "each",
                        item.packSize ?? 1,
                        item.unitLabel,
                      )}
                      {item.onHand <= 0
                        ? " · Out of stock"
                        : item.onHand <= settings.lowStockQty
                          ? " · Low stock"
                          : " · In stock"}
                    </div>
                  </div>
                  <button
                    className="add"
                    type="button"
                    onClick={() => onAdd(item)}
                    aria-label={`Add ${item.name}`}
                  >
                    <Plus size={16} strokeWidth={2.4} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
