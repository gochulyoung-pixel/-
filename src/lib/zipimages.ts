import AdmZip from "adm-zip";

export const IMG_EXT = /\.(jpe?g|png|webp|gif)$/i;

// 사진 파일 이름을 저장해도 안전한 이름으로 바꾼다. (글자·숫자·한글·. _ - 만 남김)
export function safeImageName(name: string): string {
  const s = String(name ?? "").normalize("NFC").replace(/[^0-9A-Za-z가-힣._-]/g, "_").replace(/^\.+/, "_").slice(0, 80);
  return IMG_EXT.test(s) ? s : "";
}

// ZIP 안의 사진을 「폴더 이름 → (안전한 파일 이름 → 사진 항목)」으로 묶는다. 폴더 이름은 원래 그대로.
export function imagesByFolder(zip: AdmZip): Map<string, Map<string, AdmZip.IZipEntry>> {
  const out = new Map<string, Map<string, AdmZip.IZipEntry>>();
  for (const e of zip.getEntries()) {
    if (e.isDirectory || !IMG_EXT.test(e.entryName)) continue;
    const segs = e.entryName.replace(/\\/g, "/").split("/").filter(Boolean);
    if (segs.length < 2) continue;
    const folder = segs[segs.length - 2];
    const safe = safeImageName(segs[segs.length - 1]);
    if (!folder || !safe) continue;
    if (!out.has(folder)) out.set(folder, new Map());
    if (!out.get(folder)!.has(safe)) out.get(folder)!.set(safe, e);
  }
  return out;
}
