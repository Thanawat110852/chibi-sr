import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { applyReward, devLog, rewardText, sendMail, type Reward } from "./game.server";

export type AdjustPatch = {
  points?: number;
  fragments?: number;
  jigsaw?: number;
  opens?: number;
  msr_packs?: number;
  transfers?: number;
  lucky?: number;
  tsr?: number;
};

/** Dashboard เรียลไทม์ */
export async function dashboard() {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const fifteenMin = new Date(now.getTime() - 15 * 60 * 1000).toISOString();

  const [players, opensToday, redeems, purchases, online, activeEvents] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("activity_log")
      .select("id", { count: "exact", head: true })
      .eq("kind", "open")
      .gte("created_at", dayAgo),
    supabaseAdmin
      .from("code_redemptions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", dayAgo),
    supabaseAdmin.from("purchases").select("price, created_at").gte("created_at", dayAgo),
    supabaseAdmin
      .from("activity_log")
      .select("user_id")
      .gte("created_at", fifteenMin),
    supabaseAdmin
      .from("shop_items")
      .select("id", { count: "exact", head: true })
      .eq("is_event", true)
      .eq("enabled", true),
  ]);

  return {
    players: players.count ?? 0,
    online: new Set((online.data ?? []).map((r) => r.user_id)).size,
    opensToday: opensToday.count ?? 0,
    redeemsToday: redeems.count ?? 0,
    revenueToday: (purchases.data ?? []).reduce((s, r) => s + r.price, 0),
    salesToday: (purchases.data ?? []).length,
    activeEvents: activeEvents.count ?? 0,
  };
}

/** ค้นหาผู้เล่นด้วยชื่อ / Friend ID / User ID */
export async function findPlayers(q: string) {
  const term = q.trim();
  if (!term) return [];
  const asNumber = Number(term);
  if (Number.isInteger(asNumber) && term.length === 4) {
    const { data } = await supabaseAdmin.from("profiles").select("*").eq("friend_id", asNumber);
    return data ?? [];
  }
  if (term.length > 30) {
    const { data } = await supabaseAdmin.from("profiles").select("*").eq("id", term);
    return data ?? [];
  }
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .ilike("display_name", `%${term}%`)
    .limit(30);
  return data ?? [];
}

/** เพิ่ม/ลดทรัพยากรผู้เล่น (ค่าติดลบได้) */
export async function adjustPlayer(actor: string, userId: string, patch: AdjustPatch) {
  const { data: p, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) throw error;
  const clamp = (n: number) => Math.max(0, n);
  await supabaseAdmin
    .from("profiles")
    .update({
      sr_points: clamp(p.sr_points + (patch.points ?? 0)),
      fragments: clamp(p.fragments + (patch.fragments ?? 0)),
      jigsaw: clamp(p.jigsaw + (patch.jigsaw ?? 0)),
      bonus_opens: clamp(p.bonus_opens + (patch.opens ?? 0)),
      msr_tickets: clamp(p.msr_tickets + (patch.msr_packs ?? 0)),
      transfer_tickets: clamp(p.transfer_tickets + (patch.transfers ?? 0)),
      lucky_tickets: clamp(p.lucky_tickets + (patch.lucky ?? 0)),
      tsr_tickets: clamp(p.tsr_tickets + (patch.tsr ?? 0)),
    })
    .eq("id", userId);
  await devLog(actor, "adjust_player", { userId, patch });
  return { ok: true };
}

export async function setPlayerProfile(
  actor: string,
  userId: string,
  patch: { display_name?: string; avatar_url?: string | null },
) {
  const update: Record<string, string | null> = {};
  if (patch.display_name?.trim()) update['display_name'] = patch.display_name.trim().slice(0, 24);
  if (patch.avatar_url !== undefined) update['avatar_url'] = patch.avatar_url || null;
  if (Object.keys(update).length === 0) throw new Error("ไม่มีข้อมูลที่จะแก้ไข");
  await supabaseAdmin.from("profiles").update(update as never).eq("id", userId);
  await devLog(actor, "set_profile", { userId, patch: update });
  return { ok: true };
}

export async function giveCard(actor: string, userId: string, cardNo: number) {
  await applyReward(userId, { card_no: cardNo });
  await devLog(actor, "give_card", { userId, cardNo });
  return { ok: true };
}

export async function removeCard(actor: string, userId: string, cardNo: number) {
  const { data: card } = await supabaseAdmin
    .from("cards")
    .select("id")
    .eq("card_no", cardNo)
    .maybeSingle();
  if (!card) throw new Error("ไม่พบการ์ด");
  await supabaseAdmin.from("user_cards").delete().eq("user_id", userId).eq("card_id", card.id);
  await devLog(actor, "remove_card", { userId, cardNo });
  return { ok: true };
}

export async function resetMissions(actor: string, userId: string) {
  await supabaseAdmin.from("mission_claims").delete().eq("user_id", userId);
  await devLog(actor, "reset_missions", { userId });
  return { ok: true };
}

export async function resetDailyJigsaw(actor: string, userId: string) {
  await supabaseAdmin.from("profiles").update({ last_jigsaw_date: null }).eq("id", userId);
  await devLog(actor, "reset_daily_jigsaw", { userId });
  return { ok: true };
}

/** ส่งจดหมาย: คนเดียว / หลายคน / ทุกคน */
export async function sendMailAdvanced(
  actor: string,
  opts: {
    title: string;
    body: string;
    reward: Reward;
    targets: string[]; // ว่าง = ทุกคน
    expiresMinutes: number; // 0 = ไม่หมดอายุ
    kind?: string;
  },
) {
  if (!opts.title.trim() || !opts.body.trim()) throw new Error("กรอกหัวข้อและเนื้อหา");
  const expiresAt =
    opts.expiresMinutes > 0
      ? new Date(Date.now() + opts.expiresMinutes * 60 * 1000).toISOString()
      : null;
  const targets = opts.targets.length > 0 ? opts.targets : [null];
  for (const t of targets) {
    await sendMail({
      title: opts.title.trim(),
      body: opts.body.trim(),
      reward: opts.reward,
      targetUser: t,
      kind: opts.kind ?? "gift",
      expiresAt,
    });
  }
  await devLog(actor, "send_mail", {
    title: opts.title,
    reward: rewardText(opts.reward),
    targets: opts.targets.length || "all",
    expiresAt,
  });
  return { ok: true, sent: targets.length };
}

/** ===== ร้านค้า ===== */
export async function upsertShopItem(
  actor: string,
  item: {
    code: string;
    name: string;
    description?: string;
    price: number;
    enabled: boolean;
    sort_order?: number;
    limit_per_period?: number | null;
    limit_period?: string;
    start_at?: string | null;
    end_at?: string | null;
    is_event?: boolean;
    giftable?: boolean;
  },
) {
  const code = item.code.trim();
  if (!code) throw new Error("ต้องระบุรหัสสินค้า");
  const { error } = await supabaseAdmin.from("shop_items").upsert(
    {
      code,
      name: item.name,
      description: item.description ?? "",
      price: item.price,
      default_price: item.price,
      enabled: item.enabled,
      sort_order: item.sort_order ?? 99,
      limit_per_period: item.limit_per_period ?? null,
      limit_period: item.limit_period ?? "none",
      start_at: item.start_at ?? null,
      end_at: item.end_at ?? null,
      is_event: item.is_event ?? false,
      giftable: item.giftable ?? true,
    },
    { onConflict: "code" },
  );
  if (error) throw error;
  await devLog(actor, "shop_upsert", { code, price: item.price });
  return { ok: true };
}

export async function deleteShopItem(actor: string, code: string) {
  await supabaseAdmin.from("shop_items").delete().eq("code", code);
  await devLog(actor, "shop_delete", { code });
  return { ok: true };
}

/** ===== ระบบรีเซ็ต ===== */
export type ResetScope =
  | "player"
  | "cards"
  | "shop"
  | "events"
  | "ranking"
  | "mailbox"
  | "codes"
  | "factory";

export async function resetScope(actor: string, scope: ResetScope, userId?: string) {
  if (scope === "player") {
    if (!userId) throw new Error("ต้องเลือกผู้เล่น");
    await supabaseAdmin.from("user_cards").delete().eq("user_id", userId);
    await supabaseAdmin.from("mission_claims").delete().eq("user_id", userId);
    await supabaseAdmin
      .from("profiles")
      .update({
        sr_points: 0,
        fragments: 0,
        jigsaw: 0,
        bonus_opens: 0,
        msr_tickets: 0,
        transfer_tickets: 0,
        lucky_tickets: 0,
        tsr_tickets: 0,
        master_badge: false,
        badges: [],
        title: "Rookie Collector",
        last_jigsaw_date: null,
      })
      .eq("id", userId);
  }

  if (scope === "cards" || scope === "factory") {
    await supabaseAdmin.from("discoveries").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("user_cards").delete().neq("user_id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin
      .from("cards")
      .update({ first_finder: null, first_found_at: null })
      .not("first_finder", "is", null);
  }

  if (scope === "shop" || scope === "factory") {
    await supabaseAdmin.from("shop_items").delete().eq("is_event", true);
    const { data: items } = await supabaseAdmin.from("shop_items").select("code, default_price");
    for (const it of items ?? []) {
      if (it.default_price)
        await supabaseAdmin
          .from("shop_items")
          .update({ price: it.default_price, enabled: true })
          .eq("code", it.code);
    }
  }

  if (scope === "events" || scope === "factory") {
    await supabaseAdmin.from("shop_items").update({ enabled: false }).eq("is_event", true);
  }

  if (scope === "ranking" || scope === "factory") {
    await supabaseAdmin
      .from("profiles")
      .update({ sr_points: 0, first_finisher: false, badges: [], title: "Rookie Collector" })
      .not("id", "is", null);
    await supabaseAdmin
      .from("game_state")
      .update({ first_finisher: null, first_finished_at: null })
      .eq("id", true);
  }

  if (scope === "mailbox" || scope === "factory") {
    await supabaseAdmin.from("mail_claims").delete().neq("user_id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("mail_messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  }

  if (scope === "codes" || scope === "factory") {
    await supabaseAdmin.from("code_redemptions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("redeem_codes").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  }

  if (scope === "factory") {
    await supabaseAdmin.from("purchases").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("transfer_codes").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("mission_claims").delete().neq("user_id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin.from("activity_log").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabaseAdmin
      .from("profiles")
      .update({
        sr_points: 0,
        fragments: 0,
        jigsaw: 0,
        free_opens: 3,
        bonus_opens: 0,
        msr_tickets: 0,
        transfer_tickets: 0,
        lucky_tickets: 0,
        tsr_tickets: 0,
        master_badge: false,
        first_finisher: false,
        badges: [],
        title: "Rookie Collector",
        last_jigsaw_date: null,
      })
      .not("id", "is", null);
  }

  await devLog(actor, `reset_${scope}`, { userId: userId ?? null });
  return { ok: true };
}

/** สำรองข้อมูล (JSON) */
export async function backup() {
  const tables = [
    "profiles",
    "cards",
    "user_cards",
    "drop_rates",
    "jigsaw_rates",
    "shop_items",
    "redeem_codes",
    "code_redemptions",
    "mail_messages",
    "mail_claims",
    "mission_claims",
    "purchases",
    "discoveries",
    "transfer_codes",
    "bans",
    "game_state",
  ] as const;
  const out: Record<string, unknown[]> = {};
  for (const t of tables) {
    const { data } = await supabaseAdmin.from(t).select("*");
    out[t] = data ?? [];
  }
  return {
    createdAt: new Date().toISOString(),
    json: JSON.stringify({ createdAt: new Date().toISOString(), tables: out }),
  };
}

/** กู้คืนข้อมูลจากไฟล์สำรอง (upsert ทับของเดิม) */
export async function restore(actor: string, raw: string) {
  const payload = JSON.parse(raw) as { tables: Record<string, unknown[]> };
  const order = [
    "cards",
    "drop_rates",
    "jigsaw_rates",
    "shop_items",
    "profiles",
    "user_cards",
    "redeem_codes",
    "mail_messages",
    "mail_claims",
    "mission_claims",
    "discoveries",
    "purchases",
    "bans",
    "game_state",
  ];
  let restored = 0;
  for (const t of order) {
    const rows = payload.tables?.[t];
    if (!Array.isArray(rows) || rows.length === 0) continue;
    const { error } = await supabaseAdmin.from(t as never).upsert(rows as never);
    if (error) throw new Error(`กู้คืน ${t} ไม่สำเร็จ: ${error.message}`);
    restored += rows.length;
  }
  await devLog(actor, "restore", { restored });
  return { ok: true, restored };
}
// === บันทึกการตั้งค่าตราอัญเชิญของผู้พัฒนา ===
export async function saveEmblemSettings(actor: string, settings: {
  price: number;
  daily_limit: number;
  new_rate: number;
  enabled: boolean;
}) {
  await supabaseAdmin.from("app_settings").upsert({
    key: "summoning_emblem",
    value: settings,
  });
  await devLog(actor, "update_emblem_settings", settings);
  return { ok: true };
}

export async function getEmblemSettings() {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "summoning_emblem")
    .maybeSingle();

  return (data?.value as {
    price: number;
    daily_limit: number;
    new_rate: number;
    enabled: boolean;
  }) ?? {
    price: 500,
    daily_limit: 10,
    new_rate: 60,
    enabled: true,
  };
}
