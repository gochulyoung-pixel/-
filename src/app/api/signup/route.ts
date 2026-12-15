import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import fs from "fs/promises";
import { db, pool } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { sniffImage } from "@/lib/imagecheck";
import { clientKey, tooMany } from "@/lib/ratelimit";
import { validateProfile } from "@/lib/profile";

const MAX_BYTES = 10 * 1024 * 1024;

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

// 가입 신청: 아이디, 상호, 연락처, 사업자등록증(사진 한 장), 비밀번호
export async function POST(req: Request) {
  await db();
  if (tooMany(clientKey(req, "signup"), 10)) return bad("시도가 너무 많습니다. 잠시 뒤에 다시 해 주세요.", 429);

  const form = await req.formData().catch(() => null);
  if (!form) return bad("입력을 읽을 수 없습니다.");
  const text = (k: string) => String(form.get(k) ?? "").trim();

  const username = text("username");
  const company = text("company").slice(0, 60);
  const phone = text("phone");
  const password = String(form.get("password") ?? "");
  const password2 = String(form.get("password2") ?? "");
  const doc = form.get("doc");

  if (!/^[A-Za-z0-9]{4,20}$/.test(username)) return bad("아이디는 영문·숫자 4자 이상 20자 이하로 입력하세요.");
  if (!company) return bad("상호를 입력하세요.");
  const pv = validateProfile({
    recvName: text("recvName"), phone, email: text("email"), addrRoad: text("addrRoad"), addrDetail: text("addrDetail"),
  });
  if ("error" in pv) return bad(pv.error);
  const prof = pv.value;
  if (password.length < 6) return bad("비밀번호를 6자 이상 입력하세요.");
  if (password !== password2) return bad("비밀번호가 서로 다릅니다.");
  if (!(doc instanceof File) || doc.size === 0) return bad("사업자등록증 사진을 첨부하세요.");
  if (doc.size > MAX_BYTES) return bad("사진은 10MB까지 올릴 수 있습니다.");

  const buf = Buffer.from(await doc.arrayBuffer());
  const ext = sniffImage(buf);
  if (!ext) return bad("사업자등록증은 사진 파일(JPG, PNG, WEBP, GIF)로 올려 주세요.");

  const dup = await pool.query("SELECT 1 FROM members WHERE lower(username) = lower($1)", [username]);
  if (dup.rowCount) return bad("이미 사용 중인 아이디입니다.", 409);

  // 사업자등록증은 공개 폴더가 아닌 곳에 저장한다. 파일 이름은 무작위로 만든다.
  const dir = path.join(process.env.STORAGE_DIR || ".", "bizdocs");
  const fileName = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, fileName), buf);

  try {
    await pool.query(
      `INSERT INTO members (username, password_hash, name, phone, email, company, recv_name, addr_road, addr_detail,
                            doc_name, doc_file, role, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'member','pending')`,
      [username, hashPassword(password), prof.recvName, prof.phone, prof.email, company, prof.recvName,
       prof.addrRoad, prof.addrDetail, doc.name.slice(0, 100), fileName]
    );
  } catch (e) {
    await fs.rm(path.join(dir, fileName), { force: true }).catch(() => {});
    if ((e as { code?: string }).code === "23505") return bad("이미 사용 중인 아이디입니다.", 409);
    return bad("가입 신청에 실패했습니다. 잠시 뒤에 다시 해 주세요.", 500);
  }
  return NextResponse.json({ ok: true });
}
