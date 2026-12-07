"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CreditCard,
  Gift,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ReceiptText,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { useLiveDirectoryRows } from "@/lib/live-directory-rows";
import { saveDirectory, type DirectoryRecord } from "@/lib/hq-directory";
import { listSales, type HqSale } from "@/lib/hq-api";
import {
  listCredits,
  listGiftCards,
  listLoyaltyMembers,
  saveLoyaltyMember,
  type CustomerCredit,
  type GiftCard,
  type LoyaltyMember,
} from "@/lib/hq-customers";
import { naira } from "@/lib/hq-ops";
import { ManagerSkeleton } from "../../Skeleton";
import { SlideOver } from "../../SlideOver";
import {
  Field,
  PrimaryButton,
  SetupStat,
  ToggleField,
  fieldClass,
} from "../SetupChrome";
import { initials, prettyDate } from "../directory-configs";

const KICKER = "Workspace · Customers";

const digitsOnly = (value?: string | null) => (value ?? "").replace(/\D/g, "");

const sameName = (a?: string | null, b?: string | null) =>
  Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase();

function makeLoyaltyCode() {
  return `LOY-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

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
  activity: string;
  reference: string;
  debit: number;
  credit: number;
  balance: number;
};

export function CustomerDetailPage({ id }: { id: string }) {
  const { rows, ready, setRows } = useLiveDirectoryRows("customers");
  const row = ready ? rows.find((entry) => entry.id === id) : undefined;

  const [sales, setSales] = useState<HqSale[]>([]);
  const [credits, setCredits] = useState<CustomerCredit[]>([]);
  const [members, setMembers] = useState<LoyaltyMember[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCard[]>([]);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<DirectoryRecord>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      listSales().catch(() => [] as HqSale[]),
      listCredits().catch(() => [] as CustomerCredit[]),
      listLoyaltyMembers().catch(() => [] as LoyaltyMember[]),
      listGiftCards().catch(() => [] as GiftCard[]),
    ]).then(([nextSales, nextCredits, nextMembers, nextGiftCards]) => {
      if (cancelled) return;
      setSales(nextSales);
      setCredits(nextCredits);
      setMembers(nextMembers);
      setGiftCards(nextGiftCards);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const customerSales = useMemo(() => {
    if (!row) return [] as HqSale[];
    const phone = digitsOnly(row.phone);
    return sales
      .filter((sale) => {
        const salePhone = digitsOnly(sale.customerPhone);
        if (phone && salePhone && salePhone === phone) return true;
        return sameName(sale.customerName, row.name);
      })
      .sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  }, [sales, row]);

  const credit = useMemo(
    () => (row ? credits.find((entry) => entry.customerId === row.id) : undefined),
    [credits, row],
  );

  const member = useMemo(
    () =>
      row
        ? members.find(
            (entry) =>
              entry.customerId === row.id ||
              (row.loyaltyMemberId ? entry.id === row.loyaltyMemberId : false) ||
              (row.loyaltyCode ? entry.cardNumber === row.loyaltyCode : false),
          )
        : undefined,
    [members, row],
  );

  const customerGiftCards = useMemo(
    () => (row ? giftCards.filter((card) => card.customerId === row.id) : []),
    [giftCards, row],
  );

  const ledger = useMemo<LedgerRow[]>(() => {
    let balance = 0;
    return customerSales.map((sale) => {
      const refund = sale.kind === "refund";
      const amount = Math.abs(sale.totalMinor);
      balance += refund ? -amount : amount;
      return {
        id: sale.ticketId,
        at: sale.paidAt,
        activity: refund ? "Refund" : "Sale",
        reference: sale.ticketId,
        debit: refund ? 0 : amount,
        credit: refund ? amount : 0,
        balance,
      };
    });
  }, [customerSales]);

  const totals = useMemo(() => {
    let spent = 0;
    let orders = 0;
    for (const sale of customerSales) {
      if (sale.kind === "refund") {
        spent -= Math.abs(sale.totalMinor);
      } else {
        spent += Math.abs(sale.totalMinor);
        orders += 1;
      }
    }
    const giftBalance = customerGiftCards.reduce((sum, card) => sum + card.balanceMinor, 0);
    return {
      spent,
      orders,
      average: orders ? Math.round(spent / orders) : 0,
      giftBalance,
    };
  }, [customerSales, customerGiftCards]);

  function openEditor() {
    if (!row) return;
    const parts = splitName(row.name);
    setDraft({
      ...row,
      firstName: row.firstName ?? parts.firstName,
      lastName: row.lastName ?? parts.lastName,
      loyaltyActive: row.loyaltyActive ?? Boolean(row.loyaltyCode),
    });
    setOpen(true);
  }

  async function onSave() {
    if (!row) return;
    const firstName = (draft.firstName ?? "").trim();
    const lastName = (draft.lastName ?? "").trim();
    if (!firstName) {
      toast.error("First name is required.");
      return;
    }
    if (draft.loyaltyActive && !(draft.phone ?? "").trim()) {
      toast.error("Phone is required for loyalty.");
      return;
    }
    setBusy(true);
    try {
      const name = [firstName, lastName].filter(Boolean).join(" ");
      const loyaltyCode = (draft.loyaltyCode ?? "").trim();
      let payload: Partial<DirectoryRecord> = {
        ...draft,
        firstName,
        lastName,
        name,
        loyaltyCode,
      };

      const linked = members.find(
        (entry) => entry.id === row.loyaltyMemberId || entry.customerId === row.id,
      );

      if (draft.loyaltyActive) {
        const code = loyaltyCode || row.loyaltyCode || makeLoyaltyCode();
        const savedMember = await saveLoyaltyMember({
          ...(linked ?? {}),
          id: linked?.id,
          customerId: row.id,
          firstName,
          lastName,
          name,
          phone: (draft.phone ?? "").trim(),
          email: (draft.email ?? "").trim() || linked?.email || undefined,
          cardNumber: code,
          active: draft.active ?? true,
        });
        setMembers((current) => {
          const rest = current.filter((entry) => entry.id !== savedMember.id);
          return [savedMember, ...rest];
        });
        payload = {
          ...payload,
          loyaltyActive: true,
          loyaltyCode: code,
          loyaltyMemberId: savedMember.id,
        };
      } else if (linked) {
        const paused = await saveLoyaltyMember({ ...linked, active: false });
        setMembers((current) => current.map((entry) => (entry.id === paused.id ? paused : entry)));
        payload = { ...payload, loyaltyActive: false };
      }

      const saved = await saveDirectory("customers", payload);
      setRows(rows.map((entry) => (entry.id === saved.id ? saved : entry)));
      setOpen(false);
      toast.success("Customer updated.");
    } catch (err) {
      toast.error(err, "Could not save customer");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <ManagerSkeleton variant="table" />;

  if (!row) {
    return (
      <div>
        <Link
          href="/setup/customers"
          className="mb-6 inline-flex items-center gap-2 text-sm text-pos-ink-muted hover:text-pos-ink"
        >
          <ArrowLeft size={16} /> Back to customers
        </Link>
        <Card title="Customer">
          <p className="text-sm text-pos-ink-faint">
            This customer could not be found. It may have been deleted.
          </p>
        </Card>
      </div>
    );
  }

  const loyaltyCode = row.loyaltyCode || member?.cardNumber || "";
  const points = member?.points ?? 0;

  return (
    <div>
      <Link
        href="/setup/customers"
        className="mb-6 inline-flex items-center gap-2 text-sm text-pos-ink-muted hover:text-pos-ink"
      >
        <ArrowLeft size={16} /> Back to customers
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-pos-primary/10 text-lg font-semibold text-pos-primary">
            {initials(row.name)}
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
              {loyaltyCode ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pos-primary/10 px-2.5 py-0.5 text-[12px] font-medium text-pos-primary">
                  <BadgeCheck size={13} /> Loyalty
                </span>
              ) : null}
              {row.phone ? (
                <span className="text-[12px] text-pos-ink-faint">{row.phone}</span>
              ) : null}
            </div>
          </div>
        </div>
        <PrimaryButton onClick={openEditor}>
          <span className="inline-flex items-center gap-2">
            <Pencil size={15} /> Edit customer
          </span>
        </PrimaryButton>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SetupStat
          label="Total spent"
          value={naira(totals.spent)}
          hint={`${totals.orders} order${totals.orders === 1 ? "" : "s"}`}
          tone="accent"
        />
        <SetupStat
          label="Average order"
          value={naira(totals.average)}
          hint={totals.orders ? "Across completed sales" : "No sales yet"}
        />
        <SetupStat
          label="Credit balance"
          value={naira(credit?.balanceMinor ?? 0)}
          hint={credit ? `Limit ${naira(credit.limitMinor)}` : "No credit account"}
        />
        <SetupStat
          label="Loyalty points"
          value={points.toLocaleString()}
          hint={member ? "Loyalty member" : "Not enrolled"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card title="Customer details" icon={<UserRound size={17} />}>
            <dl className="grid gap-x-6 sm:grid-cols-2">
              <DetailRow label="Customer ID" value={row.id} />
              <DetailRow icon={<Phone size={15} />} label="Phone" value={row.phone} />
              <DetailRow icon={<Mail size={15} />} label="Email" value={row.email} />
              <DetailRow icon={<MapPin size={15} />} label="Address" value={row.address} />
              <DetailRow
                icon={<Sparkles size={15} />}
                label="Loyalty code"
                value={loyaltyCode}
              />
              <DetailRow
                icon={<CreditCard size={15} />}
                label="Credit terms"
                value={credit?.terms}
              />
            </dl>
            <div className="mt-3 rounded-2xl border border-pos-border/60 bg-pos-surface-muted/60 p-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-pos-ink-faint">
                Notes
              </p>
              <p className="text-sm leading-relaxed text-pos-ink-muted">
                {row.note || "No notes recorded for this customer yet."}
              </p>
            </div>
          </Card>

          <Card
            title="Customer ledger"
            icon={<ReceiptText size={17} />}
            action={
              <span className="text-[12px] text-pos-ink-faint">
                {ledger.length} entr{ledger.length === 1 ? "y" : "ies"}
              </span>
            }
          >
            {ledger.length === 0 ? (
              <p className="py-6 text-center text-sm text-pos-ink-faint">
                No purchases recorded against this customer yet. Sales will appear here once a
                till sale is linked to their name or phone.
              </p>
            ) : (
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-pos-ink-faint">
                      <th className="px-1 pb-2 font-medium">Date</th>
                      <th className="px-1 pb-2 font-medium">Activity</th>
                      <th className="px-1 pb-2 text-right font-medium">Debit</th>
                      <th className="px-1 pb-2 text-right font-medium">Credit</th>
                      <th className="px-1 pb-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((entry) => (
                      <tr
                        key={entry.id}
                        className="border-t border-pos-border/60 align-top"
                      >
                        <td className="whitespace-nowrap px-1 py-2.5 text-[12px] text-pos-ink-muted">
                          {prettyDate(entry.at)}
                        </td>
                        <td className="px-1 py-2.5">
                          <span className="block font-medium text-pos-ink">{entry.activity}</span>
                          <span className="block font-mono text-[11px] text-pos-ink-faint">
                            {entry.reference}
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
          <Card title="Credit account" icon={<CreditCard size={17} />}>
            {credit ? (
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Outstanding</dt>
                  <dd className="font-semibold text-pos-ink">{naira(credit.balanceMinor)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Limit</dt>
                  <dd className="text-pos-ink">{naira(credit.limitMinor)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Terms</dt>
                  <dd className="text-pos-ink">{credit.terms || "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Available</dt>
                  <dd className="text-pos-ink">
                    {naira(Math.max(0, credit.limitMinor - credit.balanceMinor))}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-pos-ink-faint">
                No credit account. Use Customers → Credits to assign a limit, or edit this
                customer to record credit terms.
              </p>
            )}
          </Card>

          <Card title="Loyalty" icon={<Sparkles size={17} />}>
            {member ? (
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Card number</dt>
                  <dd className="font-mono text-[12px] text-pos-ink">
                    {member.cardNumber || loyaltyCode || "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Points</dt>
                  <dd className="font-semibold text-pos-ink">{member.points.toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Joined</dt>
                  <dd className="text-pos-ink">{prettyDate(member.registeredAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-pos-ink-muted">Status</dt>
                  <dd className="text-pos-ink">{member.active ? "Active" : "Paused"}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-pos-ink-faint">
                Not enrolled in loyalty. Edit the customer and turn on “Loyalty activated” to
                issue a card and start earning points.
              </p>
            )}
          </Card>

          {customerGiftCards.length > 0 ? (
            <Card title="Gift cards" icon={<Gift size={17} />}>
              <div className="space-y-2 text-sm">
                {customerGiftCards.map((card) => (
                  <div key={card.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[12px] text-pos-ink">{card.code}</p>
                      <p className="text-[11px] text-pos-ink-faint">
                        {card.active ? "Active" : "Inactive"}
                      </p>
                    </div>
                    <span className="font-medium text-pos-ink">{naira(card.balanceMinor)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 border-t border-pos-border/60 pt-2">
                  <span className="text-pos-ink-muted">Total balance</span>
                  <span className="font-semibold text-pos-ink">{naira(totals.giftBalance)}</span>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>

      <SlideOver
        open={open}
        title="Edit customer"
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="First name">
              <input
                className={fieldClass}
                value={draft.firstName ?? ""}
                onChange={(event) => setDraft({ ...draft, firstName: event.target.value })}
              />
            </Field>
            <Field label="Last name">
              <input
                className={fieldClass}
                value={draft.lastName ?? ""}
                onChange={(event) => setDraft({ ...draft, lastName: event.target.value })}
              />
            </Field>
          </div>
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
          <Field label="Address">
            <input
              className={fieldClass}
              value={draft.address ?? ""}
              onChange={(event) => setDraft({ ...draft, address: event.target.value })}
            />
          </Field>
          <Field label="Credit terms / note">
            <textarea
              rows={3}
              className={fieldClass}
              value={draft.note ?? ""}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
            />
          </Field>

          <ToggleField
            label="Loyalty activated"
            checked={draft.loyaltyActive ?? false}
            onChange={(loyaltyActive) =>
              setDraft((current) => ({
                ...current,
                loyaltyActive,
                loyaltyCode:
                  loyaltyActive && !current.loyaltyCode
                    ? makeLoyaltyCode()
                    : current.loyaltyCode,
              }))
            }
          />
          {draft.loyaltyActive ? (
            <Field label="Loyalty code / ID">
              <div className="flex items-center gap-2">
                <input
                  className={fieldClass}
                  value={draft.loyaltyCode ?? ""}
                  onChange={(event) =>
                    setDraft({ ...draft, loyaltyCode: event.target.value })
                  }
                  placeholder="Manual code or generated"
                />
                <button
                  type="button"
                  className="shrink-0 rounded-xl border border-pos-border px-3 py-2.5 text-sm text-pos-ink hover:bg-pos-surface-muted"
                  onClick={() =>
                    setDraft({ ...draft, loyaltyCode: makeLoyaltyCode() })
                  }
                >
                  Generate
                </button>
              </div>
            </Field>
          ) : null}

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
