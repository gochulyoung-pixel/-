// 브라우저에서 사진을 올리기 전에 크기를 줄인다. (Vercel 서버는 한 번에 4.5MB 까지만 받는다)
// 긴 쪽 2000px, JPEG 품질 0.85. 작은 사진과 GIF 는 그대로 둔다.
export async function shrinkImage(file: File, maxSide = 2000, maxBytes = 1.5 * 1024 * 1024): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size <= maxBytes) { bmp.close(); return file; }
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) { bmp.close(); return file; }
  ctx.fillStyle = "#fff"; // PNG 의 투명한 부분은 흰색으로
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}
