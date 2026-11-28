"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ImagePlus,
  MonitorPlay,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { Card, EmptyRow, PageHeader, TableShell } from "@/components/console/Chrome";
import {
  deleteAd,
  listAds,
  resolveAds,
  saveAd,
  subscribeAds,
  updateAd,
  uploadAdImage,
  type AdDraft,
  type AdResolution,
  type AdTarget,
  type HqAd,
} from "@/lib/hq-ads";

const BLANK: AdDraft = {
  eyebrow: "",
  title: "",
  subtitle: "",
  accent: "#6366f1",
  durationMs: 7000,
  target: "both",
  active: true,
  validFrom: null,
  validTo: null,
  sortOrder: 0,
  sample: false,
};

const inputCls =
  "w-full rounded-xl border border-pos-border bg-pos-surface px-3 py-2 text-sm text-pos-ink outline-none focus:border-pos-primary";
const buttonCls =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-pos-border px-3 py-2 text-sm font-medium text-pos-ink-muted transition hover:border-pos-primary/40 hover:text-pos-ink disabled:cursor-not-allowed disabled:opacity-50";
const primaryCls =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-pos-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

function label(target: AdTarget) {
  return target === "pos" ? "POS till" : target === "price-check" ? "Price check" : "Both screens";
}

function windowLabel(row: HqAd) {
  if (!row.validFrom && !row.validTo) return "Always";
  return `${row.validFrom ?? "From start"} → ${row.validTo ?? "No end"}`;
}

function statusLabel(row: HqAd) {
  if (!row.active) return "Paused";
  const today = new Date().toISOString().slice(0, 10);
  if (row.validTo && row.validTo < today) return "Expired";
  if (row.validFrom && row.validFrom > today) return "Scheduled";
  return "Live";
}

function Preview({ resolution }: { resolution: AdResolution | null }) {
  const ad = resolution?.ads[0];
  return (
    <div
      className="relative min-h-[220px] overflow-hidden rounded-[20px] p-6 text-white"
      style={{
        background: ad
          ? `linear-gradient(135deg, ${ad.accent}, #0f172a)`
          : "linear-gradient(135deg, #6366f1, #0f172a)",
      }}
    >
      {ad?.imageUrl ? (
        // HQ image URLs are server-generated paths; plain img keeps the preview simple.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={ad.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
      ) : null}
      <div className="relative flex h-full min-h-[168px] flex-col justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
            {ad?.eyebrow || "Live preview"}
          </p>
          <h3 className="mt-3 text-2xl font-semibold">
            {ad?.title || "No ad resolved"}
          </h3>
          <p className="mt-2 max-w-lg text-sm text-white/85">
            {ad?.subtitle || "Create and activate an ad, or rely on the built-in samples."}
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-white/40 px-3 py-1">
            {resolution?.source === "hq" ? "HQ ads" : "Built-in samples"}
          </span>
          <span className="rounded-full border border-white/40 px-3 py-1">
            {resolution?.ads.length ?? 0} in rotation
          </span>
          {ad?.sample ? (
            <span className="rounded-full border border-white/40 px-3 py-1">Sample</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function AdScreenManager() {
  const [ads, setAds] = useState<HqAd[] | null>(null);
  const [draft, setDraft] = useState<AdDraft>({ ...BLANK });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewScreen, setPreviewScreen] = useState<"pos" | "price-check">("pos");
  const [resolution, setResolution] = useState<AdResolution | null>(null);
  const [live, setLive] = useState(false);

  const refresh = useCallback(() => {
    listAds()
      .then(setAds)
      .catch((err) => {
        toast.error(err, "Could not load ads");
        setAds([]);
      });
  }, []);

  const refreshPreview = useCallback((screen: "pos" | "price-check") => {
    resolveAds(screen)
      .then(setResolution)
      .catch(() => setResolution(null));
  }, []);

  useEffect(() => {
    refresh();
    const close = subscribeAds(
      () => {
        setLive(true);
        refresh();
      },
      () => setLive(false),
    );
    return close;
  }, [refresh]);

  useEffect(() => {
    refreshPreview(previewScreen);
  }, [previewScreen, refreshPreview, ads]);

  const seconds = useMemo(() => Math.round((draft.durationMs ?? 7000) / 1000), [draft.durationMs]);

  function set<K extends keyof AdDraft>(key: K, value: AdDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function startEdit(row: HqAd) {
    setEditingId(row.id);
    setDraft({
      eyebrow: row.eyebrow,
      title: row.title,
      subtitle: row.subtitle,
      accent: row.accent,
      durationMs: row.durationMs,
      target: row.target,
      active: row.active,
      validFrom: row.validFrom,
      validTo: row.validTo,
      sortOrder: row.sortOrder,
      sample: row.sample,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft({ ...BLANK });
  }

  async function save() {
    if (!draft.title.trim()) {
      toast.error("Give the ad a title first.");
      return;
    }
    setBusy(true);
    try {
      const body: AdDraft = {
        ...draft,
        title: draft.title.trim(),
        eyebrow: draft.eyebrow.trim(),
        subtitle: draft.subtitle.trim(),
        accent: draft.accent.trim() || "#6366f1",
        durationMs: Math.max(2000, Math.min(60000, seconds * 1000)),
      };
      if (editingId) await updateAd(editingId, body);
      else await saveAd(body);
      cancelEdit();
      refresh();
      refreshPreview(previewScreen);
      toast.success(editingId ? "Ad updated" : "Ad created");
    } catch (err) {
      toast.error(err, "Could not save the ad");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this ad from the rotation?")) return;
    try {
      await deleteAd(id);
      if (editingId === id) cancelEdit();
      refresh();
      refreshPreview(previewScreen);
      toast.success("Ad removed");
    } catch (err) {
      toast.error(err, "Could not remove the ad");
    }
  }

  async function toggle(row: HqAd) {
    try {
      await updateAd(row.id, {
        eyebrow: row.eyebrow,
        title: row.title,
        subtitle: row.subtitle,
        accent: row.accent,
        durationMs: row.durationMs,
        target: row.target,
        active: !row.active,
        validFrom: row.validFrom,
        validTo: row.validTo,
        sortOrder: row.sortOrder,
        sample: row.sample,
      });
      refresh();
      refreshPreview(previewScreen);
    } catch (err) {
      toast.error(err, "Could not update the ad");
    }
  }

  async function upload(id: string, file: File | undefined) {
    if (!file) return;
    setUploadingId(id);
    try {
      await uploadAdImage(id, file);
      refresh();
      refreshPreview(previewScreen);
      toast.success("Ad image uploaded");
    } catch (err) {
      toast.error(err, "Could not upload the image");
    } finally {
      setUploadingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="Settings · Ad screen"
        title="Ad screen"
        copy="One ad library for the POS idle screen and Price Check. Upload artwork, schedule it, pause it, and see exactly what each screen resolves right now."
        action={
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
              live
                ? "bg-emerald-50 text-emerald-700"
                : "bg-pos-bg text-pos-ink-muted"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-pos-ink-faint"}`} />
            {live ? "Live" : "Refreshing on load"}
          </span>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card
          title={editingId ? "Edit ad" : "New ad"}
          subtitle="Text stays readable even when an image fails to load."
        >
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                Eyebrow
              </span>
              <input
                className={inputCls}
                value={draft.eyebrow}
                placeholder="e.g. This week"
                onChange={(event) => set("eyebrow", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                Title
              </span>
              <input
                className={inputCls}
                value={draft.title}
                placeholder="e.g. Ask about loyalty points"
                onChange={(event) => set("title", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                Subtitle
              </span>
              <textarea
                className={inputCls}
                rows={3}
                value={draft.subtitle}
                placeholder="Short supporting line"
                onChange={(event) => set("subtitle", event.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Accent
                </span>
                <input
                  type="color"
                  className="h-10 w-full rounded-xl border border-pos-border bg-pos-surface p-1"
                  value={/^#[0-9a-fA-F]{6}$/.test(draft.accent) ? draft.accent : "#6366f1"}
                  onChange={(event) => set("accent", event.target.value)}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Seconds
                </span>
                <input
                  type="number"
                  min={2}
                  max={60}
                  className={inputCls}
                  value={seconds}
                  onChange={(event) => set("durationMs", Number(event.target.value) * 1000)}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Screens
                </span>
                <select
                  className={inputCls}
                  value={draft.target}
                  onChange={(event) => set("target", event.target.value as AdTarget)}
                >
                  <option value="both">Both screens</option>
                  <option value="pos">POS till only</option>
                  <option value="price-check">Price check only</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Priority
                </span>
                <input
                  type="number"
                  min={-999}
                  max={999}
                  className={inputCls}
                  value={draft.sortOrder}
                  onChange={(event) => set("sortOrder", Number(event.target.value))}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Starts
                </span>
                <input
                  type="date"
                  className={inputCls}
                  value={draft.validFrom ?? ""}
                  onChange={(event) => set("validFrom", event.target.value || null)}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-pos-ink-muted">
                  Ends
                </span>
                <input
                  type="date"
                  className={inputCls}
                  value={draft.validTo ?? ""}
                  onChange={(event) => set("validTo", event.target.value || null)}
                />
              </label>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-pos-border px-3 py-2 text-sm">
              <span>
                <span className="block font-medium text-pos-ink">Active</span>
                <span className="block text-xs text-pos-ink-muted">Included in live rotation</span>
              </span>
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => set("active", event.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-pos-border px-3 py-2 text-sm">
              <span>
                <span className="block font-medium text-pos-ink">Show sample badge</span>
                <span className="block text-xs text-pos-ink-muted">For illustrative content</span>
              </span>
              <input
                type="checkbox"
                checked={draft.sample}
                onChange={(event) => set("sample", event.target.checked)}
              />
            </label>
            <div className="flex gap-2">
              <button className={primaryCls} onClick={() => void save()} disabled={busy}>
                <Check size={16} /> {editingId ? "Save changes" : "Add ad"}
              </button>
              {editingId ? (
                <button className={buttonCls} onClick={cancelEdit}>
                  Cancel
                </button>
              ) : null}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card
            title="Resolved now"
            subtitle="This is what the selected screen receives from /api/ads/resolve."
            action={
              <div className="flex items-center gap-2">
                <select
                  className={inputCls + " w-auto"}
                  value={previewScreen}
                  onChange={(event) =>
                    setPreviewScreen(event.target.value as "pos" | "price-check")
                  }
                >
                  <option value="pos">POS till</option>
                  <option value="price-check">Price check</option>
                </select>
                <button
                  className={buttonCls}
                  aria-label="Refresh preview"
                  onClick={() => refreshPreview(previewScreen)}
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            }
          >
            <Preview resolution={resolution} />
          </Card>

          <TableShell
            columns={["Ad", "Screens", "Window", "Status", "Actions"]}
            minWidth={720}
          >
            {!ads ? (
              <EmptyRow colSpan={5} message="Loading ads…" />
            ) : ads.length === 0 ? (
              <EmptyRow
                colSpan={5}
                message="No HQ ads yet. Screens are showing built-in samples until you add one."
              />
            ) : (
              ads.map((row) => (
                <tr key={row.id} className="border-b border-pos-border last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {row.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.imageUrl}
                          alt=""
                          className="h-10 w-14 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span
                          className="h-10 w-14 shrink-0 rounded-lg"
                          style={{ background: row.accent }}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-pos-ink">{row.title}</p>
                        <p className="truncate text-xs text-pos-ink-muted">
                          {row.eyebrow || "No eyebrow"} · {row.durationMs / 1000}s
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-pos-ink-muted">{label(row.target)}</td>
                  <td className="px-4 py-3 text-pos-ink-muted">{windowLabel(row)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        statusLabel(row) === "Live"
                          ? "bg-emerald-50 text-emerald-700"
                          : statusLabel(row) === "Paused"
                            ? "bg-slate-100 text-slate-600"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {statusLabel(row)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        className={buttonCls}
                        onClick={() => startEdit(row)}
                        aria-label={`Edit ${row.title}`}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      <button
                        className={buttonCls}
                        onClick={() => void toggle(row)}
                        aria-label={row.active ? `Pause ${row.title}` : `Activate ${row.title}`}
                      >
                        {row.active ? <Pause size={14} /> : <Play size={14} />}
                        {row.active ? "Pause" : "Activate"}
                      </button>
                      <label
                        className={`${buttonCls} cursor-pointer`}
                        title="Upload replacement artwork"
                      >
                        <ImagePlus size={14} />
                        {uploadingId === row.id ? "Uploading…" : "Image"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/gif,image/webp"
                          className="hidden"
                          onChange={(event) => {
                            void upload(row.id, event.target.files?.[0]);
                            event.target.value = "";
                          }}
                        />
                      </label>
                      <button
                        className={buttonCls}
                        onClick={() => void remove(row.id)}
                        aria-label={`Delete ${row.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </TableShell>

          <Card title="How screens receive ads">
            <p className="text-sm leading-relaxed text-pos-ink-muted">
              Both screens call <code className="rounded bg-pos-bg px-1.5 py-0.5">/api/ads/resolve</code>{" "}
              on start and then follow <code className="rounded bg-pos-bg px-1.5 py-0.5">/api/ads/stream</code>{" "}
              for live changes. HQ ads replace the built-in samples as soon as one is eligible.
              Paused, expired and future-dated ads are never sent to a screen.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
