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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);

    const [players, rates, shop, codes, mails, bans, logs, cards, transfers] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").order("created_at"),
      supabaseAdmin.from("drop_rates").select("*").order("rarity"),
      supabaseAdmin.from("shop_items").select("*").order("sort_order"),
      supabaseAdmin.from("redeem_codes").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("mail_messages").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("bans").select("*").order("created_at", { ascending: false }),
      supabaseAdmin.from("activity_log").select("*").order("created_at", { ascending: false }).limit(120),
      supabaseAdmin.from("cards").select("*").order("card_no"),
      supabaseAdmin.from("transfer_codes").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const { data: owned } = await supabaseAdmin.from("user_cards").select("user_id");
    return {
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
    };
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
      reward: data.reward as unknown as null,
      expires_at: data.expires_at || null,
      created_by: context.userId,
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
      reward: data.reward as unknown as null,
      target_user: data.target_user || null,
      created_by: context.userId,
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
      created_by: context.userId,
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
