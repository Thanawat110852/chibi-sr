import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { bkk, log, sendMail } from "./game.server";
import { MARKET_PRICE_DEFAULT, type Rarity } from "./game-data";

export type TradeSettings = {
  enabled: boolean;
  daily_sell_limit: number;
  daily_buy_limit: number;
  expire_hours: number;
  notify: boolean;
  prices: Record<Rarity, number>;
};

export async function tradeSettings(): Promise<TradeSettings> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "trading")
    .maybeSingle();
  const v = (data?.value ?? {}) as Partial<TradeSettings>;
  return {
    enabled: v.enabled !== false,
    daily_sell_limit: Number(v.daily_sell_limit ?? 5),
    daily_buy_limit: Number(v.daily_buy_limit ?? 5),
    expire_hours: Number(v.expire_hours ?? 24),
    notify: v.notify !== false,
    prices: { ...MARKET_PRICE_DEFAULT, ...(v.prices ?? {}) } as Record<Rarity, number>,
  };
}

export async function saveTradeSettings(patch: Partial<TradeSettings>) {
  const current = await tradeSettings();
  const next = { ...current, ...patch, prices: { ...current.prices, ...(patch.prices ?? {}) } };
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: "trading", value: next as never }, { onConflict: "key" });
  return next;
}

function dayStartIso(): string {
  return new Date(`${bkk().date}T00:00:00+07:00`).toISOString();
}

async function notify(userId: string, title: string, body: string) {
  const s = await tradeSettings();
  if (!s.notify) return;
  await sendMail({ title, body, reward: {}, targetUser: userId, sender: "ระบบซื้อขาย", kind: "notice" });
}

/** ยกเลิกคำขอที่หมดอายุ + คำขอของผู้ขายที่ถูกระงับ (คืนการ์ดให้ผู้ขายอัตโนมัติ) */
export async function sweepTrades() {
  const { data: expired } = await supabaseAdmin.rpc("expire_trades");
  for (const t of expired ?? []) {
    await notify(
      t.seller_id,
      "⌛ คำขอซื้อขายหมดอายุ",
      `คำขอขาย ${t.card_name} (${t.rarity}) ให้ ${t.buyer_name} หมดอายุแล้ว การ์ดถูกคืนให้คุณเรียบร้อย`,
    );
  }
  const { data: cancelled } = await supabaseAdmin.rpc("cancel_banned_seller_trades");
  for (const t of cancelled ?? []) {
    await notify(
      t.seller_id,
      "🚫 คำขอซื้อขายถูกยกเลิก",
      `คำขอขาย ${t.card_name} ถูกยกเลิกเนื่องจากบัญชีถูกระงับ การ์ดถูกคืนให้คุณแล้ว`,
    );
  }
  return { expired: (expired ?? []).length, cancelled: (cancelled ?? []).length };
}

export type TradeRow = {
  id: string;
  seller_id: string;
  buyer_id: string;
  card_id: string;
  card_no: number;
  card_name: string;
  rarity: string;
  price: number;
  status: string;
  seller_name: string;
  buyer_name: string;
  seller_friend_id: number | null;
  buyer_friend_id: number | null;
  expires_at: string;
  created_at: string;
  resolved_at: string | null;
};

export async function loadTradeState(userId: string) {
  await sweepTrades();
  const settings = await tradeSettings();
  const since = dayStartIso();

  const [profRes, cardsRes, ownedRes, minePendingRes, incomingRes, historyRes] = await Promise.all([
    supabaseAdmin.from("profiles").select("sr_points, friend_id, display_name").eq("id", userId).single(),
    supabaseAdmin.from("cards").select("id, card_no, name, rarity, image_url").order("card_no"),
    supabaseAdmin.from("user_cards").select("card_id, copies").eq("user_id", userId),
    supabaseAdmin.from("trades").select("*").eq("seller_id", userId).eq("status", "pending"),
    supabaseAdmin.from("trades").select("*").eq("buyer_id", userId).eq("status", "pending"),
    supabaseAdmin
      .from("trades")
      .select("*")
      .or(`seller_id.eq.${userId},buyer_id.eq.${userId}`)
      .neq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(60),
  ]);

  const pending = (minePendingRes.data ?? []) as TradeRow[];
  const lockedByCard = new Map<string, number>();
  for (const t of pending) lockedByCard.set(t.card_id, (lockedByCard.get(t.card_id) ?? 0) + 1);

  const ownedMap = new Map((ownedRes.data ?? []).map((o) => [o.card_id, o.copies]));
  const cards = (cardsRes.data ?? [])
    .filter((c) => ownedMap.has(c.id))
    .map((c) => {
      const copies = ownedMap.get(c.id) ?? 0;
      const locked = lockedByCard.get(c.id) ?? 0;
      return {
        id: c.id,
        card_no: c.card_no,
        name: c.name,
        rarity: c.rarity as Rarity,
        image_url: c.image_url,
        copies,
        locked,
        sellable: Math.max(0, copies - 1 - locked),
        price: settings.prices[c.rarity as Rarity] ?? 0,
      };
    });

  const [sellCount, buyCount] = await Promise.all([
    supabaseAdmin
      .from("trades")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", userId)
      .gte("created_at", since),
    supabaseAdmin
      .from("trades")
      .select("id", { count: "exact", head: true })
      .eq("buyer_id", userId)
      .eq("status", "completed")
      .gte("created_at", since),
  ]);

  return {
    settings,
    srPoints: profRes.data?.sr_points ?? 0,
    friendId: profRes.data?.friend_id ?? null,
    cards,
    outgoing: pending,
    incoming: (incomingRes.data ?? []) as TradeRow[],
    history: (historyRes.data ?? []) as TradeRow[],
    used: { sell: sellCount.count ?? 0, buy: buyCount.count ?? 0 },
  };
}

export async function findByFriendId(friendId: number) {
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id, display_name, avatar_url, friend_id")
    .eq("friend_id", friendId)
    .maybeSingle();
  if (!data) throw new Error("ไม่พบผู้เล่นที่มี Friend ID นี้");
  return data;
}

/** ส่งคำขอขายการ์ด — ล็อกการ์ดทันทีและส่งจดหมายให้ผู้ซื้อ */
export async function createTrade(sellerId: string, cardId: string, friendId: number) {
  await sweepTrades();
  const settings = await tradeSettings();
  if (!settings.enabled) throw new Error("ระบบซื้อขายปิดใช้งานชั่วคราว");

  const buyer = await findByFriendId(friendId);
  if (buyer.id === sellerId) throw new Error("ไม่สามารถขายการ์ดให้ตัวเองได้");

  const { data: seller } = await supabaseAdmin
    .from("profiles")
    .select("display_name, friend_id")
    .eq("id", sellerId)
    .single();

  const since = dayStartIso();
  const { count } = await supabaseAdmin
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", sellerId)
    .gte("created_at", since);
  if ((count ?? 0) >= settings.daily_sell_limit)
    throw new Error(`ส่งคำขอขายได้วันละ ${settings.daily_sell_limit} ครั้ง`);

  const { data: card } = await supabaseAdmin
    .from("cards")
    .select("id, card_no, name, rarity")
    .eq("id", cardId)
    .maybeSingle();
  if (!card) throw new Error("ไม่พบการ์ด");

  const { data: owned } = await supabaseAdmin
    .from("user_cards")
    .select("copies")
    .eq("user_id", sellerId)
    .eq("card_id", cardId)
    .maybeSingle();
  const copies = owned?.copies ?? 0;
  const { count: locked } = await supabaseAdmin
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", sellerId)
    .eq("card_id", cardId)
    .eq("status", "pending");
  if (copies - 1 - (locked ?? 0) < 1)
    throw new Error("การ์ดนี้ขายไม่ได้ ต้องเหลือเก็บไว้อย่างน้อย 1 ใบ");

  const price = settings.prices[card.rarity as Rarity] ?? 0;
  const expiresAt = new Date(Date.now() + settings.expire_hours * 3600 * 1000).toISOString();

  const { data: trade, error } = await supabaseAdmin
    .from("trades")
    .insert({
      seller_id: sellerId,
      buyer_id: buyer.id,
      card_id: card.id,
      card_no: card.card_no,
      card_name: card.name,
      rarity: card.rarity,
      price,
      seller_name: seller?.display_name ?? "",
      buyer_name: buyer.display_name,
      seller_friend_id: seller?.friend_id ?? null,
      buyer_friend_id: buyer.friend_id,
      expires_at: expiresAt,
    })
    .select("*")
    .single();
  if (error) throw error;

  const { data: mail } = await supabaseAdmin
    .from("mail_messages")
    .insert({
      title: "🤝 คำขอซื้อขายการ์ด",
      body:
        `ผู้ขาย: ${seller?.display_name ?? ""} (ID ${seller?.friend_id ?? "—"})\n` +
        `การ์ด: #${String(card.card_no).padStart(2, "0")} ${card.name}\n` +
        `ระดับ: ${card.rarity}\nราคา: ${price} SR Point`,
      reward: {} as never,
      target_user: buyer.id,
      sender: seller?.display_name ?? "ระบบซื้อขาย",
      kind: "trade",
      expires_at: expiresAt,
      trade_id: trade.id,
    })
    .select("id")
    .maybeSingle();

  await log(sellerId, "trade_offer", { trade: trade.id, card_no: card.card_no, price, mail: mail?.id ?? null });
  return { ok: true, trade: trade as TradeRow, buyer: buyer.display_name, price };
}

/** ผู้ซื้อกดตกลง/ปฏิเสธคำขอ */
export async function respondTrade(userId: string, tradeId: string, accept: boolean) {
  const { data: trade } = await supabaseAdmin.from("trades").select("*").eq("id", tradeId).maybeSingle();
  if (!trade) throw new Error("ไม่พบคำขอซื้อขาย");
  if (trade.buyer_id !== userId) throw new Error("คำขอนี้ไม่ใช่ของคุณ");
  if (trade.status !== "pending") throw new Error("คำขอนี้สิ้นสุดแล้ว");

  if (!accept) {
    await supabaseAdmin
      .from("trades")
      .update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", tradeId)
      .eq("status", "pending");
    await notify(
      trade.seller_id,
      "❌ ผู้เล่นปฏิเสธคำขอซื้อขาย",
      `${trade.buyer_name} ปฏิเสธคำขอซื้อ ${trade.card_name} (${trade.rarity}) การ์ดถูกคืนให้คุณแล้ว`,
    );
    await log(userId, "trade_reject", { trade: tradeId });
    return { ok: true, status: "rejected" as const, text: "ปฏิเสธคำขอซื้อขายแล้ว" };
  }

  const { error } = await supabaseAdmin.rpc("execute_trade", { _trade_id: tradeId, _actor: userId });
  if (error) throw new Error(error.message.replace(/^.*?:\s*/, ""));

  const g = await import("./game.server");
  await g.syncBadges(userId);

  await notify(
    trade.seller_id,
    "✅ ธุรกรรมสำเร็จ",
    `คุณขาย ${trade.card_name} ให้ ${trade.buyer_name} เรียบร้อยแล้ว (+${trade.price} SR Point)`,
  );
  await notify(
    userId,
    "✅ ธุรกรรมสำเร็จ",
    `คุณซื้อ ${trade.card_name} จาก ${trade.seller_name} เรียบร้อยแล้ว (-${trade.price} SR Point)`,
  );
  await log(userId, "trade_buy", { trade: tradeId, price: trade.price });
  return {
    ok: true,
    status: "completed" as const,
    text: `คุณซื้อ ${trade.card_name} จาก ${trade.seller_name} เรียบร้อยแล้ว`,
  };
}

/** ===== ผู้พัฒนา ===== */
export async function devTradeOverview(search?: string) {
  await sweepTrades();
  let q = supabaseAdmin.from("trades").select("*").order("created_at", { ascending: false }).limit(200);
  const term = (search ?? "").trim();
  if (term) {
    const asId = Number(term);
    if (Number.isInteger(asId) && asId > 0) {
      q = q.or(`seller_friend_id.eq.${asId},buyer_friend_id.eq.${asId}`);
    } else {
      q = q.or(`seller_name.ilike.%${term}%,buyer_name.ilike.%${term}%`);
    }
  }
  const [tradesRes, settings] = await Promise.all([q, tradeSettings()]);
  return { settings, trades: (tradesRes.data ?? []) as TradeRow[] };
}

export async function devRevertTrade(tradeId: string) {
  const { error } = await supabaseAdmin.rpc("revert_trade", { _trade_id: tradeId });
  if (error) throw new Error(error.message.replace(/^.*?:\s*/, ""));
  return { ok: true };
}

export async function devCancelTrade(tradeId: string) {
  const { data: trade } = await supabaseAdmin.from("trades").select("*").eq("id", tradeId).maybeSingle();
  if (!trade) throw new Error("ไม่พบคำขอซื้อขาย");
  if (trade.status === "completed") return await devRevertTrade(tradeId);
  await supabaseAdmin
    .from("trades")
    .update({ status: "cancelled", resolved_at: new Date().toISOString() })
    .eq("id", tradeId);
  return { ok: true };
}

export async function devResetTradeHistory() {
  await supabaseAdmin.from("trades").delete().neq("status", "pending");
  return { ok: true };
}
