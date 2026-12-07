"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Building2,
  ClipboardList,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  Truck,
  Wallet,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { useLiveDirectoryRows } from "@/lib/live-directory-rows";
import { useLiveOrders } from "@/lib/live-orders";
import { saveDirectory, type DirectoryRecord } from "@/lib/hq-directory";
import {
  naira,
  prettyDay,
  type DocKind,
  type TradeDoc,
} from "@/lib/hq-ops";
import { ManagerSkeleton } from "../../Skeleton";
import { SlideOver } from "../../SlideOver";
import {
  Field,
  PrimaryButton,
  SetupStat,
  ToggleField,
  fieldClass,
  secondaryButtonClass,
} from "../SetupChrome";
import { cellValue, initials, labelize, setField } from "../directory-configs";

const KICKER = "Workspace · Vendors";

const PURCHASE_KINDS: DocKind[] = [
  "purchase-order",
  "purchase-invoice",
  "purchase-return",
];

const sameName = (a?: string | null, b?: string | null) =>
  Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase();

const PAYABLE_STATUSES = new Set(["open", "received", "partial"]);

function Card({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[22px] border border-pos-border bg-pos-surface p-5 shadow-pos-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon ? <span className="text-pos-ink-muted">{icon}</span> : null}
          <h2 className="text-[15px] font-semibold tracking-tight text-pos-ink">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon?: ReactNode;
  label: string;
  value?: string;
}) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      {icon ? <span className="mt-0.5 text-pos-ink-faint">{icon}</span> : null}
      <div className="min-w-0">
        <dt className="text-[11px] uppercase tracking-wide text-pos-ink-faint">{label}</dt>
        <dd className="truncate text-sm font-medium text-pos-ink">{value || "—"}</dd>
      </div>
    </div>
  );
}

type LedgerRow = {
  id: string;
  at: string;
  kind: DocKind;
  number: string;
  debit: number;
  credit: number;
  balance: number;
};

export function VendorDetailPage({ id }: { id: string }) {
  const { rows, ready, live: directoryLive, setRows } = useLiveDirectoryRows("vendors");
  const { docs, ready: docsReady, live: ordersLive } = useLiveOrders(PURCHASE_KINDS);
  const row = ready ? rows.find((entry) => entry.id === id) : undefined;

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<DirectoryRecord>>({});
  const [busy, setBusy] = useState(false);

  const vendorDocs = useMemo(() => {
    if (!row) return [] as TradeDoc[];
    return docs.filter((doc) => sameName(doc.party, row.name));
  }, [docs, row]);

  const invoices = useMemo(
    () =>
      vendorDocs.filter(
        (doc) => doc.kind === "purchase-invoice" && doc.status !== "cancelled",
      ),
    [vendorDocs],
  );
  const returns = useMemo(
    () =>
      vendorDocs.filter((doc) => doc.kind === "purchase-return" && doc.status !== "cancelled"),
    [vendorDocs],
  );
  const orders = useMemo(
    () => vendorDocs.filter((doc) => doc.kind === "purchase-order"),
    [vendorDocs],
  );

  const ledger = useMemo<LedgerRow[]>(() => {
    let balance = 0;
    return [...invoices, ...returns]
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((doc) => {
        const invoice = doc.kind === "purchase-invoice";
        const amount = doc.totalMinor;
        balance += invoice ? amount : -amount;
        return {
          id: doc.id,
          at: doc.at,
          kind: doc.kind,
          number: doc.number || doc.id,
          debit: invoice ? amount : 0,
          credit: invoice ? 0 : amount,
          balance,
        };
      });
  }, [invoices, returns]);

  const totals = useMemo(() => {
    const billed = invoices.reduce((sum, doc) => sum + doc.totalMinor, 0);
    const credited = returns.reduce((sum, doc) => sum + doc.totalMinor, 0);
    const outstandingInvoices = invoices.filter((doc) => PAYABLE_STATUSES.has(doc.status));
    const outstandingReturns = returns.filter(
      (doc) => doc.status !== "cancelled" && doc.status !== "closed",
    );
    const outstanding =
      outstandingInvoices.reduce((sum, doc) => sum + doc.totalMinor, 0) -
      outstandingReturns.reduce((sum, doc) => sum + doc.totalMinor, 0);
    const openOrders = orders.filter((doc) => ["draft", "open"].includes(doc.status));
    const last = [...invoices].sort((a, b) => b.at.localeCompare(a.at))[0];
    return {
      billed,
      credited,
      outstanding: Math.max(0, outstanding),
      openInvoiceCount: outstandingInvoices.length,
      openOrderCount: openOrders.length,
      committed: openOrders.reduce((sum, doc) => sum + doc.totalMinor, 0),
      last,
    };
  }, [invoices, returns, orders]);

  function openEditor() {
    if (!row) return;
    setDraft({ ...row });
    setOpen(true);
  }

  async function onSave() {
    if (!row) return;
    const name = (draft.name ?? "").trim();
    if (!name) {
      toast.error("Vendor name is required.");
      return;
    }
    setBusy(true);
    try {
      const saved = await saveDirectory("vendors", {
        ...draft,
        name,
        extra: { ...(draft.extra ?? {}), category: String(draft.extra?.category ?? "") },
      });
      setRows(rows.map((entry) => (entry.id === saved.id ? saved : entry)));
      setOpen(false);
      toast.success("Vendor updated.");
    } catch (err) {
      toast.error(err, "Could not save vendor");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <ManagerSkeleton variant="table" />;

  if (!row) {
    return (
      <div>
        <Link
          href="/setup/vendor"
          className="mb-6 inline-flex items-center gap-2 text-sm text-pos-ink-muted hover:text-pos-ink"
        >
          <ArrowLeft size={16} /> Back to vendors
        </Link>
        <Card title="Vendor">
          <p className="text-sm text-pos-ink-faint">
            This vendor could not be found. It may have been deleted.
          </p>
        </Card>
      </div>
    );
  }

  const category = cellValue(row, "extra.category");
  const terms = cellValue(row, "extra.terms");
  const live = directoryLive || ordersLive;

  return (
    <div>
      <Link
        href="/setup/vendor"
        className="mb-6 inline-flex items-center gap-2 text-sm text-pos-ink-muted hover:text-pos-ink"
      >
        <ArrowLeft size={16} /> Back to vendors
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-pos-primary/10 text-lg font-semibold text-pos-primary">
            {row.name ? initials(row.name) : <Building2 size={22} />}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-pos-ink-faint">
              {KICKER}
            </p>
            <h1 className="truncate text-[clamp(1.25rem,3vw,1.75rem)] font-medium leading-none tracking-tight text-pos-ink">
              {row.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
                  row.active
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-pos-surface-muted text-pos-ink-muted"
                }`}
              >
                {row.active ? "Active" : "Inactive"}
              </span>
              {category ? (
                <span className="inline-flex items-center rounded-full bg-pos-surface-muted px-2.5 py-0.5 text-[12px] font-medium text-pos-ink-muted">
                  {category}
                </span>
              ) : null}
              {row.phone ? (
                <span className="text-[12px] text-pos-ink-faint">{row.phone}</span>
              ) : null}
              <span className="inline-flex items-center gap-1.5 text-[12px] text-pos-ink-faint">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${live ? "bg-pos-success" : "bg-pos-ink-faint"}`}
                />
                {live ? "Live" : "Syncing"}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/transactions/purchase/order/list" className={secondaryButtonClass}>
            <Plus size={15} /> Purchase order
          </Link>
          <PrimaryButton onClick={openEditor}>
            <span className="inline-flex items-center gap-2">
              <Pencil size={15} /> Edit vendor
            </span>
          </PrimaryButton>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SetupStat
          label="Total billed"
          value={naira(totals.billed)}
          hint={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"}`}
          tone="accent"
        />
        <SetupStat
          label="Outstanding"
          value={naira(totals.outstanding)}
          hint={`${totals.openInvoiceCount} open invoice${
            totals.openInvoiceCount === 1 ? "" : "s"
          }`}
        />
        <SetupStat
          label="Open orders"
          value={String(totals.openOrderCount)}
          hint={`${naira(totals.committed)} committed`}
        />
        <SetupStat
          label="Last purchase"
          value={totals.last ? prettyDay(totals.last.at.slice(0, 10)) : "—"}
          hint={totals.last ? totals.last.number : "No invoices yet"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Vendor details" icon={<Building2 size={17} />}>
            <dl className="grid gap-x-6 sm:grid-cols-2">
              <DetailRow label="Vendor ID" value={row.id} />
              <DetailRow icon={<Phone size={15} />} label="Phone" value={row.phone} />
              <DetailRow icon={<Mail size={15} />} label="Email" value={row.email} />
              <DetailRow icon={<MapPin size={15} />} label="Address" value={row.address} />
              <DetailRow label="Category" value={category} />
              <DetailRow icon={<Wallet size={15} />} label="Payment terms" value={terms} />
            </dl>
            <div className="mt-3 rounded-2xl border border-pos-border/60 bg-pos-surface-muted/60 p-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-pos-ink-faint">
                Notes
              </p>
              <p className="text-sm leading-relaxed text-pos-ink-muted">
                {row.note || "No notes recorded for this vendor yet."}
              </p>
            </div>
          </Card>

          <Card
            title="Vendor ledger"
            icon={<ReceiptText size={17} />}
            action={
              <span className="text-[12px] text-pos-ink-faint">
                {ledger.length} entr{ledger.length === 1 ? "y" : "ies"}
              </span>
            }
          >
            {!docsReady && ledger.length === 0 ? (
              <p className="py-6 text-center text-sm text-pos-ink-faint">
                Loading purchase documents…
              </p>
            ) : ledger.length === 0 ? (
              <p className="py-6 text-center text-sm text-pos-ink-faint">
                No invoices or returns recorded against this vendor yet. Bills raised in
                Transactions → Purchase → Invoice will appear here in real time.
              </p>
            ) : (
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-pos-ink-faint">
                      <th className="px-1 pb-2 font-medium">Date</th>
                      <th className="px-1 pb-2 font-medium">Document</th>
                      <th className="px-1 pb-2 text-right font-medium">Debit</th>
                      <th className="px-1 pb-2 text-right font-medium">Credit</th>
                      <th className="px-1 pb-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((entry) => (
                      <tr key={entry.id} className="border-t border-pos-border/60 align-top">
                        <td className="whitespace-nowrap px-1 py-2.5 text-[12px] text-pos-ink-muted">
                          {prettyDay(entry.at.slice(0, 10))}
                        </td>
                        <td className="px-1 py-2.5">
                          <span className="block font-medium text-pos-ink">
                            {labelize(entry.kind)}
                          </span>
                          <span className="block font-mono text-[11px] text-pos-ink-faint">
                            {entry.number}
                          </span>
                        </td>
                        <td className="px-1 py-2.5 text-right text-[12px] text-pos-ink-muted">
                          {entry.debit ? naira(entry.debit) : "—"}
                        </td>
                        <td className="px-1 py-2.5 text-right text-[12px] text-emerald-700">
                          {entry.credit ? naira(entry.credit) : "—"}
                        </td>
                        <td className="px-1 py-2.5 text-right text-[12px] font-medium text-pos-ink">
                          {naira(entry.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card title="Payables" icon={<Wallet size={17} />}>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Outstanding</dt>
                <dd className="font-semibold text-pos-ink">{naira(totals.outstanding)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Billed to date</dt>
                <dd className="text-pos-ink">{naira(totals.billed)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Returns credited</dt>
                <dd className="text-pos-ink">{naira(totals.credited)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-pos-ink-muted">Open invoices</dt>
                <dd className="text-pos-ink">{totals.openInvoiceCount}</dd>
              </div>
              <Link
                href="/reports/ledger/vendor"
                className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-pos-primary hover:underline"
              >
                Open vendor ledger report
              </Link>
            </dl>
          </Card>

          <Card
            title="Purchase orders"
            icon={<ClipboardList size={17} />}
            action={
              <Link
                href="/transactions/purchase/order/list"
                className="text-[12px] font-medium text-pos-primary hover:underline"
              >
                All orders
              </Link>
            }
          >
            {orders.length === 0 ? (
              <p className="text-sm text-pos-ink-faint">
                No purchase orders yet. Raise one and it will stream in here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orders
                  .slice()
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .slice(0, 5)
                  .map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-pos-border/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[12px] text-pos-ink">
                          {doc.number || doc.id}
                        </p>
                        <p className="text-[11px] text-pos-ink-faint">
                          {prettyDay(doc.at.slice(0, 10))} · {labelize(doc.status)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium text-pos-ink">
                        {naira(doc.totalMinor)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </Card>

          <Card title="Quick links" icon={<Truck size={17} />}>
            <div className="flex flex-col gap-2">
              <Link href="/transactions/purchase/order/list" className={secondaryButtonClass}>
                Raise purchase order
              </Link>
              <Link href="/transactions/purchase/invoice/list" className={secondaryButtonClass}>
                Record invoice
              </Link>
              <Link href="/transactions/purchase/return/list" className={secondaryButtonClass}>
                Record return
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <SlideOver
        open={open}
        title="Edit vendor"
        subtitle={row.name}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="rounded-xl border border-pos-border px-4 py-2.5 text-sm text-pos-ink hover:bg-pos-surface-muted"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <PrimaryButton disabled={busy} onClick={() => void onSave()}>
              {busy ? "Saving…" : "Save changes"}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="Vendor name">
            <input
              className={fieldClass}
              value={draft.name ?? ""}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone">
              <input
                className={fieldClass}
                inputMode="tel"
                value={draft.phone ?? ""}
                onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                className={fieldClass}
                type="email"
                value={draft.email ?? ""}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Address">
            <input
              className={fieldClass}
              value={draft.address ?? ""}
              onChange={(event) => setDraft({ ...draft, address: event.target.value })}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <input
                className={fieldClass}
                placeholder="e.g. Beverages, Packaging"
                value={cellValue(draft as DirectoryRecord, "extra.category")}
                onChange={(event) =>
                  setDraft(setField(draft, "extra.category", event.target.value))
                }
              />
            </Field>
            <Field label="Payment terms">
              <input
                className={fieldClass}
                placeholder="e.g. Net 30, Cash on delivery"
                value={cellValue(draft as DirectoryRecord, "extra.terms")}
                onChange={(event) => setDraft(setField(draft, "extra.terms", event.target.value))}
              />
            </Field>
          </div>
          <Field label="Note">
            <textarea
              rows={3}
              className={fieldClass}
              value={draft.note ?? ""}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
            />
          </Field>
          <ToggleField
            label="Active"
            checked={draft.active ?? true}
            onChange={(active) => setDraft({ ...draft, active })}
          />
        </div>
      </SlideOver>
    </div>
  );
}
