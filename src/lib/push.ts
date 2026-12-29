import * as webpush from "web-push";
import { pool } from "./db";

// 신상 알림(웹 푸시). 열쇠(VAPID)는 처음 한 번 만들어 DB 에 저장한다. 따로 설정할 것이 없다.
let ready: Promise<void> | null = null;
function ensureTables() {
  if (!ready) {
    ready = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS push_config (key text PRIMARY KEY, value text NOT NULL)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS push_subscriptions (
        id serial PRIMARY KEY,
        endpoint text UNIQUE NOT NULL,
        p256dh text NOT NULL,
        auth text NOT NULL,
        member_id int,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

export async function getVapid(): Promise<{ publicKey: string; privateKey: string }> {
  await ensureTables();
  const read = async () => {
    const r = await pool.query("SELECT key, value FROM push_config WHERE key IN ('vapid_public','vapid_private')");
    const m = Object.fromEntries(r.rows.map((x) => [x.key, x.value as string]));
    return m.vapid_public && m.vapid_private ? { publicKey: m.vapid_public, privateKey: m.vapid_private } : null;
  };
  const have = await read();
  if (have) return have;
  const k = webpush.generateVAPIDKeys();
  // 동시에 두 곳에서 만들어도 먼저 저장된 것만 남긴다
  await pool.query("INSERT INTO push_config (key, value) VALUES ('vapid_public',$1) ON CONFLICT (key) DO NOTHING", [k.publicKey]);
  await pool.query("INSERT INTO push_config (key, value) VALUES ('vapid_private',$1) ON CONFLICT (key) DO NOTHING", [k.privateKey]);
  return (await read())!;
}

export async function saveSubscription(
  sub: { endpoint: string; keys: { p256dh: string; auth: string } }, memberId: number | null
) {
  await ensureTables();
  await pool.query(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, member_id) VALUES ($1,$2,$3,$4)
     ON CONFLICT (endpoint) DO UPDATE SET p256dh = $2, auth = $3, member_id = COALESCE($4, push_subscriptions.member_id)`,
    [sub.endpoint, sub.keys.p256dh, sub.keys.auth, memberId]
  );
}

export async function removeSubscription(endpoint: string) {
  await ensureTables();
  await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
}

export async function subscriberCount(): Promise<number> {
  await ensureTables();
  return (await pool.query("SELECT count(*)::int AS c FROM push_subscriptions")).rows[0].c;
}

export type PushMessage = { title: string; body: string; url?: string };

/** 구독한 모든 사람에게 알림을 보낸다. 더 이상 쓸 수 없는 구독(앱 삭제 등)은 자동으로 지운다. */
export async function sendToAll(msg: PushMessage): Promise<{ sent: number; removed: number; failed: number }> {
  const v = await getVapid();
  webpush.setVapidDetails("https://www.ggomacambo.com", v.publicKey, v.privateKey);
  const subs = (await pool.query("SELECT endpoint, p256dh, auth FROM push_subscriptions")).rows as {
    endpoint: string; p256dh: string; auth: string;
  }[];
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.url ?? "/" });
  let sent = 0, removed = 0, failed = 0;
  for (let i = 0; i < subs.length; i += 25) {
    const batch = subs.slice(i, i + 25);
    await Promise.all(batch.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [s.endpoint]);
          removed++;
        } else failed++;
      }
    }));
  }
  return { sent, removed, failed };
}

/** 새 상품이 올라왔을 때 보내는 알림 */
export async function notifyNewProducts(count: number) {
  return sendToAll({
    title: "꼬마깜뽀 신상이 올라왔어요!",
    body: `새 상품 ${count}개가 등록됐어요. 지금 확인해 보세요.`,
    url: "/products?sort=new",
  });
}
