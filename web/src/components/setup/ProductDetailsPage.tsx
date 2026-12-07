"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Barcode,
  Boxes,
  History,
  Package,
  Pencil,
  Tag,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { branchPricesFromDraft, marginPercent, nairaInputFromMinor, parseNairaInput, resolveSellPriceMinor } from "@/lib/catalog";
import { deleteCatalogItem, listSales, type HqCatalogItem, type HqSale } from "@/lib/hq-api";
import { setProductsActive } from "@/lib/catalog-bulk";
import {
  listDocs,
  listItemChanges,
  listMovements,
  naira,
  prettyDay,
  type CatalogChange,
  type StockMovement,
  type TradeDoc,
} from "@/lib/hq-ops";
import { productImageFor, productImageSrc } from "@/lib/product-image";
import { importCatalogRows } from "@/lib/hq-setup";
import { useBranches } from "@/lib/use-branches";
import { toast } from "@/lib/toast";
import { formatMovementQty, formatStock, inferUnitKind } from "@/lib/units";
import { useLiveCatalog } from "@/lib/live-catalog";
import { useLiveDirectoryRows } from "@/lib/live-directory-rows";
import { unitCode } from "@/lib/hq-taxonomy";
import { ManagerSkeleton } from "../Skeleton";
import { PrimaryButton } from "./SetupChrome";
import { ItemFormSheet, type ItemDraft, taxPercentFromDraft } from "./ItemFormSheet";

function stockTone(item: HqCatalogItem): "ok" | "low" | "out" {
  if (item.onHand <= 0) return "out";
  if (item.onHand <= (item.reorderLevel ?? 5)) return "low";
  return "ok";
}

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });
}

function productStatus(item: HqCatalogItem): { label: string; className: string } {
  if (item.active === false) {
    return {
      label: "Inactive",
      className: "bg-red-500/10 text-red-600 dark:text-red-400",
    };
  }
  const tone = stockTone(item);
  if (tone === "out") {
    return {
      label: "Stock out",
      className: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    };
  }
  if (tone === "low") {
    return {
      label: "Low stock",
      className: "bg-pos-warning/15 text-pos-warning",
    };
  }
  return {
    label: "Active",
    className: "bg-pos-success/10 text-pos-success",
  };
}

function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-[20px] bg-pos-surface p-4 shadow-pos-sm">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pos-surface-muted text-pos-ink">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
            {label}
          </p>
          <p className="mt-1 truncate text-[19px] font-semibold leading-none tracking-tight text-pos-ink">
            {value}
          </p>
        </div>
      </div>
      {hint ? <p className="mt-2 truncate text-[12px] text-pos-ink-faint">{hint}</p> : null}
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  category: "Category",
  subcategory: "Subcategory",
  sku: "SKU",
  barcode: "Barcode",
  brand: "Brand",
  productCode: "Product code",
  trackBatches: "Batch tracking",
  batchNumber: "Batch number",
  costMinor: "Cost price",
  priceMinor: "Selling price",
  branchPrices: "Branch prices",
  reorderLevel: "Reorder level",
  unit: "Unit",
  unitLabel: "Unit label",
  packSize: "Pieces per unit",
  description: "Description",
  active: "Status",
  image: "Image",
  expiresAt: "Expiry",
  taxPercent: "Tax",
  onHand: "Stock on hand",
  status: "Status",
};

const MONEY_FIELDS = new Set(["priceMinor", "costMinor"]);

function fieldValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (MONEY_FIELDS.has(field)) return naira(Number(value) || 0);
  if (field === "active") return value ? "Active" : "Archived";
  if (field === "branchPrices") return "Updated";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return "Updated";
  return String(value);
}

type ActivityKind =
  | "sale"
  | "refund"
  | "purchase"
  | "received"
  | "transfer"
  | "adjustment"
  | "count"
  | "price"
  | "cost"
  | "status"
  | "created"
  | "deleted"
  | "details";

type ActivityEvent = {
  id: string;
  at: string;
  kind: ActivityKind;
  label: string;
  quantity?: number;
  detail: string;
  by?: string;
};

const ACTIVITY_TONE: Record<ActivityKind, string> = {
  sale: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  refund: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  purchase: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  received: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  transfer: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  adjustment: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  count: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  price: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  cost: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  status: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  created: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  deleted: "bg-red-500/10 text-red-600 dark:text-red-400",
  details: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

function changeKind(fields: string[]): { kind: ActivityKind; label: string } {
  if (fields.includes("priceMinor")) return { kind: "price", label: "Price change" };
  if (fields.includes("costMinor")) return { kind: "cost", label: "Cost change" };
  if (fields.includes("active")) return { kind: "status", label: "Status change" };
  if (fields.includes("onHand")) return { kind: "adjustment", label: "Stock change" };
  return { kind: "details", label: "Details updated" };
}

const ACTIVITY_GROUPS: Array<{ id: string; label: string; kinds?: ActivityKind[] }> = [
  { id: "all", label: "All activity" },
  { id: "sales", label: "Sales", kinds: ["sale"] },
  { id: "refunds", label: "Refunds", kinds: ["refund"] },
  { id: "purchases", label: "Purchases & receipts", kinds: ["purchase", "received"] },
  { id: "stock", label: "Stock movements", kinds: ["transfer", "adjustment", "count"] },
  { id: "pricing", label: "Price & cost", kinds: ["price", "cost"] },
  { id: "changes", label: "Status & details", kinds: ["status", "details", "created", "deleted"] },
];

function toDraft(item: HqCatalogItem): ItemDraft {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    subcategory: item.subcategory ?? "",
    sku: item.sku,
    barcode: item.barcode,
    trackBatches: item.trackBatches === true,
    batchNumber: item.batchNumber ?? "",
    brand: item.brand ?? "",
    cost: nairaInputFromMinor(item.costMinor ?? 0),
    price: nairaInputFromMinor(item.priceMinor),
    branchPrices: Object.fromEntries(
      Object.entries(item.branchPrices ?? {}).map(([branchId, minor]) => [
        branchId,
        { price: nairaInputFromMinor(minor), mode: "direct", marginInput: "" },
      ]),
    ),
    pricingMode: "direct",
    marginInput: "",
    onHand: String(item.onHand),
    reorderLevel: String(item.reorderLevel ?? 5),
    unit: item.unit || "each",
    packSize: String(item.packSize ?? 1),
    description: item.description ?? "",
    active: item.active !== false,
    expiresAt: item.expiresAt ? item.expiresAt.slice(0, 10) : "",
    image: item.image,
    taxPercent: typeof item.taxPercent === "number" ? String(item.taxPercent) : "",
  };
}

export function ProductDetailsPage({ id }: { id: string }) {
  const { items, removeItem, live } = useLiveCatalog();
  const { rows: categories, ready: catsReady } = useLiveDirectoryRows("item-groups");
  const { rows: subcategories, ready: subsReady } = useLiveDirectoryRows("item-subgroups");
  const { rows: units, ready: unitReady } = useLiveDirectoryRows("units");
  const { rows: brands, ready: brandReady } = useLiveDirectoryRows("manufacturers");
  const branches = useBranches();
  const [draft, setDraft] = useState<ItemDraft | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [ready, setReady] = useState(false);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [sales, setSales] = useState<HqSale[]>([]);
  const [changes, setChanges] = useState<CatalogChange[]>([]);
  const [purchaseDocs, setPurchaseDocs] = useState<TradeDoc[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activityFilter, setActivityFilter] = useState("all");
  const [dateMode, setDateMode] = useState<"day" | "range" | "all">("day");
  const [activityDay, setActivityDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [activityFrom, setActivityFrom] = useState("");
  const [activityTo, setActivityTo] = useState("");

  const optionsReady = catsReady && subsReady && unitReady && brandReady;

  const item = useMemo(
    () => items.find((row) => row.id === id) ?? null,
    [items, id],
  );

  const baseItem = useMemo(
    () => (item?.baseId ? items.find((row) => row.id === item.baseId) ?? null : null),
    [items, item?.baseId],
  );

  const activity = useMemo<ActivityEvent[]>(() => {
    const name = item?.name ?? "";
    const rows: ActivityEvent[] = [];

    for (const change of changes) {
      if (change.itemId !== id) continue;
      if (change.action === "created") {
        rows.push({
          id: change.id,
          at: change.at,
          kind: "created",
          label: "Created",
          detail: `Added to the catalogue${
            item ? ` at ${naira(item.priceMinor)}` : ""
          }`,
          by: "HQ console",
        });
        continue;
      }
      if (change.action === "deleted") {
        rows.push({
          id: change.id,
          at: change.at,
          kind: "deleted",
          label: "Deleted",
          detail: "Removed from the catalogue",
          by: "HQ console",
        });
        continue;
      }
      const fields = change.changes.map((row) => row.field);
      const meta = changeKind(fields);
      rows.push({
        id: change.id,
        at: change.at,
        kind: meta.kind,
        label: meta.label,
        detail: change.changes
          .map(
            (row) =>
              `${FIELD_LABELS[row.field] ?? row.field} ${fieldValue(
                row.field,
                row.from,
              )} → ${fieldValue(row.field, row.to)}`,
          )
          .join(" · "),
        by: "HQ console",
      });
    }

    for (const sale of sales) {
      for (const line of sale.lines ?? []) {
        const matches = line.itemId
          ? line.itemId === id
          : Boolean(name) && line.name === name;
        if (!matches) continue;
        const refund = sale.kind === "refund";
        rows.push({
          id: `${sale.ticketId}-${line.id ?? line.name}`,
          at: sale.paidAt,
          kind: refund ? "refund" : "sale",
          label: refund ? "Refund" : "Sale",
          quantity: refund ? line.quantity : -line.quantity,
          detail: `${line.quantity} × ${naira(line.unitPriceMinor)} · ${sale.ticketId}${
            sale.tender ? ` · ${sale.tender}` : ""
          }`,
          by: sale.cashierName,
        });
      }
    }

    for (const doc of purchaseDocs) {
      for (const line of doc.lines ?? []) {
        if (line.itemId !== id) continue;
        const receivedQty = Math.max(0, line.receivedQty ?? 0);
        if (receivedQty > 0) {
          rows.push({
            id: `${doc.id}-received`,
            at: doc.receivedAt ?? doc.at,
            kind: "received",
            label: "Goods received",
            quantity: receivedQty,
            detail: `${doc.number || doc.id} · ${doc.party || "Supplier"} · ${naira(
              line.unitPriceMinor,
            )} each`,
            by: doc.approvedBy || doc.createdBy,
          });
        }
        const remaining = Math.max(0, line.quantity - receivedQty);
        const orderedQty = receivedQty > 0 ? remaining : line.quantity;
        if (orderedQty > 0) {
          rows.push({
            id: `${doc.id}-ordered`,
            at: doc.at,
            kind: "purchase",
            label: "Purchase order",
            quantity: orderedQty,
            detail: `${doc.number || doc.id} · ${doc.party || "Supplier"} · ${doc.status.replace(
              /_/g,
              " ",
            )}`,
            by: doc.createdBy,
          });
        }
      }
    }

    for (const move of movements) {
      if (move.itemId !== id) continue;
      rows.push({
        id: move.id,
        at: move.at,
        kind: move.type,
        label:
          move.type === "transfer"
            ? "Transfer"
            : move.type === "adjustment"
              ? "Adjustment"
              : "Stock count",
        quantity: move.quantity,
        detail:
          move.type === "transfer"
            ? `${move.from || "—"} → ${move.to || "—"}`
            : move.reason ||
              (typeof move.countedOnHand === "number"
                ? `Counted ${move.countedOnHand}`
                : move.runId || "—"),
        by: move.staff,
      });
    }

    return rows.sort((a, b) => b.at.localeCompare(a.at));
  }, [changes, movements, sales, purchaseDocs, id, item]);

  const filteredActivity = useMemo(() => {
    const group = ACTIVITY_GROUPS.find((row) => row.id === activityFilter);
    const fromDay =
      dateMode === "day"
        ? activityDay
        : dateMode === "range"
          ? activityFrom
          : "";
    const toDay =
      dateMode === "day" ? activityDay : dateMode === "range" ? activityTo : "";
    return activity
      .filter((event) => {
        if (group?.kinds && !group.kinds.includes(event.kind)) return false;
        const day = event.at.slice(0, 10);
        if (fromDay && day < fromDay) return false;
        if (toDay && day > toDay) return false;
        return true;
      })
      .slice(0, 100);
  }, [activity, activityFilter, dateMode, activityDay, activityFrom, activityTo]);

  const activityFiltered =
    activityFilter !== "all" ||
    (dateMode === "day" && Boolean(activityDay)) ||
    (dateMode === "range" && Boolean(activityFrom || activityTo));

  const salesByItem = useMemo(() => {
    if (!sales.length) return null;
    const name = item?.name ?? "";
    const lines = sales.flatMap((sale) =>
      (sale.lines ?? [])
        .filter((line) =>
          line.itemId ? line.itemId === id : Boolean(name) && line.name === name,
        )
        .map((line) => ({
          paidAt: sale.paidAt,
          quantity: line.quantity,
          unitPriceMinor: line.unitPriceMinor,
        })),
    );
    if (!lines.length) return null;
    const cutoff = Date.now() - 30 * 86400000;
    let totalUnits = 0;
    let totalMinor = 0;
    let recentUnits = 0;
    let recentMinor = 0;
    let lastSold = "";
    for (const line of lines) {
      totalUnits += line.quantity;
      totalMinor += line.quantity * line.unitPriceMinor;
      if (line.paidAt > lastSold) lastSold = line.paidAt;
      if (new Date(line.paidAt).getTime() >= cutoff) {
        recentUnits += line.quantity;
        recentMinor += line.quantity * line.unitPriceMinor;
      }
    }
    return { totalUnits, totalMinor, recentUnits, recentMinor, lastSold };
  }, [sales, id, item?.name]);

  useEffect(() => {
    if (optionsReady) setReady(true);
  }, [optionsReady]);

  useEffect(() => {
    listMovements(id)
      .then(setMovements)
      .catch(() => setMovements([]));
    listSales()
      .then(setSales)
      .catch(() => setSales([]));
    listItemChanges(id)
      .then(setChanges)
      .catch(() => setChanges([]));
    void Promise.all([
      listDocs("purchase-order").catch(() => [] as TradeDoc[]),
      listDocs("purchase-invoice").catch(() => [] as TradeDoc[]),
    ]).then(([orders, invoices]) => setPurchaseDocs([...orders, ...invoices]));
  }, [id, refreshKey]);

  useEffect(() => {
    if (!editOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setEditOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [editOpen]);

  if (!ready) return <ManagerSkeleton variant="table" />;

  function openEdit(item: HqCatalogItem) {
    setDraft(toDraft(item));
    setImageFile(null);
    setConfirmDelete(false);
    setEditOpen(true);
  }

  async function save() {
    if (!draft) return;
    if (!draft.name.trim()) {
      toast.error("Enter a product name.");
      return;
    }
    setBusy(true);
    try {
      const sku =
        draft.sku.trim() ||
        draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24);
      const itemId = draft.id ?? sku.toLowerCase();
      const unitRow = units.find((row) => unitCode(row) === draft.unit);
      const packSize = Math.max(1, Math.round(parseFloat(draft.packSize) || 1));
      const costMinor = parseNairaInput(draft.cost);

      await importCatalogRows([
        {
          id: draft.id,
          name: draft.name.trim(),
          category: draft.category.trim(),
          subcategory: draft.subcategory.trim() || "",
          sku: draft.sku.trim() || undefined,
          barcode: draft.barcode.trim() || undefined,
          trackBatches: draft.trackBatches,
          batchNumber: draft.batchNumber.trim() || "",
          brand: draft.brand.trim() || "",
          costMinor,
          priceMinor: resolveSellPriceMinor({
            pricingMode: draft.pricingMode,
            costMinor,
            priceMinor: parseNairaInput(draft.price),
            marginInput: draft.marginInput,
          }),
          branchPrices: branchPricesFromDraft(draft, costMinor),
          onHand: Math.max(0, Math.round(parseFloat(draft.onHand) || 0)),
          reorderLevel: Math.max(0, Math.round(parseFloat(draft.reorderLevel) || 0)),
          unit: draft.unit || "each",
          unitLabel: unitRow?.name || draft.unit,
          packSize,
          description: draft.description.trim() || "",
          active: draft.active,
          expiresAt: draft.expiresAt || "",
          taxPercent: taxPercentFromDraft(draft),
        },
      ]);

      if (imageFile) {
        const { uploadProductImage } = await import("@/lib/hq-api");
        await uploadProductImage(itemId, imageFile);
      }

      setEditOpen(false);
      setRefreshKey((key) => key + 1);
      toast.success("Product updated.");
    } catch (err) {
      toast.error(err, "Could not save this product.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive() {
    if (!item) return;
    const archived = item.active === false;
    setBusy(true);
    try {
      await setProductsActive([{ id: item.id, name: item.name }], archived);
      setRefreshKey((key) => key + 1);
      toast.success(archived ? "Product restored." : "Product archived.");
    } catch (err) {
      toast.error(err, "Could not update this product.");
    } finally {
      setBusy(false);
    }
  }

  if (!item) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center text-pos-ink-muted">
        <Link
          href="/setup/items/items"
          className="inline-flex items-center gap-1.5 rounded-full bg-pos-surface px-3.5 py-2 text-[13px] font-medium text-pos-ink shadow-pos-sm"
        >
          <ArrowLeft size={14} />
          All products
        </Link>
        <p className="text-sm">This product was not found or was removed.</p>
      </div>
    );
  }

  const status = productStatus(item);
  const unitKind = inferUnitKind(item.unit);
  const margin = marginPercent(item.costMinor ?? 0, item.priceMinor ?? 0);
  const stockValue = item.onHand * item.costMinor;
  const retailValue = item.onHand * item.priceMinor;

  return (
    <div className="relative space-y-5 text-pos-ink">
      <Link
        href="/setup/items/items"
        className="inline-flex items-center gap-1.5 rounded-full bg-pos-surface px-3.5 py-2 text-[13px] font-medium text-pos-ink-muted transition hover:text-pos-ink"
      >
        <ArrowLeft size={14} />
        All products
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={productImageFor(item, baseItem) || undefined}
            alt=""
            className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-pos-md"
          />
          <div className="min-w-0">
            <h1 className="truncate text-[clamp(1.5rem,3.5vw,2.25rem)] font-medium leading-none tracking-tight text-pos-ink-faint">
              {item.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-pos-ink-muted">
              <span className="font-mono text-pos-ink-faint">{item.productCode || "—"}</span>
              <span>·</span>
              <span className="font-mono text-pos-ink-faint">{item.sku}</span>
              <span>·</span>
              <span>{item.category}</span>
              {item.subcategory ? <span>· {item.subcategory}</span> : null}
              {item.brand ? <span>· {item.brand}</span> : null}
              <span>· {live ? "live" : "offline"}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center rounded-lg px-2.5 py-1.5 text-[12px] font-semibold ${status.className}`}
          >
            {status.label}
          </span>
          <PrimaryButton onClick={() => openEdit(item)} className="!rounded-xl shadow-pos-primary">
            <Pencil size={15} />
            Edit product
          </PrimaryButton>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat
          icon={<Wallet size={16} />}
          label="Selling price"
          value={naira(item.priceMinor ?? 0)}
          hint={`Cost ${naira(item.costMinor ?? 0)}`}
        />
        <Stat
          icon={<Boxes size={16} />}
          label="Stock on hand"
          value={formatStock(item.onHand, item.unit, item.packSize ?? 1, item.unitLabel, unitKind)}
          hint={
            (item.reorderLevel ?? 0) > 0 ? `Reorder at ${item.reorderLevel}` : "No reorder alert"
          }
        />
        <Stat
          icon={<Package size={16} />}
          label="Gross margin"
          value={`${margin}%`}
          hint={`${naira(Math.max(0, item.priceMinor - (item.costMinor ?? 0)))} markup`}
        />
        <Stat icon={<Tag size={16} />} label="Cost value" value={naira(stockValue, 0)} hint="Stock at cost price" />
        <Stat icon={<Tag size={16} />} label="Selling value" value={naira(retailValue, 0)} hint="Stock at selling price" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <section className="rounded-[20px] bg-pos-surface p-5 shadow-pos-sm">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
            Details
          </p>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-pos-ink-muted">Product name</dt>
              <dd className="truncate font-medium text-pos-ink">{item.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-pos-ink-muted">Category</dt>
              <dd className="truncate font-medium text-pos-ink">{item.category}</dd>
            </div>
            {item.subcategory ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Subcategory</dt>
                <dd className="truncate font-medium text-pos-ink">{item.subcategory}</dd>
              </div>
            ) : null}
            {item.brand ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Brand</dt>
                <dd className="truncate font-medium text-pos-ink">{item.brand}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-pos-ink-muted">Unit</dt>
              <dd className="truncate font-medium text-pos-ink">
                {item.unitLabel || item.unit || "each"}
              </dd>
            </div>
            {item.packSize && item.packSize > 1 ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Pieces per unit</dt>
                <dd className="truncate font-medium text-pos-ink">{item.packSize}</dd>
              </div>
            ) : null}
            {item.expiresAt ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Expiry</dt>
                <dd className="truncate font-medium text-pos-ink">
                  {item.expiresAt.slice(0, 10)}
                </dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-pos-ink-muted">Sells on tills</dt>
              <dd className="font-medium text-pos-ink">{item.active === false ? "No" : "Yes"}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[20px] bg-pos-surface p-5 shadow-pos-sm">
          <p className="mb-4 text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
            Identifiers & batch
          </p>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-pos-ink-muted">
                <Tag size={14} /> Product code
              </dt>
              <dd className="truncate font-mono text-pos-ink">{item.productCode || "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-pos-ink-muted">
                <Tag size={14} /> SKU
              </dt>
              <dd className="truncate font-mono text-pos-ink">{item.sku}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-pos-ink-muted">
                <Barcode size={14} /> Barcode
              </dt>
              <dd className="truncate font-mono text-pos-ink">{item.barcode || "—"}</dd>
            </div>
            {item.batchNumber ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-pos-ink-muted">
                  <Package size={14} /> Batch
                </dt>
                <dd className="truncate font-mono text-pos-ink">{item.batchNumber}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-pos-ink-muted">Reorder level</dt>
              <dd className="truncate font-medium text-pos-ink">{item.reorderLevel ?? 0}</dd>
            </div>
          </dl>
          {item.description ? (
            <div className="mt-4 border-t border-pos-border/60 pt-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
                Description
              </p>
              <p className="text-sm leading-relaxed text-pos-ink-muted">{item.description}</p>
            </div>
          ) : null}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp size={15} className="text-pos-ink-faint" />
          <p className="text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
            Sales & demand
          </p>
        </div>
        {salesByItem ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Stat
              icon={<Boxes size={16} />}
              label="Units sold"
              value={String(salesByItem.totalUnits)}
              hint={
                salesByItem.recentUnits > 0
                  ? `${salesByItem.recentUnits} in the last 30 days`
                  : "No sales in the last 30 days"
              }
            />
            <Stat
              icon={<Wallet size={16} />}
              label="Lifetime revenue"
              value={naira(salesByItem.totalMinor, 0)}
              hint={`${naira(salesByItem.recentMinor, 0)} in the last 30 days`}
            />
            <Stat
              icon={<History size={16} />}
              label="Last sold"
              value={prettyDay(salesByItem.lastSold.slice(0, 10))}
              hint={timeOf(salesByItem.lastSold)}
            />
          </div>
        ) : (
          <div className="rounded-[20px] bg-pos-surface px-5 py-10 text-center text-sm text-pos-ink-faint shadow-pos-sm">
            No recorded sales for this product yet.
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <History size={15} className="text-pos-ink-faint" />
              <p className="text-[11px] font-semibold uppercase tracking-wide text-pos-ink-faint">
                Item activity
              </p>
            </div>
            <p className="mt-1 text-[12px] text-pos-ink-faint">
              Price, cost, purchase, sale and stock changes.
            </p>
          </div>
          <Link
            href="/reports/stock/movement"
            className="text-[12px] font-medium text-pos-primary transition hover:underline"
          >
            View stock movements
          </Link>
        </div>
        <div className="overflow-hidden rounded-[20px] bg-pos-surface shadow-pos-sm">
          <div className="flex items-center gap-2 overflow-x-auto border-b border-pos-border/50 px-4 py-2.5">
            <select
              aria-label="Activity type"
              className="h-9 shrink-0 cursor-pointer rounded-lg border border-pos-border/70 bg-transparent px-2.5 text-[13px] font-medium text-pos-ink outline-none transition hover:bg-pos-surface-muted/60 focus:border-pos-primary/40"
              value={activityFilter}
              onChange={(event) => setActivityFilter(event.target.value)}
            >
              {ACTIVITY_GROUPS.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
            {dateMode === "day" ? (
              <input
                aria-label="Activity date"
                type="date"
                className="h-9 w-[9.5rem] shrink-0 rounded-lg border border-pos-border/70 bg-transparent px-2.5 text-[13px] text-pos-ink outline-none transition focus:border-pos-primary/40 [color-scheme:light] dark:[color-scheme:dark]"
                value={activityDay}
                onChange={(event) => setActivityDay(event.target.value)}
              />
            ) : dateMode === "range" ? (
              <div className="flex h-9 shrink-0 items-center rounded-lg border border-pos-border/70">
                <input
                  aria-label="From date"
                  type="date"
                  className="h-full w-[8.5rem] bg-transparent px-2.5 text-[13px] text-pos-ink outline-none [color-scheme:light] dark:[color-scheme:dark]"
                  value={activityFrom}
                  max={activityTo || undefined}
                  onChange={(event) => setActivityFrom(event.target.value)}
                />
                <span className="text-[12px] text-pos-ink-faint">–</span>
                <input
                  aria-label="To date"
                  type="date"
                  className="h-full w-[8.5rem] bg-transparent px-2.5 text-[13px] text-pos-ink outline-none [color-scheme:light] dark:[color-scheme:dark]"
                  value={activityTo}
                  min={activityFrom || undefined}
                  onChange={(event) => setActivityTo(event.target.value)}
                />
              </div>
            ) : null}
            <label
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition ${
                dateMode === "range"
                  ? "border-pos-primary/30 bg-pos-primary/5 text-pos-ink"
                  : "border-pos-border/70 text-pos-ink-muted hover:bg-pos-surface-muted/60"
              }`}
            >
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-pos-primary"
                checked={dateMode === "range"}
                onChange={(event) => setDateMode(event.target.checked ? "range" : "day")}
              />
              Range
            </label>
            <button
              type="button"
              className={`h-9 shrink-0 rounded-lg border px-2.5 text-[12px] font-medium transition ${
                dateMode === "all"
                  ? "border-pos-primary/30 bg-pos-primary/5 text-pos-ink"
                  : "border-pos-border/70 text-pos-ink-muted hover:bg-pos-surface-muted/60"
              }`}
              onClick={() => setDateMode(dateMode === "all" ? "day" : "all")}
            >
              All dates
            </button>
            {activityFiltered ? (
              <button
                type="button"
                title="Clear filters"
                aria-label="Clear filters"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-pos-ink-faint transition hover:bg-pos-surface-muted hover:text-pos-ink"
                onClick={() => {
                  setActivityFilter("all");
                  setDateMode("all");
                  setActivityDay("");
                  setActivityFrom("");
                  setActivityTo("");
                }}
              >
                <X size={14} />
              </button>
            ) : null}
            <span className="ml-auto shrink-0 pl-2 text-[11px] font-medium uppercase tracking-wide text-pos-ink-faint">
              {filteredActivity.length} event{filteredActivity.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-pos-border/60 text-left text-[11px] uppercase tracking-wide text-pos-ink-faint">
                  <th className="px-4 py-3 font-semibold">When</th>
                  <th className="px-4 py-3 font-semibold">Activity</th>
                  <th className="px-4 py-3 font-semibold">Qty</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                  <th className="px-4 py-3 font-semibold">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pos-border/45">
                {filteredActivity.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-pos-ink-faint"
                    >
                      {activityFiltered
                        ? "No activity matches these filters."
                        : "No activity recorded for this product yet."}
                    </td>
                  </tr>
                ) : (
                  filteredActivity.map((event) => (
                    <tr key={event.id} className="transition hover:bg-pos-surface-muted/50">
                      <td className="whitespace-nowrap px-4 py-3 text-pos-ink-muted">
                        {prettyDay(event.at.slice(0, 10))} · {timeOf(event.at)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${ACTIVITY_TONE[event.kind]}`}
                        >
                          {event.label}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold tabular-nums ${
                          event.quantity === undefined
                            ? "text-pos-ink-faint"
                            : event.quantity < 0
                              ? "text-pos-danger"
                              : "text-pos-success"
                        }`}
                      >
                        {event.quantity === undefined
                          ? "—"
                          : formatMovementQty(event.quantity, item.unit, item.unitLabel)}
                      </td>
                      <td className="max-w-[360px] px-4 py-3 text-pos-ink-muted">
                        <span className="line-clamp-2" title={event.detail}>
                          {event.detail || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-pos-ink-muted">{event.by || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {item ? (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-pos-surface px-4 py-2.5 text-sm font-medium text-pos-ink shadow-pos-sm transition hover:bg-pos-surface-muted disabled:opacity-60"
            disabled={busy}
            onClick={() => void toggleActive()}
          >
            {item.active === false ? <ArchiveRestore size={15} /> : <Archive size={15} />}
            {item.active === false ? "Restore product" : "Archive product"}
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full bg-pos-surface px-4 py-2.5 text-sm font-medium text-pos-danger shadow-pos-sm transition hover:bg-red-500/10"
            onClick={() => setConfirmDelete((value) => !value)}
          >
            <Trash2 size={15} />
            Delete product
          </button>
        </div>
      ) : null}
      {item && confirmDelete ? (
        <div className="rounded-[20px] border border-red-500/30 bg-red-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-pos-ink-muted">
              Permanently remove <span className="font-medium text-pos-ink">{item.name}</span> from
              the catalog?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded-full bg-pos-surface px-3 py-1.5 text-[12px] font-medium text-pos-ink"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-full bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:opacity-90"
                onClick={async () => {
                  try {
                    await deleteCatalogItem(item.id);
                    removeItem(item.id);
                    setConfirmDelete(false);
                  } catch (err) {
                    toast.error(err, "Could not remove product.");
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editOpen && draft ? (
        <ItemFormSheet
          open={editOpen}
          draft={draft}
          busy={busy}
          categories={categories}
          subcategories={subcategories}
          units={units}
          brands={brands}
          branches={branches}
          onClose={() => setEditOpen(false)}
          onChange={(patch) => setDraft((current) => (current ? { ...current, ...patch } : current))}
          onImageChange={setImageFile}
          onSubmit={save}
        />
      ) : null}
    </div>
  );
}