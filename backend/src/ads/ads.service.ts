import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { concat, defer, type Observable, Subject } from "rxjs";
import { ConsoleService } from "../console/console.service";
import {
  readAds,
  readAdImage,
  removeAdImage,
  storeAdImage,
  validateAdImage,
  writeAds,
} from "./ads.storage";
import {
  isAdTarget,
  isDisplayScreen,
  type AdRecord,
  type AdResolution,
  type AdsEvent,
  type AdTarget,
  type DisplayScreen,
  type PublicAd,
} from "./ads.types";

export type AdInput = {
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  accent?: string;
  durationMs?: number | string;
  target?: AdTarget;
  active?: boolean;
  validFrom?: string | null;
  validTo?: string | null;
  sortOrder?: number | string;
  sample?: boolean;
};

const FALLBACK_SEED = [
  {
    id: "fallback-loyalty",
    eyebrow: "Loyalty example",
    title: "Ask about loyalty points",
    subtitle: "Sample message only — check at the till for current loyalty terms.",
    accent: "#ec4899",
  },
  {
    id: "fallback-offer",
    eyebrow: "Offer example",
    title: "Sample offer: buy two, save 15%",
    subtitle: "Illustrative only — not a store-backed discount.",
    accent: "#7c3aed",
  },
  {
    id: "fallback-new",
    eyebrow: "New arrivals example",
    title: "Sample: new arrivals on the shelf",
    subtitle: "Illustrative only — nothing here reflects live stock.",
    accent: "#0891b2",
  },
  {
    id: "fallback-help",
    eyebrow: "Help example",
    title: "Need help finding something?",
    subtitle: "Ask a team member. Opening hours are not shown on this screen.",
    accent: "#d97706",
  },
] as const;

function text(value: unknown, label: string, max: number, fallback = ""): string {
  const next = typeof value === "string" ? value.trim() : "";
  if (next.length > max) throw new BadRequestException(`${label} must be ${max} characters or fewer.`);
  return next || fallback;
}

function integer(value: unknown, label: string, min: number, max: number, fallback: number): number {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new BadRequestException(`${label} must be a whole number between ${min} and ${max}.`);
  }
  return parsed;
}

function dateField(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  const next = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || Number.isNaN(Date.parse(`${next}T00:00:00Z`))) {
    throw new BadRequestException(`${label} must be a valid YYYY-MM-DD date.`);
  }
  return next;
}

@Injectable()
export class AdsService {
  private readonly events = new Subject<AdsEvent>();

  constructor(private readonly console: ConsoleService) {}

  async authorize(token: string) {
    await this.console.me(token || "");
  }

  private toPublic(row: AdRecord): PublicAd {
    return {
      id: row.id,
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
      imageUrl: row.storedName
        ? `/api/ads/image/${encodeURIComponent(row.id)}`
        : null,
      source: "hq",
    };
  }

  private publish(rows: AdRecord[]) {
    this.events.next({
      type: "ads",
      ads: rows.map((row) => this.toPublic(row)),
      at: new Date().toISOString(),
    });
  }

  stream(): Observable<AdsEvent> {
    return concat(
      defer(async () => {
        const rows = await readAds();
        return {
          type: "ads" as const,
          ads: rows.map((row) => this.toPublic(row)),
          at: new Date().toISOString(),
        };
      }),
      this.events.asObservable(),
    );
  }

  async list(): Promise<PublicAd[]> {
    return (await readAds()).map((row) => this.toPublic(row));
  }

  async save(input: AdInput, token: string): Promise<PublicAd> {
    await this.authorize(token);
    const rows = await readAds();
    const existing = input.id ? rows.find((row) => row.id === input.id) : undefined;
    if (input.id && !existing) throw new NotFoundException("Ad not found");

    const title = text(input.title, "Title", 120, existing?.title ?? "");
    if (!title) throw new BadRequestException("Title is required.");
    const target = input.target ?? existing?.target ?? "both";
    if (!isAdTarget(target)) throw new BadRequestException("Choose POS, Price check or Both.");
    const accent = text(input.accent, "Accent colour", 20, existing?.accent ?? "#6366f1");
    if (!/^#[0-9a-fA-F]{6}$/.test(accent)) {
      throw new BadRequestException("Accent must be a hex colour such as #6366f1.");
    }
    const validFrom = dateField(input.validFrom, "Starts");
    const validTo = dateField(input.validTo, "Ends");
    if (validFrom && validTo && validFrom > validTo) {
      throw new BadRequestException("Start date must be before the end date.");
    }

    const next: AdRecord = {
      id: existing?.id ?? randomUUID(),
      eyebrow: text(input.eyebrow, "Eyebrow", 60, existing?.eyebrow ?? ""),
      title,
      subtitle: text(input.subtitle, "Subtitle", 240, existing?.subtitle ?? ""),
      accent,
      durationMs: integer(input.durationMs, "Duration", 2000, 60000, existing?.durationMs ?? 7000),
      target,
      active: input.active ?? existing?.active ?? true,
      validFrom,
      validTo,
      sortOrder: integer(input.sortOrder, "Sort order", -999, 999, existing?.sortOrder ?? 0),
      sample: input.sample ?? existing?.sample ?? false,
      originalName: existing?.originalName ?? null,
      storedName: existing?.storedName ?? null,
      mimeType: existing?.mimeType ?? null,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = existing
      ? rows.map((row) => (row.id === existing.id ? next : row))
      : [next, ...rows];
    await writeAds(updated);
    this.publish(updated);
    return this.toPublic(next);
  }

  async remove(id: string, token: string): Promise<{ ok: true }> {
    await this.authorize(token);
    const rows = await readAds();
    const target = rows.find((row) => row.id === id);
    if (!target) throw new NotFoundException("Ad not found");
    const updated = rows.filter((row) => row.id !== id);
    await writeAds(updated);
    await removeAdImage(target.storedName);
    this.publish(updated);
    return { ok: true };
  }

  async uploadImage(id: string, file: Express.Multer.File, token: string): Promise<PublicAd> {
    await this.authorize(token);
    const validated = validateAdImage(file);
    const rows = await readAds();
    const existing = rows.find((row) => row.id === id);
    if (!existing) throw new NotFoundException("Ad not found");
    const storedName = await storeAdImage(file, validated.extension);
    const next: AdRecord = {
      ...existing,
      originalName: validated.name,
      storedName,
      mimeType: validated.mimeType,
      updatedAt: new Date().toISOString(),
    };
    const updated = rows.map((row) => (row.id === id ? next : row));
    await writeAds(updated);
    await removeAdImage(existing.storedName);
    this.publish(updated);
    return this.toPublic(next);
  }

  async getImage(id: string): Promise<{ record: AdRecord; buffer: Buffer }> {
    const rows = await readAds();
    const record = rows.find((row) => row.id === id);
    if (!record?.storedName) throw new NotFoundException("Ad image not found");
    const buffer = await readAdImage(record.storedName);
    if (!buffer) throw new NotFoundException("Ad image not found");
    return { record, buffer };
  }

  /** Resolve the ads a screen should show right now. */
  async resolve(screen: DisplayScreen): Promise<AdResolution> {
    if (!isDisplayScreen(screen)) throw new BadRequestException("Unknown ad screen.");
    const today = new Date().toISOString().slice(0, 10);
    const rows = (await readAds())
      .filter((row) => row.active && (row.target === screen || row.target === "both"))
      .filter((row) => !row.validFrom || row.validFrom <= today)
      .filter((row) => !row.validTo || row.validTo >= today)
      .sort(
        (a, b) =>
          b.sortOrder - a.sortOrder ||
          String(b.createdAt).localeCompare(String(a.createdAt)),
      );

    if (rows.length) {
      return {
        screen,
        ads: rows.map((row) => this.toPublic(row)),
        resolvedAt: new Date().toISOString(),
        source: "hq",
      };
    }
    return {
      screen,
      ads: FALLBACK_SEED.map((row) => ({
        ...row,
        durationMs: 7000,
        target: "both" as const,
        active: true,
        validFrom: null,
        validTo: null,
        sortOrder: 0,
        sample: true,
        imageUrl: null,
        source: "fallback" as const,
      })),
      resolvedAt: new Date().toISOString(),
      source: "fallback",
    };
  }
}
