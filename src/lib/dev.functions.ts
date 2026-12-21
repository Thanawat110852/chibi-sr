import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Reward } from "./game.server";
import type { Rarity } from "./game-data";

export const devLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.code.trim() !== "9512") throw new Error("รหัสผู้พัฒนาไม่ถูกต้อง");
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: context.userId, role: "developer" }, { onConflict: "user_id,role" });
    return { ok: true };
  });

export const devOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);

    const [players, rates, shop, codes, mails, bans, logs, cards, transfers, jigsawRates, devLogs, purchases] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("*").order("created_at"),
        supabaseAdmin.from("drop_rates").select("*").order("rarity"),
        supabaseAdmin.from("shop_items").select("*").order("sort_order"),
        supabaseAdmin.from("redeem_codes").select("*").order("created_at", { ascending: false }),
        supabaseAdmin.from("mail_messages").select("*").order("created_at", { ascending: false }).limit(60),
        supabaseAdmin.from("bans").select("*").order("created_at", { ascending: false }),
        supabaseAdmin.from("activity_log").select("*").order("created_at", { ascending: false }).limit(120),
        supabaseAdmin.from("cards").select("*").order("card_no"),
        supabaseAdmin.from("transfer_codes").select("*").order("created_at", { ascending: false }).limit(50),
        supabaseAdmin.from("jigsaw_rates").select("*").order("amount"),
        supabaseAdmin.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(80),
        supabaseAdmin.from("purchases").select("*").order("created_at", { ascending: false }).limit(80),
      ]);
    const { data: owned } = await supabaseAdmin.from("user_cards").select("user_id");
    const stats = await d.dashboard();
    return {
      stats,
      players: (players.data ?? []).map((p) => ({
        ...p,
        cards: (owned ?? []).filter((o) => o.user_id === p.id).length,
      })),
      rates: rates.data ?? [],
      shop: shop.data ?? [],
      codes: codes.data ?? [],
      mails: mails.data ?? [],
      bans: bans.data ?? [],
      logs: logs.data ?? [],
      cards: cards.data ?? [],
      transfers: transfers.data ?? [],
      jigsawRates: jigsawRates.data ?? [],
      devLogs: devLogs.data ?? [],
      purchases: purchases.data ?? [],
    };
  });

export const devSetJigsawRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number; weight: number; enabled: boolean }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin
      .from("jigsaw_rates")
      .upsert({ amount: data.amount, weight: data.weight, enabled: data.enabled }, { onConflict: "amount" });
    await g.devLog(context.userId, "set_jigsaw_rate", { ...data });
    return { ok: true };
  });

export const devFindPlayers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { q: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.findPlayers(data.q);
  });

export const devAdjustPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; patch: Record<string, number> }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.adjustPlayer(context.userId, data.userId, data.patch);
  });

export const devSetProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; display_name?: string; avatar_url?: string | null }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.setPlayerProfile(context.userId, data.userId, data);
  });

export const devGiveCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; cardNo: number; remove?: boolean }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return data.remove
      ? await d.removeCard(context.userId, data.userId, data.cardNo)
      : await d.giveCard(context.userId, data.userId, data.cardNo);
  });

export const devResetMissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.resetMissions(context.userId, data.userId);
  });

export const devResetDailyJigsaw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.resetDailyJigsaw(context.userId, data.userId);
  });

export const devSendMailAdvanced = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      title: string;
      body: string;
      reward: Reward;
      targets: string[];
      expiresMinutes: number;
      kind?: string;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.sendMailAdvanced(context.userId, data);
  });

export const devAnnounce = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { title: string; body: string; expiresMinutes: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.sendMailAdvanced(context.userId, {
      title: data.title,
      body: data.body,
      reward: {},
      targets: [],
      expiresMinutes: data.expiresMinutes,
      kind: "announcement",
    });
  });

export const devUpsertShopItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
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
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.upsertShopItem(context.userId, data);
  });

export const devDeleteShopItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.deleteShopItem(context.userId, data.code);
  });

export const devReset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      scope: "player" | "cards" | "shop" | "events" | "ranking" | "mailbox" | "codes" | "factory";
      userId?: string;
      confirm?: string;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    if (data.scope === "factory" && data.confirm !== "CONFIRM RESET")
      throw new Error('ต้องพิมพ์ "CONFIRM RESET" เพื่อยืนยัน');
    return await d.resetScope(context.userId, data.scope, data.userId);
  });

export const devBackup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.backup();
  });

export const devRestore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { json: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    await g.requireDeveloper(context.userId);
    return await d.restore(context.userId, data.json);
  });


export const devSetRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      rarity: Rarity;
      rate: number;
      fragment_value: number;
      exchange_cost: number;
      enabled: boolean;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin
      .from("drop_rates")
      .update({
        rate: data.rate,
        fragment_value: data.fragment_value,
        exchange_cost: data.exchange_cost,
        enabled: data.enabled,
      })
      .eq("rarity", data.rarity);
    return { ok: true };
  });

export const devSetShopItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string; price: number; enabled: boolean }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin
      .from("shop_items")
      .update({ price: data.price, enabled: data.enabled })
      .eq("code", data.code);
    return { ok: true };
  });

export const devSetCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { id?: string; card_no: number; name: string; rarity: Rarity; points: number; image_url: string; active: boolean }) =>
      data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    if (data.id) {
      await supabaseAdmin
        .from("cards")
        .update({
          card_no: data.card_no,
          name: data.name,
          rarity: data.rarity,
          points: data.points,
          image_url: data.image_url,
          active: data.active,
        })
        .eq("id", data.id);
    } else {
      await supabaseAdmin.from("cards").insert({
        card_no: data.card_no,
        name: data.name,
        rarity: data.rarity,
        points: data.points,
        image_url: data.image_url,
        active: data.active,
      });
    }
    return { ok: true };
  });

export const devCreateCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { code: string; max_uses: number; reward: Reward; expires_at?: string | null }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const code = (data.code.trim() || g.randomCode("SR")).toUpperCase();
    const { error } = await supabaseAdmin.from("redeem_codes").insert({
      code,
      max_uses: data.max_uses,
      reward: data.reward as any,
      expires_at: data.expires_at || null,
    });
    if (error) throw new Error("โค้ดนี้มีอยู่แล้ว");
    return { ok: true, code };
  });

export const devToggleCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string; enabled: boolean }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("redeem_codes").update({ enabled: data.enabled }).eq("id", data.id);
    return { ok: true };
  });

export const devSendMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { title: string; body: string; reward: Reward; target_user?: string | null }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    if (!data.title.trim() || !data.body.trim()) throw new Error("กรอกหัวข้อและเนื้อหา");
    await supabaseAdmin.from("mail_messages").insert({
      title: data.title.trim(),
      body: data.body.trim(),
      reward: data.reward as any,
      target_user: data.target_user || null,
    });
    return { ok: true };
  });

export const devGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; reward: Reward }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.requireDeveloper(context.userId);
    await g.applyReward(data.userId, data.reward);
    await g.log(data.userId, "dev_grant", { reward: g.rewardText(data.reward) });
    return { ok: true, reward: g.rewardText(data.reward) };
  });

export const devBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; hours: number; reason: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const end = new Date(Date.now() + Math.max(1, data.hours) * 3600 * 1000).toISOString();
    await supabaseAdmin.from("bans").insert({
      user_id: data.userId,
      reason: data.reason || "ละเมิดกฎการใช้งาน",
      end_at: end,
    });
    return { ok: true, end };
  });

export const devUnban = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("bans").update({ active: false }).eq("user_id", data.userId);
    return { ok: true };
  });

export const devResetPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("user_cards").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("mission_claims").delete().eq("user_id", data.userId);
    await supabaseAdmin
      .from("profiles")
      .update({
        sr_points: 0,
        fragments: 0,
        bonus_opens: 0,
        msr_tickets: 0,
        transfer_tickets: 0,
        master_badge: false,
      })
      .eq("id", data.userId);
    await g.log(data.userId, "dev_reset", {});
    return { ok: true };
  });

/** ===== UPDATE 6.0 — Profile Customization (Developer) ===== */
export const devBackgrounds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.requireDeveloper(context.userId);
    const [backgrounds, settings] = await Promise.all([pf.listBackgrounds(), pf.getSettings()]);
    return { backgrounds, settings };
  });

export const devUpsertBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      key: string;
      name: string;
      css: string;
      price: number;
      enabled: boolean;
      sort_order?: number;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.requireDeveloper(context.userId);
    await pf.upsertBackground(data);
    await g.devLog(context.userId, "background_upsert", data);
    return { ok: true };
  });

export const devDeleteBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.requireDeveloper(context.userId);
    await pf.deleteBackground(data.key);
    await g.devLog(context.userId, "background_delete", data);
    return { ok: true };
  });

export const devSetProfileSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      friend_id_change_enabled?: boolean;
      friend_id_change_price?: number;
      friend_id_change_limit?: number;
      avatar_change_enabled?: boolean;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.requireDeveloper(context.userId);
    const value = await pf.setSettings(data);
    await g.devLog(context.userId, "profile_settings", data);
    return value;
  });

/** แจกพื้นหลังผ่านกล่องจดหมาย (ว่าง = ทุกคน) */
export const devGiftBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string; friendId?: number | null; expiresMinutes?: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const d = await import("./dev.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const { data: bg } = await supabaseAdmin
      .from("profile_backgrounds")
      .select("key, name")
      .eq("key", data.key)
      .maybeSingle();
    if (!bg) throw new Error("ไม่พบพื้นหลังนี้");
    let targets: string[] = [];
    if (data.friendId) {
      const { data: t } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("friend_id", data.friendId)
        .maybeSingle();
      if (!t) throw new Error("ไม่พบ Friend ID นี้");
      targets = [t.id];
    }
    await d.sendMailAdvanced(context.userId, {
      title: `🎨 พื้นหลังโปรไฟล์ ${bg.name}`,
      body: `รับพื้นหลัง "${bg.name}" ไปตกแต่งโปรไฟล์ได้เลย`,
      reward: { background: bg.key },
      targets,
      expiresMinutes: data.expiresMinutes ?? 0,
    });
    return { ok: true, name: bg.name };
  });

/** สร้างโค้ดแจกพื้นหลัง */
export const devBackgroundCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string; code?: string; max_uses: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const code = (data.code?.trim() || g.randomCode("BG")).toUpperCase();
    const { error } = await supabaseAdmin.from("redeem_codes").insert({
      code,
      reward: { background: data.key } as never,
      max_uses: Math.max(1, Math.floor(data.max_uses)),
    });
    if (error) throw error;
    await g.devLog(context.userId, "background_code", { code, key: data.key });
    return { ok: true, code };
  });
export const devSaveEmblemSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { price: number; daily_limit: number; new_rate: number; enabled: boolean }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.requireDeveloper(context.userId);
    const d = await import("./dev.server");
    return await d.saveEmblemSettings(context.userId, data);
  });
// ==================== ระบบสุ่มสร้าง Lucky Code ====================
export const devGenerateLuckyCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { max_uses: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);

    // สุ่มรหัส Lucky-XXXXXX (6 หลัก ตัวอักษรพิมพ์ใหญ่/ตัวเลข ไม่ซ้ำ)
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let randStr = "";
    for (let i = 0; i < 6; i++) {
      randStr += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const code = `Lucky-${randStr}`;

    // สุ่มจำนวนประเภทรางวัล (1 รางวัล = 60%, 2 รางวัล = 30%, 3 รางวัล = 10%)
    const roll = Math.random();
    const count = roll < 0.6 ? 1 : roll < 0.9 ? 2 : 3;

    // รายการรางวัลตามสเปก Lucky Code
    const pool = [
      { key: "points", weight: 30, min: 10, max: 500 },    // SR Points (10 - 500)
      { key: "jigsaw", weight: 20, min: 20, max: 1000 },   // Jigsaw (20 - 1,000)
      { key: "fragments", weight: 20, min: 20, max: 200 }, // Fragment (20 - 200)
      { key: "opens", weight: 15, min: 1, max: 5 },        // สิทธิ์เปิดการ์ด (1 - 5)
      { key: "lucky", weight: 10, min: 1, max: 3 },        // Lucky Ticket (1 - 3)
      { key: "msr_packs", weight: 5, min: 1, max: 2 },     // MSR Pack (1 - 2)
    ];

    const available = [...pool];
    const reward: Record<string, number> = {};

    for (let i = 0; i < count; i++) {
      if (available.length === 0) break;
      const totalWeight = available.reduce((sum, item) => sum + item.weight, 0);
      let r = Math.random() * totalWeight;
      let chosenIndex = 0;
      for (let j = 0; j < available.length; j++) {
        r -= available[j]!.weight;
        if (r <= 0) {
          chosenIndex = j;
          break;
        }
      }
      const chosen = available.splice(chosenIndex, 1)[0]!;
      const val = Math.floor(Math.random() * (chosen.max - chosen.min + 1)) + chosen.min;
      reward[chosen.key] = val;
    }

    const maxUses = Math.max(1, Math.floor(data.max_uses || 1));
    const { error } = await supabaseAdmin.from("redeem_codes").insert({
      code,
      max_uses: maxUses,
      reward: reward as never,
    });
    if (error) throw new Error("สร้างโค้ดไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");

    const rewardText = g.rewardText(reward as never);
    await g.devLog(context.userId, "lucky_code_generate", { code, reward: rewardText, max_uses: maxUses });

    return {
      ok: true,
      code,
      rewardText,
      max_uses: maxUses,
    };
  });
