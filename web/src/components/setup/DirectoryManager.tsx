"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "@/lib/toast";
import {
  deleteDirectory,
  listDirectory,
  saveDirectory,
  type DirectoryRecord,
} from "@/lib/hq-directory";
import { useLiveDirectoryRows } from "@/lib/live-directory-rows";
import { listLoyaltyMembers, saveLoyaltyMember } from "@/lib/hq-customers";
import { ManagerSkeleton } from "../Skeleton";
import { SlideOver } from "../SlideOver";
import {
  DataTable,
  Field,
  PrimaryButton,
  SetupHeader,
  SetupStat,
  ToggleField,
  fieldClass,
  selectClass,
} from "./SetupChrome";

export {
  DIRECTORY_CONFIGS,
  cellValue,
  fix,
  initials,
  labelize,
  prettyDate,
  setField,
  type DirectoryColumn,
  type DirectoryConfig,
  type DirectoryField,
  type DirectoryFieldKind,
} from "./directory-configs";

import {
  DIRECTORY_CONFIGS,
  cellValue,
  fix,
  initials,
  labelize,
  prettyDate,
  setField,
  type DirectoryConfig,
} from "./directory-configs";

const TONE_CLASSES: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-700",
  indigo: "bg-indigo-50 text-indigo-700",
  sky: "bg-sky-50 text-sky-800",
  amber: "bg-amber-50 text-amber-700",
  teal: "bg-teal-50 text-teal-700",
  orange: "bg-orange-50 text-orange-700",
  stone: "bg-stone-50 text-stone-600",
  rose: "bg-rose-50 text-rose-700",
  pink: "bg-pink-50 text-pink-700",
  accent: "bg-pos-primary/10 text-pos-primary",
};

const VALUE_TONES: Record<string, string> = {
  "store manager": "emerald",
  supervisor: "sky",
  cashier: "indigo",
  baker: "amber",
  barista: "amber",
  "stock controller": "teal",
  rider: "orange",
  cleaner: "stone",
  manager: "rose",
  cash: "emerald",
  card: "indigo",
  transfer: "sky",
  ussd: "pink",
  mobile: "rose",
  cheque: "stone",
  percent: "emerald",
  fixed: "indigo",
};

const STATUS_CLASSES: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-700",
  slate: "bg-pos-surface-muted text-pos-ink-muted",
  amber: "bg-amber-50 text-amber-700",
};

function makeCustomerId() {
  return `cus-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeLoyaltyCode() {
  return `LOY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

function newDraft(config: DirectoryConfig): Partial<DirectoryRecord> {
  if (config.directory !== "customers") return { name: "", active: true };
  return {
    id: makeCustomerId(),
    name: "",
    firstName: "",
    lastName: "",
    loyaltyActive: false,
    loyaltyCode: "",
    loyaltyMemberId: "",
    active: true,
  };
}

function defaultInsight(
  rows: DirectoryRecord[],
): { label: string; value: string; hint?: string } {
  const active = rows.filter((row) => row.active).length;
  return { label: "Inactive", value: String(rows.length - active) };
}

function defaultStatus(row: DirectoryRecord) {
  return row.active
    ? { label: "Active", tone: "emerald" }
    : { label: "Inactive", tone: "slate" };
}

export function DirectoryManager({
  configKey,
  config: configProp,
}: {
  configKey?: string;
  config?: DirectoryConfig;
}) {
  const router = useRouter();
  const config = configProp ?? DIRECTORY_CONFIGS[configKey ?? ""];
  const { rows, live, ready, setRows } = useLiveDirectoryRows(config.directory);
  const [draft, setDraft] = useState<Partial<DirectoryRecord>>(() => newDraft(config));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const next = await listDirectory(config.directory);
    setRows(next);
  }

  if (!ready) return <ManagerSkeleton variant="list" />;

  const activeRows = rows.filter((row) => row.active);
  const insight = config.insight?.(rows) ?? defaultInsight(rows);
  const columns = ["Name", ...config.columns.map((column) => column.label)];

  return (
    <div>
      <SetupHeader
        kicker={config.kicker}
        title={config.title}
        copy={config.copy}
        action={
          <PrimaryButton
            onClick={() => {
              setDraft(newDraft(config));
              setOpen(true);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <Plus size={16} />
              New {config.singular}
            </span>
          </PrimaryButton>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SetupStat label="Total" value={String(rows.length)} />
        <SetupStat label="Active" value={String(activeRows.length)} tone="accent" />
        <SetupStat label={insight.label} value={insight.value} tone="inverse" hint={insight.hint} />
        <div className="flex min-h-[104px] flex-col justify-end rounded-[20px] border border-pos-border bg-pos-surface p-4">
          <p className="text-[13px] text-pos-ink-faint">Updates</p>
          <p
            className={`mt-auto inline-flex items-center gap-2 text-[15px] font-medium ${
              live ? "text-emerald-600" : "text-pos-ink-faint"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                live ? "animate-pulse bg-emerald-500" : "bg-pos-ink-faint/50"
              }`}
            />
            {live ? "Live" : "Connecting…"}
          </p>
          <p className="mt-2 truncate text-[12px] text-pos-ink-faint">
            Updates stream in real time
          </p>
        </div>
      </div>
      <DataTable columns={columns}>
        {rows.length === 0 ? (
          <tr>
            <td className="px-4 py-6 text-pos-ink-faint" colSpan={columns.length}>
              No {config.title.toLowerCase()} yet. Add the first one to get started.
            </td>
          </tr>
        ) : (
          rows.map((row) => {
            const status = (config.status ?? defaultStatus)(row);
            const sub = config.secondary
              ? cellValue(row, config.secondary) || row.email || row.phone
              : row.email || row.phone || row.address;
            const href = config.detail ? `${config.detail}/${row.id}` : undefined;
            const nameCell = (
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pos-surface-muted text-[12px] font-semibold text-pos-ink-muted">
                  {initials(row.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-pos-ink">{row.name}</span>
                  <span className="block truncate text-[12px] text-pos-ink-faint">
                    {sub || "—"}
                  </span>
                </span>
              </span>
            );
            return (
              <tr
                key={row.id}
                className="cursor-pointer border-b border-pos-border/60 transition-colors hover:bg-pos-surface-muted"
                onClick={() => {
                  if (href) {
                    router.push(href);
                  } else {
                    const parts = splitName(row.name);
                    setDraft({
                      ...row,
                      firstName: row.firstName ?? parts.firstName,
                      lastName: row.lastName ?? parts.lastName,
                      loyaltyActive: row.loyaltyActive ?? false,
                      loyaltyCode: row.loyaltyCode ?? "",
                      loyaltyMemberId: row.loyaltyMemberId ?? "",
                    });
                    setOpen(true);
                  }
                }}
              >
                <td className="px-4 py-3">
                  {href ? (
                    <Link href={href} className="block min-w-0" onClick={(event) => event.stopPropagation()}>
                      {nameCell}
                    </Link>
                  ) : (
                    <span className="block min-w-0">{nameCell}</span>
                  )}
                </td>
                {config.columns.map((column) => {
                  const raw = column.render ? column.render(row) : cellValue(row, column.key);
                  if (column.date) {
                    return (
                      <td key={column.key} className="px-4 py-3 text-pos-ink-muted">
                        {prettyDate(raw)}
                      </td>
                    );
                  }
                  if (column.badge) {
                    const tone =
                      column.toneFor?.(row) ??
                      column.tone ??
                      VALUE_TONES[raw.trim().toLowerCase()] ??
                      "stone";
                    return (
                      <td key={column.key} className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${
                            TONE_CLASSES[tone] ?? TONE_CLASSES.stone
                          }`}
                        >
                          {labelize(raw)}
                        </span>
                      </td>
                    );
                  }
                  if (column.mono) {
                    return (
                      <td
                        key={column.key}
                        className="px-4 py-3 font-mono text-[12px] text-pos-ink-muted"
                      >
                        {fix(raw)}
                      </td>
                    );
                  }
                  return (
                    <td key={column.key} className="max-w-[260px] px-4 py-3 text-pos-ink-muted">
                      <span className="line-clamp-2">{fix(raw)}</span>
                    </td>
                  );
                })}
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${
                      STATUS_CLASSES[status.tone] ?? STATUS_CLASSES.slate
                    }`}
                  >
                    {status.label}
                  </span>
                </td>
              </tr>
            );
          })
        )}
      </DataTable>
      <SlideOver
        open={open}
        title={draft.id ? `Edit ${config.singular}` : `New ${config.singular}`}
        onClose={() => setOpen(false)}
        footer={
          <div className="flex gap-2">
            {draft.id ? (
              <button
                type="button"
                className="rounded-xl border border-pos-border px-4 py-2.5 text-sm text-pos-ink hover:bg-pos-surface-muted"
                onClick={async () => {
                  try {
                    await deleteDirectory(config.directory, draft.id!);
                    await refresh();
                    setOpen(false);
                    toast.success("Deleted.");
                  } catch (err) {
                    toast.error(err, "Could not delete");
                  }
                }}
              >
                Delete
              </button>
            ) : null}
            <PrimaryButton
              className="flex-1"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  let payload = draft;
                  if (config.directory === "customers") {
                    const firstName = (draft.firstName ?? "").trim();
                    const lastName = (draft.lastName ?? "").trim();
                    if (!firstName) {
                      toast.error("First name is required.");
                      return;
                    }
                    if (!draft.id) {
                      toast.error("Customer ID is missing.");
                      return;
                    }
                    if (draft.loyaltyActive && !(draft.phone ?? "").trim()) {
                      toast.error("Phone is required for loyalty.");
                      return;
                    }
                    const name = [firstName, lastName].filter(Boolean).join(" ");
                    const loyaltyCode = (draft.loyaltyCode ?? "").trim();
                    payload = { ...draft, firstName, lastName, name, loyaltyCode };

                    const members = await listLoyaltyMembers();
                    const linked = members.find(
                      (member) =>
                        member.id === draft.loyaltyMemberId ||
                        member.customerId === draft.id,
                    );
                    if (draft.loyaltyActive) {
                      const code = loyaltyCode || makeLoyaltyCode();
                      const member = await saveLoyaltyMember({
                        ...(linked ?? {}),
                        id: linked?.id,
                        customerId: draft.id,
                        firstName,
                        lastName,
                        name,
                        phone: (draft.phone ?? "").trim(),
                        email: (draft.email ?? "").trim() || linked?.email || undefined,
                        cardNumber: code,
                        active: draft.active ?? true,
                      });
                      payload = {
                        ...payload,
                        loyaltyActive: true,
                        loyaltyCode: code,
                        loyaltyMemberId: member.id,
                      };
                    } else if (linked) {
                      await saveLoyaltyMember({ ...linked, active: false });
                    }
                  }
                  const saved = await saveDirectory(config.directory, payload);
                  if (draft.id) {
                    setRows(rows.map((row) => (row.id === saved.id ? saved : row)));
                  } else {
                    setRows([saved, ...rows]);
                  }
                  setOpen(false);
                  toast.success(saved.active ? "Saved and live." : "Saved (paused).");
                } catch (err) {
                  toast.error(err, "Could not save");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Save
            </PrimaryButton>
          </div>
        }
      >
        {config.fields.map((field) => {
          const value = cellValue(draft as DirectoryRecord, field.key);
          if (field.kind === "select") {
            return (
              <Field key={field.key} label={field.label}>
                <select
                  className={selectClass}
                  value={value}
                  onChange={(event) => setDraft(setField(draft, field.key, event.target.value))}
                >
                  <option value="">— Choose —</option>
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {labelize(option)}
                    </option>
                  ))}
                </select>
              </Field>
            );
          }
          if (field.kind === "textarea") {
            return (
              <Field key={field.key} label={field.label}>
                <textarea
                  rows={3}
                  className={fieldClass}
                  placeholder={field.placeholder}
                  value={value}
                  onChange={(event) => setDraft(setField(draft, field.key, event.target.value))}
                />
              </Field>
            );
          }
          if (field.kind === "date") {
            return (
              <Field key={field.key} label={field.label}>
                <input
                  type="date"
                  className={fieldClass}
                  value={value}
                  onChange={(event) => setDraft(setField(draft, field.key, event.target.value))}
                />
              </Field>
            );
          }
          if (field.kind === "password") {
            return (
              <Field key={field.key} label={field.label}>
                <input
                  className={fieldClass}
                  type="password"
                  autoComplete="new-password"
                  placeholder={field.placeholder}
                  value={value}
                  onChange={(event) => setDraft(setField(draft, field.key, event.target.value))}
                />
              </Field>
            );
          }
          const suffix = field.suffix ? (
            <span className="shrink-0 text-sm text-pos-ink-faint">{field.suffix}</span>
          ) : null;
          return (
            <Field key={field.key} label={field.label}>
              <div className="flex items-center gap-2">
                <input
                  className={fieldClass}
                  type={field.kind === "number" ? "text" : "text"}
                  inputMode={field.kind === "number" ? "decimal" : "text"}
                  placeholder={field.placeholder}
                  value={value}
                  readOnly={field.readOnly}
                  onChange={(event) => setDraft(setField(draft, field.key, event.target.value))}
                />
                {suffix}
              </div>
            </Field>
          );
        })}
        {config.directory === "customers" ? (
          <>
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
                    onClick={() => setDraft({ ...draft, loyaltyCode: makeLoyaltyCode() })}
                  >
                    Generate
                  </button>
                </div>
              </Field>
            ) : null}
          </>
        ) : null}
        <ToggleField
          label={config.directory === "staff" ? "On roster" : "Active"}
          checked={draft.active ?? true}
          onChange={(active) => setDraft({ ...draft, active })}
        />
      </SlideOver>
    </div>
  );
}