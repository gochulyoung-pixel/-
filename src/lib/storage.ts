// 파일 저장소 한 곳.
// - BLOB_READ_WRITE_TOKEN 또는 BLOB_STORE_ID 가 있으면 (Vercel): Vercel Blob 에 저장한다.
// - 없으면 (이 컴퓨터): STORAGE_DIR 폴더에 저장한다.
// 저장 이름(key)은 "images/P001/01.jpg", "bizdocs/ab12….png", "jobs/12/P001/01.jpg" 처럼 / 로 나눈다.
import path from "path";
import fs from "fs/promises";
import { copy, del, get, list, put } from "@vercel/blob";
import {
  S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command,
  DeleteObjectCommand, DeleteObjectsCommand, CopyObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Cloudflare R2 (무료 한도가 큰 사진 보관함). R2_BUCKET 이 있으면 가장 먼저 쓴다.
export const usingR2 = () =>
  !!(process.env.R2_BUCKET && process.env.R2_ENDPOINT && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY);
let _s3: S3Client | null = null;
const s3 = () =>
  (_s3 ??= new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT,
    forcePathStyle: true,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  }));
const bucket = () => process.env.R2_BUCKET!;

/** 관리자 브라우저가 ZIP 을 R2 에 바로 올릴 수 있는 잠깐 쓰는 주소 (10분) */
export async function presignUpload(k: string, contentType: string) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: bucket(), Key: k, ContentType: contentType }), { expiresIn: 600 });
}

// Vercel 이 보관함을 연결하면 BLOB_READ_WRITE_TOKEN 또는 BLOB_STORE_ID(+ 자동 로그인 열쇠)를 넣어 준다.
export const usingBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const access = (): "public" | "private" => (process.env.BLOB_ACCESS === "public" ? "public" : "private");
const localRoot = () => process.env.STORAGE_DIR || ".";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
  zip: "application/zip",
};
export const contentTypeOf = (name: string) => TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

// 저장 이름을 검사한다. ".." 나 \ 같은 위험한 글자가 있으면 거부한다.
export function key(...parts: string[]): string {
  const segs = parts.flatMap((p) => String(p).split("/")).filter((s) => s !== "");
  if (!segs.length) throw new Error("빈 저장 이름");
  for (const s of segs) {
    if (s === "." || s === ".." || s.includes("\\") || s.includes("\0")) throw new Error("잘못된 저장 이름");
  }
  return segs.join("/");
}

const localPath = (k: string) => Buffer.from(path.join(localRoot(), ...k.split("/")), "utf8");

export async function putFile(k: string, data: Buffer | Uint8Array, contentType = contentTypeOf(k)) {
  if (usingR2()) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: k, Body: data, ContentType: contentType }));
    return;
  }
  if (usingBlob()) {
    await put(k, Buffer.from(data), {
      access: access(), contentType, addRandomSuffix: false, allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
    return;
  }
  const full = path.join(localRoot(), ...k.split("/"));
  await fs.mkdir(Buffer.from(path.dirname(full), "utf8"), { recursive: true });
  await fs.writeFile(Buffer.from(full, "utf8"), data);
}

// 파일 읽기. 없으면 null.
export async function getFile(k: string): Promise<{ data: Buffer; contentType: string } | null> {
  if (usingR2()) {
    try {
      const r = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: k }));
      if (!r.Body) return null;
      return { data: Buffer.from(await r.Body.transformToByteArray()), contentType: r.ContentType || contentTypeOf(k) };
    } catch {
      return null;
    }
  }
  if (usingBlob()) {
    const r = await get(k, { access: access() }).catch(() => null);
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    const data = Buffer.from(await new Response(r.stream).arrayBuffer());
    return { data, contentType: r.blob.contentType || contentTypeOf(k) };
  }
  try {
    return { data: await fs.readFile(localPath(k)), contentType: contentTypeOf(k) };
  } catch {
    return null;
  }
}

// 폴더 바로 아래의 파일 이름들
export async function listFiles(prefix: string): Promise<string[]> {
  const p = key(prefix) + "/";
  if (usingR2()) {
    const names: string[] = [];
    let token: string | undefined;
    do {
      const r = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: p, ContinuationToken: token }));
      for (const o of r.Contents ?? []) {
        const rest = (o.Key ?? "").slice(p.length);
        if (rest && !rest.includes("/")) names.push(rest);
      }
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return names;
  }
  if (usingBlob()) {
    const names: string[] = [];
    let cursor: string | undefined;
    do {
      const r = await list({ prefix: p, cursor, limit: 1000 });
      for (const b of r.blobs) {
        const rest = b.pathname.slice(p.length);
        if (rest && !rest.includes("/")) names.push(rest);
      }
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    return names;
  }
  try {
    const out = await fs.readdir(localPath(p.slice(0, -1)), { withFileTypes: true });
    return out.filter((e) => e.isFile()).map((e) => (Buffer.isBuffer(e.name) ? (e.name as Buffer).toString("utf8") : String(e.name)));
  } catch {
    return [];
  }
}

// 폴더 통째로 지우기 (그 아래 모든 파일)
export async function deleteFolder(prefix: string) {
  const p = key(prefix) + "/";
  if (usingR2()) {
    let token: string | undefined;
    do {
      const r = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: p, ContinuationToken: token }));
      const keys = (r.Contents ?? []).map((o) => ({ Key: o.Key! }));
      if (keys.length) await s3().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys, Quiet: true } }));
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    return;
  }
  if (usingBlob()) {
    let cursor: string | undefined;
    do {
      const r = await list({ prefix: p, cursor, limit: 1000 });
      if (r.blobs.length) await del(r.blobs.map((b) => b.url));
      cursor = r.hasMore ? r.cursor : undefined;
    } while (cursor);
    return;
  }
  await fs.rm(localPath(p.slice(0, -1)), { recursive: true, force: true }).catch(() => {});
}

export async function deleteFile(k: string) {
  if (usingR2()) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: k })).catch(() => {});
    return;
  }
  if (usingBlob()) {
    await del(k).catch(() => {});
    return;
  }
  await fs.rm(localPath(k), { force: true }).catch(() => {});
}

export async function copyFile(from: string, to: string) {
  if (usingR2()) {
    await s3().send(new CopyObjectCommand({ Bucket: bucket(), Key: to, CopySource: `${bucket()}/${from}`, ContentType: contentTypeOf(to), MetadataDirective: "REPLACE" }));
    return;
  }
  if (usingBlob()) {
    await copy(from, to, { access: access(), addRandomSuffix: false, allowOverwrite: true, contentType: contentTypeOf(to) });
    return;
  }
  const dest = path.join(localRoot(), ...to.split("/"));
  await fs.mkdir(Buffer.from(path.dirname(dest), "utf8"), { recursive: true });
  await fs.copyFile(localPath(from), Buffer.from(dest, "utf8"));
}
