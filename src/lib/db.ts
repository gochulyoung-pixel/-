import crypto from "crypto";
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

let initPromise: Promise<void> | null = null;

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS members (
      id serial PRIMARY KEY,
      username text UNIQUE NOT NULL,
      password_hash text NOT NULL,
      name text NOT NULL DEFAULT '',
      phone text NOT NULL DEFAULT '',
      email text NOT NULL DEFAULT '',
      company text NOT NULL DEFAULT '',
      biz_no text NOT NULL DEFAULT '',
      biz_addr text NOT NULL DEFAULT '',
      doc_name text NOT NULL DEFAULT '',
      role text NOT NULL DEFAULT 'member',
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS products (
      id serial PRIMARY KEY,
      code text UNIQUE NOT NULL,
      name text NOT NULL,
      brand text NOT NULL DEFAULT '미지정',
      category text NOT NULL DEFAULT '공용',
      base_price int NOT NULL DEFAULT 0,
      sizes jsonb NOT NULL DEFAULT '[]',
      images jsonb NOT NULL DEFAULT '[]',
      stock int NOT NULL DEFAULT 100,
      sold_out boolean NOT NULL DEFAULT false,
      visible boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS price_history (
      id serial PRIMARY KEY,
      code text NOT NULL,
      old_price int,
      new_price int,
      changed_by text NOT NULL DEFAULT '',
      changed_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS orders (
      id serial PRIMARY KEY,
      member_id int NOT NULL,
      status text NOT NULL DEFAULT '신규 주문',
      total int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id serial PRIMARY KEY,
      order_id int NOT NULL,
      code text NOT NULL,
      name text NOT NULL,
      size text NOT NULL,
      qty int NOT NULL,
      unit_price int NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notices (
      id serial PRIMARY KEY,
      title text NOT NULL,
      body text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id serial PRIMARY KEY,
      thread_key text NOT NULL,
      who text NOT NULL,
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS upload_jobs (
      id serial PRIMARY KEY,
      status text NOT NULL DEFAULT 'preview',
      rows jsonb NOT NULL DEFAULT '[]',
      job_dir text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `);
  await pool.query(`ALTER TABLE members ADD COLUMN IF NOT EXISTS doc_name text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS season text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE members ADD COLUMN IF NOT EXISTS doc_file text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE members ADD COLUMN IF NOT EXISTS recv_name text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE members ADD COLUMN IF NOT EXISTS addr_road text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE members ADD COLUMN IF NOT EXISTS addr_detail text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_out_sizes jsonb NOT NULL DEFAULT '[]'`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_out_colors jsonb NOT NULL DEFAULT '[]'`);
  await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_out_options jsonb NOT NULL DEFAULT '[]'`);
  await pool.query(`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_fee int NOT NULL DEFAULT 0`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS recv_name text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS recv_phone text NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS recv_addr text NOT NULL DEFAULT ''`);
  await pool.query(`CREATE TABLE IF NOT EXISTS guides (
    id serial PRIMARY KEY,
    title text NOT NULL,
    body text NOT NULL DEFAULT '',
    sort int NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS brands (
    id serial PRIMARY KEY,
    name text UNIQUE NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  // 이미 등록된 상품의 브랜드를 브랜드 목록에 넣는다
  await pool.query(
    `INSERT INTO brands (name) SELECT DISTINCT brand FROM products WHERE brand <> '' ON CONFLICT (name) DO NOTHING`
  );

  // 관리자 계정이 없으면 만든다
  // 관리자 비밀번호는 코드에 적지 않고 환경 변수(.env.local 의 ADMIN_PASSWORD)로만 받는다.
  const adminUser = process.env.ADMIN_USERNAME || "admin";
  const adminPass = process.env.ADMIN_PASSWORD;
  if (adminPass) {
    await pool.query(
      `INSERT INTO members (username, password_hash, name, role, status)
       SELECT $1, $2, '관리자', 'admin', 'approved'
       WHERE NOT EXISTS (SELECT 1 FROM members WHERE role = 'admin')`,
      [adminUser, hashForSeed(adminPass)]
    );
  } else if ((await pool.query("SELECT 1 FROM members WHERE role = 'admin'")).rowCount === 0) {
    console.warn("관리자 계정이 없습니다. .env.local 에 ADMIN_PASSWORD 를 적고 서버를 다시 켜 주세요.");
  }

  // 필독사항 기본 항목 (비어 있을 때 한 번만 넣는다. 관리자가 고친 내용은 덮어쓰지 않는다)
  const gcnt = await pool.query("SELECT count(*)::int AS c FROM guides");
  if (gcnt.rows[0].c === 0) {
    const waiting = "내용을 준비 중입니다.\n문의는 카카오톡 gogo5465로 부탁드립니다.";
    const defaults: [string, string][] = [
      ["회원가입안내",
        "# 도매 회원가입 안내\n!! 가입 신청 시 사업자등록증 사진을 꼭 첨부해 주세요.\n\n" +
        "사업자 정보를 확인한 뒤 승인해 드립니다. 승인되면 도매가가 보이고 주문하실 수 있습니다.\n\n" +
        "가입 후 카카오톡 gogo5465로 카톡 주시면 순차답변 드리겠습니다:)"],
      ["주문 안내",
        "# 주문 안내\n!! 주문은 일밤부터 목밤까지 이며 저녁 9:30까지 주문주시면 당일 주문 들어갑니다.\n\n" +
        "주문 후 아래 계좌로 입금해 주세요.\n입금계좌 : 농협 301-2600-5465-31 고철영(꼬마깜뽀)\n!! 꼭! 상호명으로 입금 부탁드립니다!!\n\n" +
        "입금 확인 후 주문 들어가요^^\n\n부가세 신청 희망 시 : 매월 말(25일 이후) 카톡gogo5465로 요청해주세요^^"],
      ["배송 안내",
        "# 배송 안내\n배송 방법은 사입삼촌픽업 / 직접픽업 / 택배발송 중에서 고르실 수 있습니다.\n\n" +
        "*택배비 기본 4,000원 / 제주,도서산간지역 +3,000원\n!! 택배 부피에 따라 추가금이 발생 될 수 있습니다."],
      ["교환/반품 안내", `# 교환/반품 안내\n${waiting}`],
      ["상품사이즈 문의", `# 상품사이즈 문의\n!! 모든 문의는 카톡으로 부탁드립니다.\n\n${waiting}`],
    ];
    for (let i = 0; i < defaults.length; i++) {
      await pool.query("INSERT INTO guides (title, body, sort) VALUES ($1,$2,$3)", [defaults[i][0], defaults[i][1], i + 1]);
    }
  }

  const ncnt = await pool.query("SELECT count(*)::int AS c FROM notices");
  if (ncnt.rows[0].c === 0) {
    const seedNotices = [
      ["2026 겨울 신상품 입고 안내", "이번 주 신상품이 입고되었습니다."],
      ["택배사 연말 휴무 및 배송 일정", "연말 휴무 일정을 확인해 주세요."],
      ["일부 상품 품절 및 대체 안내", "품절 상품은 상품 페이지에 표시됩니다."],
    ];
    for (const [title, body] of seedNotices) {
      await pool.query("INSERT INTO notices (title, body) VALUES ($1,$2)", [title, body]);
    }
  }
}

function hashForSeed(password: string) {
  const salt = crypto.randomBytes(8).toString("hex");
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function db() {
  if (!initPromise) initPromise = init().catch((e) => { initPromise = null; throw e; });
  return initPromise;
}

export type ProductRow = {
  id: number; code: string; name: string; brand: string; category: string;
  base_price: number; sizes: [string, number][]; images: string[];
  stock: number; sold_out: boolean; visible: boolean;
};
