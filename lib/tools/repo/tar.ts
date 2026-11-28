import { gunzipSync } from "node:zlib";

import { isRelevantFile } from "./filter";
import type { ExtractedFile } from "./types";

export type ExtractSkipped = { path?: string; reason: string };

export type ExtractTarGzOptions = {
  filter?: (path: string) => boolean;
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
};

const GUNZIP_MAX_OUTPUT = 200_000_000;

export type ExtractTarGzResult = {
  files: ExtractedFile[];
  skipped: ExtractSkipped[];
  error?: string;
};

const DEFAULT_OPTS: Required<Omit<ExtractTarGzOptions, "filter">> = {
  maxFiles: 1500,
  maxFileBytes: 200_000,
  maxTotalBytes: 8_000_000,
};

function parseOctal(buf: Buffer, offset: number, len: number): number {
  const s = buf
    .subarray(offset, offset + len)
    .toString("utf8")
    .replace(/\0/g, "")
    .trim();
  if (!s) return 0;
  return parseInt(s, 8) || 0;
}

function readUstarName(header: Buffer): string {
  let name = header.subarray(0, 100).toString("utf8").replace(/\0/g, "").trim();
  const prefix = header
    .subarray(345, 500)
    .toString("utf8")
    .replace(/\0/g, "")
    .trim();
  if (prefix) name = `${prefix}/${name}`.replace(/\/+/g, "/");
  return name;
}

function safeUtf8(buf: Buffer): string | null {
  const s = buf.toString("utf8");
  if (/\0/.test(s)) return null;
  return s;
}

function parsePaxPath(data: Buffer): string | null {
  const text = data.toString("utf8");
  let pos = 0;
  let path: string | null = null;
  while (pos < text.length) {
    const space = text.indexOf(" ", pos);
    if (space < 0) break;
    const len = parseInt(text.slice(pos, space), 10);
    if (!Number.isFinite(len) || len <= space - pos + 1) break;
    const record = text.slice(pos, pos + len);
    const eq = record.indexOf("=");
    if (eq > 0) {
      const key = record.slice(record.indexOf(" ") + 1, eq);
      const value = record.slice(eq + 1, record.endsWith("\n") ? -1 : undefined);
      if (key === "path") path = value;
    }
    pos += len;
  }
  return path;
}

function stripTopFolder(path: string, top: string): string {
  if (!top) return path;
  const prefix = `${top}/`;
  if (path === top) return "";
  if (path.startsWith(prefix)) return path.slice(prefix.length);
  return path;
}

export function extractTarGz(
  buf: Buffer,
  opts: ExtractTarGzOptions = {},
): ExtractTarGzResult {
  const options = { ...DEFAULT_OPTS, ...opts };
  const skipped: ExtractSkipped[] = [];
  const rawEntries: { path: string; data: Buffer }[] = [];
  let uncompressed: Buffer;
  try {
    uncompressed = gunzipSync(buf, { maxOutputLength: GUNZIP_MAX_OUTPUT });
  } catch {
    return { files: [], skipped: [], error: "archive too large" };
  }
  let offset = 0;
  let longName: string | null = null;
  let paxPath: string | null = null;

  while (offset + 512 <= uncompressed.length) {
    const header = uncompressed.subarray(offset, offset + 512);
    offset += 512;
    if (header.every((b) => b === 0)) break;

    const typeFlag = String.fromCharCode(header[156] ?? 0);
    const size = parseOctal(header, 124, 12);
    const name = paxPath ?? longName ?? readUstarName(header);
    longName = null;
    paxPath = null;

    if (typeFlag === "L") {
      const nameBuf = uncompressed.subarray(offset, offset + size);
      longName = nameBuf.toString("utf8").replace(/\0/g, "").trim();
      offset += Math.ceil(size / 512) * 512;
      continue;
    }

    if (typeFlag === "g") {
      offset += Math.ceil(size / 512) * 512;
      continue;
    }

    if (typeFlag === "x") {
      const paxData = uncompressed.subarray(offset, offset + size);
      offset += Math.ceil(size / 512) * 512;
      paxPath = parsePaxPath(paxData);
      continue;
    }

    if (typeFlag === "5" || name.endsWith("/")) {
      offset += Math.ceil(size / 512) * 512;
      continue;
    }

    const data = uncompressed.subarray(offset, offset + size);
    offset += Math.ceil(size / 512) * 512;

    if (typeFlag !== "0" && typeFlag !== "\0" && typeFlag !== "") {
      if (size > 0) skipped.push({ path: name, reason: `type_${typeFlag}` });
      continue;
    }

    rawEntries.push({ path: name.replace(/^\.\//, ""), data });
  }

  const top =
    rawEntries[0]?.path.split("/").filter(Boolean)[0] ?? "";
  const files: ExtractedFile[] = [];
  let totalBytes = 0;

  for (const entry of rawEntries) {
    const path = stripTopFolder(entry.path, top);
    if (!path) continue;
    if (path.includes("..") || path.startsWith("/")) {
      skipped.push({ path, reason: "path_unsafe" });
      continue;
    }

    const passFilter = options.filter
      ? options.filter(path)
      : isRelevantFile(path, options.maxFileBytes);
    if (!passFilter) {
      skipped.push({ path, reason: "filter" });
      continue;
    }

    if (entry.data.length > options.maxFileBytes) {
      skipped.push({ path, reason: "file_too_large" });
      continue;
    }

    if (files.length >= options.maxFiles) {
      skipped.push({ path, reason: "max_files" });
      continue;
    }

    if (totalBytes + entry.data.length > options.maxTotalBytes) {
      skipped.push({ path, reason: "max_total_bytes" });
      continue;
    }

    const text = safeUtf8(entry.data);
    if (text === null) {
      skipped.push({ path, reason: "binary" });
      continue;
    }

    totalBytes += entry.data.length;
    files.push({ path, content: text });
  }

  return { files, skipped };
}