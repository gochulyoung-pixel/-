// 파일 맨 앞 글자를 보고 진짜 사진인지 확인한다. 확장자나 이름은 믿지 않는다.
export function sniffImage(buf: Buffer): "jpg" | "png" | "webp" | "gif" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(1, 4).toString("ascii") === "PNG") return "png";
  if (buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (buf.length > 6 && buf.subarray(0, 3).toString("ascii") === "GIF") return "gif";
  return null;
}
