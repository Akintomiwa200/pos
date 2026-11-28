import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { AdRecord } from "./ads.types";

export const ADS_FILE = join(process.cwd(), "data", "ads.json");
export const ADS_UPLOAD_DIR = join(process.cwd(), "data", "ad-uploads");
export const MAX_AD_IMAGE_BYTES = 5 * 1024 * 1024;
export const AD_IMAGE_TYPES_LABEL = "PNG, JPEG, GIF or WebP images only (max 5 MB).";

const ALLOWED: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

let queue: Promise<unknown> = Promise.resolve();

export type ValidatedAdImage = {
  extension: string;
  mimeType: string;
  name: string;
  size: number;
};

/** Extension allow-list is the security boundary; MIME is derived server-side. */
export function validateAdImage(file?: Express.Multer.File): ValidatedAdImage {
  if (!file?.buffer?.length) {
    throw new BadRequestException(`Choose an image to upload. ${AD_IMAGE_TYPES_LABEL}`);
  }
  const size = file.size || file.buffer.length;
  if (size > MAX_AD_IMAGE_BYTES) {
    throw new BadRequestException(`Images must be 5 MB or smaller. ${AD_IMAGE_TYPES_LABEL}`);
  }
  const name = String(file.originalname ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 120) || "ad-image";
  const extension = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  const mimeType = ALLOWED[extension];
  if (!mimeType) {
    throw new BadRequestException(`Unsupported image type "${extension || "unknown"}". ${AD_IMAGE_TYPES_LABEL}`);
  }
  return { extension: `.${extension}`, mimeType, name, size };
}

export async function readAds(): Promise<AdRecord[]> {
  try {
    const raw = await readFile(ADS_FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is AdRecord =>
        Boolean(row && typeof row.id === "string" && typeof row.title === "string"),
    );
  } catch {
    return [];
  }
}

export function writeAds(rows: AdRecord[]): Promise<void> {
  const task = queue.then(async () => {
    await mkdir(dirname(ADS_FILE), { recursive: true });
    const temporary = `${ADS_FILE}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(rows, null, 2), "utf8");
    await rename(temporary, ADS_FILE);
  });
  queue = task.catch(() => undefined);
  return task;
}

function safeStoredName(name: string): boolean {
  return /^[0-9a-f-]{36}\.[a-z0-9]{1,5}$/.test(name);
}

export async function storeAdImage(file: Express.Multer.File, extension: string): Promise<string> {
  await mkdir(ADS_UPLOAD_DIR, { recursive: true });
  const storedName = `${randomUUID()}${extension}`;
  await writeFile(join(ADS_UPLOAD_DIR, storedName), file.buffer);
  return storedName;
}

export async function readAdImage(storedName: string): Promise<Buffer | null> {
  if (!safeStoredName(storedName)) return null;
  try {
    return await readFile(join(ADS_UPLOAD_DIR, storedName));
  } catch {
    return null;
  }
}

export async function removeAdImage(storedName?: string | null): Promise<void> {
  if (!storedName || !safeStoredName(storedName)) return;
  await rm(join(ADS_UPLOAD_DIR, storedName), { force: true });
}
