"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { useLiveDirectoryRows } from "@/lib/live-directory-rows";
import { saveDirectory, type DirectoryRecord } from "@/lib/hq-directory";
import {
  csvCell,
  downloadTextFile,
  normalizeHeader,
  parseCsv,
} from "@/lib/import-products";
import { toast } from "@/lib/toast";
import {
  DataTable,
  PrimaryButton,
  SetupHeader,
  SetupStat,
  fieldClass,
  secondaryButtonClass,
} from "../SetupChrome";

const KICKER = "Workspace · Vendors";

type VendorFieldKey =
  | "name"
  | "phone"
  | "email"
  | "address"
  | "category"
  | "terms"
  | "note";

const VENDOR_FIELDS: Array<{
  key: VendorFieldKey;
  label: string;
  aliases: string[];
}> = [
  {
    key: "name",
    label: "Vendor name",
    aliases: ["name", "vendor", "vendor name", "supplier", "supplier name", "company", "company name", "business", "business name"],
  },
  {
    key: "phone",
    label: "Phone",
    aliases: ["phone", "phone number", "mobile", "mobile number", "tel", "telephone", "contact", "contact number", "whatsapp"],
  },
  {
    key: "email",
    label: "Email",
    aliases: ["email", "email address", "e mail", "mail"],
  },
  {
    key: "address",
    label: "Address",
    aliases: ["address", "location", "street", "city", "office address", "postal address"],
  },
  {
    key: "category",
    label: "Category",
    aliases: ["category", "group", "vendor group", "supplier group", "type", "segment"],
  },
  {
    key: "terms",
    label: "Payment terms",
    aliases: ["payment terms", "payment term", "terms", "credit terms", "credit", "terms of payment"],
  },
  {
    key: "note",
    label: "Note",
    aliases: ["note", "notes", "remark", "remarks", "comment", "comments", "description"],
  },
];

const TEMPLATE_HEADERS = VENDOR_FIELDS.map((field) => field.label);

function buildTemplate() {
  const rows = [
    ["Lagos Beverages Ltd", "+234 801 234 5678", "orders@lagosbev.example", "12 Marina Road, Lagos", "Beverages", "Net 30", "Delivers Tuesdays"],
    ["Kano Packaging Co", "+234 802 987 6543", "sales@kanopack.example", "Plot 7 Bompai Road, Kano", "Packaging", "Cash on delivery", "Cartons and labels"],
    ["Fresh Foods Depot", "+234 803 555 1212", "hello@freshfoods.example", "24 Aminu Kano Crescent, Abuja", "Fresh produce", "Net 14", ""],
  ];
  return [
    TEMPLATE_HEADERS.map(csvCell).join(","),
    ...rows.map((row) => row.map(csvCell).join(",")),
  ].join("\n");
}

type VendorRow = {
  index: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  category: string;
  terms: string;
  note: string;
  errors: string[];
};

type ParsedVendors = {
  headers: string[];
  mapping: Partial<Record<VendorFieldKey, number>>;
  unknownHeaders: string[];
  rows: VendorRow[];
  parsed: boolean;
  notice?: string;
};

function parseVendorCsv(text: string): ParsedVendors {
  const table = parseCsv(text);
  if (!table.length) {
    return {
      headers: [],
      mapping: {},
      unknownHeaders: [],
      rows: [],
      parsed: false,
      notice: "Paste CSV rows or choose a file to begin.",
    };
  }

  const headers = table[0].map((header) => header.trim());
  const mapping: Partial<Record<VendorFieldKey, number>> = {};
  const unknownHeaders: string[] = [];

  headers.forEach((header, index) => {
    const norm = normalizeHeader(header);
    if (!norm) return;
    const field = VENDOR_FIELDS.find((entry) => entry.aliases.includes(norm));
    if (field && mapping[field.key] === undefined) {
      mapping[field.key] = index;
    } else {
      unknownHeaders.push(header);
    }
  });

  if (mapping.name === undefined) {
    return {
      headers,
      mapping,
      unknownHeaders,
      rows: [],
      parsed: false,
      notice: "No vendor name column found. Add a column headed “Vendor name” or “Name”.",
    };
  }

  const seen = new Set<string>();
  const rows: VendorRow[] = table.slice(1).map((cells, offset) => {
    const value = (key: VendorFieldKey) => {
      const column = mapping[key];
      return column === undefined ? "" : (cells[column] ?? "").trim();
    };
    const name = value("name");
    const errors: string[] = [];
    if (!name) errors.push("Missing vendor name");
    const key = name.toLowerCase();
    if (name && seen.has(key)) errors.push("Duplicate vendor in file");
    if (name) seen.add(key);
    return {
      index: offset + 2,
      name,
      phone: value("phone"),
      email: value("email"),
      address: value("address"),
      category: value("category"),
      terms: value("terms"),
      note: value("note"),
      errors,
    };
  });

  return {
    headers,
    mapping,
    unknownHeaders,
    rows,
    parsed: rows.length > 0,
    notice: rows.length === 0 ? "The file has headers but no data rows." : undefined,
  };
}

const statusPill =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold";

export function VendorImportManager() {
  const { rows: vendors, setRows } = useLiveDirectoryRows("vendors");
  const [step, setStep] = useState<"source" | "review" | "done">("source");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<"update" | "skip">("update");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    updated: number;
    skipped: Array<{ name: string; reason: string }>;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseVendorCsv(text), [text]);

  const existingByName = useMemo(() => {
    const map = new Map<string, DirectoryRecord>();
    for (const vendor of vendors) {
      map.set(vendor.name.trim().toLowerCase(), vendor);
    }
    return map;
  }, [vendors]);

  const plan = useMemo(() => {
    if (!parsed.parsed) return null;
    const included: VendorRow[] = [];
    const skipped: Array<{ name: string; reason: string }> = [];
    for (const row of parsed.rows) {
      if (row.errors.length > 0) {
        skipped.push({ name: row.name || `Row ${row.index}`, reason: row.errors[0] });
        continue;
      }
      if (duplicateMode === "skip" && existingByName.has(row.name.trim().toLowerCase())) {
        skipped.push({ name: row.name, reason: "Already exists" });
        continue;
      }
      included.push(row);
    }
    return { included, skipped };
  }, [parsed, duplicateMode, existingByName]);

  const summary = useMemo(() => {
    const total = parsed.rows.length;
    const errors = parsed.rows.filter((row) => row.errors.length > 0).length;
    const readyRows = parsed.rows.filter((row) => row.errors.length === 0);
    const updates = readyRows.filter((row) =>
      existingByName.has(row.name.trim().toLowerCase()),
    ).length;
    return {
      total,
      errors,
      ready: readyRows.length,
      created: readyRows.length - updates,
      updates,
    };
  }, [parsed.rows, existingByName]);

  const matchedHeaders = VENDOR_FIELDS.filter(
    (field) => parsed.mapping[field.key] !== undefined,
  );

  function readFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result ?? ""));
      setFileName(file.name || null);
      setResult(null);
      setStep("source");
    };
    reader.readAsText(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) readFile(file);
  }

  function resetAll() {
    setStep("source");
    setResult(null);
    setText("");
    setFileName(null);
  }

  function gotoReview() {
    if (!parsed.parsed || !parsed.rows.length) {
      toast.error(parsed.notice ?? "Add some vendor rows first.");
      return;
    }
    setStep("review");
  }

  async function handleImport() {
    if (!plan || !plan.included.length) return;
    setBusy(true);
    let created = 0;
    let updated = 0;
    const skipped = [...plan.skipped];
    try {
      for (const row of plan.included) {
        const existing = existingByName.get(row.name.trim().toLowerCase());
        try {
          const payload: Partial<DirectoryRecord> = {
            ...(existing ?? {}),
            name: row.name,
            phone: row.phone || existing?.phone || "",
            email: row.email || existing?.email || "",
            address: row.address || existing?.address || "",
            note: row.note || existing?.note || "",
            active: existing?.active ?? true,
            extra: {
              ...(existing?.extra ?? {}),
              ...(row.category ? { category: row.category } : {}),
              ...(row.terms ? { terms: row.terms } : {}),
            },
          };
          const saved = await saveDirectory("vendors", payload);
          setRows((current) => {
            const exists = current.some((entry) => entry.id === saved.id);
            return exists
              ? current.map((entry) => (entry.id === saved.id ? saved : entry))
              : [saved, ...current];
          });
          if (existing) updated += 1;
          else created += 1;
        } catch (err) {
          skipped.push({
            name: row.name,
            reason: err instanceof Error ? err.message : "Could not save vendor",
          });
        }
      }
      setResult({ created, updated, skipped });
      setStep("done");
      if (created + updated > 0) {
        toast.success(
          `Imported ${created} new and updated ${updated} vendor${updated === 1 ? "" : "s"}.`,
        );
      } else {
        toast.error("No vendors were imported.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <SetupHeader
        kicker={KICKER}
        title="Import vendors"
        copy="Bulk-load vendor names, contacts, categories, and payment terms from a CSV. Columns are matched by header name, duplicates can be updated in place, and visiting the list shows the result immediately."
        action={
          <PrimaryButton
            onClick={() => downloadTextFile("vendors-import-template.csv", buildTemplate())}
          >
            <Download size={16} />
            Download template
          </PrimaryButton>
        }
      />

      {step === "source" ? (
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-3">
            {[
              { step: "1", title: "Upload CSV", copy: "Drop a file or paste rows." },
              { step: "2", title: "Review columns", copy: "Check mapping and duplicates." },
              { step: "3", title: "Import", copy: "Create or update vendors live." },
            ].map((item, index) => (
              <div
                key={item.step}
                className={`flex items-start gap-3 rounded-[20px] border px-4 py-4 ${
                  index === 0
                    ? "border-pos-primary/40 bg-pos-primary/5"
                    : "border-pos-border bg-pos-surface"
                }`}
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${
                    index === 0
                      ? "bg-pos-primary text-white"
                      : "bg-pos-surface-muted text-pos-ink-muted"
                  }`}
                >
                  {item.step}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-pos-ink">{item.title}</p>
                  <p className="mt-0.5 text-[12px] text-pos-ink-muted">{item.copy}</p>
                </div>
              </div>
            ))}
          </section>

          <section className="rounded-[24px] bg-pos-surface p-6 shadow-pos-md">
            <div
              className={`grid place-items-center gap-3 rounded-[20px] border border-dashed px-6 py-10 text-center transition ${
                dragOver
                  ? "border-pos-primary bg-pos-primary/5"
                  : "border-pos-border bg-pos-surface-muted/60"
              }`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <span className="grid size-14 place-items-center rounded-[18px] bg-pos-primary/10 text-pos-primary">
                <Upload size={24} />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-pos-ink">Drop your vendor CSV here</p>
                <p className="mt-1 text-[13px] text-pos-ink-muted">
                  or{" "}
                  <button
                    type="button"
                    className="font-semibold text-pos-primary hover:underline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    browse files
                  </button>{" "}
                  · .csv, .tsv or .txt
                </p>
              </div>
              {fileName ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-pos-surface px-3.5 py-1.5 text-[12px] font-medium text-pos-ink">
                  <FileText size={14} className="text-pos-primary" />
                  {fileName}
                  <button
                    type="button"
                    aria-label="Remove file"
                    className="text-pos-ink-faint hover:text-pos-danger"
                    onClick={() => {
                      setText("");
                      setFileName(null);
                    }}
                  >
                    <XCircle size={14} />
                  </button>
                </span>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) readFile(file);
                  event.target.value = "";
                }}
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {VENDOR_FIELDS.map((field) => {
                const matched = parsed.mapping[field.key] !== undefined;
                return (
                  <span
                    key={field.key}
                    className={`${statusPill} ${
                      matched
                        ? "bg-pos-success/10 text-pos-success"
                        : "bg-pos-surface-muted text-pos-ink-faint"
                    }`}
                    title={field.aliases.join(", ")}
                  >
                    {matched ? <CheckCircle2 size={12} /> : <ClipboardList size={12} />}
                    {field.label}
                  </span>
                );
              })}
            </div>
          </section>

          <section className="rounded-[24px] bg-pos-surface p-6 shadow-pos-md">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-pos-ink">Your CSV data</h2>
                <p className="mt-0.5 text-[13px] text-pos-ink-muted">
                  The first row must be column headers. Name is required; the rest are optional.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => downloadTextFile("vendors-import-template.csv", buildTemplate())}
                >
                  <Download size={15} />
                  Template
                </button>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => {
                    setText(buildTemplate());
                    setFileName(null);
                  }}
                >
                  <Sparkles size={15} />
                  Load sample
                </button>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => {
                    setText("");
                    setFileName(null);
                  }}
                >
                  <Trash2 size={15} />
                  Clear
                </button>
              </div>
            </div>
            <textarea
              className={`${fieldClass} min-h-[240px] font-mono text-[12px] leading-relaxed`}
              placeholder={`Vendor name,Phone,Email,Address,Category,Payment terms,Note\nLagos Beverages Ltd,+234 801 234 5678,orders@example.com,"12 Marina Road, Lagos",Beverages,Net 30,Delivers Tuesdays`}
              value={text}
              spellCheck={false}
              onChange={(event) => {
                setText(event.target.value);
                setFileName(null);
                setResult(null);
              }}
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {parsed.parsed ? (
                <span className={`${statusPill} bg-pos-success/10 text-pos-success`}>
                  <CheckCircle2 size={13} />
                  {summary.total} vendor row{summary.total === 1 ? "" : "s"} detected
                </span>
              ) : null}
              {summary.errors > 0 ? (
                <span className={`${statusPill} bg-pos-warning/10 text-pos-warning`}>
                  <AlertTriangle size={13} />
                  {summary.errors} with errors
                </span>
              ) : null}
              {parsed.unknownHeaders.length > 0 ? (
                <span
                  className={`${statusPill} bg-pos-warning/10 text-pos-warning`}
                  title={parsed.unknownHeaders.join(", ")}
                >
                  <AlertTriangle size={13} />
                  {parsed.unknownHeaders.length} unrecognised column
                  {parsed.unknownHeaders.length === 1 ? "" : "s"}
                </span>
              ) : null}
              {matchedHeaders.length > 0 ? (
                <span className={`${statusPill} bg-pos-surface-muted text-pos-ink-faint`}>
                  {matchedHeaders.length} column{matchedHeaders.length === 1 ? "" : "s"} matched
                </span>
              ) : null}
            </div>

            {parsed.notice ? (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-pos-warning/10 px-3 py-2 text-[12px] text-pos-warning">
                <AlertTriangle size={13} />
                {parsed.notice}
              </p>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-pos-border/60 pt-4">
              <Link href="/setup/vendor" className={secondaryButtonClass}>
                Back to vendor list
              </Link>
              <PrimaryButton
                onClick={gotoReview}
                disabled={busy || !parsed.parsed || !parsed.rows.length}
              >
                Review import
                <ArrowRight size={16} />
              </PrimaryButton>
            </div>
          </section>
        </div>
      ) : null}

      {step === "review" ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-pos-ink-muted hover:text-pos-ink"
              onClick={() => setStep("source")}
            >
              <ArrowLeft size={15} />
              Back to edit
            </button>
            <span className="text-[12px] text-pos-ink-faint">
              {fileName ? fileName : "Pasted data"} · {summary.total} rows
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <SetupStat label="Total rows" value={String(summary.total)} />
            <SetupStat label="Ready" value={String(summary.ready)} tone="accent" />
            <SetupStat
              label="With errors"
              value={String(summary.errors)}
              hint={summary.errors ? "Will be skipped" : "None"}
            />
            <SetupStat label="New" value={String(summary.created)} tone="inverse" />
            <SetupStat label="Update" value={String(summary.updates)} tone="inverse" />
          </div>

          <section className="rounded-[24px] bg-pos-surface p-5 shadow-pos-md">
            <h2 className="text-[15px] font-semibold text-pos-ink">Import options</h2>
            <p className="mb-3 mt-0.5 text-[13px] text-pos-ink-muted">
              Vendor names are matched case-insensitively against your existing list.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDuplicateMode("update")}
                className={`flex-1 rounded-2xl border px-3.5 py-2.5 text-left text-[13px] transition ${
                  duplicateMode === "update"
                    ? "border-pos-primary bg-pos-primary/5 text-pos-ink"
                    : "border-pos-border bg-pos-surface-muted text-pos-ink-muted"
                }`}
              >
                <span className="block font-semibold text-pos-ink">Update existing</span>
                <span className="text-[12px] text-pos-ink-faint">
                  Matching names keep their ID and refresh contact details
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDuplicateMode("skip")}
                className={`flex-1 rounded-2xl border px-3.5 py-2.5 text-left text-[13px] transition ${
                  duplicateMode === "skip"
                    ? "border-pos-primary bg-pos-primary/5 text-pos-ink"
                    : "border-pos-border bg-pos-surface-muted text-pos-ink-muted"
                }`}
              >
                <span className="block font-semibold text-pos-ink">Skip existing</span>
                <span className="text-[12px] text-pos-ink-faint">
                  Only brand-new vendors are added
                </span>
              </button>
            </div>
          </section>

          <DataTable
            columns={["Row", "Vendor", "Contact", "Category", "Terms", "Status"]}
            toolbar={
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px] text-pos-ink-faint">
                  {plan?.included.length ?? 0} vendors ready to import
                </p>
                <span className={`${statusPill} bg-pos-surface-muted text-pos-ink-faint`}>
                  {duplicateMode === "update" ? "Update existing" : "Skip existing"}
                </span>
              </div>
            }
          >
            {parsed.rows.map((row) => {
              const exists = existingByName.has(row.name.trim().toLowerCase());
              const hasErrors = row.errors.length > 0;
              const willSkip = hasErrors || (duplicateMode === "skip" && exists);
              return (
                <tr key={row.index} className={hasErrors ? "bg-pos-danger/[0.04]" : undefined}>
                  <td className="px-4 py-3 text-[12px] tabular-nums text-pos-ink-faint">
                    #{row.index}
                  </td>
                  <td className="max-w-[240px] px-4 py-3">
                    <p className="truncate text-[13px] font-medium text-pos-ink">
                      {row.name || "—"}
                    </p>
                    <p className="truncate text-[11px] text-pos-ink-faint">
                      {row.address || " "}
                    </p>
                    {hasErrors ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {row.errors.map((error) => (
                          <span
                            key={error}
                            className="rounded-full bg-pos-danger/10 px-2 py-0.5 text-[10px] font-medium text-pos-danger"
                          >
                            {error}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-pos-ink-muted">
                    <span className="block truncate">{row.phone || "—"}</span>
                    <span className="block truncate text-[11px] text-pos-ink-faint">
                      {row.email || " "}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-pos-ink-muted">
                    {row.category || "—"}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-pos-ink-muted">
                    {row.terms || "—"}
                  </td>
                  <td className="px-4 py-3">
                    {hasErrors ? (
                      <span className={`${statusPill} bg-pos-danger/10 text-pos-danger`}>
                        <XCircle size={13} />
                        Errors
                      </span>
                    ) : willSkip ? (
                      <span className={`${statusPill} bg-pos-surface-muted text-pos-ink-muted`}>
                        <ClipboardList size={13} />
                        Skip
                      </span>
                    ) : exists ? (
                      <span className={`${statusPill} bg-pos-primary/10 text-pos-primary`}>
                        <FileSpreadsheet size={13} />
                        Update
                      </span>
                    ) : (
                      <span className={`${statusPill} bg-pos-success/10 text-pos-success`}>
                        <CheckCircle2 size={13} />
                        New
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </DataTable>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-pos-ink-muted">
              <strong className="font-semibold text-pos-ink">
                {plan?.included.length ?? 0}
              </strong>{" "}
              vendors will be sent
              {duplicateMode === "skip" ? " (existing vendors are kept untouched)" : ""}.
            </p>
            <PrimaryButton disabled={busy || !plan?.included.length} onClick={handleImport}>
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Upload size={16} />
              )}
              Import {plan?.included.length ?? 0} vendors
            </PrimaryButton>
          </div>
        </div>
      ) : null}

      {step === "done" ? (
        <div className="space-y-5">
          <section className="overflow-hidden rounded-[24px] bg-pos-surface shadow-pos-md">
            <div className="border-b border-pos-border/60 bg-pos-success/[0.06] px-6 py-8 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-pos-success/10 text-pos-success">
                <CheckCircle2 size={28} />
              </span>
              <h2 className="mt-3 text-[22px] font-semibold tracking-tight text-pos-ink">
                Import complete
              </h2>
              <p className="mt-1 text-[14px] text-pos-ink-muted">
                {result?.created ?? 0} new vendors added · {result?.updated ?? 0} existing
                vendors updated
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 px-6 py-6">
              <div className="rounded-[18px] bg-pos-surface-muted/60 px-5 py-4">
                <p className="text-[12px] font-medium uppercase tracking-wide text-pos-ink-faint">
                  Created
                </p>
                <p className="mt-1 text-[26px] font-semibold leading-none tabular-nums text-pos-success">
                  {result?.created ?? 0}
                </p>
              </div>
              <div className="rounded-[18px] bg-pos-surface-muted/60 px-5 py-4">
                <p className="text-[12px] font-medium uppercase tracking-wide text-pos-ink-faint">
                  Updated
                </p>
                <p className="mt-1 text-[26px] font-semibold leading-none tabular-nums text-pos-primary">
                  {result?.updated ?? 0}
                </p>
              </div>
            </div>
            {result?.skipped.length ? (
              <div className="border-t border-pos-border/60 px-6 py-5">
                <p className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-pos-ink">
                  <AlertTriangle size={15} className="text-pos-warning" />
                  Skipped {result.skipped.length} row{result.skipped.length === 1 ? "" : "s"}
                </p>
                <div className="max-h-52 overflow-y-auto rounded-2xl border border-pos-border/60">
                  <table className="w-full text-left text-[13px]">
                    <tbody className="divide-y divide-pos-border/45">
                      {result.skipped.map((entry, index) => (
                        <tr key={`${entry.name}-${index}`}>
                          <td className="px-4 py-2.5 text-pos-ink">{entry.name}</td>
                          <td className="w-48 px-4 py-2.5 text-[12px] text-pos-ink-faint">
                            {entry.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Link href="/setup/vendor" className={secondaryButtonClass}>
              View all vendors
            </Link>
            <PrimaryButton onClick={resetAll}>
              <Download size={16} />
              Import another file
            </PrimaryButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
